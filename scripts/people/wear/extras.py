"""What people wear besides coats: hats, scarves, gloves, glasses, bags. Drawn as nets that lie on the dressed body, painted like the coats."""
import numpy as np, scipy.ndimage as nd
from kit import *; from cloths import *; from finish import Mesh, layout, patch2, pictures, flatnormal; from sheets import lengths, netuv, bones, from_body; from look import visible

# ------------------------------------------------------------------ what lies outside, seen from an axis or from the front
def shadow(ab, depth, F, lo, hi, res, near_=True):
    """Triangles laid flat (places ab) with a depth: a picture of the nearest (or farthest) depth, nan where nothing is. Rows go up with b."""
    W, H = [int(np.ceil((h - l) / r)) for l, h, r in zip(lo, hi, res)]; big = 10.0; d = big - depth if near_ else big + depth; S = f32(np.stack([(ab[:, 0] - lo[0]) / res[0], (ab[:, 1] - lo[1]) / res[1], d], 1)); Z = np.zeros(W * H, F32); f = i32(F); lib().raster(len(f), ptr(f), ptr(S), None, None, None, W, H, ptr(Z), None, None, 0); Z = Z.reshape(H, W); return np.where(Z > 0, big - Z if near_ else Z - big, np.nan)
def fill(A, wrap=False):
    ok = np.isfinite(A)
    if ok.all() or not ok.any(): return A
    B = np.concatenate([A, A, A], 1) if wrap else A; k = np.isfinite(B); i = nd.distance_transform_edt(~k, return_distances=False, return_indices=True); B = B[tuple(i)]; n = A.shape[1]; return B[:, n:2 * n] if wrap else B
def tap(A, a, b, wrap=False):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); r = nd.map_coordinates(A, [np.clip(b, 0, A.shape[0] - 1).ravel(), (a % A.shape[1] if wrap else np.clip(a, 0, A.shape[1] - 1)).ravel()], order=1, mode='grid-wrap' if wrap else 'nearest').reshape(a.shape); return r if r.ndim else float(r)
class Round:
    """Radius seen from an upright axis at (0, y): rows = height, columns = angle (0 = his front, 90 = his left side)."""
    def __init__(s, P, F, y, z0, z1, n=360, dz=.002, far=True, reach=9):
        q = P - [0, y, 0]; r = np.hypot(q[:, 0], q[:, 1]); a = np.degrees(np.arctan2(q[:, 0], -q[:, 1])); A = a[F]; over = np.ptp(A, 1) > 180; A = np.where(over[:, None] & (A < 0), A + 360, A); f = np.arange(F.size).reshape(-1, 3); R, Z = r[F].ravel(), q[F][:, :, 2].ravel(); ok = (R.reshape(-1, 3) < reach).all(1); T = [shadow(np.stack([A.ravel() + k, Z], 1), R, f[ok], (-180, z0), (180, z1), (360 / n, dz), not far) for k in (0, -360)]; s.R = (np.fmax if far else np.fmin)(*T); s.y, s.z0, s.dz, s.n = y, z0, dz, n
    def at(s, a, z): return tap(s.R, (np.asarray(a) + 180) * s.n / 360 - .5, (np.asarray(z) - s.z0) / s.dz - .5, True)
    def fill(s): s.R = fill(s.R, True); return s
    def soft(s, da, dz): s.R = nd.gaussian_filter(s.R, (dz / s.dz, da * s.n / 360), mode=('nearest', 'wrap')); return s
class Ball:
    """Radius seen from a point: rows = height above the horizon in degrees, columns = angle."""
    def __init__(s, P, F, c, n=360, far=True):
        q = P - c; r = np.linalg.norm(q, axis=1); a = np.degrees(np.arctan2(q[:, 0], -q[:, 1])); e = np.degrees(np.arcsin(np.clip(q[:, 2] / np.maximum(r, 1e-9), -1, 1))); A = a[F]; over = np.ptp(A, 1) > 180; A = np.where(over[:, None] & (A < 0), A + 360, A); f = np.arange(F.size).reshape(-1, 3); T = [shadow(np.stack([A.ravel() + k, e[F].ravel()], 1), r[F].ravel(), f, (-180, -90), (180, 90), (360 / n, 1), not far) for k in (0, -360)]; s.R = fill((np.fmax if far else np.fmin)(*T), True); s.n, s.c = n, np.asarray(c, float)
    def soft(s, da, de): s.R = nd.gaussian_filter(s.R, (de, da * s.n / 360), mode=('nearest', 'wrap')); return s
    def close(s, da, de): k = (int(de) * 2 + 1, int(da * s.n / 360) * 2 + 1); s.R = nd.minimum_filter(nd.maximum_filter(s.R, k, mode=('nearest', 'wrap')), k, mode=('nearest', 'wrap')); return s
    def at(s, a, e): return tap(s.R, (np.asarray(a) + 180) * s.n / 360 - .5, np.asarray(e) + 89.5, True)
    def place(s, a, e, r): a, e = np.radians(a), np.radians(e); return s.c + np.stack([np.sin(a) * np.cos(e) * r, -np.cos(a) * np.cos(e) * r, np.sin(e) * r], -1)
class Front:
    """Depth y of what is nearest in front of him (back=True: behind him)."""
    def __init__(s, P, F, lo, hi, res=.002, back=False): s.lo, s.res, s.back = lo, res, back; s.D = shadow(P[:, [0, 2]], P[:, 1], F, lo, hi, (res, res), not back)
    def at(s, x, z, A=None): return tap(s.D if A is None else A, (np.asarray(x) - s.lo[0]) / s.res - .5, (np.asarray(z) - s.lo[1]) / s.res - .5)

# ------------------------------------------------------------------ nets
class Things:
    """Nets that share one picture. net(): P[i up, j to the right as seen from outside], U the same in flat metres, W weights (one row for all, or per point)."""
    def __init__(s, T=1024): s.T, s.L, s.C = T, [], None
    def net(s, name, P, W, U=None, scale=1.0, ring_=False, share=None, both=0):
        """ring_: the last column is the first again (smooth across). share: takes the picture of another net (its flat places must fit). both: thickness, the back is drawn, too."""
        P = np.asarray(P, float); s.L.append(dict(name=name, P=P, U=netuv(P) if U is None else np.asarray(U, float), W=W, scale=scale, share=share, both=both)); return s
    def sheet(s, name, X, F, U, W, lines=None, scale=1.0, both=0): s.L.append(dict(name=name, P=None, tri=(np.asarray(X, float), np.asarray(F)), U=np.asarray(U, float), lines=lines or {}, W=W, scale=scale, share=None, both=both)); return s       # any net of triangles with its flat places
    @staticmethod
    def solid(q):
        """Places and triangles of an entry."""
        if 'tri' in q: return q['tri']
        P = q['P'].reshape(-1, 3); return P, quads(np.arange(len(P)).reshape(q['P'].shape[:2]))
    def chart(s, name, w, h, scale=1.0): s.L.append(dict(name=name, P=None, U=patch2(w, h), scale=scale, share=None)); return s
    def paint(s):
        from sheets import Sheets
        ch = []
        for q in s.L:
            if callable(q) or q['share']: continue
            if 'tri' in q: ch.append((q['name'], q['U'], q['tri'][1], q['scale'], q['lines'])); continue
            if q['P'] is None: ch.append((q['name'], *q['U'], q['scale'], {})); continue
            n, m = q['P'].shape[:2]; a = np.arange(n * m).reshape(n, m); f = quads(a); U = q['U'].reshape(-1, 2); ch.append((q['name'], U, f, q['scale'], dict(low=U[a[0]], right=U[a[:, -1]], high=U[a[-1, ::-1]], left=U[a[::-1, 0]])))
        s.C, s.dens = layout(ch, s.T); return s.C
    def add(s, f): s.L.append(f); return s
    def shade(s, others, sides=120):
        """How much sky every point sees past itself and others [(P, F)]; goes into the pictures."""
        g = [q for q in s.L if isinstance(q, dict) and (q['P'] is not None or 'tri' in q) and not q['share']]; X, F = zip(*[s.solid(q) for q in g]); X, F = list(X), list(F); N = [normals(x, f, weld(x)) for x, f in zip(X, F)]; k = np.cumsum([0] + [len(x) for x in X]); PP = np.concatenate(X + [p for p, _ in others]); FF = []; o = k[-1]
        for i, f in enumerate(F): FF.append(f + k[i])
        for p, f in others: FF.append(f + o); o += len(p)
        a = shadeof(PP, np.concatenate(FF), np.concatenate(X), np.concatenate(N), sides=sides)
        from finish import raster2, spread
        for i, q in enumerate(g):
            c = s.C[q['name']]; I, B = raster2(c.px(q['U'].reshape(-1, 2)), F[i], c.w, c.h); ok = I >= 0; t = F[i][I[ok]]; A = np.ones((c.h, c.w), F32); A[ok] = (B[ok] * a[k[i]:k[i + 1]][t]).sum(1); c.open = spread(A, ok)
            for nm, V in (('X3', X[i]), ('N3', N[i])): A = np.zeros((c.h, c.w, 3), F32); A[ok] = np.einsum('nk,nki->ni', B[ok].astype(F32), V[t].astype(F32)); setattr(c, nm, spread(A, ok))
        return s
    def mesh(s):
        m = Mesh()
        for q in s.L:
            if callable(q): q(m, s.C); continue
            if q['P'] is None and 'tri' not in q: continue
            P, F = s.solid(q); ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); F = F[ar > 1e-10]; N = normals(P, F, weld(P)); W = np.asarray(q['W']); W = np.tile(W, (len(P), 1)) if W.ndim == 1 else W.reshape(len(P), -1); uv = s.C[q['share'] or q['name']].uv(q['U'].reshape(-1, 2)); m.add(P, N, F, W, uv)
            if q['both']: m.add(P - N * q['both'], -N, F[:, ::-1], W, uv)
        return m.done()
    def done(s, mat, cut=0, **o):
        from garments import Garment
        return Garment(s.mesh(), pictures({k: c for k, c in s.C.items()}, s.T), mat, cut, **o)
def quads(a): q = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 4); return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def weld(P): _, i = np.unique(np.round(P / 2e-5).astype(np.int64), axis=0, return_inverse=True); i = i.ravel(); first = np.full(i.max() + 1, -1); first[i[::-1]] = np.arange(len(P))[::-1]; return first[i]
def turn_in(P, d=.004, k=2):
    """Rows in front of the first one that roll the edge of a net inwards (towards the axis of the net)."""
    c = P.mean((0, 1)); r = P[0] - c; r[:, 2] = 0; r = unit(r); up = unit(P[1] - P[0]); return np.concatenate([(P[0] - r * d * 2 + up * d * 1.5)[None], (P[0] - r * d * 1.6 - up * 0)[None], (P[0] - r * d * .6 - up * d * .5)[None], P])

