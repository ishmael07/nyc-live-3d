"""The basic block of coats and jackets: from a dressed person to the outside of the garment and its pattern pieces."""
import numpy as np, scipy.ndimage as nd
from scipy.interpolate import CubicSpline
from kit import *; from hull import *; import tailor
from tailor import piece

ARM = ('UpperArm', 'Forearm', 'Hand', 'Finger')
class Marks:
    """Where things are on the two bodies of the library, arms held out for the pattern (metres): the plane between front and back (side), half the width of the neck, height of a collar's turning edge beside the neck (stand) and at the nape (y, z),
    the seam between lapel and collar (gorge), the tip of the shoulder (x, z), highest place to look for the arm pit, waist, hip, where the breast sticks out most (hang)"""
    def __init__(s, build): s.__dict__.update(dict(m=dict(side=((.9, .025), (1.4, .025)), neck=.084, stand=1.578, nape=(.086, 1.582), gorge=1.478, tip=(.216, 1.495), pit=1.42, waist=1.10, hip=.93, hang=1.27, mid=.012), f=dict(side=((.95, .012), (1.35, .060)), neck=.074, stand=1.512, nape=(.134, 1.517), gorge=1.417, tip=(.181, 1.440), pit=1.36, waist=1.075, hip=.95, hang=1.235, mid=.072))[build])
    def y(s, z): return np.interp(z, *zip(*s.side))
class Dummy:
    """A person in the pose the pattern is made for (arms held out), as a field of distances; solid parts of head, hair and hands included."""
    def __init__(s, p, arm=36, elbow=10, h=.01, lo=(-.80, -.38, .12), hi=(.80, .38, 1.84), skip=('opacity',), extra=None, **k):
        s.p, s.A = p, pose(p, arm=arm, elbow=elbow, **k); s.X, s.N = skin(p.P, p.BI, p.BW, s.A, p.N); s.g = Grid(lo, hi, h); s.F = p.F[~np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) in skip])]; s.key = f'{p.name}-{h * 1000:.0f}'; key = f'{s.key}-{arm}-{elbow}'; q = []; far_ = lambda: q or q.extend(s.g.band(s.X, s.F)) or q; s.S = kept(key, lambda: s.g.solid(far_()[0]))
        dom = p.BI[np.arange(len(p.P)), p.BW.argmax(1)]; isarm = np.array([any(k in b for k in ARM) for b in p.bones])[dom]; far = isarm[s.F].sum(1) >= 2; arms = lambda T: far[T[tuple(nd.distance_transform_edt(T < 0, return_distances=False, return_indices=True))]]; s.arm = kept(key + '-arm', lambda: arms(far_()[1])); s.x, s.y, s.z = s.g.xyz(); s.m = Marks(p.build)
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
def outside(d, room, flare, sleeve, flank=None, hang=None, pit_drop=.03, blend=.02, soft=1.0, tip=0, bridge=.10):
    """The outside of a garment with sleeves. room: how far it stands off the body by height; flare, flank: how much front and back, and the sides, widen per metre downwards by height; sleeve: radii at shoulder, upper arm, elbow, forearm, wrist, cuff (plus room over the arm); tip: how much farther out than the bone the sleeve begins.
    Returns field H, line of the armholes and the axes of the sleeves (functions of the height)."""
    g, S, x, y, z, k = d.g, d.S, d.x, d.y, d.z, d.m; ax = np.abs(x); U, Fo, Ha = d.at('L UpperArm'), d.at('L Forearm'), d.at('L Hand'); S = np.minimum(S, S[:, :, ::-1]); arm = d.arm | d.arm[:, :, ::-1]; side, tx, tz, hang = k.y(k.tip[1]), k.tip[0] + tip, k.tip[1], hang or k.hang
    q = int((side - g.o[1]) / g.h); xs, zs = g.axes()[0], g.axes()[2]; air = S[:, q] > .004; k0 = int((k.pit - g.o[2]) / g.h); i0, i1 = np.searchsorted(xs, [.11, .45]); pit = under(air[:k0, i0:i1], xs[i0:], zs, (k.pit - .13, tx - .025)); pz, px = pit[0] - pit_drop, pit[1] + .012  # the arm pit of the body
    def line(px, pz, a): nx, nz = np.cos(a), -np.sin(a); return lambda X, Z: np.where(Z > pz, (np.abs(X) - px) * nx + (Z - pz) * nz, (np.abs(X) - px - .45 * (pz - Z)) * nx)
    hole = line(px, pz, np.arctan2(tx - px, tz - pz))
    body = np.where((hole(x, z) > 0) & (arm | (z > pz)), np.maximum(S, .03), S); body = np.minimum(slices(g, body, bridge), g.close(body, .025)); E = body - table(room, z); fl, fs = table(flare, zs), table(flank or flare, zs); w = smooth(.09, .17, ax[0])
    for i in range(g.n[2] - 2, -1, -1):                                          # below the breast cloth hangs down from what sticks out most
        if zs[i] < hang: E[i] = np.minimum(E[i], E[i + 1] - (fl[i] + (fs[i] - fl[i]) * w) * g.h)
    d_ = Ha - Fo; E = nd.gaussian_filter(E, (2 * soft, 1.4 * soft, 1.4 * soft)); half = np.where((arm | (hole(x, z) > -.02)) & (x > .1) & (z < tz + .07), S, np.maximum(S, .03)); half = np.maximum(half, sum((v - Ha[i]) * unit(d_)[i] for i, v in enumerate((x, y, z))) + sleeve.get('wrist', .035)).astype(F32); over = sleeve.get('over', .010)   # (the hand does not make the sleeve wider)
    T, c = tube(g, [U + (U - Fo) * .10 + [-.02, 0, -.022], (U + Fo) / 2 + [0, .004, .004], Fo + [0, .006, 0], (Fo + Ha) / 2 + [0, .003, 0], Ha, Ha + d_ * .3], sleeve['r']); sl = np.where(x < 0, 1, smin(T, nd.gaussian_filter(g.close(half, .03), 1) - over, .02)); H = smin(E, sl, blend); H = nd.gaussian_filter(np.minimum(H, H[:, :, ::-1]), .8)
    air = H[:, q] > 0; pz2, px2 = under(air[:k0, i0:i1], xs[i0:], zs, (pz, px)); t = np.linspace(0, 5, 80); C = c(t); o = np.argsort(C[:, 2]); axis = lambda Z: (np.interp(Z, C[o, 2], C[o, 0]), np.interp(Z, C[o, 2], C[o, 1]))
    return dict(H=H, E=E, hole=line(px2, pz2, np.arctan2(tx - px2, tz + .005 - pz2)), axis=axis, pit=(px2, pz2), hand=(Fo, Ha), g=g, m=k)

