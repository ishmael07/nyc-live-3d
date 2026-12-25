"""Trade on the sidewalk: carts, stands, tables, boards, goods before the shops. +x looks at the roadway; who sells looks at the walk (-x)."""
import math, random
import numpy as np
import paint, pics
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
from street import sticker, cartonbox, bottle, cup, bolts, tapes, marks, label
from PIL import Image, ImageDraw
S = lambda t, p, r=.008: p if t.L > 0 and r < .013 else soft(p, r, t.q(2, 1, 1)) # small roundings are in the picture
def show(t, key, x, y, z, h, w, hh, img, tip=0, two=False, **k):
    """A picture standing at x, y, z (foot), looking along h degrees."""
    t.use('print_', img=img, **{'rough': .3, 'den': 130, **k})
    with t.at(x, y, z, h, tip): t.card(key, w, hh, two)
def parasol(t, x, y, z0, z1, R, cols, n=8, band=.14, words=None):
    """Umbrella of a cart: pole, eight ribs, panels in two colours with a hem that moves."""
    m = t.q(3, 2, 1); t.use('galv', bright=.8, wear=.15, den=120); t.tube('pole', [(x, y, z0), (x, y, z1 + .03)], .018, t.q(8, 5, 3)); t.use('cloth', color=cols[0], den=70)
    for i in range(n):
        a, b = i / n * tau, (i + 1) / n * tau; t.use('cloth', color=cols[i % len(cols)], den=70); G = []
        for j in range(m + 1): u = 1 - j / m * .97; z = z1 - (.30 * u ** 1.7 + .10 * u) * R; G.append([(x + R * u * math.cos(a + (b - a) * v) * (1 - .035 * math.sin(v * pi) * u), y + R * u * math.sin(a + (b - a) * v) * (1 - .035 * math.sin(v * pi) * u), z - .03 * math.sin(v * pi) * u * R) for v in ((0, .5, 1) if t.L < 2 else (0, 1))])
        t.sheet(f'pan{i % len(cols)}', np.array(G[::-1]), R * .74, R, two=True); e = np.array(G[0]); t.L < 2 and t.sheet(f'hem{i % len(cols)}', np.array([e, e - (0, 0, band)]), R * .74, band, two=True)
        if t.L < 1: t.use('galv', bright=.7, wear=.1, den=100); p = np.array(G[0][0]); t.tube('rib', [(x, y, z1 - .02), p + (0, 0, -.012)], .004, 4)
def sauce(t, x, y, z, c):
    with t.at(x, y, z): t.use('plastic', color=c, rough=.3, den=170, dirt=.3); t.lathe(f'@sauce{c[1:]}', [(0, 0), (.032, 0), (.034, .13), (.02, .155), (.006, .20), (0, .20)], t.q(9, 5))
def gas(t, x, y, z=0, c='#d9d8d2'):
    n = t.q(14, 8, 5); t.use('enamel', color=c, wear=.7, thick=1, dirt=1.2, den=110)
    with t.at(x, y, z): t.lathe('@gas', S(t, [(.10, 0), (.10, .03), (.148, .06), (.150, .31), (.10, .38), (.03, .395), (0, .395)], .02), n); t.L < 1 and t.lathe('@gasr', [(.09, .37), (.095, .37), (.095, .46), (.09, .46)], 12, 60, 330)
@paint.mat
def quilt(c, p=.11, **k):
    """Steel sheet pressed into diamonds, as every silver cart has it."""
    paint.inox(c, 'z', .85, .22, .4, 1, .3); u, v = (c.s + c.t) / p % 1, (c.s - c.t) / p % 1; q = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); c.hgt += .012 * np.sqrt(np.clip(q * 2, 0, 1)); c.ao *= .8 + .2 * paint.step(0, .12, q)
@paint.mat
def fried(c, **k):
    """A hot plate with rice, meat and onions on it."""
    paint.steel(c, '#1b1917'); c.rough[:] = .42; a = c.fbm(.10, 4, seed=3); d, _, i = c.cells(.022, seed=5); m = paint.step(.0, .25, a); col = np.where((c.s / c.w < .45)[:, None], paint.C('#c8822e'), np.where((c.s / c.w < .72)[:, None], paint.C('#6e3a1c'), paint.C('#d9c48a'))) * (.55 + .8 * i)[:, None]; c.mix(m, col, .5, 0, .010 * (1 - np.clip(d / .012, 0, 1)))
