"""From shapes to one picture: every patch is lit (how open, how sharp its edges), painted, turned into colour + normal/roughness/metal, and laid into the atlas."""
import hashlib, inspect, math, os, pickle, sys, time
import numpy as np
from scipy.ndimage import distance_transform_edt, uniform_filter, zoom
import ray, paint
from shape import K, Thing, unit
PAD = 4; PAGE = (4096, 2048); THINGS = {}; BAND = 120000
def thing(den=400, ground=True, **info):
    """Registers a thing. den: texels a metre; info goes to the page: far (where the levels end), cast (which sun maps: 1 near ... 8 far), tall."""
    def f(fn): fn.den, fn.ground, fn.info = den, ground, info; THINGS[fn.__name__] = fn; return fn
    return f
def build(name, charts=None, levels=(0, 1, 2)):
    fn = THINGS[name]; charts = {} if charts is None else charts; o = []
    for l in ((-1,) if fn.info.get('fine') else ()) + tuple(levels): t = Thing(name, l, charts, fn.den); fn(t); o.append(t)
    return charts, {t.L: t for t in o}

def lay(c, tree, decals, ground):
    """One patch → (h, w, 4) colour, (h, w, 4) normal, roughness, metal and openness, both bytes."""
    W, H = c.px; w, h = W + 2 * PAD, H + 2 * PAD; k = np.array([W / c.w, H / c.h]); uv = np.concatenate(c.uv).astype(np.float32); P, N = np.concatenate(c.P), np.concatenate(c.N); e1, e2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; u1, u2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
    T = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / det; B = (e2 * u1[:, :1] - e1 * u2[:, :1]) / det; A = np.concatenate([P, N, np.repeat(T[:, None], 3, 1), np.repeat(B[:, None], 3, 1)], -1); O, M = ray.raster(uv * k + PAD, A, w, h)
    if not M.any(): O[:] = A[0, 0]; M[:] = True
    away = None
    if not M.all(): away, (iy, ix) = distance_transform_edt(~M, return_indices=True); O = O[iy, ix]
    N0 = unit(O[..., 3:6]); fine = None
    if c.fine:
        fu, fP, fN = (np.concatenate([f[i] for f in c.fine]) for i in range(3)); Q, m2 = ray.raster(fu.astype(np.float32) * k + PAD, np.concatenate([fP, fN], -1), w, h)
        if not m2.all(): iy, ix = distance_transform_edt(~m2, return_distances=False, return_indices=True); Q = Q[iy, ix]
        T = unit(O[..., 6:9] - N0 * (O[..., 6:9] * N0).sum(-1, keepdims=True)); B = unit(O[..., 9:12] - N0 * (O[..., 9:12] * N0).sum(-1, keepdims=True)); Nf = unit(Q[..., 3:6]); dn = (Nf * N0).sum(-1); g = paint.step(.05, .45, dn); fine = np.stack([(Nf * T).sum(-1) * g, (Nf * B).sum(-1) * g, np.maximum(.15, dn) * g + 1 - g], -1).astype(np.float32); fine = np.stack([uniform_filter(fine[..., i], 3, mode='nearest') for i in range(3)], -1)  # where a fold hides behind another one the plain surface is kept
    P, N = O[..., :3], N0
    # light that reaches it and corners that stick out, on every third texel
    q = 3 if W * H > 3000 else 1; Pq, Nq = P[::q, ::q].reshape(-1, 3), N[::q, ::q].reshape(-1, 3); shp = P[::q, ::q].shape[:2]; big = lambda a: np.clip(a if q == 1 else zoom(a, (h / shp[0], w / shp[1]), order=1, grid_mode=True, mode='nearest')[:h, :w], 0, 1)
    ao = big(tree.open(Pq, Nq, 28, c.args.get('reach', .35), .0015, 1, 0 if ground else None).reshape(shp)); eg = c.args.get('edge', .010)
    if c.args.get('rim'): d = distance_transform_edt(M) / k[0]; edge = paint.step(c.args['rim'], 0, d)
    else: edge = big(np.clip((1 - tree.open(Pq, Nq, 20, eg, .0004, -1, None, False).reshape(shp)) * 2.1, 0, 1)) if eg else np.zeros((h, w), np.float32)
    ss, tt = np.meshgrid((np.arange(w) + .5 - PAD) / k[0], (np.arange(h) + .5 - PAD) / k[1]); out = [np.empty((h * w, n), np.float32) for n in (3, 1, 1, 1, 1, 1, 1)]; fl = lambda a: a.reshape(h * w, -1) if a.ndim > 2 else a.reshape(-1); f = [fl(a) for a in (P, N, ss, tt, ao, edge)]
    lo, hi = P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0); use = []
    for d in decals:
        what, at, r, u, n, dw, dh, deep, on, kw = d; R = math.hypot(dw, dh) / 2 + deep
        if (at + R < lo).any() or (at - R > hi).any() or (on and not any(x in c.key for x in ([on] if isinstance(on, str) else on))): continue
        use.append(d)
    step_ = max(w, BAND)
    for a in range(0, h * w, step_):
        s = slice(a, a + step_); x = paint.Ctx(*(v[s].astype(np.float32) if v.dtype != np.float32 else v[s] for v in f), c.no, 1 / k[0], c.w, c.h); paint.MAT[c.mat](x, **{q2: v for q2, v in c.args.items() if q2[0] != '_' and q2 not in ('edge', 'rim', 'reach', 'once', 'flat')})
        for what, at, r, u, n, dw, dh, deep, on, kw in use:
            d = x.P - at; X, Y, Z = d @ r, d @ u, d @ n; i = np.flatnonzero((np.abs(X) < dw / 2) & (np.abs(Y) < dh / 2) & (np.abs(Z) < deep) & (x.N @ n > .3))
            if len(i): p = x.pick(i); paint.MARK[what](p, X[i], Y[i], dw, dh, **kw); p.back()
        for o, v in zip(out, (x.col, x.rough, x.metal, x.hgt, x.alpha, x.wear, x.ao)): o[s] = v.reshape(len(v), -1)
        if a == 0: moved = x.ao is not None
    col, rough, metal, hgt, alpha, wear, ao = (o.reshape(h, w, -1) if o.shape[1] > 1 else o.reshape(h, w) for o in out); gy, gx = np.gradient(hgt); sx, sy = np.clip(-gx * k[0], -1.4, 1.4), np.clip(-gy * k[1], -1.4, 1.4); n = np.stack([sx, sy, np.ones_like(sx)], -1)
    if fine is not None: n = np.stack([fine[..., 0] + sx * fine[..., 2], fine[..., 1] + sy * fine[..., 2], fine[..., 2]], -1)
    n = unit(n); cav = np.clip(1 + (hgt - blur(hgt, 3)) * k[0] * .8, .55, 1.12)[..., None]; a4 = alpha if c.layer != 'solid' else np.clip(wear, 0, 1) * .72; ao = np.clip(ao * cav[..., 0], 0, 1) ** .9; mo = np.where(metal > .5, .58 + .42 * ao, .42 * ao); b = lambda v: np.clip(np.rint(v * 255), 0, 255).astype(np.uint8)
    if c.mat == 'shade': cav[:] = 1
    return b(np.concatenate([paint.srgb(np.clip(col * cav, 0, 1)), a4[..., None]], -1)), b(np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(rough, .03, 1), mo], -1))
