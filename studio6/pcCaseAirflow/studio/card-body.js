// Local millimetres: X from the I/O bracket, Y towards the backplate, Z away
// from the PCIe edge. The cooler proportions are visual estimates only.
import * as T from 'three';

export function cardStyle(card,type){
  const n=card.name,chip=card.chip||n;
  const family=/founders edition/i.test(n)&&type==='pass'?'founders':
    /rog astral/i.test(n)&&!/(?:\bLC\b|liquid)/i.test(n)&&type==='triple'?'astral':
    /rog strix/i.test(n)&&/RTX 40/i.test(chip)&&type==='triple'?'strix':
    /\bPNY\b/i.test(n)&&/verto/i.test(n)&&type==='dual'?'verto':
    /FTW3/i.test(n)?'ftw3':/XFX.*MERC/i.test(n)?'merc':/Red Devil/i.test(n)?'devil':
    /Hellhound/i.test(n)?'hellhound':/rog strix/i.test(n)&&type==='triple'?'strix30':
    /TUF/i.test(n)?'tuf':/NITRO\+/i.test(n)?'nitro':/PULSE/i.test(n)?'pulse':
    /ventus|gaming (x |z )?trio|suprim/i.test(n)?'msi':/aorus|windforce|gigabyte/i.test(n)?'gigabyte':'axial';
  const white=/white|aero(?! itx)|snow|\bice\b|pure\b|steel legend|spectral/i.test(n)&&!/dark/i.test(n);
  const maker=({astral:'ROG ASTRAL',strix30:'ROG STRIX',strix:'REPUBLIC OF GAMERS',tuf:'TUF GAMING',verto:'PNY',nitro:'SAPPHIRE',pulse:'SAPPHIRE',
    ftw3:'EVGA FTW3',devil:'RED DEVIL',hellhound:'HELLHOUND',merc:'XFX',msi:'msi',gigabyte:/aorus/i.test(n)?'AORUS':'GIGABYTE',founders:''})[family]??
    (/^(NVIDIA|AMD|Intel|Özel|Radeon|GeForce)/i.test(n)?'':n.split(' ')[0].toUpperCase());
  const brand=/radeon|\bRX /i.test(chip)?'RADEON':/arc\b/i.test(chip)?'intel ARC':/GTX/i.test(chip)?'GEFORCE GTX':/RTX/i.test(chip)?'GEFORCE RTX':'GPU';
  const hub=({astral:'ROG',ftw3:'EVGA',strix:'ROG',strix30:'ROG',nitro:'S',devil:'PC',hellhound:'PC'})[family]??(family==='tuf'?'TUF':family==='pulse'?'PULSE':maker);
  return {family,white,brand,maker,hub,blades:family==='verto'?9:family==='founders'?9:11,
    both:type==='pass'&&/RTX (50|3060 Ti|3070(?! Ti))/i.test(chip)};
}

function outline(w,h,r){
  const path=new T.Shape();
  path.moveTo(r,0);path.lineTo(w-r,0);path.lineTo(w,r);path.lineTo(w,h-r);
  path.lineTo(w-r,h);path.lineTo(r,h);path.lineTo(0,h-r);path.lineTo(0,r);path.closePath();return path;
}
function opening(s,x,y,r){const path=new T.Path();path.absarc(x,y,r,0,Math.PI*2,true);s.holes.push(path);}
function polygon(s,points){const path=new T.Path();for(const [i,p] of points.entries())i?path.lineTo(...p):path.moveTo(...p);path.closePath();s.holes.push(path);}

