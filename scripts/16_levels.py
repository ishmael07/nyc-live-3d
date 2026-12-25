# Map pipeline, step 16b: roads on more than one level. The city of the walk mode is flat, so a highway has to say for itself how high it runs over the street or how deep it dives below it.
# Lines and levels: the basemap (step 2). Lanes and widths: the city's street centre lines. Heights: solved here - as smooth as a road is built, no steeper than allowed, with room for a truck at every crossing, and level with the street wherever the two meet.
#   node scripts/16_levels.mjs && python3 scripts/16_levels.py [--nyc .cache/nyc] && python3 scripts/16_levels_write.py   -> public/data/walk/levels.bin (gzip)
import argparse, collections, gzip, json, math, re, struct, sys
import numpy as np, shapely, scipy.sparse as sp
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from shapely.geometry import shape, LineString, Point
P = argparse.ArgumentParser(); P.add_argument('--nyc', default='.cache/nyc'); P.add_argument('--roads', default='.cache/levels/roads.json'); P.add_argument('--out', default='public/data/walk/levels.bin'); P.add_argument('--again', action='count', default=0); A = P.parse_args()
R0 = 40075016.68557849; LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (R0 * math.cos(math.radians(LAT0)))  # the frame of src/geo.js
mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))) / 360
OX, OY = mx(LNG0), float(my(LAT0))
loc = lambda c: np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM])
at = lambda lng, lat: loc(np.array([[lng, lat]]))[0]
STEP = 8.; HW = ('motorway', 'trunk')
UNDER = 5.7   # deck of the upper road over the surface of the lower: 4.4 m of air (14 ft 6 in, the usual low clearance here) and 1.3 m of girder and slab
BELOW = 5.5   # a road below a street: 4.5 m of air and 1 m of slab

import pickle
# ---------------------------------------------------------------- the net
roads = json.load(open(A.roads)); use = collections.Counter(); key = lambda x, y: (round(x * 5), round(y * 5))
MINE = re.compile(r'^(Manhattan|Brooklyn|Williamsburg|Ed Koch Queensboro|Queensboro) Bridge')  # their decks come from src/city/spans.js
def deep(r): return r['s'] == 't' and (r['l'] < 0 or r['c'] in HW or 'unnel' in r['n'] or 'nderpass' in r['n'])
def mine(r):
    if r['o'] or MINE.match(r['n']): return False
    if r['c'] in HW: return True
    return deep(r) and r['c'] != 'service' or bool(re.search(r'Park Avenue Tunnel|1st Avenue Tunnel|Battery Park Underpass|Dyer', r['n'])) and r['s'] == 't'
for r in roads:
    if r['s'] == 't' and r['c'] == 'motorway' and not r['n'] and -4800 < min(r['p'][::2]) and max(r['p'][::2]) < -2300 and -1850 < min(r['p'][1::2]) and max(r['p'][1::2]) < -1100: r['n'] = 'Holland Tunnel'  # the tube to New York has no name on the map
net = [r for r in roads if mine(r)]
# The great bridges of src/city/spans.js: each comes down to the city at both ends, and there the highway takes over. The road of the map is cut at that place; what lies on the bridge stays in the file, marked with its key, and is only used while that bridge is missing.
FOUR = ('manhattan', 'brooklyn', 'queensboro', 'williamsburg'); BR = [d for d in json.load(open('.cache/levels/decks.json')) if d['b'] not in FOUR]
for d in BR: P3 = np.array(d['p']).reshape(-1, 3); d['q'] = P3; d['g'] = LineString(P3[:, :2]); d['s'] = np.r_[0, np.cumsum(np.hypot(*np.diff(P3[:, :2], axis=0).T))]
def along(d, x, y, m=4):
    t = d['g'].project(Point(x, y)); a, b = d['g'].interpolate(max(0, t - m)), d['g'].interpolate(t + m); h = math.hypot(b.x - a.x, b.y - a.y) or 1; c = d['g'].interpolate(t); return t, c.distance(Point(x, y)), (b.x - a.x) / h, (b.y - a.y) / h, float(np.interp(t, d['s'], d['q'][:, 2]))
