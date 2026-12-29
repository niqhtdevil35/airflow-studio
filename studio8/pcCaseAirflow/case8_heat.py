"""Postprocess diagnostic data using the Windows SciPy environment."""
import json,gzip,sys,hashlib
from pathlib import Path
from case6_heat import thermal
from case6 import cells,grid8
from case8 import residuals

def summarize(folder):
    d=json.loads((folder/'diagnostic.json').read_bytes())
    cfg=json.loads((folder/'input.json').read_bytes())
    raw=gzip.decompress((folder/'flux.json.gz').read_bytes());flow=json.loads(raw)
    log=gzip.decompress((folder/'log.simpleFoam.gz').read_bytes())
    if hashlib.sha256(log).hexdigest()!=flow['report']['log_sha256']:raise ValueError('Log hash')
    d['last200'],d['converged']=residuals(log.decode(),d['steps'])
    d['flux_sha256']=hashlib.sha256(raw).hexdigest()
    if d['heat_W']:
        result,T,index=thermal(cfg,flow)
        d.update(out_W=result['out_W'],heatError=abs(result['out_W']/d['heat_W']-1),blocks_C=result['solid_avg_C'],outlet_C=result['outlet_C'],room_C=cfg['room'])
        dims,h,air,solids=cells(cfg,d['grid']);gpu=cfg['blocks']['gpu']
        axes=grid8(cfg,dims) if cfg.get('refine8') else [[j*dx for j in range(n+1)] for n,dx in zip(dims,h)]
        y=gpu['p'][1]-gpu['size'][1]/2-15
        flux=energy=0
        pos=list(air)
        for (i,j,axis),q in zip(flow['faces'],flow['phi'],strict=True):
            if j<0 or axis!=1 or q<=0:continue
            p=pos[i];x=[(ax[v]+ax[v+1])/2 for ax,v in zip(axes,p)]
            if x[1]<=y<(axes[1][p[1]+1]+axes[1][p[1]+2])/2 and all(abs(x[t]-gpu['p'][t])<gpu['size'][t]/2 for t in (0,2)):
                flux+=q;energy+=q*T[i]
        d.update(gpuIntake_C=energy/flux if flux else None,gpuIntake_m3s=flux)
    d['passed']=d['converged'] and d['meshOK'] and d['massError']<=.001 and d.get('heatError',0)<=.01
    (folder/'summary.json').write_text(json.dumps(d,allow_nan=False,indent=2))
    print(folder.name,d['passed'],max(d['last200'].values()),d.get('blocks_C',{}).get('gpu'),d.get('gpuIntake_C'),d.get('heatError'),flush=True)
    return d

if __name__=='__main__':
    for name in sys.argv[1:]:summarize(Path(name))
