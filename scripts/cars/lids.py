"""A bonnet or a rear deck of one's own, seen from above as one smooth surface z = f(x, y): for cars whose wings and lids lie too far from any CARLA body to be bent out of one (sports cars above all).

    l = Lid([(x, y, z), …], …)          lines the surface runs through, left half only; .edge(path, much, wide): a soft edge along a line
    lay(c, l, region, gaps=[…])         takes the bent body's paint out of the region (x, y) of car c and lays the lid there; call it between c.bend and c.seam
What lies over the edge of the region stays the bent body: the lid takes its height and slope there."""
from car import *
class Lid:
    def __init__(l, *lines, stiff=1e-5, step=.012):
        """Each line: [(x, y, z), …], names with a star are corners, as everywhere."""
        l.P = [curve([p if isinstance(p[0], str) else ('', *p) for p in L], .03)[0] for L in lines]; l.stiff, l.step, l.edges, l.f = stiff, step, [], None
    def edge(l, path, much=.006, a=.05, b=None): l.edges.append((LineString(curve(path, .02)[0]), much, a, b or a)); return l
    def solve(l, more=None):
        P = np.concatenate(l.P + ([more] if more is not None and len(more) else [])); off = P[:, 1] > 1e-4; P = np.r_[P, P[off] * [1, -1, 1]]; _, u = np.unique(np.round(P[:, :2] / .006).astype(int), axis=0, return_index=True); P = P[u]; g = RBFInterpolator(P[:, :2], P[:, 2], kernel='thin_plate_spline', degree=1, smoothing=l.stiff); a, b = P[:, 0].min() - .05, P[:, 0].max() + .05; w = P[:, 1].max() + .05
        x, y = np.arange(a, b + l.step, l.step), np.arange(-w, w + l.step, l.step); X, Y = np.meshgrid(x, y, indexing='ij'); Z = g(np.c_[X.ravel(), Y.ravel()]).reshape(X.shape); p = shapely.points(X.ravel(), np.abs(Y).ravel())
        for L, much, i, o in l.edges: d = shapely.distance(L, p).reshape(X.shape); q = shapely.line_interpolate_point(L, shapely.line_locate_point(L, p)); inner = np.abs(Y) < shapely.get_y(q).reshape(X.shape); t = shapely.line_locate_point(L, p, normalized=True).reshape(X.shape); e = np.clip(np.minimum(t, 1 - t) * L.length / .18, 0, 1); e = e * e * (3 - 2 * e); Z += much * np.exp(-np.where(inner, d / i, d / o)) * e
        l.f = RectBivariateSpline(x, y, Z, kx=3, ky=3); return l
    def at(l, xy, d=0.): xy = np.asarray(xy, float).reshape(-1, 2); z = l.f.ev(*xy.T); n = norm(np.c_[-l.f.ev(*xy.T, dx=1), -l.f.ev(*xy.T, dy=1), np.ones(len(z))]); return np.c_[xy, z] - n * d, n
    def plate(l, g, d, M, step=.03):
        L = []
        for p in polys(g): T = cells(p, step).reshape(-1, 2); P, N = l.at(T, d); L.append(loose(P, N, np.arange(len(T)).reshape(-1, 3), M))
        return join(L) if L else None
    def wall(l, g, d0, d1, M):
        """The edge of a region, from d0 to d1 below the surface, looking into it."""
        L = []
        for p in polys(g):
            for r in [p.exterior, *p.interiors]: C = shapely.get_coordinates(shapely.segmentize(r, .03)); e = np.diff(C, axis=0); a, b = C[:-1], C[1:]; n = norm(np.c_[-e[:, 1], e[:, 0], 0 * e[:, 0]]) * (1 if r.is_ccw == (r is p.exterior) else -1); k = len(a); w = np.arange(k); L.append(loose(np.concatenate([l.at(a, d0)[0], l.at(b, d0)[0], l.at(b, d1)[0], l.at(a, d1)[0]]), np.tile(n, (4, 1)), np.r_[np.c_[w, w + k, w + 2 * k], np.c_[w, w + 2 * k, w + 3 * k]], M))
        return join(L) if L else None
