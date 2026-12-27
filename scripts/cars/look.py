"""A quick look at a car of makes/ before it is baked (one minute instead of six): straight out of build(), with the small ray tracer. SUN=x/y/z puts the sun elsewhere.

    pyv/bin/python scripts/cars/look.py <name> out.jpg [view,view,…] [paint r/g/b]      views of sheet.py, or a photo: @<photo> draws it through the lens of that photo beside it; eye:look as x/y/z:x/y/z; %rear the same from the rear axle"""
import sys, os, pickle, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sheet import *; from mesh import _l; from panel import CELLS; from makes import CAR_OF
def raw(name, again=False):
    """-> triangles with colours of their own (kept in CARS_TMP/<name>.look)."""
    f = f'{TMP}/{name}.look'; src = max(os.path.getmtime(p) for p in [os.path.join(HERE, 'makes', name + '.py')] + [os.path.join(HERE, n) for n in ('car.py', 'panel.py', 'wheels.py', 'bases.py', 'bend.py', 'house.py') if os.path.exists(os.path.join(HERE, n))])
    if os.path.exists(f) and os.path.getmtime(f) > src and not again: return pickle.load(open(f, 'rb'))
    c = CAR_OF(name); q = c['make'](c); r = dict(P=q.P.astype(np.float32), N=q.N.astype(np.float32), UV=q.UV.astype(np.float32), M=q.M.astype(str)); pickle.dump(r, open(f, 'wb')); return r
def render(q, views, paint=(.09, .11, .14), W=640, H=384, fov=36, spp=2, size=(4.7, 1.87, 1.68)):
    names = list(CELLS); U = q['UV'].mean(1) % 1; cell = np.minimum(3, (U[:, 0] * 4).astype(int)) + 4 * np.minimum(3, (U[:, 1] * 4).astype(int)); fixed = {'paint': dict(col=paint, rough=.35, coat=1), 'own_paint': dict(col=paint, rough=.35, coat=1), 'glass': dict(kind=1, col=(.55, .6, .58)), 'lens': dict(kind=1, col=(.95, .95, .95)), 'mirror': dict(col=(.8, .8, .8), rough=.03, metal=1), 'own_mirror': dict(col=(.8, .8, .8), rough=.03, metal=1)}; dark = dict(col=(.02, .02, .021), rough=.7)
    M = list(fixed.values()) + [dark] + [dict(col=tuple((v / 255) ** 2.2 for v in CELLS[n][0]), rough=CELLS[n][1], metal=CELLS[n][2], coat=1 if CELLS[n][1] < .3 and not CELLS[n][2] else 0) for n in names]; at = {n: i for i, n in enumerate(fixed)}; part = np.array([at.get(m, len(fixed)) for m in q['M']]); part = np.where(q['M'] == 'cells', len(fixed) + 1 + cell, part); arr = (CMat * len(M))()
    for i, m in enumerate(M): arr[i] = CMat(m.get('kind', 0), (fl * 3)(*m['col']), m.get('rough', .5), m.get('metal', 0), m.get('coat', 0), 0, None, None, None, 0, 0, 1.)
    b = Bvh(q['P']); Nf, Uf, Cf, Mi = F(q['N']).reshape(-1, 9), F(q['UV']).reshape(-1, 6), F(np.ones((len(part), 3))), np.ascontiguousarray(part, np.int32); sun = norm(np.array([float(v) for v in os.environ.get('SUN', '.45/.6/.65').split('/')])); r = []
    for v in views:
        w, h, fo = (W, H, fov) if len(v) < 4 or isinstance(v, str) else (*v[3], v[2])
        if isinstance(v, str):
            e, l = (np.array(a, float) for a in (VIEW[v] if v in VIEW else [tuple(map(float, a.split('/'))) for a in v.split(':')]))
            if v in NEAR: o = np.array({'x': [size[0] / 2, 0, 0], 'b': [-size[0] / 2, 0, 0], 'h': [1.36, .8, .36], 'd': [.4, 0, size[2] - 1.45]}[NEAR[v]]); e += o; l += o
        else: e, l = np.array(v[0], float), np.array(v[1], float)
        im = np.zeros((h, w, 3), np.float32); _l.render(b.b, pt(Nf), pt(Uf), pt(Cf), pt(Mi), arr, pt(F(e)), pt(F(l)), fl(fo), w, h, spp, 4, 1, pt(F(sun)), fl(2.2), 1, pt(im)); r.append(tone(im, .8))
    return r
if __name__ == '__main__':
    a = sys.argv[1:]; q = raw(a[0]); views = (a[2] if len(a) > 2 else 'fl,side,br,front,back,lamp').split(','); paint = tuple(map(float, a[3].split('/'))) if len(a) > 3 else (.09, .11, .14); W = int(os.environ.get('WIDE', 640)); ims = []
    for v in views:
        if v[0] == '@':
            import photo; c = photo.camera(a[0], v[1:]); im = Image.open(photo.find(a[0], v[1:])).convert('RGB'); w, h = c.size; z = min(1, W / w); o = Image.fromarray(render(q, [(c.e, c.e + c.R[2] * 5, 2 * np.degrees(np.arctan(w / 2 / c.f)), (int(w * z) // 2 * 2, int(h * z) // 2 * 2))], paint)[0]).rotate(np.degrees(np.arcsin(c.R[0][2])), Image.BILINEAR)
            for i in (im, o): i = i.convert('RGB'); s = min(W / i.width, int(W * .6) / i.height); k = i.resize((int(i.width * s), int(i.height * s)), Image.LANCZOS); p = Image.new('RGB', (W, int(W * .6))); p.paste(k, ((W - k.width) // 2, 0)); ims.append(np.asarray(p))
        else: ims += render(q, [v], paint, W, int(W * .6))
    grid(ims, int(os.environ.get('COLS', 2)), a[1]) if len(ims) else 0
