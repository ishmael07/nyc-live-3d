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
def wing_mirror(at, side, w=.20, h=.145, d=.085, reach=.07):
    """An outside mirror: a round shell with a flat glass behind, on a short arm. at: the middle of the glass."""
    a = np.linspace(0, np.pi / 2, 7); b = np.linspace(0, 2 * np.pi, 21)[:-1]; A, B = np.meshgrid(a, b, indexing='ij'); p = lambda v, e: np.sign(v) * np.abs(v) ** e; s = np.sin(A); X = np.stack([d * np.cos(A) ** .8, w / 2 * p(np.cos(B), .72) * s ** .7, h / 2 * p(np.sin(B), .72) * s ** .7], -1); X[..., 1] *= 1 - .10 * np.sign(X[..., 1] * side) * 0; N = np.stack([np.cos(A) / d, p(np.cos(B), .9) * s / w * 2, p(np.sin(B), .9) * s / h * 2], -1)
    X[..., 2] += .02 * X[..., 1] * side / w; q = net(X + at, N, 'own_paint', True); e = X[-1] * [0, 1, 1]; back = np.concatenate([e[None] * .0 + e.mean(0), e[None] * .93]) + [-.002, 0, 0] + np.asarray(at); q = q + net(back, np.tile([-1., 0, 0], (2, 20, 1)), 'own_mirror', True); rim = np.stack([e, e + [-.006, 0, 0], e * [1, .93, .93] + [-.006, 0, 0]]) + np.asarray(at); q = q + net(rim, np.concatenate([norm(e * [0, 1, 1])[None], norm(e * [0, 1, 1])[None], np.tile([-1., 0, 0], (1, 20, 1))]), 'own_black', True)
    i = at[1] - side * (w / 2 - .02); o = i - side * reach; Y = np.array([o, i]); r = [(.045, .016), (.045, -.016), (-.02, -.02), (-.02, .012)]; V = np.array([[(at[0] + x * .8, y, at[2] - h * .30 + z) for x, z in r] for y in Y]); n = np.array([[(x, 0, z * 3) for x, z in r]] * 2); return q + net(V, n, 'own_black', True)
def bar(front, y1, z0, z1, out=.014, deep=.06, M='own_paint', n=30):
    """A bumper bar across a grille: front(y) says how far ahead it runs."""
    y = np.linspace(-y1, y1, n); prof = [(-deep, z1 + .006, 0, 1), (0, z1, .35, .94), (out * .75, z1 - .012, .8, .6), (out, z1 - .03, 1, .12), (out, z0 + .03, 1, -.12), (out * .75, z0 + .012, .8, -.6), (0, z0, .35, -.94), (-deep, z0 - .006, 0, -1)]; x = np.array([front(v) for v in y]); s = -np.gradient(x, y); X = np.array([[(a + dx, v, z) for a, v in zip(x, y)] for dx, z, _, _ in prof]); N = np.array([[(nx, nx * k, nz) for k in s] for _, _, nx, nz in prof]); return net(X, N, M)
def lines(L, col, w=9):
    """Paints strokes (u0, v0, u1, v1) over a picture: colour, slope and roughness of a place beside them."""
    def f(d, m, o):
        n = d.shape[0]; im = Image.new('L', (n, n)); g = ImageDraw.Draw(im); [g.line([(a * n, b * n), (c * n, e * n)], fill=255, width=w) for a, b, c, e in L]; k = np.asarray(im) > 0; y, x = int(col[1] * n), int(col[0] * n); d[k], m[k], o[k] = d[y, x], m[y, x], o[y, x]
    return f
