"""Roofs from the 2017 city lidar: clean solids per building = levels (footprint cut at real roof heights), wings (pitched tops: lowest of a few planes), roof objects.
Everything in the app's frame (common.py), heights NAVD88. One pickle per map tile in .cache/solids/roofs/, so a stopped run goes on where it was; several runs may share the work.
Usage: python3 roofs.py [--depth 9] x,y [x,y ...]
       python3 roofs.py --boro 3 [--part main] [--workers 4] [--minutes 320]     all tiles of a borough (1 Manhattan, 2 Bronx, 3 Brooklyn, 4 Queens, 5 Staten Island); main = only what one sees from the street (chosen() below);
       stops by itself after so many minutes and goes on at the next call. 1 to 2 GB of memory per worker.
     points: https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com (NOAA Digital Coast, 2017 NYC topobathymetric lidar, City of New York)"""
import os, sys
for k in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'RAYON_NUM_THREADS'): os.environ.setdefault(k, '1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import concurrent.futures as cf, urllib.request
from common import *
from shapely.geometry import Polygon
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
EPT = 'https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/entwine/geoid18/9306'; DIR = f"{OWN}{os.environ.get('ROOFS', 'roofs')}/"
C = 0.4                                    # raster cell
FOUR = np.array([[0,1,0],[1,1,1],[0,1,0]], bool)

def axis(g):                               # main wall direction, 0..90 degrees, length weighted
    e = []
    for p in polys(g): c = np.array(p.exterior.coords); e.append(np.diff(c, axis=0))
    e = np.concatenate(e); l = np.hypot(e[:, 0], e[:, 1]); a = np.arctan2(e[:, 1], e[:, 0]) * 4; return math.atan2((np.sin(a) * l * l).sum(), (np.cos(a) * l * l).sum()) / 4
def polys(g): return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > .5] if not g.is_empty else []
def inside(g, nx, ny, x0, y0, c=C):        # raster mask of a polygon in the turned frame
    X, Y = np.meshgrid(x0 + (np.arange(nx) + .5) * c, y0 + (np.arange(ny) + .5) * c); shapely.prepare(g); return shapely.contains_xy(g, X, Y)
def dejog(c, t):                           # rectilinear ring as alternating x / y lines: take out the shortest step until every edge is t or longer
    c = np.asarray(c)[:-1]; n = len(c); v = [(c[k][1] if abs(c[k][1] - c[(k + 1) % n][1]) < 1e-6 else c[k][0]) for k in range(n)]; first_h = abs(c[0][1] - c[1][1]) < 1e-6
    while len(v) > 4:
        l = np.abs(np.roll(v, -1) - np.roll(v, 1)); k = int(l.argmin())
        if l[k] >= t: break
        n = len(v); i, j = (k - 1) % n, (k + 1) % n; w = l[i] + l[j]; v[i] = (v[i] * l[i] + v[j] * l[j]) / w if w > 0 else v[i]
        for q in sorted((k, j), reverse=True): v.pop(q)
        if j < k: first_h = first_h if j != 0 else first_h      # two neighbouring lines leave together, the alternation holds
        if 0 in (k, j) and not {k, j} == {0, 1}: first_h = not first_h
    n = len(v); h = [first_h ^ bool(k & 1) for k in range(n)]
    return [((v[(k - 1) % n], v[k]) if h[k] else (v[k], v[(k - 1) % n])) for k in range(n)]
def outline(m, x0, y0, tol=.55, t=1.25):   # mask -> clean polygon; the frame is turned to the walls, so steps are axis aligned
    r = []; open_ = {}                     # runs of cells, those that repeat in the next row in one box
    for j, row in enumerate(np.pad(m, ((0, 1), (1, 1))).astype(np.int8)):
        d = np.diff(row); now = set(zip(np.flatnonzero(d == 1).tolist(), np.flatnonzero(d == -1).tolist()))
        for k in [k for k in open_ if k not in now]: r.append((k[0], open_.pop(k), k[1], j))
        for k in now: open_.setdefault(k, j)
    if not r: return Polygon()
    r = np.array(r) * C + (x0, y0, x0, y0); raw = shapely.union_all(shapely.box(*r.T), grid_size=.01); g = raw.buffer(.45, join_style='mitre').buffer(-.9, join_style='mitre').buffer(.45, join_style='mitre'); g = shapely.set_precision(g, .01).simplify(.005); out = []
    for p in polys(g):
        if p.area < 4: continue
        try: q = shapely.make_valid(Polygon(dejog(p.exterior.coords, t), [dejog(i.coords, t) for i in p.interiors if Polygon(i).area > 4]))
        except Exception: q = Polygon()
        s = snap(p, tol); eq, es = q.symmetric_difference(p).area, s.symmetric_difference(p).area     # a real diagonal: keep the free outline
        out.append(s if eq > 1.6 * es + .03 * p.area and eq > 3 else q)
    return shapely.union_all(out) if out else Polygon()
def snap(g, tol):                          # Douglas-Peucker, then pull nearly axis-parallel edges onto the axis
    g = g.simplify(tol)
    out = []
    for p in polys(g):
        R = []
        for ring in [p.exterior, *p.interiors]:
            c = np.array(ring.coords)[:-1]; n = len(c)
            if n < 3 or abs(Polygon(c).area) < 2: 
                if ring is p.exterior: break
                continue
            for i in range(n):
                j = (i + 1) % n; d = np.abs(c[j] - c[i])
                if d[0] < min(.9, .2 * d[1]): c[i, 0] = c[j, 0] = (c[i, 0] + c[j, 0]) / 2
                elif d[1] < min(.9, .2 * d[0]): c[i, 1] = c[j, 1] = (c[i, 1] + c[j, 1]) / 2
            R.append(c)
        if R:
            q = shapely.make_valid(Polygon(R[0], R[1:])); out += polys(q)
    return shapely.union_all(out) if out else Polygon()

