"""Things that are not cut from a pattern but drawn as nets of rows and columns: hats, scarves, bags, straps, belts. They go through the same finishing as the coats."""
import numpy as np, scipy.ndimage as nd
from kit import *; from hull import Grid, smin; from tailor import nearest, mixed, Piece; from drape import Drape, weights, neighbours
from finish import *

class Sheets:
    """grids: [(name, P[i, j] places, U[i, j] flat places in metres)] with j to the right and i upwards seen from outside; points at the same place become one."""
    def __init__(s, grids, weld=2e-5):
        X, s.sheet, C, UV, pid, k, s.pieces = [], [], [], [], [], 0, []
        for no, (name, P, U) in enumerate(grids):
            n, m = P.shape[:2]; a = np.arange(n * m).reshape(n, m); q = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4); d = np.linalg.norm(P.reshape(-1, 3)[q[:, 0]] - P.reshape(-1, 3)[q[:, 2]], axis=1) <= np.linalg.norm(P.reshape(-1, 3)[q[:, 1]] - P.reshape(-1, 3)[q[:, 3]], axis=1)
            t = np.where(d[:, None], q[:, [0, 1, 2, 0, 2, 3]], q[:, [0, 1, 3, 1, 2, 3]]).reshape(-1, 3); x = P.reshape(-1, 3); ar = np.linalg.norm(np.cross(x[t[:, 1]] - x[t[:, 0]], x[t[:, 2]] - x[t[:, 0]]), axis=1); t = t[ar > 1e-10]; Q = U.reshape(-1, 2)
            s.pieces.append(Piece(name, x, t, Q, [('low', a[0]), ('right', a[:, -1]), ('high', a[-1, ::-1]), ('left', a[::-1, 0])])); X.append(x); s.sheet.append([None, Q, t]); C.append(t + k); UV.append(Q); pid.append(np.full(len(t), no)); k += n * m
        A = np.concatenate(X); _, first, ids = np.unique(np.round(A / weld).astype(int), axis=0, return_index=True, return_inverse=True); ids = ids.ravel(); s.X = A[first]; k = 0
        for q in s.sheet: q[0] = ids[k:k + len(q[1])]; k += len(q[1])
        s.sheet = [tuple(q) for q in s.sheet]; s.C = np.concatenate(C); s.F = ids[s.C]; s.UV = np.concatenate(UV); s.pid = np.concatenate(pid); s.seams = {}; ok = (s.F[:, 0] != s.F[:, 1]) & (s.F[:, 1] != s.F[:, 2]) & (s.F[:, 2] != s.F[:, 0]); s.C, s.F, s.pid = s.C[ok], s.F[ok], s.pid[ok]
    def flat3(s): return s.UV[s.C]
class Made:
    """Looks to the finisher like a hung garment."""
    def __init__(s, S, W, x=None, body=None): s.S, s.P, s.x, s.W, s.body = S, S.pieces, S.X if x is None else x, W, body
def lengths(P, axis):
    """Way along one direction of a net, in metres."""
    d = np.linalg.norm(np.diff(P, axis=axis), axis=-1); z = np.zeros_like(np.take(d, [0], axis)); return np.concatenate([z, np.cumsum(d, axis)], axis)
def netuv(P, u=None):
    """Flat places for a net: middle row and mean columns give the widths, so that nothing is stretched much."""
    w = lengths(P, 1); v = lengths(P, 0); m = np.median(v, 1); return np.stack([np.broadcast_to(w[len(w) // 2] if u is None else u, P.shape[:2]), np.broadcast_to(m[:, None], P.shape[:2])], -1)
def bones(p, **k):
    """The same weights for all points: bones(p, Head=1)"""
    w = np.zeros(len(p.bones), F32); [w.__setitem__(p.at[n.replace('_', ' ')], v) for n, v in k.items()]; return w / w.sum()
def from_body(L, X, F=None, smooth_=10, only=None):
    """Weights taken over from what the person wears or is underneath (standing pose)."""
    P, T, W = L.solid(); ask = np.ones(len(T), bool) if only is None else only(P[T].mean(1)); t, b, _ = nearest(P, T[ask], X, .4, .03); R = mixed(W, T[ask], t, b)
    if F is not None and smooth_:
        import scipy.sparse as sp
        A = neighbours(len(X), F); A = sp.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
        for _ in range(smooth_): R = .5 * R + .5 * (A @ R)
    return R / R.sum(1, keepdims=True)
