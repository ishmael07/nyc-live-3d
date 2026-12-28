"""Mid-engined wedge with ten cylinders (2014): 4.459 x 1.924 x 1.165 m, axles 2.620 m apart, 20 inch wheels. Places measured from free photographs with photo.py; nothing of a CARLA body is in its skin.

Here, too: Cage, a whole body out of a net of measured places - lines that run from the nose over the roof to the tail and along the sides, some of them edges - made smooth by halving (Catmull, Clark). Windows, lamps, gaps are drawn into it from the
side, the front, behind or above, with everything that a face of house.py can do. f488.py is made with it, too."""
from house import *
from scipy.sparse import csr_matrix, identity
from scipy.sparse.linalg import spsolve
def halve(F, n, S):
    """One step of Catmull and Clark. F: four-cornered faces, n: how many places, S: {(a, b): how many more steps this edge stays sharp}. -> matrix old places -> new ones, faces, edges"""
    E = np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2); K, inv = np.unique(np.sort(E, 1), axis=0, return_inverse=True); inv = inv.reshape(-1, 4); nf, ne = len(F), len(K); cnt = np.bincount(inv.ravel(), minlength=ne); s = np.array([S.get((a, b), 0) for a, b in K.tolist()]); s = np.where(cnt < 2, 99, s); hard = s > 0
    A = csr_matrix((np.full(nf * 4, .25), (np.repeat(np.arange(nf), 4), F.ravel())), (nf, n)); M = csr_matrix((np.full(ne * 2, .5), (np.repeat(np.arange(ne), 2), K.ravel())), (ne, n)); B = csr_matrix((np.full(nf * 4, 1.), (inv.ravel(), np.repeat(np.arange(nf), 4))), (ne, nf)); w = np.where(hard, 0., .25); from scipy.sparse import diags, vstack; Ep = diags(np.where(hard, 1., .5)) @ M + diags(w) @ (B @ A)
    val = np.bincount(K.ravel(), minlength=n).astype(float); nh = np.bincount(K[hard].ravel(), minlength=n); VE = csr_matrix((np.ones(ne * 2), (K.ravel(), np.repeat(np.arange(ne), 2))), (n, ne)); VF = csr_matrix((np.ones(nf * 4), (F.ravel(), np.repeat(np.arange(nf), 4))), (n, nf)); fc = np.bincount(F.ravel(), minlength=n).astype(float); H = csr_matrix((np.ones(hard.sum() * 2), (K[hard].ravel(), np.r_[K[hard][:, ::-1]].ravel())), (n, n)); I = identity(n, format='csr')
    soft = diags(1 / np.maximum(val, 1)) @ (diags(1 / np.maximum(fc, 1)) @ VF @ A + diags(2 / np.maximum(val, 1)) @ VE @ M + diags(val - 3) @ I); edge = .75 * I + .125 * H; V = diags((nh < 2).astype(float)) @ soft + diags((nh == 2).astype(float)) @ edge + diags((nh > 2).astype(float)) @ I
    f, e = n + np.arange(nf), n + nf + inv; G = np.stack([np.stack([F[:, k], e[:, k], f, e[:, k - 1]], 1) for k in range(4)], 1).reshape(-1, 4); T = {}
    for (a, b), m, q in zip(K.tolist(), (n + nf + np.arange(ne)).tolist(), s.tolist()):
        if q > 1: T[min(a, m), max(a, m)] = T[min(b, m), max(b, m)] = q - 1 if q < 99 else 99
    return vstack([V, A, Ep]).tocsr(), G, T
