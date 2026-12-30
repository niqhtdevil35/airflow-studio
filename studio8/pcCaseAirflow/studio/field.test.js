import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validate,solve} from './engine.js';
import {gridFor,simulate,sampleInlets} from './volume.js';
import * as volume from './volume.js';

const load=id=>validate(JSON.parse(readFileSync(new URL(`../../profiles/${id}.json`,import.meta.url))).studio);
test('paired field comparison excludes solids and mismatched grids and changes sign on swap',async()=>{
  const s=load('o11d');
  const a=await simulate(s,24,undefined,undefined,true);
  s.fans.rear.rpm=950;
  const b=await simulate(s,24,undefined,undefined,true);
  assert.notEqual(a,b);
  assert.equal(typeof volume.compareSlice,'function');
  for(const mismatch of [{mm:[1,2,3]},{dims:[1,2,3]},{iterations:1}])
    assert.throws(()=>volume.compareSlice(a,{...b,...mismatch},10),RangeError);
  const forward=volume.compareSlice(a,b,10),back=volume.compareSlice(b,a,10);
  assert.ok(forward.cells.some(c=>c&&Math.abs(c.delta)>1e-5));
  assert.equal(forward.max,back.max);
  forward.cells.forEach((cell,i)=>{
    const idx=i+10*a.stride[2];
    if(a.tags[idx]||b.tags[idx])assert.equal(cell,null);
    else assert.equal(cell.delta+back.cells[i].delta,0);
  });
});
test('reject invalid physics resolution before allocation or cache lookup',async()=>{
  const s=load('o11d');
  for(const v of [0,NaN,16.1,'24',8,97]){
    assert.throws(()=>gridFor(s,v),RangeError);
    await assert.rejects(simulate(s,v),RangeError);
  }
});
test('even jittered inlet seeds lie inside the active annulus in local coordinates',async()=>{
  for(const id of ['o11d','mini2','apnx','sup01','vm']){
    const s=load(id),g=await simulate(s,24,undefined,undefined,true),r=solve(s);
    const stats=sampleInlets(g,s,{seed:771992,audit:true});
    for(const [j,path] of stats.paths.entries()){
      const key=stats.keys[j],a=g.fans.find(f=>f.key===key),{tip,hub}=r.fans[key].rotor;
      const d=path[0].map((v,k)=>v*g.cell[k]-a.fanCenter[k]);
      const h=d.reduce((sum,v,k)=>sum+v*a.normal[k],0);
      const radius=Math.hypot(...d.map((v,k)=>v-h*a.normal[k]));
      assert.ok(radius>=hub&&radius<=tip,`${id} ${key}: ${radius} outside ${hub}–${tip}`);
    }
    assert.equal(stats.crossings,0);
    assert.equal(stats.attempted,95);
    assert.equal(stats.starts,95);
    assert.deepEqual([stats.valid,stats.long],{
      o11d:[95,95],mini2:[93,89],apnx:[95,93],sup01:[75,58],vm:[95,95],
    }[id],id);
    assert.equal(stats.valid+Object.values(stats.rejected).reduce((a,b)=>a+b,0),95);
    console.log(id,JSON.stringify({...stats,keys:undefined,paths:undefined}));
  }
});
