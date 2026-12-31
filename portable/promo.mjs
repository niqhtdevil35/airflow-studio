// Run from the repository root on an unpacked Windows or Web build.
import {chromium} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import pkg from './package.json' with {type:'json'};
import {exportStyle} from './export-style.mjs';

const [root,out,hero='flagship',camera='product',lang='tr',lighting='product',version=pkg.version]=process.argv.slice(2);
assert.equal(version,pkg.version);
assert.ok(['product','classic'].includes(lighting)&&['en','tr'].includes(lang));
assert.match(hero,/^[a-z0-9-]+$/);
await mkdir(join(out,'frames'),{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const p=await browser.newPage({offline:true,locale:lang==='tr'?'tr-TR':'en-US',reducedMotion:'reduce',viewport:{width:1920,height:1080}});
const errors=[],records={};
p.on('pageerror',e=>errors.push(e.message));
const click=s=>p.locator(s).click();
let profile=hero;
async function ready(){
  await p.mouse.move(1,1);
  await p.locator('#toast.show').waitFor({state:'hidden'});
  await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
}
async function record(name){
  records[name]={profile,version,lang,seed:771992, ...await p.evaluate(()=>({camera:window.sceneCamera?.()??'gallery',style:document.querySelector('#sceneStyle')?.value??'gallery'}))};
}
async function snap(name){
  if(profile==='o11d' && name.startsWith('rpm'))await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await ready();await record(name);
  await p.screenshot({path:join(out,name+'.png'),animations:'disabled'});
}
async function download(name,id){
  await ready();await record(name);
  records[name].style=exportStyle(id,records[name].style);
  const [file]=await Promise.all([p.waitForEvent('download'),p.locator(id).evaluate(b=>b.click())]);
  await file.saveAs(join(out,name+'.png'));
}
async function load(id){
  profile=id;
  await click('#profiles');await p.setInputFiles('#jsonFile',join(root,'profiles',id+'.json'));
  await p.locator('dialog[open]').waitFor({state:'hidden'});
  await p.selectOption('#sceneStyle',lighting);await p.selectOption('#cameraPreset',camera);
  await p.locator('aside.left').evaluate(el=>el.scrollTop=0);
}
try{
  await p.addInitScript(()=>{let seed=771992;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)});
  for(const file of ['Start.html','PoyrazFlow.html'])assert.ok((await readFile(join(root,file),'utf8')).includes(version));
  await p.setViewportSize({width:1500,height:1360});
  await p.goto(pathToFileURL(join(root,'Start.html')).href+'?lang='+lang+'#build/'+hero+'/1450');
  await p.locator(`[data-case="${hero}"][aria-pressed=true]`).waitFor();await snap('gallery');
  await click('[data-case="o11d"]');profile='o11d';
  await p.setViewportSize({width:1500,height:1300});
  for(const rpm of [1450,950]){
    if(rpm===950)await click('#target');
    console.log(rpm,await p.locator('.metrics strong').allTextContents());await snap('rpm'+rpm);
  }
  await p.setViewportSize({width:1920,height:1080});
  await p.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+'?lang='+lang+'#metrics');
  await p.waitForFunction(()=>window.sceneResources?.()?.triangles>0);
  await load(hero);await snap('editor');await download('product','#saveProduct');
  await p.selectOption('#sceneStyle','flow');await click('[data-mode=flow]');await download('flow','#saveAnalysis');
  await load('vertical');await download('vertical','#saveProduct');
  await p.setViewportSize({width:1600,height:1650});
  await click('#gpuWorkshop');await snap('workshop');await click('#backGpu');await download('bracket','#photoGpu');
  await click('[data-pose=tilt]');await snap('glass');await click('#close');
  await p.setViewportSize({width:1920,height:1080});
  await load('o11d');await click('#profiles');await snap('profiles');await click('#close');
  await click('#mountMode');await snap('mount');await click('[data-fan=rear]');
  await p.setViewportSize({width:1600,height:1550});
  await click('#operatingPoint summary');await snap('point');await click('#operatingPoint summary');
  await p.setViewportSize({width:1920,height:1080});
  await p.locator('#mountDetails summary').press('Enter');await p.fill('#delta0','20');await snap('limit');
  await p.keyboard.press('Escape');await p.selectOption('#sceneStyle','flow');await click('[data-mode=flow]');
  await p.setViewportSize({width:1600,height:900});await ready();
  let n=0;
  const frame=async()=>p.screenshot({path:join(out,'frames',`${String(n++).padStart(3,'0')}.jpg`),quality:94});
  const hold=async count=>{for(let i=0;i<count;i++)await frame()};
  await record('tour');
  const b=await p.locator('#view').boundingBox(),x=b.x+b.width*.85,y=b.y+b.height*.4;
  await p.mouse.move(x,y);await p.mouse.down();
  for(let i=0;i<40;i++){
    const u=Math.sin(Math.PI*i/39)**2;
    await p.mouse.move(x-220*u,y+38*u);await frame();
  }
  await p.mouse.up();await click('[data-fan=rear]');await hold(26);await click('#close');
  await hold(6);await click('#fieldPair');await p.waitForSelector('#pairOutput');await ready();
  console.log(await p.innerText('#pairSummary'));await snap('pair');await hold(30);
  await p.selectOption('#pairMode','delta');await hold(18);
  assert.deepEqual(errors,[]);assert.equal(n,120);
  await writeFile(join(out,'capture.json'),JSON.stringify(records,null,2));
}finally{await browser.close()}
