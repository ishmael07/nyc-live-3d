"""The CARLA bodies the makes are bent from: what stays of each (glass house, roof, bonnet, doors above the belt), what its triangles are made of, and where its lines run. All of it below the windows is replaced by a sheet (panel.py).

Lines are given in three dimensions with names; a car in makes/ gives the same names at the places they have there (car.py). Between two names the curves are matched by their length.
    middle: over the middle of the car: hood (front edge of the bonnet), cowl (its rear edge), wind (foot of the windscreen), header (its top), roof…, rear (end of the roof or spoiler), glass (foot of the rear window)
    belt, head: lower and upper edge of the side windows from front to back; hoodline: the gap between bonnet and wing; foot: lower edge of the rear window to its corner (b) and up its side; spoiler: the edge at the end of the roof"""
from mesh import *; from panel import tinted, join, loose, mirrored
class Base: pass
def _feel(q, o, d, far=60): b = Bvh(q.P); T, i, _ = b.hit(np.asarray(o, float), np.tile(np.asarray(d, float), (len(o), 1)), far); return np.asarray(o, float) + np.asarray(d, float) * T[:, None], i >= 0
def over(q, xs, y=.006):
    """The line one feels from above -> [(name, x, y, z), …]; xs: [(name or None, x), …], between them it feels every 6 cm."""
    X = []; 
    for (n, a), (_, b) in zip(xs[:-1], xs[1:]): k = max(1, int(abs(a - b) / .06)); X += [(n, a)] + [(None, a + (b - a) * i / k) for i in range(1, k)]
    X += [xs[-1]]; P, ok = _feel(q, [[x, y, 4.] for _, x in X], [0, 0, -1.]); return [(n or '', p[0], 0., p[2]) for (n, _), p, k in zip(X, P, ok) if k or n]
def beside(q, pts, close=1.5):
    """Puts points seen from the side on the skin of the left side: [(name, x, z)] -> [(name, x, y, z)]"""
    P, ok = _feel(q, [[p[-2], close, p[-1]] for p in pts], [0, -1., 0], close); assert ok.all(), [p for p, k in zip(pts, ok) if not k]; return [(p[0] if isinstance(p[0], str) else '', *v) for p, v in zip(pts, P)]
def pick(q, m, M): q.k['M'] = np.where(m, M, q.M); return q
def shells(q): s = q.shells(); n = s.max() + 1; lo, hi = np.full((n, 3), 9.), np.full((n, 3), -9.); [(np.minimum.at(lo[:, k], s, q.P[..., k].min(1)), np.maximum.at(hi[:, k], s, q.P[..., k].max(1))) for k in range(3)]; return s, lo, hi
def bright(q, tex, orm):
    """Which triangles show metal in their picture, and how bright they are."""
    a, b = dds(tex), dds(orm); u = q.UV.mean(1) % 1; y, x = (u[:, 1] * a.shape[0]).astype(int), (u[:, 0] * a.shape[1]).astype(int); return b[y, x, 2] > 128, a[y, x, :3].astype(float).mean(1)
def named(q, rules):
    """M of the source -> what it is here ('paint', 'glass', a field of CELLS) or None: it goes."""
    M = q.M; keep = np.array([rules.get(m, 'dark') is not None for m in M]); q, M = q.cut(keep), M[keep]; return join([tinted(q.cut(M == m), rules.get(m, 'dark')) for m in sorted(set(M))])
