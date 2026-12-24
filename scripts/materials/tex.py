# Small toolkit for tiles that wrap (numpy only). Heights are in millimetres.
import numpy as np
from PIL import Image

class Rng(np.random.Generator):
    def __init__(s, seed): super().__init__(np.random.PCG64(seed))

def _freq(n):
    f = np.fft.fftfreq(n) * n; return np.hypot(f[:, None], f[None, :n // 2 + 1])

def spectral(n, seed, lo, hi, slope=1.0, aniso=None):
    """Tileable noise, mean 0 sd 1, with power between lo and hi cycles per tile, amplitude ~ f^-slope.
    aniso=(ax,ay) stretches it: a big ax makes streaks along x."""
    r = Rng(seed); w = np.fft.rfft2(r.standard_normal((n, n), dtype=np.float32))
    fy = np.fft.fftfreq(n) * n; fx = np.arange(n // 2 + 1)
    ax, ay = aniso or (1, 1); f = np.hypot(fy[:, None] * ay, fx[None, :] * ax)
    g = np.where(f > 0, np.maximum(f, 1e-6) ** -slope, 0) * (1 / (1 + (lo / np.maximum(f, 1e-6)) ** 8)) * (1 / (1 + (f / hi) ** 8))
    o = np.fft.irfft2(w * g, s=(n, n)).astype(np.float32); o -= o.mean(); return o / (o.std() + 1e-9)

def blur(a, s):
    n = a.shape[0]; f = np.fft.fftfreq(n); fx = np.arange(n // 2 + 1) / n
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * np.pi ** 2 * s * s * (f[:, None] ** 2 + fx[None, :] ** 2)), s=a.shape).astype(np.float32)

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * (t[..., None] if np.ndim(a) > np.ndim(t) or np.ndim(b) > np.ndim(t) else t)
def warp(a, dx, dy):  # wrap-around bilinear lookup at pixel offsets
    n = a.shape[0]; y, x = np.mgrid[0:n, 0:n].astype(np.float32); x = (x + dx) % n; y = (y + dy) % n
    i = np.floor(x).astype(int) % n; j = np.floor(y).astype(int) % n; u = x - np.floor(x); v = y - np.floor(y); i1 = (i + 1) % n; j1 = (j + 1) % n
    if a.ndim == 3: u = u[..., None]; v = v[..., None]
    return (a[j, i] * (1 - u) + a[j, i1] * u) * (1 - v) + (a[j1, i] * (1 - u) + a[j1, i1] * u) * v

def stamp(n, count, seed, rmin, rmax, power=2.5):
    """Scattered stones/pits: returns (dome height 0..1, id 0..1), radii in pixels, power law small to large. Wraps."""
    r = Rng(seed); H = np.zeros((n, n), np.float32); I = np.zeros((n, n), np.float32)
    rad = np.sort(rmin * (1 - r.random(count) * (1 - (rmin / rmax) ** power)) ** (-1 / power))
    X, Y, V, A, E = r.random(count) * n, r.random(count) * n, r.random(count), r.random(count) * np.pi, .65 + .35 * r.random(count)
    for x, y, q, v, a, e in zip(X, Y, rad, V, A, E):
        k = int(q) + 2; gy, gx = np.mgrid[-k:k + 1, -k:k + 1]; x0, y0 = int(x), int(y); dx = gx + x0 - x; dy = gy + y0 - y
        c, s = np.cos(a), np.sin(a); d = 1 - ((dx * c + dy * s) ** 2 + ((-dx * s + dy * c) / e) ** 2) / (q * q)
        if d.max() <= 0: continue
        d = np.sqrt(np.maximum(d, 0)); jj = (gy + y0) % n; ii = (gx + x0) % n; h = H[jj, ii]; m = d > h; H[jj, ii] = np.where(m, d, h); I[jj, ii] = np.where(m, v, I[jj, ii])
    return H, I

def normal(h_mm, mm_per_px, k=1.0):  # OpenGL style (+Y up the picture)
    dx = (np.roll(h_mm, -1, 1) - np.roll(h_mm, 1, 1)) / (2 * mm_per_px) * k; dy = (np.roll(h_mm, -1, 0) - np.roll(h_mm, 1, 0)) / (2 * mm_per_px) * k
    N = np.stack([-dx, dy, np.ones_like(dx)], -1); return N / np.linalg.norm(N, axis=-1, keepdims=True)

def ao(h_mm, mm_per_px, scales=(2, 5, 12, 30), k=.55):
    o = np.ones_like(h_mm)
    for s in scales: o *= 1 - np.clip((blur(h_mm, s / mm_per_px) - h_mm) / s * k, 0, .6)
    return o

def lin(c): c = np.asarray(c, np.float32) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def save(p, a): Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(p)
