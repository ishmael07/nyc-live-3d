"""A dressed person in the making: the body, what is worn on it, poses to look at it, what nobody can see is taken away, the finished folder (contract: format of ../raw.py, see README of this folder in the first lines of make.py)."""
import json, os, shutil, numpy as np
from scipy.spatial import cKDTree
from kit import *; from drape import four, neighbours; from finish import simplify
STAND = dict(arm=13, elbow=18)

def turns(**k):
    """Turns for pose(): name of the bone (spaces as _) = (degrees round the axis from his right to his left, round the axis front to back, round the vertical)"""
    return {n.replace('_', ' '): rot([0, 0, 1], v[2]) @ rot([0, 1, 0], v[1]) @ rot([1, 0, 0], v[0]) for n, v in k.items()}
POSES = {                                                                         # legs swing forward with negative degrees, knees bend with positive ones
    'stride': dict(arm=8, elbow=25, fwd=-24, fwdR=24, turn=turns(L_Thigh=(-32, 0, 0), L_Calf=(6, 0, 0), R_Thigh=(22, 0, 0), R_Calf=(26, 0, 0))),
    'other': dict(arm=8, elbow=25, fwd=24, fwdR=-24, turn=turns(R_Thigh=(-32, 0, 0), R_Calf=(6, 0, 0), L_Thigh=(22, 0, 0), L_Calf=(26, 0, 0))),
    'up': dict(arm=150, elbow=20, armR=100, elbowR=35), 'sit': dict(arm=10, elbow=60, fwd=22, turn=turns(L_Thigh=(-86, 0, 0), L_Calf=(88, 0, 0), R_Thigh=(-86, 0, 0), R_Calf=(88, 0, 0))),
    'look': dict(arm=11, elbow=45, elbowR=95, fwd=12, fwdR=20, turn=turns(Neck=(0, 0, 22), Head=(-6, 0, 38), Spine2=(6, 0, 10))), 'phone': dict(arm=14, elbow=100, fwd=26, armR=9, elbowR=12, fwdR=0, turn=turns(Neck=(14, 0, 0), Head=(16, 0, 0)))}

def visible(P, F, UV, M, mat, sides=120, W=700, up=-.75, cull=0, box=None):
    """Pixels in which each triangle is seen, from sides views all round (up: least height of the eye, -1 = also from right below)."""
    V = f32(ring(sides, up)); lo, hi = box or (P.min(0), P.max(0)); mid = f32((lo + hi) / 2); R = float(np.linalg.norm(hi - lo) / 2 + .01); hit = np.zeros(len(F), I32); P, F = f32(P), i32(F); UV, M = f32(UV), i32(M); lib().seen(len(F), ptr(F), ptr(UV), ptr(M), mat, len(P), ptr(P), len(V), ptr(V), ptr(mid), ctypes.c_float(R), W, cull, ptr(hit)); return hit

def skirt(W, X, at, sleeve, top=1.02, full=.88, wide=.13, leg0=1.0, leg1=.62, most=.95, knee=(.50, .25), calf=.5, sides=.30):
    """Long coats follow the thighs: his left half the left one, the middle both half and half; the hips lead at the top. The sides follow less, so that they hang down beside the thighs of somebody who sits.
    sleeve: 0 .. 1 how much a point belongs to an arm."""
    z = X[:, 2]; k = smooth(top, full, z) * (1 - sleeve); m = most * (1 - sides * smooth(.12, .30, np.abs(X[:, 0])) * smooth(.12, 0, X[:, 1])); l = smooth(leg0, leg1, z) * m; s = smooth(-wide, wide, X[:, 0]); c = smooth(knee[0], knee[1], z) * calf; S = np.zeros_like(W); S[:, at['Pelvis']] = 1 - l
    for n, q in (('L', s), ('R', 1 - s)): S[:, at[n + ' Thigh']] = l * q * (1 - c); S[:, at[n + ' Calf']] = l * q * c
    return W * (1 - k)[:, None] + S * k[:, None]

