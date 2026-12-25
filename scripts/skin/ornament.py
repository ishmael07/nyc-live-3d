# What New York's masons, terracotta works and iron founders set into their fronts between 1870 and 1935: panels, running bands, lintels, friezes, keystones, capitals.
import numpy as np
from carve import Slab, TAU
pi, cos, sin = np.pi, np.cos, np.sin
def arc(x, y, r, a, b, n=40, ry=None): t = np.linspace(a, b, n); return list(zip(x + cos(t) * r, y + sin(t) * (ry or r)))

# ---------------------------------------------------------------- panels, 1 m square, 256 px
def fountain(s):  # Art Deco: water that rises and falls over in arcs
    s.frame(.02, .035, .012, .008)
    for i, (r, y) in enumerate(((.40, .20), (.31, .20), (.22, .20), (.13, .20))):
        for k in (-1, 1): s.tube(arc(.5 + k * r / 2, y + .28 + i * .04, r / 2, pi if k > 0 else 0, 0 if k > 0 else pi, ry=.33 - i * .045), .021, .012, .9); s.leaf(.5 + k * (r + .005), y + .30 + i * .04, -pi / 2, .17 + .02 * i, .055, .022)
    for i in range(7): x = .5 + (i - 3) * .115; s.lift(s.rect(x - .042, .055, x + .042, .20 + .05 * (3 - abs(i - 3)) / 3), .026, .03)
    s.tube([(.5, .2), (.5, .93)], .026, .012); s.flower(.5, .86, .085, 9, .03)
def chevrons(s):
    s.frame(.02, .03, .012, .01)
    for i in range(6): y = .10 + i * .135; s.tube([(.07, y + .16), (.285, y), (.5, y + .16), (.715, y), (.93, y + .16)], .024, .024, .95)
    for x in (.285, .715): s.tube([(x, .06), (x, .94)], .014)
    s.lift(s.rect(.47, .05, .53, .95), .034, .03)
def deco_flowers(s):
    s.frame(.02, .03, .012, .012)
    for x, y, R, n in ((.31, .66, .17, 8), (.69, .66, .17, 8), (.5, .33, .20, 10)): s.flower(x, y, R, n, .036, eye=.3, two=True)
    for k in (-1, 1): s.spiral(.5 + k * .36, .24, .10, 1.6, .018, pi / 2, -k); s.spiral(.5 + k * .15, .90, .055, 1.3, .013, -pi / 2, k); s.leaf(.5 + k * .33, .36, pi / 2 + k * .3, .18, .07, .024); s.leaf(.5 + k * .19, .12, pi / 2 - k * 1.1, .18, .07, .024)
def ziggurat(s):
    n = 9
    for i in range(n): x = .5 + (i - 4) * .105; h = .94 - .115 * abs(i - 4); s.lift(s.rect(x - .046, .03, x + .046, h), .045 - .004 * abs(i - 4), .045); s.lift(s.rect(x - .046, h - .05, x + .046, h), .058 - .004 * abs(i - 4), .02, 'bevel')
    s.lift(s.rect(.03, .0, .97, .07), .05, .02)
def lozenge(s):
    s.frame(.02, .05, .02, .018); s.frame(.10, .02, .008)
    p = [(.5, .87), (.87, .5), (.5, .13), (.13, .5), (.5, .87)]; s.tube(p, .022); s.lift(s.poly([(.5, .80), (.80, .5), (.5, .20), (.20, .5)]), .012, .02, 'bevel'); s.flower(.5, .5, .20, 8, .045, two=True)
    for x in (.2, .8):
        for y in (.2, .8): a = np.arctan2(.5 - y, .5 - x); s.leaf(x - .06 * cos(a), y - .06 * sin(a), a, .16, .09, .028); s.lift(s.disc(x - .05 * cos(a), y - .05 * sin(a), .03), .03, .03)
