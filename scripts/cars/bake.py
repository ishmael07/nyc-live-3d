"""Makes the cars of the walk out of CARLA's vehicle models (CC BY 4.0, CARLA team, Computer Vision Center, UAB): levels of detail, parts by number, shade baked in, marks of the makers taken off.

    pyv/bin/python scripts/cars/bake.py crown suv … table   (or: all)   ->  public/data/walk/cars/<name>.mdl, <name>.ktx2, <name>.s.ktx2; table: src/walk/cars/table.js, too

CARLA_OUT: the converted packages, CARS_TMP: a folder for the compiled ray caster (needs gcc) with meshoptimizer in npm/node_modules, KTX: the ktx tool. models.py says what each car is made of."""
import sys, os, json, time, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets'))
from scipy.ndimage import map_coordinates, distance_transform_edt, binary_closing; from mesh import *; from models import CAR; import model, skin; from skin import STRIP, SKIN
DEST = os.path.join(HERE, '../../public/data/walk/cars'); PART = dict(paint=0, out=1, inside=2, tyre=3, rim=4, glass=5, lens=6, lamp=7, plate_front=8, plate_rear=9, roof=10, second=11, mirror=12, under=13, skin=SKIN, beacon=15)
LAMP = dict(low=0, tail=1, brake=2, left=3, right=4, reverse=5, fog=6)  # what makes a lamp burn

def eyes(lo, hi, n=260):
    """Where people and cameras stand: a shell round the car from ankle height to a few metres above, near and far."""
    r = np.random.default_rng(7); a = r.uniform(0, 2 * np.pi, n); d = np.r_[r.uniform(1.2, 3, n // 2), r.uniform(4, 14, n - n // 2)]; z = np.r_[r.uniform(.25, 2.6, n // 2), r.uniform(.4, 7, n - n // 2)]; h = (hi - lo) / 2; c = (hi + lo) / 2
    return np.c_[c[0] + np.cos(a) * (h[0] + d), c[1] + np.sin(a) * (h[1] + d), z]
def look_at(q, glass, rays=60000):
    """Which triangles are seen from outside, first with closed windows, then through them."""
    p = q.P.reshape(-1, 3); lo, hi = p.min(0), p.max(0); E = eyes(lo, hi); return Bvh(q.P).seen(E, rays, lo, hi), Bvh(q.P, glass).seen(E, rays, lo, hi)
def lamp_kind(q):
    """The first uv of a lamp mesh says what it is for: CARLA's light picture has one field for each function."""
    k = np.zeros(len(q), int); c = q.shells(2e-4)
    for i in range(c.max() + 1):
        m = c == i; u, v = q.UV[m].reshape(-1, 2).mean(0); x, y, z = q.P[m].reshape(-1, 3).mean(0); s = 'left' if y > 0 else 'right'
        if x > 0: a = s if u > .69 and v < .34 else 'fog' if u < .42 and .28 < v < .68 else 'low'
        else: a = s if u > .69 and v < .5 else 'reverse' if u < .34 and v > .6 else 'brake' if u < .335 and v < .37 else 'tail'
        k[m] = LAMP[a]
    return k
def wheels(q, B, free):
    """Which triangles turn: a drum round each hub. -> number of the wheel (1 front, 2 back; 3, 4 what only steers or stays: calipers), radius of the tyre."""
    w = np.zeros(len(q), int); c = q.shells(2e-4); C = q.C; hubs = [(B['Wheel_Front_Left'], 1), (B['Wheel_Front_Right'], 1), (B['Wheel_Rear_Left'], 2), (B['Wheel_Rear_Right'], 2)]; R = 0
    for h, n in hubs:
        r = np.hypot(q.P[..., 0] - h[0], q.P[..., 2] - h[2]).max(1); s = np.abs(q.P[..., 1] - h[1]).max(1); near = free & (r < h[2] * 1.12) & (s < .26); ok = np.isin(c, [i for i in np.unique(c[near]) if near[c == i].mean() > .98]) & near
        for i in np.unique(c[ok]):
            m = ok & (c == i); a = np.sort(np.arctan2(q.P[m][..., 2].ravel() - h[2], q.P[m][..., 0].ravel() - h[0])); gap = max(np.diff(a).max() if len(a) > 1 else 6, a[0] + 2 * np.pi - a[-1]); far = np.hypot(q.P[m][..., 0] - h[0], q.P[m][..., 2] - h[2]).max(); w[m] = n + (2 if gap > 1.5 and far > .1 else 0)
        R = max(R, r[ok].max() if ok.any() else 0)
    return w, R
# ---------------------------------------------------------------- own shapes: plates, the roof lamp of the cabs
def tri(V, T, uv=None, flat=True):
    """Corners and triangles -> loose triangles with flat normals."""
    V = np.asarray(V, float); T = np.asarray(T); P = V[T]; n = norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])); U = np.zeros((len(T), 3, 2)) if uv is None else np.asarray(uv, float)[T]; return Soup(P, np.repeat(n[:, None], 3, 1), U)
def quad(c, u, v, uv=(0, 0, 1, 1)):
    """A flat rectangle: centre, half its width, half its height; the picture stands upright on it."""
    c, u, v = (np.asarray(a, float) for a in (c, u, v)); a, b, d, e = uv; return tri([c - u - v, c + u - v, c + u + v, c - u + v], [[0, 1, 2], [0, 2, 3]], [(a, e), (d, e), (d, b), (a, b)])
def box(lo, hi, taper=(0, 0), skip=()):
    """A box, narrower at the top by taper (x, y)."""
    (a, b, c), (d, e, f) = lo, hi; s, t = taper; V = [(a, b, c), (d, b, c), (d, e, c), (a, e, c), (a + s, b + t, f), (d - s, b + t, f), (d - s, e - t, f), (a + s, e - t, f)]; Q = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return tri(V, [t for k, q in enumerate(Q) if k not in skip for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])
