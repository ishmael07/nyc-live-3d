"""Street works, sheds and scaffolds in pieces, what hangs on lamps in winter, and what lies about. +x looks at the roadway."""
import math, random
import numpy as np
import paint, pics
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
from street import sticker, chain, cup, tin, bottle, paperball, circle
S = lambda t, p, r=.008: soft(p, r, t.q(2, 1, 1))
FRONT = lambda x: np.array([[0, 0, 1, x], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])  # an outline (y, z) pushed out along x
ORANGE, WHITE = '#e4561a', '#dcd9d0'
# ---------------------------------------------------------------- orange things
@paint.mat
def banded(c, z=(), a=ORANGE, b=WHITE, slant=0, pitch=.2, rough=.5, scuff=.9, dirt=1.3, foot=.3, shine=0, **k):
    """Orange plastic with white bands at the heights z (pairs), or slanting ones over a board."""
    paint.plastic(c, a, rough, dirt, foot, scuff, .5)
    if slant: u = (c.s + slant * c.t) / pitch % 1; m = paint.step(.485, .5, u) * paint.step(1., .985, u)
    else: m = np.zeros(len(c.P)); [np.maximum(m, paint.step(p, p + .003, c.z) * paint.step(q, q - .003, c.z), out=m) for p, q in z]
    g = c.fbm(.05, 4, seed=5); w = paint.C(b) * (.80 + .14 * g - .10 * np.clip(c.dirt if hasattr(c, 'dirt') else 0, 0, 1))[:, None] if 0 else paint.C(b) * (.82 + .12 * g)[:, None]; c.mix(m * (1 - paint.step(.72, .9, c.fbm(.03, 4, seed=8)) * .8), w, .42)
    paint.grime(c, dirt * .5, foot) if 0 else None
@thing(den=130, far=(7, 28, 130), cast=3, uses='S')
def steam(t):
    """The chimney over a leaking steam pipe: orange and white tube on a foot of steel, 2.5 m, road level."""
    n = t.q(26, 14, 8); t.use('steel', color='#4a4640', den=90); t.box('plate', -.50, -.50, 0, .50, .50, .020, .003, 't'); t.use('banded', z=[(-1, -.5)], a='#d8571e', den=100); t.lathe('skirt', S(t, [(.44, .02), (.44, .05), (.33, .32), (.30, .36)], .02), n); t.use('banded', z=[(.62, .98), (1.34, 1.70), (2.06, 2.40)], den=105, foot=.6); t.lathe('tube', S(t, [(.268, .34), (.268, 2.50), (.284, 2.505), (.284, 2.535), (.262, 2.535)], .004) if t.L < 2 else [(.268, .34), (.268, 2.53)], n, sharp=50); t.use('shade', color='#17130f'); t.lathe('in', [(.262, 2.535), (.255, 1.9)], t.q(16, 8, 0)); t.use('banded', z=[], a='#d8571e', den=130); t.L < 2 and [t.lathe('band', [(.269, z), (.276, z + .004), (.276, z + .036), (.269, z + .04)], n) for z in (1.14, 1.90)]
    if t.L < 1: t.use('galv', den=260); [t.bolt(.42 * math.cos(a), .42 * math.sin(a), .045, (0, 0, 1), .012, .014) for a in np.linspace(0, tau, 9)[:-1]]
    t.decal('text', .27, 0, 1.52, .26, .09, lines=['STEAM'], ink='#d8571e', font_='roadb', worn=.2, on='tube', deep=.1); t.decal('tagline', .2, .18, .85, .34, .22, d=(.7, .7, 0), seed=44, ink='#17181a', on='tube', deep=.12); t.decal('sign', .1, -.25, 1.2, .11, .10, d=(.4, -.9, 0), img=lambda W, H: sticker(W, H, 31), on='tube', deep=.12, turn=8)
@thing(den=260, far=(5, 20, 80), cast=3, uses='S')
def cone(t):
    """Traffic cone, 71 cm, two bright collars, a black foot, run over once."""
    n = t.q(20, 11, 6); t.use('rubber', color='#1a1a1b', dirt=1.5); t.box('foot', -.185, -.185, 0, .185, .185, .032, .006, 't'); t.use('banded', z=[(.36, .46), (.51, .565)], foot=.25); t.lathe('cone', S(t, [(.155, .03), (.150, .05), (.128, .085), (.036, .690), (.032, .705), (.024, .712)], .008) if t.L < 2 else [(.15, .03), (.03, .71)], n, sharp=60); t.decal('dent', .10, .02, .22, .10, .14, depth=.012, on='cone', deep=.1); t.decal('scratches', .1, -.02, .30, .2, .4, n=24, on='cone', deep=.15, col='#8a8478')
@thing(den=170, far=(6, 24, 100), cast=3, uses='S')
def drum(t):
    """Barrel of orange plastic in a ring of old tyre, 95 cm, a warning lamp on top."""
    n = t.q(24, 13, 7); t.use('rubber', color='#1b1b1c', dirt=1.6); t.lathe('ring', S(t, [(.27, 0), (.355, 0), (.365, .03), (.355, .075), (.30, .085), (.28, .075)], .012), n); R = [(.268, .05), (.262, .33), (.252, .34), (.246, .60), (.238, .61), (.232, .86), (.215, .895), (.10, .91), (0, .912)]; t.use('banded', z=[(.36, .47), (.63, .74)], foot=.4); t.lathe('drum', S(t, R, .006) if t.L < 2 else [R[0], R[5], R[8]], n, sharp=40); t.decal('fill', .245, 0, .555, 9, .001, col='#a33a12', on='none'); t.decal('dent', .24, .05, .45, .26, .22, depth=.02, on='drum', deep=.1); t.decal('tagline', .2, -.14, .80, .24, .1, d=(.8, -.6, 0), seed=47, ink='#17181a', on='drum', deep=.12)
    if t.L < 2: t.box('grip', -.05, -.07, .905, .05, .07, .945, .012, 'tb')
def alamp(t, x, y, z):
    """Amber lamp with its battery."""
    if t.L > 1: return
    with t.at(x, y, z): t.use('plastic', color='#c8901a', den=200); t.box('@albox', -.05, -.075, 0, .05, .075, .12, .008, 'tb'); t.use('lamp', color='#e8901a', glow=1, den=200)
    with t.at(x, y, z + .20, 0, 90): t.lathe('@allens', [(0, -.045), (.06, -.042), (.088, -.02), (.09, .02), (.06, .042), (0, .045)], t.q(14, 8), sharp=30)
