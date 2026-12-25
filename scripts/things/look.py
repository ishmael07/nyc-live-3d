"""Pictures of the things as the page shows them (tint, chips and dust of each copy included), without a page.
    python look.py out.png "basket 0 0 0" "hydrant 1.2 .3 40" --eye 3 -1 1.6 --at 0 0 .5 [--w 900 --h 600 --spp 16 --level 1 --night]
A thing: name x y heading [size, tint #rrggbb, seed, wear 0..1, dust 0..1, z]."""
import argparse, math, os, sys
import numpy as np
from PIL import Image
import ray, bake, paint, street, kerb, stand, wheels, works, trade  # noqa: F401 (the last ones fill the list of things)
from shape import move
def grunge(n=512, seed=3):
    """The small picture that repeats over everything and makes copies differ: blotches, specks, fine grain, streaks; each spread evenly over 0..1."""
    r = np.random.default_rng(seed); fx, fy = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n); f = np.hypot(fx, fy) + 1e-6
    def band(lo, hi, p, sx=1, sy=1): g = np.hypot(fx * sx, fy * sy) + 1e-6; w = g ** -p * (1 / (1 + (lo / f) ** 6)) / (1 + (g / hi) ** 6); return np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * w).real
    even = lambda a: (np.argsort(np.argsort(a.ravel())) / (n * n - 1)).reshape(n, n); a = band(2, 60, 1.35); b = band(10, 200, .9); c = band(30, 250, .3); s = band(3, 200, 1.0, 3.5, .18); return np.clip(np.rint(np.stack([even(a), even(b), even(c), even(s)], -1) * 255), 0, 255).astype(np.uint8)
def scene(full, copies):
    """copies: dicts with name, x, y, h, and what the page may set."""
    P, N, U, X, K, I, T = [], [], [], [], [], [], []
    for i, c in enumerate(copies):
        L = full[c['name']][c.get('level', 0)]; k = c.get('size', 1); M = move(c['x'], c['y'], c.get('z', 0), c.get('h', 0), c.get('lean', 0), 0, k); P.append((L['P'] @ M[:3, :3].T + M[:3, 3])[L['F']].reshape(-1, 3)); N.append((L['N'] @ (M[:3, :3] / k).T)[L['F']].reshape(-1, 3)); U.append(L['uv'][L['F']].reshape(-1, 2)); X.append(L['X'][L['F']].reshape(-1, 4)); K.append(L['layer']); I.append(np.full(len(L['F']), i)); T.append([*(paint.C(c['tint']) if c.get('tint') else (1, 1, 1)), c.get('seed', (i * .618) % 1), c.get('z', 0), c.get('wear', .5), c.get('dust', 1), 0])
    P = np.concatenate(P); return ray.Tree(P, np.arange(len(P)).reshape(-1, 3)), np.concatenate(N), np.concatenate(U), np.concatenate(X), np.concatenate(K), np.concatenate(I), np.array(T)
DAY = [5.2, 4.75, 4.1, .30, .47, .86, .82, .92, 1.02, .16, .155, .15]; SHADE = [.0, .0, .0, .62, .74, 1.0, .95, 1.0, 1.05, .2, .2, .2]; NIGHT = [.9, .72, .45, .004, .005, .010, .03, .024, .018, .01, .009, .008]
def shoot(sc, A, C, G, eye, at, fov=45, W=900, H=600, spp=16, sun=(52, 38), light=DAY, glow=0, expo=1, road=.45, bounce=2):
    az, el = (math.radians(v) for v in sun); d = [math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)]; e = np.array(eye, float); f = np.array(at, float) - e
    o = ray.picture(sc[0], sc[1], sc[2], sc[3], sc[4], sc[5], sc[6], A, C, G, [*e, *f, math.radians(fov)], [*d, *light, glow, road], W, H, spp, bounce); o = o * expo * .62; o = (o * (2.51 * o + .03)) / (o * (2.43 * o + .59) + .14); return Image.fromarray(np.clip(np.rint(paint.srgb(np.clip(o, 0, 1)) * 255), 0, 255).astype(np.uint8))
def parse(s): q = s.split(); c = {'name': q[0], 'x': float(q[1]), 'y': float(q[2]), 'h': float(q[3])}; [c.__setitem__(k, v if k == 'tint' else float(v)) for k, v in zip(('size', 'tint', 'seed', 'wear', 'dust', 'z'), q[4:]) if v != '-']; return c
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('things', nargs='+'); a.add_argument('--eye', nargs=3, type=float, default=(3, -1, 1.6)); a.add_argument('--at', nargs=3, type=float, default=(0, 0, .5)); a.add_argument('--fov', type=float, default=45); a.add_argument('--w', type=int, default=720); a.add_argument('--h', type=int, default=480); a.add_argument('--spp', type=int, default=16); a.add_argument('--level', type=int, default=0); a.add_argument('--sun', nargs=2, type=float, default=(-35, 38)); a.add_argument('--shade', action='store_true'); a.add_argument('--night', action='store_true'); a.add_argument('--expo', type=float, default=1); a.add_argument('--road', type=float, default=.45); a.add_argument('--force', nargs='*', default=()); a.add_argument('--atlas'); a = a.parse_args(); L = [parse(s) for s in a.things]
    for c in L: c.setdefault('level', a.level)
    A, C, full = bake.atlas(sorted({c['name'] for c in L}), force=a.force); G = grunge()
    if a.atlas: Image.fromarray(A[..., :3]).save(a.atlas + '.a.png'); Image.fromarray(A[..., 3]).save(a.atlas + '.w.png'); Image.fromarray(C[..., :3]).save(a.atlas + '.n.png')
    shoot(scene(full, L), A, C, G, a.eye, a.at, a.fov, a.w, a.h, a.spp, a.sun, SHADE if a.shade else NIGHT if a.night else DAY, 6 if a.night else 0, a.expo * (6 if a.night else 1.0), a.road).save(a.out)
