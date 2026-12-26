"""Bending a CARLA body to the measures and lines of another car. The frame of every car: x forward, y left, z up, metres; x = 0 is the middle of its length, the road is z = 0.

Lines are lists of points [(name, a, b), …] or [(a, b), …]. The same names on the body that is bent (bases.py) and in the file of the new car say what belongs to what; between two names the curves are matched by
their length. A name with a star ('cowl*') is a corner, everything else is drawn as a smooth curve through the points."""
from mesh import *
from scipy.interpolate import RBFInterpolator, Akima1DInterpolator
def pts(line):
    """-> names (without star), corners, points (n, 2 or 3)"""
    N, S, P = [], [], []
    for p in line: a = p[0] if isinstance(p[0], str) else None; N.append((a or '').rstrip('*') or None); S.append(bool(a and a.endswith('*'))); P.append([float(v) for v in (p if a is None else p[1:])])
    return N, S, np.array(P)
def smooth(P, step=.02):
    """A smooth curve through a few points, no overshoot -> many points, about step apart; the points themselves are among them. -> points, index of each given one"""
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.maximum(1e-9, np.linalg.norm(np.diff(P, axis=0), axis=1)))]; f = Akima1DInterpolator(d, P, method='makima') if len(P) > 2 else (lambda t: P[0] + (P[1] - P[0]) * (np.asarray(t)[:, None] / d[-1])); out, at = [P[:1]], [0]; n0 = 1
    for a, b in zip(d[:-1], d[1:]): n = max(1, int(np.ceil((b - a) / step))); t = a + (b - a) * np.arange(1, n + 1) / n; out.append(f(t)); n0 += n; at.append(n0 - 1)
    return np.concatenate(out), np.array(at)
def curve(line, step=.02):
    """The drawn curve of a line -> points, {name: index}"""
    N, S, P = pts(line); cuts = [0] + [i for i in range(1, len(P) - 1) if S[i]] + [len(P) - 1]; out, at = [], np.zeros(len(P), int); n0 = 0
    for a, b in zip(cuts[:-1], cuts[1:]): q, k = smooth(P[a:b + 1], step); at[a:b + 1] = k + n0; out.append(q if b == len(P) - 1 else q[:-1]); n0 += len(q) - 1
    return np.concatenate(out), {n: int(at[i]) for i, n in enumerate(N) if n}
def pairs(src, dst, step=.07):
    """Points of two curves that belong together -> (n, 3), (n, 3)"""
    A, a = curve(src); B, b = curve(dst); names = [n for n in a if n in b]; names.sort(key=lambda n: b[n]); assert len(names) > 1, ('no two names in common', list(a), list(b)); S, D = [], []
    for u, v in zip(names[:-1], names[1:]):
        s, d = A[a[u]:a[v] + 1], B[b[u]:b[v] + 1]; assert len(s) > 1 and len(d) > 1, f'{u} … {v}: not in the same order'; n = max(2, int(np.ceil(np.linalg.norm(np.diff(d, axis=0), axis=1).sum() / step)) + 1); f = lambda q: (lambda L: np.stack([np.interp(np.linspace(0, L[-1], n), L, q[:, k]) for k in range(q.shape[1])], 1))(np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); k = slice(None) if v == names[-1] else slice(0, -1); S.append(f(s)[k]); D.append(f(d)[k])
    return np.concatenate(S), np.concatenate(D)
class Bend:
    """A smooth change of space. pull(from, to, axes): points of the old body and where they go; axes: which of x, y, z it says something about. All is done on both sides alike."""
    def __init__(s, stiff=2e-4): s.S, s.D, s.A, s.W, s.stiff, s.f = [], [], [], [], stiff, None
    def pull(s, src, dst, axes='xyz', loose=1.):
        src, dst = np.atleast_2d(np.asarray(src, float)), np.atleast_2d(np.asarray(dst, float)); s.S.append(src); s.D.append(dst); s.A.append(np.tile([c in axes for c in 'xyz'], (len(src), 1))); s.W.append(np.full(len(src), float(loose))); s.f = None
    def _fit(s):
        S, D, A, W = (np.concatenate(v) for v in (s.S, s.D, s.A, s.W)); m = [1, -1, 1]; off = np.abs(S[:, 1]) > 1e-6; S, D, A, W = np.r_[S, S[off] * m], np.r_[D, D[off] * m], np.r_[A, A[off]], np.r_[W, W[off]]; s.f = []
        for k in range(3):
            a = A[:, k]; key = np.round(S[a] / .004).astype(int); _, u, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); d = np.bincount(inv, (D - S)[a, k]) / np.bincount(inv)  # two that sit on the same place are averaged
            s.f.append(RBFInterpolator(S[a][u], d, kernel='cubic', degree=1, smoothing=s.stiff * W[a][u]))
    def __call__(s, P):
        P = np.asarray(P, float); 
        if s.f is None: s._fit()
        X = P.reshape(-1, 3); K, inv = np.unique(np.round(X * 1e5).astype(np.int64), axis=0, return_inverse=True); K = K / 1e5; d = np.stack([np.concatenate([f(K[i:i + 20000]) for i in range(0, len(K), 20000)]) for f in s.f], 1); return (X + d[inv.reshape(-1)]).reshape(P.shape)
    def soup(s, q):
        """Bends triangles with their normals."""
        P = q.P.reshape(-1, 3); N = q.N.reshape(-1, 3); X = s(P); e = 1e-3; J = [(s(P + np.eye(3)[k] * e) - X) / e for k in range(3)]; n = N[:, :1] * np.cross(J[1], J[2]) + N[:, 1:2] * np.cross(J[2], J[0]) + N[:, 2:] * np.cross(J[0], J[1]); q.k['P'] = X.reshape(q.P.shape); q.k['N'] = norm(n).reshape(q.N.shape); return q
    def off(s):
        """How far each given point is missed, in metres (a sign that two of them contradict each other)."""
        S, D, A = (np.concatenate(v) for v in (s.S, s.D, s.A)); return np.abs((s(S) - D) * A).max(1), S
