"""Hangs sewn pieces (tailor.py) on a body: settings of the cloth for cloth.c, weights of the bones, the way from the pose of the pattern into the pose people stand in."""
import ctypes, numpy as np, scipy.sparse as sp
from kit import *; import tailor
from tailor import nearest, mixed
c_f, c_i, c_p = ctypes.c_float, ctypes.c_int, ctypes.c_void_p
class CCloth(ctypes.Structure):
    _fields_ = [(k, c_i) for k in ('n', 'nt', 'nb', 'ns', 'nl', 'np')] + [(k, c_p) for k in ('x', 'v', 'w', 'tri', 'dm', 'kt', 'air', 'bend', 'rest', 'kb', 'pair', 'len', 'kp', 'mode', 'lay', 'bar', 'gap', 'kl', 'pin', 'goal', 'kg')] + [('gx', c_i), ('gy', c_i), ('gz', c_i), ('go', c_f * 3), ('gh', c_f), ('ga', c_p), ('gb', c_p), ('thick', c_p), ('mu', c_f), ('rad', c_p), ('nbo', c_p), ('nbi', c_p), ('mus', c_f), ('g', c_f * 3), ('damp', c_f), ('npair', c_i), ('worst', ctypes.c_double)]
L = None
def lib():
    global L
    if L is None: L = clib('cloth')
    return L
def edges(F): return np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
def hinges(F):
    """[wing, wing, hinge, hinge] for each edge between two triangles; the triangles too."""
    e = np.concatenate([F[:, [0, 1, 2]], F[:, [1, 2, 0]], F[:, [2, 0, 1]]]); t = np.tile(np.arange(len(F)), 3); k = np.sort(e[:, :2], 1); o = np.lexsort((k[:, 1], k[:, 0])); k, e, t = k[o], e[o], t[o]; same = (k[1:] == k[:-1]).all(1); i = np.nonzero(same)[0]; return np.stack([e[i, 2], e[i + 1, 2], e[i, 0], e[i, 1]], 1), np.stack([t[i], t[i + 1]], 1)
def neighbours(n, F): e = edges(F); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.sort_indices(); return A

class Drape:
    """x places, F triangles, R rest shape of each triangle (3 corners, 2: weft, warp in metres). Stiffness per width: warp, weft, shear (N/m), bend (N m), mass (kg/m2); each a number or one value per triangle."""
    def __init__(s, x, F, R, mass=.6, warp=3000, weft=3000, shear=500, bend=1.5e-4, thick=.004, radius=None, mu=.35, mus=.3, damp=3, air=None, fold=None, g=9.8):
        n = len(x); s.n, s.F = n, F; s.x, s.v = f32(x).copy(), np.zeros((n, 3), F32); D = np.stack([R[:, 1] - R[:, 0], R[:, 2] - R[:, 0]], 2); det = D[:, 0, 0] * D[:, 1, 1] - D[:, 0, 1] * D[:, 1, 0]; s.area = np.abs(det) / 2; I = np.linalg.inv(D); s.dm = f32(np.stack([I[:, 0, 0], I[:, 1, 0], I[:, 0, 1], I[:, 1, 1]], 1))
        m = np.zeros(n); q = np.broadcast_to(mass, len(F)) * s.area / 3
        for k in range(3): np.add.at(m, F[:, k], q)
        s.m = np.maximum(m, 1e-7); s.w = f32(1 / s.m); s.tri = i32(F); s.kt = f32(np.stack([np.broadcast_to(k, len(F)) * s.area for k in (weft, warp, shear)], 1)); H, T = hinges(F); s.H, s.T = i32(H), T; e2 = ((x[H[:, 2]] - x[H[:, 3]]) ** 2).sum(1); B = np.broadcast_to(bend, len(F)); s.kb = f32((B[T[:, 0]] + B[T[:, 1]]) / 2 * 1.5 * e2 / (s.area[T].sum(1) + 1e-9)); s.rest = f32(np.zeros(len(H)) if fold is None else fold)
        s.air = None if air is None else f32(np.broadcast_to(air, len(F))); s.thick = f32(np.broadcast_to(thick, n)); s.rad = None if radius is None else f32(np.broadcast_to(radius, n)); A = neighbours(n, F); s.nbo, s.nbi = i32(A.indptr), i32(A.indices); s.mu, s.mus, s.damp, s.g = mu, mus, damp, g; s.ties, s.layers, s.pins = [], [], []; s.ga = s.gb = None
    def angles(s, x=None): a = np.empty(len(s.H), F32); x = f32(s.x if x is None else x); lib().angles(ptr(x), len(s.H), ptr(s.H), ptr(a)); return a
    def tie(s, i, j, length=0, k=2000, mode=0): i, j = np.broadcast_arrays(np.atleast_1d(i), np.atleast_1d(j)); s.ties.append((np.stack([i, j], 1), np.broadcast_to(length, len(i)), np.broadcast_to(k, len(i)), np.broadcast_to(mode, len(i)))); return s
    def layer(s, i, T, B, lo, hi, down=50, along=0): i = np.asarray(i); k = len(i); s.layers.append((np.c_[i, s.F[T]], B, np.stack([np.broadcast_to(lo, k), np.broadcast_to(hi, k)], 1), np.stack([np.broadcast_to(down, k), np.broadcast_to(along, k)], 1))); return s
    def pin(s, i, goal, k=500): s.pins.append((np.asarray(i), np.asarray(goal), np.broadcast_to(k, len(i)))); return s
    def body(s, g, a, b=None): s.grid = g; s.ga = f32(a); s.gb = s.ga if b is None else f32(b); return s
    def run(s, steps, dt=1 / 2000, s0=0, s1=1):
        c = CCloth(); keep = []; cat = lambda L, i, t: np.ascontiguousarray(np.concatenate([np.asarray(l[i]) for l in L]), t); hold = lambda a: (keep.append(a), a.ctypes.data)[1]
        c.n, c.nt, c.nb, c.ns, c.nl, c.np = s.n, len(s.F), len(s.H), sum(len(t[0]) for t in s.ties), sum(len(t[0]) for t in s.layers), sum(len(t[0]) for t in s.pins); c.x, c.v, c.w, c.tri, c.dm, c.kt, c.bend, c.rest, c.kb, c.thick = [a.ctypes.data for a in (s.x, s.v, s.w, s.tri, s.dm, s.kt, s.H, s.rest, s.kb, s.thick)]
        if s.air is not None: c.air = s.air.ctypes.data
        if s.ties: c.pair, c.len, c.kp, c.mode = hold(cat(s.ties, 0, I32)), hold(cat(s.ties, 1, F32)), hold(cat(s.ties, 2, F32)), hold(cat(s.ties, 3, I32))
        if s.layers: c.lay, c.bar, c.gap, c.kl = hold(cat(s.layers, 0, I32)), hold(cat(s.layers, 1, F32)), hold(cat(s.layers, 2, F32)), hold(cat(s.layers, 3, F32))
        if s.pins: c.pin, c.goal, c.kg = hold(cat(s.pins, 0, I32)), hold(cat(s.pins, 1, F32)), hold(cat(s.pins, 2, F32))
        if s.ga is not None: c.gx, c.gy, c.gz = [int(k) for k in s.grid.n]; c.go[:] = [float(v) for v in s.grid.o]; c.gh = s.grid.h; c.ga, c.gb = s.ga.ctypes.data, s.gb.ctypes.data
        if s.rad is not None: c.rad, c.nbo, c.nbi = s.rad.ctypes.data, s.nbo.ctypes.data, s.nbi.ctypes.data
        c.mu, c.mus, c.damp = s.mu, s.mus, s.damp; c.g[:] = [0, 0, -s.g]; lib().run(ctypes.byref(c), int(steps), c_f(dt), c_f(s0), c_f(s1)); s.speed, s.pairs = c.worst, c.npair
        if not np.isfinite(s.x).all(): raise FloatingPointError('the cloth has torn itself apart')
        return s

