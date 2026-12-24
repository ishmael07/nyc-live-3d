#!/usr/bin/env python3
"""Where the bike share stations stand: public/data/walk/docks.json.

NYC DOT's list of bike share inspections (NYC Open Data 5uei-swth, up to March 2020) names every station by its two streets. Their crossing comes from the city's street centerlines (inkn-q76z). The walk mode puts the
docks at the kerb of the first street, close to the crossing; with the operator's live feed (when a browser can reach it) come today's stations and their number of bikes.
Input: <cache>/centerline.jsonl.gz as fetched for 7_streets.py. Usage: python3 scripts/10_docks.py [cache folder]"""
import collections, gzip, json, math, re, sys, urllib.request
IN = (sys.argv[1] if len(sys.argv) > 1 else '.cache/nyc').rstrip('/') + '/'; LNG0, LAT0 = -73.98, 40.74
URL = 'https://data.cityofnewyork.us/resource/5uei-swth.json?$select=siteid,location,count(*)%20as%20n,max(inpectiondate)%20as%20d&$group=siteid,location&$limit=5000'
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111132.9
NUM = dict(first=1, second=2, third=3, fourth=4, fifth=5, sixth=6, seventh=7, eighth=8, ninth=9, tenth=10, eleventh=11, twelfth=12)
WORD = [('street', 'ST'), ('avenue', 'AVE'), ('ave', 'AVE'), ('place', 'PL'), ('boulevard', 'BLVD'), ('blvd', 'BLVD'), ('road', 'RD'), ('square', 'SQ'), ('drive', 'DR'), ('parkway', 'PKWY'), ('terrace', 'TER'), ('lane', 'LN'), ('plaza', 'PLZ'), ('slip', 'SLIP'), ('saint', 'ST'), ('west', 'W'), ('east', 'E'), ('north', 'N'), ('south', 'S'), ('fort', 'FT')]
ALIAS = {'6 AVE': 'AVE OF THE AMERICAS', 'ADAM CLAYTON POWELL BLVD': 'ADAM CLAYTON POWELL JR BLVD', 'MALCOLM X BLVD': 'LENOX AVE', 'FT GREENE PL': 'FORT GREENE PLACE', 'MT MORRIS PARK W': 'MOUNT MORRIS PARK W', 'VESEY PL': 'VESEY ST', 'THELONIOUS MONK CIRCLE': 'WEST END AVE'} # second names, tried when the first does not cross
def norm(s):
    s = re.sub(r'\(.*?\)', '', s).replace('.', '').strip().lower(); out = []
    for w in s.split():
        w = str(NUM.get(w, w)); w = re.sub(r'^(\d+)(st|nd|rd|th)$', r'\1', w); out.append(dict(WORD).get(w, w.upper()))
    return ' '.join(out).replace(' SERVICE RD', '')
def names(s): n = norm(s); return [n] + ([ALIAS[n]] if n in ALIAS else [])
def key(s): return re.sub(r'[^A-Z0-9]', '', s.upper())
ways = collections.defaultdict(list)
for l in gzip.open(IN + 'centerline.jsonl.gz', 'rt'):
    r = json.loads(l); g = r.get('the_geom'); n = r.get('stname_label') or r.get('full_street_name')
    if not g or not n: continue
    for part in g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]: ways[key(n)].append(([((x - LNG0) * KX, (y - LAT0) * KY) for x, y, *_ in part], float(re.sub(r'[^0-9.]', '', str(r.get('streetwidth') or '')) or 30) * .3048, int(r.get('boroughcode') or 0)))
def ends(w): return {(round(p[0]), round(p[1])) for p in (w[0][0], w[0][-1])}
def cross(a, b):
    A, B = ways.get(key(a)), ways.get(key(b)); out = []
    if not A or not B: return out
    eb = collections.defaultdict(list)
    for w in B:
        for p in (w[0][0], w[0][-1]): eb[(round(p[0] / 4), round(p[1] / 4))].append(p)
    for w in A:
        for e in (0, -1):
            p = w[0][e]; i, j = round(p[0] / 4), round(p[1] / 4); q = [t for u in (-1, 0, 1) for v in (-1, 0, 1) for t in eb.get((i + u, j + v), ()) if math.dist(t, p) < 5]
            if q: r = w[0][1 if e == 0 else -2]; L = math.dist(*[w[0][0], w[0][-1]]); out.append((p[0], p[1], math.atan2(r[1] - p[1], r[0] - p[0]), w[1], w[2], L))
    return out
rows = json.load(urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'map-build'}), timeout=60)); by = {}
for r in rows:
    if r.get('siteid') and r.get('location') and (r['siteid'] not in by or r['d'] > by[r['siteid']]['d']): by[r['siteid']] = r
last = max(r['d'] for r in rows); found, open_ = {}, []
for k, r in by.items():
    s = re.split(r'\s+(?:and|&|/|at)\s+', re.sub(r'\s+', ' ', r['location'].strip())); c = next((c for a in names(s[0]) for b in names(s[1]) if (c := cross(a, b))), []) if len(s) >= 2 else []
    spots = {}
    for q in c: spots.setdefault((round(q[0] / 60), round(q[1] / 60)), []).append(q)
    if c: found[k] = (r, list(spots.values()))
    else: open_.append((k, r['location'], r['d'][:10]))
one = [(float(k), v[1][0][0][0], v[1][0][0][1]) for k, v in found.items() if len(v[1]) == 1 and re.fullmatch(r'\d{4}\.\d+', k)]
# the number of a station grows from south to north: that settles which "9th Street" is meant
def guess(n):
    q = sorted(one, key=lambda t: abs(t[0] - n))[:13]; ys = sorted(t[2] for t in q); return ys[len(ys) // 2]
out, far = [], 0
for k, (r, S) in found.items():
    n = float(k) if re.fullmatch(r'\d{4}\.\d+', k) else None; g = guess(n) if n else None
    S.sort(key=lambda s: abs(s[0][1] - g) if g is not None else 0); s = S[0]
    if g is not None and abs(s[0][1] - g) > 1100: far += 1; continue
    s.sort(key=lambda q: -q[5]); q = s[0]; name = re.split(r'\s+(?:and|&|/|at)\s+', re.sub(r'\s+', ' ', r['location'].strip()))
    out.append([f'{name[0]} & {name[1]}', round(LNG0 + q[0] / KX, 6), round(LAT0 + q[1] / KY, 6), round(math.degrees(q[2])), round(q[3], 1), *([round(math.degrees(s[1][2]))] if len(s) > 1 else [])])
out.sort(key=lambda q: (q[1], q[2])); keep = []
for q in out: # two entries for the same crossing are one station that moved
    if not any(math.dist((q[1] * KX, q[2] * KY), (o[1] * KX, o[2] * KY)) < 40 for o in keep[-40:]): keep.append(q)
json.dump(dict(note='name, lng, lat of the crossing; the way along the street in degrees; its width; the other way', till=last[:10], stations=keep), open('public/data/walk/docks.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(by), 'named,', len(found), 'crossings found,', far, 'too far off,', len(keep), 'kept;', 'not found:', open_[:40])
