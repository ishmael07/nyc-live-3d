# What time leaves on a wall, as masks: water that runs down from ledges, sills, brackets and air conditioners, repairs that follow the bricks, flaking paint, cracks, tags.
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
pi, TAU = np.pi, 2 * np.pi
N = 1024
def rng(seed): return np.random.Generator(np.random.PCG64(seed))
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(h, w, lo, hi, seed, slope=1.0, ay=1.0):
    """Noise that wraps, sd 1, with power between lo and hi waves across the width; ay > 1 stretches it upright."""
    W = np.fft.rfft2(rng(seed).standard_normal((h, w), dtype=np.float32)); fy = np.fft.fftfreq(h) * w * ay; fx = np.arange(w // 2 + 1); f = np.maximum(np.hypot(fy[:, None], fx[None]), 1e-6)
    o = np.fft.irfft2(W * f ** -slope / (1 + (lo / f) ** 6) / (1 + (f / hi) ** 6), s=(h, w)).astype(np.float32); o -= o.mean(); return o / (o.std() + 1e-9)

def threads(h, w, x0, y0, L, a, wide, seed, wander=.25, head=.02, wrap_y=False):
    """Threads of water: each starts at (x0, y0) pixels, runs L pixels down, a strong and `wide` pixels wide. Rows count from the top."""
    r = rng(seed); n = len(x0); x = x0.astype(np.float64).copy(); v = np.zeros(n); cls = np.array([.5, 1.0, 2.0, 4.0, 8.0, 16.0]); k = np.argmin(np.abs(np.log(np.maximum(wide, .3))[:, None] - np.log(cls)[None]), 1); im = np.zeros((len(cls), h, w), np.float32); last = int(np.ceil((y0 + L).max())) if n else 0
    for j in range(int(max(0, y0.min())) if n else 0, last if wrap_y else min(last, h)):
        t = (j - y0) / L; on = (t >= 0) & (t < 1)
        if on.any():
            q = t[on]; e = a[on] * np.minimum(1, q / head + .3) * (1 - q) ** (.6 + .8 * ((k[on] * 7919 + np.floor(x0[on])) % 5) / 4) * (.8 + .4 * r.random(on.sum())); X = x[on] % w; i = np.floor(X).astype(int); f = X - i; row = j % h; np.add.at(im, (k[on], row, i % w), e * (1 - f)); np.add.at(im, (k[on], row, (i + 1) % w), e * f)
        v = v * .92 + r.standard_normal(n) * wander * .12; x += np.where(t >= 0, v, 0)
    out = np.zeros((h, w), np.float32)
    for q, s in enumerate(cls):
        if im[q].any(): out += nd.gaussian_filter(im[q], (min(s * .7, 2), s * .62), mode=('wrap' if wrap_y else 'nearest', 'wrap')) * (s * 1.5)
    return out
def pack(*c): return np.clip(np.stack(c, -1), 0, 1).astype(np.float32)
def curtain_top(w, seed, n=26, lo=.0):
    """How strongly water comes over a ledge at every place along it."""
    q = noise(1, w, 3, 60, seed, .55)[0]; p = noise(1, w, 40, 300, seed + 1, .4)[0]; return np.clip(.42 + .34 * q + .16 * p, lo, 1.4)

def runs():
    """Layer 0, 8.128 m wide and 16.256 m high, wraps both ways. R dark threads, G washed or limy ones, B rust, A fine upright grain."""
    r = rng(5); f = lambda n, l0, l1, w0, w1, a0, a1, s: threads(N, N, r.random(n) * N, r.random(n) * N, l0 * (l1 / l0) ** r.random(n), a0 + (a1 - a0) * r.random(n) ** 2, w0 * (w1 / w0) ** (r.random(n) ** 1.6), s, wrap_y=True)
    grain = noise(N, N, 60, 420, 7, .25, 14); D = f(420, 40, 520, .6, 7, .05, .5, 11) + f(60, 160, 700, 5, 20, .02, .09, 12); D = 1 - np.exp(-2.6 * D * (.8 + .25 * noise(N, N, 6, 60, 13, .6, 2)).clip(.2, 1.6)); G = 1 - np.exp(-2.6 * (f(200, 60, 460, .8, 9, .04, .30, 14) + f(40, 120, 500, 6, 18, .02, .07, 15)) * (.85 + .3 * noise(N, N, 10, 90, 16, .5, 2)).clip(.2, 1.7))
    R = 1 - np.exp(-2 * f(46, 30, 260, .7, 4, .10, .8, 17) * (.8 + .35 * noise(N, N, 30, 200, 18, .4)).clip(.1, 1.8)); return pack(D, G, R, .5 + .17 * grain)
def curtain():
    """Layer 1, 8.128 m along a ledge and 8.128 m down from it (its top is the ledge), wraps along it. R dark, G washed, B rust, A how far down the wall is wet when it rains."""
    r = rng(21); t = curtain_top(N, 22, lo=.02); t = t / t.max()
    def f(n, p, l0, l1, w0, w1, a0, a1, s): x = r.choice(N, n, p=p / p.sum()) + r.random(n); return threads(N, N, x, r.random(n) * 3, l0 * (l1 / l0) ** (r.random(n) * .6 + .4 * t[x.astype(int) % N]), a0 + (a1 - a0) * r.random(n) ** 1.6, w0 * (w1 / w0) ** (r.random(n) ** 1.5), s, head=.004)
    y = np.arange(N)[:, None] / N; mod = (.85 + .22 * noise(N, N, 8, 90, 23, .5, 3)).clip(.2, 1.5); D = f(520, t ** 1.6, 40, 640, .6, 8, .05, .46, 24) + f(90, t ** 1.3, 120, 960, 6, 26, .015, .07, 25) + .30 * np.exp(-y * 16) * (t[None] * .8 + .2); D = 1 - np.exp(-1.5 * D * mod)
    G = 1 - np.exp(-2 * f(260, (1.02 - t) ** 2, 60, 700, .8, 12, .03, .24, 26) * mod); R = 1 - np.exp(-1.6 * f(34, np.ones(N), 40, 420, .7, 5, .1, .8, 27) * mod); L = (.10 + .75 * nd.gaussian_filter1d(t, 5, mode='wrap')) * (1 + .18 * noise(1, N, 20, 200, 28, .3)[0]); return pack(D, G, R, ss(L + .16, L - .02, y * 1.0))
def ends():
    """Layer 2: 8 x 4 variants of 1 x 2 m, 128 x 256 px, the place the water leaves in the middle of the top edge. R the end of a sill, G an air conditioner, B a rusting bolt, A lime out of a joint."""
    o = np.zeros((N, N, 4), np.float32); px = 128
    for i in range(32):
        r = rng(400 + i); c, q = i % 8, i // 8; far = .45 + 1.35 * r.random(); k = 256; W = 128
        n = 26; side = r.random(n) < .62; x = .5 * px + np.where(side, r.normal(0, .022, n), -np.abs(r.normal(.02, .16, n))) * px; l = np.where(side, .35 + .65 * r.random(n), .12 + .45 * r.random(n)) * far * px; a = threads(k, W, x, r.random(n) * 2, np.maximum(l, 6), np.where(side, .10 + .42 * r.random(n), .05 + .20 * r.random(n)), .6 + 3.2 * r.random(n) ** 2, 500 + i, .35, .02)
        n = 9; x = (.5 + r.normal(0, .020, n)) * px; b = threads(k, W, x, r.random(n) * 2, (.5 + .9 * r.random(n)) * min(1.95, far * 1.15) * px, .12 + .40 * r.random(n), 1 + 4 * r.random(n) ** 1.5, 600 + i, .30, .01) * ss(1.99, 1.5, np.arange(k) / px)[:, None]
        n = 7; x = (.5 + r.normal(0, .009, n)) * px; d = threads(k, W, x, r.random(n) * 3, (.25 + .75 * r.random(n)) * far * .8 * px, .2 + .7 * r.random(n), .7 + 2.4 * r.random(n) ** 2, 700 + i, .22, .01); yy, xx = np.mgrid[0:k, 0:W]; d += .9 * np.exp(-(((xx - 64) / 3.4) ** 2 + ((yy - 3) / 4.5) ** 2))
        n = 8; x = (.5 + r.normal(0, .035, n)) * px; e = threads(k, W, x, r.random(n) * 4, (.2 + .8 * r.random(n)) * far * .75 * px, .1 + .5 * r.random(n), 1 + 3 * r.random(n), 800 + i, .28, .01) + .7 * np.exp(-(((xx - 64) / 9) ** 2 + ((yy - 4) / 4) ** 2)) * (.6 + .5 * r.random((k, W)))
        z = np.stack([a, b, d, e], -1); m = (.9 + .22 * noise(k, W, 4, 40, 900 + i, .4)).clip(.3, 1.5)[..., None]; edge = ss(0, .10, np.minimum(xx, W - 1 - xx) / W)[..., None]; o[q * 256:q * 256 + 256, c * 128:c * 128 + 128] = (1 - np.exp(-z * m)) * edge * ss(2.0, 1.7, yy / px)[..., None]
    return o
def patches():
    """Layer 3, 13.0048 m square, 64 bricks by 192 courses, wraps. R which repair a brick belongs to (0 none), G clouds of soot, B what the rain keeps clean, A joints that were pointed again."""
    X, Y = 64, 192; r = rng(31); g = np.zeros((Y, X), np.float32); half = lambda j: (j % 2) * .5
    def block(x, y, w, h, v, tooth=.55):
        for j in range(int(h)):
            jj = int(y + j) % Y; a = x - half(jj) + (r.random() < tooth) * 1.0 * (r.random() - .5) * 2; b = x + w - half(jj) + (r.random() < tooth) * (r.random() - .5) * 2
            for i in range(int(round(a)), int(round(b))): g[jj, i % X] = v
    for _ in range(15): block(r.random() * X, r.random() * Y, 2 + 9 * r.random() ** 2, 5 + 34 * r.random() ** 1.5, r.choice([.25, .5, .75, 1.0]))
    for _ in range(7):  # cracks that were sewn up: a zigzag, two bricks wide, over many courses
        x, y, v = r.random() * X, r.random() * Y, r.choice([.25, .5, .75, 1.0])
        for j in range(int(30 + 70 * r.random())): x += r.choice([-.5, .5, 0]); w = r.choice([1, 2, 2]); [g.__setitem__((int(y + j) % Y, int(round(x - half(int(y + j)) + i)) % X), v) for i in range(w)]
    for _ in range(60): g[r.integers(Y), r.integers(X)] = r.choice([.25, .5, .75, 1.0])
    yy, xx = (np.arange(N) + .5) / N, (np.arange(N) + .5) / N; jy = np.floor((1 - yy) * Y).astype(int); ix = np.floor(xx[None] * X + half(jy)[:, None] - .0).astype(int) % X; R = g[jy[:, None], ix]
    jo = np.zeros((Y, X), np.float32); s = noise(Y, X, 2, 14, 33, .8)[::-1]; jo = ss(.55, .75, s + .25 * noise(Y, X, 8, 32, 34, .2)); A = nd.gaussian_filter(jo[jy[:, None], ix], 1.2, mode='wrap')
    soot = noise(N, N, 1.6, 30, 35, 1.15, .8); wash = noise(N, N, 2, 40, 36, 1.0, .45); return pack(R, .5 + .21 * soot, .5 + .21 * wash, A)
def flakes():
    """Layer 4, 4.064 m square, wraps. R paint or stone skin: what lies below a number has come off, G cracks, B chips and pits, A specks of black crust and lichen."""
    w = noise(N, N, 3, 60, 41, 1.0) * 14; w2 = noise(N, N, 3, 60, 42, 1.0) * 14; q = rng(43); P = q.random((420, 2)) * N; S = q.random(420); T = np.concatenate([P + [a * N, b * N] for a in (-1, 0, 1) for b in (-1, 0, 1)]); from scipy.spatial import cKDTree
    y, x = np.mgrid[0:N, 0:N].astype(np.float32); d, i = cKDTree(T).query(np.stack([(y + w).ravel(), (x + w2).ravel()], -1), k=2, workers=1); cell = S[i[:, 0] % 420].reshape(N, N); rim = ((d[:, 1] - d[:, 0]) / 30).reshape(N, N)
    big = noise(N, N, 1.5, 14, 44, 1.2); fine = noise(N, N, 60, 400, 45, .6); f = .30 * cell + .36 * (.5 + .21 * big) / .6 + .16 * np.clip(rim, 0, 1) + .05 * fine; f = nd.gaussian_filter(f, .8, mode='wrap'); rank = np.argsort(np.argsort(f[::4, ::4].ravel())).reshape(N // 4, N // 4); lo, hi = np.percentile(f, .5), np.percentile(f, 99.5); R = np.clip((f - lo) / (hi - lo), 0, 1); del rank
    c = np.zeros((N, N), np.float32); r = rng(46)
    def crack(x, y, a0, l, w, depth=0):
        a, fine = 0.0, 0.0
        for s in range(int(l)):
            a = a * .985 + r.normal(0, .045); fine = fine * .6 + r.normal(0, .42); b = a0 + a + fine; x += np.cos(b); y += np.sin(b); k = w * (1 - s / l) ** .5
            for u in range(-2, 3):
                for v in range(-2, 3): e = np.exp(-((u - x % 1) ** 2 + (v - y % 1) ** 2) / (.35 + k)) * min(1, k); jj, ii = int(y + v) % N, int(x + u) % N; c[jj, ii] = max(c[jj, ii], e)
            if depth < 2 and r.random() < .0032: crack(x, y, b + r.choice([-1, 1]) * (.45 + .6 * r.random()), l * (.2 + .35 * r.random()), w * .65, depth + 1)
    for _ in range(13): crack(r.random() * N, r.random() * N, r.choice([pi / 2, pi / 2, pi / 2, 0, .8, 2.3]) + r.normal(0, .25), 160 + 460 * r.random() ** 1.5, .35 + .75 * r.random())
    b = np.zeros((N, N), np.float32)
    for _ in range(520):
        X, Y, R0 = r.random() * N, r.random() * N, 1.3 * (1 - r.random() * .985) ** -.62; k = int(R0 * 1.6) + 2
        if k > 60: continue
        gy, gx = np.mgrid[-k:k + 1, -k:k + 1]; t = np.arctan2(gy, gx); q = r.random() * pi; X1 = gx * np.cos(q) + gy * np.sin(q); Y1 = gy * np.cos(q) - gx * np.sin(q); e = np.hypot(X1, Y1 * (1 + .9 * r.random())) / (R0 * (1 + sum(r.normal(0, .13) * np.sin(t * h + r.random() * 9) for h in (2, 3, 4, 5, 7)))); jj, ii = (gy + int(Y)) % N, (gx + int(X)) % N; b[jj, ii] = np.maximum(b[jj, ii], np.clip(1.25 - e, 0, 1) ** .7)
    s = noise(N, N, 90, 500, 47, .1); m = noise(N, N, 3, 40, 48, .9); A = ss(1.55, 2.5, s + .85 * m); return pack(R, c, b, nd.gaussian_filter(A, .5, mode='wrap'))
# ---------------------------------------------------------------- tags
GLYPH = {'A': ['06 13 20 34 46', '03 34'], 'B': ['06 00 30 32 03 34 36 06'], 'C': ['41 20 03 16 46'], 'D': ['06 00 32 44 06'], 'E': ['40 10 02 33 03 05 46'], 'F': ['06 00 40', '03 33'], 'G': ['41 10 03 16 45 43 23'], 'H': ['00 06', '03 43', '40 46'], 'I': ['20 26'], 'J': ['30 35 16 04'], 'K': ['00 06', '40 03 46'], 'L': ['00 06 46'], 'M': ['06 00 23 40 46'], 'N': ['06 00 46 40'], 'O': ['20 03 26 43 20'], 'P': ['06 00 31 33 03'], 'R': ['06 00 31 33 03 46'], 'S': ['41 10 12 34 36 05'], 'T': ['00 40', '20 26'], 'U': ['00 05 26 45 40'], 'V': ['00 26 40'], 'W': ['00 16 23 36 40'], 'X': ['00 46', '40 06'], 'Y': ['00 23 40', '23 16'], 'Z': ['00 40 06 46'], '1': ['11 20 26'], '3': ['01 30 32 13 34 36 05'], '7': ['00 40 16'], '9': ['41 10 02 13 41 46']}  # the hand of src/walk/tags.js, a grid of 4 by 6
NAMES = ['NEKO', 'DUST 1', 'RAZE', 'KIMO', 'SOAK', 'VEY 79', 'ZERK', 'OMEN 3', 'LUSH', 'TRIK', 'BAWK', 'HYPE', 'JINX 9', 'FLOE', 'ROOK', 'SEPT 7', 'GYRE', 'COZE', 'WELD', 'MOTH', 'ONYX 3', 'FAZE 1', 'LORE', 'CLAY', 'NOVA', 'DRIFT', 'EMBR', 'SLATE', 'PYRO 9', 'HEXA', 'WISP', 'KODA']  # made up
def bend(p, m=12):
    p = np.array([p[0], *p, p[-1]], float); o = []
    for i in range(len(p) - 3): t = np.linspace(0, 1, m)[:, None]; a, b, c, e = p[i:i + 4]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t ** 2 + (3 * b - a - 3 * c + e) * t ** 3))
    return np.concatenate(o)
