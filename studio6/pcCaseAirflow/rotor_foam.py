"""Standalone axial fan duct, OpenFOAM v1912. Uses a prescribed inlet velocity.
The coarse staircase blade surfaces are a numerical experiment, not a test certificate.
"""
import argparse
import json
import math
import os
import subprocess
from pathlib import Path


def write(path, body, kind='dictionary', extra=''):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('FoamFile\n{\n version 2.0; format ascii; class '+kind+'; object '+path.name+';\n'+extra+'\n}\n'+body+'\n', encoding='ascii')


def bridge_edges(solid, distance, na):
    """Join diagonal voxel contacts across a face, keeping the radial clearance open."""
    # In a 2x2 section, two solid cells sharing only an edge create four wall
    # faces at that edge. Add whichever adjacent cell is closer to the blade.
    # Decisions are synchronous to keep the identical blades rotationally periodic.
    while True:
        additions = set()
        for p in solid:
            for a,b in ((0,1),(0,2),(1,2)):
                u = list(p); u[a] += 1; u[1] %= na
                if tuple(u) in solid:
                    continue
                for sign in (-1,1):
                    v = list(p); v[b] += sign; v[1] %= na
                    w = list(u); w[b] += sign; w[1] %= na
                    if tuple(w) in solid and tuple(v) not in solid:
                        additions.add(min((tuple(u),tuple(v)),key=lambda q:round(distance(*q),10)))
        if not additions:
            return
        solid.update(additions)


