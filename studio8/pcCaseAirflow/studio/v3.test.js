import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initial, fit, solve, db, copy, validate, foamLayout } from './engine.js';
import { layout, controlDefaults, steps, duty } from './design.js';
import { diagnosis, score, calibrate, place, shop } from './analysis.js';
import { simulate, scaled, predict, dustTest, gridFor, cpuStep, fieldErrors } from './volume.js';
import { importMesh, geometryFor } from './mesh.js';

test('V2 migration, enclosure templates, collisions and OpenFOAM guard', () => {
  const old = initial();
  delete old.design;
  assert.deepEqual(validate(old), initial());
  const reversed = { ...initial(), fans: Object.fromEntries(Object.entries(old.fans).reverse()) };
  const centers = (x) => Object.fromEntries(layout(x).fans.map(({ key, p }) => [key, p]));
  assert.deepEqual(centers(reversed), centers(old));
  for (const id in db.case) {
    const s = { ...initial(), case: id };
    fit(s, true);
    validate(s);
    // The 125 × 110 × 155 mm Peerless Assassin now keeps its dimensions in compact cases.
    assert.deepEqual(layout(s).collisions, ({jonsbo_z20:['GPU / CPU','CPU / top_rear'],itx:['GPU / CPU']})[id]??[], id);
  }
  const s = { ...initial(), case: 'glass', cooler: 'arctic_liquid_freezer_360', frontRad: true };
  fit(s, true);
  assert.ok(s.fans.side_low.rad && !s.fans.front_mid);
  assert.throws(() => foamLayout(s));
  old.design.gx = 150;
  assert.ok(diagnosis(old, solve(old))[0].includes('GPU'));
  assert.throws(() => foamLayout(old));
  for (const bad of [{ type: 'bad' }, { gy: '1' }, { dirty: 101 }, { turn: 45 }, { aux: 1 }])
    assert.throws(() => validate({ ...initial(), design: bad }));
});
test('Temperature curve, delay, hysteresis, stop and resonance', () => {
  const s = initial(),
    f = s.fans.rear;
  f.control = { ...copy(controlDefaults), stop: 32, up: 2, down: 3, avoid: 650, band: 100 };
  assert.equal(duty(f, 26), 0);
  assert.ok(Math.abs(duty(f, 60) - 650) >= 100);
  assert.deepEqual(steps(f, [25, 80, 80, 79, 25, 25, 25]), [0, 0, 1100, 1100, 1100, 1100, 0]);
  assert.equal(solve({ ...s, load: 0 },true).fans.rear.q, 0);
  const stopped=solve({...s,load:0}).fans.rear;
  assert.equal(stopped.rpm,0);assert.ok(stopped.signedFlow*stopped.dp<0);
  f.control.start = 100;
  assert.deepEqual(steps(f, [25, 40, 40, 40, 40]), [0, 0, 1100, 400, 400]);
  f.control.points[1][0] = 11;
  assert.throws(() => validate(s));
});
test('Inventory respects locks and counts; invalid budgets and noise rejected', async () => {
  const s = initial(),
    snapshot = copy(s),
    search = (cap) =>
      place(s, { 120: 2, 140: 1 }, ['rear'], cap, 'gpu', () => {}, new AbortController().signal);
  const { best,comparison } = await search(35);
  assert.ok(comparison.length>0&&comparison.length<=3&&comparison.every(v=>Number.isFinite(v.merit)));
  assert.deepEqual(s, snapshot);
  assert.deepEqual(s.fans.rear, best.fans.rear);
  assert.equal(Object.keys(solve(best).fans).length, 4);
  assert.ok(solve(best).noise <= 35);
  await assert.rejects(search(0));
  assert.equal(shop(s, { arctic_p12: 300 }, 250, 'cpu').length, 0);
  assert.ok(shop(s, { arctic_p12: 300 }, 350, 'cpu').length > 0);
  assert.ok(score(solve(s)).values.every((v) => v >= 0 && v <= 100));
});
test('Push-pull increases radiator flow; hot loads throttle, calibration fits a known resistance', () => {
  const s = { ...initial(), cooler: 'arctic_liquid_freezer_360' };
  fit(s, true);
  const r = solve(s);
  s.design.pushPull = true;
  assert.ok(solve(s).radFlow > r.radFlow);
  assert.ok(solve(s).noise > r.noise);
  assert.throws(() => foamLayout(s));
  const x = initial();
  const samples = [
    [60, 200],
    [95, 280],
  ].map(([w, g]) => {
    const r = solve({ ...x, load: 4, cpuW: w, gpuW: g });
    return [r.cpuT + w * 0.3, r.gpuT + g * 0.1, w, g];
  });
  const next = calibrate(x, samples);
  assert.ok(Math.abs(next.calibration[0] - 0.3) < 1e-6);
  assert.ok(Math.abs(next.calibration[1] - 0.1) < 1e-6);
  next.design.limit = true;
  next.load = 4;
  next.cpuW = 390;
  next.gpuW = 650;
  assert.ok(solve(next).limited);
  assert.ok(solve(next).w < 390);
  assert.throws(() => calibrate(x, [[50, 50, 0, 0]]));
});
test('Volume solver: rest state, heated transport, reversed fans, 3D components and dust mass balance', async () => {
  const s = initial();
  s.load = 4;
  s.cpuW = s.gpuW = 0;
  for (const f of Object.values(s.fans)) f.dir = 0;
  const empty = gridFor(s, 24),
    a = new Float32Array(empty.N * 8),
    b = a.slice();
  cpuStep(empty, a, b);
  assert.ok(b.every((v) => v === 0));
  const hot = { ...initial(), case: 'glass' };
  fit(hot, true);
  const field = await simulate(hot, 24);
  assert.equal(field, await simulate(hot, 24));
  await assert.rejects(simulate(hot, 24, undefined, AbortSignal.abort()), { name: 'AbortError' });
  assert.ok(field.data.every(Number.isFinite));
  for (const j of [0, 1, 2, 3, 4]) assert.ok(field.data.some((v, i) => i % 8 === j && Math.abs(v) > 0.0001));
  const dust = dustTest(field, hot);
  assert.ok(dust.total > 0);
  assert.ok(Math.abs(dust.mass.reduce((a, b) => a + b) - dust.total) < 0.0001);
  hot.fans.side_low.dir = -1;
  const flipped = gridFor(hot, 24),
    idx = field.tags.findIndex((t) => t === 6 + field.fans.findIndex((f) => f.key === 'side_low'));
  assert.ok(field.mask[idx * 8 + 2] > 0 && flipped.mask[idx * 8 + 2] < 0);
});
test('Kernel model fits training fields and predicts an independent intermediate fan setting', async () => {
  const s = initial(),
    bank = [];
  for (const p of [20, 40, 60, 80, 100]) bank.push(await simulate(scaled(s, p), 24));
  const field = predict(bank, 65),
    reference = await simulate(scaled(s, 65), 24);
  const mae = (f) =>
    f.data.reduce((sum, x, i) => sum + Math.abs(x - reference.data[i]), 0) / reference.data.length;
  assert.ok(field.data.every(Number.isFinite));
  assert.ok(mae(field) < mae(bank[0]));
  assert.deepEqual(fieldErrors(reference, reference), [0, 0, 0]);
  assert.ok(fieldErrors(field, reference).every((x) => x !== null && x < 0.1));
});
test('Local STL and binary GLB geometry, bounds, malformed data', () => {
  const bytes = new ArrayBuffer(134),
    v = new DataView(bytes);
  v.setUint32(80, 1, true);
  const coords = [0, 0, 0, 300, 0, 0, 0, 50, 150];
  coords.forEach((x, i) => v.setFloat32(96 + 4 * i, x, true));
  const m = importMesh(bytes, false);
  assert.deepEqual(m.size, [300, 50, 150]);
  assert.equal(geometryFor(m.data, m.size).attributes.position.count, 3);
  validate({ ...initial(), mesh: m.data });
  assert.throws(() => importMesh(new ArrayBuffer(20), true));
  const json = JSON.stringify({
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0 }],
    accessors: [{ count: 3, bufferView: 0, componentType: 5126, type: 'VEC3' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
  });
  const n = Math.ceil(json.length / 4) * 4,
    buf = new ArrayBuffer(n + 64),
    d = new DataView(buf);
  [0x46546c67, 2, buf.byteLength, n, 0x4e4f534a].forEach((v, i) => d.setUint32(4 * i, v, true));
  new Uint8Array(buf, 20, n).set(new TextEncoder().encode(json.padEnd(n)));
  d.setUint32(20 + n, 36, true);
  d.setUint32(24 + n, 0x004e4942, true);
  new Float32Array(buf, 28 + n).set(coords.map((x) => x / 1000));
  assert.deepEqual(importMesh(buf, true).size, m.size);
});
