"""Everything on two wheels that stands locked to something: old, new, robbed. x forward, the origin on the ground between the axles (as in src/walk/cycles.js)."""
import math, random
import numpy as np
import paint, pics
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
from street import sticker, chain
S = lambda t, p, r=.008: soft(p, r, t.q(2, 1, 1))
arc = lambda x, z, r, a, b, n, y=0: [(x + r * math.cos(q), y, z + r * math.sin(q)) for q in np.radians(np.linspace(a, b, n))]
# ---------------------------------------------------------------- wheels
@paint.mat
def spokes(c, n=32, hub=.022, R=.30, tyre=0, color='#a9aeb1', thick=.0022, **k):
    """Spokes on a square card, crossing in pairs (layer cut); with a tyre and rim for the far level."""
    x, y = c.s - c.w / 2, c.t - c.h / 2; r = np.hypot(x, y); th = max(thick, c.px * .8); m = np.zeros(len(x)); d = np.full(len(x), 9.)
    for i in range(n):
        a = i / n * tau; b = a + (.62 if i % 2 else -.62) * (1 if i % 4 < 2 else .8); p, q = np.array([hub * math.cos(b), hub * math.sin(b)]), np.array([R * math.cos(a), R * math.sin(a)]); u = q - p; l = np.hypot(*u); u /= l; s = np.clip((x - p[0]) * u[0] + (y - p[1]) * u[1], 0, l); d = np.minimum(d, np.hypot(x - p[0] - s * u[0], y - p[1] - s * u[1]))
    m = paint.step(th * .75, th * .35, d); paint.steel(c, color); c.rough[:] = .32; c.metal[:] = .9; f = c.fbm(.05, 3, seed=2); c.mix(paint.step(.25, .8, f) * .6, paint.C('#6a4a34'), .8, .1); c.mix(paint.step(hub + .012, hub + .008, r), paint.C('#6d7174'), .4, .8)
    if tyre: c.mix(paint.step(R - .022, R - .018, r), paint.C('#8d9194'), .35, .9); c.mix(paint.step(R - .003, R + .001, r), paint.C('#141415'), .8, 0); m = np.maximum(m, paint.step(R - .022, R - .018, r) * paint.step(R + tyre, R + tyre - .003, r))
    c.alpha[:] = np.maximum(m, paint.step(hub + .013, hub + .009, r))
