import db from './catalog.json' with {type:'json'};
import {impeller,spec} from './engineering.js';
import {lowerMounts} from './hardware.js';

export const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const cross=(a,b)=>a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3]);
const xyz=[[1,0,0],[0,1,0],[0,0,1]];
// Physical fit checks also use legacy compatibility codes. Electrical ratings
// and operating settings (e.g. pump speed) do not change the installed geometry.
const fitFailures=new Set([
  'COMPATIBILITY','BOTTOM_FILTER','BRACKET_REQUIRED','CABLE_PATH_INTERFERENCE',
  'CLEARANCE_DEFICIT','BOARD_FIT','PSU_FORMAT','PSU_LENGTH','RAM_SLOT_COUNT',
]);
export function finding(code,description,actual=null,allowed=null,unit=null,status='FAIL'){
  const blocksCfd=code.startsWith('MOUNT_')||code.startsWith('RADIATOR_')||fitFailures.has(code);
  return {code,level:'ERROR',actual,allowed,unit,description,blocksCfd,status};
}
export function offsetIssue({mounts,fans}){
  if(mounts===undefined)return;
  const invalid=(slot,actual=null)=>finding('MOUNT_INVALID_OFFSET',
    `${slot}: Montaj koordinatı geçersiz (sonlu üçlü, her eksende ±200 mm gerekli).`,actual,200,'mm');
  if(!mounts||typeof mounts!=='object'||Array.isArray(mounts))return invalid('Montaj');
  for(const [slot,v] of Object.entries(mounts)){
    if(!Object.hasOwn(fans,slot)||!Array.isArray(v)||v.length!==3)return invalid(slot);
    // Array.every skips holes in sparse vectors.
    for(const x of v){
      if(!Number.isFinite(x))return invalid(slot);
      if(Math.abs(x)>200)return invalid(slot,Math.abs(x));
    }
  }
}
export function radiatorIssue(s){
  const offsets=Object.keys(s.fans).filter(k=>s.fans[k].rad).map(k=>s.mounts?.[k]??[0,0,0]);
  if(offsets.length<2)return;
  const spread=Math.max(...[0,1,2].map(i=>{
    const values=offsets.map(v=>v[i]);
    return Math.max(...values)-Math.min(...values);
  }));
  if(spread>0)return finding('RADIATOR_ALIGNMENT','Radyatör fanlarının konum farkları aynı olmalı.',spread,0,'mm');
}

