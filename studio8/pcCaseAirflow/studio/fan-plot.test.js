import {test} from 'node:test';
import assert from 'node:assert/strict';
import {db,fanPressure,fit,initial,parseCurve,solve,validate} from './engine.js';
import {fanPlot} from './fan-plot.js';
import {settings} from './twin-settings.js';
import {spectrum} from './twin.js';
import {cfm,mmWater,network,operatingPoint,resistanceSI,fanHeadSI,systemHeadSI} from './network.js';

const close=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} vs ${expected}`);
const branch=(extra={})=>({dir:1,rpm:1200,rotor:{area:.01},loss:0,screen:0,...extra});
const fixedHead=()=>4; // Pa; a flat test characteristic isolates the path resistance.
const ports=(...keys)=>({occupied:keys.map(key=>({key,surface:{chambers:['ambient','main']}}))});

test('SI: flow, pressure, annulus dimensions and shaft frequency round-trip',()=>{
  close(60*cfm,.028316847);close(.028316847/cfm,60);
  close(2*mmWater,19.6133);close(19.6133/mmWater,2);
  const s=initial();s.twin={...settings,source:0};s.fans.rear.rpm=1200;
  const r=solve(s),{area,hub,tip}=r.fans.rear.rotor;
  close(area,Math.PI*(.0552**2-.020**2));close(Math.sqrt(area/Math.PI+(hub/1000)**2)*1000,tip);
  const {shaft}=spectrum(s,r).rows.find(row=>row.key==='rear');
  close(shaft,20);close(shaft*60,1200);
});

test('Zero aperture blocks both directions; negative area and non-finite input are invalid',()=>{
  for(const dp of [-1,4,8])assert.equal(operatingPoint(branch({rotor:{area:0}}),dp,fixedHead),0);
  assert.throws(()=>operatingPoint(branch({rotor:{area:-.01}}),0,fixedHead),RangeError);
  assert.throws(()=>operatingPoint(branch(),NaN,fixedHead),RangeError);
  assert.throws(()=>operatingPoint(branch(),0,()=>NaN),RangeError);
});

test('Stop removes all drive; shutoff and reverse use signed passive drag',()=>{
  const stopped=branch({rpm:0}),q=.01*Math.sqrt(4/(.598*1.7));
  close(operatingPoint(stopped,-4,fixedHead),q);
  close(operatingPoint(stopped,4,fixedHead),-q);
  assert.equal(operatingPoint(branch(),4,fixedHead),0);
  close(operatingPoint(branch(),8,fixedHead),-q);
});

test('Speed limits, affinity scaling and rejection of ambiguous P–Q branches',()=>{
  const s=initial(),f=solve(s).fans.rear,max=db.fan[f.model].max_rpm;
  for(const rpm of [399,max+1]){s.fans.rear.rpm=rpm;assert.throws(()=>validate(s))}
  for(const rpm of [-1,Infinity])assert.throws(()=>operatingPoint({...f,rpm},0,fanPressure),RangeError);
  close(fanPressure({...f,rpm:max/2},10),fanPressure({...f,rpm:max},20)/4);
  assert.throws(()=>parseCurve('0 10\n10 1\n20 9\n30 0'));
  const curve=[[0,10],[10,1],[20,9],[30,0]];
  assert.throws(()=>operatingPoint({...f,curve},2,fanPressure),RangeError);
});

test('Panel/filter, screen and radiator losses apply once; push/pull doubles head only',()=>{
  const f=branch({loss:20,screen:1.4,core:{linear:2,quadratic:3}});
  // At 1 m/s the total drop is 2 + 3 + 0.598 × (1.7 + 0.9 + 1.4) Pa.
  const {a,b}=resistanceSI(f);close(a,200);close(b,53920);
  close(operatingPoint(f,0,()=>7.392),.01);
  close(operatingPoint({...f,paired:true},0,()=>3.696),.01);
});

test('Series adds head, parallel adds flow at equal pressure, leakage sets enclosure pressure',()=>{
  const single=operatingPoint(branch(),0,fixedHead);
  close(operatingPoint(branch({paired:true}),0,fixedHead),Math.SQRT2*single);
  const balanced=network(ports('a','b','c','d'),{a:branch(),b:branch(),c:branch({dir:-1}),d:branch({dir:-1})},0,fixedHead);
  close(balanced.P.main,0);close(balanced.input*cfm,2*single);close(balanced.output*cfm,2*single);
  const sealed=network(ports('a'),{a:branch()},0,fixedHead);
  close(sealed.P.main,4);close(sealed.fresh,0);
  const leaky=network(ports('a'),{a:branch()},.01,fixedHead);
  close(leaky.fresh,.01*Math.sqrt(leaky.P.main));assert.ok(leaky.P.main>0&&leaky.P.main<4);
});

test('Plot shows the selected PWM operating point in both languages and keeps the profile intact',()=>{
  const s=initial();s.fans.rear.pwm=true;
  const before=structuredClone(s),en=fanPlot(s,'rear',true),tr=fanPlot(s,'rear');
  assert.deepEqual(s,before);
  assert.match(en,/<svg[^>]*viewBox=[^>]*role="img"/);
  assert.match(en,/975 RPM/);assert.match(en,/Operating point.*25\.12 CFM.*3\.23 Pa/);
  assert.match(tr,/Çalışma noktası.*25,12 CFM.*3,23 Pa/);
  assert.match(en,/Estimated/);assert.match(en,/stroke-dasharray=/);
  assert.match(en,/Effective system/);assert.match(tr,/Etkin sistem/);
  // Both series include the computed point, even when it falls between samples.
  const [,x,y]=en.match(/<circle cx="([\d.]+)" cy="([\d.]+)"/);
  const series=[...en.matchAll(/<polyline[^>]*points="([^"]+)"/g)];
  assert.equal(series.length,2);
  for(const [,points] of series)assert.ok(points.split(' ').includes(`${x},${y}`));
});

test('Radiator push/pull uses both fans at the same branch flow and one core',()=>{
  const s=initial();s.cooler='asus_rog_ryujin_360';fit(s);
  const single=solve(s).fans.top_rear;
  s.design.pushPull=true;
  const pair=solve(s).fans.top_rear;
  assert.ok(pair.paired&&pair.core&&pair.q>single.q);
  assert.deepEqual(resistanceSI(pair),resistanceSI(single));
  close(systemHeadSI(resistanceSI(pair),pair.dp,pair.signedFlow),2*fanPressure(pair,pair.q),1e-6);
  assert.match(fanPlot(s,'top_rear',true),/Push\/pull/);
});

test('Reverse and stopped fans plot signed flows with the same pressure law as the network',()=>{
  const s=initial();
  for(const fan of Object.values(s.fans))if(fan.dir)fan.dir=1;
  Object.assign(s.fans.rear,{rpm:400,curve:[[0,.1],[1,0]]});
  const f=solve(s).fans.rear,reverse=fanPlot(s,'rear',true);
  assert.ok(f.reverseFlow);
  close(systemHeadSI(resistanceSI(f),f.dp,f.signedFlow),fanHeadSI(f,f.signedFlow,fanPressure));
  assert.match(reverse,/-19\.91 CFM/);assert.match(reverse,/Reverse flow/);
  assert.match(reverse,/Two endpoints/);assert.match(reverse,/stroke-dasharray=/);
  const stopped=initial();stopped.fans.rear.control={stop:90,source:'cpuT'};
  const html=fanPlot(stopped,'rear',true);
  assert.match(html,/0 RPM/);assert.match(html,/Passive/);assert.match(html,/8\.56 CFM.*0\.00 Pa/);
  assert.doesNotMatch(html,/NaN|Infinity/);
});

test('User table is identified, and invalid slots, names and speeds cannot inject markup',()=>{
  const s=initial(),unsafe='<img src=x onerror=alert(1)>';
  s.fans.rear.curve=[[0,20],[10,13],[60,0]];
  const model=db.fan[s.fans.rear.model],name=model.name;
  try{
    model.name=unsafe;
    const html=fanPlot(s,'rear',true);
    assert.match(html,/User table/);assert.doesNotMatch(html,/<img|https?:|NaN|Infinity/);
  }finally{model.name=name}
  for(const key of [unsafe,'__proto__','top_front'])assert.doesNotMatch(fanPlot(s,key),/<svg|<img/);
  for(const rpm of [unsafe,model.max_rpm+1,399,-10,NaN]){
    s.fans.rear.rpm=rpm;assert.doesNotMatch(fanPlot(s,'rear'),/<svg|<img|NaN/);
  }
});
