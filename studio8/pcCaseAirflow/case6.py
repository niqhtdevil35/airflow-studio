"""Steady full-enclosure RANS. SI units, fan flow rates from the Studio operating points."""
import argparse, hashlib, itertools, json, math, os, re, subprocess
from collections import defaultdict
from pathlib import Path
from rotor_foam import write

PANELS={'rear':(0,-1),'front':(0,1),'top':(1,1),'bottom':(1,-1),'side':(2,-1),'window':(2,1)}

def grid8(config,dims):
    # Separable mesh stretching around the reference openings and solid faces.
    axes=[]
    for d,(extent,n) in enumerate(zip(config['mm'],dims)):
        targets=[0,extent]
        for key in ('gpu','cpu','board'):
            b=config['blocks'][key]
            targets.extend(b['p'][d]+s*b['size'][d]/2 for s in (-1,1))
        for fan in config['fans']:
            if PANELS[fan['panel']][0]!=d:
                targets.extend(fan['center'][d]+s*fan['radius'] for s in (-1,1))
        if d==1:targets.extend([.08*extent,.36*extent])
        cumulative=[0.]
        for j in range(2048):
            distance=min(abs((j+.5)*extent/2048-x) for x in targets)
            cumulative.append(cumulative[-1]+1+.7*math.exp(-(distance/13)**2))
        axis=[0.];j=1
        for k in range(1,n):
            v=k*cumulative[-1]/n
            while cumulative[j]<v:j+=1
            axis.append((j-1+(v-cumulative[j-1])/(cumulative[j]-cumulative[j-1]))*extent/2048)
        axes.append(axis+[extent])
    return axes

def cells(config,res):
    mm=config['mm']
    if config['schema']!=6 or len(mm)!=3 or not all(30<=x<=2000 for x in mm) or not 16<=res<=80:
        raise ValueError('Invalid size')
    dims=[max(5,round(res*x/max(mm))) for x in mm]; step=[x/n for x,n in zip(mm,dims)]
    axes=grid8(config,dims) if config.get('refine8') else None
    air={};solids={};blocks=config['blocks']
    required={'gpu','cpu','board','psu'}
    if set(blocks)!=required or set(config['watts'])!=required or not all(0<=w<=3000 for w in config['watts'].values()):
        raise ValueError('Invalid heat sources')
    for b in blocks.values():
        if len(b['p'])!=3 or len(b['size'])!=3 or not all(math.isfinite(v) for v in b['p']) or not all(0<d<=2000 for d in b['size']):
            raise ValueError('Invalid block')
    for p in itertools.product(*(range(n) for n in dims)):
        xyz=[(v+.5)*h for v,h in zip(p,step)]
        if axes:xyz=[(ax[v]+ax[v+1])/2 for v,ax in zip(p,axes)]
        for name,b in blocks.items():
            if all(abs(x-u)<=max(d,h*1.01)/2 for x,u,d,h in zip(xyz,b['p'],b['size'],step)):
                solids[p]=name;break
        else:air[p]=len(air)
    return dims,step,air,solids

