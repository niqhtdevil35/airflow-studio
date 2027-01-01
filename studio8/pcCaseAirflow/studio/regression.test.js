import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Ray,Raycaster,Vector3,BufferGeometry,Float32BufferAttribute} from 'three';
import {raster} from './cad.js';
import {importMesh,surfaceParts} from './mesh.js';
import {solve,copy,validate,fit,initial,incompatibility,db,adjustableRow} from './engine.js';
import {layout} from './design.js';
import {library} from './hardware.js';
import {assess,apnx,selectAssembly,selectPart,previewMount} from './compatibility.js';
import {settings} from './twin-settings.js';
import {penetration,railDeviation} from './mount.js';
import {caseInput,case8Input} from './case-input.js';
import {lattice} from './lbm.js';
import * as volume from './volume.js';
import * as analysis from './analysis.js';
const folder=new URL('../../Airflow_Studio_6_Profiller/',import.meta.url);
export const profile=id=>validate(JSON.parse(readFileSync(new URL(id+'.json',folder))).studio);
const studio8=id=>validate(JSON.parse(readFileSync(new URL(`../../profiles/${id}.json`,import.meta.url))).studio);

// Mirror tRemove in twin-ui.js; the physical mounting stays in the profile.
function withoutTwin(s){
  const next=copy(s);
  delete next.twin;delete next.calibration;
  return validate(next);
}

function assemblyGeometry(s){
  const {fans,supply,gpu,frontCard}=layout(s);
  const slots=Object.fromEntries(fans.map(({key,panel,p,normal,size,surface,exterior})=>
    [key,{panel,p,normal,size,u:surface.u,origin:surface.origin,exterior,dir:s.fans[key].dir}]));
  return {slots,psu:supply.p,psuSize:supply.size,frontCard,gpu:gpu.p};
}

for(const id of ['v100','a3','sup01','l207'])test(`${id}: removing twin preserves assembly geometry and occupied slots`,()=>{
  const on=studio8(id),before=assemblyGeometry(on);
  assert.equal(assess(on).status,'PASS');
  const off=withoutTwin(on);
  assert.deepEqual(assemblyGeometry(off),before);
  assert.equal(assess(off).status,'PASS');
});

test('v100: removing twin keeps all three CFD intakes on the side, not the front glass',()=>{
  const on=studio8('v100');
  const centers=layout(on).occupied.filter(a=>a.panel==='side').map(a=>a.fanCenter);
  assert.equal(centers.length,3);
  for(const s of [on,withoutTwin(on)]){
    const {fans}=caseInput(s);
    assert.equal(fans.filter(f=>f.panel==='front').length,0);
    assert.deepEqual(fans.filter(f=>f.panel==='side').map(f=>f.center),centers);
  }
});

function checkPanelFrames(s,expected){
  const {D,H,W,fans}=layout(validate(s)),issues=[];
  // Count even empty slots: dropping an offending fan is not a valid fit.
  for(const [panel,[count,diameter]] of Object.entries(expected)){
    assert.deepEqual(fans.filter(a=>a.panel===panel).map(a=>a.diameter),Array(count).fill(diameter),panel);
  }
  for(const [i,a] of fans.entries()){
    for(const [axis,limit] of [D,H,W].entries()){
      const over=a.size[axis]/2-Math.min(a.p[axis],limit-a.p[axis]);
      if(!(over<=1e-8))issues.push(`${a.key} ${'XYZ'[axis]} outside by ${over} mm`);
    }
    for(const b of fans.slice(i+1)){
      const overlap=penetration(a,b);
      if(!(overlap<=1e-8))issues.push(`${a.key}/${b.key} overlap ${overlap} mm`);
    }
  }
  assert.deepEqual(issues,[]);
}

const panelCase=id=>validate(selectAssembly({...initial(),twin:{...settings}},id,true));
test('Core V21: panel frames fit without overlap with two 140 mm roof fans',()=>{
  checkPanelFrames(panelCase('v4_1mx6gih_es0j91'),{top:[2,140]});
});
test('Core V21: panel frames fit without overlap after switching to four 120 mm roof fans',()=>{
  const s=selectPart(panelCase('v4_1mx6gih_es0j91'),'fan','standard_120','top_rear');
  checkPanelFrames(s,{top:[4,120],front:[2,120],rear:[1,120],side:[2,120],bottom:[2,120]});
});
test('Node 804: panel frames fit without overlap across four front and four roof slots',()=>{
  checkPanelFrames(panelCase('v4_c2f1eu_k1dbsw'),{front:[4,120],top:[4,140],rear:[2,120]});
});

for(const [id,depths] of [['v4_c2f1eu_k1dbsw',[3.5,8,1.5]],['v4_1mx6gih_es0j91',[2,17]]])
test(`${id}: estimated cube component collisions remain blocking for CFD`,()=>{
  const s=selectPart(selectPart(initial(),'case',id),'fan','standard_120','top_rear');
  s.gpu='rtx_4070';
  for(const f of Object.values(s.fans)){f.dir=1;f.model='standard_120';}
  const report=assess(validate(s));
  const hits=report.findings.filter(f=>f.code==='MOUNT_CLEARANCE_COLLISION');
  assert.deepEqual(hits.map(f=>f.actual),depths);
  for(const f of hits){
    assert.equal(f.allowed,1);assert.equal(f.unit,'mm');
    assert.equal(f.blocksCfd,true);assert.equal(f.status,'FAIL');
    assert.match(f.description,/tahmini yerleşim/);
  }
  assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
});

