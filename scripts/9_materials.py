#!/usr/bin/env python3
# Bakes the 18 surface tiles of the walk mode (public/data/walk/mat) out of CC0 scans. Needs numpy, Pillow, curl and the Khronos `ktx` tool 4.4.
#   python3 -I scripts/9_materials.py [--scans DIR] [--work DIR] [--ktx DIR with bin and lib] [--only 0,3] [--part 0|1] [--no-encode | --encode-only]
# Scans are fetched from a CC0 mirror and checked against the hashes in scripts/materials/scans.json. --only bakes some layers again and keeps the rest.
import sys, os, time, argparse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'scripts', 'materials'))
import numpy as np
from tex import *
from neutral import *
from relay import relay
import pack as PK
P = argparse.ArgumentParser(); P.add_argument('--scans', default=os.path.join(ROOT, '.cache/materials/scans')); P.add_argument('--work', default=os.path.join(ROOT, '.cache/materials/work')); P.add_argument('--ktx', default=os.environ.get('KTX', '')); P.add_argument('--only', default=''); P.add_argument('--part', default=''); P.add_argument('--no-encode', action='store_true'); P.add_argument('--encode-only', action='store_true')
A = P.parse_args(); D, W = A.scans, A.work; os.makedirs(W, exist_ok=True); N = 1024

def bricks(**k):
    c, face, n2, ro, oc, cnt = relay(N, D, **k); print('  bricks used', cnt); return pack(c, face, n2, ro, oc)
def grains(name, wide, patch=.36, stain=.12, seed=1, sat=1., gain=1., lo=.05, hi=2., bad=None, spin=False, bump=1., tile=2., relief=1., rough=None, lean=0.):
    """A grainy surface. wide = metres one side of the scan really covers, patch = size of the sewn pieces (m), stain = stains wider than this (m) go out."""
    px = N / tile; s = square(scan(D, name)); s = size(s, int(round(wide * px))); s = flat(s, stain * px); s = level(s, lean * px) if lean else s; b = bad(s, px) if bad else None; q = quilt(s, N, patch * px, seed, b, spin) if wide < tile * .99 or bad else s
    return pack(tone(q, sat, gain, lo, hi), norm01(q[..., 7]), q[..., 3:5] * bump, q[..., 5] if rough is None else np.clip(rough[0] + (q[..., 5] - q[..., 5].mean()) * rough[1], .1, 1), 1 - (1 - q[..., 6]) * relief)
def cracks(s, px): d = s[..., :3].mean(-1); d = blur(d, .004 * px) / blur(d, .05 * px); return grow(d < .62, .012 * px)
def rust(s, px): return grow(s[..., 0] > s[..., 1] * .98, .02 * px)  # paint is green there, rust is not; the shader sets its own
LAYER = {
    0: lambda: bricks(name='factory_brick', courses=16, joint=10, depth=5.),
    1: lambda: bricks(name='brick_wall_10', courses=23, joint=9.5, depth=4., seed=9, gain=.62, even=.35),
    2: lambda: bricks(name='red_brick', courses=20, joint=8.5, depth=2.6, seed=17, jit=.35, relief=1.2, inset=.05, sat=.35),
    3: lambda: grains('concrete_floor', .9, sat=.5, gain=.85, lo=.66, seed=31),
    7: lambda: grains('brushed_concrete_03', .68, patch=.3, stain=.05, sat=.4, gain=.8, tile=1.524, seed=71),
    8: lambda: grains('gravel_embedded_concrete', 1.05, patch=.3, sat=.8, tile=1.524, seed=81),
    4: lambda: grains('beige_wall_001', 1.5, patch=.4, sat=.3, seed=41),
    5: lambda: grains('Granite002A', .38, patch=.14, stain=.03, sat=1., seed=51, spin=True, bump=.4, rough=(.75, .3)),
    6: lambda: grains('granular_concrete', .95, patch=.3, sat=.6, seed=61),
    10: lambda: grains('asphalt_floor', 1.05, patch=.3, sat=.6, gain=.8, seed=101),
    11: lambda: grains('clean_asphalt', .8, patch=.3, sat=.3, gain=1.3, seed=111),
    12: lambda: grains('gravel_floor', 2., stain=.2, sat=.7, gain=.85),
    13: lambda: grains('green_metal_rust', 1., tile=1., patch=.3, stain=.04, sat=0., gain=.8, lo=.6, hi=1.3, seed=131, bad=rust, rough=(.7, .8)),
    14: lambda: grains('oak_veneer_01', 1., tile=1., stain=.3, sat=.5, gain=.75, rough=(.6, .25)),
    15: lambda: grains('japanese_sycamore', 1., tile=1., stain=.35, sat=1., lean=.05),
    16: lambda: grains('bark_brown_02', 1., tile=1., stain=.035, sat=.35),
    17: lambda: grains('sparse_grass', 1.5, patch=.4, stain=.25, sat=.8, seed=171),
    9: lambda: grains('asphalt_02', 1.5, patch=.3, sat=.4, seed=91, bad=cracks),
}
if __name__ == '__main__':
    PK.fetch(D, A.ktx); want = [int(x) for x in A.only.split(',') if x] or [i for i in LAYER if not A.part or i in PK.PARTS[int(A.part)]]
    for i in [] if A.encode_only else want: t = time.time(); a, n = LAYER[i](); PK.keep(W, i, a, n); print('layer', i, f'{time.time() - t:.1f} s', flush=True)
    if not A.no_encode:
        for p in (0, 1):
            if (not A.part or int(A.part) == p) and any(i in PK.PARTS[p] for i in want): PK.encode(W, p, A.ktx, os.path.join(ROOT, 'public/data/walk/mat'))
