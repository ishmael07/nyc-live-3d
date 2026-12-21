#!/usr/bin/env python3
"""NYC map pipeline, step 3: 3D buildings and trees in a compact binary tile format inside PMTiles. See 1_download.py.

Every building is in exactly one level (levels add up, they do not replace each other):
  L0  z12 tiles  height >= 55 m  (skyline, visible from far)      -> buildings-tall.pmtiles
  L1  z13 tiles  20..55 m                                          -> buildings-tall.pmtiles
  L2  z15 tiles  the rest, plus trees                              -> buildings-low.pmtiles
Tile payload (gzip): a list of blocks, each  varint byteLength + bytes ; see ORDER below and src/city/buildings.worker.js.
Coordinates: tile-local, x east / y north from the south-west corner, in units of tileSize / EXTENT[level].
"""
import os, sys, math, pickle, gzip, re, time, warnings, collections
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); IN = f'{HERE}/../.cache/overture/'; TMP = f'{HERE}/../.cache/tmp/'; OUT = f'{HERE}/../public/data/map/'
rng = np.random.default_rng(1898)
t0 = time.time()
def log(*a): print(f'[{time.time()-t0:5.0f}s]', *a, flush=True)

# ------------------------------------------------------------------ frame: identical to src/geo.js
LNG0, LAT0 = -73.98, 40.74; R = 40075016.68557849
MPM = 1 / (R * math.cos(math.radians(LAT0)))
mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))) / 360
OX, OY = mx(LNG0), float(my(LAT0))
def loc(g): return shapely.transform(g, lambda c: np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM]))
def pt(lng, lat): return ((mx(lng) - OX) / MPM, -(float(my(lat)) - OY) / MPM)

LEVELS = {0: (12, 40000), 1: (13, 32768), 2: (15, 16384)}
BOROS = {'New York County': 1, 'Kings County': 2, 'Queens County': 3, 'Bronx County': 4, 'Richmond County': 5}

# ------------------------------------------------------------------ load
def table(t, cols): return pq.read_table(f'{IN}{t}.parquet', columns=cols)
def geoms(t): return loc(shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False)))
B = table('building', ['id', 'names', 'height', 'min_height', 'num_floors', 'is_underground', 'subtype', 'class', 'facade_color', 'facade_material', 'roof_color', 'roof_material', 'roof_shape', 'roof_height', 'roof_direction', 'has_parts', 'geometry'])
Pt = table('building_part', ['building_id', 'names', 'height', 'min_height', 'num_floors', 'is_underground', 'facade_color', 'facade_material', 'roof_color', 'roof_material', 'roof_shape', 'roof_height', 'roof_direction', 'geometry'])
Bg, Pg = geoms(B), geoms(Pt)
bid = {k: i for i, k in enumerate(B['id'].to_pylist())}
b = {c: B[c].to_pylist() for c in B.column_names if c not in ('geometry', 'id')}
p = {c: Pt[c].to_pylist() for c in Pt.column_names if c != 'geometry'}
log('loaded', len(Bg), len(Pg))

def parent_name(i): n = b['names'][i]; return (n or {}).get('primary') or ''
parts = collections.defaultdict(list)
for j, q in enumerate(p['building_id']):
    if q in bid and not p['is_underground'][j]: parts[bid[q]].append(j)
drop = np.zeros(len(Bg), bool); drop |= np.array([bool(x) or c in ('bridge_structure',) or (m or {}).get('primary') in ('Vessel', 'Statue of Liberty', 'Unisphere', 'Parachute Jump') for x, c, m in zip(b['is_underground'], b['class'], b['names'])])   # the named ones are modelled by hand in src/city/landmarks.js
for i, js in parts.items():
    u = shapely.union_all(shapely.make_valid(Pg[js]))
    if shapely.area(shapely.intersection(u, shapely.make_valid(Bg[i]))) > .6 * shapely.area(Bg[i]): drop[i] = True

FT = 3.4
CAP = {'2 World Trade Center': 22}   # planned height in the data, only the podium stands
CLSH = {'garage': 3, 'garages': 3, 'shed': 2.6, 'house': 7.5, 'detached': 7.5, 'semidetached_house': 7.5, 'terrace': 9, 'apartments': 14, 'retail': 6, 'industrial': 8, 'warehouse': 9, 'school': 12, 'church': 13, 'roof': 5, 'static_caravan': 3.2, 'storage_tank': 11}
area_b = shapely.area(Bg)
rec = []   # (geom, base, top, parent index, part index or -1)
G, base, top, par, prt = [], [], [], [], []
def add(g, z0, z1, i, j):
    for q in shapely.get_parts(g):
        if q.geom_type == 'Polygon' and q.area > 3: G.append(q); base.append(z0); top.append(z1); par.append(i); prt.append(j)
for i, g in enumerate(Bg):
    if drop[i]: continue
    h = b['height'][i]
    if not h or h < 1:
        f = b['num_floors'][i]; h = f * FT if f else CLSH.get(b['class'][i]) or (3 if area_b[i] < 38 else 7.5 if area_b[i] < 260 else 9)
    if b['names'][i] and b['names'][i]['primary'] in CAP: h = CAP[b['names'][i]['primary']]
    z0 = b['min_height'][i] or 0
    if b['class'][i] == 'roof' and not z0: z0 = max(0, h - .8)
    add(g, z0, max(h, z0 + .5), i, -1)
