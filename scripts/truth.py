#!/usr/bin/env python3
"""How true is the city? Compares what the walk builds with the records of the city in twelve boxes of 300 m (scripts/facts/areas.json) and, for a few things, in the whole city, and prints one table.
Usage: python3 scripts/truth.py [--fresh] [--city] [--keep]      AREAS=file.json: other places, {name: [lng, lat]}, to see whether the twelve are only better because they were looked at
  --fresh  asks for every list again (else a list is used again for 30 days)     --city  also the rows about all houses (about two minutes more)     --keep  writes the numbers of today to scripts/facts/truth.json
Ends with code 1 when a share is more than two points lower than in scripts/facts/truth.json: something got lost. Lists: NYC Open Data and data.ny.gov, neutral name, no key. Our side is read by scripts/facts/ours.mjs through the app's own code. Needs numpy, scipy, shapely, node."""
import collections, csv, gzip, json, math, os, re, subprocess, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'solids'))
from common import *
from newer import biggest
from scipy.spatial import cKDTree
from shapely.geometry import shape
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{ROOT}/.cache/truth/'; AREAS = json.load(open(os.environ.get('AREAS') or f'{HERE}/facts/areas.json')); AGE = 0 if '--fresh' in sys.argv else 30; BORO = {1: 'Manhattan', 2: 'Bronx', 3: 'Brooklyn', 4: 'Queens', 5: 'Staten Island'}
# what: (dataset, column with the place, columns, filter)
BOX = {
    'houses': ('5zhs-2jue', 'the_geom', 'the_geom,bin,height_roof,construction_year,feature_code', None), 'numbers': ('uf93-f8nk', 'the_geom', 'the_geom,bin,house_number', None), 'hydrants': ('5bgh-vtsn', 'the_geom', 'the_geom', None), 'meters': ('693u-uax6', 'location', 'location as the_geom,status', "status='Active'"),
    'racks': ('592z-n7dk', 'the_geom', 'the_geom', None), 'shelters': ('t4f2-8md7', 'location1', 'location1 as the_geom', None), 'kiosks': ('s4kf-3yrf', 'location', 'location as the_geom,link_installation_status', None), 'trees': ('hn5i-inap', 'location', 'location as the_geom,tpstructure', "tpstructure='Full'"),
    'food': ('43nn-pn8j', 'location', 'camis,dba,bin', "inspection_date>'1901-01-01'"),
}
def box(ll, r=165): dy, dx = r / 111132, r / (111320 * math.cos(math.radians(ll[1]))); return f'{ll[1] + dy},{ll[0] - dx},{ll[1] - dy},{ll[0] + dx}'
def ask(what, area):
    """the rows of a list in one box; None when the list does not answer"""
    ident, at, cols, where = BOX[what]; p = f'{OUT}{what}-{area}.json'
    if os.path.exists(p) and AGE and time.time() - os.path.getmtime(p) < AGE * 86400: return json.load(open(p))
    q = {'$select': cols, '$where': f'within_box({at},{box(AREAS[area])})' + (f' and {where}' if where else ''), '$limit': 20000}
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(f'https://data.cityofnewyork.us/resource/{ident}.json?{urllib.parse.urlencode(q)}', headers={'User-Agent': 'open-data-download/1'}), timeout=90) as f: L = json.load(f)
            json.dump(L, open(p, 'w')); return L
        except urllib.error.HTTPError as e:
            if e.code == 400: print('   ', what, 'does not answer:', e.read()[:160]); return None
            time.sleep(3 * 2 ** k)
        except Exception as e: time.sleep(3 * 2 ** k); err = e
    print('   ', what, area, 'gave up'); return None
def facts(name):
    subprocess.run([sys.executable, f'{HERE}/facts/fetch.py', name], check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'MAXAGE': str(AGE)}); return json.load(gzip.open(f'{ROOT}/.cache/facts/{name}.json.gz'))