def deepen(m, by=(0, .014), z=(1.02, .85)):
    """The lining of a coat is a coarser net than its outside; where a skirt turns in a stride it would come through. Below the hips it goes deeper in; its edge stays at the rim."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(m.P); e = np.concatenate([m.F[:, :2], m.F[:, 1:]]); c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1]; lo, hi = np.full((c.max() + 1, 3), 9.0), np.full((c.max() + 1, 3), -9.0); np.minimum.at(lo, c, m.P); np.maximum.at(hi, c, m.P); big = (hi - lo).max(1)[c] > .10      # not the buttons
    T = cKDTree(m.P); d, j = T.query(m.P, k=24, distance_upper_bound=.020); ok = np.isfinite(d); j = np.where(ok, j, 0); opp = ok & ((m.N[j] * m.N[:, None]).sum(-1) < -.90) & (j < np.arange(n)[:, None]) & big[j]; inner = opp.any(1) & big      # the outside comes first in the net
    if not inner.any(): return m
    edge = T.query(m.P[inner], k=8, distance_upper_bound=1e-4); near = (np.isfinite(edge[0]) & ~np.append(inner, False)[np.where(np.isfinite(edge[0]), edge[1], n)]).any(1); X = m.P[inner]; far = cKDTree(X[near]).query(X)[0] if near.any() else np.full(len(X), 1.0); m.P = m.P.copy(); m.P[inner] = X + m.N[inner] * ((by[0] + (by[1] - by[0]) * smooth(*z, X[:, 2])) * smooth(.003, .04, far))[:, None]; m.inner = inner; return m
def lap(m, at, share=1.0):
    """How much of the thighs' turn the front of a long coat follows: with less than all of it the coat lies on the lap of somebody who sits."""
    if share >= 1: return m
    ids = [at[f'{a} {b}'] for a in 'LR' for b in ('Thigh', 'Calf')]; k = share + (1 - share) * smooth(-.06, .06, m.P[:, 1]); w = m.W[:, ids]; m.W = m.W.copy(); m.W[:, ids] = w * k[:, None]; m.W[:, at['Pelvis']] += w.sum(1) * (1 - k); return m

