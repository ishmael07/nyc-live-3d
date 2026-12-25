# Carved stone, terracotta and cast iron as height fields: shapes are drawn, puffed up from their edges and turned into slopes, height and shade.
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
TAU = 2 * np.pi

class Slab:
    """w x h metres, px pixels across in the end; worked out twice as fine. x to the right, y up, z out, metres."""
    def __init__(s, w, h, px, ss=2, z=0.0):
        s.w, s.h, s.ss = w, h, ss; s.W = int(round(px * ss)); s.H = int(round(px * h / w * ss)); s.k = s.W / w; s.z = np.full((s.H, s.W), z, np.float32)
        s.y, s.x = np.meshgrid(h - (np.arange(s.H) + .5) / s.k, (np.arange(s.W) + .5) / s.k, indexing='ij'); s.x = s.x.astype(np.float32); s.y = s.y.astype(np.float32)
    # ---- shapes
    def poly(s, *rings, wrap=False):
        im = Image.new('L', (s.W, s.H)); d = ImageDraw.Draw(im)
        for r in rings:
            for o in ((-s.w, 0, s.w) if wrap else (0,)): d.polygon([((x + o) * s.k, (s.h - y) * s.k) for x, y in r], fill=255)
        return np.asarray(im) > 127
    def disc(s, cx, cy, r, ry=None, wrap=False):
        dx = s.x - cx
        if wrap: dx = (dx + s.w / 2) % s.w - s.w / 2
        return (dx / r) ** 2 + ((s.y - cy) / (ry or r)) ** 2 < 1
    def rect(s, x0, y0, x1, y1): return (s.x > x0) & (s.x < x1) & (s.y > y0) & (s.y < y1)
    # ---- forms
    def puff(s, m, r, kind='round', wrap=False):
        """0 at the edge of a mask, 1 from r metres inside."""
        J, I = np.where(m.any(1))[0], np.where(m.any(0))[0]
        if not len(J): return np.zeros(m.shape, np.float32)
        if wrap and (m[:, 0].any() or m[:, -1].any()): q = np.concatenate([m, m, m], 1); d = nd.distance_transform_edt(q)[:, s.W:2 * s.W]
        else: a, b, c, e = J[0], J[-1] + 1, I[0], I[-1] + 1; d = np.zeros(m.shape, np.float32); d[a:b, c:e] = nd.distance_transform_edt(np.pad(m[a:b, c:e], 1))[1:-1, 1:-1]
        t = np.clip(d / s.k / r, 0, 1); return np.where(m, np.sqrt(1 - (1 - t) ** 2) if kind == 'round' else 1 - np.sqrt(np.maximum(0, 1 - t ** 2)) if kind == 'cove' else t * t * (3 - 2 * t) if kind == 'soft' else t, 0).astype(np.float32)
    def lift(s, m, h, r=.02, kind='round', wrap=False, base=0.0): p = s.puff(m, r, kind, wrap); s.z = np.where(m, np.maximum(s.z, base + h * p), s.z); return s
    def add(s, m, h, r=.02, kind='round', wrap=False): s.z = s.z + h * s.puff(m, r, kind, wrap); return s
    def dist(s, pts, wrap=False):
        """Distance to a line of points, and how far along it (0..1)."""
        P = np.asarray(pts, np.float32); L = np.hypot(*(P[1:] - P[:-1]).T); at = np.concatenate([[0], np.cumsum(L)]); at /= at[-1] or 1; best = np.full(s.z.shape, 1e9, np.float32); u = np.zeros(s.z.shape, np.float32)
        for i in range(len(P) - 1):
            for o in ((-s.w, 0, s.w) if wrap else (0,)):
                a, b = P[i] + [o, 0], P[i + 1] + [o, 0]; g = .10; x0, x1 = min(a[0], b[0]) - g, max(a[0], b[0]) + g; y0, y1 = min(a[1], b[1]) - g, max(a[1], b[1]) + g
                i0, i1 = max(0, int(x0 * s.k)), min(s.W, int(x1 * s.k) + 1); j0, j1 = max(0, int((s.h - y1) * s.k)), min(s.H, int((s.h - y0) * s.k) + 1)
                if i0 >= i1 or j0 >= j1: continue
                X, Y = s.x[j0:j1, i0:i1] - a[0], s.y[j0:j1, i0:i1] - a[1]; d = b - a; q = np.clip((X * d[0] + Y * d[1]) / max(1e-9, d @ d), 0, 1); e = np.hypot(X - q * d[0], Y - q * d[1]); w = e < best[j0:j1, i0:i1]
                best[j0:j1, i0:i1][w] = e[w]; u[j0:j1, i0:i1][w] = (at[i] + q * (at[i + 1] - at[i]))[w]
        return best, u
    def tube(s, pts, r0, r1=None, h=1.0, wrap=False, base=0.0):
        """A round rod along points, r0 thick at its start and r1 at its end."""
        d, u = s.dist(pts, wrap); r = r0 + ((r0 if r1 is None else r1) - r0) * u; z = np.sqrt(np.maximum(0, r * r - d * d)) * h; s.z = np.where(d < r, np.maximum(s.z, base + z), s.z); return s
    def groove(s, pts, r, depth, wrap=False): d, _ = s.dist(pts, wrap); s.z = s.z - depth * np.clip(1 - d / r, 0, 1) ** .7; return s
    def leaf(s, x, y, a, L, W, h, lobes=0, curl=0.0, base=0.0, wrap=False):
        """A leaf from its stalk at (x, y) towards a, with a rib down its middle."""
        t = np.linspace(0, 1, 40); w = W / 2 * np.sin(np.pi * t ** .8) ** .75 * (1 + (.22 * np.abs(np.sin(lobes * np.pi * t)) - .16 if lobes else 0)); b = a + curl * t; cx = x + np.concatenate([[0], np.cumsum(np.cos(b[1:]) * L / 39)]); cy = y + np.concatenate([[0], np.cumsum(np.sin(b[1:]) * L / 39)]); nx, ny = -np.sin(b), np.cos(b)
        m = s.poly(list(zip(cx + nx * w, cy + ny * w)) + list(zip(cx - nx * w, cy - ny * w))[::-1], wrap=wrap); p = s.puff(m, W * .42, 'round', wrap); d, u = s.dist(list(zip(cx, cy)), wrap); z = h * p * (.55 + .45 * np.sin(np.pi * np.clip(u, 0, 1) ** .7)) - h * .38 * np.clip(1 - d / (W * .10), 0, 1) * p
        if lobes: z = z - h * .16 * p * (.5 + .5 * np.cos(u * lobes * TAU - d / W * 9))
        s.z = np.where(m, np.maximum(s.z, base + z), s.z); return s
    def flower(s, x, y, R, n, h, eye=.28, turn=0.0, base=0.0, wrap=False, two=False):
        for k in range(2 if two else 1):
            for i in range(n): s.leaf(x, y, turn + (i + k * .5) / n * TAU, R * (1 if not k else .74), R * 1.75 * np.pi / n * .62, h * (.72 if not k else 1), base=base + (0 if not k else h * .18), wrap=wrap)
        s.lift(s.disc(x, y, R * eye, wrap=wrap), h * 1.25, R * eye, wrap=wrap, base=base); return s
    def spiral(s, x, y, R, turns, r, a0=0.0, way=1, h=1.0, base=0.0, wrap=False, inner=.12):
        t = np.linspace(0, 1, 90); q = R * (1 - (1 - inner) * t ** .85); a = a0 + way * turns * TAU * t; s.tube(list(zip(x + np.cos(a) * q, y + np.sin(a) * q)), r, r * .55, h, wrap, base); s.lift(s.disc(x, y, R * inner * 1.7, wrap=wrap), r * h * 1.15, R * inner * 1.7, wrap=wrap, base=base); return s
    def frame(s, e, w, h, inset=0.0):
        """A moulding all round, e from the edge; the field inside lies `inset` deeper."""
        d = np.minimum(np.minimum(s.x, s.w - s.x), np.minimum(s.y, s.h - s.y)) - e; t = d / w; s.z = s.z + h * np.where((t > 0) & (t < 1), np.maximum(0, np.sin(np.pi * np.clip(t, 0, 1))) ** .8, 0) - inset * np.clip(t - .5, 0, 1); return s
    def swag(s, x0, x1, y, drop, r, h=1.0, base=0.0, beads=9, wrap=False):
        t = np.linspace(0, 1, 40); c = [(x0 + (x1 - x0) * q, y - drop * (1 - (2 * q - 1) ** 2)) for q in t]; s.tube(c, r * .5, r * .5, h, wrap, base)
        for i in range(beads):
            q = (i + .5) / beads; g = np.sin(np.pi * q) ** .6; X, Y = x0 + (x1 - x0) * q, y - drop * (1 - (2 * q - 1) ** 2); a = np.arctan2(-drop * 4 * (1 - 2 * q), x1 - x0); s.lift(s.disc(X, Y, r * (.75 + .5 * g), r * (.8 + .7 * g), wrap), r * h * (1 + .5 * g), r * 1.1, wrap=wrap, base=base)
            for k in (-1, 1): s.leaf(X, Y, a + k * 1.25, r * 1.9 * g + r * .6, r * 1.1, r * .7 * h, base=base, wrap=wrap)
        return s
    # ---- result
    def bake(s, wrap=False, soft=.0012):
        """Slopes, height and shade as four numbers 0..1 at the wanted size."""
        z = nd.gaussian_filter(s.z, soft * s.k, mode=('nearest', 'wrap' if wrap else 'nearest')); q = np.concatenate([z[:, -2:], z, z[:, :2]], 1) if wrap else np.pad(z, ((0, 0), (2, 2)), 'edge'); gx = (q[:, 3:-1] - q[:, 1:-3]) * s.k / 2; gy = -np.gradient(z, axis=0) * s.k
        ao = np.ones_like(z)
        for sd, g in ((.004, .5), (.012, .9), (.035, 1.1)): b = nd.gaussian_filter(z, sd * s.k, mode=('nearest', 'wrap' if wrap else 'nearest')); ao -= np.clip((b - z) / sd * g, 0, .5) * .62
        l = np.sqrt(1 + gx * gx + gy * gy); o = np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, np.clip(.5 + z / .16, 0, 1), np.clip(ao, .12, 1)], -1); f = s.ss; return o.reshape(s.H // f, f, s.W // f, f, 4).mean((1, 3)).astype(np.float32)
