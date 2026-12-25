"""Bins, benches, guards, tubs with green, kiosks, shelters, boxes and houses for papers. +x looks at the roadway; benches, news boxes and bins of houses look along +x."""
import math, random
import numpy as np
import paint, pics
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
from street import bolts, chain, circle, sticker, bottle, cup, heap, cartonbox, marks, tapes, label
from PIL import Image, ImageDraw
SIDE = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])  # an outline (x, z) pulled along y: use with prism(z0=-y1, z1=-y0)
def pull(t, key, line, y0, y1, r=.004, caps='tb', **k):
    """A body from its outline seen from the side, (x, z)."""
    with t.at(SIDE): t.prism(key, line, -y1, -y0, r, caps, **k)
S = lambda t, p, r=.008: soft(p, r, t.q(2, 1, 1))
# ---------------------------------------------------------------- bins
@paint.mat
def staves(c, color='#26483a', n=4, inner='#0d0f0f', **k):
    """Upright flat bars with dark between them, painted for where they are too fine to be built."""
    u = (c.s / c.w * n) % 1; m = paint.step(.30, .36, np.abs(u - .5)); paint.enamel(c, color, wear=.25, dirt=1); c.mix(m, paint.C(inner), .8, 0, -.008); c.wear *= 1 - m
@thing(den=250, far=(9, 34, 140), cast=3, uses='S', tint=1)
def better(t):
    """The new basket: a cone of flat green bars on a concrete foot, a ring for a lid; 94 cm."""
    n = t.q(26, 14, 8); t.use('stone', color='#8a867d', dirt=1.2); t.lathe('foot', S(t, [(.262, 0), (.272, .012), (.272, .062), (.262, .075), (.23, .078)]), n); t.use('plastic', color='#101212', rough=.6, dirt=1, tint=0, den=80); t.lathe('liner', [(.236, .075), (.286, .845)], t.q(20, 12, 0))
    G = dict(color='#26483a', gloss=.42, wear=.34, rust=1, tint=1)
    if t.L < 1:
        t.use('enamel', **G); m = 26
        for i in range(m):
            a = i / m * 360
            with t.at(0, 0, 0, a, 0, 0):
                with t.at(.256, 0, .070, 0, 3.7): t.prism('bar', [(-.003, -.0115), (.003, -.0115), (.003, .0115), (-.003, .0115)], 0, .785, .0015, '')
        for z, r in ((.30, .275), (.60, .294)): t.lathe('band', [(r - .006, z), (r - .002, z), (r - .002, z + .025), (r - .006, z + .025)], n)
    else: t.use('staves', n=4, tint=1); [t.lathe('wall', [(.257, .07), (.307, .85)], t.q(2, 2, 1), i * 45, i * 45 + 45) for i in range(8)]
    t.use('enamel', **G); t.lathe('ring', S(t, [(.305, .835), (.322, .845), (.332, .868), (.330, .915), (.312, .940), (.262, .947), (.236, .938), (.232, .900), (.236, .86)], .012) if t.L < 2 else [(.31, .84), (.33, .9), (.25, .945), (.235, .88)], n, sharp=60)
    if t.L < 1: t.box('hinge', -.355, -.045, .845, -.318, .045, .905, .006, 'tb'); t.use('galv', den=500); t.bolt(-.355, .03, .875, (-1, 0, 0), .008, .008); t.bolt(-.355, -.03, .875, (-1, 0, 0), .008, .008)
    t.use('bagged', seed=3, haze=.6, den=200); t.lathe('film', [(.225, .90), (.24, .70)][::-1], t.q(16, 8, 0)); heap(t, .232, .80, .075, 5, 7); t.decal('text', .325, 0, .888, .20, .034, lines=['NYC  LITTER ONLY'], ink='#dfe4dc', worn=.25, on='ring', deep=.05); t.decal('sign', .2, .235, .882, .055, .042, d=(.65, .76, 0), img=lambda W, H: sticker(W, H, 8), on='ring', turn=8, deep=.05)
def _belly(W, H): return paint.words([('TRASH', 1.5, 'anton', (240, 244, 240)), ('the sun presses it', .6, 'popb', (240, 244, 240)), ('so we come less often', .6, 'popb', (240, 244, 240))], W, H, back=(24, 96, 62))
@thing(den=135, far=(9, 34, 140), cast=7, uses='_belly pull', tint=1)
def belly(t):
    """Bin with a press inside and a solar roof; its mouth looks at the sidewalk (-x)."""
    t.use('enamel', color='#1c4433', gloss=.36, wear=.3, rust=.7, base=('#8c8f90', .5, 1), dirt=1.2); pull(t, 'body', [(-.33, .05), (.33, .05), (.33, 1.20), (.22, 1.27), (-.25, 1.27), (-.33, 1.19)], -.32, .32, .010, 'tb' if t.L < 2 else 'tb', share=True); t.use('plastic', color='#151616'); t.box('skirt', -.30, -.30, 0, .30, .30, .06, .003, '')
    if t.L < 2:
        with t.at(-.335, 0, 0, 180): t.use('enamel', color='#16382a', gloss=.4, wear=.35, base=('#8c8f90', .5, 1)); t.box('flap', -.004, -.235, .86, .022, .235, 1.09, .012, 'tb'); t.use('inox', dirt=.6); t.tube('grip', [(.02, -.12, .93), (.055, -.12, .93), (.055, .12, .93), (.02, .12, .93)], .008, t.q(6, 4))
    t.use('plastic', color='#0d1424', rough=.10, scuff=.2, grain=0, dirt=1); t.prism('sun', rect(.44, .56, -.015), 1.262, 1.276, 0, 't', sides=False); d = (-1, 0, 0); t.decal('sign', -.33, 0, .46, .44, .36, d=d, img=_belly, on='body', worn=.25); t.decal('groove', -.33, 0, .46, .56, .72, d=d, on='body'); [t.decal('sign', 0, s * .32, .72, .42, .40, d=(0, s, 0), img=lambda W, H, q=s: pics.cover(W, H, 41 + q), on='body', worn=.3) for s in (-1, 1)]; t.decal('tagline', .33, 0, .62, .5, .28, seed=71, ink='#d9dad6', pen=.013, spray=.6, on='body')
    for i in range(5): t.decal('fill', -.015, -.22 + i * .11, 1.277, .43, .003, d=(0, 0, 1), up=(0, 1, 0), col='#98a2b4', metal=1, rough=.4, on='sun')