# ------------------------------------------------------------------ hats
def scalp(L, skip_cards=True):
    """The head of the person as it stands, without the cards of hair, and the middle of the skull."""
    p = L.p; op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); hd = p.BI[np.arange(len(p.P)), p.BW.argmax(1)] == p.at['Head']; F = p.F[~op & hd[p.F].all(1)]; e = (L.A[p.at['Head']][:, :3] @ (p.J[p.at['LEye']] + p.J[p.at['REye']]) / 2 + L.A[p.at['Head']][:, 3]); return L.X, F, e
def under_hat(L, B, rim, grow=.006, low=4):
    """Triangles of hair and skin that disappear under a hat: inside of it and above its rim."""
    p = L.p; q = L.X - B.c; r = np.linalg.norm(q, axis=1); a = np.degrees(np.arctan2(q[:, 0], -q[:, 1])); e = np.degrees(np.arcsin(np.clip(q[:, 2] / np.maximum(r, 1e-9), -1, 1))); hd = p.BI[np.arange(len(p.P)), p.BW.argmax(1)] == p.at['Head']; op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); v = e > rim(a) + low; return op & (v & hd)[p.F].any(1), ~op & (v & hd & (e > rim(a) + low + 6))[p.F].all(1)
def beanie(L, color='#2a2c31', light=None, brow=.040, slope=.30, cuff=.062, tall=.030, back=.012, thick=.0045, stitch=.0062, rib=2, slouch=0, gather=1.0, T=1024, seed=0, mat='hat', stripe=None, fat=1.0, pom=None):
    """Knitted cap: brow = its rim over the eyes, slope = how much the rim sinks per metre backwards, cuff = turned-up edge (0: none), tall = how far the crown stands over the skull, slouch = how far it falls back."""
    X, F, e = scalp(L); c = np.array([0, e[1] + .085, e[2] + .035]); B = Ball(X, F, c).close(14, 12); B.R = np.minimum(B.R, .126); B.soft(9, 7); n = 40      # (tied hair hangs out from under it)
    def zrim(y): return e[2] + brow - slope * (y - (e[1] - .02))
    a = np.linspace(-180, 180, n + 1); el = np.zeros(n + 1)
    for _ in range(6): q = B.place(a, el, B.at(a, el)); el = np.degrees(np.arctan2(zrim(q[:, 1]) - c[2], np.hypot(q[:, 0], q[:, 1] - c[1])))
    el = nd.gaussian_filter1d(el[:-1], 1.5, mode='wrap'); el = np.r_[el, el[0]]; rim = lambda x: np.interp((x + 180) % 360 - 180, a, el); s = np.r_[0, np.cumsum([.030] * 2 + [.05] * 3 + [.09] * 8)]; s = np.r_[np.linspace(0, .40, 7), np.linspace(.40, 1, 9)[1:]]; E = el + (90 - el) * s[:, None]; A = np.broadcast_to(a, E.shape); R = B.at(A, E) + .004 + thick * fat; up = smooth(.12, .85, s)[:, None]; P = B.place(A, E, R); P[..., 2] += up * tall * (1 - .15 * np.cos(np.radians(A)) * (1 - s[:, None])); P[..., 1] += up * back; w = np.sin(np.radians(A) * 8 + 1.0) * smooth(.62, .9, s)[:, None] * .0022 * gather; P += (P - c) / np.linalg.norm(P - c, axis=2, keepdims=True) * w[..., None]
    if slouch: k = smooth(.45, 1, s)[:, None]; P[..., 1] += k * slouch * .9; P[..., 2] -= smooth(.7, 1, s)[:, None] * slouch * .35; P[..., :2] = c[:2] + (P[..., :2] - c[:2]) * (1 + .10 * np.sin(np.pi * np.clip((s - .3) / .6, 0, 1)))[:, None, None]
    W = bones(L.p, Head=1); t = Things(T)
    if cuff:
        g = np.r_[0, np.linspace(.18, 1, 5), 1.03]; h = lengths(P, 0); m = h[:, :-1].mean(1); lay = lambda z: np.stack([[np.interp(z, m, P[:, j, k]) for k in range(3)] for j in range(n + 1)]); out = lambda x: unit(x - c - [0, 0, .02]); rows = []
        for i, q in enumerate(g): x = lay(min(q, 1) * cuff); o = [.0, .0052, .0062, .0066, .0066, .0056, .0005][i] * fat; rows.append(x + out(x) * o)
        rows = [lay(0) - out(lay(0)) * .004 + [0, 0, .006]] + rows; C = np.stack(rows); C[1] = lay(0) - [0, 0, .003]; C[:, -1] = C[:, 0]; u = np.linspace(0, 1, n + 1) * lengths(P[:1], 1)[0, -1]; t.net('cuff', C, W, netuv(C, u), scale=1.15)
        P = P[max(0, int(np.searchsorted(m, cuff * .8)) - 1):]
    else: P = turn_in(P, .003)
    P[:, -1] = P[:, 0]; u = np.linspace(0, 1, n + 1) * lengths(P[:3], 1)[-1, -1]; t.net('crown', P, W, netuv(P, u)); pom and t.net('pom', ball_net(P[-1, 0] + [0, .002, pom[2] * .72], pom[2], seed=seed), W, scale=.9); C = t.paint()
    for i, (nm, q) in enumerate(C.items()): pile(q, pom[0], pom[1], .0085, seed, 2.2) if nm == 'pom' else knit(q, color, light, stitch, rib, seed + i, 1.0, .12)
    if stripe: q = C['crown']; [q.color.__setitem__(slice(None), mix(q.color, q.color * hexa(col) / np.maximum(hexa(color), .02), smooth(.0015, 0, np.abs(q.V - z0) - w0 / 2))) for z0, w0, col in stripe]
    t.shade([(X, F)]); [finish_shade(q, .15) for q in C.values()]; cards, skin_ = under_hat(L, B, rim); return t.done(mat, hide=cards | skin_, rim=rim, ball=B, top=P[-1, 0])

def ball_net(mid, r, n=16, m=10, bumps=.07, seed=0):
    """A lumpy ball of yarn."""
    a = np.linspace(-np.pi, np.pi, n + 1); e = np.linspace(-np.pi / 2, np.pi / 2, m); k = np.random.default_rng([seed, 5]).normal(0, bumps, (m, n + 1)); k[:, -1] = k[:, 0]; k[0] = k[-1] = 0; R = r * (1 + k); return np.asarray(mid, float) + np.stack([np.sin(a) * np.cos(e)[:, None] * R, -np.cos(a) * np.cos(e)[:, None] * R, np.sin(e)[:, None] * R], -1)
# ------------------------------------------------------------------ scarves
def ridges(x, sharp=.75): return np.abs(np.sin(np.pi * x)) ** sharp                # round backs, sharp valleys: how soft cloth lies in folds
def wobble(n, seed, k=3, wrap=True):
    """A slow random line of n values about -1 .. 1; wrap: its end meets its beginning."""
    r = np.random.default_rng([seed, 21]); a = np.linspace(0, 2 * np.pi, n); return sum(r.normal() / (j + 1) ** .6 * np.sin((j + (1 if wrap else .5)) * a + r.uniform(0, 6.28)) for j in range(k)) / 1.6
class Neck:
    """What a scarf needs to know: the body and the coat round the neck and on the chest."""
    def __init__(s, L, coat=('coat',)):
        p = L.p; X, F, e = scalp(L); op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); F = p.F[~op]; j = L.A[p.at['Neck']]; n = j[:, :3] @ p.J[p.at['Neck']] + j[:, 3]; h = L.A[p.at['Head']]; h = h[:, :3] @ p.J[p.at['Head']] + h[:, 3]; s.L, s.n, s.y, s.z = L, n, float(n[1] * .6 + h[1] * .4), float(n[2]); s.X, s.F = X, F
        box = (X[F][:, :, 2].min(1) > s.z - .5) & (np.abs(X[F][:, :, 0]).max(1) < .3); s.body = Round(X, F[box], s.y, s.z - .30, s.z + .25, reach=.25); c = [q for q in L.parts if q[0] in coat]; s.has = bool(c)
        if c: k = 0; P, T = [], []; [(P.append(q[1]), T.append(q[3] + sum(len(x) for x in P[:-1]))) for q in c]; s.cX, s.cF = np.concatenate(P), np.concatenate(T); b = np.abs(s.cX[s.cF][:, :, 0]).max(1) < .3; s.cin, s.cout = (Round(s.cX, s.cF[b], s.y, s.z - .30, s.z + .25, far=f, reach=.30) for f in (False, True)); lo, hi = (-.32, .6), (.32, s.z + .25); s.fc = Front(s.cX, s.cF, lo, hi)
        lo, hi = (-.32, .6), (.32, s.z + .25); hd = X[F][:, :, 2].max(1) < s.z + .03; s.fb = Front(X, F[hd], lo, hi)
