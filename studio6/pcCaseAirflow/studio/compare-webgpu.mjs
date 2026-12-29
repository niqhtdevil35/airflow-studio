// Optional integration check: install playwright-core separately and provide Chrome.
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const {outputFiles}=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
 import {simulate,fieldErrors} from './volume.js';
  import {initial,validate} from './engine.js';
  import {settings} from './twin-settings.js';
 import demo from '../../O11D_RTX4090.json';
 window.compare=async()=>{
   const cad=validate(demo.studio), results=[];
   cad.tuning={[cad.gpu]:{angle:25},[cad.cooler]:{angle:-11}};
    for(const s of [initial(),cad,{...cad,twin:{...settings,wires:1,source:2}}]){
     const cpu=await simulate(s,32,undefined,undefined,true),gpu=await simulate(s,32);
     results.push({name:s.case,backend:gpu.backend,dims:cpu.dims,steps:160,errors:fieldErrors(gpu,cpu)});
   }
   return results;
 };`}});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage();
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.warn(m.text())});
  // A secure, empty document lets the solver bundle own the only Three.js instance.
  await page.route('https://localhost/airflow-test',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>WebGPU test</title>'}));
  await page.goto('https://localhost/airflow-test');
  await page.addScriptTag({content:outputFiles[0].text});
  const report=await page.evaluate(()=>window.compare());
  console.log(JSON.stringify(report,null,2));
  for(const result of report){
    assert.equal(result.backend,'WebGPU');
    assert.ok(result.errors.every(x=>Number.isFinite(x)&&x<1e-4));
  }
} finally {await browser.close()}
