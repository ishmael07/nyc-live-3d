"""Shared by the tailor's scripts: the C parts, the people of the library with their pictures, poses, and quick pictures of what is made.
Folders: WEAR_TMP (compiled parts, looks at the work), WEAR_RAW (people from ../raw.py), WEAR_OUT (finished looks), WEAR_LIB (Assets/Avatars of the Rocketbox library)."""
import ctypes, os, re, subprocess, sys
[os.environ.setdefault(k, '2') for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS')]          # (others want to work, too)
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); SCR = '/tmp/claude-0/s/700453696458/scratchpad'
TMP, RAW, OUT, LIB = (os.environ.get(k, d) for k, d in (('WEAR_TMP', f'{SCR}/lab/scratch-r4-wardrobe'), ('WEAR_RAW', f'{SCR}/r4/raw'), ('WEAR_OUT', f'{SCR}/r4/wear'), ('WEAR_LIB', '/home/user/microsoft/microsoft-rocketbox/Assets/Avatars')))
F32, I32, U8 = np.float32, np.int32, np.uint8

def clib(name):
    src, so = f'{HERE}/{name}.c', f'{TMP}/{name}.so'
    if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(src): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', '-o', so + '.tmp', src, '-lm'], check=True); os.replace(so + '.tmp', so)
    return ctypes.CDLL(so)
