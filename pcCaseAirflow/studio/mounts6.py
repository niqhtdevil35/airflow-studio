"""Read only hash-matched manufacturer tables. Do not infer missing panels."""
import hashlib
import json
import re
import sys
from pathlib import Path

DB = Path(__file__).with_name('Database')
SECTION = re.compile(r'\b(?:Fan Support|Fans? (?=(?:Front|Top|Rear|Side)\b))(.{8,550}?)(?:Radiator Support|Included Fan|Pre-installed|Fans included|Compatibility Motherboard|Clearance)', re.I)
PANEL = re.compile(r'\b(above psu shroud|power supply shroud|psu shroud|front|top|rear|bottom|side|left|right|chamber)\b(?: fan mounts)?', re.I)

def extract(text):
    sections = SECTION.findall(text)
    if not sections:
        return {}
    section = sections[-1].lower().replace('×', 'x').replace('mm', '')
    parts = PANEL.split(section)
    out = {}
    for panel, raw in zip(parts[1::2], parts[2::2]):
        if panel in ('left', 'right', 'chamber'):
            continue
        if 'shroud' in panel:
            panel = 'shroud'
        for count, sizes in re.findall(r'\b([1-4])\s*x\s*((?:120|140)(?:\s*/\s*(?:120|140))?)\b', raw):
            for size in re.findall(r'120|140', sizes):
                out[panel+size] = max(out.get(panel+size, 0), int(count))
        for size, count in re.findall(r'\b(120|140)\s*x\s*([1-4])\b', raw):
            out[panel+size] = max(out.get(panel+size, 0), int(count))
        if panel == 'rear' and re.fullmatch(r'[:\s]*(120|140)(?:\s*/\s*140)?\s*', raw):
            for size in re.findall('120|140', raw):
                out[panel+size] = 1
    return out

def build(folder):
    pages = {}
    for f in folder.glob('https*.txt'):
        url, text = f.read_text(encoding='utf8').split('\n', 1)
        pages[url, hashlib.sha256(text.encode()).hexdigest()] = text
    rows = json.loads((DB/'verified5.json').read_text(encoding='utf8'))
    results = {}
    for key, row in rows.items():
        if 'width' not in row['values']:
            continue
        text = pages[row['source'], row['normalizedSHA256']]
        limits = extract(text)
        if len({k[:-3] for k in limits}) >= 2:
            results[key] = limits
    path = DB/'mounts6.json'
    if '--check' in sys.argv:
        if results != json.loads(path.read_text()):
            raise ValueError('Panel data changed')
    else:
        path.write_text(json.dumps(results, indent=2))
    print(len(results), 'cases;', sum(map(len, results.values())), 'panel / diameter limits')

if __name__ == '__main__':
    build(Path(sys.argv[1]))
