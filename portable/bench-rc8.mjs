// Run serially on an idle host. The studio directory is a disposable, merged
// source tree with ../config/, catalog.json, Database/ and locked dependencies.
// --prepare bundles the solver and checks fixtures only; no browser or solves.
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';

const seed = 771992, runs = 3, resolution = 32;
const swift = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'];
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const profile = root => join(root, 'profiles', 'o11d.json');
const app = root => join(root, 'PoyrazFlow.html');
const url = root => pathToFileURL(app(root)).href + '?lang=tr#metrics';
const now = () => performance.now();

// Conventional median and nearest-rank tails. Keep the original run order.
export function summary(values) {
  assert.ok(values.length && values.every(Number.isFinite), 'Missing or invalid samples');
  const a = [...values].sort((x,y) => x-y), n = a.length;
  const p50 = (a[Math.floor((n-1)/2)] + a[Math.floor(n/2)]) / 2;
  return {n, min:a[0], p50, p95:a[Math.ceil(n*.95)-1], p99:a[Math.ceil(n*.99)-1], max:a.at(-1)};
}

export function comparison(before, after) {
  const a = summary(before), b = summary(after);
  const percent = k => a[k] ? (b[k]-a[k])*100/a[k] : null;
  return {before:a, after:b, p50Percent:percent('p50'), p95Percent:percent('p95'), p99Percent:percent('p99')};
}


// This function is also passed to page.evaluate. Each run starts with a fresh
// module cache. The same unmodified input is used for CPU and automatic routing.
async function solveRun({s, resolution, api = window.solver, auto = true}) {
  const before = JSON.stringify(s);
  const run = async cpuOnly => {
    let label;
    const start = performance.now();
    const result = await api.simulate(s, resolution, (_,v) => {label=v}, undefined, cpuOnly);
    const ms = performance.now() - start;
    if (label !== result.backend || (cpuOnly && label !== 'CPU')) throw Error(`Expected fresh solve, got ${label}`);
    const cachedMs = [];
    for (let i=0; i<10; ++i) {
      label = null;
      const t = performance.now();
      const hit = await api.simulate(s, resolution, (_,v) => {label=v}, undefined, cpuOnly);
      cachedMs.push(performance.now()-t);
      if (label !== 'Önbellek' || hit !== result) throw Error('Cache notification or identity mismatch');
    }
    const {dims, N, backend, iterations, mask, tags} = result;
    const thermal = {freeCells:0, conductingCells:0, sourceCells:0, heatedFanCells:0};
    for (let i=0;i<N;i++) {
      const k=8*i;
      if (!tags[i]) thermal.freeCells++;
      if (mask[k+6]>0) thermal.conductingCells++;
      if (mask[k+3]>0) {
        thermal.sourceCells++;
        if (mask[k+4]>=3) thermal.heatedFanCells++;
      }
    }
    return {result, data:{backend, dims, N, iterations, thermal, ms, cachedMs, label, sameObject:true}};
  };
  const cpu = await run(true), output = {cpu:cpu.data};
  if (auto) {
    const other = await run(false), ref = cpu.result, test = other.result;
    if (String(ref.dims) !== String(test.dims) || ref.iterations !== test.iterations ||
        !ref.tags.every((v,i) => v === test.tags[i]) || !ref.mask.every((v,i) => v === test.mask[i])) {
      throw Error('Grid or boundary conditions differ');
    }
    output.auto = other.data;
    output.relativeL1 = api.fieldErrors(test, ref);
    output.agrees = output.relativeL1.length === 3 && output.relativeL1.every(x => Number.isFinite(x) && x < 1e-4);
  }
  if (before !== JSON.stringify(s)) throw Error('Solver mutated the input');
  return output;
}

async function bundleSolver(studio) {
  const {build} = createRequire(join(studio,'package.json'))('esbuild');
  const {outputFiles} = await build({absWorkingDir:studio, bundle:true, write:false, stdin:{resolveDir:studio, contents:`
    import {simulate,fieldErrors} from './volume.js';
    window.solver = {simulate,fieldErrors};
  `}});
  return outputFiles[0].text;
}

function recordAdapter() {
  window.compute = {api:!!navigator.gpu, secure:isSecureContext, adapter:null};
  if (!navigator.gpu) return;
  // Observe the solver's own request, including null/fallback adapters.
  const request = navigator.gpu.requestAdapter.bind(navigator.gpu);
  navigator.gpu.requestAdapter = async (...args) => {
    const adapter = await request(...args);
    if (adapter) {
      window.compute.adapter = {fallback:adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter ?? null};
    }
    return adapter;
  };
}

