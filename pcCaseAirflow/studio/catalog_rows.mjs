// Use the application's resolved entries, including non-enumerable catalogue IDs.
import {db} from './engine.js';
import {library,compact,versions} from './hardware.js';

const out={};
for(const [kind,ids] of Object.entries({...library,cpu:Object.keys(db.cpu)})){
  out[kind]=ids.map(id=>{
    const model=db[kind][id];
    const published=model.published?.flatMap(k=>k==='twinLimits'?Object.keys(model.twinLimits):[k]);
    return {...model,...model.twinLimits,published,id};
  });
}
process.stdout.write(JSON.stringify({out,compact,versions}));
