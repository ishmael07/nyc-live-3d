"""A car whose upper half is made out of numbers, too: for upright bodies (big SUVs, pickups) that no CARLA body comes close to. Roof, pillars, windscreen, rear end and bonnet are one solid - a few faces with rounded edges between
them -, windows and everything else are drawn into it the way panel.py draws into the sheet below. See makes/explorer.py for a whole one.

    c = Own(hubs=…, r=…, plan=[…], z=(lowest edge, highest seam), house=House(wall=…, roof=…, front=…, rear=…, edges=…, bonnet=…))
    sections of the sheet as in car.py: c.s.nose, c.s.side, c.s.tail
    c.join(belt=[(x, z), …], tail=[(y, z), …], zip_=[(x from, x to)])     where the sheet ends below the windows, and across the tail
    with c.on('side') | 'front' | 'rear' | 'roof' | 'bonnet':   c.window(…), c.raised(…), c.gap(…), c.lamp(…) … on that face
        points are (x, z) on the side, (y, z) on front and rear, (x, y) on roof and bonnet
    c.inside(…); return c.finish(…)

Frame: x ahead, y left, z up; only the left half is described."""
from car import *; from contextlib import contextmanager
from scipy.interpolate import CubicSpline, RBFInterpolator
def line(p):
    """A smooth curve through [(t, v), …], straight on beyond its ends."""
    p = np.array(sorted(p), float)
    if len(p) == 1: return lambda t: np.full(np.shape(t), p[0, 1])
    f = CubicSpline(p[:, 0], p[:, 1], bc_type='natural') if len(p) > 2 else (lambda t, k=0: (p[0, 1] + (p[1, 1] - p[0, 1]) * (t - p[0, 0]) / (p[1, 0] - p[0, 0])) if not k else np.full(np.shape(t), (p[1, 1] - p[0, 1]) / (p[1, 0] - p[0, 0]))); a, b = p[0, 0], p[-1, 0]
    def g(t): t = np.asarray(t, float); u = np.clip(t, a, b); return f(u) + np.where(t < a, f(np.array(a), 1), np.where(t > b, f(np.array(b), 1), 0)) * (t - u)
    return g
step_ = lambda t: (lambda u: u * u * u * (10 + u * (6 * u - 15)))(np.clip(t, 0, 1))
def smax(a, b, k):
    """The larger of two, with a rounded edge between them about k wide."""
    h = np.clip(1 - np.abs(a - b) / k, 0, 1); return np.maximum(a, b) + k * h * h * h * (1 + .5 * (1 - h)) / 6
