"""One-way RANS -> conjugate heat transport. Python 3, NumPy and SciPy."""
import hashlib, json, sys, shutil, re, gzip
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from case6 import cells,grid8


def thermal(cfg,flow):
    report=flow['report'].copy()
    dims,mm,air,solids=cells(cfg,report['res']); n=len(air)
    if n!=report['air']:raise ValueError('Grid mismatch')
    index={**air,**{p:n+i for i,p in enumerate(solids)}};N=len(index)
    h=np.array(mm)*.001;area=np.prod(h)/h
    widths=[np.diff(axis)*.001 for axis in grid8(cfg,dims)] if cfg.get('refine8') else None
    if widths:
        volume=np.empty(N)
        for p,i in index.items():volume[i]=widths[0][p[0]]*widths[1][p[1]]*widths[2][p[2]]
    # Turbulent Prandtl number .85; homogenised solid envelopes (W/m/K).
    k=np.empty(N);k[:n]=.026+1204*np.asarray(flow['nut'])/.85
    source=np.zeros(N); groups={}
    for name,cond in dict(cpu=150,gpu=55,psu=4,board=1.5).items():
        ids=[index[p] for p in solids if solids[p]==name]
        if not ids:raise ValueError('Unresolved heat source: '+name)
        groups[name]=ids;k[ids]=cond;source[ids]=cfg['watts'][name]/len(ids)
        if widths:source[ids]=cfg['watts'][name]*volume[ids]/volume[ids].sum()
    # AIO heat crosses the block-to-radiator path once. Approximate the coolant
    # as one well-mixed node with finite link conductance to each outlet cell.
    rows=[];cols=[];vals=[]
    def link(i,j,g):
        rows.extend([i,i,j,j]);cols.extend([i,j,i,j]);vals.extend([g,-g,-g,g])
    surfaces={name:[] for name in groups}
    for p,i in index.items():
        for d in range(3):
            z=list(p);z[d]+=1;j=index.get(tuple(z))
            if j is None:continue
            if i>=n and j>=n and solids[p]!=solids[tuple(z)]:continue
            if widths:
                left=widths[d][p[d]];right=widths[d][z[d]];face=volume[i]/left
                link(i,j,2*face/(left/k[i]+right/k[j]))
            else:
                face=area[d];link(i,j,2*face/(h[d]*(1/k[i]+1/k[j])))
            if (i<n)!=(j<n):surfaces[solids[p if i>=n else tuple(z)]].append((i,j,face))
    # Sub-grid fins: couple the additional area to adjacent fluid cells. The
    # 34 W/m²K film coefficient is a design assumption shared with engineering.js.
    for name,area_eff in cfg.get('finArea',{}).items():
        exposed=sum(a for _,_,a in surfaces[name]);extra=max(0,area_eff-exposed)
        for i,j,a in surfaces[name]:link(i,j,34*extra*a/exposed)
    rad=[]
    for idx,f in enumerate(cfg['fans']):
        if f['rad']:
            a,size=flow['ranges']['fan'+str(idx)];rad.extend(flow['faces'][x][0] for x in range(a,a+size))
    if rad:
        source=np.append(source,0.)
        if widths:
            total=volume[groups['cpu']].sum()
            for i in groups['cpu']:link(i,N,20*volume[i]/total)
            by_id=list(air);weights=[volume[i]/widths[1][by_id[i][1]] for i in rad]
            for i,w in zip(rad,weights):link(i,N,35*w/sum(weights))
        else:
            for i in groups['cpu']:link(i,N,20/len(groups['cpu']))
            for i in rad:link(i,N,35/len(rad))
    out=np.zeros(n);inc=np.zeros(n);balance=np.zeros(n)
    for (i,j,_),q in zip(flow['faces'],flow['phi'],strict=True):
        balance[i]+=q
        if j<0:
            out[i]+=max(q,0);inc[i]+=max(-q,0)
            if q>0:rows.append(i);cols.append(i);vals.append(1204*q)
        else:
            balance[j]-=q;up=i if q>=0 else j
            rows.extend([i,j]);cols.extend([up,up]);vals.extend([1204*q,-1204*q])
    A=coo_matrix((vals,(rows,cols)),shape=(len(source),)*2).tocsc()
    T=spsolve(A,source,permc_spec='MMD_AT_PLUS_A')
    if not np.all(np.isfinite(T)) or not out.sum() or not inc.sum():raise ValueError('Invalid thermal solution')
    report.update(dims=dims,total_cells=N,in_m3s=float(inc.sum()),out_m3s=float(out.sum()),
        imbalance=float(abs(inc.sum()-out.sum())/inc.sum()),max_local_m3s=float(max(abs(balance))),
        heat_W=float(source.sum()),out_W=float(1204*out@T[:n]),max_energy_residual_W=float(max(abs(A@T-source))),
        solid_avg_C={name:float(cfg['room']+T[ids].mean()) for name,ids in groups.items()},
        outlet_C=float(cfg['room']+out@T[:n]/out.sum()),inlet_C=cfg['room'])
    if widths:
        report['solid_avg_C']={name:float(cfg['room']+np.average(T[ids],weights=volume[ids])) for name,ids in groups.items()}
    return report,T[:N]+cfg['room'],index


