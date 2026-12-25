"""The things themselves. Sizes are those of New York's own drawings and of tape measures; names on them are made up."""
import math, random
import numpy as np
import paint
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
RUST = '#6b3a1e'
def circle(n, R=1, a0=0): return [(R * math.cos(a0 + i / n * tau), R * math.sin(a0 + i / n * tau), a0 + i / n * tau) for i in range(n)]
def hoop(t, key, R, z, r, seg, side, **k): t.tube(key, [(x * R, y * R, z) for x, y, _ in circle(seg)] + [(R, 0, z)], r, side, **k) if seg else None
def bolts(t, R, z, n, r=.009, h=.008, d=(0, 0, 1), a0=0, seg=6):
    for x, y, a in circle(n, R, a0): t.bolt(x, y, z, d if d else (math.cos(a), math.sin(a), 0), r, h, seg)
# ---------------------------------------------------------------- small rubbish: cups, tins, paper; also what fills the baskets
CUPS = [('#e8e4d8', '#1d4f8f', 'coffee'), ('#f3f1ea', '#2f7d4a', 'good morning'), ('#b98d5b', '#4a2f1c', 'roast'), ('#d8402f', '#ffffff', 'POP!')]
def cup(t, i=0, lid=True, seg=(12, 7, 4)):
    a, b, w = CUPS[i % 4]; n = t.q(*seg); t.use('print_', rough=.5, den=700, img=lambda W, H: _cup(W, H, a, b, w)); t.lathe(f'@cup{i % 4}', [(.029, 0), (.041, .108)], n)
    if lid: t.use('plastic', color='#1b1b1c' if i % 2 else '#ece9e2', rough=.35, den=500, dirt=.4); t.lathe(f'@lid{i % 2}', [(.0435, .106), (.0435, .114), (.036, .120), (.035, .114), (0, .113)], n)
    else: t.use('shade', color='#2a2018'); t.lathe('@hollow', [(.038, .1), (0, .06)], n)
def _cup(W, H, a, b, w):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (W, H), a); d = ImageDraw.Draw(im); d.rectangle([0, H * .28, W, H * .76], fill=b); F = paint.font('pac' if w[0].islower() else 'anton', H * .3)
    for k in range(3): d.text((W * (k + .5) / 3, H * .52), w, font=F, fill=a, anchor='mm')
    return im
def tin(t, i=0, crushed=False):
    n = t.q(10, 6, 4); a, b, w = [('#c8232c', '#f4f0e6', 'kola'), ('#1b6fb8', '#f2f5f8', 'FIZZ'), ('#2d8b4d', '#ffe9a8', 'lime')][i % 3]; t.use('print_', rough=.3, den=600, img=lambda W, H: _cup(W, H, b, a, w)); t.lathe(f'@tin{i % 3}', [(.026, 0), (.033, .008), (.033, .108), (.027, .118)], n); t.use('alu', den=500); t.lathe('@tintop', [(.027, .118), (.025, .114), (0, .114)], n)
def bottle(t, i=0): n = t.q(10, 6, 4); t.use('plastic', color=['#9fb8bd', '#5f8f6a', '#c9d6da'][i % 3], rough=.14, dirt=.3, den=400); t.lathe(f'@bottle{i % 3}', soft([(.028, 0), (.032, .006), (.032, .13), (.013, .19), (.013, .205)], .02, t.q(2, 1, 1)), n); t.use('plastic', color='#e9e9e6', den=400); t.lathe('@btop', [(.0145, .20), (.0145, .216), (0, .217)], n)
def paperball(t, R=.05, i=0):
    if t.L > 1: return
    r = np.random.default_rng(40 + i); m, n = t.q(7, 5), t.q(10, 6); th = np.linspace(.0, pi, m); ph = np.linspace(0, tau, n); rad = R * (1 + r.uniform(-.28, .22, (m, n))); rad[:, -1] = rad[:, 0]; rad[0] = rad[0, 0]; rad[-1] = rad[-1, 0]; G = np.stack([rad * np.sin(th)[:, None] * np.cos(ph), rad * np.sin(th)[:, None] * np.sin(ph), rad * np.cos(th)[:, None] * .8], -1); t.use('crumpled', color=['#ece9e0', '#d9c7a2', '#f1efe9'][i % 3], den=500); t.sheet(f'@ball{i % 3}', G, .2, .12, close=True)