def blur(a, r):
    return uniform_filter(uniform_filter(a, 2 * r + 1, mode='nearest'), 2 * r + 1, mode='nearest')

def bake(name, force=False, quiet=False):
    """All patches of a thing, kept in the work folder until its source changes."""
    fn = THINGS[name]; src = inspect.getsource(fn) + ''.join(inspect.getsource(getattr(sys.modules[fn.__module__], d)) for d in fn.info.get('uses', '').split()); tag = hashlib.md5(f'{src}{fn.den}{K}'.encode()).hexdigest()[:12]; f = os.path.join(ray.WORK, f'{name}.pkl')
    if not force and os.path.exists(f):
        d = pickle.load(open(f, 'rb'))
        if d['tag'] == tag: return d
    t0 = time.time(); paint._a.clear(); charts, L = build(name); g = L.get(-1) or L[0]; solid = [F for F, (l, _) in zip(L[0].F, L[0].layers) if l == 'solid']; P = np.concatenate(L[0].P) if L[0].P else np.zeros((3, 3)); tree = ray.Tree(P, np.concatenate(solid) if solid else np.zeros((0, 3), int)); tiles = {}
    for k, c in charts.items():
        if c.uv: tiles[k] = lay(c, tree, L[0].decals, fn.ground)
        elif c.fine: raise SystemExit(f'{k} has a fine shape only')
    d = {'tag': tag, 'tiles': tiles, 'px': sum(a.shape[0] * a.shape[1] for a, _ in tiles.values())}; pickle.dump(d, open(f, 'wb'), 4)
    if not quiet: print(f'{name}: {[sum(len(F) for F in t.F) for l, t in L.items() if l >= 0]} triangles, {len(tiles)} patches, {d["px"] / 1e3:.0f} k texels, {time.time() - t0:.1f} s', flush=True)
    return d