WIDE = []; LAND = []  # where a carriageway reaches the city: x, y, z, direction of travel, does it leave the bridge there, half the width
for d in BR:
    for t, off in ((0, 0), (d['s'][-1], 1)):
        x, y, z0 = d['q'][-1 if off else 0]
        if z0 < 1: _, _, u, v, _ = along(d, x, y); LAND.append((x, y, z0, u, v, off, d['w'] / 2, d['one'])); WIDE.append(34 if d['b'] in ('gwb', 'hamilton', 'verrazzano') else 16)
cuts = 0
for r in net:
    p = r['p']; pt = np.array(p).reshape(-1, 2); add = []
    for (x, y, z0, u, v, off, hw, one), far in zip(LAND, WIDE):
        g = LineString(pt)
        if g.distance(Point(x, y)) > far: continue
        # the place on this road that lies straight beside the end of the deck
        k = (pt[:, 0] - x) * u + (pt[:, 1] - y) * v
        for i in range(len(pt) - 1):
            if k[i] * k[i + 1] >= 0: continue
            f = k[i] / (k[i] - k[i + 1]); q = pt[i] + (pt[i + 1] - pt[i]) * f; w = pt[i + 1] - pt[i]; dot = (w[0] * u + w[1] * v) / np.hypot(*w)
            if abs(dot) > .85 and np.hypot(q[0] - x, q[1] - y) < far: add.append((i + f, float(q[0]), float(q[1])))
    for f, x, y in sorted(add, reverse=True):
        i = int(f)
        if min(math.hypot(x - pt[i][0], y - pt[i][1]), math.hypot(x - pt[i + 1][0], y - pt[i + 1][1])) < 2.5: continue
        p[2 * i + 2:2 * i + 2] = [round(x, 2), round(y, 2)]; pt = np.array(p).reshape(-1, 2); r.setdefault('cut', set()).add((round(x, 2), round(y, 2))); cuts += 1
print('cut where a bridge lands', cuts, 'landings', len(LAND))
# ends of pieces that were cut at the edge of a tile find each other
ends = np.array([q for r in net for q in ((r['p'][0], r['p'][1]), (r['p'][-2], r['p'][-1]))]); K = cKDTree(ends); same = {}
for i, j in sorted(K.query_pairs(.45)): same[j] = same.get(i, i)
def snap():
    for k, r in enumerate(net):
        for e, a in ((2 * k, 0), (2 * k + 1, len(r['p']) - 2)):
            if e in same: r['p'][a], r['p'][a + 1] = float(ends[same[e]][0]), float(ends[same[e]][1])
snap()
for r in net:
    p = r['p']
    for i in range(0, len(p), 2): use[key(p[i], p[i + 1])] += 1 if 0 < i < len(p) - 2 else 1
street = collections.defaultdict(list); isnet = set(map(id, net))
for k, r in enumerate(roads):
    if id(r) in isnet or r['c'] == 'service' and r['s'] == '': continue
    p = r['p']
    for i in range(0, len(p), 2): street[key(p[i], p[i + 1])].append(k)
# a street that dives: the pieces before the mouth belong to it as well, as far as no other street joins
byend = collections.defaultdict(list)
for k, r in enumerate(roads):
    if r['s'] == 't' or id(r) in isnet or r['c'] == 'service' or r['o']: continue
    p = r['p']; byend[key(p[0], p[1])].append(k); byend[key(p[-2], p[-1])].append(k)
def length(p): return sum(math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) for i in range(0, len(p) - 3, 2))
more = []
for r in [r for r in net if r['c'] not in HW]:
    for q in ((r['p'][0], r['p'][1]), (r['p'][-2], r['p'][-1])):
        far, c = 0, key(*q)
        while far < 130:
            nx = [k for k in byend.get(c, []) if id(roads[k]) not in isnet]; deg = len(street.get(c, []))
            if len(nx) != 1 or deg > 1: break
            k = nx[0]; s = roads[k]; isnet.add(id(s)); more.append(s); p = s['p']; far += length(p); a, b = key(p[0], p[1]), key(p[-2], p[-1]); c = b if a == c else a
