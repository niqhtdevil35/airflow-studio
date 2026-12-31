import curves from './Database/curves6.json' with {type:'json'};
export {curves};
// Endpoints at full speed; the pressure between the endpoints is a model.
export const pumps=[
  {name:'EK-Loop D5 G3 PWM',head:3.9*9.80665,free:1500/60,watts:23,url:'https://www.ekwb.com/shop/ek-loop-d5-g3-pwm-motor'},
  {name:'EK-Loop DDC 4.2 PWM',head:5.2*9.80665,free:1000/60,watts:20,url:'https://www.ekwb.com/shop/ek-loop-ddc-4-2-pwm-motor'},
];
export const controls={
  ambient:{humidity:['Bağıl nem · %',50,0,100],clearance:['Üst boşluk · mm',300,5,1500],wind:['Taze hava · m/s',0,0,6],cabinet:['Kapalı mobilya',0,0,1,1],efficiency:['PSU verimi · %',90,65,98],boardW:['Anakart + RAM · W',25,0,150],pressure:['Temas basıncı · kPa',250,30,800]},
  aging:{hours:['Saat / gün',8,0,24],months:['Kullanım · ay',6,1,60,1],dust:['Havadaki toz · µg/m³',30,0,1000],capacity:['Filtre yükü sınırı · g',10,.5,200],distance:['Dinleyici · m',1,.25,10],resonance:['Panel rezonansı · Hz',115,10,1500],damping:['Sönüm oranı',.08,.01,.9]},
  loop:{head:['Pompa kapalı basma · kPa',37,1,100],free:['Serbest debi · L/dk',20,1,40],speed:['Pompa hızı · %',80,0,100],bore:['İç çap · mm',10,4,18],length:['Boru toplamı · m',1.8,.25,10],elbows:['90° dirsek',6,0,32,1],cpuK:['CPU kPa @ 1 L/dk',2,.1,30],gpuK:['GPU kPa @ 1 L/dk',1.4,.1,30],parallel:['Paralel bloklar',0,0,1,1],rad1:['Radyatör 1 · mm',360,120,560],rad2:['Radyatör 2 · mm (0 kapalı)',240,0,560],clog:['Tıkanma · %',0,0,95],glycol:['Glikol · %',0,0,50],tank:['Rezervuar · ml',200,0,2000]},
  routing:{wires:['Güç kablolarını modelle',0,0,1,1],diameter:['Demet çapı · mm',12,4,26],bend:['GPU çıkışı · mm',20,5,80],viaX:['GPU ara nokta X · %',84,5,95],viaY:['GPU ara nokta Y · %',19,5,95],viaZ:['GPU ara nokta Z · %',84,5,95],hoseY:['AIO eğrisi Y · mm',0,-100,100],hoseZ:['AIO eğrisi Z · mm',0,-100,100]},
  render:{studio:['Stüdyo ışığı ve gölge',0,0,1,1],spread:['Patlatılmış görünüm · mm',0,0,140],cut:['Kesit derinliği · %',100,5,100]},
  fans:{source:['P–Q kaynağı',1,0,2,1]},
};
const fields=Object.assign({},...Object.values(controls));
export const settings=Object.freeze(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[1]])));
export function checkTwin(t,check){
  if(t===undefined)return;
  check(t&&typeof t==='object'&&!Array.isArray(t));
  for(const [k,x] of Object.entries(t)){
    check(Object.hasOwn(fields,k));const [,,lo,hi,int]=fields[k];
    check(Number.isFinite(x)&&x>=lo&&x<=hi&&(!int||Number.isInteger(x)));
  }
  check(Object.keys(t).length===Object.keys(fields).length);
}
export function dataFor(model){
  if(model.custom)return;
  const key=model.name.toLowerCase().replace(/^arctic /,'').replaceAll(' ','-');
  const data=Object.hasOwn(curves,key)&&curves[key];
  if(data?.rpm===model.max_rpm&&/^arctic /i.test(model.name))return data;
}
// Evaluate measured pressure at a fixed shaft speed by applying affinity laws
// to each measured point, then interpolating between the transformed points.
export function fanData(model,rpm,source){
  const data=dataFor(model);if(!source||!data||!rpm)return;
  const lab=source===2&&data===curves['p12-max'];
  const index=lab?curves.bench.points.reduce((best,row,i,all)=>{
    const delta=r=>Math.abs((r[0][2]+r.at(-1)[2])/2-rpm);
    return delta(row)<delta(all[best])?i:best;
  },0):0;
  const rows=lab?curves.bench.points[index]:data.points;
  const points=[];
  for(const [q,p,n=data.rpm,,power] of rows){
    const ratio=model.max_rpm/n,x=q*ratio,y=p*9.80665*ratio**2;
    const last=points.at(-1);
    if(last&&last[0]===x){last[1]=(last[1]+y)/2;continue;}
    points.push([x,y,power==null?null:power*(rpm/n)**3]);
  }
  // Preserve original endpoints in curves6. Close small nonzero tails by linear continuation.
  const a=points.at(-2),b=points.at(-1);
  if(b[1]!==0){const end=[b[0]+b[1]*(b[0]-a[0])/(a[1]-b[1]),0,b[2]];
    if(b[1]<0)points.pop();points.push(end);}
  return {points,lab,setting:lab?(index+1)*10:null,source:lab?curves.bench.source:data.source,data};
}