test('short cube previews keep estimated front frames inside the shell',()=>{
  for(const id of ['v4_dhpzuj_1j40iah','v4_1ekc7xb_1xtkhl7'])
    checkPanelFrames(selectPart(initial(),'case',id),{front:[2,120]});
});

test('documented diameter combinations keep all fan frames clear of one another',()=>{
  for(const id of library.case){
    if(!db.case[id].limits)continue;
    const s=selectPart(initial(),'case',id),variants=[s],seen=new Set();
    for(const [key,f] of Object.entries(s.fans)){
      const panel=key.split('_')[0];
      if(seen.has(panel)||!adjustableRow(s,key))continue;
      seen.add(panel);
      const model=db.fan[f.model].size===120?'standard_140':'standard_120';
      variants.push(...variants.map(x=>selectPart(x,'fan',model,key)));
    }
    for(const x of variants){
      const g=layout(validate(x));
      for(const [i,a] of g.fans.entries()){
        if(!a.exterior)assert.ok(a.p.every((v,j)=>Math.min(v,[g.D,g.H,g.W][j]-v)>=a.size[j]/2-1e-8),`${id}/${a.key}`);
        for(const b of g.fans.slice(i+1))
          assert.ok(penetration(a,b)<=1e-8,`${id}: ${a.key}/${b.key} overlap ${penetration(a,b)} mm`);
      }
    }
  }
});
test('multi-column templates keep each bolt line on its carrier without the twin',async()=>{
  for(const id of ['v4_c2f1eu_k1dbsw','v4_1mx6gih_es0j91']){
    const s=panelCase(id);
    for(const variant of [s,selectPart(s,'fan','standard_120','top_rear')]){
      const off=withoutTwin(variant);
      assert.deepEqual(layout(off).fans,layout(variant).fans);
      await checkSeats(off,id);
    }
  }
});

// Only texture painting requires a canvas. Probe the actual batched case triangles.
async function caseScene(s){
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{})});
  const previous=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    const {chassis}=await import('./view.js');
    const {group}=chassis(s,'case');
    group.updateMatrixWorld(true);
    return group.children.filter(m=>m.userData.section==='case');
  }finally{
    if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
  }
}

test('bottom tray continues beyond fan frames without deep blocks, even in empty slots',async()=>{
  for(const [id,y,detail] of [['airlab',11,2],['flagship',35.6,0],['collector',45,0],['radeon',122.7,0],['flux',95,1]]){
    const s=studio8(id);s.detail=detail;s.fans.bottom_mid.dir=0;
    const bodies=await caseScene(s),a=layout(s).fans.find(f=>f.key==='bottom_mid');
    for(const dz of [a.diameter/2+6,a.surface.bolt/2,0]){
      const hits=new Raycaster(new Vector3(a.p[0],y+2,a.p[2]+dz),new Vector3(0,-1,0)).intersectObjects(bodies);
      const faces=hits.map(h=>h.point.y);
      assert.ok(Math.abs(faces[0]-y)<.001,`${id}: tray expected ${y} mm, got ${faces}`);
      assert.ok(faces.some(v=>Math.abs(v-(y-1))<.001),`${id}: expected 1 mm sheet, got ${faces}`);
    }
  }
});

test('O11D tray closes at the rim and stays fixed when the middle fan is moved',async()=>{
  const s=studio8('flagship');s.detail=0;
  s.mounts={bottom_mid:[0,6,0]};
  const bodies=await caseScene(s);
  const height=new Raycaster(new Vector3(230,43,187),new Vector3(0,-1,0)).intersectObjects(bodies);
  assert.ok(Math.abs(height[0].point.y-35.6)<.001);
  const rim=new Raycaster(new Vector3(478,20,187),new Vector3(-1,0,0),0,7).intersectObjects(bodies);
  assert.ok(rim.length,'front end of the tray is open');
});

test('sheets clear the side and rear fans and the front-mounted PSU',async()=>{
  const blocked=[];
  for(const [id,x,y,z] of [['v100',303.8,122.2,30.5],['vm',12,377.2,148],['vmd',12,377.2,148],
    ['l207',350,69.1,100],['d207',350,69.1,100]]){
    const s=studio8(id);s.detail=0;
    const hits=new Raycaster(new Vector3(x,y+2,z),new Vector3(0,-1,0),0,4).intersectObjects(await caseScene(s));
    if(hits.length)blocked.push(id);
  }
  assert.deepEqual(blocked,[]);
});

test('recessed roof clears motherboard and side returns clear upper intakes',async()=>{
  const blocked=[];
  for(const id of ['l217','radeon','apnx','apnx160','airlab']){
    const s=studio8(id);s.detail=0;
    const ray=['l217','radeon'].includes(id)
      ?new Raycaster(new Vector3(131,465.7,13),new Vector3(0,-1,0),0,2)
      :new Raycaster(new Vector3(340,400,16),new Vector3(1,0,0),0,3);
    if(ray.intersectObjects(await caseScene(s)).length)blocked.push(id);
  }
  assert.deepEqual(blocked,[]);
});

test('transverse fan banks keep the rotor openings clear',async()=>{
  for(const id of ['vm','vmd','sup01']){
    const s=studio8(id);s.detail=0;
    const bodies=await caseScene(s);
    for(const a of layout(s).fans.filter(a=>a.panel==='bank')){
      const start=new Vector3(...a.surface.origin);start.z++;
      assert.equal(new Raycaster(start,new Vector3(0,0,-1),0,2).intersectObjects(bodies).length,0,`${id}/${a.key}`);
    }
  }
});

