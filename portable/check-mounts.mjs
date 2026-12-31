// Optional RC audit. Requires locally installed Playwright browser binaries.
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, output] = process.argv.slice(2);
if (!root || !output) throw Error('Usage: node portable/check-mounts.mjs <build> <results.json>');
const results = [];
const o11dViewports = [[320,700],[375,812],[1024,768]];
const apnxViewports = [[390,844],[1366,768],[1920,1080],[2560,1440],[3840,2160]];
const draft = page => page.evaluate(() => JSON.parse(localStorage.getItem('air8:draft')));
const closed = page => page.locator('dialog[open]').waitFor({state:'hidden'});
const fan = (page,key) => page.locator(`[data-fan="${key}"]`);
async function download(page,selector) {
  const [file] = await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);
  return readFile(await file.path());
}
async function setRPM(page,rpm) {
  await page.locator('#rpm').evaluate((slider,value) => {
    slider.value = value;
    slider.dispatchEvent(new Event('input',{bubbles:true}));
  },rpm);
  assert.equal(await page.locator('#rpm').inputValue(),String(rpm));
  await page.locator('#apply').click();
  await closed(page);
}
async function checkPair(page,camera) {
  const button = page.locator('#fieldPair');
  assert.equal(await button.count(),1,'Missing #fieldPair in the packaged O11D editor');
  await fan(page,'rear').click();
  assert.equal(await page.locator('#rpm').inputValue(),'950');
  await setRPM(page,1450);
  assert.equal((await draft(page)).fans.rear.rpm,1450);
  const angle = await camera();
  await page.locator('.sceneSettings summary').click();
  await page.locator('#pinA').click();
  await fan(page,'rear').click();
  await setRPM(page,950);
  const before = await draft(page);
  assert.equal(before.fans.rear.rpm,950);
  await button.click();
  assert.equal(await page.locator('#pairRPM').inputValue(),'950');
  await page.locator('#pairOutput').waitFor({state:'visible',timeout:90000});
  const map = page.locator('#pairMap');
  assert.ok(await map.isVisible());
  const summary = await page.locator('#pairSummary').innerText();
  assert.match(summary,/A\s+1450 RPM.*B\s+950 RPM.*Δ.*CFM.*Pa/s);
  assert.doesNotMatch(summary,/NaN|Infinity/);
  assert.match(await page.locator('#dialog').innerText(),/uncertainty|belirsizli/i);
  const images = new Set();
  let deltaImage;
  for (const mode of ['both','wipe','delta']) {
    await page.locator('#pairMode').selectOption(mode);
    assert.equal(await page.locator('#pairSplit').isVisible(), mode === 'wipe');
    const image = await map.evaluate(canvas => {
      // Sample the field itself, excluding the title and colour key.
      const {width:w,height:h} = canvas;
      const pixels = canvas.getContext('2d').getImageData(0,h*.25,w,h*.5).data;
      return {colors:new Set(new Uint32Array(pixels.buffer)).size,url:canvas.toDataURL()};
    });
    assert.ok(image.colors > 2,`Empty ${mode} field`);
    images.add(image.url);
    if (mode === 'delta') {
      deltaImage=image.url;
      const png = await download(page,'#pairPNG');
      assert.ok(png.equals(Buffer.from(image.url.split(',')[1],'base64')),'PNG differs from the displayed delta');
    }
  }
  assert.equal(images.size,3,'Changing comparison mode must redraw the map');
  await page.locator('#close').click();
  assert.deepEqual(await camera(),angle);
  assert.deepEqual(await draft(page),before);
  await page.locator('#switchAB').click();
  assert.equal((await draft(page)).fans.rear.rpm,1450);
  await button.click();
  await page.locator('#pairOutput').waitFor({state:'visible',timeout:90000});
  assert.equal(await page.locator('#pairSummary').innerText(),summary,'Switching views reversed A and B');
  await page.locator('#pairMode').selectOption('delta');
  assert.ok(deltaImage===await map.evaluate(c=>c.toDataURL()),'Delta pixels changed when switching views');
  await page.locator('#close').click();
  await page.locator('#switchAB').click();
  assert.deepEqual(await draft(page),before);
  return {summary,angle};
}

async function checkLayers(page){
  for(const budget of ['low','balanced','high','studio']){
    await page.selectOption('#renderBudget',budget);
    const matches=await page.evaluate(()=>{
      const [base,screen]=document.querySelectorAll('#view canvas');
      const c=document.createElement('canvas');
      c.width=screen.width;c.height=screen.height;
      const ctx=c.getContext('2d');ctx.fillStyle='#0b111a';ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(base,0,0,c.width,c.height);ctx.drawImage(screen,0,0);
      let url;
      const link=HTMLAnchorElement.prototype,click=link.click;
      try{
        link.click=function(){url=this.href};
        document.getElementById('capture').click();
        return url===c.toDataURL();
      }finally{link.click=click}
    });
    assert.ok(matches,`WebGL and mount overlay mismatch: ${budget}`);
  }
  await page.selectOption('#renderBudget','balanced');
}

