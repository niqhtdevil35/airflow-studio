import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {case8Input} from './case-input.js';
import {copy} from './engine.js';
import demo from '../../Airflow_Studio_6_Profiller/o11d.json' with {type:'json'};
const out=resolve(process.argv[2]??fileURLToPath(new URL('../../evidence/cfd8/',import.meta.url)));mkdirSync(out,{recursive:true});
for(const offset of [0,20]){
  const s=copy(demo.studio);s.mounts={...s.mounts,rear:[offset,0,0]};s.fans.rear.mountMode='bracket';
  const data=case8Input(s);
  writeFileSync(resolve(out,`rear${offset}.json`),JSON.stringify(data,null,2));
  console.log(data.fans[0].center,data.fans[0].headPa,data.warnings);
}
