import {readFileSync} from 'node:fs';
import {validate} from './engine.js';
import {simulate,trace,dustTest,sampleInlets} from './volume.js';
// Frozen legacy seeding, run on exactly the same field and integrator as production.
function baseline(g,s){
  const fans=g.fans.filter(a=>s.fans[a.key].dir===1);
  let seed=77,valid=0,long=0,starts=0;
  for(let i=0;i<95;i++){
    const f=fans[i%fans.length];
    const p=f.p.map((v,k)=>v/g.cell[k]+((seed=seed*16807%2147483647)/2147483647-.5)*(f.normal[k]?0:4));
    if(p.every((v,k)=>v>=0&&v<g.dims[k])&&g.tags[g.at(p)]===6+g.fans.indexOf(f))starts++;
    const {path}=trace(g,p,0,320);
    if(path.length>=3){
      valid++;
      if(path.some(q=>Math.hypot(...q.map((v,j)=>(v-p[j])*g.cell[j]))>=30))long++;
    }
  }
  return {starts,valid,long};
}
console.log('id,res,oldStarts,oldValid,oldLong,starts,valid,long,crossings,dustError_mg');
for(const id of ['o11d','sup01','mini2','vm'])for(const res of [32,48,64]){
  const s=validate(JSON.parse(readFileSync(`../../Airflow_Studio_6_Profiller/${id}.json`)).studio);
  const g=await simulate(s,res,()=>{},undefined,true),base=baseline(g,s);
  const {starts,valid,long,crossings}=sampleInlets(g,s,{audit:true,seed:77,count:95,steps:320});
  const {mass,total}=dustTest(g,s),err=Math.abs(total-mass.reduce((a,b)=>a+b));
  console.log([id,res,...Object.values(base),starts,valid,long,crossings,err].join(','));
  if(starts!==95||!long||crossings||!(err<1e-8))process.exitCode=1;
}
