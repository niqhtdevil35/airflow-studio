import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initial,fit,solve,validate} from './engine.js';
import {settings} from './twin-settings.js';
import {aging} from './twin.js';
import * as v from './validation.js';

const close=(x,y,tol=1e-8)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<tol,`${x} vs ${y}`);
const fixed=()=>({...initial(),load:4,cpuW:65,gpuW:250});

test('zero heat has no rise; at fixed power +5 K ambient shifts both local inlets and the mixed outlet',()=>{
  const s=fixed(),zero=v.ledger({...s,cpuW:0,gpuW:0});
  assert.equal(zero.inputW,0);assert.equal(zero.outletC,22);assert.equal(zero.residualW,0);
  const a=v.ledger(s),b=v.ledger({...s,room:27});
  close(a.inputW,315);close(b.airW,315);close(a.residualW,0);
  for(const key of ['cpuIn','gpuIn','outletC'])close(b[key]-a[key],5);
});

test('zero drive or a closed path cannot remove 315 W; leakage supports one-sided ventilation',()=>{
  const s=fixed();
  for(const f of Object.values(s.fans))f.dir=0;
  const off=v.ledger(s);
  assert.equal(off.reason,'noFlow');assert.equal(off.outletC,null);assert.equal(off.airW,null);
  assert.equal(off.residualW,null);assert.equal(off.gpuIn,null);
  assert.equal(v.airBalance(315,0,22,22).reason,'noFlow');
  assert.equal(v.airBalance(315,50,22,28).residualW,15);
  assert.throws(()=>v.airBalance(-1,50,22,28),RangeError);
  assert.throws(()=>v.airBalance(1,NaN,22,28),RangeError);
  for(const dir of [-1,1]){
    for(const f of Object.values(s.fans))f.dir=dir;
    const r=v.ledger(s);
    assert.equal(r.oneSided,true);assert.ok(r.outletC>22);close(r.airW,315);
  }
});

test('CPU power goes through the radiator only once, including intake, board and PSU loss',()=>{
  for(const frontRad of [true,false]){
    const s={...fixed(),frontRad,cooler:'arctic_liquid_freezer_360',twin:{...settings,boardW:45,efficiency:90}};
    fit(s,true);
    const r=v.ledger(s);
    close(r.boardW,45);close(r.psuW,40);close(r.inputW,400);close(r.radiatorW,65);
    close(r.airW,400);close(r.loopResidualW,0);assert.ok(r.inletC>22);
  }
});

function cpuOnlyAio(){
  const s={...fixed(),cooler:'asus_rog_ryujin_360',cpuW:150,gpuW:0};
  fit(s);
  return s;
}

test('a reversing top port admits only its flow-weighted share of CPU heat, not the whole radiator load',()=>{
  const s=cpuOnlyAio();
  s.fans.bottom_rear.dir=s.fans.bottom_front.dir=0;
  s.fans.front_high.dir=s.fans.front_mid.dir=-1;
  for(const rpm of [598,597,400]){
    s.fans.top_mid.rpm=rpm;
    const r=solve(validate(s));
    // All three top ports are mounted as exhausts: negative signed flow enters the case.
    const [rear,mid,front]=['top_rear','top_mid','top_front'].map(k=>r.fans[k].signedFlow);
    assert.ok(rear>0&&front>0);
    assert.equal(mid<0,rpm<598);
    const intakeShare=Math.max(0,-mid)/(rear+Math.abs(mid)+front);
    close((r.exhaust-s.room)*r.energy.airCapacity,150*intakeShare,1e-6);
  }
});

test('carpet restricts the external floor intake, not the internal PSU shroud',()=>{
  const standard=cpuOnlyAio(),flux={...fixed(),case:'antec_flux_pro'};
  fit(flux,true);
  function flows(s,key){
    return [false,true].map(carpet=>{
      s.design.carpet=carpet;
      return solve(validate(s)).fans[key].q;
    });
  }
  const [bare,covered]=flows(standard,'bottom_rear');
  assert.ok(bare>covered&&covered>0);
  // Isolate the two rows so a change in chamber pressure cannot mimic a local loss.
  flux.fans.floor_rear.dir=1;
  const [floor,carpetFloor]=flows(flux,'floor_rear');
  flux.fans.floor_rear.dir=0;
  flux.fans.bottom_rear.dir=1;
  const [shroud,carpetShroud]=flows(flux,'bottom_rear');
  assert.ok(floor>carpetFloor&&carpetFloor>0,`floor: ${floor} vs ${carpetFloor} CFM`);
  assert.ok(shroud>0);close(carpetShroud,shroud);
});

