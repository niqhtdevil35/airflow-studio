"""Refresh the redistributable, offline hardware snapshot. No network during normal builds."""
import concurrent.futures
import hashlib
import json
import re
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent / 'Database'
BASE = 'https://raw.githubusercontent.com/docyx/pc-part-dataset/main/'
FILES = dict(case='case', gpu='video-card', cooler='cpu-cooler', fan='case-fan',
             board='motherboard', psu='power-supply', ram='memory')
URLS = {k: BASE + 'data/json/' + name + '.json' for k, name in FILES.items()}
URLS.update(cards='https://marcosponce.com/apps/gpu-dimensions.json',
            compact='https://marcosponce.com/apps/cases.json', license=BASE+'LICENSE')


def fetch(key):
    with urlopen(URLS[key], timeout=50) as r:
        data = r.read().decode('utf-8-sig')
    return data if key == 'license' else json.loads(data)


def high(value):
    return value[-1] if isinstance(value, list) else value


def convert(k, item):
    n = ' '.join(item['name'].split())
    if not n or any(c in n for c in '<>'): return
    if k == 'case':
        volume = item['external_volume'] or 0
        if 'Tower' in item['type'] and 25 <= volume <= 155:
            return [n, item['type'], volume, item['side_panel']]
    if k == 'gpu':
        length = item['length'] or 0
        if 100 <= length <= 500 and re.search(r'RTX|GTX|Radeon RX|Arc [AB]', item['chipset']):
            return [n, item['chipset'], item['memory'], length]
    if k == 'cooler':
        if item['size'] or high(item['rpm']):
            return [n, item['size'], high(item['rpm']), high(item['noise_level'])]
    if k == 'fan':
        rpm, flow = high(item['rpm']), high(item['airflow'])
        if item['size'] in (120, 140) and 400 <= (rpm or 0) <= 6000 and 1 <= (flow or 0) <= 300:
            return [re.sub(r' \d+-Pack$', '', n), item['size'], rpm, flow, high(item['noise_level']), item['pwm']]
    if k == 'psu' and item['type'] in ('ATX', 'SFX'):
        return [n, item['type'], item['wattage'], item['efficiency']]
    if k == 'board' and item['form_factor'] in ('ATX','Micro ATX','Mini ITX','EATX'):
        return [n, item['form_factor'], item['socket'], item['memory_slots']]
    if k == 'ram' and isinstance(item['speed'], list) and item['speed'][0] in (4, 5) and item['modules'][0] <= 4:
        return [n, *item['speed'], *item['modules']]


def generate():
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        raw = dict(zip(URLS, pool.map(fetch, URLS)))
    if not raw['license'].startswith('MIT License') or any(raw[k]['license'] != 'CC BY 4.0' for k in ('compact','cards')):
        raise ValueError('Review upstream licence changes')
    out = {}
    for k in FILES:
        seen = set()
        rows = []
        for item in raw[k]:
            row = convert(k, item)
            if not row: continue
            key = str(row[:dict(case=1, cooler=2, gpu=3, board=1, psu=3, fan=2, ram=5)[k]]).casefold()
            if key not in seen:
                seen.add(key)
                rows.append(row)
        if len(rows) < 300: raise ValueError(f'Unexpectedly small {k} feed')
        out[k] = rows
    out['cards'] = [[r[f] for f in ('card','gpu','length_mm','thickness_mm','height_mm','tdp_watts',
                                   'power_connector','connector_position','source_quality')] for r in raw['cards']['records']]
    out['compact'] = raw['compact']['cases']
    print({k: len(v) for k,v in out.items()})
    out['versions'] = {k:raw[k]['version'] for k in ('compact','cards')}
    out['sources'] = URLS
    out['versions']['parts'] = hashlib.sha256(json.dumps(out, sort_keys=True).encode()).hexdigest()[:12]
    ROOT.mkdir(exist_ok=True)
    (ROOT/'LICENSE.txt').write_text(raw['license'], encoding='utf8')
    target = ROOT/'hardware.json'
    tmp = target.with_suffix('.tmp')
    tmp.write_text(json.dumps(out, ensure_ascii=False, separators=(',',':'),allow_nan=False), encoding='utf8')
    tmp.replace(target)


if __name__ == '__main__':
    generate()