class House:
    """wall: (z low, z high, [(x, y at the low height, y at the high one), …], how much it bulges between them); roof: ([(x, z), …] over the middle, how much lower it is at the side, half of its width); front, rear: ([(x, z), …] in the middle, how far it
    stands back at half of the width, that half, [how it leans: dx/dz]); edges: how wide the rounding is: a (windscreen to side), cant (side to roof), header (windscreen to roof), d (side to rear), top (rear to roof); bump: f(x, y, z) -> to add to rear;
    bonnet: dict(edge=[(x, y), …] its outline from the middle of the nose to the windscreen, sections=[(x, [(y, z), …]), …], ridges=[([(x, y), …], height, inner width, outer width)])"""
    def __init__(h, wall, roof, front, rear, edges, bonnet, spoiler=None):
        z0, z1, W, b = wall; lo, hi = line([(x, a) for x, a, _ in W]), line([(x, a) for x, _, a in W]); h.Y = lambda x, z: (lambda t: lo(x) + (hi(x) - lo(x)) * t + 4 * b * t * (1 - np.minimum(t, 1.3)))((z - z0) / (z1 - z0)); R, cr, rw = roof; r = line(R); h.Z = lambda x, y: r(x) - cr * (np.abs(y) / rw) ** 2.4; F, fb, fw = front[:3]; f = line([(z, x) for x, z in F]); h.Xf = lambda y, z: f(z) - fb * (np.abs(y) / fw) ** 2.2; B, bb, bw = rear[:3]; g = line([(z, x) for x, z in B]); h.Xr = lambda y, z: g(z) + bb * (np.abs(y) / bw) ** 2.6 - (spoiler[1] * step_((z - spoiler[0]) / spoiler[2]) if spoiler else 0)
        n = lambda q: np.hypot(1, np.polyfit([b for a, b in q], [a for a, b in q], 1)[0]); h.nf, h.nr, h.e, h.bon = n(F), n(B), edges, bonnet; h.top = max(z for x, z in R); h.warp = None
        if bonnet:
            P = []
            for x, q in bonnet['sections']: c = smooth(np.array(q, float), .05)[0]; P += [(x, y, z) for y, z in c]; 
            P = np.array(P); s = P[:, 1] > 1e-6; P = np.r_[P, P[s] * [1, -1, 1]]; f_ = RBFInterpolator(P[:, :2] * [.6, 1], P[:, 2], kernel='cubic', degree=1, smoothing=1e-5); X, Y = np.arange(P[:, 0].min() - .15, P[:, 0].max() + .16, .03), np.arange(-1.05, 1.06, .03); G = f_(np.stack(np.meshgrid(X * .6, Y, indexing='ij'), -1).reshape(-1, 2)).reshape(len(X), len(Y)); s_ = RectBivariateSpline(X, Y, G)
            def H(x, y):
                z = s_.ev(x, y)
                for L, much, a, b in bonnet.get('ridges', ()): L = LineString(L); p = shapely.points(x, np.abs(y)); d = shapely.distance(L, p); q = shapely.line_interpolate_point(L, shapely.line_locate_point(L, p)); t = shapely.line_locate_point(L, p, normalized=True); e = step_(np.minimum(t, 1 - t) * L.length / .3); z = z + much * e * np.exp(-(d / np.where(np.abs(y) < shapely.get_y(q), a, b)) ** 2)
                return z
            h.H = H
    def F(h, P):
        """How far a place lies outside (more or less metres, exactly 0 on the skin)."""
        x, y, z = P[..., 0], np.abs(P[..., 1]), P[..., 2]; e = h.e; s, t, f, r = y - h.Y(x, z), z - h.Z(x, y), (x - h.Xf(y, z)) / h.nf, (h.Xr(y, z) - x) / h.nr
        w = step_((f - t) / .12 + .5); v = step_((r - t) / .12 + .5); k = np.where(x > 0, e['cant'] + (e['a'] - e['cant']) * w, e['cant'] + (e['d'] - e['cant']) * v); return smax(smax(smax(t, f, e['header']), r, e['top']), s, k)
    def G(h, P, e=1e-4): g = np.stack([h.F(P + np.eye(3)[k] * e) - h.F(P - np.eye(3)[k] * e) for k in range(3)], -1); return norm(g)
    def down(h, P, n=12):
        """The place on the skin next to P."""
        P = np.asarray(P, float).copy(); e = 1e-4
        for _ in range(n): f = h.F(P); g = np.stack([(h.F(P + np.eye(3)[k] * e) - h.F(P - np.eye(3)[k] * e)) / 2 / e for k in range(3)], -1); P -= g * (f / np.maximum(.05, (g * g).sum(-1)))[..., None] * .9
        return P
    def cast(h, P, d, lo, hi):
        """From P + lo d (inside) to P + hi d (outside): where the skin is."""
        d = np.asarray(d, float); a, b = np.broadcast_to(np.asarray(lo, float), (len(P),)).copy(), np.broadcast_to(np.asarray(hi, float), (len(P),)).copy()
        for _ in range(19): m = (a + b) / 2; o = h.F(P + d * m[:, None]) > 0; b = np.where(o, m, b); a = np.where(o, a, m)
        return P + d * ((a + b) / 2)[:, None]
    def edge(h, kind, t):
        """The line where two faces are parted, on the rounding between them; t: heights (a, d), x (cant) or y (header, top)."""
        t = np.asarray(t, float); y = np.full(len(t), .8); z = np.full(len(t), h.top); x = np.zeros(len(t))
        for _ in range(30):
            if kind == 'a': z = t; x = h.Xf(y, z); y = h.Y(x, z)
            elif kind == 'd': z = t; x = h.Xr(y, z); y = h.Y(x, z)
            elif kind == 'cant': x = t; y = h.Y(x, z); z = h.Z(x, y)
            elif kind == 'header': y = t; x = h.Xf(y, z); z = .5 * z + .5 * h.Z(x, y)
            else: y = t; x = h.Xr(y, z); z = h.Z(x, y)
        return h.cast(np.stack([x, y, z], 1), norm(np.array(dict(a=(.6, .8, 0), d=(-1, 1, 0), cant=(0, 1, 1), header=(.4, 0, 1), top=(-1, 0, 1))[kind], float)), -.22, .02)
