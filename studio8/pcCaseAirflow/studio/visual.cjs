const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const version=process.argv[2]||'6.0',root=path.resolve(__dirname,'../..'),out=process.env.AIRFLOW_TEST_OUT||path.join(root,'evidence',version);
const html=process.env.AIRFLOW_HTML||path.join(root,version==='6.0'?'':'out/'+version,'pc_airflow_studio.html');
async function run(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1400,height:900},reducedMotion:'reduce'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 const click=id=>p.locator('#'+id).click();
 fs.mkdirSync(out,{recursive:true});
 try{
  await p.goto(/^http/.test(html)?html:pathToFileURL(html).href);
  const load=async id=>{
    if(id==='flux'){await p.selectOption('#case','antec_flux_pro');await click('lowerIntake');return}
    if(id==='apnx'){await click('apnxExample');return}
    await click('profiles');await p.setInputFiles('#jsonFile',path.join(root,'Airflow_Studio_6_Profiller',id+'.json'));
    await p.waitForSelector('dialog[open]',{state:'hidden'});
  };
  await load('o11d');
  const sizes=[];
  for(const [W,H] of [[1366,768],[1400,900],[1920,1080],[2560,1440],[375,812],[350,750]])for(const scale of W>500?[1,1.25,1.5]:[1]){
    const width=Math.floor(W/scale),height=Math.floor(H/scale);
    await p.setViewportSize({width,height});
    const v=await p.evaluate(()=>[document.documentElement.scrollHeight,document.documentElement.scrollWidth,...['volumeLab','editLayout','pause'].map(k=>document.getElementById(k).getBoundingClientRect().bottom)]);
    sizes.push({width,height,scale,doc:v[0],scroll:v[1]-width,bottom:Math.ceil(Math.max(...v.slice(2)))});
    if(W===1366&&scale===1)await p.screenshot({path:path.join(out,'desktop.jpg'),quality:90});
  }
  fs.writeFileSync(path.join(out,'sizes.json'),JSON.stringify(sizes,null,2));
  await p.setViewportSize({width:1400,height:900});
  await p.focus('#full');await p.keyboard.press('Enter');
  if(!await p.locator('#stage.large').count())throw Error('Klavye ile büyütme');
  await p.keyboard.press('Escape');if(await p.locator('#stage.large').count())throw Error('Escape');
  await p.focus('#profiles');await p.keyboard.press('Enter');await p.keyboard.press('Tab');
  if(!await p.evaluate(()=>!!document.activeElement.closest('dialog[open]')))throw Error('Klavye odağı');
  await p.keyboard.press('Escape');await p.waitForSelector('dialog[open]',{state:'hidden'});await click('angles');
  if(version!=='6.0'){
    const canvas=p.locator('#view canvas').last();
    const box=await canvas.boundingBox();
    await click('mountMode');
    await p.mouse.click(box.x+box.width/2,box.y+box.height/2);
    if(await p.locator('[data-pick]').count()){
      const first=await p.locator('[data-pick]').first().getAttribute('data-pick');
      if(first!=='top_mid')throw Error('Depth pick '+first);
      await p.locator('[data-pick]').first().click();
    }
    if(!(await p.locator('dialog[open] h2').innerText()).includes('Üst orta'))throw Error('Wrong pick');
    await click('close');await click('mountMode');
    if(await p.locator('#sceneStyle').count()){
      await p.selectOption('#sceneStyle','mount');
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await p.mouse.move(x,y);await p.mouse.down();await p.keyboard.down('Shift');await p.mouse.move(x+18,y,{steps:4});await p.mouse.up();await p.keyboard.up('Shift');
      const read=async()=>{await p.click('[data-fan="top_mid"]');const n=await p.inputValue('#delta0');await click('close');return +n};
      const moved=await read();if(!moved)throw Error('3B sürükleme başarısız');
      await click('undo');if(await read()!==0)throw Error('undo');await click('redo');if(await read()!==moved)throw Error('redo');await click('undo');
      await p.selectOption('#sceneStyle','flow');await p.click('.sceneSettings summary');await click('pinA');await click('plus');await click('switchAB');
      for(const layer of await p.locator('[data-layer]').all()){await layer.uncheck();await layer.check()}
      if(process.argv.includes('--gallery'))for(const id of ['saveProduct','saveAnalysis']){
        const [file]=await Promise.all([p.waitForEvent('download',{timeout:60000}),click(id)]);
        const png=fs.readFileSync(await file.path());if(png.readUInt32BE(16)!==3840||png.readUInt32BE(20)!==2160)throw Error('4K');
        fs.writeFileSync(path.join(out,id+'.png'),png);
      }
      await p.click('.sceneSettings summary');await p.selectOption('#sceneStyle','classic');
    }
  }
  if(process.argv.includes('--gallery')){
    for(const id of ['o11d','sup01','mini2','vm','flux',...await p.locator('#apnxExample').count()?['apnx']:[]]){
      await load(id);
      if(await p.locator('#sceneStyle').count())await p.selectOption('#sceneStyle','product');
      for(const [view,cmds] of Object.entries({cross:['center'],side:['side'],front:['angles'],top:['angles'],close:['center','plus','plus','plus']})){
       for(const cmd of cmds)await click(cmd);
       await p.locator('#stage').screenshot({path:path.join(out,id+'-'+view+'.jpg'),quality:92});
      }
    }
  }
  console.log('errors',errors,'overflow',sizes.filter(s=>s.scroll>1||s.width>850&&s.bottom>s.height));
  if(errors.length||sizes.some(s=>s.scroll>1||s.width>850&&s.bottom>s.height))throw Error('UI validation');
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