test('tuned screw holes stay inside the quadratic frame corners',async()=>{
  await caseScene(studio8('o11d'));
  const {frameRadius}=await import('./view.js');
  for(const size of [120,140])for(const bolt of [size-15,size-6]){
    const r=frameRadius(size,size,bolt);
    assert.ok(size/2-r/4>bolt/2+2.2/Math.SQRT2);
    if(bolt===size-15)assert.equal(r,7);
  }
});

async function checkSeats(s,id){
  s.detail=0;
  const bodies=await caseScene(s);
  for(const a of layout(s).fans){
    if(a.panel==='aux')continue;
    const n=new Vector3(...a.normal).multiplyScalar(a.exterior?-1:1);
    const face=new Vector3(...a.p).addScaledVector(n,-a.thickness/2);
    for(const side of [-1,1])for(const along of [-1,0,1]){
      const start=face.clone().addScaledVector(new Vector3(...a.surface.v),side*a.surface.bolt/2)
        .addScaledVector(new Vector3(...a.surface.u),along*a.surface.bolt/2).addScaledVector(n,1);
      const [hit]=new Raycaster(start,n.clone().negate(),0,2).intersectObjects(bodies);
      assert.ok(hit&&Math.abs(hit.distance-1)<.001,`${id}/${a.key} at ${along},${side}: ${hit?.distance} mm, expected 1 mm`);
    }
  }
}

test('first contact at all bolt lines, including empty slots and radiator rows',async()=>{
  for(const file of readdirSync(new URL('../../profiles/',import.meta.url)).filter(f=>f.endsWith('.json')))
    await checkSeats(studio8(file.slice(0,-5)),file);
  const s=studio8('flagship');s.design.pushPull=true;
  await checkSeats(s,'push-pull');
  s.design.pushPull=false;s.pull=s.frontRad;
  await checkSeats(s,'pull');
});

test('O11 Air Mini: front and rear carriers clear the three-fan roof',async()=>{
  const roof=selectPart(panelCase('v4_xvwf5q_1352sge'),'fan','standard_120','top_rear');
  const s=selectPart(roof,'fan','standard_140','front_mid');
  checkPanelFrames(s,{front:[2,140],rear:[1,120],top:[3,120]});
  await checkSeats(s,s.case);
});

for(const id of ['lian_li_lancool_207','full','v4_1pl7koc_ifdgdw','v4_sp0hkq_1flouvq'])test(`${id}: grille clears the mounting face`,async()=>{
  await checkSeats(selectPart(initial(),'case',id),id);
});

test('catalog socket detects Core Ultra on AM5 and legacy Ryzen on LGA1851',()=>{
  const flagship=studio8('flagship'),intel=studio8('intel');
  const mismatch=s=>assess(s).findings.find(f=>f.code==='SOCKET_MISMATCH');
  assert.equal(mismatch(intel),undefined);
  assert.equal(mismatch(flagship),undefined);
  assert.match(mismatch({...flagship,cpu:intel.cpu})?.description??'',/LGA1851.*AM5/);
  assert.match(mismatch({...intel,cpu:flagship.cpu})?.description??'',/AM5.*LGA1851/);
});

test('shipped V8 profiles: separate APNX planes and unsupported bracket CFD',()=>{
  const names=readdirSync(new URL('../../profiles/',import.meta.url)).filter(n=>n.endsWith('.json'));
  const rejected=[],reference=[];
  assert.equal(names.length,30,'Update the shipped profile matrix when changing the catalogue');
  for(const file of names.sort()){
    const id=file.slice(0,-5),s=studio8(id);
    if(id==='vertical'){
      assert.ok(!layout(s).gpuMount.blocked && assess(s).cfdBlocked);
      assert.throws(()=>volume.gridFor(s,16));assert.throws(()=>case8Input(s));assert.throws(()=>caseInput(s));
      rejected.push(id);continue;
    }
    assert.equal(assess(s).cfdBlocked,false,id);
    const grid=volume.gridFor(s,16);
    assert.ok(grid.N>0&&grid.mask.length===grid.N*8&&grid.mask.every(Number.isFinite),id);
    if(case8Input(s).box)reference.push(id);
    try{assert.ok(caseInput(s).fans.length>0,id)}catch(e){
      assert.equal(e.code,'CFD_BOX_PROJECTION_OVERLAP',id);rejected.push(id);
    }
  }
  assert.deepEqual(reference,['flagship','intel','o11d']);
  assert.deepEqual(rejected,['apnx','apnx160','vertical']);
  console.log({shipped:names.length,exported:names.length-rejected.length,rejected});
});

function cpuField(s){
  const grid=volume.gridFor(s,32),first=new Float32Array(grid.N*8),second=new Float32Array(grid.N*8);
  volume.cpuStep(grid,second,first);
  volume.cpuStep(grid,first,second);
  return {grid,first,second};
}