class Face(Sheet):
    """One face of the house as something one can draw on; (u, v): side (x + 10, z), front and rear (y, z), roof and bonnet (y, x + 10)."""
    def __init__(s, h, kind, step=.016): s.house, s.kind, s.step = h, kind, step; s.q, s.gone, s.lit = [], [], []; s.S = 99.; s.z = np.array([-9., 99.]); s.h = 1; s.taken = None; s.shift = None
    def uv(s, P): P = np.asarray(P, float).reshape(-1, 3); return np.stack([P[:, 0] + 10, P[:, 2]], 1) if s.kind == 'side' else np.stack([P[:, 1], P[:, 2]], 1) if s.kind in ('front', 'rear') else np.stack([P[:, 1], P[:, 0] + 10], 1)
    def place(s, uv, warp=True):
        u, v = uv.T; h = s.house; o = np.zeros(len(u))
        if s.kind == 'side': x, z = u - 10, v; y = h.Y(x, z); P = h.cast(np.stack([x, y, z], 1), (0, 1., 0), -.5, .01)
        elif s.kind == 'front': x = h.Xf(u, v); P = h.cast(np.stack([x, u, v], 1), (1., 0, 0), -.9, .01)
        elif s.kind == 'rear': x = h.Xr(u, v); P = h.cast(np.stack([x, u, v], 1), (-1., 0, 0), -.6, .01)
        elif s.kind == 'roof': z = h.Z(v - 10, u); P = np.stack([v - 10, u, z], 1); P = h.cast(P, (0, 0, 1.), np.where(h.F(P - [0, 0, .035]) < 0, -.035, -.6), .01)  # near the spoiler a plumb line meets the rear window first: that is not the roof
        else: return np.stack([v - 10, u, h.H(v - 10, u)], 1)
        return h.warp(P) if warp and h.warp else P
    def at(s, uv, d=0.):
        uv = np.asarray(uv, float).reshape(-1, 2); K, inv = np.unique(np.round(uv * 1e6).astype(np.int64), axis=0, return_inverse=True); inv = inv.reshape(-1); k = K / 1e6; e = 1.5e-3; P = s.place(k); A = [s.place(k + np.array(o) * e) for o in ((1, 0), (-1, 0), (0, 1), (0, -1))]; n = norm(np.cross(A[0] - A[1], A[2] - A[3])); w = dict(side=[0, 1, 0], front=[1, 0, 0], rear=[-1, 0, 0]).get(s.kind, [0, 0, 1]); n *= np.where(n @ np.array(w, float) < 0, -1, 1)[:, None]; return P[inv] - n[inv] * np.broadcast_to(d, (len(uv),))[:, None], n[inv]
    def spot(s, view, a, z): a, z = np.atleast_1d(np.asarray(a, float)), np.atleast_1d(np.asarray(z, float)); return np.stack([a + 10, z], 1) if s.kind == 'side' else np.stack([a, z], 1) if s.kind in ('front', 'rear') else np.stack([z, a + 10], 1)
    def draw(s, view, L, closed=True, step=.012):
        q = [(p[0] if isinstance(p[0], str) else '', *s.spot('', p[-2], p[-1])[0]) for p in L]
        if not closed: return curve(q, step)[0]
        i = next((i for i, p in enumerate(q) if p[0].endswith('*')), None)
        if i is None: q = [('q%d' % i, *p[1:]) for i, p in enumerate(q[-2:] + q + q[:3])]; C, at = curve(q, step); return C[at['q2']:at['q%d' % (len(q) - 3)]]
        C = curve(q[i:] + q[:i + 1], step)[0]; return C[:-1]
    def solve(s): return s
    def sym(s, g):  # as in Sheet, but the second number may be larger than 9 here
        if s.kind == 'side' or g.is_empty or g.bounds[0] >= 1e-3: return g
        g = shapely.intersection(g, shapely.box(-1e-4, -9, 99, 99)); return unary_union([g, shapely.affinity.scale(g, -1, 1, origin=(0, 0))]).buffer(1e-5, join_style='mitre')
    def under(s): return shapely.box(-1e-9, -9, 99, 99)