number = lambda s: (lambda m: 0 if not m else 100000 + int(m[1]) * 100 + int(m[2]) if m[2] else int(m[1]))(re.match(r'\s*(\d+)(?:-(\d+))?', s or ''))
plain = lambda s: re.sub(r'[^A-Z0-9]', '', re.sub(r'\b(THE|INC|LLC|CORP|NYC|CAFE|RESTAURANT|BAR)\b', '', s.upper()))
pair = lambda P, Q, far: (lambda D: (lambda S: S)(match(D, far)))(np.hypot(*(np.asarray(P, float)[:, None] - np.asarray(Q, float)[None]).transpose(2, 0, 1))) if len(P) and len(Q) else []
def match(D, far):
    """one to one, the nearest first -> distances"""
    a, b, o = set(), set(), []
    for i, j in sorted(np.argwhere(D < far).tolist(), key=lambda t: D[t[0], t[1]]):
        if i not in a and j not in b: a.add(i); b.add(j); o.append(D[i, j])
    return o
T = collections.OrderedDict()              # row: {area: [right, of]}
def count(row, area, right, of): c = T.setdefault(row, {}).setdefault(area, [0, 0]); c[0] += right; c[1] += of
def points(L): return np.concatenate([loc(np.array([(lambda g: g['coordinates'][:2] if 'coordinates' in g else [g['longitude'], g['latitude']])(r['the_geom'])], float)) for r in L if r.get('the_geom')] or [np.zeros((0, 2))])
def area(n, o, city):
    x0, y0, x1, y1 = o['box']; inn = lambda x, y, m=4: x0 + m < x < x1 - m and y0 + m < y < y1 - m; by = collections.defaultdict(list); L = ask('houses', n) or []
    for b in o['b']: b['g'] = polygon([np.array(b['ring']).reshape(-1, 2)]).buffer(0); by[b['bin']].append(b)
    tree = shapely.STRtree([b['g'] for b in o['b']]); off = []; fresh = {int(r['bin']) for r in city['newer'] if r.get('bin', '').isdigit()}
    for r in L:
        g = biggest(shapely.transform(shapely.force_2d(shapely.make_valid(shape(r['the_geom']))), lambda c: loc(c) + DATUM)); h = float(r.get('height_roof') or 0) * .3048
        if g is None or not inn(g.centroid.x, g.centroid.y) or h < 3 or r['feature_code'] == '5110': continue
        i = tree.query(g); c = [(o['b'][k]['g'].intersection(g).area / g.area, k) for k in i]; c = max(c, default=(0, 0)); count('houses in their outline', n, c[0] > .9, 1)
        if c[0] < .5: continue
        b = o['b'][c[1]]
        if int(float(r['bin'])) in fresh: continue           # the outline list has their old height: see the row of the new houses
        count('height of a house, 1 m or 10 %', n, min(abs(b['top'] - h), abs(b['H'] - h)) <= max(1, .1 * h), 1); count('roof measured from the air', n, b['flags'] >> 11 & 1, 1)
        q = city['map'](b['g'], n)
        if q: count('same height in the map view, 1.5 m or 12 %', n, abs(q - max(b['top'], b['H'])) <= max(1.5, .12 * q) or abs(q - b['H']) <= max(1.5, .12 * q), 1)
    l = o['listed']; count('traffic light where a list has one', n, l['lit'], l['lit'] + l['dark']); count('stop sign where a list has one', n, l['stop'], l['stop'] + l['open'])
    for k, mine, far in (('hydrants', 'hydrants', 16), ('meters', 'meters', 16), ('racks', 'racks', 16), ('shelters', 'shelters', 16), ('kiosks', 'kiosks', 16)):
        q = ask(k, n)
        if q is None: continue
        if k == 'kiosks': q = [r for r in q if 'live' in (r.get('link_installation_status') or '').lower()]
        P = [p for p in points(q).tolist() if inn(*p)]; count(k, n, len(pair(P, o['props'].get(mine) or [], far)), len(P))
    q = ask('trees', n)
    if q is not None: P = [p for p in points(q).tolist() if inn(*p)]; count('street trees', n, len(pair(P, o['trees'], 6)), len(P))
    for k, mine, rows, far in (('speed humps', 'hump', city['humps'], 40), ('rain gardens', 'bed', city['gardens'], 25)): P = [p for p in rows if inn(*p, 12)]; count(k, n, len(pair(P, o['things'].get(mine) or [], far)), len(P))
    P = [p for p in city['entrances'] if inn(*p)]; count('subway entrances, 8 m', n, len(pair(P, o['ent'], 8)), len(P)); P = [p for p in city['docks'] if inn(*p)]
    W = [e for e in o['edges'] if e[1] and e[5] > 0]; count('street width, 1 m', n, sum(abs(e[0] - e[5]) <= 1 for e in W), len(W)); W = [e for e in o['edges'] if e[4] in (1, 2)]; count('one-way street, right way', n, sum(e[2] and (e[4] == 2) == bool(e[3]) for e in W), len(W)); W = [e for e in o['edges'] if e[6] > 0]; count('number of lanes', n, sum(abs(e[9] + (1 if e[8] else 0) - e[6]) <= (1 if e[8] else 0) for e in W), len(W))
    A = collections.defaultdict(set); pt = collections.defaultdict(list)
    for r in ask('numbers', n) or []:
        k = number(r.get('house_number')); p = loc(np.array([r['the_geom']['coordinates'][:2]], float))[0] + DATUM
        if k: A[int(float(r['bin']))].add(k); pt[k].append(p)
    H = [b for b in o['b'] if b['bin'] in A]; count('house number of the record', n, sum(b['num'] in A[b['bin']] for b in H), len(H)); D = [(number(d[2]), d[0], d[1]) for d in o['doors'] + o['shops'] if number(d[2])]; near = [(k, {q for q, L in pt.items() if any(math.hypot(p[0] - x, p[1] - y) < 6 for p in L)}) for k, x, y in D]; near = [v for v in near if v[1]]; count('number over a door at an official point', n, sum(k in N for k, N in near), len(near)); shown = {k for k, _, _ in D}; every = {k for b in H for k in A[b['bin']]}; count('official numbers that can be read', n, len(every & shown), len(every))
    food = {}
    for r in ask('food', n) or city['food'](o, by): food[r['camis']] = r
    for r in food.values():
        if not (r.get('bin') or '').isdigit() or int(r['bin']) not in by: continue
        k = plain(r['dba'])[:7]; N = [plain(t) for b in by[int(r['bin'])] for t in b['names']]; count('restaurants with their name', n, any(t[:7] == k or len(k) > 3 and k in t for t in N), 1)
    count('shop fronts with a real name', n, sum(s[4] for s in o['shops']), len(o['shops']))