for(const [id,count] of [['apnx',11],['apnx160',10]])test(`RC3.1 ${id}: separated disks share a box projection only`,()=>{
  const s=studio8(id),g=layout(s),input=case8Input(s);
  assert.equal(input.mechanical.cfdBlocked,false);
  assert.equal(input.box,null);
  assert.equal(input.fans.length,count);
  const upper=g.occupied.filter(a=>a.panel==='upper'),side=g.occupied.filter(a=>a.panel==='side');
  assert.deepEqual(upper.map(a=>a.fanCenter),[[113,435,16],[233,435,16],[353,435,16]]);
  assert.deepEqual(side.map(a=>a.fanCenter),[[401,370,80],[401,250,80],[401,130,80]]);
  for(const a of [...upper,...side]){
    assert.deepEqual(a.size,[120,120,24]);
    assert.deepEqual(a.normal,[0,0,1]);
    assert.equal(a.surface.origin[2],a.panel==='upper'?4:68);
    assert.deepEqual(a.surface.chambers,['ambient',a.panel==='upper'?'back':'main']);
    assert.equal(a.surface.rails,null);
    assert.equal(input.fans.find(f=>f.key===a.key).radius,55.2);
  }
  const overlaps=[];
  for(const a of upper)for(const b of side){
    assert.equal(penetration(a,b),0);
    assert.equal(b.p[2]-b.size[2]/2-(a.p[2]+a.size[2]/2),40);
    const d=Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]);
    if(d<110.4)overlaps.push([a.key,b.key,Number(d.toFixed(3))]);
  }
  assert.deepEqual(overlaps,[['upper_front','side_high',80.802]]);
  const {grid,first}=cpuField(s);
  assert.equal(grid.fans.length,count);
  for(const [key,layers,sign] of [['upper_front',[0,1],-1],['side_high',[4,5],1]]){
    const tag=6+grid.fans.findIndex(a=>a.key===key),seen=new Set();
    for(let i=0;i<grid.N;i++)if(grid.tags[i]===tag){
      seen.add(Math.floor(i/grid.stride[2]));
      assert.equal(Math.sign(first[8*i+2]),sign);
    }
    assert.deepEqual([...seen],layers);
  }
  assert.throws(()=>caseInput(s),e=>{
    assert.equal(e.code,'CFD_BOX_PROJECTION_OVERLAP');
    assert.equal(e.panel,'side');
    assert.deepEqual(e.fans.toSorted(),['side_high','upper_front']);
    for(const text of ['Yan panel','Yan üst','Sağ üst ön','3B akış'])assert.ok(e.message.includes(text),e.message);
    assert.doesNotMatch(e.message,/kapatın/);
    return true;
  });
  // Capacity alone supplies no usable travel. This is a mechanical block,
  // so a box overlap must not invite the user to run 3D flow either.
  const shifted={...s,mounts:{upper_front:[2,0,0]}};
  assert.throws(()=>caseInput(shifted),e=>e.code==='CFD_MECHANICAL_BLOCKED'&&
    e.findings.some(f=>f.code==='MOUNT_RAIL_UNKNOWN'&&f.blocksCfd)&&!/3B akış/.test(e.message));
  assert.throws(()=>volume.gridFor(shifted,16),{code:'CFD_MECHANICAL_BLOCKED'});
});

test('RC3.1 O11D: both signs of a normal lift block six mounted slots before CFD',async()=>{
  const s=studio8('o11d'),g=layout(s);
  for(const key of ['rear','bottom_rear','bottom_front','side_high','side_mid','side_low']){
    const a=g.occupied.find(a=>a.key===key);
    assert.ok(a,key);
    for(const d of [-20,20]){
      const x={...s,mounts:{[a.key]:a.normal.map(n=>n*d)}};
      const {findings,cfdBlocked}=assess(x);
      assert.equal(cfdBlocked,true,a.key);
      for(const [code,limit] of [['MOUNT_RAIL_ALIGNMENT',1],['MOUNT_PANEL_NORMAL',.01]]){
        const f=findings.find(f=>f.code===code);
        assert.deepEqual([f.actual,f.allowed,f.unit,f.blocksCfd],[20,limit,'mm',true],a.key);
      }
      for(const input of [caseInput,case8Input,volume.gridFor])assert.throws(()=>input(x),{code:'CFD_MECHANICAL_BLOCKED'});
      await assert.rejects(volume.simulate(x,16,undefined,undefined,true),{code:'CFD_MECHANICAL_BLOCKED'});
    }
  }
});

test('RC3.1 O11D: seated rear slide keeps both bolts in their slots',async()=>{
  const s=studio8('o11d');
  for(const dy of [-20,20]){
    const offset=[0,dy,0],{next,blocked}=previewMount(s,'rear',offset,'rail',true);
    const g=layout(next),rear=g.occupied.find(a=>a.key==='rear');
    assert.equal(blocked,false);
    assert.equal(railDeviation(rear,offset),0);
    assert.ok(Math.abs(penetration(rear,g.vrm)-3.76)<1e-8);
    assert.deepEqual(caseInput(next).fans[0].center,[16.5,325.5+dy,214.24]);
    await checkSeats(next,`O11D rear ${dy} mm`);
  }
});

test('RC3.1 O11D: seated rear tolerance is independent of explicit bracket travel',()=>{
  const s=studio8('o11d');
  for(const dx of [-.010001,-.01,-.009999,0,.009999,.01,.010001]){
    s.mounts={rear:[dx,0,0]};
    for(const input of [caseInput,case8Input]){
      if(Math.abs(dx)>.01)assert.throws(()=>input(s),{code:'CFD_MECHANICAL_BLOCKED'});
      else {
        const out=input(s);
        assert.equal(out.fans[0].center[0],16.5+dx);
        if(out.schema===8){
          assert.equal(out.fans[0].mode,'boundary');
          assert.equal(out.box.fans[0].center[0],16.5+dx);
        }
      }
    }
  }
});

test('RC3.1 O11D: explicit disk keeps the fixed reference port even at zero travel',()=>{
  const s=studio8('o11d'),box=caseInput(s);
  s.fans.rear.mountMode='bracket';
  for(const dx of [0,.000001,.01,20,29.999999,30]){
    if(dx)s.mounts={rear:[dx,0,0]};
    const result=case8Input(s);
    assert.equal(result.fans[0].mode,'disk');
    assert.equal(result.experimental,true);
    assert.deepEqual(result.fans[0].center,[16.5+dx,325.5,214.24]);
    assert.deepEqual(result.box,box);
  }
  for(const dx of [-.000001,30.000001]){
    s.mounts={rear:[dx,0,0]};
    assert.throws(()=>case8Input(s),/0–30 mm/);
  }
});