def gothic(s):
    s.frame(.015, .03, .015, .03)
    for i in range(3):
        x = .2 + .3 * i; w = .125
        for k in (-1, 1): s.tube([(x + k * w, .06), (x + k * w, .52)], .018); s.tube([(x + k * w * cos(t * 1.05), .52 + .25 * sin(t * 1.05) + (.06 * t if t > .8 else 0)) for t in np.linspace(0, 1.32, 16)], .018, .016)
        for k in (-1, 1): s.tube(arc(x + k * .055, .55, .055, 0 if k < 0 else pi, pi if k < 0 else 0), .011)
        s.tube(arc(x, .61, .055, -.4, pi + .4), .011); s.lift(s.disc(x, .06, .07), .02, .04)
        s.flower(x, .30, .055, 4, .02)
    for i in range(2): x = .35 + .3 * i; s.tube(arc(x, .83, .075, 0, TAU), .014); s.flower(x, .83, .055, 4, .024, turn=pi / 4)
    for x in (.09, .91): s.leaf(x, .72, pi / 2, .16, .08, .024)
def shield(s):
    s.frame(.02, .045, .018, .016); t = np.linspace(0, 1, 24); r = [(.5 + .17 * (1 - .55 * q ** 3) * (1 if q < 1 else 1), .74 - .46 * q) for q in t]; m = s.poly([(.5 + (x - .5) * (1 - max(0, (.52 - y) / .24) ** 2), y) for x, y in r] + [(.5 - (x - .5) * (1 - max(0, (.52 - y) / .24) ** 2), y) for x, y in r][::-1]); s.lift(m, .05, .09)
    s.groove([(.5, .73), (.5, .30)], .012, .012); s.groove([(.35, .58), (.65, .58)], .012, .010)
    for k in (-1, 1):
        s.spiral(.5 + k * .13, .79, .062, 1.3, .017, pi * (k < 0), -k)
        for i in range(6): a = pi / 2 - k * (1.9 - i * .32); x = .5 + k * (.22 + .10 * sin(i * .62)); y = .20 + i * .095; s.leaf(x, y, pi / 2 - k * (.75 - .1 * i), .14, .058, .028); s.leaf(x, y, pi / 2 + k * .5, .11, .05, .024); s.lift(s.disc(x + k * .045, y + .035, .017), .03, .017)
        s.tube([(.5 + k * q, .15 + .5 * abs(q) ** 1.1 * 1.6) for q in np.linspace(.0, .33, 12)], .013, .006)
    s.flower(.5, .15, .05, 6, .03)
def roundel(s):
    s.frame(.02, .04, .016, .012); s.tube(arc(.5, .5, .335, 0, TAU, 80), .028); s.tube(arc(.5, .5, .27, 0, TAU, 80), .010)
    for i in range(28): a = i / 28 * TAU; s.lift(s.disc(.5 + .302 * cos(a), .5 + .302 * sin(a), .012), .02, .012)
    s.flower(.5, .5, .235, 8, .05, two=True)
    for i in range(4): a = pi / 4 + i * pi / 2; s.leaf(.5 + .37 * cos(a), .5 + .37 * sin(a), a, .22, .11, .03); s.leaf(.5 + .38 * cos(a), .5 + .38 * sin(a), a + .75, .13, .055, .022); s.leaf(.5 + .38 * cos(a), .5 + .38 * sin(a), a - .75, .13, .055, .022)
def iron(s):  # the panel under a loft window: a frame screwed on, a raised field with cut corners
    s.frame(.0, .06, .012); s.frame(.10, .035, .014, .012); c = .09; p = [(.20 + c, .20), (.80 - c, .20), (.80, .20 + c), (.80, .80 - c), (.80 - c, .80), (.20 + c, .80), (.20, .80 - c), (.20, .20 + c)]; s.lift(s.poly(p), .030, .045, 'bevel'); s.tube(p + p[:1], .010, base=.006)
    s.flower(.5, .5, .12, 8, .03, base=.028)
    for x in (.055, .945):
        for y in (.055, .945): s.lift(s.disc(x, y, .022), .024, .022)
