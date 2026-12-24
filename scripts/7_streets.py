#!/usr/bin/env python3
"""NYC map pipeline, step 7: the real street, from the city's own surveys, as z15 tiles -> public/data/map/streets.pmtiles. Run 6_city_data.py first.

Roads are the surveyed outlines (kerb to kerb) with a notch wherever there is a pedestrian ramp; around them lie the blocks, so nothing else is needed for the
ground. Lanes, signs with their wording, trees with species and trunk, hydrants, drains and the rest are single items.
Tile payload (gzip): a list of blocks, each  varint byteLength + bytes ; read by src/walk/survey.js, which lists them in the same order.
Coordinates: tile-local, x east / y north from the south-west corner, in tileSize / 32768.      Usage: 7_streets.py [lng0 lat0 lng1 lat1]
"""
import collections, glob, gzip, json, math, multiprocessing as mp, os, pickle, re, sys, time
import numpy as np, shapely
from shapely.geometry import shape
from shapely import STRtree
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
HERE = os.path.dirname(os.path.abspath(__file__)); IN = f'{HERE}/../.cache/nyc/'; OUT = f'{HERE}/../public/data/map/streets.pmtiles'; t0 = time.time()
def log(*a): print(f'[{time.time() - t0:5.0f}s]', *a, flush=True)
# frame: identical to src/geo.js
R = 40075016.68557849; LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (R * math.cos(math.radians(LAT0))); mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))) / 360
OX, OY = mx(LNG0), float(my(LAT0)); Z, N, EXT = 15, 2 ** 15, 32768; SIZE = 1 / N / MPM; U = SIZE / EXT; EDGE = 14.0
def loc(c): return np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM])
BOX = [float(v) for v in sys.argv[1:5]] if len(sys.argv) > 4 else None

def rows(name):
    p = f'{IN}{name}.jsonl.gz'
    if not os.path.exists(p): log('MISSING', name); return
    for l in gzip.open(p, 'rt'): yield json.loads(l)
def inbox(lng, lat, m=.002): return BOX is None or (BOX[0] - m < lng < BOX[2] + m and BOX[1] - m < lat < BOX[3] + m)
def first(c):
    while c and isinstance(c[0], list): c = c[0]
    return c if len(c) > 1 else (0, 0)
def kept(name, make, src=None):
    # parsed data is kept next to the downloads, one file per dataset and area, until the download changes
    f = f"{IN}parsed/{name}-{'all' if BOX is None else '_'.join(f'{v:.4f}' for v in BOX)}.pkl"; t = f'{IN}{src or name}.jsonl.gz'
    if os.path.exists(f) and os.path.exists(t) and os.path.getmtime(f) > max(os.path.getmtime(t), os.path.getmtime(__file__)): return pickle.load(open(f, 'rb'))
    v = make(); os.makedirs(IN + 'parsed', exist_ok=True)
    with open(f + f'.{os.getpid()}', 'wb') as o: pickle.dump(v, o, 4)
    os.replace(f + f'.{os.getpid()}', f); return v
def geoms(name, keep=lambda r: True, key='the_geom'):
    G, A = kept(name, lambda: geoms0(name, keep, key)); return (shapely.from_wkb(G) if len(G) else np.array([], object)), A
def geoms0(*a): G, A = geoms1(*a); return (shapely.to_wkb(G) if len(G) else G), A
def geoms1(name, keep, key):
    G, A = [], []
    for r in rows(name):
        g = r.get(key)
        if not g or not keep(r) or first(g['coordinates'])[0] == 0 or not inbox(*first(g['coordinates'])[:2], .006): continue
        G.append(shape(g)); r.pop(key); A.append(slim(name, r))
    G = np.array(G, object); return (shapely.transform(shapely.force_2d(G), loc) if len(G) else G), A
