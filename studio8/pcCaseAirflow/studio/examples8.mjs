import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validate,copy,solve} from './engine.js';
import {apnx,selectPart} from './compatibility.js';
const root=fileURLToPath(new URL('../../',import.meta.url)),from=join(root,'Airflow_Studio_6_Profiller'),dest=join(root,'out/8.0-rc/Profiller');
mkdirSync(dest,{recursive:true});
function save(name,studio,parts=[]){
  const next=validate(copy(studio));
  if(!Number.isFinite(solve(next).gpuT))throw Error(name);
  writeFileSync(join(dest,name),JSON.stringify({version:8,studio:next,parts},null,2));
}
for(const name of readdirSync(from).filter(n=>n.endsWith('.json'))){
  const {studio,parts}=JSON.parse(readFileSync(join(from,name),'utf8'));save(name,studio,parts);
}
save('apnx.json',apnx());save('apnx160.json',selectPart(apnx(),'fan','standard_160','bottom_rear'));
