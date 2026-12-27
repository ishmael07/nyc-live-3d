"""Lays what is seen on a photograph onto the bare body of a car in makes/ (its file needs body(): bend, sections and seam, nothing drawn): so an outline that was followed in pixels becomes one in metres, drawn where it is seen.

    pyv/bin/python scripts/cars/lay.py <name> <photo> [r] u,v u,v …      one line for each outline; r: the right side of the car, given as if it were the left one -> points as area() and path() take them: (y, z) or ('x', x, z)
    pyv/bin/python scripts/cars/lay.py <name> <photo> -                  many outlines from the standard input: 'name: u,v u,v …' (a star after a pair makes a corner); a line 'crop s x y': the pixels are those of a part of the photo, s times as large, that starts at x, y"""
import sys, os, pickle, importlib; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mesh import *; import photo
def skin(name):
    f = f'{TMP}/{name}.lay'; src = os.path.join(HERE, 'makes', name + '.py')
    if os.path.exists(f) and os.path.getmtime(f) > os.path.getmtime(src): return pickle.load(open(f, 'rb'))
    import makes; c = importlib.import_module('makes.' + name).body(); s = c.s; U, Z = np.meshgrid(np.linspace(0, s.S, 500), np.linspace(s.z[0], 1.3, 90), indexing='ij'); P = s.at(np.c_[U.ravel(), Z.ravel()])[0].reshape(500, 90, 3); a, b, d, e = P[:-1, :-1], P[1:, :-1], P[1:, 1:], P[:-1, 1:]; T = np.concatenate([np.stack([a, b, d], 2).reshape(-1, 3, 3), np.stack([a, d, e], 2).reshape(-1, 3, 3)]); T = np.concatenate([T, T[:, ::-1] * [1, -1, 1]]); pickle.dump(T, open(f, 'wb')); return T
def lay(name, ph, uv, side=1):
    T = skin(name); c = photo.camera(name, ph); m = np.array([1, side, 1]); t, i, _ = Bvh(T).hit(np.tile(c.e * m, (len(uv), 1)), c.rays(uv) * m, 60); P = c.e * m + c.rays(uv) * m * t[:, None]; return P, i >= 0, T[np.maximum(i, 0)]
crop = (1, 0, 0)
def say(name, ph, text, side):
    q = text.split(); star = [t.endswith('*') for t in q]; uv = np.array([list(map(float, t.rstrip('*').split(','))) for t in q]) / crop[0] + crop[1:]; P, ok, T = lay(name, ph, uv, side); n = np.abs(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); r = []
    for p, k, m, st in zip(P, ok, n, star): r.append('none' if not k else (f"('x{'*' if st else ''}', {p[0]:.3f}, {p[2]:.3f})" if m[1] > m[0] * .9 else f"({chr(39) + '*' + chr(39) + ', ' if st else ''}{p[1]:.3f}, {p[2]:.3f})"))
    return ', '.join(r) + '      x ' + ' '.join(f'{v:.2f}' for v in P[:, 0])
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[2] == '-':
        for l in sys.stdin:
            if l.startswith('crop'): crop = tuple(map(float, l.split()[1:]))
            elif ':' in l: n, t = l.split(':'); side = -1 if n.strip().endswith(' r') else 1; print(n.strip(), '=', say(a[0], a[1], t, side))
    else: side = -1 if a[2] == 'r' else 1; print(say(a[0], a[1], ' '.join(a[3 if side < 0 else 2:]), side))