def plate(at, tilt, front):
    """A plate of 12 by 6 inches, its edge, four bolts are painted. tilt: how far its face looks up."""
    s = 1 if front else -1; n = np.array([s * np.cos(tilt), 0, np.sin(tilt)]); u = np.array([0, s, 0.]) * .1524; v = np.array([-s * np.sin(tilt), 0, np.cos(tilt)]) * .0762; c = np.asarray(at, float) + n * .012; f = quad(c, u, v)
    V = [c - u - v, c + u - v, c + u + v, c - u + v]; b = [p - n * .014 for p in V]; e = tri(V + b, [t for i in range(4) for t in ((i, 4 + i, 4 + (i + 1) % 4), (i, 4 + (i + 1) % 4, (i + 1) % 4))]); e.k['UV'][:] = .02; return f + e
def roof_lamp(x, z, y=0):
    """The lamp on a New York cab: a low black foot, a white box that leans in, the number on both faces (uv 0..1), lit when the cab is free."""
    b = box((x - .10, y - .235, z - .03), (x + .10, y + .235, z + .022), (.01, .01)); b.k['UV'][:] = -1; a, c = z + .022, z + .145; o = []
    for s in (1, -1): lo, hi = x + s * .082, x + s * .05; V = [(lo, y - s * .205, a), (lo, y + s * .205, a), (hi, y + s * .185, c), (hi, y - s * .185, c)]; o.append(tri(V, [(0, 1, 2), (0, 2, 3)], [(0, 1), (1, 1), (1, 0), (0, 0)]))
    t = box((x - .082, y - .205, a), (x + .082, y + .205, c), (.032, .02), skip=(0, 3, 5)); t.k['UV'][:] = 2; o.append(t); r = b
    for k in o: r = r + k
    return r