def rinceau(s):  # scrolls of acanthus either side of a stem
    s.frame(.02, .03, .014, .012); s.tube([(.5, .06), (.5, .9)], .018, .010)
    for k in (-1, 1):
        for x, y, R, a in ((.27, .33, .15, -.2), (.29, .72, .115, -.2)):
            X = .5 + k * (.5 - x); s.spiral(X, y, R, 1.45, .021, a if k > 0 else pi - a, k); s.flower(X, y, R * .42, 6, .03)
            for i in range(5): b = (i / 5 * 1.7 + .1) * pi; X1 = X + cos(b) * R * (1 if k > 0 else -1); s.leaf(X1, y + sin(b) * R, (b if k > 0 else pi - b) + k * .6, .115, .052, .026)
        s.leaf(.5, .10, pi / 2 - k * .95, .20, .085, .03, lobes=4)
    s.flower(.5, .90, .06, 7, .03)
def shell(s):
    s.frame(.02, .035, .014, .012); y0 = .20
    for i in range(11): a = pi * (.04 + .92 * i / 10); L = .60 * (.86 + .14 * sin(a)); s.tube([(.5 + cos(a) * .07, y0 + sin(a) * .07), (.5 + cos(a) * L * .72, y0 + sin(a) * L)], .013, .046, .8); s.lift(s.disc(.5 + cos(a) * L * .72, y0 + sin(a) * L, .047), .036, .047)
    for k in (-1, 1): s.spiral(.5 + k * .13, y0 - .02, .075, 1.3, .021, pi / 2, -k); s.leaf(.5 + k * .20, y0 - .03, pi / 2 - k * 1.45, .22, .075, .026)
    s.lift(s.disc(.5, y0, .06), .05, .06)
def festoon(s):
    s.frame(.02, .04, .016, .012); s.swag(.17, .83, .70, .34, .042, .9, beads=9)
    for x in (.17, .83):
        s.flower(x, .72, .075, 8, .036)
        for i in range(4): s.leaf(x, .64 - .10 * i, -pi / 2 + (.35 if i % 2 else -.35), .15, .055, .026); s.lift(s.disc(x, .60 - .10 * i, .02), .028, .02)
        for k in (-1, 1): s.tube([(x, .78), (x + k * .05, .86), (x + k * .02, .91)], .014, .006)
    s.lift(s.disc(.5, .20, .05), .02, .05)
def sunflower(s):  # Queen Anne: a sunflower in its pot, cut into red terracotta
    s.frame(.015, .05, .02, .02); s.frame(.085, .015, .006); x, y = .5, .62; s.flower(x, y, .27, 14, .034, eye=.50, two=True)
    for i in range(3):
        for j in range(6 + 5 * i): a = j / (6 + 5 * i) * TAU + i; s.lift(s.disc(x + cos(a) * (.035 + .036 * i), y + sin(a) * (.035 + .036 * i), .014), .058, .014)
    s.tube([(x, .10), (x, .40)], .019)
    for k in (-1, 1): s.leaf(x, .14, pi / 2 - k * 1.0, .33, .14, .034, lobes=5, curl=k * .5); s.leaf(x, .24, pi / 2 - k * 1.3, .30, .11, .030, lobes=4, curl=k * .7)
def wreath(s):
    s.frame(.02, .045, .018, .014)
    for i in range(26): a = i / 26 * TAU; r = .27 + .012 * (-1) ** i; X, Y = .5 + r * cos(a), .52 + r * sin(a); w = pi / 2 if cos(a) > 0 else -pi / 2; s.leaf(X, Y, a + w + .45, .12, .05, .030); s.leaf(X, Y, a + w - .45, .12, .05, .030)
    for i in range(13): a = i / 13 * TAU + .12; s.lift(s.disc(.5 + .27 * cos(a), .52 + .27 * sin(a), .016), .04, .016)
    for k in (-1, 1): s.tube([(.5, .25), (.5 + k * .10, .19), (.5 + k * .17, .11)], .020, .012); s.tube([(.5, .25), (.5 + k * .06, .31), (.5 + k * .10, .25), (.5, .25)], .015)
    s.flower(.5, .52, .10, 6, .035)