class Own(Car):
    def __init__(c, hubs, r, plan, house, z=(.2, 1.7), stiff=.004, step=.016):
        f, b = (np.array(h, float) for h in hubs); m = np.array([1, -1, 1]); c.hubs = dict(Wheel_Front_Left=f, Wheel_Front_Right=f * m, Wheel_Rear_Left=b, Wheel_Rear_Right=b * m); c.f, c.r_, c.R = f, b, r; c.s = c.low_sheet = Sheet(plan, z, step, stiff); c.extra = []; c.taken = None; c.hang = {}; c.paints = []; c.h = house; c.face = {k: Face(house, k, .02 if k in ('roof', 'bonnet') else .016) for k in ('side', 'front', 'rear', 'roof') + (('bonnet',) if house.bon else ())}
    @contextmanager
    def on(c, kind):
        s, t = c.s, c.taken; f = c.face[kind]; c.s, c.taken = f, f.taken
        try: yield f
        finally: f.taken = c.taken; c.s, c.taken = s, t
    def join(c, belt, tail=None, zip_=(), near=.07, hold=None, wide=.10, bed=None, foot=.8):
        """Where the sheet ends: round the bonnet (its edge), below the windows (belt, from the windscreen backwards), across the tail (from the corner to the middle). zip_: there both run into each other without a step. bed: a pickup: [(x, y, z), …] the rail from the cab to the middle of the tailgate instead of tail; foot: how far down the back of the cab goes then."""
        h, f = c.h, c.face; zl = belt[-1][-1]; b0 = belt[0][-1]; e = np.arange(b0 if h.bon else belt[0][-1], h.top, .02); clean = lambda P: P[np.isfinite(P).all(1)]
        A = h.edge('a', np.r_[np.arange(b0, h.top - h.e['header'] * .5 - .05, .02)]); D = h.edge('d', np.r_[np.arange(zl, h.top - h.e['top'] * .5 - .06, .02)]); xa, xd = A[-1, 0], D[-1, 0]; K = h.edge('cant', np.arange(xa - .10, xd + .10, -.03)); y1, y2 = K[0, 1], K[-1, 1]; H = h.edge('header', np.arange(y1 - .10, 0, -.03).tolist() + [0]); T = h.edge('top', np.arange(y2 - .10, 0, -.03).tolist() + [0]); H[-1, 1] = T[-1, 1] = 0
        def corner(p, q, r): m = h.down(np.array([(p + q + r) / 3 + [0, .02, .02]]))[0]; W = lambda a: h.down(np.linspace(a, m, 6)); return W(p), W(q), W(r)
        a, k, t = corner(A[-1], K[0], H[0]); A, K, H = np.r_[A, a[1:]], np.r_[k[:0:-1], K], np.r_[t[:0:-1], H]; a, k, t = corner(D[-1], K[-1], T[0]); D, K, T = np.r_[D, a[1:]], np.r_[K, k[1:]], np.r_[t[:0:-1], T]; c.lines3 = dict(A=A, D=D, K=K, H=H, T=T)
        U = f['side'].uv; bl = curve([(p[0] if isinstance(p[0], str) else '', *p[-2:]) for p in belt], .02)[0]; bl[0, 0] = max(bl[0, 0], A[0, 0]); bl = bl[bl[:, 0] <= A[0, 0] + 1e-9]; bl[0] = [A[0, 0], bl[0, 1]]; bl[-1] = [D[0, 0], zl]; B3 = f['side'].place(bl + [10, 0], False); B3[0], B3[-1] = A[0], D[0]
        if bed: tail = [(D[0, 1], zl), (0, zl)]
        tl = curve([(p[0] if isinstance(p[0], str) else '', *p[-2:]) for p in tail], .02)[0]; tl = np.r_[[[D[0, 1], zl]], tl[tl[:, 0] < D[0, 1] - .01]]; tl[-1, 0] = 0; T3 = f['rear'].place(tl, False); T3[0] = D[0]
        if h.bon: E = curve([(p[0] if isinstance(p[0], str) else '', *p[-2:]) for p in h.bon['edge']], .02)[0]; E[0, 1] = 0; E3 = np.c_[E, h.H(*E.T)]
        else: E3 = np.zeros((0, 3))
        P = np.r_[E3, B3, curve([(p[0] if isinstance(p[0], str) else '', *p[-3:]) for p in bed], .02)[0] if bed else T3[1:]]; P = P[np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-4]]; c.seam3 = P; s = c.s; G = []
        for g, kind in ((c._net(f['side'], (belt[-1][-2] - .3 + 10, bl[0, 0] + .02 + 10), (min(b0, zl) - .10, max(bl[:, 1].max(), b0) + .10)), 0), (c._net(f['rear'], (0, D[0, 1] + .03), (min(tl[:, 1]) - .09, max(tl[:, 1]) + .10)), 1)): G.append(g)
        c.top = join(G[:1] if bed else G); hold = hold or [(bl[-1, 0] - .6, bl[0, 0])]; uz = s.flat(P)[0]; uz[0, 0], uz[-1, 0] = 0, s.S; m0 = ~np.any([(P[:, 0] >= a) & (P[:, 0] <= b) for a, b in hold], axis=0); s.through(P[m0], 2.) if m0.any() else 0
        for a, b in hold: m = (P[:, 0] >= a) & (P[:, 0] <= b); k = s.tie(c.top, LineString(uz[m]), near); print(f'  seam {a:.2f} … {b:.2f}: {k:.0%} of the sheet found the body')
        s.solve(); c.uz = uz; c.low = shapely.make_valid(Polygon(np.r_[uz, [[s.S, s.z[0]], [0, s.z[0]]]])); edge = LineString(uz); T_ = s.at(uz)[0]; m = np.any([(P[:, 0] > a) & (P[:, 0] < b) for a, b in zip_], axis=0) if len(zip_) else np.zeros(len(P), bool); print(f'  house and sheet are {np.median(np.linalg.norm(T_ - P, axis=1)[m]) * 1e3 if m.any() else 0:.1f} mm apart in the middle, {np.linalg.norm(T_ - P, axis=1)[m].max() * 1e3 if m.any() else 0:.1f} at most')
        zmax = P[m, 2].max() + wide if m.any() else 0
        def warp(Q):
            w = np.zeros(len(Q)); 
            for a, b in zip_: w = np.maximum(w, step_((Q[:, 0] - a) / .08) * step_((b - Q[:, 0]) / .08))
            i = np.flatnonzero((w > 0) & (Q[:, 2] < zmax) & (Q[:, 1] > -.05))
            if len(i): u, _ = s.flat(Q[i]); d = shapely.distance(edge, shapely.points(u)); k = step_(1 - d / wide) * w[i]; Q = Q.copy(); Q[i] += (s.at(u)[0] - Q[i]) * k[:, None]
            return Q
        h.warp = warp if m.any() else None; pol = lambda *L: shapely.make_valid(Polygon(np.concatenate(L)).buffer(0)); f['side'].dom = pol(U(B3)[::-1], U(A), U(K), U(D)[::-1]); up = lambda q, mid: np.r_[q, [[0, q[-1, 1]]]]
        V = f['front'].uv; f['front'].dom = pol(V(A), V(H), [[0, b0 - .03], [A[0, 1], b0 - .03]]); f['rear'].dom = pol(V(D), V(T), V(T3)[::-1]) if not bed else pol(V(D), V(T), [[0, foot], [D[0, 1], foot]]); R = f['roof'].uv; f['roof'].dom = pol(R(H)[::-1], R(K), R(T))
        if h.bon: f['bonnet'].dom = pol(f['bonnet'].uv(E3), [[0, E[-1, 0] + 10]]); c.taken = None
        return c
    def _net(c, f, a, b, d=.03): T = cells(shapely.box(a[0], b[0], a[1], b[1]), d).reshape(-1, 2); P = f.place(T, False); k = (np.abs(c.h.F(P)).reshape(-1, 3) < .003).all(1); P = P[np.repeat(k, 3)]; return tinted(Soup(P.reshape(-1, 3, 3), np.zeros((len(P) // 3, 3, 3)), np.zeros((len(P) // 3, 3, 2))), 'paint') if len(P) else None
    # ------------------------------------------------ what is drawn on the house
    def window(c, g, black=.022, deep=.004, wall='gloss', inner=.02, step=.05):
        """A pane, a little below the skin, with a black edge under it."""
        s = c.s; g = c.take(shapely.intersection(g, s.dom) if hasattr(s, 'dom') else g); s.wall(g, 0, deep + inner, wall, lip=.002); i = g.buffer(-.0019, join_style='mitre'); s.plate(i, deep, 'glass', step)
        if black: s.plate(shapely.difference(i, i.buffer(-black)), deep + .003, 'gloss', step)
        return g
    def black(c, g, out=-.001, M='gloss'): return c.raised(shapely.intersection(g, c.s.dom) if hasattr(c.s, 'dom') else g, M, out, .006, .0015)
    def tube(c, kind, P, r=.016, M='satin', rise=.05, feet=()):
        """A rail over the roof through the places (x, y) (rise above it), or through (x, y, z)."""
        P = np.array(P, float); C = smooth(P, .05)[0]
        if P.shape[1] == 2: C = np.c_[C, c.face['roof'].at(np.stack([C[:, 1], C[:, 0] + 10], 1))[0][:, 2] + np.minimum(rise, 9)]; e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; e = np.minimum(e, e[-1] - e); C[:, 2] -= (rise + r) * (1 - np.sqrt(np.clip(1 - (1 - np.clip(e / .13, 0, 1)) ** 2, 0, 1)))
        c.sweep(C, [(r * np.cos(a), r * np.sin(a)) for a in np.arange(12) * np.pi / 6], M)
    def sweep(c, C, sec, M, up=(0, 0, 1.), both=True, caps=True, hard=False):
        """A section [(across, up), …] drawn along the line C."""
        C = np.asarray(C, float); t = norm(np.gradient(C, axis=0)); a = norm(np.cross(t, up)); b = np.cross(a, t); sec = np.array(sec, float); n = len(sec); e = np.roll(sec, -1, 0) - sec; o = norm(np.stack([e[:, 1], -e[:, 0]], 1)); o *= np.sign((o * (sec + e / 2 - sec.mean(0))).sum(1).sum() or 1); at_ = lambda i, q: C[i] + a[i] * q[0] + b[i] * q[1]; dr = lambda i, q: a[i] * q[0] + b[i] * q[1]; L = []
        for j in range(n):
            k = (j + 1) % n; n0 = o[j] if hard else norm(o[j] + o[j - 1]); n1 = o[j] if hard else norm(o[j] + o[k])
            for i in range(len(C) - 1): L.append(loose([at_(i, sec[j]), at_(i, sec[k]), at_(i + 1, sec[k]), at_(i + 1, sec[j])], [dr(i, n0), dr(i, n1), dr(i + 1, n1), dr(i + 1, n0)], [(0, 1, 2), (0, 2, 3)], M))
        if caps:
            for i, sg in ((0, -1), (len(C) - 1, 1)): T = shapely.get_coordinates(shapely.constrained_delaunay_triangles(Polygon(sec).buffer(0))).reshape(-1, 4, 2)[:, :3].reshape(-1, 2); L.append(loose([at_(i, q) for q in T], np.tile(t[i] * sg, (len(T), 1)), np.arange(len(T)).reshape(-1, 3), M))
        q = join(L); c.extra += [q] + ([mirrored(q)] if both else [])
    def box(c, x, y, z, M, both=True, soft=None, skip=()):
        """A plain box: x, y, z from … to."""
        L = []
        for k in range(3):
            for i in (0, 1):
                if (k, i) in skip: continue
                a, b = [j for j in range(3) if j != k]; v = [x, y, z]; P = np.zeros((4, 3)); P[:, k] = v[k][i]; P[:, a] = np.array(v[a])[[0, 1, 1, 0]]; P[:, b] = np.array(v[b])[[0, 0, 1, 1]]; n = np.zeros(3); n[k] = 1 if i else -1; L.append(loose(P, np.tile(n, (4, 1)), [(0, 1, 2), (0, 2, 3)], M))
        q = join(L); c.extra += [q] + ([mirrored(q)] if both else [])
    def lining(c, deep=.03, M='dark', x=(-9, 9), roof='dark'):
        """The inner side of pillars and roof."""
        for k, f in c.face.items():
            if k == 'bonnet': continue
            g = f.dom if not f.gone else shapely.difference(f.dom, unary_union([p.buffer(-.004) for p in f.gone]))
            for p in polys(shapely.make_valid(g)): T = cells(p, .08 if k != 'roof' else .25).reshape(-1, 2); P, N = f.at(T, deep); q = loose(P, -N, np.arange(len(P)).reshape(-1, 3), roof if k == 'roof' else M); f.q += [q, mirrored(q)]
    def inside(c, x=(-2.2, 1.0), y=.74, z=(.42, 1.1), M='dark'):
        """What one sees behind the panes below the windows: linings of the doors, the floor, a wall in front and behind."""
        P = lambda *v: np.array(v, float); L = []; (a, b), (l, h) = x, z; n = max(2, int((b - a) / .3)); X = np.linspace(a, b, n)
        for i in range(n - 1): L.append(loose([(X[i], y, l), (X[i + 1], y, l), (X[i + 1], y, h), (X[i], y, h)], np.tile([0, -1., 0], (4, 1)), [(0, 1, 2), (0, 2, 3)], M))
        L.append(loose([(a, 0, l), (b, 0, l), (b, y, l), (a, y, l)], np.tile([0, 0, 1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], M)); L += [loose([(v, 0, l), (v, y, l), (v, y, h), (v, 0, h)], np.tile([s, 0, 0.], (4, 1)), [(0, 1, 2), (0, 2, 3)], M) for v, s in ((a, 1), (b, -1))]; q = join(L); c.extra += [q, mirrored(q)]
    def cowl(c, M='dark', drop=.018):
        """The black plate between bonnet and windscreen."""
        h = c.h; E = curve([(p[0] if isinstance(p[0], str) else '', *p[-2:]) for p in h.bon['edge']], .02)[0]; x, w = E[-1]; y = np.linspace(0, c.lines3['A'][0, 1] - .01, 16); z = c.lines3['A'][0, 2] + .012; F = np.stack([np.maximum(h.Xf(y, np.full(16, z)), c.lines3['A'][0, 0] - .02) - .01, y, np.full(16, z)], 1); yb = y * min(1, w / y[-1]); B = np.stack([np.full(16, x + .02), yb, h.H(np.full(16, x), yb) - drop], 1); k = np.arange(15); m = loose(np.r_[F, B], np.tile([.2, 0, 1.], (32, 1)), np.r_[np.c_[k, k + 1, k + 17], np.c_[k, k + 17, k + 16]], M); c.extra += [m, mirrored(m)]
    def wipers(c, z=None, M='dark'):
        """Two wipers at rest at the foot of the windscreen."""
        f = c.face['front']; z = z or c.lines3['A'][0, 2]
        for a, b in (((.62, .035), (-.02, .062)), ((-.10, .02), (-.66, .062))): u = np.linspace(0, 1, 9); y = a[0] + (b[0] - a[0]) * u; w = z + a[1] + (b[1] - a[1]) * u; P, N = f.at(np.stack([np.abs(y), w], 1), -.013); P[:, 1] = y; c.sweep(P, [(-.006, -.008), (.006, -.008), (.004, .008), (-.004, .008)], M, up=(1, 0, .4), both=False)
    def doors(c, **d):
        """{number: dict(at=hinge, line=[(x, z), …] all round)}"""
        for n, h in d.items(): c.hang[int(n.strip('_'))] = dict(at=h['at'], poly=[tuple(p) for p in h['line']], y=h.get('y', .5))
    def back(c, x0=-9, x1=9, wide=.03, d=.02, M='dark'): Car.back(c, x0, x1, wide, d, M)
    def finish(c, wheel, wheel_rear=None):
        s = c.s; s.skin(c.low); L = []
        for k, f in c.face.items():
            if k == 'bonnet': g = f.dom.buffer(-.0022, join_style='mitre'); g = unary_union([g, shapely.intersection(f.dom, shapely.box(-1, 0, .02, g.bounds[3]))]); g = shapely.intersection(g, f.dom); f.wall(g, 0, .02, 'paint', lip=.003, out=True); f.skin(shapely.intersection(unary_union([g.buffer(-.0029, join_style='mitre'), shapely.intersection(g, shapely.box(-1, g.bounds[1] + .003, .02, g.bounds[3] - .003))]), g))
            else: f.skin(f.dom)
            L += f.q
        lit = s.lit + [q for f in c.face.values() for q in f.lit]; q = snap(join(L + s.q + c.extra)); w = put_wheels(wheel, {k: v for k, v in c.hubs.items() if 'Front' in k}) + put_wheels(wheel_rear or wheel, {k: v for k, v in c.hubs.items() if 'Rear' in k}); w.k.pop('still', None); return join([q, w]), join(lit) if lit else None, c
class Plate(Face):
    """One face given by a plain function: side: y(x, z), front and rear: x(y, z), roof: z(x, y); dom: its outline as the builder sees it."""
    def __init__(s, kind, f, dom, M='paint', step=.05): Face.__init__(s, None, kind, step); s.f, s.M = f, M; s.dom = shapely.make_valid(Polygon([s.spot('', *p)[0] for p in dom])) if not hasattr(dom, 'area') else dom
    def place(s, uv, warp=True):
        u, v = np.asarray(uv, float).T
        return np.stack([u - 10, s.f(u - 10, v), v], 1) if s.kind == 'side' else np.stack([s.f(u, v), u, v], 1) if s.kind in ('front', 'rear') else np.stack([v - 10, u, s.f(v - 10, u)], 1)
class Plates(Own):
    """A car of flat faces: c.add(name, kind, f, dom, M); with c.on(name): …; c.finish(…)."""
    def __init__(c, hubs, r): f, b = (np.array(h, float) for h in hubs); m = np.array([1, -1, 1]); c.hubs = dict(Wheel_Front_Left=f, Wheel_Front_Right=f * m, Wheel_Rear_Left=b, Wheel_Rear_Right=b * m); c.f, c.r_, c.R = f, b, r; c.s = None; c.extra, c.taken, c.hang, c.paints, c.face = [], None, {}, [], {}
    def add(c, name, kind, f, dom, M='paint', step=.05): c.face[name] = p = Plate(kind, f, dom, M, step); return p
    def finish(c, wheel, wheel_rear=None):
        for f in c.face.values(): f.skin(f.dom, f.M)
        lit = [q for f in c.face.values() for q in f.lit]; q = snap(join([q for f in c.face.values() for q in f.q] + c.extra)); w = put_wheels(wheel, c.hubs); w.k.pop('still', None); return join([q, w]), join(lit) if lit else None, c
