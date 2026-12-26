"""What each car is made of: which meshes of CARLA, which pictures, where the makers' marks sit that have to go, how it is cut, bent and dressed. Used by bake.py."""
# picture rectangles are u0, v0, u1, v1 of the source picture (v downwards); boxes are x0, y0, z0, x1, y1, z1 in the frame of the car (x forward, y left, z up, metres)
from mesh import *
from PIL import ImageDraw
def own(P, N, UV, T, M):
    """Corners (n, 3), their normals and triangles -> loose triangles of the material M."""
    P, N, UV, T = np.asarray(P, float), norm(np.asarray(N, float)), np.asarray(UV, float), np.asarray(T); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = np.where(((f * N[T].mean(1)).sum(1) < 0)[:, None], T[:, ::-1], T); q = Soup(P[T], N[T], UV[T]); q.put(M=M); return q
def net(X, N, M, close=False):
    """A sheet of corners (rows, columns, 3)."""
    r, c = X.shape[:2]; k = lambda i, j: i * c + j % c; T = [t for i in range(r - 1) for j in range(c if close else c - 1) for t in ((k(i, j), k(i + 1, j), k(i + 1, j + 1)), (k(i, j), k(i + 1, j + 1), k(i, j + 1)))]; return own(X.reshape(-1, 3), N.reshape(-1, 3), np.zeros((r * c, 2)), T, M)
def wing_mirror(at, side, w=.20, h=.145, d=.085, reach=.07, M='own_paint'):
    """An outside mirror: a round shell with a flat glass behind, on a short arm. at: the middle of the glass."""
    a = np.linspace(0, np.pi / 2, 7); b = np.linspace(0, 2 * np.pi, 21)[:-1]; A, B = np.meshgrid(a, b, indexing='ij'); p = lambda v, e: np.sign(v) * np.abs(v) ** e; s = np.sin(A); X = np.stack([d * np.cos(A) ** .8, w / 2 * p(np.cos(B), .72) * s ** .7, h / 2 * p(np.sin(B), .72) * s ** .7], -1); X[..., 1] *= 1 - .10 * np.sign(X[..., 1] * side) * 0; N = np.stack([np.cos(A) / d, p(np.cos(B), .9) * s / w * 2, p(np.sin(B), .9) * s / h * 2], -1)
    X[..., 2] += .02 * X[..., 1] * side / w; q = net(X + at, N, M, True); e = X[-1] * [0, 1, 1]; back = np.concatenate([e[None] * .0 + e.mean(0), e[None] * .93]) + [-.002, 0, 0] + np.asarray(at); q = q + net(back, np.tile([-1., 0, 0], (2, 20, 1)), 'own_mirror', True); rim = np.stack([e, e + [-.006, 0, 0], e * [1, .93, .93] + [-.006, 0, 0]]) + np.asarray(at); q = q + net(rim, np.concatenate([norm(e * [0, 1, 1])[None], norm(e * [0, 1, 1])[None], np.tile([-1., 0, 0], (1, 20, 1))]), 'own_black', True)
    i = at[1] - side * (w / 2 - .02); o = i - side * reach; Y = np.array([o, i]); r = [(.045, .016), (.045, -.016), (-.02, -.02), (-.02, .012)]; V = np.array([[(at[0] + x * .8, y, at[2] - h * .30 + z) for x, z in r] for y in Y]); n = np.array([[(x, 0, z * 3) for x, z in r]] * 2); return q + net(V, n, 'own_black', True)
def bar(front, y1, z0, z1, out=.014, deep=.06, M='own_paint', n=30):
    """A bumper bar across a grille: front(y) says how far ahead it runs."""
    y = np.linspace(-y1, y1, n); prof = [(-deep, z1 + .006, 0, 1), (0, z1, .35, .94), (out * .75, z1 - .012, .8, .6), (out, z1 - .03, 1, .12), (out, z0 + .03, 1, -.12), (out * .75, z0 + .012, .8, -.6), (0, z0, .35, -.94), (-deep, z0 - .006, 0, -1)]; x = np.array([front(v) for v in y]); s = -np.gradient(x, y); X = np.array([[(a + dx, v, z) for a, v in zip(x, y)] for dx, z, _, _ in prof]); N = np.array([[(nx, nx * k, nz) for k in s] for _, _, nx, nz in prof]); return net(X, N, M)
def slats(plate, rows, M='own_black', h=.0045, out=.017, deep=.02, n=9, ends=.006):
    """Thin bars before the plate of a grille, each as long as the plate is at its height. rows: heights."""
    T = Bvh(plate.P); far = plate.P[..., 0].max() + 1; prof = [(-deep, h * .8, 0, 1), (-.003, h, .35, .94), (0, h * .35, .9, .4), (0, -h * .35, .9, -.4), (-.003, -h, .35, -.94), (-deep, -h * .8, 0, -1)]; r = None; w = np.abs(plate.P[..., 1]).max() + .01; hit = lambda y, z: far - T.hit(np.c_[np.full(len(y), far), y, np.full(len(y), z)], np.tile([-1., 0, 0], (len(y), 1)), 3)[0]
    for z in rows:
        y = np.linspace(-w, w, 241); x = hit(y, z); on = np.flatnonzero(x > far - 2.5)
        if len(on) < 20: continue
        y = np.linspace(y[on[0]] + ends, y[on[-1]] - ends, n); x = hit(y, z) + out; s = -np.gradient(x, y); t = net(np.array([[(a + d, v, z + e) for a, v in zip(x, y)] for d, e, _, _ in prof]), np.array([[(i, i * k, j) for k in s] for _, _, i, j in prof]), M); r = t if r is None else r + t
    return r
def lines(L, col, w=9):
    """Paints strokes (u0, v0, u1, v1) over a picture: colour, slope and roughness of a place beside them."""
    def f(d, m, o):
        n = d.shape[0]; im = Image.new('L', (n, n)); g = ImageDraw.Draw(im); [g.line([(a * n, b * n), (c * n, e * n)], fill=255, width=w) for a, b, c, e in L]; k = np.asarray(im) > 0; y, x = int(col[1] * n), int(col[0] * n); d[k], m[k], o[k] = d[y, x], m[y, x], o[y, x]
    return f
def tint(rect, f):
    """Another colour for what a test finds in a part of the picture: f(red, green, blue) -> (mask, colour)."""
    def g(d, m, o): n = d.shape[0]; a = d[int(rect[1] * n):int(rect[3] * n), int(rect[0] * n):int(rect[2] * n)]; k, c = f(*(a[..., i].astype(int) for i in range(3))); a[k, :3] = c
    return g
def shade_of(rect, k):
    """A part of the picture darker: black seats instead of grey ones."""
    def g(d, m, o): n = d.shape[0]; a = d[int(rect[1] * n):int(rect[3] * n), int(rect[0] * n):int(rect[2] * n)]; f = a[..., :3].astype(float); y = f.mean(-1, keepdims=True); hot = (f.max(-1) - f.min(-1) > 90)[..., None]; a[..., :3] = np.where(hot, f, (y + (f - y) * .3) * k + 4)
    return g
def side_marks(q, I, c):
    """The small lamps at the edges of the wheel arches: amber in front, red behind, as cars sold here have them."""
    u, C = q.UV.mean(1) % 1, q.P.mean(1); m = (q.part.astype(int) == 1) & (q.wheel == 0) & (u[:, 0] > .5375) & (u[:, 0] < .5595) & (u[:, 1] > .142) & (u[:, 1] < .181) & (np.abs(C[:, 1]) > .8) & (C[:, 2] < .75); q.UV[m & (C[:, 0] > 1)] = (.5262, .1477); q.UV[m & (C[:, 0] < -1)] = (.5525, .160); print('  marks at the sides', int(m.sum())); return q
def shells_of(q):
    """Number of the piece of every triangle, and the boxes of all pieces."""
    s = q.shells(); n = s.max() + 1; lo, hi = np.full((n, 3), 9.), np.full((n, 3), -9.)
    for k in range(3): np.minimum.at(lo[:, k], s, q.P[..., k].min(1)); np.maximum.at(hi[:, k], s, q.P[..., k].max(1))
    return s, lo, hi
def whole(lo, hi, b): return (lo >= np.array(b[:3])).all(1) & (hi <= np.array(b[3:])).all(1)
def middle(q, m, y):
    """Cuts at y and -y -> soup, what lies between them of the mask m."""
    q = q.cut(np.ones(len(q), bool)); q.k['_m'] = m.copy()
    for s in (1, -1): q, _ = split(q, q.k['_m'], lambda t: t.P[..., 1] - s * y)
    m = q.k.pop('_m') & (np.abs(q.C[:, 1]) < y); return q, m
def wheels_of(name, bones, slot, to, y=None):
    """The four wheels of another car, put on the hubs of this one; y: how far their faces stand outside the hub."""
    import bake as K
    q = carla(name); B = carla(bones).bones; w, R = K.wheels(q, B, q.M == slot); q = q.cut(w > 0); out = None
    for a in ('Front', 'Rear'):
        for b, s in (('Left', 1), ('Right', -1)): h = B[f'Wheel_{a}_{b}']; k = (np.abs(q.C[:, 0] - h[0]) < R * 1.2) & (q.C[:, 1] * s > 0); t = q.cut(k); f = (t.P[..., 1] * s).max() - abs(h[1]); t.k['P'] = t.P - h + to[f'Wheel_{a}_{b}'] + [0, s * ((y if y is not None else f) - f), 0]; out = t if out is None else out + t
    return out
