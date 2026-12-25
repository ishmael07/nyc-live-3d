"""What things are painted with: materials (base layer of a patch) and marks laid over them. All work on points in space, so nothing shows where patches meet.
Colours are linear; heights in metres; `edge` is 1 where a corner sticks out, `ao` 1 where the sky is open."""
import math, os, random, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import ray
from shape import unit
FONTS = os.environ.get('FONTS', '.cache/posters/fonts'); OVER = os.environ.get('OVERPASS', 'node_modules/@fontsource/overpass/files')
FILES = {'road': 'overpass-latin-700-normal.woff2', 'roadb': 'overpass-latin-800-normal.woff2', 'roadl': 'overpass-latin-600-normal.woff2', 'anton': 'anton-400.ttf', 'bebas': 'bebas-neue-400.ttf', 'mont': 'montserrat-500.ttf', 'montb': 'montserrat-900.ttf', 'arch': 'archivo-black-400.ttf', 'osw': 'oswald-500.ttf', 'dm': 'dm-serif-display-400.ttf', 'pop': 'poppins-500.ttf', 'popb': 'poppins-800.ttf', 'pac': 'pacifico-400.ttf', 'mono': 'vt323-400.ttf', 'bung': 'bungee-400.ttf', 'abril': 'abril-fatface-400.ttf', 'syne': 'syne-800.ttf', 'grot': 'space-grotesk-700.ttf', 'right': 'righteous-400.ttf', 'corm': 'cormorant-garamond-500.ttf', 'play': 'playfair-display-900.ttf', 'out': 'outfit-800.ttf'}
_f = {}
def font(name, size):
    k = name, int(size)
    if k not in _f:
        f = FILES[name]; q = os.path.join(OVER if f.startswith('overpass') else FONTS, f)
        if not os.path.exists(q): q = os.path.join(OVER, FILES['road'])
        _f[k] = ImageFont.truetype(q, max(4, int(size)))
    return _f[k]
