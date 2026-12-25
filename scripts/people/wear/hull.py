"""The space around a dressed body: distance fields, the outside of a garment that hangs on it, its surface as a mesh, cutting that along seams and laying the pieces flat."""
import ctypes, numpy as np, scipy.ndimage as nd, scipy.sparse as sp
from scipy.sparse.linalg import splu
from kit import *
L = None
def lib():
    global L
    if L is None: L = clib('field')
    return L

class Grid:
    """A box of cells; fields are arrays [z, y, x], metres."""
    def __init__(s, lo, hi, h=.008): s.h = h; s.o = np.array(lo, float); s.n = np.ceil((np.array(hi) - s.o) / h).astype(int) + 1; s.shape = tuple(s.n[::-1])
    def axes(s): return [s.o[k] + np.arange(s.n[k]) * s.h for k in range(3)]
    def xyz(s): x, y, z = s.axes(); return np.broadcast_to(x[None, None], s.shape), np.broadcast_to(y[None, :, None], s.shape), np.broadcast_to(z[:, None, None], s.shape)
    def at(s, D, P, order=1): return nd.map_coordinates(D, ((np.asarray(P) - s.o) / s.h).T[::-1], order=order, mode='nearest')
    def grad(s, D, P): e = s.h * .5; return unit(np.stack([s.at(D, P + e * np.eye(3)[k]) - s.at(D, P - e * np.eye(3)[k]) for k in range(3)], 1))
    def band(s, P, F, width=.06):
        D = np.full(s.shape, width, F32); T = np.full(s.shape, -1, I32); P, F, n, o = f32(P), i32(F), i32(s.n), f32(s.o); lib().band(len(F), ptr(F), ptr(P), ptr(n), ptr(o), ctypes.c_float(s.h), ctypes.c_float(width), ptr(D), ptr(T)); return D, T
    def solid(s, D, c=None):
        """Distance with sign: what cannot be reached from outside through gaps wider than two cells is inside, and there it counts the way out."""
        c = c or .87 * s.h; lab, k = nd.label(D > c); out = lab == lab[0, 0, 0]; return np.where(out, D, c - nd.distance_transform_edt(~out) * s.h).astype(F32)
    def far(s, D): i = nd.distance_transform_edt(D > 0) * s.h; return np.where(D > 0, np.maximum(i - .5 * s.h, 0), D)             # beyond the band: counted in cells
    def close(s, D, r, pad=1):
        """Bridges hollows narrower than twice r, as cloth does."""
        inside = s.far(D) <= r; return (nd.distance_transform_edt(~inside) - nd.distance_transform_edt(inside)) * s.h + r
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def surface(D, g):
    """Surface nets: one point per cell that the surface D = 0 crosses, normals towards D > 0."""
    s = D < 0; nz, ny, nx = D.shape; c = np.zeros((nz - 1, ny - 1, nx - 1), int); P = np.zeros((*c.shape, 3)); n = np.zeros(c.shape)
    for a in (0, 1):
        for b in (0, 1):
            for q in (0, 1): c += s[a:nz - 1 + a, b:ny - 1 + b, q:nx - 1 + q]
    on = (c > 0) & (c < 8); idx = np.full(c.shape, -1); z, y, x = np.nonzero(on); idx[on] = np.arange(len(z)); p = np.zeros((len(z), 3)); n = np.zeros(len(z)); C = [(0, 0, 0), (0, 0, 1), (0, 1, 0), (0, 1, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (1, 1, 1)]
    for i, a in enumerate(C):
        for b in C[i + 1:]:
            if sum(abs(u - v) for u, v in zip(a, b)) != 1: continue
            u, v = D[z + a[0], y + a[1], x + a[2]], D[z + b[0], y + b[1], x + b[2]]; k = (u < 0) != (v < 0); t = np.where(k, u / np.where(u == v, 1, u - v), 0); p += k[:, None] * np.stack([x + a[2] + t * (b[2] - a[2]), y + a[1] + t * (b[1] - a[1]), z + a[0] + t * (b[0] - a[0])], 1); n += k
    P = p / n[:, None] * g.h + g.o; Q = []
    for ax in range(3):                                                           # for every crossed grid edge the four cells around it
        d = [slice(None)] * 3; e = [slice(None)] * 3; d[ax] = slice(0, -1); e[ax] = slice(1, None); a, b = s[tuple(d)], s[tuple(e)]; i = np.nonzero(a != b); u, v = [k for k in range(3) if k != ax]; ok = (i[u] > 0) & (i[v] > 0) & (i[u] < c.shape[u]) & (i[v] < c.shape[v]); i = [k[ok] for k in i]
        def cell(du, dv): q = list(i); q[u] = i[u] - du; q[v] = i[v] - dv; return idx[tuple(q)]
        q = np.stack([cell(1, 1), cell(1, 0), cell(0, 0), cell(0, 1)], 1); turn = ~(a[tuple(i)] ^ (ax == 1)); q[turn] = q[turn][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q); Q = Q[(Q >= 0).all(1)]; d1, d2 = np.linalg.norm(P[Q[:, 0]] - P[Q[:, 2]], axis=1), np.linalg.norm(P[Q[:, 1]] - P[Q[:, 3]], axis=1); F = np.where((d1 < d2)[:, None], np.stack([Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 0], Q[:, 2], Q[:, 3]], 1), np.stack([Q[:, 0], Q[:, 1], Q[:, 3], Q[:, 1], Q[:, 2], Q[:, 3]], 1)).reshape(-1, 3)
    return P, F
