"""Check manufacturer URL + normalized text hashes. No network unless --download is specified."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path

from gpu_evidence import card

DB = Path(__file__).with_name('Database')


def normalize(source):
    stripped = re.sub(r'<(script|style)\b[^>]*>.*?</\1>', '', source, flags=re.S | re.I)
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', stripped)).split())


def download(url, directory):
    import requests
    page = requests.get(url, timeout=30)
    page.raise_for_status()
    text = normalize(page.content.decode('utf8', 'replace'))
    path = directory / (re.sub('[^a-z0-9]', '', url.lower()) + '.txt')
    path.write_text(page.url + '\n' + text, encoding='utf8')


def additional(row, text):
    name, values = row['name'], {}
    if name.startswith('Antec '):
        section = text.rsplit('Clearance ', 1)[-1].split('Miscellaneous')[0]
        for field, label in [('maxGPU', 'GPU Length'), ('maxCPU', 'CPU (?:Cooler )?Height')]:
            hit = re.search(r'Max '+label+r'\s*≤?\s*(\d+)\s*mm\s*(?:Max |PSU |Miscellaneous|$)', section, re.I)
            if hit:
                values[field] = int(hit[1])
        # A single PSU body limit. Reject cables, cages and alternative positions.
        hit = re.search(r'(?:Max PSU Length|PSU Support)\s*(?:\(Not include cable\))?\s*≤?\s*(\d+)\s*mm\s*(?:\(without cable\))?\s*$', section, re.I)
        if hit:
            values['maxPSU'] = int(hit[1])
        support = re.search(r'Fan Support ((?:Front|Top|Side) .{1,260}?)(?:Included|Radiator Support|Pre-installed)', text, re.I)
        if support:
            if name=='Antec AX90':
                assert 'Front 3 x 120mm / 3 x 140mm' in support[1] and 'Power supply 2 x 120mm Side 2 x 120mm' in support[1]
                values.update(front140=3,shroud120=2)
            if name.startswith('Antec C8') or name in ('Antec AX90','Antec C7 ARGB'):
                radiator=text.rsplit('Radiator Support ',1)[1].split('Clearance')[0]
                for key,panel in [('roof','Top'),('front','Front' if name=='Antec AX90' else 'Side')]:
                    match=re.search(panel+r' ([\d /]+)mm',radiator)
                    assert match, name
                    values[key]=[int(n) for n in match[1].split('/')]
            if name=='Antec C7 ARGB':
                assert 'Power Supply Shroud 3 x 120mm' in support[1]
                assert 'Max GPU Length ≤ 450mm (When overall AIO thickness > 52mm, the length of the graphics card is limited to 280mm.)' in section
                values.update(shroud120=3,maxGPU=450,aioThreshold=52,maxGPUThickAio=280)
            for panel, count in re.findall(r'\b(Front|Top|Bottom|Side) ([1-4]) *[x×] *120(?:mm)?\b', support[1], re.I):
                values[panel.lower()+'120'] = int(count)
            for panel, count in re.findall(r'\b(Top|Bottom|Side) [1-4] *[x×] *120(?: *mm)? */ *([1-4]) *[x×] *140(?:mm)?\b',support[1], re.I):
                values[panel.lower()+'140'] = int(count)
    elif name.startswith('Lian Li ') and 'radLength' in row['values']:
        if 'HydroShift LCD' in name or 'Hydroshift LCD' in name:
            slim = '360S' in name
            values.update(pumpSize=[72,72,59] if slim else [73.2,73.2,58.6], pumpMax=3800 if slim else 3200)
        elif 'Hydroshift II LCD-C' in name:
            assert '2000-2500RPM' in text and '450/475mm' in text
            values.update(pumpMin=2000, pumpMax=2500, hosePair=[450,475])
        elif 'Galahad II LCD' in name:
            models = text.split('MODEL NAME GA II LCD TL WIRELESS')[0]
            if row['values']['radiator_size']==280:
                assert 'GA2ALCD28B GA2ALCD28W' in models and '319.5 x 140 x 30mm' in models
            assert 'PUMP SPEED 3600 RPM (Max.)' in models
            values.update(pumpSize=[72.15,73.05,61.98],pumpMax=3600)
        elif 'Galahad II Trinity' in name:
            rpm = 4200 if 'Performance' in name else 3200
            assert f'PUMP SPEED {rpm} RPM' in text
            values.update(ratedPump=rpm)
        elif 'Galahad II Lite' in name:
            values['pumpSize'] = [74,74,67]
        elif 'GALAHAD AIO' in name:
            values['pumpSize'] = [87.1,74,62]
        if 'pumpSize' in values:
            clean = re.sub(r'\([LWH]\)|mm|\s', '', text, flags=re.I).lower().replace('×','x')
            assert 'x'.join(map(str,values['pumpSize'])) in clean, name
    return values


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    parser.add_argument('--download', action='store_true', help='Populate a new directory; changed pages must be reviewed.')
    parser.add_argument('--extend', action='store_true', help='Extract additional clearance, mount and block data from matching pages.')
    args = parser.parse_args()
    files = [DB/'verified5.json', DB/'gpu5.json']
    records, cards = [json.loads(f.read_text(encoding='utf8')) for f in files]
    urls = {row['source'] for row in [*records.values(), *cards.values()]}
    if args.download:
        args.cache.mkdir(parents=True, exist_ok=False)
        for url in sorted(urls):
            try:
                download(url, args.cache)
            except Exception as exc:
                print(url, exc)
    pages = {}
    for path in args.cache.glob('https*.txt'):
        url, text = path.read_text(encoding='utf8').split('\n', 1)
        pages[url, hashlib.sha256(text.encode()).hexdigest()] = text
    missing = []
    for key, row in {**records, **cards}.items():
        text = pages.get((row['source'],row['normalizedSHA256']))
        if not text:
            missing.append(row['source'])
            continue
        if key in cards and card(row['source'], text) != row:
            raise ValueError('GPU extraction differs: '+key)
        extra = additional(row, text)
        if args.extend:
            row['values'].update(extra)
        if any(row['values'].get(k) != v for k,v in extra.items()):
            raise ValueError('Extra data differs: '+key)
    if missing:
        raise SystemExit('Missing or changed pages:\n'+'\n'.join(sorted(set(missing))))
    if args.extend:
        files[0].write_text(json.dumps(records,ensure_ascii=False,indent=1),encoding='utf8')
    print(len(records)+len(cards),'matched records;',len(urls),'URLs;',len(cards),'GPU re-extractions')


if __name__ == '__main__':
    main()