def cartbin(t, col, lid, h=1.0):
    """Bin on wheels, 58 by 66 cm; the lid opens to +x."""
    P = lambda k: [(-.27 * k - .01, -.255 * k), (.29 * k, -.255 * k), (.29 * k, .255 * k), (-.27 * k - .01, .255 * k)]; t.use('plastic', color=col, scuff=.9, dirt=1.4, tint=1); a, b = np.array(P(.80)), np.array(P(1)); z0, z1 = .05, h - .07; n = len(a)
    N = []; F = []; X = []; U = []; per = 0
    for i in range(4):
        p, q, r, s = a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]; e = unit(np.r_[q - p, 0]); w = np.linalg.norm(r - s); u = np.array([*(s - p), z1 - z0]); nn = unit(np.cross(e, u)); k = len(X); d = (w - np.linalg.norm(q - p)) / 2; X += [(*p, z0), (*q, z0), (*r, z1), (*s, z1)]; N += [nn] * 4; U += [(per + d, z1 - z0), (per + w - d, z1 - z0), (per + w, 0), (per, 0)]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]; per += w
    t.add('body', X, N, U, F, per, z1 - z0); t.decal('text', .27, 0, .62, .30, .11, lines=['1 4 8'], ink='#e9e7de', font_='roadb', on='body', worn=.3, deep=.08); t.decal('tagline', 0, .235, .5, .34, .14, d=(0, 1, 0), seed=81, ink='#cfd0c8', on='body', deep=.08); t.decal('sign', .1, -.235, .66, .14, .12, d=(0, -1, 0), img=lambda W, H: sticker(W, H, 11), on='body', deep=.08, turn=6)
    t.box('rim', -.30, -.275, h - .085, .315, .275, h - .055, .006, 'tb' if t.L < 2 else ''); t.use('plastic', color=lid, scuff=.8, dirt=1.6, tint=1 if lid == col else 0); pull(t, 'lid', S(t, [(-.31, h - .055), (.33, h - .055), (.33, h - .04), (.18, h), (-.25, h + .012), (-.31, h - .02)], .03), -.285, .285, .008, 'tb', smooth=40, share=True)
    if t.L < 2:
        t.tube('bar', [(-.355, -.22, h - .075), (-.355, .22, h - .075)], .014, t.q(8, 5)); [t.box('arm', -.36, y - .015, h - .09, -.29, y + .015, h - .06, .004, 'tb') for y in (-.22, .22)]
        t.use('rubber', dirt=1)
        for y in (-.25, .20):
            with t.at(-.25, y + .05, .10, 0, 0, 90): t.lathe('wheel', S(t, [(.0, 0), (.085, .0), (.10, .01), (.10, .045), (.085, .055), (0, .055)], .005), t.q(14, 8), sharp=50)
@thing(den=135, far=(7, 28, 120), cast=3, uses='cartbin pull S')
def bin0(t): cartbin(t, '#4a4d4e', '#4a4d4e')
@thing(den=150, far=(7, 28, 120), cast=3, uses='S')
def bin1(t):
    """Round grey barrel with a flat lid that never sits straight, the house number in white paint."""
    n = t.q(22, 12, 7); t.use('plastic', color='#7c8082', scuff=.9, dirt=1.4, tint=1); t.lathe('body', S(t, [(.200, 0), (.212, .012), (.240, .55), (.252, .60), (.252, .66), (.243, .67)], .008) if t.L < 2 else [(.2, 0), (.25, .66)], n, sharp=50); t.decal('text', .235, 0, .36, .22, .15, lines=['2 1 7'], ink='#f0efe9', font_='mono', worn=.35, on='body', deep=.2)
    if t.L < 2: [t.box('grip', -.045, s * .262 - .018, .52, .045, s * .262 + .018, .58, .008, 'tb') for s in (-1, 1)]
    with t.at(.015, .01, .672, 20, 4, 0): t.lathe('lid', S(t, [(.262, -.012), (.272, -.006), (.270, .012), (.245, .022), (.20, .030), (.06, .040), (0, .040)], .008) if t.L < 2 else [(.27, -.01), (.25, .02), (0, .04)], n, sharp=60); t.L < 2 and t.box('knob', -.07, -.014, .038, .07, .014, .062, .006, 'tb')
@paint.mat
def ribbed(c, n=22, bright=.85, **k): x = np.arctan2(c.P[:, 1], c.P[:, 0]) / 6.2832 * n % 1; q = .5 + .5 * np.cos(x * 6.2832); paint.galv(c, bright, .3, 1.2, .3, .8); c.hgt += .006 * q; c.wear = np.maximum(c.wear, paint.step(.8, 1, q) * .5); c.ao = c.ao * (.72 + .28 * q)
@thing(den=170, far=(7, 28, 120), cast=3, uses='S')
def bin2(t):
    """The old tin barrel: ribbed zinc, dented, its lid chained to the handle."""
    n = t.q(22, 12, 7); t.use('ribbed'); t.lathe('body', [(.205, .02), (.232, .62)], n); t.use('galv', bright=.85, dull=.8, wear=.4, dirt=1.2); t.lathe('rim', S(t, [(.205, 0), (.214, .005), (.214, .025), (.206, .032)], .004), t.q(22, 12, 0)); t.lathe('rim2', S(t, [(.231, .61), (.242, .618), (.242, .634), (.231, .640)], .004), t.q(22, 12, 0)); t.decal('dent', .21, .06, .33, .22, .26, depth=.02, on='body', deep=.1); t.decal('text', .225, -.02, .40, .20, .12, lines=['No 9'], ink='#a3221c', font_='pop', worn=.45, on='body', deep=.2)
    with t.at(-.02, .015, .64, 0, -5, 3): t.lathe('lid', S(t, [(.246, -.03), (.256, -.028), (.256, .006), (.235, .016), (.19, .040), (.08, .060), (0, .062)], .008) if t.L < 2 else [(.25, -.02), (.23, .02), (0, .06)], n, sharp=60); t.L < 2 and t.tube('grip', [(-.05, 0, .058), (-.045, 0, .088), (.045, 0, .088), (.05, 0, .058)], .006, t.q(6, 4))
    if t.L < 2: [t.tube('ear', [(-.05, s * .228, .50), (-.045, s * .262, .50), (.045, s * .262, .50), (.05, s * .228, .50)], .006, t.q(6, 4)) for s in (-1, 1)]
    if t.L < 1: chain(t, curve([(.0, .262, .50), (.05, .285, .42), (.09, .275, .50), (.08, .25, .645)], 12), .018, .0030)
