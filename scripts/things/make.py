"""All street things into public/data/walk/things: two pictures (high and half size), a small repeating one, two model files.
    THINGS=work KTX=folder-of-ktx FONTS=... OVERPASS=... python make.py [out folder] [--only a b c] [--force a b] [--report]"""
import argparse, os, subprocess, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'))
import bake, look, ray, street, kerb, stand, wheels, works, trade  # noqa: E402,F401
from model import lod, write  # noqa: E402
KTX = os.environ.get('KTX', '')
ETC = ['--encode', 'basis-lz', '--clevel', '2']; COLOR = ['--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb']; DATA = ['--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear']
def encode(a, f, args):
    exe, env = (os.path.join(KTX, 'bin/ktx'), dict(os.environ, LD_LIBRARY_PATH=os.path.join(KTX, 'lib'))) if KTX else ('ktx', None); p = os.path.join(ray.WORK, os.path.basename(f) + '.png'); Image.fromarray(a).save(p, compress_level=1); subprocess.run([exe, 'create', *args[:4], '--generate-mipmap', '--threads', '2', *args[4:], p, f], check=True, env=env); os.remove(p); return os.path.getsize(f)
def half(a, normal=False):
    b = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, 4).astype(np.float32).mean((1, 3)); return np.clip(np.rint(b), 0, 255).astype(np.uint8)
def facing(P, N, T):
    """Every face wound so that it looks the way its normals do: the game does not draw a face from behind."""
    w = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); b = (w * N[T].sum(1)).sum(1) < 0; T = T.copy(); T[b] = T[b][:, ::-1]; return T
def model(full, f, levels):
    """Three lots of triangles (solid, cut out, clear); in each the pieces `thing.level`."""
    lods = []
    for y in range(3):
        P, N, U, X, F, parts, n, m = [], [], [], [], [], [], 0, 0
        for name, L in full.items():
            for l in levels:
                g = L.get(l)
                if g is None: continue
                T = g['F'][g['layer'] == y]
                if not len(T): continue
                T = facing(g['P'], g['N'], T)
                u, i = np.unique(T, return_inverse=True); P.append(g['P'][u]); N.append(g['N'][u]); U.append(g['uv'][u]); X.append(g['X'][u]); F.append(i.reshape(-1, 3) + n); parts.append((f'{name}.{l}', m, len(T))); n += len(u); m += len(T)
        if not P: P, N, U, X, F, parts = [np.zeros((3, 3))], [np.tile([0., 0, 1], (3, 1))], [np.zeros((3, 2))], [np.zeros((3, 4))], [np.array([[0, 1, 2]])], [('none.9', 0, 1)]
        lods.append(lod(np.concatenate(P), np.concatenate(F), np.concatenate(N), np.concatenate(U), parts, mixA=(np.concatenate(X), 'u8n')))
    info = {}
    for name, L in full.items():
        g = next(v for v in L.values() if v is not None); lo, hi = g['P'][:, 2].min(), g['P'][:, 2].max(); mid = (lo + hi) / 2; r = np.linalg.norm(g['P'] - [0, 0, mid], axis=1).max(); i = bake.THINGS[name].info; info[name] = {'r': round(float(r), 3), 'mid': round(float(mid), 3), 'far': list(i.get('far', (8, 32, 130))), 'cast': i.get('cast', 3)}
    return write(f, lods, {'things': info})
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('out', nargs='?', default='public/data/walk/things'); a.add_argument('--only', nargs='*'); a.add_argument('--force', nargs='*', default=()); a.add_argument('--report', action='store_true'); a.add_argument('--no-pictures', action='store_true'); a.add_argument('--raw', help='also write the two pictures as plain bytes into this folder'); a = a.parse_args(); os.makedirs(a.out, exist_ok=True); names = a.only or list(bake.THINGS)
    A, C, full = bake.atlas(names, force=a.force); o = lambda n: os.path.join(a.out, n); size = {}
    if a.report:
        for n, L in full.items(): print(f'{n:12s}', *(f"{len(g['F']) if g else 0:6d}" for g in (L.get(l) for l in (0, 1, 2))), f"{bake.bake(n)['px'] / 1e3:7.0f} k texels")
    for q, lv in (('high', (0, 1, 2)), ('low', (1, 2))): size[f'things.{q}.mdl'] = model(full, o(f'things.{q}.mdl'), lv)
    if a.raw: [v.tofile(os.path.join(a.raw, f'{n}.bin')) for n, v in (('a', A), ('n', C), ('g', look.grunge()))]
    if not a.no_pictures:
        size['a.high'] = encode(A, o('a.high.ktx2'), COLOR + ETC + ['--qlevel', '190']); size['n.high'] = encode(C, o('n.high.ktx2'), DATA + ETC + ['--qlevel', '255', '--max-endpoints', '16128', '--max-selectors', '16128'])
        A, C = half(A), half(C); size['a.low'] = encode(A, o('a.low.ktx2'), COLOR + ETC + ['--qlevel', '160']); size['n.low'] = encode(C, o('n.low.ktx2'), DATA + ETC + ['--qlevel', '200']); size['g'] = encode(look.grunge(), o('g.ktx2'), DATA + ETC + ['--qlevel', '200'])
    print({k: f'{v / 1e3:.0f} kB' for k, v in size.items()}, 'high', round(sum(os.path.getsize(o(n)) for n in ('a.high.ktx2', 'n.high.ktx2', 'g.ktx2', 'things.high.mdl') if os.path.exists(o(n))) / 1e6, 2), 'MB, low', round(sum(os.path.getsize(o(n)) for n in ('a.low.ktx2', 'n.low.ktx2', 'g.ktx2', 'things.low.mdl') if os.path.exists(o(n))) / 1e6, 2), 'MB')
