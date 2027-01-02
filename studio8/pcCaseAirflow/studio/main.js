import {
  Fan,
  Wind,
  Cpu,
  Box,
  MemoryStick,
  Activity,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Settings2,
  FolderOpen,
  Save,
  Camera,
  Maximize,
  Minimize,
  RotateCcw,
  Plus,
  Minus,
  Play,
  Pause,
  Gamepad2,
  Monitor,
  Cuboid,
  Flame,
  Layers,
  Waypoints,
  Volume2,
  Thermometer,
  Gauge,
  Sparkles,
  CloudFog,
  Info,
  X,
  ChartColumn,
  Download,
  Upload,
  Trash2,
  Check,
  Move3d,
  Undo2,
  PanelLeft,
  Scan,
  CircleHelp,
} from 'lucide';
import {
  db,
  slots,
  bottomRow,
  bottomFits,
  canSetBottom,
  fit,
  incompatibility,
  loads,
  solve,
  optimize,
  copy,
  validate,
  foamLayout,
  parseCurve,
  swap,
} from './engine.js';
import { viewer } from './view.js';
import {workshop,sources as showMethods} from './workshop.js';
import {fanPlot} from './fan-plot.js';
import {validationUI} from './validation.js';
import {pairedUI} from './paired.js';
import { planeExplorer } from './planes.js';
import { sensors } from './sensors.js';
import { startFlow } from './lbm.js';
import { lab, curveEditor, monitoring } from './lab.js';
import { diagnosis } from './analysis.js';
import { openLibrary } from './library-ui.js';
import demo from '../../O11D_RTX4090.json' with { type: 'json' };
import flagship from '../../flagship.json' with {type:'json'};
const initial=()=>validate(copy(flagship.studio));
import { quick, sideIntake, dependencies, restore, needsShowcaseCatalog } from './hardware.js';
import { assess, selectPart, apnx, positionMount, previewMount, checkMountChange } from './compatibility.js';
import {moveGroup, offsetIssue} from './mount.js';
import {layout} from './design.js';
import {engineeringUI} from './engineering-ui.js';
import {twinUI} from './twin-ui.js';
import {explorer, profileAt, selection} from './gallery/explorer.js';

const $ = (id) => document.getElementById(id),
  dialog = $('dialog');
