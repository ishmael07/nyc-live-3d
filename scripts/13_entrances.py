#!/usr/bin/env python3
"""Puts the street entrances of the subway where the city measured them.
The list of entrances (build_station_look.py, "MTA Subway Entrances and Exits") knows one point for each; the city's planimetric survey ("NYC Planimetric Database: Transportation Structures", feature 2485, transit entrance)
has the outline of most of them, drawn from the air: place, direction, length and width. The nearest outline is given to each entrance; the smallest rectangle around it counts.
Which end is the way in no list says. The hall of a station lies under the crossing, so the stairs lead down towards it and one walks in from the side turned away from the corner; a photograph of 23rd Street and 6th Avenue (F, M) shows just that.
Rewrites `entrances` in public/data/stations.json: [x, y, heading down (or up) the stairs, kind, station, length, width]; the last two are 0 where nobody measured. Rows that have all seven numbers already are done and stay (build_station_look.py --add brings only new ones). Needs the downloads of 7_streets.py and 3_buildings.py in .cache/nyc; runs after build_station_look.py, which writes that file."""
import collections, gzip, json, math, os, pickle, re, sys
import numpy as np, shapely, shapely.affinity
from shapely import STRtree
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..'); IN = os.environ.get('NYC', os.path.join(ROOT, '.cache/nyc')) + '/'; OUT = os.path.join(ROOT, 'public/data/stations.json')
O, R = (-73.98, 40.74), 40075016.68557849; K = 1 / (R * math.cos(math.radians(O[1])))
mx = lambda v: (180 + v) / 360; my = lambda v: (180 - (180 / math.pi) * math.log(math.tan(math.pi / 4 + v * math.pi / 360))) / 360
loc = lambda a, b: ((mx(a) - mx(O[0])) / K, -(my(b) - my(O[1])) / K)
def rows(name):
    with gzip.open(f'{IN}{name}.jsonl.gz', 'rt') as f:
        for l in f:
            if l.strip(): r = json.loads(l); yield from (r if isinstance(r, list) else [r])
def rect(P):
    """Centre, direction, length and width of the smallest rectangle around an outline."""
    best = None
    for i in range(len(P) - 1):
        d = P[i + 1] - P[i]
        if np.hypot(*d) < .4: continue
        a = math.atan2(d[1], d[0]); c, s = math.cos(a), math.sin(a); u, v = P[:, 0] * c + P[:, 1] * s, P[:, 1] * c - P[:, 0] * s; q = (np.ptp(u) * np.ptp(v), a, (u.min() + u.max()) / 2, (v.min() + v.max()) / 2, np.ptp(u), np.ptp(v))
        if best is None or q[0] < best[0]: best = q
    _, a, u, v, L, W = best; c, s = math.cos(a), math.sin(a); x, y = u * c - v * s, u * s + v * c
    return (x, y, a + math.pi / 2, W, L) if W > L else (x, y, a, L, W)