class Net:
    """over: {column: [(x, y, z), …]} from below the nose over the car to below the tail, the first column in the middle (y = 0), the last one the edge to the side; the four first and the four last places of it are the front and the rear end of the side.
    side: {row: [(x, y, z), …]} the four rows below that edge without their ends. edges: [(row or column, first, last, how many steps sharp)], ('|n', column from, column to, …) across at station n."""
    def __init__(g, over, side, edges, steps=3, pull=1.):
        C, R = list(over), list(side); n = len(over[C[0]]); m = n - 8; P = [p for c in C for p in over[c]]; at = {(c, i): j * n + i for j, c in enumerate(C) for i in range(n)}; d = C[-1]
        for k, r in enumerate(R):
            assert len(side[r]) == m - 2, (r, len(side[r]), m - 2); at[r, 0], at[r, m - 1] = at[d, 3 - k], at[d, n - 4 + k]
            for i, p in enumerate(side[r]): at[r, i + 1] = len(P); P.append(p)
        F = [[at[a, i], at[a, i + 1], at[b, i + 1], at[b, i]] for a, b in zip(C[:-1], C[1:]) for i in range(n - 1)]; top = {i: at[d, i + 4] for i in range(m)}; at.update({('top', i): v for i, v in top.items()}); F += [[at[a, i], at[a, i + 1], at[b, i + 1], at[b, i]] for a, b in zip(['top'] + R[:-1], R) for i in range(m - 1)]; g.at, g.names = at, C + R; S = {}
        for e in edges:
            L = [at[e[0], i] for i in range(e[1], e[2] + 1)] if e[0][0] != '|' else [at[c, int(e[0][1:])] for c in C[C.index(e[1]):C.index(e[2]) + 1]]
            for a, b in zip(L[:-1], L[1:]): S[min(a, b), max(a, b)] = e[3]
        P = np.array(P, float); mid = np.array([at[C[0], i] for i in range(n)]); P[mid, 1] = 0; k = len(P); r = np.arange(k) + k; r[mid] = mid; _, r2 = np.unique(np.r_[np.arange(k), r], return_inverse=True); r2 = r2.reshape(-1); l, r = r2[:k], r2[k:]; X = np.zeros((r2.max() + 1, 3)); X[l] = P; X[r] = P * [1, -1, 1]; F = np.array(F); F = np.r_[l[F], r[F][:, ::-1]]; S = {tuple(sorted((int(q[a]), int(q[b])))): v for (a, b), v in S.items() for q in (l, r)}; T = identity(len(X), format='csr'); n0 = len(X)
        for _ in range(steps): M, F, S = halve(F, T.shape[0], S); T = M @ T
        Y = spsolve(T[:n0].tocsc(), X); Y = X + (Y - X) * pull; V = T @ Y; g.cage, g.V = X, V; Q = F; q = V[Q]; f = norm(np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])); c = q.mean(1); f *= 1 if (f * (c - [0, 0, .5])).sum(1).mean() > 0 else -1
        # light: faces that meet at a place share it unless an edge parts them
        E = np.stack([Q, np.roll(Q, -1, 1)], 2); key = np.sort(E, 2); hard = np.array([S.get((a, b), 0) > 0 for a, b in key.reshape(-1, 2).tolist()]).reshape(-1, 4); from scipy.sparse.csgraph import connected_components; o = np.lexsort((key.reshape(-1, 2)[:, 1], key.reshape(-1, 2)[:, 0])); K = key.reshape(-1, 2)[o]; same = np.flatnonzero((K[1:] == K[:-1]).all(1)); i, j = o[same], o[same + 1]; ok = ~hard.ravel()[i]; i, j = i[ok], j[ok]
        a, b = [], []
        for u, v in ((i, j),):
            fu, ku, fv, kv = u // 4, u % 4, v // 4, v % 4; s0 = Q[fu, ku] == Q[fv, kv]
            for x in (0, 1): ca = fu * 4 + (ku + x) % 4; cb = np.where(s0, fv * 4 + (kv + x) % 4, fv * 4 + (kv + 1 - x) % 4); a.append(ca); b.append(cb)
        a, b = np.concatenate(a), np.concatenate(b); m_ = len(Q) * 4; lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), (m_, m_)), False)[1]; w = np.linalg.norm(np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1]), axis=1); N = np.stack([np.bincount(lab, np.repeat(f[:, t] * w, 4)) for t in range(3)], 1); N = norm(N)[lab].reshape(-1, 4, 3)
        k = c[:, 1] > 0; q, N, f = q[k], N[k], f[k]; q[..., 1] = np.maximum(q[..., 1], 0); g.P = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]; g.N = np.r_[N[:, [0, 1, 2]], N[:, [0, 2, 3]]]; h = np.cross(g.P[:, 1] - g.P[:, 0], g.P[:, 2] - g.P[:, 0]); t = (h * g.N.mean(1)).sum(1) < 0; g.P[t] = g.P[t][:, ::-1]; g.N[t] = g.N[t][:, ::-1]; ok = np.linalg.norm(h, axis=1) > 1e-10; g.P, g.N = g.P[ok], g.N[ok]; both_ = np.r_[g.P, (g.P * [1, -1, 1])[:, ::-1]]; g.bvh = Bvh(both_); g.NN = np.r_[g.N, (g.N * [1, -1, 1])[:, ::-1]]; g.n = len(g.P)
