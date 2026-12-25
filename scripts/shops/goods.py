# What stands in the shops, for the pictures behind the glass (rooms.py): goods, shelves, furniture, cloth, people. x to the right as seen from the street, y into the room, z up; metres.
# Small things are collected in one mesh per kind of surface (Heap), each corner knows its colour and its place on the sheet of labels (labels.py).
import os, sys, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'posters')]
import bpy, numpy as np
from mathutils import Matrix, Vector, noise
import kit
from kit import hexc, node, mat, link, PI, TAU
from labels import ROWS, N as CELLS
FIG, LABELS = os.environ.get('FIG', '.cache/shops/figures'), os.environ.get('LABELS', '.cache/shops/labels.png')
R = random.Random(5); sin, cos = math.sin, math.cos
lin = lambda c: np.array(hexc(c)[:3]) if isinstance(c, str) else np.asarray(c, float)[:3]
def span(a, b): return R.uniform(a, b)
def pick(a): return R.choice(a)
def shade(c, k): c = lin(c); return np.clip(c * k, 0, 1)
def vary(c, v=.12): c = lin(c); return np.clip(c * (1 + R.uniform(-v, v)) + R.uniform(-v, v) * .02, 0, 1)
# ---------------------------------------------------------------- surfaces
SURF = dict(matte=dict(rough=.8), satin=dict(rough=.45), gloss=dict(rough=.14, coat=.5), cloth=dict(rough=.95, sheen=.25, bump=(260, .22)), knit=dict(rough=.95, sheen=.4, bump=(120, .6)), down=dict(rough=.5, sheen=.2, bump=(40, .15)), leather=dict(rough=.38, bump=(130, .1)), steel=dict(rough=.3, metal=1, bump=(8, .02)), chrome=dict(rough=.07, metal=1), foil=dict(rough=.32, metal=.55), wood=dict(rough=.5), stone=dict(rough=.25), food=dict(rough=.55, bump=(90, .3)), leaf=dict(rough=.45), bottle=dict(rough=.05, coat=1, spec=.8), glow=dict(rough=.6), glass=dict(rough=.02), skin=dict(rough=.5, sss=.2), hair=dict(rough=.4, spec=.6))
_M = {}
def surface(kind, printed):
    k = (kind, printed)
    if k in _M: return _M[k]
    m = _M[k] = mat('#808080', **SURF[kind]); m.name = kind + ('*' if printed else ''); T, L = m.node_tree, m.node_tree.links; b = T.nodes['Principled BSDF']; a = node(m, 'ShaderNodeAttribute'); a.attribute_name = 'col'; c = a.outputs['Color']
    if printed:
        t = node(m, 'ShaderNodeTexImage'); t.image = bpy.data.images.load(LABELS, check_existing=True); u = node(m, 'ShaderNodeAttribute'); u.attribute_name = 'uv'; L.new(u.outputs['Vector'], t.inputs[0]); x = node(m, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); x.inputs[0].default_value = 1; L.new(t.outputs[0], x.inputs[6]); L.new(c, x.inputs[7]); c = x.outputs[2]
    if kind == 'wood' or kind == 'stone':
        g = node(m, 'ShaderNodeNewGeometry'); mp = node(m, 'ShaderNodeMapping'); n = node(m, 'ShaderNodeTexNoise'); n.inputs['Detail'].default_value = 6; mp.inputs['Scale'].default_value = (2.2, 26, 26) if kind == 'wood' else (3, 3, 3); n.inputs['Scale'].default_value = 1.6; L.new(g.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector']); r = node(m, 'ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .72; r.inputs[3].default_value = .62 if kind == 'wood' else .82; r.inputs[4].default_value = 1.18; L.new(n.outputs[0], r.inputs[0]); x = node(m, 'ShaderNodeVectorMath', operation='SCALE'); L.new(c, x.inputs[0]); L.new(r.outputs[0], x.inputs[3]); c = x.outputs[0]
    if kind == 'glow': b.inputs['Base Color'].default_value = (.02, .02, .02, 1); L.new(c, b.inputs['Emission Color']); g = node(m, 'ShaderNodeAttribute'); g.attribute_name = 'glow'; L.new(g.outputs['Fac'], b.inputs['Emission Strength'])
    elif kind == 'glass': # thin panes: lets light through, mirrors a little; no bending, no caustics
        o = T.nodes['Material Output']; tr = node(m, 'ShaderNodeBsdfTransparent'); gl = node(m, 'ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03; f = node(m, 'ShaderNodeFresnel'); mx = node(m, 'ShaderNodeMixShader'); L.new(c, tr.inputs[0]); L.new(f.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    else: L.new(c, b.inputs['Base Color'])
    return m
def cell(row, i=None):
    """Corners of a cell on the sheet: u0, v0, u1, v1, a hair inside."""
    j, i = ROWS[row] if isinstance(row, str) else row, R.randrange(CELLS) if i is None else i % CELLS; e = .004; return ((i + e) / CELLS, 1 - (j + 1 - e) / CELLS, (i + 1 - e) / CELLS, 1 - (j + e) / CELLS)
WHITE = np.ones(3)
class Heap:
    def __init__(s): s.P = {}; s.M = [Matrix.Identity(4)]; s.kind = 'matte'; s.c = lin('#888'); s.g = 1.0
    def use(s, kind, c='#ffffff', g=1.0): s.kind, s.c, s.g = kind, lin(c), g; return s
    def at(s, x=0, y=0, z=0, turn=0, scale=None, tilt=0, roll=0): m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Rotation(roll, 4, 'Y'); s.M.append(s.M[-1] @ (m @ Matrix.Diagonal((*(scale if hasattr(scale, '__len__') else (scale,) * 3), 1)) if scale else m)); return s
    __enter__ = lambda s: s
    def __exit__(s, *a): s.M.pop()
    def add(s, V, F, uv=None, smooth=False):
        """V n x 3, F m x 4 (a triangle repeats its last corner), uv n x 2 on the sheet of labels."""
        V = np.asarray(V, float).reshape(-1, 3); m = np.array(s.M[-1]); V = V @ m[:3, :3].T + m[:3, 3]; q = s.P.setdefault((s.kind, uv is not None), [[], [], [], [], [], [], 0]); q[0].append(V); q[1].append(np.asarray(F, int).reshape(-1, 4) + q[6]); q[2].append(np.repeat(s.c[None], len(V), 0)); q[3].append(np.zeros((len(V), 2)) if uv is None else np.asarray(uv, float)); q[4].append(np.full(len(q[1][-1]), smooth)); q[5].append(np.full(len(V), s.g)); q[6] += len(V); return s
    def flush(s):
        out = []
        for (kind, printed), (V, F, C, U, S, G, n) in s.P.items():
            V, F, C, U, S, G = map(np.concatenate, (V, F, C, U, S, G)); tri = F[:, 2] == F[:, 3]; L = np.concatenate([F[~tri].ravel(), F[tri][:, :3].ravel()]); cnt = np.concatenate([np.full((~tri).sum(), 4), np.full(tri.sum(), 3)]); d = bpy.data.meshes.new(kind); d.vertices.add(n); d.vertices.foreach_set('co', V.ravel()); d.loops.add(len(L)); d.loops.foreach_set('vertex_index', L.astype('i')); d.polygons.add(len(cnt)); d.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(cnt)[:-1]]).astype('i')); d.polygons.foreach_set('use_smooth', np.concatenate([S[~tri], S[tri]])); d.update(calc_edges=True)
            a = d.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((n, 1))], 1).ravel())
            if printed: a = d.attributes.new('uv', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.concatenate([U, np.zeros((n, 1))], 1).ravel())
            if kind == 'glow': a = d.attributes.new('glow', 'FLOAT', 'POINT'); a.data.foreach_set('value', G)
            d.materials.append(surface(kind, printed)); out.append(link(bpy.data.objects.new(kind, d)))
        s.P = {}; return out
    # ------------------------------------------------ shapes
    def quad(s, a, b, c, d, uv=None): return s.add([a, b, c, d], [(0, 1, 2, 3)], None if uv is None else [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])])
    def box(s, x0, x1, y0, y1, z0, z1, e=0, front=None):
        """A box with edges broken by e. front: cell of a label for the side that looks to the street."""
        if x1 < x0: x0, x1 = x1, x0
        X, Y, Z = (x0, x1), (y0, y1), (z0, z1); e = min(e, (x1 - x0) * .3, (y1 - y0) * .3, (z1 - z0) * .3); V, F = [], []
        for ax in range(3):
            for sd in (0, 1):
                A = [X, Y, Z]; p, q = [i for i in range(3) if i != ax]; i0 = len(V)
                for u, w in ((0, 0), (1, 0), (1, 1), (0, 1)): v = [0] * 3; v[ax] = A[ax][sd]; v[p] = A[p][u] + (e if u == 0 else -e); v[q] = A[q][w] + (e if w == 0 else -e); V.append(v)
                F.append((i0, i0 + 1, i0 + 2, i0 + 3) if (sd == 1) == (ax != 1) else (i0 + 3, i0 + 2, i0 + 1, i0))
        if e: # edges and corners between the six plates
            idx = {}
            for i, v in enumerate(V): idx.setdefault(tuple(int(abs(v[k] - (X, Y, Z)[k][1]) < abs(v[k] - (X, Y, Z)[k][0])) for k in range(3)), {})[i // 8] = i
            for a, b in [(k, tuple(k[j] ^ (j == d) for j in range(3))) for k in idx for d in range(3) if k[d] == 0]:
                d = [j for j in range(3) if a[j] != b[j]][0]; p, q = [j for j in range(3) if j != d]; f = [idx[a][p], idx[a][q], idx[b][q], idx[b][p]]; n = np.cross(np.subtract(V[f[1]], V[f[0]]), np.subtract(V[f[2]], V[f[0]])); m = np.mean([V[i] for i in f], 0) - [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; F.append(tuple(f) if n @ m > 0 else tuple(f[::-1]))
            for k, c in idx.items(): f = [c[0], c[1], c[2]]; n = np.cross(np.subtract(V[f[1]], V[f[0]]), np.subtract(V[f[2]], V[f[0]])); m = np.mean([V[i] for i in f], 0) - [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; f = f if n @ m > 0 else f[::-1]; F.append((*f, f[2]))
        if front is None: return s.add(V, F)
        F = [f for f in F if set(f) != {8, 9, 10, 11}]; s.add(V, F); c = s.c; s.c = WHITE; s.quad((x0 + e, y0, z0 + e), (x1 - e, y0, z0 + e), (x1 - e, y0, z1 - e), (x0 + e, y0, z1 - e), front); s.c = c; return s
    def lathe(s, P, x=0, y=0, z=0, n=20, label=None, wrap=1.0, squash=1):
        """Turned: (radius, height) from bottom to top. label: cell, wrapped around the part between label rows given as (i, j)."""
        V, F, i0 = [], [], 0; A = [k / n * TAU for k in range(n + 1)]
        for i in range(len(P) - 1):
            (r0, z0), (r1, z1) = P[i], P[i + 1]
            if label and i == label[1]: continue
            j = len(V); V += [(x + r0 * cos(a), y + squash * r0 * sin(a), z + z0) for a in A] + [(x + r1 * cos(a), y + squash * r1 * sin(a), z + z1) for a in A]; F += [(j + k, j + k + 1, j + n + 2 + k, j + n + 1 + k) for k in range(n)]
        s.add(V, F, smooth=True)
        if label:
            u0, v0, u1, v1 = label[0]; (r0, z0), (r1, z1) = P[label[1]], P[label[1] + 1]; t = lambda k: u0 + (u1 - u0) * min(1, max(0, (k / n - .75) * 2 / wrap + .5)); g = lambda k: t(k if k >= n / 4 else k + n); c = s.c; s.c = WHITE
            s.add([(x + r0 * cos(a), y + squash * r0 * sin(a), z + z0) for a in A] + [(x + r1 * cos(a), y + squash * r1 * sin(a), z + z1) for a in A], [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)], [(g(k), v0) for k in range(n + 1)] + [(g(k), v1) for k in range(n + 1)], smooth=True); s.c = c
        return s
    def grid(s, nu, nv, f, uv=None, smooth=True, close=False):
        V = [f(i / nu, j / nv) for i in range(nu + 1) for j in range(nv + 1)]; W = nv + 1; F = [(i * W + j, (i + 1) * W + j, (i + 1) * W + j + 1, i * W + j + 1) for i in range(nu) for j in range(nv)]
        return s.add(V, F, None if uv is None else [(uv[0] + (uv[2] - uv[0]) * i / nu, uv[1] + (uv[3] - uv[1]) * j / nv) for i in range(nu + 1) for j in range(nv + 1)], smooth)
    def ball(s, r, x=0, y=0, z=0, n=12, scale=(1, 1, 1), bend=None): return s.grid(n, max(4, n // 2), lambda u, v: (lambda d: tuple((x, y, z)[k] + d[k] * r * scale[k] * (bend(d) if bend else 1) for k in range(3)))((cos(u * TAU) * sin(v * PI), sin(u * TAU) * sin(v * PI), -cos(v * PI))))
    def tube(s, P, r, n=8, cap=True):
        """A round bar along points."""
        P = [Vector(p) for p in P]; V, F = [], []; up = Vector((0, 0, 1)); T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]; a = T[0].cross(up); a = (a if a.length > .1 else T[0].cross(Vector((1, 0, 0)))).normalized(); rr = r if hasattr(r, '__len__') else [r] * len(P)
        for p, t, q in zip(P, T, rr): a = (a - t * a.dot(t)).normalized(); b = t.cross(a); V += [tuple(p + (a * cos(k / n * TAU) + b * sin(k / n * TAU)) * q) for k in range(n)]
        for i in range(len(P) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
        if cap:
            for e, d in ((0, 1), (len(P) - 1, -1)): c = len(V); V.append(tuple(P[e])); F += [((e * n + k, c, c, c) if 0 else ((e * n + (k + 1) % n, e * n + k, c, c) if d > 0 else (e * n + k, e * n + (k + 1) % n, c, c))) for k in range(n)]
        return s.add(V, F, smooth=True)
    def disc(s, r, x, y, z, n=20): return s.add([(x, y, z)] + [(x + r * cos(k / n * TAU), y + r * sin(k / n * TAU), z) for k in range(n)], [(0, 1 + k, 1 + (k + 1) % n, 1 + (k + 1) % n) for k in range(n)])
    def flat(s, x0, x1, z0, z1, y, uv): return s.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), uv) # a picture that looks to the street
H = Heap()
def ip(P, t):
    """Smooth value of a table [(place, value)] at t."""
    for (a, x), (b, y) in zip(P, P[1:]):
        if t <= b: k = (t - a) / max(1e-6, b - a); k = k * k * (3 - 2 * k) if len(P) > 2 else k; return x + (y - x) * k
    return P[-1][1]
# ---------------------------------------------------------------- goods. x: middle, y: front, z: what it stands on
INKS = ['#c8202a', '#0d4ea6', '#0f7a3c', '#f08a1c', '#f3d23b', '#5b2a86', '#f4f1ea', '#1a1a1c', '#19a0a8', '#7b1d1d', '#e8e2d2', '#d06a8a']
def carton(x, y, z, w, h, d, row='box', i=None, turn=0):
    with H.at(x, y, z, turn): H.use('satin', vary(pick(INKS) if row not in ('drug', 'book', 'book2') else '#f0eee8')); H.box(-w / 2, w / 2, 0, d, 0, h, .002, cell(row, i))
def tin(x, y, z, r=.037, h=.11, i=None, row='can'): H.use('foil', '#c4c6c8'); H.lathe([(0, .004), (r * .92, .003), (r, 0), (r, .004), (r, h - .004), (r, h), (r * .94, h - .001), (r * .92, h - .006), (0, h - .006)], x, y + r, z, 16, (cell(row, i), 3))
def jar(x, y, z, r=.036, h=.12, c=None, lid=None, i=None): H.use('bottle', vary(c or pick(['#a8321c', '#c8862a', '#5a6a24', '#d8b060', '#4a2414', '#c04a2a', '#e8d8a8']))); H.lathe([(r * .9, 0), (r, .008), (r, h * .2), (r, h * .66), (r * .98, h * .8), (r * .78, h * .87)], x, y + r, z, 16, (cell('can', i), 2)); H.use('foil', lid or pick(['#d8d8d8', '#c8a030', '#b02020', '#1f4f2a', '#f0f0ee'])); H.lathe([(r * .82, h * .87), (r * .84, h), (r * .8, h * 1.005), (0, h * 1.005)], x, y + r, z, 16)
SHAPE = dict(wine=[(.032, 0), (.037, .004), (.037, .055), (.037, .13), (.037, .19), (.0355, .206), (.026, .226), (.0155, .245), (.0145, .29), (.0162, .292), (.0162, .302), (.013, .303), (0, .303)], burgundy=[(.036, 0), (.041, .004), (.041, .05), (.041, .115), (.041, .15), (.036, .18), (.024, .215), (.0155, .245), (.0145, .29), (.0162, .292), (.0162, .302), (0, .303)], beer=[(.028, 0), (.0305, .004), (.0305, .035), (.0305, .1), (.0305, .125), (.026, .155), (.0155, .185), (.0135, .222), (.0145, .224), (.0145, .23), (0, .231)], spirit=[(.04, 0), (.043, .004), (.043, .03), (.043, .15), (.043, .19), (.034, .212), (.0165, .226), (.0155, .262), (.019, .264), (.019, .294), (0, .295)], soda=[(.028, 0), (.033, .01), (.031, .06), (.0325, .075), (.0325, .15), (.031, .17), (.022, .2), (.013, .214), (.013, .222), (.0155, .223), (.0155, .24), (0, .24)], oil=[(.036, 0), (.038, .005), (.038, .03), (.038, .16), (.036, .2), (.022, .235), (.0145, .25), (.0145, .285), (.018, .286), (.018, .31), (0, .31)], soap=[(.045, 0), (.05, .008), (.05, .03), (.05, .16), (.046, .19), (.03, .215), (.016, .225), (.022, .226), (.022, .262), (0, .262)], lotion=[(.026, 0), (.03, .005), (.03, .02), (.03, .13), (.028, .148), (.012, .156), (.012, .17), (.02, .171), (.02, .186), (.005, .187), (.005, .205), (0, .205)])
GLASSES = dict(wine=['#0e1a10', '#0c150e', '#10140c', '#1a2410'], burgundy=['#12200f', '#26300f', '#0c120c'], beer=['#3a1a08', '#0f2a14', '#2a1206'], spirit=['#7a3a10', '#c8c8c0', '#9a5a1a', '#d8d8d4', '#4a2008', '#1a3a5a', '#8a1a1a'], soda=['#7a1408', '#c86a10', '#2a7a2a', '#1a0a06', '#d8a020', '#c8d8dc'], oil=['#7a7a14', '#a88a1a', '#4a5a14'], soap=['#1f6fd0', '#e8702a', '#f0d030', '#e8e8e8', '#2a9a5a', '#d02a3a', '#7a4ac0'], lotion=['#f0ece4', '#e8c8c8', '#c8dce0', '#2a2a2c', '#e0d0b0'])
def bottle(x, y, z, kind='wine', c=None, i=None, cap=None, s=1, lie=0):
    P = SHAPE[kind]; r = max(p[0] for p in P); row = dict(wine='wine', burgundy='wine', spirit='wine', oil='can', soap='soap', lotion='drug', beer='can', soda='chips')[kind]; n = 14; q = next(k for k in range(1, len(P)) if P[k + 1][1] - P[k][1] > .04); up = [k for k in range(len(P)) if P[k][1] > P[-1][1] * .86][0]
    with H.at(x, y + r * s, z, 0, s, -PI / 2 if lie else 0): H.use('bottle' if kind not in ('soap', 'lotion') else 'gloss', vary(c or pick(GLASSES[kind]), .1)); H.lathe(P[:up + 1], n=n, label=(cell(row, i), q)); H.use('foil' if kind in ('wine', 'burgundy', 'beer') else 'satin', cap or pick(['#5a1018', '#1a1a1a', '#c8a030', '#0f2a4a', '#d8d8d8', '#7a7a7a'] if kind != 'soap' else ['#ffffff', '#d02a2a', '#1f4fa0'])); H.lathe([(a * 1.03, b) for a, b in P[up:]], n=n)
def bag(x, y, z, w=.17, h=.24, d=.07, row='chips', i=None, turn=0):
    u = cell(row, i)
    with H.at(x, y + d / 2, z, turn): t = lambda a, b: d * .5 * (max(0, 1 - (2 * a - 1) ** 4) * max(0, 1 - (2 * b - 1) ** 6)) ** .55 * (1 + .08 * sin(9 * a + 5 * b)); c = H.use('foil', '#ffffff'); H.grid(8, 8, lambda a, b: ((a - .5) * w * (1 - .1 * (1 - abs(2 * b - 1)) ** 2 * abs(2 * a - 1)), -t(a, b), b * h), u); H.use('foil', '#a8a8aa'); H.grid(6, 6, lambda a, b: ((.5 - a) * w, t(a, b), b * h))
KINDS_H = dict(box=(.17, .19, .27, .05), dry=(.1, .13, .19, .06), can=(.075, .075, .11, .075), jar=(.075, .075, .13, .075), chips=(.16, .18, .24, .08), drug=(.06, .1, .11, .05), drugs=(.08, .13, .06, .05), lotion=(.062, .062, .21, .06), soap=(.105, .105, .27, .1), wine=(.08, .08, .305, .08), spirit=(.09, .09, .3, .09), soda=(.068, .068, .24, .07), oil=(.08, .08, .31, .08), beer=(.064, .064, .235, .065), milk=(.09, .095, .235, .09), roll=(.12, .24, .26, .12), book=(.13, .16, .22, .03))
def one(kind, x, y, z, w, h, i):
    if kind in ('box', 'dry', 'drug', 'drugs'): carton(x, y, z, w, h, .06, 'drug' if kind == 'drugs' else kind, i)
    elif kind == 'can': tin(x, y, z, .036, h, i)
    elif kind == 'jar': jar(x, y, z, .036, h, None, None, i)
    elif kind == 'chips': bag(x, y, z, w * .97, h, .07, 'chips', i)
    elif kind == 'milk': H.use('satin', '#f2f2ee'); H.box(x - w / 2, x + w / 2, y, y + .09, z, z + h * .8, .003, cell('drug', i)); H.add([(x - w / 2, y, z + h * .8), (x + w / 2, y, z + h * .8), (x + w / 2, y + .045, z + h * .97), (x - w / 2, y + .045, z + h * .97), (x - w / 2, y + .045, z + h), (x + w / 2, y + .045, z + h)], [(0, 1, 2, 3), (3, 2, 5, 4)])
    elif kind == 'roll': H.use('matte', '#f4f4f2'); H.lathe([(.055, 0), (.058, .01), (.058, h - .01), (.05, h), (.02, h), (.02, h - .02)], x, y + .06, z, 14, (cell('soap', i), 1))
    elif kind == 'book': carton(x, y, z, w, h, .025, 'book', i)
    else: bottle(x, y, z, kind, i=i)
def goods(x0, x1, y, z, h, kinds, deep=1, tidy=.94, gap=.004, tone=1):
    """A shelf as it is filled in a shop: one thing next to the same thing three, four times, then the next one; here and there one is missing."""
    x = x0
    while x < x1 - .05:
        k = pick(kinds); a, b, hh, d = KINDS_H[k]; w = span(a, b); hh = min(h * .94, hh * span(.86, 1.12)); i = R.randrange(CELLS); n = R.randrange(2, 6); st = R.getstate(); col = R.random()
        if x + w > x1: w = x1 - x
        for q in range(n):
            if x + w > x1 + .001: break
            for j in range(deep if R.random() < tidy else 0): S0 = R.getstate(); R.seed(col); one(k, x + w / 2, y + .012 + j * (d + .01) + col * .01, z, w - gap, hh, i); R.setstate(S0)
            x += w + gap
def strip(x0, x1, y, z, c='#f4f2ea', h=.035, tags=.13): # edge of a shelf with its price tags
    H.use('satin', c); H.box(x0, x1, y - .012, y, z - h, z); x = x0 + .05
    while x < x1 - .06: H.use('satin', pick(['#ffffff', '#ffffff', '#ffe34a'])); H.box(x, x + .05, y - .015, y - .011, z - h + .004, z - .004); H.use('satin', '#2a2a2a'); H.box(x + .006, x + .034, y - .0165, y - .014, z - h * .6, z - h * .3); x += tags * span(.7, 1.6)
def rack(x0, x1, y, z0, z1, n, kinds, deep=.32, frame='#e8e8e4', back='#dcdcd6', tags=True, fill=2, lit=0, kindsets=None):
    """Shelving against a wall, open to the front at y."""
    H.use('satin', frame); [H.box(x, x + .025, y, y + deep, z0, z1, .003) for x in (x0, x1 - .025)]; H.use('satin', back); H.box(x0, x1, y + deep, y + deep + .02, z0, z1); s = (z1 - z0) / n
    for k in range(n):
        z = z0 + s * k; H.use('satin', frame); H.box(x0, x1, y, y + deep, z, z + .022, .003)
        if tags: strip(x0 + .025, x1 - .025, y, z + .024)
        if lit: H.use('glow', '#fff0d8', lit); H.box(x0 + .03, x1 - .03, y + .02, y + .035, z + s - .012, z + s - .004)
        goods(x0 + .03, x1 - .03, y + .01, z + .024, s - .05, (kindsets[k % len(kindsets)] if kindsets else kinds), fill)
    H.use('satin', frame); H.box(x0, x1, y, y + deep, z1 - .02, z1, .003)
# ---------------------------------------------------------------- cloth
def garment(x, y, z, L=1.0, c='#22252c', kind='cloth', sh=.2, waist=.21, hem=.26, deep=.065, sleeve=.58, turn=0, fold=1.0, front='lapel', inner='#e8e6e0', hanger=True):
    """Something on a hanger: hangs down from z. front: lapel, zip, shirt, plain."""
    ph = R.random() * 9; c = lin(c)
    with H.at(x, y, z, turn):
        if hanger: H.use('chrome', '#d8d8dc'); H.tube([(0, 0, .02), (0, 0, .07), (.018, 0, .1), (0, 0, .125), (-.018, 0, .105)], .0022, 5, False)
        H.use(kind, c); W = lambda t: ip([(0, hem), (.42, waist), (.74, (waist + sh) / 2 + .012), (.9, sh), (.965, sh * .62), (1, .055)], t); D = lambda t: ip([(0, deep * 1.05), (.5, deep * .8), (.85, deep), (1, deep * .62)], t)
        def f(u, t):
            a = u * TAU; q = cos(a), sin(a); g = lambda v: math.copysign(abs(v) ** .74, v); w = fold * ((1 - t) ** 1.4 * .016 * sin(5 * a + ph + 2 * t) + .004 * sin(11 * a + ph * 2 + 9 * t) + .006 * sin(26 * t + 3 * a + ph) * math.exp(-((t - .55) / .25) ** 2)); return (g(q[0]) * (W(t) + w), g(q[1]) * (D(t) + w * 1.2), -L * (1 - t) - .012 * abs(q[0]) * (t > .8))
        H.grid(36, 22, f)
        if sleeve:
            for s in (-1, 1): b = span(-.02, .03); H.tube([(s * (sh - .05), 0, -.045), (s * (sh + .012), 0, -.12), (s * (sh + .042), -.012 + b * .3, -.3 * sleeve / .58), (s * (sh + .036), -.03 + b, -.46 * sleeve / .58), (s * (sh + .018), -.034 + b, -sleeve - .02)], [.05, .068, .062, .054, .046], 12)
        yf = lambda t: -D(t) - .004
        if front == 'lapel': # open collar over a shirt, lapels, buttons
            H.use('cloth', inner); H.add([(-.045, yf(1), -.01), (.045, yf(1), -.01), (0, yf(.75) - .002, -.3 * L)], [(0, 2, 1, 1)]); H.use(kind, shade(c, .82))
            for s in (-1, 1): H.add([(s * .05, yf(1) + .004, .012), (s * .012, yf(.7) - .012, -.32 * L), (s * .085, yf(.8) - .008, -.17 * L), (s * .1, yf(.86) - .004, -.1 * L), (s * .062, yf(.9) - .01, -.085 * L)], [(0, 1, 2, 4) if s < 0 else (4, 2, 1, 0), (4, 2, 3, 3) if s < 0 else (3, 2, 4, 4)])
            H.use('gloss', '#15120f'); [H.ball(.009, .03 * q, yf(.6 - k * .13) - .004, -L * (.4 + k * .13), 8, (1, .4, 1)) for k in range(3) for q in (-1, 1)]
        elif front == 'zip': H.use('steel', '#9a9a9c'); H.box(-.004, .004, yf(.8) - .006, yf(.8) + .004, -L * .97, -.05); H.use(kind, shade(c, .8)); H.tube([(-.07, -.03, 0), (-.06, -.055, -.03), (0, -.075, -.055), (.06, -.055, -.03), (.07, -.03, 0)], .018, 8)
        elif front == 'shirt': H.use('cloth', shade(c, .9)); H.box(-.014, .014, yf(.8) - .004, yf(.8) + .006, -L * .98, -.05); [H.add([(s * .006, yf(1) - .008, -.045), (s * .062, yf(1) - .004, -.05), (s * .05, yf(1) + .02, .012), (s * .01, yf(1) + .004, .006)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)]) for s in (-1, 1)]; H.use('gloss', '#f0eee8'); [H.ball(.005, 0, yf(.8) - .006, -.1 - k * .1, 6, (1, .4, 1)) for k in range(int(L * 9))]
CLOTHS = ['#16171a', '#1c2230', '#8d6d49', '#4a4038', '#6a675f', '#5a2327', '#b9ad98', '#33433a', '#3d5a80', '#c9bda6', '#7a3a35', '#d8d4ca', '#2f3f55', '#8a8d92', '#a07b52']
def rail(x0, x1, y, z=1.5, step=.055, cs=CLOTHS, L=(.75, 1.1), foot=True, side=True, legs='#c8c8cc'):
    """A rail full of clothes, seen from the side of the sleeves (side) or with some turned to the front."""
    H.use('chrome', legs); H.tube([(x0, y, z), (x1, y, z)], .013, 8)
    if foot: [(H.tube([(x, y, 0), (x, y, z)], .013, 8), H.tube([(x, y - .26, .03), (x, y + .26, .03)], .012, 8)) for x in (x0 + .02, x1 - .02)]
    x = x0 + .07
    while x < x1 - .06:
        c, l = pick(cs), span(*L); n = R.randrange(2, 6)
        for _ in range(n):
            if x > x1 - .06: break
            garment(x, y, z - .11, l, vary(c, .06), pick(['cloth', 'cloth', 'knit', 'down']), sh=.2, deep=span(.02, .032), sleeve=min(l * .7, .58), turn=PI / 2 + span(-.16, .16), fold=.5, front='plain'); x += step * span(.8, 1.3)
def folded(x, y, z, n=4, w=.3, d=.32, cs=None, kind='knit'):
    for k in range(n): h = span(.032, .05); H.use(kind, vary(pick(cs or CLOTHS), .08)); dx, dy = span(-.006, .006), span(-.008, .008); H.box(x - w / 2 + dx, x + w / 2 + dx, y + dy, y + d + dy, z, z + h * .98, .016); z += h
    return z
def shoe(x, y, z, c='#2a1a12', kind='low', turn=0, sole='#1a1412', s=1):
    """One shoe, its toe to -y before it is turned. kind: low, boot, sneaker, heel."""
    T = [(0, .012, .024), (.05, .036, .036), (.18, .046, .048), (.4, .043, .074), (.58, .038, .1 if kind != 'heel' else .07), (.75, .036, .112 if kind != 'heel' else .075), (.92, .032, .105 if kind != 'heel' else .085), (1, .018, .07)]; L = .28; lift = (lambda t: .0 if kind != 'heel' else max(0, t - .3) ** 1.4 * .13)
    with H.at(x, y, z, turn, s):
        w = lambda t: ip([(a, b) for a, b, _ in T], t); h = lambda t: ip([(a, b) for a, _, b in T], t); H.use('leather' if kind != 'sneaker' else 'satin', c); H.grid(18, 10, lambda t, v: (cos(v * PI) * w(t), -L / 2 + t * L, lift(t) + .014 + sin(v * PI) ** .8 * h(t))); H.use('satin', sole); H.grid(18, 8, lambda t, v: (cos(v * TAU) * w(t) * 1.07, -L / 2 + t * L, lift(t) + (.012 if kind != 'sneaker' else .018) * (1 + sin(v * TAU))))
        if kind == 'heel': H.tube([(0, L * .4, 0), (0, L * .42, lift(.92))], [.005, .014], 8)
        elif kind != 'sneaker': H.box(-.028, .028, L * .2, L * .47, 0, .02, .004)
        if kind == 'boot': H.use('leather', c); H.tube([(0, L * .3, .08), (0, L * .32, .14), (0, L * .31, .22), (0, L * .3, .3)], [.048, .042, .05, .054], 14, False)
        if kind == 'sneaker': H.use('matte', '#f4f4f2'); [H.box(-.018, .018, -L * .16 + k * .026, -L * .16 + k * .026 + .006, .07 + k * .013, .078 + k * .013) for k in range(4)]
def handbag(x, y, z, w=.28, h=.2, d=.11, c='#5b3a24', turn=0): 
    with H.at(x, y, z, turn): H.use('leather', c); H.box(-w / 2, w / 2, 0, d, 0, h, .02); H.box(-w / 2 + .004, w / 2 - .004, -.006, .02, h * .42, h, .006); H.use('foil', '#d8b050'); H.box(-.018, .018, -.012, -.004, h * .4, h * .52, .003); H.use('leather', shade(c, .8)); H.tube([(-w * .3, d / 2, h - .01), (-w * .28, d / 2, h + .09), (-w * .1, d / 2, h + .15), (w * .1, d / 2, h + .15), (w * .28, d / 2, h + .09), (w * .3, d / 2, h - .01)], .006, 7)
def person(name, x, y, turn=0, cols=None, z=0, scale=1, dummy=None):
    """Somebody of the walk mode (figures.mjs). turn: 0 looks at the street. dummy: colour of a dressed dummy."""
    j = json.load(open(f'{FIG}/{name}.json')); V = np.array(j['pos']).reshape(-1, 3); F = np.array(j['idx']).reshape(-1, 3); m = np.array(j['mat']); C = cols or ['#c0967e', '#241b16', '#1c1e22', '#24262b', '#141212', '#0c0b0b', '#5a2327', '#e2ded6']; K = ['skin', 'hair', 'cloth', 'cloth', 'leather', 'satin', 'knit', 'cloth', 'gloss', 'gloss']; fm = m[F[:, 0]]
    if dummy: C = [dummy, dummy, *C[2:]]; K = ['satin', 'satin', *K[2:]]
    if 'puffer' in name: K = [*K[:2], 'down', *K[3:]]
    with H.at(x, y, z, turn - PI / 2, scale): # bodies look along +x
        for k in range(8 if dummy else 10): # no telephone, no eyes, no glasses for a dummy
            f = F[fm == k]
            if len(f): u, i = np.unique(f, return_inverse=True); i = i.reshape(-1, 3); H.use(K[k], C[k] if k < len(C) else '#15110f'); H.add(V[u], np.concatenate([i, i[:, 2:]], 1), smooth=True)
def dummy(name, x, y, turn=0, cols=None, c='#e8e6e2', foot=True, z=0): # a stand of glass or steel under it
    person(name, x, y, turn, cols, z + .012, 1, c)
    if foot: H.use('chrome', '#c8cacc'); H.lathe([(.17, 0), (.17, .006), (.16, .012), (0, .012)], x, y, z, 28)
# ---------------------------------------------------------------- to eat
CRUST = ['#b8722e', '#c98a42', '#a8622a', '#d09a52']
def loaf(x, y, z, L=.26, r=.055, c=None, cuts=4, turn=0):
    with H.at(x, y, z + r * .8, turn): H.use('food', vary(c or pick(CRUST))); H.grid(18, 10, lambda u, v: ((u - .5) * L, cos(v * TAU) * r * sin(PI * min(1, max(0, .06 + u * .88))) ** .42 * 1.05, sin(v * TAU) * r * .82 * sin(PI * min(1, max(0, .06 + u * .88))) ** .42)); H.use('food', '#ecd8ae'); [H.at(-L * .36 + L * .72 * k / max(1, cuts - 1), 0, r * .74, .8).box(-.004, .004, -r * .7, r * .7, 0, .008, .002).__exit__() for k in range(cuts)]
def baguette(x, y, z, L=.6, up=False, c=None):
    with H.at(x, y, z, 0, None, 0, -PI / 2 if up else 0): H.use('food', vary(c or '#c08440')); H.tube([((k / 12 - .5) * L + (L / 2 if up else 0), .006 * sin(k * 2), .03) for k in range(13)], [.012 + .02 * sin(PI * min(1, k / 12 * .96 + .02)) ** .4 for k in range(13)], 10)
def croissant(x, y, z, s=1, turn=0, c=None): c = vary(c or '#c07c34'); [(H.use('food', shade(c, .85 + .3 * (k % 2))), H.at(x, y, z, turn, s), H.ball(.035 * (1 - abs(k - 4) / 6.4), sin((k - 4) * .34) * .075, -cos((k - 4) * .34) * .06 + .05, .028 * (1 - abs(k - 4) / 7), 10, (.62, 1, .95)), H.__exit__()) for k in range(9)]
def donut(x, y, z, c=None, s=1): H.use('food', '#c08a4a'); f = lambda q, k: H.grid(16, 8, lambda u, v: (x + (.032 + .017 * cos(v * PI * k + q)) * s * cos(u * TAU), y + (.032 + .017 * cos(v * PI * k + q)) * s * sin(u * TAU), z + (.017 + .017 * sin(v * PI * k + q)) * s)); f(0, 2); H.use('gloss', c or pick(['#e87a9a', '#4a2214', '#f4ead8', '#e8b04a'])); H.grid(16, 6, lambda u, v: (x + (.032 + .0185 * cos(v * PI)) * s * cos(u * TAU), y + (.032 + .0185 * cos(v * PI)) * s * sin(u * TAU), z + (.0175 + .019 * sin(v * PI)) * s))
def cake(x, y, z, r=.1, h=.09, c=None, top=None, stand=.0, tiers=1):
    if stand: H.use('gloss', '#f4f2ee'); H.lathe([(.055, 0), (.05, .006), (.014, .02), (.012, stand - .012), (r * .5, stand - .008), (r * 1.2, stand - .004), (r * 1.22, stand + .004), (0, stand)], x, y, z, 28); z += stand
    c = lin(c or pick(['#f4ece0', '#4a2414', '#f0c8d0', '#f4e4b8', '#e8d8c0', '#cfe0d0', '#7a1f24']))
    for t in range(tiers):
        H.use('satin', c); H.lathe([(r, 0), (r, h - .012), (r - .006, h - .003), (r - .014, h), (0, h)], x, y, z, 32); H.use('satin', shade(c, 1.08)); n = int(r * 90); [H.ball(.011, x + (r - .012) * cos(k / n * TAU), y + (r - .012) * sin(k / n * TAU), z + h + .005, 8, (1, 1, 1.1)) for k in range(n)]; [H.ball(.009, x + r * cos(k / n * TAU), y + r * sin(k / n * TAU), z + .006, 6) for k in range(n)]
        if t == tiers - 1: q = top or pick(['berry', 'cherry', 'choc', 'none']); H.use('gloss' if q != 'choc' else 'food', dict(berry='#b81c24', cherry='#8a0f1c', choc='#2a140c', none='#f4ece0')[q]); m = 7 if q == 'cherry' else 12; [H.ball(.014, x + r * .62 * cos(k / m * TAU), y + r * .62 * sin(k / m * TAU), z + h + .014, 8, (1, 1, 1.15)) for k in range(m)] if q != 'none' else 0
        z += h; r *= .68
def cupcake(x, y, z, c=None): H.use('satin', pick(['#e8d0c0', '#c8322a', '#f4f0ea', '#3a2216'])); H.lathe([(.022, 0), (.032, .034), (.034, .036)], x, y, z, 14); H.use('satin', c or pick(['#f4e8dc', '#f0b8c8', '#5a2c18', '#f4e0a0', '#b8d8c8'])); H.lathe([(.034, .034), (.037, .044), (.03, .054), (.031, .058), (.02, .07), (.02, .073), (.004, .09), (0, .09)], x, y, z, 14); H.use('gloss', '#b01820'); H.ball(.007, x, y, z + .092, 6)
def tray(x0, x1, y0, y1, z, kind, c=None):
    """A tray in a case, filled in rows."""
    H.use('steel', '#c8c8c8') if kind not in ('cakes', 'tarts') else H.use('satin', '#f4f2ee'); H.box(x0, x1, y0, y1, z, z + .012, .004); z += .012; sx, sy = dict(croissant=(.125, .1), donut=(.105, .1), cupcake=(.085, .085), cookie=(.095, .09), roll=(.1, .09), tart=(.095, .095), eclair=(.06, .16), slice=(.08, .13), loaf=(.13, .3), macaron=(.05, .055), meat=(.17, .22), salad=(.2, .2), sandwich=(.13, .13), pizza=(.4, .4))[kind]; nx, ny = max(1, int((x1 - x0 - .02) / sx)), max(1, int((y1 - y0 - .02) / sy)); col = c or pick(CRUST)
    for i in range(nx):
        for j in range(ny):
            if R.random() < .05: continue
            x, y = x0 + .01 + (i + .5) * (x1 - x0 - .02) / nx + span(-.006, .006), y0 + .01 + (j + .5) * (y1 - y0 - .02) / ny + span(-.006, .006)
            if kind == 'croissant': croissant(x, y - .03, z, .9, span(-.3, .3), col)
            elif kind == 'donut': donut(x, y, z, c)
            elif kind == 'cupcake': cupcake(x, y, z, c)
            elif kind == 'cookie': H.use('food', vary(c or '#b8803e')); H.lathe([(.034, 0), (.042, .006), (.036, .012), (0, .014)], x, y, z + (j % 2) * .004, 14); H.use('food', '#2a140c'); [H.ball(.006, x + span(-.026, .026), y + span(-.026, .026), z + .013, 5) for _ in range(5)]
            elif kind == 'roll': H.use('food', vary(col)); H.ball(.044, x, y, z + .026, 12, (1, .92, .72))
            elif kind == 'tart': H.use('food', '#c08a48'); H.lathe([(.03, 0), (.04, .02), (.036, .02), (.034, .014), (0, .014)], x, y, z, 14); H.use('gloss', c or pick(['#c02028', '#3a1a4a', '#e8b030', '#7a9a2a'])); [H.ball(.011, x + .021 * cos(a * 1.05), y + .021 * sin(a * 1.05), z + .022, 6) for a in range(6)]; H.ball(.011, x, y, z + .025, 6)
            elif kind == 'eclair': H.use('food', '#b8783a'); H.ball(.026, x, y, z + .02, 10, (.9, 2.4, .8)); H.use('gloss', pick(['#3a1a0e', '#f4ead8', '#c8602a'])); H.ball(.024, x, y, z + .027, 10, (.85, 2.3, .7))
            elif kind == 'slice': H.use('food', pick(['#f0dcb0', '#5a2c18', '#e8b8a0'])); H.box(x - .028, x + .028, y - .055, y + .05, z, z + .06, .004); H.use('satin', pick(['#f8f0e4', '#4a1f10', '#f0b8c4'])); H.box(x - .029, x + .029, y - .056, y + .051, z + .056, z + .072, .006); H.box(x - .0285, x + .0285, y - .0555, y + .05, z + .026, z + .034, .002)
            elif kind == 'loaf': loaf(x, y, z, .27, .055, None, 4, PI / 2 + span(-.1, .1))
            elif kind == 'macaron': H.use('food', vary(c or pick(['#e8a0b0', '#a8c880', '#e8c860', '#c89ad0', '#8a4a2a', '#f0e0c8']))); H.ball(.022, x, y, z + .02, 10, (1, 1, .8))
            elif kind == 'meat': H.use('food', vary(pick(['#a83a2a', '#c87060', '#e0a090', '#7a2a20', '#d8b870', '#ecd9a0']))); H.ball(.075, x, y, z + .045, 12, (1, 1.2, .72))
            elif kind == 'salad': H.use('gloss', '#f4f4f2'); H.box(x - sx * .47, x + sx * .47, y - sy * .46, y + sy * .46, z, z + .05, .008); q = pick([['#5a9a32', '#a8c84a', '#c83a2a'], ['#f0d890', '#e8c060'], ['#e8e0d0', '#f0b0a0', '#7aa84a'], ['#b83a24', '#e07a3a'], ['#3a2a1a', '#6a4a2a']]); [(H.use('food', vary(pick(q))), H.ball(span(.012, .022), x + span(-.08, .08), y + span(-.078, .078), z + .05 + span(0, .012), 6)) for _ in range(46)]
            elif kind == 'sandwich': H.use('food', '#d8b070'); H.box(x - .055, x + .055, y - .05, y + .05, z, z + .022, .01); H.use('food', pick(['#5a9a32', '#c84a3a', '#e8c040'])); H.box(x - .058, x + .058, y - .053, y + .05, z + .022, z + .04, .006); H.use('food', '#d8a860'); H.box(x - .055, x + .055, y - .05, y + .05, z + .04, z + .068, .012)
            elif kind == 'pizza': pizza(x, y, z, .185)
def pizza(x, y, z, r=.2):
    H.use('steel', '#8a8a8a'); H.lathe([(r * 1.08, 0), (r * 1.1, .006), (0, .006)], x, y, z, 28); H.use('food', '#c98a3e'); H.lathe([(r, .006), (r * 1.01, .018), (r * .95, .026), (r * .9, .018), (0, .017)], x, y, z, 28); H.use('food', pick(['#d8922e', '#c8501e', '#e0b050'])); H.lathe([(r * .9, .019), (0, .021)], x, y, z, 28); k = R.random()
    H.use('food', '#f4dca0'); [H.ball(span(.012, .03), x + a * cos(b), y + a * sin(b), z + .02, 6, (1, 1, .22)) for a, b in ((span(0, r * .8), span(0, TAU)) for _ in range(22))]; H.use('gloss', '#a8241a' if k < .6 else '#4a8a2a'); [H.ball(.017, x + a * cos(b), y + a * sin(b), z + .023, 8, (1, 1, .25)) for a, b in ((span(.02, r * .8), span(0, TAU)) for _ in range(14))]
def fruit(x0, x1, y, z, d, kinds=None, slope=.5, h=.16):
    """A slanted box of fruit."""
    F = [('#b8231e', .036, 1), ('#e8871e', .037, 1), ('#e8c22a', .034, 1.1), ('#7a9a2e', .036, 1), ('#5a8a34', .05, .8), ('#5a2a44', .03, 1.2), ('#c9a470', .034, .9), ('#d83a2a', .04, .85), ('#f0d040', .03, 1.9)]; c, r, sq = pick(F)
    H.use('wood', '#a87a46'); H.box(x0, x1, y, y + .015, z, z + h * .5); H.box(x0, x0 + .015, y, y + d, z, z + h * .5); H.box(x1 - .015, x1, y, y + d, z, z + h * .5); nx, ny = int((x1 - x0 - .03) / (r * 1.9)), int(d / (r * 1.8))
    for j in range(ny):
        for i in range(nx): H.use('gloss' if sq < 1.1 else 'satin', vary(c, .16)); H.ball(r, x0 + .015 + r + (i + (j % 2) * .4) * (x1 - x0 - .03 - 2 * r) / max(1, nx - 1), y + .015 + r + j * r * 1.8, z + h * .35 + j * r * 1.8 * slope + span(0, .012), 10, (1, 1, sq if sq < 1.5 else .8))
    H.use('satin', '#ffffff'); H.at((x0 + x1) / 2, y - .006, z + h * .24); H.box(-.05, .05, -.003, 0, -.035, .035); H.use('satin', '#1a1a1a'); H.box(-.03, .02, -.005, -.002, -.016, .018); H.__exit__()
# ---------------------------------------------------------------- green
def leaf(x, y, z, L, w, a, up, c, droop=.8): # a blade that bends down
    n = 7; P = [(L * (k / n) * cos(up - droop * (k / n) ** 1.6), L * (k / n) * sin(up - droop * (k / n) ** 1.6)) for k in range(n + 1)]; V, F = [], []
    for k, (r, h) in enumerate(P): q = w * sin(PI * min(.97, .06 + (k / n) ** .8 * .94)); V += [(x + r * cos(a) - q * sin(a), y + r * sin(a) + q * cos(a), z + h + q * .3), (x + r * cos(a), y + r * sin(a), z + h), (x + r * cos(a) + q * sin(a), y + r * sin(a) - q * cos(a), z + h + q * .3)]
    for k in range(n): F += [(3 * k, 3 * k + 1, 3 * k + 4, 3 * k + 3), (3 * k + 1, 3 * k + 2, 3 * k + 5, 3 * k + 4)]
    H.use('leaf', vary(c, .2)).add(V, F, smooth=True)
def pot(x, y, z, r=.12, h=.2, c=None): H.use('matte', c or pick(['#c8c4bc', '#a85a34', '#3a3c3e', '#e8e4dc', '#7a8a84'])); H.lathe([(r * .74, 0), (r, h), (r * .93, h), (r * .9, h - .02)], x, y, z, 24); H.use('food', '#241a12'); H.disc(r * .92, x, y, z + h - .018)
def plant(x, y, z, kind='fig', s=1, potted=True, c=None):
    if potted: pot(x, y, z, .13 * s, .22 * s, c); z += .2 * s
    if kind == 'fig':
        for k in range(3): a = k * 2.1 + span(0, 1); H.use('wood', '#5a4632'); t = [(x + .1 * s * cos(a) * q, y + .1 * s * sin(a) * q, z + 1.05 * s * q * span(.92, 1)) for q in (0, .3, .6, 1)]; H.tube(t, .009, 6); [leaf(*[t[min(3, int(q * 3))][i] + (t[min(3, int(q * 3) + 1)][i] - t[min(3, int(q * 3))][i]) * ((q * 3) % 1) for i in range(3)], span(.2, .3) * s, .075 * s, j * 2.4 + a, span(.3, 1.1), '#2f5a26', .9) for j, q in enumerate(np.linspace(.3, 1, 11))]
    elif kind == 'snake': [leaf(x + span(-.05, .05) * s, y + span(-.05, .05) * s, z, span(.45, .8) * s, .032 * s, span(0, TAU), 1.5, pick(['#4a6a34', '#2f4f2a', '#8a9a4a']), .12) for _ in range(13)]
    elif kind == 'fern': [leaf(x, y, z, span(.3, .46) * s, .03 * s, k * 2.4, span(.7, 1.35), '#4a7a2c', 1.7) for k in range(34)]
    elif kind == 'palm': [leaf(x, y, z + .3 * s, span(.6, .95) * s, .04 * s, k * 2.4, span(.8, 1.4), '#3a6a2a', 1.3) for k in range(26)]; H.use('wood', '#6a5238').tube([(x, y, z), (x + .01, y, z + .32 * s)], .02 * s)
    elif kind == 'succulent': [leaf(x, y, z, .07 * s, .018 * s, k * 2.4, .3 + 1.1 * k / 18, '#7a9a7a', -.2) for k in range(18)]
def flower(x, y, z, kind, c, s=1):
    if kind == 'rose': H.use('satin', vary(c)); H.ball(.026 * s, x, y, z, 9, (1, 1, .95), lambda d: 1 + .1 * sin(5 * math.atan2(d[1], d[0]) + 9 * d[2])); H.use('satin', shade(c, .7)); H.ball(.013 * s, x, y, z + .017 * s, 6, (1, 1, .8))
    elif kind == 'daisy': H.use('satin', vary(c)); [H.at(x, y, z, k / 11 * TAU, s).add([(0, 0, 0), (.02, .008, .004), (.036, 0, .002), (.02, -.008, .004)], [(0, 3, 2, 1)]).__exit__() for k in range(11)]; H.use('food', '#d8a020'); H.ball(.009 * s, x, y, z + .003, 7, (1, 1, .6))
    elif kind == 'tulip': H.use('satin', vary(c)); H.lathe([(.006, -.02), (.02, -.004), (.021, .012), (.015, .034), (.009, .03), (0, .01)], x, y, z, 9)
    elif kind == 'hydrangea': [(H.use('satin', vary(c, .2)), H.ball(.014 * s, x + d[0] * .055 * s, y + d[1] * .055 * s, z + d[2] * .045 * s, 5)) for d in (Vector((R.gauss(0, 1), R.gauss(0, 1), abs(R.gauss(0, 1)))).normalized() for _ in range(34))]
    elif kind == 'spray': H.use('satin', c); [H.ball(.006 * s, x + R.gauss(0, .03) * s, y + R.gauss(0, .03) * s, z + R.gauss(0, .025) * s, 5) for _ in range(16)]
BLOOM = ['#c01828', '#f0b0c0', '#f8f4ec', '#f0c030', '#e87a2a', '#d84a8a', '#8a4ab0', '#f4e4c0', '#b8305a', '#e8d0e0']
def bouquet(x, y, z, r=.13, h=.42, cs=None, wrap=None, kind=None, n=22, tilt=0):
    """Stems in a cone of paper, a dome of heads on top with green between them, no two at the same height."""
    cs = cs or [pick(BLOOM)] * 2 + [pick(BLOOM)]; kind = kind or pick(['rose', 'rose', 'daisy', 'tulip', 'hydrangea'])
    with H.at(x, y, z, 0, None, tilt):
        if wrap: H.use('satin', wrap); H.grid(20, 5, lambda u, v: ((.028 + (r * 1.05 - .028) * v ** 1.3) * cos(u * TAU) * (1 + .05 * sin(7 * u * TAU) * v), (.028 + (r * 1.05 - .028) * v ** 1.3) * sin(u * TAU) * (1 + .05 * sin(7 * u * TAU) * v), h * (.02 + .82 * v) + .03 * v * sin(5 * u * TAU + 1)))
        else: H.use('leaf', '#4a6a2a'); [H.tube([(0, 0, 0), (r * .7 * cos(k), r * .7 * sin(k), h * .95)], .0025, 4, False) for k in range(9)]
        for k in range(n + 14): a, q = k * 2.4, math.sqrt((k + .5) / (n + 14)); leaf(r * q * .8 * cos(a), r * q * .8 * sin(a), h * .8, .13, .016, a, span(.5, 1.4), '#3f6a2c', .8) if k % 3 == 0 else 0
        for k in range(n if kind != 'hydrangea' else 7): m = n if kind != 'hydrangea' else 7; a, q = k * 2.4 + span(-.2, .2), math.sqrt((k + .4) / m); flower(r * q * cos(a), r * q * sin(a), h + r * .62 * (1 - q * q) + span(-.014, .02), kind if k % 5 else pick([kind, 'spray', 'daisy']), pick(cs), span(.88, 1.2))
        [flower(r * span(.2, 1.05) * cos(a), r * span(.2, 1.05) * sin(a), h + span(.02, .07), 'spray', '#f4f0e8') for a in range(5)]
def bucket(x, y, z, r=.13, h=.3, c=None): H.use('steel' if not c else 'satin', c or '#9a9ea0'); H.lathe([(r * .78, 0), (r * .99, h - .008), (r * 1.03, h), (r * .98, h), (r * .95, h - .01), (r * .9, h - .06), (0, h - .06)], x, y, z, 26)
# ---------------------------------------------------------------- lamps
WARM, NEUTRAL, COOL = '#ffe4c4', '#fff4e8', '#f6faff'
def pendant(x, y, z, kind='dome', c='#1c1c1e', s=1, top=3.2, power=14):
    H.use('satin', '#1a1a1a').tube([(x, y, z + .1 * s), (x, y, top)], .004, 5, False)
    if kind == 'dome': H.use('satin', c).lathe([(.17 * s, 0), (.165 * s, .035 * s), (.12 * s, .1 * s), (.05 * s, .14 * s), (.025 * s, .2 * s), (0, .2 * s)], x, y, z, 28); H.use('glow', WARM, power).lathe([(0, .02 * s), (.045 * s, .03 * s), (.05 * s, .06 * s), (.02 * s, .1 * s)], x, y, z, 14)
    elif kind == 'globe': H.use('glow', WARM, power * .3).ball(.11 * s, x, y, z + .11 * s, 20); H.use('foil', '#c8a050').lathe([(.035 * s, .2 * s), (.035 * s, .23 * s), (0, .24 * s)], x, y, z, 12)
    elif kind == 'bulb': H.use('glow', '#ffc070', power * .7).lathe([(0, 0), (.03 * s, .012 * s), (.04 * s, .045 * s), (.03 * s, .08 * s), (.015 * s, .11 * s)], x, y, z, 14); H.use('foil', '#b08a40').lathe([(.017 * s, .1 * s), (.017 * s, .15 * s), (0, .15 * s)], x, y, z, 10)
    elif kind == 'drum': H.use('glow', '#ffe0b8', power * .16).lathe([(.2 * s, 0), (.2 * s, .22 * s)], x, y, z, 28); H.use('glow', WARM, power * .35).disc(.19 * s, x, y, z + .01, 24)
    elif kind == 'paper': H.use('glow', '#ffe4c0', power * .14).ball(.24 * s, x, y, z + .22 * s, 22, (1, 1, .92), lambda d: 1 + .012 * sin(26 * d[2]))
def track(x0, x1, y, z, n, aim=-.4, c='#1a1a1a', power=30): # spots on a rail
    H.use('satin', c).box(x0, x1, y - .018, y + .018, z, z + .03)
    for k in range(n): x = x0 + (x1 - x0) * (k + .5) / n; H.at(x, y, z - .1, 0, None, aim); H.use('satin', c).lathe([(.032, -.06), (.036, .06), (.02, .08), (0, .08)], n=14); H.use('glow', WARM, power).disc(.028, 0, 0, -.056, 12); H.__exit__(); H.use('satin', c).tube([(x, y, z - .06), (x, y, z)], .006, 5)
def tube_light(x0, x1, y, z, c=COOL, power=9): H.use('satin', '#e8e8e8').box(x0, x1, y - .06, y + .06, z + .03, z + .07, .005); H.use('glow', c, power).tube([(x0 + .03, y, z), (x1 - .03, y, z)], .016, 8)
def picture(x0, x1, z0, z1, y, row='poster', i=None, frame=None, glow=0, kind='satin'):
    if frame: H.use('satin', frame).box(x0 - .02, x1 + .02, y, y + .02, z0 - .02, z1 + .02, .004)
    if glow: # a lit panel: the sheet of labels as light
        H.use('glow', '#ffffff', glow)
    else: H.use(kind, '#ffffff')
    H.flat(x0, x1, z0, z1, y - .003, cell(row, i))
def neon(P, c, r=.007, power=16, back=True): H.use('glow', c, power).tube(P, r, 7)
FONTS = '/mnt/skills/examples/canvas-design/canvas-fonts/'
def letters(t, x, y, z, size, c, font='WorkSans-Bold', kind='satin', glow=0, deep=.006): # words that stand upright and look to the street
    m = mat(c, .4, glow=glow) if glow else mat(c, .5); o = kit.text(t, FONTS + font + '.ttf', size, m, (x, y, z), deep=deep, bevel=0); return o
# ---------------------------------------------------------------- furniture
def table(x, y, w=.7, d=.7, h=.74, top='#5a3a22', cloth=None, base='#1c1c1e', round_=False, kind='wood'):
    if round_: H.use(kind, top).lathe([(0, h - .03), (w / 2, h - .03), (w / 2, h - .004), (w / 2 - .004, h), (0, h)], x, y, 0, 36)
    else: H.use(kind, top).box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, h - .035, h, .004)
    if cloth: # hangs down in soft folds
        H.use('cloth', cloth); H.box(x - w / 2 - .006, x + w / 2 + .006, y - d / 2 - .006, y + d / 2 + .006, h - .01, h + .004, .004); f = lambda u, v: (lambda a, q: (x + (w / 2 + .008 + .02 * v * (1 + sin(a * 9))) * max(-1, min(1, 1.42 * cos(a))), y + (d / 2 + .008 + .02 * v * (1 + sin(a * 9 + 1))) * max(-1, min(1, 1.42 * sin(a))), h - v * (.32 + .05 * abs(sin(2 * a)))))(u * TAU, v); H.grid(96, 5, f)
    H.use('satin', base); H.lathe([(.23, 0), (.23, .012), (.05, .03), (.032, .06), (.032, h - .05), (.09, h - .035)], x, y, 0, 24)
