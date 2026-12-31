/** GPU mount interface · mm in layout coordinates; angles in degrees, rotationX in radians.
 * s.design.gpuMount = {kit,angle,height,depth}; positive depth moves toward tray;
 * experimental: angle [-30,30], height [-60,80], depth [-20,100].
 * vg4v4: angle 0 (forward/backward degrees undocumented), height 0/10.16/20.32, depth 0.
 * vg44v2: all 0. cmv3: angle/height 0, depth 0..30 (manufacturer Z travel).
 * Remove gpuMount + set design.vertical=false for horizontal, true for old vertical.
 * exports gpuKits[kit]: {name,source,angles,heights,depthRange:[min,max],riserMm,gen,...}
 * (experimental angles/heights null); mountAllowed(s,kit) boolean for UI.
 * layout(s).gpuMount for explicit kits only, else null. g.gpu.p = world centre;
 * g.gpu.size = world AABB; gpuMount.size = unrotated [length,thick,breadth].
 * gpuMount = {kit,angle,height,depth,size,p,rotationX,anchor,normal,fanCenters,
 *   fans:[{p,radius,min,typical,closest}],support:[{p,size}],riser:[[x,y,z],...],
 *   power:[[x,y,z],...],measurements:{min,typical,freeRatio,bottomRatio,riserMm,
 *   riserLimit,glassZ},diagnostics:[{code,level,description,actual,allowed,unit,
 *   blocksCfd}],blocked,blocksCfd}. All points world [x,y,z]; open glass gaps null.
 * blocked = mechanical failure; blocksCfd = unsupported export/solver. See docs/hardware/mounts.md.
 */
import db from './catalog.json' with {type:'json'};
import {spec} from './engineering.js';
import {dot,penetration} from './mount.js';
import {routeContacts,wireContacts} from './cad.js';

// A slot count is not a measured cooler width or a drawing of an I/O shield.
// Pilot compatibility is deliberately narrower than the manufacturers' lists.
const o11='v4_hulctk_cbihy';
const common={angles:[0],heights:[0],depthRange:[0,0],rearSlots:null,ioSlots:null,cardSlots:null,
  coolerMm:null,forwardMm:null,gen:null,riserMm:null,dimensions:null,source:null,anchorMm:null,hingeMm:null};
export const gpuKits={
  vg4v4:{...common,name:'LIAN LI VG4v4 · VG4-5-V4X/W',dimensions:[168.63,147.5,234.86],
    approvedCases:[o11],positions:['forward','neutral','backward'],armExcludes:[3,4,5,6,7,8],
    heights:[0,10.16,20.32],rearSlots:6,angledSlots:7,cardSlots:4,forwardMm:31,gen:5,riserMm:200,
    source:'https://lian-li.com/product/multi-direction-vertical-gpu-bracket/',
    manual:'https://drive.google.com/file/d/1ewi0zoCZDf66IKfe-6MYIrtWxhY7zG6K/view?usp=sharing'},
  vg44v2:{...common,name:'LIAN LI VG4-4-V2X/W',approvedCases:[o11],dimensions:[188,120,162],cardSlots:4,gen:4,riserMm:200,
    source:'https://lian-li.com/product/vg4-4/'},
  cmv3:{...common,name:'Cooler Master V3 · MCA-U000R-KFVK03',dimensions:[249,148.1,141.8],
    approvedCases:[],extended:[305,178.1,141.8],xTravel:65,depthRange:[0,30],minRearSlots:4,cardSlots:3,gen:4,riserMm:165,
    source:'https://sfcc.coolermaster.com/en-global/products/vertical-gpu-holder-kit-v3.html',
    manual:'https://coolermaster.egnyte.com/dl/Pqa5rgIvnJ'},
  experimental:{...common,name:'Deneysel ayarlı braket',angles:null,heights:null,depthRange:[-20,100]},
};
// Manufacturer card rating and installation reserves; neither specifies I/O
// plate width or the minimum bend radius. Sources in docs/hardware/mounts.md.
export const mountCards={
  showcase_5090_fe:{slots:2,space:61,power:36},
  showcase_5080_fe:{slots:2,space:61,power:36},
  showcase_astral_oc:{slots:3.8},
};
export function mountAllowed(s,kit){
  return typeof kit==='string'&&Object.hasOwn(gpuKits,kit)&&
    (kit==='experimental'?db.case[s.case]?.assembly!=='sup01':s.case===o11);
}
export function validGpuMount(s,m){
  if(!m||Object.getPrototypeOf(m)!==Object.prototype||Object.keys(m).length!==4||
    !['kit','angle','depth','height'].every(k=>Object.hasOwn(m,k))||!mountAllowed(s,m.kit))return false;
  const {angles,heights,depthRange:[lo,hi]}=gpuKits[m.kit];
  return [m.angle,m.height,m.depth].every(Number.isFinite)&&m.depth>=lo&&m.depth<=hi&&
    (angles?angles.includes(m.angle):Math.abs(m.angle)<=30)&&
    (heights?heights.includes(m.height):m.height>=-60&&m.height<=80);
}

