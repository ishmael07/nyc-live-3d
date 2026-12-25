"""The basic block of coats and jackets: from a dressed person to the outside of the garment and its pattern pieces."""
import numpy as np, scipy.ndimage as nd
from scipy.interpolate import CubicSpline
from kit import *; from hull import *; import tailor
from tailor import piece

ARM = ('UpperArm', 'Forearm', 'Hand', 'Finger')
class Dummy:
    """A person in the pose the pattern is made for (arms held out), as a field of distances; solid parts of head, hair and hands included."""
    def __init__(s, p, arm=36, elbow=10, h=.01, lo=(-.80, -.38, .12), hi=(.80, .38, 1.84), skip=('opacity',), extra=None, **k):
        s.p, s.A = p, pose(p, arm=arm, elbow=elbow, **k); s.X, s.N = skin(p.P, p.BI, p.BW, s.A, p.N); s.g = Grid(lo, hi, h); s.F = p.F[~np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) in skip])]; s.D, T = s.g.band(s.X, s.F); s.S = s.g.solid(s.D)
        dom = p.BI[np.arange(len(p.P)), p.BW.argmax(1)]; isarm = np.array([any(k in b for k in ARM) for b in p.bones])[dom]; far = isarm[s.F].sum(1) >= 2; near = nd.distance_transform_edt(T < 0, return_distances=False, return_indices=True); s.arm = far[T[tuple(near)]]; s.x, s.y, s.z = s.g.xyz()
    def at(s, n): i = s.p.at[n]; return s.A[i][:, :3] @ s.p.J[i] + s.A[i][:, 3]

def slices(g, D, r):
    """Bridges hollows inside every level cut, as cloth does that is stretched round a body: back, breast, between the legs."""
    one = (9.0, g.h, g.h); i = nd.distance_transform_edt(D > 0, sampling=one) <= r; return np.minimum(nd.distance_transform_edt(~i, sampling=one) - nd.distance_transform_edt(i, sampling=one) + r, 1)
def tube(g, P, R, n=40, flatten=None):
    """A bent tube round the curve through P with radii R; returns its field and the curve."""
    k = len(P) - 1; c = CubicSpline(np.arange(k + 1), np.array(P)); t = np.linspace(0, k, n); C, r = c(t), np.interp(t, np.arange(k + 1), R); lo, hi = np.maximum(((C.min(0) - .15 - g.o) / g.h).astype(int), 0), ((C.max(0) + .15 - g.o) / g.h).astype(int) + 1; sl = tuple(slice(lo[k], hi[k]) for k in (2, 1, 0)); q = np.stack([v[sl] for v in g.xyz()], -1).astype(F32); best = np.full(q.shape[:3], 1, F32)
    for j in range(n - 1): a, b = C[j].astype(F32), C[j + 1].astype(F32); d = b - a; u = np.clip(((q - a) @ d) / (d @ d), 0, 1); best = np.minimum(best, np.linalg.norm(q - a - u[..., None] * d, axis=-1) - (r[j] + u * (r[j + 1] - r[j])))
    D = np.full(g.shape, 1, F32); D[sl] = best; return D, c
def table(T, z):
    """[(height, value), ...] -> value at every height, softly in between"""
    T = sorted(T); return np.interp(z, [t[0] for t in T], [t[1] for t in T])

def under(air, xs, zs, else_):
    """Highest place in a frontal section where there is air between trunk and arm."""
    for k in range(len(air) - 1, -1, -1):
        r = np.nonzero(np.diff(air[k].astype(int)))[0]
        if not air[k, 0] and len(r) > 1: return zs[k], xs[r[0] + 1]
    return else_
