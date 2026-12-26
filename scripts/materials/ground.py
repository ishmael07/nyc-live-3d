#!/usr/bin/env python3
# Draws what lies on the ground of the walk mode: close-up of asphalt, grass and earth, tops of paving stones, pebbles in concrete, iron covers, road marks, sprayed signs, leaves and litter (public/data/walk/mat/ground_*.ktx2).
#   python3 -I scripts/materials/ground.py [--scans DIR] [--work DIR] [--ktx DIR with bin and lib] [--only covers,leaves] [--no-encode | --encode-only]
# Everything is drawn here except the leaves and the grain of the granite: those come from CC0 scans (scans.json, fetched when they are missing). Where each thing lies is read from src/walk/ground/cells.js. Needs numpy, scipy, Pillow and the Khronos `ktx` tool.
import sys, os, re, json, argparse, subprocess, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ND
from tex import *
import pack as PK
P = argparse.ArgumentParser(); P.add_argument('--scans', default=os.path.join(ROOT, '.cache/materials/scans')); P.add_argument('--work', default=os.path.join(ROOT, '.cache/materials/ground')); P.add_argument('--ktx', default=os.environ.get('KTX', '')); P.add_argument('--only', default=''); P.add_argument('--no-encode', action='store_true'); P.add_argument('--encode-only', action='store_true')
ARG = P.parse_args(); W = ARG.work; os.makedirs(W, exist_ok=True)
NEED = ['Granite002A_1K-PNG_Color', 'MapleLeaf01_1K_BaseColor'] + [f'{n}_1K_front_{k}' for n in ('OakLeaf01', 'GreenLeaf02', 'GreenLeaf06') for k in ('BaseColor', 'Opacity')]
SRC = open(os.path.join(ROOT, 'src/walk/ground/cells.js')).read(); table = lambda k: json.loads(re.search(r'export const ' + k + r' = (\{.*?\});', SRC, re.S).group(1)); PAGE, SPAN, CELLS = table('PAGE'), table('SPAN'), table('CELLS')
N = 1024  # drawn twice as large as it is kept
grey = lambda a: np.repeat(np.asarray(a, np.float32)[..., None], 3, -1)
def pic(rgb, alpha, n2, rough, high):
    """The two pictures of a page: colour (linear) with cover or height, and slope (x to the right, y down the picture), roughness, height."""
    return np.concatenate([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)[..., None]], -1).astype(np.float32), np.concatenate([np.clip(n2 * .5 + .5, 0, 1), np.clip(rough, 0, 1)[..., None], np.clip(high, 0, 1)[..., None]], -1).astype(np.float32)
def slope(h, mm, k=1.): n = normal(h, mm, k); return np.stack([n[..., 0], -n[..., 1]], -1)
def even(c): return c * (.5 / np.maximum(1e-6, c.mean((0, 1))))  # the same for each colour by itself: the shader gives the tint, the picture only says how one blade differs from the next
def level(c): return c * (.5 / max(1e-6, float((c @ np.array([.2126, .7152, .0722])).mean())))  # a factor that is one half on the average

# ---------------------------------------------------------------- tiles
def pebbles(n, mm, lots, seed, sides, jag, gap):
    """Stones thrown on a tile, small ones first; lots = (how many, from, to millimetres). Returns the number of the stone at each point (0: none) and millimetres to its edge."""
    r = Rng(seed); im = Image.new('I', (n, n), 0); d = ImageDraw.Draw(im); no = 0
    for cnt, a, b in lots:
        for x, y, q, t, e, k in zip(r.random(cnt) * n, r.random(cnt) * n, (a + (b - a) * r.random(cnt) ** 1.6) / 2 / mm, r.random(cnt) * 6.283, .58 + .42 * r.random(cnt), r.integers(sides[0], sides[1] + 1, cnt)):
            no += 1; an = np.sort((np.arange(k) + r.random(k) * jag) / k * 6.283); rr = q * (1 - .34 * jag * r.random(k)); c, s = math.cos(t), math.sin(t); u, v = np.cos(an) * rr, np.sin(an) * rr * e; X, Y = u * c - v * s, u * s + v * c; g = 1 + gap / mm / max(q, 1)
            for ox in ([0, n, -n] if x < 20 or x > n - 20 else [0]):
                for oy in ([0, n, -n] if y < 20 or y > n - 20 else [0]): d.polygon([(x + ox + i * g, y + oy + j * g) for i, j in zip(X, Y)], fill=0); d.polygon([(x + ox + i, y + oy + j) for i, j in zip(X, Y)], fill=no)
    I = np.asarray(im).astype(np.int32); m = np.pad(I > 0, 24, mode='wrap'); return I, ND.distance_transform_edt(m)[24:-24, 24:-24].astype(np.float32) * mm, no
def paint(I, no, colours, seed, spread=.16):
    r = Rng(seed); w = np.array([c[0] for c in colours]); p = r.choice(len(colours), no + 1, p=w / w.sum()); T = np.array([c[1:] for c in colours], np.float32)[p] * (1 + spread * r.standard_normal((no + 1, 1))) * (1 + .05 * r.standard_normal((no + 1, 3))); return np.clip(T, .01, .95).astype(np.float32)[I]
def asphalt():
    mm = SPAN['asphalt'] * 1000 / N; I, e, no = pebbles(N, mm, [(42000, 1.6, 3.4), (12000, 3, 6.5), (2600, 6.5, 11), (420, 10, 14)], 5, (5, 8), .75, .55); r = Rng(6); up = r.random(no + 1).astype(np.float32); fine = spectral(N, 8, 60, 400, .4)
    c = paint(I, no, [(34, .085, .088, .092), (30, .150, .147, .142), (16, .235, .228, .215), (9, .21, .165, .12), (5, .19, .125, .095), (6, .42, .41, .39)], 7) * (1 + .13 * spectral(N, 9, 60, 300, .5))[..., None]; k = ss(.0, .55, e)
    c = mix(np.array([.036, .0345, .033], np.float32), c, k); h = k * (.35 + .65 * up[I]) * .95 + ss(.3, 2.2, e) * .35 + .07 * fine + .28 * spectral(N, 10, 6, 24, .8); film = ss(-.4, 1.1, spectral(N, 11, 5, 30, .8)); c = mix(c, c * .72 + .008, film * .5)
    o = ao(h, mm, (1, 2.5, 6)); return pic(level(c), norm01(h), slope(blur(h, .5), mm, .62), .92 - .16 * k * up[I], o)
def norm01(h): lo, hi = np.percentile(h, .5), np.percentile(h, 99.5); return np.clip((h - lo) / (hi - lo), 0, 1)
def pebble():
    mm = SPAN['pebble'] * 1000 / N; I, e, no = pebbles(N, mm, [(9000, 3, 6), (5200, 6, 12), (1500, 11, 19)], 15, (11, 15), .30, .9); up = Rng(16).random(no + 1).astype(np.float32); k = ss(0, .7, e); sand = 1 + .16 * spectral(N, 18, 100, 450, .3)
    c = paint(I, no, [(24, .30, .27, .22), (20, .24, .235, .225), (14, .44, .42, .38), (14, .26, .17, .11), (10, .11, .105, .10), (6, .36, .25, .17)], 17) * (1 + .08 * spectral(N, 19, 40, 200, .6))[..., None]; c = mix(np.array([.215, .198, .168], np.float32) * sand[..., None], c, k)
    h = np.sqrt(np.clip(e / 5., 0, 1)) * (.5 + .9 * up[I]) * 1.6 + .10 * spectral(N, 20, 80, 400, .3); return pic(level(c), norm01(h), slope(blur(h, .6), mm, .8), .86 - .18 * k, ao(h, mm, (1, 3, 8)))