WAY = dict(side=(0, 1., 0), front=(1., 0, 0), rear=(-1., 0, 0), roof=(0, 0, 1.))
class View(Face):
    """The body seen from one side, to draw on it: side (x + 10, z), front and rear (y, z), roof (y, x + 10)."""
    def __init__(s, net, kind, step=.016): Face.__init__(s, None, kind, step); s.net = net; s.way = np.array(WAY[kind]); s.memo = None; s.straight = False; t = shapely.polygons(s.uv(net.P[(net.N.mean(1) @ s.way) > (.2 if kind in ('front', 'rear') else .03)]).reshape(-1, 3, 2)); g = unary_union(t[shapely.area(t) > 1e-8].tolist()); s.dom = (g if kind == 'side' else unary_union([g, shapely.affinity.scale(g, -1, 1, origin=(0, 0))])).buffer(.003).buffer(-.004)
    def _rays(s, uv): u, v = uv.T; o = np.zeros_like(u); return dict(side=lambda: np.stack([u - 10, o + 3, v], 1), front=lambda: np.stack([o + 5, u, v], 1), rear=lambda: np.stack([o - 5, u, v], 1), roof=lambda: np.stack([v - 10, u, o + 4], 1))[s.kind]()
    def feel(s, uv):
        O = s._rays(uv); T, i, w = s.net.bvh.hit(O, np.tile(-s.way, (len(O), 1)), 9); ok = i >= 0; P = O - s.way * T[:, None]; j = np.maximum(i, 0); w = np.c_[1 - w.sum(1), w]; return P, norm((s.net.NN[j] * w[..., None]).sum(1)), ok, i
    def place(s, uv, warp=True): return s.at(uv)[0]
    def at(s, uv, d=0.):
        uv = np.asarray(uv, float).reshape(-1, 2); P, N, ok, _ = s.feel(uv)
        if not ok.all():  # beyond the edge of the body: as at the nearest place that lies on it
            if s.memo is None: Q = s.net.P.mean(1); s.memo = (cKDTree(s.uv(Q)[(m := (s.net.N.mean(1) @ s.way) > .15)]), Q[m], s.net.N.mean(1)[m])
            t, Q, M = s.memo; j = t.query(uv[~ok])[1]; P[~ok] = np.where(s.way != 0, Q[j], s._rays(uv[~ok])); N[~ok] = M[j]
        return P - (s.way if s.straight else N) * np.broadcast_to(d, (len(uv),))[:, None], N
    @contextmanager
    def deep(s):
        """In here depth goes straight away from the builder, not across the skin: for deep holes."""
        s.straight = True
        try: yield s
        finally: s.straight = False
