// Use an offline Chrome context. Store originals separately from the compressed gallery.
import {chromium} from 'playwright-core';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [root,out,scope]=process.argv.slice(2);
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const builds=scope==='pilot'?[{id:'flagship'}]:await json('studio8/gallery/showcase.json');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const p=await browser.newPage({offline:true,locale:'tr-TR',reducedMotion:'reduce',viewport:{width:2560,height:1440}});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.addInitScript(()=>{let seed=771992;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)});
  const snap=async name=>{
    await p.mouse.move(1,1);
    await p.locator('#toast.show').waitFor({state:'hidden'});
    await p.screenshot({animations:'disabled',path:join(out,name+'.png')});
  };
  const product=async name=>{
    await p.selectOption('#sceneStyle','product');
    await p.evaluate(()=>window.baselineAngle());
    const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#saveProduct').evaluate(b=>b.click())]);
    await d.saveAs(join(out,name+'.png'));
    console.log(name);
  };
  await p.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+'?lang=tr#metrics');
  await p.waitForFunction(()=>window.sceneResources?.());
  assert.match(await p.locator('body').innerText(),/5090/);
  await snap('cover');
  for(const {id} of builds){
    assert.match(id,/^[a-z0-9-]+$/);
    const path=join(root,'profiles',id+'.json');
    assert.deepEqual(await json(path),await json(`studio8/profiles/${id}.json`));
    await p.click('#profiles');await p.setInputFiles('#jsonFile',path);
    await p.locator('dialog[open]').waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage['air8:draft']).gpu),(await json(path)).studio.gpu);
    await product(id);
    if(scope==='pilot')continue;
    const alternate=await json(path),middle=alternate.studio.fans.bottom_mid;
    if(middle&&!middle.rad&&!middle.locked){
      middle.dir=middle.dir?0:1;
      await p.click('#profiles');
      await p.setInputFiles('#jsonFile',{name:'alternate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(alternate))});
      await p.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage['air8:draft']).fans.bottom_mid.dir),middle.dir);
      await product(id+'-toggle');
      await p.click('#undo');
    }
    if(id==='vertical'){
      await p.click('#gpuWorkshop');await snap('workshop');
      await p.click('#backGpu');
      const [riser]=await Promise.all([p.waitForEvent('download'),p.click('#photoGpu')]);
      await riser.saveAs(join(out,'riser.png'));
      await p.click('[data-pose="tilt"]');await snap('tilt');
      console.log(await p.locator('#gpuReport').innerText());
      await p.click('#applyGpu',{timeout:5000});await snap('glass');
      await product('angled');
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
