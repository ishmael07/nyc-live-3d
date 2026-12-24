"""Measures the finished tiles. Do they wrap (step across the edge against the steps inside), and what did the compression cost (PSNR against the baked pictures)?
python3 -I scripts/materials/check.py --work FOLDER --ktx path/to/ktx [--q high|low]"""
import argparse, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
PARTS = [[0, 1, 2, 3, 7, 8, 9], [4, 5, 6, 10, 11, 12, 13, 14, 15, 16, 17]]
P = argparse.ArgumentParser(); P.add_argument('--work', required=True); P.add_argument('--ktx', required=True); P.add_argument('--q', default='high'); A = P.parse_args(); A.ktx = os.path.join(A.ktx, 'bin/ktx') if os.path.isdir(A.ktx) else A.ktx
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/data/walk/mat'); bad = 0
read = lambda f: np.asarray(Image.open(f).convert('RGBA'), float)
def wrap(a, wall):
    """Biggest of the two directions: mean step over the edge / mean step between the lines close to it. The edge of a brick tile lies in a joint, so there it is held against the steepest line of the next two courses."""
    r = []
    for x in (a, a.swapaxes(0, 1)): d = lambda i, j: np.abs(x[i] - x[j]).mean(); r.append(d(-1, 0) / max(.3, (np.max if wall else np.mean)([d(i, i + 1) for i in (*range(0, 48), *range(-50, -2))])))
    return max(r)
with tempfile.TemporaryDirectory() as T:
    for k, n in (('a', 1024 if A.q == 'high' else 512), ('n', 512)):
        L = []
        for p, ids in enumerate(PARTS):
            for i, l in enumerate(ids):
                src = read(os.path.join(A.work, f'{k}{n}_{l:02d}.png')); o = os.path.join(T, 'x.png'); subprocess.run([A.ktx, 'extract', '--transcode', 'rgba8', '--level', '0', '--layer', str(i), os.path.join(OUT, f'{k}{p}.{A.q}.ktx2'), o], check=True, capture_output=True)
                s = 10 * np.log10(65025 / np.maximum(((src - read(o)) ** 2).mean((0, 1)), 1e-3)); os.remove(o); w = wrap(src, l < 3); bad += w >= 1.3; L.append((l, w, s))
        for l, w, s in sorted(L, key=lambda q: q[0]): print(f'{k}{n} layer {l:2d}  wrap {w:.2f}{" !" if w >= 1.3 else ""}  PSNR', ' '.join(f'{v:.1f}' for v in s))
        print(f'{k}{n} mean PSNR', ' '.join(f'{v:.1f}' for v in np.mean([s for *_, s in L], 0)))
sys.exit(1 if bad else 0)
