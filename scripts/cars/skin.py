"""The far levels of a car. From twenty metres on nobody can count doors and handles any more, but everybody sees when a bonnet is torn or a wheel has corners. So the outside is
photographed from the side, the top, the front and the back into a strip beside the car's pictures (paint left out, seats seen through the windows), and laid on one closed skin of a few hundred to a few thousand triangles.
Wheels are discs with the picture of the real one. What the three layers hold there: colour + shade | roughness, share of lamp | share of paint, share of glass."""
from mesh import *
from scipy.ndimage import distance_transform_edt, grey_closing, uniform_filter

STRIP = 1024  # as wide as half a picture of 2048
SKIN = 14
def place(want, W, H, gap=8):
    """Finds room for rectangles [(w, h)] -> [(x, y, turned)] or None: the largest first, always into the hole it fits best."""
    free = [(0, 0, W, H)]; out = [None] * len(want)
    for i in sorted(range(len(want)), key=lambda i: -want[i][0] * want[i][1]):
        best = None; w0, h0 = want[i][0] + gap, want[i][1] + gap
        for k, (x, y, w, h) in enumerate(free):
            for t, (a, b) in enumerate(((w0, h0), (h0, w0))):
                if a <= w and b <= h and (best is None or min(w - a, h - b) < best[0]): best = (min(w - a, h - b), k, t, a, b)
        if best is None: return None
        _, k, t, a, b = best; x, y, w, h = free.pop(k); out[i] = (x + gap // 2, y + gap // 2, t); r = [(x + a, y, w - a, b), (x, y + b, w, h - b)] if (w - a) * h < w * (h - b) else [(x + a, y, w - a, h), (x, y + b, a, h - b)]; free += [f for f in r if f[2] > 12 and f[3] > 12]
    return out
class Chart:
    """One view: which way it looks, what it covers (lo, hi in metres), where it lies in the strip. at(P) -> place in the pictures, in pixels of the whole sheet."""
    AX = dict(side=(0, 2, 1, 1), top=(0, 1, 2, 1), front=(1, 2, 0, 1), back=(1, 2, 0, -1), wheel=(0, 2, 1, 1))  # across, down, along, from which end
    def __init__(s, kind, lo, hi, scale): s.kind, s.lo, s.hi, s.s = kind, np.array(lo, float), np.array(hi, float), scale; s.a, s.b, s.d, s.sgn = Chart.AX[kind]; s.w, s.h = (int(np.ceil((s.hi[k] - s.lo[k]) * scale)) for k in (s.a, s.b))
    def put(s, x, y, t, x0): s.x, s.y, s.t = x + x0, y, t; return s
    def at(s, P):
        u = np.clip((P[..., s.a] - s.lo[s.a]) * s.s, .5, s.w - .5); v = np.clip((s.hi[s.b] - P[..., s.b]) * s.s, .5, s.h - .5); return np.stack([s.x + v, s.y + u], -1) if s.t else np.stack([s.x + u, s.y + v], -1)
    def local(s, P): return np.clip(((P[..., s.a] - s.lo[s.a]) * s.s).astype(int), 0, s.w - 1), np.clip(((s.hi[s.b] - P[..., s.b]) * s.s).astype(int), 0, s.h - 1)
    def rays(s, ss=2):
        """Where the rays of its pixels start, all of one direction."""
        u = s.lo[s.a] + (np.arange(s.w * ss) + .5) / (s.s * ss); v = s.hi[s.b] - (np.arange(s.h * ss) + .5) / (s.s * ss); V, U = np.meshgrid(v, u, indexing='ij'); o = np.zeros((V.size, 3)); o[:, s.a] = U.ravel(); o[:, s.b] = V.ravel(); o[:, s.d] = (s.hi if s.sgn > 0 else s.lo)[s.d] + s.sgn * .3; d = np.zeros((V.size, 3)); d[:, s.d] = -s.sgn; return o, d
    def lay(s, layer, A, ok, ss=2):
        """Averages the samples of a pixel, fills what no ray has met from its neighbours, writes it into a layer."""
        n = A.shape[1]; w = ok.reshape(s.h, ss, s.w, ss).sum((1, 3)).astype(float); a = (A * ok[:, None]).reshape(s.h, ss, s.w, ss, n).sum((1, 3)) / np.maximum(w, 1)[..., None]; bad = w < 1
        if bad.any() and not bad.all(): ix = distance_transform_edt(bad, return_distances=False, return_indices=True); a = a[tuple(ix)]
        a = np.pad(a, ((3, 3), (3, 3), (0, 0)), mode='edge'); a = a.transpose(1, 0, 2) if s.t else a; H, W = a.shape[:2]; layer[s.y - 3:s.y - 3 + H, s.x - 3:s.x - 3 + W] = np.clip(np.round(a), 0, 255)
def sample(q, i, uv, src, size):
    """Colour and numbers of the pictures where a ray has met triangle i."""
    a, e = uv[:, :1], uv[:, 1:]; mix = lambda A: A[i, 0] * (1 - a - e) + A[i, 1] * a + A[i, 2] * e; t = mix(q.UV); t = t - np.floor(t + 1e-9); x = np.clip((t[:, 0] * size).astype(int), 0, size - 1) + q.tex[i].astype(int) * size; y = np.clip((t[:, 1] * size).astype(int), 0, size - 1); R = [L[y, x].astype(float) for L in src]
    if 'part' in q.k:  # rubber is dark and grey, whatever the picture says
        t = q.part[i].astype(int) == 3
        if t.any(): c = (R[0][t, :3] / 255) ** 2.2; g = c.mean(1, keepdims=True); c = (g * .75 + c * .25) / (1 + g / .06); R[0][t, :3] = 255 * c ** (1 / 2.2)
    return R, mix
RED, AMBER = (118, 6, 8), (150, 62, 8)
def photograph(q, lit, charts, src, size, PART, rear='red', dark=(9, 9, 10)):
    """Fills the charts. q: the whole car with shade in q.sh; what stands off the body (mirrors, wheels, plates, lamp patches, the lamp on the roof) is left out of the body's views."""
    p = q.part.astype(int); see = np.isin(p, [PART['glass'], PART['lens']]); body = ~np.isin(p, [PART[k] for k in ('plate_front', 'plate_rear', 'roof', 'lamp')]) & (q.wheel == 0) & ~q.off; full, clear = Bvh(q.P, ~body), Bvh(q.P, ~body | see); L = None if lit is None else Bvh(lit.P); srgb = lambda c: 255 * (np.clip(c, 0, 1) ** (1 / 2.2)); lin = lambda c: (c / 255) ** 2.2
    def look(c, o, d):
        T, i, uv = full.hit(o, d, 60); ok = i >= 0; i0 = np.maximum(i, 0); g = p[i0]; S, mix = sample(q, i0, uv, src, size); sh = (q.sh[i0, 0] * (1 - uv[:, 0] - uv[:, 1]) + q.sh[i0, 1] * uv[:, 0] + q.sh[i0, 2] * uv[:, 1]); col, rough, metal = S[0][:, :3], S[2][:, 0], S[2][:, 3]
        flat = np.isin(g, [PART['paint']]); m = metal > 128; col[m] *= .78; rough[m] = np.minimum(rough[m], 45); rough[~m] = np.maximum(rough[~m], 85); col[flat] = 0; rough[flat] = 90; dim = q.k['tone'][i0]; k = (dim > 0) & (col.mean(1) < 150); col[k] *= dim[k][:, None]; rough[k] = 120; k = g == PART['second']; col[k] = dark; rough[k] = 70; k = g == PART['mirror']; col[k] = 150; k = g == PART['under']; col[k] = 14
        T2, j, uv2 = clear.hit(o, d, 60); j0 = np.maximum(j, 0); S2, _ = sample(q, j0, uv2, src, size); sh2 = (q.sh[j0, 0] * (1 - uv2[:, 0] - uv2[:, 1]) + q.sh[j0, 1] * uv2[:, 0] + q.sh[j0, 2] * uv2[:, 1]); far = lin(S2[0][:, :3]); far = np.where((np.isin(q.lamp[j0], [8, 9]) & (S2[2][:, 3] > 128))[:, None], np.maximum(far, .40), far); far[np.isin(p[j0], [PART['paint']])] = .25; far = far * sh2[:, None] * (j >= 0)[:, None]
        gl, le = (g == PART['glass']) & ok, (g == PART['lens']) & ok; col[gl] = srgb(far[gl]); sh[gl] = 1; rough[gl] = 12
        if le.any():
            f = np.full(len(o), 0 if c.kind == 'front' else 1); x = o[:, 0] - (0 if c.kind != 'side' else 0); f = np.where(o[:, 0] + d[:, 0] * T > 0, 0, 1)
            if L is not None: T3, m, _ = L.hit(o, d, 60); near = (m >= 0) & (np.abs(T3 - T) < .09); f = np.where(near, lit.lamp[np.maximum(m, 0)].astype(int), f)
            back = (o[:, 0] + d[:, 0] * T) < 0; tint = np.ones((len(o), 3)); base = np.zeros((len(o), 3)); red = back & np.isin(f, [1, 2]) | (back & np.isin(f, [3, 4]) & (rear == 'red')); amb = np.isin(f, [3, 4]) & ~red; tint[red] = (.75, .035, .03); base[red] = lin(np.array(RED, float)) * .55; tint[amb] = (.9, .42, .06); base[amb] = lin(np.array(AMBER, float)) * .5; wh = ~red & ~amb; base[wh] = .03; col[le] = srgb((far * 1.1 * tint + base)[le]); sh[le] = 1; rough[le] = 14
        n = norm(mix(q.N)); n[(n @ d[0]) > 0] *= -1; return [v.astype(np.float32) for v in (col, sh, rough, n)] + [le, flat, gl, ok]
    for c in charts:
        if c.kind == 'wheel': continue
        o, d = c.rays(); col, sh, rough, n, le, flat, gl, ok = (np.concatenate(v) for v in zip(*[look(c, o[k:k + 24000], d[k:k + 24000]) for k in range(0, len(o), 24000)])); del o, d  # in pieces: a whole view at once takes a gigabyte
        keep = lambda A: A.reshape(c.h, 2, c.w, 2, -1).sum((1, 3)); w = keep(ok.astype(float)[:, None]); c.seen = w[..., 0] > 0; r = max(3, int(.075 * c.s) | 1); nn = uniform_filter(uniform_filter(keep(n * ok[:, None]), (r, r, 0)), (r, r, 0)); c.slope = norm(nn); c.panes = keep((gl * 1.)[:, None])[..., 0] / 4  # soft slopes: a few hundred corners cannot carry every crease
        c.lay(src[0], np.c_[col, sh * 255], ok); c.lay(src[1], np.c_[np.repeat(rough[:, None], 3, 1), le * 255.], ok); c.lay(src[2], np.c_[np.repeat(flat[:, None] * 255., 3, 1), gl * 255.], ok)
def wheel_view(q, c, src, size, hub):
    """The picture of one wheel from its side, with its slopes; also how deep it is from the rim to the hub -> [(share of the radius, metres behind the outermost point)]."""
    s = q.cut((q.wheel > 0) & (q.C[:, 0] > 0) & (q.C[:, 1] > 0)); o, d = c.rays(); T, i, uv = Bvh(s.P).hit(o, d, 5); ok = i >= 0; i0 = np.maximum(i, 0); f4 = lambda i, uv: (lambda S, mix: [S[0].astype(np.float32), S[2].astype(np.float32), norm(mix(s.N)).astype(np.float32)])(*sample(s, i, uv, src, size)); S0, S2, n = (np.concatenate(v) for v in zip(*[f4(i0[k:k + 90000], uv[k:k + 90000]) for k in range(0, len(i0), 90000)])); n[n[:, 1] < 0] *= -1; sh = s.sh[i0, 0] * (1 - uv[:, 0] - uv[:, 1]) + s.sh[i0, 1] * uv[:, 0] + s.sh[i0, 2] * uv[:, 1]; r = np.hypot(o[:, 0] - hub[0], o[:, 2] - hub[2]); R = (c.hi[0] - c.lo[0]) / 2 / 1.01; ok &= r < R * 1.03
    G, a = Bvh(s.P), None; tn = np.c_[n[:, 0], -n[:, 2]] * .8; c.lay(src[0], np.c_[S0[:, :3], np.minimum(sh * 255, 255)], ok); f = lambda v: v * 127.5 + 127.5; U, V = (f(tn[:, 1]), f(tn[:, 0])) if c.t else (f(tn[:, 0]), f(tn[:, 1])); c.lay(src[1], np.c_[np.repeat(U[:, None], 3, 1), V], ok); c.lay(src[2], S2[:, [0, 1, 2, 3]], ok)
    y = o[:, 1] + d[:, 1] * T; top = np.quantile(y[ok], .995); return R, top, [(k, float(top - np.median(y[ok & (abs(r / R - k) < .03)]))) for k in (.96, .86, .70, .62, .40, .0)]
def disc(hub, side, R, out, wide, prof, c, home, n, few=False):
    """A wheel of n corners; home: the hub of the wheel that sat for the picture. -> triangles, normals, place in the picture, True where it is tread"""
    pr = [(.0, prof[-1][1]), (.42, prof[4][1]), (.63, prof[3][1]), (.72, prof[2][1]), (.88, prof[1][1]), (.985, prof[0][1] + .006)]; pr = [pr[0], pr[5]] if few else pr; a = np.arange(n + 1) / n * 2 * np.pi; V, N, T, K = [], [], [], []
    def ring(k, y, ny, nr): i = len(V); r = R * k; [V.append((hub[0] + np.cos(t) * r, side * (out - y), hub[2] + np.sin(t) * r)) or N.append((np.cos(t) * nr, side * ny, np.sin(t) * nr)) for t in a]; return i
    I = [ring(k, y, .97, .25 if k > .8 else 0) for k, y in pr]
    for p, r in zip(I[:-1], I[1:]):
        for j in range(n): f = [(p + j, r + j, r + j + 1)] + ([(p + j, r + j + 1, p + j + 1)] if p != I[0] else []); T += f; K += [False] * len(f)
    e = ring(1, prof[0][1] + .02, 0, 1); b = ring(1, wide, 0, 1)
    for j in range(n): T += [(e + j, b + j, b + j + 1), (e + j, b + j + 1, e + j + 1), (I[-1] + j, e + j, e + j + 1), (I[-1] + j, e + j + 1, I[-1] + j + 1)]; K += [True, True, False, False]
    V, N, T = np.array(V, float), norm(np.array(N, float)), np.array(T); T = T if side < 0 else T[:, ::-1]; P = V[T]; f = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); bad = (f * N[T].mean(1)).sum(1) < 0; T[bad] = T[bad][:, ::-1]; P = V[T]; uv = c.at(P - hub + home); K = np.array(K); uv[K] = c.at(np.asarray(home) + [R * .8, 0, .02 * R]); return P, N[T], uv, K