def sett():
    """Tops of 4 x 8 granite blocks, each 28 x 14 cm: rounded by a hundred years of wheels, corners knocked off."""
    g = scan('Granite002A_1K-PNG_Color'); g = lin(g[..., :3] * 255); g = g / g.mean((0, 1)); mm = SPAN['sett'] * 1000 / N; r = Rng(31); H = np.zeros((N, N), np.float32); C = np.zeros((N, N, 3), np.float32); w, h = N // 4, N // 8; wob, wob2, rough1, pits = spectral(N, 32, 6, 30, 1.), spectral(N, 33, 24, 90, .9), spectral(N, 34, 10, 60, 1.1), spectral(N, 35, 60, 260, .5)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = (x + .5 - w / 2) * mm; y = (y + .5 - h / 2) * mm
    for j in range(8):
        for i in range(4):
            S = np.s_[j * h:j * h + h, i * w:i * w + w]; hx, hy = 140 - 5 - 5 * r.random(), 70 - 5 - 4 * r.random(); rad = 12 + 18 * r.random(); t = .02 * r.standard_normal(); X, Y = x + y * t, y - x * t; qx, qy = np.abs(X) - hx + rad, np.abs(Y) - hy + rad; e = -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad) + wob[S] * 2.6 + wob2[S] * 1.1
            for _ in range(r.integers(1, 4)): a = r.random() * 6.283; cx, cy = np.sign(math.cos(a)) * hx * (.35 + .65 * r.random()), np.sign(math.sin(a)) * hy; q = 6 + 12 * r.random(); f = np.hypot(X - cx, Y - cy) - q + wob2[S] * 1.6; e = np.where(f < 9, np.minimum(e, np.maximum(f, 1.2) + 1.5), e)
            dome = 13 * (1 - np.exp(-np.maximum(e, 0) / (8 + 7 * r.random()))) - 5 * (np.abs(Y) / hy) ** 2.4 - 3 * (np.abs(X) / hx) ** 4; H[S] = np.where(e > 0, dome + rough1[S] * (.5 + 1.3 * r.random()) - .5 * np.maximum(pits[S] - 1.2, 0), -9 + 1.5 * wob2[S]); a, b = r.integers(0, g.shape[0] - 200), r.integers(0, g.shape[1] - 400) if g.shape[1] > 400 else 0
            q = np.asarray(Image.fromarray((np.clip(g[a:a + 190, b:b + 380] * .5, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255 * 2; q = 1 + (q - 1) * .85; C[S] = q * (.94 + .12 * r.random()) * ss(-2, 9, e)[..., None] * (1 + .10 * rough1[S])[..., None]
    return pic(level(np.clip(C, .02, 3)), norm01(H), slope(blur(H, .7), mm, .75), .62 + .2 * ss(4, -8, H) + .05 * pits, ao(H, mm, (3, 8, 20)))
def blades(n, mm, lots, seed, wide):
    """Grass seen from above, the lowest blades first; lots = [(how many, length from, to in mm, how steep 0..1, colour kind)]. Returns the number of the blade at each point (0: ground), how far up the blade, 0..1, and how far from its middle, -1..1."""
    r = Rng(seed); im = Image.new('I', (n, n), 0); d = ImageDraw.Draw(im); P = [(0,) * 7]; no = 0
    for cnt, a, b, steep in lots:
        for _ in range(cnt):
            no += 1; x, y, t, l, w, k = r.random() * n, r.random() * n, r.random() * 6.283, (a + (b - a) * r.random()) / mm, wide * (.6 + .8 * r.random()) / mm / 2, (r.random() - .5) * 1.1; q = 1 - steep * r.random(); pts = [(x, y, t)]
            for i in range(4): u, v, z = pts[-1]; z += k * .25; pts.append((u + math.cos(z) * l * q / 4, v + math.sin(z) * l * q / 4, z))
            side = lambda s: [(u - math.sin(z) * w * s * e, v + math.cos(z) * w * s * e) for (u, v, z), e in zip(pts, (.75, 1, .95, .7, .1))]; poly = side(1) + side(-1)[::-1]; P.append((x, y, pts[-1][0], pts[-1][1], w, r.random(), q))
            for ox in ([0, n, -n] if x < 90 or x > n - 90 else [0]):
                for oy in ([0, n, -n] if y < 90 or y > n - 90 else [0]): d.polygon([(u + ox, v + oy) for u, v in poly], fill=no)
    I = np.asarray(im).astype(np.int32); P = np.array(P, np.float32)[I]; y, x = np.mgrid[0:n, 0:n].astype(np.float32); wrap = lambda v: (v + n / 2) % n - n / 2; dx, dy = P[..., 2] - P[..., 0], P[..., 3] - P[..., 1]; l2 = dx * dx + dy * dy + 1e-3; px, py = wrap(x - P[..., 0]), wrap(y - P[..., 1])
    t = np.clip((px * dx + py * dy) / l2, 0, 1); return I, t * (I > 0), np.clip((-px * dy + py * dx) / np.sqrt(l2) / np.maximum(P[..., 4], .5), -1, 1), P[..., 5], P[..., 6]
def earth(n, mm, seed, wet=1.):
    """Trodden soil: crumbs, small stones, bits of leaf and straw."""
    I, e, no = pebbles(n, mm, [(26000, 1.2, 3.2), (4200, 3, 7), (320, 6, 13)], seed, (5, 9), .7, .25); r = Rng(seed + 1); up = r.random(no + 1).astype(np.float32); a, b = spectral(n, seed + 2, 2, 14, 1.), spectral(n, seed + 3, 30, 300, .5); k = ss(0, .8, e)
    c = paint(I, no, [(40, .072, .051, .035), (30, .098, .072, .050), (14, .050, .036, .026), (3, .125, .115, .100), (4, .115, .080, .048)], seed + 4, .2) * (1 + .22 * a + .14 * b)[..., None]; c = mix(np.array([.046, .033, .023], np.float32), c, k); h = 2.2 * a + .8 * b + k * up[I] * 1.7 + ss(.5, 4, e) * 1.1; return c, h
def turf():
    """A lawn that is mown, walked on and in its winter rest: short blades lying every way, a third of them straw, earth between them. The height of a point says what stays when the grass is thin."""
    mm = SPAN['turf'] * 1000 / N; c, h0 = earth(N, mm, 611); I, t, q, v, flat = blades(N, mm, [(5200, 16, 40, .3), (9000, 18, 46, .55), (6500, 14, 38, .85)], 613, 2.6); no = I.max(); r = Rng(615); p = r.random(no + 1).astype(np.float32); on = I > 0
    pick = np.array([(.058, .088, .026), (.078, .108, .034), (.098, .118, .044), (.128, .122, .056), (.205, .165, .088), (.290, .235, .135), (.120, .082, .044)], np.float32); w = np.array([.24, .24, .16, .10, .12, .09, .05]); C = pick[r.choice(7, no + 1, p=w)] * (1 + .16 * r.standard_normal((no + 1, 1))).astype(np.float32)
    g = np.clip(C[I], .01, .6) * ((.34 + .80 * t ** .7) * (1 - .22 * np.abs(q) ** 2 + .16 * np.exp(-(q / .22) ** 2)))[..., None]; g = mix(g, np.array([.27, .215, .12], np.float32), .55 * ss(.86, 1., t) * (p[I] > .35)); low = I / max(1, no); hh = np.where(on, 6 + 20 * low + 14 * t * (1 - flat * .8) + 1.0 * (1 - q * q), 0) + h0
    o = ao(blur(hh, 1.), mm, (2.5, 6, 14), .30); out = np.where(on[..., None], g, c * .8) * (.45 + .55 * o)[..., None]; return pic(even(out), norm01(hh), slope(blur(hh, .8), mm, .16), .88 - .14 * on, o)
def soil():
    """Bare earth of tree pits and worn lawns, with last autumn's crumbs of leaves, straws and twigs."""
    mm = SPAN['soil'] * 1000 / N; c, h = earth(N, mm, 631); I, e, no = pebbles(N, mm, [(2600, 2.5, 9), (420, 8, 24)], 633, (3, 6), 1., .2); k = ss(0, .7, e); f = paint(I, no, [(34, .078, .048, .027), (22, .108, .068, .038), (7, .118, .084, .052), (26, .046, .030, .020)], 635, .18) * (1 + .15 * spectral(N, 637, 60, 400, .3))[..., None]; bend = spectral(N, 638, 10, 50, 1.); c = mix(c, f, k); h = h + k * (3.2 + 1.8 * bend)
    J, t, q, v, flat = blades(N, mm, [(300, 12, 46, .3), (34, 40, 110, .1)], 639, 1.8); on = J > 0; s = np.where((v > .5)[..., None], np.array([.128, .100, .064], np.float32), np.array([.052, .037, .026], np.float32)) * (1.1 - .4 * q * q)[..., None]; c = np.where(on[..., None], s, c); h = np.where(on, h + 2.4 * (1 - q * q) + 1.2, h)
    o = ao(h, mm, (1.5, 4, 10)); return pic(even(c * (.5 + .5 * o)[..., None]), norm01(h), slope(blur(h, .6), mm, .60), .93 - .05 * k, o)
def scan(n):
    f = os.path.join(ARG.scans, n + '.png'); return np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255

# ---------------------------------------------------------------- letters made of strokes: no font needed, the same for iron, thick paint and the spray can. Boxes are 1 high.
arc = lambda cx, cy, rx, ry, a, b, n=14: [(cx + rx * math.cos(math.radians(a + (b - a) * i / n)), cy + ry * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
FONT = {'A': (.62, [[(0, 0), (.31, 1), (.62, 0)], [(.12, .36), (.50, .36)]]), 'B': (.56, [[(0, 0), (0, 1), (.30, 1)] + arc(.30, .765, .22, .235, 90, -90) + [(0, .53)], [(.30, .53)] + arc(.30, .265, .26, .265, 90, -90) + [(0, 0)]]), 'C': (.58, [arc(.31, .5, .31, .5, 48, 312, 22)]), 'D': (.58, [[(0, 0), (0, 1), (.22, 1)] + arc(.22, .5, .36, .5, 90, -90, 20) + [(0, 0)]]), 'E': (.48, [[(.48, 1), (0, 1), (0, 0), (.48, 0)], [(0, .52), (.40, .52)]]),
    'F': (.46, [[(.46, 1), (0, 1), (0, 0)], [(0, .52), (.38, .52)]]), 'G': (.60, [arc(.31, .5, .31, .5, 48, 340, 24) + [(.60, .46), (.34, .46)]]), 'H': (.56, [[(0, 0), (0, 1)], [(.56, 0), (.56, 1)], [(0, .52), (.56, .52)]]), 'I': (.04, [[(.02, 0), (.02, 1)]]), 'K': (.56, [[(0, 0), (0, 1)], [(.54, 1), (0, .42)], [(.20, .60), (.56, 0)]]), 'L': (.44, [[(0, 1), (0, 0), (.44, 0)]]), 'M': (.70, [[(0, 0), (0, 1), (.35, .30), (.70, 1), (.70, 0)]]), 'N': (.58, [[(0, 0), (0, 1), (.58, 0), (.58, 1)]]),
    'O': (.62, [arc(.31, .5, .31, .5, 0, 360, 30)]), 'P': (.54, [[(0, 0), (0, 1), (.28, 1)] + arc(.28, .73, .26, .27, 90, -90) + [(0, .46)]]), 'R': (.56, [[(0, 0), (0, 1), (.28, 1)] + arc(.28, .74, .25, .26, 90, -90) + [(0, .48)], [(.24, .48), (.56, 0)]]), 'S': (.54, [arc(.27, .745, .25, .255, 40, 270, 16) + arc(.27, .245, .27, .245, 90, -140, 18)]), 'T': (.56, [[(0, 1), (.56, 1)], [(.28, 1), (.28, 0)]]), 'U': (.56, [[(0, 1), (0, .28)] + arc(.28, .28, .28, .28, 180, 360) + [(.56, 1)]]),
    'V': (.60, [[(0, 1), (.30, 0), (.60, 1)]]), 'W': (.84, [[(0, 1), (.20, 0), (.42, .82), (.64, 0), (.84, 1)]]), 'X': (.56, [[(0, 0), (.56, 1)], [(0, 1), (.56, 0)]]), 'Y': (.58, [[(0, 1), (.29, .48), (.58, 1)], [(.29, .48), (.29, 0)]]), ' ': (.30, []), '"': (.20, [[(.02, 1), (.02, .74)], [(.18, 1), (.18, .74)]]), '-': (.30, [[(0, .5), (.30, .5)]]),
    '0': (.54, [arc(.27, .5, .27, .5, 0, 360, 28)]), '1': (.26, [[(0, .80), (.22, 1), (.22, 0)]]), '2': (.54, [arc(.27, .72, .26, .28, 165, -35, 14) + [(0, 0), (.54, 0)]]), '4': (.58, [[(.42, 0), (.42, 1), (0, .30), (.58, .30)]]), '5': (.52, [[(.48, 1), (.06, 1), (.03, .56)] + arc(.24, .33, .27, .33, 125, -140, 16)]), '6': (.54, [arc(.27, .31, .26, .31, 0, 360, 22), arc(.42, .33, .42, .67, 178, 95, 10)]), '8': (.52, [arc(.26, .75, .22, .25, 0, 360, 20), arc(.26, .26, .26, .26, 0, 360, 20)])}
def words(t, gap=.20):
    """Lines of a word from x = 0, base on y = 0, and how long it is."""
    x, o = 0., []
    for ch in t: w, S = FONT[ch]; o += [[(x + a, b) for a, b in s] for s in S]; x += w + gap
    return o, x - gap

# ---------------------------------------------------------------- one thing in its cell
class Sheet:
    """A drawing board as large as the cell, four times as fine, in metres: x along the thing, y across, zero in the middle."""
    def __init__(s, name, fine=4):
        p, x0, y0, x1, y1, s.l, s.w = CELLS[name]; s.name, s.page, s.at, s.fine = name, p, (x0 * 2, y0 * 2, x1 * 2, y1 * 2), fine; s.W, s.H = (x1 - x0) * fine, (y1 - y0) * fine; s.mark = p in (PAGE['marks'], PAGE['sprays']); s.sx, s.sy = (s.W / s.w, s.H / s.l) if s.mark else (s.W / s.l, s.H / s.w); s.mm = 1000 / s.sx
        v, u = np.mgrid[0:s.H, 0:s.W].astype(np.float32); s.X = (u + .5 - s.W / 2) / s.sx; s.Y = -(v + .5 - s.H / 2) / s.sy; s.R = np.hypot(s.X, s.Y); s.T = np.arctan2(s.Y, s.X)
    def px(s, pts): return [(x * s.sx + s.W / 2, -y * s.sy + s.H / 2) for x, y in pts]
    def fill(s, *polys):
        im = Image.new('L', (s.W, s.H), 0); d = ImageDraw.Draw(im); [d.polygon(s.px(p), fill=255) for p in polys]; return np.asarray(im).astype(np.float32) / 255
    def line(s, lines, w):
        """Strokes of w metres with round ends."""
        im = Image.new('L', (s.W, s.H), 0); d = ImageDraw.Draw(im); a, b = w * s.sx, w * s.sy
        for l in lines:
            for (x0, y0), (x1, y1) in zip(l, l[1:]):
                n = max(1, int(math.hypot((x1 - x0) * s.sx, (y1 - y0) * s.sy) / 1.5))
                for i in range(n + 1): f = i / n; q = s.px([(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)])[0]; d.ellipse((q[0] - a / 2, q[1] - b / 2, q[0] + a / 2, q[1] + b / 2), fill=255)
        return np.asarray(im).astype(np.float32) / 255
    def noise(s, seed, lo, hi, slope=1.): n = max(s.W, s.H); return spectral(n + (n & 1), seed, lo, hi, slope)[:s.H, :s.W]
def soft(a, px): return ND.gaussian_filter(a, px, mode='nearest').astype(np.float32)
def shrink(a, k): h, w = a.shape[0] // k, a.shape[1] // k; return a.reshape(h, k, w, k, -1).mean((1, 3))
def put(A, B, s, rgb, alpha, h_mm=None, rough=.8, high=None, k=1.):
    """Lays a finished thing into its pages. h_mm: relief in millimetres."""
    e = s.fine // 2; h_mm = np.zeros((s.H, s.W), np.float32) if h_mm is None else h_mm; gy, gx = np.gradient(h_mm, s.mm); n2 = np.stack([-gx, -gy], -1) * k; n2 /= np.sqrt(1 + (n2 ** 2).sum(-1, keepdims=True)); hi = high if high is not None else norm01(h_mm) if np.ptp(h_mm) > 1e-6 else np.ones_like(h_mm); rough = np.broadcast_to(np.asarray(rough, np.float32), h_mm.shape)
    rgb = np.broadcast_to(np.asarray(rgb, np.float32), h_mm.shape + (3,)); x0, y0, x1, y1 = s.at; al = shrink(alpha, e)[..., 0]; col = shrink(rgb * (alpha[..., None] + 1e-3), e) / (shrink(alpha, e) + 1e-3); a, b = pic(col, al, shrink(n2, e), shrink(rough, e)[..., 0], shrink(hi, e)[..., 0]); A[y0:y1, x0:x1] = a; B[y0:y1, x0:x1] = b
def page(rgb=(.2, .2, .2)): A = np.zeros((N, N, 4), np.float32); A[..., :3] = rgb; B = np.zeros((N, N, 4), np.float32); B[...] = (.5, .5, .8, 1); return A, B

# ---------------------------------------------------------------- iron. h: 0 is the level of the road, millimetres; what is deep is dark and full of dirt
def iron(A, B, s, h, alpha, seed, tint=(.066, .060, .055), k=.9):
    h = soft(h, 1.3 / s.mm); n1, n2 = s.noise(seed, 1.5, 8, .8), s.noise(seed + 1, 30, 160, .6); top = ss(-5.5, -.8, h); deep = ss(-9, -26, h); o = np.ones_like(h)
    for q in (4, 12): o *= 1 - np.clip((soft(h, q / s.mm) - h) / q * .5, 0, .55)
    c = np.array(tint, np.float32) * (1 + .10 * n1 + .09 * n2)[..., None]; c = mix(c, np.array([.105, .068, .045], np.float32) * (1 + .12 * n2)[..., None], ss(.5, 2., n1 + .4 * n2) * .45 * (1 - .5 * top)); c = mix(c, np.array([.046, .040, .033], np.float32) * (1 + .16 * n2)[..., None], (1 - top) * .8); c = mix(c * o[..., None], np.array([.006, .006, .006], np.float32), deep)
    put(A, B, s, c, alpha, h + .12 * n2, np.clip(.60 + .22 * (1 - top) + .06 * n1, 0, 1), top * (1 - deep) * np.clip(.75 + .3 * n1 * .3, 0, 1), k)
def disc(s, r, e=.0012): return ss(r + e, r - e, s.R)
def ring(s, a, b): return disc(s, b) * (1 - disc(s, a))
def round_word(s, text, r, size, w, turn=0., gap=.24):
    """Letters round a circle, feet towards the middle."""
    L, n = words(text, gap); return s.line([[((r + y * size) * math.cos(a), (r + y * size) * math.sin(a)) for x, y in l for a in [turn + (n / 2 - x) * size / (r + size / 2)]] for l in L], w)
def flat_word(text, x, y, size, squeeze=1.): L, n = words(text); return [[(x + (a - n / 2) * size * squeeze, y + (b - .5) * size) for a, b in l] for l in L]
def cover(s, rim=.030, lip=.026):
    """Frame, gap and rim of a round cover: relief, and the disc inside that takes the pattern."""
    r0 = s.l / 2 - .002; h = np.full((s.H, s.W), -5., np.float32); r1 = r0 - rim; h = np.where(s.R > r1, 0, h); h = np.where((s.R > r1 - .005) & (s.R <= r1), -14, h); r2 = r1 - .005; h = np.where((s.R <= r2) & (s.R > r2 - lip), 0, h); return h, r2 - lip, disc(s, r0)
def covers():
    A, B = page(); s = Sheet('sewer'); h, r, al = cover(s); g = .036; q = np.maximum(np.abs((s.X / g + .5) % 1 - .5), np.abs((s.Y / g + .5) % 1 - .5)); band = (np.abs(s.Y) < .046) & (np.abs(s.X) < .27); waf = (q < .335) & (s.R < r - .006) & ~((np.abs(s.Y) < .054) & (np.abs(s.X) < .278)); h = np.where(waf, 0, h); h = np.where(band, -4, h); h = np.maximum(h, -4 + 4 * s.line(flat_word('NYC SEWER', 0, 0, .062, .82), .0105)); [h := np.where(np.hypot(s.X - x, s.Y) < .014, -30, h) for x in (-.306, .306)]; iron(A, B, s, h, al, 41)
    s = Sheet('electric'); h, r, al = cover(s, .034, .022); g = .038; a = s.X / g; b = s.Y / g / .8660254; row = np.round(b); u = a - .5 * (row % 2); btn = np.hypot((u - np.round(u)) * g, (b - row) * g * .8660254) < .0118; h = np.where(btn & (s.R < .245), 0, h); h = np.where((s.R > .262) & (s.R < .278), 0, h); spoke = np.abs(((s.T / 6.283 * 54) % 1) - .5) * 6.283 / 54 * s.R; h = np.where((s.R > .292) & (s.R < r - .010) & (spoke < .0085), 0, h); h = np.where(s.R < .036, 0, h); vent = np.zeros_like(h)
    for i in range(12): t = (i + .5) / 12 * 6.283; vent = np.maximum(vent, np.hypot(s.X - .176 * math.cos(t), s.Y - .176 * math.sin(t)) < .0165)
    for x in (-.29, .29): vent = np.maximum(vent, (np.abs(s.Y - 0) < .011) & (np.abs(s.X - x) < .024))
    iron(A, B, s, np.where(vent > 0, -40, np.where(soft(vent, 6 / s.mm) > .02, 0, h)), al, 43)
    s = Sheet('phone'); e = s.l / 2 - .002 - np.maximum(np.abs(s.X), np.abs(s.Y)); h = np.where(e < .042, 0, -4.); h = np.where((e > .042) & (e < .048), -16, h); h = np.where((e > .048) & (e < .062), 0, h); L = .043; i, j = np.floor(s.X / L), np.floor(s.Y / L); fx, fy = s.X / L - i - .5, s.Y / L - j - .5; odd = (i + j) % 2 > .5; p, t = np.where(odd, fx, fy), np.where(odd, fy, fx); loz = (np.abs(p) / .40 + np.abs(t) / .155) < 1; h = np.where(loz & (e > .068), 0, h)
    for x in (-.24, .24):
        for y in (-.24, .24): d = np.maximum(np.abs(s.X - x) - .038, np.abs(s.Y - y) - .024); h = np.where(d < .008, 0, h); h = np.where(d < 0, -22, h); h = np.where((np.abs(s.Y - y) < .006) & (d < .001), -2, h)
    h = np.where((np.abs(s.X) < .0028) & (e > .048), -14, h); iron(A, B, s, h, ss(0, .0015, e + .001), 45, (.070, .066, .062))
    s = Sheet('steam'); h, r, al = cover(s, .036, .020); h = np.where((np.abs((s.R / .034) % 1 - .5) < .27) & (s.R < r - .004), 0, h); sp = np.abs(((s.T / 6.283 * 8) % 1) - .5) * 6.283 / 8 * s.R; h = np.where((sp < .012) & (s.R < r), 0, h); h = np.where(s.R < .062, 0, h); v = (np.abs(((s.T / 6.283 * 16 + .5) % 1) - .5) * 6.283 / 16 * s.R < .012) & (s.R > .185) & (s.R < .235); h = np.where(v, -40, h); iron(A, B, s, h, al, 47, (.074, .060, .050))
    return A, B
def irons():
    A, B = page(); s = Sheet('grate'); e = np.minimum(s.l / 2 - .002 - np.abs(s.X), s.w / 2 - .002 - np.abs(s.Y)); bar = np.abs((s.X / .052 + .5) % 1 - .5) * .052 < .0118; h = np.where((e < .030) | bar | (np.abs(s.Y) < .011), 0, -60); iron(A, B, s, h, ss(0, .0015, e + .001), 51)
    s = Sheet('electric2'); h, r, al = cover(s, .030, .030); g = .058; a = s.X / g; b = s.Y / g / .8660254; row = np.round(b); u = a - .5 * (row % 2); qx, qy = np.abs((u - np.round(u)) * g), np.abs((b - row) * g * .8660254); hexa = np.maximum(qx, qx * .5 + qy * .8660254); h = np.where((hexa < .0225) & (s.R < r - .010), 0, h); h = np.where((hexa < .010) & (s.R < r - .010), -4, h); vent = np.zeros_like(h)
    for i in range(20): t = i / 20 * 6.283; vent = np.maximum(vent, np.hypot(s.X - .295 * math.cos(t), s.Y - .295 * math.sin(t)) < .0125)
    iron(A, B, s, np.where(vent > 0, -40, np.where(soft(vent, 6 / s.mm) > .02, 0, h)), al, 53, (.060, .057, .055))
    s = Sheet('sewer2'); h, r, al = cover(s, .026, .034); star = np.cos(((s.T / 6.283 * 6) % 1 - .5) * 6.283 / 6); h = np.where((s.R * star < .135) & (s.R * star > .118), 0, h); h = np.where((s.R > .205) & (s.R < .220), 0, h); g = .030; q = np.maximum(np.abs((s.X / g + .5) % 1 - .5), np.abs((s.Y / g + .5) % 1 - .5)); h = np.where((q < .32) & ((s.R * star < .110) | ((s.R > .145) & (s.R < .198))), 0, h); h = np.maximum(h, -5 + 5 * round_word(s, 'SEWER', .236, .058, .0105, 1.5708)); h = np.maximum(h, -5 + 5 * round_word(s, 'N Y C', .236, .058, .0105, 1.5708 + 3.1416)); [h := np.where(np.hypot(s.X - x, s.Y) < .013, -30, h) for x in (-.268, .268)]; iron(A, B, s, h, al, 55)
    s = Sheet('vault'); e = np.minimum(s.l / 4 - .003 - np.abs(np.abs(s.X) - s.l / 4), s.w / 2 - .002 - np.abs(s.Y)); bar = np.abs((s.X / .0345 + .5) % 1 - .5) * .0345 < .0048; rod = np.abs((s.Y / .1035 + .5) % 1 - .5) * .1035 < .0042; h = np.where(e < .020, 0, np.where(bar, 0, np.where(rod, -4, -70))); iron(A, B, s, np.where(e < 0, -20, h), np.ones_like(h), 57, (.092, .088, .083))
    for n, text, seed in (('water', 'WATER', 61), ('gas', 'GAS', 63)):
        s = Sheet(n); r = s.l / 2; h = np.where(s.R > r * .80, 0, np.where(s.R > r * .76, -12, -3.)); h = np.where((s.R < r * .76) & (s.R > r * .66), 0, h); h = np.maximum(h, -3 + 3 * s.line(flat_word(text, 0, 0, r * (.40 if n == 'water' else .56), .74), r * .10)); h = np.where((np.abs(s.X) < r * .09) & (np.abs(np.abs(s.Y) - r * .47) < r * .06), -12, h); iron(A, B, s, h, disc(s, r - .0015), seed, (.075, .062, .052))
    s = Sheet('valve'); r = s.l / 2; h = np.where(s.R > r * .76, 0, np.where(s.R > r * .70, -10, -2.5)); h = np.where((np.minimum(np.abs(s.X), np.abs(s.Y)) < r * .10) & (s.R < r * .5), 0, h); iron(A, B, s, h, disc(s, r - .001), 65, (.080, .062, .050))
    s = Sheet('coal'); h, r, al = cover(s, .016, .014); st = np.cos(((s.T / 6.283 * 8) % 1 - .5) * 6.283 / 8); petal = np.abs(((s.T / 6.283 * 8) % 1) - .5) * 2; h = np.where((s.R > .022) & (s.R < .030 + .062 * (1 - petal) ** .6), 0, h); h = np.where((s.R < .015) | ((s.R > .104) & (s.R < .110)), 0, h); dots = np.hypot((((s.T / 6.283 * 24) % 1) - .5) * 6.283 / 24 * s.R, s.R - .127) < .0062; h = np.where(dots, 0, h); iron(A, B, s, h, al, 67)
    s = Sheet('box'); e = np.minimum(s.l / 2 - .002 - np.abs(s.X), s.w / 2 - .002 - np.abs(s.Y)); h = np.where(e < .016, 0, np.where(e < .020, -12, -2.2)); L = .026; i, j = np.floor(s.X / L), np.floor(s.Y / L); fx, fy = s.X / L - i - .5, s.Y / L - j - .5; odd = (i + j) % 2 > .5; p, t = np.where(odd, fx, fy), np.where(odd, fy, fx); h = np.where(((np.abs(p) / .42 + np.abs(t) / .17) < 1) & (e > .026) & (np.abs(s.Y) > .034), 0, h); h = np.maximum(h, np.where(e > .02, -2.2 + 2.2 * s.line(flat_word('SIGNAL', 0, 0, .040, .9), .0072), h)); [h := np.where(np.hypot(s.X - x, s.Y - y) < .0085, -9, h) for x, y in ((-.180, .125), (.180, -.125))]; iron(A, B, s, h, ss(0, .001, e + .001), 69, (.105, .100, .094))
    return A, B

# ---------------------------------------------------------------- thick white paint: y is the way one drives, the foot of a letter towards the driver
def bicycle(s, x, y, k, rider=True):
    """A bicycle seen from the side, k metres long, wheels on y."""
    r = .235 * k; a, b = (x - k / 2 + r, y + r), (x + k / 2 - r, y + r); w = .052 * k; o = [arc(*a, r - w / 2, r - w / 2, 0, 360, 40), arc(*b, r - w / 2, r - w / 2, 0, 360, 40)]; q = lambda u, v: (x + u * k, y + v * k); F = [[a, q(-.16, .52), q(.17, .52), q(.0, .235), a], [q(.0, .235), q(-.19, .60)], [q(-.27, .61), q(-.12, .61)], [b, q(.15, .60), q(.24, .64)]]
    M = s.line(o + F, w); return np.maximum(M, np.maximum(s.line([[q(-.20, .72), q(.06, .97), q(.17, .74)], [q(-.17, .70), q(.02, .50), q(.02, .25)]], w * 1.7), s.fill(arc(*q(.15, 1.08), .085 * k, .085 * k, 0, 360, 20)))) if rider else M
def marks():
    A, B = page((.8, .8, .8)); keep = lambda s, m: put(A, B, s, (.8, .8, .8), soft(m, 1.2))
    tip = lambda x, y, w, l, th=0.: [(x + math.cos(th) * a - math.sin(th) * b, y + math.sin(th) * a + math.cos(th) * b) for a, b in ((-w / 2, 0), (w / 2, 0), (0, l))]
    s = Sheet('bike'); keep(s, bicycle(s, 0, -s.l / 2 + .25, .92)); s = Sheet('share'); m = bicycle(s, 0, -s.l / 2 + .05, .95); chev = lambda y: [(-.42, y), (0, y + .34), (.42, y), (.42, y + .19), (0, y + .53), (-.42, y + .19)]; keep(s, np.maximum(m, s.fill(chev(.30), chev(.72))))
    s = Sheet('ahead'); keep(s, s.fill([(-.065, -1.10), (.065, -1.10), (.065, .35), (-.065, .35)], tip(0, .28, .56, .82)))
    for n, k in (('left', -1), ('right', 1)): s = Sheet(n); keep(s, np.maximum(s.line([[(k * -.34, -1.05), (k * -.34, .10)] + [(k * x, y) for x, y in arc(-.02, .10, .32, .55, 180, 95, 12)]], .135), s.fill([(k * -.04, .18), (k * -.04, 1.10), (k * .56, .64)])))
    for n, t in (('bus', 'BUS'), ('only', 'ONLY'), ('stop', 'STOP'), ('slow', 'SLOW'), ('school', 'SCHOOL'), ('twenty', '20')):
        s = Sheet(n); L, k = words(t, .22); st = .125 if n != 'school' else .115; f = (s.w - st - .16) / k; g = s.l - st * 1.6 - .20; keep(s, s.line([[(x * f - k * f / 2, y * g - g / 2) for x, y in l] for l in L], st))
    s = Sheet('chevron'); keep(s, s.fill([(-.74, -.80), (0, .32), (.74, -.80), (.74, -.32), (0, .80), (-.74, -.32)])); return A, B

# ---------------------------------------------------------------- the spray can: a soft line with a grainy edge, drops where the hand stood still
def spray(s, lines, seed, w=.034):
    r = Rng(seed); m = np.zeros((s.H, s.W), np.float32)
    for l in lines:
        q = []
        for (x0, y0), (x1, y1) in zip(l, l[1:]): n = max(2, int(math.hypot(x1 - x0, y1 - y0) / .012)); q += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n + 1)]
        q = np.array(q); k = np.linspace(0, 1, len(q)); wob = np.stack([np.interp(k * len(q) / 14, np.arange(60), r.standard_normal(60)), np.interp(k * len(q) / 14, np.arange(60), r.standard_normal(60))], 1) * .006; q = q + wob; amt = .75 + .35 * np.interp(k * len(q) / 25, np.arange(60), r.random(60)); amt[:3] *= 1.35; amt[-3:] *= .7
        for (x, y), a in zip(q, amt): dx, dy = s.X - x, s.Y - y; d2 = (dx * dx + dy * dy) / (w * .42) ** 2; m = np.maximum(m, a * np.exp(-d2 ** 1.25 * .7))
    f = soft(m, .02 * s.sx); g = Rng(seed + 9).random((s.H, s.W)).astype(np.float32); g = ND.gaussian_filter(g, 1.1); g = (g - g.mean()) / g.std(); return np.clip(np.clip(m * 1.15, 0, 1) + (g > 1.9 - 1.1 * np.clip(f * 2, 0, 1)) * np.clip(f * 2.2, 0, .8) * (m < .5), 0, 1)
def sprays():
    A, B = page((.8, .8, .8)); T = lambda t, size, x=0., y=0., q=1.: flat_word(t, x, y, size, q); head = lambda x, y, d, k=.11: [(x - k * math.cos(d - .6), y - k * math.sin(d - .6)), (x, y), (x - k * math.cos(d + .6), y - k * math.sin(d + .6))]; up, dn = math.pi / 2, -math.pi / 2
    L = {'s0': [[(0, -.48), (.01, .48)], head(.01, .49, up), head(0, -.49, dn)], 's1': [[(0, -.62), (0, .62)], [(-.13, .62), (.13, .62)], [(-.13, -.62), (.13, -.62)], [(-.10, 0), (.10, 0)]], 's2': T('E', .34, 0, 0, 1.1) + [arc(0, 0, .25, .30, 100, 440, 40)], 's3': T('W', .34) + [[(-.18, -.24), (.17, -.22)]], 's4': T('OK', .40, 0, 0, .75) + [[(-.18, -.28), (.20, -.26)]], 's5': [[(0, .57), (-.01, .20)], head(0, .58, up, .10)] + T('12', .26, 0, 0, .8) + [[(0, -.18), (.01, -.57)], head(.01, -.58, dn, .10)],
         's6': [arc(0, 0, .22, .22, 80, 450, 40), [(-.15, -.15), (.16, .15)], [(-.15, .16), (.15, -.15)]], 's7': [[(0, -.75), (0, -.50)], [(.01, -.26), (0, .02)], [(0, .24), (.01, .50)], [(.01, .64), (.01, .78)]], 's8': T('6"', .30, -.03, .22, .8) + [[(0, -.02), (0, -.42)], head(0, -.43, dn)], 's9': [[(-.30, .16), (-.30, .32), (-.14, .32)], [(.14, .32), (.30, .32), (.30, .16)], [(.30, -.16), (.30, -.32), (.14, -.32)], [(-.14, -.32), (-.30, -.32), (-.30, -.16)]], 's10': T('G', .30, -.02, .28, .9) + [[(-.01, .06), (.0, -.45)], [(-.12, -.10), (.11, -.09)]], 's11': [[(-.15, -.20), (.16, .21)], [(-.16, .20), (.15, -.20)]]}
    for i, (n, l) in enumerate(L.items()): s = Sheet(n, 2); put(A, B, s, (.8, .8, .8), spray(s, l, 200 + i, .036))
    return A, B

# ---------------------------------------------------------------- leaves. Fallen ones: brown, spotted, curled at the edges
RAMP = {'brown': [(.018, .012, .008), (.085, .046, .024), (.170, .098, .052), (.290, .190, .105)], 'tan': [(.030, .021, .013), (.140, .088, .046), (.250, .168, .092), (.390, .290, .175)], 'rust': [(.022, .010, .006), (.120, .044, .018), (.205, .088, .032), (.300, .165, .075)], 'yellow': [(.060, .036, .010), (.300, .185, .035), (.460, .330, .070), (.560, .450, .160)], 'olive': [(.022, .022, .009), (.080, .080, .028), (.150, .140, .050), (.240, .215, .095)]}
def ramp(v, k): C = np.array(RAMP[k], np.float32); q = np.clip(v, 0, 1) * 3; i = np.minimum(q.astype(int), 2); return C[i] + (C[i + 1] - C[i]) * (q - i)[..., None]
def fetch_leaf(n, mask=None):
    a = scan(n); c = lin(a[..., :3] * 255); v = c @ np.array([.3, .6, .1], np.float32)
    if mask: m = scan(mask)[..., 0]
    else: g = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); m = ND.binary_opening(ND.binary_fill_holes(g > .035), iterations=2); lab, k = ND.label(m); m = (lab == 1 + np.argmax(ND.sum(m, lab, range(1, k + 1)))).astype(np.float32); m = soft(m, .8)
    ys, xs = np.nonzero(m > .5); q = np.s_[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]; return v[q], m[q]
def leaf(A, B, name, v, m, kind, seed, turn=0., wide=1., curl=.35, cut=0., size=.94, mir=False):
    """One leaf into its cell: v = the light and dark of the scan (its veins), m = its outline."""
    s = Sheet(name); r = Rng(seed); c, d = math.cos(turn), math.sin(turn); half = min(s.l, s.w) / 2 * size; X, Y = (s.X * c + s.Y * d) / half, (-s.X * d + s.Y * c) / half; X = -X if mir else X; X = X / wide; b1, b2 = s.noise(seed, 1, 4, 1.2), s.noise(seed + 1, 1, 5, 1.2); X = X + curl * .16 * b1; Y = Y + curl * .16 * b2; asp = max(v.shape) / 2; sy, sx = v.shape[0] / 2 - Y * asp, v.shape[1] / 2 + X * asp; smp = lambda a, o=1: ND.map_coordinates(a, [sy, sx], order=o, mode='constant', cval=0.).astype(np.float32); al = smp(m); w = smp(v)
    lo = smp(ND.gaussian_filter(v * m, 14) / (ND.gaussian_filter(m, 14) + 1e-3)); de = np.where(al > .3, w / np.maximum(lo, .004), 1.); edge = ND.distance_transform_edt(al > .5) * s.mm; n1, n2 = s.noise(seed + 2, 2, 12, 1.), s.noise(seed + 3, 20, 90, .7); al = al * (1 - cut * ss(.8, 1.3, n1 + .3 * n2))
    t = .47 + .20 * n1 * .6 + .33 * (np.clip(de, .4, 2.2) - 1) - .22 * np.exp(-edge / 5.) - .22 * ss(1.1, 1.9, n2 + .5 * n1); c3 = ramp(t, kind); bend = curl * 9 * (soft(b1 * b2 + .6 * b2, 6)) + 2.6 * np.exp(-edge / 7.) * curl * 2; h = bend + .55 * (np.clip(de, .5, 1.8) - 1); o = .78 + .22 * ss(0, 7, edge); put(A, B, s, c3 * o[..., None], al, h, .72, norm01(bend * (al > .3)), .75)
def shape(poly, veins, n=512):
    """A leaf that no scan exists for, drawn: outline and veins in a box of -1..1."""
    im = Image.new('L', (n, n), 0); f = lambda q: [((x + 1) * n / 2, (1 - y) * n / 2) for x, y in q]; ImageDraw.Draw(im).polygon(f(poly), fill=255); v = Image.new('L', (n, n), 0); d = ImageDraw.Draw(v); [d.line(f(l), fill=255, width=int(w * n)) for l, w in veins]; m = soft(np.asarray(im).astype(np.float32) / 255, 1.); r = spectral(n, 77, 8, 90, .8); return .10 * (1 + .12 * r + 1.1 * soft(np.asarray(v).astype(np.float32) / 255, 1.2)), m
def leaves():
    A, B = page((.12, .07, .04)); ma = fetch_leaf('MapleLeaf01_1K_BaseColor'); oa = fetch_leaf('OakLeaf01_1K_front_BaseColor', 'OakLeaf01_1K_front_Opacity'); l2 = fetch_leaf('GreenLeaf02_1K_front_BaseColor', 'GreenLeaf02_1K_front_Opacity'); l6 = fetch_leaf('GreenLeaf06_1K_front_BaseColor', 'GreenLeaf06_1K_front_Opacity')
    half = [(.03, -1), (.05, -.62), (.40, -.74), (.52, -.58), (.12, -.42), (.10, -.22), (.62, -.30), (.95, -.12), (.80, .02), (.14, .06), (.10, .20), (.50, .28), (.74, .50), (.58, .52), (.16, .46), (.10, .60), (.22, .80), (.10, .82), (0, 1)]; pin = shape([(x, y) for x, y in half] + [(-x, y - .04) for x, y in half[::-1]], [([(0, -1), (0, .95)], .012)] + [([(0, a), (k * b, c)], .007) for k in (-1, 1) for a, b, c in ((-.62, .42, -.64), (-.30, .75, -.14), (.06, .62, .44), (.40, .16, .76))])
    fan = [(0, -1), (.03, -.35)] + [(math.sin(t) * (.98 + .05 * math.sin(t * 17)), -.42 + 1.22 * math.cos(t) * (.95 + .05 * math.sin(t * 23))) for t in np.linspace(1.35, .06, 24)] + [(0, .42)] + [(-math.sin(t) * (.98 + .05 * math.sin(t * 15)), -.42 + 1.22 * math.cos(t) * (.95 + .05 * math.sin(t * 19))) for t in np.linspace(.06, 1.35, 24)] + [(-.03, -.35)]; gink = shape(fan, [([(0, -.42), (math.sin(t) * .95, -.42 + 1.16 * math.cos(t))], .004) for t in np.linspace(-1.3, 1.3, 34)] + [([(0, -1), (0, -.35)], .016)])
    leaf(A, B, 'maple1', *ma, 'brown', 301, .3); leaf(A, B, 'maple2', *ma, 'rust', 303, 2.2, .92, .6, mir=True); leaf(A, B, 'maple3', *ma, 'tan', 305, 4.1, .8, .9, .3); leaf(A, B, 'oak1', *pin, 'brown', 307, .5); leaf(A, B, 'oak2', *pin, 'rust', 309, 2.4, .9, .7, mir=True); leaf(A, B, 'oak3', *oa, 'tan', 311, 3.6, 1., .6)
    leaf(A, B, 'plane1', *ma, 'tan', 313, 5.2, 1.12, .5, mir=True); leaf(A, B, 'plane2', *ma, 'olive', 315, 1.4, 1.15, .8, .2); leaf(A, B, 'ginkgo1', *gink, 'yellow', 317, .9, 1., .4); leaf(A, B, 'ginkgo2', *gink, 'yellow', 319, 3.8, .95, .7); leaf(A, B, 'linden', *l6, 'brown', 321, 2.9, 1., .5); leaf(A, B, 'curl1', *l2, 'brown', 323, .8, .42, 1.3); leaf(A, B, 'curl2', *ma, 'brown', 325, 2.6, .45, 1.6)
    s = Sheet('locust'); r = Rng(331); m = np.zeros((s.H, s.W), np.float32); c = np.zeros((s.H, s.W, 3), np.float32); h = np.zeros_like(m); fine = s.noise(332, 10, 60, .7)
    for i in range(70): x, y, t, a, b = (r.random() - .5) * s.l * .84, (r.random() - .5) * s.w * .84, r.random() * 6.28, .0085 + .006 * r.random(), .0032 + .0016 * r.random(); u, v = (s.X - x) * math.cos(t) + (s.Y - y) * math.sin(t), -(s.X - x) * math.sin(t) + (s.Y - y) * math.cos(t); k = ss(1.06, .92, np.hypot(u / a, v / b)); q = ramp(np.full_like(k, .35 + .5 * r.random()) + .1 * fine, r.choice(['yellow', 'tan', 'brown'])); c = c * (1 - k[..., None]) + q * k[..., None] * (1 - .25 * np.exp(-(v / .0007) ** 2))[..., None]; m = np.maximum(m, k); h = np.where(k > .5, 1.2 * (1 - (v / b) ** 2), h)
    put(A, B, s, c, m, h, .7)
    s = Sheet('twig'); r = Rng(341); L = [[(-.13, -.02), (-.05, .005), (.03, .0), (.13, .035)], [(-.05, .005), (.0, .05), (.04, .062)], [(.03, .0), (.07, -.045)]]; m = np.maximum(s.line(L[:1], .0062), s.line(L[1:], .0036)); d = ND.distance_transform_edt(m > .5) * s.mm; put(A, B, s, np.array([.115, .078, .050], np.float32) * (1 + .3 * s.noise(342, 20, 120, .5))[..., None], m, np.sqrt(np.maximum(d, 0)) * 1.6, .85)
    s = Sheet('heap'); r = Rng(351); x0, y0, x1, y1 = s.at; big = x1 - x0; ca, cb = np.zeros((big, big, 4), np.float32), np.zeros((big, big, 4), np.float32); cb[..., :2] = .5; cb[..., 2] = .8; names = ['maple1', 'maple2', 'maple3', 'oak1', 'oak2', 'oak3', 'plane1', 'plane2', 'linden', 'curl1', 'curl2', 'ginkgo1']
    for i in range(46):
        n = names[r.integers(len(names))]; q = CELLS[n]; src = np.s_[q[2] * 2:q[4] * 2, q[1] * 2:q[3] * 2]; k = q[5] / s.l; w = max(8, int(big * k)); t = r.random() * 360; f = lambda a: np.stack([np.asarray(Image.fromarray(a[..., j]).resize((w, w), Image.BOX).rotate(t, Image.BILINEAR)) for j in range(4)], -1); a, b = f(A[src]), f(B[src]); g = r.standard_normal(2) * .20; px, py = int(np.clip(big * (.5 + g[0]) - w / 2, 2, big - w - 2)), int(np.clip(big * (.5 + g[1]) - w / 2, 2, big - w - 2)); al = a[..., 3:4]; D = np.s_[py:py + w, px:px + w]
        co, si = math.cos(math.radians(t)), math.sin(math.radians(t)); nx, ny = b[..., 0] * 2 - 1, b[..., 1] * 2 - 1; b = np.concatenate([np.stack([(nx * co + ny * si) * .5 + .5, (-nx * si + ny * co) * .5 + .5], -1), b[..., 2:]], -1); sh = soft(np.pad(al[..., 0], 4)[2:-6, 2:-6] if False else np.roll(al[..., 0], (2, 2), (0, 1)), 2.)[..., None]; ca[D][..., :3] *= 1 - .55 * sh; ca[D] = np.concatenate([ca[D][..., :3] * (1 - al) + a[..., :3] * al * (.8 + .4 * r.random()), np.maximum(ca[D][..., 3:], al)], -1); cb[D] = cb[D] * (1 - al) + b * al
    A[y0:y1, x0:x1], B[y0:y1, x0:x1] = ca, cb; return A, B

# ---------------------------------------------------------------- litter, nobody's brand
def facets(s, seed, n, amp):
    """Crumpled: planes that meet in sharp folds."""
    r = Rng(seed); h = np.zeros((s.H, s.W), np.float32)
    for i in range(n): t = r.random() * 6.283; q = (s.X * math.cos(t) + s.Y * math.sin(t)) / s.l + (r.random() - .5) * .8; w = .05 + .3 * r.random(); h += amp * (r.random() - .5) * 2 * np.abs(((q / w) % 2) - 1) * w
    return soft(h, 1.5)
def trash():
    A, B = page((.3, .3, .3)); rot = lambda s, t: (s.X * math.cos(t) + s.Y * math.sin(t), -s.X * math.sin(t) + s.Y * math.cos(t)); rect = lambda x, y, a, b, e=.0012: ss(e, -e, np.maximum(np.abs(x) - a, np.abs(y) - b)); C = lambda *v: np.array(v, np.float32)
    s = Sheet('receipt'); x, y = rot(s, .35); y = y + .010 * np.sin(x * 38) + .004 * np.sin(x * 90 + 1); m = rect(x, y, .092, .028); txt = (np.abs((x / .0052) % 1 - .5) < .22) & (np.abs(y) < .021) & (s.noise(401, 60, 200, .2) > -.2) & (np.sin(x * 61) > -.75); c = C(.62, .61, .58) * (1 - .10 * np.abs(np.sin(x * 19)))[..., None]; c = np.where(txt[..., None], c * .55, c); put(A, B, s, c, m, 5 * np.sin(x * 38) + 2 * np.sin(x * 90 + 1), .8)
    s = Sheet('ball'); h = facets(s, 411, 26, 46); e = s.R + .0030 * s.noise(412, 1.5, 6) + .0006 * s.noise(413, 8, 20); m = ss(.0425, .041, e); d = 16 * np.sqrt(np.clip(1 - (e / .045) ** 2, 0, 1)); hh = h + d; o = np.clip(1 - (soft(hh, 14) - hh) * .10, .45, 1.1); put(A, B, s, C(.60, .59, .56) * o[..., None], m, hh, .85, None, .8)
    s = Sheet('napkin'); x, y = rot(s, .9); m = np.maximum(rect(x + .012, y, .058, .062, .002), rect(x - .020, y + .01, .044, .050, .002)); e = m * (1 - .0); h = facets(s, 421, 10, 16); q = (np.abs(((x / .0062) % 1) - .5) < .12) & (np.abs(np.abs(y) - .053) < .006); c = C(.56, .53, .48) * np.clip(1 + h * .03, .7, 1.15)[..., None]; c = np.where(q[..., None], c * .82, c); c *= (1 - .35 * ss(.9, 1.6, s.noise(422, 2, 9)))[..., None]; put(A, B, s, c, e, h * .8, .95)
    s = Sheet('flyer'); x, y = rot(s, -.42); m = rect(x, y, .108, .070) * (1 - ss(0, .004, x * .5 + y - .108)); h = facets(s, 431, 5, 14); c = np.where((x > .02)[..., None], C(.50, .10, .07), C(.55, .50, .20)); c = np.where(((np.abs(x + .045) < .042) & (np.abs(y - .02) < .032))[..., None], C(.09, .15, .24) * (1 + .4 * s.noise(432, 3, 20))[..., None], c); c = np.where(((np.abs(((y / .011) % 1) - .5) < .2) & (np.abs(x - .062) < .034) & (np.abs(y) < .05))[..., None], C(.62, .60, .56), c); c = np.where(((np.abs(((y / .007) % 1) - .5) < .22) & (np.abs(x + .045) < .04) & (y < -.022) & (y > -.06))[..., None], c * .4, c); put(A, B, s, c * (np.clip(1 + h * .02, .7, 1.1) * (1 - .3 * ss(1, 1.7, s.noise(433, 2, 10))))[..., None], m, h, .5)
    s = Sheet('lid'); r = s.R; m = ss(.0455, .0443, r); h = np.where(r > .041, 1.5, np.where(r > .036, 6., np.where(r > .031, 3., 2.))); d = ss(.0052, .0045, np.hypot(s.X - .027, s.Y)); h = h - 3 * d; h = soft(h, 1.2 / s.mm); c = C(.66, .65, .62) * (1 - .12 * ss(.6, 1.6, s.noise(441, 2, 12)))[..., None]; o = np.clip(1 - (soft(h, 3 / s.mm) - h) * .12, .5, 1.1); put(A, B, s, mix(c * o[..., None], C(.03, .02, .015), d), m, h, .38)
    s = Sheet('cup'); x, y = rot(s, .5); t = (x + .055) / .110; w = .025 + .017 * t; q = np.abs(y) / w; m = ss(1.02, .97, q) * ss(-.02, .01, t) * ss(1.03, 1., t); lip = ss(.945, .96, t) * ss(1.06, 1.02, t) * ss(1.09, 1.04, np.abs(y) / .042); h = 26 * np.sqrt(np.clip(1 - q * q, 0, 1)) + 1.6 * lip; band = (t > .30) & (t < .78); c = np.where(band[..., None], C(.215, .135, .075) * (1 + .10 * np.sin(y * 1500))[..., None], C(.58, .57, .54)); c = np.where((np.abs(t - .16) < .02)[..., None], C(.10, .24, .17), c); sh = (.62 + .38 * np.sqrt(np.clip(1 - q * q, 0, 1)))[..., None]; put(A, B, s, np.where((lip > .5)[..., None], C(.62, .61, .58), c * sh), np.maximum(m, lip), h, .6, None, .5)
    s = Sheet('can'); x, y = rot(s, -.7); d1 = facets(s, 451, 12, 26); y = y + .0025 * np.sin(x * 130) + d1 * .00012; q = np.abs(y) / .029; m = ss(1.03, .98, q) * ss(.0565, .0545, np.abs(x)); h = 20 * np.sqrt(np.clip(1 - q * q, 0, 1)) + d1 * .55; al = C(.46, .46, .47); body = np.where((np.abs(y - .004 - .008 * np.sin(x * 45)) < .0085)[..., None], C(.55, .55, .55), C(.30, .035, .040)); c = np.where((np.abs(x) > .048)[..., None], al, body); put(A, B, s, c * (.55 + .45 * np.sqrt(np.clip(1 - q * q, 0, 1)) + d1 * .006)[..., None], m, h, .32, None, .5)
    s = Sheet('cap'); r = s.R; tee = .0145 + .0009 * np.cos(s.T * 21); m = ss(tee + .0003, tee - .0002, r); h = np.where(r > .0125, 1. + 1.4 * np.cos(s.T * 21), 4.); h = soft(h, .7 / s.mm); c = np.where((r < .0118)[..., None], C(.14, .20, .10), C(.32, .30, .26)); c = np.where(((np.abs(r - .0090) < .0006) | (np.abs(s.X) < .0009) & (r < .0075))[..., None], C(.55, .52, .40), c); put(A, B, s, mix(c, C(.15, .075, .035), .7 * ss(.6, 1.4, s.noise(461, 2, 10))), m, h, .45, None, .5)
    def butt(s, x, y, t, l=.026, seed=0, w=.0039):
        X, Y = (s.X - x) * math.cos(t) + (s.Y - y) * math.sin(t), -(s.X - x) * math.sin(t) + (s.Y - y) * math.cos(t); Y = Y + .0012 * np.sin(X * 120 + seed); q = np.abs(Y) / w; m = ss(1.12, .92, q) * ss(l / 2 + .0006, l / 2, np.abs(X)); f = X < l * .22; c = np.where(f[..., None], C(.42, .22, .085), C(.58, .56, .51)); c = np.where((X > l * .44)[..., None], C(.04, .038, .036), c); c = np.where((X < -l * .475)[..., None], C(.40, .36, .27), c); return c * (.6 + .4 * np.sqrt(np.clip(1 - q * q, 0, 1)))[..., None], m, 3.6 * np.sqrt(np.clip(1 - q * q, 0, 1)) * (m > .1)
    s = Sheet('butt1'); c, m, h = butt(s, 0, 0, .6); put(A, B, s, c, m, h, .85)
    s = Sheet('butts'); r = Rng(471); c = np.zeros((s.H, s.W, 3), np.float32); m = np.zeros((s.H, s.W), np.float32); h = np.zeros_like(m)
    for i in range(9): a, b, d = butt(s, (r.random() - .5) * .27, (r.random() - .5) * .27, r.random() * 6.28, .015 + .016 * r.random(), i); c = mix(c, a, b); m = np.maximum(m, b); h = np.maximum(h, d)
    put(A, B, s, c, m, h, .85)
    s = Sheet('straw'); x, y = rot(s, .8); y = y + np.where(x > .04, (x - .04) * .5, 0); q = np.abs(y) / .0034; m = ss(1.08, .9, q) * ss(.092, .0915, np.abs(x)); c = np.where((np.abs(((x * 1.0 + y * 1.5) / .016) % 1 - .5) < .22)[..., None], C(.50, .06, .05), C(.62, .61, .58)); put(A, B, s, c * (.6 + .4 * np.sqrt(np.clip(1 - q * q, 0, 1)))[..., None], m, 3 * np.sqrt(np.clip(1 - q * q, 0, 1)), .5)
    s = Sheet('glove'); F = [[(-.02, -.075), (-.01, -.01)], [(-.028, .01), (-.052, .072)], [(-.008, .015), (-.018, .090)], [(.012, .015), (.016, .086)], [(.030, .005), (.050, .064)], [(-.030, -.03), (-.075, -.002)]]; m = np.maximum(s.line(F[1:], .021), s.fill([(-.040, -.070), (.030, -.072), (.044, .012), (-.040, .022)])); m = np.maximum(m, s.fill([(-.036, -.105), (.026, -.106), (.030, -.070), (-.040, -.068)])); d = ND.distance_transform_edt(m > .5) * s.mm; h = 9 * (1 - np.exp(-d / 5)) + facets(s, 481, 9, 9); knit = .85 + .3 * (np.abs(((s.X / .0042) % 1) - .5) * 2) * (.6 + .4 * np.abs(((s.Y / .0036) % 1) - .5) * 2); put(A, B, s, C(.030, .031, .036) * (knit * (.6 + .4 * ss(0, 6, d)))[..., None], soft(m, 1), h, .95)
    s = Sheet('bag'); e = s.R + .026 * s.noise(491, 1, 3.5) + .0045 * s.noise(492, 5, 14); m = ss(.160, .156, e); h = facets(s, 493, 46, 60) + 22 * np.sqrt(np.clip(1 - (e / .160) ** 2, 0, 1)); o = np.clip(1 - (soft(h, 20) - h) * .035, .35, 1.35); put(A, B, s, C(.50, .50, .49) * o[..., None], m * (.86 + .14 * ss(-8, 10, h)), h, .34, None, .8)
    s = Sheet('wrap'); x, y = rot(s, .25); m = rect(x + .004 * np.sin(y * 160), y, .052, .024, .0015); m = np.where(np.abs(x) > .044, m * (np.abs(((y / .0036) % 1) - .5) < .46), m); h = facets(s, 495, 18, 26); c = np.where((np.abs(x) > .040)[..., None], C(.42, .40, .34), np.where((np.abs(y + .004) < .009)[..., None], C(.58, .52, .26), C(.05, .14, .32))); put(A, B, s, c * np.clip(1 + h * .05, .55, 1.35)[..., None], m, h, .28)
    s = Sheet('grit'); I, e, no = pebbles(1024, s.l * 1000 / 1024, [(9000, 1.2, 3.2), (900, 3, 7), (60, 7, 14)], 497, (5, 8), .8, .2); q = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((s.W, s.H), Image.BILINEAR)); near = np.clip(1.25 - s.R / .20 + .35 * s.noise(498, 2, 9), 0, 1); r = Rng(499); on = r.random(no + 1).astype(np.float32); k = q(((on[I] < .85) & (I > 0)).astype(np.float32) * ss(0, .3, e)) * (q(on[I]) < near); dust = near * .55 * ss(-.6, .8, s.noise(500, 6, 60, .7)); c3 = paint(I, no, [(30, .21, .185, .15), (22, .15, .145, .14), (12, .33, .31, .28), (8, .10, .09, .085), (4, .06, .20, .16)], 501); c3 = np.stack([q(c3[..., j]) for j in range(3)], -1); put(A, B, s, mix(np.array([.145, .125, .10], np.float32), c3, k), np.maximum(k, dust), q(np.sqrt(e) * 1.2) * k, .92)
    s = Sheet('glass'); r = Rng(503); m = np.zeros((s.H, s.W), np.float32); c = np.zeros((s.H, s.W, 3), np.float32); h = np.zeros_like(m)
    for i in range(90): g = r.standard_normal(2) * .075; t, z = r.random() * 6.28, .003 + .011 * r.random() ** 3; k = r.integers(3, 6); an = np.sort(r.random(k)) * 6.28 + t; p = s.fill([(g[0] + z * math.cos(a), g[1] + z * math.sin(a)) for a in an]); q = C(.055, .110, .060) if r.random() < .75 else C(.30, .34, .32); c = mix(c, q * (.7 + .9 * r.random()), p); m = np.maximum(m, p); h = np.where(p > .5, s.X * 400 * (r.random() - .5) + s.Y * 400 * (r.random() - .5), h)
    put(A, B, s, c, m * .9, h, .08, None, .8); return A, B

# ---------------------------------------------------------------- pack
def halve(a, colour):
    """Half the size. Colour counts by how much of it is there, so that no dark rim appears round a leaf."""
    s = a.shape[0] // 2; r = lambda x: x.reshape(s, 2, s, 2, -1).mean((1, 3)); return np.concatenate([r(a[..., :3] * (a[..., 3:] + 1e-3)) / (r(a[..., 3:]) + 1e-3), r(a[..., 3:])], -1) if colour else r(a)
def bleed(a):  # colour runs on under what is clear
    c, w = a[..., :3] * a[..., 3:], a[..., 3:].copy(); out = a[..., :3].copy(); done = a[..., 3] > .02
    for q in (2, 6, 18, 50): g = np.stack([ND.gaussian_filter(c[..., j], q) for j in range(3)], -1); v = ND.gaussian_filter(w[..., 0], q); k = (~done) & (v > 1e-3); out[k] = (g / np.maximum(v, 1e-6)[..., None])[k]; done |= k
    return np.concatenate([out, a[..., 3:]], -1)
def shade(a, k):  # what lies loose darkens the ground around it a little: a soft rim of shadow, part of the picture
    o = a.copy()
    for n, (p, x0, y0, x1, y1, L, _) in CELLS.items():
        if p != PAGE[k]: continue
        S = np.s_[y0 * 2:y1 * 2, x0 * 2:x1 * 2]; c = a[S]; h, w = c.shape[:2]; m = c[..., 3]; r = min(9., .0085 / (L / w)) if n not in ('grit', 'glass') else 1.6; y, x = np.mgrid[0:h, 0:w]
        rim = np.clip(np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / 8, 0, 1); s = np.clip(ND.gaussian_filter(m, r, mode='constant') * 1.25, 0, 1) * .62 * rim * (1 - m); t = m + s; o[S][..., :3] = c[..., :3] * (m / np.maximum(t, 1e-4))[..., None]; o[S][..., 3] = t
    return o
DRAW = {'asphalt': asphalt, 'sett': sett, 'pebble': pebble, 'covers': covers, 'irons': irons, 'marks': marks, 'sprays': sprays, 'leaves': leaves, 'trash': trash, 'turf': turf, 'soil': soil}
if __name__ == '__main__':
    import time
    if not ARG.encode_only and not all(os.path.exists(f'{ARG.scans}/{n}.png') for n in NEED): PK.fetch(ARG.scans, ARG.ktx, [n + '.ktx2' for n in NEED])
    for k in [] if ARG.encode_only else ([x for x in ARG.only.split(',') if x] or list(PAGE)):
        t = time.time(); a, b = DRAW[k](); i = PAGE[k]; tile = k in SPAN; a = bleed(a) if not tile else a; a = shade(a, k) if k in ('leaves', 'trash') else a
        for n in (512, 256): a, b = halve(a, not tile), halve(b, False); save(f'{W}/a{n}_{i}.png', np.concatenate([srgb(a[..., :3]), a[..., 3:]], -1)); save(f'{W}/n{n}_{i}.png', b)
        print(k, f'{time.time() - t:.1f} s', flush=True)
    if not ARG.no_encode:
        exe, env = PK.tool(ARG.ktx); out = os.path.join(ROOT, 'public/data/walk/mat'); com = ['--generate-mipmap', '--threads', '2', '--layers', str(len(PAGE))]; S, U = ['--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb'], ['--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear']
        for name, src, args in (('a.high', 'a512', S + ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '230']), ('n.high', 'n512', U + ['--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', '2', '--zstd', '18']), ('a.low', 'a256', S + ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '230']), ('n.low', 'n256', U + ['--encode', 'basis-lz', '--clevel', '2', '--qlevel', '255', '--max-endpoints', '16128', '--max-selectors', '16128'])):
            f = f'{out}/ground_{name}.ktx2'; subprocess.run([exe, 'create', *args[:4], *com, *args[4:], *[f'{W}/{src}_{i}.png' for i in range(len(PAGE))], f], check=True, env=env); print(name, os.path.getsize(f), 'bytes', flush=True)