for i, js in parts.items():
    if not drop[i]: js = [j for j in js if (p['height'][j] or 0) > (b['height'][i] or 0) + 1]
    for j in js:
        h = p['height'][j] or (p['num_floors'][j] or 0) * FT or b['height'][i] or 8
        z0 = p['min_height'][j] or 0
        if h - z0 < .3: h = z0 + .3
        add(Pg[j], z0, h, i, j)
G = np.array(G, dtype=object); base = np.array(base, float); top = np.array(top, float); par = np.array(par); prt = np.array(prt)
bad = ~shapely.is_valid(G)
G[bad] = [max(shapely.get_parts(shapely.make_valid(g)), key=lambda q: q.area if q.geom_type == 'Polygon' else 0) if g is not None else g for g in G[bad]]
ok = shapely.get_type_id(G) == 3; G, base, top, par, prt = (a[ok] for a in (G, base, top, par, prt))
C = shapely.centroid(G); cx, cy = shapely.get_x(C), shapely.get_y(C)
area = shapely.area(G)
log('elements', len(G))

# ------------------------------------------------------------------ where: borough, neighbourhood, context
boro = np.zeros(len(G), np.uint8); nycg = []
for r in table('division_area', ['subtype', 'is_land', 'names', 'geometry']).to_pylist():
    n = r['names']['primary']
    if r['subtype'] == 'county' and r['is_land'] and n in BOROS:
        g = loc(shapely.from_wkb(r['geometry'])); nycg.append(g); shapely.prepare(g); boro[shapely.contains_xy(g, cx, cy)] = BOROS[n]
nyc = shapely.union_all(nycg).simplify(40); near = nyc.buffer(3000); shapely.prepare(near)
isnear = shapely.contains_xy(near, cx, cy) & (cx < 6000)
ptop = np.zeros(len(Bg)); np.maximum.at(ptop, par, top)      # tallest element of the building: keeps all parts in one level
H = ptop[par]
keep = (boro > 0) | (H >= 20) | (isnear & (area > 55)) | (area > 3000)
G, base, top, par, prt, cx, cy, area, boro, H, isnear = (a[keep] for a in (G, base, top, par, prt, cx, cy, area, boro, H, isnear))
log('kept', len(G), 'nyc', (boro > 0).sum())
D = table('division', ['subtype', 'names', 'geometry']).to_pylist()
hoods = [(r['names']['primary'], *shapely.get_coordinates(loc(shapely.from_wkb(r['geometry'])))[0]) for r in D if r['subtype'] in ('neighborhood', 'microhood') and 'Board' not in (r['names']['primary'] or '')]
from scipy.spatial import cKDTree
hi = cKDTree([(x, y) for _, x, y in hoods]).query(np.column_stack([cx, cy]))[1]; hn = np.array([h[0] for h in hoods])[hi]
BROWN = {'Park Slope', 'Bedford-Stuyvesant', 'Bedford–Stuyvesant', 'Harlem', 'Central Harlem', 'Fort Greene', 'Clinton Hill', 'Cobble Hill', 'Boerum Hill', 'Carroll Gardens', 'Brooklyn Heights', 'Prospect Heights', 'Crown Heights', 'Stuyvesant Heights', 'Hamilton Heights', 'Sugar Hill', 'Lefferts Gardens', 'Prospect Lefferts Gardens',
         'Upper West Side', 'Chelsea', 'Murray Hill', 'Gramercy Park', 'Gramercy', 'Mott Haven', 'Lenox Hill', 'Upper East Side', 'Gowanus', 'Sunset Park', 'Weeksville', 'Ocean Hill', 'West Village', 'Greenwich Village', 'Mount Morris Park', 'South Slope', 'Columbia Street Waterfront District', 'Vinegar Hill', 'Red Hook', 'Bushwick'}
LOFT = {'SoHo', 'Tribeca', 'NoHo', 'Dumbo', 'DUMBO', 'Flatiron District', 'Garment District', 'Meatpacking District', 'Hudson Square', 'NoMad', 'East Williamsburg', 'Industry City', 'Gowanus'}
GLASSY = {'Hudson Yards', 'Long Island City', 'Hunters Point', 'Court Square', 'Downtown Brooklyn', 'Battery Park City', 'Greenpoint Landing', 'Queens Plaza', 'Newport', 'Exchange Place', 'Billionaires’ Row'}
print({h for h in BROWN | LOFT | GLASSY if h not in set(hn)})
hn = np.array(hn, dtype=object)

# neighbours: how many other buildings touch
tree = STRtree(G)
low = base < 1
q, t = tree.query(G, predicate='dwithin', distance=.45)
m = (par[q] != par[t]) & low[t]; touch = np.bincount(q[m], minlength=len(G)); log('touch pairs', m.sum())
env = shapely.oriented_envelope(G); rect = area / np.maximum(1, shapely.area(env))
ec = shapely.get_coordinates(env); en = shapely.get_num_coordinates(env); eo = np.r_[0, np.cumsum(en)[:-1]]
e1 = np.hypot(*(ec[np.minimum(eo + 1, len(ec) - 1)] - ec[eo]).T); e2 = np.hypot(*(ec[np.minimum(eo + 2, len(ec) - 1)] - ec[np.minimum(eo + 1, len(ec) - 1)]).T)
short, long_ = np.minimum(e1, e2), np.maximum(e1, e2)