FIELDS = dict(trees=('genusspecies', 'dbh'), roadbed=('sub_code',), median=('sub_code',), transport=('feat_code',), plaza=(), hydrants=(), basins=(), signs=('sign_code', 'sign_size', 'sign_description', 'arrow_direction', 'facing_direction', 'support', 'side_of_street', 'sign_location'))   # all that is read later
def slim(name, r): F = FIELDS.get(name); return r if F is None else {f: r[f] for f in F if f in r}
def points(name, keep=lambda r: True): return kept(name, lambda: points0(name, keep))
def points0(name, keep):
    P, A = [], []
    for r in rows(name):
        if not keep(r): continue
        g = next((r[k] for k in ('the_geom', 'location', 'point', 'location1') if isinstance(r.get(k), dict)), {})
        c = g.get('coordinates') or [r.get('longitude') or r.get('long') or g.get('longitude'), r.get('latitude') or r.get('lat') or g.get('latitude')]
        try: x, y = float(c[0]), float(c[1])
        except (TypeError, ValueError): continue
        if not (-74.4 < x < -73.6 and 40.4 < y < 41) or not inbox(x, y): continue
        P.append((x, y)); A.append(slim(name, r))
    return (loc(np.array(P)) if P else np.zeros((0, 2))), A
num = lambda v, d=0.: float(v) if re.fullmatch(r'\s*-?\d+\.?\d*\s*', str(v or '')) else d

# ------------------------------------------------------------------ what gets a number
SPECIES = ['other', 'platanus', 'gleditsia', 'pyrus', 'quercus palustris', 'ginkgo', 'styphnolobium', 'zelkova', 'tilia cordata', 'tilia', 'acer platanoides', 'acer rubrum', 'acer', 'prunus', 'quercus', 'ulmus', 'fraxinus', 'liquidambar', 'malus', 'gymnocladus', 'syringa', 'amelanchier', 'cornus', 'robinia', 'liriodendron', 'betula', 'pinus', 'picea', 'taxodium', 'metasequoia', 'juniperus', 'magnolia', 'carpinus', 'celtis', 'cercis', 'salix', 'populus', 'ailanthus']
def species(s):
    s = (s or '').lower().replace('sophora', 'styphnolobium'); best = 0
    for i, k in enumerate(SPECIES):
        if i and s.startswith(k) and (not best or len(k) > len(SPECIES[best])): best = i
    return best
KIND = dict(hydrant=1, basin=2, ramp=3, meter=4, rack=5, basket=6, link=7, newsstand=8, shelter=9, bench=10, alarm=11)
def rack(r): t = (r.get('racktype') or '').lower(); return 1 if 'small' in t else 2 if 'corral' in t else 3 if 'wave' in t else 4 if t.startswith('u') else 0
def basket(r): t = (r.get('baskettype') or '').lower(); return 1 if 'better' in t else 2 if 'compactor' in t or 'bigbelly' in t else 3 if 'bid' in t or 'high' in t else 4 if 'psr' in t or 'recycl' in t else 0
SUP = dict(DR=1, LP=2, TS=3, PS=3, MAST=3, SNP=4, BIDPOLE=5, BUSPOLE=6, ELCOL=7, WP=8, VAB=1, POLE=1)
BAD = re.compile(r'\((SUPERSED|TO BE |USE AS|LIMIT TO|REVISED|TEXT TO|BOTTOM LOC|PROPER)[^)]*\)?|SUPERSED.*$')
def words(d): return re.sub(r'\s+', ' ', BAD.sub('', (d or '').upper().replace('|', '/'))).strip()[:110]
def size(s):
    m = re.findall(r'\d+\.?\d*', s or ''); return (round(float(m[0])), round(float(m[1])) if len(m) > 1 else 0) if m and float(m[0]) < 200 else (0, 0)

S = {}
def jobs():
    yes = lambda r: True
    return dict(roadbed=lambda: geoms('roadbed', KEEP['roadbed']), median=lambda: geoms('median'), transport=lambda: geoms('transport', KEEP['transport']), centerline=lambda: geoms('centerline', KEEP['centerline']), rating=lambda: geoms('rating', KEEP['rating']), bike=lambda: geoms('bike'), buslanes=lambda: geoms('buslanes'), plaza=lambda: geoms('plaza'),
        trees=lambda: points('trees', KEEP['trees']), signs=lambda: signs(), sheds=lambda: sheds(), ramps=lambda: points('ramps'), basins=lambda: points('basins'), racks=lambda: points('racks'), baskets=lambda: points('baskets'), hydrants=lambda: points('hydrants'))