def chair(x, y, turn=0, kind='cafe', c='#2a1c14'):
    with H.at(x, y, 0, turn): # the back is at +y
        if kind == 'cafe': # bent wood
            H.use('satin', c); H.lathe([(0, .44), (.2, .44), (.205, .455), (.2, .47), (0, .465)], n=28); [H.tube([(sx * .15, sy * .15, .45), (sx * .19, sy * .19, 0)], [.014, .011], 7) for sx in (-1, 1) for sy in (-1, 1)]; H.tube([(-.17, .15, .44), (-.19, .2, .7), (-.15, .23, .88), (0, .25, .93), (.15, .23, .88), (.19, .2, .7), (.17, .15, .44)], .013, 8); H.tube([(-.1, .17, .45), (-.11, .21, .68), (0, .235, .8), (.11, .21, .68), (.1, .17, .45)], .01, 7)
        elif kind == 'wood': H.use('wood', c); H.box(-.21, .21, -.21, .2, .43, .46, .008); [H.box(sx * .19 - .018, sx * .19 + .018, sy * .18 - .018, sy * .18 + .018, 0, .44, .003) for sx in (-1, 1) for sy in (-1, 1)]; [H.box(sx * .19 - .018, sx * .19 + .018, .17, .205, .44, .9, .003) for sx in (-1, 1)]; [H.box(-.19, .19, .175, .2, z, z + .07, .003) for z in (.58, .7, .82)]
        elif kind == 'soft': H.use('leather', c); H.box(-.23, .23, -.23, .2, .36, .47, .035); H.box(-.23, .23, .14, .24, .42, .88, .04); H.use('wood', '#2a1c12'); [H.box(sx * .19 - .015, sx * .19 + .015, sy * .18 - .015, sy * .18 + .015, 0, .38, .002) for sx in (-1, 1) for sy in (-1, 1)]
        elif kind == 'shell': H.use('satin', c); H.grid(12, 12, lambda u, v: ((u - .5) * .44 * (1 - .1 * v), -.2 + .4 * min(1, v * 1.7) + .05 * max(0, v - .6), .45 + .02 * cos((u - .5) * 5) + max(0, v - .56) * .88 - .03 * cos((u - .5) * PI))); H.use('chrome', '#c8c8cc'); [H.tube([(sx * .12, sy * .1, .44), (sx * .2, sy * .2, 0)], .008, 6) for sx in (-1, 1) for sy in (-1, 1)]
        elif kind == 'stool': H.use('leather', c).lathe([(0, .74), (.165, .74), (.175, .765), (.165, .79), (0, .8)], n=26); H.use('chrome', '#b8b8bc').lathe([(.2, 0), (.2, .012), (.03, .035), (.024, .06), (.024, .74)], n=20); H.tube([(.15 * cos(k / 16 * TAU), .15 * sin(k / 16 * TAU), .28) for k in range(17)], .009, 6, False)