def letters(r, word, x, y, w, h, lean, jit):
    """Strokes of a word in the box that starts at (x, y), letters w wide and h high."""
    out = []; at = x
    for c in word:
        if c == ' ': at += w * .35; continue
        k = .88 + .26 * r.random(); dy = (r.random() - .5) * h * .13; g = []; thin = c in 'I1'; o = -.32 * w if thin else 0
        for s in GLYPH[c]: g.append(bend([(at + o + int(q[0]) / 4 * w * k + (1 - int(q[1]) / 6) * h * lean + r.normal(0, jit * w), y + (1 - int(q[1]) / 6) * h * k + dy + r.normal(0, jit * h)) for q in s.split(' ')]))
        out.append(g); at += w * k * (.50 if thin else 1.16)
    return out, at
def hand(seed, W=256, H=128, z=4):
    """A name in one hand, written fast, now and then with a line under it or a crown over it."""
    r = rng(seed); im = Image.new('L', (W * z, H * z)); d = ImageDraw.Draw(im); word = NAMES[seed % len(NAMES)]; n = sum(1 if c not in 'I1 ' else .55 for c in word); wide = 3 + 2.6 * r.random(); G, _ = letters(r, word, .07, .27, .80 / n / 1.12, .42 + .14 * r.random(), .06 + .12 * r.random(), .035)
    def stroke(q, w):
        q = np.asarray(q)
        for a, b, k in zip(q, q[1:], np.linspace(0, 1, len(q) - 1)): u = w * (.72 + .45 * np.sin(pi * k) + .08 * r.random()) * z / 2; A = (a[0] * W * z, (1 - a[1]) * H * z); B = (b[0] * W * z, (1 - b[1]) * H * z); d.line([A, B], fill=255, width=max(1, int(u * 2))); d.ellipse([B[0] - u, B[1] - u, B[0] + u, B[1] + u], fill=255)
    for g in G: [stroke(q, wide) for q in g]
    k = r.random()
    if k < .5: stroke(bend([(.08, .15), (.5, .10 + .05 * r.random()), (.90, .17), (.60, .05)][:3 if r.random() < .5 else 4]), wide * .8)
    elif k < .68: c = .25 + .4 * r.random(); stroke(bend([(c - .07, .84), (c - .055, .96), (c - .02, .87), (c, .98), (c + .025, .87), (c + .06, .96), (c + .07, .84)], 6), wide * .6)
    a = np.asarray(im, np.float32) / 255; s = (nd.distance_transform_edt(a > .5) - nd.distance_transform_edt(a <= .5)) / z; s = s.reshape(H, z, W, z).mean((1, 3)); return np.clip(.5 + s / 12, 0, 1)
