"""The street as it is now: speed humps, raised crossings, calmed turns, plazas made of road, tables outside, gardens that drink the rain, and how each crossing is painted."""
import collections, math, os, pickle, re
import numpy as np, shapely
from scipy.spatial import cKDTree
from .common import DATUM, FACTS, crossings, loc, num, ov, read, rows, shape, street
deg = lambda a: round(math.degrees(a)) % 360
def humps(log=print):
    """x, y, direction of the street, kind: 0 hump, 1 raised crossing. The city names the block and how many; they lie evenly along it, away from the corners."""
    out, n = [], 0
    for r in read('humps'):
        k = int(num(r.get('humps'))); g = r.get('the_geom')
        if not k or not g: continue
        L = shapely.line_merge(shape(g)); L = max(shapely.get_parts(L), key=shapely.length) if shapely.get_type_id(L) != 1 else L; l = L.length
        if l < 34: continue
        k = min(k, int((l - 20) // 22) + 1)
        for i in range(k):
            s = l * (i + 1) / (k + 1) if k < 3 else 20 + (l - 40) * i / (k - 1); p, a, b = (L.interpolate(v) for v in (s, max(0, s - 3), min(l, s + 3))); out.append((p.x, p.y, deg(math.atan2(b.y - a.y, b.x - a.x)), 0)); n += 1
    P, W = crossings(); T = cKDTree(P); side = dict(E=0, N=math.pi / 2, W=math.pi, S=-math.pi / 2); m = 0
    from pyproj import Transformer
    F = Transformer.from_crs(2263, 4326, always_xy=True); R = [r for r in read('raised') if num(r.get('x')) > 1e5]; q = loc(np.column_stack(F.transform([num(r['x']) for r in R], [num(r['y']) for r in R])))
    for r, p in zip(R, q):
        d, i = T.query(p); t = r.get('treatment') or ''; legs = W[i] if d < 15 else []; want = next((side[c] for c, w in (('N', ' N Leg'), ('S', ' S Leg'), ('E', ' E Leg'), ('W', ' W Leg'), ('N', 'north'), ('S', 'South C'), ('W', 'West C')) if w in t), None)
        if not legs or 'block' in t: out.append((*p, 0, 2)); m += 1; continue   # 2: raised crossing between two corners, across the street it lies on
        a = max(legs, key=lambda w: math.cos(w[0] - want))[0] if want is not None else min(legs, key=lambda w: w[2])[0]   # the city does not say which leg: these are built across the smaller street
        out.append((P[i][0] + math.cos(a) * 9, P[i][1] + math.sin(a) * 9, deg(a), 1)); m += 1
    log(f'{n} speed humps, {m} raised crossings'); return out
def turns(log=print):
    """Corners where rubber kerbs and posts slow the left turn: x, y."""
    P = [(num(r.get('long')), num(r.get('lat'))) for r in read('turns') if num(r.get('lat')) > 40 and not (r.get('treatment_') or '').startswith('Right')]; q = loc(P); log(f'{len(q)} calmed turns'); return [tuple(p) for p in q]
def plazas(log=print):
    out = [];
    for r in read('plazas'):
        if r.get('the_geom'): out += [(r.get('plazaname') or '', p) for p in shapely.get_parts(shapely.simplify(shape(r['the_geom']), .15)) if p.geom_type == 'Polygon' and p.area > 20]
    log(f'{len(out)} outlines of plazas'); return out
def lines():
    """Middle lines of the streets as short pieces, by name."""
    by = collections.defaultdict(list)
    for r in rows('centerline'):
        if r.get('the_geom') and r.get('rw_type') in ('1', '10', '13'):
            for part in r['the_geom']['coordinates']: by[street(r.get('stname_label') or r.get('full_street_name'))].append(shapely.LineString(loc([p[:2] for p in part])))
    return by
def fronts(L):
    """outlines of the houses with these numbers (BIN), from the footprints of 6_city_data.py"""
    f = f'{FACTS}/dining-houses.pkl'; need = {r['bin'] for r in L if r.get('bin')}
    if os.path.exists(f):
        H = pickle.load(open(f, 'rb'))
        if need <= set(H): return H
    H = dict.fromkeys(need)
    for r in rows('footprints'):
        if r.get('bin') in need and r.get('the_geom'): g = shape(r['the_geom']); H[r['bin']] = g if H[r['bin']] is None else shapely.union(H[r['bin']], g)
    pickle.dump(H, open(f, 'wb'), 4); return H
def dining(log=print):
    """x, y on the front of the house, direction of its street, kind: 0 on the sidewalk, 1 in the parking lane (from April to November). The points of the list lie on the middle line of the street: they only say how far along
    it the restaurant is; which side, and where the wall stands, says the outline of the house with its BIN. A row without a house is left out."""
    by = lines(); T = {}; out, seen, miss = [], set(), 0; L = [r for r in read('dining') if num(r.get('latitude')) > 40]; q = loc([(num(r['longitude']), num(r['latitude'])) for r in L]); H = fronts(L)
    for r, p in zip(L, q):
        kind = int(r['license_type'] == 'Roadway'); key = (r.get('bin') or r.get('street'), kind, r.get('assumed_name_s')); h = H.get(r.get('bin'))
        if key in seen: continue
        seen.add(key); s = street(re.sub(r'^[\d-]+[A-Z]?\s+(?:1/2\s+)?', '', (r.get('street') or '').upper())); pt = shapely.Point(p); g = None
        if s in by:
            if s not in T: T[s] = shapely.STRtree(by[s])
            i = T[s].nearest(pt); g = by[s][i] if by[s][i].distance(pt) < 40 else None
        if g is None or h is None or h.distance(pt) > 60: miss += 1; continue
        s = g.project(pt); m = g.interpolate(s); a, b = g.interpolate(max(0, s - 2)), g.interpolate(min(g.length, s + 2)); t = np.array([b.x - a.x, b.y - a.y]) / max(.01, math.hypot(b.x - a.x, b.y - a.y)); m = np.array([m.x, m.y]); c = np.array(h.centroid.coords[0]) - m; n = np.array([-t[1], t[0]]); n = n if n @ c > 0 else -n
        U = (shapely.get_coordinates(h) - m) @ t; lo, hi = U.min(), U.max(); lo, hi = (lo + 3, hi - 3) if hi - lo > 6 else ((lo + hi) / 2,) * 2; u = min(hi, max(lo, 0)); e = shapely.LineString([m + t * u, m + t * u + n * 45]).intersection(h)   # straight across the street, as far along it as the house allows
        if e.is_empty: miss += 1; continue
        e = shapely.get_coordinates(e); e = e[np.argmin((e - m) @ n)] + DATUM; out.append((*e, deg(math.atan2(t[1], t[0])), kind))
    log(f'{len(out)} places with tables outside, {sum(o[3] for o in out)} of them in the parking lane, {miss} without a house or a street'); return out
def gardens(log=print):
    """x, y, length and width in decimetres, kind: 0 planted, 1 grass; + 2 with a tree. Those under plain concrete cannot be seen."""
    out, seen = [], set(); L = [r for r in read('gardens') if r.get('row_onsite') == 'ROW' and 'Concrete Top' not in (r.get('asset_type') or '') and r.get('the_geom') and (r.get('status_gro') or '').startswith('Construct')]; q = loc([r['the_geom']['coordinates'][:2] for r in L])
    for r, p in zip(L, q):
        k = (round(p[0]), round(p[1]))
        if k in seen: continue
        seen.add(k); l = min(12, max(2, num(r.get('asset_leng')) * .3048 or 4)); w = min(2.4, max(.9, num(r.get('asset_widt')) * .3048 or 1.4)); grass = r['asset_type'] in ('ROWGS', 'ROWSGS', 'ROW Infiltration Basin with Grass Top'); out.append((*p, round(l * 10), round(w * 10), int(grass) + 2 * (r.get('tree_commo') not in ('N/A', None, ''))))
    log(f'{len(out)} gardens in the sidewalk'); return out
def marks(log=print):
    """How a crossing is painted, as people saw it: x, y, 0 two lines, 1 bars, 2 bars and lines."""
    q, C, tags = ov(['crossing']); out = []
    for p, t in zip(q, tags):
        m = t.get('crossing:markings'); k = {'lines': 0, 'dashes': 0, 'zebra': 1, 'zebra:bicolour': 1, 'zebra:double': 1, 'ladder': 2, 'ladder:skewed': 2, 'ladder:paired': 2}.get(m)
        if k is not None: out.append((*p, k))
    log(f'{len(out)} crossings whose paint is known: {collections.Counter(o[2] for o in out)}'); return out
