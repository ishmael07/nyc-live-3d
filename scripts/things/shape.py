"""The modelling kit for the street things. A thing is one function that is called once per level (0 near, 1 middle, 2 far; -1 = the fine shape that is only baked).
Every piece gets a patch of the picture under a name; the same name at another level uses the same patch, so all levels share what is painted.
Metres; +x looks at the road, y to the right of somebody who looks from the road, z up. In a patch s runs to the right and t down, seen from outside."""
import math, zlib
from contextlib import contextmanager
import numpy as np
from shapely import constrained_delaunay_triangles
from shapely.geometry import Polygon, Point
pi, tau = math.pi, math.tau
K = .89  # all densities times this: the one page has room for so much

def move(x=0, y=0, z=0, rz=0, ry=0, rx=0, k=1):
    """First rx, then ry, then rz (degrees), then the shift. k: size, a number or three."""
    a, b, c = (math.radians(v) for v in (rx, ry, rz)); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    M = np.eye(4); M[:3, :3] = Z @ Y @ X @ np.diag(np.broadcast_to(k, 3).astype(float)); M[:3, 3] = x, y, z; return M
def unit(v): v = np.asarray(v, float); return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))

class Chart:
    """A patch of the picture: w x h metres at den texels a metre."""
    def __init__(s, key, w, h, den, mat, args, layer): s.key, s.w, s.h, s.den, s.mat, s.args, s.layer = key, max(w, 1e-4), max(h, 1e-4), den, mat, args, layer; s.uv, s.P, s.N, s.fine = [], [], [], []; s.no = zlib.crc32(key.encode()) % 100000
    @property
    def px(s): return max(4, min(2000, round(s.w * s.den))), max(4, min(2000, round(s.h * s.den)))

