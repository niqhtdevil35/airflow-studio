"""Run the existing thermal replay over the complete Studio 6 flux archive."""
from pathlib import Path
import subprocess
import sys

APP = Path(__file__).resolve().parents[1] / 'studio6' / 'pcCaseAirflow'

if __name__ == '__main__':
    folders = sorted(p.parent.relative_to(APP) for p in (APP / 'validation').rglob('flux.json.gz'))
    if len(folders) != 32:
        raise SystemExit(f'Expected 32 Studio 6 flux archives, found {len(folders)}')
    subprocess.run([sys.executable, '-B', '-X', 'utf8', 'case6_heat.py', '--replay', *folders],
                   cwd=APP, check=True)
    print(f'Verified {len(folders)} thermal replays; no new OpenFOAM runs.')
