#!/usr/bin/env python3
"""Writes public/data/stations.json: where every street entrance is, and what the platform walls look like.
Entrances: "MTA Subway Entrances and Exits", data.ny.gov/d/i9wp-a4ja. Street directions: Overture Maps (.cache/overture).
Wall colours of the IND stations: the published list "IND Station Tile Colors" (nycsubway.org, W. Whitehorne and B. Sklar), colour names turned into hex by eye.
IRT and BMT mosaics differ at every station and no list of them exists: those get the right style with a palette picked by station id ('guess')."""
import gzip, json, math, os, re, sys, urllib.request, collections
import shapely
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..')
O, R = (-73.98, 40.74), 40075016.68557849; K = 1 / (R * math.cos(math.radians(O[1])))
mx = lambda v: (180 + v) / 360; my = lambda v: (180 - (180 / math.pi) * math.log(math.tan(math.pi / 4 + v * math.pi / 360))) / 360
loc = lambda a, b: ((mx(a) - mx(O[0])) / K, -(my(b) - my(O[1])) / K)
C = dict(zip('''Aquamarine Blue|Black|Black Grape|Blue Violet|Blueberry|Bottle Green|Brown|Burgundy|Campus Green|Carmine Red|Cerulean Blue|Chrome Green|Claret Red|Cloud Blue|Cobalt Blue|Concord Grape|Corn Yellow|Cornflower Blue|Crimson|Dark Brown|Deep Yellow|Delft Blue|Grape|Grass Green|Hunter Green|Ice Green|Jasmine|Lavender Blue|Lawn Green|Light Green|Lilac|Maize|Marine Green|Maroon|Mauve|Medium Light Green|Medium Violet|Midnight Blue|Mustard Yellow|Nile Green|Orange Yellow|Orchid|Pearl Grey|Periwinkle Blue|Plum|Royal Blue|Royal Purple|Saddle Brown|Scarlet Lake|Scarlet Red|Sky Blue|Spanish Orange|Sunshine Yellow|Terra Cotta Brown|True Blue|True Green|Tuscan Red|Ultramarine Blue|Violet|Violet Blue|Yellow Ochre'''.split('|'),
 '''4a9fb8 16171a 4a3048 5a4a8c 3c4a7a 1f4a3a 5e3a24 6e1f2e 2f6b3f b3202c 2f7fb0 2f5d3a 8a2a34 a9c4d6 24479b 3f2c4c e6c04c 6f93cf a01c30 3d2a22 e8ae1f 2c3f68 5a3a5e 4f8f3f 1f4f38 c4dccb e9c862 9690c2 5f9e49 8fbf82 b59cc4 e8bf58 2f7a6a 5c1f26 9a7088 86bd84 7f5290 22305a d1a02c 8fc4a0 efa824 b06fa6 c9ccca 8890c0 5f2f4c 2a48a0 5b3a86 7a4a2a c0243a c52a2e 7fb4d8 f0a03a f4cd2e a4573a 2f6db5 3f8f55 7c3038 2b3f9c 6a4590 4f55a6 c08a30'''.split()))
