import { db, fit, incompatibility, positions, slots, adjustableRow,mountLimits,rowCapacity } from './engine.js';
import { layout } from './design.js';
import {mountAllowed,mountCards} from './gpu-mount.js';
import {spec} from './engineering.js';
import { lowerMounts, panelTable, sideIntake } from './hardware.js';
import {mountContacts,routeContacts} from './cad.js';

import {finding,fixedFront,offsetIssue,radiatorIssue,railDeviation,moveGroup,snap,dot,penetration} from './mount.js';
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
function reportOf(findings,checks=[],cableIssues=[],error=null){
  // Keep the legacy display order while prioritizing mount failures for CFD callers.
  const issues=findings.map(f=>f.description);
  const order={MOUNT_RAIL_ALIGNMENT:0,MOUNT_PANEL_NORMAL:1,MOUNT_CLEARANCE_COLLISION:2};
  findings.sort((a,b)=>(order[a.code]??10)-(order[b.code]??10));
  const status=findings.some(f=>f.status==='FAIL')?'FAIL':findings.some(f=>f.status==='UNKNOWN')?'UNKNOWN':'PASS';
  return {error,issues,checks,cableIssues,findings,status,cfdBlocked:findings.some(f=>f.blocksCfd)};
}
export function mechanicalError(report,message){
  const error=Error(message??'CFD montaj denetimi: '+report.issues.join(' · '));
  error.code='CFD_MECHANICAL_BLOCKED';error.findings=report.findings;error.report=report;
  return error;
}
export function checkMountChange(s,next,mode='rail'){
  const before=assess(s),after=assess(next);
  const cable=newCableIssue(before,after);
  const fresh=after.findings.filter(f=>!before.issues.includes(f.description));
  const failure=fresh.find(f=>f.status==='FAIL');
  const problem=cable??failure?.description??fresh[0]?.description;
  // A custom bracket can depart from the rail, but cannot pass through a power lead.
  const blocked=!!cable || (mode==='rail' && !!failure);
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

export function selectPart(s, k, id, slot, front = s.frontRad, table = k==='case'&&!!db.case[id].limits&&!db.case[id].step) {
  const x = { ...s, design: { ...s.design }, fans: { ...s.fans } };
  const rows=k==='case'&&s.case===id&&db.case[id].assembly?positions(s):null;
  const refit=rows&&(rows.length!==Object.keys(s.fans).length||rows.some(({key,size})=>db.fan[s.fans[key]?.model]?.size!==size));
  if (!refit && front === s.frontRad && (k!=='case'||!!table===!!s.panelLayout) && (k === 'fan' ? s.fans[slot]?.model === id && s.fans[slot]?.dir : s[k] === id))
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
      if(panel==='bottom'||panelTable(s)||db.case[s.case].assembly){
        // A diameter change only replaces its own row, including in RC9 drafts.
        fit(x,false,panel);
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
    if(x.design.gpuMount&&!mountAllowed(x,x.design.gpuMount.kit)){
      delete x.design.gpuMount;
      x.design.vertical=false;
    }
    // Set the stock orientation on a case change only. Preserve imported drafts.
    if(s.case!==id&&db.case[id].verticalOnly)x.design.vertical=true;
    if(s.case!==id){delete x.boardLow;delete x.bracket420;}
    if(s.case!==id&&db.case[id].assembly==='inf217')delete x.fans.rear;
    if(s.case!==id)delete x.mounts;
    if(s.case!==id||!!s.panelLayout!==!!table){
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
    if(k==='case'&&s.case!==id&&db.case[id].assembly==='sup01'){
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
export function selectAssembly(s,id,table){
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
  const findings=[], cableIssues=[], checks=[];
  const add=(...args)=>findings.push(finding(...args));
  const table=panelTable(s);
  if(s.apnxPanel==='bottom'&&s.design.bottom!==0)add('BOTTOM_FILTER','APNX V2: alt radyatör için alt toz filtresi çıkarılmalı. Filtre oranını sıfırlayın.',s.design.bottom,0,'%');
  if(shape.step&&!shape.assembly){
    const row=g.occupied.filter(a=>a.panel==='side'&&a.diameter===140);
    if(row.length===3&&!row.every(a=>/UNI FAN/i.test(db.fan[s.fans[a.key].model].name)))add('MOUNT_LINK_REQUIRED','Yan 3 × 140 mm için birbirine bağlı UNI FAN gerekli; dış vida noktaları eksik.',false,true,'UNI FAN');
    if(!s.frontRad&&cool.radiator_size===420&&s.bracket420!==true)add('BRACKET_REQUIRED','Üst 420 mm için ayrı braket gerekli.',false,true,'braket');
    const low=s.boardLow===true;
    for(const a of g.occupied){
      const limit=a.panel==='top'?(cool.radiator_size===420&&!s.frontRad?low?83.4:63.1:low?103.8:83.5):a.panel==='bottom'&&low&&a.diameter===140?25:Infinity;
      if(a.thickness+a.extra>limit)add('MOUNT_THICKNESS',`${slots[a.key]}: anakart konumu için ${limit} mm kalınlık sınırı aşıldı.`,a.thickness+a.extra,limit,'mm');
    }
    if(!s.frontRad&&cool.radiator_size===280)add('RADIATOR_SUPPORT_UNKNOWN','Üst 280 mm: üretici çizimi ve özet tablosu çelişiyor. Anakart yüksekliğini ve rayı kontrol edin.',280,null,'mm','UNKNOWN');
  }
  for(const a of g.occupied){
    const offset=s.mounts?.[a.key];
    if(a.panel==='bottom'&&shape.bottomFanMax!=null&&a.thickness>shape.bottomFanMax)
      add('MOUNT_THICKNESS',`${slots[a.key]}: ${shape.bottomFanMax} mm fan kalınlığı sınırı aşıldı.`,a.thickness,shape.bottomFanMax,'mm');
    if (a.panel==='bottom' && s.twin?.wires && routeContacts(s,g,a).includes('Kablo')) {
      const issue=`${slots[a.key]}: güç kablosuyla çakışıyor. Dijital ikiz → Kablo ve hortum bölümünden güzergâhı değiştirin.`;
      add('CABLE_PATH_INTERFERENCE',issue,1,0,'temas');
      cableIssues.push(issue);
    }
    const moved=offset?.some(v=>Math.abs(v)>.01);
    if(moved||a.panel==='aux'){
      const old=moved?layout({...s,mounts:undefined}):g,base=old.occupied.find(b=>b.key===a.key);
      for(const part of [s.board&&g.board,s.board&&g.vrm,...(s.ram?g.ram:[])].filter(Boolean)){
        const depth=penetration(a,part);
        // The nominal VRM envelope may already intersect a seated rear fan.
        // Only a valid slide that does not deepen that contact inherits it.
        if(part===g.vrm&&a.panel==='rear'&&a.surface.mode==='rail'&&a.surface.rails&&moved&&
          Math.abs(dot(offset,a.normal))<=.01&&railDeviation(a,offset)<=1&&depth<=penetration(base,old.vrm))continue;
        if(depth>1)add('MOUNT_CLEARANCE_COLLISION',`${slots[a.key]} / ${part.label} · ${depth.toFixed(1)} mm çakışma`,depth,1,'mm');
      }
      if(!moved)continue;
      // A free internal fan has no panel seating surface to compare with CAD.
      const contact=(geo,b)=>a.panel==='aux'?routeContacts(s,geo,b):[...mountContacts(s,geo,b),...routeContacts(s,geo,b)];
      const original=contact(old,base);
      for(const label of contact(g,a))if(!original.includes(label))add('MOUNT_CLEARANCE_COLLISION',`${slots[a.key]} / ${label} · yeni yüzey teması`,1,0,'temas');
    }
    if(!offset||a.panel==='aux')continue;
    const separation=dot(offset,a.normal);
    if(Math.abs(separation)>.01)add('MOUNT_PANEL_NORMAL',`${slots[a.key]}: panelden ${separation.toFixed(2)} mm sapma · ${a.surface.mode==='bracket'?'özel braket, doğrulanmadı':a.surface.mode==='free'?'serbest deney':'özel braket gerekli'}.`,Math.abs(separation),.01,'mm');
    else if(offset.some(v=>Math.abs(v)>.01)&&!a.surface.rails)
      add('MOUNT_RAIL_UNKNOWN',`${slots[a.key]}: ray aralığı bilinmiyor, kaydırılmış montaj doğrulanamadı.`,Math.hypot(...offset),null,'mm','UNKNOWN');
  }
  for(const panel of ['top','front','bottom','side','bank','rear','upper'])for(const size of [120,140,160,170]){
    const limits=(panel==='bottom'?lowerMounts(s):panel==='front'?fixedFront(s):null)??table??shape.limits;
    const n=limits?rowCapacity(limits,panel,size):shape[panel+size];
    const count=g.occupied.filter(a=>a.panel===panel&&a.diameter===size).length;
    if(n!=null && count>n){
      const label=({top:'Üst',front:'Ön',bottom:'Alt',side:'Yan',bank:'Yan 1',rear:'Arka',upper:'Üst'})[panel];
      const row=panel==='bottom'&&(limits?.shroud120||limits?.shroud140)?'shroud':panel;
      if(limits&&limits[row+size]==null)
        add('MOUNT_CAPACITY',`${label}: ${size} mm fan kapasitesi belgelenmemiş.`,count,null,'fan','UNKNOWN');
      else add('MOUNT_CAPACITY',`${label}: üretici en çok ${n} × ${size} mm fan belirtiyor.`,count,n,'fan');
    }
  }
  for(const a of g.occupied){
    if(!a.surface.rails)continue;
    const deviation=railDeviation(a,s.mounts?.[a.key]??[0,0,0]);
    if(deviation>1)add('MOUNT_RAIL_ALIGNMENT',`${slots[a.key]}: vida merkezi veya oturma düzlemi seçilen ${a.diameter} mm CAD rayıyla uyuşmuyor.`,deviation,1,'mm');
  }
  const margin = (label, n, estimated=false) => {
    // Cancel arithmetic residue at the scale of the case, not physical gaps.
    if(Math.abs(n)<=4*Number.EPSILON*Math.max(g.D,g.H,g.W))n=0;
    // Preserve the sign of small gaps in the display; decide fit before rounding.
    const v = Math.abs(n)<.1 ? Number(n.toPrecision(4)) : Math.round(n * 10) / 10;
    const title=estimated?`${label} · tahmini`:label;
    checks.push([title, v]);
    if (n < 0) {
      const issue=finding('CLEARANCE_DEFICIT',`${title}: ${-v} mm eksik.`,-n,0,'mm');
      if(estimated)issue.estimated=true;
      findings.push(issue);
    }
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
  const stockVertical=shape.verticalOnly&&!g.gpuMount;
  if(stockVertical){
    if(!s.design.vertical){
      add('MOUNT_VERTICAL_REQUIRED',`${shape.name}: ana ekran kartı yalnız dikey takılabilir.`);
    }else{
      const thickness=g.gpu.size[2],recommended=shape.recommendedGpuThickness;
      if(thickness>shape.maxGpuThickness)
        add('MOUNT_GPU_THICKNESS',`${shape.name}: ekran kartı kalınlığı ${shape.maxGpuThickness} mm sınırını aşıyor.`,thickness,shape.maxGpuThickness,'mm');
      // The generic vertical preview has no measured stock riser anchor.
      const advice=thickness>recommended?` HYTE soğutma için en fazla ${recommended} mm öneriyor.`:'';
      findings.push({...finding('MOUNT_RISER_UNKNOWN',`${shape.name}: dikey kart konumu tahmini. Riser ve kablo güzergâhını doğrulayın.${advice}`,null,null,null,'UNKNOWN'),level:'WARNING'});
    }
  }
  if (gpu.connector !== 'none' && !stockVertical && !g.gpuMount && (!s.design.vertical||g.frontCard) && !s.design.glass){
    const reserve=mountCards[s.gpu]?.power??25;
    const estimated=!shape.step&&gpu.plug!=='rear'&&!g.frontCard;
    margin(
      `Kablo payı (${reserve} mm)`,
      (gpu.plug === 'rear' ? g.frontCard?g.H-g.gpu.p[1]-g.gpu.size[1]/2:limit - end : g.W - (mountCards[s.gpu]?.power?spec(s,'case').glassMM:0) - g.gpu.p[2] - g.gpu.size[2] / 2) - reserve,
      estimated,
    );
  }
  if(g.gpuMount){
    const {measurements:m,diagnostics}=g.gpuMount;
    findings.push(...diagnostics);
    if(m.min!==null)checks.push(['GPU / cam · min',m.min]);
    if(m.riserSlack!==null)checks.push(['Riser · kalan',m.riserSlack]);
    cableIssues.push(...diagnostics.filter(f=>f.code.startsWith('GPU_CABLE')).map(f=>f.description));
  }else if (s.design.vertical && !stockVertical && !g.frontCard && !s.design.glass)
    margin('GPU emiş payı (24 mm)', g.W - g.gpu.p[2] - g.gpu.size[2] / 2 - 24);
  if (cool.type === 'aio') {
    const supported=s.frontRad?shape.front:shape.roof;
    if(supported&&!supported.includes(cool.radiator_size)&&!(shape.step&&!shape.assembly&&!s.frontRad&&cool.radiator_size===280))
      add('RADIATOR_SUPPORT',`Üretici bu panelde ${cool.radiator_size} mm radyatör desteği belirtmiyor.`,cool.radiator_size,supported,'mm');
    if(s.design.pump<(cool.pumpMin??500)||s.design.pump>(cool.pumpMax??4500))
      add('PUMP_SPEED',`Pompa devri üretici sınırı dışında: ${cool.pumpMin??500}–${cool.pumpMax??4500} RPM.`,s.design.pump,[cool.pumpMin??500,cool.pumpMax??4500],'RPM');
    const rad = g.occupied.filter((a) => s.fans[a.key].rad).at(-1);
    if (rad) {
      const maxDepth=shape.radiatorDepth?.[rad.panel];
      if(rad.radDepth>maxDepth)add('RADIATOR_THICKNESS',`${slots[rad.key]}: ${maxDepth} mm radyatör kalınlığı sınırı aşıldı.`,rad.radDepth,maxDepth,'mm');
      if(shape.assembly==='inf217'&&rad.thickness+rad.extra>=85)add('RADIATOR_THICKNESS','Üst radyatör ve fanların toplam kalınlığı 85 mm altında olmalı.',rad.thickness+rad.extra,85,'mm');
      const dist = Math.hypot(...rad.p.map((v, j) => v - g.cpu.p[j]));
      margin('Hortum (yaklaşık)', (cool.hosePair?.[0] ?? cool.hose ?? 400) - 1.2 * dist);
    }
  }
  if (mother) {
    const socket = db.cpu[s.cpu]?.socket ?? (s.cpu.startsWith('ryzen')
      ? 'AM5'
      : s.cpu === 'intel_i9_14900k'
        ? 'LGA1700'
        : s.cpu === 'intel_i9_14900hx'
          ? 'BGA'
          : null);
    if (socket && mother.socket !== socket) add('SOCKET_MISMATCH',`CPU ${socket}, anakart ${mother.socket}.`,mother.socket,socket,'socket');
    if (mother.form === 'EATX' && !/Full|E-ATX/.test(shape.form || shape.name))
      add('BOARD_FIT','E-ATX montaj genişliğini kontrol edin.',mother.form,shape.form,'form');
    if (
      (shape.form?.startsWith('Micro') || /a3_matx|jonsbo|AP201|A3-mATX/i.test(s.case + ' ' + shape.name)) &&
      ['ATX', 'EATX'].includes(mother.form)
    )
      add('BOARD_FIT','Kasa için daha küçük anakart gerekli.',mother.form,shape.form,'form');
    if ((shape.form?.startsWith('Mini') || s.case === 'itx') && mother.form !== 'Mini ITX')
      add('BOARD_FIT','Mini ITX anakart gerekli.',mother.form,'Mini ITX','form');
    if (ram && mother.slots < ram.count) add('RAM_SLOT_COUNT','RAM yuvası yetersiz.',ram.count,mother.slots,'yuva');
    const ddr =
      mother.socket === 'AM5' ? 5 : mother.socket === 'AM4' || /D4\b|DDR4/i.test(mother.name) ? 4 : null;
    if (ddr && ram && ram.ddr !== ddr) add('MEMORY_GENERATION',`Anakart DDR${ddr}, bellek DDR${ram.ddr}.`,ram.ddr,ddr,'DDR');
  }
  if (power) {
    if ((s.case === 'itx' || shape.form?.startsWith('Mini')) && power.form !== 'SFX')
      add('PSU_FORMAT','Bu küçük kasa şablonu SFX gerektiriyor.',power.form,'SFX','form');
    margin('PSU uzunluğu', Math.min(g.D - 45,shape.maxPSU??Infinity) - power.length);
    if(shape.step&&(!shape.assembly||shape.twinLimits||shape.strictPSU)&&shape.maxPSU===power.length)add('PSU_LENGTH', 'PSU üreticinin belirttiği üst sınırdan kısa olmalı.',power.length,shape.maxPSU,'mm');
    if(gpu.recommended>power.watts)add('PSU_RECOMMENDATION',`Kart üreticisi ${gpu.recommended} W güç kaynağı öneriyor.`,power.watts,gpu.recommended,'W');
    if (power.watts < db.cpu[s.cpu].tdp_watts + gpu.tdp_watts + 80)
      add('PSU_CAPACITY','PSU gücü CPU + GPU + 80 W tahmininin altında.',power.watts,db.cpu[s.cpu].tdp_watts+gpu.tdp_watts+80,'W');
  }
  return {findings,issues:findings.map(f=>f.description),checks,cableIssues};
}
export function assess(s) {
  const invalid=offsetIssue(s);
  if(invalid)return reportOf([invalid]);
  const error = incompatibility(s);
  if (error) {
    return reportOf([finding('COMPATIBILITY',error)],[],[],error);
  }
  const g = layout(s),
    result = clearance(s, g);
  const findings=g.collisionDetails.filter(({label})=>!g.gpuMount?.diagnostics.some(f=>f.description===label)).map(({label,actual,allowed})=>{
    const description='Çakışma: '+label.replace(/\b\w+\b/g,k=>Object.hasOwn(slots,k)?slots[k]:k)
      +(g.estimatedCube?' (tahmini yerleşim)':'');
    return finding('MOUNT_CLEARANCE_COLLISION',description,actual,allowed,'mm');
  });
  findings.push(...result.findings);
  const radiator=radiatorIssue(s);
  if(radiator)findings.push(radiator);
  return reportOf(findings,result.checks,result.cableIssues);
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