class Thing:
    def __init__(s, name, level, charts=None, den=400):
        s.name, s.L, s.charts, s.den = name, level, {} if charts is None else charts, den; s.M = np.eye(4); s.P, s.N, s.UV, s.X, s.F, s.K = [], [], [], [], [], []; s.n = 0; s.decals = []; s.info = {}; s.use('steel')
    # ---- state
    def use(s, mat, tint=0, glow=0, rust=0, ao=1, layer='solid', den=None, **args): s.mat, s.args, s.mix, s.layer, s.dk = mat, args, (ao, tint, glow, rust), layer, den; return s
    @contextmanager
    def at(s, *a, **k):
        was = s.M; s.M = was @ (a[0] if a and isinstance(a[0], np.ndarray) else move(*a, **k))
        try: yield s
        finally: s.M = was
    def q(s, *n): """One number per level; the fine shape takes the first one, or the last of four."""; return n[3] if s.L < 0 and len(n) > 3 else n[min(max(s.L, 0), min(len(n), 3) - 1)]
    # ---- raw pieces
    def add(s, key, P, N, uv, F, w, h, own=True):
        """uv in metres within the patch."""
        P, N, uv, F = np.asarray(P, float), np.asarray(N, float), np.asarray(uv, float), np.asarray(F, int).reshape(-1, 3)
        if not len(F): return
        key = key if key[0] == '@' else f'{s.name}/{key}'; c = s.charts.get(key); wP = P @ s.M[:3, :3].T + s.M[:3, 3]; wN = unit(N @ np.linalg.inv(s.M[:3, :3])); flip = np.linalg.det(s.M[:3, :3]) < 0
        if flip: F = F[:, ::-1]
        if c is None: c = s.charts[key] = Chart(key, w, h, (s.dk or s.den) * K, s.mat, dict(s.args, _m=s.mix), s.layer); c.by = s.name
        k = np.array([c.w / max(w, 1e-4), c.h / max(h, 1e-4)]); uv = uv * k
        if s.L >= 0 and own and not hasattr(c, 'lev'): c.lev = s.L  # the finest level that has this piece is the one that is painted
        if (s.L < 0 or s.L == getattr(c, 'lev', -9)) and own and (s.L < 0 or not getattr(c, 'full', 0) or c.full == id(s)):
            if s.L < 0: c.fine.append((uv[F], wP[F], wN[F]))
            else: c.uv.append(uv[F]); c.P.append(wP[F]); c.N.append(wN[F]); c.full = id(s) if key[0] != '@' and not s.args.get('once') else 1
        if s.L < 0: return
        s.P.append(wP); s.N.append(wN); s.UV.append(uv); s.K += [key] * len(P); s.X.append(np.tile(s.mix, (len(P), 1))); s.F.append(F + s.n); s.layers = getattr(s, 'layers', []); s.layers.append((s.layer, len(F))); s.n += len(P)
    # ---- turned shapes
    def lathe(s, key, prof, seg, a0=-180, a1=180, sharp=38, w=None):
        """prof: (radius, height) from bottom to top along the outside."""
        if not seg: return
        p = np.asarray([q[:2] for q in prof], float); d = np.diff(p, axis=0); l = np.hypot(*d.T); keep = np.r_[True, l > 1e-6]; p = p[keep]; d = np.diff(p, axis=0); l = np.hypot(*d.T); nr = np.stack([d[:, 1], -d[:, 0]], 1) / l[:, None]; v = np.r_[0, np.cumsum(l)]; H = v[-1]
        R = w or max(1e-3, (p[:, 0] * np.r_[l, 0] + p[:, 0] * np.r_[0, l]).sum() / (2 * H) * 1.12); a = np.radians(np.linspace(a0, a1, seg + 1)); W = R * math.radians(a1 - a0); rows, nrm, vv = [], [], []
        for i in range(len(p)):
            A, B = nr[max(0, i - 1)], nr[min(len(l) - 1, i)]
            if 0 < i < len(p) - 1 and math.degrees(math.acos(np.clip(A @ B, -1, 1))) > sharp: rows += [p[i], p[i]]; nrm += [A, B]; vv += [v[i], v[i]]
            else: m = unit(A * (l[max(0, i - 1)] ** -.5) + B * (l[min(len(l) - 1, i)] ** -.5)); rows.append(p[i]); nrm.append(m); vv.append(v[i])
        rows, nrm, vv = np.array(rows), np.array(nrm), np.array(vv); c, S = np.cos(a), np.sin(a); m, n = len(rows), seg + 1
        P = np.stack([rows[:, 0:1] * c, rows[:, 0:1] * S, np.repeat(rows[:, 1:2], n, 1)], -1).reshape(-1, 3); N = np.stack([nrm[:, 0:1] * c, nrm[:, 0:1] * S, np.repeat(nrm[:, 1:2], n, 1)], -1).reshape(-1, 3)
        uv = np.stack([np.tile(np.linspace(0, W, n), (m, 1)), np.repeat((H - vv)[:, None], n, 1)], -1).reshape(-1, 2); F = []
        for i in range(m - 1):
            if vv[i + 1] - vv[i] < 1e-7: continue
            for j in range(seg):
                q = i * n + j
                if rows[i, 0] > 1e-6: F.append((q, q + 1, q + n))
                if rows[i + 1, 0] > 1e-6: F.append((q + 1, q + n + 1, q + n))
        s.add(key, P, N, uv, F, W, H)
    # ---- straight shapes over an outline
    def prism(s, key, line, z0, z1, r=.004, caps='t', smooth=30, r0=0, share=False, sides=True):
        """line: outline seen from above, against the clock. r: how far its edges are broken (one soft facet with the light of a round edge)."""
        o = np.asarray(line, float); o = o[np.linalg.norm(o - np.roll(o, 1, 0), axis=1) > 1e-7]
        if (o[:, 0] * np.roll(o[:, 1], -1) - o[:, 1] * np.roll(o[:, 0], -1)).sum() < 0: o = o[::-1]
        if s.L > 1 or s.L == 1 and r < .009: r = 0 # a small bevel is in the picture and from some metres on it cannot be seen as a shape
        if s.L > 1 or s.L == 1 and (r0 or 0) < .009: r0 = 0
        n = len(o); e = np.roll(o, -1, 0) - o; l = np.linalg.norm(e, axis=1); d = e / l[:, None]; nm = np.stack([d[:, 1], -d[:, 0]], 1); X, Nn = [], []
        for i in range(n):
            a, b = nm[i - 1], nm[i]; w = math.degrees(math.acos(np.clip(a @ b, -1, 1)))
            if w < smooth: X.append(o[i]); Nn.append(unit(a + b))
            else: k = min(r, l[i - 1] * .4, l[i] * .4); X += [o[i] - d[i - 1] * k, o[i] + d[i] * k]; Nn += [a, b]
        X, Nn = np.array(X), np.array(Nn); m = len(X); per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(X, -1, 0) - X, axis=1))]; W, H = per[-1], z1 - z0; i = np.arange(m + 1) % m; F = []; top, bot = 't' in caps and r > 0, 'b' in caps and (r0 or r) > 0; rb = r0 or r
        if sides:
            za, zb = z0 + (rb if bot else 0), z1 - (r if top else 0); P = np.concatenate([np.c_[X[i], np.full(m + 1, za)], np.c_[X[i], np.full(m + 1, zb)]]); N = np.tile(np.c_[Nn[i], np.zeros(m + 1)], (2, 1)); uv = np.concatenate([np.c_[per, np.full(m + 1, z1 - za)], np.c_[per, np.full(m + 1, z1 - zb)]])
            for j in range(m):
                if per[j + 1] - per[j] > 1e-7: F += [(j, j + 1, j + m + 1), (j + 1, j + m + 2, j + m + 1)]
            if s.cutsides: F = [f for f in F if not s.cutsides(P[list(f)].mean(0), N[f[0]])]
            s.add(key, P, N, uv, F, W, H)
        lo, hi = o.min(0), o.max(0); cw, ch = hi - lo
        for c, z, dz, rr in (('t', z1, 1, r), ('b', z0, -1, rb)):
            if c not in caps: continue
            I = inset(X, Nn, rr); up = np.tile([0, 0, dz], (m, 1)); T = fan(I); T = T if dz > 0 else T[:, ::-1]; U = lambda Q: np.c_[(Q[:, 0] - lo[0]) if dz > 0 else hi[0] - Q[:, 0], hi[1] - Q[:, 1]]
            if rr > 0:
                P = np.concatenate([np.c_[I, np.full(m, z)], np.c_[X, np.full(m, z - dz * rr)]]); N = np.concatenate([up, np.c_[Nn, np.zeros(m)]]); j = np.arange(m); k = (j + 1) % m; ring = np.concatenate([np.c_[j + m, k + m, j], np.c_[k + m, k, j]]); ring = ring if dz > 0 else ring[:, ::-1]; s.add(f'{key}.{"t" if share else c}', P, N, U(np.r_[I, X]), np.r_[T, ring], cw, ch)
            else: s.add(f'{key}.{"t" if share else c}', np.c_[I, np.full(m, z)], up, U(I), T, cw, ch)
    cutsides = None
    def box(s, key, x0, y0, z0, x1, y1, z1, r=.004, caps='tb', **k): s.prism(key, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1, r, caps, **k)
    def disc(s, key, x, y, z, R, seg, h=0, r=.003, caps='t', **k):
        if seg: a = np.arange(seg) / seg * tau; s.prism(key, np.c_[x + R * np.cos(a), y + R * np.sin(a)], z, z + h, r, caps, smooth=70, **k)
    # ---- along a line
    def tube(s, key, path, r, seg, caps=False, squash=1, up=(0, 0, 1), close=False):
        """r: a number or one per point. squash: the second axis (along `up`) is this much of the first."""
        if not seg: return
        p = np.asarray(path, float); m = len(p); r = np.broadcast_to(np.asarray(r, float), m); d = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0)) if close else unit(np.gradient(p, axis=0)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; H = l[-1]; R = max(r.max(), 1e-4); W = tau * R * (1 + squash) / 2
        A = np.zeros((m, 3)); a = np.asarray(up, float); a = a if abs(a @ d[0]) < .95 else np.array([1., 0, 0]) if abs(d[0][0]) < .9 else np.array([0, 1., 0])
        for i in range(m): a = unit(a - d[i] * (a @ d[i])); A[i] = a
        B = np.cross(d, A); t = np.linspace(0, tau, seg + 1); c, S = np.cos(t), np.sin(t); N = B[:, None] * c[:, None] * squash + A[:, None] * S[:, None]; P = p[:, None] + (B[:, None] * c[:, None] + A[:, None] * S[:, None] * squash) * r[:, None, None]
        uv = np.stack(np.broadcast_arrays(np.linspace(0, W, seg + 1), (H - l)[:, None]), -1); F = [(i * (seg + 1) + j, i * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j) for i in range(m - 1) for j in range(seg)] + [(i * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j + 1, (i + 1) * (seg + 1) + j) for i in range(m - 1) for j in range(seg)]
        was = s.args
        if 'edge' not in was: s.args = dict(was, edge=min(.010, R * .45))
        s.add(key, P.reshape(-1, 3), unit(N).reshape(-1, 3), uv.reshape(-1, 2), F, W, H); s.args = was
        if caps:
            for i, k in ((0, -1), (m - 1, 1)): Q = P[i, :-1]; T = fan(np.c_[c[:-1], S[:-1]]); s.add(key + '.e', Q, np.tile(d[i] * k, (seg, 1)), np.c_[(c[:-1] + 1) * r[i], (S[:-1] + 1) * r[i]], T if k > 0 else T[:, ::-1], 2 * R, 2 * R)
    def sweep(s, key, path, line, closed=True, up=(0, 0, 1), smooth=30, caps=True):
        """A section (right, up) along a line of points, hard edges where the section turns."""
        p = np.asarray(path, float); o = np.asarray(line, float); m = len(p); d = unit(np.gradient(p, axis=0)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = len(o); e = np.roll(o, -1, 0) - o; el = np.linalg.norm(e, axis=1); u = np.asarray(up, float); u = u if abs(u @ d[0]) < .95 else np.array([1., 0, 0])
        A = np.zeros((m, 3))
        for i in range(m): u = unit(u - d[i] * (u @ d[i])); A[i] = u
        B = np.cross(d, A); ar = (o[:, 0] * np.roll(o[:, 1], -1) - o[:, 1] * np.roll(o[:, 0], -1)).sum(); g = 1 if ar > 0 else -1; nm = np.stack([e[:, 1], -e[:, 0]], 1) / np.maximum(el, 1e-9)[:, None] * g; per = np.r_[0, np.cumsum(el)]; F, P, N, uv = [], [], [], []; W, H = per[-1], l[-1]
        for j in range(n):
            a, b = o[j], o[(j + 1) % n]; na = nb = nm[j]
            if math.degrees(math.acos(np.clip(nm[j] @ nm[j - 1], -1, 1))) < smooth: na = unit(nm[j] + nm[j - 1])
            if math.degrees(math.acos(np.clip(nm[j] @ nm[(j + 1) % n], -1, 1))) < smooth: nb = unit(nm[j] + nm[(j + 1) % n])
            q = len(P) * 2 * m if False else sum(len(x) for x in P)
            for (x, w, nn) in ((a, per[j], na), (b, per[j + 1], nb)): P.append(p + B * x[0] + A * x[1]); N.append(B * nn[0] + A * nn[1]); uv.append(np.c_[np.full(m, w), H - l])
            for i in range(m - 1): f = [(q + i, q + m + i, q + i + 1), (q + m + i, q + m + i + 1, q + i + 1)]; F += f if g > 0 else [x[::-1] for x in f]
        s.add(key, np.concatenate(P), np.concatenate(N), np.concatenate(uv), F, W, H)
        if caps:
            T = trig(o); lo, hi = o.min(0), o.max(0)
            for i, k in ((0, -1), (m - 1, 1)): s.add(key + '.e', p[i] + B[i] * o[:, :1] + A[i] * o[:, 1:], np.tile(d[i] * k, (n, 1)), np.c_[o[:, 0] - lo[0], hi[1] - o[:, 1]], (T if k > 0 else T[:, ::-1]), *(hi - lo))
    # ---- flat pieces, looking along +x; outline in (right, up)
    def plate(s, key, line, th=.002, holes=(), back='own', r=0, edge=True):
        """back: 'own' picture, 'same' as the front, or None."""
        o = np.asarray(line, float); P, T = flat(o, holes); lo, hi = o.min(0), o.max(0); w, h = hi - lo; uv = np.c_[P[:, 0] - lo[0], hi[1] - P[:, 1]]; n = len(P); s.add(key, np.c_[np.full(n, th / 2), P], np.tile([1, 0, 0], (n, 1)), uv, T, w, h)
        if back: s.add(key if back == 'same' else key + '.b', np.c_[np.full(n, -th / 2), P], np.tile([-1, 0, 0], (n, 1)), np.c_[(hi[0] - P[:, 0]) if back == 'own' else uv[:, 0], uv[:, 1]], T[:, ::-1], w, h, own=back == 'own')
        if edge and th > 0 and s.L < 1:
            for i, L in enumerate([o, *holes]):
                L = np.asarray(L, float); a = (L[:, 0] * np.roll(L[:, 1], -1) - L[:, 1] * np.roll(L[:, 0], -1)).sum(); L = L if (a > 0) == (i == 0) else L[::-1]; m = len(L); E = np.roll(L, -1, 0) - L; el = np.linalg.norm(E, axis=1); nn = np.stack([E[:, 1], -E[:, 0]], 1) / np.maximum(el, 1e-9)[:, None]; per = np.r_[0, np.cumsum(el)]; Q, N, U, F = [], [], [], []
                for j in range(m): k = len(Q); a, b = L[j], L[(j + 1) % m]; Q += [(th / 2, *a), (th / 2, *b), (-th / 2, *b), (-th / 2, *a)]; N += [(0, *nn[j])] * 4; U += [(per[j], 0), (per[j + 1], 0), (per[j + 1], th), (per[j], th)]; F += [(k, k + 2, k + 1), (k, k + 3, k + 2)]
                s.add(f'{key}.r{i}', Q, N, U, F, per[-1], max(th, .003))
    def card(s, key, w, h, two=True, x=0, y=0, z=0):
        """A picture on a stick: w wide around y, from z up, looking along +x."""
        P = [(x, y - w / 2, z), (x, y + w / 2, z), (x, y + w / 2, z + h), (x, y - w / 2, z + h)]; uv = [(0, h), (w, h), (w, 0), (0, 0)]; s.add(key, P, [(1, 0, 0)] * 4, uv, [(0, 1, 2), (0, 2, 3)], w, h)
        if two: s.add(key, P, [(-1, 0, 0)] * 4, uv, [(0, 2, 1), (0, 3, 2)], w, h, own=False)
    # ---- a sheet of points: G[i, j] with i down and j to the right, seen from outside
    def sheet(s, key, G, w, h, step=(1, 1), close=False, flip=False, two=False):
        """step: take every step-th row and column at this level. The fine shape (all points) is what gets baked."""
        G = np.asarray(G, float); m, n = G.shape[:2]; N = normals(G, close); N = -N if flip else N; a, b = step if s.L >= 0 else (1, 1); I = np.unique(np.r_[np.arange(0, m, a), m - 1]); J = np.unique(np.r_[np.arange(0, n, b), n - 1]); uv = np.stack(np.meshgrid(J / (n - 1) * w, I / (m - 1) * h), -1); P = G[np.ix_(I, J)]; Q = N[np.ix_(I, J)] if s.L < 0 else normals(P, close) * (-1 if flip else 1); k = len(J)
        F = [f for i in range(len(I) - 1) for j in range(k - 1) for f in (((i + 1) * k + j, (i + 1) * k + j + 1, i * k + j), ((i + 1) * k + j + 1, i * k + j + 1, i * k + j))]; F = np.array(F); F = F[:, ::-1] if flip else F; X = P.reshape(-1, 3); ok = np.linalg.norm(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]), axis=1) > 1e-10; F = F[ok]
        s.add(key, X, Q.reshape(-1, 3), uv.reshape(-1, 2), F, w, h)
        if two: s.add(key, X, -Q.reshape(-1, 3), uv.reshape(-1, 2), F[:, ::-1], w, h, own=False)
    # ---- small things
    def bolt(s, x, y, z, d=(1, 0, 0), r=.008, h=.006, seg=6, key='@bolt'):
        """Head of a bolt, or with seg 8 and more a rivet."""
        if s.L > 0: return
        d = unit(d); a = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0))); b = np.cross(d, a); M = np.eye(4); M[:3, :3] = np.stack([a, b, d], 1); M[:3, 3] = x, y, z; m = s.mat, s.args, s.dk
        with s.at(M):
            s.args = dict(s.args, once=1); s.dk = 900
            if seg <= 6: s.disc(key, 0, 0, 0, r, seg, h, r * .16)
            else: s.lathe(key + 'r', [(r, 0), (r * .92, h * .45), (r * .6, h * .85), (0, h)], seg)
        s.mat, s.args, s.dk = m
    # ---- pictures laid over the surface: x y z of their middle, the way they look, size, what they do (paint.py)
    def decal(s, what, x, y, z, w, h, d=(1, 0, 0), up=(0, 0, 1), turn=0, deep=.03, on=None, **k):
        if s.L: return
        d = unit(d); r = unit(np.cross(up, d)); u = np.cross(d, r); a = math.radians(turn); r, u = r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a); R = s.M[:3, :3]; s.decals.append((what, R @ np.array([x, y, z], float) + s.M[:3, 3], unit(R @ r), unit(R @ u), unit(R @ d), w, h, deep, on, k))