def loop(k, W=None, rise=(.014, .058, .078), low=(-.075, -.035, -.012), th=.034, folds=3.2, amp=.005, inside=True, n=56, m=15, seed=0, out=0, power=.8, slack=.004):
    """One turn round the neck. rise, low: height of its upper and lower edge over the neck joint in front, at the sides, at the nape."""
    a = np.linspace(-180, 180, n + 1); t = np.linspace(0, 1, m); c = np.cos(np.radians(a)); h3 = lambda v: np.where(c > 0, v[1] + (v[0] - v[1]) * np.abs(c) ** 1.5, v[1] + (v[2] - v[1]) * np.abs(c) ** 1.3); zt, zb = k.z + h3(rise) + .004 * wobble(n + 1, seed), k.z + h3(low) + .005 * wobble(n + 1, seed + 1); zs = np.linspace(k.z - .30, k.z + .25, 276)
    base = nd.gaussian_filter1d(np.array([np.nanmedian(k.body.at(x, np.linspace(k.z - .005, k.z + .03, 8))) for x in a[:-1]]), 3, mode='wrap'); base = np.r_[base, base[0]]; jaw = np.array([next((z for z in np.linspace(k.z + .02, k.z + .14, 60) if k.body.at(x, z) > b + .022), 9) for x, b in zip(a, base)]); zt = np.minimum(zt, nd.gaussian_filter1d(nd.minimum_filter1d(jaw, 7, mode='wrap'), 2, mode='wrap') - .004); zt[-1] = zt[0]
    th_ = th * (1 + .18 * wobble(n + 1, seed + 2)); g = np.radians(np.interp(t, [0, 1], [125, -115])); sg = lambda v: np.sign(v) * np.abs(v) ** power; r = base + slack + out + th_ / 2 + sg(np.cos(g))[:, None] * th_ / 2; z = (zt + zb) / 2 + sg(np.sin(g))[:, None] * (zt - zb) / 2
    if inside:                                                                     # the neck is slimmer higher up: the roll leans against it
        loc = k.body.at(np.broadcast_to(a, z.shape), np.clip(z, k.z - .01, k.z + .10)); loc = np.where(np.isfinite(loc), loc, base); loc = np.concatenate([loc[:, -4:-1], loc, loc[:, 1:4]], 1); loc = nd.gaussian_filter(loc, (.8, 2))[:, 3:-3]; w = smooth(k.z + .005, k.z + .05, z); r = r + (np.minimum(base, loc + .004) - base) * w
    ps = folds * t[:, None] + .35 * wobble(n + 1, seed + 3, 4) + .25 * np.sin(np.radians(a) + seed); d = amp * (ridges(ps) * 2 - 1.1) * np.sin(np.pi * np.clip(t * 1.05 + .05, 0, 1))[:, None] ** .5; r = r + d * np.cos(g)[:, None] ** 2 + d * .3; z = z + d * np.sin(g)[:, None] * .7
    A = np.broadcast_to(a, r.shape); lim = k.body.at(A, z); r = np.maximum(r, np.nan_to_num(lim, nan=0) * (np.abs(z - k.z) < .1) + .0025)
    if inside and k.has:                                                          # between neck and collar; over the collar it swells only a little
        Z = np.linspace(k.z - .14, k.z + .12, 131); C = np.array([k.cin.at(np.full(131, x), Z) for x in a]); C[np.abs(a) < 25] = np.nan; top = [np.nonzero(np.isfinite(c))[0] for c in C]
        for c, q in zip(C, top):
            if len(q): c[q[-1]:] = c[max(0, q[-1] - 3):q[-1] + 1].min() + .0065 + .22 * np.maximum(0, Z[q[-1]:] - Z[q[-1]] - .004)
        C = nd.minimum_filter(np.where(np.isfinite(C), C - .0065, 9), (3, 5), mode=('wrap', 'nearest')); lim = np.stack([np.interp(z[:, j], Z, C[j]) for j in range(n + 1)], 1); r = np.minimum(r, np.maximum(lim, base + .003))
    j0 = int(np.argmin(np.abs(np.degrees(g) - 84)))                                  # its inner side stays inside of the outer one
    for j in range(j0 - 1, -1, -1): r[j] = np.minimum(r[j], r[j + 1] - .0045); z[j] = np.minimum(z[j], z[j0] - .002 * (j0 - j))
    r[:, -1] = r[:, 0]; z[:, -1] = z[:, 0]; q = np.radians(A); return np.stack([np.sin(q) * r, k.y - np.cos(q) * r, z], -1)[::-1]
def strip(k, line, wide, lift=.005, folds=2.6, amp=.005, over=False, seed=0, m=11, step=.022, tuck=0):
    """An end of the scarf that hangs down in front: line = [(x, z) ...] from the top, wide = its width at the top and at the end. over: on the coat, else under it on the chest."""
    L = np.asarray(line, float); w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; n = max(4, int(w[-1] / step) + 1); s = np.linspace(0, w[-1], n); f = lambda j: nd.gaussian_filter1d(np.interp(s, w, L[:, j]), 1.2, mode='nearest'); x, z = f(0), f(1); T = unit(np.stack([np.gradient(x), np.gradient(z)], 1)); u = np.linspace(-.5, .5, m); wd = np.interp(s, [0, w[-1] * .35, w[-1]], [wide[0], (wide[0] + 2 * wide[1]) / 3, wide[1]]) * (1 + .07 * wobble(n, seed, wrap=False)); X = x[:, None] - T[:, 1:] * u * wd[:, None]; Z = z[:, None] + T[:, :1] * u * wd[:, None]; round_ = smooth(.40, .5, np.abs(u)); X -= np.sign(u) * round_ * .004
    body = fill(nd.gaussian_filter(fill(k.fb.D), 5)); D = body
    if k.has and over: both = np.fmin(k.fb.D, k.fc.D); D = nd.gaussian_filter(nd.minimum_filter(fill(both), 9), 3)
    Y = k.fb.at(X, Z, D); ps = folds * (u + .5) + .3 * wobble(n, seed + 5, wrap=False)[:, None]; e = np.linspace(1, .70, n)[:, None]; Y = Y - lift - amp * e * ridges(ps + .5) + round_ * (lift + amp * .3) * .8 + smooth(.055, 0, s)[:, None] * tuck
    if k.has and not over: c = k.fb.at(X, Z, np.where(k.fc.D < body + .01, k.fc.D, np.nan)); c = np.where(np.isfinite(c), c + .006, -9); c = nd.maximum_filter(c, 3); Y = np.maximum(Y, c)
    return np.stack([X, Y, Z], -1)[::-1]
def tassels(P, n=16, long_=.05, wide=.0042, seed=0):
    """Fringe at the lower end of a strip: twisted cords, two triangles wide each. → [(places, row of the strip it hangs on)]"""
    r = np.random.default_rng([seed, 31]); e = P[0]; w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(e, axis=0), axis=1))]; s = (np.arange(n) + .5) / n * w[-1]; o = np.stack([np.interp(s, w, e[:, i]) for i in range(3)], 1); up = unit(P[1].mean(0) - P[0].mean(0)); side = unit(e[-1] - e[0]); fr = np.cross(side, up); fr = fr if fr[1] < 0 else -fr; out = []
    for q in o: l = long_ * r.uniform(.85, 1.1); d = -up + side * r.normal(0, .09) + fr * r.normal(0, .05); m_ = q + d * l * .5 + fr * .002; t = q + d * l; out.append(np.array([[t - side * wide * .3, t + side * wide * .3], [m_ - side * wide * .5 + fr * .002, m_ + side * wide * .5 + fr * .002], [q - side * wide * .5 + up * .003, q + side * wide * .5 + up * .003]]))
    return out
def plaid(c, base, lines, soft=.0012, seed=0):
    """Checks: lines = [(pitch, first, width, colour, strength)] both ways, woven into the ground colour."""
    f = noise(c, .0014, seed)
    for (q, o) in ((c.U, 0), (c.V, 1)):
        th = .5 + .5 * np.sin((c.U + c.V) * 2 * np.pi / .0022)                      # every other thread shows
        for p, a, w, col, k in lines: d = np.abs((q - a) / p - np.round((q - a) / p)) * p; t = smooth(w / 2 + soft, w / 2 - soft, d) * k * (.62 + .38 * (th if o else 1 - th)); c.color[:] = mix(c.color, hexa(col) * (1 + f * .16)[..., None], t)
def soft_wool(c, color, light=None, seed=0): wool(c, color, light, seed, nap=1.4, fleck=.30, rough=.95)
def scarf(L, paint, style='in', seed=0, cross=.30, side=1, wide=(.085, .15), long_=.42, fringe=True, T=1024, mat='scarf', coat=('coat',), big=1.0, both=False, **k_):
    """style in: once round the neck, both ends crossing under the coat; over: a thick turn over the collar, one or two ends hanging down on the coat (both). paint(canvas): the cloth."""
    k = Neck(L, coat); t = Things(T); p = L.p; tas = []
    if style == 'in':
        P = loop(k, seed=seed, **k_); t.net('loop', P, from_body(L, P.reshape(-1, 3), quads(np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])), 6)); z0 = k.z - .03
        for j, (s, lift) in enumerate(((-side, .004), (side, .013))): Q = strip(k, [(s * .052, z0), (s * .030, z0 - .10), (-s * .006, z0 - .2), (-s * .012, z0 - cross)], wide=(.075, .105), lift=lift, seed=seed + j); t.net(f'end{j}', Q, from_body(L, Q.reshape(-1, 3), None))
    else:
        P = loop(k, inside=False, seed=seed, **{**dict(rise=(.035, .055, .085), low=(-.10, -.055, -.03), th=.052 * big, folds=3.6, amp=.0095, m=18, out=.018), **k_}); t.net('loop', P, from_body(L, P.reshape(-1, 3), quads(np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])), 14)); z0 = k.z - .020
        for j, s in enumerate((side, -side) if both else (side,)): Q = strip(k, [(s * .045, z0), (s * .060, z0 - .14), (s * .068, z0 - long_ * (1 - .16 * j))], wide=wide, lift=.010 - .002 * j, over=True, folds=3.2, amp=.012, seed=seed + 4 + j, m=17, tuck=.03); t.net(f'end{j}', Q, from_body(L, Q.reshape(-1, 3), None), both=.004); tas += tassels(Q, seed=seed + j) if fringe else []
    if tas: t.chart('cord', .012, .05, 1.0)
    C = t.paint(); [paint(c, i) for i, c in enumerate(C.values())]
    if tas:
        c = C['cord']; c.height += .0012 * ridges((c.V + c.U * .8) / .006); c.shade *= .7 + .3 * ridges((c.V + c.U * .8) / .006); Wt = from_body(L, np.array([q[2].mean(0) for q in tas]))
        def cords(m, C_):
            for q, w in zip(tas, Wt): X = q.reshape(-1, 3); f = quads(np.arange(6).reshape(3, 2)); N = normals(X, f); m.add(X, N, f, np.tile(w, (6, 1)), C_['cord'].uv(np.array([[u, v] for v in (.002, .025, .048) for u in (.002, .010)]))); m.add(X, -N, f[:, ::-1], np.tile(w, (6, 1)), C_['cord'].uv(np.array([[u, v] for v in (.002, .025, .048) for u in (.002, .010)])))
        t.add(cords)
    t.shade([(k.X, k.F)] + ([(k.cX, k.cF)] if k.has else [])); [finish_shade(q, .25) for q in C.values() if hasattr(q, 'open')]; return t.done(mat)

