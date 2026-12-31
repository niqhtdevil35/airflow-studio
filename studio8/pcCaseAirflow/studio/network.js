// SI inside the network. All pressure differences are static, gauge Pa.
export const cfm=0.00047194745,mmWater=9.80665;
const signedRoot=x=>Math.sign(x)*Math.sqrt(Math.abs(x));
export function resistanceSI(f){
  const A=f.rotor.area;
  if(!Number.isFinite(A)||A<=0)throw RangeError('Direnç için pozitif rotor alanı gerekli.');
  const a=(f.core?.linear??0)/A,b=(.598*(1.7+.045*f.loss+f.screen)+(f.core?.quadratic??0))/(A*A);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=0)throw RangeError('Geçersiz akış direnci.');
  return {a,b};
}
// The pressure callback takes CFM. No measured reverse branch: hold shutoff head.
export function fanHeadSI(f,q,pressure){
  const p=f.rpm===0?0:pressure(f,Math.max(0,q)/cfm)*(f.paired?2:1);
  if(!Number.isFinite(p)||p<0)throw RangeError('Geçersiz fan basıncı.');
  return p;
}
export const systemHeadSI=({a,b},dp,q)=>dp+q*(a+b*Math.abs(q));

// Validate once per solve. Strictly decreasing tables and positive resistance
// give one intersection, so a stall hump cannot silently select another root.
function branchFlow(f,pressure){
  if(!Number.isFinite(f.rpm)||f.rpm<0)throw RangeError('Geçersiz fan devri.');
  if(f.rotor.area===0)return ()=>0;
  if(f.curve?.some(([q,p],i,rows)=>!Number.isFinite(q)||!Number.isFinite(p)||
    (i>0&&(q<=rows[i-1][0]||p>=rows[i-1][1]))))throw RangeError('P–Q eğrisinde debi artmalı, basınç azalmalı.');
  const resistance=resistanceSI(f),{a,b}=resistance,shutoff=fanHeadSI(f,0,pressure);
  return dp=>{
    if(!Number.isFinite(dp))throw RangeError('Geçersiz basınç farkı.');
    const x=shutoff-dp;
    if(x===0)return 0;
    if(x<0||!f.rpm)return 2*x/(Math.sqrt(a*a+4*b*Math.abs(x))+a);
    let lo=0,hi=Math.sqrt(x/b);
    for(let i=0;i<31;i++){
      const q=(lo+hi)/2;
      if(fanHeadSI(f,q,pressure)>systemHeadSI(resistance,dp,q))lo=q;else hi=q;
    }
    return (lo+hi)/2;
  };
}
export function operatingPoint(f,dp,pressure){
  return branchFlow(f,pressure)(dp);
}
export function network(geo,fans,leak,pressure){
  const paths=[],nodes=new Set(['main']),P={ambient:0,main:0};
  for(const a of geo.occupied){
    const f=fans[a.key];if(!f)continue;
    const [u,v]=a.surface.chambers;
    for(const k of [u,v])if(k!=='ambient'){nodes.add(k);P[k]=0}
    const [from,to]=f.dir===1?[u,v]:[v,u];
    paths.push({key:a.key,from,to,f,flow:branchFlow(f,pressure)});
  }
  // Unmeasured partition openings: empirical conductances relative to the original case leak.
  const vent=(from,to,factor)=>paths.push({from,to,flow:dp=>-leak*factor*signedRoot(dp)});
  vent('main','ambient',1);
  for(const k of nodes)if(k!=='main'){vent(k,'ambient',.45);vent(k,'main',.65)}
  const balance=k=>paths.reduce((sum,e)=>{
    const sign=Number(k===e.to)-Number(k===e.from);
    return sign?sum+sign*e.flow(P[e.to]-P[e.from]):sum;
  },0);
  let residual=Infinity;
  for(let pass=0;pass<60&&residual>1e-8;pass++){
    for(const k of nodes){
      let lo=-1024,hi=1024;
      for(let j=0;j<60;j++){P[k]=(lo+hi)/2;const q=balance(k);if(Math.abs(q)<1e-10)break;if(q>0)lo=P[k];else hi=P[k]}
    }
    // Near zero partition drop the square-root vent couples chambers tightly.
    // Solve the common pressure offset without changing any internal drops.
    if(nodes.size>1&&pass%3===2){
      const base={...P},external=paths.filter(e=>e.from==='ambient'||e.to==='ambient');
      let lo=-1024,hi=1024;
      for(let j=0;j<60;j++){
        const offset=(lo+hi)/2;
        for(const k of nodes)P[k]=base[k]+offset;
        const q=external.reduce((v,e)=>v+(e.from==='ambient'?1:-1)*e.flow(P[e.to]-P[e.from]),0);
        if(Math.abs(q)<1e-10)break;
        if(q>0)lo=offset;else hi=offset;
      }
    }
    residual=Math.max(...Array.from(nodes,k=>Math.abs(balance(k))));
  }
  let input=0,output=0,internal=0,fresh=0;
  const edges=paths.map(({key,from,to,f,flow})=>{
    const dp=P[to]-P[from],q=flow(dp),external=from==='ambient'||to==='ambient';
    if(external&&(q>0?from:to)==='ambient')fresh+=Math.abs(q);
    if(f){
      f.dp=dp;f.signedFlow=q;f.q=Math.abs(q)/cfm;f.external=external;f.reverseFlow=q<0;
      if(q<0)f.dir*=-1;
      if(!external)internal+=Math.abs(q);else if(f.dir===1)input+=Math.abs(q);else output+=Math.abs(q);
    }
    return {key,from,to,q,dp};
  });
  if(!Number.isFinite(residual)||residual>1e-6)throw Error('Basınç ağı dengelenemedi.');
  return {edges,P,residual,input:input/cfm,output:output/cfm,internal:internal/cfm,fresh};
}
// Local supply proxy: projected solid angle of the inlet relative to a component.
export function localSupply(geo,fans,block){
  let sum=0;
  for(const a of geo.occupied){
    const f=fans[a.key];if(!f||f.dir!==1||a.surface.chambers[1]!=='main')continue;
    const d=block.p.map((x,j)=>x-a.fanCenter[j]),axial=d.reduce((t,x,j)=>t+x*a.normal[j],0);
    if(axial<=0)continue;
    const r=a.diameter/2+.18*axial;
    const miss=d.map((x,j)=>Math.max(0,Math.abs(x-axial*a.normal[j])-block.size[j]/2));
    sum+=f.q*Math.exp(-(Math.hypot(...miss)**2)/(2*r*r))/(1+axial/(4*r));
  }
  return sum;
}

