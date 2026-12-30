import {cfm,copy,db,solve,validate} from './engine.js';
import {layout} from './design.js';
import {spec,thermal} from './engineering.js';
import {wiring,hoses} from './twin-settings.js';
import {CatmullRomCurve3,TubeGeometry,Vector3} from 'three';
import {assess} from './compatibility.js';

// All loop pressures in kPa, flows in L/min. Block losses are quadratic.
export function water(t,r){
  if(!t.speed)return null;
  const speed=t.speed/100, D=t.bore/1000, rho=997+.9*t.glycol, mu=.00089*Math.exp(.033*t.glycol);
  const split=t.parallel?Math.sqrt(t.gpuK)/(Math.sqrt(t.cpuK)+Math.sqrt(t.gpuK)):1;
  const block=t.parallel?t.cpuK*split**2:t.cpuK+t.gpuK;
  const radiator=.45*(t.rad1+t.rad2)/360/(1-t.clog/100)**2;
  function losses(q){
    const u=q/60000/(Math.PI*D*D/4),re=Math.max(1,rho*u*D/mu);
    const mix=Math.min(1,Math.max(0,(re-2300)/1700));
    const f=(1-mix)*64/re+mix*.3164/re**.25;
    return [(f*t.length/D+.9*t.elbows)*rho*u*u/2000,block*q*q,radiator*q*q];
  }
  const head=q=>t.head*(speed*speed-(q/t.free)**2);
  let a=0,b=t.free*speed;
  for(let i=0;i<45;i++){const q=(a+b)/2;if(head(q)>losses(q).reduce((x,y)=>x+y))a=q;else b=q;}
  const q=(a+b)/2,cpuQ=q*split,gpuQ=t.parallel?q-cpuQ:q;
  const C=q*rho*(4180-16*t.glycol)/60000;
  const UA=34*(t.rad1+t.rad2)/360*(1-.006*t.clog)*(Math.max(5,r.input,r.output)/120)**.65;
  const heat=r.w+r.g,hot=r.inlet+heat/(C*(-Math.expm1(-UA/C))),cold=hot-heat/C;
  const gpuOut=cold+r.g*q/(gpuQ*C),cpuOut=(t.parallel?cold:gpuOut)+r.w*q/(cpuQ*C);
  const afterRad1=r.inlet+(hot-r.inlet)*Math.exp(-UA*t.rad1/((t.rad1+t.rad2)*C));
  return {q,cpuQ,gpuQ,hot,cold,cpuOut,gpuOut,afterRad1,C,drop:head(q),losses:losses(q),residence:60*(t.tank/1000+Math.PI*D*D*t.length*250)/q};
}

export function components(s,r){
  const cpu=spec(s,'cooler'),gpu=spec(s,'gpu'),res=thermal(cpu,'cooler',db.cooler[s.cooler]);
  const vram=.12*r.g,vrm=.08*r.g,die=r.g-vram-vrm;
  const plate=r.gpuT-die*(gpu.paste/(gpu.kPaste*gpu.contact)+.018);
  const ihs=r.cpuT-r.w*.038,base=ihs-r.w*(res.contact+.015*Math.sqrt(250/s.twin.pressure));
  return {vram,vrm,die,plate,ihs,base,memory:plate+vram*.42,mosfet:plate+vrm*.69,
    back:r.gpuIn+.58*(plate-r.gpuIn),board:r.exhaust+s.twin.boardW*.57,
    psu:r.inlet+r.psuLoss*.46,hotspot:r.hotspot};
}

export function spectrum(s,r){
  const t=s.twin,rows=[];
  for(const [key,f] of Object.entries(r.fans)){
    const rpm=f.rpm,shaft=rpm/60,tone=shaft*spec(s,'fan',f.model).blades;
    const gain=hz=>1/Math.hypot(1-(hz/t.resonance)**2,2*t.damping*hz/t.resonance);
    const x=rpm?f.q*db.fan[f.model].max_rpm/rpm:0;
    let power=null;
    if(f.evidence?.lab){
      const pts=f.curve,q=Math.min(x,pts.at(-1)[0]),i=Math.max(1,pts.findIndex(v=>v[0]>=q));
      const [a,,p]=pts[i-1],[b,,z]=pts[i];power=(p+(z-p)*(q-a)/(b-a))*(f.paired?2:1);
    }
    rows.push({key,shaft,tone,gain:Math.max(gain(shaft),gain(tone),gain(2*tone)),power});
  }
  return {rows,level:r.noise?Math.max(0,r.noise-20*Math.log10(t.distance)):0};
}

export function aging(s){
  const t=s.twin,design={...s.design},history=[];let collected=0,passed=0;
  for(let month=0;month<=t.months;month++){
    design.dirty=Math.min(100,s.design.dirty+100*collected/t.capacity);
    const r=solve({...s,design});
    history.push({month,collected,passed,q:r.input,cpu:r.cpuT,gpu:r.gpuT,dirty:design.dirty});
    const grams=t.dust*cfm*3600*t.hours*30/1e6;
    for(const [key,f] of Object.entries(r.fans))if(f.dir===1&&f.external&&key!=='aux'){
      const captured=design[key.startsWith('bank_')?'side':key.split('_')[0]]/100;
      collected+=grams*f.q*captured;passed+=grams*f.q*(1-captured);
    }
    passed+=grams*Math.max(0,r.output-r.input);
  }
  return history;
}

const cableCurve=route=>new CatmullRomCurve3(route.map(p=>new Vector3(...p)));

