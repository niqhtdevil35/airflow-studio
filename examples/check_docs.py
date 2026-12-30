"""Check local onboarding links and computed tutorial values."""
import re
import subprocess
from urllib.parse import unquote, urlsplit
from mesh_study import ROOT, study

pages = ['README.md', 'CONTRIBUTING.md', 'NOTICE.md', 'docs/TR.md', 'docs/lab.md', 'docs/guide.md',
         'studio8/README.md', 'portable/README.md', 'docs/builds.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md']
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

rows = list(study())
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
