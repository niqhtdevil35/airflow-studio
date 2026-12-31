import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,solve,foamLayout} from './engine.js';
import {layout} from './design.js';
import {assess} from './compatibility.js';
import {caseInput,case8Input,flowProfile} from './case-input.js';
import * as volume from './volume.js';
import {gpuKits} from './gpu-mount.js';
import * as meshes from './mesh.js';
import {routeContacts,wireContacts} from './cad.js';
import {wiring} from './twin-settings.js';
import {cables} from './twin.js';
const {gridFor}=volume;
import {gpuGap} from './analysis.js';

const profile=id=>JSON.parse(readFileSync(new URL(`../../profiles/${id}.json`,import.meta.url))).studio;
function mounted(kit='vg4v4',params={},id='flagship') {
  const s=profile(id);
  s.design.gpuMount={kit,angle:0,height:0,depth:0,...params};
  return validate(s);
}
const close=(n,want)=>assert.ok(Math.abs(n-want)<1e-8,`${n} ≠ ${want}`);

test('VG4v4 riser clears the rail at the same thickness in CAD and in the viewer',()=>{
  const m=layout(mounted()).gpuMount, rail=m.support[1];
  assert.equal(wireContacts(m.ribbon, m.ribbonRadius, [rail]).hits.size,0);
  assert.equal(m.ribbon.length,24);
  close(m.ribbonRadius,1.3);
  const raised={...rail,p:rail.p.map((v,i)=>i===1?v+2:v)};
  assert.equal(wireContacts(m.ribbon,m.ribbonRadius,[raised]).hits.size,1);
});

test('legacy vertical snapshots remain unbranded; a kit determines the boolean and survives JSON',()=>{
  const s=profile('o11d');s.design.vertical=true;
  assert.equal(layout(validate(s)).gpu.p[2],245);
  assert.ok(!s.design.gpuMount);
  assert.equal(assess(validate(profile('o11d'))).cfdBlocked,false);
  const v=mounted();
  assert.equal(v.design.vertical,true);
  const g=layout(v);
  assert.deepEqual(layout(validate(JSON.parse(JSON.stringify(v)))).gpuMount,g.gpuMount);
  close(g.gpu.p[0]-g.gpu.size[0]/2,40);
  assert.equal(g.gpuMount.fans.length,2);
  assert.equal(g.gpuMount.measurements.glassZ,286);
  assert.ok(g.gpuMount.measurements.riserMm<=200);
  assert.equal(g.gpuMount.blocked,false);
});

test('kit stops, case restrictions and manual control limits reject bad profile values',()=>{
  for(const [kit,params] of [['vg4v4',{height:10}],['vg4v4',{angle:7}],['vg44v2',{depth:1}],
    ['cmv3',{depth:30.01}],['experimental',{height:81}],['experimental',{angle:NaN}],
    ['experimental',{depth:'5'}],['experimental',{axis:[1,0,0]}],['constructor',{}]])assert.throws(()=>mounted(kit,params));
  assert.throws(()=>mounted('vg4v4',{},'sup01'));
  assert.equal(layout(validate(profile('sup01'))).frontCard,true);
  for(const height of [0,10.16,20.32]){
    const m=layout(mounted('vg4v4',{height})).gpuMount;
    close(m.p[1]-layout(mounted()).gpu.p[1],height);
    assert.equal(m.blocked,height===20.32);
  }
  assert.equal(layout(mounted('vg44v2')).gpuMount.measurements.riserLimit,200);
  assert.equal(layout(mounted('cmv3',{depth:30})).gpuMount.measurements.riserLimit,165);
});

test('tilt rotates about PCIe edge, samples fan rims, open glass removes the gap',()=>{
  const upright=layout(mounted('experimental')).gpuMount;
  const s=mounted('experimental',{angle:10});
  const {gpuMount:m,gpu}=layout(s);
  assert.deepEqual(m.anchor,upright.anchor);
  close(gpu.size[2],137*Math.sin(Math.PI/18)+40*Math.cos(Math.PI/18));
  for(const f of m.fans){
    close(f.typical-f.min,f.radius*Math.sin(Math.PI/18));
    close(f.min,286-f.closest[2]);
  }
  close(gpuGap(s).mm,m.measurements.min);
  const deeper=layout(mounted('experimental',{angle:10,depth:24})).gpuMount;
  close(deeper.measurements.min-m.measurements.min,24);
  s.design.glass=true;
  assert.equal(layout(s).gpuMount.measurements.min,null);
  assert.ok(layout(s).gpuMount.fans.every(f=>f.min===null));
});