const xyz=[[1,0,0],[0,1,0],[0,0,1]];
const shift=(p,n,d)=>p.map((v,i)=>v+d*n[i]);
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const distance=(a,b)=>Math.hypot(...diff(a,b));
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
function box(label,p,dimensions,axes=xyz){
  const size=xyz.map((_,i)=>axes.reduce((sum,n,j)=>sum+Math.abs(n[i])*dimensions[j],0));
  return {label,p,size,axes,dimensions};
}

// Ray/OBB slab intersection. Tangencies alone do not obstruct the projected area.
function hit(p,dir,part,reach=Infinity){
  const delta=diff(part.p,p),axes=part.axes??xyz;
  let start=0,end=reach;
  for(let k=0;k<3;k++){
    const r=(part.dimensions??part.size)[k]/2,a=dot(delta,axes[k]),b=dot(dir,axes[k]);
    if(Math.abs(b)<1e-9){if(Math.abs(a)>=r)return false;continue;}
    start=Math.max(start,a/b-r/Math.abs(b));end=Math.min(end,a/b+r/Math.abs(b));
    if(end<=start)return false;
  }
  return true;
}
// Midpoints of equal-area sectors plus exact perimeter extrema for the glass.
function disc(p,u,v,r,fn){
  let n=0;
  for(let i=0;i<4;i++)for(let j=0;j<16;j++){
    const a=(j+.5*(i%2))*Math.PI/8,t=r*Math.sqrt((i+.5)/4);
    if(fn(shift(shift(p,u,t*Math.cos(a)),v,t*Math.sin(a))))n++;
  }
  return n/64;
}
function obstruction(s,g,parts,panel){
  const inlets=g.occupied.filter(a=>a.panel===panel&&s.fans[a.key].dir===1);
  if(!inlets.length)return null;
  return mean(inlets.map(a=>disc(shift(a.p,a.normal,(a.thickness+a.extra)/2),a.axes[0],a.axes[1],
    a.diameter/2,p=>parts.some(b=>hit(p,a.normal,b)))));
}