def wheel(t, x, R, w, rim='#9a9fa2', y=0, turn=0, flat=0):
    """Tyre, rim, spokes, hub; axle at (x, y, R)."""
    with t.at(x, y, 0, turn):
        if t.L > 1:
            t.use('spokes', layer='cut', den=180, R=.34 - (.09 if w > .035 else .045), tyre=.09 if w > .035 else .045, hub=.022)
            with t.at(0, 0, 0, 90): t.card('@wheelfat' if w > .035 else '@wheelthin', 2 * R, 2 * R, False)
            return
        k, n = (4, 8) if t.L < 1 else (4, 4); t.use('rubber', color='#19191a', den=170, dirt=1.4)
        with t.at(0, 0, R, 0, 0, 90):
            P = [(R - w * 2.1, -w * .55), (R - w * .8, -w * 1.0), (R - w * .15, -w * .55), (R, 0), (R - w * .15, w * .55), (R - w * .8, w * 1.0), (R - w * 2.1, w * .55)] if t.L < 1 else [(R - w * 2.1, -w * .6), (R - w * .4, -w * .9), (R, 0), (R - w * .4, w * .9), (R - w * 2.1, w * .6)]
            for i in range(k): t.lathe(f'@tyre{int(w * 1000)}{int(R * 1000)}', P, n // (1 if t.L < 1 else 1) if t.L < 1 else 3, i * 90, i * 90 + 90, sharp=60)
            r = R - w * 2.0; h = min(w * .72, .013); t.use('alu', bright=.85, rough=.32, den=190, dirt=1.2) if rim[1:2] != '1' else t.use('enamel', color=rim, gloss=.35, den=190, dirt=1)
            for i in range(k): t.lathe('@rim' + rim[1:] + str(int(R * 1000)), [(r + .002, -h), (r - .016, -h * .85), (r - .022, 0), (r - .016, h * .85), (r + .002, h)], 8 if t.L < 1 else 3, i * 90, i * 90 + 90, sharp=40)
            t.use('chrome', den=200); t.tube('@hub', [(0, 0, -.052), (0, 0, .052)], .014, t.q(8, 5), caps=True); t.L < 1 and [t.lathe('@flange', [(.012, z), (.026, z), (.026, z + .003), (.012, z + .003)], 9) for z in (-.032, .028)]
        t.use('spokes', layer='cut', den=250, R=.29, hub=.022)
        for s in ((-1, 1) if t.L < 1 else (0,)):
            with t.at(0, s * .012, R - r, 90): t.card('@spokes', 2 * r, 2 * r, False)
def guardof(t, x, R, w, a, b, key='mud'):
    """Mudguard: a strip bent round the wheel."""
    n = t.q(9, 4, 2); W = w * 1.35; G = np.array([[(x + (R + .022 + (0 if abs(v) < .5 else -.010)) * math.cos(q), v * W, R + (R + .022 + (0 if abs(v) < .5 else -.010)) * math.sin(q)) for v in ((-1, 0, 1) if t.L < 2 else (-1, 1))] for q in np.radians(np.linspace(a, b, n + 1))]); t.sheet(key, G[::-1], W * 2.1, (R + .02) * math.radians(abs(b - a)), two=True)
# ---------------------------------------------------------------- parts
def saddle(t, x, z, col='#1a1a1b', wide=.075, tape=False):
    t.use('rubber', color=col, dirt=.7, den=230)
    with t.at(x, 0, z, 0, -3): t.prism('saddle', soft([(-.135, -wide), (-.02, -wide * .62), (.07, -.022), (.145, -.014), (.145, .014), (.07, .022), (-.02, wide * .62), (-.135, wide)], .03, t.q(3, 1, 0)) if t.L < 2 else [(-.135, -wide), (.14, -.014), (.14, .014), (-.135, wide)], -.035, .018, .014, 't', smooth=50)
def bars(t, x, z, kind, w=.29, grip='#161617'):
    n = t.q(8, 5, 3)
    if kind == 'drop':
        for s in (-1, 1): t.use('rubber', color=grip, den=220, dirt=.8); t.tube('grip', curve([(x + .02, s * .19, z), (x + .10, s * .205, z - .01), (x + .115, s * .21, z - .07), (x + .06, s * .212, z - .125), (x - .03, s * .212, z - .125)], t.q(9, 5, 3)), .0155, n, True); t.L < 1 and (t.use('chrome', den=260), t.tube('lever', curve([(x + .10, s * .205, z + .005), (x + .135, s * .205, z + .005), (x + .15, s * .206, z - .04), (x + .125, s * .207, z - .10)], 6), .006, 5, squash=1.8))
        t.use('alu', bright=.8, den=220); t.tube('bar', [(x + .02, -.19, z), (x, -.08, z), (x, .08, z), (x + .02, .19, z)], .0125, n)
    else:
        back = .10 if kind == 'swept' else .018; up = .035 if kind == 'swept' else .01; t.use('enamel', color='#1d1e20', gloss=.4, wear=.4, base=('#a4a8ab', .35, 1), den=220) if kind != 'swept' else t.use('chrome', den=220, spots=.6)
        P = [(x - back, -w, z + up), (x - back * .15, -w * .45, z + up), (x, -.05, z), (x, .05, z), (x - back * .15, w * .45, z + up), (x - back, w, z + up)]; t.tube('bar', P, .012, n)
        for s in (-1, 1):
            e = np.array([x - back, s * w, z + up]); u = unit(np.array([-back * .85, s * w * .55, 0])); t.use('rubber', color=grip, den=230); t.tube('@grip', [e - u * .10, e + u * .012], .0165, n, True)
            if t.L < 1: t.use('alu', bright=.7, den=260); t.tube('@lever', [e - u * .13 + (.012, 0, 0), e - u * .10 + (.045, 0, -.008), e - u * .01 + (.052, 0, -.012)], .005, 5, squash=1.6)
    return z
def train(t, B, R, r=.092, y=.045, crank=35, one=True, col='#8d9194', chainrust=.8):
    """Chain wheel, cranks, pedals, chain."""
    if t.L > 1: return
    t.use('galv', bright=.75, dull=.3, wear=.3, den=260)
    with t.at(B[0], y, B[1], 0, 0, -90): t.lathe('@ring', [(r * .55, -.002), (r, -.002), (r, .002), (r * .55, .002)], t.q(20, 10), sharp=60); 0
    for i in range(t.q(5, 3)):
        a = math.radians(i * 72 + 20 if t.L < 1 else i * 120); t.tube('@spider', [(B[0], y, B[1]), (B[0] + r * .82 * math.cos(a), y, B[1] + r * .82 * math.sin(a))], .007, 4, squash=.4)
    c = math.radians(crank); t.use('alu', bright=.8, den=220, wear=.5) if 0 else t.use('alu', bright=.8, den=220)
    for s in (-1, 1): q = (B[0] + s * .165 * math.cos(c), s * .075, B[1] + s * .165 * math.sin(c)); t.tube('@crank', [(B[0], s * .062, B[1]), q], .0095, t.q(6, 4), True, squash=.7); t.use('rubber', color='#141415', den=220); t.box('@pedal', q[0] - .045, s * .085 - (0 if s > 0 else .085), q[2] - .011, q[0] + .045, s * .085 + (.085 if s > 0 else 0), q[2] + .011, .004, 'tb'); t.use('alu', bright=.8, den=220)
    t.use('chainy', den=300, layer='cut'); a, b = np.array([B[0], B[1]]), np.array([R[0], R[1]]); rr = .036; u = unit(b - a); v = np.array([-u[1], u[0]])
    for s in (-1, 1): p, q = a + v * s * r, b + v * s * rr; h = .0045; e = v * h; t.quad('chain', [(p[0] - e[0], y, p[1] - e[1]), (q[0] - e[0], y, q[1] - e[1]), (q[0] + e[0], y, q[1] + e[1]), (p[0] + e[0], y, p[1] + e[1])]) if hasattr(t, 'quad') else t.sheet('chain', np.array([[(*(p + e),), (*(q + e),)], [(*(p - e),), (*(q - e),)]])[:, :, [0, 0, 1]] * [1, 0, 1] + [0, y, 0], float(np.linalg.norm(q - p)), h * 2)
    t.use('galv', bright=.5, wear=.3, den=240, dirt=1)
    with t.at(R[0], y, R[1], 0, 0, -90): t.lathe('@cog', [(.012, -.008), (.042, -.004), (.040, .0), (.030, .008), (.012, .010)], t.q(12, 7), sharp=60)
@paint.mat
def chainy(c, **k): paint.steel(c, '#4a3a2c'); c.rough[:] = .55; c.metal[:] = .7; u = c.s / .0127 % 1; c.alpha[:] = np.where(np.hypot((u - .5) * .0127 * 1.0, c.t - c.h / 2) > .0044, np.where(np.abs(c.t - c.h / 2) < c.h * .28, 1, 0), 1.)
@paint.mat
def crate(c, color='#c0392b', nx=6, ny=4, **k):
    """Side of a milk crate: a plastic grid with holes."""
    paint.plastic(c, color, .5, 1, 0, .8, .6); u, v = c.s / c.w * nx % 1, c.t / c.h * ny % 1; e = c.t / c.h; hole = (np.abs(u - .5) < .36) & (np.abs(v - .5) < .34) & (e > .22) & (e < .90); c.alpha[:] = np.where(hole, 0, 1)
def crate_(t, x, z, col, l=.33, w=.33, h=.27, key='crate'):
    t.use('crate', color=col, layer='cut', den=170)
    for i in range(4):
        with t.at(x, 0, z, i * 90): t.card(key, w, h, False, l / 2, 0, 0)
    t.use('plastic', color=col, den=130)
    if t.L < 2: t.box(key + 'b', x - l / 2, -w / 2, z, x + l / 2, w / 2, z + .012, 0, 'tb')
def wires(t, x, z, w=.36, d=.26, h=.24):
    """Wire basket before the bars, wider above, with a flyer and an empty bottle in it."""
    a, b = np.array([(-d, -w), (d, -w), (d, w), (-d, w)]) / 2 * .78, np.array([(-d, -w), (d, -w), (d, w), (-d, w)]) / 2; t.use('wire', layer='cut', den=420, nx=9, ny=6, kind='square', thick=.003, color='#a9adaf', metal=1)
    for i in range(4): j = (i + 1) % 4; G = np.array([[(x + b[i][0], b[i][1], z + h), (x + b[j][0], b[j][1], z + h)], [(x + a[i][0], a[i][1], z), (x + a[j][0], a[j][1], z)]]); t.sheet('basket', G, w * .9, h)
    G = np.array([[(x + a[0][0], a[0][1], z), (x + a[1][0], a[1][1], z)], [(x + a[3][0], a[3][1], z), (x + a[2][0], a[2][1], z)]]); t.sheet('basketb', G, w * .7, w * .7)
    if t.L < 2: t.use('galv', bright=.9, wear=.2, den=240); t.tube('brim', [(x + p[0], p[1], z + h) for p in b], .0045, t.q(5, 3), close=True)
def ulock(t, x, z, y=0, h=.20, a=0):
    """A bow lock hanging round a tube."""
    if t.L > 1: return
    with t.at(x, y, z, a): t.use('rubber', color='#141416', den=200, dirt=.6); t.tube('@lock', [(0, -.05, -h * .4)] + arc(0, 0, .05, 180, 0, t.q(7, 4))[:0] + [(0, -.05, h * .35), (0, -.035, h * .48), (0, 0, h * .54), (0, .035, h * .48), (0, .05, h * .35), (0, .05, -h * .4)], .009, t.q(6, 4)); t.box('@lockb', -.017, -.075, -h * .4 - .034, .017, .075, -h * .4, .006, 'tb')
def heavychain(t, x, z, seat=.04):
    """Chain in a cloth sleeve, wound round the frame, its padlock hanging down."""
    if t.L > 1: return
    n = t.q(26, 12); P = [(x + .075 * math.cos(a) * (1 + .1 * math.sin(3 * a)), .105 * math.sin(a), z + .025 * math.sin(2 * a) + .03 * i / n) for i, a in enumerate(np.linspace(0, 2 * tau * .98, n))]; t.use('cloth', color='#1b1c20', den=130); t.tube('@sleeve', P, .014, t.q(6, 4), True); t.use('chrome', den=200, spots=.8); t.box('@padlock', x + .055, -.024, z - .09, x + .085, .024, z - .035, .004, 'tb'); t.tube('@bow', [(x + .07, -.015, z - .036), (x + .07, -.015, z - .005), (x + .07, .015, z - .005), (x + .07, .015, z - .036)], .0045, 5)
def frameof(t, R, F, r, Z, look, head=.095, w=.032, step=False, fork=True, tint=1, low=0):
    """The diamond: R, F axles (x), r wheel radius, Z height of the seat cluster. Gives back what hangs on it."""
    n = t.q(8, 5, 3); B = np.array([-.045, 0, r - .065]); H = np.array([F - .155, 0, Z + .055 - low]); h = unit(np.array([.30, 0, -1])); H0 = H + h * (.12 + (0 if not step else .02)); top = np.array([B[0] - .155 * (Z - B[2]) / .53, 0, Z]); t.use('enamel', **look)
    T = lambda k, p, q, r2, sq=1: t.tube(k, [p, q], r2, n, squash=sq)
    T('seat', B, top + (top - B) * .06, w / 2); T('head', H - h * .02, H0 + h * .02, w / 2 + .003)
    if step: t.tube('top', curve([H0 - h * .02, (H0 + B) / 2 + (-.02, 0, .015), B + (.06, 0, .035), B], t.q(6, 4, 2)), w * .62, n); t.tube('top2', curve([H + h * .02, (H + B) / 2 + (-.05, 0, .06), B + unit(top - B) * .14], t.q(6, 4, 2)), w * .45, n)
    else: T('top', top - unit(top - B) * .01, H + h * .025, w * .44); T('down', H0 - h * .02, B, w * .56)
    for s in (-1, 1):
        if t.L > 1 and s > 0: continue
        y = s * .062 if t.L < 2 else 0; e = np.array([R, y, r]); t.tube('stay', [B + (-.02, s * .02 * (t.L < 2), 0), (R + .17, y * .72, r - .02), e], .0095, t.q(6, 4, 3)); t.tube('stay2', [top + (-.005, s * .014 * (t.L < 2), -.02), (R + .10, y * .80, r + (Z - r) * .42), e], .0085, t.q(6, 4, 3))
        if fork: C = H0 + h * .035; k = np.array([C[0], y * .95, C[2]]); t.tube('blade', curve([k + (0, 0, .012), k + h * .11, (F - .035, y * .95, r + .10), (F, y * .95, r)], t.q(6, 4, 2)), .0125, t.q(7, 4, 3)); t.L < 2 and s > 0 and t.tube('crown', [C + (0, -.062, .006), C + (0, .062, .006)], .015, n, True)
    T('post', top + (top - B) * .04, top + unit(top - B) * .13, .0135); return B, top, H, H0, h
def cables(t, x, z, H, seedy=0):
    if t.L > 0: return
    t.use('rubber', color='#101011', den=160)
    for s in (-1, 1): t.tube('@cable', curve([(x - .02, s * .16, z), (x + .09, s * .11, z + .04), (x + .11, s * .02, z - .05), (H[0] + .02, s * -.02, H[2] - .06), (H[0] - .10, s * .012, H[2] - .10)], 9), .0028, 4)
def mechs(t, B, R, r, disc=False):
    """Brakes and what shifts the chain."""
    if t.L > 0: return
    t.use('alu', bright=.6, den=240); t.tube('@cage', [(R + .015, .055, r - .04), (R + .035, .055, r - .10), (R + .02, .055, r - .145)], .010, 5, squash=.4); t.box('@arch', R + .005, -.03, r * 2 + .008, R + .02, .03, r * 2 + .03, .004, 'tb')
    t.use('lamp', color='#7a1410', den=200); t.box('@reflector', R + .02, -.02, r * 2 + .10, R + .034, .02, r * 2 + .135, .003, 'tb')
def tapewrap(t, n, on, z, x, col='#c9c5b8'): [t.decal('fill', x + i * .01, 0, z + i * .06, .05, .06, d=(0, 1, 0), col=col, rough=.6, on=on) for i in range(n)]
W1 = dict(den=230, far=(6, 24, 120), cast=3)
U = 'frameof wheel train bars saddle cables mechs ulock heavychain guardof crate_ wires arc S '
@thing(**W1, uses=U)
def bike0(t):
    """The black town bike of twenty winters: drop bars turned, a milk crate tied on behind, chain gone brown."""
    R, F, r = -.49, .57, .34; B, top, H, H0, h = frameof(t, R, F, r, .80, dict(color='#c9cac6', gloss=.42, wear=.75, rust=1, dirt=1.3, foot=.5, tint=1)); wheel(t, R, r, .017); wheel(t, F, r, .017); train(t, (B[0], B[2]), (R, r), crank=28); z = H[2] + .055; t.use('chrome', den=220, spots=.8); t.tube('stem', [H + h * .02, H - h * .055 + (.0, 0, .0), H - h * .06 + (.075, 0, .012)], .012, t.q(7, 4, 3), True); x = H[0] - h[0] * .06 + .075; bars(t, x, H[2] + .069, 'drop'); saddle(t, top[0] - .055, top[2] + .165); cables(t, x, H[2] + .06, H); mechs(t, B, R, r)
    t.use('galv', bright=.6, wear=.25, den=200); [t.tube('rackt', [(R, s * .07, r), (R - .05, s * .075, r * 2 + .06), (R + .28, s * .06, r * 2 + .065)], .005, t.q(5, 3)) for s in (-1, 1) if t.L < 2]; crate_(t, R - .02, r * 2 + .07, '#8e2b22'); heavychain(t, top[0] + .02, .60)
@thing(**W1, uses=U)
def bike1(t):
    """One gear, thin tyres, a fine frame: somebody has taken the front wheel, the fork rests on the ground."""
    R, F, r = -.49, .57, .34; tip = 13.5; t.use('enamel', color='#d6d6d2')
    with t.at(np.array([[math.cos(math.radians(tip)), 0, math.sin(math.radians(tip)), 0], [0, 1, 0, 0], [-math.sin(math.radians(tip)), 0, math.cos(math.radians(tip)), 0], [0, 0, 0, 1.]]) @ np.eye(4)):
        pass
    a = math.asin((r - .012) / (F - R)); M = np.eye(4); M[0, 0], M[0, 2], M[2, 0], M[2, 2] = math.cos(a), math.sin(a), -math.sin(a), math.cos(a); M[:3, 3] = np.array([R, 0, r]) - M[:3, :3] @ np.array([R, 0, r])
    with t.at(M):
        B, top, H, H0, h = frameof(t, R, F, r, .82, dict(color='#d8d8d4', gloss=.25, wear=.35, rust=.7, tint=1, dirt=.9)); wheel(t, R, r, .015, '#17181a'); train(t, (B[0], B[2]), (R, r), crank=-60, col='#222'); t.use('enamel', color='#17181a', gloss=.4, wear=.4, base=('#a4a8ab', .35, 1), den=220); t.tube('stem', [H + h * .02, H - h * .03, H - h * .03 + (.095, 0, .01)], .0135, t.q(7, 4, 3), True); bars(t, H[0] - h[0] * .03 + .095, H[2] + .04, 'flat', .24, '#b5452a'); saddle(t, top[0] - .06, top[2] + .17, '#7a4a2a', .066); ulock(t, B[0] + .15, B[2] + .17, .05, .22)
        if t.L < 1: t.use('alu', bright=.7, den=240); t.tube('axle', [(F, -.055, r), (F, -.066, r)], .008, 6, True); t.tube('axle', [(F, .066, r), (F, .055, r)], .008, 6, True)
@thing(**W1, uses=U)
def bike2(t):
    """Mountain bike with fat tyres that has never seen a mountain; a shop's bag over the saddle against the rain."""
    R, F, r = -.50, .59, .345; B, top, H, H0, h = frameof(t, R, F, r, .72, dict(color='#cfd0cc', gloss=.36, wear=.6, rust=.8, tint=1, dirt=1.6, foot=.7), w=.040, low=-.06); wheel(t, R, r, .028); wheel(t, F, r, .028); train(t, (B[0], B[2]), (R, r), r=.085, crank=80); t.use('enamel', color='#17181a', gloss=.4, wear=.4, den=220); t.tube('stem', [H + h * .02, H - h * .05, H - h * .05 + (.08, 0, .025)], .015, t.q(7, 4, 3), True); x = H[0] - h[0] * .05 + .08; z = H[2] + .073; bars(t, x, z, 'flat', .31); saddle(t, top[0] - .07, top[2] + .20, wide=.08); cables(t, x, z, H); mechs(t, B, R, r)
    t.use('enamel', color='#17181a', gloss=.4, wear=.4, den=220); t.tube('post2', [top, top + unit(top - B) * .19], .0135, t.q(7, 4, 3)); t.use('film', color='#e8e6e0', rough=.3, den=170, dirt=.8); t.lathe('bag', [(.045, top[2] + .135), (.105, top[2] + .165), (.115, top[2] + .20), (.08, top[2] + .235), (0, top[2] + .242)], t.q(12, 7, 0)) if 0 else None; ulock(t, top[0] + .05, .50, .03, .24, 20)
@thing(**W1, uses=U)
def bike3(t):
    """Low step bike with guards, a wire basket and swept bars."""
    R, F, r = -.50, .57, .34; L = dict(color='#d8d8d2', gloss=.3, wear=.5, rust=.9, tint=1, dirt=1.1, foot=.4); B, top, H, H0, h = frameof(t, R, F, r, .70, L, step=True, low=-.10); wheel(t, R, r, .021); wheel(t, F, r, .021); t.use('enamel', **L); guardof(t, R, r, .021, 15, 170); guardof(t, F, r, .021, 35, 160, 'mudf'); train(t, (B[0], B[2]), (R, r), crank=10); t.use('chrome', den=220, spots=.7); t.tube('stem', [H + h * .02, H - h * .12, H - h * .12 + (.05, 0, .01)], .012, t.q(7, 4, 3), True); x, z = H[0] - h[0] * .12 + .05, H[2] + .13; bars(t, x, z, 'swept', .30, '#6b4428'); saddle(t, top[0] - .055, top[2] + .16, '#5a3a24', .098); cables(t, x, z, H); wires(t, F - .02, .80); mechs(t, B, R, r); heavychain(t, top[0] + .04, .52)
    if t.L < 1: t.use('film', color='#e23b2e', den=200, dirt=.4); t.lathe('soda', [(0, .815), (.032, .817), (.032, .93), (.026, .938)], 9)
@paint.mat
def insulated(c, color='#17181b', stripe='#c9d0d2', word='', **k):
    """Bag for hot food: coated cloth, seams, a band that shines in lamps, a zip, spots of sauce."""
    paint.cloth(c, color, None, 0, 's', .62) if 0 else paint.plastic(c, color, .55, 1.2, 0, .6, .3); u = c.fbm(.10, 4, seed=4); c.hgt += .004 * u; e = np.minimum(np.minimum(c.s, c.w - c.s), np.minimum(c.t, c.h - c.t)); c.hgt += .003 * paint.step(.012, .006, e); m = paint.step(.024, .021, np.abs(c.t - c.h * .30)); c.mix(m, paint.C(stripe), .35, .3); z = paint.step(.006, .004, np.abs(c.t - c.h * .10)); c.mix(z, paint.C('#0b0b0c'), .5, .2, -.002); g = c.fbm(.16, 5, seed=9); c.mix(paint.step(.5, .9, g) * .35, paint.C('#8a8478'), .8)
@thing(den=190, far=(6, 24, 130), cast=3, uses=U)
def ebike(t):
    """Bike of a courier: fat tyres, battery wound in tape, mitts on the bars, the big box for the food behind."""
    R, F, r = -.53, .61, .335; B, top, H, H0, h = frameof(t, R, F, r, .70, dict(color='#3a3d41', gloss=.5, wear=.6, rust=.6, dirt=1.6, foot=.7, tint=1), w=.046, low=-.10); wheel(t, R, r, .046, '#17181a'); wheel(t, F, r, .046, '#17181a'); t.use('plastic', color='#151617', den=150, dirt=1.4); guardof(t, R, r, .046, 40, 165); guardof(t, F, r, .046, 45, 150, 'mudf'); train(t, (B[0], B[2]), (R, r), r=.08, crank=-20)
    if t.L < 2:
        t.use('plastic', color='#1a1b1d', den=160, scuff=1, dirt=1)
        with t.at(*((H0 + B) / 2 + (.02, 0, .065)), 0, math.degrees(math.atan2(H0[2] - B[2], H0[0] - B[0])) * -1): t.box('battery', -.19, -.047, -.045, .19, .047, .055, .012, 'tb'); t.decal('fill', .02, -.047, 0, .05, .10, d=(0, -1, 0), col='#c9a21f', on='battery'); t.decal('fill', -.10, .047, 0, .06, .10, d=(0, 1, 0), col='#c5c2b8', on='battery')
        t.use('galv', bright=.5, wear=.25, den=160); [t.tube('rackt', [(R, s * .09, r), (R - .06, s * .10, r * 2 + .10), (R + .32, s * .09, r * 2 + .11)], .007, t.q(5, 3)) for s in (-1, 1)]
    t.use('enamel', color='#1b1c1e', gloss=.5, wear=.5, den=200); t.tube('stem', [H + h * .02, H - h * .14, H - h * .14 + (.06, 0, .02)], .016, t.q(7, 4, 3), True); x, z = H[0] - h[0] * .14 + .06, H[2] + .155; bars(t, x, z, 'flat', .32); saddle(t, top[0] - .05, top[2] + .17, wide=.11); cables(t, x, z, H); t.use('film', color='#1a1b1d', den=170, rough=.45, dirt=.8)
    for s in (-1, 1):   # the mitts
        with t.at(x - .02, s * .215, z, s * 12): t.sheet('mitt', _mitt(t), .42, .26, close=True)
    t.use('insulated', den=190, tint=0); X0, X1, z0, z1 = R - .27, R + .19, r * 2 + .115, r * 2 + .575; t.box('box', X0, -.225, z0, X1, .225, z1, .02, 't', share=True); [t.decal('text', (X0 + X1) / 2, s * .225, z0 + .20, .30, .085, d=(0, s, 0), lines=['FAST & HOT'], ink='#e9e7de', font_='anton', worn=.3, on='box') for s in (-1, 1)]; t.decal('sign', X0, 0, z0 + .30, .20, .16, d=(-1, 0, 0), img=lambda W, H2: sticker(W, H2, 6), on='box', worn=.3); t.decal('groove', (X0 + X1) / 2, 0, z1, .40, .40, d=(0, 0, 1), on='box', wide=.004)
    if t.L < 1: t.use('glass', layer='solid', color='#0b0d10', alpha=1) if 0 else t.use('plastic', color='#0c0d10', rough=.12, grain=0, den=260); t.box('phone', x - .02, -.038, z + .03, x - .008, .038, z + .175, .003, 'tb'); t.use('lamp', color='#5a0d0a', den=200); t.box('tail', R - .30, -.03, z0 - .06, R - .285, .03, z0 - .02, .003, 'tb'); t.use('lamp', color='#c9ccc8', den=200); t.box('front', H0[0] + .06, -.03, H0[2] + .05, H0[0] + .10, .03, H0[2] + .10, .006, 'tb')
    heavychain(t, top[0] + .04, .50)
def _mitt(t):
    """A padded cover for a hand: a soft bag, wide toward the rider."""
    m, k = t.q(5, 3, 2), t.q(10, 7, 4); G = []
    for i in range(m + 1): u = i / m; c = np.array([.09 - .22 * u, 0, .015 - .05 * u * u]); a, b = (.03 + .085 * math.sqrt(u)) * (1 if i < m else .92), (.03 + .070 * math.sqrt(u)); G.append([(c[0], c[1] + a * math.cos(q), c[2] + b * math.sin(q)) for q in np.linspace(0, tau, k + 1)])
    return np.array(G)
# ---------------------------------------------------------------- the moped of the food couriers
def loft(t, key, secs, m, w, h, n=2.6):
    """A smooth body along x: sections (x, bottom, top, half width[, how boxy])."""
    G = []
    for s in secs: e = 2 / (s[4] if len(s) > 4 else n); f = lambda v: math.copysign(abs(v) ** e, v); G.append([(s[0], f(math.cos(a)) * s[3], (s[1] + s[2]) / 2 + f(math.sin(a)) * (s[2] - s[1]) / 2) for a in np.linspace(0, tau, m + 1)])
    G = np.array([[(s[0], 0, (s[1] + s[2]) / 2)] * (m + 1) for s in secs[:1]] + G + [[(s[0], 0, (s[1] + s[2]) / 2)] * (m + 1) for s in secs[-1:]]); t.sheet(key, G, w, h, close=True)
@thing(den=170, far=(8, 30, 140), cast=3, uses='loft wheel arc')
def moped(t):
    """Step-through moped with a crate, plate gone, both flanks scraped."""
    R, F, r = -.62, .62, .235; m = t.q(14, 9, 6); P = dict(color='#d3d2cc', gloss=.28, wear=.55, rust=.5, base=('#2a2b2d', .6, 0), dirt=1.2, foot=.4, tint=1)
    for x in (R, F):
        if t.L > 1: wheel(t, x, r, .05); continue
        t.use('rubber', color='#19191a', den=150, dirt=1.4)
        with t.at(x, 0, r, 0, 0, 90): [t.lathe('@tyremo', [(r - .075, -.035), (r - .03, -.05), (r - .004, -.028), (r, 0), (r - .004, .028), (r - .03, .05), (r - .075, .035)] if t.L < 1 else [(r - .075, -.035), (r - .02, -.05), (r, 0), (r - .02, .05), (r - .075, .035)], t.q(7, 3), i * 90, i * 90 + 90, sharp=60) for i in range(4)]; t.use('alu', bright=.7, dirt=1.4, den=150); [t.lathe('@rimmo', [(r - .07, s * -.034), (r - .085, s * -.02), (.05, s * -.030), (0, s * -.034)][::s], t.q(14, 8), sharp=30) for s in (1, -1)]
    t.use('enamel', **P); loft(t, 'tail', [(-.93, .56, .66, .06), (-.86, .47, .71, .13), (-.62, .42, .735, .17), (-.36, .34, .73, .17), (-.12, .28, .69, .15), (-.03, .27, .42, .14)], m, .9, .9); loft(t, 'floor', [(-.08, .245, .325, .16, 5), (.10, .24, .325, .185, 5), (.30, .25, .34, .17, 5)], m, .5, .4)
    Z = [(.28, .27, .15), (.375, .42, .185), (.415, .62, .20), (.40, .80, .175), (.375, .94, .09)]; G = np.array([[(x - .045 * (1 - v * v) * -1 - .03 * v * v, v * w, z) for v in np.linspace(-1, 1, t.q(7, 4, 3))] for x, z, w in Z[::-1]]); t.sheet('shield', G, .38, .72, two=True)
    if t.L < 2: a = np.radians(np.linspace(20, 140, t.q(8, 4) + 1)); G = np.array([[(F + (r + .03 - .012 * abs(v)) * math.cos(q), v * .062, r + (r + .03 - .012 * abs(v)) * math.sin(q)) for v in (-1, 0, 1)] for q in a]); t.sheet('mud', G[::-1], .13, .55, two=True)
    t.use('rubber', color='#1b1b1c', den=150, dirt=.8); loft(t, 'seat', [(-.72, .715, .80, .10), (-.60, .72, .83, .135), (-.36, .725, .815, .135), (-.14, .70, .79, .11), (-.04, .68, .745, .06)], m, .5, .7)
    for s in (-1, 1): t.L < 1 and t.decal('sign', -.5, s * .17, .56, .12, .10, d=(0, s, 0), img=lambda W, H, q=s: sticker(W, H, 17 + q), on='tail', deep=.08); t.decal('scratches', -.45, s * .17, .50, .5, .2, d=(0, s, 0), n=26, on='tail', deep=.1, col='#3a3b3d', seed=s + 4)
    n = t.q(7, 4, 3)
    if t.L < 2: t.use('steel', color='#4a4540', den=150); t.tube('pipe', [(-.40, -.13, r + .10), (-.58, -.14, r - .02), (-.72, -.15, r + .02), (-.90, -.155, r + .08)], [.016, .02, .045, .04], n, True); t.use('enamel', color='#1d1e20', wear=.4, den=150); [t.tube('arm', [(-.36, s * .10, .34), (R, s * .105, r)], .028, n, True) for s in (-1, 1)]; t.use('alu', bright=.6, den=170); [t.tube('fork', [(F - .13, s * .075, .60), (F, s * .08, r + .01)], .021, n) for s in (-1, 1)]; t.tube('prop', [(-.04, -.03, .26), (.03, -.18, .02)], .009, t.q(5, 3)) if t.L < 1 else None
    t.use('enamel', **P); loft(t, 'nose', [(.36, .93, 1.03, .10), (.42, .90, 1.05, .115), (.49, .90, 1.03, .09)], m, .35, .16) if t.L < 2 else None; t.use('rubber', color='#151516', den=150); t.tube('bar', [(.33, -.36, 1.035), (.37, -.18, 1.02), (.38, 0, 1.0), (.37, .18, 1.02), (.33, .36, 1.035)], .015, n, True); t.L < 2 and [t.tube('grip', [(.327, s * .385, 1.037), (.34, s * .25, 1.028)][::s], .021, n, True) for s in (-1, 1)]
    if t.L < 1:
        t.use('plastic', color='#151617', den=180); [t.tube('mir', [(.36, s * .24, 1.03), (.37, s * .31, 1.22)], .005, 5) for s in (-1, 1)]; [t.box('mirror', .352, s * .34 - .06, 1.19, .38, s * .34 + .06, 1.28, .01, 'tb') for s in (-1, 1)]
    t.use('lamp', color='#c9ccc8', den=170)
    with t.at(.492, 0, .965, 0, 90): t.lathe('lamp', [(.052, -.02), (.05, .012), (.03, .022), (0, .026)], t.q(12, 6, 0))
    t.use('lamp', color='#5a0d0a', den=170); t.L < 2 and t.box('tail2', -.955, -.07, .59, -.92, .07, .65, .004, 'tb'); crate2(t)
def crate2(t):
    t.use('insulated', den=150); t.box('case', -1.10, -.21, .815, -.68, .21, 1.22, .02, 't', share=True); [t.decal('text', -.89, s * .21, .98, .28, .07, d=(0, s, 0), lines=['HOT INSIDE'], ink='#e9e7de', font_='anton', worn=.3, on='case') for s in (-1, 1)]
# ---------------------------------------------------------------- the city's shared bikes and their docks
@thing(den=170, far=(6, 24, 130), cast=3, uses=U)
def sharebike(t):
    """Heavy blue bike with a low frame, guards over everything and a bag of straps in front (no brand)."""
    R, F, r = -.52, .60, .33; C = dict(color='#1b4fa3', gloss=.3, wear=.3, rust=.2, base=('#9a9fa2', .4, 1), dirt=1, tint=1); B, top, H, H0, h = frameof(t, R, F, r, .66, C, w=.058, step=True, low=-.16); wheel(t, R, r, .026, '#17181a'); wheel(t, F, r, .026, '#17181a'); t.use('enamel', **C); guardof(t, R, r, .030, -10, 175); guardof(t, F, r, .030, 25, 165, 'mudf')
    if t.L < 2: t.use('plastic', color='#9a9fa3', den=150); t.box('case', B[0] - .30, .035, B[2] - .06, B[0] + .11, .062, B[2] + .075, .02, 'tb')
    train(t, (B[0], B[2]), (R, r), r=.075, crank=15); t.use('plastic', color='#8f9498', den=170, dirt=.8); t.tube('stem', [H + h * .02, H - h * .22, H - h * .22 + (.03, 0, .01)], .022, t.q(7, 4, 3), True); x, z = H[0] - h[0] * .22 + .03, H[2] + .22; bars(t, x, z, 'swept', .30); t.use('plastic', color='#2a2d31', den=170); t.box('pod', x - .05, -.07, z - .03, x + .05, .07, z + .05, .02, 'tb' if t.L < 2 else 't'); saddle(t, top[0] - .055, top[2] + .20, wide=.105); t.use('alu', bright=.7, den=170); t.tube('post2', [top, top + unit(top - B) * .19], .016, t.q(7, 4, 3)); t.use('plastic', color='#8f9498', den=150, dirt=.9)
    X = F - .02; G = [(X - .13, .72), (X + .14, .76), (X + .17, .99), (X + .15, 1.0), (X + .12, .78), (X - .13, .74)]; t.box('tray', X - .13, -.15, .73, X + .13, .15, .75, .004, 'tb'); [t.box('trayside', X - .13, s * .15 - .008, .74, X + .13, s * .15 + .008, .90, .006, 'tb') for s in (-1, 1)]; t.box('trayfront', X + .12, -.15, .74, X + .14, .15, .98, .006, 'tb'); t.use('rubber', color='#141415', den=150); t.L < 1 and t.tube('strap', [(X + .13, -.10, .96), (X - .02, -.08, 1.0), (X - .13, -.05, .84)], .005, 4) ; t.use('lamp', color='#c9ccc8', den=150); t.L < 2 and t.box('front', X + .14, -.03, .80, X + .155, .03, .85, .003, 'tb')
@thing(den=110, far=(8, 32, 130), cast=3)
def dock(t):
    """One dock for a shared bike with its share of the steel plates; x points at the sidewalk, a bike comes from behind."""
    P = .355; t.use('galv', bright=.55, dull=.4, wear=.2, dirt=1.6, foot=0); t.box('plate', -.34, -P, 0, .36, P, .03, .003, 't'); t.L < 2 and t.box('ramp', -.62, -.05, 0, -.30, .05, .045, .006, 't'); t.decal('slots', .30, 0, .03, .05, .6, d=(0, 0, 1), nx=1, ny=6, share=.4, on='plate'); t.use('plastic', color='#8b9094', den=170, scuff=.9, dirt=1.1)
    with t.at(np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])): t.prism('body', soft([(-.12, .03), (.26, .03), (.17, .74), (.09, .81), (-.02, .79), (-.03, .52)], .02, t.q(3, 1, 0)), -.085, .085, .008, 'tb', share=True)
    t.use('plastic', color='#141518', den=190); t.L < 2 and t.box('mouth', -.125, -.03, .40, -.03, .03, .66, .006, ''); t.decal('fill', .115, 0, .79, .03, .05, d=(.66, 0, .75), r=.004, col='#2ecc5a', rough=.3, on='body', deep=.04); t.decal('text', .22, 0, .42, .09, .06, lines=['2417'], ink='#2a2d30', on='body', deep=.06)
