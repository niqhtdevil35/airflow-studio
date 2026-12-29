// Visual estimates only. Catalogue envelopes and fan coordinates come from layout().
import * as T from 'three';

export function caseStyle(product,id){
  const n=product.name;
  if(product.step||/lian[ -]?li/i.test(n)||id==='open'||(!product.origin&&!/antec flux|jonsbo z20/i.test(n)))return null;
  const family=/^HYTE Y[67]0/i.test(n)?'hyte':/^Montech KING 95/i.test(n)?'king':
    /^Antec C8/i.test(n)?'c8':/^NZXT H9/i.test(n)?'h9':/^NZXT H6/i.test(n)?'h6':
    /^Fractal Design North/i.test(n)?'north':/^Fractal Design Meshify/i.test(n)?'meshify':
    /^Fractal Design Torrent/i.test(n)?'torrent':/^Fractal Design Pop .*Air/i.test(n)?'pop':
    /^Corsair FRAME 4000/i.test(n)?'frame':/^Corsair [3457]000D .*airflow/i.test(n)?'airflow':
    /^NZXT H[357] Flow/i.test(n)?'flow':/^Montech AIR 903/i.test(n)?'air903':
    /^Antec flux/i.test(n)?'flux':/^Asus Prime AP201/i.test(n)?'ap201':
    /^Phanteks NV/i.test(n)?'nv':/^Montech XR/i.test(n)?'xr':'standard';
  const panorama=product.panel==='side'||['king','hyte','h9','h6','c8','nv','xr'].includes(family);
  const window=product.window||'';
  return {family,panorama,white:/\bwhite\b|snow|blanc/i.test(n),wood:/\bwood\b/i.test(n)||family==='north',
    side:/mesh|perforated/i.test(window)?'mesh':/solid|steel|none/i.test(window)||(!window&&/define/i.test(n))?'solid':'glass',
    touch:family==='hyte'&&/touch/i.test(n)};
}