@thing(den=170, far=(6, 24, 110), cast=3, uses='alamp')
def barricade(t):
    """Folding barrier: two striped boards on steel legs, sand bag on the foot, lamp."""
    t.use('galv', bright=.7, wear=.2, den=200)
    for y in (-.52, .52):
        for s in (-1, 1): t.tube('leg', [(s * .27, y, .0), (s * .035, y, 1.04)], .017, t.q(6, 4, 3), squash=1)
        t.L < 1 and t.tube('stay', [(-.17, y, .36), (.17, y, .36)], .008, 5)
    for z, h in ((.72, .22), (.28, .20)):
        for s in (-1, 1):
            if t.L > 1 and s < 0 and 0: continue
            a = -s * 12.6; x = s * (.27 - .235 * (z + h / 2) / 1.04 + .022)
            with t.at(x, 0, z, 0 if s > 0 else 180, -12.6): t.use('banded', slant=1 if z > .5 else -1, pitch=.30, foot=.35); t.box('@board' + str(int(z * 100)), -.012, -.61, 0, .012, .61, h, .003, 't' if t.L < 2 else '')
    alamp(t, 0, .38, 1.02)
    if t.L < 2: t.use('cloth', color='#8f8671', den=130); t.lathe('sand', [(0, .16), (.09, .14), (.13, .08), (.12, .01), (0, 0)][::-1], t.q(12, 7), sharp=80)
@thing(den=170, far=(6, 24, 110), cast=3)
def horse(t):
    """Wooden horse of the police: a blue beam with white words on two pairs of legs."""
    t.use('timber', along='y', paint='#1d4c96', peel=.55, grey=.6, dirt=1); t.box('beam', -.022, -1.22, .84, .022, 1.22, .99, .004, 'tb'); t.use('timber', along='z', color='#a98a5c', grey=.75, dirt=1.2, foot=.3)
    for y in (-.86, .86):
        for s in (-1, 1):
            with t.at(s * .30, y, 0, 0, -s * 16.5): t.box('leg', -.020, -.046, .0, .020, .046, .99, .003, 't')
        t.L < 2 and t.box('tie', -.20, y - .012 + .05, .34, .20, y + .012 + .05, .42, .003, 'tb')
    for s in (-1, 1): t.decal('text', s * .022, 0, .915, 1.9, .085, d=(s, 0, 0), lines=['POLICE LINE  DO NOT CROSS'], ink='#e9e7de', font_='roadb', worn=.4, on='beam')
@paint.mat
def bars_(c, n=16, thick=.007, color='#a9aeb0', **k):
    """Round upright bars on a card, drawn with their shading (layer cut)."""
    paint.galv(c, .85, .2, .8, .3); p = c.w / n; u = (c.s % p) - p / 2; th = max(thick, c.px * .7); m = paint.step(th * 1.1, th * .8, np.abs(u)); q = np.clip(u / th, -1, 1); c.hgt += .5 * th * np.sqrt(1 - q * q); c.alpha[:] = m
@thing(den=230, far=(6, 24, 120), cast=1)
def fence(t):
    """Barrier for crowds, 2.3 by 1.1 m, zinc, hooked to the next one; faces x, runs along y."""
    t.use('galv', bright=.85, wear=.22, dirt=.9); L = 1.14; n = t.q(8, 5, 3); r = .12; z0, z1 = .16, 1.09; P = soft([(-L, z0), (L, z0), (L, z1), (-L, z1)], .10, t.q(4, 2, 0)); t.tube('frame', [(0, y, z) for y, z in P], .0175, n, close=True); t.use('bars_', layer='cut', n=18, den=120)
    with t.at(.0, 0, z0): t.card('bars', 2 * L - .02, z1 - z0, False)
    t.use('galv', bright=.8, wear=.25, dirt=1.2)
    for y in (-.78, .78): t.box('foot', -.30, y - .03, 0, .30, y + .03, .012, .002, 't'); t.L < 2 and t.box('stem', -.012, y - .02, .01, .012, y + .02, .17, .002, '')
    if t.L < 1: [t.tube('hook', [(0, s * (L + .015), z), (0, s * (L + .05), z), (0, s * (L + .05), z - .07)], .007, 5, True) for s in (-1, 1) for z in (.42, .92)]
    t.use('film', color='#e8e6e0', den=120); t.decal('sign', .018, .3, .7, .001, .001, img=lambda W, H: sticker(W, H, 1), on='none')
@paint.mat
def roadplate(c, **k):
    """Steel sheet cars run over: rolled lugs worn flat in the tracks, rust between, tar at the rim."""
    paint.steel(c, '#5d5b58'); a = c.fbm(.35, 5, seed=1); b = c.fbm(.05, 4, seed=2); r = paint.step(-.35, .35, a + .5 * b); c.mix(r * .85, np.array(paint.C('#6a4128')) * (1 + .3 * b)[:, None], .85, .2); u, v = c.s / .052, c.t / .052; q = (np.floor(u) + np.floor(v)) % 2; x, y = u % 1 - .5, v % 1 - .5; l = np.where(q > 0, np.hypot(x * .55 + y * .55, (x - y) * 1.6), np.hypot(x * 1.6 + y * 1.6, (x - y) * .55)); lug = paint.step(.36, .28, l); c.hgt += .0022 * lug; c.mix(lug * paint.step(-.3, .5, -a) * .8, paint.C('#8d8f90'), .33, .95); c.wear = np.maximum(c.wear, lug * .3)
@thing(den=95, far=(7, 28, 130), cast=0)
def plate(t):
    """Steel plate over a trench, 1.5 by 2.4 m, tar pressed round its rim."""
    t.use('roadplate'); t.box('steel', -.75, -1.2, 0, .75, 1.2, .024, .002, 't'); t.use('shade', color='#141414', rough=.9); W = .10
    for (x0, y0, x1, y1) in ((-.75, -1.2, .75, -1.2), (.75, -1.2, .75, 1.2), (.75, 1.2, -.75, 1.2), (-.75, 1.2, -.75, -1.2)):
        a, b = np.array([x0, y0]), np.array([x1, y1]); u = unit(np.r_[b - a, 0])[:2]; nn = np.array([u[1], -u[0]]); G = np.array([[(*(a - u * W * .6), .001), (*(b + u * W * .6), .001)]] and [[(*a, .021), (*b, .021)], [(*(a + nn * W - u * W), .0), (*(b + nn * W + u * W), .0)]]); t.sheet('tar', G[:, ::-1], 2.4, W)
    t.decal('text', 0, .7, .024, .50, .16, d=(0, 0, 1), up=(0, 1, 0), lines=['1148  C&E'], ink=None, raise_=.0015, on='steel'); t.decal('fill', 0, -.6, .024, .9, .10, d=(0, 0, 1), up=(0, 1, 0), col='#c9571e', on='steel', a=.5)
