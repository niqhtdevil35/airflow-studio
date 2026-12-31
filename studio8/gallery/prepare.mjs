// Executed in the temporary Portable source tree, after excluding vendor tables.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { db, validate, solve, copy, bottomRow } from '../engine.js';
import { assess } from '../compatibility.js';
import { layout } from '../design.js';
import { lowerClearance, leadPath } from '../display-lead.js';
import { CatmullRomCurve3, Vector3 } from 'three';
import { curves } from '../twin-settings.js';
import references from './models.json' with {type:'json'};
import showcase from './showcase.json' with {type:'json'};
const featured=['flagship','desktop','vertical'];
const models=[...featured.flatMap(id=>showcase.filter(m=>m.id===id)),
  ...showcase.filter(m=>!featured.includes(m.id)),...references.map(m=>({...m,reference:true}))];

const profiles = process.argv[2];
const version = process.argv[3];
const load = file => JSON.parse(readFileSync(join(profiles, file), 'utf8'));
const files = readdirSync(profiles).filter(name => name.endsWith('.json'));
function checkFit(s,file){
  const report=assess(s);
  const expected=s.design.gpuMount?['GPU_DIMENSIONS','GPU_SOLVER','GPU_INTAKE','GPU_PORT']:[];
  assert.deepEqual(report.findings.filter(f=>f.status!=='UNKNOWN'||!expected.includes(f.code)),[],file);
}
assert.equal(Object.keys(curves).length, 0, 'Pack the Portable model, not vendor curves');
assert.equal(new Set(models.map(m => m.id)).size, models.length);
for (const file of files) {
  const profile = load(file);
  assert.equal(profile.version, 8, file);
  assert.deepEqual(profile.parts, [], file);
  const s = validate(profile.studio);
  if(s.design.gpuMount)checkFit(s,file);
  const r = solve(s);
  assert.ok(!r.unstable && [r.cpuT,r.gpuT,r.output,r.input].every(Number.isFinite),file);
  const mid=s.fans.bottom_mid;
  if (mid && s.fans.bottom_rear?.dir===1 && s.fans.bottom_front?.dir===1) {
    assert.equal(mid.dir,1,`${file}: center intake missing from the example`);
    assert.ok(r.fans.bottom_mid.q>0,file);
    checkFit(s,file);
  }
  const geo=layout(s), clearance=lowerClearance(geo,db.case[s.case].assembly);
  if (clearance && !s.twin?.wires && !geo.frontCard && !s.design.vertical) {
    assert.ok(clearance.room,file);
    const [x,y,z]=geo.gpu.p, [,height,depth]=geo.gpu.size;
    const face=z+depth/2;
    const route=leadPath(geo,clearance,x,y+height*.219,face,Math.max(face+3,Math.min(face+24,geo.W-8)));
    const curve=new CatmullRomCurve3(route.map(p=>new Vector3(...p)));
    assert.ok(curve.getPoints(128).every(p=>p.y-1.46>clearance.top),`${file}: lower lead clearance`);
    if (['vm.json','vmd.json'].includes(file)) assert.ok(route.at(-1)[1]>y+height/2,file);
  }
}

// Every displayed point is calculated with the release solver. Only rear RPM varies.
const min = 600, max = 1500, step = 50;
let samples = 0;
function variant(id,profile) {
  const points = [];
  for (let rpm = min; rpm <= max; rpm += step) {
    const draft = copy(profile.studio);
    draft.fans.rear.rpm = rpm;
    const r = solve(validate(draft));
    const row = [r.input, r.output, r.fans.rear.q, r.p];
    assert.ok(!r.unstable && row.every(Number.isFinite),`${id} ${rpm}`);
    points.push(row);
    samples++;
  }
  const image = readFileSync(new URL(`./${id}.webp`,import.meta.url));
  assert.equal(image.toString('ascii',8,12),'WEBP');
  const fans=Object.entries(profile.studio.fans).filter(([,f])=>f.dir).map(([key,f])=>`${key} · ${db.fan[f.model].name} · ${f.rpm} RPM ${f.dir===1?'→ IN':'→ OUT'}`);
  return {profile, points, fans, image:`data:image/webp;base64,${image.toString('base64')}`};
}
const builds = models.map(model => {
  const {id} = model;
  assert.match(id,/^[a-z0-9-]+$/);
  const profile = load(`${id}.json`);
  const s = validate(copy(profile.studio));
  const rear = s.fans.rear;
  assert.ok(rear.dir === -1 && !rear.pwm && db.fan[rear.model].max_rpm >= max, id);
  assert.ok(rear.rpm >= min && rear.rpm <= max && (rear.rpm - min) % step === 0,id);
  checkFit(s,id);
  assert.equal(db.case[s.case].name, `${model.brand} ${model.model}`, id);
  const gpu = db.gpu[s.gpu].name.toLowerCase();
  for (const word of model.gpu.toLowerCase().split(' ')) assert.ok(gpu.includes(word),`${id}: ${word}`);
  const intake = Object.keys(s.fans).filter(k=>s.fans[k].dir === 1);
  assert.ok(intake.some(k=>k.startsWith(model.intake+'_')),id);
  if (model.intake === 'side') assert.ok(intake.some(k=>k.startsWith('bottom_')),id);
  const mid=s.fans.bottom_mid, lower=bottomRow(s);
  let alternate;
  if (mid && !mid.rad && !mid.locked) {
    assert.ok(lower?.keys.includes('bottom_mid'),id);
    const alt=copy(profile);
    alt.studio.fans.bottom_mid.dir=mid.dir?0:1;
    checkFit(validate(copy(alt.studio)),id);
    alternate=variant(`${id}-toggle`,alt);
  }
  const components=['board','ram','psu'].map(k=>db[k][s[k]]?.name).filter(Boolean);
  return {...model,...variant(id,profile),alternate,lower,components,fan:db.fan[rear.model].name,
    cpu:db.cpu[s.cpu].name,cooler:db.cooler[s.cooler].name};
});
const data = {builds,min,max,step,version,count:files.length};
for(const m of builds.filter(m=>!m.reference)){
  const exhaust=rpm=>m.points[(rpm-min)/step][1].toFixed(1);
  console.log(m.id,exhaust(m.profile.studio.fans.rear.rpm),'→',exhaust(950),'CFM');
}
writeFileSync(new URL('./data.json',import.meta.url),JSON.stringify(data));
console.log(`Portable: ${files.length} profiles solved, ${builds.length} cases, ${samples} RPM samples`);