def etron():
    """A crossover: glass house of five windows, flat bonnet. Good for all SUVs of a compact and middle size."""
    b = Base(); q = carla('cars/SM_Etron'); H = q.bones; b.hubs = {k: H[k] for k in H if k.startswith('Wheel')}; b.r = .379; q = q.cut(~np.isin(q.M, ['MI_Wheels_Etron', 'M_LicensePlate'])); A = dds('T_AudiETron_Bodywork_D')[..., 0]; n = A.shape[0]; k = np.random.default_rng(1).dirichlet((1, 1, 1), 24); u = np.einsum('kc,tcd->tkd', k, q.UV) % 1; body = q.M == 'Bodywork_Mat'; dark = body & ((A[(u[..., 1] * n).astype(int), (u[..., 0] * n).astype(int)] < 110).mean(1) > .5); metal, light = bright(q, 'T_AudiETron_Details_D', 'T_AudiETron_Details_ORM'); s, lo, hi = shells(q); size = np.bincount(s)
    inner = q.M == 'MI_Interior_Etron'; whole = lambda x: ((lo >= np.array(x[:3])) & (hi <= np.array(x[3:]))).all(1)[s]; room = whole((-1.35, -.85, .45, .40, .85, 1.46)) & (size[s] > 400) | whole((.86, .2, .84, 1.10, .58, 1.17)); arms = (lo[:, 0] > .5) & (hi[:, 0] < .82) & (np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])) > .79) & (lo[:, 2] > 1.07) & (hi[:, 2] < 1.15)
    rails = whole((-1.8, -.65, 1.4, .8, .65, 1.75)) & inner & (np.abs(q.C[:, 1]) > .42) & (q.C[:, 2] > 1.55); fin = whole((-1.5, -.1, 1.55, -1.1, .1, 1.7)); trim = inner & metal & (light > 90) & (q.C[:, 2] > 1.02) & (np.abs(q.C[:, 1]) > .5); q.k['M'] = np.where(inner, np.where(trim, 'trim', 'dark'), np.where(dark, 'dark', 'paint')); q.k['M'] = np.where(rails, 'rail', np.where(fin & ~body, 'fin', q.M)); q = q.cut(~(inner & room) & ~arms[s]); g = carla('cars/SM_GlassExt1_etron'); g.k['M'] = np.full(len(g), 'glass')
    b.q = Soup(**{k: np.concatenate([q.k[k], g.k[k]]) for k in ('P', 'N', 'UV', 'M')}); b.glass = g; skin = b.q.cut(np.isin(b.q.M, ['paint', 'dark', 'glass'])); solid = b.q.cut(np.isin(b.q.M, ['paint'])); rim = b.q.cut(np.isin(b.q.M, ['paint', 'trim', 'glass']))
    b.lines = dict(middle=over(skin, [('hood*', 2.34), ('cowl*', 1.22), ('wind*', 1.10), ('header*', .46), ('roof', -.5), ('rear*', -1.90)]) + [('glass*', *_feel(skin, [[-3, 0, 1.19]], [1, 0, 0.])[0][0])], belt=beside(rim, [('a*', .885, 1.092), (.4, 1.122), ('b', -.16, 1.144), (-.9, 1.168), (-1.25, 1.178), ('d*', -1.53, 1.188)]), head=beside(rim, [('a*', .885, 1.092), (.75, 1.2), (.5, 1.342), (.3, 1.432), (.1, 1.488), ('b', -.17, 1.524), (-.5, 1.53), (-.9, 1.51), (-1.1, 1.482), ('c*', -1.262, 1.445), ('d*', -1.53, 1.188)]), hoodline=[(n, *p) for n, p in zip(('a*', '', '', 'd*'), _feel(solid, [[1.10, .77, 3], [1.5, .73, 3], [1.9, .64, 3], [2.28, .50, 3]], [0, 0, -1.])[0])],
        foot=[('a*', -2.16, 0, 1.19), (-2.13, .30, 1.19), (-2.09, .48, 1.19), ('b*', -2.045, .60, 1.19), (-1.95, .60, 1.25), (-1.86, .60, 1.30), ('c*', -1.71, .60, 1.36)], spoiler=[('a*', -1.93, 0, 1.50), (-1.91, .30, 1.50), (-1.87, .42, 1.50), ('b*', -1.80, .48, 1.50)])
    b.doors = {1: dict(at=(.93, .84, .7), above=[(.93, 1.115), (.75, 1.235), (.5, 1.375), (.25, 1.475), (0, 1.53), (-.215, 1.545), (-.125, 1.05)]), 3: dict(at=(-.16, .87, .7), above=[(-.125, 1.05), (-.215, 1.545), (-.9, 1.54), (-1.04, 1.505), (-1.235, 1.17)])}; return b
def _parked(name, glass, keep, mirror, roof=None):
    """A parked car in one piece: its paint, its panes, of the rest only what lies round the windows (keep: boxes, y without sign)."""
    b = Base(); q = carla(name); C = q.C * [1, 0, 1] + np.abs(q.C) * [0, 1, 0]; s, lo, hi = shells(q); inside = lambda x: ((C > x[:3]) & (C < x[3:])).all(1); m = np.zeros(len(q), bool)
    for x in keep: m |= inside(x)
    a = np.minimum(np.abs(lo[:, 1]), np.abs(hi[:, 1])); arm = (lo[:, 0] > mirror[0]) & (hi[:, 0] < mirror[1]) & (a > mirror[2]) & (lo[:, 2] > mirror[3]); fin = (hi[:, 0] - lo[:, 0] < .35) & (hi[:, 1] - lo[:, 1] < .12) & (np.abs(lo[:, 1] + hi[:, 1]) < .1) & (lo[:, 2] > 1.38); body = q.M == 'Bodywork_Mat'; g = q.M == glass; M = np.where(body, 'paint', np.where(g, 'glass', 'trim')); M = np.where(body & fin[s], 'fin', M); ok = (body | g & (C[:, 2] > .97) | m) & ~arm[s]
    if roof is not None: M = np.where(g & inside(roof), 'paint', M)
    q.k['M'] = M.astype(object); b.q = q.cut(ok); b.glass = b.q.cut(b.q.M == 'glass'); return b, b.q.cut(np.isin(b.q.M, ['paint', 'glass', 'trim'])), b.q.cut(b.q.M == 'paint')
