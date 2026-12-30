import {copy,db,slots,solve,validate,fanPressure,systemPressure,cfm} from './engine.js';
import {base,spec,fields,thermal,aperture,hydraulic} from './engineering.js';
import {partPreview} from './view.js';
import {layout,gpuTypes} from './design.js';
import {assess,newCableIssue} from './compatibility.js';
import {dot} from './mount.js';
import {kinds} from './hardware.js';

const $=id=>document.getElementById(id),fmt=(x,n=2)=>x.toLocaleString('tr-TR',{maximumFractionDigits:n});
export function chart(max,q,source,loss,xUnit,yUnit){
 if(!max)return '<p>Fan duruyor.</p>';
 const peak=source(0),x=v=>47+324*v/max,y=v=>110-94*v/peak;
 const path=fn=>Array.from({length:101},(_,i)=>{const t=max*i/100;return `${x(t)},${y(fn(t))}`}).join(' ');
 return `<svg viewBox="0 0 390 139" role="img" aria-label="Basınç ve sistem direnci. Çalışma noktası ${fmt(q)} ${xUnit}, ${fmt(source(q))} ${yUnit}">
 <defs><clipPath id="plotClip"><rect x="46" y="14" width="327" height="97"/></clipPath></defs>
 ${[0,.5,1].map(t=>`<path d="M47 ${y(t*peak)}H371 M${x(t*max)} 16V110" stroke="#344454"/><text x="40" y="${y(t*peak)+4}" text-anchor="end">${fmt(t*peak,1)}</text>`).join('')}
 <text x="6" y="13">${yUnit}</text><text x="47" y="130">0</text><text x="371" y="130" text-anchor="end">${fmt(max)} ${xUnit}</text>
 <g clip-path="url(#plotClip)" fill="none" stroke-width="2.3"><polyline points="${path(source)}" stroke="var(--a)"/><polyline points="${path(loss)}" stroke="var(--warm)" stroke-dasharray="5 3"/></g>
 <circle cx="${x(q)}" cy="${y(source(q))}" r="4" fill="white"/></svg>
 <p><b>${fmt(q)} ${xUnit} · ${fmt(source(q))} ${yUnit}</b> &nbsp; <span class="cool">— Basınç</span> &nbsp; <span class="warm">┄ Direnç</span></p>`;
}
const names={size:'Sınıf (mm)',thick:'Kalınlık (mm)',frameWidth:'Çerçeve (mm)',max_rpm:'Azami RPM',noise:'Ses (dBA)',depth:'Derinlik / kule yüksekliği (mm)',length:'Uzunluk (mm)',breadth:'Genişlik (mm)',height:'Yükseklik (mm)',width:'Genişlik (mm)',maxGPU:'GPU sınırı (mm)',maxCPU:'Kule sınırı (mm)',maxPSU:'PSU sınırı (mm)',recommended:'Önerilen PSU (W)',radLength:'Radyatör uzunluğu (mm)',drawingLength:'Çizimde uzunluk (mm)',radWidth:'Radyatör eni (mm)',radDepth:'Radyatör kalınlığı (mm)',hose:'Hortum (mm)',pumpMin:'Pompa alt RPM',pumpMax:'Pompa üst RPM',pumpSize:'Pompa bloğu (mm)',span:'Kule eni (mm)',stackDepth:'Kule derinliği (mm)',default_rpm:'Fan RPM',roof:'Üst radyatör (mm)',front:'Ön / yan radyatör (mm)'};
Object.assign(names,{publishedGap:'Yayımlanan fin aralığı (mm)',fanDepth:'Fan kalınlığı (mm)',sinkHeight:'Fansız yükseklik (mm)',ratedPump:'Pompa anma devri (RPM)',radiator_size:'Radyatör sınıfı (mm)'});
Object.assign(names,{top120:'Üst 120 mm fan adedi',bottom120:'Alt 120 mm fan adedi',side120:'Yan 120 mm fan adedi',front120:'Ön 120 mm fan adedi',hosePair:'İki hortum (mm)'});
Object.assign(names,{top140:'Üst 140 mm fan adedi',bottom140:'Alt 140 mm fan adedi',side140:'Yan 140 mm fan adedi',front140:'Ön 140 mm fan adedi'});
Object.assign(names,{shroud120:'PSU kapağı 120 mm fan adedi',aioThreshold:'AIO kalınlık eşiği (mm)',maxGPUThickAio:'Eşik aşılınca GPU sınırı (mm)'});
function provenance(m,k,key){
 if(m.calculated?.includes(key))return m.axisAssumed?'Eksen sırası varsayıldı':'Hesaplandı';
 if(m.published?.includes(key))return 'Üretici';
 if(m.scaled?.includes(key))return 'Çizimden yaklaşık';
 if(m.custom&&Object.hasOwn(m.custom.fields,key))return 'Yerel kayıt';
 if(m.origin==='Ponce'&&['length','thick','breadth'].includes(key))return 'Ponce';
 if(m.origin==='PC Part Dataset'&&((k==='fan'&&['size','max_rpm','max_cfm','noise'].includes(key))||(k==='gpu'&&key==='length')))return 'Katalog';
 return 'Tahmin';
}
export function engineeringUI({s,apply,modal,safe,json}){
 let draft=copy(s);
 const before=solve(s),mounted=assess(s),options=['case','gpu','cooler',...Object.keys(s.fans).filter(i=>s.fans[i].dir)];
 modal('Mühendislik editörü',`<select id="engPart" aria-label="Kurulu parça">${options.map(i=>`<option value="${i}">${kinds[i]??slots[i]} · ${safe((s.fans[i]?db.fan[s.fans[i].model]:db[i][s[i]]).name)}</option>`).join('')}</select>
 <div class="engGrid"><div><div id="engFields"></div><div id="engSources"></div></div>
 <div class="engCheck"><div id="engView"><canvas id="engCanvas" aria-label="Üç boyutlu parça önizlemesi"></canvas><button id="engStl" class="sub">STL ↓</button></div>
 <div id="engOutput"></div><div id="engDelta" role="status"></div><p id="engIssues" class="warm"></p></div></div>
 <div class="engFoot"><div class="err" id="engError" role="alert"></div><div class="choices"><button id="engReset" class="sub">Parçayı sıfırla</button><button class="primary" id="engApply">Profile uygula</button></div></div>`);
 const dialog=$('dialog'),preview=partPreview($('engCanvas'));dialog.className='engineering';
 let slot,k,id,m,def,timer;
 dialog.addEventListener('close',()=>{clearTimeout(timer);preview.dispose()},{once:true});
 $('engStl').disabled=!preview.save;$('engStl').onclick=()=>preview.save();
 const targets=()=>draft.fans[slot]?.rad?Object.keys(draft.fans).filter(i=>draft.fans[i].rad):[slot];
 function controls(){
  slot=$('engPart').value;k=draft.fans[slot]?'fan':slot;id=draft.fans[slot]?.model??draft[k];m=db[k][id];def=spec({...draft,tuning:null},k,id);
  const v=spec(draft,k,id),mount=draft.mounts?.[slot]??[0,0,0];
  const input=(key,value,[name,lo,hi,int])=>`<label><span>${name}<small id="from-${key}"></small></span>${typeof lo==='string'||hi===1&&int?`<select data-param="${key}">${[lo,hi].map((n,j)=>`<option value="${n}" ${n===value?'selected':''}>${typeof n==='string'?n:j?'Evet':'Hayır'}</option>`).join('')}</select>`:`<input data-param="${key}" required type="number" min="${lo}" max="${hi}" step="${int?1:'any'}" value="${value}">`}</label>`;
  $('engFields').innerHTML=Object.entries(v).map(([key,val])=>input(key,val,fields[key])).join('')+
   (k==='fan'?`<p>Aynı modeldeki tüm fanlar etkilenir. Konum ${draft.fans[slot].rad?'radyatör grubuna':'bu yuvaya'} uygulanır.</p>`+mount.map((n,j)=>input('xyz'[j],n,[`Δ${'XYZ'[j]} · mm`,-200,200])).join('')+`<button id="engRotor" class="sub">OpenFOAM · Rotor JSON ↓</button>`:v.fpi?input('pump',draft.design.pump,['Pompa · RPM',m.pumpMin??500,m.pumpMax??4500,1]):'');
  const links=[[m.source,'Üretici'],[m.drawing,'Teknik çizim'],[m.step,'STEP'],[m.origin==='Ponce'&&'https://marcosponce.com/sff-gpu-dimensions-database/','Ponce'],[m.origin==='PC Part Dataset'&&'https://github.com/docyx/pc-part-dataset','Veri kümesi']].filter(a=>a[0]);
  $('engSources').innerHTML=`<p>${links.map(([href,title])=>`<a href="${safe(href)}" target="_blank" rel="noopener">${title} ↗</a>`).join(' · ')}</p>`+Object.entries(names).filter(([key])=>m[key]!=null).map(([key,label])=>`<p>${label}: <b>${safe(Array.isArray(m[key])?m[key].join(' / ')||'—':m[key])}</b> · ${provenance(m,k,key)}</p>`).join('')+`<p>Ölçüler ürün kaydına aittir. Montaj, eğriler ve sıcaklıklar yaklaşık. ${m.step?'CAD sadeleştirildi. Delik deseni ve sac ayarları akış hesabında kullanılır.':''}${m.custom?.mesh||k==='gpu'&&draft.mesh?'İçe aktarılan yüzey sabittir. Parametreler hızlı hesaba uygulanır.':''}</p>`;
  if(m.sku)$('engSources').insertAdjacentHTML('beforeend',`<p>Üretici · ${safe(m.sku)} · ${gpuTypes[m.type]} · ${m.tdp_watts} W. ${m.dimensionUnit==='in'?'Ölçüler 25,4 mm/inç ile çevrildi.':''} Eksen sırası dış ölçülere göre uyarlandı.</p>`);
  update(true);
 }
 function update(now=false){
  const previous=draft;draft=copy(draft);
  clearTimeout(timer);$('engError').textContent='';$('engApply').disabled=true;
  if($('engRotor'))$('engRotor').disabled=true;
  try{
   const edits={},pos=[0,0,0];
   for(const el of $('engFields').querySelectorAll('[data-param]')){
    const key=el.dataset.param,value=key==='metal'?el.value:Number(el.value);
    if(!el.validity.valid)throw Error(`${el.parentElement.firstChild.firstChild.textContent}: ${el.min} – ${el.max}${el.step==='1'?' · tam sayı':''}`);
    let source='Profil';
    if(key==='pump')draft.design.pump=value;
    else if(['x','y','z'].includes(key))pos['xyz'.indexOf(key)]=value;
    else if(value!==def[key]){edits[key]=value;source='Kullanıcı'}else source=provenance(m,k,key);
    if(k==='fan'&&value===def[key]&&def[key]!==base(k,m)[key])source=key==='hub'?'ARCTIC CFD':'Çaptan hesap';
    $('from-'+key).textContent=source;
   }
   draft.tuning??={};if(Object.keys(edits).length)draft.tuning[id]=edits;else delete draft.tuning[id];
   if(!Object.keys(draft.tuning).length)delete draft.tuning;
   if(k==='fan'){
    const axis=layout(draft).fans.find(a=>a.key===slot).normal;
    if(Math.abs(dot(pos,axis))>.01&&!['free','bracket'].includes(draft.fans[slot].mountMode))throw Error('Normal kayma için fan menüsünde özel braket veya serbest deney seçin.');
    draft.mounts??={};for(const target of targets())if(pos.some(Boolean))draft.mounts[target]=pos;else delete draft.mounts[target];
    if(!Object.keys(draft.mounts).length)delete draft.mounts;
   }
   validate(draft);
   const result=solve(draft),v=spec(draft,k,id),g=layout(draft);
   let text='';
   if(k==='case')text=`<p><b>%${fmt(aperture(v)*100)}</b> açık alan · kare dizilim<br>${g.D} × ${g.H} × ${g.W} mm · ${fmt(result.volume,1)} L</p>`;
   else if(k==='fan'){
    const f=result.fans[slot],max=(f.curve?.at(-1)[0]??f.rotor.q)*f.rpm/m.max_rpm,center=g.fans.find(a=>a.key===slot).fanCenter;
     text=`<p>${f.rpm} RPM · ${f.evidence?(f.evidence.lab?'Cybenetics':'ARCTIC CFD')+' · ölçekli':f.curve?'Yuva eğrisi öncelikli':'Tahmini P–Q'}${f.paired?' · Çift fan':''} · Burulma ${fmt(v.root-v.end)}°</p>`+chart(max,f.q,q=>fanPressure(f,q)*(f.paired?2:1),q=>systemPressure(f,q,f.dir*f.dp),'CFM','Pa')+`<p>Yaklaşık merkez XYZ: ${center.map(n=>fmt(n)).join(' / ')} mm</p>`;
    const inlet=f.q*cfm/(Math.PI*((m.size/2-v.rim)**2-(v.hub/2)**2)*1e-6);
    $('engRotor').disabled=f.rpm<100||f.rpm>6000||inlet<.05||inlet>15;
    text+=`<p>Rotor deneyi · ${fmt(inlet)} m/s sabit giriş. ${$('engRotor').disabled?'Gerekli: 100–6.000 RPM, 0,05–15 m/s.':'Kasa ve filtreler hariç.'}</p>`;
    const legacy=solve(draft,true).fans[slot];
    $('engRotor').textContent='OpenFOAM · V5 rotor deneyi ↓';
    $('engRotor').onclick=()=>json('rotor.json',{...v,size:m.size,thick:m.thick??24,rpm:legacy.rpm,inlet:legacy.q*cfm/(Math.PI*((m.size/2-v.rim)**2-(v.hub/2)**2)*1e-6)});
   }else{
    const t=thermal(v,k,m);
    text=`<p>Fin aralığı <b>${fmt(t.gap)} mm</b> · Yüzey <b>${fmt(t.area,3)} m²</b><br>Etkin alan ${fmt(t.effective,3)} m² · 1 m/s’de ${fmt(t.linear+t.quadratic)} Pa</p>`;
    if(v.fpi){const h=hydraulic(v,m,draft.design.pump),loop=result.loop;
     text+=`<p>Pompa · tahmini P–Q</p>`+chart(h.free,loop.q,q=>h.pump(q)/1000,q=>h.loss(q)/1000,'L/dk','kPa')+`<p>Blok girişi ${fmt(loop.cold)} °C · Çıkış ${fmt(loop.hot)} °C<br>Sıvıya aktarılan ısı: ${fmt(loop.C*(loop.hot-loop.cold))} W</p>`;}
   }
   $('engOutput').innerHTML=text;
   $('engDelta').innerHTML='<h3>Başlangıç → Taslak · tahmin</h3>'+[['cpuT','CPU','°C'],['gpuT','GPU','°C'],['input','Giriş','CFM'],['p','Kasa','Pa']].map(([key,title,unit])=>`<p>${title}<b>${fmt(before[key])} → ${fmt(result[key])} ${unit}</b></p>`).join('');
   const report=assess(draft);
   $('engIssues').textContent=report.issues.join(' · ');
   const draw=()=>{preview.show({...draft,detail:2},k,slot);$('engStl').disabled=!preview.save;};
   if(now)draw();else timer=setTimeout(draw,200);
   $('engApply').disabled=!!newCableIssue(mounted,report);
  }catch(e){draft=previous;$('engError').textContent=e.message;$('engOutput').textContent='Geçersiz değişiklik taslağa alınmadı.';$('engDelta').textContent='';$('engStl').disabled=true;return;}
  $('engStl').disabled=!now||!preview.save;
 }
 $('engFields').oninput=()=>update();$('engPart').onchange=controls;
 $('engReset').onclick=()=>{if(draft.tuning)delete draft.tuning[id];if(k==='fan'&&draft.mounts)for(const i of targets())delete draft.mounts[i];if(def.fpi)draft.design.pump=2200;controls()};
 $('engApply').onclick=()=>apply(validate(draft));controls();
}
