"""Shared by the solids baker (8_solids.py): the local frame, the cached city lists, small numbers packed into bytes, plane geometry."""
import gzip, json, math, os, pickle, re, time
import numpy as np, shapely
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(f'{HERE}/../..'); IN = f'{ROOT}/.cache/nyc/'; OWN = f'{ROOT}/.cache/solids/'; MAP = f'{ROOT}/public/data/map/'; t0 = time.time()
def log(*a): print(f'[{time.time() - t0:5.0f}s]', *a, flush=True)
# frame: identical to src/geo.js and 7_streets.py
R = 40075016.68557849; LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (R * math.cos(math.radians(LAT0))); mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))) / 360
OX, OY = mx(LNG0), float(my(LAT0)); Z, N, EXT = 15, 2 ** 15, 32768; SIZE = 1 / N / MPM; U = SIZE / EXT; CH = 8; CS = SIZE / CH
DATUM = (.12, -.92)      # the footprints are published 0.92 m too far north, 0.12 m too far west
FT = .3048
def loc(c): return np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM])
def lnglat(x, y): X = OX + np.asarray(x) * MPM; Y = OY - np.asarray(y) * MPM; return X * 360 - 180, 360 / math.pi * np.arctan(np.exp((180 - Y * 360) * math.pi / 180)) - 90
def corner(tx, ty): return (tx / N - OX) / MPM, -((ty + 1) / N - OY) / MPM      # south-west corner of a tile, metres
def tile_of(x, y): return np.floor((OX + np.asarray(x) * MPM) * N).astype(np.int64), np.floor((OY - np.asarray(y) * MPM) * N).astype(np.int64)

def rows(name, own=False):
    p = f'{OWN if own else IN}{name}.jsonl.gz'
    if not os.path.exists(p): log('MISSING', name); return
    for l in gzip.open(p, 'rt'): yield json.loads(l)
def kept(name, make, *src):
    """parsed data is kept next to the downloads until a source or this folder's code for it changes (the version is part of the name)"""
    f = f'{OWN}{name}.pkl'
    if os.path.exists(f) and all(not os.path.exists(s) or os.path.getmtime(f) > os.path.getmtime(s) for s in src): return pickle.load(open(f, 'rb'))
    v = make(); os.makedirs(OWN, exist_ok=True)
    with open(f + f'.{os.getpid()}', 'wb') as o: pickle.dump(v, o, 4)
    os.replace(f + f'.{os.getpid()}', f); return v
def put(f, v):
    """records of a tile, packed: 0.3 GB for the whole city instead of 1.3"""
    with open(f + '.t', 'wb') as o: o.write(gzip.compress(pickle.dumps(v, 4), 1))
    os.replace(f + '.t', f)
def take(f): d = open(f, 'rb').read(); return pickle.loads(gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d)
def num(v, d=0.):
    try: return float(v)
    except (TypeError, ValueError): return d
def ident(v):                       # "1009529.0" and "1009529" are the same building, "4087790057.00000000" the same lot as without the zeros
    try: return int(float(v))
    except (TypeError, ValueError): return 0

# ------------------------------------------------------------------ bytes
def vi(v):
    o = bytearray(); v = int(v); assert v >= 0, v
    while v > 127: o.append(v & 127 | 128); v >>= 7
    o.append(v); return bytes(o)
zz = lambda v: vi((int(v) << 1) ^ (int(v) >> 63))
def vs(L):
    o = bytearray()
    for v in L:
        v = int(v)
        while v > 127: o.append(v & 127 | 128); v >>= 7
        o.append(v)
    return bytes(o)
def zs(L): return vs((int(v) << 1) ^ (int(v) >> 63) for v in L)
delta = lambda L: [int(b) - int(a) for a, b in zip([0, *L[:-1]], L)]
u8 = lambda L: bytes(max(0, min(255, int(v))) for v in L)

