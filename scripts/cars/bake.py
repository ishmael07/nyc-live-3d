"""Makes the cars of the walk out of CARLA's vehicle models (CC BY 4.0, CARLA team, Computer Vision Center, UAB): levels of detail, parts by number, shade baked in, marks of the makers taken off.

    pyv/bin/python scripts/cars/bake.py crown suv … table   (or: all)   ->  public/data/walk/cars/<name>.mdl, <name>.ktx2, <name>.s.ktx2; table: src/walk/cars/table.js, too

CARLA_OUT: the converted packages, CARS_TMP: a folder for the compiled ray caster (needs gcc) with meshoptimizer in npm/node_modules, KTX: the ktx tool. models.py says what each car is made of."""
import sys, os, json, time, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets'))
from scipy.ndimage import map_coordinates, distance_transform_edt, binary_closing; from mesh import *; from models import CAR; from makes import Entries, NAMES; import model, skin, people; from skin import STRIP, SKIN
CAR = Entries(CAR); DEST = os.path.join(HERE, '../../public/data/walk/cars'); PART = dict(paint=0, out=1, inside=2, tyre=3, rim=4, glass=5, lens=6, lamp=7, plate_front=8, plate_rear=9, roof=10, second=11, mirror=12, under=13, skin=SKIN, beacon=15, person=16)
LAMP = dict(low=0, tail=1, brake=2, left=3, right=4, reverse=5, fog=6)  # what makes a lamp burn

