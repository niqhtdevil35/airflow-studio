// Two offline passes, each with separate gallery, editor and 4K contexts.
import assert from 'node:assert/strict';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {checkPixels, checkRepeat, checkScene} from './visualci-checks.mjs';

const [root, out, channel = 'chrome'] = process.argv.slice(2);
assert.ok(root && out && ['chrome','chromium'].includes(channel), 'Expected portable-dir empty-output-dir [chrome|chromium]');
await mkdir(out, {recursive:true});
assert.deepEqual(await readdir(out), [], 'Use an empty snapshot directory');
const browser = await chromium.launch({channel, args:[
  '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disallow-non-exact-resource-reuse',
  // Composite complete CPU-rasterized page tiles. Keep the WebGL renderer
  // separate so the checks below still verify real scene and overlay pixels.
  '--disable-gpu-rasterization','--disable-gpu-compositing','--disable-partial-raster',
]});
const url = file => pathToFileURL(join(root,file)).href;
const angles = {product:[.49,.235], iso:[Math.PI/4,Math.asin(1/Math.sqrt(3))],
  front:[Math.PI/2,0], side:[0,0], top:[0,Math.PI/2-.0001]};

async function capture(pass) {
  const shots = new Map();
  await capturePage(pass,shots,'gallery');
  await capturePage(pass,shots,'editor');
  await capturePage(pass,shots,'airflow');
  assert.equal(shots.size,19);
  return shots;
}

