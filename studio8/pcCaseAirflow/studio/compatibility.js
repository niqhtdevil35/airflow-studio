import { db, fit, incompatibility, slots, adjustableRow,mountLimits,rowCapacity } from './engine.js';
import { layout } from './design.js';
import { lowerMounts, panelTable, sideIntake } from './hardware.js';
import {spec} from './engineering.js';
import {mountContacts,routeContacts} from './cad.js';

import {rails120,moveGroup,snap,dot,penetration} from './mount.js';
import {initial,validate} from './engine.js';
export function apnx(){
  const s=selectPart(initial(),'case','apnx_v2');
  for(const [key,f] of Object.entries(s.fans))f.dir=/^(side|bottom)/.test(key)?1:-1;
  return validate(s);
}
// Imported drafts may already have warnings. Allow users to fix them one at a time.
export function newCableIssue(before,after){
  return after.cableIssues.find(issue=>!before.cableIssues.includes(issue));
}
const findingFor=(message,s,g)=>{
  const slot=Object.entries(slots).find(([,label])=>message.startsWith(label+':'))?.[0];
  const offset=slot?(s.mounts?.[slot]??[0,0,0]):null;
  const fan=slot?g?.fans?.find(a=>a.key===slot):null;
  const magnitude=offset?.length?Math.hypot(...offset):null;
  let code='MECHANICAL_VALIDATION',actual=null,allowed=null,unit=null,status='FAIL';
  if(message.includes('vida merkezi')||message.includes('rayıyla')){
    code='MOUNT_RAIL_ALIGNMENT';actual=magnitude;allowed=0;unit='mm';
  }else if(message.includes('panelden')){
    code='MOUNT_PANEL_NORMAL';
    actual=fan&&offset?Math.abs(dot(offset,fan.normal)):null;allowed=.01;unit='mm';
  }else if(message.includes('ray aralığı bilinmiyor')){
    code='MOUNT_RAIL_UNKNOWN';actual=magnitude;allowed=null;unit='mm';status='UNKNOWN';
  }else if(message.includes('çakışma')||message.includes('yeni yüzey teması')){
    code='MOUNT_CLEARANCE_COLLISION';
    const match=message.match(/· ([\d.]+) mm çakışma/);actual=match?Number(match[1]):null;allowed=0;unit='mm';
  }else if(message.includes('güç kablosuyla')){
    code='CABLE_PATH_INTERFERENCE';unit='mm';
  }else if(message==='Radyatör fanlarının konum farkları aynı olmalı.'){
    code='RADIATOR_ALIGNMENT';
    const offsets=Object.keys(s.fans).filter(key=>s.fans[key].rad).map(key=>s.mounts?.[key]??[0,0,0]);
    actual=offsets.length>1?Math.max(...offsets.slice(1).map(v=>Math.max(...v.map((x,i)=>Math.abs(x-offsets[0][i]))))):null;
    allowed=0;unit='mm';
  }
  return {code,level:'ERROR',actual,allowed,unit,description:message,blocksCfd:true,status};
};
const reportOf=(s,result,g)=>{
  const findings=result.issues.map(message=>findingFor(message,s,g));
  const order={MOUNT_RAIL_ALIGNMENT:0,MOUNT_PANEL_NORMAL:1,MOUNT_CLEARANCE_COLLISION:2};
  findings.sort((a,b)=>(order[a.code]??10)-(order[b.code]??10));
  const status=findings.some(f=>f.status==='FAIL')?'FAIL':findings.some(f=>f.status==='UNKNOWN')?'UNKNOWN':'PASS';
  return {...result,findings,status,cfdBlocked:findings.some(f=>f.blocksCfd)};
};
export function mechanicalError(report){
  const error=Error('CFD montaj denetimi: '+report.issues.join(' · '));
  error.code='CFD_MECHANICAL_BLOCKED';error.findings=report.findings;error.report=report;
  return error;
}
export function checkMountChange(s,next,mode='rail'){
  const before=assess(s),after=assess(next);
  const cable=newCableIssue(before,after);
  const fresh=after.issues.filter(t=>!before.issues.includes(t));
  const problem=cable??fresh.find(t=>!t.includes('bilinmiyor'))??fresh[0];
  // A custom bracket can depart from the rail, but cannot pass through a power lead.
  const blocked=!!cable || (mode==='rail' && !!problem && !problem.includes('bilinmiyor'));
  return {problem,blocked};
}
export function positionMount(s,key,offset,mode='rail',auto=false){
  const g=layout(s),a=g.fans.find(f=>f.key===key),group=g.fans.filter(f=>f===a||s.fans[key].rad&&s.fans[f.key].rad);
  if(mode==='rail'&&Math.abs(dot(offset,a.normal))>.01)throw Error('Normal kayma için özel braket veya serbest deney seçin.');
  if(auto&&mode==='rail')offset=snap(group,offset);
  return {next:validate(moveGroup(s,key,offset,mode)),offset};
}
export function previewMount(s,key,offset,mode='rail',auto=false){
  const edit=positionMount(s,key,offset,mode,auto);
  return {...edit,...checkMountChange(s,edit.next,mode)};
}

