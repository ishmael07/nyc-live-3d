"""Looks at what has been handed over, as another program would read it: person.npz, the pictures beside it and those of the library.
    python check.py <out.jpg> <look> ...            one row per look, from 3 m
    python check.py --near <out.jpg> <look> ...     head and shoulders from four sides
    python check.py --all <folder>                  what is wrong with any folder (missing pictures, loose points, weights, triangles)"""
import os, sys, json, numpy as np
from kit import *; from look import POSES, STAND
class Worn:
    """A finished folder."""
    def __init__(s, d):
        q = np.load(f'{d}/person.npz'); s.d, s.q = d, q; s.info = json.load(open(f'{d}/look.json'))
        for k in ('P', 'N', 'UV', 'F', 'M', 'BI', 'BW', 'J', 'R', 'up'): setattr(s, k, q[k])
        s.bones = [bare(b) for b in q['bones']]; s.at = {n: i for i, n in enumerate(s.bones)}; s.mats = [str(m) for m in q['mats']]; b = s.info['base']; s.lib = next((x for x in (f'{LIB}/Adults/{b}/Textures', f'{LIB}/Professions/{b}/Textures') if os.path.isdir(x)), None)
    def file(s, m, kind):
        for f in (f'{s.d}/{m}_{kind}.png', f'{s.lib}/{m}_{kind}.tga', f'{s.lib}/{m}_opacity_{kind}.tga'):
            if os.path.exists(f): return f
    def pictures(s, size=1024):
        L = []
        for m in s.mats:
            g = [s.file(m, k) for k in ('color', 'normal', 'orm')]; A = []
            for f in g:
                if f is None: A.append(None); continue
                im = Image.open(f); im = im.convert('RGBA' if im.mode in ('RGBA', 'P', 'LA') else 'RGB'); k = im.width // size; A.append(np.array(im.reduce(k) if k > 1 else im))
            card = m.endswith('opacity') or m in s.info.get('alpha', []) or m.endswith('glasses'); L.append(material(A[0] if A[0] is not None else np.full((8, 8, 3), 128, np.uint8), None if card else A[1], A[2], cut=int(card), rough=.6 if m.endswith('head') else .85))
        return L
    def scene(s, pose_=None, sides=40, **k):
        A = pose(s, **(STAND if pose_ is None else POSES[pose_])); X, N = skin(s.P, s.BI, s.BW, A, s.N); s.pics = getattr(s, 'pics', None) or s.pictures(); return Scene().add(X, s.F, N, s.UV, s.M, s.pics).bake(sides=sides, **k)
    def faults(s):
        """Everything that would break or show."""
        e = []; n = len(s.P)
        if s.F.min() < 0 or s.F.max() >= n: e.append('triangles without points')
        if len(np.unique(s.F)) != n: e.append(f'{n - len(np.unique(s.F))} loose points')
        w = s.BW.sum(1); np.abs(w - 1).max() > .02 and e.append(f'weights sum to {w.min():.2f} to {w.max():.2f}')
        for k in ('P', 'N', 'UV', 'BW'): np.isfinite(getattr(s, k)).all() or e.append(f'{k} is not finite')
        used = set(np.unique(s.M).tolist())
        for i, m in enumerate(s.mats):
            if i in used and s.file(m, 'color') is None: e.append(f'no picture for {m}')
        for f in os.listdir(s.d):
            if f.endswith('.png'): im = Image.open(f'{s.d}/{f}'); (im.width == im.height and 512 <= im.width <= 2048) or e.append(f'{f} is {im.width} x {im.height}')
        for m in s.info.get('tint', {}): any(m in x for x in s.mats) or e.append(f'tint for {m}, which nobody wears')
        t = len(s.F); 6000 < t < 26000 or e.append(f'{t} triangles'); z = s.P[:, 2]; (abs(z.min()) < .06 and 1.5 < z.max() < 2.15) or e.append(f'height {z.min():.2f} to {z.max():.2f}'); return e
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--all':
        bad = 0
        for n in sorted(os.listdir(a[1])):
            if n[0] == '.' or not os.path.exists(f'{a[1]}/{n}/look.json'): continue
            w = Worn(f'{a[1]}/{n}'); e = w.faults(); bad += bool(e); print(f'{n:24s}', len(w.F), 'triangles', len(w.mats), 'materials', '; '.join(e) or 'fine', flush=True)
        sys.exit(bad > 0)
    near = a[0] == '--near'; a = a[near:]; O = []
    for n in a[1:]:
        w = Worn(n if os.path.isdir(n) else f'{OUT}/{n}'); m = w.info['build'] == 'm'; s = w.scene()
        O.append(np.concatenate([shot(s, k, 1.60 if m else 1.53, .95, 50, size=(520, 560)) for k in (25, 90, 155, 205, 320)] if near else [shot(s, k, .93, 3.6, 50, size=(330, 760)) for k in (20, 95, 180, 215)] + [shot(w.scene(q, 24), k, .93, 3.6, 50, size=(330, 760)) for q, k in (('stride', 35), ('sit', 35), ('look', 20))], 1))
    Image.fromarray(np.concatenate(O, 0)).save(a[0], quality=88)