def fronts(d, o, top=1.14, over=.035, hem=.56, cuff=.022, neck=0, stand=0, nape=(0, 0), gorge=None, gorge_drop=0, zip_=False):
    """The pieces of a coat that opens in front: two fronts that lie over each other by twice over, a back, two sleeves. The upper edge of the fronts is the line on which the lapel turns, from the height top at the edge to the
    side of the neck; behind, the edge goes round the nape (neck, stand, nape: changes to the marks of the body). gorge: True = lapel and collar follow, their seam meets that line at the mark (lower by gorge_drop). zip_: both fronts meet in the middle and are sewn together there (over = 0)."""
    g, H, k = o['g'], o['H'], o['m']; P, Q = surface(H, g); P = even(P, Q); x, y, z = P.T; pz = o['pit'][1]; Fo, Ha = o['hand']; dr = unit(Ha - Fo); ax = o['axis']; ys = k.y(z); s1 = k.y(k.stand); neck, zn = k.neck + neck, k.stand + stand; yb, zb = k.nape[0] + nape[0], k.nape[1] + nape[1]; hz = hem if callable(hem) else (lambda a, b: np.full_like(a, hem)); gorge = k.gorge - gorge_drop if gorge else None
    line = lambda s: (s * x + over) * (zn - top) - (z - top) * (neck + over); line3 = lambda s, q: (s * q[0] + over) * (zn - top) - (q[2] - top) * (neck + over); arm = lambda s: np.where(s * x > 0, -o['hole'](x, z), 1); L = []
    def name(no):
        def f(n, q):
            s = 'L' if q[0] > 0 else 'R'; n = 'arm' if n[:3] == 'arm' else n
            return ('shoulder' if q[2] > pz + .1 else 'side') + s if n == 'ys' else 'arm' + s + ('f' if q[1] < s1 else 'b') if n == 'arm' else 'inner' + s if n == 'slit' else n + no if n in ('hem', 'cuff', 'front', 'neck') else n + s
        return f
    for s, n in ((1, 'frontL'), (-1, 'frontR')): L.append(piece(n, P, Q, dict(ys=ys - y, arm=arm(s), hem=z - hz(x, y), front=s * x + over, roll=line(s)), lambda a, q, n=n, s=s: 'zip' if zip_ and a == 'front' else ('turn' if a == 'roll' and gorge and q[2] > gorge else a) + ('L' if s > 0 else 'R') if a in ('roll', 'front', 'hem') else name(n)(a, q), corners=[(z - gorge, lambda q, s=s: abs(line3(s, q)) < 1e-3)] if gorge else ()))
    L.append(piece('back', P, Q, dict(ys=y - ys, armL=arm(1), armR=arm(-1), hem=z - hz(x, y), neck=(zn + (y - s1) * (zb - zn) / (yb - s1)) - z), name('B')))
    for s, n in ((1, 'sleeveL'), (-1, 'sleeveR')):
        M = np.stack([s * x, y, z], 1); ax_, ay = ax(z); mid = y - np.where(z > pz, s1, s1 + (ay - s1) * smooth(pz, pz - .12, z)); L.append(piece(n, P, Q, dict(arm=-arm(s), cuff=-(M - Ha - dr * cuff) @ dr), name(n[-1]), slit=(mid, ax_ - s * x), corners=[(y - s1, lambda q: q[2] > pz + .1)], up=-(M @ dr)))
    return L, dict(zn=zn, neck=neck, top=top, over=over, nape=(yb, zb), side=s1, hem=hem, P=P, Q=Q, m=k)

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
def grid_piece(name, A, lines, U=None):
    """A piece from a net of places [i up, j to the right]; lines: names of its lower, right, upper and left edge."""
    n, m = A.shape[:2]; X, F = net(A.transpose(1, 0, 2)); X = A.reshape(-1, 3); i = np.arange(n * m).reshape(n, m); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); F = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    if U is None: w = np.linalg.norm(np.diff(A, axis=1), axis=2); w = np.concatenate([np.zeros((n, 1)), np.cumsum(w, 1)], 1); h = np.linalg.norm(np.diff(A, axis=0), axis=2); h = np.concatenate([np.zeros((1, m)), np.cumsum(h, 0)], 0); U = np.stack([np.broadcast_to(w.mean(0), (n, m)), np.broadcast_to(h.mean(1)[:, None], (n, m))], -1)
    return tailor.Piece(name, X, F, U.reshape(-1, 2), [(lines[0], i[0]), (lines[1], i[:, -1]), (lines[2], i[-1, ::-1]), (lines[3], i[::-1, 0])])