def rest_of(S, x=None, wide=1, long_=1, flat=0):
    """Rest shape of every triangle: as it lies on the outside of the garment (so that it is shaped as by darts and steam), threads along the flat piece; wide, long_: more cloth than that. flat: 0 .. 1 towards the flat piece itself."""
    X = S.X if x is None else x; F = S.F; U = S.flat3(); e = np.stack([X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]], 2); d = np.stack([U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]], 2); J = e @ np.linalg.inv(d); v = unit(J[:, :, 1]); n = unit(np.cross(e[:, :, 0], e[:, :, 1])); u = np.cross(v, n); Q = np.zeros((len(F), 3, 2))
    for k in (1, 2): q = e[:, :, k - 1]; f = d[:, :, k - 1]; Q[:, k, 0] = ((q * u).sum(1) * (1 - flat) + f[:, 0] * flat) * wide; Q[:, k, 1] = ((q * v).sum(1) * (1 - flat) + f[:, 1] * flat) * long_
    return Q

def weights(X, F, body, skip=None, smooth_=12, group=None):
    """Bones for a garment: what the body underneath has, softly spread. body: (places, triangles, BI, BW, number of bones); group: list of (which points of the garment, which triangles of the body they may ask)."""
    P, T, BI, BW, nb = body; W0 = np.zeros((len(P), nb), F32); np.add.at(W0, (np.arange(len(P))[:, None], BI), BW); W = np.zeros((len(X), nb), F32)
    for who, ask in group or [(np.ones(len(X), bool), np.ones(len(T), bool))]: t, b, _ = nearest(P, T[ask], X[who], .4, .03); W[who] = mixed(W0, T[ask], t, b)
    A = neighbours(len(X), F); d = sp.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())); A = d @ A
    for _ in range(smooth_): W = .5 * W + .5 * (A @ W)
    return W / W.sum(1, keepdims=True)
def four(W): i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); return i.astype('u1'), (w / w.sum(1, keepdims=True)).astype('f4')
def move(X, W, A, B):
    """Carries places along when the body goes from pose A to pose B (all weights, not just four)."""
    a, b = np.tensordot(W, A, 1), np.tensordot(W, B, 1); q = np.einsum('nij,nj->ni', np.linalg.inv(a[:, :, :3]), X - a[:, :, 3]); return np.einsum('nij,nj->ni', b[:, :, :3], q) + b[:, :, 3]
