"""Check local onboarding links and computed tutorial values."""
import json
import re
import subprocess
from urllib.parse import unquote, urlsplit
from mesh_study import ROOT, study

pages = ['README.md', 'CONTRIBUTING.md', 'NOTICE.md', 'docs/TR.md', 'docs/lab.md', 'docs/guide.md',
         'docs/results.md', 'docs/measurement.md',
         'studio8/README.md', 'portable/README.md', 'docs/builds.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md']
pages += ['README.tr.md', 'CHANGELOG.md']
for release in ('rc8', 'rc9'):
    pages += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / 'docs' / release).glob('*.md'))
pages += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / 'docs/hardware').glob('*.md'))
texts = {page: (ROOT / page).read_text(encoding='utf-8') for page in pages}
tracked = set(subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0'))
links = 0
for page, body in texts.items():
    targets = re.findall(r'\]\(([^)]+)\)', body) + re.findall(r'(?:srcset|src|href)="([^"]+)"', body)
    for target in targets:
        url = urlsplit(target)
        if url.scheme or not url.path:
            continue
        path = ((ROOT / page).parent / unquote(url.path)).resolve()
        key = path.relative_to(ROOT).as_posix()
        if not path.exists() or not (key in tracked or any(t.startswith(key + '/') for t in tracked)):
            raise SystemExit(f'{page}: missing or untracked link {target}')
        links += 1

results = {p.stem: json.loads(p.read_bytes()) for p in (ROOT / 'studio8/results').glob('*.json')}
table = texts['docs/results.md']
if table.count('| [') != len(results) or len(results) != 16:
    raise SystemExit('Expected one row per archived RC2 run')
for name, run in results.items():
    gpu = run.get('blocks_C', {}).get('gpu')
    value = '—' if gpu is None else f'{gpu:.2f}'
    status = 'Pass' if run['passed'] else '**Fail**'
    row = f"| [{name}](../studio8/results/{name}.json) | {run['grid']} | {run['steps']} | {value} | {status} |"
    if row not in table.splitlines():
        raise SystemExit(f'docs/results.md: expected {row}')
gap = abs(results['graded48']['blocks_C']['gpu'] - results['graded38']['blocks_C']['gpu'])
for page in ['README.md', 'docs/results.md']:
    for label in [f"{sum(r['passed'] for r in results.values())} of {len(results)}", f'{gap:.2f} °C']:
        if label not in texts[page]:
            raise SystemExit(f'{page}: expected {label}')

rows = list(study())
for page in ['README.md', 'README.tr.md']:
    for value in ['81.0 CFM', '72.8 CFM', '29.6 °C', '29.7 °C', f'{gap:.2f} °C']:
        if (value.replace('.', ',') if page == 'README.tr.md' else value) not in texts[page]:
            raise SystemExit(f'{page}: check candidate value {value}')
    if '&lt;/summary&gt;' in texts[page]:
        raise SystemExit(f'{page}: escaped summary tag')
delta = f'{rows[-1][2]-rows[0][2]:.2f}'
fan = subprocess.check_output(['node', 'examples/rear-fan.mjs'], cwd=ROOT, text=True)
values = re.findall(r'\b\d+\.\d{2}\b', fan)
if len(values) != 4:
    raise SystemExit('Expected two flow values per fan setting')
for page in ['README.md', 'docs/TR.md', 'docs/lab.md']:
    numbers = [delta]
    if page != 'README.md':
        numbers += values
    if page == 'docs/lab.md':
        numbers.extend(f'{row[2]:.2f}' for row in rows)
    for number in numbers:
        localized = number.replace('.', ',') if page == 'docs/TR.md' else number
        if localized not in texts[page]:
            raise SystemExit(f'{page}: update the tutorial value {localized}')
print(f'{links} local links across {len(pages)} pages; fan and mesh values verified.')