def around(g, H, zs, lift, start=-90, turn=360, n=140, mid=.03, far=.42):
    """Places on the outside H = lift, seen from an axis in the trunk: rows at the heights zs (number or function of the angle), columns round the body from his front over his left side."""
    a = np.radians(start + np.linspace(0, turn, n)); r = np.arange(.03, far, .003); out = []
    for z in zs:
        q = np.broadcast_to(z(np.degrees(a)) if callable(z) else z, n); P = np.stack([np.cos(a)[:, None] * r, mid + np.sin(a)[:, None] * r, np.broadcast_to(q[:, None], (n, len(r)))], -1); h = g.at(H, P.reshape(-1, 3)).reshape(n, -1); k = np.argmax(h > lift, 1); k = np.maximum(k, 1); h0, h1 = h[np.arange(n), k - 1], h[np.arange(n), k]; t = (lift - h0) / np.where(h1 == h0, 1, h1 - h0); R = r[k - 1] + np.clip(t, 0, 1) * .003; R = nd.gaussian_filter1d(R, 1.5, mode='wrap' if turn == 360 else 'nearest'); out.append(np.stack([np.cos(a) * R, mid + np.sin(a) * R, q], 1))
    A = np.array(out)
    if turn == 360: A[:, -1] = A[:, 0]
    return A
def infront(g, H, X, Z, lift, back=False):
    """Places on the outside for a net of (x, z), looked at from the front (or from behind)."""
    y = g.axes()[1]; s = 1 if back else -1; ys = np.arange(.36, -.05, -.003) * s; P = np.stack([np.broadcast_to(X[..., None], X.shape + (len(ys),)), np.broadcast_to(ys, X.shape + (len(ys),)), np.broadcast_to(Z[..., None], X.shape + (len(ys),))], -1); h = g.at(H, P.reshape(-1, 3)).reshape(X.shape + (len(ys),)); L = lift if np.ndim(lift) == 0 else np.asarray(lift)[..., None]; k = np.maximum(np.argmax(h < L, -1), 1)
    h0, h1 = np.take_along_axis(h, k[..., None] - 1, -1)[..., 0], np.take_along_axis(h, k[..., None], -1)[..., 0]; t = np.clip((h0 - np.squeeze(L)) / np.where(h0 == h1, 1, h0 - h1), 0, 1); return np.stack([X, ys[k - 1] + t * (ys[k] - ys[k - 1]), Z], -1)