async function compareSolvers(browser, code, s) {
  const page = await browser.newPage({offline:true});
  const warnings = [];
  page.on('console', msg => { if (['warning','error'].includes(msg.type())) warnings.push(msg.text()) });
  try {
    // Local synthetic origin, isolated from the delivered HTML and its cache.
    const origin = 'https://localhost/rc8-solver';
    await page.route(origin, r => r.fulfill({contentType:'text/html', body:'<!doctype html><title>RC8</title>'}));
    await page.goto(origin);
    await page.evaluate(recordAdapter);
    await page.addScriptTag({content:code});
    const data = await page.evaluate(solveRun, {s, resolution});
    return {...data, ...await page.evaluate(() => window.compute), warnings};
  } finally { await page.close() }
}

async function editor(browser, errors, width=2560, height=1440) {
  const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:1, offline:true,
    reducedMotion:'reduce', locale:'tr-TR'});
  page.setDefaultTimeout(45000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(`Network request: ${r.url()}`) });
  await page.addInitScript(value => {
    let n = value;
    Math.random = () => ((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
  }, seed);
  return page;
}

async function openScene(page, root, reload=false, legacy=false) {
  const t = now();
  if (!reload || legacy) await page.goto(url(root));
  if (reload) await page.reload();
  await page.waitForSelector('#showBuilds');
  await page.evaluate(() => document.fonts.ready);
  const ready = now()-t, t1 = now();
  await page.locator('#profiles').click();
  const firstClick = now()-t1;
  await page.setInputFiles('#jsonFile', profile(root));
  await page.locator('dialog[open]').waitFor({state:'hidden'});
  await page.selectOption('#sceneStyle','product');
  return {ready, firstClick, scene:now()-t1};
}

function snapshot() {
  const c = document.querySelector('#view canvas');
  const gl = !c.hidden && c.getContext('webgl2');
  return {viewport:[innerWidth,innerHeight], dpr:devicePixelRatio, canvas:[c.width,c.height],
    backend:gl ? 'WebGL2' : '2D',
    resources:window.sceneResources(), camera:window.sceneCamera(), heap:performance.memory?.usedJSHeapSize};
}

// rc8-shot.mjs used a repeated change event, not camera movement. Preserve that
// workload, including its goto+reload timing, separately from measured drags.
async function replay(browser, root, errors, archived) {
  const page = await editor(browser, errors, 1920,1080), samples = [];
  try {
    await page.goto(pathToFileURL(join(root,'Start.html')).href+'?lang=en#build/o11d/1450');
    for (let k=0; k<runs; k++) {
      const times = await openScene(page,root,k>0,true);
      const frames = await page.evaluate(async () => {
        let prev;
        const ms = [];
        for (let i=0; i<34; ++i) {
          const time = await new Promise(requestAnimationFrame);
          if (i>3) ms.push(time-prev);
          prev = time;
          document.querySelector('#sceneStyle').dispatchEvent(new Event('change'));
        }
        return ms;
      });
      samples.push({...times, ...await page.evaluate(snapshot), frames, stats:summary(frames)});
    }
  } finally { await page.close() }
  const compare = key => comparison(archived.samples.flatMap(x=>x[key]), samples.flatMap(x=>x[key]));
  return {archived:{samples:archived.samples.map(({frames,scene})=>({frames:frames.map(Number),scene:Number(scene)}))}, samples, sameRenderer: null,
    sameChrome:browser.version() === archived.version, frames:compare('frames'), scene:compare('scene')};
}

async function orbit(page, matched=false) {
  const box = await page.locator('#view canvas').last().boundingBox();
  const x = box.x + .37*box.width, y = box.y + .47*box.height;
  await page.mouse.move(x,y);
  await page.mouse.down();
  // Count only rAFs showing a new camera pose. Repeated poses during a slow
  // render remain part of the interval to the next changed pose.
  await page.evaluate(() => {
    let yaw = window.sceneCamera().yaw;
    const o = window.orbit = {times:[]};
    function observe(t) {
      const next = window.sceneCamera().yaw;
      if (next !== yaw) o.times.push(t);
      yaw = next;
      o.id = requestAnimationFrame(observe);
    }
    o.id = requestAnimationFrame(observe);
  });
  await page.mouse.move(x+(matched?400:box.width*.26), y+(matched?60:box.height*.06), {steps:64});
  await page.mouse.up();
  const times = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    cancelAnimationFrame(window.orbit.id);
    return window.orbit.times;
  });
  const frames = times.slice(9).map((v,i) => v-times[i+8]);
  assert.ok(frames.length >= 20, `Only ${times.length} changed camera poses`);
  return {poses:times.length, frames, stats:summary(frames), ...await page.evaluate(snapshot)};
}

