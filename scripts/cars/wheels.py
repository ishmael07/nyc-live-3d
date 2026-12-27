"""Wheels out of numbers: a tyre that is round, a rim with real depth, spokes by count and shape, a brake disc with its caliper. Everything stands round (0, 0, 0): x ahead, y outwards (left side), z up."""
from panel import *
def ring(prof, M, n=64, y=1):
    """A body of revolution round the axle: prof [(radius, y)], drawn from its inner side to its outer side; a point with a star behind it, (r, y, '*'), is an edge."""
    P = np.array([p[:2] for p in prof], float); hard = [len(p) > 2 for p in prof]; d = np.diff(P, axis=0); m = np.stack([d[:, 1], -d[:, 0]], 1); m /= np.maximum(1e-12, np.linalg.norm(m, axis=1))[:, None]; a = np.arange(n + 1) / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); L = []
    for i in range(len(P) - 1):
        n0 = m[i] if hard[i] or i == 0 else norm(m[i] + m[i - 1]); n1 = m[i] if hard[i + 1] or i == len(P) - 2 else norm(m[i] + m[i + 1]); V = [np.stack([c * p[0], np.full(n + 1, p[1]), s * p[0]], 1) for p in (P[i], P[i + 1])]; N = [np.stack([c * q[0], np.full(n + 1, q[1]), s * q[0]], 1) for q in (n0, n1)]; k = np.arange(n); w = n + 1; L.append(loose(np.concatenate(V), np.concatenate(N), np.r_[np.c_[k, k + 1, k + w + 1], np.c_[k, k + w + 1, k + w]], M))
    q = join(L); f = (q.G * q.N.mean(1)).sum(1) < 0
    if f.any(): q.k['P'][f] = q.k['P'][f][:, ::-1]; q.k['N'][f] = q.k['N'][f][:, ::-1]
    return q
def tyre(R, rim, w):
    """R: radius on the road, rim: radius of the rim's edge, w: width. The wall bulges a little, the tread has four grooves."""
    h = w / 2; s = R - rim; wall = [(rim - .004, h * .78), (rim + .10 * s, h * .90), (rim + .32 * s, h * .985), (rim + .50 * s, h), (rim + .53 * s, h * .985), (rim + .72 * s, h * .97), (R - .16 * s, h * .925), (R - .07 * s, h * .86), (R - .014, h * .80)]; tread = [(R - .003, h * .74), (R, h * .60)]; g = lambda y: [(R, y + .006, '*'), (R - .007, y + .004, '*'), (R - .007, y - .004, '*'), (R, y - .006, '*')]; mid = g(h * .42) + g(h * .14) + g(-h * .14) + g(-h * .42); back = [(r, -y) for r, y in (tread + [])[::-1]] + [(r, -y) for r, y in wall[::-1]]; return ring((wall + tread + mid + back)[::-1], 'rubber', 72)