def wineglass(x, y, z, c=None, s=1): H.use('glass', '#f4f8fa'); H.lathe([(.034, 0), (.033, .003), (.004, .008), (.0035, .085), (.02, .1), (.038, .13), (.041, .155), (.034, .205)], x, y, z, 18); (H.use('bottle', c), H.lathe([(.004, .092), (.02, .1015), (.037, .13), (.039, .145), (0, .145)], x, y, z, 16)) if c else 0
def setting(x, y, z, turn=0, food=True, wine='#4a0a14'):
    with H.at(x, y, z, turn):
        H.use('gloss', '#f4f3ef'); H.lathe([(.07, 0), (.075, .003), (.125, .014), (.128, .017), (.1, .012), (.07, .008), (0, .008)], n=32)
        if food: [(H.use('food', vary(pick(pick([['#5a8a32', '#c8402a', '#e8c878'], ['#d8a850', '#b8682a', '#f0dca8'], ['#6a2a1a', '#8a4a2a', '#7a9a3a']])))), H.ball(span(.012, .026), span(-.05, .05), span(-.05, .05), .018, 7, (1, 1, .8))) for _ in range(18)]
        H.use('chrome', '#d0d0d4'); H.box(.15, .162, -.09, .09, .002, .005); H.box(-.162, -.15, -.09, .09, .002, .005); H.use('cloth', '#f2efe6'); H.box(-.2, -.14, -.1, .1, 0, .008, .002); wineglass(.15, .15, 0, wine)
