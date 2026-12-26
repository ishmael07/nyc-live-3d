"""The outside of a car below its windows as one smooth sheet round the whole car, and what is drawn into it: lamps, grilles, openings, gaps, cladding, trim.

A sheet is wound round a plan (the outline of the car seen from above, only the left half: from the middle of the nose to the middle of the tail). A place on it is (s, z): the way along the plan and the height; how far the skin stands
outside the plan there is a smooth function h(s, z), laid through lines the builder gives (sections of nose, doors, tail …) and tied to the bent body along its upper edge. What is drawn is given as seen from the front or the back
(y, z), or from the side ('x', x, z). Everything is made for the left side and mirrored."""
from mesh import *; from bend import curve, smooth, Akima1DInterpolator
import shapely, shapely.affinity; from shapely import Polygon, MultiPolygon, LineString, Point; from shapely.ops import unary_union
from scipy.sparse import coo_matrix, vstack as svstack; from scipy.sparse.linalg import spsolve; from scipy.interpolate import RectBivariateSpline; from scipy.spatial import cKDTree
# the colours of own parts: small fields of one picture (0..255, roughness, metal); 'cells' in bake.py
CELLS = dict(dark=((17, 17, 18), .55, 0), gloss=((7, 7, 8), .18, 0), clad=((27, 27, 28), .78, 0), chrome=((176, 178, 181), .2, 1), lamp=((120, 122, 126), .25, 1), white=((225, 228, 230), .3, 0), amber=((150, 62, 8), .25, 0), red=((112, 6, 9), .25, 0), cloth=((24, 24, 25), .9, 0), rubber=((24, 24, 24), .85, 0), steel=((92, 94, 97), .4, 1), seat=((30, 30, 32), .8, 0), bulb=((150, 152, 156), .35, .3), silver=((158, 160, 163), .32, .85), gun=((58, 60, 63), .35, .7), satin=((120, 123, 127), .38, .9))
_cell = {n: ((i % 4 + .5) / 4, (i // 4 + .5) / 4) for i, n in enumerate(CELLS)}
def tinted(q, M):
    """Says what triangles are made of: 'paint', 'glass', 'lens', 'mirror', or a field of CELLS."""
    q.put(M=np.full(len(q), M if M not in CELLS else 'cells', object)); q.k['UV'] = np.tile(np.array(_cell.get(M, (0., 0.))), (len(q), 3, 1)); return q
def join(L):
    L = [q for q in L if q is not None and len(q)]; K = set(L[0].k).intersection(*[set(q.k) for q in L]); return Soup(**{n: np.concatenate([q.k[n] for q in L]) for n in K})
def mirrored(q):
    """The same on the right side."""
    m = [1, -1, 1]; k = {n: v[:, [0, 2, 1]].copy() if v.ndim > 1 and v.shape[1] == 3 else v.copy() for n, v in q.k.items()}; k['P'] = k['P'] * m; k['N'] = k['N'] * m; r = Soup(**k)
    if 'lamp' in k: l = k['lamp']; r.k['lamp'] = np.where(l == 3, 4, np.where(l == 4, 3, l))
    return r
def loose(P, N, T, M):
    """Corners, normals, triangles -> loose triangles that look the way their normals do."""
    P, N, T = np.asarray(P, float).reshape(-1, 3), norm(np.asarray(N, float).reshape(-1, 3)), np.asarray(T).reshape(-1, 3); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = np.where(((f * N[T].mean(1)).sum(1) < 0)[:, None], T[:, ::-1], T); a = np.linalg.norm(f, axis=1) > 1e-12; T = T[a]; return tinted(Soup(P[T], N[T], np.zeros((len(T), 3, 2))), M)
def snap(q, tol=6e-5):
    """Corners that all but touch become the same one: no hair-thin cracks."""
    P = q.P.reshape(-1, 3); K, inv = np.unique(np.round(P * 1e6), axis=0, return_inverse=True); K = K / 1e6; E = cKDTree(K).query_pairs(tol, output_type='ndarray')
    if len(E): from scipy.sparse.csgraph import connected_components; n, l = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(K),) * 2), False); f = np.zeros(n, int); f[l[::-1]] = np.arange(len(K))[::-1]; K = K[f[l]]
    q.k['P'] = K[inv.reshape(-1)].reshape(q.P.shape); a = q.area > 1e-10; return q.cut(a)