def pack(sizes, W, H):
    """Rectangles into a page, highest first, each at the lowest place of the skyline. → places, height used"""
    order = sorted(sizes, key=lambda k: (-sizes[k][1], -sizes[k][0], k)); sky = [(0, 0, W)]; at = {}; top = 0
    for k in order:
        w, h = ((v + 3) // 4 * 4 for v in sizes[k]); best = None
        for i, (x, _, _) in enumerate(sky):
            if x + w > W: break
            y, r, j = 0, w, i
            while r > 0: y = max(y, sky[j][1]); r -= sky[j][2] - (0 if j > i else 0); j += 1
            if y + h <= H and (best is None or (y + h, x) < best[:2]): best = (y + h, x, y)
        if best is None: raise SystemExit(f'the page is full at {k} {sizes[k]}')
        b, x, y = best; at[k] = (x, y); top = max(top, b); new = []
        for (a, z, l) in sky:
            if a + l <= x or a >= x + w: new.append((a, z, l)); continue
            if a < x: new.append((a, z, x - a))
            if a + l > x + w: new.append((x + w, z, a + l - x - w))
        new.append((x, b, w)); new.sort(); sky = []
        for q in new:
            if sky and sky[-1][1] == q[1] and sky[-1][0] + sky[-1][2] == q[0]: sky[-1] = (sky[-1][0], q[1], sky[-1][2] + q[2])
            else: sky.append(q)
    return at, top
def atlas(names, page=PAGE, k=1, force=()):
    """Bakes what is missing and lays it out. → colour, normal, {thing: levels with uv 0..1 of the page}"""
    W, H = page; tiles = {}; full = {}
    for n in names:
        d = bake(n, n in force or 'all' in force)
        for q, v in d['tiles'].items(): tiles.setdefault(q, v)
    at, top = pack({q: (a.shape[1], a.shape[0]) for q, (a, _) in tiles.items()}, W, H); A, C = np.zeros((H, W, 4), np.uint8), np.zeros((H, W, 4), np.uint8); A[..., :3] = 90; C[:] = (128, 128, 180, 100)
    for q, (x, y) in at.items(): a, c = tiles[q]; h, w = a.shape[:2]; A[y:y + h, x:x + w] = a; C[y:y + h, x:x + w] = c
    for n in names:
        charts, L = build(n); full[n] = {}
        for l, t in L.items():
            if l < 0: continue
            if not t.n: full[n][l] = None; continue
            uv = np.concatenate(t.UV); o = np.empty_like(uv); K = np.array(t.K)
            for q in dict.fromkeys(t.K): i = K == q; c = charts[q]; x, y = at[q]; px = c.px; o[i] = (uv[i] * [px[0] / c.w, px[1] / c.h] + PAD + [x, y]) / [W, H]
            full[n][l] = {'P': np.concatenate(t.P), 'N': np.concatenate(t.N), 'uv': o, 'X': np.concatenate(t.X), 'F': np.concatenate(t.F), 'layer': np.concatenate([np.full(m, 'solid cut clear'.split().index(a), np.uint8) for a, m in t.layers])}
    print(f'atlas: {len(at)} patches, {sum(a.size / 4 for a, _ in tiles.values()) / 1e6:.2f} M texels, rows used {top} of {H}', flush=True); return A, C, full