def hull(q, wells, floor, g=.02, close=.10):
    """One closed skin round the parts given: five views measure how far one can go before something is hit, narrow gaps are filled, and between inside and outside a surface is laid (surface nets).
    wells: [(x, z, radius)] of the wheel arches, floor: height of the underside."""
    p = q.P.reshape(-1, 3); lo = p.min(0) - 2.5 * g; lo[2] = floor - 2.5 * g; n = np.ceil((p.max(0) + 2.5 * g - lo) / g).astype(int) + 1; ax = [lo[k] + np.arange(n[k]) * g for k in range(3)]; b = Bvh(q.P); k = max(3, int(round(close / g)) | 1); half = np.abs(p[:, 1]).max()
    def view(a, c, d, s):
        A, C = np.meshgrid(ax[a], ax[c], indexing='ij'); o = np.zeros((A.size, 3)); o[:, a], o[:, c], o[:, d] = A.ravel(), C.ravel(), s * 60; r = np.zeros_like(o); r[:, d] = -s; T, i, _ = b.hit(o, r, 120); h = np.where(i >= 0, 60 - T, -9.).reshape(A.shape); h = grey_closing(np.pad(h, k, constant_values=-9), size=(k, k))[k:-k, k:-k]  # how far out the car reaches there
        if d == 1:
            for x, z, r0 in wells: m = np.hypot(A - x, C - z) < r0; h[m] = np.maximum(h[m], half - .42)
        return h
    L, R, T, Fr, Ba = (view(*v).astype('f4') for v in ((0, 2, 1, 1), (0, 2, 1, -1), (0, 1, 2, 1), (1, 2, 0, 1), (1, 2, 0, -1))); X, Y, Z = (a.astype('f4') for a in np.meshgrid(*ax, indexing='ij', sparse=True)); f = np.full(n, -9, 'f4')
    for a in (lambda: Y - L[:, None, :], lambda: -Y - R[:, None, :], lambda: Z - T[:, :, None], lambda: X - Fr[None], lambda: -X - Ba[None], lambda: np.float32(floor) - Z): np.maximum(f, a(), out=f)
    f[f == 0] = 1e-6; S = f < 0
    C = [f[i:n[0] - 1 + i, j:n[1] - 1 + j, l:n[2] - 1 + l] for i in (0, 1) for j in (0, 1) for l in (0, 1)]; at = lambda i, j, l: C[i * 4 + j * 2 + l]; cnt = np.zeros(C[0].shape, 'f4'); V = np.zeros(C[0].shape + (3,), 'f4')
    for d in range(3):
        for u in (0, 1):
            for v in (0, 1):
                e = [0, 0, 0]; o = [k2 for k2 in range(3) if k2 != d]; e[o[0]], e[o[1]] = u, v; e2 = list(e); e2[d] = 1; A, B = at(*e), at(*e2); m = (A < 0) != (B < 0); t = np.where(m, A / np.where(m, A - B, 1), 0); cnt += m; V[..., d] += t; V[..., o[0]] += m * u; V[..., o[1]] += m * v
    on = cnt > 0; num = np.full(on.shape, -1); num[on] = np.arange(on.sum()); V = lo + g * (np.argwhere(on) + V[on] / cnt[on][:, None]); T3 = []
    for d in range(3):  # each edge of the grid that goes from inside to outside gives a face between the four cells round it
        o = [(d + 1) % 3, (d + 2) % 3]; a = [slice(None)] * 3; a[d] = slice(0, -1); b2 = list(a); b2[d] = slice(1, None); A, B = S[tuple(a)], S[tuple(b2)]; E = np.argwhere(A != B); E = E[(E[:, o[0]] > 0) & (E[:, o[1]] > 0) & (E[:, o[0]] < n[o[0]] - 1) & (E[:, o[1]] < n[o[1]] - 1)]; w = A[tuple(E.T)]; c = []
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)): e = E.copy(); e[:, o[0]] -= u; e[:, o[1]] -= v; c.append(num[tuple(e.T)])
        c = np.stack(c, 1); c[~w] = c[~w][:, ::-1]; T3 += [c[:, [0, 2, 1]], c[:, [0, 3, 2]]]
    T3 = np.concatenate(T3); T3 = T3[(T3 >= 0).all(1)]; f3 = np.cross(V[T3[:, 1]] - V[T3[:, 0]], V[T3[:, 2]] - V[T3[:, 0]]); mid = V.mean(0); flip = ((V[T3].mean(1) - mid) * f3).sum() < 0; return V, T3[:, ::-1] if flip else T3
