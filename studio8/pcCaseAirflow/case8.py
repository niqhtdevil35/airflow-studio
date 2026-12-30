"""OpenFOAM 1912 diagnostic suite. The archived V6 inputs stay read-only."""
from pathlib import Path
import argparse, copy, math, json, gzip, shutil, re, tempfile, hashlib
import case6
from rotor_foam import write

rho=1.196
root=Path(__file__).resolve().parent
fields=('p','Ux','Uy','Uz','k','omega')

def residuals(log,steps):
    series={k:[float(x) for x in re.findall('Solving for '+k+', Initial residual = ([^,]+)',log)] for k in fields}
    if any(len(row)!=steps or not all(map(math.isfinite,row)) for row in series.values()):
        raise ValueError('Eksik veya geçersiz artık geçmişi')
    peak={k:max(row[-200:]) for k,row in series.items()}
    return peak,steps>=200 and max(peak.values())<1e-5

def check_disk(cfg,fan):
    port=cfg['fans'][0]
    def number(x):
        return type(x) in (int,float) and math.isfinite(x)
    def point(p):
        return isinstance(p,list) and len(p)==3 and all(map(number,p))
    depth,normal=fan.get('thickness'),fan.get('normal')
    if not number(depth) or not 0<depth<=100 or not point(normal) or normal!=[1,0,0]:
        raise ValueError('Disk ekseni veya kalınlığı')
    origin,center=port.get('center'),fan.get('center')
    # Independent O11D rear seat (design.js) and two 105 mm bolt rows
    # (mount.js rails120.rear, each slot extended by the 1 mm fit tolerance).
    # Compare coordinates directly: subtracting the seat can round ±0.01 out of range.
    seat=4+depth/2
    if (port.get('panel')!='rear' or not point(origin) or
            not seat-.01<=origin[0]<=seat+.01 or abs(origin[2]-214.24)>1 or
            not 304.5<=origin[1]<=346.5):
        raise ValueError('O11D arka referans portu montaj rayında değil.')
    if not point(center) or center[1:]!=origin[1:] or not origin[0]<=center[0]<=origin[0]+30:
        raise ValueError('Arka disk yalnız referans portundan +X yönünde 0–30 mm kaydırılabilir.')

def disk(cfg,res,fan):
    check_disk(cfg,fan)
    dims,h,air,solid=case6.cells(cfg,res)
    n=fan['normal'];center=fan['center'];depth=fan['thickness']
    ids=[];centroid=[0.]*3;overlap=0
    for table in (air,solid):
        for p,i in table.items():
            r=[(v+.5)*dx-x for v,dx,x in zip(p,h,center)]
            z=sum(a*b for a,b in zip(r,n))
            if abs(z)>depth/2:continue
            d2=sum(a*a for a in r)-z*z
            if fan['hub']**2<=d2<fan['radius']**2:
                if table is solid:overlap+=1;continue
                ids.append(i)
                for j in range(3):centroid[j]+=(p[j]+.5)*h[j]
    if not ids:raise ValueError('Disk ağda çözülemedi')
    return ids,[x/len(ids) for x in centroid],overlap

def source(folder,cfg,res,fan):
    ids,c,overlap=disk(cfg,res,fan)
    write(folder/'constant/polyMesh/sets/rotor',str(len(ids))+'\n(\n'+'\n'.join(map(str,ids))+'\n)','cellSet')
    # Volume-specific acceleration (m/s²); integrate to the specified force
    # across the discretised source volume, independent of grid rounding.
    volume=math.prod(case6.cells(cfg,res)[1])*1e-9*len(ids)
    force=fan['headPa']*fan['area']
    vec=' '.join(str(x*force/(rho*volume)*fan['direction']) for x in fan['normal'])
    write(folder/'constant/fvOptions','fanDisk { type vectorSemiImplicitSource; active true; vectorSemiImplicitSourceCoeffs { selectionMode cellSet; cellSet rotor; volumeMode specific; injectionRateSuSp { U (('+vec+') 0); } } }')
    return dict(centroid_mm=c,solidOverlap=overlap,cells=len(ids),force_N=force,selection_sha256=hashlib.sha256((folder/'constant/polyMesh/sets/rotor').read_bytes()).hexdigest())

def duct(mode):
    # All four required V6 solid labels lie outside the test channel.
    names=['cpu','gpu','psu','board']
    fan=dict(panel='rear',center=[0,60,60],radius=59,hub=0,flow=.016,rad=False)
    return dict(schema=6,mm=[360,120,120],fans=[fan],glass=False,room=22,watts=dict.fromkeys(names,0),
                blocks={key:dict(p=[-50]*3,size=[1]*3) for key in names})