def _halal(W, H): return pics.menu(W, H, 'HALAL FOOD  GYRO  CHICKEN & RICE', pics=0, items=('CHICKEN', 'LAMB', 'FISH', 'FALAFEL', 'COLD DRINKS'), back='#f3c70f', ink='#c3121a')
def _dishes(W, H): return pics.menu(W, H, 'CHICKEN & LAMB OVER RICE', pics=7, back='#b9141b', ink='#ffd61f', items=('CHICKEN OVER RICE', 'LAMB OVER RICE', 'MIX PLATTER', 'GYRO', 'FALAFEL', 'FISH & FRIES', 'PHILLY'))
@thing(den=95, far=(13, 48, 220), cast=23, uses='show parasol sauce gas _halal _dishes')
def halal(t):
    """Cart with a hot plate, 2.9 by 1.35 m; the cook stands inside at x -.12 on a floor of .27, people buy at x -1.3."""
    Y, xa, xb = 1.42, -.64, .60; t.use('quilt'); t.box('body', xa, -Y, .24, xb, Y, .94, .008, ''); t.use('inox', bright=.8, rough=.25, dirt=.8, den=60); t.box('floor', xa, -Y, .22, xb, Y, .26, 0, 'b')
    t.use('inox', bright=.85, rough=.22, dirt=.6, den=90); t.box('counter', -.82, -Y + .02, .945, -.60, Y - .02, .975, .006, 'tb'); t.use('fried', den=120); t.box('plate', -.60, -.95, .945, -.36, .55, .965, .002, 't'); t.use('inox', dirt=.7, den=90); t.box('pans', -.60, .57, .945, -.36, 1.38, .985, .004, 't')
    # posts, roof, its sign on all sides
    t.use('inox', bright=.75, dirt=.7); [t.box('post', x - .02, y - .02, .94, x + .02, y + .02, 2.10, .003, '') for x in (xa + .02, xb - .02) for y in (-Y + .02, Y - .02)]; t.use('alu', bright=.8, den=45, dirt=1.2); t.box('roof', -.92, -Y - .06, 2.08, .68, Y + .06, 2.40, .01, 'tb')
    show(t, 'top', -.925, 0, 2.10, 180, 2.9, .28, _halal, glow=1, den=105); show(t, 'top', .685, 0, 2.10, 0, 2.9, .28, _halal, glow=1, den=105)
    for s in (-1, 1): show(t, 'side', -.12, s * (Y + .065), 2.10, 90 * s, 1.5, .28, lambda W, H: pics.menu(W, H, 'HALAL FOOD', pics=0, items=('HOT', 'FRESH', 'FAST'), back='#f3c70f', ink='#c3121a'), glow=1, den=95)
    show(t, 'dishes', xa - .006, 0, .30, 180, 2.74, .60, _dishes, den=150, dirt=1); show(t, 'dishes', xb + .006, 0, .30, 0, 2.74, .60, _dishes, den=125, dirt=1); show(t, 'end', -.02, -Y - .006, .32, -90, 1.1, .56, lambda W, H: pics.menu(W, H, 'PLATTERS', pics=3, items=('MIX PLATTER', 'CHICKEN OVER RICE', 'FALAFEL'), back='#0f5c34', ink='#ffe14a', seed=2), den=110, dirt=1)
    # the wall to the road: shelves with cans, a half window; the lamp under the roof
    show(t, 'shelf', xb - .03, 0, 1.0, 180, 2.76, .62, lambda W, H: pics.packets(W, H, 2, 5, '#8c9092'), den=90); t.use('inox', bright=.7, dirt=.8, den=55); t.box('back', xb - .02, -Y + .04, .94, xb, Y - .04, 1.68, 0, ''); t.use('lamp', color='#fff2dc', glow=1, den=50); t.box('tube', -.5, -1.2, 2.045, -.44, 1.2, 2.075, 0, 'b'); t.L < 2 and t.box('led', -.915, -Y, 2.066, -.905, Y, 2.080, 0, 'b')
    t.use('rubber', color='#19191a', dirt=1.5, den=110)
    for y in (-.92, .92):
        for x in (-.47, .43):
            if t.L > 1 and x > 0: continue
            with t.at(x, y, .20, 0, 90): t.lathe('@cartw', S(t, [(.05, -.06), (.17, -.06), (.20, -.03), (.20, .03), (.17, .06), (.05, .06), (0, .05)], .01) if t.L < 2 else [(.20, -.06), (.20, .06), (0, .06)], t.q(14, 8, 6), sharp=40)
    if t.L > 1: parasol(t, -1.02, 1.0, 1.0, 2.85, .95, ('#f1c81c', '#c3161c')); return
    t.use('glass', layer='clear', scratches=1, alpha=.12, dirt=1.6, foot=0, den=70)
    with t.at(-.61, -.2, .98): t.card('pane', 1.5, .42, False)
    parasol(t, -1.02, 1.0, .02, 2.85, .95, ('#f1c81c', '#c3161c')); t.use('steel', color='#4a4a48', den=100); t.box('base', -1.2, .82, 0, -.84, 1.18, .06, .006, 't')
    [sauce(t, -.72, -1.15 + i * .085, .975, c) for i, c in enumerate(('#c3161c', '#efece2', '#efece2', '#2c7d3a'))]; t.use('inox', dirt=.4, den=160); t.box('napkin', -.80, -.62, .975, -.68, -.42, 1.09, .008, 'tb'); gas(t, .15, -Y - .20); gas(t, -.20, -Y - .22, 0, '#b9c2c6'); t.use('plastic', color='#b3201f', den=90, dirt=1); t.box('cooler', -.35, Y + .06, 0, .25, Y + .44, .38, .02, 't'); t.use('plastic', color='#e5e4de', den=90); t.box('coolerl', -.37, Y + .04, .38, .27, Y + .46, .45, .015, 'tb')
    if t.L < 1:
        t.use('inox', bright=.9, den=170)
        for i in range(3):
            with t.at(-.48, .74 + i * .22, .985): t.lathe('@pan', [(.085, 0), (.095, .10), (.085, .10), (.075, .02), (0, .02)], 14)
        t.use('carton', color='#e9e6da', den=120); t.box('trays', -.80, .85, .975, -.62, 1.10, 1.16, .003, 'tb'); show(t, 'price', -.645, .95, 1.02, 180, .55, .36, lambda W, H: pics.menu(W, H, 'OPEN LATE', pics=2, items=('GYRO', 'HOT DOG'), seed=4, back='#17181a', ink='#ffe14a'), den=130, tip=-6)
