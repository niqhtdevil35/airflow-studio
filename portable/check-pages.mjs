// Reproduce the Pages archive layout on a disposable origin. The fixture worker
// exists only inside this test and is never copied into the distribution.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const root=process.argv[2]??'dist';
const files=new Map([
  ['/airflow-studio/',await readFile(join(root,'Start.html'))],
  ['/airflow-studio/PoyrazFlow.html',await readFile(join(root,'PoyrazFlow.html'))],
  ['/airflow-studio/old.js',`self.onfetch=e=>{if(e.request.mode==='navigate')e.respondWith(new Response('stale fixture'))}`],
]);
const server=createServer((req,res)=>{
  const key=req.url.split('?')[0];
  res.writeHead(files.has(key)?200:404,{'Content-Type':key.endsWith('.js')?'text/javascript':'text/html; charset=utf-8'});
  res.end(files.get(key));
});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/airflow-studio/`;
  const context=await browser.newContext({reducedMotion:'reduce'});
  const p=await context.newPage();
  await p.goto(base);
  assert.equal(await p.locator('[data-case][aria-pressed=true]').getAttribute('data-case'),'flagship');
  assert.equal(await p.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).length),0);
  await p.goto(base+'PoyrazFlow.html#build/vertical/1450');
  await p.waitForSelector('#gpuWorkshop');
  assert.equal(await p.inputValue('#gpu'),'showcase_5090_fe');
  await p.evaluate(async()=>{
    await navigator.serviceWorker.register('./old.js');await navigator.serviceWorker.ready;
  });
  await p.goto(base);
  assert.equal(await p.innerText('body'),'stale fixture');
  assert.equal(await p.evaluate(async()=> (await navigator.serviceWorker.ready).unregister()),true);
  await p.close();
  const fresh=await context.newPage();
  await fresh.goto(base);
  assert.equal(await fresh.locator('[data-case]').count(),16);
  console.log('PASS · local Pages layout, clean startup, vertical link, simulated stale worker and recovery');
}finally{server.close();await browser.close()}
