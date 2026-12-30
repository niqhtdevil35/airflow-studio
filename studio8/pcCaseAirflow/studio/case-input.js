import {solve,db,validate,copy,fanPressure,cfm,slots} from './engine.js';
import {fanHeadSI,resistanceSI} from './network.js';
import {dot,offsetIssue} from './mount.js';
import {layout} from './design.js';
import {assess,mechanicalError} from './compatibility.js';
import {wiring} from './twin-settings.js';
import {finPack,impeller,spec} from './engineering.js';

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
  const s=validatedForCfd(structuredClone(profile)),mechanical=assess(s);
  if(offsetIssue(s)||s.design.gpuMount)throw mechanicalError(mechanical);
  if(s.case==='open'||s.twin?.wires||s.design.aux)throw Error('V8 deneyinde kapalı kasa, kablosuz kutu ve panel fanları gerekli.');
  const geo=layout(s),base=copy(s);
  // An explicit rear bracket is a disk even at zero travel. Seating tolerance
  // belongs to the reference port, never to the disk's signed 0–30 mm range.
  const disk=geo.occupied.find(a=>s.case==='v4_hulctk_cbihy'&&a.key==='rear'&&a.surface.mode==='bracket');
  for(const a of geo.occupied){
    const offset=s.mounts?.[a.key]??[0,0,0],shift=dot(offset,a.normal);
    if(a===disk){
      if(shift<0||shift>30)throw RangeError('O11D arka özel braket diski yalnız +X yönünde 0–30 mm kaydırılabilir.');
      base.mounts??={};
      base.mounts.rear=offset.map((v,i)=>v-shift*a.normal[i]);
      base.fans.rear.mountMode='rail';
    }else if(Math.abs(shift)>.01){
      throw mechanicalError(mechanical,'Normal kayma yalnız O11D arka özel braket deneyinde (0–30 mm) desteklenir.');
    }
  }
  const r=solve(s);
  const fans=geo.occupied.map(a=>{
    const f=r.fans[a.key],dir=s.fans[a.key].dir;
    const max=(f.curve?.at(-1)[0]??f.rotor.q)*f.rpm/db.fan[f.model].max_rpm;
    const head=q=>fanPressure(f,q)*(f.paired?2:1);
    return {key:a.key,center:a.fanCenter,normal:a.normal,direction:dir,thickness:a.thickness,
      radius:f.rotor.tip,area:f.rotor.area,hub:f.rotor.hub,chambers:a.surface.chambers,mode:a===disk?'disk':'boundary',
      rpm:f.rpm,curve:Array.from({length:25},(_,j)=>[max*j/24*cfm,head(max*j/24)]),source:f.evidence?.source??(f.curve?'custom':'estimate'),
      headPa:fanHeadSI(f,f.signedFlow,fanPressure),flow:dir*f.signedFlow,radiator:f.rad?{center:a.radCenter,depth:a.radDepth,pair:a.pairCenter,core:f.core}:null,resistance:resistanceSI(f)};
  });
  const compatible=s.case==='v4_hulctk_cbihy'&&fans[0]?.key==='rear'&&fans.every(f=>f.rpm&&f.chambers.join('/')==='ambient/main'&&f.normal.some(v=>Math.abs(v)===1));
  const warnings=[...mechanical.issues];
  let box=null;
  if(compatible){
    try{box=boxInput(base,fans)}catch(error){
      if(error.code!=='CFD_BOX_MISSING_PORT')throw error;
      warnings.push(error.message);
    }
  }
  return {schema:8,units:{length:'mm',area:'m²',flow:'m³/s',pressure:'Pa',resistance:'Pa/(m³/s), Pa/(m³/s)²'},name:db.case[s.case].name,
    mm:[geo.D,geo.H,geo.W],fans,box,solver:box?'O11D rear disk · fixed reference ports':'geometry only',experimental:!!disk||mechanical.cfdBlocked,
    mechanical,warnings};
}

export function caseInput(profile){
  return boxInput(profile);
}