test('RC3.1 O11D: a valid rail slide changes the mask, CPU velocity and adjacent fluid',()=>{
  const s=studio8('o11d'),offset=[15,0,0];
  const {next,blocked}=previewMount(s,'bottom_front',offset,'rail',true);
  assert.equal(blocked,false);
  const fan=layout(next).occupied.find(a=>a.key==='bottom_front');
  assert.deepEqual(fan.fanCenter,[364.783,48.1,186.998]);
  assert.equal(railDeviation(fan,offset),0);
  assert.equal(assess(next).status,'PASS');
  const before=cpuField(s),after=cpuField(next);
  next.fans.bottom_front.dir=-1;
  const reversed=cpuField(next);
  // Grid coordinates on the trailing and leading edges, then a free neighbour.
  for(const [field,types,sign] of [[before,[3,1],1],[after,[1,3],1],[reversed,[1,4],-1]]){
    const {grid,first}=field;
    assert.deepEqual(grid.dims,[32,32,19]);
    for(const [j,x] of [21,26].entries()){
      const k=8*grid.at([x,2,9]);
      assert.equal(grid.mask[k+4],types[j]);
      assert.equal(first[k+1],grid.mask[k+1]);
      assert.equal(Math.sign(first[k+1]),types[j]===1?0:sign);
    }
  }
  const k=8*before.grid.at([27,3,9]);
  for(const {grid,first} of [before,after]){
    assert.equal(grid.mask[k+4],0);
    assert.equal(first[k+1],0);
  }
  assert.equal(before.second[k+1],0);
  assert.ok(after.second[k+1]>0);
});

