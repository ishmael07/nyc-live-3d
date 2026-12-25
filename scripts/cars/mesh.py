"""Reading CARLA's converted meshes and working on them as loose triangles: P, N (n, 3, 3), UV (n, 3, 2). Frame of our cars: x forward, y left, z up, metres."""
import json, os, ctypes, glob, re, subprocess, tempfile, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.environ.get('CARLA_OUT', '/tmp/claude-0/s/700453696458/scratchpad/carla/out'); TMP = os.environ.get('CARS_TMP', '/tmp/claude-0/s/700453696458/scratchpad/lab/scratch-r4-fleet')
def _build():
    so = f'{TMP}/rays.so'; c = f'{HERE}/rays.c'
    if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(c): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', c, '-o', so, '-lm'], check=True)
    l = ctypes.CDLL(so); l.bvh_make.restype = ctypes.c_void_p; l.bvh_make.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p]; l.bvh_free.argtypes = [ctypes.c_void_p]; return l
_l = _build(); F = lambda a: np.ascontiguousarray(a, np.float32); fl = ctypes.c_float
def pt(a): return None if a is None else a.ctypes.data_as(ctypes.c_void_p)
def norm(v): return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
class Bvh:
    """Rays against triangles. skip: triangles the rays pass through (glass)."""
    def __init__(s, P, skip=None): s.P = F(P).reshape(-1, 9); s.k = None if skip is None else np.ascontiguousarray(skip, np.uint8); s.b = ctypes.c_void_p(_l.bvh_make(pt(s.P), len(s.P), pt(s.k)))
    def __del__(s): _l.bvh_free(s.b)
    def shade(s, P, N, rays=64, reach=.6, off=.004, ground=.35): P, N = F(P), F(N); o = np.zeros(len(P), np.float32); _l.shade(s.b, pt(P), pt(N), len(P), rays, fl(reach), fl(off), fl(ground), pt(o)); return o
    def seen(s, eyes, rays, lo, hi): e = F(eyes); c = np.zeros(len(s.P), np.int32); _l.seen(s.b, pt(e), len(e), rays, pt(F(lo)), pt(F(hi)), pt(c)); return c
    def hit(s, o, d, far=1e9): o, d = F(o), F(d); T = np.full(len(o), far, np.float32); i = np.zeros(len(o), np.int32); uv = np.zeros((len(o), 2), np.float32); _l.nearest_hit(s.b, pt(o), pt(d), len(o), pt(T), pt(i), pt(uv)); return T, i, uv
class Soup:
    """Loose triangles; every further array has one row per triangle (M: name of the material) or per corner."""
    def __init__(s, P, N, UV, **k): s.k = {'P': P, 'N': N, 'UV': UV, **k}
    def __getattr__(s, n):
        if n in ('k', '__setstate__'): raise AttributeError(n)
        return s.k[n]
    def __len__(s): return len(s.k['P'])
    def put(s, **k): s.k.update({n: (np.full(len(s), v) if np.isscalar(v) else v) for n, v in k.items()}); return s
    def cut(s, m): return Soup(**{n: v[m] for n, v in s.k.items()})
    def __add__(s, o): return Soup(**{n: np.concatenate([v, o.k[n]]) for n, v in s.k.items() if n in o.k})
    @property
    def C(s): return s.k['P'].mean(1)
    @property
    def G(s): return norm(np.cross(s.k['P'][:, 1] - s.k['P'][:, 0], s.k['P'][:, 2] - s.k['P'][:, 0]))
    @property
    def area(s): return .5 * np.linalg.norm(np.cross(s.k['P'][:, 1] - s.k['P'][:, 0], s.k['P'][:, 2] - s.k['P'][:, 0]), axis=1)
    def shells(s, tol=1e-4):
        """Number of the connected piece each triangle belongs to."""
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        _, v = np.unique(np.round(s.P.reshape(-1, 3) / tol).astype(np.int64), axis=0, return_inverse=True); v = v.reshape(-1, 3); n = v.max() + 1
        return connected_components(coo_matrix((np.ones(len(v) * 2), (np.r_[v[:, 0], v[:, 1]], np.r_[v[:, 1], v[:, 2]])), (n, n)), False)[1][v[:, 0]]