@thing(den=99, far=(11, 42, 200), cast=23, uses='show parasol sauce gas _dogs')
def hotdog(t):
    """Cart of steel with lids over hot water, 1.9 by .85 m, two umbrellas, pictures all round; the seller stands on the side of the road."""
    Y, X = .95, .40; t.use('quilt', p=.09); t.box('body', -X, -Y, .34, X, Y, .92, .010, ''); t.use('inox', bright=.85, rough=.22, dirt=.7); t.box('top', -X - .06, -Y - .05, .92, X + .06, Y + .05, .96, .008, 'tb'); show(t, 'pics', -X - .012, 0, .36, 180, 1.84, .54, _dogs, dirt=1, den=125); show(t, 'pics', X + .012, 0, .36, 0, 1.84, .54, _dogs, dirt=1, den=125)
    n = t.q(16, 9, 6); t.use('inox', bright=.9, rough=.18, dirt=.6)
    for i, y in enumerate((-.55, .0)):
        with t.at(-.04, y, .96): t.box(f'lid{i}', -.24, -.23, 0, .24, .23, .09, .03, 't'); t.L < 1 and t.tube('knob', [(-.05, 0, .09), (-.05, 0, .125), (.05, 0, .125), (.05, 0, .09)], .007, 6)
    t.box('case', -.30, .30, .96, .30, .84, 1.36, .006, 'tb' if t.L < 2 else 't'); show(t, 'pretz', -.304, .57, 1.0, 180, .48, .32, _pretzels, den=170, rough=.12, glow=1); show(t, 'pretz', .304, .57, 1.0, 0, .48, .32, _pretzels, den=170, rough=.12, glow=1)
    parasol(t, 0, -.62, .96, 2.72, 1.05, ('#e9b81a', '#1d4e9a')); t.L < 2 and parasol(t, 0, .92, .96, 2.55, .95, ('#1d4e9a', '#e9b81a')); t.use('rubber', color='#19191a', dirt=1.5)
    for s in (-1, 1):
        with t.at(0, s * (Y - .20), .29, 0, 90): t.lathe('wheel', S(t, [(.06, -.05), (.25, -.05), (.29, -.02), (.29, .02), (.25, .05), (.06, .05), (0, .04)], .01) if t.L < 2 else [(.28, -.05), (.28, .05), (0, .05)], n, sharp=40)
    if t.L > 1: return
    t.use('galv', bright=.8, wear=.2); t.tube('push', [(-.32, Y + .02, .86), (-.32, Y + .26, .92), (.32, Y + .26, .92), (.32, Y + .02, .86)], .016, t.q(7, 4), True); [t.tube('stilt', [(x, -Y + .08, .36), (x, -Y + .08, .0)], .018, t.q(7, 4)) for x in (-.3, .3)]; gas(t, .12, Y + .14, .28)
    r = random.Random(3)
    for i in range(t.q(9, 5)):
        c = r.choice(['#c3161c', '#1d4e9a', '#2c7d3a', '#e8702a', '#e9e7de'])
        with t.at(-.40 + .02 * (i % 2), -.88 + i * (.10 if t.L < 1 else .18), .96): t.use('plastic', color=c, rough=.25, den=170, dirt=.2); t.lathe(f'@can{c[1:]}', [(.028, 0), (.033, .008), (.033, .112), (.027, .122), (0, .120)], t.q(9, 5))
    t.use('steel', color='#5a5a58'); [sauce(t, .30, -.30 + i * .08, .96, c) for i, c in enumerate(('#c3161c', '#e8b01a'))]
def _dogs(W, H): return pics.menu(W, H, 'HOT DOGS  PRETZELS  COLD DRINKS', pics=5, items=('HOT DOG', 'SAUSAGE', 'KNISH', 'PRETZEL', 'SHISH KEBAB'), back='#1d4e9a', ink='#ffe14a', seed=1)
def _pretzels(W, H):
    im, d, w, h = pics.canvas(W, H, '#4a2f14'); r = random.Random(2)
    for j in range(3):
        for i in range(4):
            x, y, s = w * (.14 + .24 * i) + r.uniform(-4, 4), h * (.24 + .28 * j), w * .10
            for c, q in (('#5a2f10', 1.0), ('#a8641f', .72), ('#d08a34', .3)): [d.arc([x + a * s * .5 - s * .55, y - s * .5, x + a * s * .5 + s * .55, y + s * .6], 0, 360, fill=c, width=max(1, int(s * .34 * q))) for a in (-1, 1)]
            [d.point((x + r.uniform(-s, s), y + r.uniform(-s * .5, s * .6)), fill='#ffffff') for _ in range(26)]
    return pics.done(im, W, H)