function boxInput(profile,referenceFans){
  const s=validatedForCfd(structuredClone(profile)),mechanical=assess(s);
  if(offsetIssue(s)||s.design.gpuMount)throw mechanicalError(mechanical);
  const g=layout(s);
  if(s.case==='open'||s.design.aux)throw Error('Kasa SST deneyi kapalı bir kasa ve panel fanları gerektirir.');
  if(g.collisions.length)throw mechanicalError(mechanical,'Kasa CFD girdisi için önce montaj çakışmalarını giderin: '+g.collisions.join(' · '));
  // Keep the projection diagnostic alongside clearance failures without
  // running the flow solver on a mechanically blocked configuration.
  const r=mechanical.cfdBlocked?null:solve(s,true);
  const ports=g.occupied.map(a=>{
    const f=r?.fans[a.key],model=s.fans[a.key].model;
    // Schema 6 uses the exterior box faces (case6.PANELS), not slot names.
    const panel=a.panel==='floor'?'bottom':a.horizontal||a.panel==='bank'?(a.normal[2]>0?'side':'window'):a.panel;
    const radius=(f?.rotor??impeller(db.fan[model],spec(s,'fan',model))).tip;
    return {key:a.key,panel,center:a.fanCenter,radius};
  }).filter(a=>!r||r.fans[a.key].q);
  // Distinct chambers can project onto one boundary in the external box model.
  for(const [i,a] of ports.entries()){
    if(a.panel!=='side'&&a.panel!=='bottom')continue;
    const axis=a.panel==='side'?1:2;
    const other=ports.slice(i+1).find(b=>b.panel===a.panel&&
      Math.hypot(a.center[0]-b.center[0],a.center[axis]-b.center[axis])<a.radius+b.radius);
    if(other){
      const panel=a.panel==='side'?'Yan':'Alt';
      const message=`${panel} panel: ${slots[a.key]} ve ${slots[other.key]} fanlarının kutu CFD izdüşümleri kesişiyor. Kutu modeli iki portu aynı yüzeyde ayıramıyor.`;
      if(mechanical.cfdBlocked)throw mechanicalError(mechanical,mechanical.issues.join(' · ')+' · '+message);
      throw Object.assign(Error(message+' Fanları yerinde bırakarak 3B akışı kullanın.'),{
        code:'CFD_BOX_PROJECTION_OVERLAP',panel:a.panel,fans:[a.key,other.key],
      });
    }
  }
  if(mechanical.cfdBlocked)throw mechanicalError(mechanical);
  // The legacy solver clips reverse flow to zero. A missing port would also
  // shift subsequent fan indices, potentially making fan0 the wrong opening.
  const active=referenceFans??g.occupied.filter(({key})=>r.fans[key].rpm>0);
  const missing=active.filter(({key})=>!ports.some(p=>p.key===key)).map(a=>a.key);
  if(missing.length){
    const message=`Kutu CFD modeli şu çalışan panel fanları için port oluşturamıyor: ${missing.map(key=>slots[key]).join(', ')}. Kutu dışa aktarılamaz.`;
    throw Object.assign(Error(message),{code:'CFD_BOX_MISSING_PORT',fans:missing});
  }
  if(!ports.length)throw Error('Çalışan panel fanı gerekli.');
  if(s.twin?.wires)throw Error('SST kutu modeli için kablo demetlerini kapatın. Kablolar tarayıcıdaki 3B akışta kullanılabilir.');
  const fans=ports.map(({key,...port})=>{
    const f=r.fans[key];
    return {...port,hub:f.rotor.hub,flow:f.dir*f.q*.00047194745,rad:f.rad};
  });
  return {schema:6,name:db.case[s.case].name,mm:[g.D,g.H,g.W],room:r.ambientIn,glass:s.design.glass,
    finArea:{gpu:finPack(spec(s,'gpu'),'gpu',db.gpu[s.gpu]).effective,cpu:r.loop?0:finPack(spec(s,'cooler'),'cooler',db.cooler[s.cooler]).effective},
    fans,blocks:{gpu:g.gpu,cpu:g.cpu,psu:g.supply||g.psu,board:g.board},wires:wiring(g,s.twin),diameter:s.twin?.diameter||0,
    watts:{gpu:r.g,cpu:r.w,board:s.twin?.boardW||0,psu:r.psuLoss}};
}