async function openProfile(page,file) {
  await page.locator('#profiles').click();
  await page.locator('#jsonFile').setInputFiles(file);
  await closed(page);
}
async function profileInput(browser,id) {
  const name=`${id}.json`, file=join(root,'profiles',name);
  // Windows WebKit intermittently fails File.text() on path-backed test uploads.
  // Supply the same packaged bytes through the file input; keep native paths elsewhere.
  return browser==='webkit' && process.platform==='win32'
    ? {name,mimeType:'application/json',buffer:await readFile(file)} : file;
}
async function checkAPNX(page,id,lang,browser) {
  const file = await profileInput(browser,id);
  await openProfile(page,file);
  const initial = await draft(page);
  assert.ok(await page.locator('#switchAB').isDisabled(),'A pinned for another case survived import');
  assert.equal(await page.locator('#caseLabel').textContent(),'APNX V2');
  assert.equal(initial.fans.bottom_front.model,id === 'apnx160' ? 'standard_160' : 'standard_120');
  const front = fan(page,'upper_front'), mid = fan(page,'upper_mid');
  const speeds = () => Promise.all([front,mid].map(row => row.locator('small').innerText()));
  assert.deepEqual(await speeds(),['1100 RPM','1100 RPM']);
  await front.click();
  await page.locator('#mountDetails summary').press('Enter');
  const blocked = lang === 'tr' ? /CFD engellendi/ : /CFD blocked/;
  const note = page.locator('#mountNote');
  // The upper bank faces +Z. Capacity alone gives no verified X travel.
  await page.locator('#delta2').fill('20');
  const normal = await note.innerText();
  assert.match(normal,/MOUNT_PANEL_NORMAL.*20 mm.*0[.,]01 mm/);
  assert.match(normal,blocked);
  await page.locator('#apply').click();
  assert.ok(await page.locator('dialog[open]').isVisible());
  assert.ok((await page.locator('#error').innerText()).trim());
  assert.deepEqual(await draft(page),initial);
  await page.locator('#zeroMount').click();
  assert.equal(await page.locator('#delta2').inputValue(),'0');
  await page.locator('#delta0').fill('2');
  const unknown = await note.innerText();
  assert.match(unknown,/UNKNOWN.*MOUNT_RAIL_UNKNOWN.*2 mm/);
  assert.match(unknown,blocked);
  await page.locator('#zeroMount').click();
  assert.equal(await page.locator('#delta0').inputValue(),'0');
  assert.doesNotMatch(await note.innerText(),blocked);
  assert.deepEqual(await draft(page),initial);
  // Mark one of the two non-radiator 120 mm fans before swapping them.
  await setRPM(page,950);
  assert.deepEqual(await speeds(),['950 RPM','1100 RPM']);
  await front.click();
  await page.locator('#target').selectOption('upper_mid');
  await page.locator('#apply').click();
  await closed(page);
  assert.deepEqual(await speeds(),['1100 RPM','950 RPM']);
  await page.locator('#undo').click();
  assert.deepEqual(await speeds(),['950 RPM','1100 RPM']);
  await page.locator('#redo').click();
  assert.deepEqual(await speeds(),['1100 RPM','950 RPM']);
  await page.locator('#profiles').click();
  const buffer = await download(page,'#export8');
  const saved = JSON.parse(buffer.toString());
  assert.equal(saved.version,8);
  assert.deepEqual(saved.studio,await draft(page));
  await page.locator('#close').click();
  await openProfile(page,file);
  assert.deepEqual(await speeds(),['1100 RPM','1100 RPM']);
  await openProfile(page,{name:`${id}-edited.json`,mimeType:'application/json',buffer});
  assert.deepEqual(await draft(page),saved.studio);
  assert.deepEqual(await speeds(),['1100 RPM','950 RPM']);
  return {id,normal,unknown,swapUndoRedo:'PASS',offlineReopen:'PASS'};
}

async function checkViewport(page,width,height) {
  await page.setViewportSize({width,height});
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const overflow = await page.evaluate(() => [...document.querySelectorAll('main > aside, #workspace, #stage')]
    .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => [el.id || el.className,el.scrollWidth,el.clientWidth]));
  assert.deepEqual(overflow,[],`Panel overflow at ${width}×${height}: ${JSON.stringify(overflow)}`);
}

async function checkWideScene(page,canvas,camera) {
  await page.locator('#side').click();
  const box = await canvas.boundingBox();
  const [x,y] = await page.evaluate(() => window.sceneSlot('upper_mid'));
  await page.mouse.click(box.x+x,box.y+y);
  assert.equal(await page.locator('#target').inputValue(),'upper_mid');
  assert.equal(await page.locator('#rpm').inputValue(),'950');
  await page.locator('#close').click();
  const start = await camera();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.56,box.y+box.height*.55,{steps:5});
  await page.mouse.up();
  const end = await camera();
  assert.ok(end.yaw < start.yaw && end.pitch > start.pitch && end.zoom === start.zoom,'2560 camera drag');
  await page.locator('#cameraPreset').selectOption('top');
  const top = await camera();
  assert.ok(Math.abs(top.pitch - Math.PI/2) < .01,'Top camera did not face down');
  return {start,end,top};
}