def channel(folder,mode):
    # In the box generator fan0 spans the upstream circular inlet. Move the
    # balancing opening to the opposite end by relabelling boundary faces.
    curve=[]
    for i in range(21):
        q=i*.0025*(2 if mode=='parallel' else 1)
        head=8*(1-(i/20)**2)*(2 if mode=='series' else 1)
        if mode=='filter':head-=3000*q*q
        curve.append((q,head/rho))
    (folder/'curve').write_text('(\n'+'\n'.join('(%g %.12g)'%row for row in curve)+'\n)\n')
    write(folder/'0/p','dimensions [0 2 -2 0 0 0 0]; internalField uniform 0; boundaryField { walls { type zeroGradient; } vent { type fixedValue; value uniform 0; } fan0 { type fanPressure; file "curve"; outOfBounds clamp; direction in; p0 uniform 0; value uniform 0; } }','volScalarField')
    write(folder/'0/U','dimensions [0 1 -1 0 0 0 0]; internalField uniform (0 0 0); boundaryField { walls { type noSlip; } "(vent|fan0)" { type pressureInletOutletVelocity; value uniform (0 0 0); } }','volVectorField')

def solve(mode,out,res,steps,config=None):
    isDuct=mode in ('single','filter','series','parallel','partition')
    cfg=duct(mode) if isDuct else json.loads((root/'validation/case6.json').read_bytes())
    report={'mode':mode,'rho':rho,'grid':res,'steps':steps}
    if isDuct:cfg['channel8']=True
    if mode=='graded':cfg['refine8']=True
    if mode=='partition':cfg['blocks']['board']=dict(p=[180,32,60],size=[18,64,120])
    if mode=='radiator':
        for key in cfg['watts']:cfg['watts'][key]=65 if key=='cpu' else 0
    if config:
        cfg=copy.deepcopy(config['box']);fan=config['fans'][0]
        if config['schema']!=8 or fan['key']!='rear' or fan['normal']!=[1,0,0] or cfg['name']!='Lian Li O11D EVO RGB':raise ValueError('Bu deney yalnız O11D arka diski içindir')
        if any(f['mode']!='boundary' for f in config['fans'][1:]):raise ValueError('İkinci iç disk desteklenmiyor')
        check_disk(cfg,fan)  # Keep the reference opening fixed while the disk moves.
    def prepare(folder,ranges,faces):
        if isDuct:channel(folder,mode)
        if config:
            report['disk']=source(folder,cfg,res,fan)
            # Replace only the fan boundary by a passive opening. Pressure rise
            # is imposed inside the housing in the selected cells.
            for field,bc in [('p','type fixedValue; value uniform 0;'),('U','type pressureInletOutletVelocity; value uniform (0 0 0);')]:
                path=folder/'0'/field;t=path.read_text()
                if field=='p':t=t.replace('boundaryField {','boundaryField { fan0 { '+bc+' }')
                else:t=re.sub(r'fan0 \{[^}]+\}','fan0 { '+bc+' }',t)
                path.write_text(t)
            (folder/'case8.json').write_text(json.dumps(config,allow_nan=False))
    out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='studio8-') as tmp:
        folder=Path(tmp)/'case'
        try:case6.run(cfg,folder,res,steps,True,prepare=prepare)
        finally:
            for name in ['input.json','case8.json','log.checkMesh','curve','constant/fvOptions','constant/polyMesh/sets/rotor','0/p','0/U']:
                if (folder/name).exists():shutil.copyfile(folder/name,out/Path(name).name)
            for name in ['log.simpleFoam','flux.json']:
                if (folder/name).exists():(out/(name+'.gz')).write_bytes(gzip.compress((folder/name).read_bytes(),mtime=0))
            if not (folder/'flux.json').exists() and (folder/'log.simpleFoam').exists():print((folder/'log.simpleFoam').read_text()[-1500:])
        log=(folder/'log.simpleFoam').read_text();raw=json.loads((folder/'flux.json').read_bytes())
        report['last200'],report['converged']=residuals(log,steps)
        report['foam1912']='1912' in log[:2000]
        if not report['foam1912']:raise ValueError('OpenFOAM sürümü')
        p=case6.values((folder/str(steps)/'p').read_text().split('internalField')[1].strip(),raw['report']['air'])
        flows={};pressures={};inc=outgoing=0
        for key,(a,n) in raw['ranges'].items():
            q=raw['phi'][a:a+n];flows[key]=-sum(q)
            inc+=sum(max(-v,0) for v in q);outgoing+=sum(max(v,0) for v in q)
            pressures[key]=rho*sum(p[i] for i,_,_ in raw['faces'][a:a+n])/n
        report.update(flow_m3s=flows,adjacent_Pa=pressures,massError=abs(inc-outgoing)/max(1e-12,inc),meshOK=True,air=len(p),heat_W=sum(cfg['watts'].values()))
        if isDuct:
            q=flows['fan0'];report['curveHead_Pa']=8*(1-(q/(.1 if mode=='parallel' else .05))**2)*(2 if mode=='series' else 1)-(3000*q*q if mode=='filter' else 0)
        (out/'diagnostic.json').write_text(json.dumps(report,indent=2,allow_nan=False));print(report,flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('mode',choices=['single','filter','series','parallel','partition','radiator','reference','graded','disk']);ap.add_argument('out',type=Path);ap.add_argument('--res',type=int,default=24);ap.add_argument('--steps',type=int,default=550);ap.add_argument('--input',type=Path)
    a=ap.parse_args()
    if bool(a.input)!=(a.mode=='disk'):ap.error('disk requires --input')
    solve(a.mode,a.out,a.res,a.steps,json.loads(a.input.read_bytes()) if a.input else None)