export function measuredNoise(rpm){
  const rows=curves.bench.noise;
  if(rpm<rows[0][1]||rpm>rows.at(-1)[1])return null;
  const index=Math.max(1,rows.findIndex(([,n])=>n>=rpm));
  const [,a,p]=rows[index-1],[,b,q]=rows[index];
  return p+(q-p)*(rpm-a)/(b-a);
}

// Compare two sources at the measured shaft speed. No coefficients are fitted to the bench data.
export function pressureComparison(){
  const data=curves['p12-max'];
  const rows=curves.bench.points.flatMap((series,i)=>series.map(([cfm,mm,rpm])=>{
    const ratio=rpm/data.rpm,q=cfm/ratio;
    const j=data.points.findIndex(([x])=>x>=q);
    if(j<0||q<data.points[0][0])throw Error('Debi ARCTIC eğrisinin dışında.');
    const [a,b]=data.points[Math.max(0,j-1)],[c,d]=data.points[j];
    const predicted=(j?b+(d-b)*(q-a)/(c-a):b)*9.80665*ratio**2,observed=mm*9.80665;
    return {setting:(i+1)*10,cfm,rpm,predicted,observed,error:predicted-observed};
  }));
  const stats=group=>{
    const avg=fn=>group.reduce((sum,row)=>sum+fn(row.error),0)/group.length;
    return {n:group.length,bias:avg(x=>x),mae:avg(Math.abs),rmse:Math.sqrt(avg(x=>x*x)),peak:Math.max(...group.map(r=>Math.abs(r.error)))};
  };
  return {rows,overall:stats(rows),groups:curves.bench.points.map((_,i)=>stats(rows.filter(r=>r.setting===(i+1)*10)))};
}

export function wiring(g,t){
  if(!t?.wires)return [];
  const {D,H,W,gpu,board,tray,supply}=g;
  const start=[gpu.p[0]+gpu.size[0]*(g.frontCard?-.2:.2),gpu.p[1]+gpu.size[1]*.2,gpu.p[2]+gpu.size[2]/2];
  const end=supply?[supply.p[0]+supply.size[0]/2,supply.p[1],supply.p[2]]:[D*.35,H*.1,Math.max(10,tray*.5)];
  const via=[D*t.viaX/100,H*t.viaY/100,W*t.viaZ/100];
  const lead=g.gpuMount?.power??[start,[start[0],start[1],start[2]+t.bend],via,[via[0],via[1],end[2]],end];
  return [lead,
    [[board.p[0]+board.size[0]*.45,board.p[1]+38,tray+24],[D*.66,H*.65,tray+55],[D*.73,H*.64,end[2]],end],
    [[45,H-50,tray+21],[30,H-28,tray+14],[35,H-32,end[2]],end]];
}

export function hoses(s,g){
  const rad=g.occupied.filter(f=>s.fans[f.key].rad);
  if(!rad.length)return [];
  const [cx,cy,cz]=g.cpu.p;
  const end=g.tanks.at(-1)?.p??rad.reduce((a,b)=>a.p[s.frontRad&&!a.horizontal?1:0]>b.p[s.frontRad&&!a.horizontal?1:0]?a:b).radCenter;
  const dy=s.twin?.hoseY??0,dz=s.twin?.hoseZ??0;
  // The SUP01 radiator sits behind the motherboard. Cross above the PCB.
  if(g.frontCard)return [0,1].map(i=>[
    [cx+g.cpu.size[0]*.46,cy-10+i*20,cz+17],
    [cx+80-i*20,cy+39+dy,cz+17+dz],
    [cx+59-i*20,g.H-36+dy,cz-10+dz],
    [cx+23-i*20,g.H-24+dy,105+dz],
    [end[0]+20-i*20,end[1],end[2]],
  ]);
  return [0,1].map(i=>[
    [cx+g.cpu.size[0]*.46,cy-10+i*20,cz+17],
    [cx+95,cy-44+i*16+dy,g.tray+148+dz],
    [end[0]-40,cy-18+i*19+dy,g.tray+154+dz],
    end.map((x,j)=>x+(j===(rad[0].normal[2]?rad[0].horizontal?1:0:2)?i*20:0)),
  ]);
}
