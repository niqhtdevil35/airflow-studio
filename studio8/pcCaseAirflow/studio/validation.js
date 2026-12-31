import {solve,fanPressure,db,cfm} from './engine.js';
import {operatingPoint} from './network.js';

// Whole system boundary. mixedOutlet is derived from the load in solve();
// closure is an accounting check, not independent evidence of heat transfer.
export function airBalance(inputW,capacity,inletC,outletC){
  if(![inputW,capacity,inletC].every(Number.isFinite)||inputW<0||capacity<0)throw RangeError('W, W/K, °C');
  if(capacity<=1e-6)return {reason:'noFlow',outletC:null,airW:null,residualW:null};
  if(!Number.isFinite(outletC))throw RangeError('°C');
  const airW=capacity*(outletC-inletC);
  return {outletC,airW,residualW:inputW-airW};
}

export function ledger(s){
  const r=solve(s),e=r.energy,boardW=s.twin?.boardW??0,psuW=r.psuLoss;
  const inputW=r.w+r.g+boardW+psuW,flow=r.net.fresh;
  const balance=airBalance(inputW,e.airCapacity,r.ambientIn,e.mixedOutlet);
  const reason=balance.reason??(r.unstable?'unstable':r.loop&&r.radFlow<.002?'radiator':flow<8*cfm?'lowFlow':null);
  const supported=reason?{outletC:null,airW:null,residualW:null}:balance;
  return {...supported,reason,inputW,boardW,psuW,cpuW:r.w,gpuW:r.g,limited:r.limited,flow,hasLoop:!!r.loop,
    oneSided:!!r.input!==!!r.output,roomC:s.room,inletC:reason?null:r.ambientIn,recirculation:r.recirculated,
    cpuIn:reason?null:r.cpuIn,gpuIn:reason?null:r.gpuIn,
    radiatorW:r.loop&&!reason?e.liquid:null,loopResidualW:r.loop&&!reason?r.w-e.liquid:null};
}

// Separate 1D verification problem: -mu u'' = G between plates 10 mm apart.
// Solve the tridiagonal stencil, then integrate with the trapezoid rule.
export function channel(n,couette=false){
  if(!Number.isInteger(n)||n<2||n>4096)throw RangeError('n');
  const H=.01,mu=1.8e-5,G=couette?0:1.08,wall=couette?1:0;
  const rhs=G*(H/n)**2/mu,u=new Float64Array(n+1),upper=new Float64Array(n);
  u[n]=wall;
  for(let i=1;i<n;i++){
    upper[i]=1/(2-upper[i-1]);
    u[i]=(rhs+u[i-1])*upper[i];
  }
  let sum=wall/2;
  for(let i=n-1;i>0;i--){u[i]+=upper[i]*u[i+1];sum+=u[i]}
  const mean=sum/n,exact=G*H*H/(12*mu)+wall/2;
  return {mean,exact,error:Math.abs(mean-exact)};
}

// case8.py fan law, zero external pressure offset, simple browser loss.
// The K model does not reproduce the archived 3D duct and its boundaries.
export function duct(filtered){
  const area=Math.PI*.059**2,k=filtered?3000:0,model='standard_120';
  const f={model,rpm:db.fan[model].max_rpm,rotor:{area,p:8,q:.05/cfm},screen:k*area**2/.598,loss:0};
  const flow=operatingPoint(f,0,fanPressure),exact=Math.sqrt(8/(8/.05**2+1.196*1.7/(2*area**2)+k));
  return {flow,exact,error:Math.abs(flow-exact)};
}

const header='source,set,case,fan,sensor,load,run,fan_rpm,room_C,sensor_C,cpu_W,gpu_W,steady_min,sensor_bound_K,room_bound_K,model_delta_K,model_bound_K';
export const measurementTemplate=[header,
  'synthetic,validation,O11D,rear,Intake probe,game,A1,1450,22,27,65,250,10,0.2,0.1,0.5,1',
  'synthetic,validation,O11D,rear,Intake probe,game,B,950,23,28.6,65,250,10,0.2,0.1,0.5,1',
  'synthetic,validation,O11D,rear,Intake probe,game,A2,1450,22,27.2,65,250,10,0.2,0.1,0.5,1',
].join('\r\n')+'\r\n';
const maxSize=16384;