def normals(G, close=False):
    """Of a sheet, turned so that they look at whoever sees j run to the right and i down."""
    if close: H = np.concatenate([G[:, -2:-1], G, G[:, 1:2]], 1); dj = H[:, 2:] - H[:, :-2]
    else: dj = np.gradient(G, axis=1)
    di = np.gradient(G, axis=0); N = np.cross(di, dj); bad = np.linalg.norm(N, axis=-1) < 1e-14; N = unit(N)
    if bad.any(): N[bad] = unit(np.gradient(G, axis=0) if False else np.where(np.arange(len(G))[:, None, None] < len(G) / 2, [0, 0, 1.], [0, 0, -1.]) * np.ones_like(G))[bad]
    return N
def inset(X, N, r): return X if r <= 0 else X - N * r
def flat(o, holes=()):
    g = Polygon(o, [np.asarray(h) for h in holes]); g = g if g.is_valid else g.buffer(0); T = [np.array(t.exterior.coords)[:3] for t in constrained_delaunay_triangles(g).geoms]; T = [t if (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) > (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) else t[::-1] for t in T]; Q = np.round(np.concatenate(T), 7); P, i = np.unique(Q, axis=0, return_inverse=True); return P, i.reshape(-1, 3)
def trig(o):
    """Triangles over an outline, with the numbers of its points."""
    o = np.asarray(o, float); P, T = flat(o); w = ((P[:, None] - o[None]) ** 2).sum(-1).argmin(1); T = w[T]; return T
