# Ivy on a wall, and the things that stand in windows: plants, cats, lamps, fans, bottles, books, paper on the glass. Everything is drawn here.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage as nd
pi, TAU = np.pi, 2 * np.pi
N = 1024
rng = lambda s: np.random.Generator(np.random.PCG64(s))

def ivy():
    """2.032 m square, wraps. R, G slopes, B tone, A which leaves are left where the plant thins out (0 bare wall)."""
    r = rng(61); o = np.zeros((N, N, 4), np.float32); o[..., :2] = .5; n = 5200; depth = np.sort(r.random(n)); px = N / 2.032
    for i in range(n):
        d = depth[i]; x, y = r.random(2) * N; R = (.024 + .034 * r.random()) * px * (1 + .25 * d); a = -pi / 2 + r.normal(0, .9); k = int(R * 1.35) + 2; v, u = np.mgrid[-k:k + 1, -k:k + 1].astype(np.float32); X = (u * np.cos(a) - v * np.sin(a)) / R; Y = (u * -np.sin(a) - v * np.cos(a)) / R
        t = np.arctan2(Y, X); q = np.hypot(X, Y); lobe = np.maximum.reduce([l / (1 + 1.55 * np.abs(np.angle(np.exp(1j * (t - w)))) ** 1.15) for w, l in ((0, 1), (1.02, .86), (-1.02, .86), (2.05, .60), (-2.05, .60))]); lobe = np.where(np.abs(t) > 2.75, lobe * .55, lobe); m = q < lobe
        if not m.any(): continue
        vein = np.exp(-(np.minimum.reduce([np.abs(np.sin(t - w)) * q + (np.cos(t - w) < 0) * 9 for w in (0, 1.02, -1.02, 2.05, -2.05)]) / .038) ** 2); tx, ty = r.normal(0, .30, 2); nx = tx + X * .35 + .20 * np.sin(t * 5) * q; ny = ty + Y * .35 + .28 + .1 * np.cos(t * 5) * q; l = np.sqrt(1 + nx * nx + ny * ny); jj, ii = (v + int(y)).astype(int) % N, (u + int(x)).astype(int) % N
        tone = np.clip(.30 + .42 * d + r.normal(0, .07) + .22 * vein - .25 * np.clip(q / lobe - .8, 0, 1), .05, 1); s = o[jj, ii]; s[m] = np.stack([nx / l * .5 + .5, ny / l * .5 + .5, tone, np.full_like(tone, .12 + .88 * d)], -1)[m]; o[jj, ii] = s
        sh = (q < lobe * 1.18) & ~m; s = o[jj, ii]; s[sh, 2] *= .86; o[jj, ii] = s
    return np.clip(o, 0, 1)

