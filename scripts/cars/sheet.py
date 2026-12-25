"""Contact sheet of finished cars, drawn with the small ray tracer in rays.c (a made-up street around them): what the files really hold.
    pyv/bin/python scripts/cars/sheet.py out.jpg crown:0:fl,side,br crown:2 …      name[:level[:views]][:paint as r/g/b][:flags taxi,police]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets'))
from mesh import *; import model; from PIL import ImageDraw
class CMat(ctypes.Structure): _fields_ = [('kind', ctypes.c_int), ('col', fl * 3), ('rough', fl), ('metal', fl), ('coat', fl), ('glow', fl), ('d', ctypes.c_void_p), ('n', ctypes.c_void_p), ('o', ctypes.c_void_p), ('w', ctypes.c_int), ('h', ctypes.c_int), ('bump', fl)]
VIEW = {'fl': ((5.6, 3.7, 1.75), (.05, 0, .62)), 'fr': ((5.4, -3.9, 1.4), (.05, 0, .62)), 'side': ((.1, 8.6, 1.35), (.1, 0, .72)), 'br': ((-5.7, -3.5, 2.0), (-.05, 0, .68)), 'bl': ((-5.7, 3.5, 1.5), (-.05, 0, .68)), 'front': ((7.4, 0, 1.1), (0, 0, .7)), 'back': ((-7.4, 0, 1.2), (0, 0, .75)), 'top': ((.3, .01, 9), (0, 0, 0)),
        'lamp': ((1.05, 1.5, 1.15), (-.75, .45, .6)), 'nose': ((1.3, 0, .95), (-.5, 0, .62)), 'tail': ((-1.45, -1.3, 1.2), (.45, -.35, .75)), 'rump': ((-1.7, 0, 1.0), (.3, 0, .75)), 'hub': ((.15, 1.6, .16), (0, 0, 0)), 'door': ((1.3, 2.0, 1.55), (-.25, .1, .85)), 'cab': ((-.33, .38, 1.12), (.92, .1, .82)), 'seat': ((1.0, 1.5, 1.6), (-.8, 0, .8))}
NEAR = dict(lamp='x', nose='x', tail='b', rump='b', hub='h', door='d', cab='d', seat='d')  # close-ups go by the front, the back, a hub or the place of the driver
def tone(x, e=1.): x = np.maximum(0, x * e); y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return (np.clip(y, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
PAINT = (.80, .42, .02)
def draw(name, level=0, views=('fl', 'side', 'br'), paint=PAINT, flags=(), W=640, H=380, fov=36, spp=2, amb=4, street=1, folder=None, bare=False):
    J, L = model.read(f"{folder or os.path.join(HERE, '../../public/data/walk/cars')}/{name}.mdl"); L = L[level]; I = L['index']; P, N, U = L['position'][I], L['normal'][I][..., :3], L['uv'][I]; k = L['kit'][I[:, 0]]; part = k[:, 0].astype(int) % 32; C = np.ones((len(I), 3))
    lay = [np.asarray(Image.open(f'{TMP}/{name}.{i}.png').convert('RGBA')) for i in range(3)]; d = np.ascontiguousarray(np.dstack([lay[0][..., :3], np.full(lay[0].shape[:2], 255, np.uint8)])); n = np.ascontiguousarray(np.dstack([lay[1][..., 0], lay[1][..., 3], lay[1][..., 0], lay[1][..., 3]])); o = np.ascontiguousarray(np.dstack([lay[0][..., 3], lay[2][..., 0], lay[2][..., 3], lay[2][..., 3]])); on = 'taxi' in flags
    pm = lay[2][..., :1] / 255.; lin = (lay[0][..., :3] / 255.) ** 2.2 + pm * np.array(paint); gl = lay[2][..., 3:] / 255.; dd = np.ascontiguousarray(np.dstack([(np.clip(lin, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), np.full(pm.shape[:2], 255, np.uint8)])); oo = np.ascontiguousarray(np.dstack([lay[0][..., 3], np.where(pm[..., 0] > .5, 90, lay[1][..., 0]).astype(np.uint8), np.zeros(pm.shape[:2], np.uint8), np.full(pm.shape[:2], 255, np.uint8)])); skin = dict(d=dd, o=oo, coat=1)
    gone = (part == 10) & (not on) | (part == 7) & (level < 2); keep = ~gone; P, N, U, C, part, k = P[keep], N[keep], U[keep], C[keep], part[keep], k[keep]; tex = dict(d=d, n=n, o=o)
    M = [dict(col=paint, rough=.35, coat=1), tex, tex, tex, tex, dict(kind=1, col=(.66, .70, .69)) if level < 2 else dict(col=(.03, .035, .04), rough=.1, coat=1), dict(kind=1, col=(.95, .95, .95)) if level < 2 else dict(col=(.4, .4, .4), rough=.2), dict(col=(.6, .1, .05), rough=.3, coat=1), dict(col=(.85, .8, .55)), dict(col=(.85, .8, .55)), dict(col=(.9, .88, .8), glow=.6), dict(col=(.015, .015, .016), rough=.3, coat=1), dict(col=(.8, .8, .8), rough=.03, metal=1), dict(col=(.03, .03, .03)), skin]
    arr = (CMat * len(M))()
    for i, m in enumerate(M): t = [m.get(x) for x in 'dno']; h, w = t[0].shape[:2] if t[0] is not None else (0, 0); arr[i] = CMat(m.get('kind', 0), (fl * 3)(*m.get('col', (1, 1, 1))), m.get('rough', 1 if t[0] is not None else .5), m.get('metal', 1 if t[0] is not None else 0), m.get('coat', 0), m.get('glow', 0), *(None if x is None else x.ctypes.data for x in t), w, h, 1.)
    b = Bvh(P); Nf, Uf, Cf, Mi = F(N).reshape(-1, 9), F(U).reshape(-1, 6), F(C), np.ascontiguousarray(part, np.int32); sun = norm(np.array([.45, .6, .65])); s = J['size']; f = max(s[0] / 4.9, s[2] / 1.75); r = []
    for v in views:
        e, l = VIEW[v] if isinstance(v, str) else v; e, l = np.array(e, float), np.array(l, float)
        if isinstance(v, str) and f > 1.05 and v in ('fl', 'fr', 'side', 'br', 'bl', 'front', 'back', 'top'): e *= f; l = l * [1, 1, f]
        if isinstance(v, str) and v in NEAR: k = NEAR[v]; o = np.array({'x': [s[0] / 2, 0, 0], 'b': [-s[0] / 2, 0, 0], 'h': [J['hub'][0], J['hub'][2], J['hub'][4]], 'd': [J['hub'][0] - 1.0, 0, s[2] - 1.45]}[k]); e += o; l += o
        im = np.zeros((H, W, 3), np.float32); _l.render(b.b, pt(Nf), pt(Uf), pt(Cf), pt(Mi), arr, pt(F(e)), pt(F(l)), fl(fov), W, H, spp, amb, street, pt(F(sun)), fl(2.2), 1, pt(im)); a = Image.fromarray(tone(im, .8)); ImageDraw.Draw(a).text((8, 6), f'{name} level {level} {len(I)} {v if isinstance(v, str) else ""}', fill=(255, 230, 90)); r.append(np.asarray(a))
    return r
from mesh import _l
def grid(ims, cols, path): h, w = ims[0].shape[:2]; r = -(-len(ims) // cols); A = np.full((r * h, cols * w, 3), 24, np.uint8); [A.__setitem__((slice((k // cols) * h, (k // cols) * h + h), slice((k % cols) * w, (k % cols) * w + w)), i) for k, i in enumerate(ims)]; Image.fromarray(A).save(path, quality=90)
if __name__ == '__main__':
    A = []; cols = int(os.environ.get('COLS', 3)); w = int(os.environ.get('WIDE', 640))
    for a in sys.argv[2:]:
        p = a.split(':') + [''] * 5; A += draw(p[0], int(p[1] or 0), [v for v in p[2].split(',') if v] or ('fl', 'side', 'br'), tuple(map(float, p[3].split('/'))) if p[3] else PAINT, p[4].split(','), w, int(w * .6), spp=int(os.environ.get('SPP', 2)), street=int(os.environ.get('STREET', 1)))
    grid(A, cols, sys.argv[1])