test('mechanical failure, unknown measurements and unsupported solver remain distinct',()=>{
  const s=mounted();
  assert.equal(assess(s).cfdBlocked,true);
  assert.ok(assess(s).findings.some(f=>f.status==='UNKNOWN'));
  for(const solve3d of [flowProfile,caseInput,case8Input,gridFor,foamLayout])assert.throws(()=>solve3d(s));
  s.design.thick=120;
  assert.ok(layout(s).gpuMount.blocked);
  const low=mounted('experimental',{height:-60});
  assert.ok(layout(low).gpuMount.diagnostics.some(f=>f.status==='FAIL'&&f.description.includes('bottom')));
  assert.throws(()=>gridFor(low,16));
  const r=solve(mounted());
  assert.equal(r.mountEstimate,true);
  close(r.energy.heat,r.g+r.w+25+r.psuLoss);
});

test('fixed RPM: inlet restriction follows the mouth, case heat and exhaust remain balanced',()=>{
  const snapshots=[validate(profile('flagship')),mounted('experimental'),mounted('experimental',{depth:24}),
    mounted('experimental',{depth:24,angle:10})];
  const [a,b,c,d]=snapshots.map(s=>layout(s));
  assert.deepEqual(a.gpu.size,[304,40,137]);
  for(const g of [b,c,d])assert.equal(g.gpuMount.blocked,false);
  assert.ok(b.gpuMount.measurements.freeRatio<c.gpuMount.measurements.freeRatio);
  close(c.gpuMount.measurements.min-b.gpuMount.measurements.min,24);
  assert.ok(c.gpuMount.measurements.bottomRatio>0);
  const reference=solve(snapshots[0]);
  for(const s of snapshots.slice(1)){
    const r=solve(s);
    close(r.energy.heat,reference.energy.heat);
    close(r.output,reference.output);
    close((r.energy.mixedOutlet-r.ambientIn)*r.energy.airCapacity,r.energy.heat);
    close(r.gpuT-r.gpuIn,reference.gpuT-reference.gpuIn);
  }
});

test('slot rating is independent from cooler thickness; short riser, panel, radiator and slot conflicts are reported',()=>{
  assert.equal(gpuKits.vg4v4.gen,5);assert.equal(gpuKits.vg44v2.gen,4);
  const cm=mounted('cmv3');cm.gpu='showcase_astral_oc';cm.design.type='triple';
  const slots=layout(cm).gpuMount.diagnostics.find(f=>f.code==='GPU_CARD_SLOTS');
  assert.equal(slots.actual,3.8);assert.equal(slots.allowed,3);
  for(const kit of ['vg4v4','vg44v2','cmv3']){
    const s=mounted(kit);
    assert.equal(layout(s).gpuMount.blocked,false,kit);
    s.design.gx=190;
    assert.ok(layout(s).gpuMount.diagnostics.some(f=>f.code==='GPU_RISER_SHORT'));
    s.design.gx=0;s.design.gy=180;
    assert.ok(layout(s).gpuMount.diagnostics.some(f=>f.description.includes('top_')));
  }
  const s=mounted('experimental',{angle:10});
  assert.ok(layout(s).gpuMount.blocked);
  s.design.glass=true;
  assert.equal(layout(s).gpuMount.blocked,false);
});

test('mesh and geometry-only raster share the rigid transform and never expose solver data',()=>{
  const s=mounted('experimental',{angle:10,depth:24});
  const m=layout(s).gpuMount;
  const mesh=meshes.mountedMesh(btoa(String.fromCharCode(...new Uint8Array(18).fill(255))),m);
  const v=mesh.attributes.position;
  for(const [i,n] of [v.getX(0),v.getY(0),v.getZ(0)].entries()){
    const want=m.p[i]+152*m.axes[0][i]+20*m.axes[1][i]+68.5*m.axes[2][i];
    assert.ok(Math.abs(n-want)<.0001);
  }
  mesh.dispose();
  const preview=volume.mountPreviewGrid(s,32);
  assert.deepEqual(preview.fanCenters,m.fanCenters);
  assert.equal(preview.solver,null);assert.equal(preview.data,undefined);
  assert.ok(preview.surface.includes(2));assert.ok(preview.surface.includes(7));
  assert.throws(()=>gridFor(s,32));
});

