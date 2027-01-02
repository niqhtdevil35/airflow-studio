import data from './Database/hardware.json' with { type: 'json' };
import db from './catalog.json' with { type: 'json' };
import {installShowcase} from './showcase-parts.js';
const showcaseIds=new Set();
export function needsShowcaseCatalog(s){
  return [...Object.values(s),...Object.values(s.fans).map(f=>f.model),
    ...Object.keys(s.tuning??{}),...dependencies(s).map(p=>p.base)].some(id=>showcaseIds.has(id));
}
import {annotate} from './evidence.js';
import cards from './Database/gpu5.json' with {type:'json'};

export const kinds = {
  case: 'Kasa',
  gpu: 'Ekran kartı',
  cooler: 'CPU soğutucu',
  fan: 'Fan',
  board: 'Anakart',
  psu: 'Güç kaynağı',
  ram: 'RAM',
};
export const library = {},
  compact = data.compact,
  versions = data.versions;
export const boardSizes = {
  ATX: [244, 305],
  'Micro ATX': [244, 244],
  'Mini ITX': [170, 170],
  EATX: [330, 305],
};
export const radiators = [120, 140, 240, 280, 360, 420, 480];
// A table describes capacities, not hole locations or the shape of the shell.
export function panelTable(s){
  const c=db.case[s.case];
  if(c.mountTable)return c.mountTable;
  return s.panelLayout===true&&!c.step?c.limits:undefined;
}

// Preserve quick IDs; Flux only shares the lower row.
const lowerAliases = new Map([
  ['antec_flux_pro', 'v4_dut6uo_uqn2zy'],
  ['lian_li_lancool_207', 'v4_1m3c7zl_1unj5mx'],
  ['lian_li_a3_matx', 'v4_p67e0n_199nnkd'],
]);

// Partial specifications: these do not certify the envelope or other panels.
const lowerSpecs = new Map();
function lowerSpec(name, bottom120, bottom140, source, shroud = false) {
  lowerSpecs.set(name, {source, ...(shroud ? {shroud120:bottom120, shroud140:bottom140} : {bottom120, bottom140})});
}
lowerSpec('Jonsbo Z20',2,2,'https://www.jonsbo.com/en/products/Z20Black.html');
lowerSpec('HYTE Y60',2,2,'https://hyte.com/store/y60');
lowerSpec('HYTE Y70',3,2,'https://hyte.com/store/y70');
lowerSpec('Fractal Design Torrent',3,3,'https://www.fractal-design.com/products/cases/torrent-series/torrent/torrent-black-tg-dark-tint/');
for (const suffix of ['', ' RGB']) {
  const rgb = suffix ? '-rgb' : '';
  lowerSpec(`NZXT H5 Flow${suffix} (2024)`,2,0,`https://nzxt.com/product/h5-flow${rgb}`,true);
  lowerSpec(`NZXT H6 Flow${suffix}`,0,2,`https://nzxt.com/product/h6-flow${rgb}`);
  lowerSpec(`NZXT H7 Flow${suffix} (2024)`,3,0,`https://nzxt.com/product/h7-flow${rgb}`);
  lowerSpec(`NZXT H9 Flow${suffix} (2025)`,3,3,`https://nzxt.com/product/h9-flow${rgb}`);
}
lowerSpec('NZXT H9 Flow RGB+ (2025)',3,3,'https://nzxt.com/product/h9-flow-rgb-plus');
const corsairCases='https://www.corsair.com/us/en/p/pc-cases/';
lowerSpec('Corsair 6500X',3,3,corsairCases+'cc-9011257-ww/6500x-mid-tower-dual-chamber-pc-case-black-cc-9011257-ww');
lowerSpec('Corsair 6500D Airflow',3,3,corsairCases+'cc-9011259-ww/6500d-airflow-mid-tower-dual-chamber-pc-case-black-cc-9011259-ww');
lowerSpec('Corsair 3500X',3,1,corsairCases+'cc-9011276-ww/3500x-mid-tower-pc-case-black-cc-9011276-ww');

