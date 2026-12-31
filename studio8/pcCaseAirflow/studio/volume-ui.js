import { simulate, trace, dustTest, predict, scaled, fieldErrors,sampleInlets } from './volume.js';
import {slots} from './engine.js';
import { layout } from './design.js';
const $ = (id) => document.getElementById(id);
const names = ['Hız', 'Isı artışı', 'Basınç', 'Girdap', 'Durgun alan', 'Öne taşınan ısı göstergesi'];
function color(t,mode) {
  const stops = mode===2?[[55,125,213],[126,177,211],[232,235,229],[225,159,95],[185,74,26]]:
    mode===1?[[68,1,84],[59,82,139],[33,145,140],[94,201,98],[253,231,37]]:[
      [12, 25, 57],
      [27, 113, 202],
      [27, 216, 205],
      [253, 209, 87],
      [255, 87, 55],
    ],
    v = Math.max(0, Math.min(3.999, t * 4)),
    i = Math.floor(v);
  return `rgb(${stops[i].map((x, j) => Math.round(x + (stops[i + 1][j] - x) * (v - i))).join(',')})`;
}
export function fieldValue(g, i, mode) {
  const { data: a, stride } = g,
    k = 8 * i,
    speed = Math.hypot(a[k], a[k + 1], a[k + 2]);
  if (mode === 0) return speed;
  if (mode === 1) return a[k + 3];
  if (mode === 2) return a[k + 4];
  if (mode === 3) {
    const diff = (j, b) => ((a[k + j + 8 * stride[b]] ?? 0) - (a[k + j - 8 * stride[b]] ?? 0)) * 0.5;
    return Math.hypot(diff(2, 1) - diff(1, 2), diff(0, 2) - diff(2, 0), diff(1, 0) - diff(0, 1));
  }
  if (mode === 4) return speed < 0.005 ? 1 : 0;
  return a[k] > 0 ? a[k + 3] * a[k] : 0;
}
function overlay(g, paths, kind, stats) {
  function paint(ctx, project, time) {
    let visible=0;
    const w=ctx.canvas.clientWidth,h=ctx.canvas.clientHeight;
    for (const [j, path] of paths.entries()) {
      if (path.length < 2) continue;
      const end = Math.floor((time * 38 + j * 17) % path.length);
      const source=paths.keysByFan?.[j];
      ctx.strokeStyle = kind === 'smoke' ? '#d7e6ff' : kind === 'dust' ? '#ffc765' : `hsl(${170+Object.keys(slots).indexOf(source)*37} 85% 68%)`;
      ctx.globalAlpha = kind === 'smoke' ? 0.17 : 0.55;
      ctx.lineWidth = kind === 'smoke' ? 4 : 1.5;
      ctx.beginPath();
      let last,shown=false;
      for (
        let t = kind === 'lines' ? 0 : Math.max(0, end - 8);
        t <= (kind === 'lines' ? path.length - 1 : end);
        t++
      ) {
        const q = project(path[t].map((v, b) => v * g.cell[b]));
        if(q)ctx.lineTo(...q);else {ctx.stroke();ctx.beginPath()}
        if(stats&&last&&q&&!shown&&q[0]>=0&&q[0]<w&&q[1]>=0&&q[1]<h&&
           Math.hypot(last[0]-q[0],last[1]-q[1])>=1)shown=true;
        last=q;
      }
      ctx.stroke();
      if(shown)visible++;
    }
    if(stats)paint.stats={...stats,visible};
  }
  return paint;
}
export function volumeUI({ s, modal, view, backdrop, markField, apply }) {
  const collisions = layout(s).collisions;
  if (collisions.length) {
    modal(
      '3B akış · Yerleşimi kontrol edin',
      `<p class="warm">${collisions.join(', ')}</p><p>Önce Tasarım → Yerleşim ekranında çakışmaları giderin.</p>`,
    );
    return;
  }
  modal(
    '3B termal akış',
    `<div class="choices"><select aria-label="Ağ kalitesi" id="quality"><option value="32">Hızlı · 32</option><option value="48">Dengeli · 48</option><option value="64">Ayrıntılı · 64</option><option value="96">Yüksek · 96</option></select><button class="sub" id="resolve">Yeniden çöz</button></div>
    <div class="row"><label><input id="forceCPU" type="checkbox"> Yalnızca CPU</label><button class="sub" id="cancelJob">İptal</button></div>
    <p id="progress" role="status"></p><progress id="completion" max="1" value="0"></progress>
    <div id="sliceOptions" hidden><div class="choices"><select id="axis" aria-label="Kesit ekseni"><option value="2">Z · Yan</option><option value="0">X · Ön</option><option value="1">Y · Üst</option></select><select id="quantity" aria-label="Alan">${names.map((n, i) => `<option value="${i}">${n}</option>`).join('')}</select></div>
    <label>Kesit <b id="location"></b><input id="position" type="range" min="0"></label>
    <label><input type="checkbox" id="fixedScale"> Sabit renk aralığı · A/B (birimsiz)</label>
    <canvas id="heatmap" aria-label="Kesit üzerinde duman kaynağı seçin"></canvas>
    <div class="row"><small id="minimum"></small><div class="heatkey" id="fieldKey"></div><small id="maximum"></small></div>
    <div class="choices"><label><input type="checkbox" id="vectors" checked> Vektörler</label><label>Opaklık<input id="opacity" type="range" min="10" max="100" value="95"></label></div>
    <p id="probe">Dumanın çıkış noktasını kesitte seçin.</p>
    <div class="choices"><label>Giriş<select id="traceSource"><option value="">Tümü · debi payı</option>${Object.keys(slots).filter(k=>s.fans[k]?.dir===1).map(k=>`<option value="${k}">${slots[k]}</option>`).join('')}</select></label><label><input type="checkbox" id="repeatTrace" checked> Sabit tohum · 77</label></div>
    <p>Sabit, birimsiz hız alanında izler. Hareket, zamana bağlı bir çözüm göstermez.</p>
    <div class="choices"><select id="kind" aria-label="3B iz türü"><option value="smoke">Sanal duman</option><option value="lines">Akış çizgileri</option><option value="particles">Hava parçacıkları</option><option value="dust">Çöken toz</option></select><button class="primary" id="project">Kasada izle</button></div>
    <details><summary>Toz birikimi ve filtre yükü</summary><label>Süre · gün <input type="range" id="dustDays" min="1" max="365" value="${s.design.days}"></label><div id="dustResults"></div><button id="clog" class="sub">Kirlenmeyi profile uygula</button></details>
    <details><summary>Makine öğrenmesi · fan hızını tara</summary><p>Bu profilde tüm fanların azami devrinin %20, 40, 60, 80 ve 100’ünde beş alan çözülür. Çekirdek regresyonu ara hızdaki alanı tahmin eder. Kontrol eğrileri tarama sırasında devre dışıdır.</p>
    <button class="sub" id="train">Beş örneği hesapla</button><div id="modelSlider" hidden><label>Devir <b id="predicted"></b><input id="predict" type="range" min="20" max="100" value="65"></label>
    <button type="button" id="verifyField" class="sub">Aynı hızda 3B çözümle karşılaştır</button><p id="comparisonResult" role="status"></p></div></details></div>
    <p>Deneysel, birimsiz alanlar · Renk aralığı her kesitte yenilenir. Durgun: hız &lt; 0,005. Öne taşınan ısı yalnız +X yönünü kapsar. Bu göstergeler fiziksel ölçüm değildir.</p>`,
    true,
  );
  let g,
    bank = [],
    start,
    active = s,
    job = null;
  const canvas = $('heatmap'),
    ctx = canvas.getContext('2d'),
    axis = $('axis'),
    pos = $('position'),
    options = $('sliceOptions'),
    info = $('progress');
  $('dialog').addEventListener('close', () => job?.abort(), { once: true });
  const cancel = $('cancelJob'),
    verify = $('verifyField'),
    report = $('comparisonResult');
  cancel.onclick = () => {
    job?.abort();
    cancel.hidden = true;
    verify.disabled = false;
    if (options.hidden) info.textContent = 'Hesap iptal edildi.';
    else report.textContent = 'Karşılaştırma iptal edildi.';
  };
  function axes() {
    return [
      [2, 1, 0],
      [0, 2, 1],
      [0, 1, 2],
    ][+axis.value];
  }
  function point(x, y) {
    const p = [];
    axes().forEach((a, j) => (p[a] = Math.max(0, Math.min(g.dims[a] - 0.0001, [x, y, +pos.value + 0.5][j]))));
    return p;
  }
  function draw() {
    const [a, b, c] = axes(),
      w = g.dims[a],
      h = g.dims[b],
      q = +$('quantity').value;
    $('location').textContent = `${Math.round((+pos.value + 0.5) * g.cell[c])} mm · ${'XYZ'[c]}`;
    canvas.width = w * 14;
    canvas.height = h * 14;
    const pixels = [];
    let lo = 0,
      hi = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = g.at(point(x, y)),
          v = fieldValue(g, i, q),
          tag = g.tags[i];
        if (!tag) {
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
        pixels.push({ x: x * 14, y: (h - 1 - y) * 14, i, v, tag });
      }
    if($('fixedScale').checked){lo=q===2?-.1:0;hi=[.2,1,.1,.1,1,.1][q]}
    if(q===2){hi=Math.max(-lo,hi,1e-6);lo=-hi;}
    $('fieldKey').style.background=`linear-gradient(90deg,${[0,.25,.5,.75,1].map(t=>color(t,q))})`;
    $('minimum').textContent = lo.toFixed(3);
    $('maximum').textContent = hi.toFixed(3);
    for (const { x, y, v, tag } of pixels) {
      ctx.fillStyle =
        tag > 0 && tag < 5 ? '#384454' : tag >= 6 ? '#91fcff' : color((v - lo) / (hi - lo || 1),q);
      ctx.fillRect(x, y, 14, 14);
    }
    canvas.style.opacity = $('opacity').value / 100;
    if ($('vectors').checked)
      for (const { x, y, i, tag } of pixels) {
        if (tag || x % 42 || y % 42) continue;
        const u = g.data[8 * i + a],
          v = g.data[8 * i + b];
        if (Math.hypot(u, v) < 0.002) continue;
        ctx.save();
        ctx.translate(x + 7, y + 7);
        ctx.rotate(Math.atan2(-v, u));
        ctx.strokeStyle = '#ffffffd9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(9, 0);
        ctx.lineTo(4, 4);
        ctx.moveTo(9, 0);
        ctx.lineTo(4, -4);
        ctx.stroke();
        ctx.restore();
      }
    if (start) {
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(start[a] * 14, (h - start[b]) * 14, 10, 0, 7);
      ctx.stroke();
    }
  }
  function pick(p) {
    const i = g.at(p);
    if (g.tags[i] && g.tags[i] <= 5) {
      $('probe').textContent = 'Katı parça seçildi. Hava bölgesine tıklayın.';
      start = null;
    } else {
      start = p;
      $('probe').textContent =
        `${g.backend} · ${p.map((v, j) => Math.round(v * g.cell[j])).join(' / ')} mm · ${names[+$('quantity').value]} ${fieldValue(g,i,+$('quantity').value).toFixed(3)} (birimsiz)`;
    }
    draw();
  }
  canvas.onclick = (e) => {
    const [a, b] = axes(),
      rect = canvas.getBoundingClientRect();
    pick(
      point(
        ((e.clientX - rect.left) / rect.width) * g.dims[a],
        (1 - (e.clientY - rect.top) / rect.height) * g.dims[b],
      ),
    );
  };
  function reset() {
    const [a, b, c] = axes();
    pos.max = g.dims[c] - 1;
    pos.value = Math.floor(g.dims[c] / 2);
    pick(point(g.dims[a] * 0.76, g.dims[b] * 0.58));
  }
  axis.onchange = reset;
  pos.oninput = () => {
    start = null;
    $('probe').textContent = 'Kaynağı kesitte seçin.';
    draw();
  };
  for (const id of ['quantity', 'vectors', 'opacity','fixedScale']) $(id).oninput = draw;
  $('quantity').oninput=()=>start?pick(start):draw();
  $('project').onclick = () => {
    const kind = $('kind').value,
      paths = [];
    if (kind === 'smoke' && !start) {
      $('probe').textContent = 'Önce kesitte bir hava noktası seçin.';
      return;
    }
    let stats,seed=$('repeatTrace').checked?77:1+Math.floor(Math.random()*2147483645);
    if(kind==='smoke')for(let i=0;i<95;i++){
      const {path}=trace(g,start.map(v=>v+1.7*((seed=seed*16807%2147483647)/2147483647-.5)),0,320);
      if(path.length>2)paths.push(path);
    }else{
      const samples=sampleInlets(g,active,{seed,source:$('traceSource').value,
        settle:kind==='dust'?Math.min(.19,.01*(s.design.microns/20)**2):0});
      paths.push(...samples.paths);paths.keysByFan=samples.keys;
      if(kind==='lines'&&location.hash==='#metrics'){
        const {attempted,starts,valid,rejected}=samples;
        stats={attempted,starts,valid,rejected,seed,backend:g.backend,dims:g.dims};
      }
    }
    if (!paths.length) {
      $('probe').textContent = 'Bu bölgede iz yok. Başka nokta seçin.';
      return;
    }
    view.overlay(overlay(g, paths, kind, stats));
    markField($('kind').selectedOptions[0].textContent + (bank.length ? ' · ML %' + $('predict').value : ''));
    backdrop();
  };
  $('dustResults').parentElement.ontoggle = (e) => {
    if (!e.target.open || !g) return;
    const { mass, total } = dustTest(g, active),
      d = s.design;
    const renderDust = () => {
      const days = +$('dustDays').value,
        scale = days / d.days,
        dirty = Math.min(100, Math.round(d.dirty + ((mass[6] + mass[7]) * scale) / 100));
      $('dustResults').innerHTML =
        `<p>${days} gün · ${d.microns} µm · ${d.density} µg/m³ · ${(total * scale).toFixed(1)} mg giriş. Sabit debi, fanlardan giriş ve yüzeye ilk temas varsayılır. 10 g filtre ve radyatör yükü tam kirlenme kabul edilir.</p>` +
        mass
          .map(
            (v, j) =>
              `<div class="row">${['Askıda', 'Duvar', 'GPU', 'CPU', 'PSU', 'Çıkış', 'Filtre', 'Radyatör'][j]}<progress max="10000" value="${Math.min(10000, v * scale)}"></progress><b>${(v * scale).toFixed(2)} mg</b></div>`,
          )
          .join('');
      $('clog').textContent = `%${dirty} kirlilikle dene`;
      $('clog').onclick = () => apply({ ...s, design: { ...d, dirty, days } });
    };
    $('dustDays').oninput = renderDust;
    renderDust();
  };
  function infer(resetPlane = false) {
    job?.abort();
    cancel.hidden = true;
    verify.disabled = false;
    report.textContent = '';
    const speed = +$('predict').value;
    g = predict(bank, speed);
    active = scaled(s, speed);
    $('predicted').textContent = `%${speed}`;
    info.textContent = `${g.backend} · %${speed} · ${g.dims.join(' × ')}`;
    $('dustResults').parentElement.open = false;
    if (resetPlane) reset();
    else if (start) pick(start);
    else draw();
  }
  $('predict').oninput = () => infer();
  verify.onclick = async () => {
    const speed = +$('predict').value;
    if (speed % 20 === 0) {
      report.textContent = 'Bu hız eğitimde kullanıldı. Bağımsız kontrol için bir ara hız seçin.';
      return;
    }
    job = new AbortController();
    const { signal } = job;
    verify.disabled = true;
    cancel.hidden = false;
    try {
      const ref = await simulate(
        active,
        +$('quality').value,
        (v, engine) => {
          if (!signal.aborted) report.textContent = `${engine} · %${Math.round(v * 100)}`;
        },
        signal,
        $('forceCPU').checked,
      );
      signal.throwIfAborted();
      const diffs = fieldErrors(g, ref).map(
        (v, i) =>
          `${['Hız vektörü', 'Isı artışı', 'Basınç'][i]} ${v === null ? '—' : '%' + (v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 3 })}`,
      );
      report.textContent = `%${speed} devir · ${ref.backend} · Hava hücrelerinde bağıl hata: ${diffs.join(' · ')}. Referans, uygulamanın kendi 3B çözümüdür.`;
    } catch (e) {
      if (!signal.aborted) report.textContent = e.message;
    } finally {
      if (!signal.aborted) {
        verify.disabled = false;
        cancel.hidden = true;
      }
    }
  };
  async function compute(training = false) {
    job?.abort();
    job = new AbortController();
    const signal = job.signal,
      res = +$('quality').value;
    options.hidden = true;
    cancel.hidden = false;
    $('completion').value = 0;
    info.textContent = 'Hesaplama ağı hazırlanıyor…';
    $('modelSlider').hidden = true;
    $('dustResults').parentElement.open = false;
    bank = [];
    active = s;
    try {
      for (const pct of training ? [20, 40, 60, 80, 100] : [null]) {
        const result = await simulate(
          pct ? scaled(s, pct) : s,
          res,
          (v, engine) => {
            if (signal.aborted) return;
            info.textContent = `${engine} · ${training ? `${bank.length + 1}/5 · ` : ''}%${Math.round(v * 100)}`;
            $('completion').value = training ? (bank.length + v) / 5 : v;
          },
          signal,
          $('forceCPU').checked,
        );
        signal.throwIfAborted();
        if (training) bank.push(result);
        else g = result;
      }
      options.hidden = false;
      if (training) {
        $('modelSlider').hidden = false;
        infer(true);
      } else {
        info.textContent += ` · ${g.dims.join(' × ')} · ${res * 5} adım`;
        reset();
      }
    } catch (e) {
      if (!signal.aborted) info.textContent = e.message;
    } finally {
      if (!signal.aborted) cancel.hidden = true;
    }
  }
  $('forceCPU').onchange = $('quality').onchange = $('resolve').onclick = () => compute();
  $('train').onclick = () => compute(true);
  compute();
}
