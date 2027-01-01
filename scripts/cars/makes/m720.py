"""McLaren 720S (2017). The skin is a creased net like the huracan's; its corners were measured in eight photographs (Wikimedia Commons)."""
from makes.huracan import *
from mesh import slab
NAME, LONG, WIDE, HIGH = 'm720', 4.543, 1.930, 1.196
#        splitter: bottom, front edge, its top | lip over the mouth, edge of the nose, front of the bonnet, bonnet, foot of the windscreen, middle, header, roof | top, two of the rear cover, its foot | tail lip, below it, upper edge of the bumper, its foremost line, bottom
OVER = dict(
    a=[(2.100, 0, .105), (2.240, 0, .140), (2.232, 0, .182), (2.205, 0, .285), (2.292, 0, .430), (2.135, 0, .510), (1.72, 0, .655), (1.330, 0, .765), (.870, 0, .975), (.420, 0, 1.143), (-.08, 0, 1.212), (-.60, 0, 1.156), (-1.04, 0, 1.070), (-1.50, 0, .945), (-1.89, 0, .804), (-2.135, 0, .769), (-2.10, 0, .745), (-2.170, 0, .615), (-2.250, 0, .490), (-2.05, 0, .25)],
    b=[(2.090, .25, .105), (2.212, .25, .142), (2.204, .25, .182), (2.175, .25, .288), (2.260, .28, .430), (2.090, .27, .515), (1.72, .33, .648), (1.300, .33, .766), (.850, .31, .970), (.410, .30, 1.130), (-.08, .29, 1.198), (-.61, .29, 1.142), (-1.04, .29, 1.055), (-1.50, .25, .925), (-1.88, .10, .806), (-2.137, .25, .779), (-2.10, .25, .752), (-2.165, .25, .600), (-2.245, .25, .490), (-2.05, .25, .25)],
    c=[(2.020, .52, .108), (2.145, .52, .145), (2.135, .52, .178), (2.075, .52, .320), (2.125, .53, .425), (1.920, .46, .580), (1.55, .56, .695), (1.080, .62, .771), (.680, .645, .935), (.400, .545, 1.075), (-.10, .555, 1.106), (-.55, .545, 1.045), (-1.00, .485, .955), (-1.50, .445, .900), (-1.865, .215, .812), (-2.125, .48, .803), (-2.085, .48, .775), (-2.125, .48, .610), (-2.180, .50, .470), (-2.02, .50, .25)],
    k=[(1.90, .74, .108), (2.045, .715, .145), (2.010, .73, .175), (1.955, .735, .250), (1.945, .735, .400), (1.78, .735, .628), (1.40, .78, .745), (.950, .735, .782), (.780, .755, .787), (.400, .745, .796), (-.10, .72, .840), (-.50, .65, .890), (-.93, .520, .925), (-1.40, .66, .917), (-1.76, .70, .890), (-2.04, .67, .812), (-2.00, .68, .780), (-2.05, .68, .600), (-2.08, .70, .430), (-1.95, .70, .25)],
    d=[(1.76, .865, .108), (1.90, .835, .145), (1.86, .845, .210), (1.84, .855, .330), (1.80, .855, .430), (1.68, .880, .600), (1.42, .925, .672), (1.05, .925, .745), (.78, .900, .740), (.40, .895, .740), (-.10, .915, .755), (-.50, .920, .800), (-.95, .905, .845), (-1.42, .885, .862), (-1.74, .835, .865), (-1.90, .820, .785), (-1.875, .850, .755), (-1.90, .900, .620), (-1.90, .920, .420), (-1.85, .900, .20)])
SIDE = dict(
    e=[(1.63, .905, .500), (1.40, .950, .590), (1.07, .957, .620), (.78, .920, .685), (.42, .900, .580), (-.10, .935, .610), (-.42, .955, .680), (-.95, .962, .700), (-1.42, .968, .740), (-1.76, .945, .700)],
    f=[(1.62, .912, .400), (1.40, .950, .450), (1.07, .950, .500), (.78, .915, .625), (.42, .850, .385), (-.10, .872, .400), (-.42, .935, .470), (-.95, .960, .500), (-1.42, .968, .500), (-1.78, .955, .500)],
    g=[(1.62, .915, .250), (1.40, .940, .270), (1.07, .955, .330), (.80, .950, .590), (.42, .957, .352), (-.10, .925, .352), (-.42, .945, .365), (-.95, .955, .330), (-1.42, .965, .300), (-1.80, .945, .330)],
    h=[(1.60, .915, .130), (1.38, .925, .125), (1.06, .945, .125), (.78, .953, .130), (.40, .950, .135), (-.10, .940, .140), (-.42, .935, .145), (-.95, .940, .150), (-1.42, .945, .160), (-1.76, .930, .180)])