# ---------------------------------------------------------------- benches
@paint.mat
def slotted(c, nx=1, ny=9, share=.45, bright=1, **k):
    """Steel sheet with long slots one can see through (layer cut)."""
    paint.inox(c, 'x', .92 * bright, .30, 0, .8, .0, 1.2); gx, gy = c.w / nx, c.h / ny; u, v = np.abs((c.s % gx) - gx / 2), np.abs((c.t % gy) - gy / 2); r = gy * share / 2; e = np.hypot(np.maximum(u - (gx / 2 - r * 2.2), 0), v) - r; c.alpha[:] = paint.step(-c.px * .5, c.px * .5, e); c.wear = np.maximum(c.wear, paint.step(.006, .001, e) * .6)
def cityseat(t, back):
    """2.1 m, three seats of slotted steel in a frame of flat bars, seat 44 cm high; looks along +x."""
    P = [(.225, .415), (.232, .432), (.215, .444), (-.13, .436), (-.17, .444)] + ([(-.198, .475), (-.255, .80), (-.262, .815)] if back else [(-.215, .44), (-.225, .42)]); P = soft(P, .02, t.q(2, 1, 0)) if t.L < 2 else [P[0], P[2], P[4]] + ([P[-1]] if back else [])
    n = len(P); w = .685; t.use('slotted', layer='cut', ny=17 if back else 9, nx=1); l = np.r_[0, np.cumsum([math.dist(a, b) for a, b in zip(P, P[1:])])]
    for i in range(3): y0 = -1.045 + i * .7; G = np.array([[(x, y0 + (w if j else 0), z) for j in range(2)] for x, z in P[::-1]]); m, k = G.shape[:2]; t.sheet('seat', G, w, l[-1], two=False)
    t.use('inox', bright=.72, rough=.34, dirt=1.1, foot=.25)
    for y in (-1.05, -.352, .352, 1.05):
        if t.L < 2: t.sweep('frame', [(x, y, z - .006) for x, z in P], [(-.012, -.020), (.012, -.020), (.012, 0), (-.012, 0)], up=(0, 0, 1) if not back else (.6, 0, 1), caps=True)
        if abs(y) > 1 or t.L < 2:
            if abs(y) > 1: t.box('leg', .10, y - .022, .012, .145, y + .022, .43, .004, ''); t.box('leg', -.16, y - .022, .012, -.115, y + .022, .43, .004, ''); t.box('shoe', -.20, y - .032, 0, .19, y + .032, .014, .003, 't'); t.bolt(.17, y, .014, (0, 0, 1), .009, .010); t.bolt(-.18, y, .014, (0, 0, 1), .009, .010)
            if t.L < 2: t.tube('arm', soft([(.17, y, .44), (.17, y, .60), (-.13, y, .60), (-.16, y, .45)], .05, t.q(3, 1)), .011, t.q(6, 4), squash=1)
    if back: t.L < 2 and t.box('plate', .0, -.10, .0, .0, -.10, .0) if 0 else None
@thing(den=190, far=(8, 32, 140), cast=3, uses='cityseat')
def bench(t): cityseat(t, True)
@thing(den=190, far=(8, 32, 140), cast=3, uses='cityseat')
def benchlow(t): cityseat(t, False)
@thing(den=165, far=(9, 36, 200), cast=3)
def parkbench(t):
    """Bench of the parks since the fair of 1939: slats of hard wood, hoops of steel as arm rests; 2.36 m, looks along +x."""
    t.use('timber', along='y', color='#5b4630', grey=.45, paint='#33483a', peel=.75, dirt=1, tint=1); L = 1.175; q = t.q(1, 1, 0)
    def slat(i, x, z, a, w=.082, th=.034):
        with t.at(x, 0, z, 0, a): t.box(f'slat{i % 3}', -w / 2, -L, -th, w / 2, L, 0, .005, 't' if t.L else 'tb')
    if t.L < 2: [slat(i, -.125 + i * .095, .405 + i * .006, -3) for i in range(5)]; [slat(i + 1, -.228 - i * .022, .545 + i * .098, 77) for i in range(4)]
    else: slat(0, .06, .41, -3, .46, .03); slat(1, -.27, .70, 77, .38, .03)
    t.use('enamel', color='#191c1a', gloss=.34, wear=.4, thick=1, rust=1)
    for y in (-1.14, -.36, .36, 1.14) if t.L < 2 else (-1.14, 1.14):
        a = np.linspace(0, tau, t.q(18, 9, 6) + 1); t.tube('hoop', [(.045 + .19 * math.cos(b), y, .605 + .19 * math.sin(b)) for b in a], .0145, t.q(7, 4, 3)); t.tube('leg', curve([(.28, y, 0), (.245, y, .10), (.225, y, .28), (.23, y, .385)], t.q(4, 2, 1)), .017, t.q(7, 4, 3)); t.tube('leg2', curve([(-.33, y, 0), (-.27, y, .14), (-.205, y, .38), (-.235, y, .58), (-.315, y, .90)], t.q(6, 3, 2)), .017, t.q(7, 4, 3))
        if t.L < 2: t.tube('bar', [(-.20, y, .375), (.27, y, .392)], .014, t.q(6, 4))