def outside(d, room, flare, sleeve, flank=None, hang=1.27, pit_drop=.03, side=.025, blend=.02, soft=1.0, tip=.222):
    """The outside of a garment with sleeves. room: how far it stands off the body by height; flare, flank: how much front and back, and the sides, widen per metre downwards by height; sleeve: radii at shoulder, upper arm, elbow, forearm, wrist, cuff (plus room over the arm).
    Returns field H, line of the armholes and the axes of the sleeves (functions of the height)."""
    g, S, x, y, z = d.g, d.S, d.x, d.y, d.z; ax = np.abs(x); U, Fo, Ha = d.at('L UpperArm'), d.at('L Forearm'), d.at('L Hand'); S = np.minimum(S, S[:, :, ::-1]); arm = d.arm | d.arm[:, :, ::-1]
    q = int((side - g.o[1]) / g.h); xs, zs = g.axes()[0], g.axes()[2]; air = S[:, q] > .004; k0 = int((1.42 - g.o[2]) / g.h); i0, i1 = np.searchsorted(xs, [.13, .45]); pit = under(air[:k0, i0:i1], xs[i0:], zs, (1.29, .19)); pz, px = pit[0] - pit_drop, pit[1] + .012  # the arm pit of the body
    a = np.arctan2(tip - px, 1.49 - pz); nx, nz = np.cos(a), -np.sin(a); hole = lambda X, Z: np.where(Z > pz, (np.abs(X) - px) * nx + (Z - pz) * nz, (np.abs(X) - px - .45 * (pz - Z)) * nx)
    body = np.where((hole(x, z) > 0) & (arm | (z > pz)), np.maximum(S, .03), S); body = np.minimum(slices(g, body, .10), g.close(body, .025)); E = body - table(room, z); fl, fs = table(flare, zs), table(flank or flare, zs); w = smooth(.09, .17, ax[0])
    for k in range(g.n[2] - 2, -1, -1):                                          # below the breast cloth hangs down from what sticks out most
        if zs[k] < hang: E[k] = np.minimum(E[k], E[k + 1] - (fl[k] + (fs[k] - fl[k]) * w) * g.h)
    E = nd.gaussian_filter(E, (2 * soft, 1.4 * soft, 1.4 * soft)); d_ = Ha - Fo; half = np.where((arm | (hole(x, z) > -.02)) & (x > .1) & (z < 1.56), S, np.maximum(S, .03)); half = np.maximum(half, sum((v - Ha[k]) * unit(d_)[k] for k, v in enumerate((x, y, z))) + sleeve.get('wrist', .035)).astype(F32); over = sleeve.get('over', .010)   # (the hand does not make the sleeve wider)
    T, c = tube(g, [U + (U - Fo) * .10 + [-.02, 0, -.022], (U + Fo) / 2 + [0, .004, .004], Fo + [0, .006, 0], (Fo + Ha) / 2 + [0, .003, 0], Ha, Ha + d_ * .3], sleeve['r']); sl = np.where(x < 0, 1, smin(T, nd.gaussian_filter(g.close(half, .03), 1) - over, .02)); H = smin(E, sl, blend); H = nd.gaussian_filter(np.minimum(H, H[:, :, ::-1]), .8)
    air = H[:, q] > 0; pz2, px2 = under(air[:k0, i0:i1], xs[i0:], zs, (pz, px)); a = np.arctan2(tip - px2, 1.50 - pz2); nx2, nz2 = np.cos(a), -np.sin(a)
    hole2 = lambda X, Z: np.where(Z > pz2, (np.abs(X) - px2) * nx2 + (Z - pz2) * nz2, (np.abs(X) - px2 - .45 * (pz2 - Z)) * nx2); t = np.linspace(0, 5, 80); C = c(t); o = np.argsort(C[:, 2]); axis = lambda Z: (np.interp(Z, C[o, 2], C[o, 0]), np.interp(Z, C[o, 2], C[o, 1]))
    return dict(H=H, E=E, hole=hole2, axis=axis, pit=(px2, pz2), hand=(Fo, Ha), g=g)

