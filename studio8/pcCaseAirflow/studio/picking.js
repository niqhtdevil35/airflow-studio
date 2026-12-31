import {Vector3,Quaternion} from 'three';
import db from './catalog.json' with {type:'json'};

// Match the 4 mm quadratic corners in view.fan. Each chord bounds a half-plane
// in distances from the two frame edges: x=4(1-t)^2, y=4t^2.
const corners=Array.from({length:32},(_,i)=>{
  const t=i/32,nx=(i+.5)/32,ny=1-nx;
  return [nx,ny,4*(nx*(1-t)**2+ny*t*t)];
});

function visibleDistance(ray,local,half,rounded,cut,limit){
  // Keep the interval satisfying origin + t * slope <= bound. The cut is in
  // world space; rigid rotation preserves the ray parameter (mm).
  let near=0,far=limit;
  function clip(origin,slope,bound){
    if(slope===0)return origin<=bound;
    const t=(bound-origin)/slope;
    if(slope>0)far=Math.min(far,t);else near=Math.max(near,t);
    return near<=far;
  }
  if(!clip(ray.origin.z,ray.direction.z,cut))return null;
  const {origin:o,direction:d}=local;
  for(const k of ['x','y','z']){
    if(!clip(o[k],d[k],half[k])||!clip(-o[k],-d[k],half[k]))return null;
  }
  if(rounded)for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=sx*o.x-half.x,y=sy*o.y-half.y,dx=sx*d.x,dy=sy*d.y;
    for(const [nx,ny,inset] of corners){
      if(!clip(nx*x+ny*y,nx*dx+ny*dy,-inset))return null;
    }
  }
  return near;
}

// The caller supplies render-space centers (including exploded-view shifts).
// A local box covers the frame and both physical disks, never an empty column.
export function pickFans(ray,fans,s,{empty=false,cut=Infinity,hidden=new Set(),limit=Infinity}={}){
  const hits=[];
  for(const a of fans){
    const f=s.fans[a.key];
    if(!f||(!f.dir&&!empty)||hidden.has(a.key))continue;
    const normal=new Vector3(...a.normal);
    const q=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),normal);
    if(a.quaternion)q.copy(a.quaternion);
    const half=new Vector3(a.frameWidth/2,a.diameter/2,f.dir?a.thickness/2:1);
    const rounded=f.dir&&(s.detail??1)&&!db.fan[f.model]?.custom?.mesh;
    for(const center of [a.fanCenter,a.pairCenter].filter(Boolean)){
      const inv=q.clone().invert(),c=new Vector3(...center),r=ray.clone();
      r.origin.sub(c).applyQuaternion(inv);r.direction.applyQuaternion(inv);
      const distance=visibleDistance(ray,r,half,rounded,cut,limit);
      if(distance!==null)
        hits.push({key:a.key,distance,empty:!f.dir});
    }
  }
  hits.sort((a,b)=>Number(a.empty)-Number(b.empty)||a.distance-b.distance||a.key.localeCompare(b.key));
  return [...new Set(hits.map(a=>a.key))];
}