export function lowerMounts(s) {
  const c = db.case[lowerAliases.get(s.case) ?? s.case];
  if(c.mountTable)return c.mountTable;
  if (c.custom) return;
  const t = c.limits;
  if (t && (t.shroud120 || t.shroud140 || t.bottom120 || t.bottom140)) return t;
  // An explicitly selected panel template remains limited to its own evidence.
  if (panelTable(s)) return;
  if (c.shroud120 || c.shroud140 || c.bottom120 || c.bottom140) return c;
  return lowerSpecs.get(c.name);
}
export function sideIntake(s){
  if(db.case[s.case].assembly==='sup01')return true;
  const rows=panelTable(s);
  return rows?!!(rows.side120||rows.side140)&&!(rows.front120||rows.front140):sidePanel(s)||!!db.case[s.case].sideMount;
}
export const sidePanel = (s) => s.case === 'glass' || db.case[s.case].panel === 'side';
export const closed = (s) => s.case === 'solid' || db.case[s.case].panel === 'solid';
export const extended = (s) =>
  ['board', 'ram', 'psu', 'case', 'gpu', 'cooler'].some((k) => s[k] && db[k][s[k]]?.origin) ||
  Object.values(s.fans).some((f) => db.fan[f.model]?.origin);
export const quick = (k, ids = []) =>
  Object.entries({
    ...db[k],
    ...Object.fromEntries(ids.filter((id) => Object.hasOwn(db[k], id)).map((id) => [id, db[k][id]])),
  });
