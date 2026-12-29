// Optional integration test. Requires Chrome and playwright-core. Operates on the built offline file.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

async function test() {
  const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 980}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {if (m.type() === 'error') errors.push(m.text())});
    const click = id => page.click('#' + id);
    const choose = key => page.selectOption('#engPart', key);
    const param = k => page.locator(`[data-param="${k}"]`);
    async function download(id) {
      const [file] = await Promise.all([page.waitForEvent('download'), click(id)]);
      return JSON.parse(readFileSync(await file.path(), 'utf8'));
    }
    await page.goto(pathToFileURL(process.env.AIRFLOW_HTML||resolve(__dirname, '../../pc_airflow_studio.html')).href);
    const lower = page.locator('[data-fan^="bottom_"]');
    await page.selectOption('#case','antec_flux_pro');
    assert.ok(await page.isHidden('#setLower'));
    assert.equal(await lower.count(),3);
    assert.match(await page.textContent('#lowerLabel'),/PSU üstü · 3 × 120 mm/);
    for(const width of [350,768,1440]){
      await page.setViewportSize({width,height:900});
      assert.ok(await page.locator('#lowerIntake').evaluate(el=>el.scrollWidth<=el.clientWidth && el.offsetHeight>=44));
    }
    await page.click('[data-fan="bottom_mid"]');
    await page.click('[data-dir="1"]');await click('apply');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),1);
    await click('lowerIntake');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await click('undo');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),1);
    await click('lowerIntake');await click('profiles');
    const flux=await download('export');await click('close');
    for(const k of ['bottom_rear','bottom_mid','bottom_front'])assert.equal(flux.studio.fans[k].dir,1);
    await page.reload();assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await click('reset');await click('library');await page.click('[data-kind=case]');
    await page.fill('#query','flux pro');
    await page.click('[data-id="v4_dut6uo_uqn2zy"]');
    assert.match(await page.textContent('#facts4'),/PSU üstü: 3 × 120 mm/);
    await click('apply4');await click('lowerIntake');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await page.selectOption('#cooler','arctic_liquid_freezer_360');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await click('reset');assert.equal(await lower.count(),0);
    console.log('Flux Pro: quick + catalogue, individual + bulk intake, undo, export, reload, AIO OK');
    await click('setLower');await page.selectOption('#lowerConfig',{label:'3 × 120 mm'});
    await click('saveLower');await click('lowerIntake');
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await click('profiles');const manual=await download('export');await click('close');
    assert.deepEqual(manual.studio.lowerOverride,{count:3,size:120});
    await click('reset');await click('profiles');
    await page.setInputFiles('#jsonFile',{name:'custom.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manual))});
    await page.waitForSelector('dialog[open]',{state:'hidden'});
    assert.equal(await lower.filter({hasText:'Giriş'}).count(),3);
    await click('setLower');await page.selectOption('#lowerConfig',{label:'Standart önizleme'});
    await click('saveLower');assert.equal(await lower.count(),0);
    console.log('Manual lower row: add, export, import, restore OK');
    await click('profiles');
    await click('example4');
    await click('engineering');
    await param('hole').fill('3');
    assert.ok(await page.isDisabled('#engApply'));
    await param('hole').fill('1.9');
    await choose('gpu');
    assert.equal(await page.textContent('#engError'), '');
    await choose('cooler');
    await param('fpi').fill('19');
    await param('pump').fill('2500');
    await choose('rear');
    await param('root').fill('45');
    await param('y').fill('-4');
    const rotor = await download('engRotor');
    const saved = require('../validation/rotor-final5/input.json');
    assert.ok(Math.abs(rotor.inlet-saved.inlet)<1e-9);
    assert.deepEqual({...rotor, inlet: saved.inlet}, saved);
    for (const width of [1440,1024,768,390,350]) {
      await page.setViewportSize({width, height: 820});
      assert.equal(await page.locator('dialog').evaluate(d=>d.scrollWidth-d.clientWidth), 0);
    }
    await page.setViewportSize({width: 1440, height: 980});
    await click('engApply');
    await click('library');
    await page.click('[data-kind=fan]');
    await page.selectOption('#socket4','bottom_mid');
    await page.fill('#query','P14 Max');
    await page.locator('#facts4 h3').filter({hasText:/P14 Max/i}).waitFor();
    assert.match(await page.innerText('#facts4'),/Çap değişikliği/);
    await click('apply4');
    await click('profiles');
    const profile = await download('export');
    const next = await download('export8');
    assert.equal(next.version,8);assert.deepEqual(next.studio.mounts,profile.studio.mounts);
    assert.equal(profile.version, 5);
    assert.equal(profile.studio.mounts.rear[1],-4);
    const fans = profile.studio.fans;
    assert.equal(fans.bottom_rear.model, fans.bottom_mid.model);
    assert.equal(fans.bottom_front.model, fans.bottom_mid.model);
    assert.equal(fans.bottom_mid.dir, 1);
    await click('close');
    await page.reload();
    await click('profiles');
    await page.setInputFiles('#jsonFile', {name:'test.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(profile))});
    await page.waitForSelector('dialog[open]', {state:'hidden'});
    await click('engineering');
    await choose('rear');
    assert.equal(await param('root').inputValue(),'45');
    await choose('bottom_mid');
    assert.equal(await param('bolt').inputValue(),'124.5');
    await click('close');await click('profiles');
    await page.setInputFiles('#jsonFile',{name:'roundtrip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(next))});
    await page.waitForSelector('dialog[open]',{state:'hidden'});await click('profiles');
    assert.deepEqual(await download('export8'),next);
    await click('close');await click('apnxExample');await click('profiles');
    const apnx=await download('export8');assert.equal(apnx.studio.case,'apnx_v2');
    await click('export');assert.match(await page.innerText('#error'),/V8 JSON/);
    await click('close');await click('profiles');
    const base=await import('./engine.js');
    for(const version of [2,3,4,5,6]){
      const studio=base.initial();if(version===2)delete studio.design;
      await page.setInputFiles('#jsonFile',{name:`v${version}.json`,mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version,studio}))});
      await page.waitForSelector('dialog[open]',{state:'hidden'});await click('profiles');
      const out=await download('export8');assert.equal(out.version,8);assert.deepEqual(out.studio,base.initial());
    }
    assert.deepEqual(errors, []);
    console.log('Editor, archived rotor input, 120 to 140 mm conversion and profile import OK');
  } finally {await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