# shop fronts: close to a commercial street
S = table('segment', ['class', 'subclass', 'subtype', 'road_flags', 'rail_flags', 'names', 'geometry']); sc = np.array(S['class'].to_pylist(), dtype=object); Sg = geoms(S)
ave = Sg[np.isin(sc, ['primary', 'secondary', 'tertiary'])]
q, _ = STRtree(ave).query(G, predicate='dwithin', distance=17)
onave = np.zeros(len(G), bool); onave[q] = True
log('context done')

# ------------------------------------------------------------------ looks
def rgb(h): h = h.lstrip('#'); return tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))
PAL = {k: [rgb(x) for x in v.split()] for k, v in dict(
    brown='#7a4f3e #6b4537 #80583f #744a3a #8a6350 #5f4034', redbrick='#8f4a38 #9b5843 #84402f #a5634c #7b4234 #96523f #8a5340', tan='#b59b7a #a88f70 #bfa687 #9f8768 #c4ae90 #ab9780',
    lime='#c9bfa8 #bdb39c #d3cab5 #b3a992 #c6b99d #d9d1bf', white='#d4d0c6 #c8c5bc #dedbd2 #bcbab3', concrete='#a8a49b #9a978f #b5b1a7 #8d8a83', painted='#c8b9a2 #a9b0ae #b7a08c #d6cfc0 #8f9a9c #c2a98a #9c6a58',
    siding='#d8d5cb #c9ccca #b9c0c2 #cfc6b2 #e2dfd6 #a9b4b8 #c4b8a3 #b7c0ae #d9cfb8 #98a4ab #c9bdb0 #b3a79a', glassb='#5f7f94 #6d8da3 #54748a #7b99ab #4c6a80 #86a3b3', glassd='#3c4a55 #46535c #2f3b45 #51606a', glassg='#5d8583 #6a9190 #54797a',
    dark='#3a3733 #453f39 #2f2f31', metal='#9aa1a5 #8a9196 #aab0b3', indus='#8d5b48 #9c8570 #a39c90 #7f7a72 #b3a48c #94503c', roofd='#55524e #4b4a48 #605c57 #6b6762', roofl='#a5a29b #b5b2ab #98958e #c2c0ba #8b8882', shingle='#4d4a48 #5c5550 #6a5a50 #57504d #73665b #474c52').items()}
STY = dict(none=0, row=1, prewar=2, glass=3, slab=4, ribbon=5, house=6, indus=7, grid=8, piers=9)
def pick(k): v = PAL[k]; return v[int(rng.integers(len(v)))]
def jit(c, a=9): return tuple(int(min(255, max(0, x + d))) for x, d in zip(c, rng.normal(0, a * .45) + rng.normal(0, a * .35, 3)))
CSS = dict(white='#e8e6e0', black='#26262a', grey='#8a8a88', gray='#8a8a88', brown='#6b4b39', red='#8f4236', silver='#aeb4b8', green='#5d7a63', blue='#5a7a94', beige='#cfc3a6', yellow='#c9b060', tan='#bfa687', gold='#c9a84a')
def parse(c):
    if not c: return None
    c = CSS.get(c.lower(), c)
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', c): return None
    r = rgb(c); m = max(r); lo = min(r)
    if m > 240 and lo < 30: return None                       # placeholder colours such as pure red / blue / yellow
    k = .12 if m - lo < 70 else .45                           # tame very saturated values
    return tuple(min(232, max(28, int(sum(r) / 3 * k + x * (1 - k)))) for x in r)
