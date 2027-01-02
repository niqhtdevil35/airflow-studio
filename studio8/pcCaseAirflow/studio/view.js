import {cardBody} from './card-body.js';
import {leadPath,lowerClearance} from './display-lead.js';
import {pickFans} from './picking.js';
import {caseBody,caseStyle} from './case-body.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { db, variant, slots } from './engine.js';
import { layout } from './design.js';
import { dot } from './mount.js';
import { geometryFor,surfaceParts } from './mesh.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { sidePanel, sideIntake, panelTable, closed } from './hardware.js';
import {enclosureCAD} from './cad.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {wiring,hoses} from './twin-settings.js';
import {spec as parameters,base,finPack} from './engineering.js';

const V = (...v) => new T.Vector3(...v),
  pi = Math.PI;
const cold = '#27e6ff',
  hot = '#ff8548';
// Render budgets are local to a viewer; never put them in the physical profile.
const budgets = {
  low:      {minDpr:1,    maxDpr:1,   shadow:0,    blade:0},
  balanced: {minDpr:1.25, maxDpr:1.5, shadow:1024, blade:1},
  high:     {minDpr:1.65, maxDpr:1.875, shadow:1536, blade:2},
  studio:   {minDpr:2,    maxDpr:2.5, shadow:2048, blade:2},
};
const angles = {
  product:[.49,.235], front:[pi/2,0], rear:[-pi/2,0], side:[0,0],
  top:[0,pi/2-.0001], iso:[pi/4,Math.asin(1/Math.sqrt(3))],
};
function texture(draw, w = 256, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
const halo = texture((c) => {
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [p, t] of [
    [0, 0],
    [0.48, 0.03],
    [0.61, 0.15],
    [0.644, 0.53],
    [0.66, 0.95],
    [0.68, 0.23],
    [0.76, 0.05],
    [1, 0],
  ])
    g.addColorStop(p, `rgba(255,255,255,${t})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
});
// A soft footprint fades to alpha zero. It lives outside the case, picks and STL.
const footprint = texture((c,w,h)=>{
  c.fillStyle='#000';
  for(let i=0;i<24;i++){
    c.globalAlpha=.057;
    const pad=4+i*2;
    c.beginPath();c.roundRect(pad,pad,w-2*pad,h-2*pad,36);c.fill();
  }
});
const fin = texture((c, w, h) => {
  c.fillStyle = '#111720';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) {
    c.fillStyle = '#738595';
    c.fillRect(i, 0, 1, h);
    c.fillStyle = '#354150';
    c.fillRect(i + 1, 0, 1, h);
  }
});
const holes = texture((c) => {
  c.fillStyle = '#222934';
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#06090e';
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 16; j++) {
      c.beginPath();
      c.arc(i * 8 + 4, j * 16 + 8, 3, 0, pi * 2);
      c.fill();
    }
});
// Visual finish only. The solver uses the original tessellated surfaces.
const grille=texture((c,w,h)=>{
  c.fillStyle='#adb7c1';c.fillRect(0,0,w,h);
  for(let j=0;j<8;j++)for(let i=-1;i<8;i++){
    const x=(i+.5+(j%2)*.5)*32,y=(j+.5)*32;
    for(const [dy,r,color] of [[1,13,'#ebf0f6'],[0,13,'#45505d'],[0,11,'#0a0e15']]){
      c.fillStyle=color;c.beginPath();c.arc(x,y+dy,r,0,2*pi);c.fill();
    }
  }
});
const timber=texture((c,w,h)=>{
  c.fillStyle='#d4a574';c.fillRect(0,0,w,h);
  for(let i=-4;i<100;i++){
    c.strokeStyle=`rgba(81,39,16,${.13+.085*Math.cos(i*3.7)})`;c.lineWidth=1.6+.6*Math.sin(i*4);
    c.beginPath();
    for(let j=0;j<=h;j+=4)c.lineTo(i*2.8+3*Math.sin(j*pi/128+i*.19)+2*Math.cos(j*pi/64+i*.36),j);
    c.stroke();
  }
});
for(const map of [grille,timber]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;}
function panelUV(g,kind,period){
  const v=g.attributes.position,uv=new Float32Array(v.count*2);
  g.computeBoundingBox();const span=g.boundingBox.getSize(V());
  for(let i=0;i<v.count;i++){
    let a=v.getZ(i),b=kind==='roofMesh'?v.getX(i):v.getY(i);
    if(kind==='tray')a=v.getX(i);
    if(kind==='wood'){
      const vertical=span.y>span.z;
      a=vertical?v.getZ(i):v.getY(i);b=vertical?v.getY(i):v.getZ(i);
    }
    uv[i*2]=a/period;uv[i*2+1]=b/period;
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
}

// The quadratic corner recedes by r/4 on the diagonal. Leave room for
// the 2.2 mm screw hole even at the minimum centre-to-edge distance (3 mm).
export function frameRadius(width,height,bolt){
  return Math.min(width,height)-bolt<7?4:7;
}

// Portable and low-detail cases have no STEP shell. Give each coplanar row one
// sheet, fixed to the case even when a slot is empty or a fan is moved off it.
function mountingSheets(geo,panel,shell,mesh,root,metal){
  const {D,H,W,tray}=geo,t=panel.sheet,rows=new Map();
  for(const a of geo.fans){
    if(a.panel==='aux')continue;
    const {origin,u,v,n}=a.surface;
    const normal=V(...n),face=V(...origin);
    // The SUP01 rear fan is outside; its opposite face meets the enclosure.
    if(a.exterior){face.addScaledVector(normal,a.thickness);normal.negate()}
    const d=face.dot(normal);
    // Vertical carriers need separate bolt rails per column. Horizontal
    // carriers already share one full-width perforated sheet.
    const column=Math.abs(n[1])<.98?dot(origin,v).toFixed(5):'';
    const key=a.panel+':'+d.toFixed(5)+':'+column;
    if(!rows.has(key))rows.set(key,{axis:a.panel,normal,d,u:V(...u),v:a.exterior?V(...v).negate():V(...v),slots:[]});
    rows.get(key).slots.push(a);
  }
  for(const {axis,normal:n,d,u,v,slots} of rows.values()){
    const basis=new T.Matrix4().makeBasis(u,v,n);
    const place=(g,x,y,z,vent=false)=>{
      if(vent)panelUV(g,'tray',12*panel.pitch);
      const p=u.clone().multiplyScalar(x).addScaledVector(v,y).addScaledVector(n,z);
      const m=mesh(root,g,...p.toArray(),vent?0x626b77:metal,true,vent?{map:grille,metalness:.46,roughness:.51}:{});
      m.quaternion.setFromRotationMatrix(basis);
    };
    const plate=(x,y,z,w,h,depth,vent=false)=>place(new T.BoxGeometry(w,h,depth),x,y,z,vent);
    const sheet=shape=>new T.ExtrudeGeometry(shape,{depth:t,bevelEnabled:false,curveSegments:24});
    if(Math.abs(n.y)>.98){
      const top=n.y<0,shroud=axis==='bottom'&&geo.floor>20;
      // Stop the cover at a short PSU compartment (V100, 217) or before a
      // front-mounted supply (207). Flux has a second row under the cover.
      let end=D-5;
      if(shroud){
        if(!geo.fans.some(a=>a.panel==='floor'))end=Math.min(end,geo.psu.size[0]);
        for(const a of geo.fans)if(a.panel==='front')end=Math.min(end,a.surface.origin[0]-a.dimensions[2]-2);
        const supply=geo.supply;
        if(supply&&supply.p[0]>D/2&&supply.p[1]+supply.size[1]/2>d-t)
          end=Math.min(end,supply.p[0]-supply.size[0]/2-2);
      }
      // A tilted floor uses the same normal as its fan frames. Project the
      // enclosure edges onto that plane instead of flattening the row.
      let near=n.z?Math.max(5,Math.min(tray,...slots.map(a=>a.surface.origin[2]-a.dimensions[1]/2-5))):5;
      // On a recessed roof (217), the board rises past the mounting plane.
      const board=geo.board;
      if(top&&board.p[1]+board.size[1]/2>-d)
        near=Math.max(near,Math.min(board.p[2]+board.size[2]/2+1,...slots.map(a=>a.surface.base[2]-a.size[2]/2)));
      // VM/VMD have a recessed roof alongside the upper rear exhaust.
      let far=W-5;
      if(top)for(const a of geo.fans){
        if(a.panel==='rear'&&a.surface.base[1]+a.size[1]/2>-d&&a.surface.base[2]-a.size[2]/2>Math.max(...slots.map(b=>b.surface.base[2]+b.size[2]/2)))
          far=Math.min(far,a.surface.base[2]-a.size[2]/2-1);
      }
      const span=(far-near)/Math.abs(v.z);
      const center=((near+far)/2-n.z*d)/v.z;
      const x=(end+5)/2,w=end-5;
      // Match the clipped front corner of the panoramic case-body footprint.
      const cut=shell?.family==='hyte'?Math.min(84,W*.28,D*.18):shell?.family==='king'?Math.min(53,W*.17):0;
      if(cut){
        const outline=new T.Shape();
        outline.moveTo(5,near/v.z);outline.lineTo(end,near/v.z);
        outline.lineTo(end,(far-cut)/v.z);
        if(shell.family==='king')for(let j=1;j<12;j++){
          const angle=j*pi/24;
          outline.lineTo(end-cut+cut*Math.cos(angle),(far-cut+cut*Math.sin(angle))/v.z);
        }
        outline.lineTo(end-cut,far/v.z);
        outline.lineTo(5,far/v.z);outline.closePath();
        place(sheet(outline),0,0,d-t,true);
      }else plate(x,center,d-t/2,w,span,t,true);
      // Fold only the perimeter down to the chassis rim. No solid pedestals
      // below individual fans; the space under a PSU cover stays open.
      if(!shell&&shroud&&d>t+4)plate(end-t/2,center,(4+d-t)/2,t,span,d-t-4);
      if(!shell)for(const sign of [-1,1]){
        const edge=center+sign*(span-t)/2;
        const gap=(n.y*d+v.y*edge-(top?H-4:4))/n.y-t;
        if(gap>0){
          const fold=shroud?Math.min(6,gap):gap;
          plate(x,edge,d-t-fold/2,w,t,fold);
          if(!shroud&&!n.z)plate(x+sign*(w-t)/2,center,d-t-gap/2,t,span-2*t,gap);
        }
      }
    }else{
      // Leave the intake open behind the exterior grille. A continuous rail
      // along each row edge reaches all bolt lines, including mixed diameters.
      const extent=(dir,i)=>{
        const centers=slots.map(a=>dot(a.surface.origin,dir.toArray()));
        return [Math.min(...slots.map((a,j)=>centers[j]-a.dimensions[i]/2)),
          Math.max(...slots.map((a,j)=>centers[j]+a.dimensions[i]/2))];
      };
      const [start,end]=extent(u,0),[y0,y1]=extent(v,1);
      // CAD slots can extend past the nominal frame. Keep the same 4 mm
      // strip of metal around each bolt at both ends of its travel.
      const stops=slots.flatMap(a=>a.surface.rails??[]);
      const x0=Math.min(start,Math.min(...stops)-4),x1=Math.max(end,Math.max(...stops)+4);
      const x=(x0+x1)/2,w=x1-x0;
      if(axis==='rear'&&!shell){
        // Tie the carrier to the rear posts where there is no exterior grille.
        plate(x,v.z*W/2,Math.min(0,d-t)-t/2,w,W-12,t,true);
      }
      // Narrow returns on the two edges connect the fan carrier to the skin.
      const wall=n.x<0?(slots[0].exterior?0:-D):n.z<0?-W:0;
      const gap=d-wall-t;
      for(const sign of [-1,1]){
        const edge=sign<0?y0:y1;
        const rail=Math.max(...slots.map(a=>sign*(edge-dot(a.surface.origin,v.toArray()))-a.surface.bolt/2+4));
        if(rail>0)plate(x,edge-sign*rail/2,d-t/2,w,rail,t);
        if(gap>0){
          // APNX upper fans sit behind the side row. End the fold below
          // their frames while keeping the full rail on the mounting face.
          let stop=x1;
          if(axis==='side'&&u.y===1&&n.z===1)for(const a of geo.fans){
            if(a.panel==='upper'&&Math.abs(-edge-a.surface.base[0])<=a.size[0]/2+t)
              stop=Math.min(stop,a.surface.base[1]-a.size[1]/2-1);
          }
          if(stop>x0)plate((x0+stop)/2,edge-sign*t/2,d-t-gap/2,stop-x0,t,gap);
        }
      }
    }
  }
}
const labels = new Map();
function word(text,ink='#e6eef4') {
  const id=ink+':'+text;
  if (labels.size > 72 && !labels.has(id)) {
    const key = labels.keys().next().value;
    labels.get(key).dispose();
    labels.delete(key);
  }
  if (!labels.has(id))
    labels.set(
      id,
      texture(
        (c, w, h) => {
          c.fillStyle = ink;
          c.font = 'bold 76px Arial';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(text, w / 2, h / 2, w - 4);
        },
        768,
        100,
      ),
    );
  return labels.get(id);
}

// Local axes: rear to front, floor to roof, motherboard to open side, in mm.
export function chassis(s, focus, slot,studio=false,redraw=()=>{},budget=budgets.high) {
  let section = 'case';
  let display;
  const detail = s.detail ?? 1,
    bladeDetail = Math.min(detail,budget.blade),
    product = db.case[s.case],
    card = db.gpu[s.gpu],
    cool = db.cooler[s.cooler],
    mother = db.board[s.board],
    memory = db.ram[s.ram],
    power = db.psu[s.psu];
  const design = s.design,
    geo = layout(s),
    rotors = [];
  const panel=parameters(s,'case'),cpu=parameters(s,'cooler'),gpu=parameters(s,'gpu');
  const root = new T.Group(),
    buckets = new Map(),
    anchors = [];
  const { depth: D, height: H, width: W } = db.case[s.case],
    Z = W / 2;
  const metal = 0x313b49,
    edge = 0x596674,
    black = 0x0c1016,
    gray = 0x1c222b,
    board = 0x141b23;
  function mesh(parent, geom, x, y, z, color, lit = true, opts = {}) {
    const layer=section==='case'&&opts.transparent&&opts.opacity<.45&&!opts.map?'glass':section;
    if(studio&&lit){
      const [metalness,roughness]=section==='wires'?[.01,.72]:color===board?[.08,.61]:
        color===black?[.01,.84]:color===edge?[.81,.28]:section==='other'?[.04,.47]:color===metal?[.61,.36]:[.33,.44];
      opts={metalness,roughness,...opts};
      if(layer==='glass'){
        // One air/glass interface per box. Keep decals behind the pane and
        // let opaque geometry occlude it without writing a second depth layer.
        opts={...opts,metalness:.09,roughness:.105,side:T.FrontSide,depthWrite:false,
          opacity:Math.min(.1,opts.opacity*.78)};
        color=0x82b1c7;
      }
      if(color===black)color=0x101319;
      if(color===gray)color=0x252930;
      if(color===metal)color=0x424853;
    }
    const key = JSON.stringify([layer,color, lit, opts.map?.uuid, opts.opacity, opts.blending, opts.metalness, opts.roughness, opts.alphaTest, opts.transparent, opts.depthWrite]);
    if (!buckets.has(key))
      buckets.set(key, {
        section:layer,material: lit
          ? new T.MeshStandardMaterial({
              color,
              metalness: s.twin?.studio?(color===black||color===board?.09:.68):.38,
              roughness: s.twin?.studio?(opts.transparent?.13:color===metal?.32:.52):.54,
              side: T.DoubleSide,
              ...opts,
            })
          : new T.MeshBasicMaterial({ color, side: T.DoubleSide, ...opts }),
        parts: [],
      });
    const item = new T.Mesh(geom, buckets.get(key).material);
    item.position.set(x, y, z);
    parent.add(item);
    if (!focus || focus === section) buckets.get(key).parts.push(item);
    return item;
  }
  const box = (x, y, z, w, h, d, color = gray, r = 0, p = root, lit = true) =>
    mesh(
      p,
      r && detail ? new RoundedBoxGeometry(w, h, d, detail, r) : new T.BoxGeometry(w, h, d),
      x,
      y,
      z,
      color,
      lit,
    );
  function imported(parent,record,size,center,color){
    if(!record.skin)return mesh(parent,geometryFor(record.mesh,size),...center,color);
    const group=new T.Group();parent.add(group);group.position.set(...center);
    for(const {geom,pbr:[r,g,b,opacity,metalness,roughness],png} of surfaceParts(record.mesh,size,record.skin)){
      const opts={opacity,transparent:opacity<1,depthWrite:opacity===1,metalness,roughness};
      if(png){const map=new T.TextureLoader().load('data:image/png;base64,'+png,redraw);
        map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;opts.map=map;}
      const part=mesh(group,geom,0,0,0,new T.Color(r,g,b),true,opts);
      if(opts.map)part.material.addEventListener('dispose',()=>opts.map.dispose());
    }
    return group;
  }
  const custom = (part, b, color) => {
    if (!part?.custom?.mesh) return false;
    imported(root,part.custom,b.size,b.p,color);
    return true;
  };
  const plane = (x, y, z, w, h, map, p = root) =>
    mesh(p, new T.PlaneGeometry(w, h), x, y, z, 0xffffff, false, {
      map,
      transparent: true,
      depthWrite: false,
    });
  const disc = (p, x, y, z, r, d, col) => {
    const m = mesh(p, new T.CylinderGeometry(r, r, d, r<5?12:48), x, y, z, col);
    m.rotation.x = pi / 2;
    return m;
  };
  const ring = (p, r, t, z, col, lit = false) => mesh(p, new T.TorusGeometry(r, t, 6, 72), 0, 0, z, col, lit);
  function tube(points, radius, color = black, lit = true) {
    mesh(
      root,
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((q) => V(...q))), 32, radius, 7),
      0,
      0,
      0,
      color,
      lit,
    );
  }
  function fan(x, y, z, size, axis, dir, key, neutral = false, paired = false, look = null) {
    if (focus && focus !== section) return;
    const id=s.fans[key]?.model,spec=db.fan[id],
      bladeSpec=spec?parameters(s,'fan',id):base('fan',{size,name:'',blades:look?.blades??9}),
      count=bladeSpec.blades,hub=spec?bladeSpec.hub/2:size*(look?.family==='founders'?.115:.16);
    if(look)Object.assign(bladeSpec,{rim:Math.min(1.45,size*.022),tip:.48,reverse:dir<0,
      sweep:look.family==='founders'?34:24,chord:size*.26,root:42,end:19,skin:.68});
    const p = new T.Group();
    root.add(p);
    p.position.set(x, y, z);
    if (axis === 'x') p.rotation.y = pi / 2;
    if (axis === 'y') p.rotation.x = look&&!look.up ? pi / 2 : -pi / 2;
    const socket=geo.fans.find(a=>a.key===key);
    if(socket){
      const {u,v,n,rotation}=socket.surface;
      p.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(...v).negate(),V(...u),V(...n)));
      p.rotateZ(rotation*pi/180);
    }
    // Struts lie on the downstream side of a conventional axial fan.
    const inward=1;
    if(spec && dir*inward*(bladeSpec.reverse?-1:1)>0)p.rotateY(pi);
    const accent = neutral || !design.rgb ? '#93afc2' : !dir ? '#394451' : dir > 0 ? cold : hot;
    const R = size*.5-bladeSpec.rim;
    if (key && !paired) anchors.push({ key, point: V(x, y, z), axis, dir, R,section,quaternion:p.quaternion.clone() });
    if (!dir && focus !== 'fan') {
      ring(p, R, 1, 0, accent);
      return;
    }
    if (spec?.custom?.mesh) {
      imported(p,spec.custom,[size,size,spec.thick??24],[0,0,0],metal);
      return;
    }
    p.scale.z = (look?.depth ?? spec?.thick ?? 24) / 24;
    const frame = look ? (look.white?0xd9dcdf:0x18191e) : neutral
      ? metal
      : /noctua/i.test(spec?.name) && !/black|redux/i.test(spec.name)
        ? 0xc8ae8e
        : gray;
    if(spec&&detail){
      const across=spec.frameWidth??size,a=(axis==='y'?size:across)/2,b=(axis==='y'?across:size)/2;
      const r=frameRadius(size,across,bladeSpec.bolt);
      const shape=new T.Shape();shape.moveTo(-a+r,-b);
      shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
      shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
      shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
      shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
      const cut=(x,y,radius)=>{const path=new T.Path();path.absarc(x,y,radius,0,2*pi,true);shape.holes.push(path)};
      cut(0,0,R);
      for(const x of [-1,1])for(const y of [-1,1]){
        const u=x*bladeSpec.bolt/2,v=y*bladeSpec.bolt/2;cut(u,v,2.2);
        if(!focus)for(const face of [-1,1]){
          disc(p,u,v,12*face,5.8,.6,black);
          disc(p,u,v,12.45*face,3.5,.7,edge);
          disc(p,u,v,12.84*face,1.67,.15,black);
        }
      }
      mesh(p,new T.ExtrudeGeometry(shape,{depth:24,bevelEnabled:false,curveSegments:32}),0,0,-12,frame);
    }else if(section!=='gpu')for (const side of [-1, 1]) {
      const t=bladeSpec.rim,across=spec?.frameWidth??size,w=axis==='y'?size:across,h=axis==='y'?across:size;
      box(side * (w / 2 - t/2), 0, 0, t, h, 24, frame, 1, p);
      box(0, side * (h/2 - t/2), 0, w, t, 24, frame, 1, p);
      for (const b of [-1, 1]) {
        const u = side * (spec?bladeSpec.bolt/2:size*.43),v=b*Math.abs(u);
        const pad=new T.Shape();pad.absarc(0,0,7.4,0,2*pi,false);const hole=new T.Path();hole.absarc(0,0,2.2,0,2*pi,true);pad.holes.push(hole);
        mesh(p,new T.ExtrudeGeometry(pad,{depth:24,bevelEnabled:false,curveSegments:8}),u,v,-12,frame);
        if(!focus){disc(p, u, v, 11, 3.1, 2, edge);disc(p, u, v, 12, 1.65, 1, black);}
        box(u*.876,v*.876,0,18,4,20,frame,0,p).rotation.z=b*side*pi/4;
      }
    }
    for (let i=0;i<4;i++){
      const a=i*pi/2+.65;
      box(R*.52*Math.cos(a),R*.52*Math.sin(a),-10.5,R,i?4:6,2.5,frame,0,p).rotation.z=a+.24;
    }
    disc(p,0,0,0,hub,21,black);disc(p,0,0,10.5,hub*.94,2,gray);ring(p,hub*.86,.5,11.6,edge,true);
    if(spec&&detail){
      disc(p,0,0,-11,hub,1.6,frame);
      disc(p,0,0,-11.91,hub*.83,.25,black);
      ring(p,hub*.76,.48,-12.08,edge,true);
      disc(p,0,0,-12.1,hub*.24,.28,metal);
    }
    if(look){
      disc(p,0,0,11.65,hub*.84,.35,look.white?0x6c737a:0x14161b);
      if(look.hub)plane(0,0,11.96,hub*(look.hub.length>4?1.9:4.85),hub*.70,word(look.hub),p);
      if(['strix','astral','tuf','founders','nitro'].includes(look.family))ring(p,R-.52,.65,0,frame,true);
    }
    if(spec&&detail)plane(0,0,11.8,hub*1.45,hub*.41,word(spec.name.split(' ')[0].toUpperCase()),p);
    if(spec?.ring)ring(p,R-bladeSpec.tip-.5,.75,0,gray,true);
    const blades = [];
    for (let i = 0; i < count; i++) {
      const verts = [],
        ids = [];
      const rows=[5,10,16][bladeDetail],cols=[3,5,9][bladeDetail],step=cols+1,N=(rows+1)*step;
      const quad=(a,b,c,d)=>ids.push(a,b,c,a,c,d);
      for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
        const u=j/rows,v=k/cols,t=side*N+j*step+k,
         pitch=(bladeSpec.root*(1-u)+bladeSpec.end*u)*pi/180,
         r=hub*.97+(R-bladeSpec.tip-hub*.97)*u,
         chord=Math.min(bladeSpec.chord*(.55+.45*u+.22*Math.sin(u*pi)),r*5.9/count/Math.cos(pitch),.72*(spec?.thick??24)/Math.sin(pitch)),
         a=2*pi*i/count+(bladeSpec.reverse?-1:1)*(bladeSpec.sweep*pi/180*u*u+chord*(v-.5)*Math.cos(pitch)/r),
         z=chord*((v-.5)*Math.sin(pitch)+.01*bladeSpec.camber*Math.sin(pi*v))+(side-.5)*bladeSpec.skin*(.18+.82*Math.sin(pi*v));
        verts.push(r*Math.cos(a),r*Math.sin(a),z*24/(spec?.thick??24));
        if(j<rows&&k<cols){if(side)quad(t,t+step,t+step+1,t+1);else quad(t,t+1,t+step+1,t+step);}
        if(!side&&j<rows&&k===0)quad(t,t+step,t+step+N,t+N);
        if(!side&&j<rows&&k===cols)quad(t,t+N,t+step+N,t+step);
        if(!side&&k<cols&&j===0)quad(t,t+N,t+1+N,t+1);
        if(!side&&k<cols&&j===rows)quad(t,t+1,t+1+N,t+N);
      }
      const blade = new T.BufferGeometry();
      blade.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      blade.setIndex(bladeSpec.reverse?ids.reverse():ids);
      blade.computeVertexNormals();
      blades.push(blade);
    }
    const rotor = new T.Mesh(
      mergeGeometries(blades),
      new T.MeshStandardMaterial({
        color: look ? (look.white?0xd2d7dd:look.family==='hellhound'?0x5c7fc9:0x2c2f37) : frame === 0xc8ae8e ? 0x805039 : spec?.rgb?0xaac5d3:0x434b55,
        roughness:.33,metalness:.09,
        side: T.DoubleSide,
      }),
    );
    if (!focus || focus === section) rotors.push({ rotor, p, key, count, dir: spec?s.fans[key]?.spin??1:dir,section });
    if(look){
      // A recessed cylindrical wall keeps the fin stack behind the rotor.
      mesh(p,new T.CylinderGeometry(R+.2,R+.2,21.6,56,1,true),0,0,0,frame).rotation.x=pi/2;
      return;
    }
    if(!spec||!detail)mesh(p,new T.CylinderGeometry(R,R,22,60,1,true),0,0,0,frame).rotation.x=pi/2;
    for (const sign of [-1, 1]) {
      ring(p, R+.72, .88, 11.52 * sign, frame, true);
      if(spec?.rgb&&design.rgb)ring(p,R+1,.63,12.25*sign,0x84dbe8);
      if (spec?.rgb && design.rgb && detail && !focus)
        mesh(p, new T.PlaneGeometry(2.92 * R, 2.92 * R), 0, 0, sign * 13, accent, false, {
          map: halo,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          opacity:.23,
        });
    }
    if(!spec)disc(p, 0, 0, 11, 4, 1, edge);
  }
  // Enclosure, rails, motherboard tray and ventilated power supply shroud.
  const floor = geo.floor,
    gpuY = geo.gpu.p[1];
  const cad=product.step&&detail>0,caseMesh = cad||custom(product, { size: [D, H, W], p: [D / 2, H / 2, Z] }, metal);
  if(cad&&(!focus||focus==='case'))for(const [key,g] of enclosureCAD(design.glass,panel.glassMM,geo.occupied.some(a=>a.panel==='side'),product.assembly)){
    const window=key==='glass'||key==='front';
    if(key==='roofMesh'||key==='intakeMesh'||key==='wood'){
      const wood=key==='wood';
      panelUV(g,key,wood?112:8*panel.pitch);
      mesh(root,g,0,0,0,wood?0xf4cb9a:0x5a687b,true,{map:wood?timber:grille,metalness:wood?.02:.45,roughness:wood?.67:.49});
      continue;
    }
      mesh(root,g,0,0,0,window?0xaad6ee:({steel:metal,edge:0x454f5d,wood:0x996037,light:design.rgb?0x44e4ec:edge,trim:gray,drivePlates:gray})[key],key!=='light'||!design.rgb,window?{transparent:true,depthWrite:false,opacity:product.assembly==='a3'?.22:key==='glass'?.06:.14}:{});
  }
  if(cad&&!focus&&['vmd','d207'].includes(product.assembly)){
    // STEP bodies 274 and 112 locate the glass. Active area uses the published
    // diagonal and aspect ratio; the display shows the fast model, not telemetry.
    const front=product.assembly==='d207',w=front?1600:1920,h=front?720:462;
    const scale=(front?6:9.2)*25.4/Math.hypot(w,h);
    const map=texture(()=>{},w,h),screen=front?plane(453.65,59.27,107.33,w*scale,h*scale,map):plane(171.93,352.3,153.95,w*scale,h*scale,map);
    if(front)screen.rotation.y=pi/2;
    screen.material.toneMapped=false;screen.material.addEventListener('dispose',()=>map.dispose());
    display=r=>{
      const c=map.image.getContext('2d');
      c.fillStyle='#071220';c.fillRect(0,0,w,h);
      c.fillStyle='#b2d2e7';c.font=`600 ${Math.round(h*.115)}px Arial`;c.textAlign='center';
      c.fillText('AIRFLOW STUDIO   /   TAHMİN',w/2,h*.18);
      for(const [i,label,value,color] of [[0,'CPU',r.cpuT,'#55efdf'],[1,'GPU',r.gpuT,'#ffc478']]){
        const x=w*(.25+.5*i);
        c.fillStyle=color;c.font=`bold ${Math.round(h*.36)}px Arial`;c.fillText(`${Math.round(value)}°C`,x,h*.62);
        c.font=`bold ${Math.round(h*.16)}px Arial`;c.fillText(label,x,h*.86);
        c.fillRect(x-w*.185,h*.93,w*.37,6);
      }
      map.needsUpdate=true;
    };
  }
  if(cad&&design.rgb&&s.twin&&(!focus||focus==='case')){
    if(product.assembly==='inf217')for(const y of [145.45,358.55]){
      const bezel=new T.Group();bezel.rotation.y=pi/2;bezel.position.set(481.5,y,119);root.add(bezel);
      for(let i=0;i<6;i++)ring(bezel,83-6*i,i?1:1.65,0,[0x91f8ff,0x38ccea,0x2986c1,0x255893,0x223c65,0x1c2c4b][i]);
    }
    if(!product.assembly)for(const y of [30.6,459.2]){
      const color=y<100?0x35e0ff:0x998aff;
      box(237,y,289.9,466,1.65,1.2,color,0,root,false);
      box(477.6,y,175,1.2,1.65,218,color,0,root,false);
    }
  }
  const shell=!caseMesh&&caseStyle(product,s.case);
  if(shell&&(!focus||focus==='case')){
    // The archived Meshify grille has inward folds. Keep the faceted skin
    // outside the front rail; its vertices are already in chassis coordinates.
    const skin=(parent,g,...args)=>{
      if(shell.family==='meshify'&&g.type==='BufferGeometry'&&args[0]===0){
        const pos=g.attributes.position;
        for(let i=0;i<pos.count;i++)if(pos.getX(i)>D-10)pos.setX(i,Math.max(D-1,pos.getX(i)));
        g.computeVertexNormals();
      }
      return mesh(parent,g,...args);
    };
    caseBody({product,style:shell,design,panel,geo,root,mesh:skin,box,disc,plane,word,texture,timber,detail});
  }
  if (!caseMesh && s.case !== 'open' && (!focus||focus==='case')) {
    if(!shell)box(D / 2, H / 2, panel.sheet/2, D, H, panel.sheet, gray);
    mountingSheets(geo,panel,shell,mesh,root,metal);
    if(detail){
      if(!shell)for(let j=0;j<(H<350?4:7);j++){
        const y=floor+16+j*20.32;
        if(geo.fans.some(a=>a.panel==='bottom'&&y-9<a.surface.origin[1]))continue;
        box(5,y,geo.tray+80,3,17,116,metal,1);
        for(let h=0;h<12;h++)box(7,y,geo.tray+33+8*h,1,11,4,black);
        disc(root,7,y,geo.tray+142,3,2,edge);
      }
      if(!shell)for(let j=0;j<3;j++)box(D-65-j*17,H-1,W-28,12,3,6,black,1);
      if(!shell)for(let i=0;i<3;i++)box(D*.63,H*.25+i*H*.23,geo.tray+5,24,54,5,black,2);
    }
    if(!shell){
    if (geo.tray) box((D - 155) / 2, H / 2, geo.tray, D - 155, H - 12, 5, gray, 2);
    for (const y of [4, H - 4]) {
      for (const z of [9, W - 6]) box(D / 2, y, z, D, 9, 12, metal, 2);
      for (const x of [5, D - 5]) box(x, y, Z, 10, 9, W, edge, 2);
    }
    for (const x of [5, D - 5])
      for (const z of [10, W - 6]) {
        box(x, H / 2, z, 10, H, 11, metal, 2);
        box(x - 2, H / 2, z + 5, 1, H - 4, 1, edge);
        for (const y of [6, H - 6]) disc(root, x, y, z + 6, 2.5, 2, black);
      }
    for (const x of [32, D - 32]) for (const z of [25, W - 25]) box(x, -5, z, 42, 14, 36, gray, 3);
    }
  }
  const sideFront=panelTable(s)?sideIntake(s):sidePanel(s);
  if (!shell && !caseMesh && product.origin && detail) {
    if (/North|Wood|Lancool 217/i.test(product.name))
      for (let i = 0; i < 17; i++) box(D + 6, H / 2, 12 + (i * (W - 24)) / 16, 10, H - 16, 6, 0x95603d, 1);
    else if (product.panel === 'mesh'&&!sideFront&&(!focus||focus==='case')){
      const pore=texture((c,w)=>{c.fillStyle='#fff';c.fillRect(0,0,w,w);c.globalCompositeOperation='destination-out';
        c.beginPath();c.arc(w/2,w/2,w*.5*panel.hole/panel.pitch,0,2*pi);c.fill()},64,64);
      pore.wrapS=pore.wrapT=T.RepeatWrapping;pore.repeat.set((W-12)/panel.pitch,(H-14)/panel.pitch);
      const skin=mesh(root,new T.BoxGeometry(panel.sheet,H-14,W-12),D-panel.sheet/2,H/2,Z,0x66798e,true,
        {map:pore,transparent:true,depthWrite:false});
      skin.material.addEventListener('dispose',()=>pore.dispose());
    }
    if (/rgb|evo|y70/i.test(product.name) && design.rgb)
      for (const y of [10, H - 10]) box(D / 2, y, W, D - 14, 2, 2, 0x5af4e6, 0, root, false);
    if (detail === 2&&!geo.fans.some(a=>a.panel==='top'))
      for (let i = 0; i < 22; i++) box(D / 2, H, 12 + (i * (W - 24)) / 21, D - 20, 1, 2, metal);
  }
  if (!shell && !caseMesh && (closed(s) || sideFront))
    mesh(root, new T.BoxGeometry(4, H, W), D, H / 2, Z, product.shroud?0xaad6ee:metal, true, {
      transparent: true,
      opacity: product.shroud ? 0.14 : closed(s) ? 0.92 : 0.25,
    });
  if (!shell && !caseMesh && !design.glass && s.case !== 'open')
    mesh(root, new T.BoxGeometry(D, H, panel.glassMM), D / 2, H / 2, W-panel.glassMM/2, 0x8accee, true, {
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
    });
  if (!power) {if(!caseMesh&&!shell)box(...geo.psu.p, geo.psu.size[0] - 10, floor, W - 12, board, 4);}
  else {
    section = 'psu';
    const b = geo.supply,
      [x, y, z] = b.p,
      [l, h, w] = b.size;
    if (!custom(power, b, gray)) {
      if(s.twin&&detail===2){
        // Generic PSU internals exposed by the clipping plane.
        for(const sign of [-1,1]){
          box(x+sign*(l/2-1),y,z,2,h,w,black);
          box(x,y,z+sign*(w/2-1),l, h,2,black);
        }
        box(x,y-h/2+1,z,l,2,w,black);
        const base=y-h/2+7;
        box(x,base,z,l-9,2,w-9,0x214238);
        box(x,base+13,z,l*.24,24,w*.28,0xb7823d,2);
        for(let i=0;i<4;i++)disc(root,x-l*.32,base+13,z+w*(i-1.5)*.18,Math.min(9,w*.08),25,0x48596c).rotation.x=0;
        for(let i=0;i<9;i++)box(x+l*(.15+i*.03),base+15,z,1.5,28,w*.63,edge);
      }else box(x, y, z, l, h, w, black, 4);
      plane(x, y, z + w / 2 + 1, l * 0.9, h * 0.8, holes);
      box(x, y, z + w / 2 + 2, l * 0.75, h * 0.45, 3, metal, 1);
      plane(x, y, z + w / 2 + 4, l * 0.65, 14, word(power.watts + ' W'));
      if (detail) fan(x, y + h / 2 - 12, z, Math.min(l, w) - 12, 'y', 1, null, true);
    }
    section = 'case';
  }
  if (!shell && !caseMesh && !power && floor > 20 && s.case !== 'psu') {
    box(D / 2, floor, W - 5, D - 12, 2, 2, edge);
    plane(D * 0.71, floor * 0.52, W - 5, D * 0.43, floor * 0.55, holes);
    for (let i = 0; i < 26; i++)
      box(20 + i * 5, floor * 0.5, W - 5, 2.4, floor * 0.52, 2, black).rotation.z = -0.27;
    if(!geo.fans.some(a=>a.panel==='bottom'))
      for (let j = 0; j < 16; j++) box(160, floor + 1, 28 + j * 9, 258, 1, 4, black);
  }
  const [cx, cy] = geo.cpu.p;
  section = 'board';
  if (!custom(mother, geo.board, board)) {
    box(...geo.board.p, ...geo.board.size, board, 4);
    if (mother) {
      const [x, y] = geo.board.p,
        [w, h] = geo.board.size;
      for (let i = 0; i < (mother.slots || 2); i++)
        box(x + w / 2 - 12 - i * 11, y + h * 0.21, geo.tray + 20, 7, Math.min(118, h * 0.56), 7, metal);
      for (let i = 0; i < (h > 200 ? 3 : 1); i++)
        box(x, y - h * 0.18 - 30 * i, geo.tray + 21, w * 0.57, 8, 8, edge, 1);
      box(x - 22, y + h * 0.18, geo.tray + 22, 55, 55, 8, metal, 2);
      if(detail===2){
        for(let i=0;i<10;i++){
          box(x-w*.3+i*13,y+h*.42,geo.tray+23,10,11,8,0x373533,1);
          disc(root,x-w*.3+i*13,y+h*.37,geo.tray+22,3.2,8,0x858d94);
        }
        for(let i=0;i<3;i++)box(x+w*.23,y-h*.31+i*14,geo.tray+20,12,10,4,black);
        for(const [thick,z,col] of [[1,18,board],[1.5,19.25,0x37455d],[3,21.5,0xb7bfc4],[.25,23.2,gray],[1.5,24.15,0xcc895c]])box(cx,cy,geo.tray+z,38,38,thick,col);
      }
      plane(x, y - h * 0.4, geo.tray + 27, w * 0.4, 13, word(mother.socket));
      if (detail === 2)
        for (let i = 0; i < 36; i++)
          box(x - w * 0.4 + i * 3, y - h * 0.34, geo.tray + 19, 1, 25, 1, 0x817354);
    }
    if (!mother&&!shell)
      for (let i = 0; i < 15; i++) {
        box(137 + i * 8, H - 46, geo.tray + 22, 5, 57, 9, metal);
        box(15, gpuY - 67 + i * 9, geo.tray + 54, 8, 5, 86, edge);
        box(15, gpuY - 67 + i * 9, geo.tray + 54, 9, 3, 80, black);
      }
    if(detail&&shell){
      const {p:[bx,by],size:[bw,bh]}=geo.board,z=geo.tray;
      const lower=by-bh/2,upper=by+bh/2;
      for(const x of [bx-bw/2+9,bx+bw/2-9])for(const y of [lower+9,by,upper-9]){
        disc(root,x,y,z+18,3.4,1.5,edge);disc(root,x,y,z+19,1.75,.65,black);
      }
      for(const x of [bx-.22*bw,bx+.19*bw]){
        box(x,upper-17,z+21,Math.min(bw*.35,79),19,7,gray,1);
        for(let i=0;i<6;i++)box(x,upper-23+i*2.3,z+25,Math.min(67,bw*.29),.9,1,metal);
      }
      for(let i=0;i<3;i++){
        const y=lower+23+i*32;
        if(y>gpuY-geo.gpu.size[1]/2-10)break;
        box(bx-19,y,z+20,bw*.53,9,5,metal,1);
        box(bx-19,y,z+23,bw*.49,2.7,2,black);
        box(bx+bw*.29,y,z+20,32,17,6,gray,1);
        for(let j=0;j<7;j++)box(bx+bw*.29-12+j*4,y,z+24,1,13,2,edge);
      }
      if(!mother){
        const u=bx+bw*.412;
        for(let i=0;i<8;i++){
          box(u,lower+30+i*13,z+20,13,9,6,gray,1);
          box(u,lower+30+i*13,z+23,8,3,1,black);
        }
        for(let i=0;i<12;i++)disc(root,bx-bw*.35+i*11,upper-38,z+21,3.4,7,0x646771);
      }
    }
    box(...geo.vrm.p, ...geo.vrm.size, metal, 5);
    for (let i = 0; i < 8; i++) box(48, geo.vrm.p[1] + 20 + i * 5, geo.tray + 71, 44, 2, 2, black);
  }
  section = 'ram';
  for (const [i, b] of geo.ram.entries()) {
    if (custom(memory, b, metal)) continue;
    const [x, y, z] = b.p,
      top = z + b.size[2] / 2;
    if(s.twin&&detail===2){
      box(x,y,z,1.6,b.size[1],b.size[2],board);
      for(const side of [-1,1]){
        for(let j=0;j<8;j++)box(x+side*1.75,y-43+j*12,z,1.9,9,13,black);
        box(x+side*3.3,y,z+2,1,b.size[1]-2,b.size[2]-6,metal);
        for(let j=0;j<48;j++)box(x+side*.88,y-49+j*2.08,z-b.size[2]/2+2,.14,1.3,4,0xc49c52);
      }
    }else box(x, y, z, ...b.size, black, 1);
    box(x, y, top - 2, 6, 106, 4, edge, 1);
    if (design.rgb) box(x, y, top, 3, 94, 2, i % 2 ? 0x9ce9f7 : 0x506773, 0, root, false);
    if (detail === 2&&!s.twin) for (let j = 0; j < 8; j++) box(x + 4, y - 43 + j * 12, z, 2, 8, 16, metal);
  }
  section = 'wires';
  if(!focus)for(const [i,route] of wiring(geo,s.twin).entries()){
    if(i===0&&(card.connector==='none'||geo.gpuMount))continue;
    tube(route,s.twin.diameter/2,0x30333b);
  }
  if (detail && !focus&&!s.twin?.wires)
    for (let i = 0; i < 8; i++)
      tube(
        [
          [geo.board.size[0] + 4, cy + 24 - i * 4, geo.tray + 27],
          [geo.board.size[0] + 25, cy + 28 - i * 4, geo.tray + 79],
          [geo.board.size[0] + 45, cy + 23 - i * 4, geo.tray + 54],
          [geo.board.size[0] + 48, cy + 14 - i * 4, geo.tray + 10],
        ],
        2.4,
        gray,
      );
  if(!shell)for (let i = 0; i < 7; i++) box(103 + i * 23, gpuY - 59, 23, 16, 17, 8, metal, 1);
  const moveParts = (start, origin, position, scale, rotation, axis) => {
    const group = new T.Group();
    for (const child of root.children.slice(start)) {
      group.add(child);
      child.position.sub(V(...origin));
    }
    group.position.set(...position);
    group.scale.set(...scale);
    group.rotation[axis] = rotation;
    root.add(group);
  };
  section = 'cooler';
  const cpuStart = root.children.length;
  const cpuScale=dimensions=>{
    const size=[...geo.cpu.size];if(design.turn%180)[size[0],size[1]]=[size[1],size[0]];
    return size.map((v,i)=>v/dimensions[i]);
  };
  if (custom(cool, geo.cpu, metal)) {
  } else if (cool.type === 'aio') {
    disc(root, cx, cy, 59, 40, 64, metal);
    disc(root, cx, cy, 92, 38, 5, black);
    const arcticBlock=!!cool.drawingLength;
    if(arcticBlock&&detail){
      for(let i=0;i<28;i++){const a=i*pi/14;box(cx+31*Math.cos(a),cy+31*Math.sin(a),95,11,1.8,2,edge).rotation.z=a+.25;}
      disc(root,cx,cy,95,18,2,gray);
      for(const offset of [-10,10])disc(root,cx+48,cy+offset,72,7,22,gray);
      disc(root,cx,cy,28,25,4,0xc59264);
    }
    const pump = new T.Group();
    root.add(pump);
    pump.position.set(cx, cy, 95);
    ring(pump, 34, 2, 0, 0x65dce8);
    plane(cx, cy, 97, arcticBlock?31:47, 9, word(arcticBlock?'ARCTIC':'A I O'));
    moveParts(
      cpuStart,
      [cx, cy, 61],
      geo.cpu.p,
      cpuScale(arcticBlock?[95,80,70]:[80,80,70]),
      (design.turn * pi) / 180,
      'z',
    );
    for(const route of hoses(s,geo))tube(route,cpu.outer/2,0x232935);
  } else if (cool.tower !== 'flat' && cool.type === 'air') {
    const twin = cool.tower ? cool.tower === 'twin' : cool.fan_count === 2;
    const pack=finPack(cpu,'cooler',cool),w=pack.depth,L=(twin?2*w+25:w)+25,H=cool.depth??135,Y=cool.span??128;
    box(cx,cy,4,44,44,8,cpu.vapor?0xbd8151:metal,2);
    for (const x of twin ? [-L/2+w/2,-L/2+1.5*w+25] : [-12.5]) {
      const n=detail?cpu.fins:Math.min(12,cpu.fins);
      for (let i = 0; i < n; i++) box(cx+x,cy,H*.62+((i+.5)/n-.5)*pack.span,w,Y*.96,cpu.foil,cpu.metal==='Cu'?0xb9794c:i%3?0x8495a8:edge).rotation.y=cpu.angle*pi/180;
      for (let i=0;i<cpu.pipes;i++){
        const y=((i+.5)/cpu.pipes-.5)*Y*.83,X=x+(i%2?1:-1)*w*.17;
        tube([[cx,cy+y*.28,6],[cx+X*.88,cy+y*.92,H*.13],[cx+X,cy+y,H*.26],[cx+X,cy+y,H*.98]],cpu.pipeDia/2,0xb88b65);
        disc(root,cx+X,cy+y,H-2,cpu.pipeDia/2,4,0xc0a380);
      }
      fan(cx+x+w/2+12.5,cy,H*.59,Math.min(120,Y,H*.8),'x',1,null,true);
    }
    moveParts(
      cpuStart,
      [cx, cy, H/2],
      geo.cpu.p,
      cpuScale([L,Y,H]),
      (design.turn * pi) / 180,
      'z',
    );
  } else {
    const pack=finPack(cpu,'cooler',cool),w=cool.stackDepth??cool.span??120,h=cool.span??120,
      depth=cool.depth??135,fanDepth=cool.fanDepth??Math.min(24,depth*.32),top=depth-fanDepth;
    box(cx,cy,3,43,43,6,cpu.vapor?0xbd8151:metal,2);
    for(let i=0;i<cpu.fins;i++)box(cx,cy+((i+.5)/cpu.fins-.5)*pack.span,top-pack.depth/2,w*.96,cpu.foil,pack.depth,cpu.metal==='Cu'?0xb9794c:edge).rotation.z=cpu.angle*pi/180;
    for(let i=0;i<cpu.pipes;i++){
      const x=((i+.5)/cpu.pipes-.5)*w*.78;
      tube([[cx+x*.42,cy,4],[cx+x*.48,cy-h*.43,5],[cx+x,cy-h*.46,top*.62],[cx+x,cy+h*.46,top*.62]],cpu.pipeDia/2,0xb67a50);
    }
    const before=root.children.length;
    fan(cx,cy,depth-fanDepth/2,Math.min(w,h),'z',1,null,true);
    if(root.children.length>before)root.children[before].scale.z=fanDepth/24;
    moveParts(
      cpuStart,
      [cx, cy, depth/2],
      geo.cpu.p,
      cpuScale([w,h,depth]),
      (design.turn * pi) / 180,
      'z',
    );
  }
  // GPU, fin packs, backplate, power leads and illuminated edge.
  section = 'gpu';
  const len = geo.gpu.size[geo.frontCard?1:0],
    gpuStart = root.children.length;
  if (!focus||focus==='gpu') {
  const mount=geo.gpuMount,vertical=design.vertical&&!geo.frontCard,
    thick=mount?.size[1]??geo.gpu.size[geo.frontCard?0:vertical?2:1],breadth=mount?.size[2]??geo.gpu.size[vertical?1:2];
  let port=len*.635;
  if (s.mesh || card.custom?.mesh) {
    const [l, t, b] = geo.gpu.size;
    const custom = imported(root,s.mesh?s:card.custom,mount?.size??(geo.frontCard?[t,l,b]:design.vertical?[l,b,t]:[l,t,b]),geo.gpu.p,0x8296a7);
    if(geo.frontCard)custom.rotation.z=pi/2;
    else if (design.vertical) custom.rotation.x = mount?.rotationX??-pi/2;
  } else {
    port=cardBody({card,gpu,design,detail,len,thick,breadth,root,mesh,box,disc,fan,word,plane,tube,
      wired:!!s.twin?.wires,vertical});
    moveParts(gpuStart,[len/2,0,breadth/2],geo.gpu.p,[1,1,1],
      geo.frontCard?pi/2:mount?.rotationX??(vertical?-pi/2:0),geo.frontCard?'z':'x');
  }
  if(mount){
    for(const {p,size} of mount.support){
      const [x,y,z]=p,[w,h,d]=size;
      box(...p,...size,metal,1);
      if(detail&&w>32){
        for(const sign of [-1,1]){
          const u=x+sign*(w/2-8);
          disc(root,u,y,z+d/2,3.1,2,0xaeb9c4);
          box(u,y,z+d/2+1.1,3.7,.85,.3,black);
        }
        for(let i=-1;i<=1;i++)box(x+w*i*.2,y,z+d/2+.12,Math.min(19,w*.13),Math.min(2,h*.4),.3,black,.12);
      }
    }
    const [a,b,c]=mount.anchor;
    disc(root,a,b,c,5,9,edge).rotation.set(0,0,pi/2);
    const socket=mount.riser.at(-1);
    box(...socket,86,7,10,black,1).rotation.x=mount.rotationX+pi/2;
    if(!focus)section='wires';
    mount.ribbon.forEach((path,i)=>tube(path,mount.ribbonRadius,i%4?0x202832:0x414a56));
    if(mount.power.length>1){
      box(...mount.power[0],19,12,9,black,1).rotation.x=mount.rotationX+pi/2;
      const [px,py,pz]=mount.power.at(-1);
      if(!focus){
        box(px,py,(pz+geo.tray)/2,32,18,Math.abs(pz-geo.tray),metal,2);
        box(px,py,pz,25,12,3,black,1);
      }
      mount.leads.forEach((path,i)=>tube(path,mount.wireRadius,i%4?0x202832:0x414a56));
    }
  }
  section = 'wires';
  if(!mount&&detail&&!focus&&!s.twin?.wires&&!geo.frontCard&&card.connector!=='none'){
    const x=geo.gpu.p[0]+port-len/2,y=gpuY+(vertical?breadth/2:thick*.219),
      z=geo.gpu.p[2]+(vertical?-thick*.219:breadth/2),out=Math.max(z+3,Math.min(z+24,W-8));
    const lower=lowerClearance(geo,product.assembly);
    const returnY=lower?.y??Math.max(floor+14,gpuY-thick*.5-36);
    const through=lower?lower.room:!!shell&&(floor<=20||['torrent','ap201'].includes(shell.family)||/focus 2|z20/i.test(product.name));
    if(through&&!vertical)box(x+21,returnY,geo.tray+3,35,16,6,black,2);
    if(!through&&!vertical&&!lower)box(x+19,floor+1,Math.max(22,z-38),34,4,14,black,1);
    for(let i=0;i<6;i++){
      const u=x+(i-2.5)*3.1;
      if(lower&&!vertical){
        if(lower.room)tube(leadPath(geo,lower,u,y,z,out),1.46,i%2?0x292b32:0x33363c);
        continue;
      }
      tube(vertical?[[u,y,z],[u,y+16,z],[u+24,y+28,z-12],[u+56,y+19,geo.tray+19],[u+59,floor,geo.tray+12]]:
        [[u,y,z],[u,y+1,out],[u+6,y-23,out],[u+15,gpuY-thick*.6,out-3],...(through?
          [[u+20,returnY,z-10],[u+21,returnY,geo.tray+23],[u+21,returnY,geo.tray+3]]:
          [[u+19,floor-2,Math.max(22,z-38)]])],1.46,i%2?0x292b32:0x33363c);
    }
  }
  }
  section = focus?'cooler':'radiator';
  for (const tank of geo.tanks) box(...tank.p, ...tank.size, gray, 2);
  for (const { key, normal, horizontal, diameter, radDepth, pairCenter, fanCenter, radCenter } of geo.fans) {
    const f = s.fans[key];
    section = focus === 'fan' && slot === key ? 'fan' : f.rad ? focus?'cooler':'radiator' : 'other';
    fan(...fanCenter, diameter, normal[0] ? 'x' : normal[1] ? 'y' : 'z', f.dir, key);
    if (f.rad && focus !== 'fan') {
      const center = radCenter;
      const axis=normal[1]||horizontal?0:1,depth=normal.findIndex(Boolean),cross=3-axis-depth,width=cool.radWidth??diameter;
      const strip=(ax,delta,t,color)=>box(...center.map((v,i)=>v+(i===ax?delta:0)),...normal.map((n,i)=>n?radDepth:i===ax?t:i===axis?diameter:width),color);
      if(!detail)box(...center,...normal.map((n,i)=>n?radDepth:i===axis?diameter:width),metal,2);
      else{
        const N=Math.round(cpu.fpi*diameter/25.4);
        for(let i=0;i<N;i++)strip(axis,diameter*((i+.5)/N-.5),cpu.foil,cpu.metal==='Cu'?0xbb7549:edge).rotation['xyz'[cross]]=cpu.angle*pi/180;
        for(const sign of [-1,1])strip(cross,sign*(width-3)/2,3,gray);
        for(let i=0;i<cpu.channels*2;i++)strip(cross,(width-6)*((i+.5)/(2*cpu.channels)-.5),cpu.channelDia,gray);
      }
    }
    if (pairCenter && focus !== 'fan') {
      fan(...pairCenter, diameter, normal[0] ? 'x' : normal[1] ? 'y' : 'z', f.dir, key, false, true);
    }
  }
  // Batch by material so camera motion stays cheap even on integrated GPUs.
  root.updateMatrixWorld(true);
  const group = new T.Group();
  const shift=k=>V(...({gpu:[0,-.35,1.65],cooler:[0,.35,1.25],radiator:[0,.35,1.25],board:[0,0,.3],ram:[.35,0,.8],psu:[-.65,0,0],other:[0,0,.3]}[k]||[0,0,0])).multiplyScalar(focus?0:s.twin?.spread||0);
  for(const a of anchors)a.point.add(shift(a.section));
  for (const { material, parts,section:k } of buckets.values()) {
    if (!parts.length) {
      material.dispose();
      continue;
    }
    const data = parts.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      if (!material.map) g.deleteAttribute('uv');
      return g.applyMatrix4(m.matrixWorld);
    });
    const merged = mergeGeometries(data);
    const batch=new T.Mesh(merged,material);batch.position.add(shift(k));batch.userData.section=k;group.add(batch);
    if(k==='glass')batch.renderOrder=2;
    data.forEach((g) => g.dispose());
  }
  for (const { p, rotor,section:k } of rotors) {
    p.matrixWorld.decompose(rotor.position, rotor.quaternion, rotor.scale);
    rotor.position.add(shift(k));
    rotor.userData.section=k;
    group.add(rotor);
  }
  const picks=anchors.flatMap(anchor=>{
    const f=geo.fans.find(a=>a.key===anchor.key);
    return f?[{...f,section:anchor.section,quaternion:anchor.quaternion,fanCenter:anchor.point.toArray(),
      pairCenter:f.pairCenter&&V(...f.pairCenter).add(shift(anchor.section)).toArray()}]:[];
  });
  return { group, anchors,picks, D, H, Z, cx, cy, gpuY, floor, rotors, geo, display };
}

export function partPreview(canvas) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return { show() {}, dispose() {} };
  }
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000),
    light = new T.DirectionalLight(0xe4f5ff, 3);
  light.position.set(2, 3, 5);
  scene.add(new T.HemisphereLight(0xf5fdff, 0xa8c8ed, 2.3), light);
  let object,
    span = 1,
    yaw,
    pitch,
    drag,
    zoom = 1;
  function clear() {
    if (!object) return;
    scene.remove(object);
    object.children.forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    object = null;
  }
  function draw() {
    if (!object || !canvas.clientHeight) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      r = (span * 0.61) / zoom;
    renderer.setSize(w * 1.5, h * 1.5, false);
    camera.top = r;
    camera.bottom = -r;
    camera.right = (r * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.position.set(
      1500 * Math.sin(yaw) * Math.cos(pitch),
      1500 * Math.sin(pitch),
      1500 * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, yaw, pitch];
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      yaw = drag[2] + (drag[0] - e.clientX) * 0.014;
      pitch = Math.max(-1.52, Math.min(1.52, drag[3] + (e.clientY - drag[1]) * 0.014));
      draw();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.5, Math.min(3, zoom * (e.deltaY > 0 ? 0.91 : 1.1)));
    draw();
  };
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  return {
    show(s, k, slot, locked=false) {
      clear();
      const model = chassis(s, k, slot);
      object = model.group;
      const box = new T.Box3().setFromObject(object);
      object.position.copy(box.getCenter(V())).negate();
      const size = box.getSize(V());
      span = Math.max(...size.toArray(), 1);
      scene.add(object);
      zoom = k === 'gpu' ? Math.min(1.55,canvas.clientWidth/Math.max(1,canvas.clientHeight)*1.05) : 1;
      yaw = k==='gpu' ? (model.geo.frontCard?1.24:.29) : k === 'fan' && model.geo.fans.find((f) => f.key === slot)?.normal[0] ? 1.2 : 0.48;
      pitch =
        k==='gpu' && model.geo.frontCard ? .19 : k === 'gpu' && !s.design.vertical
          ? -1.10
          : k === 'fan' && model.geo.fans.find((f) => f.key === slot)?.normal[1]
            ? 1.23
            : 0.29;
      if(locked){
        object.position.copy(V(...model.geo.gpu.p)).negate();
        span=Math.max(model.geo.gpu.size[0],300);zoom=1.28;yaw=.42;pitch=-.25;
      }
      draw();
    },
    reverse(){yaw=2.54;pitch=-.33;zoom=1.25;draw()},
    photo(){
      try{
        renderer.setSize(2560,1440,false);renderer.render(scene,camera);
        return canvas.toDataURL('image/png');
      }finally{draw()}
    },
    save() {
      if (!object) return;
      const url = URL.createObjectURL(
        new Blob([new STLExporter().parse(object, { binary: true })], { type: 'model/stl' }),
      );
      const a = document.createElement('a');
      a.href = url;
    a.download = 'poyraz-flow-mm.stl';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    dispose() {
      observer.disconnect();
      clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// Round in panel coordinates so a tilted drag cannot create a normal offset.
function dragOffset(delta,previous,{u,v,n},fine){
  const target=delta.map((x,i)=>previous[i]+x*(fine ? .1 : 1));
  const tenth=x=>Math.round(x*10)/10;
  // Preserve XYZ half-step rounding on axis-aligned panels.
  if(n.some(x=>Math.abs(x)===1))return target.map((x,i)=>n[i]?previous[i]:tenth(x));
  const along=tenth(dot(target,u)),across=tenth(dot(target,v)),lift=dot(previous,n);
  return n.map((x,i)=>along*u[i]+across*v[i]+lift*x);
}

// Project once per camera/scene change. The overlay owns no meshes or pick targets.
function mountGuide(a,surface,cut,project){
  const {u,v,n,bolt}=surface,center=a.point;
  const axisU=V(...u),axisV=V(...v);
  const rim=[],bolts=[];
  const local=(x,y)=>center.clone().addScaledVector(axisU,x).addScaledVector(axisV,y);
  let prev=local(a.R,0);
  for(let i=1;i<=48;i++){
    const angle=2*pi*i/48,next=local(a.R*Math.cos(angle),a.R*Math.sin(angle));
    if((prev.z<=cut)!==(next.z<=cut)){
      const t=(cut-prev.z)/(next.z-prev.z);
      rim.push(project(prev.clone().addScaledVector(next.clone().sub(prev),t)));
    }
    rim.push(next.z<=cut?project(next):null);
    prev=next;
  }
  for(const x of [-1,1])for(const y of [-1,1]){
    const hole=local(x*bolt/2,y*bolt/2);
    if(hole.z<=cut)bolts.push(project(hole));
  }
  const tip=center.clone().addScaledVector(V(...n),a.R);
  return {rim,bolts,label:center.z<=cut,normal:center.z<=cut&&tip.z<=cut?project(tip):null};
}

export function viewer(container, select, drop, move) {
  const base = document.createElement('canvas'),
    screen = document.createElement('canvas'),
    ctx = screen.getContext('2d');
  container.append(base, screen);
  screen.setAttribute('aria-label', 'Kasa görünümü: sürükleyerek döndürün, fanları seçmek için tıklayın.');
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas: base,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    base.hidden = true;
  }
  const contact=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:footprint,
    transparent:true,depthWrite:false,toneMapped:false}));
  contact.rotation.x=-pi/2;
  contact.renderOrder=-1;
  scene.add(contact,new T.HemisphereLight(0xe7f3ff,0x788392,.68));
  let keyLight,environment,lost=false,quality='balanced';
  for (const [x, y, z, p,color] of [
    [-520,850,745,3.65,0xfff1e0],
    [820,130,480,1.21,0xc9e5ff],
    [160,500,-790,3.8,0xb0e0ff],
  ]) {
    const light = new T.DirectionalLight(color, p);
    if(!keyLight){
      keyLight=light;scene.add(light.target);
      Object.assign(light.shadow.camera,{left:-500,right:500,top:500,bottom:-500,near:1,far:2200});
      light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.72;
    }
    light.position.set(x, y, z);
    scene.add(light);
  }
  let style='classic',hidden=new Set(),xray = false,
    field = null,
    model,
    state,
    result,
    signature,
    width = 0,
    height = 0,
    scale = 1,
    zoom = 1,
    yaw = angles.product[0],
    pitch = angles.product[1],
    drag,
    mode = 'flow',
    speed = 1,
    time = 0,
    prev = 0,
    playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let routes = [],
    projected = [],
    hovered = null,
    raf;
  function point(v) {
    const a = v.clone().project(camera);
    return [((a.x + 1) * width) / 2, ((1 - a.y) * height) / 2];
  }
  let occluders=[],towardEye;
  function drawBase() {
    if (!model || !width || !height) return;
    const { D, H, Z, anchors } = model;
    const mid=model.bounds.getCenter(V());
    const extent=model.bounds.getSize(V());
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
    const spanX=extent.x*c+extent.z*s;
    const spanY=extent.y*Math.abs(Math.cos(pitch))+(extent.x*s+extent.z*c)*Math.abs(Math.sin(pitch));
    scale=Math.min(width*(width<500?.78:.89)/spanX,height*(height<460?.68:.82)/spanY)*zoom;
    contact.visible=style==='product'&&!hidden.has('case')&&pitch>0&&!xray&&state.case!=='open';
    camera.position
      .copy(mid)
      .add(
        V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(
          1120,
        ),
      );
    camera.lookAt(mid);
    camera.left = -width / scale / 2;
    camera.right = -camera.left;
    camera.top = height / scale / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    towardEye=camera.getWorldDirection(V()).negate();
    const geo=model.geo;
    occluders=xray?[]:[['gpu',geo.gpu],['cooler',geo.cpu],['board',geo.board],['psu',geo.supply],...geo.ram.map(b=>['ram',b])]
      .filter(([layer,b])=>b&&!hidden.has(layer)).map(([,b])=>new T.Box3().setFromCenterAndSize(V(...b.p),V(...b.size)));
    if(!lost)renderer?.render(scene, camera);
    const cut=state.twin?.cut<100?geo.W*state.twin.cut/100:Infinity;
    projected = anchors.filter(a=>!hidden.has(a.section)).map((a) => {
      const item={...a,xy:point(a.point)};
      if(mounting){
        const fan=geo.fans.find(f=>f.key===a.key);
        item.guide=mountGuide(a,fan.surface,cut,point);
        item.diameter=fan.diameter;
      }
      return item;
    });
    routes = [];
    if(style!=='product'&&!mounting)for (const a of anchors) {
      if (!a.dir||hidden.has(a.section)) continue;
      const { x, y, z } = a.point,
        sign = a.axis === 'x' ? (x > D / 2 ? 1 : -1) : y > H / 2 ? 1 : -1;
      const dx = a.axis === 'x' ? sign : 0,
        dy = dx ? 0 : sign;
      for (let i = 0; i < 15; i++) {
        const spread = ((i - 7) / 7) * a.R * 0.78,
          depth = z + Math.sin(i * 4.64) * a.R * 0.55;
        const layer = a.axis === 'x' ? y + spread : y;
        const end = V(
          x + dx * (102 + 15 * Math.cos(i * 3)) + spread * Math.abs(dy),
          layer + dy * (87 + 10 * Math.sin(i)) + spread * 0.23,
          depth,
        );
        const inlet = V(x + spread * Math.abs(dy), layer, depth);
        const start = V(x - 78 * dx + spread * Math.abs(dy), layer - 73 * dy + spread * 0.1, depth + 13);
        const middle = V(
          dx ? D * 0.53 : x + spread * 1.4,
          dx ? y + (H * 0.56 - y) * 0.23 + spread * 1.3 : dy > 0 ? H * 0.665 : H * 0.39,
          depth + 25,
        );
        const tail = V(
          dx ? (dx > 0 ? D * 0.27 : D * 0.63) : D * 0.49 + spread,
          dx ? y + (H * 0.56 - y) * 0.52 + spread * 0.85 : H * 0.5 + spread * 0.6,
          depth,
        );
        if (a.axis === 'z' || a.key === 'aux') {
          const n = V(...model.geo.fans.find((f) => f.key === a.key).normal);
          [tail, middle, start, inlet, end].forEach((q, j) =>
            q
              .copy(a.point)
              .addScaledVector(n, [170, 110, 55, 0, -70][j])
              .add(V(spread * 0.6, spread, 0)),
          );
        }
        const curve = new T.CatmullRomCurve3([tail, middle, start, inlet, end]);
        const pts = curve.getPoints(44).map(point);
        if (a.dir === 1) pts.reverse();
        // The SUP01 rear intake is outside the chassis (negative X).
        const phase=i*.618+x*.002;
        routes.push({ pts, key: a.key, seed: phase-Math.floor(phase), dir: a.dir, i });
      }
    }
    draw();
  }
  function draw() {
    if (!model) return;
    const { D, H, Z, cx, cy, gpuY } = model;
    ctx.clearRect(0, 0, width, height);
    if (!renderer||lost) {
      const [x, y] = point(V(0, H, Z));
      ctx.fillStyle = '#182736';
      ctx.fillRect(x, y, D * scale, H * scale);
      ctx.fillStyle = '#95a5bf';
      ctx.fillText('2D · WebGL kapalı', x + 10, y + 20);
      if(!mounting)for (const { xy, dir, R } of projected) {
        ctx.strokeStyle = dir === 1 ? cold : hot;
        ctx.beginPath();
        ctx.arc(...xy, R * scale * 0.67, 0, pi * 2);
        ctx.stroke();
      }
    }
    if(style==='product')return;
    if(mounting){
      ctx.save();ctx.font='bold 12px Inter, sans-serif';ctx.textAlign='center';
      const active=projected.find(a=>a.key===(drag?.key??hovered??selectedMount));
      for(const a of projected){
        const {rim}=a.guide;
        ctx.strokeStyle=a.dir?'#5ce8d1':'#ffd17c';ctx.setLineDash(a.dir?[]:[5,4]);
        ctx.lineWidth=a===active?2:1;ctx.beginPath();
        let prev=rim.at(-1);
        if(prev)ctx.moveTo(...prev);
        for(const p of rim){
          if(p){if(prev)ctx.lineTo(...p);else ctx.moveTo(...p);}
          prev=p;
        }
        ctx.stroke();
      }
      // Keep every rim selectable. Give the active fan first choice of label space.
      const labels=[];
      const mount=model.geo.gpuMount;
      if(mount&&!hidden.has('gpu')&&!state.twin?.spread){
        ctx.save();ctx.setLineDash([]);ctx.lineWidth=2;ctx.strokeStyle=cold;
        for(const fan of mount.fans){
          const center=V(...fan.p),[x,y]=point(center);
          const [u,v]=point(center.clone().addScaledVector(V(...mount.normal),44));
          ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,y);ctx.stroke();
          ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(y-v,x-u));
          ctx.beginPath();ctx.moveTo(-8,-4);ctx.lineTo(0,0);ctx.lineTo(-8,4);ctx.stroke();ctx.restore();
        }
        const nearest=mount.fans.filter(f=>f.min!=null).sort((a,b)=>a.min-b.min)[0];
        if(nearest){
          const p=V(...nearest.closest),glass=p.clone();glass.z=mount.measurements.glassZ;
          const [x,y]=point(p),[u,v]=point(glass);
          ctx.strokeStyle='#ffc574';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
          ctx.moveTo(u,v-34);ctx.lineTo(u,v+34);
          for(let i=0;i<=nearest.min;i+=5){
            const [tx,ty]=point(p.clone().add(V(0,0,i)));
            ctx.moveTo(tx,ty-4);ctx.lineTo(tx,ty+4);
          }
          ctx.stroke();ctx.fillStyle='#0b1727';ctx.fillRect(u-44,v-26,88,20);
          ctx.fillStyle='#ffc574';ctx.fillText(nearest.min.toFixed(1)+' mm',u,v-12);labels.push([u,v-16]);
        }
        ctx.restore();
      }
      for(const a of active?[active,...projected.filter(p=>p!==active)]:projected){
        const [x,y]=a.xy;
        if(!a.guide.label||x<43||x>width-43||y<10||y>height-10)continue;
        if(labels.some(([u,v])=>Math.abs(x-u)<88&&Math.abs(y-v)<22))continue;
        labels.push(a.xy);
        ctx.fillStyle='#0b1727df';ctx.fillRect(x-43,y-10,86,20);
        ctx.fillStyle=a.dir?'#5ce8d1':'#ffd17c';
        ctx.fillText((a.dir?'Ø':'Boş · ')+a.diameter+' mm',x,y+4);
      }
      if(active){
        const {bolts,normal}=active.guide,[x,y]=active.xy;
        ctx.setLineDash([]);ctx.lineWidth=2;ctx.strokeStyle='#fff4c2';ctx.fillStyle='#0b1727';
        for(const p of bolts){ctx.beginPath();ctx.arc(...p,4,0,2*pi);ctx.fill();ctx.stroke();}
        if(normal){
          const dx=normal[0]-x,dy=normal[1]-y,length=Math.hypot(dx,dy);
          // Begin outside the diameter label; omit foreshortened arrows.
          const start=length/Math.max(Math.abs(dx)/45,Math.abs(dy)/12,1);
          if(length>start+8){
            ctx.translate(...normal);ctx.rotate(Math.atan2(dy,dx));ctx.strokeStyle=cold;
            ctx.beginPath();ctx.moveTo(start-length,0);ctx.lineTo(0,0);
            ctx.moveTo(-6,-4);ctx.lineTo(0,0);ctx.lineTo(-6,4);ctx.stroke();
          }
        }
      }
      ctx.restore();return;
    }
    function glow(x, y, r, color) {
      const [a, b] = point(V(x, y, Z * 1.55)),
        rad = r * scale;
      const g = ctx.createRadialGradient(a, b, 1, a, b, rad);
      g.addColorStop(0, color + 'ac');
      g.addColorStop(0.48, color + '57');
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.fillRect(a - rad, b - rad, rad * 2, rad * 2);
    }
    if (mode === 'heat') {
      glow(D * 0.5, H * 0.49, H * 0.64, '#1c65df');
      for (const [x, y, r, t] of [
        [cx, cy, 113, result.cpuT],
        [model.geo.gpu.p[0], gpuY, 139, result.gpuT],
      ]) {
        glow(x, y, r, t > 65 ? '#ff1828' : '#ff8033');
        glow(x, y, r * 0.56, '#ffd455');
        const [u, v] = point(V(x, y, Z * 1.65));
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px Inter, sans-serif';
        ctx.fillText(`${t.toFixed(1)} °C`, u - 20, v);
      }
    }
    if (mode === 'pressure') glow(D * 0.57, H / 2, D * 0.72, result.p > 0 ? '#00dda5' : '#ff6537');
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    if (field) field(ctx, (v) => {
      const pos=V(...v),ray=new T.Ray(pos,towardEye),cut=(state.twin?.cut??100)*model.geo.W/100;
      if(pos.z>cut||occluders.some(b=>{const hit=ray.intersectBox(b,V());return hit&&hit.z<=cut}))return null;
      return point(pos);
    }, time);
    for (const { pts, dir, seed, i, key } of field ? [] : routes) {
      const f = result.fans[key],
        color = mode === 'dust' ? '#ffd27c' : dir === 1 ? cold : hot;
      if (!f.rpm) continue;
      const a = pts[0],
        b = pts.at(-1),
        gradient = ctx.createLinearGradient(...a, ...b);
      const strength =
        (hovered === key ? 1.45 : 1) * (mode === 'heat' ? 0.42 : 1) * Math.min(1, f.q / 23 + 0.2);
      gradient.addColorStop(0, color + '00');
      gradient.addColorStop(0.25, color + 'b8');
      gradient.addColorStop(0.7, color + 'a5');
      gradient.addColorStop(1, color + '00');
      if (mode !== 'dust') {
        ctx.beginPath();
        ctx.moveTo(...a);
        for (let j = 1; j < pts.length; j++) ctx.lineTo(...pts[j]);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = (i % 3 === 0 ? 1.25 : 0.65) * Math.max(0.85, scale);
        ctx.globalAlpha = strength * (0.28 + seed * 0.45);
        ctx.stroke();
      }
      if (mode === 'pressure') continue;
      const at = (t) => {
        const pos = t * 43,
          j = Math.floor(pos),
          u = pos - j;
        return [0, 1].map((k) => pts[j][k] * (1 - u) + pts[j + 1][k] * u);
      };
      for (let j = 0; j < 3; j++) {
        const t = (time * (0.14 + f.q * 0.0035) * (1 + 0.3 * seed) + seed + j * 0.3333) % 1;
        const xy = at(t);
        ctx.globalAlpha = Math.min(1, strength * Math.sin(t * pi) * 0.93);
        ctx.fillStyle = color;
        if (mode === 'dust') {
          if (dir === 1 && key !== 'rear' && t > 0.34 && i % 3) continue;
          ctx.beginPath();
          ctx.arc(...xy, 1.6, 0, pi * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(...at(Math.max(0, t - 0.025)));
          ctx.lineTo(...xy);
          ctx.stroke();
        }
      }
      if (i === 7 && mode === 'flow') {
        const tip = at(dir > 0 ? 0.17 : 0.94),
          tail = at(dir > 0 ? 0.07 : 0.84);
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.translate(...tip);
        ctx.rotate(Math.atan2(tip[1] - tail[1], tip[0] - tail[0]));
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(0, 0);
        ctx.moveTo(-7, -6);
        ctx.lineTo(0, 0);
        ctx.lineTo(-7, 6);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (hovered) {
      const a = projected.find((p) => p.key === hovered);
      if (a) {
        ctx.strokeStyle = '#f1ffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(...a.xy, a.R * scale, 0, 2 * pi);
        ctx.stroke();
      }
    }
  }
  function animate(now) {
    if (!playing) return;
    if (now - prev >= 15) {
      const dt = (Math.min(80, now - prev) / 1000) * speed;
      time += dt;
      if (model && renderer && !lost && !document.querySelector('dialog[open]')) {
        for (const { rotor, key, dir, count } of model.rotors) {
          // Slow-motion preview: never step through half a blade pitch in a frame.
          const step=dt*(result.fans[key]?.rpm??1000)*.002;
          rotor.rotateZ(dir*Math.min(step,.82*pi/count));
        }
        renderer.render(scene, camera);
      }
      prev = now;
      draw();
    }
    raf = requestAnimationFrame(animate);
  }
  const resize = (redraw=true) => {
    width = container.clientWidth;
    height = container.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const {minDpr,maxDpr}=budgets[quality];
    renderer?.setPixelRatio(Math.min(maxDpr,Math.max(minDpr,devicePixelRatio||1)));
    renderer?.setSize(width, height, false);
    screen.width = width * dpr;
    screen.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if(redraw)drawBase();
  };
  new ResizeObserver(()=>resize()).observe(container);
  resize();
  const caster=new T.Raycaster();
  let mounting=false,selectedMount=null;
  function pointerRay(e){
    caster.setFromCamera({x:2*e.offsetX/width-1,y:1-2*e.offsetY/height},camera);
    return caster.ray;
  }
  function hits(e,empty=mounting,occlude=false){
    if(!model)return [];
    const ray=pointerRay(e),cut=state.twin?.cut<100?model.geo.W*state.twin.cut/100:Infinity;
    const picks=model.picks.filter(a=>!model.hidden?.has(a.section));
    const list=pickFans(ray,picks,state,{empty,cut});
    if(!occlude||!list.length||xray||mounting||!renderer)return list;
    const blockers=model.group.children.filter(m=>m.visible&&!m.material.transparent&&
      !['other','cooler','radiator'].includes(m.userData.section));
    const panel=caster.intersectObjects(blockers,false).find(h=>h.point.z<=cut);
    return panel?pickFans(ray,picks,state,{empty,cut,limit:panel.distance+1}):list;
  }
  const hit=e=>hits(e)[0];
  screen.ondragover = (e) => {
    e.preventDefault();
    hovered = hits(e,true)[0];
    draw();
  };
  screen.ondragleave = () => {
    hovered = null;
    draw();
  };
  screen.ondrop = (e) => {
    e.preventDefault();
    drop(hits(e,true)[0]);
  };
  screen.onpointerdown = (e) => {
    screen.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
    const key=mounting&&move&&hit(e);
    if(key&&state.fans[key].dir&&!state.fans[key].locked){
      const a=model.picks.find(f=>f.key===key),plane=new T.Plane().setFromNormalAndCoplanarPoint(V(...a.normal),V(...a.fanCenter));
      const start=pointerRay(e).intersectPlane(plane,V(0,0,0));
      if(start&&Math.abs(plane.normal.dot(caster.ray.direction))>.07){
        Object.assign(drag,{key,plane,start,surface:a.surface});
        selectedMount=key;draw();
      }
    }
  };
  screen.onpointermove = (e) => {
    if (!drag) {
      hovered = hit(e);
      screen.style.cursor = hovered ? 'pointer' : 'grab';
      screen.title = slots[hovered] || '';
      if (!playing) draw();
      return;
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    if(drag.key){
      const p=pointerRay(e).intersectPlane(drag.plane,V(0,0,0));if(!p)return;
      const offset=dragOffset(p.sub(drag.start).toArray(),state.mounts?.[drag.key]??[0,0,0],drag.surface,e.shiftKey);
      drag.save=move(drag.key,offset,e.clientX,e.clientY);return;
    }
    yaw = drag.yaw - dx * 0.009;
    pitch = Math.max(-pi/2+.0001, Math.min(pi/2-.0001, drag.pitch + dy * 0.008));
    drawBase();
  };
  screen.onpointerup = (e) => {
    if(drag?.key&&drag.moved)drag.save?.();
    if(drag&&!drag.moved){
      const choices=hits(e,mounting,true);
      if(mounting)selectedMount=choices.length===1?choices[0]:null;
      if(choices.length)select(choices[0],choices);
    }
    drag = null;
    if(mounting)draw();
  };
  screen.onpointercancel = () => {
    if(drag?.key)move(null);
    drag = null;
  };
  screen.onpointerleave = () => {
    hovered = null;
    draw();
  };
  const magnify = (n) => {
    zoom = Math.max(0.62, Math.min(2.45, zoom * n));
    drawBase();
  };
  screen.onwheel = (e) => {
    e.preventDefault();
    magnify(e.deltaY > 0 ? 0.91 : 1.1);
  };
  if (!renderer) {
    yaw = pitch = 0;
  }
  if (playing) raf = requestAnimationFrame(animate);
  // A cleared canvas can still have a previous flow frame in the compositor.
  // Keep pointer picking active and the 2D fallback visible if WebGL is lost.
  function syncOverlay(){
    screen.style.opacity=style==='product'&&renderer&&!lost?'0':'1';
  }
  base.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;syncOverlay();draw();
  });
  base.addEventListener('webglcontextrestored',()=>{
    lost=false;syncOverlay();scene.environment=null;environment?.dispose();environment=null;
    keyLight.shadow.map?.dispose();keyLight.shadow.map=null;
    signature=null;resize(false);
    if(state)api.update(state,result);
  });
  const api={
    quality(level){
      if(Object.hasOwn(budgets,level)&&level!==quality){
        quality=level;resize(false);
        if(state)this.update(state,result);
      }
      return quality;
    },
    preset(name){
      if(Object.hasOwn(angles,name)){
        [yaw,pitch]=angles[name];zoom=1;drawBase();
      }
      return this.camera();
    },
    mounting(on){mounting=on;drawBase();},
    style(value){style=value;mounting=value==='mount';syncOverlay();this.update(state,result)},
    layers(excluded){hidden=new Set(excluded);model.hidden=hidden;for(const m of model.group.children)m.visible=!hidden.has(m.userData.section);if(renderer)renderer.shadowMap.needsUpdate=true;drawBase()},
    camera(value){if(value){({yaw,pitch,zoom}=value);drawBase()}return {yaw,pitch,zoom}},
    gpuCenters(){return {expected:model.geo.gpuMount?.fanCenters,
      actual:model.rotors.filter(r=>r.section==='gpu').map(r=>r.rotor.position.toArray())}},
    resources(){return renderer?{...renderer.info.memory,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}:null},
    projectSlot(key){return point(model.anchors.find(a=>a.key===key).point);},
    traceStats(){return field?.stats;},
    overlay(fn) {
      field = fn;
      draw();
    },
    xray() {
      xray = !xray;
      signature = null;
      this.update(state, result);
      return xray;
    },
    angle(y, p) {
      yaw = y;
      pitch = p;
      drawBase();
    },
    get playing() {
      return playing;
    },
    magnify,
    toggle() {
      playing = !playing;
      cancelAnimationFrame(raf);
      if (playing) raf = requestAnimationFrame(animate);
    },
    speed(v) {
      speed = v;
    },
    mode(v) {
      mode = v;
      draw();
    },
    focus(k) {
      hovered = k;
      draw();
    },
    reset(side = false) {
      this.preset(side||!renderer?'side':'product');
    },
    studioPNG(label=''){
      if(!renderer||lost)throw Error('4K kayıt için WebGL gerekli.');
      const old=renderer.getPixelRatio();
      try{
        renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);
        // Fit the assembly to the output frame independently of the browser aspect ratio.
        const box=new T.Box3().setFromObject(model.group).applyMatrix4(camera.matrixWorldInverse);
        const size=box.getSize(V()),mid=box.getCenter(V());
        const half=.555*Math.max(size.y,size.x*9/16,1)/zoom;
        Object.assign(camera,{left:mid.x-half*16/9,right:mid.x+half*16/9,top:mid.y+half,bottom:mid.y-half});
        camera.updateProjectionMatrix();renderer.render(scene,camera);
        if(!label)return base.toDataURL('image/png');
        const c=document.createElement('canvas');c.width=3840;c.height=2160;
        const g=c.getContext('2d');g.fillStyle='#0b111a';g.fillRect(0,0,c.width,c.height);g.drawImage(base,0,0);
        // Map the screen overlay to the same orthographic frustum as the export.
        const ratio=1080/half;g.drawImage(screen,1920-ratio*(mid.x+width/(2*scale)),1080+ratio*(mid.y-height/(2*scale)),width*ratio/scale,height*ratio/scale);
        g.fillStyle='#deefff';g.font='42px sans-serif';g.fillText(label,60,2090,3690);return c.toDataURL('image/png');
      }finally{renderer.setPixelRatio(old);renderer.setSize(width,height,false);drawBase();}
    },
    capture() {
      const c = document.createElement('canvas');
      c.width = screen.width;
      c.height = screen.height;
      const g = c.getContext('2d');
      g.fillStyle = '#0b111a';
      g.fillRect(0, 0, c.width, c.height);
      if (renderer) g.drawImage(base, 0, 0, c.width, c.height);
      g.drawImage(screen, 0, 0);
      return c.toDataURL('image/png');
    },
    update(s, r) {
      if(state?.case!==s.case)selectedMount=null;
      state = s;
      result = r;
      const id = [
        quality,
        style,
        s.case,
        s.cooler,
        s.frontRad,
        s.pull,
        s.gpu,
        JSON.stringify(s.design),JSON.stringify(s.tuning),JSON.stringify(s.mounts),
        s.board,
        s.ram,
        s.psu,
        s.detail,
        JSON.stringify(s.twin),
        s.boardLow,...Object.entries(s.fans).map(([key, f]) => key + f.model + f.dir+':'+f.turn+':'+f.spin),
        s.mesh,JSON.stringify(s.skin),
      ].join(':');
      if (id === signature) {
        if(model.display){model.display(r);drawBase();}else draw();
        return;
      }
      if (model) {
        scene.remove(model.group);
        model.group.children.forEach((m) => {
          m.geometry.dispose();
          m.material.dispose();
        });
      }
      signature = id;
      const budget=budgets[quality];
      model = chassis(s,null,null,style!=='classic',drawBase,budget);
      model.bounds=new T.Box3().setFromObject(model.group);
      const center=model.bounds.getCenter(V());
      keyLight.position.sub(keyLight.target.position).add(center);
      keyLight.target.position.copy(center);
      contact.position.set(model.D/2,model.bounds.min.y-.3,model.Z);
      contact.scale.set(model.D*1.48,model.Z*3.07,1);
      model.hidden=hidden;for(const m of model.group.children)m.visible=!hidden.has(m.userData.section);
      model.display?.(r);
      if(renderer&&!lost){
        const lit=style!=='classic'||!!s.twin?.studio;
        const shadows=lit&&budget.shadow>0&&!xray;
        if(keyLight.shadow.mapSize.x!==budget.shadow){
          keyLight.shadow.map?.dispose();keyLight.shadow.map=null;
          keyLight.shadow.mapSize.set(budget.shadow,budget.shadow);
        }
        if(lit&&!environment){const env=new RoomEnvironment(),generator=new T.PMREMGenerator(renderer);environment=generator.fromScene(env,.04);env.dispose();generator.dispose();}
        scene.environment=lit?environment.texture:null;scene.environmentIntensity=.48;
        renderer.toneMappingExposure=1.04;
        renderer.toneMapping=lit?T.ACESFilmicToneMapping:T.NoToneMapping;
        renderer.shadowMap.enabled=shadows;renderer.shadowMap.type=T.PCFSoftShadowMap;keyLight.castShadow=shadows;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
        renderer.clippingPlanes=s.twin?.cut<100?[new T.Plane(V(0,0,-1),model.geo.W*s.twin.cut/100)]:[];
        for(const m of model.group.children)m.castShadow=m.receiveShadow=shadows&&!m.material.transparent;
      }
      if (xray)
        for (const m of model.group.children) {
          m.material.transparent = true;
          m.material.opacity *= 0.23;
          m.material.depthWrite = false;
        }
      scene.add(model.group);
      drawBase();
    },
  };
  return api;
}