// Maximum violation of the independent seating, pitch and slot constraints.
export function railDeviation(a,offset){
  const {rails,bolt,u,v,n}=a.surface;
  const distance=x=>{
    let best=Infinity;
    for(let i=0;i<rails.length;i+=2)best=Math.min(best,Math.max(0,rails[i]-x,x-rails[i+1]));
    return best;
  };
  const center=dot(a.p,u);
  return Math.max(Math.abs(dot(offset,n)),Math.abs(dot(offset,v)),Math.abs(bolt-(a.diameter===140?125:105)),
    distance(center-bolt/2),distance(center+bolt/2));
}
export const rails120={
  rear:[252.5,293,358,398.5],
  side:[51.466,131.466,146.466,226.466,241.466,321.466,336.466,416.466],
  top:[23.85,126.624,134.124,186.924,194.424,260.824,268.324,321.124,328.624,435.399],
  bottom:[24.008,130.783,138.283,191.083,198.583,264.983,272.483,325.283,332.783,435.557],
};
// These factory intakes have a single supported diameter even without a STEP twin.
// The quick 207 preset shares its catalogue record through the lower-mount alias.
export function fixedFront(s){
  const c=db.case[s.case];
  if(s.case==='lian_li_lancool_207')return lowerMounts(s);
  if(['l207','d207','inf217'].includes(c.assembly))return c.limits;
}
export function mount(s,a){
  const {panel,key,normal:n,diameter,thickness,extra}=a,c=db.case[s.case],f=s.fans[key];
  const model=db.fan[f.model],blade=spec(s,'fan',f.model),rotor=impeller(model,blade);
  const u=a.horizontal||Math.abs(n[1])>.98&&panel!=='aux'?xyz[0]:panel==='aux'?[-n[1],n[0],0]:xyz[1],v=cross(n,u);
  const base=a.p.map((x,i)=>x-(s.mounts?.[key]?.[i]??0));
  const t=panel==='bottom'||panel==='floor'?lowerMounts(s):
    (panel==='front'?fixedFront(s):null)??c.mountTable??c.limits??c;
  const shroud=panel==='bottom'&&!!(t?.shroud120||t?.shroud140),row=shroud?'shroud':panel==='floor'?'bottom':panel;
  const rails=c.step&&!c.assembly&&(panel!=='side'||diameter===120)?rails120[panel]:null;
  const chambers=panel==='aux'?['main','main']:shroud?['psu','main']:panel==='floor'?['ambient','psu']:
    panel==='bank'||panel==='upper'||a.panel==='side'&&c.assembly==='sup01'?['ambient','back']:['ambient','main'];
  const dimensions=[diameter,Math.max(a.frameWidth,f.rad?db.cooler[s.cooler].radWidth??diameter:0),thickness+extra];
  if(f.turn%180&&!f.rad)[dimensions[0],dimensions[1]]=[dimensions[1],dimensions[0]];
  const axes=[u,v,n];
  return {...a,axes,dimensions,size:xyz.map((_,j)=>axes.reduce((r,d,i)=>r+Math.abs(d[j])*dimensions[i],0)),
    surface:{id:s.case+':'+row,base,origin:base.map((x,i)=>x-n[i]*thickness/2),u,v,n,chambers,
      diameters:[120,140,160,170].filter(d=>t?.[row+d]>0),maxThickness:c.assembly==='inf217'&&panel==='top'?85:null,
      source:c.source??t?.source??null,geometry:c.step?'STEP · yaklaşık oturma düzlemi':'Tahmini merkez',
      confidence:rails?'CAD rayı':t?.[row+diameter]?'Kapasite · ray bilinmiyor':'Tahmini',rails:rails??null,bolt:blade.bolt,
      area:rotor.area,hub:rotor.hub,rotation:f.turn??0,mode:f.mountMode??'rail'}};
}
// Separating axes for two convex boxes. Return penetration along the shortest axis.
export function penetration(a,b){
  const delta=a.p.map((x,i)=>x-b.p[i]);
  if(delta.some((x,i)=>Math.abs(x)>=(a.size[i]+b.size[i])/2))return 0;
  const A=a.axes??xyz,B=b.axes??xyz;
  const radius=(part,axis)=> (part.axes??xyz).reduce((r,d,i)=>r+Math.abs(dot(d,axis))*(part.dimensions??part.size)[i]/2,0);
  let min=Infinity;
  for(const axis of [...A,...B,...A.flatMap(u=>B.map(v=>cross(u,v)))]){
    const len=Math.hypot(...axis);if(len<1e-7)continue;
    const distance=(radius(a,axis)+radius(b,axis)-Math.abs(dot(delta,axis)))/len;
    if(distance<=0)return 0;min=Math.min(min,distance);
  }
  return min;
}
export function moveGroup(s,key,offset,mode='rail'){
  const x=structuredClone(s);x.mounts??={};
  for(const [k,f] of Object.entries(x.fans))if(k===key||f.rad&&s.fans[key].rad){
    if(offset.some(Math.abs))x.mounts[k]=[...offset];else delete x.mounts[k];
    f.mountMode=mode;
  }
  if(!Object.keys(x.mounts).length)delete x.mounts;
  return x;
}
export function snap(row,offset){
  const {u,rails}=row[0].surface;
  if(!rails)return offset;
  let ranges=[[-200,200]];
  for(const {surface:m} of row)for(const sign of [-1,1]){
    const p=dot(m.base,u)+sign*m.bolt/2;
    ranges=ranges.flatMap(([a,b])=>m.rails.flatMap((x,j)=>j%2?[]:[[Math.max(a,x-p),Math.min(b,m.rails[j+1]-p)]])).filter(([a,b])=>a<=b);
  }
  if(!ranges.length)throw Error('Ortak vida aralığı yok.');
  const q=dot(offset,u),t=ranges.map(([a,b])=>Math.min(b,Math.max(a,q))).sort((a,b)=>Math.abs(q-a)-Math.abs(q-b))[0];
  return u.map(x=>x*t);
}