def generate(folder, v, mode, steps, refine=1, sst=False, legacy=False):
    limits = dict(size=(80,200),hub=(20,75),tip=(.1,6),rim=(2,10),blades=(3,19),rpm=(100,6000),
                  root=(5,75),end=(5,70),chord=(6,56),skin=(.2,3),camber=(0,18),sweep=(-45,60),reverse=(0,1),thick=(10,45),inlet=(.05,15))
    for key,(lo,hi) in limits.items():
        if type(v.get(key)) not in (int,float) or not lo <= v[key] <= hi:
            raise ValueError(key)
    B=v['blades']
    if type(B)!=int or v['reverse'] not in (0,1) or mode not in ('mrf','moving') or not 1<=steps<=50000 or refine not in (1,2):
        raise ValueError('Rotor settings')
    R=v['size']/2-v['rim']; hub=v['hub']/2; tip=R-v['tip']
    if tip-hub<5: raise ValueError('Hub and blade radii overlap')
    folder.mkdir(parents=True,exist_ok=False)
    sys=folder/'system';const=folder/'constant';mesh=const/'polyMesh'
    moving=mode=='moving';solver='pimpleFoam' if moving else 'simpleFoam'
    # A conformal annular duct with a separate radial clearance layer.
    nr=8*refine; na=B*max(10,math.ceil(100/B))*refine; nz=20*refine
    omega=(-1 if not v['reverse'] else 1)*v['rpm']*math.pi/30
    dz=v['thick']/10/refine;da=math.tau/na
    def radius(i):return hub+(tip-hub)*i/nr if i<=nr else R
    def distance(i,j,k):
        u=(i+.5)/nr;r=radius(i+.5);a=math.radians(v['root']*(1-u)+v['end']*u)
        chord=min(v['chord']*(.55+.45*u+.22*math.sin(math.pi*u)),r*5.9/B/math.cos(a),.72*v['thick']/math.sin(a))
        theta=math.remainder((j+.5)*da*(-1 if v['reverse'] else 1)-math.radians(v['sweep'])*u*u,math.tau/B)
        x=theta*r/(chord*math.cos(a))
        z=chord*(x*math.sin(a)+.01*v['camber']*math.cos(x*math.pi))
        return max((abs(x)-.5)*chord*math.cos(a),abs((k+.5-nz/2)*dz-z)-max(v['skin']/2,.54*dz+.5*da*r*math.tan(a)))
    solid={(i,j,k) for i in range(nr) for j in range(na) for k in range(nz) if distance(i,j,k)<0}
    if not legacy:
        bridge_edges(solid,distance,na)
    points={};walls={name:[] for name in ['inlet','outlet','hub','casing','blades']};pending={};inner=[]
    def pt(i,j,k):
        return points.setdefault((i,j%na,k),len(points))
    cells=0
    for i in range(nr+1):
        for j in range(na):
            for k in range(nz):
                if (i,j,k) in solid:continue
                a,b,c,d,e,f,g,h=[pt(i+x,j+y,k+z) for z in (0,1) for x,y in ((0,0),(1,0),(1,1),(0,1))]
                for face in [(a,d,c,b),(e,f,g,h),(a,b,f,e),(d,h,g,c),(a,e,h,d),(b,c,g,f)]:
                    key=tuple(sorted(face))
                    if key in pending:
                        owner,first=pending.pop(key);inner.append((owner,cells,first))
                    else:pending[key]=(cells,face)
                cells+=1
    coords=list(points);xyz=[]
    for i,j,k in coords:
        r=radius(i)*.001; xyz.append('(%g %g %g)'%(r*math.cos(j*da),r*math.sin(j*da),.001*dz*(k-nz/2)))
    for owner,face in pending.values():
        ii,_,kk=zip(*(coords[index] for index in face))
        name='inlet' if max(kk)==0 else 'outlet' if min(kk)==nz else 'hub' if max(ii)==0 else 'casing' if min(ii)==nr+1 else 'blades'
        walls[name].append((owner,-1,face))
    if not walls['blades']:raise ValueError('Mesh too coarse to resolve rotor')
    faces=sorted(inner);boundary=[]
    for name,items in walls.items():
        patch='patch' if name in ('inlet','outlet') else 'wall'
        boundary.append(f'{name} {{ type {patch}; nFaces {len(items)}; startFace {len(faces)}; }}');faces.extend(items)
    def seq(a):return str(len(a))+'\n(\n'+'\n'.join(a)+'\n)'
    write(mesh/'points',seq(xyz),'vectorField');write(mesh/'faces',seq(['4(%d %d %d %d)'%x[2] for x in faces]),'faceList')
    write(mesh/'owner',seq([str(x[0]) for x in faces]),'labelList');write(mesh/'neighbour',seq([str(x[1]) for x in faces[:len(inner)]]),'labelList')
    write(mesh/'boundary',seq(boundary),'polyBoundaryMesh')
    write(mesh/'cellZones','1\n(\nrotor { type cellZone; cellLabels List<label> '+seq(list(map(str,range(cells))))+'; }\n)','regIOobject')
    speed=v['inlet'];U=f'(0 0 {speed})';wall='movingWallVelocity' if moving else 'fixedValue'
    write(folder/'0'/'U',f'''dimensions [0 1 -1 0 0 0 0]; internalField uniform {U};
boundaryField {{ inlet {{ type fixedValue; value uniform {U}; }} outlet {{ type zeroGradient; }}
casing {{ type fixedValue; value uniform (0 0 0); }} "(blades|hub)" {{ type {wall}; value uniform (0 0 0); }} }}''','volVectorField')
    write(folder/'0'/'p','''dimensions [0 2 -2 0 0 0 0]; internalField uniform 0;
boundaryField { outlet { type fixedValue; value uniform 0; } "(inlet|casing|blades|hub)" { type zeroGradient; } }''','volScalarField')
    write(const/'transportProperties','transportModel Newtonian; nu [0 2 -1 0 0 0 0] 1.52e-5;')
    if sst:
        # Uniform 5% inlet turbulence, length scale 7% of the annular hydraulic diameter.
        kinetic=1.5*(.05*speed)**2
        frequency=math.sqrt(kinetic)/(.09**.25*.07*.002*(R-hub))
        write(const/'turbulenceProperties','simulationType RAS; RAS { RASModel kOmegaSST; turbulence on; printCoeffs on; }')
        for name,dims,value,wallfn in [('k','2 -2',kinetic,'kqRWallFunction'),('omega','0 -1',frequency,'omegaWallFunction'),('nut','2 -1',0,'nutkWallFunction')]:
            inlet='calculated' if name=='nut' else 'fixedValue'
            outlet='calculated' if name=='nut' else 'inletOutlet'
            write(folder/'0'/name,f'''dimensions [0 {dims} 0 0 0 0]; internalField uniform {value};
boundaryField {{ inlet {{ type {inlet}; value uniform {value}; }} outlet {{ type {outlet}; inletValue uniform {value}; value uniform {value}; }}
"(casing|blades|hub)" {{ type {wallfn}; value uniform {value}; }} }}''','volScalarField')
    else:
        write(const/'turbulenceProperties','simulationType laminar;')
    if moving:
        write(const/'dynamicMeshDict',f'''dynamicFvMesh dynamicMotionSolverFvMesh;
motionSolverLibs ("libfvMotionSolvers.so"); solver solidBody;
solidBodyCoeffs {{ solidBodyMotionFunction rotatingMotion; rotatingMotionCoeffs {{ origin (0 0 0); axis (0 0 1); omega {omega}; }} }}''')
    else:
        write(const/'MRFProperties',f'fan {{ active yes; cellZone rotor; nonRotatingPatches (casing inlet outlet); origin (0 0 0); axis (0 0 1); omega {omega}; }}')
    dt=min(1e-5,.22*da/abs(omega)) if moving else 1
    write(sys/'controlDict',f'''application {solver}; startFrom startTime; startTime 0; stopAt endTime; endTime {steps*dt:.12g}; deltaT {dt:.12g};
writeControl timeStep; writeInterval {steps}; writeFormat ascii; writePrecision 9; timePrecision 10; runTimeModifiable false;
''')
    write(sys/'fvSchemes','ddtSchemes { default '+('Euler' if moving else 'steadyState')+'''; }
gradSchemes { default Gauss linear; } divSchemes { default none; div(phi,U) Gauss upwind; div(phi,k) Gauss upwind; div(phi,omega) Gauss upwind; div((nuEff*dev2(T(grad(U))))) Gauss linear; }
laplacianSchemes { default Gauss linear corrected; } interpolationSchemes { default linear; }
snGradSchemes { default corrected; } wallDist { method meshWave; }''')
    write(sys/'fvSolution','''solvers { "(p|pFinal|pcorr|pcorrFinal)" { solver PCG; preconditioner DIC; tolerance 1e-7; relTol 0.02; }
"(U|UFinal|k|omega|kFinal|omegaFinal)" { solver smoothSolver; smoother symGaussSeidel; tolerance 1e-7; relTol 0.05; } }
SIMPLE { nNonOrthogonalCorrectors 0; } PIMPLE { nOuterCorrectors 1; nCorrectors 2; nNonOrthogonalCorrectors 0; correctPhi yes; }'''+('' if moving else '''
relaxationFactors { fields { p 0.25; } equations { U 0.55; k 0.5; omega 0.5; } }'''))
    (folder/'input.json').write_text(json.dumps(v,indent=2))
    return solver,cells


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input',type=Path);parser.add_argument('folder',type=Path)
    parser.add_argument('--mode',choices=['mrf','moving'],default='mrf');parser.add_argument('--steps',type=int,default=60)
    parser.add_argument('--refine',type=int,choices=[1,2],default=1);parser.add_argument('--run',action='store_true')
    parser.add_argument('--sst',action='store_true',help='Use RANS k-omega SST instead of laminar flow')
    parser.add_argument('--legacy-staircase',action='store_true',help='Reproduce the first meshes with shared-edge warnings')
    args=parser.parse_args();solver,cells=generate(args.folder,json.loads(args.input.read_text(encoding='utf8')),args.mode,args.steps,args.refine,args.sst,args.legacy_staircase)
    print(solver,cells,'cells')
    if args.run:
        for command in ['checkMesh',solver]:
            log=args.folder/('log.'+command)
            with log.open('w') as out:subprocess.run([command],cwd=args.folder,env={**os.environ,'PWD':str(args.folder.resolve())},stdout=out,stderr=subprocess.STDOUT,check=True)
            text=log.read_text()
            if ('Mesh OK.' if command=='checkMesh' else 'End\n') not in text:raise RuntimeError(log)
            if command=='checkMesh' and not args.legacy_staircase and 'nonManifoldPoints' in text:
                raise RuntimeError('Blade topology unresolved; inspect '+str(log))
            print(command,'OK')
        from rotor_report import report
        print(report(args.folder))
