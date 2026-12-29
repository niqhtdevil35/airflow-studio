"""Reduce LIAN LI O11D EVO RGB STEP (CATIA export 2024-02-06) to an offline preview.
Usage: python step_case.py path/to/model.stp. Requires cadquery-ocp-novtk 8, numpy, fast-simplification.
"""
from pathlib import Path
import sys, json, base64, hashlib
import numpy as np
import fast_simplification as simplifier


def solids(path):
    from OCP.STEPControl import STEPControl_Reader
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopAbs import TopAbs_SOLID, TopAbs_FACE, TopAbs_REVERSED
    from OCP.TopoDS import TopoDS
    from OCP.TopLoc import TopLoc_Location
    from OCP.BRep import BRep_Tool
    from OCP.BRepMesh import BRepMesh_IncrementalMesh

    def parts(shape, kind):
        it = TopExp_Explorer(shape, kind)
        while it.More():
            yield it.Current()
            it.Next()

    reader = STEPControl_Reader()
    reader.ReadFile(str(path))
    reader.TransferRoots()
    shape = reader.OneShape()
    BRepMesh_IncrementalMesh(shape, .45, False, .52, True)
    from OCP.BRepAdaptor import BRepAdaptor_Surface
    from OCP.GeomAbs import GeomAbs_Cylinder
    rails = {}
    for index,body in enumerate(parts(shape, TopAbs_SOLID)):
        verts, faces = [], []
        for face in parts(body, TopAbs_FACE):
            axis = {10:2, 86:0, 129:1, 131:1}.get(index)
            if axis is not None:
                surface = BRepAdaptor_Surface(TopoDS.Face(face))
                if surface.GetType() == GeomAbs_Cylinder:
                    cylinder = surface.Cylinder()
                    dx,dy,dz = cylinder.Axis().Direction().Coord()
                    x,y,z = cylinder.Location().Coord()
                    if 2.1 <= cylinder.Radius() <= 2.6 and abs((-dz,dy,dx)[axis]) > .999:
                        p = (236.5-z, y+17.5, x+136)
                        rails.setdefault(index,set()).add(tuple(round(v,3) for i,v in enumerate(p) if i!=axis))
            loc = TopLoc_Location()
            t = BRep_Tool.Triangulation_s(TopoDS.Face(face), loc)
            if t is None:
                continue
            tr, n = loc.Transformation(), len(verts) - 1
            verts.extend(t.Node(i).Transformed(tr).Coord() for i in range(1, t.NbNodes()+1))
            for i in range(1, t.NbTriangles()+1):
                a, b, c = t.Triangle(i).Get()
                faces.append((a+n, c+n, b+n) if face.Orientation() == TopAbs_REVERSED else (a+n, b+n, c+n))
        if faces:
            yield np.array(verts), np.array(faces)
    for index, points in rails.items():
        print('Slot endpoints',index,sorted(points))


def bounded_surface(source, triangles, target, axes, offset, audit, index, group):
    # Collapse errors can put a vertex outside its own part. Use each retained
    # solid's unmodified tessellation, including projections behind the rear wall.
    def transform(v):
        return np.column_stack([np.sign(a)*v[:,abs(a)-1] for a in axes])+offset
    bounds=np.sort(transform(np.array([source.min(0),source.max(0)])),axis=0)
    lo,hi=bounds
    vertices,idx=np.unique(source.round(4),axis=0,return_inverse=True)
    faces=idx.flatten()[triangles].astype('int32')
    previous=None
    while True:
        v,f=(simplifier.simplify(vertices,faces,target_count=target) if target<len(faces) else (vertices,faces))
        v=transform(v)
        if previous is None:
            previous=(np.rint(np.array([v.min(0),v.max(0)])*50)/50).tolist()
        q = np.rint(np.clip(v,lo,hi)*50).astype(np.int64)
        a,b,c = q[f].transpose(1,0,2)
        keep = np.any(np.cross(b-a,c-a)!=0,axis=1)
        used, inverse = np.unique(f[keep],return_inverse=True)
        points = q[used]/50
        # Recover missing features by retaining more source triangles. Never
        # stretch a collapsed part to force agreement with its original extent.
        if len(used) and np.all(points.min(0)<=lo+.49) and np.all(points.max(0)>=hi-.49):
            break
        if target>=len(faces):
            raise ValueError(f'Cannot retain bounds of body {index}')
        target=int(target*1.6)
    if np.any(points<lo-.0100001) or np.any(points>hi+.0100001):
        raise ValueError(f'Out of bounds: {index}')
    if audit is not None:
        audit.append(dict(body=index, group=group, vertices=len(used), faces=int(keep.sum()),
                          source_mm=np.array(bounds).round(7).tolist(),
                          previous_mm=previous,
                          removed_faces=int((~keep).sum())))
    return points,inverse.reshape(-1,3)


def reduce_case(bodies, path, audit=None):
    if (hashlib.sha256(path.read_bytes()).hexdigest()!='dc0e5c9f3eadaacc53e9b97ec25816f9b54914108337e654608d58e4ed255540'
            or len(bodies) != 257 or not np.allclose(np.ptp(bodies[230][0],axis=0),[4.2,443.6,473.9],atol=.3)):
        raise ValueError('Unexpected CAD revision or part order')
    groups = {}
    for i,(v,f) in enumerate(bodies):
        group = 'glass' if i==230 else 'front' if i==232 else 'light' if i in [165,166,169,170] else 'edge' if i in [77,79,80,81,83,84,87,153,154,159,160,178,186,222] else 'steel' if i in [0,52,86,123,130,141,144] else 'trim'
        if 14<=i<=51: group='drivePlates'
        if i==178: group='roofMesh'
        span = np.ptp(v,axis=0).max()
        if span < 8: continue
        target=max(36,int(len(f)*(.21 if span>150 else .08 if span>45 else .008)))
        groups.setdefault(group,[]).append(bounded_surface(v,f,target,[-3,2,1],[236.5,17.5,136],audit,i,group))
    encode=lambda a:base64.b64encode(a.tobytes()).decode()
    data={'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'groups':{}}
    for group,items in groups.items():
        vertices,faces=[],[]
        n=0
        for v,f in items:
            vertices.append(v);faces.append(f+n);n+=len(v)
        if n>65535:raise ValueError('Split material group')
        print(group,n,sum(len(f) for f in faces))
        data['groups'][group]=[encode(np.rint(np.vstack(vertices)*50).astype('<i2')),encode(np.vstack(faces).astype('<u2'))]
    return data


if __name__=='__main__':
    path=Path(sys.argv[1]); data=reduce_case(list(solids(path)),path)
    Path(__file__).with_name('Database').joinpath('o11.json').write_text(json.dumps(data),encoding='utf8')