# ---------------------------------------------------------------- green
@thing(den=300, far=(7, 28, 110), cast=1)
def guard(t):
    """Low iron fence on three sides of a tree bed, 46 cm; the side of the curb is open. 1.40 by 2.66 m."""
    X, Y = .70, 1.33; t.use('enamel', color='#1a1d1b', gloss=.36, wear=.35, rust=1, tint=1, den=300)
    def panel(a, b, n):
        a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b - a); u = (b - a) / l; m = max(1, round(l / .665))
        for i in range(m):
            p, q = a + u * l * i / m, a + u * l * (i + 1) / m; h = math.degrees(math.atan2(-(q - p)[0], (q - p)[1]))
            if t.L > 0 or 1:
                t.use('grille', layer='cut', tint=1)
                with t.at(*(p + q) / 2, .05, h): t.card('grille', l / m, .37, False)
                t.use('enamel', color='#1a1d1b', gloss=.36, wear=.35, rust=1, tint=1)
        if t.L < 2: [t.box('rail', *((0, 0, 0, 0, 0, 0))) if 0 else t.sweep('rail', [(*a, z), (*b, z)], rect(.012, .026), caps=False) for z in (.08, .40)]
    panel((X, Y), (-X, Y), 0); panel((-X, Y), (-X, -Y), 0); panel((-X, -Y), (X, -Y), 0)
    for x, y in ((X, Y), (-X, Y), (-X, 0), (-X, -Y), (X, -Y)):
        t.box('post', x - .014, y - .014, 0, x + .014, y + .014, .445, .003, '')
        if t.L < 1: t.lathe('ball', S(t, [(0, .44), (.018, .442), (.022, .462), (.014, .478), (0, .482)], .008), 8)
@paint.mat
def grille(c, color='#1a1d1b', **k):
    """Thin upright bars with a row of rings on top (layer cut)."""
    paint.enamel(c, color, .36, .35, dirt=1); p = c.w / 7; u = np.abs((c.s + p / 2) % p - p / 2); r = p * .36; q = np.hypot((c.s % p) - p / 2, c.t - .055) - r; m = np.maximum(paint.step(.0058, .0044, u) * (c.t > .0), paint.step(.0052, .0038, np.abs(q))); m = np.maximum(m, paint.step(.006, .005, np.abs(c.t - .115))); c.alpha[:] = m
@thing(den=170, far=(8, 32, 140), cast=3)
def planter0(t):
    """Tub of pale concrete with clipped box in it."""
    n = t.q(22, 12, 7); t.use('stone', color='#a39d90', dirt=1.2, tint=1); t.lathe('tub', S(t, [(.27, 0), (.285, .01), (.365, .40), (.385, .42), (.385, .48), (.365, .49), (.33, .48), (.325, .42)], .01) if t.L < 2 else [(.27, 0), (.38, .44), (.34, .47)], n, sharp=45); t.use('shade', color='#241a12'); t.lathe('soil', [(0, .0)], 0); t.decal('sign', .33, 0, .25, .10, .08, img=lambda W, H: sticker(W, H, 22), on='tub', turn=-10, deep=.09); t.decal('drip', .32, .1, .3, .10, .25, on='tub', deep=.1)
    green(t, .47, .36, .30, ('#2f4a24', '#3d5a2a', '#24381c', '#4c6a34'), 3, False, '#17200f')
def green(t, z, R, H, cols, seed, needle, dark):
    """A bush: a dark lumpy body and leaves standing out of it."""
    r = np.random.default_rng(seed); m, k = t.q(6, 4, 3), t.q(14, 9, 6); th = np.linspace(pi, .0, m + 1); a = np.linspace(0, tau, k + 1); rad = 1 + r.uniform(-.10, .10, (m + 1, k + 1)); rad[:, -1] = rad[:, 0]; G = np.stack([rad * R * np.sin(th)[:, None] * np.cos(a), rad * R * np.sin(th)[:, None] * np.sin(a), z + H * .95 + rad * H * np.cos(th)[:, None] * -1 * -1], -1)
    img = lambda W, H2: pics.leafage(W, H2, seed, 1100 if not needle else 2600, .055, cols, needle, dark); t.use('print_', rough=.6, den=150, img=img, dirt=.4); t.sheet('leaf', G[::-1], 1.0, .62, close=True)
    if t.L > 1: return
    t.use('print_', layer='cut', rough=.55, den=230, dirt=.2, img=lambda W, H2: pics.leafage(W, H2, seed + 5, 150, .085 if not needle else .12, cols, needle, None, .16))
    for i in range(t.q(26, 11)):
        b, e = i * 2.4, math.asin(-.55 + 1.5 * (i + .5) / t.q(26, 11)) if -.55 + 1.5 * (i + .5) / t.q(26, 11) < 1 else 1.4; d = np.array([math.cos(b) * math.cos(e), math.sin(b) * math.cos(e), math.sin(e)]); p = np.array([0, 0, z + H * .95]) + d * [R * .93, R * .93, H * .93]
        with t.at(*p, math.degrees(b) + r.uniform(-25, 25), 90 - math.degrees(e) * .0 - 90 + r.uniform(-25, 25) - math.degrees(e), r.uniform(0, 360)): t.card('tuft', .24, .24, False, 0, 0, -.12)