// The same tile is reused across flat and folded panels. Cutouts reveal actual scene fans.
const patterns=new Map();
function perforations(texture,kind,ratio){
  const key=kind+':'+ratio;
  if(!patterns.has(key)){
    const map=texture((c,w,h)=>{
      c.fillStyle='#fff';c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-out';
      for(let i=-1;i<=4;i++)for(let j=-1;j<=4;j++){
        const x=(i+.5+(kind==='round'&&j%2?.5:0))*64,y=(j+.5)*64,r=32*ratio;
        c.beginPath();
        if(kind==='triangle'){
          const a=(i+j)%2?-1:1;
          c.moveTo(x-r,y+a*r);c.lineTo(x+r,y+a*r);c.lineTo(x,y-a*r);c.closePath();
        }else if(kind==='slot')c.roundRect(x-r*.48,y-30,r*.96,60,5);
        else c.arc(x,y,r,0,2*Math.PI);
        c.fill();
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    if(patterns.size>=24){const first=patterns.keys().next().value;patterns.get(first).dispose();patterns.delete(first);}
    patterns.set(key,map);
  }
  return patterns.get(key);
}

export function caseBody({product,style,design,panel,geo,root,mesh,box,disc,plane,word,texture,timber,detail}){
  const {D,H,W,tray,floor}=geo,{family:f,panorama,white,wood,side,touch}=style;
  const frame=white?0xced2d6:0x22262c,trim=white?0xf3f3ed:0x353a41,deep=white?0xa1a6aa:0x101216,
    dark=0x0c0e12,silver=0x898e93,brass=0xbd9053,mid=H/2,zc=W/2;
  const cut=f==='hyte'?Math.min(84,W*.28,D*.18):f==='king'?Math.min(53,W*.17):0;
  const lip=f==='hyte'?Math.min(51,H*.096):f==='h9'?19:f==='nv'?24:12;
  const y0=lip,y1=H-lip,height=y1-y0;
  const line=(a,b,y,h,t,color,lit=true)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const m=box((a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,t,color,0,root,lit);
    m.rotation.y=-Math.atan2(dz,dx);return m;
  };
  const sheet=(g,x,y,z,tone,kind,pitch=panel.pitch)=>{
    const uv=g.attributes.uv,ratio=Math.min(.945,panel.hole/panel.pitch);
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/(4*pitch),uv.getY(i)/(4*pitch));
    return mesh(root,g,x,y,z,tone,true,{map:perforations(texture,kind,ratio),roughness:.62,metalness:.31,transparent:true,depthWrite:false,alphaTest:.16});
  };
  function vent(x,y,z,w,h,axis,kind='round',color=trim,pitch=panel.pitch){
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*h);
    if(axis==='x')g.rotateY(Math.PI/2);
    if(axis==='y')g.rotateX(-Math.PI/2);
    return sheet(g,x,y,z,color,kind,pitch);
  }
  const glass=(a,b,opacity=.105)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const m=mesh(root,new T.BoxGeometry(Math.hypot(dx,dz),height,Math.min(4,panel.glassMM)),(a[0]+b[0])/2,mid,(a[1]+b[1])/2,0x86b2cd,true,
      {transparent:true,depthWrite:false,opacity,roughness:.12,metalness:.14});
    m.rotation.y=-Math.atan2(dz,dx);
  };
  function timberBar(x,y,z,w,h,d){
    mesh(root,new T.BoxGeometry(w,h,d),x,y,z,white?0xe8cc9c:0x865532,true,{map:timber,roughness:.64,metalness:.03});
  }
  // A chamfer or a rolled corner is shared by the footprint, rims and glazing.
  const corner=[[D-2,W-2-cut]];
  if(f==='king')for(let j=1;j<12;j++){
    const a=j*Math.PI/24;corner.push([D-2-cut+cut*Math.cos(a),W-2-cut+cut*Math.sin(a)]);
  }
  if(cut)corner.push([D-2-cut,W-2]);
  const boundary=[[2,2],[D-2,2],...corner,[2,W-2],[2,2]];
  for(const [i,b] of boundary.entries())if(i)for(const y of [lip/2,H-lip/2]){
    line(boundary[i-1],b,y,lip,4,frame);
    line(boundary[i-1],b,y+(y<mid?1:-1)*(lip*.5-2),1.4,4.3,deep);
  }
  for(const y of [1,H-1]){
    const footprint=new T.Shape(boundary.map(([x,z])=>new T.Vector2(x,z)));
    const g=new T.ShapeGeometry(footprint);g.rotateX(Math.PI/2);
    if(y>mid&&/h9 elite/i.test(product.name))mesh(root,g,0,y,0,0x9bc0cf,true,{opacity:.18,transparent:true,depthWrite:false});
    else sheet(g,0,y,0,trim,f==='hyte'?'slot':'round',f==='hyte'?6:panel.pitch);
    for(const z of [11,W-11])box((D-(z>zc?cut:0))/2,y,z,D-4-(z>zc?cut:0),1.65,18,frame);
    for(const x of [10,D-10])box(x,y,x>20?(W-cut)/2:zc,16,1.65,W-4-(x>20?cut:0),frame);
  }
  for(const x of [32,D-32-cut*.55])for(const z of [26,W-26]){
    const pad=disc(root,x,-3,z,16,8,deep);pad.rotation.x=0;
    if(f==='north')disc(root,x,-2,z,16.2,3,brass).rotation.x=0;
  }
  // Keep the side intake clear of the tray and use ventilation behind that bank.
  const lateral=geo.fans.filter(a=>a.panel==='side');
  const bankStart=Math.max(12,Math.min(D,...lateral.map(a=>a.p[0]-a.diameter/2-3)));
  box(bankStart/2,mid,panel.sheet/2,bankStart,H-4,panel.sheet,frame);
  if(lateral.length)vent((D+bankStart)/2,mid,1,D-bankStart,height,'z');
  if(tray)box(bankStart/2,mid,tray-1,bankStart,H-8,2,frame);
  if(detail){
    const x=Math.min(bankStart-17,geo.board.size[0]+35);
    for(let j=0;j<3;j++){
      const y=floor+(H-floor)*(.19+j*.28);
      box(x,y,tray+2,24,Math.min(58,H*.13),3,deep,2);
      box(x,y,tray+4,12,Math.min(48,H*.103),1.5,dark,1);
    }
    if(['flow','h9','h6'].includes(f)&&bankStart>geo.board.size[0]+44)
      box(x+13,mid+floor/2,tray+13,20,H-floor-15,17,trim,2);
  }
  box(5,mid,W-6,10,height,10,frame,2);
  box(4,mid,6,8,height,10,frame);
  const rear=geo.fans.find(a=>a.panel==='rear');
  if(rear)vent(1,rear.p[1],rear.p[2],rear.diameter+4,rear.diameter+4,'x','round',trim,4);
  const slots=Math.min(8,Math.max(2,Math.floor((H-floor-150)/20.32)));
  for(let j=0;j<slots;j++){
    const y=floor+14+j*20.32;
    if(!design.vertical&&Math.abs(y-geo.gpu.p[1])<geo.gpu.size[1]/2+8)continue;
    box(4,y,tray+80,3,17,Math.min(116,W-tray-40),trim,1);
    if(detail)for(let i=0;i<10;i++)box(6,y,tray+35+i*10,1,10,5,deep);
  }
  if(!panorama&&floor>20&&f!=='ap201'&&f!=='torrent'&&!/focus 2|z20/i.test(product.name)){
    const extent=D-Math.max(30,...geo.fans.filter(a=>a.panel==='front').map(a=>a.thickness+a.extra+6));
    box(extent/2,floor*.5,W-7,extent-3,floor-3,3,frame,1);
    box(extent-2,floor/2,zc,3,floor,W-14,frame);
    vent(extent/2,floor-.6,zc,extent-3,W-14,'y','round',trim,4);
    if(detail){
      box(extent/2,floor-2,W-6,extent,3,4,trim);
      for(let j=0;j<29;j++)box(extent*(.46+j*.017),floor*.52,W-5,2.6,floor*.48,1,deep).rotation.z=-.23;
      if(f==='flow'||f==='air903'||f==='flux')vent(extent*.21,floor*.53,W-5,extent*.35,floor*.56,'z','round',deep,3);
    }
  }
  if(!design.glass){
    if(side==='glass')glass([8,W-2],corner.at(-1),/tinted/i.test(product.window)?.105:.055);
    if(side==='mesh')vent((D-cut)/2,mid,W-1,D-cut-8,height,'z');
    if(side==='solid')box((D-cut)/2,mid,W-2,D-cut-8,height,2,frame);
  }
  if(panorama){
    const post=Math.max(12,Math.min(tray||16,W*.31));
    if(f==='c8'&&wood)for(let j=0;j<7;j++)timberBar(D-4,mid,4+(j+.5)*(post-4)/7,8,height,(post-4)*.103);
    else if(f==='h6')vent(D-1,mid,post/2,post,height,'x');
    else box(D-3,mid,post/2,6,height,post,frame);
    glass([D-2,post],corner[0]);
    for(let i=1;i<corner.length;i++){
      if(touch){
        line(corner[0],corner[1],mid,height,4,deep);
        const a=corner[0],b=corner[1],width=Math.hypot(a[0]-b[0],a[1]-b[1]);
        for(let j=0;j<17;j++)line([a[0]-5,a[1]+8],[b[0]+8,b[1]-5],mid+height*(j-8)*.05,height*.051,1,new T.Color().setHSL(.62+j*.009,.65,.19+.08*Math.cos(j*.36)).getHex(),false);
        plane((a[0]+b[0])/2+2.4,mid,(a[1]+b[1])/2+2.4,width*.86,15,word('HYTE')).rotation.y=Math.PI/4;
      }else glass(corner[i-1],corner[i],.13);
    }
    if(f==='hyte'){
      for(const [x,z] of corner)box(x,mid,z,4,height,4,deep);
      for(let i=0;i<6;i++)for(const y of [10+i*5,H-10-i*5]){
        line([9,W-1],corner.at(-1),y,2,3,dark);line(...corner,y,2,3,dark);line([D-1,post],corner[0],y,2,3,dark);
      }
    }
    if(f==='nv'&&design.rgb)line([6,W-1],corner.at(-1),lip*.62,2,2,0x76cfff,false);
  }else{
    const border=f==='airflow'?14:f==='north'?10:8;
    const depth=f==='north'?14:f==='meshify'?13:7;
    for(const z of [border/2,W-border/2])box(D-depth/2,mid,z,depth,height,border,frame,1);
    const w=W-2*border;
    if(product.panel==='solid')box(D-2,mid,zc,4,height,w,trim,1);
    else if(f==='north'||wood){
      vent(D-1.95,mid,zc,w,height,'x','round',deep);
      const n=/north xl/i.test(product.name)?13:11;
      for(let j=0;j<n;j++)timberBar(D+.25,mid,border+(j+.5)*w/n,4,height-3,w/n*.48);
      box(D-16,mid,W-4,24,height,6,frame,1);
    }else if(f==='meshify'){
      const positions=[],uv=[],idx=[];
      for(let i=0;i<=5;i++)for(let j=0;j<=3;j++){
        const z=j===0||j===3?j/3:j/3+.09*Math.sin(i*5+j),y=i===0||i===5?i/5:i/5+.048*Math.cos(i+3*j);
        positions.push(D-1.95+(j&&j<3?5+7*Math.sin(i*2+3*j):0),y0+y*height,border+w*z);uv.push(z*w,y*height);
        const k=i*4+j;if(i<5&&j<3)idx.push(k,k+4,k+1,k+1,k+4,k+5);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
      const facets=g.toNonIndexed();facets.computeVertexNormals();sheet(facets,0,0,0,trim,'round');
    }else{
      const corsair=f==='airflow'||f==='frame',base=f==='pop'?Math.min(88,floor):0;
      vent(D-1,mid+base/2,zc,w,height-base,'x',corsair?'triangle':'round',trim,corsair?panel.pitch*2.2:panel.pitch);
      if(base)box(D-3,y0+base/2,zc,6,base,w,frame,2);
      if(f==='air903'){
        for(const sign of [-1,1])box(D-.25,mid,zc+sign*(w*.5-4),4,height-3,8,frame,2);
        box(D,y0+17,zc,3,31,w,deep,1);
        plane(D+1.65,y0+17,zc,72,14,word('MONTECH')).rotation.y=Math.PI/2;
      }
      if(f==='flow'){
        box(D-.5,y0+10,zc,2.5,20,w,frame);
        plane(D+.88,y0+10,zc,65,13,word('NZXT')).rotation.y=Math.PI/2;
      }
      if(f==='flux')for(const z of [6,W-6])timberBar(D,mid,z,6,height-1,7);
      if(f==='torrent')for(let i=-5;i<=5;i++){
        const z=zc+i*w/12;
        const beam=(a,b)=>{const m=box(D+3,(a[0]+b[0])/2,(a[1]+b[1])/2,9,Math.hypot(b[0]-a[0],b[1]-a[1]),5,frame,1);m.rotation.x=Math.atan2(b[1]-a[1],b[0]-a[0]);};
        beam([y0,z],[mid,z-i*4]);beam([mid,z-i*4],[y1,z]);
      }
      if(f==='frame')for(let j=0;j<12;j++)box(D+.5,y0+(j+.5)*height/12,zc,3,3,w*.95,frame).rotation.x=(j%2?1:-1)*.10;
      if(f==='airflow')for(const z of [border+1,W-border-1])box(D,mid,z,3,height,3,deep);
    }
  }
  if(detail){
    const x=D-24;
    disc(root,x,H,Math.min(28,W*.18),8,2,f==='north'?brass:deep).rotation.x=0;
    for(let i=0;i<3;i++)box(x,H,50+i*17,6,1.8,i===2?8:12,dark,1);
    if(f==='north')box(10,H+1,zc,21,3,24,0x8b5334,1);
  }
}