def job(k): jobs()[k](); return k
KEEP = dict(roadbed=lambda r: r.get('sub_code') != '350020', transport=lambda r: r.get('feat_code') in ('2470', '2480'), centerline=lambda r: r.get('rw_type') in ('1', '2', '3', '4', '9', '10', '13') and r.get('status', '2') == '2', rating=lambda r: r.get('systemrating'), trees=lambda r: r.get('tpstructure') == 'Full' and r.get('tpcondition') != 'Dead')
def load():
    with mp.get_context('fork').Pool(int(os.environ.get('JOBS', 3))) as pool:
        for k in pool.imap_unordered(job, ['roadbed', 'signs', 'sheds', 'trees', 'rating', 'median', 'centerline', 'transport', 'basins', 'ramps', 'racks', 'baskets', 'hydrants', 'bike', 'buslanes', 'plaza'], 1): log('ready', k)
    roads, _ = geoms('roadbed', KEEP['roadbed']); med, ma = geoms('median'); log('roads', len(roads), 'medians', len(med))   # 350020: bridges above other streets
    ok = np.array([m.get('sub_code') == '360010' for m in ma], bool); S['paint'] = shapely.make_valid(med[ok]) if len(med) else med; S['road'] = np.concatenate([shapely.make_valid(roads), S['paint']])
    tr, ta = geoms('transport', KEEP['transport']); S['grate'] = tr; S['gratek'] = [3 if a['feat_code'] == '2470' else 5 for a in ta]; S['plaza'], _ = geoms('plaza')
    cl, ca = geoms('centerline', KEEP['centerline']); S['ways'], S['waya'] = cl, ca; log('centre lines', len(cl))
    S['bike'], S['bikea'] = geoms('bike'); S['bus'], S['busa'] = geoms('buslanes'); g, a = geoms('rating', KEEP['rating']); best = {}
    for i, r in enumerate(a):
        k = r.get('oftcode') or i
        if k not in best or (a[best[k]].get('inspection') or '') < (r.get('inspection') or ''): best[k] = i
    i = list(best.values()); S['rate'], S['ratea'] = g[i], [num(a[k]['systemrating'], 8) for k in i]; log('ratings', len(i))
    P, K, E = [], [], []
    def add(name, kind, extra=lambda r: 0, keep=lambda r: True):
        p, a = points(name, keep); P.append(p); K.append(np.full(len(p), KIND[kind])); E.append(np.array([min(255, max(0, int(extra(r)))) for r in a], int)); log(name, len(p))
    add('hydrants', 'hydrant'); add('basins', 'basin'); add('meters', 'meter', keep=lambda r: r.get('status') == 'Active'); add('racks', 'rack', rack); add('baskets', 'basket', basket); add('newsstands', 'newsstand'); add('shelters', 'shelter')
    add('kiosks', 'link', lambda r: '5G' in (r.get('planned_kiosk_type') or ''), lambda r: 'live' in (r.get('link_installation_status') or '').lower()); add('seats', 'bench', lambda r: 'backless' in (r.get('asset_subtype') or '').lower()); add('alarms', 'alarm', lambda r: 'BARS' in (r.get('box_type') or ''))
    S['pt'], S['ptk'], S['pte'] = np.concatenate(P), np.concatenate(K).astype(int), np.concatenate(E).astype(int)
    S['ramp'], ra = points('ramps'); S['rampw'] = np.array([min(3.2, max(.9, num(r.get('ramp_width') or r.get('lnd_width'), 48) * .0254)) for r in ra]); S['rampt'] = np.array([(r.get('dws_conditions') or '') not in ('Missing', '') for r in ra])
    S['tree'], ta = points('trees', KEEP['trees']); S['treea'] = np.array([(species(r.get('genusspecies')), min(255, max(1, num(r.get('dbh'), 6)))) for r in ta], int).reshape(-1, 2); log('trees', len(ta))
    S['sign'], S['signa'] = signs(); log('signs', len(S['signa'])); H = shapely.from_wkb(sheds()); S['shed'] = H; log('sheds', len(H))
