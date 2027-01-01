"""Audi R8 coupe, second generation with the face of 2019. The skin is a creased net like the huracan's; its corners were measured in seven photographs (Wikimedia Commons)."""
from makes.huracan import *
from makes.m720 import apart, steady
NAME, LONG, WIDE, HIGH = 'r8', 4.429, 1.940, 1.236
#        splitter: bottom, front edge, its top | middle of the grille, edge of the nose, front of the bonnet, bonnet, foot of the windscreen, middle, header, roof | top of the rear window, two of it, lid | tail lip, below it, lower edge of the lamps, shelf of the bumper, bottom
OVER = dict(
    a=[(2.08, 0, .115), (2.228, 0, .150), (2.222, 0, .205), (2.238, 0, .380), (2.185, 0, .552), (2.11, 0, .605), (1.72, 0, .745), (1.255, 0, .842), (.85, 0, 1.030), (.467, 0, 1.176), (-.02, 0, 1.244), (-.515, 0, 1.184), (-1.00, 0, 1.078), (-1.50, 0, .948), (-1.80, 0, .874), (-2.035, 0, .846), (-2.045, 0, .812), (-2.085, 0, .680), (-2.205, 0, .515), (-2.10, 0, .22)],
    b=[(2.06, .33, .115), (2.204, .33, .155), (2.197, .33, .210), (2.208, .33, .380), (2.165, .34, .558), (2.07, .34, .610), (1.70, .34, .745), (1.190, .33, .842), (.82, .31, 1.018), (.457, .30, 1.166), (-.02, .30, 1.232), (-.545, .30, 1.172), (-1.00, .27, 1.066), (-1.52, .28, .936), (-1.80, .30, .870), (-2.033, .30, .848), (-2.040, .30, .812), (-2.070, .30, .680), (-2.190, .30, .515), (-2.09, .30, .22)],
    c=[(1.97, .58, .118), (2.095, .58, .165), (2.080, .58, .215), (2.090, .57, .420), (2.020, .53, .588), (1.90, .58, .692), (1.50, .58, .774), (.985, .735, .838), (.72, .672, 1.010), (.445, .562, 1.143), (-.02, .530, 1.188), (-.575, .505, 1.150), (-1.00, .455, 1.050), (-1.50, .527, .932), (-1.78, .56, .872), (-2.020, .58, .851), (-2.000, .58, .800), (-1.985, .58, .678), (-2.120, .58, .505), (-2.05, .58, .22)],
    k=[(1.85, .78, .120), (1.950, .770, .185), (1.930, .775, .225), (1.880, .785, .465), (1.790, .790, .632), (1.66, .800, .725), (1.27, .805, .802), (.840, .770, .838), (.62, .753, .852), (.300, .752, .860), (-.20, .745, .873), (-.50, .750, .884), (-.95, .755, .898), (-1.42, .775, .886), (-1.72, .745, .866), (-1.930, .735, .846), (-1.905, .735, .785), (-1.918, .735, .668), (-2.040, .740, .503), (-1.98, .74, .22)],
    d=[(1.70, .895, .125), (1.72, .902, .200), (1.735, .895, .350), (1.735, .882, .500), (1.690, .878, .628), (1.52, .918, .700), (1.25, .930, .735), (.86, .926, .752), (.50, .921, .750), (.10, .922, .748), (-.325, .926, .746), (-.43, .932, .745), (-.93, .950, .765), (-1.40, .950, .795), (-1.66, .915, .800), (-1.800, .862, .745), (-1.850, .872, .680), (-1.890, .885, .520), (-1.900, .900, .380), (-1.86, .910, .22)])
SIDE = dict(
    e=[(1.50, .935, .610), (1.25, .955, .620), (.86, .936, .690), (.50, .906, .702), (.10, .884, .700), (-.325, .858, .697), (-.41, .938, .660), (-.93, .968, .660), (-1.40, .970, .700), (-1.66, .948, .680)],
    f=[(1.50, .945, .470), (1.25, .960, .470), (.86, .938, .500), (.50, .918, .500), (.10, .902, .520), (-.325, .876, .520), (-.39, .946, .500), (-.93, .973, .500), (-1.40, .972, .500), (-1.67, .955, .500)],
    g=[(1.50, .940, .300), (1.25, .950, .320), (.86, .945, .300), (.50, .947, .325), (.10, .947, .335), (-.325, .945, .345), (-.39, .948, .345), (-.93, .965, .330), (-1.40, .965, .320), (-1.67, .950, .330)],
    h=[(1.50, .925, .125), (1.25, .935, .125), (.86, .938, .140), (.50, .944, .168), (.10, .945, .175), (-.325, .945, .183), (-.39, .945, .185), (-.93, .950, .198), (-1.40, .940, .190), (-1.67, .925, .190)])