def bar(a0, r0, r1, w0, w1, a1=None, bow=0., n=9):
    """A spoke as an outline: from the radius r0 to r1, w0 and w1 wide there, from the direction a0 to a1 (radians), bow: how far its middle goes to the side."""
    a1 = a0 if a1 is None else a1; t = np.linspace(0, 1, n); r = r0 + (r1 - r0) * t; a = a0 + (a1 - a0) * t; M = np.stack([r * np.cos(a), r * np.sin(a)], 1); T = np.gradient(M, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; S = np.stack([-T[:, 1], T[:, 0]], 1); M = M + S * (bow * np.sin(np.pi * t))[:, None]; w = (w0 + (w1 - w0) * t)[:, None] / 2; return Polygon(np.r_[M + S * w, (M - S * w)[::-1]]).buffer(0)
def spokes(kind, n, rim, hub=.075, w=.030, turn_=np.pi / 2, **k):
    """Typical patterns, as a region of the face. kind: 'straight', 'twin' (pairs side by side), 'y' (each parts in two), 'v' (pairs that open to the rim), 'curved' (turbine), 'cross' (mesh of thin crossing bars), 'star' (broad blades with a slot)."""
    G = []; q = 2 * np.pi / n; o = k.get('open', .30) * q; r0, r1 = hub * .6, rim + .004; e = k.get('end', w * 1.15)
    for i in range(n):
        a = turn_ + i * q
        if kind == 'straight': G.append(bar(a, r0, r1, w, e))
        elif kind == 'twin': d = k.get('gap', .034) / 2; G += [bar(a, r0, r1, w, e, a, 0).buffer(0)] if not d else [shapely.affinity.translate(bar(a, r0, r1, w, e), s * -np.sin(a) * d, s * np.cos(a) * d) for s in (1, -1)]
        elif kind == 'v': G += [bar(a + s * o * .18, r0, r1, w, e, a + s * o) for s in (1, -1)]
        elif kind == 'y': f = k.get('fork', .45); m = hub + (rim - hub) * f; G += [bar(a, r0, m + .01, w * 1.5, w * 1.35)] + [bar(a + s * .02, m - .008, r1, w * .85, e * .8, a + s * o) for s in (1, -1)]
        elif kind == 'curved': G.append(bar(a, r0, r1, w, e, a + k.get('sweep', .45), k.get('bow', .012)))
        elif kind == 'cross': G += [bar(a, r0, r1, w, e, a + s * k.get('sweep', q)) for s in (1, -1)]
        elif kind == 'star': G.append(shapely.difference(bar(a, r0, r1, w * 1.6, e * 2.2), bar(a, hub + .03, r1 - .02, w * .25, w * 1.1)))
    g = unary_union(G); f = k.get('fillet', .006); return g.buffer(f).buffer(-2 * f).buffer(f)
import shapely.affinity
def wheel(R=.367, rim=18, w=.235, face=None, dish=((0, .058), (.35, .062), (.75, .070), (1, .074)), M='silver', side='gun', lip=.012, deep=.030, bolts=5, cap=.030, disc=.158, caliper='steel', two=None):
    """A whole wheel. rim: inches; face: region of the spokes from spokes(…) or a list of regions with their own colours [(region, M), …]; dish: how far the face stands outside the middle of the tyre, by the share of the radius;
    M: colour of the face, side: of the walls between the spokes; two: another colour in the outer ring. -> triangles; those of the caliper and the plate behind have 'still' set."""
    rr = rim * .0254 / 2 + .010; r1 = rr - lip; yd = lambda r: np.interp(r / rr, [d[0] for d in dish], [d[1] for d in dish]); h = w / 2; out = [tyre(R, rr, w)]; face = face if face is not None else spokes('straight', 10, r1); faces = face if isinstance(face, list) else [(face, M)]; hubc = Point(0, 0).buffer(.062, 32)
    out.append(ring([(rr - .002, h * .80), (rr + .001, h * .80 + .004), (rr - .002, h * .80 + .008), (rr - .010, h * .80 + .007), (r1, h * .80 - .004), (r1 - .003, yd(r1) * 0 + h * .52), (r1 - .012, h * .2), (r1 - .026, -h * .5), (r1 - .022, -h * .82)], two or M, 72))
    def lift(xy, d): r = np.hypot(*xy.T); e = 1e-3; s = (yd(r + e) - yd(np.maximum(r - e, 0))) / (2 * e); N = np.stack([-s * xy[:, 0] / np.maximum(r, 1e-6), np.ones(len(r)), -s * xy[:, 1] / np.maximum(r, 1e-6)], 1); return np.stack([xy[:, 0], yd(r) - d, xy[:, 1]], 1), norm(N)
    used = None; disk = Point(0, 0).buffer(r1 + .001, 72)
    for g, m in [(unary_union([shapely.intersection(f, disk), hubc]) if i == 0 else shapely.intersection(f, disk), c) for i, (f, c) in enumerate(faces)]:
        if used is not None: g = shapely.difference(g, used)
        used = g if used is None else unary_union([used, g]); c = .0028
        for p in polys(shapely.simplify(g.buffer(-c), .0003)):
            T = cells(p, .026); x = T.reshape(-1, 2); P, N = lift(x, 0); out.append(loose(P, N, np.arange(len(x)).reshape(-1, 3), m))
            for r, hole in [(p.exterior, False)] + [(q, True) for q in p.interiors]:
                C = shapely.get_coordinates(shapely.segmentize(r, .012))[:-1]; k = len(C); e = np.roll(C, -1, 0) - C; e /= np.maximum(1e-12, np.linalg.norm(e, axis=1))[:, None]; to = np.stack([e[:, 1], -e[:, 0]], 1) * (1 if r.is_ccw else -1) * (-1 if hole else 1); v = to + np.roll(to, 1, 0); v /= np.maximum(1e-9, np.linalg.norm(v, axis=1))[:, None]; hard = (to * np.roll(to, 1, 0)).sum(1) < .6; I, J = np.arange(k), (np.arange(k) + 1) % k; W = []
                for K, a in ((I, np.where(hard[:, None], to, v)), (J, np.where(hard[J][:, None], to, v[J]))):
                    for o, d, up in ((0, 0, .9), (c, c * 1.1, .25), (c, deep, 0)): P, N = lift(C[K] + v[K] * o, d); W.append((P, norm(np.stack([a[:, 0], np.zeros(k), a[:, 1]], 1) * np.sqrt(1 - up * up) + N * up)))
                for i, mm in ((0, m), (1, side)): (p0, n0), (p1, n1), (q0, m0), (q1, m1) = W[i], W[i + 1], W[3 + i], W[4 + i]; w_ = np.arange(k); out.append(loose(np.concatenate([p0, p1, q1, q0]), np.concatenate([n0, n1, m1, m0]), np.r_[np.c_[w_, w_ + k, w_ + 2 * k], np.c_[w_, w_ + 2 * k, w_ + 3 * k]], mm))
    y0 = yd(0); out.append(ring([(cap, y0 - .004), (cap, y0 + .003), (cap - .003, y0 + .006), (.0005, y0 + .0075)], M if cap else M, 28))
    for i in range(bolts): a = np.pi / 2 + (i + .5) * 2 * np.pi / bolts; b = ring([(.0095, y0 - .004), (.0095, y0 + .008, '*'), (.0005, y0 + .009)], 'steel', 6); b.k['P'] = b.P + [.0572 * np.cos(a), 0, .0572 * np.sin(a)]; out.append(b)
    out.append(ring([(.06, -.012), (.06, .004, '*'), (disc, .004, '*'), (disc, -.020, '*'), (.06, -.020)], 'steel', 48)); q = join(out); q.k['still'] = np.zeros(len(q), bool)
    a0 = np.radians(k_ if (k_ := 160) else 0); a = np.linspace(a0 - .42, a0 + .42, 9); r0, r2 = disc - .055, disc + .022; C = lambda r, y: np.stack([r * np.cos(a), np.full(9, y), r * np.sin(a)], 1); L = [(C(r0, .028), C(r2 - .008, .028), (0, 1, 0)), (C(r2 - .008, .028), C(r2, .014), None), (C(r2, .014), C(r2, -.04), None), (C(r0, .028), C(r0, -.02), None)]; X = []
    for u, v, nn in L: R_ = np.stack([np.cos(a), 0 * a, np.sin(a)], 1); N = np.tile(nn, (9, 1)) if nn else (R_ if np.hypot(*u[0][[0, 2]]) > disc else -R_); i = np.arange(8); X.append(loose(np.r_[u, v], np.r_[N, N], np.r_[np.c_[i, i + 1, i + 10], np.c_[i, i + 10, i + 9]], caliper))
    for e in (0, 8): V = np.array([L[0][0][e], L[0][1][e], L[2][0][e], L[2][1][e], C(r0, -.02)[e]]); t = np.array([-np.sin(a[e]), 0, np.cos(a[e])]) * (1 if e else -1); X.append(loose(V, np.tile(t, (5, 1)), [(0, 1, 2), (0, 2, 3), (0, 3, 4)], caliper))
    c = join(X); c.k['still'] = np.ones(len(c), bool); return q + c
def put_wheels(w, hubs, still_at=None):
    """The same wheel on all four hubs (turned for the right side)."""
    L = []
    for k, h in hubs.items():
        q = w if h[1] > 0 else mirrored(w); q = Soup(**{n: v.copy() for n, v in q.k.items()}); q.k['P'] = q.P + h; L.append(q)
    return join(L)