async function checkBrowser(name,browser) {
  for (const dpr of [1, 2]) {
    const lang = dpr === 1 ? 'tr' : 'en';
    const page = await browser.newPage({ offline:true, viewport:{width:1440,height:900}, deviceScaleFactor:dpr,
      locale:lang === 'tr' ? 'tr-TR' : 'en-US', reducedMotion:'reduce' });
    const errors = [];
    const messages = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      messages.push(`${m.type()}: ${m.text().slice(0,500)}`);
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    try {
      await page.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+`?lang=${lang}#build/o11d/950`);
      await page.waitForSelector('#showBuilds');
      await page.evaluate(() => { location.hash = 'metrics'; });
      await page.reload();
      await page.waitForSelector('#showBuilds');
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('#caseLabel').textContent(), 'Lian Li O11D EVO RGB');
      const camera = () => page.evaluate(() => window.sceneCamera());
      const start = await camera();
      assert.equal(await page.evaluate(() => devicePixelRatio), dpr);
      const canvas = page.locator('#view canvas').last();
      const box = await canvas.boundingBox();
      assert.ok(box);
      const before = await canvas.screenshot();
      await page.mouse.move(box.x+box.width*.45, box.y+box.height*.45);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.7, box.y+box.height*.58, {steps:12});
      await page.mouse.up();
      const rotated = await canvas.screenshot();
      const end = await camera();
      assert.ok(end.yaw < start.yaw && end.pitch > start.pitch && end.zoom === start.zoom);
      assert.ok(!before.equals(rotated), 'Camera drag did not change the overlay');
      await page.locator('#mountMode').click();
      assert.deepEqual(await camera(), end);
      assert.ok(!rotated.equals(await canvas.screenshot()), 'Mount overlay did not change');
      await page.locator('[data-fan="rear"]').click();
      await page.locator('#mountDetails summary').press('Enter');
      await page.locator('#delta0').fill('20');
      const note = await page.locator('#mountNote').textContent();
      assert.match(note, /MOUNT_RAIL_ALIGNMENT.*20 mm.*1 mm/);
      assert.match(note, lang === 'tr' ? /CFD engellendi/ : /CFD blocked/);
      await page.locator('#zeroMount').press('Enter');
      assert.equal(await page.locator('#delta0').inputValue(), '0');
      await page.keyboard.press('Escape');
      await closed(page);
      const pair = await checkPair(page,camera);
      if(name==='chromium')await checkLayers(page);
      for (const size of o11dViewports) await checkViewport(page,...size);
      await page.setViewportSize({width:1440,height:900});
      const apnx = [];
      let wideScene;
      for (const id of ['apnx','apnx160']) {
        apnx.push(await checkAPNX(page,id,lang,name));
        for (const [width,height] of apnxViewports) {
          await checkViewport(page,width,height);
          if (width === 2560 && id==='apnx160') wideScene = await checkWideScene(page,canvas,camera);
        }
        await page.setViewportSize({width:1440,height:900});
      }
      await openProfile(page,await profileInput(name,'vertical'));
      await page.locator('#gpuWorkshop').press('Enter');
      assert.equal(await page.inputValue('#gpuKit'),'vg4v4');
      await page.selectOption('#gpu-height','20.32');
      assert.ok(await page.isDisabled('#applyGpu'));
      await page.click('[data-pose="tilt"]');
      assert.match(await page.innerText('#gpuReport'),/19\.97 mm/);
      await page.click('#applyGpu');
      assert.equal((await draft(page)).design.gpuMount.angle,10);
      await page.locator('#undo').click();
      assert.equal((await draft(page)).design.gpuMount.kit,'vg4v4');
      assert.deepEqual(errors, []);
      const row = {browser:name,version:browser.version(),dpr,lang,threeDDrag:'PASS',mountPreview:'PASS',gpuWorkshop:'PASS',
        responsiveViewports:'PASS',o11dViewports,apnxViewports,wideScene,pair,apnx,errors};
      results.push(row);
      console.log(row);
    } catch (error) {
      const viewport = page.viewportSize();
      const prefix = `${output}.${name}-${dpr}x-${viewport.width}x${viewport.height}`;
      await page.screenshot({path:`${prefix}.png`,timeout:5000}).catch(e => messages.push(e.message));
      await writeFile(`${prefix}.log`,[error.stack,...errors,...messages].join('\n')+'\n');
      throw error;
    } finally {
      await page.close();
    }
  }
}

for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch({args: name === 'chromium' ? ['--enable-unsafe-swiftshader','--use-angle=swiftshader'] : []});
  try {
    await checkBrowser(name,browser);
  } finally {
    await browser.close();
  }
}
await writeFile(output, JSON.stringify({generated:new Date().toISOString(),results}, null, 2)+'\n');
