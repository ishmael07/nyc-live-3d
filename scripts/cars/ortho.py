"""Straight views (no perspective) of a car made of loose triangles, with a grid in metres to read numbers from.
    pyv/bin/python scripts/cars/ortho.py etron out.jpg [side,front,back,top] [pixels a metre]      a body of bases.py
    pyv/bin/python scripts/cars/ortho.py makes:crv out.jpg …                                        a model of makes/ as it is before the baking"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mesh import *; from PIL import ImageDraw
TONE = dict(paint=(150, 170, 200), glass=(60, 80, 90), lens=(200, 120, 120), own_black=(45, 45, 48), black=(45, 45, 48), cells=(110, 100, 90), mirror=(220, 220, 220))
def ortho(q, view='side', s=300, box=None, tone=None, grid=True, light=(.35, .5, .8)):
    """-> picture, box (across from, across to, up from, up to). side: seen from the left, the nose on the right hand; front and back as one stands before them; top: the nose on the right."""
    a, b, d, e, flip = dict(side=(0, 2, 1, 1, -1), right=(0, 2, 1, -1, 1), front=(1, 2, 0, 1, 1), back=(1, 2, 0, -1, -1), top=(0, 1, 2, 1, 1), under=(0, 1, 2, -1, 1))[view]; flip = {'side': 1, 'right': 1}.get(view, flip); p = q.P.reshape(-1, 3)
    if box is None: box = (p[:, a].min() - .08, p[:, a].max() + .08, (0 if b == 2 else p[:, b].min()) - .05, p[:, b].max() + .08)
    w, h = int((box[1] - box[0]) * s), int((box[3] - box[2]) * s); u = box[0] + (np.arange(w) + .5) / s; v = box[3] - (np.arange(h) + .5) / s; u = u[::-1] if flip < 0 else u; V, U = np.meshgrid(v, u, indexing='ij'); o = np.zeros((w * h, 3)); o[:, a], o[:, b], o[:, d] = U.ravel(), V.ravel(), e * 20; r = np.zeros_like(o); r[:, d] = -e; T, i, uv = Bvh(q.P).hit(o, r, 60); ok = i >= 0; i0 = np.maximum(i, 0)
    n = norm(q.N[i0, 0] * (1 - uv.sum(1))[:, None] + q.N[i0, 1] * uv[:, :1] + q.N[i0, 2] * uv[:, 1:]); n = n * np.where((n * r).sum(1) > 0, -1, 1)[:, None]; L = np.array(light, float); L[d] = abs(L[d]) * e; k = np.clip(n @ norm(L), 0, 1) * .75 + .3; T_ = {**TONE, **(tone or {})}; c = np.array([T_.get(str(m), (120, 120, 118)) for m in (q.M if 'M' in q.k else q.part)], float)[i0]; band = .82 + .18 * (np.sin(n @ np.array([9., 7., 23.]) * 2.2) > 0)  # stripes that follow the slope: dents show at once
    im = np.where(ok[:, None], c * (k * band)[:, None], 245).reshape(h, w, 3).clip(0, 255).astype(np.uint8); im = Image.fromarray(im); g = ImageDraw.Draw(im); X = lambda t: ((t - box[0]) if flip > 0 else (box[1] - t)) * s; Y = lambda t: (box[3] - t) * s
    if grid:
        for t in np.arange(np.ceil(box[0] * 10), box[1] * 10) / 10: f = round(t * 10) % 5 == 0; g.line([(X(t), 0), (X(t), h)], fill=(220, 60, 60) if f else (225, 170, 170), width=1); g.text((X(t) + 2, h - 12 if not f else h - 24), f'{t:.1f}', fill=(150, 0, 0)) if f or s > 250 else 0
        for t in np.arange(np.ceil(box[2] * 10), box[3] * 10) / 10: f = round(t * 10) % 5 == 0; g.line([(0, Y(t)), (w, Y(t))], fill=(60, 60, 220) if f else (170, 170, 225), width=1); g.text((2, Y(t)), f'{t:.1f}', fill=(0, 0, 150))
    return im, box
def sheet(q, path, views=('side', 'front', 'back', 'top'), s=300, **k):
    I = [ortho(q, v, s, **k)[0] for v in views]; w = max(i.width for i in I); r = []; x = y = h = 0; at = []
    for i in I:
        if x + i.width > w: x, y, h = 0, y + h, 0
        at.append((x, y)); x += i.width; h = max(h, i.height)
    S = Image.new('RGB', (w, y + h), (255, 255, 255)); [S.paste(i, a) for i, a in zip(I, at)]; S.save(path, quality=88)
if __name__ == '__main__':
    n = sys.argv[1]; v = sys.argv[3].split(',') if len(sys.argv) > 3 else ('side', 'front', 'back', 'top'); s = int(sys.argv[4]) if len(sys.argv) > 4 else 300
    if n.startswith('makes:'): import importlib; q = importlib.import_module('makes.' + n[6:]).build()[0]
    elif '/' in n: q = carla(n)
    else: import bases; q = bases.base(n).q
    sheet(q, sys.argv[2], v, s)