def whole(city):
    """rows about every house of the city, from city.csv"""
    f = f'{OUT}city.csv'; os.path.exists(f) and os.path.getmtime(f) > max(os.path.getmtime(f'{MAP}{q}') for q in os.listdir(MAP) if q.startswith('solids')) or node('city'); R = [r for r in csv.reader(open(f'{OUT}city.csv'))]; V = np.array([[float(v) for v in r] for r in R]); bo = V[:, 0] // 1000000
    for k, name in BORO.items(): m = bo == k; count('roof measured from the air, all houses', name, int(V[m, 7].sum()), int(m.sum()))
    t = cKDTree(V[:, 1:3]); bins = collections.defaultdict(list)
    for k, b in enumerate(V[:, 0].astype(int).tolist()): bins[b].append(k)
    J = [r for r in city['newer'] if r['job_type'] == 'New Building' and (r.get('compltyear') or '') >= '2017' and r.get('the_geom')]; P = points(J) + DATUM
    for r, p in zip(J, P):
        fl = float(r.get('floorsprop') or 0)
        if fl < 1: continue
        near = t.query_ball_point(p, 30 if fl >= 7 else 12) + bins.get(int(r['bin']) if r.get('bin', '').isdigit() else -1, []); ok = any(max(V[k, 3], V[k, 4]) >= 2.3 * fl for k in near)
        count('new since 2017, 7 and more floors, tall enough', BORO.get(int(float(r['boro'])), '?'), ok, 1) if fl >= 7 else count('new since 2017, up to 6 floors, tall enough', BORO.get(int(float(r['boro'])), '?'), ok, 1)