both = lambda g: unary_union([g, shapely.affinity.scale(g, 1, -1, origin=(0, 0))])
def lay(c, l, region, gaps=(), holes=(), keep=None, near=.10, w=.0045, z0=.4, gone=('paint',), up=.3):
    """region: [(x, y), …] of the left half, from y = 0 back to y = 0. gaps: lines [(x, y), …]. holes: [([(x, y), …], what lies in it, how deep, …)]. keep: over which part of the edge the body goes on: a box (x0, y0, x1, y1)."""
    R = Polygon(np.asarray(region, float)).buffer(1e-6); R = both(R).buffer(1e-4); C = c.top.C; m = shapely.contains_xy(R, C[:, 0], C[:, 1]) & np.isin(c.top.M, gone) & (C[:, 2] > z0) & (c.top.G[:, 2] > -.2); more = None
    if keep is not None:
        q = c.top.cut(~m & (c.top.M == 'paint')); K = shapely.difference(shapely.intersection(R.buffer(near), shapely.box(*keep)), R.buffer(.012)); X, Y = np.meshgrid(np.arange(keep[0], keep[2], .02), np.arange(keep[1], keep[3], .02)); s = shapely.contains_xy(K, X.ravel(), Y.ravel()); xy = np.c_[X.ravel(), Y.ravel()][s]; T, i, _ = Bvh(q.P).hit(np.c_[xy, np.full(len(xy), 3.)], np.tile([0, 0, -1.], (len(xy), 1)), 9); ok = (i >= 0) & (q.G[np.maximum(i, 0), 2] > up) & (3 - T > z0); more = np.c_[xy, 3 - T][ok]; print(f'  lid: goes on from {len(more)} places of the body')
    l.solve(more); top = _halves(c.top, m, R); g = R; L = [top]; H = [both(LineString(curve(p, .02)[0]).buffer(w / 2, cap_style='flat')) for p in gaps]; H = [(shapely.intersection(h, R.buffer(-.002)), 'dark', .016) for h in H] + [(both(Polygon(curve(p, .02)[0]).buffer(0)), M, d) for p, M, d in holes]
    for h, M, d in H: h = shapely.intersection(h, g); g = shapely.difference(g, h); L += [l.wall(h, 0, d, M if M != 'paint' else 'paint'), l.plate(h, d, M)]
    L.append(l.plate(g, 0, 'paint')); L = [q for q in L if q is not None]; [q.put(lid=np.full(len(q), 0 if i == 0 and 'lid' not in q.k else 1)) for i, q in enumerate(L) if i or 'lid' not in q.k]; c.top = join(L); c.lids = getattr(c, 'lids', []) + [(l, R)]; return c
def _halves(q, m, R):
    """What of the triangles lies outside the region: those that cross its edge are made small first."""
    shapely.prepare(R); P = q.P; ins = shapely.contains_xy(R, P[..., 0], P[..., 1]); near = ins.any(1) & ~ins.all(1) & (q.M == 'paint') & (q.C[:, 2] > .4) & (q.G[:, 2] > -.2); keep = q.cut(~near & ~(m & ins.all(1))); x = q.cut(near)
    from car import _quarter, _clip
    for _ in range(3): L = np.linalg.norm(x.P - np.roll(x.P, -1, 1), axis=2).max(1); big = L > .012; x = x.cut(~big) + _quarter(x.cut(big)) if big.any() else x
    p = shapely.points(x.P[..., 0].ravel(), x.P[..., 1].ravel()); x.k['d'] = (shapely.distance(R.exterior, p) * np.where(shapely.contains(R, p), -1, 1)).reshape(-1, 3); a = x.cut((x.d >= 0).all(1)); y = x.cut((x.d < 0).any(1) & (x.d > 0).any(1)); x = join([a, _clip(y, 'd')]) if len(y) else a; x.k.pop('d'); return join([keep, x])
def on(l, pts):
    """Points of a seam put on the lid: their height is what the lid has there."""
    if l.f is None: l.solve()
    return [(*p[:-1], float(l.at([p[-3:-1]])[0][0, 2])) for p in pts]
