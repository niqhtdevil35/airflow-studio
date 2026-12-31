import {BufferGeometry,Float32BufferAttribute,BufferAttribute,Box3,BoxGeometry,Vector3,Triangle} from 'three';
import data from './Database/o11.json' with {type:'json'};
import recent from './Database/cases6.json' with {type:'json'};
import {CatmullRomCurve3,TubeGeometry} from 'three';
import {wiring,hoses} from './twin-settings.js';
import {spec} from './engineering.js';
import {geometryFor,mountedMesh} from './mesh.js';
import db from './catalog.json' with {type:'json'};

const bytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer;
export function enclosureCAD(open,thickness,sideFans=false,assembly){
 const parts=[];
 for(const [key,[a,b]] of Object.entries((assembly?recent[assembly]:data).groups)){
  if(open&&key==='glass')continue;
  if(sideFans&&key==='drivePlates')continue;
  const mesh=new BufferGeometry(),v=Float32Array.from(new Int16Array(bytes(a)),n=>n/50);
  if(!assembly&&key==='glass')for(let i=2;i<v.length;i+=3)v[i]=290-(290-v[i])*thickness/4.2;
  mesh.setAttribute('position',new Float32BufferAttribute(v,3));
  mesh.setIndex(new BufferAttribute(new Uint16Array(bytes(b)),1));mesh.computeVertexNormals();parts.push([key,mesh]);
 }
 return parts;
}

// Transform triangles to the mounting frame. A one-millimetre skin is ignored
// for contact at the screws and the support plane of simplified assemblies.
export function triangleContact(mesh,part,tolerance=1){
 const tri=new Triangle(),box=new Box3(),v=mesh.attributes.position,idx=mesh.index;
 const half=part.dimensions.map(d=>Math.max(0,d/2-tolerance));
 box.max.set(...half);box.min.copy(box.max).negate();
 const points=[tri.a,tri.b,tri.c],center=new Vector3(...part.p);
 const axes=part.axes.map(a=>new Vector3(...a));
 for(let i=0;i<(idx?.count??v.count);i+=3){
  for(let j=0;j<3;j++){
   const p=points[j].fromBufferAttribute(v,idx?idx.getX(i+j):i+j).sub(center);
   p.set(p.dot(axes[0]),p.dot(axes[1]),p.dot(axes[2]));
  }
  if(box.intersectsTriangle(tri))return true;
 }
 return false;
}
const contacts=new Map();
export function mountContacts(s,g,part){
 const model=db.case[s.case],side=g.occupied.some(a=>a.panel==='side'),glass=spec(s,'case').glassMM;
 const key=JSON.stringify([s.case,side,glass,s.design.glass,part.p,part.axes,part.dimensions]);
 if(contacts.has(key))return contacts.get(key);
 const hits=[];
 if(model.step)for(const [name,mesh] of enclosureCAD(s.design.glass,glass,side,model.assembly)){
  try{if(triangleContact(mesh,part))hits.push('CAD · '+name)}finally{mesh.dispose()}
 }
 if(contacts.size>=96)contacts.delete(contacts.keys().next().value);
 contacts.set(key,hits);return hits;
}
function wires(s,g){
 const routes=wiring(g,s.twin);
 // Mounted GPU leads are handled separately to exclude the intended socket contact.
 if(g.gpuMount&&routes.length)routes.shift();
 return routes;
}
// Use the rendered curve and wire diameter, including the outside of the loom.
export function wireContacts(routes,radius,parts,limits){
 const hits=new Set();
 let outsideMm=0;
 for(const route of routes){
   const mesh=new TubeGeometry(new CatmullRomCurve3(route.map(p=>new Vector3(...p))),32,radius,7);
   try{
     mesh.computeBoundingBox();
     const {min,max}=mesh.boundingBox;
     // A bend can cross the panel between two in-bounds waypoints.
     if(limits)for(const [i,axis] of ['x','y','z'].entries()){
       outsideMm=Math.max(outsideMm,-min[axis],max[axis]-limits[i]);
     }
     for(const part of parts){
       if(hits.has(part)||part.p.some((p,i)=>p+part.size[i]/2<min['xyz'[i]]||p-part.size[i]/2>max['xyz'[i]]))continue;
       const dimensions=part.dimensions??part.size,axes=part.axes??[[1,0,0],[0,1,0],[0,0,1]];
       if(triangleContact(mesh,{p:part.p,dimensions,axes},0))hits.add(part);
     }
   }finally{mesh.dispose()}
 }
 return {hits,outsideMm};
}
export function routeContacts(s,g,part){
 const hits=[];
 const cables=wires(s,g);
  if(g.gpuMount?.leads?.length&&part!==g.gpu&&wireContacts(g.gpuMount.leads,g.gpuMount.wireRadius,[part]).hits.size)hits.push('Kablo');
 for(const [label,routes,d] of [['Kablo',cables,s.twin?.diameter??12],['Hortum',hoses(s,g),spec(s,'cooler').outer]]){
  for(const route of routes){
   const mesh=new TubeGeometry(new CatmullRomCurve3(route.map(p=>new Vector3(...p))),32,d/2,7);
   try{if(triangleContact(mesh,part)){hits.push(label);break}}finally{mesh.dispose()}
  }
 }
 return hits;
}

