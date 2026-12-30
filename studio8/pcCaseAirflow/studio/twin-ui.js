import {copy,db,slots,solve,validate,fanPressure,systemPressure,fit} from './engine.js';
import {library} from './hardware.js';
import {selectAssembly,assess,newCableIssue} from './compatibility.js';
import {controls,settings,curves,pumps,pressureComparison} from './twin-settings.js';
import {water,components,spectrum,aging,cables,calibrate,candidates} from './twin.js';
import {caseInput,sameCaseInput,case8Input} from './case-input.js';
import {channels,recordSample,sampleCSV,sampleLimit,timedCSV} from './measurements.js';
import {chart} from './engineering-ui.js';
import coarse from '../validation/long6-26/result.json' with {type:'json'};
import middle from '../validation/long6-36/result.json' with {type:'json'};
import extraMesh from '../validation/long6-38/result.json' with {type:'json'};
import extraHistory from '../validation/long6-38/residuals.csv';
import fine from '../validation/long6-48/result.json' with {type:'json'};
import slice from '../validation/long6-48/slice.csv';
import lowHistory from '../validation/long6-26/residuals.csv';
import midHistory from '../validation/long6-36/residuals.csv';
import highHistory from '../validation/long6-48/residuals.csv';
import relaxedCoarse from '../validation/relax6-26/result.json' with {type:'json'};
import relaxedMiddle from '../validation/relax6-36/result.json' with {type:'json'};
import relaxedFine from '../validation/relax6-48/result.json' with {type:'json'};
import relaxedSlice from '../validation/relax6-48/slice.csv';
import relaxedLow from '../validation/relax6-26/residuals.csv';
import relaxedMid from '../validation/relax6-36/residuals.csv';
import relaxedHigh from '../validation/relax6-48/residuals.csv';
import examples from '../validation/series6.json' with {type:'json'};