def strap(s):
    s.frame(.02, .035, .014, .014)
    for q in (0, 1):
        t = np.linspace(0, 1, 70); p = [(.5 + .25 * sin(u * TAU * 1.0 + q * pi), .08 + .84 * u) for u in t]; s.tube(p, .032, .032, .75)
        s.groove(p, .010, .012)
    for y in (.29, .71): s.flower(.5, y, .085, 6, .03)
    for x in (.14, .86):
        for y in (.13, .5, .87): s.lift(s.disc(x, y, .035), .026, .035)
def field(s): s.frame(.02, .05, .022, .02); s.frame(.115, .03, .012, .008); s.lift(s.rect(.22, .22, .78, .78), .022, .05, 'bevel')
PANELS = [fountain, chevrons, deco_flowers, ziggurat, lozenge, gothic, shield, roundel, iron, rinceau, shell, festoon, sunflower, wreath, strap, field]

# ---------------------------------------------------------------- bands that run on, 2.032 m long and .254 m high, 1024 x 128 px
BW, BH = 2.032, .254
def edges(s, h=.012): s.tube([(-.1, .014), (BW + .1, .014)], .012, h=h / .012); s.tube([(-.1, BH - .014), (BW + .1, BH - .014)], .012, h=h / .012)
def egg(s):
    n = 12; d = BW / n; s.lift(s.rect(-1, BH - .035, 9, BH), .034, .02)
    for i in range(n): x = (i + .5) * d; s.lift(s.disc(x, .135, .046, .082, True), .045, .05, wrap=True); s.tube(arc(x, .15, .063, pi * .98, TAU * 1.01, 24, .118), .009, wrap=True); s.leaf(i * d, .215, -pi / 2, .19, .030, .03, wrap=True)
    for i in range(36): s.lift(s.disc((i + .5) * BW / 36, .013, .013, wrap=True), .014, .013, wrap=True)
def key(s):
    n = 8; d = BW / n; edges(s, .012)
    for i in range(n): x = i * d; p = [(0, .055), (0, .20), (.205, .20), (.205, .095), (.095, .095), (.095, .145), (.15, .145)]; p = [(x + a, b) for a, b in p]; s.lift(np.minimum.reduce([s.dist([a, b], True)[0] for a, b in zip(p, p[1:])]) < .0145, .017, .006, 'bevel', True); s.lift(s.dist([(x, .055), (x + d, .055)], True)[0] < .0145, .017, .006, 'bevel', True)
def guilloche(s):
    n = 8; d = BW / n; edges(s, .010); t = np.linspace(0, BW, 220)
    for q in (0, 1):
        p = [(x, BH / 2 + .070 * sin(x / d * pi * 2 / 2 * 2 / 1 * .5 * 2 + q * pi)) for x in t]; s.tube(p, .022, .022, .7, wrap=True); s.groove(p, .006, .008, True)
    for i in range(n * 2): s.flower((i + .5) * d / 2 + d / 4 * 0, BH / 2, .034, 6, .018, wrap=True)
def rope(s):
    n = 26; d = BW / n; s.z = np.maximum(s.z, .050 * np.sqrt(np.maximum(0, 1 - ((s.y - BH / 2) / .085) ** 2))); u = (s.x + (s.y - BH / 2) * .9) / d; g = np.abs((u % 1) - .5) * 2; s.z = s.z - np.where(np.abs(s.y - BH / 2) < .085, .016 * g ** 3, 0)
    for y in (.026, BH - .026): s.tube([(-.1, y), (BW + .1, y)], .010)
def paterae(s):
    n = 8; d = BW / n; edges(s)
    for i in range(n): x = (i + .5) * d; s.flower(x, BH / 2, .085, 8, .034, two=True, wrap=True); m = s.rect(i * d - .010, .03, i * d + .010, BH - .03) | s.rect(i * d - .010 + BW, .03, i * d + .010 + BW, BH - .03); s.lift(m, .016, .008, 'bevel', True)
def anthemion(s):
    n = 8; d = BW / n; edges(s)
    for i in range(n):
        x = (i + .5) * d
        if i % 2: [s.leaf(x, .05, pi / 2 + a, .165 * (1 - .22 * abs(a)), .030, .026, wrap=True) for a in (-1.15, -.75, -.36, 0, .36, .75, 1.15)]
        else: s.leaf(x, .05, pi / 2, .16, .06, .030, wrap=True); [s.leaf(x, .05, pi / 2 + a, .13, .036, .024, curl=-a * .8, wrap=True) for a in (-.7, .7)]
        for k in (-1, 1): s.spiral(x + k * .062, .062, .032, 1.1, .009, pi / 2, -k, wrap=True)