def sheds(): return kept('sheds', sheds0, 'footprints')
def sheds0():
    act = set(); now = time.strftime('%Y-%m-%d')
    for r in rows('sheds'):
        if (r.get('expired_date') or '')[:10] >= now and r.get('bin'): act.add(str(r['bin'])[:7])
    H = []
    for r in rows('footprints'):
        if str(r.get('bin'))[:7] in act and r.get('the_geom') and inbox(*first(r['the_geom']['coordinates'])[:2]): H.append(shape(r['the_geom']))
    return shapely.to_wkb(shapely.transform(shapely.transform(shapely.force_2d(np.array(H, object)), loc), lambda c: c + [.12, -.92])) if H else np.array([], object)   # footprints are published 0.92 m too far north
def signs(): return kept('signs', signs0)
def signs0():
    from pyproj import Transformer
    T = Transformer.from_crs(2263, 4326, always_xy=True); L, X, Y = [], [], []
    for r in rows('signs'):
        if r.get('sign_x_coord') and num(r['sign_x_coord']) > 1e5 and size(r.get('sign_size'))[0] and not re.match(r'(CURB|PROPERTY|BUILDING) ', r.get('sign_description') or ''): L.append(slim('signs', r)); X.append(float(r['sign_x_coord'])); Y.append(float(r['sign_y_coord']))
    lo, la = T.transform(X, Y); k = [i for i in range(len(L)) if inbox(lo[i], la[i])]; return loc(np.column_stack([lo, la]))[k], [L[i] for i in k]

# ------------------------------------------------------------------ one tile
def varint(v, o):
    v = int(v)
    while v > 127: o.append(v & 127 | 128); v >>= 7
    o.append(v)
def nums(a):
    o = bytearray()
    for v in a: varint(v, o)
    return bytes(o)
def zz(a): d = np.diff(np.concatenate([[0], np.asarray(a, dtype=np.int64)])); return nums(np.where(d >= 0, d * 2, -d * 2 - 1))
u8 = lambda a: bytes(np.clip(np.asarray(a, dtype=np.int64), 0, 255).astype(np.uint8))
ROT = math.radians(29); V = dict(N=(0, 1), S=(0, -1), E=(1, 0), W=(-1, 0)); LONG = dict(North='N', South='S', East='E', West='W')
def rot(v): return (v[0] * math.cos(ROT) + v[1] * math.sin(ROT), -v[0] * math.sin(ROT) + v[1] * math.cos(ROT))   # "north" on a sign order is uptown
def hit(tree, box): return tree.query(box)
def notches(ring, ramps, hole=False):
    """Cuts pedestrian ramps into a closed kerb ring: [(x, y, flag)], flag 1 = corner of a ramp, which is not a kerb. Ramps: (x, y, width)."""
    line = shapely.LineString(ring); L = line.length
    if L < 14 or not len(ramps): return [(x, y, 0) for x, y in ring[:-1]], []
    cum = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(ring, axis=0).T))]); ccw = shapely.is_ccw(shapely.LinearRing(ring)); take = []
    for q, (x, y, w) in enumerate(ramps):
        p = shapely.Point(x, y); s = line.project(p)
        if line.distance(p) > 3.2: continue
        h = w / 2 + .45
        if s - h < .3 or s + h > L - .3 or any(abs(s - t[0]) < h + t[1] + .25 for t in take): continue
        a, b = line.interpolate(s - h), line.interpolate(s + h); c = math.hypot(b.x - a.x, b.y - a.y)
        if c < 1.5 * h: continue     # too sharp a corner
        take.append((s, h, q, a, b, c))
    take.sort(); out, i, used = [], 0, []
    for s, h, q, a, b, c in take:
        while i < len(cum) - 1 and cum[i] < s - h: out.append((*ring[i], 0)); i += 1
        ux, uy = (b.x - a.x) / c, (b.y - a.y) / c; nx, ny = (uy, -ux) if ccw != hole else (-uy, ux); f, d = .45, 1.25     # away from the road
        out += [(a.x, a.y, 0), (a.x + ux * f + nx * d, a.y + uy * f + ny * d, 1), (b.x - ux * f + nx * d, b.y - uy * f + ny * d, 1), (b.x, b.y, 0)]; used.append((q, (a.x + b.x) / 2, (a.y + b.y) / 2))
        while i < len(cum) - 1 and cum[i] <= s + h: i += 1
    out += [(*ring[k], 0) for k in range(i, len(ring) - 1)]; return out, used
