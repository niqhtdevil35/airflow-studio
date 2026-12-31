"""Run the Studio 8 overlay in a disposable directory; never change the archive."""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
action, profile = sys.argv[1:]
if action not in ('check-gpu-mount', 'compare-gpu-mounts') or not re.fullmatch('[a-z0-9-]{1,48}', profile):
    raise SystemExit('Invalid mount request')
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp) / 'studio'
    for layer in ('studio6', 'studio8'):
        config = root / layer / 'pcCaseAirflow/config'
        if config.exists():
            shutil.copytree(config, work.parent / 'config', dirs_exist_ok=True)
        shutil.copytree(root / layer / 'pcCaseAirflow/studio', work, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('*.exe', '*.html', '__pycache__'))
    settings = work / 'twin-settings.js'
    source = settings.read_text(encoding='utf8')
    vendor = "import curves from './Database/curves6.json' with {type:'json'};"
    if source.count(vendor) != 1:
        raise SystemExit('Check Portable curve selection')
    settings.write_text(source.replace(vendor, 'const curves={};'), encoding='utf8')
    shutil.copy2(root / 'tools/mount-report.mjs', work)
    subprocess.run(['node', work / 'mount-report.mjs', action, root / 'studio8/profiles' / (profile + '.json')], check=True)