def generate(cfg,folder,res,steps,conservative=False):
    if steps<1 or not math.isfinite(cfg['room']):raise ValueError('Invalid run')
    dims,h,air,solid=cells(cfg,res)
    axes=grid8(cfg,dims) if cfg.get('refine8') else None
    if cfg.get('wires'):raise ValueError('Disable cable bundles for the box-envelope experiment')
    fans=cfg['fans']
    if not 1<=len(fans)<=16 or not all(f['panel'] in PANELS and 0<abs(f['flow'])<=.5 and
            0<=f['hub']<f['radius']<=200 and len(f['center'])==3 and all(map(math.isfinite,f['center'])) for f in fans):
        raise ValueError('Fan boundary')
    patch=defaultdict(list);inside=[];points={}
    for pos,i in air.items():
        for d,sign in itertools.product(range(3),(-1,1)):
            j=list(pos);j[d]+=sign;j=tuple(j)
            if j in air and air[j]<i:continue
            face=[]
            for a,b in ((0,0),(1,0),(1,1),(0,1)):
                pt=list(pos);pt[d]+=int(sign>0);pt[(d+1)%3]+=a;pt[(d+2)%3]+=b
                face.append(points.setdefault(tuple(pt),len(points)))
            if sign<0:face.reverse()
            if j in air:inside.append((i,air[j],face,d));continue
            name='walls'
            if j not in solid:
                # Lower rear slots and, when removed, the side window balance any net flow.
                if (d==0 and sign<0 and .08<pos[1]/dims[1]<.36) or (cfg['glass'] and d==2 and sign>0):name='vent'
                if cfg.get('channel8'):name='vent' if d==0 and sign>0 else 'walls'
                for k,f in enumerate(fans):
                    if PANELS[f['panel']]!=(d,sign):continue
                    r=math.sqrt(sum(((pos[t]+.5)*h[t]-f['center'][t])**2 for t in range(3) if t!=d))
                    if axes:r=math.sqrt(sum(((axes[t][pos[t]]+axes[t][pos[t]+1])/2-f['center'][t])**2 for t in range(3) if t!=d))
                    if f['hub']<=r<=f['radius']:name='fan'+str(k);break
            patch[name].append((i,-1,face,d))
    if not patch['vent'] or any(not patch['fan'+str(k)] for k in range(len(fans))):raise ValueError('Missing vent or fan; increase resolution or check collision')
    faces=sorted(inside);boundary=[];vel=[];ranges={}
    for name,items in patch.items():
        typ='wall' if name=='walls' else 'patch'
        boundary.append(f'{name} {{ type {typ}; nFaces {len(items)}; startFace {len(faces)}; }}')
        ranges[name]=[len(faces),len(items)];faces.extend(items)
        if name.startswith('fan'):
            f=fans[int(name[3:])];axis,sign=PANELS[f['panel']];u=[0,0,0]
            u[axis]=-sign*f['flow']*1e6/(len(items)*h[(axis+1)%3]*h[(axis+2)%3])
            if axes:
                positions=list(air)
                area=sum(math.prod(ax[j+1]-ax[j] for t,(ax,j) in enumerate(zip(axes,positions[i])) if t!=axis) for i,_,_,_ in items)
                u[axis]=-sign*f['flow']*1e6/area
            vel.append(name+' { type fixedValue; value uniform (%g %g %g); }'%tuple(u))
    folder.mkdir(parents=True,exist_ok=False);mesh=folder/'constant/polyMesh';system=folder/'system'
    def seq(rows):return str(len(rows))+'\n(\n'+'\n'.join(rows)+'\n)'
    write(mesh/'points',seq(['(%.12g %.12g %.12g)'%tuple(x*s/1000 for x,s in zip(p,h)) for p in points]),'vectorField')
    if axes:write(mesh/'points',seq(['(%.12g %.12g %.12g)'%tuple(ax[j]/1000 for ax,j in zip(axes,p)) for p in points]),'vectorField')
    write(mesh/'faces',seq(['4(%d %d %d %d)'%tuple(x[2]) for x in faces]),'faceList')
    for field,k,items in [('owner',0,faces),('neighbour',1,faces[:len(inside)])]:write(mesh/field,seq([str(x[k]) for x in items]),'labelList')
    write(mesh/'boundary',seq(boundary),'polyBoundaryMesh')
    write(folder/'0/U','dimensions [0 1 -1 0 0 0 0]; internalField uniform (0 0 0); boundaryField { walls { type noSlip; } vent { type pressureInletOutletVelocity; value uniform (0 0 0); } '+' '.join(vel)+' }','volVectorField')
    write(folder/'0/p','dimensions [0 2 -2 0 0 0 0]; internalField uniform 0; boundaryField { vent { type fixedValue; value uniform 0; } "(fan.*|walls)" { type zeroGradient; } }','volScalarField')
    for name,dims0,val,wall in [('k','2 -2',.006,'kqRWallFunction'),('omega','0 -1',18,'omegaWallFunction'),('nut','2 -1',0,'nutkWallFunction')]:
        bc='calculated' if name=='nut' else 'inletOutlet'
        write(folder/'0'/name,f'dimensions [0 {dims0} 0 0 0 0]; internalField uniform {val}; boundaryField {{ walls {{ type {wall}; value uniform {val}; }} "(fan.*|vent)" {{ type {bc}; inletValue uniform {val}; value uniform {val}; }} }}','volScalarField')
    write(folder/'constant/transportProperties','transportModel Newtonian; nu [0 2 -1 0 0 0 0] 1.52e-5;')
    write(folder/'constant/turbulenceProperties','simulationType RAS; RAS { RASModel kOmegaSST; turbulence on; printCoeffs on; }')
    write(system/'controlDict',f'application simpleFoam; startFrom startTime; startTime 0; stopAt endTime; endTime {steps}; deltaT 1; writeControl timeStep; writeInterval {steps}; writeFormat ascii; writePrecision 12; runTimeModifiable false;')
    write(system/'fvSchemes','''ddtSchemes { default steadyState; } gradSchemes { default Gauss linear; }
divSchemes { default none; div(phi,U) Gauss upwind; div(phi,k) Gauss upwind; div(phi,omega) Gauss upwind; div((nuEff*dev2(T(grad(U))))) Gauss linear; }
laplacianSchemes { default Gauss linear corrected; } interpolationSchemes { default linear; } snGradSchemes { default corrected; } wallDist { method meshWave; }''')
    factors = ('fields { p 0.15; } equations { U 0.38; k 0.35; omega 0.35; }' if conservative else
               'fields { p 0.24; } equations { U 0.56; k 0.5; omega 0.5; }')
    write(system/'fvSolution','''solvers { p { solver PCG; preconditioner DIC; tolerance 1e-8; relTol 0.02; }
"(U|k|omega)" { solver smoothSolver; smoother symGaussSeidel; tolerance 1e-8; relTol 0.05; } }
SIMPLE { nNonOrthogonalCorrectors 0; } relaxationFactors { '''+factors+' }')
    (folder/'input.json').write_text(json.dumps(cfg))
    return faces,ranges,len(inside),len(air)