function mountedMargin({D,H,gpuMount:m}){
  // Match cad.wireContacts' tube surfaces, but retain positive clearance too.
  const glassZ=m.measurements.glassZ??Infinity;
  return Math.min(...m.leads.map(route=>{
    const tube=new TubeGeometry(cableCurve(route),32,m.wireRadius,7);
    try{
      tube.computeBoundingBox();
      const {min,max}=tube.boundingBox;
      return Math.min(min.x,min.y,min.z,D-max.x,H-max.y,glassZ-max.z);
    }finally{tube.dispose()}
  }));
}

export function cables(s){
  const g=layout(s),t=s.twin,cool=db.cooler[s.cooler],widths=[g.D,g.H,g.W];
  function inspect(route,name,diameter,available,clearance){
    const curve=cableCurve(route);
    const points=curve.getSpacedPoints(128);
    const margin=clearance??Math.min(...points.flatMap(p=>p.toArray().map((x,j)=>Math.min(x,widths[j]-x)-diameter/2)));
    let bend=Infinity;
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1];
      const twiceArea=b.clone().sub(a).cross(c.clone().sub(a)).length();
      if(twiceArea>1e-8)bend=Math.min(bend,a.distanceTo(b)*b.distanceTo(c)*c.distanceTo(a)/(2*twiceArea));
    }
    return {name,diameter,length:curve.getLength(),bend:Number.isFinite(bend)?bend:null,margin,available};
  }
  return [...wiring(g,t).flatMap((p,i)=>{
      if(!p.length)return [];
      // The six leads are translations of one run: same length and bend, different margins.
      if(i===0&&g.gpuMount)return [inspect(p,'GPU',2*g.gpuMount.wireRadius,undefined,mountedMargin(g))];
      return [inspect(p,['GPU','24 pin','CPU'][i],t.diameter)];
    }),
    ...hoses(s,g).map((p,i)=>inspect(p,'AIO '+(i+1),spec(s,'cooler').outer,cool.hosePair?.[i]??cool.hose))];
}

// Two distinct experimental runs: estimates are fitted only to the first.
export function calibrate(s,text){
  const [header,...lines]=text.trim().split(/\r?\n/);
  if(header.trim()!=='run,room,cpuW,gpuW,cpuC,gpuC'||lines.length>5000)throw Error('CSV başlığı veya satır sayısı geçersiz.');
  const runs=new Map();
  for(const line of lines){
    const [id,...raw]=line.split(',').map(v=>v.trim());const [room,cpuW,gpuW,cpuC,gpuC]=raw.map(Number);
    if(!id||raw.length!==5||raw.some(x=>!x||!Number.isFinite(+x))||Math.min(cpuC,gpuC)<room||Math.max(cpuC,gpuC)>150)throw Error('Ölçüm veya çalışma kimliği eksik ya da geçersiz.');
    const profile=validate({...s,room,cpuW,gpuW,load:4,calibration:[0,0]});
    const r=solve(profile);
    if(r.limited||r.unstable)throw Error('Ölçüm gücü sabit tutulamıyor. Isıl sınırı ve fan kontrolünü inceleyin.');
    if(!runs.has(id))runs.set(id,[]);
    runs.get(id).push({profile,r,observed:[cpuC,gpuC]});
  }
  if(runs.size!==2)throw Error('Önce kalibrasyon, ardından farklı kimlikli kontrol deneyi gerekiyor.');
  const [train,test]=runs.values();
  if(Math.min(train.length,test.length)<2)throw Error('Her deneyde en az iki örnek gerekli.');
  const offsets=['w','g'].map((key,j)=>{
    const sum=train.reduce((a,b)=>a+b.r[key]**2,0);
    if(!sum)throw Error('Kalibrasyon için iki bileşen de yük altında olmalı.');
    return train.reduce((a,b)=>a+b.r[key]*(b.observed[j]-b.r[j?'gpuT':'cpuT']),0)/sum;
  });
  validate({...s,calibration:offsets});
  const results=test.map(({profile,r,observed})=>{
    const v=solve({...profile,calibration:offsets});
    if(v.limited||v.unstable)throw Error('Düzeltme sonrası ısıl sınır veya kararsız kontrol.');
    return [r.cpuT-observed[0],r.gpuT-observed[1],v.cpuT-observed[0],v.gpuT-observed[1]];
  });
  const rmse=results[0].map((_,j)=>Math.sqrt(results.reduce((a,b)=>a+b[j]**2,0)/results.length));
  const mae=results[0].map((_,j)=>results.reduce((a,b)=>a+Math.abs(b[j]),0)/results.length);
  return {offsets,rmse,mae,train:train.length,test:test.length};
}

export function candidates(s){
  const choices=[null,...Object.keys(s.fans).filter(k=>!s.fans[k].locked&&!s.fans[k].dir&&!s.fans[k].rad&&k!=='aux')];
  const list=[];
  for(const slot of choices)for(const scale of [.65,.8,.9,1,1.1])for(const flip of [null,...Object.keys(s.fans).filter(k=>!s.fans[k].locked&&s.fans[k].dir&&!s.fans[k].rad&&!s.fans[k].control&&k!=='aux')]){
    const next={...s,fans:copy(s.fans)};
    if(slot)next.fans[slot].dir=/^(rear|top)/.test(slot)?-1:1;
    if(flip)next.fans[flip].dir*=-1;
    for(const f of Object.values(next.fans))if(f.dir&&!f.control&&!f.locked)f.rpm=Math.min(db.fan[f.model].max_rpm,Math.max(400,Math.round(f.rpm*scale)));
    if(assess(next).issues.length)continue;
    const r=solve(next);if(r.unstable||r.limited||!r.input||!r.output||Object.values(r.fans).some(f=>f.reverseFlow))continue;
    const energy=Object.values(r.fans).reduce((a,f)=>a+(f.paired?2:1)*(f.rpm/db.fan[f.model].max_rpm)**3,0);
    list.push({slot,flip,scale,next,r,energy});
  }
  return list;
}