def cup(x, y, z, c='#f4f2ee', s=1, paper=False): 
    if paper: H.use('matte', c).lathe([(.028 * s, 0), (.04 * s, .1 * s), (.038 * s, .1 * s)], x, y, z, 16); H.use('satin', '#f4f4f2').lathe([(.042 * s, .098 * s), (.042 * s, .106 * s), (.036 * s, .116 * s), (0, .114 * s)], x, y, z, 16); H.use('matte', '#8a5a34').lathe([(.0325 * s, .035 * s), (.0375 * s, .078 * s)], x, y, z, 16)
    else: H.use('gloss', c).lathe([(.062 * s, 0), (.066 * s, .008 * s), (.02 * s, .006 * s), (.024 * s, .01 * s), (.038 * s, .035 * s), (.042 * s, .062 * s), (.038 * s, .062 * s), (.034 * s, .05 * s)], x, y, z, 20); H.use('bottle', '#2a1408').disc(.036 * s, x, y, z + .053 * s, 16); H.use('gloss', c).tube([(x + .04 * s, y, z + .054 * s), (x + .062 * s, y, z + .046 * s), (x + .06 * s, y, z + .026 * s), (x + .038 * s, y, z + .024 * s)], .004 * s, 6, False)
def till(x, y, z, turn=0): 
    with H.at(x, y, z, turn): H.use('satin', '#1c1d1f').box(-.12, .12, -.02, .16, 0, .03, .006).box(-.02, .02, .04, .07, .02, .2, .003); H.at(0, .03, .22, 0, None, -.25); H.use('satin', '#1c1d1f').box(-.17, .17, 0, .03, -.1, .14, .006); H.__exit__(); H.use('satin', '#2a2c2e').box(.18, .26, -.05, .06, 0, .05, .006)