def grow(Z, m, tol):                       # connected patches whose neighbouring cells differ less than tol
    ny, nx = Z.shape; I = np.arange(ny * nx).reshape(ny, nx); h = m[:, 1:] & m[:, :-1] & (np.abs(Z[:, 1:] - Z[:, :-1]) < tol); v = m[1:] & m[:-1] & (np.abs(Z[1:] - Z[:-1]) < tol)
    a = np.concatenate([I[:, 1:][h], I[1:][v]]); b = np.concatenate([I[:, :-1][h], I[:-1][v]]); n, l = connected_components(coo_matrix((np.ones(len(a), np.int8), (a, b)), (ny * nx, ny * nx)), directed=False)
    l = l.reshape(ny, nx); l[~m] = -1; u, inv = np.unique(l, return_inverse=True); inv = inv.reshape(ny, nx); return inv - (1 if u[0] == -1 else 0)
def flood(L, H, Z, m):                     # unassigned cells take the neighbouring patch whose height is closest to theirs
    L = L.copy()
    for _ in range(60):
        un = (L < 0) & m
        if not un.any(): break
        best = np.full(Z.shape, 1e9); pick = np.full(Z.shape, -1)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            q = np.roll(L, (dy, dx), (0, 1)); 
            if dy == 1: q[0] = -1
            if dy == -1: q[-1] = -1
            if dx == 1: q[:, 0] = -1
            if dx == -1: q[:, -1] = -1
            c = np.where(q >= 0, np.abs(H[q] - Z), 1e9); t = c < best; best[t] = c[t]; pick[t] = q[t]
        t = un & (pick >= 0)
        if not t.any(): break
        L[t] = pick[t]
    return L
def plane_fit(x, y, z, it=4):
    A = np.column_stack([x, y, np.ones_like(x)]); w = np.ones(len(z), bool); p = np.zeros(3)
    for _ in range(it):
        if w.sum() < 6: return None
        p, *_ = np.linalg.lstsq(A[w], z[w], rcond=None); r = np.abs(A @ p - z); w = r < max(.12, 2.5 * np.median(r[w]))
    return p, w
def raster(P, px, py, sel, nx, ny, x0, y0):
    i, j = np.floor((px - x0) / C).astype(int), np.floor((py - y0) / C).astype(int); k = sel & (i >= 0) & (j >= 0) & (i < nx) & (j < ny)
    D = np.full(nx * ny, -1e9); np.maximum.at(D, (j * nx + i)[k], P[k, 2]); return D.reshape(ny, nx), k

ANG = np.arange(24) * math.pi / 12
def tanks(Z, core, op, objs, hold, x0, y0, px, py, F):
    """round cones: the rim is level all the way round, and 0.7 m outside it the surface drops 2.2 m or more on at least 58 % of the circle (tanks stand in pairs)"""
    s = nd.gaussian_filter(Z, 1.6); pk = np.argwhere(core & (nd.maximum_filter(s, 5) == s) & (Z - op > 2.8)); best = []
    for j, i in pk:
        for dj, di in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            for R in np.arange(1.4, 3.21, .2):
                f = lambda r: nd.map_coordinates(Z, [j + dj + r * np.sin(ANG) / C, i + di + r * np.cos(ANG) / C], order=0, mode='nearest')
                rim, out, mid = f(R * .8), f(R + .7), f(R * .2).mean(); lev = np.median(rim); a = (np.abs(rim - lev) < .45).mean(); b = (out < lev - 2.2).mean(); cone = mid - lev
                if a > .87 and b > .58 and (.3 if R > 1.7 else .45) < cone < 1.9: best.append((a + b - .04 * abs(R - 2.2), j + dj, i + di, R, float(mid), float(cone), b))
    best.sort(reverse=True)
    for q, j, i, R, top, cone, b in best:
        x, y = (i + .5) * C + x0, (j + .5) * C + y0
        if any(math.hypot(o['x'] - x, o['y'] - y) < (o['w'] / 2 + R) * .8 for o in objs): continue
        f = F[np.hypot(px - x, py - y) < R * .85]          # solid top: most first returns on it, few split pulses (leaves split them)
        if len(f) < 8 or (np.abs(f[:, 2] - top + .6) < 1.2).mean() < .62 or (f[:, 5] > 1).mean() > .34: continue
        objs.append(dict(kind='tank', x=x, y=y, w=2 * R, d=2 * R, top=top + .15, cone=cone, clear=b)); J, I = np.ogrid[:Z.shape[0], :Z.shape[1]]; hold |= (np.hypot(J - j, I - i) * C < R + .4) & core

def span(v):                               # best run of a 1D score (Kadane)
    best, cur, st, r = -1e9, 0., 0, (0, len(v))
    for k, x in enumerate(v):
        if cur <= 0: cur, st = 0., k
        cur += x
        if cur > best: best, r = cur, (st, k + 1)
    return r