def carla(name, at=None, lod=0):
    """A mesh of the converted packages ('cars/SK_Charger2020'): triangles, M = its material slots; .bones, .path of each material."""
    j = json.load(open(f'{ROOT}/{name}.json')); L = j['lods'][lod]; B = open(f'{ROOT}/{name}.bin', 'rb').read(); k = L['verts']; read = lambda o, c: np.frombuffer(B, '<f4', k * c, o).reshape(-1, c).astype(float)
    P, N, U = read(L['pos'], 3) * [.01, -.01, .01], norm(read(L['nor'], 3) * [1, -1, 1]), read(L['uv'], 2); I = np.frombuffer(B, '<u4', L['indices'], L['idx']).reshape(-1, 3); M = np.empty(len(I), object); path = {}
    for s in L['sections']: m = (j['materials'][s['mat']] if s['mat'] < len(j['materials']) else None) or f"slot{s['mat']}|"; M[s['first'] // 3:s['first'] // 3 + s['faces']] = m.split('|')[0]; path[m.split('|')[0]] = m.split('|')[1].split('.')[-1]
    q = Soup(P[I] + (0 if at is None else np.asarray(at)), N[I], U[I], M=M); q.__dict__['bones'] = {b['n']: np.array(b['pos']) * [.01, -.01, .01] for b in j['bones'] or []}; q.__dict__['path'] = path; return q
_dds = {}
def dds(name, size=None):
    """A picture of the packages by its name, RGBA in 8 bits."""
    if name not in _dds: _dds[name] = next(iter(glob.glob(f'{ROOT}/fleet/{name}.dds') + glob.glob(f'{ROOT}/crown/{name}.dds')))
    im = Image.open(_dds[name]).convert('RGBA'); return np.asarray(im if not size or im.width == size else im.resize((size, size), Image.LANCZOS)).copy()
def weld(q, extra=()):
    """Loose triangles -> vertices and indices; corners that agree in everything become one."""
    n = len(q) * 3; cols = [np.round(q.P.reshape(n, 3) * 1e5), np.round(q.N.reshape(n, 3) * 200), np.round(q.UV.reshape(n, 2) * 16384)] + [np.round(q.k[e].reshape(n, -1) * 255) for e in extra]
    K = np.concatenate(cols, 1).astype(np.int32); _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); return first, inv.reshape(-1, 3)
def thin(P, A, weights, groups, levels, I):
    """Runs thin.mjs: groups [(first index, count)], levels [{total, groups: [[number, weight of error, flags]], most}] -> for every level a list of index arrays."""
    with tempfile.TemporaryDirectory(dir=TMP) as d:
        J = {'n': len(P), 'k': A.shape[1], 'm': int(I.size), 'weights': list(map(float, weights)), 'groups': [{'first': int(a), 'count': int(c)} for a, c in groups], 'levels': levels}; open(f'{d}/in', 'wb').write(json.dumps(J, default=lambda v: v.item()).encode() + b'\n' + F(P).tobytes() + F(A).tobytes() + np.ascontiguousarray(I, np.uint32).tobytes())
        # the binary part has to start at a multiple of four for JavaScript: thin.mjs copies it out
        subprocess.run(['nice', '-n', '3', 'node', f'{HERE}/thin.mjs', f'{TMP}/npm', f'{d}/in', f'{d}/out'], check=True); b = open(f'{d}/out', 'rb').read(); nl = b.index(b'\n'); H = json.loads(b[:nl]); a = np.frombuffer(b[nl + 1:], np.uint32); r = []; o = 0
        for h in H:
            L = []
            for c in h['parts']: L.append(a[o:o + int(c) * 3].reshape(-1, 3)); o += int(c) * 3
            r.append((h['e'], L))
        return r
