"""A garment from its pieces to its folds: first with large triangles, then with small ones, while the arms come down from the pose of the pattern to where people carry them."""
import time, numpy as np
from kit import *; from block import ARM; from drape import *; from tailor import Sewn, nearest

class Hung:
    """pieces: block.py; d: Dummy (dressed body in the pose of the pattern); stuff: settings per piece: dict(name or '' for all: dict(mass, warp, weft, shear, bend, wide, long_, ...)); stack: names of pieces from the inside out, where they lie on each other."""
    def __init__(s, pieces, d, stuff, stack=(), over=(), ties=None, thick=.005, spread=12, arms=('sleeveL', 'sleeveR'), log=print, extra=None, rest=0):
        s.P, s.d, s.stuff, s.stack, s.over, s.ties, s.thick, s.spread, s.arms, s.log, s.extra, s.flatness = pieces, d, stuff, stack, over, ties, thick, spread, arms, log, extra, rest; s.no = {q.name: i for i, q in enumerate(pieces)}; s.t0 = time.time(); s.D = None
        p = d.p; dom = np.array([any(k in b for k in ARM) for b in p.bones])[p.BI[np.arange(len(p.P)), p.BW.argmax(1)]]; s.far = dom[d.F].sum(1) >= 2
    def say(s, *a): s.log(*a, f'{time.time() - s.t0:.1f} s') if s.log else None
    def has(s, S, names): m = np.zeros(len(S.X), bool); [m.__setitem__(S.sheet[s.no[n]][0], True) for n in names if n in s.no]; return m
    def tris(s, S, names): return np.nonzero(np.isin(S.pid, [s.no[n] for n in names if n in s.no]))[0]
    def value(s, S, key, default):
        """A setting for every triangle; it may be a function of the flat places (u, v) of the middle of the triangles."""
        a = np.full(len(S.F), float(default)); mid = S.flat3().mean(1)
        for n, v in s.stuff.items():
            if key in v: k = np.ones(len(a), bool) if n == '' else S.pid == s.no[n] if n in s.no else np.zeros(len(a), bool); a[k] = v[key](mid[k, 0], mid[k, 1]) if callable(v[key]) else v[key]
        return a
    def cloth(s, S, X):
        """Rest shape, stiffness, layers and ties for this size of triangles."""
        h = S.h; V = lambda k, d_: s.value(S, k, d_); D = Drape(X, S.F, rest_of(S, wide=V('wide', 1), long_=V('long_', 1), flat=s.flatness), mass=V('mass', .6), warp=V('warp', 4000), weft=V('weft', 4000), shear=V('shear', 900), bend=V('bend', 2e-4), thick=s.thick, radius=.4 * h, mu=.35, air=V('air', 0) if any('air' in v for v in s.stuff.values()) else None)
        a = D.angles(S.X); f = np.zeros(len(a)); pid = S.pid[D.T]; f = a * V('shape', 0)[D.T].mean(1); turn = np.abs(a) > 1.2; f[turn] = a[turn]; D.rest = f32(f); D.kb = f32(np.where(turn, D.kb * 8, D.kb))   # what was folded sharply by the iron stays folded
        N = normals(S.X, S.F); below = []
        for names in s.stack:
            opt = names if isinstance(names, dict) else {}; names = opt.get('on', names); names = [names] if isinstance(names, str) else names
            if below:
                T = s.tris(S, below); i = np.nonzero(s.has(S, names))[0]; t, B, dist = nearest(X, S.F[T], X[i], .03); ok = (t >= 0) & (dist > .0008) & (B.min(1) > 1e-4); i, t, B = i[ok], T[t[ok]], B[ok]; own = (S.F[t] == i[:, None]).any(1); i, t, B = i[~own], t[~own], B[~own]
                tri = X[S.F[t]]; n = unit(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])); hgt = ((X[i] - mixed_(tri, B)) * n).sum(1); ok = hgt > .0008; lo = np.minimum(.0045, hgt * .9); D.layer(i[ok], t[ok], B[ok], lo[ok], np.maximum(.010, hgt[ok] + .003), down=opt.get('down', 25), along=opt.get('along', 0))
            below += names
        if s.ties: s.ties(s, S, D, X)
        return D
    def start(s, S): X = S.X.copy(); return s.over(s, S, X) if s.over else X
    def go(s, sizes=(.016, .008), poses=((36, 10), (30, 12), (24, 14), (18, 16), (13, 18)), steps=((250, 1200), (150, 1200)), dt=(1 / 2000, 1 / 3500), posing=None):
        d, p = s.d, s.d.p; posing = posing or (lambda a, e: pose(p, arm=a, elbow=e)); fields = []
        for k, q in enumerate(poses):
            A = posing(*q); X, N = skin(p.P, p.BI, p.BW, A, p.N); fields.append((A, kept(f'{d.key}-{q[0]}-{q[1]}', lambda: d.g.solid(d.g.band(X, d.F)[0])), X, N))
        s.say('bodies'); prev = None
        for lv, h in enumerate(sizes):
            S = Sewn(s.P, h); X = s.start(S); slv = s.has(S, s.arms); W = weights(S.X, S.F, (d.X, d.F, p.BI, p.BW, len(p.bones)), group=[(slv, np.ones(len(d.F), bool)), (~slv, ~s.far)], smooth_=int(s.spread * (.012 / h) ** 2)); D = s.cloth(S, X); A0 = d.A
            if prev is None:
                for k, (A1, f, _, _) in enumerate(fields):
                    if k: D.x = f32(move(D.x, W, A0, A1)); D.v *= 0
                    A0 = A1; D.body(d.g, f); D.run(steps[lv][1] if k == len(fields) - 1 else steps[lv][0], dt[lv])
            else: D.x = f32(S.carry(*prev)); D.body(d.g, fields[-1][1]); D.run(steps[lv][1], dt[lv])
            q, D.damp = D.damp, 60; D.run(200, dt[lv]); D.damp = q                    # comes to rest
            s.say(f'{h * 1000:.0f} mm', len(S.X), 'points', len(S.F), 'triangles, speed', round(D.speed, 2), 'touching', D.pairs); prev = S, D.x.astype(float)
        s.S, s.D, s.W, s.x, s.A, s.body = S, D, W, D.x.astype(float), fields[-1][0], fields[-1][2:]; return s
    def light(s):
        """Lets go of everything the finisher does not need, so that it can be kept in a file."""
        for k in ('d', 'D', 'over', 'ties', 'log', 'stuff', 'extra'): setattr(s, k, None)
        return s
def mixed_(tri, B): return np.einsum('nk,nki->ni', B, tri)
def lapped(names, under, inf, amt=.007, extra=.007):
    """The upper front starts a little above the lower one, and above its lapel where that begins."""
    def f(s, S, X):
        edge, top, zn = inf['over'], inf['top'], inf['zn']; N = normals(S.X, S.F); m = s.has(S, names) & ~s.has(S, under); x, z = S.X[:, 0], S.X[:, 2]; a = smooth(max(.05, edge * 1.6 + .03), edge * 1.1, x) * smooth(zn - .018, zn - .098, z) * (amt + extra * smooth(top - .03, top + .01, z) * smooth(top + .16, top + .06, z)); X = X.copy(); X[m] += (N * a[:, None])[m]; return X
    return f
