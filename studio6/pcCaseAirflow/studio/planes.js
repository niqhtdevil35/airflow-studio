// EnSight Gold binary, single static part, nodal values, as written by make_case.py.
const decoder = new TextDecoder();
const tag = (data, offset) =>
  decoder
    .decode(new Uint8Array(data, offset, 80))
    .split('\0')[0]
    .trim();
function check(ok) {
  if (!ok) throw Error('OpenFOAM EnSight kesiti eksik veya biçimi desteklenmiyor.');
}
export function geometry(data, side) {
  const view = new DataView(data),
    n = view.getInt32(644, true);
  check(tag(data, 0) === 'C Binary' && tag(data, 564) === 'coordinates' && n > 2 && n <= 500000);
  const coords = new Float32Array(data, 648, n * 3);
  check(coords.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
  const w = 880,
    h = side ? 920 : 420;
  const xy = Array.from({ length: n }, (_, i) => [
    w - 2000 * coords[i],
    h - 2000 * coords[(side ? 1 : 2) * n + i],
  ]);
  let pos = 648 + 12 * n;
  const next = () => {
    const v = view.getInt32(pos, true);
    pos += 4;
    return v;
  };
  const cells = [];
  while (pos < data.byteLength) {
    const type = tag(data, pos);
    pos += 80;
    const count = next();
    check(count > 0 && count < 1e6 && ['tria3', 'quad4', 'nsided'].includes(type));
    const sizes = type === 'nsided' ? Array.from({ length: count }, next) : null;
    for (let i = 0; i < count; i++) {
      const length = sizes ? sizes[i] : type === 'tria3' ? 3 : 4;
      check(length >= 3 && length < 256);
      const ids = Array.from({ length }, () => next() - 1);
      check(ids.every((j) => j >= 0 && j < n));
      cells.push(ids);
    }
  }
  check(cells.length);
  return { xy, cells, n, w, h };
}
export function values(data, key, n) {
  check(tag(data, 164) === 'coordinates' && data.byteLength === 244 + 4 * n * (key === 'U' ? 3 : 1));
  const a = new Float32Array(data, 244);
  check(a.every(Number.isFinite));
  return Float64Array.from(a.subarray(0, n), (v, i) =>
    key === 'U' ? Math.hypot(v, a[n + i], a[2 * n + i]) : key === 'T' ? v - 273.15 : v * 1.196,
  );
}
const palette = ['#142663', '#137ed2', '#27dbcf', '#f8db64', '#ff713d', '#ea2541'];
function paint(canvas, mesh, v) {
  const { w, h, cells, xy } = mesh;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.lineWidth = 1;
  let lo = Infinity,
    hi = -Infinity;
  for (const x of v) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  const rgb = palette.map((p) =>
    p
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16)),
  );
  for (const cell of cells) {
    const mean = cell.reduce((sum, i) => sum + v[i], 0) / cell.length;
    const t = Math.max(0, Math.min(4.99999, (5 * (mean - lo)) / (hi - lo || 1))),
      i = Math.floor(t);
    ctx.fillStyle =
      ctx.strokeStyle = `rgb(${rgb[i].map((c, j) => Math.round(c + (rgb[i + 1][j] - c) * (t - i))).join(',')})`;
    ctx.beginPath();
    for (const j of cell) ctx.lineTo(...xy[j]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  return [lo, hi];
}
export function planeExplorer(modal, back) {
  modal(
    'OpenFOAM · Kesit görüntüleyici',
    `<div class="choices"><select id="plane" aria-label="Kesit"><option value="cardMid">Yan · z = 82 mm</option><option value="belowCard">Alt · y = 145 mm</option></select><select id="quantity" aria-label="Alan"><option value="U">Hava hızı (m/s)</option><option value="T">Sıcaklık (°C)</option><option value="p">Basınç (Pa)</option></select></div>
    <p id="origin"></p><canvas id="slice" style="max-height:44dvh;max-width:100%;margin:auto;background:#080e15" aria-label="Çözüm kesiti"></canvas>
    <div class="row"><span id="low"></span><div style="height:9px;flex:1;border-radius:5px;background:linear-gradient(90deg,${palette.join(',')})"></div><span id="high"></span></div>
    <label class="slider"><span>Zaman<b id="time"></b></span><input type="range" min="0" id="step" aria-label="Kayıt adımı"></label>
    <p id="planeError" class="err" role="alert"></p><p>Hücre renkleri köşe ortalamasıdır. Ölçek seçili kareye göre değişir. Basınç için ρ = 1,196 kg/m³ kullanılır. Kendi çözümünüz için <b>postProcessing/planes</b> klasörünü seçin. Veriler cihazınızda kalır.</p>
    <div class="choices"><button id="return" class="sub">Raporlara dön</button><button class="sub" id="choose">Kesit klasörü aç</button></div><input hidden type="file" id="fieldFiles" webkitdirectory multiple>`,
    true,
  );
  const $ = (id) => document.getElementById(id);
  let source = new Map(
      Object.entries(EXAMPLE_PLANES).map(([k, b]) => [
        k,
        new Blob([Uint8Array.from(atob(b), (x) => x.charCodeAt(0))]),
      ]),
    ),
    example = true,
    steps = [],
    seq = 0;
  async function update(reset = false) {
    const token = ++seq,
      side = $('plane').value,
      key = $('quantity').value,
      root = side + '/data/';
    $('slice').hidden = true;
    $('planeError').textContent = '';
    $('low').textContent = $('high').textContent = $('time').textContent = '';
    $('origin').textContent = example
      ? 'custom_personal · Yarım kalan çalışma, ilk 0,04 s. Kararlı sıcaklığı göstermez.'
      : 'Yerel EnSight kaydı · Tek anlık kesit';
    try {
      if (reset) {
        steps = [...source.keys()]
          .filter((k) => k.startsWith(root) && k.endsWith('/time'))
          .sort()
          .map((k) => k.slice(0, -4));
        $('step').max = Math.max(0, steps.length - 1);
        $('step').value = $('step').max;
        $('step').disabled = steps.length < 2;
      }
      const base = steps[+$('step').value];
      check(base && source.has(base + key) && source.has(root + '00000000/geometry'));
      const [geo, field, time] = await Promise.all([
        source.get(root + '00000000/geometry').arrayBuffer(),
        source.get(base + key).arrayBuffer(),
        source.get(base + 'time').text(),
      ]);
      if (token !== seq) return;
      const mesh = geometry(geo, side === 'cardMid'),
        v = values(field, key, mesh.n);
      const [lo, hi] = paint($('slice'), mesh, v),
        unit = { T: '°C', U: 'm/s', p: 'Pa' }[key];
      const t = Number(time.trim().split(/\s+/).at(-1));
      check(Number.isFinite(t));
      $('time').textContent = t.toLocaleString('tr-TR') + ' s';
      $('step').style.setProperty('--v', `${(100 * $('step').value) / Math.max(1, steps.length - 1)}%`);
      $('low').textContent = lo.toFixed(2) + ' ' + unit;
      $('high').textContent = hi.toFixed(2) + ' ' + unit;
      $('slice').hidden = false;
      $('low').nextElementSibling.style.background =
        lo === hi ? palette[0] : `linear-gradient(90deg,${palette.join(',')})`;
    } catch (e) {
      if (token === seq && $('planeError')) $('planeError').textContent = e.message;
    }
  }
  $('step').oninput = () => update();
  $('quantity').onchange = () => update();
  $('plane').onchange = () => update(true);
  $('choose').onclick = () => $('fieldFiles').click();
  $('return').onclick = back;
  $('fieldFiles').onchange = (e) => {
    const files = new Map();
    for (const file of e.target.files) {
      const m = file.webkitRelativePath.match(
        /(?:^|\/)((?:belowCard|cardMid)\/data\/\d{8}\/(?:time|geometry|T|p|U))$/,
      );
      if (m) files.set(m[1], file);
    }
    if (!files.size) {
      $('planeError').textContent = 'planes, cardMid veya belowCard klasörü seçin.';
      return;
    }
    source = files;
    example = false;
    $('plane').value = source.has('cardMid/data/00000000/geometry') ? 'cardMid' : 'belowCard';
    update(true);
  };
  update(true);
}
