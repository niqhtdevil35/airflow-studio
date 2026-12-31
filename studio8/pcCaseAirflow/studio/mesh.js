import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Box3, BoxGeometry, Vector3, Matrix3, Matrix4, Quaternion, BufferGeometry, Float32BufferAttribute } from 'three';

const encode=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function checkSkin(data,skin){
  if(skin===undefined)return;
  if(!data||!Array.isArray(skin)||skin.length>64||JSON.stringify(skin).length+data.length>720000)throw Error('GLB malzeme ve model boyutu sınırı aşıldı.');
  let count=0,pixels=0;
  for(const {n,normal,uv,pbr,png} of skin){
    if(!Number.isInteger(n)||n<3||n%3||!Array.isArray(pbr)||pbr.length!==6||!pbr.every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw Error('GLB malzeme verisi geçersiz.');
    count+=n;
    for(const [a,m] of [[normal,3],[uv,2]])if(a!==undefined){
      if(typeof a!=='string'||decode(a).length!==n*m*4||!new Float32Array(decode(a).buffer).every(Number.isFinite))throw Error('GLB normal veya UV geçersiz.');
    }
    if(png!==undefined){
      if(!uv||typeof png!=='string'||!png.startsWith('iVBORw0KGgo'))throw Error('Gömülü PNG ve TEXCOORD_0 gerekli.');
      const v=new DataView(decode(png).buffer),w=v.getUint32(16),h=v.getUint32(20);pixels+=w*h;
      if(!w||!h||Math.max(w,h)>2048||pixels>4194304)throw Error('GLB doku sınırı 2048 × 2048.');
    }
  }
  if(count*8!==data.length)throw Error('GLB yüzey sayısı uyuşmuyor.');
}
// Static triangle primitives; only embedded PNGs. Never resolve any URI.
function glb(buffer) {
  const view = new DataView(buffer),
    uint = (i) => view.getUint32(i, true);
  if (uint(0) !== 0x46546c67 || uint(4) !== 2 || uint(16) !== 0x4e4f534a) throw Error('GLB 2.0 gerekli.');
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, uint(12)))),
    offset = 28 + uint(12);
  if (uint(offset - 4) !== 0x004e4942 || json.buffers[0].uri) throw Error('Tek gömülü BIN bölümü gerekli.');
  if(json.buffers.length!==1||json.images?.some(a=>a.uri)||json.extensionsRequired?.length||json.skins?.length||json.animations?.length)throw Error('Harici kaynak, zorunlu uzantı veya hareketli GLB desteklenmiyor.');
  const points = [],skin=[],
    seen = new Set();
  function accessor(id, n) {
    const a = json.accessors[id],
      b = json.bufferViews[a.bufferView],
      t = a.componentType;
    const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[t];
    if (
      b.buffer !== 0 ||
      !bytes ||
      a.sparse ||
      (n > 1 ? a.type !== 'VEC'+n || t !== 5126 : a.type !== 'SCALAR' || t === 5126)
    )
      throw Error('Sıkıştırılmamış üçgen koordinatları gerekli.');
    return {
      count: a.count,
      get(i, j = 0) {
        if (i < 0 || i >= a.count) throw Error('Geçersiz üçgen indeksi.');
        const k =
          offset + (b.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * (b.byteStride ?? bytes * n) + j * bytes;
        return t === 5126
          ? view.getFloat32(k, true)
          : t === 5125
            ? uint(k)
            : t === 5123
              ? view.getUint16(k, true)
              : view.getUint8(k);
      },
    };
  }
  function visit(id, parent) {
    if (seen.has(id) || seen.size > 1024) throw Error('Geçersiz GLB sahnesi.');
    seen.add(id);
    const node = json.nodes[id],
      m = new Matrix4();
    if (node.matrix) m.fromArray(node.matrix);
    else
      m.compose(
        new Vector3(...(node.translation ?? [0, 0, 0])),
        new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
        new Vector3(...(node.scale ?? [1, 1, 1])),
      );
    m.premultiply(parent);
    const vertexOrder = m.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    if (node.mesh != null)
      for (const part of json.meshes[node.mesh].primitives) {
        if ((part.mode ?? 4) !== 4||part.targets||skin.length>=64)throw Error('En çok 64 statik üçgen grubu desteklenir.');
        const mat=json.materials?.[part.material]??{},p=mat.pbrMetallicRoughness??{},tex=p.baseColorTexture,
          normal=part.attributes.NORMAL==null?null:accessor(part.attributes.NORMAL,3),uv=part.attributes.TEXCOORD_0==null?null:accessor(part.attributes.TEXCOORD_0,2),
          transform=new Matrix3().getNormalMatrix(m),ns=[],us=[];
        if(mat.normalTexture||mat.occlusionTexture||mat.emissiveTexture||p.metallicRoughnessTexture||tex?.texCoord||mat.alphaMode==='MASK')throw Error('Yalnız temel renk dokusu ve sabit PBR değerleri desteklenir.');
        const pos = accessor(part.attributes.POSITION, 3),
          index = part.indices == null ? null : accessor(part.indices, 1),
          count = index?.count ?? pos.count;
        if (!Number.isInteger(count) || count % 3 || points.length + count > 90000)
          throw Error('En fazla 30.000 üçgen destekleniyor.');
        const surface={n:count,pbr:[...(p.baseColorFactor??[1,1,1,1]),p.metallicFactor??1,p.roughnessFactor??1]};
        if(tex){
          const img=json.images[json.textures[tex.index].source],b=json.bufferViews[img.bufferView];
          if(img.mimeType!=='image/png'||b.buffer!==0||!(b.byteLength>0&&b.byteLength<540000))throw Error('Tek BIN içinde küçük PNG doku gerekli.');
          surface.png=encode(new Uint8Array(buffer,offset+(b.byteOffset??0),b.byteLength));
        }
        for (let i = 0; i < count; i++) {
          // Reverse each reflected triangle before fetching all vertex attributes.
          const vertex = i - i % 3 + vertexOrder[i % 3];
          const k = index ? index.get(vertex) : vertex;
          if(normal)ns.push(...new Vector3(normal.get(k),normal.get(k,1),normal.get(k,2)).applyNormalMatrix(transform).toArray());
          if(uv)us.push(uv.get(k),uv.get(k,1));
          points.push(
            new Vector3(pos.get(k), pos.get(k, 1), pos.get(k, 2)).applyMatrix4(m).multiplyScalar(1000),
          );
        }
        if(normal)surface.normal=encode(new Uint8Array(new Float32Array(ns).buffer));
        if(uv)surface.uv=encode(new Uint8Array(new Float32Array(us).buffer));
        skin.push(surface);
        if(JSON.stringify(skin).length>720000)throw Error('GLB malzeme boyutu sınırı aşıldı.');
      }
    for (const child of node.children ?? []) visit(child, m);
  }
  for (const id of json.scenes[json.scene ?? 0].nodes) visit(id, new Matrix4());
  return {points,skin};
}
export function importMesh(buffer, isGLB) {
  if (buffer.byteLength > 8 * 1024 * 1024) throw Error('En fazla 8 MB model seçin.');
  let points,skin;
  if (isGLB) ({points,skin} = glb(buffer));
  else {
    const n = new DataView(buffer).getUint32(80, true);
    if (
      n * 50 + 84 !== buffer.byteLength &&
      !new TextDecoder().decode(buffer.slice(0, 12)).trimStart().startsWith('solid')
    )
      throw Error('Geçersiz STL.');
    if (n * 50 + 84 === buffer.byteLength && n > 30000) throw Error('En fazla 30.000 üçgen destekleniyor.');
    const mesh = new STLLoader().parse(buffer),
      pos = mesh.attributes.position;
    if (pos.count > 90000) throw Error('En fazla 30.000 üçgen destekleniyor.');
    points = Array.from({ length: pos.count }, (_, i) => new Vector3().fromBufferAttribute(pos, i));
    mesh.dispose();
  }
  const box = new Box3().setFromPoints(points),
    size = box.getSize(new Vector3());
  if (
    !points.length ||
    points.length % 3 ||
    size.toArray().some((x) => !Number.isFinite(x) || x < 1 || x > 1000)
  )
    throw Error('Ölçüler 1–1000 mm arasında olmalı.');
  let text = '';
  for (const v of points)
    for (const x of v.sub(box.min).divide(size).toArray()) {
      const n = Math.round(x * 65535);
      text += String.fromCharCode(n & 255, n >> 8);
    }
  const data=btoa(text);checkSkin(data,skin);
  return { data,skin,size: size.toArray().map(Math.round) };
}
export function surfaceParts(data,size,skin){
  checkSkin(data,skin);let i=0;
  return skin.map(({n,normal,uv,pbr,png})=>{
    const geom=geometryFor(data.slice(i,i+=n*8),size);
    if(normal)geom.setAttribute('normal',new Float32BufferAttribute(new Float32Array(decode(normal).buffer),3));
    if(uv)geom.setAttribute('uv',new Float32BufferAttribute(new Float32Array(decode(uv).buffer),2));
    return {geom,pbr,png};
  });
}
export function geometryFor(data, size) {
  const text = atob(data),
    v = new Float32Array(text.length / 2);
  for (let i = 0; i < v.length; i++)
    v[i] = ((text.charCodeAt(2 * i) + text.charCodeAt(2 * i + 1) * 256) / 65535 - 0.5) * size[i % 3];
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new Float32BufferAttribute(v, 3));
  mesh.computeVertexNormals();
  return mesh;
}

// Imported vertices are normalized in card-local coordinates. Never scale by
// the world bounding box of a tilted card, which would stretch both cross axes.
export function mountedMesh(data,mount){
  const mesh=data?geometryFor(data,mount.size):new BoxGeometry(...mount.size);
  return mesh.rotateX(mount.rotationX).translate(...mount.p);
}