def tint(rect, f):
    """Another colour for what a test finds in a part of the picture: f(red, green, blue) -> (mask, colour)."""
    def g(d, m, o): n = d.shape[0]; a = d[int(rect[1] * n):int(rect[3] * n), int(rect[0] * n):int(rect[2] * n)]; k, c = f(*(a[..., i].astype(int) for i in range(3))); a[k, :3] = c
    return g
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
def suv_body(c):
    """A crossover of the size and the lines of what half of the city drives: body of the electric one, its grille, badges, silver strips and cameras gone, own mirrors, own bumper, wheels of the sedan."""
    q = carla('cars/SM_Etron'); B = q.bones; A = dds('T_AudiETron_Bodywork_D')[..., 0]; n = A.shape[0]; b = q.M == 'Bodywork_Mat'; k = np.random.default_rng(1).dirichlet((1, 1, 1), 24); u = np.einsum('kc,tcd->tkd', k, q.UV) % 1; dark = (A[(u[..., 1] * n).astype(int), (u[..., 0] * n).astype(int)] < 110).mean(1) > .5; q.k['M'] = np.where(b & dark, 'own_black', q.M); q = q.cut(q.M != 'MI_Wheels_Etron')
    s, lo, hi = shells_of(q); slat = (lo[:, 0] > 2.2) & (hi[:, 1] - lo[:, 1] > 1.05) & (lo[:, 2] > .4) & (hi[:, 2] < .86); P = q.P[slat[s]].reshape(-1, 3); P = P[(P[:, 2] > .50) & (P[:, 2] < .74)]; y = np.abs(P[:, 1]); at = np.unique(np.round(y, 2)); X = np.array([P[np.abs(y - a) < .012][:, 0].max() for a in at]); X = np.maximum.reduce([X] + [np.interp(at, [at[i], at[j]], [X[i], X[j]], left=0, right=0) for i in range(len(at)) for j in range(i + 1, len(at))]); front = lambda v: float(np.interp(abs(v), at, X))
    trim = np.zeros(len(lo), bool); [trim.__ior__(whole(lo, hi, bx)) for bx in [(2.2, -.68, .25, 2.5, .68, .86), (-.90, .90, .36, .85, 1.05, .62), (-.90, -1.05, .36, .85, -.90, .62), (-2.5, -.95, .55, -2.0, .95, .70), (2.0, .65, .33, 2.25, .90, .60), (2.0, -.90, .33, 2.25, -.65, .60), (-2.5, -1, .18, 2.5, 1, .50)]]; q.k['M'] = np.where(trim[s] & (q.M == 'MI_Interior_Etron'), 'own_black', q.M)
    arms = (lo[:, 0] > .5) & (hi[:, 0] < .82) & (np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])) > .79) & (lo[:, 2] > 1.07) & (hi[:, 2] < 1.15); q = q.cut(~arms[s]); q = q + carla('cars/SM_GlassExt1_etron')
    s, lo, hi = shells_of(q); bandm = whole(lo, hi, (-2.45, -.85, .90, -1.85, .85, 1.13))[s]; q, k = middle(q, bandm, .47); q.k['M'] = np.where(k & (q.M == 'M_GlassExt_Etron'), 'own_paint', q.M); q = q.cut(~(k & (q.M != 'own_paint')))  # lamps at the corners only, sheet metal between them
    q = q + wheels_of('parked/SM_LincolnParked', 'cars/SK_Lincoln_MKZ2020', 'M_Interior_Lincoln', B, .150); r = c.get('bar', (.555, .55, .665)); q = q + bar(front, *r)
    for sd in (1, -1): q = q + wing_mirror((.60, sd * 1.005, 1.175), sd, .215, .150)
    return q