IND = '''F02 Carmine Red|Black|2;F03 Scarlet Red|Black|3;F09 Scarlet Lake|Dark Brown|2;F12 Carmine Red|Crimson|2;D15 Scarlet Red|Dark Brown|3;D16 Scarlet Red|Dark Brown|3;A28 Burgundy|Black|2;A09 Burgundy|Black|2;A02 Claret Red|Pearl Grey|2;D07 Claret Red|Black|3;D06 Claret Red|Black|2;A48 Tuscan Red|Maroon|3;A49 Tuscan Red|Maroon|2;A50 Tuscan Red|Maroon|2;F27 Burgundy|Maroon|2;M22 Tuscan Red|Maroon|2;F04 Sunshine Yellow|Black|2;F05 Corn Yellow|Black|2;F06 Jasmine|Black|3;A31 Mustard Yellow|Terra Cotta Brown|2;A12 Deep Yellow|Black|2;D13 Deep Yellow|Black|2;D17 Deep Yellow|Yellow Ochre|3;D12 Deep Yellow|Black|2;D11 Mustard Yellow|Black|2;D10 Spanish Orange|Black|2;D09 Spanish Orange|Black|2;D08 Deep Yellow|Black|2;F24 Orange Yellow|Brown|3;F25 Orange Yellow|Brown|3;F26 Orange Yellow|Brown|2;A46 Maize|Saddle Brown|3;A47 Maize|Saddle Brown|2;M23 Deep Yellow|Saddle Brown|3;F07 Light Green|Black|2;G08 Nile Green|Black|3;D18 Medium Light Green|True Green|2;D19 Medium Light Green|True Green|2;A32 Grass Green|Chrome Green|2;D20 Grass Green|Chrome Green|2;A15 Marine Green|Black|2;D03 Grass Green|Chrome Green|3;D01 Medium Light Green|Campus Green|2;G22 Hunter Green|Black|2;G24 Hunter Green|Black|2;G26 Hunter Green|Black|2;G28 Hunter Green|Black|2;G29 Nile Green|Black|2;G30 Nile Green|Black|2;G31 Light Green|True Green|2;G32 Light Green|True Green|2;G33 Light Green|True Green|2;G34 Light Green|True Green|2;G35 Light Green|True Green|2;G36 Light Green|True Green|2;A42 Light Green|True Green|2;A43 Light Green|True Green|2;A44 Light Green|True Green|2;A45 Light Green|True Green|2;A57 Bottle Green|Ice Green|2;F20 Bottle Green|Light Green|2;F21 Lawn Green|Hunter Green|2;G09 Sky Blue|Black|2;G10 Sky Blue|Black|2;G11 Cerulean Blue|Black|2;G12 True Blue|Black|2;G13 True Blue|Black|2;G14 Violet Blue|Black|2;A24 Ultramarine Blue|Black|2;A21 Midnight Blue|Black|1;D04 Ultramarine Blue|Cobalt Blue|3;A33 Ultramarine Blue|Cobalt Blue|2;A34 Royal Blue|Black|3;A41 Ultramarine Blue|Cobalt Blue|2;D21 Royal Blue|Black|3;F18 Cloud Blue|Periwinkle Blue|1;A51 Blueberry|Delft Blue|3;A52 Cornflower Blue|Ultramarine Blue|2;A53 Cornflower Blue|Ultramarine Blue|2;A54 Cornflower Blue|Ultramarine Blue|2;L01 Ultramarine Blue|Cobalt Blue|2;F01 Violet|Black|2;G15 Mauve|Black|2;G16 Mauve|Black|2;G18 Grape|Black|2;G19 Grape|Black|2;G20 Grape|Black|2;G21 Black Grape|Black|3;D14 Royal Purple|Black|2;A27 Orchid|Black|2;A36 Blue Violet|Black|2;E01 Concord Grape|Black|3;A38 Violet|Grape|2;A40 Violet|Grape|2;A55 Lilac|Medium Violet|3;F14 Medium Violet|Violet|3;F15 Lavender Blue|Grape|2;F16 Lavender Blue|Black|3;D05 Grape|Plum|3'''
PLAIN = '''A03 Burgundy;A05 Burgundy;A06 Burgundy;A10 Orange Yellow;A11 Orange Yellow;A14 Marine Green;A16 Midnight Blue;A17 Midnight Blue;A19 Midnight Blue;A20 Midnight Blue;A22 Midnight Blue;A25 Orchid;A30 Deep Yellow;A07 Black;F11 Black;A18 Midnight Blue'''
look = {}
for q in IND.split(';'):
    i, r = q.strip().split(' ', 1); b, e, n = r.split('|'); look[i] = {'k': 'ind', 'b': '#' + C[b], 'e': '#' + C[e], 'h': int(n)}
for q in PLAIN.split(';'):
    i, r = q.strip().split(' ', 1); look[i] = {'k': 'ind', 'b': '#' + C[r], 'e': '#' + C[r], 'h': 0}
for i in 'Q03 Q04 Q05 726 138 142 B08'.split(): look[i] = {'k': 'new'}
for i, c in {'B04': '#d9d2c0', 'B06': '#c9643a', 'G05': '#8a5a44', 'G06': '#8a5a44', 'G07': '#b9583a', 'R15': '#d5512b', 'D22': '#e9e8e4', 'B10': '#e9e8e4', '301': '#b0563a'}.items(): look[i] = {'k': 'late', 'b': c}
PAL = [('#23407a', '#c98f3a', '#e9e2cc'), ('#2f5f45', '#b8792f', '#ece4cf'), ('#7a2f2c', '#c9a14a', '#efe6d0'), ('#4a3a66', '#b99a55', '#ebe3d0'), ('#285f6e', '#c77a3a', '#eee6d2'), ('#6a4a2a', '#3f6a8a', '#efe5cc')]
KNOWN = {'636': ('#2c6b41', '#c8702e', '#f0e8d2'), 'R23': ('#cfae3e', '#7d4a34', '#27476e'), 'Q01': ('#cfae3e', '#7d4a34', '#27476e'), 'R31': ('#2a4a6e', '#c98a3a', '#e6d6b0'), '235': ('#2a4a6e', '#c98a3a', '#e6d6b0'), 'D24': ('#2a4a6e', '#c98a3a', '#e6d6b0')}
st = json.load(urllib.request.urlopen('https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000', timeout=60))
for s in st:
    i = s['gtfs_stop_id']
    if s['structure'] != 'Subway' or i in look: continue
    p = KNOWN.get(i) or PAL[sum(ord(c) * (k * 7 + 3) for k, c in enumerate(i)) % len(PAL)]
    look[i] = {'k': 'irt' if s['division'] == 'IRT' else 'bmt', 'b': p[0], 'e': p[1], 'l': p[2], **({} if i in KNOWN else {'guess': 1})}
sub = json.load(open(os.path.join(ROOT, 'public/data/subway.json'))); stops = sub['stops']
look = {k: v for k, v in look.items() if k in stops}