def fan(X):
    """Convex outlines get a strip instead of a fan: fewer slivers. Others are cut properly."""
    X = np.asarray(X, float); n = len(X); a = np.roll(X, -1, 0) - X; b = np.roll(a, -1, 0); c = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    if (c < -1e-12).any(): return trig(X)
    T = []; i, j = 0, n - 1
    while j - i > 1: T.append((i, i + 1, j)); i += 1; (j - i > 1) and T.append((i, j - 1, j)); j -= 1
    return np.array(T).reshape(-1, 3)

# ---- outlines
def rect(w, h, x=0, y=0): return [(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)]
def rrect(w, h, r, n=3, x=0, y=0): return [(x + cx + r * math.cos(a), y + cy + r * math.sin(a)) for k, (cx, cy) in enumerate(((w / 2 - r, h / 2 - r), (r - w / 2, h / 2 - r), (r - w / 2, r - h / 2), (w / 2 - r, r - h / 2))) for a in np.linspace(k * pi / 2, (k + 1) * pi / 2, n + 1)]
def ring(R, n, x=0, y=0, a0=0): return [(x + R * math.cos(a0 + i / n * tau), y + R * math.sin(a0 + i / n * tau)) for i in range(n)]
def soft(prof, r, n=2):
    """Rounds the corners of a profile or a line of points (each corner by at most r)."""
    p = [np.asarray(q, float) for q in prof]; o = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, w = a - b, c - b; lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        if min(lu, lw) < 1e-6: o.append(b); continue
        u, w = u / lu, w / lw; g = math.acos(np.clip(u @ w, -1, 1))
        if g > 2.9: o.append(b); continue
        k = min(r / math.tan(g / 2), lu * .48, lw * .48); A, C = b + u * k, b + w * k; o += [(1 - t) ** 2 * A + 2 * t * (1 - t) * b + t * t * C for t in np.linspace(0, 1, n + 1)]
    return np.array(o + [p[-1]])
def curve(pts, n):
    """Smooth line through points."""
    p = np.asarray(pts, float); q = np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]; t = np.linspace(0, len(p) - 1, max(2, n)); i = np.minimum(t.astype(int), len(p) - 2); f = (t - i)[:, None]; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