# named landmarks: (regex, style, wall, roof)
LM = [(r'^Empire State Building', 'piers', '#c3b9a6', '#a8a294'), (r'^Chrysler Building', 'piers', '#c9c8c4', '#b9c0c6'), (r'^One World Trade|^1 World Trade', 'glass', '#7f9fb5', '#8b9aa3'), (r'^432 Park', 'grid', '#dcdad4', '#c9c7c1'),
      (r'^Seagram', 'glass', '#3b2f25', '#2f2a26'), (r'^(MetLife|Met Life) Building', 'grid', '#a9a69d', '#8f8c85'), (r'^Woolworth', 'piers', '#d8d0bc', '#6f9482'), (r'Rockefeller Plaza$|^Comcast Building|^30 Rock', 'piers', '#c2b8a3', '#a39c8d'), (r'^Flatiron Building', 'prewar', '#c4b596', '#8f8672'),
      (r'^Lever House', 'glass', '#5b8f8a', '#7f8a88'), (r'Secretariat', 'glass', '#5f8a86', '#a8a8a2'), (r'^Hearst Tower', 'glass', '#6b8496', '#76838c'), (r'^Bank of America Tower|^One Bryant', 'glass', '#8fadbd', '#9ab0bc'), (r'^One Vanderbilt', 'glass', '#a5b5bd', '#a9b6bd'), (r'^111 West 57|Steinway Tower', 'piers', '#c9b898', '#b8aa90'),
      (r'^Central Park Tower|^Nordstrom', 'glass', '#7d9bb0', '#8ea3b0'), (r'^One57|^157 West 57', 'glass', '#5b7fa0', '#6b8aa5'), (r'^30 Hudson|^10 Hudson|^50 Hudson|^55 Hudson|^15 Hudson|^35 Hudson', 'glass', '#7793a5', '#8499a6'), (r'^Vessel$', 'none', '#a8623d', '#a8623d'), (r'^(8 Spruce|New York by Gehry|Beekman Tower)', 'ribbon', '#b7bcbe', '#a3a8aa'),
      (r'^Citigroup Center|^601 Lexington', 'ribbon', '#c9cdd0', '#b7bcc0'), (r'^MetLife Tower|^Metropolitan Life', 'prewar', '#cfc8b8', '#b79a55'), (r'^40 Wall|^The Trump Building', 'piers', '#c0b49c', '#5f8f7c'), (r'^70 Pine|American International', 'piers', '#b8a48a', '#a3937d'), (r'^Municipal Building|Manhattan Municipal', 'prewar', '#cfc6b2', '#a49a86'),
      (r'^(Solomon R\. )?Guggenheim', 'none', '#e6e2d8', '#d6d2c8'), (r'^Grand Central Terminal', 'prewar', '#c7bda6', '#7d9a88'), (r'^(St\.|Saint) Patrick', 'none', '#d3d0c8', '#8a8f91'), (r'^New York Stock Exchange', 'piers', '#cfc8b8', '#a8a294'), (r'^Barclays Center', 'none', '#6b4030', '#5a5a52'), (r'^Madison Square Garden', 'none', '#b3a68e', '#c8c4ba'),
      (r'^Williamsburgh Savings', 'prewar', '#c8b48f', '#a08a5c'), (r'^Brooklyn Tower|^9 DeKalb', 'piers', '#453c35', '#3a342f'), (r'^56 Leonard', 'ribbon', '#a9b5bb', '#98a2a7'), (r'^(3|4|7) World Trade', 'glass', '#86a2b3', '#8b9aa3'), (r'^Yankee Stadium', 'none', '#cdc7b8', '#b9b4a8'), (r'^Citi Field', 'none', '#8f5644', '#b5b1a7'), (r'^53 West 53|^The Torch|^262 Fifth', 'glass', '#4a5a66', '#6a767e'), (r'^520 Park|^220 Central Park S|^15 Central Park W', 'prewar', '#cfc5ae', '#a59d8d'), (r'^Sutton 58|^343 Madison|^One Manhattan Square', 'glass', '#6f8ba0', '#8796a0'), (r'^MetroTech|^Barclays$', 'slab', '#9a5a46', '#8a857c'), (r'^Statue of Liberty$', 'none', '#b9b19a', '#aca58f'), (r'^The Oculus|Transportation Hub', 'none', '#e9e9e6', '#e4e4e1')]