def wings(planes, Lp, Z, core, X, Y):
    """pitched roof = highest of a few wings; wing = lowest of its planes inside a box square to the walls (gable, hip, shed, mansard, cross gables)"""
    left = core.copy(); out = []; sz = [(Lp == k).sum() for k in range(len(planes))]; flat = np.percentile(Z[core], 97); V = [p[0] * X + p[1] * Y + p[2] for p in planes]
    for seed in np.argsort(sz)[::-1]:
        own = (Lp == seed) & left
        if own.sum() < max(40, .5 * sz[seed]) or len(out) >= 8: continue
        near = nd.binary_dilation(Lp == seed, np.ones((3, 3)), 6); cand = [k for k in range(len(planes)) if k != seed and (near & (Lp == k)).sum() > 8]; ch = [seed]; best = None
        def score(ch, top):
            u = np.min([V[k] for k in ch], 0); u = np.minimum(u, top); e = u - Z; sc = np.where(core, np.where(np.abs(e) < .3, np.where(left, 1., .15), np.where(e > .45, -1.6, -.25)), -.12); y0, y1, x0, x1 = 0, sc.shape[0], 0, sc.shape[1]
            jj, ii = np.where(own); y0, y1, x0, x1 = jj.min(), jj.max() + 1, ii.min(), ii.max() + 1
            for _ in range(4):
                a = span(sc[:, x0:x1].sum(1)); y0, y1 = a; b = span(sc[y0:y1].sum(0)); 
                if b == (x0, x1): break
                x0, x1 = b
            return sc[y0:y1, x0:x1].sum(), (y0, y1, x0, x1), u
        best = score(ch, 1e9)
        while cand and len(ch) < 5:
            t = [(score(ch + [k], 1e9), k) for k in cand if k not in ch]
            if not t: break
            t = max(t, key=lambda q: q[0][0])
            if t[0][0] < best[0] + 25: break
            best = t[0]; ch.append(t[1])
        y0, y1, x0, x1 = best[1]; zz = Z[own | (left & (Lp >= 0) & np.isin(Lp, ch))]; hi = np.percentile(zz, 98) if len(zz) else flat; t = score(ch, hi - .1); capped = t[0] > best[0] + 15
        if capped: best = t; y0, y1, x0, x1 = best[1]
        if best[0] * C * C < 8: continue
        m = np.zeros_like(core); m[y0:y1, x0:x1] = True; m &= core; e = np.abs(best[2] - Z)[m]
        if m.sum() < 60 or (e < .35).mean() < .55: continue
        out.append(dict(planes=[planes[k].tolist() for k in ch] + ([[0., 0., float(hi - .1)]] if capped else []), m=m, box=(X[0, x0] - C / 2, Y[y0, 0] - C / 2, X[0, x1 - 1] + C / 2, Y[y1 - 1, 0] + C / 2), lo=float(np.percentile(best[2][m], 1)), hi=float(best[2][m].max()), good=float((e < .35).mean()))); left &= ~m
    return out