def box(x, y, a, L, W): c, s = math.cos(a), math.sin(a); return shapely.Polygon([(x + c * i * L / 2 - s * j * W / 2, y + s * i * L / 2 + c * j * W / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])

data = json.load(open(OUT)); E = data['entrances']; stops = json.load(open(os.path.join(ROOT, 'public/data/subway.json')))['stops']
S = []
for r in rows('transport'):
    if r.get('feat_code') == '2485':
        for p in r['the_geom']['coordinates']: q = rect(np.array([loc(*c[:2]) for c in p[0]])); S.append((*q, r['sub_code']))
print(len(S), 'outlines')
# ---- crossings: where three or more centre lines meet
ends = collections.Counter(); G, _ = pickle.load(open(f'{IN}parsed/centerline-all.pkl', 'rb'))
for g in shapely.from_wkb(G):
    for l in getattr(g, 'geoms', [g]):
        c = shapely.get_coordinates(l)
        for p in (c[0], c[-1]): ends[(round(p[0]), round(p[1]))] += 1
X = np.array([p for p, n in ends.items() if n >= 3], float); near = STRtree(shapely.points(X)); print(len(X), 'crossings')
def towards(x, y, a):
    """The direction of the axis in which the next crossing lies."""
    c, s = math.cos(a), math.sin(a); best = None
    for i in near.query(shapely.box(x - 160, y - 160, x + 160, y + 160)):
        dx, dy = X[i][0] - x, X[i][1] - y; t = dx * c + dy * s
        if abs(t) > 2.5: q = (math.hypot(dx, dy), t); best = min(best or q, q)
    return a if best and best[1] > 0 else a + math.pi if best else None

# ---- each entrance gets the nearest outline that is still free. An entrance to an elevated line and one that lies in a house keep their own point where the outline is only a sign for one (4.3 x 2.1 m)
done = [len(e) > 5 for e in E]; flat = [e for e, d in zip(E, done) if d and e[5]]; free = [all(math.hypot(s[0] - e[0], s[1] - e[1]) > 1.5 for e in flat) for s in S] if any(done) else [True] * len(S)
pairs = sorted((math.hypot(e[0] - s[0], e[1] - s[1]), i, j) for i, e in enumerate(E) if not done[i] for j, s in enumerate(S) if free[j] and abs(e[0] - s[0]) < 22 and abs(e[1] - s[1]) < 22); A, B = {}, set()
for d, i, j in pairs:
    if i not in A and j not in B and d < 22: A[i] = j; B.add(j)
n = collections.Counter(); new = []
for i, e in enumerate(E):
    if done[i]: new.append(e); continue
    x, y, h, k, st = e[:5]; s = stops[data['ids'][st]]; L = W = 0
    if i in A:
        sx, sy, a, L, W, code = S[A[i]]; sign = abs(L - 4.29) < .06 and abs(W - 2.13) < .06; kind = k % 10; far = math.hypot(sx - x, sy - y); n[(kind, 'sign' if sign else 'measured')] += 1
        if kind == 0:
            b = towards(sx, sy, a); h = b if b is not None else h
            if far < (9 if sign else 22): x, y = sx, sy
            else: L = W = 0
            if sign: L = W = 0
        elif kind == 3:
            if (s['x'] - sx) * math.cos(a) + (s['y'] - sy) * math.sin(a) < 0: a += math.pi
            if far < 14: h = a
            if not sign and L > 6 and far < 14: x, y = sx - math.cos(a) * L / 2, sy - math.sin(a) * L / 2
            else: L = W = 0
        elif kind == 1 and far < 6: x, y, h = sx, sy, a if math.cos(a - h) > 0 else a + math.pi; L = W = 0
        else: L = W = 0
    else: n[(k % 10, 'no outline')] += 1; b = towards(x, y, h) if k % 10 == 0 else None; h = b if b is not None else h
    new.append([x, y, h, k, st, L, W])
print(sorted(n.items()))
# ---- no flight of stairs stands in a house, on the road or in another one. A little too far is moved out of the way; what cannot be moved is an entrance in a house. And nobody goes in from a wall
I = sorted((i for i, e in enumerate(new) if e[3] % 10 == 0 and not done[i]), key=lambda i: not new[i][5]); size = lambda e: (e[5] or 4.3, e[6] or 1.93); cells = {(int(new[i][0] // 80) + a, int(new[i][1] // 80) + b) for i in I for a in (-1, 0, 1) for b in (-1, 0, 1)}
G, _ = pickle.load(open(f'{IN}parsed/roadbed-all.pkl', 'rb')); roads = shapely.make_valid(shapely.from_wkb(G)); houses = []
with gzip.open(f'{IN}footprints.jsonl.gz', 'rt') as f:
    for l in f:
        m = re.search(r'\[\[\[+\s*(-7\d\.\d+),\s*(4\d\.\d+)', l)
        if not m: continue
        p = loc(float(m[1]), float(m[2]))
        if (int(p[0] // 80), int(p[1] // 80)) in cells and (g := json.loads(l).get('the_geom')): houses += [shapely.Polygon([loc(*c[:2]) for c in q[0]]) for q in g['coordinates']]
houses = shapely.make_valid(np.array(houses, object)); R1, R2 = STRtree(roads), STRtree(houses); print(len(houses), 'houses'); placed = [box(*e[:3], *size(e)).buffer(.15) for e, d in zip(new, done) if d and e[3] % 10 == 0]; m = collections.Counter()
for i in I:
    x, y, h, k, st, L, W = new[i]; l, w = size(new[i]); b = box(x, y, h, l, w); r = b.buffer(4.5); near2 = [roads[q] for q in R1.query(r)] + [houses[q] for q in R2.query(r)] + [q for q in placed if q.intersects(r)]; U = shapely.union_all(near2); over = lambda q: shapely.area(shapely.intersection(U, q)) / shapely.area(q)
    if over(b) > .015:
        best = None
        for d in np.arange(.2, 2.7, .2):
            T = [(d * math.cos(t), d * math.sin(t)) for t in np.arange(0, 2 * math.pi, math.pi / 16)]; o = over(np.array([shapely.affinity.translate(b, *t) for t in T], object))
            if o.min() < .008: best = T[int(o.argmin())]; break
        if best: x += best[0]; y += best[1]; b = box(x, y, h, l, w); m['moved'] += 1; m['moved by more than a metre'] += math.hypot(*best) > 1
        elif over(b) > .12: e = E[i]; new[i] = [e[0], e[1], e[2], k + 2, st, 0, 0]; m['in a house'] += 1; continue
        else: m['still touches'] += 1
    c, s_ = math.cos(h), math.sin(h); way = lambda g: over(box(x + g * c * (l / 2 + .7), y + g * s_ * (l / 2 + .7), h, 1.2, w * .8))
    if way(-1) > .45 and way(1) < .25: h += math.pi; m['turned round'] += 1
    elif way(-1) > .45: m['both ends blocked'] += 1
    new[i] = [x, y, h, k, st, L, W]; placed.append(b.buffer(.15))
print(dict(m))
# ---- four stairs that nobody could go down, or only on one side, because a house or the next stairs were in the way: set by hand (test/stairs-free, test/stairs-walls). Station, where they were -> where they are, and which way they lead
HAND = [('A28', -1076.3, 1431.4, -1077, 1430.7, 2.7), ('R21', -1028, -1048.5, -1028.8, -1049.1, 2.61), ('G29', 2407.5, -3145, 2407.4, -3145.4, .06), ('236', 377, -6583.7, 377, -6583.7, 2.66)]
for sid, x0, y0, x, y, h in HAND:
    for e in new:
        if data['ids'][e[4]] == sid and math.hypot(e[0] - x0, e[1] - y0) < .3: e[:3] = [x, y, h]
if '--dry' not in sys.argv:
    data['entrances'] = [[round(x, 1), round(y, 1), round(h % (2 * math.pi), 2), k, st, round(L, 1), round(W, 1)] if not d else e for d, e in zip(done, new) for x, y, h, k, st, L, W in [e]]; json.dump(data, open(OUT, 'w'), separators=(',', ':'))