// Match card-body.js' local estimates. A rotor centre and the external mouth of
// its duct have different Y coordinates. Exhaust rotors do not sample the glass.
function cardFeatures(s,d,size,point,axes,glassZ,solids){
  const [L,T,B]=size,card=db.gpu[s.gpu],name=card.name,pass=d.type==='pass';
  const fe=pass&&/founders edition/i.test(name),both=pass&&/RTX (50|3060 Ti|3070(?! Ti))/i.test(card.chip||name);
  const pny=d.type==='dual'&&/\bPNY\b/i.test(name)&&/verto/i.test(name),blower=d.type==='blower';
  const astral=d.type==='triple'&&/rog astral/i.test(name)&&!/(?:\bLC\b|liquid)/i.test(name);
  const count=({dual:2,pass:2,triple:3,quad:4})[d.type]??1;
  const margin=Math.min(5,.025*L),w=L-2*margin,b=B*.955,mid=B-b/2,step=w/count;
  const radius=blower?Math.min(.32*b,.205*w):Math.min(step*(pny?.387:fe?.425:.452),b*.453,fe?64:56);
  const normal=axes[1].map(v=>-v),fans=[],outlets=[],fanCenters=[];
  const short=fe&&/RTX 50/i.test(card.chip||name);
  const ioH=Math.min(T*.93,58),ioW=Math.min(117,b*.965),plate=Math.min(T*.062,2.8);
  const backplate=box('GPU · arka plaka',point(L/2,T/2-.65-plate/2,mid),[w,plate,b],axes);
  const fins=[0,1].map(j=>{
    const top=j?((pass&&!both)||astral?.20:.318):.211,base=pass&&!both&&j?-.38:-.208;
    return box('GPU · kanat',point(margin+w*(j?.755:.245),T*(top+base)/2,mid),[.468*w,T*(top-base),b*.923],axes);
  });
  const ports=Array.from({length:4},(_,i)=>box('I/O',point(.4,-ioH*.312,mid+ioW*(i-1.5)*.217),[.6,ioH*.195,ioW*.171],axes));
  for(let i=0;i<count;i++){
    const x=margin+(blower?.757*w:step*(i+.5+(pny?(i?-.024:.024):0)));
    const back=pass&&!both&&i===1,rotorY=T/2-.7-.135*T;
    const center=point(x,back?rotorY:-rotorY,mid);
    fanCenters.push(center);
    if(astral&&i===2)fanCenters.push(point(x,rotorY,mid));
    if(short||back||astral&&i===2)outlets.push({p:point(x,T/2,mid),normal:axes[1],radius:short?.87*radius:radius});
    const p=point(x,-T/2,mid),closest=shift(p,axes[2],Math.sign(axes[2][2])*radius);
    const min=glassZ===null?null:glassZ-closest[2],typical=glassZ===null?null:glassZ-p[2];
    const visible=new Set();
    const overlap=disc(p,axes[0],axes[2],radius,q=>{
      const obstacle=solids.find(b=>hit(q,normal,b,radius));
      if(obstacle)visible.add(obstacle.label);
      return !!obstacle;
    });
    // Annular side area / disk area, integrated around the tilted rim. This is
    // an available area proxy, not a fan curve or a pressure drop coefficient.
    const curtain=glassZ===null?1:mean(Array.from({length:32},(_,j)=>
      Math.max(0,2*(typical/radius-axes[2][2]*Math.cos(j*Math.PI/16)))));
    fans.push({p,center,normal,radius,min,typical,closest,overlap,obstacles:[...visible],
      freeRatio:Math.min(1,curtain,1-overlap),rotor:!back});
  }
  if(blower)outlets.push({p:point(0,0,mid),normal:[-1,0,0]});
  if(!blower&&!pass)outlets.push({p:point(L/2,0,B),normal:axes[2]});
  if(pass&&both&&!short)outlets.push({p:point(margin+.85*w,T/2,mid),normal:axes[1]});
  const strix=/rog strix/i.test(name)&&/RTX 40/i.test(card.chip||name)&&d.type==='triple';
  const port=L*(pny?.554:strix?.604:short?.53:.635);
  return {fans,fanCenters,outlets,normal,port,backplate,fins,ports};
}