LM = [(re.compile(a), STY[s], rgb(w), rgb(r)) for a, s, w, r in LM]
n = len(G); sty = np.zeros(n, np.uint8); wall = np.zeros((n, 3), np.uint8); roof = np.zeros((n, 3), np.uint8); shape = np.zeros(n, np.uint8); rh = np.zeros(n); rdir = np.zeros(n); flags = np.zeros(n, np.uint8)
SH = {'gabled': 1, 'saltbox': 1, 'gambrel': 1, 'round': 6, 'hipped': 2, 'half_hipped': 2, 'mansard': 2, 'pyramidal': 3, 'dome': 4, 'onion': 4, 'skillion': 5}
MAT = {'brick': ('redbrick', None), 'glass': ('glassb', 'glass'), 'stone': ('lime', None), 'concrete': ('concrete', None), 'cement_block': ('concrete', None), 'metal': ('metal', None), 'plaster': ('white', None), 'wood': ('siding', None)}
cache = {}
nm = {i: parent_name(i) for i in set(par.tolist()) if b['names'][i]}
for e in range(n):
    i, j = par[e], prt[e]; src, k = (p, j) if j >= 0 else (b, i)
    h, a, bo, c, hood, tc = H[e], area[e], boro[e], b['class'][i], hn[e], touch[e]; u = rng.random(); st = None; key = None
    house = c in ('house', 'detached', 'semidetached_house') or (c in (None, 'terrace', 'residential') and h < 12.5 and a < 230 and short[e] < 14)
    look = cache.get(i)                                           # all parts of a building share one look
    if look is None:
        L = next((l for l in LM if i in nm and l[0].search(nm[i])), None)
        if L: look = (L[1], L[2], L[3], True)
        else:
            cbd = bo == 1 and cy[e] < 3600
            if c in ('garage', 'garages', 'shed', 'storage_tank', 'roof', 'greenhouse', 'guardhouse', 'service', 'static_caravan', 'toilets') or a < 22:
                st, key = 'none', 'metal' if c in ('storage_tank', 'roof') else ('siding', 'redbrick', 'concrete')[int(u * 3)]
            elif c in ('church', 'synagogue', 'religious', 'cathedral', 'chapel'): st, key = 'none', ('lime', 'redbrick', 'tan', 'concrete')[int(u * 4)]
            elif c in ('industrial', 'warehouse', 'parking') or (c in (None, 'commercial') and a > 900 and h < 14 and bo != 1): st, key = 'indus', 'indus'
            elif c in ('school', 'university', 'college', 'hospital', 'library', 'government', 'public', 'civic'): st, key = ('prewar', 'redbrick') if u < .45 else ('slab', 'tan') if u < .75 else ('prewar', 'lime')
            elif h >= 130:
                g = .72 if hood in GLASSY or bo != 1 else .42 if cbd else .3
                st, key = ('glass', ('glassb', 'glassb', 'glassd', 'glassg')[int(rng.random() * 4)]) if u < g else ('piers', 'lime') if u < g + .24 else ('ribbon', 'white') if u < g + .36 else ('grid', 'concrete') if u < g + .43 else ('prewar', 'tan') if u < g + .5 or h > 165 else ('slab', 'redbrick')
            elif h >= 55:
                g = .6 if hood in GLASSY else .25 if cbd else .12
                st, key = ('glass', ('glassb', 'glassd', 'glassg')[int(rng.random() * 3)]) if u < g else ('prewar', ('tan', 'lime', 'redbrick')[int(rng.random() * 3)]) if u < g + .36 else ('ribbon', 'white') if u < g + .44 and cbd else ('slab', ('redbrick', 'white', 'tan')[int(rng.random() * 3)])
            elif h >= 20:
                if tc == 0 and bo != 1: st, key = 'slab', ('redbrick', 'redbrick', 'tan')[int(u * 3)]            # towers in the park
                elif hood in LOFT: st, key = ('indus' if u < .3 else 'prewar'), ('lime', 'redbrick', 'painted', 'tan')[int(rng.random() * 4)]
                elif u < .1: st, key = 'glass', ('glassb', 'glassd')[int(rng.random() * 2)]
                elif u < .72: st, key = 'prewar', ('redbrick', 'tan', 'redbrick', 'lime')[int(rng.random() * 4)]
                else: st, key = 'slab', ('redbrick', 'white', 'tan', 'concrete')[int(rng.random() * 4)]
            elif house and tc < 2 and bo != 1 and not (hood in BROWN and h > 8.5): st, key = 'house', 'siding' if u < (.7 if tc == 0 else .4) else 'redbrick' if u < .85 else 'tan'
            elif hood in BROWN: st, key = 'row', 'brown' if u < (.52 if short[e] < 9 else .15) else 'redbrick' if u < .78 else 'lime' if u < .88 else 'painted'
            elif hood in LOFT: st, key = 'row', ('painted', 'redbrick', 'lime')[int(u * 3)]
            elif a > 1500 and h < 9: st, key = 'indus', 'indus'
            else: st, key = 'row', 'redbrick' if u < .52 else 'tan' if u < .76 else 'painted' if u < .93 else 'lime'
            w = jit(pick(key))
            ro = jit(pick('shingle')) if st == 'house' else jit(pick('roofl' if rng.random() < .55 else 'roofd'))
            look = (STY[st], w, ro, False)
        cache[i] = look
    s, w, ro, fixed = look
    if not fixed or j >= 0:
        fm, fc = src['facade_material'][k], parse(src['facade_color'][k])
        if fm in MAT and not fixed:
            if fm == 'glass': s = STY['glass']; w = jit(pick('glassb'), 5) if not fc else fc
            elif s == STY['glass']: s = STY['prewar'] if h < 90 else STY['piers']; w = jit((lambda v: v[i % len(v)])(PAL[MAT[fm][0]]), 5)
            elif not fc: w = jit((lambda v: v[i % len(v)])(PAL[MAT[fm][0]]), 6)
        if fc and not fixed: w = fc
        rc, rm = parse(src['roof_color'][k]), src['roof_material'][k]
        if rc: ro = rc
        elif rm == 'copper': ro = (104, 148, 130)
        elif rm == 'grass': ro = (96, 116, 72)
        elif rm == 'glass': ro = (110, 132, 145)
    sh = SH.get(src['roof_shape'][k], 0); r = src['roof_height'][k]; full = top[e] - base[e]
    if sh:
        if not r: r = min(full * (.45 if sh != 3 else 1 if short[e] < 9 and full > 6 else .5), short[e] * (.5 if sh != 3 else 2.5))
        r = min(r, full)
        if sh in (1, 2, 6) and rect[e] < .82: sh = 3 if sh == 2 and rect[e] > .6 else 0
    elif j < 0 and s == STY['house'] and h < 13 and rect[e] > .7 and short[e] > 4 and long_[e] < 26 and src['roof_shape'][k] != 'flat' and rng.random() < (.88 if tc == 0 else .55):
        sh = 1 if rng.random() < .68 else 2; r = min(short[e] * .42, full * .42)
    if s == STY['house'] and sh == 0: ro = tuple(int(x) for x in PAL['roofl'][i % 5])
    if sh in (1, 2, 6): flags[e] |= 4                               # footprint replaced by its oriented rectangle
    if onave[e] and s in (1, 2, 4, 5, 8, 9) and base[e] < 1 and h > 5: flags[e] |= 1
    if j >= 0: flags[e] |= 8                                      # part: no roof furniture guesses on spires etc.
    if sh or s in (0, 6) or area[e] < 160: flags[e] |= 8
    sty[e], wall[e], roof[e], shape[e], rh[e], rdir[e] = s, w, ro, sh, r or 0, src['roof_direction'][k] or 0
log('styles', collections.Counter(sty.tolist()), 'roofs', collections.Counter(shape.tolist()))

