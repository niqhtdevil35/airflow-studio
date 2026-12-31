// Deterministic evidence from an unpacked build. Keep the PNGs outside Git.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [root,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const p=await browser.newPage({offline:true,locale:'tr-TR',reducedMotion:'reduce',viewport:{width:1920,height:1080}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.addInitScript(()=>{let seed=771992;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)});
  const click=s=>p.locator(s).click();
  const snap=async(name,selector)=>{
    await p.mouse.move(1,1);
    await p.locator('#toast.show').waitFor({state:'hidden'});
    await p.evaluate(()=>document.fonts.ready);
    await (selector?p.locator(selector):p).screenshot({animations:'disabled',path:join(out,`${name}.png`)});
    console.log(name);
  };
  const load=async key=>{
    await click('#profiles');await p.setInputFiles('#jsonFile',join(root,'profiles',key+'.json'));
    await p.locator('dialog[open]').waitFor({state:'hidden'});
  };
  const download=async(selector,file)=>{
    const [data]=await Promise.all([p.waitForEvent('download'),click(selector)]);
    await data.saveAs(join(out,file+'.png'));
  };
  await p.goto(pathToFileURL(join(root,'Start.html')).href+'?lang=en#build/o11d/1450');
  await snap('start');
  await p.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+'?lang=tr#metrics');
  await load('o11d');await p.selectOption('#sceneStyle','product');await snap('o11d');
  await p.evaluate(()=>window.baselineAngle());await snap('matched-o11d');
  await click('#center');
  await click('#fieldPair');await p.waitForSelector('#pairOutput');
  console.log(await p.locator('#pairSummary').innerText());
  for(const mode of ['both','delta','wipe']){
    await p.selectOption('#pairMode',mode);await download('#pairPNG',mode);
  }
  await p.selectOption('#pairMode','both');
  await p.setViewportSize({width:1366,height:768});await snap('pair-window');
  await click('#close');await snap('compact');
  await p.setViewportSize({width:1920,height:1080});
  await click('#energyReport');await p.setInputFiles('#validationCSV','docs/rc8/measurements.csv');
  await p.waitForFunction(()=>document.querySelector('#validationResult').textContent.length>0);
  console.log(await p.locator('#validationResult').innerText());await snap('energy','dialog');await click('#close');
  await click('#volumeLab');await p.check('#forceCPU');await p.waitForSelector('#sliceOptions');
  await p.selectOption('#quantity','1');await snap('field','dialog');
  await p.selectOption('#kind','lines');await click('#project');await snap('lines');
  await click('#clearField');await click('#mountMode');await snap('mount');
  await p.evaluate(()=>window.baselineAngle());await snap('matched-mount');
  await click('[data-fan="rear"]');
  await click('#operatingPoint summary');await snap('point','#operatingPoint');await click('#operatingPoint summary');
  await p.locator('#mountDetails summary').press('Enter');await p.fill('#delta0','20');await snap('reject');
  await snap('reason','#mountDetails');await click('#zeroMount');await p.fill('#delta1','20');
  await snap('valid','#mountDetails');await p.keyboard.press('Escape');
  for(const id of ['apnx','apnx160']){
    await load(id);await p.selectOption('#sceneStyle','product');await click('#center');await snap(id);
    if(id==='apnx'){
      await click('.sceneSettings summary');await download('#saveProduct','product');await click('.sceneSettings summary');
    }
    await p.evaluate(()=>window.baselineAngle());await snap('matched-'+id);
  }
  await p.setViewportSize({width:390,height:844});await snap('matched-phone');await click('#center');await snap('phone');
  await p.setViewportSize({width:2560,height:1440});await click('#mountMode');await snap('wide');
  await p.selectOption('#cameraPreset','top');await snap('top');
  await p.setViewportSize({width:1920,height:1080});
  const traces={};
  for(const id of ['o11d','mini2','vm','sup01','apnx']){
    await load(id);await click('#center');await click('#volumeLab');await p.check('#forceCPU');
    await p.waitForSelector('#sliceOptions');await p.selectOption('#kind','lines');await click('#project');
    await p.waitForSelector('#clearField');traces[id]=await p.evaluate(()=>window.traceStats());
    console.log(id,traces[id]);assert.ok(traces[id]?.visible>0);await click('#clearField');
  }
  await writeFile(join(out,'traces.json'),JSON.stringify(traces,null,2)+'\n');
  await writeFile(join(out,'errors.json'),JSON.stringify(errors));assert.deepEqual(errors,[]);
}finally{await browser.close()}
