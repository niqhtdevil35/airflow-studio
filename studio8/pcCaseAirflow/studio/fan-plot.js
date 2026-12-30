import {db,fanPressure,solve} from './engine.js';
import {cfm,fanHeadSI,resistanceSI,systemHeadSI} from './network.js';

const text=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Always use the solved speed and signed branch flow, including passive and
// reverse operation. The chamber pressure difference is held at this solution.
export function fanPlot(s,key,english=false){
  const t=(tr,en)=>english?en:tr;
  const selected=Object.hasOwn(s.fans,key)&&s.fans[key];
  if(!selected?.dir)return `<p>${t('Bu yuvada fan yok.','No fan in this slot.')}</p>`;
  const model=db.fan[selected.model];
  if(!Number.isFinite(selected.rpm)||!(selected.rpm===0||selected.rpm>=400&&selected.rpm<=model?.max_rpm))
    return `<p>${t('Fan devri sınır dışında.','Fan speed outside range.')}</p>`;
  let f;
  try{f=solve(s).fans[key]}catch{/* An incomplete edit must not prevent reopening the editor. */}
  if(!f?.rotor.area||![f.signedFlow,f.dp,f.rpm].every(Number.isFinite)||f.rpm>model.max_rpm)
    return `<p>${t('Çalışma noktası hesaplanamadı.','Operating point unavailable.')}</p>`;

  const fmt=(n,d=2)=>t(n.toFixed(d).replace('.',','),n.toFixed(d));
  const resistance=resistanceSI(f),fan=q=>fanHeadSI(f,q,fanPressure),system=q=>systemHeadSI(resistance,f.dp,q);
  const q=f.signedFlow,p=fan(q),scale=cfm*f.rpm/model.max_rpm;
  const free=(f.curve?.at(-1)[0]??f.rotor.q)*scale;
  const qMin=Math.min(0,q*1.15),qMax=Math.max(cfm,free,q*1.15,-q*.2);
  const pMin=Math.min(0,f.dp*1.1),pMax=Math.max(.01,fan(0)*1.1,f.dp*1.1,-f.dp*.1);
  // Clip steep system curves in a nested viewport to keep the fan readable.
  const x=v=>(280*(v-qMin)/(qMax-qMin)).toFixed(2),y=v=>(130*(pMax-v)/(pMax-pMin)).toFixed(2);
  const samples=new Set([q,0,free]);
  for(let j=0;j<=56;j++)samples.add(qMin+(qMax-qMin)*j/56);
  for(const [v] of f.curve??[])samples.add(v*scale);
  const grid=[...samples].sort((a,b)=>a-b);
  const points=fn=>grid.map(v=>`${x(v)},${y(fn(v))}`).join(' ');
  const ticks=[0,.5,1].map(a=>`<text x="${44+280*a}" y="168" text-anchor="middle">${fmt((qMin+a*(qMax-qMin))/cfm,1)}</text>
    <text x="39" y="${154-130*a}" text-anchor="end">${fmt(pMin+a*(pMax-pMin),pMax-pMin<1?2:1)}</text>`).join('');

  const source=!f.rpm?t('Pasif akış · fan basıncı sıfır','Passive flow · zero fan head'):
    f.evidence?.lab?t('Laboratuvar tablosu · ölçekli','Lab table · scaled'):
    f.evidence?t('Üretici tablosu · ölçekli','Manufacturer table · scaled'):
    f.curve?.length===2?t('İki uç değer · tahmini doğru','Two endpoints · estimated line'):
    f.curve?t('Kullanıcı tablosu · doğrusal ara değerler','User table · linear interpolation'):
    s.tuning?.[f.model]?t('Ayarlanmış tahmini parabol','Estimated parabola · tuned'):
    t('Katalog veya varsayılan değerlerden tahmini parabol','Estimated parabola from catalog or default values');
  const extended=f.rpm&&(q<0||q>free);
  const dashed=f.rpm&&(!f.curve||f.curve.length===2||extended);
  const note=q<0?t('Ters akış','Reverse flow')+(f.rpm?t(' · basınç sıfır debideki değerde sabit',' · head held at shutoff'):''):
    extended?t('Serbest debinin ötesinde fan basıncı sıfır.','Fan head is zero beyond free delivery.') : '';
  const point=`${t('Çalışma noktası','Operating point')}: ${fmt(q/cfm)} CFM · ${fmt(p)} Pa`;
  const cyan='#66e1ee',amber='#ffc265';
  return `<figure style="margin:8px 0;padding:10px;background:#151b22;color:#e6edf4;border-radius:8px;overflow-wrap:anywhere">
    <figcaption><b>${text(model.name)} · ${f.rpm} RPM${f.paired?' · Push/pull':''}</b><br>${point}</figcaption>
    <svg viewBox="0 0 348 188" role="img" style="display:block;width:100%;height:auto;fill:#c5d3df;font-size:12px">
      <title>P–Q · ${point}</title>
      <text x="8" y="12">Pa</text><text x="324" y="184" text-anchor="end">CFM</text>${ticks}
      <svg x="44" y="20" width="280" height="130" overflow="hidden">
        <path d="M0 0H280V130H0Z M140 0V130 M0 65H280" fill="none" stroke="#394654"/>
        <path d="M${x(0)} 0V130 M0 ${y(0)}H280" stroke="#879aad"/>
        <polyline points="${points(system)}" fill="none" stroke="${amber}" stroke-width="2"/>
        <polyline points="${points(fan)}" fill="none" stroke="${cyan}" stroke-width="2.5" ${dashed?'stroke-dasharray="6 4"':''}/>
      </svg>
      <g transform="translate(44 20)"><circle cx="${x(q)}" cy="${y(p)}" r="4.5" stroke="#151b22" stroke-width="1.5" fill="white"/></g>
    </svg>
    <div style="color:${cyan}">${dashed?'┄':'━'} P–Q · ${source}</div>
    <div style="color:${amber}">━ ${t('Etkin sistem · sabit bölme basınç farkı','Effective system · fixed chamber pressure difference')}</div>
    ${dashed?t('Kesikli çizgi yaklaşık modeli gösterir.','Dashed line indicates an approximation.'):''}
    ${note?`<div>${note}</div>`:''}
  </figure>`;
}
