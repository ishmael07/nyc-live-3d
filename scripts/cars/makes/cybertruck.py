"""The angular steel pickup of 2024: 5.683 x 2.032 x 1.791 m, axles 3.635 m apart, tyres 285/65 R20. All of it is flat faces between edges measured from free photographs with photo.py; nothing of a CARLA body is in it."""
from house import *
NAME, LONG, WIDE, HIGH = 'cybertruck', 5.683, 2.032, 1.791
ENTRY = dict(plate_at={True: ((2.858, 0, .515), 0), False: ((-2.745, 0, .60), 0)}, room=((.36, 0, .13), (1, 1, 1)), mirror=dict(at=(1.10, 1.02, 1.265), w=.24, h=.135, d=.16, reach=.10, M='own_black'), info=dict(privacy=.6, day=1, amber=0), far=(3200, 480), widest=1.0)
def build(e=None):
    c = Plates(hubs=((2.0, .87, .439), (-1.635, .87, .439)), r=.439); K = .426; X0, X1, XA = 2.533, -2.765, .47
    Zc, Yc = line([(2.533, 1.057), (1.348, 1.128), (.238, 1.189), (-.777, 1.240), (-2.765, 1.323)]), line([(2.533, .917), (1.3, .938), (.1, .946), (-1.0, .942), (-2.765, .920)])
    Za = lambda x: np.where(x > XA, 1.057 + (X0 - x) / (X0 - XA) * .700, 1.323 + (x - X1) / (XA - X1) * .434); Ya = lambda x: Yc(x) - (Za(x) - Zc(x)) * K
    low = lambda x, z: Yc(x) - (Zc(x) - z) * .080; up = lambda x, z: Yc(x) - (z - Zc(x)) * K; crown = lambda x: np.interp(x, [-2.8, -1.0, .47, 1.6, 2.8], [.004, .022, .034, .028, .020]); top = lambda x, y: Za(x) + crown(x) * (1 - (np.abs(y) / np.maximum(Ya(x), .3)) ** 2)
    xs = np.linspace(X0, X1, 40); xf = np.linspace(X0, XA, 24); xr = np.linspace(XA, X1, 30); half = shapely.box(0, -9, 9, 99); A = lambda *p: shapely.make_valid(Polygon([(x + 10, z) for x, z in p])); T = lambda *p: shapely.make_valid(Polygon([(y, x + 10) for x, y in p])); Q = lambda *p: shapely.make_valid(Polygon(p))
    # ---- the lower side with the holes for the wheels, their hard-edged frames, the sill
    L = c.add('low', 'side', low, A(*[(x, Zc(x)) for x in xs], (-2.727, .735), (-2.70, .40), (2.50, .40), (2.534, .665)), 'paint')
    arcs = {True: ([(2.555, .30), (2.555, .672), (2.315, 1.006), (1.665, 1.024), (1.425, .56), (1.425, .30)], [(2.42, .20), (2.42, .690), (2.226, .952), (1.722, .966), (1.505, .56), (1.505, .20)]), False: ([(-.905, .30), (-.955, .615), (-1.262, 1.046), (-1.965, 1.062), (-2.265, .672), (-2.265, .30)], [(-1.055, .20), (-1.055, .60), (-1.342, .974), (-1.905, .990), (-2.150, .655), (-2.150, .20)])}
    with c.on('low') as f:
        for k, (o, i) in arcs.items():
            o, i = A(*o), A(*i); c.take(i); c.take(shapely.difference(o, i)); r = shapely.difference(shapely.difference(o.buffer(-.012, join_style='mitre'), i.buffer(.012, join_style='mitre')), shapely.box(0, 0, 99, .31)); f.wall(r, -.036, .03, 'clad', lip=.012, out=True); f.plate(r, -.036, 'clad'); f.wall(i, -.024, .34, 'dark', step=.2); f.plate(i, .34, 'dark', .3)
        for x, y in ((1.348, 1.352), (.238, .250), (-.777, -.785)): c.gap('', [('*', x, Zc(x)), ('*', y, .40)], .006)
        c.take(shapely.box(0, 0, 99, .418))
    c.sweep([(x, .925, .345) for x in (1.44, .3, -.93)], [(-.10, -.055), (.028, -.055), (.040, -.010), (.034, .062), (-.02, .075), (-.10, .075)], 'clad', hard=True)
    # ---- the upper side with its windows: one long pane from the nose to the back, black posts between
    c.add('up', 'side', up, A(*[(x, Za(x)) for x in xf], *[(x, Za(x)) for x in xr[1:]], *[(x, Zc(x)) for x in xs[::-1][1:-1]]), 'paint')
    pane = [(2.045, 1.155), (.475, 1.690), (-.690, 1.572), (-.775, 1.318), (.25, 1.262), (1.2, 1.208)]
    with c.on('up') as f:
        g = c.take(A(*pane).buffer(.012, join_style='mitre')); w = A(*pane); f.wall(g, 0, .022, 'clad', lip=.002); f.plate(shapely.difference(g, w.buffer(-.012)), .0065, 'gloss'); f.plate(w, .006, 'glass', .1); post = [A((1.178, 1.18), (1.205, 1.18), (1.205, 1.52), (1.178, 1.52)), A((.185, 1.22), (.325, 1.22), (.300, 1.75), (.205, 1.75))]
        for p in post: f.plate(shapely.intersection(p, w), .004, 'gloss'); f.plate(shapely.intersection(p, w), .02, 'dark')
        c.taken = unary_union([c.taken, w]); [c.gap('', [('*', x, Zc(x)), ('*', x - .006, z)], .006) for x, z in ((1.348, 1.24), (-.777, 1.312))]
    # ---- bonnet and windscreen in one plane, the roof, the cover of the bed
    n0 = [(2.795, 0), (2.785, .30), (2.740, .592), (2.533, .917)]; c.add('hood', 'roof', top, T(*n0, *[(x, Ya(x)) for x in xf if x > 2.03], (2.02, Ya(2.02)), (2.035, 0)), 'paint'); c.add('screen', 'roof', top, T((2.035, 0), (2.02, Ya(2.02)), *[(x, Ya(x)) for x in xf if x < 2.02], (XA, 0)), 'gloss'); c.add('roof', 'roof', top, T(*[(x, Ya(x)) for x in xr], (X1 - .03, 0), (XA, 0)), 'paint')
    with c.on('screen') as f:
        g = c.take(T((2.029, 0), (2.014, Ya(2.02) - .006), *[(x, Ya(x) - .010) for x in xf if x < 2.02], (XA + .004, Ya(XA) - .010), (XA + .004, 0))); f.wall(g, 0, .008, 'gloss'); b = T((1.93, 0), (1.90, .79), (.62, .650), (.60, 0)); f.plate(shapely.difference(g, b), .0045, 'gloss'); f.plate(b, .004, 'glass', .1)
    with c.on('roof') as f:
        g = c.take(T((XA - .004, 0), (XA - .004, Ya(XA) - .010), *[(x, Ya(x) - .012) for x in np.linspace(.40, -.98, 8)], (-.98, 0))); f.wall(g, 0, .008, 'gloss'); b = T((.36, 0), (.36, .60), (-.86, .72), (-.86, 0)); f.plate(shapely.difference(g, b), .0045, 'gloss'); f.plate(b, .004, 'glass', .1)
        E = [(x, Ya(x) - .040) for x in np.linspace(-.99, -2.745, 12)]; g = c.take(T((-.99, 0), *E, (-2.785, 0))); f.wall(g, 0, .02, 'clad', lip=.004); f.plate(g.buffer(-.0039, join_style='mitre').union(shapely.intersection(g, shapely.box(-1, 0, .1, 99))), .012, 'clad', .2)
        for x in np.arange(-1.06, -2.72, -.058): f.plate(shapely.intersection(shapely.box(-1, x + 9.997, 2, x + 10.003), g.buffer(-.006)), .0105, 'dark', .3)
    # ---- the face: a bar of light from side to side, the steel shield, lamps in the gap below, the bumper
    P = np.array([(0, 2.800), (.30, 2.788), (.592, 2.742), (.917, 2.533)]); face = lambda y, z: np.interp(y, P[:, 0], P[:, 1]) - (z - .84) * .02 * (1 - np.clip(y / .9, 0, 1)); zt = lambda y: np.interp(y, [0, .30, .592, .917], [top(2.795, 0), top(2.785, .3), top(2.740, .592), 1.057]); Y = [0, .15, .30, .45, .592, .75, .917]; band = lambda a, b, y0=0, y1=1: Q(*[(y, zt(y) - a) for y in Y if y0 <= y <= y1], *[(y, zt(y) - b) for y in Y[::-1] if y0 <= y <= y1])
    for n, a, b in (('fm', 0, .592), ('fs', .592, .917)):
        yy = [y for y in Y if a <= y <= b]; c.add(n, 'front', face, Q(*[(y, zt(y)) for y in yy], (b, .52), (a, .52)), 'paint')
        with c.on(n) as f:
            g = band(.004, .046, a, b); f.wall(g, 0, .018, 'dark'); f.plate(g, .010, 'white', .1); c.take(g); f.plate(band(.007, .043, a, b), .008, 'lamp', .1, lamp=FN['low']); f.plate(g, .001, 'lens', .1); g = c.take(band(.046, .056, a, b)); f.wall(g, 0, .02, 'dark'); f.plate(g, .02, 'dark')
            g = c.take(shapely.intersection(Q((0, .5), (0, .664), (.592, .676), (.917, .682), (.917, .5)), shapely.box(a, 0, b, 9))); f.wall(g, 0, .05, 'dark'); f.plate(g, .045, 'dark')
            if a: u = Q((.60, .672), (.80, .676), (.80, .645), (.60, .645)); f.plate(u, .02, 'lamp'); [f.plate(shapely.box(y, .650, y + .042, .668), .018, 'bulb') or f.plate(shapely.box(y, .650, y + .042, .668), .016, 'lamp', lamp=FN['low']) for y in (.61, .66, .71)]; f.plate(Q((.83, .645), (.905, .645), (.905, .678), (.83, .678)), .016, 'amber'); f.plate(Q((.83, .647), (.903, .647), (.903, .676), (.83, .676)), .014, 'lamp', lamp=FN['left'])
            else: u = Q((.40, .666), (.592, .672), (.592, .645), (.40, .645)); f.plate(u, .02, 'lamp'); f.plate(Q((.42, .662), (.585, .668), (.585, .650), (.42, .650)), .018, 'lamp', lamp=FN['fog'])
    B = np.array([(0, 2.850), (.30, 2.840), (.622, 2.795), (.958, 2.500)]); bump = lambda y, z: np.interp(y, B[:, 0], B[:, 1]) - np.clip(.47 - z, 0, 1) * .25
    for n, a, b in (('bm', 0, .622), ('bs', .622, .958)):
        c.add(n, 'front', bump, Q((a, .632), (b, .632), (b, .270 if a else .345), (a, .290 if a else .33)), 'clad')
        if not a:
            with c.on(n) as f: g = c.take(Q((0, .553), (.575, .553), (.600, .53), (.600, .425), (0, .418))); f.wall(g, 0, .07, 'clad', lip=.006); f.plate(g, .07, 'dark'); [f.plate(shapely.box(0, z, .60, z + .011), .03, 'clad') for z in (.445, .480, .515)]; [f.plate(shapely.box(y, .43, y + .008, .54), .034, 'clad') for y in (.20, .40)]; f.plate(shapely.box(.49, .47, .57, .515), .01, 'clad')
    quad = lambda p, n, M: (lambda q: c.extra.extend([q, mirrored(q)]))(loose(p, np.tile(np.array(n, float), (len(p), 1)), [(0, k, k + 1) for k in range(1, len(p) - 1)], M))
    quad([(2.70, 0, .632), (2.850, 0, .632), (2.840, .30, .632), (2.795, .622, .632), (2.500, .958, .632), (2.44, .90, .632), (2.62, .60, .632)], (0, 0, 1), 'clad'); c.add('bw', 'side', lambda x, z: .958 + 0 * x, A((2.500, .632), (2.41, .632), (2.41, .30), (2.45, .27), (2.500 - .05, .270)), 'clad')
    # ---- the tail: a black band over the steel gate, a line of light between, the stepped bumper
    R = np.array([(0, -2.800), (.40, -2.793), (.920, -2.765)]); rear = lambda y, z: np.interp(y, R[:, 0], R[:, 1]) + np.clip(1.323 - z, 0, 1) * .064; ye = lambda z: low(-2.75, z); c.add('tail', 'rear', rear, Q((0, 1.327), (.40, 1.326), (.920, 1.323), (ye(.735), .735), (.86, .40), (0, .40)), 'paint')
    with c.on('tail') as f:
        g = c.take(Q((0, 1.322), (.40, 1.321), (.902, 1.316), (.898, 1.222), (0, 1.222))); f.wall(g, 0, .02, 'gloss', lip=.003); f.plate(g.buffer(-.0029).union(shapely.intersection(g, shapely.box(-1, 1.226, .1, 1.318))), .010, 'gloss')
        g = c.take(shapely.box(0, 1.205, .898, 1.222)); f.wall(g, 0, .02, 'gloss'); f.plate(g, .010, 'red', .1); f.plate(shapely.box(0, 1.207, .893, 1.220), .008, 'lamp', .1, lamp=FN['tail']); f.plate(shapely.box(.62, 1.207, .893, 1.220), .007, 'lamp', .1, lamp=FN['left']); f.plate(shapely.box(0, 1.207, .60, 1.220), .007, 'lamp', .1, lamp=FN['brake']); f.plate(g, .001, 'lens', .1)
        c.gap('', [('*', .890, 1.21), ('*', .866, .745)], .006, .02); g = c.take(Q((0, .742), (.865, .742), (.858, .40), (0, .40))); f.wall(g, 0, .06, 'dark'); f.plate(g, .06, 'dark'); u = shapely.box(.70, .690, .84, .722); f.plate(u, .0, 'red'); f.plate(u.buffer(-.003), -.002, 'lamp', lamp=FN['tail']); u = shapely.box(.52, .690, .66, .722); f.plate(u, .0, 'white'); f.plate(u.buffer(-.003), -.002, 'lamp', lamp=FN['reverse'])
    rb = [(.26, -2.835), (.885, -2.805), (.965, -2.66), (.965, -2.275)]
    for (y0, x0), (y1, x1) in zip(rb[:-1], rb[1:]): n = norm(np.array([[-(y1 - y0) if y1 != y0 else 0, (x1 - x0) * 1. if y1 != y0 else 1., 0]]))[0]; n = np.array([-abs(y1 - y0), abs(x1 - x0), 0]) / np.hypot(y1 - y0, x1 - x0); lo0, lo1 = (.46 if v < .5 else .425 if v < .9 else .40 for v in (y0, y1)); quad([(x0, y0, .672), (x1, y1, .672), (x1, y1, lo1), (x0, y0, lo0)], n, 'clad')
    quad([(-2.70, .20, .672), (-2.70, .26, .672), (-2.835, .26, .672), (-2.805, .885, .672), (-2.66, .965, .672), (-2.275, .965, .672), (-2.275, .88, .672), (-2.70, .86, .672)][1:], (0, 0, 1), 'clad'); quad([(-2.835, .26, .672), (-2.73, .20, .672), (-2.73, .20, .46), (-2.835, .26, .46)], (0, -1, 0), 'clad'); quad([(-2.73, 0, .69), (-2.73, .20, .69), (-2.73, .20, .46), (-2.73, 0, .46)], (-1, 0, 0), 'clad')
    quad([(-2.81, 0, .47), (-2.81, .60, .47), (-2.72, .66, .33), (-2.72, 0, .33)], (-1, 0, -.5), 'clad'); quad([(-2.835, .26, .46), (-2.805, .885, .425), (-2.66, .965, .40), (-2.275, .965, .40), (-2.275, .60, .34), (-2.72, .60, .34)], (0, 0, -1), 'clad')
    # ---- below, inside
    quad([(2.75, 0, .335), (2.45, .80, .30), (2.42, .60, .28), (-2.72, .60, .33), (-2.72, 0, .33)], (0, 0, -1), 'dark'); quad([(1.45, .60, .29), (1.45, .90, .29), (-.92, .90, .29), (-.92, .60, .29)], (0, 0, -1), 'dark')
    for k in ('up', 'roof', 'low'):
        f = c.face[k]; g = f.dom if k == 'up' else shapely.intersection(f.dom, shapely.box(-1, 8.98, 9, 11)) if k == 'roof' else shapely.intersection(f.dom, shapely.box(9.0, 1.06, 11.9, 2)); g = shapely.difference(g, unary_union(f.gone).buffer(-.004)) if f.gone else g; T_ = np.concatenate([cells(p, .2).reshape(-1, 2) for p in polys(g)]); P_, N_ = f.at(T_, .028); q = loose(P_, -N_, np.arange(len(P_)).reshape(-1, 3), 'dark'); c.extra += [q, mirrored(q)]
    c.inside(x=(-.98, 1.62), y=.80, z=(.50, 1.16)); quad([(1.62, 0, 1.16), (1.62, .80, 1.16), (2.10, .84, 1.13), (2.10, 0, 1.13)], (0, 0, 1), 'dark'); quad([(-.98, 0, .5), (-.98, .80, .5), (-.98, .80, 1.50), (-.98, 0, 1.52)], (1, 0, 0), 'dark')
    # ---- one long wiper, the doors
    f = c.face['screen']; y = lambda x: Ya(x) - .055; W = np.linspace(1.86, .72, 14); P_ = f.at(np.stack([y(W), W + 10], 1), -.02)[0]; c.sweep(P_, [(-.014, -.012), (.014, -.012), (.010, .014), (-.010, .014)], 'clad', both=False, hard=True); P_ = f.at(np.stack([y(np.array([1.98, 1.86, 1.55])) - .03, np.array([11.98, 11.86, 11.55])], 1), -.03)[0]; c.sweep(P_, [(-.028, -.02), (.028, -.02), (.018, .02), (-.018, .02)], 'clad', both=False, hard=True)
    c.doors(_1=dict(at=(1.34, .92, .8), line=[(1.348, 1.235), (1.192, 1.235), (1.192, 1.460), (.47, 1.702), (.245, 1.684), (.245, .419), (1.352, .419)]), _3=dict(at=(.24, .93, .8), line=[(.245, 1.684), (-.695, 1.590), (-.777, 1.312), (-.785, .419), (.245, .419)]))
    rr = 20 * .0127 + .010 - .012; disc = Point(0, 0).buffer(rr + .002, 64); ho = [shapely.affinity.rotate(g, k * 360 / 7, (0, 0)) for k in range(7) for g in (Polygon([(-.026, .098), (.026, .098), (.066, .186), (.038, .184), (0, .140), (-.038, .184), (-.066, .186)]), Polygon([(-.012, .172), (0, .162), (.012, .172), (.012, .236), (-.012, .236)]), shapely.affinity.rotate(Polygon([(-.014, .150), (.014, .150), (.026, .236), (-.026, .236)]), 180 / 7, (0, 0)))]
    w = wheel(R=.439, rim=20, w=.285, face=[(shapely.difference(disc, unary_union(ho)).buffer(-.003).buffer(.003), 'gun')], M='gun', side='dark', dish=((0, .072), (.35, .076), (.75, .084), (1, .080)), bolts=6, two='clad')
    return c.finish(w)
