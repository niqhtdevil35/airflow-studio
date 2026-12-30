import {readFileSync} from 'node:fs';
import {db,validate,solve} from './engine.js';
import {layout} from './design.js';
import {assess} from './compatibility.js';
import {mountAllowed,gpuKits} from './gpu-mount.js';

const [command,file]=process.argv.slice(2);
const base=validate(JSON.parse(readFileSync(file,'utf8')).studio);
const rows=[];
function add(label,kit,angle=0,depth=0,height=0){
  const x=structuredClone(base);
  if(kit!==undefined){
    x.design.vertical=!!kit;
    if(kit){
      if(kit!=='experimental')Object.assign(x.design,{gx:0,gy:0,gz:0});
      x.design.gpuMount={kit,angle,height,depth};
    }else delete x.design.gpuMount;
  }
  const {gpuMount:m,frontCard}=layout(validate(x)),report=assess(x);
  const solved=report.status==='FAIL'||m?.blocked?null:solve(x);
  rows.push({label,pose:m?x.design.gpuMount:frontCard?'front':x.design.vertical?'legacy':'horizontal',
    status:report.status,mechanicalFailure:!!m?.blocked||report.status==='FAIL',cfdBlocked:report.cfdBlocked,
    measurements:m?.measurements??null,fanCenters:m?.fanCenters,diagnostics:report.findings,
    estimate:solved?{exhaustCFM:solved.output,pressurePa:solved.p,heatW:solved.energy.heat,
      localSupplyCFM:solved.energy.localGPU,sampling:m?'fan apertures':'card envelope'}:null});
}
if(command==='check-gpu-mount'){
  add('current');
  for(const [id,k] of Object.entries(gpuKits))if(mountAllowed(base,id)){
    for(const height of k.heights??[0])for(const depth of new Set(id==='experimental'?[0]:k.depthRange))add(id,id,0,depth,height);
  }
}else if(mountAllowed(base,'experimental')){
  add('A',null);add('B','experimental');add('C','experimental',0,24);add('D','experimental',10,24);
}else add('fixed');
console.log(JSON.stringify({case:db.case[base.case].name,gpu:db.gpu[base.gpu].name,roomC:base.room,
  filter:base.filter,load:base.load,rpm:Object.fromEntries(Object.entries(base.fans).map(([k,f])=>[k,f.rpm])),
  model:'Portable network estimate; local supply uses different sampling. No resolved bracket CFD or calibrated GPU temperature delta',rows},null,2));