async function measureEditor(browser, root, errors, candidate) {
  const samples = [];
  for (let i=0; i<runs; i++) {
    const page = await editor(browser, errors);
    try {
      const fresh = await openScene(page, root), reload = await openScene(page, root, true);
      const initial = await page.evaluate(snapshot);
      if (candidate) assert.equal(await page.inputValue('#renderBudget'), 'balanced');
      const drag = await orbit(page);
      assert.ok(drag.camera.yaw < initial.camera.yaw && drag.camera.pitch > initial.camera.pitch);
      samples.push({fresh, reload, initial, drag});
    } finally { await page.close() }
  }
  return {samples, frames:summary(samples.flatMap(s=>s.drag.frames)), runMedians:summary(samples.map(s=>s.drag.stats.p50))};
}

async function tiers(page) {
  const rows = [];
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('air8:draft')));
  const before = await draft();
  assert.equal(before.fans.rear.rpm,1450);
  for (const name of ['low','balanced','high','studio']) {
    await page.selectOption('#renderBudget', name);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const data = await page.evaluate(snapshot);
    // Check the live profile as well as persistence; a view could mutate s
    // without writing localStorage.
    await page.click('#profiles');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#export8')]);
    assert.deepEqual((await json(await file.path())).studio, before);
    await page.click('#close');
    assert.deepEqual(await draft(),before);
    const drags = [];
    for (let i=0; i<runs; ++i) {
      await page.selectOption('#cameraPreset','product');
      drags.push(await orbit(page));
    }
    await page.selectOption('#cameraPreset','product');
    rows.push({name, unchangedProfile:true, ...data, drags, frames:summary(drags.flatMap(x=>x.frames))});
  }
  if (rows[0].resources) assert.equal(new Set(rows.map(x=>x.canvas.join('x'))).size,4,'Identical tier buffers');
  return rows;
}

async function restoreContext(page) {
  return page.evaluate(async () => {
    const canvas = document.querySelector('#view canvas'), gl = canvas.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_lose_context');
    if (!ext) return {status:'BLOCKED'};
    const before = window.sceneResources();
    const event = name => new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(Error(name+' timeout')),15000);
      canvas.addEventListener(name, () => { clearTimeout(timer); resolve() }, {once:true});
    });
    const lost = event('webglcontextlost');
    ext.loseContext();
    await lost;
    const observedLoss = gl.isContextLost();
    await new Promise(requestAnimationFrame);
    const restored = event('webglcontextrestored');
    ext.restoreContext();
    await restored;
    await new Promise(requestAnimationFrame);
    const after = window.sceneResources();
    const ok = observedLoss && !gl.isContextLost() && after.calls>0 && before.triangles===after.triangles;
    return {status:ok?'PASS':'FAIL', observedLoss, before, after};
  });
}