def polys(g): g = shapely.get_parts(g) if g.geom_type != 'Polygon' else [g]; return [p for p in g if p.geom_type == 'Polygon' and p.area > .4]
TILES = f"{IN}tiles-{os.environ.get('TILEV', '2')}/"   # finished tiles of the whole city: a stopped run goes on where it was. Use another TILEV after changing what a tile holds
def safe(key):
    f = f'{TILES}{key[0]}_{key[1]}.pkl'
    if BOX is None and os.path.exists(f): return pickle.load(open(f, 'rb'))
    try: v = tile(key)
    except Exception as e: import traceback; log('FAILED', key, traceback.format_exc()[-700:]); return key, None, 'failed'
    if BOX is None:
        with open(f + '.t', 'wb') as o: pickle.dump(v, o, 4)
        os.replace(f + '.t', f)
    return v
def tile(key):
    tx, ty = key; x0 = (tx / N - OX) / MPM; y0 = -((ty + 1) / N - OY) / MPM; box = shapely.box(x0, y0, x0 + SIZE, y0 + SIZE); wide = shapely.box(x0 - EDGE, y0 - EDGE, x0 + SIZE + EDGE, y0 + SIZE + EDGE); far = shapely.box(x0 - 60, y0 - 60, x0 + SIZE + 60, y0 + SIZE + 60); T = S['T']
    inside = lambda P: np.flatnonzero((P[:, 0] >= x0) & (P[:, 1] >= y0) & (P[:, 0] < x0 + SIZE) & (P[:, 1] < y0 + SIZE)) if len(P) else np.zeros(0, int)
    q = lambda c, o: np.round((np.asarray(c, float) - o) / U).astype(np.int64)
    i = hit(T['road'], far); road = shapely.union_all(shapely.make_valid(shapely.set_precision(S['road'][i], .01)), grid_size=.01) if len(i) else shapely.Polygon(); road = shapely.make_valid(shapely.simplify(shapely.buffer(shapely.buffer(road, .06, join_style='mitre'), -.06, join_style='mitre'), .05)); near = shapely.make_valid(shapely.clip_by_rect(road, *wide.bounds)); shapely.prepare(road)
    rp = [k for k in (T['ramp'].query(wide) if T['ramp'] else [])]; ramps = [(*S['ramp'][k], S['rampw'][k]) for k in rp]
    kinds, rc, rl, X, Y, F, PT = [], [], [], [], [], [], []
    def ring(c, cut=False, hole=False):
        pts, used = notches(c, ramps, hole) if cut else ([(x, y, 0) for x, y in c[:-1]], [])
        n = 0; last = None
        for x, y, f in pts:
            v = (int(round((x - x0) / U)), int(round((y - y0) / U)))
            if v == last: continue
            last = v; X.append(v[0]); Y.append(v[1]); F.append(f); n += 1
        rl.append(n)
        for k, a, b in used:
            if x0 <= a < x0 + SIZE and y0 <= b < y0 + SIZE: PT.append((3, a, b, int(S['rampt'][rp[k]]) + 2 * int(round(ramps[k][2] * 20))))
    def add(g, kind, cut=False):
        for p in polys(g): kinds.append(kind); rc.append(1 + len(p.interiors)); ring(shapely.get_coordinates(p.exterior), cut); [ring(shapely.get_coordinates(h), cut, True) for h in p.interiors]
    add(near, 0, True)
    for name, kind in (('paint', 2), ('plaza', 4)):
        i = hit(T[name], wide) if T[name] else []
        if len(i): add(shapely.simplify(shapely.make_valid(shapely.clip_by_rect(shapely.union_all(shapely.make_valid(S[name][i])), *wide.bounds)), .08), kind)
    for k in (hit(T['grate'], box) if T['grate'] else []):
        c = shapely.point_on_surface(S['grate'][k])
        if box.contains(c): add(shapely.simplify(S['grate'][k], .06), S['gratek'][k])
    # ---- blocks of street: middle, direction, half length, lanes
    W = []
    lines = lambda t: hit(T[t], wide) if T[t] else np.zeros(0, int)
    def beside(cand, geo, m, th, r=9):     # the nearest line of another data set that runs the same way
        best, bd = None, r
        for k in cand:
            g = geo[k]; d = g.distance(m)
            if d >= bd: continue
            l = max(shapely.get_parts(g), key=lambda v: v.length); s = l.project(m); a, b = l.interpolate(max(0, s - 2)), l.interpolate(s + 2)
            if abs(math.sin(math.atan2(b.y - a.y, b.x - a.x) - th)) < .35: best, bd = k, d
        return best
    ci, bi, ui, ri = lines('ways'), lines('bike'), lines('bus'), lines('rate')
    for k in ci:
        l = max(shapely.get_parts(S['ways'][k]), key=lambda v: v.length); m = l.interpolate(.5, normalized=True)
        if not wide.contains(m) or l.length < 4: continue
        a, b = l.interpolate(max(0, l.length / 2 - 3)), l.interpolate(l.length / 2 + 3); th = math.atan2(b.y - a.y, b.x - a.x); r = S['waya'][k]; bk = beside(bi, S['bike'], m, th); bu = beside(ui, S['bus'], m, th); rt = beside(ri, S['rate'], m, th); bike = 0
        if bk is not None:
            z = S['bikea'][bk]; c = (z.get('tf_facilit') or '') + (z.get('ft_facilit') or ''); bike = (2 if 'rotected' in c or z.get('facilitycl') == 'I' else 1 if z.get('facilitycl') == 'II' else 3) + 4 * (z.get('bikedir') == '2') + 8 * (z.get('bikedir') == 'L')
        bus = 0 if bu is None else 1 + ('ffset' in (S['busa'][bu].get('lane_type') or '')) + 4 * ((S['busa'][bu].get('lane_color') or '').lower() == 'red')
        W.append((m.x, m.y, th, l.length / 2, min(15, int(num(r.get('number_travel_lanes')))) * 16 + min(15, int(num(r.get('number_park_lanes')))), bike, bus, (S['ratea'][rt] if rt is not None else 8) * 25, dict(TF=1, FT=2, TW=3, NV=0).get(r.get('trafdir'), 3), num(r.get('streetwidth'), 30) * .3048 * 10))
    # ---- furniture, trees
    for k in inside(S['pt']): PT.append((S['ptk'][k], *S['pt'][k], S['pte'][k]))
    PT.sort(key=lambda p: (p[0], p[3] if p[0] in (5, 6) else 0, int(p[1] / 40), p[2])); tr = inside(S['tree']); o = np.lexsort((S['tree'][tr][:, 1], (S['tree'][tr][:, 0] / 30).astype(int), S['treea'][tr][:, 0])) if len(tr) else []; tr = tr[o] if len(tr) else tr
    poles = place(inside(S['sign']), road, ci); texts = {}; pn, pt, pa, ps = [], [], [], []
    for x, y, sup, plates in poles:
        pn.append(len(plates)); ps.append(sup)
        for txt, a in plates: pt.append(texts.setdefault(txt, len(texts))); pa.append(a)
    sheds = []
    for k in (hit(T['shed'], box) if T['shed'] else []):
        for p in polys(S['shed'][k]):
            c = shapely.get_coordinates(shapely.simplify(p.exterior, .3)); ccw = shapely.is_ccw(p.exterior)
            for a, b in zip(c[:-1], c[1:]):
                l = math.hypot(*(b - a))
                if l < 4 or not (x0 <= (a[0] + b[0]) / 2 < x0 + SIZE and y0 <= (a[1] + b[1]) / 2 < y0 + SIZE): continue
                n = np.array([b[1] - a[1], a[0] - b[0]]) / l * (1 if ccw else -1); m = (a + b) / 2; d = shapely.distance(road, shapely.Point(*(m + n * .5)))
                if .8 < d < 11 and road.intersects(shapely.LineString([m + n * .5, m + n * (d + 3)])): sheds.append((*a, *b) if ccw else (*b, *a))
    if not kinds and not PT and not len(tr) and not poles: return key, None
    P = np.array(PT, float).reshape(-1, 4); W = np.array(W, float).reshape(-1, 10); B = np.array(sheds, float).reshape(-1, 4); f = np.packbits(np.array(F, np.uint8), bitorder='little').tobytes(); tp = S['tree'][tr]
    out = [nums([1, len(kinds), len(W), len(P), len(tr), len(poles), len(pt), len(texts), len(B)]), u8(kinds), nums(rc), nums(rl), zz(X), zz(Y), f,
        zz(q(W[:, 0], x0)), zz(q(W[:, 1], y0)), u8(np.round(W[:, 2] / (2 * math.pi) * 256).astype(int) % 256), u8(W[:, 3] / 2), u8(W[:, 4]), u8(W[:, 5]), u8(W[:, 6]), u8(W[:, 7]), u8(W[:, 8]), u8(W[:, 9]),
        u8(P[:, 0]), zz(q(P[:, 1], x0)), zz(q(P[:, 2], y0)), u8(P[:, 3]), u8(S['treea'][tr][:, 0]), u8(S['treea'][tr][:, 1]), zz(q(tp[:, 0], x0)), zz(q(tp[:, 1], y0)),
        zz(q([p[0] for p in poles], x0)), zz(q([p[1] for p in poles], y0)), u8(ps), u8(pn), nums(pt), u8(pa), '\n'.join(texts).encode(), *(zz(q(B[:, k], [x0, y0][k & 1])) for k in range(4))]
    o = bytearray()
    for b in out: varint(len(b), o); o += b
    return key, gzip.compress(bytes(o), 9, mtime=0), len(kinds), len(P), len(tr), len(poles), len(sheds)
