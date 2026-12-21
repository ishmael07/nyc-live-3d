#!/usr/bin/env python3
"""NYC map pipeline, step 2: vector basemap (MVT in PMTiles) + a small harbour mask texture. See 1_download.py.

Layers: water, waterline, land (parks, grass, pitches, beaches, piers, plazas ...), road, path, rail, aeroway,
        bridge (deck polygons), label.
Real street widths (attribute w, metres kerb to kerb) are measured from the distance between the
sidewalks / building fronts on the two sides of the street, then clamped to a sane range for the road class.
"""
import json, math, os, subprocess, sys
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from shapely.geometry import box
from shapely.ops import substring

HERE = os.path.dirname(os.path.abspath(__file__))
IN = f'{HERE}/../.cache/overture/'
TMP = f'{HERE}/../.cache/tmp/'
OUT = f'{HERE}/../public/data/map/'
BBOX = (-74.27, 40.48, -73.68, 40.93)
KX, KY = 111320 * math.cos(math.radians(40.74)), 111132.0
os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)

def rows(t, cols=None): return pq.read_table(f'{IN}{t}.parquet', columns=cols).to_pylist()
def name(r): return (r.get('names') or {}).get('primary') if r.get('names') else None
def m(g): return shapely.transform(g, lambda c: np.column_stack([(c[:, 0] + 73.98) * KX, (c[:, 1] - 40.74) * KY]))

BOROS = ('New York County', 'Kings County', 'Queens County', 'Bronx County', 'Richmond County')
nyc = shapely.union_all([shapely.from_wkb(r['geometry']) for r in rows('division_area')
                         if r['subtype'] == 'county' and r['is_land'] and name(r) in BOROS]).buffer(0.0015)
shapely.prepare(nyc)
clip = box(*BBOX)

out = open(TMP + 'basemap.geojsonl', 'w')
count = {}
def emit(layer, g, props, zmin=0, zmax=None):
    if g is None or g.is_empty: return
    if props.get('name') and any(not (o < 1024 or 7680 <= o < 7936 or 8192 <= o < 8704) for o in map(ord, props['name'])):   # a few OSM names are in scripts that 4_glyphs.py does not bake
        props = {**props, 'name': None}
        if layer == 'label': return
    t = {'layer': layer, 'minzoom': zmin}
    if zmax is not None: t['maxzoom'] = zmax
    f = {'type': 'Feature', 'tippecanoe': t, 'properties': {k: v for k, v in props.items() if v not in (None, False, '')},
         'geometry': shapely.geometry.mapping(g)}
    out.write(json.dumps(f, separators=(',', ':')) + '\n')
    count[layer] = count.get(layer, 0) + 1

def zoom_for_area(a_m2, base=0.0):  # smallest zoom at which the polygon is about 3 px across
    z = math.log2(59307 * 3 / max(1, math.sqrt(a_m2)))
    return int(min(14, max(9, math.ceil(z + base))))

def dms(g): return g.area * KX * KY

def far_water(bb):
    o = []
    for r in rows('water_far'):
        g = shapely.from_wkb(r['geometry'])
        if g.geom_type.endswith('Polygon') and r['subtype'] in ('ocean', 'river', 'lake', 'reservoir', 'water', 'human_made') and g.area > .0004: o.append(shapely.make_valid(g))
    u = shapely.union_all(o).intersection(box(*bb)).difference(clip.buffer(-.002)).simplify(.0012)
    return [p for p in shapely.get_parts(u) if p.geom_type == 'Polygon' and p.area > .0003]

