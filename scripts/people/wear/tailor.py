"""Patterns: pieces cut out of the outside of a garment (hull.py), laid flat, filled with even triangles that meet at the seams, sewn up and hung on the body (cloth.c).
A piece knows its flat shape in metres (u to the right, v along the thread, seen from outside), so the weave of the cloth runs as a tailor would cut it, and pictures are painted on the flat pieces."""
import ctypes, numpy as np, scipy.sparse as sp
from scipy.spatial import Delaunay, cKDTree
from kit import *; import hull
from hull import cut, flat, even, surface, smin, Grid

def loops(F):
    """Borders of a piece as rings of points, in the turning sense of the triangles."""
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = set(map(tuple, e.tolist())); nx = {}
    for a, b in e.tolist():
        if (b, a) not in k: nx.setdefault(a, []).append(b)
    out = []
    while nx:
        a = next(iter(nx)); L = [a]
        while True:
            b = nx[a].pop(); 
            if not nx[a]: del nx[a]
            if b == L[0] or b not in nx: break
            L.append(b); a = b
        out.append(L)
    return sorted(out, key=len, reverse=True)
def biggest(F):
    n = F.max() + 1; g = sp.coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (n, n)); _, c = sp.csgraph.connected_components(g, directed=False); q = np.bincount(c[F[:, 0]]); return F[c[F[:, 0]] == q.argmax()]
def locate(U, F, Q, h=.02):
    """In which triangle of the net (U, F) each flat point lies, and its weights; points outside go to the nearest triangle, weights run on (negative)."""
    T, B = np.empty(len(Q), I32), np.empty((len(Q), 3), F32); u, f, q = f32(U), i32(F), f32(Q); hull.lib().inside(len(f), ptr(f), ptr(u), len(q), ptr(q), ctypes.c_float(h), ptr(T), ptr(B)); return np.where(T < -1, -2 - T, T), B.astype(float), T < 0
def nearest(P, F, Q, far=.2, h=.02):
    T, B, D = np.empty(len(Q), I32), np.zeros((len(Q), 3), F32), np.empty(len(Q), F32); p, f, q = f32(P), i32(F), f32(Q); hull.lib().nearest(len(f), ptr(f), ptr(p), len(q), ptr(q), ctypes.c_float(h), ctypes.c_float(far), ptr(T), ptr(B), ptr(D)); return T, B.astype(float), D
def mixed(V, F, T, B): return np.einsum('nk,nk...->n...', B, V[F[T]])
def resample(P, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, s[-1], n + 1); return np.stack([np.interp(t, s, P[:, k]) for k in range(P.shape[1])], 1)

class Piece:
    """A flat net with its place in space. lines: borders, [(name, points in order)], names shared between pieces are seams."""
    def __init__(s, name, P, F, U, lines, **o): s.name, s.P, s.F, s.U, s.lines = name, P, F, U, lines; s.o = o
def piece(name, P, F, cuts, naming, up=None, slit=None, corners=(), **o):
    """cuts: { name: values per point, kept where > 0 }; naming(name of the cut, middle of the line) -> name of the seam; slit: (values, which points) opens a tube along one line; corners: [(values, test of the place)], part a border where the values change sign."""
    names = list(cuts); V = [np.asarray(cuts[n], float).copy() for n in names] + [np.asarray(c[0], float).copy() for c in corners] + ([np.asarray(slit[0], float).copy(), np.asarray(slit[1], float)] if slit else []) + [np.asarray(P[:, 2] if up is None else up, float)]
    for i in range(len(names)): P, F, f, V2 = cut(P, F, V[i], V); V = V2; V[i] = f; F = F[(V[i][F].sum(1) > 0) & (V[i][F].min(1) >= 0)]
    if slit:
        k = len(names) + len(corners); P, F, f, V2 = cut(P, F, V[k], V); V = V2; V[k] = f; line = (np.abs(f) < 1e-9) & (V[k + 1] > 0); neg = f[F].min(1) < 0; new = np.arange(len(P)); idx = np.nonzero(line)[0]; new[idx] = len(P) + np.arange(len(idx)); F = F.copy(); F[neg] = new[F[neg]]; P = np.concatenate([P, P[idx]]); V = [np.concatenate([v, v[idx]]) for v in V]
    F = biggest(F); v, F, U = flat(P, F, V[-1]); P = P[v]; V = [x[v] for x in V]; L = loops(F)
    if len(L) > 1: print(name, 'has holes', [len(l) for l in L])
    L = np.array(L[0]); n = len(L); tags = [names[i] for i in range(len(names))] + (['slit'] if slit else []); on = np.array([np.abs(V[i][L]) < 1e-7 for i in range(len(names))] + ([np.abs(V[len(names) + len(corners)][L]) < 1e-9] if slit else []))
    seg = []                                                                      # each border edge belongs to the cut that both ends lie on
    for i in range(n): both = np.nonzero(on[:, i] & on[:, (i + 1) % n])[0]; seg.append(int(both[0]) if len(both) else -1)
    for i in range(n):
        if seg[i] < 0: seg[i] = seg[i - 1]
    brk = [i for i in range(n) if seg[i] != seg[i - 1]]
    for c in range(len(corners)):
        x = V[len(names) + c][L]; far = lambda i: min((np.linalg.norm(P[L[i]] - P[L[b]]) for b in brk), default=1) > .03; brk += [j for i in range(n) if x[i] * x[i - 1] <= 0 for j in [i if abs(x[i]) < abs(x[i - 1]) else (i - 1) % n] if far(j) and corners[c][1](P[L[j]])]
    brk = sorted(set(brk)); lines = []
    for i, b in enumerate(brk): e = brk[(i + 1) % len(brk)]; q = [L[(b + k) % n] for k in range((e - b) % n + 1 if (e - b) % n else n + 1)]; lines.append((naming(tags[seg[b]], P[q].mean(0)), np.array(q)))
    return Piece(name, P, F, U, lines, **o)