# ------------------------------------------------------------------ plane geometry
def ahead(r): return np.concatenate([r[1:], r[:1]])      # np.roll(r, -1, 0), five times as fast on a dozen corners
def area(r): x, y = r[:, 0], r[:, 1]; return .5 * float(np.dot(x, ahead(y)) - np.dot(ahead(x), y))
def inner(R):
    """a point that surely lies inside: middle of the widest run on 7 scan lines (same rule as the browser's cut mask)"""
    r = R[0]; y0, y1 = r[:, 1].min().item(), r[:, 1].max().item(); best = (0, r[0, 0], r[0, 1]); L = [q.tolist() for q in R]      # plain numbers: most outlines have a dozen corners, too few for numpy to pay
    for k in range(1, 8):
        y = y0 + (y1 - y0) * k / 8 + 1e-4; X = []
        for q in L:
            a = q[-1]
            for b in q:
                if (b[1] > y) != (a[1] > y): X.append((a[0] - b[0]) * (y - b[1]) / (a[1] - b[1]) + b[0])
                a = b
        X.sort()
        for a, b in zip(X[::2], X[1::2]):
            if b - a > best[0]: best = (b - a, (a + b) / 2, y)
    return best[1], best[2]
def polygon(R): return shapely.Polygon(R[0], R[1:])
def seed(*a):
    """steady pseudo-random number 0..1 from whole numbers: the same building gets the same answer on every machine and in every tile"""
    h = 2166136261
    for v in a:
        for b in (int(v) & 0xffffffff).to_bytes(4, 'little'): h = ((h ^ b) * 16777619) & 0xffffffff
    h ^= h >> 15; h = h * 0x2c1b3c6d & 0xffffffff; h ^= h >> 12; h = h * 0x297a2d39 & 0xffffffff; h ^= h >> 15; return h / 2 ** 32
def pick(mix, s):
    s *= sum(p for _, p in mix)
    for t, p in mix:
        s -= p
        if s < 0: return t
    return mix[-1][0]

# ------------------------------------------------------------------ official footprints, once for the whole city, sorted by tile
SKIP = {'1001', '1003', '1005', '1006', '2110'}      # canopies, placeholders, tents, cantilevers and sky bridges hang in the air: the old city keeps showing them
class Feet:
    """b = one record per building, xy = all corners (metres, moved by the datum), r = first corner of each ring, f = first ring of each building; outer ring counter-clockwise, holes clockwise, no repeated last point"""
    def __init__(s, d): s.b, s.xy, s.r, s.f, s.at = d['b'], d['xy'], d['r'], d['f'], {(x, y): (a, b) for x, y, a, b in d['tiles'].tolist()}
    def rings(s, i): return [s.xy[s.r[k]:s.r[k + 1]].astype(float) for k in range(s.f[i], s.f[i + 1])]
    def of(s, tx, ty): a, b = s.at.get((tx, ty), (0, 0)); return range(a, b)
    def near(s, tx, ty, m):
        """indices of all buildings whose box comes within m metres of the tile"""
        x, y = corner(tx, ty); o = []; b = s.b
        for q in range(tx - 1, tx + 2):
            for w in range(ty - 1, ty + 2):
                i = np.arange(*s.at.get((q, w), (0, 0))); o.append(i[(b['x1'][i] > x - m) & (b['x0'][i] < x + SIZE + m) & (b['y1'][i] > y - m) & (b['y0'][i] < y + SIZE + m)])
        return np.concatenate(o)
def footprints():
    f = f'{OWN}feet'; names = ('b', 'xy', 'r', 'f', 'tiles')
    if not all(os.path.exists(f'{f}-{n}.npy') for n in names): _footprints(f)
    return Feet({n: np.load(f'{f}-{n}.npy', mmap_mode='r') for n in names})
