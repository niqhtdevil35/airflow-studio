import { solve, db, copy, validate, slots } from './engine.js';
import { layout } from './design.js';
import { assess, clearance, selectPart } from './compatibility.js';
import { extended, quick } from './hardware.js';
import {simulate} from './volume.js';
export const criteria = ['CPU', 'GPU', 'Hava dengesi', 'Sessizlik', 'Toz koruması', 'Fan verimi'];
export const weights = [3, 3, 1, 1, 1, 1];
export function score(r, w = weights) {
  const power = Object.values(r.fans).reduce(
    (sum, f) => sum + (f.paired ? 2 : 1) * (f.rpm / db.fan[f.model].max_rpm) ** 3,
    0,
  );
  const values = [
    ...['cpuT', 'gpuT'].map(
      (k, i) =>
        (100 * (r.caps[i] - r[k])) / (r.caps[i] - 35) -
        100 * (1 - [r.w, r.g][i] / (r.requested[i] || 1)) * (r.requested[i] ? 1 : 0),
    ),
    !r.input || !r.output ? 0 : 100 - 24 * Math.abs(r.p - 0.25),
    150 - 2.7 * r.noise,
    100 - r.dust,
    (Math.max(r.input, r.output) / (1 + power)) * 2.2,
  ].map((v) => Math.max(0, Math.min(100, Math.round(v))));
  return {
    values,
    total: Math.round(
      values.reduce((t, v, i) => t + v * w[i], 0) /
        Math.max(
          1,
          w.reduce((t, v) => t + v, 0),
        ),
    ),
  };
}
export function gpuGap(s,g=layout(s),r){
  if(g.gpuMount)return {axis:2,sign:1,mm:g.gpuMount.measurements.min,label:'yan cam',feeding:false};
  r??=solve(s);
  const axis=g.frontCard?0:s.design.vertical?2:1, sign=axis===1?-1:1;
  const face=g.gpu.p[axis]+sign*g.gpu.size[axis]/2;
  let result={axis,sign,mm:sign*([g.D,g.floor,g.W][axis]-face),label:['ön sınır','taban','yan sınır'][axis],feeding:false};
  for(const b of [...g.occupied,...g.tanks,g.cpu,g.supply,g.board,...g.ram,g.vrm].filter(Boolean)){
    if(!b.p.every((v,i)=>i===axis||Math.abs(v-g.gpu.p[i])<(g.gpu.size[i]+b.size[i])/2))continue;
    const delta=sign*(b.p[axis]-face),mm=delta-b.size[axis]/2;
    if(delta<0||mm>=result.mm)continue;
    const fan=r.fans[b.key];
    result={axis,sign,mm,label:slots[b.key]??b.label,feeding:!!fan?.rpm&&fan.dir*b.normal[axis]*sign<0};
  }
  return result;
}
export function diagnosis(s, r) {
  const issues = [],
    g = layout(s),
    d = s.design;
  if (g.collisions.length)
    issues.push('Çakışma: ' + g.collisions.join(', ') + '. Yerleşimde ölçüleri kontrol edin.');
  if (extended(s)) issues.push(...clearance(s, g).issues);
  if (!r.input || !r.output) issues.push('Giriş veya egzoz fanı eksik. Karşılıklı iki paneli deneyin.');
  if (r.p < -0.25)
    issues.push('Negatif basınç filtresiz açıklıklardan hava çekebilir. Giriş debisini artırmayı deneyin.');
  const upper = r.fans.front_high ?? r.fans.side_high;
  if (upper?.dir === 1 && upper.rpm && r.fans.top_front?.dir === -1 && r.fans.top_front.rpm)
    issues.push('Üst ön egzoz, taze havayı CPU’ya ulaşmadan çekebilir. Üst fan kapalıyken karşılaştırın.');
  const gap=gpuGap(s,g,r);
  if(gap.mm!==null&&gap.mm<24)issues.push(`GPU emişi · ${gap.label}: ${gap.mm.toFixed(1)} mm. ${gap.feeding?'Besleme fanı; çerçeve ve türbülans etkisini kontrol edin.':'Engel açıklığını kontrol edin.'} 24 mm uygulama içi uyarı eşiğidir.`);
  if (r.limited || r.cpuT > r.caps[0] || r.gpuT > r.caps[1])
    issues.push(
      `Isıl sınır riski: talep ${r.requested.join(' / ')} W, hesaplanan ${r.w} / ${r.g} W. Soğutmayı artırın.`,
    );
  if (r.unstable)
    issues.push('Sıcaklık eğrisi dengelenmedi. Durdurma eşiğini düşürün veya eğriyi yumuşatın.');
  if (d.dirty > 45) issues.push('Filtre kirliliğini azaltarak hava debisini karşılaştırın.');
  return issues;
}
function cost(r, goal) {
  return (
    (goal === 'cpu' ? 3 : 1) * r.cpuT +
    (goal === 'gpu' ? 3 : 1) * r.gpuT +
    r.noise * (goal === 'quiet' ? 1.5 : 0.2) +
    r.dust * (goal === 'dust' ? 1 : 0.15) +
    Math.abs(r.p - 0.2) +
    2 * (r.requested[0] + r.requested[1] - r.w - r.g)
  );
}
// Search occupied slots and orientations. Keep every existing fan and its curve;
// Only skip permutations of identical inventory records.
export async function place(s, counts, lock, maxNoise, goal, progress, signal) {
  signal.throwIfAborted();
  const finalists=[];
  const pool = {},
    keys = [],
    trial = copy(s);
  let best = null,
    value = Infinity,
    count = 0;
  for (const [key, f] of Object.entries(s.fans)) {
    if (f.rad || f.locked || lock.includes(key) || key === 'aux') continue;
    const size = db.fan[f.model].size;
    if(![120,140].includes(size))continue;
    keys.push(key);
    pool[size] ??= [];
    if (f.dir) pool[size].push(f);
  }
  for (const size of [120, 140]) {
    const list = (pool[size] ??= []),
      n = counts[size];
    if (!Number.isInteger(n) || n < 0 || n > keys.filter((k) => db.fan[s.fans[k].model].size === size).length)
      throw Error(`${size} mm adedi kullanılabilir yuvalarla uyuşmuyor.`);
    list.length = Math.min(n, list.length);
    while (list.length < n)
      list.push({ model: 'standard_' + size, dir: 1, rpm: 1200, rad: false, pwm: false });
    pool[size] = list;
  }
  const used = { 120: 0, 140: 0 };
  function* visit(i) {
    if (i === keys.length) {
      if (used[120] === counts[120] && used[140] === counts[140]) yield trial;
      return;
    }
    const k = keys[i],
      f = s.fans[k],
      size = db.fan[f.model].size;
    trial.fans[k] = { ...f, dir: 0 };
    yield* visit(i + 1);
    if (used[size] >= counts[size]) return;
    const row=pool[size],seen=new Set(),j=used[size]++;
    for(let n=j;n<row.length;n++){
      const id=JSON.stringify(row[n]);if(seen.has(id))continue;seen.add(id);
      [row[j],row[n]]=[row[n],row[j]];
      for(const dir of [1,-1]){trial.fans[k]={...row[j],dir};yield* visit(i+1)}
      [row[j],row[n]]=[row[n],row[j]];
    }
    used[size]--;
  }
  let last = performance.now();
  for (const x of visit(0)) {
    if(performance.now()-last>35){progress(count);await new Promise(done=>setTimeout(done,0));signal.throwIfAborted();last=performance.now()}
    if (assess(x).issues.length) continue;
    for (const factor of [0.65, 0.85, 1, 1.15]) {
      const next = { ...x, fans: { ...x.fans } };
      for (const k of keys) {
        const f = x.fans[k];
        if (f.dir && !f.control)
          next.fans[k] = {
            ...f,
            rpm: Math.max(400, Math.min(db.fan[f.model].max_rpm, Math.round(f.rpm * factor))),
          };
      }
      const r = solve(next);
      count++;
      if (r.input > 0 && r.output > 0 && r.noise <= maxNoise && !r.unstable && !r.limited && !Object.values(r.fans).some(f=>f.reverseFlow)) {
        const merit=cost(r,goal);
        if(finalists.length<3||merit<finalists.at(-1).merit){
          const signature=JSON.stringify(next.fans);
          if(!finalists.some(a=>a.signature===signature)){
            finalists.push({profile:copy(next),merit,signature});
            finalists.sort((a,b)=>a.merit-b.merit);finalists.length=Math.min(3,finalists.length);
          }
        }
        if(merit<value){value=merit;best=copy(next)}
      }
      if (performance.now() - last > 35) {
        progress(count);
        await new Promise((done) => setTimeout(done, 0));
        signal.throwIfAborted();
        last = performance.now();
      }
    }
  }
  if (!best)
    throw Error('Koşulları sağlayan düzen yok. Fan sayısı, gürültü sınırı ve çakışmaları kontrol edin.');
  // Compare local approach flow separately; this dimensionless field is not a
  // calibrated temperature model. Never mix its values into the SI score.
  const comparison=[];
  for(const {profile,merit} of finalists){
    signal.throwIfAborted();
    const grid=await simulate(profile,32,()=>progress(count),signal,true);
    const geo=layout(profile),{axis,sign}=gpuGap(profile,geo);
    let flow=0,heat=0,cells=0;
    const plane=Math.floor((geo.gpu.p[axis]+sign*geo.gpu.size[axis]/2)/grid.cell[axis])+sign;
    for(let i=0;i<grid.N;i++){
      if(grid.tags[i]&&grid.tags[i]<6)continue;
      const xyz=grid.stride.map((stride,j)=>Math.floor(i/stride)%grid.dims[j]);
      if(xyz[axis]!==plane||xyz.some((n,j)=>j!==axis&&Math.abs((n+.5)*grid.cell[j]-geo.gpu.p[j])>geo.gpu.size[j]/2))continue;
      const q=Math.max(0,-sign*grid.data[i*8+axis]);
      flow+=q;heat+=q*grid.data[i*8+3];cells++;
    }
    comparison.push({merit,speed:cells?flow/cells:null,heat:flow?heat/flow:null});
  }
  signal.throwIfAborted();
  const uncertain=comparison.length>1&&comparison[1].merit-value<=Math.max(.5,.01*Math.abs(value));
  return { best: validate(best), count, comparison, uncertain };
}
export function shop(s, prices, budget, goal, enclosure, casePrice) {
  const base = solve(s),
    items = [];
  for (const [k, f] of Object.entries(s.fans))
    for (const [id, m] of quick('fan', Object.keys(prices))) {
      if (
        f.locked || m.size !== db.fan[f.model].size ||
        (f.dir && id === f.model) ||
        prices[id] * (f.rad && s.design.pushPull ? 2 : 1) > budget ||
        !(prices[id] > 0)
      )
        continue;
      for (const dir of f.dir ? [f.dir] : [1, -1]) {
        const x = copy(s);
        x.fans[k] = { dir, rad: f.rad, model: id, rpm: Math.min(f.rpm, m.max_rpm), pwm: false };
        if (assess(x).issues.length) continue;
        const r = solve(x);
        const paired = f.rad && s.design.pushPull;
        const title = paired ? `${slots[k]} · 2 × ${m.name}` : undefined;
        items.push({
          k,
          id,
          title,
          x,
          r,
          price: prices[id] * (paired ? 2 : 1),
          benefit: cost(base, goal) - cost(r, goal),
        });
      }
    }
  if (db.cooler[s.cooler].type === 'aio' && !s.design.pushPull) {
    const x = copy(s);
    x.design.pushPull = true;
    const rad = Object.values(x.fans).filter((f) => f.rad),
      price = rad.reduce((total, f) => total + prices[f.model], 0);
    if (rad.every((f) => prices[f.model] > 0) && price <= budget && !assess(x).issues.length) {
      const r = solve(x);
      items.push({
        title: 'Push–pull · ' + rad.length + ' ek fan',
        price,
        x,
        r,
        benefit: cost(base, goal) - cost(r, goal),
      });
    }
  }
  if (
    enclosure &&
    Object.hasOwn(db.case, enclosure) &&
    enclosure !== s.case &&
    casePrice > 0 &&
    casePrice <= budget
  ) {
    const x = selectPart(copy(s),'case',enclosure,null,s.frontRad,!!(s.twin&&db.case[enclosure].limits&&!db.case[enclosure].step));
    for (const [k, f] of Object.entries(x.fans))
      if (!f.rad && (!s.fans[k] || s.fans[k].model !== f.model || s.fans[k].rad)) f.dir = 0;
    try {
      validate(x);
      if (!assess(x).issues.length) {
        const r = solve(x);
        items.push({
          title: 'Kasa · ' + db.case[enclosure].name,
          price: casePrice,
          x,
          r,
          benefit: cost(base, goal) - cost(r, goal),
        });
      }
    } catch {
      /* incompatible case */
    }
  }
  return items.sort((a, b) => b.benefit - a.benefit || a.price - b.price);
}
export function calibrate(s, records) {
  const x = copy(s);
  delete x.calibration;
  const samples = records.map(([t, u, w, g]) => {
    if (
      ![t, u, w, g].every(Number.isFinite) ||
      t < s.room ||
      t > 130 ||
      u < s.room ||
      u > 130 ||
      w < 10 ||
      w > 400 ||
      g < 10 ||
      g > 700
    )
      throw Error('CPU ve GPU sıcaklıkları ile güçlerini kontrol edin. En az 10 W gerekli.');
    const r = solve({ ...x, load: 4, cpuW: w, gpuW: g, design: { ...x.design, limit: false } });
    return [
      [t - r.cpuT, w],
      [u - r.gpuT, g],
    ];
  });
  if (!samples.length) throw Error('Ölçüm gerekli.');
  x.calibration = [0, 1].map(
    (i) => samples.reduce((a, v) => a + v[i][0] * v[i][1], 0) / samples.reduce((a, v) => a + v[i][1] ** 2, 0),
  );
  return validate(x);
}