# ------------------------------------------------------------------ on the hands, over the ears, on the nose
def bone(L, n): return L.A[L.p.at[n]]
def joint(L, n): a = bone(L, n); return a[:, :3] @ L.p.J[L.p.at[n]] + a[:, 3]
def gloves(L, color='#1c1a19', kind='leather', thick=.0016, T=1024, mat='glove', cuff=.0):
    """Hands in gloves: the triangles of the hands, pushed out a little, with pictures of their own on the same flat places."""
    p = L.p; ids = [i for i, b in enumerate(p.bones) if 'Hand' in b or 'Finger' in b]; w = np.isin(p.BI, ids); w = (p.BW * w).sum(1); fore = np.isin(p.BI, [p.at['L Forearm'], p.at['R Forearm']]); k = (w > .35)[p.F].all(1) & np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'body']); f = p.F[k]; u, i = np.unique(f, return_inverse=True); F = i.reshape(-1, 3); X, N = L.X[u], L.N[u]; rim = np.zeros(len(u), bool); W = weld(X)
    e = np.sort(np.concatenate([W[F[:, [0, 1]]], W[F[:, [1, 2]]], W[F[:, [2, 0]]]]), 1); q, n = np.unique(e, axis=0, return_counts=True); rim[np.isin(W, q[n == 1])] = True; m = Mesh(); BW = np.zeros((len(u), len(p.bones)), F32); np.add.at(BW, (np.arange(len(u))[:, None], p.BI[u]), p.BW[u]); m.add(X + N * np.where(rim, thick * 1.4, thick)[:, None], N, F, BW, p.UV[u]); m.done()
    U = p.UV[u]; area = lambda A: np.linalg.norm(np.cross(A[F[:, 1]] - A[F[:, 0]], A[F[:, 2]] - A[F[:, 0]]), axis=1).sum() / 2 if A.shape[1] == 3 else np.abs((A[F[:, 1]] - A[F[:, 0]])[:, 0] * (A[F[:, 2]] - A[F[:, 0]])[:, 1] - (A[F[:, 1]] - A[F[:, 0]])[:, 1] * (A[F[:, 2]] - A[F[:, 0]])[:, 0]).sum() / 2; d = float(np.sqrt(area(U % 1.0001) * T * T / area(X))); from finish import Canvas
    c = Canvas('glove', np.array([[0, 0], [T / d, 0], [T / d, T / d], [0, T / d]]), np.array([[0, 1, 2], [0, 2, 3]]), d, pad=0); c.place(0, 0, 0, T); {'leather': lambda: leather(c, color, 3, .0016, .6), 'knit': lambda: knit(c, color, None, .0034, 0, 3, .6, .1), 'wool': lambda: wool(c, color, seed=3), 'nylon': lambda: nylon(c, color, 3, .8, .62)}[kind](); L.keep[np.nonzero(k)[0][~rim[F].any(1)]] = False
    from garments import Garment
    return Garment(m, pictures({'glove': c}, T), mat)
def tube_net(C, r, k=8, up=(0, 0, 1)):
    """A round rod along the places C (radius r, or one per place): net [along, around]."""
    C = np.asarray(C, float); t = unit(np.gradient(C, axis=0)); a = unit(np.cross(np.broadcast_to(np.asarray(up, float), t.shape) + 1e-6, t)); b = np.cross(t, a); f = np.linspace(0, 2 * np.pi, k + 1); r = np.broadcast_to(np.asarray(r, float), (len(C),)) if np.ndim(r) < 2 else r; r2 = r if np.ndim(r) < 2 else r[:, 1]; r1 = r if np.ndim(r) < 2 else r[:, 0]; P = C[:, None] + a[:, None] * (np.cos(f)[None, :, None] * r1[:, None, None]) + b[:, None] * (np.sin(f)[None, :, None] * r2[:, None, None]); P[:, -1] = P[:, 0]; return P
def glasses(L, color='#15130f', size=(.0255, .0195), power=2.6, wire=.0019, gap=.017, metal=0, rough=.28, mat='hardglasses', drop=.004, lens=None):
    """Spectacles: two rims, bridge, temples back to the ears."""
    p = L.p; eL, eR = joint(L, 'LEye'), joint(L, 'REye'); X, F, _ = scalp(L); near_ = np.linalg.norm(L.X - (eL + eR) / 2, axis=1) < .16; lo, hi = (-.11, eL[2] - .10), (.11, eL[2] + .10); fr = Front(X, F[near_[F].all(1)], lo, hi, .001); W = bones(p, Head=1); t = Things(512); half_ = abs(eL[0] - eR[0]) / 2; cx = max(half_, size[0] + gap * .42); f = np.linspace(0, 2 * np.pi, 25); sg = lambda v: np.sign(v) * np.abs(v) ** (2 / power); D = fill(fr.D); mid = (eL + eR) / 2; ex, ez = np.cos(f), np.sin(f); y0 = []
    for s in (1, -1): x, z = mid[0] + s * cx + sg(ex) * size[0], mid[2] - drop + sg(ez) * size[1] * np.where(ez < 0, 1, .92); y0.append(fr.at(x, z, D).min())
    yb = float(fr.at(mid[0] + np.linspace(-.007, .007, 7), np.full(7, mid[2] - .004), D).min()) - .0022; y = min(min(y0) - .003, yb + .004); C = lambda s: np.stack([mid[0] + s * cx + sg(ex) * size[0], np.full(25, y) + .0035 * np.abs(sg(ex) * .5 + .5 * s * 1) ** 2, mid[2] - drop + sg(ez) * size[1] * np.where(ez < 0, 1, .92)], 1)
    for s, n in ((1, 'l'), (-1, 'r')):
        c = C(s); P = tube_net(np.concatenate([c, c[1:2]]), np.array([[wire, wire * 1.15]] * 26), 6, (0, 1, 0)); t.net('rim' + n, P, W); a = Round(X, F, mid[1] + .10, mid[2] - .05, mid[2] + .05, far=True, reach=.2).fill(); ys = np.linspace(y + .004, mid[1] + .115, 9); xs = [];
        for q in ys: g = np.linspace(.02, .12, 80); r = np.hypot(g, q - (mid[1] + .10)); an = np.degrees(np.arctan2(g * s, -(q - (mid[1] + .10)))); ok = a.at(an, np.full(80, mid[2] + .004)) < r - .0015; xs.append(g[np.argmax(ok)] if ok.any() else .08)
        xs = np.maximum(nd.gaussian_filter1d(np.array(xs), 1), cx + size[0] + .001); xs[0] = cx + size[0] - .001; zt = mid[2] - drop + size[1] * .55 + np.r_[np.zeros(7), -.004, -.018]; t.net('arm' + n, tube_net(np.stack([mid[0] + s * xs, ys, zt], 1), np.array([[wire * .7, wire * 1.5]] * 9), 6), W)
    b = np.linspace(-1, 1, 7); t.net('bridge', tube_net(np.stack([mid[0] + b * (cx - size[0] + .001), np.full(7, y) - .0015 * (1 - b ** 2), mid[2] - drop + size[1] * .35 + .003 * (1 - b ** 2)], 1), wire * .9, 6, (0, 1, 0)), W)
    if lens:                                                                       # dark glass: a shallow bowl in each rim
        for s, n in ((1, 'l'), (-1, 'r')): c = C(s)[::s]; o = c[:-1].mean(0); t.net('lens' + n, np.stack([o + (c - o) * r + [0, -.0022 * (1 - r * r), 0] for r in (.02, .35, .7, 1.0)]), W)
    Ca = t.paint()
    for k, c in Ca.items(): dark = k[:4] == 'lens'; c.color[:] = hexa(lens if dark else color) * (1 + (0 if dark else 1) * noise(c, .004, 1) * .12)[..., None]; c.rough[:] = .07 if dark else rough; c.metal[:] = 0 if dark else metal
    return t.done(mat)
def headphones(L, color='#17181a', cup='#222326', mat='hardphones', soft='#0f0f10', big=1.0, fluff=None):
    """Closed headphones over the ears, the band over hair or cap."""
    p = L.p; X, F, e = scalp(L); c = np.array([0, e[1] + .095, e[2] + .01]); P, T = [X], [F]; o = len(X)
    for q in L.parts:
        if q[0] in ('hat', 'hood', 'hoodup'): P.append(q[1]); T.append(q[3] + o); o += len(q[1])
    B = Ball(np.concatenate(P), np.concatenate(T), c); W = bones(p, Head=1); t = Things(512); a = np.linspace(-12, 192, 27); x, z = np.cos(np.radians(a)), np.sin(np.radians(a)); az = np.degrees(np.arctan2(x, 0 * x + .0)); az = np.where(x >= 0, 90, -90); el = np.where(x >= 0, a, 180 - a); R = nd.gaussian_filter1d(B.at(az, el), 2) + .010; R = np.maximum(R, .088); C = c + np.stack([x * R, 0 * x, z * R], 1); S = np.linspace(-1, 1, 5); prof = np.array([[-.013, .0], [-.011, .0045], [0, .0055], [.011, .0045], [.013, 0]]); n = unit(C - c); P = C[:, None] + prof[None, :, :1] * np.array([0, 1, 0]) + n[:, None] * prof[None, :, 1:]; t.net('band', P[:, ::-1].transpose(1, 0, 2)[:, ::1] if False else P, W); t.net('under', P[:, ::-1] * 1 - n[:, None] * .004, W)
    for s, nm in ((1, 'l'), (-1, 'r')):
        m = joint(L, 'Head'); ear = np.array([0, e[1] + .098, e[2] - .018]); r0 = float(np.nanmedian(B.at(np.full(5, 90. * s), np.linspace(-14, 2, 5)))); f = np.linspace(0, 2 * np.pi, 21); rings = [(.70, -.004), (1.0, 0), (1.04, .010), (1.0, .018), (.96, .020), (.94, .026), (.80, .031), (.45, .033), (0, .033)]; rings = [(.60, -.004), (.95, .001), (1.12, .010), (1.18, .020), (1.10, .031), (.86, .039), (.45, .044), (0, .045)] if fluff else rings; H = np.stack([np.stack([np.full(21, s * (r0 - .004 + d)), ear[1] + np.cos(f) * .034 * k * big, ear[2] + np.sin(f) * .041 * k * big], 1) for k, d in rings]); H = H if s > 0 else H[:, ::-1]; H[:, -1] = H[:, 0]; t.net('cup' + nm, H, W)
    Ca = t.paint()
    if fluff:
        for k, q in Ca.items(): pile(q, *fluff, .0060, 3, 1.8) if 'cup' in k else satin(q, color)
        t.shade([(X, F)]); return t.done(mat)
    for k, q in Ca.items(): q.color[:] = hexa(cup if 'cup' in k else color) * (1 + noise(q, .003, 2) * .08)[..., None]; q.rough[:] = .42; pad = smooth(.052, .046, q.V) if 'cup' in k else 0 * q.V; q.color[:] = mix(q.color, hexa(soft), pad); q.rough[:] += pad * .25
    return t.done(mat)

# ------------------------------------------------------------------ bags
class Trunk:
    """The dressed trunk without arms and head: what straps and bags lie on."""
    def __init__(s, L, legs=True):
        from block import ARM
        P, F, W = L.solid(); b = L.p.bones; arm = W[:, [i for i, n in enumerate(b) if any(k in n for k in ARM)]].sum(1); hd = W[:, [i for i, n in enumerate(b) if n in ('Neck', 'Head')]].sum(1); ok = (arm[F] < .45).all(1) & (hd[F] < .7).all(1); F = F[ok]; from_look = visible(P, F, np.zeros((len(P), 2)), np.zeros(len(F), int), mats([material()]), 90, up=-.2) > 0; s.P, s.F, s.W, s.L = P, F[from_look], W, L; s.N = normals(P, s.F); lo, hi = (-.4, .3), (.4, 1.75); s.front, s.back = (Front(P, s.F, lo, hi, back=q) for q in (False, True))
    def onto(s, X, lift, side=1):
        """Nearest place on the trunk, lifted off it along its normal (the side that looks outwards)."""
        from tailor import nearest, mixed
        X = np.atleast_2d(X); t, B, _ = nearest(s.P, s.F, X, .35, .04); x, n = mixed(s.P, s.F, t, B), unit(mixed(s.N, s.F, t, B)); lift = np.broadcast_to(np.asarray(lift, float), (len(X),)); return x + n * lift[:, None], n