print('streets that lead to a dive', len(more)); net += more
for r in more:
    p = r['p']
    for i in range(0, len(p), 2): use[key(p[i], p[i + 1])] += 1
street = collections.defaultdict(list)
for k, r in enumerate(roads):
    if id(r) in isnet: continue
    if r['c'] == 'service' and r['s'] == '': continue
    p = r['p']
    for i in range(0, len(p), 2): street[key(p[i], p[i + 1])].append(k)
# cut at every place that two pieces share
edges = []
for r in net:
    p = r['p']; a = 0
    for i in range(2, len(p), 2):
        if i == len(p) - 2 or use[key(p[i], p[i + 1])] > 1 or street.get(key(p[i], p[i + 1])) or (p[i], p[i + 1]) in r.get('cut', ()):
            q = p[a:i + 2]
            if length(q) > .05: edges.append({**{k: r[k] for k in ('c', 's', 'l', 'n', 'one', 'link', 'w', 'ln', 'ref')}, 'p': q})
            a = i
print(len(net), 'pieces', len(edges), 'edges', round(sum(length(e['p']) for e in edges) / 1000), 'km')

# ---------------------------------------------------------------- samples: heights are asked for at each of them
X, Y, node, owner = [], [], {}, []
def vert(x, y):
    k = key(x, y)
    if k not in node: node[k] = len(X); X.append(x); Y.append(y)
    return node[k]
for e in edges:
    p = np.array(e['p']).reshape(-1, 2); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; keep = np.r_[True, np.diff(d) > 1e-6]; p, d = p[keep], d[keep]; n = max(1, round(d[-1] / STEP)); L = d[-1]
    s = np.linspace(0, L, n + 1)
    # corners of the line stay where they are when they bend it
    x, y = np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1]); ids = [vert(*p[0])]
    for i in range(1, n): ids.append(len(X)); X.append(float(x[i])); Y.append(float(y[i]))
    ids.append(vert(*p[-1])); e['id'] = ids; e['L'] = L; e['s'] = e['s']
X, Y = np.array(X), np.array(Y); N = len(X); fixed = np.zeros(N, bool)
for k, i in node.items():
    if street.get(k): fixed[i] = True