test('ray intersects the mounted fan rather than the empty socket below',async()=>{
  const view=await import('./picking.js');
  const s=profile('o11d'), g=layout(s);
  const p=g.fans.find(f=>f.key==='bottom_mid').p;
  const ray=new Ray(new Vector3(p[0],g.H+300,p[2]),new Vector3(0,-1,0));
  assert.equal(view.pickFans(ray,g.fans,s)[0],'top_mid');
  assert.ok(!view.pickFans(ray,g.fans,s).includes('bottom_mid'));
  assert.ok(view.pickFans(ray,g.fans,s,{empty:true}).includes('bottom_mid'));
  assert.deepEqual(view.pickFans(ray,g.fans,s,{cut:p[2]-5}),[]);
});
test('O11D cut through side_mid leaves the visible fan selectable',async()=>{
  const {pickFans}=await import('./picking.js');
  const s=profile('o11d'),fans=layout(s).fans;
  const ray=new Ray(new Vector3(369.926,233.966,450),new Vector3(0,0,-1));
  assert.equal(pickFans(ray,fans,s)[0],'side_mid');
  assert.deepEqual(pickFans(ray,fans,s,{cut:0}),[]);
  assert.equal(pickFans(ray,fans,s,{cut:58})[0],'side_mid');
});
test('O11D side_mid rounded corner is selectable only at detail 0',async()=>{
  const {pickFans}=await import('./picking.js');
  const s=profile('o11d'),fans=layout(s).fans;
  const ray=new Ray(new Vector3(429.826,293.866,450),new Vector3(0,0,-1));
  for(const detail of [0,1,2,0])
    assert.equal(pickFans(ray,fans,{...s,detail}).includes('side_mid'),detail===0,`detail ${detail}`);
});
test('CAD triangle on the outer z face covers three cells in the last layer',()=>{
  const mesh=new BufferGeometry(),mask=new Uint8Array(8);
  mesh.setAttribute('position',new Float32BufferAttribute([1,1,20,18,1,20,1,18,20],3));
  raster(mesh,[10,10,10],[2,2,2],mask,1,{n:8});
  assert.deepEqual([...mask],[0,0,0,0,1,1,1,0]);
});
test('mirrored GLB triangle winding agrees with transformed vertex normals',()=>{
  const n=[0,-Math.SQRT1_2,Math.SQRT1_2];
  const data=Buffer.from(new Float32Array([0,0,0,.1,0,0,0,.1,.1,...n,...n,...n]).buffer);
  const json=JSON.stringify({asset:{version:'2.0'},buffers:[{byteLength:data.length}],
    bufferViews:[0,36].map(byteOffset=>({buffer:0,byteOffset,byteLength:36})),
    accessors:[0,1].map(bufferView=>({bufferView,count:3,componentType:5126,type:'VEC3'})),
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1}}]}],nodes:[{mesh:0,scale:[-1,1,1]}],scenes:[{nodes:[0]}]});
  const len=Math.ceil(json.length/4)*4,b=Buffer.alloc(len+28+data.length);
  [0x46546c67,2,b.length,len,0x4e4f534a].forEach((x,i)=>b.writeUInt32LE(x,4*i));
  b.write(json.padEnd(len),20);b.writeUInt32LE(data.length,len+20);b.writeUInt32LE(0x004e4942,len+24);data.copy(b,len+28);
  const m=importMesh(b.buffer,true),[{geom}]=surfaceParts(m.data,m.size,m.skin);
  const {position,normal}=geom.attributes,[a,p,q]=[0,1,2].map(i=>new Vector3().fromBufferAttribute(position,i));
  const face=p.sub(a).cross(q.sub(a));
  for(let i=0;i<3;i++){
    const v=new Vector3().fromBufferAttribute(normal,i);
    assert.ok(v.dot(new Vector3(...n))>.999);
    assert.ok(face.dot(v)>.999*face.length());
  }
  geom.dispose();
});
for(const [name,edit] of [
  ['rear standard_140',s=>s.fans.rear.model='standard_140'],
  ['rear dir 2',s=>s.fans.rear.dir=2],
  ['missing top_mid',s=>delete s.fans.top_mid],
])for(const api of ['simulate','gridFor'])test(`O11D ${api} rejects ${name}`,async()=>{
  const s=profile('o11d');edit(s);
  const invalid=e=>e.code==='CFD_MECHANICAL_BLOCKED'||/Profil değerleri veya fan yerleşimi geçersiz/.test(e.message);
  if(api==='simulate')await assert.rejects(volume.simulate(s,16,undefined,undefined,true),invalid);
  else assert.throws(()=>volume.gridFor(s,16),invalid);
});
for(const dx of [NaN,20])for(const api of ['gridFor','lattice'])test(`O11D direct ${api} rejects rear offset ${dx}`,()=>{
  const s=profile('o11d'),r=solve(s);
  s.mounts={rear:[dx,0,0]};
  assert.throws(()=>api==='gridFor'?volume.gridFor(s,16):lattice(s,r),{code:'CFD_MECHANICAL_BLOCKED'});
});
test('every active panel mount: unsupported +20 mm must stop standard CFD',()=>{
  let count=0,clean=0,exports=0;
  for(const file of readdirSync(folder).filter(x=>x.endsWith('.json'))){
    const s=profile(file.slice(0,-5));
    assert.equal(assess(s).status,'PASS',file);
    assert.doesNotThrow(()=>caseInput(copy(s)),file);
    for(const f of layout(s).occupied.filter(a=>a.panel!=='aux'&&!s.fans[a.key].rad)){
      const x=copy(s);count++;
      x.mounts={...x.mounts,[f.key]:f.normal.map((n,i)=>n*20+(s.mounts?.[f.key]?.[i]||0))};
      if(!assess(x).issues.length)clean++;
      try{caseInput(x);exports++}catch(e){assert.match(e.message,/montaj|ray|panel|çakışma/i)}
    }
  }
  console.log({count,clean,exports});assert.ok(count>80);assert.deepEqual([clean,exports],[0,0]);
});
test('mechanical reports carry codes, measurements and a CFD gate for six O11D slots',()=>{
  const s=profile('o11d');
  assert.equal(assess(s).status,'PASS');
  assert.deepEqual(caseInput(s).fans[0].center,[16.5,325.5,214.24]);
  for(const key of ['rear','bottom_rear','bottom_front','side_high','side_mid','side_low']){
    const x=copy(s),a=layout(x).fans.find(f=>f.key===key);
    x.mounts={...x.mounts,[key]:a.normal.map(n=>20*n)};
    const report=assess(x),finding=report.findings.find(f=>f.code==='MOUNT_RAIL_ALIGNMENT');
    assert.equal(report.status,'FAIL');
    assert.equal(report.cfdBlocked,true);
    assert.ok(finding);
    assert.deepEqual(Object.keys(finding).sort(),['actual','allowed','blocksCfd','code','description','level','status','unit']);
    assert.equal(finding.actual,20);assert.equal(finding.allowed,1);assert.equal(finding.unit,'mm');
    assert.equal(finding.blocksCfd,true);assert.equal(finding.status,'FAIL');
    assert.throws(()=>caseInput(x),error=>error.code==='CFD_MECHANICAL_BLOCKED'&&error.findings[0].code==='MOUNT_RAIL_ALIGNMENT');
  }
});
test('negative displacement preserves the collision diagnostic and mechanical evidence',async()=>{
  const s=profile('o11d');s.mounts={rear:[-20,0,0]};
  const report=assess(s),normal=report.findings.find(f=>f.code==='MOUNT_PANEL_NORMAL');
  assert.deepEqual([normal.actual,normal.allowed,normal.unit],[20,.01,'mm']);
  assert.ok(report.issues.some(x=>x.includes('kasa sınırı')));
  const boundary=report.findings.find(f=>f.description.includes('kasa sınırı'));
  assert.deepEqual([boundary.actual,boundary.allowed,boundary.unit],[16,.1,'mm']);
  assert.throws(()=>caseInput(s),e=>e.code==='CFD_MECHANICAL_BLOCKED'&&/önce montaj çakışmalarını giderin/.test(e.message)&&e.report.status==='FAIL');
  await assert.rejects(volume.simulate(s,16),{code:'CFD_MECHANICAL_BLOCKED'});
});
test('O11D rear rail slide preserves existing VRM overlap without blocking CFD',()=>{
  const s=profile('o11d');
  s.mounts={rear:[20,0,0]};
  assert.equal(assess(s).cfdBlocked,true);
  assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  // VRM ends at z=158; rear frame starts at z=154.24 for both rail positions.
  for(const dy of [0,1]){
    s.mounts.rear=[0,dy,0];
    const g=layout(s),rear=g.occupied.find(a=>a.key==='rear');
    assert.ok(Math.abs(penetration(rear,g.vrm)-3.76)<1e-8);
    assert.equal(assess(s).cfdBlocked,false,`rear dy=${dy}`);
    assert.deepEqual(caseInput(s).fans[0].center,[16.5,325.5+dy,214.24]);
  }
});
test('O11D free aux fan entering the motherboard blocks CFD',()=>{
  const s=profile('o11d');s.design.aux=true;fit(s);
  Object.assign(s.fans.aux,{dir:1,mountMode:'free'});
  s.mounts={aux:[-100,-20,-80]};
  assert.equal(assess(s).cfdBlocked,false);
  s.mounts.aux=[-200,-20,-80];
  const g=layout(s),aux=g.occupied.find(a=>a.key==='aux');
  assert.equal(penetration(aux,g.board),28.5);
  assert.equal(assess(s).cfdBlocked,true);
});
for(const [name,id,sizes] of [
  ['207','lian_li_lancool_207',[140,140]],['217 INF','v6_inf217',[170,170]],['217','v4_126r7o0_mw1sgo',[120,120,120]],
])test(`LANCOOL ${name} standard front row rejects unsupported front AIO`,()=>{
  const s=selectPart(initial(),'case',id);
  assert.deepEqual(layout(s).fans.filter(f=>f.panel==='front').map(f=>f.diameter),sizes);
  s.cooler='asus_rog_ryujin_360';s.frontRad=true;fit(s);
  assert.match(incompatibility(s),/radyatör desteği yok/);
  assert.throws(()=>validate(s));
});
test('APNX all-fan side projection overlap blocks the box export but allows a 3D grid',()=>{
  const s=apnx();
  assert.equal(layout(s).occupied.length,11);
  assert.equal(assess(s).cfdBlocked,false);
  assert.throws(()=>caseInput(s),/izdüşümleri kesişiyor/);
  assert.equal(volume.gridFor(s,16).geo.occupied.length,11);
});
test('Flux Pro floor supports 120 and 140 mm fans',()=>{
  const s=selectPart(initial(),'case','antec_flux_pro');
  assert.deepEqual(layout(s).fans.find(a=>a.key==='floor_front').surface.diameters,[120,140]);
});
for(const [key,normal,panel] of [['floor_front',[0,1,0],'bottom'],['upper_rear',[0,0,1],'side']])
  test(`box CFD maps isolated ${key} to ${panel}`,()=>{
    const s=key==='floor_front'?selectPart(initial(),'case','antec_flux_pro'):apnx();
    for(const f of Object.values(s.fans))f.dir=0;
    s.fans[key].dir=1;
    assert.deepEqual(layout(s).occupied.find(a=>a.key===key).normal,normal);
    assert.deepEqual(caseInput(s).fans.map(f=>f.panel),[panel]);
  });
