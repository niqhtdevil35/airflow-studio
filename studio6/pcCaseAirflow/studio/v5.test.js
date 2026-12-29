import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import demo from '../../O11D_RTX4090.json' with {type:'json'};
import rows from './Database/verified5.json' with {type:'json'};
import cards from './Database/gpu5.json' with {type:'json'};
import {db,initial,solve,validate,foamLayout,fanPressure,systemPressure} from './engine.js';
import {library} from './hardware.js';
import {layout} from './design.js';
import {assess,selectPart} from './compatibility.js';
import {base,spec,impeller,aperture,hydraulic,thermal,finPack} from './engineering.js';
import {enclosureCAD,raster} from './cad.js';
import {gridFor,simulate} from './volume.js';

const example=()=>validate(structuredClone(demo.studio));
const near=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(actual-expected)<tol,`${actual} vs ${expected}`);

test('Offline evidence resolves by ID and model, every published field has a value',()=>{
  for(const [id,row] of Object.entries({...rows,...cards})){
    const m=Object.values(db).find(t=>Object.hasOwn(t,id))?.[id];
    assert.equal(m?.name,row.name,id);
    assert.equal(m.source,row.source);
    assert.match(row.normalizedSHA256,/^[0-9a-f]{64}$/);
    for(const [key,value] of Object.entries(row.values))if(key!=='flat')assert.deepEqual(m[key],value);
  }
  for(const k of ['case','gpu','fan','cooler'])for(const id of library[k]){
    const m=db[k][id];
    if(m.published?.length)assert.match(m.source,/^https:\/\//);
    for(const key of m.published??[])assert.ok(m[key]!=null&&!m.calculated?.includes(key),`${m.name} ${key}`);
    if(k==='gpu'||k==='cooler'){
      const pack=finPack(base(k,m),k,m);
      assert.ok(pack.gap>=.12&&pack.area>=pack.effective&&pack.effective>0,m.name);
      if(m.publishedGap)near(pack.gap,m.publishedGap);
    }
  }
  const s=example();
  assert.ok(Object.keys(cards).length>=100);
  for(const id in cards){
    const m=db.gpu[id];assert.ok(m.length>m.breadth&&m.breadth>m.thick);
    assert.equal(solve({...selectPart(s,'gpu',id),load:3}).g,m.tdp_watts);
  }
  assert.equal(db.case[s.case].grade,'A');
  assert.equal(db.cooler[s.cooler].drawingLength,397.5);
  assert.equal(db.fan[s.fans.rear.model].grade,'B');
});

test('Rotor endpoints, swirl handedness, pressure intersections and steady flow balance',()=>{
  const s=example(),r=solve(s),f=r.fans.rear,m=db.fan[f.model],v=base('fan',m);
  near(impeller(m,v).q,81.04);near(impeller(m,v).p,4.35*9.80665);
  near(impeller(m,{...v,reverse:1}).swirl,-f.rotor.swirl);
  near(fanPressure(f,0),m.pressure*(f.rpm/m.max_rpm)**2);
  near(fanPressure(f,m.max_cfm*f.rpm/m.max_rpm),0);
  for(const fan of Object.values(r.fans))near(fanPressure(fan,fan.q),systemPressure(fan,fan.q,r.p),.0001);
  near(r.input-r.output,62*Math.sign(r.p)*Math.sqrt(Math.abs(r.p)*r.volume/42),.001);
  near(aperture({hole:2,pitch:4}),Math.PI/16);
  s.tuning={[s.case]:{hole:1}};assert.ok(solve(validate(s)).input<r.input);
});

test('Loop pump head, energy, thermal contact conversion and hydraulic resistance',()=>{
  const s=example(),r=solve(s),m=db.cooler[s.cooler],v=spec(s,'cooler'),h=hydraulic(v,m,s.design.pump);
  near(h.pump(r.loop.q),h.loss(r.loop.q),.0001);
  near(r.loop.C*(r.loop.hot-r.loop.cold),r.w);
  near(thermal(v,'cooler',m).contact,35e-6/(6*1050e-6));
  s.tuning={[s.cooler]:{bore:4}};assert.ok(solve(validate(s)).loop.q<r.loop.q);
  s.design.pump=3200;assert.ok(assess(s).issues.some(x=>x.includes('Pompa')));
});

test('Low Reynolds number: hose losses match Hagen–Poiseuille and fin losses match the parallel-plate solution',()=>{
  const s=example(),m=db.cooler[s.cooler],v=spec(s,'cooler');
  // Differencing two circuits cancels the block, turns and radiator. Both hoses grow by 250 mm.
  for(const bore of [4,6,9])for(const q of [.05,.1,.25]){
    const Q=q/60000, D=bore/1000, mu=.00089;
    assert.ok(4*997*Q/(Math.PI*mu*D)<2000);
    const loss=length=>hydraulic({...v,bore},{...m,hose:length},2200).loss(q);
    near(loss(550)-loss(300),128*mu*.5*Q/(Math.PI*D**4),1e-9);
  }
  const core=finPack({...v,angle:0,fpi:12.7,foil:.2},'cooler',m);
  // Mean speed between plates from the exact parabolic velocity profile for a 1 Pa drop.
  const halfGap=.0009, L=m.radDepth*.001;
  const uMax=halfGap**2/(2*1.82e-5*L);
  near(core.linear*(2/3)*uMax*.9,1);
});

test('Reject invalid fit, material, degrees, channels and displaced radiator sections',()=>{
  const s=example();
  for(const [id,tuning] of [[s.case,{pitch:2}],[s.gpu,{metal:'Fe'}],[s.gpu,{angle:56}],[s.cooler,{bore:13}],
    [s.cooler,{fpi:45,foil:1}],[s.cooler,{channelDia:5,channels:32}],[s.fans.rear.model,{blades:5.5}],['absent',{}]])
    assert.throws(()=>validate({...s,tuning:{[id]:tuning}}));
  for(const mounts of [{rear:[-201,0,0]},{invalid:[0,0,0]},{top_mid:[1,0,0]}])assert.throws(()=>validate({...s,mounts}));
});

test('O11D migration keeps nine active fans, mount offsets survive JSON and follow the case',()=>{
  const s=example(),rear=x=>layout(x).fans.find(a=>a.key==='rear').fanCenter;
  assert.equal(s.fans.bottom_mid.dir,0);assert.equal(Object.keys(solve(s).fans).length,9);
  s.fans.bottom_mid.dir=1;assert.equal(Object.keys(solve(s).fans).length,10);
  const x=validate(JSON.parse(JSON.stringify({...s,mounts:{rear:[0,-4,0]},tuning:{[s.gpu]:{pipes:7}}})));
  near(rear(s)[1]-rear(x)[1],4);assert.equal(spec(x,'gpu').pipes,7);
  assert.equal(selectPart(x,'case',initial().case).mounts,undefined);
  assert.throws(()=>foamLayout({...initial(),mounts:{rear:[0,1,0]}}));
});

test('CAD triangles and glass removal; sparse surface intersection and work limit',()=>{
  const model=enclosureCAD(false,4);assert.equal(model.reduce((n,[,m])=>n+m.index.count/3,0),130202);
  assert.ok(model.some(([name])=>name==='drivePlates'));
  assert.ok(!enclosureCAD(false,4,true).some(([name])=>name==='drivePlates'));
  assert.ok(!enclosureCAD(true,4).some(([name])=>name==='glass'));
  const tri=()=>new BufferGeometry().setAttribute('position',new Float32BufferAttribute([.1,.1,.5,2.8,.1,.5,.1,2.8,.5],3));
  const bytes=new Uint8Array(18),draw=n=>raster(tri(),[1,1,1],[3,3,2],bytes,7,{n});
  draw(9);assert.equal(bytes[0],7);assert.equal(bytes[8],0);assert.equal(bytes[9],0);assert.throws(()=>draw(8));
});

test('Multi-size rows, C7 front migration and AIO clearance use published limits',()=>{
  const s=example(),x=validate(selectPart(s,'fan','standard_140','bottom_mid'));
  for(const key of ['bottom_rear','bottom_mid','bottom_front'])assert.equal(x.fans[key].model,'standard_140');
  assert.equal(s.fans.bottom_mid.dir,0);
  assert.throws(()=>selectPart(s,'fan','standard_140','top_mid'));
  assert.throws(()=>selectPart(s,'fan','standard_140','rear'));
  x.fans.bottom_front.model='standard_120';assert.throws(()=>validate(x));
  const c=name=>library.case.find(id=>db.case[id].name===name);
  const old=initial();old.case=c('Antec C7 ARGB');
  const migrated=validate(old);assert.ok(migrated.fans.side_high&&!migrated.fans.front_high);
  assert.equal(migrated.fans.bottom_rear.dir,0);
  const thick=validate(selectPart(s,'case',old.case));
  assert.ok(assess(thick).checks.some(([k,v])=>k==='GPU uzunluğu'&&v===-77.6));
  const c8=selectPart(initial(),'case',c('Antec C8'));
  delete c8.fans.bottom_mid;delete c8.fans.top_mid;
  validate(c8);assert.equal(c8.fans.bottom_mid.dir,0);assert.equal(c8.fans.top_mid.dir,0);
  assert.equal(db.case[c8.case].maxPSU,210);
});

test('AX90 front and side rows coexist; 3-to-2 conversions keep radiator fan counts and offsets valid',()=>{
  const find=name=>library.case.find(id=>db.case[id].name===name);
  const old=initial();old.case=find('Antec AX90');
  const s=validate(old);
  for(const key of ['side_mid','side_low','bottom_rear','bottom_front'])assert.equal(s.fans[key].dir,0);
  const front=validate(selectPart(s,'fan','standard_140','front_mid'));
  assert.equal(front.fans.front_low.model,'standard_140');assert.equal(front.fans.side_low.model,'standard_120');
  const loc=x=>Object.fromEntries(layout(x).fans.map(f=>[f.key,[f.p,f.normal]]));
  const coords=loc(front);assert.deepEqual(coords.side_low[1],[0,0,1]);assert.deepEqual(coords.front_low[1],[-1,0,0]);
  assert.deepEqual(loc({...front,fans:Object.fromEntries(Object.entries(front.fans).reverse())}),coords);
  const top=validate(selectPart(s,'fan','standard_120','top_front'));
  assert.equal(top.fans.top_mid.dir,0);top.mounts={top_mid:[3,0,0]};
  const reduced=validate(selectPart(top,'fan','standard_140','top_rear'));
  assert.equal(reduced.fans.top_mid,undefined);assert.equal(reduced.mounts,undefined);
  const c8=selectPart(initial(),'case',find('Antec C8'));
  const x=validate(selectPart(c8,'fan','standard_140','side_low'));
  assert.equal(x.fans.side_high,undefined);
  assert.equal(validate(selectPart(x,'fan','standard_120','side_mid')).fans.side_high.dir,0);
  assert.equal(Object.values(validate(selectPart(x,'cooler','arctic_liquid_freezer_280')).fans).filter(f=>f.rad).length,2);
});

test('Measured slot intervals, fan frame width and radiator overhang',()=>{
  const s=example(),pos=layout(s).fans;
  near(pos.find(a=>a.key==='rear').p[2],(161.74+266.74)/2);
  near(pos.find(a=>a.key==='top_mid').p[2],(134.498+239.498)/2);
  const issue=(key,delta)=>assess({...s,mounts:{[key]:delta}}).issues.some(x=>x.includes('CAD'));
  assert.equal(issue('rear',[0,-4,0]),false);
  assert.equal(issue('rear',[0,22,0]),true);
  assert.equal(issue('side_low',[0,-14,0]),true);
  const wide=library.fan.find(id=>db.fan[id].frameWidth===124&&db.fan[id].size===120);
  const side=layout(selectPart(s,'fan',wide,'side_low')).fans.find(a=>a.key==='side_low');
  assert.equal(side.size[0],124);assert.equal(side.size[1],120);
  const aio=library.cooler.find(id=>db.cooler[id].name==='Lian Li Hydroshift LCD 360S');
  const rad=layout(selectPart(s,'cooler',aio)).fans.find(a=>a.key==='top_mid');
  near(rad.size[2],124.5);
});

test('CAD masks, tilted fin normals, heated plates and stable volume transport',async()=>{
  const s=example(),g=gridFor(s,24);
  assert.ok(g.surface.some(Boolean));assert.ok(g.mask.some((x,i)=>i%8===6&&x>0));
  s.tuning={[s.gpu]:{angle:30},[s.cooler]:{angle:10}};
  const field=await simulate(validate(s),24,undefined,undefined,true);
  assert.ok(field.normals.some((v,i)=>v!==g.normals[i]));
  assert.ok(field.data.every(Number.isFinite));assert.ok(field.data.some((x,i)=>i%8===3&&x>0));
});