def polys(g):
    """All real polygons in a geometry."""
    return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if isinstance(p, Polygon) and p.area > 1e-8] if g is not None and not g.is_empty else []
def cells(region, step, at=(0, 0)):
    """A region of the plane as triangles of a grid, cut exactly along its edge -> corners (n, 2), triangles"""
    out = []; a, b, c, d = region.bounds; X = np.arange(np.floor((a - at[0]) / step), np.ceil((c - at[0]) / step)) * step + at[0]; Y = np.arange(np.floor((b - at[1]) / step), np.ceil((d - at[1]) / step)) * step + at[1]; U, V = (v.ravel() for v in np.meshgrid(X, Y, indexing='ij')); B = shapely.box(U, V, U + step, V + step); shapely.prepare(region); full = shapely.contains_properly(region, B); some = ~full & shapely.intersects(region, B); u, v = U[full], V[full]
    q = np.stack([np.stack([u, v], 1), np.stack([u + step, v], 1), np.stack([u + step, v + step], 1), np.stack([u, v + step], 1)], 1); out += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]; G = shapely.get_parts(shapely.intersection(B[some], region)); G = G[shapely.get_type_id(G) == 3]; G = G[shapely.area(G) > 1e-10]
    if len(G): t = shapely.get_parts(shapely.constrained_delaunay_triangles(G)); t = t[shapely.get_type_id(t) == 3]; out.append(shapely.get_coordinates(t).reshape(-1, 4, 2)[:, :3])
    return np.concatenate(out)