def values(text,n):
    if text.startswith('uniform '):a=[float(text.split(';')[0].split()[1])]*n
    else:a=list(map(float,text.split('(',1)[1].split(')',1)[0].split()))
    if len(a)!=n or not all(map(math.isfinite,a)):raise ValueError('Incomplete field')
    return a

def run(cfg,folder,res,steps,conservative=False,mesh_only=False,prepare=None):
    faces,ranges,n,count=generate(cfg,folder,res,steps,conservative)
    if prepare:prepare(folder,ranges,faces)
    for command in ['checkMesh','simpleFoam']:
        log=folder/('log.'+command)
        with log.open('w') as out:subprocess.run([command],cwd=folder,env={**os.environ,'PWD':str(folder.resolve())},stdout=out,stderr=subprocess.STDOUT,check=True)
        text=log.read_text()
        if command=='checkMesh' and ('Mesh OK.' not in text or 'nonManifoldPoints' in text or not re.search(r'Number of regions:\s+1\b',text)):raise RuntimeError(log)
        print(command,count,flush=True)
        if mesh_only:return
    t=folder/str(steps);raw=(t/'phi').read_text();phi=values(raw.split('internalField')[1].strip(),n)
    for name,(_,size) in ranges.items():phi+=values(re.split(r'\bvalue\s+',re.split(r'\b'+name+r'\s*\{',raw)[1],maxsplit=1)[1],size)
    nut=values((t/'nut').read_text().split('internalField')[1].strip(),count)
    p=values((t/'p').read_text().split('internalField')[1].strip(),count)
    residuals={k:float(re.findall('Solving for '+k+', Initial residual = ([^,]+)',text)[-1]) for k in ['p','Ux','Uy','Uz','k','omega']}
    report=dict(res=res,steps=steps,air=count,residuals=residuals,pressure_span_Pa=(max(p)-min(p))*1.196,log_sha256=hashlib.sha256(log.read_bytes()).hexdigest())
    if conservative:report['relaxation']={'p':0.15,'U':0.38,'k':0.35,'omega':0.35}
    print(report);(folder/'flux.json').write_text(json.dumps(dict(report=report,faces=[[a,b,d] for a,b,_,d in faces],phi=phi,nut=nut,ranges=ranges)))

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('input',type=Path);ap.add_argument('folder',type=Path);ap.add_argument('resolution',type=int);ap.add_argument('--steps',type=int,default=450)
    ap.add_argument('--conservative',action='store_true',help='Use lower SIMPLE relaxation factors for a sensitivity run')
    ap.add_argument('--mesh-only',action='store_true',help='Generate the case and run checkMesh without solving the flow')
    a=ap.parse_args();run(json.loads(a.input.read_bytes()),a.folder.resolve(),a.resolution,a.steps,a.conservative,a.mesh_only)