def which(f):
    """The view that sees a face best: 0 side, 1 top, 2 front, 3 back."""
    a = np.abs(f); return np.where(a[:, 1] * 1.05 >= np.maximum(a[:, 0], a[:, 2]), 0, np.where((a[:, 2] >= a[:, 0]) & (f[:, 2] > 0), 1, np.where(a[:, 0] >= .35, np.where(f[:, 0] > 0, 2, 3), 0)))
def looked(X, k, charts, what):
    """What the views saw at places X, each in its view k."""
    by = {c.kind: c for c in charts}; out = None
    for i, n in enumerate(('side', 'top', 'front', 'back')):
        m = k == i
        if not m.any(): continue
        c = by[n]; u, v = c.local(X[m]); r = getattr(c, what)[v, u].astype(float); out = np.zeros((len(X),) + r.shape[1:]) if out is None else out; out[m] = r
    return out
def steady(X, f, r=.15):
    """The slope of every face, smoothed over the neighbours that look about the same way: it chooses the view, and one crooked face must not take another picture than all those round it."""
    C = X.mean(1); a = np.linalg.norm(np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]), axis=1) + 1e-9; out = np.zeros_like(f)
    for i in range(0, len(f), 400): b = slice(i, i + 400); w = np.exp(-((C[b][:, None] - C[None]) ** 2).sum(-1) / r ** 2) * a * (f[b] @ f.T > .4); out[b] = w @ f
    return norm(out)
