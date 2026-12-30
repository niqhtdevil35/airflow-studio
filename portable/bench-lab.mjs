// Matched Chrome runs, fixed viewport, camera and build. Only the GPU assembly changes.
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const [root,output]=process.argv.slice(2);
const profile=JSON.parse(await readFile(join(root,'profiles/flagship.json'),'utf8'));
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const viewport={width:1920,height:1080},errors=[];
  const page=await browser.newPage({offline:true,viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+'#metrics');
  const runs=[];
  for(const pose of ['horizontal','tilted','tilted','horizontal','horizontal','tilted']){
    const data=structuredClone(profile);
    if(pose==='tilted')Object.assign(data.studio.design,{vertical:true,gpuMount:{kit:'experimental',angle:10,height:0,depth:24}});
    await page.click('#profiles');
    await page.setInputFiles('#jsonFile',{name:'build.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['air8:draft']).design.vertical),pose==='tilted');
    const metrics=await page.evaluate(async()=>{
      const intervals=[],draw=[],frame=()=>new Promise(requestAnimationFrame);
      let last=await frame();
      for(let i=0;i<35;i++){
        const start=performance.now();window.baselineAngle();const elapsed=performance.now()-start;
        const now=await frame();
        if(i>=5){draw.push(elapsed);intervals.push(now-last)}last=now;
      }
      return {draw,intervals,...window.sceneResources()};
    });
    runs.push({pose,...metrics});
  }
  assert.deepEqual(errors,[]);
  const result={chrome:browser.version(),viewport,profile:'flagship',units:'ms',warmup:5,runs,summary:{}};
  for(const pose of ['horizontal','tilted']){
    const rows=runs.filter(r=>r.pose===pose);
    const stats=key=>{
      const sample=rows.flatMap(r=>r[key]).sort((a,b)=>a-b);
      return [50,95].map(p=>+sample[Math.ceil(sample.length*p/100)-1].toFixed(2));
    };
    result.summary[pose]={drawP50P95:stats('draw'),frameP50P95:stats('intervals'),triangles:rows[0].triangles};
  }
  console.log(result.summary);await writeFile(output,JSON.stringify(result)+'\n');
}finally{await browser.close()}