const exactCases = {
  'Lian Li O11 Vision': [480, 464.5, 304, 430, 174, 'o11-vision', [], [240, 280, 360]],
  'Lian Li O11 VISION COMPACT': [
    447.5,
    446.4,
    287.5,
    408,
    167,
    'o11-vision-compact',
    [240, 280, 360],
    [240, 360],
  ],
  'Lian Li Lancool 207': [455.6, 456, 219, 375, 180, 'lancool-207', [240, 280, 360], []],
  'Lian Li LANCOOL 217': [482, 503, 238, 380, 180, 'lancool-217', [240, 280, 360], []],
  'Lian Li LANCOOL III': [526, 523, 238, 435, 187, 'lancool-iii'],
  'Lian Li O11 Dynamic EVO': [465, 459, 285, 426, 167, 'o11-dynamic-evo'],
  'Lian Li A3-mATX': [443, 321.5, 194, 415, 165, 'a3-matx', [240, 360], [240, 280, 360]],
  'Corsair 4000D Airflow': [
    453,
    466,
    230,
    360,
    170,
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww',
    [120, 140, 240, 280],
    [120, 140, 240, 280, 360],
  ],
  'Corsair 5000D AIRFLOW': [
    520,
    520,
    245,
    420,
    170,
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011210-ww/5000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011210-ww',
  ],
  'Corsair 7000D AIRFLOW': [
    550,
    600,
    248,
    450,
    190,
    'https://www.corsair.com/us/en/p/pc-cases/cc-9011218-ww/7000d-airflow-full-tower-atx-pc-case-black-cc-9011218-ww',
  ],
  'Lian Li O11D EVO RGB': [478, 471, 290, 455.7, 167, 'o11d-evo-rgb', [240, 360, 420], [240, 280, 360]],
  'Lian Li O11 Dynamic EVO XL': [522, 531.9, 304, 460, 167, 'o11-dynamic-evo-xl'],
  'Lian Li LANCOOL 216': [480.9, 491.7, 235, 392, 180.5, 'lancool-216', [240, 280, 360], [240, 280, 360]],
  'Fractal Design North': [
    447,
    469,
    215,
    355,
    null,
    'north/north/charcoal-black',
    [120, 240],
    [120, 140, 240, 280, 360],
  ],
  'Fractal Design North XL': [503, 509, 240, 413, 185, 'north/north-xl/charcoal-black'],
  'Fractal Design Meshify C': [409, 453, 212, 315, 170, 'meshify/meshify-c/black'],
  'Fractal Design Torrent': [544, 530, 242, 461, 188, 'torrent/torrent/black-rgb-tg-light-tint', []],
};
exactCases['Lian Li LANCOOL 216 RGB'] = exactCases['Lian Li LANCOOL 216'];
exactCases['Lian Li LANCOOL III RGB'] = exactCases['Lian Li LANCOOL III'];
const gpuPower = {
  5090: 575,
  5080: 360,
  '5070 TI': 300,
  5070: 250,
  '5060 TI': 180,
  5060: 145,
  5050: 130,
  4090: 450,
  4080: 320,
  '4070 TI': 285,
  '4070 SUPER': 220,
  4070: 200,
  '4060 TI': 160,
  4060: 115,
  '3090 TI': 450,
  3090: 350,
  '3080 TI': 350,
  3080: 320,
  '3070 TI': 290,
  3070: 220,
  '3060 TI': 200,
  3060: 170,
  3050: 130,
  '7900 XTX': 355,
  '7900 XT': 315,
  '7800 XT': 263,
  '7700 XT': 245,
  7600: 165,
  '9070 XT': 304,
  9070: 220,
  '9060 XT': 160,
  B580: 190,
  A770: 225,
};
const gpuKeys = Object.keys(gpuPower).sort((a, b) => b.length - a.length);
function makeGpu([model, chip, memory, length], spec, publishedPower) {
  const code = chip.toUpperCase(),
    watts =
      publishedPower ?? spec?.[5] ??
      gpuPower[gpuKeys.find((key) => code.includes(key))] ??
      (length > 290 ? 275 : length > 220 ? 185 : 100);
  const type = /liquid|waterforce|hydro|sea hawk/i.test(model)
    ? 'hybrid'
    : /blower|turbo\b/i.test(model)
      ? 'blower'
      : /founders/i.test(model) && /RTX [345]/.test(chip)
        ? 'pass'
        : /single fan|pegasus|itx/i.test(model) || length < 178
          ? 'single'
          : /trio|3x|triple/i.test(model)
            ? 'triple'
            : /dual|2x|twin/i.test(model) || length < 275
              ? 'dual'
              : 'triple';
  const name = `${model} · ${chip}${memory ? ' · ' + memory + ' GB' : ''}`;
  const g = {
    name,
    chip,
    length,
    type,
    thick: spec?.[3] ?? (watts >= 350 ? 70 : watts >= 240 ? 55 : 40),
    breadth: spec?.[4] ?? (length > 310 ? 145 : length > 230 ? 125 : 112),
    tdp_watts: watts,
    game_watts: Math.round(watts * 0.82),
    r_th: Math.max(0.05, 26 / (watts + 65)),
    flow: 0.022 + Math.min(500, watts) * 0.00006,
    reverse: /gigabyte|aorus|asus/i.test(model),
    rgb: /rgb|strix|aorus|suprim|nitro/i.test(model),
  };
  if (spec)
    Object.assign(g, {
      connector: spec[6],
      plug: spec[7],
      quality: spec[8],
      origin: 'Ponce',
      grade: spec[8] === 'single_or_secondary_source' ? 'D' : 'C',
    });
  if (chip === 'GeForce RTX 4090') {
    if (model === 'Asus ROG STRIX GAMING OC')
      Object.assign(g, {
        length: 357.6,
        breadth: 149.3,
        thick: 70.1,
        grade: 'C',
        source:
          'https://rog.asus.com/graphics-cards/graphics-cards/rog-strix/rog-strix-rtx4090-o24g-gaming-model/spec/',
      });
    if (model === 'Asus TUF GAMING OC')
      Object.assign(g, {
        length: 348.2,
        breadth: 150,
        thick: 72.6,
        grade: 'C',
        source:
          'https://www.asus.com/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx4090-o24g-gaming/techspec/',
      });
  }
  return g;
}
function enclosure([name, form, volume, window]) {
  const side =
    /O11(?! Air)|Y[467]0\b|H[69] (Flow|Elite)|King (95|65)|3500X|6500X|Antec C[58]|Montech XR|NV[579]\b|GT502|Panoramic|Vision/i.test(
      name,
    );
  const panel = side ? 'side' : /Define |Silent Base|Silencio|H510$|H440/i.test(name) ? 'solid' : 'mesh';
  const ratio = form.includes('Full') ? 1.09 : form.startsWith('Micro') ? 0.92 : 1.025;
  const depth = Math.round(Math.cbrt((volume * 1e6) / (ratio * (side ? 0.62 : 0.49)))),
    height = Math.round(depth * ratio),
    width = Math.round((volume * 1e6) / (height * depth));
  const c = { name, form, volume, window, panel, depth, height, width };
  const ref = exactCases[name];
  if (ref) {
    const [depth, height, width, maxGPU, maxCPU, path, roof, front] = ref;
    Object.assign(c, {
      depth,
      height,
      width,
      maxGPU,
      maxCPU,
      roof,
      front,
      grade: 'C',
      source: path.startsWith('https://')
        ? path
        : (path.includes('/')
            ? 'https://www.fractal-design.com/products/cases/'
            : 'https://lian-li.com/product/') +
          path +
          '/',
    });
  }
  if (name === 'Lian Li A3-mATX') c.sideMount = true;
  return c;
}
function cooler([name, size, rpm, noise]) {
  const common = { name, default_rpm: rpm || 1600, noise };
  if (size) {
    const fan = size % 140 === 0 ? 140 : 120;
    if (name === `ARCTIC Liquid Freezer III ${size}` && [240, 280, 360, 420].includes(size)) {
      const [code, radLength] = { 240: [34, 277], 280: [35, 317], 360: [36, 398], 420: [37, 458] }[size];
      Object.assign(common, {
        source: `https://www.arctic.de/en/Liquid-Freezer-III-${size}/ACFRE001${code}A`,
        radLength,
        radWidth: fan === 140 ? 138 : 120,
        grade: 'C',
      });
    }
    return {
      ...common,
      type: 'aio',
      radiator_size: size,
      fan_count: size / fan,
      fan_model: common.source ? (fan === 120 ? 'arctic_p12' : 'arctic_p14') : 'standard_' + fan,
      r_th: 0.085,
      radDepth: /liquid freezer/i.test(name) ? 38 : 27,
      hose: common.source ? 450 : 400,
    };
  }
  const twin =
      /NH-D|Peerless|Phantom Spirit|Frost Spirit|AK620|Assassin III|Dark Rock Pro|Fuma|MA620|Silver Arrow/i.test(
        name,
      ),
    flat = /NH-L|low profile|IS-\d|AXP|C7\b|NH-C|G100M|L9i/i.test(name),
    large = /NH-D15|Assassin III|Dark Rock Pro/i.test(name);
  const sizeXY = large ? 150 : flat ? 100 : twin ? 125 : 120;
  return {
    ...common,
    type: 'air',
    tower: flat ? 'flat' : twin ? 'twin' : 'single',
    fan_count: twin ? 2 : 1,
    r_th: flat ? 0.22 : twin ? 0.115 : 0.15,
    span: sizeXY,
    depth: flat ? 55 : large ? 165 : twin ? 155 : 150,
    ramGap: large ? 32 : 40,
  };
}
const builders = {
  case: enclosure,
  gpu: makeGpu,
  cooler,
  fan: ([name, size, max_rpm, max_cfm, noise, pwm]) => ({
    name,
    size,
    max_rpm,
    max_cfm,
    noise,
    pwm,
    thick: /T30|D30/i.test(name) ? 30 : /slim|x15/i.test(name) ? 15 : /P28/i.test(name) ? 28 : 25,
    blades: /P1[24]\b/i.test(name) ? 5 : /Silent Wings|T30/i.test(name) ? 7 : 9,
    reverse: /reverse|reversed/i.test(name),
    rgb: /rgb|infinity|light wing/i.test(name),
  }),
  board: ([name, form, socket, slots]) => ({ name, form, socket, slots }),
  psu: ([name, form, watts, eff]) => ({
    name: `${name} · ${watts} W`,
    form,
    watts,
    eff,
    length: form === 'SFX' ? 100 : watts >= 1000 ? 180 : watts >= 750 ? 160 : 140,
  }),
  ram: ([title, ddr, speed, count, gb]) => ({
    name: `${title} · DDR${ddr}-${speed} · ${count}×${gb} GB`,
    ddr,
    speed,
    count,
    height: /rgb|dominator|trident/i.test(title) ? 45 : 33,
  }),
};


