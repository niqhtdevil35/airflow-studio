// Exercise the delivered HTML, including transformations applied after the source tests.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import references from '../studio8/gallery/models.json' with {type:'json'};
import showcase from '../studio8/gallery/showcase.json' with {type:'json'};
const models=[...showcase,...references];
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
  async function checkLowerRow() {
    const sample=await readJSON(join(profiles,'o11d.json'));
    const load=()=>openProfile({name:'routed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample))});
    const middle='[data-fan="bottom_mid"]', conflict=/Alt orta: güç kablosuyla/;
    const fan=sample.studio.fans.bottom_mid;
    fan.dir=0;
    Object.assign(sample.studio.twin,{wires:1,viaX:49,viaY:10,viaZ:65});
    await load();
    const empty=await draft();
    assert.equal(empty.fans.bottom_mid.dir,0);
    await click('#library');
    assert.match(await text('#facts4'),/Portable.*STEP yüzeyleri/);
    await page.keyboard.press('Escape');
    await closeDialog();
    for(const selector of ['#middleFan','#lowerIntake']){
      await click(selector);
      assert.match(await text('#toast'),conflict);
      assert.deepEqual(await draft(),empty);
    }
    await click(middle);
    await click('[data-dir="1"]');
    await click('#apply');
    assert.equal(await page.locator('dialog[open]').isVisible(),true,'An occupied cable path must block manual installation');
    assert.match(await text('#error'),conflict);
    assert.deepEqual(await draft(),empty);
    await click('#fanLibrary');
    assert.match(await text('.libCheck'),conflict);
    assert.ok(await page.locator('#apply4').isDisabled());
    await page.keyboard.press('Escape');
    await closeDialog();
    await click('[data-fan="rear"]');
    await page.locator('#target').selectOption('bottom_mid');
    await click('#apply');
    assert.match(await text('#error'),conflict);
    assert.deepEqual(await draft(),empty);
    await page.keyboard.press('Escape');
    await closeDialog();
    const changeRoute=async y=>{
      await click('#twin');
      await click('[data-tpage="routing"]');
      await page.locator('#t_viaY').fill(String(y));
      await click('#tApply');
    };
    await changeRoute(28);
    await closeDialog();
    await click(middle);
    await click('[data-dir="1"]');
    await click('#apply');
    await closeDialog();
    const installed=await draft();
    assert.equal(installed.fans.bottom_mid.dir,1);
    assert.equal(installed.twin.viaY,28);
    await changeRoute(10);
    assert.match(await text('#tError'),conflict);
    assert.deepEqual(await draft(),installed);
    await page.keyboard.press('Escape');
    await closeDialog();
    fan.dir=1;
    fan.mountMode='bracket';
    sample.studio.twin.viaY=28;
    await load();
    await click('#engineering');
    assert.match(await text('#engSources'),/Portable.*STEP yüzeyleri/);
    await page.locator('#engPart').selectOption('bottom_mid');
    await page.locator('[data-param="y"]').fill('60');
    assert.match(await text('#engIssues'),conflict);
    assert.ok(await page.locator('#engApply').isDisabled());
    await page.locator('[data-param="y"]').fill('5');
    assert.ok(await page.locator('#engApply').isEnabled());
    await page.keyboard.press('Escape');
    await closeDialog();
    fan.dir=0;
    fan.locked=true;
    sample.studio.fans.bottom_front.dir=0;
    await load();
    await click('#lowerIntake');
    assert.equal((await draft()).fans.bottom_front.dir,1);
    assert.equal((await draft()).fans.bottom_mid.dir,0);
    assert.ok(await page.locator('#lowerIntake').isDisabled());
    assert.match(await text('#lowerAction'),/2/);
    assert.doesNotMatch(await page.getAttribute('#lowerIntake','title'),/Alt fanların tümü/);
  }
  await page.goto(url(site?'./':'Start.html')+'?lang=en');
  assert.match(await page.title(),/Poyraz Flow/);
  const languageLabel = async () => assert.ok((await page.getAttribute('#language','aria-label')).startsWith(await text('#language')));
  await languageLabel();
  assert.deepEqual(await page.locator('.picker[role=group]').evaluateAll(groups=>groups.map(g=>g.getAttribute('aria-label'))),
    ['Showcase builds','Reference experiments']);
  assert.equal(await page.getAttribute('footer a:last-child','href'),
    `https://github.com/niqhtdevil35/airflow-studio/releases/download/v${pkg.version}/SHA256SUMS.txt`);
  assert.equal(await page.locator('[data-case]').count(),models.length);
  assert.equal(await page.getAttribute('[data-case][aria-pressed=true]','data-case'),'flagship');
  assert.equal(await page.locator('.trail').first().evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
  await click('#pause');
  assert.match(await page.getAttribute('#pause','aria-label'),/Pause/);
  await click('#pause');
  const links = await page.locator('#packages a').evaluateAll(all=>all.map(a=>a.href));
  assert.equal(links.length,4);
  assert.equal(await text('.logo small'),pkg.version+' · Preview');
  assert.deepEqual(links,['-Windows.zip','-Web.zip','-TR.pdf','.mp4'].map(suffix=>
    `https://github.com/niqhtdevil35/airflow-studio/releases/download/v${pkg.version}/Poyraz-Flow-8${suffix}`));
  assert.deepEqual(await page.locator('[data-case]').evaluateAll(rows=>rows.slice(0,3).map(r=>r.dataset.case)),
    ['flagship','desktop','vertical']);
  await click('#download');
  assert.ok(await page.locator('#packages').evaluate(el=>el.matches(':focus')));
  for (const [width,height] of [[320,700],[375,812],[571,768],[681,768],[812,375],[875,768],[1024,768],[1440,900]]) {
    await page.setViewportSize({width,height});
    await click('[data-case="masterbox"]');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`overflow ${width}`);
  }
  const expected = new Map();
  const alternate = new Map();
  const sweep = async id => {
    let sample;
    for(let rpm=600;rpm<=1500;rpm+=50){
      await page.locator('#rpm').evaluate((el,r)=>{el.value=r;el.dispatchEvent(new Event('input'));},rpm);
      const values = (await page.locator('.metrics strong').allTextContents()).map(Number);
      assert.ok(values.length===4 && values.every(Number.isFinite),`${id} ${rpm}`);
      if(rpm===950) sample=values.slice(0,2);
    }
    await click('#target');
    return sample;
  };
  const guide = await readFile(new URL('../docs/builds.md',import.meta.url),'utf8');
  for (const m of models) {
    await click(`[data-case="${m.id}"]`);
    assert.equal(await text('#title'),m.model);
    await page.locator('#case').evaluate(img=>img.decode());
    const original = await readJSON(join(profiles,m.id+'.json'));
    const row = guide.split('\n').find(line=>line.includes(`#build/${m.id}/${original.studio.fans.rear.rpm})`));
    const baseline = await text('#output');
    assert.equal(await page.inputValue('#rpm'),String(original.studio.fans.rear.rpm));
    expected.set(m.id,await sweep(m.id));
    assert.ok(row?.includes(`${baseline} → ${await text('#output')} CFM`),`Update docs/builds.md: ${m.id}`);
    original.studio.fans.rear.rpm = 950;
    assert.deepEqual(await download('#export'),original,m.id);
    assert.ok((await page.getAttribute('#open','href')).endsWith(`#build/${m.id}/950`));
    const mid=original.studio.fans.bottom_mid;
    assert.equal(await page.locator('#middle').isVisible(),!!mid,m.id);
    if(mid) {
      await page.locator('img#case').evaluate(img=>{img.previousSrc=img.src;});
      await click('#middle');
      assert.equal(await text('#speed'),'950');
      assert.ok(await page.locator('img#case').evaluate(async img=>{await img.decode();return img.src!==img.previousSrc;}));
      mid.dir=mid.dir?0:1;
      assert.equal((await text('#bill')).includes('bottom_mid ·'),!!mid.dir,m.id);
      assert.deepEqual(await download('#export'),original);
      const hash=`#build/${m.id}/950/mid-${mid.dir}`;
      assert.ok((await page.getAttribute('#open','href')).endsWith(hash));
      alternate.set(hash,await sweep(hash));
      await click('#middle');
    }
  }
  await click('[data-case="o11d"]');
  assert.deepEqual(await page.locator('.metrics strong').allTextContents(),['118.7','81.0','26.6','+0.24']);
  await page.locator('#middle').press('Enter');
  assert.deepEqual(await page.locator('.metrics strong').allTextContents(),['98.9','80.1','26.3','+0.06']);
  assert.match(await text('#change'),/Intake -19\.8 CFM/);
  await page.locator('#middle').press('Space');
  assert.equal(await text('#row'),'Bottom row · 3/3 × 120 mm');
  await page.locator('#rpm').press('ArrowLeft');
  assert.equal(await text('#speed'),'1400');
  await click('#reset');
  await click('#target');
  await click('#language');
  await languageLabel();
  assert.equal(await text('#output'),'72,8');
  assert.match(await text('#change'),/-8,2 CFM/);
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
  assert.deepEqual(await bars(),[117.6,72.8]);
  assert.equal((await draft()).fans.rear.rpm,950);
  const before = await draft();
  await click('#full');
  assert.ok(await page.locator('#mountMode').evaluate(button=>{
    const {x,y,width,height}=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x+width/2,y+height/2));
  }),'Mount is covered by the enlarged stage');
  await click('#mountMode');
  assert.equal(await page.getAttribute('#stage.large','data-style'),'mount');
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#workspace #mountMode').isVisible());
  assert.equal(await page.getAttribute('#mountMode','aria-pressed'),'true');
  await click('[data-fan="rear"]');
  await page.locator('#mountDetails summary').press('Enter');
  const dx=page.locator('#delta0');
  for(const value of ['', '201', '-201']) {
    await dx.fill(value);
    assert.equal(await dx.getAttribute('aria-invalid'),'true');
    assert.equal(await page.locator('#apply').isDisabled(),true);
    assert.match(await text('#mountNote'),/MOUNT_INVALID_OFFSET/);
  }
  await dx.fill('20');
  assert.match(await text('#mountNote'),/MOUNT_RAIL_ALIGNMENT.*20 mm.*1 mm.*CFD/);
  await click('#apply');
  assert.ok(await page.locator('dialog[open]').isVisible());
  await page.locator('#zeroMount').press('Enter');
  assert.equal(await dx.inputValue(),'0');
  assert.equal(await dx.getAttribute('aria-invalid'),'false');
  assert.equal(await page.locator('#apply').isEnabled(),true);
  await page.locator('#delta1').fill('1');
  assert.deepEqual(await draft(),before);
  await click('#apply');
  await closeDialog();
  assert.deepEqual((await draft()).mounts.rear,[0,1,0]);
  await click('#undo');
  await click('#mountMode');
  assert.deepEqual(await draft(),before);
  console.log('Mount preview, invalid offsets, reset, rail slide and undo passed.');
  await page.goto(url('PoyrazFlow.html')+'#build/north/945');
  assert.deepEqual(await draft(),before);
  assert.equal(await page.locator('dialog').isVisible(),false);
  await page.goto(url('PoyrazFlow.html')+'#build/north/950');
  await page.waitForSelector('dialog[open]');
  assert.deepEqual(await draft(),before);
  await page.keyboard.press('Escape');
  await closeDialog();
  assert.deepEqual(await draft(),before);
  for(const [hash,values] of alternate) {
    await page.goto(editor+hash);
    await page.waitForSelector('dialog[open]');
    await click('#open');
    await closeDialog();
    assert.deepEqual(await bars(),values,hash);
    assert.equal((await draft()).fans.bottom_mid.dir,Number(hash.at(-1)));
    if (hash.includes('/o11d/')) {
      await click('#middleFan');
      assert.equal((await draft()).fans.bottom_mid.dir,1);
      assert.deepEqual(await bars(),expected.get('o11d'));
      await click('#undo');
      assert.equal((await draft()).fans.bottom_mid.dir,0);
    }
    await click('#undo');
    assert.deepEqual(await draft(),before);
  }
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
    const current=await draft(),original=(await readJSON(join(profiles,file))).studio;
    assert.equal(current.case,original.case,file);
    assert.equal(await page.locator('#middleFan').isVisible(),!!original.fans.bottom_mid,file);
    assert.equal(current.fans.bottom_mid?.dir,original.fans.bottom_mid?.dir,file);
    assert.equal(await page.locator('#visionCable').isVisible(),['vm.json','vmd.json'].includes(file),file);
    if(['a3.json','v100.json','sup01.json','l207.json'].includes(file)){
      await click('#twin');
      await click('#tRemove');
      await closeDialog();
      const off=await draft();
      assert.equal(off.twin,undefined,file);
      assert.deepEqual(off.fans,current.fans,file);
      assert.deepEqual(off.mounts,current.mounts,file);
    }
  }
  await checkLowerRow();
  // A link opened during an edit should wait for the dialog and ask about the latest selection.
  const unchanged=await draft();
  await click('#profiles');
  await page.goto(editor+'#build/north/950');
  await page.goto(editor+'#build/o11d/1050/mid-0');
  assert.ok(await page.locator('#example4').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('#gallery #open').waitFor();
  assert.equal(await text('#gallery #speed'),'1050');
  assert.equal(await page.getAttribute('#gallery #middle','aria-pressed'),'false');
  await page.keyboard.press('Escape');
  await closeDialog();
  assert.deepEqual(await draft(),unchanged);
  await click('#profiles');
  await click('#example4');
  assert.deepEqual(await bars(),[118.7,81.0]);
  async function checkEnergy(temp){
    await click('#energyReport');
    const card=await text('dialog');
    assert.match(card,/510 W/);
    assert.ok(card.replaceAll(',','.').includes(temp+' °C'),card.slice(0,240));
    const csv=await page.getAttribute('a[download="measurements.csv"]','href');
    await page.setInputFiles('#validationCSV',{name:'example.csv',mimeType:'text/csv',buffer:Buffer.from(decodeURIComponent(csv.split(',')[1]))});
    await page.waitForFunction(()=>document.getElementById('validationResult').textContent.length>0);
    assert.match(await text('#validationResult'),/Sentetik|Synthetic/);
    await click('#close');await closeDialog();
  }
  await checkEnergy('29.6');
  await click('.sceneSettings summary');
  await click('#pinA');
  await click('[data-fan="rear"]');
  assert.equal(await page.inputValue('#rpm'),'1450');
  await page.locator('#rpm').evaluate(el=>{el.value='950';el.dispatchEvent(new Event('input'));});
  await click('#apply');
  await click('#switchAB');
  assert.deepEqual(await bars(),[118.7,81.0]);
  for(const [action,rpm] of [['undo',950],['redo',1450]]){
    await click('#'+action);
    assert.equal((await draft()).fans.rear.rpm,rpm);
    await click('#fieldPair');
    await page.waitForSelector('#pairOutput');
    assert.match(await text('#pairSummary'),/A\s+1450 RPM.*B\s+950 RPM.*-8[.,]2 CFM/);
    await click('#close');await closeDialog();
  }
  await click('#switchAB');
  assert.deepEqual(await bars(),[117.6,72.8]);
  await checkEnergy('29.7');
  await click('#undo');
  assert.equal((await draft()).fans.rear.rpm,1450);
  await click('#redo');
  await click('#profiles');
  const out = await download('#export8');
  assert.equal(out.version,8);
  assert.equal(out.studio.fans.rear.rpm,950);
  const saved=await draft();
  for(const action of ['cancel','confirm','clean']){
    if(action==='clean')await page.evaluate(()=>localStorage.removeItem('air8:draft'));
    await page.goto(url(site?'./':'Start.html')+'?lang=en#build/o11d/1450');
    await click('#pair');
    await page.waitForSelector('#showBuilds');
    if(action!=='clean'){
      await page.waitForSelector('#gallery');
      assert.deepEqual(await draft(),saved);
      if(action==='cancel'){
        await page.keyboard.press('Escape');await closeDialog();
        assert.deepEqual(await draft(),saved);
        continue;
      }
      await click('#open');
    }
    // Wait for both CPU grids with the same deadline as other editor actions.
    await page.waitForSelector('#pairOutput');
    assert.match(await text('#pairSummary'),/A\s+1450 RPM.*B\s+950 RPM.*-8\.2 CFM/);
    assert.equal((await draft()).fans.rear.rpm,1450);
    await click('#close');await closeDialog();
    console.log(`Gallery comparison: ${action} passed`);
  }
  // The redo stack still needs a local part even after Undo removes it from the scene.
  await click('#library');await click('[data-kind="gpu"]');
  await click('#custom4 > summary');
  await page.fill('#partName4','RC8 redo GPU');
  await click('#add4');await page.waitForSelector('#delete4');
  await click('#apply4');await closeDialog();
  const localGPU=(await draft()).gpu;
  assert.match(localGPU,/^local_/);
  await click('#undo');assert.notEqual((await draft()).gpu,localGPU);
  await click('#library');await click('[data-kind="gpu"]');
  await page.selectOption('#origin','local');await click('#custom4 > summary');
  page.once('dialog',dialog=>dialog.accept());
  await click('#delete4');
  assert.match(await text('#editMsg'),/profilde kullanılıyor/);
  await click('#close');await closeDialog();
  await click('#redo');assert.equal((await draft()).gpu,localGPU);
  await page.setViewportSize({width:390,height:844});
  await click('#full');
  for(const id of ['mountMode','lbm'])assert.ok(await page.locator('#'+id).evaluate(button=>{
    const {x,y,width,height}=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(x+width/2,y+height/2));
  }),`Phone: ${id} covered`);
  // Inspect a real frame at phone width, before the canvas flattens the labels.
  const screen=page.locator('#view canvas').last();
  await screen.evaluate(canvas=>{
    const ctx=canvas.getContext('2d'), {clearRect,fillText}=ctx;
    ctx.clearRect=function(...args){canvas.labels=[];return clearRect.apply(this,args)};
    ctx.fillText=function(text,x,y,...rest){
      if(/^Ø.* mm$/.test(text))canvas.labels.push([x,y]);
      return fillText.call(this,text,x,y,...rest);
    };
  });
  await click('#mountMode');
  await page.waitForFunction(()=>document.querySelector('#view canvas:last-child').labels?.length>0);
  const labels=await screen.evaluate(canvas=>canvas.labels);
  assert.ok(labels.length>=3);
  for(const [i,[x,y]] of labels.entries()){
    assert.ok(labels.slice(i+1).every(([u,v])=>Math.abs(x-u)>=86||Math.abs(y-v)>=20),'Overlapping mount labels');
  }
  await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  console.log(`${site || 'Offline'} · Chrome ${browser.version()} · ${files.length} profiles · ${models.length} builds × 19 RPM samples and ${alternate.size} center fan variants · EN/TR, motion, keyboard, draft, cable clearance, A/B, undo/redo and JSON passed`);
} catch (error) {
  console.error('Browser errors:',errors.map(e=>e.slice(0,320)));
  console.error('Page:',await page.evaluate(()=>({
    file:location.pathname.split('/').pop(),title:document.title,ready:document.readyState,
    gallery:!!document.getElementById('explorer'),editor:!!document.getElementById('studio'),
    dialog:document.querySelector('dialog[open]')?.getAttribute('aria-label'),
    comparison:document.getElementById('pairStatus')?.textContent,
    text:document.body.innerText.slice(0,160),
  })).catch(e=>e.message));
  throw error;
} finally {
  await browser.close();
}