def ptr(a): return None if a is None else a.ctypes.data_as(ctypes.c_void_p)
def f32(a): return np.ascontiguousarray(a, F32)
def i32(a): return np.ascontiguousarray(a, I32)
def unit(a): return a / np.maximum(1e-12, np.linalg.norm(a, axis=-1, keepdims=True))
def smooth(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ people
bare = lambda n: re.sub(r'^Bip\d+ ?', '', str(n))
def kept(name, f):
    """An array that takes long to work out, kept in WEAR_TMP (half precision is enough for distances)."""
    q = f'{TMP}/kept/{name}.npy'
    if not os.path.exists(q): os.makedirs(os.path.dirname(q), exist_ok=True); a = f(); np.save(f'{q}.{os.getpid()}.npy', a if a.dtype == bool else a.astype(np.float16)); os.replace(f'{q}.{os.getpid()}.npy', q)
    a = np.load(q); return a if a.dtype == bool else a.astype(F32)
class Person:
    """A person of the library: P, N, UV, F, M, BI, BW, J, R as in raw.py; names of bones without 'Bip01'."""
    def __init__(s, name):
        q = np.load(f'{RAW}/{name}.npz'); s.name = name; s.q = {k: q[k] for k in q.files}
        for k in ('P', 'N', 'UV', 'F', 'M', 'BI', 'BW', 'J', 'R', 'up'): setattr(s, k, s.q[k])
        s.bones = [bare(b) for b in q['bones']]; s.at = {n: i for i, n in enumerate(s.bones)}; s.mats = [str(m) for m in q['mats']]; s.build = 'f' if 'Female' in name else 'm'; s.dir = next(d for d in (f'{LIB}/Adults/{name}', f'{LIB}/Professions/{name}') if os.path.isdir(d))
    def legs(s, other, z=1.02):
        """The legs and shoes of somebody else of the same build: their triangles take the place of his own below the height z."""
        o = Person(other); assert o.build == s.build; n = len(s.P); leg = lambda q: np.isin(q.BI[np.arange(len(q.P)), q.BW.argmax(1)], [q.at[f'{a} {b}'] for a in 'LR' for b in ('Thigh', 'Calf', 'Foot', 'Toe0')] + [q.at['Pelvis']]); body = lambda q: np.isin(q.M, [m for m in range(len(q.mats)) if q.part(m) == 'body']); mine = body(s) & leg(s)[s.F].all(1) & (s.P[s.F][:, :, 2].max(1) < z); his = body(o) & leg(o)[o.F].all(1) & (o.P[o.F][:, :, 2].max(1) < z); k = next(m for m in range(len(o.mats)) if o.part(m) == 'body'); m = len(s.mats); q = s.q
        order = [o.at[b] for b in s.bones]; back = np.zeros(len(o.bones), int); back[order] = np.arange(len(s.bones)); q['V'] = np.concatenate([q['V'], o.q['V'] + q['V'].max() + 1]); q['D'] = np.concatenate([q['D'], np.zeros((len(q['D']), len(o.P), 3), q['D'].dtype)], 1); s.P, s.N, s.UV, s.BW = [np.concatenate([getattr(s, a), getattr(o, a)]) for a in ('P', 'N', 'UV', 'BW')]; s.BI = np.concatenate([s.BI, back[o.BI].astype(s.BI.dtype)]); s.F = np.concatenate([s.F[~mine], o.F[his] + n]); s.M = np.concatenate([s.M[~mine], np.full(his.sum(), m)]); s.mats = s.mats + ['legs_body']; q['mats'] = np.array([str(a) for a in q['mats']] + ['legs_body']); s.other = {m: (o, k)}; return s
    def body(s, other):
        """His head on the body of somebody else of the same build, dressed as that one is (the library has few summer clothes and most of them on pale people). The edge of the neck goes to where the other collar expects it, a little under it; dye.match gives the skin its tone."""
        o = Person(other); assert o.build == s.build; n = len(s.P); of = lambda q, k: np.isin(q.M, [m for m in range(len(q.mats)) if q.part(m) == k]); key = lambda q, k: {tuple(v) for v in np.round(q.P[np.unique(q.F[k])], 4)}; ring = lambda q: np.array(sorted(key(q, of(q, 'head')) & key(q, of(q, 'body')))); a, b = ring(s), ring(o); c = s.J[s.at['Neck']]; b = b[(b[:, 2] < c[2] + .12)]; a = a[a[:, 2] < c[2] + .12]
        mid = [.5 * (q[:, 1].min() + q[:, 1].max()) for q in (a, b)]; turn = lambda q, y: np.arctan2(q[:, 0], -(q[:, 1] - y)); to = turn(b, mid[1]); i = np.argsort(to); R = lambda x: np.stack([np.interp(x, to[i], b[i, k], period=2 * np.pi) for k in range(3)], 1); want = R(turn(a, mid[0])); want[:, 2] -= .006; want[:, :2] = [0, mid[1]] + (want[:, :2] - [0, mid[1]]) * .965
        hd = np.unique(s.F[of(s, 'head')]); d = np.linalg.norm(s.P[hd][:, None] - a[None], axis=2); w = 1 / (d ** 2 + 1e-7); move = (w @ (want - a)) / w.sum(1, keepdims=True); s.P = s.P.copy(); s.P[hd] += (move * smooth(.055, 0, d.min(1))[:, None]).astype(s.P.dtype)
        k = next(m for m in range(len(o.mats)) if o.part(m) == 'body'); his = o.M == k; keep = ~of(s, 'body'); m = len(s.mats); q = s.q; order = [o.at[b_] for b_ in s.bones]; back = np.zeros(len(o.bones), int); back[order] = np.arange(len(s.bones)); q['V'] = np.concatenate([q['V'], o.q['V'] + q['V'].max() + 1]); q['D'] = np.concatenate([q['D'], np.zeros((len(q['D']), len(o.P), 3), q['D'].dtype)], 1)
        s.P, s.N, s.UV, s.BW = [np.concatenate([getattr(s, v), getattr(o, v)]) for v in ('P', 'N', 'UV', 'BW')]; q['P'] = s.P; s.BI = np.concatenate([s.BI, back[o.BI].astype(s.BI.dtype)]); s.F = np.concatenate([s.F[keep], o.F[his] + n]); s.M = np.concatenate([s.M[keep], np.full(his.sum(), m)]); s.mats = s.mats + ['legs_body']; q['mats'] = np.array([str(v) for v in q['mats']] + ['legs_body']); s.other = {m: (o, k)}; return s
    def part(s, m): return s.mats[m].rsplit('_', 1)[-1]                        # body, head, opacity
    def own(s, m, kind='color', size=2048):
        """A picture of the library that this person alone has changed (other hair, tights...): an array to paint on; look.py hands it over under the name of the material."""
        o = s.__dict__.setdefault('mine', {})
        if (m, kind) not in o: o[m, kind] = np.array(s.picture(m, kind, size))
        return o[m, kind]
    def picture(s, m, kind='color', size=1024):
        a = getattr(s, 'mine', {}).get((m, kind))
        if a is None: return s.library(m, kind, size)
        k = a.shape[1] // size; return a if k <= 1 else a[:a.shape[0] // k * k].reshape(a.shape[0] // k, k, a.shape[1] // k, k, -1).mean((1, 3)).astype(a.dtype)
    def library(s, m, kind='color', size=1024): return s.other[m][0].library(s.other[m][1], kind, size) if m in getattr(s, 'other', {}) else picture(f'{s.dir}/Textures/{s.mats[m]}_{kind}.tga', size)

def picture(path, size=1024):
    if not os.path.exists(path): return None
    c = f'{TMP}/pic/{os.path.basename(path)[:-4]}_{size}.npy'
    if os.path.exists(c): return np.load(c, mmap_mode='r')
    im = Image.open(path); im = im.convert('RGBA' if im.mode in ('RGBA', 'P') and 'opacity' in path else 'RGB'); k = im.width // size
    if k > 1: im = im.reduce(k)
    a = np.array(im); os.makedirs(os.path.dirname(c), exist_ok=True); np.save(c, a); return a

# ------------------------------------------------------------------ poses
AX = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1.0]])                              # from the file (looks along -y, left hand at +x) to x forward, y left, z up
def rot(axis, deg):
    a = np.radians(deg); u = np.asarray(axis, float) / np.linalg.norm(axis); K = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