print(N, 'places', fixed.sum(), 'on a street')
# which pieces lie on a great bridge, and the places where another road meets one of them: these have the height of the deck
given = np.zeros(N); GT = shapely.STRtree([d['g'] for d in BR])
def upper(e): return 'Upper' in e['n'] or 'Lower' not in e['n'] and e['l'] >= (3 if best_b == 'verrazzano' else 2)
for e in edges:
    I = e['id']; m = I[len(I) // 2]; a, b = I[max(0, len(I) // 2 - 1)], I[min(len(I) - 1, len(I) // 2 + 1)]; hx, hy = X[b] - X[a], Y[b] - Y[a]; h = math.hypot(hx, hy) or 1; best = None; near = []
    for k in GT.query(Point(X[m], Y[m]).buffer(18)):
        d = BR[k]; t, g, u, v, zz = along(d, X[m], Y[m]); dot = (hx * u + hy * v) / h
        if not .5 < t < d['s'][-1] - .5 or abs(dot) < .85 or (e['one'] and d['one'] and dot < 0) or g > d['w'] / 2 + (1 if e['link'] else 30 if d['b'] in ('gwb', 'hamilton', 'verrazzano') and zz > 1.5 else 10): continue
        if e['link'] and e['l'] <= 0 and e['s'] != 'b' and zz > 5: continue
        near.append((g, zz, d))
    if near: # two decks one over the other: the map says which
        best_b = near[0][2]['b']; g0 = max(min(q[0] for q in near), 6); up = upper(e); near = [q for q in near if q[0] < g0 + 2.5]; two = max(q[1] for q in near) - min(q[1] for q in near) > 3; near.sort(key=lambda q: ((-q[1] if up else q[1]) if two else 0, q[0])); best = (near[0][0], near[0][2])
    e['over'] = best[1]['b'] if best else ''; e['deck'] = best[1] if best else None
at2 = collections.defaultdict(lambda: [0, 0])
for e in edges:
    for i in (e['id'][0], e['id'][-1]): at2[i][1 if e['over'] else 0] += 1
pins = 0; laid = {}
for e in edges:
    if not e['over']: continue
    for i in e['id']:
        t, g, u, v, zz = along(e['deck'], X[i], Y[i]); laid[i] = zz
        if fixed[i] and zz < 1 and not given[i]: continue
        if not (at2[i][0] and given[i]): given[i] = zz
        fixed[i] = True; pins += 1
# Where the bridge comes down a cliff in truth and over a long approach here, a ramp may hang far too high for its length: it is left out, with whatever leads nowhere else.
import heapq
gone = 0; OUT = '.cache/levels/out.json'; import os
if '--again' not in sys.argv and os.path.exists(OUT): os.remove(OUT)
out = set(json.load(open(OUT)) if os.path.exists(OUT) else [])  # what an earlier round has found out
for k, e in enumerate(edges): e['no'] = k
def arms_of():
    A = collections.defaultdict(list)
    for k, e in enumerate(edges):
        if e['over'] or k in out: continue
        a, b = e['id'][0], e['id'][-1]; A[a].append((b, e['L'], k)); A[b].append((a, e['L'], k))
    return A
ends2 = [n for k in out for n in (edges[k]['id'][0], edges[k]['id'][-1])]
def prune(ends2):  # what is left of a ramp leads nowhere
    global gone
    while ends2:
        n = ends2.pop(); AR = arms_of()
        if fixed[n] or len(AR[n]) != 1: continue
        b, l, k = AR[n][0]
        if not edges[k]['link']: continue
        out.add(k); gone += 1; ends2.append(b)
prune(ends2)
while True:
    AR = arms_of(); worst = (.115, None)
    for s0 in [i for i in AR if fixed[i] and given[i] > 1.5]:
        D = {s0: 0.}; first = {}; H = [(0., s0)]
        while H:
            d, n = heapq.heappop(H)
            if d > D[n] or d > 700: continue
            if n != s0 and fixed[n]:
                g = abs(given[s0] - given[n]) / max(d, 1)
                if g > worst[0]: worst = (g, first[n])
                continue
            for b, l, k in AR[n]:
                if d + l < D.get(b, 1e9): D[b] = d + l; first[b] = first.get(n, k); heapq.heappush(H, (d + l, b))
    if worst[1] is None: break
    out.add(worst[1]); gone += 1; prune([edges[worst[1]]['id'][0], edges[worst[1]]['id'][-1]])
edges = [e for k, e in enumerate(edges) if k not in out]; print('ramps too steep for a high bridge, left out', gone)
print('pieces on the great bridges', collections.Counter(e['over'] for e in edges if e['over']), 'places that meet a deck', pins)

# lanes, width, level and speed from the city's centre lines: the nearest one that runs the same way
CL, CA = [], []
for l in gzip.open(f'{A.nyc}/centerline.jsonl.gz', 'rt'):
    r = json.loads(l)
    if r.get('rw_type') not in ('1', '2', '3', '4', '9'): continue
    for g in shapely.get_parts(shapely.transform(shapely.force_2d(shape(r['the_geom'])), loc)): CL.append(g); CA.append(r)
CT = shapely.STRtree(CL)
num = lambda v: float(v) if v not in (None, '') else 0.
for e in edges:
    ln = LineString(np.array(e['p']).reshape(-1, 2)); m = ln.interpolate(.5, normalized=True); a, b = ln.interpolate(.45, normalized=True), ln.interpolate(.55, normalized=True); h = (b.x - a.x, b.y - a.y); hl = math.hypot(*h) or 1; best = None
    for k in CT.query(m.buffer(9)):
        g = CL[k]; t = g.project(m); q = g.interpolate(t); d = q.distance(m)
        if d > 9: continue
        a, b = g.interpolate(max(0, t - 3)), g.interpolate(t + 3); v = (b.x - a.x, b.y - a.y); dot = abs(v[0] * h[0] + v[1] * h[1]) / (hl * (math.hypot(*v) or 1))
        if dot < .93: continue
        r = CA[k]; hw = r['rw_type'] in '2349'; c = d + (0 if hw == (e['c'] in HW) else 6) + (3 if (r['rw_type'] == '9') != bool(e['link']) else 0)
        if best is None or c < best[0]: best = (c, r)
    r = best[1] if best else {}; e['lane'] = int(num(r.get('number_travel_lanes'))) or (max(1, round(e['w'] / 4.2)) if e['link'] else min(3, e['ln'] or 2)); w = num(r.get('streetwidth')) * .3048
    e['lane'] = min(e['lane'], 6); e['wide'] = w if 3.2 * e['lane'] <= w <= 4.6 * e['lane'] + 3.5 else 3.45 * e['lane'] + (1.6 if e['link'] or e['lane'] < 2 else 1.2); e['mph'] = int(num(r.get('posted_speed')) or (25 if e['link'] else 50)); e['cscl'] = (num(r.get('from_level_code')) or 13, num(r.get('to_level_code')) or 13)
    if e['link'] and e['lane'] == 1: e['wide'] = max(e['wide'], 5.2)
print('lanes', collections.Counter(e['lane'] for e in edges))

# ---------------------------------------------------------------- what is wished for, and what must be
want, pull = np.zeros(N), np.full(N, .02); lo, hi = np.full(N, -1e9), np.full(N, 1e9)
LEVEL = {1: 6.4, 2: 12.2, 3: 18, 4: 23}
KNOWN = [  # published clearances of what goes over water, plus the slab; (lng, lat, metres round it, name, height of the deck)
    (-73.9527, 40.8517, 620, 'George Washington', 62.4), (-74.04545, 40.60634, 1100, 'Verrazz', 67.4), (-73.82975, 40.80205, 560, 'Whitestone', 39.4), (-73.79362, 40.80028, 440, 'Throgs Neck', 42.4), (-73.9267, 40.77967, 400, 'Robert F|Triborough|RFK', 40.4),
    (-73.9290, 40.7283, 260, 'Kosciuszko', 30), (-74.1422, 40.6417, 420, 'Bayonne', 40.4), (-73.9985, 40.6741, 130, 'Gowanus|Brooklyn.Queens|^$', 27), (-73.9285, 40.8456, 170, 'Alexander Hamilton|Cross Bronx', 31), (-73.9223, 40.8778, 170, 'Henry Hudson', 30), (-73.9283, 40.8006, 90, 'Robert F|Triborough|RFK', 18), (-73.9215, 40.7985, 110, 'Robert F|Triborough|RFK', 18)]
TUBES = [  # how deep the great tunnels run (metres below the street): (name, depth of the lowest place)
    ('Queens.Midtown Tunnel', 27), ('Lincoln Tunnel$', 25), ('Holland Tunnel', 26), ('Brooklyn.Battery|Hugh L', 30)]
chain = collections.defaultdict(list)
for k, e in enumerate(edges):
    chain[e['id'][0]].append(k); chain[e['id'][-1]].append(k)
mark = np.zeros(N, int)
for e in edges:
    I = e['id'][1:-1] or e['id']; l = e['l']; up = e['s'] == 'b' and l >= 0; t = LEVEL.get(max(1, l), 23) if up else 0
    if e['s'] == 't': t = -6.2 * max(1, -l); pw = .02
    pw = .5 if up else .05 if e['s'] != 't' else .012
    for i in I:
        if up and t > want[i]: want[i], pull[i] = t, pw
        elif e['s'] == 't' and want[i] <= 0: want[i], pull[i] = min(want[i], t), pw
        elif not up: pull[i] = max(pull[i], pw)
    for lng, lat, r, n, z in KNOWN:
        c = at(lng, lat)
        if (up or l > 0) and re.search(n, e['n']):
            for i in e['id']:
                if math.hypot(X[i] - c[0], Y[i] - c[1]) < r: want[i], pull[i] = z, 1.5
for i, zz in laid.items(): want[i], pull[i] = zz, 1.5
# the shelf below Brooklyn Heights (1954): two roadways one over the other, the way to Queens on top, and the Promenade over both
c = at(-73.9979, 40.6972)
for e in edges:
    if 'Queens Expressway' not in e['n'] or e['link']: continue
    I = e['id']; north = Y[I[-1]] > Y[I[0]]
    for i in I:
        if math.hypot(X[i] - c[0], Y[i] - c[1]) < 300: want[i], pull[i] = (11.3 if north else 5.5), 1.5
# the long tubes: a trough whose walls are as steep as they were built (3.5 to 4 %)
for name, dep in TUBES:
    ks = [k for k, e in enumerate(edges) if e['s'] == 't' and re.search(name, e['n'])]; adj = collections.defaultdict(list)
    for k in ks:
        e = edges[k]; I = e['id']; d = e['L'] / (len(I) - 1)
        for a, b in zip(I, I[1:]): adj[a].append((b, d)); adj[b].append((a, d))
    seen = set()
    for s0 in list(adj):
        if s0 in seen or len(adj[s0]) != 1: continue
        path, dist, c, prev = [s0], [0.], s0, None; seen.add(s0)
        while True:
            nx = [(b, d) for b, d in adj[c] if b not in seen]
            if not nx: break
            b, d = nx[0]; seen.add(b); path.append(b); dist.append(dist[-1] + d); c = b
        L = dist[-1]
        if L < 600: continue
        for i, s in zip(path, dist):
            t = min(s, L - s); want[i] = -max(5.6, min(dep, 5.6 + t * .037)) if t > 25 else -5.6; pull[i] = 1.
            hi[i] = -5.4
        print(name, round(L), 'm')
# crossings
segs, own = [], []
for k, e in enumerate(edges):
    I = np.array(e['id'])
    for j in range(len(I) - 1): segs.append(((X[I[j]], Y[I[j]]), (X[I[j + 1]], Y[I[j + 1]]))); own.append((k, I[j], I[j + 1]))
SG = shapely.linestrings(np.array(segs)); ST = shapely.STRtree(SG); pairs = []; cover = collections.defaultdict(list)
def lev(e): return e['l'] + (0 if e['s'] != 'b' or e['l'] else 1) - (1 if e['s'] == 't' and not e['l'] else 0)
def cross(a, b, c, d):
    r, s = b - a, d - c; q = r[0] * s[1] - r[1] * s[0]
    if abs(q) < 1e-9: return None
    t = ((c - a)[0] * s[1] - (c - a)[1] * s[0]) / q; u = ((c - a)[0] * r[1] - (c - a)[1] * r[0]) / q
    return (t, u) if -1e-6 <= t <= 1 + 1e-6 and -1e-6 <= u <= 1 + 1e-6 else None
xy = np.column_stack([X, Y]); q = ST.query(SG, predicate='intersects')
for i, j in q.T:
    if i >= j: continue
    a, b = own[i], own[j]
    if a[0] == b[0] or {a[1], a[2]} & {b[1], b[2]}: continue
    c = cross(xy[a[1]], xy[a[2]], xy[b[1]], xy[b[2]])
    if not c: continue
    la, lb = lev(edges[a[0]]), lev(edges[b[0]])
    if la == lb:
        la, lb = sum(edges[a[0]]['cscl']), sum(edges[b[0]]['cscl'])
        if la == lb: continue
    if la < lb: pairs.append((b[1], b[2], c[1], a[1], a[2], c[0]))
    else: pairs.append((a[1], a[2], c[0], b[1], b[2], c[1]))
    if la < lb: cover[a[0]].append((a[1], c[0], b[0], None))
    else: cover[b[0]].append((b[1], c[1], a[0], None))
# streets and rails of the map: they stay where they are, the highway goes over or under
S2, SO = [], []
for k, r in enumerate(roads):
    if id(r) in isnet or MINE.match(r['n']) or r['c'] == 'service' and not r['s']: continue
    p = r['p']
    for i in range(0, len(p) - 3, 2): S2.append(((p[i], p[i + 1]), (p[i + 2], p[i + 3]))); SO.append(k)
S2 = shapely.linestrings(np.array(S2)); q = ST.query(S2, predicate='intersects'); over = under = odd = 0; roof = collections.defaultdict(list); hard = {}
for i, j in q.T:
    r = roads[SO[i]]; k, a, b = own[j]; e = edges[k]; c = shapely.get_coordinates(S2[i]); t = cross(xy[a], xy[b], c[0], c[1])
    if not t: continue
    pt = xy[a] + (xy[b] - xy[a]) * t[0]
    if min(np.hypot(*(pt - xy[a])), np.hypot(*(pt - xy[b]))) < .4 and (fixed[a] or fixed[b]): continue
    if r['s'] == 't': continue  # a street that dives by itself is in the net; service tunnels do not count
    le, lr = lev(e), lev(r)
    if le == lr:
        le = 0 if e['cscl'][0] + e['cscl'][1] == 26 else (sum(e['cscl']) - 26) / 8
        if e['s'] != 'b' and e['c'] not in HW: continue
        if le == 0: odd += 1; continue
        lr = 0
    if le > lr:
        for i2 in (a, b): lo[i2] = max(lo[i2], UNDER)
        over += 1
    else:
        for i2 in (a, b): hi[i2] = min(hi[i2], -BELOW)
        under += 1; roof[k].append((a, b, t[0], r['w'] / 2 + (3.6 if r['c'] != 'service' else .8), abs(math.sin(math.atan2(*(c[1] - c[0])[::-1]) - math.atan2(*(xy[b] - xy[a])[::-1])))))
print('over streets', over, 'under streets', under, 'no level known', odd, 'over each other', len(pairs))
for e in edges:  # covered ways are deep all along
    if e['s'] == 't':
        for i in e['id'][1:-1]: hi[i] = min(hi[i], -4.9)
bad = fixed & ((lo > 0) | (hi < 0)); lo[fixed] = np.minimum(lo[fixed], given[fixed]); hi[fixed] = np.maximum(hi[fixed], given[fixed]); print('fixed places that had to move', bad.sum())

# ---------------------------------------------------------------- the solution: least squares, again and again with what is not yet right pulled harder
bend = []  # triples of places in a line: within an edge, and through every pair of edges that goes on
for e in edges:
    I = e['id']; d = e['L'] / (len(I) - 1)
    for a, b, c in zip(I, I[1:], I[2:]): bend.append((a, b, c, d, d, 1.))
for n, ks in chain.items():
    arms = []
    for k in ks:
        e = edges[k]; I = e['id']; d = e['L'] / (len(I) - 1)
        if I[0] == n: arms.append((I[1], d))
        if I[-1] == n: arms.append((I[-2], d))
    for a in range(len(arms)):
        for b in range(a + 1, len(arms)):
            u, v = xy[arms[a][0]] - xy[n], xy[arms[b][0]] - xy[n]
            if (u @ v) / (np.hypot(*u) * np.hypot(*v) + 1e-9) < -.7: bend.append((arms[a][0], n, arms[b][0], max(arms[a][1], 1.), max(arms[b][1], 1.), 1.))
B = np.array(bend); ia, ib, ic = B[:, 0].astype(int), B[:, 1].astype(int), B[:, 2].astype(int); d1, d2 = B[:, 3], B[:, 4]; m = len(B); r = np.arange(m)
D2 = sp.csr_matrix((np.r_[1 / d1, -1 / d1 - 1 / d2, 1 / d2], (np.r_[r, r, r], np.r_[ia, ib, ic])), (m, N))  # change of slope at each place
ea = np.concatenate([e['id'][:-1] for e in edges]); eb = np.concatenate([e['id'][1:] for e in edges]); el = np.concatenate([np.full(len(e['id']) - 1, max(.5, e['L'] / (len(e['id']) - 1))) for e in edges]); gm = np.concatenate([np.full(len(e['id']) - 1, .062 if e['link'] or e['c'] not in HW else .048) for e in edges])
m2 = len(ea); r = np.arange(m2); D1 = sp.csr_matrix((np.r_[-1 / el, 1 / el], (np.r_[r, r], np.r_[ea, eb])), (m2, N))
PR = np.array(pairs); m3 = len(PR); r = np.arange(m3); C = sp.csr_matrix((np.concatenate([1 - PR[:, 2], PR[:, 2], PR[:, 5] - 1, -PR[:, 5]]), (np.r_[r, r, r, r], np.concatenate([PR[:, 0], PR[:, 1], PR[:, 3], PR[:, 4]]).astype(int))), (m3, N))
free = np.flatnonzero(~fixed); F = sp.identity(N, format='csr')[:, free]; z = given.copy(); w1 = np.zeros(m2); w3 = np.zeros(m3); wl = np.zeros(N); wh = np.zeros(N)
big = 100.
for it in range(40 if '--again' in sys.argv else 14):
    s = D1 @ z; sg = np.sign(s); g = C @ z
    w1 = np.where(np.abs(s) > gm - 1e-4, np.minimum(np.maximum(w1 * 1.6, 60), 2.5e4), w1 * .5); w3 = np.where(g < UNDER + .01, np.minimum(np.maximum(w3 * 1.6, 1), big * 4), w3 * .5); wl = np.where(z < lo + .01, np.minimum(np.maximum(wl * 1.6, 1), big * 4), wl * .5); wh = np.where(z > hi - .01, np.minimum(np.maximum(wh * 1.6, 1), big * 4), wh * .5)
    if not it: w1[:] = 0
    flat = np.where((want == 0) & (it > 0), .22 / (np.abs(z) + .12), pull * .05)  # nobody digs or fills without a reason: a road that may lie on the street does
    M = (D2.T * 900) @ D2 + D1.T @ sp.diags(w1) @ D1 + C.T @ sp.diags(w3) @ C + sp.diags(flat + wl + wh)
    b = flat * want + wl * np.where(np.isfinite(lo) & (lo > -1e8), lo, 0) + wh * np.where(hi < 1e8, hi, 0) + D1.T @ (w1 * gm * sg) + C.T @ (w3 * UNDER)
    z = given.copy(); z[free] = splu((F.T @ M @ F).tocsc(), permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0., options=dict(SymmetricMode=True)).solve(F.T @ (b - M @ given))
    if it % 5 == 0 or it == 39: s = np.abs(D1 @ z); print(it, 'steepest', np.round(np.percentile(s, [50, 90, 99, 99.9, 100]), 3), 'crossings short', ((C @ z) < UNDER - .5).sum(), 'streets short', (z < lo - .5).sum(), (z > hi + .5).sum(), flush=True)
# ramps of the great bridges that came out too steep: out with them, and once more from the start
AR = collections.defaultdict(list); steep = set()
for k, e in enumerate(edges):
    if e['over']: continue
    AR[e['id'][0]].append(k); AR[e['id'][-1]].append(k); I = e['id']; d = e['L'] / (len(I) - 1); run = 0.
    for a, b in zip(I, I[1:]):
        run = run + d if abs(z[a] - z[b]) / max(d, .5) > .115 else 0.
        if run > 14: steep.add(k)
seen = {i for i in AR if fixed[i] and given[i] > 1.5}; Q = [(i, 0.) for i in seen]; new = set()
while Q:
    n, far = Q.pop()
    for k in AR[n]:
        e = edges[k]
        if not e['link'] or k in new: continue
        if k in steep: new.add(k); continue
        b = e['id'][-1] if e['id'][0] == n else e['id'][0]
        if b not in seen and far + e['L'] < 700 and not fixed[b]: seen.add(b); Q.append((b, far + e['L']))
rounds = sum(a == '--again' for a in sys.argv); print('ramps that came out too steep', len(new), 'round', rounds)
if new and rounds < 4:
    json.dump(sorted(out | {edges[k]['no'] for k in new}), open(OUT, 'w')); sys.stdout.flush(); os.execv(sys.executable, [sys.executable, '-u', *sys.argv, '--again'])
for e in edges: e.pop('deck', None)
pickle.dump((edges, dict(roof), pairs, z, X, Y, fixed, given, LAND), open('.cache/levels/net.pkl', 'wb'))