class Sheet:
    def __init__(s, plan, z=(.12, 1.7), step=.014, bend=.004):
        """plan: [(x, y), …] from the middle of the nose (y = 0) along the left side to the middle of the tail (y = 0), a star makes a corner. bend: how stiff the skin is against the lines."""
        G, at = curve(plan, .005); G = G[np.r_[True, np.linalg.norm(np.diff(G, axis=0), axis=1) > 1e-7]]; m = np.concatenate([G[::-1][:-1] * [1, -1], G, G[::-1][1:] * [1, -1]]); d = np.linalg.norm(np.diff(m, axis=0), axis=1); L = np.r_[0, np.cumsum(d)]; L -= L[len(G) - 1]; s.S = np.linalg.norm(np.diff(G, axis=0), axis=1).sum(); n = int(s.S / step) + 1; s.s = np.linspace(0, s.S, n); s.z = np.arange(z[0], z[1] + step, step); s.step = step; s.lines = []; s.stiff, s.long = bend, 3.; s.h = None
        g = np.stack([np.interp(L, L, m[:, k]) for k in (0, 1)], 1); from scipy.ndimage import gaussian_filter1d; u = np.arange(L[0], L[-1], .005); g = gaussian_filter1d(np.stack([np.interp(u, L, m[:, k]) for k in (0, 1)], 1), 5, axis=0); s._g = [__import__('scipy.interpolate', fromlist=['x']).CubicSpline(u, g[:, k]) for k in (0, 1)]; s.cross = []; s.creases = []; s.q = []; s.gone = []; s.lit = []; s.tree_s = np.linspace(-.3, s.S + .3, 3000); s.tree = cKDTree(s.guide(s.tree_s)[0])
    def guide(s, u):
        """-> place on the plan, the way out there"""
        u = np.asarray(u, float); G = np.stack([f(u) for f in s._g], -1); T = np.stack([f(u, 1) for f in s._g], -1); T = T / np.linalg.norm(T, axis=-1, keepdims=True); return G, np.stack([T[..., 1], -T[..., 0]], -1)
    def flat(s, P):
        """Places in space -> (s, z), how far outside the plan"""
        P = np.asarray(P, float).reshape(-1, 3); u = s.tree_s[s.tree.query(P[:, :2])[1]]
        for _ in range(4): G, N = s.guide(u); T = np.stack([-N[:, 1], N[:, 0]], -1); u = np.clip(u + np.clip(((P[:, :2] - G) * T).sum(1), -.02, .02) * .8, -.3, s.S + .3)
        G, N = s.guide(u); return np.stack([u, P[:, 2]], 1), ((P[:, :2] - G) * N).sum(1)
    # ------------------------------------------------ the shape
    def through(s, P, w=1.): P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(d[-1] / .02) + 1); s.lines.append((np.stack([np.interp(np.linspace(0, d[-1], n), d, P[:, k]) for k in range(3)], 1), w)); s.h = None
    def nose(s, y, line): C = curve(line)[0]; s.cross.append(np.c_[C[:, 0], np.full(len(C), y), C[:, 1]]); s.h = None
    tail = nose
    def side(s, x, line): C = curve(line)[0]; s.cross.append(np.c_[np.full(len(C), x), C]); s.h = None
    def loft(s, w=1.):
        """Between the sections the skin runs in one swing from the nose to the tail, at every height."""
        L = sorted([(lambda uz, h: (np.median(uz[:, 0]), uz, h))(*s.flat(P)) for P in s.cross], key=lambda e: e[0]); out = []; full = [(-1, e) for e in L[1:4][::-1] if e[0] > .05] + [(1, e) for e in L] + [(2, e) for e in L[-4:-1][::-1] if e[0] < s.S - .05]
        for z in np.arange(s.z[0], s.z[-1], .012):
            U, H = [], []
            for k, (_, uz, h) in full:
                o = np.argsort(uz[:, 1]); 
                if uz[:, 1].min() - .012 <= z <= uz[:, 1].max(): u = np.interp(z, uz[o, 1], uz[o, 0]); U.append(-u if k < 0 else 2 * s.S - u if k > 1 else u); H.append(np.interp(z, uz[o, 1], h[o]))
            if len(U) < 3: continue
            U, H = np.array(U), np.array(H); d = np.flatnonzero(np.r_[True, np.diff(U) > .02]); U, H = U[d], H[d]
            if len(U) < 3: continue
            f = Akima1DInterpolator(U, H, method='makima'); u = s.s[(s.s >= U[0]) & (s.s <= U[-1])][::2]; out.append(np.c_[u, np.full(len(u), z), f(u)])
        return np.concatenate(out) if out else np.zeros((0, 3))
    def level(s, z, line, w=1.): C = curve(line)[0]; s.through(np.c_[C, np.full(len(C), z)], w)
    def tie(s, body, line, near=.05, w=3.):
        """The skin meets the bent body along a line of (s, z): there it takes its place and slope. body: triangles it may touch."""
        U, Z = np.meshgrid(s.s[::2], s.z, indexing='ij'); k = shapely.distance(line, shapely.points(U.ravel(), Z.ravel())) < near; u, z = U.ravel()[k], Z.ravel()[k]; G, N = s.guide(u); b = Bvh(body.P); T, i, uv = b.hit(np.c_[G + N * .25, z], np.c_[-N, np.zeros(len(u))], .6); ok = i >= 0; n = body.G[np.maximum(i, 0)]; ok &= np.abs((n[:, :2] * N).sum(1)) > .2; s.lines.append((np.c_[G + N * (.25 - T)[:, None], z][ok], w)); s.h = None; return ok.mean()
    def crease(s, line, much=.006, above=.03, below=.10):
        """An edge along the body: the skin stands out by much at the line and falls back over the given widths. line: (s, z) points."""
        s.creases.append((LineString(line) if not isinstance(line, LineString) else line, much, above, below)); s.h = None
    def solve(s):
        n, m = len(s.s), len(s.z); k = np.arange(n * m).reshape(n, m); ds, dz = s.s[1] - s.s[0], s.step; R, C, V, B = [], [], [], []; r0 = 0
        F = s.loft() if s.cross else np.zeros((0, 3))
        for P, w in s.lines + [(None, .5)]:
            uz, h = s.flat(P) if P is not None else (F[:, :2], F[:, 2]); a, b = np.clip(uz[:, 0] / ds, 0, n - 1.001), np.clip((uz[:, 1] - s.z[0]) / dz, 0, m - 1.001); i, j = a.astype(int), b.astype(int); f, g = a - i, b - j; r = r0 + np.arange(len(h)); w = np.sqrt(w) * np.ones(len(h))
            for x, y, v in ((i, j, (1 - f) * (1 - g)), (i + 1, j, f * (1 - g)), (i, j + 1, (1 - f) * g), (i + 1, j + 1, f * g)): R.append(r); C.append(k[x, y]); V.append(v * w)
            B.append(h * w); r0 += len(h)
        A = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(C))), (r0, n * m)); b = np.concatenate(B); E = []
        def rows(cols, vals, w): c = [x.ravel() for x in cols]; r = np.arange(len(c[0])); E.append(coo_matrix((np.concatenate([np.full(len(r), v * w) for v in vals]), (np.tile(r, len(c)), np.concatenate(c))), (len(r), n * m)))
        w = s.stiff * .02 / ds; up = np.r_[1, np.arange(n - 1)]; dn = np.r_[np.arange(1, n), n - 2]; rows((k[up], k, k[dn]), (1, -2, 1), w * 100 * s.long); rows((k[:, :-2], k[:, 1:-1], k[:, 2:]), (1, -2, 1), w * 100); rows((k[:-1, :-1], k[1:, :-1], k[:-1, 1:], k[1:, 1:]), (1, -1, -1, 1), w * 100 * 1.4)
        A = svstack([A] + E).tocsr(); b = np.r_[b, np.zeros(A.shape[0] - r0)]; h = spsolve((A.T @ A + coo_matrix((np.full(n * m, 1e-9), (np.arange(n * m),) * 2))).tocsc(), A.T @ b).reshape(n, m); s.rest = np.abs(A[:r0] @ h.ravel() - b[:r0]); U, Z = np.meshgrid(s.s, s.z, indexing='ij'); p = shapely.points(U.ravel(), Z.ravel())
        for L, much, a0, b0 in s.creases:
            d = shapely.distance(L, p).reshape(n, m); q = shapely.line_interpolate_point(L, shapely.line_locate_point(L, p)); over = (Z >= shapely.get_y(q).reshape(n, m)); t = shapely.line_locate_point(L, p, normalized=True).reshape(n, m); e = np.clip(np.minimum(t, 1 - t) * L.length / .15, 0, 1); e = e * e * (3 - 2 * e); x = np.where(over, d / a0, d / b0); h += much * np.exp(-x) * (.15 + .85 * e) * (d < 5 * max(a0, b0))
        s.h = h; H = np.concatenate([h[1:6][::-1], h, h[-6:-1][::-1]]); u = np.r_[-s.s[1:6][::-1], s.s, 2 * s.S - s.s[-6:-1][::-1]]; s._h = RectBivariateSpline(u, s.z, H, kx=3, ky=3); return s
    def at(s, uz, d=0.):
        """(s, z) -> places in space, d metres below the skin; the way out"""
        if s.h is None: s.solve()
        uz = np.asarray(uz, float).reshape(-1, 2); f = lambda a, b: (lambda G, N, h: np.c_[G + N * h[:, None], b])(*s.guide(a), s._h.ev(a, np.clip(b, s.z[0], s.z[-1]))); u, z = uz.T; e = 2e-3; P = f(u, z); n = norm(np.cross(f(u + e, z) - f(u - e, z), f(u, z + e) - f(u, z - e))); G, N = s.guide(u); n *= np.where((n[:, :2] * N).sum(1) < 0, -1, 1)[:, None]; return P - n * np.broadcast_to(d, (len(uz),))[:, None], n
    # ------------------------------------------------ drawing
    def spot(s, view, a, z):
        """Where a point seen from 'front', 'back' (a = y) or the 'side' (a = x) lies -> (s, z)"""
        a, z = np.atleast_1d(np.asarray(a, float)), np.atleast_1d(np.asarray(z, float)); u = np.linspace(0, s.S, 700); half = s.S / 2; r = []
        for p, q in zip(a, z):
            X = s._row(q, u); k = X[:, 0] if view == 'side' else X[:, 1]
            if view == 'side': i = np.argmax(X[:, 1] > .02); m = (X[:, 1] > .25); v = np.interp(-p, -np.maximum.accumulate(k[m][::-1])[::-1], u[m])
            elif view == 'front': m = u <= u[np.argmax(k)] if u[np.argmax(k)] < half else u <= half; v = np.interp(p, np.maximum.accumulate(k[m]), u[m])
            else: j = len(u) - 1 - np.argmax(k[::-1]); m = u >= max(u[j], half); v = np.interp(p, np.maximum.accumulate(k[m][::-1]), u[m][::-1])
            r.append((v, q))
        return np.array(r)
    def _row(s, z, u):
        if s.h is None: s.solve()
        k = round(float(z), 3); c = s.__dict__.setdefault('_rows', {}); 
        if c.get('of') is not s.h: c.clear(); c['of'] = s.h
        if k not in c: G, N = s.guide(u); c[k] = G + N * s._h.ev(u, np.full(len(u), np.clip(k, s.z[0], s.z[-1])))[:, None]
        return c[k]
    def draw(s, view, line, closed=True, step=.012):
        """A line as the builder sees it -> points (s, z): [(y, z), …], names with a star are corners, ('x', x, z) is a point seen from the side."""
        P, L = [], list(line); star = []
        for p in L:
            if len(p) == 3 and isinstance(p[0], str) and p[0].rstrip('*') == 'x': P.append(s.spot('side', p[1], p[2])[0]); star.append(p[0].endswith('*'))
            else: P.append(s.spot(view, abs(p[-2]), p[-1])[0] * [np.sign(p[-2]) or 1, 1] if view == 'front' else (lambda q: [2 * s.S - q[0], q[1]] if p[-2] < 0 else q)(s.spot(view, abs(p[-2]), p[-1])[0]) if view == 'back' else s.spot(view, p[-2], p[-1])[0]); star.append(isinstance(p[0], str))
        q = [('p%d%s' % (i, '*' if c else ''), *p) for i, (p, c) in enumerate(zip(P, star))]
        if closed:
            i = next((i for i, c in enumerate(star) if c), None)
            if i is None: q = q[-2:] + q + q[:3]; C, at = curve([(n if 1 else n, a, b) for n, (_, a, b) in zip(('q%d' % k for k in range(99)), q)], step); a, b = at['q2'], at['q%d' % (len(q) - 3)]; C = C[a:b + 1]
            else: q = q[i:] + q[:i + 1]; C = curve(q, step)[0]
            return C[:-1] if np.linalg.norm(C[0] - C[-1]) < 1e-9 else C
        return curve(q, step)[0]
    def area(s, view, line, step=.012): return shapely.make_valid(Polygon(s.draw(view, line, True, step)))
    def path(s, view, line, step=.012): return LineString(s.draw(view, line, False, step))
    def under(s): return shapely.box(0, s.z[0], s.S, s.z[-1])
    def sym(s, g):
        """What touches the middle of the nose or the tail goes on on the other side: so nothing ends there."""
        a, _, b, _ = g.bounds if not g.is_empty else (1, 0, 1, 0); L = [g]
        if a < 1e-3: g = shapely.intersection(g, shapely.box(-1e-4, -9, 99, 9)); L = [g, shapely.affinity.scale(g, -1, 1, origin=(0, 0))]
        if b > s.S - 1e-3: g = shapely.intersection(g, shapely.box(-99, -9, s.S + 1e-4, 9)); L += [g, shapely.affinity.scale(g, -1, 1, origin=(s.S, 0))]; L = L[1:] if a >= 1e-3 else [shapely.intersection(L[0], shapely.box(-99, -9, s.S + 1e-4, 9)), *L[1:]]
        return unary_union(L).buffer(1e-5, join_style='mitre') if len(L) > 1 else g
    def put(s, q, lamp=None, both=True):
        """Adds triangles, on the right side, too. lamp: what they do when they burn (they go to the lights then)."""
        if q is None or not len(q): return
        if lamp is not None: q.k['lamp'] = np.full(len(q), lamp); s.lit += [q] + ([mirrored(q)] if both else []); return
        s.q += [q] + ([mirrored(q)] if both else [])
    def plate(s, g, d, M, step=None, lamp=None, bulge=0.):
        """A piece of the skin d metres below it (d < 0: above). bulge: its middle stands that much further out."""
        for p in polys(shapely.intersection(g, s.under())):
            T = cells(p, step or s.step); x = T.reshape(-1, 2); e = 0 if not bulge else -bulge * (1 - np.exp(-shapely.distance(p.exterior, shapely.points(x)) / .03)); P, N = s.at(x, d + e); s.put(loose(P, N, np.arange(len(x)).reshape(-1, 3), M), lamp)
    def wall(s, g, d0, d1, M, lip=.0, step=.03, out=False, lamp=None):
        """The wall along the edge of a region, from d0 to d1 below the skin; it looks into the region (out: away from it). lip: the edge is rounded that much."""
        for p in polys(shapely.intersection(g, s.under())):
            for r, hole in [(p.exterior, False)] + [(i, True) for i in p.interiors]:
                c = shapely.get_coordinates(shapely.segmentize(r, step))[:-1]
                if len(c) < 3: continue
                n = len(c); e = np.roll(c, -1, 0) - c; e /= np.maximum(1e-12, np.linalg.norm(e, axis=1))[:, None]; to = np.stack([-e[:, 1], e[:, 0]], 1) * (1 if r.is_ccw else -1) * (-1 if hole else 1) * (-1 if out else 1)  # the way the wall looks
                keep = ~((c[:, 0] < 1e-6) & (np.roll(c[:, 0], -1) < 1e-6) | (c[:, 0] > s.S - 1e-6) & (np.roll(c[:, 0], -1) > s.S - 1e-6)); I = np.flatnonzero(keep); J = (I + 1) % n; v = to + np.roll(to, 1, 0); v /= np.maximum(1e-9, np.linalg.norm(v, axis=1))[:, None]; hard = (to * np.roll(to, 1, 0)).sum(1) < .75; vm = v / np.clip((v * to).sum(1), .45, 1)[:, None]; na, nb = (np.where(hard[k][:, None], to[I], v[k]) for k in (I, J))
                prof = [(0, 0, .95), (.29 * lip, .08 * lip, .8), (.7 * lip, .4 * lip, .45), (lip, lip, .05), (lip, None, 0)] if lip else [(0, 0, 0), (0, None, 0)]; rings = []
                for k, nn in ((I, na), (J, nb)):
                    for o, dd, up in prof: q = c[k] + vm[k] * o; P, N = s.at(q, d1 if dd is None else d0 + dd * np.sign(d1 - d0)); Q, _ = s.at(q + nn * 1e-3, d1 if dd is None else d0); Q0, _ = s.at(q, d1 if dd is None else d0); rings.append((P, norm(norm(Q - Q0) * np.sqrt(1 - up * up) + N * up)))
                m = len(prof)
                for i in range(m - 1): (p0, n0), (p1, n1), (q0, m0), (q1, m1) = rings[i], rings[i + 1], rings[m + i], rings[m + i + 1]; k = len(p0); w = np.arange(k); s.put(loose(np.concatenate([p0, p1, q1, q0]), np.concatenate([n0, n1, m1, m0]), np.r_[np.c_[w, w + k, w + 2 * k], np.c_[w, w + 2 * k, w + 3 * k]], M), lamp)
    def cut(s, g): s.gone.append(g)
    def skin(s, region, M='paint'):
        """All that is left of the skin after everything has been cut out."""
        g = shapely.intersection(region, s.under()); g = shapely.difference(g, unary_union(s.gone)) if s.gone else g; s.plate(shapely.make_valid(g), 0, M); return g
