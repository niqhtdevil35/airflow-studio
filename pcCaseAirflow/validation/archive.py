"""Refresh the compact archives for finished rotor cases. Run in WSL with absolute case paths."""
import hashlib
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from rotor_report import report


def archive(case):
    case = case.resolve()
    if not case.name.startswith('rotor-') or ROOT in case.parents:
        raise ValueError('Expected a full rotor-* solution outside the archive')
    result = report(case)
    target = ROOT/case.name
    target.mkdir(exist_ok=True)
    for name in ['input.json','log.checkMesh','result.json']:
        shutil.copyfile(case/name,target/name)
    solver = case/('log.'+result['solver'])
    text = solver.read_bytes()
    lines = text.decode('utf8','replace').splitlines()
    indices = [i for i,line in enumerate(lines) if line.startswith('Time = ')]
    if not indices:
        raise ValueError('No timesteps in '+str(solver))
    (target/'last-step.txt').write_text('\n'.join(lines[indices[-1]:])+'\n',encoding='utf8')
    meta = dict(steps=len(indices),solver_log_sha256=hashlib.sha256(text).hexdigest(),
                points_sha256=hashlib.sha256((case/'constant/polyMesh/points').read_bytes()).hexdigest())
    (target/'run.json').write_text(json.dumps(meta,indent=2)+'\n',encoding='utf8')
    print(case.name,meta['steps'],result['cells'],result['non_manifold_points'],result['static_rise_Pa'])


if __name__=='__main__':
    for path in sys.argv[1:]:
        archive(Path(path))