def suv_lights(c): q = carla('cars/SM_Etron_Lights'); q, k = middle(q, q.C[:, 0] < 0, .47); return q.cut(~k)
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
def van(c): return with_doors('trucks/SK_Sprinter', [('trucks/SM_Sprinter_DoorL', 'Door_L'), ('trucks/SM_Sprinter_DoorR', 'Door_R')], ['trucks/SM_Glass_Sprinter_Ext1', 'trucks/SM_DoorL_Sprinter_Ext1_DoorL', 'trucks/SM_DoorR_Sprinter_Ext1_DoorR'])
def medic(c): return with_doors('trucks/SK_Ambulance', [('trucks/SM_Ambulance_DoorL', 'Door_L'), ('trucks/SM_Ambulance_DoorR', 'Door_R')], ['trucks/SM_Glass_Ext1', 'trucks/SM_GlassDoorL_Ext1', 'trucks/SM_GlassDoorR_Ext1'])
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
D4 = lambda a, b: {1: (a[0], b[0]), 2: (a[1], b[1]), 3: (a[2], b[2]), 4: (a[3], b[3])}
CAR = {
    # a yellow cab of the old kind; livery cars and civilians, too
    'crown': dict(
        whole='parked/SM_FordCrown_parked', bones='cars/SK_Ford_Crown', lights='cars/SM_Lights_Ford_Crown', plates=('cars/SK_Ford_Crown', 'M_Lincoln_License1'), scale=(1, 1.09, 1),
        doors=D4(['cars/SM_Ford_CrownDoor_Front_L', 'cars/SM_Ford_CrownDoor_Front_R', 'cars/SM_Ford_CrownDoor_Rear_L', 'cars/SM_Ford_CrownDoor_Rear_R'], ['Door_Front_Left', 'Door_Front_Right', 'Door_Rear_Left', 'Door_Rear_Right']),
        slots={'Bodywork_Mat': 'paint', 'M_Details': 0, 'M_Glass_Ext': 'glass'}, atlas=['T_FordCrownParked_Details'], tyre=[(0, .82, .475, .995)], gone=[(.105, .455, .19, .525)],
        logos=[(.085, .145, .152, .235), (.34, .04, .376, .062), (.12, .838, .17, .85), (.305, .838, .355, .85), (.12, .957, .17, .971), (.305, .957, .355, .971)],
        drop=[(-.4, -.45, 1.405, .1, .45, 1.7), (2.71, -.06, .63, 2.745, .06, .69)], roof=(-.11, 1.452), cards=[dict(box=(2.68, -.346, .555, 2.77, .346, .77), least=60)], belt=.98, info=dict(sign=[[-.16, .80, .635, .80], [-.98, -.48, .645, .80], [-.2, .84, .62, .82]], privacy=0, day=0, amber=0)),
    # the sedan of the hired cars: black, now and then a cab
    'mkz': dict(
        whole='parked/SM_LincolnParked', bones='cars/SK_Lincoln_MKZ2020', lights='cars/SM_Lincoln_v_Lights', plates=('cars/SK_Lincoln_MKZ2020', 'M_Lincoln_License'),
        doors=D4(['cars/SM_LincolnDoor_Front_L', 'cars/SM_LincolnDoor_Front_R', 'cars/SM_LincolnDoor_Back_L', 'cars/SM_LincolnDoor_Back_R'], ['Door_Front_Left', 'Door_Front_Right', 'Door_Rear_Left', 'Door_Rear_Right']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior_Lincoln': 0, 'M_Glass': 'glass'}, atlas=['T_Interior_Lincoln'], gone=[(.015, .75, .075, .85)],
        logos=[(.030, .855, .068, .935), (.266, .485, .312, .524)], decals=[(.488, .602, .568, .624), (.620, .265, .706, .283)], drop=[(2.37, -.03, .58, 2.42, .03, .72)], roof=(-.05, 1.47)),
    'charger': dict(
        whole='parked/SM_ChargerParked', bones='cars/SK_Charger2020', lights='cars/SM_Lights_Charger2020', plates=('cars/SK_Charger2020', 'M_LicencePlate_DodgeCharger'), doors=D4(['cars/SM_DoorFL', 'cars/SM_DoorFR', 'cars/SM_DoorRL', 'cars/SM_DoorRR'], ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_Glass_Ext': 'glass'}, atlas=['T_ChargerParked_Interior'], gone=[(.74, .31, .84, .365)],
        logos=[(.205, .600, .362, .624), (.57, .945, .72, .99), (.0095, .0, .0215, .73), (.0225, .262, .029, .30)]),
    # the big black one that waits before the hotels
    'patrol': dict(
        whole='parked/SM_NissanPatrol2021_parked', bones='cars/SM_NissanPatrol2021', lights='cars/SM_lights_Patrol2021', plates=('cars/SM_NissanPatrol2021', 'M_License'), scale=(.97, .97, .97), doors=D4(['cars/SM_DoorFL_Patrol2021', 'cars/SM_DoorFR_Patrol2021', 'cars/SM_DoorRL_Patrol2021', 'cars/SM_DoorRR_Patrol2021'], ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']),
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_GlassExt': 'glass'}, atlas=['T_NissanParked'], gone=[(.40, .73, .47, .79), (.80, .62, .866, .642), (.687, .68, .7025, .765)], belt=1.25, drop=[(2.65, -.10, .935, 2.73, .10, 1.10), (-2.655, -.06, 1.31, -2.62, .06, 1.405)],
        logos=[(.572, .043, .608, .054), (.986, .119, .998, .165), (.802, .624, .856, .638), (.588, .722, .628, .752), (.377, .704, .396, .720), (0, .955, 1, .97), (0, .825, 1, .84)]),
    # what every second yellow cab is today, and the most common car of the city: a compact crossover
    'suv': dict(
        make=suv_body, bones='cars/SM_Etron', lights=suv_lights, scale=(.94, .957, 1.015), warp=suv_lines, wheel=1.03, plate_at={True: ((2.436, 0, .60), 0)}, plates=('cars/SM_Etron', 'M_LicensePlate'),
        hang={1: dict(at=(.93, .84, .7), poly=[(-.125, .15), (.965, .15), (.965, 1.09), (.93, 1.115), (.75, 1.235), (.5, 1.375), (.25, 1.475), (0, 1.53), (-.215, 1.545), (-.125, 1.05)]), 3: dict(at=(-.16, .87, .7), poly=[(-.125, .15), (-.125, 1.05), (-.215, 1.545), (-.9, 1.54), (-1.04, 1.505), (-1.235, 1.17), (-1.22, .95), (-1.12, .80), (-.98, .66), (-.86, .5), (-.80, .39), (-.78, .15)])},
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_mirror': 'mirror', 'MI_Interior_Etron': 0, 'M_Interior_Lincoln': 1, 'M_GlassExt_Etron': 'glass'}, atlas=[dict(d='T_AudiETron_Details_D', n='T_AudiETron_Details_N', o='T_AudiETron_Details_ORM'), 'T_Interior_Lincoln'],
        logos=[(.030, .855, .068, .935, 1), (.603, .149, .619, .162)],
        drop=[(2.36, -.16, .68, 2.44, .18, .81), (2.38, -.24, .46, 2.44, .24, .64)] + [(2.33, a, .44, 2.44, a + .05, .82) for a in (-.385, -.255, -.105, .055, .205, .335)], roof=(-.25, 1.60), belt=1.1, info=dict(privacy=.55, day=1, amber=0)),
    # police: the size of the big crossover they drive
    'cop': dict(
        make=suv_body, bones='cars/SM_Etron', lights=suv_lights, scale=(1.035, 1.02, 1.075), warp=suv_lines, wheel=1.07, dress=police, bar_at=-.10, plate_at={True: ((2.436, 0, .60), 0)}, plates=('cars/SM_Etron', 'M_LicensePlate'),
        hang={1: dict(at=(.93, .84, .7), poly=[(-.125, .15), (.965, .15), (.965, 1.09), (.93, 1.115), (.75, 1.235), (.5, 1.375), (.25, 1.475), (0, 1.53), (-.215, 1.545), (-.125, 1.05)]), 3: dict(at=(-.16, .87, .7), poly=[(-.125, .15), (-.125, 1.05), (-.215, 1.545), (-.9, 1.54), (-1.04, 1.505), (-1.235, 1.17), (-1.22, .95), (-1.12, .80), (-.98, .66), (-.86, .5), (-.80, .39), (-.78, .15)])},
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_black': 'under', 'own_mirror': 'mirror', 'MI_Interior_Etron': 0, 'M_Interior_Lincoln': 1, 'M_GlassExt_Etron': 'glass'}, atlas=[dict(d='T_AudiETron_Details_D', n='T_AudiETron_Details_N', o='T_AudiETron_Details_ORM'), 'T_Interior_Lincoln'],
        logos=[(.030, .855, .068, .935, 1), (.603, .149, .619, .162)],
        drop=[(2.36, -.16, .68, 2.44, .18, .81), (2.38, -.24, .46, 2.44, .24, .64)] + [(2.33, a, .44, 2.44, a + .05, .82) for a in (-.385, -.255, -.105, .055, .205, .335)], belt=1.1, info=dict(privacy=1, day=1, amber=0)),
    # the delivery van
    'van': dict(
        make=van, bones='trucks/SK_Sprinter', lights='trucks/SM_Sprinter_Lights', plates=('trucks/SK_Sprinter', 'M_Lincoln_License'), doors={1: ('trucks/SM_Sprinter_DoorL', 'Door_L'), 2: ('trucks/SM_Sprinter_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Details_Sprinter': 0, 'M_Details2_Sprinter': 1, 'M_Glass_Ext_Sprinter': 'glass', 'M_LightGlass_Ext_Sprinter': 'lens'}, atlas=['T_Details_Sprinter', 'T_Details2_Sprinter'], logos=[(0, .838, .66, .852, 1), (0, .948, .66, .962, 1), (.045, .892, .075, .908, 1), (.115, .897, .14, .934, 1)],
        drop=[(2.82, -.13, .74, 2.94, .14, .99)], belt=1.35, info=dict(privacy=0, day=1, amber=1, firm=1, side=[-2.6, .25, 1.25, 2.15])),
    'medic': dict(
        make=medic, bones='trucks/SK_Ambulance', lights='trucks/SM_Ambulance_Lights', plates=('trucks/SK_Ambulance', 'M_Lincoln_License1'), doors={1: ('trucks/SM_Ambulance_DoorL', 'Door_L'), 2: ('trucks/SM_Ambulance_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Details_Ambulance': 0, 'M_Details2_Amulance': 1, 'M_Glass_Ext': 'glass', 'M_Glass_LightsExt': 'lens', 'M_fakeGlasses_Ext': 'second'}, atlas=[dict(d='T_Details01_Ambulance_d', n='T_Details01_Ambulance_n', o='T_Details01_Ambulance_ORM'), dict(d='T_Details02_Ambulance_d', n='T_Details02_Ambulance_n', o='T_Details02_Ambulance_ORM')], beacon='M_Sirens_Ambulance',
        logos=[(.318, .727, .356, .800), (.646, .411, .704, .441, 1)], drop=[(2.77, -.11, .91, 2.86, .11, 1.035)], belt=1.35, info=dict(privacy=0, day=1, amber=0, medic=1, side=[-2.6, .5, .95, 2.05])),
    'truck': dict(
        make=box_truck, bones='trucks/SK_Ambulance', lights=truck_lights, plates=('trucks/SK_Ambulance', 'M_Lincoln_License1'), plate_at={False: ((-3.76, .62, .66), 0)}, doors={1: ('trucks/SM_Ambulance_DoorL', 'Door_L'), 2: ('trucks/SM_Ambulance_DoorR', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'own_paint': 'paint', 'own_roof': 'paint', 'own_alu': 0, 'own_dark': 0, 'M_Details_Ambulance': 0, 'M_Details2_Amulance': 1, 'M_Glass_Ext': 'glass', 'M_Glass_LightsExt': 'lens', 'M_fakeGlasses_Ext': 'second'}, atlas=[dict(d='T_Details01_Ambulance_d', n='T_Details01_Ambulance_n', o='T_Details01_Ambulance_ORM'), dict(d='T_Details02_Ambulance_d', n='T_Details02_Ambulance_n', o='T_Details02_Ambulance_ORM')],
        logos=[(.318, .727, .356, .800), (.646, .411, .704, .441, 1)], drop=[(2.77, -.11, .91, 2.86, .11, 1.035)], belt=1.35, info=dict(privacy=0, day=0, amber=0, firm=1, side=[-3.3, .2, 1.25, 2.95])),
    'benz': dict(
        whole='parked/SM_MercedesCCC_Parked', bones='cars/SK_MercedesCCC', lights='cars/SM_Light_MercedesCCC', plates=('cars/SK_MercedesCCC', 'SM_License'), doors={1: ('cars/SM_MercedesCCC_Door_Front_L', 'Door_L'), 2: ('cars/SM_MercedesCCC_Door_Front_R', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_Window_Ext': 'glass'}, atlas=['T_MercedesCCC_parked_interior'], gone=[(.64, .165, .70, .30)], logos=[(.77, .132, .814, .187), (.455, .222, .497, .262)], drop=[(2.28, -.08, .59, 2.32, .08, .725), (-2.28, -.045, .80, -2.25, .045, .895)]),
    'mini': dict(
        whole='parked/SM_Mini2021_parked', bones='cars/SK_Mini2021', lights='cars/SM_Lights_Mini2021', plates=('cars/SK_Mini2021', 'M_License1'), scale=(.835, .835, .835), doors={1: ('cars/SM_DoorL_Mini2021', 'Door_L'), 2: ('cars/SM_DoorR_Mini2021', 'Door_R')},
        slots={'Bodywork_Mat': 'paint', 'M_Interior': 0, 'M_GlassExt': 'glass'}, atlas=['T_Int_Mini2021_parked'], logos=[(.010, .060, .062, .095), (.728, .104, .756, .124)], drop=[(1.96, -.115, .90, 2.07, .115, .975)]),
}
