// Use stable sensor names (including the WMI identifier), never array positions.
export const channels=[['CPU gücü','W'],['GPU gücü','W'],['CPU sıcaklığı','°C'],['GPU sıcaklığı','°C']];
// Reserve the minimum two independent control samples in a 5,000-row CSV.
export const sampleLimit=run=>run==='A'?4998:5000;

export function recordSample(samples, rows, names, run, room){
  if(samples.length>=sampleLimit(run))throw Error(run==='A'?'B deneyi için iki satır ayrıldı.':'En fazla 5.000 örnek kaydedilebilir.');
  if(!Number.isFinite(room)||room<10||room>40)throw Error('Ölçülen oda sıcaklığını 10–40 °C arasında girin.');
  if(!['A','B'].includes(run)||run==='B'&&samples.length<2||run==='A'&&samples.at(-1)?.run==='B')
    throw Error('Önce A çalışmasında iki örnek alın, ardından ayrı bir B çalışmasına geçin.');
  if(names.length!==4||new Set(names).size!==4||names.some((name,i)=>!name||samples.length&&samples[0].names[i]!==name))
    throw Error('İki çalışmada aynı dört farklı sensörü kullanın.');
  const values=channels.map(([label,unit],i)=>{
    const matches=rows.filter(([name,,u])=>name===names[i]&&u===unit);
    if(matches.length!==1||!Number.isFinite(matches[0][1]))throw Error(label+': sensör eksik veya kimliği belirsiz.');
    return matches[0][1];
  });
  const [cpuW,gpuW,cpuC,gpuC]=values;
  if(cpuW<=0||gpuW<=0||cpuW>400||gpuW>700||Math.min(cpuC,gpuC)<room||Math.max(cpuC,gpuC)>150)
    throw Error('Güç veya sıcaklık kalibrasyon aralığının dışında. Sensörleri ve yükü kontrol edin.');
  const rpm=rows.filter(([,v,u])=>u==='RPM'&&Number.isFinite(v)&&v>=0).map(([name,value])=>({name,value}));
  samples.push({time:new Date().toISOString(),run,room,names:[...names],cpuW,gpuW,cpuC,gpuC,rpm});
}

export function timedCSV(samples){
  const ids=[...new Set(samples.flatMap(s=>s.rpm.map(t=>t.name)))];
  return [['utc','run','room','cpuW','gpuW','cpuC','gpuC',...ids.map((_,i)=>'rpm'+(i+1))],
    ...samples.map(s=>[s.time,s.run,s.room,s.cpuW,s.gpuW,s.cpuC,s.gpuC,...ids.map(id=>s.rpm.find(r=>r.name===id)?.value??'')])
  ].map(row=>row.join(',')).join('\r\n')+'\r\n';
}

export function sampleCSV(samples){
  return ['run,room,cpuW,gpuW,cpuC,gpuC',...samples.map(s=>[s.run,s.room,s.cpuW,s.gpuW,s.cpuC,s.gpuC].join(','))].join('\r\n')+'\r\n';
}