def fronts(d, o, neck=.083, top=1.14, over=.035, hem=.56, nape=(.085, 1.578), side=.025, cuff=.022, stand=None, gorge=None):
    """The pieces of a coat that opens in front: two fronts that lie over each other by twice over, a back, two sleeves. The upper edge of the fronts is the line on which the lapel turns, from the height top at the edge to the
    side of the neck; behind, the edge goes round the nape. gorge: height at which the seam between lapel and collar meets that line."""
    g, H = o['g'], o['H']; P, Q = surface(H, g); P = even(P, Q); x, y, z = P.T; pz = o['pit'][1]; Fo, Ha = o['hand']; dr = unit(Ha - Fo); ax = o['axis']
    m = (np.abs(y - side) < .008) & (z > 1.40) & (np.abs(x - neck) < .006); zn = float(z[m].min() + .004) if stand is None else stand; yb, zb = nape; hz = hem if callable(hem) else (lambda a, b: np.full_like(a, hem))
    line = lambda s: (s * x + over) * (zn - top) - (z - top) * (neck + over); line3 = lambda s, q: (s * q[0] + over) * (zn - top) - (q[2] - top) * (neck + over); arm = lambda s: np.where(s * x > 0, -o['hole'](x, z), 1); L = []
    def name(no):
        def f(n, q):
            s = 'L' if q[0] > 0 else 'R'; n = 'arm' if n[:3] == 'arm' else n
            return ('shoulder' if q[2] > 1.38 else 'side') + s if n == 'ys' else 'arm' + s + ('f' if q[1] < side else 'b') if n == 'arm' else 'inner' + s if n == 'slit' else n + no if n in ('hem', 'cuff', 'front', 'neck') else n + s
        return f
    for s, n in ((1, 'frontL'), (-1, 'frontR')): L.append(piece(n, P, Q, dict(ys=side - y, arm=arm(s), hem=z - hz(x, y), front=s * x + over, roll=line(s)), lambda a, q, n=n, s=s: ('turn' if a == 'roll' and gorge and q[2] > gorge else a) + ('L' if s > 0 else 'R') if a in ('roll', 'front', 'hem') else name(n)(a, q), corners=[(z - gorge, lambda q, s=s: abs(line3(s, q)) < 1e-3)] if gorge else ()))
    L.append(piece('back', P, Q, dict(ys=y - side, armL=arm(1), armR=arm(-1), hem=z - hz(x, y), neck=(zn + (y - side) * (zb - zn) / (yb - side)) - z), name('B')))
    for s, n in ((1, 'sleeveL'), (-1, 'sleeveR')):
        M = np.stack([s * x, y, z], 1); ax_, ay = ax(z); mid = y - np.where(z > pz, side, side + (ay - side) * smooth(pz, pz - .12, z)); L.append(piece(n, P, Q, dict(arm=-arm(s), cuff=-(M - Ha - dr * cuff) @ dr), name(n[-1]), slit=(mid, ax_ - s * x), corners=[(y - side, lambda q: q[2] > 1.40)], up=-(M @ dr)))
    return L, dict(zn=zn, neck=neck, top=top, over=over, nape=nape, side=side, P=P, Q=Q)

def seam(L, name):
    """The line of a seam in space, as the first piece that has it knows it."""
    return next(p.P[q] for p in L for n, q in p.lines if n == name)
def chain(parts):
    """Joins lines end to end; also the length at which each begins."""
    P = parts[0]
    if np.linalg.norm(P[-1] - parts[1][0]) > .004 and np.linalg.norm(P[-1] - parts[1][-1]) > .004: P = P[::-1]
    at = [0]; out = [P]
    for q in parts[1:]: out.append(q if np.linalg.norm(q[0] - out[-1][-1]) < np.linalg.norm(q[-1] - out[-1][-1]) else q[::-1])
    P = out[0]; at = [0]
    for q in out[1:]: at.append(np.linalg.norm(np.diff(P, axis=0), axis=1).sum()); P = np.concatenate([P, q[1:]])
    return P, at + [np.linalg.norm(np.diff(P, axis=0), axis=1).sum()]
