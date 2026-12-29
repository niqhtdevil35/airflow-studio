// Run against the built, self-contained page with Chrome and playwright-core.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const {resolve}=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
const dest=process.env.AIRFLOW_TEST_OUT||fs.mkdtempSync(resolve(require('node:os').tmpdir(),'airflow-twin-'));
// Math library rounding can differ by one ULP between Chrome and Node.
function compareInput(a,b,path){
  if(typeof b==='number')return assert.ok(typeof a==='number'&&Math.abs(a-b)<=1e-12*Math.max(1,Math.abs(b)),`${path}: ${a} vs ${b}`);
  if(b===null||typeof b!=='object')return assert.equal(a,b,path);
  assert.equal(Array.isArray(a),Array.isArray(b),path);
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
  for(const k in b)compareInput(a[k],b[k],`${path}.${k}`);
}
async function test(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),errors=[];
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,300));errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
  const click=id=>p.click('#'+id),tab=k=>p.click(`[data-tpage="${k}"]`);
  async function download(id){const [file]=await Promise.all([p.waitForEvent('download'),click(id)]);return fs.readFileSync(await file.path());}
  await p.goto(pathToFileURL(process.env.AIRFLOW_HTML||resolve(__dirname,'../../pc_airflow_studio.html')).href);
  await click('profiles');await click('example4');await click('twin');
  await p.fill('#t_humidity','110');assert.ok(await p.isDisabled('#tApply'));await p.fill('#t_humidity','50');
  const tabs=await p.locator('#tNav button').evaluateAll(x=>x.map(b=>b.dataset.tpage));assert.equal(tabs.length,10);
  for(const width of [350,768,1440]){
   await p.setViewportSize({width,height:920});
   for(const key of tabs){
    await tab(key);
    assert.equal(await p.textContent('#tError'),'');
    const info=await p.evaluate(()=>[dialog.scrollWidth-dialog.clientWidth,document.documentElement.scrollWidth-innerWidth,document.querySelector('#tResult').textContent]);
    assert.ok(info[0]<=2&&info[1]<=2,`${width}/${key}: ${info.slice(0,2)}`);
    assert.ok(info[2].length>20&&!/NaN|undefined|Infinity/.test(info[2]),key+info[2].slice(0,160));
   }
   console.log(width,'px',tabs.length,'pages');
  }
  await tab('mesh');await p.selectOption('#tResidual','6');assert.equal(await p.locator('#tGraph polyline').count(),3);
  assert.match(await p.textContent('#tSummary'),/Geçemedi/);
  await p.selectOption('#tTrial','1');assert.match(await p.textContent('#tSummary'),/1\.72e-8/);
  assert.equal(await p.locator('#tGraph polyline').count(),3);
  await p.selectOption('#tTrial','2');assert.match(await p.textContent('#tSummary'),/5\.41e-6/);
  assert.doesNotMatch(await p.textContent('#tSummary'),/Geçemedi/);
  await p.selectOption('#tTrial','0');
  assert.equal(await p.locator('#tExample option').count(),14);
  assert.match(await p.textContent('#tMatch'),/eşleşiyor/);
  await p.selectOption('#tExample','mini2');await p.click('#tPlane summary');
  assert.match(await p.textContent('#tMatch'),/farklı/);
  assert.equal(await p.locator('#tExampleStats table').count(),2);
  assert.deepEqual(JSON.parse(await download('tSaveExample')),require('../validation/series6.json').find(e=>e.key==='mini2'));
  assert.match(await p.textContent('#tScale'),/Kesit aralığı/);
  assert.equal(await p.locator('#tBlocks td').count(),4);
  const data=JSON.parse(await download('tInput'));
  assert.deepEqual(data,require('../validation/case6.json'));
  const advanced=JSON.parse(await download('tInput8'));
  assert.equal(advanced.schema,8);assert.deepEqual(advanced.box,data);assert.equal(advanced.fans[0].center[0],16.5);
  await tab('report');await p.evaluate(()=>{window.print=()=>window.printed=document.getElementById('printTwin').cloneNode(true)});
  await click('tPrint');await p.evaluate(()=>document.body.append(window.printed));
  const pdf=await p.pdf({path:resolve(dest,'O11D.pdf'),format:'A4',preferCSSPageSize:true});
  assert.ok(pdf.length>15000);await p.evaluate(()=>document.querySelector('#printTwin').remove());
  await tab('render');await click('t_studio');await p.selectOption('#tDetail','2');await click('tApply');
  await click('profiles');const demo=await download('export');assert.equal(JSON.parse(demo).version,6);
  fs.writeFileSync(resolve(dest,'O11D_RTX4090_Studio6.json'),demo);
  await click('close');await click('twin');await tab('render');
  const png=await download('tPNG');assert.equal(png.readUInt32BE(16),3840);assert.equal(png.readUInt32BE(20),2160);
  fs.writeFileSync(resolve(dest,'O11D.png'),png);
  await tab('search');await click('tRun');assert.ok(await p.isVisible('#tPick0'));
  await tab('fans');await p.selectOption('#t_source','2');await p.selectOption('#tSlot','rear');assert.match(await p.textContent('#tResult'),/Cybenetics %/);
  await p.click('#tCompare summary');const comparison=JSON.parse(await download('tPressure'));
  assert.equal(comparison.rows.length,80);assert.ok(Math.abs(comparison.overall.rmse-4.5121631864)<1e-8);
  fs.writeFileSync(resolve(dest,'p12-max-comparison.json'),JSON.stringify(comparison,null,2));
  await tab('measure');
  assert.match(await p.textContent('#tResult'),/GamersNexus/);
  const csv='run,room,cpuW,gpuW,cpuC,gpuC\nA,22,50,180,38,42\nA,22,60,200,40,45\nB,23,50,180,39,43\nB,23,60,200,41,46';
  await p.setInputFiles('#tCSV',{name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await p.waitForSelector('#tCheck table');await click('tReset');
  await tab('routing');assert.match(await p.textContent('#tResult'),/AIO 2/);await click('t_wires');await p.fill('#t_viaX','73');await tab('loop');await click('t_parallel');
  for(const i of [0,1]){await click('tPump'+i);assert.ok(Math.abs(+await p.inputValue('#t_head')-[3.9,5.2][i]*9.80665)<1e-6);}
  await tab('render');await click('t_studio');await p.fill('#t_spread','32');await p.fill('#t_cut','88');await p.selectOption('#tDetail','2');await click('tApply');
  await click('profiles');const profile=await download('export'),config=JSON.parse(profile);
  assert.equal(config.version,6);assert.equal(config.studio.twin.viaX,73);
  await p.setInputFiles('#jsonFile',{name:'test.json',mimeType:'application/json',buffer:profile});await p.waitForSelector('dialog',{state:'hidden'});
  await click('twin');await tab('render');const image=await download('tPNG');assert.equal(image.readUInt32BE(16),3840);assert.equal(image.readUInt32BE(20),2160);
  assert.ok(image.length>100000);console.log('PNG',image.length,'PDF',pdf.length);
  if(process.env.AIRFLOW_PREVIEW)fs.writeFileSync(process.env.AIRFLOW_PREVIEW,image);
  await click('tRemove');await click('twin');await tab('render');
  const cases=await p.locator('#tCase option').evaluateAll(opts=>opts.map(o=>o.value).filter(Boolean));
  assert.equal(cases.length,14);
  for(const id of cases){
   await p.selectOption('#tCase',id);assert.equal(await p.textContent('#tError'),'');await click('tApply');await click('twin');await tab('render');assert.equal(await p.inputValue('#tCase'),id);
  }
  const panelCases=await p.locator('#tPanelCase option').evaluateAll(o=>o.slice(1).map(x=>[x.text,x.value]));
  assert.equal(panelCases.length,113);
  const lookup=name=>panelCases.find(([n])=>n===name)[1];
  await p.selectOption('#tPanelCase',lookup('Fractal Design Core 1100'));
  assert.match(await p.textContent('#tError'),/Tabloda/);
  assert.equal(await p.inputValue('#tCase'),cases.at(-1));
  await p.selectOption('#tPanelCase',lookup('Antec C8'));
  assert.equal(await p.textContent('#tError'),'');
  assert.match(await p.textContent('#tResult'),/Parametrik kasa/);
  await click('tApply');await click('profiles');const saved=await download('export');
  assert.equal(JSON.parse(saved).studio.panelLayout,true);
  await p.setInputFiles('#jsonFile',{name:'table.json',mimeType:'application/json',buffer:saved});
  await p.waitForSelector('dialog',{state:'hidden'});await click('twin');await tab('render');
  assert.equal(await p.inputValue('#tPanelCase'),lookup('Antec C8'));await click('tRemove');
  await p.waitForSelector('dialog',{state:'hidden'});
  const examples=resolve(__dirname,'../../Airflow_Studio_6_Profiller');
  const remaining=new Set(cases);
  for(const file of fs.readdirSync(examples).filter(name=>name.endsWith('.json'))){
    const path=resolve(examples,file),id=JSON.parse(fs.readFileSync(path)).studio.case;
    assert.ok(remaining.delete(id));
    await click('profiles');await p.setInputFiles('#jsonFile',path);await p.waitForSelector('dialog',{state:'hidden'});
    await click('twin');await tab('render');assert.equal(await p.inputValue('#tCase'),id);
    assert.doesNotMatch(await p.textContent('#tIssues'),/Çakışma|eksik|yetersiz/);
    if(process.env.AIRFLOW_SCENES){
      const image=await download('tPNG');assert.equal(image.readUInt32BE(16),3840);assert.equal(image.readUInt32BE(20),2160);
      fs.writeFileSync(resolve(process.env.AIRFLOW_SCENES,id+'.png'),image);
    }
    await tab('mesh');const cfg=JSON.parse(await download('tInput'));
    const key=file.replace(/\.json$/,'');
    assert.equal(await p.inputValue('#tExample'),key);
    assert.match(await p.textContent('#tMatch'),/eşleşiyor/);
    const example=require('../validation/series6.json').find(e=>e.key===key);
    assert.ok((await p.textContent('#tPeak')).includes(example.peak.toExponential(2)));
    assert.equal((await p.textContent('#tPeak')).includes('geçildi'),example.converged);
    assert.equal(await p.isDisabled('#tExampleTrial'),!example.control);
    if(example.control){
      await p.selectOption('#tExampleTrial','1');
      assert.ok((await p.textContent('#tPeak')).includes(example.control.peak.toExponential(2)));
      assert.equal((await p.textContent('#tPeak')).includes('geçildi'),example.control.converged);
    }
    const archived=JSON.parse(fs.readFileSync(resolve(__dirname,'../validation/assemblies6',file)));
    compareInput(cfg,archived,file);
    await click('close');
  }
  assert.equal(remaining.size,0);
  assert.deepEqual(errors,[]);console.log(cases.length,'CAD scenes, profile, source selection, report and exports OK');
 }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1});