// Intersect triangle surfaces with grid cells, preserving openings and non-watertight shells.
// A work limit prevents pathological diagonal triangles from locking the browser.
export function raster(mesh,cell,dims,out,tag,budget){
 const tri=new Triangle(),box=new Box3(),min=new Vector3(),max=new Vector3(),[w,h,l]=dims;
 const vertices=mesh.attributes.position,index=mesh.index;
 // Compare in the source precision so e.g. a Float32 panel at 273.3 mm
 // lands exactly on the grid face. Never clamp an outside triangle onto it.
 const outer=dims.map((n,j)=>vertices.array instanceof Float32Array?Math.fround(n*cell[j]):n*cell[j]);
 const coord=(v,j)=>v===outer[j]?dims[j]:v/cell[j];
 for(let i=0;i<(index?.count??vertices.count);i+=3){
  for(let j=0;j<3;j++){
   const v=[tri.a,tri.b,tri.c][j].fromBufferAttribute(vertices,index?index.getX(i+j):i+j);
   v.set(coord(v.x,0),coord(v.y,1),coord(v.z,2));
  }
  min.copy(tri.a).min(tri.b).min(tri.c);max.copy(tri.a).max(tri.b).max(tri.c).floor();
  // The final cell includes its positive outer face.
  if(min.x===w)min.x--;
  if(min.y===h)min.y--;
  if(min.z===l)min.z--;
  min.floor();
  for(let z=Math.max(0,min.z);z<=Math.min(l-1,max.z);z++)for(let y=Math.max(0,min.y);y<=Math.min(h-1,max.y);y++)for(let x=Math.max(0,min.x);x<=Math.min(w-1,max.x);x++){
   if(--budget.n<0)throw Error('Üçgen kesişim sınırı aşıldı. Daha kaba ağ veya sadeleştirilmiş model seçin.');
   const p=x+w*(y+h*z);if(out[p]===tag)continue;
   box.min.set(x,y,z);box.max.set(x+1,y+1,z+1);if(box.intersectsTriangle(tri))out[p]=tag;
  }
 }
 mesh.dispose();
}
export function surfaces(s,g,cell,dims,thickness){
 const mask=new Uint8Array(dims.reduce((a,b)=>a*b)),budget={n:8000000};
 const enclosure=db.case[s.case];
  if(enclosure.step)for(const [,mesh] of enclosureCAD(s.design.glass,thickness,g.occupied.some(a=>a.panel==='side'),enclosure.assembly))raster(mesh,cell,dims,mask,1,budget);
  function pipes(routes,diameter,tag=1){
    for(const route of routes)raster(new TubeGeometry(new CatmullRomCurve3(route.map(p=>new Vector3(...p))),32,diameter/2,7),cell,dims,mask,tag,budget);
  }
  if(s.twin){pipes(wires(s,g),s.twin.diameter);pipes(hoses(s,g),spec(s,'cooler').outer);}
 function part(k,b,tag,vertical=false){
  const src=(k==='gpu'&&s.mesh)||db[k][s[k]]?.custom?.mesh;if(!src)return;
   const front=k==='gpu'&&g.frontCard;
   const [x,y,z]=b.size,mesh=geometryFor(src,front?[y,x,z]:vertical?[x,z,y]:b.size);
   if(front)mesh.rotateZ(Math.PI/2);else if(vertical)mesh.rotateX(-Math.PI/2);
  raster(mesh.translate(...b.p),cell,dims,mask,tag,budget);
 }
 const size=[g.D,g.H,g.W];part('case',{size,p:size.map(x=>x/2)},1);
 if(g.gpuMount){
   const m=g.gpuMount;
   raster(mountedMesh(s.mesh||db.gpu[s.gpu].custom?.mesh,m),cell,dims,mask,2,budget);
   for(const b of m.support)raster(new BoxGeometry(...b.size).translate(...b.p),cell,dims,mask,7,budget);
   pipes(m.ribbon,2*m.ribbonRadius,8);
    pipes(m.leads,2*m.wireRadius,9);
 }else part('gpu',g.gpu,2,s.design.vertical);
 part('cooler',g.cpu,3);part('board',g.board,1);
 if(g.supply)part('psu',g.supply,1);for(const b of g.ram)part('ram',b,1);
 return mask;
}