// Empirical, well-mixed exterior with finite plume reach. Track one label per
// exhaust, cap both the available exhaust mass and each inlet's returned share.
export function exterior(geo,fans,fraction){
  const active=geo.occupied.filter(a=>fans[a.key]?.external&&fans[a.key].q>0);
  const sources=active.filter(a=>fans[a.key].dir<0),intakes=active.filter(a=>fans[a.key].dir>0);
  const flow=a=>fans[a.key].q*cfm;
  const total=intakes.reduce((v,a)=>v+flow(a),0),labels=[];
  for(const source of sources){
    for(const inlet of intakes){
      const length=Math.hypot(...source.fanCenter.map((x,i)=>x-inlet.fanCenter[i]));
      const q=flow(source)*fraction*flow(inlet)/total*Math.exp(-length/Math.max(geo.D,geo.H));
      labels.push({source:source.key,inlet:inlet.key,q});
    }
  }
  for(const inlet of intakes){
    const rows=labels.filter(t=>t.inlet===inlet.key),sum=rows.reduce((v,t)=>v+t.q,0);
    if(sum>flow(inlet)*fraction)for(const row of rows)row.q*=flow(inlet)*fraction/sum;
  }
  return {labels,ratio:total?labels.reduce((n,e)=>n+e.q,0)/total:0};
}