// One worksheet per file, with explicit units. Reject ambiguous CSV dialects,
// free-form spreadsheet expressions and attempts to mix experiments.
export function parseMeasurements(text){
  if(typeof text!=='string'||text.length>maxSize)throw RangeError('16 KiB');
  const [first,...lines]=text.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/);
  if(first!==header||lines.length!==3)throw RangeError('CSV · A1 / B / A2');
  const keys=header.split(','),rows=lines.map((line,i)=>{
    const cells=line.split(',');
    if(cells.length!==keys.length)throw RangeError(`CSV · ${i+2}`);
    const [source,set,caseId,fan,sensor,load,run]=cells;
    const check=(ok,j)=>{if(!ok)throw RangeError(`${i+2} · ${keys[j]}`)};
    check(['measured','synthetic'].includes(source),0);
    check(['calibration','validation'].includes(set),1);
    [caseId,fan,sensor,load].forEach((s,j)=>check(/^[\p{L}\d][\p{L}\d ._()/-]{0,63}$/u.test(s)&&s===s.trim(),j+2));
    check(run===['A1','B','A2'][i],6);
    function value(j,min,max){
      const x=Number(cells[j]);
      check(/^-?\d+(?:\.\d+)?$/.test(cells[j])&&x>=min&&x<=max,j);
      return x;
    }
    const rpm=value(7,0,30000),room=value(8,10,40),temp=value(9,room,150);
    check(Number.isInteger(rpm),7);
    const cpu=value(10,0,400),gpu=value(11,0,700),minutes=value(12,0,1440);
    check(minutes>0,12);
    const bound=j=>{const x=value(j,0,150);check(x>0,j);return x};
    const sensorBound=bound(13),roomBound=bound(14);
    const model=cells[15]===''?null:value(15,-150,150),modelBound=cells[16]===''?null:bound(16);
    check((model===null)===(modelBound===null),16);
    return {source,set,caseId,fan,sensor,load,rpm,rise:temp-room,cpu,gpu,minutes,sensorBound,roomBound,model,modelBound};
  });
  const [a,b,c]=rows;
  for(const key of ['source','set','caseId','fan','sensor','load','minutes','sensorBound','roomBound','model','modelBound'])
    if(rows.some(r=>r[key]!==a[key]))throw RangeError('A1 / B / A2 · '+key);
  if(a.rpm!==c.rpm||a.rpm===b.rpm)throw RangeError('A1 / B / A2 · RPM');
  const {source,set,model,modelBound,sensorBound,roomBound}=a;
  const delta=b.rise-(a.rise+c.rise)/2,repeat=Math.abs(a.rise-c.rise),instrument=2*(sensorBound+roomBound);
  const samePower=rows.every(r=>r.cpu===a.cpu&&r.gpu===a.gpu);
  const inconclusive=source!=='measured'||set!=='validation'||!samePower||model===null||
    Math.abs(model)<=modelBound||model*delta<=0||Math.abs(delta)<=Math.max(repeat,instrument,modelBound)+1e-10;
  return {source,set,sensor:a.sensor,delta,repeat,sensorBound,roomBound,instrument,model,modelBound,samePower,
    error:model===null?null:model-delta,inconclusive};
}

const language=english=>(tr,en)=>english?en:tr;
const number=(x,digits,english)=>english?x.toFixed(digits):x.toFixed(digits).replace('.',',');

export function measurementSummary(m,english=false){
  const t=language(english),fmt=x=>number(x,1,english);
  const k=x=>x===null?'—':Math.abs(x)>1e-10&&Math.abs(x)<.1?`${x<0?'> −':'< '}${fmt(.1)} K`:`${fmt(Math.abs(x)<1e-10?0:x)} K`;
  const source=m.source==='synthetic'?t('Sentetik örnek','Synthetic example'):t('Ölçüm beyanı','Reported measurement');
  const role=m.set==='calibration'?t('Kalibrasyon','Calibration'):t('Doğrulama','Validation');
  return [source+' · '+role+' · '+m.sensor+' · n = 3',
    `B − (A1 + A2)/2: ${k(m.delta)}   ·   |A2 − A1|: ${k(m.repeat)}`,
    `${t('Sensör','Sensor')}: ±${k(m.sensorBound)}   ·   ${t('Oda','Room')}: ±${k(m.roomBound)}   ·   ${t('Fark sınırı','Difference bound')}: ±${k(m.instrument)}`,
    `Δ model: ${m.model===null?'—':k(m.model)+' ± '+k(m.modelBound)}   ·   ${t('Model − deney','Model − trial')}: ${k(m.error)}`,
    !m.samePower?t('Yük güçleri değişti.','Component powers changed.'):'',
    m.inconclusive?t('Bu farkla güvenilir bir tercih yapılamıyor.','This difference cannot support a reliable choice.'):
      t('Fark girilen sınırları aşıyor. Deney koşullarını ayrıca doğrulayın.','Difference exceeds supplied bounds. Check test conditions independently.'),
  ].filter(Boolean).join('\n');
}