def strap(T, way, wide=.035, lift=.006, step=.022, free=(0, 0), thick=.0035, flat=5, puff=0):
    """A band that lies on the trunk along the places way (x, y, z), pulled tight over hollows. free: so many metres at its ends hang free (go straight to the given places)."""
    from scipy.interpolate import PchipInterpolator; from tailor import nearest, mixed
    w = np.asarray(way, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; n = int(d[-1] / .008) + 2; s = np.linspace(0, d[-1], n); C0 = PchipInterpolator(d, w)(s); m = np.maximum(smooth(free[0], 0, s) if free[0] else 0 * s, smooth(d[-1] - free[1], d[-1], s) if free[1] else 0 * s)[:, None]; X, N = T.onto(C0, lift); soft = lambda A, r: np.concatenate([A[:1], nd.gaussian_filter1d(A, r, axis=0, mode='nearest')[1:-1], A[-1:]]); C = soft(X * (1 - m) + C0 * m, 6); N = unit(nd.gaussian_filter1d(N, 6, axis=0, mode='nearest'))
    for r in (5, 4, 3):                                                            # looked at from outside: what sticks out most under the band carries it
        S = unit(np.cross(unit(np.gradient(C, axis=0)), N)); h = np.full(n, -1.0)
        for u in (-.45, 0, .45): h = np.maximum(h, .08 - rays(T.P, T.F, C + S * u * wide + N * .08, -N, .16))
        t, B, _ = nearest(T.P, T.F, C + N * .05, .35, .04); N2 = unit(mixed(T.N, T.F, t, B)); h = nd.gaussian_filter1d(nd.maximum_filter1d(np.clip(h + lift, -.03, .06), 5), 2, mode='nearest'); C = soft(C + N * h[:, None] * (1 - m), r * .6); N = unit(nd.gaussian_filter1d(N2, 5, axis=0, mode='nearest'))
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; k = max(6, int(d[-1] / step)); q = np.linspace(0, d[-1], k + 1); I = lambda A: np.stack([np.interp(q, d, A[:, i]) for i in range(3)], 1); C, N = I(C), unit(I(N)); t = unit(np.gradient(C, axis=0)); S = unit(np.cross(t, N)); u = np.linspace(-.5, .5, flat); c = np.array([-.5, *u, .5]); h = np.array([-thick, *(thick + puff * (1 - (2 * u) ** 2) - (np.abs(u) > .45) * thick * .5), -thick]); return C[:, None] + S[:, None] * (c * wide)[None, :, None] + N[:, None] * h[None, :, None]
def box_net(mid, half_, power=(.45, .45), n=28, m=13, lean=0, squash=None, twist=0):
    """A soft box: half_ = (half width x, half depth y, half height z); a net round the upright axis, closed below and above."""
    a = np.linspace(0, 2 * np.pi, n + 1); e = np.linspace(-np.pi / 2, np.pi / 2, m); sg = lambda v, p: np.sign(v) * np.abs(v) ** p; r = np.abs(np.cos(e)) ** power[1]; r[0] = r[-1] = 0; Z = sg(np.sin(e), .62); x = sg(np.cos(a - np.pi), power[0]); y = sg(np.sin(a - np.pi), power[0]); P = np.stack([half_[0] * r[:, None] * x, half_[1] * r[:, None] * y, np.broadcast_to(half_[2] * Z[:, None], (m, n + 1))], -1)
    if squash: P = squash(P)
    P[..., 1] += lean * P[..., 2]; P = P @ rot([0, 0, 1], twist).T; P[:, -1] = P[:, 0]; return P + np.asarray(mid, float)
def zip_line(c, L, color='#0d0d0e', teeth='#6a6c70'): d, s = near(c, L, .02); k = smooth(.0062, .0052, d); c.color[:] = mix(c.color, hexa(color), k); c.height += .0016 * smooth(.0085, .0065, d) - .0014 * smooth(.0052, .0042, d); f = .5 + .5 * np.sin(s * 2 * np.pi / .0028); c.color[:] = mix(c.color, hexa(teeth), smooth(.0022, .0014, d) * f); c.rough[:] = c.rough * (1 - k) + .5 * k; c.shade *= 1 - .3 * np.exp(-((d - .0062) / .0016) ** 2)
def backpack(L, color='#1b1d21', second=None, trim='#0f1012', size=(.150, .080, .225), z=None, mat='bag', kind='canvas', T=1024, seed=0, slack=.4, shape=None):
    """Rucksack with a front pocket, padded straps over both shoulders."""
    p = L.p; k = Trunk(L); f = p.build == 'f'; top = joint(L, 'L UpperArm')[2] + .005; hx, hy, hz = size; zc = (top - hz) if z is None else z; g = np.stack(np.meshgrid(np.linspace(-hx * .75, hx * .75, 9), np.linspace(zc - hz * .8, zc + hz * .8, 11)), -1); D = fill(k.back.D); yb = float(np.nanpercentile(k.back.at(g[..., 0], g[..., 1], D), 75)); y = yb + hy * .85 - .004
    def soft(P):                                                                   # fuller below, flat against the back, sags a little
        t = P[..., 2] / hz; P[..., 1] = np.where(P[..., 1] > 0, P[..., 1] * (1.05 - .30 * smooth(-.2, 1, t)), P[..., 1] * .85); P[..., 0] *= 1 - .10 * smooth(.2, 1, t); return P
    t = Things(T); W = bones(p, Spine2=.62, Spine1=.38); body = box_net((0, y, zc), (hx, hy, hz), (.42, .30), 32, 15, 0, soft); 
    if shape == 'cube': body = box_net((0, y, zc), (hx, hy, hz), (.20, .16), 36, 15)
    if shape == 'guitar': body = box_net((0, y, zc), (hx, hy, hz), (.62, .10), 32, 27); q = (body[..., 2] - zc) / hz; body[..., 0] *= np.interp(q, [-1, -.80, -.55, -.22, .02, .16, .30, 1], [.62, .97, 1.0, .66, .78, .70, .30, .27]); body[..., 1] = y + (body[..., 1] - y) * np.interp(q, [-1, .1, .35, 1], [1, 1, .7, .6])
    t.net('pack', body, W); pk = box_net((0, y + hy * .86, zc - hz * .36), (hx * .80, hy * .52, hz * .50), (.45, .32), 24, 11, .03) if not shape else box_net((0, y + hy * .80, zc - hz * .56), (hx * .62, hy * .42, hz * .22), (.45, .32), 24, 9); shape != 'cube' and t.net('pocket', pk, W); sx = .062 if f else .070; yt = y - hy * .8; tz = zc + hz * .78; S = joint(L, 'L Clavicle'); shoulder = joint(L, 'L UpperArm'); ys = float(shoulder[1])
    for s, n in ((1, 'l'), (-1, 'r')):
        x1 = abs(shoulder[0]) * .60; way = [(s * sx, yt, tz), (s * (sx + .012), ys + .055, shoulder[2] + .055), (s * x1, ys - .01, shoulder[2] + .06), (s * (x1 + .012), ys - .10, shoulder[2] - .03), (s * (x1 + .022), ys - .13, shoulder[2] - .12), (s * (x1 + .045), ys - .08, shoulder[2] - .21), (s * (x1 + .055), ys + .01, shoulder[2] - .27), (s * hx * .86, y - hy * .55, zc - hz * .72)]; P = strap(k, way, .058, .008, free=(.05, .10), puff=.004); W2 = from_body(L, P.reshape(-1, 3)); q = np.linspace(0, 1, len(P)); m = np.maximum(smooth(.10, 0, q), smooth(.80, 1, q)); W2 = (W2.reshape(P.shape[0], P.shape[1], -1) * (1 - m)[:, None, None] + W * m[:, None, None]).reshape(-1, W2.shape[1]); t.net('strap' + n, P, W2)
    h = np.linspace(-1, 1, 9); t.net('grip', tube_net(np.stack([h * .035, np.full(9, y - hy * .55), zc + hz * .93 + .034 * (1 - h ** 2) ** .5], 1), .0055, 6, (0, 1, 0)), W); C = t.paint(); second = second or color
    for i, (n, c) in enumerate(C.items()):
        col = trim if n[:5] == 'strap' or n == 'grip' else second if n == 'pocket' else color; (plain(c, col, None, seed + i, .0016, 1.4, .82) if kind == 'canvas' else nylon(c, col, seed + i, .7, .6) if kind == 'nylon' else leather(c, col, seed + i)); 
        if n[:5] == 'strap': u0, u1 = c.lo[0], c.hi[0]; [stitch(c, [(u, c.lo[1]), (u, c.hi[1])]) for u in (u0 + .010, u1 - .010)]
        if shape == 'cube' and n == 'pack':
            zv = c.lo[1] + (c.hi[1] - c.lo[1]) * .70; zip_line(c, [(c.lo[0], zv), (c.hi[0], zv)]); w = c.hi[0] - c.lo[0]; [seam(c, [(c.lo[0] + w * q_, c.lo[1]), (c.lo[0] + w * q_, c.hi[1])], deep=.0010, dark=.2) for q_ in (.125, .375, .625, .875)]; d = np.abs(c.V - (c.lo[1] + (c.hi[1] - c.lo[1]) * .46)); k_ = smooth(.0135, .0128, d); c.color[:] = mix(c.color, hexa('#c3c7cb'), k_); c.rough[:] = c.rough * (1 - k_) + .34 * k_; continue
        if shape == 'guitar' and n == 'pack': w = c.hi[0] - c.lo[0]; [zip_line(c, [(c.lo[0] + w * q_, c.lo[1]), (c.lo[0] + w * q_, c.hi[1])]) for q_ in (.46, .96)]; c.height += noise(c, .06, seed + 9) * .003; continue
        if n in ('pack', 'pocket'):
            w = c.hi[0] - c.lo[0]; v0, v1 = c.lo[1], c.hi[1]; h_ = v1 - v0; front = c.lo[0] + w * .75 if n == 'pack' else c.lo[0] + w * .75; zv = v0 + h_ * (.735 if n == 'pack' else .74); arc = np.linspace(-1, 1, 25); zip_line(c, np.stack([front + arc * w * .30, zv - (.10 if n == 'pack' else .05) * h_ * np.abs(arc) ** 3], 1)); [seam(c, [(front + s_ * w * .165, v0 + h_ * .12), (front + s_ * w * .165, v0 + h_ * .9)], deep=.0014, dark=.25) for s_ in (-1, 1)] if n == 'pack' else None; c.height += noise(c, .05, seed + 9) * .0035 * slack + noise(c, .02, seed + 8) * .0012 * slack
    t.shade([(k.P, k.F)]); [finish_shade(c, .25) for c in C.values()]; return t.done(mat)
def tote(L, color='#cdc3ad', kind='canvas', size=(.185, .058, .165), z=None, mat='bag', handle='#2a1c14', T=1024, seed=0, flap_=False, metal='#b08d4c', open_=True, over=0):
    """A bag on the right shoulder, held close by the arm: two long handles, sagging sides. over: how much higher the handles lie on a thick coat."""
    p = L.p; k = Trunk(L); shoulder = joint(L, 'R UpperArm'); hx, hy, hz = size; top = shoulder[2] - .275; zc = top - hz if z is None else z; yc = float(shoulder[1]) + .03; r = k.P[k.F].mean(1); m = (np.abs(r[:, 2] - zc) < hz) & (np.abs(r[:, 1] - yc) < .07) & (r[:, 0] < 0); xs = float(np.percentile(-r[m, 0], 96)); mid = np.array([-(xs + hy + .004), yc, zc]); W = bones(p, Spine1=.25, Spine=.35, Pelvis=.40)
    def soft(P): t = P[..., 2] / hz; P[..., 1] *= 1 - .28 * smooth(-.3, 1, t); P[..., 0] *= 1 - .05 * smooth(0, 1, t); P[..., 1] += .006 * np.sin(P[..., 0] / hx * 5 + 1) * smooth(-.9, .3, t); return P
    B = box_net((0, 0, 0), (hx, hy, hz), (.36, .22), 32, 14, 0, soft); rim = B[9:].copy()
    if open_: B = B[:11]; q = B[-1].copy(); q[:, 2] = hz * .86; B[-1] = q; inn = np.stack([q, q * [.96, .84, 1] - [0, 0, .004], q * [.90, .60, 1] - [0, 0, hz * .55], q * [.0, .0, 1] - [0, 0, hz * .6]]); B = np.concatenate([B, inn])
    R = rot([0, 0, 1], 90); B = B @ R.T; B = B @ rot([0, 1, 0], -3).T; t = Things(T); t.net('sack', B + mid, W); hw = hx * .42; ht = mid[2] + hz * (.86 if open_ else .92)
    for j, (dx, n) in enumerate(((-hy * .55, 'out'), (hy * .55, 'in'))):
        o = .006 + .006 * (1 - j); way = [(mid[0] + dx * .9, yc - hw, ht - .05), (mid[0] + dx * .5, yc - hw * .9, ht + .06), (shoulder[0] * .86, shoulder[1] - .055, shoulder[2] - .06), (shoulder[0] * .66, shoulder[1] - .010 + .012 * j, shoulder[2] + .06), (shoulder[0] * .84, shoulder[1] + .055, shoulder[2] - .06), (mid[0] + dx * .5, yc + hw * .9, ht + .06), (mid[0] + dx * .9, yc + hw, ht - .05)]; P = strap(k, way, .022, o + over, free=(.20, .20), flat=3); W2 = from_body(L, P.reshape(-1, 3)); q = np.linspace(0, 1, len(P)); m_ = np.maximum(smooth(.42, .15, q), smooth(.58, .85, q)); W2 = (W2.reshape(P.shape[0], P.shape[1], -1) * (1 - m_)[:, None, None] + W * m_[:, None, None]).reshape(-1, W2.shape[1]); t.net('handle' + n, P, W2)
    C = t.paint(); cl = dict(canvas=lambda c, i, col: plain(c, col, None, i, .0021, 1.6, .9, fleck=.4), leather=lambda c, i, col: leather(c, col, i, .0021, .8, .46))[kind]
    for i, (n, c) in enumerate(C.items()):
        cl(c, seed + i, color) if n == 'sack' else leather(c, handle, i, .0016, .5) if kind == 'leather' or handle != color else cl(c, i, handle)
        if n != 'sack': [stitch(c, [(u, c.lo[1]), (u, c.hi[1])]) for u in (c.lo[0] + .0055, c.hi[0] - .0055)]
        else:
            w = c.hi[0] - c.lo[0]; v0 = c.lo[1]; h_ = lengths(B, 0)[:, :-1].mean(1); vt = v0 + h_[10] if open_ else c.hi[1]; stitch(c, [(c.lo[0], vt - .022), (c.hi[0], vt - .022)]); c.height += noise(c, .06, seed + 5) * .005 + noise(c, .022, seed + 6) * .0014; c.color[:] = mix(c.color, c.color * .55, smooth(vt - .002, vt + .01, c.V)) if open_ else c.color; [seam(c, [(c.lo[0] + w * q_, v0 + .03), (c.lo[0] + w * q_, vt)], deep=.0012) for q_ in (.0, .5, 1.0)]
    t.shade([(k.P, k.F)]); [finish_shade(c, .25) for c in C.values()]; return t.done(mat)
def messenger(L, color='#2a2f2a', trim='#15120f', size=(.170, .050, .125), side=-1, mat='bag', kind='canvas', T=1024, seed=0, z=None):
    """Bag with a long strap across the chest; the sack rests on the back of the hip (side -1: right)."""
    p = L.p; k = Trunk(L); f = p.build == 'f'; hx, hy, hz = size; hip = joint(L, 'Pelvis'); zc = hip[2] + (.03 if z is None else z); D = fill(k.back.D); x0 = side * .095; g = np.stack(np.meshgrid(np.linspace(x0 - .10, x0 + .10, 7), np.linspace(zc - hz, zc + hz, 7)), -1); yb = float(np.nanpercentile(k.back.at(g[..., 0], g[..., 1], D), 80)); tw = -side * 14; W = bones(p, Pelvis=.75, Spine=.25); t = Things(T); mid = np.array([x0, yb + hy + .004, zc]); B = box_net((0, 0, 0), (hx, hy, hz), (.36, .28), 28, 11); B = B @ rot([0, 0, 1], tw).T + mid; t.net('sack', B, W); u, v = np.meshgrid(np.linspace(-1, 1, 9), np.r_[-.60, -.55, -.2, .3, .72, .93, 1.02, .98]); y = np.r_[1.02, 1.09, 1.10, 1.10, 1.05, .82, .25, -.75]; Fl = np.stack([-u * hx * .97 * (1 - .06 * smooth(.6, 1, np.abs(u))), np.broadcast_to(y[:, None] * hy, u.shape) - .010 * smooth(.75, 1, np.abs(u)), v * hz + .006 * smooth(.6, 1, v)], -1); t.net('flap', Fl @ rot([0, 0, 1], tw).T + mid, W, both=.003)
    s = -side; sh = joint(L, 'L UpperArm' if s > 0 else 'R UpperArm'); ys = float(sh[1]); ends = [mid + rot([0, 0, 1], tw) @ np.array([e * hx * .97, 0, hz * .55]) for e in (s, -s)]; way = [ends[0], (s * .115, yb * .8, zc + .22), (s * .115, ys + .10, sh[2] - .06), (sh[0] * .52, ys + .01, sh[2] + .075), (s * .062, ys - .10, sh[2] - .05), (-s * .02, ys - .14, sh[2] - .22), (-s * .12, ys - .07, zc + .14), (-s * .19, ys + .01, zc + .07), ends[1]]; P = strap(k, way, .040, .005, free=(.10, .06), flat=3); W2 = from_body(L, P.reshape(-1, 3)); q = np.linspace(0, 1, len(P)); m = np.maximum(smooth(.12, 0, q), smooth(.90, 1, q)); W2 = (W2.reshape(P.shape[0], P.shape[1], -1) * (1 - m)[:, None, None] + W * m[:, None, None]).reshape(-1, W2.shape[1]); t.net('strap', P, W2); C = t.paint()
    for i, (n, c) in enumerate(C.items()):
        (plain(c, trim if n == 'strap' else color, None, seed + i, .0018, 1.5, .85) if kind == 'canvas' else leather(c, trim if n == 'strap' else color, seed + i, .0021, .9, .45)); w = c.hi[0] - c.lo[0]; h_ = c.hi[1] - c.lo[1]
        if n == 'strap': [stitch(c, [(u_, c.lo[1]), (u_, c.hi[1])]) for u_ in (c.lo[0] + .006, c.hi[0] - .006)]
        if n == 'flap': [stitch(c, c.lines[e] + o) for e, o in (('low', [0, .008]), ('left', [.008, 0]), ('right', [-.008, 0]))]; [patch(c, rect((c.lo[0] + w * q_, c.lo[1] + .045), .030, .075), thick=.002) for q_ in (.25, .75)] if 'rect' in globals() else None
    t.shade([(k.P, k.F)]); [finish_shade(c, .25) for c in C.values()]; return t.done(mat)

# ------------------------------------------------------------------ fur and hoods
def fur_picture(root='#2b2419', mid='#75624a', tip='#c3b08f', T=512, seed=0, n=900, tips=.5):
    """Long hair on cards: four different ones side by side in the upper seven eighths, roots below; the lowest strip is closed fur. Colour with holes, normal, shade."""
    from PIL import ImageDraw
    k = 3; S = T * k; r = np.random.default_rng([seed, 41]); im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); a, b, c = [hexa(q) * 255 for q in (root, mid, tip)]; w = S / 4; h = S * .875
    for lay in range(3):                                                           # dark under-wool first, long light hairs last
        for i in range(n):
            q = i % 4; u = r.uniform(.03, .97); L = h * (r.uniform(.45, .72) if lay == 0 else r.uniform(.62, .98)) * (1 - .35 * abs(2 * u - 1) ** 3); x = w * (q + u); bend = r.normal(0, .10) * w + (u - .5) * w * .10; wave = r.uniform(.4, 1.6), r.uniform(0, 6.28); s = np.linspace(0, 1, 11); X = np.clip(x + bend * s ** 1.6 + np.sin(s * wave[0] * 6.28 + wave[1]) * w * .012 * s, w * q + 2, w * (q + 1) - 2); Y = h - s * L; f = r.uniform(.75, 1.15) * (.62, .85, 1.0)[lay]; wd = r.uniform(3.2, 5.4) * (1.5, 1.1, .8)[lay]
            for j in range(10): t = s[j]; col = (a + (b - a) * min(1, t * 2.2) if t < .45 else b + (c - b) * ((t - .45) / .55) * (1 if r.random() < tips + .3 else .4)) * f; d.line([(X[j], Y[j]), (X[j + 1], Y[j + 1])], fill=(*[int(v) for v in np.clip(col, 0, 255)], 255), width=max(1, int(wd * (1 - .75 * t))))
    d.rectangle([0, h, S, S], fill=(*[int(v) for v in a], 255))
    for i in range(n * 2): x, y = r.uniform(0, S), r.uniform(h, S); f = r.uniform(.5, 1.0); d.line([(x, y), (x + r.normal(0, 14), y - r.uniform(15, 50))], fill=(*[int(v) for v in np.clip((a * .4 + b * .6) * f, 0, 255)], 255), width=3)
    A = np.asarray(im, F32); al = A[..., 3:] / 255; col = (A[..., :3] * al).reshape(T, k, T, k, 3).mean((1, 3)); al = al.reshape(T, k, T, k).mean((1, 3)); col = col / np.maximum(al, 1e-3)[..., None]; ok = al > .02; i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); col = col[tuple(i)]; y = np.arange(T)[:, None] / T; sh = np.broadcast_to(np.where(y < .875, .50 + .50 * smooth(.80, .35, y), .45), (T, T)); return np.dstack([col, np.clip(al * 1.25, 0, 1) * 255]).astype(U8), None, np.dstack([sh, np.full((T, T), .92), np.zeros((T, T))]).astype(F32).__mul__(255).astype(U8)