# ------------------------------------------------------------------ geometry clean up, party walls
rr = (flags & 4) > 0
k = np.sqrt(np.clip(rect, .5, 1)); idx = np.flatnonzero(rr)
def shrink(g, f, c): return shapely.transform(g, lambda q: (q - c) * f + c)
G2 = shapely.simplify(G, np.where(boro > 0, .22, .7), preserve_topology=True)
G2[idx] = [shrink(env[e], k[e], np.array(shapely.get_coordinates(shapely.centroid(env[e]))[0])) for e in idx]
G = shapely.orient_polygons(G2, exterior_cw=False)
ok = (shapely.get_type_id(G) == 3) & (shapely.area(G) > 2)
G, base, top, par, prt, cx, cy, area, boro, H, touch, sty, wall, roof, shape, rh, rdir, flags = (a[ok] for a in (G, base, top, par, prt, cx, cy, area, boro, H, touch, sty, wall, roof, shape, rh, rdir, flags))
n = len(G); rings, ringb = shapely.get_rings(G, return_index=True)
co, ri = shapely.get_coordinates(rings, return_index=True)
last = np.r_[ri[1:] != ri[:-1], True]; A, Z = co[~last], co[np.flatnonzero(~last) + 1]
er = ri[~last]; eb = ringb[er]                                  # one row per edge / vertex, closing vertex dropped
log('vertices', len(A), 'per element', len(A) / n)
d = Z - A; Ln = np.hypot(*d.T); nrm = np.column_stack([d[:, 1], -d[:, 0]]) / np.maximum(Ln, 1e-6)[:, None]
edge = np.zeros(len(A), np.uint8); cand = np.flatnonzero((touch[eb] > 0) & (shape[eb] == 0) & (base[eb] < 1) & (Ln > .5))
tree = STRtree(G); hit = np.zeros((3, len(cand)))
for s, f in enumerate((.12, .5, .88)):
    P = shapely.points(A[cand] + d[cand] * f + nrm[cand] * .5)
    q, t = tree.query(P, predicate='intersects'); m = (t != eb[cand[q]]) & (base[t] < 1)
    np.maximum.at(hit[s], q[m], np.where(shape[t[m]] > 0, top[t[m]] - rh[t[m]], top[t[m]]))
hm = hit.min(0); edge[cand[hm >= top[eb[cand]] - .4]] = 1; edge[cand[(hm > 1) & (hm < top[eb[cand]] - .4)]] = 2
log('party walls hidden', (edge == 1).sum(), 'blank', (edge == 2).sum())
hasbits = np.zeros(n, bool); hasbits[eb[edge > 0]] = True; flags[hasbits] |= 2; flags &= ~np.uint8(4)

# ------------------------------------------------------------------ trees
Ld = table('land', ['class', 'geometry']); lc = np.array(Ld['class'].to_pylist(), dtype=object); Lg = geoms(Ld)
real = Lg[(lc == 'tree') & (shapely.get_type_id(Lg) == 0)]; T = [np.column_stack([shapely.get_x(real), shapely.get_y(real)])]; K = [np.zeros(len(real), np.uint8)]
row = Lg[(lc == 'tree_row')]
for g in row:
    if g.geom_type == 'LineString': q = shapely.get_coordinates(g.segmentize(8)); T.append(q); K.append(np.zeros(len(q), np.uint8))
real_tree = cKDTree(np.concatenate(T))
greens = [(kk, loc(shapely.from_wkb(w))) for kk, w in pickle.load(open(TMP + 'greens.pkl', 'rb'))]
LU = table('land_use', ['class', 'geometry']); lu = np.array(LU['class'].to_pylist(), dtype=object); Ug = geoms(LU)
W = table('water', ['class', 'subtype', 'geometry']); wt = np.array(W['subtype'].to_pylist(), dtype=object); Wg = geoms(W)
nogo = np.concatenate([Ug[np.isin(lu, ['pitch', 'playground', 'pedestrian', 'plaza', 'track', 'bunker', 'fairway', 'tee', 'construction', 'stadium'])], Wg[(wt != 'physical') & (shapely.get_type_id(Wg) >= 3)]])
nogo = STRtree(nogo[shapely.get_type_id(nogo) >= 3]); bt = STRtree(G)
rd = np.isin(sc, ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'pedestrian']); rt = STRtree(Sg[rd]); ptr = STRtree(Sg[np.isin(sc, ['footway', 'path', 'cycleway', 'steps', 'standard_gauge'])])
up = np.isin(sc, ['subway', 'light_rail', 'standard_gauge', 'monorail']) & ~np.array([any('is_tunnel' in (f['values'] or []) for f in r or []) for r in S['rail_flags'].to_pylist()]); up = STRtree(Sg[up])   # open-air tracks: no trees through the el
def free(X, road, path=1.2):
    P = shapely.points(X); f = np.ones(len(X), bool)
    f[up.query(P, predicate='dwithin', distance=11.5)[0]] = False
    f[nogo.query(P, predicate='intersects')[0]] = False; f[bt.query(P, predicate='dwithin', distance=1.6)[0]] = False
    if road: f[rt.query(P, predicate='dwithin', distance=road)[0]] = False
    if path: f[ptr.query(P, predicate='dwithin', distance=path)[0]] = False
    return f