async function capturePage(pass,shots,group) {
  // Start the editor at its capture size in a fresh context. It must not
  // inherit a compositor surface resized through the three gallery viewports.
  const gallery=group==='gallery';
  const page = await browser.newPage({offline:true, locale:'tr-TR', timezoneId:'UTC',
    viewport:gallery?{width:1366,height:768}:{width:1920,height:1080},
    reducedMotion:'reduce', deviceScaleFactor:1});
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));
  await page.addInitScript(() => {
    let seed = 771992;
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  });
  const size = (width,height) => page.setViewportSize({width,height});
  const click = selector => page.locator(selector).click();
  const visible = selector => page.locator(selector).waitFor({state:'visible'});
  const preset = async name => {
    await page.selectOption('#cameraPreset',name);
    const {yaw,pitch,zoom} = await page.evaluate(() => window.sceneCamera());
    const [y,p] = angles[name];
    assert.ok(Math.abs(yaw-y)<1e-10 && Math.abs(pitch-p)<1e-10 && zoom===1, name);
  };
  const snap = async (id, extra = [], preview = null) => {
    await page.mouse.move(1,1);
    await page.locator('#toast.show').waitFor({state:'hidden'});
    const editor = page.url().includes('PoyrazFlow.html');
    if(['gpu-horizontal','gpu-vertical','gpu-tilt'].includes(id))
      assert.equal(await page.getAttribute('#stage','data-style'),'product',id);
    if(id==='airflow')assert.equal(await page.getAttribute('#stage','data-style'),'flow',id);
    const {samples, layers} = await page.evaluate(async ({extra,editor,preview}) => {
      document.activeElement?.blur();
      await document.fonts.ready;
      const root = editor ? document : document.querySelector('#explorer').shadowRoot;
      await Promise.all([...root.querySelectorAll('img')].filter(i => i.clientWidth).map(i => i.decode()));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (document.documentElement.scrollWidth > innerWidth + 1) throw Error('Horizontal page overflow');
      const layers = document.querySelectorAll('#view > canvas');
      if (editor) {
        const base = layers[0];
        if (!base || !layers[1]?.getContext('2d')) throw Error('Missing scene layer');
        const gl = base.getContext('webgl2');
        if (!gl || gl.isContextLost() || !window.sceneResources()?.triangles || !base.clientWidth) throw Error('No WebGL scene');
        const style=document.querySelector('#stage').dataset.style;
        const alpha=Number(getComputedStyle(layers[1]).opacity);
        if(style==='product'&&alpha!==0)throw Error('Product view must exclude the airflow overlay');
        if((style==='flow'||style==='mount')&&alpha!==1)throw Error('Missing visible flow or mount overlay');
        gl.finish();
        // Reduced motion keeps view.js at t=0, before the first rotor or particle step.
        if (!/Oynat|Play/i.test(document.querySelector('#pause').title)) throw Error('Scene is running');
        extra.unshift('#view canvas:first-child');
      }
      if (preview) {
        const gl = document.querySelector(preview)?.getContext('webgl2');
        if (!gl || gl.isContextLost()) throw Error(`Missing preview: ${preview}`);
        gl.finish();
      }
      const samples = extra.map(selector => {
        const src = root.querySelector(selector);
        if (!src?.clientWidth || !src.clientHeight) throw Error(`Missing ${selector}`);
        const sample = document.createElement('canvas');
        const n = src === layers[1] ? 256 : 96;
        sample.width = sample.height = n;
        const ctx = sample.getContext('2d');
        ctx.drawImage(src,0,0,n,n);
        return [...ctx.getImageData(0,0,n,n).data];
      });
      return {samples,layers:layers.length};
    },{extra,editor,preview});
    if (editor) checkScene(layers, samples, id==='airflow');
    else checkPixels(samples[0]);
    const {width,height} = page.viewportSize();
    const name = `${id}-${width}x${height}.png`;
    const png = await page.screenshot({animations:'disabled',caret:'hide'});
    // The part previews discard their WebGL buffer. Read the composited image instead.
    if (preview || !editor) checkPixels(await page.evaluate(async ({preview,url}) => {
      const img = new Image(); img.src = url; await img.decode();
      const target = preview ? document.querySelector(preview) : document.querySelector('#explorer').shadowRoot.querySelector('#case');
      const {x,y,width,height} = target.getBoundingClientRect();
      const sample = document.createElement('canvas');
      const ctx = sample.getContext('2d');
      ctx.drawImage(img,x+width*.2,y+height*.2,width*.6,height*.6,0,0,96,96);
      return [...ctx.getImageData(0,0,96,96).data];
    },{preview,url:`data:image/png;base64,${png.toString('base64')}`}));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width,height]);
    assert.ok(!shots.has(name) && ![...shots.values()].some(other => other.equals(png)), `Duplicate ${name}`);
    shots.set(name,png);
    console.log(pass,name);
    return samples[0];
  };

  try {
    if (gallery) {
      for (const [width,height,lang,id] of [[1366,768,'tr','home'],[390,844,'tr','phone'],[768,1024,'en','tablet']]) {
        await page.goto('about:blank');
        await size(width,height);
        await page.goto(url('Start.html')+'?lang='+lang);
        await visible('[data-case="flagship"][aria-pressed="true"]');
        assert.equal(await page.locator('html').getAttribute('lang'),lang);
        await snap(`${id}-${lang}`,['#case']);
      }
      assert.deepEqual(errors,[]);
      return;
    }
    await page.goto(url('PoyrazFlow.html')+'?lang=tr#metrics');
    await page.waitForFunction(() => window.sceneResources?.()?.triangles > 0);
    assert.equal(await page.locator('#workspace').getAttribute('lang'),'tr');
    await preset('product');
    if(group==='editor'){
      await snap('editor-tr');
      await click('#library');
      await visible('[data-kind="case"]');
      await snap('case-picker',[],'#model4');
      await click('#close');
      await click('.sceneSettings summary');
      await visible('[data-layer="radiator"]');
      await page.locator('.sceneSettings').evaluate(el => el.scrollIntoView({block:'center'}));
      await snap('layer-settings');
      await click('.sceneSettings summary');
    }
    await page.selectOption('#sceneStyle','product');
    await visible('#productMode[aria-pressed="true"]');
    const profile = async id => {
      const path = join(root,'profiles',id+'.json');
      await click('#profiles');
      await page.setInputFiles('#jsonFile',path);
      await page.locator('dialog[open]').waitFor({state:'hidden'});
      const draft = await page.evaluate(() => JSON.parse(localStorage['air8:draft']));
      const original = JSON.parse(await readFile(path,'utf8')).studio;
      assert.equal(draft.gpu,original.gpu);
      assert.equal(draft.design.gpuMount?.kit,id==='vertical'?'vg4v4':undefined);
      await preset('product');
      await page.locator('aside.left').evaluate(el => el.scrollTop = 0);
    };
    await profile('flagship');
    // Never shrink a 4K surface back to 1080p before the vertical GPU shot.
    const flowMode=async()=>{
      await page.selectOption('#sceneStyle','flow');
      await click('[data-mode="flow"]');
      await visible('[data-mode="flow"][aria-pressed="true"]');
    };
    if(group==='airflow'){
      await flowMode();
      await size(3840,2160);
      await snap('airflow',['#view canvas:last-child']);
      assert.deepEqual(errors,[]);
      return;
    }
    const anchors = () => page.evaluate(() => ['rear','bottom_front','top_rear'].map(k => window.sceneSlot(k)));
    const frame = await anchors();
    // Camera fit uses the rebuilt mesh bounds; projected subpixel positions are floats.
    const checkFrame = async () => {
      const positions = await anchors();
      for (const [i,[x,y]] of frame.entries()) {
        const drift = Math.hypot(x-positions[i][0],y-positions[i][1]);
        assert.ok(drift < .001, `Anchor ${i} moved ${drift} px`);
      }
    };
    const horizontal = await snap('gpu-horizontal');
    for (const name of ['iso','front','side','top']) {
      await preset(name);
      if (name==='top') {
        assert.equal(await page.locator('[data-fan]').filter({hasText:'Rad'}).count(),3);
        assert.ok(await page.isChecked('[data-layer="radiator"]'));
        await click('.sceneSettings summary');
        await page.uncheck('[data-layer="case"]');
      }
      await snap(name==='top'?'top-radiator':`camera-${name}`);
    }
    await page.check('[data-layer="case"]');
    await click('.sceneSettings summary');
    await preset('product');
    await page.selectOption('#sceneStyle','mount');
    await visible('#mountMode[aria-pressed="true"]');
    await snap('fan-mounts');
    for (const [slot,dir,label] of [['bottom_mid',1,'intake'],['rear',-1,'exhaust']]) {
      // The row's mouseenter highlights the rotor behind the modal. Activate
      // by keyboard and keep the same scroll position for both directions.
      const row = page.locator(`[data-fan="${slot}"]`);
      await row.evaluate(el => el.focus({preventScroll:true}));
      await page.keyboard.press('Enter');
      await visible(`[data-dir="${dir}"][aria-pressed="true"]`);
      await page.locator('aside.left').evaluate(el => el.scrollTop = el.scrollHeight);
      await snap(`fan-${label}`);
      await click('#close');
    }
    await flowMode();
    await click('#fieldPair');
    await visible('#pairOutput');
    assert.equal(await page.inputValue('#pairMode'),'both');
    await snap('ab-slice',['#pairMap']);
    await click('#close');
    await page.selectOption('#sceneStyle','product');
    await profile('vertical');
    await checkFrame();
    const vertical = await snap('gpu-vertical');
    assert.notDeepEqual(vertical,horizontal,'Vertical GPU must change the scene');
    await size(2560,1440);
    await click('#gpuWorkshop');
    await visible('#gpuReport');
    assert.equal(await page.locator('[data-pose]').count(),4);
    await snap('gpu-workshop', ['horizontal','near','inset','tilt'].map(id => `[data-pose="${id}"] canvas`),'#gpuPreview');
    await click('[data-pose="tilt"]');
    await click('#applyGpu');
    await size(1920,1080);
    // Reopen the saved pose at its final size. Avoid capturing the compositor
    // rescaling the previous 2560px workshop surface during a resize.
    await page.reload();
    await page.waitForFunction(() => window.sceneResources?.()?.triangles > 0);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage['air8:draft']).design.gpuMount.angle),10);
    await page.selectOption('#sceneStyle','product');
    await preset('product');
    await page.locator('aside.left').evaluate(el => el.scrollTop = 0);
    const tilted = await snap('gpu-tilt');
    await checkFrame();
    assert.notDeepEqual(tilted,horizontal,'Tilt must change the horizontal scene');
    assert.notDeepEqual(tilted,vertical,'Tilt must change the vertical scene');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

try {
  console.log(channel, browser.version());
  const first = await capture(1), repeat = await capture(2);
  const mismatches = [];
  for (const [name,png] of first) {
    try { checkRepeat(name,png,repeat.get(name)); }
    catch (error) {
      mismatches.push(error.message);
      const diagnostics = `${out}-differences`;
      await mkdir(diagnostics,{recursive:true});
      await writeFile(join(diagnostics,`first-${name}`),png,{flag:'wx'});
      if (repeat.has(name)) await writeFile(join(diagnostics,`repeat-${name}`),repeat.get(name),{flag:'wx'});
    }
  }
  assert.deepEqual(mismatches,[]);
  for (const [name,png] of first) await writeFile(join(out,name),png,{flag:'wx'});
  console.log(`${first.size} byte-identical pairs`);
} finally { await browser.close(); }