async function stress(page, save) {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({width:1280,height:800});
  await page.selectOption('#renderBudget','low');
  await page.selectOption('#sceneStyle','mount');
  await page.selectOption('#cameraPreset','rear');
  const checkpoint = async count => {
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const {resources,canvas} = await page.evaluate(snapshot);
    return {count, resources, canvas, heapBytes:heap.usedSize, backingBytes:heap.backingStorageSize};
  };
  const measure = async (name, n, operation) => {
    const ms = [], checks = [];
    for (let i=0; i<4; ++i) await operation(i);
    checks.push(await checkpoint(0));
    for (let i=0; i<n; ++i) {
      const t = now();
      await operation(i);
      ms.push(now()-t);
      if ((i+1)%(n/5) === 0) {
        checks.push(await checkpoint(i+1));
        console.log(`${name}: ${i+1}/${n}`);
      }
    }
    const a = checks[0].resources, b = checks.at(-1).resources;
    const stable = a && b ? b.geometries<=a.geometries && b.textures<=a.textures : null;
    await save(name,{ms, stats:summary(ms), checks, stable});
  };
  // An accepted, persisted translation and return. Include dialog, validation,
  // undo bookkeeping and the resulting scene rebuild in each sample.
  await measure('moves',500, i => page.evaluate(async dx => {
    const $ = id => document.getElementById(id);
    document.querySelector('[data-fan="bottom_front"]').click();
    $('mountDetails').open = true;
    $('delta0').value = dx;
    $('delta0').dispatchEvent(new Event('input',{bubbles:true}));
    $('apply').click();
    if ($('dialog').open) throw Error($('error').textContent || $('mountNote').textContent);
    const state = JSON.parse(localStorage.getItem('air8:draft'));
    const xyz = state.mounts?.bottom_front ?? [0,0,0];
    if (String(xyz) !== `${dx},0,0` || state.fans.rear.rpm!==1450) throw Error(`Wrong move: ${xyz}`);
    await new Promise(requestAnimationFrame);
  }, i%2 ? 0 : 15));

  const [x,y] = await page.evaluate(() => {
    const [u,v] = window.sceneSlot('rear');
    const c = document.querySelector('#view canvas:last-child'), r = c.getBoundingClientRect();
    if (document.elementFromPoint(r.left+u,r.top+v)!==c) throw Error('Rear slot obscured');
    return [r.left+u,r.top+v];
  });
  await measure('selections',1000, async () => {
    await page.mouse.click(x,y);
    await page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      dialog?.querySelector('[data-pick="rear"]')?.click();
      if (dialog?.querySelector('#target')?.value !== 'rear') throw Error('Rear fan pick missed');
      dialog.querySelector('#close').click();
    });
  });
  const styles = ['classic','product','flow','mount'];
  await measure('switches',40,i => page.selectOption('#sceneStyle',styles[i%styles.length]));
}

async function describe(root) {
  const data = await readFile(app(root));
  return {bytes:data.length, sha256:hash(data), profileSha256:hash(await readFile(profile(root)))};
}

function solveStats(rows) {
  // A GPU fallback must never be averaged into GPU timings.
  return Object.fromEntries([...new Set(rows.map(x=>x.backend))].map(name => {
    const group = rows.filter(x=>x.backend===name);
    return [name, {coldMs:summary(group.map(x=>x.ms)), cachedMs:summary(group.flatMap(x=>x.cachedMs))}];
  }));
}

// The two product presets have different yaw/pitch. Also exercise the shared
// side preset with identical displacement in CSS pixels on both HTML files.
async function followup(result, root, baselineRoot, studio) {
  const browser = await chromium.launch({channel:'chrome', args:result.environment.renderArgs});
  try {
    assert.equal(browser.version(),result.environment.chrome);
    const paired = {started:new Date().toISOString(), baseline:[], candidate:[]};
    for (const [name,dir] of [['baseline',baselineRoot],['candidate',root]]) {
      if (!dir) continue;
      const page = await editor(browser,result.errors);
      await openScene(page,dir);
      for (let i=0; i<runs; ++i) {
        await page.click('#side');
        const initial = await page.evaluate(() => window.sceneCamera());
        const drag = await orbit(page,true);
        assert.deepEqual(initial,{yaw:0,pitch:0,zoom:1});
        assert.ok(Math.abs(drag.camera.yaw+3.6)<.001 && Math.abs(drag.camera.pitch-.48)<.001);
        paired[name].push({initial,...drag});
      }
      if (name==='candidate') {
        await page.click('#energyReport');
        await page.locator('dialog[open] details summary').first().click();
        const energy = await page.locator('dialog[open] .body').innerText();
        assert.match(energy,/CPU \/ GPU/);
        await page.click('#close');
        await page.click('#volumeLab');
        const status = async () => {
          await page.waitForSelector('#sliceOptions:not([hidden])');
          return page.innerText('#progress');
        };
        const auto = await status();
        const gridOptions = await page.locator('#quality option').allTextContents();
        const fields = await page.locator('#quantity option').allTextContents();
        await page.selectOption('#quantity','1');
        const range = await page.locator('#minimum,#maximum').allTextContents();
        await page.check('#forceCPU');
        const forced = await status();
        assert.match(forced,/CPU.*160/);
        await page.evaluate(() => {
          const quality = document.querySelector('#quality');
          for (const res of [48,32]) {
            quality.value = res;
            quality.dispatchEvent(new Event('change'));
          }
        });
        const last = await status();
        await page.evaluate(() => new Promise(requestAnimationFrame));
        assert.match(last,/Önbellek.*32 × 32 × 19.*160/);
        assert.equal(await page.innerText('#progress'),last);
        const {ledger} = await import(pathToFileURL(join(studio,'validation.js')));
        const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('air8:draft')));
        const merged = ledger(draft);
        const estimated = ledger({...draft,twin:{...draft.twin,source:0}});
        result.thermalUI = {auto, forced, gridOptions, fields, range, cpu48Then32:last,
          merged, estimated,
          energy:energy.split('Analitik kontroller')[0].trim().split('\n')};
      }
      await page.close();
    }
    if (baselineRoot) paired.delta = comparison(paired.baseline.flatMap(x=>x.frames),paired.candidate.flatMap(x=>x.frames));
    result.sideView = {...paired, finished:new Date().toISOString()};
  } finally { await browser.close() }
}