def carton(t, w=.24, d=.24, h=.045, i=0):
    """A pizza box, or any flat box of food."""
    t.use('print_', rough=.75, den=420, dirt=.4, img=lambda W, H: _pizza(W, H, i)); t.box(f'@pizza{i}', -d / 2, -w / 2, 0, d / 2, w / 2, h, .002, 't')
def _pizza(W, H, i):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (W, H), '#e7dcc6'); d = ImageDraw.Draw(im); q = min(W, H); d.ellipse([W / 2 - q * .4, H / 2 - q * .4, W / 2 + q * .4, H / 2 + q * .4], outline='#b5342a', width=max(1, q // 40)); d.text((W / 2, H * .42), 'hot & fresh', font=paint.font('pac', q * .16), fill='#b5342a', anchor='mm'); d.text((W / 2, H * .62), 'PIZZA', font=paint.font('anton', q * .2), fill='#2c6b3c', anchor='mm'); return im

@paint.mat
def crumpled(c, color='#ece9e0', rough=.85, **k): f = c.fbm(.03, 4, seed=1, ridge=2); c.col[:] = paint.C(color) * (.82 + .2 * f)[:, None]; c.rough[:] = rough; c.hgt += .003 * f; paint.grime(c, .5, 0)
def heap(t, R, z, high, seed, n, big=()):
    """Rubbish that looks over a rim: a mound with pieces on it."""
    r = np.random.default_rng(seed); m, k = t.q(6, 4, 2), t.q(16, 10, 6); q = np.linspace(0, 1, m + 1); a = np.linspace(0, tau, k + 1); hh = r.uniform(-.25, .45, (m + 1, k + 1)); hh[:, -1] = hh[:, 0]; hh[-1] = .35; f = q[:, None]; rr = R * (1 - f); G = np.stack([rr * np.cos(a), rr * np.sin(a), z + high * (np.sin(f * pi / 2) + hh * f * (1 - f) * 2.4)], -1); t.use('heaped', seed=seed, den=430); t.sheet('heap', G, 1.9 * R, 1.0 * R, close=True)
    if t.L > 1: return
    for i in range(n if t.L < 1 else n // 2):
        b, d = r.uniform(0, tau), R * r.uniform(.1, .72); zz = z + high * math.sin((1 - d / R) * pi / 2) + .01
        with t.at(d * math.cos(b), d * math.sin(b), zz, r.uniform(0, 360), r.uniform(30, 105), 0): [lambda: cup(t, i, i % 3 != 2), lambda: tin(t, i), lambda: paperball(t, r.uniform(.045, .07), i), lambda: bottle(t, i), lambda: paperball(t, .055, i + 1)][(i * 3 + seed) % 5]()
@paint.mat
def heaped(c, seed=0, **k):
    d = 1 / c.px; r = np.hypot(c.P[:, 0], c.P[:, 1]); W = int(.62 * d); a = paint.lin(paint.sample(paint.art(lambda w, h: paint.litter(w, h, seed + 9, 170, .05, .62), W, W), (c.P[:, 0] + .31) * d, (c.P[:, 1] + .31) * d)[:, :3]); f = c.fbm(.05, 4, seed=2); c.col[:] = a * (.62 + .25 * f)[:, None]; c.rough[:] = .6 + .2 * f; c.hgt += .004 * f + .01 * paint.lum(a)

@thing(den=440, far=(9, 34, 140), cast=3, tint='wire')
def basket(t):
    """Green wire basket: 61 cm across the rim, 79 cm high."""
    H, R0, R1 = .79, .232, .300; rad = lambda z: R0 + (R1 - R0) * z / H; t.use('wire', layer='cut', nx=2, ny=9, thick=.0046, color='#1f4636', den=760, ao=1, tint=1); n = t.q(4, 2, 1)
    for i in range(8): t.lathe('net', [(rad(.075), .075), (rad(H - .012), H - .012)], n, i * 45, i * 45 + 45)
    t.use('enamel', color='#1f4636', gloss=.4, wear=.45, rust=1, tint=1, den=420); hoop(t, 'rim', R1, H - .006, .0085, t.q(32, 16, 8), t.q(8, 5, 3))
    if t.L < 2:
        for i, z in enumerate((.70, .40)): hoop(t, 'band', rad(z) + .001, z, .0042, t.q(32, 16), t.q(5, 3))
        for i in range(8): b = i / 8 * tau; t.tube('rib', [(rad(z) * math.cos(b), rad(z) * math.sin(b), z) for z in (.07, .4, H - .01)], .0042, t.q(5, 3))
        for x, y, a in circle(3, R0 - .02, .4): t.box('foot', x - .02, y - .02, 0, x + .02, y + .02, .03, .003, '')
    t.lathe('base', [(R0 - .004, .022), (R0 + .003, .026), (rad(.10) + .003, .10), (rad(.105), .102)], t.q(28, 14, 8)); t.lathe('floor', [(R0, .03), (0, .03)][::-1], t.q(16, 8, 6))
    t.use('bagged', seed=1, haze=.5, den=430); t.dk = 300; t.lathe('bag', [(R0 - .02, .05), (rad(.35) - .010, .35), (R1 - .022, .70), (R1 - .010, H + .006), (R1 + .006, H + .010)], t.q(24, 14, 8))
    if t.L < 2:  # the bag folded over the rim
        r = np.random.default_rng(4); k = t.q(32, 14); a = np.linspace(0, tau, k + 1); d = .075 + .055 * np.sin(a * 2 + 1) + r.uniform(-.02, .03, k + 1); d[-1] = d[0]; w = r.uniform(.004, .016, k + 1); w[-1] = w[0]; G = np.stack([np.stack([(R1 + .008 + q * w) * np.cos(a), (R1 + .008 + q * w) * np.sin(a), H + .011 - q * d], -1) for q in (0, .15, .55, 1)]); t.use('bagged', seed=5, haze=.92, tone='#cfd2d2', den=430); t.sheet('cuff', G, 1.9, .13, close=True, two=True)
    heap(t, R1 - .012, H - .035, .085, 11, 9)
    if t.L < 2: t.use('enamel', color='#e6e4da', wear=.3, rust=1, den=900, rim=.004); t.at_plate = 1; M = move(rad(.55) + .010, 0, .46, 0, -5); 
    if t.L < 2:
        with t.at(M): t.plate('plate', rect(.20, .15, 0, .075), .0015, back=None); t.decal('text', 0, 0, .075, .18, .13, lines=[('LITTER ONLY', 1.2, 'roadb', (20, 70, 48)), ('No household or', .7, 'roadl', (30, 30, 30)), ('business trash', .7, 'roadl', (30, 30, 30))], ink=None, on='plate'); t.decal('sign', 0, .055, .02, .05, .04, img=lambda W, H: sticker(W, H, 3), on='plate', turn=8)
def sticker(W, H, i=0):
    """Made-up stickers: a face, an eye, a word, a cat, a warning."""
    from PIL import Image, ImageDraw
    r = random.Random(i * 7 + 1); B = ['#f3f1ea', '#101012', '#f0c419', '#d6336c', '#1f8fd0', '#e8502b', '#2f9e5b', '#7a4fc0']; bg = B[i % 8]; fg = B[(i * 3 + 1) % 8] if B[(i * 3 + 1) % 8] != bg else '#101012'; im = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); w, h = W * 2, H * 2; rr = min(w, h) * (.5 if i % 4 == 1 else .12); d.rounded_rectangle([1, 1, w - 2, h - 2], rr, fill='#f6f4ee'); d.rounded_rectangle([w * .05, h * .05, w * .95, h * .95], rr * .9, fill=bg); k = i % 6; q = min(w, h)
    if k == 0: d.text((w / 2, h / 2), r.choice(['SLOW', 'yes', 'nope', 'HI', 'LUV', 'wow']), font=paint.font('anton', h * .6), fill=fg, anchor='mm')
    elif k == 1: d.ellipse([w * .22, h * .3, w * .78, h * .7], fill='#ffffff', outline=fg, width=max(1, q // 24)); d.ellipse([w / 2 - q * .13, h / 2 - q * .13, w / 2 + q * .13, h / 2 + q * .13], fill=fg)
    elif k == 2: d.polygon([(w * .25, h * .3), (w * .35, h * .12), (w * .48, h * .28), (w * .6, h * .28), (w * .7, h * .12), (w * .78, h * .3), (w * .74, h * .8), (w * .3, h * .8)], fill=fg); d.ellipse([w * .36, h * .42, w * .44, h * .5], fill=bg); d.ellipse([w * .58, h * .42, w * .66, h * .5], fill=bg)
    elif k == 3: [d.text((w / 2, h * (.28 + .23 * j)), s, font=paint.font('montb', h * .2), fill=fg, anchor='mm') for j, s in enumerate(r.choice([['STAY', 'SOFT', 'NYC'], ['NO', 'BAD', 'DAYS'], ['EAT', 'MORE', 'PLUMS']]))]
    elif k == 4: [d.rectangle([w * (.1 + .16 * j), h * .1, w * (.18 + .16 * j), h * .9], fill=fg) for j in range(5)]
    else: d.polygon([(w * .5, h * .15), (w * .85, h * .85), (w * .15, h * .85)], fill=fg); d.text((w / 2, h * .62), '!', font=paint.font('anton', h * .4), fill=bg, anchor='mm')
    return im.resize((W, H))

@thing(den=560, far=(8, 32, 150), cast=3)
def hydrant(t):
    """Black barrel, silver bonnet and caps; 90 cm to the nut on top."""
    n = t.q(20, 10, 6); k = t.q(2, 1, 1); BLACK = dict(color='#141513', gloss=.34, wear=.42, thick=1.3, rust=1, old=('#8b8d8a', '#7c2a20')); SILVER = dict(color='#a7aaa8', gloss=.44, wear=.32, thick=1.2, rust=1, old=('#1a1a19',), flake=.65); t.use('enamel', **BLACK); S = lambda p, r: soft(p, r, k)
    if t.L < 2:
        t.lathe('foot', S([(.168, 0), (.172, .014), (.172, .036), (.128, .046), (.112, .075), (.108, .16), (.108, .176)], .008), n); t.lathe('flange', S([(.108, .172), (.150, .176), (.152, .192), (.152, .206), (.150, .222), (.112, .228)], .006), n); t.lathe('barrel', S([(.112, .226), (.106, .25), (.104, .44), (.108, .60), (.112, .632)], .02), n); t.lathe('collar', S([(.112, .630), (.146, .636), (.148, .652), (.148, .668), (.146, .684), (.124, .688)], .006), n)
    else: t.lathe('foot', [(.17, 0), (.15, .04), (.108, .1), (.106, .63)], n); t.lathe('collar', [(.106, .63), (.147, .64), (.147, .684)], n)
    bolts(t, .134, .206 + .016, 8, .0105, .012, a0=.2); bolts(t, .134, .176, 8, .0105, -.012, a0=.2); bolts(t, .130, .684, 8, .0105, .012, a0=.2)
    t.use('enamel', **SILVER); t.lathe('bonnet', S([(.124, .686), (.126, .70), (.121, .745), (.100, .800), (.066, .838), (.050, .846), (.048, .858), (.030, .862)], .02) if t.L < 2 else [(.147, .684), (.12, .75), (.05, .85), (0, .862)], n)
    if t.L < 2: t.prism('nut', ring(.024, 5), .855, .905, .003); t.lathe('nutfoot', [(.036, .852), (.034, .866), (0, .868)], t.q(14, 8))
    for a, r, l, z in ((0, .070, .100, .52), (90, .046, .085, .50), (-90, .046, .085, .50)):  # one big mouth to the road, a small one on each side
        with t.at(0, 0, z, a, 90):
            t.use('enamel', **BLACK); m = t.q(14, 7, 5); b = 'mouth' if a == 0 else 'mouth2'; t.lathe(b, S([(r * 1.25, .085), (r * 1.02, .11), (r, .100 + l * .35), (r * 1.10, .104 + l * .35)], .006) if t.L < 2 else [(r, .09), (r, .1 + l * .35)], m); t.use('enamel', **SILVER); c = 'cap' if a == 0 else 'cap2'; z0 = .102 + l * .33
            t.lathe(c, S([(r * 1.05, z0), (r * 1.17, z0 + .004), (r * 1.17, z0 + l * .45), (r * 1.05, z0 + l * .56), (r * .45, z0 + l * .62), (r * .40, z0 + l * .66), (0, z0 + l * .66)], .006) if t.L < 2 else [(r * 1.17, z0), (r * 1.17, z0 + l * .5), (0, z0 + l * .6)], m)
            if t.L < 2: t.prism(c + 'n', ring(.019, 5), z0 + l * .62, z0 + l * .62 + .034, .003)
            if t.L < 1: [t.box(c + 'l', r * 1.12 * math.cos(q) - .010, r * 1.12 * math.sin(q) - .010, z0 + .004, r * 1.12 * math.cos(q) + .010, r * 1.12 * math.sin(q) + .010, z0 + l * .42, .003, 't') for q in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]
    if t.L < 1:  # chains from the caps to the barrel
        t.use('galv', bright=.55, wear=.7, dull=.9, den=500)
        for a, z, s in ((0, .52, 1), (90, .50, -1), (-90, .50, 1)):
            with t.at(0, 0, 0, a): chain(t, curve([(.150, .055 * s, z - .035), (.150, .085 * s, z - .13), (.122, .075 * s, z - .10), (.104, .045 * s, z - .03)], 14), .015, .0036)
    t.decal('text', 0, 0, .32, .14, .05, lines=['N Y C'], ink=None, raise_=.0022, on='barrel', d=(0, 0, 1) if 0 else (1, 0, 0)); t.decal('text', 0, 0, .27, .08, .03, lines=['1998'], ink=None, raise_=.0018, on='barrel'); t.decal('sign', -.1, 0, .36, .07, .05, d=(-1, 0, 0), img=lambda W, H: sticker(W, H, 5), on='barrel', turn=-12, seed=2)
def chain(t, path, l, r):
    """Links along a line, each turned a quarter against the one before."""
    p = np.asarray(path, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; m = int(d[-1] / (l * 1.45)); q = np.stack([np.interp(np.linspace(0, d[-1], m + 1), d, p[:, i]) for i in range(3)], 1)
    for i, (a, b) in enumerate(zip(q, q[1:])):
        c = (a + b) / 2; f = unit(b - a); u = unit(np.cross(f, (0, 0, 1) if abs(f[2]) < .9 else (1, 0, 0))); v = np.cross(f, u); u, v = (u, v) if i % 2 else (v, u); t.tube('@link', [c + f * l * x + u * l * .55 * y for x, y in ((-.62, -1), (.62, -1), (1.05, 0), (.62, 1), (-.62, 1), (-1.05, 0), (-.62, -1))], r, 4)

# ---------------------------------------------------------------- boxes for letters and papers
def vault(d, h0, r, n):
    """Outline of a box with a round top, (depth, height)."""
    return [(-d / 2, 0), (d / 2, 0), (d / 2, h0)] + [(d / 2 * math.cos(a), h0 + r * math.sin(a)) for a in np.linspace(0, pi, n + 1)[1:-1]] + [(-d / 2, h0)]
def postbox(t, color, relay):
    """Box with a round top across, on four short feet. The flap looks at the sidewalk (-x)."""
    W, D, Z = .52, .53, .135; H = 1.03 if not relay else 1.12; n = t.q(14, 7, 4); r = D / 2 if not relay else .20; t.use('enamel', color=color, gloss=.33, wear=.36, rust=1, thick=.35, old=None, foot=.34)
    with t.at(0, W / 2, Z, 0, 0, 90):  # the outline stands upright, its long side runs along y
        t.prism('body', [(x, y) for x, y in vault(D, H - Z, r, n)], 0, W, .007, 'tb', smooth=32, share=False)
    if t.L < 2:
        for x in (-.2, .2):
            for y in (-.21, .21): t.box('leg', x - .028, y - .022, 0, x + .028, y + .022, Z + .02, .003, ''); t.box('shoe', x - .045, y - .035, 0, x + .045, y + .035, .012, .002, 't'); t.bolt(x + .034, y, .012, (0, 0, 1), .007, .009)
    for s in (-1, 1):
        t.decal('panel', 0, s * W / 2, Z + .40, .40, .66, d=(0, s, 0), raise_=-.004, r=.03); t.decal('rivets', 0, s * W / 2, Z + .03, .46, .012, d=(0, s, 0), nx=8, r=.005); t.decal('tagline', .03 * s, s * W / 2, Z + .52 - .1 * s, .36, .17, d=(0, s, 0), seed=4 + s, ink='#d9dad6' if s > 0 else '#0d0d0f', pen=.009, spray=.3)
        t.decal('fill', .06, s * W / 2, Z + .28, .22, .16, d=(0, s, 0), col=paint.srgb(paint.C(color) * 1.25 + .004), rough=.5, r=.02, a=.75); t.decal('sign', -.12 * s, s * W / 2, Z + .22, .09, .07, d=(0, s, 0), img=lambda w, h, q=6 + s: sticker(w, h, q), turn=10 * s, seed=s)
    t.decal('dent', D / 2, .1, .55, .18, .22, d=(1, 0, 0), depth=.006); t.decal('tagline', D / 2, -.02, .72, .42, .2, seed=11, ink='#101010' if not relay else '#cfd2cc', pen=.012, spray=.6); t.decal('scratches', D / 2, 0, .5, .5, .7, n=26, col='#8d93a0')
    if not relay:
        if t.L < 2:  # the flap: a lip under the round top with its handle
            t.use('enamel', color=color, gloss=.3, wear=.5, rust=1)
            with t.at(-D / 2 - .004, 0, H - .015, 180): t.box('flap', -.004, -.205, -.03, .014, .205, .165, .005, 'tb'); t.box('lip', .010, -.17, .128, .040, .17, .146, .004, 'tb'); t.use('inox', dirt=.6); t.tube('grip', [(.014, -.085, .085), (.036, -.08, .085), (.036, .08, .085), (.014, .085, .085)], .006, t.q(6, 4))
            with t.at(-D / 2 - .002, 0, 0, 180): t.use('enamel', color=color, gloss=.32, wear=.4, rust=1); t.box('hood', -.01, -.225, H + .158, .045, .225, H + .178, .004, 'tb')
        t.decal('groove', -D / 2, 0, Z + .42, .42, .60, d=(-1, 0, 0), wide=.004, r=.02); t.decal('fill', -D / 2, .165, Z + .42, .03, .05, d=(-1, 0, 0), col='#8c8f90', rough=.35, metal=1, r=.008); t.decal('fill', -D / 2, .165, Z + .425, .008, .014, d=(-1, 0, 0), col='#0a0a0a', r=.004)
        t.decal('sign', -D / 2, 0, H - .085, .15, .10, d=(-1, 0, 0), worn=.25, img=lambda w, h: paint.words([('COLLECTION TIMES', 1, 'roadb', (20, 40, 90)), ('Mon - Fri   10:00  5:00', 1, 'roadl', (25, 25, 25)), ('Saturday   10:00  4:00', 1, 'roadl', (25, 25, 25)), ('Sunday   none', 1, 'roadl', (25, 25, 25))], w, h, back=(240, 240, 236)))
        for s in (-1, 1): t.decal('text', 0, s * W / 2, H - .16, .34, .085, d=(0, s, 0), lines=['U.S. MAIL'], ink='#e9ebec', font_='roadb', worn=.12); t.decal('fill', 0, s * W / 2, H - .225, .34, .010, d=(0, s, 0), col='#b5383a', rough=.4)
    else: t.decal('groove', -D / 2, 0, Z + .48, .44, .84, d=(-1, 0, 0), wide=.004, r=.012); t.decal('fill', -D / 2, .17, Z + .50, .035, .07, d=(-1, 0, 0), col='#8c8f90', rough=.4, metal=1, r=.01); t.decal('fill', -D / 2, .17, Z + .505, .009, .02, d=(-1, 0, 0), col='#0a0a0a', r=.004); t.decal('rivets', -D / 2, -.205, Z + .48, .014, .80, d=(-1, 0, 0), nx=1, ny=6)
@thing(den=330, far=(10, 40, 160), cast=7, uses='postbox vault')
def mail(t): postbox(t, '#20457c', False)
@thing(den=250, far=(10, 40, 160), cast=7, uses='postbox vault')
def relay(t): postbox(t, '#4c5338', True)

# ---------------------------------------------------------------- rubbish put out at the curb
def skin(seed, wide=.76, long=.92, lumps=13, high=.55, r=.245, ears=.15, M=132, N=168, tied=True, boxy=.3, **k):
    """A full bag: film over lumps by a small cloth simulation, its neck tied, the ears above it. Kept in the work folder."""
    import hashlib, os, ray
    f = os.path.join(ray.WORK, f"skin-{hashlib.md5(repr((seed, wide, long, lumps, high, r, ears, M, N, tied, boxy, sorted(k.items()), 3)).encode()).hexdigest()[:10]}.npy")
    if os.path.exists(f): return np.load(f)
    g = np.random.default_rng(seed); B = []
    for i in range(lumps):  # what is inside: rounded boxes and balls heaped under a dome
        q = (i + .5) / lumps; a = i * 2.4 + g.uniform(-.4, .4); d = r * .62 * math.sqrt(g.uniform(.15, 1)); s = g.uniform(.075, .13, 3) * (1 + .3 * (i < lumps / 2)); z = s[2] * .8 + (high - .17) * q * g.uniform(.85, 1.05); d *= math.sqrt(max(.05, 1 - (z / (high * 1.1)) ** 2)); R = move(0, 0, 0, *(g.uniform(0, 360, 3) if i > 3 else (g.uniform(0, 360), 0, 0)))[:3, :3]; box = g.random() < boxy; B.append(((d * math.cos(a), d * math.sin(a), z), s * (.85 if box else 1), .018 if box else s.min() * .96, R))
    B.append(((0, 0, high * .42), (r * .62, r * .62, high * .36), r * .5, np.eye(3))); nk = round(M * long / (long + ears)); a, b = (long + ears) / (M - 1), 2 * wide / N; t = np.linspace(0, tau, N, endpoint=False); X = np.zeros((M, N, 3))
    for i in range(M):
        q = i / nk; rad = max(.012, 1.35 * r * math.sin(min(1, q) * pi) ** .7) if q < 1 else .012 + (q - 1) * .3; z = high * 1.55 * (.5 - .5 * math.cos(min(1, q) * pi)) if q < 1 else high * 1.55 + (q - 1) * long * .8; X[i] = np.c_[rad * np.cos(t), rad * np.sin(t), np.full(N, z)]
    X += g.normal(0, .0015, X.shape); X[..., 2] = np.maximum(X[..., 2], .001); X = ray.cloth(X, a, b, B, nk if tied else M + 5, **k); np.save(f, X); return X
def closed(G): return np.concatenate([G, G[:, :1]], 1)[::-1]
def bagshape(t, key, seed, step=((7, 7), (14, 15), (24, 28)), **k):
    G = closed(skin(seed, **k)); m, n = G.shape[:2]; w, h = 2 * k.get('wide', .76), k.get('long', .92) + k.get('ears', .15); t.sheet(key, G, w * .82, h, t.q(*step, (1, 1)), close=True)
@thing(den=250, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag0(t): t.use('film', color='#0b0b0c', rough=.23, thin=.5); bagshape(t, 'skin', 3)
@thing(den=250, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag1(t): t.use('film', color='#0c0c0e', rough=.27, thin=.8); bagshape(t, 'skin', 8, high=.44, r=.29, lumps=15, boxy=.55)
@thing(den=250, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag2(t): t.use('bagged', seed=21, haze=.42, tone='#c3cbd0', rough=.16); bagshape(t, 'skin', 15, high=.50, r=.27, lumps=16, boxy=.45)
@thing(den=260, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag3(t): t.use('film', color='#cfd0cc', rough=.34, thin=.2, dirt=1.1); bagshape(t, 'skin', 27, wide=.56, long=.62, ears=.14, high=.36, r=.185, lumps=11)