def fur_mesh(rims, long_=.062, wide=.050, step=.018, rows=((-62, .85), (-22, 1.0), (18, 1.0), (58, .9), (100, .75)), roll=.013, droop=.16, seed=0):
    """rims: [(places along the edge, outwards, forwards, weights per place)]: a roll of closed fur with rows of cards that point all ways. Their normals look nearly the same way: fur glows as a whole."""
    r = np.random.default_rng([seed, 43]); m = Mesh()
    for C, O, D, W in rims:
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; n = max(3, int(d[-1] / step)); q = np.linspace(0, d[-1], n + 1); I = lambda A: np.stack([np.interp(q, d, A[:, i]) for i in range(A.shape[1])], 1); c, o, f, w = I(C), unit(I(O)), unit(I(D)), I(W); t = unit(np.gradient(c, axis=0)); f = unit(f - t * (f * t).sum(1, keepdims=True)); o = unit(o - t * (o * t).sum(1, keepdims=True) - f * (o * f).sum(1, keepdims=True)); a = np.linspace(0, 2 * np.pi, 7); taper = np.minimum(1, np.minimum(np.arange(n + 1), n - np.arange(n + 1)) / 2 + .35); P = c[:, None] + roll * taper[:, None, None] * (np.cos(a)[None, :, None] * o[:, None] + np.sin(a)[None, :, None] * f[:, None]); P[:, -1] = P[:, 0]; X = P.reshape(-1, 3); F = quads(np.arange(len(X)).reshape(P.shape[:2])); U = np.stack(np.broadcast_arrays((np.linspace(0, 1, 7)[None] * .5 + .02), .01 + .10 * ((q / .06)[:, None] % 1)), -1).reshape(-1, 2); N = normals(X, F, weld(X)); k = np.sign(((X - np.repeat(c, 7, 0)) * N).sum()); m.add(X, N * k, F if k > 0 else F[:, ::-1], np.repeat(w, 7, 0), U)
        for i in range(n + 1):
            for deg, l in rows:
                g = np.radians(deg + r.normal(0, 9)); e = unit(np.cos(g) * o[i] + np.sin(g) * f[i] + t[i] * r.normal(0, .16)); L = long_ * l * r.uniform(.82, 1.12) * taper[i]; b = c[i] + e * roll * .3; h = wide / 2 * r.uniform(.9, 1.2); s = unit(t[i] + np.cross(e, t[i]) * r.normal(0, .25)); P = np.array([b + e * L * v + np.array([0, 0, -droop * L * v * v]) + s * h * (1 + .15 * v) * u for v in (0, .5, 1) for u in (-1, 1)]); k = r.integers(4); fl = r.random() < .5; U = np.array([[(k + (.04 + .92 * (1 - u if fl else u))) / 4, .128 + v * .868] for v in (0, .5, 1) for u in (0, 1)]); F = quads(np.arange(6).reshape(3, 2)); nrm_ = unit(o[i] * .30 + e * .40 + f[i] * .62); m.add(P, np.tile(nrm_, (6, 1)), F, np.tile(w[i], (6, 1)), U)
    return m.done()