export function selectPart(s, k, id, slot, front = s.frontRad, table = s.case===id&&s.panelLayout) {
  const x = { ...s, design: { ...s.design }, fans: { ...s.fans } };
  if (front === s.frontRad && (k!=='case'||!!table===!!s.panelLayout) && (k === 'fan' ? s.fans[slot]?.model === id && s.fans[slot]?.dir : s[k] === id))
    return x;
  delete x.calibration;
  if (k === 'fan') {
    const old = x.fans[slot],
      fan = db.fan[id];
    if (!old) throw Error('Uygun bir yuva seçin.');
    if(fan.size!==db.fan[old.model].size){
      if(fan.size===170||fan.size===160&&!(s.case==='apnx_v2'&&['bottom_rear','bottom_front'].includes(slot))||!adjustableRow(s,slot))throw Error('Yuva çapı farklı. Uygun bir yuva seçin.');
      const panel=slot.split('_')[0];
      for(const [key,f] of Object.entries(s.fans))if(key.split('_')[0]===panel){
        x.fans[key]={...f,model:id,rad:false,rpm:Math.min(f.rpm,fan.max_rpm)};
      }
      if(panel==='bottom'||panelTable(s)||s.twin&&db.case[s.case].assembly){
        fit(x);
        for(const key in x.fans)if(!s.fans[key]&&key.startsWith(panel+'_'))x.fans[key]={...x.fans[slot],dir:0};
        x.fans[slot].dir=old.dir||(/^(front|side|bottom|floor)/.test(slot)?1:-1);
        return x;
      }
      // On 3×120 / 2×140 rails the third mounting position disappears at 140 mm.
      if(mountLimits(s)[panel+'140']===2){
        fit(x);
        const extra=panel==='top'?'top_mid':'side_high';
        if(x.fans[extra])x.fans[extra]={...x.fans[slot],dir:0};
      }
    }
    x.fans[slot] = {
      ...old,
      model: id,
      dir: old.dir || (/^(front|side|aux|bottom|floor)/.test(slot) ? 1 : -1),
      rad: old.rad,
      pwm: old.pwm,
      rpm: Math.min(old.rpm, fan.max_rpm),
    };
    return x;
  }
  if (!id && ['board', 'ram', 'psu'].includes(k)) {
    delete x[k];
    return x;
  }
  x[k] = id;
  if(k==='case'){
    if(s.case!==id){delete x.boardLow;delete x.bracket420;}
    if(s.twin&&s.case!==id&&db.case[id].assembly==='inf217')delete x.fans.rear;
    if(s.case!==id||!!s.panelLayout!==!!table){
      delete x.mounts;
      delete x.lowerOverride;
    }
    if(table)x.panelLayout=true;else delete x.panelLayout;
  }
  if (k === 'gpu') {
    delete x.mesh;delete x.skin;
    Object.assign(x.design, { length: 0, thick: 0, breadth: 0, type: db.gpu[id].type ?? 'triple' });
  }
  if (k === 'cooler' && id !== s.cooler)
    Object.assign(x.design, { pushPull: false, cpuSize: 0, cpuDepth: 0 });
  x.frontRad = front;
  if (k === 'case' || k === 'cooler') {
    fit(x);
    if(k==='case'&&s.twin&&s.case!==id&&db.case[id].assembly==='sup01'){
      for(const [key,f] of Object.entries(x.fans)){
        if(key==='rear')x.fans[key]={...f,dir:1};
        if(key.startsWith('bank_'))x.fans[key]={...f,dir:-1};
        if(key.startsWith('side_')&&!f.rad)x.fans[key]={...f,dir:0};
      }
    }
    if (k === 'cooler' && id !== s.cooler) {
      const defaults = { ...x };
      fit(defaults, true);
      for (const key in x.fans) if (x.fans[key].rad) x.fans[key] = defaults.fans[key];
    }
  }
  return x;
}