cols = lambda x, y: np.stack([x, y, np.cross(x, y)], 1)
def pose(p, arm=14, elbow=14, fwd=0, legs=True, turn=None, armR=None, elbowR=None, fwdR=None, head=0):
    """World turns of the bones for somebody who stands with hanging arms: arm = degrees off the body, elbow = bend, fwd = arm swung forward. turn: { bone: matrix (in the frame of the file) } put on top of what the parent does.
    Returns (n, 3, 4) matrices that carry points of the bind pose."""
    W = [None] * len(p.bones); X = np.zeros((len(p.bones), 3)); turn = turn or {}
    for i in np.argsort([depth(p.up, i) for i in range(len(p.up))], kind='stable'):
        n, u = p.bones[i], p.up[i]; W0 = np.eye(3) if u < 0 else W[u]; Q = None; m = -1 if n[:2] == 'R ' else 1
        if n[2:] in ('UpperArm', 'Forearm', 'Hand') and arm is not None:
            a, e, f = (arm, elbow, fwd) if m > 0 else (armR if armR is not None else arm, elbowR if elbowR is not None else elbow, fwdR if fwdR is not None else fwd); S, C = np.sin(np.radians(a)), np.cos(np.radians(a)); d = np.array([0, S * m, -C]); y = np.array([-1.0, 0, 0])
            B = cols(d, y) if n[2:] != 'Hand' else cols(d, np.array([0, -C * m, -S])); swing = rot([0, 1, 0], -f); B = swing @ B
            if n[2:] in ('Forearm', 'Hand'): B = rot(swing @ np.array([0, C, S * m]), -e) @ B
            Q = AX.T @ (B @ (AX @ p.R[i]).T) @ AX; W0 = None
        elif n[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') and legs and n not in turn and not any(x in turn for x in ('L Thigh', 'R Thigh', 'L Calf', 'R Calf')):
            fr = cols(np.array([0, 0, -1.0]), np.array([1.0, 0, 0])) if n[2:] != 'Toe0' else cols(np.array([1.0, 0, 0]), np.array([0, 0, 1.0])); Q = AX.T @ (fr @ (AX @ p.R[i]).T) @ AX; W0 = None
        W[i] = Q if W0 is None else W0
        if n in turn: W[i] = turn[n] @ W[i]
        X[i] = p.J[i] if u < 0 else X[u] + W[u] @ (p.J[i] - p.J[u])
    W = np.array(W); f = [p.at[k] for k in ('L Foot', 'R Foot')]; X[:, 2] += max(p.J[f, 2]) - min(X[f, 2]) if legs else 0                    # soles stay on the ground
    return np.concatenate([W, (X - np.einsum('bij,bj->bi', W, p.J))[:, :, None]], 2)
def depth(up, i): return 0 if up[i] < 0 else 1 + depth(up, up[i])
def blend(BI, BW, A): return np.einsum('nk,nkij->nij', BW.astype(float), A[BI])
def skin(P, BI, BW, A, N=None):
    B = blend(BI, BW, A); X = np.einsum('nij,nj->ni', B[:, :, :3], P) + B[:, :, 3]; return X if N is None else (X, unit(np.einsum('nij,nj->ni', B[:, :, :3], N)))
def unskin(X, BI, BW, A, N=None):
    B = blend(BI, BW, A); I = np.linalg.inv(B[:, :, :3]); P = np.einsum('nij,nj->ni', I, X - B[:, :, 3]); return P if N is None else (P, unit(np.einsum('nij,nj->ni', I, N)))

# ------------------------------------------------------------------ meshes
def rays(P, F, O, D, far=1.0):
    """How far it is from each place O along D to the first triangle (far + 1: none)."""
    p, f, o, d = np.ascontiguousarray(P, np.float64), i32(F), np.ascontiguousarray(O, np.float64), np.ascontiguousarray(D, np.float64); out = np.full(len(o), far + 1.0)
    if len(f) and len(o): clib('rays').shoot(len(f), ptr(f), ptr(p), len(o), ptr(o), ptr(d), ctypes.c_double(far), ptr(out))
    return out
def normals(P, F, weld=None):
    """Smooth normals; weld: number of the place each point stands at, so that seams stay smooth."""
    g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros((len(P), 3)); w = np.arange(len(P)) if weld is None else weld
    for k in range(3): np.add.at(N, w[F[:, k]], g)
    return unit(N[w])
def tangents(P, N, UV, F):
    e, d = P[F[:, 1:]] - P[F[:, :1]], UV[F[:, 1:]] - UV[F[:, :1]]; r = d[:, 0, 0] * d[:, 1, 1] - d[:, 1, 0] * d[:, 0, 1]; s = np.where(np.abs(r) < 1e-14, 0, 1 / np.where(np.abs(r) < 1e-14, 1, r))[:, None]
    t, b = (e[:, 0] * d[:, 1, 1:] - e[:, 1] * d[:, 0, 1:]) * s, (e[:, 1] * d[:, 0, :1] - e[:, 0] * d[:, 1, :1]) * s; ar = np.linalg.norm(np.cross(e[:, 0], e[:, 1]), axis=1)[:, None]; t, b = unit(t) * ar, unit(b) * ar; T, U = np.zeros((len(P), 3)), np.zeros((len(P), 3))
    for k in range(3): np.add.at(T, F[:, k], t); np.add.at(U, F[:, k], b)
    T = unit(T - N * (T * N).sum(1, keepdims=True)); return np.concatenate([T, np.where((np.cross(N, T) * U).sum(1) < 0, -1, 1)[:, None]], 1)

# ------------------------------------------------------------------ pictures
class Mat(ctypes.Structure): _fields_ = [('c', ctypes.c_void_p), ('n', ctypes.c_void_p), ('o', ctypes.c_void_p), ('cw', ctypes.c_int), ('ch', ctypes.c_int), ('nw', ctypes.c_int), ('nh', ctypes.c_int), ('ow', ctypes.c_int), ('oh', ctypes.c_int), ('cut', ctypes.c_int), ('col', ctypes.c_float * 4), ('rough', ctypes.c_float), ('metal', ctypes.c_float), ('sheen', ctypes.c_float), ('flat', ctypes.c_float)]
def material(color=None, normal=None, orm=None, col=(1, 1, 1), rough=.7, metal=0, sheen=0, cut=0, flat=0):
    keep = []; m = Mat(); m.cut = cut; m.rough = rough; m.metal = metal; m.sheen = sheen; m.flat = flat; m.col[:] = [*col, 1]
    def put(a, n):
        if a is None: return None, 0, 0
        if n == 4 and a.shape[2] == 3: a = np.dstack([a, np.full(a.shape[:2], 255, U8)])
        a = np.ascontiguousarray(a[:, :, :n], U8); keep.append(a); return a.ctypes.data, a.shape[1], a.shape[0]
    m.c, m.cw, m.ch = put(color, 4); m.n, m.nw, m.nh = put(normal, 3); m.o, m.ow, m.oh = put(orm, 3); m.keep = keep; return m
def mats(L):
    a = (Mat * len(L))(*L); a.keep = L; return a
def ring(n, up=-1):                                                             # n views spread over the ball, looking inwards; rows: right, up, towards the eye
    i = np.arange(n) + .5; z = 1 - 2 * i / n; a = np.pi * (1 + 5 ** .5) * i; r = np.sqrt(1 - z * z); e = np.stack([r * np.cos(a), r * np.sin(a), z], 1); e = e[e[:, 2] > up]; x = unit(np.cross(np.where(np.abs(e[:, 2:]) < .95, [[0, 0, 1.0]], [[0, 1.0, 0]]), e)); return np.stack([x, np.cross(e, x), e], 1)
D = None
def lib():
    global D
    if D is None: D = clib('draw')
    return D
def shadeof(P, F, Q, N, UV=None, M=None, mat=None, sides=160, W=640, bias=.004, ground=.25):
    """How open each point Q (normal N) is to the sky (0 to 1); light from below counts less, as the ground is darker."""
    V = ring(sides); wt = f32(np.where(V[:, 2, 2] < 0, ground, 1)); mid = f32((P.max(0) + P.min(0)) / 2); R = float(np.linalg.norm(P.max(0) - P.min(0)) / 2 + .02); a, s = np.zeros(len(Q), F32), np.zeros(len(Q), F32); P, Q, N, V, F = f32(P), f32(Q), f32(N), f32(V), i32(F); UV = None if UV is None else f32(UV); M = None if M is None else i32(M)
    lib().open_(len(F), ptr(F), ptr(UV), ptr(M), mat, len(P), ptr(P), len(Q), ptr(Q), ptr(N), len(V), ptr(V), ptr(wt), ptr(mid), ctypes.c_float(R), W, ctypes.c_float(bias), ptr(a), ptr(s)); return a / np.maximum(s, 1e-6)

class Scene:
    """Meshes in the frame of the file, drawn with a low winter sun and a bright sky."""
    def __init__(s): s.p, s.n, s.uv, s.f, s.m, s.mat, s.k = [], [], [], [], [], [], 0
    def add(s, P, F, N=None, UV=None, M=None, mat=None):
        P = np.asarray(P, float); s.p.append(P); s.n.append(normals(P, F) if N is None else N); s.uv.append(np.zeros((len(P), 2)) if UV is None else UV); s.f.append(np.asarray(F) + s.k); s.m.append((np.zeros(len(F), int) if M is None else np.asarray(M)) + len(s.mat)); s.mat += mat if isinstance(mat, list) else [mat or material(col=(.5, .5, .5))]; s.k += len(P); return s
    def bake(s, floor=True, ao=True, sides=120):
        if floor: g = 1.6; s.add(np.array([[-g, -g, 0], [g, -g, 0], [g, g, 0], [-g, g, 0]]), np.array([[0, 1, 2], [0, 2, 3]]), mat=material(col=(.32, .32, .33), rough=.9))
        s.P, s.N, s.UV, s.F, s.M = f32(np.concatenate(s.p)), f32(np.concatenate(s.n)), f32(np.concatenate(s.uv)), i32(np.concatenate(s.f)), i32(np.concatenate(s.m)); s.T = f32(tangents(s.P, s.N, s.UV, s.F)); s.mt = mats(s.mat); b = s.P[:len(s.P) - 4] if floor else s.P; s.box = b.min(0), b.max(0)
        s.AO = f32(shadeof(s.P[:len(b)], s.F[:len(s.F) - 2] if floor else s.F, s.P, s.N, s.UV, s.M, s.mt, sides)) if ao else np.ones(len(s.P), F32); return s
    def draw(s, eye, at, mm=50, size=(700, 1000), sun=(-.55, -.6, .5), ss=2, power=1.0, bg=(.62, .67, .73)):
        W, H = size[0] * ss, size[1] * ss; eye, at = np.array(eye, float), np.array(at, float); z = unit(eye - at); x = unit(np.cross([0, 0, 1.0], z)); y = np.cross(z, x); f = mm / 36 * max(W, H); q = (s.P - eye) @ np.stack([x, y, z], 1); w = 1 / np.maximum(-q[:, 2], 1e-3); w[-q[:, 2] < .05] = 0
        S = f32(np.stack([W / 2 + q[:, 0] * w * f, H / 2 - q[:, 1] * w * f, w], 1)); Z, I, B = np.zeros(W * H, F32), np.full(W * H, -1, I32), np.zeros(W * H * 2, F32); L = lib(); L.raster(len(s.F), ptr(s.F), ptr(S), ptr(s.UV), ptr(s.M), s.mt, W, H, ptr(Z), ptr(I), ptr(B), 0)
        l = unit(np.array(sun, float)); a = unit(np.cross([0, 0, 1.0], l)); b = np.cross(l, a); n = 2048; lo, hi = s.box; mid, r = (lo + hi) / 2, np.linalg.norm(hi - lo) / 2 + .1; k = n / 2 / r; SP = np.zeros((3, 4)); SP[0, :3], SP[1, :3], SP[2, :3] = a * k, -b * k, -l; SP[:, 3] = [n / 2 - a @ mid * k, n / 2 + b @ mid * k, l @ mid + 4 * r]
        t = s.P @ SP[:, :3].T + SP[:, 3]; T = f32(np.stack([t[:, 0], t[:, 1], 8 * r - t[:, 2]], 1)); SZ = np.zeros(n * n, F32); L.raster(len(s.F), ptr(s.F), ptr(T), ptr(s.UV), ptr(s.M), s.mt, n, n, ptr(SZ), None, None, 0); SM = f32(np.where(SZ > 0, 8 * r - SZ, 1e9)); o = np.tile(f32(np.array(bg) ** 2.2), (W * H, 1))
        L.shade(W, H, ptr(I), ptr(B), ptr(s.F), ptr(s.P), ptr(s.N), ptr(s.T), ptr(s.UV), ptr(s.AO), ptr(s.M), s.mt, ptr(f32(eye)), ptr(f32(l)), ptr(f32(np.array([1.0, .93, .82]) * 1.5 * power)), ptr(f32(np.array([.62, .72, .88]) * .95 * power)), ptr(f32(np.array([.22, .21, .2]) * power)), ptr(SM), n, ptr(f32(SP)), ptr(o))
        o = o.reshape(size[1], ss, size[0], ss, 3).mean((1, 3)); o = o * (1 + o / 6) / (1 + o) * 1.25; return (np.clip(np.where(o < .0031308, o * 12.92, 1.055 * np.maximum(o, 1e-9) ** (1 / 2.4) - .055), 0, 1) * 255).astype(U8)

def shot(scene, ang=30, z=.95, dist=3.6, mm=50, size=(560, 1000), **k):
    """From where he looks (ang 0 = his face, 90 = his left side), at height z."""
    a = np.radians(ang); return scene.draw([np.sin(a) * dist, -np.cos(a) * dist, z + .12 * dist * .4], [0, 0, z], mm, size, **k)
def row(L, path, q=90): h = max(a.shape[0] for a in L); Image.fromarray(np.concatenate([np.pad(a, ((0, h - a.shape[0]), (0, 0), (0, 0))) for a in L], 1)).save(path, **({'quality': q} if path.endswith('jpg') else {}))
def dress_mats(p, size=1024):
    L = []
    for m in range(len(p.mats)):
        k = p.part(m); L.append(material(p.picture(m, 'color', size), None if k == 'opacity' else p.picture(m, 'normal', size), rough=.6 if k == 'head' else .85 if k == 'body' else .95, cut=int(k == 'opacity')))
    return L
if __name__ == '__main__':                                                      # python kit.py <out.jpg> <person> ...: the people as they stand
    O = []
    for n in sys.argv[2:]: p = Person(n); A = pose(p); X, N = skin(p.P, p.BI, p.BW, A, p.N); s = Scene().add(X, p.F, N, p.UV, p.M, dress_mats(p)).bake(); O += [shot(s, 25, size=(420, 900), dist=4.2), shot(s, 205, size=(420, 900), dist=4.2), shot(s, 20, 1.62, 1.1, 60, size=(620, 900))]
    row(O, sys.argv[1])