nyb = nyc.buffer(50); shapely.prepare(nyb)
for kk, g in greens:
    if not nyb.intersects(g) or g.area < 120: continue
    step = {'wood': 9.5, 'park': 21, 'cemetery': 24, 'garden': 13, 'grass': 25}[kk]
    x0, y0, x1, y1 = g.bounds
    X = np.stack(np.meshgrid(np.arange(x0, x1, step), np.arange(y0, y1, step)), -1).reshape(-1, 2); X = X + rng.uniform(-.48, .48, X.shape) * step
    X = X[shapely.contains_xy(g, X[:, 0], X[:, 1])]
    if len(X) and kk != 'wood': X = X[(np.sin(X[:, 0] / 61 + 3 * np.sin(X[:, 1] / 97)) + np.sin(X[:, 1] / 47)) > -.55]   # clearings
    if len(X): X = X[free(X, 6)]
    if len(X): X = X[real_tree.query(X)[0] > 5]
    T.append(X); K.append(np.full(len(X), 1 if kk == 'wood' else 0, np.uint8))
log('park trees', sum(map(len, T)))
flagb = [any('is_bridge' in (f['values'] or []) or 'is_tunnel' in (f['values'] or []) for f in (r or [])) for r in S['road_flags'].to_pylist()]
st = Sg[np.isin(sc, ['residential', 'tertiary', 'secondary', 'unclassified']) & ~np.array(flagb)]; st = st[shapely.intersects(nyb, st)]
off = {}
yd = [loc(shapely.from_wkb(w)) for w in pickle.load(open(TMP + 'yards.pkl', 'rb'))]
yp = []
for g in yd:
    x0, y0, x1, y1 = g.bounds; k = int((x1 - x0) * (y1 - y0) / 230) + 1; q = np.column_stack([rng.uniform(x0, x1, k), rng.uniform(y0, y1, k)]); shapely.prepare(g); yp.append(q[shapely.contains_xy(g, q[:, 0], q[:, 1])])