// The STEP picker can move an AIO between panels, but must preserve a valid user choice.
export function selectAssembly(s,id,table=false){
  const first=selectPart(s,'case',id,null,s.frontRad,table);
  if(db.cooler[s.cooler].type!=='aio'||!incompatibility(first))return first;
  const other=selectPart(s,'case',id,null,!s.frontRad,table);
  if(incompatibility(other))throw Error(incompatibility(first));
  return other;
}

export function clearance(s, g = layout(s)) {
  const shape = mountLimits(s),
    gpu = db.gpu[s.gpu],
    cool = db.cooler[s.cooler],
    mother = db.board[s.board],
    ram = db.ram[s.ram],
    power = db.psu[s.psu];
  const issues = [], cableIssues = [],
    checks = [];
  const table=panelTable(s);
  if(s.apnxPanel==='bottom'&&s.design.bottom!==0)issues.push('APNX V2: alt radyatör için alt toz filtresi çıkarılmalı. Filtre oranını sıfırlayın.');
  if(shape.step&&!shape.assembly){
    const row=g.occupied.filter(a=>a.panel==='side'&&a.diameter===140);
    if(row.length===3&&!row.every(a=>/UNI FAN/i.test(db.fan[s.fans[a.key].model].name)))issues.push('Yan 3 × 140 mm için birbirine bağlı UNI FAN gerekli; dış vida noktaları eksik.');
    if(!s.frontRad&&cool.radiator_size===420&&s.bracket420!==true)issues.push('Üst 420 mm için ayrı braket gerekli.');
    const low=s.boardLow===true;
    for(const a of g.occupied){
      const limit=a.panel==='top'?(cool.radiator_size===420&&!s.frontRad?low?83.4:63.1:low?103.8:83.5):a.panel==='bottom'&&low&&a.diameter===140?25:Infinity;
      if(a.thickness+a.extra>limit)issues.push(`${slots[a.key]}: anakart konumu için ${limit} mm kalınlık sınırı aşıldı.`);
    }
    if(!s.frontRad&&cool.radiator_size===280)issues.push('Üst 280 mm: üretici çizimi ve özet tablosu çelişiyor. Anakart yüksekliğini ve rayı kontrol edin.');
  }
  for(const a of g.occupied){
    const offset=s.mounts?.[a.key];
    if (a.panel==='bottom' && s.twin?.wires && routeContacts(s,g,a).includes('Kablo')) {
      const issue=`${slots[a.key]}: güç kablosuyla çakışıyor. Dijital ikiz → Kablo ve hortum bölümünden güzergâhı değiştirin.`;
      issues.push(issue);
      cableIssues.push(issue);
    }
    if(!offset||a.panel==='aux')continue;
    if(offset.some(v=>Math.abs(v)>.01)){
      for(const part of [s.board&&g.board,s.board&&g.vrm,...(s.ram?g.ram:[])].filter(Boolean)){
        const depth=penetration(a,part);
        if(depth>1)issues.push(`${slots[a.key]} / ${part.label} · ${depth.toFixed(1)} mm çakışma`);
      }
      const old=layout({...s,mounts:undefined}),base=old.occupied.find(b=>b.key===a.key);
      const contact=(geo,b)=>[...mountContacts(s,geo,b),...routeContacts(s,geo,b)];
      const original=contact(old,base);
      for(const label of contact(g,a))if(!original.includes(label))issues.push(`${slots[a.key]} / ${label} · yeni yüzey teması`);
    }
    const separation=offset.reduce((v,x,j)=>v+x*a.normal[j],0);
    if(Math.abs(separation)>.01)issues.push(`${slots[a.key]}: panelden ${separation.toFixed(2)} mm sapma · ${a.surface.mode==='bracket'?'özel braket, doğrulanmadı':a.surface.mode==='free'?'serbest deney':'özel braket gerekli'}.`);
    else if(offset.some(v=>Math.abs(v)>.01)&&(!shape.step||shape.assembly||a.panel==='side'&&a.diameter!==120))
      issues.push(`${slots[a.key]}: ray aralığı bilinmiyor, kaydırılmış montaj doğrulanamadı.`);
  }
  for(const panel of ['top','front','bottom','side','bank','rear','upper'])for(const size of [120,140,160,170]){
    const published=s.twin?shape.limits?.[panel+size]??(panel==='bottom'?shape.limits?.['shroud'+size]:null):null;
    const limits=panel==='bottom'?lowerMounts(s)??table:table;
    const n=limits?rowCapacity(limits,panel,size):published??shape[panel+size];
    if(n!=null && g.occupied.filter(a=>a.panel===panel&&a.diameter===size).length>n)
      issues.push(`${({top:'Üst',front:'Ön',bottom:'Alt',side:'Yan',bank:'Yan 1',rear:'Arka'})[panel]}: üretici en çok ${n} × ${size} mm fan belirtiyor.`);
  }
  if(shape.step&&!shape.assembly)for(const a of g.occupied){
    if(a.panel==='aux'||(a.panel==='side'&&a.diameter!==120))continue;
    const offset=s.mounts?.[a.key]??[0,0,0],pitch=spec(s,'fan',s.fans[a.key].model).bolt;
    const n=a.normal.findIndex(Boolean),along=n===1?0:1,cross=3-n-along;
    // Opposed slot axes: 105 mm or 125 mm. Ignore sub-mm tolerances.
    const ends=rails120[a.panel],onRail=x=>ends.some((lo,i)=>i%2===0&&lo-1<=x&&x<=ends[i+1]+1);
    if(Math.abs(offset[n])>1||Math.abs(offset[cross])>1||Math.abs(pitch-(a.diameter===140?125:105))>1||
        !onRail(a.p[along]-pitch/2)||!onRail(a.p[along]+pitch/2))
      issues.push(`${slots[a.key]}: vida merkezi veya oturma düzlemi seçilen ${a.diameter} mm CAD rayıyla uyuşmuyor.`);
  }
  const margin = (label, n) => {
    const v = Math.round(n * 10) / 10;
    checks.push([label, v]);
    if (v < 0) issues.push(`${label}: ${-v} mm eksik.`);
  };
  const end = g.gpu.p[0] + g.gpu.size[0] / 2;
  const front = g.occupied.filter(
    (a) =>
      a.panel === 'front' &&
      [1, 2].every((j) => Math.abs(a.p[j] - g.gpu.p[j]) < (a.size[j] + g.gpu.size[j]) / 2),
  );
  const limit = Math.min(
    g.D,
    shape.aioThreshold&&g.occupied.some(a=>s.fans[a.key].rad&&a.thickness+a.extra>shape.aioThreshold)
      ? 9+shape.maxGPUThickAio : Infinity,
    ...front.map((a) => a.p[0] - a.size[0] / 2),
    shape.maxGPU
      ? 9 + shape.maxGPU - (s.frontRad && !sideIntake(s) ? Math.max(0, ...front.map((a) => a.extra)) : 0)
      : Infinity,
  );
  margin('GPU uzunluğu',g.frontCard?shape.maxGPU-g.gpu.size[1]:limit-end);
  margin('CPU / kapak', Math.min(g.W - g.tray - 25, shape.maxCPU ?? Infinity) - g.cpu.size[2] - s.design.cz);
  if (gpu.connector !== 'none' && (!s.design.vertical||g.frontCard) && !s.design.glass)
    margin(
      'Kablo payı (25 mm)',
      (gpu.plug === 'rear' ? g.frontCard?g.H-g.gpu.p[1]-g.gpu.size[1]/2:limit - end : g.W - g.gpu.p[2] - g.gpu.size[2] / 2) - 25,
    );
  if (s.design.vertical && !g.frontCard && !s.design.glass)
    margin('GPU emiş payı (24 mm)', g.W - g.gpu.p[2] - g.gpu.size[2] / 2 - 24);
  if (cool.type === 'aio') {
    const supported=s.frontRad?shape.front:shape.roof;
    if(supported&&!supported.includes(cool.radiator_size)&&!(shape.step&&!shape.assembly&&!s.frontRad&&cool.radiator_size===280))
      issues.push(`Üretici bu panelde ${cool.radiator_size} mm radyatör desteği belirtmiyor.`);
    if(s.design.pump<(cool.pumpMin??500)||s.design.pump>(cool.pumpMax??4500))
      issues.push(`Pompa devri üretici sınırı dışında: ${cool.pumpMin?cool.pumpMin+'–':'en çok '}${cool.pumpMax} RPM.`);
    const rad = g.occupied.filter((a) => s.fans[a.key].rad).at(-1);
    if (rad) {
      if(shape.assembly==='inf217'&&rad.thickness+rad.extra>=85)issues.push('Üst radyatör ve fanların toplam kalınlığı 85 mm altında olmalı.');
      const dist = Math.hypot(...rad.p.map((v, j) => v - g.cpu.p[j]));
      margin('Hortum (yaklaşık)', (cool.hosePair?.[0] ?? cool.hose ?? 400) - 1.2 * dist);
    }
  }
  if (mother) {
    const socket = s.cpu.startsWith('ryzen')
      ? 'AM5'
      : s.cpu === 'intel_i9_14900k'
        ? 'LGA1700'
        : s.cpu === 'intel_i9_14900hx'
          ? 'BGA'
          : null;
    if (socket && mother.socket !== socket) issues.push(`CPU ${socket}, anakart ${mother.socket}.`);
    if (mother.form === 'EATX' && !/Full|E-ATX/.test(shape.form || shape.name))
      issues.push('E-ATX montaj genişliğini kontrol edin.');
    if (
      (shape.form?.startsWith('Micro') || /a3_matx|jonsbo|AP201|A3-mATX/i.test(s.case + ' ' + shape.name)) &&
      ['ATX', 'EATX'].includes(mother.form)
    )
      issues.push('Kasa için daha küçük anakart gerekli.');
    if ((shape.form?.startsWith('Mini') || s.case === 'itx') && mother.form !== 'Mini ITX')
      issues.push('Mini ITX anakart gerekli.');
    if (ram && mother.slots < ram.count) issues.push('RAM yuvası yetersiz.');
    const ddr =
      mother.socket === 'AM5' ? 5 : mother.socket === 'AM4' || /D4\b|DDR4/i.test(mother.name) ? 4 : null;
    if (ddr && ram && ram.ddr !== ddr) issues.push(`Anakart DDR${ddr}, bellek DDR${ram.ddr}.`);
  }
  if (power) {
    if ((s.case === 'itx' || shape.form?.startsWith('Mini')) && power.form !== 'SFX')
      issues.push('Bu küçük kasa şablonu SFX gerektiriyor.');
    margin('PSU uzunluğu', Math.min(g.D - 45,shape.maxPSU??Infinity) - power.length);
    if(shape.step&&(!shape.assembly||shape.twinLimits||shape.strictPSU)&&shape.maxPSU===power.length)issues.push('PSU üreticinin belirttiği üst sınırdan kısa olmalı.');
    if(gpu.recommended>power.watts)issues.push(`Kart üreticisi ${gpu.recommended} W güç kaynağı öneriyor.`);
    if (power.watts < db.cpu[s.cpu].tdp_watts + gpu.tdp_watts + 80)
      issues.push('PSU gücü CPU + GPU + 80 W tahmininin altında.');
  }
  return { checks, issues, cableIssues };
}
export function assess(s) {
  const error = incompatibility(s);
  if (error) {
    const result={error,issues:[error],checks:[],cableIssues:[]};
    return reportOf(s,result);
  }
  const g = layout(s),
    result = clearance(s, g);
  const radiatorOffsets=Object.keys(s.fans).filter(key=>s.fans[key].rad).map(key=>s.mounts?.[key]??[0,0,0]);
  if(radiatorOffsets.some(v=>v.some((x,i)=>x!==radiatorOffsets[0][i])))
    result.issues.push('Radyatör fanlarının konum farkları aynı olmalı.');
  result.issues.unshift(
    ...g.collisions.map(
      (v) => 'Çakışma: ' + v.replace(/\b\w+\b/g, (k) => (Object.hasOwn(slots, k) ? slots[k] : k)),
    ),
  );
  return reportOf(s,result,g);
}

export function compactFit(s, c, config) {
  const g = layout(s),
    cool = db.cooler[s.cooler];
  const axes = [
    ['Uzunluk', config.gpu_length_max_mm, g.gpu.size[g.frontCard?1:0]],
    ['Genişlik', config.gpu_height_max_mm, g.gpu.size[s.design.vertical&&!g.frontCard ? 1 : 2]],
    ['Kalınlık', config.gpu_thickness_max_mm, g.gpu.size[g.frontCard?0:s.design.vertical ? 2 : 1]],
    ['CPU yüksekliği', c.cooler_height_max_mm, g.cpu.size[2]],
  ];
  if (s.psu) axes.push(['PSU uzunluğu', c.psu_length_max_mm, db.psu[s.psu].length]);
  return {
    margins: axes.map(([label, max, actual]) => [
      label,
      max == null ? null : Math.round(10 * (max - actual)) / 10,
    ]),
    radiator: cool.type === 'aio' ? c.radiator_support?.includes(cool.radiator_size) : null,
  };
}