test('dust includes simultaneous inward and outward leakage driven by a shroud fan',()=>{
  const s={...fixed(),case:'antec_flux_pro'};
  fit(s,true);
  for(const f of Object.values(s.fans))f.dir=0;
  close(solve(validate(s)).dust,0);
  for(const dir of [1,-1]){
    s.fans.bottom_rear.dir=dir;
    const r=solve(validate(s));
    assert.ok(r.net.internal>0&&r.net.fresh>0);
    close(r.input,0);close(r.output,0);
    // Both exterior paths are passive, so all incoming air uses the 45% leak factor.
    close(r.dust,45);
  }
});

test('monthly dust conserves incoming mass through floor filters and chamber leaks',()=>{
  const s={...fixed(),case:'antec_flux_pro',twin:{...settings,months:1}};
  fit(s,true);
  for(const f of Object.values(s.fans))f.dir=0;
  for(const key of ['bottom_rear','floor_rear']){
    s.fans[key].dir=1;
    const r=solve(validate(s)),{collected,passed}=aging(s)[1];
    const grams=r.net.fresh*settings.dust*3600*settings.hours*30/1e6;
    assert.ok(grams>0);
    close(collected+passed,grams);
    close(collected,key==='floor_rear'?r.fans[key].signedFlow*grams/r.net.fresh*s.design.bottom/100:0);
    s.fans[key].dir=0;
  }
});

test('at fixed radiator flow altitude raises coolant temperature and air stays below hot coolant',()=>{
  const s=cpuOnlyAio();
  for(const f of Object.values(s.fans))if(f.rad)f.rpm=400;
  const sea=solve(validate(s));
  s.design.altitude=4500;
  const high=solve(validate(s));
  close(high.radFlow,sea.radFlow);close(high.energy.radIn,sea.energy.radIn);
  for(const r of [sea,high]){
    assert.ok(r.energy.radOut<=r.loop.hot+1e-8,`${r.energy.radOut} vs ${r.loop.hot} °C`);
    close(r.energy.liquid,150);close(r.coolant,(r.loop.hot+r.loop.cold)/2);
  }
  assert.ok(high.loop.hot>sea.loop.hot&&high.loop.cold>sea.loop.cold);
});

test('radiator air-side heat matches CPU power at sea level and at altitude',()=>{
  const s=cpuOnlyAio();
  for(const altitude of [0,3000]){
    s.design.altitude=altitude;
    const r=solve(validate(s)),{radIn,radOut,liquid,airCapacity}=r.energy;
    assert.ok(r.radFlow>0&&r.net.fresh>0&&radOut>radIn);
    close(liquid,150);
    const capacityPerVolume=airCapacity/r.net.fresh;
    close(capacityPerVolume*r.radFlow*(radOut-radIn),150,.01);
  }
});

test('a stopped AIO is still a radiator; sub-floor flow cannot yield an extrapolated outlet temperature',()=>{
  const s={...fixed(),cooler:'arctic_liquid_freezer_360'};
  fit(s,true);
  for(const f of Object.values(s.fans))f.rpm=0;
  const stopped=v.ledger(s);
  assert.equal(stopped.hasLoop,true);assert.equal(stopped.radiatorW,null);assert.equal(stopped.reason,'noFlow');
  const low=fixed();
  for(const f of Object.values(low.fans))f.dir=0;
  low.fans.rear.dir=-1;low.fans.rear.curve=[[0,.1],[1,0]];
  const r=v.ledger(validate(low));
  assert.equal(r.reason,'lowFlow');assert.equal(r.outletC,null);assert.equal(r.residualW,null);
});

test('uses solved power under throttling and reports the actual shipped O11D inlet',()=>{
  const s=fixed();s.design.limit=true;s.cpuW=400;s.gpuW=700;s.room=40;
  const r=v.ledger(s);
  assert.ok(r.inputW<1100);close(r.inputW,solve(s).energy.heat);
  const o=validate(JSON.parse(readFileSync(new URL('../../profiles/o11d.json',import.meta.url))).studio);
  const before=JSON.stringify(o),a=v.ledger(o);
  close(a.inletC,solve(o).ambientIn);close(a.residualW,0);assert.equal(JSON.stringify(o),before);
});

