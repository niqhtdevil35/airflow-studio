import {solve,db,validate} from './engine.js';
import {layout} from './design.js';
import {wiring} from './twin-settings.js';
import {finPack,spec} from './engineering.js';

// The archive is generated in Node. Chrome can differ slightly in the last digits.
export function sameCaseInput(a,b){
  if(typeof b==='number')return Number.isFinite(a)&&Math.abs(a-b)<=1e-12*Math.max(1,Math.abs(b));
  if(!b||typeof b!=='object')return a===b;
  if(!a||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&sameCaseInput(a[k],b[k]));
}

export function caseInput(s){
  const g=layout(validate(s)),r=solve(s);
  if(s.case==='open'||s.design.aux)throw Error('Kasa SST deneyi kapalı bir kasa ve panel fanları gerektirir.');
  if(g.collisions.length)throw Error('Kasa CFD girdisi için önce montaj çakışmalarını giderin: '+g.collisions.join(' · '));
  const fans=g.occupied.map(a=>{
    const f=r.fans[a.key];
    return {panel:a.horizontal?'window':a.panel==='bank'?'side':a.panel,center:a.fanCenter,radius:f.rotor.tip,hub:f.rotor.hub,flow:f.dir*f.q*.00047194745,rad:f.rad};
  }).filter(f=>f.flow);
  if(!fans.length)throw Error('Çalışan panel fanı gerekli.');
  // Both chambers project onto one boundary in the external box model.
  for(const [i,a] of fans.entries())if(a.panel==='side'&&fans.slice(i+1).some(b=>b.panel==='side'&&
    Math.hypot(a.center[0]-b.center[0],a.center[1]-b.center[1])<a.radius+b.radius))
    throw Error('Kutu CFD modelinde yan fan izdüşümleri kesişiyor. Aynı alana denk gelen fanlardan birini kapatın.');
  if(s.twin?.wires)throw Error('SST kutu modeli için kablo demetlerini kapatın. Kablolar tarayıcıdaki 3B akışta kullanılabilir.');
  return {schema:6,name:db.case[s.case].name,mm:[g.D,g.H,g.W],room:r.ambientIn,glass:s.design.glass,
    finArea:{gpu:finPack(spec(s,'gpu'),'gpu',db.gpu[s.gpu]).effective,cpu:r.loop?0:finPack(spec(s,'cooler'),'cooler',db.cooler[s.cooler]).effective},
    fans,blocks:{gpu:g.gpu,cpu:g.cpu,psu:g.supply||g.psu,board:g.board},wires:wiring(g,s.twin),diameter:s.twin?.diameter||0,
    watts:{gpu:r.g,cpu:r.w,board:s.twin?.boardW||0,psu:r.psuLoss}};
}