def fur(rims, colors=('#2b2419', '#75624a', '#c3b08f'), seed=0, mat='fur', **k):
    from garments import Garment
    return Garment(fur_mesh(rims, seed=seed, **k), fur_picture(*colors, seed=seed), mat, 1)
class Down_:
    """Height of what is on top, seen from above."""
    def __init__(s, P, F, res=.002): s.res = res; s.lo = (-.35, -.35); s.D = shadow(P[:, [0, 1]], P[:, 2], F, s.lo, (.35, .45), (res, res), False)
    def at(s, x, y): return tap(s.D, (np.asarray(x) - s.lo[0]) / s.res - .5, (np.asarray(y) - s.lo[1]) / s.res - .5)
NAPE = [(-.010, -.030), (.004, .014), (.030, .000), (.062, .022), (.082, .010), (.094, -.045), (.087, -.115), (.052, -.165), (.010, -.180)]
SIDE = [(-.010, -.030), (.002, .014), (.015, .006), (.032, .014), (.046, .004), (.056, -.014), (.058, -.030), (.052, -.044), (.038, -.054)]
FACE = [(-.008, -.030), (.000, .008), (.006, .006), (.014, .005), (.022, -.004), (.027, -.014), (.028, -.026), (.024, -.036), (.014, -.046)]
def hood_down(L, paint, trim=None, big=1.0, coat=('coat',), base=(-.030, .030, .045), out=0.0, reach=152, lining=None, mat='coathood', T=1024, seed=0, n=48, cords=None, sag=1.0, thick=0):
    """A hood that lies on the back: the edge goes round behind the neck, the empty bag hangs below it. paint(canvas, number): its cloth; lining: what is seen inside; trim: colours of the fur along the edge; cords: colour of the strings."""
    from scipy.interpolate import PchipInterpolator
    k = Neck(L, coat); p = L.p; tr = Trunk(L); hd = tr.W[:, [p.at['Neck'], p.at['Head']]].sum(1); skin_ = np.arange(len(tr.P)) < len(p.P); near_ = ((hd > .25) & skin_)[tr.F].any(1) | (tr.P[tr.F][:, :, 2].max(1) > k.z + .035); top, back = Down_(tr.P, tr.F[~near_]), tr.back; s = np.linspace(-1, 1, n + 1); a = 180 + s * reach; r0 = np.array([np.nanmedian(k.cout.at(x, np.linspace(k.z - .01, k.z + .03, 9))) if k.has else np.nan for x in a]); r0 = np.where(np.isfinite(r0), r0, np.nan); i = np.arange(n + 1); ok = np.isfinite(r0); r0 = np.interp(i, i[ok], r0[ok]) if ok.any() else np.full(n + 1, .095); r0 = nd.gaussian_filter1d(np.clip(r0, .075, .125), 3, mode='nearest') + out; q = np.abs(s); wf, wn = smooth(.55, 1, q), smooth(.62, .05, q); ws = 1 - wf - np.minimum(wn, 1 - wf); wn = 1 - wf - ws
    A = np.array(NAPE)[None] * wn[:, None, None] * np.array([big, big * sag]) + np.array(SIDE)[None] * ws[:, None, None] * big + np.array(FACE)[None] * wf[:, None, None]; z0 = k.z + base[0] * wf + base[1] * ws + base[2] * wn; t = np.linspace(0, 8, 21); A = PchipInterpolator(np.arange(9), A, axis=1)(t)
    e = smooth(.64, 1, q) * (mat == 'hood'); zz = np.linspace(k.z - .07, k.z + .01, 9); rb = np.array([np.nanmax(np.r_[.05, k.body.at(x, zz)]) for x in a]) + .006; rc = np.array([np.nanmin(np.r_[9, k.cin.at(x, zz)]) if k.has else 9 for x in a]) - .007; rc = nd.gaussian_filter1d(np.maximum(rb, np.minimum(rc, rb + .03)), 2, mode='nearest'); r0 = r0 * (1 - e) + rc * e; z0 = z0 - .055 * e; A = A * np.stack([1 - .85 * e, 1 - .5 * e], 1)[:, None]      # the hood of a sweater under a jacket: its two front edges run down inside the collar
    R = r0[:, None] + A[..., 0]; Z = z0[:, None] + A[..., 1]; f = ridges(np.clip(t - 4.2, 0, 9)[None] * .62 + .40 * wobble(n + 1, seed, 4, False)[:, None] + .15) - .5; m = smooth(3.9, 4.8, t) * smooth(8, 7, t); amp = (.011 * wn + .005 * ws + .003 * wf)[:, None] * big; R = R + f * m * amp; Z = Z - f * m * amp * .5 + (.004 * wobble(n + 1, seed + 1, 5, False) * (1 - wf))[:, None] * smooth(1, 3, t); g = np.radians(a)[:, None]; P = np.stack([np.sin(g) * R, k.y - np.cos(g) * R, Z], -1)
    for _ in range(2):
        up, bk = top.at(P[..., 0], P[..., 1]) + .006 - P[..., 2], back.at(P[..., 0], P[..., 2]) + .007 - P[..., 1]; inn = (np.nan_to_num(up, nan=-1) > 0) & (np.nan_to_num(bk, nan=-1) > 0); u = np.where(inn & (up <= bk), up, 0); b = np.where(inn & (bk < up), bk, 0); u, b = [nd.gaussian_filter(nd.maximum_filter(v, 3), 1.0) * (1 - smooth(.25, .7, e))[:, None] for v in (u, b)]; P[..., 2] += u; P[..., 1] += b
    P = P.transpose(1, 0, 2)[::-1]; W = from_body(L, P.reshape(-1, 3), quads(np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])), 14); th = Things(T); th.net('hood', P, W); rim_row = 20 - int(np.argmin(np.abs(t - 3))); 
    if cords: 
        th.chart('cord', .008, .06)
        def strings(m_, C_):
            for sd in (1, -1):
                j = round(n * .13) if sd > 0 else n - round(n * .13); b0 = P[rim_row - 3, j]; ln = .17 + .02 * sd; v = np.linspace(0, 1, 8); X = np.stack([np.full(8, b0[0] * .72), np.full(8, b0[1]), b0[2] - v * ln], 1); fy = fill(np.fmin(k.fb.D, k.fc.D) if k.has else k.fb.D); X[:, 1] = np.minimum(k.fb.at(X[:, 0], X[:, 2], fy) - .005, 9); X[0] = [b0[0] * .8, b0[1] + (k.y - b0[1]) * .2, b0[2]]; Q = tube_net(X, .0026, 6, (1, 0, 0)); x = Q.reshape(-1, 3); F = quads(np.arange(len(x)).reshape(Q.shape[:2])); N = normals(x, F, weld(x)); kk = np.sign(((x - np.repeat(X, 7, 0)) * N).sum()); U = np.stack(np.broadcast_arrays(np.linspace(.001, .007, 7)[None], (v * .055 + .002)[:, None]), -1).reshape(-1, 2); m_.add(x, N * kk, F if kk > 0 else F[:, ::-1], from_body(L, x), C_['cord'].uv(U))
        th.add(strings)
    C = th.paint(); c = C['hood']; paint(c, seed); v = c.lines['left'][::-1][:, 1]; vr = v[rim_row]; inn = smooth(vr + .004, vr + .010, c.V)
    if lining: keep = c.color.copy(), c.height.copy(), c.rough.copy(); lining(c, seed + 1); c.color[:] = mix(keep[0], c.color, inn); c.height[:] = keep[1] * (1 - inn) + c.height * inn; c.rough[:] = keep[2] * (1 - inn) + c.rough * inn
    u0, u1 = c.lo[0], c.hi[0]; [stitch(c, [(u0, vr + o), (u1, vr + o)]) for o in (-.022, -.004)]; c.height += .0010 * (smooth(vr - .024, vr - .022, c.V) * smooth(vr + .008, vr, c.V)); mid = (u0 + u1) / 2; [seam(c, [(mid + o, c.lo[1]), (mid + o * .8, vr - .02)], deep=.0008) for o in (-.045, .045)]
    if cords: q = C['cord']; q.color[:] = hexa(cords) * (.8 + .2 * ridges((q.U + q.V) / .003))[..., None]; q.height += .0006 * ridges((q.U + q.V) / .003)
    th.shade([(tr.P, tr.F)]); finish_shade(c, .25); out_ = [th.done(mat)]
    if trim: C_ = P[rim_row]; O = np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a)), 0 * a], 1); out_.append(fur([(C_, O * .55 + [0, 0, .85], O * .85 - np.array([0, 0, .5]), W.reshape(P.shape[0], P.shape[1], -1)[rim_row])], trim, seed, **({} if big >= 1 else dict(long_=.05))))
    return out_
