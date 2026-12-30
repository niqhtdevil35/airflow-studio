import { ArrowRight, ArrowUpRight, Box, Check, ChevronLeft, ChevronRight, Cpu, Download,
  Fan, FileJson, Pause, Play, RotateCcw, Wind, X } from 'lucide';
import data from './data.json' with {type:'json'};
import css from './gallery.css';

const {builds, min, max, step, version, count} = data;
const repo = 'https://github.com/niqhtdevil35/airflow-studio';
const published='8.0.0-rc.2';
const assets = `${repo}/releases/download/v${published}/Poyraz-Flow-8`;
const icon = (shape,size=18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${shape.map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
const clean = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const initial = model => model.profile.studio.fans.rear.rpm;
const at = (model, rpm) => model.points[(rpm-min)/step];
const baseFor = model => builds.find(m=>m.id===model.id);
const toggle = model => model.changed ? baseFor(model) : {...model,...model.alternate,changed:true};

export function selection(hash) {
  const match = /^#build\/([a-z0-9-]+)\/(\d{3,4})(?:\/mid-([01]))?$/.exec(hash);
  let model = match && builds.find(m=>m.id===match[1]);
  if (model && match[3]!==undefined) {
    if (!model.alternate) return;
    if (model.profile.studio.fans.bottom_mid.dir!==Number(match[3])) model=toggle(model);
  }
  if (model && at(model,Number(match[2]))) return {model,rpm:Number(match[2])};
}

export function profileAt({model,rpm}) {
  const profile = structuredClone(model.profile);
  profile.studio.fans.rear.rpm = rpm;
  return profile;
}

function paths(side,mid,shroud) {
  // The curves illustrate directions. The fan network supplies the numbers.
  const line = (d, kind) => `<g class="${kind}"><path class="base" d="${d}"/><path class="trail" d="${d}"/><path d="${d}" marker-end="url(#${kind})" stroke-opacity=".18"/></g>`;
  return `<svg class="paths" viewBox="0 0 720 540" aria-hidden="true" fill="none">
    <defs>${['cold','warm'].map(id=>`<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
    <path d="M0 0 10 5 0 10 2.5 5Z" fill="${id==='cold'?'#61ecff':'#ffa66f'}"/></marker>`).join('')}</defs>
    <g stroke-width="2.6" stroke-linecap="round">
    ${line('M291 180 C201 180 212 137 144 137 L56 137','warm')}
    ${line('M312 201 C209 208 197 157 140 157 L83 157','warm')}
    ${line('M308 165 C308 116 283 99 283 39','warm')}
    ${line('M342 163 C342 110 315 100 315 22','warm')}
    ${line('M653 219 C550 219 538 201 484 210 S427 261 345 262','cold')}
    ${line('M683 246 C574 246 518 226 485 235 S429 283 370 283','cold')}
    ${line('M653 316 C557 308 552 293 496 299 S426 337 388 338','cold')}
    ${side ? line('M278 509 C278 461 259 440 264 389 L272 345','cold')+
              line('M427 521 C427 458 402 439 421 366','cold')
            : line('M624 371 C558 369 504 346 463 363 S390 399 325 379','cold')}
    ${mid ? line(shroud?'M342 413 C337 383 335 363 341 328':'M346 521 C346 458 323 439 342 366','cold'):''}
    </g></svg>`;
}

export function explorer(host, options={}) {
  const embedded = !!options.apply;
  const root = host.attachShadow({mode:'open'});
  const el = id => root.getElementById(id);
  const start = options.start || selection(location.hash);
  let model = start?.model || builds[0], rpm = start?.rpm ?? initial(model);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches, tr = embedded || navigator.language.startsWith('tr');
  if (!embedded && ['tr','en'].includes(new URLSearchParams(location.search).get('lang')))
    tr = new URLSearchParams(location.search).get('lang') === 'tr';
  const t = (en, turkish) => tr ? turkish : en;
  const number = (v, digits=1) => {
    const rounded = v.toFixed(digits);
    return (Number(rounded) === 0 ? (0).toFixed(digits) : rounded).replace('.',tr?',':'.');
  };
  const label = (node, text) => {node.title=text; node.setAttribute('aria-label',text);};
  const small = n => String(n).padStart(2,'0');

  function motion() {
    el('scene').classList.toggle('paused',paused);
    el('pause').innerHTML = icon(paused?Play:Pause,16);
    label(el('pause'),paused?t('Play airflow','Akışı oynat'):t('Pause airflow','Akışı duraklat'));
  }
  const prefer = () => {if(reduce.matches){paused=true;motion();}};
  reduce.addEventListener('change',prefer);

  function measure() {
    const [input,output,rear,p] = at(model,rpm);
    const baseline = initial(model);
    const positions=model.fans.filter(f=>!f.startsWith('bottom_mid')||model.profile.studio.fans.bottom_mid?.dir);
    el('bill').textContent=[...(model.bom??model.components).filter(name=>!model.changed||!/^\d+× /.test(name)),
      ...positions.map(f=>f.startsWith('rear ·')?f.replace(/\d+ RPM/,`${rpm} RPM`):f)].join('\n');
    const change = output - at(model,baseline)[1];
    el('speed').textContent = rpm;
    el('rpm').value = rpm;
    el('rpm').setAttribute('aria-valuetext',`${rpm} RPM`);
    el('rpm').style.setProperty('--value',`${(rpm-min)*100/(max-min)}%`);
    el('scene').style.setProperty('--period',`${1450/rpm}s`);
    for(const [id,value] of Object.entries({input,output,rear,pressure:p})){
      el(id).textContent = (id==='pressure' && value>0.005?'+':'')+number(value,id==='pressure'?2:1);
    }
    const intakeChange = input - at(baseFor(model),rpm)[0];
    const delta = `${intakeChange>0?'+':''}${number(intakeChange)} CFM`;
    el('change').textContent = model.changed ?
      t(`Intake ${delta} vs. the original layout at ${rpm} RPM.`,
        `Giriş farkı: ${delta} (${rpm} RPM’de ilk düzene göre).`) : rpm === baseline ?
      t('Adjust the rear fan. All other settings stay fixed.','Arka fanı ayarlayın. Diğer ayarlar sabit kalır.') :
      t(`Total exhaust ${change>0?'+':''}${number(change)} CFM vs. ${baseline} RPM.`,
        `Toplam egzoz farkı: ${change>0?'+':''}${number(change)} CFM (${baseline} RPM’e göre).`);
    el('reset').disabled = rpm === baseline;
    el('target').textContent = rpm === 950 ? t(`Restore ${baseline} RPM`,`${baseline} RPM’e dön`) : t('Try 950 RPM','950 RPM dene');
    if (!embedded) {
      const hash = `#build/${model.id}/${rpm}`+(model.changed?`/mid-${model.profile.studio.fans.bottom_mid.dir}`:'');
      el('open').href=`PoyrazFlow.html${model.reference?'':`?lang=${tr?'tr':'en'}`}${hash}`;
      el('pair').href=`PoyrazFlow.html?compare=1&lang=${tr?'tr':'en'}${hash}`;
      // Share only the preset controls, never a draft.
      if (location.protocol === 'https:') {
        history.replaceState(null, '', `?lang=${tr?'tr':'en'}${hash}`);
      }
    }
  }

  function choose(next, speed=initial(next)) {
    model=next;
    rpm=speed;
    const index=builds.indexOf(baseFor(model));
    el('title').textContent=model.model;
    el('brand').textContent=model.brand+' · '+(model.reference?t('Reference experiment','Referans deney'):model.id);
    el('purpose').textContent=model.reference?'':[t(model.en,model.tr),t(model.limitations.en,model.limitations.tr)].join(' ');
    el('index').textContent=`${small(index+1)} / ${small(builds.length)}`;
    el('cpu').textContent=model.cpu;
    el('gpu').textContent=model.gpu;
    el('fan').textContent=tr?model.fan:model.fan.replace('Standart 120mm Fan','Standard 120 mm fan');
    el('cooler').textContent=tr?model.cooler:model.cooler.replace(' (Çift Kule)','');
    el('case').src=model.image;
    el('case').alt=`${model.brand} ${model.model} · ${t('simplified case','temsilî kasa')}`;
    const fans=model.profile.studio.fans;
    const mid=fans.bottom_mid?.dir===1;
    const lower=model.lower;
    el('middle').hidden=!model.alternate;
    el('mountInfo').hidden=!!model.alternate;
    if (model.alternate) {
      const count=lower.keys.filter(k=>fans[k]?.dir).length;
      const row=lower.shroud?t('PSU shroud','PSU üstü'):t('Bottom row','Alt sıra');
      el('row').textContent=`${row} · ${count}/${lower.keys.length} × ${lower.size} mm`;
      el('middle').setAttribute('aria-pressed',String(mid));
      el('midText').textContent=mid?t('Remove center fan','Orta fanı çıkar'):t('Add center fan','Orta fanı tak');
      el('middle').title=`${t('Center intake','Orta giriş')} · ${fans.bottom_mid.rpm} RPM`;
    } else {
      el('mountInfo').textContent=t('This preset has no lower center slot.','Bu düzende alt orta yuva yok.');
    }
    el('arrows').innerHTML=paths(model.intake==='side',mid,lower?.shroud);
    el('legend').textContent=model.intake==='side'?t('Side + bottom intake','Yan ve alt giriş'):
      mid?t('Front + lower flow','Ön ve alt akış'):t('Front intake','Ön giriş');
    root.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===model.id)));
    measure();
    motion();
  }
  function layout() {
    if(!embedded)document.documentElement.lang=tr?'tr':'en';
    const openText=`${t(embedded?'Use this build':'Open in 3D',embedded?'Düzeni uygula':'3B stüdyoda aç')} ${icon(ArrowRight,20)}`;
    root.innerHTML=`<style>${css}</style><div class="wrap ${embedded?'embedded':''}" lang="${tr?'tr':'en'}">
      <header><div class="logo"><svg width="35" height="35" viewBox="-19 -19 38 38" fill="currentColor" aria-hidden="true">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60})" d="M-1 -4 Q-7 -10 2 -17 Q10 -18 14 -11 Q4 -15 3 -3Z"/>`).join('')}<circle r="2.8"/></svg>
      <span>Poyraz <b>Flow</b></span><small>${clean(version)} · ${t('Preview','Önizleme')}</small></div>
      <nav>${embedded?'':`<a class="repo" href="${repo}">GitHub ${icon(ArrowUpRight,16)}</a>`}
      <button id="language" aria-label="${tr?'EN · Switch to English':'TR · Türkçeye geç'}">${tr?'EN':'TR'}</button>
      ${embedded?`<button id="close" aria-label="${t('Close','Kapat')}">${icon(X)}</button>`:
        `<button id="download">${icon(Download)} ${t('Download','İndir')}</button>`}</nav></header>
      <div class="intro"><h1>${t('Explore case airflow','Kasa hava akışını keşfedin')}</h1>
      <p>${t('Pick a build and change the rear fan speed.','Bir sistem seçin ve arka fan devrini değiştirin.')}</p></div>
      <div class="lab">
        <div id="scene">
          <div class="stage"><img id="case" alt=""><div id="arrows"></div></div>
          <div class="kicker"><i></i>${t('Airflow schematic','Şematik akış')}</div>
          <button id="pause"></button>
          <div class="key"><span>${icon(Wind,16)}<b id="legend"></b></span><span>${icon(Wind,16)}${t('Exhaust','Egzoz')}</span></div>
          <div class="turn"><button id="prev" aria-label="${t('Previous build','Önceki sistem')}">${icon(ChevronLeft)}</button>
          <span id="index"></span><button id="next" aria-label="${t('Next build','Sonraki sistem')}">${icon(ChevronRight)}</button></div>
        </div>
        <div class="panel">
          <div aria-live="polite" aria-atomic="true"><div id="brand"></div><h2 id="title"></h2></div>
          <p id="purpose"></p>
          <div class="parts"><span>${icon(Cpu,16)}<span id="cpu"></span></span><span>${icon(Box,16)}<span id="gpu"></span></span>
          <span>${icon(Fan,16)}<span id="cooler"></span></span></div>
          <details class="bill"><summary>${t('Components and fan positions','Bileşenler ve fan konumları')}</summary><div id="bill"></div></details>
          <button id="middle"><span id="row"></span><b id="midText"></b></button>
          <div id="mountInfo"></div>
          <div class="control"><label for="rpm">${icon(Fan,18)}${t('Rear fan','Arka fan')}</label>
          <b><span id="speed"></span> RPM</b><button id="reset" aria-label="${t('Reset speed','Devri sıfırla')}">${icon(RotateCcw,16)}</button></div>
          <div id="fan"></div>
          <input type="range" id="rpm" min="${min}" max="${max}" step="${step}">
          <div class="scale"><span>${min}</span><button id="target"></button><span>${max}</span></div>
          <div class="metrics">
          ${[['input',t('Intake','Giriş')],['output',t('Total exhaust','Toplam egzoz')],['rear',t('Rear fan','Arka fan')],['pressure',t('Pressure','Basınç')]].map(([id,name])=>
            `<div><span>${name}</span><strong id="${id}"></strong> <small>${id==='pressure'?'Pa':'CFM'}</small></div>`).join('')}
          </div><p role="status" aria-atomic="true" id="change"></p>
          ${embedded?`<p class="warning">${t('Applying replaces the draft. Use Geri al to restore it.','Açık düzen değişir. Geri al ile önceki düzene dönebilirsiniz.')}</p>`:''}
          <div class="actions">${embedded?`<button id="open">${openText}</button>`:`<a id="open">${openText}</a>`}
          <button id="export">${icon(FileJson,18)} V8 JSON</button></div>
        </div>
      </div>
      ${embedded?'':`<nav class="routes"><a href="PoyrazFlow.html?lang=${tr?'tr':'en'}">${icon(Box)}${t('Build my own PC','Kendi sistemimi kur')}</a><a id="pair">${icon(Wind)}${t('Compare two layouts','İki düzeni karşılaştır')}</a><a href="${repo}/blob/feature/v8-rc8-integration/docs/rc8/validation.md">${t('Validation & limits','Doğrulama ve sınırlar')} ${icon(ArrowUpRight,16)}</a></nav>`}
      ${[false,true].map(reference=>`<h3>${reference?t('Reference experiments','Referans deneyler'):t('Showcase builds','Vitrin sistemleri')}</h3><div class="picker" role="group" aria-label="${reference?'RC8':'Hardware Lab'}">
      ${builds.filter(m=>!!m.reference===reference).map(m=>`<button data-case="${m.id}" aria-label="${clean(m.id+' · '+m.brand+' '+m.model)}"><img alt="" src="${m.image}"><span>${clean(reference?m.brand:m.id)}</span><i>${icon(Check,13)}</i></button>`).join('')}
      </div>`).join('')}
      <p class="note">${t('Quick estimates · Illustrative paths · CFM = cubic feet per minute. A preset is not a fit guarantee or manufacturer endorsement.',
      'Hızlı tahmin · Çizgiler temsilîdir · CFM = dakikada fit küp. Örnekler fiziksel uyum veya üretici onayı anlamına gelmez.')}</p>
      ${embedded?'':more()}
    </div>`;
    el('language').onclick=()=>{tr=!tr;layout();el('language').focus({preventScroll:true});};
    el('pause').onclick=()=>{paused=!paused;motion();};
    el('rpm').oninput=e=>{rpm=Number(e.target.value);measure();};
    el('reset').onclick=()=>{rpm=initial(model);measure();el('rpm').focus();};
    el('target').onclick=()=>{rpm=rpm===950?initial(model):950;measure();};
    el('middle').onclick=()=>choose(toggle(model),rpm);
    const move = amount=>choose(builds[(builds.indexOf(baseFor(model))+amount+builds.length)%builds.length]);
    el('prev').onclick=()=>move(-1);
    el('next').onclick=()=>move(1);
    root.querySelectorAll('[data-case]').forEach((b,i)=>b.onclick=e=>{
      choose(builds[i]);
      if (e.detail && matchMedia('(max-width:860px)').matches) {
        el('scene').scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'start'});
      }
    });
    el('export').onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify(profileAt({model,rpm}),null,2)],{type:'application/json'}));
      a.download=`${model.id}-${rpm}${model.changed?`-mid-${model.profile.studio.fans.bottom_mid.dir}`:''}-v8.json`;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    };
    if(embedded){
      el('close').onclick=options.close;
      el('open').onclick=()=>options.apply({model,rpm});
    } else el('download').onclick=()=>{el('packages').focus({preventScroll:true});el('packages').scrollIntoView({behavior:reduce.matches?'instant':'smooth'});};
    choose(model,rpm);
  }

  function more(){
    return `<div class="learn"><section><h2>${t('Read the change','Değişimi okuyun')}</h2><p>${t('Slow down the rear fan. Case pressure changes, so the other fans can move a different amount of air at the same RPM. Compare the change in rear flow with total exhaust.',
      'Arka fanı yavaşlatın. Kasa basıncı değiştiği için sabit devirdeki diğer fanların da debisi değişebilir. Arka fandaki farkı toplam egzozdaki farkla karşılaştırın.')}</p></section>
      <section><h2>${t('Take it into 3D','3B görünümde inceleyin')}</h2><p>${t('The Turkish editor opens with your settings. Choose Montaj to move fans. Expand Katmanlar ve karşılaştırma, save A and change one setting. A’yı göster recalls A. Export a 4K PNG or a V8 JSON backup.',
      'Montaj ile fanları taşıyın. Katmanlar ve karşılaştırma bölümünde A’yı saklayın. Tek bir ayarı değiştirin ve A’yı göster ile karşılaştırın. 4K PNG veya V8 JSON yedeği alın.')}</p></section></div>
      <section id="packages" tabindex="-1"><h2>${t('Published downloads','Yayımlanmış indirmeler')} · ${published}</h2>
      <p>${t(`This preview has ${count} profiles. The downloads below are the earlier RC2 release. Extract the ZIP and open Start.html.`,
        `Bu önizlemede ${count} profil var. Aşağıdaki indirmeler önceki RC2 sürümüdür. ZIP dosyasını çıkarıp Start.html dosyasını açın.`)}</p>
      <div class="links">${[['Windows ZIP','-Windows.zip'],['Web ZIP','-Web.zip'],[t('Guide · TR','Kılavuz · TR'),'-TR.pdf'],['Video · MP4','.mp4']].map(([title,ext])=>`<a href="${assets+ext}">${icon(Download)}${title}</a>`).join('')}</div></section>
      <footer><p>${t('Release candidate. Simplified geometry, estimated fan curves. Check measurements on hardware.','Sürüm adayı. Geometri temsilî, fan eğrileri tahminidir. Sonucu donanımda ölçerek doğrulayın.')}</p>
      <a href="${repo}/blob/main/NOTICE.md">${t('Credits','Kaynaklar')}</a><a href="${repo}/blob/main/CONTRIBUTING.md">${t('Contribute','Katkı')}</a>
      <a href="${repo}/releases/tag/v${published}">SHA-256</a></footer>`;
  }
  layout();
  if (!embedded) window.addEventListener('hashchange',()=>{
    const choice = selection(location.hash);
    if (choice) choose(choice.model,choice.rpm);
  });
  return ()=>reduce.removeEventListener('change',prefer);
}
