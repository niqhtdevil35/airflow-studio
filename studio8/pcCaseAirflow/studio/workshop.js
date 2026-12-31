import {partPreview} from './view.js';
import {layout} from './design.js';
import {gpuKits,mountAllowed} from './gpu-mount.js';
import {copy,validate,db} from './engine.js';
import {assess} from './compatibility.js';
import methods from './methods.json' with {type:'json'};

const $=id=>document.getElementById(id);
const value=(n,suffix=' mm')=>Number.isFinite(n)?Number(n.toFixed(2))+suffix:'—';
const pct=n=>Number.isFinite(n)?value(n*100,' %'):'—';

// A YZ section through the narrowest fan rim, in the case's millimetre frame.
function section(m,t){
  const glass=m?.measurements.glassZ;
  if(glass==null)return '';
  const f=m.fans.reduce((a,b)=>a.min<=b.min?a:b),u=m.axes[2],n=m.normal;
  const mid=f.p,edge=f.closest,r=f.radius,scale=Math.min(90/r,174/Math.max(1,glass-mid[2]));
  const point=p=>[246+(p[2]-mid[2])*scale,122-(p[1]-mid[1])*scale];
  const offset=(v,k)=>point(mid.map((a,i)=>a+k*v[i]));
  const [x,y]=point(edge),g=point([0,0,glass])[0];
  return `<svg viewBox="0 0 480 244" role="img" aria-label="${t('Fan ve cam kesiti','Fan to glass section')}" style="width:100%;background:#0c151f;border-radius:8px">
    <g stroke="#7389a0" fill="#1f3144"><polygon points="${[-1,1].flatMap(sign=>[0,-m.size[1]].sort((a,b)=>sign*(a-b)).map(k=>point(mid.map((a,i)=>a+sign*r*u[i]+k*n[i])))).join(' ')}"/></g>
    <path d="M${offset(u,-r)} L${offset(u,r)}" stroke="#73e4f6" stroke-width="5"/>
    <path d="M${g} 12 V226" stroke="#88b9db" stroke-width="4"/>
    <path d="M${x} ${y} H${g} M${x} ${y-7} v14 M${g} ${y-7} v14" stroke="#ffc574" stroke-width="3"/>
    <g fill="#ddf3ff" font-size="17"><text x="14" y="28">Y ↑ · Z →</text><text x="14" y="58" fill="#ffc574">min ${value(f.min)}</text><text x="${g-5}" text-anchor="end" y="238">${t('Cam','Glass')}</text></g></svg>`;
}

export function sources({modal,safe,ui}){
  modal(ui('Kaynaklar ve yöntemler','Sources and methods'),`<label class="field">${ui('Konu ara','Find a topic')}<input id="methodQuery" type="search" placeholder="filtre / fan / GPU"></label><div id="methods" aria-live="polite"></div>`);
  const normalize=x=>x.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i');
  const search=()=>{
    const terms=normalize($('methodQuery').value).match(/[\p{L}\d]+/gu)??[];
    $('methods').innerHTML=methods.filter(m=>{
      const text=normalize([m.title,m.tr,m.en,m.keywords,m.url].join(' '));
      return terms.every(t=>text.includes(t));
    })
      .map(m=>`<p><a target="_blank" rel="noopener noreferrer" href="${safe(m.url)}">${safe(m.title)} ↗</a><br>${safe(ui(m.tr,m.en))}</p>`).join('')||ui('Sonuç yok.','No matches.');
  };
  $('methodQuery').oninput=search;search();
}