class Cage(Plates):
    """c = Cage(Net(…), hubs, r); with c.on('side' | 'front' | 'rear' | 'roof'): … ; c.finish(…)"""
    def __init__(c, net, hubs, r): Plates.__init__(c, hubs, r); c.net = net; c.face = {k: View(net, k) for k in WAY}
    def take(c, g): return Plates.take(c, shapely.intersection(g, c.s.dom))
    def arch(c, front=True, r=.39, deep=.33, low=.13, lip=0.):
        h = c.f if front else c.r_; o = Point(h[0] + 10, h[2]).buffer(r, 40)
        with c.on('side') as s:
            c.take(unary_union([o, shapely.box(h[0] + 10 - r, -.2, h[0] + 10 + r, h[2] - r * .55)]) if lip is None else o); a0 = np.arcsin(np.clip((h[2] - low) / r, -1, 1)); a = np.linspace(-a0, np.pi + a0, 44); uv = np.stack([h[0] + 10 - (r + .001) * np.cos(a), h[2] + (r + .001) * np.sin(a)], 1); A, _ = s.at(uv); B = A.copy(); B[:, 1] = h[1] - deep; n = np.stack([h[0] - A[:, 0], 0 * a, h[2] - A[:, 2]], 1); k = np.arange(43); m = 44; s.put(loose(np.r_[A, B], np.r_[n, n], np.r_[np.c_[k, k + 1, k + m + 1], np.c_[k, k + m + 1, k + m]], 'dark')); C = np.r_[B, [[h[0], h[1] - deep, h[2]]]]; s.put(loose(C, np.tile([0, 1., 0], (len(C), 1)), np.c_[k, k + 1, np.full(43, m)], 'dark'))
    def floor(c, z=.125, inset=.02, end=-9):
        t = shapely.polygons(c.net.P[c.net.P[..., 2].min(1) < .5][..., :2]); g = unary_union(t[shapely.area(t) > 1e-7]).buffer(.004).buffer(-.004); L = max(polys(g), key=lambda p: p.area); g = Polygon(L.exterior); g = unary_union([g, shapely.box(c.r_[0] - .5, 0, c.f[0] + .5, .8)]).buffer(-inset); g = unary_union([g, shapely.affinity.scale(g, 1, -1, origin=(0, 0))]); g = shapely.intersection(g.buffer(.03).buffer(-.03), shapely.box(end, -2, 9, 2))
        for h in (c.f, c.r_): g = shapely.difference(g, unary_union([shapely.box(h[0] - c.R * 1.16, k * (h[1] - .32) if k > 0 else -2, h[0] + c.R * 1.16, 2 if k > 0 else -(h[1] - .32)) for k in (1, -1)]))
        for p in polys(g): T = cells(p, .3).reshape(-1, 2); c.extra.append(loose(np.c_[T, np.full(len(T), z)], np.tile([0, 0, -1.], (len(T), 1)), np.arange(len(T)).reshape(-1, 3), 'dark'))
    def skin(c):
        """What is left of the body after everything has been cut out of it, seen from each side in turn."""
        P, N = c.net.P, c.net.N
        for k, f in c.face.items():
            if not f.gone: continue
            G = shapely.make_valid(unary_union([g.buffer(0) for g in f.gone])); G = shapely.make_valid(unary_union([G, shapely.difference(G.buffer(.005), f.dom)])); shapely.prepare(G); uv = f.uv(P).reshape(-1, 3, 2); seen = (N.mean(1) @ f.way) > .03; C = P.mean(1); i = np.flatnonzero(seen); T, h, _ = c.net.bvh.hit(C[i] + f.way * .02, np.tile(f.way, (len(i), 1)), 3); seen[i[h >= 0]] = False; t = shapely.polygons(uv); ok = seen & (shapely.area(t) > 1e-9); inn = np.zeros(len(P), bool); inn[ok] = shapely.contains(G, t[ok]); cut = np.zeros(len(P), bool); cut[ok] = shapely.intersects(G, t[ok]) & ~inn[ok]; r = shapely.difference(t[cut], G); src = np.flatnonzero(cut); X, idx = shapely.get_parts(r, return_index=True); g = (shapely.get_type_id(X) == 3) & (shapely.area(X) > 1e-9); X, idx = X[g], src[idx[g]]; D = shapely.constrained_delaunay_triangles(X); D, j = shapely.get_parts(D, return_index=True); idx = idx[j]; W = shapely.get_coordinates(D).reshape(-1, 4, 2)[:, :3]
            a, b, e = (uv[idx][:, k_] for k_ in range(3)); d = (b - a)[:, 0] * (e - a)[:, 1] - (b - a)[:, 1] * (e - a)[:, 0]; q = W - a[:, None]; v = (q[..., 0] * (e - a)[:, None, 1] - q[..., 1] * (e - a)[:, None, 0]) / d[:, None]; w = ((b - a)[:, None, 0] * q[..., 1] - (b - a)[:, None, 1] * q[..., 0]) / d[:, None]; B = np.stack([1 - v - w, v, w], -1); PP, NN = B @ P[idx], norm(B @ N[idx]); s = (np.cross(PP[:, 1] - PP[:, 0], PP[:, 2] - PP[:, 0]) * NN.mean(1)).sum(1) < 0; PP[s] = PP[s][:, ::-1]; NN[s] = NN[s][:, ::-1]; keep = ~inn & ~cut; P, N = np.r_[P[keep], PP], np.r_[N[keep], NN]
        return P, N
    def finish(c, wheel, wheel_rear=None, cabin=(-.9, 1.2, .74), paints=(), dx=0., bare=None):
        """cabin: from which x to which x and above which height the skin has a dark lining. bare: f(P middle) -> where not (thin pillars, it would come out on the other side). paints: [(f(P middle, N middle) -> which triangles, colour)]"""
        P, N = c.skin(); C, M = P.mean(1), N.mean(1); m = np.full(len(P), 'paint', object)
        for f, col in paints: m[f(C, M)] = col
        L = [loose(P[m == k].reshape(-1, 3), N[m == k].reshape(-1, 3), np.arange((m == k).sum() * 3).reshape(-1, 3), k) for k in sorted(set(m))]; a, b, z = cabin; k = (C[:, 0] > a) & (C[:, 0] < b) & (C[:, 2] > z) & ~(bare(C) if bare else np.zeros(len(C), bool)); L.append(loose((P[k] - N[k] * .03).reshape(-1, 3), -N[k].reshape(-1, 3), np.arange(k.sum() * 3).reshape(-1, 3), 'dark')); L += [mirrored(q) for q in L]
        for f in c.face.values(): L += f.q
        lit = [q for f in c.face.values() for q in f.lit]; q = snap(join(L + c.extra)); q.k['P'] = q.P + [dx, 0, 0]; [x.k.__setitem__('P', x.P + [dx, 0, 0]) for x in lit]; c.hubs = {k: v + [dx, 0, 0] for k, v in c.hubs.items()}; c.hang = {k: dict(h, at=(h['at'][0] + dx, *h['at'][1:]), poly=[(a + dx, b) for a, b in h['poly']]) for k, h in c.hang.items()}; w = put_wheels(wheel, {k: v for k, v in c.hubs.items() if 'Front' in k}) + put_wheels(wheel_rear or wheel, {k: v for k, v in c.hubs.items() if 'Rear' in k}); w.k.pop('still', None); return join([q, w]), join(lit) if lit else None, c