function table(title,heads,rows){
  return `<div class="scroll"><table><caption style="text-align:left;font-weight:600;color:var(--fg)">${title}</caption>
    <thead><tr>${heads.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([key,...cells])=>`<tr><th scope="row">${key}</th>${cells.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function energyPanel(s,english){
  const t=language(english),fmt=(x,n=1)=>number(x,n,english);
  let r;
  try{r=ledger(s)}catch{
    return `<p class="err">${t('Enerji hesabı yapılamadı. Gücü, hava yollarını ve fan eğrilerini kontrol edin.','Energy unavailable. Check power, air paths and fan curves.')}</p>`;
  }
  const W=x=>x===null?'—':`${fmt(x,0)} W`,C=x=>x===null?'—':`${fmt(x)} °C`;
  const residual=x=>x===null?'—':Math.abs(x)<.01?`&lt; ${fmt(.01,2)} W`:`${fmt(Math.abs(x),2)} W`;
  const warnings={
    noFlow:t('Dış hava akışı yok. Fanları ve açıklıkları kontrol edin. Doğal taşınım çözülemiyor.','No outside airflow. Check fans and openings. Natural convection is unresolved.'),
    lowFlow:t('Debi 8 CFM altında. Yerel sıcaklık tahminleri gizlendi.','Flow below 8 CFM. Local estimates hidden.'),
    unstable:t('Fan denetimi kararlı değil. Sabit devir deneyin.','Fan control did not settle. Try fixed RPM.'),
    radiator:t('Radyatör debisi model sınırının altında. Fanları kontrol edin.','Radiator airflow below model range. Check its fans.'),
  };
  const cards=[[t('Elektrik yükü','Electric load'),W(r.inputW)],[t('Havaya ısı','Heat to air'),W(r.airW)],
    [t('Mutlak artık','Absolute residual'),residual(r.residualW)]];
  const rows=[['CPU / GPU',`${W(r.cpuW)} / ${W(r.gpuW)}`],
    [t('Kart + RAM / PSU kaybı','Board + RAM / PSU loss'),s.twin?`${W(r.boardW)} / ${W(r.psuW)}`:'—'],
    [t('CPU soğutucu','CPU cooler'),r.hasLoop?t('Radyatör','Radiator'):t('Hava','Air')],
    [t('Radyatör / |artık|','Radiator / |residual|'),`${W(r.radiatorW)} / ${residual(r.loopResidualW)}`],
    [t('CPU / GPU yerel giriş','CPU / GPU local inlet'),`${C(r.cpuIn)} / ${C(r.gpuIn)}`],
    [t('Dış debi / geri emiş','Outside flow / return'),`${fmt(r.flow*1000)} L/s · ${s.twin?fmt(r.recirculation*100)+'%':'—'}`]];
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px">${cards.map(([k,v])=>
    `<div style="padding:12px;border-radius:10px;background:var(--field)"><small>${k}</small><strong class="cool" style="display:block;font-size:19px;margin-top:4px">${v}</strong></div>`).join('')}</div>
    <p>${t('Oda','Room')} <b>${C(r.roomC)}</b> · ${t('Giriş','Inlet')} <b>${C(r.inletC)}</b> · ${t('Karışık çıkış','Mixed outlet')} <b>${C(r.outletC)}</b><br>
    ${t('Çıkış, toplam yükten hesaplanır. Artık yalnızca enerji hesabını denetler.','Outlet follows from total load. The residual checks bookkeeping only.')}</p>
    ${r.reason?`<p class="dust">${warnings[r.reason]}</p>`:''}
    ${r.oneSided?`<p class="dust">${t('Tek yönlü fanlar: denge kasa kaçaklarına bağlı.','One-way fans: balance relies on case leakage.')}</p>`:''}
    <details><summary>${t('Isı kaynakları ve varsayımlar','Heat sources and assumptions')}</summary>
    ${table(t('Etkin yük','Effective load'),[t('Yol','Path'),t('Tahmin','Estimate')],rows)}
    <p>${r.limited?t('Güç sınırlandı. ','Power limited. '):''}${t('CPU ısısı soğutucudan bir kez geçer. Anakart ve RAM birlikte ele alınır; VRM ayrı çözülmez. Kart ve PSU kaybı yalnız dijital ikizde hesaba katılır.','CPU heat passes through the cooler once. Board and RAM are grouped; VRM is unresolved. Board load and PSU loss require the digital twin.')}</p>
    <p>${t('Kararlı, tam karışmış hava varsayılır. Fan ve pompa gücü hariç. Geri emiş ve yerel girişler yaklaşık; doğal taşınım modellenmez. GPU blok ortalaması çekirdek veya sıcak nokta sensörüyle kıyaslanamaz.','Steady, well-mixed air; fan and pump power excluded. Return and local inlets are estimates. No natural convection. GPU block averages are incompatible with core or hotspot readings.')}</p></details>`;
}

export function validationUI(s,modal,english=false){
  const t=language(english),fmt=(x,n)=>number(x,n,english);
  const p=channel(32),c=channel(32,true),a=duct(false),b=duct(true);
  const diff=x=>x<1e-8?'&lt; 10⁻⁸':fmt(x,5);
  const fan=t('Tek fan','Single fan'),filter=t('Filtreli fan','Filtered fan');
  const numerical=table(t('Sayısal doğrulama','Numerical verification'),[t('Test','Test'),'n',t('Sonuç','Result'),t('|Hata|','|Error|')],[
    ...[['Poiseuille',p],['Couette',c]].map(([name,x])=>[name,'32',fmt(x.mean,5)+' m/s',diff(x.error)+' m/s']),
    ...[[fan,a],[filter,b]].map(([name,x])=>[name,'1',fmt(x.flow*1000,2)+' L/s',diff(x.error*1000)+' L/s']),
  ]);
  const comparison=table(t('Çözücü kıyası · n = 1 / koşul','Solver comparison · n = 1 per case'),[t('Örnek','Case'),t('Ağ','Network'),'OpenFOAM 1912'],[
    [fan,fmt(a.flow*1000,1)+' L/s',fmt(34.39287,1)+' L/s'],[filter,fmt(b.flow*1000,1)+' L/s',fmt(28.59718,1)+' L/s'],
    [t('Radyatör · çıkış','Radiator · outlet'),'—',fmt(23.20929,1)+' °C'],
    [t('Tam kasa · GPU blok','Full case · GPU block'),'—',fmt(58.02531,1)+' °C'],
  ]);
  const physical=table(t('Fiziksel doğrulama','Hardware validation'),[t('Bağımsız deney','Independent trial'),'n',t('Hata','Error'),t('Durum','Status')],
    [[t('Eşleşen kayıt','Matched record'),'0','—','<span class="dust">BLOCKED</span>']]);
  modal(t('Enerji ve doğrulama','Energy and validation'),`${energyPanel(s,english)}
    <details><summary>${t('Analitik kontroller ve OpenFOAM arşivi','Analytical checks and OpenFOAM archive')}</summary>
    ${numerical}<p>${t('1B levhalar: 32 aralık, hedef 0,5 m/s. Fan: bir çalışma noktası, analitik kök.','1D plates: 32 intervals, target 0.5 m/s. Fan: one duty point, analytical root.')}</p>
    ${comparison}<p>${t('Yalnız nitel: geometri ve sınırlar farklı. Sabit arşiv örnekleri; yeni çözüm yok. Isıl örnekler etkin profille eşleşmez.','Qualitative only: geometry and boundaries differ. Fixed archive examples; no new solve. Thermal cases are unmatched to the active profile.')}</p></details>
    ${physical}<p>${t('Bağımsız ölçüm yok. CSV yalnızca yerel inceleme içindir; kalibrasyonu değiştirmez.','No independent measurements. Local CSV review leaves calibration unchanged.')}</p>
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px"><h3>A1 → B → A2</h3>
    <a class="cool" download="measurements.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(measurementTemplate)}">${t('Sentetik CSV şablonu','Synthetic CSV template')} ↓</a></div>
    <label class="field">${t('Ölçüm dosyası','Measurement file')} · CSV ≤ 16 KiB<input id="validationCSV" type="file" accept=".csv,text/csv"></label>
    <p id="validationResult" role="status" style="white-space:pre-line;overflow-wrap:anywhere"></p>
    <details><summary>${t('Kayıt kuralları','Worksheet rules')}</summary>
    <p>${t('Aynı sensör, yük, güç ve kararlı süreyi kullanın. B’de tek fanın devrini değiştirin, A2’de geri alın. Her sıcaklıktan oda değeri çıkarılır.','Keep sensor, load, power and steady duration fixed. Change one fan speed in B and restore it in A2. Each reading is corrected for room temperature.')}</p>
    <p>${t('Gerçek veri: measured. Kalibrasyon: calibration, ayrı deney: validation. Sütun adlarını koruyun, ondalık nokta kullanın. Model farkı ve sınırı bilinmiyorsa son iki hücreyi boş bırakın.','Use measured for real data and calibration or validation for separate sets. Preserve headers and decimal points. Leave both final fields empty if model difference or bound is unknown.')}</p></details>`,true);
  const input=globalThis.document?.getElementById('validationCSV');
  if(!input)return;
  const out=document.getElementById('validationResult');
  input.onchange=async()=>{
    const [file]=input.files;
    out.textContent='';
    if(!file)return;
    input.disabled=true;
    try{
      if(file.size>maxSize)throw RangeError('16 KiB');
      const result=parseMeasurements(await file.text());
      out.className=result.inconclusive?'dust':'cool';
      out.textContent=measurementSummary(result,english);
    }catch(error){
      out.className='err';
      out.textContent=t('CSV okunamadı. Şablonu ve birimleri kontrol edin.','Cannot read CSV. Check the template and units.')+
        (error instanceof RangeError?' '+error.message:'');
    }finally{input.disabled=false}
  };
}