// Preview only: no solver is run and the draft stays intact until Apply.
export function workshop({s,modal,apply,safe,ui:t}){
  const existing=s.design.gpuMount;
  const fixed=layout(s).frontCard;
  const kits=Object.entries(gpuKits).sort(([a],[b])=>Number(mountAllowed(s,b))-Number(mountAllowed(s,a)));
  const options=kits.map(([key,k])=>`<option value="${key}" ${mountAllowed(s,key)?'':'disabled'}>${safe(key==='experimental'?t(k.name,'Experimental adjustable bracket'):k.name)}${mountAllowed(s,key)?'':t(' · kasa desteklenmiyor',' · unsupported case')}</option>`);
  const poses=[['horizontal',t('Yatay','Horizontal'),0,0],['near',t('Cama yakın','Near glass'),0,0],['inset',t('İçeri','Inset'),0,24],['tilt',t('Eğimli','Tilted'),10,24]];
  modal(t('GPU · Montaj biçimi','GPU · Mount orientation'),`<div class="workshop">
    <strong>${safe(db.gpu[s.gpu].name)}</strong>
    ${fixed?`<p>${t('Özel ön montaj · arka braket kullanılamaz.','Front mount · rear brackets unavailable.')}</p>`:`
    <div class="poses">${poses.map(([id,label],i)=>`<button class="sub" data-pose="${id}"><canvas width="340" height="192"></canvas>${'ABCD'[i]} · ${label}<small></small></button>`).join('')}</div>
    <p>${t('B–D deneysel braket · aynı kamera ve donanım. Sayılar fan ile cam arasındaki en dar aralıktır.','B–D use an experimental bracket with the same camera and hardware. Values show minimum fan-to-glass distance.')}</p>
    <label class="field">${t('Braket seç','Select bracket')}<select id="gpuKit"><option value="horizontal">PCIe · ${poses[0][1]}</option>${options.join('')}${s.design.vertical&&!existing?`<option value="legacy">${t('Eski dikey kayıt · kit bilinmiyor','Legacy vertical · unknown kit')}</option>`:''}</select></label>
    <div id="mountControls"></div>
    <div class="mountStudy"><div><canvas id="gpuPreview"></canvas><div class="choices"><button class="sub" id="backGpu">${t('Arka yüz','Rear view')}</button><button class="sub" id="photoGpu">PNG</button></div><div id="glassSection"></div></div><div id="gpuReport" role="status"></div></div>
    <div class="choices"><button class="sub" id="suggestMount">${t('Yakın ayarı önizle','Preview nearby setting')}</button><button class="primary" id="applyGpu">${t('Uygula','Apply')}</button></div>`}</div>`,true);
  if(fixed)return;
  const kit=$('gpuKit'),canvas=$('gpuPreview'),preview=partPreview(canvas);
  $('dialog').addEventListener('close',()=>preview.dispose(),{once:true});
  $('backGpu').onclick=()=>preview.reverse?.();
  $('photoGpu').disabled=!preview.photo;
  $('photoGpu').onclick=()=>{
    const a=document.createElement('a');a.href=preview.photo();a.download='gpu.png';a.click();
  };
  const make=(id,angle=0,depth=0,height=0)=>{
    const x=copy(s);
    x.design.vertical=id!=='horizontal';
    if(id==='horizontal'||id==='legacy')delete x.design.gpuMount;
    else {
      if(id!=='experimental')Object.assign(x.design,{gx:0,gy:0,gz:0});
      x.design.gpuMount={kit:id,angle,depth,height};
    }
    return x;
  };
  let current,proposal;
  const candidate=()=>make(kit.value,...['angle','depth','height'].map(key=>Number($('gpu-'+key)?.value??0)));
  function update(){
    current=null;proposal=null;$('applyGpu').disabled=true;$('suggestMount').hidden=true;
    for(const field of $('mountControls').querySelectorAll('input'))field.nextElementSibling.textContent=field.value+field.dataset.unit;
    try{
      const x=candidate(),m=layout(x).gpuMount,k=gpuKits[kit.value];
      preview.show(x,'gpu',null,true);
      $('glassSection').innerHTML=section(m,t);
      const q=m?.measurements;
      const lines=[m?.blocked?t('Mekanik olarak engelli','Mechanically blocked'):m?t('Geometri denetimi','Geometry check'):kit.value==='legacy'?t('Ölçü eksik','Missing dimensions'):'PCIe'];
      if(m){
        lines.push(`${t('Cam · min / tipik','Glass · min / typical')}: ${value(q.min)} / ${value(q.typical)}`,
          `${t('Serbest emiş','Free intake')}: ${pct(q.freeRatio)}`,
          `${t('Örtüşme · taban / yan','Overlap · bottom / side')}: ${pct(q.bottomRatio)} / ${pct(q.sideRatio)}`,
          `Riser: ${value(q.riserMm)} / ${value(q.riserLimit)}${k.gen?` · PCIe ${k.gen}.0`:''}`);
        if(k.source&&['gx','gy','gz'].some(key=>s.design[key]))lines.push(t('Kit, serbest GPU ofsetlerini sıfırlar.','Kit resets free GPU offsets.'));
        m.fans.forEach((f,i)=>lines.push(`Fan ${i+1}: ${value(f.min)} / ${value(f.typical)} · ${pct(f.overlap)} ${f.obstacles.join(', ')}`));
        if(!m.blocked)lines.push(t('Uygun · yalnız modellenen sınırlar','Fits modeled bounds only'));
        const labels={GPU_DIMENSIONS:t('Ölçü eksik · ankraj, port, kablo bükümü','Missing dimensions · anchor, ports, cable bend'),GPU_SOLVER:t('Çözücü desteklemiyor · CFD','Solver unsupported · CFD'),GPU_INTAKE:t('Hava girişi kısıtlı','Restricted intake')};
        const en={GPU_HOSE:'AIO hose intersects GPU',GPU_BOUNDARY:'Outside case',GPU_COLLISION:'Collision',GPU_CABLE:'Cable route obstructed',GPU_CABLE_BOUNDARY:'Cable outside case',GPU_CARD_SLOTS:'Card exceeds kit slot limit',GPU_CASE:'Unverified case and bracket pairing',GPU_PORT:'Check I/O access at the highest stop (manual p. 13)',GPU_PORT_ACCESS:'Estimated I/O route blocked',GPU_RESERVE:'Check the card manufacturer’s installation allowance',GPU_LENGTH:'Card plus offset exceeds case limit',GPU_RISER_SHORT:'Route exceeds riser length'};
        for(const d of m.diagnostics){
          const part=/^GPU_(BOUNDARY|COLLISION|CABLE)/.test(d.code)?d.description.split(' · ').slice(0,-1).join(' · ')+': ':'';
          const label=labels[d.code]??t(d.description,part+(en[d.code]??d.description));
          const unit=t(d.unit,({temas:'contact',oran:'ratio'})[d.unit]??d.unit);
          lines.push(`${d.code} · ${label}`+(d.actual==null?'':` · ${value(d.actual,'')} / ${d.allowed??'—'} ${unit??''}`));
        }
      }
      const assessment=assess(x);
      for(const issue of assessment.issues)if(!m?.diagnostics.some(d=>d.description===issue))lines.push(issue);
      $('gpuReport').innerHTML=lines.map(safe).join('<br>')+(k?.source?`<br><a href="${safe(k.source)}" target="_blank" rel="noopener noreferrer">${t('Üretici','Manufacturer')} ↗</a>`:'');
      if(m?.blocked){
        const options=[];
        for(const angle of k.angles??[m.angle,0])for(const height of k.heights??[m.height,0,10,20,30])for(const depth of [m.depth,0,10,20,30,40]){
          if(depth<k.depthRange[0]||depth>k.depthRange[1])continue;
          options.push({kit:m.kit,angle,depth,height,cost:Math.hypot(height-m.height,depth-m.depth,angle-m.angle)});
        }
        proposal=options.sort((a,b)=>a.cost-b.cost).find(o=>assess(make(o.kit,o.angle,o.depth,o.height)).status!=='FAIL');
        $('suggestMount').hidden=!proposal;
      }else if(assessment.status!=='FAIL'){
        current=validate(x);$('applyGpu').disabled=false;
      }
    }catch(e){$('gpuReport').textContent=e.message}
  }
  function controls(settings={}){
    const k=gpuKits[kit.value];
    const control=(key,name,values,[min,max],unit=' mm')=>{
      const n=settings[key]??0;
      return `<label>${name}${values?`<select id="gpu-${key}">${values.map(v=>`<option ${v===n?'selected':''} value="${v}">${v}${unit}</option>`).join('')}</select>`:`<input type="range" min="${min}" max="${max}" step="any" value="${n}" id="gpu-${key}" data-unit="${unit}" ${min===max?'disabled':''}><output></output>`}</label>`;
    };
    $('mountControls').innerHTML=k?control('height',t('Yükseklik','Height'),k.heights,[-60,80])+control('depth',t('İçeri','Inset'),null,k.depthRange)+control('angle',t('Eğim','Tilt'),k.angles,[-30,30],'°'):'';
    update();
  }
  for(const [id,,angle,depth] of poses){
    const b=document.querySelector(`[data-pose="${id}"]`),key=id==='horizontal'?id:'experimental';
    if(key!=='horizontal'&&!mountAllowed(s,key)){b.disabled=true;continue;}
    const x=make(key,angle,depth),m=layout(x).gpuMount;
    preview.show(x,'gpu',null,true);
    b.querySelector('canvas').getContext('2d').drawImage(canvas,0,0,340,192);
    b.querySelector('small').textContent=m?.blocked?t('Engel','Blocked'):m?value(m.measurements.min):'PCIe';
    b.onclick=()=>{kit.value=key;controls({angle,depth})};
  }
  kit.value=existing?.kit??(s.design.vertical?'legacy':'horizontal');
  kit.onchange=()=>controls();$('mountControls').oninput=update;
  $('suggestMount').onclick=()=>controls(proposal);
  $('applyGpu').onclick=()=>{if(current)apply(current)};
  controls(existing);
}