def espresso(x, y, z, c='#c8ccd0'):
    """The machine every café has: a steel box, cups on its back, two or three handles."""
    H.use('steel', c).box(x - .42, x + .42, y, y + .5, z + .06, z + .16, .012).box(x - .42, x + .42, y + .16, y + .5, z + .1, z + .46, .02).box(x - .42, x + .42, y + .02, y + .5, z + .36, z + .5, .025); H.use('satin', '#141414').box(x - .4, x + .4, y + .03, y + .15, z + .155, z + .165); [H.tube([(x + s * .38, y + .06, z), (x + s * .38, y + .06, z + .07)], .02, 8) for s in (-1, 1)]
    for k in (-.24, 0, .24): H.use('chrome', '#d0d0d4').lathe([(.04, .0), (.045, .02), (.045, .07)], x + k, y + .1, z + .29, 16); H.use('satin', '#101010').tube([(x + k, y + .06, z + .3), (x + k, y - .07, z + .285)], [.012, .016], 8); H.use('glow', '#ff5a2a', 3).ball(.006, x + k + .08, y + .018, z + .43, 6)
    [cup(x - .36 + .09 * k, y + .2 + .1 * j, z + .5 + .055 * h, '#f4f2ee', .8) for k in range(9) for j in range(2) for h in range(R.randrange(1, 3))]