# ---------------------------------------------------------------- windows: 8 x 4 cards of 128 x 256 px, 60 px to the metre .. 1.2 m high things stand on the sill at the bottom edge
Z = 6
class Card:
    def __init__(s, seed): s.r = rng(seed); s.im = Image.new('RGBA', (128 * Z, 256 * Z), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def P(s, p): return [(x * 128 * Z, (2 - y) * 128 * Z) for x, y in p]
    def poly(s, p, c): s.d.polygon(s.P(p), fill=tuple(int(v) for v in (*c, 255)[:4]))
    def oval(s, x, y, a, b, c): (x0, y0), (x1, y1) = s.P([(x - a, y + b), (x + a, y - b)]); s.d.ellipse([x0, y0, x1, y1], fill=(*[int(v) for v in c], 255))
    def line(s, p, w, c): s.d.line(s.P(p), fill=(*[int(v) for v in c], 255), width=max(1, int(w * 128 * Z)), joint='curve'); [s.oval(x, y, w / 2, w / 2, c) for x, y in (p[0], p[-1])]
    def leaf(s, x, y, a, L, W, c, bend=0.0, rib=True):
        t = np.linspace(0, 1, 18); b = a + bend * t; cx = x + np.concatenate([[0], np.cumsum(np.cos(b[1:]) * L / 17)]); cy = y + np.concatenate([[0], np.cumsum(np.sin(b[1:]) * L / 17)]); w = W / 2 * np.sin(pi * t ** .75) ** .9; nx, ny = -np.sin(b), np.cos(b); U, V = list(zip(cx + nx * w, cy + ny * w)), list(zip(cx - nx * w, cy - ny * w)); s.poly(U + V[::-1], c); s.poly(U + list(zip(cx, cy))[::-1], [v * 1.22 for v in c])
        if rib: s.d.line(s.P(list(zip(cx, cy))), fill=(*[int(min(255, v * 1.45)) for v in c], 255), width=Z // 3)
    def pot(s, x, y, w, h, c):
        s.poly([(x - w * .38, y), (x + w * .38, y), (x + w * .5, y + h), (x - w * .5, y + h)], c); s.poly([(x - w * .38, y), (x - w * .20, y), (x - w * .26, y + h), (x - w * .5, y + h)], [v * .72 for v in c]); s.poly([(x + w * .10, y), (x + w * .24, y), (x + w * .32, y + h), (x + w * .14, y + h)], [min(255, v * 1.18) for v in c]); s.poly([(x - w * .54, y + h * .80), (x + w * .54, y + h * .80), (x + w * .54, y + h), (x - w * .54, y + h)], [v * 1.06 for v in c])
    def done(s, soft=.0):
        im = s.im.filter(ImageFilter.GaussianBlur(soft * Z)) if soft else s.im; a = np.asarray(im, np.float32).reshape(256, Z, 128, Z, 4) / 255; A = a[..., 3:]; c = (a[..., :3] ** 2.2 * A).sum((1, 3)); w = A.sum((1, 3)); rgb = np.where(w > 0, c / np.maximum(w, 1e-6), 0); al = A.mean((1, 3)); hole = al[..., 0] < .02
        i = nd.distance_transform_edt(hole, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]; return np.concatenate([np.sqrt(np.clip(rgb, 0, 1)), al], -1)  # colours reach over the edge, so that small pictures get no dark rim
G = [(46, 84, 38), (62, 104, 46), (38, 70, 44), (84, 118, 54), (58, 88, 62)]; POT = [(168, 92, 58), (222, 216, 204), (70, 74, 78), (150, 138, 118), (52, 92, 112), (196, 168, 92)]
def sword(c):  # snake plant
    r = c.r; c.pot(.5, 0, .36, .30, POT[1])
    for i in range(13): x = .5 + (i - 6) * .021; c.leaf(x, .28, pi / 2 + (6 - i) * .055 + r.normal(0, .05), .55 + .42 * r.random(), .075, (64 + 20 * r.random(), 92 + 20 * r.random(), 52), r.normal(0, .12))
def bush(c, n=95, h=.75, pot=0, big=.17, col=1):
    r = c.r; c.pot(.5, 0, .38, .30, POT[pot]); [c.line([(.5, .28), (.5 + r.normal(0, .10), .28 + h * (.3 + .5 * r.random()))], .012, (74, 60, 38)) for _ in range(9)]
    for i in range(n): a = r.random() * TAU; q = np.sqrt(r.random()); x, y = .5 + np.cos(a) * q * .34, .34 + h * .46 + np.sin(a) * q * h * .5; g = G[(col + i) % 5]; k = .55 + .75 * (y - .3) / h; c.leaf(x, y, a + r.normal(0, .7), big * (.6 + .6 * r.random()), big * .42, [v * k for v in g], r.normal(0, .5))
def monstera(c):
    r = c.r; c.pot(.5, 0, .36, .28, POT[2])
    for i in range(13):
        a = pi / 2 + (i - 6) * .20 + r.normal(0, .05); L = .52 + .42 * r.random(); x, y = .5 + np.cos(a) * L * .72, .27 + np.sin(a) * L; c.line([(.5, .27), (.5 + np.cos(a) * L * .3, .27 + np.sin(a) * L * .6), (x, y)], .011, (70, 100, 52)); k = .6 + .5 * r.random(); g = [v * k for v in G[1]]; b = a - pi / 2 + r.normal(0, .3)
        for j in range(9): c.leaf(x, y, b - pi / 2 + (j - 4) * .52, .155 - .008 * abs(j - 4), .066, g, 0, False)
def fern(c):
    r = c.r; c.line([(.5, 2), (.5, 1.62)], .008, (120, 110, 90)); c.pot(.5, 1.36, .30, .24, POT[3])
    for i in range(42): a = pi / 2 + (i - 20.5) * .125; L = .42 + .30 * r.random(); t = np.linspace(0, 1, 14); s = 1 if np.cos(a) > 0 else -1; x = .5 + np.cos(a) * L * .8 * t; y = 1.56 + np.sin(a) * L * .45 * t - (.30 + .62 * r.random()) * t ** 2.2; g = [v * (.55 + .6 * r.random()) for v in G[i % 5]]; c.line(list(zip(x, y)), .006, g); [c.leaf(x[j], y[j], np.arctan2(y[j] - y[j - 1], x[j] - x[j - 1]) + k * 1.1, .075 * (1 - j / 18), .022, g, 0, False) for j in range(2, 14) for k in (-1, 1)]
def pothos(c):
    r = c.r; c.pot(.5, 1.02, .34, .24, POT[4])
    for i in range(12):
        x = .5 + (i - 5.5) * .055; y = 1.22; v = 0
        for j in range(int(8 + 16 * r.random())): x += .012 * np.sign(i - 5.5) * (j < 5) + r.normal(0, .010); y -= .046; [c.leaf(x, y, -pi / 2 + k * (.6 + .3 * r.random()), .10, .070, [q * (.65 + .55 * r.random()) for q in G[(i + j) % 5]], 0) for k in (-1, 1) if r.random() < .7]
    for i in range(24): c.leaf(.5 + r.normal(0, .09), 1.24, pi / 2 + r.normal(0, .8), .13, .08, [q * (.8 + .4 * r.random()) for q in G[i % 5]])
def cactus(c):
    c.pot(.32, 0, .24, .18, POT[0]); c.pot(.70, 0, .22, .16, POT[4]); g = (72, 104, 66)
    for x, y0, y1, w in ((.32, .17, .74, .115), (.70, .15, .40, .15)): c.line([(x, y0), (x, y1)], w, g); [c.line([(x + k * w, y0), (x + k * w, y1)], .006, [v * 1.35 for v in g]) for k in (-.28, 0, .28)]
    c.line([(.32, .42), (.46, .44), (.47, .60)], .07, g); c.line([(.32, .34), (.20, .37), (.19, .50)], .065, g); c.oval(.70, .43, .035, .03, (206, 88, 110))
def orchid(c):
    r = c.r; c.pot(.5, 0, .26, .24, POT[1]); [c.leaf(.5, .23, pi / 2 + a, .30, .085, G[2], a * .7) for a in (-1.2, -.7, .6, 1.1)]
    for s in (-1, 1): t = np.linspace(0, 1, 12); X, Y = .5 + s * .30 * t ** 1.8, .24 + .82 * t - .14 * t ** 4; c.line(list(zip(X, Y)), .010, (84, 104, 58)); [[c.oval(X[j] + np.cos(a) * .042, Y[j] - .01 + np.sin(a) * .036, .036, .030, (228, 214, 224) if s > 0 else (206, 120, 168)) for a in np.linspace(0, TAU, 6)[:5]] + [c.oval(X[j], Y[j] - .01, .014, .014, (170, 60, 110))] for j in range(6, 12)]
def cat(c, col=(58, 52, 50), side=False, light=None):
    k = [v * 1.25 for v in col]; x = .5
    if side: c.poly([(.20, 0), (.18, .16), (.28, .33), (.48, .38), (.60, .52), (.74, .52), (.80, .40), (.76, .28), (.72, 0)], col); c.oval(.69, .52, .125, .115, col); c.poly([(.58, .56), (.58, .73), (.69, .62)], col); c.poly([(.70, .62), (.79, .72), (.80, .54)], col); c.line([(.22, .04), (.06, .03), (.03, .14)], .050, col); c.oval(.40, .18, .20, .17, k)
    else: c.oval(x, .22, .20, .25, col); c.oval(x, .40, .145, .20, col); c.oval(x, .64, .135, .12, col); c.poly([(x - .13, .66), (x - .115, .83), (x - .02, .73)], col); c.poly([(x + .13, .66), (x + .115, .83), (x + .02, .73)], col); [c.oval(x + s * .075, .03, .062, .038, k) for s in (-1, 1)]; c.oval(x, .33, .085, .14, light or k); c.line([(x + .16, .05), (x + .30, .03), (x + .33, .12)], .046, col); [c.oval(x + s * .052, .655, .022, .020, (172, 180, 84)) for s in (-1, 1)]; [c.oval(x + s * .052, .655, .008, .018, (12, 12, 10)) for s in (-1, 1)]; c.poly([(x - .016, .615), (x + .016, .615), (x, .598)], (160, 100, 96)); [c.line([(x + s * .03, .60), (x + s * .15, .60 + q)], .003, (200, 196, 188)) for s in (-1, 1) for q in (-.02, .015)]
def lamp(c): c.oval(.5, .02, .13, .03, (120, 96, 50)); c.line([(.5, .03), (.5, .52)], .030, (150, 122, 66)); c.oval(.5, .20, .085, .13, (64, 92, 104)); c.oval(.47, .22, .02, .08, (120, 150, 160)); c.poly([(.20, .52), (.80, .52), (.68, .98), (.32, .98)], (232, 212, 170)); c.poly([(.44, .52), (.58, .52), (.55, .98), (.46, .98)], (250, 236, 200)); c.poly([(.20, .52), (.30, .52), (.38, .98), (.32, .98)], (196, 172, 128))
def fan(c):  # a box fan
    c.poly([(.06, .02), (.94, .02), (.94, .90), (.06, .90)], (206, 204, 196)); c.oval(.5, .46, .405, .405, (64, 66, 68))
    for i in range(5): a = i / 5 * TAU; c.leaf(.5, .46, a, .37, .24, (150, 160, 168), .5, False)
    for q in (.10, .17, .24, .31, .385): (x0, y0), (x1, y1) = c.P([(.5 - q, .46 + q), (.5 + q, .46 - q)]); c.d.ellipse([x0, y0, x1, y1], outline=(232, 232, 228, 255), width=Z // 2)
    for i in range(16): a = i / 16 * TAU; c.line([(.5, .46), (.5 + .40 * np.cos(a), .46 + .40 * np.sin(a))], .006, (226, 226, 220))
    c.oval(.5, .46, .055, .055, (214, 212, 204))
def bottles(c):
    r = c.r; x = .05; C = [(44, 92, 58), (150, 90, 34), (70, 116, 140), (196, 200, 190), (90, 40, 44), (120, 130, 60), (40, 60, 110)]
    while x < .92: w = .07 + .05 * r.random(); h = .28 + .22 * r.random(); q = C[r.integers(7)]; k = [min(255, v * 1.6) for v in q]; c.poly([(x, 0), (x + w, 0), (x + w, h * .62), (x + w * .66, h * .78), (x + w * .66, h), (x + w * .34, h), (x + w * .34, h * .78), (x, h * .62)], q); c.line([(x + w * .24, h * .06), (x + w * .24, h * .56)], w * .12, k); (r.random() < .6) and c.poly([(x, h * .18), (x + w, h * .18), (x + w, h * .42), (x, h * .42)], (222, 214, 190)); x += w + .012 + .05 * r.random()
def books(c):
    r = c.r; x = .03
    while x < .72: w = .022 + .035 * r.random(); h = .22 + .13 * r.random(); q = r.integers(40, 200, 3) * [1, .8, .75]; c.poly([(x, 0), (x + w, 0), (x + w, h), (x, h)], q); c.poly([(x + w * .1, h * .7), (x + w * .9, h * .7), (x + w * .9, h * .8), (x + w * .1, h * .8)], (214, 190, 130)); x += w + .002
    c.leaf(.78, .0, pi / 2 - .32, .30, .05, (120, 60, 50), 0, False); y = 0
    for i in range(4): h = .035 + .02 * r.random(); a = r.random() * .03; q = r.integers(50, 190, 3); c.poly([(.76 + a, y), (.98 - a, y), (.98 - a, y + h), (.76 + a, y + h)], q); y += h
def vase(c): r = c.r; c.poly([(.40, 0), (.60, 0), (.66, .16), (.60, .32), (.545, .38), (.57, .42), (.43, .42), (.455, .38), (.40, .32), (.34, .16)], (176, 190, 200)); c.poly([(.42, .02), (.47, .02), (.45, .34), (.40, .20)], (226, 234, 238)); [(c.line([(.5, .41), (.5 + a * .42, .72 + b)], .008, (70, 96, 52)), [c.oval(.5 + a * .42 + np.cos(t) * .045, .73 + b + np.sin(t) * .045, .040, .040, q) for t in np.linspace(0, TAU, 6)[:5]], c.oval(.5 + a * .42, .73 + b, .024, .024, (230, 190, 80))) for a, b, q in ((-.6, .0, (206, 86, 70)), (-.2, .16, (232, 214, 190)), (.25, .10, (214, 120, 60)), (.62, -.04, (196, 70, 96)), (.02, -.06, (236, 226, 210)))]
def toys(c): c.oval(.32, .17, .15, .17, (150, 108, 66)); c.oval(.32, .41, .115, .11, (160, 118, 74)); [c.oval(.32 + s * .09, .50, .04, .04, (150, 108, 66)) for s in (-1, 1)]; c.oval(.32, .385, .05, .04, (206, 180, 140)); [c.oval(.32 + s * .04, .43, .012, .012, (20, 16, 14)) for s in (-1, 1)]; c.oval(.32, .16, .09, .11, (196, 164, 118)); c.oval(.74, .10, .115, .10, (196, 60, 52)); c.oval(.71, .135, .035, .03, (236, 150, 140))
def candles(c): [(c.poly([(x - w, 0), (x + w, 0), (x + w, h), (x - w, h)], q), c.poly([(x - w, 0), (x - w * .4, 0), (x - w * .4, h), (x - w, h)], [v * .82 for v in q]), c.oval(x, h, w, .008, [min(255, v * 1.1) for v in q]), c.line([(x, h), (x, h + .03)], .006, (30, 26, 22)), c.oval(x, h + .055, .016, .030, (255, 214, 130))) for x, w, h, q in ((.22, .055, .26, (226, 214, 190)), (.42, .045, .38, (214, 200, 176)), (.62, .06, .19, (150, 52, 44)), (.82, .04, .30, (232, 224, 206)))]
def telescope(c): c.line([(.30, 0), (.50, .62)], .02, (60, 50, 40)); c.line([(.72, 0), (.50, .62)], .02, (60, 50, 40)); c.line([(.52, 0), (.50, .62)], .02, (50, 42, 34)); c.line([(.22, .56), (.80, .92)], .085, (206, 200, 186)); c.line([(.72, .87), (.84, .945)], .11, (40, 40, 42))
def box(c, seed=0):  # moving boxes against the pane
    for x0, x1, y0, y1 in ((.02, .62, 0, .42), (.55, .98, 0, .34), (.08, .55, .42, .78)): c.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], (168, 128, 84)); c.poly([(x0, y1 - .03), (x1, y1 - .03), (x1, y1), (x0, y1)], (190, 152, 104)); c.poly([((x0 + x1) / 2 - .03, y0), ((x0 + x1) / 2 + .03, y0), ((x0 + x1) / 2 + .03, y1), ((x0 + x1) / 2 - .03, y1)], (196, 172, 130))
def shirts(c):
    c.line([(.0, 1.86), (1, 1.84)], .008, (150, 150, 146))
    for x, w, h, q in ((.17, .26, .62, (214, 214, 208)), (.48, .27, .66, (70, 92, 130)), (.80, .25, .58, (156, 66, 60))): c.line([(x, 1.86), (x, 1.80)], .008, (120, 120, 120)); c.poly([(x - w * .5, 1.74), (x - w * .12, 1.80), (x + w * .12, 1.80), (x + w * .5, 1.74), (x + w * .42, 1.60), (x + w * .34, 1.63), (x + w * .36, 1.80 - h), (x - w * .36, 1.80 - h), (x - w * .34, 1.63), (x - w * .42, 1.60)], q); [c.line([(x + s * w * .16, 1.70), (x + s * w * .2, 1.84 - h)], .010, [v * .82 for v in q]) for s in (-1, 1)]
FONT = lambda n: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', n)
def text(c, x, y, h, w, col, a=0):
    f = FONT(int(h * 128 * Z)); b = f.getbbox(w); t = Image.new('RGBA', (b[2] + 8, b[3] + 8), (*col, 0)); ImageDraw.Draw(t).text((4, 2), w, font=f, fill=(*col, 255)); t = t.rotate(a, expand=True, resample=Image.BICUBIC); c.im.alpha_composite(t, (int(x * 128 * Z - t.width / 2), int((2 - y) * 128 * Z - t.height / 2)))
def rent(c): c.poly([(.10, .78), (.90, .78), (.90, 1.30), (.10, 1.30)], (178, 34, 30)); c.poly([(.13, .81), (.87, .81), (.87, 1.27), (.13, 1.27)], (196, 40, 34)); text(c, .5, 1.15, .155, 'FOR', (242, 238, 228)); text(c, .5, .95, .155, 'RENT', (242, 238, 228))
def star(c):  # a paper star that hangs in the window in winter
    c.line([(.5, 2), (.5, 1.52)], .006, (90, 80, 60)); p = [(.5 + (.36 if i % 2 == 0 else .15) * np.sin(i * pi / 5), 1.18 + (.36 if i % 2 == 0 else .15) * np.cos(i * pi / 5)) for i in range(10)]; c.poly(p, (232, 176, 92)); [c.poly([(.5, 1.18), p[i], p[(i + 1) % 10]], (250, 214, 140)) for i in range(0, 10, 2)]; [c.oval(.5 + .12 * np.sin(a) * (1 + b), 1.18 + .12 * np.cos(a) * (1 + b), .010, .010, (255, 240, 200)) for a in np.arange(0, TAU, TAU / 10) for b in (0, .8)]
def flakes(c):
    r = c.r
    for x, y, R in ((.26, 1.56, .17), (.70, 1.30, .20), (.34, .92, .15), (.76, .72, .13), (.24, .46, .11)):
        o = r.random()
        for i in range(6): a = i / 6 * TAU + o; c.line([(x, y), (x + np.cos(a) * R, y + np.sin(a) * R)], .020, (238, 242, 246)); [c.line([(x + np.cos(a) * R * q, y + np.sin(a) * R * q), (x + np.cos(a) * R * q + np.cos(a + s) * R * .34, y + np.sin(a) * R * q + np.sin(a + s) * R * .34)], .014, (238, 242, 246)) for q in (.42, .68) for s in (-.9, .9)]
def drawings(c):
    r = c.r
    for x, y, w, h, a in ((.28, 1.36, .40, .30, .05), (.72, 1.20, .36, .46, -.06), (.36, .86, .42, .32, -.03)):
        q = [(x + (u * np.cos(a) - v * np.sin(a)), y + (u * np.sin(a) + v * np.cos(a))) for u, v in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]; c.poly(q, (236, 232, 220)); C = [(214, 70, 50), (60, 120, 190), (240, 190, 60), (70, 150, 80)]; c.oval(x - w * .2, y + h * .18, .05, .05, C[2]); c.poly([(x, y - h * .3), (x + w * .3, y - h * .3), (x + w * .3, y), (x + w * .15, y + h * .2), (x, y)], C[r.integers(2)]); c.line([(x - w * .4, y - h * .32), (x + w * .42, y - h * .32)], .016, C[3])
def cling(c):  # stickers on the glass
    r = c.r; C = [(214, 60, 44), (246, 200, 60), (40, 110, 170), (240, 240, 236), (30, 30, 32), (240, 120, 40), (70, 150, 90)]
    for i in range(13): x, y, R = .12 + .76 * r.random(), .15 + 1.6 * r.random(), .05 + .05 * r.random(); k = C[r.integers(7)]; w = C[(r.integers(3) + 3) % 7]; (r.random() < .5 and [c.oval(x, y, R, R, k), c.oval(x, y, R * .7, R * .7, w)]) or [c.poly([(x - R * 1.3, y - R * .7), (x + R * 1.3, y - R * .6), (x + R * 1.25, y + R * .7), (x - R * 1.3, y + R * .6)], k), c.line([(x - R * .8, y), (x + R * .8, y + .01)], .016, w)]
def flag(c):  # the city's own: blue, white, orange
    [c.poly([(a, .55), (b, .55), (b, 1.55), (a, 1.55)], q) for a, b, q in ((.06, .355, (40, 70, 140)), (.355, .645, (232, 230, 222)), (.645, .94, (222, 110, 40)))]; c.oval(.5, 1.05, .10, .13, (60, 84, 150)); [c.line([(x, .55), (x + .015, 1.55)], .012, (120, 120, 120)) for x in (.2, .5, .78)]
def stripes(c):  # the country's, hung up as a curtain
    [c.poly([(.02 + i * .0739, .30), (.02 + (i + 1) * .0739, .30), (.02 + (i + 1) * .0739, 1.98), (.02 + i * .0739, 1.98)], (170, 40, 44) if i % 2 == 0 else (226, 222, 212)) for i in range(13)]; c.poly([(.463, 1.25), (.98, 1.25), (.98, 1.98), (.463, 1.98)], (40, 52, 96)); [c.oval(.50 + i * .073, 1.31 + j * .085, .015, .015, (232, 230, 224)) for i in range(7) for j in range(8)]; [c.line([(x, .30), (x + .02, 1.98)], .014, (110, 90, 100)) for x in (.13, .33, .58, .82)]
def dream(c): c.line([(.5, 2), (.5, 1.66)], .006, (120, 100, 70)); (x0, y0), (x1, y1) = c.P([(.28, 1.66), (.72, 1.22)]); c.d.ellipse([x0, y0, x1, y1], outline=(146, 110, 72, 255), width=2 * Z); [c.line([(.5 + .21 * np.cos(a), 1.44 + .21 * np.sin(a)), (.5 + .21 * np.cos(a + 2.2), 1.44 + .21 * np.sin(a + 2.2))], .005, (206, 196, 176)) for a in np.arange(0, TAU, .52)]; [(c.line([(x, y), (x, y - .22)], .006, (120, 100, 70)), c.leaf(x, y - .20, -pi / 2, .22, .055, (196, 170, 140))) for x, y in ((.34, 1.29), (.5, 1.22), (.66, 1.29))]
CARDS = [sword, bush, monstera, fern, pothos, cactus, orchid, vase, cat, lambda c: cat(c, (150, 92, 44), True), lambda c: cat(c, (170, 166, 160), False, (232, 228, 220)), lamp, fan, bottles, books, toys, candles, telescope, box, shirts, rent, star, flakes, drawings, cling, flag, stripes, dream, lambda c: bush(c, 130, 1.05, 2, .13, 3), lambda c: bush(c, 60, .62, 4, .22, 0), lambda c: (cactus(c), None), lambda c: (books(c), cat(c, (34, 32, 34), True))]
def cards():
    o = np.zeros((N, N, 4), np.float32)
    for i, f in enumerate(CARDS): c = Card(700 + i); f(c); r, q = divmod(i, 8); o[r * 256:r * 256 + 256, q * 128:q * 128 + 128] = c.done()
    return o
if __name__ == '__main__':
    import sys, time; o = sys.argv[1]
    for f in (ivy, cards):
        t = time.time(); a = f(); np.save(f'{o}/{f.__name__}.npy', (a * 255 + .5).astype(np.uint8)); print(f.__name__, round(time.time() - t, 1), 's', flush=True)
        if f is cards: im = (a[..., :3] ** 2 * a[..., 3:] + .10 * (1 - a[..., 3:])) ** (1 / 2.2)
        else: n = a[..., :2] * 2 - 1; z = np.sqrt(np.maximum(0, 1 - (n ** 2).sum(-1))); im = np.stack([(.18 + .8 * np.maximum(0, n[..., 0] * -.4 + n[..., 1] * .6 + z * .68)) * a[..., 2] * a[..., 3] ** .5 * k for k in (.42, .72, .30)], -1) ** (1 / 2.2)
        Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f'{o}/look-{f.__name__}.png')
