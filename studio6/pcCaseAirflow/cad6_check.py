"""Decode shipped CAD buffers independently and check every part against its source bounds."""
from pathlib import Path
import base64
import hashlib
import json
import sys

import numpy as np

BASE = Path(__file__).resolve().parent
DB = BASE/'studio'/'Database'
ARCHIVE = BASE/'validation'


def check(folder=None):
    models = json.loads((DB/'cases6.json').read_bytes())
    models['o11d'] = json.loads((DB/'o11.json').read_bytes())
    info = json.loads((ARCHIVE/'cad6.json').read_bytes())
    if info.keys()!=models.keys() or set(info)!={p.stem for p in (ARCHIVE/'assemblies6').glob('*.json')}:
        raise ValueError('Assembly lists do not match')
    rows = []
    for key,record in sorted(info.items()):
        model = models[key]
        if record['sha256']!=model['sha256'] or record['solids']!=model.get('solids',257):
            raise ValueError(f'{key}: wrong revision')
        if folder:
            file = folder/('lian.step' if key=='o11d' else key+'.step')
            if hashlib.sha256(file.read_bytes()).hexdigest()!=record['sha256']:
                raise ValueError(f'{key}: STEP checksum')
        parts=record['parts']
        ids=[p['body'] for p in parts]
        if ids!=sorted(set(ids)) or min(ids)<0 or max(ids)>=record['solids'] or {p['group'] for p in parts}!=model['groups'].keys():
            raise ValueError(f'{key}: body assignment')
        before = after = inward = 0.
        count = removed = 0
        for name,(a,b) in model['groups'].items():
            v = np.frombuffer(base64.b64decode(a,validate=True),'<i2').reshape(-1,3).astype(np.int64)
            f = np.frombuffer(base64.b64decode(b,validate=True),'<u2').reshape(-1,3)
            i=j=0
            for p in (p for p in parts if p['group']==name):
                stop=i+p['vertices']; end=j+p['faces']
                faces=f[j:end]
                if faces.min()<i or faces.max()>=stop or len(np.unique(faces))!=stop-i:
                    raise ValueError(f"{key}: invalid indices in {p['body']}")
                x,y,z=v[faces].transpose(1,0,2)
                if not np.all(np.any(np.cross(y-x,z-x)!=0,axis=1)):
                    raise ValueError(f"{key}: zero area in {p['body']}")
                lo,hi=np.array(p['source_mm']); old_lo,old_hi=np.array(p['previous_mm'])
                q=v[i:stop]/50
                low=q.min(0); high=q.max(0)
                before=max(before,(lo-old_lo).max(),(old_hi-hi).max())
                after=max(after,(lo-low).max(),(high-hi).max())
                inward=max(inward,(low-lo).max(),(hi-high).max())
                removed+=p['removed_faces']; count+=len(faces)
                i,j=stop,end
            if i!=len(v) or j!=len(f):
                raise ValueError(f'{key}: incomplete group {name}')
        if after>.0100001 or inward>.4900001:
            raise ValueError(f'{key}: bounds changed by +{after} / -{inward} mm')
        cfg=json.loads((ARCHIVE/'assemblies6'/(key+'.json')).read_bytes())
        rows.append((cfg['name'],len(parts),count,removed,before,after,inward))
    return rows


def report(rows):
    lines = ['# Kasa geometrisi · STEP dönüşüm denetimi', '',
        'Her satır, [kaynak STEP montajından](../studio/Database/README.md) sahneye alınan katıları kapsar. '
        'Her katının sadeleştirme öncesi üçgenlerinin X/Y/Z alt ve üst sınırları ayrı kaydedildi. '
        'Sadeleştirilmiş köşeler kendi katılarının sınırlarına getirildi ve 0,02 mm adımla kodlandı. '
        'Bir sınır 0,49 mm’den fazla içe çekildiyse özgün veriden daha fazla üçgen korunarak işlem tekrarlandı. '
        'Sıfır alanlı üçgenler çıkarıldı. Dışa taşma ve içe çekilme, tek bir sınır düzlemindeki en büyük değişimdir.', '',
        '**Bu denetim fiziksel ölçüm değildir.** 0,01 mm eşiği yalnızca yuvarlamadan kaynaklanabilen dışa taşmaya uygulanır. '
        'Denetim yalnızca her katının altı sınır düzlemini kapsar. Delik kaybı, yüzey şekli ve montaj toleransı bu yolla belirlenemez. '
        'Üretici montajındaki dış parçalar nominal kasa ölçülerini aşabilir. Kutu CFD girdisi nominal ölçüleri kullanır.', '',
        '| Kasa | Katı | Üçgen | Elenen üçgen | Önce dışa (mm) | Sonra dışa (mm) | Sonra içe (mm) |',
        '|---|---:|---:|---:|---:|---:|---:|']
    for name,n,f,d,b,a,i in rows:
        lines.append(f'| {name} | {n} | {f} | {d} | {b:.4f} | {a:.4f} | {i:.4f} |')
    lines.extend(['','[Katı bazında kayıtlar](cad6.json) · [Denetim kodu](../cad6_check.py) · [Dönüşüm](../studio/step_audit.py)', '',
        '`pcCaseAirflow` içinde `python cad6_check.py` paketlenmiş yüzeyleri ve indeksleri denetler. '
        '`python cad6_check.py KLASÖR` açılmış STEP dosyalarının SHA-256 değerlerini de karşılaştırır. '
        'Tüm yüzeyleri yeniden üretmek için `python studio/step_audit.py KLASÖR` çalıştırılır.'])
    return '\n'.join(lines)+'\n'


if __name__=='__main__':
    rows = check(Path(sys.argv[1]) if len(sys.argv)>1 else None)
    text = report(rows)
    (ARCHIVE/'CAD6.md').write_text(text,encoding='utf8')
    print(text)
