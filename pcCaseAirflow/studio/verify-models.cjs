// Generate inspection sheets with the actual Studio geometry and Chrome WebGL.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{buildSync}=require('esbuild');
const cases=['Fractal Design North XL','Corsair 4000D Airflow','HYTE Y70 Touch Infinite','Antec C8 Wood','Fractal Design Meshify 3','NZXT H9 Flow (2023)','Montech KING 95 PRO','Fractal Design Torrent','Antec FLUX PRO','NZXT H5 Flow (2024)','Montech AIR 903 MAX','Asus Prime AP201'];
const models=[['ROG STRIX GAMING OC','RTX 4090'],['VCG4070S12DFXPB1-O','4070'],['Founders Edition','RTX 5090'],['ROG Astral OC','RTX 5090'],['NITRO+','9070 XT'],['TUF GAMING OC','RTX 5080'],['FTW3 ULTRA','RTX 3090'],['Founders Edition','RTX 3080 Ti'],['MERC 319','6800 XT'],['Red Devil','6900 XT'],['GAMING TRIO','RTX 5070'],['AORUS MASTER','RTX 5080']];
async function run(){
 const js=buildSync({stdin:{contents:`
 import {chassis} from './view.js';import {initial,db} from './engine.js';import {selectAssembly,selectPart} from './compatibility.js';
 import {library} from './hardware.js';import {settings} from './twin-settings.js';import {cardStyle} from './card-body.js';
 import * as T from 'three';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
 const canvas=document.createElement('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 const gen=new T.PMREMGenerator(renderer),env=gen.fromScene(new RoomEnvironment(),.04);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.24;
 const scene=new T.Scene();scene.background=new T.Color(0x17202b);scene.environment=env.texture;scene.environmentIntensity=.65;
 const key=new T.DirectionalLight(0xfff6ed,3.8);key.position.set(2,4,3);const fill=new T.DirectionalLight(0xe5f1ff,2.75);fill.position.set(-3,-3,2);
 scene.add(key,fill,new T.HemisphereLight(0xf1faff,0xadafc4,1.3));
 window.capture=({k,query,view})=>{
 const id=library[k].find(id=>{const m=db[k][id];return k==='case'?m.name===query:query.every(q=>m.name.toLowerCase().includes(q.toLowerCase()))});
 if(!id)throw Error(JSON.stringify(query));const m=db[k][id];let s={...initial(),detail:2,twin:{...settings,studio:true,wires:false}};
 s=k==='case'?selectAssembly(s,id,!!m.limits):selectPart(s,k,id);
 if(k==='case'){
   s=selectPart(s,'gpu','v5_gpu_vcg4070s12dfxpb1_o');
   if(/^HYTE Y/.test(m.name))s.design.vertical=true;
   if(m.name==='Antec C8 Wood')for(const key of Object.keys(s.fans))if(key.startsWith('side_'))s.fans[key].dir=1;
 }
 const model=chassis(s,k==='gpu'?k:null);const {group,geo,rotors}=model;
 const b=new T.Box3().setFromObject(group,true);const dims=b.getSize(new T.Vector3()).toArray();
 if(!dims.every(Number.isFinite))throw Error(m.name+' nonfinite');
 const bounds=k==='gpu'?geo.gpu.size.map((x,j)=>Math.max(geo.gpu.p[j]-x/2-b.min.getComponent(j),b.max.getComponent(j)-geo.gpu.p[j]-x/2)):[];
 const w=k==='gpu'?1080:840,h=k==='gpu'?540:840;renderer.setSize(w,h);group.position.copy(b.getCenter(new T.Vector3())).negate();scene.add(group);
 const cam=new T.OrthographicCamera(-1,1,1,-1,.1,5000);cam.position.set(...(k==='case'?[.8,.39,1]:view?[.35,1,.54]:[.28,-1,.48])).setLength(1600);cam.lookAt(0,0,0);cam.updateMatrixWorld();group.updateMatrixWorld();
 const projected=group.children.map(m=>{m.geometry.computeBoundingBox();return m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse)});
 const span=projected.reduce((box,b)=>box.union(b),new T.Box3()).getSize(new T.Vector3());const r=Math.max(span.y,span.x*h/w)*.53;
 cam.top=r;cam.bottom=-r;cam.right=r*w/h;cam.left=-cam.right;cam.updateProjectionMatrix();renderer.render(scene,cam);
 const result={name:m.name,style:k==='gpu'?cardStyle(m,s.design.type).family:'',bounds,rotors:rotors.length,png:canvas.toDataURL()};
 scene.remove(group);group.children.forEach(x=>{x.material.dispose();x.geometry.dispose()});return result;
 };`,resolveDir:__dirname},bundle:true,write:false,target:'es2021'}).outputFiles[0].text;
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
 await page.addScriptTag({content:js});const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
 for(const [k,queries] of [['gpu',models],['case',cases]]){
 const names=[];for(const [i,query] of queries.entries())for(let view=0;view<(k==='gpu'?2:1);view++){
 const {png,name,style,bounds,rotors}=await page.evaluate(arg=>window.capture(arg),{k,query,view});
 if(!view){names.push(name);console.log(name,style,rotors,bounds.map(x=>x.toFixed(2)))}
 assert.ok(bounds.every(x=>x<=.01),name+' protrusion '+bounds);
 assert.ok(png.length>14000);fs.writeFileSync(path.join(out,k+i+'-'+view+'.png'),Buffer.from(png.split(',')[1],'base64'));
 }fs.writeFileSync(path.join(out,k+'.json'),JSON.stringify(names));}
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
