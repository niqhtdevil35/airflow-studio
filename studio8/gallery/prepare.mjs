// Executed in the temporary Portable source tree, after excluding vendor tables.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { db, validate, solve, copy } from '../engine.js';
import { assess } from '../compatibility.js';
import { curves } from '../twin-settings.js';
import models from './models.json' with {type:'json'};

const profiles = process.argv[2];
const version = process.argv[3];
const load = file => JSON.parse(readFileSync(join(profiles, file), 'utf8'));
const files = readdirSync(profiles).filter(name => name.endsWith('.json'));
assert.equal(Object.keys(curves).length, 0, 'Pack the Portable model, not vendor curves');
assert.equal(new Set(models.map(m => m.id)).size, models.length);
for (const file of files) {
  const profile = load(file);
  assert.equal(profile.version, 8, file);
  assert.deepEqual(profile.parts, [], file);
  const s = validate(profile.studio);
  const r = solve(s);
  assert.ok(!r.unstable && [r.cpuT,r.gpuT,r.output,r.input].every(Number.isFinite),file);
}

// Every displayed point is calculated with the release solver. Only rear RPM varies.
const min = 600, max = 1500, step = 50;
const builds = models.map(model => {
  const {id} = model;
  assert.match(id,/^[a-z0-9-]+$/);
  const profile = load(`${id}.json`);
  const s = validate(copy(profile.studio));
  const rear = s.fans.rear;
  assert.ok(rear.dir === -1 && !rear.pwm && db.fan[rear.model].max_rpm >= max, id);
  assert.ok(rear.rpm >= min && rear.rpm <= max && (rear.rpm - min) % step === 0,id);
  assert.deepEqual(assess(s).issues,[],id);
  assert.equal(db.case[s.case].name, `${model.brand} ${model.model}`, id);
  const gpu = db.gpu[s.gpu].name.toLowerCase();
  for (const word of model.gpu.toLowerCase().split(' ')) assert.ok(gpu.includes(word),`${id}: ${word}`);
  const intake = Object.keys(s.fans).filter(k=>s.fans[k].dir === 1);
  assert.ok(intake.some(k=>k.startsWith(model.intake+'_')),id);
  if (model.intake === 'side') assert.ok(intake.some(k=>k.startsWith('bottom_')),id);
  const points = [];
  for (let rpm = min; rpm <= max; rpm += step) {
    const draft = copy(s);
    draft.fans.rear.rpm = rpm;
    const r = solve(validate(draft));
    const row = [r.input, r.output, r.fans.rear.q, r.p];
    assert.ok(!r.unstable && row.every(Number.isFinite),`${id} ${rpm}`);
    points.push(row);
  }
  const image = readFileSync(new URL(`./${id}.webp`,import.meta.url));
  assert.equal(image.toString('ascii',8,12),'WEBP');
  return {...model, profile, points, fan:db.fan[rear.model].name, cpu:db.cpu[s.cpu].name,
    cooler:db.cooler[s.cooler].name, image:`data:image/webp;base64,${image.toString('base64')}`};
});
const data = {builds,min,max,step,version,count:files.length};
writeFileSync(new URL('./data.json',import.meta.url),JSON.stringify(data));
console.log(`Portable: ${files.length} profiles solved, ${builds.length} cases, ${builds.length*builds[0].points.length} RPM samples`);
