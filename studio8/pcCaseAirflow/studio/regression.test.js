import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Ray,Vector3} from 'three';
import {solve,copy,validate,fit} from './engine.js';
import {layout} from './design.js';
import {assess,apnx} from './compatibility.js';
import {caseInput,case8Input} from './case-input.js';
import {lattice} from './lbm.js';
import * as volume from './volume.js';
import * as analysis from './analysis.js';
const folder=new URL('../../Airflow_Studio_6_Profiller/',import.meta.url);
export const profile=id=>validate(JSON.parse(readFileSync(new URL(id+'.json',folder))).studio);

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