test('rail tolerance measures the nearest slot edge independently of travel',()=>{
  const s=profile('o11d');
  // Bolt centres 273 and 378 can both move 20 mm up the rear rail, plus 1 mm tolerance.
  s.mounts={rear:[0,21,0]};
  assert.ok(!assess(s).findings.some(f=>f.code==='MOUNT_RAIL_ALIGNMENT'));
  s.mounts.rear=[0,22,0];
  const rail=assess(s).findings.find(f=>f.code==='MOUNT_RAIL_ALIGNMENT');
  assert.deepEqual([rail.actual,rail.allowed],[2,1]);
  const collision=assess(s).findings.find(f=>f.description.includes('VRM'));
  assert.equal(collision.allowed,1);
  assert.ok(Math.abs(collision.actual-3.76)<1e-8);
  s.mounts.rear=[2,22,0];
  assert.equal(assess(s).findings.find(f=>f.code==='MOUNT_RAIL_ALIGNMENT').actual,2);
  s.mounts={bottom_front:[-2,0,0]};
  assert.equal(assess(s).status,'PASS');
  assert.deepEqual(caseInput(s).fans.filter(f=>f.panel==='bottom').at(-1).center,[347.783,48.1,186.998]);
});
test('non-finite mount data must not reach the volume grid or the cache',async()=>{
  const s=profile('o11d');s.mounts={rear:[NaN,0,0]};
  assert.equal(assess(s).findings[0]?.code,'MOUNT_INVALID_OFFSET');
  await assert.rejects(volume.simulate(s,16),{code:'CFD_MECHANICAL_BLOCKED'});
  for(const mounts of [null,[],{rear:[0,201,0]},{rear:[0,0]},{rear:[0,,0]}]){
    s.mounts=mounts;
    assert.equal(assess(s).findings[0]?.code,'MOUNT_INVALID_OFFSET');
    assert.throws(()=>caseInput(s),e=>e.code==='CFD_MECHANICAL_BLOCKED'&&e.findings[0].code==='MOUNT_INVALID_OFFSET');
  }
});
test('3D solver rejects unsupported offsets even without a box collision',async()=>{
  const s=profile('o11d');s.mounts={rear:[20,0,0]};
  assert.deepEqual(layout(s).collisions,[]);
  await assert.rejects(volume.simulate(s,24,()=>{},undefined,true),{code:'CFD_MECHANICAL_BLOCKED'});
  s.fans.rear.mountMode='bracket';
  const experiment=case8Input(s);
  assert.equal(experiment.experimental,true);
  assert.equal(experiment.mechanical.cfdBlocked,true);
  assert.deepEqual(experiment.fans[0].center,[36.5,325.5,214.24]);
  assert.deepEqual(experiment.box.fans[0].center,[16.5,325.5,214.24]);
});
test('unknown rail travel and split radiator offsets cannot authorize CFD',()=>{
  const mixed=profile('mini2');mixed.mounts={rear:[0,2,0]};
  assert.equal(assess(mixed).status,'FAIL');
  assert.ok(assess(mixed).findings.some(f=>f.status==='UNKNOWN'));
  const s=profile('v100');s.mounts={rear:[0,2,0]};
  assert.equal(assess(s).status,'UNKNOWN');
  assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  assert.equal(case8Input(s).box,null);
  const split=profile('o11d'),rad=Object.keys(split.fans).filter(key=>split.fans[key].rad);
  split.mounts={...split.mounts,[rad[0]]:[-.011,0,0],[rad[1]]:[2,0,0]};
  const report=assess(split),finding=report.findings.find(f=>f.code==='RADIATOR_ALIGNMENT');
  assert.equal(report.status,'FAIL');assert.equal(finding.actual,2.011);assert.equal(finding.allowed,0);assert.equal(finding.unit,'mm');
  assert.throws(()=>caseInput(split),error=>error.code==='CFD_MECHANICAL_BLOCKED'&&error.findings.some(f=>f.code==='RADIATOR_ALIGNMENT'));
});
test('radiator alignment diagnosis survives an unknown rear fan model in both CFD inputs',()=>{
  for(const input of [caseInput,case8Input]){
    const s=profile('o11d'),rad=Object.keys(s.fans).filter(key=>s.fans[key].rad);
    s.mounts={[rad[0]]:[0,0,0],[rad[1]]:[2,0,0]};
    assert.throws(()=>input(s),error=>error.code==='CFD_MECHANICAL_BLOCKED'&&error.findings.some(f=>f.code==='RADIATOR_ALIGNMENT'&&f.actual===2));
    s.fans.rear.model='unlisted-but-otherwise-valid';
    assert.throws(()=>input(s),error=>error.code==='RADIATOR_ALIGNMENT'&&/Radyatör fanlarının konum farkları/.test(error.message));
  }
});
test('pump-speed compatibility finding alone permits standard CFD and 3D flow',async()=>{
  const s=profile('o11d');s.design.pump=3000;
  const pump=assess(s).findings.find(f=>f.code==='PUMP_SPEED');
  assert.ok(pump);assert.equal(pump.status,'FAIL');assert.equal(pump.blocksCfd,false);
  assert.equal(caseInput(s).schema,6);
  const result=await volume.simulate(s,16,()=>{},undefined,true);
  assert.equal(result.backend,'CPU');assert.ok(result.data.length>0);
});
test('a routed power lead touching a stationary fan blocks 3D flow until rerouted',async()=>{
  const s=profile('o11d');s.fans.bottom_mid.dir=1;
  Object.assign(s.twin,{wires:1,viaX:49,viaY:10,viaZ:65});
  assert.deepEqual(assess(s).findings.map(f=>f.code),['CABLE_PATH_INTERFERENCE']);
  await assert.rejects(volume.simulate(s,16,undefined,undefined,true),e=>e.code==='CFD_MECHANICAL_BLOCKED'&&e.findings[0].blocksCfd);
  s.twin.viaY=28;
  assert.equal(assess(s).cfdBlocked,false);
  assert.equal((await volume.simulate(s,16,undefined,undefined,true)).backend,'CPU');
});
test('APNX lower radiator filter and hose clearance independently flag mechanical interference',async()=>{
  const s=apnx();s.cooler='asus_rog_ryujin_360';s.apnxPanel='bottom';fit(s);s.design.bottom=75;
  assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  assert.ok(assess(s).findings.some(f=>f.code==='BOTTOM_FILTER'&&f.blocksCfd));
  s.design.bottom=0;
  assert.deepEqual(assess(s).findings.map(f=>f.code),['CLEARANCE_DEFICIT']);
  await assert.rejects(volume.simulate(s,16),{code:'CFD_MECHANICAL_BLOCKED'});
  s.apnxPanel='rear';fit(s);
  assert.ok(assess(s).findings.some(f=>f.code==='COMPATIBILITY'&&f.blocksCfd));
});
test('production annulus sampler starts on the external rear inlet grid',async()=>{
  const s=profile('sup01'),g=await volume.simulate(s,32,()=>{},undefined,true);
  const stats=volume.sampleInlets(g,s,{seed:77});
  assert.equal(stats.starts,95);assert.ok(stats.long>20);assert.equal(stats.crossings,0);
  assert.deepEqual(stats,volume.sampleInlets(g,s,{seed:77}));
});
for(const id of ['vm','vmd'])test(id+' inlet dust: finite and conservative',async()=>{
  const s=profile(id),g=await volume.simulate(s,32,()=>{},undefined,true);
  const {mass,total}=volume.dustTest(g,s);
  assert.ok(mass.every(x=>Number.isFinite(x)&&x>=0));
  assert.ok(Math.abs(total-mass.reduce((a,b)=>a+b))<1e-8);
});
test('XL rear openings use independent signs and off states',()=>{
  const s=profile('xl11');
  for(const dirs of [[1,-1],[-1,1],[0,1],[-1,0],[0,0]]){
    const keys=['rear','rear_low'];
    keys.forEach((k,i)=>s.fans[k].dir=dirs[i]);
    const {grid,w}=lattice(s,solve(s));
    for(const f of layout(s).fans.filter(a=>a.panel==='rear')){
      const i=4*w*Math.round(f.p[1]/4);
      assert.equal(Math.sign(grid[i+1])||0,s.fans[f.key].dir);
    }
  }
});
test('GPU intake gap follows the card face and distinguishes a feeding fan',()=>{
  const s=profile('l207');s.design.gy=-77;
  assert.match(analysis.diagnosis(s,solve(s)).join(' '),/GPU emiş.*9[.,]5/);
  assert.equal(analysis.gpuGap(s).feeding,true);
  const sup=profile('sup01');
  assert.equal(analysis.gpuGap(sup).mm,29);
  assert.doesNotMatch(analysis.diagnosis(sup,solve(sup)).join(' '),/GPU emiş/);
  s.design.vertical=true;assert.equal(analysis.gpuGap(s).axis,2);
  s.design.vertical=false;s.design.type='pass';assert.equal(analysis.gpuGap(s).axis,1);
});
