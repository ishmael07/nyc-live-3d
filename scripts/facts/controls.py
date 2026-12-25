"""Which crossings have traffic lights, stop signs or nothing, out of every list that knows.

Lights: four lists of the city name crossings that certainly have them (early walk, talking buttons, bus priority, all-way walk); the log of repairs to traffic lights (311, since 2010) names nearly all others; OpenStreetMap,
seen by people on the spot, is the second witness for the rest. Stop signs: work orders for R1-1 plates, reports of damaged ones (311), approved all-way stops, and OpenStreetMap, which also knows on which leg they stand.
Result: one row per crossing of centre lines: x, y, bits, and the directions of the legs with a stop sign. Crossings nobody lists are in it too, as such, so that a light never lands on the wrong corner."""
import collections, math, re
import numpy as np
from scipy.spatial import cKDTree
from .common import crossings, loc, num, ov, read, rows, street
LIGHT, EARLY, BUTTON, ALLWALK, BIKE, ARM, STOPS, ALLSTOP, KNOWN = 1, 2, 4, 8, 16, 32, 64, 128, 256   # bits; KNOWN: somebody lists it, or two witnesses agree that there is no light
def groups(P, W):
    """Crossings of the same two streets close together (a divided avenue, its service roads) are one place with one set of lights."""
    T = cKDTree(P); up = list(range(len(P))); names = [frozenset(q[1] for q in w) for w in W]
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i, j in sorted(T.query_pairs(45), key=lambda q: math.dist(P[q[0]], P[q[1]])):
        if len(names[i] & names[j]) > 1 or math.dist(P[i], P[j]) < 9: up[root(i)] = root(j)
    G = np.array([root(i) for i in range(len(P))]); return T, names, G
