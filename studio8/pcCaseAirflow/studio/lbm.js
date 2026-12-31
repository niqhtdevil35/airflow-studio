// Two-dimensional D2Q9 BGK preview. The three RGBA32F attachments store nine
// populations and the local velocity. Open slots are reservoirs at density 1.
import { db } from './engine.js';
import { layout } from './design.js';
import { sidePanel, closed } from './hardware.js';
import { flowProfile } from './case-input.js';

export function lattice(s, r) {
  s = flowProfile(s);
  const { depth, height } = db.case[s.case],
    w = Math.round(depth / 4),
    h = Math.round(height / 4);
  const geo = layout(s),
    grid = new Float32Array(w * h * 4),
    floor = Math.round(geo.floor / 4),
    gy = geo.gpu.p[1] / 4;
  function rect(x0, y0, x1, y1, type, u = 0, v = 0) {
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(h, Math.round(y1)); y++)
      for (let x = Math.max(0, Math.round(x0)); x < Math.min(w, Math.round(x1)); x++) {
        grid.set([type, u, v, 0], 4 * (x + y * w));
      }
  }
  // 1: solid, 2: passive opening, 3: fan. Positive x points to the front.
  rect(0, 0, geo.psu.size[0] / 4, floor, 1);
  rect(0, floor, 1, h, 1);
  rect(w - 1, floor, w, h, sidePanel(s) || closed(s) ? 1 : 2);
  rect(0, h - 1, w, h, 2);
  rect(0, floor + 2, 1, gy - 7, 2);
  for (const { p, size } of [geo.gpu, geo.cpu])
    rect(
      (p[0] - size[0] / 2) / 4,
      (p[1] - size[1] / 2) / 4,
      (p[0] + size[0] / 2) / 4,
      (p[1] + size[1] / 2) / 4,
      1,
    );
  for (const { key, p, normal, panel } of geo.fans) {
    const fan = s.fans[key];
    const size = db.fan[fan.model].size;
    const speed = Math.min(0.065, (r.fans[key]?.q ?? 0) * 0.0011 * (120 / size) ** 2) * fan.dir;
    const type = speed ? 3 : 2,
      x = p[0] / 4,
      y = p[1] / 4,
      a = size * 0.108;
    if (panel === 'front') {
      rect(w - 1, y - a, w, y + a, type, -speed, 0);
    } else if (panel === 'rear') {
      rect(0, y - a, 1, y + a, type, speed, 0);
    } else if (panel === 'top') {
      rect(x - a, h - 1, x + a, h, type, 0, -speed);
    } else if (panel === 'aux' && speed) {
      rect(x, y - a, x + 1, y + a, 3, normal[0] * speed, normal[1] * speed);
    } else if (panel === 'bottom' && speed) {
      rect(x - a, floor - 1, x + a, floor, 3, normal[0]*speed, normal[1]*speed);
    }
  }
  return { grid, w, h };
}

const vertex = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const header = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D a,b,c,mask;
uniform ivec2 dims;
`;
const step =
  header +
  `
uniform bool init;
layout(location=0) out vec4 A;
layout(location=1) out vec4 B;
layout(location=2) out vec4 C;
const ivec2 d[9]=ivec2[9](ivec2(0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const int rev[9]=int[9](0,3,4,1,2,7,8,5,6);
float f(ivec2 p,int i){
  if(i<4)return texelFetch(a,p,0)[i];
  if(i<8)return texelFetch(b,p,0)[i-4];
  return texelFetch(c,p,0).x;
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 wall=texelFetch(mask,p,0).xyz;
  float pop[9];float rho=1.;vec2 u=vec2(0.);
  bool fluid=!init&&wall.x==0.;
  if(fluid){
    rho=0.;
    for(int i=0;i<9;i++){
      ivec2 q=p-d[i];
      bool solid=any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,dims));
      if(!solid)solid=texelFetch(mask,q,0).x==1.;
      pop[i]=solid?f(p,rev[i]):f(q,i);
      rho+=pop[i];u+=vec2(d[i])*pop[i];
    }
    u/=max(rho,.001);
  }else if(wall.x==3.)u=wall.yz;
  else if(!init&&wall.x==2.){
    ivec2 inside=clamp(p,ivec2(1),dims-2);
    u=.94*texelFetch(c,inside,0).yz;
  }
  for(int i=0;i<9;i++){
    float w=i==0?4./9.:(i<5?1./9.:1./36.);
    float cu=dot(vec2(d[i]),u);
    float eq=w*rho*(1.+3.*cu+4.5*cu*cu-1.5*dot(u,u));
    pop[i]=fluid?pop[i]+(eq-pop[i])/.82:eq;
  }
  A=vec4(pop[0],pop[1],pop[2],pop[3]);B=vec4(pop[4],pop[5],pop[6],pop[7]);C=vec4(pop[8],u,rho);
}`;
const display =
  header +
  `
