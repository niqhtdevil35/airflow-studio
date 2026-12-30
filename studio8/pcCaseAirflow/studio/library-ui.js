import {
  Star,
  Search,
  ChevronLeft,
  ChevronRight,
  Box,
  Fan,
  Cpu,
  MemoryStick,
  CircuitBoard,
  Plug,
  Zap,
} from 'lucide';
import { db, slots, solve } from './engine.js';
import {
  library,
  lowerMounts,
  kinds,
  compact,
  versions,
  blueprint,
  restore,
  boardSizes,
  properties,
  localParts,
  removeLocal,
} from './hardware.js';
import { selectPart, assess, compactFit, newCableIssue } from './compatibility.js';
import {adjustableRow, rowCapacity} from './engine.js';
import { gpuTypes } from './design.js';
import { importMesh } from './mesh.js';
import { partPreview } from './view.js';

const $ = (id) => document.getElementById(id),
  icons = { case: Box, gpu: MemoryStick, cooler: Cpu, fan: Fan, board: CircuitBoard, psu: Plug, ram: Zap };
const norm = (t) =>
  t
    .toLowerCase()
    .replaceAll('ı', 'i')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');
const panel = (p) => ({ side: 'Panoramik', mesh: 'Mesh', solid: 'Kapalı ön' })[p] ?? 'Şablon';
function facet(k, m) {
  return {
    case: panel(m.panel),
    gpu: gpuTypes[m.type] || 'Şablon',
    cooler: m.type === 'aio' ? `AIO ${m.radiator_size} mm` : 'Hava',
    fan: m.size + ' mm',
    board: m.form,
    psu: m.form,
    ram: 'DDR' + m.ddr,
  }[k];
}
function brief(k, m) {
  switch (k) {
    case 'case':
      return `${m.depth} × ${m.height} × ${m.width} mm · ${panel(m.panel)}`;
    case 'gpu':
      return `${m.length ? `${m.length} × ${m.thick} × ${m.breadth} mm · ` : ''}${m.tdp_watts} W · ${gpuTypes[m.type] ?? 'Şablon'}`;
    case 'fan':
      return `${m.size} × ${m.thick ?? 24} mm · ${m.max_rpm} RPM · ${m.max_cfm} CFM`;
    case 'cooler':
      return `${facet(k, m)} · ${m.default_rpm} RPM${m.depth ? ' · ' + m.depth + ' mm' : ''}`;
    case 'psu':
      return `${m.form} · ${m.length} mm · ${m.eff ?? '—'}`;
    case 'board':
      return `${m.form} · ${m.socket} · ${m.slots} yuva`;
    case 'ram':
      return `${m.count} modül · ${m.height} mm`;
  }
}
function explain(k, m) {
  if (m.custom)
    return (
      'Kullanıcı parametreleri' + (m.custom.mesh ? ' ve yerel üçgen modeli' : '') + '. Ölçüleri doğrulayın.'
    );
  if ((!m.origin || m.origin === 'Studio')&&!m.source) return 'Studio şablonu. İç geometri ve ısıl davranış yaklaşık.';
  if(k==='gpu'&&m.sku)return `Üretici: ${m.sku} · Kart boyutları${m.dimensionUnit==='in'?' (inçten mm’ye çevrildi)':''}, soğutma düzeni ve güç üretici sayfasından. Eksenler uzunluk, kalınlık ve genişlik sırasına uyarlandı. Finler, kanatlar ve ısıl direnç tahmini.`;
  if (k === 'gpu')
    return (
      (m.origin === 'Ponce'
        ? `Üç ölçü ve güç kayıttan. ${m.grade === 'D' ? 'Tek veya ikincil kaynak. ' : ''}Güç girişi: ${m.connector} · ${m.plug === 'top_assumed' ? 'üstte varsayıldı' : m.plug}.`
        : m.source
          ? 'Üç ölçü üreticiden. Güç tahmini.'
          : 'Uzunluk kayıttan; kalınlık, genişlik ve güç tahmini.') + ' Fan düzeni ve ısıl direnç temsili.'
    );
  if (k === 'case')
    return (
      `${m.form} · ${m.window || '—'} · ${m.volume} L. ` +
      (m.source
        ? `Dış ölçüler üreticiden.${m.axisAssumed?' Yükseklik ve derinlik sırası varsayıldı.':''}${m.maxGPU?' GPU sınırı '+m.maxGPU+' mm.':''}${m.maxCPU?' CPU sınırı '+m.maxCPU+' mm.':''}${m.step?' Orta ve yüksek ayrıntıda sadeleştirilmiş STEP.':''}${m.twinLimits?` Dijital ikizde PSU < ${m.twinLimits.maxPSU} mm.${m.twinLimits.maxGPU?` GPU en çok ${m.twinLimits.maxGPU} mm, kule en çok ${m.twinLimits.maxCPU} mm.`:''}`:''}`
        : 'Dış ölçüler hacimden türetildi.') +
      ' Yuva ve panel düzeni yaklaşık.' + (m.limits?' Üretici tablosunda belirtilen seçenekler: '+Object.entries(m.limits).filter(([,n])=>n).map(([k,n])=>`${({top:'üst',front:'ön',bottom:'alt',side:'yan',rear:'arka',shroud:'PSU üstü'})[k.slice(0,-3)]} ${n} × ${k.slice(-3)} mm`).join(' · ')+'. Bazı seçenekler farklı montajlar gerektirir.':'')
    );
  if (k === 'fan')
    return `${m.blades??(/arctic p1/i.test(m.name)?5:9)} kanat · ${m.reverse ? 'Ters' : 'Normal'} · ${m.noise ? m.noise + ' dBA' : 'Ses tahmini'}. Çap, tepe devir ve debi kayıttan. ${m.pressure ? 'Tepe basınç: ' + m.pressure.toFixed(2) + ' Pa.' : 'Kalınlık tahmini.'} Kanatlar ve basınç eğrisi yaklaşık.`;
  if (k === 'board')
    return `${boardSizes[m.form].join(' × ')} mm · Form ve soket kayıttan. Boyut ve montaj şematik.`;
  if (k === 'cooler')
    return (
      (m.type === 'aio'
        ? `${m.fan_count} fan · ${m.radLength ? m.radLength + ' × ' + m.radWidth + ' × ' : ''}${m.radDepth} mm radyatör · ${m.hosePair?.join(' / ')??m.hose??400} mm hortum. ${m.published?.includes('radLength')?'Radyatör ölçüleri üreticiden.':'Radyatör kalınlığı yaklaşık.'} ${m.published?.some(k=>k==='hose'||k==='hosePair')?'Hortum uzunluğu üreticiden.':'Hortum uzunluğu tahmini.'}${m.pumpSize?' Blok: '+m.pumpSize.join(' × ')+' mm.':''}`
        : m.stackDepth ? `Soğutucu gövdesi ${m.span} × ${m.stackDepth} × ${m.depth} mm · ${m.pipes} × ${m.pipeDia} mm ısı borusu. Finler yaklaşık.` : 'Kule tipi ve boyutlar tahmini.') + ' Isıl direnç tahmini.'
    );
  return 'Ürün kimliği ve kapasite kayıttan. Fiziksel boyutlar tahmini.';
}
const labels = {
  depth: 'Derinlik',
  height: 'Yükseklik',
  width: 'Genişlik',
  maxGPU: 'GPU sınırı',
  maxCPU: 'CPU sınırı',
  panel: 'Ön panel',
  topFans: 'Üst fan adedi',
  intakeFans: 'Ön / yan adet',
  bottomFans: 'Alt fan adedi',
  topSize: 'Üst çap',
  intakeSize: 'Ön / yan çap',
  bottomSize: 'Alt çap',
  rearSize: 'Arka çap',
  length: 'Uzunluk',
  thick: 'Kalınlık',
  breadth: 'Genişlik',
  tdp_watts: 'Tam yük (W)',
  game_watts: 'Oyun (W)',
  type: 'Soğutma',
  reverse: 'Ters kanat',
  rgb: 'RGB',
  span: 'Kenar',
  tower: 'Kule',
  radDepth: 'Radyatör kalınlığı',
  hose: 'Hortum',
  max_rpm: 'Azami RPM',
  max_cfm: 'Azami CFM',
  blades: 'Kanat adedi',
  pressure: 'Tepe basınç (Pa)',
  slots: 'RAM yuvası',
  watts: 'Güç (W)',
  count: 'Modül adedi',
};
export function openLibrary(
  { s, modal, apply, store, safe, option, ico, json, toast, profiles },
  start = 'case',
  target,
) {
  let k = start,
    slot = target ?? Object.keys(s.fans)[0],
    id,
    page = 0,
    list = [],
    timer,
    current,
    trial,
    front = s.frontRad;
  const mounted = assess(s);
  const favorites = new Set(store.get('favorites4', [])),
    pageSize = 24;
  const tabs = Object.entries(kinds)
    .map(([key, title]) => `<button data-kind="${key}">${ico(icons[key])}${title}</button>`)
    .join('');
  modal(
    '3B donanım kütüphanesi',
    `<div class="libTabs">${tabs}</div>
 <div class="libFilters"><label>${ico(Search)}<input id="query" autocomplete="off" placeholder="Marka, model veya özellik ara" aria-label="Ürün ara"></label><select id="facet" aria-label="Teknik özellik"></select><select id="origin" aria-label="Veri kaynağı"><option value="">Tüm kaynaklar</option><option value="C">C · Dış ölçüler</option><option value="D">D · Yaklaşık</option><option value="local">Yerel parçalar</option></select><button id="stars" class="sub" title="Yalnız favoriler" aria-label="Yalnız favoriler">${ico(Star)}</button></div>
 <div class="libOptions"><label><input id="fitOnly" type="checkbox"> Yalnız uyarısız</label><select id="socket4" aria-label="Fan yuvası"></select><label id="libMount"><input type="checkbox" id="front4"> Ön / yan radyatör</label><select id="detail4" aria-label="3B detay"><option value="0">Düşük detay</option><option value="1">Orta detay</option><option value="2">Yüksek detay</option></select></div>
 <div class="libGrid"><div class="libBrowser"><div class="libPager"><span id="libCount" role="status"></span><button id="back4" aria-label="Önceki sayfa">${ico(ChevronLeft)}</button><button id="forward4" aria-label="Sonraki sayfa">${ico(ChevronRight)}</button></div><div id="results4"></div></div>
 <div class="libPart"><div id="preview4"><canvas id="model4" aria-label="Parçayı sürükleyerek döndürün"></canvas><span id="grade4"></span><button id="favorite4" aria-label="Favoriyi değiştir">${ico(Star, 20)}</button><button id="stl4" title="Görüntülenen parçayı STL olarak indir">STL ↓</button></div><div id="facts4"></div><div class="libActions"><button class="sub" id="remove4">Çıkar</button><button id="apply4" class="primary">Kasaya uygula</button></div></div></div>
 <div id="msg4" role="alert" class="err"></div>
 <details id="custom4"><summary>Yerel parça ekle · JSON, STL veya GLB</summary><p>Seçili parçanın bir kopyasını düzenleyin. Ölçüler mm. İçe aktarılan model bu ölçülere ölçeklenir. Sınır: 8 MB / 30.000 üçgen.</p><label class="field">Parça adı<input id="partName4" maxlength="150"></label><div id="partFields" class="labGrid"></div><details><summary>Gelişmiş · JSON</summary><textarea id="partJson" aria-label="Parça tanımı"></textarea></details><label>3B geometri <input id="partMesh" type="file" accept=".stl,.glb"></label><div class="libOptions"><button class="primary" id="add4">Parçayı ekle</button><button class="sub" id="dump4">JSON indir</button><button class="sub" id="load4">Paket aç</button><button class="sub" id="backup4">Yerel kataloğu indir</button><button class="sub warm" id="delete4">Kaydı sil</button><input type="file" id="packet" hidden accept=".json"></div><p id="editMsg" role="status"></p></details>
 <details id="sff4"><summary>Küçük kasa kontrolü · ${compact.length} kasa</summary><p>Mevcut kurulumdaki parçaların sınırlarını denetler. Bu özel iç yerleşimler ayrı bir ölçü tablosunda tutulur.</p><select id="compact4" aria-label="Küçük kasa">${compact.map((c, i) => option(i, c.name, 0)).join('')}</select><div id="limits4"></div></details>
 <details><summary>Veri kaynakları ve doğruluk</summary><p>A: sadeleştirilmiş üretici CAD modeli · B: teknik çizim · C: yayımlanmış dış ölçüler · D: kısmi veya tahmini ölçüler. Mühendislik editöründe her alanın kaynağını inceleyebilirsiniz. İç yapılar çoğunlukla parametriktir. Kontroller yaklaşık; montaj garantisi vermez. 25 mm kablo payı yalnızca ön kontrol içindir.</p><p><a href="https://github.com/docyx/pc-part-dataset" target="_blank" rel="noopener">PC Part Dataset</a> · Doc Oliver, MIT · ${versions.parts}. Marcos Ponce: <a href="https://marcosponce.com/sff-gpu-dimensions-database/" target="_blank" rel="noopener">GPU ${versions.cards}</a> ve <a href="https://marcosponce.com/data/sff-case-dimensions/" target="_blank" rel="noopener">SFF ${versions.compact}</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Alanlar seçilip dönüştürüldü. Aynı ürün farklı kaynak veya varyantlarda bulunabilir.</p></details>`,
    true,
  );
  const dialog = $('dialog');
  dialog.className = 'library';
  const preview = partPreview($('model4')),
    results = $('results4');
  function onClose() {
    if (dialog.open && results.isConnected) return;
    clearTimeout(timer);
    preview.dispose();
    dialog.removeEventListener('close', onClose);
  }
  dialog.addEventListener('close', onClose);
  $('origin').add(new Option('A · CAD kaynağı','A'),1);
  $('origin').add(new Option('B · Teknik çizim','B'),2);
  $('detail4').value = s.detail ?? 1;
  $('socket4').innerHTML = Object.entries(s.fans)
    .map(([key, f]) => option(key, slots[key] + ' · ' + db.fan[f.model].size + ' mm', slot))
    .join('');
  $('stars').setAttribute('aria-pressed', 'false');
  const selected = () => (k === 'fan' ? s.fans[slot].model : s[k]);
  function edit(record) {
    $('partName4').value = record.name;
    $('partFields').innerHTML = Object.entries(record.fields)
      .map(([key, v]) => {
        const values = properties[k][key],
          numeric = typeof v === 'number' && !key.endsWith('Size');
        const title = (n) =>
          key === 'panel'
            ? panel(n)
            : key === 'type'
              ? gpuTypes[n]
              : key === 'tower'
                ? { flat: 'Alçak profil', single: 'Tek kule', twin: 'Çift kule' }[n]
                : typeof n === 'boolean'
                  ? n
                    ? 'Evet'
                    : 'Hayır'
                  : n + ' mm';
        const control = numeric
          ? `<input type="number" step="any" min="${values[0]}" max="${values[1]}" required value="${v}">`
          : `<select>${values.map((n) => option(n, title(n), v)).join('')}</select>`;
        return `<label class="field" data-field="${key}">${labels[key]}${control}</label>`;
      })
      .join('');
    const sync = () => {
      record.name = $('partName4').value;
      for (const label of $('partFields').children) {
        const key = label.dataset.field,
          v = label.lastElementChild.value;
        record.fields[key] =
          typeof properties[k][key][0] === 'boolean'
            ? v === 'true'
            : typeof properties[k][key][0] === 'number'
              ? v === ''
                ? null
                : +v
              : v;
      }
      $('partJson').value = JSON.stringify(record, null, 2);
    };
    $('partName4').oninput = $('partFields').oninput = sync;
    sync();
    $('partJson').oninput = () => {
      const manual = $('partJson').value !== JSON.stringify(record, null, 2);
      $('partName4').disabled = manual;
      $('partFields')
        .querySelectorAll('input,select')
        .forEach((input) => (input.disabled = manual));
    };
    $('partJson').oninput();
    $('delete4').hidden = !current.custom;
    $('backup4').disabled = !localParts().length;
  }
  const candidate = (key) => ({ ...selectPart(s, k, key, slot, front), detail: +$('detail4').value });
  function pick(key) {
    id = key;
    current = db[k][id];
    $('msg4').textContent = '';
    $('editMsg').textContent = '';
    results.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
    $('apply4').disabled = !current;
    $('favorite4').disabled = !current;
    $('stl4').disabled = !current || !preview.save;
    $('custom4').hidden = !current;
    $('model4').style.visibility = current ? 'visible' : 'hidden';
    $('grade4').textContent = '';
    $('facts4').textContent = '';
    if (!current) {
      $('facts4').textContent = 'Eşleşme yok. Aramayı veya filtreleri değiştirin.';
      return;
    }
    $('favorite4').setAttribute('aria-pressed', favorites.has(id));
    $('grade4').textContent = `${current.grade ?? 'D'} · ${current.source?'Üretici':current.origin ?? 'Studio'}`;
    trial = candidate(key);
    const record = blueprint(k, id);
    if (k === 'case' && !current.custom) {
      // Preserve the preview's mounting pattern when cloning a case with an AIO.
      for (const [name, prefix] of [
        ['top', /^top_/],
        ['intake', current.front120&&current.side120 ? /^front_/ : /^(front|side)_/],
        ['bottom', /^bottom_/],
      ]) {
        const group = Object.entries(trial.fans).filter(([key]) => prefix.test(key));
        if (group.some(([, fan]) => fan.rad) && assess(trial).error) continue;
        record.fields[name + 'Fans'] = group.length;
        if (group.length) record.fields[name + 'Size'] = db.fan[group[0][1].model].size;
      }
    }
    delete record.mesh;delete record.skin;
    edit(record);
    $('partMesh').value = '';
    const lower = k === 'case' && lowerMounts(trial);
    const report = assess(trial),
      r = trial.design.gpuMount&&report.status==='FAIL'?null:solve(trial);
    $('apply4').disabled = !r || !!report.error || !!newCableIssue(mounted,report);
    $('facts4').innerHTML =
      `<h3>${safe(current.name)}</h3><b>${safe(brief(k, current))}</b><p>${safe(explain(k, current))} ${current.source ? `<a href="${safe(current.source)}" target="_blank" rel="noopener">Üretici ↗</a>` : ''}</p>
  ${lower ? `<p>${lower.shroud120 || lower.shroud140 ? 'PSU üstü' : 'Alt sıra'}: ${[120,140].filter(size=>rowCapacity(lower,'bottom',size)).map(size=>`${rowCapacity(lower,'bottom',size)} × ${size} mm`).join(' veya ')}. Fan düzeni bölümünden giriş yönünü seçebilirsiniz.${lower.shroud120 && lower.bottom120?' Ayrı taban sırası modellenmedi.':''}${lower.source&&!current.source?` <a href="${safe(lower.source)}" target="_blank" rel="noopener">Fan desteği ↗</a>`:''}</p>` : ''}
  ${!current.custom?.mesh&&!(k==='gpu'&&trial.mesh)&&!current.step&&['gpu','case'].includes(k)?`<p>Yaklaşık 3B görünüm · ${k==='case'?'Paneller ve iç yerleşim':'Soğutucu, fanlar ve güç girişi'} görsel olarak modellenmiştir. Veri sınıfı dış ölçüleri belirtir.</p>`:''}
  ${current.step?`<p><a href="${current.step}" target="_blank" rel="noopener">LIAN LI STEP ↗</a> · Orta/yüksek ayrıntıda sadeleştirilmiş CAD. İç donanım yerleşimi yaklaşık.</p>`:current.drawing?`<p><a href="${current.drawing}" target="_blank" rel="noopener">ARCTIC çizimi ↗</a> · Dış profil; iç geometri yaklaşık.</p>`:''}
  ${k==='fan'&&current.size!==db.fan[s.fans[slot].model].size?`<p class="warm">Çap değişikliği: Panel ${current.size} mm modele geçer. Özel eğriler korunur; yeni model için kontrol edin. Devir yeni modelin sınırına düşebilir. ${Object.keys(s.fans).filter(key=>!trial.fans[key]).map(key=>slots[key]+' yuvası ve ayarları kaldırılır.').join(' ')}</p>`:''}
  ${r?`<div class="libMetrics"><span>Tahmin</span><span>CPU <b>${r.cpuT.toFixed(1)} °C</b></span><span>GPU <b>${r.gpuT.toFixed(1)} °C</b></span><span>Fan <b>${r.noise.toFixed(1)} dBA</b></span></div>`:'Montaj engelli · tahmin kapalı'}
  <div class="libCheck ${report.issues.length ? 'warm' : 'mint'}">${report.issues.map(safe).join('<br>') || 'Şablon kontrollerinde uyarı yok.'}</div>
  ${report.checks.length ? `<details><summary>Montaj boşlukları</summary>${report.checks.map(([t, n]) => `<div class="row">${safe(t)}<b>${n} mm</b></div>`).join('')}</details>` : ''}`;
    preview.show(trial, k, slot);
  }
  function display(preferred) {
    const start = page * pageSize,
      chunk = list.slice(start, start + pageSize);
    $('libCount').textContent =
      `${list.length ? start + 1 : 0}–${start + chunk.length} / ${list.length.toLocaleString('tr-TR')} kayıt`;
    $('back4').disabled = !page;
    $('forward4').disabled = start + pageSize >= list.length;
    results.innerHTML = chunk
      .map((key) => {
        const m = db[k][key];
        return `<button data-id="${key}"><span>${safe(m.name)} ${selected() === key ? '· Takılı' : ''}</span><small>${safe(brief(k, m))}</small></button>`;
      })
      .join('');
    results.scrollTop = 0;
    pick(chunk.includes(preferred) ? preferred : chunk[0]);
    if (preferred && id === preferred) {
      const b = results.querySelector('[aria-pressed=true]');
      if (b && b.offsetTop + b.offsetHeight > results.clientHeight) results.scrollTop = b.offsetTop;
    }
  }
  function search(preferred) {
    clearTimeout(timer);
    const tokens = $('query').value.split(/\s+/).map(norm),
      filter = $('facet').value,
      origin = $('origin').value,
      stars = $('stars').getAttribute('aria-pressed') === 'true';
    list = library[k].filter((key) => {
      const m = db[k][key];
      // Archived GPUs stay available via explicit search, favorites and saved IDs.
      if(k==='gpu' && /RX\s*VEGA\s*56/i.test(m.chip||m.name) && key!==selected() && !stars && !tokens.some(Boolean) && !filter)return false;
      if (
        (k === 'fan' && m.size !== db.fan[s.fans[slot].model].size && (m.size===170||m.size===160&&!(s.case==='apnx_v2'&&['bottom_rear','bottom_front'].includes(slot))||!adjustableRow(s,slot))) ||
        (stars && !favorites.has(key)) ||
        (filter && facet(k, m) !== filter) ||
        (origin === 'local' ? !m.custom : origin && origin !== (m.grade ?? 'D'))
      )
        return false;
      const text = [m.name, brief(k, m), m.form ?? '', m.origin ?? ''].map(norm).join(' ');
      return (
        tokens.every((t) => text.includes(t)) &&
        (!$('fitOnly').checked || assess(candidate(key)).status==='PASS')
      );
    });
    if (tokens[0]) {
      const term = tokens.join('');
      const rank = (key) => {
        const name = norm(db[k][key].name);
        return (name === term ? 0 : name.includes(term) ? 1 : 2) + ({A:0,B:.08,C:.16}[db[k][key].grade]??.25);
      };
      list.sort((a, b) => rank(a) - rank(b));
    }
    page = Math.max(0, Math.floor(list.indexOf(preferred) / pageSize));
    display(preferred);
  }
  function category(key, chosen) {
    k = key;
    dialog
      .querySelectorAll('[data-kind]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === k));
    $('socket4').hidden = k !== 'fan';
    $('libMount').hidden = k !== 'cooler' && !(k === 'case' && db.cooler[s.cooler].type === 'aio');
    $('front4').checked = front;
    $('remove4').hidden = !['board', 'ram', 'psu'].includes(k) || !s[k];
    $('query').value = '';
    $('origin').value = '';
    $('fitOnly').checked = false;
    $('stars').setAttribute('aria-pressed', 'false');
    $('facet').innerHTML =
      '<option value="">Tüm türler</option>' +
      [...new Set(library[k].map((id) => facet(k, db[k][id])))]
        .sort()
        .map((x) => option(x, x, ''))
        .join('');
    $('facet').hidden = k === 'fan';
    search(chosen ?? selected());
  }
  results.onclick = (e) => {
    const btn = e.target.closest('button');
    if (btn) pick(btn.dataset.id);
  };
  dialog.querySelectorAll('[data-kind]').forEach(
    (b) =>
      (b.onclick = () => {
        front = s.frontRad;
        category(b.dataset.kind);
      }),
  );
  $('query').oninput = () => {
    clearTimeout(timer);
    $('apply4').disabled = true;
    timer = setTimeout(() => search(), 180);
  };
  $('socket4').onchange = () => {
    slot = $('socket4').value;
    search(selected());
  };
  $('front4').onchange = () => {
    front = $('front4').checked;
    search(id);
  };
  $('detail4').onchange = () => {
    if (current) {
      trial.detail = +$('detail4').value;
      preview.show(trial, k, slot);
    }
  };
  for (const key of ['origin', 'fitOnly', 'facet']) $(key).onchange = () => search();
  $('stars').onclick = () => {
    $('stars').setAttribute('aria-pressed', $('stars').getAttribute('aria-pressed') !== 'true');
    search();
  };
  $('favorite4').onclick = () => {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    if (!store.set('favorites4', [...favorites])) $('msg4').textContent = 'Favoriler kaydedilemedi.';
    $('favorite4').setAttribute('aria-pressed', favorites.has(id));
    if ($('stars').getAttribute('aria-pressed') === 'true') search();
  };
  $('back4').onclick = () => {
    page--;
    display();
  };
  $('forward4').onclick = () => {
    page++;
    display();
  };
  $('stl4').onclick = () => preview.save?.();
  $('apply4').onclick = () => {
    try {
      const removed=Object.keys(s.fans).filter(key=>s.fans[key].dir&&!trial.fans[key]);
      if(removed.length&&!confirm('Sökülecek fanlar: '+removed.map(key=>slots[key]).join(', ')+'. Geri al ile dönebilirsiniz. Devam edilsin mi?'))return;
      apply(trial);
      toast(kinds[k] + ': ' + current.name);
    } catch (e) {
      $('msg4').textContent = e.message;
    }
  };
  $('remove4').onclick = () => apply(selectPart(s, k, null));
  const readRecord = async () => {
    const item = JSON.parse($('partJson').value),
      file = $('partMesh').files[0];
    if (file) {
      if (file.size > 8388608) throw Error('En çok 8 MB.');
      const model=importMesh(await file.arrayBuffer(), /\.glb$/i.test(file.name));item.mesh=model.data;item.skin=model.skin;
    } else if (current.custom?.mesh){item.mesh = current.custom.mesh;item.skin=current.custom.skin;}
    return item;
  };
  const task = (fn) => async () => {
    try {
      await fn();
    } catch (e) {
      if (results.isConnected) $('editMsg').textContent = e.message;
    }
  };
  function insert(records) {
    const ids = restore(records, store);
    if (!results.isConnected) return;
    const first = records[0];
    if (first.kind === 'fan') {
      const found = Object.keys(s.fans).find((x) => db.fan[s.fans[x].model].size === db.fan[ids[0]].size);
      if (found) {
        slot = found;
        $('socket4').value = slot;
      }
    }
    category(first.kind, ids[0]);
    $('editMsg').textContent = ids.length + ' kayıt işlendi.';
    dialog.querySelector('.body').scrollTop = 0;
    dialog.scrollTop = 0;
  }
  $('add4').onclick = task(async () => insert([await readRecord()]));
  $('backup4').onclick = () => json('airflow-katalog.json', localParts());
  $('delete4').onclick = task(() => {
    if (!confirm(current.name + ' yerel katalogdan silinsin mi?')) return;
    removeLocal(k, id, store, profiles);
    favorites.delete(id);
    store.set('favorites4', [...favorites]);
    category(k);
    toast('Yerel kayıt silindi.');
  });
  $('dump4').onclick = task(async () => json('airflow-parca.json', [await readRecord()]));
  $('load4').onclick = () => $('packet').click();
  $('packet').onchange = task(async () => {
    const f = $('packet').files[0];
    if (!f || f.size > 8388608) throw Error('En çok 8 MB.');
    const rows = JSON.parse(await f.text());
    if (!rows.length) throw Error('Parça listesi gerekli.');
    insert(rows);
  });
  $('compact4').onchange = () => {
    const c = compact[+$('compact4').value];
    $('limits4').innerHTML =
      `<p>${safe(c.motherboard)} · ${safe(c.psu)} · ${c.volume_l} L · ${c.status === 'current' ? 'Katalog' : 'Arşiv'}</p>` +
      c.configs
        .map((cfg) => {
          const result = compactFit(s, c, cfg);
          return `<h3>${safe(cfg.label)} · kalan pay</h3>${result.margins.map(([label, v]) => `<div class="row">${label}<b class="${v < 0 ? 'warm' : ''}">${v == null ? 'Bilinmiyor' : v + ' mm'}</b></div>`).join('')}${result.radiator === null ? '' : result.radiator ? 'Boyut listede' : 'Radyatör boyutu listelenmemiş'}`;
        })
        .join('') +
      `<p>${safe(c.notes || '')}</p>`;
  };
  $('compact4').onchange();
  category(start);
}