class Sewn:
    """All pieces of a garment as one net of even triangles with edges of length h. x: places, F: triangles, piece: number of the piece, U: flat places per corner."""
    def __init__(s, pieces, h, ease=None):
        s.pieces, s.h = pieces, h; X, s.seams = [], {}; s.F, s.UV, s.pid, s.V, k = [], [], [], [], 0; s.sheet = []
        for no, p in enumerate(pieces):
            ring, ru = [], []
            for name, q in p.lines:
                A, B = p.P[q], p.U[q]; m = max(1, int(round(np.linalg.norm(np.diff(A, axis=0), axis=1).sum() / h)))
                if name in s.seams:                                               # the other side of a seam: the same points, found by the way along the line
                    ids = s.seams[name]; a, b = X[ids[0]], X[ids[-1]]; turn = np.linalg.norm(A[0] - a) + np.linalg.norm(A[-1] - b) > np.linalg.norm(A[0] - b) + np.linalg.norm(A[-1] - a); ids = ids[::-1] if turn else ids; m = len(ids) - 1; u = resample(np.c_[A, B], m)[:, 3:]
                else:
                    r = resample(np.c_[A, B], m); u = r[:, 3:]; ids = []
                    for j, x in enumerate(r[:, :3]):
                        near = [i for i in s.ends(X) if np.linalg.norm(X[i] - x) < h * .35] if j in (0, m) else []
                        if near: ids.append(near[0])
                        else: ids.append(len(X)); X.append(x)
                    s.seams[name] = ids
                ring += list(ids[:-1]); ru += list(u[:-1])
            ru = np.array(ru); net = p.U; lo, hi = net.min(0), net.max(0); r3 = np.sqrt(3) / 2; ys = np.arange(lo[1], hi[1] + h, h * r3); G = np.concatenate([np.stack([np.arange(lo[0] + (h / 2 if i % 2 else 0), hi[0] + h, h), np.full(len(np.arange(lo[0] + (h / 2 if i % 2 else 0), hi[0] + h, h)), y)], 1) for i, y in enumerate(ys)])
            dense = np.concatenate([a + np.linspace(0, 1, 4, endpoint=False)[:, None] * (b - a) for a, b in zip(ru, np.roll(ru, -1, 0))]); G = G[cKDTree(dense).query(G)[0] > .62 * h]; poly = ru; G = G[within(poly, G)]
            for it in range(4):                                                   # even out the inner points, then once more the triangles
                Q = np.concatenate([ru, G]); t = Delaunay(Q).simplices; c = Q[t].mean(1); t = t[within(poly, c)]; a = (Q[t[:, 1]] - Q[t[:, 0]]); b = Q[t[:, 2]] - Q[t[:, 0]]; ar = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]; t = np.where((ar < 0)[:, None], t[:, [0, 2, 1]], t)[np.abs(ar) > 1e-9]
                if it == 3: break
                e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(Q), len(Q))).tocsr(); A = A + A.T; g = np.asarray(A @ Q) / np.maximum(1, np.asarray(A.sum(1)).ravel())[:, None]; G = g[len(ru):]
            T, B, out = locate(p.U, p.F, Q); x = mixed(p.P, p.F, T, B); ids = np.array(ring + list(range(len(X), len(X) + len(G)))); X += list(x[len(ru):]); s.F.append(ids[t]); s.V.append(t + k); k += len(Q); s.UV.append(Q); s.pid.append(np.full(len(t), no)); s.sheet.append((ids, Q, t))
        s.X = np.array(X); s.F = np.concatenate(s.F); s.C = np.concatenate(s.V); s.UV = np.concatenate(s.UV); s.pid = np.concatenate(s.pid); s.own = np.zeros(len(s.X), int)
        for no, (ids, Q, t) in enumerate(s.sheet): s.own[ids] = no                # (points on seams: the last piece)
    def ends(s, X): return {i for v in s.seams.values() for i in (v[0], v[-1])}
    def flat3(s):                                                                 # flat corners of each triangle
        return s.UV[s.C]
    def carry(s, coarse, x):
        """Places of the points of this net taken from a coarser one of the same pieces."""
        out = np.zeros_like(s.X); n = np.zeros(len(s.X))
        for (ids, Q, t), (jd, R, r) in zip(s.sheet, coarse.sheet): T, B, _ = locate(R, r, Q); out[ids] += mixed(x[jd], r, T, B); n[ids] += 1
        return np.where(n[:, None] > 0, out / np.maximum(n, 1)[:, None], s.X)
def within(poly, Q):
    """Which points lie inside a closed line."""
    a, b = poly, np.roll(poly, -1, 0); r = np.zeros(len(Q), bool)
    for i in range(0, len(Q), 4000):
        q = Q[i:i + 4000]; y = q[:, None, 1]; c = (a[None, :, 1] > y) != (b[None, :, 1] > y); d = np.where(b[:, 1] == a[:, 1], 1, b[:, 1] - a[:, 1]); r[i:i + 4000] = (c & (q[:, None, 0] < (b[None, :, 0] - a[None, :, 0]) * (y - a[None, :, 1]) / d[None] + a[None, :, 0])).sum(1) % 2 == 1
    return r
