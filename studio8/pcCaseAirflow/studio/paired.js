import {copy, db, solve} from './engine.js';
import {simulate, compareSlice} from './volume.js';
import {flowProfile} from './case-input.js';

const $=id=>document.getElementById(id);
const ink='#edf3f5',muted='#a9bdca',cyan='#59dcda',amber='#ffb16d';
const ramp=(v,negative=false)=>{
  const end=negative?[255,165,91]:[73,231,220];
  return `rgb(${end.map((n,i)=>Math.round([19,29,41][i]*(1-v)+n*v))})`;
};

// Read-only experiment. A and B share a physical plane and iteration count;
// neither the editor camera nor its undo history is used as scratch space.
export function pairedUI(s,modal,download,english=false,pinned){
  const t=(en,tr)=>english?en:tr;
  const fmt=(n,d=1)=>n.toFixed(d).replace('.',english?'.':',');
  const a=copy(pinned??s),b=copy(s),rear=b.fans.rear;
  const editable=rear?.dir&&!rear.locked&&!rear.control&&!rear.pwm;
  if(!pinned&&!editable){
    modal('A/B',`<p>${t('Use a fixed rear fan speed or save A in Layers first.','Arka fanı sabit devre alın veya Katmanlar bölümünde A’yı saklayın.')}</p>`);return;
  }
  if(!pinned){
    const limit=db.fan[rear.model].max_rpm;
    rear.rpm=Math.min(limit,rear.rpm===950?1450:950);
  }
  modal(t('Airflow comparison','Akış karşılaştırması'),`
    <div id="pairControls">
      <strong id="pairCase"></strong>
      ${editable?`<label>B · ${t('Rear','Arka')} <input id="pairRPM" type="number" required min="400" max="${db.fan[rear.model].max_rpm}" value="${rear.rpm}"> RPM</label>`:''}
      <button class="primary" id="pairRun">${t('Calculate','Hesapla')}</button>
    </div>
    <p role="status" id="pairStatus"></p>
    <div id="pairOutput" hidden>
      <div class="choices"><select id="pairMode" aria-label="A/B">
        <option value="both">${t('Side by side','Yan yana')}</option><option value="wipe">${t('Swipe','Sürgü')}</option>
        <option value="delta">Δ · B − A</option></select>
        <label>Z · <output id="pairDepth"></output><input aria-label="Z" type="range" min="0" id="pairZ"></label>
        <button class="sub" id="pairPNG">PNG ↓</button></div>
      <input hidden type="range" min="0" max="100" value="50" id="pairSplit" aria-label="A / B %">
      <canvas id="pairMap" width="1120" height="680" role="img" aria-describedby="pairSummary"></canvas>
      <p id="pairSummary"></p><output id="pairProbe"></output>
    </div>
    <p>${t('Experimental, dimensionless speed. Grey: excluded cells. Flow rates are fan network estimates. No measured uncertainty: this difference cannot establish a reliable preference.',
    'Deneysel, birimsiz hız. Gri: kapsam dışı hücre. Debiler fan ağının tahminidir. Ölçüm belirsizliği bilinmiyor. Bu farkla güvenilir bir tercih yapılamıyor.')}</p>`,true);
  // Keep PNG sampling on the same raster path before and after repeated readbacks.
  const dialog=$('dialog'),canvas=$('pairMap'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  dialog.classList.add('paired');
  const title=db.case[b.case].name;
  $('pairCase').textContent=title;
  let job,A,B,results,panes,slice;
  const x0=34,y0=112,maxH=450;
  function draw(){
    const mode=$('pairMode').value,z=+$('pairZ').value,[nx,ny]=A.dims;
    slice=compareSlice(A,B,z);
    const {cells,max,span}=slice,split=+$('pairSplit').value/100;
    const depth=fmt((z+.5)*A.cell[2],0)+' mm';
    $('pairDepth').textContent=depth;
    $('pairSplit').hidden=mode!=='wipe';
    $('pairProbe').textContent='';
    const text=(str,x,y,size=20,color=ink)=>{ctx.fillStyle=color;ctx.font=`500 ${size}px Inter, sans-serif`;ctx.fillText(str,x,y)};
    ctx.fillStyle='#0c131b';ctx.fillRect(0,0,canvas.width,canvas.height);
    text(title, x0,40,26);text(`XY   /   Z ${depth}    ·    CPU   ${A.dims.join(' × ')}   /   ${A.iterations} ${t('steps','adım')}`,570,40,19,muted);
    const label=(r,k)=>`${k}    ${r.fans.rear?.rpm??'—'} RPM    ·    ${t('Exhaust','Egzoz')} ${fmt(r.output)} CFM`;
    const labels=[label(results[0],'A'),label(results[1],'B')];
    text(labels[0],x0,86,23,cyan);text(labels[1],574,86,23,ink);
    const width=mode==='both'?506:1052;
    const scale=Math.min(width/A.mm[0],maxH/A.mm[1]);
    const dx=A.cell[0]*scale,dy=A.cell[1]*scale;
    panes=(mode==='both'?['A','B']:[mode]).map((kind,i)=>{
      const x=x0+i*546+(width-nx*dx)/2,y=y0+(maxH-ny*dy)/2;
      const divider=Math.round(split*nx);
      for(let j=0;j<cells.length;j++){
        const col=j%nx,row=ny-1-Math.floor(j/nx),c=cells[j];
        const v=c?.[kind==='wipe'?(col<divider?'A':'B'):kind];
        // Shared maximum and square-root transfer improve low-speed legibility.
        ctx.fillStyle=c?ramp(Math.sqrt(Math.abs(v)/((kind==='delta'?span:max)||1)),v<0):'#38414b';
        ctx.fillRect(x+col*dx,y+row*dy,dx+.4,dy+.4);
      }
      if(kind==='wipe'){ctx.fillStyle=ink;ctx.fillRect(x+divider*dx-1,y,2,ny*dy);}
      return {x,y,dx,dy};
    });
    const diff=mode==='delta';
    text(`${diff?'Δ · B − A':'|u|'}   /   ${t('dimensionless','birimsiz')}    ·    √`,x0,609,20,muted);
    for(let j=0;j<=400;j++){
      const q=diff?j/200-1:j/400;
      ctx.fillStyle=ramp(Math.sqrt(Math.abs(q)),q<0);ctx.fillRect(480+j,592,1,14);
    }
    text(diff?'−'+fmt(span,4):'0',375,609,19,diff?amber:ink);
    if(diff)text('0',675,632,16);
    text(fmt(diff?span:max,4),898,609,19,cyan);
    const delta=results[1].output-results[0].output;
    const summary=`${t('Network estimate','Ağ tahmini')} · Δ ${t('exhaust','egzoz')} ${fmt(delta)} CFM   /   Δp ${fmt(results[1].p-results[0].p,2)} Pa`;
    text(summary,x0,657,20);
    $('pairSummary').textContent=labels.join('  ·  ')+'  ·  '+summary;
    canvas.setAttribute('aria-label',`${title} · ${mode} · Z ${depth} · ${t('speed','hız')} (1)`);
  }
  canvas.onpointermove=e=>{
    const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;
    $('pairProbe').textContent='';
    for(const p of panes){
      const i=Math.floor((x-p.x)/p.dx),j=A.dims[1]-1-Math.floor((y-p.y)/p.dy);
      if(i<0||i>=A.dims[0]||j<0||j>=A.dims[1])continue;
      const c=slice.cells[i+j*A.dims[0]];
      if(c)$('pairProbe').textContent=`CPU · XY ${fmt((i+.5)*A.cell[0],0)}, ${fmt((j+.5)*A.cell[1],0)} mm · A ${fmt(c.A,4)} · B ${fmt(c.B,4)} · Δ ${fmt(c.delta,4)} (1)`;
    }
  };
  const status=$('pairStatus'),output=$('pairOutput');
  function invalidate(){job?.abort();output.hidden=true;status.textContent=t('Recalculate to update.','Güncellemek için yeniden hesaplayın.');}
  async function run(){
    invalidate();
    if(editable){if(!$('pairRPM').reportValidity())return;rear.rpm=$('pairRPM').valueAsNumber;}
    job=new AbortController();const {signal}=job;
    try{
      if(a.case!==b.case)throw Error(t('Choose the same case.','Aynı kasayı seçin.'));
      const pair=[flowProfile(a),flowProfile(b)];
      results=pair.map(profile=>solve(profile));
      const grids=[];
      for(const profile of pair){
        grids.push(await simulate(profile,32,v=>{if(!signal.aborted)status.textContent=`CPU · ${grids.length+1}/2 · ${Math.round(v*100)}%`},signal,true));
        signal.throwIfAborted();
      }
      [A,B]=grids;
      $('pairZ').max=A.dims[2]-1;
      const rearZ=A.fans.find(f=>f.key==='rear')?.fanCenter[2]??A.mm[2]/2;
      $('pairZ').value=Math.floor(rearZ/A.cell[2]);
      draw();status.textContent='';output.hidden=false;
    }catch(error){if(!signal.aborted)status.textContent=error.message;}
  }
  dialog.addEventListener('close',()=>job?.abort(),{once:true});
  if(editable)$('pairRPM').oninput=invalidate;
  $('pairRun').onclick=run;
  $('pairPNG').onclick=()=>download('Poyraz-AB.png',canvas.toDataURL());
  for(const id of ['pairSplit','pairMode','pairZ'])$(id).oninput=draw;
  run();
}