# ---------------------------------------------------------------- water
labels = []
for r in rows('water'):
    g = shapely.from_wkb(r['geometry']); n = name(r)
    if r['class'] == 'swimming_pool':
        if g.geom_type.endswith('Polygon') and dms(g) > 60: emit('water', g, {'k': 'pool'}, 15)
        continue
    if r['subtype'] == 'physical' or r['class'] in ('cape', 'shoal', 'fairway', 'spring'):
        if n and r['class'] in ('bay', 'strait', 'tidal_channel'):
            p = g if g.geom_type == 'Point' else shapely.make_valid(g).intersection(clip).representative_point()
            if not p.is_empty: labels.append((p, {'k': 'water', 'name': n, 'r': 2 if g.area > .0005 else 6}, 9 if g.area > .0005 else 12))
        continue
    if g.geom_type.endswith('Polygon'):
        g = shapely.make_valid(g).intersection(clip.buffer(.01)); a = dms(g)
        if a < 80: continue
        emit('water', g, {'k': 'salt' if r['subtype'] in ('ocean', 'river') else 'fresh'}, zoom_for_area(a, 1))
        if n and a > 3000: labels.append((g.representative_point(), {'k': 'water', 'name': n, 'r': 4 if a > 1e6 else 7}, 11 if a > 1e6 else 14))
    elif g.geom_type.endswith('LineString'):
        if r['class'] in ('river', 'canal', 'tidal_channel') and n and g.length > .01: emit('waterline', g, {'k': 'name', 'name': n}, 11)
        elif r['class'] in ('stream', 'ditch', 'drain'): emit('waterline', g, {'k': 'stream', 'name': n}, 13)
print('water', count)

# ---------------------------------------------------------------- green / land use
LU = {'park': 'park', 'village_green': 'park', 'green': 'golf', 'fairway': 'golf', 'golf_course': 'golf', 'tee': 'golf', 'rough': 'golf', 'bunker': 'sand',
      'recreation_ground': 'park', 'dog_park': 'dirt', 'nature_reserve': 'park', 'grass': 'grass', 'meadow': 'grass', 'garden': 'garden', 'flowerbed': 'garden',
      'allotments': 'garden', 'greenfield': 'grass', 'pitch': 'pitch', 'track': 'track', 'playground': 'playground', 'schoolyard': 'playground', 'pedestrian': 'plaza', 'plaza': 'plaza',
      'cemetery': 'cemetery', 'grave_yard': 'cemetery', 'school': 'campus', 'university': 'campus', 'college': 'campus', 'hospital': 'campus',
      'industrial': 'industrial', 'railway': 'industrial', 'works': 'industrial', 'brownfield': 'dirt', 'construction': 'dirt', 'marina': None, 'stadium': 'campus',
      'water_hazard': 'water', 'lateral_water_hazard': 'water'}
ORDER = {'campus': 1, 'industrial': 0, 'park': 2, 'cemetery': 3, 'golf': 4, 'wood': 5, 'wetland': 3, 'scrub': 5, 'grass': 6, 'garden': 6, 'sand': 1, 'dirt': 6, 'playground': 8, 'track': 8, 'pitch': 9, 'plaza': 9, 'parking': 5, 'pier': 1, 'rock': 7}
SPORT = {'tennis': 'court', 'basketball': 'court', 'handball': 'court', 'pickleball': 'court', 'american_handball': 'court', 'baseball': 'ballfield', 'softball': 'ballfield'}
greens = []   # kept for the tree scatter in step 3
def land(g, k, n=None, sport=None):
    if not g.geom_type.endswith('Polygon'): return
    g = shapely.make_valid(g).intersection(clip); a = dms(g)
    if a < 25: return
    if k == 'track' and a > 14000: k = 'grass'                    # race courses, not running tracks
    if a > 5e7 and k not in ('wood',): return
    emit('land', g, {'k': k, 'o': ORDER.get(k, 5), 's': sport}, zoom_for_area(a, 1.5))
    if k in ('park', 'wood', 'cemetery', 'garden', 'grass'): greens.append((k, g))
    if n and k in ('park', 'cemetery', 'golf') and a > 2500:
        z = 10 if a > 1.5e6 else 11 if a > 5e5 else 12 if a > 2e5 else 13 if a > 6e4 else 14 if a > 2e4 else 15
        labels.append((g.representative_point(), {'k': 'park', 'name': n, 'r': int(20 - math.log(a))}, z))
for r in rows('land_use'):
    k = LU.get(r['class'])
    if not k: continue
    g = shapely.from_wkb(r['geometry'])
    if k == 'water': emit('water', g, {'k': 'fresh'}, 14); continue
    tags = dict(r['source_tags'] or [])
    sp = SPORT.get((tags.get('sport') or '').split(';')[0])
    if r['class'] == 'pitch' and not sp and (r['surface'] or '') in ('asphalt', 'paved', 'concrete', 'tartan'): sp = 'court'
    land(g, k, name(r), sp)