def glazed(X, M, f, pane):
    """Windows are smooth: the slope at the corner of a pane is the mean of the panes round about, not that of what stands behind the glass."""
    i = np.flatnonzero(pane); M = M.copy()
    if len(i): F, C = f[i], X[i].mean(1); a = np.linalg.norm(np.cross(X[i][:, 1] - X[i][:, 0], X[i][:, 2] - X[i][:, 0]), axis=1) + 1e-9; d = np.linalg.norm(X[i][:, :, None] - C[None, None], axis=-1); w = np.exp(-(d / .25) ** 2) * a * ((F @ F.T) > .8)[:, None]; M[i] = norm(np.einsum('tcj,jk->tck', w, F) + F[:, None] * 1e-6)
    return M
def shell(q, charts, wells, floor, levels):
    """The skin, thinned: [(places, normals, faces, True where it is a pane)] per level. Slopes come from the car itself, not from the few triangles."""
    V, T = hull(q, wells, floor); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); vn = norm(np.stack([np.bincount(T.ravel(), np.repeat(f[:, k], 3), len(V)) for k in range(3)], 1)); g = looked(V, which(vn), charts, 'panes') > .5
    R = thin(V, g.astype(float)[:, None], [.12], [(0, T.size)], [dict(total=n, groups=[[0, 1, ['Prune', 'Regularize'], 0]], most=.4) for n in levels], T.ravel()); out = []
    for e, (t,) in R:
        t = t.reshape(-1, 3); X = V[t]; f = norm(np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0])); k = which(steady(X, f)); M = np.zeros_like(X)
        for i in range(3):
            n = looked(X[:, i] * .94 + X.mean(1) * .06, k, charts, 'slope'); s = X[:, i, 1] < 0; m = (k == 0) & (f[:, 1] < 0); n[m, 1] *= -1; bad = (n * f).sum(1) < .12; n[bad] = f[bad]; M[:, i] = n
        pane = g[t].mean(1) > .5; out.append((X, glazed(X, norm(M), f, pane), f, pane)); print(f'  skin {len(T)} -> {len(t)} triangles, {e * 1000:.1f} mm, {int(pane.sum())} of glass', flush=True)
    return out
def charted(X, f, charts):
    """Each triangle takes the view that sees it best -> place in the pictures."""
    by = {c.kind: c for c in charts}; s = which(f); uv = np.zeros((len(X), 3, 2))
    for k, n in enumerate(('side', 'top', 'front', 'back')): m = s == k; uv[m] = by[n].at(X[m])
    return uv