const ico = (icon, n = 17) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">${icon
    .map(
      ([tag, a]) =>
        `<${tag} ${Object.entries(a)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</svg>`;
const safe = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const number = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
const signed = (v, d = 2) => (v > 0 ? '+' : '') + number(Math.abs(v) < 0.005 ? 0 : v, d);
const btn = (id, icon, title, cls = 'icon') =>
  `<button id="${id}" class="${cls}" title="${title}" aria-label="${title}">${ico(icon, 18)}${cls.includes('icon') ? '' : title}</button>`;
const head = (icon, label, extra = '') => `<div class="head"><h2>${ico(icon, 19)}${label}</h2>${extra}</div>`;
const input = (id, label, value, min, max, unit, step = 1) =>
  `<label class="slider" for="${id}"><span>${label}<b id="${id}Text">${value} ${unit}</b></span><input type="range" id="${id}" min="${min}" max="${max}" value="${value}" step="${step}" data-unit="${unit}"></label>`;
const option = (val, title, current) =>
  `<option value="${safe(val)}" ${val === current ? 'selected' : ''}>${safe(title)}</option>`;
const modes = [
  ['flow', Wind, 'Akış'],
  ['heat', Thermometer, 'Sıcaklık'],
  ['pressure', Gauge, 'Basınç'],
  ['dust', CloudFog, 'Toz'],
];
const loadIcons = [Monitor, Gamepad2, Cuboid, Flame, SlidersHorizontal];
const parts = [
  ['case', Box, 'Kasa'],
  ['cpu', Cpu, 'İşlemci'],
  ['gpu', MemoryStick, 'Ekran kartı'],
  ['cooler', Fan, 'İşlemci soğutucu'],
];
const partName = (n) =>
  n
    .replace('NVIDIA GeForce ', '')
    .replace('Thermalright ', '')
    .replace(' (Çift Kule)', '')
    .replace(' ARGB (Kule)', '')
    .replace('AMD Radeon ', 'Radeon ');
const dirName = (d) => (d === 1 ? 'Giriş' : d === -1 ? 'Egzoz' : 'Boş');
const dirIcon = (d) => (d === 1 ? ArrowDownLeft : d === -1 ? ArrowUpRight : Minus);
const dirClass = (d) => (d === 1 ? 'cool' : d === -1 ? 'warm' : 'muted');
const store = {
  hasDraft(){
    try{return ['air8:draft','air2:draft'].some(k=>localStorage.getItem(k)!==null)}catch{return false}
  },
  get(k, def) {
    try {
      return JSON.parse(localStorage.getItem('air8:' + k)??localStorage.getItem('air2:'+k)) ?? def;
    } catch {
      return def;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('air8:' + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};
try {
  restore(store.get('parts4', []));
} catch {
  console.warn('Yerel katalog okunamadı.');
}
function checkedDraft(next){
  validate(next);
  if(next.design.gpuMount){
    const issue=assess(next).findings.find(f=>f.status==='FAIL');
    if(issue)throw Object.assign(Error(`${issue.code} · ${issue.description}`),{code:'GPU_MOUNT_BLOCKED'});
  }
  return next;
}
let s = initial(),
  saved = store.get('saved', []),
  undo = [],redo=[],
  r,
  mode = 'flow',
  timer;
try {
  s = checkedDraft(store.get('draft', s));
} catch {
  s = initial();
}
const toast = (message) => {
  clearTimeout(timer);
  $('toast').textContent = message;
  $('toast').classList.add('show');
  timer = setTimeout(() => $('toast').classList.remove('show'), 3000);
};
const backdrop = () => dialog.close();
function modal(title, body, wide = false) {
  dialog.setAttribute('aria-label', title);
  dialog.className = wide ? 'wide' : '';
  dialog.innerHTML = `<div class="dhead"><h2>${title}</h2>${btn('close', X, 'Kapat')}</div><div class="body">${body}</div>`;
  $('close').onclick = backdrop;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.onclick = (e) => {
  if (e.target === dialog) backdrop();
};
const query=new URLSearchParams(location.search);
const english=query.get('lang')==='en';
const ui=(tr,en)=>english?en:tr;
const presets = loads
  .map(
    (l, i) => `<button data-load="${i}" aria-label="${l}">${ico(loadIcons[i], 18)}<span>${l}</span></button>`,
  )
  .join('');
const logo = `<svg class="logo" width="34" height="34" viewBox="-19 -19 38 38" fill="currentColor" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<path transform="rotate(${i * 60})" d="M-1 -4 Q-7 -10 2 -17 Q10 -18 14 -11 Q4 -15 3 -3Z"/>`).join('')}<circle r="2.8"/></svg>`;
$('studio').innerHTML = `<header><div class="brand">${logo}<strong>Poyraz <span>Flow</span></strong></div>
<nav>${btn('home', Box, 'Simülatör', 'nav active')}${btn('lab', SlidersHorizontal, 'Tasarım', 'nav')}${btn('compare', ChartColumn, 'Karşılaştır', 'nav')}${btn('cfd', Layers, 'OpenFOAM', 'nav')}</nav>
<div class="actions">${btn('help', CircleHelp, 'Model bilgisi')}${btn('profiles', FolderOpen, 'Profiller', 'sub')}${btn('save', Save, 'Kaydet', 'primary')}</div></header>
<main><aside class="left">
<section class="hardware">${head(Cpu, 'Donanım', '<button class="badge" id="library">' + ico(Box, 15) + 'Katalog</button>' + btn('reset', RotateCcw, 'Varsayılana dön'))}
<button id="showBuilds">${ico(Wind,19)}Hazır sistemler${ico(ChevronRight,16)}</button>
<div id="labTools"><button id="gpuWorkshop" class="sub">${ui('GPU · Montaj biçimi','GPU · Mount orientation')}</button><button id="showMethods" class="sub">${ui('Kaynaklar','Sources')}</button></div>
<button id="middleFan" hidden><span></span><b></b></button>
<p id="visionCable" hidden>Alt fanlarla GPU kablosunu kartın üstünden geçirin. M-ATX anakartın ikinci PCIe yuvasında dört yuva kalınlığında kart varsa alt fan kullanmayın.</p>
<div class="fields">${parts
  .map(
    ([k, icon, title]) =>
      `<label class="field"><span>${title}</span><div>${ico(icon)}<select id="${k}" aria-label="${title}">${Object.entries(
        db[k],
      )
        .map(([id, x]) => option(id, partName(x.name), s[k]))
        .join('')}</select>${ico(ChevronDown, 15)}</div></label>`,
  )
  .join('')}</div>
<div id="extraHardware"></div>
<div class="sceneSettings"><label>Görünüm<select id="sceneStyle"><option value="classic">Klasik</option><option value="product">Ürün</option><option value="mount">Montaj</option><option value="flow">Akış</option></select></label>
<label>${ui('Grafik','Graphics')}<select id="renderBudget"><option value="low">${ui('Düşük','Low')}</option><option value="balanced" selected>${ui('Dengeli','Balanced')}</option><option value="high">${ui('Yüksek','High')}</option><option value="studio">${ui('Ürün çekimi','Studio')}</option></select></label>
<label>${ui('Kamera','Camera')}<select id="cameraPreset">${['product','front','rear','top','side','iso'].map((key,i)=>`<option value="${key}">${ui(['Ürün','Ön','Arka','Üst','Yan','İzometrik'][i],key)}</option>`).join('')}</select></label>
<details><summary>Katmanlar ve karşılaştırma</summary>
${Object.entries({glass:'Cam',case:'Kasa kapakları',gpu:'GPU',radiator:'Radyatör grubu',wires:'Kablo'}).map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" checked> ${v}</label>`).join('')}
<p>Katmanlar yalnızca görüntüyü değiştirir. A/B aynı kasada kamera açısını ve görünümü korur.</p>
<div class="choices"><button class="sub" id="pinA">A’yı sakla</button><button class="sub" id="switchAB" disabled>A/B</button></div>
<button class="linebutton" id="saveProduct">4K PNG · Ürün</button><button class="linebutton" id="saveAnalysis">4K PNG · Açıklamalı</button></details></div>
<button class="linebutton" id="apnxExample">${ico(Box)} APNX V2 · örnek düzen</button>
<div id="boardOptions" hidden><label><input type="checkbox" id="boardLow"> Alt anakart konumu · −20,3 mm</label><label><input type="checkbox" id="bracket420"> Ek 420 mm braketi</label></div>
<button class="linebutton" id="engineering">${ico(SlidersHorizontal)} Mühendislik editörü</button>
<button class="linebutton" id="twin">${ico(Cuboid)} Dijital ikiz</button>
<label id="frontMount" hidden><input id="mount" type="checkbox"> Radyatörü öne tak</label>
<div id="apnxRad" hidden><label>APNX V2 · radyatör<select id="apnxPanel"><option value="upper">Sağ üst</option><option value="side">Sağ ön</option><option value="bottom">Alt · filtre çıkarılır</option><option value="rear">Arka · yalnız 120 mm</option></select></label><small>Merkezler tahmini. Alt montajda pompanın devrenin en yüksek noktasında kalmadığını kontrol edin.</small></div>
${input('room', 'Oda sıcaklığı', s.room, 10, 40, '°C', 0.5)}</section>
<section class="fans">${head(Fan, 'Fan düzeni', '<span class="tiny" id="count"></span>')}
<button class="sub" id="lowerIntake" hidden>${ico(ArrowDownLeft,17)}<span id="lowerLabel"></span><b id="lowerAction"></b></button>
<button class="linebutton" id="setLower" hidden>${ico(SlidersHorizontal,16)} Alt fan yuvalarını ayarla</button>
<div id="fanList"></div>
<button class="linebutton" id="allFans">${ico(Settings2)} Toplu fan ayarları</button></section></aside>
<article><div id="workspace" lang="${ui('tr','en')}">
<button id="panels" aria-expanded="true" class="sub">${ico(PanelLeft,16)}${ui('Paneller','Panels')}</button>
<button id="productMode" class="sub">${ui('Ürün','Product')}</button><button id="mountMode" class="sub" aria-pressed="false">${ui('Montaj','Mount')}</button>
<button id="fieldPair" class="sub">${ico(ChartColumn,17)}${ui('A/B kesit','A/B slice')}</button>
<button id="energyReport" class="sub">${ui('Isı ve ölçüm','Heat & data')}</button></div>
<section class="stage" id="stage">
<div class="viewport" id="view"></div>
<output id="sourceLabel">Şematik · hızlı model</output>
<div class="tooltop"><div class="modes">${modes.map(([id, icon, name]) => `<button data-mode="${id}">${ico(icon)}${name}</button>`).join('')}</div>
<div class="tools"><button class="sub" id="lbm" title="2B akış çözümü · WebGL 2">${ico(Waypoints, 16)}2B akış</button>${btn('capture', Camera, 'PNG kaydet')}${btn('full', Maximize, 'Görünümü büyüt')}</div></div>
<div class="stageTitle"><span class="live" id="live"></span><span id="dimensions"></span></div>
<div class="viewTools">${btn('plus', Plus, 'Yakınlaştır')}${btn('minus', Minus, 'Uzaklaştır')}<hr>${btn('side', PanelLeft, 'Yan görünüm')}${btn('angles', Cuboid, 'Üst ve ön görünüm')}${btn('xray', Layers, 'Şeffaf donanım')}${btn('center', Scan, 'Kamerayı sıfırla')}</div>
<div id="analysisBar">${btn('volumeLab', Waypoints, '3B akış', 'sub')}${btn('editLayout', Move3d, 'Yerleşim', 'sub')}<button class="sub" id="diagnose"></button></div>
<div class="legend" id="legend"></div><div class="transport">${btn('pause', Pause, 'Duraklat')}<button id="speed" title="Görselleştirme hızı">1×</button></div>
<div class="hint">${ico(Move3d, 15)} Döndürmek için sürükle <i></i> Düzenlemek için fana tıkla</div>
</section>
<section class="load">${head(Activity, 'Yük profili', '<span id="watt"></span>')}<div class="loads">${presets}</div></section>
</article>
<aside class="right"><section class="thermals">${head(ChartNoAxesCombined, 'Termal analiz', '<button class="badge" id="estimate">Tahmin ' + ico(Info, 13) + '</button>')}
<div id="temps"></div><div id="plot"></div><div id="extra"></div></section>
<section class="balance">${head(Wind, 'Hava dengesi')}<div id="bars"></div><div id="stats"></div>
<button class="primary optimize" id="optimize">${ico(Sparkles, 19)} Otomatik optimize et</button></section></aside></main>
<footer><span>${ico(Box, 14)} <b id="caseLabel"></b><i></i> <span id="volume"></span></span><span id="engine">${ico(Activity, 15)} Hızlı model · Yerel hesaplama</span><span><button id="undo">${ico(Undo2, 14)} Geri al</button><i></i>Poyraz Flow ${RELEASE}</span></footer>`;
let moving = null;
function dropFan(to) {
  if (moving && to && moving !== to) {
    try {
      commitFans(s, moving, to);
      toast(`${slots[moving]} ve ${slots[to]} yer değiştirdi.`);
    } catch (e) {
      toast(e.message);
    }
  }
  moving = null;
  view.focus(null);
}
const view = viewer($('view'),(key,choices)=>{
  if(choices.length===1)return editFan(key);
  modal('Aynı doğrultudaki fanlar',choices.map(k=>`<button class="sub" data-pick="${k}">${slots[k]} · ${dirName(s.fans[k].dir)}</button>`).join(''));
  dialog.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>editFan(b.dataset.pick));
},dropFan,(key,offset,x,y)=>{
  const hint=$('mountHint');hint.hidden=!key;if(!key)return;
  hint.style.left=Math.max(0,Math.min(innerWidth-265,x+12))+'px';hint.style.top=Math.min(innerHeight-95,y+12)+'px';
  try{
    const m=previewMount(s,key,offset,s.fans[key].mountMode,true);
    hint.textContent=slots[key]+' · '+m.offset.map(v=>v.toFixed(1)).join(' / ')+' mm · '+(m.problem||'Bırakarak uygula');
    return ()=>{hint.hidden=true;if(!m.blocked)commit(m.next);else toast(m.problem)};
  }catch(e){hint.textContent=e.message;return ()=>{hint.hidden=true;toast(e.message)}}
});
document.body.insertAdjacentHTML('beforeend','<output id="mountHint" hidden></output>');
$('undo').insertAdjacentHTML('afterend','<button id="redo">İleri al</button>');
$('redo').onclick=()=>restoreHistory(redo,undo);
$('showMethods').onclick=()=>showMethods({modal,safe,ui});
$('gpuWorkshop').onclick=()=>workshop({s,modal,safe,ui,apply(next){commit(next);backdrop();applyStyle('mount')}});
$('apnxExample').onclick=()=>{commit(apnx());view.reset();toast('APNX V2 · Sağ ön ve alt giriş, sağ üst ve arka egzoz. Merkezler tahmini.')};
if(location.hash==='#metrics'){
  Object.defineProperty(window,'sceneResources',{value:()=>view.resources()});
  Object.defineProperty(window,'gpuCenters',{value:()=>view.gpuCenters()});
  Object.defineProperty(window,'sceneCamera',{value:()=>view.camera()});
  Object.defineProperty(window,'baselineAngle',{value:()=>view.camera({yaw:.56,pitch:.27,zoom:1})});
  Object.defineProperty(window,'sceneSlot',{value:key=>view.projectSlot(key)});
  Object.defineProperty(window,'traceStats',{value:()=>view.traceStats()});
}
function fanChange(next,from,to=from){
  if(from!==to){
    if(next.fans[from].locked||next.fans[to].locked)throw Error('Yer değiştirmeden önce iki yuvanın da kilidini açın.');
    next=swap(next,from,to);
  }
  // Compare the final occupied slots with the saved draft, including in-place installs.
  const inPlace=from && from===to;
  const check=checkMountChange(s,next,inPlace?next.fans[from].mountMode:'rail');
  return {next,problem:check.problem,blocked:check.blocked || !!(!inPlace && check.problem)};
}
function commitFans(next,from,to){
  const change=fanChange(next,from,to);
  if(change.blocked)throw Error(change.problem);
  commit(change.next);
}
let comparison,source='Şematik · hızlı model';
function applyStyle(value){
  $('productMode').setAttribute('aria-pressed',String(value==='product'));
  $('stage').dataset.style=value;
  $('sceneStyle').value=value;$('mountMode').setAttribute('aria-pressed',String(value==='mount'));view.style(value);
  $('sourceLabel').textContent=value==='product'?'Ürün · görsel model':value==='mount'?'Montaj · mm':source;
}
$('sceneStyle').onchange=e=>applyStyle(e.target.value);
$('productMode').onclick=()=>applyStyle('product');
$('cameraPreset').onchange=e=>view.preset(e.target.value);
$('renderBudget').onchange=e=>view.quality(e.target.value);
$('fieldPair').onclick=()=>{
  // The switch stores the off-screen layout. Keep A and B in acquisition order.
  const showingA=comparison?.a;
  pairedUI(showingA?comparison.s:s,modal,download,english,showingA?s:comparison?.s);
};
$('energyReport').onclick=()=>validationUI(s,modal,english);
$('panels').onclick=()=>{
  const hidden=document.querySelector('#studio>main').classList.toggle('sceneOnly');
  $('panels').setAttribute('aria-expanded',String(!hidden));
};
const layers=()=>[...document.querySelectorAll('[data-layer]:not(:checked)')].map(el=>el.dataset.layer);
for(const el of document.querySelectorAll('[data-layer]'))el.onchange=()=>view.layers(layers());
function updateSwitch(){
  $('switchAB').disabled=!comparison;
  $('switchAB').textContent=!comparison?'A/B':comparison.a?'B’yi göster':'A’yı göster';
}
$('pinA').onclick=()=>{
  comparison={pin:Symbol(),a:false,s:copy(s),angle:view.camera(),style:$('sceneStyle').value,layers:layers(),mode};
  updateSwitch();
  toast('A saklandı. Düzeni değiştirip A/B ile dönüş yapın.');
};
$('switchAB').onclick=()=>{
  if(s.case!==comparison.s.case)return toast('A/B için aynı kasayı seçin.');
  const old=copy(s);mode=comparison.mode;commit(copy(comparison.s));
  // Keep past pairs immutable: history also holds the off-screen layout.
  comparison={...comparison,s:old,a:!comparison.a};
  applyStyle(comparison.style);view.camera(comparison.angle);
  for(const el of document.querySelectorAll('[data-layer]'))el.checked=!comparison.layers.includes(el.dataset.layer);
  view.layers(comparison.layers);updateSwitch();
};
$('saveProduct').onclick=()=>{const old=$('sceneStyle').value;try{applyStyle('product');download('airflow-urun.png',view.studioPNG())}catch(e){toast(e.message)}finally{applyStyle(old)}};
$('saveAnalysis').onclick=()=>{try{download('airflow-analiz.png',view.studioPNG(`${db.case[s.case].name} · ${$('sourceLabel').textContent} · Hızlı tahmin: CPU ${r.cpuT.toFixed(1)} °C / GPU ${r.gpuT.toFixed(1)} °C`))}catch(e){toast(e.message)}};
for(const id of ['boardLow','bracket420'])$(id).onchange=()=>change(x=>x[id]=$(id).checked);
document.addEventListener('keydown',e=>{
  if(dialog.open||!e.ctrlKey||/input|textarea|select/i.test(e.target.tagName))return;
  if(['z','y'].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo').click()}
});
$('mountMode').onclick=()=>{
  const on=$('mountMode').getAttribute('aria-pressed')!=='true';
  applyStyle(on?'mount':'classic');
  toast(on?'Montaj · boş yuvalar ve kapak arkasındaki fanlar seçilebilir.':'Görünür fan seçimi');
};
let angle = 0;
function context() {
  return {
    s,
    modal,
    table,
    view,
    backdrop,
    sensorReport,
    apply(next) {
      commit(next);
      backdrop();
    },
    markField(label) {
      source=(label.includes('ML')?'Vekil model':label.includes('OpenFOAM')?'OpenFOAM · arşiv':'3B önizleme · sabit alan')+' · '+label;
      applyStyle('flow');
      document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      view.mode('field');
      $('legend').innerHTML = '<button id="clearField" class="cool"></button>';
      $('clearField').textContent = label + ' ×';
      $('clearField').onclick = updateMode;
    },
  };
}
const openLab = (page) =>
  lab(
    context(),
    [Box, Waypoints, Fan, Thermometer, ChartColumn, Activity].map((icon) => ico(icon, 23)),
    page,
  );
$('lab').onclick = () => openLab();
const browse = (k, slot) =>
  openLibrary(
    {
      ...context(),
      store,
      ico,
      safe,
      option,
      json,
      toast,
      // Deleting a local part must not invalidate Redo or the other side of A/B.
      profiles: [s, comparison?.s, ...[...undo,...redo].flatMap(entry=>[
        entry.profile, entry.comparison?.pin===comparison?.pin ? entry.comparison?.s : null,
      ]), ...saved.map(p=>p.data)].filter(Boolean),
    },
    k,
    slot,
  );
$('library').onclick = () => browse();
$('engineering').onclick=()=>engineeringUI({...context(),safe,json});
$('twin').onclick=()=>twinUI({...context(),safe,json,download});
$('volumeLab').onclick = () => openLab('volume');
$('editLayout').onclick = () => openLab('layout');
$('diagnose').onclick = () => openLab('advice');
$('angles').onclick = () => {
  angle = 1 - angle;
  view.angle(angle ? 0 : Math.PI / 2, angle ? Math.PI / 2 - 0.001 : 0);
};
$('xray').onclick = () => $('xray').setAttribute('aria-pressed', view.xray());
$('lbm').onclick = () => {
  modal(
    '2B akış · Lattice Boltzmann',
    `<div class="row"><span id="grid"></span><b id="ticks" class="cool"></b></div>
    <canvas id="lbmView" aria-label="İki boyutlu göreli hız alanı" style="display:block;max-width:100%;max-height:48dvh;margin:auto"></canvas>
    <div class="row"><span>Düşük hız</span><div style="flex:1;height:8px;border-radius:5px;background:linear-gradient(90deg,#091329,#0570bf,#0adbcf,#ffdb61,#ff5224)"></div><span>Yüksek hız</span></div>
    <p id="lbmNote">Oklar yerel hava yönünü gösterir. Ön panel sağda. CPU ve GPU sabit engeldir. Hızlar göreli, adımlar birimsizdir. Yan fanlar, ısı taşınımı ve derinlik için 3B akışı kullanın.</p>
    <div class="choices">${btn('runLbm', Pause, 'Duraklat', 'sub')}${btn('restartLbm', RotateCcw, 'Yeniden başlat', 'sub')}</div>`,
    true,
  );
  try {
    const flow = startFlow($('lbmView'), s, r, (count, w, h) => {
      $('ticks').textContent = `${count} / 3000 adım`;
      $('grid').textContent = `WebGL 2 · ${w} × ${h}`;
      $('runLbm').disabled = count >= 3000;
      if (count >= 3000) $('runLbm').textContent = 'Tamamlandı';
    });
    $('runLbm').onclick = () => {
      $('runLbm').textContent = flow.toggle() ? 'Devam et' : 'Duraklat';
    };
    $('restartLbm').onclick = () => {
      flow.reset();
      $('runLbm').textContent = 'Duraklat';
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('runLbm').click();
    dialog.addEventListener('close', () => flow.stop(), { once: true });
  } catch (e) {
    $('lbmView').hidden = true;
    $('lbmNote').textContent = e.message;
    $('runLbm').disabled = $('restartLbm').disabled = true;
  }
};
function slider(id, on, end) {
  const el = $(id);
  function update() {
    el.style.setProperty('--v', `${(100 * (el.value - el.min)) / (el.max - el.min)}%`);
    $(id + 'Text').textContent = `${el.value.replace('.', ',')} ${el.dataset.unit}`;
  }
  el.oninput = () => {
    update();
    on?.(+el.value);
  };
  el.onchange = () => end?.(+el.value);
  update();
}
const historyEntry=()=>({profile:copy(s),comparison});
function restoreHistory(from,to){
  if(!from.length)return;
  to.push(historyEntry());
  const entry=from.pop();
  // A later pin or a new case supersedes comparisons from the old session.
  if(comparison && entry.comparison?.pin===comparison.pin){
    comparison=entry.comparison;
    updateSwitch();
  }
  commit(entry.profile,false);
}
function commit(next, remember = true) {
  checkedDraft(next);
  if(comparison && comparison.s.case!==next.case){
    comparison=undefined;
    updateSwitch();
  }
  updateMode();
  if (remember) {
    redo.length=0;
    undo.push(historyEntry());
    if (undo.length > 32) undo.shift();
  }
  s = next;
  if (!store.set('draft', s)) toast('Yerel depolama dolu veya kapalı. Profilinizi JSON olarak indirin.');
  render();
}
function change(fn) {
  const x = copy(s);
  fn(x);
  commit(x);
}
function graph(room) {
  const min = Math.floor(room / 10) * 10,
    max = Math.max(60, Math.ceil((Math.max(r.cpuT, r.gpuT) + 3) / 10) * 10);
  const y = (t) => 104 - ((t - min) / (max - min)) * 94;
  const lines = [
    ['cpu', r.cpuT, 9, '#ff935e'],
    ['gpu', r.gpuT, 15, '#36dded'],
  ];
  $('plot').innerHTML =
    `<svg role="img" aria-label="Sabit yükte 60 saniyelik tahmini ısınma" viewBox="0 0 264 129" preserveAspectRatio="none">
    ${[0, 0.333, 0.666, 1].map((t) => `<text x="0" y="${108 - 94 * t}">${Math.round(min + (max - min) * t)}°</text><path stroke="#2b3440" stroke-dasharray="3 4" d="M28 ${104 - 94 * t}h232"/>`).join('')}
    ${[0, 15, 30, 45, 60].map((t) => `<text y="124" x="${28 + t * 3.68}" text-anchor="middle">${t}s</text>`).join('')}
    ${lines
      .map(([id, temp, tau, color]) => {
        const pts = Array.from(
          { length: 61 },
          (_, t) => `${28 + t * 3.73},${y(room + (temp - room) * (1 - Math.exp(-t / tau)))}`,
        );
        return `<linearGradient id="${id}Fill" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".17"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><path fill="url(#${id}Fill)" d="M${pts.join(' L')}V104H28Z"/><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2"/><circle cx="252" cy="${pts.at(-1).split(',')[1]}" r="3" fill="${color}"/>`;
      })
      .join('')}</svg>`;
}
function row(label, val, icon, cls = '') {
  return `<div class="row"><span>${icon ? ico(icon, 16) : ''}${label}</span><b class="${cls}">${val}</b></div>`;
}
function drawMetrics(room = s.room) {
  const issues = diagnosis(s, r);
  $('diagnose').innerHTML = ico(Activity, 16) + (issues.length ? `${issues.length} uyarı` : 'Teşhis');
  $('diagnose').classList.toggle('warm', !!issues.length);
  $('diagnose').title = issues.join('\n') || 'Teşhis ve yükseltme';
  const pressure = r.p > 0.1 ? 'Pozitif' : r.p < -0.1 ? 'Negatif' : 'Dengeli';
  const tone = r.p < -0.1 ? 'warm' : 'mint';
  $('temps').innerHTML = [
    ['CPU', r.cpuT, r.w, 'warm', Cpu],
    ['GPU', r.gpuT, r.g, 'cool', MemoryStick],
  ]
    .map(
      ([name, t, w, c, icon]) =>
        `<div class="temp ${c}"><span>${ico(icon, 16)} ${name}</span><strong>${number(t)}<em>°C</em></strong><small>${w} W</small></div>`,
    )
    .join('');
  graph(room);
  $('extra').innerHTML =
    row('GPU sıcak nokta', number(r.hotspot) + ' °C') +
    row(r.coolant ? 'Sıvı sıcaklığı' : 'Kasa çıkış havası', number(r.coolant ?? r.exhaust) + ' °C');
  $('bars').innerHTML = [
    [1, r.input],
    [-1, r.output],
  ]
    .map(
      ([dir, q]) =>
        `<div class="bar ${dirClass(dir)}"><div>${ico(dirIcon(dir))} ${dirName(dir)}<b>${number(q)} <small>CFM</small></b></div><div class="track"><div style="width:${(100 * q) / Math.max(100, r.input * 1.08, r.output * 1.08)}%"></div></div></div>`,
    )
    .join('');
  $('stats').innerHTML =
    `<div class="pressure ${tone}"><div>${ico(Gauge, 18)} ${pressure} basınç</div><strong>${signed(r.p)} Pa</strong></div>` +
    row('Fan gürültüsü', number(r.noise) + ' dBA', Volume2) +
    row(
      'Toz riski',
      !r.input && !r.output ? 'Belirsiz' : r.dust > 35 ? 'Yüksek' : r.dust > 15 ? 'Orta' : 'Düşük',
      CloudFog,
      r.dust > 5 ? 'warm' : 'mint',
    );
  const E=r.energy,N=r.net,fmt=x=>x==null?'—':number(x,2)+' °C';
  $('stats').insertAdjacentHTML('beforeend',`<details><summary>Basınç ağı ve ısı dengesi</summary>
    <p>Fan giriş ve çıkışında yalnız dış bağlantılar sayılır. Kaçak dahil taze hava ${number(N.fresh*1000,2)} L/s · iç dolaşım ${number(N.internal,1)} CFM.</p>
    <p>${Object.entries(N.P).map(([k,p])=>({main:'Ana kasa',psu:'PSU',ambient:'Ortam',back:'Arka'}[k])+' '+signed(p)+' Pa').join(' · ')}</p>
    <p>GPU emiş ${fmt(r.gpuIn)} · CPU girişi ${fmt(r.cpuIn)} · Radyatör havası ${fmt(E.radIn)} → ${fmt(E.radOut)} · Karışık çıkış ${fmt(E.mixedOutlet)} · Isı ${number(E.heat)} W.</p>
    <p>Hızlı tahmin. Bölme açıklıkları, ters akış ve yerel besleme yaklaşık. Yonga sensörü ve CFD blok ortalaması farklı büyüklüklerdir.</p>
    <p>Dış geri emiş %${number(100*r.recirculated,2)} · egzoz kaynakları mesafeye göre seyreltilir ve giriş debisiyle ağırlıklandırılır. Kapalı dolap veya yönlü dış rüzgâr için doğrulanmadı. Sızıntılar izlenmez.</p>
    ${N.exterior.labels.filter(t=>t.q>0).map(t=>`<p>${slots[t.source]} → ${slots[t.inlet]}: ${number(t.q*1000,3)} L/s</p>`).join('')}
    ${N.edges.filter(e=>e.key).map(e=>`<p>${slots[e.key]} · ${number(e.q*1000,2)} L/s · Δp ${signed(e.dp)} Pa ${e.q<0?'· ters akış':''}</p>`).join('')}</details>`);
  $('watt').innerHTML = `${r.g + r.w} W <span>toplam</span>`;
  if (r.limited) $('watt').textContent = `${r.g + r.w} W · ısıl sınır`;
  $('volume').textContent = number(r.volume) + ' L';
  $('caseLabel').textContent = db.case[s.case].name;
  $('twin').setAttribute('aria-pressed',!!s.twin);
  const c = db.case[s.case];
  $('dimensions').textContent = `${c.grade === 'D' ? '≈ ' : ''}${c.depth} × ${c.height} × ${c.width} mm`;
  $('engine').innerHTML = incompatibility(s)
    ? `${ico(Info, 15)} ${incompatibility(s)}`
    : `${ico(Activity, 15)} Hızlı model · ${s.calibration ? 'Ölçümle düzeltildi' : 'Yerel hesaplama'}`;
  $('estimate').title = 'Isınma grafiği ve sıcaklıklar tahminidir. Model bilgisi için tıklayın.';
  view.update(s, r);
}
function render() {
  r = solve(s);
  drawMetrics();
  for (const [k] of parts) {
    $(k).innerHTML =
      quick(k, [s[k]])
        .map(([id, m]) => option(id, partName(m.name), s[k]))
        .join('') + (k === 'cpu' ? '' : option('more', '＋ Tüm modelleri ara…', ''));
    $(k).title = db[k][s[k]].name;
  }
  const summary = {
    board: db.board[s.board]?.socket ?? 'Anakart',
    psu: s.psu ? db.psu[s.psu].watts + ' W' : 'PSU',
    ram: s.ram ? 'DDR' + db.ram[s.ram].ddr : 'RAM',
  };
  $('extraHardware').innerHTML = Object.entries(summary)
    .map(
      ([key, label]) =>
        `<button data-component="${key}" title="${safe(db[key][s[key]]?.name ?? label + ' seç')}" class="${s[key] ? 'cool' : ''}">${s[key] ? '' : '＋ '}${safe(label)}</button>`,
    )
    .join('');
  $('extraHardware').onclick = (e) => {
    if (e.target.dataset.component) browse(e.target.dataset.component);
  };
  $('room').value = s.room;
  slider(
    'room',
    (v) => {
      r = solve({ ...s, room: v });
      drawMetrics(v);
    },
    (v) => change((x) => (x.room = v)),
  );
  $('frontMount').hidden = db.cooler[s.cooler].type !== 'aio'||s.case==='apnx_v2';
  $('apnxRad').hidden=s.case!=='apnx_v2'||db.cooler[s.cooler].type!=='aio';
  $('apnxPanel').value=s.apnxPanel??(s.frontRad?'side':'upper');
  $('mount').checked = s.frontRad;
  $('mount').nextSibling.textContent =
    sideIntake(s) ? ' Radyatörü yana tak' : ' Radyatörü öne tak';
  $('undo').disabled = !undo.length;
  $('redo').disabled=!redo.length;
  $('boardOptions').hidden=s.case!=='v4_hulctk_cbihy';
  for(const id of ['boardLow','bracket420'])$(id).checked=!!s[id];
  $('count').textContent =
    `${Object.values(r.fans).filter((f) => f.rpm).length} / ${Object.keys(s.fans).length} aktif`;
  const lower = bottomRow(s);
  const middle = s.fans.bottom_mid;
  const shortcut = $('middleFan');
  shortcut.hidden = !middle;
  $('visionCable').hidden = !['vm','vmd'].includes(db.case[s.case].assembly) ||
    !lower?.keys.some(k=>s.fans[k]?.dir);
  if (middle) {
    const row = Object.entries(s.fans).filter(([key])=>key.startsWith('bottom_'));
    const count = row.filter(([,fan])=>fan.dir).length;
    shortcut.firstElementChild.textContent = `${lower?.shroud?'PSU üstü':'Alt sıra'} · ${count}/${row.length} fan`;
    shortcut.lastElementChild.textContent = middle.rad?'Radyatör':middle.locked?'Kilitli':middle.dir?'Orta fanı düzenle':'+ Orta fanı tak';
    shortcut.title = `${slots.bottom_mid} · ${db.fan[middle.model].size} mm · ${dirName(middle.dir)}`;
  }
  $('setLower').hidden = !canSetBottom(s);
  $('lowerIntake').hidden = !lower;
  if (lower) {
    const keys=lower.keys.filter(k=>s.fans[k] && !s.fans[k].rad && !s.fans[k].locked);
    const active = keys.every(k => s.fans[k].dir === 1);
    $('lowerLabel').textContent = `${lower.manual ? 'Özel alt sıra' : lower.shroud ? 'PSU üstü' : 'Alt sıra'} · ${lower.keys.length} × ${lower.size} mm`;
    const status=keys.length<lower.keys.length ? `${keys.length} girişte` : 'Girişte';
    $('lowerAction').textContent = !keys.length ? 'Sabit' : active ? status : 'Giriş yap';
    $('lowerIntake').disabled = active;
    $('lowerIntake').title = !keys.length ? 'Tüm alt yuvalar kilitli veya radyatöre ayrılmış.' :
      active ? 'Düzenlenebilir alt fanların hepsi giriş yönünde.' :
      'Kilitli ve radyatöre ayrılmış yuvaları koruyarak diğer alt fanları girişe ayarla.';
  }
  $('fanList').innerHTML = Object.entries(s.fans)
    .map(
      ([k, f]) =>
        `<button class="fanrow" data-fan="${k}" title="${slots[k]} · ${db.fan[f.model].size} mm · ${dirName(f.dir)}"><span class="${dirClass(f.dir)}">${ico(f.dir ? Fan : Plus, 18)}</span><span>${slots[k]}${f.rad ? ' · Rad' : ''}</span><span class="${dirClass(f.dir)}">${ico(dirIcon(f.dir), 14)}${dirName(f.dir)}</span><small>${r.fans[k]?.rpm ?? '—'} ${f.dir ? 'RPM' : ''}</small>${ico(ChevronRight, 14)}</button>`,
    )
    .join('');
  document.querySelectorAll('[data-fan]').forEach((b) => {
    const k = b.dataset.fan;
    b.onclick = () => editFan(k);
    b.onmouseenter = () => view.focus(k);
    b.onmouseleave = () => view.focus(null);
    b.draggable = !s.fans[k].rad && !!s.fans[k].dir;
    if (b.draggable) b.title += ' · Taşımak için sürükleyin';
    b.ondragstart = (e) => {
      moving = k;
      e.dataTransfer.setData('text/plain', slots[k]);
      e.dataTransfer.effectAllowed = 'move';
    };
    b.ondragover = (e) => {
      if (moving) {
        e.preventDefault();
        view.focus(k);
      }
    };
    b.ondrop = (e) => {
      e.preventDefault();
      dropFan(k);
    };
    b.ondragend = () => dropFan(null);
  });
  document
    .querySelectorAll('[data-load]')
    .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.load === s.load));
}
function updateMode() {
  source=mode==='heat'?'Şematik sıcaklık · tahmin':mode==='pressure'?'Şematik · basınç işareti':'Şematik · hızlı model';
  if(!['mount','product'].includes($('sceneStyle').value))$('sourceLabel').textContent=source;
  view.overlay(null);
  document
    .querySelectorAll('[data-mode]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $('legend').innerHTML = {
    flow: '<span class="cool">Giriş</span><span class="warm">Egzoz</span>',
    heat: '<span class="cool">Soğuk</span><span class="warm">Sıcak</span>',
    pressure: '<span class="mint">Pozitif</span><span class="warm">Negatif</span>',
    dust: '<span class="dust">Toz parçacıkları</span>',
  }[mode];
  view.mode(mode);
}
function transport() {
  $('pause').innerHTML = ico(view.playing ? Pause : Play, 16);
  $('pause').title = view.playing ? 'Duraklat' : 'Oynat';
  $('pause').setAttribute('aria-label', $('pause').title);
  $('live').innerHTML =
    `<i class="${view.playing ? 'on' : ''}"></i> ${view.playing ? 'Önizleme' : 'Duraklatıldı'}`;
}
$('setLower').onclick = () => {
  const options = [120,140].flatMap(size => [1,2,3].filter(n=>bottomFits(s,n,size)).map(count=>({size,count})));
  const current = options.findIndex(o=>o.count===s.lowerOverride?.count && o.size===s.lowerOverride?.size);
  modal('Alt fan yuvaları', `<p>${safe(db.case[s.case].name)} için alt sıra bilgisi eksik. Kasanızdaki yuvaları kontrol ederek bir düzen seçin. Bu ayar yalnızca bu profile kaydedilir.</p>
    <label class="field">Alt sıra<select id="lowerConfig">${option(-1,'Standart önizleme',current)}${options.map(({count,size},i)=>option(i,`${count} × ${size} mm`,current)).join('')}</select></label>
    <p>Yeni yuvalar boş açılır. Çap değişirse alt fanların model ve hız ayarları sıfırlanır. Kaldırılan yuvaların ayarları silinir.</p>
    <div class="err" id="lowerWarning" role="status"></div><button class="primary" id="saveLower">Uygula</button>`);
  let next;
  const preview = () => {
    const selected = options[+$('lowerConfig').value];
    next = copy(s);
    if (selected) next.lowerOverride = selected;
    else delete next.lowerOverride;
    delete next.calibration;
    fit(next);
    const trial=copy(next);
    for(const key of bottomRow(trial)?.keys??[])trial.fans[key].dir=1;
    const report=assess(trial);
    $('lowerWarning').textContent = report.error || report.issues.filter(t=>t.includes('Alt ')).join(' ');
    $('saveLower').disabled = !!report.error || +$('lowerConfig').value===current;
  };
  $('lowerConfig').onchange=preview;
  $('saveLower').onclick=()=>{commit(next);backdrop();};
  preview();
};
function addIntakes(keys) {
  const next = copy(s);
  for (const key of keys) {
    const f = next.fans[key];
    if (!f || f.rad || f.locked) continue;
    f.dir = 1;
  }
  delete next.calibration;
  try {commitFans(next);} catch(e) {toast(e.message);return false;}
  return true;
}
$('middleFan').onclick = () => {
  const fan = s.fans.bottom_mid;
  if (!fan) return;
  if (fan.dir || fan.locked || fan.rad) return editFan('bottom_mid');
  if (addIntakes(['bottom_mid'])) toast(`Alt orta · ${db.fan[fan.model].name} · Giriş`);
};
$('lowerIntake').onclick = () => {
  const lower = bottomRow(s);
  if (!lower) return;
  const keys = lower.keys.filter(k=>s.fans[k]&&!s.fans[k].rad&&!s.fans[k].locked&&s.fans[k].dir!==1);
  if (keys.length && addIntakes(keys)) toast(`${keys.length} alt fan giriş yönüne ayarlandı.`);
};
function mountFeedback(issue,t) {
  const {code,level,actual,allowed,unit,description}=issue;
  const advice={
    MOUNT_RAIL_ALIGNMENT:t('Screw centres or seating plane miss the rail. Reset the position and slide along the rail.','Konumu sıfırlayıp ray boyunca kaydırın.'),
    MOUNT_PANEL_NORMAL:t('Fan is off the panel. Reset the position to seat it on the rail.','Fanın panele oturması için konumu sıfırlayın.'),
    MOUNT_RAIL_UNKNOWN:t('Rail travel is unknown. Reset the position or verify screw locations.','Konumu sıfırlayın veya vida yerlerini kontrol edin.'),
    MOUNT_CLEARANCE_COLLISION:t('Parts overlap. Reset the position or move the interfering part.','Konumu sıfırlayın veya çakışan parçayı taşıyın.'),
    CABLE_PATH_INTERFERENCE:t('Power cable interference. Reroute the cable in Digital twin.',''),
    MOUNT_CAPACITY:t('Panel capacity exceeded. Remove an extra fan.','Paneldeki fazla fanı çıkarın.'),
    MOUNT_THICKNESS:t('Thickness limit exceeded. Choose a thinner fan.','Daha ince bir fan seçin.'),
    MOUNT_VERTICAL_REQUIRED:t('The HYTE Y60 requires a vertical graphics card.','Dikey ekran kartı yerleşimini seçin.'),
    MOUNT_GPU_THICKNESS:t('The card exceeds the stock GPU thickness limit.','Daha ince bir ekran kartı seçin.'),
    MOUNT_RISER_UNKNOWN:t('Estimated vertical position. Check the riser and power cable route. HYTE recommends 60 mm or less for cooling.',''),
    MOUNT_LINK_REQUIRED:t('Use linked UNI FAN units or remove a side fan.','Bağlı UNI FAN kullanın veya bir yan fanı çıkarın.'),
    CLEARANCE_DEFICIT:issue.estimated
      ?t('Estimated GPU cable clearance is insufficient. Check the card and connector dimensions.','Kart ve konnektör ölçülerini kontrol edin.')
      :t('Insufficient clearance. Move the obstructing part or use a smaller one.','Engel oluşturan parçayı taşıyın veya daha küçük bir parça seçin.'),
    RADIATOR_ALIGNMENT:t('Reset the radiator fans together to align them.','Radyatör fanlarının konumunu birlikte sıfırlayın.'),
    RADIATOR_SUPPORT_UNKNOWN:t('Radiator support is uncertain. Check the board height and rail.',''),
    RADIATOR_SUPPORT:t('Choose a radiator size supported on this panel.','Panelin desteklediği bir radyatör boyutu seçin.'),
    RADIATOR_THICKNESS:t('Use a thinner radiator or fan.','Daha ince bir radyatör veya fan kullanın.'),
  }[code]??t('Check the listed component and its limits.','Belirtilen parçayı ve sınırlarını kontrol edin.');
  const measure=n=>`${+n.toFixed(4)} ${t(({temas:'contact',yuva:'slot'})[unit]??unit,unit)??''}`;
  const affected=Object.keys(slots).filter(key=>description.includes(slots[key])).join(' / ').replaceAll('_',' ');
  return [`${code} · ${level}`,t(affected,description),
    Number.isFinite(actual)?`${t('Actual','Ölçü')}: ${measure(actual)}`:'',
    Number.isFinite(allowed)?`${t('Limit','Sınır')}: ${measure(allowed)}`:'',advice].filter(Boolean).join(' · ');
}
function editFan(k) {
  const socket=layout(s).fans.find(a=>a.key===k),m=socket.surface;
  const lang=new URLSearchParams(location.search).get('lang')||document.documentElement.lang;
  const t=(en,tr)=>lang.startsWith('en')?en:tr;
  const confidence=t(m.rails?'CAD rail':m.confidence==='Tahmini'?'Estimated':'Capacity only · rail unknown',m.confidence);
  const f = copy(s.fans[k]),
    size = db.fan[f.model].size;
  modal(
    `${slots[k]} · ${size} mm`,
    `<div class="fanInfo"><b>${t(k.replaceAll('_',' '),slots[k])} · ${t(f.dir===1?'Intake':f.dir?'Exhaust':'Empty',dirName(f.dir))} · ${r.fans[k]?.rpm??0} RPM</b><br>XYZ · ${socket.fanCenter.map(n=>n.toFixed(1).replace('.',t('.',','))).join(' / ')} mm · ${confidence}</div>
    <button id="fanLibrary" class="sub">${ico(Box)} Katalogdan fan seç</button><label class="field">Fan modeli<select id="fanModel">${quick(
      'fan',
      [f.model],
    )
      .filter(([, m]) => m.size === size)
      .map(([id, m]) => option(id, m.name, f.model))
      .join('')}</select></label>
    <div class="choices">${[1, -1, 0].map((d) => `<button data-dir="${d}" class="${dirClass(d)}" aria-pressed="${f.dir === d}" ${f.rad && f.dir !== d ? 'disabled' : ''}>${ico(dirIcon(d))} ${dirName(d)}</button>`).join('')}</div>
    ${f.rad ? '<small>Radyatör akış yönü montaj konumuna bağlı.</small>' : ''}
    ${
      !f.rad
        ? `<label class="field">Yuva<select id="target">${Object.entries(s.fans)
            .filter(([, a]) => !a.rad && db.fan[a.model].size === size)
            .map(([key]) =>
              option(key, slots[key] + (key !== k && s.fans[key].dir ? ' · yer değiştir' : ''), k),
            )
            .join('')}</select></label>`
        : ''
    }
    <details id="mountDetails" lang="${t('en','tr')}"><summary>${t('Physical mounting','Fiziksel montaj')} · ${confidence}</summary><p>${t(m.geometry.startsWith('STEP')?'STEP · approximate seating plane':'Estimated centre',m.geometry)} · ${m.chambers.join(' ↔ ')} · ${m.bolt} mm ${t('screw spacing','vida aralığı')} · ${Math.round(m.area*1e6)} mm²</p>
    <label class="field">${t('Mount','Bağlantı')}<select id="mountKind" aria-describedby="mountNote">${[t('Rail','Ray'),t('Custom bracket','Özel braket'),t('Free experiment','Serbest deney')].map((label,i)=>option(['rail','bracket','free'][i],label,m.mode)).join('')}</select></label>
    <div class="mountXYZ">${socket.p.map((_,i)=>`<label>Δ${'XYZ'[i]} · mm<input required type="number" step="any" min="-200" max="200" aria-describedby="mountNote" id="delta${i}" value="${s.mounts?.[k]?.[i]??0}"></label>`).join('')}</div>
    <label class="field">${t('Mount angle','Montaj açısı')}<select id="fanTurn" aria-describedby="mountNote">${[0,90,180,270].map(t=>option(t,t+'°',f.turn??0)).join('')}</select></label>
    <label><input type="checkbox" id="spin" ${f.spin===-1?'checked':''}> ${t('Reverse rotor','Rotoru ters döndür')}</label><label><input type="checkbox" id="lockFan" ${f.locked?'checked':''}> ${t('Lock position and settings','Konumu ve ayarları kilitle')}</label>
    <button type="button" class="sub" id="zeroMount">${t('Reset position','Konumu sıfırla')}</button><p id="mountNote" role="status" aria-live="polite" aria-atomic="true" style="overflow-wrap:anywhere"></p></details>
    ${input('rpm', 'Devir sınırı', f.rpm, 400, db.fan[f.model].max_rpm, 'RPM', 1)}
    <label><input id="pwm" type="checkbox" ${f.pwm ? 'checked' : ''}> Yüke göre ayarla · %32–100 PWM</label>
    <details id="operatingPoint"><summary>${t('Applied settings · operating point','Uygulanan ayarlar · çalışma noktası')}</summary>${fanPlot(s,k,lang.startsWith('en'))}</details>
    <details><summary>Basınç–debi eğrisi (P–Q)</summary><p>Maksimum devir için her satıra CFM,Pa girin veya CSV açın. Boş bırakırsanız yaklaşık eğri kullanılır.</p><textarea id="curve" aria-label="CFM ve Pa değerleri" placeholder="0,19&#10;25,14&#10;50,0">${f.curve?.map((x) => x.join(',')).join('\n') ?? ''}</textarea><input type="file" id="curveFile" accept=".csv,.txt"></details>
    <div class="err" id="error" role="alert"></div><button class="primary" id="apply">${ico(Check)} Değişiklikleri uygula</button>`,
  );
  slider('rpm');
  const fields=[0,1,2].map(i=>$('delta'+i)),note=$('mountNote');
  const target=()=>f.rad?k:$('target').value;
  const slotName=key=>t(key.replaceAll('_',' '),slots[key]);
  function previewPosition(reset=false){
    const mode=$('mountKind').value,to=target(),offset=fields.map(field=>field.valueAsNumber);
    const label=`${slotName(k)}${to!==k?' → '+slotName(to):''} · ${reset?t('Position reset','Konum sıfırlandı'):t('Preview','Önizleme')}`;
    $('error').textContent='';
    fields.forEach(field=>field.setAttribute('aria-invalid',String(!field.validity.valid)));
    // Validate before grouping: a vector containing only zeroes and NaN could be discarded as a reset.
    const invalid=offsetIssue({fans:s.fans,mounts:{[k]:offset}});
    $('apply').disabled=!!invalid;
    if(invalid){
      const axes=fields.map((field,i)=>field.validity.valid?'':`Δ${'XYZ'[i]}`).filter(Boolean).join(', ');
      note.textContent=`${label} · ${invalid.code} · ${invalid.level} · ${axes}: ${t('Enter a number within','Bir sayı girin:')} ±${invalid.allowed} mm. ${t('CFD blocked','CFD engellendi')}.`;
      return;
    }
    try{
      let next,positionError;
      try{({next}=positionMount(s,k,offset,mode))}catch(e){
        // A rail lift is rejected before positionMount returns. Assess the attempted geometry for its measurements.
        positionError=e;
        next=moveGroup(s,k,offset,mode);
      }
      next.fans[k]={...f,rpm:+$('rpm').value,pwm:$('pwm').checked,mountMode:mode,turn:+$('fanTurn').value,
        spin:$('spin').checked?-1:1,locked:$('lockFan').checked};
      const change=fanChange(next,k,to),report=assess(change.next);
      const issue=report.findings.find(x=>x.description===change.problem)??report.findings.find(x=>x.blocksCfd)??report.findings[0];
      const blocked=!!positionError||change.blocked;
      const status=[label,blocked?t('Cannot apply','Uygulanamaz'):'',
        !f.dir?t('Empty slot: fan fit not checked','Boş yuva: fan uyumu denetlenmedi'):'',
        issue?`${report.status} · ${mountFeedback(issue,t)}`:positionError?t('Check the panel offset or reset the position.',positionError.message):t('No mechanical issues detected.','Mekanik sorun saptanmadı.'),
        report.findings.length>1?`${t('Other findings','Diğer bulgular')}: ${report.findings.length-1}`:'',
        report.cfdBlocked?t('CFD blocked','CFD engellendi'):positionError?t('CFD not checked','CFD denetlenmedi'):t('No mechanical CFD block','Mekanik CFD engeli yok')];
      note.textContent=status.filter(Boolean).join(' · ');
      return {...change,blocked,problem:positionError?.message??change.problem};
    }catch(e){
      note.textContent=`${label} · ${t('Cannot check the mount. Check slot locks and fan settings.',e.message)} · ${t('CFD not checked','CFD denetlenmedi')}`;
      return {blocked:true,problem:e.message};
    }
  }
  $('mountDetails').oninput=()=>previewPosition();
  if(!f.rad)$('target').onchange=()=>previewPosition();
  $('zeroMount').onclick=()=>{
    for(const field of fields)field.value=0;
    $('fanTurn').value=0;
    $('mountKind').value='rail';
    previewPosition(true);
  };
  previewPosition();
  $('fanLibrary').onclick = () => browse('fan', k);
  const saveControl = curveEditor(f);
  $('fanModel').onchange = () => {
    f.model = $('fanModel').value;
    if($('curve').value)toast('Özel P–Q eğrisini yeni model için kontrol edin.');
    $('rpm').max = db.fan[f.model].max_rpm;
    slider('rpm');
    $('rpm').dispatchEvent(new Event('input'));
    previewPosition();
  };
  $('curveFile').onchange = async (e) => {
    if (e.target.files.length) $('curve').value = await e.target.files[0].text();
  };
  document.querySelectorAll('[data-dir]').forEach(
    (b) =>
      (b.onclick = () => {
        f.dir = +b.dataset.dir;
        document.querySelectorAll('[data-dir]').forEach((a) => a.setAttribute('aria-pressed', a === b));
        previewPosition();
      }),
  );
  $('apply').onclick = () => {
    try {
      f.rpm = +$('rpm').value;
      f.pwm = $('pwm').checked;
      saveControl();
      delete f.curve;
      if ($('curve').value.trim()) f.curve = parseCurve($('curve').value);
      const change=previewPosition();
      if(!change)return;
      if(change.blocked)throw Error(t(note.textContent,change.problem));
      commit(change.next);
      backdrop();
    } catch (e) {
      $('error').textContent = e.message;
    }
  };
}
function topFans() {
  modal(
    'Toplu fan ayarları',
    `${input('filter', 'Filtre direnci', s.filter, 0, 100, '%')}<p>Direnç arttıkça fanların çalışma debisi azalır. Arka açıklık filtresizdir.</p>
    <label><input type="checkbox" id="sync"> Hızları eşitle ve sıcaklık eğrilerini kaldır</label>${input('syncRPM', 'Azami devrin yüzdesi', 80, 30, 100, '%')}
    <label><input type="checkbox" id="syncPWM"> Eşitlenen fanlara yük takibi ekle</label><button class="primary" id="apply">Uygula</button>`,
  );
  slider('filter');
  slider('syncRPM');
  const toggle = () => {
    $('syncRPM').disabled = $('syncPWM').disabled = !$('sync').checked;
  };
  toggle();
  $('sync').onchange = toggle;
  $('apply').onclick = () => {
    change((x) => {
      x.filter = +$('filter').value;
      if ($('sync').checked)
        for (const f of Object.values(x.fans))
          if (f.dir&&!f.locked) {
            f.rpm = Math.max(400, Math.round((db.fan[f.model].max_rpm * +$('syncRPM').value) / 100));
            f.pwm = $('syncPWM').checked;
            delete f.control;
          }
    });
    backdrop();
  };
}
function custom() {
  modal(
    'Özel yük',
    `${input('cpuW', 'CPU gücü', s.cpuW, 0, 400, 'W')}${input('gpuW', 'GPU gücü', s.gpuW, 0, 700, 'W')}<button class="primary" id="apply">Uygula</button>`,
  );
  slider('cpuW');
  slider('gpuW');
  $('apply').onclick = () => {
    change((x) => {
      x.load = 4;
      x.cpuW = +$('cpuW').value;
      x.gpuW = +$('gpuW').value;
    });
    backdrop();
  };
}
function table(a, b) {
  const x = solve(a),
    y = solve(b);
  const data = [
    ['CPU', 'cpuT', '°C'],
    ['GPU', 'gpuT', '°C'],
    ['Giriş', 'input', 'CFM'],
    ['Egzoz', 'output', 'CFM'],
    ['Basınç', 'p', 'Pa'],
    ['Kasa fanları', 'noise', 'dBA'],
    ['Toz geçişi', 'dust', '%'],
  ];
  return `<div class="scroll"><table><thead><tr><th>Ölçüt</th><th>A</th><th>B</th><th>Fark</th></tr></thead><tbody>${data.map(([n, k, u]) => `<tr><td>${n} (${u})</td><td>${number(x[k], 2)}</td><td>${number(y[k], 2)}</td><td>${signed(y[k] - x[k])}</td></tr>`).join('')}</tbody></table></div>`;
}
function optimizer(goal = 'balanced') {
  const { best, count } = optimize(s, goal);
  const changes = Object.entries(best.fans).filter(
    ([k, f]) => f.dir && (s.fans[k].rpm !== f.rpm || s.fans[k].dir !== f.dir),
  );
  modal(
    'Fan optimizasyonu',
    `<label class="field">Öncelik<select id="goal">${Object.entries({
      balanced: 'Dengeli',
      cpu: 'CPU soğutma',
      gpu: 'GPU soğutma',
      quiet: 'Sessiz çalışma',
      dust: 'Düşük toz riski',
    })
      .map(([k, v]) => option(k, v, goal))
      .join('')}</select></label>
    <button class="sub" id="moveOptimize">Fan sayısı ve yerleşimini de optimize et</button>
    <p>${count} yön ve hız adayı değerlendirildi. A: mevcut, B: öneri. Sıcaklık eğrili fanlar ve radyatörün yönü korunur. Değerler hızlı model tahminidir.</p>${table(s, best)}
    ${changes.map(([k, f]) => row(slots[k], `${dirName(f.dir)} · ${f.rpm} RPM`, Fan, dirClass(f.dir))).join('') || '<p>Bu hedef için daha iyi bir aday bulunamadı.</p>'}
    <button class="primary" id="accept" ${changes.length ? '' : 'disabled'}>${ico(Check)} Öneriyi uygula</button>`,
    true,
  );
  $('goal').onchange = () => optimizer($('goal').value);
  $('moveOptimize').onclick = () => openLab('placement');
  $('accept').onclick = () => {
    commit(best);
    backdrop();
    toast('Öneri uygulandı. Geri al ile önceki düzene dönebilirsiniz.');
  };
}
const download = (name, data) => {
  const a = document.createElement('a');
  a.download = name;
  a.href = data;
  a.click();
};
const json = (name, data) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  download(name, url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
function profiles(save = false) {
  modal(
    save ? 'Profili kaydet' : 'Profiller',
    `<form id="saveForm"><input aria-label="Profil adı" id="profileName" maxlength="42" required placeholder="Profil adı" value="${safe('Düzen ' + (saved.length + 1))}"><button class="primary">${ico(Save)} Kaydet</button></form>
    ${saved.map(({ name }, i) => `<div class="row saved"><button data-open="${i}">${ico(FolderOpen)} ${safe(name)}</button>${btn('delete' + i, Trash2, 'Profili sil')}</div>`).join('') || '<p>Henüz kayıtlı profil yok. Profiller bu tarayıcıda saklanır.</p>'}
    ${btn('newShowcase', Box, ui('Yeni vitrin profilini aç','Open the new showcase build'), 'primary')}
    ${btn('example4', Box, 'Referans deney · O11D EVO RGB + RTX 4090', 'sub')}
    <div class="choices">${btn('import', Upload, 'İçe aktar', 'sub')}${btn('export8', Download, 'V8 JSON indir', 'sub')}${btn('export', Download, 'Eski biçim ↓', 'sub')}</div><input type="file" hidden id="jsonFile" accept=".json"><div id="error" class="err"></div>`,
  );
  $('newShowcase').onclick=()=>{commit(initial());backdrop()};
  $('example4').onclick = () => {
    try {
      commit(copy(demo.studio));
      backdrop();
      toast('Örnek sistem yüklendi. Geri al ile önceki düzene dönebilirsiniz.');
    } catch {
      $('error').textContent = 'Bu katalog sürümünde örnek sistemin bir parçası eksik.';
    }
  };
  if (save) $('profileName').select();
  $('saveForm').onsubmit = (e) => {
    e.preventDefault();
    const name = $('profileName').value.trim();
    if (!name || saved.some((p) => p.name === name)) {
      $('error').textContent = 'Benzersiz bir profil adı girin.';
      return;
    }
    const list = [...saved, { name, data: copy(s) }];
    if (!store.set('saved', list)) {
      $('error').textContent = 'Tarayıcı depolaması kullanılamıyor. JSON olarak indirin.';
      return;
    }
    saved = list;
    backdrop();
    toast('Profil kaydedildi: ' + name);
  };
  saved.forEach(({ data }, i) => {
    $('delete' + i).onclick = () => {
      if (!confirm('Bu profil silinsin mi?')) return;
      saved.splice(i, 1);
      store.set('saved', saved);
      profiles();
    };
    document.querySelector(`[data-open="${i}"]`).onclick = () => {
      try {
        commit(copy(data));
        backdrop();
      } catch {
        $('error').textContent =
          'Bu profilin yerel parçaları eksik veya profil geçersiz. JSON yedeğini içe aktarın.';
      }
    };
  });
  $('export8').onclick=()=>json('airflow-v8.json',{version:8,studio:copy(s),parts:dependencies(s)});
  $('export').onclick = () => {
    if(s.design.gpuMount||needsShowcaseCatalog(s)){
      $('error').textContent='Hardware Lab · V8 JSON indir seçeneğini kullanın.';return;
    }
    if(s.case==='apnx_v2'||Object.keys(s.fans).some(k=>k.startsWith('floor_')&&s.fans[k].dir)){
      $('error').textContent='Bu düzen eski sürümlerde desteklenmeyen yuvalar içeriyor. V8 JSON indir seçeneğini kullanın.';return;
    }
    const studio=copy(s),parts=dependencies(s);
    const shape=db.case[s.case];
    const middle=s.fans.bottom_mid;
    const changedRows=shape.shroud120||(shape.top140&&s.fans.top_mid&&!s.fans.top_mid.rad)||
      (shape.side140&&db.fan[s.fans.side_mid?.model]?.size===140&&!s.fans.side_mid.rad)||
      (shape.bottom120===3&&middle&&(middle.dir||middle.model!=='standard_120'||middle.rpm!==1100||middle.pwm||middle.curve||middle.control));
    const v5=s.tuning||s.mounts||changedRows||s.gpu.startsWith('v5_')||parts.some(p=>p.base.startsWith('v5_'));
    if(!s.twin&&!v5&&shape.bottom120===3)delete studio.fans.bottom_mid;
    const lower=bottomRow(s);
    const newRow=lower && !(shape.shroud120 || shape.bottom120===3);
    const v6=s.twin||newRow||s.case.startsWith('v6_')||Object.values(s.fans).some(f=>f.model.startsWith('v6_'))||parts.some(p=>p.base.startsWith('v6_'));
    json('airflow-profil.json',{version:v6?6:v5?5:4,studio,parts});
  };
  $('import').onclick = () => $('jsonFile').click();
  $('jsonFile').onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file || file.size > 16 * 1024 * 1024) throw Error('Profil 16 MB sınırını aşıyor.');
      const data = JSON.parse(await file.text());
      if (![2,3,4,5,6,8].includes(data.version)) throw Error('Geçersiz sürüm');
      if (data.version >= 4 && data.parts?.length) restore(data.parts, store, () => checkedDraft(data.studio));
      commit(validate(data.studio));
      backdrop();
      toast('Profil yüklendi.');
    } catch (e) {
      $('error').textContent = e.code==='GPU_MOUNT_BLOCKED'?e.message:ui('Studio 2–6 veya 8 profil JSON dosyasını ve yerel depolamayı kontrol edin.','Check the Studio 2–6 or 8 JSON file and local storage.');
    }
  };
}
function compare() {
  const items = [
    { name: 'Geçerli profil', data: s },
    ...saved.filter(({ data }) => {
      try {
        return !!checkedDraft(copy(data));
      } catch {
        return false;
      }
    }),
    { name: 'Flagship Gaming v1', data: initial() },
  ];
  if (undo.length) items.splice(1, 0, { name: 'Önceki düzen', data: undo.at(-1).profile });
  modal(
    'Profil karşılaştırması',
    `<div class="choices">${['A', 'B'].map((l, i) => `<label class="field">${l}<select id="pick${l}">${items.map(({ name }, j) => option(j, name, i)).join('')}</select></label>`).join('')}</div><div id="comparison"></div><p>Fark = B − A. Tahminler profilin kendi yük ve oda sıcaklığı ayarını kullanır.</p>`,
    true,
  );
  const refresh = () => {
    const [a, b] = ['A', 'B'].map((k) => items[$('pick' + k).value].data);
    $('comparison').innerHTML =
      table(a, b) +
      [a, b]
        .map(
          (x, i) =>
            `<p>${i ? 'B' : 'A'} · ${['case', 'cpu', 'gpu', 'cooler', 'board', 'ram', 'psu']
              .filter((k) => x[k])
              .map((k) => safe(db[k][x[k]].name))
              .join(' · ')} · ${loads[x.load]} · ${x.room} °C · ${Object.keys(solve(x).fans).length} fan</p>`,
        )
        .join('');
  };
  $('comparison').insertAdjacentHTML(
    'afterend',
    btn('readSensors', Activity, 'Sensör kaydıyla karşılaştır', 'sub'),
  );
  $('readSensors').onclick = sensorReport;
  $('readSensors').insertAdjacentHTML(
    'afterend',
    btn('liveSensors', Activity, 'Canlı ölçüm ve kalibrasyon', 'sub'),
  );
  $('liveSensors').onclick = () => openLab('monitoring');
  $('pickA').onchange = $('pickB').onchange = refresh;
  refresh();
}
function sensorReport() {
  modal(
    'Tahmin ve sensör ölçümleri',
    `<p>Geçerli profille aynı yük ve oda sıcaklığında kaydedilmiş bir HWiNFO CSV dosyası seçin. Sütunları ve birimleri kontrol edin. Tabloda dosyanın tamamındaki sayısal örneklerin ortalaması ve tepe değeri kullanılır.</p>
  <input type="file" accept=".csv,.txt,.tsv" id="sensorFile" aria-label="Sensör kaydı"><div class="err" id="sensorError"></div><div id="sensorFields" class="fields"></div><div id="sensorTable"></div><button class="sub" id="return">Profillere dön</button>`,
    true,
  );
  $('return').onclick = compare;
  const fields = [
    ['CPU · °C', r.cpuT, /cpu.*(package|tctl|temp|sıcak).*°?c\]?$/i],
    ['GPU · °C', r.gpuT, /gpu (temperature|sıcaklık)/i],
    ['CPU · W', r.w, /cpu.*(power|güç).*w\]?$/i],
    ['GPU · W', r.g, /gpu (power|güç).*w\]?$/i],
  ];
  $('sensorFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    $('csvCalib')?.remove();
    $('sensorFields').innerHTML = $('sensorTable').innerHTML = $('sensorError').textContent = '';
    try {
      if (file.size > 25 * 1024 * 1024) throw Error('En fazla 25 MB boyutunda bir kayıt seçin.');
      const bytes = await file.arrayBuffer();
      let text = new TextDecoder().decode(bytes);
      if (text.includes('\ufffd')) text = new TextDecoder('windows-1254').decode(bytes);
      const cols = sensors(text);
      $('sensorFields').innerHTML = fields
        .map(([label, , match], i) => {
          const best = cols.find((x) => match.test(x.label));
          return `<label class="field">${label}<select id="sensor${i}"><option value="">Ölçüm seçin</option>${cols.map((c) => option(c.i, `${c.i + 1} · ${c.label}`, best?.i)).join('')}</select></label>`;
        })
        .join('');
      const draw = () => {
        $('sensorTable').innerHTML =
          `<div class="scroll"><table><tr><th>Değer</th><th>Tahmin</th><th>Ort.</th><th>Tepe</th><th>Ort. − tahmin</th></tr>${fields
            .map(([label, value], i) => {
              const a = cols.find((c) => String(c.i) === $('sensor' + i).value);
              return `<tr><td>${label}</td><td>${number(value)}</td><td>${a ? number(a.mean) : '—'}</td><td>${a ? number(a.max) : '—'}</td><td>${a ? signed(a.mean - value, 1) : '—'}</td></tr>`;
            })
            .join('')}</table></div>`;
      };
      $('sensorFields').onchange = draw;
      $('sensorTable').insertAdjacentHTML(
        'afterend',
        '<button class="sub" id="csvCalib">Ortalamaları kalibrasyona aktar</button>',
      );
      $('csvCalib').onclick = () => {
        const values = fields.map((_, i) => cols.find((c) => String(c.i) === $('sensor' + i).value)?.mean);
        if (values.every(Number.isFinite)) monitoring(context(), values);
        else $('sensorError').textContent = 'Dört sütunu da seçin.';
      };
      draw();
    } catch (error) {
      if ($('sensorError')) $('sensorError').textContent = error.message;
    }
  };
}
function resultTable(csv) {
  const [header, ...rows] = csv
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split(',').map((x) => x.trim()));
  const dust = header.includes('filter_capture'),
    tower = header.includes('cpu_rise_C');
  const cols = dust
    ? ['filter_capture', 'card_dust_pct', 'case_mean_dust_pct_at_end', 'unfiltered_share_of_entering_air_pct']
    : tower
      ? ['gpu_rise_C', 'cpu_rise_C', 'case_pressure_Pa']
      : ['card_intake_rise_K', 'radiator_intake_rise_K', 'case_gauge_pressure_Pa'];
  const names = dust
    ? ['Filtre %', 'GPU toz %', 'Kasa toz %', 'Filtresiz %']
    : ['GPU Δ°C', tower ? 'CPU Δ°C' : 'Rad. Δ°C', 'Pa'];
  if (!rows.length || !['layout', ...cols, ...(dust ? [] : ['window_s'])].every((k) => header.includes(k)))
    throw Error(
      'Beklenen dosya: summary.csv, aio_summary.csv, aio_radiator_summary.csv veya dust_summary.csv.',
    );
  return `<div class="scroll"><table><thead><tr><th>Düzen${dust ? '' : ' · zaman (s)'}</th>${names.map((n) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows
    .map((values) => {
      const at = (k) => values[header.indexOf(k)];
      if (!at('layout') || cols.some((k) => !at(k) || !Number.isFinite(+at(k))))
        throw Error('Eksik veya geçersiz CSV satırı.');
      return `<tr><td>${safe(at('layout'))}${dust ? '' : ' · ' + safe(at('window_s'))}</td>${cols.map((k) => `<td>${number(+at(k) * (k === 'filter_capture' ? 100 : 1), k.endsWith('Pa') ? 3 : 2)}</td>`).join('')}</tr>`;
    })
    .join('')}</tbody></table></div>`;
}
function cfd() {
  let layout,
    why = '';
  try {
    layout = foamLayout(s);
  } catch (e) {
    why = e.message;
  }
  modal(
    'OpenFOAM · CFD',
    `<h3>Bu profille çalışma hazırla</h3>
    ${
      why
        ? `<p class="warm">${safe(why)}</p>`
        : `<p>440 × 460 × 210 mm · ${layout.geometry || 'kule'} · CPU ${r.w} W · GPU ${r.g} W · ${s.room} °C. Fan debileri bu yükte sabitlenir. Çözüm için WSL ve OpenFOAM gerekir.</p>
    <button class="primary" id="foamExport">${ico(Download)} Çalışma dosyasını indir</button><p>İndirilen JSON’u <b>Studio_CFD.bat</b> dosyasına sürükleyin. Başlatıcı ayrı bir düzen oluşturur. Çözüm bitince <b>results</b> klasöründeki özet CSV’yi burada açın.</p>`
    }
    <hr>${btn('planes', Layers, 'Hız, sıcaklık ve basınç kesitleri', 'sub')}<h3>Sonuçları incele</h3><div class="choices"><select id="sample" aria-label="Örnek rapor">${['Kule', 'Üst AIO', 'Ön / üst radyatör', 'Toz'].map((v, i) => option(i, v, 0)).join('')}</select>${btn('openReport', Upload, 'CSV aç', 'sub')}</div><input type="file" id="report" hidden accept=".csv">
    <p id="source"></p><div id="results"></div><p>Δ°C: soğutucuya giren havanın oda sıcaklığına göre artışı. Pa: kasa ile oda arasındaki basınç farkı. Toz oranları odadaki yoğunluğa göre verilmiştir.</p>`,
    true,
  );
  if (layout) $('foamExport').onclick = () => json('studio-cfd.json', { version: 2, layout, studio: s });
  $('planes').onclick = () => planeExplorer(modal, cfd);
  const show = () => {
    $('source').textContent =
      'Paketle gelen örnek · Referans: CPU 150 W / GPU 300 W. Geçerli profil ayrı hesaplanır.';
    $('results').innerHTML = resultTable(BUILTIN_CSV[$('sample').value]);
  };
  $('sample').onchange = show;
  show();
  $('openReport').onclick = () => $('report').click();
  $('report').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      $('results').innerHTML = resultTable(await file.text());
      $('source').textContent =
        `Yerel rapor · ${file.name} · Ayarlar için runs klasöründeki model.json dosyasına bakın.`;
    } catch (error) {
      $('results').textContent = error.message;
      $('source').textContent = 'CSV okunamadı.';
    }
  };
}
function help() {
  modal(
    `Poyraz Flow ${RELEASE} · ${ui('Hakkında','About')}`,
    `<p>${ui('Hardware Lab ile fanları yerleştirin, GPU ile cam arasındaki tahmini açıklığı inceleyin ve iki düzeni aynı kesitte karşılaştırın. Braketli GPU için ayrıntılı CFD kapalıdır.',
      'Use Hardware Lab to place fans, inspect estimated GPU clearance and compare two layouts at the same depth. Detailed CFD is unavailable with a GPU bracket.')}</p>`+
    `<h3>3B önizleme</h3><p>Kasayı sürükleyin, tekerlekle yakınlaştırın. Fanı veya listedeki yuvasını seçerek yönünü, hızını ve eğrisini değiştirin. Listeden aynı boyutta bir yuvaya sürükleyebilirsiniz. Soğutucu veya radyatör montajı değişince fan düzeni yenilenir. Dış ölçüler katalogdan gelir; iç parçalar ve montaj konumları şematiktir.</p>
  <h3>Hesaplama</h3><p>Fan eğrileri ile filtre, radyatör ve kaçak kayıpları dengelenir. CSV olmayan fanlarda yaklaşık parabol kullanılır. PWM, işlemci veya ekran kartının göreli yüküne bağlıdır. Optimizasyon takılı fanların yönlerini ve dört ortak hız çarpanını dener.</p>
  <p>Sıcaklıklar ısı direnci ve hava debisine dayalı tahminlerdir. Grafik sabit yükte örnek ısınma eğrisidir. Gürültü yalnız kasa ve radyatör fanlarını kapsar. Toz riski filtrelerden ve kaçaklardan geçen tahmini paya dayanır. Tasarım menüsünde ölçümlerle düzeltme yapabilirsiniz.</p>
  <h3>Görsel katmanlar</h3><p>Ana görünümdeki akış çizgileri, ısı renkleri, basınç ve toz parçacıkları temsilidir. Hesaplanan izler için 3B akış ekranında bir kesit seçip Kasada izle düğmesine basın. Bu deneysel alanlar birimsizdir. OpenFOAM menüsünde çözüm özetlerini ayrı olarak inceleyebilirsiniz.</p>`,
  );
}
for (const [k] of parts)
  $(k).onchange = () => {
    if ($(k).value === 'more') {
      $(k).value = s[k];
      browse(k);
      return;
    }
    try{
      const next = selectPart(s, k, $(k).value);
      const warning = incompatibility(next);
      if(warning)throw Error(warning);
      commit(next);
    }catch(e){
      toast(e.message);
      render();
    }
  };
$('apnxPanel').onchange=()=>{
  const next=copy(s);next.apnxPanel=$('apnxPanel').value;
  if(next.apnxPanel==='bottom')next.design.bottom=0;
  fit(next);
  const warning=incompatibility(next);
  if(warning){toast(warning);render();return}
  const removed=Object.keys(s.fans).filter(k=>s.fans[k].dir&&!s.fans[k].rad&&(!next.fans[k]||next.fans[k].rad));
  const note=[removed.length?'Sökülecek fanlar: '+removed.map(k=>slots[k]).join(', '):'',next.apnxPanel==='bottom'?'Alt filtre çıkarılacak.':''].filter(Boolean).join(' ');
  if(note&&!confirm(note+' Devam edilsin mi?')){render();return}
  commit(next);
};
$('mount').onchange = () => {
  const next = copy(s);
  next.frontRad = $('mount').checked;
  fit(next);
  const warning = incompatibility(next);
  if (warning) {
    toast(warning);
    render();
    return;
  }
  commit(next);
};
document.querySelectorAll('[data-mode]').forEach(
  (b) =>
    (b.onclick = () => {
      mode = b.dataset.mode;
      if(['product','mount'].includes($('sceneStyle').value))applyStyle('flow');
      updateMode();
    }),
);
document
  .querySelectorAll('[data-load]')
  .forEach(
    (b) => (b.onclick = () => (+b.dataset.load === 4 ? custom() : change((x) => (x.load = +b.dataset.load)))),
  );
let speed = 1;
const enlarge = () => {
  const large = $('stage').classList.toggle('large');
  if(large)$('stage').querySelector('.tools').prepend($('mountMode'));
  else $('productMode').after($('mountMode'));
  document.body.classList.toggle('locked', large);
  $('full').innerHTML = ico(large ? Minimize : Maximize);
  $('full').title = large ? 'Küçült' : 'Görünümü büyüt';
  $('full').setAttribute('aria-label', $('full').title);
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open && $('stage').classList.contains('large')) enlarge();
});
for (const [id, fn] of Object.entries({
  help,
  estimate: help,
  profiles: () => profiles(),
  save: () => profiles(true),
  compare,
  cfd,
  allFans: topFans,
  optimize: () => optimizer(),
  home: () => {
    view.reset();
    mode = 'flow';
    updateMode();
  },
  reset: () => {
    commit(initial());
    view.reset();
    toast('Varsayılan ayarlara dönüldü.');
  },
  undo: () => restoreHistory(undo,redo),
  center: () => view.reset(),
  side: () => view.reset(true),
  plus: () => view.magnify(1.15),
  minus: () => view.magnify(1 / 1.15),
  full: enlarge,
  pause: () => {
    view.toggle();
    transport();
  },
  speed: () => {
    speed = speed === 2 ? 0.5 : speed * 2;
    view.speed(speed);
    $('speed').textContent = String(speed).replace('.', ',') + '×';
  },
  capture: () => download('airflow.png', view.capture()),
}))
  $(id).onclick = fn;
render();
transport();
updateMode();
applyStyle('product');

function applyBuild(choice) {
  mode = 'flow';
  commit(validate(profileAt(choice).studio));
  for (const el of document.querySelectorAll('[data-layer]')) el.checked = true;
  view.layers([]);
  applyStyle('product');
  view.reset();
  comparison = undefined;
  updateSwitch();
  if (dialog.open) backdrop();
  toast(`${db.case[s.case].name} · Arka fan ${s.fans.rear.rpm} RPM`);
}

function showBuilds(start,compare=false) {
  dialog.className = 'builds';
  dialog.setAttribute('aria-label', 'Hazır sistemler');
  dialog.innerHTML = '<div id="gallery"></div>';
  const dispose = explorer($('gallery'), {start, apply(choice){
    applyBuild(choice);
    // Wait for the gallery's close event before reusing the dialog for A/B.
    if(compare)dialog.addEventListener('close',()=>{
      if(!dialog.open)$('fieldPair').click();
    },{once:true});
  }, close:backdrop});
  dialog.addEventListener('close', dispose, {once:true});
  dialog.showModal();
  dialog.scrollTop = 0;
}
$('showBuilds').onclick=()=>showBuilds();
function openRequestedBuild(compare=false) {
  const requested = selection(location.hash);
  if (!requested) {
    if(compare&&!dialog.open)$('fieldPair').click();
    return;
  }
  if (dialog.open) {
    // Re-read the URL on close so only the latest requested layout is offered.
    dialog.addEventListener('close',()=>openRequestedBuild(compare),{once:true});
    return;
  }
  // Opening a shared link must never silently overwrite a returning user's draft.
  if (undo.length || store.hasDraft()) showBuilds(requested,compare);
  else {
    applyBuild(requested);
    if(compare)$('fieldPair').click();
  }
  try { history.replaceState(null, '', location.href.split('#')[0]); } catch { /* file URL */ }
}
openRequestedBuild(query.get('compare')==='1');
window.addEventListener('hashchange',()=>openRequestedBuild());
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e=>{
  if (e.matches && view.playing) {view.toggle();transport();}
});