EDGES = [('|3', 'a', 'd', 3), ('|2', 'a', 'd', 3), ('|1', 'a', 'd', 3), ('|15', 'a', 'd', 3), ('|16', 'a', 'd', 2), ('|17', 'a', 'd', 2), ('c', 7, 12, 2), ('k', 7, 12, 3), ('c', 12, 14, 2), ('g', 4, 7, 3)]
def body(steps=3): return Net(OVER, SIDE, EDGES, steps)
def black(net, steps=3):
    """Which triangles of the net belong to the black canopy: windscreen pillars, roof, cover of the engine. They are known by the face of the cage they come from, so the colour ends exactly on a line of the net."""
    k = 4 ** steps; n = len(OVER['a']) - 1; f = np.zeros((4 * n + 4 * (n - 8)) * k, bool); assert len(net.P) == 2 * len(f), (len(net.P), len(f))
    for j, (a, b) in enumerate(((7, 14), (7, 14), (7, 12))): f[(j * n + a) * k:(j * n + b) * k] = True
    return np.r_[f, f]
def stalk(c, A, B, r0, r1):
    """A painted arm from the door to the mirror."""
    A, B = np.array(A, float), np.array(B, float); w = norm(B - A); u = norm(np.cross(w, [0, 0, 1.])); v = np.cross(u, w); t = np.linspace(0, 2 * np.pi, 9)[:-1]; R = np.stack([np.cos(t), np.sin(t)], 1); n = R[:, :1] * u + R[:, 1:] * v; P = np.r_[A + n * r0, B + n * r1]; k = np.arange(8); j = (k + 1) % 8
    q = loose(P, np.r_[n, n], np.r_[np.c_[k, j, j + 8], np.c_[k, j + 8, k + 8]], 'paint'); c.extra += [q, mirrored(q)]
def steady(s):
    """A ray exactly in the middle of the car can slip through the seam of its two halves and meet the other end of the car: it is laid a hair beside the seam."""
    rays = s._rays; s._rays = lambda uv: rays(np.c_[np.where(np.abs(uv[:, 0]) < 1e-4, 1e-4, uv[:, 0]), uv[:, 1]])
def apart(made, by=.0006):
    """The door and the body along the cut of the door stand half a millimetre apart, so that no corner belongs to both: where corners coincide, the thinning of the dark pieces ties the two together, and threads hang between them once the door swings open."""
    q, lit, car = made; X = q.P[..., 0]; far = np.ptp(X, axis=1) > 2.5; m = np.median(X, axis=1)[:, None]; q.P[..., 0] = np.where(far[:, None] & (np.abs(X - m) > 2), m, X)  # a corner whose ray slipped through
    for h in car.hang.values():
        L = shapely.Polygon(h['poly']); ring = L.exterior
        for s in (1, -1):
            q, k = slab(q, q.C[:, 1] * s > h.get('y', .55), h['poly']); m = ~k & (q.C[:, 1] * s > h.get('y', .55) - .02); P = q.P[m]; X = P[..., [0, 2]].reshape(-1, 2); near = np.flatnonzero(shapely.distance(shapely.points(X), ring) < 2e-5)
            t = ring.project(shapely.points(X[near])); A, B = (shapely.get_coordinates(ring.interpolate((t + d) % ring.length)) for d in (-.004, .004)); w = norm(B - A); n = np.c_[w[:, 1], -w[:, 0]]; n *= np.where(shapely.contains_xy(L, X[near] + n * .002), -1, 1)[:, None]; P = P.reshape(-1, 3); P[near, 0] += n[:, 0] * by; P[near, 2] += n[:, 1] * by; q.P[m] = P.reshape(-1, 3, 3)
    return q, lit, car