// Independent of feed order. Two 32-bit hashes keep identifiers short even for local triangle files.
function identifier(text) {
  let a = 5381,
    b = 2166136261;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a, 33) ^ text.charCodeAt(i);
    b = Math.imul(b ^ text.charCodeAt(i), 16777619);
  }
  return (a >>> 0).toString(36) + '_' + (b >>> 0).toString(36);
}
function add(k, item, id) {
  if (Object.hasOwn(db[k], id)) return id;
  if (!item.name || /[<>]/.test(item.name)) throw Error('Ürün adı geçersiz.');
  // Keep legacy dropdowns compact. The full search index includes both groups.
  Object.defineProperty(db[k], id, { value: item, enumerable: false, configurable: !!item.custom });
  library[k].push(id);
  return id;
}
export function install() {
  for (const k of Object.keys(kinds)) {
    db[k] ??= {};
    library[k] = Object.keys(db[k]);
    for(const id of library[k])annotate(k,db[k][id]);
    const rows =
      k === 'gpu'
        ? [
            ...data.cards.map((r) => makeGpu([r[0], r[1], null, r[2]], r)),
            ...data.gpu.map((row) => makeGpu(row)),
          ]
        : data[k].map((row) => builders[k](row));
    for (const item of rows) {
      const model = { origin: 'PC Part Dataset', grade: 'D', ...item };
      const id='v4_' + identifier([k, model.origin, item.name, item.size, item.radiator_size].join('|'));
      annotate(k,model,id);
      add(k,model,id);
    }
  }
  add('case',{name:'APNX V2',origin:'Üretici',grade:'B',depth:466,width:309,height:500,volume:71,panel:'side',form:'ATX Mid Tower',maxGPU:445,maxCPU:183,maxPSU:270,
    mountTable:{side120:3,side140:3,upper120:3,bottom120:3,bottom140:3,bottom160:2,rear120:2,rear140:1},
    front:[120,140,240,280,360],roof:[120,240,360],radiators:{side:[120,140,240,280,360],upper:[120,240,360],bottom:[120,140,240,280,360],rear:[120]},
    source:'https://www.apnx.com/product/v2/',drawing:'https://www.apnx.com/wp-content/uploads/2025/09/APNX-V2_Manual-v8.pdf',published:['depth','width','height','mountTable','radiators']},'apnx_v2');
  add('fan',{name:'160 mm · tahmini eğri ve delikler',size:160,bolt:145,max_rpm:1400,max_cfm:85,pressure:16,origin:'Tahmin',grade:'D'},'standard_160');
  for(const [id,{name,chip,source,values,dimensionUnit}] of Object.entries(cards)){
    const model=makeGpu([name,chip,null,values.length],null,values.tdp_watts);
    add('gpu',{...model,...values,name,chip,source,dimensionUnit,origin:'Üretici',grade:'C',published:Object.keys(values)},id);
  }
  for(const [assembly,name,file] of [
    ['mini2','O11D MINI V2','1OknzTpESzFngIToIEDtM1x8_qF81Fgfu'],
    ['vm','O11 VISION-M','1QQ0BHzZ834b9-lwt7K6TtGz4Y7zlhU1V'],
    ['vmd','O11 VISION-M Digital','14Ah-mLvX0vd7PdfJYxO_4o8fmy6XvHPi'],
  ]){
    const mini=assembly==='mini2', [depth,height,width]=mini?[423.6,391.95,273.3]:[419.6,395.2,275.1];
    add('case',{name:'Lian Li '+name,assembly,origin:'Üretici',grade:'A',depth,height,width,volume:depth*height*width/1e6,
      source:`https://lian-li.com/product/${mini?'o11-dynamic-mini-v2':'o11-vision-m'}/`,step:`https://drive.google.com/file/d/${file}/view`,
      form:mini?'ATX Mid Tower':'Micro ATX',panel:'side',window:'Tempered Glass',glassMM:4,
      maxGPU:mini?400:410,maxCPU:mini?160:162,maxPSU:mini?200:182,strictPSU:true,
      roof:mini?[240,280,360]:[240,360],front:assembly==='vm'?[]:[240],
      limits:{top120:3,side120:2,bottom120:3,rear120:mini?1:2,...(mini?{top140:2}:{bank140:1,bank120:2})},
      published:['depth','height','width','glassMM','maxGPU','maxCPU','maxPSU','roof','front','limits'],calculated:['volume']},'v6_'+assembly);
  }
  const source='https://lian-li.com/product/lancool-217-inf/';
  add('case',{name:'Lian Li LANCOOL 217 INF',origin:'Üretici',grade:'A',source,form:'ATX Mid Tower',
    depth:482,height:503,width:238,volume:482*503*238/1e6,panel:'mesh',window:'Tempered Glass',glassMM:4,
    assembly:'inf217',step:'https://drive.google.com/file/d/1RvVOIuhk7Ehw66DzAXZjK-t-CALbN-B3/view',
    maxGPU:380,maxCPU:180,maxPSU:220,roof:[240,280,360],front:[],
    limits:{front170:2,top120:3,top140:2,shroud120:3,under120:2,rear120:1,rear140:1},
    published:['depth','height','width','glassMM','maxGPU','maxCPU','maxPSU','roof','limits'],calculated:['volume']},'v6_inf217');
  for(const [size,max_rpm,max_cfm,mm,noise,figure] of [[170,1500,142.56,3.34,34.3,'036a'],[140,1900,81.3,2.4,33.8,'037a']]){
    add('fan',{name:`Lian Li LANCOOL 217 INF · ${size} mm`,origin:'Üretici',grade:'C',source,
      drawing:`https://lian-li.com/wp-content/uploads/2025/10/217_INF_${figure}.webp`,size,thick:30,max_rpm,max_cfm,pressure:mm*9.80665,noise,rgb:true,pwm:true,
      published:['size','thick','max_rpm','max_cfm','pressure','noise','pwm']},'v6_inf'+size);
  }
  add('fan',{name:'Lian Li SUP01 PWM',origin:'Üretici',grade:'C',source:'https://lian-li.com/product/sup-01/',size:120,thick:28,max_rpm:1800,max_cfm:68.88,pressure:2.56*9.80665,pwm:true,
    published:['size','max_rpm','max_cfm','pressure','pwm'],calculated:['thick']},'v6_sup120');
  const custom = cooler(['480 mm · dört fanlı AIO', 480, 1500]);
  add('cooler', { ...custom, origin: 'Studio', grade: 'D' }, 'v4_aio480');
  // The intake radiator field "front" represents the side on dual-chamber cases.
  const h6={depth:415,height:435,width:287,maxGPU:365,maxCPU:163,maxPSU:200,radiatorDepth:{top:30},
    roof:[120,140,240,280,360],front:[],limits:{side120:3,top120:3,top140:2,bottom140:2,rear120:1},
    source:'https://support.nzxt.com/hc/en-us/articles/40183529624347-H6-Flow-2023-Specs'};
  const panels={
    'NZXT H6 Flow':h6,'NZXT H6 Flow RGB':h6,
    'HYTE Y60':{depth:456,height:462,width:285,maxGPU:375,maxPSU:235,
      verticalOnly:true,maxGpuThickness:75,recommendedGpuThickness:60,
      roof:[120,240,360],front:[120,140,240,280],
      limits:{side120:2,side140:2,top120:3,bottom120:2,bottom140:2,rear120:1},
      source:'https://hyte.com/store/y60/cs-hyte-y60-bw'},
    'HYTE Y70':{depth:470,height:470,width:320,maxGPU:422,maxCPU:180,maxPSU:235,bottomFanMax:32,radiatorDepth:{top:68,side:125},
      roof:[120,140,240,280,360],front:[120,140,240,280,360],
      limits:{side120:3,side140:2,top120:3,top140:2,bottom120:3,bottom140:2,rear120:1,rear140:1},
      source:'https://hyte.com/store/y70/cs-hyte-y70-b'},
    'Fractal Design North':{depth:447,height:469,width:215,maxGPU:355,maxCPU:170,
      roof:[120,240],front:[120,140,240,280,360],
      limits:{front120:3,front140:2,top120:2,top140:2,rear120:1},
      source:'https://assets.fractal-design.com/files/uxzbxy2o/production/23a01a08f4b1cecd7b3efda20f85d8dcee09d891.pdf'},
  };
  for(const id of library.case){
    const c=db.case[id],spec=panels[c.name];
    if(!spec||c.name==='Fractal Design North'&&c.window!=='Tempered Glass')continue;
    const {source,...fields}=spec;
    Object.assign(c,fields,{source,grade:'C',published:Object.keys(fields)});
  }
  for(const [id,target] of lowerAliases){
    const {assembly,depth,height,width,panel,roof,front,source,sideMount}=db.case[target];
    if(assembly)Object.assign(db.case[id],{assembly,depth,height,width,panel,roof,front,source,sideMount});
  }
  const additions={gpu:{},psu:{},ram:{},cpu:{},board:{},case:{},cooler:{},fan:{}};
  installShowcase(additions);
  for(const [kind,items] of Object.entries(additions))for(const [id,item] of Object.entries(items)){
    if(!Object.hasOwn(db[kind],id))showcaseIds.add(id);
    if(kind==='cpu')db.cpu[id]??=item; // CPUs use the compact selector only.
    else add(kind,item,id);
  }
}

