import { layout,filterRate } from './design.js';
import { closed, sidePanel, sideIntake, panelTable } from './hardware.js';
import { solve, copy, db, validate } from './engine.js';
import { flowProfile } from './case-input.js';
import {surfaces} from './cad.js';
import {spec,finPack} from './engineering.js';
// Experimental, dimensionless artificial-compressibility method. Two vec4s per cell:
// velocity + excess heat, pressure + padding. Mask: prescribed velocity/heat and type.
function checkResolution(n) {
  if (!Number.isInteger(n) || n < 16 || n > 96) throw new RangeError('3B ağ çözünürlüğü: 16–96.');
}
export function gridFor(s, resolution = 32) {
  checkResolution(resolution);
  return buildGrid(volumeProfile(s), resolution);
}
// Inspection only: no boundary conditions, velocity, heat sources or cache.
export function mountPreviewGrid(profile,resolution=32){
  checkResolution(resolution);
  const s=validate(structuredClone(profile)),g=layout(s),m=g.gpuMount;
  if(!m)throw Error('Önizleme için GPU braketi seçin.');
  const mm=[g.D,g.H,g.W],dims=mm.map(n=>Math.max(1,Math.round(n*resolution/Math.max(...mm))));
  const cell=mm.map((n,i)=>n/dims[i]);
  return {solver:null,mm,dims,cell,fanCenters:m.fanCenters,diagnostics:m.diagnostics,
    surface:surfaces(s,g,cell,dims,spec(s,'case').glassMM)};
}
function buildGrid(s, resolution = 32) {
  const geo = layout(s),
    r = solve(s),
    d = s.design,
    mm = [geo.D, geo.H, geo.W];
  const dims = mm.map((n) => Math.round((n * resolution) / Math.max(...mm))),
    [w, h, l] = dims,
    N = w * h * l;
  const stride = [1, w, w * h],
    mask = new Float32Array(N * 8),
    normals = new Float32Array(N * 4),
    tags = new Uint8Array(N),
    cell = mm.map((x, j) => x / dims[j]);
  const at = (p) => p.reduce((n, x, j) => n + stride[j] * Math.floor(x), 0);
  const inside = (p, b, pad = 0) => p.every((x, j) => Math.abs(x - b.p[j]) <= b.size[j] / 2 + pad);
  const surface=surfaces(s,geo,cell,dims,spec(s,'case').glassMM);
  const imported=[s.mesh||db.gpu[s.gpu].custom?.mesh,db.cooler[s.cooler].custom?.mesh];
  const packs=['gpu','cooler'].map(k=>finPack(spec(s,k),k,db[k][s[k]]));
  // Direction across fin sheets in case coordinates; additional transverse drag is empirical.
  const tilt=spec(s,'gpu').angle*Math.PI/180,theta=spec(s,'cooler').angle*Math.PI/180,turn=d.turn*Math.PI/180;
  const cardNormal=geo.frontCard?[-Math.sin(tilt),Math.cos(tilt),0]:d.vertical?[Math.cos(tilt),0,-Math.sin(tilt)]:[Math.cos(tilt),Math.sin(tilt),0];
  const cpuNormal=db.cooler[s.cooler].tower==='flat'?[-Math.sin(turn+theta),Math.cos(turn+theta),0]:[Math.sin(theta)*Math.cos(turn),Math.sin(theta)*Math.sin(turn),Math.cos(theta)];
  const fans = geo.fans.filter((a) => r.fans[a.key]?.q),
    frontOpen = !closed(s) && !(panelTable(s)?sideIntake(s):sidePanel(s)) && !(s.twin&&db.case[s.case].assembly==='v100'),
    extras = [
      ...geo.tanks,
      ...(s.board ? db.board[s.board].custom?.mesh?[]:[geo.board, geo.vrm] : []),
      ...(s.ram&&!db.ram[s.ram].custom?.mesh ? geo.ram : []),
       ...((geo.tray||s.twin&&db.case[s.case].assembly) && geo.supply&&!db.psu[s.psu].custom?.mesh ? [geo.supply] : []),
    ];
  for (let z = 0; z < l; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = [x, y, z].map((a, j) => (a + 0.5) * cell[j]),
          i = x + w * (y + h * z),
          k = 8 * i;
        const edge = !x || !y || !z || x === w - 1 || y === h - 1 || z === l - 1;
        const vent =
          s.case === 'open' ||
          (d.glass && z === l - 1) ||
          y === h - 1 ||
          (!x && y > 1) ||
          (x === w - 1 && frontOpen);
        if (edge) {
          tags[i] = vent ? 5 : 1;
          mask[k + 4] = vent ? 2 : 1;
        }
        for (const [index, b] of [geo.gpu, geo.cpu, geo.psu].entries()) {
          if (imported[index]?surface[i]===index+2:inside(p, b)) {
            tags[i] = index + 2;
            mask[k + 4] = 1;
            if(!edge&&index<2&&!imported[index]&&(!index||db.cooler[s.cooler].type!=='aio')){
              const core=packs[index],axis=index?2:(geo.frontCard?0:d.vertical?2:1);
              const base=Math.abs(p[axis]-b.p[axis])<Math.max(cell[axis]*.55,b.size[axis]*.12);
              // The middle plate conducts heat; outer cells represent porous fin packs.
              if(!base){mask[k+4]=0;mask[k+5]=Math.min(.8,core.linear*.04);mask[k+7]=Math.min(3,core.quadratic*.24);normals.set(index?cpuNormal:cardNormal,i*4);}
              else {mask[k+6]=.09;mask[k+3]=index?r.w/2600:r.g*({blower:.25,hybrid:.2}[d.type]??1)/4200;}
            }
            break;
          }
          if (!edge && index !== 2 && inside(p, b, cell[0] * 1.15)) {
            const gpu = !index,
              heat = gpu
                ? r.g * ({ blower: 0.25, hybrid: 0.2 }[d.type] ?? 1)
                : db.cooler[s.cooler].type === 'aio'
                  ? 0
                  : r.w;
            if(imported[index])mask[k + 3] = (heat / (gpu ? 2200 : 1500)) * Math.exp(d.altitude / 8500);
            if (gpu && r.g) {
              mask[k+(geo.frontCard?1:0)] = d.type === 'blower' ? -0.014 : 0;
              mask[k + (geo.frontCard?0:d.vertical ? 2 : 1)] =
                (geo.frontCard||d.vertical ? -1 : 1) *
                {
                  single: 0.0025,
                  quad: 0.005,
                  pass: 0.012,
                  hybrid: 0.002,
                  dual: 0.003,
                  triple: 0.004,
                  blower: 0,
                }[d.type];
            } else if (!gpu && heat) {
              mask[k] = -0.008 * Math.cos((d.turn * Math.PI) / 180);
              mask[k + 1] = 0.008 * Math.sin((d.turn * Math.PI) / 180);
            }
          }
        }
        if (surface[i]===1||extras.some((b) => inside(p, b))) {
          tags[i] = 1;
          mask.fill(0,k,k+8);
          mask[k + 4] = 1;
        }
        for (const [j, a] of fans.entries()) {
          const diff = p.map((v, k) => v - (a.exterior&&k===0?cell[0]/2:a.fanCenter[k])),
            axial = diff.reduce((t, v, k) => t + v * a.normal[k], 0);
          // Two faces share one flow rate and dust source. The second face lies on the same axis.
          const distance = a.pairCenter
            ? Math.min(Math.abs(axial), Math.abs(axial - a.radDepth - a.thickness))
            : Math.abs(axial);
          const f = r.fans[a.key];
          if(!edge&&f.rad&&diff.every((_,j)=>Math.abs(p[j]-a.radCenter[j])<(a.normal[j]?a.radDepth:j===(a.normal[2]?(a.horizontal?1:0):2)?f.core.width:a.diameter)/2)){
            mask[k+5]=Math.min(.8,f.core.linear*.04);mask[k+7]=Math.min(3,f.core.quadratic*.24);
            const n=a.normal.findIndex(Boolean),axis=n===1||a.horizontal?0:1;
            normals.fill(0,i*4,i*4+4);normals[4*i+axis]=Math.cos(theta);
            normals[4*i+n]=(n===1?1:-1)*Math.sin(theta);
          }
          if(distance > Math.max(a.thickness / 2,cell[0]*.6))continue;
          const radius=Math.hypot(...diff.map((v,k)=>v-axial*a.normal[k]));
          if(radius>f.rotor.tip)continue;
          if(radius<f.rotor.hub){mask.fill(0,k,k+8);mask[k+4]=1;tags[i]=1;continue;}
          const u = Math.min(0.22, 0.004 * f.q * .0084/f.rotor.area) * f.dir;
          mask.fill(0,k,k+8);
          mask.set(
            [
              ...a.normal.map((v,j) => {const b=(j+1)%3,c=(j+2)%3;return u*(v+(f.rpm?f.spin??1:0)*f.rotor.swirl*2*(a.normal[b]*diff[c]-a.normal[c]*diff[b])/a.diameter)}),
              f.rad ? r.w / (300 * db.cooler[s.cooler].fan_count*(a.pairCenter?2:1)) : 0,
              f.dir === 1 && a.key !== 'aux' ? 3 : 4,
            ],
            k,
          );
          tags[i] = 6 + j;
        }
      }
  return { geo, dims, mm, N, mask, at, stride, cell, tags, fans,surface,normals };
}
// Upwind advection, centred pressure gradients, diffusion and buoyancy. Ghost solids
// use the local pressure and temperature (insulating), with zero wall velocity.
export function cpuStep(grid, A, B) {
  const { N, mask: m, stride } = grid;
  for (let i = 0; i < N; i++) {
    const k = i * 8,
      type = m[k + 4];
    if(type===1&&m[k+6]){
      let t=A[k+3]+m[k+3];
      for(const offset of stride)for(const sign of [-1,1]){const q=k+8*sign*offset;if(m[q+4]!==1||m[q+6])t+=m[k+6]*(A[q+3]-A[k+3]);}
      B[k+3]=Math.min(100,t);continue;
    }
    if (type === 1 || type === 2) continue;
    if (type >= 3) {
      B[k] = m[k];
      B[k + 1] = m[k + 1];
      B[k + 2] = m[k + 2];
      B[k + 3] = m[k + 3];
      continue;
    }
    for (let j = 0; j < 4; j++) B[k + j] = A[k + j] + m[k + j];
    B[k + 1] += 0.00045 * A[k + 3];
    B[k + 4] = A[k + 4] * 0.998;
    for (let axis = 0; axis < 3; axis++)
      for (let sign = -1; sign <= 1; sign += 2) {
        const q = k + sign * stride[axis] * 8,
          solid = m[q + 4] === 1;
        const speed = 0.065 + Math.max(0, -sign * A[k + axis])+Math.min(.02,.08*Math.abs(A[k+axis]-A[q+axis]));
        if(solid&&m[q+6])B[k+3]+=m[q+6]*(A[q+3]-A[k+3]);
        for (let j = 0; j < 4; j++)
          B[k + j] += speed * ((solid ? (j === 3 ? A[k + 3] : 0) : A[q + j]) - A[k + j]);
        const dp = solid ? 0 : A[q + 4] - A[k + 4];
        B[k + axis] -= 0.22 * sign * dp;
        B[k + 4] += 0.075 * dp - 0.09 * sign * (solid ? 0 : A[q + axis]);
      }
    const drag=m[k+5]+m[k+7]*Math.hypot(A[k],A[k+1],A[k+2]),damping=1+drag;
    if(drag){
      const n=grid.normals,b=4*i;
      const cross=(B[k]*n[b]+B[k+1]*n[b+1]+B[k+2]*n[b+2])*4*drag/(1+5*drag);
      for(let j=0;j<3;j++)B[k+j]-=cross*n[b+j];
    }
    for (let j = 0; j < 3; j++) B[k + j] = Math.max(-0.24, Math.min(0.24, B[k + j]/damping));
    B[k + 3] = Math.max(0, Math.min(100, B[k + 3]));
  }
}
const shader = `
struct Cell {v:vec4f, p:vec4f};
@group(0) @binding(0) var<storage,read> src:array<Cell>;
@group(0) @binding(1) var<storage,read_write> dst:array<Cell>;
@group(0) @binding(2) var<storage,read> mask:array<Cell>;
@group(0) @binding(3) var<storage,read> normals:array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
 let i=i32(id.x);if(id.x>=arrayLength(&src)){return;}
 let m=mask[i];if(m.p.x==1. && m.p.z>0.){
  let steps=vec3i(1,WIDTH,AREA);var t=src[i].v.w+m.v.w;
  for(var j=0;j<3;j++){for(var sign=-1;sign<=1;sign+=2){let q=i+steps[j]*sign;if(mask[q].p.x!=1.||mask[q].p.z>0.){t+=m.p.z*(src[q].v.w-src[i].v.w);}}}
  dst[i]=Cell(vec4f(0.,0.,0.,min(100.,t)),vec4f(0.));return;
 }
 if(m.p.x>0.){dst[i]=Cell(select(vec4f(0.),m.v,m.p.x>=3.),vec4f(0.));return;}
 let a=src[i];var v=a.v+m.v;v.y+=.00045*a.v.w;var p=a.p.x*.998;
 let offsets=vec3i(1,WIDTH,AREA);
 for(var j=0;j<3;j++){for(var sign=-1;sign<=1;sign+=2){
   let q=i+offsets[j]*sign;let solid=mask[q].p.x==1.;let b=src[q];
   let u=select(b.v,vec4f(0.,0.,0.,a.v.w),solid);let dp=select(b.p.x-a.p.x,0.,solid);
   v+=(.065+max(0.,-f32(sign)*a.v[j])+min(.02,.08*abs(a.v[j]-b.v[j])))*(u-a.v);
   if(solid){v.w+=mask[q].p.z*(b.v.w-a.v.w);}
   v[j]-=.22*f32(sign)*dp;p+=.075*dp-.09*f32(sign)*u[j];
 }}
 let drag=m.p.y+m.p.w*length(a.v.xyz);let n=normals[i].xyz;
 v=vec4f((v.xyz-n*(dot(v.xyz,n)*4.*drag/(1.+5.*drag)))/(1.+drag),v.w);
 dst[i]=Cell(clamp(v,vec4f(-.24,-.24,-.24,0.),vec4f(.24,.24,.24,100.)),vec4f(p,0.,0.,0.));
}`;
async function gpuRun(grid, n, progress, signal) {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error('WebGPU adaptörü yok');
  const device = await adapter.requestDevice(),
    size = grid.mask.byteLength,
    [w, h] = grid.dims;
  try {
    const buf = (usage) => device.createBuffer({ size, usage }),
      U = GPUBufferUsage;
    const a = buf(U.STORAGE | U.COPY_SRC),
      b = buf(U.STORAGE | U.COPY_SRC),
      mask = buf(U.STORAGE | U.COPY_DST),
      normals = device.createBuffer({size:grid.normals.byteLength,usage:U.STORAGE|U.COPY_DST}),
      out = buf(U.COPY_DST | U.MAP_READ);
    device.queue.writeBuffer(mask, 0, grid.mask);
    device.queue.writeBuffer(normals,0,grid.normals);
    const module = device.createShaderModule({ code: shader.replaceAll('WIDTH', w).replaceAll('AREA', w * h) });
    const pipe = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    });
    const groups = [
      [a, b, mask,normals],
      [b, a, mask,normals],
    ].map((list) =>
      device.createBindGroup({
        layout: pipe.getBindGroupLayout(0),
        entries: list.map((buffer, binding) => ({ binding, resource: { buffer } })),
      }),
    );
    for (let i = 0; i < n; ) {
      signal?.throwIfAborted();
      const encoder = device.createCommandEncoder(),
        pass = encoder.beginComputePass();
      pass.setPipeline(pipe);
      for (let j = 0; j < 16 && i < n; j++, i++) {
        pass.setBindGroup(0, groups[i % 2]);
        pass.dispatchWorkgroups(Math.ceil(grid.N / 64));
      }
      pass.end();
      if (i === n) encoder.copyBufferToBuffer(i % 2 ? b : a, 0, out, 0, size);
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
      progress(i / n, 'WebGPU');
    }
    await out.mapAsync(GPUMapMode.READ);
    return new Float32Array(out.getMappedRange().slice(0));
  } finally {
    device.destroy();
  }
}
const cache = new Map();
export async function simulate(s, res, progress = () => {}, signal, cpuOnly = false) {
  signal?.throwIfAborted();
  checkResolution(res);
  s = volumeProfile(s);
  // Local catalogue entries can be replaced without changing the profile IDs.
  const parts=['case','gpu','cpu','cooler','board','psu','ram'].map(k=>db[k]?.[s[k]]);
  const motors=[...new Set(Object.values(s.fans).map(f=>f.model))].map(id=>db.fan[id]);
  const key = JSON.stringify(['ac8.1',s,parts,motors,res,cpuOnly]);
  if (cache.has(key)) {
    progress(1, 'Önbellek');
    return cache.get(key);
  }
  const grid = buildGrid(s, res),
    n = res * 5;
  let data,
    backend = 'WebGPU';
  if (!cpuOnly && globalThis.navigator?.gpu)
    try {
      data = await gpuRun(grid, n, progress, signal);
    } catch (e) {
      signal?.throwIfAborted();
      console.warn('CPU çözümüne geçiliyor:', e.message);
    }
  if (!data) {
    backend = 'CPU';
    data = new Float32Array(grid.N * 8);
    let other = data.slice(),
      last = performance.now();
    for (let i = 1; i <= n; i++) {
      signal?.throwIfAborted();
      cpuStep(grid, data, other);
      [data, other] = [other, data];
      if (performance.now() - last > 28 || i === n) {
        progress(i / n, backend);
        await new Promise((resolve) => setTimeout(resolve, 0));
        last = performance.now();
      }
    }
  }
  signal?.throwIfAborted();
  if (!data.every(Number.isFinite)) throw Error('Hesap kararsız kaldı. Daha kaba ağ seçin.');
  const result = { ...grid, data, backend, iterations:n };
  if (cache.size >= 6) cache.delete(cache.keys().next().value);
  cache.set(key, result);
  return result;
}
// Kernel ridge regression over the whole volume. The 5x5 system is shared by
// all output cells, so learning and inference don't require a server or a model download.
export function predict(bank, speed) {
  const kernel = (a, b) => Math.exp(-((a - b) ** 2) / 1250);
  const X = [20, 40, 60, 80, 100],
    A = X.map((x, i) => [...X.map((y, j) => kernel(x, y) + (i === j ? 0.001 : 0)), kernel(x, speed)]);
  for (let i = 0; i < 5; i++) {
    const v = A[i][i];
    A[i] = A[i].map((x) => x / v);
    for (let j = 0; j < 5; j++)
      if (j !== i) {
        const m = A[j][i];
        A[j] = A[j].map((v, k) => v - m * A[i][k]);
      }
  }
  const data = new Float32Array(bank[0].data.length);
  for (let j = 0; j < 5; j++) for (let i = 0; i < data.length; i++) data[i] += bank[j].data[i] * A[j][5];
  for (let i = 3; i < data.length; i += 8) data[i] = Math.max(0, data[i]);
  return { ...bank[0], data, backend: 'Çekirdek regresyonu' };
}
// Relative L1 error over free cells; velocity is compared as a vector.
export function fieldErrors(prediction, reference) {
  const err = [0, 0, 0],
    magnitude = [0, 0, 0];
  for (let i = 0; i < reference.N; i++) {
    if (reference.tags[i]) continue;
    const a = prediction.data,
      b = reference.data,
      k = i * 8;
    err[0] += Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]);
    magnitude[0] += Math.hypot(b[k], b[k + 1], b[k + 2]);
    for (let j = 1; j <= 2; j++) {
      err[j] += Math.abs(a[k + j + 2] - b[k + j + 2]);
      magnitude[j] += Math.abs(b[k + j + 2]);
    }
  }
  return err.map((x, i) => (magnitude[i] ? x / magnitude[i] : null));
}
// Training points can run below the editable profile minimum of 400 RPM.
// Only restore exact, internally generated low speeds after profile validation.
const trainingSpeeds = new WeakMap();
function volumeProfile(s) {
  const speeds = trainingSpeeds.get(s);
  if (!speeds) return flowProfile(s);
  const input = structuredClone(s);
  const restore = [];
  for (const [key, rpm] of speeds) {
    if (input.fans[key]?.rpm !== rpm) continue;
    input.fans[key].rpm = 400;
    restore.push([key, rpm]);
  }
  const checked = flowProfile(input);
  for (const [key, rpm] of restore) checked.fans[key].rpm = rpm;
  return checked;
}
export function scaled(s, pct) {
  const x = copy(s);
  const low = [];
  for (const [key, f] of Object.entries(x.fans)) {
    delete f.control;
    f.pwm = false;
    f.rpm = Math.round((db.fan[f.model].max_rpm * pct) / 100);
    if (pct >= 20 && f.rpm < 400) low.push([key, f.rpm]);
  }
  if (low.length) trainingSpeeds.set(x, low);
  return x;
}