def build(log=print):
    P, W = crossings(); T, names, G = groups(P, W); by = collections.defaultdict(lambda: collections.Counter()); lost = collections.Counter()
    def place(name, xy, A=None, n=None, far=20, wide=60):
        """Gives every row of a list to the place it means: the nearest crossing of the two streets it names, else simply the nearest."""
        d, i = T.query(xy, k=10, distance_upper_bound=wide)
        for k in range(len(xy)):
            ok = [(q, int(j)) for q, j in zip(d[k], i[k]) if j < len(P)]; ab = A and {street(v) for v in A[k]}
            j = next((j for q, j in ok if ab and len(ab) > 1 and ab <= names[j]), None)
            if j is None: j = next((j for q, j in ok if ab and ab & names[j] and q < 32), None)
            if j is None: j = next((j for q, j in ok if q < far), None)
            if j is None: lost[name] += 1; continue
            by[G[j]][name] += n[k] if n else 1
    at = lambda L, a='long', b='lat': loc([(num(r.get(a)), num(r.get(b))) for r in L]); pt = lambda L: loc([r['the_geom']['coordinates'] for r in L])
    for k in ('walk-first', 'bus-first'): L = read(k); place(k, at(L), [(r.get('a'), r.get('b')) for r in L])
    L = [r for r in read('button') if r.get('the_geom')]; place('button', pt(L), [re.split(r'\s+(?:and|&|/)\s+', r.get('location') or '', maxsplit=1) for r in L])
    L = [r for r in read('all-walk') if r.get('the_geom')]; place('all-walk', pt(L), [(r.get('a'), r.get('b')) for r in L])
    for k in ('log-light', 'log-bike', 'log-arm', 'log-stop'): L = read(k); place(k, at(L, 'longitude', 'latitude'), [(r.get('a'), r.get('b')) for r in L], [int(r['n']) for r in L], far=12)
    # studies name the streets only: the crossing is the one place in the borough where both meet
    where = collections.defaultdict(set); BORO = {'Manhattan': 1, 'Bronx': 2, 'Brooklyn': 3, 'Queens': 4, 'Staten Island': 5}
    for i, w in enumerate(W):
        s = sorted(names[i])
        for a in range(len(s)):
            for b in range(a): where[(w[0][4], s[b], s[a])].add(G[i])
    for r in read('studies'):
        if r.get('midblock') == 'Yes' or r.get('removal') == 'Yes': continue
        q = where.get((BORO.get(r.get('borough')), *sorted((street(r.get('mainstreet')), street(r.get('crossstreet1')))))) or ()
        if len(q) == 1: by[next(iter(q))]['study ' + r['statusdescription'].split()[0]] += 1
    # what people saw on the spot
    xy, C, tags = ov(['traffic_signals', 'stop', 'crossing']); legs = collections.defaultdict(list); cross = []
    S = [k for k, (c, t) in enumerate(zip(C, tags)) if c == 'traffic_signals' and t.get('traffic_signals') not in ('blinker', 'emergency', 'ramp_meter', 'flashing', 'continuous_green')]; place('osm light', xy[S], far=26)
    S = [k for k, (c, t) in enumerate(zip(C, tags)) if c == 'crossing' and (t.get('crossing') == 'traffic_signals' or t.get('crossing:signals') == 'yes')]; place('osm walk light', xy[S], far=26)
    S = [k for k, (c, t) in enumerate(zip(C, tags)) if c == 'crossing' and (t.get('crossing:signals') == 'no' or t.get('crossing') in ('uncontrolled', 'unmarked'))]; place('osm no light', xy[S], far=22)
    def leg(k, p, reach=30):
        d, i = T.query(p, k=4, distance_upper_bound=reach)
        for q, j in zip(d, i):
            if j == len(P) or q < 1.2: continue
            th = math.atan2(p[1] - P[j][1], p[0] - P[j][0]); a = min(W[j], key=lambda w: 1 - math.cos(w[0] - th))
            if math.cos(a[0] - th) > .8: legs[int(j)].append((a[0], k)); by[G[j]][k] += 1; return
        j = next((int(j) for q, j in zip(d, i) if j < len(P) and q < 6), None)
        if j is not None: by[G[j]][k + ' all'] += 1   # drawn on the crossing itself
    for k, (c, t) in enumerate(zip(C, tags)):
        if c == 'stop': leg('osm stop', xy[k])
    # orders for the plate itself, and for plates that hang on a light: placed by the street and the corner they name
    from pyproj import Transformer
    F = Transformer.from_crs(2263, 4326, always_xy=True); X, H = [], []
    for r in rows('signs'):
        if num(r.get('sign_x_coord')) < 1e5: continue
        sup = r.get('support') or ''; stop = r.get('sign_code') == 'R1-1'; lit = sup in ('TS', 'PS', 'MAST')
        if stop or lit: X.append((num(r['sign_x_coord']), num(r['sign_y_coord']))); H.append(((r.get('on_street'), r.get('from_street')), stop, lit))
    X = np.array(X); q = loc(np.column_stack(F.transform(X[:, 0], X[:, 1])))
    for k, sel in (('order stop', 1), ('order light', 2)): I = [i for i, h in enumerate(H) if h[sel]]; place(k, q[I], [H[i][0] for i in I], far=26, wide=45)
    # ---- the verdict
    out, n = [], collections.Counter(); v = {}
    for g in set(G.tolist()):
        e = by.get(g) or {}; E = lambda *k: sum(e.get(q, 0) for q in k)
        listed = E('walk-first', 'button', 'bus-first', 'all-walk'); told = E('log-light'); seen = E('osm light', 'osm walk light'); ordered = E('order light'); study = E('study T/S', 'study LPI', 'study APS')
        lit = listed or told >= 4 or (told and (seen or ordered)) or seen >= 2 or (seen and ordered) or study
        stop = E('osm stop', 'osm stop all', 'order stop', 'log-stop', 'study A/W')
        if lit and not listed and stop >= 3 and not seen and told < 8: lit = 0   # the list of repairs also has a few wrong corners
        v[g] = (lit, stop, listed, told, seen, e); n['lit'] += bool(lit); n['listed'] += bool(listed); n['stop'] += bool(stop and not lit); n['neither'] += not (lit or stop)
    for i in range(len(P)):
        lit, stop, listed, told, seen, e = v[G[i]]; b = 0; L = []
        if lit: b |= LIGHT | KNOWN | (EARLY if e.get('walk-first') else 0) | (BUTTON if e.get('button') else 0) | (ALLWALK if e.get('all-walk') else 0) | (BIKE if e.get('log-bike') else 0) | (ARM if e.get('log-arm') else 0)
        elif stop:
            b |= STOPS | KNOWN; every = e.get('study A/W') or e.get('osm stop all', 0) > 1; b |= ALLSTOP if every else 0; L = sorted({round(a / (2 * math.pi) * 64) % 64 for a, _ in legs.get(i, [])}); L = [a for k, a in enumerate(L) if not k or a - L[k - 1] > 2]
        elif e.get('osm no light'): b |= KNOWN
        out.append((P[i][0], P[i][1], b, L))
    log(f'{len(P)} crossings, {len(v)} places: ' + ', '.join(f'{a} {c}' for a, c in n.items()) + f'; rows without a place: {dict(lost)}'); return out, v, G, by, names
