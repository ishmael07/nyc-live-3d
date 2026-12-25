"""What cloth looks like from near: weaves, knits, skins and the lines a tailor leaves (seams, stitches, pockets). Everything is painted on Canvas charts in metres: height in metres (goes into the normal picture), colour (sRGB 0 .. 1), roughness."""
import numpy as np, scipy.ndimage as nd
from scipy.spatial import cKDTree
from kit import smooth
def hexa(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
def lum(c): return (c * [.3, .59, .11]).sum(-1)
def noise(c, size, seed=0, stretch=1.0):
    """Soft noise around 0, about -1 .. 1; size of its grains in metres; stretch: longer along the thread."""
    s = max(.35, size * c.d * .42); r = np.random.default_rng([seed, c.w, c.h, int(size * 1e6)]).standard_normal((c.h, c.w), np.float32); a = nd.gaussian_filter(r, (s * stretch, s), mode='wrap'); return a / (a.std() + 1e-9) * .5
def cells(c, size, seed=0, jitter=.9, second=False):
    """Distance to the nearest of scattered points, in units of size (0 .. about 1); second: also the distance to the next one (their difference is 0 on the borders of cells)."""
    r = np.random.default_rng([seed, 7]); u, v = np.arange(c.u.min() - 2 * size, c.u.max() + 2 * size, size), np.arange(c.v.min() - 2 * size, c.v.max() + 2 * size, size); G = np.stack(np.meshgrid(u, v), -1).reshape(-1, 2); G = G + r.uniform(-.5, .5, G.shape) * size * jitter; d, i = cKDTree(G).query(np.stack([c.U.ravel(), c.V.ravel()], 1), k=2 if second else 1, workers=1); sh = (c.h, c.w)
    return (d[:, 0].reshape(sh) / size, d[:, 1].reshape(sh) / size, i[:, 0].reshape(sh)) if second else d.reshape(sh) / size
def mix(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t

# ------------------------------------------------------------------ cloths: fill a chart
def wool(c, dark, light=None, seed=0, nap=1.0, fleck=.35, rough=.92):
    """Milled wool (melton): felted fibres, a little uneven in colour, no visible threads."""
    dark = hexa(dark); light = hexa(light) if light else np.minimum(1, dark * 1.5 + .03); f = noise(c, .0016, seed, 1.6) * .55 + noise(c, .004, seed + 1) * .3 + noise(c, .0009, seed + 2, 2.5) * .5; big = noise(c, .06, seed + 3) * .5 + noise(c, .2, seed + 4) * .5
    c.color[:] = mix(dark, light, np.clip(.35 + f * fleck + big * .06, 0, 1)); c.height += (noise(c, .0022, seed + 5) * .5 + noise(c, .0011, seed + 6) * .5) * .00016 * nap; c.rough[:] = rough + f * .03
def herringbone(c, dark, light, width=.0105, line=.0031, seed=0, depth=1.0):
    dark, light = hexa(dark), hexa(light); k = np.floor(c.U / width); s = np.where(k % 2 == 0, 1, -1); w = c.U / width - k; ph = (c.V + s * c.U * 1.15) / line + (k % 2) * .5 + noise(c, .02, seed) * .12; a = .5 + .5 * np.cos(2 * np.pi * ph); a = a * smooth(0, .10, w) * smooth(1, .90, w); f = noise(c, .0014, seed + 1, 1.8); big = noise(c, .08, seed + 2)
    c.color[:] = mix(dark, light, np.clip(.12 + a * .62 + f * .28 + big * .05, 0, 1)); c.height += (a * .00012 + f * .00007) * depth; c.rough[:] = .92 + f * .03
def twill(c, dark, light, line=.0026, seed=0, depth=1.0, angle=1.0, wear=0):
    """Diagonal lines: gabardine, cavalry twill, denim (wear: white threads where it is rubbed)."""
    dark, light = hexa(dark), hexa(light); a = .5 + .5 * np.cos(2 * np.pi * (c.V + c.U * angle) / line + noise(c, .01, seed)); f = noise(c, .0013, seed + 1, 3); c.color[:] = mix(dark, light, np.clip(.2 + a * .4 + f * .22 + noise(c, .05, seed + 2) * .06 + wear, 0, 1)); c.height += (a * .00010 + f * .00005) * depth; c.rough[:] = .86
def plain(c, dark, light=None, seed=0, thread=.0018, depth=1.0, rough=.8, slub=.0, fleck=.3):
    """Plain weave with threads one can see: canvas, linen, tweed (slub: thick places in the yarn)."""
    dark = hexa(dark); light = hexa(light) if light else np.minimum(1, dark * 1.35 + .02); x = np.cos(2 * np.pi * c.U / thread) * np.cos(2 * np.pi * c.V / thread); warp, weft = noise(c, thread * .8, seed, 12), nd.gaussian_filter1d(noise(c, thread * .8, seed + 1), max(1, .012 * c.d), axis=1); weft = weft / (weft.std() + 1e-9) * .5; f = noise(c, .0012, seed + 2)
    c.color[:] = mix(dark, light, np.clip(.4 + fleck * (warp * .5 + weft * .5) + f * .15 + x * .12 + noise(c, .09, seed + 3) * .05, 0, 1)); c.height += (x * .00006 + (warp + weft) * .00005 * (1 + slub)) * depth; c.rough[:] = rough
def nylon(c, color, seed=0, crinkle=1.0, rough=.50):
    """Thin dense shell of down coats: no threads, but fine creases, a soft gleam."""
    col = hexa(color); r = lambda s, k: 1 - np.abs(noise(c, s, k)) * 2; cr = np.clip(r(.012, seed), 0, 1) ** 4 * .6 + np.clip(r(.005, seed + 1), 0, 1) ** 4 * .4; c.color[:] = np.clip(col * (1 + noise(c, .05, seed + 2)[..., None] * .05 + cr[..., None] * .05), 0, 1); c.height += (cr * .00022 + noise(c, .009, seed + 3) * .00012) * crinkle; c.rough[:] = rough + noise(c, .03, seed + 4) * .05 + cr * .04
def leather(c, color, seed=0, grain=.0024, worn=1.0, rough=.42):
    col = hexa(color); a, b, i = cells(c, grain, seed, second=True); e = np.clip((b - a) * 2.2, 0, 1); g = smooth(0, .55, e); big = noise(c, .03, seed + 1) * .5 + noise(c, .11, seed + 2) * .5; cr = np.clip(1 - np.abs(noise(c, .014, seed + 3) + .5 * noise(c, .005, seed + 4)) * 4, 0, 1) ** 3 * np.clip(noise(c, .05, seed + 5) * 1.6 - .1, 0, 1)      # fine creases, here and there
    c.color[:] = np.clip(col * (.82 + .2 * g + big * .12)[..., None] + (cr * .035 * worn)[..., None], 0, 1); c.height += g * .00016 - cr * .0002; c.rough[:] = np.clip(rough + (1 - g) * .2 + big * .08, .2, 1)
def knit(c, color, light=None, stitch=.0052, rib=2, seed=0, depth=1.0, fleck=.0):
    """Knitted V stitches in columns; rib: so many columns up, as many down (0: smooth)."""
    col = hexa(color); li = hexa(light) if light else np.minimum(1, col * 1.25 + .02); k = np.floor(c.U / stitch); x = c.U / stitch - k; row = c.V / (stitch * .78); y = row + np.abs(x - .5) * 1.1; fr = y - np.floor(y); v = np.sin(np.pi * np.clip(x, 0, 1)) ** .6 * (.45 + .55 * np.sin(np.pi * fr) ** .7); up = np.ones_like(v) if not rib else np.where(k % (2 * rib) < rib, 1.0, 0.0); up = nd.gaussian_filter(up.astype(np.float32), (0, max(.6, stitch * c.d * .35)))
    f = noise(c, .0012, seed); c.color[:] = np.clip(mix(col * .62, li, np.clip(v * .75 + f * .14 + noise(c, .004, seed + 1) * fleck, 0, 1)) * (.72 + .28 * up)[..., None], 0, 1); c.height += (v * .0009 + up * (.0016 if rib else 0) + f * .0001) * depth; c.rough[:] = .95
def cord(c, color, wale=.0034, seed=0):
    col = hexa(color); a = np.abs(np.sin(np.pi * c.U / wale)) ** .7; f = noise(c, .0014, seed, 2); c.color[:] = np.clip(col * (.55 + .5 * a + f * .12 + noise(c, .03, seed + 1) * .08)[..., None], 0, 1); c.height += a * .0007; c.rough[:] = .95
def pile(c, color, light=None, size=.006, seed=0, depth=1.0):
    """Short curls: teddy, sherpa, bouclé."""
    col = hexa(color); li = hexa(light) if light else np.minimum(1, col * 1.2 + .04); a = cells(c, size, seed, 1.0); b = cells(c, size * .55, seed + 1, 1.0); h = (1 - smooth(0, .75, a)) * .65 + (1 - smooth(0, .75, b)) * .35; f = noise(c, .0013, seed + 2); c.color[:] = mix(col * .72, li, np.clip(h * .9 + f * .2 + noise(c, .05, seed + 3) * .07, 0, 1)); c.height += (h * .0024 + f * .0002) * depth; c.rough[:] = .97
def fleece(c, color, seed=0): 
    col = hexa(color); a = noise(c, .0035, seed) + noise(c, .0016, seed + 1) * .6; c.color[:] = np.clip(col * (1 + a * .12 + noise(c, .04, seed + 2) * .05)[..., None], 0, 1); c.height += a * .0004; c.rough[:] = .96
def satin(c, color, seed=0): c.color[:] = np.clip(hexa(color) * (1 + noise(c, .02, seed, 4) * .06)[..., None], 0, 1); c.height += noise(c, .02, seed + 1, 5) * .0002; c.rough[:] = .38

# ------------------------------------------------------------------ lines and parts
def near(c, L, far=.03, closed=False):
    """Distance of every pixel to a line through the points L (far where it is farther), and the way along the line at the nearest place."""
    L = np.asarray(L, float); L = np.concatenate([L, L[:1]]) if closed else L; q = [L[:1]]
    for a, b in zip(L[:-1], L[1:]): n = max(1, int(np.linalg.norm(b - a) * c.d * 2.5)); q.append(a + (b - a) * np.linspace(0, 1, n + 1)[1:, None])
    q = np.concatenate(q); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; D = np.full(c.U.shape, far, np.float32); W = np.zeros(c.U.shape, np.float32); p = c.px(q); k = int(far * c.d) + 2; x0, y0 = [max(0, int(v) - k) for v in p.min(0)]; x1, y1 = [int(v) + k + 1 for v in p.max(0)]; x1, y1 = min(x1, c.w), min(y1, c.h)
    if x1 <= x0 or y1 <= y0: return D, W
    g = np.full((y1 - y0 + 2 * k, x1 - x0 + 2 * k), -1, np.int32); r = np.floor(p - [x0 - k, y0 - k]).astype(int); m = (r[:, 0] >= 0) & (r[:, 1] >= 0) & (r[:, 0] < g.shape[1]) & (r[:, 1] < g.shape[0]); g[r[m, 1], r[m, 0]] = np.nonzero(m)[0]
    if not m.any(): return D, W
    i = nd.distance_transform_edt(g < 0, return_distances=False, return_indices=True); t = g[tuple(i)][k:k + y1 - y0, k:k + x1 - x0]; u, v = c.U[y0:y1, x0:x1], c.V[y0:y1, x0:x1]; D[y0:y1, x0:x1] = np.minimum(np.hypot(u - q[t, 0], v - q[t, 1]), far); W[y0:y1, x0:x1] = s[t]; return D, W
def inside(c, L): 
    L = np.asarray(L, float); m = (c.U >= L[:, 0].min()) & (c.U <= L[:, 0].max()) & (c.V >= L[:, 1].min()) & (c.V <= L[:, 1].max()); r = np.zeros(c.U.shape, bool); u, v = c.U[m], c.V[m]; k = np.zeros(len(u), bool)
    for a, b in zip(L, np.roll(L, -1, 0)):
        if a[1] != b[1]: k ^= ((a[1] > v) != (b[1] > v)) & (u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0])
    r[m] = k; return r
def seam(c, L, deep=.0008, wide=.0016, swell=.0004, dark=.18):
    """Two pieces sewn together: a groove, the allowance pressed open beside it."""
    d, _ = near(c, L, .02); g = np.exp(-(d / wide) ** 2); c.height += -deep * g + swell * smooth(.012, .004, d); c.color *= (1 - dark * g)[..., None]; c.shade *= 1 - .35 * g
def stitch(c, L, color=None, long_=.0036, wide=.0011, deep=.0004, pull=.0003, gap=.32):
    """Topstitching: short threads that sink into the cloth and pull it together a little."""
    d, s = near(c, L, .012); f = s / long_ - np.floor(s / long_); on = smooth(0, .12, f) * smooth(1 - gap, 1 - gap - .12, f) * np.exp(-(d / wide) ** 2 * 1.4); c.height += -pull * np.exp(-(d / .003) ** 2) + on * deep * .8 - deep * .6 * np.exp(-(d / wide) ** 2) * (1 - on)
    if color is not None: c.color[:] = mix(c.color, hexa(color), np.clip(on * 1.1, 0, .9))
    else: c.color *= (1 - .15 * np.exp(-(d / wide) ** 2))[..., None]
def patch(c, L, thick=.0016, edge=.0018, dark=.25, soft=.004):
    """A layer of cloth lying on top: flap, patch pocket, tab. Its rim is rounded and throws a little shade."""
    d, _ = near(c, L, .012, True); i = inside(c, L); s = np.where(i, d, -d); c.height += thick * smooth(-edge * .3, edge, s); sh = np.where(i, 0, np.exp(-(d / soft) ** 2)); c.shade *= 1 - dark * 1.6 * sh; c.color *= (1 - dark * .35 * np.exp(-(np.minimum(np.abs(s), .012) / .0012) ** 2))[..., None]; return i
def slot(c, a, b, wide=.0022, deep=.0014): d, _ = near(c, [a, b], .012); g = np.exp(-(d / wide) ** 2); c.height -= deep * g; c.shade *= 1 - .75 * g; c.color *= (1 - .3 * g)[..., None]
def disc(c, o, r, color, rough=.4, thick=.0026, holes=4, rim=.16):
    """A button seen from above."""
    d = np.hypot(c.U - o[0], c.V - o[1]); i = smooth(r * 1.03, r * .97, d); h = thick * i * (1 - .35 * smooth(r * (1 - rim), r * (1 - rim * 2), d)); k = np.zeros_like(d)
    for j in range(holes): a = np.pi / 4 + j * 2 * np.pi / holes; k = np.maximum(k, smooth(r * .13, r * .08, np.hypot(c.U - o[0] - np.cos(a) * r * .22, c.V - o[1] - np.sin(a) * r * .22)))
    sh = np.exp(-np.clip(d - r, 0, 1) / (r * .16)) * (1 - i); c.shade *= 1 - .6 * sh; c.height += h - k * .002; c.color[:] = mix(c.color, np.clip(hexa(color) * (.9 + .2 * smooth(r, 0, d))[..., None], 0, 1) * (1 - .75 * k)[..., None], i); c.rough[:] = c.rough * (1 - i) + rough * i; return i
def wear(c, d, amount=.05, dirt=0, seed=0, wide=.02):
    """Rubbed edges (d: distance to the edge): a little lighter; dirt > 0: dust from the street."""
    e = np.exp(-(d / wide) ** 2) * (.6 + .5 * noise(c, .015, seed)); c.color[:] = np.clip(c.color * (1 + amount * e)[..., None] + (dirt * e)[..., None] * np.array([.10, .09, .075]), 0, 1)

# ------------------------------------------------------------------ shapes a tailor draws
def rect(o, w, h, turn=0, r=.008, up=None, n=5):
    """A rectangle with round corners around o (flat), as a closed line; turn in degrees; r: one radius or four (lower left, lower right, upper right, upper left)."""
    r = np.broadcast_to(r, 4); P = []; a = np.radians(turn); R = np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
    for k, (sx, sy) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))): m = np.array([sx * (w / 2 - r[k]), sy * (h / 2 - r[k])]); t = np.radians(np.linspace(180, 270, n) + 90 * k); P.append(m + r[k] * np.stack([np.cos(t), np.sin(t)], 1))
    return np.concatenate(P) @ R + np.asarray(o, float)