@paint.mat
def mesh_(c, color='#e4561a', p=.045, thick=.007, **k):
    """Plastic net with oval holes (layer cut)."""
    paint.plastic(c, color, .5, 1, .2, .5, .6); u, v = (c.s % p) / p - .5, (c.t % (p * .7)) / (p * .7) - .5; f = c.t / c.h; c.alpha[:] = np.where((np.hypot(u, v) < .40) & (f > .05) & (f < .95), 0, 1)
@thing(den=120, far=(7, 28, 130), cast=1)
def net(t):
    """Orange net on iron rods, 3 m, sagging."""
    m = t.q(12, 6, 3); r = np.random.default_rng(3); t.use('steel', color='#5a4a3c'); [t.tube('rod', [(0, y, 0), (.02 * (i - 1), y, 1.08)], .008, t.q(6, 4, 3), True) for i, y in enumerate((-1.5, 0, 1.5))]; t.use('mesh_', layer='cut'); s = np.linspace(-1.5, 1.5, m * 2 + 1); G = np.array([[(.03 * math.sin(y * 5) + .012, y, z - (.10 if z > .5 else .03) * math.sin(abs(y) / 1.5 * pi) ** 2) for y in s] for z in np.linspace(1.02, .03, t.q(4, 3, 2))]); t.sheet('net', G, 3.0, 1.0)
# ---------------------------------------------------------------- the shed over the sidewalk, in pieces (src/walk/sheds.js puts them together)
DECK, WALL, BAY = 2.92, 1.07, 2.7
def clampit(t, z): t.use('galv', bright=.55, wear=.25, den=190); t.box('@clamp', -.062, -.07, z - .035, .062, .07, z + .035, .010, 'tb')
@thing(den=150, far=(8, 32, 160), cast=7, uses='clampit')
def shedpost(t):
    """Steel post on a board: screw foot, yellow band against foreheads, clamps, the head that carries the beam."""
    H = DECK - .38; t.use('timber', color='#96794f', grey=.7, dirt=1.4, foot=.1); t.box('board', -.14, -.16, 0, .14, .16, .042, .005, 't'); t.use('galv', bright=.6, dull=.6, wear=.22, dirt=1.1, foot=.35); n = t.q(12, 7, 4); t.box('foot', -.085, -.085, .042, .085, .085, .052, .002, 't'); t.L < 2 and t.lathe('screw', [(.021, .05), (.021, .24)], t.q(8, 5)); t.L < 2 and t.lathe('nut', [(.055, .235), (.055, .262), (.03, .264)], 6, sharp=20)
    t.lathe('post', [(.0445, .24 if t.L < 2 else .04), (.0445, H)], n); t.use('enamel', color='#d9a517', gloss=.5, wear=.5, base=('#7e8588', .4, 1), den=150); t.lathe('band', [(.0455, .92), (.0455, 1.24)], n); t.use('galv', bright=.6, wear=.22); t.box('head', -.10, -.08, H - .012, .10, .08, H, .002, 'b')
    if t.L < 1: clampit(t, 1.05); clampit(t, 2.32); clampit(t, .34)
    t.decal('sign', .05, 0, 1.62, .11, .09, img=lambda W, H2: sticker(W, H2, 5), on='post', deep=.05, turn=-8, worn=.5); t.decal('sign', .05, 0, 1.46, .09, .11, img=lambda W, H2: sticker(W, H2, 13), on='post', deep=.05, turn=5, worn=.4)
@thing(den=100, far=(9, 36, 180), cast=4)
def shedbeam(t):
    """Double channel along the row of posts, one bay long."""
    z0, z1 = DECK - .38, DECK - .20; t.use('galv', bright=.55, dull=.7, wear=.22, dirt=1.1, foot=0); B = BAY / 2
    if t.L < 2: [t.box('flange', -.05, -B, z, .05, B, z + .012, .002, 'tb') for z in (z0, z1 - .012)]; t.box('web', -.006, -B, z0, .006, B, z1, 0, '')
    else: t.box('web', -.05, -B, z0, .05, B, z1, 0, 'b')
    t.decal('text', .006, .4, z0 + .09, .42, .06, lines=['RIVER RIGGING'], ink='#c9ccc6', worn=.5, on='web'); t.decal('text', -.006, -.5, z0 + .09, .42, .06, d=(-1, 0, 0), lines=['RIVER RIGGING'], ink='#c9ccc6', worn=.5, on='web')
@paint.mat
def planks(c, n=4, k0=1, **k):
    """Rough boards side by side, wet through in places, seen from below."""
    paint.timber(c, 'y', '#8a6c46', .55, .85, None, .4, 1.2, 0, 0); p = c.h / n; i = np.floor(c.t / p); r = np.sin(i * 12.9 + k0) * 43758.5 % 1; c.col *= (.62 + .6 * r)[:, None]; u = np.abs(c.t % p - p / 2); g = paint.step(p / 2 - .004, p / 2 - .001, u); c.mix(g, paint.C('#0c0a08'), .95, 0, -.008); w = c.fbm(.5, 4, seed=3); c.mul(paint.step(.1, .6, w) * .8, .55)
@thing(den=75, far=(9, 36, 180), cast=12)
def sheddeck(t):
    """A strip of the roof, one bay long and .9 m deep: planks, the joists below them, a caged lamp cable."""
    B, D = BAY / 2, .45; t.use('planks'); G = np.array([[(D, B, DECK - .10), (D, -B, DECK - .10)], [(-D, B, DECK - .10), (-D, -B, DECK - .10)]]); t.sheet('under', G, BAY, .9); t.use('roofed_', den=40); t.sheet('over', np.array([[(-D, B, DECK - .05), (-D, -B, DECK - .05)], [(D, B, DECK - .05), (D, -B, DECK - .05)]]), BAY, .9)
    if t.L < 2:
        t.use('timber', along='x', color='#94764c', grey=.5, dirt=1); [t.box('joist', -D, y - .022, DECK - .20, D, y + .022, DECK - .10, .003, 'b') for y in np.linspace(-B + .3, B - .3, t.q(5, 3))]