def rooms_of(name, slot, box, by, size=(1, 1, 1)):
    """The inside of another car: seats, dashboard, steering wheel, console; not the linings of its doors and its roof. by: how far it moves; size: what the whole car is scaled by later."""
    q = carla(name); q = q.cut(q.M == slot); s, lo, hi = shells_of(q); side = np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])) * (np.sign(lo[:, 1]) == np.sign(hi[:, 1])); m = whole(lo, hi, box) & (side < .60) & ~((lo[:, 2] > 1.2) & (np.abs(lo[:, 1] + hi[:, 1]) > .3)); q = q.cut(m[s]); q.k['P'] = (q.P + np.asarray(by, float)) / np.asarray(size, float); return q
def suv_body(c):
    """A crossover of the size and the lines of what half of the city drives: body of the electric one, its grille, badges, silver strips and cameras gone, own mirrors, own bumper, wheels of the sedan. plain: more of it stays as it was, for a second face."""
    plain = c.get('plain'); q = carla('cars/SM_Etron'); B = q.bones; A = dds('T_AudiETron_Bodywork_D')[..., 0]; n = A.shape[0]; b = q.M == 'Bodywork_Mat'; k = np.random.default_rng(1).dirichlet((1, 1, 1), 24); u = np.einsum('kc,tcd->tkd', k, q.UV) % 1; dark = (A[(u[..., 1] * n).astype(int), (u[..., 0] * n).astype(int)] < 110).mean(1) > .5; q.k['M'] = np.where(b & dark, 'own_black', q.M); q = q.cut(q.M != 'MI_Wheels_Etron')
    s, lo, hi = shells_of(q); slat = (lo[:, 0] > 2.2) & (hi[:, 1] - lo[:, 1] > 1.05) & (lo[:, 2] > .4) & (hi[:, 2] < .86); P = q.P[slat[s]].reshape(-1, 3); P = P[(P[:, 2] > .50) & (P[:, 2] < .74)]; y = np.abs(P[:, 1]); at = np.unique(np.round(y, 2)); X = np.array([P[np.abs(y - a) < .012][:, 0].max() for a in at]); X = np.maximum.reduce([X] + [np.interp(at, [at[i], at[j]], [X[i], X[j]], left=0, right=0) for i in range(len(at)) for j in range(i + 1, len(at))]); front = lambda v: float(np.interp(abs(v), at, X))
    trim = np.zeros(len(lo), bool); [trim.__ior__(whole(lo, hi, bx)) for bx in [(2.2, -.68, .25, 2.5, .68, .86), (-.90, .90, .36, .85, 1.05, .62), (-.90, -1.05, .36, .85, -.90, .62), (-2.5, -.95, .55, -2.0, .95, .70), (2.0, .65, .33, 2.25, .90, .60), (2.0, -.90, .33, 2.25, -.65, .60), (-2.5, -1, .18, 2.5, 1, .50)]]; q.k['M'] = np.where(trim[s] & (q.M == 'MI_Interior_Etron') & (not plain), 'own_black', q.M)
    arms = (lo[:, 0] > .5) & (hi[:, 0] < .82) & (np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])) > .79) & (lo[:, 2] > 1.07) & (hi[:, 2] < 1.15); q = q.cut(~arms[s]); q = q + carla('cars/SM_GlassExt1_etron')
    s, lo, hi = shells_of(q); room = whole(lo, hi, (-1.35, -.85, .45, .40, .85, 1.46)) & (np.bincount(s) > 400) | whole(lo, hi, (.86, .2, .84, 1.10, .58, 1.17)); q = q.cut(~(room[s] & (q.M == 'MI_Interior_Etron')))  # its seats and its wheel, poor ones; those of the sedan are better
    q = q + rooms_of('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-1.45, -.83, .24, 1.29, .83, 1.40), c.get('room', (-.20, 0, .095)), c['scale'])
    if not plain: s, lo, hi = shells_of(q); bandm = whole(lo, hi, (-2.45, -.85, .90, -1.85, .85, 1.13))[s]; q, k = middle(q, bandm, .47); q.k['M'] = np.where(k & (q.M == 'M_GlassExt_Etron'), 'own_paint', q.M); q = q.cut(~(k & (q.M != 'own_paint')))  # lamps at the corners only, sheet metal between them
    q = q + wheels_of('parked/SM_LincolnParked', 'cars/SK_Lincoln_MKZ2020', 'M_Interior_Lincoln', B, .150); r = c.get('bar', (.555, .55, .665)); q = q if plain else q + bar(front, *r)
    t = q.C; q.k['M'] = np.where((q.M == 'MI_Interior_Etron') & (t[:, 0] > 1.95) & (t[:, 0] < 2.35) & (np.abs(t[:, 1]) > .6) & (t[:, 2] > .32) & (t[:, 2] < .62), 'own_black', q.M)  # the mouths beside the grille
    s, lo, hi = shells_of(q); k = whole(lo, hi, (2.29, -.555, .44, 2.41, .555, .81)) & (hi[:, 1] - lo[:, 1] > 1.05) & (np.bincount(s) < 200); q.k['M'] = np.where(k[s], 'own_dark', q.M); q.k['UV'] = np.where(k[s][:, None, None], np.array(patch(('T_Interior_Lincoln_d', 'T_Interior_Lincoln_orm'), (9, 9, 10), .7, 0)), q.UV)  # its plate nearly black, bars across it
    if not plain: q = q + slats(q.cut(q.M == 'own_dark'), (.690, .712, .734, .756, .778, .797, .468, .490, .512, .534))
    for sd in (1, -1): q = q + wing_mirror((.60, sd * 1.005, 1.175), sd, .215, .150)
    return q
def suv_lights(c):
    q = carla('cars/SM_Etron_Lights')
    if c.get('plain'): return q
    q, k = middle(q, q.C[:, 0] < 0, .47); return q.cut(~k)
def up(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def suv_lines(P):
    """From the long low electric one to an upright crossover (after the scale): the bonnet higher, the roof level to the back, the tail steeper."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; z2 = z + .075 * up(x, .95, 2.05) * up(z, .45, .80) + .055 * up(-x, .2, 1.7) * up(z, 1.15, 1.5); x2 = x - .06 * up(-x, 1.5, 1.9) * up(z, 1.1, 1.5) + .02 * up(x, 1.9, 2.2); return np.stack([x2, y, z2], -1)
def patch(atlas, rgb, rough, metal, cells=64):
    """The middle of an even field of a picture that comes nearest to a colour (0..255), a roughness and a metal (0..1): what own shapes are painted with. -> (u, v)"""
    a, b = [dds(n).astype(float) for n in atlas]; s = a.shape[0] // cells; f = lambda x: x[:cells * s, :cells * s].reshape(cells, s, cells, s, -1); A, B = f(a[..., :3]), f(b[..., :3]); d = A.std((1, 3)).sum(-1) + B.std((1, 3))[..., 1:].sum(-1); e = np.abs(A.mean((1, 3)) - rgb).sum(-1) + .8 * np.abs(B.mean((1, 3))[..., 1] - rough * 255) + .8 * np.abs(B.mean((1, 3))[..., 2] - metal * 255) + 12 * d; y, x = np.unravel_index(e.argmin(), e.shape); return (x + .5) / cells, (y + .5) / cells
def block(lo, hi, M, uv=(0, 0), soft=.0, skip=()):
    """A box, its long edges broken by a face of the width soft."""
    import bake as K
    q = K.box(lo, hi, skip=skip); q.k['UV'][:] = uv; q.put(M=M); return q
def rounded(lo, hi, r, M, uv=(0, 0), n=3):
    """A box with round edges and corners all over."""
    lo, hi = np.array(lo, float), np.array(hi, float); c, h = (lo + hi) / 2, (hi - lo) / 2; r = min(r, *(h - 1e-4)); t = np.tan(np.linspace(-1, 1, 2 * n + 2) * np.pi / 4); Q = []
    for ax in range(3):
        for s in (1, -1):
            a, b = (ax + 1) % 3, (ax + 2) % 3; A, B = np.meshgrid(t, t, indexing='ij'); d = np.zeros((*A.shape, 3)); d[..., ax] = s; d[..., a] = A; d[..., b] = B; d = norm(d); side = np.zeros_like(d); side[..., ax] = s; side[..., a] = np.where(np.arange(len(t)) <= n, -1, 1)[:, None]; side[..., b] = np.where(np.arange(len(t)) <= n, -1, 1)[None]; q = net(c + side * (h - r) + d * r, d, M); q.k['UV'][:] = uv; Q.append(q)
    q = Q[0]
    for k in Q[1:]: q = q + k
    return q
def light(P, kind, M='own_lamp'):
    """A patch of a lamp: corners of a rectangle (4, 3) and the number of its work (LAMP in bake.py)."""
    P = np.asarray(P, float); n = norm(np.cross(P[1] - P[0], P[3] - P[0])); q = own(P, np.tile(n, (4, 1)), np.zeros((4, 2)), [(0, 1, 2), (0, 2, 3)], M); q.put(lamp=kind); return q
def with_doors(body, doors, glass):
    """A body, its doors at their bones, its panes."""
    q = carla(body); B = q.bones
    for n, b in doors: q = q + carla(n, at=B[b])
    for n in glass: q = q + carla(n)
    return q
def unmarked(q, bones, r=.05):
    """The mark in the middle of the hub caps goes: what lies there as a piece of its own."""
    s, lo, hi = shells_of(q); m = np.zeros(len(lo), bool)
    for k, h in carla(bones).bones.items():
        if k.startswith('Wheel_'): m |= (lo[:, 0] > h[0] - r) & (hi[:, 0] < h[0] + r) & (lo[:, 2] > h[2] - r) & (hi[:, 2] < h[2] + r) & (lo[:, 1] * hi[:, 1] > 0) & (np.abs(lo + hi)[:, 1] / 2 > abs(h[1]) + .05)
    print('  marks off the wheels:', int(m[s].sum()), 'triangles', flush=True); return q.cut(~m[s])
def van(c): return unmarked(with_doors('trucks/SK_Sprinter', [('trucks/SM_Sprinter_DoorL', 'Door_L'), ('trucks/SM_Sprinter_DoorR', 'Door_R')], ['trucks/SM_Glass_Sprinter_Ext1', 'trucks/SM_DoorL_Sprinter_Ext1_DoorL', 'trucks/SM_DoorR_Sprinter_Ext1_DoorR']), 'trucks/SK_Sprinter')
def medic(c): return with_doors('trucks/SK_Ambulance', [('trucks/SM_Ambulance_DoorL', 'Door_L'), ('trucks/SM_Ambulance_DoorR', 'Door_R')], ['trucks/SM_Glass_Ext1', 'trucks/SM_GlassDoorL_Ext1', 'trucks/SM_GlassDoorR_Ext1'])
# Some of the models have no picture, only a colour for each material: theirs becomes a small picture of fields (0..255, roughness, metal).
CELLS = dict(dark=((17, 17, 18), .55, 0), gloss=((9, 9, 10), .22, 0), grey=((62, 63, 65), .6, 0), chrome=((176, 178, 181), .2, 1), lamp=((70, 72, 75), .25, 1), white=((225, 228, 230), .3, 0), amber=((150, 62, 8), .25, 0), red=((112, 6, 9), .25, 0), cloth=((20, 20, 21), .9, 0), rubber=((26, 26, 26), .85, 0), steel=((92, 94, 97), .4, 1), seat=((30, 30, 32), .8, 0), bulb=((150, 152, 156), .35, .3))
cell = lambda name: ((list(CELLS).index(name) % 4 + .5) / 4, (list(CELLS).index(name) // 4 + .5) / 4)
def dome(c, r, deep, M='own_lens', n=28):
    """The round glass of a lamp, looking ahead."""
    a = np.linspace(0, np.pi / 2, 6); b = np.linspace(0, 2 * np.pi, n + 1)[:-1]; A, B = np.meshgrid(a, b, indexing='ij'); return net(np.stack([deep * np.cos(A), r * np.sin(A) * np.cos(B), r * np.sin(A) * np.sin(B)], -1) + c, np.stack([np.cos(A) + .35, np.sin(A) * np.cos(B) * .9, np.sin(A) * np.sin(B) * .9], -1), M, True)
def fields(q, M):
    """Paints by material: M = {material: field, or the name of a slot of its own}."""
    names = list(CELLS); u = q.UV.copy(); N = q.M.astype(object)
    for a, f in M.items():
        k = q.M == a
        if f in CELLS: i = names.index(f); u[k] = [(i % 4 + .5) / 4, (i // 4 + .5) / 4]; N[k] = 'cells'
        else: N[k] = f
    q.k['UV'] = u; q.k['M'] = np.array(N, dtype=str); return q
def prius_body(c):
    """The hybrid that drove as a cab for fifteen years: seats, dashboard and wheels of the sedan, badges off."""
    q = carla('cars/SK_Toyota_Prius'); B = q.bones; s, lo, hi = shells_of(q); mid = np.abs(lo + hi)[:, 1] < .12; badge = mid & (hi[:, 1] - lo[:, 1] < .2) & ((lo[:, 0] > 2.05) | (hi[:, 0] < -2.05)); q = q.cut(~(badge[s] & np.isin(q.M, ['PolishedAluminiumWhite_Inst', 'Skyblue', 'PolishedAluminiumBlack_Inst'])) & (q.M != 'Rubber_Inst') & (q.M != 'Vh_Car_toyotaPrius_CoverWheelMat_BaseColor_Mat'))
    s, lo, hi = shells_of(q); room = whole(lo, hi, (-1.46, -.73, .29, .60, .73, 1.33)) & (np.bincount(s) > 500) | whole(lo, hi, (.75, .2, .74, 1.0, .6, 1.1)); q = q.cut(~(room[s] & (q.M == 'plastiCbLACK')))
    n = 'Fbx Default Material '; back = q.C[:, 0] < 0; q.k['M'] = np.where(back & (q.M == 'PolishedAluminiumWhite_Inst'), 'red', q.M); q = fields(q, {'M_aluminium_2': 'lamp', 'BrushedAluminiumWhite_Inst': 'chrome', 'PolishedAluminiumWhite_Inst': 'chrome', 'Vh_Car_ToyotaPrius_LightMat_BaseColor_Mat': 'white', 'Vh_Car_ToyotaPrius_LightFrontDownMat_BaseColor_Mat': 'gloss', n + '14': 'amber', 'OrangeMetal': 'amber', n + '17': 'red', n + '18': 'red', n + '19': 'red', n + '20': 'red', 'red': 'red', n + '9': 'own_mirror', n + '8': 'gloss', 'PolishedAluminiumBlack_Inst': 'dark', 'plastiCbLACK': 'dark', 'Skyblue': 'dark'})
    return q + rooms_of('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-1.45, -.83, .24, 1.29, .83, 1.40), c['room'], c.get('scale', (1, 1, 1))) + wheels_of('parked/SM_LincolnParked', 'cars/SK_Lincoln_MKZ2020', 'M_Interior_Lincoln', B, c.get('face'))
def prius_lights(c):
    """What burns: a lamp and a strip in each eye, the amber bar beside it, the two bows behind."""
    q = carla('cars/SK_Toyota_Prius'); n = 'Fbx Default Material '; k = np.zeros(len(q), int) - 1; y = q.C[:, 1]; k[q.M == n + '14'] = 3; k[(q.M == n + '18') | (q.M == n + '19')] = 1; k[q.M == n + '20'] = 2; k[q.M == n + '17'] = 3; k[np.isin(q.M, ['Vh_Car_ToyotaPrius_LightMat_BaseColor_Mat', 'BrushedAluminiumWhite_Inst'])] = 0
    k[(k == 3) & (y < 0)] = 4; q = q.cut(k >= 0); q.k['lamp'] = k[k >= 0]; q.k['P'] = q.P + q.N * .004; return q
def jeep_body(c):
    """The small one with the round eyes and the spare wheel: wheels of the big one, letters off, a black top of cloth."""
    q = carla('cars/SK_Jeep_Wrangler_Rubicon'); B = q.bones; n = 'Fbx Default Material '; s, lo, hi = shells_of(q); size = np.bincount(s); logo = (lo[:, 0] < -1.55) & (hi[:, 0] < -1.55) & (hi[:, 1] < -.35) & (hi[:, 2] < .75) & (size > 100) | (lo[:, 0] > .3) & (hi[:, 0] < .5) & (hi[:, 2] < .80) & (hi[:, 2] - lo[:, 2] < .06) & (size > 100); road = q.M == 'JeepWranglerRubicon_Wheels_Mat'; free = lo[:, 0] > -1.5
    q = q.cut(~(logo[s] & (q.M == 'plastiCbLACK')) & ~((q.M == n + '9') & (q.C[:, 0] > 0)) & ~(road & free[s] & (size[s] > 1000)) & ~((q.M == n + '11') & free[s])); up_ = q.C[:, 2] > 1.0; q.k['M'] = np.where((q.M == 'JeepWranglerRubicon_Bumper_Mat') & up_ & (q.C[:, 0] < .3), 'top', q.M)
    q = fields(q, {'top': 'cloth', 'JeepWranglerRubicon_Bumper_Mat': 'dark', 'JeepWranglerRubicon_bodyside_mat': 'dark', 'JeepWranglerRubicon_HubCap_mat': 'dark', 'JeepWranglerRubicon_Wheels_Mat': 'rubber', n + '11': 'steel', n + '9': 'red', n + '4': 'amber', 'OrangeMetal': 'chrome', 'Rubber': 'seat', 'Rubber_Inst': 'cloth', 'plastiCbLACK': 'dark', 'PolishedAluminiumWhite_Inst': 'own_mirror'})
    for sd in (1, -1):  # clear glass before the round eyes; behind, the upright lamps this source has only as a hint
        q = q + dome((1.612, sd * .405, .969), .083, .030); a, b = sorted((sd * .595, sd * .745)); t = rounded((-1.625, a, .695), (-1.585, b, .905), .008, 'cells', cell('dark'), 1) + rounded((-1.632, a + .008, .703), (-1.60, b - .008, .897), .010, 'cells', cell('red'), 1) + rounded((-1.634, a + .03, .712), (-1.60, b - .03, .742), .006, 'cells', cell('white'), 1); q = q + t
    return q + wheels_of('parked/SM_NissanPatrol2021_parked', 'cars/SM_NissanPatrol2021', 'M_Interior', B, .115)
def jeep_lights(c):
    """Round eyes, amber on the wings, square red ones behind that the source does not have."""
    q = carla('cars/SK_Jeep_Wrangler_Rubicon'); y = q.C[:, 1]; k = np.zeros(len(q), int) - 1; k[q.M == 'OrangeMetal'] = 0; k[q.M == 'Fbx Default Material 4'] = 3; k[(k == 3) & (y < 0)] = 4; q = q.cut(k >= 0); q.k['lamp'] = k[k >= 0]; q.k['P'] = q.P + q.N * .006
    for sd in (1, -1):
        for z0, z1, w in ((.81, .89, 1), (.748, .805, 3 if sd > 0 else 4), (.714, .740, 5)): a, b = sorted((sd * .61, sd * .73)); q = q + light([(-1.637, b, z0), (-1.637, a, z0), (-1.637, a, z1), (-1.637, b, z1)], w)
    return q
def kinds_of(q):
    """As shells_of, but pieces of different materials that only touch stay apart."""
    s = np.zeros(len(q), int); n = 0
    for m in sorted(set(q.M)): k = q.M == m; t = q.cut(k).shells(); s[k] = t + n; n += t.max() + 1
    lo, hi = np.full((n, 3), 9.), np.full((n, 3), -9.)
    for k in range(3): np.minimum.at(lo[:, k], s, q.P[..., k].min(1)); np.maximum.at(hi[:, k], s, q.P[..., k].max(1))
    return s, lo, hi
PICK = dict(cut=-1.24, z=1.36)  # where the cab ends and how high the bed is, in the frame of the off-roader it is made of
def pickup_body(c):
    """A pickup with four doors: the big off-roader up to the end of its cab, its flanks and its tail further back, a bed between them."""
    q = carla('parked/SM_NissanPatrol2021_parked'); h = carla(c['bones']).bones['Wheel_Rear_Left']; X, Z, D = PICK['cut'], PICK['z'], c['long']; dark = patch(('T_NissanParked_d', 'T_NissanParked_orm'), (12, 12, 13), .75, 0)
    q, _ = split(q, np.ones(len(q), bool), lambda t: np.where(t.P[..., 0].min(1, keepdims=True) < X + .3, t.P[..., 2] - Z, 1.)); s, lo, hi = kinds_of(q); near_ = np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])); wheel = (lo[:, 0] > h[0] - .52) & (hi[:, 0] < h[0] + .52) & (hi[:, 2] < h[2] + .56) & (near_ > .55)
    room = (q.M == 'M_Interior') & ((hi[:, 0] < -1.12) & (lo[:, 0] > -2.25) & ~wheel)[s]; q = q.cut(~room); s, lo, hi = kinds_of(q); near_ = np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])); wheel = (lo[:, 0] > h[0] - .52) & (hi[:, 0] < h[0] + .52) & (hi[:, 2] < h[2] + .56) & (near_ > .55)
    low = q.C[:, 2] < Z; q.k['flank'] = (q.M == 'Bodywork_Mat') & low & (q.C[:, 0] < -.9) & ((lo[:, 0] < -2.0) & (hi[:, 0] > -1.3))[s]; q.k['back'] = low & (wheel | (hi[:, 0] < -1.12))[s]
    # the flank is parted a little behind the gap of the rear door and round the wheel; what lies behind goes back, the skin between is drawn out
    line = lambda t: t.P[..., 0] - np.maximum(X + .025, h[0] + np.sqrt(np.maximum(0, .585 ** 2 - (t.P[..., 2] - h[2]) ** 2)))
    q, ahead = split(q, q.flank.astype(bool), line); on = q.cut(q.flank.astype(bool) & ahead).P.reshape(-1, 3); back = q.back.astype(bool) | q.flank.astype(bool) & ~ahead; q.k['back'] = back; q.k.pop('flank'); q, _ = split(q, ~back, lambda t: t.P[..., 0] - X); back = q.k.pop('back').astype(bool); k = back | (q.C[:, 0] > X); q, back = q.cut(k), back[k]
    f = q.cut(back & (q.M == 'Bodywork_Mat') & (np.abs(q.C[:, 1]) > .5)); pair = [[0, 1], [1, 2], [2, 0]]; from_ = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(on).query(f.P.reshape(-1, 3))[0].reshape(-1, 3) < 1e-4; edge = from_[:, pair].all(2).reshape(-1)
    A, An = f.P[:, pair].reshape(-1, 2, 3)[edge], f.N[:, pair].reshape(-1, 2, 3)[edge]; V = np.concatenate([A, A - [D, 0, 0]], 1).reshape(-1, 3); VN = np.concatenate([An, An], 1).reshape(-1, 3); i = np.arange(len(A))[:, None] * 4; fill = own(V, VN, np.zeros((len(V), 2)), np.concatenate([i + [0, 1, 3], i + [0, 3, 2]]), 'own_paint')
    for a in (X - .012, X - .034): fill, _ = split(fill, np.ones(len(fill), bool), lambda t: t.P[..., 0] - a)
    fill = fill.cut(~((fill.C[:, 0] < X - .012) & (fill.C[:, 0] > X - .034))); q.k['P'] = q.P - np.where(back, D, 0)[:, None, None] * [1, 0, 0]; B = q.cut(back & (q.M == 'Bodywork_Mat')); q = q + fill
    # how the outside runs at the height of the rail
    p = np.concatenate([B.P.reshape(-1, 3), fill.P.reshape(-1, 3)]); p = p[np.abs(p[:, 2] - Z) < .012]; fx = np.arange(X - .04, -2.42 - D, -.05); yo = np.array([np.abs(p[np.abs(p[:, 0] - x) < .07][:, 1]).max(initial=0) for x in fx]); yo = np.where(yo > .8, yo, np.nan); yo = np.interp(-fx, -fx[~np.isnan(yo)], yo[~np.isnan(yo)]); yi = float(yo.min()) - .075; g = B.P.reshape(-1, 3); g = g[(np.abs(g[:, 2] - Z) < .012) & (np.abs(g[:, 1]) < .8) & (g[:, 0] < -2.2 - D)]; gy = np.linspace(-.80, .80, 9); gx = np.array([g[np.abs(g[:, 1] - y) < .14][:, 0].min() for y in gy]); x0, x1, zf = float(gx.max()) + .06, X - .06, .92
    for sd in (1, -1):
        prof = lambda o: [(o, 0, 0, .5), (o - .010, .016, .5, 1), (yi + .012, .016, -.5, 1), (yi, -.02, -1, 0)]; R = np.array([[(x, sd * a, Z + b) for a, b, _, _ in prof(o)] for x, o in zip(fx, yo)]); q = q + net(R, np.array([[(0, sd * a, b) for _, _, a, b in prof(o)] for o in yo]), 'own_black'); q = q + net(np.array([[(x, sd * yi, z) for z in (zf, Z)] for x in np.linspace(x0, x1, 5)]), np.tile([0, -sd, 0.], (5, 2, 1)), 'own_dark'); a, b = sorted((sd * (yi - .20), sd * yi)); q = q + rounded((h[0] - D - .46, a, zf - .01), (h[0] - D + .46, b, zf + .17), .05, 'own_dark', dark, 2)
        q = q + net(np.array([[(x, y, z) for z in (.50, Z)] for x, y in ((X - .040, sd * (yo[0] - .035)), (X - .005, sd * (yo[0] - .035)))]), np.tile([0, sd, 0.], (2, 2, 1)), 'own_black')
    q = q + net(np.array([[(gx_ + a, y, Z + b) for a, b in ((0, -.004), (.010, .012), (.055, .012), (.06, -.02))] for gx_, y in zip(gx, gy)]), np.tile([(-1, 0, .4), (-.3, 0, 1), (.3, 0, 1), (1, 0, 0)], (9, 1, 1)), 'own_paint')
    wall = lambda x, w, z0, z1, n, M: net(np.array([[(x, y, z) for z in (z0, z1)] for y in (-w, w)]), np.tile(np.array([n, 0, 0.]), (2, 2, 1)), M)
    q = q + wall(x0, yi, zf, Z, 1, 'own_dark') + wall(x1, yi, zf, Z, -1, 'own_dark') + wall(X - .036, yo[0] - .01, .55, Z + .01, 1, 'own_black') + wall(X - .004, .97, .55, Z + .01, -1, 'own_black') + net(np.array([[(x, y, zf) for y in (-yi, yi)] for x in np.linspace(x0, x1, 5)]), np.tile([0, 0, 1.], (5, 2, 1)), 'own_dark')
    for y in np.linspace(-yi + .12, yi - .12, 11): q = q + block((x0, y - .022, zf - .004), (x1, y + .022, zf + .010), 'own_dark', dark)  # ribs of its floor
    for y0 in (-.50, .42): q = q + block((x0 + .05, y0, .50), (x1 + .4, y0 + .09, .66), 'own_dark', dark)  # the frame below
    # the back of the cab with its window
    r = q.cut((q.C[:, 2] > Z) & (np.abs(q.C[:, 0] - X) < .5) & ((q.M == 'Bodywork_Mat') | (q.C[:, 2] < 1.86) & (np.abs(q.C[:, 1]) > .6))).P; e = np.abs(r[..., 0] - X) < 2e-3; r, e = r[e.sum(1) == 2], e[e.sum(1) == 2]; e = np.argsort(~e, 1, kind='stable')[:, :2]; i = np.arange(len(r)); r = (r[i, e[:, 0]][:, None] + (r[i, e[:, 1]] - r[i, e[:, 0]])[:, None] * np.linspace(0, 1, 25)[None, :, None]).reshape(-1, 3)[:, 1:]; C = np.array([0, 1.62]); t = np.linspace(0, 2 * np.pi, 65)[:-1]; d = np.c_[np.cos(t), np.sin(t)]; rel = r - C; th = np.arctan2(rel[:, 1], rel[:, 0]); rad = np.hypot(*rel.T); out = np.zeros(64)
    for j, a in enumerate(t): k = np.abs(np.angle(np.exp(1j * (th - a)))) < .05; dn = (C[1] - Z + .02) / max(1e-6, -d[j, 1]); out[j] = min(rad[k].max() if k.any() else 9, dn); out[j] = out[j] if out[j] < 1.2 else np.nan
    ok = ~np.isnan(out); out = np.interp(t, t[ok], out[ok], period=2 * np.pi); sup = lambda a, b: 1 / ((np.abs(d[:, 0]) / a) ** 5 + (np.abs(d[:, 1]) / b) ** 5) ** .2; wn = np.minimum(sup(.66, .185), out - .05); at_ = lambda rr, x: np.c_[np.full(64, x), C[0] + d[:, 0] * rr, C[1] + .015 + d[:, 1] * rr - .015 * (rr > wn + .02)]; back_ = np.tile([-1., 0, 0], (2, 64, 1))
    q = q + net(np.stack([at_(out - .004, X - .001), at_(wn, X - .004)]), back_, 'own_paint', True) + net(np.stack([at_(wn + .012, X - .010), at_(wn - .016, X - .008)]), back_, 'own_black', True) + net(np.stack([at_(wn, X - .006), at_(np.full(64, .001), X - .006)]), back_, 'M_GlassExt', True)
    k = q.M == 'own_dark'; q.k['UV'] = np.where(k[:, None, None], np.array(dark), q.UV); return q
def pickup_lights(c):
    q = carla('cars/SM_lights_Patrol2021'); t = q.C; b = t[:, 0] < PICK['cut']; q = q.cut(~(b & (t[:, 2] > PICK['z']))); q.k['P'] = q.P - np.where(q.C[:, 0] < PICK['cut'], c['long'], 0)[:, None, None] * [1, 0, 0]; return q
IMPALA = 'Vh_Car_ChevroletImpala_'
def impala_body(c):
    """A big sedan of the nineties, of the kind that still parks in the side streets: seats, dashboard and wheels of the other old one."""
    q = carla('cars/SM_ChevroletImpala'); s, lo, hi = shells_of(q); inside = (whole(lo, hi, (-.98, -.70, .42, .72, .70, 1.26)) | whole(lo, hi, (.82, .22, .66, 1.06, .62, 1.08)))[s] & (q.M == 'Generic_Int'); n = IMPALA; q = q.cut(~inside & ~np.isin(q.M, [n + 'ChevroletMat', n + 'TyreMat', n + 'CoverWheelMat', n + 'RearviewIntMat']) & ~((q.M == n + 'MirrorMat') & (np.abs(q.C[:, 1]) < .5)))
    b = q.cut(np.isin(q.M, [n + 'LightGlassFrontMat', n + 'LightBackMat'])); b.k['P'] = b.P - b.N * .03; b.k['UV'] = np.zeros_like(b.UV) + cell('bulb'); b.k['M'] = np.full(len(b), 'cells'); q = fields(q, {'Generic_Int': 'dark', n + 'WindowMat': 'dark', n + 'GrillMat': 'chrome', n + 'MirrorMat': 'own_mirror', n + 'LightGlassFrontMat': 'own_lens', n + 'LightBackMat': 'own_lens'})
    return q + b + rooms_of('parked/SM_FordCrown_parked', 'M_Details', (-1.45, -.83, .20, 1.29, .83, 1.40), c['room'], c.get('scale', (1, 1, 1))) + wheels_of('parked/SM_FordCrown_parked', 'cars/SK_Ford_Crown', 'M_Details', c['hubs'], .09)
def impala_lights(c):
    q = carla('cars/SM_ChevroletImpala'); q = q.cut(np.isin(q.M, [IMPALA + 'LightGlassFrontMat', IMPALA + 'LightBackMat'])); t = q.C; y = np.abs(t[:, 1]); k = np.where(t[:, 0] > 0, np.where(y > .76, 3, 0), np.where(y < .56, 5, np.where(y > .70, 3, np.where(t[:, 2] > .74, 2, 1)))); k[(k == 3) & (t[:, 1] < 0)] = 4; q.k['lamp'] = k; return q
BOX = dict(x0=-3.72, x1=.60, y=1.17, z0=.93, z1=3.22)
def box_truck(c):
    """The cab and the frame of the ambulance under a delivery body of fourteen feet: smooth sides in the colour of the car, frame of aluminium, a roll-up door, a step behind."""
    q = medic(c); s = q.shells(); n = s.max() + 1; lo, hi = np.full((n, 3), 9.), np.full((n, 3), -9.)
    for k in range(3): np.minimum.at(lo[:, k], s, q.P[..., k].min(1)); np.maximum.at(hi[:, k], s, q.P[..., k].max(1))
    y = np.maximum(np.abs(lo[:, 1]), np.abs(hi[:, 1])); wheel = np.zeros(n, bool)
    for b in ('Wheel_Rear_Left', 'Wheel_Front_Left'): h = carla('trucks/SK_Ambulance').bones[b]; wheel |= (lo[:, 0] > h[0] - .42) & (hi[:, 0] < h[0] + .42) & (hi[:, 2] < h[2] + .42) & (y > .45)
    q = q.cut((wheel | (lo[:, 0] > .70) | (hi[:, 2] < .60) & (y < .88))[s]); at = ('T_Details01_Ambulance_d', 'T_Details01_Ambulance_ORM'); alu, dark = patch(at, (150, 152, 155), .4, .8), patch(at, (24, 24, 25), .7, 0); x0, x1, w, z0, z1 = (BOX[k] for k in ('x0', 'x1', 'y', 'z0', 'z1')); m = lambda p: p.put(M=p.M)
    f = .055; A = lambda lo, hi, r=.012: rounded(lo, hi, r, 'own_alu', alu, 1); K_ = lambda lo, hi, r=.01: rounded(lo, hi, r, 'own_dark', dark, 1)
    for sd in (1, -1): Y = np.array([[[x, sd * (w - .006), z] for z in np.linspace(z0 + f, z1 - f, 4)] for x in np.linspace(x0 + f, x1 - .02, 14)]); q = q + net(Y, np.tile([0, sd, 0.], (*Y.shape[:2], 1)), 'own_paint')  # the side panels
    X = np.array([[[x1 + .03 - .16 * max(0, (z - 2.75) / .47) ** 2, yy, z] for yy in np.linspace(-w + .03, w - .03, 5)] for z in np.linspace(z0, z1 - .02, 9)]); q = q + net(X, np.tile([1, 0, .12], (*X.shape[:2], 1)), 'own_paint')  # the front leans back at the top
    q = q + net(np.array([[[x, yy, z1 - .012] for yy in np.linspace(-w + .02, w - .02, 4)] for x in np.linspace(x0, x1 - .10, 8)]), np.tile([0, 0, 1.], (8, 4, 1)), 'own_roof')
    for sd in (1, -1): q = q + A((x0, min(sd * w, sd * (w - .05)), z1 - f), (x1 - .10, max(sd * w, sd * (w - .05)), z1)) + A((x0, min(sd * w, sd * (w - .05)), z0), (x1 + .02, max(sd * w, sd * (w - .05)), z0 + .10)) + A((x1 - .045, min(sd * w, sd * (w - .06)), z0), (x1 + .035, max(sd * w, sd * (w - .06)), z1 - .10), .025) + A((x0, min(sd * w, sd * (w - .10)), z0), (x0 + .07, max(sd * w, sd * (w - .10)), z1))
    q = q + A((x0, -w + .05, z1 - .16), (x0 + .06, w - .05, z1)) + A((x0, -w + .05, z0), (x0 + .06, w - .05, z0 + .07)) + A((x1 - .12, -w + .04, z1 - .05), (x1 - .07, w - .04, z1 - .006))
    for i in range(12): a = z0 + .075 + i * (z1 - z0 - .24) / 12; b = a + (z1 - z0 - .24) / 12; e = .012; V = np.array([[(x0 + .035, yy, z) for yy in (-w + .10, w - .10)] for z in (a, a + e, b - e, b)]); V[1:3, :, 0] -= .010; q = q + net(V, np.array([[(-.5, 0, -.8)] * 2, [(-1, 0, 0)] * 2, [(-1, 0, 0)] * 2, [(-.5, 0, .8)] * 2]), 'own_paint')  # the door rolls up
    q = q + K_((x0 + .02, -.10, z0 + .30), (x0 + .034, .10, z0 + .36)) + block((x0 + .1, -w + .06, z0 - .13), (x1 - .05, -w + .16, z0), 'own_dark', dark) + block((x0 + .1, w - .16, z0 - .13), (x1 - .05, w - .06, z0), 'own_dark', dark) + block((x0 + .05, -w + .02, z0 - .012), (x1, w - .02, z0 + .01), 'own_dark', dark)  # latch, sills, floor
    for y0 in (-.42, .34): q = q + block((x0 + .05, y0, .62), (.8, y0 + .08, z0 - .01), 'own_dark', dark)  # the frame
    q = q + K_((x0 - .16, -w + .12, .50), (x0 + .02, w - .12, .60), .02) + K_((x0 + .06, -.95, .28), (x0 + .16, .95, .40), .02)  # step and guard behind
    for sd in (1, -1): q = q + block((x0 + .09, sd * .80 - .05, .38), (x0 + .15, sd * .80 + .05, z0 - .02), 'own_dark', dark) + block((-2.16, sd * .84 - .27, .12), (-2.14, sd * .84 + .27, .74), 'own_dark', dark)
    for sd in (1, -1):
        for o in (0, .17): a, b = sorted((sd * (w - .15 - o), sd * (w - .02 - o))); q = q + K_((x0 - .02, a - .01, .72), (x0 + .02, b + .01, .86))
    return q
def truck_lights(c):
    """The lamps of the ambulance's front, and the truck's own: low on the frame behind, small ones along the edges."""
    import bake as K
    q = carla('trucks/SM_Ambulance_Lights'); q = q.cut((q.C[:, 0] > 1.0) & (q.M == 'M_Lights_Ambulance')); q.k['lamp'] = K.lamp_kind(q); x0, x1, w, z0, z1 = (BOX[k] for k in ('x0', 'x1', 'y', 'z0', 'z1'))
    for sd in (1, -1):
        for k, o in ((1, 0), (3 if sd > 0 else 4, .17)): a, b = sorted((sd * (w - .15 - o), sd * (w - .02 - o))); q = q + light([(x0 - .021, b, .73), (x0 - .021, a, .73), (x0 - .021, a, .85), (x0 - .021, b, .85)], k)
        for x, k in ((x0 + .25, 1), (x1 - .22, 0)): e = sd * w; q = q + light([(x - .05 * sd, e, z0 + .03), (x + .05 * sd, e, z0 + .03), (x + .05 * sd, e, z0 + .07), (x - .05 * sd, e, z0 + .07)], k)
    for yy in (-.18, 0, .18): q = q + light([(x0, yy + .05, z1 - .10), (x0, yy - .05, z1 - .10), (x0, yy - .05, z1 - .06), (x0, yy + .05, z1 - .06)], 1)
    return q
def police(q, I, c):
    """A bar of lamps on the roof: red on the side of the driver, blue on the other; a push bumper."""
    import bake as K
    x = c['bar_at']; P = q.P[(q.part.astype(int) == 0) & (np.abs(q.C[:, 1]) < .4) & (np.abs(q.C[:, 0] - x) < .2)]; z = P[..., 2].max() + .035; q = K.fit_in(q, rounded((x - .15, -.62, z), (x + .15, .62, z + .028), .012, 'own', n=1), 'under')
    for s in (1, -1): q = K.fit_in(q, block((x - .05, s * .52 - .03, z - .07), (x + .05, s * .52 + .03, z + .01), 'own'), 'under')
    for i in range(9): y = -.545 + i * .13625; k = 10 if i == 4 else (0 if y > .3 else 4) if y > 0 else (5 if y < -.3 else 1); a = .147 - .035 * (abs(i - 4) / 4) ** 2; q = K.fit_in(q, rounded((x - a, y - .062, z + .026), (x + a, y + .062, z + .082), .014, 'own', n=1), 'beacon', k)
    f = q.P[(q.part.astype(int) == 0) & (np.abs(q.C[:, 1]) < .4) & (q.C[:, 2] < .75) & (q.C[:, 2] > .5)][..., 0].max() + .035
    for s in (1, -1): q = K.fit_in(q, rounded((f, s * .26 - .035, .40), (f + .075, s * .26 + .035, .90), .02, 'own', n=1), 'under')
    for a in (.47, .73): q = K.fit_in(q, rounded((f + .012, -.24, a), (f + .062, .24, a + .10), .02, 'own', n=1), 'under')
    for s in (1, -1): q = K.fit_in(q, block((f + .062, s * .12 - .05, .755), (f + .068, s * .12 + .05, .805), 'own'), 'beacon', 4 if s > 0 else 1)
    return q
DOORS_SUV = {1: dict(at=(.93, .84, .7), poly=[(-.125, .15), (.965, .15), (.965, 1.09), (.93, 1.115), (.75, 1.235), (.5, 1.375), (.25, 1.475), (0, 1.53), (-.215, 1.545), (-.125, 1.05)]), 3: dict(at=(-.16, .87, .7), poly=[(-.125, .15), (-.125, 1.05), (-.215, 1.545), (-.9, 1.54), (-1.04, 1.505), (-1.235, 1.17), (-1.22, .95), (-1.12, .80), (-.98, .66), (-.86, .5), (-.80, .39), (-.78, .15)])}
D4 = lambda a, b: {1: (a[0], b[0]), 2: (a[1], b[1]), 3: (a[2], b[2]), 4: (a[3], b[3])}
CAR = {
    # a yellow cab of the old kind; livery cars and civilians, too
    'crown': dict(
        chrome=1, bowls=((.385, .91, .585, .765), ((.62, .675, .088), (.475, .672, .082), (.79, .69, .07)), .735),  # behind the covers of its headlamps there was only a black wall
       
        whole='parked/SM_FordCrown_parked', bones='cars/SK_Ford_Crown', lights='cars/SM_Lights_Ford_Crown', plates=('cars/SK_Ford_Crown', 'M_Lincoln_License1'), scale=(1, 1.09, 1),
        doors=D4(['cars/SM_Ford_CrownDoor_Front_L', 'cars/SM_Ford_CrownDoor_Front_R', 'cars/SM_Ford_CrownDoor_Rear_L', 'cars/SM_Ford_CrownDoor_Rear_R'], ['Door_Front_Left', 'Door_Front_Right', 'Door_Rear_Left', 'Door_Rear_Right']),
        slots={'Bodywork_Mat': 'paint', 'M_Details': 0, 'M_Glass_Ext': 'glass'}, atlas=['T_FordCrownParked_Details'], tyre=[(0, .82, .475, .995)], gone=[(.105, .455, .19, .525)],
        logos=[(.085, .145, .152, .235), (.34, .04, .376, .062), (.12, .838, .17, .85), (.305, .838, .355, .85), (.12, .957, .17, .971), (.305, .957, .355, .971)],
        drop=[(-.4, -.45, 1.405, .1, .45, 1.7), (2.71, -.06, .63, 2.745, .06, .69)], roof=(-.11, 1.452), cards=[dict(box=(2.68, -.346, .555, 2.77, .346, .77), least=60, tone=(150, .22))], belt=.98, info=dict(sign=[[-.16, .80, .635, .80], [-1.50, -1.24, .80, .915], [-.2, .84, .62, .82]], privacy=0, day=0, amber=0)),
    # the sedan of the hired cars: black, now and then a cab
    'mkz': dict(
        whole='parked/SM_LincolnParked', bones='cars/SK_Lincoln_MKZ2020', lights='cars/SM_Lincoln_v_Lights', plates=('cars/SK_Lincoln_MKZ2020', 'M_Lincoln_License'),
        doors=D4(['cars/SM_LincolnDoor_Front_L', 'cars/SM_LincolnDoor_Front_R', 'cars/SM_LincolnDoor_Back_L', 'cars/SM_LincolnDoor_Back_R'], ['Door_Front_Left', 'Door_Front_Right', 'Door_Rear_Left', 'Door_Rear_Right']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior_Lincoln': 0, 'M_Glass': 'glass'}, atlas=['T_Interior_Lincoln'], gone=[(.015, .75, .075, .85)],
        logos=[(.030, .855, .068, .935), (.266, .485, .312, .524)], decals=[(.488, .602, .568, .624), (.620, .265, .706, .283)], drop=[(2.37, -.03, .58, 2.42, .03, .72)], roof=(-.05, 1.47)),
    'charger': dict(
        dress=side_marks,
        whole='parked/SM_ChargerParked', bones='cars/SK_Charger2020', lights='cars/SM_Lights_Charger2020', plates=('cars/SK_Charger2020', 'M_LicencePlate_DodgeCharger'), doors=D4(['cars/SM_DoorFL', 'cars/SM_DoorFR', 'cars/SM_DoorRL', 'cars/SM_DoorRR'], ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_Glass_Ext': 'glass'}, atlas=['T_ChargerParked_Interior'], gone=[(.74, .31, .84, .365)],
        logos=[(.205, .600, .362, .624), (.57, .945, .72, .99), (.0095, .0, .0215, .73), (.0225, .262, .029, .30)]),
    # the electric one: hired cars and private ones
    'tesla': dict(
        sit=[(.32, .47), (-.74, .55)],  # its seats are slid far back: nobody would reach the wheel from there
        whole='parked/SM_TeslaM3_parked', bones='cars/SM_TeslaM3_v2', lights='cars/SM_TeslaM3_v2_Lights', plates=('cars/SM_TeslaM3_v2', 'LicensePlate_Mat'),
        hang={1: dict(at=(1.03, .86, .7), poly=[(-.133, .30), (1.078, .285), (1.078, .90), (.99, .975), (.665, 1.178), (.40, 1.300), (.18, 1.365), (-.05, 1.398), (-.325, 1.405), (-.20, 1.03), (-.155, .99)]), 3: dict(at=(-.17, .89, .7), poly=[(-.133, .30), (-.155, .99), (-.20, 1.03), (-.325, 1.405), (-.55, 1.405), (-.88, 1.385), (-1.155, 1.34), (-1.135, 1.085), (-1.27, 1.075), (-1.305, .99), (-1.22, .84), (-1.05, .655), (-.97, .52), (-.85, .43), (-.74, .315)])},
        slots={'Bodywork_Mat': 'paint', 'MI_Interior_TeslaM3': 0, 'MI_glass_tesla': 'glass'}, atlas=['T_TeslaM3_Interior'], gone=[(.405, .765, .54, .87)], paintover=[(0, shade_of((0, .425, .42, .87), .30)), (0, shade_of((.69, .70, .875, .87), .30))],
        logos=[(.205, .222, .236, .252), (.438, .240, .478, .274), (.514, .277, .541, .310), (.740, .256, .769, .279), (.325, .388, .354, .416), (.472, .668, .506, .703), (.242, .071, .277, .090), (.309, .076, .371, .092)]),
    # the hybrid: cabs, hired cars, private ones
    'prius': dict(
        make=prius_body, bones='cars/SK_Toyota_Prius', lights=prius_lights, wheel=.95, room=(-.06, 0, .02), plates=('cars/SK_Toyota_Prius', 'MI_LicensePLate'), scale=(1, 1, .985),
        hang={1: dict(at=(.90, .80, .7), poly=[(-.215, .27), (.83, .255), (.875, .33), (.915, .55), (.925, .80), (.885, 1.03), (.835, 1.215), (.5, 1.345), (.28, 1.405), (.04, 1.44), (-.285, 1.445), (-.25, 1.02), (-.222, .80)]), 3: dict(at=(-.24, .84, .7), poly=[(-.215, .27), (-.222, .80), (-.25, 1.02), (-.285, 1.445), (-.6, 1.41), (-.85, 1.375), (-1.205, 1.312), (-1.32, 1.11), (-1.335, 1.03), (-1.285, .87), (-1.175, .76), (-1.065, .60), (-.965, .46), (-.825, .285)])},
        slots={'Bodywork_Mat': 'paint', 'cells': 0, 'own_mirror': 'mirror', 'M_Interior_Lincoln': 1, 'GlassInstance': 'glass', 'Glass': 'lens'}, atlas=[dict(cells=CELLS), 'T_Interior_Lincoln'], logos=[(.030, .855, .068, .935, 1), (.266, .485, .312, .524, 1)], roof=(-.10, 1.47), belt=1.0, info=dict(privacy=0, day=1, amber=0)),
    # an old one
    'impala': dict(
        make=impala_body, lights=impala_lights, lift=.006, wheel=1.0, room=(-.12, 0, -.01), plates=('cars/SM_ChevroletImpala', 'Vh_Car_ChevroletImpala_LicensePlateMat'), scale=(1, 1.05, 1), hubs={'Vehicle_Base': np.zeros(3), 'Wheel_Front_Left': np.array([1.655, .775, .345]), 'Wheel_Front_Right': np.array([1.655, -.775, .345]), 'Wheel_Rear_Left': np.array([-1.325, .775, .345]), 'Wheel_Rear_Right': np.array([-1.325, -.775, .345])},
        hang={1: dict(at=(1.08, .80, .7), poly=[(-.085, .255), (.965, .255), (.968, .40), (1.0, .47), (1.05, .63), (1.10, .76), (1.10, .86), (.985, .90), (.72, 1.14), (.47, 1.27), (.31, 1.325), (-.13, 1.355), (-.085, .86)]), 3: dict(at=(-.10, .84, .7), poly=[(-.085, .255), (-.085, .86), (-.13, 1.355), (-.25, 1.35), (-.80, 1.31), (-.90, 1.15), (-1.0, .885), (-1.11, .88), (-1.13, .75), (-1.0, .55), (-.90, .46), (-.875, .255)])},
        slots={'Vh_Car_ChevroletImpala_BodyworkMat': 'paint', 'cells': 0, 'own_mirror': 'mirror', 'own_lens': 'lens', 'M_Details': 1, 'Vh_Car_ChevroletImpala_GlassMat': 'glass'}, atlas=[dict(cells=CELLS), 'T_FordCrownParked_Details'], logos=[(.085, .145, .152, .235, 1), (.34, .04, .376, .062, 1), (.12, .838, .17, .85, 1), (.305, .838, .355, .85, 1), (.12, .957, .17, .971, 1), (.305, .957, .355, .971, 1)], belt=.92, info=dict(privacy=0, day=0, amber=0)),
    # round eyes, a spare wheel on its back
    'jeep': dict(
        make=jeep_body, bones='cars/SK_Jeep_Wrangler_Rubicon', lights=jeep_lights, wheel=.96, wide=1.86, plates=('cars/SK_Jeep_Wrangler_Rubicon', 'M_LicensePlate'), scale=(1.04, 1.04, 1.03),
        hang={1: dict(at=(.38, .76, .8), y=.45, poly=[(-.52, 1.045), (-.47, .76), (-.41, .648), (.378, .648), (.378, 1.19), (.215, 1.665), (-.645, 1.665), (-.625, 1.2)])},
        slots={'Bodywork_Mat': 'paint', 'cells': 0, 'own_mirror': 'mirror', 'own_lens': 'lens', 'M_Interior': 1, 'GlassInstance': 'glass'}, atlas=[dict(cells=CELLS), 'T_NissanParked'], logos=[(.572, .043, .608, .054, 1), (.986, .119, .998, .165, 1), (.802, .624, .856, .638, 1), (.588, .722, .628, .752, 1), (.377, .704, .396, .720, 1)], belt=1.05, info=dict(privacy=.4, day=0, amber=1)),
    # the big black one that waits before the hotels
    'patrol': dict(
        whole='parked/SM_NissanPatrol2021_parked', bones='cars/SM_NissanPatrol2021', lights='cars/SM_lights_Patrol2021', plates=('cars/SM_NissanPatrol2021', 'M_License'), scale=(.97, .97, .97), doors=D4(['cars/SM_DoorFL_Patrol2021', 'cars/SM_DoorFR_Patrol2021', 'cars/SM_DoorRL_Patrol2021', 'cars/SM_DoorRR_Patrol2021'], ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_GlassExt': 'glass'}, atlas=['T_NissanParked'], gone=[(.40, .73, .47, .79), (.80, .62, .866, .642), (.687, .68, .7025, .765)], belt=1.25, drop=[(2.65, -.10, .935, 2.73, .10, 1.10), (-2.655, -.06, 1.31, -2.62, .06, 1.405)],
        logos=[(.572, .043, .608, .054), (.986, .119, .998, .165), (.802, .624, .856, .638), (.588, .722, .628, .752), (.377, .704, .396, .720), (0, .955, 1, .97), (0, .825, 1, .84)]),
    # a pickup with four doors
    'pickup': dict(
        make=pickup_body, long=.55, bones='cars/SM_NissanPatrol2021', lights=pickup_lights, plates=('cars/SM_NissanPatrol2021', 'M_License'), plate_at={False: ((-3.31, 0, .70), 0)}, scale=(.97, .97, .97), doors=D4(['cars/SM_DoorFL_Patrol2021', 'cars/SM_DoorFR_Patrol2021', 'cars/SM_DoorRL_Patrol2021', 'cars/SM_DoorRR_Patrol2021'], ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']),
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_dark': 0, 'M_Interior': 0, 'M_GlassExt': 'glass'}, atlas=['T_NissanParked'], gone=[(.40, .73, .47, .79), (.80, .62, .866, .642), (.687, .68, .7025, .765)], belt=1.25, drop=[(2.65, -.10, .935, 2.73, .10, 1.10), (-3.205, -.06, 1.31, -3.17, .06, 1.405)],
        logos=[(.572, .043, .608, .054), (.986, .119, .998, .165), (.802, .624, .856, .638), (.588, .722, .628, .752), (.377, .704, .396, .720), (0, .955, 1, .97), (0, .825, 1, .84)], info=dict(privacy=.3, day=0, amber=0)),
    # what every second yellow cab is today, and the most common car of the city: a compact crossover
    'suv': dict(
        make=suv_body, bones='cars/SM_Etron', lights=suv_lights, scale=(.94, .957, 1.015), warp=suv_lines, wheel=1.03, plate_at={True: ((2.436, 0, .60), 0)}, plates=('cars/SM_Etron', 'M_LicensePlate'),
        hang=DOORS_SUV,
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_dark': 1, 'own_mirror': 'mirror', 'MI_Interior_Etron': 0, 'M_Interior_Lincoln': 1, 'M_GlassExt_Etron': 'glass'}, atlas=[dict(d='T_AudiETron_Details_D', n='T_AudiETron_Details_N', o='T_AudiETron_Details_ORM'), 'T_Interior_Lincoln'],
        logos=[(.030, .855, .068, .935, 1), (.266, .485, .312, .524, 1), (.603, .149, .619, .162)],
        drop=[(2.36, -.16, .68, 2.44, .18, .81), (2.38, -.24, .46, 2.44, .24, .64)] + [(2.33, a, .44, 2.44, a + .05, .82) for a in (-.385, -.255, -.105, .055, .205, .335)], roof=(-.25, 1.60), belt=1.1, info=dict(privacy=.55, day=1, amber=0)),
    # its longer, lower brother with another face
    'wagon': dict(
        make=suv_body, plain=True, bones='cars/SM_Etron', lights=suv_lights, scale=(1.02, .985, .965), wheel=1.0, room=(-.20, 0, .07), plates=('cars/SM_Etron', 'M_LicensePlate'), hang=DOORS_SUV,
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_dark': 1, 'own_mirror': 'mirror', 'MI_Interior_Etron': 0, 'M_Interior_Lincoln': 1, 'M_GlassExt_Etron': 'glass'}, atlas=[dict(d='T_AudiETron_Details_D', n='T_AudiETron_Details_N', o='T_AudiETron_Details_ORM'), 'T_Interior_Lincoln'],
        logos=[(.030, .855, .068, .935, 1), (.266, .485, .312, .524, 1), (.603, .149, .619, .162)], drop=[(2.36, -.16, .68, 2.44, .18, .81), (2.38, -.24, .46, 2.44, .24, .64)], belt=1.1, info=dict(privacy=.5, day=1, amber=0)),
    # police: the size of the big crossover they drive
    'cop': dict(
        make=suv_body, bones='cars/SM_Etron', lights=suv_lights, scale=(1.035, 1.02, 1.075), warp=suv_lines, wheel=1.07, dress=police, bar_at=-.10, plate_at={True: ((2.436, 0, .60), 0)}, plates=('cars/SM_Etron', 'M_LicensePlate'),
        hang=DOORS_SUV,
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_dark': 1, 'own_mirror': 'mirror', 'MI_Interior_Etron': 0, 'M_Interior_Lincoln': 1, 'M_GlassExt_Etron': 'glass'}, atlas=[dict(d='T_AudiETron_Details_D', n='T_AudiETron_Details_N', o='T_AudiETron_Details_ORM'), 'T_Interior_Lincoln'],
        logos=[(.030, .855, .068, .935, 1), (.266, .485, .312, .524, 1), (.603, .149, .619, .162)],
        drop=[(2.36, -.16, .68, 2.44, .18, .81), (2.38, -.24, .46, 2.44, .24, .64)] + [(2.33, a, .44, 2.44, a + .05, .82) for a in (-.385, -.255, -.105, .055, .205, .335)], belt=1.1, info=dict(privacy=1, day=1, amber=0)),
    # the delivery van
    'van': dict(
        make=van, bones='trucks/SK_Sprinter', lights='trucks/SM_Sprinter_Lights', plates=('trucks/SK_Sprinter', 'M_Lincoln_License'), doors={1: ('trucks/SM_Sprinter_DoorL', 'Door_L'), 2: ('trucks/SM_Sprinter_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Details_Sprinter': 0, 'M_Details2_Sprinter': 1, 'M_Glass_Ext_Sprinter': 'glass', 'M_LightGlass_Ext_Sprinter': 'lens'}, atlas=['T_Details_Sprinter', 'T_Details2_Sprinter'], logos=[(0, .838, .66, .852, 1), (0, .948, .66, .962, 1), (.045, .892, .075, .908, 1), (.115, .897, .14, .934, 1)],
        drop=[(2.82, -.13, .74, 2.94, .14, .99)], belt=1.35, info=dict(privacy=0, day=1, amber=1, firm=1, side=[-2.6, .25, 1.25, 2.15])),
    'medic': dict(
        last=0,  # the box is all edges already, the coarse last level would crumple it
        make=medic, bones='trucks/SK_Ambulance', lights='trucks/SM_Ambulance_Lights', plates=('trucks/SK_Ambulance', 'M_Lincoln_License1'), doors={1: ('trucks/SM_Ambulance_DoorL', 'Door_L'), 2: ('trucks/SM_Ambulance_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Details_Ambulance': 0, 'M_Details2_Amulance': 1, 'M_Glass_Ext': 'glass', 'M_Glass_LightsExt': 'lens', 'M_fakeGlasses_Ext': 'second'}, atlas=[dict(d='T_Details01_Ambulance_d', n='T_Details01_Ambulance_n', o='T_Details01_Ambulance_ORM'), dict(d='T_Details02_Ambulance_d', n='T_Details02_Ambulance_n', o='T_Details02_Ambulance_ORM')], beacon='M_Sirens_Ambulance', lamptop=1.5,
        logos=[(.318, .727, .356, .800), (.646, .411, .704, .441, 1)], drop=[(2.77, -.11, .91, 2.86, .11, 1.035)], belt=1.35, info=dict(privacy=0, day=1, amber=0, medic=1, side=[-2.6, .5, .95, 2.05])),
    'truck': dict(
        last=0,  # the box is all edges already, the coarse last level would crumple it
        make=box_truck, wide=2.30, bones='trucks/SK_Ambulance', lights=truck_lights, plates=('trucks/SK_Ambulance', 'M_Lincoln_License1'), plate_at={False: ((-3.76, .62, .66), 0)}, doors={1: ('trucks/SM_Ambulance_DoorL', 'Door_L'), 2: ('trucks/SM_Ambulance_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_roof': 'paint', 'own_alu': 0, 'own_dark': 0, 'M_Details_Ambulance': 0, 'M_Details2_Amulance': 1, 'M_Glass_Ext': 'glass', 'M_Glass_LightsExt': 'lens', 'M_fakeGlasses_Ext': 'second'}, atlas=[dict(d='T_Details01_Ambulance_d', n='T_Details01_Ambulance_n', o='T_Details01_Ambulance_ORM'), dict(d='T_Details02_Ambulance_d', n='T_Details02_Ambulance_n', o='T_Details02_Ambulance_ORM')],
        logos=[(.318, .727, .356, .800), (.646, .411, .704, .441, 1)], drop=[(2.77, -.11, .91, 2.86, .11, 1.035)], belt=1.35, info=dict(privacy=0, day=0, amber=0, firm=1, side=[-3.05, .95, 1.25, 2.95])),
    'benz': dict(
        whole='parked/SM_MercedesCCC_Parked', bones='cars/SK_MercedesCCC', lights='cars/SM_Light_MercedesCCC', plates=('cars/SK_MercedesCCC', 'SM_License'), doors={1: ('cars/SM_MercedesCCC_Door_Front_L', 'Door_L'), 2: ('cars/SM_MercedesCCC_Door_Front_R', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_Window_Ext': 'glass'}, atlas=['T_MercedesCCC_parked_interior'], gone=[(.64, .165, .70, .30)], logos=[(.77, .132, .814, .187), (.455, .222, .497, .262)], drop=[(2.28, -.08, .59, 2.32, .08, .725), (-2.28, -.045, .80, -2.25, .045, .895)]),
    'mini': dict(
        whole='parked/SM_Mini2021_parked', bones='cars/SK_Mini2021', lights='cars/SM_Lights_Mini2021', plates=('cars/SK_Mini2021', 'M_License1'), scale=(.835, .835, .835), doors={1: ('cars/SM_DoorL_Mini2021', 'Door_L'), 2: ('cars/SM_DoorR_Mini2021', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_GlassExt': 'glass'}, atlas=['T_Int_Mini2021_parked'], logos=[(.010, .060, .062, .095), (.728, .104, .756, .124)], drop=[(1.96, -.115, .90, 2.07, .115, .975), (2.08, .44, .685, 2.17, .535, .785)]),
}