def swags(s):
    n = 4; d = BW / n; edges(s, .010)
    for i in range(n): s.swag(i * d + .05, (i + 1) * d - .05, .185, .095, .021, .95, beads=9, wrap=True); s.flower(i * d, .165, .055, 8, .028, wrap=True); [s.leaf(i * d, .125, -pi / 2 + a, .085, .03, .02, wrap=True) for a in (-.45, 0, .45)]; s.lift(s.disc((i + .5) * d, .17, .028, wrap=True), .024, .028, wrap=True)
def flutes(s):
    n = 32; d = BW / n; u = ((s.x / d) % 1 - .5) * 2; v = np.clip(np.minimum(s.y - .03, BH - .03 - s.y) / .03, 0, 1); s.z = s.z - .022 * np.sqrt(np.maximum(0, 1 - (u / .78) ** 2)) * np.sqrt(np.maximum(0, 1 - (1 - v) ** 2)); edges(s, .008)
BANDS = [egg, key, guilloche, rope, paterae, anthemion, swags, flutes]

# ---------------------------------------------------------------- lintels, 1.3 x .325 m, 512 x 128 px, drawn as wide as the window they lie on
W, H = 1.3, .325
def ends(s, w=.16, h=.022): [s.lift(s.rect(a, .03, a + w, H - .02), h, .02, 'bevel') for a in (.015, W - .015 - w)]; s.lift(s.rect(-1, H - .045, 9, H), h * 1.3, .02)
def neo_grec(s):  # incised lines, as on the brownstone of the 1870s
    ends(s, .14)
    for y in (.09, .205): s.groove([(.22, y), (W - .22, y)], .010, .014)
    for x in (.22, W - .22): s.groove([(x, .09), (x, .205)], .010, .014)
    s.lift(s.rect(W / 2 - .13, .06, W / 2 + .13, .255), .018, .02, 'bevel'); s.flower(W / 2, .155, .075, 8, .028, base=.014); [s.groove([(x + q, .06), (x + q, .24)], .009, .012) for x in (.045, W - .125) for q in (0, .04, .08)]
def lin_swag(s): ends(s); s.swag(.22, W / 2 - .07, .22, .10, .022, 1, beads=7); s.swag(W / 2 + .07, W - .22, .22, .10, .022, 1, beads=7); s.flower(W / 2, .17, .085, 9, .036, two=True); [s.flower(x, .15, .055, 6, .024, base=.018) for x in (.095, W - .095)]
def lin_fan(s): ends(s, .12); [s.tube([(W / 2 + cos(a) * .05, .05 + sin(a) * .05), (W / 2 + cos(a) * .32, .05 + sin(a) * .215)], .008, .024, .8) for a in np.linspace(.12, pi - .12, 11)]; s.lift(s.disc(W / 2, .05, .05), .04, .05); [s.leaf(W / 2 + k * .36, .07, pi / 2 - k * 1.2, .16, .07, .024) for k in (-1, 1)]
def lin_leaf(s):
    ends(s, .13); s.flower(W / 2, .16, .08, 7, .034)
    for k in (-1, 1): s.spiral(W / 2 + k * .23, .15, .075, 1.3, .016, pi / 2, k); s.spiral(W / 2 + k * .37, .17, .055, 1.2, .013, -pi / 2, -k); [s.leaf(W / 2 + k * x, .15, a, .085, .035, .02) for x, a in ((.13, 1.2), (.13, -1.2), (.30, 1.6), (.30, -1.6))]
