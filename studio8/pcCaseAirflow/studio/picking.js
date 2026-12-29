import {Vector3,Box3,Quaternion} from 'three';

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
    const box=new Box3(half.clone().negate(),half);
    for(const center of [a.fanCenter,a.pairCenter].filter(Boolean)){
      const inv=q.clone().invert(),c=new Vector3(...center),r=ray.clone();
      r.origin.sub(c).applyQuaternion(inv);r.direction.applyQuaternion(inv);
      const pt=r.intersectBox(box,new Vector3());
      if(!pt)continue;
      const distance=pt.applyQuaternion(q).add(c).sub(ray.origin).length();
      if(distance<=limit&&ray.at(distance,new Vector3()).z<=cut)
        hits.push({key:a.key,distance,empty:!f.dir});
    }
  }
  hits.sort((a,b)=>Number(a.empty)-Number(b.empty)||a.distance-b.distance||a.key.localeCompare(b.key));
  return [...new Set(hits.map(a=>a.key))];
}
