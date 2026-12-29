import verified from './Database/verified5.json' with {type:'json'};
import mountTables from './Database/mounts6.json' with {type:'json'};
// Published maxima are separate endpoints at rated speed. They do not constitute a measured P–Q curve.
const arctic='https://www.arctic.de/en/',tr='https://www.thermalright.com/product/',li='https://lian-li.com/product/';
const fans=[
 ['ARCTIC P12 PWM PST',120,25,1800,56.3,2.2,arctic+'P12-PWM-PST/ACFAN00120A'],
 ['ARCTIC P14 PWM PST',140,27,1700,72.8,2.4,arctic+'P14-PWM-PST/ACFAN00125A'],
 ['ARCTIC P12 Max',120,25,3300,81.04,4.35,arctic+'P12-Max/ACFAN00280A'],
 ['ARCTIC P14 Max',140,27,2800,95,4.18,arctic+'P14-Max-Black/ACFAN00287A'],
 ['ARCTIC P12',120,25,1800,56.3,2.2,arctic+'P12/ACFAN00118A'],
 ['ARCTIC P14',140,27,1700,72.8,2.4,arctic+'P14/ACFAN00123A'],
 ['ARCTIC P12 Slim PWM PST',120,15,2100,34.51,1.33,arctic+'P12-Slim-PWM-PST/ACFAN00187A'],
 ['ARCTIC P14 Slim PWM PST',140,16,1800,47,1.31,arctic+'P14-Slim-PWM-PST/ACFAN00268A'],
 ['Thermalright TL-C12C',120,25,1550,66.17,1.53,tr+'tl-c12c/',25.6],
 ['Thermalright TL-C12C-S',120,25,1550,66.17,1.53,tr+'tl-c12c-s/',25.6],
 ['Thermalright TL-B12',120,25.6,2150,69,2.87,tr+'tl-b12/',28.1],
 ['Lian Li Uni Fan P28',120,28,2600,92,4.79,li+'uni-fan-p28/',32.1],
 ['Lian Li Uni Fan SL-Infinity',120,25,2100,61.3,2.66,li+'uni-fan-sl-infinity/',29,122.1],
 ['Lian Li Uni Fan SL-Infinity',140,25,1600,72.7,2.88,li+'uni-fan-sl-infinity/',28,142],
];
const towers=[
 ['Peerless Assassin 120 SE',125,110,155,6,1550],['Phantom Spirit 120 SE',125,110,154,7,1500],['Assassin X 120 Refined SE',120,46,148,4,1550]
];
// Keep additional restrictions scoped to the new layout for saved V2–V5 profiles.
const additionalCases={
 'Lian Li SUP01':['sup01','1RJsQL9JL5h9hiMSn-wx9JqhTQ60ckFxr',
   {bank120:3,side120:3,side140:2,rear120:1},{maxGPU:400,maxCPU:88.2,maxPSU:220,roof:[],front:[280,360]}],
 'Lian Li Lancool 207 Digital':['d207','1YtqI5g8zHGDtcWImbxSbbE0SiBpEvNHG',
   {front120:0,front140:2,top120:3,top140:2,shroud120:2,rear120:1},
   {maxGPU:375,maxCPU:180,maxPSU:160,roof:[240,280,360],front:[]}],
 'Lian Li Vector V100':['v100','131pE5wmAsdjtaUlKyEk08-MHbOoZdps0',
   {top120:3,top140:2,side120:3,rear120:1,rear140:1,bottom120:2},
   {maxGPU:420,maxCPU:178,maxPSU:220,roofMax:360,front:[]}],
 'Lian Li O11 Dynamic EVO XL':['xl11','110sytSkaxDeVhhpEgHQLxUmkW87BgIHF',
   {top120:3,top140:3,side120:3,side140:3,bottom120:3,bottom140:3,rear120:2},
   {maxPSU:220,roof:[240,280,360,420],front:[240,280,360,420]}],
 'Lian Li O11 Vision':['vision','15rVZOa8_3kHj7gFKLtmQ6Y8Vk8hLLktk',
   {side120:3,side140:2,bottom120:3,bottom140:3,rear120:2}, {maxPSU:232}],
};
export function annotate(k,m,id){
 annotateProduct(k,m,id);
 const extra=k==='case'&&m.source&&additionalCases[m.name];
 if(extra){
   const [assembly,file,limits,twinLimits]=extra;
   Object.assign(m,{grade:'A',assembly,limits,twinLimits,step:`https://drive.google.com/file/d/${file}/view`});
   m.published=[...new Set([...m.published,'limits','twinLimits'])];
 }
}
function annotateProduct(k,m,id){
 const row=verified[id];
 if(row&&row.name===m.name){
  const {axisAssumed,flat,...facts}=row.values;
  const partial=axisAssumed||(m.type==='aio'&&!facts.radLength);
  const calculated=flat?['depth']:axisAssumed?['depth','height']:[];
  Object.assign(m,facts,{source:row.source,grade:partial?'D':'C',axisAssumed,calculated,
    published:Object.keys(facts).filter(key=>!calculated.includes(key))});
   if(flat)m.tower='flat';
   if(k==='case'&&mountTables[id]){m.limits=mountTables[id];m.published.push('limits');}
  if(m.shroud120&&!m.front120)Object.assign(m,{sideMount:true,panel:'solid',shroud:true});
  if(m.hosePair)delete m.hose;
  if(m.publishedGap)m.calculated.push('fins');
  return;
 }
 const name=m.name.replace(' (Çift Kule)','');
 if(k==='fan'){
  const row=fans.find(([n,size])=>n.toLowerCase()===name.toLowerCase()&&m.size===size);
  if(!row)return;
  const [,size,thick,max_rpm,max_cfm,mm,source,noise,frameWidth=size]=row;
  Object.assign(m,{size,thick,max_rpm,max_cfm,pressure:mm*9.80665,source,frameWidth,grade:'C',published:['size','thick','max_rpm','max_cfm','pressure','frameWidth']});
  if(noise){m.noise=noise;m.published.push('noise')}
  if(name==='ARCTIC P12 Max'){
   Object.assign(m,{grade:'B',blades:5,hub:42,bolt:105,ring:true,drawing:'https://www.arctic.de/media/3e/53/14/1715586303/Spec_Sheet_P12_Max_Black+White_EN.pdf',scaled:['hub','bolt']});m.published.push('blades');
  }
 }else if(k==='cooler'&&m.type==='air'){
  const row=towers.find(([n])=>name==='Thermalright '+n);if(!row)return;
  const [model,span,stackDepth,depth,pipes,default_rpm]=row;
  Object.assign(m,{span,stackDepth,depth,pipes,pipeDia:6,default_rpm,grade:'C',source:tr+model.toLowerCase().replaceAll(' ','-')+'/',published:['span','stackDepth','depth','pipes','pipeDia','default_rpm']});
 }else if(k==='cooler'&&m.source){
  Object.assign(m,{bore:6,outer:12.4,pumpMin:800,pumpMax:2800,metal:'Al',published:['radLength','radWidth','radDepth','hose','bore','outer','pumpMin','pumpMax','metal']});
  if(m.radiator_size===360){Object.assign(m,{grade:'B',drawing:'https://www.arctic.de/media/16/63/19/1708429821/Spec_Sheet_Liquid_Freezer_III_360_Black_EN.pdf',pumpSize:[108.5,91,68.5],drawingLength:397.5});m.published.push('pumpSize','drawingLength');}
 }else if(k==='case'&&m.source){
  m.published=['depth','width','height'];
  const assembly={
   'Lian Li O11 VISION COMPACT':['compact','1TXGl2y4ccm8w07EkeMAYjGsG6raxuT_p'],
   'Lian Li Lancool 207':['l207','1IvbaqCDPPnsOMXZRZM5qOX1R7_Eqep7u'],
   'Lian Li LANCOOL 217':['l217','1c1LgIESeJuUrweoCzt3ywzlniffl-HJN'],
   'Lian Li A3-mATX':['a3','1_SBvvmGhpPntNA4QP_dzn3BFCGPX1VbY'],
  }[name];
  if(assembly){
   const limits={
    compact:{top120:3,top140:2,bottom120:3,side120:3,rear120:2},
    l207:{top120:3,top140:2,front120:0,front140:2,shroud120:2,rear120:1},
    l217:{top120:3,top140:2,front120:3,front140:3,shroud120:3,rear120:1,rear140:1,front170:2},
    a3:{top120:3,top140:0,bottom120:3,side120:3,side140:2,rear120:1},
   }[assembly[0]];
   Object.assign(m,{grade:'A',assembly:assembly[0],limits,step:`https://drive.google.com/file/d/${assembly[1]}/view`});
   m.published.push('maxGPU','maxCPU','roof','front','limits');
  }
   if(name==='Lian Li O11D EVO RGB'){
     Object.assign(m,{grade:'A',glassMM:4,step:'https://drive.google.com/file/d/1PqB5eRnAlHXovdO5F1egd22iUrRemxWA/view',maxPSU:220});
    m.limits={rear120:1};m.published.push('limits');
    for(const panel of ['top','bottom','side'])for(const size of [120,140]){
      m.limits[panel+size]=m[panel+size]=3;m.published.push(panel+size);
    }
   m.published.push('glassMM','maxCPU','maxGPU','maxPSU','roof','front');
  }
 }else if(k==='gpu'&&m.source){m.published=['length','breadth','thick','recommended'];m.recommended=name.includes('STRIX')?1000:850;}
}
