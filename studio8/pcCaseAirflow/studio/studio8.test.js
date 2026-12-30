import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,copy,db,initial,solve,fit,incompatibility} from './engine.js';
import {layout} from './design.js';
import {apnx,selectPart,assess,previewMount} from './compatibility.js';
import {dot,penetration} from './mount.js';
import {velocity,trace,blocked} from './volume.js';
import {operatingPoint,cfm,mmWater} from './network.js';
import {fanPressure} from './engine.js';
import {caseInput,case8Input} from './case-input.js';
import {triangleContact} from './cad.js';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {recordSample,timedCSV} from './measurements.js';
test('Local CAD contact and synchronized named RPM samples',()=>{
  const part=layout(loadProfile('o11d')).occupied[0],mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute([0,0,0,10,0,0,0,10,0],3));
  assert.equal(triangleContact(mesh,part),false);mesh.translate(...part.p);assert.ok(triangleContact(mesh,part));mesh.dispose();
  const rows=[['a',65,'W'],['b',140,'W'],['c',70,'°C'],['d',65,'°C'],['cpu',900,'RPM'],['gpu',0,'RPM']];
  const samples=[];for(const batch of [rows,[...rows].reverse()])recordSample(samples,batch,['a','b','c','d'],'A',23);
  assert.equal(timedCSV(samples).split(',900,0\r\n').length,3);
});
import {readFileSync,readdirSync} from 'node:fs';
const directory=new URL('../../Airflow_Studio_6_Profiller/',import.meta.url);
const loadProfile=name=>JSON.parse(readFileSync(new URL(name+'.json',directory),'utf8')).studio;
test('A custom power cable can block the center intake without moving the rail',()=>{
  const s=loadProfile('o11d');
  const blocked=()=>assess(s).issues.some(text=>text.includes('Alt orta: güç kablosuyla'));
  Object.assign(s.twin,{wires:1,viaX:49,viaY:10,viaZ:65});
  assert.equal(blocked(),false);
  s.fans.bottom_mid.dir=1;
  assert.equal(blocked(),true);
  s.twin.viaY=28;
  assert.equal(blocked(),false);
});
test('Moving the center fan into a routed lead is blocked even on a custom bracket',()=>{
  const s=loadProfile('o11d');
  s.fans.bottom_mid.dir=1;
  Object.assign(s.twin,{wires:1,viaX:49,viaY:28,viaZ:65});
  for(const mode of ['bracket','free']){
    const moved=y=>previewMount(s,'bottom_mid',[0,y,0],mode);
    assert.equal(moved(5).blocked,false);
    const contact=moved(60);
    assert.equal(contact.blocked,true);
    assert.match(contact.problem,/Alt orta: güç kablosuyla/);
    assert.equal(previewMount(contact.next,'bottom_mid',[0,0,0],'rail').blocked,false);
  }
});
test('APNX V2: upper, side and bottom radiators, filter removal, rear limit',()=>{
  for(const panel of ['upper','side','bottom','rear']){
    const s=apnx();s.cooler='asus_rog_ryujin_360';s.apnxPanel=panel;fit(s);
    if(panel==='rear'){assert.match(incompatibility(s),/APNX/);continue}
    if(panel==='bottom'){
      s.design.bottom=75;assert.ok(assess(s).issues.some(t=>t.includes('filtre')));s.design.bottom=0;
    }
    const x=validate(copy(s)),row=layout(x).occupied.filter(a=>x.fans[a.key].rad);
    assert.equal(row.length,3);assert.ok(row.every(a=>a.panel===panel));assert.ok(solve(x).input>0);
  }
});
test('Vision-M dual chamber: nearly equal chamber pressures, seed 771992 case 111',()=>{
  const s=loadProfile('vmd');s.design.glass=true;s.design.pushPull=true;s.filter=12;s.room=11;
  Object.assign(s.fans.rear,{rpm:2782,dir:1,turn:270,spin:1,locked:true});s.mounts={rear:[20,0,0]};
  assert.ok(solve(s).net.residual<1e-8);
});
test('Schema 8: O11D disk translation, old fixed boundary, angled MINI and back chamber',()=>{
  const s=loadProfile('o11d'),a=case8Input(s);
  assert.equal(a.schema,8);assert.deepEqual(a.box,caseInput(s));assert.equal(a.fans[0].center[0],16.5);
  s.mounts={...s.mounts,rear:[20,0,0]};assert.throws(()=>case8Input(s),/braket/);
  s.fans.rear.mountMode='bracket';const b=case8Input(s);
  assert.equal(b.fans[0].center[0],36.5);assert.equal(b.fans[0].mode,'disk');assert.throws(()=>caseInput(s));
  assert.equal(a.fans[0].headPa,b.fans[0].headPa);assert.deepEqual(a.box,b.box);
  const mini=case8Input(loadProfile('mini2'));assert.ok(mini.fans.some(f=>f.normal.filter(x=>Math.abs(x)>.001).length>1));
  assert.equal(mini.box,null);assert.ok(case8Input(loadProfile('sup01')).fans.some(f=>f.chambers.includes('back')));
});
test('Seed 771992: 1000 profile edits, round-trip, ordering, SI, geometry and invalid values',()=>{
  const cases=readdirSync(directory).filter(x=>x.endsWith('.json')).sort().map(x=>loadProfile(x.slice(0,-5)));
  cases.push(apnx(),selectPart(apnx(),'fan','standard_160','bottom_rear'),selectPart(initial(),'case','antec_flux_pro'));
  let seed=771992,invalid=0,issues=0;const random=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
  const sizes=new Set();
  for(let i=0;i<1000;i++){
    const s=validate(copy(cases[random(cases.length)])),keys=Object.keys(s.fans),k=keys[random(keys.length)],f=s.fans[k];
    s.room=10+random(31);s.filter=random(101);s.design.glass=!!random(2);s.design.pushPull=!!random(2);
    f.turn=random(4)*90;f.spin=random(2)?-1:1;f.locked=!!random(2);f.rpm=400+random(db.fan[f.model].max_rpm-399);
    if(!f.rad)f.dir=random(3)-1;
    if(i%10===0){f.rpm=NaN;assert.throws(()=>validate(s));invalid++;continue}
    if(i%10===1&&!f.rad&&f.dir){const a=layout(s).fans.find(x=>x.key===k);s.mounts={...s.mounts,[k]:a.normal.map(v=>20*v)};assert.ok(assess(s).issues.length);assert.throws(()=>caseInput(s))}
    const x=validate(JSON.parse(JSON.stringify(s))),geo=layout(x),r=solve(x),other=solve({...x,fans:Object.fromEntries(Object.entries(x.fans).reverse())});
    if(assess(x).issues.length)issues++;
    for(const a of geo.occupied){sizes.add(a.diameter);assert.equal(a.diameter,db.fan[x.fans[a.key].model].size);assert.ok(a.fanCenter.every(Number.isFinite))}
    assert.ok([r.cpuT,r.gpuT,r.p,r.input,r.dust,r.net.fresh].every(Number.isFinite),String(i));
    assert.ok(Math.abs(r.net.fresh-other.net.fresh)<1e-7&&Math.abs(r.gpuT-other.gpuT)<1e-4,String(i));
    for(const e of r.net.edges)if(e.key)assert.ok(Math.abs(Math.abs(e.q)-r.fans[e.key].q*cfm)<1e-10);
  }
  console.log({profiles:1000,invalid,issues,sizes:[...sizes]});assert.equal(invalid,100);assert.ok(issues>0);
});
test('SI operating points: stall, passive, reverse, paired head, pressure and units',()=>{
  const f=solve(initial()).fans.rear,p=fanPressure(f,0);
  const q=(dp,extra={})=>operatingPoint({...f,...extra},dp,fanPressure);
  assert.equal(q(p),0);assert.ok(q(p+1)<0);assert.ok(q(-1,{rpm:0})>0);
  assert.ok(q(0,{paired:true})>q(0));assert.ok(Math.abs(q(f.dp)/cfm-f.q)<1e-6);
  assert.ok(Math.abs(60*cfm-.028316847)<1e-9);assert.equal(mmWater*2,19.6133);
});
test('Network residuals at all nodes; liquid, radiator and mixed outlet energy',()=>{
  for(const s of [apnx(),copy(demo.studio),selectPart(initial(),'case','antec_flux_pro')]){
    const {net,energy:e,w,ambientIn,radFlow}=solve(s);
    assert.ok(net.exterior.ratio>=0&&net.exterior.ratio<=.55);
    for(const {source,inlet,q} of net.exterior.labels){assert.ok(q>=0);assert.notEqual(source,inlet)}
    for(const k of Object.keys(net.P))assert.ok(Math.abs(net.edges.reduce((a,b)=>a+b.q*((b.to===k)-(b.from===k)),0))<1e-7);
    assert.ok(Math.abs(e.airCapacity*(e.mixedOutlet-ambientIn)-e.heat)<1e-6);
    if(radFlow){assert.ok(Math.abs(e.liquid-w)<1e-6);assert.ok(Math.abs((e.radOut-e.radIn)*1204*radFlow-w)<1e-6)}
  }
});
test('Trilinear linear field, RK2, no wrapping, no wall crossing or invalid field',()=>{
  const g={dims:[4,4,4],stride:[1,4,16],tags:new Uint8Array(64),data:new Float64Array(512),at:p=>p.reduce((s,x,i)=>s+Math.floor(x)*g.stride[i],0)};
  for(let i=0;i<64;i++)for(const [j,d] of g.stride.entries())g.data[i*8+j]=(Math.floor(i/d)%4+.5)/8;
  assert.deepEqual(velocity(g,[1,2,3]),[.125,.25,.375]);assert.equal(velocity(g,[.1,2,2])[0],.0625);
  assert.equal(trace(g,[1,1,1],0,2).path[1][0],1.28125);
  g.tags[g.at([2,1,1])]=1;assert.equal(blocked(g,[1,1,1],[3,1,1]),1);
  g.data[0]=NaN;assert.throws(()=>trace(g,[.5,.5,.5]),/Kararsız/);
});
import {importMesh,surfaceParts,checkSkin} from './mesh.js';
test('Embedded GLB: transformed normal, UV, PNG, PBR, external URI refusal',()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const data=Buffer.concat([Buffer.from(new Float32Array([0,0,0,.2,0,0,0,.04,.1,0,1,0,0,1,0,0,1,0,0,0,1,0,1,1]).buffer),png]);
  const assemble=uri=>{
    const json=JSON.stringify({buffers:[{byteLength:data.length}],bufferViews:[0,36,72,96].map(byteOffset=>({buffer:0,byteOffset,byteLength:byteOffset===96?png.length:36})),
      accessors:[0,1,2].map(bufferView=>({count:3,bufferView,componentType:5126,type:bufferView===2?'VEC2':'VEC3'})),
      images:[{bufferView:3,mimeType:'image/png',uri}],textures:[{source:0}],materials:[{pbrMetallicRoughness:{metallicFactor:.3,baseColorTexture:{index:0}}}],
      meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},material:0}]}],nodes:[{mesh:0,rotation:[1,0,0,0]}],scenes:[{nodes:[0]}]});
    const n=Math.ceil(json.length/4)*4,b=Buffer.alloc(n+28+data.length);[0x46546c67,2,b.length,n,0x4e4f534a].forEach((x,i)=>b.writeUInt32LE(x,4*i));
    b.write(json.padEnd(n),20);b.writeUInt32LE(data.length,n+20);b.writeUInt32LE(0x004e4942,n+24);data.copy(b,n+28);return b.buffer;
  };
  const m=importMesh(assemble(),true),[part]=surfaceParts(m.data,m.size,m.skin);
  assert.deepEqual(m.size,[200,40,100]);assert.equal(part.geom.attributes.normal.getY(0),-1);assert.equal(part.geom.attributes.uv.getX(2),1);
  assert.equal(part.png,png.toString('base64'));assert.equal(part.pbr[4],.3);assert.throws(()=>importMesh(assemble('external.png'),true),/Harici/);
  assert.throws(()=>checkSkin(m.data,[{...m.skin[0],png:'bad'}]),/PNG/);
});
test('Exploded presentation is independent of physical fan geometry',()=>{
  const s=copy(demo.studio),a=layout(s);s.twin.spread=55;assert.deepEqual(layout(s).fans,a.fans);
});
import demo from '../../Airflow_Studio_6_Profiller/o11d.json' with {type:'json'};
test('APNX mounting rows, estimated 160 mm and fan settings survive conversions',()=>{
  let s=apnx();assert.equal(layout(s).occupied.length,11);
  assert.deepEqual(assess(s).issues,[]);
  s.fans.bottom_rear.turn=90;s.fans.bottom_rear.spin=-1;
  for(const [panel,size,n] of [['side',140,3],['rear',140,1],['bottom',140,3],['bottom',160,2],['bottom',120,3]]){
    const k={side:'side_mid',rear:'rear',bottom:'bottom_rear'}[panel];
    s=validate(selectPart(s,'fan','standard_'+size,k));
    const row=layout(s).fans.filter(a=>a.panel===panel);
    assert.equal(row.length,n);assert.ok(row.every(a=>a.diameter===size&&a.surface.rails===null));
    assert.ok(Number.isFinite(solve(s).gpuT));
  }
  assert.equal(s.fans.bottom_rear.turn,90);assert.equal(s.fans.bottom_rear.spin,-1);
});
test('Flux Pro shroud and floor have distinct surfaces, volumes and elevations',()=>{
  for(const id of ['antec_flux_pro','v4_dut6uo_uqn2zy']){
    const s=validate(selectPart(selectPart(initial(),'case',id),'fan','standard_140','floor_rear'));
    const g=layout(s),a=g.fans.find(f=>f.key==='floor_rear'),b=g.fans.find(f=>f.key==='bottom_rear');
    assert.notEqual(a.surface.id,b.surface.id);assert.ok(a.p[1]<b.p[1]);
    assert.deepEqual(a.surface.chambers,['ambient','psu']);assert.deepEqual(b.surface.chambers,['psu','main']);
  }
});
test('Normal displacement requires explicit mode; group moves include paired fans and tanks',()=>{
  const s=validate(copy(demo.studio));s.design.pushPull=true;s.boardLow=true;
  assert.throws(()=>previewMount(s,'rear',[20,0,0]),/braket/);
  const {next}=previewMount(s,'top_mid',[0,-10,0],'bracket');
  const g=layout(next),before=layout(s);assert.match(assess(next).issues.join(' '),/braket/);
  for(const k of ['top_front','top_mid','top_rear']){
    const a=g.fans.find(f=>f.key===k),b=before.fans.find(f=>f.key===k);
    assert.equal(a.pairCenter[1],b.pairCenter[1]-10);assert.equal(dot(a.surface.u,a.normal),0);
  }
  assert.equal(g.tanks[0].p[1],before.tanks[0].p[1]-10);
  assert.equal(penetration(g.gpu,g.cpu),0);
});
