import db from './catalog.json' with {type:'json'};
import {dataFor} from './twin-settings.js';
const rad=Math.PI/180;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
// [label (SI unless marked), min, max, integer]. Unknown dimensions are design assumptions.
export const fields={
 glassMM:['Yan panel · mm',.3,10],hole:['Delik çapı · mm',.2,12],pitch:['Delik adımı · mm',.3,18],sheet:['Sac · mm',.3,4],
 hub:['Göbek çapı · mm',20,75],tip:['Uç boşluğu · mm',.1,6],root:['Kök açısı · °',5,75],end:['Uç açısı · °',5,70],chord:['Kanat eni · mm',6,56],skin:['Kanat kalınlığı · mm',.2,3],camber:['Kavis · %',0,18],sweep:['Süpürme · °',-45,60],blades:['Kanat sayısı',3,19,1],reverse:['Ters kanat',0,1,1],bolt:['Vida eksenleri · mm',80,132],rim:['Çerçeve · mm',2,10],pressure:['Statik basınç · Pa',.1,180],max_cfm:['Serbest debi · CFM',1,300],
 fins:['Paket başına fin',5,240,1],foil:['Fin kalınlığı · mm',.05,1.5],angle:['Fin açısı · °',-55,55],pipes:['Isı borusu',0,14,1],pipeDia:['Boru çapı · mm',2,12],metal:['Fin malzemesi','Al','Cu'],vapor:['Buhar odası',0,1,1],contact:['Temas alanı · mm²',80,6000],paste:['Macun · µm',5,250],kPaste:['Macun · W/(m·K)',.5,30],
 fpi:['Fin / inç',5,45],channels:['Paralel kanal',2,32,1],channelDia:['Hidrolik çap · mm',.5,5],bore:['Hortum iç çapı · mm',3,16],outer:['Hortum dış çapı · mm',5,22],head:['Pompa · kPa (2.200 RPM)',1,80],free:['Serbest L/dk (2.200 RPM)',.2,15],block:['Blok · kPa @ 1 L/dk',.1,30],
};
fields.rim[1]=1; // P14: 135.5 mm rotor with estimated 0.8 mm clearance.
fields.bolt[2]=164;
export function base(k,m){
 if(k==='case')return {glassMM:m.glassMM??3,sheet:1,hole:2,pitch:2.5};
 if(k==='fan'){
   const big=m.size>=140, blades=m.blades??(/arctic p1/i.test(m.name)?5:9);
  return {blades,root:38,end:22,sweep:blades<=5?41:27,chord:Math.round(m.size*(blades<=5?.33:.22)),skin:1,camber:7,hub:m.hub??(big?46:40),tip:.8,rim:4,bolt:m.bolt??(big?124.5:105),reverse:+!!m.reverse,pressure:m.pressure??(big?16:19),max_cfm:m.max_cfm};
 }
 const gpu=k==='gpu',aio=m.type==='aio',twin=m.tower==='twin'||m.fan_count===2;
  const foil=m.foil??(aio?.1:gpu?.3:.4);
  const fins=m.publishedGap?Math.round(finSpan(m)/(foil+m.publishedGap)):gpu?Math.round((m.length??305)/4):m.tower==='flat'?36:twin?50:46;
  return {metal:m.metal??'Al',foil,angle:0,contact:gpu?600:1050,paste:35,kPaste:6,...(aio?{fpi:17,channels:7,channelDia:1.7,bore:m.bore??6,outer:m.outer??12,head:14,free:3,block:5}:{fins,pipes:m.pipes??(gpu||twin?6:4),pipeDia:m.pipeDia??6,vapor:+!!(gpu&&m.tdp_watts>=350)})};
}
export function spec(s,k,id=s[k]){
 const m=db[k][id],v=base(k,m),data=k==='fan'&&s.twin?.source&&dataFor(m);
 if(data){v.hub=data.hub;v.rim=(m.size-data.diameter)/2-v.tip;}
 return {...v,...s.tuning?.[id]};
}
export function checkTuning(s,check){
 if(s.tuning===undefined)return;
 check(s.tuning&&typeof s.tuning==='object'&&!Array.isArray(s.tuning)&&Object.keys(s.tuning).length<=128);
 for(const [id,values] of Object.entries(s.tuning)){
  const k=['case','gpu','cooler','fan'].find(k=>Object.hasOwn(db[k],id));
  check(k&&values&&typeof values==='object'&&!Array.isArray(values));
   const m=db[k][id],def=spec({...s,tuning:null},k,id),v={...def,...values};
  for(const [key,x] of Object.entries(values)){
   check(Object.hasOwn(def,key));const [,a,b,int]=fields[key];
   check(typeof a==='string'?x===a||x===b:Number.isFinite(x)&&x>=a&&x<=b&&(!int||Number.isInteger(x)));
  }
  if(k==='case'&&v.pitch<=v.hole)throw Error('Delik adımı çaptan büyük olmalı.');
  if(k==='fan'&&v.bolt>m.size-6)throw Error('Vida eksenleri çerçevenin dışına taşıyor.');
  if(k==='fan'&&v.bolt/Math.SQRT2-2.2<=m.size/2-v.rim)throw Error('Vida deliği rotor açıklığına taşıyor.');
  if(v.channels&&2*v.channels*v.channelDia+6>(m.radWidth??(m.radiator_size%140?120:140)))throw Error('Gidiş ve dönüş kanalları radyatör enine sığmıyor.');
  if(v.bore>=v.outer)throw Error('Hortum dış çapı iç çaptan büyük olmalı.');
  if(v.foil&&finPack(v,k,m).gap<.12)throw Error('Finler çakışıyor veya aralık 0,12 mm altında.');
 }
}
export function aperture(panel){return Math.PI/4*(panel.hole/panel.pitch)**2}
// Relative blade loading proxy at three radial stations. Only perturb a rated curve for edited geometry.
export function impeller(m,v){
 const loading=a=>{
  const R=m.size/2-a.rim-a.tip,r=a.hub/2,area=Math.PI*(R*R-r*r),solidity=a.blades*a.chord/(Math.PI*(R+r));
  let lift=0;for(const x of [.2,.55,.9])lift+=(r+(R-r)*x)**2*Math.sin(2*rad*((1-x)*a.root+x*a.end));
  return [area,lift*(1-Math.exp(-solidity))*(1+a.camber/100)*Math.cos(a.sweep*rad*.5)*Math.exp(-a.tip*3/R-a.skin/a.chord)];
 };
 const [a,l]=loading(v),[a0,l0]=loading(base('fan',m));
 const ratio=clamp(l/l0,.2,2.2);
  return {area:a/1e6,hub:v.hub/2,tip:m.size/2-v.rim-v.tip,q:v.max_cfm*clamp(a/a0*Math.sqrt(ratio),.35,1.55),p:v.pressure*ratio,swirl:(v.reverse?-1:1)*Math.sin(v.end*rad)*.55};
}
function finSpan(m){return m.tower==='flat'?(m.span??100)*.93:(m.depth??135)*.74}
export function finPack(v,k,m){
 const gpu=k==='gpu',aio=!!v.fpi,twin=!gpu&&(m.tower==='twin'||m.fan_count===2),n=twin||gpu?2:1;
  const span=aio?m.radiator_size:gpu?(m.length??305)*.44:m.publishedGap?base(k,m).fins*(m.publishedGap+m.foil):finSpan(m);
 const width=aio?m.radWidth??(m.radiator_size%140===0?140:120):gpu?(m.breadth??125)*.82:(m.span??125)*.93;
  const depth=aio?m.radDepth??30:gpu?(m.thick??52)*.5:m.tower==='flat'?(m.sinkHeight??(m.depth??55)*.65)*.8:((m.stackDepth??(twin?110:70))-(twin?25:0))/n;
 const pitch=aio?25.4/v.fpi:span/v.fins,gap=pitch-v.foil;
 const area=2*(aio?span/pitch:v.fins)*width*depth*(aio?1:n)*1e-6;
 const cond=v.metal==='Cu'?390:205;
 const M=Math.sqrt(2*34/(cond*v.foil*.001))*(aio?.004:width*.001/Math.max(2,v.pipes||1));
 const effective=area*Math.tanh(M)/M*Math.cos(v.angle*rad);
 const voidRatio=clamp(gap/pitch,.05,.98),length=depth*.001/Math.cos(v.angle*rad);
 // Darcy–Forchheimer: Pa = linear*u + quadratic*u², parallel plates with entrance/turn losses.
 const linear=12*1.82e-5*length/((Math.max(.05,gap)*.001)**2*voidRatio);
 const quadratic=.598*(.6+2*(1-voidRatio)+3*Math.sin(v.angle*rad)**2)/voidRatio**2;
 return {area,effective,gap,pitch,linear,quadratic,depth,width,span};
}
export function thermal(v,k,m){
 const pack=finPack(v,k,m),contact=v.paste/(v.contact*v.kPaste);
 const path=v.fpi?0:.04/(.25+v.pipes*(v.pipeDia/6)**2/6+.5*v.vapor);
 const conv=1/(34*pack.effective)*(1+(pack.linear+pack.quadratic)/12)**.28;
 return {...pack,contact,path,conv};
}
export function resistance(m,v,k){
 const t=thermal(v,k,m),ref=thermal(base(k,m),k,m);
 return Math.max(.01,m.r_th+t.contact-ref.contact+t.path-ref.path+(v.fpi?0:t.conv-ref.conv));
}
export function hydraulic(v,m,rpm){
 const speed=rpm/2200,free=v.free*speed,head=v.head*1000*speed**2;
 const tube=(q,bore,length,turns)=>{
  const d=bore/1000,u=q/60000/(Math.PI*d*d/4),re=Math.max(.001,997*u*d/.00089);
   const blend=clamp((re-2300)/1700,0,1);
   const friction=(1-blend)*64/re+blend*.3164/re**.25;
  return (friction*length/d+turns)*997*u*u/2;
 };
  const tubeLength=m.hosePair?(m.hosePair[0]+m.hosePair[1])*.001:(m.hose??400)*.002;
  const loss=q=>tube(q,v.bore,tubeLength,4)+tube(q/v.channels,v.channelDia,m.radiator_size*.002,2)+1000*v.block*q*q;
 return {free,loss,pump:q=>head*(1-(q/free)**2)};
}
export function liquid(v,m,rpm,watts,air,inlet){
 const {free,loss,pump}=hydraulic(v,m,rpm);
 let a=0,b=free;for(let i=0;i<30;i++){const q=(a+b)/2;if(pump(q)>loss(q))a=q;else b=q;}
 const q=(a+b)/2,C=997*4180*q/60000,delta=watts/C;
 const pack=finPack(v,'cooler',m),ua=20*pack.effective*(Math.max(.002,air)/.05)**.7;
 const min=Math.min(C,1204*Math.max(.002,air)),conductance=min*(1-Math.exp(-ua/min));
 const hot=inlet+watts/conductance,cold=hot-delta;
 return {q,drop:loss(q),hot,cold,mean:(hot+cold)/2,delta,C,ua};
}
