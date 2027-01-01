import db from './catalog.json' with { type: 'json' };
import {mount,penetration,offsetIssue} from './mount.js';
import {gpuAssembly,validGpuMount} from './gpu-mount.js';
import {checkSkin} from './mesh.js';
import presets from '../config/studio_defaults.json' with { type: 'json' };
import { install, sidePanel, sideIntake, panelTable, lowerMounts, closed, boardSizes } from './hardware.js';

// Millimetres, from the rear/bottom/tray corner. Presets are generic envelopes.
for (const [id, name, depth, height, width] of [
  ['solid', 'Kapalı ön · ATX', 455, 475, 225],
  ['inverted', 'Ters ATX', 480, 490, 230],
  ['psu', 'Açık PSU · ATX', 470, 490, 230],
  ['glass', 'Panoramik · çift bölme', 485, 465, 285],
  ['itx', 'Mini-ITX', 345, 315, 205],
  ['open', 'Açık test tezgâhı', 460, 460, 240],
  ['full', 'Full Tower · E-ATX', 575, 600, 265],
])
  db.case[id] = { name, depth, height, width };
install();

export const gpuTypes = {
  single: 'Tek fan',
  quad: 'Dört fan',
  triple: 'Üç fan',
  dual: 'Çift fan',
  pass: 'Geçişli',
  blower: 'Blower',
  hybrid: 'Hibrit AIO',
};
export const defaults = Object.freeze(presets);
export const controlDefaults = {
  source: 'max',
  points: [
    [25, 20],
    [40, 30],
    [50, 40],
    [60, 60],
    [70, 80],
    [80, 100],
  ],
  min: 400,
  stop: 0,
  start: 40,
  up: 1,
  down: 5,
  hyst: 2,
  avoid: 0,
  band: 0,
};
export const sources = {
  max: 'CPU / GPU en sıcak',
  cpuT: 'CPU',
  gpuT: 'GPU',
  coolant: 'Sıvı (yoksa çıkış)',
  exhaust: 'Çıkış havası',
};
export function checkDesign(s, check) {
  const range = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  s.design = { ...defaults, ...s.design };
  const d = s.design;
  check(!offsetIssue(s));
  if(Object.hasOwn(d,'gpuMount')){
    check(validGpuMount(s,d.gpuMount));
    if(d.gpuMount.kit!=='experimental')check(d.gx===0&&d.gy===0&&d.gz===0);
    d.vertical=true;
  }
  for (const [key, value] of Object.entries(d)) {
    if(key==='gpuMount')continue;
    check(Object.hasOwn(defaults, key) && typeof value === typeof defaults[key]);
    if (typeof value === 'number')
      check(
        range(
          value,
          ...({
            angle: [-75, 75],
            altitude: [0, 4500],
            wall: [0, 500],
            pump: [500, 4500],
            gpuLimit: [50, 110],
            days: [1, 365],
            density: [0, 500],
            microns: [1, 100],
            length: [0, 550],
            breadth: [0, 250],
            thick: [0, 120],
            cpuSize: [0, 200],
            cpuDepth: [0, 230],
            turn: [0, 270],
          }[key] ?? (/^[gca][xyz]$/.test(key) ? [-400, 400] : [0, 100])),
        ),
      );
  }
  check([0, 90, 180, 270].includes(d.turn) && Object.hasOwn(gpuTypes, d.type));
  for (const f of Object.values(s.fans)) {
    if (f.control === undefined) continue;
    const c = f.control;
    check(
      c &&
        typeof c.source === 'string' &&
        Object.hasOwn(sources, c.source) &&
        Array.isArray(c.points) &&
        c.points.length === 6,
    );
    c.points.forEach((p, i) =>
      check(
        Array.isArray(p) &&
          p.length === 2 &&
          range(p[0], 10, 110) &&
          range(p[1], 0, 100) &&
          (!i || p[0] > c.points[i - 1][0]),
      ),
    );
    for (const [k, upper] of Object.entries({
      min: 3000,
      stop: 80,
      start: 100,
      up: 30,
      down: 60,
      hyst: 15,
      avoid: 3000,
      band: 500,
    }))
      check(range(c[k], 0, upper));
    check(c.min <= f.rpm && (!f.rad || (!c.stop && c.min >= 200)));
    check(!c.band || c.avoid - c.band >= c.min || c.avoid + c.band <= f.rpm);
  }
  if (s.calibration !== undefined)
    check(
      Array.isArray(s.calibration) &&
        s.calibration.length === 2 &&
        s.calibration.every((x) => range(x, -0.5, 2)),
    );
  checkSkin(s.mesh,s.skin);
  if (s.mesh !== undefined)
    check(
      typeof s.mesh === 'string' &&
        s.mesh.length > 0 &&
        s.mesh.length <= 720000 &&
        s.mesh.length % 24 === 0 &&
        /^[A-Za-z0-9+/]+$/.test(s.mesh),
    );
}
export function layout(s) {
  const { depth: D, height: H, width: W } = db.case[s.case],
    d = { ...defaults, ...s.design };
  const table=panelTable(s),side=sideIntake(s),
    assembly=db.case[s.case].assembly,a3=assembly==='a3',l207=assembly==='l207'||assembly==='d207',
    cad=!!db.case[s.case].step&&!db.case[s.case].assembly,
    inv = s.case === 'inverted',
    open = s.case === 'open';
  const card = db.gpu[s.gpu],
    cool = db.cooler[s.cooler],
    power = db.psu[s.psu],
    mother = db.board[s.board],
    memory = db.ram[s.ram];
  const frontCard=assembly==='sup01',inf=assembly==='inf217';
  const node804=s.case==='v4_c2f1eu_k1dbsw';
  const estimatedCube=!db.case[s.case].step&&(node804||s.case==='v4_1mx6gih_es0j91');
  const mini=assembly==='mini2',visionM=assembly==='vm'||assembly==='vmd';
  const lower=cad&&s.boardLow?20.3:mini&&cool.type==='aio'&&cool.radiator_size===280&&!s.frontRad?20.32:0;
  const tray = frontCard?96:visionM?84:mini?83:sidePanel(s) && (power || db.case[s.case].origin) ? Math.min(92, Math.max(18, W - 202)) : 0;
  const rearChamber=!frontCard&&side&&!db.case[s.case].shroud&&(!table||!!tray);
  const floor =
      frontCard?110:l207?69:inf?127:assembly==='l217'?122:assembly==='v100'?122:rearChamber || open ? 10 : power ? (power.form === 'SFX' ? 68 : 90) : H < 380 ? 45 : Math.round(H * 0.173),
    y0 = floor + (H - floor) * (inv ? 0.68 : 0.34);
  const aio = db.cooler[s.cooler].type === 'aio',
    L = d.length || card.length || Math.min(frontCard?400:D - (side ? 151 : 74), s.gpu === 'rtx_5090' ? 346 : 305),
    B = d.breadth || card.breadth || Math.min(161, W - 30),
    T = d.thick || card.thick || 52;
  const width = d.cpuSize || cool.span || (aio ? 80 : Math.min(128, Math.round((H - floor) * 0.35))),
    depth = d.cpuDepth || cool.pumpSize?.[2] || cool.depth || (aio ? 70 : 135);
  const footprint=d.cpuSize?[width,width]:cool.pumpSize?.slice(0,2)??[cool.stackDepth?cool.stackDepth+(cool.tower==='flat'?0:25):width,width];
  if(d.turn%180)footprint.reverse();
  const cpu = {
    label: 'CPU',
    p: [
      Math.round(D * 0.315) + d.cx,
      Math.round(cad?300:inv ? floor + (y0 - floor) * 0.46 : y0 + (H - y0) * 0.49) + d.cy,
      tray + 25 + depth / 2 + d.cz,
    ],
    size: [...footprint, depth],
  };
  // Centre of the 78 × 78 mm cooler screw pattern in the LANCOOL 217 assembly.
  if(assembly==='l217'&&mother?.form==='ATX'){cpu.p[0]=171.1+d.cx;cpu.p[1]=320.9+d.cy;}
  if(visionM||mini)cpu.p[1]=(visionM?217:273-lower)+d.cy;
  if(cad)cpu.p[1]-=lower;
  const gpu = {
    label: 'GPU',
    p: [L / 2 + 9 + d.gx, Math.round(y0) + d.gy, (d.vertical ? W - 45 : tray + B / 2 + 19) + d.gz],
    size: [L, d.vertical ? B : T, d.vertical ? T : B],
  };
  if(frontCard){
    gpu.p=[D-29-T/2+d.gx,122+L/2+d.gy,W/2+d.gz];gpu.size=[T,L,B];
  }
  if(cad)gpu.p[1]-=lower;
  // Assume the second expansion slot for ATX: STEP cover 272 at Y=246.2 mm.
  if(assembly==='l217'&&mother?.form==='ATX'&&!d.vertical)gpu.p[1]=246.2+10.16-T/2+d.gy;
  if((visionM||mini)&&!d.vertical)gpu.p[1]=(visionM?127.5:151.1-lower)+10.16-T/2+d.gy;
  const fans = [];
  // JSON object order must not determine physical mounting positions.
  const mountingOrder = { high: 0, rear: 0, mid: 1, low: 2, front: 2, end: 3 };
  const rank = (key) => mountingOrder[key.split('_')[1]] ?? 0;
  const frontDepth=()=>Math.max(0,...Object.entries(s.fans).filter(([key])=>key.startsWith('front_')).map(([,f])=>{
    const thickness=db.fan[f.model].thick??24;
    return thickness+(f.rad?(cool.radDepth??30)+(d.pushPull?thickness:0):0);
  }));
  for (const [key, f] of Object.entries(s.fans)) {
    const panel = key.split('_')[0],
      size = db.fan[f.model].size,
      frameWidth = db.fan[f.model].frameWidth ?? size,
      thickness = db.fan[f.model].thick ?? 24,
      radDepth = cool.radDepth ?? 30,
      extra = f.rad ? radDepth + (d.pushPull ? thickness : 0) : 0;
    const keys = Object.keys(s.fans)
      .filter((k) => k.startsWith(panel))
      .sort((a, b) => rank(a) - rank(b));
    const index = keys.indexOf(key),
      offset = index - (keys.length - 1) * 0.5;
    let p, normal;
    if (panel === 'top') {
      p = [
        Math.round(
          ((f.rad && cool.origin) || db.case[s.case].custom
            ? D / 2
            : Math.max((keys.length * size) / 2 + 30, keys.length === 3 ? D * 0.46 : D * 0.36)) +
            offset * size,
        ),
        H - 3 - thickness / 2,
        (tray + W) / 2,
      ];
      normal = [0, -1, 0];
    } else if (panel === 'bottom') {
      p = [D * 0.5 + offset * (size + 4), floor + 1 + thickness / 2, (tray + W) / 2];
      normal = [0, 1, 0];
    } else if (panel === 'rear') {
      p = [
        5 + thickness / 2,
        Math.round(
          inv
            ? floor + (H - floor) * 0.26
            : H - Math.max(aio && !s.frontRad ? (d.pushPull ? 143 : 119) : 77, (H - floor) * 0.26),
        ),
        (tray + W) / 2,
      ];
      normal = [1, 0, 0];
    } else if (panel === 'aux') {
      const a = (d.angle * Math.PI) / 180;
      p = [D - 100 + d.ax, floor + 82 + d.ay, W / 2 + d.az];
      normal = [-Math.cos(a), Math.sin(a), 0];
    } else {
      const y = Math.round(
        (H + floor) / 2 - offset * (f.rad ? size : Math.min(size + 4, (H - floor - 6) / keys.length)),
      );
      const lateral=panel==='side';
      // A second intake next to front fans needs space for their frames and any front radiator.
      const setback=lateral&&!side?frontDepth():0;
      p = lateral
        ? [
            D - Math.max(77, size / 2 + 6) - setback,
            y,
            tray ? Math.max(thickness / 2, tray - thickness / 2) : 12 + thickness / 2,
          ]
        : [D - 2 - thickness / 2, y, W / 2];
      normal = lateral ? [0, 0, 1] : [-1, 0, 0];
    }
    const horizontal=a3&&panel==='side'||panel==='upper';
    // Wide, low envelopes: keep the two generic preview slots side by side
    // when a vertical pair would overlap. These are not published mounts.
    if(!table&&!assembly&&panel==='front'&&!f.rad&&keys.length===2&&
       H-floor<2*size+6&&W>=2*size+12){
      p[1]=(H+floor)/2;
      p[2]=W/2+offset*size;
    }
    if(visionM){
      if(panel==='bank'){
        p=[{bank_rear:85.8,bank_center:216,bank_front:336}[key],258,11.9+thickness/2];normal=[0,0,1];
      }
      if(panel==='side')p=[347,163-offset*120,60+thickness/2];
      if(panel==='rear')p=[1+thickness/2,202+(key==='rear'?120:0),207];
      if(panel==='bottom')p=[206.8+offset*120,29.9+thickness/2,192.4];
      if(panel==='top')p=[209.4+offset*120,377.2-thickness/2,75.9];
    }
    if(mini){
      if(panel==='rear')p=[3+thickness/2,247,202];
      if(panel==='side')p=[348.8,198-offset*120,60+thickness/2];
      if(panel==='top')p=[209+offset*size,382.5-thickness/2,187];
      if(panel==='bottom'){
        // Solid 39: the upper face lies at y cos(10°) + z sin(10°) ≈ 60.4 mm.
        const angle=Math.PI/18;normal=[0,Math.cos(angle),Math.sin(angle)];
        p=[210.5+offset*120,(60.4+thickness/2-196.1*normal[2])/normal[1],196.1];
      }
    }
    if(frontCard){
      // SUP01: two brackets behind the tray and external rear fan (solid 143).
      if(panel==='bank') {p=[224.95,311.6-offset*120,7.5+thickness/2];normal=[0,0,1];}
      if(panel==='side')p=[83.35,319.9-offset*size,7.5+thickness/2];
      if(panel==='rear')p=[-3-thickness/2,236.2,119.3];
    }
    if(inf){
      if(panel==='front')p=[443,252-offset*213.2,119];
      if(panel==='bottom')p=[200+offset*size,127.2+thickness/2,138];
      if(panel==='top')p=[216.4+offset*size,469.5-thickness/2,134.1];
      if(panel==='rear')p=[.8+thickness/2,354,157.7];
    }
    if(table){
      // Centred rows are a template; no CAD centres can be inferred from counts.
      if(panel==='top'||panel==='bottom')p[0]=D/2+offset*size;
      if(panel==='front'||panel==='side'){
        const span=f.rad?(cool.radLength??keys.length*size):keys.length*size;
        const lower=Math.max(0,Math.min(floor,H-span-6));
        p[1]=(H+lower)/2-offset*size;
      }
      if(panel==='rear'&&keys.length>1){
        // Clear the generic expansion-slot covers on the lower rear row.
        p[0]=8+thickness/2;
        p[1]=(H+floor)/2-offset*size;
      }
      // O11 Air Mini: the three roof frames extend over both vertical
      // carriers. Translate each estimated row as a unit, keeping its pitch.
      if(s.case==='v4_xvwf5q_1352sge'&&s.fans.top_mid&&!s.fans.top_mid.rad&&
         !f.rad&&(panel==='rear'||panel==='front')){
        const roof=panel==='rear'?s.fans.top_rear:s.fans.top_front;
        const ceiling=H-3-(db.fan[roof.model].thick??24);
        p[1]=Math.min(p[1],ceiling-(index+.5)*size);
      }
      // Approximate two parallel carriers in the cube cases. A radiator
      // always stays on one continuous rail, never across both columns.
      if(!f.rad&&estimatedCube){
        if(panel==='top'&&keys.length===4){
          p[0]=D/2+(index%2-.5)*size;
          p[2]=W*(index<2?.25:.75);
        }
        if(node804&&(panel==='front'||panel==='rear')){
          p[1]=panel==='front'?H/2+(.5-index%2)*size:H-35-size/2;
          p[2]=W*(index<keys.length/2?.25:.75);
        }
        if(!node804&&panel==='side')p[1]=H/2-offset*size;
      }
    }
    if(horizontal){p=[D/2+offset*size,H*.55,W-6-thickness/2];normal=[0,0,-1];}
    if(panel==='floor'){p=[D-36-keys.length*size/2+offset*size,3+thickness/2,W/2];normal=[0,1,0];}
    if(s.case==='apnx_v2'){
      if(panel==='upper'){p=[D/2+offset*size,H-65,4+thickness/2];normal=[0,0,1];}
      if(panel==='side')p=[D-size/2-5,H/2-offset*size,tray-thickness/2];
      if(panel==='rear')p=[4+thickness/2,H-145-offset*size,W-7-size/2];
    }
    if(assembly==='compact'&&panel==='rear')p=[6+thickness/2,325-offset*120-49,211];
    if(l207){
      const dx=assembly==='d207'?1.5:0;
      if(panel==='front')p=[428.6+dx,266.5-offset*141,111];
      if(panel==='bottom')p=[134.95+dx+offset*120,69.1+thickness/2,116.7];
    }
    if(assembly==='v100'){
      if(panel==='side')p=[362.8,261.3-offset*120,18+thickness/2];
      if(panel==='rear')p=[1.2+thickness/2,331.9,154.8];
      if(panel==='bottom')p=[141+offset*120,122.2+thickness/2,147];
    }
    if(assembly==='vision'||assembly==='xl11'){
      const xl=assembly==='xl11';
      if(panel==='side')p=[xl?397.8:373.2,(xl?281.4:242.9)-offset*size,(xl?47.5:61)-thickness/2];
      if(panel==='rear')p=[5+thickness/2,(xl?344:302)-offset*120,222];
      if(panel==='bottom')p=[(xl?253.5:237.9)+offset*size,(xl?45:44)+thickness/2,xl?199:209.6];
      if(panel==='top')p=[253.5+offset*size,517.7-thickness/2,202];
    }
    if(assembly==='l217'){
      if(panel==='front')p=[442,250-offset*size,119];
      if(panel==='bottom')p=[199.2+offset*size,122.7+thickness/2,142.3];
      if(panel==='top')p=[207.6+offset*size,463.7-thickness/2,149];
      if(panel==='rear')p=[1+thickness/2,350,157.8];
    }
    if(cad){
      // Midpoints of opposed slot axes in STEP solids 129, 131, 10 and 86.
      // The seating planes are approximate; the rails allow lateral adjustment.
      if(panel==='top')p=[229.625+offset*size,465.87-thickness/2,186.998];
      if(panel==='bottom')p=[229.783+offset*size,35.6+thickness/2,186.998];
      if(panel==='side')p=[369.926,233.966-offset*size,43.1+thickness/2];
      if(panel==='rear')p=[4+thickness/2,325.5,214.24];
    }
    if(s.mounts?.[key])p=p.map((x,i)=>x+s.mounts[key][i]);
    const inner = f.rad && !d.pushPull && s.pull != null && s.pull === s.frontRad;
    const fanCenter = p.map((v, i) => v + (inner ? normal[i] * radDepth : 0));
    const radCenter = p.map((v, i) => v + (normal[i] * (radDepth + (inner ? -thickness : thickness))) / 2);
    const pairCenter = f.rad && d.pushPull ? p.map((v, i) => v + normal[i] * (radDepth + thickness)) : null;
    fans.push(mount(s,{
      key,
      p,
      fanCenter,
      radCenter,
      pairCenter,
      normal,
      panel,
      horizontal,
      exterior:frontCard&&panel==='rear',
      diameter: size,
      frameWidth,
      label: key,
      thickness,
      radDepth,
      extra,
    }));
  }
  // LANCOOL 217: use the central shroud and removable cover (solids 303, 357).
  // Only the narrow outer lip continues to x=430.95; it is in the CAD mask.
  // Parametric front carriers stop the PSU cover before the fan stack,
  // matching the clearance used by caseBody().
  const coverEnd=table&&fans.some(a=>a.panel==='front')?D-Math.max(30,frontDepth()+6):D;
  const shroudLength=fans.some(a=>a.panel==='floor')?power?.length??190:s.case==='psu'?170:inf?410:assembly==='l217'?410.9:assembly==='v100'?285:coverEnd;
  const psu = {
    label: 'PSU',
    p: [shroudLength/2, floor / 2, W / 2],
    size: [shroudLength, floor, W],
  };
  const collisions = [], collisionDetails = [];
  const collide=(label,actual,allowed=1)=>{
    collisions.push(label);
    collisionDetails.push({label,actual,allowed});
  };
  const occupied = fans
    .filter((a) => s.fans[a.key].dir)
    .map((a) => ({
      ...a,
      p: a.p.map((x, i) => x + a.extra * 0.5 * a.normal[i]),
    }));
  const [bw, bh] = mother ? boardSizes[mother.form] : [278, H - floor - 30];
  // Top row of the ATX standoffs + 10.16 mm to the PCB edge. Mounting depth remains approximate.
  const boardTop=visionM?299.5:mini?375.7-lower:({sup01:490.9,inf217:437.7,l207:404,d207:404,a3:274,vision:404.9})[assembly]??(cad?396:H-15);
  const board = { label: 'Anakart', size: [bw, bh, 9], p: [9 + bw / 2, (mother?boardTop:cad?396:H-15) - bh / 2-(cad?lower:0), tray + 13] };
  const ram = Array.from({ length: memory?.count ?? 4 }, (_, i) => ({
    label: 'RAM',
    size: [9, 112, memory?.height ?? 45],
    p: [cpu.p[0] - d.cx + 70 + i * 12, cpu.p[1] - d.cy, tray + 25 + (memory?.height ?? 45) / 2],
  }));
  const vrm = { label: 'VRM', p: [48, cpu.p[1] - d.cy, tray + 43], size: [50, 131, 54] };
  const sw = power?.form === 'SFX' ? 125 : 150,
    sh = power?.form === 'SFX' ? 63.5 : 86;
  const supply = power
    ? {
        label: 'Güç kaynağı',
        size: a3?[sh,power.length,sw]:l207?[sw,sh,power.length]:[power.length, rearChamber ? sw : sh, rearChamber ? sh : sw],
        p: a3?[D-sh/2-12,H-power.length/2-35,W/2]:l207?[D-sw/2-15,sh/2+8,W/2]:[power.length / 2, visionM?110.2:rearChamber ? H / 2 : floor / 2, rearChamber ? sh / 2 : W / 2],
      }
    : null;
  const tanks = [];
  if (aio && cool.radLength > cool.radiator_size) {
    const axis = s.apnxPanel==='rear'?1:s.apnxPanel==='bottom'?0:s.frontRad&&!a3 ? 1 : 0;
    const cap = (cool.radLength - cool.radiator_size) / 2;
    const row = fans.filter((a) => s.fans[a.key].rad).sort((a, b) => a.p[axis] - b.p[axis]);
    for (const sign of [-1, 1]) {
      const a = row.at(sign === 1 ? -1 : 0);
      if (!a) continue;
      tanks.push({
        label: 'Radyatör haznesi',
        p: a.radCenter.map((v, j) => (j === axis ? v + (sign * (a.diameter + cap)) / 2 : v)),
        size: a.normal.map((n, j) => (n ? a.radDepth : j === axis ? cap : cool.radWidth)),
      });
    }
  }
  const gpuMount=d.gpuMount?gpuAssembly(s,{gpu,D,H,W,floor,tray,board,ram,vrm,psu,supply,cpu,occupied,tanks},d,[L,T,B]):null;
  if(gpuMount)Object.assign(gpu,gpuMount.body);
  // The assembly already checked the oriented card and each bracket member.
  const parts = [cpu, ...occupied, ...tanks, psu];
  if(!gpuMount)parts.unshift(gpu);
  else for(const f of gpuMount.diagnostics)if(f.status==='FAIL')collide(f.description,f.actual,f.allowed);
  const overlapDepth=(a,b)=>Math.min(...a.p.map((v,j)=>(a.size[j]+b.size[j])/2-Math.abs(v-b.p[j])));
  if (supply && (rearChamber||l207)) {
    if (!a3&&rearChamber&&sh > tray + 5) collide('Güç kaynağı · arka bölme genişliği',sh,tray+5);
    for (const b of parts.slice(0,-1)) {
      const depth=overlapDepth(supply,b);
      if(depth>1)collide('Güç kaynağı / ' + b.label,depth);
    }
  }
  for (const [i, a] of parts.entries()) {
    const outside=Math.max(...a.p.map((v,j)=>a.exterior&&j===0?0:Math.max(a.size[j]/2-v,v+a.size[j]/2-[D,H,W][j])));
    if(outside>.1)collide(a.label+' · kasa sınırı',outside,.1);
    else if(a.exterior&&Math.abs(a.p[0]+a.thickness/2+3)>1)collide(a.label+' · kasa sınırı',Math.abs(a.p[0]+a.thickness/2+3));
    for (const b of parts.slice(i + 1)) {
      const depth=penetration(a,b);
      if(depth>1)collide(`${a.label} / ${b.label}`,depth);
    }
  }
  if (mother && (bw + 9 > D || bh > boardTop - floor)) collide('Anakart · montaj alanı',Math.max(bw+9-D,bh-boardTop+floor),0);
  const ramDepth=a=>Math.max(...ram.map(b=>overlapDepth(a,b)));
  if (memory || mother)
    for (const a of [...occupied.filter((a) => s.fans[a.key].rad), ...tanks]) {
      const depth=ramDepth(a),vrmDepth=overlapDepth(a,vrm);
      if(depth>1)collide(a.label+' / RAM',depth);
      if(vrmDepth>1)collide(a.label+' / VRM',vrmDepth);
    }
  if (memory && ramDepth(cpu)>1 && memory.height > (cool.ramGap ?? 40))
    collide('CPU / RAM',memory.height,cool.ramGap??40);
  return { D, H, W, cpu, gpu, gpuMount, frontCard, estimatedCube, fans, occupied, tanks, floor, psu, collisions, collisionDetails, board, ram, vrm, supply, tray };
}

