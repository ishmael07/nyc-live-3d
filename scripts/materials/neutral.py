# From a CC0 scan to a neutral tile: right size of the grains, no large stains, no repeat, colour divided out. Everything wraps.
import os, numpy as np
from tex import *
def rd(p): return np.asarray(Image.open(p).convert('RGB'), np.float32) / 255
def scan(d, name):
    """One scan as linear planes: 0-2 colour, 3-4 normal (GL), 5 roughness, 6 occlusion, 7 height."""
    if not os.path.exists(os.path.join(d, f'{name}__diff_1k.jpg')):  # ambientCG sets come as PNG, half the size
        g = lambda k: rd(os.path.join(d, f'{name}_1K-PNG_{k}.png')); a, n = lin(g('Color') * 255), g('NormalGL') * 2 - 1; return np.concatenate([a, n[..., :2], g('Roughness')[..., :1], np.ones(a.shape[:2] + (1,), np.float32), g('Displacement')[..., :1]], -1).astype(np.float32)
    f = lambda k: os.path.join(d, f'{name}__{k}_1k.jpg'); a = lin(rd(f('diff')) * 255); n = rd(f('nor_gl')) * 2 - 1; n = n[..., :2] / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-3)
    m = rd(f('arm')) if os.path.exists(f('arm')) else None; ro, oc = (m[..., 1], m[..., 0]) if m is not None else (np.full(a.shape[:2], .9, np.float32), np.ones(a.shape[:2], np.float32)); h = rd(f('disp'))[..., 0] if os.path.exists(f('disp')) else blur(a.mean(-1), 1.); return np.concatenate([a, n, ro[..., None], oc[..., None], h[..., None]], -1).astype(np.float32)
def square(s, seed=5):
    """A tall scan to a square one that still wraps: its lower end is changed over into what lay below, along a ragged line."""
    n = s.shape[1]
    if s.shape[0] <= n: return s
    k = n // 5; t = np.arange(n)[:, None] / k + spectral(n, seed, n / 200, n / 16, .8) * .12; w = ss(.35, .65, t)[..., None]; o = s[:n].copy(); o[:k] = (s[:n] * w + s[n:2 * n] * (1 - w))[:k]; return o
def size(s, n):
    """Resamples to n x n with wrap: box filter down, bicubic up."""
    k = s.shape[0]
    if k == n: return s
    pad = max(8, k // 16); t = np.pad(s, ((pad, pad), (pad, pad), (0, 0)), 'wrap'); m = int(round((k + 2 * pad) * n / k)); e = pad * n / k; o = []
    for q in range(s.shape[2]): o.append(np.asarray(Image.fromarray(t[..., q]).resize((n, n), Image.LANCZOS, box=(pad, pad, pad + k, pad + k)), np.float32))
    return np.stack(o, -1)
def flat(s, r, k=1., planes=(0, 1, 2)):
    """Takes out stains wider than r pixels (k = how much of them), keeps the mean."""
    s = s.copy()
    for q in planes: m = blur(s[..., q], r); s[..., q] *= (m.mean() / np.maximum(m, 1e-3)) ** k
    return s
def level(s, r): s = s.copy(); s[..., 3] -= blur(s[..., 3], r); s[..., 4] -= blur(s[..., 4], r); return s  # takes out the bend of the trunk or slab the scan came from
def turn(s, k, fx, fy):  # quarter turns and mirror images, normals turned along (y of a GL normal points up the picture)
    s = np.rot90(s, k); x, y = s[..., 3].copy(), s[..., 4].copy(); s = s.copy()
    for _ in range(k % 4): x, y = -y, x
    if fx: s = s[:, ::-1].copy(); x = -x[:, ::-1]
    if fy: s = s[::-1].copy(); y = -y[::-1]
    s[..., 3], s[..., 4] = x, y; return s
def quilt(s, n, patch, seed, bad=None, spin=False, soft=3., rag=.35):
    """n x n tile sewn from ragged pieces of the scan, each from another spot, so it shows no repeat of the scan's own size. bad: pixels of the scan that must not be used."""
    r = Rng(seed); g = max(2, int(round(n / patch * 1.5))); step = n / g; H, C = s.shape[0], s.shape[2]; mean = s.mean((0, 1)); y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    w1, w2 = spectral(n, seed + 1, n / (patch * 1.2), n / 5, .9) * patch * rag * .5, spectral(n, seed + 2, n / (patch * 1.2), n / 5, .9) * patch * rag * .5; best = np.full((n, n), 1e9, np.float32); P = []
    S = [s] if not spin else [turn(s, k, f, False) for k in range(4) for f in (0, 1)]; B = [None] if bad is None else [bad] if not spin else [np.rot90(bad, k)[:, ::-1] if f else np.rot90(bad, k) for k in range(4) for f in (0, 1)]
    for j in range(g):
        for i in range(g):
            for rep in range(1 if bad is None else 3): P.append(((i + .5 + (r.random() - .5) * .8) * step, (j + .5 + (r.random() - .5) * .8) * step, int(r.integers(H)), int(r.integers(H)), int(r.integers(len(S)))))
    def dist(p):
        cx, cy, ox, oy, k = p; dx = np.abs((x + w1 - cx + n / 2) % n - n / 2); dy = np.abs((y + w2 - cy + n / 2) % n - n / 2); d = np.hypot(dx, dy); jj, ii = ((y.astype(int) - int(cy) + n // 2) % n + oy) % H, ((x.astype(int) - int(cx) + n // 2) % n + ox) % H  # counted from the middle of the piece, so it runs on over the edge of the tile
        if bad is not None: d = d + B[k][jj, ii] * patch * 2
        return d, jj, ii
    for p in P: best = np.minimum(best, dist(p)[0])
    o = np.zeros((n, n, C), np.float32); W, W2 = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    for p in P:
        d, jj, ii = dist(p); w = np.exp(-np.maximum(d - best, 0) / soft); w[w < .02] = 0; m = w > 0; o[m] += (S[p[4]][jj[m], ii[m]] - mean) * w[m][:, None]; W += w; W2 += w * w
    return o / np.sqrt(W2)[..., None] + mean  # keeps the contrast where two pieces meet
def grow(m, r): return blur(m.astype(np.float32), r) > .08
def tone(s, sat=1., gain=1., lo=.0, hi=2.):
    """Colour as a factor round 1: sat keeps or drops its hue, gain its contrast."""
    a = s[..., :3] / s[..., :3].mean((0, 1)); l = a.mean(-1, keepdims=True); a = l + (a - l) * sat; a = np.clip(1 + (a - 1) * gain, lo, hi); return a / a.mean((0, 1))
def pack(det, mask, N2, ro, oc):
    """The two RGBA pictures of a layer: detail / 2 + mask, and normal xy + roughness + occlusion."""
    return np.concatenate([srgb(np.clip(det * .5, 0, 1)), np.clip(mask, 0, 1)[..., None]], -1), np.concatenate([np.clip(N2 * .5 + .5, 0, 1), np.clip(ro, 0, 1)[..., None], np.clip(oc, 0, 1)[..., None]], -1)
def norm01(h): lo, hi = np.percentile(h, .5), np.percentile(h, 99.5); return np.clip((h - lo) / (hi - lo), 0, 1)