def even(P, F, n=6, k=.5, keep=None):
    """Takes the steps of the grid out of a surface (Taubin, so that it does not shrink)."""
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (len(P), len(P))).tocsr(); d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    for i in range(2 * n): q = (A @ P / d - P) * (k if i % 2 == 0 else -k * 1.04); P = P + (q if keep is None else q * ~keep[:, None])
    return P

def cut(P, F, f, vals=(), snap=.06):
    """Splits all triangles that f = 0 passes through, so that the line becomes edges of the mesh. vals: other values per point, carried along."""
    f = f.copy(); e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); a, b = f[e[:, 0]], f[e[:, 1]]; x = a * b < 0; t = np.where(x, a / np.where(a == b, 1, a - b), .5); f[e[x & (t < snap)][:, 0]] = 0; f[e[x & (t > 1 - snap)][:, 1]] = 0    # no slivers
    E = np.unique(e, axis=0); a, b = f[E[:, 0]], f[E[:, 1]]; x = a * b < 0; E = E[x]; t = (a / (a - np.where(a == b, a - 1, b)))[x]; n = len(P); no = {(int(i), int(j)): n + k for k, (i, j) in enumerate(E)}; mix = lambda v: np.concatenate([v, v[E[:, 0]] + (v[E[:, 1]] - v[E[:, 0]]) * (t if v.ndim == 1 else t[:, None])])
    P2 = mix(P); f2 = np.concatenate([f, np.zeros(len(E))]); vals = [mix(v) for v in vals]; s = np.sign(f)[F]; hit = (s.max(1) > 0) & (s.min(1) < 0); O = [F[~hit]]; key = lambda i, j: no[(min(i, j), max(i, j))]; N = []
    for tri, sg in zip(F[hit].tolist(), s[hit].tolist()):
        if 0 in sg: k = sg.index(0); a, b, c = tri[k:] + tri[:k]; m = key(b, c); N += [[a, b, m], [a, m, c]]
        else:
            k = next(i for i in range(3) if sg[i] != sg[(i + 1) % 3] and sg[i] != sg[(i + 2) % 3]); a, b, c = tri[k:] + tri[:k]; m, q = key(a, b), key(a, c); N += [[a, m, q], [m, b, c], [m, c, q]]
    return P2, np.concatenate([O[0], np.array(N, int).reshape(-1, 3)]), f2, vals