// Traverse voxel boundaries, including points between successive integration steps.
export function blocked(g,a,b){
  if(!a.every(Number.isFinite)||!b.every(Number.isFinite))throw Error('Sonlu olmayan iz koordinatı.');
  const d=b.map((v,i)=>v-a[i]),pos=a.map(Math.floor);
  const t=d.map((v,i)=>v?(pos[i]+(v>0?1:0)-a[i])/v:Infinity);
  for(;;){
    if(pos.some((x,i)=>x<0||x>=g.dims[i]))return 5;
    const tag=g.tags[g.at(pos)];
    if(tag&&tag<6)return tag;
    const next=Math.min(...t);
    if(next>1)return 0;
    for(let k=0;k<3;k++)if(t[k]<=next+1e-10){pos[k]+=Math.sign(d[k]);t[k]+=1/Math.abs(d[k]);}
  }
}
export function velocity(g,p){
  const base=p.map(x=>Math.floor(x-.5)),t=p.map((x,k)=>x-.5-base[k]);
  const u=[0,0,0];let total=0;
  for(let m=0;m<8;m++){
    let i=0,w=1;
    for(let k=0;k<3;k++){
      const bit=m>>k&1,j=base[k]+bit;
      if(j<0||j>=g.dims[k]){w=0;break}
      i+=g.stride[k]*j;w*=bit?t[k]:1-t[k];
    }
    if(!w||g.tags[i]>0&&g.tags[i]<6)continue;
    total+=w;for(let k=0;k<3;k++)u[k]+=w*g.data[8*i+k];
  }
  if(!u.every(Number.isFinite))throw Error('Kararsız hız alanı.');
  return total?u.map(x=>x/total):u;
}
export function trace(grid, start, settle = 0, n = 180) {
  const { at, dims, data, tags } = grid,
    path = [];
  let p = start.slice(),
    tag = 0;
  for (let j = 0; j < n; j++) {
    if (p.some((x, k) => x < 0 || x >= dims[k])) {
      tag = 5;
      break;
    }
    const i = at(p);
    tag = tags[i];
    if (tag > 0 && tag < 6) break;
    path.push(p);
    const u=velocity(grid,p),mid=p.map((v,k)=>v+u[k]-(k===1?settle/2:0));
    const hit=blocked(grid,p,mid);if(hit){tag=hit;break}
    const v=velocity(grid,mid),next=p.map((x,k)=>x+2*v[k]-(k===1?settle:0));
    if(next.every((x,k)=>Math.abs(x-p[k])<1e-8))break;
    const stop=blocked(grid,p,next);
    if(stop){tag=stop;break}
    p=next;
  }
  return { tag, path };
}
export function inletCells(g,j){
  const a=g.fans[j],abs=a.normal.map(Math.abs),axis=abs.indexOf(Math.max(...abs)),sign=Math.sign(a.normal[axis]);
  const cells=[];
  for(let i=0;i<g.N;i++){
    if(g.tags[i]!==6+j||g.mask[i*8+4]!==3)continue;
    const p=g.stride.map((s,k)=>Math.floor(i/s)%g.dims[k]+.5);
    if(p[axis]+sign>=0&&p[axis]+sign<g.dims[axis]&&g.tags[i+sign*g.stride[axis]]===6+j)continue;
    if(a.pairCenter&&a.normal.reduce((t,v,k)=>t+v*(p[k]*g.cell[k]-a.radCenter[k]),0)<=0)continue;
    cells.push(p);
  }
  return cells;
}
export function sampleInlets(g,s,{seed=77,count=95,steps=320,source='',settle=0,audit=false}={}){
  const result=solve(s),groups=[],paths=[],keys=[];
  const rejected={noInlet:0,outside:0,solid:0,vent:0,stalled:0};
  let total=0,starts=0,long=0,crossings=0;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  g.fans.forEach((a,j)=>{
    const fan=result.fans[a.key];
    if(!fan?.external||fan.dir!==1||!fan.q||source&&source!==a.key)return;
    const cells=inletCells(g,j);
    if(cells.length)groups.push({j,key:a.key,cells,end:total+=fan.q});
  });
  let from=0;
  for(const {j,key,cells,end} of groups){
    const a=g.fans[j],{tip,hub}=result.fans[key].rotor;
    const onDisk=p=>{
      const d=p.map((x,k)=>x*g.cell[k]-a.fanCenter[k]);
      const axial=d.reduce((sum,x,k)=>sum+x*a.normal[k],0);
      const radius=Math.hypot(...d.map((x,k)=>x-axial*a.normal[k]));
      return radius>=hub&&radius<=tip&&g.tags[g.at(p)]===6+j;
    };
    const until=Math.round(count*end/total);
    for(let k=from;k<until;k++){
      const center=cells[Math.floor((k-from+.5)*cells.length/(until-from))];
      const jitter=center.map(v=>v+.68*(rand()-.5));
      const p=onDisk(jitter)?jitter:center;
      if(!onDisk(p)){rejected.outside++;continue;}
      starts++;
      const {path,tag}=trace(g,p,settle,steps);
      if(path.length<3){rejected[tag===5?'vent':tag>0&&tag<5?'solid':'stalled']++;continue;}
      if(path.some(pt=>Math.hypot(...pt.map((v,i)=>(v-p[i])*g.cell[i]))>=30))long++;
      if(audit)for(let i=1;i<path.length;i++)if(blocked(g,path[i-1],path[i]))crossings++;
      paths.push(path);keys.push(key);
    }
    from=until;
  }
  rejected.noInlet=count-from;
  return {attempted:count,starts,valid:paths.length,long,crossings,paths,keys,rejected};
}
// Speed in lattice units on the same XY cell centres. A masked cell in either
// run is missing data, not a speed of zero. Never resample across enclosures.
export function compareSlice(a,b,z){
  if(!Number.isInteger(z)||z<0||z>=a.dims[2]||a.iterations!==b.iterations||
     a.dims.some((v,k)=>v!==b.dims[k]||a.mm[k]!==b.mm[k]))
    throw new RangeError('A/B için aynı ızgara, kesit ve çözüm adımı gerekli.');
  const speed=(g,i)=>Math.hypot(g.data[i],g.data[i+1],g.data[i+2]);
  const cells=[];
  let max=0,span=0;
  for(let j=0;j<a.stride[2];j++){
    const i=j+z*a.stride[2];
    if(a.tags[i]||b.tags[i]){cells.push(null);continue;}
    const A=speed(a,i*8),B=speed(b,i*8),delta=B-A;
    max=Math.max(max,A,B);span=Math.max(span,Math.abs(delta));
    cells.push({A,B,delta});
  }
  return {cells,max,span};
}
export function dustTest(grid, s) {
  const r = solve(s),
    d = s.design,
    mass = [0, 0, 0, 0, 0, 0, 0, 0];
  let total = 0,
    seed = 17;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  grid.fans.forEach((a, j) => {
    const f = r.fans[a.key];
    if (f.dir !== 1 || !f.external || a.key === 'aux') return;
    const entries=inletCells(grid,j);
    if (!entries.length) return;
    const mg = (f.q * 0.00047194745 * d.days * 86400 * d.density) / 1000;
    total += mg;
    const capture=filterRate(d,a.panel);
    mass[6] += mg*capture;
    for (let i = 0; i < 600; i++) {
      const start = entries[Math.floor(rand() * entries.length)];
      const { tag, path } = trace(grid, start, Math.min(0.19, 0.01 * (d.microns / 20) ** 2), 460);
      const passesRad = f.rad || path.some((p) => r.fans[grid.fans[grid.tags[grid.at(p)] - 6]?.key]?.rad);
      const incoming = (mg * (1 - capture)) / 600,
        captured = passesRad ? incoming * Math.min(0.6, (0.15 * d.microns) / 20) : 0;
      mass[7] += captured;
      mass[tag < 6 ? tag : 0] += incoming - captured;
    }
  });
  if(!mass.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(mass.reduce((a,b)=>a+b,0)-total)>1e-9*Math.max(total,1))
    throw Error('Toz kütlesi korunmadı. Sonuç kaydedilemez.');
  return { total, mass };
}
