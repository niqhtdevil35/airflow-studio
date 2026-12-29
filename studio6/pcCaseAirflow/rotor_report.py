"""Postprocess rotor_foam's ASCII mesh, pressure, fluxes and solver residuals (v1912)."""
from pathlib import Path
from itertools import islice
import re
import json
import math


def rows(path):
    with path.open() as stream:
        for line in stream:
            if line.strip() == '(':
                break
        for line in stream:
            if line.strip().startswith(')'):
                return
            yield line.strip()


def xyz(line):
    return tuple(map(float, line.strip('()').split()))


def report(folder):
    mesh = folder/'constant'/'polyMesh'
    data = json.loads((folder/'input.json').read_text())
    step = max((p for p in folder.iterdir() if (p/'p').is_file()), key=lambda p: float(p.name))
    moving = (folder/'constant'/'dynamicMeshDict').exists()
    solver = 'pimpleFoam' if moving else 'simpleFoam'
    log = (folder/('log.'+solver)).read_text()
    mesh_log = (folder/'log.checkMesh').read_text()
    if 'Mesh OK.' not in mesh_log or 'End\n' not in log or float(step.name)<=0:
        raise ValueError('Incomplete solution')
    match = re.search(r'inlet .*?nFaces (\d+); startFace (\d+);', (mesh/'boundary').read_text())
    count, start = map(int, match.groups())
    points = [xyz(line) for line in rows(mesh/'points')]
    p = list(map(float, rows(step/'p')))
    # p at the zeroGradient inlet equals the owner value. Outlet reference p=0.
    area = total = 0
    for face, owner in islice(zip(rows(mesh/'faces'), rows(mesh/'owner')), start, start+count):
        quad = [points[int(i)] for i in face[2:-1].split()]
        a = abs(sum(x*Y-X*y for (x,y,_),(X,Y,_) in zip(quad,quad[1:]+quad[:1])))*.5
        area += a
        total += a*p[int(owner)]
    phi = (step/'phi').read_text()
    def flux(patch):
        body = re.search(r'\b'+patch+r'\s*\{([^}]+)\}',phi)[1]
        return sum(map(float,body.split('(')[1].split(')')[0].split()))
    inlet, outlet = -flux('inlet'),flux('outlet')
    result = dict(solver=solver, time_or_iteration=float(step.name), cells=len(p), mesh_ok=True,
                  inlet_m3_s=inlet, outlet_m3_s=outlet, relative_imbalance=abs(outlet/inlet-1),
                  static_rise_Pa=-total/area*1.196, pressure_residual=float(re.findall(r'Solving for p, Initial residual = ([^,]+)',log)[-1]))
    warning = re.search(r'(\d+) conflicting points to set nonManifoldPoints', mesh_log)
    result['non_manifold_points'] = int(warning[1]) if warning else 0
    if not all(map(math.isfinite,p)) or abs(inlet/(area*data['inlet'])-1)>1e-4 or result['relative_imbalance']>.005:
        raise ValueError('Check flow balance and fields: '+str(result))
    if (folder/'0'/'omega').exists():
        result['turbulence']='kOmegaSST'
        for field in ('k','omega','nut'):
            values=list(map(float,rows(step/field)))
            if len(values)!=len(p) or not all(math.isfinite(x) and x>=0 for x in values):
                raise ValueError('Invalid turbulence field: '+field)
            result['max_'+field]=max(values)
    if moving:
        angle = (1 if data['reverse'] else -1)*math.tau*data['rpm']/60*float(step.name)
        x,y,z = points[0]; actual = xyz(next(rows(step/'polyMesh'/'points')))
        expected=(x*math.cos(angle)-y*math.sin(angle),x*math.sin(angle)+y*math.cos(angle),z)
        result.update(turns=abs(angle)/math.tau,point_error_m=math.dist(actual,expected),max_Co=max(map(float,re.findall(r'Courant Number mean: .*? max: (\S+)',log))))
        if result['point_error_m']>1e-7 or result['max_Co']>=1:
            raise ValueError('Check mesh rotation or timestep')
    (folder/'result.json').write_text(json.dumps(result,indent=2,allow_nan=False))
    return result


if __name__=='__main__':
    import sys
    for folder in sys.argv[1:]:
        print(report(Path(folder)))