yp = np.concatenate(yp); log('yard points', len(yp)); yp = yp[free(yp, 9, 0)]; yp = yp[real_tree.query(yp)[0] > 5]
T.append(yp); K.append(np.full(len(yp), 2, np.uint8)); log('yard trees', len(yp))
for sgn in (1, -1):
    o = []
    for g in st:
        nseg = int(g.length // 11)
        if nseg < 2: continue
        f = np.arange(1, nseg) * 11 + rng.uniform(-1.5, 1.5, nseg - 1); a_ = shapely.get_coordinates(shapely.line_interpolate_point(g, f)); b_ = shapely.get_coordinates(shapely.line_interpolate_point(g, f + .5)); dd = (b_ - a_) / .5
        o.append(a_ + np.column_stack([-dd[:, 1], dd[:, 0]]) * sgn * 6.6)
    X = np.concatenate(o); X = X[rng.random(len(X)) < .62]
    c = (X[:, 1] < 3600) & (X[:, 1] > -5000) & (X[:, 0] > -3600) & (X[:, 0] < 900) & (rng.random(len(X)) < .6); X = X[~c]
    X = X[free(X, 5.2, 0)]; X = X[real_tree.query(X)[0] > 7]; T.append(X); K.append(np.full(len(X), 2, np.uint8))
T = np.concatenate(T); K = np.concatenate(K); size = np.clip(rng.normal(1, .2, len(T)) * np.choose(K, [1, 1.05, .82]), .5, 1.6)
m = shapely.contains_xy(nyb, T[:, 0], T[:, 1]); T, size = T[m], size[m]
log('trees', len(T))

pickle.dump(dict(geom=shapely.to_wkb(G), top=top, roof=roof, base=base, area=area, boro=boro, sty=sty, trees=T, size=size), open(TMP + 'city.pkl', 'wb'))   # for 5_aerial.py
# ------------------------------------------------------------------ encode
def varint(v):
    v = np.asarray(v, np.uint64); 
    if not len(v): return b''
    nb = np.ones(len(v), int); 
    for s in (7, 14, 21, 28): nb += v >= (1 << s)
    o = np.zeros(nb.sum(), np.uint8); at = np.r_[0, np.cumsum(nb)[:-1]]
    for s in range(5):
        m = nb > s; o[at[m] + s] = ((v[m] >> np.uint64(7 * s)) & np.uint64(127)).astype(np.uint8) | np.where(nb[m] > s + 1, 128, 0).astype(np.uint8)
    return o.tobytes()
zig = lambda v: np.where(v >= 0, v * 2, -v * 2 - 1)
def block(x): return varint([len(x)]) + x
lev = np.where(H >= 55, 0, np.where(H >= 20, 1, 2)).astype(np.uint8)
vs = np.searchsorted(eb, np.arange(n)); ve = np.r_[vs[1:], len(eb)]
def encode(ids, lx0, ly0, unit, trees):
    if len(ids): ids = ids[np.lexsort((cx[ids], (cy[ids] - ly0) // 60))]
    cols = (np.concatenate([wall[ids], roof[ids]]) >> 3).astype(int) if len(ids) else np.zeros((0, 3), int); code = cols[:, 0] << 10 | cols[:, 1] << 5 | cols[:, 2]
    uq, inv, cnt = np.unique(code, return_inverse=True, return_counts=True)
    if len(uq) > 255:
        keepc = np.sort(np.argsort(-cnt)[:255]); kc = np.column_stack([uq >> 10, uq >> 5 & 31, uq & 31]); inv = cKDTree(kc[keepc]).query(kc)[1][inv]; uq = uq[keepc]
    pal = np.column_stack([uq >> 10, uq >> 5 & 31, uq & 31]) * 8 + 4
    vi_ = np.concatenate([np.arange(vs[e], ve[e]) for e in ids]) if len(ids) else np.zeros(0, int)
    X = np.round((A[vi_] - (lx0, ly0)) / unit).astype(np.int64) if len(vi_) else np.zeros((0, 2), np.int64)
    dX = np.diff(X, axis=0, prepend=np.zeros((1, 2), np.int64))
    rid = er[vi_]; rs = np.flatnonzero(np.r_[True, rid[1:] != rid[:-1]]) if len(vi_) else np.zeros(0, int); rl = np.diff(np.r_[rs, len(vi_)]) if len(vi_) else rs
    nr = np.bincount(np.searchsorted(np.cumsum(ve[ids] - vs[ids]), rs, side='right'), minlength=len(ids)) if len(ids) else rs
    bits = edge[vi_[np.repeat(hasbits[ids], ve[ids] - vs[ids])]] if len(ids) else np.zeros(0, np.uint8)
    pad = np.r_[bits, np.zeros(-len(bits) % 4, np.uint8)].reshape(-1, 4); pb = (pad[:, 0] | pad[:, 1] << 2 | pad[:, 2] << 4 | pad[:, 3] << 6).astype(np.uint8)
    s = shape[ids] > 0; ex = np.column_stack([np.round(rh[ids][s] * 10), np.round(rdir[ids][s] % 360)]).astype(int).ravel()
    tr, ts = trees
    if len(tr): o = np.lexsort((tr[:, 0], tr[:, 1] // 40)); tr = np.round((tr[o] - (lx0, ly0)) / unit).astype(np.int64); ts = np.round(ts[o] * 100).astype(np.uint8); dt = np.diff(tr, axis=0, prepend=np.zeros((1, 2), np.int64))
    else: dt = np.zeros((0, 2), np.int64)
    # ORDER of blocks
    return b''.join(block(x) for x in (varint([len(ids), len(tr)]), pal.astype(np.uint8).tobytes(), sty[ids].tobytes(), flags[ids].tobytes(), shape[ids].tobytes(), inv[:len(ids)].astype(np.uint8).tobytes(), inv[len(ids):].astype(np.uint8).tobytes(),
        varint(np.round(base[ids] * 10)), varint(np.round(top[ids] * 10)), varint(ex), varint(nr), varint(rl), varint(zig(dX[:, 0])), varint(zig(dX[:, 1])), pb.tobytes(), varint(zig(dt[:, 0])), varint(zig(dt[:, 1])), np.asarray(ts, np.uint8).tobytes()))

def bake(levels, name):
    tiles = []; stat = {}
    for l in levels:
        z, ext = LEVELS[l]; size = 1 / 2 ** z / MPM; unit = size / ext
        def key(x, y): return np.floor((x * MPM + OX) * 2 ** z).astype(np.int64), np.floor((OY - y * MPM) * 2 ** z).astype(np.int64)
        ids = np.flatnonzero(lev == l); tx, ty = key(cx[ids], cy[ids]); kk = tx * 2 ** 20 + ty; o = np.argsort(kk, kind='stable'); u, s = np.unique(kk[o], return_index=True); groups = dict(zip(u.tolist(), np.split(ids[o], s[1:])))
        tg = {}
        if l == 2: ax, ay = key(T[:, 0], T[:, 1]); kt = ax * 2 ** 20 + ay; o = np.argsort(kt, kind='stable'); u, s = np.unique(kt[o], return_index=True); tg = dict(zip(u.tolist(), np.split(o, s[1:])))
        for q in sorted(set(groups) | set(tg)):
            x, y = q >> 20, q & (2 ** 20 - 1); lx0 = (x / 2 ** z - OX) / MPM; ly0 = -((y + 1) / 2 ** z - OY) / MPM; ti = tg.get(q, np.zeros(0, int))
            data = gzip.compress(encode(groups.get(q, np.zeros(0, int)), lx0, ly0, unit, (T[ti], size_t[ti])), 9, mtime=0)
            tiles.append((zxy_to_tileid(z, x, y), data)); stat.setdefault(l, []).append(len(data))
    tiles.sort(key=lambda t: t[0])
    with open(OUT + name, 'wb') as f:
        w = Writer(f)
        for i, d_ in tiles: w.write_tile(i, d_)
        w.finalize({'tile_type': TileType.UNKNOWN, 'tile_compression': Compression.GZIP, 'min_lon_e7': int(-74.27e7), 'min_lat_e7': int(40.48e7), 'max_lon_e7': int(-73.68e7), 'max_lat_e7': int(40.93e7), 'center_zoom': 15, 'center_lon_e7': int(-73.98e7), 'center_lat_e7': int(40.74e7)},
                   {'attribution': '© OpenStreetMap contributors, Overture Maps Foundation', 'levels': LEVELS})
    log(name, f'{os.path.getsize(OUT + name)/1e6:.1f} MB', {l: (len(v), int(np.mean(v)), max(v)) for l, v in stat.items()})
size_t = size
log('levels', np.bincount(lev))
bake((0, 1), 'buildings-tall.pmtiles'); bake((2,), 'buildings-low.pmtiles')
