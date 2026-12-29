import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Ray,Vector3} from 'three';
import {solve,copy,validate} from './engine.js';
import {layout} from './design.js';
import {assess} from './compatibility.js';
import {caseInput} from './case-input.js';
import {lattice} from './lbm.js';
import * as volume from './volume.js';
import * as analysis from './analysis.js';
const folder=new URL('../../Airflow_Studio_6_Profiller/',import.meta.url);
export const profile=id=>validate(JSON.parse(readFileSync(new URL(id+'.json',folder))).studio);

test('ray intersects the mounted fan rather than the empty socket below',async()=>{
  const view=await import('./picking.js');
  const s=profile('o11d'), g=layout(s);
  const p=g.fans.find(f=>f.key==='bottom_mid').p;
  const ray=new Ray(new Vector3(p[0],g.H+300,p[2]),new Vector3(0,-1,0));
  assert.equal(view.pickFans(ray,g.fans,s)[0],'top_mid');
  assert.ok(!view.pickFans(ray,g.fans,s).includes('bottom_mid'));
  assert.ok(view.pickFans(ray,g.fans,s,{empty:true}).includes('bottom_mid'));
  assert.deepEqual(view.pickFans(ray,g.fans,s,{cut:p[2]-5}),[]);
});
test('every active panel mount: unsupported +20 mm must stop standard CFD',()=>{
  let count=0,clean=0,exports=0;
  for(const file of readdirSync(folder).filter(x=>x.endsWith('.json'))){
    const s=profile(file.slice(0,-5));
    for(const f of layout(s).occupied.filter(a=>a.panel!=='aux'&&!s.fans[a.key].rad)){
      const x=copy(s);count++;
      x.mounts={...x.mounts,[f.key]:f.normal.map((n,i)=>n*20+(s.mounts?.[f.key]?.[i]||0))};
      if(!assess(x).issues.length)clean++;
      try{caseInput(x);exports++}catch(e){assert.match(e.message,/montaj|ray|panel|çakışma/i)}
    }
  }
  console.log({count,clean,exports});assert.ok(count>80);assert.deepEqual([clean,exports],[0,0]);
});
test('production annulus sampler starts on the external rear inlet grid',async()=>{
  const s=profile('sup01'),g=await volume.simulate(s,32,()=>{},undefined,true);
  const stats=volume.sampleInlets(g,s,{seed:77});
  assert.equal(stats.starts,95);assert.ok(stats.long>20);assert.equal(stats.crossings,0);
  assert.deepEqual(stats,volume.sampleInlets(g,s,{seed:77}));
});
for(const id of ['vm','vmd'])test(id+' inlet dust: finite and conservative',async()=>{
  const s=profile(id),g=await volume.simulate(s,32,()=>{},undefined,true);
  const {mass,total}=volume.dustTest(g,s);
  assert.ok(mass.every(x=>Number.isFinite(x)&&x>=0));
  assert.ok(Math.abs(total-mass.reduce((a,b)=>a+b))<1e-8);
});
test('XL rear openings use independent signs and off states',()=>{
  const s=profile('xl11');
  for(const dirs of [[1,-1],[-1,1],[0,1],[-1,0],[0,0]]){
    const keys=['rear','rear_low'];
    keys.forEach((k,i)=>s.fans[k].dir=dirs[i]);
    const {grid,w}=lattice(s,solve(s));
    for(const f of layout(s).fans.filter(a=>a.panel==='rear')){
      const i=4*w*Math.round(f.p[1]/4);
      assert.equal(Math.sign(grid[i+1])||0,s.fans[f.key].dir);
    }
  }
});
test('GPU intake gap follows the card face and distinguishes a feeding fan',()=>{
  const s=profile('l207');s.design.gy=-77;
  assert.match(analysis.diagnosis(s,solve(s)).join(' '),/GPU emiş.*9[.,]5/);
  assert.equal(analysis.gpuGap(s).feeding,true);
  const sup=profile('sup01');
  assert.equal(analysis.gpuGap(sup).mm,29);
  assert.doesNotMatch(analysis.diagnosis(sup,solve(sup)).join(' '),/GPU emiş/);
  s.design.vertical=true;assert.equal(analysis.gpuGap(s).axis,2);
  s.design.vertical=false;s.design.type='pass';assert.equal(analysis.gpuGap(s).axis,1);
});