@thing(den=100, far=(9, 36, 180), cast=3, uses='_map')
def dockpost(t):
    """Where one pays for a shared bike: a pillar with a screen, the sun panel on its mast, a board with a map."""
    t.use('galv', bright=.55, dull=.4, wear=.2, dirt=1.6); t.box('plate', -.34, -.62, 0, .36, .62, .03, .003, 't'); t.use('plastic', color='#8b9094', scuff=.8, dirt=1); t.box('pillar', -.13, -.42, .03, .13, .02, 1.52, .015, 't', share=True); t.decal('fill', .13, -.2, 1.44, .40, .13, col='#1b4fa3', on='pillar'); t.decal('fill', -.13, -.2, 1.44, .40, .13, d=(-1, 0, 0), col='#1b4fa3', on='pillar')
    for s in (-1, 1): d = (s, 0, 0); t.decal('sign', s * .13, -.2, 1.15, .30, .24, d=d, img=lambda W, H: _map(W, H, 3), rough=.15, on='pillar', peel=0); t.decal('fill', s * .13, -.2, .89, .13, .09, d=d, col='#17191c', on='pillar'); t.decal('fill', s * .13, -.08, .89, .05, .09, d=d, col='#c9a21f', on='pillar')
    t.use('galv', bright=.7, den=130); t.tube('mast', [(0, -.2, 1.5), (0, -.2, 3.38)], .035, t.q(10, 6, 3)); t.use('plastic', color='#0d1424', rough=.12, grain=0, den=60)
    with t.at(0, -.2, 3.42, 0, 20): t.box('sun', -.32, -.55, 0, .32, .55, .03, .003, 'tb')
    t.use('plastic', color='#8b9094', den=90); t.box('board', -.05, .20, .03, .05, 1.16, 2.12, .008, 't')
    for s in (-1, 1): t.decal('sign', s * .05, .68, 1.22, .84, 1.34, d=(s, 0, 0), img=lambda W, H, q=s: _map(W, H, q), rough=.2, on='board', peel=0, worn=.1); t.decal('fill', s * .05, .68, 1.98, .84, .17, d=(s, 0, 0), col='#1b4fa3', on='board')
def _map(W, H, i):
    """A made-up piece of town with blue points for the docks."""
    im, d, w, h = pics.canvas(W, H, '#e9ece6'); r = random.Random(i + 7); d.polygon([(0, 0), (w * .14, 0), (w * .2, h), (0, h)], fill='#b7d6ea'); d.rectangle([w * .55, h * .3, w * .8, h * .55], fill='#bfdcb0')
    for k in range(12): x = w * (.2 + .075 * k); d.line([(x, 0), (x + w * .06, h)], fill='#ffffff', width=max(2, int(w * .012)))
    for k in range(16): y = h * k / 15; d.line([(w * .15, y), (w, y - h * .05)], fill='#ffffff', width=max(2, int(w * .010)))
    for k in range(22): x, y = r.uniform(.22, .95) * w, r.uniform(.05, .95) * h; d.ellipse([x - w * .012, y - w * .012, x + w * .012, y + w * .012], fill='#1b4fa3')
    d.ellipse([w * .48, h * .6, w * .53, h * .6 + w * .05], fill='#d8453a'); return pics.done(im, W, H)