def _footprints(f):
    BT = [('bin', 'i4'), ('bbl', 'i8'), ('year', 'i2'), ('fc', 'i2'), ('h', 'f4'), ('gz', 'f4'), ('area', 'f4'), ('cx', 'f4'), ('cy', 'f4'), ('x0', 'f4'), ('y0', 'f4'), ('x1', 'f4'), ('y1', 'f4'), ('tx', 'i4'), ('ty', 'i4')]
    B, XY, RL, NR = [], [], [], []; G, A = [], []
    def flush():
        if not G: return
        g = shapely.from_geojson(G); g = shapely.transform(shapely.force_2d(g), lambda c: loc(c) + DATUM); bad = ~shapely.is_valid(g); g[bad] = shapely.make_valid(g[bad])
        p, i = shapely.get_parts(g, return_index=True); k = (shapely.get_type_id(p) == 3) & (shapely.area(p) > 4)
        for q in np.flatnonzero(shapely.get_type_id(p) == 6):      # a repaired outline may hold a collection inside
            for s in shapely.get_parts(p[q]): p = np.append(p, s); i = np.append(i, i[q]); k = np.append(k, s.geom_type == 'Polygon' and s.area > 4)
        p, i = p[k], i[k]; s = shapely.simplify(p, .05); ok = shapely.is_valid(s) & (shapely.get_type_id(s) == 3) & ~shapely.is_empty(s); p = np.where(ok, s, p); p = shapely.orient_polygons(p, exterior_cw=False)
        for g_, q in zip(p, i):
            R_ = [shapely.get_coordinates(r)[:-1] for r in [g_.exterior, *[h for h in g_.interiors if shapely.Polygon(h).area > .5]]]; c = R_[0].mean(0); x0, y0, x1, y1 = g_.bounds; tx, ty = tile_of(*c); a = A[q]
            B.append((*a, g_.area, *c, x0, y0, x1, y1, tx, ty)); NR.append(len(R_)); RL.extend(map(len, R_)); XY.append(np.concatenate(R_).astype('f4'))
        G.clear(); A.clear()
    for l in gzip.open(f'{IN}footprints.jsonl.gz', 'rt'):
        r = json.loads(l); g = r.get('the_geom')
        if not g or r.get('feature_code') in SKIP: continue
        G.append(json.dumps(g)); A.append((ident(r.get('bin')), ident(r.get('mappluto_bbl') or r.get('base_bbl')), int(num(r.get('construction_year'))), int(num(r.get('feature_code'))), num(r.get('height_roof')) * FT, num(r.get('ground_elevation')) * FT))
        if len(G) >= 20000: flush(); log('footprints', len(B)) if len(B) % 200000 < 20000 else None
    flush(); b = np.array(B, BT); rl = np.array(RL); f0 = np.concatenate([[0], np.cumsum(NR)]); r0 = np.concatenate([[0], np.cumsum(rl)]); xy = np.concatenate(XY); del B, XY
    # sort by tile, inside a tile by chunk (row by row from the south-west), then by x: the order of the finished tile
    X, Y = corner(b['tx'].astype(float), b['ty'].astype(float)); ch = np.clip(((b['cy'] - Y) / CS).astype(int), 0, 7) * 8 + np.clip(((b['cx'] - X) / CS).astype(int), 0, 7); o = np.lexsort((b['bin'], b['cx'], ch, b['ty'], b['tx']))
    ro = np.concatenate([np.arange(f0[i], f0[i + 1]) for i in o]); vo = np.concatenate([np.arange(r0[k], r0[k + 1]) for k in ro]); nr = np.diff(f0)[o]; b = b[o]
    t = np.flatnonzero(np.r_[True, (np.diff(b['tx']) != 0) | (np.diff(b['ty']) != 0), True]); T = np.array([(b['tx'][a], b['ty'][a], a, z) for a, z in zip(t[:-1], t[1:])], 'i8')
    os.makedirs(OWN, exist_ok=True)
    for n, v in (('b', b), ('xy', xy[vo]), ('r', np.concatenate([[0], np.cumsum(rl[ro])])), ('f', np.concatenate([[0], np.cumsum(nr)])), ('tiles', T)): np.save(f'{f}-{n}.t.npy', v); os.replace(f'{f}-{n}.t.npy', f'{f}-{n}.npy')
    log('footprints', len(b), 'tiles', len(T))
