import {solve,db,validate,copy,fanPressure,cfm} from './engine.js';
import {resistanceSI} from './network.js';
import {dot,offsetIssue} from './mount.js';
import {layout} from './design.js';
import {assess,mechanicalError} from './compatibility.js';
import {wiring} from './twin-settings.js';
import {finPack,spec} from './engineering.js';

function validatedForCfd(profile){
  try{return validate(profile)}catch(error){
    if(error?.code==='RADIATOR_ALIGNMENT'||(profile?.fans&&offsetIssue(profile))){
      let report;
      try{report=assess(profile)}catch{throw error}
      if(report.cfdBlocked)throw mechanicalError(report);
    }
    throw error;
  }
}

// Solver callers get their own normalized snapshot: validate may migrate old slots.
export function flowProfile(profile){
  const s=validatedForCfd(structuredClone(profile));
  const report=assess(s);
  if(report.cfdBlocked)throw mechanicalError(report);
  return s;
}

// The archive is generated in Node. Chrome can differ slightly in the last digits.
export function sameCaseInput(a,b){
  if(typeof b==='number')return Number.isFinite(a)&&Math.abs(a-b)<=1e-12*Math.max(1,Math.abs(b));
  if(!b||typeof b!=='object')return a===b;
  if(!a||typeof a!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&sameCaseInput(a[k],b[k]));
}

export function case8Input(profile){
  const s=validatedForCfd(copy(profile)),geo=layout(s),base=copy(s),r=solve(s),mechanical=assess(s);
  if(s.case==='open'||s.twin?.wires||s.design.aux)throw Error('V8 deneyinde kapalı kasa, kablosuz kutu ve panel fanları gerekli.');
  const fans=geo.occupied.map(a=>{
    const f=r.fans[a.key],dir=s.fans[a.key].dir;
    const shift=dot(s.mounts?.[a.key]??[0,0,0],a.normal),internal=Math.abs(shift)>.01;
    if(internal){
      if(a.surface.mode!=='bracket'||a.key!=='rear'||s.case!=='v4_hulctk_cbihy'||shift<0||shift>30)throw Error('Normal kayma yalnız O11D arka özel braket deneyinde (0–30 mm) desteklenir.');
      base.mounts[a.key]=s.mounts[a.key].map((v,i)=>v-shift*a.normal[i]);
      base.fans[a.key].mountMode='rail';
    }
    const max=(f.curve?.at(-1)[0]??f.rotor.q)*f.rpm/db.fan[f.model].max_rpm;
    const head=q=>fanPressure(f,q)*(f.paired?2:1);
    return {key:a.key,center:a.fanCenter,normal:a.normal,direction:dir,thickness:a.thickness,
      radius:f.rotor.tip,area:f.rotor.area,hub:f.rotor.hub,chambers:a.surface.chambers,mode:internal?'disk':'boundary',
      rpm:f.rpm,curve:Array.from({length:25},(_,j)=>[max*j/24*cfm,head(max*j/24)]),source:f.evidence?.source??(f.curve?'custom':'estimate'),
      headPa:head(f.q),flow:f.dir*f.q*cfm,radiator:f.rad?{center:a.radCenter,depth:a.radDepth,pair:a.pairCenter,core:f.core}:null,resistance:resistanceSI(f)};
  });
  const compatible=s.case==='v4_hulctk_cbihy'&&fans[0]?.key==='rear'&&fans.every(f=>f.rpm&&f.chambers.join('/')==='ambient/main'&&f.normal.some(v=>Math.abs(v)===1));
  const box=compatible?caseInput(base):null;
  return {schema:8,units:{length:'mm',area:'m²',flow:'m³/s',pressure:'Pa',resistance:'Pa/(m³/s), Pa/(m³/s)²'},name:db.case[s.case].name,
    mm:[geo.D,geo.H,geo.W],fans,box,solver:box?'O11D rear disk · fixed reference ports':'geometry only',experimental:mechanical.cfdBlocked,
    mechanical,warnings:mechanical.issues};
}

export function caseInput(s){
  const g=layout(validatedForCfd(s)),mechanical=assess(s);
  if(s.case==='open'||s.design.aux)throw Error('Kasa SST deneyi kapalı bir kasa ve panel fanları gerektirir.');
  if(g.collisions.length)throw mechanicalError(mechanical,'Kasa CFD girdisi için önce montaj çakışmalarını giderin: '+g.collisions.join(' · '));
  const r=solve(s,true);
  const fans=g.occupied.map(a=>{
    const f=r.fans[a.key];
    // Schema 6 uses the exterior box faces (case6.PANELS), not slot names.
    const panel=a.panel==='floor'?'bottom':a.horizontal||a.panel==='bank'?(a.normal[2]>0?'side':'window'):a.panel;
    return {panel,center:a.fanCenter,radius:f.rotor.tip,hub:f.rotor.hub,flow:f.dir*f.q*.00047194745,rad:f.rad};
  }).filter(f=>f.flow);
  if(!fans.length)throw Error('Çalışan panel fanı gerekli.');
  // Distinct chambers can project onto one boundary in the external box model.
  for(const [i,a] of fans.entries()){
    if(a.panel!=='side'&&a.panel!=='bottom')continue;
    const axis=a.panel==='side'?1:2;
    if(fans.slice(i+1).some(b=>b.panel===a.panel&&
      Math.hypot(a.center[0]-b.center[0],a.center[axis]-b.center[axis])<a.radius+b.radius)){
      const message='Kutu CFD modelinde fan izdüşümleri kesişiyor. Aynı alana denk gelen fanlardan birini kapatın veya 3B akışı kullanın.';
      if(mechanical.cfdBlocked)throw mechanicalError(mechanical,mechanical.issues.join(' · ')+' · '+message);
      throw Error(message);
    }
  }
  if(mechanical.cfdBlocked)throw mechanicalError(mechanical);
  if(s.twin?.wires)throw Error('SST kutu modeli için kablo demetlerini kapatın. Kablolar tarayıcıdaki 3B akışta kullanılabilir.');
  return {schema:6,name:db.case[s.case].name,mm:[g.D,g.H,g.W],room:r.ambientIn,glass:s.design.glass,
    finArea:{gpu:finPack(spec(s,'gpu'),'gpu',db.gpu[s.gpu]).effective,cpu:r.loop?0:finPack(spec(s,'cooler'),'cooler',db.cooler[s.cooler]).effective},
    fans,blocks:{gpu:g.gpu,cpu:g.cpu,psu:g.supply||g.psu,board:g.board},wires:wiring(g,s.twin),diameter:s.twin?.diameter||0,
    watts:{gpu:r.g,cpu:r.w,board:s.twin?.boardW||0,psu:r.psuLoss}};
}