export function cardBody({card,gpu,design,detail,len:L,thick:H,breadth:B,root,mesh,box,disc,fan,word,plane,tube,wired,vertical}){
  const type=design.type,look=cardStyle(card,type),{family,white,brand,maker}=look;
  const strix=family==='strix',pny=family==='verto',fe=family==='founders',pass=type==='pass',blower=type==='blower';
  const astral=family==='astral',nitro=family==='nitro',merc=family==='merc',ftw3=family==='ftw3',devil=family==='devil';
  const count={single:1,dual:2,triple:3,quad:4,pass:2,hybrid:1,blower:1}[type];
  const black=0x0c0d11,body=white?0xd4d7da:astral?0x4b505a:fe?0x171a1c:family==='nitro'?0x636772:pny?0x26262c:0x1c1e24;
  const trim=white?0xadb3b9:merc||astral?0x9da0a6:fe?0xb1a89b:family==='tuf'?0x545656:0x363a43;
  const accent=({devil:0xb81621,ftw3:0x9d191b,merc:0x969899,pulse:0xda2336,msi:0x8a9099,tuf:0xa9a388,gigabyte:0x696e73,verto:0x17181a,strix:0xc50c3d})[family]??trim;
  const h=H/2,margin=Math.min(5,L*.025),w=L-2*margin,b=B*.955,z=B-b,mid=z+b/2;
  const depth=H*.27,face=-h+.6,back=h-.65,step=w/count;
  const radius=Math.min(step*(pny?.387:fe?.425:.452),b*.453,fe?64:56);
  const r=blower?Math.min(.32*b,.205*w):radius;
  const centers=Array.from({length:count},(_,i)=>({x:margin+(blower?.757*w:step*(i+.5+(pny?(i?-.024:.024):0))),up:pass&&!look.both&&i===1}));
  if(astral)centers.push({...centers[2],up:true});
  const badge=text=>word(text,white?'#202328':'#f0f2f3');
  const plate=(shape,x,y,z,t,col)=>{
    const g=new T.ExtrudeGeometry(shape,{depth:t,bevelEnabled:false,curveSegments:30});
    g.rotateX(Math.PI/2);return mesh(root,g,x,y,z,col,true,{roughness:.43,metalness:.42});
  };
  const stripe=(ax,az,bx,bz,y,width,tone,d=.48)=>{
    box((ax+bx)/2,y,(az+bz)/2,Math.hypot(bx-ax,bz-az),d,width,tone).rotation.y=-Math.atan2(bz-az,bx-ax);
  };
  const topType=(x,y,v,str,width,height)=>{
    if(!str)return;
    const m=plane(x,y,v,width,height,badge(str));m.rotation.x=-Math.PI/2;
  };
  // Short PCB leaves the distal heatsink exposed through the exhaust opening.
  const short=fe&&/RTX 50/i.test(card.chip||card.name),pcb=short?w*.235:pass?w*.49:astral?w*.627:w*.71,
    pcbX=short?L/2:margin+pcb/2,core=pcbX-pcb*.04;
  box(pcbX,H*.373,mid,pcb,H*.04,b*.967,0x142020);
  box(core,H*.302,mid,Math.min(46,pcb*.51),H*.085,b*.35,0x616971,1);
  box(core,H*.239,mid,Math.min(pcb*.82,112),H*.054,b*.76,gpu.vapor?0xbd8958:0xa7a4a2);
  if(detail===2){
    for(const sign of [-1,1])for(let i=-2;i<=2;i++){
      const x=core+i*pcb*.073,v=mid+sign*b*.278;
      box(x,H*.316,v,pcb*.059,H*.07,b*.096,black);box(x,H*.268,v,pcb*.059,H*.024,b*.096,0x748995);
    }
    for(let i=0;i<10;i++)box(pcbX+pcb*.39,H*.304,mid+(i-4.5)*b*.078,pcb*.065,H*.105,b*.058,trim);
    const edge=Math.min(L*.4,83);
    box(margin+L*.2+edge/2,H*.371,z*.62,edge,H*.025,z,0x191b1c);
    for(let i=0;i<56;i++)if(i!==8)box(margin+L*.2+(i+.5)*edge/56,H*.372,z*.46,edge/70,H*.032,z*.86,0xc19653);
  }
  // Fin banks stop below both possible rotor planes. Preserve edited fin count and angle.
  for(let j=0;j<2;j++){
    const top=((pass&&!look.both)||astral)&&j===1?H*.20:j===1?H*.318:H*.211;
    const bottom=pass&&!look.both&&j===1?-H*.38:-H*.208;
    const n=detail?gpu.fins:14,span=.468*w,t=top-bottom,angle=gpu.angle*Math.PI/180;
    const pad=Math.min(t*.5*Math.abs(Math.sin(angle)),span*.33);
    for(let i=0;i<n;i++)box(margin+w*(j?.755:.245)+(span-2*pad)*((i+.5)/n-.5),(top+bottom)/2,mid,
      detail?gpu.foil:span/n*.68,t,b*.923,gpu.metal==='Cu'?0xa96942:i%4?0x61656a:0x878b90).rotation.z=angle;
  }
  if(detail)for(let i=0;i<gpu.pipes;i++){
    const v=mid+((i+.5)/gpu.pipes-.5)*b*.79;
    tube([[margin+3,0,v],[core,H*.142,v],[L*.56,0,v],[L*.83,H*.08,v],[L-margin-3,0,v]],Math.min(H*.085,gpu.pipeDia/2),pny||strix?0xa49c91:0xa66c49);
  }
  const front=outline(w,b,Math.min(b*.08,fe?10:strix?3:6)),rear=outline(w,b,Math.min(5,b*.06));
  for(const c of centers)opening(c.up?rear:front,c.x-margin,b/2,r);
  if(short){
    for(const c of centers)opening(rear,c.x-margin,b/2,r*.87);
  }else if(!astral&&(!pass||look.both)){
    const a=(strix?.675:pny?.715:.736)*w,e=.966*w,t=b*(strix?.089:.129),u=b-t;
    if(pny){
      const center=(u+t)*.5;
      polygon(rear,[[a,t],[e-7,t],[a,center-4]]);
      polygon(rear,[[a+9,center],[e,t+8],[e,u-8]]);
      polygon(rear,[[a,center+4],[e-7,u],[a,u]]);
    }else{
      const notch=strix?(e-a)*.38:Math.min(9,(e-a)/3);
      polygon(rear,[[a,(t+u)*.5],[a+notch,t],[e,t],[e,u],[a+notch,u]]);
      if(detail)for(let i=0;i<(strix?18:8);i++){
        const dx=(e-a)/(strix?18:8),x=margin+a+(i+.5)*dx;
        stripe(x-(strix?13:5),z+t,x+(strix?13:5),z+u,back-1.1,strix?2:2.7,body,1.7);
        if(strix)stripe(x+13,z+t,x-13,z+u,back-1.7,1.05,black,1);
      }

    }
  }
  if(pass&&!look.both)opening(front,centers[1].x-margin,b/2,r*.92);
  plate(front,margin,face+depth*.32,z,depth*.32,body);
  plate(rear,margin,back,z,Math.min(H*.062,2.8),white?body:fe?black:0x2c2d32);
  for(const c of centers){
    const sign=c.up?1:-1,y=sign*(h-.7-depth/2);
    if(blower){
      mesh(root,new T.CylinderGeometry(r*.42,r*.42,depth,40),c.x,y,mid,black);
      for(let i=0;i<36;i++){
        const a=i*Math.PI/18;box(c.x+r*.67*Math.cos(a),y,mid+r*.67*Math.sin(a),r*.55,depth*.85,1.4,trim).rotation.y=.33-a;
      }
    }else{
      fan(c.x,y,mid,2*r,'y',card.reverse&&c===centers[1]?-1:1,null,true,false,{...look,up:c.up,depth});
    }
    mesh(root,new T.TorusGeometry(r+.35,.56,6,72),c.x,sign*(h-.62),mid,fe?trim:black).rotation.x=Math.PI/2;
  }
  if(type==='hybrid')disc(root,L*.24,0,B-6,Math.min(13,H*.22),10,trim);
  // I/O bracket, connector surrounds and open grille at the rear of the chassis.
  const ioH=Math.min(H*.93,58),ioW=Math.min(117,b*.965),io=outline(ioW,ioH,1.5);
  if(detail)for(let i=0;i<16;i++)for(let j=0;j<4;j++){
    const x=ioW*(.052+i*.059),y=ioH*(.408+j*.145);
    polygon(io,[[x,y],[x+ioW*.045,y],[x+ioW*.045,y+ioH*.103],[x,y+ioH*.103]]);
  }
  const bracket=new T.ExtrudeGeometry(io,{depth:1.5,bevelEnabled:false});bracket.rotateY(-Math.PI/2);
  mesh(root,bracket,2,-ioH/2,mid-ioW/2,0x959697);
  box(margin*.5,0,mid,margin-1,ioH*.96,ioW*.965,black);
  for(let i=0;i<4;i++){
    const v=mid+ioW*(i-1.5)*.217;
    box(.4,-ioH*.312,v,.6,ioH*.195,ioW*.171,0xbbbbbb);box(.12,-ioH*.312,v,.22,ioH*.149,ioW*.146,black);
  }
  for(const end of [-1,1]){
    const v=mid+end*(b/2-1.65);
    box(L/2,-H*.292,v,w,H*.381,3.1,body,1);
    box(L/2,H*.418,v,w,H*.051,2.7,trim);
    for(const x of [margin+3,L-margin-3])box(x,H*.058,v,6,H*.68,3,body,1);
  }
  const sideY=-H*.284;
  if(pny){plane(L*.312,sideY,B-.025,L*.25,H*.302,badge('PNY'));plane(L*.79,sideY,B-.025,L*.327,H*.274,badge(brand));}
  else{
    plane(L*.206,sideY,B-.025,L*.31,Math.min(15,H*.298),badge(brand));
    if(maker)plane(L*.816,sideY,B-.025,L*.27,Math.min(13,H*.246),badge(maker));
  }
  // The optional twin route uses the existing solver anchor, including the rotated SUP01.
  const port=wired&&!vertical?L*.70:L*(pny?.554:strix?.604:short?.53:.635);
  if(card.connector!=='none'){
    const x=port,width=Math.min(24,L*.125);
    box(x,H*.219,B-7,width,H*.218,14,black,1);box(x,H*.225,B-1,width*.79,H*.127,2,0x393d44);
    for(let i=0;i<6;i++)box(x+(i-2.5)*width*.118,H*.217,B-.28,width*.073,H*.075,.4,black);
  }
  const y=face-.27;
  const raised=(points,tone)=>{
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,z)));
    plate(shape,0,face+.025,0,.54,tone);
  };
  if(strix){
    // Cut the two-tone fascia with the same circles as the fan recesses.
    for(const [i,tone] of [[0,0x254eac],[1,0xd61238]]){
      const x=step*(i+1);
      // A second plate with circular cutouts would split the strip into islands.
      // Intersect a thin face with the strip in its local UV coordinates instead.
      const geom=new T.ShapeGeometry(front,32),pos=geom.attributes.position;
      const data=[];
      for(let j=0;j<geom.index.count;j+=3){
        let points=[0,1,2].map(k=>{const idx=geom.index.getX(j+k);return [pos.getX(idx),pos.getY(idx)]});
        for(const [sign,offset] of [[1,-.34],[-1,-.038]]){
          const clipped=[],delta=p=>sign*(p[0]-x-step*(offset+.39*p[1]/b));
          for(let k=0;k<points.length;k++){
            const a=points[k],c=points[(k+1)%points.length],u=delta(a),v=delta(c);
            if(u>=0)clipped.push(a);
            if((u>=0)!==(v>=0))clipped.push(a.map((q,l)=>q+(c[l]-q)*u/(u-v)));
          }
          points=clipped;
        }
        for(let j=2;j<points.length;j++)for(const [a,v] of [points[0],points[j-1],points[j]])data.push(a+margin,face-.13,v+z);
      }
      const inlay=new T.BufferGeometry();inlay.setAttribute('position',new T.Float32BufferAttribute(data,3));inlay.computeVertexNormals();mesh(root,inlay,0,0,0,tone,true,{metalness:.29,roughness:.43});
      geom.dispose();
    }
    for(let j=0;j<6;j++)stripe(margin+10+j*9,B-3,margin+4+j*9,B-14,y,4.3,0xbfc3c7);
    topType(L*.164,back+.27,B*.167,brand,L*.29,b*.114);
    for(let j=0;j<7;j++){
      const x=L*(.341+j*.042),v=B*(.887-j*.098);
      stripe(x,v,x+L*.038,v-B*.18,back+.28,6.3,j%3===0?0xdadce2:0x9399a3);
    }
    for(const a of [-1,1])for(const v of [-1,1]){
      stripe(core+a*14,mid+v*14,core+a*30,mid+v*31,back+.29,4.4,0xb5b2ac);
      mesh(root,new T.CylinderGeometry(3.7,3.7,.5,16),core+a*30,back+.26,mid+v*31,0xb2a38e);
    }
    box(core,back+.25,mid,31,.48,31,0x8b8c8e);box(core,back+.51,mid,25,.18,25,black);
  }else if(fe){
    for(const dy of [face-.24,back+.22])for(const a of [-1,1]){
      stripe(L*.35,mid+a*b*.467,L*.65,mid-a*b*.467,dy,6,trim);
      stripe(margin+5,mid+a*(b/2-3),L-margin-5,mid+a*(b/2-3),dy,4,trim);
    }
    if(!look.both)topType(L*.197,back+.27,mid,card.chip?.replace('GeForce ','')||brand,L*.23,b*.12);
    for(const c of centers)for(const dy of [face-.22,back+.21]){
      const rr=(dy<0?c.up?.92:1:short?.87:1)*r;
      if(dy>0&&!c.up&&!short)continue;
      mesh(root,new T.TorusGeometry(rr+1.5,1.6,6,80),c.x,dy<0?face+1:back-1,mid,trim).rotation.x=Math.PI/2;
    }
  }else if(astral||nitro||merc||ftw3||devil||family==='strix30'||family==='tuf'||family==='msi'||family==='gigabyte'){
    const border=merc||astral?trim:devil?0x811118:ftw3?0x292c33:nitro?0x969ca4:accent;
    for(const sign of [-1,1]){
      const v=mid+sign*(b/2-3.3);
      stripe(margin+6,v,L-margin-6,v,y,merc?4:3,border);
      if(merc||nitro||astral)stripe(margin+6,v,L-margin-6,v,back+.26,3,border);
      if(ftw3||family==='strix30'||devil||family==='msi'||family==='tuf'||family==='gigabyte'){
        for(let i=1;i<count;i++){
          const x=margin+step*i,dir=family==='gigabyte'?-sign:1;
          for(let j=0;j<(devil?5:3);j++){
            const dx=(j-1)*step*.035;
            stripe(x+dx-dir*step*.106,v,x+dx+dir*step*.029,mid+sign*b*.247,y,devil?1.5:3.2,j===1?border:trim);
          }
        }
      }
      if(astral||merc||nitro)for(let i=1;i<count;i++){
        const x=margin+step*i;
        for(const d of [-1,1])stripe(x,mid+sign*b*.277,x+d*step*.16,v,y,astral?4:2,border);
      }
    }
    if(astral||ftw3||merc||nitro)for(const c of centers){
      const rr=astral?r+1.75:r+1;
      mesh(root,new T.TorusGeometry(rr,astral?1.45:.89,6,72),c.x,c.up?back-.84:face+.9,mid,border).rotation.x=Math.PI/2;
    }
    topType(L*.195,back+.27,B*.72,maker,L*.26,b*.12);
    topType(L*.505,back+.27,B*.28,brand,L*.223,b*.079);
    if(astral)for(let i=0;i<13;i++)stripe(L*(.32+i*.016),mid+b*.31,L*(.41+i*.016),mid-b*.035,back+.27,i%3?1:3,trim);
    if(merc||ftw3)for(let j=0;j<3;j++)for(let i=0;i<19;i++){
      const x=margin+w*(.06+.029*i);
      box(x,back+.25,mid+b*(j*.056+.028),w*.018,.42,b*.024,black);
    }
    if(devil)for(let i=0;i<8;i++)stripe(L*(.34+.022*i),mid-b*.08,L*(.46+.022*i),mid+b*.383,back+.26,2.2,i%2?0xb81a2b:trim);
    if((ftw3||nitro||family==='strix30'||astral)&&design.rgb&&card.rgb!==false){
      for(let i=0;i<36;i++)box(margin+w*(i+.5)/36,-H*.13,B-.72,w/36,ftw3?H*.098:2,1.43,new T.Color().setHSL(.48+i*.011,.94,.61).getHex(),0,root,false);
    }
  }else{
    if(pny){
      for(const sign of [-1,1]){
        const cx=L*.5,v=mid+sign*b*.49;
        raised([[cx-step*.215,v],[cx-step*.105,v],[cx,mid+sign*b*.22],[cx+step*.105,v],[cx+step*.215,v],[cx,mid+sign*.033*b]],0x3b3b41);
      }
    }
    topType(L*.174,back+.27,B*.718,maker||brand,L*.24,b*.11);
    topType(L*.575,back+.27,B*.25,brand,L*.24,b*.087);
    for(const end of [-1,1])for(const v of [-1,1])for(let j=0;j<4;j++){
      const x=end<0?margin+1:L-margin-1;
      stripe(x,mid+v*b*(.216+j*.062),x-end*step*.196,mid+v*b*(.345+j*.043),y,1.55,accent);
    }
    for(let i=1;i<count;i++)for(const v of [-1,1])for(const sign of [-1,1]){
      const x=margin+step*i;stripe(x,mid+v*b*.213,x+step*.14*sign,mid+v*b*.472,y,2,trim);
    }
  }
  if(detail)for(const [x,v] of [[.06,.114],[.06,.89],[.665,.11],[.665,.89],[.953,.068],[.953,.93],[.282,.37],[.282,.66],[.46,.37],[.46,.66]]){
    if((pass||astral)&&x>.5||short&&x<.4||strix&&x>.24&&x<.56)continue;
    const a=margin+x*w,c=z+b*v;
    mesh(root,new T.CylinderGeometry(2.2,2.2,.45,12),a,back+.245,c,black);
    box(a,back+.506,c,2.4,.1,.43,0x777676);
  }
  // Vented tail and individually segmented light guide around the Strix end cap.
  for(let i=0;i<9;i++)box(L-margin*.53,H*(i-4)*.104,mid,margin*.94,H*.053,b*.977,body);
  for(const sign of [-1,1])box(L-margin*.57,0,mid+sign*(b/2-2),margin,H*.94,3.8,trim);
  if(strix&&design.rgb&&card.rgb!==false){
    for(let i=0;i<13;i++){
      const tone=new T.Color().setHSL(.57+i*.029,1,.64).getHex();
      for(const sign of [-1,1])box(L-margin-2,H*(.434-i*.0724),mid+sign*(b/2-.86),6,H*.053,1.72,tone,0,root,false);
    }
    for(const sign of [-1,1])for(let i=0;i<20;i++)box(L-margin-2,sign*(h-.7),z+b*(i+.5)/20,6,1.32,b*.04,sign>0?0x469cff:0xf33d68,0,root,false);
  }else if(!pny&&!fe&&!ftw3&&!astral&&!nitro&&family!=='strix30'&&card.rgb&&design.rgb){
    box(L/2,-H*.108,B-.7,w*.88,1.1,1.4,family==='pulse'?0xeb3843:0x8bbafa,0,root,false);
  }
  return port;
}