// A local part is a restricted set of overrides on one bundled base, never executable content.
export const properties = {
  case: {
    depth: [320, 850],
    height: [280, 850],
    width: [165, 500],
    maxGPU: [90, 800],
    maxCPU: [25, 350],
    panel: ['mesh', 'side', 'solid'],
    topFans: [0, 4],
    intakeFans: [0, 4],
    bottomFans: [0, 3],
    topSize: [120, 140],
    intakeSize: [120, 140],
    bottomSize: [120, 140],
    rearSize: [120, 140],
  },
  gpu: {
    length: [90, 550],
    thick: [10, 120],
    breadth: [45, 250],
    tdp_watts: [15, 700],
    game_watts: [5, 700],
    type: ['single', 'dual', 'triple', 'quad', 'blower', 'pass', 'hybrid'],
    reverse: [false, true],
    rgb: [false, true],
  },
  cooler: {
    span: [45, 200],
    depth: [20, 230],
    tower: ['single', 'twin', 'flat'],
    radDepth: [12, 75],
    hose: [120, 900],
  },
  fan: {
    max_rpm: [400, 6000],
    max_cfm: [1, 300],
    thick: [10, 45],
    blades: [3, 19],
    pressure: [0.1, 150],
    reverse: [false, true],
    rgb: [false, true],
  },
  board: { slots: [1, 16] },
  psu: { length: [80, 300], watts: [100, 3000] },
  ram: { height: [15, 90], count: [1, 4] },
};
export function blueprint(k, id) {
  const entry = db[k][id];
  if (entry.custom) return structuredClone(entry.custom);
  const fields = {};
  for (const [key, range] of Object.entries(properties[k])) {
    if (k === 'cooler' && ['radDepth', 'hose'].includes(key) !== (entry.type === 'aio')) continue;
    if (entry[key] != null) fields[key] = entry[key];
    else if (k === 'case' && key.endsWith('Size')) fields[key] = key === 'topSize' ? 140 : 120;
    else if (k === 'case' && key.endsWith('Fans'))
      fields[key] =
        key === 'topFans'
          ? entry.roof?.length === 0
            ? 0
            : 2
          : key === 'intakeFans'
            ? entry.height >= 440
              ? 3
              : 2
            : 0;
    else if (key === 'panel') fields[key] = id === 'glass' ? 'side' : id === 'solid' ? 'solid' : 'mesh';
    else if (typeof range[0] === 'boolean') fields[key] = false;
  }
  const defaults = {
    gpu: { length: 305, thick: 52, breadth: 161, type: 'triple' },
    cooler:
      entry.type === 'aio'
        ? { radDepth: 30, hose: 400 }
        : { span: 128, depth: 135, tower: entry.fan_count === 2 ? 'twin' : 'single' },
    fan: { blades: 9, thick: 24, pressure: entry.size === 140 ? 16 : 19 },
  };
  return {
    kind: k,
    base: id,
    name: entry.name.slice(0, 140) + ' · Özel',
    fields: { ...defaults[k], ...fields },
  };
}
import {checkSkin} from './mesh.js';
export function register(record) {
  const { kind: k, base, name, fields, mesh } = record;
  if (
    typeof k !== 'string' ||
    !Object.hasOwn(kinds, k) ||
    typeof base !== 'string' ||
    !Object.hasOwn(db[k], base) ||
    db[k][base].custom ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 150 ||
    /[<>\x00-\x1f]/.test(name) ||
    !fields ||
    typeof fields !== 'object' ||
    Array.isArray(fields)
  )
    throw Error('Parça kaydı geçersiz.');
  for (const [key, value] of Object.entries(fields)) {
    const range = Object.hasOwn(properties[k], key) && properties[k][key];
    if (
      (key.endsWith('Size') && ![120, 140].includes(value)) ||
      (key.endsWith('Fans') && !Number.isInteger(value))
    )
      throw Error('Montaj değeri geçersiz: ' + key);
    if (
      !range ||
      !(typeof range[0] === 'number'
        ? Number.isFinite(value) &&
          value >= range[0] &&
          value <= range[1] &&
          (!['blades', 'count', 'slots', 'max_rpm'].includes(key) || Number.isInteger(value))
        : range.includes(value))
    )
      throw Error('Geçersiz alan: ' + key);
  }
  if (
    mesh !== undefined &&
    (typeof mesh !== 'string' ||
      mesh.length > 720000 ||
      !mesh.length ||
      mesh.length % 24 ||
      !/^[A-Za-z0-9+/]+$/.test(mesh))
  )
    throw Error('Model verisi geçersiz.');
  const custom = { kind: k, base, name, fields, mesh };
  checkSkin(mesh,record.skin);if(record.skin)custom.skin=record.skin;
  const inherited={...db[k][base]};
  if(k==='case'){
    delete inherited.verticalOnly;
    delete inherited.maxGpuThickness;
    delete inherited.recommendedGpuThickness;
  }
  return add(
    k,
    { ...inherited, ...fields, name, custom, origin: 'Yerel', grade: 'D', source: null, published:[],step:null,assembly:null,limits:null,drawing:null,scaled:[],calculated:[],axisAssumed:false,sku:null,recommended:null,dimensionUnit:null,hosePair:null,pumpMin:null,pumpMax:null,top120:null,bottom120:null,side120:null,front120:null,top140:null,bottom140:null,side140:null,front140:null,shroud:false,shroud120:null,aioThreshold:null,maxGPUThickAio:null,sideMount:false,maxPSU:null,bottomFanMax:null,radiatorDepth:null },
    'local_' + identifier(JSON.stringify(custom)),
  );
}
export function restore(records, store, check) {
  if (!Array.isArray(records) || records.length > 250) throw Error('En çok 250 yerel parça desteklenir.');
  const before = Object.fromEntries(Object.keys(kinds).map((k) => [k, library[k].length]));
  try {
    const ids = records.map(register);
    check?.();
    if (store) {
      const all = localParts();
      if (all.length > 250 || !store.set('parts4', all))
        throw Error('Yerel alan dolu. Parçalar eklenemedi. Daha küçük modeller deneyin.');
    }
    return ids;
  } catch (error) {
    for (const k in before) for (const id of library[k].splice(before[k])) delete db[k][id];
    throw error;
  }
}
export function localParts() {
  return Object.keys(kinds).flatMap((k) =>
    library[k].filter((id) => id.startsWith('local_')).map((id) => db[k][id].custom),
  );
}
export function removeLocal(k, id, store, profiles) {
  const part = db[k][id]?.custom;
  if (!part) throw Error('Yalnız yerel parçalar silinebilir.');
  if (
    profiles.some((s) => Object.hasOwn(s.tuning ?? {}, id) ||
      (k === 'fan' ? Object.values(s.fans ?? {}).some((f) => f.model === id) : s[k] === id),
    )
  )
    throw Error(
      'Bu parça bir profilde kullanılıyor. Parçanın mühendislik ayarlarını sıfırlayın ve kayıtlı düzenleri kontrol edin. Geri alma ve yineleme geçmişi sayfa yenilenince silinir.',
    );
  if (
    !store.set(
      'parts4',
      localParts().filter((p) => p !== part),
    )
  )
    throw Error('Yerel kayıt değiştirilemedi.');
  delete db[k][id];
  library[k].splice(library[k].indexOf(id), 1);
}
export function dependencies(s) {
  return [
    ...new Set(
      [
        ...['case', 'gpu', 'cooler', 'board', 'ram', 'psu'].map((k) => db[k][s[k]]?.custom),
        ...Object.values(s.fans).map((f) => db.fan[f.model]?.custom),
        ...Object.keys(s.tuning??{}).flatMap(id=>['case','gpu','cooler','fan'].map(k=>db[k][id]?.custom)),
      ].filter(Boolean),
    ),
  ];
}