@thing(den=88, far=(12, 45, 210), cast=23, uses='show gas _donuts')
def coffee(t):
    """The silver box that stands at the same corner every morning: a window of doughnuts to the walk, a door behind; 2.3 by 1.35 m."""
    Y, xa, xb, H = 1.15, -.68, .62, 2.28; t.use('quilt', p=.10); t.box('body', xa, -Y, .30, xb, Y, 1.02, .015, ''); t.use('inox', bright=.8, rough=.24, dirt=.9, dents=.5, den=80); t.box('roof', xa - .03, -Y - .03, 1.98, xb + .03, Y + .03, H, .05, 'tb'); [t.box('wall', xa + .05, s * (Y - .02) - .015, 1.02, xb, s * (Y - .02) + .015, 1.98, .003, '') for s in (-1, 1)]; t.box('backw', xb - .03, -Y + .03, 1.02, xb, Y - .03, 1.98, .003, ''); [t.box('stile', xa, y - .06, 1.02, xa + .06, y + .06, 1.98, .004, '') for y in (-Y + .06, Y - .06)]
    t.box('counter', xa - .20, -Y + .06, 1.0, xa + .08, Y - .06, 1.03, .006, 'tb'); show(t, 'sign', xa - .035, 0, 2.02, 180, 1.9, .22, lambda W, H2: paint.words(['COFFEE   TEA   BAGELS   ROLLS'], W, H2, (246, 243, 232), (30, 74, 140), 'roadb', .12), glow=1, den=110); show(t, 'front', xa - .006, 0, .40, 180, 1.7, .52, lambda W, H2: pics.menu(W, H2, 'GOOD MORNING', pics=4, items=('EGG & CHEESE', 'BAGEL', 'DONUT', 'ICED COFFEE'), back='#2a5a3a', ink='#fff2c8', seed=3), dirt=1, den=120)
    show(t, 'donuts', xa + .20, -.38, 1.03, 180, 1.30, .74, _donuts, den=135, glow=1, rough=.2); t.use('lamp', color='#fff2dc', glow=1, den=50); t.box('tube', -.3, -.9, 1.945, -.24, .9, 1.975, 0, 'b'); show(t, 'inside', xb - .05, .62, 1.05, 180, .95, .85, lambda W, H2: pics.packets(W, H2, 3, 9, '#7c8082'), den=80, glow=0)
    t.use('enamel', color='#c9ccca', gloss=.4, wear=.2, den=80); t.decal('groove', xb, 0, 1.25, .80, 1.45, on='backw', wide=.006); t.decal('fill', xb, .3, 1.2, .03, .12, on='backw', col='#1c1d1f', r=.004); t.use('rubber', color='#19191a', dirt=1.5)
    for s in (-1, 1):
        with t.at(0, s * (Y - .12), .26, 0, 0, 90): t.lathe('wheel', S(t, [(.06, -.07), (.22, -.07), (.26, -.04), (.26, .04), (.22, .07), (.06, .07), (0, .05)], .01) if t.L < 2 else [(.25, -.07), (.25, .07), (0, .07)], t.q(16, 9, 6), sharp=40)
    if t.L > 1: return
    t.use('glass', layer='clear', scratches=1, alpha=.10, dirt=1, foot=0, den=70)
    with t.at(xa + .03, -.40, 1.03): t.card('pane', 1.42, .93, False)
    t.use('enamel', color='#1d1e20', wear=.4); t.tube('hitch', [(0, Y, .34), (0, Y + .40, .34), (0, Y + .46, .30)], .035, t.q(8, 5), True); gas(t, -.25, Y + .20); t.use('cloth', color='#b9202a', color2='#efece2', stripe=.12, den=70); m = 1; t.sheet('awning', np.array([[(xa - .03, -.95, 1.96), (xa - .03, .95, 1.96)], [(xa - .52, -.95, 1.80), (xa - .52, .95, 1.80)]]), 1.9, .52, two=True); t.sheet('awnhem', np.array([[(xa - .52, -.95, 1.80), (xa - .52, .95, 1.80)], [(xa - .525, -.95, 1.69), (xa - .525, .95, 1.69)]]), 1.9, .11, two=True)
    for i in range(t.q(6, 3)):
        with t.at(xa - .10, .32 + i * .11, 1.03): cup(t, i % 2, i % 3 > 0)
    t.use('plastic', color='#e9e7de', den=150)