def replay(folder):
    """Recompute a V6 thermal archive directly from its compressed solver output."""
    cfg=json.loads((folder/'input.json').read_bytes())
    saved=json.loads((folder/'result.json').read_bytes())
    raw=gzip.decompress((folder/'flux.json.gz').read_bytes())
    log=gzip.decompress((folder/'log.simpleFoam.gz').read_bytes())
    if hashlib.sha256(raw).hexdigest()!=saved['flux_sha256'] or hashlib.sha256(log).hexdigest()!=saved['log_sha256']:
        raise ValueError('Archive checksum mismatch')
    result,T,index=thermal(cfg,json.loads(raw))
    for key,value in result.items():
        if isinstance(value,dict):
            if value.keys()!=saved[key].keys():raise ValueError(key)
            for name,v in value.items():np.testing.assert_allclose(v,saved[key][name],rtol=1e-8,atol=1e-9)
        elif isinstance(value,str):
            if value!=saved[key]:raise ValueError(key)
        else:np.testing.assert_allclose(value,saved[key],rtol=1e-8,atol=1e-9)
    x,y,z=result['dims'];plane=int(.63*z)
    expected=np.loadtxt(folder/'slice.csv',delimiter=',')
    actual=[[T[index[i,j,plane]] for i in range(x)] for j in reversed(range(y))]
    np.testing.assert_allclose(actual,expected,rtol=0,atol=5.01e-6)
    print(folder.name, 'thermal replay OK:', result['out_W'], 'W')


def archive(folder,destination):
    cfg=json.loads((folder/'input.json').read_bytes());flow=json.loads((folder/'flux.json').read_bytes())
    report,T,index=thermal(cfg,flow);text=(folder/'log.simpleFoam').read_text()
    if hashlib.sha256((folder/'log.simpleFoam').read_bytes()).hexdigest()!=report['log_sha256']:raise ValueError('Log mismatch')
    report['flux_sha256']=hashlib.sha256((folder/'flux.json').read_bytes()).hexdigest()
    destination.mkdir(parents=True,exist_ok=True)
    for key in ('log.simpleFoam','flux.json'):
        (destination/(key+'.gz')).write_bytes(gzip.compress((folder/key).read_bytes(),mtime=0))
    for key in ('input.json','log.checkMesh'):shutil.copyfile(folder/key,destination/key)
    (destination/'last-step.txt').write_text(text[text.rfind('\nTime = ')+1:])
    fields=['p','Ux','Uy','Uz','k','omega']
    traces=[re.findall('Solving for '+k+', Initial residual = ([^,]+)',text) for k in fields]
    if any(len(trace)!=report['steps'] for trace in traces):raise ValueError('Residual history mismatch')
    with (destination/'residuals.csv').open('w') as out:
        print('iteration',*fields,sep=',',file=out)
        for i,row in enumerate(zip(*traces),1):print(i,*row,sep=',',file=out)
    (destination/'result.json').write_text(json.dumps(report,indent=2,allow_nan=False))
    x,y,z=report['dims'];plane=int(.63*z)
    np.savetxt(destination/'slice.csv',[[T[index[i,j,plane]] for i in range(x)] for j in reversed(range(y))],fmt='%.5f',delimiter=',')
    print(report)

if __name__=='__main__':
    if len(sys.argv)>=3 and sys.argv[1]=='--replay':
        for arg in sys.argv[2:]:replay(Path(arg))
    elif len(sys.argv)==3:archive(Path(sys.argv[1]),Path(sys.argv[2]))
    else:raise SystemExit('case6_heat.py RUN OUTPUT | --replay ARCHIVE [ARCHIVE ...]')