const pages={ambient:'Ortam ve sıcaklık',fans:'Fan verileri',routing:'Kablo ve hortum',loop:'Özel sıvı devresi',aging:'Ses ve toz',render:'3B görünüm',mesh:'Kasa CFD',measure:'Ölçüm ve cihazlar',search:'Optimizasyon',report:'Rapor'};
const $=id=>document.getElementById(id),num=(x,n=1)=>x==null?'—':x.toLocaleString('tr-TR',{minimumFractionDigits:n,maximumFractionDigits:n});
const grid=(heads,rows)=>`<div class="scroll"><table><thead><tr>${heads.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const metric=(a,b,unit='°C')=>[a,num(b)+' '+unit];
const origin=f=>f.evidence?.lab?`Cybenetics %${f.evidence.setting}`:f.evidence?'ARCTIC CFD':f.curve?'Yerel eğri':'Tahmini';
const models=library.case.filter(id=>db.case[id].step);
const panelCases=library.case.filter(id=>db.case[id].limits&&!db.case[id].step)
  .sort((a,b)=>db.case[a].name.localeCompare(db.case[b].name,'tr'));
const panelNames={front:'Ön',top:'Üst',bank:'Yan 1',side:'Yan',rear:'Arka',bottom:'Alt',shroud:'PSU üstü',under:'PSU örtüsü altı'};
const err=message=>{$('tError').textContent=message;};
const button=(id,label)=>`<button type="button" class="sub" id="${id}">${label}</button>`;

const trials=[
  {rows:[coarse,middle,fine],history:[lowHistory,midHistory,highHistory],slice,factors:'0,24 / 0,56 / 0,50 / 0,50'},
  {rows:[relaxedCoarse,relaxedMiddle,relaxedFine],history:[relaxedLow,relaxedMid,relaxedHigh],slice:relaxedSlice,factors:'0,15 / 0,38 / 0,35 / 0,35'},
  {rows:[coarse,extraMesh,fine],history:[lowHistory,extraHistory,highHistory],slice,factors:'0,24 / 0,56 / 0,50 / 0,50'},
];
function section(canvas,slice){
  const rows=Array.isArray(slice)?slice:slice.trim().split(/\r?\n/).map(line=>line.split(','));
  canvas.width=rows[0].length*8;canvas.height=rows.length*8;
  const ctx=canvas.getContext('2d');
  rows.forEach((line,i)=>line.forEach((v,j)=>{
    ctx.fillStyle=`hsl(${205-202*Math.min(1,Math.max(0,(Number(v)-22)/40))} 78% 54%)`;
    ctx.fillRect(j*8,i*8,8,8);
  }));
}

function exampleArchive(panel,draft,safe,json){
  const shape=db.case[draft.case];
  const active=shape.step?(shape.assembly||'o11d'):null;
  let input,reason;
  try{input=JSON.parse(JSON.stringify(caseInput(draft)));}catch(e){reason=e.message;}
  panel.insertAdjacentHTML('afterbegin',`<h3>Örnek sistemler · ${examples.length} kasa</h3>
    <label>Arşivdeki deney<select id="tExample">${examples.map(e=>`<option value="${e.key}" ${e.key===active?'selected':''}>${safe(e.input.name)}</option>`).join('')}</select></label>
    <label>Örnek çözümü<select id="tExampleTrial"><option value="0">İlk seri · 1.500 iterasyon</option><option value="1">Kontrol · 4.500 iterasyon</option></select></label>
    <p>k–ω SST · tek ağ · sabit fan debileri. İlk seride eşiği aşan sistemlerde düşük gevşetme katsayılarıyla kontrol yapıldı. Arşiv seçimi profilinizi değiştirmez.</p>
    <p id="tMatch" role="status"></p><p id="tPeak" role="status"></p><div id="tExampleStats"></div>
    <details id="tPlane"><summary>Sıcaklık kesiti ve blok ortalamaları</summary>
    <canvas id="tExampleSlice" role="img" aria-label="Örnek sisteme ait dikey sıcaklık kesiti"></canvas>
    <p id="tScale"></p><div id="tBlocks"></div><p>Blok ortalamaları yonga veya PSU sensör sıcaklığı olarak kullanılamaz. Farklı donanımlarla kasa sıralaması yapılmamalı.</p></details>
    ${button('tSaveExample','Kayıtlı deneyleri ve kesitleri indir · JSON')}<hr>`);
  const select=$('tExample'),trial=$('tExampleTrial');
  const refresh=()=>{
    const item=examples[select.selectedIndex];
    trial.disabled=!item.control;
    const e=trial.value==='1'?item.control:item,r=e.result;
    const match=sameCaseInput(input,e.input);
    $('tMatch').className=match?'':'warm';
    $('tMatch').textContent=match?'Taslağın kutu CFD girdisi bu kayıtla eşleşiyor.':reason?
      `Taslak karşılaştırılamadı: ${reason}`:'Taslağın CFD girdisi farklı. Aşağıdaki sonuçlar yalnızca seçili arşiv deneyine aittir.';
    $('tPeak').className=e.converged?'':'warm';
    $('tPeak').textContent=`Son 200 adımda tepe artık ${e.peak.toExponential(2)} (${e.field}, ${e.iteration}. adım). `+
      (e.converged?'10⁻⁵ eşiği geçildi. Ağ bağımsızlığı gösterilmedi.':'10⁻⁵ eşiği geçilemedi. Sıcaklıklar yalnızca son iterasyonu gösterir.');
    $('tExampleStats').innerHTML=grid(['Akışkan hücresi','Fan','Yük','Hava girişi','Hava çıkışı','ΔQ / Q'],[
      [num(r.air,0),e.input.fans.length,num(r.heat_W,0)+' W',num(r.inlet_C,2)+' °C',num(r.outlet_C,2)+' °C',r.imbalance.toExponential(2)]])+
      grid(['Giriş · L/s','Çıkış · L/s','Taşınan ısı · W','Isı farkı · W'],[[num(1000*r.in_m3s,3),num(1000*r.out_m3s,3),num(r.out_W,2),Math.abs(r.out_W-r.heat_W).toExponential(2)]]);
    section($('tExampleSlice'),e.slice_C);
    const cells=e.slice_C.flat();
    $('tScale').textContent=`Z = %${num(e.z_fraction*100)} · mavi ≤22 °C, kırmızı ≥62 °C. Kesit aralığı: ${num(Math.min(...cells))} – ${num(Math.max(...cells))} °C. Hücre değerleri JSON dosyasındadır.`;
    $('tBlocks').innerHTML=grid(['CPU °C','GPU °C','Anakart °C','PSU °C'],[['cpu','gpu','board','psu'].map(k=>num(r.solid_avg_C[k],2))]);
    $('tSaveExample').onclick=()=>json(`arsiv-${item.key}.json`,item);
  };
  select.onchange=()=>{trial.value='0';refresh();};trial.onchange=refresh;refresh();
}

function validationTable(rows=trials[0].rows){
  return grid(['Akışkan hücresi','p artığı','ΔQ / Q','Çıkış °C','GPU bloğu °C'],rows.map(row=>[num(row.air,0),row.residuals.p.toExponential(2),row.imbalance.toExponential(2),num(row.outlet_C,2),num(row.solid_avg_C.gpu)]));
}

function convergence(panel,trial){
  const colors=['#54daca','#ffc170','#ad9afa'];
  const series=trial.history.map(csv=>csv.trim().split(/\r?\n/).slice(1).map(row=>row.split(',').map(Number)));
  const peak=series.map(rows=>Math.max(...rows.slice(-200).flatMap(row=>row.slice(1))));
  $('tSummary').innerHTML=`<p>SIMPLE katsayıları (p / U / k / ω): ${trial.factors}</p>`+validationTable(trial.rows)+
    grid(['Ağ','En yüksek artık · son 200','Eşik 10⁻⁵','Basınç aralığı'],trial.rows.map((r,i)=>[['Kaba','Orta','İnce'][i],peak[i].toExponential(2),peak[i]<1e-5?'Geçti':'Geçemedi',num(r.pressure_span_Pa,2)+' Pa']))+
    `<p>Kaba ve ince ağda GPU bloğu ortalamaları arasındaki fark ${num(Math.abs(trial.rows[2].solid_avg_C.gpu-trial.rows[0].solid_avg_C.gpu),2)} °C. Ağ bağımsızlığı gösterilemedi.</p>`;
  section($('tSlice'),trial.slice);
  panel.innerHTML=`<label>İlk artık · logaritmik ölçek<select id="tResidual">${['p','Ux','Uy','Uz','k','omega'].map((name,i)=>`<option value="${i+1}">${name}</option>`).join('')}</select></label><div id="tGraph"></div>`;
  const draw=()=>{
    const col=+$('tResidual').value;
    const paths=series.map((rows,i)=>{
      const points=[];
      for(let j=0;j<rows.length;j+=15){
        const peak=Math.max(...rows.slice(j,j+15).map(row=>row[col]));
        points.push(`${(42+393*j/rows.length).toFixed(1)},${(12-14*Math.log10(Math.max(1e-10,peak))).toFixed(2)}`);
      }
      return `<polyline fill="none" stroke="${colors[i]}" stroke-width="1.7" points="${points.join(' ')}"/>`;
    });
    $('tGraph').innerHTML=`<svg viewBox="0 0 450 197" role="img" aria-label="Üç ağ için 15 iterasyonluk en yüksek artıklar">${[0,2,4,6,8,10].map(i=>`<path d="M42 ${12+i*14}H435" stroke="#354455"/><text x="34" y="${16+i*14}" text-anchor="end">${i?'1e−'+i:'1'}</text>`).join('')}${paths.join('')}${[1,1500,3000,4500].map((n,i)=>`<text x="${42+131*i}" y="167" text-anchor="middle">${n}</text>`).join('')}${['Kaba','Orta','İnce'].map((n,i)=>`<text fill="${colors[i]}" x="${75+133*i}" y="188">━ ${n}</text>`).join('')}</svg>`;
  };
  $('tResidual').onchange=draw;draw();
}

export function twinUI({s,modal,apply,view,safe,json,download}){
  let draft=copy(s),page='ambient',fanKey,experiment,deviceRows=[],sensorRows=[],visualDirty=false;
  const samples=[],names=channels.map(()=>'');
  let run='A',room='',cancelRead;
  draft.twin??={...settings};
  if(!s.twin&&db.case[s.case].step&&db.case[s.case].assembly){
    fit(draft);
    if(assess(draft).error){
      try{draft=selectAssembly(draft,draft.case);}catch{ /* Show mounting error in the dialog. */ }
    }
  }
  const t=draft.twin,baseline=solve(s),mounted=assess(s),dialog=$('dialog');
  modal('Dijital ikiz',`<div class="tTop" id="tTop"></div><div class="tGrid"><div id="tNav">${Object.entries(pages).map(([key,title])=>`<button data-tpage="${key}">${title}</button>`).join('')}</div><div id="tPane"><div id="tFields"></div><div id="tResult"></div></div></div><div class="tFoot"><div id="tError" role="alert"></div><div>${button('tRemove','İkizi kapat')}${button('tReset','Varsayılanlar')}<button id="tApply" class="primary">Profile uygula</button></div></div>`,true);
  dialog.classList.add('twin');
  dialog.addEventListener('close',()=>cancelRead?.(),{once:true});
  const top=$('tTop');
  $('tRemove').hidden=!s.twin;
  $('tRemove').onclick=()=>{const next=copy(s);delete next.twin;delete next.calibration;if(next.panelLayout||db.case[next.case].assembly){delete next.panelLayout;fit(next);}apply(next);};
  $('tApply').onclick=()=>{
    if(!check())return;
    const conflict=newCableIssue(mounted,assess(draft));
    if(conflict)return err(conflict);
    apply(draft);
  };
  $('tReset').onclick=()=>{Object.assign(t,settings);delete draft.calibration;experiment=null;visualDirty=true;show(page);};
  $('tNav').onclick=e=>{const next=e.target.dataset.tpage;if(next&&check())show(next);};
  function check(){
    const invalid=$('tFields').querySelector(':invalid');
    $('tApply').disabled=!!invalid;
    if(invalid){err(`Aralık: ${invalid.min} – ${invalid.max}`);return false;}
    try{validate(draft);err('');return true;}catch(e){err(e.message);$('tApply').disabled=true;return false;}
  }
  function show(key){
    page=key;
    for(const b of $('tNav').children)b.setAttribute('aria-pressed',b.dataset.tpage===key);
    const inputs={...controls[key]};
    if(key==='ambient')Object.assign(inputs,{wall:['Arka duvar · mm',100,0,500],altitude:['Rakım · m',0,0,4500],desk:['Masa altında',0,0,1,1],carpet:['Halı üzerinde',0,0,1,1]});
    $('tFields').innerHTML=Object.entries(inputs).map(([k,[label,,lo,hi,int]])=>{
      const value=(Object.hasOwn(t,k)?t:draft.design)[k];
      const el=k==='source'?`<select id="t_source">${['Tahmini','ARCTIC CFD','Cybenetics + ARCTIC'].map((x,i)=>`<option value="${i}" ${value===i?'selected':''}>${x}</option>`).join('')}</select>`:hi===1?`<input id="t_${k}" type="checkbox" ${value?'checked':''}>`:`<input id="t_${k}" type="number" required min="${lo}" max="${hi}" step="${int?1:'any'}" value="${value}">`;
      return `<label>${label}${el}</label>`;
    }).join('');
    $('tFields').oninput=e=>{
      const el=e.target,k=el.id.slice(2),owner=Object.hasOwn(t,k)?t:draft.design;
      if(el.validity.valid)owner[k]=el.type==='checkbox'?(owner===t?+el.checked:el.checked):+el.value;
      if(!check())return;
      if(!['render','routing','loop','aging'].includes(page)){experiment=null;delete draft.calibration;}
      visualDirty=true;draw();
    };
    if(check())draw();
  }
  function draw(){
    cancelRead?.();
    const r=solve(draft),c=components(draft,r),a=spectrum(draft,r),panel=$('tResult');
    top.innerHTML=`<div><strong>${safe(db.case[draft.case].name)}</strong><small>Taslak · hızlı model tahmini</small></div>`+[['CPU',r.cpuT,baseline.cpuT],['GPU',r.gpuT,baseline.gpuT],['Giriş',r.input,baseline.input]].map(([key,x,base])=>`<div><small>${key} · ${key==='Giriş'?'CFM':'°C'}</small><strong>${num(x)} <small>Δ ${x>base?'+':''}${num(x-base)}</small></strong></div>`).join('');
    if(page==='ambient'){
      panel.innerHTML=`<h3>Isı yolu ve bileşenler</h3>`+grid(['Bölge','Tahmin','Bölge','Tahmin'],[
        [...metric('Hava girişi',r.inlet),...metric('Dış geri emiş · tahmin',100*r.recirculated,'%')],
        [...metric('CPU içi',r.cpuT),...metric('IHS',c.ihs)],
        [...metric('Soğutucu tabanı',c.base),...metric('GPU sıcak nokta',c.hotspot)],
        [...metric('GPU plakası',c.plate),...metric('Arka plaka',c.back)],
        [...metric('VRAM',c.memory),...metric('VRM',c.mosfet)],
        [...metric('Anakart',c.board),...metric('PSU',c.psu)],
      ])+`<p>GPU güç dağılımı varsayımı: çekirdek %80 (${num(c.die)} W), bellek %12, VRM %8. PSU kaybı ${num(r.psuLoss)} W. Duvar, mobilya, nem ve hava hızı için yaklaşık düzeltmeler kullanılır. Oda sıcaklığını ana panelden değiştirin.</p>`;
    }else if(page==='fans'){
      const active=Object.keys(r.fans);if(!active.includes(fanKey))fanKey=active.find(k=>r.fans[k].evidence)||active[0];
      if(!fanKey){panel.innerHTML='<p>Etkin fan yok.</p>';return;}
      const f=r.fans[fanKey],m=db.fan[f.model],max=(f.curve?.at(-1)[0]??f.rotor.q)*f.rpm/m.max_rpm,e=f.evidence;
      panel.innerHTML=`<label>Yuva <select id="tSlot">${active.map(k=>`<option value="${k}" ${fanKey===k?'selected':''}>${slots[k]} · ${safe(db.fan[r.fans[k].model].name)}</option>`).join('')}</select></label>
        <p>${origin(f)} · ${f.rpm} RPM ${e?`· <a href="${e.source}" target="_blank" rel="noopener">Kaynak ↗</a> · Göbek / rotor Ø ${num(e.data.hub)} / ${num(e.data.diameter)} mm`:''}</p>`+
        chart(max,f.q,q=>fanPressure(f,q)*(f.paired?2:1),q=>systemPressure(f,q,f.dir*f.dp),'CFM','Pa')+
        `<p>Yerel eğri önceliklidir. Düzenlenmiş kanatlarda veya veri yoksa tahmini eğri kullanılır. Cybenetics yalnız P12 Max Black için, en yakın devir aralığından ölçeklenir. Diğer uyumlu fanlarda ARCTIC verisi kullanılır. Üreticinin CFD girdileri katalog uçlarından farklı olabilir.</p>`+
        (e?`<details><summary>Özgün noktalar · ölçekleme öncesi</summary>${grid(['CFM','mmH₂O','RPM','W'],(e.lab?curves.bench.points[e.setting/10-1]:e.data.points).map(([q,p,n,,w])=>[num(q,2),num(p,3),n||e.data.rpm,num(w,2)]))}</details>`:'');
      if(e?.lab)panel.insertAdjacentHTML('beforeend',`<details><summary>Cybenetics · 12 akustik nokta</summary>${grid(['PWM %','RPM','dBA'],curves.bench.noise.map(([p,n,v])=>[p,n,num(v)]))}<p>${f.labNoise==null?'Ölçüm aralığı dışında, tahmini ses kullanıldı.':`Tek fan için devirden ara değer: ${num(f.labNoise)} dBA.`} Ölçüm odasının gürültü tabanı 6 dBA. Kasa, uzaklık ve çoklu fan düzeltmeleri tahminidir. Basınç deneyindeki RPM değerleri yükle değişir.</p></details>`);
      if(e?.data===curves['p12-max']){
        const {rows,overall:x,groups}=pressureComparison();
        panel.insertAdjacentHTML('beforeend',`<details id="tCompare"><summary>ARCTIC ve Cybenetics · ${x.n} nokta</summary><p>Üretici eğrisini her ölçümün devrine ölçekledik. Fark = hesap − ölçüm. Ortalama fark ${num(x.bias,2)} Pa, ortalama mutlak fark ${num(x.mae,2)} Pa, RMSE ${num(x.rmse,2)} Pa. En büyük mutlak fark ${num(x.peak,2)} Pa.</p>`+
          grid(['Hız %','Nokta','RMSE Pa','En büyük |Δ| Pa'],groups.map((v,i)=>[10*(i+1),v.n,num(v.rmse,2),num(v.peak,2)]))+
          `<p>ARCTIC debi sütunu: C=0,95. Cybenetics basınç belirsizliği ±0,6727 Pa, debi belirsizliği 2√(1,82² + (0,0123176 Q)²) CFM. Farklar bu belirsizliklere göre ağırlıklandırılmadı. Kasa içinde ayrıca ölçüm gerekir.</p><p><a href="${curves['p12-max'].source}" target="_blank" rel="noopener">ARCTIC CFD ↗</a> · <a href="${curves.bench.source}" target="_blank" rel="noopener">Cybenetics 26FN83A ↗</a></p>${button('tPressure','80 noktayı JSON indir')}</details>`);
        $('tPressure').onclick=()=>json('p12-max-karsilastirma.json',{units:{pressure:'Pa',flow:'CFM'},sources:[curves['p12-max'].source,curves.bench.source],overall:x,groups,rows});
      }
      $('tSlot').onchange=e=>{fanKey=e.target.value;draw();};
    }else if(page==='routing'){
      const rows=cables(draft),contacts=assess(draft).cableIssues;
      panel.innerHTML=`<h3>Güzergâh kontrolü</h3><p>X arkadan öne, Y aşağıdan yukarıya, Z anakarttan cama doğru artar. Ara noktayı sürükleyin veya yüzde girin.</p>`+
        (contacts.length?`<p class="warm" role="status">${safe(contacts.join(' '))}</p>`:'')+
        (t.wires?`<svg id="tRoute" viewBox="0 0 320 170" aria-label="GPU kablosu ara noktası · şematik"><rect x="1" y="1" width="318" height="168" rx="8" fill="#0a111b" stroke="#36465b"/><path d="M160 96 L${3.2*t.viaX} ${170-1.7*t.viaY} L64 145" stroke="#49ddeb" fill="none" stroke-width="4"/><circle cx="${3.2*t.viaX}" cy="${170-1.7*t.viaY}" r="8" fill="#fff"/></svg>`:'')+
        (rows.length?grid(['Hat','Yol mm','Mevcut mm','Büküm R mm','Pay mm'],rows.map(v=>[v.name,num(v.length),num(v.available),num(v.bend),num(v.margin)]))+`<p class="warm">${rows.some(x=>x.margin<0)?'Kasa dışına taşma. ':''}${rows.some(x=>x.bend!=null&&x.bend<3*x.diameter)?'Tahmini büküm yarıçapı üç çaptan küçük. ':''}${rows.some(x=>x.available&&x.length>x.available)?'Hortum yetersiz. ':''}Üç çap bir ön kontrol varsayımıdır. Üretici sınırlarını kontrol edin.</p>`:'')+
        '<p>AIO hortumları ve etkin güç kabloları tarayıcıdaki 3B akış ağına engel olarak eklenir. Pay, kasa dış sınırına olan mesafedir.</p>';
      if(t.wires){const svg=$('tRoute');svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);};svg.onpointermove=e=>{
        if(!svg.hasPointerCapture(e.pointerId))return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        const bound=x=>Math.max(5,Math.min(95,Math.round(x)));$('t_viaX').value=t.viaX=bound(p.x/3.2);$('t_viaY').value=t.viaY=bound(100-p.y/1.7);
        svg.querySelector('circle').setAttribute('cx',3.2*t.viaX);svg.querySelector('circle').setAttribute('cy',170-1.7*t.viaY);svg.querySelector('path').setAttribute('d',`M160 96 L${3.2*t.viaX} ${170-1.7*t.viaY} L64 145`);
      };svg.onlostpointercapture=()=>{visualDirty=true;draw();};}
    }else if(page==='loop'){
      const h=water(t,r);
      panel.innerHTML=`<h3>Bağımsız CPU + GPU devresi</h3><p>Pompa → ${t.parallel?'GPU ve CPU kolları':'GPU → CPU'} → radyatörler → rezervuar. Yük ve hava debisi profilden alınır. Sonuçlar ana paneldeki soğutucunun yerine geçmez.</p>`+(h?
        grid(['Nokta','L/dk','Çıkış °C'],[['GPU bloğu',num(h.gpuQ,2),num(h.gpuOut)],['CPU bloğu',num(h.cpuQ,2),num(h.cpuOut)],['Radyatör 1',num(h.q,2),num(h.afterRad1)],...(t.rad2?[['Radyatör 2',num(h.q,2),num(h.cold)]]:[]),['Rezervuar',num(h.q,2),num(h.cold)]])+`<p>Pompa ${num(h.drop,2)} kPa · boru, blok ve radyatör kayıpları: ${h.losses.map(x=>num(x,2)).join(' + ')} kPa. Boru ve rezervuarda kalış ${num(h.residence)} s. Sıvı ΔT ${num(h.hot-h.cold,2)} °C. ${h.hot>=95?'Kaynama riski: model geçerlilik sınırı dışında.':''}</p>`:'<p class="warm">Pompa durmuş. Dolaşım yok; kararlı sıcaklık hesaplanamaz.</p>');
      const selected=pumps.find(p=>p.head===t.head&&p.free===t.free);
      panel.insertAdjacentHTML('afterbegin',`<div>${pumps.map((p,i)=>button('tPump'+i,p.name)).join(' ')}</div><p>${selected?`<a href="${selected.url}" target="_blank" rel="noopener">${selected.name} ↗</a> · ${selected.watts} W nominal · sıvı sınırı 60 °C. ${h&&h.hot>60?'Sıcaklık sınırı aşıldı.':''}`:'Elle ayarlanan pompa.'} Önayarlar tam hızdaki iki üretici sınırını kullanır. Ara basınçlar parabolik tahmindir. Hız yüzdesi bağıl devirdir.</p>`);
      pumps.forEach(({head,free},i)=>$('tPump'+i).onclick=()=>{Object.assign(t,{head,free});show('loop');});
    }else if(page==='aging'){
      const h=aging(draft),end=h.at(-1);
      panel.innerHTML=`<h3>Filtre yükü · ${t.months} ay</h3>`+grid(['Ay','Yakalanan g','Geçen g','Giriş CFM','GPU °C'],h.filter((v,i)=>i%Math.ceil(t.months/5)===0||v===end).map(v=>[v.month,num(v.collected,2),num(v.passed,2),num(v.q),num(v.gpu)]))+`<p>30 günlük adımlar. ${end.dirty===100?'Filtre kaybı modelin üst sınırına ulaştı.':''} Geçen tozun tamamı yüzeyde kalmaz.</p><h3>Fan sesi · ${num(a.level)} dBA</h3>`+
        grid(['Yuva','Mil Hz','Kanat Hz','Büyütme','W'],a.rows.map(v=>[slots[v.key],num(v.shaft),num(v.tone),num(v.gain,2),num(v.power,2)]))+`<p>Serbest alan ve tek rezonanslı panel varsayımı. Büyütme; mil, kanat geçişi ve ikinci harmonik için en yüksek boyutsuz tepkidir. Güç yalnız laboratuvar eğrisinden ölçeklenir.</p>`;
    }else if(page==='render'){
      panel.innerHTML=`<h3>Güncel STEP montajları</h3><p>Orta ve yüksek ayrıntıda üretici kabuğu gösterilir. İç parça yerleşimleri yaklaşık. Patlatma ve kesit yalnız görünümü değiştirir.</p><label>Kasa <select id="tCase"><option value="">Mevcut kasayı koru</option>${models.map(id=>`<option value="${id}">${safe(db.case[id].name)}</option>`).join('')}</select></label><label>Ayrıntı <select id="tDetail">${['Düşük','Orta','Yüksek'].map((x,i)=>`<option value="${i}" ${(draft.detail??1)===i?'selected':''}>${x}</option>`).join('')}</select></label><p id="tIssues"></p>${button('tPNG','4K PNG · mevcut sahne')}<p>4K kayıt, ana ekrandaki uygulanmış 3B sahneyi alır. Taslağı görmek için önce profile uygulayın.</p>`;
      $('tPNG').onclick=()=>{try{download('airflow-4k.png',view.studioPNG());}catch(e){err(e.message);}};
      $('tDetail').onchange=e=>{draft.detail=+e.target.value;visualDirty=true;};
      $('tCase').value=models.includes(draft.case)?draft.case:'';
      const shape=db.case[draft.case];
      const sizes=shape.limits?.front170?[120,140,170]:[120,140];
      const capacities=shape.limits?grid(['Panel',...sizes.map(x=>x+' mm')],Object.entries(panelNames)
        .filter(([k])=>sizes.some(size=>shape.limits[k+size]))
        .map(([k,title])=>[k==='bank'&&shape.limits.bank140?'İkinci bölme':k==='side'&&shape.assembly==='sup01'?'Yan 2':title,...sizes.map(size=>shape.limits[k+size]??'—')])):'';
      $('tIssues').insertAdjacentHTML('beforebegin',`<label>Üretici fan tablosu · ${panelCases.length} parametrik kasa<select id="tPanelCase"><option value="">Mevcut kasayı koru</option>${panelCases.map(id=>`<option value="${id}">${safe(db.case[id].name)}</option>`).join('')}</select></label>
        ${capacities}${shape.limits?`<p><a href="${safe(shape.source)}" target="_blank" rel="noopener">Üretici sayfası ↗</a> · Sayılar alternatif fan adetleridir. Çizgi, veri eksikliğini gösterir. Fan tablosu radyatör desteğini doğrulamaz.</p>`:''}
        ${draft.panelLayout?`<p>Parametrik kasa · yalnız tabloda bulunan sıralar. Gövde, vida merkezleri ve bölmeler yaklaşık. ${shape.axisAssumed?'Derinlik ve yükseklik sırası varsayıldı.':''} ${shape.limits.shroud120?'Alt sıra PSU örtüsü üzerindedir.':''} ${shape.limits.shroud120&&shape.limits.bottom120?'Ayrı taban sırası modellenmedi.':''}</p>`:''}`);
      $('tPanelCase').value=draft.panelLayout?draft.case:'';
      const notes=assess(draft).issues.slice();
      if(shape.limits?.bank140)notes.push('İkinci bölmede 140 mm fan ve iki ek 120 mm yuva birlikte kullanılabilir. Stok fanın performansı için standart 140 mm eğrisi varsayıldı.');
      if(shape.assembly==='mini2')notes.push('Taban 10° eğimli. Kutu CFD modelinde fanlar düz tabana yansıtılır. Üst 280 mm AIO için küçük anakart bir yuva aşağı alınır.');
      if(shape.assembly==='sup01')notes.push('GPU ön panelde, uzun ekseni dikey. Yan 1 stok fan sırası; Yan 2 radyatör sırası. Dış arka fan, akış ağında arka sınıra yansıtılır.');
      if(shape.assembly==='inf217')notes.push('Ön sıra 2 × 170 mm. Alt sıra PSU örtüsü üzerinde; örtü altı alternatif montaj gösterilmez.');
      if(shape.assembly==='l217')notes.push('Ön sıra için 120 veya 140 mm alternatifleri modellenir.');
      if(draft.frontRad!==s.frontRad)notes.unshift(`Radyatör taslakta ${draft.frontRad?'yan/ön':'üst'} panele taşındı.`);
      if(!r.input)notes.push('Etkin giriş fanı yok. Giriş için bir fan yuvasını açabilirsiniz.');
      $('tIssues').textContent=notes.join(' · ');
      $('tCase').onchange=$('tPanelCase').onchange=e=>{
        try{
          const id=e.target.value;
          draft=validate(selectAssembly(draft,id||s.case,id?e.target.id==='tPanelCase':!!s.panelLayout));
          experiment=null;visualDirty=true;err('');draw();
        }catch(ex){draw();err(ex.message);}
      };
    }else if(page==='mesh'){
      panel.innerHTML=`<h3>O11D EVO RGB · arşiv deneyi</h3><p>Referans kasanın kutu geometrisi, 9 sabit fan debisi, 510 W. OpenFOAM k–ω SST, 4.500 iterasyon. Ardından sabit akış alanında eşlenik ısı çözümü. Taslak değişince arşiv sabit kalır.</p><label>Çözücü ayarı<select id="tTrial"><option value="0">Referans</option><option value="1">Kontrol · düşük gevşetme katsayıları</option></select></label><div id="tSummary"></div><p class="warm">Blok ortalamaları çip sıcaklığı olarak yorumlanamaz. PSU iç fanı ve kanatlar çözülmedi.</p><div id="tConvergence"></div><p>Grafikte her 15 iterasyondaki en büyük değer gösterilir. Eşik kontrolü son 200 iterasyonda altı denklemin tümünü kapsar.</p><canvas id="tSlice" width="384" height="376" aria-label="Sıcaklık kesiti"></canvas><p>İnce ağ · Z ≈ %64 · mavi 22 °C → kırmızı 62 °C ve üzeri</p>${button('tInput','Taslağın kasa CFD girdisini indir')}<p>case6.sh ve case6_heat.py ile çevrimdışı çalıştırılır. Bu deney kablo, hortum ve yardımcı fan geometrilerini kapsamaz.</p>`;
      $('tTrial').add(new Option('Ek ağ · 26 / 38 / 48 hücre','2'));
      exampleArchive(panel,draft,safe,json);
      panel.prepend($('tInput'));
      $('tInput').after(panel.lastElementChild);
      const refresh=()=>convergence($('tConvergence'),trials[+$('tTrial').value]);
      $('tTrial').onchange=refresh;refresh();
      $('tInput').onclick=()=>{try{json('case6.json',caseInput(draft));}catch(e){err(e.message);}};
      $('tInput').insertAdjacentHTML('afterend','<button class="sub" id="tInput8">V8 · fan ve disk verileri ↓</button><p>V6 arşivi sabit debilidir. V8: O11D arka disk deneyi, diğer kasalarda yalnız geometri. Braket uyumu doğrulanmadı. Yeni çözümler ve ölçümler arşiv grafiğine eklenmez.</p>');
      $('tInput8').onclick=()=>{try{json('case8.json',case8Input(draft));}catch(e){err(e.message);}};
    }else if(page==='measure'){
      panel.innerHTML=`<h3>Bu bilgisayar</h3><p>EXE üzerinden yalnız okuma. WMI model adları ve desteklenen sensörler yerel kalır. Kasa, ekran kartı varyantı ve fan yönünü elle doğrulayın.</p>${button('tDetect','Donanım ve sensörleri oku')}<div id="tDevices"></div><h3>Kalibrasyon ve bağımsız kontrol</h3><p>İki farklı sabit yük deneyini aynı CSV’ye ekleyin. İlk çalışma kalibrasyon, ikincisi kontrol içindir. Her birinden en az iki örnek ve ondalık nokta kullanın.</p><code>run,room,cpuW,gpuW,cpuC,gpuC</code><input aria-label="İki deney içeren CSV" id="tCSV" type="file" accept=".csv,.txt"><div id="tCheck"></div>`;
      panel.insertAdjacentHTML('beforeend',`<details><summary>Yayımlanmış kasa ölçümleri</summary>
        <p><a href="https://basic-tutorials.com/reviews/hardware-reviews/lian-li-o11-dynamic-evo-rgb/" target="_blank" rel="noopener">O11D EVO RGB · Basic Tutorials ↗</a> · Ryzen 7 7800X3D, RX 6900 XT, Kraken 360. CPU / GPU: boşta 48 / 52 °C; Diablo 4’te 71 / 78 °C.</p>
        <p><a href="https://gamersnexus.net/cases/lian-li-lancool-207-airflow-case-review-cable-management-build-quality-benchmarks" target="_blank" rel="noopener">LANCOOL 207 · GamersNexus ↗</a> · 1 m’de 27 dBA ayarıyla tam yükte oda sıcaklığının üzerinde CPU ortalaması +41 °C, GPU +42 °C, bellek +47 °C, sıcak nokta +55 °C.</p>
        <p>Donanım, yük ve ölçüm koşulları farklıdır. Bu değerler profile kalibrasyon olarak uygulanmaz.</p></details>`);
      const capture=()=>{
        if(!samples.length&&['W','°C'].some(unit=>sensorRows.filter(row=>row[2]===unit).length<2))return;
        const locked=samples.length>0;
        $('tDevices').insertAdjacentHTML('beforeend',`<h3>Canlı ölçüm kaydı</h3>
          <p>Kararlı yükte tek örnek alın veya her okumadan 5 saniye sonra yeniden ölçün. İlk örnek sensör seçimini sabitler. A’dan sonra kaydı durdurup farklı yükte B’yi başlatın. Sekme değiştirince kayıt durur. İkiz penceresini kapatmadan önce verileri indirin.</p>
          <div id="tChannelList">${channels.map(([label,unit],i)=>`<label>${label} · ${unit}<select id="tCh${i}" ${locked?'disabled':''}><option value="">Sensör seçin</option></select></label>`).join('')}
          <label>Deney<select id="tRunID"><option value="A">A · Kalibrasyon</option><option value="B">B · Kontrol</option></select></label>
          <label>Ölçülen oda sıcaklığı · °C<input id="tMeasuredRoom" type="number" min="10" max="40" step="any"></label></div>
          <p id="tSampleCount" role="status"></p><div class="choices">${button('tRecord','Yeni örnek al')}${button('tAuto','Otomatik kaydı başlat')}${button('tSamples','CSV indir')}${button('tRaw','Zaman ve sensörler · JSON')}</div>`);
        channels.forEach(([,unit],i)=>{
          const el=$('tCh'+i);
          for(const [name,,u] of sensorRows)if(u===unit)el.add(new Option(name,name));
          if(names[i]&&![...el.options].some(o=>o.value===names[i]))el.add(new Option(names[i]+' · bulunamadı',names[i]));
          el.value=names[i];el.onchange=()=>{names[i]=el.value;};
        });
        $('tRaw').insertAdjacentHTML('afterend','<button class="sub" id="timedCSV">Zaman ve devirlerle CSV ↓</button><small>RPM sütunları, ilk görülme sırasıyla JSON kaydındaki devir kanallarıdır. Oda sıcaklığını harici termometreden girin.</small>');
        $('timedCSV').onclick=()=>download('zamanli-olcum.csv','data:text/csv;charset=utf-8,'+encodeURIComponent(timedCSV(samples)));
        const phase=$('tRunID'),measured=$('tMeasuredRoom');
        phase.value=run;phase.options[1].disabled=samples.length<2;phase.disabled=samples.at(-1)?.run==='B';
        phase.onchange=()=>{run=phase.value;updateLimit();};measured.value=room;measured.oninput=()=>{room=measured.value;};
        const auto=$('tAuto'),single=$('tRecord'),detect=$('tDetect');
        const status=()=>{
          const count=samples.filter(x=>x.run==='A').length,last=samples.at(-1);
          $('tSampleCount').textContent=`A: ${count} · B: ${samples.length-count}`+(last?` · Son örnek: CPU ${num(last.cpuW)} W / ${num(last.cpuC)} °C, GPU ${num(last.gpuW)} W / ${num(last.gpuC)} °C`:'');
          $('timedCSV').disabled=$('tSamples').disabled=$('tRaw').disabled=!samples.length;
        };
        const updateLimit=()=>{
          status();
          auto.disabled=single.disabled=samples.length>=sampleLimit(run);
          if(auto.disabled){
            $('tSampleCount').textContent+=run==='A'?' · B deneyi için iki satır ayrıldı.':' · 5.000 örnek sınırına ulaşıldı.';
          }
        };updateLimit();
        $('tSamples').onclick=()=>download('olcum.csv','data:text/csv;charset=utf-8,'+encodeURIComponent(sampleCSV(samples)));
        $('tRaw').onclick=()=>json('olcum-kaydi.json',{channels,samples});
        let controller,timer;
        const cancel=()=>{
          clearTimeout(timer);controller.abort();cancelRead=undefined;
        };
        const stop=()=>{
          if(controller.signal.aborted)return;
          cancel();
          detect.disabled=false;
          if(auto.isConnected&&dialog.open){devices();$('tAuto').focus({preventScroll:true});}
        };
        const start=continuous=>{
          const ids=[...names],group=run,ambient=measured.valueAsNumber;
          if(!measured.value||!measured.validity.valid){err('Ölçülen oda sıcaklığını 10–40 °C arasında girin.');measured.focus();return;}
          if(ids.includes('')||new Set(ids).size!==4){err('Dört farklı sensör seçin.');return;}
          controller=new AbortController();
          cancelRead=cancel;
          single.disabled=detect.disabled=true;auto.disabled=!continuous;
          for(const el of $('tChannelList').querySelectorAll('select,input'))el.disabled=true;
          if(continuous)auto.textContent='Kaydı durdur';else single.textContent='Okunuyor…';
          err('');
          const read=async()=>{
            if(!auto.isConnected||!dialog.open){stop();return;}
            try{
              const res=await fetch('/sensors',{headers:{'X-Airflow':'studio'},cache:'no-store',signal:controller.signal});
              if(!res.ok)throw Error('Sensör bağlantısı kurulamadı.');
              const rows=await res.json();
              if(!auto.isConnected||!dialog.open||controller.signal.aborted){stop();return;}
              recordSample(samples,rows,ids,group,ambient);sensorRows=rows;status();
              if(continuous&&samples.length<sampleLimit(group))timer=setTimeout(read,5000);
              else stop();
            }catch(ex){if(auto.isConnected&&dialog.open&&!controller.signal.aborted)err(ex.message);stop();}
          };read();
        };
        single.onclick=()=>start(false);auto.onclick=()=>controller?stop():start(true);
      };
      const devices=()=>{
        $('tDevices').innerHTML=(deviceRows.length?grid(['Donanım','WMI'],deviceRows.map(row=>row.map(safe))):'')+(sensorRows.length?grid(['Sensör','Değer'],sensorRows.map(([k,v,u])=>[safe(k),num(v)+' '+safe(u)])):'');
        capture();
        const cpu=deviceRows.find(([k])=>k==='CPU')?.[1]||'';
        const id=Object.keys(db.cpu).find(k=>k!=='custom_cpu'&&cpu.toLowerCase().includes(db.cpu[k].name.split(' ').at(-1).toLowerCase()));
        if(id&&id!==draft.cpu){$('tDevices').insertAdjacentHTML('beforeend',button('tUseCPU',safe(db.cpu[id].name)+' · taslağa al'));$('tUseCPU').onclick=()=>{draft.cpu=id;delete draft.calibration;experiment=null;draw();};}
      };devices();
      $('tDetect').onclick=async e=>{
        if(location.origin!=='http://127.0.0.1:17848'){err('Donanım okumak için PoyrazFlow.exe içinden açın.');return;}
        const b=e.target;b.disabled=true;
        if($('tAuto'))$('tAuto').disabled=$('tRecord').disabled=true;
        const controller=new AbortController(),cancel=()=>{controller.abort();cancelRead=undefined;};
        cancelRead=cancel;
        try{
          const rows=await Promise.all(['hardware','sensors'].map(async path=>{
            const res=await fetch('/'+path,{headers:{'X-Airflow':'studio'},cache:'no-store',signal:controller.signal});
            if(!res.ok)throw Error();
            const data=await res.json();
            if(!Array.isArray(data)||!data.every(row=>Array.isArray(row)&&row.length===(path==='hardware'?2:3)))throw Error();
            return data;
          }));
          if(!controller.signal.aborted&&b.isConnected&&dialog.open){[deviceRows,sensorRows]=rows;devices();err(sensorRows.length?'':'Canlı sensör bulunamadı.');}
        }catch{
          if(!controller.signal.aborted&&b.isConnected&&dialog.open){err('Yerel bağlantı kurulamadı.');devices();}
        }finally{if(cancelRead===cancel)cancel();b.disabled=false;}
      };
      if(experiment)$('tCheck').innerHTML=checkResult();
      $('tCSV').onchange=async event=>{const el=event.target,file=el.files[0];if(!file)return;
        try{if(file.size>1000000)throw Error('CSV en fazla 1 MB olabilir.');const text=await file.text();if(!el.isConnected)return;experiment=calibrate(draft,text);draft.calibration=experiment.offsets;err('');draw();}catch(e){err(e.message);}};
    }else if(page==='search'){
      panel.innerHTML=`<h3>Fan yerleşimlerini karşılaştır</h3><p>En fazla bir boş yuvayı açar, bir fan yönünü değiştirir ve beş hız düzeyini tarar. Yalnız uyarısız düzenler listelenir. Enerji endeksi bağıl devirlerin küpleri toplamıdır.</p><label>Öncelik <select id="tGoal">${['Denge','CPU','GPU','Gürültü','Toz','Enerji'].map((x,i)=>`<option value="${i}">${x}</option>`).join('')}</select></label>${button('tRun','Adayları hesapla')}<div id="tOptions"></div>`;
      $('tRun').onclick=()=>{
        const goal=+$('tGoal').value,score=({r,energy})=>[r.cpuT+r.gpuT+.2*r.noise+.12*r.dust,r.cpuT,r.gpuT,r.noise,r.dust,energy][goal];
        const all=candidates(draft).sort((a,b)=>score(a)-score(b));
        $('tOptions').innerHTML=`<p>${all.length} uygun düzen. Değişimler taslağa göredir.</p>`+(all.length?grid(['Seç','Δ CPU','Δ GPU','Δ dBA','Endeks'],all.slice(0,5).map((x,i)=>[button('tPick'+i,`${x.slot?'+ '+slots[x.slot]:'Mevcut'}${x.flip?' · ters '+slots[x.flip]:''} · %${Math.round(x.scale*100)}`),num(x.r.cpuT-r.cpuT),num(x.r.gpuT-r.gpuT),num(x.r.noise-r.noise),num(x.energy,2)])):safe(assess(draft).issues.join(' · ')));
        all.slice(0,5).forEach((x,i)=>$('tPick'+i).onclick=()=>{draft=validate(x.next);experiment=null;visualDirty=true;draw();err('Düzen taslağa alındı.');});
      };
      $('tGoal').onchange=()=>{$('tOptions').innerHTML='';};
    }else if(page==='report'){
      const h=water(t,r),end=aging(draft).at(-1);
      const body=`<h2>Poyraz Flow ${RELEASE} · Tasarım raporu</h2><p>${new Date().toLocaleDateString('tr-TR')} · ${safe(db.case[draft.case].name)} · Geometri ${safe(db.case[draft.case].grade||'D')} · ${draft.room} °C oda</p><p>${['cpu','cooler','gpu','board','psu','ram'].filter(k=>draft[k]).map(k=>safe(db[k][draft[k]].name)).join(' · ')}</p><h3>Hızlı model · tahmin</h3>`+
        grid(['CPU','GPU','Giriş','Egzoz','Basınç','Fan sesi'],[[`${r.w} W / ${num(r.cpuT)} °C`,`${r.g} W / ${num(r.gpuT)} °C`,num(r.input)+' CFM',num(r.output)+' CFM',num(r.p,3)+' Pa',num(r.noise)+' dBA']])+grid(['Yuva','Model','Yön','RPM','CFM','Eğri'],Object.entries(r.fans).map(([k,f])=>[slots[k],safe(db.fan[f.model].name),f.dir>0?'Giriş':'Çıkış',f.rpm,num(f.q),origin(f)]))+
        `<p>${safe(assess(draft).issues.join(' · ')||'Geçerli montaj kontrollerinde uyarı yok.')} ${r.limited?'Isıl sınır etkin.':''} ${r.unstable?'Kontrol kararsız.':''}</p><p>${t.months} ayda tahmini filtre yükü ${num(end.collected)} g. Bağımsız sıvı devresi: ${h?num(h.q,2)+' L/dk, '+num(h.drop,2)+' kPa':'pompa kapalı'}.</p>${experiment?checkResult():`<p>Bağımsız ölçüm karşılaştırması bu oturumda yok. ${draft.calibration?'Profilde sıcaklık düzeltmesi var.':''}</p>`}<h3>Referans deney · O11D EVO RGB · 510 W</h3>${validationTable()}<p>Sabit arşiv: 4.500 iterasyon, SST, kutu geometrisi ve tek yönlü ısı hesabı. Son 200 iterasyonda 10⁻⁵ eşiğini referansta orta ağ, düşük gevşetme katsayılı kontrol deneyinde ince ağ aşmıştır. Ağ bağımsızlığı gösterilemedi. Blok ortalamaları yonga sıcaklığı olarak yorumlanamaz.</p>`;
      panel.innerHTML=`<div id="tReport">${body}</div>${button('tPrint','Yazdır / PDF kaydet')}${button('tData','Sonuçları JSON indir')}`;
      $('tData').onclick=()=>json('ikiz-sonuc.json',{schema:6,profile:draft,estimate:r,components:c,loop:h,acoustics:a,dust:aging(draft),experiment,reference:trials[0].rows,control:trials[1].rows,extraMesh});
      $('tPrint').onclick=()=>{const print=document.createElement('div');print.id='printTwin';print.innerHTML=body;document.body.append(print);try{window.print();}finally{print.remove();}};
    }
  }
  function checkResult(){const x=experiment;return `<p>${x.train} kalibrasyon, ${x.test} kontrol örneği. Düzeltme taslağa alındı.</p>`+grid(['RMSE °C','Önce','Sonra','K/W'],['CPU','GPU'].map((k,i)=>[k,num(x.rmse[i],2),num(x.rmse[i+2],2),num(x.offsets[i],4)]))+grid(['MAE °C','Önce','Sonra'],['CPU','GPU'].map((k,i)=>[k,num(x.mae[i],2),num(x.mae[i+2],2)]));}
  show(page);
}
