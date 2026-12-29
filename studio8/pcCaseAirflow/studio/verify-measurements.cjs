// Synthetic browser regression. No sensor service or real hardware is contacted.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {readFileSync}=require('node:fs');

async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:375,height:850},reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const origin='http://127.0.0.1:17848',ids=['CPU P','GPU P','CPU T','GPU T'];
    const samples=[[50,180,38,42],[60,200,40,45],[50,180,39,43],[60,200,41,46]];
    let n=-1,mode='normal';
    await page.addInitScript(()=>{
      const fetch=window.fetch;
      window.pendingReads=0;
      window.fetch=(url,opts)=>{
        if(url!=='/sensors'||!window.blockReads)return fetch(url,opts);
        window.pendingReads++;
        return new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>{
          window.pendingReads--;reject(new DOMException('Cancelled','AbortError'));
        },{once:true}));
      };
    });
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname==='/')return route.fulfill({path:process.env.AIRFLOW_HTML||resolve(__dirname,'../../pc_airflow_studio.html')});
      if(req.headers()['x-airflow']!=='studio')return route.abort();
      if(url.pathname==='/hardware')return route.fulfill({json:[['CPU','Synthetic CPU']]});
      if(url.pathname!=='/sensors')return route.abort();
      if(mode==='missing')return route.fulfill({json:[]});
      if(mode==='offline')return route.fulfill({status:503});
      const values=samples[Math.max(0,n++)];
      return route.fulfill({json:ids.map((name,i)=>[name,values[i],i<2?'W':'°C']).reverse()});
    });
    async function download(id){
      const [f]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)]);
      return readFileSync(await f.path(),'utf8');
    }
    await page.goto(origin);await page.click('#profiles');await page.click('#example4');await page.click('#twin');
    await page.click('[data-tpage="measure"]');await page.click('#tDetect');
    for(const [i,name] of ids.entries())await page.selectOption('#tCh'+i,name);
    await page.fill('#tMeasuredRoom','22');await page.click('#tAuto');
    await page.waitForFunction(()=>document.getElementById('tSampleCount')?.textContent.startsWith('A: 2 · B: 0 ·'));
    assert.ok(await page.isDisabled('#tRecord'));assert.ok(await page.isDisabled('#tRunID'));
    await page.click('#tAuto');assert.ok(await page.isEnabled('#tRunID'));
    for(let i=2;i<samples.length;i++){
      if(i===2)await page.selectOption('#tRunID','B');
      await page.fill('#tMeasuredRoom',i<2?'22':'23');await page.click('#tRecord');
      await page.waitForFunction(([a,b])=>document.getElementById('tSampleCount')?.textContent.startsWith(`A: ${a} · B: ${b} ·`),[Math.min(2,i+1),Math.max(0,i-1)]);
      assert.ok(await page.isDisabled('#tCh0'));
    }
    assert.equal(n,4);assert.ok(await page.isDisabled('#tRunID'));
    const raw=JSON.parse(await download('tRaw')),csv=await download('tSamples');
    assert.equal(raw.samples.length,4);assert.deepEqual(raw.samples[0].names,ids);
    assert.deepEqual(csv.trim().split(/\r?\n/),['run,room,cpuW,gpuW,cpuC,gpuC',...samples.map((r,i)=>(i<2?'A,22,':'B,23,')+r.join(','))]);
    await page.setInputFiles('#tCSV',{name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await page.waitForSelector('#tCheck table');assert.equal(await page.textContent('#tError'),'');
    assert.ok(await page.evaluate(()=>dialog.scrollWidth<=dialog.clientWidth+2));
    for(const [failure,message] of [['missing','sensör eksik'],['offline','bağlantısı kurulamadı']]){
      mode=failure;await page.click('#tAuto');
      await page.waitForFunction(s=>document.getElementById('tError').textContent.includes(s),message);
      assert.ok(await page.isEnabled('#tRecord'));
    }
    await page.evaluate(()=>{window.blockReads=true;});
    for(const action of ['#tAuto','[data-tpage="ambient"]','#close']){
      await page.click('#tAuto');await page.waitForFunction(()=>window.pendingReads===1);
      await page.click(action);await page.waitForFunction(()=>window.pendingReads===0);
      if(action==='#close')break;
      if(action!=='#tAuto')await page.click('[data-tpage="measure"]');
      assert.ok((await page.textContent('#tSampleCount')).startsWith('A: 2 · B: 2 ·'));
    }
    assert.deepEqual(errors,[]);console.log('Synthetic capture, CSV/JSON, calibration, sensor loss, HTTP errors and cancellations OK');
  }finally{await browser.close();}
}
test().catch(error=>{console.error(error);process.exitCode=1});