def _donuts(W, H):
    im, d, w, h = pics.canvas(W, H, '#d9c9a8'); r = random.Random(5); C = [('#6a3416', '#3a1a0c'), ('#e8a8b8', '#c98a5a'), ('#d99a4a', '#a8642a'), ('#f2ead8', '#c98a4a'), ('#c9853a', '#8a5420')]
    for j in range(3):
        y = h * (.20 + .31 * j); d.rectangle([0, y + h * .10, w, y + h * .13], fill='#b9bcbe'); s = h * .105
        for i in range(12):
            x = w * (.04 + .084 * i); a, b = C[(i // 3 + j * 2) % 5]; q = r.uniform(.94, 1.04); d.ellipse([x - s * q, y - s * .42, x + s * q, y + s * .72], fill=b); d.ellipse([x - s * .96 * q, y - s * .5, x + s * .96 * q, y + s * .5], fill=a)
            if (i // 3 + j) % 2 == 0: d.ellipse([x - s * .32, y - s * .18, x + s * .32, y + s * .14], fill='#4a2a14')
            else: [d.ellipse([u, v, u + s * .10, v + s * .07], fill='#f4e8c8') for u, v in ((x + r.uniform(-.7, .7) * s, y + r.uniform(-.35, .25) * s) for _ in range(9))]
        d.rectangle([w * .02, y + h * .135, w * .98, y + h * .165], fill='#efe9da'); [pics.fit(d, f'{1 + (i + j) % 3}.{(25, 50, 75)[i % 3]}', w * (.10 + .2 * i), y + h * .15, w * .08, h * .03, 'roadb', '#b9202a') for i in range(5)]
    return pics.done(im, W, H)
@thing(den=107, far=(9, 36, 170), cast=23, uses='show parasol _nuts gas')
def nuts(t):
    """Small cart with a copper pan and paper bags of hot nuts, 1.25 by .7 m."""
    Y, X = .62, .34; t.use('quilt', p=.08); t.box('body', -X, -Y, .30, X, Y, .90, .01, ''); t.use('inox', dirt=.7); t.box('top', -X - .03, -Y - .03, .90, X + .03, Y + .03, .93, .006, 'tb'); show(t, 'sign', -X - .008, 0, .34, 180, 1.18, .52, _nuts, dirt=.8, den=135); show(t, 'sign', X + .008, 0, .34, 0, 1.18, .52, _nuts, dirt=.8, den=135)
    show(t, 'bags', -X + .10, .20, .93, 180, .74, .34, _bags, den=190, tip=-10, two=True); t.use('brass', color='#b5673a', den=170)
    with t.at(.02, -.32, 0): t.use('brass', color='#b5673a', den=170); t.lathe('pan', [(.19, .93), (.225, 1.05), (.215, 1.055), (.18, .97)], t.q(18, 10, 6)); t.use('nutty', den=220); t.lathe('heap', [(.18, .985), (.10, 1.015), (0, 1.03)], t.q(14, 8, 5), sharp=80)
    parasol(t, .05, .45, .93, 2.5, .95, ('#c3161c', '#efece2')); t.use('rubber', color='#19191a', dirt=1.5)
    for s in (-1, 1):
        with t.at(0, s * (Y - .10), .24, 0, 90): t.lathe('wheel', [(.05, -.035), (.20, -.035), (.24, 0), (.20, .035), (.05, .035), (0, .03)] if t.L < 2 else [(.23, -.03), (.23, .03), (0, .03)], t.q(14, 8, 6), sharp=40)
    if t.L < 2: t.use('galv', bright=.8, wear=.2); t.tube('push', [(-.25, Y + .02, .84), (-.25, Y + .22, .90), (.25, Y + .22, .90), (.25, Y + .02, .84)], .014, t.q(7, 4), True); [t.tube('stilt', [(x, -Y + .05, .32), (x, -Y + .05, .0)], .016, t.q(7, 4)) for x in (-.25, .25)]; t.use('lamp', color='#ffe2b0', glow=1, den=90)
@paint.mat
def nutty(c, **k): d, _, i = c.cells(.016, seed=2); q = np.clip(1 - d / .009, 0, 1); c.col[:] = np.array(paint.C('#7a4218')) * (.4 + 1.1 * i * q + .3 * q)[:, None]; c.rough[:] = .3; c.metal[:] = 0; c.hgt += .008 * np.sqrt(q)
def _nuts(W, H): return pics.menu(W, H, 'HONEY ROASTED NUTS', pics=4, items=('PEANUTS', 'CASHEWS', 'ALMONDS', 'PECANS'), back='#c3161c', ink='#ffe14a', seed=2)
def _bags(W, H):
    im, d, w, h = pics.canvas(W, H, '#d8d5cc'); r = random.Random(4)
    for j in range(2):
        for i in range(8): x, y = w * (.01 + .124 * i), h * (.02 + .5 * j); d.polygon([(x, y + h * .46), (x + w * .02, y + h * .08), (x + w * .10, y + h * .08), (x + w * .118, y + h * .46)], fill='#f6f3ea'); [d.ellipse([u, v, u + w * .017, v + h * .05], fill=r.choice(['#7a4218', '#a8642a', '#5a2f12'])) for u, v in ((x + w * .025 + r.uniform(0, .05) * w, y + h * r.uniform(.03, .10)) for _ in range(12))]; d.rectangle([x + w * .03, y + h * .26, x + w * .09, y + h * .36], fill='#c3161c')
    return pics.done(im, W, H)
@thing(den=112, far=(11, 42, 200), cast=23, uses='show parasol crates_')
def fruit(t):
    """Fruit stand, 2.5 by 1.25 m: crates in steps under two umbrellas, prices on cardboard; its front looks at the walk."""
    Y = 1.25; t.use('cloth', color='#2a6a3c', den=60); t.box('skirt', -.60, -Y, .06, .58, Y, .55, .004, '') ; W = .485
    for j, (x, z, a) in enumerate(((-.42, .56, 14), (-.02, .74, 16), (.36, .95, 18))):
        for i in range(5): crates_(t, x, -Y + .25 + i * .5, z, a, (j * 5 + i * 3) % 10)
    t.use('timber', color='#a5824f', grey=.5, den=70); t.L < 2 and [t.box('riser', x, -Y, z0, x + .02, Y, z1, .002, '') for x, z0, z1 in ((-.62, .02, .54), (.585, .02, 1.0))]; parasol(t, .15, -.62, .1, 2.55, 1.10, ('#c3161c', '#1d4e9a', '#e9b81a', '#2c7d3a')); parasol(t, .15, .72, .1, 2.45, 1.05, ('#e9b81a', '#2c7d3a', '#c3161c', '#1d4e9a'))
    if t.L > 1: return
    P = {0: ('ORANGES', '4 for $2', '#f4d02a'), 1: ('APPLES', '3 for $2', '#f4f1e6'), 2: ('BANANAS', '5 for $1', '#f29a2a'), 3: ('GRAPES', '$3 lb', '#f4d02a'), 7: ('MANGO', '2 for $3', '#c9e86a'), 8: ('APPLES', '3 for $2', '#f4f1e6')}
    for j, (x, z) in enumerate(((-.42, .56), (-.02, .74), (.36, .95))): # a price stands in the crates that have one
        for i in range(5):
            if (k := (j * 5 + i * 3) % 10) in P: show(t, f'price{k % 7}', x + .10, -Y + .25 + i * .5 + .06 * (i % 3 - 1), z + .13, 180, .20, .15, lambda W2, H, q=k: pics.price(W2, H, *P[q]), den=220, tip=-12, rough=.8, two=True)
    t.use('plastic', color='#d9dcda', den=110); t.use('film', color='#c22a2a', rough=.4, den=90); [t.box('bags', .17, y - .05, 1.36, .21, y + .05, 1.68, .01, 'tb') for y in (-.55, .79)]
    show(t, 'fruits', .592, 0, .30, 0, 2.3, .6, lambda W2, H: paint.words(['FRESH FRUIT  &  VEGETABLES'], W2, H, (42, 106, 60), (244, 236, 180), 'roadb', .1), den=70, dirt=1.4)
def crates_(t, x, y, z, a, k):
    """A crate of one kind of fruit, tipped to the buyer; the heap is a bent sheet with the picture of the fruit."""
    with t.at(x, y, z, 0, -a):
        t.use('timber', along='y', color='#b89866', grey=.3, dirt=.6, den=110)
        if t.L < 2: t.box('@crf', -.20, -.24, 0, -.188, .24, .115, .002, 't'); t.box('@crf', .188, -.24, 0, .20, .24, .115, .002, 't'); t.use('timber', along='x', color='#b89866', grey=.3, dirt=.6, den=110); [t.box('@crs', -.19, s * .234 - .006, 0, .19, s * .234 + .006, .105, .002, 't') for s in (-1, 1)]
        t.use('print_', rough=.32, den=165, dirt=.1, img=lambda W, H, q=k: pics.fruit(W, H, q)); m = t.q(4, 2, 1); G = np.array([[(-.185 + .37 * u, -.225 + .45 * v, (.075 if t.L < 2 else .11) + .075 * math.sin(u * pi) ** .7 * math.sin(v * pi) ** .7) for v in np.linspace(0, 1, m + 1)] for u in np.linspace(0, 1, m + 1)]); t.sheet(f'fruit{k}', G[::-1, ::-1], .45, .37)
# ---------------------------------------------------------------- tables of the vendors
def cloths(W, H, i=0):
    """Knitwear in rows, as it lies on a table."""
    im, d, w, h = pics.canvas(W, H, '#1c1d22'); r = random.Random(i + 3); C = ['#1b1c20', '#7a1f24', '#23406e', '#8a8d90', '#c9b28a', '#3a5a3c', '#d8d5cc', '#b5502a', '#5a3a6a', '#d9a3b0']; n, m = 9, 3
    for j in range(m):
        for q in range(n):
            x, y, a, b = w * q / n, h * j / m, w / n, h / m; c = r.choice(C); f = lambda k: tuple(min(255, int(int(c[z:z + 2], 16) * k + 6)) for z in (1, 3, 5)); d.rounded_rectangle([x + a * .04, y + b * .05, x + a * .96, y + b * .95], a * .2, fill=f(.8)); [d.line([(x + a * u, y + b * .08), (x + a * u, y + b * .70)], fill=f(1.12), width=max(1, int(a * .03))) for u in np.arange(.12, .92, .1)]; d.rounded_rectangle([x + a * .04, y + b * .68, x + a * .96, y + b * .95], a * .12, fill=f(1.05)); d.line([(x + a * .06, y + b * .69), (x + a * .94, y + b * .69)], fill=f(.5), width=max(1, int(a * .03)))
            if r.random() < .3: d.rectangle([x + a * .36, y + b * .74, x + a * .64, y + b * .88], fill='#e8e4d8')
    return pics.done(im, W, H)
def books(W, H, i=0):
    im, d, w, h = pics.canvas(W, H, '#5a4a3a'); r = random.Random(i + 11)
    for j in range(3):
        x = 0
        while x < w: a = w * r.uniform(.07, .10); im.paste(pics.cover(a, h / 3 * .90, r.randrange(400)).rotate(r.uniform(-3, 3), expand=False, fillcolor='#5a4a3a'), (int(x), int(h / 3 * j + h * .015))); x += a * 1.08
    return pics.done(im, W, H)
def cases(W, H, i=0):
    im, d, w, h = pics.canvas(W, H, '#e2dfd6'); r = random.Random(i + 2); n, m = 15, 4
    for j in range(m):
        for q in range(n):
            x, y, a, b = w * q / n, h * j / m, w / n, h / m; c = r.choice(pics.INK); d.rounded_rectangle([x + a * .14, y + b * .08, x + a * .86, y + b * .92], a * .16, fill=c); d.rounded_rectangle([x + a * .22, y + b * .14, x + a * .48, y + b * .32], a * .08, fill='#17181a')
            if r.random() < .5: d.ellipse([x + a * .3, y + b * .45, x + a * .7, y + b * .72], fill=r.choice(pics.INK))
    return pics.done(im, W, H)
def table(t, i):
    """Folding table, 1.83 by .76 m, its wares to the walk (-x), more of them on a grid behind."""
    Y, X = .915, .38; F = [cloths, books, cases][i]; t.use('cloth', color=['#24262c', '#4a1f24', '#1f3550'][i], den=75); t.box('cloth2', -X - .02, -Y - .02, .73, X + .02, Y + .02, .745, 0, 't', sides=False)
    if t.L > 1: t.box('cloth', -X - .03, -Y - .03, .30, X + .03, Y + .03, .745, 0, '')
    else: # the cloth hangs in folds, deepest at the corners
        o = np.array(rrect(2 * X + .05, 2 * Y + .05, .05, t.q(3, 2))); o = np.r_[o, o[:1]]; l = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]; n = t.q(56, 28); s = np.linspace(0, l[-1], n + 1); q = np.stack([np.interp(s, l, o[:, k]) for k in (0, 1)], 1); d = unit(np.c_[q / [X, Y], np.zeros(n + 1)])[:, :2]
        w = .5 + .5 * np.sin(s / l[-1] * tau * 13 + 2 * np.sin(s / l[-1] * tau * 3 + i)) + 1.1 * np.clip((np.abs(q[:, 0]) / X + np.abs(q[:, 1]) / Y - 1.72) * 3.5, 0, 1); t.sheet('cloth', np.stack([np.c_[q + d * (w * a)[:, None], np.full(n + 1, z) + w * .4 * a] for z, a in ((.746, 0), (.70, .010), (.50, .034), (.29, .055))]), l[-1], .46, close=True)
    with t.at(0, 0, .752, 0, -4 if i == 1 else 0):
        t.use('print_', rough=[.95, .4, .3][i], den=140, dirt=.2, img=lambda W, H: F(W, H, 1)); m = t.q(18, 9, 1); G = np.array([[(-.34 + .68 * v, -.88 + 1.76 * u, (.02 + (.055 if i == 0 else .012) * abs(math.sin(u * pi * 9)) ** .6 * abs(math.sin(v * pi * 3)) ** .6) if t.L < 2 else .05) for u in np.linspace(0, 1, m * (2 if i == 0 and t.L < 1 else 1) + 1)] for v in np.linspace(0, 1, t.q(7, 4, 2))]); t.sheet('wares', G[::-1, ::-1], 1.76, .68)
    t.use('galv', bright=.6, wear=.2, den=100); t.L < 2 and [t.tube('leg', [(x, y, 0), (x, y, .74)], .013, t.q(6, 4)) for x in (-.30, .30) for y in (-.75, .75)]
    if i != 1:
        z1 = 1.72; t.use('wire', layer='cut', kind='square', nx=18, ny=9, thick=.005, color='#c9ccce', metal=1, den=110)
        with t.at(X - .02, 0, .76): t.card('grid', 1.8, .94, False)
        if t.L < 2: t.use('galv', bright=.8, wear=.15); [t.tube('up', [(X - .02, y, .74), (X - .02, y, z1)], .010, t.q(6, 4)) for y in (-.9, .9)]
        show(t, 'hang', X - .035, -.02, .86, 180, 1.7, .80, lambda W, H: cloths(W, H, 7) if i == 0 else _shades(W, H), den=120, rough=.9 if i == 0 else .3, two=True)
    else:
        for k in range(t.q(3, 3, 1)): show(t, f'pic{k}', X - .16, -.6 + k * .6, .76, 180, .50, .64, lambda W, H, q=k: _print(W, H, q), den=130, tip=-14, rough=.5, two=True)
    if t.L > 1: return
    t.use('print_', rough=.7, den=170, img=lambda W, H: pics.price(W, H, ['HATS GLOVES', 'BOOKS', 'CASES'][i], ['2 for $15', '$5 each', '$10'][i], '#f4f1e6'))
    with t.at(-X - .024, .5, .46, 180): t.card('price', .36, .24, False)
    if i == 0:
        for k in range(3):   # hats on stands
            with t.at(.12, -.62 + k * .22, .76): t.use('cloth', color=['#1b1c20', '#8e1f24', '#d8d5cc'][k], den=150); t.lathe(f'hat{k}', [(.095, .06), (.105, .09), (.10, .17), (.06, .225), (0, .24)], t.q(12, 7)); t.lathe(f'pom{k}', [(0, .235), (.03, .25), (.03, .28), (0, .29)], t.q(7, 5)) if t.L < 1 else None
    t.use('plastic', color='#33363a', den=100); t.box('stool', X + .18, -.25, .0, X + .50, .07, .42, .02, 'tb')
def _shades(W, H):
    im, d, w, h = pics.canvas(W, H, '#efece2'); r = random.Random(6)
    for j in range(6):
        for q in range(11): x, y, a, b = w * (q + .1) / 11, h * (j + .25) / 6, w / 11 * .8, h / 6 * .42; c = r.choice(['#141416', '#5a2f18', '#7a1f24', '#2a3a5a', '#141416']); d.rounded_rectangle([x, y, x + a * .44, y + b], a * .14, fill=c); d.rounded_rectangle([x + a * .56, y, x + a, y + b], a * .14, fill=c); d.line([(x + a * .4, y + b * .25), (x + a * .6, y + b * .25)], fill=c, width=max(2, int(b * .16))); d.line([(x + a * .08, y + b * .3), (x + a * .24, y + b * .12)], fill='#8a94a8', width=max(1, int(b * .08)))
    return pics.done(im, W, H)
def _print(W, H, q):
    """Pictures for tourists: the skyline three ways."""
    im, d, w, h = pics.canvas(W, H, '#f6f4ec'); r = random.Random(q); a = ['#1b2a4a', '#e8b84a', '#c8432a'][q]; b = ['#e8a04a', '#1d1d1f', '#2a1f3a'][q]; d.rectangle([w * .06, h * .05, w * .94, h * .84], fill=a); x = w * .06
    while x < w * .92: v = w * r.uniform(.04, .10); t = h * r.uniform(.30, .68); d.rectangle([x, t, min(w * .94, x + v), h * .84], fill=b); x += v
    d.polygon([(w * .46, h * .84), (w * .46, h * .3), (w * .50, h * .12), (w * .54, h * .3), (w * .54, h * .84)], fill=b); pics.fit(d, ['uptown', 'NOCTURNE', 'the bridge'][q], w / 2, h * .92, w * .7, h * .07, ['corm', 'mont', 'pac'][q], '#22262a'); return pics.done(im, W, H)
def _tb(i):
    def d(t): table(t, i)
    d.__name__ = f'table{i}'; return thing(den=114, far=(9, 34, 170), cast=23, uses='table cloths books cases show _shades _print')(d)
for _i in range(3): globals()[f'table{_i}'] = _tb(_i)
# ---------------------------------------------------------------- goods
@thing(den=90, far=(9, 34, 150), cast=3)
def pallet(t):
    """A pallet with what came this morning, wound in film: cartons in four layers, one of them open."""
    t.use('timber', along='y', color='#a8854f', grey=.5, dirt=1.4); t.L < 2 and [t.box('slat', x, -.60, .118, x + .10, .60, .135, .002, 'tb') for x in np.linspace(-.50, .40, 7)]; t.use('timber', along='x', color='#a8854f', grey=.5, dirt=1.4); [t.box('run', -.50, y - .02, .015, .50, y + .02, .118, .002, 'b' if t.L < 2 else '') for y in (-.56, 0, .56)]; t.L < 2 and [t.box('low', -.5, y - .05, 0, .5, y + .05, .016, .001, '') for y in (-.55, 0, .55)]
    r = random.Random(4)
    for l in range(4):
        n = 3 if l < 3 else 2
        for j in range(n):
            for i in range(2):
                if l == 3 and (i, j) == (1, 1): continue
                a, b = .49, .39; k = (l * 2 + j + i) % 3; x, y, z = -.245 + i * .49 - (0 if l < 3 else 0), -.395 + j * .395 + (0 if l < 3 else .15), .137 + l * .29
                if t.L > 1 and l < 3: continue
                with t.at(x, y, z, r.uniform(-2, 2) if l == 3 else 0): cartonbox(t, f'c{k}', a - .006, b - .006, .285, k, ['#b48a5c', '#c2a070', '#a97f52'][k], damp=.15)
    if t.L > 1: t.use('carton', color='#b48a5c'); t.box('mass', -.49, -.59, .13, .49, .59, 1.0, 0, 't')
    if t.L < 2: t.use('glass', layer='clear', alpha=.16, scratches=2.5, dirt=.6, foot=0, rough=.12, den=60); O = rrect(1.0, 1.2, .03, 2); t.sheet('film', np.array([[(x * 1.0, y * 1.0, .98) for x, y in [*O, O[0]]], [(x, y, .12) for x, y in [*O, O[0]]]]), 4.3, .86, close=True)
@thing(den=120, far=(8, 32, 140), cast=3)
def goods(t):
    """Milk crates and boxes of greens before a shop, stacked as they came off the lorry."""
    from wheels import crate_
    for i, (y, h, c) in enumerate(((-.55, 4, '#8e2b22'), (-.20, 3, '#23507a'))):
        for k in range(h):
            with t.at(.02 * (k % 2), y + .008 * ((k * 7) % 3 - 1), k * .28, 3 * ((k * 5) % 3 - 1)): crate_(t, 0, 0, c, key=f'crate{i}')
    for k in range(3):
        with t.at(0, .28, k * .30, [2, -3, 5][k]): cartonbox(t, f'veg{k}', .50, .40, .295, k, ['#d9d2bd', '#b48a5c', '#d9d2bd'][k], open_=k == 2, damp=.35)
    if t.L < 2:
        with t.at(0, .28, .6 + .24, 5): t.use('print_', rough=.6, den=140, img=lambda W, H: pics.leafage(W, H, 51, 420, .12, ('#4f8a2e', '#76a83e', '#3a6a22', '#a8c86a'), False, '#2a4a18')); m = t.q(4, 2); G = np.array([[(-.23 + .46 * u, -.18 + .36 * v, .08 * math.sin(u * pi) * math.sin(v * pi) + .05) for v in np.linspace(0, 1, m + 1)] for u in np.linspace(0, 1, m + 1)]); t.sheet('greens', G[::-1, ::-1], .46, .36)
@thing(den=140, far=(7, 28, 120), cast=3)
def truck(t):
    """Hand truck leaning back with three boxes strapped on."""
    with t.at(0, 0, 0, 0, 13):
        t.use('enamel', color='#a3271f', gloss=.4, wear=.6, rust=1, thick=.6); n = t.q(8, 5, 3); [t.tube('rail', [(0, s * .19, .12), (0, s * .19, 1.05), (-.08, s * .17, 1.24)], .015, n, True) for s in (-1, 1)]; t.L < 2 and [t.tube('bar', [(0, -.19, z), (0, .19, z)], .011, n) for z in (.30, .62, .94)]; t.L < 2 and t.tube('bar', [(-.08, -.17, 1.24), (-.08, .17, 1.24)], .015, n); t.use('steel', color='#6a6560'); t.box('nose', 0, -.20, .02, .27, .20, .032, .002, 'tb')
        for k in range(3):
            with t.at(.20, 0, .035 + k * .30, [1, -4, 6][k]): cartonbox(t, f'c{k}', .36, .44, .295, k, ['#b48a5c', '#d9d2bd', '#a97f52'][k], damp=.1)
    t.use('rubber', color='#19191a', dirt=1.3)
    for s in (-1, 1):
        with t.at(-.07, s * .25, .125, 0, 0, 90): t.lathe('wheel', S(t, [(.03, -.03), (.10, -.035), (.125, -.012), (.125, .012), (.10, .035), (.03, .03), (0, .025)], .006) if t.L < 2 else [(.12, -.03), (.12, .03), (0, .03)], t.q(14, 8, 6), sharp=40)
def sandwich(t, i):
    """Board that folds: 60 by 100 cm, pictures on both sides (looks along x and -x)."""
    from PIL import Image
    w, h, a = .60, 1.02, 12
    for s in (-1, 1):
        with t.at(s * .235, 0, .0, 0 if s > 0 else 180, -a):
            t.use('timber', along='z', color='#6a4a2c', grey=.1, dirt=1, den=150) if i < 2 else t.use('plastic', color='#e2e0d8', dirt=1.2, den=130); t.L < 2 and [t.box('leg', -.028, y - .021, 0, 0, y + .021, h, .003, 't') for y in (-w / 2 + .02, w / 2 - .02)]; t.L < 2 and t.box('head', -.028, -w / 2, h - .05, .0, w / 2, h, .003, 't'); t.L < 2 and t.box('foot', -.028, -w / 2, .13, .0, w / 2, .17, .003, 't')
            t.use('print_', rough=.75 if i < 2 else .35, den=195, dirt=.6, img=lambda W, H, q=i: pics.chalk(W, H, q) if q < 2 else pics.menu(W, H, 'LUNCH $12', pics=2, items=('BOWL', 'SOUP'), back='#f2efe4', ink='#1f6a4a', seed=5))
            with t.at(-.010 if t.L < 2 else 0, 0, .16): t.card('face', w - .07 if t.L < 2 else w, h - .20, False)
            if t.L < 2: t.use('shade', color='#1a1714')
    if t.L < 1: t.use('galv', bright=.6, den=150); [t.tube('chain', [(-.15, y, .42), (.0, y, .39), (.15, y, .42)], .003, 4) for y in (-.27, .27)]
def _bd(i):
    def d(t): sandwich(t, i)
    d.__name__ = f'board{i}'; return thing(den=150, far=(7, 28, 120), cast=3, uses='sandwich')(d)
for _i in range(3): globals()[f'board{_i}'] = _bd(_i)