@thing(den=170, far=(8, 32, 150), cast=3, uses='green')
def planter1(t):
    """Tall square tub, dark, with a small cone of fir and a string of lights nobody has lit."""
    a, b = .19, .23; t.use('enamel', color='#23262a', gloss=.5, wear=.35, rust=.5, tint=1, dirt=1.2)
    with t.at(np.eye(4)): t.lathe('tub', S(t, [(a * 1.36, 0), (a * 1.36, .02), (b * 1.36, .60), (b * 1.45, .61), (b * 1.45, .65), (b * 1.30, .655), (b * 1.28, .60)], .006) if t.L < 2 else [(a * 1.36, 0), (b * 1.45, .63), (b * 1.2, .62)], 4, 45, 405, sharp=20)
    r = np.random.default_rng(7); img = lambda W, H: pics.leafage(W, H, 9, 2600, .06, ('#24401e', '#2f5226', '#1c3016', '#3f6a34'), True, '#0e160b'); t.use('print_', rough=.6, den=150, img=img, dirt=.3); n = t.q(12, 8, 5); t.lathe('cone', [(.10, .62), (.225, .72), (.17, 1.0), (.09, 1.35), (0, 1.62)], n, sharp=80)
    if t.L < 2:
        t.use('print_', layer='cut', rough=.55, den=210, dirt=.2, img=lambda W, H: pics.leafage(W, H, 14, 420, .13, ('#24401e', '#2f5226', '#3f6a34'), True, None, .14)); m = t.q(30, 13)
        for i in range(m): q = (i + .5) / m; z = .74 + .84 * q ** 1.1; R = .235 * (1 - q) + .02; b2 = i * 2.4; t.L < 9 and _tuft(t, R * math.cos(b2), R * math.sin(b2), z, math.degrees(b2) + r.uniform(-20, 20), r.uniform(-30, 5), .24 * (1 - .45 * q))
def _tuft(t, x, y, z, h, tip, s):
    with t.at(x, y, z, h, tip): t.card('tuft', s, s, False, 0, 0, -s / 2)
@thing(den=230, far=(8, 32, 130), cast=3, uses='S')
def bollard(t):
    """Heavy steel post before the doors of towers, 95 cm."""
    n = t.q(18, 10, 6); t.use('inox', dirt=1, foot=.25, rough=.28); t.lathe('body', S(t, [(.108, 0), (.108, .90), (.100, .935), (.07, .952), (0, .956)], .012) if t.L < 2 else [(.108, 0), (.105, .92), (0, .95)], n, sharp=60); t.L < 2 and t.lathe('ring', S(t, [(.135, 0), (.135, .012), (.110, .022)], .004), n); t.decal('groove', .1, 0, .82, 9, .05, on='body', wide=.004, deep=9)