def eyes(lo, hi, n=260):
    """Where people and cameras stand: a shell round the car from ankle height to a few metres above, near and far."""
    r = np.random.default_rng(7); a = r.uniform(0, 2 * np.pi, n); d = np.r_[r.uniform(1.2, 3, n // 2), r.uniform(4, 14, n - n // 2)]; z = np.r_[r.uniform(.25, 2.6, n // 2), r.uniform(.4, 7, n - n // 2)]; h = (hi - lo) / 2; c = (hi + lo) / 2
    return np.c_[c[0] + np.cos(a) * (h[0] + d), c[1] + np.sin(a) * (h[1] + d), z]
def look_at(q, glass, rays=30000):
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
def housings(q, chrome=False):
    """What sits behind the cover of a lamp says 8 where lamps say what they do: its mirrors are bright, and they shine when it burns. 9: all of it is a mirror, as in older cars."""
    p = q.part.astype(int); k = np.flatnonzero(np.isin(p, [PART['out'], PART['inside']]) & (q.wheel == 0) & (np.abs(q.C[:, 0]) > 1.2)); s = np.sign(q.C[k, 0]); b = Bvh(q.P, p == PART['lamp']); o = q.C[k] + norm(q.N[k].mean(1)) * .003; n = np.zeros(len(k)); lamp = np.array(q.lamp)
    for y in (0, .35, -.35): _, i, _ = b.hit(o, norm(np.c_[s, np.full(len(k), y), np.full(len(k), .1 * abs(y))]), .6); n += (i >= 0) & (p[np.maximum(i, 0)] == PART['lens'])
    lamp[k[n > 1]] = 9 if chrome else 8; print(f'  {int((n > 1).sum())} behind the covers of lamps'); return lamp
def roof_ad(q, I):
    """The lit board that many cabs carry along the roof: two pictures leaning together over a black frame. Its corners say 1 (picture) or 2 (frame) where lamps say what they do; the program draws it on some cabs only and moves their lamp ahead."""
    x1 = I['roof'][0] + .16; x0 = x1 - 1.16; m = np.isin(q.part.astype(int), [PART[k] for k in ('paint', 'second', 'out', 'glass')]) & ~q.off.astype(bool) & (q.wheel == 0); b = Bvh(q.P[m]); feet = [(x, max(3 - float(b.hit([[x, y, 3.]], [[0, 0, -1.]], 3)[0][0]) for y in (-.16, 0, .16))) for x in (x0 + .17, x1 - .17)]; z = max(f[1] for f in feet) + .045; h = .34; f = box((x0, -.19, z), (x1, .19, z + h), (.03, .155))
    for x, a in feet: f = f + box((x - .02, -.21, a - .02), (x + .02, .21, z + .004))
    f.put(lamp=2); n = norm(np.array([0, h, .155]))
    for s in (1, -1): g = quad((x0 + .58, s * (.1125 + n[1] * .004), z + h / 2 + n[2] * .004), (-s * .535, 0, 0), (0, -s * .0775 * .9, h / 2 * .9)); g.put(lamp=1); f = f + g
    f.put(part=PART['roof'], M='own', vis=True, sh=np.full((len(f), 3), .92)); [f.put(**{k: np.zeros((len(f), *v.shape[1:]), v.dtype)}) for k, v in q.k.items() if k not in f.k]; return f
# ---------------------------------------------------------------- pictures
def heal(a, r, how='ring'):
    """Takes a mark out of a picture: the rectangle becomes what lies round it."""
    h, w = a.shape[:2]; x0, x1 = int(r[0] * w), int(np.ceil(r[2] * w)); y0, y1 = int(r[1] * h), int(np.ceil(r[3] * h)); x0, y0 = max(0, x0), max(0, y0); m = max(3, w // 300)
    ring = np.concatenate([a[max(0, y0 - m):y0, x0:x1].reshape(-1, 4), a[y1:y1 + m, x0:x1].reshape(-1, 4), a[y0:y1, max(0, x0 - m):x0].reshape(-1, 4), a[y0:y1, x1:x1 + m].reshape(-1, 4)]).astype(float); c = np.median(ring, 0); rng = np.random.default_rng(3); a[y0:y1, x0:x1] = np.clip(c + rng.normal(0, 1.2, (y1 - y0, x1 - x0, 1)), 0, 255)
def pictures(c, size=2048):
    """The three layers of a car's picture: colour + shade, normal x + y, roughness + metal; several source pictures stand side by side."""
    A = [np.full((size, size * len(c['atlas']) + STRIP, 4), v, np.uint8) for v in (30, 128, 128)]  # on the right there is room for what bake.py photographs itself
    def lay(k, d, m, o):
        x = slice(k * size, (k + 1) * size); A[0][:, x, :3] = d[..., :3]; A[0][:, x, 3] = o[..., 0]; A[1][:, x, :3] = m[..., :1]; A[1][:, x, 3] = m[..., 1]; A[2][:, x, :3] = o[..., 1:2]; A[2][:, x, 3] = o[..., 2]
    for k, a in enumerate(c['atlas']):
        if isinstance(a, dict) and 'cells' in a:  # a colour for each field
            s = size // 4; d, m, o = (np.full((size, size, 4), v, np.uint8) for v in (60, 128, 255))
            for i, (rgb, rough, metal) in enumerate(a['cells'].values()): y, x = i // 4 * s, i % 4 * s; d[y:y + s, x:x + s, :3] = rgb; o[y:y + s, x:x + s, 1:3] = (rough * 255, metal * 255)
            lay(k, d, m, o); continue
        n = a if isinstance(a, dict) else {'d': a + '_d', 'n': a + '_n', 'o': a + '_orm'}; d, m, o = (dds(n[x], size) if n.get(x) else None for x in 'dno'); d = np.full((size, size, 4), 128, np.uint8) if d is None else d; m = np.full_like(d, 128) if m is None else m; o = np.tile(np.array([255, 150, 0, 255], np.uint8), (size, size, 1)) if o is None else o
        for r in c['logos']:
            if (r[4] if len(r) > 4 else 0) == k: heal(d, r); heal(o, r); heal(m, r)
        for f in c.get('paintover', []):
            if f[0] == k: f[1](d, m, o)
        lay(k, d, m, o)
    return A
KTX = os.environ.get('KTX', '/tmp/claude-0/s/700453696458/scratchpad/realism/materials/enc/ktx/bin/ktx')
def pack(name, layers, size=1024):
    """The layers in two sizes, then as compressed pictures. ENCODE=later leaves the second step to `bake.py enc:<name>`: the big arrays are gone by then."""
    for s, end in ((size, ''), (size // 2, '.s')):
        for i, a in enumerate(layers): Image.merge('RGBA', [Image.fromarray(a[..., k]).resize((s * a.shape[1] // a.shape[0], s), Image.LANCZOS) for k in range(4)]).save(f'{TMP}/{name}{end}.{i}.png')  # each number by itself: in one go Pillow multiplies the first three by the fourth
    if os.environ.get('ENCODE') != 'later': encode(name)
def encode(name):
    for end in ('', '.s'):
        out = f'{DEST}/{name}{end}.ktx2'; subprocess.run([KTX, 'create', '--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear', '--generate-mipmap', '--levels', '6', '--threads', '2', '--layers', '3', '--encode', 'basis-lz', '--clevel', '1', '--qlevel', '128', *[f'{TMP}/{name}{end}.{i}.png' for i in range(3)], out], check=True, env={**os.environ, 'LD_LIBRARY_PATH': os.path.join(os.path.dirname(os.path.dirname(KTX)), 'lib')}); print('  picture', end or 'full', os.path.getsize(out) // 1024, 'KB', flush=True)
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
    f = [map_coordinates(Ns[..., k], [V.ravel() * nz, U.ravel() * nx], order=1) for k in range(3)]; Nw = norm(np.stack(f, -1)); nl = np.c_[n[:, 0] * s, n[:, 1] * s, n[:, 2]]; R = norm(np.array([0, 1., 0]) - Nw * Nw[:, 1:2]); Dn = -np.cross(Nw, R); Dn = Dn * np.sign(-Dn[:, 2:3] + 1e-9); tn = np.c_[(nl * R).sum(1), (nl * Dn).sum(1)]; gone = np.exp(-np.maximum(0, map_coordinates(E, [V.ravel() * nz, U.ravel() * nx], order=1) - x * s - .010) / .022); sh = sh * (.12 + .88 * gone); col[:, :3] *= (.30 + .70 * gone)[:, None]  # behind the bars it is dark
    if 'tone' in spec: k = col[:, :3].mean(1) < spec['tone'][0]; col[k, :3] *= spec['tone'][1]; rm[k] = (rm[k] * [1, 1, 1, 0] + 60).clip(0, 160) * [1, 1, 1, 0]  # bars of black plastic
    J = lambda A: A.reshape(Y, ss, X, ss, -1).mean((1, 3)); x0, y0, turned = at; x0 += tiles * size; wd = 3; tt = (lambda A: A.transpose(1, 0, 2)) if turned else (lambda A: A)
    def lay(L, A): B = tt(np.clip(np.pad(J(A), ((wd, wd), (wd, wd), (0, 0)), mode='edge'), 0, 255)); L[y0 - wd:y0 - wd + B.shape[0], x0 - wd:x0 - wd + B.shape[1]] = np.round(B)
    t0, t1 = (tn[:, 1:], tn[:, :1]) if turned else (tn[:, :1], tn[:, 1:]); lay(src[0], np.c_[col[:, :3], sh * 255]); lay(src[1], np.c_[np.repeat(t0 * 127.5 + 127.5, 3, 1), t1 * 127.5 + 127.5]); lay(src[2], rm)
    gy, gz = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, nz + 1)); VP = np.stack([E * s, (lo[1] + w * gy) if not back else (hi[1] - w * gy), hi[2] - h * gz], -1).reshape(-1, 3); VN = np.stack([Ns[..., 0] * s, Ns[..., 1] * s, Ns[..., 2]], -1).reshape(-1, 3); a, b = gy * X, gz * Y; VU = np.stack([(x0 + (b if turned else a)) / size, (y0 + (a if turned else b)) / size], -1).reshape(-1, 2); q0 = lambda r, k: r * (nx + 1) + k; TT = np.array([t for r in range(nz) for k in range(nx) for t in ((q0(r, k), q0(r + 1, k), q0(r + 1, k + 1)), (q0(r, k), q0(r + 1, k + 1), q0(r, k + 1)))])
    new = Soup(VP[TT], VN[TT], VU[TT]); new.put(M='card', part=PART['out'], tex=0, door=0, wheel=0, lamp=0, vis=True, off=False, deep=False, sh=np.ones((len(TT), 3))); print(f'  card {X} x {Y} for {int(sel.sum())} triangles', flush=True); return q.cut(~sel) + new
# ---------------------------------------------------------------- one car
def tones(q):
    """Colour (0 red, 1 blue, 2 white, 3 amber) + 4 x turn of the lamps that blink on an ambulance: red ones take turns from side to side, the middle is white."""
    C = q.C; return np.where(np.abs(C[:, 1]) < .12, 2 + 8, np.where(C[:, 1] > 0, 0, 4))
def helm_of(q):
    """The steering wheel of the driver: the ring among the pieces of the inside, with what lies in it. -> (which triangles, middle, axis pointing ahead, radius) or None"""
    on = np.flatnonzero(np.isin(q.part.astype(int), [PART['out'], PART['inside'], PART['under']]) & (q.wheel == 0)); a = q.cut(on); s = a.shells(3e-4); k = s.max() + 1; lo, hi = np.full((k, 3), 9.), np.full((k, 3), -9.); best = None
    for i in range(3): np.minimum.at(lo[:, i], s, a.P[..., i].min(1)); np.maximum.at(hi[:, i], s, a.P[..., i].max(1))
    n = np.bincount(s); d = hi - lo; m = (d[:, 1] > .25) & (d[:, 1] < .50) & (lo[:, 1] > .05) & (hi[:, 1] < .75) & (d[:, 2] > .16) & (d[:, 2] < .50) & (d[:, 0] < .45) & (n > 60) & ((lo + hi)[:, 0] > -.4)
    for i in np.flatnonzero(m):
        V = np.unique(np.round(a.P[s == i].reshape(-1, 3), 5), axis=0); c = (V.max(0) + V.min(0)) / 2; W = np.linalg.svd(V - V.mean(0), full_matrices=False)[2][2]; ax = W * (1 if W[0] > 0 else -1); r = np.linalg.norm(np.cross(V - c, ax), axis=1); R = np.quantile(r, .98); ring = (r > .78 * R).mean() * (abs(ax[2]) < .93) * (1 if R > .16 else .6)  # what lies flat is the foot of a seat
        if best is None or ring > best[0]: best = ring, i, c, ax, R
    if best is None: return None
    _, i, c, ax, R = best; V = a.P - c; f = np.bincount(s, (np.abs(V @ ax).max(1) < .075) & (np.linalg.norm(np.cross(V, ax), axis=-1).max(1) < R * 1.01)) / n; return on[(f > .98)[s] | (s == i)], c, ax, float(R)
def seats_of(q, y, x1, z1):
    """Looks down along the middle of the driver's seat, from x1 backwards: a cushion, then a back that rises, then the seat behind it. -> the hips of the people: [(x, z)] in front, behind (or None)"""
    a = q.cut(np.isin(q.part.astype(int), [PART['out'], PART['inside']]) & (q.wheel == 0)); x = np.arange(x1, x1 - 2.1, -.02); o = np.array([[X, y + d, z1] for d in (-.06, 0, .06) for X in x]); T, i, _ = Bvh(a.P).hit(o, np.tile([0, 0, -1.], (len(o), 1)), 3); z = np.median((z1 - T).reshape(3, -1), 0); r = []; k = 0; floor = np.sort(z)[:6].mean()
    for row in (0, 1):
        while k < len(x) and (z[k] < floor + .10 or (row and z[k] > r[0][1] + .15)): k += 1
        low, n, hip = 9., 0, None
        while k < len(x):
            if z[k] > floor + .10:
                if n > 3 and z[k] > low + .10: hip = (float(x[k] + .15), low); break
                low = min(low, z[k]); n += 1
            k += 1
        if hip is None: r.append(None); break
        r.append(hip); k0 = k
        while k < len(x) and z[k] <= low + .28 and k - k0 < 16: k += 1  # up the back
        while k < len(x) and (z[k] > low + .25 or x[k] > hip[0] - .45): k += 1  # and down behind it
    if r and r[0] and r[0][0] > x1 - .15: r[0] = (x1 - .24, r[0][1])  # nobody sits that near to his steering wheel
    if len(r) > 1 and r[0] and r[1] and r[0][0] - r[1][0] < .62: r[1] = (r[0][0] - .85, r[0][1] + .02)  # what was found is still the front one
    return (r + [None, None])[:2]
def fit_in(q, s, part, lamp=0, sh=.92):
    """Adds a piece of our own to a finished car."""
    s.put(part=PART[part], door=0, tex=0, wheel=0, lamp=lamp, vis=True, off=False, deep=False); s.k['sh'] = np.full((len(s), 3), sh); return q + s
def gather(name, c):
    """All triangles of a car with what they are: part, door, wheel (+ number of the lamp's work)."""
    q = carla(c['whole']) if 'whole' in c else c['make'](c); B = {k: v - [c.get('long', 0) if k.startswith('Wheel_Rear') else 0, 0, 0] for k, v in (carla(c['bones']).bones if 'bones' in c else c['hubs']).items()}; role = np.array([c['slots'].get(m, 'drop') for m in q.M], object); u = q.UV.mean(1) % 1
    for g in c.get('gone', []): role[(u[:, 0] > g[0]) & (u[:, 1] > g[1]) & (u[:, 0] < g[2]) & (u[:, 1] < g[3]) & (role == (g[4] if len(g) > 4 else 0))] = 'drop'  # by its place in the picture: the plates of the parked cars
    q, role = q.cut(role != 'drop'), role[role != 'drop']; glass = np.isin(role, ['glass', 'lens']); sh = q.shells()
    for b in c.get('drop', []):  # marks that are shapes of their own: every piece that lies in the box as a whole
        p = q.P; m = ((p >= np.array(b[:3])) & (p <= np.array(b[3:6]))).all((1, 2)); ins = [i for i in np.unique(sh[m]) if m[sh == i].all()] ; q.k['kill'] = q.k.get('kill', np.zeros(len(q), bool)) | np.isin(sh, ins)
    if 'kill' in q.k: k = ~q.kill; q, role, glass, sh = q.cut(k), role[k], glass[k], sh[k]
    q.k['role'] = role; q.k['hang'] = np.zeros(len(q), int); rng = np.random.default_rng(1).dirichlet((1, 1, 1), 40)
    for t, a in enumerate(c['atlas']):  # stickers: where their picture is transparent there is nothing. Of the ones named in decals the solid middle stays
        if isinstance(a, dict) and 'cells' in a: continue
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
    gs = np.full(len(q), -1); gs[glass] = q.cut(glass).shells(3e-4); lens = role == 'lens'; lit = None
    if 'lights' in c: lit = carla(c['lights']) if isinstance(c['lights'], str) else c['lights'](c); T = cKDTree(lit.P.reshape(-1, 3))
    for i in np.unique(gs[glass & ~lens]):  # each pane: a lamp's cover, the glass of a door, or one that stays
        m = glass & (gs == i); p = q.P[m].reshape(-1, 3); a = p.mean(0)
        if lit is not None and T.query(p)[0].min() < .05 and a[2] < c.get('belt', 1.0) and p[:, 2].max() < c.get('belt', 1.0) + .22: lens |= m; continue
        if abs(a[1]) < .35: continue
        for d, (h, lo, hi) in ours.items():
            if (a[1] > 0) == (h[1] > 0) and lo[0] - .02 < p[:, 0].min() and p[:, 0].max() < hi[0] + .04 and a[2] > h[2] - .2: door[m] = d
    for d, h in c.get('hang', {}).items():
        for e, s in ((d, 1), (d + 1, -1)): k = (hang == e) & (w == 0); door[k] = e; p = q.P[k].reshape(-1, 3); ours[e] = (np.array(h['at'], float) * [1, s, 1], p.min(0), p.max(0))
    part[lens] = PART['lens']; out, thr = look_at(q, glass & ~lens, 24000); near = lambda s: np.isin(vid, np.unique(vid[s])).any(1)
    _, vid = np.unique(np.round(q.P.reshape(-1, 3) / 1e-4).astype(np.int64), axis=0, return_inverse=True); vid = vid.reshape(-1, 3); vis, dim = near(out > 0), near(thr > 0); inside = det & ~vis & dim & (w == 0); part[inside] = PART['inside']; keep = vis | dim | glass | (w > 0) & (near(near(out > 0) | (out > 0)) | (out > 0)); q.put(part=part, wheel=w); helm = helm_of(q); seat = None; big = c.get('scale', (1, 1, 1))[2]
    if helm is not None and not .165 < helm[3] * big < .215: q.P[helm[0]] = helm[1] + (q.P[helm[0]] - helm[1]) * .188 / big / helm[3]; helm = (*helm[:3], .188 / big)  # some were drawn too small or too large for a hand
    deep = np.zeros(n, bool)
    if helm is not None:
        seat = c.get('sit') or seats_of(q, helm[1][1], helm[1][0] - .12, helm[1][2] + .12); lo, hi = q.P.reshape(-1, 3).min(0), q.P.reshape(-1, 3).max(0); rng = np.random.default_rng(5); E = np.array([[x - .03, sd * helm[1][1], z + .68] for x, z in [s for s in seat if s] for sd in (1, -1)]); E = np.repeat(E, 14, 0) + rng.normal(0, .06, (len(E) * 14, 3)); deep |= near(Bvh(q.P, glass).seen(E, 30000, lo, hi) > 0)
        P2 = q.P.copy()  # with the doors open one sees sills, edges, linings
        for d, (h, _, _) in ours.items(): m = door == d; a = -1.1 * (1 if h[1] > 0 else -1); r = P2[m][..., :2] - h[:2]; P2[m] = np.concatenate([np.stack([r[..., 0] * np.cos(a) - r[..., 1] * np.sin(a), r[..., 0] * np.sin(a) + r[..., 1] * np.cos(a)], -1) + h[:2], P2[m][..., 2:]], -1)
        if ours: E = eyes(lo, hi, 160)[:80]; E[:, 2] = np.clip(E[:, 2], 1.0, 2.2); deep |= near(Bvh(P2, glass).seen(E, 30000, lo, hi) > 0)
        deep |= np.isin(np.arange(n), helm[0]); deep &= ~keep; part[deep & det & ~vis] = PART['inside']; w[helm[0]] = 5
    lamp = np.where(lens & (C[:, 0] < 0), LAMP['tail'], 0); deep = deep & ~np.isin(w, (1, 2)); q.put(part=part, door=door, wheel=w, lamp=lamp, vis=vis, off=False, deep=deep); q = q.cut(keep | deep); print(f'  {n} triangles, {len(q)} seen, {inside.sum()} inside, {int(deep.sum())} more for the driver, wheel R {R:.3f}, doors {[int((door == d).sum()) for d in ours]}, lens {int(lens.sum())}')
    def add(s, **k): nonlocal q; s.put(M='own', tex=0, door=0, wheel=0, lamp=0, vis=True, off=False, deep=False, **k); q = q + s
    if lit is not None: k = lit.k['lamp'].astype(int) if 'lamp' in lit.k else lamp_kind(lit); lit.k['P'] = lit.P + lit.N * c.get('lift', .012); lit.put(part=np.where(lit.M == c.get('beacon'), PART['beacon'], PART['lamp']), tex=0, door=0, wheel=0, vis=True, off=False, deep=False); lit.k['lamp'] = np.where(lit.M == c.get('beacon'), tones(lit), k); keep = np.ones(len(lit), bool); [keep.__iand__(~((lit.P > np.array(b[:3])).all((1, 2)) & (lit.P < np.array(b[3:6])).all((1, 2)))) for b in c.get('unlit', [])]; q = q + lit.cut(keep)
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
    body = np.isin(q.part.astype(int), [0, 1]) & (q.wheel == 0); y = np.abs(q.P[..., 1]);  so = q.shells(3e-4); hi_, lo_ = np.full(so.max() + 1, -9.), np.full(so.max() + 1, 9.); np.maximum.at(hi_, so, y.max(1)); np.minimum.at(lo_, so, y.min(1)); z = q.C[:, 2]; belt = float(shape((0, .85, c.get('belt', 1.0)))[2]); wb = max(np.abs(q.P[(q.part.astype(int) == 0) & (z < belt - .25)][..., 1]).max(), c.get('widest', 0)); q.k['off'] = body & (z > belt - .22) & (((hi_ > wb + .05) & (lo_ > wb - .13))[so] | (y.min(1) > wb + .003))
    # the middle of the body becomes the middle of the car, its tyres stand on the road
    b = q.P[np.isin(q.part.astype(int), [0, 1, 11])].reshape(-1, 3); mid = (b[:, 0].min() + b[:, 0].max()) / 2; ty = q.P[q.wheel > 0].reshape(-1, 3)[:, 2].min() if (q.wheel > 0).any() else 0; by = np.array([-mid, 0, -ty - .004]); q.k['P'] = q.P + by
    if lit is not None: lit.k['P'] = lit.P + by
    ring = None; seat = [None, None]
    if (q.wheel == 5).any(): V = np.unique(np.round(q.P[q.wheel == 5].reshape(-1, 3), 5), axis=0); W = np.linalg.svd(V - V.mean(0), full_matrices=False)[2][2]; W = W * (1 if W[0] > 0 else -1); u = np.cross([0, 1., 0], W); s = [(V @ u).min() + (V @ u).max(), V[:, 1].min() + V[:, 1].max()]; mw = V @ W; ring = (np.array([0, s[1] / 2, 0]) + u / (u @ u) * s[0] / 2 + W * np.median(mw), W, float((V[:, 1].max() - V[:, 1].min()) / 2)); seat = seats_of(q, ring[0][1], ring[0][0] - .12, ring[0][2] + .12)
    print(f'  middle at {mid:.3f}, tyres at {ty:.3f}, mirrors {int(q.off.sum())}', '' if ring is None else f'steering wheel {ring[0].round(3)} tilt {np.arcsin(-ring[1][2]):.2f} radius {ring[2]:.3f}, hips {[tuple(round(v, 2) for v in s) if s else None for s in seat]}', flush=True); return q, dict(helm=ring, seat=seat, hubs={k: v + by for k, v in B.items()}, R=R, doors={d: tuple(np.asarray(a) + by for a in v) for d, v in ours.items()}, plates={f: (np.asarray(g[0]) + by, g[1]) if g is not None and not hasattr(g, 'k') else None for f, g in pl.items()}, lit=lit, by=by, scale=by_, belt=belt + by[2], roof=top + by if 'roof' in c else None)
def shaded(q, solid):
    """Shade in every corner. Outside: how open the place is within a metre, the road counts little. Inside: how much of the sky comes in through the panes."""
    n = len(q); P, N = q.P, q.N; g = q.part.astype(int); C = P.mean(1, keepdims=True); at = P * .86 + C * .14; ins = g == PART['inside']; see = np.isin(solid.part.astype(int), [PART['glass'], PART['lens'], PART['lamp'], PART['roof']]); b = Bvh(solid.P, see); A = np.ones((n, 3), np.float32)
    o = ~ins; A[o] = b.shade(at[o].reshape(-1, 3), N[o].reshape(-1, 3), 96, .9, .006, .45).reshape(-1, 3)
    if ins.any(): A[ins] = b.shade(at[ins].reshape(-1, 3), N[ins].reshape(-1, 3), 128, 30, .006, .22).reshape(-1, 3)
    k = np.c_[np.round(P.reshape(-1, 3) * 2e3), np.round(N.reshape(-1, 3) * 3)].astype(np.int32); _, v = np.unique(k, axis=0, return_inverse=True); w = np.repeat(q.area + 1e-9, 3); a = np.bincount(v, w * A.ravel()) / np.bincount(v, w); return a[v].reshape(n, 3)
LEVELS = [(30000, dict(paint=1, second=1, out=1.3, inside=3.2, tyre=1.5, rim=1.3, glass=1.2, lens=1.2, lamp=2, mirror=1, under=1.2, beacon=1.5)), (9500, dict(paint=1, second=1, out=1.5, inside=7, tyre=1.8, rim=1.6, glass=1.2, lens=1.6, lamp=2.2, mirror=1.2, under=1.4, beacon=2))]
HERO = [(11000, dict(paint=1, second=1, out=1.2, inside=1, tyre=1.7, rim=1.4, glass=1, lens=1.2, lamp=2, mirror=1, under=1.3, beacon=1.5)), (3400, dict(paint=1.2, second=1.2, out=1.8, inside=1.2, tyre=2.4, rim=2.2, glass=1.2, lens=1.8, lamp=2.4, mirror=1.2, under=1.8, beacon=2))]  # the inside in full, for the car somebody is in: on a computer, on a phone
_sat = {}  # who has already been fitted into a seat: the same people in all levels
def crew(c, q, I, counts):
    """Who sits in the car: a man or a woman at the wheel, somebody behind on the right. counts: triangles of a driver, of a passenger, how many different drivers. The program shows one driver, and only in cars that are on their way."""
    if not I.get('helm') or not I['seat'][0] or c.get('empty'): return None
    h, ax, R = I['helm']; f, b = I['seat']; men = c.get('people', ('Male_Adult_07', 'Female_Adult_09', 'Male_Adult_02')); see = np.isin(q.part.astype(int), [PART['glass'], PART['lens'], PART['lamp'], PART['roof']]); L = []; floor = f[1] - .42; hull = Bvh(q.P, np.isin(q.part.astype(int), [PART['lens'], PART['lamp'], PART['roof']]))
    for who, n, name, at, hold in ((0, counts[0], men[0], (f[0], h[1], f[1] + .07), (h, ax, R)), (1, counts[0] if counts[2] > 1 else 0, men[1], (f[0] + .01, h[1], f[1] + .06), (h, ax, R)), (2, counts[1] if b else 0, men[2], (b[0], -.37, b[1] + .07) if b else None, None)):
        if not n: continue
        if (c['name'], who) not in _sat: _sat[c['name'], who] = people.fit(name, at, hold, hull)
        s = people.few(_sat[c['name'], who], n, floor + (.10 if n > 500 else .20), n > 500); solid = Bvh(np.concatenate([q.P, s.P]), np.r_[see, np.zeros(len(s), bool)]); sh = solid.shade((s.P * .9 + s.P.mean(1, keepdims=True) * .1).reshape(-1, 3), s.N.reshape(-1, 3), 96, 30, .008, .22).reshape(-1, 3); k = lambda a: np.repeat(np.asarray(a, float)[:, None], 3, 1); s.k['kit'] = np.stack([k(np.full(len(s), PART['person'])), np.round(np.clip(sh, 0, 1) * 255), k(np.zeros(len(s))), k(s.zone + 8 * who)], 2) / 255; s.k['UV'][..., 0] = s.light / 2; L.append(Soup(s.P, s.N, s.UV, kit=s.kit))
    r = L[0]
    for s in L[1:]: r = r + s
    return r
def near_levels(c, q, tiles, levels, more=None):
    """The first two levels: all parts as they are, fewer triangles. Attributes: position, normal, uv (in the picture), kit = (part + 32 * door, shade, wheel, lamp)."""
    det = np.isin(q.part.astype(int), [PART[k] for k in ('out', 'inside', 'tyre', 'rim')]); w = q.UV[det]; own = (q.M[det] == 'card')[:, None, None]; w = np.where(own, w, w - np.floor(w.min(1, keepdims=True) + 1e-6)); w[..., 0] = (w[..., 0] + q.tex[det].astype(float)[:, None]) / (tiles + STRIP / 2048); U = q.UV.copy(); U[det] = w
    pa = np.isin(q.part.astype(int), [PART[k] for k in ('paint', 'second', 'glass', 'lens', 'lamp', 'mirror', 'under')]); U[pa] = 0; q = Soup(q.P, q.N, U, **{k: q.k[k] for k in ('part', 'door', 'wheel', 'lamp', 'sh')}); kit = np.stack([np.repeat((q.part + 32 * q.door)[:, None], 3, 1), np.round(q.sh * 255), np.repeat(q.wheel[:, None], 3, 1), np.repeat(q.lamp[:, None], 3, 1)], 2).astype(float); q.k['kit'] = kit / 255
    order = np.lexsort((q.wheel.astype(int), q.door.astype(int), q.part.astype(int))); q = q.cut(order); part = q.part.astype(int); first, idx = weld(q, ('kit',)); P, N, U, K = (q.k[k].reshape(len(q) * 3, -1)[first] for k in ('P', 'N', 'UV', 'kit')); names = {v: k for k, v in PART.items()}
    cuts = np.flatnonzero(np.r_[True, part[1:] != part[:-1], True]); groups = [(a * 3, (b - a) * 3) for a, b in zip(cuts[:-1], cuts[1:])]; gname = [names[part[a]] for a in cuts[:-1]]; att = np.c_[N, U * 2, K[:, :1] * 8]; lv = []
    for i, (total, w) in enumerate(levels):
        g = []
        for k, n in enumerate(gname):
            if n in w: g.append([k, w[n] * (c.get('bear', {}).get(n, 1)), (['Prune'] if n in ('out', 'inside', 'lens', 'lamp', 'paint', 'second', 'under') and i else ['Prune'] if n == 'out' else []) + (['Permissive'] if i or n == 'out' else []), 0])  # near by, too, crumbs of the dark parts smaller than the error may go, and edges where three faces meet may move: hundreds of small closed pieces (a honeycomb grille) can otherwise not become fewer, and the paint pays for them
            elif n in ('plate_front', 'plate_rear', 'roof'): g.append([k, .5, [], groups[k][1] // 3])
        lv.append(dict(total=total, groups=g, most=.6))
    R = thin(P, att, [.35, .35, .35, .5, .5, 1], groups, lv, idx); lods = []
    for i, ((e, L), l) in enumerate(zip(R, lv)):
        of = [gname[g[0]] for g in l['groups']]; gl = [k for k in range(len(L)) if of[k] in ('glass', 'lens', 'lamp')]; op = sorted([k for k in range(len(L)) if k not in gl], key=lambda k: of[k] == 'inside'); J = np.concatenate([L[k] for k in op + gl]); m = sum(len(L[k]) for k in op); out = sum(len(L[k]) for k in op if of[k] != 'inside'); used = [('solid', 0, m), ('glass', m, len(J) - m), ('shell', 0, out)]  # shell: without what is inside
        A = (P, N, U, K); w = more[i] if more else None
        if w is not None: n0 = len(P); f1, i1 = weld(w, ('kit',)); A = [np.concatenate([a, w.k[k].reshape(len(w) * 3, -1)[f1]]) for a, k in zip(A, ('P', 'N', 'UV', 'kit'))]; J = np.concatenate([J[:m], i1 + n0, J[m:]]); m += len(w); used = [('solid', 0, m), ('glass', m, len(J) - m), ('shell', 0, out)]
        lods.append(model.lod(A[0], J, normal=A[1], uv=A[2], parts=used, kit=(np.round(A[3] * 255), 'u8'))); print(f'  level {i}: {len(J)} triangles, error {e * 1000:.1f} mm,', ' '.join(f"{gname[l['groups'][k][0]]} {len(L[k])}" for k in range(len(L)) if len(L[k])), flush=True)
    return lods
def far_levels(c, q, I, charts, prof, tiles, size):
    """The skins of the far levels. Panes come first: without them the same triangles throw the shadow of a car one can look through."""
    p = q.part.astype(int); H = I['hubs']; W = (tiles + STRIP / 2048) * size; fit = lambda uv: uv / [W, size]; hubs = [(H[f'Wheel_{a}_{b}'], s, n) for a, n in (('Front', 1), ('Rear', 2)) for b, s in (('Left', 1), ('Right', -1))]; wc = next(k for k in charts if k.kind == 'wheel'); R, top, pr = prof; budget = c.get('far', (2600, 460)); lods = []
    solid = np.isin(p, [PART[k] for k in ('paint', 'second', 'out', 'glass', 'lens', 'under', 'mirror')]) & (q.wheel == 0) & ~q.off & q.vis; body = q.P[(p == PART['paint']) & (q.wheel == 0)]; I['floor'] = floor = c.get('floor', float(np.quantile(body[..., 2], .004)) + .01); S = skin.shell(q.cut(solid), charts, [(h[0], h[2], R * 1.3) for h, sd, n in hubs if sd > 0], floor, budget)
    def soup(P, N, UV, part, wheel=0, lamp=0, sh=1.): n = len(P); return Soup(P, N, UV, kit=np.stack([np.repeat(np.broadcast_to(np.asarray(part, float), (n,))[:, None], 3, 1), np.broadcast_to(np.round(np.asarray(sh) * 255), (n, 3)), np.full((n, 3), wheel), np.repeat(np.broadcast_to(np.asarray(lamp, float), (n,))[:, None], 3, 1)], 2).astype(float) / 255)
    off = q.cut(q.off); few = lambda s, n: s.cut(np.zeros(len(s), bool)) if not len(s) else None
    for i, (X, N, f, pane) in enumerate(S):
        o = np.argsort(~pane, kind='stable'); X, N, f = X[o], N[o], f[o]; C = X.mean(1); dark = np.zeros(len(X), bool)  # the inside of a wheel arch is black, not the colour of the car
        for h, _, _ in hubs: d = C[:, [0, 2]] - [h[0], h[2]]; r = np.hypot(d[:, 0], d[:, 1]); dark |= (r < R * 1.36) & ((-(f[:, 0] * d[:, 0] + f[:, 2] * d[:, 1]) / np.maximum(r, 1e-6) > .4) | (np.abs(C[:, 1]) < abs(h[1]) - .04) & (np.abs(f[:, 1]) > .5))
        q2 = soup(X, N, fit(skin.charted(X, np.where(pane[o][:, None], skin.norm(N.mean(1)), skin.steady(X, f)), charts)), np.where(dark & ~pane[o], PART['under'], SKIN), sh=np.where(dark & ~pane[o], .35, 1.)[:, None])
        if len(off):  # the mirrors, simply thinner
            o = Soup(off.P, off.N, off.UV, sh=off.sh); first, idx = weld(o, ('sh',)); V, VN = off.P.reshape(-1, 3)[first], off.N.reshape(-1, 3)[first]; r = thin(V, VN, [.2] * 3, [(0, idx.size)], [dict(total=(72, 24)[i], groups=[[0, 1, ['Permissive'], 0]], most=.3)], idx.ravel())[0][1][0]; g = np.bincount(off.part.astype(int), off.area).argmax(); a = off.C; uvd = np.zeros((len(r), 3, 2)); q2 = q2 + soup(V[r], VN[r], uvd, PART['paint'] if g == PART['paint'] else PART['under'], sh=.8)
        for h, s, n in hubs:
            out = I['faces'][n]; P, N2, uv, tread = skin.disc(h, s, R, abs(h[1]) + out, max(.12, out + .10 + pr[0][1]), pr, wc, H['Wheel_Front_Left'], 18 if i == 0 else 10, i == 1); q2 = q2 + soup(P, N2, fit(uv), PART['rim'], n)
        for k in ('plate_front', 'plate_rear'): m = p == PART[k]; g = q.cut(m); g = g.cut(np.abs(g.G[:, 0]) > .6); g = g.cut(np.arange(len(g)) < 2); q2 = q2 + soup(g.P, g.N, g.UV, PART[k]) if len(g) else q2
        g = q.cut(p == PART['beacon'])
        for k in np.unique(sb := g.shells(2e-3)) if len(g) else []: s1 = g.cut(sb == k); a, b = s1.P.min((0, 1)), s1.P.max((0, 1)); b = np.maximum(b, a + .004); bx = box(a, b); q2 = q2 + soup(bx.P, bx.N, bx.UV, PART['beacon'], lamp=int(s1.lamp[0]))
        m = p == PART['roof']; g = q.cut(m); q2 = q2 + soup(g.P, g.N, g.UV, PART['roof'], lamp=np.where(g.lamp > 0, g.lamp, np.where(g.UV[:, 0, 0] < -.5, 3, np.where(g.UV[:, 0, 0] > 1.5, 4, 0)))) if len(g) else q2; first, idx = weld(q2, ('kit',)); n3 = len(q2) * 3; V = [q2.k[k].reshape(n3, -1)[first] for k in ('P', 'N', 'UV', 'kit')]; lods.append(model.lod(V[0], idx, normal=V[1], uv=np.clip(V[2], 0, 1), parts=[('pane', 0, int(pane.sum())), ('solid', int(pane.sum()), len(idx) - int(pane.sum()))], kit=(np.round(V[3] * 255), 'u8'))); print(f'  level {i + 2}: {len(idx)} triangles', flush=True)
    return lods
def info(name, c, q, I):
    """What the program has to know about a car: sizes, wheels, hinges, lamps, places of people."""
    r3 = lambda v: [round(float(x), 3) for x in v]; B = I['hubs']; m = ~q.off & (q.part.astype(int) != PART['roof']); b = q.P[np.isin(q.part.astype(int), [0, 1, 11]) & m].reshape(-1, 3); body = q.P[(q.part.astype(int) == 0) & m].reshape(-1, 3); lit = I['lit']; wide = np.abs(body[(body[:, 2] > .35) & (body[:, 2] < .85)][:, 1])  # the mirrors do not count
    o = {'name': name, 'size': r3([b[:, 0].max() - b[:, 0].min(), 2 * np.quantile(wide, .995), body[:, 2].max()]), 'hub': r3([B['Wheel_Front_Left'][0], B['Wheel_Rear_Left'][0], abs(B['Wheel_Front_Left'][1]), abs(B['Wheel_Rear_Left'][1]), B['Wheel_Front_Left'][2]]), 'r': round(float(I['R']), 3)}
    o['doors'] = {int(d): [r3(h), r3(lo), r3(hi)] for d, (h, lo, hi) in I['doors'].items()}; o['plates'] = [[r3(I['plates'][f][0]), round(I['plates'][f][1], 3)] if f in I['plates'] and I['plates'][f] is not None and not hasattr(I['plates'][f], 'k') else None for f in (True, False)]
    if 'roof' in c: o['roof'] = r3(I['roof'])
    if I.get('helm'):  # the driver: middle, radius and tilt of the wheel in his hands, his hips, those of the people behind, how high the roof is above his eyes
        h, ax, R = I['helm']; f, b_ = I['seat']; o['helm'] = r3([*h, R, np.arcsin(-ax[2])]); s_ = f or (h[0] - .42, h[2] - .37); o['seat'] = r3([s_[0], h[1], s_[1] + .03])
        if b_: o['rear'] = r3([b_[0], .38, b_[1] + .03])
        top = Bvh(q.P[~q.off]).hit([[s_[0] - .04, h[1], s_[1] + .35]], [[0, 0, 1.]], 3)[0][0]; o['room'] = round(float(s_[1] + .35 + min(top, 2)), 3); o['top'] = round(float(o['room'] - .12 - np.median(Bvh(q.P[~q.off]).hit([[h[0] + .19, y, o['room'] - .12] for y in (-.22, -.34, -.46, .22, .55)], [[0, 0, -1.]] * 5, 2)[0])), 3)
    if lit is not None:
        if 'lamptop' in c: lit = lit.cut(lit.C[:, 2] < c['lamptop'])  # what shines higher up are its warning lights
        L = {}; k = lit.k['lamp'].astype(int); s = lit.C
        for n, v in LAMP.items():
            m = (k == v) & (s[:, 1] > .05); m = m if m.any() else (k == v) & (s[:, 1] < -.05)
            if m.any(): a = lit.area[m][:, None]; p = (s[m] * a).sum(0) / a.sum(); L[n] = r3([p[0], abs(p[1]), p[2]])
        o['lamps'] = L; B4 = {}; p = lit.P.reshape(len(lit), -1, 3); front = s[:, 0] > 0
        for n, m in (('head', front & (k == 0)), ('tail', ~front & np.isin(k, [1, 2])), ('turnF', front & np.isin(k, [3, 4])), ('turnR', ~front & np.isin(k, [3, 4]))):
            if m.any(): a = p[m].reshape(-1, 3); B4[n] = r3([np.abs(a[:, 1]).min(), np.abs(a[:, 1]).max(), a[:, 2].min(), a[:, 2].max()])
        o['boxes'] = B4
    d = o['doors']; o['sill'] = round(float(I['floor']), 3); o['belt'] = round(float(I['belt']), 3)
    if d: f = d[1]; r = d.get(3) or f; z = I['belt'] - .12; o['sign'] = [r3([f[1][0] + .12, f[2][0] - .16, z - .19, z]), r3([r[1][0] - .36, r[1][0] - .10, z - .10, z + .02]), r3([f[1][0] + .05, f[2][0] - .10, z - .22, z + .02])]; o['dash'] = r3([f[0][0] - .5, f[0][0] + .05, z - .15, z + .22])
    g = q.cut(q.part.astype(int) == PART['beacon'])
    if len(g):  # where the lamps are that blink: place, colour, turn, size
        s = g.shells(2e-3); L = {}
        for k in np.unique(s): a = g.cut(s == k); L.setdefault((int(a.lamp[0]), a.C[:, 0].mean() > 0, abs(a.C[:, 0].mean()) > 1.5), []).append((a.P.reshape(-1, 3).mean(0), a.area.sum()))
        o['beacon'] = [[*r3(np.average([p for p, _ in v], 0, [w for _, w in v]) + [.03 * (1 if f else -1) if far else 0, 0, .02]), t % 4, t // 4, round(float(np.clip(1.1 * sum(w for _, w in v) ** .3 * 1.4, .45, 1.2)), 2)] for (t, f, far), v in L.items()]
    s = q.cut(np.isin(q.part.astype(int), [0, 1, 11]) & ~q.off); T, i, _ = Bvh(s.P).hit(np.array([[x, 0, 3.] for x in np.arange(-.6, .25, .1)]), np.tile([0, 0, -1.], (9, 1)), 3); top = float(np.median(3 - T))
    if (i >= 0).all() and top > o['size'][2] + .08: o['size'][2] = round(top, 3)  # a roof in black belongs to its height, too
    o['size'][1] = c.get('wide', o['size'][1]); o.update(c.get('info', {})); return o
def dial_of(q, I, J):
    """Where the instruments are: what the driver sees through the upper half of his steering wheel -> [x, y, z, how far their glass leans back]; the program puts dials there whose needles move."""
    h, ax, R = I['helm']; s = J['seat']; e = np.array([s[0] - .03, s[1], min(s[2] + .73, J['room'] - .10)]); u = np.array([-ax[2], 0, ax[0]]); b = Bvh(q.P, np.isin(q.part.astype(int), [PART[k] for k in ('glass', 'lens', 'lamp')]) | (q.wheel == 5))
    g = np.array([h + u * v * R + [0, w, 0] for v in np.linspace(.12, .88, 26) for w in np.linspace(-.105, .105, 15)]); d = norm(g - e); T, i, _ = b.hit(np.repeat(e[None], len(d), 0), d, 3); ok = (i >= 0) & (e[0] + d[:, 0] * T > h[0] + .02) & (e[0] + d[:, 0] * T < h[0] + .60); X = (e + d * T[:, None])[ok]; d = d[ok]; n = q.G[i[ok]]; n *= np.where((n * d).sum(1) > 0, -1, 1)[:, None]; face = -(n * d).sum(1); best = None
    for s in range(0, len(X), 3):  # the largest flat piece that looks at him
        if face[s] < .55 or abs(n[s, 1]) > .3: continue
        k = (np.abs((X - X[s]) @ n[s]) < .012) & (n @ n[s] > .97)
        if best is None or k.sum() > best[0].sum(): best = (k, n[s])
    if best is None or best[0].sum() < 25: print('  no instruments found', len(X), 0 if best is None else int(best[0].sum())); return None
    k = best[0]; a = norm(n[k].mean(0)); lean = float(np.arctan2(a[2], -a[0])); c = X[k].mean(0); c[1] = h[1]; c = c + a * .012
    print(f'  instruments at {c.round(3)}, lean {lean:.2f}, {int(k.sum())} of {len(X)} rays, seen {np.ptp(X[k][:, 1]) * 100:.0f} cm wide'); return [round(float(v), 3) for v in (*c, lean)]
def bake(name):
    import pickle; c = {**CAR[name], 'name': name}; t = time.time(); print(name, flush=True); os.makedirs(DEST, exist_ok=True); keep = f'{TMP}/{name}.gather'; size, tiles = 2048, len(c['atlas'])
    if os.environ.get('AGAIN') and os.path.exists(keep): q, I = pickle.load(open(keep, 'rb'))
    else: q, I = gather(name, c); q.k['sh'] = shaded(q, q); pickle.dump((q, I), open(keep, 'wb'))
    if I.get('helm'): h = I['helm'][0]; I['seat'] = c.get('sit') or seats_of(q.cut(q.wheel != 5), h[1], h[0] - .12, h[2] + .12)
    if 'dress' in c: q = c['dress'](q, I, c)
    if 'roof' in c: q = q + roof_ad(q, I)
    q.k['lamp'] = housings(q, 'chrome' in c)
    qa = q; q = q.cut(~q.deep.astype(bool)); q.k['wheel'] = np.where(q.wheel == 5, 0, q.wheel)  # qa: with what only the driver sees
    src = pictures(c); p = q.part.astype(int); H = I['hubs']; R = I['R']; I['faces'] = {}
    for n, k in ((1, 'Front'), (2, 'Rear')): h = H[f'Wheel_{k}_Left']; m = (q.wheel == n) & (q.C[:, 1] > 0); I['faces'][n] = float(np.quantile(q.P[m][..., 1], .995) - h[1]) if m.any() else .1
    # what is photographed for the far levels, and the grilles: all of it has to fit into the strip
    b = q.P[~q.off & (q.wheel == 0) & (p != PART['roof'])].reshape(-1, 3); lo, hi = b.min(0) - .01, b.max(0) + .01; h = H['Wheel_Front_Left']; G = I.get('scale', 1); sel = [pieces(q, k, I['by'], G) for k in c.get('cards', [])]; sizes = [np.ptp(q.P[m].reshape(-1, 3), 0) for m in sel]
    for k in (1, .94, .88, .82, .76, .7, .64, .58, .52, .46, .4):
        dens = 178 * k; charts = [skin.Chart(n, lo, hi, dens) for n in ('side', 'top', 'front', 'back')] + [skin.Chart('wheel', (h[0] - R * 1.01, h[1] - .3, h[2] - R * 1.01), (h[0] + R * 1.01, h[1] + .3, h[2] + R * 1.01), 480 * k)]; mm = [k2.get('mm', 1.3) / k for k2 in c.get('cards', [])]; r = skin.place([(a.w, a.h) for a in charts] + [(int(s[1] * 1000 / m), int(s[2] * 1000 / m)) for s, m in zip(sizes, mm)], STRIP, size, 10)
        if r: break
    print(f'  strip: {dens:.0f} pixels a metre', flush=True); [a.put(*r[i], tiles * size) for i, a in enumerate(charts)]; q.k['tone'] = np.zeros(len(q)); [q.k['tone'].__setitem__(m, k['tone'][1]) for k, m in zip(c.get('cards', []), sel) if 'tone' in k]; skin.photograph(q, I['lit'], charts, src, size, PART, c.get('rear', 'red'), c.get('dark', (9, 9, 10))); prof = skin.wheel_view(q, charts[-1], src, size, h); far = far_levels(c, q, I, charts, prof, tiles, size); q0 = q
    for i, k in enumerate(c.get('cards', [])): q = card(q, k, pieces(q, k, I['by'], G), src, size, tiles, r[len(charts) + i], mm[i]); s = q.cut(q.M == 'card'); qa = qa.cut(~pieces(qa, k, I['by'], G)) + s.cut(np.arange(len(s)) >= len(s) - int(np.prod(k.get('grid', (9, 4)))) * 2)
    J = info(name, c, q0, I); dial = dial_of(qa, I, J) if I.get('helm') else None; J.update({'dial': dial} if dial else {}); L = near_levels(c, q, tiles, c.get('levels', LEVELS), [crew(c, qa, I, n) for n in ((880, 620, 2), (300, 220, 1))]); s = model.write(f'{DEST}/{name}.mdl', L + far, J); print('  model', s // 1024, 'KB', json.dumps(J)[:1200]); s = model.write(f'{DEST}/{name}.in.mdl', near_levels(c, qa.cut((qa.part.astype(int) == PART['inside']) | qa.deep.astype(bool)), tiles, HERO, [crew(c, qa, I, n) for n in ((1700, 1150, 2), (880, 620, 1))]), {'name': name}); print('  for the driver', s // 1024, 'KB'); _ = c.get('last', 1) and farther(name); creases(name); _ = 'bowls' in c and bowls(name, *c['bowls']); pack(name, src, c.get('size', 1024)); print(f'  {time.time() - t:.0f} s', flush=True)
def shelf(f, J):
    """The top of the dashboard between the seats, felt from above in the finished files -> [x of its edge, height just behind it]: there the meter of a cab stands, the computer of a police car, a parking ticket."""
    S = []
    for g, only in ((f, 'solid'), (f.replace('.mdl', '.in.mdl'), None)):
        if os.path.exists(g): L = model.read(g)[1][0]; r = {q[0]: q[1:] for q in L['parts']} if isinstance(L['parts'], list) else L['parts']; I = np.asarray(L['index']).reshape(-1, 3); a, n = r[only] if only else (0, len(I)); I = I[a:a + n]; k = L['kit'][I[:, 0], 0].astype(int) % 32; I = I[~np.isin(k, [PART['glass'], PART['lens'], PART['person']])]; S.append(np.asarray(L['position'], float)[I])
    h = J['helm']; x = np.linspace(h[0] + .04, h[0] + .62, 59); y = np.array([-.08, 0, .08]); b = Bvh(np.concatenate(S)); z0 = h[2] + .27; T, i, _ = b.hit(np.array([[u, v, z0] for u in x for v in y]), np.tile([0, 0, -1.], (len(x) * 3, 1)), 1.2); z = np.where(i >= 0, z0 - T, 0).reshape(-1, 3).max(1); e = int(np.argmax(z > z.max() - .08)); return [round(float(x[e]), 3), round(float(z[(x > x[e] + .01) & (x < x[e] + .12)].max()), 3)]
def reglaze(name):
    """Smooth windows for the far levels of a finished car."""
    I, L = model.read(f'{DEST}/{name}.mdl'); out = []; I['size'][1] = CAR[name].get('wide', I['size'][1])
    for k, l in enumerate(L):
        A = [np.asarray(l[a], float)[:, :n] for a, n in (('position', 3), ('normal', 3), ('uv', 2), ('kit', 4))]; J = np.asarray(l['index']).reshape(-1, 3)
        if k > 1: X = A[0][J]; f = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); f = f / np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]; n = dict((p[0], p[2]) for p in l['parts'])['pane']; pane = np.arange(len(J)) < n; N = skin.glazed(X, A[1][J], f, pane); U, K = A[2][J].copy(), A[3][J].copy(); own = K[:, 0, 0] == SKIN; sm = skin.steady(X, f); s, t = skin.which(f), skin.which(np.where(pane[:, None], skin.norm(N.mean(1)), sm)); one = np.concatenate([X, np.ones((*X.shape[:2], 1))], 2)
        if k > 1:
            for v in range(4):  # each view is a straight projection: found again from the triangles that have it
                m = own & (s == v)
                if m.sum() < 4: continue
                O, W = one[m], A[2][J][m]; g = np.ones(len(O), bool)
                for _ in range(8): q = np.linalg.lstsq(O[g].reshape(-1, 4), W[g].reshape(-1, 2), rcond=None)[0]; e = np.abs(O @ q - W).max((1, 2)); g = e <= max(1e-4, np.quantile(e, .85))  # a few on the edge between two views took the other one
                z = own & (t == v) & (s != v)
                if np.quantile(e, .8) < 1e-3: U[z] = one[z] @ q; z &= ~pane; N[z] = sm[z][:, None]
                print(f'  view {v}: {int(m.sum())} triangles, {int((e > 1e-3).sum())} of another view, {int(z.sum())} turned to it')
            C = X.mean(1); H, R = I['hub'], I['r']; dark = np.zeros(len(X), bool)
            for hx, hy in ((H[0], H[2]), (H[1], H[3])): d = C[:, [0, 2]] - [hx, H[4]]; r = np.hypot(d[:, 0], d[:, 1]); dark |= (r < R * 1.36) & ((-(f[:, 0] * d[:, 0] + f[:, 2] * d[:, 1]) / np.maximum(r, 1e-6) > .4) | (np.abs(C[:, 1]) < hy - .04) & (np.abs(f[:, 1]) > .5))
            z = dark & own & ~pane; K[z, :, 0] = PART['under']; K[z, :, 1] = 89; rows = np.concatenate([X, N, U, K], 2).reshape(len(J) * 3, -1); _, first, inv = np.unique(np.round(rows, 5), axis=0, return_index=True, return_inverse=True); A = [rows[first][:, a:b] for a, b in ((0, 3), (3, 6), (6, 8), (8, 12))]; J = inv.reshape(-1, 3)
        out.append(model.lod(A[0], J, normal=A[1], uv=A[2], parts=l['parts'], kit=(A[3], 'u8')))
    print(name, model.write(f'{DEST}/{name}.mdl', out, I) // 1024, 'KB')
def creases(name, lo=18., hi=55., dark=.70):
    """The walls of the gaps round doors, bonnet and lid get darker. They are a few millimetres wide: what counts from outside is that they are dark, not that their edges mirror the sky. They are found by the shade that falls fast across them (per metre); done once per file."""
    I, L = model.read(f'{DEST}/{name}.mdl'); out = []
    if I.get('creases'): return
    for i, l in enumerate(L):
        A = [np.asarray(l[a], float)[:, :n] for a, n in (('position', 3), ('normal', 3), ('uv', 2), ('kit', 4))]; J = np.asarray(l['index']).reshape(-1, 3)
        if i < 2:
            R = np.concatenate([a[J] for a in A], 2); X, s, part = R[..., :3], R[..., 9] / 255, R[:, 0, 8] % 32; e1, e2 = X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]; n = np.cross(e1, e2); a2 = np.maximum((n * n).sum(1), 1e-18); d1, d2 = s[:, 1] - s[:, 0], s[:, 2] - s[:, 0]
            g = np.linalg.norm(np.cross(e2, n) * d1[:, None] + np.cross(n, e1) * d2[:, None], axis=1) / a2; k = np.clip((g - lo) / (hi - lo), 0, 1); k = k * k * (3 - 2 * k) * np.isin(part, [PART['paint'], PART['second']]); R[..., 9] = np.round(R[..., 9] * (1 - dark * k)[:, None]); R = R.reshape(-1, 12)
            _, u, inv = np.unique(np.round(R, 5), axis=0, return_index=True, return_inverse=True); B = R[u]; A = [B[:, :3], B[:, 3:6], B[:, 6:8], B[:, 8:12]]; J = inv.reshape(-1, 3); print(f'  creases: level {i}, {int((k > .5).sum())} triangles')
        out.append(model.lod(A[0], J, normal=A[1], uv=A[2], parts=l['parts'], kit=(np.round(A[3]), 'u8')))
    I['creases'] = 1; print(name, model.write(f'{DEST}/{name}.mdl', out, I) // 1024, 'KB')
def bowls(name, box, dishes, edge=9., deep=.085):
    """Reflectors for headlamps that have none: behind the clear cover (box: y0, y1, z0, z1, left lamp) lies a mirror with one bowl for each bulb (y, z, radius). Set into the finished file, once."""
    I, L = model.read(f'{DEST}/{name}.mdl'); out = []; y0, y1, z0, z1 = box
    if I.get('bowls'): return
    for i, l in enumerate(L):
        A = [np.asarray(l[a], float)[:, :n] for a, n in (('position', 3), ('normal', 3), ('uv', 2), ('kit', 4))]; J = np.asarray(l['index']).reshape(-1, 3); parts = [list(p) for p in l['parts']]
        if i < 2:
            part = A[3][:, 0].astype(int) % 32; C = A[0][J].mean(1); on = (part[J[:, 0]] == PART['lens']) & (C[:, 0] > 1.2); cover = Bvh(A[0][J[on]]); ny, nz = ((31, 11), (13, 6))[i]; tone = np.flatnonzero((A[3][:, 3] == 9) & (part == 1)); uv = A[2][tone].mean(0) if len(tone) else np.array([.5, .5]); add = []
            for s in (1, -1):
                Y, Z = np.meshgrid(np.linspace(y0, y1, ny), np.linspace(z0, z1, nz), indexing='ij'); o = np.stack([np.full(Y.shape, 4.), s * Y, Z], -1).reshape(-1, 3); T, k, _ = cover.hit(o, np.tile([-1., 0, 0], (len(o), 1)), 6); hit = k >= 0; x = 4 - T; near = np.argmin(((o[:, None, 1:] - o[None, hit, 1:]) ** 2).sum(-1), 1); x = np.where(hit, x, x[hit][near]); d = np.full(len(o), .012) + .038 * ~hit
                for a, b, r in dishes: d = np.maximum(d, deep * (1 - ((o[:, 1] * s - a) ** 2 + (o[:, 2] - b) ** 2) / r ** 2))
                P = np.c_[x - d, o[:, 1:]].reshape(ny, nz, 3); du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=-1, keepdims=True); N *= np.sign(N[..., :1]); q = np.arange(ny * nz).reshape(ny, nz); H = hit.reshape(ny, nz); cell = np.where(Y[1:, 1:] < edge, H[:-1, :-1] | H[1:, :-1] | H[:-1, 1:] | H[1:, 1:], H[:-1, :-1] & H[1:, :-1] & H[:-1, 1:] & H[1:, 1:]);  # round the corner nothing may stick out
                a, b, c, e = q[:-1, :-1][cell], q[1:, :-1][cell], q[1:, 1:][cell], q[:-1, 1:][cell]; t = np.r_[np.c_[a, b, c], np.c_[a, c, e]]; t = t if s > 0 else t[:, ::-1]
                add.append((P.reshape(-1, 3), N.reshape(-1, 3), t, np.c_[np.ones(len(o)), 120 + 110 * np.clip(d / deep, 0, 1), np.zeros(len(o)), np.full(len(o), 9)]))
            n0 = len(A[0]); new = []
            for P, N, t, K in add: A = [np.r_[A[0], P], np.r_[A[1], N], np.r_[A[2], np.tile(uv, (len(P), 1))], np.r_[A[3], K]]; new.append(t + n0); n0 += len(P)
            new = np.concatenate(new); so = next(p for p in parts if p[0] == 'solid'); at = so[1] + so[2]; J = np.r_[J[:at], new, J[at:]]; so[2] += len(new); [p.__setitem__(1, p[1] + len(new)) for p in parts if p is not so and p[1] >= at]; print(f'  bowls: level {i}, {len(new)} triangles', parts)
        out.append(model.lod(A[0], J, normal=A[1], uv=A[2], parts=[tuple(p) for p in parts], kit=(np.round(A[3]), 'u8')))
    I['bowls'] = 1; print(name, model.write(f'{DEST}/{name}.mdl', out, I) // 1024, 'KB')
def farther(name, most=300, k=9):
    """The last level, for cars more than sixty metres away, out of the one before it: a skin of a few hundred triangles with the same picture, wheels with k corners."""
    I, L = model.read(f'{DEST}/{name}.mdl'); H, R = I['hub'], I['r']; arr = lambda l: [np.asarray(l[a], float)[:, :n] for a, n in (('position', 3), ('normal', 3), ('uv', 2), ('kit', 4))]
    A = arr(L[2]); J = np.asarray(L[2]['index']).reshape(-1, 3); X, N, U, K = (a[J] for a in A); pt_, wh, sh = K[:, 0, 0], K[:, 0, 2], K[:, 0, 1]; pane = np.arange(len(J)) < dict((p[0], p[2]) for p in L[2]['parts'])['pane']; s = (wh == 0) & ((pt_ == SKIN) | (pt_ == PART['under']) & (sh == 89)); own = s & (pt_ == SKIN)
    _, first, T = np.unique(np.round(X[s].reshape(-1, 3) * 1e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); V = X[s].reshape(-1, 3)[first]; T = T.reshape(-1, 3); n0 = N[s].reshape(-1, 3); g = np.bincount(T.ravel(), np.repeat(pane[s], 3).astype(float), len(V)) / np.bincount(T.ravel(), minlength=len(V)) > .5
    (e, (t,)), = thin(V, g.astype(float)[:, None], [.12], [(0, T.size)], [dict(total=most, groups=[[0, 1, ['Prune', 'Regularize'], 0]], most=.4)], T.ravel()); t = t.reshape(-1, 3); Q = V[t]; f = skin.norm(np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])); glass = g[t].mean(1) > .5; M = np.zeros_like(Q); C = Q.mean(1)
    at = np.argsort(T.ravel(), kind='stable'); go = np.searchsorted(T.ravel()[at], np.arange(len(V) + 1))
    for i in range(len(t)):
        for j in range(3): c = n0[at[go[t[i, j]]:go[t[i, j] + 1]]]; c = c[c @ f[i] > .35]; M[i, j] = c.sum(0) if len(c) else f[i]
    M = skin.norm(M); view = skin.which(np.where(glass[:, None], skin.norm(M.mean(1)), skin.steady(Q, f))); ff = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); ff = ff / np.maximum(np.linalg.norm(ff, axis=1), 1e-12)[:, None]; old = skin.which(np.where(pane[:, None], skin.norm(N.mean(1)), skin.steady(X, ff))); one = lambda x: np.concatenate([x, np.ones((*x.shape[:-1], 1))], -1); W = np.zeros((len(t), 3, 2))
    for v in range(4):
        m = own & (old == v); z = view == v
        if m.sum() < 4: continue
        O, B = one(X[m]), U[m]; ok = np.ones(len(O), bool)
        for _ in range(8): q = np.linalg.lstsq(O[ok].reshape(-1, 4), B[ok].reshape(-1, 2), rcond=None)[0]; r = np.abs(O @ q - B).max((1, 2)); ok = r <= max(1e-4, np.quantile(r, .8))
        W[z] = one(Q[z]) @ q
        if np.quantile(r, .7) > 2e-3: print(f'  view {v} of {name}: its place in the picture is not found ({np.quantile(r, .7):.4f})')
    dark = np.zeros(len(t), bool)
    for hx, hy in ((H[0], H[2]), (H[1], H[3])): d = C[:, [0, 2]] - [hx, H[4]]; r = np.hypot(d[:, 0], d[:, 1]); dark |= (r < R * 1.36) & ((-(f[:, 0] * d[:, 0] + f[:, 2] * d[:, 1]) / np.maximum(r, 1e-6) > .4) | (np.abs(C[:, 1]) < hy - .04) & (np.abs(f[:, 1]) > .5))
    dark &= ~glass; kit = np.zeros((len(t), 3, 4)); kit[..., 0] = np.where(dark, PART['under'], SKIN)[:, None]; kit[..., 1] = np.where(dark, 89, 255)[:, None]; o = np.argsort(~glass, kind='stable'); rows = [np.concatenate([Q, M, W, kit], 2)[o]]
    for w in (1, 2):  # the wheels: every second corner, the face straight from the middle to the rim
        for sd in (1, -1):
            m = (wh == w) & (X[..., 1].mean(1) * sd > 0); c = np.concatenate([X[m], N[m], U[m], K[m]], 2).reshape(-1, 12)
            if not len(c): continue
            hx = H[w - 1]; r = np.hypot(c[:, 0] - hx, c[:, 2] - H[4]); a = np.arctan2(c[:, 2] - H[4], c[:, 0] - hx); face = np.abs(c[:, 4]) > .5; mid = c[np.argmin(np.where(face, r, 9))]; rim = face & (r > r[face].max() - .004); tread = ~face; ys = np.abs(c[tread, 1]); y1, y0 = ys.max(), ys.min(); steps = np.arange(k + 1) / k * 2 * np.pi
            near = lambda q, th: c[q][np.argmin(np.abs(np.angle(np.exp(1j * (a[q] - th)))))]; E = [[near(q, th) for th in steps] for q in (rim, tread & (np.abs(c[:, 1]) > y1 - .003), tread & (np.abs(c[:, 1]) < y0 + .003))]; F_ = []
            for j in range(k): F_ += [(mid, E[0][j], E[0][j + 1]), (E[0][j], E[1][j], E[1][j + 1]), (E[0][j], E[1][j + 1], E[0][j + 1]), (E[1][j], E[2][j], E[2][j + 1]), (E[1][j], E[2][j + 1], E[1][j + 1])]
            F_ = np.array(F_); q = np.cross(F_[:, 1, :3] - F_[:, 0, :3], F_[:, 2, :3] - F_[:, 0, :3]); turn = (q * F_[..., 3:6].mean(1)).sum(1) < 0; F_[turn] = F_[turn][:, [0, 2, 1]]; rows.append(F_)
    b = arr(L[3]); j3 = np.asarray(L[3]['index']).reshape(-1, 3); k3 = b[3][j3]; rest = (k3[:, 0, 2] == 0) & (k3[:, 0, 0] != SKIN) & ~((k3[:, 0, 0] == PART['under']) & (k3[:, 0, 1] == 89)); rows.append(np.concatenate([a[j3[rest]] for a in b], 2)); rows = np.concatenate(rows); _, u, inv = np.unique(np.round(rows.reshape(-1, 12), 5), axis=0, return_index=True, return_inverse=True); G = rows.reshape(-1, 12)[u]; n = int(glass.sum())
    out = [model.lod(*(lambda a: (a[0], np.asarray(l['index']).reshape(-1, 3)))(arr(l)), normal=arr(l)[1], uv=arr(l)[2], parts=l['parts'], kit=(arr(l)[3], 'u8')) for l in L[:3]] + [model.lod(G[:, :3], inv.reshape(-1, 3), normal=G[:, 3:6], uv=np.clip(G[:, 6:8], 0, 1), parts=[('pane', 0, n), ('solid', n, len(rows) - n)], kit=(np.round(G[:, 8:12]), 'u8'))]
    print(f'{name}: last level {len(j3)} -> {len(rows)} triangles, {e["e"] * 1000 if isinstance(e, dict) else e * 1000:.0f} mm,', model.write(f'{DEST}/{name}.mdl', out, I) // 1024, 'KB')
ROWS = os.path.join(HERE, 'rows')
def row(n):
    """What a finished car says about itself."""
    f = f'{DEST}/{n}.mdl'; i = model.read(f)[0]; i.pop('name', None); i.pop('creases', None); i.pop('bowls', None); i['size'][1] = CAR[n].get('wide', i['size'][1]); i['lamps'] = {k: v for k, v in i.get('lamps', {}).items() if k in ('low', 'tail', 'brake')}
    if i.get('helm'): i['shelf'] = shelf(f, i)
    return i
def table():
    """What all finished cars say about themselves, for the program: it has to know sizes and places before a model is loaded."""
    T = {n: row(n) for n in [*CAR] if n not in NAMES and os.path.exists(f'{DEST}/{n}.mdl')}
    for n in NAMES:  # each car of makes/ has written its own row
        if os.path.exists(f'{ROWS}/{n}.json'): T[n] = json.load(open(f'{ROWS}/{n}.json'))
    open(os.path.join(HERE, '../../src/walk/cars/table.js'), 'w').write('// Written by scripts/cars/bake.py: sizes and places of every model in metres, x ahead of the middle of the car, y to its left, z above the road. Not to be changed by hand.\nexport default {\n' + ''.join(f'  {n}: {json.dumps(i, separators=(", ", ": "))},\n' for n, i in T.items()) + '};\n')
if __name__ == '__main__':
    for n in ([*CAR, *NAMES] if sys.argv[1:] == ['all'] else sys.argv[1:]):
        if n.startswith('glass:'): reglaze(n[6:])
        elif n.startswith('far:'): farther(n[4:])
        elif n.startswith('dark:'): creases(n[5:])
        elif n.startswith('bowls:'): bowls(n[6:], *CAR[n[6:]]['bowls'])
        elif n.startswith('enc:'): encode(n[4:])
        elif n != 'table':
            bake(n)
            if n in NAMES: os.makedirs(ROWS, exist_ok=True); json.dump(row(n), open(f'{ROWS}/{n}.json', 'w'), separators=(', ', ': '))
    if sys.argv[-1] in ('all', 'table'): table()
    import resource; print(f'  {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024} MB at most')