def strip(g, H, P, width, step=.004, lift=.0065, rise=.012, soften=2):
    """A band that starts on the line P and runs outwards over the surface H = 0, lift above it, like a fold laid down on it. Returns places [along, outwards] and the length along P."""
    L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); n = int(L / step); R = tailor.resample(P, n); R = np.stack([nd.gaussian_filter1d(R[:, k], 1.2, mode='nearest') for k in range(3)], 1); T = np.gradient(R, axis=0); T = unit(np.stack([nd.gaussian_filter1d(T[:, k], soften, mode='nearest') for k in range(3)], 1)); E = nd.gaussian_filter(H, 1.2); N = g.grad(E, R); dr = unit(np.cross(T, N)); out = [R]; x = R.copy(); base = g.at(E, R)
    for j in range(1, int(width / step) + 1):
        x = x + dr * step; N = g.grad(E, x); goal = base * (1 - smooth(0, .03, j * step)) + lift * smooth(0, rise, j * step); x = x - N * (g.at(E, x) - goal)[:, None]; dr = unit(dr - N * (dr * N).sum(1, keepdims=True)); dr = unit(np.stack([nd.gaussian_filter1d(dr[:, k], 1.0, mode='nearest') for k in range(3)], 1)); out.append(x)
    return np.stack(out, 1), L
def net(A):
    """Triangles of a grid of places [i, j], outside where j runs to the right and i upwards."""
    n, m = A.shape[:2]; i = np.arange((n - 1) * m).reshape(n - 1, m)[:, :-1].ravel(); return A.reshape(-1, 3), np.concatenate([np.stack([i, i + 1, i + m + 1], 1), np.stack([i, i + m + 1, i + m], 1)])
def revers(o, L, inf, lapel=((.0, .0), (.10, .048), (.20, .080), (.275, .096), (.32, .10)), notch=(.062, .20), collar=((0, .054), (.08, .057), (.15, .070), (.20, .088), (.26, .10)), point=1.1, slope=.30, lift=.0065):
    """Lapels and collar of a coat. All measured along the line on which they turn: lapel: width by the way up from the top button; notch: (how far out, how far the collar opens there); collar: width by the way from the middle of
    the back; slope: how much the seam between both runs down towards the shoulder; point: how much the front edge of the collar leans."""
    g, H = o['g'], o['H']; P, at = chain([seam(L, n) for n in ('rollL', 'turnL', 'neckB', 'turnR', 'rollR')]); G, tot = strip(g, H, P, .13, lift=lift); n, m = G.shape[:2]; X, F = net(G); a = np.repeat(np.linspace(0, tot, n), m); b = np.tile(np.arange(m) * .004, n); mid = (at[2] + at[3]) / 2; out = []
    for s, k in (('L', 1), ('R', -1)):
        up = a if k > 0 else tot - a; g0 = at[1] if k > 0 else tot - at[4]; gor = up - (g0 - slope * b)       # below the seam: < 0
        out.append(piece('lapel' + s, X, F, dict(roll=b, gorge=-gor, edge=np.interp(up, *zip(*lapel)) - b), lambda t, q, s=s: t + s if t != 'gorge' else 'gorge' + s if q_near(q, X, b, notch[0]) else 'lip' + s, up=up, corners=[(b - notch[0], lambda q, s=s, gor=gor: abs(near_val(q, X, gor)) < .004)]))
    c = np.abs(a - mid); gl, gr = a - (at[1] - slope * b), (tot - a) - (tot - at[4] - slope * b); nb = notch[0]; fl = lambda up, g0: (up - (g0 - slope * nb)) - (b - nb) * point   # front edge of the collar, from the notch outwards
    out.append(piece('collar', X, F, dict(roll=b, gorgeL=gl, gorgeR=gr, pointL=np.where(b > nb - .02, np.maximum(fl(a, at[1]), gl * 0 - 1), 1) * 1.0, pointR=np.where(b > nb - .02, fl(tot - a, tot - at[4]), 1) * 1.0, edge=np.interp(c, *zip(*collar)) - b),
                     lambda t, q: t if t != 'roll' else 'neckB' if q[1] > inf['side'] + .012 else 'turn' + ('L' if q[0] > 0 else 'R'), up=-b, corners=[(a - at[2], lambda q: near_val(q, X, b) < .002), (a - at[3], lambda q: near_val(q, X, b) < .002)]))
    return out
def near_val(q, X, v): return v[np.argmin(((X - q) ** 2).sum(1))]
def q_near(q, X, b, w): return near_val(q, X, b) < w