EDGES = [('|1', 'a', 'd', 3), ('|2', 'a', 'd', 3), ('|4', 'a', 'k', 3), ('|15', 'a', 'k', 3), ('|18', 'a', 'd', 2), ('c', 4, 6, 1), ('c', 7, 9, 2), ('c', 11, 14, 3), ('k', 15, 18, 2), ('d', 7, 11, 3), ('g', 4, 6, 2)]
def body(steps=3): return Net(OVER, SIDE, EDGES, steps)
ENTRY = dict(plate_at={True: ((2.262, 0, .360), 0), False: ((-2.212, 0, .612), 0)}, bear=dict(paint=.7), far=(2950, 900), last=0, belt=.90, room=((-.14, 0, .000), (.88, .90, .80)), rooms=('parked/SM_LincolnParked', 'M_Interior_Lincoln', (-.42, -.83, .24, 1.29, .83, 1.40)), mirror=dict(at=(.600, .925, .908), w=.215, h=.130, d=.15, reach=.10), info=dict(privacy=.35, day=1, amber=0))
def build(e=None):
    c = Cage(body(), hubs=((1.265, .819, .336), (-1.385, .7995, .336)), r=.336); c.arch(True, .368); c.arch(False, .388); half = lambda g: shapely.intersection(g, shapely.box(0, -9, 99, 99))
    # ---- seen from the side: windows, door, the blade with the mouth of the intake before it
    with c.on('side') as s:
        S = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p))
        side = S(('*', .808, .847), (.50, .860), (.10, .870), (-.30, .882), (-.70, .893), ('*', -.945, .906), ('*', -.915, .955), (-.70, 1.040), (-.50, 1.093), (-.30, 1.126), (-.10, 1.146), (.10, 1.149), (.30, 1.122), (.50, 1.047), (.70, .935)); cut = S(('*', -.462, .80), ('*', -.468, 1.20), ('*', -1.2, 1.20), ('*', -1.2, .80)); w = shapely.difference(side, cut.buffer(.002)); panel = shapely.intersection(side, cut)
        c.gap('', [('*', -.4625, .884), ('*', -.4672, 1.103)], .0055)
        post = L(('*', -.318, .84), ('*', -.335, 1.18)).buffer(.013); s.plate(shapely.intersection(post, w), .0045, 'gloss'); s.plate(shapely.intersection(post, w), .02, 'dark'); c.window(w, .016); c.clad(panel, -.002, .003, M='gloss')
        rear = [(-.455, .845), ('*', -.443, .748), (-.388, .702), (-.352, .600), (-.326, .500), (-.306, .400), ('*', -.298, .318)]
        c.doors(_1=dict(at=(.80, .87, .5), line=[p[-2:] for p in [(.840, .838), (.866, .790), (.857, .690), (.859, .600), (.855, .500), (.852, .400), (.846, .300), ('*', .842, .188), (.50, .208), (.10, .230), ('*', -.292, .250)] + rear[::-1] + [(-.4655, .890), (-.4655, 1.1015), (-.30, 1.129), (-.10, 1.149), (.10, 1.152), (.30, 1.125), (.50, 1.050), (.70, .938), (.812, .847)]]))
        mouth = S(('*', -.380, .704), ('*', -.447, .738), (-.437, .620), (-.415, .500), (-.385, .400), ('*', -.325, .318), ('*', -.290, .318), (-.297, .400), (-.316, .500), (-.342, .600))
        with s.deep(): c.grille(mouth, [(shapely.intersection(honeycomb(mouth, .030, .026, .0035), mouth), 'gloss', .045)], deep=.09, edge='gloss', lip=.003, thick=.02)
        c.gap('', [('*', .842, .846), (.866, .790), (.857, .690), (.859, .600), (.855, .500), (.852, .400), (.846, .300), ('*', .842, .188), (.50, .208), (.10, .230), ('*', -.292, .250), ('*', -.300, .314)]); c.gap('', [('*', -.292, .250), (-.60, .264), ('*', -.985, .283)]); c.gap('', [(-.452, .876), (-.455, .845), ('*', -.445, .742)])
        blade = S(('*', -.440, .738), (-.70, .734), (-.880, .726), ('*', -.908, .712), (-.902, .680), (-.876, .600), (-.821, .500), (-.749, .400), (-.690, .338), (-.610, .315), ('*', -.306, .309), (-.378, .400), (-.408, .500), (-.430, .620)); c.clad(blade, .012, .008, M='gloss')
        with s.deep(): c.opening(S(('*', -.275, .729), ('*', -.130, .731), (-.124, .720), ('*', -.134, .706), ('*', -.262, .701)), .030, 'dark', .004, edge='paint')
        c.gap('', [('*', .858, .613), ('*', .905, .613)]); c.gap('', [('*', 1.772, .587), (1.62, .598), ('*', 1.48, .602)]); c.gap('', [('*', -1.872, .668), (-1.70, .645), ('*', -1.56, .633)])
        c.reflector(S(('*', 1.745, .556), ('*', 1.612, .564), ('*', 1.622, .537), ('*', 1.750, .532)), M='amber'); c.reflector(S(('*', -1.846, .628), ('*', -1.716, .611), ('*', -1.722, .587), ('*', -1.842, .601)))
        c.clad(S(('*', .872, .160), (.50, .182), (.10, .200), (-.30, .218), (-.45, .232), ('*', -.55, .234), ('*', -.80, .203), ('*', -1.02, .200), ('*', -1.02, .05), ('*', .872, .05)), .006, .004, M='gloss')
    # ---- from the front: the lamps, the one wide frame of the grille, the vents beside it with their slots, the splitter
    with c.on('front') as s:
        steady(s)
        F = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); box = lambda y, z, a, b, t=.005: shapely.box(y - a / 2, z - b / 2, y + a / 2, z + b / 2).buffer(t)
        head = F(('*', .450, .577), (.570, .595), (.690, .617), ('*', .838, .637), (.846, .580), ('*', .838, .521), (.712, .503), ('*', .546, .494)); top = shapely.difference(head.buffer(-.006), shapely.affinity.translate(head.buffer(-.006), 0, -.010)); edge = shapely.difference(head.buffer(-.006), shapely.affinity.translate(head.buffer(-.006), -.026, 0)); drl = shapely.intersection(unary_union([top, edge]), shapely.box(.50, 0, 1, 1))
        c.lamp(head, [(drl, 'left', 'white', .006)] + [(box(y, z, .050, .026), 'low', 'bulb', .020) for y, z in ((.760, .562), (.680, .549), (.600, .537))], deep=.055, ground='gloss', parts=[(shapely.difference(head, head.buffer(-.005)), 'gun', .003)] + [(box(y, z, .066, .044), 'gun', .026) for y, z in ((.760, .562), (.680, .549), (.600, .537))])
        c.clad(F(('*', .372, .556), ('*', .462, .574), ('*', .556, .494), ('*', .512, .492)), .001, .003, M='gloss')
        for a, b in ((.006, .118), (.130, .242), (.254, .350)):
            with s.deep(): c.opening(shapely.box(a, .5425, b, .5535), .035, 'dark', .002)
        hexa = half(F(('*', 0, .530), (.20, .531), ('*', .362, .533), ('*', .484, .457), (.457, .340), ('*', .400, .222), (.20, .217), ('*', 0, .215))); mesh = lambda g, a, b, w: shapely.intersection(honeycomb(g, a, b, w, flat=.62), g)
        with s.deep(): c.grille(hexa, [(mesh(shapely.intersection(hexa, s.sym(hexa).buffer(-.012)), .082, .032, .0085), 'gloss', .016), (shapely.difference(hexa, s.sym(hexa).buffer(-.013)), 'gloss', .006)], deep=.075, edge='gloss', lip=.004, thick=.02)
        vent = F(('*', .836, .490), (.795, .480), (.665, .446), (.625, .400), ('*', .560, .250), ('*', .758, .238), (.826, .412), ('*', .842, .438))
        with s.deep(): c.grille(vent, [(mesh(vent.buffer(-.008), .066, .028, .0075), 'gloss', .020)], deep=.075, edge='gloss', lip=.004, thick=.02)
        with s.deep(): c.grille(F(('*', .862, .372), ('*', .838, .236), ('*', .883, .182), ('*', .884, .230)), [(shapely.intersection(bars(shapely.box(.83, .18, .89, .38), .024, .006), F(('*', .862, .372), ('*', .838, .236), ('*', .883, .182), ('*', .884, .230))), 'gloss', .020)], deep=.05, edge='gloss', lip=.003, thick=.02)
        c.clad(half(F(('*', 0, .197), (.30, .199), (.58, .201), (.72, .200), ('*', .86, .165), ('*', .89, .05), ('*', 0, .05))), .008, .005, M='gloss')
    # ---- from above: windscreen, the edges of the bonnet, the long pane over the engine and the vent at its foot
    with c.on('roof') as s:
        steady(s)
        flip = lambda q: [(*p_[:-2], p_[-1], p_[-2]) for p_ in q]; R = lambda *p: s.area('', flip(p)); gap = lambda *p: c.gap('', flip(p))  # written as (y, x)
        c.window(half(R(('*', 0, 1.246), (.245, 1.212), (.477, 1.138), (.640, 1.055), ('*', .733, .968), (.664, .700), (.590, .500), ('*', .566, .452), (.480, .430), (.300, .454), ('*', 0, .467))), .020)
        gap(('*', .700, 1.015), (.656, 1.06), (.614, 1.20), (.584, 1.40), (.581, 1.60), (.577, 1.80), ('*', .572, 1.965))
        g = half(R(('*', 0, -.518), (.25, -.530), ('*', .496, -.572), (.476, -.650), (.446, -.930), (.442, -1.18), (.486, -1.33), ('*', .540, -1.545), (.355, -1.596), ('*', 0, -1.620))); pane = s.sym(half(R(('*', 0, -.560), (.25, -.574), ('*', .440, -.610), (.395, -.930), (.392, -1.18), (.440, -1.33), ('*', .492, -1.525), (.34, -1.568), ('*', 0, -1.592)))); g = c.take(g); rest = shapely.difference(g, pane)
        s.wall(g, 0, .016, 'gloss', lip=.002); s.plate(shapely.intersection(pane, g.buffer(-.002)), .004, 'glass', .05); s.plate(rest.buffer(-.0019), .008, 'gloss', .05); s.wall(shapely.intersection(rest, g.buffer(-.003)).buffer(-.001), .008, .020, 'dark')
        hole = half(R(('*', 0, -1.612), (.355, -1.588), ('*', .535, -1.540), ('*', .548, -1.554), ('*', .566, -1.628), (.380, -1.694), ('*', 0, -1.716)))
        with s.deep(): c.grille(hole, [(shapely.intersection(shapely.union(bars(hole, .022, .0045), bars(hole, .022, .0045, vertical=True)), hole), 'gloss', .010)], deep=.05, edge='gloss', lip=.003)
        gap(('*', .574, -1.600), (.590, -1.72), (.634, -1.89), ('*', .612, -2.010)); gap((0, -1.968), (.30, -1.965), ('*', .608, -1.945))
    # ---- from behind: lamps over the grille that runs from side to side, the black frames of the pipes, the ripples and the diffuser
    with c.on('rear') as s:
        steady(s)
        B = lambda *p: s.area('', p); L = lambda *p: s.path('', list(p)); inn = lambda g, d: g.buffer(-d)
        tail = B(('*', .368, .689), (.398, .738), ('*', .452, .781), (.650, .775), ('*', .843, .764), (.860, .715), ('*', .863, .663), (.630, .675)); low = shapely.intersection(tail, shapely.affinity.translate(tail, 0, -.066)); red = shapely.difference(tail, low.buffer(.004)); cut = lambda a, b, d=.006: shapely.intersection(shapely.box(a, .6, b, .9), inn(red, d)); base = shapely.intersection(cut(.38, .775), shapely.affinity.translate(tail, 0, .034)); base = shapely.difference(cut(.38, .775), shapely.affinity.translate(base, 0, .0))
        segs = [shapely.intersection(shapely.affinity.skew(shapely.box(y, .715, y + .072, .80), xs=-16, origin=(y, .715)), cut(.43, .775, .012)) for y in (.460, .550, .640)]; glow = shapely.difference(cut(.38, .775), unary_union([q.buffer(.005) for q in segs]))
        c.lamp(tail, [(glow, 'tail', 'red', .006)] + [(q, 'brake', 'red', .012) for q in segs] + [(cut(.783, .90), 'left', 'red', .006), (shapely.intersection(shapely.box(.42, .6, .60, .9), inn(low, .006)), 'reverse', 'white', .006)], deep=.035, ground='gloss')
        band = shapely.difference(half(B(('*', 0, .688), ('*', .366, .692), ('*', .620, .690), ('*', .861, .672), ('*', .849, .502), (.720, .508), (.610, .515), (.380, .536), ('*', 0, .546))), tail.buffer(.0005)); mesh = lambda g, a, b, w: shapely.intersection(honeycomb(g, a, b, w, flat=.62), g)
        with s.deep(): c.grille(band, [(mesh(shapely.intersection(band, s.sym(band).buffer(-.010)), .080, .031, .0085), 'gloss', .014), (shapely.difference(band, s.sym(band).buffer(-.010)), 'gloss', .006)], deep=.065, edge='gloss', lip=.004, thick=.02)
        ripple = half(B(('*', 0, .408), ('*', .498, .398), ('*', .498, .340), ('*', 0, .355))); pod = B(('*', .505, .405), ('*', .545, .428), (.600, .441), ('*', .787, .447), ('*', .835, .428), (.868, .335), ('*', .912, .245), ('*', .935, .225), ('*', .935, .05), ('*', .505, .05)); pipe = shapely.affinity.scale(Point(.702, .291).buffer(.062, 20), 1.62, 1.); pin = shapely.affinity.scale(Point(.702, .291).buffer(.052, 20), 1.72, 1.)
        with s.deep(): c.grille(ripple, [(shapely.intersection(bars(ripple, .018, .007), ripple), 'gloss', .006)], deep=.04, edge='gloss', lip=.003, thick=.01)
        c.take(pipe); r = shapely.difference(pipe, pin); s.wall(r, -.018, .05, 'gun', lip=.003, out=True); s.plate(r.buffer(-.0028), -.018, 'gun', .015); s.wall(pin, -.018, .09, 'steel'); s.plate(pin, .09, 'dark', .03)
        c.raised(half(unary_union([L(('*', y, .345), ('*', y + .006, .17)).buffer(.008) for y in (.09, .27, .44)])), 'gloss', .045, .01, .002)
        c.clad(shapely.difference(pod, pipe.buffer(.001)), .010, .006, M='gloss'); c.clad(half(B(('*', 0, .351), ('*', .501, .336), ('*', .501, .05), ('*', 0, .05))), -.004, .004, M='clad')
    c.floor(end=-1.80); c.extra.append(loose([(-1.80, -.62, .125), (-1.80, .62, .125), (-2.04, .74, .215), (-2.04, -.74, .215)], np.tile([-.3, 0, -1.], (4, 1)), [(0, 1, 2), (0, 2, 3)], 'dark')); under(c)
    r1 = .264 - .010; k = dict(rim=20, face=spokes('twin', 5, r1, hub=.070, w=.024, gap=.056, end=.020, fillet=.007), M='silver', side='gun', caliper='red', disc=.185)
    return apart(c.finish(paints=[(lambda C, N: (C[:, 2] < .16) & (N[:, 2] < -.45) | (C[:, 2] < .108), 'dark'), (lambda C, N: (C[:, 0] > -.47) & (C[:, 0] < np.interp(C[:, 2], [.318, .4, .5, .6, .704], [-.291, -.298, -.317, -.343, -.381])) & (C[:, 2] > .315) & (C[:, 2] < .702) & (N[:, 0] > .2), 'dark')], cabin=(-.75, 1.05, .82), bare=lambda C: (C[:, 0] > .45) & (np.abs(C[:, 1]) > .62) & (C[:, 2] < 1.0), wheel=wheel(R=.336, w=.245, **k), wheel_rear=wheel(R=.336, w=.305, **k), dx=-.015))