def lin_flat(s): s.lift(s.rect(.0, H - .06, W, H), .03, .02); s.lift(s.rect(.03, .03, W - .03, H - .09), .012, .012, 'bevel')
def lin_jack(s):  # five or seven stones that lean on each other, the middle one stands out
    s.z += .02
    for i in range(8): x = (i / 7 - .5); s.groove([(W / 2 + x * W * .86, 0), (W / 2 + x * W * 1.02, H)], .008, .014)
    s.lift(s.poly([(W / 2 - .075, 0), (W / 2 + .075, 0), (W / 2 + .10, H), (W / 2 - .10, H)]), .055, .015, 'bevel')
def lin_dogtooth(s): ends(s, .11); [s.lift(s.poly([(x - .045, .07), (x + .045, .07), (x, .25)]), .036, .045, 'bevel') for x in np.linspace(.20, W - .20, 11)]
def lin_boss(s): ends(s, .2); [s.lift(s.rect(x - .055, .09, x + .055, .235), .030, .05, 'bevel') for x in np.linspace(.32, W - .32, 6)]; [s.flower(x, .155, .06, 8, .026, base=.018) for x in (.115, W - .115)]
LINTELS = [neo_grec, lin_swag, lin_fan, lin_leaf, lin_flat, lin_jack, lin_dogtooth, lin_boss]
# ---- pressed metal between the brackets of a cornice, same size
def frieze_panel(s, f): s.frame(.02, .022, .012, .010); f(s)
FRIEZE = [lambda s: frieze_panel(s, lambda s: (s.swag(.16, W - .16, .235, .12, .026, 1, beads=11), [s.flower(x, .20, .06, 8, .03) for x in (.14, W - .14)])),
          lambda s: frieze_panel(s, lambda s: ([s.lift(s.rect(x, .08, x + .30, H - .08), .024, .03, 'bevel') for x in (.12, .50, .88)], [s.flower(x + .15, H / 2, .055, 8, .024, base=.02) for x in (.12, .50, .88)])),
          lambda s: frieze_panel(s, lambda s: ([s.spiral(W / 2 + k * x, .16, .085, 1.4, .019, pi / 2, k * q) for k in (-1, 1) for x, q in ((.17, 1), (.38, -1))], s.flower(W / 2, .16, .075, 9, .034), [s.leaf(W / 2 + k * x, .16, pi / 2 - k * a, .10, .042, .024) for k in (-1, 1) for x, a in ((.27, .5), (.27, 2.6), (.48, .7), (.48, 2.4))])),
          lambda s: ([s.tube([(x, .05), (x, H - .05)], .016) for x in np.arange(.045, W, .0605)], s.lift(s.rect(-1, 0, 9, .04), .022, .02), s.lift(s.rect(-1, H - .04, 9, H), .022, .02))]
# ---- keystones, .26 x .52 m, 128 x 256 px, and capitals, .6 m square, 256 px
def key_plain(s): s.lift(s.poly([(.06, 0), (.20, 0), (.25, .52), (.01, .52)]), .06, .02, 'bevel'); s.lift(s.rect(0, .46, .26, .52), .075, .02)
def key_scroll(s): s.lift(s.poly([(.065, .02), (.195, .02), (.235, .50), (.025, .50)]), .05, .03); s.spiral(.13, .405, .082, 1.5, .020, 0, 1, base=.046); s.spiral(.13, .095, .056, 1.4, .015, pi, 1, base=.046); s.leaf(.13, .32, -pi / 2, .17, .10, .03, lobes=3, base=.046)
def key_leaf(s): s.lift(s.poly([(.06, .0), (.20, .0), (.25, .52), (.01, .52)]), .04, .02, 'bevel'); [s.leaf(.13, .45, -pi / 2 + a, L, .10, .036, lobes=3, base=.03) for a, L in ((0, .40), (.42, .26), (-.42, .26))]; s.lift(s.disc(.13, .455, .04), .085, .04)
def key_flower(s): s.lift(s.poly([(.05, .0), (.21, .0), (.25, .52), (.01, .52)]), .04, .02, 'bevel'); s.flower(.13, .33, .10, 8, .045, base=.03, two=True); s.leaf(.13, .22, -pi / 2, .19, .08, .03, base=.03)
KEYS = [key_plain, key_scroll, key_leaf, key_flower]
def corinthian(s):
    s.z += .03 * np.sqrt(np.maximum(0, 1 - ((s.x - .3) / .24) ** 2)); s.lift(s.rect(.0, .54, .6, .6), .10, .02); s.lift(s.rect(.05, .0, .55, .035), .05, .018)
    for y, n, L, o in ((.03, 4, .24, .0), (.13, 3, .27, .5)): [s.leaf(.3 + (i + o - (n - 1) / 2 - o * 0) * .135 - (0 if not o else .0675), y, pi / 2, L, .135, .055, lobes=4, base=.03) for i in range(n)]
    for k in (-1, 1): s.spiral(.3 + k * .215, .47, .062, 1.5, .017, pi / 2, -k, base=.05); s.spiral(.3 + k * .06, .48, .042, 1.3, .012, pi / 2, k, base=.05); s.tube([(.3 + k * .12, .33), (.3 + k * .16, .44), (.3 + k * .20, .53)], .013, base=.045)
    s.flower(.3, .565, .038, 6, .03, base=.10)
