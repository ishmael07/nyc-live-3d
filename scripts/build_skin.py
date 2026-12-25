#!/usr/bin/env python3
"""The skin of the houses: what the weather, masons, iron founders and tenants add to a plain wall, as one array of pictures for the walk mode.
build_skin.py [--ktx folder with bin/ktx and lib] [--work folder] [--only names] [--out public/data/walk]
Everything is drawn by scripts/skin/*.py, there are no outside pictures in it. Each layer holds four numbers a pixel (not colours), 1024 px for high quality, 512 px for low:
0 runs    8.128 x 16.256 m: dark threads of water, washed ones, rust, upright grain
1 curtain 8.128 m along a ledge, 8.128 m down from it: dark, washed, rust, how far down the wall gets wet
2 ends    8 x 4 cells of 1 x 2 m: below the end of a sill, an air conditioner, a rusting bolt, a wet joint
3 patches 13.0048 m = 64 bricks x 192 courses: which repair a brick belongs to, soot, washed parts, new joints
4 flakes  4.064 m: how soon paint or stone skin comes off, cracks, chips, specks
5 tags    4 x 8 names and 4 x 4 fat ones as distances from their edge, pigeons, torn bills
6 panels  4 x 4 carved panels: slope x, slope y, height (16 cm from 0 to 1), shade. 7 bands, 8 pieces: the same for running bands, lintels, friezes, keystones, capitals
9 cards   8 x 4 things in windows, colours as square roots, with alpha. 10 ivy 2.032 m: slopes, tone, which leaves stay where it thins out"""
import os, sys, subprocess, argparse, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'skin'))
import marks, ornament, grow
ORDER = ['runs', 'curtain', 'ends', 'patches', 'flakes', 'tags', 'panels', 'bands', 'pieces', 'cards', 'ivy']
def make(name, work):
    f = f'{work}/{name}.npy'
    if name in ('panels', 'bands', 'pieces'):
        for n, a in zip(('panels', 'bands', 'pieces'), ornament.bake()): np.save(f'{work}/{n}.npy', (a * 255 + .5).astype(np.uint8))
    else: np.save(f, (np.clip(getattr(marks if hasattr(marks, name) else grow, name)(), 0, 1) * 255 + .5).astype(np.uint8))
def half(name, a):
    a = a.astype(np.float32) / 255
    if name == 'cards': c = a[..., :3] ** 2 * (a[..., 3:] + .004); w = (a[..., 3:] + .004).reshape(512, 2, 512, 2, 1).sum((1, 3)); return np.concatenate([np.sqrt(c.reshape(512, 2, 512, 2, 3).sum((1, 3)) / w), a[..., 3:].reshape(512, 2, 512, 2, 1).mean((1, 3))], -1)
    if name == 'patches': b = a.reshape(512, 2, 512, 2, 4).mean((1, 3)); b[..., 0] = a[::2, ::2, 0]; return b  # numbers of repairs must not be mixed
    return a.reshape(512, 2, 512, 2, 4).mean((1, 3))
def main():
    q = argparse.ArgumentParser(); q.add_argument('--ktx', default=''); q.add_argument('--work', default='/tmp/skin'); q.add_argument('--only', default=''); q.add_argument('--out', default=os.path.join(HERE, '../public/data/walk')); o = q.parse_args(); os.makedirs(o.work, exist_ok=True); done = set()
    for n in ORDER:
        if (o.only and n in o.only.split(',')) or not os.path.exists(f'{o.work}/{n}.npy'): make(n, o.work)
        a = np.load(f'{o.work}/{n}.npy'); Image.fromarray(a).save(f'{o.work}/high_{n}.png', compress_level=1); Image.fromarray((half(n, a) * 255 + .5).astype(np.uint8)).save(f'{o.work}/low_{n}.png', compress_level=1); print(n, [round(float(v), 3) for v in a.reshape(-1, 4).mean(0) / 255], flush=True)
    exe, env = (os.path.join(o.ktx, 'bin/ktx'), dict(os.environ, LD_LIBRARY_PATH=os.path.join(o.ktx, 'lib'))) if o.ktx else ('ktx', None)
    for lv, lam in (('high', '3'), ('low', '2')):
        f = f'{o.out}/skin.{lv}.ktx2'; subprocess.run([exe, 'create', '--format', 'R8G8B8A8_UNORM', '--assign-tf', 'linear', '--generate-mipmap', '--threads', '2', '--layers', str(len(ORDER)), '--encode', 'uastc', '--uastc-quality', '1', '--uastc-rdo', '--uastc-rdo-l', lam, '--zstd', '19', *[f'{o.work}/{lv}_{n}.png' for n in ORDER], f], check=True, env=env); print(f, os.path.getsize(f), 'bytes', flush=True)
if __name__ == '__main__': main()