# ---- entrances
rows = json.load(urllib.request.urlopen('https://data.ny.gov/resource/i9wp-a4ja.json?$limit=5000', timeout=60))
if os.path.exists(f'{ROOT}/.cache/overture/segment.parquet'):
    import pyarrow.parquet as pq, pyarrow.compute as pc
    T = pq.read_table(f'{ROOT}/.cache/overture/segment.parquet', columns=['subtype', 'class', 'geometry'])
    T = T.filter(pc.and_(pc.equal(T['subtype'], 'road'), pc.is_in(T['class'], value_set=__import__('pyarrow').array('motorway trunk primary secondary tertiary residential unclassified living_street pedestrian'.split()))))
    q = [[p for p in shapely.from_wkb(g).coords] for g in T['geometry'].to_pylist()]
else: # the city's own centre lines do as well (6_city_data.py centerline)
    q = [l for r in map(json.loads, gzip.open(os.environ.get('NYC', f'{ROOT}/.cache/nyc') + '/centerline.jsonl.gz', 'rt')) if r.get('the_geom') and r.get('rw_type') in ('1', '3', '13') for l in r['the_geom']['coordinates']]
G = collections.defaultdict(list); S = 60
for g in q:
    c = [loc(*p[:2]) for p in g]
    for a, b in zip(c, c[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 0.5: continue
        seg = (*a, *b); n = int(L / 30) + 1
        for cell in {(int((a[0] + (b[0] - a[0]) * t / n) // S), int((a[1] + (b[1] - a[1]) * t / n) // S)) for t in range(n + 1)}: G[cell].append(seg)
def near(x, y):
    cx, cy = int(x // S), int(y // S); r = set(v for i in (-1, 0, 1) for j in (-1, 0, 1) for v in G[(cx + i, cy + j)]); out = []
    for a, b, c, d in r:
        L2 = (c - a) ** 2 + (d - b) ** 2; t = max(0, min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L2)); p = (a + (c - a) * t, b + (d - b) * t)
        out.append((math.hypot(x - p[0], y - p[1]), p, math.atan2(d - b, c - a)))
    return sorted(out)
def stop_ids(r): return [i for i in re.split(r'[;,\s]+', r.get('gtfs_stop_id', '')) if i]   # one door can lead to two stations of a complex: "A32; D20"
ids, E, far = [], [], 0; OUT = os.path.join(ROOT, 'public/data/stations.json')
ADD = json.load(open(OUT)) if '--add' in sys.argv else None   # --add: the entrances that are there stay as they are (13 and 14 have put them in place), only stations without any get theirs
if ADD: ids, E = ADD['ids'], ADD['entrances']; has = {stops[ids[e[4]]]['c'] for e in E}
for r in rows:
    i = next((i for i in stop_ids(r) if i in stops), '')
    if i not in stops or 'entrance_latitude' not in r or (ADD and stops[i]['c'] in has): continue
    x, y = loc(float(r['entrance_longitude']), float(r['entrance_latitude'])); s = stops[i]; t = r['entrance_type']; N = near(x, y); h = 0
    if N and N[0][0] < 45:
        h = N[0][2]; cross = [n for n in N if abs(math.sin(n[2] - h)) > 0.6][:1]
        # the way in faces the nearest corner (an assumption: the data does not say); h points down (or up) the stairs
        if cross and (cross[0][1][0] - x) * math.cos(h) + (cross[0][1][1] - y) * math.sin(h) > 0: h += math.pi
    else: far += 1
    if s.get('st') == 'e' and (s['x'] - x) * math.cos(h) + (s['y'] - y) * math.sin(h) < 0: h += math.pi  # stairs to an elevated station climb towards it
    if i not in ids: ids.append(i)
    kind = 1 if t == 'Elevator' else 2 if t in ('Station House', 'Overpass', 'Walkway', 'Ramp', 'Underpass') or t.startswith('Easement') else (3 if s.get('st') == 'e' else 0) if s.get('st') != 'o' else 2
    E.append([round(x, 1), round(y, 1), round(h % (2 * math.pi), 2), kind + (10 if r.get('entry_allowed') != 'YES' else 0), ids.index(i)])
own = {s['gtfs_stop_id']: s['daytime_routes'].split() for s in st}; comp = {}
for r in rows:
    for i in stop_ids(r): comp.setdefault(i, r.get('daytime_routes', '').split())
def fix(l, i): return ['SI' if r == 'SIR' else next((q for q in stops[i]['r'] if q in ('GS', 'FS', 'H')), 'GS') if r == 'S' else r for r in l]
routes = {i: [fix(own[i], i), fix(comp.get(i, own[i]), i)] for i in stops if i in own}  # shown on the platform, shown at the street
if ADD: routes, look = {**ADD['routes'], **{i: v for i, v in routes.items() if len(v[1]) > len(ADD['routes'].get(i, v)[1])}}, ADD['look']
json.dump({'ids': ids, 'routes': routes, 'entrances': E, 'look': look}, open(OUT, 'w'), separators=(',', ':'))
print(len(rows), 'rows', len(E), 'entrances', far, 'without a street', collections.Counter(e[3] for e in E), collections.Counter(v['k'] for v in look.values()), sum('guess' in v for v in look.values()), 'guessed')
