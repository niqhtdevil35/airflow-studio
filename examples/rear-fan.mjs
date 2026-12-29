// Run from any directory with Node 22.12+ after npm ci in studio6/pcCaseAirflow/studio.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solve, validate } from '../studio6/pcCaseAirflow/studio/engine.js';
import { caseInput, sameCaseInput } from '../studio6/pcCaseAirflow/studio/case-input.js';

const load = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const original = load('../studio6/O11D_RTX4090_Studio6.json').studio;
const reference = load('../studio6/pcCaseAirflow/validation/long6-26/input.json');

function run(rpm) {
  const draft = structuredClone(original);
  draft.fans.rear.rpm = rpm;
  const profile = validate(draft);
  const result = solve(profile);
  return {
    rpm,
    rearCFM: result.fans.rear.q,
    exhaustCFM: result.output,
    matchesArchive: sameCaseInput(caseInput(profile), reference),
  };
}

const baseline = run(original.fans.rear.rpm);
const slower = run(950);
assert.equal(baseline.matchesArchive, true, 'Check the example and reference versions');
assert.equal(slower.matchesArchive, false, 'A changed input must not reuse an archived solve');
assert.ok(baseline.rearCFM > slower.rearCFM && slower.rearCFM > 0);
console.log('Quick model | rear RPM | rear CFM | fan exhaust CFM | matches archived input');
for (const row of [baseline, slower]) {
  console.log('O11D        |', row.rpm, '|', row.rearCFM.toFixed(2), '|',
    row.exhaustCFM.toFixed(2), '|', row.matchesArchive ? 'yes' : 'no');
}