def belt(o, z=1.06, wide=.045, lift=.006, mid=None):
    """A band that goes round the waist, over the coat."""
    A = around(o['g'], o['H'], z + np.linspace(-.5, .5, 9) * wide, lift, mid=o['m'].y(z) if mid is None else mid, n=180); return grid_piece('belt', A, ('beltlow', 'beltjoin', 'belthigh', 'beltjoin'))
def tail(o, name, x, z, wide=.045, long_=.34, lean=.10, lift=.012):
    """The hanging end of a belt or a scarf: begins at (x, z), leans to the side."""
    v = np.linspace(-long_, 0, int(long_ / .008)); u = np.linspace(-.5, .5, 7) * wide; Z = z + v[:, None] + np.zeros(7); X = x - v[:, None] * lean + u; return grid_piece(name, infront(o['g'], o['H'], X, Z, lift), [name + k for k in ('low', 'right', 'top', 'left')])
def standing(L, inf, high=.068, out=.009, flare=0, zip_=True, parts=('rollL', 'neckB', 'rollR'), name='collar', step=.006, rise=.02, lean=0):
    """A collar that stands up from the neckline: high: metres, or a function of the way round (0 front .. 1 nape); out: how far its foot steps away from the neck; flare: how much it opens upwards; lean: forwards (metres at the top)."""
    P, at = chain([seam(L, n) for n in parts]); tot = at[-1]; m = int(tot / step); R = tailor.resample(P, m); s = np.linspace(0, tot, m + 1); i1, i2 = [int(round(a / tot * m)) for a in at[1:3]]; k = 2 * np.minimum(s, tot - s) / tot; Q = np.stack([nd.gaussian_filter1d(R[:, c], 4, mode='nearest') for c in range(3)], 1); T = unit(np.gradient(Q, axis=0) * [1, 1, 0]); o = np.stack([T[:, 1], -T[:, 0], 0 * T[:, 0]], 1); h = high(k) if callable(high) else np.full(m + 1, high); n = int(max(h) / step); A = []
    for j in range(n + 1): t = j / n; X = R * (1 - smooth(0, .5, t))[None, None][0] + Q * smooth(0, .5, t) if j else R.copy(); A.append(X + np.stack([0 * h, -lean * t * t + 0 * h, h * t], 1) + o * (out * smooth(0, rise, h * t) + flare * h * t)[:, None])
    p = grid_piece(name, np.array(A), ('low', name + 'R', name + 'top', name + 'L')); i = p.lines[0][1]; p.lines = [(parts[0], i[:i1 + 1]), (parts[1], i[i1:i2 + 1]), (parts[2], i[i2:]), ('zipc' if zip_ else name + 'R', p.lines[1][1]), (name + 'top', p.lines[2][1]), ('zipc' if zip_ else name + 'L', p.lines[3][1])]; return p
def turndown(o, L, inf, width=((0, .054), (.10, .058), (.17, .070), (.22, .082)), lean=.25, name='collar', lift=.0065, ends=('collarL', 'collarR')):
    """A collar that turns down all round the neckline of a closed jacket: width by the way from the nape; lean: how much its front edges run apart."""
    g, H = o['g'], o['H']; P, at = chain([seam(L, n) for n in ('rollL', 'neckB', 'rollR')]); G, tot = strip(g, H, P, .13, lift=lift); n, m = G.shape[:2]; X, F = net(G); a = np.repeat(np.linspace(0, tot, n), m); b = np.tile(np.arange(m) * .004, n); mid = (at[1] + at[2]) / 2
    return piece(name, X, F, dict(roll=b, endL=a - lean * b - .002, endR=tot - a - lean * b - .002, edge=np.interp(np.abs(a - mid), *zip(*width)) - b), lambda t, q: t if t not in ('roll', 'endL', 'endR') else ends[t == 'endR'] if t != 'roll' else 'neckB' if q[1] > inf['side'] + .012 else 'roll' + ('L' if q[0] > 0 else 'R'), up=-b, corners=[(a - at[1], lambda q: near_val(q, X, b) < .002), (a - at[2], lambda q: near_val(q, X, b) < .002)])
