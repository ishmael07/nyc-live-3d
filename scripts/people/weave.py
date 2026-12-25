"""The fine structure of skin and cloth that no picture of a whole person can hold: one small tile each, all in one array texture.

    python weave.py <out.ktx2>          (KTX = path of the program ktx)

Every tile repeats without a seam. Red and green: tilt of the surface to the right and upwards, blue: lighter or darker (.5 = as it is), alpha: how high (gaps between threads and pores are deep and dull).
LAYERS says what lies where and how many millimetres one tile is wide; src/walk/people/skin.js uses the same order."""
import os, subprocess, sys, tempfile, numpy as np
from PIL import Image
from scipy import ndimage as ndi

N = 256; LAYERS = [('skin', 26), ('cotton', 16), ('denim', 28), ('wool', 56), ('knit', 44), ('nylon', 150), ('leather', 42), ('fleece', 60), ('hair', 64)]; rng = np.random.default_rng(7); Y, X = np.mgrid[0:N, 0:N] / N
blur = lambda a, s: ndi.gaussian_filter(a, s, mode='wrap'); norm = lambda a: (a - a.mean()) / (a.std() + 1e-9)
def noise(a, b=None, s=1.6):
    """Cloudy noise with features between N / b and N / a pixels, more of the coarse ones the larger s is"""
    f = np.hypot(np.fft.fftfreq(N) * N, (np.fft.fftfreq(N) * N)[:, None]); w = np.where((f >= a) & (f <= (b or N / 2)), np.maximum(f, 1) ** -s, 0); return norm(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * w).real)
def cells(n):
    """Distance to the nearest and second nearest of n random points, and which one it is"""
    p = rng.random((n, 2)); d = np.full((N, N, 2), 9.0); who = np.zeros((N, N), int)
    for i, (px, py) in enumerate(p): dx, dy = (X - px + 0.5) % 1 - 0.5, (Y - py + 0.5) % 1 - 0.5; r = np.hypot(dx, dy); near = r < d[..., 0]; d[..., 1] = np.where(near, d[..., 0], np.minimum(d[..., 1], r)); who[near] = i; d[..., 0] = np.minimum(d[..., 0], r)
    return d[..., 0], d[..., 1], who
def fibres(n, length, bend, width, lean=None, spreadA=np.pi):
    """n hairs drawn one over the other: height of the topmost and its shade"""
    H, C = np.zeros((N, N)), np.zeros((N, N)); a = (rng.random(n) - 0.5) * 2 * spreadA + (0 if lean is None else lean); x, y = rng.random((2, n)) * N; k = (rng.random(n) - 0.5) * bend; tone = rng.standard_normal(n); top = rng.random(n); steps = int(length)
    for s in range(steps):
        x, y, a = x + np.cos(a), y + np.sin(a), a + k; h = top * np.sin(np.pi * (s + 0.5) / steps) ** 0.5; i, j = np.floor(x).astype(int) % N, np.floor(y).astype(int) % N; o = np.argsort(h); i, j, hh, t = i[o], j[o], h[o], tone[o]; m = hh > H[j, i]; H[j[m], i[m]] = hh[m]; C[j[m], i[m]] = t[m]
    return blur(H, width), blur(C, width)
def tile(height, shade, deep, mm):
    """height in millimetres of the real thing"""
    k = N / mm; gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2 * k; gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2 * k; n = np.stack([-gx, gy, np.ones_like(gx)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True); return np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip(0.5 + 0.5 * shade, 0, 1), np.clip(deep, 0, 1)], 2)

def skin(mm):
    a, b, _ = cells(620); lines = np.clip((b - a) * N / 5.0, 0, 1); c, _, w = cells(230); size = (0.6 + 0.8 * rng.random(230))[w]; pore = np.exp(-(c * N / (1.9 * size)) ** 2); h = 0.018 * lines - 0.045 * pore + 0.006 * noise(20, 90, 0.6); return tile(h, -0.35 * pore + 0.05 * noise(3, 40), 1 - 0.55 * pore - 0.15 * (1 - lines), mm)
def cotton(mm):
    n = 40; u, v = X * n, Y * n; warp = np.abs(np.sin(np.pi * u)) ** 0.6; weft = np.abs(np.sin(np.pi * v)) ** 0.6; over = (np.floor(u) + np.floor(v)) % 2; j = 1 + 0.16 * noise(2, 30, 1.0); h = np.where(over > 0.5, warp * (0.55 + 0.45 * np.sin(np.pi * (v % 1))), weft * (0.55 + 0.45 * np.sin(np.pi * (u % 1)))) * j; h = blur(h, 0.7); return tile(h * 0.09, 0.30 * (h - h.mean()) + 0.06 * noise(2, 20), h / h.max(), mm)