async function main(args) {
  const supplement = args[0] === '--followup';
  if (supplement) args.shift();
  const prepare = args[0] === '--prepare';
  if (prepare) args.shift();
  const [root, source, output, baselineJson, baselineRoot] = args;
  if (!root || !source || (!prepare && !output)) throw Error(
    'Usage: node portable/bench-rc8.mjs [--prepare] <portable-dir> <merged-studio> <output.json> [rc8-before/browser.json] [rc8-base]');
  const studio = resolve(source), s = (await json(profile(root))).studio;
  assert.equal(s.fans.rear.rpm,1450);
  const {previewMount, assess} = await import(pathToFileURL(join(studio,'compatibility.js')));
  const {validate} = await import(pathToFileURL(join(studio,'engine.js')));
  const checked = validate(structuredClone(s));
  const reject = assess(previewMount(checked,'bottom_front',[-2,0,0]).next).findings[0];
  assert.equal(assess(previewMount(checked,'bottom_front',[15,0,0]).next).status,'PASS');
  const code = await bundleSolver(studio);
  const volume = pathToFileURL(join(studio,'volume.js')).href;
  assert.equal(typeof (await import(volume)).simulate, 'function');
  const archived = baselineJson ? await json(baselineJson) : null;
  if (archived) {
    assert.equal(archived.samples.length,runs);
    assert.equal(summary(archived.samples.flatMap(x=>x.frames)).n,90);
    assert.deepEqual(archived.errors,[]);
  }
  if (baselineRoot) assert.deepEqual((await json(profile(baselineRoot))).studio,s,'O11D profile drift');
  const inputs = {seed, runs, resolution, rearRPM:s.fans.rear.rpm, case:s.case, solverSha256:hash(code),
    move:{slot:'bottom_front', dxMm:[15,0], rejectedDxMm:-2, reject},
    profileSha256:hash(await readFile(profile(root))), baseline:baselineRoot ? await describe(baselineRoot) : null};
  if (prepare) return console.log('Prepared (no browser, no solve)', inputs);
  if (supplement) {
    const data = await json(output);
    assert.ok(data.complete);
    assert.deepEqual(data.inputs,inputs);
    assert.deepEqual(data.candidate,await describe(root));
    await followup(data,root,baselineRoot,studio);
    assert.deepEqual(data.errors,[]);
    return writeFile(output,publicReport(data));
  }

  const result = {started:new Date().toISOString(), inputs, candidate:await describe(root),
    environment:{node:process.version, headless:true, offline:true, reducedMotion:true},
    errors:[], node:[], browserSolves:[], stress:{}};
  const save = async () => writeFile(output,publicReport(result));
  try {
    // Fresh import isolates the six-entry cache without perturbing RPM or grid.
    for (let i=-1; i<runs; ++i) {
      const api = await import(`${volume}?sample=${i}`);
      const row = await solveRun({s,resolution,api,auto:false});
      if (i<0) result.nodeWarmup = row.cpu;
      else result.node.push(row.cpu);
    }
    result.nodeStats = solveStats(result.node);
    await save();
    console.log('Node CPU + cache complete');
    if (archived) {
      const software = await chromium.launch({channel:'chrome',args:swift});
      try { result.styleReplay = await replay(software,root,result.errors,archived) }
      finally { await software.close() }
      await save();
    }
    let browser = await chromium.launch({channel:'chrome'});
    try {
      result.environment.chrome = browser.version();
      for (let i=-1; i<runs; ++i) {
        const data = await compareSolvers(browser,code,s);
        if (i<0) result.browserWarmup = data;
        else result.browserSolves.push(data);
        if (!data.agrees) result.errors.push(`Solver comparison failed: ${data.relativeL1}`);
      }
      result.browserStats = {cpu:solveStats(result.browserSolves.map(x=>x.cpu)),
        auto:solveStats(result.browserSolves.map(x=>x.auto))};
      await save();
      console.log('Browser CPU + automatic backend complete');
      const probe = await editor(browser,result.errors);
      await openScene(probe,root);
      result.environment.defaultRender = await probe.evaluate(snapshot);
      await probe.close();
      result.environment.renderArgs = [];
      if (!result.environment.defaultRender.resources) {
        await browser.close();
        browser = await chromium.launch({channel:'chrome',args:swift});
        result.environment.renderArgs = swift;
      }
      if (baselineRoot) {
        result.baseline = await measureEditor(browser,baselineRoot,result.errors,false);
        await save();
      }
      result.editor = await measureEditor(browser,root,result.errors,true);
      if (result.baseline) {
        const a = result.baseline.samples, b = result.editor.samples;
        const compare = fn => comparison(a.flatMap(fn),b.flatMap(fn));
        result.delta = {bytesPercent:100*(result.candidate.bytes/inputs.baseline.bytes-1),
          fresh:compare(x=>x.fresh.ready), reload:compare(x=>x.reload.ready),
          firstClick:compare(x=>x.fresh.firstClick), scene:compare(x=>x.fresh.scene),
          drag:compare(x=>x.drag.frames), sameRenderer:null};
      }
      await save();
      console.log('2560×1440 orbit complete');
      const page = await editor(browser,result.errors);
      await openScene(page,root);
      result.tiers = await tiers(page);
      result.context = await restoreContext(page);
      if (result.context.status==='FAIL') result.errors.push('Context did not recover');
      await save();
      await page.close();
      const load = await editor(browser,result.errors,1280,800);
      await openScene(load,root);
      await stress(load,async (name,data) => {
        result.stress[name] = data;
        if (data.stable===false) result.errors.push(`${name}: renderer resource counts increased`);
        await save();
      });
      await load.close();
    } finally { await browser.close() }
    await followup(result,root,baselineRoot,studio);
    result.complete = true;
  } catch (error) {
    result.errors.push(error.message);
    throw error;
  } finally {
    result.finished = new Date().toISOString();
    await save();
  }
  assert.deepEqual(result.errors, []);
}

