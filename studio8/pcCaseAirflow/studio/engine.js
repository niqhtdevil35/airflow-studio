import db from './catalog.json' with { type: 'json' };
import {layout} from './design.js';
import {fixedFront,radiatorIssue} from './mount.js';
import {network,localSupply,cfm,exterior} from './network.js';
import {assess} from './compatibility.js';
import { defaults, checkDesign, duty, temperature, panelLoss, filterRate } from './design.js';
import { extended, lowerMounts, panelTable, sideIntake } from './hardware.js';
import {checkTwin,fanData,measuredNoise} from './twin-settings.js';
import {spec,aperture,impeller,finPack,resistance,liquid,checkTuning} from './engineering.js';
export { db };
export const slots = {
  front_high: 'Ön üst',
  front_mid: 'Ön orta',
  front_low: 'Ön alt',
  front_end: 'Ön uç',
  rear: 'Arka',
  rear_low:'Arka alt',
  top_rear: 'Üst arka',
  top_mid: 'Üst orta',
  top_front: 'Üst ön',
  top_end: 'Üst uç',
  bottom_rear: 'Alt arka',
  bottom_mid: 'Alt orta',
  bottom_front: 'Alt ön',
  side_high: 'Yan üst',
  side_mid: 'Yan orta',
  side_low: 'Yan alt',
  side_end: 'Yan uç',
  bank_high:'Yan 1 üst',bank_mid:'Yan 1 orta',bank_low:'Yan 1 alt',
  bank_rear:'İkinci bölme arka',bank_center:'İkinci bölme orta',bank_front:'İkinci bölme ön',
  aux: 'Yardımcı',
  floor_rear:'Taban arka',floor_front:'Taban ön',upper_rear:'Sağ üst arka',upper_mid:'Sağ üst orta',upper_front:'Sağ üst ön',
};
export const loads = ['Boşta', 'Oyun', 'Render', 'Stres', 'Özel'];
export {cfm};
export const copy = (x) => JSON.parse(JSON.stringify(x));
export function initial() {
  const s = {
    case: 'standard_mid_tower',
    cpu: 'ryzen_5_7600',
    gpu: 'rtx_4080_super',
    cooler: 'peerless_assassin_120',
    frontRad: false,
    room: 22,
    filter: 20,
    load: 1,
    cpuW: 65,
    gpuW: 250,
    fans: {},
    design: { ...defaults },
  };
  fit(s, true);
  return s;
}
export function variant(s) {
  const c = db.cooler[s.cooler];
  return c.type === 'viewer'
    ? 'viewer'
    : c.type === 'air'
      ? ''
      : s.frontRad || c.radiator_size === 280
        ? 'pump'
        : 'aio';
}
function dualSize(c,panel){
  return c[panel+'120']===3&&[2,3].includes(c[panel+'140']);
}
export function mountLimits(s){
  const c=db.case[s.case];
  if(!c.step&&!c.assembly)return c;
  const limits=c.limits??lowerMounts(s);
  return {...c,limits,...limits,...c.twinLimits};
}
// One alternative diameter per row. The single lower row represents the
// shroud in cases listing both a shroud and a separate chassis floor.
export function rowCapacity(table,panel,size){
  if(panel==='bottom'&&(table.shroud120||table.shroud140))panel='shroud';
  return table[panel+size]??0;
}
function rowKeys(panel,n){
  if(!n)return [];
  const all=Object.keys(slots).filter(k=>k.split('_')[0]===panel);
  if(panel==='rear'||n>=3)return all.slice(0,n);
  if(['top','bottom','floor','upper'].includes(panel))return [panel+'_rear',panel+'_front'].slice(0,n);
  return [panel+'_mid',panel+'_low'].slice(0,n);
}
// Lower mounts are a property of the enclosure, independent of the CPU cooler.
export function canSetBottom(s) {
  const c=db.case[s.case];
  return !c.custom && !c.step && !panelTable(s) && !lowerMounts(s);
}
export function bottomFits(s,count,size) {
  const c=db.case[s.case];
  return [1,2,3].includes(count) && [120,140].includes(size) &&
    count*size+(count-1)*4<=c.depth && size<=c.width;
}
export function bottomRow(s) {
  if (s.lowerOverride && canSetBottom(s)) {
    const {count,size}=s.lowerOverride;
    return {size,keys:rowKeys('bottom',count),manual:true};
  }
  const t = lowerMounts(s);
  if (!t) return;
  const previous = db.fan[s.fans?.bottom_rear?.model]?.size;
  const count = size => rowCapacity(t,'bottom',size);
  const size = previous && count(previous) ? previous : count(120) ? 120 : 140;
  return { size, keys:rowKeys('bottom',count(size)), shroud:!!(t.shroud120 || t.shroud140) };
}
function tablePositions(s,table,cooler,target){
  const result=[];
  for(const panel of ['front','rear','top','bottom','side','upper']){
    const rad=cooler.type==='aio'&&panel===target;
    const anchor=rowKeys(panel,1)[0],previous=s.fans?.[anchor];
    const oldSize=previous&&!previous.rad?db.fan[previous.model]?.size:null;
    const size=rad?db.fan[cooler.fan_model].size:rowCapacity(table,panel,oldSize)?oldSize:rowCapacity(table,panel,120)?120:140;
    const count=rad?cooler.fan_count:rowCapacity(table,panel,size);
    for(const key of rowKeys(panel,count))result.push({key,size,rad});
  }
  if(s.design?.aux)result.push({key:'aux',size:120,rad:false});
  return result;
}
export function adjustableRow(s,key){
  const c=mountLimits(s),panel=key.split('_')[0];
  if(panel==='floor')return isFlux(s);
  const table=panel==='bottom'?lowerMounts(s):panelTable(s)??(c.assembly?c.limits:null);
  if(table)return !s.fans[key]?.rad&&[120,140].every(size=>rowKeys(panel,rowCapacity(table,panel,size)).includes(key));
  if(panel==='rear'&&c.rear140&&c.step)return true;
  if(!dualSize(c,panel)||s.fans[key]?.rad)return false;
  return c[panel+'140']===3||!['top_mid','side_high'].includes(key);
}
function addedMount(c,key){
  return (key==='bottom_mid'&&c.bottom120===3)||(key==='top_mid'&&c.top140===3)||
    (key.startsWith('bottom_')&&!!c.shroud120)||(key.startsWith('side_')&&c.front120&&c.side120);
}
export const isFlux=s=>['antec_flux_pro','v4_dut6uo_uqn2zy'].includes(s.case);
export function positions(s) {
  const rows=basePositions(s);
  if(isFlux(s))for(const key of ['floor_rear','floor_front'])rows.push({key,size:db.fan[s.fans?.floor_rear?.model]?.size===140?140:120,rad:false});
  return rows;
}
function basePositions(s,legacy=false) {
  const geom = variant(s),
    c = legacy?db.case[s.case]:mountLimits(s),modern=!legacy&&c.assembly,
    cooler = db.cooler[s.cooler],
    rad = cooler.type === 'aio',
    side = legacy?c.panel==='side'||s.case!=='lian_li_a3_matx'&&!!c.sideMount:sideIntake(s),
    target = s.case==='apnx_v2' ? s.apnxPanel??(s.frontRad?'side':'upper') : s.frontRad ? (side ? 'side' : 'front') : 'top';
  const table=panelTable(s);
  if(table)return tablePositions(s,table,cooler,target);
  const front=fixedFront(s);
  const lower=bottomRow(s);
  const rowSize=panel=>{
    const anchor={side:'side_mid',front:'front_high',top:'top_rear',bottom:'bottom_rear',rear:'rear'}[panel];
    const previous=s.fans?.[anchor];
    if((dualSize(c,panel)||panel==='rear'&&c.assembly&&c.limits?.rear140)&&previous&&!previous.rad)return db.fan[previous.model]?.size;
  };
  const keys = Object.keys(slots).filter((k) => {
    if(/^(floor|upper)_/.test(k))return false;
    if(lower&&k.startsWith('bottom_'))return lower.keys.includes(k);
    if(k.startsWith('bank_'))return ['bank_high','bank_mid','bank_low'].includes(k)?modern==='sup01':modern==='vm'||modern==='vmd';
    if(front&&k.startsWith('front_'))return k==='front_mid'||k==='front_low';
    if (k === 'aux') return !!s.design?.aux;
    if(k==='rear_low')return !!modern&&c.rear120===2;
    // Legacy 280 mm profiles use top_rear and top_front, including on newer cases.
    if (rad && !cooler.origin && !s.frontRad && k.startsWith('top_'))
      return k==='top_rear'||k==='top_front'||(cooler.fan_count===3&&k==='top_mid');
    if (rad && k.startsWith(target))
      return (
        Object.keys(slots)
          .filter((x) => x.startsWith(target))
          .indexOf(k) < cooler.fan_count
      );
    const panel = k.split('_')[0],
      count = c[({ side: 'intake', front: 'intake' }[panel] ?? panel) + 'Fans'];
    if(modern){
      if(panel==='rear')return true;
      if(k.endsWith('_end'))return false;
      const n=panel==='bottom'&&c.shroud120?c.shroud120:c[panel+(rowSize(panel)??(panel==='top'&&c.top140||panel==='front'&&c.front120===0?140:120))];
      return !!n&&(n===3||!['front_high','side_high','top_mid','bottom_mid'].includes(k));
    }
    if (count != null && !(rad && panel === target)) {
      if ((panel === 'front' && side) || (panel === 'side' && !side)) return false;
      const group = Object.keys(slots).filter((x) => x.startsWith(panel));
      if (count === 2 && ['top', 'bottom'].includes(panel)) return k.endsWith('front') || k.endsWith('rear');
      if (count === 2 && ['front', 'side'].includes(panel)) return k.endsWith('mid') || k.endsWith('low');
      return group.indexOf(k) < count;
    }
    if (k === 'bottom_mid') return c.bottom120===3||c.shroud120===3;
    if (k.endsWith('_end')) return false;
    if (k.startsWith('top') && c.roof?.length === 0) return false;
    if(k.startsWith('side')&&c.front120&&c.side120)return c.side120===3||k!=='side_high';
    if(k==='side_high'&&c.side140===2&&rowSize(panel)===140)return false;
    if (k.startsWith('side')) return side && (!c.sideMount || c.side120===3 || k !== 'side_high');
    if (k.startsWith('front') && side) return false;
    if (k === 'top_mid') return geom === 'aio'||c.top140===3||(c.top140===2&&rowSize(panel)===120);
    if (k.startsWith('bottom'))
      return (
        !!c.shroud120 ||
        (geom === 'aio' && (c.height >= 350 || (!c.origin && !cooler.origin))) ||
        geom === 'viewer' ||
        (side && c.height >= 350) ||
        ['full', 'open'].includes(s.case)
      );
    if (k === 'front_high' && c.origin && !s.frontRad) return c.height >= 445;
    if (k === 'front_high') return c.height >= 380;
    return true;
  });
  return keys.map(key=>{
    const panel=key.split('_')[0],onRad=rad&&panel===target;
    if(lower&&panel==='bottom')return {key,size:lower.size,rad:false};
    if((modern==='vm'||modern==='vmd')&&!onRad)return {key,size:key==='bank_rear'?140:120,rad:false};
    if(front&&panel==='front')return {key,size:front.front170?170:140,rad:false};
    if(modern==='inf217'&&panel==='rear')return {key,size:rowSize('rear')??140,rad:false};
    const size=onRad?db.fan[cooler.fan_model].size:
      rowSize(panel)??
      c[(/^(side|front)/.test(key)?'intake':panel)+'Size']??(modern&&c.front120===0&&panel==='front'?140:modern==='a3'&&panel==='top'?120:panel==='top'&&geom!=='aio'?140:120);
    return {key,size,rad:onRad};
  });
}
export function fit(s, reset = false, onlyPanel = null) {
  const cooler = db.cooler[s.cooler],
    idle = variant(s) === 'viewer';
  if(s.case!=='apnx_v2'||cooler.type!=='aio')delete s.apnxPanel;
  if(s.apnxPanel)s.frontRad=s.apnxPanel==='bottom'||s.apnxPanel==='side';
  if (cooler.type !== 'aio') {
    s.frontRad = false;
    delete s.pull;
  }
  const prev = s.fans, mounts=positions(s),assembly=db.case[s.case].assembly;
  const lower=bottomRow(s);
  const selected=key=>!onlyPanel||key.split('_')[0]===onlyPanel;
  s.fans = onlyPanel?Object.fromEntries(Object.entries(prev).filter(([key])=>!selected(key))):{};
  if(s.mounts)s.mounts={...s.mounts};
  for (const { key, size, rad } of mounts) {
    if(!selected(key))continue;
    const model = rad ? cooler.fan_model : size===170?'v6_inf170':assembly==='inf217'&&key==='rear'&&size===140?'v6_inf140':assembly==='sup01'&&key.startsWith('bank_')?'v6_sup120':`standard_${size}`;
    const dir = key==='bank_rear'?1:key==='bank_center'||key==='bank_front'?0:assembly==='sup01'&&rad?-1:!rad&&panelTable(s)&&(!prev[key]||/^(bottom|side)_/.test(key))?0:idle
      ? key.startsWith('front')
        ? 0
        : key === 'top_front'
          ? -1
          : 1
        : !rad&&(addedMount(mountLimits(s),key)||key==='rear_low'||assembly&&/^(bottom|side)_/.test(key)) ? 0 : /^(front|bottom|side|aux)/.test(key)
        ? 1
        : key === 'top_front' && !rad
          ? 0
          : -1;
    const old = prev[key];
    s.fans[key] =
      !reset && old && old.rad === rad && (!rad||old.dir===dir) && db.fan[old.model].size === size
        ? old
        : {
            model,
            dir: !rad&&(key.startsWith('floor_')||lower && key.startsWith('bottom_')) ? 0 : dir,
            rpm: rad ? Math.min(1200, db.fan[model].max_rpm) : key.startsWith('front') ? 1200 : 1100,
            rad,
            pwm: false,
          };
  }
  if(s.mounts){
    const changed=Object.keys({...prev,...s.fans}).some(k=>(prev[k]?.rad||s.fans[k]?.rad)&&prev[k]?.model!==s.fans[k]?.model);
    for(const k in s.mounts)if(!s.fans[k]||prev[k]?.rad!==s.fans[k].rad||changed&&s.fans[k].rad)delete s.mounts[k];
    if(!Object.keys(s.mounts).length)delete s.mounts;
  }
}
export function incompatibility(s) {
  const c = mountLimits(s),
    cooler = db.cooler[s.cooler];
  if(cooler.type==='aio'&&s.frontRad&&fixedFront(s))return 'Bu kasada ön radyatör desteği yok. Üst montajı deneyin.';
  const table=panelTable(s);
  if(table&&cooler.type==='aio'){
    const panel=s.apnxPanel??(s.frontRad?(sideIntake(s)?'side':'front'):s.case==='apnx_v2'?'upper':'top'),size=db.fan[cooler.fan_model].size;
    if(s.case==='apnx_v2'&&!db.case[s.case].radiators[panel]?.includes(cooler.radiator_size))return 'APNX V2: bu panel radyatör uzunluğunu desteklemiyor.';
    if(rowCapacity(table,panel,size)<cooler.fan_count)return `Tabloda bu panel için ${cooler.fan_count} × ${size} mm fan yuvası bulunamadı.`;
  }
  if(cooler.type==='aio'&&!s.frontRad&&cooler.radiator_size>c.roofMax)return `Üst radyatör için üretici sınırı ${c.roofMax} mm.`;
  if(c.assembly==='mini2'&&cooler.type==='aio'&&!s.frontRad&&cooler.radiator_size===280&&!['Micro ATX','Mini ITX'].includes(db.board[s.board]?.form))
    return 'O11D MINI V2 üst 280 mm radyatör için bir yuva aşağı takılmış Micro ATX veya Mini ITX anakart gerekli.';
  if (c.custom && cooler.type === 'aio') {
    const panel = s.frontRad ? 'intake' : 'top';
    const diameter = c[panel + 'Size'];
    if (c[panel + 'Fans'] < cooler.fan_count || (diameter && diameter !== db.fan[cooler.fan_model].size))
      return 'Yerel kasa yuvaları bu radyatörün fan adedi veya çapıyla uyuşmuyor.';
  }
  if (
    cooler.type === 'aio' &&
    !(c.step&&!c.assembly&&!s.frontRad&&cooler.radiator_size===280) && !c.name.startsWith('Antec ') && !(s.frontRad ? c.front : c.roof)?.includes(cooler.radiator_size) &&
    (s.frontRad ? c.front : c.roof)
  )
    return 'Bu panelde ' + cooler.radiator_size + ' mm radyatör desteği yok. Diğer montajı deneyin.';
  if (s.frontRad && (c.assembly==='a3'?c.depth:c.height) < (cooler.radLength ?? cooler.radiator_size + 20))
    return `${cooler.radiator_size} mm ön radyatör bu yüksekliğe sığmıyor.`;
  if (!s.frontRad && (cooler.radLength ?? cooler.radiator_size + 30) > c.depth)
    return 'Radyatör ve bağlantılar için üst panel kısa.';
  if (c.height < 350 && variant(s) === 'viewer')
    return 'Alt fanlarla ters kule için daha yüksek bir kasa seçin.';
  if (c.height < 350 && !bottomRow(s) && !c.bottomFans && Object.keys(s.fans).some((k) => k.startsWith('bottom') && s.fans[k].dir))
    return 'Bu kompakt önizlemede alt fanlara yer yok.';
  return '';
}
export function swap(s, from, to) {
  const a = s.fans[from],
    b = s.fans[to];
  if (!a || !b || a.rad || b.rad || db.fan[a.model].size !== db.fan[b.model].size)
    throw Error('Aynı çapta, radyatöre bağlı olmayan iki yuva seçin.');
  const next = copy(s);
  [next.fans[from], next.fans[to]] = [next.fans[to], next.fans[from]];
  return validate(next);
}
export function watts(s) {
  const a = db.cpu[s.cpu],
    b = db.gpu[s.gpu];
  return [
    [15, 20],
    [a.game_watts, b.game_watts],
    [a.tdp_watts, Math.round(b.game_watts * 0.45)],
    [a.tdp_watts, b.tdp_watts],
    [s.cpuW, s.gpuW],
  ][s.load];
}
export function parseCurve(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) =>
      l
        .trim()
        .split(/[,;\s]+/)
        .map(Number),
    );
  if (rows.length && Number.isNaN(rows[0][0]) && /^cfm\b/i.test(text.trim())) rows.shift();
  if (
    rows.length < 2 ||
    rows.length > 200 ||
    rows[0][0] !== 0 ||
    rows.at(-1)[1] !== 0 ||
    rows.at(-1)[0] < 1 ||
    rows[0][1] < 0.1 ||
    rows.some(
      ([q, p, ...extra], i) =>
        extra.length ||
        !(q >= 0 && q <= 500 && p >= 0 && p <= 500) ||
        (i && (q <= rows[i - 1][0] || p >= rows[i - 1][1])),
    )
  )
    throw Error(
      'CFM artmalı, Pa azalmalı. İlk debi ve son basınç sıfır olmalı. En az 1 CFM ve 0,1 Pa gerekli.',
    );
  return rows;
}
// Preview only. Fan affinity laws scale either a measured curve or an estimated parabola.
export function fanPressure(f,q){
 const ratio=f.rpm/db.fan[f.model].max_rpm;
 if(!ratio)return 0;
 const x=q/ratio;
 if(!f.curve)return f.rotor.p*ratio**2*Math.max(0,1-(x/f.rotor.q)**2);
 if(x<=0)return f.curve[0][1]*ratio**2;
 if(x>=f.curve.at(-1)[0])return 0;
 const j=f.curve.findIndex(row=>row[0]>=x),[a,b]=f.curve[j-1],[c,d]=f.curve[j];
 return (b+(d-b)*(x-a)/(c-a))*ratio**2;
}
export function systemPressure(f,q,pressure){
  const K=1.7+f.loss*.045+f.screen,u=q*cfm/f.rotor.area;
  return f.dir*pressure+K*.598*u*u+(f.core?f.core.linear*u+f.core.quadratic*u*u:0);
}
function flow(f, pressure) {
  if (!f.rpm) return 0;
  const fan = db.fan[f.model],
    ratio = f.rpm / fan.max_rpm;
  const max = (f.curve?.at(-1)[0] ?? f.rotor.q) * ratio;
  if(fanPressure(f,0)*(f.paired?2:1)<=systemPressure(f,0,pressure))return 0;
  let a = 0,
    b = max;
  for (let i = 0; i < 19; i++) {
    const q = (a + b) / 2;
    if (fanPressure(f,q) * (f.paired ? 2 : 1) > systemPressure(f,q,pressure)) a = q;
    else b = q;
  }
  return (a + b) / 2;
}
export function solve(s,legacy=false) {
  // Both pressure models must check the same geometry before computing power,
  // fan curves or temperatures. Legacy fan-plot callers also pass mounted drafts.
  const geometry=legacy&&!s.design?.gpuMount?null:layout(s);
  if(geometry?.gpuMount?.blocked){
    const failures=geometry.gpuMount.diagnostics.filter(f=>f.status==='FAIL');
    throw Object.assign(Error(failures.map(f=>f.description).join(' · ')),{code:'GPU_MOUNT_BLOCKED',findings:failures});
  }
  const geo=legacy?null:geometry;
  const requested = watts(s),
    d = s.design ?? defaults,
    controlled = Object.entries(s.fans).filter(([, f]) => f.dir && f.control);
  const caps = [+db.cpu[s.cpu].tj_max || 95, d.gpuLimit],
    power = [...requested],
    rpm = {};
  let r;
  for (let i = 0; i < 12; i++) {
    r = estimate(s, power, rpm, d,geo);
    if (i === 11) break;
    let change = false;
    for (const [k, f] of controlled) {
      const target = duty(f, temperature(f.control, r)),
        actual = r.fans[k].rpm;
      if (Math.abs(actual - target) > 2) {
        rpm[k] = target === 0 ? 0 : Math.round(0.4 * actual + 0.6 * target);
        change = true;
      }
    }
    if (d.limit && (!change || i > 5))
      for (const [j, t] of [r.cpuT, r.gpuT].entries())
        if (t > caps[j] + 0.05 && power[j] > 0) {
          power[j] = Math.max(0, Math.floor((power[j] * (caps[j] - s.room)) / (t - s.room)));
          change = true;
        }
    if (!change) break;
  }
  r.requested = requested;
  if(d.gpuMount)r.mountEstimate=true;
  r.caps = caps;
  r.limited = power.some((v, i) => v < requested[i]);
  r.unstable = controlled.some(([k, f]) => Math.abs(r.fans[k].rpm - duty(f, temperature(f.control, r))) > 5);
  return r;
}
function estimate(s, [w, g], overrides, d,geo) {
  const fans = {},
    geom = variant(s),
    c = db.cooler[s.cooler],
    gpu = db.gpu[s.gpu];
  const shape = db.case[s.case];
  const panel=spec(s,'case'),cpuSpec=spec(s,'cooler'),gpuSpec=spec(s,'gpu');
  const screen=(1/aperture(panel)-1)**2*(1+.2*panel.sheet/panel.hole);
  const core=cpuSpec.fpi?finPack(cpuSpec,'cooler',c):null;
  const volume = (shape.width * shape.depth * shape.height) / 1e6;
  let noise = 0;
  for (const [key, f] of Object.entries(s.fans))
    if (f.dir) {
      const max = db.fan[f.model].max_rpm;
      const rpm =
        overrides[key] ??
        (f.pwm && !f.control
          ? Math.round(
              f.rpm * Math.min(1, 0.32 + 0.68 * Math.max(w / db.cpu[s.cpu].tdp_watts, g / gpu.tdp_watts)),
            )
          : f.rpm);
      const paired = f.rad && d.pushPull;
      const nominal = db.fan[f.model].noise;
      fans[key] = { ...f, rpm, paired, loss: panelLoss(s, key==='rear_low'?'rear':key),screen:key==='aux'||s.case==='open'?0:screen,rotor:impeller(db.fan[f.model],spec(s,'fan',f.model)),core:f.rad?core:null };
      delete fans[key].evidence;delete fans[key].labNoise;
      if(s.twin&&!f.curve&&!s.tuning?.[f.model]){
        const evidence=fanData(db.fan[f.model],rpm,s.twin.source);
        if(evidence){fans[key].curve=evidence.points;fans[key].evidence=evidence;}
      }
      const bench=fans[key].evidence?.lab?measuredNoise(rpm):null;
      if(bench!=null)fans[key].labNoise=bench;
      const dba=bench??((nominal||26)+50*Math.log10(rpm/(nominal?max:1500)));
      noise+=(paired?2:1)*10**((dba+(f.rad?2:0))/10);
      if(s.twin&&key.startsWith('top'))fans[key].loss+=Math.max(0,100-s.twin.clearance);
    }
  let low = -1000,
    high = 1000,
    p = 0,
    input = 0,
    output = 0;
  let net;
  if(geo){
    net=network(geo,fans,(s.case==='open'||d.glass?380:62)*Math.sqrt(volume/42)*cfm,fanPressure);
    p=net.P.main;input=net.input;output=net.output;
  }else for (let i = 0; i < 31; i++) {
    p = (low + high) / 2;
    input = output = 0;
    for (const [key, f] of Object.entries(fans)) {
      f.q = flow(f, key === 'aux' ? 0 : p);
      if (key === 'aux') continue;
      if (f.dir === 1) input += f.q;
      else output += f.q;
    }
    const leak =
      Math.sign(p) *
      Math.sqrt(Math.abs(p)) *
      (s.case === 'open' || d.glass ? 380 : 62) *
      (volume / 42) ** 0.5;
    if (input - output > leak) low = p;
    else high = p;
  }
  const entering = (k) => (fans[k]?.dir === 1 ? fans[k].q : 0);
  const fresh = Math.max(net?net.fresh/cfm:Math.max(input,output),8),
    rad = Object.values(fans).filter((f) => f.rad);
  const radFlow = rad.reduce((a, f) => a + f.q, 0) * cfm;
  // The chamber network already accounts for filters and external return air.
  // Apply the geometric area proxy only to the local supply term, once.
  const nearGPU = geo?.gpuMount?geo.gpuMount.fans.reduce((sum,f)=>{
    const aperture={p:f.p,size:f.normal.map(n=>2*f.radius*Math.sqrt(Math.max(0,1-n*n)))};
    return sum+f.freeRatio*localSupply(geo,fans,aperture);
  },0)/geo.gpuMount.fans.length:geo?localSupply(geo,fans,geo.gpu):
    entering('bottom_rear') +
    entering('bottom_mid') +
    entering('side_low') +
    0.5 * entering('side_mid') +
    0.45 * entering('aux') +
    entering('bottom_front') +
    0.65 * entering('front_low') +
    0.35 * entering('front_mid');
  const nearCPU = geo?localSupply(geo,fans,geo.cpu):
    entering('rear') + entering('rear_low') + entering('top_rear') + 0.55 * (entering('front_high') + entering('side_high'));
  // The network has already resolved each port's actual direction.
  const radIntake=radFlow ? rad.reduce((q,f)=>q+(f.dir===1?f.q:0),0)*cfm/radFlow : 0;
  const volumetricCapacity=1204*Math.exp(-d.altitude/8500);
  const freshCapacity=volumetricCapacity*fresh*cfm;
  const rise =
    ((g * ({ blower: 0.25, hybrid: 0.2 }[d.type] ?? 1) + (rad.length ? w*radIntake : w)) /
      freshCapacity) *
    (d.desk ? 1.18 : 1) *
    (s.case === 'open' ? 0.35 : d.glass ? 0.7 : 1);
  const t=s.twin;
  const psuLoss=t?(w+g+t.boardW)*(100/t.efficiency-1):0;
  const bound=t?Math.min(.55,(.24*t.cabinet+.16*Math.exp(-d.wall/45)+.12*Math.exp(-t.clearance/55))/(1+t.wind)):0;
  if(net)net.exterior=exterior(geo,fans,bound);
  const recirculated=net?net.exterior.ratio:bound;
  const ambientIn=s.room+(t?(rise+(t.boardW+psuLoss)/freshCapacity)*recirculated/(1-recirculated)*(1+.0003*(t.humidity-50)):0);
  const inlet=ambientIn+(t?t.boardW/freshCapacity*(1+.0003*(t.humidity-50)):0);
  const gpuIn = inlet + rise * (0.38 + 1.05 / (1 + nearGPU / 24));
  const cpuIn =
    inlet +
    (1-radIntake)*rise*(geom === 'viewer' ? 0.16 : rad.length ? 0.48 : 1.3) / (1 + nearCPU / 50);
  const loop=rad.length?liquid(cpuSpec,c,d.pump,w,radFlow,cpuIn):null;
  // Keep the archived hydraulic solution and fin UA. At positive flow use
  // the actual air heat capacity rate on both sides of the exchanger.
  if(loop&&radFlow>0){
    const minCapacity=Math.min(loop.C,volumetricCapacity*radFlow);
    const conductance=-minCapacity*Math.expm1(-loop.ua/minCapacity);
    loop.hot=cpuIn+w/conductance;
    loop.cold=loop.hot-loop.delta;
    loop.mean=(loop.hot+loop.cold)/2;
  }
  const coolant = loop?.mean??null;
  const gpuT =
    gpuIn +
    g *
      Math.max(
        0.01,
        resistance(gpu,gpuSpec,'gpu') *
          (0.04 / gpu.flow) ** 0.45 *
          { single: 1.25, quad: 0.97, dual: 1.12, triple: 1, blower: 1.3, hybrid: 0.72, pass: 0.94 }[d.type] *
          (!d.gpuMount && d.vertical && !d.glass && shape.assembly!=='sup01' ? 1.1 : 1) +
          (s.calibration?.[1] ?? 0),
      );
  const cpuT =
    (coolant ?? cpuIn) +
    w *
      Math.max(
        0.01,
        resistance(c,cpuSpec,'cooler') * (rad.length ? (1/loop.q)**.25 : (1500/c.default_rpm)**.45) +
          (s.calibration?.[0] ?? 0)+(t?.pressure ? .015*(Math.sqrt(250/t.pressure)-1):0),
      );
  // Opposite chamber leaks cancel in the net fan balance. Count gross ingress
  // in CFM, without the 8 CFM lower bound used for thermal estimates.
  const incoming=net?net.fresh/cfm:Math.max(input,output);
  const leakIn=Math.max(0,incoming-input);
  const dust = incoming ? Math.min(
    100,
    (100 *
      (Object.keys(fans).reduce(
         (n, k) => n + (k === 'aux'||fans[k].external===false ? 0 : entering(k) * (1 - filterRate(d,k.split('_')[0]))),
        0,
      ) +
        leakIn * 0.45)) /
      incoming,
  ) : 0;
  const heat=w+g+(t?.boardW??0)+psuLoss,airCapacity=volumetricCapacity*(net?.fresh??fresh*cfm);
  const radPower=loop?loop.C*(loop.hot-loop.cold):0;
  const energy={heat,airCapacity,liquid:radPower,radIn:loop?cpuIn:null,radOut:loop&&radFlow?cpuIn+radPower/(volumetricCapacity*radFlow):null,
    mixedOutlet:airCapacity>1e-6?ambientIn+heat/airCapacity:null,localGPU:nearGPU,localCPU:nearCPU};
  return {
    net,energy,fans,leakIn,
    input,
    output,
    p,
    w,
    g,
    cpuT,
    gpuT,
    cpuIn,
    gpuIn,
    coolant,
    loop,
    hotspot: gpuT + g * 0.022,
    exhaust: inlet + rise, inlet, ambientIn, recirculated, psuLoss,
    dust,
    noise: noise ? Math.max(0, 10 * Math.log10(noise)) : 0,
    volume,
    radFlow,
  };
}
// Enumerate feasible fan directions, keeping the same installed fans and their RPM caps.
export function optimize(s, goal) {
  if(assess(s).issues.length)return {best:copy(s),count:0};
  const variable = Object.keys(s.fans).filter((k) => s.fans[k].dir && !s.fans[k].rad && !s.fans[k].control&&!s.fans[k].locked);
  const focus = {
    cpu: [3, 1, 0.05, 0.04],
    gpu: [1, 3, 0.05, 0.04],
    quiet: [1, 1, 0.1, 1.4],
    dust: [1, 1, 1, 0.05],
    balanced: [1, 1, 0.16, 0.22],
  }[goal];
  const score = (r) =>
    r.cpuT * focus[0] +
    r.gpuT * focus[1] +
    r.dust * focus[2] +
    r.noise * focus[3] +
    Math.max(0, Math.abs(r.p) - 1.6) * 3 +
    2 * (r.requested[0] + r.requested[1] - r.w - r.g);
  let best = copy(s),
    value = score(solve(s)),
    count = 0;
  for (let mask = 0; mask < 2 ** variable.length; mask++)
    for (const speed of [0.65, 0.85, 1, 1.15]) {
      const trial = { ...s, fans: copy(s.fans) };
      for (const [i, key] of variable.entries()) trial.fans[key].dir = (mask >> i) & 1 ? 1 : -1;
      for (const f of Object.values(trial.fans))
        if (f.dir && !f.control&&!f.locked)
          f.rpm = Math.max(400, Math.min(db.fan[f.model].max_rpm, Math.round((f.rpm * speed) / 25) * 25));
      const dirs = Object.values(trial.fans).map((f) => f.dir);
      if (!dirs.includes(1) || !dirs.includes(-1)) continue;
      const metrics = solve(trial);
      if (!metrics.input || !metrics.output || metrics.unstable||Object.values(metrics.fans).some(f=>f.reverseFlow)) continue;
      const result = score(metrics);
      count++;
      if (result < value - 0.001) {
        value = result;
        best = trial;
      }
    }
  return { best, count };
}
export function validate(s) {
  const check = (x) => {
    if (!x) throw Error('Profil değerleri veya fan yerleşimi geçersiz.');
  };
  for (const k of ['cpu', 'gpu', 'case', 'cooler'])
    check(typeof s[k] === 'string' && Object.hasOwn(db[k], s[k]));
  const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  for (const k of ['board', 'psu', 'ram'])
    if (s[k] !== undefined) check(typeof s[k] === 'string' && Object.hasOwn(db[k], s[k]));
  check(s.detail === undefined || [0, 1, 2].includes(s.detail));
  check(s.pull === undefined || typeof s.pull === 'boolean');
  check(typeof s.frontRad === 'boolean' && (!s.frontRad || db.cooler[s.cooler].type === 'aio'));
  if(s.apnxPanel!==undefined)check(s.case==='apnx_v2'&&db.cooler[s.cooler].type==='aio'&&['upper','side','bottom','rear'].includes(s.apnxPanel)&&s.frontRad===['bottom','side'].includes(s.apnxPanel));
  check(
    between(s.room, 10, 40) &&
      between(s.filter, 0, 100) &&
      between(s.cpuW, 0, 400) &&
      between(s.gpuW, 0, 700) &&
      Number.isInteger(s.load) &&
      loads[s.load],
  );
  const enclosure=db.case[s.case];
  for(const k of ['boardLow','bracket420'])check(s[k]===undefined||typeof s[k]==='boolean');
  check(s.panelLayout===undefined||!!panelTable(s));
  if(s.lowerOverride!==undefined)check(canSetBottom(s)&&s.lowerOverride&&bottomFits(s,s.lowerOverride.count,s.lowerOverride.size));
  if(enclosure.shroud&&Object.keys(s.fans).some(k=>k.startsWith('front_'))){
    check(!Object.keys(s.fans).some(k=>k.startsWith('side_')));
    const migrate=rows=>Object.fromEntries(Object.entries(rows).map(([k,v])=>[k.replace(/^front_/,'side_'),v]));
    s.fans=migrate(s.fans);
    if(s.mounts)s.mounts=migrate(s.mounts);
  }
  checkDesign(s, check);
  checkTwin(s.twin,check);
  checkTuning(s,check);
  const alignment=radiatorIssue(s);
  if(alignment)throw Object.assign(Error(alignment.description),alignment);
  // Added holes in a mounting row must not silently install extra fans in old profiles.
  const lower=bottomRow(s);
  let expected=positions(s);
  let legacyAssembly=false;
  // RC9 stored the generic quick-picker rows without the STEP assembly.
  // Accept only the old schema; keep every fan and let clearance block
  // undocumented mounts until the user explicitly reselects the case.
  if(enclosure.assembly&&!s.panelLayout){
    const matches=rows=>Object.keys(s.fans).every(k=>rows.some(r=>r.key===k))&&rows.every(({key,size,rad})=>{
      const f=s.fans[key];
      if(!f&&!rad&&lower?.keys.includes(key))return true;
      return f?.rad===rad&&db.fan[f.model]?.size===size;
    });
    if(!matches(expected)){
      let old=basePositions(s,true);
      // Diameter edits replace a complete shared row. Keep unrelated RC9
      // rows intact and require the full slot set for the chosen diameter.
      for(const panel of ['top','front','side','rear']){
        const inPanel=({key})=>key.split('_')[0]===panel;
        const row=expected.filter(inPanel);
        if(!row.length||row.some(r=>r.rad)||!old.some(inPanel))continue;
        if(Object.keys(s.fans).filter(key=>inPanel({key})).length!==row.length)continue;
        if(!row.some(r=>adjustableRow(s,r.key)))continue;
        if(row.every(r=>db.fan[s.fans[r.key]?.model]?.size===r.size))
          old=[...old.filter(r=>!inPanel(r)),...row];
      }
      if(matches(old)){
        expected=old;
        legacyAssembly=true;
      }
    }
  }
  for(const {key,size,rad} of expected){
    if(!rad&&!Object.hasOwn(s.fans,key)&&(key.startsWith('floor_')||addedMount(enclosure,key)||lower?.keys.includes(key)))
      s.fans={...s.fans,[key]:{model:`standard_${size}`,dir:0,rad:false,rpm:1100,pwm:false}};
  }
  check(Object.keys(s.fans).length === expected.length);
  for (const { key, size, rad } of expected) {
    const f = s.fans[key];
    check(
      f &&
        typeof f.model === 'string' &&
        Object.hasOwn(db.fan, f.model) &&
        db.fan[f.model].size === size &&
        [0,90,180,270].includes(f.turn??0)&&[-1,1].includes(f.spin??1)&&['rail','bracket','free'].includes(f.mountMode??'rail')&&
        (f.locked===undefined||typeof f.locked==='boolean')&&
        between(f.rpm, 400, db.fan[f.model].max_rpm) &&
        [-1, 0, 1].includes(f.dir) &&
        f.rad === rad &&
        (!rad || f.dir === (s.frontRad&&(legacyAssembly||enclosure.assembly!=='sup01') ? 1 : -1)) &&
        typeof f.pwm === 'boolean',
    );
    if (f.curve !== undefined) {
      check(Array.isArray(f.curve));
      f.curve = parseCurve(f.curve.map((r) => r.join(',')).join('\n'));
    }
  }
  // Retain RC9 AIO drafts whose previously unspecified radiator support
  // has since been narrowed. assess() still rejects these for simulation.
  const oldRadiator=legacyAssembly&&(['sup01','v100'].includes(enclosure.assembly)||s.case==='lian_li_a3_matx')||
    !s.panelLayout&&['NZXT H6 Flow','NZXT H6 Flow RGB','HYTE Y60','HYTE Y70'].includes(enclosure.name);
  check(!incompatibility(s)||oldRadiator&&db.cooler[s.cooler].type==='aio');
  return s;
}
export function foamLayout(s) {
  validate(s);
  if(s.design.gpuMount)throw Error('GPU braketi OpenFOAM kutu modeline aktarılamıyor.');
  if (s.twin || s.tuning || s.mounts || s.lowerOverride || s.pull != null || extended(s) || (s.frontRad && db.cooler[s.cooler].radiator_size !== 360))
    throw Error('Genişletilmiş donanım için tarayıcıdaki 3B çözümü kullanın.');
  if (s.mesh) throw Error('Özel GPU modeliyle tarayıcıdaki 3B akışı kullanın.');
  if (Object.keys(defaults).some((k) => s.design[k] !== defaults[k]) || s.calibration)
    throw Error(
      'Özel geometri, ortam ve kalibrasyon için tarayıcıdaki 3B çözümü kullanın. CFD için standart ayarlara dönün.',
    );
  if (s.case !== 'standard_mid_tower') throw Error('OpenFOAM ağı yalnızca Standart Mid-Tower için mevcut.');
  const r = solve(s),
    c = db.cooler[s.cooler],
    g = db.gpu[s.gpu];
  const la = {
    geometry: variant(s),
    intake: [],
    exhaust: [],
    fanFlows_m3_s: {},
    cpuHeat_W: r.w,
    gpuHeat_W: r.g,
    gpuFlow_m3_s: g.flow,
    cpu_Rth: c.r_th,
    gpu_Rth: g.r_th,
    cooler_rpm: c.default_rpm,
    roomTemperature_K: +(s.room + 273.15).toFixed(2),
  };
  for (const [key, f] of Object.entries(r.fans)) {
    la[f.dir === 1 ? 'intake' : 'exhaust'].push(key);
    la.fanFlows_m3_s[key] = +(f.q * cfm).toFixed(8);
    if (la.fanFlows_m3_s[key] <= 0) throw Error('Fan debisi çok düşük. Eğriyi ve devirleri kontrol edin.');
  }
  if (c.type === 'aio')
    la.radiator = {
      position: s.frontRad ? 'front' : 'top',
      fans: Object.keys(r.fans).filter((k) => r.fans[k].rad),
    };
  return la;
}