export function filterRate(d,panel) {
  const value=d[panel]??d[({bank:'side',floor:'bottom',upper:'side'})[panel]];
  if(!Number.isFinite(value)||value<0||value>100)throw Error('Geçersiz filtre oranı: '+panel);
  return value/100;
}
export function panelLoss(s, key) {
  const d = s.design ?? defaults,
    panel = key.split('_')[0];
  if (panel === 'aux') return 0;
  return (
    (key === 'rear'||panel==='bottom'&&s.apnxPanel==='bottom' ? 0 : s.filter + d.dirty) +
    (d.carpet && (panel==='floor'||panel==='bottom'&&!lowerMounts(s)?.shroud120&&!lowerMounts(s)?.shroud140) ? 80 : 0) +
    (panel === 'front' && closed(s) ? 100 : 0) +
    (key === 'rear' ? Math.max(0, 60 - d.wall) : 0)
  );
}
export function temperature(c, r) {
  return c.source === 'max' ? Math.max(r.cpuT, r.gpuT) : (r[c.source] ?? r.exhaust);
}
export function duty(f, t) {
  const c = f.control;
  if (c.stop && t <= c.stop) return 0;
  const points = c.points,
    j = points.findIndex((p) => p[0] >= t);
  let pct = points[j < 0 ? 5 : j][1];
  if (j > 0) {
    const [x, y] = points[j - 1];
    pct = y + ((pct - y) * (t - x)) / (points[j][0] - x);
  }
  let rpm = Math.max(c.min, Math.round((pct * f.rpm) / 100));
  if (c.band && Math.abs(rpm - c.avoid) < c.band) {
    const lo = c.avoid - c.band,
      hi = c.avoid + c.band;
    rpm = lo >= c.min && (rpm < c.avoid || hi > f.rpm) ? lo : Math.min(f.rpm, hi);
  }
  return rpm;
}
export function steps(f, temps) {
  let last = temps[0],
    rpm = duty(f, last),
    wait = 0,
    sign = 0;
  return temps.map((t) => {
    const target = duty(f, t),
      dir = Math.sign(target - rpm);
    if (dir !== sign || Math.abs(t - last) < f.control.hyst) wait = 0;
    sign = dir;
    if (dir && Math.abs(t - last) >= f.control.hyst && ++wait >= (dir > 0 ? f.control.up : f.control.down)) {
      // The startup pulse lasts one sample, even at a constant temperature.
      const starting = !rpm && target;
      rpm = target;
      last = t;
      wait = 0;
      if (starting) return Math.max(target, Math.round((f.rpm * f.control.start) / 100));
    } else if (!dir) last = t;
    return rpm;
  });
}
