// Produce the guide's screen captures and a frame sequence with no saved user data.
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import models from '../studio8/gallery/models.json' with {type:'json'};

const app = resolve(process.argv[2]);
const dest = resolve(process.argv[3]);
const frames = join(dest,'frames');
await mkdir(frames,{recursive:true});
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({offline:true,locale:'tr-TR',viewport:{width:1440,height:900}});
  page.setDefaultTimeout(30000);
  page.on('pageerror',e=>{console.error(e);process.exitCode=1;});
  const click = id => page.locator('#'+id).click();
  const snap = async (name,folder=dest) => {
    await page.mouse.move(1,1);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:join(folder,name+'.jpg'),quality:folder===dest?95:91});
  };
  const shot = async name => {
    await page.locator('#toast.show').waitFor({state:'hidden'});
    await page.locator('#toast').evaluate(async el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    await snap(name);
  };
  const pick = async id => {
    await page.click(`[data-case="${id}"]`);
    await page.locator('img#case').evaluate(img=>img.decode());
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  };
  const seq = i => String(i).padStart(3,'0');
  await page.goto(pathToFileURL(join(app,'Start.html')).href+'?lang=en');
  await pick('o11d');
  await snap('gallery');
  for(const {id} of models){
    await pick(id);
    await snap(id,frames);
  }
  await pick('o11d');
  for (const language of ['en','tr']) {
    if (language==='tr') {
      await click('language');
      await pick('o11d');
      await snap('start');
      await click('middle');
      await page.locator('img#case').evaluate(img=>img.decode());
      await snap('center-off');
      await click('middle');
      await page.locator('img#case').evaluate(img=>img.decode());
    }
    for(let i=0;i<60;i++) {
      await page.locator('#rpm').evaluate((el,i)=>{
        el.value = 1450 - Math.min(10,Math.max(0,Math.floor((i-12)/3)))*50;
        el.dispatchEvent(new Event('input'));
        for(const a of el.getRootNode().getElementById('scene').getAnimations({subtree:true})){
          a.pause();
          a.currentTime = i*1000/12;
        }
      },i);
      await snap((language==='en'?'demo':'rpm')+seq(i),frames);
    }
  }
  await snap('result');
  await click('open');
  await page.waitForSelector('#showBuilds');
  await page.setViewportSize({width:1600,height:960});
  await shot('flow');
  await click('showBuilds');
  await pick('north');
  await snap('builds');
  await click('open');
  await page.selectOption('#sceneStyle','product');
  await shot('north-3d');
  await click('profiles');
  await snap('profiles');
  await click('example4');
  await page.selectOption('#sceneStyle','mount');
  await shot('mount');
  await page.selectOption('#sceneStyle','flow');
  await page.click('.sceneSettings summary');
  await click('pinA');
  await shot('compare');
  await page.click('[data-fan="rear"]');
  await page.locator('#rpm').evaluate(el=>{el.value='950';el.dispatchEvent(new Event('input'));});
  await snap('fan');
  await click('apply');
  await click('switchAB');
  await shot('a');
  await click('switchAB');
  await shot('b');
  await page.click('.sceneSettings summary');
  await click('apnxExample');
  await page.selectOption('#sceneStyle','product');
  await click('center');
  await shot('product');
  const box = await page.locator('#view canvas').last().boundingBox();
  const x=box.x+box.width/2, y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  for(let i=0;i<60;i++){
    const u=Math.sin(Math.PI*i/60)**2;
    await page.mouse.move(x+225*u,y+45*u);
    await page.screenshot({path:join(frames,'turn'+seq(i)+'.jpg'),quality:92});
  }
  await page.mouse.up();
  console.log(`Screens and animation frames saved to ${dest}`);
} finally {
  await browser.close();
}