uniform vec2 pixels;
out vec4 col;
vec3 thermal(float t){
  vec3 x=mix(vec3(.035,.075,.16),vec3(.02,.44,.75),smoothstep(0.,.18,t));
  x=mix(x,vec3(.04,.86,.8),smoothstep(.15,.5,t));
  x=mix(x,vec3(1.,.86,.38),smoothstep(.45,.78,t));
  return mix(x,vec3(1.,.32,.14),smoothstep(.76,1.,t));
}
void main(){
  vec2 pos=gl_FragCoord.xy/pixels*vec2(dims);
  ivec2 p=ivec2(pos);vec3 wall=texelFetch(mask,p,0).xyz;
  vec2 u=texelFetch(c,p,0).yz;
  vec3 rgb=thermal(length(u)/.065);
  if(wall.x==1.)rgb=vec3(.09,.12,.16);
  if(wall.x==3.)rgb=dot(wall.yz,vec2(dims)*.5-pos)>0.?vec3(.27,.94,1.):vec3(1.,.47,.2);
  vec2 cell=floor(pos/6.)*6.+3.;
  vec2 v=texelFetch(c,clamp(ivec2(cell),ivec2(0),dims-1),0).yz;
  if(wall.x==0.&&length(v)>.001){
    vec2 dir=normalize(v),q=pos-cell;
    float x=dot(q,dir),y=abs(dot(q,vec2(-dir.y,dir.x)));
    float len=clamp(length(v)*55.,.6,2.25);
    if((abs(x)<len&&y<.13)||(x>len-.72&&x<len&&abs(y-(len-x)*.75)<.15))rgb=mix(rgb,vec3(1.),.84);
  }
  col=vec4(rgb,1.);
}`;

export function startFlow(canvas, s, r, progress) {
  const { grid, w, h } = lattice(s, r);
  canvas.width = w * 7;
  canvas.height = h * 7;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension('EXT_color_buffer_float'))
    throw Error('Bu özellik için WebGL 2 ve kayan noktalı renk tamponu desteği gerekir.');
  const lose = gl.getExtension('WEBGL_lose_context');
  const program = (frag) => {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, frag],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.uniform2i(gl.getUniformLocation(p, 'dims'), w, h);
    ['a', 'b', 'c', 'mask'].forEach((k, i) => gl.uniform1i(gl.getUniformLocation(p, k), i));
    return p;
  };
  const sim = program(step),
    draw = program(display);
  gl.uniform2f(gl.getUniformLocation(draw, 'pixels'), canvas.width, canvas.height);
  const init = gl.getUniformLocation(sim, 'init');
  function texture(data = null) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const opt of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, opt, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    return tex;
  }
  const buffers = [0, 1].map(() => {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const attachments = [0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i);
    const textures = attachments.map((k) => {
      const tex = texture();
      gl.framebufferTexture2D(gl.FRAMEBUFFER, k, gl.TEXTURE_2D, tex, 0);
      return tex;
    });
    gl.drawBuffers(attachments);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Akış tamponu oluşturulamadı.');
    return { fb, textures };
  });
  gl.activeTexture(gl.TEXTURE3);
  texture(grid);
  let count = 0,
    raf,
    paused = false;
  const bind = () =>
    buffers[count % 2].textures.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
  function frame() {
    if (!canvas.isConnected || gl.isContextLost()) return;
    gl.useProgram(sim);
    gl.viewport(0, 0, w, h);
    for (let j = 0; j < 10; j++) {
      bind();
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffers[(count + 1) % 2].fb);
      gl.uniform1i(init, count === 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      count++;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bind();
    gl.useProgram(draw);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    progress(count, w, h);
    if (!paused && count < 3000) raf = requestAnimationFrame(frame);
  }
  frame();
  return {
    toggle() {
      paused = !paused;
      cancelAnimationFrame(raf);
      if (!paused) frame();
      return paused;
    },
    reset() {
      cancelAnimationFrame(raf);
      count = 0;
      paused = false;
      frame();
    },
    stop() {
      cancelAnimationFrame(raf);
      lose?.loseContext();
    },
  };
}