def denim(mm):
    n = 32; slub = 0.12 * noise(1, 12, 1.2); u, v = X * n + slub, Y * n * 1.0; t = (u - v) % 1; rib = np.sin(np.pi * t) ** 0.8; step = 0.5 + 0.5 * np.cos(2 * np.pi * (u + v) * 0.5 + rng.random() * 6); h = blur(rib * (0.75 + 0.25 * step) * (1 + 0.15 * noise(4, 60, 0.8)), 0.8); white = np.clip((0.35 - t) * 5, 0, 1) * step; return tile(h * 0.16, 0.55 * white - 0.22 * (1 - rib) + 0.12 * noise(2, 30, 1.0), h / h.max(), mm)
def wool(mm):
    h, c = fibres(15000, 26, 0.16, 0.75); clump = noise(4, 26, 1.0); return tile(0.30 * h + 0.10 * clump, 0.30 * norm(c) * 0.5 + 0.10 * clump + 0.15 * norm(h) * 0.5, 0.45 + 0.55 * h / h.max(), mm)
def knit(mm):
    n, m = 8, 12; u, v = X * n, Y * m; s = (u % 1) - 0.5; lean = np.abs(s) * 1.15; row = (v + lean) % 1; loop = np.sqrt(np.clip(1 - ((np.abs(s) - 0.25) / 0.25) ** 2, 0, 1)); bulge = np.sin(np.pi * row) ** 0.55; f, c = fibres(9000, 14, 0.12, 0.7, np.pi / 2, 0.7); h = blur(loop * (0.35 + 0.65 * bulge), 1.2); return tile(1.05 * h + 0.10 * f, 0.55 * (h - h.mean()) + 0.10 * norm(c), h / h.max(), mm)
def nylon(mm):
    c = -np.abs(noise(2, 14, 1.6)) - 0.5 * np.abs(noise(5, 40, 1.5)); grid = np.maximum(np.abs(np.sin(np.pi * X * 30)) ** 24, np.abs(np.sin(np.pi * Y * 30)) ** 24); h = blur(c, 1.0); return tile(h * 0.55 + 0.02 * grid, 0.05 * norm(h) + 0.05 * grid, 0.85 + 0.1 * norm(h), mm)
def leather(mm):
    a, b, w = cells(900); g = np.clip((b - a) * N / 5.5, 0, 1) ** 0.7; fold = np.abs(noise(2, 9, 1.4)); crease = np.exp(-(fold / 0.09) ** 2); h = blur(g, 0.8) * 0.13 - 0.16 * blur(crease, 1.0) + 0.02 * noise(20, 90, 0.6); return tile(h, 0.10 * norm(g) * 0.6 - 0.35 * crease + 0.08 * noise(2, 12), 0.35 + 0.65 * g * (1 - 0.6 * crease), mm)
def fleece(mm):
    a, b, w = cells(420); tuft = np.exp(-(a * N / 7.5) ** 2); f, c = fibres(12000, 18, 0.4, 0.8); h = blur(tuft, 1.2) * (0.7 + 0.5 * rng.random(420)[w]) + 0.35 * f; return tile(1.1 * h, 0.55 * (h - h.mean()) + 0.12 * norm(c), h / h.max(), mm)

def hair(mm):
    """Plain noise in three channels: the shader smears it along the strands"""
    u = lambda s: (lambda a: (np.argsort(np.argsort(a.ravel())) / a.size).reshape(N, N))(blur(rng.standard_normal((N, N)), s)); return np.stack([u(0.55), u(0.55), u(1.6), np.ones((N, N))], 2)

if __name__ == '__main__':
    out = sys.argv[1]; T = [globals()[n](mm) for n, mm in LAYERS]; exe = os.environ.get('KTX', 'ktx')
    if '--raw' in sys.argv: np.stack(T).__mul__(255).__add__(0.5).astype('u1').tofile(out + '.rgba')
    with tempfile.TemporaryDirectory() as d:
        for i, t in enumerate(T): Image.fromarray((t * 255 + 0.5).astype('u1'), 'RGBA').save(f'{d}/{i}.png')
        r = subprocess.run([exe, 'create', '--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear', '--layers', str(len(T)), '--generate-mipmap', '--mipmap-wrap', 'wrap', '--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '1.5', '--zstd', '18', '--threads', '2', *[f'{d}/{i}.png' for i in range(len(T))], out], capture_output=True, text=True); print(r.stderr[-600:], os.path.getsize(out) if r.returncode == 0 else 'failed')
        if '--show' in sys.argv: Image.fromarray((np.concatenate([np.concatenate([np.concatenate([t[..., :2], np.ones((N, N, 1))], 2), np.repeat(t[..., 2:3], 3, 2), np.repeat(t[..., 3:], 3, 2)], 0) for t in T], 1) * 255).astype('u1')).save(sys.argv[sys.argv.index('--show') + 1])
