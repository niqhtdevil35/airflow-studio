"""Verify saved OpenFOAM examples and build the offline summary from their raw outputs."""
import csv
import gzip
import hashlib
import json
import math
import re
from pathlib import Path

BASE = Path(__file__).resolve().parent / 'validation' / 'assemblies6'
FIELDS = ['p', 'Ux', 'Uy', 'Uz', 'k', 'omega']


def load_example(path, control=False):
    folder = path.with_suffix('')
    if control:
        folder = BASE.parent/'relax6-36' if path.stem == 'o11d' else folder/'control'
    cfg = json.loads(path.read_bytes())
    result = json.loads((folder/'result.json').read_bytes())
    if json.loads((folder/'input.json').read_bytes()) != cfg:
        raise ValueError(f'{path}: profile changed since the run')
    factors = dict(p=.15, U=.38, k=.35, omega=.35) if control else None
    if result['res'] != 36 or result['steps'] != (4500 if control else 1500) or result.get('relaxation') != factors:
        raise ValueError(f'{path}: unexpected solver settings')
    mesh = (folder/'log.checkMesh').read_text()
    if ('Mesh OK.' not in mesh or 'nonManifoldPoints' in mesh or
            not re.search(r'Number of regions:\s+1\b', mesh)):
        raise ValueError(f'{path}: checkMesh failed')
    for filename, key in [('flux.json.gz', 'flux_sha256'), ('log.simpleFoam.gz', 'log_sha256')]:
        data = gzip.decompress((folder/filename).read_bytes())
        if hashlib.sha256(data).hexdigest() != result[key]:
            raise ValueError(f'{folder/filename}: checksum mismatch')
    log = data.decode()
    with (folder/'residuals.csv').open() as src:
        rows = list(csv.DictReader(src))
    if [int(r['iteration']) for r in rows] != list(range(1, result['steps']+1)):
        raise ValueError(f'{path}: incomplete history')
    for field in FIELDS:
        trace = [float(r[field]) for r in rows]
        raw = re.findall(f'Solving for {field}, Initial residual = ([^,]+)', log)
        if (list(map(float, raw)) != trace or result['residuals'][field] != trace[-1]
                or not all(math.isfinite(v) and v >= 0 for v in trace)):
            raise ValueError(f'{path}: inconsistent {field} history')
    peak, field, iteration = max((float(row[k]), k, int(row['iteration']))
                                 for row in rows[-200:] for k in FIELDS)
    with (folder/'slice.csv').open() as src:
        plane = [[float(v) for v in row] for row in csv.reader(src)]
    x, y, z = result['dims']
    if len(plane) != y or any(len(row) != x for row in plane):
        raise ValueError(f'{path}: incorrect section dimensions')
    return dict(key=path.stem, input=cfg, result=result, peak=peak, field=field, iteration=iteration,
                converged=peak < 1e-5, slice_C=plane, z_fraction=(int(.63*z)+.5)/z)


def summary():
    items = []
    for path in sorted(BASE.glob('*.json')):
        first = load_example(path)
        if not first['converged']:
            first['control'] = load_example(path, True)
        items.append(first)
    return items


def report(items):
    passed = sum(v['converged'] for v in items)
    lines = ['# Örnek sistemler · OpenFOAM 1912', '',
             f'**{len(items)} ağ denetimi geçti. {passed} çözüm artık eşiğini sağladı.** '
             'Her örnekte en uzun kenar 36 hücre, k–ω SST, 1.500 SIMPLE iterasyonu ve sabit debi kullanıldı. '
             'Son 200 adımda altı denklemin en yüksek ilk artığı 10⁻⁵ altında olmalı. '
             'Eşik aşılırsa sıcaklıklar yalnızca son iterasyonun tanısal çıktısıdır.', '',
             'Kutu geometrisi ve sabit akışta ısı hesabı kullanıldı. Tek bir ağda yakınsama, '
             'ağ bağımsızlığını veya fiziksel doğruluğu göstermez. Çıkış değeri debi ağırlıklı hava sıcaklığıdır. '
             'Donanımlar ve yükler farklı olduğu için bu tablo kasa sıralaması amacıyla kullanılamaz.', '',
             '[Profiller ve 4K görüntüler](../../../Airflow_Studio_6_Profiller/README.md) · '
             '[Yöntem](../README.md) · [O11D ağ çalışması](../SONUCLAR.md) · [JSON](../series6.json)', '',
             '| Sistem ve sonuç | Hava hücresi | Yük (W) | Tepe artık | Denklem / adım | Eşik | ΔQ/Q | Çıkış (°C) | Kayıtlar |',
             '|---|---:|---:|---:|---|---|---:|---:|---|']
    for item in items:
        key, r = item['key'], item['result']
        lines.append(f"| [{item['input']['name']}]({key}/result.json) | {r['air']} | {r['heat_W']:.0f} | "
                     f"{item['peak']:.3e} | {item['field']} / {item['iteration']} | "
                     f"{'Geçti' if item['converged'] else 'Geçemedi'} | {r['imbalance']:.2e} | {r['outlet_C']:.3f} | "
                     f"[Ağ]({key}/log.checkMesh) · [Artıklar]({key}/residuals.csv) · [Kesit]({key}/slice.csv) |")
    controls = [v['control'] for v in items if 'control' in v]
    passed_control = sum(v['converged'] for v in controls)
    lines.extend(['', '## Yakınsama kontrolü', '',
                  f'İlk seride eşiği aşan {len(controls)} sistem aynı ağ ve yükle, 4.500 iterasyon ve düşük '
                  f'gevşetme katsayılarıyla incelendi. **{passed_control} kontrol eşiği geçti.** '
                  'O11D için aynı girdiye sahip `relax6-36` arşivi kullanıldı. İterasyon sayısı ve '
                  'katsayılar birlikte değiştiği için fark tek başına bir ayara bağlanamaz. '
                  'Önceki sonuçlar yukarıda korunur. İki serideki farklı donanımlar, kasaların performansını doğrudan karşılaştırmaya elverişli değildir.', '',
                  '| Sistem ve kontrol sonucu | Tepe artık | Denklem / adım | Eşik | ΔQ/Q | Çıkış (°C) | Kayıtlar |',
                  '|---|---:|---|---|---:|---:|---|'])
    for item in controls:
        key, r = item['key'], item['result']
        path = '../relax6-36' if key == 'o11d' else f'{key}/control'
        lines.append(f"| [{item['input']['name']}]({path}/result.json) | "
                     f"{item['peak']:.3e} | {item['field']} / {item['iteration']} | "
                     f"{'Geçti' if item['converged'] else 'Geçemedi'} | {r['imbalance']:.2e} | {r['outlet_C']:.3f} | "
                     f"[Ağ]({path}/log.checkMesh) · [Artıklar]({path}/residuals.csv) · [Kesit]({path}/slice.csv) |")
    return '\n'.join(lines)+'\n'


if __name__ == '__main__':
    items = summary()
    (BASE.parent/'series6.json').write_text(json.dumps(items, allow_nan=False, separators=(',', ':')), encoding='utf8')
    (BASE/'README.md').write_text(report(items), encoding='utf8')
    print(report(items))