def ionic(s):
    s.z += .03 * np.sqrt(np.maximum(0, 1 - ((s.x - .3) / .22) ** 2)); s.lift(s.rect(.03, .53, .57, .59), .09, .02); [s.lift(s.disc(.3 + (i - 2) * .075, .40, .028, .045), .055, .03) for i in range(5)]
    for k in (-1, 1): s.spiral(.3 + k * .185, .375, .105, 2.0, .020, pi / 2, -k, h=1.2, base=.045)
    s.tube([(.11, .485), (.3, .468), (.49, .485)], .020, base=.05); s.lift(s.rect(.09, .20, .51, .235), .048, .016); [s.groove([(.3 + (i - 3) * .058, .0), (.3 + (i - 3) * .058, .19)], .02, .02) for i in range(7)]
CAPITALS = [corinthian, ionic]

def bake(what=None):
    """The three pictures: panels, bands, pieces; 1024 px, four numbers 0..1 each."""
    flat = np.array([.5, .5, .5, 1], np.float32); P, B, Q = (np.tile(flat, (1024, 1024, 1)).copy() for _ in range(3))
    for i, f in enumerate(PANELS): s = Slab(1, 1, 256); f(s); r, c = divmod(i, 4); P[r * 256:r * 256 + 256, c * 256:c * 256 + 256] = s.bake()
    for i, f in enumerate(BANDS): s = Slab(BW, BH, 1024); f(s); B[i * 128:i * 128 + 128] = s.bake(True)
    for i, f in enumerate(LINTELS + FRIEZE): s = Slab(W, H, 512, ss=3); f(s); r, c = divmod(i, 2); Q[r * 128:r * 128 + 128, c * 512:c * 512 + 512] = s.bake()
    for i, f in enumerate(KEYS): s = Slab(.26, .52, 128, ss=6); f(s); Q[768:1024, i * 128:i * 128 + 128] = s.bake()
    for i, f in enumerate(CAPITALS): s = Slab(.6, .6, 256, ss=3); f(s); Q[768:1024, 512 + i * 256:768 + i * 256] = s.bake()
    return P, B, Q
def lamp(o, sun=(-.55, .62, .56)):
    """A quick look at it in slanting light."""
    n = o[..., :2] * 2 - 1; z = np.sqrt(np.maximum(0, 1 - (n ** 2).sum(-1))); l = np.array(sun) / np.linalg.norm(sun); d = np.maximum(0, n[..., 0] * l[0] + n[..., 1] * l[1] + z * l[2]); return np.clip(((.16 * o[..., 3] + .95 * d * (.35 + .65 * o[..., 3])) * .62) ** (1 / 2.2), 0, 1)
if __name__ == '__main__':
    import sys, time; from PIL import Image; t = time.time(); r = bake(); print('carved in', round(time.time() - t, 1), 's')
    for n, o in zip(('panels', 'bands', 'pieces'), r): Image.fromarray((lamp(o) * 255).astype(np.uint8)).save(f'{sys.argv[1]}/look-{n}.png'); np.save(f'{sys.argv[1]}/{n}.npy', (o * 255 + .5).astype(np.uint8))