def place(idx, road, ways):
    """Moves sign orders from the street's middle to the pole at the kerb: block signs straight across to their side, corner signs to their quadrant."""
    if not len(idx) or road.is_empty: return []
    K = shapely.boundary(shapely.MultiPolygon(polys(road))); shapely.prepare(K); L = [max(shapely.get_parts(S['ways'][k]), key=lambda v: v.length) for k in ways]; tr = STRtree(L) if L else None; H = {}; prev = None
    for i in idx:
        r, (x, y) = S['signa'][i], S['sign'][i]; p = shapely.Point(x, y); s = r.get('side_of_street'); e = g = None
        if s in V and tr is not None:
            l = L[tr.nearest(p)]; t = l.project(p); c = l.interpolate(t); a, b = l.interpolate(max(0, t - 1)), l.interpolate(min(l.length, t + 1)); m = math.hypot(b.x - a.x, b.y - a.y) or 1; g = rot(V[s]); n = (-(b.y - a.y) / m, (b.x - a.x) / m)
            if n[0] * g[0] + n[1] * g[1] < 0: n = (-n[0], -n[1])
            w = shapely.get_coordinates(K.intersection(shapely.LineString([(c.x + n[0] * .5, c.y + n[1] * .5), (c.x + n[0] * 22, c.y + n[1] * 22)])))
            if len(w): z = max(w, key=lambda v: (v[0] - c.x) * n[0] + (v[1] - c.y) * n[1]); e = (z[0] + n[0] * .45, z[1] + n[1] * .45); g = n
        elif s not in V:
            c = r.get('sign_location') or ''; h = None
            if c.endswith(' C') and '/' in c and c[0] in V and c[2] in V: h = (V[c[0]][0] + V[c[2]][0], V[c[0]][1] + V[c[2]][1])
            elif c[:1] in V and c[2:3] in V and 'SD' in c: h = (V[c[0]][0] * 1.6 + V[c[2]][0], V[c[0]][1] * 1.6 + V[c[2]][1])
            if h:
                g = rot(h); m = math.hypot(*g) or 1; g = (g[0] / m, g[1] / m); f = K.intersection(p.buffer(26))
                if not f.is_empty:
                    Q = shapely.get_coordinates(shapely.segmentize(f, 1.)); d = Q - [x, y]; u = d @ np.array(g); w = np.abs(d @ np.array([-g[1], g[0]])); k = np.argmin(np.where(u > .5, np.hypot(d[:, 0], d[:, 1]) + w * 2.2, 1e9))
                    if u[k] > .5: e = tuple(Q[k] + np.array(g) * .6)
        if e is None or road.contains(shapely.Point(*e)): continue
        # which way the plate looks: as ordered, else at the road (parking rules), else along the street
        fd = [LONG[w] for w in (r.get('facing_direction') or '').split() if w in LONG]; v = rot((sum(V[q][0] for q in fd), sum(V[q][1] for q in fd))) if fd else (-g[0], -g[1]); ang = int(round(math.atan2(v[1], v[0]) / (2 * math.pi) * 256)) % 256
        ad = r.get('arrow_direction'); arrow = LONG.get(ad, '') if ad else ''; w, h = size(r['sign_size'])
        if arrow: a = rot(V[arrow]); cr = v[0] * a[1] - v[1] * a[0]; arrow = 'R' if cr > .3 else 'L' if cr < -.3 else 'U'     # as seen by somebody who looks at the plate
        key = (round(e[0] / .9), round(e[1] / .9)); o = H.setdefault(key, [e[0], e[1], 0, []]); sup = SUP.get(r.get('support'), 0); o[2] = max(o[2], sup) if sup != 1 or not o[2] else o[2]
        d = words(r.get('sign_description'));
        if r.get('sign_code', '').startswith('PS') and not arrow and '-->' in d: arrow = 'R'
        txt = f"{r.get('sign_code', '')}|{w}|{h}|{arrow}|{d}"
        if len(o[3]) < 9 and (txt, ang) not in o[3]: o[3].append((txt, ang))
    return [tuple(v) for v in H.values()]