@paint.mat
def roofed_(c, **k): paint.shade(c, '#4a463e'); c.col *= (1 + .4 * c.fbm(.4, 4, seed=1))[:, None]; c.rough[:] = .95
def wallof(t, i):
    """One bay of the fence of a shed: two sheets of plywood and a bit, painted, rail on top, stiffeners in front."""
    B, z0, z1 = BAY / 2, DECK - .24, DECK + WALL; w = BAY / 2; C = ['#1f4d38', '#22543d', '#d9d9d3'][i]; t.use('timber', along='z', color='#9c8258', paint=C, peel=.22 if i < 2 else .3, grey=.4, dirt=1.1, rough=.6, tint=1 if i == 2 else 0)
    for j in range(2): y = -B + j * w; t.box(f'sheet{j}', -.009 + j * .002, y + .002, z0, .009 + j * .002, y + w - .002, z1, .001, 't' if t.L < 2 else '')
    t.use('timber', along='y', color='#9c8258', paint=C if i < 2 else '#8d9090', peel=.35, grey=.4, dirt=1.2, tint=1 if i == 2 else 0); t.box('rail', -.045, -B, z1, .045, B, z1 + .038, .003, 'tb'); t.L < 2 and t.box('rail2', .009, -B, z0 - .02, .045, B, z0 + .07, .003, 'tb'); t.L < 2 and [t.box('stiff', .009, y - .019, z0 + .07, .047, y + .019, z1, .002, '') for y in (-B + .02, 0)]
    if t.L < 2: t.use('timber', color='#9c8258', grey=.5); [t.box('stud', -.10, y - .02, DECK - .05, -.009, y + .02, z1, .002, '') for y in (-B + .5, .5)]
    d = (1, 0, 0)
    if i == 0: t.decal('text', .009, -.68, DECK + .66, .95, .15, lines=['POST NO BILLS'], ink='#e6e4d8', font_='roadb', worn=.35, on='sheet0'); t.decal('tagline', .009, .62, DECK + .42, .9, .5, seed=15, ink='#d6d6cf', pen=.022, spray=.7, on='sheet1'); t.decal('drip', .009, -.3, DECK + .8, .3, .5, on='sheet0')
    if i == 1: [t.decal('sign', .009, -1.05 + k * .40 + (.35 if k > 2 else 0), DECK + .40, .36, .54, img=lambda W, H, q=k: paint.flyer(W, H, 20 + q // 2), on='sheet', worn=.55 + .1 * (k % 3), peel=.7, rough=.8) for k in range(5)]; t.decal('tagline', .009, .75, DECK + .75, .6, .25, seed=19, ink='#101113', pen=.016, spray=.5, on='sheet1')
    if i == 2: t.decal('text', .009, .66, DECK + .66, .95, .15, lines=['POST NO BILLS'], ink='#2a2d30', font_='roadb', worn=.35, on='sheet1'); t.decal('tagline', .009, -.6, DECK + .45, .9, .45, seed=27, ink='#16171a', pen=.02, spray=.7, on='sheet0')
@thing(den=95, far=(10, 40, 200), cast=12, uses='wallof', tint=1)
def shedwall0(t): wallof(t, 0)
@thing(den=95, far=(10, 40, 200), cast=12, uses='wallof', tint=1)
def shedwall1(t): wallof(t, 1)
@thing(den=95, far=(10, 40, 200), cast=12, uses='wallof', tint=1)
def shedwall2(t): wallof(t, 2)
@thing(den=140, far=(10, 40, 200), cast=8)
def shedwall3(t):
    """Fence of tubes and wire on newer sheds."""
    B, z0, z1 = BAY / 2, DECK - .24, DECK + WALL; t.use('enamel', color='#6f7577', gloss=.4, wear=.2, dirt=1.1, den=80); t.box('kick', -.010, -B, z0, .010, B, DECK + .12, .001, 't'); t.use('wire', layer='cut', kind='link', nx=20, ny=14, thick=.0034, color='#a9adaf', metal=1, den=170)
    with t.at(0, 0, DECK + .10): t.card('wire', BAY / 2, z1 - DECK - .10, False, 0, -B / 2, 0); t.card('wire', BAY / 2, z1 - DECK - .10, False, 0, B / 2, 0)
    t.use('galv', bright=.75, wear=.2); n = t.q(8, 5, 3); [t.tube('tube', [(0, -B, z), (0, B, z)], .021, n) for z in (DECK + .60, z1)[t.L > 1:]]; [t.tube('up', [(0, y, DECK), (0, y, z1)], .021, n) for y in (-B, 0)[:t.q(2, 2, 1)]]
@thing(den=150, far=(8, 32, 150), cast=1)
def shedbrace(t):
    """Crossed tubes between two posts (2.7 m apart), a tube along at hip height."""
    B = BAY / 2; t.use('galv', bright=.6, wear=.2, dirt=1); n = t.q(6, 4, 3); t.tube('x', [(.03, -B, .34), (.03, B, 2.32)], .0165, n); t.tube('x', [(-.03, B, .34), (-.03, -B, 2.32)], .0165, n); t.tube('along', [(-.055, -B, 1.05), (-.055, B, 1.05)], .021, n)
    if t.L < 1: t.box('mid', -.05, -.035, 1.295, .05, .035, 1.365, .008, 'tb')
@thing(den=190, far=(7, 28, 160), cast=0)
def shedlamp(t):
    """Lamp in a cage under the deck, always lit; its cable in a grey pipe. z 0 is the underside of the planks."""
    t.use('galv', bright=.7, wear=.15); t.L < 2 and t.box('box', -.05, -.05, -.05, .05, .05, .02, .004, 'b'); t.L < 1 and t.tube('pipe', [(0, -1.0, .005), (0, 1.0, .005)], .009, 5); t.use('lamp', color='#ffe2b0', glow=.5); t.lathe('bulb', [(.0, -.20), (.035, -.19), (.05, -.15), (.045, -.10), (.032, -.05)], t.q(12, 7, 5)); t.use('galv', bright=.8, wear=.1, den=160)
    if t.L < 1: [t.tube('cage', [(.055 * math.cos(a), .055 * math.sin(a), -.05), (.075 * math.cos(a), .075 * math.sin(a), -.13), (.03 * math.cos(a), .03 * math.sin(a), -.225), (0, 0, -.23)], .003, 4) for a in np.linspace(0, tau, 6)[:-1]]; t.lathe('hoop', [(.072, -.136), (.078, -.13), (.072, -.124)], 14)
def _banner(W, H, i):
    P = [('STORE OPEN', '#f4d21c', '#c21a1f', 'anton'), ('OPEN DURING CONSTRUCTION', '#c8201f', '#ffffff', 'roadb'), ('DELI  GROCERY  ATM', '#f7f4ea', '#1f7a3c', 'anton'), ('PIZZA  HOT & COLD HEROES', '#ffffff', '#c21a1f', 'anton')][i]; im, d, w, h = pics.canvas(W, H, P[1]); pics.fit(d, P[0], w / 2, h * .52, w * .90, h * .80, P[3], P[2]); r = random.Random(i); [d.line([(x, 0), (x + w * r.uniform(-.05, .05), h)], fill=tuple(int(int(P[1][j:j + 2], 16) * .82) for j in (1, 3, 5)), width=max(1, int(w * .004))) for x in np.linspace(w * .05, w * .95, 9)] if 0 else None
    return pics.done(im, W, H)
def bannerof(t, i):
    """Vinyl banner tied to the fence, 3.3 by .8 m, waved, with eyelets."""
    m = t.q(14, 5, 1); G = np.array([[(.012 * math.sin(y * 4 + i) * (1 - abs(v - .5)) + .014, y, .80 * (1 - v) - .02 * math.sin((y + 1.65) / 3.3 * pi * 4) ** 2 * (1 - v)) for y in np.linspace(-1.65, 1.65, m + 1)] for v in np.linspace(0, 1, t.q(4, 2, 2))]); t.use('print_', rough=.36, img=lambda W, H: _banner(W, H, i), dirt=1.1, fade=.15); t.sheet('vinyl', G, 3.3, .8, two=False)
def _bn(i):
    def d(t): bannerof(t, i)
    d.__name__ = f'shedbanner{i}'; return thing(den=85, far=(10, 40, 200), cast=0, ground=False, uses='bannerof _banner')(d)
for _i in range(4): globals()[f'shedbanner{_i}'] = _bn(_i)
def _permits(W, H):
    im, d, w, h = pics.canvas(W, H, '#23272a'); r = random.Random(4)
    for x, y, a, b, c, s in ((.05, .05, .90, .42, '#f4f4ef', 'SIDEWALK SHED PERMIT'), (.05, .52, .42, .43, '#f4f4ef', 'INSPECTION'), (.53, .52, .42, .43, '#f0d2ca', 'EMERGENCY')):
        d.rectangle([w * x, h * y, w * (x + a), h * (y + b)], fill=c); d.rectangle([w * x, h * y, w * (x + a), h * (y + .06)], fill='#20456e'); pics.fit(d, s, w * (x + a / 2), h * (y + .03), w * a * .9, h * .04, 'roadb', '#ffffff')
        for k in range(12): yy = h * (y + .09 + k * .026); yy < h * (y + b - .04) and d.rectangle([w * (x + .02), yy, w * (x + .02 + (a - .05) * r.uniform(.4, 1)), yy + h * .009], fill='#55585c')
    return pics.done(im, W, H)
@thing(den=230, far=(6, 24, 90), cast=1, uses='_permits')
def permit(t):
    """The board with the papers of the city, screwed to a post (z 1.12 to 1.92)."""
    t.use('timber', color='#8a7048', grey=.5, den=130); t.box('ply', -.008, -.32, 1.10, .008, .32, 1.94, .002, 'tb'); t.use('print_', img=_permits, rough=.22, dirt=.5)
    with t.at(.009, 0, 1.13): t.card('papers', .58, .78, False)
@paint.mat
def netting(c, color='#d6d6d2', **k):
    """Fine net round a scaffold: half see-through, folds, a torn place (layer cut)."""
    a = c.fbm(.5, 4, seed=1); f = .5 + .5 * np.sin(c.s / c.w * tau * 3 + 1.5 * a); c.col[:] = paint.C(color) * (.62 + .30 * f + .12 * c.fbm(.05, 3, seed=2))[:, None]; c.rough[:] = .95; c.metal[:] = 0; c.hgt += .02 * f + .01 * a; c.alpha[:] = np.clip(.70 + .12 * f, 0, 1); d, _, i = c.cells(.45, seed=5); c.alpha[:] = np.where((i > .93) & (d < .07 + .03 * a), 0, c.alpha); e = np.minimum(c.t, c.h - c.t); c.alpha[:] = np.maximum(c.alpha, (e < .025) * .95)
@thing(den=100, far=(13, 50, 200), cast=8, tint=1)
def scaff(t):
    """One storey of pipe scaffold, one bay (2.4 m along y, 2.05 m high, from x .35 to 1.35): frame at -y, boards, rails, net in front."""
    B, H, a, b = 1.2, 2.05, .35, 1.35; n = t.q(6, 4, 3); t.use('galv', bright=.65, dull=.5, wear=.15, dirt=.8)
    for x in (a, b): t.tube('up', [(x, -B, 0), (x, -B, H)], .024, n); t.L < 2 and t.lathe('@coup', [(.03, 0), (.03, .06)], 6) if 0 else None
    t.L < 2 and [t.tube('bar', [(a, -B, z), (b, -B, z)], .022, n) for z in (.02, H * .5)]; [t.tube('rail', [(b, -B, z), (b, B, z)], .018, n) for z in ((.55, 1.05) if t.L < 2 else (1.05,))]; t.L < 1 and t.tube('dia', [(b - .03, -B, .05), (b - .03, B, H - .05)], .016, 5); t.L < 2 and t.tube('rail', [(a, -B, 1.05), (a, B, 1.05)], .018, n)
    t.use('planks', n=3, den=70); t.box('boards', a + .04, -B, .03, b - .04, B, .07, 0, 'tb' if t.L < 2 else 'b'); t.use('netting', layer='cut', den=60, tint=1); m = t.q(5, 2, 1); G = np.array([[(b + .05 + .05 * math.sin((y / B + 1) * pi) * math.sin(v * pi), y, H * v) for y in np.linspace(-B, B, m + 1)] for v in ((1, .5, 0) if t.L < 2 else (1, 0))]); t.sheet('net', G, 2.4, H)
# ---------------------------------------------------------------- rails, drains
@thing(den=150, far=(8, 30, 140), cast=1)
def railing(t):
    """Iron rail before a stair or a cellar, 2.1 m along x, 1.05 m high."""
    L = 1.05; t.use('enamel', color='#1c1f1d', gloss=.4, wear=.4, rust=1, foot=.4, tint=1); t.L < 2 and t.sweep('top', [(-L, 0, 1.03), (L, 0, 1.03)], rrect(.045, .022, .008, 1)); t.L < 2 and t.sweep('low', [(-L, 0, .12), (L, 0, .12)], rect(.030, .012))
    [t.box('post', x - .018, -.018, 0, x + .018, .018, 1.03, .003, 't') for x in (-L + .02, L - .02)]
    if t.L < 1: [t.box('pick', x - .0065, -.0065, .125, x + .0065, .0065, 1.02, 0, '') for x in np.linspace(-L + .14, L - .14, 15)]
    else:
        t.use('bars_', layer='cut', n=16, den=150, color='#1c1f1d')
        with t.at(0, 0, .12 if t.L < 2 else .0, 90): t.card('bars', 2 * L - .06, .90 if t.L < 2 else 1.04, False)
@paint.mat
def iron(c, **k): paint.steel(c, '#3d3a36'); r = c.fbm(.08, 4, seed=2); c.mix(paint.step(-.2, .5, r) * .8, paint.C('#5a3a26'), .85, .2); c.wear = np.maximum(c.wear, .2)
@thing(den=170, far=(6, 24, 100), cast=0)
def drain(t):
    """Drain at the curb: dark mouth in the stone under an iron lid, a grate in the gutter, dead leaves in its bars. z 0 is the road."""
    t.use('shade', color='#040404'); t.box('mouth', -.02, -.72, .02, .003, .72, .125, 0, ''); t.use('iron'); t.box('lid', -.30, -.80, .118, .014, .80, .158, .008, 't'); t.decal('text', -.14, 0, .158, .9, .07, d=(0, 0, 1), up=(-1, 0, 0), lines=['NO DUMPING  DRAINS TO WATERWAY'], ink=None, raise_=.002, on='lid'); t.use('shade', color='#030303')
    with t.at(.335, 0, .004): t.prism('hole', rect(.57, 1.2), -.001, 0, 0, 't', sides=False)
    t.use('iron')
    if t.L < 2: [t.box('bar', .05, y - .016, .004, .62, y + .016, .014, .002, 't') for y in np.linspace(-.58, .58, t.q(15, 9))]; [t.box('rim', x, -.62, .003, x + .032, .62, .016, .002, 't') for x in (.03, .33, .625)]
    t.use('print_', layer='cut', rough=.9, img=lambda W, H: pics.fallen(W, H, 5, 40, .08), den=170)
    with t.at(.30, .18, .018, 90, -90): t.card('leaf', .9, .5, False, 0, 0, -.25)
# ---------------------------------------------------------------- winter on the lamps
FIR = ('#1f3d20', '#2a4d28', '#17301a', '#38602f')
@thing(den=230, far=(8, 30, 150), cast=1, ground=False)
def wreath(t):
    """Ring of fir twigs with lights and a red bow, beside a lamp post on the side of the road."""
    X, H = .62, 4.15; t.use('galv', bright=.6, den=120); t.box('arm', .05, -.015, H + .42, X + .02, .015, H + .45, .002, 'tb'); n = t.q(18, 10, 7); t.use('print_', rough=.7, den=110, img=lambda W, H2: pics.leafage(W, H2, 21, 900, .10, FIR, True, '#0e1a0e')); t.tube('ring', [(X + .42 * math.cos(a), 0, H + .42 * math.sin(a)) for a in np.linspace(0, tau, n + 1)], .095, t.q(7, 5, 3)); m = t.q(44, 18, 0); r = np.random.default_rng(4)
    t.use('print_', layer='cut', rough=.65, den=230, img=lambda W, H2: pics.leafage(W, H2, 23, 260, .16, FIR, True, None, .22))
    for i in range(m):
        a = i / m * tau * 3.0; b = i * 2.4; d = .42 + .10 * math.cos(b)
        with t.at(X + d * math.cos(a), .10 * math.sin(b), H + d * math.sin(a)):
            with t.at(0, 0, 0, r.uniform(0, 360), r.uniform(-70, 70)): t.card('twig', .24, .24, False, 0, 0, -.12)
    t.use('lamp', color='#ffd9a0', glow=1, den=60)
    if t.L < 2: [t.box('bulb', X + q * math.cos(a) - .014, s * .115 - .014, H + q * math.sin(a) - .014, X + q * math.cos(a) + .014, s * .115 + .014, H + q * math.sin(a) + .014, 0, 'tb') for i, a in enumerate(np.linspace(0, tau, t.q(24, 10) + 1)[:-1]) for s in ((1,) if i % 2 else (-1,)) for q in (.36 + .06 * (i % 3),)]
    t.use('cloth', color='#9c151b', den=170)
    for f in (-1, 1):
        for s in (-1, 1): G = np.array([[(X, f * .13, H - .37), (X, f * .13, H - .47)], [(X + s * .13, f * .20, H - .30), (X + s * .13, f * .20, H - .50)], [(X + s * .24, f * .15, H - .33), (X + s * .24, f * .15, H - .49)]]); t.sheet('bow', G, .10, .26, two=True); G = np.array([[(X - .02, f * .14, H - .43), (X + .03, f * .14, H - .43)], [(X + s * .10 - .04, f * .15, H - .84), (X + s * .10 + .05, f * .15, H - .80)]]); t.L < 2 and t.sheet('tail', G, .08, .42, two=True)
@thing(den=120, far=(9, 36, 170), cast=0, ground=False)
def star(t):
    """Star of bulbs on a frame of steel, beside a lamp post."""
    X, H = .72, 4.15; t.use('galv', bright=.8, wear=.1); t.box('arm', .05, -.012, H - .012, X, .012, H + .012, .002, 'tb'); n = t.q(5, 4, 3)
    for i in range(8):
        a = i / 8 * tau; r = .34 if i % 2 else .62; c, s = math.cos(a), math.sin(a); t.use('galv', bright=.8, wear=.1, den=100); t.L < 2 and t.tube('ray', [(X, 0, H), (X + c * r, 0, H + s * r)], .010, n); t.use('lamp', color='#f2f5ff', glow=1, den=60); m = t.q(5 if i % 2 else 9, 3, 1); g = t.q(.016, .024, .045); [t.box('bulb', X + c * r * j / m - g, -g, H + s * r * j / m - g, X + c * r * j / m + g, g, H + s * r * j / m + g, 0, 'tb' if t.L < 2 else '') for j in range(1, m + 1)]
def _winter(W, H, i):
    im, d, w, h = pics.canvas(W, H, ['#143a5c', '#8e1f24'][i % 2]); r = random.Random(i); [d.line([(x, y - s), (x, y + s)], fill='#cfe0ea', width=max(1, int(w * .008))) or d.line([(x - s, y), (x + s, y)], fill='#cfe0ea', width=max(1, int(w * .008))) or d.line([(x - s * .7, y - s * .7), (x + s * .7, y + s * .7)], fill='#cfe0ea', width=max(1, int(w * .006))) or d.line([(x + s * .7, y - s * .7), (x - s * .7, y + s * .7)], fill='#cfe0ea', width=max(1, int(w * .006))) for x, y, s in ((r.uniform(.08, .92) * w, r.uniform(.03, .52) * h, r.uniform(.03, .10) * w) for _ in range(17))]
    pics.fit(d, ['Winter', 'Shop'][i % 2], w / 2, h * .63, w * .86, h * .12, 'pac', '#ffffff'); pics.fit(d, ['ON THE AVENUE', 'YOUR BLOCK'][i % 2], w / 2, h * .74, w * .84, h * .07, 'montb', '#f4d36a'); d.rectangle([0, h * .86, w, h], fill='#f1efe8'); pics.fit(d, 'merchants of the avenue', w / 2, h * .93, w * .8, h * .035, 'montb', '#23262a'); return pics.done(im, W, H)
@thing(den=100, far=(10, 40, 200), cast=8, ground=False, uses='_winter')
def banner(t):
    """Cloth banner of the merchants on two arms, .76 by 1.9 m, on the walk side of a lamp post, 4.3 m up."""
    z0, z1, x0 = 4.3, 6.2, .10; n = t.q(6, 4, 3); t.use('galv', bright=.7, wear=.1)
    with t.at(0, 0, 0, 180): [t.tube('arm', [(x0 - .06, 0, z), (x0 + .84, 0, z)], .014, n, True) for z in (z0 + .03, z1 - .03)]; t.use('print_', rough=.8, img=lambda W, H: _winter(W, H, 0), fade=.25, dirt=.8); m = t.q(7, 3, 1); G = np.array([[(x0 + .76 * u, .035 * math.sin(u * 5 + v * 3) * math.sin(v * pi), z1 + (z0 - z1) * v) for u in np.linspace(0, 1, t.q(5, 3, 1) + 1)] for v in np.linspace(0, 1, m + 1)]); t.sheet('cloth', G, .76, z1 - z0, two=True)
@thing(den=150, far=(9, 34, 170), cast=3, uses='tree_')
def firstand(t):
    """Stand with cut firs, 6.4 m along the curb: a rack of timber, trees leaning on both sides, two in nets, bulbs on a wire, a painted board."""
    L = 3.2; r = np.random.default_rng(31); t.use('timber', along='z', color='#b99a68', grey=.2, dirt=.6)
    for y in (-L, -1.07, 1.07, L): t.box('post', -.045, y - .045, 0, .045, y + .045, 2.75 if abs(y) == L else 1.5, .003, 't'); t.L < 2 and [t.tube('leg', [(s * .5, y, .03), (0, y, .9)], .03, 4) for s in (-1, 1)]
    t.use('timber', along='y', color='#b99a68', grey=.2, dirt=.6); [t.box('bar', -.03, -L, z, .03, L, z + .09, .002, 'tb') for z in ((.72, 1.42) if t.L < 2 else (1.42,))]
    N = t.q(13, 13, 9)
    for i in range(N): s = 1 if i % 2 else -1; tree_(t, s * r.uniform(.50, .62), -L + .35 + (2 * L - .7) * (i + .2 + r.uniform(0, .6)) / N, 1.7 + r.uniform(0, .95), -s * .34, r.uniform(-.07, .07), r, i % 5 == 3)
    if t.L < 2:
        P = [(0, -L + 2 * L * u, 2.7 - 1.2 * u * (1 - u)) for u in np.linspace(0, 1, 17)]; t.use('rubber', color='#141414', den=60); t.tube('wire', P, .006, 3); t.use('lamp', color='#ffcf80', glow=1, den=90)
        for x, y, z in P[1:-1]:
            with t.at(x, y, z - .06): t.lathe('bulb', [(0, -.035), (.026, -.02), (.028, .01), (.012, .045)], t.q(7, 4))
        t.use('print_', rough=.7, den=130, dirt=.4, img=lambda W, H: paint.words([('FRESH FIRS', 1.4, 'pac', (31, 90, 52)), ('cut this week - we deliver', .5, 'pop', (168, 35, 29))], W, H, back=(236, 230, 212)))
        for s in (-1, 1):
            with t.at(s * .06, 0, 1.55, 0 if s > 0 else 180): t.plate('sign', rect(1.5, .62, 0, .31), .02, back=None)
def tree_(t, x, y, h, dx, dy, r, net):
    """A cut fir: a dark core and rows of boughs, or tied up in a net."""
    M = np.eye(4); M[:3, 2] = [dx / h, dy / h, 1]; M[:3, 3] = [x, y, 0]
    with t.at(M):
        t.use('timber', color='#5a4230', den=100); t.L < 2 and t.tube('trunk', [(0, 0, 0), (0, 0, h * .3)], .042, t.q(6, 4), True); t.use('print_', rough=.75, den=70, img=lambda W, H: pics.leafage(W, H, 33, 1600, .07, FIR, True, '#0c160c'))
        if net: t.lathe('bundle', [(.05, h * .02), (.17, h * .12), (.19, h * .45), (.12, h * .8), (.02, h)], t.q(10, 7, 5)); return
        w = h * r.uniform(.19, .24); t.lathe('core', [(w * .30, h * .10), (w * (.62 if t.L < 2 else .95), h * .16), (w * (.32 if t.L < 2 else .5), h * .55), (0, h * .97)], t.q(8, 6, 5), sharp=80)
        if t.L > 1: return
        t.use('print_', layer='cut', rough=.7, den=150, img=lambda W, H: _bough(W, H)); n = t.q(8, 5, 3)
        for i in range(n):
            u = i / n; z = h * (.10 + .82 * u); k = t.q(8, 6, 5) - (2 if u > .6 else 0); R = w * (1 - u) ** .85 + .06; spin = r.uniform(0, tau)
            for q in range(k):
                a = spin + (q + r.uniform(-.2, .2)) / k * tau; l = R * r.uniform(.95, 1.35); d = R * (.75 - .5 * u); c, s = math.cos(a), math.sin(a); e = R * (.55 if t.L < 2 else .95); G = np.array([[(-s * e * .25 + c * .02, c * e * .25 + s * .02, z + .10), (s * e * .25 + c * .02, -c * e * .25 + s * .02, z + .10)], [(c * l - s * e, s * l + c * e, z - d), (c * l + s * e, s * l - c * e, z - d)]]); t.sheet('bough', G[:, ::-1], .42, .42)
def _bough(W, H):
    """A fir branch from above, tip down."""
    from PIL import Image, ImageDraw
    k = 3; im = Image.new('RGBA', (int(W * k), int(H * k)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); w, h = im.size; r = random.Random(8)
    def twig(x, y, a, l, n):
        for i in range(n): u = i / n; px, py = x + l * u * math.cos(a), y + l * u * math.sin(a); s = w * .055 * (1 - .4 * u); q = .5 + .7 * u * r.uniform(.8, 1.1); [d.line([(px, py), (px + s * math.cos(a + g * r.uniform(.6, 1.0)), py + s * math.sin(a + g * r.uniform(.6, 1.0)))], fill=(int(40 * q), int(82 * q), int(44 * q), 255), width=max(1, int(w * .010))) for g in (-1, 1)]
        d.line([(x, y), (x + l * math.cos(a), y + l * math.sin(a))], fill=(58, 44, 30, 255), width=max(1, int(w * .012)))
    twig(w / 2, 0, pi / 2, h * .97, 60)
    for i in range(9): u = i / 9; y = h * (.08 + .72 * u); l = w * .52 * (1 - .55 * u) * (.75 + .25 * math.sin(i * 1.7)); [twig(w / 2, y, pi / 2 + g * r.uniform(.75, .95), l, 30) for g in (-1, 1)]
    return im.resize((int(W), int(H)), Image.LANCZOS)
# ---------------------------------------------------------------- what lies about
def _lv(i):
    def d(t): lying(t, i)
    d.__name__ = f'leaves{i}'; return thing(den=230, far=(5, 20, 60), cast=0, ground=False, uses='lying')(d)
def lying(t, i):
    """Dry leaves in a bed or along the curb: two pictures over each other and some that curl up."""
    W, D = ((1.5, .85), (1.7, .55))[i]; t.use('print_', layer='cut', rough=.85, dirt=0, img=lambda w, h: pics.fallen(w, h, i, 90, .085 if not i else .12))
    with t.at(0, 0, .006, 90, -90): t.card('flat', W, D, False, 0, 0, -D / 2) if 0 else t.sheet('flat', np.array([[(-W / 2, 0, D / 2), (W / 2, 0, D / 2)], [(-W / 2, 0, -D / 2), (W / 2, 0, -D / 2)]]) @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]) @ np.linalg.inv(move(0, 0, 0, 90, -90)[:3, :3]).T, W, D)
    if t.L > 0: return
    r = np.random.default_rng(i + 5); t.use('print_', layer='cut', rough=.85, dirt=0, den=300, img=lambda w, h: pics.fallen(w, h, 40 + i, 1, .46))
    for k in range(14): t.sheet('curl', _curl(r, r.normal(0, D * .22), r.normal(0, W * .24), r.uniform(.08, .13)), .1, .1)
def _curl(r, x, y, s):
    a = r.uniform(0, tau); c, q = math.cos(a), math.sin(a); return np.array([[(x + s * (u * c - v * q), y + s * (u * q + v * c), .010 + s * (.45 * u * u + .18 * abs(v))) for u in (-.5, 0, .5)] for v in (.5, -.5)])
for _i in range(2): globals()[f'leaves{_i}'] = _lv(_i)
def _lt(i):
    def d(t): dropped(t, i)
    d.__name__ = f'litter{i}'; return thing(den=300, far=(4, 16, 60), cast=0, ground=False, uses='dropped')(d)
def dropped(t, i):
    """What people drop: flat things in one picture, 1.5 m along the curb, and one or two that stand up."""
    r = random.Random(i * 7 + 1); W, D = 1.5, .46; t.use('print_', layer='cut', rough=.7, dirt=.5, den=230, img=lambda w, h: pics.scatter(w, h, i, 9 + i * 2)); t.sheet('flat', np.array([[(D / 2, -W / 2, .005), (D / 2, W / 2, .005)], [(-D / 2, -W / 2, .005), (-D / 2, W / 2, .005)]])[::-1, ::-1], W, D)
    if t.L > 1: return
    put = lambda x, y, z, h, tip=0, roll=0: t.at(x, y, z, h, tip, roll)
    if i % 3 == 0:
        with put(.02, r.uniform(-.5, .5), .042, r.uniform(0, 360), 88): cup(t, i % 2, i % 2 == 0)
    if i % 3 == 1:
        with put(-.05, r.uniform(-.5, .5), .034, r.uniform(0, 360), 90): tin(t, i % 3)
        with put(.08, r.uniform(-.5, .5), .03, r.uniform(0, 360)): paperball(t, .035, 1)
    if i % 3 == 2:
        with put(.0, r.uniform(-.4, .4), .033, r.uniform(0, 360), 90): bottle(t, i % 2)
    if i > 3:
        with put(-.10, r.uniform(-.6, .6), .035, 0): paperball(t, .045, 0)
for _i in range(6): globals()[f'litter{_i}'] = _lt(_i)