LD = {'wood': 'wood', 'forest': 'wood', 'scrub': 'scrub', 'shrub': 'scrub', 'shrubbery': 'scrub', 'heath': 'scrub', 'wetland': 'wetland', 'beach': 'sand', 'sand': 'sand', 'shingle': 'sand',
      'grass': 'grass', 'grassland': 'grass', 'bare_rock': 'rock', 'scree': 'rock', 'rock': 'rock'}
for r in rows('land'):
    if r['class'] in LD: land(shapely.from_wkb(r['geometry']), LD[r['class']], name(r))
for r in rows('land_cover', ['subtype', 'geometry']):               # ocean beaches that nobody has drawn in OSM
    if r['subtype'] == 'barren':
        g = shapely.from_wkb(r['geometry'])
        if g.bounds[3] < 40.605: land(g, 'sand')
decks = []
for r in rows('infrastructure', ['subtype', 'class', 'names', 'geometry']):
    c = r['class']
    if c not in ('pier', 'parking', 'bridge', 'runway', 'taxiway', 'apron', 'helipad', 'breakwater', 'groyne', 'quay', 'platform'): continue
    g = shapely.from_wkb(r['geometry']); poly = g.geom_type.endswith('Polygon')
    if c in ('pier', 'quay', 'breakwater', 'groyne'):
        if poly: land(g, 'pier')
        elif g.geom_type.endswith('LineString'): emit('land', m_back := shapely.transform(m(g).buffer(2.2, cap_style='flat'), lambda q: np.column_stack([q[:, 0] / KX - 73.98, q[:, 1] / KY + 40.74])), {'k': 'pier', 'o': 1}, 13)
    elif c == 'parking' and poly: land(g, 'parking')
    elif c == 'bridge' and poly and dms(g) > 150: decks.append(g)
    elif c in ('runway', 'taxiway', 'apron', 'helipad'):
        if poly: emit('aeroway', g, {'k': c + '_a'}, 11)
        elif g.geom_type.endswith('LineString'): emit('aeroway', g, {'k': c, 'name': name(r)}, 10 if c == 'runway' else 13)
import pickle; pickle.dump([(k, shapely.to_wkb(g)) for k, g in greens], open(TMP + 'greens.pkl', 'wb'))
print('land', count, flush=True)

# ---------------------------------------------------------------- roads
seg = rows('segment', ['names', 'subtype', 'class', 'subclass', 'road_flags', 'rail_flags', 'level_rules', 'access_restrictions', 'routes', 'geometry'])
for r in seg:
    r['g'] = shapely.from_wkb(r['geometry'])
    if r['subtype'] == 'rail': r['road_flags'] = r['rail_flags']
CAR = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street')
bt = pq.read_table(IN + 'building.parquet', columns=['geometry', 'class', 'height', 'names', 'subtype'])
bg = shapely.from_wkb(bt['geometry'].to_numpy(zero_copy_only=False))
bm = shapely.transform(bg, lambda c: np.column_stack([(c[:, 0] + 73.98) * KX, (c[:, 1] - 40.74) * KY]))
btree = STRtree(bm)
sw = [m(r['g']) for r in seg if r['subclass'] == 'sidewalk']
stree = STRtree(sw)
cars = [i for i, r in enumerate(seg) if r['class'] in CAR and r['subclass'] != 'link']
P, D, S = [], [], []
for i in cars:
    L = m(seg[i]['g']); n = min(8, max(1, int(L.length / 30)))
    for f in (np.arange(n) + .5) / n:
        a, b = L.interpolate(max(0, f - .02), True), L.interpolate(min(1, f + .02), True)
        dx, dy = b.x - a.x, b.y - a.y; q = math.hypot(dx, dy)
        if q < .01: continue
        P.append(((a.x + b.x) / 2, (a.y + b.y) / 2)); D.append((-dy / q, dx / q)); S.append(i)
P, D, S = np.array(P), np.array(D), np.array(S)
def cast(tree, geoms, sign, R):
    rays = shapely.linestrings(np.stack([P, P + D * sign * R], axis=1))
    q, t = tree.query(rays, predicate='intersects')
    d = shapely.distance(shapely.points(P[q]), shapely.intersection(rays[q], np.asarray(geoms, dtype=object)[t]))
    r = np.full(len(P), np.nan); np.fmin.at(r, q, d); return r
