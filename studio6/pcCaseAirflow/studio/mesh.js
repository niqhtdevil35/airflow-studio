import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Box3, Vector3, Matrix4, Quaternion, BufferGeometry, Float32BufferAttribute } from 'three';

// Read only triangle positions in the embedded BIN chunk. Never load referenced
// textures, scripts, extensions or external buffers from a user model.
function glb(buffer) {
  const view = new DataView(buffer),
    uint = (i) => view.getUint32(i, true);
  if (uint(0) !== 0x46546c67 || uint(4) !== 2 || uint(16) !== 0x4e4f534a) throw Error('GLB 2.0 gerekli.');
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, uint(12)))),
    offset = 28 + uint(12);
  if (uint(offset - 4) !== 0x004e4942 || json.buffers[0].uri) throw Error('Tek gömülü BIN bölümü gerekli.');
  const points = [],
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
      (n === 3 ? a.type !== 'VEC3' || t !== 5126 : a.type !== 'SCALAR' || t === 5126)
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
    if (node.mesh != null)
      for (const part of json.meshes[node.mesh].primitives) {
        if ((part.mode ?? 4) !== 4) continue;
        const pos = accessor(part.attributes.POSITION, 3),
          index = part.indices == null ? null : accessor(part.indices, 1),
          count = index?.count ?? pos.count;
        if (!Number.isInteger(count) || count % 3 || points.length + count > 90000)
          throw Error('En fazla 30.000 üçgen destekleniyor.');
        for (let i = 0; i < count; i++) {
          const k = index ? index.get(i) : i;
          points.push(
            new Vector3(pos.get(k), pos.get(k, 1), pos.get(k, 2)).applyMatrix4(m).multiplyScalar(1000),
          );
        }
      }
    for (const child of node.children ?? []) visit(child, m);
  }
  for (const id of json.scenes[json.scene ?? 0].nodes) visit(id, new Matrix4());
  return points;
}
export function importMesh(buffer, isGLB) {
  if (buffer.byteLength > 8 * 1024 * 1024) throw Error('En fazla 8 MB model seçin.');
  let points;
  if (isGLB) points = glb(buffer);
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
  return { data: btoa(text), size: size.toArray().map(Math.round) };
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