# ---------------------------------------------------------------- the car
NAME, LONG, WIDE, HIGH = 'huracan', 4.459, 1.924, 1.165
ENTRY = dict(plate_at={True: ((2.222, 0, .315), 0), False: ((-2.235, 0, .350), 0)}, room=((-.22, 0, .008), (.88, .90, .74)), far=(2950, 900), last=0, belt=.85, rooms=('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-.42, -.83, .24, 1.29, .83, 1.40)), mirror=dict(at=(.61, .930, .865), w=.21, h=.105, d=.15, reach=.13), info=dict(privacy=.35, day=1, amber=0))
#        under the nose: bottom, front of the blade, its upper edge, lip over the mouths | bonnet … windscreen … roof … rear window … lip | lamps, lower edge of the band, lip of the diffuser, bottom
OVER = dict(
    a=[(2.200, 0, .100), (2.262, 0, .130), (2.250, 0, .168), (2.285, 0, .345), (2.108, 0, .518), (1.84, 0, .655), (1.64, 0, .745), (1.470, 0, .806), (1.04, 0, .972), (.640, 0, 1.110), (.12, 0, 1.160), (-.40, 0, 1.146), (-.82, 0, 1.090), (-1.32, 0, .965), (-1.835, 0, .826), (-1.985, 0, .820), (-1.995, 0, .735), (-1.990, 0, .662), (-2.145, 0, .455), (-2.03, 0, .235)],
    b=[(2.195, .27, .102), (2.255, .25, .132), (2.240, .25, .172), (2.245, .30, .348), (2.090, .25, .518), (1.79, .32, .658), (1.58, .36, .750), (1.390, .40, .806), (.97, .38, .968), (.590, .36, 1.100), (.08, .33, 1.148), (-.41, .33, 1.134), (-.81, .395, 1.050), (-1.32, .410, .940), (-1.845, .430, .826), (-1.984, .458, .838), (-1.990, .458, .790), (-1.955, .425, .625), (-2.135, .42, .440), (-2.02, .42, .235)],
    c=[(2.18, .49, .108), (2.245, .488, .140), (2.187, .510, .180), (2.125, .600, .372), (2.036, .483, .528), (1.72, .595, .655), (1.42, .695, .745), (1.170, .782, .800), (.80, .705, .945), (.470, .630, 1.066), (0, .575, 1.108), (-.42, .560, 1.095), (-.82, .652, .982), (-1.20, .722, .888), (-1.68, .640, .860), (-1.960, .640, .834), (-1.955, .650, .790), (-1.915, .640, .630), (-2.105, .660, .415), (-1.99, .660, .240)],
    k=[(2.08, .67, .108), (2.13, .670, .138), (2.060, .690, .182), (2.040, .730, .385), (1.900, .685, .505), (1.62, .765, .672), (1.32, .810, .755), (1.060, .812, .798), (.780, .842, .738), (.420, .800, .756), (.020, .755, .786), (-.42, .706, .826), (-.80, .628, .908), (-1.10, .692, .876), (-1.62, .770, .852), (-1.925, .752, .824), (-1.913, .772, .782), (-1.880, .770, .642), (-2.060, .790, .400), (-1.95, .785, .245)],
    d=[(1.96, .80, .105), (2.010, .808, .134), (1.920, .815, .215), (1.880, .845, .410), (1.725, .815, .625), (1.50, .860, .700), (1.23, .892, .742), (.950, .882, .732), (.700, .870, .700), (.380, .858, .700), (0, .850, .712), (-.42, .858, .735), (-.80, .835, .790), (-1.14, .782, .852), (-1.55, .880, .826), (-1.868, .840, .806), (-1.868, .868, .768), (-1.832, .905, .655), (-1.990, .892, .385), (-1.90, .875, .250)])
SIDE = dict(
    e=[(1.52, .905, .575), (1.23, .935, .630), (.945, .910, .610), (.700, .893, .585), (.380, .882, .580), (0, .878, .585), (-.42, .888, .600), (-.80, .915, .640), (-1.17, .938, .690), (-1.56, .940, .690)],
    f=[(1.55, .920, .380), (1.23, .935, .400), (.925, .893, .400), (.690, .872, .390), (.380, .862, .385), (0, .862, .390), (-.42, .880, .415), (-.80, .925, .440), (-1.17, .952, .470), (-1.58, .955, .470)],
    g=[(1.58, .925, .170), (1.23, .935, .180), (.890, .915, .185), (.690, .902, .200), (.380, .898, .218), (0, .900, .250), (-.42, .915, .345), (-.80, .940, .290), (-1.17, .950, .260), (-1.62, .945, .280)],
    h=[(1.60, .920, .115), (1.23, .920, .115), (.880, .912, .115), (.690, .905, .118), (.380, .900, .120), (0, .900, .124), (-.42, .908, .130), (-.80, .920, .136), (-1.17, .925, .140), (-1.64, .910, .200)])
EDGES = [('|3', 'a', 'd', 3), ('|2', 'a', 'd', 3), ('|1', 'a', 'd', 3), ('|15', 'a', 'd', 3), ('|16', 'a', 'd', 2), ('|17', 'a', 'd', 3), ('|18', 'a', 'd', 3), ('c', 4, 7, 1), ('c', 7, 13, 2), ('k', 7, 13, 3), ('d', 4, 7, 1), ('d', 11, 13, 3), ('g', 1, 8, 2), ('b', 4, 7, 1)]
def body(steps=3): return Net(OVER, SIDE, EDGES, steps)
def build(e=None):
    c = Cage(body(), hubs=((1.250, .800, .336), (-1.370, .800, .336)), r=.336); c.arch(True, .375); c.arch(False, .382); half = lambda g: shapely.intersection(g, shapely.box(0, -9, 99, 99))
    # ---- seen from the side: windows, door, the intakes before the rear wheel, black sills
    with c.on('side') as s:
        S = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p))
        c.gap('', [('*', -.262, 1.066), ('*', -.322, .815)], .006); post = shapely.union_all([L(('*', -.225, 1.09), ('*', -.300, .80)).buffer(.024), L(('*', .795, .72), ('*', .735, .95)).buffer(.010)]); w = S(('*', 1.060, .806), ('*', .782, .733), (.268, .768), (-.309, .823), (-.420, .832), ('*', -.545, .880), ('*', -.622, .945), ('*', -.560, 1.008), (-.440, 1.038), (-.217, 1.064), (.104, 1.068), (.334, 1.048), (.559, .990), (.80, .905))
        s.plate(shapely.intersection(post, w), .0045, 'gloss'); s.plate(shapely.intersection(post, w), .02, 'dark'); c.window(w, .016)
        hole = S(('*', -.622, .943), ('*', -.560, 1.008), ('*', -.590, 1.018), (-.86, .965), ('*', -1.120, .902), ('*', -1.090, .884), (-.83, .915))
        with s.deep(): c.grille(hole, [(unary_union([L(('*', x, .86), ('*', x + .10, 1.06)).buffer(.007) for x in np.arange(-1.20, -.60, .055)]), 'gloss', .018)], deep=.07, edge='gloss', lip=.003, thick=.03)
        door = [(.812, .56), (.824, .327), ('*', .800, .190), (.263, .225), ('*', -.300, .272), (-.409, .439), (-.497, .615), (-.532, .730), ('*', -.440, .826)]; c.gap('', [('*', .782, .735)] + door)
        c.doors(_1=dict(at=(.80, .87, .5), line=[(1.055, .800), (.782, .735)] + [p[-2:] for p in door] + [(-.310, .823), (-.245, 1.064), (.104, 1.068), (.334, 1.048), (.559, .990), (.80, .905)]))
        with s.deep(): c.opening(S(('*', -.475, .368), ('*', -.716, .214), ('*', -.352, .258)), .10, 'dark', .004)
        c.handle(-.36, .655, .20, .028, tilt=5)
        c.reflector(S(('*', 1.675, .461), ('*', 1.525, .478), ('*', 1.535, .456), ('*', 1.655, .447)), M='white'); c.reflector(S(('*', -1.681, .474), ('*', -1.831, .530), ('*', -1.790, .502), ('*', -1.690, .454)))
        c.clad(S(('*', .90, .140), ('*', -1.02, .148), ('*', -1.02, .05), ('*', .90, .05)), .004, .004, M='gloss'); c.clad(S(('*', -1.70, .372), ('*', -1.868, .440), ('*', -1.92, .463), ('*', -2.10, .463), ('*', -2.10, .05), ('*', -1.60, .05)), .003, .003, M='clad')
    # ---- from the front: lamps, the wide mouths with the painted blade below them, a black lip
    with c.on('front') as s:
        F = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); eye = lambda y, z, r: Point(y, z).buffer(r, 12)
        head = F(('*', .482, .528), ('*', .550, .481), (.611, .484), ('*', .690, .496), (.760, .566), ('*', .812, .636), (.687, .597), (.575, .558))
        c.lamp(head, [(L(('*', .505, .521), ('*', .568, .500), ('*', .640, .553)).buffer(.0032, cap_style='flat'), 'left', 'white', .010), (L(('*', .622, .503), ('*', .686, .508), ('*', .790, .614)).buffer(.0032, cap_style='flat'), 'left', 'white', .010), (eye(.595, .520, .012), 'low', 'bulb', .030), (eye(.700, .553, .013), 'low', 'bulb', .030)], deep=.05, ground='gloss', parts=[(shapely.difference(head, head.buffer(-.006)), 'gun', .004), (eye(.595, .520, .018), 'silver', .034), (eye(.700, .553, .019), 'silver', .034)])
        mouth = half(F(('*', 0, .334), ('*', .27, .325), ('*', .351, .330), (.529, .361), ('*', .702, .382), ('*', .820, .236), ('*', .782, .180), ('*', .511, .179), ('*', .262, .264), ('*', .252, .240), ('*', .350, .168), ('*', .440, .128), ('*', 0, .136))); pod = F(('*', .30, .40), ('*', .90, .40), ('*', .90, .1), ('*', .505, .1), ('*', .505, .19), ('*', .30, .27)); mid = half(F(('*', 0, .4), ('*', .27, .4), ('*', .27, .1), ('*', 0, .1)))
        with s.deep(): c.grille(mouth, [(shapely.intersection(honeycomb(pod, .070, .034, .005), pod), 'gloss', .040), (shapely.intersection(bars(mid, .034, .006), mid), 'gloss', .035), (half(L(('*', .262, .40), ('*', .285, .10)).buffer(.012)), 'gloss', .028), (L(('*', .36, .285), ('*', .79, .292)).buffer(.006), 'gloss', .030)], deep=.11, edge='gloss', lip=.004, thick=.02)
        c.clad(half(F(('*', 0, .139), ('*', .443, .131), ('*', .470, .1145), ('*', .62, .1115), ('*', .95, .116), ('*', .95, .05), ('*', 0, .05))), .012, .004, M='gloss')
    # ---- from above: windscreen, the gap of the bonnet, the pane over the engine
    with c.on('roof') as s:
        R = lambda *p: s.area('', [(*p_[:-2], p_[-1], p_[-2]) for p_ in p]); L = lambda *p: s.path('', [(*p_[:-2], p_[-1], p_[-2]) for p_ in p])
        c.gap('', [(p[0], p[2], p[1]) if len(p) == 3 else (p[1], p[0]) for p in [(0, 2.107), ('*', .070, 2.110), ('*', .125, 2.136), (.296, 2.101), ('*', .467, 2.046), (.585, 1.72), (.700, 1.40), (.782, 1.182)]])
        g = half(R(('*', 0, 1.478), (.30, 1.460), (.55, 1.365), ('*', .784, 1.180), (.700, .815), ('*', .634, .492), (.45, .577), (.25, .622), ('*', 0, .632))); c.window(g, .022)
        g = half(R(('*', 0, -.800), (.300, -.812), ('*', .436, -.935), (.424, -1.30), ('*', .434, -1.838), (.2, -1.832), ('*', 0, -1.830))); pane = s.sym(half(R(('*', 0, -.830), ('*', .27, -.840), (.26, -1.30), ('*', .37, -1.72), ('*', 0, -1.72)))); g = c.take(g); rest = shapely.difference(g, pane); s.wall(g, 0, .022, 'gloss', lip=.002); s.plate(shapely.intersection(pane, g.buffer(-.002)), .005, 'glass', .05); s.plate(rest.buffer(-.0019), .012, 'gloss', .05); s.wall(shapely.intersection(rest, g.buffer(-.003)).buffer(-.001), .012, .022, 'dark')
        for x in np.linspace(-.99, -1.60, 8): b = shapely.intersection(L(('*', .262, x - .085), ('*', .436, x)).buffer(.022, cap_style='flat'), rest.buffer(-.012)); s.wall(b, .001, .014, 'satin', lip=.003, out=True); s.plate(b.buffer(-.0028), .001, 'gloss', .05)
        c.gap('', [('*', -1.842, .440), ('*', -1.990, .458)])
    # ---- from behind: lamps with a lying Y, the band of mesh between them, a black foot with four pipes
    with c.on('rear') as s:
        B = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); c.gap('', [('*', .457, .860), ('*', .455, .797)])
        tail = B(('*', .912, .666), ('*', .852, .782), (.65, .795), ('*', .455, .797), ('*', .437, .757), ('*', .715, .722), ('*', .745, .650)); Y = L(('*', .866, .674), ('*', .806, .748), ('*', .560, .766)).buffer(.0085, cap_style='flat')
        c.lamp(tail, [(Y, 'tail', 'red', .006), (L(('*', .780, .690), ('*', .755, .722), ('*', .60, .745)).buffer(.0075, cap_style='flat'), 'brake', 'red', .012), (L(('*', .830, .672), ('*', .800, .700)).buffer(.007, cap_style='flat'), 'left', 'red', .012), (L(('*', .47, .772), ('*', .55, .767)).buffer(.006, cap_style='flat'), 'reverse', 'white', .012)], deep=.035, ground='gloss')
        band = half(B(('*', 0, .737), ('*', .437, .757), ('*', .715, .722), ('*', .745, .650), ('*', .440, .630), ('*', .300, .664), ('*', 0, .668)))
        with s.deep(): c.grille(band, honeycomb(band, .060, .030, .0045), deep=.06, bar='gloss', edge='gloss', at=.014, lip=.003)
        slot = half(shapely.box(0, .797, .22, .806)); c.lamp(slot, [(slot.buffer(-.001), 'brake', 'red', .003)], deep=.01, ground='gloss')
        for y0 in (.632, .772): u = (y0, .338); o, i = (shapely.affinity.scale(Point(u).buffer(1, 24), a, b) for a, b in ((.060, .049), (.054, .043))); c.take(o); r = shapely.difference(o, i); s.wall(r, -.022, .03, 'chrome', lip=.003, out=True); s.plate(r.buffer(-.0028), -.022, 'chrome', .015); s.wall(i, -.022, .09, 'steel'); s.plate(i, .09, 'dark', .03)
        s.straight = True; c.opening(B(('*', .500, .392), ('*', .86, .378), ('*', .895, .345), ('*', .80, .262), ('*', .545, .262)), .05, 'clad', .008, 'clad', 'dark'); c.opening(half(B(('*', 0, .420), ('*', .20, .420), ('*', .24, .300), ('*', 0, .300))), .03, 'clad', .008, 'clad', 'clad'); s.straight = False
        c.raised(half(unary_union([L(('*', y, .30), ('*', y + .01, .20)).buffer(.008) for y in (.13, .33)])), 'gloss', .03, .01, .002)
        c.clad(half(B(('*', 0, .503), (.42, .496), ('*', .77, .484), ('*', .895, .450), ('*', .895, .05), ('*', 0, .05))), .003, .004, M='clad')
    c.floor(end=-1.73); c.extra.append(loose([(-1.73, -.62, .125), (-1.73, .62, .125), (-2.02, .84, .250), (-2.02, -.84, .250)], np.tile([-.3, 0, -1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'dark')); under(c); r1 = .264 - .010; k = dict(R=.336, rim=20, face=spokes('y', 5, r1, hub=.072, w=.028, open=.27, fork=.35, end=.022, fillet=.005), M='silver', side='gun', caliper='red', disc=.185); return c.finish(paints=[(lambda C, N: (C[:, 2] < .20) & (N[:, 2] < -.45) | (C[:, 2] < .108), 'dark')], wheel=wheel(w=.245, **k), wheel_rear=wheel(w=.295, **k), dx=-.07)
def under(c):
    """What lies behind the seats and under the pane: a dark lid over the engine with two ribbed heads."""
    P = [(-.76, -.50, .98), (-.76, .50, .98), (-1.80, .42, .755), (-1.80, -.42, .755)]; L = [loose(P, np.tile([.2, 0, 1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'cloth'), loose([(-.76, -.62, .45), (-.76, .62, .45), (-.76, .5, .98), (-.76, -.5, .98)], np.tile([1., 0, 0], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'cloth')]; z = lambda x: .98 + (x + .76) * .2163
    for sd in (-1, 1):
        for k in range(7): x = -1.10 - k * .065; y0, y1 = sorted((sd * .06, sd * .21)); V = [(x + dx, y, z(x) + dz) for y in (y0, y1) for dx, dz in ((.024, .004), (.018, .028), (-.018, .028), (-.024, .004))]; L.append(loose(V, np.tile([[1., 0, .3], [.3, 0, 1], [-.3, 0, 1], [-1., 0, .3]], (2, 1)), [t for i in range(3) for t in ((i, i + 1, i + 5), (i, i + 5, i + 4))], 'gun'))
    L.append(loose([(-.74, -.45, .62), (-.74, .45, .62), (-1.92, .45, .62), (-1.92, -.45, .62)], np.tile([0, 0, 1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'dark'))  # so high that nobody is given a seat behind the driver
    c.extra += L; c.inside(x=(-.74, .95), y=.72, z=(.30, .70))