def model(g, P, ground):
    """g footprint polygon, P points near it."""
    ang = axis(g); cx, cy = g.centroid.x, g.centroid.y; ca, sa = math.cos(-ang), math.sin(-ang)
    R = lambda x, y: ((x - cx) * ca - (y - cy) * sa, (x - cx) * sa + (y - cy) * ca)
    gr = shapely.transform(g, lambda c: np.column_stack(R(c[:, 0], c[:, 1]))); x0, y0, x1, y1 = gr.bounds; x0 -= 2 * C; y0 -= 2 * C; nx, ny = int((x1 - x0) / C) + 3, int((y1 - y0) / C) + 3
    px, py = R(P[:, 0], P[:, 1]); last = P[:, 4] >= P[:, 5]; D, first = raster(P, px, py, P[:, 4] <= 1, nx, ny, x0, y0); M = inside(gr, nx, ny, x0, y0)
    i, j = np.floor((px[first] - x0) / C).astype(int), np.floor((py[first] - y0) / C).astype(int); cnt = np.bincount(j * nx + i, minlength=nx * ny).reshape(ny, nx).astype(float); mul = np.bincount(j * nx + i, weights=(P[first, 5] > 1), minlength=nx * ny).reshape(ny, nx); f5 = lambda a: nd.uniform_filter(a, 5, mode='constant')
    veg = M & (f5(mul) > .42 * f5(cnt) + 1e-6) & nd.binary_erosion(M, FOUR, 1); veg &= D < ground + 27; veg = nd.binary_dilation(nd.binary_opening(veg, np.ones((3, 3))), np.ones((3, 3))) & M; vs = veg.sum() / max(1, M.sum())
    if vs > .02:
        L_ = np.full(nx * ny, 1e9); i, j = np.floor((px - x0) / C).astype(int), np.floor((py - y0) / C).astype(int); k = last & (i >= 0) & (j >= 0) & (i < nx) & (j < ny) & (P[:, 2] > ground + 2.2); np.minimum.at(L_, (j * nx + i)[k], P[k, 2]); L_ = L_.reshape(ny, nx); Lm = nd.minimum_filter(L_, 5); D = np.where(veg, np.where(Lm < 1e8, Lm, -1e9), D)
    ok = (D > -1e8) & M
    if ok.sum() < 20 or ok.sum() < .2 * M.sum(): return None
    cover = ok.sum() / M.sum(); Z = D[tuple(nd.distance_transform_edt(~ok, return_distances=False, return_indices=True))]
    core = nd.binary_erosion(M, FOUR, 2)
    if core.sum() < .45 * M.sum(): core = nd.binary_erosion(M, FOUR, 1)
    if core.sum() < 20: core = M
    ci = nd.distance_transform_edt(~core, return_distances=False, return_indices=True); Zc = nd.median_filter(np.where(core, Z, Z[tuple(ci)]), 3); A = M.sum() * C * C
    X, Y = np.meshgrid(x0 + (np.arange(nx) + .5) * C, y0 + (np.arange(ny) + .5) * C); CA = C * C
    # ---- water tanks: round, 2.4 to 6 m across, at least 3.5 m clear of the roof on every side, top like a cone
    objs = []; hold = np.zeros_like(M); op = nd.grey_opening(Zc, size=(19, 19), mode='nearest')
    if np.median(Zc[core]) - ground > 17: tanks(np.where(core, Zc, Z), core, op, objs, hold, x0, y0, px[first], py[first], P[first])
    # ---- local slope and roughness
    u = np.arange(-2, 3) * C; kx = np.outer(np.ones(5), u); s2 = (kx ** 2).sum(); gx = nd.correlate(Zc, kx / s2, mode='nearest'); gy = nd.correlate(Zc, kx.T / s2, mode='nearest'); mean = nd.uniform_filter(Zc, 5, mode='nearest')
    res = np.sqrt(np.maximum(0, nd.uniform_filter((Zc - mean.mean()) ** 2, 5, mode='nearest') - (mean - mean.mean()) ** 2 - (gx ** 2 + gy ** 2) * (u ** 2).mean())); tilt = np.degrees(np.arctan(np.hypot(gx, gy)))
    # ---- sloped patches: same direction (45 degree sectors round the wall axes), smooth, at least 8 m2
    Lp = np.full(M.shape, -1); planes = []; sl = core & ~hold & (res < .16) & (tilt > 7) & (tilt < 70)
    if sl.sum() * CA > 8:
        sec = (((np.degrees(np.arctan2(gy, gx)) + 22.5) % 360) // 45).astype(int)
        for s in range(8):
            lab, n = nd.label(sl & (sec == s))
            if n:
                sz = np.bincount(lab.ravel())
                for q in np.argsort(-sz[1:])[:8] + 1:
                    if sz[q] * CA < 8: break
                    jj, ii = np.where(lab == q); f = plane_fit(X[jj, ii], Y[jj, ii], Zc[jj, ii]); t = math.degrees(math.atan(math.hypot(*f[0][:2]))) if f else 0
                    if f and f[1].mean() > .6 and 6 < t < 72: Lp[jj, ii] = len(planes); planes.append(f[0])
    group = np.full(M.shape, -1); pitched = wings(planes, Lp, Zc, core & ~hold, X, Y) if planes else []
    for k, p in enumerate(pitched): group[p['m'] & (group < 0)] = k
    # ---- flat patches: neighbours within 0.3 m, 7 m2 or more, their heights merged when closer than 0.55 m
    free = core & ~hold & (group < 0); L = grow(Zc, free, .3); sz = np.bincount(L[L >= 0], minlength=max(1, L.max() + 1)) * CA; big = np.where(sz >= 7)[0]; H = []; Q = np.full(M.shape, -1); W_ = []
    order = np.argsort(L.ravel(), kind='stable'); st = np.searchsorted(L.ravel()[order], np.arange(L.max() + 2)); zr = Zc.ravel()
    for k in big: Q.ravel()[order[st[k]:st[k + 1]]] = len(H); H.append(float(np.median(zr[order[st[k]:st[k + 1]]]))); W_.append(sz[k])
    for k, p in enumerate(pitched): Q[p['m'] & ~hold] = len(H); H.append(p['lo'] - .01); W_.append(-1.)
    if not H: H = [float(np.median(Zc[core]))]; W_ = [A]; Q[core] = 0
    F0 = flood(Q, np.array(H), Zc, core); lowc, n = nd.label(core & (F0 >= 0) & (group < 0) & (Zc < np.array(H)[F0] - 1.))
    for q in range(1, n + 1):
        m = lowc == q
        if m.sum() * CA >= 1.9 and np.median(np.abs(Zc[m] - np.median(Zc[m]))) < .5: Q[m] = len(H); H.append(float(np.median(Zc[m]))); W_.append(m.sum() * CA)
    Q = flood(Q, np.array(H), Zc, core); Q = Q[tuple(ci)]
    G = [[H[k], max(W_[k], .1), [k]] for k in np.argsort(H)]
    while len(G) > 1:
        gap = [G[k + 1][0] - G[k][0] for k in range(len(G) - 1)]; k = int(np.argmin(gap))
        if gap[k] > .55 and len(G) <= 12: break
        a, b = G[k], G.pop(k + 1); G[k] = [(a[0] * a[1] + b[0] * b[1]) / (a[1] + b[1]), a[1] + b[1], a[2] + b[2]]
    rank = np.zeros(len(H), int)
    for k, (h, w, ks) in enumerate(G): rank[ks] = k
    lv = np.array([h for h, *_ in G]); K = np.where(Q >= 0, rank[Q], 0); K = clean_levels(K, M, len(lv)); S = lv[K]
    levels = [[lv[K[M].min()], gr]]; prev = gr
    for q in range(K[M].min() + 1, len(lv)):
        m = K >= q; m &= nd.binary_dilation(M, FOUR, 2); poly = outline(m, x0, y0).intersection(prev)
        poly = shapely.union_all(polys(hug(poly, prev))) if not poly.is_empty else poly
        if poly.area < 6: continue
        levels.append([lv[q], poly]); prev = poly
    for p in pitched:
        m = p.pop('m'); q = p.pop('box'); q = shapely.box(q[0] - .9, q[1] - .9, q[2] + .9, q[3] + .9).intersection(gr); inner = shapely.box(*q.bounds) if not q.is_empty else q       # grown over the 0.8 m left out along the walls
        p['g'] = shapely.union_all(polys(q)) if not q.is_empty else q
        if not p['g'].is_empty: p['g'] = shapely.union_all(polys(hug(p['g'], gr, 1.7)))       # an eave strip under 1.7 m belongs to the slope above it
        if p['g'].area > .86 * gr.area: p['g'] = gr
    pitched = [p for p in pitched if p['g'].area > 8]
    # ---- parapets: highest first return per metre of outline, in the outer 0.75 m, over the level's roof; one height per level
    par = []; fx, fy, fz = px[first], py[first], P[first, 2]; pts = shapely.points(fx, fy); pg = shapely.union_all([p['g'].buffer(.3) for p in pitched]) if pitched else Polygon()
    for q, (h, poly) in enumerate(levels):
        up = levels[q + 1][1] if q + 1 < len(levels) else Polygon(); strip = poly.difference(shapely.union_all([up.buffer(.8), poly.buffer(-.75, join_style='mitre'), pg])); inn = shapely.contains_xy(strip, fx, fy) if not strip.is_empty else np.zeros(len(fx), bool); v = 0.
        if inn.sum() > 12:
            r = fz[inn] - h; s = np.floor(shapely.line_locate_point(poly.boundary, pts[inn])).astype(int); o = np.lexsort((r, s)); t = r[o][np.r_[np.diff(s[o]) > 0, True]]; t = t[(t > -.4) & (t < 2.6)]; v = float(np.median(t)) if len(t) > 3 else 0.
        par.append(v)
    # ---- everything else that stands on the roof: aligned boxes
    base = surface(dict(levels=levels, pitched=pitched, objects=[]), X.ravel(), Y.ravel()).reshape(X.shape); r = Z - base; ob = nd.binary_erosion(M, FOUR, 2) & ~hold & (r > .8) & (r < 12); lab, n = nd.label(ob)
    for q, sl_ in enumerate(nd.find_objects(lab), 1):
        m = lab[sl_] == q; a = m.sum() * CA
        if a < 1.2: continue
        jj, ii = np.where(m); jj += sl_[0].start; ii += sl_[1].start; xa, xb = np.percentile(ii, [5, 95]) + [0, 1]; ya, yb = np.percentile(jj, [5, 95]) + [0, 1]; ww, dd = (xb - xa) * C, (yb - ya) * C; fill = a / (ww * dd); h = np.percentile(r[jj, ii], 70)
        if fill < .5 or min(ww, dd) < .7 or (h > 4.5 and min(ww, dd) < 1.7) or (h > 7 and a < 14): continue      # thin tall slivers are masts or a neighbour's wall
        objs.append(dict(kind='bulkhead' if h > 1.9 and a > 4 else 'chimney' if a < 3.6 and h > .9 else 'unit', x=(xa + xb) / 2 * C + x0, y=(ya + yb) / 2 * C + y0, w=ww, d=dd, z0=float(np.median(base[jj, ii])), top=float(np.median(base[jj, ii]) + h)))
    return dict(ang=ang, c=(cx, cy), g=gr, levels=levels, pitched=pitched, objects=objs, parapet=par, cover=cover, veg=float(vs), ground=ground, area=A)
def clean_levels(L, core, n):              # drop specks: every connected patch under 6 m2 takes the level most common around it
    L = L.copy()
    for _ in range(2):
        for q in range(n):
            lab, k = nd.label((L == q) & core, FOUR)
            if not k: continue
            sz = np.bincount(lab.ravel(), minlength=k + 1)
            for r, s in enumerate(nd.find_objects(lab), 1):
                if sz[r] * C * C >= 5: continue
                s2 = tuple(slice(max(0, a.start - 1), a.stop + 1) for a in s); m = lab[s2] == r; ring = nd.binary_dilation(m, np.ones((3, 3))) & ~m & core[s2]
                if ring.any(): L[s2][m] = np.bincount(L[s2][ring]).argmax()
    return L
def hug(p, outer, d=.9):                   # grow the tier to the outer edge wherever it runs within d of it
    if p.is_empty: return p
    ring = outer.difference(p); thin = ring.difference(ring.buffer(-d / 2, join_style='mitre').buffer(d / 2 + .02, join_style='mitre')); thin = shapely.union_all([t for t in polys(thin) if t.area > .2]) if not thin.is_empty else thin
    return shapely.make_valid(p.union(thin.buffer(.02))).buffer(.05, join_style='mitre').buffer(-.1, join_style='mitre').buffer(.05, join_style='mitre').intersection(outer).simplify(.12)
def surface(m, u, v, parapet=False, objects=False):
    z = np.full(len(u), m['levels'][0][0], float)
    for q, (h, g) in enumerate(m['levels']):
        shapely.prepare(g); i = shapely.contains_xy(g, u, v) if q else np.ones(len(u), bool); z[i] = h
        if parapet and m['parapet'][q] > .25: rim = g.buffer(-.35, join_style='mitre'); shapely.prepare(rim); j = i & ~shapely.contains_xy(rim, u, v); z[j] = h + m['parapet'][q]
    for p in m['pitched']: i = shapely.contains_xy(p['g'], u, v); z[i] = np.maximum(z[i], np.maximum(p['lo'], np.min([a[0] * u[i] + a[1] * v[i] + a[2] for a in p['planes']], 0)))
    if objects:
        for o in m['objects']:
            i = (np.hypot(u - o['x'], v - o['y']) < o['w'] / 2) if o['kind'] == 'tank' else (np.abs(u - o['x']) < o['w'] / 2) & (np.abs(v - o['y']) < o['d'] / 2); z[i] = np.maximum(z[i], o['top'])
    return z
# ------------------------------------------------------------------ points
def web(url):
    for k in range(6):
        try:
            with urllib.request.urlopen(url, timeout=60) as f: return f.read()
        except Exception as e:
            if k == 5: raise
            time.sleep(1.5 * 2 ** k)
def nodes(box, depth):
    """names of all point files that touch the box (UTM); the index files are kept"""
    os.makedirs(f'{DIR}index', exist_ok=True)
    def index(k):
        p = f'{DIR}index/{k}.json'
        if not os.path.exists(p):
            d = web(f'{EPT}/ept.json' if k == 'ept' else f'{EPT}/ept-hierarchy/{k}.json')
            with open(f'{p}.{os.getpid()}', 'wb') as o: o.write(d)
            os.replace(f'{p}.{os.getpid()}', p)
        return json.load(open(p))
    b = index('ept')['bounds']; size = b[3] - b[0]
    def hit(k): d, x, y, _ = map(int, k.split('-')); s = size / 2 ** d; return d <= depth and b[0] + x * s < box[2] and b[0] + (x + 1) * s > box[0] and b[1] + y * s < box[3] and b[1] + (y + 1) * s > box[1]
    todo, seen, out = ['0-0-0-0'], set(), []
    while todo:
        for q, n in index(todo.pop()).items():
            if hit(q):
                if n == -1 and q not in seen: seen.add(q); todo.append(q)
                elif n > 0: out.append(q)
    return out
def points(x0, y0, x1, y1, depth, T):
    """all returns in a box of the app's frame: x, y (float32, from x0, y0), z, class, return number, number of returns; sorted into 4 m buckets"""
    import io, laspy
    gx, gy = np.meshgrid(np.linspace(x0, x1, 5), np.linspace(y0, y1, 5)); u, v = T.transform(*lnglat(gx.ravel(), gy.ravel())); cu, cv = u.mean(), v.mean(); du, dv = (u - cu) / 1000, (v - cv) / 1000
    M = lambda a, b: np.column_stack([np.ones_like(a), a, b, a * a, a * b, b * b]); fx, *_ = np.linalg.lstsq(M(du, dv), gx.ravel() - x0, rcond=None); fy, *_ = np.linalg.lstsq(M(du, dv), gy.ravel() - y0, rcond=None)
    assert np.abs(M(du, dv) @ fx - gx.ravel() + x0).max() < .01
    def one(k):
        l = laspy.read(io.BytesIO(web(f'{EPT}/ept-data/{k}.laz')), laz_backend=laspy.LazBackend.Lazrs); a, b = (np.asarray(l.x) - cu) / 1000, (np.asarray(l.y) - cv) / 1000; m = M(a, b); x, y = (m @ fx).astype('f4'), (m @ fy).astype('f4'); z = np.asarray(l.z).astype('f4'); c = np.asarray(l.classification).astype('u1')
        i = (x >= 0) & (y >= 0) & (x < x1 - x0) & (y < y1 - y0) & (c != 7) & (z < 450) & (z > -10); return x[i], y[i], z[i], c[i], np.asarray(l.return_number)[i].astype('u1'), np.asarray(l.number_of_returns)[i].astype('u1'), len(x)
    with cf.ThreadPoolExecutor(6) as ex: A = list(ex.map(one, nodes((u.min(), v.min(), u.max(), v.max()), depth)))
    A = [a for a in A if len(a[0])]; return [np.concatenate([a[k] for a in A]) for k in range(6)] if A else None
class Grid:
    """points sorted into 4 m buckets: fast "points in this box", as the 6 columns of model()"""
    def __init__(s, A, x0, y0, c=4.):
        s.c, s.x0, s.y0 = c, x0, y0; s.nx = int(A[0].max() / c) + 1; s.ny = int(A[1].max() / c) + 1; k = (A[1] / c).astype(np.int32) * s.nx + (A[0] / c).astype(np.int32); o = np.argsort(k, kind='stable').astype(np.int32); k = k[o]; s.st = np.searchsorted(k, np.arange(s.nx * s.ny + 1))
        for q in range(6): A[q] = A[q][o]
        s.A = A
    def get(s, b):
        i0, i1 = max(0, int((b[0] - s.x0) // s.c)), min(s.nx - 1, int((b[2] - s.x0) // s.c)); j0, j1 = max(0, int((b[1] - s.y0) // s.c)), min(s.ny - 1, int((b[3] - s.y0) // s.c)); P = [slice(s.st[j * s.nx + i0], s.st[j * s.nx + i1 + 1]) for j in range(j0, j1 + 1)] if i1 >= i0 else []
        if not P: return np.zeros((0, 6))
        return np.column_stack([np.concatenate([a[q] for q in P]).astype(float) + d for a, d in zip(s.A, (s.x0, s.y0, 0, 0, 0, 0))])

# ------------------------------------------------------------------ one building, one tile
def err(z, t): r = np.abs(z - t); return [round(float(v), 3) for v in (np.median(r), (r < .5).mean(), (r < 1).mean())]
def ring_list(g): return [[np.round(np.array(i.coords)[:-1], 2).tolist() for i in [p.exterior, *(h for h in p.interiors if Polygon(h).area > 3)]] for p in polys(g) if p.area > 2]
def solve(R, P, city, grid=0):
    g = shapely.make_valid(Polygon(R[0], R[1:])); g = shapely.make_valid(shapely.set_precision(g, grid)) if grid else g; bb = g.buffer(8).bounds; near = P.get(bb); gr = near[near[:, 3] == 2]; shapely.prepare(g); out = near[near[:, 2] < (np.median(gr[:, 2]) if len(gr) else city) + 12, :3]; out = out[~shapely.contains_xy(g, out[:, 0], out[:, 1])]
    # the ground in front of every outer wall: the caller knows which wall stands on the street
    c = R[0]; d = np.roll(c, -1, 0) - c; L = np.hypot(d[:, 0], d[:, 1]); front = []; steps = {}
    for k in range(len(c)):
        if L[k] < 2.5: front.append(None); continue
        u = d[k] / L[k]; q = gr[:, :2] - c[k]; s = q @ u; w = q @ np.array([u[1], -u[0]]); m = (s > 0) & (s < L[k]) & (w > .4) & (w < 6); front.append(round(float(np.median(gr[m, 2])), 2) if m.sum() > 7 else None)
        # steps in front of the door: how high the ground is in the first 2 m before the wall, one number (dm above the sidewalk) per half metre of wall, -99 without points
        if front[-1] is None or L[k] > 60: continue
        q = out - (*c[k], front[-1]); s = q[:, :2] @ u; w = q[:, :2] @ np.array([u[1], -u[0]]); m = (s > 0) & (s < L[k]) & (w > .35) & (w < 2.1) & (q[:, 2] > -2.5) & (q[:, 2] < 3.6); j = (s[m] * 2).astype(int); z = q[m, 2]; steps[k] = [round(float(np.percentile(z[j == e], 65)) * 10) if (j == e).sum() > 2 else -99 for e in range(int(L[k] * 2) + 1)]
    gz = float(np.percentile(gr[:, 2], 20)) if len(gr) > 5 else city; q = near[(near[:, 0] > g.bounds[0] - 1) & (near[:, 0] < g.bounds[2] + 1) & (near[:, 1] > g.bounds[1] - 1) & (near[:, 1] < g.bounds[3] + 1)]
    if len(q) < 30: return None
    m = model(g, q, gz)
    if m is None: return None
    rim = g.buffer(-.15); shapely.prepare(rim); shapely.prepare(g); e = q[(q[:, 4] <= 1) & (q[:, 5] <= 1) & shapely.contains_xy(rim, q[:, 0], q[:, 1])]
    if len(e) < 25: return None
    k = np.floor((e[:, 1] - e[:, 1].min()) / .5).astype(int) * 100000 + np.floor((e[:, 0] - e[:, 0].min()) / .5).astype(int); o = np.lexsort((e[:, 2], k)); e = e[o[np.r_[np.diff(k[o]) > 0, True]]]        # highest unsplit return per half metre
    ca, sa = math.cos(-m['ang']), math.sin(-m['ang']); x, y = e[:, 0] - m['c'][0], e[:, 1] - m['c'][1]; top = surface(m, x * ca - y * sa, x * sa + y * ca, True, True)
    # a mast or spire: a thin column of returns well above everything the model has there
    hi = q[(q[:, 3] != 7) & shapely.contains_xy(g, q[:, 0], q[:, 1])]; mast = None
    if len(hi) and m['levels'][-1][0] - gz > 25:
        x, y = hi[:, 0] - m['c'][0], hi[:, 1] - m['c'][1]; o = hi[:, 2] - surface(m, x * ca - y * sa, x * sa + y * ca, True, True)
        if (o > 5).sum() > 2: k = np.flatnonzero(o > 5); a = k[hi[k, 2].argmax()]; r = np.hypot(hi[k, 0] - hi[a, 0], hi[k, 1] - hi[a, 1]) < 2; mast = [round(float(v), 2) for v in (np.median(hi[k[r], 0]), np.median(hi[k[r], 1]), hi[a, 2])] + [int(r.sum())]; t = hi[a, 2] - m['levels'][-1][0]; mast.append(round(len(set(((hi[a, 2] - hi[k[r], 2]) // 1.5).tolist())) / max(1, math.ceil(t / 1.5)), 2))      # share of its height with returns
    return dict(mast=mast, ang=m['ang'], c=m['c'], ground=gz, front=front, steps=steps, levels=[(round(float(h), 2), round(m['parapet'][i], 2), ring_list(p) if i else []) for i, (h, p) in enumerate(m['levels'])],
        pitched=[dict(box=[round(v, 2) for v in p['g'].bounds], eave=round(p['lo'], 2), planes=[[float(v) for v in t] for t in p['planes']]) for p in m['pitched']], objects=[{k: (v if isinstance(v, str) else round(float(v), 2)) for k, v in o.items()} for o in m['objects']], err=err(e[:, 2], top), n=len(e), cover=round(m['cover'], 2), veg=round(m['veg'], 2), area=round(m['area'], 1))
FLOORS = {}                                # building number: four floors or more, a church, a school. Filled by borough()
def chosen(b, i):
    """the first part of a borough: tall, large or public. Houses of 2017 and later are not in the lidar as they are now"""
    return FLOORS.get(int(b['bin'][i]), False) or b['area'][i] > 400 or b['h'][i] > 11.5
def tile(F, tx, ty, depth, T, part=None, had=()):
    I = np.array(F.of(tx, ty)); b = F.b
    if part: I = np.array([i for i in I if b['year'][i] < 2017 and (part != 'main' or chosen(b, i)) and (int(b['bin'][i]), round(float(b['cx'][i]) * 10), round(float(b['cy'][i]) * 10)) not in had], int)
    if not len(I): return {}
    X0, Y0 = corner(tx, ty); x0, y0, x1, y1 = map(float, (min(X0, b['x0'][I].min()) - 12, min(Y0, b['y0'][I].min()) - 12, max(X0 + SIZE, b['x1'][I].max()) + 12, max(Y0 + SIZE, b['y1'][I].max()) + 12)); t1 = time.time(); A = points(x0, y0, x1, y1, depth, T); out = {}
    if A is None: return out
    n = len(A[0]); G = Grid(A, x0, y0); t2 = time.time(); bad = 0
    for i in I:
        if b['area'][i] < 14: continue
        key = (int(b['bin'][i]), round(float(b['cx'][i]) * 10), round(float(b['cy'][i]) * 10))
        for grid in (0, .02, .1):                  # geometry that trips over itself usually works on a coarser grid
            try: m = solve(F.rings(i), G, float(b['gz'][i]), grid); break
            except Exception as e: m = None; why = f'{type(e).__name__} {str(e)[:80]}'
        else: bad += 1; bad < 4 and log('   no model for', key, why)
        if m: out[key] = m
    log(f'{tx},{ty}: {len(out)} of {len(I)} buildings, {n / 1e6:.1f} M points, read {t2 - t1:.0f} s, model {time.time() - t2:.0f} s, {bad} failed'); return out
def borough(F, no):
    """tiles of a borough, the fullest first; and who is tall, a church or a school by the tax lots"""
    b = F.b; k = np.flatnonzero(b['bin'] // 1000000 == no); n = {}
    for t in zip(b['tx'][k].tolist(), b['ty'][k].tolist()): n[t] = n.get(t, 0) + 1
    lots = {}; p = f'{ROOT}/.cache/nyc/pluto.jsonl.gz'
    for l in gzip.open(p, 'rt'):
        r = json.loads(l)
        if r.get('bbl', '')[:1] == str(no) and (float(r.get('numfloors') or 0) >= 4 or (r.get('bldgclass') or ' ')[0] in 'MW'): lots[int(float(r['bbl']))] = 1
    for i in k: FLOORS[int(b['bin'][i])] = int(b['bbl'][i]) in lots
    return sorted(n, key=lambda t: -n[t])
def work(q):
    """one tile of a borough in its own process. A tile holds ('part', 0, 0): 'main' until the rest is measured too"""
    (tx, ty), depth, part, end = q; f = f'{DIR}{tx}_{ty}.pkl'
    if time.time() > end: return 0
    old = pickle.load(open(f, 'rb')) if os.path.exists(f) else {}; P = ('part', 0, 0)
    if old and (P not in old or old[P] == part): return 1
    try:
        from pyproj import Transformer
        v = {**old, **tile(BORO['F'], tx, ty, depth, Transformer.from_crs(6318, 6347, always_xy=True), part, old)}; v[P] = part
        with open(f + '.t', 'wb') as o: pickle.dump(v, o, 4)
        os.replace(f + '.t', f); return 1
    except Exception as e: log(tx, ty, 'FAILED', type(e).__name__, str(e)[:200]); return 0
BORO = {}
def by_borough(a):
    import argparse, multiprocessing as mp
    p = argparse.ArgumentParser(); p.add_argument('--boro', type=int); p.add_argument('--part', default='all'); p.add_argument('--workers', type=int, default=1); p.add_argument('--minutes', type=float, default=1e6); p.add_argument('--depth', type=int, default=10); p.add_argument('--only', type=int, default=10**6); a = p.parse_args(a)
    F = BORO['F'] = footprints(); os.makedirs(DIR, exist_ok=True); K = borough(F, a.boro)[:a.only]; end = time.time() + a.minutes * 60
    with mp.get_context('fork').Pool(a.workers, maxtasksperchild=4) as pool: n = sum(pool.imap_unordered(work, [(k, a.depth, a.part, end) for k in K], 1))
    log(f'borough {a.boro}: {n} of {len(K)} tiles are measured' + ('' if n == len(K) else ', run again for the rest')); sys.exit(0 if n == len(K) else 3)
def main(a):
    if a[0] == '--boro' or '--boro' in a: return by_borough(a)
    from pyproj import Transformer
    depth = 10
    if a[0] == '--depth': depth = int(a[1]); a = a[2:]
    # an address with * in front is read at full depth whatever --depth says
    F = footprints(); T = Transformer.from_crs(6318, 6347, always_xy=True); os.makedirs(DIR, exist_ok=True)
    for q in a:
        tx, ty = map(int, q.strip('*').split(',')); f = f'{DIR}{tx}_{ty}.pkl'; lock = f'{DIR}{tx}_{ty}.lock'
        if os.path.exists(f): continue
        try: fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY); os.write(fd, str(os.getpid()).encode()); os.close(fd)
        except FileExistsError:
            pid = open(lock).read()                       # left behind by a run that was stopped?
            if pid and os.path.exists(f'/proc/{pid}'): continue
            open(lock, 'w').write(str(os.getpid()))
        try:
            v = tile(F, tx, ty, 10 if q[0] == '*' else depth, T)
            with open(f + '.t', 'wb') as o: pickle.dump(v, o, 4)
            os.replace(f + '.t', f)
        except Exception as e: log(q, 'FAILED', type(e).__name__, str(e)[:200])
        finally: os.path.exists(lock) and os.remove(lock)
if __name__ == '__main__': main(sys.argv[1:])