def lin(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(np.asarray(c, float), 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def C(h): return lin([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) if isinstance(h, str) else np.asarray(h, float)
def step(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def lum(c): return c @ np.array([.3, .59, .11])

class Ctx:
    """All texels of a patch, or some of them (pick)."""
    def __init__(s, P, N, s_, t_, ao, edge, no, px, w, h): s.P, s.N, s.s, s.t, s.ao, s.edge, s.no, s.px, s.w, s.h = P, N, s_, t_, ao, edge, no, px, w, h; n = len(P); s.col = np.full((n, 3), .4); s.rough = np.full(n, .6); s.metal = np.zeros(n); s.hgt = np.zeros(n); s.alpha = np.ones(n); s.wear = edge.copy(); s.z = P[:, 2]; s.up = N[:, 2]
    def fbm(s, size, oct=4, k=(1, 1, 1), seed=0, ridge=0): return ray.noise(s.P, size, oct, k, s.no % 977 * 31 + seed, ridge)
    def cells(s, size, k=(1, 1, 1), seed=0): return ray.cells(s.P, size, k, s.no % 977 + seed)
    def mix(s, m, col=None, rough=None, metal=None, hgt=0, wear=None, alpha=None):
        m = np.clip(m, 0, 1)
        if col is not None: s.col += (np.asarray(col) - s.col) * m[:, None]
        if rough is not None: s.rough += (rough - s.rough) * m
        if metal is not None: s.metal += (metal - s.metal) * m
        if wear is not None: s.wear += (wear - s.wear) * m
        if alpha is not None: s.alpha += (alpha - s.alpha) * m
        s.hgt += m * hgt
    def mul(s, m, k): s.col *= (1 + (np.asarray(k) - 1) * np.clip(m, 0, 1)[:, None])
    def pick(s, i): q = Ctx.__new__(Ctx); q.__dict__.update({k: (v[i] if isinstance(v, np.ndarray) and len(v) == len(s.P) else v) for k, v in s.__dict__.items()}); q.ix = i; q.of = s; return q
    def back(s):
        for k in ('col', 'rough', 'metal', 'hgt', 'alpha', 'wear'): getattr(s.of, k)[s.ix] = getattr(s, k)

# ---------------------------------------------------------------- wear that many share
RUST = [C('#3a2015'), C('#6b3a1e'), C('#9a5626')]
def rust(c, m, deep=0):
    """Rust where m is 1: dark crust with orange bloom, rough, a little raised at its rim."""
    a = c.fbm(.012, 5, seed=71); b = c.fbm(.05, 4, seed=72); k = np.clip(.5 + .8 * a + .5 * b, 0, 1)[:, None]; col = np.where(k < .5, RUST[0] + (RUST[1] - RUST[0]) * k * 2, RUST[1] + (RUST[2] - RUST[1]) * (k * 2 - 1)); c.mix(m, col, .88 + .08 * a, 0, deep)
def runs(c, m, col, size=.03, seed=5):
    """Streaks that water draws downwards, on upright faces only."""
    k = step(.12, .62, c.fbm(size, 4, (1, 1, .1), seed)) * step(.7, .3, np.abs(c.up)); c.mix(k * m, col)
def grime(c, k=1, foot=.32, col='#4a4338'):
    """Dust and splashes from the ground up, dirt in the corners, soot on what lies flat."""
    d = C(col); f = step(foot, 0, c.z + c.fbm(.09, 4, seed=31) * foot * .55) if foot else 0; spl = step(.30, .46, c.fbm(.012, 3, seed=33)) * step(foot * 1.4 + 1e-6, 0, c.z) if foot else 0; n = .5 + .5 * c.fbm(.035, 4, seed=32)
    c.mix((.55 * f + .28 * spl) * k * (.55 + .7 * n), d, .92); c.mix(step(.75, .25, c.ao) * .75 * k * (.6 + .6 * n), d * .45, .9); c.mix(step(.5, .95, c.up) * .22 * k * (.3 + n), d * .8, .85)
def chips(c, k, base, size=.011, halo=.35, deep=.00025, prime=None):
    """Paint gone from edges and here and there from the middle: base layer shows, its rim is a step."""
    e = np.minimum(c.edge, .9) * .62 + c.fbm(size, 4, seed=11) * .34 + c.fbm(size * 7, 3, seed=12) * .26 + (k - .5) * .7; m = step(.60, .66, e)
    if prime is not None: c.mix(step(.52, .57, e), C(prime), .75)
    c.mix(step(.40, .66, e) * halo, RUST[1] * .8 if base == 'rust' else None, .7)
    if base == 'rust': rust(c, m, -deep)
    else: col, r, me = base; c.mix(m, C(col), r, me, -deep)
    return m
# ---------------------------------------------------------------- materials
MAT = {}
def mat(f): MAT[f.__name__] = f; return f
@mat
def steel(c, color='#8d9092', **k): c.col[:] = C(color); c.rough[:] = .5; c.metal[:] = 1
@mat
def enamel(c, color, gloss=.36, wear=.35, base='rust', dirt=1, run=.5, foot=.32, fade=.35, waves=1, prime=None, old=None, thick=0, flake=0, **k):
    """Painted sheet metal or iron. old: colours of earlier coats that show in the chips; thick: many coats, soft and lumpy."""
    a = c.fbm(.22, 4, seed=1); b = c.fbm(.018, 4, seed=2); c.col[:] = C(color) * (1 + .10 * a + .05 * b)[:, None]; f = np.clip(.35 + .65 * c.up + .3 * a, 0, 1) * fade; g = lum(c.col)[:, None]; c.col[:] = c.col + ((g * .55 + c.col * .45) * 1.35 + .012 - c.col) * f[:, None]
    c.rough[:] = gloss + .13 * b + .10 * c.fbm(.07, 3, seed=3) + .18 * f; c.metal[:] = flake; c.hgt += waves * (4e-5 * c.fbm(.03, 3, seed=4) + 1.2e-4 * c.fbm(.16, 2, seed=6))
    if thick: h = c.fbm(.011, 4, seed=7); q = c.fbm(.045, 3, (1, 1, .4), 8); c.hgt += thick * (h * .00022 + q * .0005); c.rough += .06 * h
    if old:
        for i, o in enumerate(old): e = c.fbm(.035, 5, seed=60 + i) * .8 + np.minimum(c.edge, .9) * .5 + c.fbm(.4, 2, seed=66 + i) * .5; m = step(.66 + .10 * i, .69 + .10 * i, e + wear * .35); c.mix(m, C(o) * (1 + .1 * b)[:, None], .6, 0, -.00028)
    if wear: chips(c, wear, base if base == 'rust' else base, prime=prime)
    if run: runs(c, .5 * run, RUST[1] * .9, .035); runs(c, .35 * run, C('#2a2621'), .05, 9)
    if dirt: grime(c, dirt, foot)
@mat
def galv(c, bright=1, wear=.25, dirt=.6, foot=.25, dull=.5, **k):
    """Hot dipped zinc: crystals, white bloom, streaks, rust at cuts."""
    d1, d2, i = c.cells(.014); a = c.fbm(.12, 4, seed=1); col = .40 + .10 * (i - .5) * (1 - dull * .6) + .05 * a; c.col[:] = (col * bright)[:, None] * np.array([.97, 1, 1.02]); c.rough[:] = .40 + .12 * i + .12 * a + .10 * dull; c.metal[:] = 1
    w = step(.1, .6, c.fbm(.06, 5, (1, 1, .35), 2)) * dull; c.mix(w * .55, np.array([.44, .45, .45]) * bright, .78, .55); runs(c, .4, np.array([.22, .21, .2]), .03); e = c.edge + c.fbm(.02, 4, seed=5) * .5 + c.fbm(.2, 2, seed=6) * .5; rust(c, step(1.18 - wear, 1.42 - wear, e) * .85); grime(c, dirt, foot)
@mat
def inox(c, along='z', bright=1, rough=.24, dents=0, dirt=.5, foot=.2, smudge=1, **k):
    """Brushed stainless steel: fine lines along one way, finger marks, water marks."""
    q = {'x': (.03, 1, 1), 'y': (1, .03, 1), 'z': (1, 1, .03)}[along]; f = c.fbm(.0035, 3, q, 1); g = c.fbm(.02, 3, q, 2); a = c.fbm(.35, 3, seed=3); c.col[:] = ((.56 + .05 * f + .03 * g + .03 * a) * bright)[:, None] * np.array([1.0, .985, .955]); c.rough[:] = rough + .09 * f + .05 * g + .05 * a; c.metal[:] = 1; c.hgt += 1.2e-5 * f
    m = step(.05, .55, c.fbm(.055, 4, seed=4)) * smudge; c.rough += .16 * m; runs(c, .30, np.array([.36, .345, .32]), .04, 6); c.hgt += 5e-4 * dents * step(.2, .8, c.fbm(.16, 2, seed=8)) + 1.5e-4 * c.fbm(.3, 2, seed=9); grime(c, dirt, foot)
@mat
def alu(c, bright=1, rough=.42, dirt=.5, foot=.2, **k): inox(c, 'z', .88 * bright, rough, 0, dirt, foot, 1.2); c.col *= np.array([.98, 1, 1.03])
@mat
def plastic(c, color, rough=.42, dirt=.8, foot=.3, scuff=.5, fade=.3, grain=1, **k):
    a = c.fbm(.2, 4, seed=1); b = c.fbm(.01, 3, seed=2); c.col[:] = C(color) * (1 + .07 * a)[:, None]; g = lum(c.col)[:, None]; f = (np.clip(.4 + .6 * c.up + .4 * a, 0, 1) * fade)[:, None]; c.col[:] += ((g * .4 + c.col * .6) * 1.4 + .02 - c.col) * f; c.rough[:] = rough + .10 * b + .15 * f[:, 0]; c.hgt += 2.5e-5 * grain * c.fbm(.0045, 2, seed=3)
    s = step(.45, .8, c.edge + .6 * c.fbm(.02, 4, seed=5)) * scuff + scratch(c, 30, seed=6) * scuff * .8; c.mix(s * .6, np.clip(lum(C(color)) * 1.6 + .10 + C(color) * .7, 0, .8), .7); grime(c, dirt, foot)
@mat
def rubber(c, color='#1a1a1a', dirt=1, foot=.5, **k): a = c.fbm(.05, 4, seed=1); c.col[:] = C(color) * (1 + .2 * a)[:, None]; c.rough[:] = .72 + .1 * a; c.mix(np.full(len(a), .25 * dirt) * (1 + a), C('#4d473e'), .9); grime(c, .6 * dirt, foot)
@mat
def timber(c, along='z', color='#a07a4c', grey=.5, rough=.72, paint=None, peel=.4, dirt=1, foot=.3, board=0, **k):
    """Sawn wood: rings stretched along the grain, pores, knots, grey from the weather; or painted and flaking."""
    ax = 'xyz'.index(along); q = [1, 1, 1]; q[ax] = .055; P0 = c.P; warp = c.fbm(.5, 3, seed=1) * .02; c.P = c.P + np.stack([warp if i != ax else 0 * warp for i in range(3)], 1); r = c.fbm(.018, 5, q, 2); f = c.fbm(.0028, 3, [v * (1 if v == 1 else .5) for v in q], 3); c.P = P0; a = c.fbm(.4, 3, seed=4); base = C(color); dark = base * np.array([.48, .40, .32]); m = np.clip(.5 + .75 * r + .25 * f, 0, 1)[:, None]; c.col[:] = (dark + (base - dark) * m) * (1 + .12 * a)[:, None]
    g = np.clip(grey * (.8 + .7 * a) + .12 * f, 0, 1)[:, None]; w = lum(c.col)[:, None] * np.array([.98, .96, .92]) * 1.02 + .02; c.col[:] += (w - c.col) * g; c.rough[:] = rough + .12 * f; c.metal[:] = 0; c.hgt += 1.8e-4 * f * (.4 + grey) + 2.2e-4 * r * grey
    if board: x = np.abs((c.P[:, (ax + 1) % 3] / board + 100) % 1 - .5); j = step(.485, .497, x); c.mix(j, C('#17120d'), .95, None, -.002)
    if paint: e = c.fbm(.03, 5, [1, 1, 1], 21) + .5 * c.edge + .35 * f + c.fbm(.3, 2, seed=22) * .4; on = step(.42 - .5 * peel + .35, .37 - .5 * peel + .35, e); c.mix(on, C(paint) * (1 + .08 * a + .05 * f)[:, None], .55 + .1 * f, 0, .00022)
    grime(c, dirt, foot)
@mat
def carton(c, color='#b48a5c', flute='z', damp=.3, dirt=.5, foot=.12, print_=None, **k):
    """Corrugated board: flutes that shine through, crushed edges, damp foot."""
    ax = 'xyz'.index(flute); o = (ax + 1) % 3 if abs(c.N[:, (ax + 1) % 3]).mean() < .5 else (ax + 2) % 3; a = c.fbm(.15, 4, seed=1); fib = c.fbm(.004, 3, seed=2); c.col[:] = C(color) * (1 + .10 * a + .10 * fib)[:, None]; c.rough[:] = .86 + .05 * fib; c.hgt += 7e-5 * np.sin(c.P[:, o] / .0072 * 6.283) + 5e-4 * c.fbm(.09, 3, seed=3); c.col *= (1 + .025 * np.sin(c.P[:, o] / .0072 * 6.283))[:, None]
    c.mix(step(.4, .9, c.edge + .4 * fib) * .5, C(color) * 1.25, .95); w = step(.12 * damp * 3, 0, c.z + .05 * c.fbm(.05, 4, seed=5)) * step(0, .01, damp); c.mul(w, (.52, .48, .44)); m = step(.2, .7, c.fbm(.11, 4, seed=6)) * .35 * dirt; c.mul(m, (.72, .69, .64)); grime(c, dirt * .5, foot)
@mat
def film(c, color='#0c0c0d', rough=.24, thin=0, dirt=.6, foot=.12, **k):
    """Plastic film of rubbish bags: smooth, stretched pale where it is thin."""
    a = c.fbm(.12, 4, seed=1); f = c.fbm(.02, 4, (1, 1, .5), 2); c.col[:] = C(color) * (1 + .15 * a)[:, None]; c.rough[:] = rough + .10 * f + .07 * a; c.metal[:] = 0; c.hgt += 1.6e-4 * f + 5e-5 * c.fbm(.006, 2, (1, 1, .35), 4); c.mix(step(.3, .9, a + .5 * f) * thin, C(color) * 2.2 + .02, None); d = step(.15, .7, c.fbm(.06, 5, seed=5)) * dirt; c.mix(d * .16, C('#6a6052'), .7); grime(c, dirt * .6, foot, '#5a5144')
@mat
def stone(c, color='#8f8a80', rough=.85, dirt=1, foot=.3, pits=1, **k): a = c.fbm(.12, 5, seed=1); g = c.fbm(.004, 3, seed=2); d1, _, i = c.cells(.007, seed=3); c.col[:] = C(color) * (1 + .16 * a + .14 * g + .22 * (i - .5))[:, None]; c.rough[:] = rough + .06 * g; h = step(.42, .60, c.fbm(.010, 3, seed=4)) * pits; c.mix(h * .6, C(color) * .45, .95, None, -.0009); c.hgt += 1.5e-4 * g; runs(c, .4, C('#3b372f'), .05); chips(c, .06, (C(color) * 1.2, .9, 0), .03, 0, .002); grime(c, dirt, foot)
@mat
def brass(c, color='#b08d4a', dirt=.6, foot=0, **k): a = c.fbm(.06, 4, seed=1); f = c.fbm(.006, 3, seed=2); c.col[:] = C(color) * (1 + .1 * a)[:, None]; c.rough[:] = .30 + .1 * f + .1 * a; c.metal[:] = 1; m = np.clip(step(.7, .3, c.ao) + step(.1, .7, a) * .5, 0, 1); c.mix(m * .7, C('#4a3a20'), .6, .7); c.mix(step(.45, .8, c.fbm(.03, 5, (1, 1, .4), 6)) * .35, C('#4f7a68'), .8, 0); grime(c, dirt, foot)
@mat
def chrome(c, rough=.12, spots=.3, dirt=.5, foot=.3, **k): f = c.fbm(.01, 4, seed=1); c.col[:] = np.array([.62, .62, .63]); c.rough[:] = rough + .06 * f; c.metal[:] = 1; rust(c, step(.75 - .3 * spots, .85 - .3 * spots, f + c.edge * .2 + .3 * c.fbm(.08, 3, seed=3)) * .8); grime(c, dirt, foot)
@mat
def cloth(c, color='#33373c', color2=None, weave=.0016, rough=.92, stripe=0, along='s', dirt=.5, foot=0, **k):
    a = c.fbm(.10, 4, seed=1); f = c.fbm(.006, 3, seed=2); c.col[:] = C(color) * (1 + .12 * a + .10 * f)[:, None]
    if color2 and stripe: x = c.s if along == 's' else c.t; c.mix(step(.49, .51, np.abs((x / stripe) % 1 - .5) * 1 + .25), C(color2) * (1 + .1 * f)[:, None])
    c.rough[:] = rough; c.metal[:] = 0; c.hgt += 9e-5 * f; grime(c, dirt, foot)
@mat
def shade(c, color='#050505', rough=.9, **k): c.col[:] = C(color); c.rough[:] = rough; c.metal[:] = 0
@mat
def lamp(c, color='#fff3d8', rough=.35, **k): c.col[:] = C(color); c.rough[:] = rough; c.metal[:] = 0; grime(c, .3, 0)
@mat
def glass(c, color='#dfe8e6', alpha=.12, rough=.06, scratches=1, dirt=1, foot=.3, **k):
    """See-through: alpha is how much of it one sees. Scratches, wiped dust, drops that dried."""
    a = c.fbm(.3, 4, seed=1); c.col[:] = C(color) * .5; c.rough[:] = rough + .05 * np.abs(a); c.metal[:] = 0; c.alpha[:] = alpha; w = scratch(c, 140, seed=2) * scratches; c.mix(w, C('#d8dcd8') * .8, .6, None, 0, None, .55); d = step(-.1, .8, a + .5 * c.fbm(.03, 4, (1, 1, .25), 3)) * dirt; c.mix(d * .5, C('#b5afa2') * .7, .5, None, 0, None, alpha + .10); f = step(foot, 0, c.z - getattr(c, 'zfoot', 0) + .1 * a) * dirt if foot else 0; c.mix(f * .6 * np.ones(len(a)), C('#8d8473') * .7, .8, None, 0, None, .45)
@mat
def print_(c, img=None, rough=.45, gloss=0, fade=0, dirt=.3, foot=0, size=None, fit=True, **k):
    """A picture over the whole patch. img: a function (w px, h px) -> RGB or RGBA picture."""
    d = 1 / c.px * 2; w, h = size or (c.w, c.h); W, H = max(8, round(w * d)), max(8, round(h * d)); im = art(img, W, H); q = sample(im, c.s / w * W, c.t / h * H); c.col[:] = lin(q[:, :3]); g = lum(c.col)[:, None]; c.col[:] += ((g * .5 + c.col * .5) * 1.1 + .03 - c.col) * fade; c.rough[:] = rough + .05 * c.fbm(.05, 3, seed=2); c.metal[:] = 0
    if im.shape[2] > 3: c.alpha[:] = q[:, 3]
    grime(c, dirt, foot)
# ---------------------------------------------------------------- pictures
_a = {}
def art(img, W, H):
    k = (img if isinstance(img, str) else id(img), W, H)
    if k not in _a: a = img(W, H) if callable(img) else img; a = np.asarray(a.convert('RGBA') if isinstance(a, Image.Image) else a, np.float32); _a[k] = (a / 255 if a.max() > 1.01 else a, img)  # the function is kept too, or its id would be given to another one
    return _a[k][0]
def sample(a, x, y):
    h, w = a.shape[:2]; x, y = np.clip(x - .5, 0, w - 1.001), np.clip(y - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = (x - i)[:, None], (y - j)[:, None]; i1, j1 = np.minimum(i + 1, w - 1), np.minimum(j + 1, h - 1); return (a[j, i] * (1 - f) + a[j, i1] * f) * (1 - g) + (a[j1, i] * (1 - f) + a[j1, i1] * f) * g
def scratch(c, n, seed=0, len_=.25, wide=.0012):
    """Fine lines in all directions, on the patch."""
    r = np.random.default_rng(c.no + seed); o = np.zeros(len(c.P)); n = int(n * c.w * c.h + 1); w = max(wide, c.px * .8)
    for _ in range(min(n, 160)): x, y, a, l = r.uniform(0, c.w), r.uniform(0, c.h), r.normal(0, .9), len_ * r.uniform(.15, 1) ** 1.5; dx, dy = c.s - x, c.t - y; u = dx * math.cos(a) + dy * math.sin(a); q = np.abs(dy * math.cos(a) - dx * math.sin(a) + .1 * (u - l / 2) ** 2 * r.normal() / l); o = np.maximum(o, step(w, w * .3, q) * step(0, .02, u) * step(l, l * .7, u) * r.uniform(.3, 1))
    return o * min(1, wide / w * 1.6)
def words(lines, W, H, ink=(255, 255, 255), back=None, font_='road', pad=.06, gap=1.0, align='m', fit=True):
    """Lines of text filling a picture; a line may be (text, share of the height, font, ink)."""
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0) if back is None else tuple(back) + (255,)); d = ImageDraw.Draw(im); L = [(q, 1, font_, ink) if isinstance(q, str) else (tuple(q) + (1, font_, ink)[len(q) - 1:]) for q in lines]; tot = sum(q[1] for q in L); y = H * pad; box = H * (1 - 2 * pad)
    for t, k, f, col in L:
        hh = box * k / tot; size = hh * .98; F = font(f or font_, size); b = d.textbbox((0, 0), t or 'H', font=F); cap = d.textbbox((0, 0), 'H', font=F); w = b[2] - b[0]
        if w > W * (1 - 2 * pad) and fit: size *= W * (1 - 2 * pad) / w; F = font(f or font_, size); b = d.textbbox((0, 0), t or 'H', font=F); cap = d.textbbox((0, 0), 'H', font=F); w = b[2] - b[0]
        x = {'m': (W - w) / 2, 'l': W * pad, 'r': W * (1 - pad) - w}[align]; d.text((x - b[0], y + (hh - (cap[3] - cap[1])) / 2 - cap[1]), t, font=F, fill=tuple(col or ink)); y += hh
    return im
# ---------------------------------------------------------------- marks: x, y in metres from the middle of the mark
MARK = {}
def mark(f): MARK[f.__name__] = f; return f
@mark
def text(c, x, y, w, h, lines=('',), ink='#f2f0e8', font_='road', raise_=0, worn=.15, rough=.5, metal=None, align='m', pad=.02, **k):
    """Letters: paint or film on the surface, or cast on it (raise_ metres)."""
    d = 2 / c.px; W, H = max(8, round(w * d)), max(8, round(h * d)); a = art(words([lines] if isinstance(lines, str) else lines, W, H, font_=font_, align=align, pad=pad), W, H); q = sample(a, (x / w + .5) * W, (.5 - y / h) * H); m = q[:, 3]
    if worn: m = m * step(1.04 - worn * .8, .94 - worn * .8, .5 + .5 * c.fbm(.012, 4, seed=41) + c.edge * .25 + .3 * c.fbm(.08, 3, seed=42))
    if raise_ and ink is None: c.mix(q[:, 3], None, None, None, raise_); c.wear = np.maximum(c.wear, q[:, 3] * .6); return
    c.mix(m, C(ink) if isinstance(ink, str) else lin(q[:, :3]), rough, metal, raise_ or 4e-5)
@mark
def sign(c, x, y, w, h, img=None, rough=.4, worn=.2, thick=.0001, peel=.3, metal=0, seed=0, **k):
    """A sticker or plate with its own picture: corners come loose, scratched, grey from the street."""
    d = 2 / c.px; W, H = max(8, round(w * d)), max(8, round(h * d)); a = art(img, W, H); q = sample(a, (x / w + .5) * W, (.5 - y / h) * H); m = q[:, 3] if a.shape[2] > 3 else np.ones(len(x)); e = np.minimum(w / 2 - np.abs(x), h / 2 - np.abs(y)); n = c.fbm(.018, 4, seed=51 + seed) + .6 * c.fbm(.006, 2, seed=52 + seed)
    if peel: m = m * step(-.004, .002, e - .010 * peel * np.maximum(0, n * 2.4 - .2)); m = m * step(1.06 - .8 * worn, .98 - .8 * worn, .5 + .55 * c.fbm(.03, 5, seed=53 + seed) + .15 * c.edge)
    col = lin(q[:, :3]); g = lum(col)[:, None]; col = col + ((g * .5 + col * .5) - col) * .4 * worn; c.mix(m, col * (1 - .12 * worn * (n > .2))[:, None], rough + .08 * n, metal, thick); c.mix(m * scratch(c, 160, 54 + seed, .06) * worn, C('#bdb8ac'), .7)
@mark
def tagline(c, x, y, w, h, seed=0, ink='#0c0c0e', pen=.007, spray=0, **k):
    """A scribble nobody can read: loops and strokes of a marker or a can, with runs."""
    r = np.random.default_rng(seed + 77); W, H = 512, max(32, int(512 * h / w)); im = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(im); pw = max(2, pen / w * W * 2); n = r.integers(4, 7); X = .1
    for i in range(n):
        s = .8 / n; a0 = r.uniform(0, 6.28); k1 = r.integers(3, 6); p = [(X + s * (.5 + .55 * math.cos(a0 + j * 2.1) * r.uniform(.5, 1.1)), .5 + .38 * math.sin(a0 * .7 + j * 2.4) * r.uniform(.5, 1.1)) for j in range(k1)]; from shape import curve; q = curve(p, 26); q = [(a * W * 2, b * H * 2) for a, b in q]
        for a, b in zip(q, q[1:]): d.line([a, b], fill=255, width=int(pw * r.uniform(.8, 1.15))); d.ellipse([b[0] - pw / 2, b[1] - pw / 2, b[0] + pw / 2, b[1] + pw / 2], fill=255)
        X += s
    if r.random() < .6: a = (.08 * W * 2, .86 * H * 2); d.line([a, (W * 1.84, H * 2 * r.uniform(.7, .9))], fill=255, width=int(pw * .8))
    im = im.filter(ImageFilter.GaussianBlur(3 + spray * 14)); a = np.asarray(im, np.float32)[..., None] / 255; m = np.clip(sample(a, (x / w + .5) * W * 2, (.5 - y / h) * H * 2)[:, 0] * 1.25, 0, 1)
    c.mix(m * step(.9, .55, .5 + .5 * c.fbm(.015, 4, seed=43 + seed)), C(ink), .42)
@mark
def dent(c, x, y, w, h, depth=.004, **k): q = (x / w * 2) ** 2 + (y / h * 2) ** 2; c.hgt -= depth * np.maximum(0, 1 - q) ** 2; c.mix(step(.5, .8, np.maximum(0, 1 - q)) * step(.1, .5, c.fbm(.01, 3, seed=44)) * .3, RUST[1], .8)
@mark
def groove(c, x, y, w, h, wide=.003, depth=.0025, r=.004, col='#0b0a09', **k):
    """The gap round a door: a line along the rim of the mark."""
    e = np.hypot(np.maximum(np.abs(x) - (w / 2 - r), 0), np.maximum(np.abs(y) - (h / 2 - r), 0)) + np.minimum(np.maximum(np.abs(x) - (w / 2 - r), np.abs(y) - (h / 2 - r)), 0) - r; ww = max(wide, c.px * 1.2); m = step(ww / 2 + c.px * .5, ww / 2 - c.px * .4, np.abs(e + ww)); c.mix(m, C(col), .9, 0, -depth); c.ao *= 1 - .5 * step(ww * 2.4, ww * .5, np.abs(e + ww)); c.wear = np.maximum(c.wear, step(ww * 2.6, ww, np.abs(e + ww)) * .55)
@mark
def panel(c, x, y, w, h, raise_=.003, r=.006, soft=.004, **k): e = np.hypot(np.maximum(np.abs(x) - (w / 2 - r - soft), 0), np.maximum(np.abs(y) - (h / 2 - r - soft), 0)) - r; c.hgt += raise_ * step(soft, 0, e); c.wear = np.maximum(c.wear, step(soft, soft * .4, np.abs(e - soft * .4)) * .6)
@mark
def fill(c, x, y, w, h, col='#101010', rough=.6, metal=0, hgt=0, r=0, a=1, **k): e = np.hypot(np.maximum(np.abs(x) - (w / 2 - r), 0), np.maximum(np.abs(y) - (h / 2 - r), 0)) - r; m = step(c.px * .6, -c.px * .6, e) if r else np.ones(len(x)); c.mix(m * a, C(col), rough, metal, hgt)
@mark
def bead(c, x, y, w, h, high=.003, col=None, **k):
    """A weld or seam along the longer side."""
    a, b, l, q = (x, y, w, h) if w > h else (y, x, h, w); v = np.clip(1 - (b / (q / 2)) ** 2, 0, 1); rip = np.sin(a / .0045 * 6.283 + 2.2 * v) * .25; c.hgt += high * np.sqrt(v) * (1 + rip) * step(l / 2, l / 2 - .004, np.abs(a)); c.wear = np.maximum(c.wear, v * .5)
@mark
def rivets(c, x, y, w, h, nx=4, ny=1, r=.005, high=.0025, col=None, rusty=.3, **k):
    gx, gy = (w - 2 * r) / max(1, nx - 1), (h - 2 * r) / max(1, ny - 1); u = np.abs((x + w / 2 - r + gx / 2) % gx - gx / 2) if nx > 1 else np.abs(x); t = np.abs((y + h / 2 - r + gy / 2) % gy - gy / 2) if ny > 1 else np.abs(y); d = np.hypot(u, t); q = np.clip(1 - (d / r) ** 2, 0, 1)
    c.hgt += high * np.sqrt(q)
    if col: c.mix(step(0, .3, q), C(col), .45, 1)
    c.ao *= 1 - .45 * step(r * 1.7, r, d) * (d > r * .9); c.wear = np.maximum(c.wear, step(0, .4, q) * .7); runs_ = step(r * 1.6, 0, u) * step(-.06, 0, -t) * rusty; c.mix(runs_ * step(.0, .5, c.fbm(.01, 3, (1, 1, .2), 47)) * .5, RUST[1], .8)
@mark
def rusty(c, x, y, w, h, k=1, **q): e = np.maximum(np.abs(x) / w, np.abs(y) / h) * 2; m = step(1, .3, e + .5 * c.fbm(.03, 5, seed=45)) * k; rust(c, m * step(.0, .35, .5 + .5 * c.fbm(.012, 4, seed=46)))
@mark
def drip(c, x, y, w, h, col='#4a2c18', k=.6, **q): u = (.5 - y / h); m = step(.5, .1, np.abs(x) / w + .25 * c.fbm(.01, 3, (1, 1, .1), 48)) * (1 - u) ** 1.3 * step(0, .04, u) * k; c.mix(m, C(col), .8)
@mark
def slots(c, x, y, w, h, nx=1, ny=8, share=.5, r=.4, col='#060606', depth=.004, **k):
    """Rows of openings: louvres, vents, coin slots."""
    gx, gy = w / nx, h / ny; u, t = (x + w / 2) % gx - gx / 2, (y + h / 2) % gy - gy / 2; a, b = gx * .5 * (share if nx > 1 else .96), gy * .5 * (share if ny > 1 else .96); rr = min(a, b) * r; e = np.hypot(np.maximum(np.abs(u) - a + rr, 0), np.maximum(np.abs(t) - b + rr, 0)) - rr; m = step(c.px * .6, -c.px * .6, e); c.mix(m, C(col), .9, 0, -depth); c.ao *= 1 - .4 * m; c.wear = np.maximum(c.wear, step(.004, .001, np.abs(e)) * .5)
@mark
def scratches(c, x, y, w, h, n=20, col='#9a958a', seed=0, k=1, **q):
    r = np.random.default_rng(seed + 5); o = np.zeros(len(x)); ww = max(.0014, c.px * .7)
    for _ in range(n): a, b, g, l = r.uniform(-w / 2, w / 2), r.uniform(-h / 2, h / 2), r.normal(0, .5), r.uniform(.02, .3) * max(w, h); u = (x - a) * math.cos(g) + (y - b) * math.sin(g); v = np.abs((y - b) * math.cos(g) - (x - a) * math.sin(g)); o = np.maximum(o, step(ww, ww * .2, v) * step(l / 2, l * .2, np.abs(u)) * r.uniform(.3, 1))
    c.mix(o * k * min(1, .0014 / ww * 1.5), C(col), .5, None, -8e-5)
# ---------------------------------------------------------------- nets, and rubbish seen as a picture
@mat
def wire(c, nx=2, ny=8, thick=.0034, color='#23473a', kind='diamond', gloss=.42, base='rust', wear=.3, dirt=1, foot=.3, metal=0, **k):
    """A net of round wires over the patch, whole meshes from side to side so that copies join: diamond, square or link (chain link fence)."""
    if metal: galv(c, .9, wear, dirt, foot)
    else: enamel(c, color, gloss, 0, base, dirt * .5, .4, foot, waves=0)
    cw, ch = c.w / nx, c.h / ny; u, w = c.s / cw, c.t / ch; r = thick / 2; o = lambda q, g: np.abs(q - np.round(q)) / g; over = np.where((np.floor(u + w) + np.floor(u - w)) % 2 == 0, 1, -1) * .25
    if kind == 'square': d1, d2 = o(u, 1 / cw), o(w, 1 / ch); h1, h2 = 0, .2
    else: g = math.hypot(1 / cw, 1 / ch); d1, d2 = o(u + w, g), o(u - w, g); h1, h2 = over, -over
    p1, p2 = np.sqrt(np.clip(1 - (d1 / r) ** 2, 0, 1)), np.sqrt(np.clip(1 - (d2 / r) ** 2, 0, 1)); h = np.maximum(np.where(p1 > 0, p1 + h1, 0), np.where(p2 > 0, p2 + h2, 0)); d = np.minimum(d1, d2); c.alpha[:] = step(r + c.px * .55, r - c.px * .55, d); c.hgt += h * r * .8; e = .5 + .5 * c.fbm(.02, 4, seed=81); rust(c, step(.78 - wear * .3, .88 - wear * .3, e + .3 * c.fbm(.15, 3, seed=82)) * (0 if metal else 1)); c.ao[:] = np.clip(.55 + .45 * h, 0, 1)
def litter(W, H, seed=0, n=120, dark=.12, scale=1.0):
    """What lies in a basket, seen from close: papers, cups, tins, trays, leaves, each with its own light side."""
    r = random.Random(seed); im = Image.new('RGB', (W, H), tuple(int(dark * 255 * k) for k in (1, .95, .88))); u = min(W, H) / 5 * scale; cols = ['#e9e6dd', '#d8d2c2', '#f4f2ec', '#e2ded2', '#b9966a', '#a5814f', '#8d6a43', '#c9b48c', '#1c1c1e', '#2b2b2d', '#c7cbce', '#a9adb0', '#a63a30', '#3f618f', '#c79a3a', '#4c7a56', '#6b4a30', '#f0d9b0']
    for i in range(n):
        s = u * r.uniform(.35, 1.1) * (1.2 - .5 * i / n); L = Image.new('RGBA', (int(s * 2.6) + 4,) * 2, (0, 0, 0, 0)); d = ImageDraw.Draw(L); m = L.width / 2; hx = r.choice(cols); col = tuple(int(hx[j:j + 2], 16) for j in (1, 3, 5)); k = r.random(); f = lambda c_, q: tuple(max(0, min(255, int(v * q))) for v in c_)
        if k < .34:  # crumpled paper
            P = [(m + s * r.uniform(.6, 1.05) * math.cos(a), m + s * r.uniform(.5, 1.0) * math.sin(a)) for a in sorted(r.uniform(0, 6.28) for _ in range(9))]; w = r.choice([(236, 233, 224), (222, 214, 196), (246, 244, 240), (201, 176, 138)]); d.polygon(P, fill=w + (255,))
            for a, b in zip(P, P[1:] + P[:1]): d.polygon([a, b, (m + r.uniform(-.3, .3) * s, m + r.uniform(-.3, .3) * s)], fill=f(w, r.uniform(.72, 1.06)) + (255,))
            if r.random() < .4: [d.line([(m - s * .5, m - s * .4 + j * s * .13), (m + s * r.uniform(.2, .5), m - s * .4 + j * s * .13)], fill=(90, 88, 86, 150), width=max(1, int(s * .04))) for j in range(6)]
        elif k < .5:  # cup or tin from above
            d.ellipse([m - s * .6, m - s * .55, m + s * .6, m + s * .55], fill=f(col, .8) + (255,)); d.ellipse([m - s * .52, m - s * .47, m + s * .52, m + s * .47], fill=f(col, 1.1) + (255,)); d.ellipse([m - s * .3, m - s * .28, m + s * .3, m + s * .28], fill=f(col, .85) + (255,))
        elif k < .68:  # box, tray
            d.rounded_rectangle([m - s, m - s * .6, m + s, m + s * .6], s * .08, fill=f(col, .9) + (255,)); d.rectangle([m - s * .9, m - s * .5, m + s * .9, m + s * .1], fill=f(col, 1.12) + (255,)); d.text((m - s * .7, m - s * .4), r.choice(['HOT', 'FRESH', 'TO GO', 'ENJOY', 'THANK YOU', 'LARGE']), font=font('montb', s * .3), fill=f(col, .45) + (255,))
        elif k < .84:  # cup or bottle lying
            d.polygon([(m - s, m - s * .3), (m + s * .8, m - s * .42), (m + s * .8, m + s * .42), (m - s, m + s * .3)], fill=f(col, .95) + (255,)); d.polygon([(m - s, m - s * .12), (m + s * .8, m - s * .2), (m + s * .8, m), (m - s, m)], fill=f(col, 1.25) + (255,)); d.ellipse([m + s * .68, m - s * .42, m + s * .92, m + s * .42], fill=f(col, .5) + (255,))
        else: P = [(m + s * r.uniform(-1, 1), m + s * r.uniform(-1, 1)) for _ in range(5)]; d.line(P, fill=f(col, .9) + (255,), width=int(s * .22), joint='curve')
        L = L.rotate(r.uniform(0, 360), resample=Image.BICUBIC); a = L.getchannel('A'); x, y = int(r.uniform(-.1, 1) * W), int(r.uniform(-.1, 1) * H); sh = a.filter(ImageFilter.GaussianBlur(s * .12 + 1)); im.paste((0, 0, 0), (x - L.width // 2 + int(s * .1), y - L.height // 2 + int(s * .16)), sh.point(lambda v: int(v * .6))); im.paste(L, (x - L.width // 2, y - L.height // 2), a)
    return im
@mat
def bagged(c, seed=0, haze=.45, tone='#b9bcbd', rough=.20, **k):
    """Clear bag with rubbish pressed against it: the picture behind, a milky skin with folds before it."""
    d = 1 / c.px; W, H = max(16, int(c.w * d)), max(16, int(c.h * d)); a = lin(sample(art(lambda w, h: litter(w, h, seed, int(90 * c.w * c.h / .5) + 30, .10, .55), W, H), c.s * d, c.t * d)[:, :3]); f = c.fbm(.05, 5, (1, 1, .45), 1, 2); g = c.fbm(.013, 3, (1, 1, .4), 2, 2); c.col[:] = a * .55; m = haze * (.55 + .6 * np.clip(f, 0, 1)) + .25 * step(.55, .95, g); c.mix(m, C(tone) * .55); c.rough[:] = rough + .12 * (1 - f); c.hgt += .0035 * f + .0008 * g; c.metal[:] = 0; grime(c, .4, .1)
@mark
def flute(c, x, y, w, h, n=16, depth=.004, z0=-1e9, z1=1e9, sharp=1, **k):
    """Flutes up a turned shaft, or ribs round a glass (sharp 0): counted round the whole patch."""
    q = np.abs(np.sin(c.s / c.w * n * math.pi)); m = step(z0, z0 + .012, c.z) * step(z1, z1 - .012, c.z); c.hgt += depth * (1 - (1 - q) ** 1.6 if sharp else q) * m; c.ao *= 1 - .25 * m * q * sharp; c.wear = np.maximum(c.wear, step(.25, .02, q) * m * .7 * sharp)
@mark
def leaves(c, x, y, w, h, n=8, rows=1, depth=.006, **k):
    """A ring of cast leaves, their tips up."""
    u = (c.s / c.w * n) % 1 - .5; v = (y / h + .5) * rows; v, r = v % 1, np.floor(v); u = np.where(r % 2 == 1, (u + 1) % 1 - .5, u); wd = .48 * np.sqrt(np.clip(1 - v ** 2.2, 0, 1)); q = np.abs(u) / np.maximum(wd, 1e-3); m = step(1, .72, q); vein = step(.10, .02, np.abs(u)) + .5 * step(.08, .02, np.abs((np.abs(u) * 2.2 + v * 3) % .5 - .25)); c.hgt += depth * m * (1 - .35 * q ** 2) - .0015 * m * vein; c.ao *= 1 - .4 * step(1.25, .95, q) * step(.75, .98, q); c.wear = np.maximum(c.wear, m * step(.5, .9, v) * .7)
def flyer(W, H, i=0):
    """Paper somebody has taped to a pole."""
    r = random.Random(i + 50); im = Image.new('RGB', (W * 2, H * 2), ['#f4f2ea', '#f7e95a', '#f3b4c4', '#bfe3c6', '#f4f2ea', '#e9e6dd'][i % 6]); d = ImageDraw.Draw(im); w, h = W * 2, H * 2; T = [('LOST CAT', 'answers to Biscuit'), ('MOVING SALE', 'everything must go'), ('GUITAR LESSONS', 'all ages, all levels'), ('ROOM FOR RENT', 'sunny, near trains'), ('OPEN MIC', 'Tuesdays at 8'), ('WE BUY RECORDS', 'jazz, soul, latin')][i % 6]
    d.text((w / 2, h * .12), T[0], font=font('anton', min(h * .15, w * .24 * 8 / len(T[0]))), fill='#161616', anchor='mm'); d.text((w / 2, h * .23), T[1], font=font('roadl', h * .055), fill='#222222', anchor='mm')
    if i % 6 == 0: d.rectangle([w * .2, h * .3, w * .8, h * .68], fill='#b9a88f'); d.ellipse([w * .36, h * .36, w * .64, h * .64], fill='#4a3d33'); d.polygon([(w * .38, h * .44), (w * .38, h * .32), (w * .47, h * .38)], fill='#4a3d33'); d.polygon([(w * .62, h * .44), (w * .62, h * .32), (w * .53, h * .38)], fill='#4a3d33'); d.ellipse([w * .42, h * .46, w * .47, h * .5], fill='#e6c84a'); d.ellipse([w * .53, h * .46, w * .58, h * .5], fill='#e6c84a')
    else: [d.rectangle([w * .1, h * (.32 + .05 * j), w * r.uniform(.55, .9), h * (.34 + .05 * j)], fill='#3a3a3a') for j in range(8)]
    for j in range(9): x = w * (j + .5) / 9; d.line([(w * j / 9, h * .82), (w * j / 9, h)], fill='#8a8a86', width=2); d.line([(x, h * .85), (x, h * .97)], fill='#333333', width=max(2, w // 40))
    if i % 2: [d.rectangle([w * j / 9, h * .82, w * (j + 1) / 9, h], fill='#8d8f8c') for j in r.sample(range(9), 3)]
    return im.resize((W, H), Image.LANCZOS)