def bubble(seed, S=256, z=3):
    """A quick piece of three fat letters: 0 wall, .5 filling, 1 outline."""
    r = rng(seed); W = S * z; word = NAMES[(seed * 7) % len(NAMES)][:3]; G, end = letters(r, word, 0, 0, .225, .36, .05, .03); out = np.zeros((W, W), np.float32); m = np.zeros((W, W), bool); fat = .108 + .018 * r.random(); x0 = .5 - (end - .035) / 2 * .98
    for i, g in enumerate(G):
        im = Image.new('L', (W, W)); d = ImageDraw.Draw(im); up = .30 + .05 * (-1) ** i * r.random()
        for q in g:
            P = [((x0 + a * .98) * W, (1 - up - b) * W) for a, b in q]; u = fat * W / 2; d.line(P, fill=255, width=int(u * 2)); [d.ellipse([a - u, b - u, a + u, b + u], fill=255) for a, b in P]
        k = nd.binary_closing(np.asarray(im) > 127, iterations=3); e = nd.distance_transform_edt(np.pad(k, 1))[1:-1, 1:-1] / W; o = nd.distance_transform_edt(~k) / W; near = (o < .016) & ~k; out = np.where(k, np.where(e < .010, 1, .5), np.where(near, 1, out)); m |= k | near
    e = nd.distance_transform_edt(~m) / W; out = np.where((~m) & (e < .012), .78, out); return out.reshape(S, z, S, z).mean((1, 3))
