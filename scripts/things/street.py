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
    a, b, w = CUPS[i % 4]; n = t.q(*seg); t.use('print_', rough=.5, den=460, img=lambda W, H: _cup(W, H, a, b, w)); t.lathe(f'@cup{i % 4}', [(.029, 0), (.041, .108)], n)
    if lid: t.use('plastic', color='#1b1b1c' if i % 2 else '#ece9e2', rough=.35, den=500, dirt=.4); t.lathe(f'@lid{i % 2}', [(.0435, .106), (.0435, .114), (.036, .120), (.035, .114), (0, .113)], n)
    else: t.use('shade', color='#2a2018'); t.lathe('@hollow', [(.038, .1), (0, .06)], n)
def _cup(W, H, a, b, w):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (W, H), a); d = ImageDraw.Draw(im); d.rectangle([0, H * .28, W, H * .76], fill=b); F = paint.font('pac' if w[0].islower() else 'anton', H * .3)
    for k in range(3): d.text((W * (k + .5) / 3, H * .52), w, font=F, fill=a, anchor='mm')
    return im
def tin(t, i=0, crushed=False):
    n = t.q(10, 6, 4); a, b, w = [('#c8232c', '#f4f0e6', 'kola'), ('#1b6fb8', '#f2f5f8', 'FIZZ'), ('#2d8b4d', '#ffe9a8', 'lime')][i % 3]; t.use('print_', rough=.3, den=420, img=lambda W, H: _cup(W, H, b, a, w)); t.lathe(f'@tin{i % 3}', [(.026, 0), (.033, .008), (.033, .108), (.027, .118)], n); t.use('alu', den=500); t.lathe('@tintop', [(.027, .118), (.025, .114), (0, .114)], n)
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
    r = np.random.default_rng(seed); m, k = t.q(6, 4, 2), t.q(16, 10, 6); q = np.linspace(0, 1, m + 1); a = np.linspace(0, tau, k + 1); hh = r.uniform(-.25, .45, (m + 1, k + 1)); hh[:, -1] = hh[:, 0]; hh[-1] = .35; f = q[:, None]; rr = R * (1 - f); G = np.stack([rr * np.cos(a), rr * np.sin(a), z + high * (np.sin(f * pi / 2) + hh * f * (1 - f) * 2.4)], -1); t.use('heaped', seed=seed, den=430); t.sheet('heap', G[:, ::-1], 1.9 * R, 1.0 * R, close=True)
    if t.L > 1: return
    for i in range(n if t.L < 1 else n // 2):
        b, d = r.uniform(0, tau), R * r.uniform(.1, .72); zz = z + high * math.sin((1 - d / R) * pi / 2) + .01
        with t.at(d * math.cos(b), d * math.sin(b), zz, r.uniform(0, 360), r.uniform(30, 105), 0): [lambda: cup(t, i, i % 3 != 2), lambda: tin(t, i), lambda: paperball(t, r.uniform(.045, .07), i), lambda: bottle(t, i), lambda: paperball(t, .055, i + 1)][(i * 3 + seed) % 5]()
@paint.mat
def heaped(c, seed=0, **k):
    d = 1 / c.px; r = np.hypot(c.P[:, 0], c.P[:, 1]); W = int(.62 * d); a = paint.lin(paint.sample(paint.art(lambda w, h: paint.litter(w, h, seed + 9, 170, .05, .62), W, W), (c.P[:, 0] + .31) * d, (c.P[:, 1] + .31) * d)[:, :3]); f = c.fbm(.05, 4, seed=2); c.col[:] = a * (.62 + .25 * f)[:, None]; c.rough[:] = .6 + .2 * f; c.hgt += .004 * f + .01 * paint.lum(a)

@thing(den=275, far=(9, 34, 140), cast=3, tint='wire')
def basket(t):
    """Green wire basket: 61 cm across the rim, 79 cm high."""
    H, R0, R1 = .79, .232, .300; rad = lambda z: R0 + (R1 - R0) * z / H; t.use('wire', layer='cut', nx=2, ny=9, thick=.0046, color='#1f4636', den=560, ao=1, tint=1); n = t.q(4, 2, 1)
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

@thing(den=385, far=(8, 32, 150), cast=3)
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
    t.decal('text', 0, 0, .32, .14, .05, lines=['N Y C'], ink=None, raise_=.0022, on='barrel', d=(1, 0, 0)); t.decal('text', 0, 0, .27, .08, .03, lines=['1998'], ink=None, raise_=.0018, on='barrel'); t.decal('sign', -.1, 0, .36, .07, .05, d=(-1, 0, 0), img=lambda W, H: sticker(W, H, 5), on='barrel', turn=-12, seed=2)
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
@thing(den=228, far=(10, 40, 160), cast=7, uses='postbox vault')
def mail(t): postbox(t, '#20457c', False)
@thing(den=168, far=(10, 40, 160), cast=7, uses='postbox vault')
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
@thing(den=225, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag0(t): t.use('film', color='#0b0b0c', rough=.22, thin=.5); bagshape(t, 'skin', 3, wide=.82, long=.98, suck=.0005, bend=.12)
@thing(den=225, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag1(t): t.use('film', color='#0c0c0e', rough=.27, thin=.8); bagshape(t, 'skin', 8, wide=.86, long=.94, high=.44, r=.27, lumps=15, boxy=.55, suck=.00055, bend=.12)
@thing(den=225, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag2(t): t.use('bagged', seed=21, haze=.42, tone='#c3cbd0', rough=.16); bagshape(t, 'skin', 15, wide=.84, high=.50, r=.27, lumps=16, boxy=.45, suck=.0006, bend=.12)
@thing(den=230, far=(5, 18, 110), cast=3, fine=1, uses='skin bagshape closed')
def bag3(t): t.use('film', color='#cfd0cc', rough=.34, thin=.2, dirt=1.1); bagshape(t, 'skin', 27, wide=.60, long=.68, ears=.14, high=.36, r=.185, lumps=11, suck=.0005, bend=.12)
def tapes(t, x0, y0, z1, x1, y1, key):
    """Brown tape over the middle of a box and down its ends."""
    t.decal('fill', 0, 0, z1, .05, y1 - y0, d=(0, 0, 1), up=(0, 1, 0), col='#a8804e', rough=.22, hgt=1e-4, on=key); [t.decal('fill', 0, y, z1 - .04, .05, .08, d=(0, s, 0), col='#a8804e', rough=.22, hgt=1e-4, on=key) for y, s in ((y0, -1), (y1, 1))]
def marks(W, H, i=0, ink=(52, 40, 30)):
    """Printing on cartons: arrows, a glass, names nobody owns."""
    from PIL import Image, ImageDraw
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = ink + (235,); n = [('GREENFIELD FARMS', 'FRESH PRODUCE', 'anton'), ('LUCKY RIVER', 'NOODLES  12 x 400 g', 'bung'), ('ALBA', 'olive oil', 'dm'), ('NORTH STAR', 'PAPER CO.', 'montb'), ('PRONTO', 'tomatoes', 'pac'), ('KEYSTONE', 'BOTTLING', 'bebas')][i % 6]
    d.text((W * .5, H * .36), n[0], font=paint.font(n[2], H * .30 if len(n[0]) < 9 else H * .19), fill=c, anchor='mm'); d.text((W * .5, H * .62), n[1], font=paint.font('roadb', H * .11), fill=c, anchor='mm'); q = H * .11
    for x in (W * .1, W * .18): d.polygon([(x, H * .72), (x + q * .5, H * .82), (x + q * .2, H * .82), (x + q * .2, H * .95), (x - q * .2, H * .95), (x - q * .2, H * .82), (x - q * .5, H * .82)], fill=c)
    d.text((W * .72, H * .86), f'NET WT {12 + i * 5} LB', font=paint.font('road', H * .08), fill=c, anchor='mm'); return im
def cartonbox(t, key, w, d, h, i=0, color='#b48a5c', open_=False, damp=.25):
    """A cardboard box, long side along y."""
    t.use('carton', color=color, damp=damp, dirt=.5); t.box(key, -d / 2, -w / 2, 0, d / 2, w / 2, h, .004, 't' if not open_ else '')
    if not t.L:
        ink = [(52, 40, 30), (150, 40, 32), (30, 80, 60), (30, 50, 110)][i % 4]
        for x, s in ((d / 2, 1), (-d / 2, -1)): t.decal('sign', x, 0, h * .5, w * .8, h * .8, d=(s, 0, 0), img=lambda W, H: marks(W, H, i, ink), worn=.1, peel=0, thick=0, rough=.85, on=key)
        t.decal('sign', 0, w / 2, h * .55, d * .55, h * .4, d=(0, 1, 0), img=lambda W, H: label(W, H, i), worn=.1, on=key); tapes(t, -d / 2, -w / 2, h, d / 2, w / 2, key); t.decal('groove', 0, 0, h, .004, w * .98, d=(0, 0, 1), up=(0, 1, 0), wide=.0025, depth=.0015, r=0, on=key); t.decal('dent', d / 2, w * .3, h * .8, w * .3, h * .4, depth=.008, on=key)
def label(W, H, i=0):
    from PIL import Image, ImageDraw
    r = random.Random(i); im = Image.new('RGB', (W, H), '#f1efe8'); d = ImageDraw.Draw(im); x = W * .06
    while x < W * .94: b = r.uniform(.006, .02) * W; d.rectangle([x, H * .5, x + b, H * .9], fill='#151515'); x += b + r.uniform(.006, .02) * W
    for j in range(3): d.rectangle([W * .06, H * (.1 + .12 * j), W * r.uniform(.4, .9), H * (.15 + .12 * j)], fill='#3a3a3a')
    return im
@thing(den=230, far=(6, 24, 110), cast=3, uses='cartonbox tapes marks label')
def box0(t): cartonbox(t, 'c', .50, .36, .34, 0)
@thing(den=230, far=(6, 24, 110), cast=3, uses='cartonbox tapes marks label')
def box1(t): cartonbox(t, 'c', .42, .32, .24, 3, '#c2a377')
@thing(den=230, far=(6, 24, 110), cast=3, uses='cartonbox tapes marks label')
def box2(t): cartonbox(t, 'c', .60, .40, .20, 4, '#e0ddd2')
@thing(den=130, far=(6, 24, 110), cast=3, uses='marks tapes')
def bundle(t):
    """Boxes pressed flat and tied with string, standing on edge."""
    r = np.random.default_rng(5); n = t.q(9, 4, 1); x = -.13
    if t.L > 1: t.use('carton', damp=.8); t.box('b0', -.12, -.5, 0, .12, .5, .72, 0, 't'); return
    for i in range(n):
        th = r.uniform(.016, .034) * 9 / n; w, h = r.uniform(.80, 1.16), r.uniform(.56, .80); t.use('carton', color=['#b48a5c', '#a87d50', '#c4a274'][i % 3], damp=.8, dirt=.6)
        with t.at(x + th / 2, r.uniform(-.05, .05), 0, r.uniform(-2, 2), r.uniform(-3, 5), r.uniform(-1.5, 1.5)): t.box('b0' if i == n - 1 else f'b{1 + i % 2}', -th / 2, -w / 2, 0, th / 2, w / 2, h, .003, 't')
        x += th
    t.use('cloth', color='#d8d2bf', den=300)
    for y in (-.26, .22): t.tube('string', soft([(x + .012, y, .0), (x + .012, y + .01, .70), (-.14, y + .02, .74), (-.15, y + .01, .0)], .05, 3), .0028, 4)
    t.decal('sign', x, .02, .36, .8, .42, img=lambda W, H: marks(W, H, 5), worn=.35, peel=0, thick=0, rough=.85, on='b0'); t.decal('groove', x, .0, .34, .003, .8, wide=.004, depth=.002, r=0, on='b0'); t.decal('dent', x, -.3, .55, .3, .3, depth=.012, on='b0')
@thing(den=100, far=(7, 30, 130), cast=3)
def mattress(t):
    """An old mattress in a plastic cover, leaning on whatever is behind it (-x)."""
    m, n = t.q(9, 4, 2), t.q(13, 6, 3); r = np.random.default_rng(3); L = 1.90; H = .99; u, w = np.linspace(0, 1, n), np.linspace(0, 1, m); U, Wv = np.meshgrid(u, w); bend = .10 * np.sin(U * pi) * (1 - Wv); f = lambda s: np.stack([s * (.115 * (np.clip(1 - (2 * U - 1) ** 10, 0, 1) * np.clip(1 - (2 * Wv - 1) ** 10, 0, 1)) ** .5 + .004) + bend - .16 * (1 - Wv) ** 1.3, (U - .5) * L * (1 - .02 * np.sin(Wv * 3)), (1 - Wv) * H * (1 - .05 * np.sin(U * pi))], -1)
    t.use('bedding', den=170); t.sheet('front', f(1), L, H); t.sheet('back', f(-1), L, H, flip=True)
@paint.mat
def bedding(c, **k):
    """Quilted cloth with stains behind clear film."""
    import ray
    q = .16; u, w = c.s / q, c.t / q; d = np.minimum(np.abs((u + w) % 1 - .5), np.abs((u - w) % 1 - .5)); a = c.fbm(.3, 4, seed=1); st = paint.step(.18, .5, c.fbm(.28, 4, seed=2)); c.col[:] = paint.C('#cfc8b8') * (1 + .1 * a)[:, None]; c.mix(paint.step(.06, .0, d) * .35, paint.C('#8c8576')); c.mix(st * .45, paint.C('#8a6a3e')); c.hgt += .010 * np.sqrt(np.clip(d * 2, 0, 1)); f = c.fbm(.07, 5, (1, .5, 1), 3); g = paint.step(.35, .8, c.fbm(.03, 3, (1, .3, 1), 5)); c.hgt += .004 * f; c.mix(.25 + .35 * g, paint.C('#c9d0d2')); c.rough[:] = .2 + .12 * f; paint.grime(c, .9, .25)
@thing(den=200, far=(6, 24, 100), cast=3)
def crate(t):
    """Milk crate, upside down as a seat."""
    t.use('plastic', color='#2f5fa8', scuff=.7, fade=.4); w = .165; h = .28; p = lambda *a, **k: t.box(*a, **k); [p('top', -w, -w + i * .055, h - .012, w, -w + i * .055 + .018, h, .002, 't') for i in range(t.q(7, 0, 0))] if t.L < 1 else p('topf', -w, -w, h - .012, w, w, h, 0, 't')
    for s in (-1, 1):
        for z0, z1 in (((0, .03), (.10, .118), (.17, .188), (.245, h)) if t.L < 1 else ((0, h),)): p('side', s * w - .006, -w, z0, s * w + .006, w, z1, .002, 'tb' if t.L < 1 else ''); p('side', -w, s * w - .006, z0, w, s * w + .006, z1, .002, 'tb' if t.L < 1 else '')
        if t.L < 1: [p('up', a - .011, b - .011, 0, a + .011, b + .011, h - .004, .003, '') for a, b in ((s * w, w), (s * w, -w), (s * w, 0), (0, s * w))]
@thing(den=190, far=(6, 24, 100), cast=3)
def chair(t):
    """Office chair somebody has given up: tipped, one wheel gone."""
    with t.at(0, 0, .02, 0, 14, 6):
        t.use('cloth', color='#2c3440', dirt=1.4); q = rrect(.46, .46, .09, t.q(4, 2, 1)); t.prism('seat', q, .44, .52, .02, 'tb', smooth=60); t.use('plastic', color='#17181a', scuff=.8); t.tube('post', [(0, 0, .12), (0, 0, .44)], .026, t.q(10, 6, 4))
        for i in range(5):
            a = i / 5 * tau + .3; t.tube('leg', [(0, 0, .12), (.27 * math.cos(a), .27 * math.sin(a), .075)], .019, t.q(6, 4, 3), squash=.7)
            if i and t.L < 2: t.disc('wheel', .27 * math.cos(a), .27 * math.sin(a), .0, .026, t.q(10, 6), .05)
        with t.at(-.26, 0, .60, 0, -12): t.use('cloth', color='#2c3440', dirt=1.2); t.box('back', -.03, -.21, 0, .03, .21, .46, .022, 'tb'); t.use('plastic', color='#17181a'); t.box('bar', -.05, -.03, -.12, -.03, .03, .2, .004, 'tb')
@thing(den=230, far=(6, 24, 80), cast=3)
def umbrella(t):
    """Dead umbrella on its side: one panel torn off, a rib bent, the cloth lies flat where it touches the ground."""
    r = np.random.default_rng(2); n = 8; R = .50; a = unit(np.array([math.cos(.22), 0, math.sin(.22)])); u = np.array([0, 1., 0]); v = np.cross(a, u); phi = np.radians(r.uniform(52, 74, n)); phi[2] = 1.75; phi[5] = .72; phi[6] = .95; k = t.q(5, 3, 1); D = [u * math.cos(b) + v * math.sin(b) for b in np.arange(n) / n * tau]; tip = np.array([.12, 0, 0]); at = lambda d, p, q: tip + R * q * (math.sin(p * (.80 + .2 * q)) * d - math.cos(p * (.80 + .2 * q)) * a)
    G = [[at(unit(D[i % n] * (1 - f) + D[(i + 1) % n] * f), phi[i % n] * (1 - f) + phi[(i + 1) % n] * f, q * (1 - .16 * math.sin(f * pi) * q)) for i in range(n - 1) for f in ((0, .5) if t.L < 2 else (0,))] + [at(D[n - 1], phi[n - 1], q)] for q in np.linspace(.02, 1, k + 1)]; G = np.array(G); low = G[..., 2].min() * .55; G[..., 2] = np.maximum(G[..., 2] - low, .004 + .01 * r.random(G.shape[:2])); t.use('cloth', color='#17181c', rough=.55, dirt=1.2); t.sheet('cloth', G, 1.5, .5, two=True)
    if t.L > 1: return
    lift = lambda P: [(x, y, max(z - low, .006)) for x, y, z in P]; t.use('chrome', spots=.8); t.tube('stick', lift([tip + a * .06, tip - a * .30, tip - a * .62]), .0055, 5); [t.tube('rib', lift([at(D[i], phi[i], q) - a * .008 for q in (.02, .5, 1.05)]), .0022, 3) for i in range(n)]
    if t.L < 1: [t.tube('rib', lift([tip - a * .24, at(D[i], phi[i], .5) - a * .008]), .0018, 3) for i in range(n)]; t.lathe('hub', [(0, 0)], 0)
    t.use('plastic', color='#101012'); h = tip - a * .62; t.tube('hook', lift(curve([h, h - a * .06, h - a * .10 + u * .03, h - a * .06 + u * .07, h - a * .02 + u * .07], 8)), .010, t.q(6, 4))

# ---------------------------------------------------------------- lamps
def paper(t, R, z, a, w, h, img, on, worn=.35, **k):
    """Something stuck round a post of radius R at the angle a."""
    b = math.radians(a); t.decal('sign', R * math.cos(b), R * math.sin(b), z, w, h, d=(math.cos(b), math.sin(b), 0), img=img, worn=worn, on=on, deep=max(.03, R), **k)
def dirtypole(t, key, R, seed=0, n=7, z0=.9, z1=2.0):
    """What a post collects at the height of hands: stickers, notes, tape, tags."""
    r = random.Random(seed)
    for i in range(n):
        z, a = r.uniform(z0, z1), r.uniform(0, 360); k = r.random()
        if k < .55: s = r.uniform(.05, .09); paper(t, R(z), z, a, s * r.uniform(.8, 1.3), s, lambda W, H, q=r.randrange(40): sticker(W, H, q), key, r.uniform(.1, .7), turn=r.uniform(-14, 14), seed=i)
        elif k < .75: paper(t, R(z), z, a, min(.20, R(z) * 2.6), min(.27, R(z) * 3.4), lambda W, H, q=r.randrange(6): paint.flyer(W, H, q), key, r.uniform(.2, .8), turn=r.uniform(-4, 4), seed=i, rough=.8)
        elif k < .9: t.decal('fill', R(z) * math.cos(a), R(z) * math.sin(a), z, .12, r.uniform(.03, .05), d=(math.cos(a), math.sin(a), 0), col='#c9c6b8', rough=.5, a=.5, on=key, deep=R(z))
        else: t.decal('tagline', R(z) * math.cos(a), R(z) * math.sin(a), z, min(.22, R(z) * 3), .12, d=(math.cos(a), math.sin(a), 0), seed=i, ink=r.choice(['#0c0c0e', '#d8d8d2', '#2a4a8c', '#a3262a']), on=key, deep=R(z))
def polebase(t, W0, W1, H, R, n=8):
    """Cast foot with eight sides, a door and its bolts; the ground plate below. Its upper rim lies against the shaft, R: how thick that is."""
    o = lambda w: [(w / 2 / math.cos(pi / 8) * math.cos(a), w / 2 / math.cos(pi / 8) * math.sin(a)) for a in (np.arange(8) + .5) / 8 * tau]; t.lathe('foot', soft([(W0 / 2 * 1.10, 0), (W0 / 2 * 1.10, .035), (W0 / 2, .05), (W0 / 2 * .96, H * .55), (W1 / 2 * 1.15, H * .86), (W1 / 2 * 1.12, H * .93), (R(H) * .955, H + .01)], .02, t.q(2, 1, 1)) if t.L < 2 else [(W0 / 2, 0), (W0 / 2 * .96, H * .55), (R(H) * .955, H + .01)], t.q(24, 12, 6), sharp=30)
    t.decal('groove', W0 / 2 * .97, 0, H * .36, W0 * .52, H * .44, wide=.004, on='foot'); t.decal('rivets', W0 / 2 * .97, 0, H * .36, W0 * .44, H * .40, nx=2, ny=2, r=.008, on='foot'); [t.bolt(W0 / 2 * 1.02 * math.cos(a), W0 / 2 * 1.02 * math.sin(a), .036, (0, 0, 1), .013, .018) for a in (.785, 2.356, 3.927, 5.498)]
@thing(den=102, far=(16, 70, 420), cast=15, tall=1)
def lamp(t):
    """The usual lamp of the avenues: eight sided steel pole, 9.1 m, a bent arm, flat LED head at x 2.74."""
    t.use('galv', bright=.95, wear=.18, dull=.9, dirt=1, tint=1); R = lambda z: .104 - .046 * z / 9.14; polebase(t, .40, .24, .56, R); n = 8
    t.lathe('shaft', [(R(z), z) for z in ((.52, 9.14) if t.L else (.52, 3.2, 9.14))], n if t.L < 2 else 5, 22.5, 382.5, sharp=30); t.lathe('cap', [(R(9.14) * 1.2, 9.10), (R(9.14) * 1.2, 9.17), (0, 9.20)], t.q(8, 6, 0)); dirtypole(t, 'shaft', R, 3, 9, .85, 2.1)
    A = curve([(.05, 0, 8.78), (.7, 0, 9.02), (1.6, 0, 9.13), (2.46, 0, 9.12)], t.q(9, 4, 2)); t.tube('arm', A, np.linspace(.040, .028, len(A)), t.q(8, 5, 3)); t.tube('stay', [(.05, 0, 9.0), (1.0, 0, 9.085)], .014, t.q(5, 3, 0)); 
    for z in (8.76, 9.02): t.lathe('clamp', [(R(z) * 1.08, z - .05), (R(z) * 1.25, z - .045), (R(z) * 1.25, z + .045), (R(z) * 1.08, z + .05)], t.q(10, 6, 0))
    t.use('alu', bright=.85, dirt=1.4, den=200); o = [(2.40, -.05), (2.52, -.155), (2.98, -.165), (3.08, -.10), (3.08, .10), (2.98, .165), (2.52, .155), (2.40, .05)]; t.prism('head', o, 9.065, 9.155, .014, 'tb' if t.L < 2 else 't')
    if t.L < 2: t.lathe('eye', [(.042, 9.15), (.042, 9.20), (.030, 9.215), (0, 9.215)], t.q(10, 6)); t.L < 1 and [t.box('rib', x, -.12, 9.15, x + .012, .12, 9.172, .002, 't') for x in np.arange(2.60, 2.94, .045)]
    t.use('lamp', color='#f3ecd8', glow=1, den=170); t.prism('led', [(2.56, -.12), (2.96, -.125), (2.96, .125), (2.56, .12)], 9.055, 9.066, 0, 'b', sides=False); t.decal('slots', 2.76, 0, 9.055, .38, .22, d=(0, 0, -1), up=(1, 0, 0), nx=6, ny=8, share=.72, r=.3, col='#fffaf0', depth=0, on='led')
@thing(den=115, far=(14, 60, 420), cast=15, tall=1)
def crook(t):
    """Bishop's crook, black, with the bell shaped lantern at x 1.25."""
    n = t.q(24, 12, 6); t.use('enamel', color='#161918', gloss=.30, wear=.22, thick=1, rust=1, dirt=.8); S = lambda p, r: soft(p, r, t.q(2, 1, 1)); full = [(.265, 0), (.265, .05), (.225, .075), (.215, .16), (.228, .185), (.205, .23), (.190, .62), (.205, .66), (.205, .69), (.150, .74), (.128, .92), (.142, .95), (.142, .98), (.105, 1.02)]
    t.lathe('foot', S(full, .012) if t.L < 2 else [(.26, 0), (.21, .2), (.2, .68), (.11, 1.02)], n, sharp=50); t.decal('leaves', 0, 0, .42, 9, .34, n=8, depth=.010, on='foot', deep=9); t.decal('flute', 0, 0, .83, 9, .16, n=16, depth=.005, on='foot', deep=9)
    R = lambda z: .098 - .042 * (z - 1) / 4.6; t.lathe('shaft', [(R(z), z) for z in np.linspace(1.0, 5.62, t.q(3, 2, 2))], n, sharp=60); t.decal('flute', 0, 0, 3.3, 9, 4.7, n=16, depth=.0045, z0=1.05, z1=5.5, on='shaft', deep=9); dirtypole(t, 'shaft', R, 9, 6, 1.1, 2.1)
    if t.L < 2:
        for z, r in ((2.9, .098), (4.6, .085), (5.60, .088)): t.lathe('ring', S([(R(z) * .95, z - .05), (r, z - .035), (r * .9, z - .012), (r * 1.08, z), (r * .9, z + .012), (r, z + .035), (R(z) * .95, z + .05)], .006) if t.L < 1 else [(R(z) * .95, z - .05), (r, z - .02), (r, z + .02), (R(z) * .95, z + .05)], n)
    c = lambda a: (.60 - .62 * math.cos(math.radians(a)), 0, 5.86 + .74 * math.sin(math.radians(a))); P = np.array([(0, 0, 5.6)] + [c(a) for a in np.linspace(0, 180, t.q(17, 8, 5))]); P[1:, 0] = (P[1:, 0] + .02) * 1.25 / 1.24; t.tube('arc', P, np.linspace(.052, .030, len(P)), t.q(10, 6, 4))
    if t.L < 2:  # the scrolls inside the crook
        spir = lambda x, z, r, a0, turn, m: [(x + r * (1 - .78 * q) * math.cos(a0 + turn * q), 0, z + r * (1 - .78 * q) * math.sin(a0 + turn * q)) for q in np.linspace(0, 1, m)]
        t.tube('scroll', spir(.40, 5.94, .36, 3.3, -7.6, t.q(26, 13)), np.linspace(.024, .010, t.q(26, 13)), t.q(7, 4)); t.tube('scroll2', spir(-.13, 5.66, .13, -.2, 7.4, t.q(18, 9)), np.linspace(.016, .007, t.q(18, 9)), t.q(6, 4)); t.tube('scroll2', spir(.86, 6.22, .17, .9, -7.2, t.q(18, 9)), np.linspace(.016, .007, t.q(18, 9)), t.q(6, 4)); t.lathe('ball', [(0, 5.72), (.03, 5.75), (0, 5.78)], 0)
    with t.at(1.25, 0, 0):  # hood, neck, glass
        t.lathe('hood', S([(.030, 5.92), (.052, 5.88), (.045, 5.83), (.075, 5.80), (.092, 5.74), (.086, 5.70), (.150, 5.63), (.215, 5.54), (.232, 5.47), (.226, 5.44)][::-1], .012) if t.L < 2 else [(.23, 5.44), (.21, 5.55), (.08, 5.72), (.04, 5.92)], n, sharp=60); t.use('shade', color='#0b0b0a'); t.lathe('in', [(.10, 5.60), (.222, 5.442)], t.q(16, 10, 0))
        t.use('lamp', color='#f6e8c8', glow=1, rough=.12, den=220); t.lathe('bowl', S([(0, 5.20), (.10, 5.215), (.170, 5.28), (.200, 5.37), (.198, 5.45)], .03) if t.L < 2 else [(0, 5.2), (.17, 5.28), (.2, 5.45)], n, sharp=70); t.decal('flute', 0, 0, 5.33, 9, .3, n=28, depth=.0035, sharp=0, on='bowl', deep=9)
@thing(den=135, far=(16, 60, 320), cast=7, tall=1)
def parklamp(t):
    """Lamp of the parks: fluted iron post, 3.4 m, glass acorn on top."""
    n = t.q(20, 10, 6); S = lambda p, r: soft(p, r, t.q(2, 1, 1)); t.use('enamel', color='#1c211e', gloss=.32, wear=.2, thick=1, rust=1); t.lathe('foot', S([(.21, 0), (.21, .04), (.18, .06), (.165, .30), (.175, .33), (.120, .42), (.085, .62), (.095, .65), (.062, .70)], .012) if t.L < 2 else [(.2, 0), (.17, .32), (.06, .7)], n, sharp=50); t.decal('leaves', 0, 0, .18, 9, .22, n=8, depth=.008, on='foot', deep=9)
    t.lathe('shaft', [(.058, .68), (.043, 2.72)], n, sharp=60); t.decal('flute', 0, 0, 1.7, 9, 2.1, n=12, depth=.0035, on='shaft', deep=9); t.lathe('crown', S([(.043, 2.68), (.070, 2.72), (.050, 2.76), (.045, 2.84), (.105, 2.94), (.135, 2.97), (.135, 3.0), (.110, 3.01)], .01) if t.L < 2 else [(.043, 2.7), (.13, 3.0)], n)
    t.use('lamp', color='#f4ead2', glow=1, rough=.15, den=220); t.lathe('acorn', S([(.108, 3.0), (.175, 3.12), (.185, 3.24), (.150, 3.36), (.105, 3.40)], .05) if t.L < 2 else [(.11, 3.0), (.185, 3.2), (.1, 3.4)], n, sharp=70); t.decal('flute', 0, 0, 3.2, 9, .5, n=24, depth=.003, sharp=0, on='acorn', deep=9)
    t.use('enamel', color='#1c211e', gloss=.32, wear=.2); t.lathe('cap', S([(.112, 3.39), (.118, 3.41), (.090, 3.47), (.040, 3.52), (.022, 3.56), (.028, 3.59), (0, 3.64)], .01) if t.L < 2 else [(.115, 3.4), (0, 3.6)], n)
# ---------------------------------------------------------------- traffic signals
def pushbutton(t, R, z=1.05, a=90):
    with t.at(0, 0, z, a):
        t.use('enamel', color='#c98f12', gloss=.4, wear=.4, den=420); t.box('pbox', R - .004, -.055, -.075, R + .052, .055, .075, .008, 'tb', r0=0); t.use('alu', den=420, dirt=.4)
        with t.at(R + .052, 0, 0, 0, 90): t.lathe('knob', [(.028, 0), (.028, .012), (.020, .018), (0, .018)], t.q(12, 6, 0))
        t.use('galv', den=420)
        with t.at(R + .008, 0, .20): t.plate('psign', rrect(.128, .205, .01, t.q(3, 1, 1)), .002); t.decal('sign', 0, 0, 0, .125, .20, worn=.2, peel=0, on='psign', img=lambda W, H: paint.words([('PUSH BUTTON', 1, 'road', (15, 15, 15)), ('TO CROSS', 1, 'road', (15, 15, 15)), ('STREET', 1, 'road', (15, 15, 15)), ('', .4), ('WAIT FOR', .8, 'road', (15, 15, 15)), ('WALK', 1.3, 'roadb', (20, 110, 60)), ('SIGNAL', .8, 'road', (15, 15, 15))], W, H, back=(240, 240, 236)))
def signalpole(t, arm):
    H = 6.4 if arm else 4.15; R0, R1 = (.108, .076) if arm else (.074, .060); R = lambda z: R0 + (R1 - R0) * z / H; t.use('galv', bright=.9, wear=.24, dull=1, dirt=1.2, tint=1); polebase(t, .47 if arm else .40, R0 * 2.3, .60, R); n = t.q(16, 8, 5); t.lathe('shaft', [(R(z), z) for z in ((.55, H) if t.L else (.55, 2.4, H))], n); t.lathe('cap', [(R1 * 1.12, H - .03), (R1 * 1.15, H + .02), (0, H + .06)], t.q(12, 6, 0)); dirtypole(t, 'shaft', R, 21 + arm, 12, .8, 2.15)
    if t.L < 2:
        pushbutton(t, R(1.05)); t.use('galv', bright=.8, tint=1)
        for z in (2.86, 3.84):  # the arms that hold the head at x .22
            t.tube('hold', [(R(z) * .6, 0, z), (.215, 0, z), (.215, 0, z + (.05 if z < 3.3 else -.05))], .017, t.q(8, 5)); t.lathe('band', [(R(z) * 1.02, z - .03), (R(z) + .010, z - .025), (R(z) + .010, z + .025), (R(z) * 1.02, z + .03)], t.q(14, 8))
        t.use('rubber', dirt=.5); t.tube('wire', curve([(R(3.9), .02, 3.95), (.13, .05, 4.02), (.19, .02, 3.93), (.2, 0, 3.88)], 8), .007, t.q(5, 3))
    if arm:
        P = np.array([(0, -.06, 5.60), (0, -1.2, 5.74), (0, -3.2, 5.84), (0, -5.55, 5.88)]); A = curve(P, t.q(9, 5, 3)); t.use('galv', bright=.9, wear=.2, dull=1, tint=1); t.tube('arm', A, np.linspace(.055, .032, len(A)), t.q(10, 6, 3)); t.tube('tie', [(0, -.03, 6.28), (0, -3.6, 5.90)], .011, t.q(5, 3, 0)); t.lathe('band2', [(R(5.6) * 1.02, 5.50), (R(5.6) + .016, 5.51), (R(5.6) + .016, 5.69), (R(5.6) * 1.02, 5.70)], t.q(14, 8, 0))
        if t.L < 2:
            for y in (-5.25, -2.9): t.box('hang', -.045, y - .035, 5.40, .045, y + .035, 5.95, .006, 'tb'); t.box('hang2', .0, y - .025, 5.84, .10, y + .025, 5.88, .004, 'tb')
            t.use('rubber', dirt=.4); t.tube('cable', curve([(.03, -.1, 5.66), (.05, -1.6, 5.70), (.05, -2.8, 5.76), (.05, -4.2, 5.79), (.05, -5.2, 5.84)], 12), .009, 3)
@thing(den=118, far=(16, 70, 380), cast=15, tall=1, uses='signalpole pushbutton polebase dirtypole paper')
def signal0(t): signalpole(t, 0)
@thing(den=95, far=(16, 70, 380), cast=15, tall=1, uses='signalpole pushbutton polebase dirtypole paper')
def signal1(t): signalpole(t, 1)
@thing(den=197, far=(26, 90, 420), cast=7, ground=False)
def head(t):
    """Three lights in yellow boxes, middle at 0, looking along +x; the lit lamp is a thing of its own."""
    Y = dict(color='#c98a0a', gloss=.40, wear=.16, dirt=.7, foot=0, fade=.25, base=('#3b3a36', .6, 0))
    for i in range(3):
        z = .36 * (1 - i); t.use('enamel', **Y)
        if t.L > 1: continue
        t.box('box', -.105, -.168, z - .175, .078, .168, z + .175, .022, 'tb', r0=.022); t.box('door', .072, -.160, z - .168, .094, .160, z + .168, .010, '')
        with t.at(.094, 0, z, 0, 90): t.lathe('visor', [(.152, 0), (.156, .10), (.150, .20)], t.q(18, 9), 38, 322); t.use('shade', color='#0a0a0a', rough=.7); t.lathe('vin', [(.149, .199), (.151, 0)], t.q(18, 9), 38, 322); t.lathe('plate', [(.24, .001), (.148, .001)][::1], t.q(4, 4), 45, 405, sharp=1) if t.L < 1 else None
        with t.at(.094, 0, z, 0, 90): t.use('plastic', color=['#4a1310', '#5a4410', '#123f2c'][i], rough=.18, scuff=0, dirt=.5, foot=0); t.lathe(f'lens{i}', [(.150, .002), (.10, .014), (0, .022)], t.q(16, 8), sharp=80)
        if t.L < 1: t.use('enamel', **Y); t.box('hinge', .06, .165, z + .08, .10, .180, z + .13, .003, 'tb'); t.box('hinge', .06, .165, z - .13, .10, .180, z - .08, .003, 'tb'); t.use('galv', den=500); t.bolt(.088, -.172, z + .1, (0, -1, 0), .010, .016); t.bolt(.088, -.172, z - .1, (0, -1, 0), .010, .016)
    if t.L < 2: t.use('enamel', **Y); t.lathe('top', [(.034, .53), (.034, .565), (.022, .575), (0, .575)], t.q(10, 6)); t.lathe('top', [(0, -.575), (.022, -.575), (.034, -.565), (.034, -.53)], t.q(10, 6))
    else: t.box('boxf', -.105, -.168, -.535, .09, .168, .535, 0, 'tb'); t.use('shade', color='#0a0a0a'); [t.card('eyef', .28, .28, False, .092, 0, .36 * (1 - i) - .14) for i in range(3)]
@thing(den=185, far=(26, 90, 420), cast=3, ground=False)
def walkbox(t):
    """Housing of the walk signal; its face is at x .104."""
    t.use('plastic', color='#1a1b1b', rough=.45, scuff=.4, foot=0, dirt=.8); t.box('box', -.10, -.225, -.225, .085, .225, .225, .02 if t.L < 2 else 0, 'tb', r0=.02)
    if t.L < 2:
        t.box('door', .08, -.215, -.215, .100, .215, .215, .008, 'tb')
        with t.at(.1, 0, 0): t.sweep('hood', [(0, -.212, -.14), (0, -.212, .205), (0, .212, .205), (0, .212, -.14)], [(-.002, 0), (.002, 0), (.002, .14), (-.002, .14)], up=(1, 0, 0), caps=False)
        t.use('galv', den=300); t.tube('hold', [(-.09, 0, .10), (-.17, 0, .10)], .016, t.q(8, 5)); t.tube('hold', [(-.09, 0, -.10), (-.17, 0, -.10)], .016, t.q(8, 5))
    t.use('shade', color='#070707', rough=.35, den=330); t.card('face', .40, .40, False, .1012, 0, -.20)