test('parallel plates: Poiseuille mean converges quadratically; Couette transports half the wall speed',()=>{
  const a=v.channel(16),b=v.channel(32);
  close(a.exact,0.5);close(a.mean,0.498046875);close(a.error/b.error,4);
  close(v.channel(32,true).mean,0.5);
  assert.throws(()=>v.channel(0),RangeError);
});

test('browser fan branch agrees with closed form, and a filter reduces flow',()=>{
  const a=v.duct(false),b=v.duct(true);
  close(a.flow,a.exact);close(b.flow,b.exact);
  assert.ok(a.flow>0.02&&a.flow<0.05&&b.flow<a.flow);
});

const header='source,set,case,fan,sensor,load,run,fan_rpm,room_C,sensor_C,cpu_W,gpu_W,steady_min,sensor_bound_K,room_bound_K,model_delta_K,model_bound_K';
const csv=[header,...['A1,1450,22,62','B,950,24,65','A2,1450,23,63.4'].map(row=>
  `measured,validation,O11D,rear,Intake probe,game,${row},65,250,10,0.2,0.1,0.5,1`)].join('\n');

test('A1/B/A2 uses room-normalized rise, signed error, repeat drift and uncertainty on the difference',()=>{
  const r=v.parseMeasurements('\uFEFF'+csv.replaceAll('\n','\r\n')+'\r\n');
  close(r.delta,0.8);close(r.error,-0.3);close(r.repeat,0.4);close(r.instrument,0.6);
  assert.equal(r.inconclusive,true);assert.equal(r.source,'measured');
  const large=csv.replace('24,65','24,69').replaceAll('0.5,1','4,1');
  assert.equal(v.parseMeasurements(large).inconclusive,false);
  assert.equal(v.parseMeasurements(large.replaceAll(',4,1',',1,1')).inconclusive,true);
  assert.equal(v.parseMeasurements(large.replaceAll(',4,1',',-4,1')).inconclusive,true);
  assert.equal(v.parseMeasurements(large.replace('23,63.4','23,67')).inconclusive,true);
  assert.equal(v.parseMeasurements(large.replaceAll('0.2,0.1','2.5,0.1')).inconclusive,true);
  assert.equal(v.parseMeasurements(large.replaceAll(',4,1',',,')).error,null);
});

test('synthetic worksheet never counts; calibration, missing model bounds and altered powers cannot rank choices',()=>{
  const demo=v.parseMeasurements(v.measurementTemplate);
  assert.equal(demo.source,'synthetic');assert.equal(demo.inconclusive,true);
  const large=csv.replace('24,65','24,69').replaceAll('0.5,1','4,1');
  for(const text of [large.replaceAll('validation','calibration'),large.replaceAll(',4,1',',,'),large.replace('65,250','65,245')])
    assert.equal(v.parseMeasurements(text).inconclusive,true);
});

test('reject unit swaps, missing repeats, mixed datasets, unsafe text and malformed numbers',()=>{
  for(const [a,b] of [['room_C','room_F'],['cpu_W','cpu_kW'],['fan_rpm','fan_Hz'],['steady_min','steady_s'],
    ['A2','A1'],['1450','-10'],['1450','1e4'],['1450',''],['62,65','NaN,65'],['0.2','-1'],['0.2','0'],
    ['measured','synthetic'],['validation','calibration'],['Intake probe','<img>'],['game','=1+1'],['O11D','VM'],
    ['A2,1450','A2,950'],['10,0.2','0,0.2'],['0.5,1','0.5,']])
    assert.throws(()=>v.parseMeasurements(csv.replace(a,b)),RangeError,`${a} -> ${b}`);
  assert.throws(()=>v.parseMeasurements(csv.split('\n').slice(0,3).join('\n')),RangeError);
  assert.throws(()=>v.parseMeasurements(' '.repeat(65537)+csv),RangeError);
});

test('localized dialog separates three evidence tables, includes the offline example and keeps hardware blocked',()=>{
  for(const english of [false,true]){
    let html;
    v.validationUI(fixed(),(_title,body)=>{html=body},english);
    assert.match(html,english?/Mixed outlet/:/Karışık çıkış/);
    assert.match(html,/315 W/);assert.match(html,/BLOCKED/);
    assert.ok((html.match(/<table>/g)??[]).length>=3);
    const url=html.match(/href="data:text\/csv[^,]*,([^"]+)"/)[1];
    assert.equal(v.parseMeasurements(decodeURIComponent(url)).source,'synthetic');
    assert.match(v.measurementSummary(v.parseMeasurements(csv),english),english?/reliable choice/:/Bu farkla güvenilir bir tercih yapılamıyor/);
  }
});
