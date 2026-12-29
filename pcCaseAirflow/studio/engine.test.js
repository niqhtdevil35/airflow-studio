import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  db,
  initial,
  fit,
  solve,
  validate,
  parseCurve,
  foamLayout,
  optimize,
  swap,
  copy,
  incompatibility,
} from './engine.js';
import { geometry, values } from './planes.js';
import { sensors } from './sensors.js';
import { lattice } from './lbm.js';

test('LBM grid has oriented front intakes, top and rear exhaust, solid GPU', () => {
  const s = initial(),
    { grid, w } = lattice(s, solve(s));
  const cell = (x, y) => Array.from(grid.slice(4 * (y * w + x), 4 * (y * w + x) + 3));
  assert.ok(cell(w - 1, 36)[1] < 0);
  assert.ok(cell(0, 90)[1] < 0);
  assert.ok(cell(21, 114)[2] > 0);
  assert.equal(cell(42, 52)[0], 1);
});

test('catalogue combinations and all five loads produce finite estimates', () => {
  for (const cooler in db.cooler)
    for (const enclosure in db.case) {
      const s = { ...initial(), cooler, case: enclosure };
      fit(s, true);
      if (incompatibility(s)) {
        assert.throws(() => validate(s));
        continue;
      }
      validate(s);
      for (const cpu in db.cpu)
        for (const gpu in db.gpu)
          for (let load = 0; load < 5; load++) {
            const r = solve({ ...s, cpu, gpu, load });
            for (const k of ['cpuT', 'gpuT', 'input', 'output', 'p', 'noise', 'dust'])
              assert.ok(Number.isFinite(r[k]), `${k}: ${cpu} ${gpu} ${cooler}`);
            assert.ok(r.cpuT >= s.room && r.gpuT >= s.room);
          }
    }
});
test('radiator directions, positions and supported CFD meshes', () => {
  for (const [size, front, mesh, n] of [
    [280, false, 'pump', 2],
    [360, true, 'pump', 3],
    [360, false, 'aio', 3],
  ]) {
    const s = { ...initial(), cooler: `arctic_liquid_freezer_${size}`, frontRad: front };
    fit(s, true);
    const la = foamLayout(s);
    assert.equal(la.geometry, mesh);
    assert.equal(la.radiator.fans.length, n);
    const key = la.radiator.fans[0];
    assert.ok(la[front ? 'intake' : 'exhaust'].includes(key));
    s.fans[key].dir *= -1;
    assert.throws(() => validate(s));
  }
  assert.throws(() => foamLayout({ ...initial(), case: 'antec_flux_pro' }));
});
test('fan placement, custom curves, PWM, filters and invalid inputs', () => {
  const s = initial(),
    a = solve(s);
  const moved = swap(s, 'rear', 'front_mid');
  assert.equal(moved.fans.rear.dir, 1);
  assert.equal(s.fans.rear.dir, -1);
  assert.throws(() => swap(s, 'rear', 'top_rear'));
  assert.ok(solve({ ...s, filter: 100 }).input < a.input);
  s.fans.front_mid.curve = parseCurve('CFM,Pa\r\n0,12\n20,9\n40,0');
  assert.ok(solve(s).input < a.input);
  s.fans.front_mid.pwm = true;
  assert.ok(solve({ ...s, load: 0 }).fans.front_mid.rpm < 1200);
  for (const text of ['0,2\n0,0', '0,20\n5,25\n10,0', '0,5\n2,1', '1,2\n3,0', 'CFM,Pa'])
    assert.throws(() => parseCurve(text));
  for (const f of Object.values(s.fans)) f.dir = 0;
  assert.equal(solve(s).input, 0);
  assert.ok(Number.isFinite(solve(s).cpuT));
  assert.throws(() => validate({ ...s, room: -1 }));
  assert.throws(() => validate({ ...s, case: [] }));
});
test('optimizer preserves hardware and produces valid export for every goal', () => {
  const s = initial(),
    snapshot = copy(s);
  for (const goal of ['quiet', 'balanced', 'cpu', 'gpu', 'dust']) {
    const { best, count } = optimize(s, goal);
    assert.equal(count, 120);
    assert.deepEqual(s, snapshot);
    assert.equal(Object.keys(foamLayout(best).fanFlows_m3_s).length, 5);
    for (const k in s.fans) assert.equal(s.fans[k].model, best.fans[k].model);
  }
});
test('EnSight topology and real field values on both sections and time steps', () => {
  const bytes = (path) => Uint8Array.from(readFileSync('example-planes/' + path)).buffer;
  for (const name of ['cardMid', 'belowCard']) {
    const mesh = geometry(bytes(`${name}/data/00000000/geometry`), name === 'cardMid');
    assert.equal(mesh.cells.length, name === 'cardMid' ? 8377 : 4999);
    for (const i of [0, 1])
      for (const k of ['T', 'U', 'p']) {
        const v = values(bytes(`${name}/data/0000000${i}/${k}`), k, mesh.n);
        assert.ok(v.every(Number.isFinite));
        // The first below-card frame is still entirely at the 295.15 K initial condition.
        if (name === 'belowCard' && i === 0 && k === 'T')
          assert.ok(v.every((t) => Math.abs(t - 22) < 0.0001));
        else assert.ok(Math.max(...v) > Math.min(...v));
        if (k === 'T') assert.ok(Math.abs(Math.min(...v) - 22) < 1);
      }
  }
  assert.throws(() => geometry(new ArrayBuffer(10), true));
});
test('sensor logs: Turkish decimal commas, quoted labels and repeated columns', () => {
  const records = sensors('Time;CPU;CPU\n12:01;45,0;30\n12:02;49,2;32');
  assert.equal(records.length, 2);
  assert.equal(records[0].mean, 47.1);
  assert.equal(sensors('"GPU, temp",Watts\n41.2,150\n44,100')[0].max, 44);
  assert.throws(() => sensors('error'));
});