def node(what): subprocess.run(['node', '--max-old-space-size=1400', f'{HERE}/facts/ours.mjs', OUT, what], check=True, stdout=subprocess.DEVNULL)
def map_view():
    """height of the highest piece the map view (buildings-low, buildings-tall) has over most of an outline"""
    import importlib.util; sp = importlib.util.spec_from_file_location('s8', f'{HERE}/8_solids.py'); s8 = importlib.util.module_from_spec(sp); sp.loader.exec_module(s8); had = {}
    def at(g, n):
        k = tuple(int(v[0]) for v in tile_of([g.centroid.x], [g.centroid.y]))
        if k not in had: O = s8.old_near(*k, 60); G = [shapely.make_valid(shapely.transform(polygon(o[1]), lambda c: c + DATUM)) for o in O]; had[k] = (O, G, shapely.STRtree(G))
        O, G, t = had[k]; hi = [float(O[i][3]) for i in t.query(g) if G[i].intersection(g).area > .3 * g.area or G[i].area and G[i].intersection(g).area > .7 * G[i].area and G[i].area > .1 * g.area]; return max(hi, default=0)
    return at
def main():
    os.makedirs(OUT, exist_ok=True); node('areas'); ours = json.load(open(f'{OUT}ours.json'))
    city = dict(newer=facts('newer'), map=map_view(), entrances=points([dict(the_geom=dict(coordinates=[float(r['entrance_longitude']), float(r['entrance_latitude'])])) for r in facts('entrances')]).tolist(), docks=[], food=lambda o, by: [r for r in rows('food') if (r.get('bin') or '').isdigit() and int(r['bin']) in by] if os.path.exists(f'{ROOT}/.cache/nyc/food.jsonl.gz') else [])
    city['humps'] = [p for r in facts('humps') if r.get('the_geom') for p in humps_of(r)]; city['gardens'] = points([r for r in facts('gardens') if r['the_geom']['type'] == 'Point']).tolist()
    for n, o in ours.items(): area(n, o, city)
    if '--city' in sys.argv: whole(city)
    f = f'{HERE}/facts/truth.json'; before = json.load(open(f)) if os.path.exists(f) else {}; now, worse = {}, []; N = list(AREAS); print(f'{"":46}{"right":>12} {"share":>6} {"before":>6}   ' + ' '.join(f'{n[:7]:>7}' for n in N)); g = lambda c: f'{100 * c[0] / c[1]:.0f}' if c[1] else '-'
    for row, c in T.items():
        a, z = sum(v[0] for v in c.values()), sum(v[1] for v in c.values()); s = now[row] = round(100 * a / z, 1) if z else None; b = before.get(row); print(f'{row:46}{a:>6}/{z:<6}{"" if s is None else s:>6} {"" if b is None else b:>6}   ' + (' '.join(f'{g(c.get(n, [0, 0])):>7}' for n in N) if set(c) <= set(N) else ', '.join(f'{k} {g(v)}' for k, v in c.items())))
        if s is not None and b is not None and s < b - 2 and z > 30: worse.append(f'{row}: {b} -> {s}')
    if '--keep' in sys.argv: json.dump({**before, **now}, open(f, 'w'), indent=1)
    if worse: print('Lost since the last time:\n  ' + '\n  '.join(worse)); sys.exit(1)
def humps_of(r):
    """the list has one line per street piece and how many humps are on it: evenly along the line"""
    g = shapely.transform(shapely.force_2d(shape(r['the_geom'])), loc); g = shapely.line_merge(g) if g.geom_type == 'MultiLineString' else g; g = max(shapely.get_parts(g), key=lambda q: q.length); n = max(1, int(float(r.get('humps') or 1))); return [list(g.interpolate((k + .5) / n, normalized=True).coords[0]) for k in range(n)] if g.length else []
main()