bL, bR = cast(btree, bm, 1, 32), cast(btree, bm, -1, 32)
sL, sR = cast(stree, sw, 1, 19), cast(stree, sw, -1, 19)
print('rays', len(P), 'bld', np.isfinite(bL + bR).mean(), 'sidewalk', np.isfinite(sL + sR).mean(), flush=True)
RANGE = {'motorway': (10, 15, 11.5), 'trunk': (9, 15, 11), 'primary': (11, 23, 15), 'secondary': (10, 21, 14), 'tertiary': (9, 16, 11), 'residential': (7.5, 11, 9),
         'unclassified': (6.5, 11, 8), 'living_street': (5, 9, 6.5)}
width = {}
order = np.argsort(S, kind='stable'); Ss = S[order]; starts = np.flatnonzero(np.r_[True, Ss[1:] != Ss[:-1]]); ends = np.r_[starts[1:], len(Ss)]
import warnings; warnings.filterwarnings('ignore')
for a, b in zip(starts, ends):
    ix = order[a:b]; i = Ss[a]; lo, hi, df = RANGE[seg[i]['class']]
    s = np.nanmedian(sL[ix] + sR[ix]); w = np.nanmedian(bL[ix] + bR[ix])
    if np.isfinite(s): v = s - 4.2
    elif np.isfinite(w): v = w * .56 if w < 34 else w * .6
    else: v = df
    if seg[i]['class'] in ('motorway', 'trunk') : v = df
    width[i] = round(float(min(hi, max(lo, v))), 1)

FIX = {'service': 5, 'unknown': 5, 'track': 3, 'pedestrian': 7}
SUB = {'driveway': 3, 'alley': 4, 'parking_aisle': 5.5, 'link': 6}
Z = {'motorway': 8, 'trunk': 9, 'primary': 10, 'secondary': 11, 'tertiary': 12, 'residential': 13, 'unclassified': 13, 'living_street': 13, 'pedestrian': 13, 'service': 14, 'unknown': 14, 'track': 15}
for i, r in enumerate(seg):
    c, sc, g = r['class'], r['subclass'], r['g']
    if r['subtype'] == 'water': emit('waterline', g, {'k': 'ferry', 'name': name(r)}, 11); continue
    if r['subtype'] == 'rail':
        if c in ('subway', 'monorail'): continue
    n = name(r); inside = nyc.intersects(g)
    if not g.intersects(clip): continue
    # split by bridge / tunnel ranges (linear references along the segment)
    cuts = {0., 1.}
    for f in r['road_flags'] or []:
        if f['between'] and ({'is_bridge', 'is_tunnel'} & set(f['values'] or [])): cuts |= set(f['between'])
    cuts = sorted(cuts); length = g.length * KY
    for a, b in zip(cuts, cuts[1:]):
        if (b - a) * length < .5: continue
        gg = g if (a, b) == (0., 1.) else substring(g, a, b, True); mid = (a + b) / 2
        fl = set()
        for f in r['road_flags'] or []:
            if not f['between'] or f['between'][0] <= mid <= f['between'][1]: fl |= set(f['values'] or [])
        lv = 0
        for l in r['level_rules'] or []:
            if not l['between'] or l['between'][0] <= mid <= l['between'][1]: lv = l['value'] or 0
        st = 'b' if 'is_bridge' in fl else 't' if 'is_tunnel' in fl else None
        if r['subtype'] == 'rail': emit('rail', gg, {'k': c, 's': st, 'l': lv}, 11 if c == 'standard_gauge' else 13); continue
        if c in ('footway', 'steps', 'path', 'cycleway', 'bridleway'):
            if st == 't': continue
            if not inside and c != 'cycleway': continue
            k = {'sidewalk': 'sidewalk', 'crosswalk': 'crosswalk'}.get(sc, 'steps' if c == 'steps' else 'bike' if c == 'cycleway' else 'path')
            emit('path', gg, {'k': k, 's': st, 'l': lv, 'name': n if k in ('path', 'bike') else None}, 13 if k == 'bike' else 14 if k == 'path' else 15); continue
        if not inside and c in ('service', 'unknown', 'track'): continue
        one = any((x.get('access_type') == 'denied' and (x.get('when') or {}).get('heading') == 'backward' and not (x.get('when') or {}).get('mode')) for x in r['access_restrictions'] or [])
        w = SUB.get(sc) or width.get(i) or FIX.get(c, 9)
        if sc == 'link': w = 6.5 if c in ('motorway', 'trunk') else 7
        ref = None
        for q in r['routes'] or []:
            if q.get('ref') and (q.get('network') or '').startswith('US'):
                p = {'US:I': 'I-', 'US:US': 'US ', 'US:NY': 'NY ', 'US:NJ': 'NJ '}.get(q['network'], '')
                if p and (ref is None or p == 'I-'): ref = p + q['ref']
        z = Z.get(c, 14)
        if sc == 'link': z = max(z + 2, 12)
        if sc in ('driveway', 'parking_aisle'): z = 15
        lanes = max(1, round(w / 3.4)) if c in CAR else 0
        emit('road', gg, {'c': c, 'w': w, 's': st, 'l': lv, 'name': n, 'one': one, 'link': sc == 'link', 'sub': sc if sc in ('driveway', 'parking_aisle', 'alley') else None,
                          'ln': lanes, 'ref': ref if c in ('motorway', 'trunk') else None, 'o': inside is False}, z)