def inset(L, d):
    """A closed line drawn d further in (corners stay corners)."""
    L = np.asarray(L, float); a, b = L - np.roll(L, 1, 0), np.roll(L, -1, 0) - L; a, b = [v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12) for v in (a, b)]; n = np.stack([-(a + b)[:, 1], (a + b)[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; c = np.maximum(.5, np.sqrt(np.clip((1 + (a * b).sum(1)) / 2, 0, 1)))[:, None]; return L + n * d / c * (1 if ((L[:, 0] * np.roll(L[:, 1], -1)) - (np.roll(L[:, 0], -1) * L[:, 1])).sum() > 0 else -1)
def beside(c, L, d):
    """A line that runs beside the border line L of the piece, d inside."""
    L = np.asarray(L, float); t = np.gradient(L, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12; n = np.stack([-t[:, 1], t[:, 0]], 1); n = np.stack([nd.gaussian_filter1d(n[:, k], 2, mode='nearest') for k in range(2)], 1); return L + n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12) * d   # (borders run counter-clockwise: inside is on the left)
def flap(c, o, w, h, turn=0, r=.014, color=None, thick=.0022, edge=.006, gap=True, stitch_=True):
    """A pocket with a flap; o: middle of the upper edge."""
    a = np.radians(turn); m = np.asarray(o, float) + np.array([np.sin(a), -np.cos(a)]) * h / 2; L = rect(m, w, h, turn, [r, r, .002, .002]); i = patch(c, L, thick); e = np.array([np.cos(a), np.sin(a)]) * w / 2
    if stitch_: M = inset(L, edge); stitch(c, np.concatenate([M[-1:], M[:len(M) // 2 + 1]]), color)
    if gap: slot(c, np.asarray(o) - e, np.asarray(o) + e, .0016, .0012)
    return i
def welt(c, o, w, h, turn=0, color=None): """A slim lying pocket with a stitched edge."""; L = rect(o, w, h, turn, .002); i = patch(c, L, .0016); a = np.radians(turn); e, n = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)]); slot(c, np.asarray(o) - e * w / 2 + n * h / 2, np.asarray(o) + e * w / 2 + n * h / 2, .0014, .0012); return i
def buttonhole(c, o, w=.024, turn=0, color=None):
    a = np.radians(turn); e = np.array([np.cos(a), np.sin(a)]) * w / 2; d, s = near(c, [np.asarray(o) - e, np.asarray(o) + e], .008); g = np.exp(-(d / .0021) ** 2); c.height += .0007 * g * (d > .0007); c.height -= .0012 * np.exp(-(d / .0006) ** 2); c.color *= (1 - .45 * np.exp(-(d / .0008) ** 2) - .12 * g)[..., None]
def sew(c, shared, deep=.0008, rim=.0008, dark=.16, open_=.0025):
    """Grooves along the borders that are sewn to other pieces (shared: their names), rounded edges along the open ones."""
    for n, L in c.lines.items():
        if n in shared: seam(c, L, deep=deep, dark=dark)
        elif rim: d, _ = near(c, L, .012); c.height -= rim * np.exp(-(d / open_) ** 2)
def finish_shade(c, tint=.25, dust=0, hem=None, seed=5):
    """Folds and hollows (c.open: how much sky each place sees) into the shade picture (not in full: arms move, and the page has its own shade of the body), a little of it into the colour, too; dust: dirt from the street up to the height hem."""
    a = np.clip(c.open / max(.6, np.percentile(c.open[c.inside], 90)), 0, 1.05) if hasattr(c, 'open') else 1; c.shade *= .42 + .58 * a; c.color *= (1 - tint * (1 - np.clip(a, 0, 1)))[..., None] if hasattr(c, 'open') else 1
    if dust and hem: k = smooth(hem + .16, hem, c.X3[..., 2]) * np.clip(.5 + noise(c, .03, seed) + noise(c, .008, seed + 1) * .6, 0, 1.5); c.color[:] = c.color + (np.array([.30, .27, .23], np.float32) - c.color) * (dust * k)[..., None]
# ------------------------------------------------------------------ jackets
def quilt(c, pitch, first, to=9, seed=0, deep=.0035, pucker=.0014, along='v'):
    """Quilted lines: a sharp crease with a stitch in it, the cloth gathered in small wrinkles on both sides."""
    q = c.V if along == 'v' else c.U; d = np.abs((q - first) / pitch - np.round((q - first) / pitch)) * pitch; d = np.where((q < first - pitch * .4) | (q > to), pitch, d); w = nd.gaussian_filter(np.random.default_rng([seed, 11]).standard_normal((c.h, c.w), np.float32), (.007 * c.d, .0019 * c.d) if along == 'v' else (.0019 * c.d, .007 * c.d)); w = w / (w.std() + 1e-9) * .6
    c.height += -deep * np.exp(-(d / .0042) ** 2) + pucker * w * np.exp(-(d / .013) ** 2); g = np.exp(-(d / .0016) ** 2); s = .5 + .5 * np.sin((c.U if along == 'v' else c.V) * 2 * np.pi / .0034); c.shade *= 1 - .42 * np.exp(-(d / .0045) ** 2); c.color *= (1 - .22 * g * (1 - .6 * s))[..., None]; return d
def gather(c, d, wide, seed=0, amt=.0016, size=.0030):
    """An elastic edge (d: distance to it): a smooth band with upright wrinkles."""
    w = nd.gaussian_filter(np.random.default_rng([seed, 12]).standard_normal((c.h, c.w), np.float32), (.012 * c.d, size * c.d)); w = w / (w.std() + 1e-9) * .6; m = smooth(wide * 2.6, wide * .7, d); c.height += amt * w * m - .0012 * np.exp(-((d - wide) / .0015) ** 2); c.shade *= 1 - .25 * np.exp(-((d - wide) / .002) ** 2)
def zipper(c, L, color='#1a1b1e', teeth='#6d6f73', wide=.0075, metal=.0, tape=True, shine=.35):
    """Half of a zipper along the border L: the tape and, right at the edge, the teeth."""
    d, s = near(c, L, .02); t = smooth(wide + .001, wide - .001, d) if tape else 0 * d; c.color[:] = mix(c.color, hexa(color) * (.9 + .1 * np.sign(np.sin(s * 2 * np.pi / .0016)))[..., None], t); c.rough[:] = c.rough * (1 - t) + .8 * t; c.height += -.0009 * t; k = smooth(.0034, .0027, d); f = s / .0030 - np.floor(s / .0030); b = k * smooth(.12, .25, f) * smooth(.88, .75, f); c.color[:] = mix(c.color, hexa(teeth), k * (.45 + .55 * b)); c.height += .0013 * b * k; c.rough[:] = c.rough * (1 - k) + shine * k; c.metal[:] = c.metal * (1 - k) + metal * k; c.shade *= 1 - .3 * np.exp(-((d - wide) / .0013) ** 2) * (1 if tape else 0) - .25 * k * (1 - b)
def zip_pocket(c, a, b, color='#141517', teeth='#55575b', seed=0):
    """A closed zip pocket between two flat places, under a small lip."""
    d, s = near(c, [a, b], .02); c.height += .0012 * smooth(.012, .009, d) - .0016 * smooth(.0045, .0035, d); t = smooth(.0042, .0034, d); f = s / .003 - np.floor(s / .003); c.color[:] = mix(c.color, hexa(color), t); k = smooth(.0018, .0012, d) * (.5 + .5 * np.sin(2 * np.pi * f)); c.color[:] = mix(c.color, hexa(teeth), k); c.shade *= 1 - .35 * np.exp(-((d - .0045) / .0016) ** 2)
