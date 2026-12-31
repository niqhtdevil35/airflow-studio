import { test } from 'node:test';
import demo from '../../O11D_RTX4090.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { db, initial, fit, validate, foamLayout, solve } from './engine.js';
import {
  library,
  register,
  blueprint,
  dependencies,
  compact,
  radiators,
  quick,
  restore,
  removeLocal,
} from './hardware.js';
import { layout } from './design.js';
import { assess, selectPart, compactFit } from './compatibility.js';
import { gridFor } from './volume.js';
import { shop } from './analysis.js';
import { settings } from './twin-settings.js';

const find = (k, text) => library[k].find((id) => db[k][id].name.includes(text));
test('V4: every packaged record can be selected, rendered as finite boxes and evaluated, or rejected for mounting', () => {
  const s = initial();
  for (const k in library) {
    assert.ok(library[k].length > 500);
    assert.equal(new Set(library[k]).size, library[k].length);
    for (const id of library[k]) {
      const m = db[k][id],
        slot = m.size === 140 ? 'top_rear' : 'rear';
      if(k==='fan'&&m.size===160){
        assert.throws(()=>selectPart(s,k,id,slot),/çapı/);
        assert.equal(validate(selectPart(selectPart(s,'case','apnx_v2'),k,id,'bottom_rear')).fans.bottom_front.model,id);
        continue;
      }
      if(k==='fan'&&m.size===170){
        assert.throws(()=>selectPart(s,k,id,slot),/çapı/);
        assert.equal(validate(selectPart({...s,twin:{...settings}},'case','v6_inf217')).fans.front_mid.model,id);
        continue;
      }
      const x = selectPart(s, k, id, slot),
        report = assess(x);
      const geo = layout(x);
      for (const b of [geo.gpu, geo.cpu, geo.board, ...geo.ram, ...geo.occupied, geo.supply].filter(
        Boolean,
      )) {
        assert.ok(b.p.every(Number.isFinite) && b.size.every((v) => Number.isFinite(v) && v > 0), id);
      }
      if (report.error) {
        assert.throws(() => validate(x));
        continue;
      }
      const r = solve(validate(x));
      assert.ok([r.cpuT, r.gpuT, r.p, r.noise, r.dust].every(Number.isFinite), id);
    }
  }
  assert.deepEqual(s, initial());
});
test('Board-specific dimensions, power, cable clearance, compartment and CFD separation', () => {
  let s = selectPart(initial(), 'gpu', find('gpu', 'STRIX GAMING OC · GeForce RTX 4090'));
  assert.deepEqual(layout(s).gpu.size, [357.6, 70.1, 149.3]);
  assert.equal(solve({ ...s, load: 3 }).g, 450);
  assert.throws(() => foamLayout(s));
  s = selectPart(s, 'case', find('case', 'O11D EVO RGB'));
  for (const k of ['board', 'psu', 'ram']) s = selectPart(s, k, library[k][0]);
  assert.equal(layout(s).tray, 88);
  assert.deepEqual(assess(s).issues,['Çakışma: CPU / RAM','Kart üreticisi 1000 W güç kaynağı öneriyor.']);
  s=selectPart(s,'ram',library.ram.find(id=>db.ram[id].ddr===5&&db.ram[id].height===33));
  s=selectPart(s,'psu',demo.studio.psu);
  assert.deepEqual(assess(s).issues, []);
  const grid = gridFor(s, 24);
  assert.ok(grid.mask.every(Number.isFinite));
  const bad = selectPart(
    s,
    'board',
    library.board.find((id) => db.board[id].socket === 'AM4'),
  );
  assert.ok(assess(bad).issues.some((t) => t.includes('AM5')));
  assert.ok(assess(bad).issues.some((t) => t.includes('DDR4')));
  assert.ok(
    assess(selectPart(s, 'case', find('case', 'Meshify C'))).issues.some((t) => t.includes('42.6 mm')),
  );
  assert.ok(compact.length >= 70);
  for (const c of compact)
    for (const cfg of c.configs)
      assert.ok(compactFit(s, c, cfg).margins.every(([, n]) => n === null || Number.isFinite(n)));
});
test('All seven radiator classes, top and front slots, fan direction and push-pull', () => {
  for (const size of radiators)
    for (const front of [false, true]) {
      const id = library.cooler.find((id) => db.cooler[id].origin && db.cooler[id].radiator_size === size);
      const s = selectPart({ ...initial(), case: 'full' }, 'cooler', id, undefined, front);
      validate(s);
      const fans = Object.values(s.fans).filter((f) => f.rad);
      assert.equal(fans.length, db.cooler[id].fan_count);
      assert.ok(fans.every((f) => f.dir === (front ? 1 : -1)));
      assert.equal(
        fans.reduce((n, f) => n + db.fan[f.model].size, 0),
        size,
      );
      const first = solve(s);
      s.design.pushPull = true;
      assert.ok(solve(s).radFlow > first.radFlow);
      assert.throws(() => foamLayout(s));
    }
  const s = selectPart(
    { ...initial(), cooler: 'arctic_liquid_freezer_360' },
    'case',
    find('case', 'Corsair 4000D Airflow'),
  );
  assert.match(assess(s).error, /360/);
  s.frontRad = true;
  fit(s, true);
  validate(s);
});
test('Local hardware, mount changes, pressure and profile round trip', () => {
  const record = blueprint('case', 'standard_mid_tower');
  Object.assign(record.fields, { topFans: 3, topSize: 120, depth: 550, height: 600, bottomFans: 3 });
  const id = register(record);
  assert.equal(register(JSON.parse(JSON.stringify(record))), id);
  let s = selectPart(initial(), 'case', id);
  validate(s);
  assert.match(assess(selectPart(s, 'cooler', 'arctic_liquid_freezer_280')).error, /yuvaları/);
  assert.equal(Object.keys(s.fans).length, 10);
  const fan = blueprint('fan', 'standard_120');
  Object.assign(fan.fields, { pressure: 35, blades: 7, thick: 30, reverse: true });
  const flow = solve(s).fans.front_mid.q;
  s = selectPart(s, 'fan', register(fan), 'front_mid');
  validate(s);
  assert.ok(solve(s).fans.front_mid.q > flow);
  assert.equal(layout(s).fans.find((v) => v.key === 'front_mid').size[0], 30);
  assert.equal(dependencies(s).length, 2);
  assert.equal(quick('case', [id]).at(-1)[0], id);
  assert.throws(() => register({ ...fan, name: '<bad>' }));
  assert.throws(() => register({ ...record, fields: { topSize: 130 } }));
  assert.throws(() => register({ ...record, mesh: 'bad' }));
  assert.throws(() => register({ ...fan, fields: { blades: 1000 } }));
  assert.throws(() => register({ ...fan, base: 'constructor' }));
  assert.throws(() => validate({ ...initial(), psu: 'bad' }));
});
test('Packaged demo resolves every part and clears the installation checks', () => {
  const s = validate(structuredClone(demo.studio));
  assert.deepEqual(assess(s).issues, []);
  assert.equal(Object.keys(solve(s).fans).length, 9);
  assert.equal(db.cooler[s.cooler].radLength, 398);
  const geo = layout(s);
  assert.equal(geo.tanks.length, 2);
  assert.equal(geo.tanks[1].p[0] - geo.tanks[0].p[0] + geo.tanks[0].size[0], 398);
  const small = selectPart(initial(), 'cooler', s.cooler);
  assert.ok(assess(small).issues.some((v) => v.includes('Radyatör haznesi')));
  s.design.pushPull = true;
  assert.throws(() => gridFor(s, 48), e => e.code === 'CFD_MECHANICAL_BLOCKED' &&
    e.findings.some(f => f.code === 'MOUNT_THICKNESS' && f.allowed === 83.5));
  s.boardLow = true; // The lowered board provides space for both fan banks.
  assert.equal(assess(s).cfdBlocked, false);
  const grid = gridFor(s, 48);
  const j = grid.fans.findIndex((a) => a.pairCenter);
  for (const p of [grid.fans[j].fanCenter, grid.fans[j].pairCenter]) {
    const tagAt = dx => grid.tags[grid.at(p.map((v, k) => (v + (k === 0 ? dx : 0)) / grid.cell[k]))];
    assert.equal(tagAt(0), 1, 'Solid hub');
    for (const dx of [-36,36]) assert.equal(tagAt(dx), 6 + j, 'Blade annulus');
  }
});
test('Shopping excludes a case whose GPU limit is smaller than the selected card', () => {
  const s = selectPart(initial(), 'gpu', demo.studio.gpu);
  const c = blueprint('case', 'standard_mid_tower');
  const offers = (maxGPU) =>
    shop(s, {}, 1000, 'gpu', register({ ...c, fields: { ...c.fields, maxGPU } }), 500);
  assert.equal(offers(360).length, 1);
  assert.equal(offers(300).length, 0);
});
test('Mixed imports are atomic on invalid inputs, quota failure or profile mismatch', () => {
  const record = { ...blueprint('gpu', 'rtx_4090'), name: 'Taşınabilir GPU', mesh: 'A'.repeat(24) };
  const count = library.gpu.length;
  assert.throws(() => restore([record, { ...record, kind: ['gpu'] }]));
  assert.throws(() => restore([record], { set: () => false }));
  assert.throws(() => restore([record], null, () => validate({ ...initial(), gpu: 'unknown' })));
  assert.equal(library.gpu.length, count);
  const [id] = restore([record]);
  const s = selectPart(initial(), 'gpu', id);
  assert.deepEqual(dependencies(s), [record]);
  assert.throws(() => foamLayout(s));
  const store = { set: () => true };
  assert.throws(() => removeLocal('gpu', id, store, [s]));
  // Switching cards leaves the previous card's engineering settings in the profile.
  const draft = validate({ ...initial(), tuning: { [id]: { angle: 5 } } });
  assert.notEqual(draft.gpu, id);
  assert.deepEqual(dependencies(draft), [record]);
  assert.throws(() => removeLocal('gpu', id, store, [draft]), /profilde kullanılıyor/);
  validate(JSON.parse(JSON.stringify(draft)));
  removeLocal('gpu', id, store, [initial()]);
  assert.equal(library.gpu.length, count);
  assert.equal(db.gpu[id], undefined);
});
test('Published radiator envelope and push/pull fan centers are shared with the solver', () => {
  const id = library.cooler.find((i) => db.cooler[i].name === 'ARCTIC Liquid Freezer III 360');
  assert.equal(db.cooler[id].radLength, 398);
  for (const front of [false, true]) {
    const collision = selectPart(initial(), 'cooler', id, undefined, front);
    assert.throws(() => gridFor(collision, 32), { code: 'CFD_MECHANICAL_BLOCKED' });
    const s = selectPart(selectPart(initial(), 'case', 'v4_ybagpk_nrxvu'), 'cooler', id, undefined, front);
    assert.equal(assess(s).cfdBlocked, false);
    const fan = () => layout(s).fans.find((a) => s.fans[a.key].rad);
    s.pull = false;
    const a = fan(),
      grid = gridFor(s, 32);
    s.pull = true;
    const b = fan(),
      other = gridFor(s, 32);
    assert.equal(Math.abs(a.fanCenter[front ? 0 : 1] - b.fanCenter[front ? 0 : 1]), 38);
    assert.ok(grid.mask.some((n, i) => n !== other.mask[i]));
  }
});