# bridge deck polygons, without those that only carry the elevated subway (they would hide the avenue below)
rb = [r['g'] for r in seg if r['class'] in CAR and any('is_bridge' in (f['values'] or []) for f in r['road_flags'] or [])]; rbt = STRtree(rb)
for g in decks:
    q = rbt.query(g, predicate='intersects')
    if len(q) and shapely.length(shapely.intersection(np.array([rb[i] for i in q], dtype=object), g)).sum() * KY * 11 > .3 * dms(g): emit('bridge', g, {}, 12)
print('roads', count, flush=True)

# ---------------------------------------------------------------- yards + building names
area = shapely.area(bm)
# yards: the green between and behind the houses = land close to small buildings, minus the street
print('yards', flush=True)
from multiprocessing import Pool
small = np.flatnonzero((area < 420) & (np.array([(h or 8) < 17 for h in bt['height'].to_pylist()])))
cb = shapely.centroid(bg[small]); bx_, by_ = shapely.get_x(cb), shapely.get_y(cb); inn = shapely.contains_xy(nyc, bx_, by_)
man = shapely.from_wkb(next(r['geometry'] for r in rows('division_area') if r['subtype'] == 'county' and r['is_land'] and name(r) == 'New York County')); shapely.prepare(man)
near_nj = (bx_ < -73.95) & (bx_ > -74.12); keep = (inn | near_nj) & ~shapely.contains_xy(man, bx_, by_); small = small[keep]; bx_, by_ = bx_[keep], by_[keep]
CELL = .012; gk = np.floor(bx_ / CELL).astype(int) * 100000 + np.floor(by_ / CELL).astype(int)
rm = np.array([m(r['g']) for r in seg if r['class'] in CAR + ('service',) and r['subclass'] not in ('driveway', 'parking_aisle', 'alley')], dtype=object); rtree = STRtree(rm)
def yard(k):
    ids = small[gk == k]
    if len(ids) < 15: return []
    g = shapely.union_all(shapely.buffer(shapely.make_valid(bm[ids]), 11, quad_segs=1, join_style='mitre'), grid_size=.05).buffer(-3.5, join_style='mitre')
    q = rtree.query(g); 
    if len(q): g = shapely.difference(shapely.make_valid(g), shapely.union_all(shapely.buffer(rm[q], 8.2, quad_segs=1), grid_size=.05), grid_size=.05)
    return [p for p in shapely.get_parts(g.simplify(.8)) if p.geom_type == 'Polygon' and p.area > 90]
