// Exercise the delivered HTML, including transformations applied after the source tests.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import models from '../studio8/gallery/models.json' with {type:'json'};
import pkg from './package.json' with {type:'json'};

const root = resolve(process.argv[2] || 'dist');
const site = process.argv[3];
const url = name => site ? new URL(name,site).href : pathToFileURL(join(root,name)).href;
const profiles = join(root,'profiles');
const readJSON = async path => JSON.parse(await readFile(path,'utf8'));
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const page = await browser.newPage({offline:!site,locale:'en-US',reducedMotion:'reduce',
  viewport:{width:1366,height:800}});
const errors = [];
try {
  page.setDefaultTimeout(45000);
  console.log(`Chrome ${browser.version()} on ${process.platform}`);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{
    if (/^https?:/.test(r.url()) && !(site && r.url().startsWith(site))) errors.push(r.url());
  });
  page.on('requestfailed',r=>errors.push(`${r.resourceType()}: ${r.failure()?.errorText}`));
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).textContent();
  const download = async selector => {
    const [d] = await Promise.all([page.waitForEvent('download'),click(selector)]);
    return readJSON(await d.path());
  };
  const draft = () => page.evaluate(()=>JSON.parse(localStorage.getItem('air8:draft')));
  const bars = async () => (await page.locator('#bars b').allTextContents()).map(v=>parseFloat(v.replace(',','.')));
  const closeDialog = () => page.locator('dialog[open]').waitFor({state:'hidden'});
  const openProfile = async file => {
    await click('#profiles');
    await page.setInputFiles('#jsonFile',file);
    await closeDialog();
  };
  await page.goto(url(site?'./':'Start.html')+'?lang=en');
  assert.match(await page.title(),/Poyraz Flow/);
  assert.equal(await page.locator('[data-case]').count(),models.length);
  assert.equal(await page.locator('.trail').first().evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
  await click('#pause');
  assert.match(await page.getAttribute('#pause','aria-label'),/Pause/);
  await click('#pause');
  const links = await page.locator('#packages a').evaluateAll(all=>all.map(a=>a.href));
  assert.equal(links.length,4);
  for(const link of links) assert.ok(link.includes(`/releases/download/v${pkg.version}/Poyraz-Flow-8`),link);
  await click('#download');
  assert.ok(await page.locator('#packages').evaluate(el=>el.matches(':focus')));
  for (const [width,height] of [[320,700],[375,812],[812,375],[875,768],[1024,768],[1440,900]]) {
    await page.setViewportSize({width,height});
    await click('[data-case="masterbox"]');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  }
  const expected = new Map();
  const guide = await readFile(new URL('../docs/builds.md',import.meta.url),'utf8');
  for (const m of models) {
    await click(`[data-case="${m.id}"]`);
    assert.equal(await text('#title'),m.model);
    await page.locator('#case').evaluate(img=>img.decode());
    const original = await readJSON(join(profiles,m.id+'.json'));
    const row = guide.split('\n').find(line=>line.includes(`#build/${m.id}/${original.studio.fans.rear.rpm})`));
    const baseline = await text('#output');
    assert.equal(await page.inputValue('#rpm'),String(original.studio.fans.rear.rpm));
    for(let rpm=600;rpm<=1500;rpm+=50){
      await page.locator('#rpm').evaluate((el,r)=>{el.value=r;el.dispatchEvent(new Event('input'));},rpm);
      const values = (await page.locator('.metrics strong').allTextContents()).map(Number);
      assert.ok(values.length===4 && values.every(Number.isFinite),`${m.id} ${rpm}`);
      if(rpm===950) expected.set(m.id,values.slice(0,2));
    }
    await click('#target');
    assert.ok(row?.includes(`${baseline} → ${await text('#output')} CFM`),`Update docs/builds.md: ${m.id}`);
    original.studio.fans.rear.rpm = 950;
    assert.deepEqual(await download('#export'),original,m.id);
    assert.ok((await page.getAttribute('#open','href')).endsWith(`#build/${m.id}/950`));
  }
  await click('[data-case="o11d"]');
  assert.deepEqual(await page.locator('.metrics strong').allTextContents(),['98.9','80.1','26.3','+0.06']);
  await page.locator('#rpm').press('ArrowLeft');
  assert.equal(await text('#speed'),'1400');
  await click('#reset');
  await click('#target');
  await click('#language');
  assert.equal(await text('#output'),'71,5');
  assert.match(await text('#change'),/-8,6 CFM/);
  const editor = url('PoyrazFlow.html');
  assert.equal(await page.locator('#open').evaluate(a=>a.href),editor+'#build/o11d/950');
  await page.evaluate(()=>document.fonts.ready);
  console.log('Gallery passed. Opening the 3D editor with the keyboard.');
  await Promise.all([
    page.waitForURL(u=>u.href.split('#')[0]===editor,{waitUntil:'domcontentloaded'}),
    page.locator('#open').press('Enter'),
  ]);
  await page.waitForSelector('#showBuilds');
  assert.equal(await text('#caseLabel'),'Lian Li O11D EVO RGB');
  assert.deepEqual(await bars(),[98.3,71.5]);
  assert.equal((await draft()).fans.rear.rpm,950);
  const before = await draft();
  await page.goto(url('PoyrazFlow.html')+'#build/north/945');
  assert.deepEqual(await draft(),before);
  assert.equal(await page.locator('dialog').isVisible(),false);
  await page.goto(url('PoyrazFlow.html')+'#build/north/950');
  await page.waitForSelector('dialog[open]');
  assert.deepEqual(await draft(),before);
  await page.keyboard.press('Escape');
  await closeDialog();
  assert.deepEqual(await draft(),before);
  for(const m of models) {
    await click('#showBuilds');
    await click(`[data-case="${m.id}"]`);
    await click('#target');
    await click('#open');
    await closeDialog();
    assert.equal(await text('#caseLabel'),`${m.brand} ${m.model}`);
    assert.deepEqual(await bars(),expected.get(m.id),m.id);
    await click('#undo');
    assert.deepEqual(await draft(),before);
  }
  const files = (await readdir(profiles)).filter(f=>f.endsWith('.json'));
  for (const file of files) {
    await openProfile(join(profiles,file));
    assert.equal((await draft()).case,(await readJSON(join(profiles,file))).studio.case,file);
  }
  await click('#profiles');
  await click('#example4');
  assert.deepEqual(await bars(),[98.9,80.1]);
  await click('.sceneSettings summary');
  await click('#pinA');
  await click('[data-fan="rear"]');
  assert.equal(await page.inputValue('#rpm'),'1450');
  await page.locator('#rpm').evaluate(el=>{el.value='950';el.dispatchEvent(new Event('input'));});
  await click('#apply');
  await click('#switchAB');
  assert.deepEqual(await bars(),[98.9,80.1]);
  await click('#switchAB');
  assert.deepEqual(await bars(),[98.3,71.5]);
  await click('#undo');
  assert.equal((await draft()).fans.rear.rpm,1450);
  await click('#redo');
  await click('#profiles');
  const out = await download('#export8');
  assert.equal(out.version,8);
  assert.equal(out.studio.fans.rear.rpm,950);
  assert.deepEqual(errors,[]);
  console.log(`${site || 'Offline'} · Chrome ${browser.version()} · ${files.length} profiles · ${models.length} builds × 19 RPM samples · EN/TR, motion, keyboard, draft, A/B, undo/redo and JSON passed`);
} catch (error) {
  console.error('Browser errors:',errors.map(e=>e.slice(0,320)));
  console.error('Page:',await page.evaluate(()=>({
    file:location.pathname.split('/').pop(),title:document.title,ready:document.readyState,
    gallery:!!document.getElementById('explorer'),editor:!!document.getElementById('studio'),
    dialog:document.querySelector('dialog[open]')?.getAttribute('aria-label'),
    text:document.body.innerText.slice(0,160),
  })).catch(e=>e.message));
  throw error;
} finally {
  await browser.close();
}