class Look:
    def __init__(s, name, person, stand=None):
        s.name = name; s.p = p = person if isinstance(person, Person) else Person(person); s.A = pose(p, **(stand or STAND)); s.X, s.N = skin(p.P, p.BI, p.BW, s.A, p.N); s.parts = []; s.pics = {}; s.small = {}; s.keep = np.ones(len(p.F), bool); s.skipmat = {}; s.deep = None
    def wear(s, mat, mesh, color=None, normal=None, orm=None, cut=0, W4=None):
        """mesh: finish.Mesh in the standing pose with weights for all bones; pictures once per material."""
        bi, bw = four(mesh.W); s.parts.append((mat, mesh.P, mesh.N, mesh.F, mesh.UV, bi, bw, getattr(mesh, 'outer', 0)))
        if color is not None: s.pics[mat] = (color, normal, orm); s.small[mat] = cut
        return s
    def all(s, pose_=None, body=True, only=None):
        """Everything as it is in a pose (None = standing): [(P, F, N, UV, M, mats)]"""
        p = s.p; A = s.A if pose_ is None else pose(p, **POSES[pose_]) if isinstance(pose_, str) else pose_; out = []
        if body: X, N = skin(p.P, p.BI, p.BW, A, p.N); k = s.keep; out.append((X, p.F[k], N, p.UV, p.M[k], dress_mats(p)))
        for mat, P, N, F, UV, bi, bw, _ in s.parts:
            X, n = (P, N) if pose_ is None else skin(*[unskin(P, bi, bw, s.A, N)[i] if i == 0 else None for i in (0,)], bi, bw, A, unskin(P, bi, bw, s.A, N)[1]); c, nn, o = s.pics[mat]; out.append((X, F, n, UV, np.zeros(len(F), int), [material(half(c, 1024), None if nn is None else half(nn, 1024), None if o is None else half(o, 1024), cut=s.small.get(mat, 0), rough=.8)]))
        return out
    def solid(s, skip=()):
        """Body and all that is worn so far as one net with weights for all bones, standing."""
        p = s.p; W0 = np.zeros((len(p.P), len(p.bones)), F32); np.add.at(W0, (np.arange(len(p.P))[:, None], p.BI), p.BW); op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); X, F, W = [s.X], [p.F[s.keep & ~op]], [W0]; k = len(s.X)
        for mat, P, N, f, UV, bi, bw, _ in s.parts:
            if mat in skip: continue
            w = np.zeros((len(P), len(p.bones)), F32); np.add.at(w, (np.arange(len(P))[:, None], bi.astype(int)), bw); X.append(P); F.append(f + k); W.append(w); k += len(P)
        return np.concatenate(X), np.concatenate(F), np.concatenate(W)
    def field(s, lo, hi, h=.005, skip=(), width=.05):
        """Distance to body and clothes in a box around a place."""
        from hull import Grid
        P, F, _ = s.solid(skip); a, b = P[F].min(1), P[F].max(1); ok = ((b > np.array(lo) - .05) & (a < np.array(hi) + .05)).all(1); g = Grid(lo, hi, h); D, _ = g.band(P, F[ok], width); return g, D
    def scene(s, pose_=None, sides=48, **k):
        sc = Scene()
        for P, F, N, UV, M, m in s.all(pose_): sc.add(P, F, N, UV, M, m)
        return sc.bake(sides=sides, **k)
    def tuck(s, mats_=('coat',), depth=.013, hem=None):
        """Bodies differ: what is worn under the coat is pulled in from the middle of each limb until it lies inside (hands, neck and head stay). hem: the coat ends there; the thighs above it become slimmer, so that they do not come through in a stride."""
        p = s.p; b = p.bones; n = len(p.P); mine = np.zeros(n, bool); mine[p.F[np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'body'])]] = True; hand = (p.BW * np.isin(p.BI, [i for i, k in enumerate(b) if 'Hand' in k or 'Finger' in k])).sum(1) > .30; todo = mine & ~hand; X = s.X.copy(); at = lambda k: s.A[p.at[k]][:, :3] @ p.J[p.at[k]] + s.A[p.at[k]][:, 3]
        if hem and hem < .75:
            for a in 'LR': h, k = at(f'{a} Thigh'), at(f'{a} Calf'); w = np.isin(p.BI, [p.at[f'{a} Thigh'], p.at[f'{a} Calf']]); w = (p.BW * w).sum(1) * smooth(hem + .05, hem + .20, X[:, 2]) * smooth(h[2] + .02, h[2] - .10, X[:, 2]); f = np.clip((h[2] - X[:, 2]) / (h[2] - k[2]), 0, 1.3)[:, None]; q = h + (k - h) * f; X = X + (q - X) * (w * .24)[:, None] * [1, 1, 0]
        lead = np.array(b)[p.BI[np.arange(n), p.BW.argmax(1)]]; line = np.array([at(k) for k in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head')]); o = np.argsort(line[:, 2]); Q = np.stack([np.interp(X[:, 2], line[o, 2], line[o, i]) for i in (0, 1)] + [X[:, 2]], 1)
        for a in 'LR':
            for k, e in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot')): m = lead == f'{a} {k}'; u, v = at(f'{a} {k}'), at(f'{a} {e}') - at(f'{a} {k}'); t = np.clip((X[m] - u) @ v / (v @ v), 0 if k[0] != 'T' else -.1, 1); Q[m] = u + v * t[:, None]
            u, v = at(f'{a} Forearm'), at(f'{a} Hand') - at(f'{a} Forearm'); C = [q[1][np.isin(q[5][np.arange(len(q[1])), q[6].argmax(1)], [p.at[f'{a} Forearm'], p.at[f'{a} Hand']])] for q in s.parts if q[0] in mats_]; C = np.concatenate(C) if C else np.zeros((0, 3))
            if len(C): end = ((C - u) @ v / (v @ v)).max() - .03; t = (X - u) @ v / (v @ v); m = mine & hand & np.char.startswith(lead, a + ' ') & (t < end); todo |= m; Q[m] = u + v * t[m, None]      # wrists and cuffs of a shirt as far as the sleeve goes
        for mat, P, N, F, UV, bi, bw, outer in [q for q in s.parts if q[0] in mats_]:
            f = F[:outer] if outer else F; lo, hi = P[f].min((0, 1)), P[f].max((0, 1)); i = np.nonzero(todo & (X > lo - .03).all(1) & (X < hi + .03).all(1))[0]; d = X[i] - Q[i]; r = np.linalg.norm(d, axis=1); d /= np.maximum(r, 1e-6)[:, None]; hit = rays(P, f, Q[i], d, .30); go = (hit < .30) & (r > hit - depth); X[i[go]] = Q[i[go]] + d[go] * np.maximum(hit[go] - depth, .004)[:, None]
            T = p.F[mine[p.F].all(1)]; T = T[todo[T].all(1)]; B = np.array([[.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3] * 3, [.66, .17, .17], [.17, .66, .17], [.17, .17, .66]])
            for _ in range(4):                                                      # the middle of a large triangle may still come through where the cloth is hollow
                c, e = [np.einsum('ij,kjl->kil', B, a[T]).reshape(-1, 3) for a in (Q, X)]; e = e - c; r2 = np.maximum(np.linalg.norm(e, axis=1), 1e-6); h2 = rays(P, f, c, e / r2[:, None], .30); over = np.where(h2 < .30, r2 - h2 + depth * .6, 0).reshape(len(T), -1).max(1); bad = over > 0
                if not bad.any(): break
                pull = np.zeros(n); np.maximum.at(pull, T[bad].ravel(), np.repeat(over[bad], 3)); m = pull > 0; e = X[m] - Q[m]; r2 = np.maximum(np.linalg.norm(e, axis=1), 1e-6); X[m] = Q[m] + e * (np.maximum(r2 - pull[m], .004) / r2)[:, None]
            d = X[i] - Q[i]; r = np.linalg.norm(d, axis=1); d /= np.maximum(r, 1e-6)[:, None]
            s.deep = X.copy() if s.deep is None else s.deep; j = i[hit < .30]; s.deep[j] = X[j] - (d * np.minimum(.012, r * .5)[:, None])[hit < .30]
        if s.deep is not None:                                                     # a collar of his own that stands wider than the one of the coat comes in under it (not in front, where the coat is open)
            from extras import Neck; k = Neck(s, mats_); Z = np.linspace(k.z - .10, k.z + .11, 106); A = np.arange(-180, 180, 3.0); C = np.stack([k.cin.at(np.full(len(Z), a), Z) for a in A]); ok = np.isfinite(C) & (C < .16); e = len(Z) - 1 - ok[:, ::-1].argmax(1); has = ok.any(1); rim = np.array([np.nanmin(np.where(ok[i], C[i], np.nan)[max(0, e[i] - 3):e[i] + 1]) if has[i] else 9.0 for i in range(len(A))]); high = np.where(has, Z[e], 9.0); q = X - [0, k.y, 0]; a = np.degrees(np.arctan2(q[:, 0], -q[:, 1])); r = np.hypot(q[:, 0], q[:, 1]); j = np.round((a + 180) / 3).astype(int) % len(A); lim = np.minimum(rim, np.minimum(np.roll(rim, 1), np.roll(rim, -1)))[j] - .009; m = todo & (np.abs(a) > 48) & (X[:, 2] > high[j] - .014) & (X[:, 2] < high[j] + .05) & (r > lim) & (r < .17); f = np.maximum(lim, .045) / np.maximum(r, 1e-6)
            X[m, 0] *= f[m]; X[m, 1] = k.y + (X[m, 1] - k.y) * f[m]; s.deep[m] = X[m]
        s.X = X; p.P = p.P.copy(); p.P[todo] = unskin(X[todo], p.BI[todo], p.BW[todo], s.A); p.q['P'] = p.P; s.deep = None if s.deep is None else np.where(todo[:, None], unskin(s.deep, p.BI, p.BW, s.A), p.P); return s
    def hide(s, poses=('stride', 'other', 'up', 'look'), sides=110, margin=1, reach=.10, up=-.42, skip=None):
        """Takes away triangles of the body that nobody sees: neither standing nor, not farther than reach from the seen ones, in other poses. margin: so many rings around the seen ones stay. skip: triangles that go in any case (hair under a hat)."""
        p = s.p; s.keep = np.ones(len(p.F), bool) if skip is None else ~skip; k0 = np.nonzero(s.keep)[0]; mid = s.X[p.F].mean(1); near = None; P0 = p.P
        if s.deep is not None: p.P = s.deep                                       # looked at a little deeper than it lies: what would be seen only because it comes through the cloth goes as well
        for q in (None, *poses):
            L = s.all(q); k = 0; P, F, UV, M, mt = [], [], [], [], []
            for x, f, _, u, m, ms in L: P.append(x); F.append(f + k); UV.append(u); M.append(m + len(mt)); mt += ms; k += len(x)
            h = np.zeros(len(p.F), bool); h[k0] = visible(np.concatenate(P), np.concatenate(F), np.concatenate(UV), np.concatenate(M), mats(mt), sides, up=up)[:len(k0)] > 0
            if near is None: ok = h; near = cKDTree(mid[h]).query(mid)[0] < reach
            ok |= h & near
        p.P = P0
        _, w = np.unique(np.round(p.P, 5), axis=0, return_inverse=True); w = w.ravel()
        for _ in range(margin): v = np.zeros(w.max() + 1, bool); v[w[p.F[ok]]] = True; ok |= v[w[p.F]].any(1)
        s.keep &= ok; return s
    def arrays(s):
        """As in raw.py, in the bind pose of the library."""
        p = s.p; q = p.q; P, N, UV, F, M, BI, BW = [p.P], [p.N], [p.UV], [p.F[s.keep]], [p.M[s.keep]], [p.BI], [p.BW]; k = len(p.P); mats_ = list(q['mats'])
        for mat, x, n, f, uv, bi, bw, _ in s.parts:
            if mat not in mats_: mats_.append(mat)
            a, b = unskin(x, bi, bw, s.A, n); P.append(a); N.append(b); UV.append(uv); F.append(f + k); M.append(np.full(len(f), mats_.index(mat))); BI.append(bi); BW.append(bw); k += len(x)
        P, N, UV, F, M, BI, BW = [np.concatenate(a) for a in (P, N, UV, F, M, BI, BW)]; u, i = np.unique(F, return_inverse=True); F = i.reshape(-1, 3); old = u[u < len(p.P)]; D = np.zeros((len(q['D']), len(u), 3), 'f2'); D[:, :len(old)] = q['D'][:, old]; V = np.concatenate([q['V'][old], q['V'].max() + 1 + np.arange(len(u) - len(old))])
        return dict(P=P[u].astype('f4'), N=N[u].astype('f4'), UV=UV[u].astype('f4'), F=F.astype('i4'), M=M.astype('i4'), V=V.astype('i4'), BI=BI[u].astype('u1'), BW=BW[u].astype('f4'), bones=q['bones'], up=q['up'], J=q['J'], R=q['R'], mats=np.array(mats_), name=np.array(s.name), shapes=q['shapes'], D=D)
    def save(s, tags, tint=None, cloth=None, season=('winter',), base=None, note=None, **more):
        """Writes the folder under a temporary name and renames it when it is complete."""
        a = s.arrays(); t = f'{OUT}/.{s.name}.tmp'; shutil.rmtree(t, ignore_errors=True); os.makedirs(t); np.savez_compressed(f'{t}/person.npz', **a); mean = {}
        for m, (c, n, o) in s.pics.items():
            Image.fromarray(c).save(f'{t}/{m}_color.png', compress_level=6)
            if n is not None: Image.fromarray(n).save(f'{t}/{m}_normal.png', compress_level=6)
            if o is not None: Image.fromarray(o).save(f'{t}/{m}_orm.png', compress_level=6)
            uv = a['UV'][a['F'][a['M'] == list(a['mats']).index(m)]].mean(1); h, w = c.shape[:2]; px = c[((1 - uv[:, 1]) * h).astype(int).clip(0, h - 1), (uv[:, 0] * w).astype(int).clip(0, w - 1), :3]; mean[m] = '#%02x%02x%02x' % tuple(int(v) for v in np.median(px, 0))
        for m, (o, k) in getattr(s.p, 'other', {}).items():                       # pictures of somebody else's legs
            for kind in ('color', 'normal', 'specular'):
                f = f'{o.dir}/Textures/{o.mats[k]}_{kind}.tga'
                if os.path.exists(f): Image.open(f).convert('RGB').save(f'{t}/{s.p.mats[m]}_{kind}.png', compress_level=6)
        for (m, kind), c in getattr(s.p, 'mine', {}).items(): Image.fromarray(c).save(f'{t}/{s.p.mats[m]}_{kind}.png', compress_level=6)      # what was dyed takes the place of the library's picture
        tint = {k: v or [mean[k]] for k, v in (tint or {}).items() if v or k in mean}; [tint.setdefault(k, [mean[k]]) for k in ('coat', 'hat', 'scarf', 'bag') if k in mean]      # what comes in one colour only says so: the page would choose one from its own lists
        info = dict(base=base or s.p.name, build=s.p.build, season=list(season), tags=dict(female=s.p.build == 'f', **tags), tint=tint or {}, cloth=cloth or {}, mean=mean, alpha=[m for m, v in s.small.items() if v], triangles={str(m): int((a['M'] == i).sum()) for i, m in enumerate(a['mats'])}, **({'note': note} if note else {}), **more); json.dump(info, open(f'{t}/look.json', 'w'), indent=1)
        d = f'{OUT}/{s.name}'; old = f'{OUT}/.{s.name}.old'; shutil.rmtree(old, ignore_errors=True); os.path.exists(d) and os.rename(d, old); os.rename(t, d); shutil.rmtree(old, ignore_errors=True); print(s.name, 'handed over:', len(a['P']), 'points', len(a['F']), 'triangles', info['triangles'], f"{sum(os.path.getsize(f'{d}/{f}') for f in os.listdir(d)) / 1e6:.1f} MB"); return info
def half(a, size):
    k = a.shape[1] // size
    if k <= 1: return a
    h, w = a.shape[:2]; return a[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k, -1).mean((1, 3)).astype(U8)

def sheet(L, path, poses=('stride', 'sit', 'up', 'look'), size=(430, 900), near=True, q=90):
    """The pictures every look has to pass: standing all round, near by, then in the poses."""
    s = L.scene(); a = [shot(s, k, .95, 3.7, 50, size=size) for k in (15, 90, 180, 300)] + ([shot(s, 25, 1.42, 1.5, 50, size=(size[0] * 5 // 4, size[1])), shot(s, 160, 1.3, 1.9, 50, size=(size[0] * 5 // 4, size[1]))] if near else []); b = []
    for p in poses: s = L.scene(p, sides=32); b += [shot(s, k, .95, 3.7, 50, size=size) for k in ((35, 200) if p in ('stride', 'sit') else (20,) if p != 'up' else (0, 180))]
    w = sum(x.shape[1] for x in a); r = np.concatenate(b, 1); f = lambda i: np.concatenate([i, np.zeros((i.shape[0], max(0, max(w, r.shape[1]) - i.shape[1]), 3), U8)], 1); Image.fromarray(np.concatenate([f(np.concatenate(a, 1)), f(r)], 0)).save(path, quality=q)