test('AIO contact blocks both estimates, including the upper VG4v4 stop',()=>{
  for(const [kit,heights] of [['experimental',[10,20]],['vg4v4',[10.16,20.32]]]){
    for(const [i,height] of heights.entries()){
      const s=mounted(kit,{height}),g=layout(s);
      assert.equal(routeContacts(s,g,g.gpu).includes('Hortum'),!!i);
      assert.equal(g.gpuMount.blocked,!!i);
      if(i){
        assert.ok(assess(s).findings.some(f=>f.code==='GPU_HOSE'&&f.status==='FAIL'));
        for(const legacy of [true,false])assert.throws(()=>solve(s,legacy),/Hortum/);
      }else assert.ok(Number.isFinite(solve(s).gpuT));
    }
  }
  for(const legacy of [true,false])assert.throws(()=>solve(mounted('experimental',{height:-60}),legacy),/bottom/);
});

test('legacy translations cannot bypass kit stops; free offsets stay experimental',()=>{
  for(const key of ['gx','gy','gz']){
    for(const kit of ['vg4v4','vg44v2','cmv3']){
      const s=mounted(kit);s.design[key]=1;
      assert.throws(()=>validate(s));
      assert.ok(layout(s).gpuMount.blocked);
      assert.throws(()=>solve(s,true));
    }
    const s=mounted('experimental');s.design[key]=1;
    assert.ok(!layout(validate(s)).gpuMount.blocked);
  }
});

test('curved cable surface must stay inside the enclosure even with all waypoints inside',()=>{
  const routes=[[[10,20,30],[20,20,49],[30,20,49],[40,20,30]]];
  const check=z=>wireContacts(routes,1.32,[],[50,50,z]).outsideMm;
  assert.ok(check(50)>0);
  assert.equal(check(60),0);
  assert.equal(check(Infinity),0);
});

test('CM V3: the outside wires can hit RAM while the straight centreline clears it',()=>{
  const original=mounted('cmv3');
  assert.equal(layout(original).gpuMount.blocked,false);
  for(const depth of [18,20]){
    const s=mounted('cmv3',{depth});
    assert.ok(assess(s).findings.some(f=>f.code==='GPU_CABLE'&&f.status==='FAIL'&&/RAM/.test(f.description)));
    for(const legacy of [false,true])assert.throws(()=>solve(s,legacy),{code:'GPU_MOUNT_BLOCKED'});
  }
});

test('twin reports one mounted GPU run independent of legacy routing and diameter',()=>{
  const s=mounted();s.twin.wires=1;s.twin.diameter=4;
  const g=layout(s);
  assert.deepEqual(wiring(g,s.twin)[0],g.gpuMount.power);
  assert.ok(!routeContacts(s,g,g.gpu).includes('Kablo'));
  const lead=cables(s)[0];
  s.twin.viaZ=10;s.twin.bend=70;s.twin.diameter=26;
  const rows=cables(s);
  assert.deepEqual(rows.filter(r=>r.name==='GPU'),[lead]);
  close(lead.diameter,2*g.gpuMount.wireRadius);
  assert.ok(Math.abs(lead.length-178.318)<.001);
  assert.ok(lead.margin>0&&lead.bend>3*lead.diameter);
  assert.deepEqual(rows.slice(1,3).map(r=>r.diameter),[26,26]);
  delete s.design.gpuMount;
  assert.equal(cables(s)[0].diameter,26);
});

test('twin margin matches the outermost mounted lead, not the clear centreline',()=>{
  const s=mounted('experimental');s.design.gx=262;s.twin.wires=1;s.twin.diameter=4;
  const {D,H,gpuMount:m}=layout(validate(s));
  const limits=[D,H,m.measurements.glassZ];
  assert.equal(wireContacts([m.power],m.wireRadius,[],limits).outsideMm,0);
  const outside=wireContacts(m.leads,m.wireRadius,[],limits).outsideMm;
  assert.ok(outside>2.5);
  close(cables(s)[0].margin,-outside);
});

test('twin checks mounted power against the inner glass only while closed',()=>{
  const s=mounted('experimental',{angle:16});s.twin.wires=1;s.twin.diameter=4;
  const boundary=layout(s).gpuMount.diagnostics.find(f=>f.code==='GPU_CABLE_BOUNDARY');
  assert.ok(boundary.actual>0);
  close(cables(s)[0].margin,-boundary.actual);
  s.design.glass=true;
  assert.ok(cables(s)[0].margin>0);
});