function publicRender(snapshot) {
  // Legacy snapshots can include a renderer name and a raw GL version string.
  const numbers = (values, keys) => values == null ? values :
    Object.fromEntries(keys.filter(k => Number.isFinite(values[k])).map(k => [k,values[k]]));
  const render = numbers(snapshot, ['dpr','heap']);
  for (const key of ['viewport','canvas']) {
    const size = snapshot[key];
    if (Array.isArray(size) && size.length === 2 && size.every(Number.isFinite)) render[key] = size;
  }
  if (snapshot.backend === '2D') render.backend = '2D';
  else if (typeof snapshot.backend === 'string' && /^WebGL\s*2\b/i.test(snapshot.backend)) render.backend = 'WebGL2';
  render.resources = numbers(snapshot.resources, ['geometries','textures','programs','calls','triangles','lines','points']);
  render.camera = numbers(snapshot.camera, ['yaw','pitch','zoom']);
  return render;
}

export function publicReport(data) {
  const omit = /^(renderer|vendor|vendorId|architecture|device|description|features|devices|deviceId|driverVersion|driverVendor|subSysId|logicalCpus|memoryBytes|power|background|hostname|os)$/i;
  const {fixture, overallCpuBusyPercent, defaultRender} = data.environment;
  const environment = Object.fromEntries(['node','headless','offline','reducedMotion','chrome','renderArgs']
    .filter(k => Object.hasOwn(data.environment,k)).map(k => [k,data.environment[k]]));
  if (typeof fixture === 'string') environment.fixture = fixture;
  if (Number.isFinite(overallCpuBusyPercent)) environment.overallCpuBusyPercent = overallCpuBusyPercent;
  if (defaultRender) environment.defaultRender = publicRender(defaultRender);
  return JSON.stringify({...data,environment}, function(k,v) {
    // --followup compares the complete mount finding, not an adapter description.
    const mountDescription = k === 'description' && this === data.inputs?.move?.reject && typeof v === 'string';
    if (omit.test(k) && !mountDescription) return undefined;
    if (typeof v !== 'string') return v;
    // Keep the offline violation and protocol, not private hosts, paths or tokens.
    const text = v.replace(/(https?:\/\/)\S+/gi, '$1[redacted]');
    return /(?:\b[a-z]:[\\/]|\/home\/|\/Users\/|file:\/\/)/i.test(text) ? '[local]' : text;
  },2)+'\n';
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await main(process.argv.slice(2));