export function gpuAssembly(s,g,d,size){
  const m=d.gpuMount;
  if(!validGpuMount(s,m))throw Error('GPU braketi, kasa veya ayar aralığı geçersiz.');
  const kit=gpuKits[m.kit],[L,T,B]=size,{W,H,D,tray}=g;
  const card=mountCards[s.gpu],slots=card?.slots??db.gpu[s.gpu].slots??null;
  const glassZ=d.glass||s.case==='open'?null:W-spec(s,'case').glassMM;
  const rotationX=(m.angle-90)*Math.PI/180;
  const c=m.angle?Math.cos(rotationX):0,t=Math.sin(rotationX);
  const axes=[xyz[0],[0,c,t],[0,-t,c]];
  // Studio fixture: independent estimates of the PCIe edge and board slot.
  // Capacity and bracket envelope dimensions never define screw coordinates.
  const slotY=g.gpu.p[1]-d.gy;
  const anchor=[9+(kit.forwardMm??10)+d.gx,slotY-67+m.height+d.gy,
    W-(m.kit==='experimental'?57:77)-m.depth+d.gz];
  const point=(x,y,z)=>shift(shift(shift(anchor,axes[0],x),axes[1],y-.371*T),axes[2],z);
  const p=point(L/2,0,B/2),body=box('GPU',p,size,axes);
  const [x,y,z]=anchor,span=Math.min(L*.72,220);
  const support=[box('PCIe',[x+span/2,y-5,z],[span,10,14]),
    box('GPU · ray',[(x+span)/2,y-13,z+10],[Math.abs(x+span),6,38]),
    box('GPU · kol',[x+span-5,y-13,(z+tray+20)/2],[10,6,Math.abs(z-tray-20)]),
    box('GPU · arka',[3,y+39,z-8],[6,110,8])];
  const obstacles=[...g.occupied,...g.tanks,g.cpu,g.psu,g.supply,s.board&&g.board,s.board&&g.vrm,
    ...(s.ram?g.ram:[])].filter(Boolean);
  const screws=support.filter(a=>a.size[0]>32).flatMap(a=>[-1,1].map(sign=>
    box('GPU · vida',shift(shift(a.p,xyz[0],sign*(a.size[0]/2-8)),xyz[2],a.size[2]/2),[6.2,6.2,2])));
  const {fans,fanCenters,outlets,normal,port,backplate,fins,ports}=cardFeatures(s,d,size,point,axes,glassZ,[...obstacles,...support]);
  const edgeX=Math.min(5,L*.025)+L*.2+Math.min(L*.4,83)/2;
  const socket=point(edgeX,.371*T,0),start=[edgeX+9,slotY,tray+22];
  const riser=[start,shift(start,xyz[2],14),[socket[0],y+8,z-30],[socket[0],y-5,z-18],
    shift(socket,axes[2],-7),socket];
  const riserMm=riser.slice(1).reduce((n,b,i)=>n+distance(b,riser[i]),0);
  // Preserve the 62.4 mm width without tripling thickness in CAD or low detail.
  const ribbonRadius=1.3;
  const ribbon=Array.from({length:24},(_,i)=>riser.map(q=>shift(q,xyz[0],(i-11.5)*2*ribbonRadius)));
  const plug=point(port,.219*T,B),reserve=card?.power??25;
  // Allow two nominal loom widths of lateral travel before turning toward the tray.
  // This routing estimate is independent of the card's straight connector reserve.
  const power=db.gpu[s.gpu].connector==='none'?[]:[plug,shift(plug,axes[2],reserve),
    point(port+32,.219*T+12,B+reserve+10),[Math.min(D-10,g.board.size[0]+25),y+B+reserve,tray+22]];
  const wireRadius=1.32,leads=Array.from({length:power.length?6:0},(_,i)=>power.map(q=>shift(q,xyz[0],(i-2.5)*2.7)));
  const parts=[body,...support,...screws];
  const installation=card?.space&&T<card.space?box('GPU · montaj alanı',point(L/2,(T-card.space)/2,B/2),[L,card.space,B],axes):null;
  const blockedPorts=ports.filter(a=>[...support,...obstacles].some(b=>hit(a.p,[-1,0,0],b,a.p[0]))).length;
  const measurements={glassZ,min:glassZ===null?null:Math.min(...fans.map(f=>f.min)),
    typical:glassZ===null?null:mean(fans.map(f=>f.typical)),freeRatio:mean(fans.map(f=>f.freeRatio)),
    bottomRatio:obstruction(s,g,parts,'bottom'),sideRatio:obstruction(s,g,parts,'side'),
    riserMm,riserLimit:kit.riserMm,riserDirect:distance(start,socket),
    riserSlack:kit.riserMm===null?null:kit.riserMm-riserMm,powerReserve:card?.power??null,
    installationMm:card?.space??null,blockedPorts,cardSlots:slots,rearSlots:kit.rearSlots,caseSlots:s.case===o11?7:null};
  const diagnostics=[];
  const add=(code,description,actual=null,allowed=null,status='FAIL',unit='mm')=>diagnostics.push({
    code:'GPU_'+code,description,actual,allowed,unit,level:status==='FAIL'?'ERROR':'WARNING',status,blocksCfd:true});
  if(m.kit!=='experimental')for(const key of ['gx','gy','gz']){
    if(d[key]!==0)add('OFFSET',`${key} · serbest kaydırma deneysel brakete özgüdür.`,d[key],0);
  }
  for(const label of routeContacts(s,{...g,gpu:body,gpuMount:{power}},body)){
    add(label==='Hortum'?'HOSE':'CABLE',`GPU / ${label} · güzergâh kart gövdesinden geçiyor.`,1,0,'FAIL','temas');
  }
  for(const a of parts){
    const outside=Math.max(...a.p.map((v,j)=>Math.max(a.size[j]/2-v,v+a.size[j]/2-[D,H,glassZ??Infinity][j])));
    if(outside>1e-6)add('BOUNDARY',`${a.label} · kasa sınırı ${outside.toFixed(1)} mm aşıldı.`,outside,0);
    for(const b of obstacles){
      const depth=penetration(a,b);
      if(depth>1e-6)add('COLLISION',`${a.label} / ${b.label} · ${depth.toFixed(1)} mm çakışma.`,depth,0);
    }
  }
  if(kit.cardSlots&&slots>kit.cardSlots)add('CARD_SLOTS','GPU, kitin kart yuvası sınırını aşıyor.',slots,kit.cardSlots,'FAIL','slot');
  if(kit.approvedCases&&!kit.approvedCases.includes(s.case))add('CASE','Kasa ve braket eşleşmesi üretici tarafından doğrulanmadı.',null,null,'UNKNOWN',null);
  if(blockedPorts)add('PORT_ACCESS','Tahmini I/O bağlantı hattı kapalı.',blockedPorts,0,'UNKNOWN','port');
  if(installation){
    const room=glassZ===null?Infinity:glassZ-installation.p[2]-installation.size[2]/2;
    if(room<0||obstacles.some(b=>penetration(installation,b)>0))
      add('RESERVE','GPU üreticisinin önerdiği montaj alanını kontrol edin.',room<0?-room:null,0,'UNKNOWN');
  }
  const maxLength=db.case[s.case].maxGPU;
  if(maxLength&&x+L-9>maxLength)add('LENGTH','GPU ve öne kayma kasa sınırını aşıyor.',x+L-9,maxLength);
  if(kit.riserMm!==null&&riserMm>kit.riserMm)add('RISER_SHORT','Önerilen güzergâh riser uzunluğunu aşıyor.',riserMm,kit.riserMm);
  // The riser terminates inside the PCIe socket; the rail, arm and rear plate must clear it.
  for(const [label,paths,radius] of [['Riser',ribbon,ribbonRadius],['GPU · güç',leads,wireRadius]]){
    const partsToCheck=paths===ribbon?[...obstacles,...support.slice(1)]:obstacles;
    const {hits,outsideMm}=wireContacts(paths,radius,partsToCheck,[D,H,glassZ??Infinity]);
    for(const b of hits)
      add('CABLE',`${label} / ${b.label} · güzergâh katı hacimden geçiyor.`,1,0,'FAIL','temas');
    if(outsideMm>1e-6)add('CABLE_BOUNDARY',`${label} · kasa sınırı dışında.`,outsideMm,0);
  }
  if(measurements.freeRatio<1)add('INTAKE','GPU · hava girişi kısıtlı (geometrik tahmin).',measurements.freeRatio,1,'UNKNOWN','oran');
  if(m.kit==='vg4v4'&&m.height===20.32)add('PORT','VG4v4 · üst konumda I/O erişimini kontrol edin (kılavuz s. 13).',m.height,null,'UNKNOWN');
  add('DIMENSIONS','Ankraj, I/O, kart taşması ve kablo bükümü doğrulanmadı. Yerleşim tahminidir.',null,null,'UNKNOWN');
  add('SOLVER','Braket, riser ve GPU girişlerini birlikte çözen CFD modeli yok.',null,null,'UNKNOWN',null);
  return {...m,size,p,axes,rotationX,anchor,body,normal,fans,fanCenters,outlets,support,riser,power,ribbon,ribbonRadius,leads,wireRadius,
    screws,backplate,fins,ports,installation,hingeAxis:axes[0],
    riserDirections:[xyz[2],axes[2]],measurements,diagnostics,blocked:diagnostics.some(f=>f.status==='FAIL'),blocksCfd:true};
}