down = lambda q, L: [(n, *p) for (n, _, _), p in zip(L, _feel(q, [[x, y, 3.] for _, x, y in L], [0, 0, -1.])[0])]
def sedan():
    """Four doors and a boot, windows of three panes, the last one rounded: for sedans of a middle and a large size."""
    b, skin, solid = _parked('parked/SM_ChargerParked', 'M_Glass_Ext', [(-1.30, .60, 1.02, .90, .86, 1.46), (.85, 0, .94, 1.32, .80, 1.12)], (.50, .82, .78, .90))
    b.lines = dict(middle=over(skin, [('hood*', 2.42), ('cowl*', 1.262), ('wind*', 1.17), ('header*', .44), ('roof', -.30), ('rear*', -.98), ('glass*', -1.83), ('deck*', -2.38)]), belt=beside(skin, [('a*', .80, 1.036), (.2, 1.048), ('b', -.22, 1.060), (-.8, 1.078), ('d*', -1.225, 1.092)]), head=beside(skin, [('a*', .80, 1.036), (.60, 1.165), (.40, 1.275), (.20, 1.350), (0, 1.392), ('b', -.30, 1.405), (-.70, 1.388), (-.95, 1.350), ('c*', -1.17, 1.275), ('d*', -1.225, 1.092)]),
        hoodline=down(solid, [('a*', 1.12, .79), ('', 1.5, .785), ('', 1.9, .76), ('d*', 2.30, .56)]), foot=down(skin, [('a*', -1.84, 0), ('', -1.82, .30), ('b*', -1.755, .60), ('', -1.4, .60), ('c*', -1.0, .588)]), deck=down(solid, [('a*', -2.395, 0), ('', -2.36, .30), ('', -2.28, .50), ('b*', -2.12, .66)]),
        haunch=beside(solid, [('a*', -1.32, 1.112), ('', -1.45, 1.135)]) + down(solid, [('b', -1.62, .705), ('', -1.80, .665), ('c*', -2.02, .655)]))  # over the shelf of the rear wings: who lets the sheet begin here keeps nothing of it
    b.doors = {1: dict(above=[(.90, 1.02), (.82, 1.055), (.62, 1.185), (.40, 1.30), (.20, 1.372), (0, 1.412), (-.32, 1.424), (-.235, 1.05)]), 3: dict(above=[(-.235, 1.05), (-.32, 1.424), (-.70, 1.406), (-.97, 1.37), (-1.205, 1.29), (-1.25, 1.09)])}; return b
def coupe():
    """Two doors, one long arched window, a roof that falls to a short boot: for coupes and, bent far, for sports cars."""
    b, skin, solid = _parked('parked/SM_MercedesCCC_Parked', 'M_Window_Ext', [(-1.32, .48, .985, .86, .84, 1.42), (.82, 0, .93, 1.06, .76, 1.06)], (.38, .72, .74, .88), roof=(-.70, 0, 1.36, .14, .56, 1.6))
    b.lines = dict(middle=over(skin, [('hood*', 2.25), ('cowl*', 1.005), ('wind*', .93), ('header*', .30), ('roof', -.30), ('rear*', -1.22), ('glass*', -1.84), ('deck*', -2.22)]), belt=beside(skin, [('a*', .795, .998), (.3, 1.016), ('b', -.45, 1.040), (-.9, 1.066), ('d*', -1.24, 1.121)]), head=beside(skin, [('a*', .795, .998), (.60, 1.128), (.40, 1.238), (.20, 1.312), (0, 1.336), ('b', -.20, 1.340), (-.50, 1.326), (-.80, 1.285), (-1.05, 1.210), ('d*', -1.24, 1.121)]),
        hoodline=down(solid, [('a*', 1.02, .755), ('', 1.3, .795), ('', 1.7, .775), ('d*', 2.18, .50)]), foot=down(skin, [('a*', -1.85, 0), ('', -1.80, .30), ('b*', -1.635, .535), ('', -1.4, .535), ('c*', -1.18, .52)]), deck=down(solid, [('a*', -2.205, 0), ('', -2.17, .30), ('', -2.10, .50), ('b*', -1.98, .62)]))
    b.doors = {1: dict(above=[(.86, .985), (.80, 1.02), (.60, 1.158), (.40, 1.268), (.20, 1.343), (0, 1.368), (-.20, 1.372), (-.44, 1.360), (-.455, 1.03)])}; return b
_made = {}
def base(name):
    """The body of that name; a function that makes one (a file in makes/ may have a body of its own); or one that is made."""
    if not isinstance(name, str): return name() if callable(name) else name
    if name not in _made: _made[name] = globals()[name]()
    return _made[name]