# ---------------------------------------------------------------- the kiosk with the screens
@thing(den=135, far=(12, 45, 200), cast=7, uses='_tablet')
def link(t):
    """Kiosk of the free telephones, 2.9 m by 88 by 28 cm. The screens (69 by 150 cm from 1.23 m up) are panes of their own at x +-.148; tablet and buttons on the narrow side at -y."""
    t.use('inox', bright=.62, rough=.36, dirt=1.1, foot=.3); t.box('foot', -.16, -.47, 0, .16, .47, .05, .006, 't'); D, W = .137, .44; t.use('alu', bright=.8, rough=.38, dirt=.8)
    for s in (-1, 1): t.box('edge', -D, s * W - .008 if s < 0 else s * W - .012, .05, D, s * W + .012 if s < 0 else s * W + .008, 2.90, .005, 't')
    t.use('plastic', color='#0b0c0e', rough=.12, scuff=.35, grain=0, dirt=1.1, foot=.5); t.box('glass', -D + .006, -W + .01, .05, D - .006, W - .01, 2.885, .003, 't'); t.use('lamp', color='#6fa8e8', glow=1); t.L < 2 and [t.box('strip', x - .002, -W + .02, 2.868, x + .002, W - .02, 2.880, 0, '') for x in (-D + .004, D - .004)]
    for x, s in ((D - .006, 1), (-D + .006, -1)):
        d = (s, 0, 0); t.decal('groove', x, 0, 1.98, .72, 1.53, d=d, wide=.004, r=.01, on='glass', col='#2a2c30'); t.decal('text', x, 0, .82, .50, .07, d=d, lines=['free calls  free wifi'], ink='#c9ced6', font_='pop', worn=.12, on='glass'); t.decal('sign', x, .27 * s, .55, .10, .09, d=d, img=lambda w, h, q=s: sticker(w, h, 14 + q), on='glass', turn=9 * s); t.decal('scratches', x, 0, .8, .8, .9, d=d, n=16, col='#8a8e94', on='glass', seed=3 + s); t.decal('tagline', x, -.12 * s, .42, .42, .18, d=d, seed=90 + s, ink='#d8dade', pen=.01, on='glass')
    with t.at(0, -W - .008, 0, -90):
        if t.L < 2: t.use('inox', dirt=.7, rough=.28, den=230); t.box('board', -.004, -.095, .82, .014, .095, 1.52, .006, '')
        t.decal('sign', .014, 0, 1.375, .155, .235, img=_tablet, on='board', peel=0, worn=.05, rough=.12); t.decal('groove', .014, 0, 1.375, .165, .245, wide=.003, on='board'); t.decal('slots', .014, 0, 1.215, .13, .035, nx=11, ny=3, share=.5, r=1, on='board'); t.decal('fill', .014, .0, 1.12, .062, .062, r=.031, col='#b81a1a', rough=.3, hgt=.004, on='board'); t.decal('text', .014, 0, 1.12, .05, .02, lines=['911'], ink='#ffffff', on='board'); t.decal('text', .014, 0, 1.068, .11, .018, lines=['EMERGENCY'], ink='#22262a', on='board')
        [t.decal('fill', .014, -.045 + (i % 3) * .045, .985 - (i // 3) * .030, .034, .021, r=.004, col='#c5c9cc', metal=1, rough=.3, hgt=.002, on='board') for i in range(6)]; t.decal('fill', .014, -.04, .872, .03, .014, r=.002, col='#050506', hgt=-.004, on='board'); t.decal('fill', .014, .02, .872, .03, .014, r=.002, col='#050506', hgt=-.004, on='board')
def _tablet(W, H): im, d, w, h = pics.canvas(W, H, '#1c3f78'); pics.fit(d, 'maps', w * .5, h * .2, w * .7, h * .13, 'popb', '#ffffff'); [d.rounded_rectangle([w * (.08 + .3 * (i % 3)), h * (.36 + .2 * (i // 3)), w * (.32 + .3 * (i % 3)), h * (.52 + .2 * (i // 3))], w * .03, fill=['#f4b82a', '#3aa86a', '#e8553a', '#4a90e2', '#8a5ad8', '#f0f0ee', '#2fb0b8', '#e86a9a', '#b8c0c8'][i]) for i in range(9)]; return pics.done(im, W, H)
# ---------------------------------------------------------------- bus shelter
def _route(W, H):
    im, d, w, h = pics.canvas(W, H, '#eef0ee'); d.rectangle([0, 0, w, h * .13], fill='#1b4f9c'); pics.fit(d, 'Bus stop  routes and times', w / 2, h * .065, w * .9, h * .07, 'road', '#ffffff'); r = random.Random(4)
    for k, c in enumerate(('#c8232c', '#1b4f9c', '#2c7d4a')): P = [(w * (.12 + .28 * k), h * .2)]; [P.append((P[-1][0] + w * r.uniform(-.06, .09), P[-1][1] + h * .1)) for _ in range(5)]; d.line(P, fill=c, width=int(w * .014)); [d.ellipse([x - w * .012, y - w * .012, x + w * .012, y + w * .012], fill='#ffffff', outline=c, width=3) for x, y in P]
    for j in range(16): [d.rectangle([w * (.08 + .22 * i), h * (.76 + .0135 * j), w * (.08 + .22 * i + r.uniform(.08, .16)), h * (.767 + .0135 * j)], fill='#3a3c40') for i in range(4)]
    return pics.done(im, W, H)
@thing(den=105, far=(13, 46, 230), cast=7, uses='_route')
def shelter(t):
    """Bus shelter, 4.27 by 1.52 by 2.72 m: glass at the back and at one end (+y), a lit case with two posters at the other (panes of their own at y -2.1315 and -1.9985), a bench for four."""
    L, D, H, xb = 4.27, 1.52, 2.72, -.41; t.use('inox', bright=.66, rough=.33, dirt=1, foot=.3)
    for y in (-1.30, .42, 2.05):
        t.prism('post', rrect(.085, .085, .012, t.q(2, 1, 1), xb, y), .0, H - .14, .002, ''); t.L < 2 and t.box('shoe', xb - .075, y - .075, 0, xb + .075, y + .075, .014, .003, 't')
    if t.L < 2: t.prism('post', rrect(.06, .06, .010, t.q(2, 1), .50, 2.08), 0, H - .14, .002, ''); [t.box('rail', xb - .018, y0, z, xb + .018, y1, z + .035, .004, '') for z in (.20, 2.30) for y0, y1 in ((-1.26, .38), (.46, 2.01))]; [t.box('rail2', xb + .04, 2.062, z, .47, 2.098, z + .035, .004, '') for z in (.20, 2.30)]
    # roof: a flat box of steel with a rim, glass strips in it, leaves and dirt on top
    t.use('inox', bright=.7, rough=.36, dirt=1.2, foot=0); [t.box(f'rim{i % 2}', *b, .004, 'b') for i, b in enumerate(((D / 2 - .05, -L / 2, H - .19, D / 2, L / 2, H), (-D / 2, -L / 2, H - .19, -D / 2 + .05, L / 2, H), (-D / 2 + .05, -L / 2, H - .19, D / 2 - .05, -L / 2 + .05, H), (-D / 2 + .05, L / 2 - .05, H - .19, D / 2 - .05, L / 2, H)))]
    t.use('roofed', den=70); t.prism('top', rect(D - .10, L - .10), H - .07, H - .045, 0, 't', sides=False); t.use('enamel', color='#c9cccb', gloss=.4, wear=.05, foot=0, den=50); t.prism('ceiling', rect(D - .10, L - .10), H - .11, H - .08, 0, 'b', sides=False)
    t.use('lamp', color='#fff4e2', glow=1, den=40); t.box('tube', -.04, -1.75, H - .128, .04, 1.75, H - .108, 0, 'b'); t.decal('text', D / 2, .3, H - .095, 2.0, .10, lines=['BUS   free wifi inside'], ink='#22262a', font_='road', worn=.1, on='rim0')
    # the case
    t.use('enamel', color='#2a2d30', gloss=.42, wear=.22, base=('#8c8f90', .5, 1), dirt=1.2, foot=.3, den=78); t.box('case', -.60, -2.128, .16, .64, -2.002, 2.44, .012, 'tb' if t.L < 2 else 't'); t.L < 2 and [t.box('caseleg', x - .05, -2.10, 0, x + .05, -2.03, .17, .004, '') for x in (-.42, .46)]
    t.use('shade', color='#0a0b0c', rough=.2); [t.card('dark', 1.08, 2.06, False, 0, 0, 0) for _ in ()]
    # panes, scratched by everybody who waited here
    t.use('glass', layer='clear', scratches=2.2, alpha=.10, dirt=1.1, foot=.0, den=85)
    for y0, y1 in ((-1.25, .37), (.47, 2.0)):
        with t.at(xb, (y0 + y1) / 2, .235): t.card('pane', y1 - y0, 2.06, False)
    with t.at(.03, 2.08, .235, 90): t.card('pane2', .86, 2.06, False)
    if t.L < 2:
        t.use('enamel', color='#d7dad9', gloss=.4, wear=.1, den=60)
        with t.at(xb + .012, 1.60, 1.05): t.plate('map', rect(.56, .96, 0, .48), .008, back=None)
        t.decal('sign', xb + .016, 1.60, 1.53, .53, .92, img=_route, on='map', worn=.12, peel=0, rough=.15)
    t.decal('sign', 0, -.3, 1.4, .001, .001, img=lambda W, H: sticker(W, H, 1), on='none')
    # the bench
    t.use('inox', bright=.8, rough=.30, dirt=.9, along='y')
    if t.L < 2:
        for i in range(4): t.box('seat', -.30, -.76 + i * .62, .42, .12, -.24 + i * .62, .455, .010, 'tb')
        t.box('beam', -.12, -.80, .37, -.06, 1.66, .42, .004, 'b'); [t.box('stilt', -.12, y - .03, 0, -.06, y + .03, .375, .004, '') for y in (-.55, .45, 1.4)]; [t.tube('divide', soft([(.08, y, .44), (.08, y, .60), (-.26, y, .60), (-.26, y, .44)], .04, t.q(3, 1)), .010, t.q(6, 4)) for y in (-.19, .43, 1.05)]
    else: t.box('seat', -.30, -.76, .42, .12, 1.62, .455, 0, 't')
@paint.mat
def roofed(c, **k):
    """Flat roof nobody sweeps: glass gone grey, puddle rings, leaves, a plastic bag."""
    a = c.fbm(.5, 5, seed=1); b = c.fbm(.06, 4, seed=2); c.col[:] = np.array([.10, .105, .10]) * (1 + .3 * a)[:, None]; c.rough[:] = .55 + .2 * b; m = paint.step(-.1, .6, a + .4 * b); c.mix(m * .75, paint.C('#6d6455') * .8, .95); d1, _, i = c.cells(.10, seed=5); l = (i > .58) * paint.step(.030, .024, d1 * (1 + .4 * b)); c.mix(l, paint.C('#7a5426') * (.6 + .6 * (i[:, None] * 7 % 1)), .8, 0, .002)
# ---------------------------------------------------------------- newspapers
def _nameplate(W, H, i):
    P = [((168, 32, 28), (246, 239, 226), 'CITY|WEEKLY', 'free every Wednesday', 'dm'), ((29, 74, 146), (255, 255, 255), 'The|Borough|Post', 'news of all five', 'play'), ((31, 107, 70), (255, 244, 200), 'HOMES', 'rent and buy - FREE', 'arch'), ((211, 160, 23), (27, 27, 28), 'JOBS', 'hiring now - take one', 'anton'), ((28, 29, 32), (232, 230, 223), 'after|dark', 'music  film  stage', 'syne'), ((217, 214, 205), (179, 52, 31), 'LA|ESQUINA', 'gratis  todos los jueves', 'abril')][i]
    L = P[2].split('|'); im = paint.words([(s, 1 if len(s) > 3 else .6, P[4], P[1]) for s in L] + [(P[3], .28, 'pop', P[1])], W, H, back=P[0], pad=.09); return im
def _window(W, H, i): im = Image.new('RGB', (int(W), int(H)), '#16171a'); f = pics.paperfront(W * .84, W * .84 * 1.25, i); im.paste(f, (int(W * .08), int(H * .08))); im = im.crop((0, 0, int(W), int(H))); a = np.asarray(im, np.float32) * (.95 if i != 3 else .16); y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]]; g = np.clip(1 - np.abs((x + y * .6) / W - .45) * 6, 0, 1) * 40; return Image.fromarray(np.clip(a + g[..., None], 0, 255).astype(np.uint8))
NEWS = ['#a8201c', '#1d4a92', '#1f6b46', '#d3a017', '#1c1d20', '#d9d6cd']
def newsbox(t, i):
    """Box for papers, 45 by 41 cm, 1.17 m, its window at +x: sheet steel on a post, or plastic standing on the ground."""
    c = NEWS[i]; steel = i % 2 == 0; Y = .225
    if steel: t.use('enamel', color=c, gloss=.36, wear=.45, thick=.5, rust=1, foot=.4, old=('#c9c6bc',), dirt=1.1); o = [(-.2, .34), (.198, .34), (.198, .84), (.128, 1.14), (.08, 1.165), (-.2, 1.165)]
    else: t.use('plastic', color=c, scuff=1, fade=.5, dirt=1.4, foot=.4); o = [(-.21, .03), (.205, .03), (.198, .84), (.128, 1.14), (.03, 1.2), (-.12, 1.2), (-.21, 1.12)]
    pull(t, 'body', o if steel or t.L > 1 else S(t, o, .02), -Y, Y, .008, 'tb', share=True, smooth=25)
    for s in (-1, 1): d = (0, s, 0); t.decal('text', 0, s * Y, .62, .30, .09, d=d, lines=[_word(i)], font_='roadb', ink='#e9e6da' if i not in (3, 5) else '#22211f', worn=.35, on='body'); t.decal('tagline', .02, s * Y, .90 if s > 0 else .48, .30, .16, d=d, seed=100 + i * 3 + s, ink='#101014' if i in (3, 5, 0) else '#dcdcd6', pen=.009, spray=.5, on='body'); t.decal('sign', -.08, s * Y, .76, .10, .09, d=d, img=lambda w, h, q=i * 4 + s: sticker(w, h, q + 1), on='body', turn=s * 11, worn=.4)
    t.decal('sign', -.21 if not steel else -.2, 0, .74, .30, .34, d=(-1, 0, 0), img=lambda w, h: paint.flyer(w, h, i), on='body', worn=.6, rough=.8)
    if steel:
        t.use('steel', color='#3a3b3d') if t.L > 1 else t.use('enamel', color='#1d1e20', gloss=.5, wear=.6, rust=1, foot=.4); t.box('post', -.065, -.065, .02, .065, .065, .35, .004, ''); t.box('foot', -.18, -.18, 0, .18, .18, .022, .005, 't')
        if t.L < 1: [t.bolt(x, y, .022, (0, 0, 1), .011, .012) for x in (-.14, .14) for y in (-.14, .14)]
    if t.L < 2:
        with t.at(.1995 if steel else .2067, 0, 0, 0, -.5 if not steel else 0): t.use('print_', rough=.42, den=190, img=lambda W, H: _nameplate(W, H, i), dirt=.9); t.plate('front', rect(.41, .44, 0, .60), .003, back=None)
        t.decal('sign', .2, -.12, .46, .09, .08, img=lambda w, h: sticker(w, h, i * 6 + 3), on='front', turn=-13, worn=.3, deep=.05); t.decal('tagline', .2, .05, .43, .26, .1, seed=120 + i, ink='#101014' if i in (3, 5, 0) else '#e2e2dc', pen=.007, on='front', deep=.05); t.decal('scratches', .2, 0, .6, .38, .42, n=14, on='front', col='#b9b4a8', deep=.05, seed=i); t.decal('rusty', .2, .16, .40, .12, .06, on='front', k=.8, deep=.05) if steel else None
        a = math.degrees(math.atan2(.07, .30))
        with t.at(.1655, 0, .99, 0, -a): t.use('print_', rough=.10, den=190, img=lambda W, H: _window(W, H, i), dirt=.8); t.plate('window', rect(.39, .285), .004, back=None); t.decal('scratches', 0, 0, 0, .38, .28, n=22, on='window', col='#c9ccc8', deep=.03, seed=9 + i); t.use('galv' if steel else 'plastic', **(dict(bright=.8, den=250) if steel else dict(color='#17181a', den=250))); t.tube('grip', [(.004, -.09, -.150), (.032, -.085, -.154), (.032, .085, -.154), (.004, .09, -.150)], .007, t.q(6, 4))
def _word(i): return ['NEWS', 'THE POST', 'HOMES', 'JOBS', 'after dark', 'LA ESQUINA'][i]
def _news(i):
    def d(t): newsbox(t, i)
    d.__name__ = f'news{i}'; return thing(den=115, far=(7, 28, 140), cast=3, uses='newsbox _word _nameplate _window')(d)
@thing(den=95, far=(12, 45, 210), cast=7)
def newsstand(t):
    """Stand for papers and sweets, 3.05 by 1.52 by 2.74 m: glass and steel to the road, open to the sidewalk (-x) above a counter; the man stands inside at x .16."""
    W, D, H = 3.05, 1.52, 2.74; t.use('stone', color='#8d887e', den=55); t.box('foot', -D / 2, -W / 2, 0, D / 2, W / 2, .18, .006, 't'); t.use('enamel', color='#33383b', gloss=.4, wear=.25, base=('#8c8f90', .5, 1), dirt=1.1, foot=.4, den=50)
    for x in (-D / 2 + .05, D / 2 - .05):
        for y in (-W / 2 + .05, W / 2 - .05): t.box('post', x - .05, y - .05, .18, x + .05, y + .05, H - .30, .005, '')
    t.box('back', D / 2 - .07, -W / 2 + .1, .18, D / 2 - .02, W / 2 - .1, H - .30, .003, 'b' if 0 else ''); [t.box('side', -D / 2 + .1, s * (W / 2 - .045) - .02, .18, D / 2 - .1, s * (W / 2 - .045) + .02, H - .30, .003, '') for s in (-1, 1)]
    t.use('print_', rough=.12, img=lambda w, h: pics.covers(w, h, 5, 3, 7, back='#17181a'), den=90, dirt=.6)
    with t.at(D / 2 - .018, 0, .42): t.plate('case', rect(2.5, 1.45, 0, .725), .006, back=None, edge=False)
    # what the walls are lined with inside
    t.use('print_', rough=.4, img=lambda w, h: pics.packets(w, h, 5, 3), den=90, dirt=.2)
    with t.at(D / 2 - .10, 0, .95, 180): t.card('goods', 2.78, 1.42, False)
    t.use('print_', rough=.4, img=lambda w, h: pics.packets(w, h, 5, 8), den=90, dirt=.2)
    for s in (-1, 1):
        with t.at(.05, s * (W / 2 - .075), .95, -90 * s): t.card('goods2', 1.24, 1.42, False)
    # roof with its lit band
    t.use('inox', bright=.7, rough=.34, dirt=1.2, foot=0, den=45); t.box('roof', -D / 2 - .42, -W / 2 - .06, H - .30, D / 2 + .10, W / 2 + .06, H, .012, 'tb'); t.use('print_', rough=.3, glow=1, den=90, img=lambda w, h: paint.words(['NEWS   CANDY   COLD DRINKS   GUM   UMBRELLAS'], w, h, (255, 255, 255), (30, 66, 130), 'roadb', .14))
    with t.at(-D / 2 - .425, 0, H - .275, 180): t.card('band', 2.95, .25, False)
    t.use('lamp', color='#fff4dc', glow=1, den=40); t.box('tube', -.45, -1.2, H - .325, -.37, 1.2, H - .298, 0, 'b')
    # the counter: steps with papers and covers before it, sweets on top
    t.use('enamel', color='#2b2f31', gloss=.5, wear=.4, dirt=1, den=45); t.box('desk', -D / 2 + .02, -W / 2 + .10, .18, -D / 2 + .40, W / 2 - .10, .92, .004, ''); t.use('inox', dirt=.6, rough=.3); t.box('top', -D / 2 - .06, -W / 2 + .08, .92, -D / 2 + .44, W / 2 - .08, .955, .006, 'tb')
    t.use('print_', rough=.35, img=lambda w, h: pics.covers(w, h, 11, 2, 2), den=125, dirt=.4)
    with t.at(-D / 2 - .035, 0, .22, 180, -8): t.card('rack', 2.80, .66, False)
    if t.L > 1: return
    r = random.Random(3); t.use('print_', rough=.6, den=160, img=lambda w, h: pics.paperfront(w, h, 1), dirt=.2)
    for i in range(5): y = -1.22 + i * .34; t.box(f'pile{i % 2}', -D / 2 - .04, y - .14, .955, -D / 2 + .20, y + .14, .955 + r.uniform(.05, .13), .003, 't')
    t.use('print_', rough=.3, den=130, img=lambda w, h: pics.packets(w, h, 1, 12, '#3a2a20', (.7, 1)), dirt=.1)
    for i in range(3):
        with t.at(-D / 2 + .16, .55 + i * .36, .955, 180, -28): t.card('sweets', .34, .17, False)
    t.L < 1 and [t.at and _jar(t, -D / 2 + .34, .42 + i * .14) for i in range(3)]
def _jar(t, x, y):
    with t.at(x, y, .955): t.use('plastic', color='#c8502a', rough=.2, den=200, dirt=.1); t.lathe('@jar', [(.045, 0), (.05, .01), (.05, .12), (.04, .135)], t.q(9, 5)); t.use('plastic', color='#e8e4da', den=200); t.lathe('@jarlid', [(.044, .13), (.044, .155), (0, .157)], t.q(9, 5))
for _i in range(6): globals()[f'news{_i}'] = _news(_i)
