"""Takes a person of the Microsoft Rocketbox library (MIT License, https://github.com/microsoft/Microsoft-Rocketbox) out of its FBX file into plain arrays.

    python raw.py <folder of the person> <out.npz> [--faces]      (needs bpy, Blender as a Python module)

In the file, metres, as the person stands in the FBX (looks along -y, his left hand is at +x, z up, arms held out by some 45 degrees):
P points, N normals, UV (v upwards), F triangles, M which material each has, BI and BW four bones and weights, bones their names, up the parent of each, J where each joint is,
R the turn of each bone in the bind pose (3 x 3, columns = its axes), mats names of the materials ('..._body', '..._head', '..._opacity' = hair cards),
with --faces also shapes (names) and D (shape, point, xyz) differences of the face shapes, points that move less than 0.05 mm left at 0."""
import bpy, os, sys, glob, numpy as np

def collect(me, M, mats, weights):
    """Corners with the same place, normal, picture place and material become one point."""
    me.calc_loop_triangles(); nl = len(me.loops); v = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', v); n = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', n); n = n.reshape(-1, 3)
    uv = np.empty(nl * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); t = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', t); m = np.empty(len(me.loop_triangles), 'i4'); me.loop_triangles.foreach_get('material_index', m)
    lm = np.zeros(nl, 'i4'); lm[t] = np.repeat(m, 3); key = np.concatenate([v[:, None], np.rint(n * 200).astype('i4'), np.rint(uv * 20000).astype('i4'), lm[:, None]], 1); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); back = back.ravel()
    p = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3); A = np.array(M); Q = np.linalg.inv(A[:3, :3]).T; N = n[first] @ Q.T
    return {'P': (p @ A[:3, :3].T + A[:3, 3])[v[first]].astype('f4'), 'N': (N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))).astype('f4'), 'UV': uv[first], 'F': back[t].reshape(-1, 3).astype('i4'), 'M': m, 'V': v[first], 'BI': weights[0][v[first]], 'BW': weights[1][v[first]]}

def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=path); O = bpy.context.scene.objects
    arm = next(o for o in O if o.type == 'ARMATURE'); ob = max((o for o in O if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); return arm, ob

def person(folder, faces=False):
    name = os.path.basename(folder.rstrip('/')); arm, ob = load(f'{folder}/Export/{name}.fbx'); B = list(arm.data.bones); no = {b.name: i for i, b in enumerate(B)}; A = np.array(arm.matrix_world); me = ob.data
    nv = len(me.vertices); BI, BW = np.zeros((nv, 4), 'u1'), np.zeros((nv, 4), 'f4'); g = [no.get(q.name, -1) for q in ob.vertex_groups]
    for v in me.vertices:
        w = sorted(((q.weight, g[q.group]) for q in v.groups if g[q.group] >= 0 and q.weight > 0), reverse=True)[:4]; s = sum(q[0] for q in w) or 1
        for k, (x, b) in enumerate(w): BI[v.index, k] = b; BW[v.index, k] = x / s
    o = collect(me, ob.matrix_world, None, (BI, BW)); r = np.array([np.array(arm.matrix_world.to_3x3() @ b.matrix_local.to_3x3()) for b in B]); r /= np.linalg.norm(r, axis=1, keepdims=True)
    o.update(bones=np.array([b.name for b in B]), up=np.array([no[b.parent.name] if b.parent else -1 for b in B], 'i2'), J=np.array([(A @ np.array([*b.head_local, 1]))[:3] for b in B], 'f4'), R=r.astype('f4'), mats=np.array([m.name for m in me.materials]), name=np.array(name))
    f = f'{folder}/Export/{name}_facial.fbx'
    if faces and os.path.exists(f):
        A0 = np.array(ob.matrix_world); p0 = np.empty(nv * 3, 'f4'); me.vertices.foreach_get('co', p0); p0 = p0.reshape(-1, 3) @ A0[:3, :3].T + A0[:3, 3]; _, fo = load(f); K = fo.data.shape_keys.key_blocks; A1 = np.array(fo.matrix_world); q = np.empty(len(fo.data.vertices) * 3, 'f4')
        def points(k): k.data.foreach_get('co', q); return q.reshape(-1, 3) @ A1[:3, :3].T + A1[:3, 3]
        b0 = points(K[0]); same = len(b0) == nv and np.linalg.norm(b0 - p0, axis=1).max() < 1e-3; at = np.arange(nv)
        if not same:                                                            # one of the files has its points in another order: they are found again by their place
            from scipy.spatial import cKDTree
            gap, at = cKDTree(b0).query(p0); print(f'{name}: points of the face file found by place, farthest {gap.max() * 1000:.2f} mm'); same = gap.max() < 3e-3
        if same:
            D = []
            for k in K[1:]: d = (points(k) - b0)[at]; d[np.linalg.norm(d, axis=1) < 5e-5] = 0; D.append(d[o['V']].astype('f2'))
            o.update(shapes=np.array([k.name for k in K[1:]]), D=np.array(D, 'f2'))
    return o

def textures(folder):
    """Name of a material -> its pictures: { 'm006_body': { 'color': path, 'normal': path, 'specular': path } }"""
    T = {}
    for f in sorted(glob.glob(f'{folder}/Textures/*.tga')): n, k = os.path.basename(f)[:-4].rsplit('_', 1); T.setdefault(n, {})[k] = f
    return T

if __name__ == '__main__':
    q = person(sys.argv[1], '--faces' in sys.argv); np.savez_compressed(sys.argv[2], **q); print(q['name'], len(q['P']), 'points', len(q['F']), 'triangles', [f"{m} {int((q['M'] == i).sum())}" for i, m in enumerate(q['mats'])], len(q.get('shapes', [])), 'face shapes', 'height', q['P'][:, 2].max().round(3)); print(textures(sys.argv[1]).keys())