ENTRY = dict(plate_at={True: ((2.305, 0, .365), 0), False: ((-2.258, 0, .508), 0)}, far=(2950, 900), last=0, belt=.92, room=((-.20, 0, .000), (.88, .90, .78)), rooms=('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-.42, -.83, .24, 1.29, .83, 1.40)), mirror=dict(at=(.600, .985, .895), w=.20, h=.110, d=.15, reach=.05), info=dict(privacy=.35, day=1, amber=0))
def build(e=None):
    c = Cage(body(), hubs=((1.200, .837, .336), (-1.470, .8145, .336)), r=.336); c.arch(True, .362); c.arch(False, .392); half = lambda g: shapely.intersection(g, shapely.box(0, -9, 99, 99)); flag = black(c.net)
    # ---- seen from the side: windows, door, the dark eye behind the front bumper, the intake in the rear corner of the sill
    with c.on('side') as s:
        S = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p))
        post = L(('*', -.318, .84), ('*', -.398, 1.12)).buffer(.022); w = S(('*', .785, .792), (.45, .800), (.10, .825), (-.10, .844), (-.30, .872), (-.50, .895), (-.70, .913), ('*', -.868, .932), (-.70, .994), (-.50, 1.043), (-.30, 1.076), (-.10, 1.092), (.10, 1.090), (.30, 1.055), (.45, .992), (.60, .910))
        c.gap('', [('*', -.395, 1.082), ('*', -.322, .876)], .006); s.plate(shapely.intersection(post, w), .0045, 'gloss'); s.plate(shapely.intersection(post, w), .02, 'dark'); c.window(w, .016)
        door = [(1.011, .770), (.986, .741), (.942, .683), (.905, .596), (.868, .48), (.845, .32), ('*', .832, .150), (.457, .171), (.105, .194), ('*', -.252, .262), (-.302, .385), (-.330, .428), (-.366, .528), (-.411, .659), (-.430, .740), (-.437, .808), ('*', -.462, .865)]; c.gap('', [('*', .935, .783)] + door)
        c.doors(_1=dict(at=(.97, .87, .5), line=[(.800, .788), (.935, .783)] + [p[-2:] for p in door] + [(-.350, .880), (-.425, 1.070), (-.30, 1.079), (-.10, 1.095), (.10, 1.093), (.30, 1.058), (.45, .995), (.60, .913)]))
        c.gap('', [('*', -.252, .262), (-.577, .341), (-.861, .405), ('*', -1.105, .478)]); c.gap('', [('*', -1.845, .757), (-1.737, .722), ('*', -1.640, .700)])
        c.reflector(S(('*', 1.462, .556), ('*', 1.532, .550), ('*', 1.592, .499), ('*', 1.497, .504)), M='amber')
        with s.deep(): c.grille(S(('*', 1.500, .494), ('*', 1.596, .490), (1.655, .418), (1.716, .322), (1.704, .294), (1.660, .281), ('*', 1.556, .281), (1.535, .395)), [(L(('*', 1.60, .47), ('*', 1.60, .27)).buffer(.010), 'gloss', .03)], deep=.07, edge='gloss', lip=.004, thick=.03)
        with s.deep(): c.opening(S(('*', -.583, .290), (-.506, .256), (-.429, .228), (-.313, .203), ('*', -.235, .205), (-.285, .240), (-.366, .265), (-.482, .288)), .08, 'dark', .004)
        c.clad(S(('*', .828, .142), (.457, .164), (.105, .187), ('*', -.215, .245), ('*', -.232, .192), ('*', -.36, .182), ('*', -.80, .05), ('*', .828, .05)), .003, .003, M='clad')
        c.reflector(S(('*', -1.862, .676), ('*', -1.845, .687), ('*', -1.690, .656), ('*', -1.712, .636)))
    # ---- from the front: the eye sockets, the wide mouth with its two vanes, the splitter
    with c.on('front') as s:
        steady(s)
        F = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); eye = lambda y, z, r: Point(y, z).buffer(r, 12)
        head = F(('*', .481, .457), (.500, .480), (.567, .531), (.650, .581), (.727, .617), (.815, .646), (.865, .637), (.884, .600), (.879, .525), (.853, .450), (.790, .385), (.670, .400), (.530, .435)); pod = F((.866, .615), (.833, .632), (.727, .608), (.668, .577), (.660, .553), (.700, .545), (.752, .552), (.840, .552), (.872, .570)); strip = shapely.intersection(L(('*', .874, .506), (.767, .489), ('*', .622, .463)).buffer(.0095, cap_style='flat'), head.buffer(-.006))
        c.lamp(head, [(strip, 'left', 'white', .008), (eye(.820, .595, .021), 'low', 'bulb', .018), (eye(.755, .583, .017), 'low', 'bulb', .018), (eye(.705, .570, .013), 'low', 'bulb', .018)], deep=.055, ground='gloss', parts=[(shapely.difference(head, head.buffer(-.005)), 'gun', .003), (pod, 'silver', .024)])
        mouth = half(F(('*', 0, .285), (.20, .285), (.40, .305), (.50, .322), (.60, .319), (.685, .272), (.738, .214), ('*', .692, .152), (.60, .160), (.50, .177), (.30, .183), ('*', 0, .187))); vane = L(('*', .225, .165), (.30, .235), ('*', .43, .325)).buffer(.013); out_ = F(('*', .32, .15), ('*', .80, .15), ('*', .80, .4), ('*', .47, .4))
        with s.deep(): c.grille(mouth, [(vane, 'gloss', .012), (shapely.intersection(honeycomb(out_, .050, .024, .0035), out_), 'gloss', .060), (half(L(('*', 0, .236), ('*', .26, .236)).buffer(.006)), 'gloss', .035)], deep=.12, edge='gloss', lip=.004, thick=.02)
        c.clad(half(F(('*', 0, .186), (.30, .182), (.50, .176), (.60, .159), ('*', .692, .151), ('*', .72, .05), ('*', 0, .05))), .010, .004, M='gloss')
    # ---- from above: bonnet with its two slots, windscreen, the glass over the engine and its chimney
    with c.on('roof') as s:
        steady(s)
        flip = lambda q: [(*p_[:-2], p_[-1], p_[-2]) for p_ in q]  # written as (y, x)
        R = lambda *p: s.area('', flip(p)); gap = lambda *p: c.gap('', flip(p))
        g = half(R(('*', 0, 1.341), (.283, 1.325), (.460, 1.245), (.646, 1.067), ('*', .733, .942), (.685, .746), (.611, .562), ('*', .552, .420), (.428, .421), (.257, .423), ('*', 0, .424))); c.window(g, .020)
        gap(*[(0, 2.175), (.128, 2.167), (.207, 2.156), (.269, 2.128), (.356, 2.049), (.454, 1.899), (.545, 1.757), (.627, 1.574), (.695, 1.381), (.690, 1.256), ('*', .633, 1.124)]); gap(*[('*', .945, 1.38), (.895, 1.48), (.805, 1.591), (.668, 1.734), (.566, 1.843), ('*', .462, 1.886)])
        with s.deep(): c.opening(R((.541, 1.435), (.515, 1.431), (.470, 1.539), (.400, 1.737), (.391, 1.772), (.412, 1.772), (.475, 1.628)), .05, 'dark', .004)
        g = half(R(('*', 0, -.640), (.28, -.630), ('*', .455, -.650), (.415, -.95), ('*', .285, -1.335), ('*', 0, -1.385))); pane = s.sym(half(R(('*', 0, -.668), ('*', .432, -.676), (.395, -.95), ('*', .268, -1.310), ('*', 0, -1.358)))); g = c.take(g); rest = shapely.difference(g, pane)
        s.wall(g, 0, .016, 'gloss', lip=.002); s.plate(shapely.intersection(pane, g.buffer(-.002)), .004, 'glass', .05); s.plate(rest.buffer(-.0019), .008, 'gloss', .05); s.wall(shapely.intersection(rest, g.buffer(-.003)).buffer(-.001), .008, .020, 'dark')
        hole = half(R(('*', 0, -1.440), (.147, -1.436), (.199, -1.482), (.236, -1.588), ('*', .190, -1.642), ('*', 0, -1.652)))
        with s.deep(): c.grille(hole, [(shapely.intersection(bars(hole, .024, .007), hole), 'gloss', .018)], deep=.06, edge='gloss', lip=.003)
        with s.deep(): c.opening(R((.515, -1.47), (.415, -1.66), (.300, -1.800), (.262, -1.825), (.290, -1.765), (.355, -1.69), (.455, -1.55)), .045, 'dark', .003)
        gap(*[(0, -1.919), (.139, -1.919), (.294, -1.913), (.474, -1.886), (.607, -1.826), (.724, -1.761), (.815, -1.722), (.858, -1.735), ('*', .872, -1.80)])
        c.strip('', flip([(.655, -.72), (.705, -.60), ('*', .765, -.37)]), .012, 'dark')
    # ---- from behind: light blades under the lip, mesh with two high pipes, the painted beam with its reflectors over the diffuser
    with c.on('rear') as s:
        steady(s)
        B = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); eye = lambda y, z, r: Point(y, z).buffer(r, 20)
        tail = B(('*', .352, .768), (.450, .776), (.560, .783), (.690, .780), ('*', .822, .752), ('*', .850, .738), ('*', .828, .720), (.692, .744), (.560, .748), (.450, .743), ('*', .366, .736)); cut = lambda a, b, d=.004: shapely.intersection(shapely.box(a, .6, b, .9), tail.buffer(-d)); up = shapely.affinity.translate(tail, 0, .020); low = shapely.affinity.translate(tail, 0, -.020)
        c.lamp(tail, [(cut(.352, .445), 'reverse', 'white', .004), (shapely.intersection(cut(.452, .745), up), 'tail', 'red', .004), (shapely.difference(cut(.452, .745), up.buffer(.003)), 'brake', 'red', .008), (cut(.752, .86), 'left', 'red', .006)], deep=.030, ground='gloss')
        u = (.290, .680); out, inn = eye(*u, .056), eye(*u, .049); c.take(out); r = shapely.difference(out, inn); s.wall(r, -.030, .06, 'steel', lip=.003, out=True); s.plate(r.buffer(-.0028), -.030, 'steel', .015); s.wall(inn, -.030, .10, 'steel'); s.plate(inn, .10, 'dark', .03)
        band = shapely.difference(half(B(('*', 0, .742), ('*', .250, .750), ('*', .360, .762), (.450, .764), (.560, .768), (.692, .764), ('*', .842, .731), ('*', .835, .715), (.790, .645), (.708, .606), (.567, .608), (.377, .622), (.335, .598), (.300, .590), (.265, .598), (.232, .628), ('*', 0, .635))), shapely.union_all([out.buffer(.0005), tail.buffer(.0005)])); m1 = B(('*', .378, .715), (.567, .730), (.715, .717), ('*', .800, .700), (.765, .655), (.690, .636), (.560, .643), ('*', .378, .655)); m2 = half(B(('*', 0, .712), ('*', .205, .708), ('*', .222, .662), ('*', 0, .656)))
        with s.deep(): c.grille(band, [(shapely.intersection(honeycomb(m, .040, .019, .003), m), 'gun', .022) for m in (m1, m2)] + [(shapely.difference(m, m.buffer(-.005)), 'gun', .020) for m in (m1, m2)], deep=.05, edge='gloss', lip=.004, thick=.01)
        c.reflector(B(('*', .312, .497), ('*', .497, .488), ('*', .508, .470), ('*', .323, .466)))
        with s.deep(): c.opening(B(('*', .285, .560), (.400, .552), (.520, .532), ('*', .590, .506), ('*', .470, .514), ('*', .292, .520)), .08, 'dark', .004)
        under_ = half(B(('*', 0, .432), (.207, .450), (.420, .458), ('*', .600, .452), (.690, .420), ('*', .790, .310), ('*', .715, .262), (.627, .290), (.394, .289), ('*', 0, .286)))
        with s.deep(): c.grille(under_, [(L(('*', .345, .47), ('*', .375, .28)).buffer(.016), 'gloss', .015), (half(L(('*', 0, .352), (.40, .360), ('*', .72, .380)).buffer(.007)), 'gun', .035)], deep=.12, edge='dark', lip=.004, thick=.03)
        c.raised(half(unary_union([L(('*', y, .262), ('*', y + .01, .16)).buffer(.008) for y in (.16, .36, .56)])), 'gloss', .05, .01, .002)
        c.clad(half(B(('*', 0, .285), (.394, .288), (.627, .289), ('*', .714, .261), ('*', .850, .225), ('*', .850, .05), ('*', 0, .05))), .003, .004, M='clad')
    stalk(c, (.735, .885, .735), (.625, .935, .855), .030, .017)
    c.floor(end=-1.80); c.extra.append(loose([(-1.80, -.62, .125), (-1.80, .62, .125), (-2.06, .74, .235), (-2.06, -.74, .235)], np.tile([-.3, 0, -1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'dark')); under(c)
    def roof(C, N): T, i, _ = c.net.bvh.hit(C + N * .01, -N, .05); return (i >= 0) & np.r_[flag, flag][np.maximum(i, 0)]
    r1 = .264 - .010; k = dict(rim=20, face=spokes('straight', 10, r1, hub=.066, w=.030, end=.018, fillet=.008), M='silver', side='gun', caliper='amber', disc=.190)
    return apart(c.finish(paints=[(lambda C, N: (C[:, 2] < .16) & (N[:, 2] < -.45) | (C[:, 2] < .108), 'dark'), (roof, 'gloss')], cabin=(-.8, 1.05, .80), bare=lambda C: (C[:, 0] > .45) & (np.abs(C[:, 1]) > .62) & (C[:, 2] < 1.0), wheel=wheel(R=.336, w=.245, **k), wheel_rear=wheel(R=.336, w=.305, **k), dx=-.015))