def grinder(x, y, z): H.use('satin', '#1a1a1c').box(x - .08, x + .08, y, y + .2, z, z + .3, .02); H.use('bottle', '#3a1c0c').lathe([(.03, .3), (.085, .42), (.09, .5)], x, y + .1, z, 18); H.use('satin', '#141414').lathe([(.092, .5), (.09, .515), (0, .52)], x, y + .1, z, 18)
def case(x0, x1, y, z1=1.3, d=.75, rows=(('croissant', 'roll', 'loaf'), ('donut', 'cupcake', 'tart'), ('slice', 'eclair', 'macaron')), base='#e8e6e0', z0=.32, warm='#ffe0b0', panel=None):
    """Counter with a curved glass in front, the goods on steps inside, lit from above."""
    H.use('satin', base).box(x0, x1, y + .03, y + d, 0, z0, .01); H.use('satin', '#1a1a1c').box(x0, x1, y + .06, y + d - .03, 0, .06)
    if panel: H.use('wood', panel).box(x0 + .02, x1 - .02, y + .01, y + .03, .08, z0 - .02)
    n = len(rows); s = (z1 - z0 - .06) / n; H.use('satin', '#d8d6d0').box(x0, x1, y + d - .02, y + d, z0, z1)
    for k, kinds in enumerate(rows):
        z, yy = z0 + .02 + s * k, y + .05 + .07 * k; H.use('chrome', '#d0d4d6').box(x0 + .02, x1 - .02, yy, y + d - .03, z - .008, z); H.use('glow', warm, 7).box(x0 + .03, x1 - .03, yy + .02, yy + .035, z + s - .03, z + s - .022); x = x0 + .03
        while x < x1 - .12: w = min(span(.26, .42), x1 - .03 - x); tray(x, x + w - .012, yy + .02, y + d - .06, z, pick(kinds)); H.use('satin', '#ffffff'); H.box(x + w / 2 - .04, x + w / 2 + .03, yy + .004, yy + .008, z + .004, z + .045); H.use('satin', '#2a2a2a'); H.box(x + w / 2 - .03, x + w / 2 + .015, yy + .002, yy + .005, z + .016, z + .032); x += w
    H.use('steel', '#c8c8ca').box(x0, x1, y + .28, y + d + .02, z1 - .03, z1, .006); [H.box(x, x + .02, y + .01, y + d, z0, z0 + .02) or H.box(x, x + .015, y + .26, y + d, z0, z1) for x in (x0, x1 - .02)]
    H.use('glass', '#f0f6f6').grid(1, 10, lambda u, v: (x0 + (x1 - x0) * u, y + .3 * max(0, (v - .55) / .45) ** 2.0, z0 + (z1 - z0) * v))