def main():
    load()
    for k in ('road', 'paint', 'grate', 'plaza', 'ways', 'bike', 'bus', 'rate', 'shed'): S.setdefault('T', {})[k] = STRtree(S[k]) if len(S[k]) else None
    S['T']['ramp'] = STRtree(shapely.points(S['ramp'])) if len(S['ramp']) else None
    keys = set(); b = shapely.bounds(S['road'])
    for x0, y0, x1, y1 in b:
        for tx in range(int((OX + x0 * MPM) * N), int((OX + x1 * MPM) * N) + 1):
            for ty in range(int((OY - y1 * MPM) * N), int((OY - y0 * MPM) * N) + 1): keys.add((tx, ty))
    if BOX: a = (int(mx(BOX[0]) * N), int(my(BOX[3]) * N), int(mx(BOX[2]) * N), int(my(BOX[1]) * N)); keys = {k for k in keys if a[0] <= k[0] <= a[2] and a[1] <= k[1] <= a[3]}
    os.makedirs(TILES, exist_ok=True); bad = []; keys = sorted(keys); log(len(keys), 'tiles'); out = {}; tot = np.zeros(5, int)
    with mp.get_context('fork').Pool(int(os.environ.get('JOBS', 3))) as pool:
        for i, r in enumerate(pool.imap_unordered(safe, keys, 4)):
            if len(r) > 2 and isinstance(r[2], str): bad.append(r[0])
            elif r[1]: out[r[0]] = r[1]; tot += r[2:]
            if i % 200 == 199: log(i + 1, f'{sum(map(len, out.values())) / 1e6:.1f} MB')
    if bad: log(len(bad), 'tiles FAILED, nothing written:', bad[:20]); sys.exit(1)
    dst = OUT if not BOX else os.environ.get('OUT', '/tmp/streets.pmtiles')
    with open(dst + '.t', 'wb') as f:
        w = Writer(f)
        for (tx, ty) in sorted(out, key=lambda k: zxy_to_tileid(Z, *k)): w.write_tile(zxy_to_tileid(Z, tx, ty), out[(tx, ty)])
        w.finalize(dict(tile_type=TileType.UNKNOWN, tile_compression=Compression.GZIP, min_zoom=Z, max_zoom=Z, min_lon_e7=int(-74.27e7), min_lat_e7=int(40.49e7), max_lon_e7=int(-73.68e7), max_lat_e7=int(40.93e7), center_zoom=Z, center_lon_e7=int(-73.98e7), center_lat_e7=int(40.74e7)), dict(credit='Street data: NYC Open Data (OTI, DOT, DEP, DSNY, NYC Parks, DOB)', species=SPECIES))
    os.replace(dst + '.t', dst); z = [len(v) for v in out.values()]; log(f'{len(out)} tiles, {os.path.getsize(dst) / 1e6:.1f} MB, mean {np.mean(z) / 1e3:.0f} KB, largest {max(z) / 1e3:.0f} KB; polygons, points, trees, poles, shed fronts:', tot.tolist())
if __name__ == '__main__': main()