def hood_up(L, paint, trim=None, room=.027, coat=('coat',), lining=None, mat='coathood', T=1024, seed=0, n=52, face=(46, .140), shut=22, crown=.012, open_top=44, full=.009):
    """The hood over the head, open to the face. face: (half the opening in degrees, how far its edge stands off the axis); shut: the same under the chin."""
    k = Neck(L, coat); p = L.p; X, F, e = scalp(L); op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); hd = p.BI[np.arange(len(p.P)), p.BW.argmax(1)] == p.at['Head']; FF = p.F[hd[p.F].all(1)]; PP = X; tr = Trunk(L); nk = (tr.W[:, [p.at['Neck'], p.at['Head']]].sum(1) > .25) & (np.arange(len(tr.P)) < len(p.P))
    for q in L.parts:
        if q[0] in ('hat',): FF = np.concatenate([FF, q[3] + len(PP)]); PP = np.concatenate([PP, q[1]])
    y = float(e[1]) + .092; z1 = float(e[2]) + .015; c = np.array([0, y, z1]); B = Ball(PP, FF, c).close(18, 14).soft(9, 8); Rd = Round(PP, np.concatenate([FF, p.F[~op & (X[p.F][:, :, 2].min(1) > k.z - .06)]]), y, k.z - .06, z1 + .02, reach=.24); Rc = None
    if k.has: cf = k.cF[(k.cX[k.cF][:, :, 2].min(1) > k.z - .012) & (np.hypot(k.cX[:, 0], k.cX[:, 1] - y)[k.cF].max(1) < .175)]; Rc = Round(k.cX, cf, y, k.z - .06, z1 + .02) if len(cf) else None      # a standing collar stays inside the hood
    if Rc: Rd.R = np.fmax(Rd.R, Rc.R)
    Rd.fill(); Rd.soft(8, .010); s = np.linspace(-1, 1, n + 1); lowz = np.linspace(0, 1, 11); el = np.linspace(0, 90, 11)[1:]; rows = []; zb = k.z - .020; W = []
    def edge(v): return np.interp(v, [0, .30, .55, 1, 1 + open_top * .5 / 90, 1 + open_top * .85 / 90, 1 + open_top / 90], [shut, face[0] * .86, face[0], face[0] * 1.02, face[0] * .86, face[0] * .45, 0])
    rp = None
    for i, v in list(enumerate(lowz))[::-1]:
        w = edge(v); a = 180 + s * (180 - w); z = zb + (z1 - zb) * v; R = Rd.at(a, np.full(n + 1, z)) + room; R = np.maximum(R, rp - .09 * (z1 - zb) / 10) if rp is not None else R; rp = R if rp is None else np.interp(s, s, R); g = np.minimum(1, (1 - np.abs(s)) * (180 - w) / 42); r_e = np.interp(v, [0, .35, 1], [.098, face[1] * .93, face[1]]); q = Rc.at(np.array([w, -w]), np.array([z, z])) if Rc else np.zeros(2); r_e = max(r_e, *(np.nan_to_num(q) + .009)); R = R + full * np.exp(-((v - .38) / .30) ** 2) * smooth(70, 150, np.abs((a + 180) % 360 - 180)); R2 = r_e + (np.maximum(R, 0) - r_e) * smooth(0, 1, g); rows.append((a, R2, z, v))
    rows = rows[::-1]; near_ = nk[tr.F].any(1) | (tr.P[tr.F][:, :, 2].max(1) > k.z + .035); low = Down_(tr.P, tr.F[~near_]); A0 = rows[0][0]                # sewn to the coat all round the foot of the collar, from there it opens out round the head
    r0 = np.array([np.nanmedian(k.cout.at(x, np.linspace(k.z - .01, k.z + .03, 9))) if k.has and np.isfinite(k.cout.at(x, np.linspace(k.z - .01, k.z + .03, 9))).any() else np.nan for x in A0]); i = np.arange(n + 1); ok = np.isfinite(r0); r0 = np.interp(i, i[ok], r0[ok]) if ok.any() else np.full(n + 1, .092); r0 = nd.gaussian_filter1d(np.clip(r0, .072, np.interp(np.abs((A0 + 180) % 360 - 180), [30, 60, 130, 160], [.118, .096, .096, .112])), 4, mode='nearest') + .006
    foot = lambda r: low.at(np.sin(np.radians(A0)) * r, k.y - np.cos(np.radians(A0)) * r); rs = np.linspace(.066, .124, 30); H = np.stack([foot(np.full(n + 1, r)) for r in rs], 1); fits = np.isfinite(H) & (H > zb - .020) & (rs[None] <= r0[:, None] + .001); j = np.where(fits.any(1), fits.shape[1] - 1 - fits[:, ::-1].argmax(1), 0)
    r0 = nd.gaussian_filter1d(np.where(fits.any(1), rs[j], np.minimum(r0, .088)), 3, mode='nearest'); z0 = nd.gaussian_filter1d(np.where(fits.any(1), H[np.arange(n + 1), j], zb - .012), 4, mode='nearest'); z0 = np.clip(z0, zb - .025, zb + .035) - .006; P = []
    for a, R, z, v in rows:
        t = smooth(0, .48, v); r = np.hypot(np.sin(np.radians(a)) * r0, (k.y - np.cos(np.radians(a)) * r0) - y); r = r + (R - r) * t; q = Rc.at(a, np.full(n + 1, z)) if Rc else np.full(n + 1, np.nan); r = np.maximum(r, np.where(np.isfinite(q), np.minimum(q, r0 + .012 + .05 * v) + .005, 0)) if v > .06 else r; P.append(np.stack([np.sin(np.radians(a)) * r, y - np.cos(np.radians(a)) * r, z + (z0 - zb) * np.clip(1 - v / .45, 0, 1) ** 1.2], 1))
    for q in el: w = edge(1 + q / 90); a = 180 + s * (180 - w); R = B.at(a, np.full(n + 1, q)) + room + crown * np.sin(np.radians(q)); g = np.minimum(1, (1 - np.abs(s)) * (180 - w) / 42); f = smooth(0, 1, g); r_e = np.interp(q, [0, open_top], [face[1], face[1] * 1.02]) if q < open_top + 8 else None; R = R if r_e is None else np.maximum(r_e + (R - r_e) * f, R * f); P.append(B.place(a, np.full(n + 1, q), R))
    P = np.stack(P)
    N = normals(P.reshape(-1, 3), quads(np.arange(P.shape[0] * (n + 1)).reshape(P.shape[:2]))).reshape(P.shape); v = np.arange(len(P)) / (len(P) - 1); lo_ = (smooth(.42, .12, v) * smooth(0, .10, v))[:, None]; w2 = wobble(n + 1, seed, 5, False); P += N * ((ridges(v[:, None] * 8 + .9 * w2) - .5) * .010 * lo_ + .004 * np.sin(s * 7 + v[:, None] * 5 + seed) * (1 - lo_) * smooth(1, .6, v)[:, None])[..., None]; P[len(rows) + 7:, 0] = P[len(rows) + 7:, -1] = (P[len(rows) + 7:, 0] + P[len(rows) + 7:, -1]) / 2; P[-1] = P[-1].mean(0)
    x = P.reshape(-1, 3); hw = smooth(k.z + .005, k.z + .085, x[:, 2])[:, None]; W = from_body(L, x, quads(np.arange(len(x)).reshape(P.shape[:2])), 10) * (1 - hw) + bones(p, Head=1) * hw; th = Things(T); th.net('hood', P, W, both=.004); C = th.paint(); q = C['hood']; paint(q, seed); [stitch(q, q.lines[e_] + [o, 0]) for e_, o in (('left', .022), ('right', -.022))]; mid = (q.lo[0] + q.hi[0]) / 2; [seam(q, [(mid + o, q.lo[1]), (mid + o, q.hi[1])], deep=.0008) for o in (-.05, .05)]; th.shade([(PP, FF), (tr.P, tr.F)]); finish_shade(q, .25); out = [th.done(mat)]
    if trim:
        m = len(rows) + int(np.searchsorted(el, open_top)) + 1; E = np.concatenate([P[2:m, 0], P[2:m, -1][::-1]]); We = W.reshape(P.shape[0], P.shape[1], -1); We = np.concatenate([We[2:m, 0], We[2:m, -1][::-1]]); mid_ = np.array([0, E[:, 1].mean(), (E[:, 2].min() + E[:, 2].max()) / 2]); O = E - mid_; O[:, 1] = 0; out.append(fur([(E, unit(O) + [0, .1, 0], np.tile([0, -1.0, 0], (len(E), 1)), We)], trim, seed))
    mid = X[p.F].mean(1); hair = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) != 'body']); az = np.abs(np.degrees(np.arctan2(mid[:, 0], -(mid[:, 1] - y)))); out[0].o['hide'] = op & (X[p.F][:, :, 2].min(1) > z1 + .03) | hair & (az > 52) & (mid[:, 2] < k.z + .11) & (np.hypot(mid[:, 0], mid[:, 1] - y) > .062); return out      # long hair is inside of it
