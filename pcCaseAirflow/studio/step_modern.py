"""Pack manufacturer STP assemblies. Revisions / body order are significant."""
from step_case import solids, np, Path, sys, json, hashlib, base64, bounded_surface

# count, source digest, signed axis order, translation (mm), removable panel, excluded accessories
models = {
 'mini2':(212,'19bcf6e769dabc7fe3b0eefc44e988042e0edbcb0633800c8f9ebe3b86051aee',[-3,2,1],[1.05,287.71,134.8],set(range(189,196)),set()),
 'vm':(159,'598ed7b11a3978c51ea97376e92238f6fd639b127aecbeb91f5c8e0b4384cf49',[3,2,-1],[204.8,194.2,138.2],set(range(13,18)),set(range(18,28))),
 'vmd':(287,'b61854e9f75fcf759ba700b197d868d17a410fd0101c022a978a9945e837cd42',[3,2,-1],[204.8,194.2,138.2],set(range(13,18)),set(range(18,28))),
 'inf217':(318,'fa2deb647721dfbeddb5482c6c6a50f8c318a5683e6eb75bb42e66c64601ae5f',[3,2,-1],[485,2,120.5],{155,156,157,158},set(range(106,116))|set(range(282,294))|set(range(21,25))|set(range(33,37))|set(range(66,93))),
 'sup01':(228,'3dd3eae627823babad11ef5cd8d8d94355dda5cc8e5c9c22feffed7921f7e0fd',[3,2,-1],[238.95,338,105],set(range(10,17)),set(range(52,88))),
 'd207':(148,'46c133b191f4a374ea7743cc24b647f6e6f1b87ba94c0ef7a5cb4209d1d994ff',[3,2,-1],[429.6,8,108.15],{84,85,95,96},set(range(40,62))|set(range(115,139))),
 'v100':(181,'1caa657475f3e00f20d12f9b68fdf6b2a5c3ad6ac16fa572586e3bf3076aeb06',[3,2,-1],[220,14.7,117.75],{156},set(range(39))|set(range(54,76))),
 'xl11':(323,'379e889043be0fe6639fffdcb5b4b07db5a7f54a7ae2b46afee90c3f08e997b0',[-3,2,1],[258,39.4,152],{165},set()),
 'vision':(340,'3b84c9acc89c949245cd5fbd6096c1be82231bea48410fe7a081b8cbe8895b05',[-3,2,1],[239.4,28.7,152],{225,226},set()),
 'compact':(394,'033018b1d5a07d91f44e9c5d74e41477279364371792ab50994267e1d12b6b08',[-3,2,1],[223.2,25,143.85],{316,318},set(range(298,312))),
 'l207':(270,'47fbaa500ff484aa1cb40e80dcab56ad46291ca598cd3ae333e8101008a8a7aa',[3,2,-1],[428.1,8,108.15],{191,192},set(range(218,270))),
 'a3':(150,'aaf664482094d5f179322e00ec87a43b2be103466863fa70145bb98f007e8e96',[3,2,-1],[-218.2,23.56,71.32],{126,127},set()),
 'l217':(458,'13c3a487d6b286c00718efce48856f5039a27a5c4fa13ef778859ed2c0bf43ce',[3,2,-1],[485,2,120.5],{295},set(range(51,232))|{233,234,235,266,267,291,292,421,422,457}|set(range(307,357))|set(range(392,400)))
}

windows={'compact':{325,326,328},'vision':{204,205,215,216},'xl11':{76},'v100':{158},'inf217':{256,257}}
roof_mesh={'l207':{180},'d207':{73},'l217':{455},'v100':{165},'a3':{113},'xl11':{190},'inf217':{265},'sup01':{17,18}}
intake_mesh={'l207':{215},'d207':{114},'l217':{420},'inf217':{274,277},'sup01':{29}}

windows.update(mini2={188},vm={43,66},vmd={43,66})
roof_mesh.update(mini2={62,63,64},vm={1},vmd={1})

def pack(key, path, bodies, audit=None):
    count,digest,axes,offset,panel,skip=models[key]
    if hashlib.sha256(path.read_bytes()).hexdigest()!=digest or len(bodies)!=count:
        raise ValueError('Unrecognised STEP revision: '+key)
    buckets={}
    for i,(v,f) in enumerate(bodies):
        size=np.ptp(v,0).max()
        if size<10 or i in skip: continue
        group='glass' if i in panel else 'front' if i in windows.get(key,()) else 'wood' if key=='l217' and i in [408,409,412,414,416,453,454,456] else 'edge' if size<120 else 'steel' if i%2 else 'trim'
        if i in roof_mesh.get(key,()):group='roofMesh'
        if i in intake_mesh.get(key,()):group='intakeMesh'
        n=max(36,int(len(f)*(.16 if size>180 else .05)))
        buckets.setdefault(group,[]).append(bounded_surface(v,f,n,axes,offset,audit,i,group))
    out=dict(sha256=digest,solids=count,axes=axes,offset=offset,triangles=sum(len(f) for _,f in bodies),groups={})
    encode=lambda a:base64.b64encode(a.tobytes()).decode()
    for k,parts in buckets.items():
        vs=[];fs=[];n=0
        for v,f in parts:
            vs.append(v);fs.append(f+n);n+=len(v)
        if n>65535 or np.abs(np.vstack(vs)).max()>650:raise ValueError(k)
        out['groups'][k]=[encode(np.rint(np.vstack(vs)*50).astype('<i2')),encode(np.vstack(fs).astype('<u2'))]
    print(key,count,sum(len(f) for items in buckets.values() for _,f in items))
    return out

def build(folder,loader=solids):
    result={}
    for k in models:
        path=folder/(k+'.step');result[k]=pack(k,path,list(loader(path)))
    Path(__file__).with_name('Database').joinpath('cases6.json').write_text(json.dumps(result),encoding='utf8')

if __name__=='__main__':build(Path(sys.argv[1]))