with Pool(4) as pool: ys = [p for L in pool.imap_unordered(yard, np.unique(gk), chunksize=8) for p in L]
deg = lambda g: shapely.transform(g, lambda q: np.column_stack([q[:, 0] / KX - 73.98, q[:, 1] / KY + 40.74]))
for g in ys: emit('land', deg(g), {'k': 'yard', 'o': 0}, 14)
pickle.dump([shapely.to_wkb(deg(g)) for g in ys], open(TMP + 'yards.pkl', 'wb')); print(len(ys), flush=True)
H = bt['height'].to_pylist(); N = bt['names'].to_pylist(); C = bt['class'].to_pylist()
for i, n in enumerate(N):
    if not n or not n['primary'] or C[i] in ('house', 'detached', 'garage', 'shed'): continue
    v = area[i] * (H[i] or 6); h = H[i] or 6
    if v < 25000 or len(n['primary']) > 42 or n['primary'][:2].isdigit() and v < 60000: continue
    p = bg[i].representative_point()
    z = 14 if v > 9e5 or h > 230 else 15 if v > 2.5e5 else 16
    labels.append((p, {'k': 'poi', 'name': n['primary'], 'r': int(100 - 7 * math.log10(v) - h / 12)}, z))

# ---------------------------------------------------------------- places
for r in rows('division'):
    g = shapely.from_wkb(r['geometry']); n = name(r)
    if not n or 'Community Board' in n: continue
    if r['subtype'] == 'locality' and not nyc.contains(g):
        labels.append((g, {'k': 'town', 'name': n, 'r': 3 if (r['population'] or 0) > 60000 else 6}, 9 if (r['population'] or 0) > 60000 else 11))
    elif r['subtype'] in ('neighborhood', 'macrohood') and n not in ('The Bronx', 'Manhattan', 'Staten Island', 'Brooklyn', 'Queens'):
        labels.append((g, {'k': 'hood', 'name': n, 'r': 5 if nyc.contains(g) else 8}, 12 if nyc.contains(g) else 13))
    elif r['subtype'] == 'microhood': labels.append((g, {'k': 'hood', 'name': n, 'r': 9}, 14))
for n, x, y in (('Manhattan', -73.9712, 40.7831), ('Brooklyn', -73.9496, 40.6501), ('Queens', -73.8203, 40.7135), ('The Bronx', -73.8660, 40.8500), ('Staten Island', -74.1496, 40.5834)):
    labels.append((shapely.Point(x, y), {'k': 'boro', 'name': n, 'r': 0}, 8))
for n, x, y in (('Hudson River', -74.0170, 40.7600), ('East River', -73.9680, 40.7400), ('Upper New York Bay', -74.0450, 40.6650), ('Lower New York Bay', -74.0500, 40.5400), ('Atlantic Ocean', -73.85, 40.52)):
    labels = [l for l in labels if l[1]['name'] != n]; labels.append((shapely.Point(x, y), {'k': 'water', 'name': n, 'r': 1}, 9))
seen = set()
for g, p, z in labels:
    key = (p['name'], p['k'], round(g.x, 2), round(g.y, 2))
    if key in seen or not clip.contains(g): continue
    seen.add(key); emit('label', g, p, z)
out.close(); print(count, flush=True)

# ---------------------------------------------------------------- coarse land / sea around the bbox (seen from far away)
far = (-76.2, 39.3, -71.4, 42.2)
json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {}, 'geometry': shapely.geometry.mapping(shapely.set_precision(g, .0005))} for g in far_water(far)]} if os.path.exists(IN + 'water_far.parquet') else {'type': 'FeatureCollection', 'features': []}, open(OUT + 'far.json', 'w'), separators=(',', ':'))
ATTR = '<a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a>, <a href="https://overturemaps.org" target="_blank">Overture Maps Foundation</a>'   # same string as in style.js
subprocess.check_call(['tippecanoe', '-o', OUT + 'basemap.pmtiles', '--force', '-n', 'NYC basemap', '-A', ATTR, '-Z8', '-z15', '-P', '-r1',
    '--clip-bounding-box=%f,%f,%f,%f' % BBOX, '--buffer=8', '--simplification=4', '--no-tiny-polygon-reduction-at-maximum-zoom', '--coalesce-densest-as-needed', '--maximum-tile-bytes=600000',
    '--simplify-only-low-zooms', '--no-simplification-of-shared-nodes', '-q', TMP + 'basemap.geojsonl'])
print('basemap.pmtiles', os.path.getsize(OUT + 'basemap.pmtiles') / 1e6, 'MB')