# ---------------------------------------------------------------- pictures
def heal(a, r, how='ring'):
    """Takes a mark out of a picture: the rectangle becomes what lies round it."""
    h, w = a.shape[:2]; x0, x1 = int(r[0] * w), int(np.ceil(r[2] * w)); y0, y1 = int(r[1] * h), int(np.ceil(r[3] * h)); x0, y0 = max(0, x0), max(0, y0); m = max(3, w // 300)
    ring = np.concatenate([a[max(0, y0 - m):y0, x0:x1].reshape(-1, 4), a[y1:y1 + m, x0:x1].reshape(-1, 4), a[y0:y1, max(0, x0 - m):x0].reshape(-1, 4), a[y0:y1, x1:x1 + m].reshape(-1, 4)]).astype(float); c = np.median(ring, 0); rng = np.random.default_rng(3); a[y0:y1, x0:x1] = np.clip(c + rng.normal(0, 1.2, (y1 - y0, x1 - x0, 1)), 0, 255)
def pictures(c, size=2048):
    """The three layers of a car's picture: colour + shade, normal x + y, roughness + metal; several source pictures stand side by side."""
    L = []
    for k, a in enumerate(c['atlas']):
        n = a if isinstance(a, dict) else {'d': a + '_d', 'n': a + '_n', 'o': a + '_orm'}; d, m, o = (dds(n[x], size) if n.get(x) else None for x in 'dno'); d = np.full((size, size, 4), 128, np.uint8) if d is None else d; m = np.full_like(d, 128) if m is None else m; o = np.tile(np.array([255, 150, 0, 255], np.uint8), (size, size, 1)) if o is None else o
        for r in c['logos']:
            if (r[4] if len(r) > 4 else 0) == k: heal(d, r); heal(o, r); heal(m, r)
        for f in c.get('paintover', []):
            if f[0] == k: f[1](d, m, o)
        L.append([np.dstack([d[..., :3], o[..., 0]]), np.dstack([m[..., 0]] * 3 + [m[..., 1]]), np.dstack([o[..., 1]] * 3 + [o[..., 2]])])
    L.append([np.full((size, STRIP, 4), v, np.uint8) for v in (30, 128, 128)])  # room for what bake.py photographs itself
    return [np.concatenate([l[i] for l in L], 1) for i in range(3)]
KTX = os.environ.get('KTX', '/tmp/claude-0/s/700453696458/scratchpad/realism/materials/enc/ktx/bin/ktx')
def pack(name, layers, size=1024):
    for s, end in ((size, ''), (size // 2, '.s')):
        f = []
        for i, a in enumerate(layers): im = Image.merge('RGBA', [Image.fromarray(a[..., k]).resize((s * a.shape[1] // a.shape[0], s), Image.LANCZOS) for k in range(4)]); f.append(f'{TMP}/{name}{end}.{i}.png'); im.save(f[-1])  # each number by itself: in one go Pillow multiplies the first three by the fourth
        out = f'{DEST}/{name}{end}.ktx2'; subprocess.run(['nice', '-n', '3', KTX, 'create', '--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear', '--generate-mipmap', '--levels', '6', '--threads', '2', '--layers', '3', '--encode', 'basis-lz', '--clevel', '2', '--qlevel', '160', *f, out], check=True, env={**os.environ, 'LD_LIBRARY_PATH': os.path.join(os.path.dirname(os.path.dirname(KTX)), 'lib')}); print('  picture', end or 'full', os.path.getsize(out) // 1024, 'KB', flush=True)
def pieces(q, spec, by, scale=1):
    """The triangles a card stands for: whole pieces inside a box, or all that lies in it (loose=True)."""
    b = np.array(spec['box'], float) * np.tile(np.ones(3) * scale, 2) + np.r_[by, by]; m = ((q.P >= b[:3]) & (q.P <= b[3:])).all((1, 2)) & np.isin(q.part.astype(int), [PART['out'], PART['inside']]) & (q.wheel == 0)
    if spec.get('loose'): return m
    sh = q.shells(3e-4); n = np.bincount(sh); k = np.bincount(sh, m); return (k == n)[sh] & (n >= spec.get('least', 1))[sh]
def card(q, spec, sel, src, size, tiles, at, mm):
    """A grille of thousands of bars becomes a picture on a few faces: looked at from the front (or the back), with colour, shade and slope of what is there. at: its place in the strip, on its side."""
    back = spec.get('back', False); s = -1 if back else 1; pt_ = q.part.astype(int); S = q.cut(sel); p = S.P.reshape(-1, 3); lo, hi = p.min(0), p.max(0); w, h = hi[1] - lo[1], hi[2] - lo[2]; X, Y = int(w * 1000 / mm), int(h * 1000 / mm)
    ss = 3; u, v = (np.arange(X * ss) + .5) / (X * ss), (np.arange(Y * ss) + .5) / (Y * ss); V, U = np.meshgrid(v, u, indexing='ij'); y = lo[1] + w * U if not back else hi[1] - w * U; z = hi[2] - h * V; o = np.stack([np.full_like(y, hi[0] + .1 if not back else lo[0] - .1), y, z], -1).reshape(-1, 3); d = np.tile([-float(s), 0, 0], (len(o), 1))
    T, i, uv = Bvh(S.P).hit(o, d, 5); ok = i >= 0; i0 = np.maximum(i, 0); (col, _, rm), mix = skin.sample(S, i0, uv, src, size); n = norm(mix(S.N)); n[(n[:, 0] * s) < 0] *= -1; x = o[:, 0] - s * T; P = np.c_[x, o[:, 1:]]; whole = Bvh(q.P, np.isin(pt_, [PART['glass'], PART['lens'], PART['lamp']])); sh = whole.shade(P, n, 24, .5, .003, .4) * ok; col[~ok] = (5, 5, 6, 255); rm[~ok] = (230, 230, 230, 0); n[~ok] = (s, 0, 0)
    # the few faces: the foremost points of a coarse grid; where nothing is they step back behind the frame
    nx, nz = spec.get('grid', (9, 4)); g = np.where(ok, x * s, -9).reshape(Y * ss, X * ss); there = np.pad(ok.reshape(g.shape)[::3, ::3], 12); there = binary_closing(there, iterations=8)[12:-12, 12:-12]; E = np.zeros((nz + 1, nx + 1)); full = np.zeros_like(E)
    for r in range(nz + 1):
        for k in range(nx + 1): a0, a1 = max(0, int((r - .5) * Y * ss / nz)), int((r + .5) * Y * ss / nz) + 1; b0, b1 = max(0, int((k - .5) * X * ss / nx)), int((k + .5) * X * ss / nx) + 1; m = g[a0:a1, b0:b1]; full[r, k] = there[a0 // 3:a1 // 3 + 1, b0 // 3:b1 // 3 + 1].mean(); m = m[m > -5]; E[r, k] = np.quantile(m, .97) if len(m) > 8 else np.nan
    if np.isnan(E).any(): ix = distance_transform_edt(np.isnan(E), return_distances=False, return_indices=True); E = E[tuple(ix)]
    dz, dy = np.gradient(E, h / nz, w / nx); Ns = norm(np.stack([np.ones_like(E), -dy, dz], -1)); E = E - .02 * np.clip(.7 - full, 0, .7) / .7  # in the frame of the picture: towards the eye, to its right, upwards
    f = [map_coordinates(Ns[..., k], [V.ravel() * nz, U.ravel() * nx], order=1) for k in range(3)]; Nw = norm(np.stack(f, -1)); nl = np.c_[n[:, 0] * s, n[:, 1] * s, n[:, 2]]; R = norm(np.array([0, 1., 0]) - Nw * Nw[:, 1:2]); Dn = -np.cross(Nw, R); Dn = Dn * np.sign(-Dn[:, 2:3] + 1e-9); tn = np.c_[(nl * R).sum(1), (nl * Dn).sum(1)]
    J = lambda A: A.reshape(Y, ss, X, ss, -1).mean((1, 3)); x0, y0, turned = at; x0 += tiles * size; wd = 3; tt = (lambda A: A.transpose(1, 0, 2)) if turned else (lambda A: A)
    def lay(L, A): B = tt(np.clip(np.pad(J(A), ((wd, wd), (wd, wd), (0, 0)), mode='edge'), 0, 255)); L[y0 - wd:y0 - wd + B.shape[0], x0 - wd:x0 - wd + B.shape[1]] = np.round(B)
    t0, t1 = (tn[:, 1:], tn[:, :1]) if turned else (tn[:, :1], tn[:, 1:]); lay(src[0], np.c_[col[:, :3], sh * 255]); lay(src[1], np.c_[np.repeat(t0 * 127.5 + 127.5, 3, 1), t1 * 127.5 + 127.5]); lay(src[2], rm)
    gy, gz = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, nz + 1)); VP = np.stack([E * s, (lo[1] + w * gy) if not back else (hi[1] - w * gy), hi[2] - h * gz], -1).reshape(-1, 3); VN = np.stack([Ns[..., 0] * s, Ns[..., 1] * s, Ns[..., 2]], -1).reshape(-1, 3); a, b = gy * X, gz * Y; VU = np.stack([(x0 + (b if turned else a)) / size, (y0 + (a if turned else b)) / size], -1).reshape(-1, 2); q0 = lambda r, k: r * (nx + 1) + k; TT = np.array([t for r in range(nz) for k in range(nx) for t in ((q0(r, k), q0(r + 1, k), q0(r + 1, k + 1)), (q0(r, k), q0(r + 1, k + 1), q0(r, k + 1)))])
    new = Soup(VP[TT], VN[TT], VU[TT]); new.put(M='card', part=PART['out'], tex=0, door=0, wheel=0, lamp=0, vis=True, off=False, sh=np.ones((len(TT), 3))); print(f'  card {X} x {Y} for {int(sel.sum())} triangles', flush=True); return q.cut(~sel) + new
# ---------------------------------------------------------------- one car
def tones(q):
    """Colour (0 red, 1 blue, 2 white, 3 amber) + 4 x turn of the lamps that blink on an ambulance: red ones take turns from side to side, the middle is white."""
    C = q.C; return np.where(np.abs(C[:, 1]) < .12, 2 + 8, np.where(C[:, 1] > 0, 0, 4))
def fit_in(q, s, part, lamp=0, sh=.92):
    """Adds a piece of our own to a finished car."""
    s.put(part=PART[part], door=0, tex=0, wheel=0, lamp=lamp, vis=True, off=False); s.k['sh'] = np.full((len(s), 3), sh); return q + s
def gather(name, c):
    """All triangles of a car with what they are: part, door, wheel (+ number of the lamp's work)."""
    q = carla(c['whole']) if 'whole' in c else c['make'](c); B = carla(c['bones']).bones if 'bones' in c else c['hubs']; role = np.array([c['slots'].get(m, 'drop') for m in q.M], object); u = q.UV.mean(1) % 1
    for g in c.get('gone', []): role[(u[:, 0] > g[0]) & (u[:, 1] > g[1]) & (u[:, 0] < g[2]) & (u[:, 1] < g[3]) & (role == (g[4] if len(g) > 4 else 0))] = 'drop'  # by its place in the picture: the plates of the parked cars
    q, role = q.cut(role != 'drop'), role[role != 'drop']; glass = np.isin(role, ['glass', 'lens']); sh = q.shells()
    for b in c.get('drop', []):  # marks that are shapes of their own: every piece that lies in the box as a whole
        p = q.P; m = ((p >= np.array(b[:3])) & (p <= np.array(b[3:6]))).all((1, 2)); ins = [i for i in np.unique(sh[m]) if m[sh == i].all()] ; q.k['kill'] = q.k.get('kill', np.zeros(len(q), bool)) | np.isin(sh, ins)
    if 'kill' in q.k: k = ~q.kill; q, role, glass, sh = q.cut(k), role[k], glass[k], sh[k]
    q.k['role'] = role; q.k['hang'] = np.zeros(len(q), int); rng = np.random.default_rng(1).dirichlet((1, 1, 1), 40)
    for t, a in enumerate(c['atlas']):  # stickers: where their picture is transparent there is nothing. Of the ones named in decals the solid middle stays
        A = dds(a['d'] if isinstance(a, dict) else a + '_d')[..., 3]
        if A.min() > 127: continue
        u = np.einsum('kc,tcd->tkd', rng, q.UV) % 1; air = (A[(u[..., 1] * A.shape[0]).astype(int), (u[..., 0] * A.shape[1]).astype(int)] < 128).mean(1); m = q.role == t; ar = q.area * m; k = np.bincount(sh, ar * air) / np.maximum(np.bincount(sh, ar), 1e-9); bad = m & (k[sh] > .3); keep = np.zeros(len(q), bool)
        for r in c.get('decals', []): x = q.UV.mean(1) % 1; lie = bad & (x[:, 0] > r[0] - .05) & (x[:, 0] < r[2] + .05) & (x[:, 1] > r[1] - .05) & (x[:, 1] < r[3] + .05); keep |= lie; q.k['clip'] = np.where(lie, c['decals'].index(r) + 1, q.k.get('clip', np.zeros(len(q), int)))
        q, sh = q.cut(~bad | keep), sh[~bad | keep]
        for i, r in enumerate(c.get('decals', [])): q.k['UV'] = np.where((q.clip == i + 1)[:, None, None], q.UV % 1, q.UV); q = clip(q, q.clip == i + 1, r)
        sh = q.shells()
    for d, h in c.get('hang', {}).items():  # doors of a body in one piece: cut out along their gaps; the right side is the left one mirrored
        for e, s in ((d, 1), (d + 1, -1)):
            y = q.P[..., 1] * s; sh = q.shells(); lo, ln = np.full(sh.max() + 1, 9.), [np.full(sh.max() + 1, v) for v in (9., -9.)]; np.minimum.at(lo, sh, y.min(1)); np.minimum.at(ln[0], sh, q.P[..., 0].min(1)); np.maximum.at(ln[1], sh, q.P[..., 0].max(1)); own = ((lo > h.get('y', .55) - .08) | (ln[1] - ln[0] > 1.9))[sh]; q, k = slab(q, own & (y.mean(1) > h.get('y', .55)) & (q.hang == 0), h['poly']); q.k['hang'] = np.where(k, e, q.hang)
    role = q.k.pop('role'); hang = q.k.pop('hang'); q.k.pop('clip', None); glass = np.isin(role, ['glass', 'lens']); sh = q.shells()
    n = len(q); part = np.full(n, PART['out']); part[role == 'paint'] = PART['paint']; part[role == 'second'] = PART['second']; part[role == 'mirror'] = PART['mirror']; part[role == 'under'] = PART['under']; part[glass] = PART['glass']; ix = np.array([r if isinstance(r, (int, np.integer)) else 0 for r in role]); na = len(c['atlas']); q.k['UV'] = q.UV.copy(); det = np.array([isinstance(r, (int, np.integer)) for r in role])
    q.put(tex=ix); w, R = wheels(q, B, (role != 'paint') & (role != 'under') & ~glass); u = q.UV.mean(1); rub = np.zeros(n, bool)
    if 'tyre' not in c:  # what reaches the road is the tyre, all of its piece
        ws = q.shells(2e-4); far = np.full(ws.max() + 1, 0.); d = np.zeros(n)
        for h, k in ((B['Wheel_Front_Left'], 1), (B['Wheel_Rear_Left'], 2)): m = w == k; d[m] = np.hypot(q.P[m][..., 0] - h[0], q.P[m][..., 2] - h[2]).max(1)
        np.maximum.at(far, ws, d); rub = (w > 0) & (far[ws] > R * .93)
    for t in c.get('tyre', []): rub |= (u[:, 0] % 1 >= t[0]) & (u[:, 1] % 1 >= t[1]) & (u[:, 0] % 1 <= t[2]) & (u[:, 1] % 1 <= t[3]) & (ix == (t[4] if len(t) > 4 else 0))
    part[w > 0] = PART['rim']; part[(w > 0) & rub & det] = PART['tyre']; door = np.zeros(n, int)
    from scipy.spatial import cKDTree
    C = q.C; ours = {}
    for d, (m, b) in c.get('doors', {}).items():
        P = carla(m, at=B[b]).C
        T0 = cKDTree(C); off = np.zeros(3)
        for _ in range(12):  # some doors stand a hair off: they are slid into place first
            r, i = T0.query(P + off); m1 = r < np.quantile(r, .7) + 1e-9; step = np.median(C[i[m1]] - P[m1] - off, 0); off += step
            if abs(step).max() < 1e-6: break
        r, _ = cKDTree(P + off).query(C); m1 = (r < .002) & (w == 0) & ~glass
        door[m1] = d; p = q.P[m1].reshape(-1, 3); ours[d] = (B[b], p.min(0), p.max(0))
    gs = q.shells(3e-4); lens = role == 'lens'; lit = None
    if 'lights' in c: lit = carla(c['lights']) if isinstance(c['lights'], str) else c['lights'](c); T = cKDTree(lit.P.reshape(-1, 3))
    for i in np.unique(gs[glass & ~lens]):  # each pane: a lamp's cover, the glass of a door, or one that stays
        m = glass & (gs == i); p = q.P[m].reshape(-1, 3); a = p.mean(0)
        if lit is not None and T.query(p)[0].min() < .05 and a[2] < c.get('belt', 1.0): lens |= m; continue
        if abs(a[1]) < .35: continue
        for d, (h, lo, hi) in ours.items():
            if (a[1] > 0) == (h[1] > 0) and lo[0] - .02 < p[:, 0].min() and p[:, 0].max() < hi[0] + .04 and a[2] > h[2] - .2: door[m] = d
    for d, h in c.get('hang', {}).items():
        for e, s in ((d, 1), (d + 1, -1)): k = (hang == e) & (w == 0); door[k] = e; p = q.P[k].reshape(-1, 3); ours[e] = (np.array(h['at'], float) * [1, s, 1], p.min(0), p.max(0))
    part[lens] = PART['lens']; out, thr = look_at(q, glass & ~lens, 24000); near = lambda s: np.isin(vid, np.unique(vid[s])).any(1)
    _, vid = np.unique(np.round(q.P.reshape(-1, 3) / 1e-4).astype(np.int64), axis=0, return_inverse=True); vid = vid.reshape(-1, 3); vis, dim = near(out > 0), near(thr > 0); inside = det & ~vis & dim & (w == 0); part[inside] = PART['inside']; keep = vis | dim | glass | (w > 0) & (near(near(out > 0) | (out > 0)) | (out > 0))
    lamp = np.where(lens & (C[:, 0] < 0), LAMP['tail'], 0); q.put(part=part, door=door, wheel=w, lamp=lamp, vis=vis, off=False); q = q.cut(keep); print(f'  {n} triangles, {len(q)} seen, {inside.sum()} inside, wheel R {R:.3f}, doors {[int((door == d).sum()) for d in ours]}, lens {int(lens.sum())}')
    def add(s, **k): nonlocal q; s.put(M='own', tex=0, door=0, wheel=0, lamp=0, vis=True, off=False, **k); q = q + s
    if lit is not None: k = lit.k['lamp'].astype(int) if 'lamp' in lit.k else lamp_kind(lit); lit.k['P'] = lit.P + lit.N * c.get('lift', .012); lit.put(part=np.where(lit.M == c.get('beacon'), PART['beacon'], PART['lamp']), tex=0, door=0, wheel=0, vis=True, off=False); lit.k['lamp'] = np.where(lit.M == c.get('beacon'), tones(lit), k); keep = np.ones(len(lit), bool); [keep.__iand__(~((lit.P > np.array(b[:3])).all((1, 2)) & (lit.P < np.array(b[3:6])).all((1, 2)))) for b in c.get('unlit', [])]; q = q + lit.cut(keep)
    by_ = np.array(c.get('scale', (1, 1, 1)), float); warp = c.get('warp'); shape = lambda P: warp(np.asarray(P, float) * by_) if warp else np.asarray(P, float) * by_
    if (by_ != 1).any() or warp:  # to the size (and the lines) of the real car; wheels stay round
        def grow(q):
            P = shape(q.P); e = 1e-3; J = [(shape(q.P + np.eye(3)[k] * e) - P) / e for k in range(3)]; N = q.N; n = N[..., :1] * np.cross(J[1], J[2]) + N[..., 1:2] * np.cross(J[2], J[0]) + N[..., 2:] * np.cross(J[0], J[1])
            for k, h in B.items():
                if k.startswith('Wheel') and 'wheel' in q.k: m = (q.wheel > 0) & (np.abs(q.C - h)[:, [0, 2]].max(1) < R * 1.3) & (np.sign(q.C[:, 1]) == np.sign(h[1])); P[m] = shape(h) + (q.P[m] - h) * c.get('wheel', by_[2]); n[m] = N[m]
            q.k['P'] = P; q.k['N'] = norm(n)
        if lit is not None: grow(lit)
        grow(q); B = {k: shape(v) for k, v in B.items()}; R *= c.get('wheel', by_[2]); ours = {d: (shape(a), *(lambda p: (p.min(0), p.max(0)))(q.P[q.door == d].reshape(-1, 3))) for d, (a, _, _) in ours.items()}
    pl = {}
    if isinstance(c.get('plates'), tuple): p = carla(c['plates'][0]); p = p.cut(p.M == c['plates'][1]); p.k['P'] = shape(p.P); s = p.C[:, 0] > 0; [pl.__setitem__(f, p.cut(s == f)) for f in (True, False)]
    for f in (True, False):
        g = c.get('plate_at', {}).get(f)
        if g is None and f in pl and len(pl[f]): p = pl[f].P.reshape(-1, 3); G = pl[f].G; a = pl[f].area; nn = norm((G * a[:, None])[(G[:, 0] > 0) == f].sum(0)); g = (p.mean(0) + nn * .004, float(np.arcsin(np.clip(nn[2], -1, 1))))
        elif g is not None: g = (shape(g[0]), g[1])
        if g is not None: add(plate(g[0], g[1], f), part=PART['plate_front' if f else 'plate_rear']); pl[f] = g
    if 'roof' in c: top = shape((c['roof'][0], 0, c['roof'][1])); add(roof_lamp(top[0], top[2]), part=PART['roof'])
    # mirrors and aerials stand off the body: the far levels treat them apart
    body = np.isin(q.part.astype(int), [0, 1]) & (q.wheel == 0); y = np.abs(q.P[..., 1]);  so = q.shells(3e-4); hi_, lo_ = np.full(so.max() + 1, -9.), np.full(so.max() + 1, 9.); np.maximum.at(hi_, so, y.max(1)); np.minimum.at(lo_, so, y.min(1)); z = q.C[:, 2]; belt = float(shape((0, .85, c.get('belt', 1.0)))[2]); wb = np.abs(q.P[(q.part.astype(int) == 0) & (z < belt - .25)][..., 1]).max(); q.k['off'] = body & (z > belt - .22) & (((hi_ > wb + .05) & (lo_ > wb - .13))[so] | (y.min(1) > wb + .003))
    # the middle of the body becomes the middle of the car, its tyres stand on the road
    b = q.P[np.isin(q.part.astype(int), [0, 1, 11])].reshape(-1, 3); mid = (b[:, 0].min() + b[:, 0].max()) / 2; ty = q.P[q.wheel > 0].reshape(-1, 3)[:, 2].min() if (q.wheel > 0).any() else 0; by = np.array([-mid, 0, -ty - .004]); q.k['P'] = q.P + by
    if lit is not None: lit.k['P'] = lit.P + by
    print(f'  middle at {mid:.3f}, tyres at {ty:.3f}, mirrors {int(q.off.sum())}', flush=True); return q, dict(hubs={k: v + by for k, v in B.items()}, R=R, doors={d: tuple(np.asarray(a) + by for a in v) for d, v in ours.items()}, plates={f: (np.asarray(g[0]) + by, g[1]) if g is not None and not hasattr(g, 'k') else None for f, g in pl.items()}, lit=lit, by=by, scale=by_, belt=belt + by[2], roof=top + by if 'roof' in c else None)
def shaded(q, solid):
    """Shade in every corner. Outside: how open the place is within a metre, the road counts little. Inside: how much of the sky comes in through the panes."""
    n = len(q); P, N = q.P, q.N; g = q.part.astype(int); C = P.mean(1, keepdims=True); at = P * .86 + C * .14; ins = g == PART['inside']; see = np.isin(solid.part.astype(int), [PART['glass'], PART['lens'], PART['lamp'], PART['roof']]); b = Bvh(solid.P, see); A = np.ones((n, 3), np.float32)
    o = ~ins; A[o] = b.shade(at[o].reshape(-1, 3), N[o].reshape(-1, 3), 96, .9, .006, .45).reshape(-1, 3)
    if ins.any(): A[ins] = b.shade(at[ins].reshape(-1, 3), N[ins].reshape(-1, 3), 128, 30, .006, .22).reshape(-1, 3)
    k = np.c_[np.round(P.reshape(-1, 3) * 2e3), np.round(N.reshape(-1, 3) * 3)].astype(np.int32); _, v = np.unique(k, axis=0, return_inverse=True); w = np.repeat(q.area + 1e-9, 3); a = np.bincount(v, w * A.ravel()) / np.bincount(v, w); return a[v].reshape(n, 3)
LEVELS = [(30000, dict(paint=1, second=1, out=1.3, inside=3.2, tyre=1.5, rim=1.3, glass=1.2, lens=1.2, lamp=2, mirror=1, under=1.2, beacon=1.5)), (9500, dict(paint=1, second=1, out=1.5, inside=7, tyre=1.8, rim=1.6, glass=1.2, lens=1.6, lamp=2.2, mirror=1.2, under=1.4, beacon=2))]
def near_levels(c, q, tiles, levels):
    """The first two levels: all parts as they are, fewer triangles. Attributes: position, normal, uv (in the picture), kit = (part + 32 * door, shade, wheel, lamp)."""
    det = np.isin(q.part.astype(int), [PART[k] for k in ('out', 'inside', 'tyre', 'rim')]); w = q.UV[det]; own = (q.M[det] == 'card')[:, None, None]; w = np.where(own, w, w - np.floor(w.min(1, keepdims=True) + 1e-6)); w[..., 0] = (w[..., 0] + q.tex[det].astype(float)[:, None]) / (tiles + STRIP / 2048); U = q.UV.copy(); U[det] = w
    pa = np.isin(q.part.astype(int), [PART[k] for k in ('paint', 'second', 'glass', 'lens', 'lamp', 'mirror', 'under')]); U[pa] = 0; q = Soup(q.P, q.N, U, **{k: q.k[k] for k in ('part', 'door', 'wheel', 'lamp', 'sh')}); kit = np.stack([np.repeat((q.part + 32 * q.door)[:, None], 3, 1), np.round(q.sh * 255), np.repeat(q.wheel[:, None], 3, 1), np.repeat(q.lamp[:, None], 3, 1)], 2).astype(float); q.k['kit'] = kit / 255
    order = np.lexsort((q.wheel.astype(int), q.door.astype(int), q.part.astype(int))); q = q.cut(order); part = q.part.astype(int); first, idx = weld(q, ('kit',)); P, N, U, K = (q.k[k].reshape(len(q) * 3, -1)[first] for k in ('P', 'N', 'UV', 'kit')); names = {v: k for k, v in PART.items()}
    cuts = np.flatnonzero(np.r_[True, part[1:] != part[:-1], True]); groups = [(a * 3, (b - a) * 3) for a, b in zip(cuts[:-1], cuts[1:])]; gname = [names[part[a]] for a in cuts[:-1]]; att = np.c_[N, U * 2, K[:, :1] * 8]; lv = []
    for i, (total, w) in enumerate(levels):
        g = []
        for k, n in enumerate(gname):
            if n in w: g.append([k, w[n] * (c.get('bear', {}).get(n, 1)), (['Prune'] if n in ('out', 'inside', 'lens', 'lamp', 'paint', 'second', 'under') and i else []) + (['Permissive'] if i else []), 0])
            elif n in ('plate_front', 'plate_rear', 'roof'): g.append([k, .5, [], groups[k][1] // 3])
        lv.append(dict(total=total, groups=g, most=.6))
    R = thin(P, att, [.35, .35, .35, .5, .5, 1], groups, lv, idx); lods = []
    for i, ((e, L), l) in enumerate(zip(R, lv)):
        gl = [k for k, g in enumerate(l['groups']) if gname[g[0]] in ('glass', 'lens', 'lamp')]; op = [k for k in range(len(L)) if k not in gl]; J = np.concatenate([L[k] for k in op + gl]); m = sum(len(L[k]) for k in op); used = [('solid', 0, m), ('glass', m, len(J) - m)]
        lods.append(model.lod(P, J, normal=N, uv=U, parts=used, kit=(np.round(K * 255), 'u8'))); print(f'  level {i}: {len(J)} triangles, error {e * 1000:.1f} mm,', ' '.join(f"{gname[l['groups'][k][0]]} {len(L[k])}" for k in range(len(L)) if len(L[k])), flush=True)
    return lods
def far_levels(c, q, I, charts, prof, tiles, size):
    """The skins of the far levels. Panes come first: without them the same triangles throw the shadow of a car one can look through."""
    p = q.part.astype(int); H = I['hubs']; W = (tiles + STRIP / 2048) * size; fit = lambda uv: uv / [W, size]; hubs = [(H[f'Wheel_{a}_{b}'], s, n) for a, n in (('Front', 1), ('Rear', 2)) for b, s in (('Left', 1), ('Right', -1))]; wc = next(k for k in charts if k.kind == 'wheel'); R, top, pr = prof; budget = c.get('far', (2600, 700)); lods = []
    solid = np.isin(p, [PART[k] for k in ('paint', 'second', 'out', 'glass', 'lens', 'under', 'mirror')]) & (q.wheel == 0) & ~q.off & q.vis; body = q.P[(p == PART['paint']) & (q.wheel == 0)]; I['floor'] = floor = c.get('floor', float(np.quantile(body[..., 2], .004)) + .01); S = skin.shell(q.cut(solid), charts, [(h[0], h[2], R * 1.3) for h, sd, n in hubs if sd > 0], floor, budget)
    def soup(P, N, UV, part, wheel=0, lamp=0, sh=1.): n = len(P); return Soup(P, N, UV, kit=np.stack([np.full((n, 3), part), np.broadcast_to(np.round(np.asarray(sh) * 255), (n, 3)), np.full((n, 3), wheel), np.full((n, 3), lamp)], 2).astype(float) / 255)
    off = q.cut(q.off); few = lambda s, n: s.cut(np.zeros(len(s), bool)) if not len(s) else None
    for i, (X, N, f, pane) in enumerate(S):
        o = np.argsort(~pane, kind='stable'); X, N, f = X[o], N[o], f[o]; q2 = soup(X, N, fit(skin.charted(X, f, charts)), SKIN)
        if len(off):  # the mirrors, simply thinner
            o = Soup(off.P, off.N, off.UV, sh=off.sh); first, idx = weld(o, ('sh',)); V, VN = off.P.reshape(-1, 3)[first], off.N.reshape(-1, 3)[first]; r = thin(V, VN, [.2] * 3, [(0, idx.size)], [dict(total=(72, 24)[i], groups=[[0, 1, ['Permissive'], 0]], most=.3)], idx.ravel())[0][1][0]; g = np.bincount(off.part.astype(int), off.area).argmax(); a = off.C; uvd = np.zeros((len(r), 3, 2)); q2 = q2 + soup(V[r], VN[r], uvd, PART['paint'] if g == PART['paint'] else PART['under'], sh=.8)
        for h, s, n in hubs:
            out = I['faces'][n]; P, N2, uv, tread = skin.disc(h, s, R, abs(h[1]) + out, max(.12, out + .10 + pr[0][1]), pr, wc, H['Wheel_Front_Left'], 18 if i == 0 else 12, i == 1); q2 = q2 + soup(P, N2, fit(uv), PART['rim'], n)
        for k in ('plate_front', 'plate_rear'): m = p == PART[k]; g = q.cut(m); g = g.cut(np.abs(g.G[:, 0]) > .6); g = g.cut(np.arange(len(g)) < 2); q2 = q2 + soup(g.P, g.N, g.UV, PART[k]) if len(g) else q2
        g = q.cut(p == PART['beacon'])
        for k in np.unique(sb := g.shells(2e-3)) if len(g) else []: s1 = g.cut(sb == k); a, b = s1.P.min((0, 1)), s1.P.max((0, 1)); b = np.maximum(b, a + .004); bx = box(a, b); q2 = q2 + soup(bx.P, bx.N, bx.UV, PART['beacon'], lamp=int(s1.lamp[0]))
        m = p == PART['roof']; g = q.cut(m); q2 = q2 + soup(g.P, g.N, g.UV, PART['roof']) if len(g) else q2; first, idx = weld(q2, ('kit',)); n3 = len(q2) * 3; V = [q2.k[k].reshape(n3, -1)[first] for k in ('P', 'N', 'UV', 'kit')]; lods.append(model.lod(V[0], idx, normal=V[1], uv=np.clip(V[2], 0, 1), parts=[('pane', 0, int(pane.sum())), ('solid', int(pane.sum()), len(idx) - int(pane.sum()))], kit=(np.round(V[3] * 255), 'u8'))); print(f'  level {i + 2}: {len(idx)} triangles', flush=True)
    return lods
def info(name, c, q, I):
    """What the program has to know about a car: sizes, wheels, hinges, lamps, places of people."""
    r3 = lambda v: [round(float(x), 3) for x in v]; B = I['hubs']; m = ~q.off & (q.part.astype(int) != PART['roof']); b = q.P[np.isin(q.part.astype(int), [0, 1, 11]) & m].reshape(-1, 3); body = q.P[(q.part.astype(int) == 0) & m].reshape(-1, 3); lit = I['lit']; o = {'name': name, 'size': r3([b[:, 0].max() - b[:, 0].min(), 2 * np.abs(body[body[:, 2] < I['belt'] - .25][:, 1]).max(), body[:, 2].max()]), 'hub': r3([B['Wheel_Front_Left'][0], B['Wheel_Rear_Left'][0], abs(B['Wheel_Front_Left'][1]), abs(B['Wheel_Rear_Left'][1]), B['Wheel_Front_Left'][2]]), 'r': round(float(I['R']), 3)}
    o['doors'] = {int(d): [r3(h), r3(lo), r3(hi)] for d, (h, lo, hi) in I['doors'].items()}; o['plates'] = [[r3(I['plates'][f][0]), round(I['plates'][f][1], 3)] if f in I['plates'] and I['plates'][f] is not None and not hasattr(I['plates'][f], 'k') else None for f in (True, False)]
    if 'roof' in c: o['roof'] = r3(I['roof'])
    if lit is not None:
        L = {}; k = lit.k['lamp'].astype(int); s = lit.C
        for n, v in LAMP.items():
            m = (k == v) & (s[:, 1] > .05); m = m if m.any() else (k == v) & (s[:, 1] < -.05)
            if m.any(): a = lit.area[m][:, None]; p = (s[m] * a).sum(0) / a.sum(); L[n] = r3([p[0], abs(p[1]), p[2]])
        o['lamps'] = L; B4 = {}; p = lit.P.reshape(len(lit), -1, 3); front = s[:, 0] > 0
        for n, m in (('head', front & (k == 0)), ('tail', ~front & np.isin(k, [1, 2])), ('turnF', front & np.isin(k, [3, 4])), ('turnR', ~front & np.isin(k, [3, 4]))):
            if m.any(): a = p[m].reshape(-1, 3); B4[n] = r3([np.abs(a[:, 1]).min(), np.abs(a[:, 1]).max(), a[:, 2].min(), a[:, 2].max()])
        o['boxes'] = B4
    d = o['doors']; o['sill'] = round(float(I['floor']), 3)
    if d: f = d[1]; r = d.get(3) or f; z = I['belt'] - .12; o['sign'] = [r3([f[1][0] + .12, f[2][0] - .16, z - .19, z]), r3([r[1][0] + .30, r[1][0] + .80, z - .17, z - .01]), r3([f[1][0] + .05, f[2][0] - .10, z - .22, z + .02])]; o['dash'] = r3([f[0][0] - .5, f[0][0] + .05, z - .15, z + .22])
    g = q.cut(q.part.astype(int) == PART['beacon'])
    if len(g):  # where the lamps are that blink: place, colour, turn, size
        s = g.shells(2e-3); L = {}
        for k in np.unique(s): a = g.cut(s == k); L.setdefault((int(a.lamp[0]), a.C[:, 0].mean() > 0, abs(a.C[:, 0].mean()) > 1.5), []).append((a.P.reshape(-1, 3).mean(0), a.area.sum()))
        o['beacon'] = [[*r3(np.average([p for p, _ in v], 0, [w for _, w in v]) + [.03 * (1 if f else -1) if far else 0, 0, .02]), t % 4, t // 4, round(float(np.clip(1.1 * sum(w for _, w in v) ** .3 * 1.4, .45, 1.2)), 2)] for (t, f, far), v in L.items()]
    o.update(c.get('info', {})); return o
def bake(name):
    import pickle; c = {**CAR[name]}; t = time.time(); print(name, flush=True); os.makedirs(DEST, exist_ok=True); keep = f'{TMP}/{name}.gather'; size, tiles = 2048, len(c['atlas'])
    if os.environ.get('AGAIN') and os.path.exists(keep): q, I = pickle.load(open(keep, 'rb'))
    else: q, I = gather(name, c); q.k['sh'] = shaded(q, q); pickle.dump((q, I), open(keep, 'wb'))
    if 'dress' in c: q = c['dress'](q, I, c)
    src = pictures(c); p = q.part.astype(int); H = I['hubs']; R = I['R']; I['faces'] = {}
    for n, k in ((1, 'Front'), (2, 'Rear')): h = H[f'Wheel_{k}_Left']; m = (q.wheel == n) & (q.C[:, 1] > 0); I['faces'][n] = float(np.quantile(q.P[m][..., 1], .995) - h[1]) if m.any() else .1
    # what is photographed for the far levels, and the grilles: all of it has to fit into the strip
    b = q.P[~q.off & (q.wheel == 0) & (p != PART['roof'])].reshape(-1, 3); lo, hi = b.min(0) - .01, b.max(0) + .01; h = H['Wheel_Front_Left']; G = I.get('scale', 1); sel = [pieces(q, k, I['by'], G) for k in c.get('cards', [])]; sizes = [np.ptp(q.P[m].reshape(-1, 3), 0) for m in sel]
    for k in (1, .94, .88, .82, .76, .7, .64, .58, .52, .46, .4):
        dens = 178 * k; charts = [skin.Chart(n, lo, hi, dens) for n in ('side', 'top', 'front', 'back')] + [skin.Chart('wheel', (h[0] - R * 1.01, h[1] - .3, h[2] - R * 1.01), (h[0] + R * 1.01, h[1] + .3, h[2] + R * 1.01), 480 * k)]; mm = [k2.get('mm', 1.3) / k for k2 in c.get('cards', [])]; r = skin.place([(a.w, a.h) for a in charts] + [(int(s[1] * 1000 / m), int(s[2] * 1000 / m)) for s, m in zip(sizes, mm)], STRIP, size, 10)
        if r: break
    print(f'  strip: {dens:.0f} pixels a metre', flush=True); [a.put(*r[i], tiles * size) for i, a in enumerate(charts)]; skin.photograph(q, I['lit'], charts, src, size, PART, c.get('rear', 'red'), c.get('dark', (9, 9, 10))); prof = skin.wheel_view(q, charts[-1], src, size, h); far = far_levels(c, q, I, charts, prof, tiles, size); q0 = q
    for i, k in enumerate(c.get('cards', [])): q = card(q, k, pieces(q, k, I['by'], G), src, size, tiles, r[len(charts) + i], mm[i])
    J = info(name, c, q0, I); L = near_levels(c, q, tiles, c.get('levels', LEVELS)); s = model.write(f'{DEST}/{name}.mdl', L + far, J); print('  model', s // 1024, 'KB', json.dumps(J)[:1200]); pack(name, src, c.get('size', 1024)); print(f'  {time.time() - t:.0f} s', flush=True)
def table():
    """What all finished cars say about themselves, for the program: it has to know sizes and places before a model is loaded."""
    T = {}
    for n in CAR:
        f = f'{DEST}/{n}.mdl'
        if os.path.exists(f): i = model.read(f)[0]; i.pop('name', None); i.pop('lamps', None); T[n] = i
    open(os.path.join(HERE, '../../src/walk/cars/table.js'), 'w').write('// Written by scripts/cars/bake.py: sizes and places of every model in metres, x ahead of the middle of the car, y to its left, z above the road. Not to be changed by hand.\nexport default {\n' + ''.join(f'  {n}: {json.dumps(i, separators=(", ", ": "))},\n' for n, i in T.items()) + '};\n')
if __name__ == '__main__':
    for n in (CAR if sys.argv[1:] == ['all'] else sys.argv[1:]):
        if n != 'table': bake(n)
    if sys.argv[-1] in ('all', 'table'): table()