def counter(x0, x1, y, h=1.0, d=.6, c='#5a3a22', top='#e8e4dc', kind='wood', planks=0, kick=True):
    H.use(kind, c).box(x0, x1, y, y + d, .08 if kick else 0, h - .04, .004); H.use('satin', '#141414').box(x0 + .02, x1 - .02, y + .06, y + d, 0, .08); H.use('stone', top).box(x0 - .02, x1 + .02, y - .03, y + d + .02, h - .04, h, .006)
    if planks: [H.use(kind, vary(c, .16)).box(x0 + (x1 - x0) * k / planks + .003, x0 + (x1 - x0) * (k + 1) / planks - .003, y - .012, y, .09, h - .05, .002) for k in range(planks)]
def board(x0, x1, z0, z1, y, n, row='menu', glow=2.2): [picture(x0 + (x1 - x0) * k / n + .008, x0 + (x1 - x0) * (k + 1) / n - .008, z0, z1, y, pick(['menu', 'menu2']) if row == 'menu' else row, None, '#1a1a1a', glow) for k in range(n)]
def chalkboard(x0, x1, z0, z1, y): # written by hand
    H.use('wood', '#6a4a2c').box(x0 - .03, x1 + .03, y, y + .02, z0 - .03, z1 + .03, .004); H.use('matte', '#1d2120').box(x0, x1, y - .004, y, z0, z1); H.use('matte', '#d8d8d0'); s = z1 - z0; H.box(x0 + .1, x0 + (x1 - x0) * .55, y - .006, y - .004, z1 - .1 * s - .02, z1 - .1 * s)
    for k in range(int(s / .075)): z = z1 - .2 * s - .06 * k; (H.use('matte', pick(['#c8c8c0', '#c8c8c0', '#d8c070'])), [H.box(x, x + w, y - .006, y - .004, z, z + .016) for x, w in ((x0 + .06 + q * .12, span(.05, .1)) for q in range(max(1, int((x1 - x0 - .3) / .14))))], H.box(x1 - .12, x1 - .05, y - .006, y - .004, z, z + .018)) if z > z0 + .04 else 0
