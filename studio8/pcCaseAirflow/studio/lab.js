import { db, slots, solve, fit, copy, validate, incompatibility } from './engine.js';
import { defaults, gpuTypes, layout, controlDefaults, sources, steps } from './design.js';
import { diagnosis, criteria, weights, score, place, shop, calibrate } from './analysis.js';
import { volumeUI } from './volume-ui.js';
import { importMesh } from './mesh.js';
import { quick } from './hardware.js';
import { selectPart } from './compatibility.js';
const choices = (k, ids) => quick(k, ids.concat(getFavorites()));
function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem('air8:favorites4') ?? localStorage.getItem('air2:favorites4') ?? '[]');
  } catch {
    return [];
  }
}

const $ = (id) => document.getElementById(id);
const num = (k, label, v, min, max, step = 1) =>
  `<label class="field">${label}<input type="number" required id="${k}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`;
const flag = (k, label, v) =>
  `<label><input type="checkbox" id="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
const pick = (k, label, v, options) =>
  `<label class="field">${label}<select id="${k}">${Object.entries(options)
    .map(([id, title]) => `<option value="${id}" ${String(v) === id ? 'selected' : ''}>${title}</option>`)
    .join('')}</select></label>`;
const goals = { balanced: 'Dengeli', cpu: 'CPU', gpu: 'GPU', quiet: 'Sessizlik', dust: 'Toz' };
const read = (id) => {
  const el = $(id);
  if (!el.checkValidity()) throw Error('Aralık dışı değer: ' + el.parentElement.innerText);
  return el.type === 'checkbox' ? el.checked : el.type === 'number' ? el.valueAsNumber : el.value;
};
const error = '<div id="labError" role="alert" class="err"></div>';
const confirmButton = (title = 'Uygula') => error + `<button class="primary" id="applyLab">${title}</button>`;
const run = (fn) => async () => {
  try {
    $('labError').textContent = '';
    await fn();
  } catch (e) {
    if ($('labError') && e.name !== 'AbortError') $('labError').textContent = e.message;
  }
};
const group = (items) => `<div class="labGrid">${items.join('')}</div>`;
const fmt = (v) => Number(v).toFixed(1).replace('.', ',');

export function curveEditor(f) {
  const c = copy(f.control ?? controlDefaults),
    points = c.points;
  $('pwm').parentElement.insertAdjacentHTML(
    'afterend',
    `<details id="controller" ${f.control ? 'open' : ''}><summary>Sıcaklık eğrisi ve fan tepkisi</summary>
    ${flag('enableCurve', 'Sıcaklık eğrisini kullan', !!f.control)}${pick('controlSource', 'Sensör', c.source, sources)}
    <svg id="curvePad" viewBox="0 0 360 175" aria-label="Yatay eksen sıcaklık, dikey eksen hız yüzdesi"></svg>
    <div class="knots">${points.map(([t, v], i) => `<div>${num('pt' + i, '°C', t, 10, 110)}${num('pv' + i, '%', v, 0, 100)}</div>`).join('')}</div>
    ${group(
      [
        ['min', 'En düşük RPM', 3000],
        ['stop', 'Durdur °C · 0 kapalı', 80],
        ['hyst', 'Histerezis °C', 15],
        ['start', 'İlk hareket %', 100],
        ['up', 'Hızlanma s', 30],
        ['down', 'Yavaşlama s', 60],
        ['avoid', 'Rezonans RPM', 3000],
        ['band', 'Kaçınma ± RPM', 500],
      ].map(([k, l, max]) =>
        num('ctl' + k, l, c[k], f.rad && k === 'min' ? 200 : 0, f.rad && k === 'stop' ? 0 : max),
      ),
    )}
    <p>Hız yüzdesi devir sınırına göredir. Denge hesabı eğriyi kullanır. Gecikme, ilk hareket ve histerezis aşağıdaki geçiş testinde uygulanır.</p>
    <b>30 → 80 → 30 °C · 90 saniye</b><svg id="response" viewBox="0 0 360 75"></svg></details>`,
  );
  const pad = $('curvePad');
  let drag;
  function draw() {
    pad.innerHTML = `${[0, 50, 100].map((v) => `<text x="0" y="${149 - 1.3 * v}">${v}%</text><path d="M40 ${145 - 1.3 * v}h300" stroke="#304355"/>`).join('')}
    ${[10, 30, 50, 70, 90, 110].map((t) => `<text x="${t * 3}" y="168">${t}°</text>`).join('')}
    <polyline points="${points.map(([x, y]) => `${10 + 3 * x},${145 - y * 1.3}`).join(' ')}" stroke="currentColor" stroke-width="2" fill="none"/>
    ${points.map(([x, y], i) => `<circle data-i="${i}" cx="${10 + 3 * x}" cy="${145 - y * 1.3}" r="7"/>`).join('')}`;
    const rpm = +$('rpm').value,
      vals = steps(
        { ...f, rpm, control: c },
        Array.from({ length: 90 }, (_, i) => (i < 10 || i >= 50 ? 30 : 80)),
      );
    $('response').innerHTML =
      `<polyline stroke="currentColor" stroke-width="2" fill="none" points="${vals.map((v, i) => `${i * 4},${70 - (64 * v) / rpm}`).join(' ')}"/><text x="4" y="13">${Math.max(...vals)} RPM tepe</text>`;
  }
  function sync() {
    c.source = $('controlSource').value;
    for (const k in c) if ($('ctl' + k)) c[k] = read('ctl' + k);
    points.forEach((p, i) => {
      p[0] = read('pt' + i);
      p[1] = read('pv' + i);
    });
    if (points.some(([t], i) => i && t <= points[i - 1][0])) throw Error('Sıcaklıklar soldan sağa artmalı.');
    if (c.min > +$('rpm').value) throw Error('En düşük RPM, devir sınırını aşamaz.');
    if (c.band && c.avoid - c.band < c.min && c.avoid + c.band > +$('rpm').value)
      throw Error('Kaçınma aralığı tüm devirleri kapsıyor.');
    draw();
  }
  function toggle() {
    const on = $('enableCurve').checked;
    $('pwm').disabled = on;
    if (on) $('pwm').checked = false;
  }
  $('controller').oninput = () => {
    toggle();
    try {
      sync();
      $('error').textContent = '';
    } catch (e) {
      $('error').textContent = e.message;
    }
  };
  pad.onpointerdown = (e) => {
    if (e.target.dataset.i !== undefined) {
      drag = +e.target.dataset.i;
      pad.setPointerCapture(e.pointerId);
    }
  };
  pad.onpointermove = (e) => {
    if (drag === undefined) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(pad.getScreenCTM().inverse());
    $('pt' + drag).value = Math.max(
      (points[drag - 1]?.[0] ?? 9) + 1,
      Math.min((points[drag + 1]?.[0] ?? 111) - 1, Math.round((p.x - 10) / 3)),
    );
    $('pv' + drag).value = Math.min(100, Math.max(0, Math.round((145 - p.y) / 1.3)));
    $('enableCurve').checked = true;
    $('controller').oninput();
  };
  pad.onlostpointercapture = () => (drag = undefined);
  $('rpm').addEventListener('input', draw);
  toggle();
  draw();
  return () => {
    delete f.control;
    if ($('enableCurve').checked) {
      sync();
      f.control = c;
    }
  };
}

export function layoutEditor({ s, modal, apply }) {
  let mesh = s.mesh,skin=s.skin;
  const d = s.design,
    dims = (...args) => args.map(([k, l, min, max]) => num(k, l, d[k], min, max));
  const offsets = (k) =>
    ['x', 'y', 'z'].map((a) => num(k + a, `Δ${a.toUpperCase()} mm`, d[k + a], -400, 400));
  modal(
    'Kasa ve bileşenler',
    `<div class="choices">${pick('enclosure', 'Kasa', s.case, Object.fromEntries(choices('case', [s.case]).map(([k, v]) => [k, v.name])))}${pick('type', 'GPU soğutması', d.type, gpuTypes)}</div>
    <p>Yan görünüm · Sağ taraf ön panel. Parçaları sürükleyin veya merkez ofsetlerini girin. Boyutta 0, şablon ölçüsünü kullanır.</p>
    <svg id="blueprint" aria-label="Milimetre cinsinden kasa yerleşimi"></svg><div id="collision" role="status"></div>
    <h3>GPU</h3>${group([...offsets('g'), ...dims(['length', 'Uzunluk mm', 0, 550], ['thick', 'Kalınlık mm', 0, 120], ['breadth', 'Genişlik mm', 0, 250]), flag('vertical', 'Dikey montaj', d.vertical)])}
    <details><summary>GPU modeli · STL / GLB</summary><p>STL mm, GLB metre · X uzunluk, Y kalınlık, Z genişlik. En çok 30.000 üçgen. 3B akışta üçgenlerin kestiği hücreler katı kabul edilir. Çakışma testi dış kutuyu kullanır.</p><input id="meshFile" aria-label="GPU modeli" type="file" accept=".stl,.glb"><p id="meshNote">${mesh ? 'Özel model yüklü.' : ''}</p><button id="removeMesh" class="sub">Standart modele dön</button></details>
    <h3>CPU soğutucu</h3>${group([...offsets('c'), ...dims(['cpuSize', 'Kenar mm', 0, 200], ['cpuDepth', 'Derinlik mm', 0, 230]), pick('turn', 'Dönüş', d.turn, { 0: '0°', 90: '90°', 180: '180°', 270: '270°' })])}
    <details><summary>Yardımcı fan ve aydınlatma</summary>${group([flag('aux', '120 mm fan', d.aux), flag('rgb', 'Fan ışığı', d.rgb), ...dims(['angle', 'Fan açısı °', -75, 75]), ...offsets('a')])}</details>
    ${db.cooler[s.cooler].type === 'aio' ? flag('pushPull', 'Push–pull · radyatörün iki yüzüne aynı fanları tak', d.pushPull) + pick('radFace', 'Tek sıra fan montajı', s.pull == null ? 'auto' : s.pull ? 'pull' : 'push', { auto: 'Standart · panel tarafı', push: 'Push · radyatöre üfle', pull: 'Pull · radyatörden çek' }) : ''}
    <p>Boyutlar yaklaşık kutulardır. Kırmızı çakışmalarla 3B alan hesabı ve yerleşim araması başlatılmaz. Kasa değişirse yeni yuvalar oluşturulur.</p>${confirmButton()}`,
    true,
  );
  const svg = $('blueprint');
  let drag;
  function next() {
    const x = selectPart(copy(s), 'case', read('enclosure'));
    if ($('radFace')) {
      if (read('radFace') === 'auto') delete x.pull;
      else x.pull = read('radFace') === 'pull';
    }
    for (const k in d)
      if ($(k) && $('dialog').contains($(k))) x.design[k] = k === 'turn' ? +read(k) : read(k);
    if(mesh&&skin)x.skin=skin;else delete x.skin;
    if (mesh) x.mesh = mesh;
    else delete x.mesh;
    fit(x);
    if (incompatibility(x)) throw Error(incompatibility(x));
    return validate(x);
  }
  $('meshFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 8 * 1024 * 1024) throw Error('8 MB sınırı aşıldı.');
      const m = importMesh(await file.arrayBuffer(), /\.glb$/i.test(file.name));
      if (!svg.isConnected) return;
      if (m.size.some((x, i) => x > [550, 120, 250][i]))
        throw Error('Ölçüler veya eksenler uygun değil: ' + m.size.join(' × ') + ' mm');
      mesh = m.data;skin=m.skin;
      ['length', 'thick', 'breadth'].forEach((id, i) => ($(id).value = m.size[i]));
      $('meshNote').textContent = m.size.join(' × ') + ' mm';
      draw();
    } catch (e) {
      if (svg.isConnected) $('meshNote').textContent = e.message;
    }
  };
  $('removeMesh').onclick = () => {
    mesh = null;
    $('meshFile').value = '';
    $('meshNote').textContent = 'Standart model';
    ['length', 'thick', 'breadth'].forEach((id) => ($(id).value = 0));
    draw();
  };
  function draw() {
    try {
      const x = next(),
        { D, H, cpu, gpu, occupied, psu, collisions } = layout(x);
      svg.setAttribute('viewBox', `-5 -5 ${D + 10} ${H + 10}`);
      svg.innerHTML =
        `<rect width="${D}" height="${H}" fill="#0b121c" stroke="#6a7c91" stroke-width="3"/>` +
        [psu, ...occupied, gpu, cpu]
          .map(({ p, size, label }) => {
            const k = { CPU: 'c', GPU: 'g', aux: 'a' }[label],
              color = collisions.some((v) => v.split(/ \/ | · /).includes(label))
                ? '#ff756e'
                : k === 'c'
                  ? '#ff985d'
                  : k
                    ? '#44def0'
                    : '#7896af';
            return `<g transform="translate(${p[0]} ${H - p[1]})" ${k ? `data-part="${k}"` : ''}><rect x="${-size[0] / 2}" y="${-size[1] / 2}" width="${size[0]}" height="${size[1]}" rx="5" stroke="${color}" stroke-width="2" fill="${color}" fill-opacity=".24"/>${k ? `<text fill="white" text-anchor="middle" y="5" font-size="15">${label}</text>` : ''}</g>`;
          })
          .join('');
      $('collision').className = collisions.length ? 'warm' : 'mint';
      $('collision').textContent = collisions.length
        ? 'Çakışma: ' + collisions.join(', ')
        : `${D} × ${H} mm · GPU ${gpu.size.join(' × ')} mm · Kutu çakışması yok`;
      $('labError').textContent = '';
    } catch (e) {
      $('labError').textContent = e.message;
    }
  }
  const local = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  svg.onpointerdown = (e) => {
    const k = e.target.closest('[data-part]')?.dataset.part;
    if (!k) return;
    drag = { k, p: local(e), x: read(k + 'x'), y: read(k + 'y') };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = (e) => {
    if (!drag) return;
    const p = local(e);
    $(drag.k + 'x').value = Math.round(drag.x + p.x - drag.p.x);
    $(drag.k + 'y').value = Math.round(drag.y + drag.p.y - p.y);
    draw();
  };
  svg.onlostpointercapture = () => (drag = null);
  svg.parentElement.oninput = draw;
  draw();
  $('applyLab').onclick = run(() => apply(next()));
}

function environment({ s, modal, apply }) {
  const d = s.design,
    items = [
      ['altitude', 'Rakım m', 4500],
      ['wall', 'Arka boşluk mm', 500],
      ['dirty', 'Kirlenme %', 100],
      ['pump', 'Pompa RPM', db.cooler[s.cooler].pumpMax??4500, db.cooler[s.cooler].pumpMin??500],
      ['gpuLimit', 'GPU sınırı °C', 110, 50],
      ['density', 'Toz µg/m³', 500],
      ['microns', 'Çap µm', 100, 1],
      ['days', 'Süre · gün', 365, 1],
    ],
    checks = {
      desk: 'Masa altında',
      glass: 'Yan kapak açık',
      carpet: 'Halı üzerinde',
      limit: 'Isıl güç sınırlama',
    },
    filters = { front: 'Ön', side: 'Yan', bottom: 'Alt', top: 'Üst', rear: 'Arka' };
  modal(
    'Ortam ve soğutma',
    `<div class="choices">${[18, 23, 32].map((t, i) => `<button data-env="${t}">${['Kış', 'Klima', 'Yaz'][i]} · ${t}°</button>`).join('')}</div>
    ${group([num('envRoom', 'Oda °C', s.room, 10, 40, 0.5), ...items.map(([k, l, u, a = 0]) => num(k, l, d[k], a, u)), ...Object.entries(checks).map(([k, l]) => flag(k, l, d[k]))])}
    <h3>Filtre yakalama verimi</h3>${group(Object.entries(filters).map(([k, l]) => num('filter' + k, l + ' %', d[k], 0, 100)))}
    <p>Filtre direncini toplu fan ayarlarından değiştirebilirsiniz. Kirlilik ek direnç oluşturur. Pompa devri CPU AIO için kullanılır. Güç sınırlama, sınır aşıldığında hesaplanan ısı yükünü azaltır.</p>
    <button id="clearDesign" class="sub">Standart tasarım ve ortama dön</button>${confirmButton()}`,
    true,
  );
  document
    .querySelectorAll('[data-env]')
    .forEach((b) => (b.onclick = () => ($('envRoom').value = b.dataset.env)));
  $('clearDesign').onclick = run(() => {
    const x = copy(s);
    x.design = { ...defaults };
    delete x.mesh;delete x.skin;
    delete x.calibration;
    x.room = 22;
    fit(x);
    apply(x);
  });
  $('applyLab').onclick = run(() => {
    const x = copy(s);
    x.room = read('envRoom');
    for (const k of [...items.map((i) => i[0]), ...Object.keys(checks)]) x.design[k] = read(k);
    for (const k in filters) x.design[k] = read('filter' + k);
    apply(x);
  });
}
function placement({ s, modal, table, apply }) {
  const fixedFront=Object.values(s.fans).some(f=>db.fan[f.model].size===170);
  const keys = Object.keys(s.fans).filter((k) => !s.fans[k].locked&&!s.fans[k].rad && k !== 'aux' && [120,140].includes(db.fan[s.fans[k].model].size));
  modal(
    'Fan envanteri ve yerleşim',
    `<p>${fixedFront?'170 mm ön fanlar sabit tutulur. ':''}160 mm fanlar, kilitli yuvalar ve radyatörler sayıya dahil edilmez. Sayı azalırsa listedeki ilk fanlar korunur. Eksikler standart modelle tamamlanır. Aynı çaptaki farklı modellerin yer değişimleri de denenir.</p>
    ${group(keys.map((k) => flag('lock' + k, slots[k] + ' sabit', k === 'rear')))}
    ${group([num('n120', '120 mm adet', 0, 0, 10), num('n140', '140 mm adet', 0, 0, 10), num('maxNoise', 'En fazla dBA', 35, 0, 100), pick('focusGoal', 'Hedef', 'balanced', goals)])}
    ${confirmButton('En iyi yerleşimi bul')}<div id="candidate"></div>`,
    true,
  );
  const locked = () => keys.filter((k) => $('lock' + k).checked);
  function count() {
    for (const size of [120, 140])
      $('n' + size).value = keys.filter(
        (k) => !locked().includes(k) && s.fans[k].dir && db.fan[s.fans[k].model].size === size,
      ).length;
  }
  keys.forEach((k) => ($('lock' + k).onchange = count));
  count();
  const abort = new AbortController();
  $('dialog').addEventListener('close', () => abort.abort(), { once: true });
  const out = $('candidate'),
    button = $('applyLab');
  out.parentElement.oninput = () => (out.innerHTML = '');
  button.onclick = run(async () => {
    out.innerHTML = '';
    const controls = out.parentElement.querySelectorAll('input,select,button');
    const args = [s, { 120: read('n120'), 140: read('n140') }, locked(), read('maxNoise'), read('focusGoal')];
    controls.forEach((c) => (c.disabled = true));
    try {
      const { best, count, comparison, uncertain } = await place(
        ...args,
        (n) => (out.textContent = `${n} aday tarandı…`),
        abort.signal,
      );
      const fmt=x=>x==null?'ölçülemedi':x.toPrecision(3);
      out.innerHTML = `<p>${count} aday · A: mevcut, B: hızlı puana göre ilk seçenek. ${uncertain?'İlk iki puanın farkı %1 veya 0,5 puan içinde. Kesin kazanan yok.':''}</p>${table(s, best)}<p>32 hücrelik 3B önizleme · GPU girişine doğru ortalama hız ve debi ağırlıklı ısı göstergesi, birimsiz. Sıralama için fiziksel doğrulama gerekli.</p>${comparison.map((v,i)=>`<p>${i+1}. Hedef puanı ${v.merit.toFixed(2)} · hız ${fmt(v.speed)} · ısı ${fmt(v.heat)}</p>`).join('')}<p>${Object.entries(
        best.fans,
      )
        .filter(([, f]) => f.dir)
        .map(
          ([k, f]) =>
            `${slots[k]} · ${db.fan[f.model].name} · ${f.dir > 0 ? 'giriş' : 'egzoz'} · ${f.rpm} RPM`,
        )
        .join('<br>')}</p><button class="primary" id="acceptPlan">Yerleşimi uygula</button>`;
      $('acceptPlan').onclick = () => apply(best);
    } finally {
      out.childNodes.length === 1 && (out.textContent = '');
      controls.forEach((c) => (c.disabled = false));
    }
  });
}
function advice({ s, modal, apply }) {
  const fanChoices = choices(
    'fan',
    Object.values(s.fans).map((f) => f.model),
  );
  const r = solve(s),
    issues = diagnosis(s, r);
  modal(
    'Teşhis ve yükseltme',
    `<div id="scores"></div><details><summary>Puan ağırlıkları</summary>${group(weights.map((w, i) => num('weight' + i, criteria[i], w, 0, 10)))}<p>0–100 arası alt puanların ağırlıklı ortalaması. CPU/GPU sıcaklık payı ve güç kaybı, 0,25 Pa hedefinden sapma, dBA, toz payı ve devir küpü başına debi kullanılır.</p></details>
    <h3>Olası sorunlar</h3>${issues.map((i) => `<p class="warm">${i}</p>`).join('') || '<p>Yerleşim kurallarında uyarı yok.</p>'}
    <h3>Satın alma danışmanı</h3><p>Tek fan, radyatörde çift sıra veya kasa değişimi. Fiyatı sıfır olanlar dışarıda kalır. Yeni fan mevcut yuva devriyle denenir. Yeni kasada yalnızca ortak yuvalar ve radyatör korunur.</p>
    <p>Katalogdan favorilere eklediğiniz kasalar ve fanlar burada listelenir. Yalnız montaj uyarısı olmayan düzenler önerilir.</p>
    ${group([pick('newCase', 'Alternatif kasa', s.case, Object.fromEntries(choices('case', [s.case]).map(([k, v]) => [k, v.name]))), num('casePrice', 'Kasa ₺', 0, 0, 1e6)])}
    ${group([num('budget', 'Bütçe ₺', 1500, 0, 1e6), pick('buyGoal', 'Öncelik', 'balanced', goals), ...fanChoices.map(([id, m]) => num('price' + id, m.name + ' ₺', 0, 0, 1e6))])}${confirmButton('Seçenekleri sırala')}<div id="offers"></div>`,
    true,
  );
  function draw() {
    const w = weights.map((_, i) => +$('weight' + i).value),
      { values, total } = score(r, w);
    $('scores').innerHTML =
      `<h3>Kurulum puanı · ${total}/100</h3>` +
      values
        .map(
          (v, i) =>
            `<div class="row"><span>${criteria[i]}</span><progress max="100" value="${v}"></progress>${v}</div>`,
        )
        .join('');
  }
  weights.forEach((_, i) => ($('weight' + i).oninput = draw));
  draw();
  $('offers').parentElement.oninput = () => ($('offers').innerHTML = '');
  $('applyLab').onclick = run(() => {
    const prices = Object.fromEntries(fanChoices.map(([k]) => [k, read('price' + k)]));
    const list = shop(s, prices, read('budget'), read('buyGoal'), read('newCase'), read('casePrice')).filter(
      (item, i) => item.title || i < 6,
    );
    $('offers').innerHTML =
      list
        .map(
          ({ title, k, id, price, r: b, benefit, x }, i) =>
            `<p>${title || `${slots[k]} · ${db.fan[id].name} · ${x.fans[k].dir === 1 ? 'Giriş' : 'Egzoz'}`} · ${price} ₺<br>Δ CPU ${fmt(b.cpuT - r.cpuT)} °C · GPU ${fmt(b.gpuT - r.gpuT)} °C · ${fmt(b.noise - r.noise)} dBA ${benefit <= 0 ? ' · Hedefte kazanç yok' : ''}</p><button class="sub" id="try${i}">Profilde dene</button>`,
        )
        .join('') || 'Fiyatları, bütçeyi ve boşlukları kontrol edin.';
    list.forEach(({ x }, i) => ($('try' + i).onclick = () => apply(x)));
  });
}

export function monitoring({ s, modal, apply, sensorReport }, sample) {
  modal(
    'Ölçüm ve kalibrasyon',
    `<div class="choices"><button id="liveRead" class="sub">Canlı okumayı başlat</button><button id="csvRead" class="sub">CSV aç</button></div>
    <p id="readStatus">Canlı ölçüm için AirflowStudio.exe ve LibreHardwareMonitor WMI veya liquidctl gerekir. Yalnızca okuma yapılır.</p><div id="telemetry"></div><div id="bindings" class="labGrid" hidden></div>
    <h3>Isıl direnç düzeltmesi</h3><p>Aynı oda sıcaklığında ve aynı donanımla ölçülen kararlı yükleri girin. Her satır: CPU °C; GPU °C; CPU W; GPU W. Ayrı bir kayıtla doğrulayın.</p>
    <textarea id="records" aria-label="Kalibrasyon kayıtları" placeholder="65;72;80;260">${sample?.join(';') ?? ''}</textarea>
    <button class="sub" id="clearCalib" ${s.calibration ? '' : 'disabled'}>Düzeltmeyi kaldır</button>${confirmButton('Düzeltmeyi hesapla')}<div id="fitReport"></div>`,
    true,
  );
  const status = $('readStatus'),
    display = $('telemetry'),
    btn = $('liveRead'),
    bindings = $('bindings');
  let interval,
    active = false,
    busy = false,
    latest = [],
    signature;
  function stop() {
    clearInterval(interval);
    active = false;
    btn.textContent = 'Canlı okumayı başlat';
  }
  $('dialog').addEventListener('close', stop, { once: true });
  $('csvRead').onclick = () => {
    stop();
    sensorReport();
  };
  async function update() {
    if (busy || !active) return;
    busy = true;
    try {
      if (location.hostname !== '127.0.0.1')
        throw Error('Canlı ölçüm için AirflowStudio.exe dosyasını açın. Burada CSV kullanabilirsiniz.');
      const resp = await fetch('/sensors', {
        headers: { 'X-Airflow': 'studio' },
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) throw Error('Sensör bağlantısı kurulamadı.');
      const rows = await resp.json();
      if (!active) return;
      const scroll = display.scrollTop;
      display.replaceChildren();
      status.textContent = rows.length
        ? `${new Date().toLocaleTimeString()} · ${rows.length} sensör`
        : 'Veri yok. LibreHardwareMonitor açık olmalı veya yardımcı pencerede liquidctl seçilmeli.';
      for (const [name, value, unit] of rows) {
        const p = document.createElement('p');
        p.textContent = `${name} · ${fmt(value)} ${unit}`;
        display.append(p);
      }
      display.scrollTop = scroll;
      latest = rows;
      bindings.hidden = !rows.length;
      const ids = JSON.stringify(rows.map(([n, , u]) => [n, u]));
      if (ids === signature) return;
      signature = ids;
      bindings.replaceChildren();
      if (rows.length) {
        const fields = ['CPU °C', 'GPU °C', 'CPU W', 'GPU W'];
        const old = btn.mapping ?? [];
        const selectors = fields.map((l, i) => {
          const sel = document.createElement('select');
          sel.setAttribute('aria-label', l);
          sel.add(new Option(l, ''));
          rows.forEach(([n, , u]) => {
            if (l.endsWith(u)) sel.add(new Option(n, n));
          });
          sel.value = old[i] ?? '';
          sel.onchange = () => {
            old[i] = sel.value;
            btn.mapping = old;
          };
          bindings.append(sel);
          return sel;
        });
        const add = document.createElement('button');
        add.className = 'sub';
        add.textContent = 'Ölçümü ekle';
        add.onclick = run(() => {
          const v = selectors.map((el) => latest.find((a) => a[0] === el.value)?.[1]);
          if (!v.every(Number.isFinite)) throw Error('Dört sensör seçin.');
          $('records').value += ($('records').value ? '\n' : '') + v.join(';');
          $('fitReport').innerHTML = '';
        });
        bindings.append(add);
      }
    } catch (e) {
      status.textContent = e.message;
      stop();
    } finally {
      busy = false;
    }
  }
  btn.onclick = () => {
    if (active) {
      stop();
      status.textContent = 'Okuma durdu.';
      return;
    }
    active = true;
    btn.textContent = 'Durdur';
    interval = setInterval(update, 3500);
    update();
  };
  $('clearCalib').onclick = () => {
    const x = copy(s);
    delete x.calibration;
    apply(x);
  };
  $('records').oninput = () => ($('fitReport').innerHTML = '');
  $('applyLab').onclick = run(() => {
    const records = $('records')
      .value.trim()
      .split(/\r?\n/)
      .map((line) => line.split(';').map((v) => Number(v.replace(',', '.'))));
    const x = calibrate(s, records),
      r = solve(x);
    $('fitReport').innerHTML =
      `<p>${records.length} ölçüm · CPU / GPU düzeltmesi ${x.calibration.map((v) => v.toFixed(4)).join(' / ')} K/W. Bu yükte ${fmt(r.cpuT)} / ${fmt(r.gpuT)} °C.</p><button class="primary" id="useFit">Profile uygula</button>`;
    $('useFit').onclick = () => apply(x);
  });
}
export function lab(ctx, icons, section) {
  const pages = {
    layout: ['Yerleşim', 'Kasa, GPU, CPU ve yardımcı fan', layoutEditor],
    volume: ['3B termal akış', 'Kesit, duman, toz ve hızlı tahmin', volumeUI],
    placement: ['Fan yerleşimi', 'Envanter ve gürültü sınırı', placement],
    environment: ['Ortam', 'Filtre, pompa ve ısıl sınırlar', environment],
    advice: ['Teşhis', 'Puan ve fan satın alma danışmanı', advice],
    monitoring: ['Ölçümler', 'Canlı sensörler ve kalibrasyon', monitoring],
  };
  if (section) return pages[section][2](ctx);
  ctx.modal(
    'Tasarım ve analiz',
    `<div class="labMenu">${Object.entries(pages)
      .map(
        ([k, [title, info]], i) =>
          `<button id="lab-${k}" class="sub">${icons[i]}<b>${title}</b><small>${info}</small></button>`,
      )
      .join('')}</div>`,
    true,
  );
  for (const [k, [, , open]] of Object.entries(pages)) $('lab-' + k).onclick = () => open(ctx);
}
