"""Measuring a car on photographs, and laying ours over them.

Marks: the same places of the car, found by eye on several photographs, in pixels: {photo: {name: (u, v), …}}. A name that ends in _L or _R is a place on the left or right side of the car (both sides are alike: that is what makes it
work with few pictures), _C one in its middle plane. Known from the published measures are the hubs (HF_L, HR_L …) and the points of the tyres on the road (GF_L, GR_L …). Out of that come the camera of every photo and the place of
every mark in metres.

    pyv/bin/python scripts/cars/photo.py solve crv             cars7/ref/crv/marks.py -> cars7/ref/crv/cameras.json, a table of all places
    pyv/bin/python scripts/cars/photo.py read crv <photo> side .9  u,v u,v …     pixels on a plane of the car (side y, front x, top z, middle) -> metres
    pyv/bin/python scripts/cars/photo.py rect crv <photo> side .9 out.jpg         the photo seen straight on that plane, with a grid in metres
    pyv/bin/python scripts/cars/photo.py sheet crv out.jpg                        our finished car beside and over all photos, with the outline and its difference in cm"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mesh import *; from PIL import ImageDraw; from scipy.optimize import least_squares
REF = os.environ.get('CARS_REF', '/tmp/claude-0/s/700453696458/scratchpad/cars7/ref')
def turn(r): t = np.linalg.norm(r) + 1e-12; k = r / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
class Camera:
    """eye, turn (3), focal length in pixels, middle of the picture, bending of the lens"""
    def __init__(s, v, size, k=0.): s.v, s.size, s.k = np.asarray(v, float), size, k; s.R = turn(s.v[3:6]); s.e = s.v[:3]; s.f = np.exp(s.v[6])
    def __call__(s, P): q = (np.asarray(P, float) - s.e) @ s.R.T; z = np.maximum(q[..., 2:], .05); p = q[..., :2] / z; r = (p * p).sum(-1, keepdims=True); return p * (1 + s.k * r) * s.f + np.array(s.size) / 2
    def rays(s, uv):
        p = (np.asarray(uv, float) - np.array(s.size) / 2) / s.f; q = p.copy()
        for _ in range(4): q = p / (1 + s.k * (q * q).sum(-1, keepdims=True))
        d = np.concatenate([q, np.ones((*q.shape[:-1], 1))], -1); return norm(d @ s.R)
    def plane(s, uv, kind, at):
        d = s.rays(uv); k = dict(side=1, middle=1, front=0, top=2)[kind]; t = (at - s.e[k]) / d[..., k:k + 1]; return s.e + d * t
def start(eye, look, f):
    z = norm(np.array(look, float) - eye); x = norm(np.cross(z, [0, 0, 1.])); R = np.stack([x, np.cross(z, x), z]); from scipy.spatial.transform import Rotation; return np.r_[eye, Rotation.from_matrix(R).as_rotvec(), np.log(f)]
def known(S):
    xf, xr = S['L'] / 2 - S['front'], S['L'] / 2 - S['front'] - S['wb']; r = S['r']; K = {}
    for n, x, t in (('F', xf, S['track'][0]), ('R', xr, S['track'][1])):
        for sd, m in (('L', 1), ('R', -1)): K[f'H{n}_{sd}'] = np.array([x, m * (t / 2 + S.get('face', .06)), r]); K[f'G{n}_{sd}'] = np.array([x, m * (t / 2 + .06), 0])
    return K
def solve(name):
    M = {}; exec(open(f'{REF}/{name}/marks.py').read(), M); S, marks = M['SIZE'], M['MARKS']; K = known(S); names = sorted({n[:-2] + ('_C' if n.endswith('_C') else '') for m in marks.values() for n in m if n not in K}); sizes = {}; from_ = M.get('FROM', {})
    for p in marks: sizes[p] = Image.open(find(name, p)).size
    idx = {n: i for i, n in enumerate(names)}; ph = list(marks); X0 = []; EY = dict(fl=(6, 4.5, 1.6), fr=(6, -4.5, 1.6), l=(1, 6.5, 1.5), r=(1, -6.5, 1.5), rl=(-6, 4.5, 1.6), rr=(-6, -4.5, 1.6), f=(8, .3, 1.5), b=(-8, .3, 1.5))
    for p in ph: X0.append(start(np.array(EY[from_[p]], float), (0, 0, .7), sizes[p][0] * 1.2))
    guess = M.get('GUESS', {}); G = np.array([guess.get(n, (0, 0 if n.endswith('_C') else .75, .8)) for n in names], float).reshape(-1, 3); nc = len(ph); lens = np.zeros(nc)
    want = [(np.array([idx.get(n if n.endswith('_C') else n[:-2], 0) for n in marks[p]]), np.array([[1, 0 if n.endswith('_C') else 1 if n.endswith('_L') else -1, 1] for n in marks[p]]), np.array([n in K for n in marks[p]]), np.array([K.get(n, np.zeros(3)) for n in marks[p]]), np.array(list(marks[p].values()), float)) for p in ph]
    def err(v, full=False):
        C = v[:7 * nc].reshape(nc, 7); k = v[7 * nc:8 * nc]; X = v[8 * nc:].reshape(-1, 3); r = []
        for i, p in enumerate(ph): j, m, fix, at, uv = want[i]; P = X[j] * m; P[fix] = at[fix]; r.append((Camera(C[i], sizes[p], k[i])(P) - uv) / sizes[p][0] * 1280)
        e = np.concatenate(r); return r if full else np.r_[e.ravel(), (X - G).ravel() * .8, k * 60]
    # all steps of the derivative in one go: seconds instead of a quarter of an hour
    ob = [(i, *((1, K[n], 0, 0) if n in K else (0, (0, 0, 0), idx[n], 0) if n.endswith('_C') else (0, (0, 0, 0), idx[n[:-2]], 1 if n.endswith('_L') else -1)), *marks[p][n]) for i, p in enumerate(ph) for n in marks[p]]; ci, kn, at, ix, sg = (np.array([o[k] for o in ob], float if k in (2,) else int) for k in range(5)); uv = np.array([o[5:] for o in ob], float); half = np.array([sizes[p] for p in ph], float)[ci] / 2; sc = 640 / half[:, 0]
    def many(V):
        B = len(V); C = V[:, :7 * nc].reshape(B, nc, 7)[:, ci]; k = V[:, 7 * nc:8 * nc][:, ci]; X = V[:, 8 * nc:].reshape(B, -1, 3); q = X[:, ix] if X.shape[1] else np.zeros((B, len(ci), 3)); P = np.where(kn[:, None] > 0, at, q * np.stack([sg * 0 + 1, sg, sg * 0 + 1], 1)); d = P - C[..., :3]; w = C[..., 3:6]; t = np.linalg.norm(w, axis=-1, keepdims=True) + 1e-12; a = w / t; d = d * np.cos(t) + np.cross(a, d) * np.sin(t) + a * (a * d).sum(-1, keepdims=True) * (1 - np.cos(t)); p = d[..., :2] / np.maximum(d[..., 2:], .05); e = (p * (1 + k[..., None] * (p * p).sum(-1, keepdims=True)) * np.exp(C[..., 6:]) + half - uv) * sc[:, None]; return np.concatenate([e.reshape(B, -1), (X - G).reshape(B, -1) * .8, V[:, 7 * nc:8 * nc] * 60], 1)
    def slope(v): n = len(v); h = 1e-6; return ((many(v + np.eye(n) * h) - many(v - np.eye(n) * h)) / (2 * h)).T
    v = np.r_[np.concatenate(X0), lens, G.ravel()]; assert np.allclose(many(v[None])[0], err(v)); one = lambda v: many(v[None])[0]; r = least_squares(one, v, slope, loss='soft_l1', f_scale=4, x_scale='jac', max_nfev=400); r = least_squares(one, r.x, slope, loss='soft_l1', f_scale=3, x_scale='jac', max_nfev=400); X = r.x[8 * nc:].reshape(-1, 3); E = err(r.x, True); cam = {}
    for i, p in enumerate(ph): cam[p] = dict(v=r.x[7 * i:7 * i + 7].tolist(), k=float(r.x[7 * nc + i]), size=list(sizes[p])); e = np.linalg.norm(E[i], axis=1); print(f'{p}: eye {np.round(r.x[7 * i:7 * i + 3], 2)}, focal {np.exp(r.x[7 * i + 6]) / sizes[p][0]:.2f} of the width, lens {cam[p]["k"]:.3f}, off by {np.sqrt((e ** 2).mean()):.1f} px of 1280; worst', ', '.join(f'{n} {q:.0f}' for q, n in sorted(zip(e, marks[p]), reverse=True)[:3]))
    json.dump(cam, open(f'{REF}/{name}/cameras.json', 'w')); seen = {n: sum(any(q[:-2] == n or q == n for q in m) for m in marks.values()) + sum((n + '_L' in m) and (n + '_R' in m) for m in marks.values()) for n in names}
    for n in names: q = X[idx[n]]; print(f'  {n:12s} x {q[0]:6.3f}   y {0 if n.endswith("_C") else q[1]:6.3f}   z {q[2]:6.3f}   ' + ('' if seen[n] > 1 else '(only one view: not to be trusted)'))
def find(name, p): d = f'{REF}/{name}'; f = [q for q in sorted(os.listdir(d)) if p in q and q.endswith('.jpg')]; assert f, p; return f'{d}/{f[0]}'
def camera(name, p): J = json.load(open(f'{REF}/{name}/cameras.json')); c = J[p] if p in J else next(J[k] for k in J if p in k); return Camera(c['v'], c['size'], c['k'])
def rect(name, p, kind, at, out, s=260, box=None):
    c = camera(name, p); im = np.asarray(Image.open(find(name, p)).convert('RGB')); a0, a1, b0, b1 = box or dict(side=(-2.6, 2.6, -.05, 1.8), middle=(-2.6, 2.6, -.05, 1.8), front=(-1.1, 1.1, -.05, 1.8), top=(-2.6, 2.6, -1.1, 1.1))[kind]; w, h = int((a1 - a0) * s), int((b1 - b0) * s); U, V = np.meshgrid(a0 + (np.arange(w) + .5) / s, b1 - (np.arange(h) + .5) / s); P = dict(side=lambda: np.stack([U, U * 0 + at, V], -1), middle=lambda: np.stack([U, U * 0 + at, V], -1), front=lambda: np.stack([U * 0 + at, U, V], -1), top=lambda: np.stack([U, V, U * 0 + at], -1))[kind](); q = c(P); x, y = np.round(q[..., 0]).astype(int), np.round(q[..., 1]).astype(int); ok = (x >= 0) & (y >= 0) & (x < im.shape[1]) & (y < im.shape[0]); o = np.full((h, w, 3), 255, np.uint8); o[ok] = im[y[ok], x[ok]]; o = Image.fromarray(o); g = ImageDraw.Draw(o)
    for t in np.arange(np.ceil(a0 * 10), a1 * 10) / 10: f = round(t * 10) % 5 == 0; g.line([((t - a0) * s, 0), ((t - a0) * s, h)], fill=(255, 40, 40) if f else (255, 150, 150)); g.text(((t - a0) * s + 1, 2), f'{t:.1f}', fill=(255, 255, 0))
    for t in np.arange(np.ceil(b0 * 10), b1 * 10) / 10: f = round(t * 10) % 5 == 0; g.line([(0, (b1 - t) * s), (w, (b1 - t) * s)], fill=(60, 60, 255) if f else (150, 150, 255)); g.text((1, (b1 - t) * s), f'{t:.1f}', fill=(255, 255, 0))
    if out: o.save(out, quality=88)
    return o
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'solve': solve(a[1])
    elif a[0] == 'rect': rect(a[1], a[2], a[3], float(a[4]), a[5], int(a[6]) if len(a) > 6 else 260, tuple(map(float, a[7].split(','))) if len(a) > 7 else None)
    elif a[0] == 'read': c = camera(a[1], a[2]); print(*[f'{t}: {np.round(c.plane(np.array(list(map(float, t.split(",")))), a[3], float(a[4])), 3).tolist()}' for t in a[5:]], sep='\n')
    elif a[0] == 'sheet': import against; against.sheet(a[1], a[2], *a[3:])