def sofa(x, y, w=1.9, turn=0, c='#6a6a66', kind='cloth'):
    with H.at(x, y, 0, turn): n = 2 if w < 2.1 else 3; H.use(kind, c); H.box(-w / 2, w / 2, 0, .85, .12, .3, .04); H.box(-w / 2, w / 2, .62, .88, .2, .8, .07); [H.box(s * w / 2 - .1 - .1 * (s > 0) + (.1 if s < 0 else 0), s * w / 2 + (.1 if s < 0 else 0) + .0, 0, .86, .14, .6, .06) for s in (-1, 1)]; [H.box(-w / 2 + .12 + (w - .24) * k / n + .006, -w / 2 + .12 + (w - .24) * (k + 1) / n - .006, -.02, .66, .29, .46, .05) for k in range(n)]; [H.box(-w / 2 + .14 + (w - .28) * k / n + .01, -w / 2 + .14 + (w - .28) * (k + 1) / n - .01, .46, .7, .44, .78, .07) for k in range(n)]; H.use('wood', '#3a2818'); [H.box(s * (w / 2 - .1) - .02, s * (w / 2 - .1) + .02, .06, .1, 0, .13) for s in (-1, 1)]
def cushion(x, y, z, c, s=.42, turn=0): 
    with H.at(x, y, z, turn, None, -.25): t = lambda a, b: .07 * (max(0, 1 - (2 * a - 1) ** 4) * max(0, 1 - (2 * b - 1) ** 4)) ** .5; H.use('cloth', c); H.grid(10, 10, lambda a, b: ((a - .5) * s, -t(a, b), b * s)); H.grid(10, 10, lambda a, b: ((.5 - a) * s, t(a, b), b * s))
def floorlamp(x, y, h=1.5, c='#1a1a1a'): H.use('satin', c).lathe([(.13, 0), (.13, .015), (.012, .03), (.01, h - .2)], x, y, 0, 24); H.use('glow', '#ffe0b8', 2.4).lathe([(.2, h - .24), (.14, h + .04)], x, y, 0, 28); H.use('glow', WARM, 6).disc(.18, x, y, h - .22)
def vase(x, y, z, s=1, c=None, k=None): P = [[(.03, 0), (.06, .05), (.075, .12), (.05, .2), (.025, .25), (.032, .28), (.026, .28)], [(.05, 0), (.052, .22), (.047, .22)], [(.04, 0), (.09, .06), (.1, .11), (.07, .16), (.03, .18), (.034, .2), (.028, .2)], [(.025, 0), (.04, .1), (.03, .24), (.014, .3), (.018, .34), (.012, .34)]]; H.use('gloss', c or pick(['#e8e2d6', '#2f4f5a', '#a8643a', '#1f1f21', '#8a9a8a', '#d8b8a0'])).lathe([(a * s, b * s) for a, b in (k is not None and P[k] or pick(P))], x, y, z, 24)
def teddy(x, y, z, s=1, c='#9a6a3a'): H.use('knit', c); [H.ball(r * s, x + a * s, y + b * s, z + h * s, 12, q) for r, a, b, h, q in ((.09, 0, .02, .1, (1, .9, 1.1)), (.072, 0, 0, .235, (1, .95, .95)), (.027, -.055, .01, .295, (1, .6, 1)), (.027, .055, .01, .295, (1, .6, 1)), (.036, -.09, -.03, .13, (.8, 1.5, .8)), (.036, .09, -.03, .13, (.8, 1.5, .8)), (.045, -.055, -.09, .04, (1, 1.4, .9)), (.045, .055, -.09, .04, (1, 1.4, .9)))]; H.use('knit', '#d8b88a').ball(.03 * s, x, y - .06 * s, z + .222 * s, 9, (1.1, .8, .8)); H.use('gloss', '#100c0a'); [H.ball(.008 * s, x + a * s, y - b * s, z + h * s, 6) for a, b, h in ((-.026, .062, .25), (.026, .062, .25), (0, .086, .232))]
def spines(x0, x1, y, z, h=.27, d=.18, lean=True):
    """Books side by side, their backs to the street; now and then some lie flat or show their face."""
    x = x0
    while x < x1 - .012:
        k = R.random()
        if k < .05 and x < x1 - .2: n = R.randrange(3, 6); zz = z; w = span(.16, .22); [(H.use('satin', vary(pick(INKS), .2)), H.box(x, x + w, y + .01, y + d, zz + q * .028, zz + q * .028 + .025, .002)) for q in range(n)]; x += w + .01; continue
        if k < .1 and x < x1 - .17: carton(x + .075, y + .01, z, .145, min(h * .92, .22), .03, pick(['book', 'book2']), turn=0); x += .155; continue
        w, hh = span(.012, .042), h * span(.68, .97); H.use('satin', vary(pick(INKS), .25)); H.box(x, x + w - .001, y + span(0, .015), y + d, z, z + hh, .001); H.use('satin', pick(['#f0e8d0', '#1a1a1a', '#d8b050'])); H.box(x + w * .3, x + w * .62, y - .0015, y + .003, z + hh * .35, z + hh * .82) if w > .016 else 0; x += w
def tv(x, y, z, w=1.0, turn=0, row='screen', glow=3, i=None): 
    with H.at(x, y, z, turn): H.use('gloss', '#0c0c0e').box(-w / 2, w / 2, 0, .04, 0, w * .58, .006); picture(-w / 2 + .012, w / 2 - .012, .014, w * .58 - .012, 0, row, i, None, glow)