def flat(P, F, up, n=25):
    """Lays a piece of surface flat with as little stretch as possible (conformal start, then as rigid as possible). up: a value per point that shall grow upwards. Metres, unmirrored seen from outside."""
    v, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); X = P[v]; m = len(v); a, b, c = X[F[:, 0]], X[F[:, 1]], X[F[:, 2]]; x = unit(b - a); nn = unit(np.cross(b - a, c - a)); y = np.cross(nn, x); q = np.zeros((len(F), 3, 2)); q[:, 1, 0] = ((b - a) * x).sum(1); q[:, 2, 0] = ((c - a) * x).sum(1); q[:, 2, 1] = ((c - a) * y).sum(1)
    ar = np.maximum(q[:, 1, 0] * q[:, 2, 1], 1e-12); e = [q[:, (k + 2) % 3] - q[:, (k + 1) % 3] for k in range(3)]; r = np.repeat(np.arange(len(F)), 3); col = F.ravel(); W = 1 / np.sqrt(ar)
    re = np.stack([e[k][:, 0] * W for k in range(3)], 1).ravel(); im = np.stack([e[k][:, 1] * W for k in range(3)], 1).ravel(); far = int(np.argmax(np.linalg.norm(X - X[0], axis=1))); far2 = int(np.argmax(np.linalg.norm(X - X[far], axis=1))); T = len(F)
    M = sp.bmat([[sp.coo_matrix((re, (r, col)), (T, m)), sp.coo_matrix((-im, (r, col)), (T, m))], [sp.coo_matrix((im, (r, col)), (T, m)), sp.coo_matrix((re, (r, col)), (T, m))]]).tocsc(); fix = [far, far2, m + far, m + far2]; val = np.array([0, np.linalg.norm(X[far] - X[far2]), 0, 0]); free = np.setdiff1d(np.arange(2 * m), fix)
    A = M[:, free]; S = np.zeros(2 * m); S[fix] = val; S[free] = splu((A.T @ A + 1e-12 * sp.eye(len(free))).tocsc()).solve(-(A.T @ (M[:, fix] @ val))); U = np.stack([S[:m], S[m:]], 1)
    if ((U[F[:, 1]] - U[F[:, 0]])[:, 0] * (U[F[:, 2]] - U[F[:, 0]])[:, 1] - (U[F[:, 1]] - U[F[:, 0]])[:, 1] * (U[F[:, 2]] - U[F[:, 0]])[:, 0]).sum() < 0: U[:, 0] *= -1
    x = U[F[:, 1:]] - U[F[:, :1]]; U *= np.sqrt(ar.sum() / np.abs(x[:, 0, 0] * x[:, 1, 1] - x[:, 0, 1] * x[:, 1, 0]).sum())
    cot = [np.clip(-(e[(k + 1) % 3] * e[(k + 2) % 3]).sum(1) / ar, .05, 20) for k in range(3)]; I, J, V = [], [], []
    for k in range(3): i, j = F[:, (k + 1) % 3], F[:, (k + 2) % 3]; I += [i, j]; J += [j, i]; V += [cot[k], cot[k]]
    A = sp.coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), (m, m)).tocsr(); Lp = sp.diags(np.asarray(A.sum(1)).ravel()) - A; lu = splu((Lp + 1e-9 * sp.eye(m)).tocsc())
    for _ in range(n):
        H = np.zeros((len(F), 2, 2))
        for k in range(3): i, j = (k + 1) % 3, (k + 2) % 3; H += np.einsum('n,ni,nj->nij', cot[k], U[F[:, j]] - U[F[:, i]], q[:, j] - q[:, i])
        u, _, w = np.linalg.svd(H); d = np.sign(np.linalg.det(u @ w)); u[:, :, 1] *= d[:, None]; R = u @ w; B = np.zeros((m, 2))
        for k in range(3): i, j = (k + 1) % 3, (k + 2) % 3; g = cot[k][:, None] * np.einsum('nij,nj->ni', R, q[:, j] - q[:, i]); np.add.at(B, F[:, j], g); np.add.at(B, F[:, i], -g)
        U = lu.solve(B)
    w = up[v]; G = np.linalg.lstsq(np.c_[U, np.ones(m)], w, rcond=None)[0][:2]; G /= np.linalg.norm(G); U = U @ np.array([[G[1], G[0]], [-G[0], G[1]]]); return v, F, U - U.min(0)