def droppings():
    """Pigeons: white splashes and runs, 2.032 m square, thicker towards the top."""
    r = rng(77); n = 150; y0 = (r.random(n) ** 1.6) * 700; x = r.random(n) * N; a = threads(N, N, x, y0, 10 + 130 * r.random(n) ** 2, .25 + .9 * r.random(n), 1 + 6 * r.random(n) ** 2, 78, .3, .01); yy, xx = np.mgrid[-14:15, -14:15]
    for i in range(520): X, Y, R0 = int(r.random() * N), int(r.random() ** 1.5 * N), .8 + 5.5 * r.random() ** 3; e = np.clip(1.4 - np.hypot(xx, yy) / R0, 0, 1); jj = np.clip(yy + Y, 0, N - 1); ii = (xx + X) % N; a[jj, ii] = np.maximum(a[jj, ii], e)
    return np.clip(a, 0, 1)
def tags():
    """Layer 5. R 32 names (256 x 128 px, .5 is the edge of the line), G 16 fat ones (256 px square), B pigeons, A torn paper of old bills (4.064 m, .5 the edge)."""
    R = np.zeros((N, N), np.float32); G = R.copy()
    for i in range(32): r, c = divmod(i, 4); R[r * 128:r * 128 + 128, c * 256:c * 256 + 256] = hand(1200 + i)
    for i in range(16): r, c = divmod(i, 4); G[r * 256:r * 256 + 256, c * 256:c * 256 + 256] = bubble(1300 + i)
    q = rng(91); A = np.zeros((N, N), np.float32); tear = noise(N, N, 12, 200, 92, .8) * 7
    for _ in range(34): x, y, w, h = q.random() * N, q.random() * N, 60 + 60 * q.random(), 80 + 90 * q.random(); yy, xx = np.mgrid[0:N, 0:N]; dx, dy = np.abs((xx - x + N / 2) % N - N / 2), np.abs((yy - y + N / 2) % N - N / 2); d = np.minimum(w / 2 - dx, h / 2 - dy) + tear * q.random() * 2.2 - 6 * q.random(); A = np.maximum(A, np.clip(.5 + d / 16, 0, 1) * (.86 + .14 * q.random()))
    return pack(R, G, droppings(), A)
LAYERS = [runs, curtain, ends, patches, flakes, tags]
if __name__ == '__main__':
    import sys, time; o = sys.argv[1]; want = [int(k) for k in sys.argv[2].split(',')] if len(sys.argv) > 2 else range(len(LAYERS))
    for k in want: t = time.time(); a = LAYERS[k](); np.save(f'{o}/{LAYERS[k].__name__}.npy', (a * 255 + .5).astype(np.uint8)); im = np.concatenate([np.concatenate([a[..., 0], a[..., 1]], 1), np.concatenate([a[..., 2], a[..., 3]], 1)]); Image.fromarray((im * 255).astype(np.uint8)).save(f'{o}/look-{LAYERS[k].__name__}.png'); print(LAYERS[k].__name__, round(time.time() - t, 1), 's', [round(float(a[..., c].mean()), 3) for c in range(4)], flush=True)
