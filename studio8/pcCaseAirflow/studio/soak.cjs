const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..'),version=process.argv[2]||'7.0',out=path.join(root,'evidence',version);
async function test(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']});
 const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const click=id=>p.locator('#'+id).click();p.setDefaultTimeout(20000);
 try{
  await p.goto(pathToFileURL(path.join(root,'out',version,'pc_airflow_studio.html')).href+'#metrics');
  await p.evaluate(()=>{window.framesMS=[];let last=performance.now();function step(t){if(t>last)framesMS.push(t-last);last=t;requestAnimationFrame(step)}requestAnimationFrame(step)});
  const start=performance.now(),log=path.join(out,'soak-'+Date.now()+'.jsonl');let i=0;
  do{
   await click('profiles');await p.setInputFiles('#jsonFile',path.join(root,'Airflow_Studio_6_Profiller','o11d.json'));
   await p.waitForSelector('dialog[open]',{state:'hidden'});
   await p.selectOption('#sceneStyle','mount');await click('plus');await click('minus');
   await p.click('[data-fan="bottom_rear"]');await p.click('#mountDetails summary');await p.fill('#delta0',String(i%2?2:-2));await click('apply');
   if(await p.isVisible('dialog[open]'))throw Error(await p.innerText('#error'));
   await click('undo');await click('redo');
   await p.evaluate(()=>{document.getElementById('volumeLab').click();document.getElementById('cancelJob').click()});
   await click('close');
   await click('apnxExample');await p.selectOption('#sceneStyle','product');await p.setViewportSize({width:i%2?1400:1366,height:i%2?900:768});
   await p.evaluate(()=>new Promise(done=>{let n=0;function next(){if(++n===20)done();else requestAnimationFrame(next)}requestAnimationFrame(next)}));
   const metrics=await p.evaluate(()=>{const f=framesMS.splice(0).sort((a,b)=>a-b);return {heap:performance.memory.usedJSHeapSize,resources:sceneResources(),p50:f[Math.floor(f.length*.5)],p95:f[Math.floor(f.length*.95)],max:f.at(-1),stalls:f.filter(t=>t>100).length,frames:f.length}});
   fs.appendFileSync(log,JSON.stringify({cycle:++i,seconds:(performance.now()-start)/1000,...metrics,errors})+'\n');
   if(errors.length)throw Error(errors.join('\n'));
  }while(performance.now()-start<1800000);
  console.log(log,i,performance.now()-start);
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
