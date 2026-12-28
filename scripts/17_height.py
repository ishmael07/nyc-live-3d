#!/usr/bin/env python3
"""NYC map pipeline, step 17: how high the ground lies, in metres over the sea (NAVD88), for the walk mode's hills (src/height.js).

  public/data/map/height.pmtiles    one tile per z15 street tile: 193 x 193 points of 4.82 m (and one more all round) in steps of 2 cm, and the retaining walls and step streets of the square
  public/data/map/height-far.bin    1024 x 1024 points of 48.2 m for the whole region (gzip)
  public/data/map/feet.pmtiles      for every house of solids-*.pmtiles, in the order of its records: ground at the door, lowest and highest ground round it, floor over ground, cellar

Source: the bare ground of New York from the lidar flight of 2010 (NYC Open Data dpc8-z3jc, 1 foot cells, 98.8 GB). Its overview file holds the same grid at 8 feet = 2.44 m, one picked cell of 64: that is what is read here.
Round the city: Terrain Tiles (USGS 3DEP). The city's lists (roads, sidewalks, houses, centre lines, spot heights, grades) as fetched by 6_city_data.py.

  python3 scripts/17_height.py --work <folder outside the repository, 3 GB free> [--nyc .cache/nyc] [--levels public/data/walk/levels.bin] [step ...]
Steps, in order: fetch unpack shapes bridges ground far tiles feet. Each leaves its result in the work folder and goes on where it stopped; without a name all run that are not done. level puts the courts level (17_height_level.mjs) and the sidewalks (17_height_walks.mjs) and runs after tiles; feet_ then follows with the houses. border mends the ground beyond the city line (it writes level.json, level puts it in); after it come the streets beside trenches, sunken highways and ramps (17_height_cuts.mjs, level, feet_) and the roads that lie on the new ground (18_decks_ground.mjs). feet alone is enough after the houses were baked anew; without the work folder it reads the heights as they are shipped.
"""
import argparse, collections, gzip, io, json, math, os, re, struct, sys, time, urllib.parse, urllib.request, zlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(f'{HERE}/..'); MAP = f'{ROOT}/public/data/map/'
P = argparse.ArgumentParser(); P.add_argument('--work', required=True); P.add_argument('--nyc', default=f'{ROOT}/.cache/nyc'); P.add_argument('--levels', default=f'{ROOT}/public/data/walk/levels.bin'); P.add_argument('--again', action='store_true'); P.add_argument('--only', default=''); P.add_argument('step', nargs='*'); A = P.parse_args()
W = A.work.rstrip('/') + '/'; os.makedirs(W, exist_ok=True); t0 = time.time()
def log(*a): print(f'[{time.time() - t0:5.0f}s]', *a, flush=True)
# ------------------------------------------------------------------ frame: identical to src/geo.js and src/walk/tile.js
R = 40075016.68557849; LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (R * math.cos(math.radians(LAT0))); mx = lambda g: (180 + g) / 360
my = lambda a: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + a * math.pi / 360))) / 360
OX, OY = mx(LNG0), float(my(LAT0)); Z, N = 15, 2 ** 15; SIZE = 1 / N / MPM; KERB = .15
def loc(c): c = np.asarray(c, float); return np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM])
def lnglat(x, y): X = OX + np.asarray(x) * MPM; Y = OY - np.asarray(y) * MPM; return X * 360 - 180, 360 / math.pi * np.arctan(np.exp((180 - Y * 360) * math.pi / 180)) - 90
def corner(tx, ty): return (tx / N - OX) / MPM, -((ty + 1) / N - OY) / MPM      # south-west corner of a tile
# the city: tiles 9624..9676 x 12294..12346. The working grid has 384 steps of 2.41 m per tile, the shipped one 192 of 4.82 m
TX0, TX1, TY0, TY1 = 9624, 9676, 12294, 12346; NX, NY = TX1 - TX0 + 1, TY1 - TY0 + 1; F = 384; CELL = SIZE / F; X0, Y0 = corner(TX0, TY1)
FN = 1024; FAR = SIZE / 19.2; XF, YF = X0 - SIZE / 6, Y0 - SIZE / 6      # the far grid: a third of a tile wider than the city's 53
def tiles(): return [(x, y) for y in range(TY0, TY1 + 1) for x in range(TX0, TX1 + 1)]
UA = {'User-Agent': 'open-data-download/1'}
def get(url, a=None, b=None):
    for k in range(7):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **({} if a is None else {'Range': f'bytes={a}-{b}'})}), timeout=120).read()
            if a is None or len(d) == b - a + 1: return d
        except Exception as e: print('   again:', str(e)[:100], flush=True)
        time.sleep(2 * 2 ** k)
    raise SystemExit(f'gave up on {url[:120]}')
def keep(name, data):
    with open(W + name + '.t', 'wb') as f: f.write(data)
    os.replace(W + name + '.t', W + name)
def grid(name, dtype, shape, new=False):
    """a big array on disk; pieces that nobody writes take no room"""
    f = W + name
    if new and not os.path.exists(f): np.memmap(f, dtype, 'w+', shape=shape)
    return np.memmap(f, dtype, 'r+' if new else 'r', shape=shape)
def rows(name):
    for l in gzip.open(f'{A.nyc}/{name}.jsonl.gz', 'rt'): yield json.loads(l)

# ------------------------------------------------------------------ fetch: the overview inside the city's archive, the region round it, the lists of walls and step streets
DEM = 'https://sa-static-customer-assets-us-east-1-fedramp-prod.s3.amazonaws.com/data.cityofnewyork.us/NYC_DEM_1ft_Float_2.zip'; AT, LONG, PIECE = 26018991190, 612566998, 16 << 20   # where DEM_LiDAR_1ft_2010_Improved_NYC.rrd begins in the zip, its packed length
FZ = 13
def fetch():
    os.makedirs(W + 'raw', exist_ok=True)
    if not os.path.exists(W + 'dem8.npy'):
        n, e = struct.unpack('<HH', get(DEM, AT, AT + 29)[26:30]); s = AT + 30 + n + e
        for i in range((LONG + PIECE - 1) // PIECE):
            if not os.path.exists(f'{W}raw/p{i:03d}'): keep(f'raw/p{i:03d}', get(DEM, s + i * PIECE, min(s + (i + 1) * PIECE, s + LONG) - 1))
    for name, ident in (('walls', 's2pi-ccum'), ('stairs', 'u9au-h79y')):
        if not os.path.exists(W + name + '.json'): keep(name + '.json', get(f'https://data.cityofnewyork.us/resource/{ident}.json?$limit=20000'))
    if not os.path.exists(W + 'region.npy'):
        from PIL import Image
        n = 2 ** FZ; a, b, c, d = 2405, 2420, 3071, 3088; H = np.zeros(((d - c + 1) * 256, (b - a + 1) * 256), np.float32)
        for y in range(c, d + 1):
            for x in range(a, b + 1):
                f = f'raw/r{x}-{y}.png'
                if not os.path.exists(W + f): keep(f, get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{FZ}/{x}/{y}.png'))
                q = np.asarray(Image.open(W + f).convert('RGB')).astype(np.float32); H[(y - c) * 256:(y - c + 1) * 256, (x - a) * 256:(x - a + 1) * 256] = q[..., 0] * 256 + q[..., 1] + q[..., 2] / 256 - 32768
        H[H < -8] = 0; np.save(W + 'region.npy', H); json.dump([a, c], open(W + 'region.json', 'w'))
        for f in os.listdir(W + 'raw'):
            if f[0] == 'r': os.remove(W + 'raw/' + f)
    log('fetched')

# ------------------------------------------------------------------ unpack: level _ss_8_ of the overview (HFA, blocks of 512 x 512) as whole half centimetres; -32768 = nothing
DW, DH, FT = 19762, 19512, .3048006; DX, DY = 910719.3, 275160.675   # columns, rows, US survey foot, the grid's north-west corner in feet (State Plane)
def unpack():
    if os.path.exists(W + 'dem8.npy'): return
    import mmap
    if not os.path.exists(W + 'raw/rrd'):
        z = zlib.decompressobj(-15)
        with open(W + 'raw/rrd.t', 'wb') as o:
            for i in range((LONG + PIECE - 1) // PIECE): o.write(z.decompress(open(f'{W}raw/p{i:03d}', 'rb').read()))
            o.write(z.flush())
        os.replace(W + 'raw/rrd.t', W + 'raw/rrd')
        for i in range((LONG + PIECE - 1) // PIECE): os.remove(f'{W}raw/p{i:03d}')
    f = open(W + 'raw/rrd', 'rb'); b = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ); B = 512; w, h = struct.unpack('<ii', b[1126:1134]); assert (w, h) == (DW, DH), 'another overview file'
    n, at = struct.unpack('<iI', b[5238:5246]); nx = (DW + B - 1) // B; out = np.lib.format.open_memmap(W + 'dem8.t', mode='w+', dtype='<i2', shape=(DH, DW))
    for i in range(n):
        _, o, s, ok, packed = struct.unpack('<hIihh', b[at + i * 14:at + i * 14 + 14]); y, x = i // nx * B, i % nx * B; h, w = min(B, DH - y), min(B, DW - x)
        if packed:
            lo, runs, body, bits = struct.unpack('<iiib', b[o:o + 13])
            def values(q, k):
                r = {0: lambda: np.zeros(k, np.uint32), 1: lambda: np.unpackbits(np.frombuffer(b, np.uint8, (k + 7) // 8, q), bitorder='little')[:k], 8: lambda: np.frombuffer(b, np.uint8, k, q), 16: lambda: np.frombuffer(b, '>u2', k, q), 32: lambda: np.frombuffer(b, '>u4', k, q)}[bits]()
                return (r.astype(np.uint32) + np.uint32(lo & 0xffffffff)).astype('<u4').view('<f4')
            if runs == -1: a = values(o + 13, B * B)
            else:
                c = b[o + 13:o + body]; k = 0; L = []
                while len(L) < runs:
                    e = c[k] >> 6; t = c[k] & 63
                    for j in range(1, e + 1): t = t << 8 | c[k + j]
                    L.append(t); k += e + 1
                a = np.repeat(values(o + body, runs), L)
        else: a = np.frombuffer(b, '<f4', B * B, o)
        a = a.reshape(B, B)[:h, :w] * FT; ok = np.isfinite(a) & (a > -60) & (a < 160); out[y:y + h, x:x + w] = np.where(ok, np.round(np.where(ok, a, 0) * 200), -32768)
    out.flush(); os.replace(W + 'dem8.t', W + 'dem8.npy'); os.remove(W + 'raw/rrd'); log('unpacked', DW, 'x', DH, 'cells of', round(8 * FT, 3), 'm')
_dem = _proj = None
def raw(x, y):
    """height of the city's own grid at places of our frame, metres; nan where it has none. The overview keeps the last of every eight cells, so its points lie 3.5 feet south-east of the middle of theirs (measured against 40,000 spot heights on slopes)"""
    global _dem, _proj
    if _dem is None:
        from pyproj import Transformer
        _dem = np.load(W + 'dem8.npy', mmap_mode='r'); _proj = Transformer.from_crs(4326, 2263, always_xy=True)
    E, S = _proj.transform(*lnglat(x, y)); c = (np.asarray(E) - DX - 7.5) / 8; r = (DY - np.asarray(S) - 7.5) / 8; i = np.floor(c).astype(int); j = np.floor(r).astype(int); ok = (i >= 0) & (j >= 0) & (i < DW - 1) & (j < DH - 1); i = np.where(ok, i, 0); j = np.where(ok, j, 0); u, v = c - i, r - j
    j0, j1, i0, i1 = j.min(), j.max() + 2, i.min(), i.max() + 2
    if (j1 - j0) * (i1 - i0) < 4e6: D = np.asarray(_dem[j0:j1, i0:i1]); g = lambda b, a: D[b - j0, a - i0]
    else: g = lambda b, a: _dem[b, a]
    a, b, c, d = (g(j, i), g(j, i + 1), g(j + 1, i), g(j + 1, i + 1)); no = ~ok | ((a == 0) & (b == 0) & (c == 0) & (d == 0)) | (np.minimum(np.minimum(a, b), np.minimum(c, d)) == -32768)
    return np.where(no, np.nan, ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v) / 200)
_reg = None
def region(x, y):
    """height round the city, from the tiles of 14.5 m"""
    global _reg
    if _reg is None: _reg = (np.load(W + 'region.npy', mmap_mode='r'), *json.load(open(W + 'region.json')))
    H, a, b = _reg; n = 2 ** FZ * 256; c = np.clip((OX + np.asarray(x) * MPM) * n - a * 256 - .5, 0, H.shape[1] - 1.001); r = np.clip((OY - np.asarray(y) * MPM) * n - b * 256 - .5, 0, H.shape[0] - 1.001); i, j = c.astype(int), r.astype(int); u, v = c - i, r - j
    return (H[j, i] * (1 - u) + H[j, i + 1] * u) * (1 - v) + (H[j + 1, i] * (1 - u) + H[j + 1, i + 1] * u) * v

# ------------------------------------------------------------------ shapes: what lies on the ground, as rings in our frame
def pack(name, polys, extra=None):
    """polys: lists of rings (n x 2), the first one the outline"""
    xy, rn, pn, bb = [], [], [], []
    for p in polys:
        pn.append(len(p)); bb.append([*p[0].min(0), *p[0].max(0)])
        for r in p: rn.append(len(r)); xy.append(r)
    np.savez(W + name + '.t.npz', xy=np.concatenate(xy).astype(np.float32), r=np.r_[0, np.cumsum(rn)], p=np.r_[0, np.cumsum(pn)], bb=np.array(bb, np.float32), **(extra or {})); os.replace(W + name + '.t.npz', W + name + '.npz'); log(name, len(pn))
class Shapes:
    def __init__(s, name): z = np.load(W + name + '.npz'); s.d = {k: z[k] for k in z.files}
    def near(s, x0, y0, x1, y1): b = s.d['bb']; return np.flatnonzero((b[:, 2] > x0) & (b[:, 0] < x1) & (b[:, 3] > y0) & (b[:, 1] < y1))
    def rings(s, i): d = s.d; return [d['xy'][d['r'][k]:d['r'][k + 1]] for k in range(d['p'][i], d['p'][i + 1])]
def paint(polys, x0, y0, n, cell=None):
    """polygons -> n x n cells, row 0 in the south; point k is at x0 + k * cell"""
    from PIL import Image, ImageDraw
    c = cell or CELL; im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
    for p in polys:
        q = [((r - (x0, y0)) / c) for r in p]; q0 = q[0]
        if len(q) == 1:
            if len(q0) > 2: d.polygon([*map(tuple, q0.tolist())], fill=1)
            continue
        a, b = np.floor(np.maximum(q0.min(0), -4)).astype(int), np.ceil(np.minimum(q0.max(0), n + 4)).astype(int); w, h = np.maximum(b - a + 1, 1); t = Image.new('L', (int(w), int(h))); e = ImageDraw.Draw(t)
        for k, r in enumerate(q):
            if len(r) > 2: e.polygon([*map(tuple, (r - a).tolist())], fill=0 if k else 1)
        im.paste(1, (int(a[0]), int(a[1])), t.point(lambda v: v * 255))
    return np.asarray(im)
def polygons(g):
    if not g: return
    for p in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']] if g['type'] == 'Polygon' else []:
        r = [loc(np.array(q, float)[:, :2]) for q in p if len(q) > 3]
        if r: yield r
def lines(g):
    if not g: return
    for p in g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]:
        if len(p) > 1: yield loc(np.array(p, float)[:, :2])
def solid_files():
    """The files the houses lie in: a borough can have one of its own."""
    return [f['url'] for f in json.load(open(MAP + 'solids.json'))['files']]
class Pieces:
    """a PMTiles file read tile by tile"""
    def __init__(s, f): from pmtiles.reader import Reader, MmapSource; s.r = Reader(MmapSource(open(f, 'rb')))
    def get(s, x, y): d = s.r.get(Z, x, y); return gzip.decompress(d) if d and d[:2] == b'\x1f\x8b' else d
def vector(d, want):
    """the few layers we need of a vector tile: (layer, properties, kind of shape, rings in 0..1 with y down)"""
    def var(b, p):
        r = s = 0
        while True:
            c = b[p]; p += 1; r |= (c & 127) << s; s += 7
            if c < 128: return r, p
    def fields(b):
        p = 0
        while p < len(b):
            k, p = var(b, p); t = k & 7
            if t == 0: v, p = var(b, p)
            elif t == 2: l, p = var(b, p); v = b[p:p + l]; p += l
            elif t == 5: v = struct.unpack('<f', b[p:p + 4])[0]; p += 4
            else: v = struct.unpack('<d', b[p:p + 8])[0]; p += 8
            yield k >> 3, v
    def ints(b):
        o = []; p = 0
        while p < len(b): v, p = var(b, p); o.append(v)
        return o
    for f, L in fields(d):
        if f != 3: continue
        L = [*fields(L)]; name = next(v for k, v in L if k == 1).decode()
        if name not in want: continue
        keys = [v.decode() for k, v in L if k == 3]; vals = []; ext = next((v for k, v in L if k == 5), 4096)
        for k, v in L:
            if k == 4: a, q = next(fields(v)); vals.append(q.decode() if a == 1 else q)
        for k, v in L:
            if k != 2: continue
            q = dict(fields(v)); t = ints(q.get(2, b'')); pr = {keys[a]: vals[b] for a, b in zip(t[::2], t[1::2])}; g = ints(q[4]); x = y = i = 0; out = []
            while i < len(g):
                c, n = g[i] & 7, g[i] >> 3; i += 1
                if c == 7: continue
                for _ in range(n):
                    x += (g[i] >> 1) ^ -(g[i] & 1); y += (g[i + 1] >> 1) ^ -(g[i + 1] & 1); i += 2
                    if c == 1: out.append([])
                    out[-1].append((x / ext, y / ext))
            yield name, pr, q.get(3), out
def ringarea(r): x, y = r[:, 0], r[:, 1]; return .5 * float(np.dot(x, np.roll(y, -1)) - np.dot(np.roll(x, -1), y))
OWN = re.compile(r'(BROOKLYN|MANHATTAN|WILLIAMSBURG|QUEENSBORO|ED KOCH|GEORGE WASHINGTON|\bGW|VERRAZZANO|WHITESTONE|THROGS NECK|KENNEDY|RFK|TRIBOROUGH|KOSCIUSZKO|HAMILTON|HENRY HUDSON|BAYONNE|GOETHALS|OUTERBRIDGE|MARINE P\w*) .*\bBR(G|DG|IDGE)?\b|\bEXPY|\bEXPWY|(FDR|BELT|HENRY HUDSON|SHORE|CROSS ISLAND|GRAND CENTRAL|HUTCHINSON\w*( RIVER)?|MOSHOLU|JACKIE ROBINSON|BRONX RIVER|SAW MILL\w*( RIVER)?) (PKWY|DR)$')      # bridges and highways with decks of their own (src/city/spans.js, scripts/16_levels.py)
def grades():
    if not os.path.exists(W + 'grades.npy'): np.save(W + 'grades.npy', np.array([(float(r['bin']), *loc(np.array([[float(r['longitude']), float(r['latitude'])]]))[0], float(r['z_grade']) * FT, float(r['z_floor']) * FT, r.get('subgrade') == 'Y') for r in rows('grade') if r.get('bin') and r.get('longitude') and float(r.get('z_grade') or 0) and float(r.get('z_floor') or 0) and 'Successfully' in r.get('notes1', '')]))
def shapes():
    if not os.path.exists(W + 'roads.npz'): pack('roads', (p for r in rows('roadbed') if r.get('sub_code') != '350020' for p in polygons(r.get('the_geom'))))
    if not os.path.exists(W + 'walks.npz'): pack('walks', (p for r in rows('sidewalk') for p in polygons(r.get('the_geom'))))
    if not os.path.exists(W + 'water.npz'):
        B = Pieces(MAP + 'basemap.pmtiles'); wet, k, pier = [], [], []
        for tx, ty in tiles():
            d = B.get(tx, ty)
            if not d: continue
            x0, y0 = corner(tx, ty)
            for name, pr, t, rings in vector(d, ('water', 'land')):
                if t != 3 or name == 'land' and pr.get('k') != 'pier': continue
                poly = []      # outlines run one way, holes the other
                for r in rings:
                    r = np.array(r) * (SIZE, -SIZE) + (x0, y0 + SIZE)
                    if len(r) < 3: continue
                    if poly and ringarea(r) * ringarea(poly[0]) < 0: poly.append(r); continue
                    if poly: (wet if name == 'water' else pier).append(poly); k += [pr.get('k')] if name == 'water' else []
                    poly = [r]
                if poly: (wet if name == 'water' else pier).append(poly); k += [pr.get('k')] if name == 'water' else []
        pack('water', wet, dict(k=np.array([{'salt': 0, 'fresh': 1}.get(q, 2) for q in k], np.uint8))); pack('piers', pier)
    if not os.path.exists(W + 'spots.npy'): np.save(W + 'spots.npy', np.array([(*loc(np.array([r['the_geom']['coordinates'][:2]]))[0], float(r['elevation']) * FT) for r in rows('height') if r.get('the_geom') and float(r.get('elevation') or 0)]))
    grades()
    if not os.path.exists(W + 'ways.json'):
        out = []
        for r in rows('centerline'):
            t = int(r.get('rw_type') or 0)
            if r.get('status', '2') != '2' or t in (4, 12, 14): continue
            for p in lines(r.get('the_geom')): out.append(dict(t=t, n=r.get('stname_label') or r.get('full_street_name') or '', a=int(r.get('from_level_code') or 13), b=int(r.get('to_level_code') or 13), w=float(re.sub(r'[^0-9.]', '', str(r.get('streetwidth') or '')) or 0) * .3048, p=np.round(p, 2).tolist()))
        keep('ways.json', json.dumps(out).encode())
    if not os.path.exists(W + 'ribbons.json'):
        o = []
        if os.path.exists(A.levels):      # roads on other levels, scripts/16_levels.py: what stands on earth between walls (2) or runs in a cut (3, 4) has its own height, the ground there is that of the surroundings
            d = open(A.levels, 'rb').read(); d = gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d; h = struct.unpack('<I', d[4:8])[0]; head = json.loads(d[8:8 + h]); p = 8 + h
            for _ in range(head['n']):
                w, n, X, Y, nb = d[p + 5] / 10, *struct.unpack('<Hii', d[p + 8:p + 18]), d[p + 19]; p += 20; z = np.frombuffer(d, '<i2', n, p) / 100; p += n * 2; q = np.frombuffer(d, '<i2', 2 * n - 2, p).reshape(-1, 2).astype(int); p += 4 * (n - 1); f = np.frombuffer(d, np.uint8, n - 1, p) & 7; p += n - 1 + 3 * nb; p += (p - h) & 1
                c = np.vstack([[X, Y], [X, Y] + np.cumsum(q, 0)]) / 20
                for i in range(n - 1):
                    if f[i] in (2, 3, 4) and max(abs(z[i]), abs(z[i + 1])) > .3: o.append([*c[i].tolist(), *c[i + 1].tolist(), w, int(f[i])])
        else: log('no file of roads on other levels: cuts and banks of highways stay in the ground')
        keep('ribbons.json', json.dumps(o).encode()); log('pieces of highway in cuts or on banks', len(o))
    log('shapes')

# ------------------------------------------------------------------ bridges: a street that crosses a cut is not on the bare ground. Its deck is drawn over the gap from edge to edge, through the spot heights on it
def chains():
    """the pieces of a street joined to long lines: points, name, which pieces are bridges"""
    L = json.load(open(W + 'ways.json')); L = [w for w in L if w['t'] in (1, 3, 5, 6, 10, 13) and not (OWN.search(w['n']) and 'PARK' not in w['n'])]; at = collections.defaultdict(list); key = lambda q: (round(q[0]), round(q[1]))
    for i, w in enumerate(L):
        for e in (0, -1): at[key(w['p'][e])].append((i, e))
    used = np.zeros(len(L), bool)
    def on(i, e):      # the piece that goes on beyond this end, and the end it begins with
        q = L[i]['p']; a, b = np.array(q[e]), np.array(q[1 if e == 0 else -2]); d = (a - b) / (np.hypot(*(a - b)) or 1); best = (.8, None)
        for j, f in at[key(q[e])]:
            if j == i or used[j]: continue
            r = L[j]['p']; c = np.array(r[1 if f == 0 else -2]) - r[f]; c = float(c @ d / (np.hypot(*c) or 1)) + (.1 if L[j]['n'] == L[i]['n'] else -.1)
            if c > best[0]: best = (c, (j, f))
        return best[1]
    for i in np.argsort([-(w['t'] in (1, 3)) for w in L], kind='stable'):
        if used[i]: continue
        used[i] = True; seq = [(int(i), 0)]      # (piece, the end it is entered at)
        for back in (0, 1):
            while len(seq) < 400:
                j, f = seq[-1] if not back else seq[0]; nx = on(j, (-1 if f == 0 else 0) if not back else f)
                if not nx: break
                used[nx[0]] = True; seq.append(nx) if not back else seq.insert(0, (nx[0], -1 if nx[1] == 0 else 0))
        pts, up, wd, nm = [], [], [], set()
        for j, f in seq:
            w = L[j]; q = w['p'] if f == 0 else w['p'][::-1]; q = q if not pts else q[1:]; pts += q; nm.add(w['n']); up += [max(w['a'], w['b'], 13.5 if w['t'] == 3 else 0)] * len(q); wd += [2.5 if w['t'] == 6 else max(w['w'], 6) / 2 + 4] * len(q)
        yield np.array(pts), L[seq[0][0]]['n'], np.array(up), np.array(wd), nm
def sorted_out(L):
    """second look at the gaps: (gap, why, verdict). 'hill': a trail over a hill, nothing runs there that it could bridge; 'spots': the city measured this street itself on the bare ground; 'water': it bridges a river or a creek, where a bank from shore to shore would be a dam; 'under': a street runs through below, level and unbroken, though the city's list gives both the same level"""
    from scipy.spatial import cKDTree
    import shapely
    ways = json.load(open(W + 'ways.json')); G = [shapely.LineString(w['p']) for w in ways]; T = shapely.STRtree(G); S = np.load(W + 'spots.npy'); z = raw(S[:, 0], S[:, 1]); ok = np.abs(S[:, 2] - np.nan_to_num(z, nan=1e9)) < .6; S = S[ok]; K = cKDTree(S[:, :2]); rib = json.load(open(W + 'ribbons.json')); R = shapely.STRtree([shapely.LineString([a[:2], a[2:4]]) for a in rib]); wet = Shapes('water'); sea_ = np.array([shapely.make_valid(shapely.Polygon(q[0], q[1:])) for i in np.flatnonzero(wet.d['k'] == 0) for q in [wet.rings(i)]]); TS = shapely.STRtree(sea_)
    for g in L:
        p = np.array(g['p']); ln = shapely.LineString(p[:, :2]); at = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; mid = ln.interpolate(.5, normalized=True); mine = [ways[i] for i in T.query(mid, 'dwithin', 2) if ways[i]['n'] == g['n']]; trail = bool(mine) and all(w['t'] == 6 for w in mine); other = [i for i in T.query(ln, 'crosses') if ways[i]['n'] != g['n'] and ways[i]['t'] in (1, 2, 3, 9, 10, 13)]
        if g['g'] > 0 and trail and not other and not len(R.query(ln, 'intersects')): yield g, '', 'hill'; continue
        near = [G[i] for i in T.query(ln, 'dwithin', 8) if ways[i]['n'] != g['n'] and ways[i]['t'] != 6]; no = yes = 0
        for k in sorted({k for l in K.query_ball_point(p[:, :2], 3) for k in l}):
            q = shapely.Point(S[k, :2]); u = ln.project(q)
            if 3 < u < ln.length - 3 and abs(S[k, 2] - np.interp(u, at, p[:, 2])) > 1.5 and not any(q.distance(o) < 9 for o in near): no += 1
        if no and (trail or g['g'] < 0) and not len(R.query(ln, 'intersects')):      # on a street that dives under a railway the one point may lie on the tracks
            yield g, no, 'spots'; continue
        if g['g'] < 0 and (river := ln.intersection(shapely.union_all(sea_[TS.query(ln, 'intersects')]))).length > 12 and (q := shapely.line_interpolate_point(ln, np.arange(1, ln.length, 3))) is not None:
            q = q[shapely.intersects(q, shapely.buffer(river, .1))]; h = raw(shapely.get_x(q), shapely.get_y(q)) if len(q) else np.zeros(0); deck = np.interp(shapely.line_locate_point(ln, q), at, p[:, 2])
            if ((h < 1) & (deck - h > 1.5)).sum() * 3 > 12: yield g, 'the water', 'water'; continue
        if g['g'] < 0:
            for i in other:
                w = ways[i]
                if w['t'] not in (1, 13) or w['n'][:9] == g['n'][:9] or re.search(r'DYER|TUNN?E?L|PKWY|PARKWAY|EXPY|\bE[NT]\b|EXIT|HUDSON BL', w['n']) or 2 * g['h'] - 8 >= 1.3 * max(w['w'], 9): continue
                c = shapely.get_parts(ln.intersection(G[i]))[0].representative_point(); u = ln.project(c); v = G[i].project(c)
                if not 6 < u < ln.length - 6: continue
                t = np.arange(-24, 25, 4.) + v; t = t[(t >= 0) & (t <= G[i].length)]; q = np.array([G[i].interpolate(a).coords[0] for a in t]); h = raw(q[:, 0], q[:, 1])
                if t[0] < v - 7 and t[-1] > v + 7 and np.interp(u, at, p[:, 2]) - np.median(h) > 3.4 and np.abs(np.diff(h)).max() < .5: yield g, w['n'], 'under'; break
def second_look(d):
    out = {id(g): (w, v) for g, w, v in sorted_out(d['patches'])}; keep_ = []; n = collections.Counter(v for _, v in out.values())
    for g in d['patches']:
        w, v = out.get(id(g), ('', ''))
        if v in ('under', 'water'): g['by'] = w; d['cross'].append(g)
        elif not v: keep_.append(g)
    d['patches'] = keep_; log('gaps at a second look', dict(n)); return d
def bridges():
    if os.path.exists(W + 'patches.json'): return
    from scipy.spatial import cKDTree
    import shapely
    S = np.load(W + 'spots.npy'); S = S[np.abs(S[:, 2] - np.nan_to_num(raw(S[:, 0], S[:, 1]), nan=1e9)) > 1.5]; K = cKDTree(S[:, :2]); log('spot heights off the ground', len(S))
    low = [w for w in json.load(open(W + 'ways.json')) if w['t'] in (1, 10, 13) and max(w['a'], w['b']) <= 13 and not re.search(r'DYER|TUNN?E?L|PKWY|PARKWAY|EXPY|\bE[NT]\b|EXIT|HUDSON BL', w['n'])]; T = shapely.STRtree([shapely.LineString(w['p']) for w in low]); high = [w for w in json.load(open(W + 'ways.json')) if w['t'] in (1, 3)]; TH = shapely.STRtree([shapely.LineString(w['p']) for w in high]); out = []; cross = []; D = 2.4; n = 0
    for p, name, up, wd, names in chains():
        d = np.hypot(*np.diff(p, axis=0).T); s = np.r_[0, np.cumsum(d)]; L = s[-1]; n += 1
        if L < 25: continue
        t = np.arange(0, L, D); x, y = np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]); k = np.clip(np.searchsorted(s, t) - 1, 0, len(d) - 1); m = d[k] + 1e-9; nx_, ny_ = -(p[k + 1, 1] - p[k, 1]) / m, (p[k + 1, 0] - p[k, 0]) / m
        z = np.median([raw(x + o * nx_, y + o * ny_) for o in (-2.2, 0, 2.2)], 0)
        if np.isnan(z).all(): continue
        z = np.where(np.isnan(z), region(x, y), z); lev = up[np.clip(np.searchsorted(s, t), 0, len(up) - 1)]; flag = lev > 13; i = 2; M = len(z)
        while i < M - 5:
            a = z[i + 3] - z[i]; near = flag[max(0, i - 12):i + 14].any(); lim = 1. if near else 1.6
            if abs(a) < lim: i += 1; continue
            i0 = i; g = np.sign(a)      # down into a gap, or up onto a deck that was left standing
            while i > 1 and g * (z[i + 1] - z[i]) > .12: i -= 1
            i += g * (z[i + 1] - z[i]) <= .12; za = float(np.median(z[max(0, i - 4):i + 1])); b = None; far = 400 if near else 260 if g < 0 else 130
            for j in range(i + 4, min(M - 2, i + int(far / D))):
                e = z[j] - za
                if g * e < .9 + .05 * (j - i) * D and abs(z[j + 1] - z[j]) < .3 and abs(z[min(M - 1, j + 2)] - z[j]) < .5 and -g * (z[j] - z[max(i, j - 4)]) > .6: b = j; break      # up again
            if b is None or g > 0 and near or not near and (b - i) * D > 130 and (za - z[min(M - 1, i0 + 6)] < 4 or z[b] - z[b - 6] < 4): i = max(i, i0) + 4; continue      # a long gap that nobody calls a bridge must fall and rise like one
            if g < 0 and z[i:b].min() < -6: i = max(b, i0 + 4); continue      # a building site
            zb = float(np.median(z[b:b + 5])); q = np.c_[x[i:b + 1], y[i:b + 1]]; ln = shapely.LineString(q); under = []
            own = lev[i:b + 1].max()
            for h in T.query(ln, 'crosses'):      # a street that runs under this one keeps the ground: the list of streets has a node where two cross, also on two levels, but it knows the level of each
                if low[h]['n'] in names or max(low[h]['a'], low[h]['b']) >= own: continue
                u = ln.intersection(shapely.LineString(low[h]['p'])); u = ln.project(shapely.get_parts(u)[0].representative_point()) if not u.is_empty else 0
                if 6 < u < ln.length - 6 and 2 * float(np.interp(t[(i + b) // 2], s, wd)) - 8 < 1.3 * max(low[h]['w'], 9): under.append(low[h]['n'])      # the great avenues go first
            if g > 0:      # another street runs over the hill that this one goes through: that one keeps its ground
                for h in TH.query(ln, 'crosses'):
                    u = ln.intersection(shapely.LineString(high[h]['p'])); u = ln.project(shapely.get_parts(u)[0].representative_point()) if not u.is_empty else 0
                    if high[h]['n'] not in names and 4 < u < ln.length - 4: under.append(high[h]['n'])
            chord = np.interp(np.arange(i, b + 1), [i, b], [za, zb]); dip = float(np.max(np.abs(z[i:b + 1] - chord)))
            if g < 0 and b - i > 8:      # spot heights on the deck
                j = sorted({r for l in K.query_ball_point(q[::2], 7) for r in l}); j = [r for r in j if abs(S[r, 2] - np.interp(ln.project(shapely.Point(S[r, :2])), [0, ln.length], [za, zb])) < min(9, 1.2 + .07 * ln.length)]
                if j: u = np.array([ln.project(shapely.Point(S[r, :2])) for r in j]); o = np.argsort(u); u, v = u[o], S[np.array(j)[o], 2]; ok = (u > 4) & (u < ln.length - 4); u, v = u[ok], v[ok]; chord = np.interp(np.arange(b - i + 1) * D, np.r_[0, u, (b - i) * D], np.r_[za, v, zb]); w = np.ones(9) / 9; chord = np.r_[chord[:1], np.convolve(np.pad(chord, 4, 'edge'), w, 'valid')[1:-1], chord[-1:]]
            half = float(np.interp(t[(i + b) // 2], s, wd)); (cross if under else out).append(dict(n=name, h=round(half, 1), g=int(g), d=round(dip, 1), p=np.round(np.c_[q, chord], 2).tolist(), by=under[0] if under else '')); i = max(b, i0 + 4)
        if n % 20000 == 0: log(n, 'streets', len(out), 'gaps')
    d = second_look(dict(patches=out, cross=cross)); out, cross = d['patches'], d['cross']; keep('patches.json', json.dumps(d).encode()); log(len(out), 'gaps closed,', sum(p['g'] > 0 for p in out), 'of them decks taken away;', len(cross), 'streets that run under another street')

# ------------------------------------------------------------------ ground: worked out at 2.41 m, kept at 4.82 m, without houses, kerbs, noise and what does not belong to it
def houses(d):
    """the first blocks of a square of building records (scripts/solids/pack.py): what we need of each house"""
    p = 0; blocks = []
    while p < len(d):
        r = s = 0
        while True:
            c = d[p]; p += 1; r |= (c & 127) << s; s += 7
            if c < 128: break
        blocks.append(d[p:p + r]); p += r
    def nums(b, zig=False):
        a = np.frombuffer(b, np.uint8).astype(np.int64)
        if not len(a): return a
        e = np.flatnonzero(a < 128); st = np.r_[0, e[:-1] + 1]; k = np.arange(len(a)) - np.repeat(st, e - st + 1); v = np.add.reduceat((a & 127) << (7 * k), st); return (v >> 1) ^ -(v & 1) if zig else v
    n = int(nums(blocks[0])[1]); b = np.frombuffer(blocks[17], np.uint8).astype(int); r = nums(blocks[20]); nr = nums(blocks[19]); X = np.cumsum(nums(blocks[21], True)) * SIZE / 32768; Y = np.cumsum(nums(blocks[22], True)) * SIZE / 32768; more = np.frombuffer(blocks[30], np.uint8) if len(blocks) > 30 and len(blocks[30]) else np.zeros(n, np.uint8)
    q = np.r_[0, np.cumsum(r)]; xy = np.column_stack([X, Y]); f = np.r_[0, np.cumsum(nr)]; return dict(n=n, bin=b[:n] | b[n:2 * n] << 8 | b[2 * n:] << 16, front=nums(blocks[18]) - 1, more=more, rings=[[xy[q[k]:q[k + 1]] for k in range(f[i], f[i + 1])] for i in range(n)])
_hf = None; _hc = collections.OrderedDict()
def outlines(tx, ty):
    global _hf
    if _hf is None: _hf = [Pieces(MAP + f) for f in solid_files()]
    if (tx, ty) not in _hc:
        d = next((d for d in (f.get(tx, ty) for f in _hf) if d), None); x0, y0 = corner(tx, ty); _hc[tx, ty] = [[r + (x0, y0) for r in h] for h in houses(d)['rings'] if h] if d else []
        while len(_hc) > 70: _hc.popitem(False)
    return _hc[tx, ty]
def lakes():
    """ponds and reservoirs are flat: one level each, also across the border of a tile"""
    if os.path.exists(W + 'lakes.npz'): return
    import shapely
    S = Shapes('water'); L = [shapely.make_valid(shapely.Polygon(r[0], r[1:])) for i in np.flatnonzero(S.d['k'] == 1) for r in [S.rings(i)]]; U = [g for g in shapely.get_parts(shapely.union_all(shapely.buffer(L, .4))) if g.area > 40]; lev = []
    for g in U:
        x0, y0, x1, y1 = g.bounds; k = max(2.4, math.sqrt(g.area / 900)); X, Y = np.meshgrid(np.arange(x0, x1, k), np.arange(y0, y1, k)); m = shapely.contains_xy(g, X, Y); X, Y = (X[m], Y[m]) if m.any() else ([g.representative_point().x], [g.representative_point().y]); z = raw(np.array(X), np.array(Y)); lev.append(np.nanmedian(z) if (~np.isnan(z)).any() else np.nan)
    pack('lakes', [[np.array(g.exterior.coords), *(np.array(r.coords) for r in g.interiors)] for g in U], dict(z=np.array(lev)))
def walls():
    if not os.path.exists(W + 'walls.npz'): L = [p for r in json.load(open(W + 'walls.json')) for p in lines(r.get('the_geom'))]; pack('walls', [[p] for p in L])
    return Shapes('walls')
def cuts(L, x0, y0, n):
    """links between neighbours that a wall crosses: open[0] to the right, open[1] upwards"""
    o = [np.ones((n, n - 1), bool), np.ones((n - 1, n), bool)]
    for p in L:
        q = (p - (x0, y0)) / CELL
        for a, b in zip(q[:-1], q[1:]):
            for k in (0, 1):      # k 0: crossings with the rows, they cut links to the right
                u, v = (a[1], b[1]) if k == 0 else (a[0], b[0]); lo, hi = max(0, math.ceil(min(u, v))), min(n - 1, math.floor(max(u, v)))
                if hi < lo or u == v: continue
                r = np.arange(lo, hi + 1); c = np.floor((a[0] if k == 0 else a[1]) + ((b[0] - a[0]) if k == 0 else (b[1] - a[1])) * (r - u) / (v - u)).astype(int); ok = (c >= 0) & (c < n - 1)
                if k == 0: o[0][r[ok], c[ok]] = False
                else: o[1][c[ok], r[ok]] = False
    return o
def fill(z, no, link):
    """the missing cells as a skin stretched between the known ones, never across a wall. First on every second cell, then only the rest is left to do"""
    if not no.any() or no.all(): return z
    n = z.shape[0]; first = None; turns = 260
    if n >= 200 and not no[::2, ::2].all():
        r, u = link; c = fill(z[::2, ::2], no[::2, ::2], (r[::2, ::2][:, :n // 2 - 1] & r[::2, 1::2][:, :n // 2 - 1], u[::2, ::2][:n // 2 - 1] & u[1::2, ::2][:n // 2 - 1])); first = np.empty((n, n)); turns = 45 if n < 400 else 22; c = np.pad(c, (0, 1), 'edge')
        first[::2, ::2] = c[:-1, :-1]; first[::2, 1::2] = (c[:-1, :-1] + c[:-1, 1:]) / 2; first[1::2, ::2] = (c[:-1, :-1] + c[1:, :-1]) / 2; first[1::2, 1::2] = (c[:-1, :-1] + c[:-1, 1:] + c[1:, :-1] + c[1:, 1:]) / 4
    v, w = [np.where(no, 0, z)], [(~no).astype(float)]
    while first is None and v[-1].shape[0] > 1:
        a, b = v[-1] * w[-1], w[-1]; e = a.shape[0] & 1
        if e: a, b = np.pad(a, (0, 1)), np.pad(b, (0, 1))
        s = lambda m: m[::2, ::2] + m[1::2, ::2] + m[::2, 1::2] + m[1::2, 1::2]; a, b = s(a), s(b); v.append(a / np.maximum(b, 1e-9)); w.append(np.minimum(b, 1))
    for k in range(len(v) - 2, -1, -1): u = np.repeat(np.repeat(v[k + 1], 2, 0), 2, 1)[:v[k].shape[0], :v[k].shape[1]]; v[k] = np.where(w[k] > .5, v[k], u)
    z = np.where(no, v[0] if first is None else first, z).ravel(); r = np.pad(link[0], ((0, 0), (0, 1))).astype(np.float32); u = np.pad(link[1], ((0, 1), (0, 0))).astype(np.float32); l = np.roll(r, 1, 1); d = np.roll(u, 1, 0); jj, ii = np.nonzero(no); half = []
    for c in (0, 1):
        m = (jj + ii) & 1 == c; k = jj[m] * n + ii[m]; g = [q.ravel()[k] for q in (r, l, u, d)]; t = sum(g); ok = t > 0; half.append((k[ok], [q[ok] / t[ok] for q in g]))
    o = 1.86 if turns > 50 else 1.6
    for _ in range(turns):
        for k, g in half: z[k] += o * (z[np.minimum(k + 1, n * n - 1)] * g[0] + z[k - 1] * g[1] + z[np.minimum(k + n, n * n - 1)] * g[2] + z[k - n] * g[3] - z[k])
    for k, g in half: z[k] = z[np.minimum(k + 1, n * n - 1)] * g[0] + z[k - 1] * g[1] + z[np.minimum(k + n, n * n - 1)] * g[2] + z[k - n] * g[3]
    return z.reshape(n, n)
def near(p, x0, y0, m): return p[:, 0].max() > x0 and p[:, 0].min() < x0 + m and p[:, 1].max() > y0 and p[:, 1].min() < y0 + m
def strip(z, mark, x0, y0, n, P, h, val=None):
    """cells within h of the line P (x, y[, z]): marked, and given the line's height"""
    for a, b in zip(P[:-1], P[1:]):
        i0, i1 = int(max(0, math.floor((min(a[0], b[0]) - h - x0) / CELL))), int(min(n - 1, math.ceil((max(a[0], b[0]) + h - x0) / CELL))); j0, j1 = int(max(0, math.floor((min(a[1], b[1]) - h - y0) / CELL))), int(min(n - 1, math.ceil((max(a[1], b[1]) + h - y0) / CELL)))
        if i1 < i0 or j1 < j0: continue
        X = x0 + np.arange(i0, i1 + 1) * CELL - a[0]; Y = (y0 + np.arange(j0, j1 + 1) * CELL - a[1])[:, None]; dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy or 1; t = (X * dx + Y * dy) / L; o = np.abs(X * dy - Y * dx) / math.sqrt(L); e = .01 if len(a) > 2 else 0; m = (t >= -e) & (t <= 1 + e) & (o <= h)
        mark[j0:j1 + 1, i0:i1 + 1] |= m
        if len(a) > 2: s = z[j0:j1 + 1, i0:i1 + 1]; s[m] = (a[2] + (b[2] - a[2]) * np.clip(t, 0, 1))[m]
def sample(z, u, v):
    n = z.shape[0]; u, v = np.clip(u, 0, n - 1.001), np.clip(v, 0, n - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; return (z[j, i] * (1 - a) + z[j, i + 1] * a) * (1 - b) + (z[j + 1, i] * (1 - a) + z[j + 1, i + 1] * a) * b
class City:
    def __init__(s):
        lakes(); s.wall = walls(); s.road, s.walk, s.wet, s.pier, s.lake = (Shapes(k) for k in ('roads', 'walks', 'water', 'piers', 'lakes')); s.gaps = json.load(open(W + 'patches.json'))['patches']
        more = json.load(open(W + 'mend.json')) if os.path.exists(W + 'mend.json') else dict(strips=[], wall=[]); k = more.get('ends', 0); s.gaps = more['strips'][:k] + s.gaps + more['strips'][k:]; s.cliff = [np.array(q) for q in more['wall']]
        for g in s.gaps: g['p'] = np.array(g['p'])
        s.gb = np.array([[*g['p'][:, :2].min(0) - g['h'], *g['p'][:, :2].max(0) + g['h']] for g in s.gaps]); s.rib = np.array(json.load(open(W + 'ribbons.json')) or np.zeros((0, 6)))
        q, e7 = [], []      # the direction of the street every few metres; step streets apart, nobody drives a mean along them
        for w in json.load(open(W + 'ways.json')):
            if w['t'] == 6: continue
            p = np.array(w['p']); d = np.diff(p, axis=0); L = np.hypot(*d.T) + 1e-9
            for a, e, l in zip(p, d, L): k = max(1, int(l / 5)); t = (np.arange(k) + .5) / k; (e7 if w['t'] == 7 else q).append(np.column_stack([a[0] + e[0] * t, a[1] + e[1] * t, np.full(k, e[0] / l), np.full(k, e[1] / l)]))
        s.way = np.concatenate(q); s.dirs = np.concatenate(q + e7)
def spikes(C, z, st, X, Y):
    """what sticks up or down on a street for less than 17 m along its axis (a deck or a car park's ramp left standing, a hole), or is narrower than 7 m. Not what is only narrow across: an underpass between its walls and a street on a bank are real"""
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree
    jump = lambda foot: (z - nd.grey_opening(z, footprint=foot) > 1) | (nd.grey_closing(z, footprint=foot) - z > 1); may = st & jump(np.ones((7, 7))); odd = may & jump(np.ones((3, 3)))
    if not (may & ~odd).any(): return odd
    j, i = np.nonzero(may & ~odd); x, y = X[j, i], Y[j, i]; w = C.dirs[(C.dirs[:, 0] > x.min() - 40) & (C.dirs[:, 0] < x.max() + 40) & (C.dirs[:, 1] > y.min() - 40) & (C.dirs[:, 1] < y.max() + 40)]
    if not len(w): odd[j, i] = True; return odd
    d, k = cKDTree(w[:, :2]).query(np.c_[x, y], distance_upper_bound=30); lost = ~np.isfinite(d); odd[j[lost], i[lost]] = True; j, i, k = j[~lost], i[~lost], k[~lost]; way = np.round(np.arctan2(w[k, 3], w[k, 2]) / (math.pi / 8)).astype(int) % 8
    for a in np.unique(way):
        foot = np.zeros((7, 7), bool); u = np.arange(-3, 4); c, s = math.cos(a * math.pi / 8), math.sin(a * math.pi / 8); m = max(abs(c), abs(s)); foot[3 + np.round(u * s / m).astype(int), 3 + np.round(u * c / m).astype(int)] = True; m = way == a; odd[j[m], i[m]] |= jump(foot)[j[m], i[m]]
    return odd
def pits(z, st, may):
    """building sites of 2010 and shafts: deeper than 8 m, upright walls, shorter than 43 m, no street in them. A cut of a railway is longer or a street runs through it, a ravine has slopes"""
    from scipy import ndimage as nd
    deep = nd.grey_closing(z, size=(17, 17)) - z; low = (deep > 5) & may; out = np.zeros(z.shape, bool)
    if not (low & (deep > 8)).any(): return out
    wall = nd.maximum_filter(z, 3) - nd.minimum_filter(z, 3); lab, k = nd.label(low, np.ones((3, 3)))
    for q, w in enumerate(nd.find_objects(lab)):
        if max(w[0].stop - w[0].start, w[1].stop - w[1].start) >= 18: continue
        w = tuple(slice(max(0, a.start - 2), a.stop + 2) for a in w); m = lab[w] == q + 1; rim = nd.binary_dilation(m, np.ones((3, 3))) & ~m
        if deep[w][m].max() > 8 and (m & st[w]).sum() < 4 and np.median(wall[w][rim]) > 4: out[w] |= nd.binary_dilation(m, np.ones((3, 3)), 2) & may[w] & ~st[w]
    return out
EDGE = 64
SITES = [[(-74.0142, 40.7138), (-74.0098, 40.7121), (-74.0121, 40.7086), (-74.0152, 40.7098)],      # built over since the flight: the World Trade Center and the block south of it
         [(-73.97795, 40.75205), (-73.97655, 40.75185), (-73.97575, 40.75345), (-73.97580, 40.75400), (-73.97685, 40.75415)]]      # Grand Central: the terminal and the roadways round it stand on the ground of the streets beside them, not on their own terrace
UPPER = (40.8436, 40.93, -73.885, -73.84)      # the Bronx River above the dam at E 180 St: the map calls it tidal and the lidar grid holds half a metre below the sea for it, but it runs at 5 to 20 m
def block(C, tx, ty, full=False):
    from scipy import ndimage as nd
    from scipy.spatial import cKDTree
    n = F + 2 * EDGE; x0, y0 = corner(tx, ty); x0 -= EDGE * CELL; y0 -= EDGE * CELL; m = n * CELL; X, Y = np.meshgrid(x0 + np.arange(n) * CELL, y0 + np.arange(n) * CELL); z = raw(X, Y); no = np.isnan(z)
    if no.any():      # beyond the city's own grid: the region's, shifted so that the two meet
        g = region(X, Y)
        if no.all(): z = g
        else: d, (j, i) = nd.distance_transform_edt(no, return_indices=True); z = np.where(no, g + (z[j, i] - g[j, i]) * np.exp(-d * CELL / 70), z)
    pick = lambda S: [S.rings(i) for i in S.near(x0, y0, x0 + m, y0 + m)]
    road = paint(pick(C.road), x0, y0, n) > 0; walk = paint(pick(C.walk), x0, y0, n) > 0; pier = paint(pick(C.pier), x0, y0, n) > 0; house = paint([h for a in (-1, 0, 1) for b in (-1, 0, 1) for h in outlines(tx + a, ty + b) if near(h[0], x0, y0, m)], x0, y0, n) > 0
    k = C.wet.near(x0, y0, x0 + m, y0 + m); salt = paint([C.wet.rings(i) for i in k if C.wet.d['k'][i] == 0], x0, y0, n) > 0
    u, v = lnglat(X, Y); upper = (salt | nd.binary_dilation(z < 1, np.ones((3, 3)), 2)) & (v > UPPER[0]) & (v < UPPER[1]) & (u > UPPER[2]) & (u < UPPER[3]); salt &= ~upper; fixed = np.zeros((n, n), bool); river = no | (nd.median_filter(np.where(salt, z, 0), 5) < 1.2)
    for i in np.flatnonzero((C.gb[:, 2] > x0) & (C.gb[:, 0] < x0 + m) & (C.gb[:, 3] > y0) & (C.gb[:, 1] < y0 + m)): strip(z, fixed, x0, y0, n, C.gaps[i]['p'], C.gaps[i]['h'])
    low = salt & river; tide = (low | salt & (nd.distance_transform_edt(salt) * CELL > 7) & (nd.distance_transform_edt(~low) * CELL < 80 if low.any() else False)) & ~pier & ~fixed & ~((road | walk) & (z > 1));      # piers that are gone from the map are water, quays that its shoreline leaves out keep their ground; the Bronx River above its last dam is no tide
    z = z - KERB * (~road & ~fixed)
    for i in C.lake.near(x0, y0, x0 + m, y0 + m):
        if not np.isnan(l := C.lake.d['z'][i]): z[(paint([C.lake.rings(i)], x0, y0, n) > 0) & ~fixed & ~pier & ((np.abs(z - l) < 1) | (z < .5))] = l - KERB      # pools joined by a brook, as in the ravine of Prospect Park, each keep their own level; a level of zero is a hole in the grid
    band = np.zeros((n, n), bool); R = C.rib
    if len(R):
        for a in R[(np.maximum(R[:, 0], R[:, 2]) > x0 - 30) & (np.minimum(R[:, 0], R[:, 2]) < x0 + m + 30) & (np.maximum(R[:, 1], R[:, 3]) > y0 - 30) & (np.minimum(R[:, 1], R[:, 3]) < y0 + m + 30)]: strip(z, band, x0, y0, n, np.array([[a[0], a[1]], [a[2], a[3]]]), a[4] / 2 + 1.4)
    if band.any():      # a cut or a bank is a little wider than its road: what lies beside it on the same level goes too
        d, (j, i) = nd.distance_transform_edt(~band, return_indices=True); big = nd.maximum_filter(z, 7) - nd.minimum_filter(z, 7); band |= (d < 4) & (big > 1.8) & (np.abs(z - z[j, i]) < .6 * big) & ~road & ~walk
    st = road | walk; odd = spikes(C, z, st & ~fixed, X, Y)
    if (deep := (z < -3) & ~tide & ~fixed).any():      # pits: the building site of the World Trade Center in 2010, dry docks. Nothing in the city that one can walk on lies that low
        lab, k = nd.label((z < 0) & ~tide & ~fixed); big = np.bincount(lab[deep], minlength=k + 1) * CELL ** 2 > 150; big[0] = False; odd |= nd.binary_dilation(big[lab], np.ones((7, 7))) & ~fixed & ~tide
    odd |= pits(z, st, ~fixed & ~tide & ~salt & ~upper & ~band)
    for q in SITES:
        if near(g := loc(q), x0, y0, m): odd |= (paint([[g]], x0, y0, n) > 0) & ~fixed & ~tide
    shore = [q for q in C.cliff if near(q, x0, y0, m)]
    for q in shore: strip(z, face := np.zeros((n, n), bool), x0, y0, n, q, 21); odd |= face & ~fixed & ~tide      # Brooklyn Heights: Furman Street goes on level to the foot of the wall, the gardens to its top
    link = cuts([r for h in pick(C.wall) for r in h] + shore, x0, y0, n); roof = nd.binary_erosion(walk, np.ones((3, 3))); big = nd.binary_dilation(house & ~roof) & ~road & ~fixed & ~roof;      # a park or plaza on the roof of a garage is the ground there
    hole = big | odd | upper & ~fixed | tide | band & ~fixed | pier & (z < 1.2) & ~fixed
    lab, k = nd.label(~hole & ~st & ~fixed); hole |= (np.bincount(lab.ravel()) < 16)[lab] & (lab > 0)      # yards of a few cells between houses know nothing better than the street
    z = fill(z, hole, link)
    if upper.any(): z = z - np.clip(nd.distance_transform_edt(upper & ~fixed) * CELL / 5, 0, 1)      # its bed a metre below the banks
    # streets: a mean along the axis over 10 m, across over 5
    if st.any():
        w = C.way[(C.way[:, 0] > x0 - 40) & (C.way[:, 0] < x0 + m + 40) & (C.way[:, 1] > y0 - 40) & (C.way[:, 1] < y0 + m + 40)]
        if len(w):
            j, i = np.nonzero(st); d, k = cKDTree(w[:, :2]).query(np.c_[X[j, i], Y[j, i]], distance_upper_bound=30); ok = np.isfinite(d); j, i, k = j[ok], i[ok], k[ok]; u, v = w[k, 2], w[k, 3]
            for du, dv, W_ in ((u, v, ((-2, 1), (-1, 2), (0, 3), (1, 2), (2, 1))), (-v, u, ((-1, 1), (0, 2), (1, 1)))):
                c = z[j, i]; a = b = 0
                for t, g in W_: q = sample(z, i + du * t, j + dv * t); g = g * (np.abs(q - c) < .3 + .3 * CELL * abs(t)); a = a + g * q; b = b + g
                z = z.copy(); z[j, i] = a / b
    r, u = link; soft = z.copy(); d = np.diff(z, axis=1) * r * .25; soft[:, :-1] += d; soft[:, 1:] -= d; z = soft; soft = z.copy(); d = np.diff(z, axis=0) * u * .25; soft[:-1] += d; soft[1:] -= d; z = soft
    if tide.any():      # the bank goes on for one cell, then down to -3
        if tide.all(): z = np.full((n, n), -3.)
        else: d, (j, i) = nd.distance_transform_edt(tide, return_indices=True); b = z[j, i]; z = np.where(tide, b + (np.minimum(b, -3) - b) * np.clip((d * CELL - 5.5) / 7.5, 0, 1), z)
    # what is shipped: every second point. Points beside a street belong to its last cells too: they stay within a hand of it, so that a cliff or a cut beside the sidewalk begins one cell further out, at 45 degrees
    if st.any(): d, (j, i) = nd.distance_transform_edt(~st, return_indices=True); d = d * CELL; e = z[j, i]; g = .2 + np.maximum(0, d - 4.8); z = np.where((d > 0) & (d < 11) & ~fixed & ~tide, e + np.clip(z - e, -g, g), z)
    c = z[::2, ::2]; return (c, dict(z=z, road=road, walk=walk, house=house, tide=tide, fixed=fixed, band=band, odd=odd, x0=x0, y0=y0)) if full else c
SH = (NY * F // 2, NX * F // 2); STEP = .02
SEA = 1.44      # what is shipped where open water lies: in the flat city the water stands 1.45 m under the street, so swimmers, boats, ladders and the walls of the quays come out right by themselves; the water is drawn at 0. ground.i2 keeps its bed at -3
def wanted():
    """squares with surveyed streets or houses, and all round them those that the margins need"""
    f = [Pieces(MAP + k) for k in ('streets.pmtiles', *solid_files())]; return {t for t in tiles() if any(p.get(*t) for p in f)}
def only(): return [tuple(map(int, t.split('/'))) for t in A.only.split(',')] if A.only else None
def ground():
    H = grid('ground.i2', '<i2', SH, True); G = F // 2; E = EDGE // 2; T = wanted(); T |= {(x + a, y + b) for x, y in T for a in (-1, 0, 1) for b in (-1, 0, 1)}; T = [t for t in tiles() if t in T]; done = grid('ground.done', 'u1', (NY, NX), True); C = City(); o = only(); k = 0
    for tx, ty in o or T:
        if tx < TX0 or tx > TX1 or ty < TY0 or ty > TY1 or not o and done[ty - TY0, tx - TX0]: continue
        z = block(C, tx, ty)[E:-E, E:-E]; j, i = (TY1 - ty) * G, (tx - TX0) * G; H[j:j + G, i:i + G] = np.round(z / STEP); done[ty - TY0, tx - TX0] = 1; k += 1
        if k % 10 == 0: H.flush(); log(k, 'of', len(o or T))
    H.flush(); log('ground', k)

# ------------------------------------------------------------------ mend: after the first pass. Where a street ran through below another one the ground was that of the upper street: it is opened there and the upper one gets a deck. Where a street still falls like a cliff (a deck that was
# left standing or taken away, two walls that meet) it gets the slope a street can have, half of it cut, half of it filled, over the whole net at once
STEEP = .15
def mend():
    if os.path.exists(W + 'mend.json'): return
    import heapq, shapely
    O = json.load(open(W + 'open.json')); H = grid('ground.i2', '<i2', SH); gx, gy = corner(TX0, TY1); g2 = 2 * CELL
    def h(x, y): u = np.clip((np.asarray(x) - gx) / g2, 0, SH[1] - 1.001); v = np.clip((np.asarray(y) - gy) / g2, 0, SH[0] - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; return STEP * ((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b)
    ways = json.load(open(W + 'ways.json')); G = [shapely.LineString(w['p']) for w in ways]; T = shapely.STRtree(G); rail = [(q[0], q[1], shapely.LineString(np.array(q[2:]).reshape(-1, 2))) for q in O['raised']]; TR = shapely.STRtree([q[2] for q in rail]); strips, decks = [], []
    def way(ln, u, e=2.): a, b = ln.interpolate(max(0, u - e)).coords[0], ln.interpolate(min(ln.length, u + e)).coords[0]; d = np.array(b) - a; return d / (np.hypot(*d) or 1)
    def aside(ln, u, tree, L, m): q = ln.interpolate(u); d = way(ln, u); return any(abs(way(L(i), L(i).project(q)) @ d) > .8 for i in tree.query(q, 'dwithin', m))
    foot = re.compile(r'PATH|GREENWAY|\bPED|PROMENADE|FOOTBRIDGE|HIGH BRG|OPAS|UPAS|WALK|TRAIL|LINK|CONNECTOR$')
    # streets that run below
    low = [q for q in O['gaps'] if q['kind'] == 2 and q['have'] < .6]; trench = []
    for q in low:
        p = np.array(q['p']); ln = shapely.LineString(p[:, :2]); at = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; half = q['h'] - 1.5 if not foot.search(q['name']) else 2.8; strips.append(dict(n=q['name'], h=round(half, 1), p=q['p'], g=1)); trench.append((ln, half, at, p)); over = []
        for i in T.query(ln, 'crosses'):
            w = ways[i]
            if w['t'] in (4, 7, 12, 14) or w['n'] == q['name']: continue
            for c in shapely.get_parts(ln.intersection(G[i])):
                c = c.representative_point(); u = ln.project(c); v = G[i].project(c); d = way(G[i], v); e = way(ln, u); s = abs(d[0] * e[1] - d[1] * e[0])
                if s < .5 or float(h(c.x, c.y)) - np.interp(u, at, p[:, 2]) < 2.2 or aside(G[i], v, TR, lambda k: rail[k][2], 6): continue
                over.append([u, (max(w['w'], 3.5 if w['t'] == 6 else 7) / 2 + (0 if w['t'] == 6 else 2.4)) / s, d, w['n'], w['t']])
        over.sort(key=lambda o: o[0] - o[1]); group = []
        for o in over:
            if group and o[0] - o[1] < group[-1][1] + 7: group[-1][1] = max(group[-1][1], o[0] + o[1]); group[-1][2].append(o)
            else: group.append([o[0] - o[1], o[0] + o[1], [o]])
        for a, b, L in group:
            m = max(L, key=lambda o: o[1]); d, e = m[2], way(ln, (a + b) / 2); s = abs(d[0] * e[1] - d[1] * e[0]); c = np.array(ln.interpolate((a + b) / 2).coords[0]); r = (half + 6) / s; t = np.linspace(-r, r, max(3, int(2 * r / 3) + 1)); x, y = c[0] + d[0] * t, c[1] + d[1] * t; z = h(x, y); z = np.interp(t, [-r, r], [z[0], z[-1]]) + max(0, float(np.median((z - np.interp(t, [-r, r], [z[0], z[-1]]))[1:-1]))) * np.clip((r - np.abs(t)) / 4, 0, 1); decks.append(dict(n=m[3], w=round((b - a) * s, 1), foot=int(all(o[4] == 6 for o in L)), p=np.round(np.c_[x, y, z], 2).tolist()))
    # streets that cross over
    done = []
    for q in sorted((q for q in O['gaps'] if q['kind'] == 1), key=lambda q: -q['h']):
        p = np.array(q['p']); ln = shapely.LineString(p[:, :2]); f = bool(foot.search(q['name'])) or q['h'] < 5; w = 4. if f else 2 * q['h'] - 4
        if q['name'] in ('PARK AVE VIADUCT', 'HIGH LINE'): continue      # drawn by hand; cut off
        if q['have'] >= .6 or f and any(ln.interpolate(.5, normalized=True).distance(o) < b for o, b in done): done.append((ln, q['h'] + 3)); continue
        done.append((ln, q['h'] + 3)); decks.append(dict(n=q['name'], w=round(w, 1), foot=int(f), p=q['p']))
    # the net of the streets, a point every 4 m
    up = [shapely.LineString(np.array(q['p'])[:, :2]) for q in O['gaps'] if q['kind'] == 1 or q['have'] >= .6]; TU = shapely.STRtree(up); TT = shapely.STRtree([t[0] for t in trench]); node = {}; xy, zz, nb, lines = [], [], [], []
    for i, w in enumerate(ways):
        if w['t'] not in (1, 10, 13) or max(w['a'], w['b']) > 13 or min(w['a'], w['b']) < 13: continue
        ln = G[i]; n = max(1, int(ln.length / 4)); u = np.linspace(0, ln.length, n + 1); q = shapely.line_interpolate_point(ln, u); x, y = shapely.get_x(q), shapely.get_y(q); z = h(x, y); d = ln.length / n; mine = None
        if len(TU.query(ln, 'dwithin', 5)) or len(TT.query(ln, 'dwithin', 16)) or len(TR.query(ln, 'dwithin', 8)):
            mine = np.ones(n + 1, bool)
            for k in range(n + 1):
                pt = q[k]
                if aside(ln, u[k], TU, lambda a: up[a], 5) or any(rail[a][1] in (1, 2) and abs(way(rail[a][2], rail[a][2].project(pt)) @ way(ln, u[k])) > .8 and rail[a][2].distance(pt) < rail[a][0] / 2 + 1 for a in TR.query(pt, 'dwithin', 12)): mine[k] = False; continue
                for a in TT.query(pt, 'dwithin', 16):
                    l, half, at, p = trench[a]; v = l.project(pt); c = np.interp(v, at, p[:, 2])
                    if ways[i]['n'] and l.distance(pt) < 3 and abs(way(l, v) @ way(ln, u[k])) > .8: z[k] = c
                    elif l.distance(pt) < half + 5 and z[k] - c > 2.2: mine[k] = False
        ids = []
        for k in range(n + 1):
            key = (round(x[k] * 2), round(y[k] * 2)) if k in (0, n) else None
            if mine is not None and not mine[k]: ids.append(-1); continue
            if key is None or key not in node:
                if key: node[key] = len(xy)
                ids.append(len(xy)); xy.append((x[k], y[k])); zz.append(z[k]); nb.append([])
            else: ids.append(node[key])
            if len(ids) > 1 and ids[-2] >= 0 and ids[-2] != ids[-1]: nb[ids[-1]].append((ids[-2], d)); nb[ids[-2]].append((ids[-1], d))
        lines.append((i, ids))
    zz = np.array(zz); out = []
    for sg in (1, -1):      # the lowest and the highest skin of that slope
        v = (zz * sg).tolist(); heap = [(v[a], a) for a in range(len(v)) if any(v[b] > v[a] + STEEP * d for b, d in nb[a])]; heapq.heapify(heap)
        while heap:
            c, a = heapq.heappop(heap)
            if c > v[a]: continue
            for b, d in nb[a]:
                if v[b] > c + STEEP * d + 1e-6: v[b] = c + STEEP * d; heapq.heappush(heap, (v[b], b))
        out.append(np.array(v) * sg)
    new = (out[0] + out[1]) / 2; big = np.abs(new - zz) > .1; k0 = len(strips)
    for i, ids in lines:
        k = 0
        while k < len(ids):
            if ids[k] < 0 or not big[ids[k]]: k += 1; continue
            a = k
            while k + 1 < len(ids) and ids[k + 1] >= 0 and big[ids[k + 1]]: k += 1
            a0, b0 = max(0, a - 1) if ids[max(0, a - 1)] >= 0 else a, min(len(ids) - 1, k + 1) if ids[min(len(ids) - 1, k + 1)] >= 0 else k
            if b0 > a0: strips.append(dict(n=ways[i]['n'], h=round(max(ways[i]['w'], 6) / 2 + 4, 1), g=0, p=[[round(float(xy[j][0]), 2), round(float(xy[j][1]), 2), round(float(new[j]), 2)] for j in ids[a0:b0 + 1]]))
            k += 1
    hit = {(int((x + s_ * 90 + OX / MPM) // SIZE), N - 1 - int((y + t_ * 90 + (1 - OY) / MPM) // SIZE)) for g in strips for x, y, _ in g['p'] for s_ in (-1, 0, 1) for t_ in (-1, 0, 1)} | {(int((x + s_ * 90 + OX / MPM) // SIZE), N - 1 - int((y + t_ * 90 + (1 - OY) / MPM) // SIZE)) for l in O['wall'] + [loc(q).tolist() for q in SITES] for x, y in l for s_ in (-1, 0, 1) for t_ in (-1, 0, 1)}
    wall = []      # the ground rises one cell behind the wall that is drawn, so that it nowhere shows before it
    for l in O['wall']: l = np.array(l); d = np.gradient(l, axis=0); d /= np.hypot(*d.T)[:, None]; wall.append(np.round(l + np.c_[d[:, 1], -d[:, 0]] * 3.5, 2).tolist())
    keep('mend.json', json.dumps(dict(strips=strips, decks=decks, wall=wall, squares=sorted(hit))).encode()); log('streets opened', len(low), 'decks', len(decks), 'cliffs', len(strips) - k0, 'most', round(float(np.abs(new - zz).max()), 1), 'm, squares', len(hit)); print(' '.join(f'{a}/{b}' for a, b in sorted(hit)), file=open(W + 'mend.txt', 'w'))

# ------------------------------------------------------------------ ends: after the ground has been made again with mend.json. A deck of a street ends where the first pass had its bank taken away: the street beyond it is raised to the deck again, no steeper than 7 %, and the deck keeps its height to the end
def ends():
    M = json.load(open(W + 'mend.json')); assert not M.get('ends'), 'the ends are done'
    H = grid('ground.i2', '<i2', SH); gx, gy = corner(TX0, TY1); g2 = 2 * CELL; new, worst = [], []
    def h(x, y): u = np.clip((np.asarray(x) - gx) / g2, 0, SH[1] - 1.001); v = np.clip((np.asarray(y) - gy) / g2, 0, SH[0] - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; return STEP * ((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b)
    for D in M['decks']:
        if D['foot']: continue
        for back in (False, True):
            p = np.array(D['p'][::-1] if back else D['p'], float); at = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; at = at[-1] - at; far_ = at > 6.5
            if far_.sum() < 2: continue
            q = p[far_][-1]; o = p[at > min(at[0] * .6, 25)][-1]; l = max(3, np.hypot(*(q - o)[:2])); g = float(np.clip((q[2] - o[2]) / l, -.05, .05)); u = np.arange(0, at[far_][-1] + .01, 1.); z0 = q[2] + g * at[far_][-1]      # its own slope, carried on to the end
            if abs(z0 - p[-1, 2]) > .4: p[~far_, 2] = q[2] + g * (at[far_][-1] - at[~far_])
            d = p[-1, :2] - q[:2]; d /= np.hypot(*d) or 1; t = np.arange(0, 91, 3.); x, y = p[-1, 0] + d[0] * t, p[-1, 1] + d[1] * t; G = h(x, y); e = z0 - G[1]
            D['p'] = [[round(float(v), 2) for v in w] for w in (p[::-1] if back else p)]
            if abs(e) < .45: continue
            Z = z0 + g * np.minimum(t, 12) - np.sign(e) * .07 * np.maximum(0, t - 3); done = np.flatnonzero((Z - G) * np.sign(e) < .1); k = int(done[0]) if len(done) else len(t) - 1; worst.append((round(e, 1), D['n'], round(float(p[-1, 0])), round(float(p[-1, 1])), k * 3))
            new.append(dict(n=D['n'], h=round(D['w'] / 2 + 5, 1), g=0, p=[[round(float(x[i]), 2), round(float(y[i]), 2), round(float(Z[i] if i < k else G[i]), 2)] for i in range(k + 1)]))
    hit = {(int((x + s_ * 60 + OX / MPM) // SIZE), N - 1 - int((y + t_ * 60 + (1 - OY) / MPM) // SIZE)) for g in new for x, y, _ in g['p'] for s_ in (-1, 0, 1) for t_ in (-1, 0, 1)}
    M['strips'] = new + M['strips']; M['ends'] = len(new); open(W + 'mend.json', 'w').write(json.dumps(M)); print(' '.join(f'{a}/{b}' for a, b in sorted(hit)), file=open(W + 'mend.txt', 'w')); log('ends of decks raised', len(new), 'squares', len(hit)); print(sorted(worst, key=lambda q: -abs(q[0])))

# ------------------------------------------------------------------ far: the whole region at 48.2 m, for the ground beyond 1.1 km and wherever no square is
def sea(x, y):
    """metres inside the water, from the shoreline picture of the far city (5_aerial.py)"""
    global _sea
    if '_sea' not in globals(): from PIL import Image; _sea = (np.asarray(Image.open(MAP + 'water.png').convert('L')).astype(np.float32), json.load(open(MAP + 'water.json')))
    I, m = _sea; n = I.shape[1]; c = np.clip(((x - m['x0']) / m['w'] * n - .5), 0, n - 1).round().astype(int); r = np.clip((m['y1'] - y) / m['h'] * I.shape[0] - .5, 0, I.shape[0] - 1).round().astype(int); return (I[r, c] - 128) * 2
def far():
    H = grid('ground.i2', '<i2', SH); G = F // 2; own = np.zeros((NY, NX), bool); K = 10; k = G * NX // K + 1
    for x, y in wanted(): own[TY1 - y, x - TX0] = True
    X, Y = np.meshgrid(XF + np.arange(FN) * FAR, YF + np.arange(FN) * FAR); g = region(X, Y); g = np.where(sea(X, Y) > 8, -3, np.maximum(g - KERB, -.6)); mean = np.zeros((FN, FN)); land = np.zeros((FN, FN)); seen = np.zeros((FN, FN)); i0 = round((X0 - XF) / FAR * K)      # both grids share points: 10 fine cells are one far cell
    for j in range(FN):      # the mean of the land in the 48 m round each point; water where less than a third is land
        a = j * K - i0 - K // 2; r = np.arange(max(0, a), min(H.shape[0], a + K))
        if not len(r): continue
        h = np.asarray(H[r[0]:r[-1] + 1]) * STEP; w = own[r // G][:, np.arange(H.shape[1]) // G]; dry = w & (h > -1.2); c = (np.arange(H.shape[1]) + i0 + K // 2) // K
        for o, v in ((seen, w), (land, dry), (mean, np.where(dry, h, 0))): o[j] += np.bincount(c, v.sum(0).astype(float), FN)
    full = K * K; z = np.where(land > .34 * seen, mean / np.maximum(land, 1), -3); t = np.clip(seen / full, 0, 1); g = np.where(seen > .5 * full, z, g); g = np.where((g < -1.2) | (g < 1) & (sea(X, Y) > 12), SEA, g); a = np.round(g / STEP).astype(np.int16)
    np.save(W + 'far.npy', a); lo, hi = folded(a); d = gzip.compress(struct.pack('<4sIddd', b'HFR1', FN, XF, YF, FAR) + lo + hi, 9, mtime=0); open(MAP + 'height-far.bin', 'wb').write(d); log('far', len(d) // 1024, 'KB, highest', round(float(g.max()), 1), 'm')
def coarse(x, y):
    global _far
    if '_far' not in globals(): _far = np.load(W + 'far.npy') * STEP
    return sample(_far, (np.asarray(x) - XF) / FAR, (np.asarray(y) - YF) / FAR)

# ------------------------------------------------------------------ tiles
def folded(h):
    """whole numbers as src/height.js unfolds them: what is left after a guess from three neighbours, low bytes, then high ones"""
    a = h.astype(np.int32); p = np.zeros_like(a); p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; r = a - p; assert np.abs(r).max() < 32768; r = np.where(r < 0, -2 * r - 1, 2 * r).astype(np.uint16); return (r & 255).astype(np.uint8).tobytes(), (r >> 8).astype(np.uint8).tobytes()
def vi(n):
    o = bytearray()
    while n > 127: o.append(n & 127 | 128); n >>= 7
    o.append(n); return bytes(o)
def blk(b): return vi(len(b)) + b
def nums(a, zig=False, sum=False):
    a = [int(v) for v in a]
    if sum: a = [v - w for v, w in zip(a, [0] + a[:-1])]
    return blk(b''.join(vi((v << 1 if v >= 0 else -2 * v - 1) if zig else v) for v in a))
def paths(P, x0, y0, steps):
    """P: arrays (x, y, z...)"""
    q = np.concatenate(P) if P else np.zeros((0, 2 + len(steps))); u = SIZE / 32768; return nums(len(p) for p in P) + nums(np.round((q[:, 0] - x0) / u), True, True) + nums(np.round((q[:, 1] - y0) / u), True, True) + b''.join(nums(np.round(q[:, 2 + k] / s), True, True) for k, s in enumerate(steps))
def save(name, T, what):
    from pmtiles.writer import Writer
    from pmtiles.tile import zxy_to_tileid, TileType, Compression
    T.sort(key=lambda t: zxy_to_tileid(Z, *t[0]))
    with open(W + name, 'wb') as f:
        w = Writer(f)
        for (x, y), d in T: w.write_tile(zxy_to_tileid(Z, x, y), d)
        w.finalize({'tile_type': TileType.UNKNOWN, 'tile_compression': Compression.GZIP, 'min_lon_e7': int(-74.27e7), 'min_lat_e7': int(40.48e7), 'max_lon_e7': int(-73.68e7), 'max_lat_e7': int(40.93e7), 'center_zoom': Z, 'center_lon_e7': int(-73.98e7), 'center_lat_e7': int(40.74e7)}, {'attribution': 'NYC Open Data', 'about': what})
    os.replace(W + name, MAP + name); n = [len(d) for _, d in T]; log(name, len(n), 'squares', round(os.path.getsize(MAP + name) / 1e6, 2), 'MB, mean', int(np.mean(n)), 'largest', max(n))
def feet_of_walls():
    """A cell is 4.8 m wide, a wall is not: between a low point and a high one the ground would lie heaped against the wall in mounds. Where no street, path or approach to a bridge runs behind it, the points behind a wall that belong to a cell it goes through take the height of its foot, those before it are no higher than the foot;
    what is missing behind the wall then is filled by src/walk/climb (shape.js, fill). -> row, column, height at most"""
    import shapely
    G = grid('ground.i2', '<i2', SH); gx, gy = corner(TX0, TY1); g2 = 2 * CELL; ways = [w for w in json.load(open(W + 'ways.json')) if w['t'] not in (4, 7, 12, 14) and len(w['p']) > 1]; M = json.load(open(W + 'mend.json')) if os.path.exists(W + 'mend.json') else dict(decks=[], strips=[]); far_ = lambda p: (lambda q, a, b: np.r_[[q[0] + a * 30], q, [q[-1] + b * 30]])(p, *((u / (np.hypot(*u) or 1)) for u in (p[0] - p[1], p[-1] - p[-2]))); D = [(far_(np.array(q['p'])[:, :2]), q['w'] / 2 + 5) for q in M['decks']] + [(np.array(q['p'])[:, :2], q['h'] + 2) for q in M['strips'] if len(q['p']) > 1]
    T = shapely.STRtree([shapely.LineString(w['p']) for w in ways] + [shapely.LineString(q[0]) for q in D]); B = np.array([max(w['w'] or 0, 3) / 2 + 1.5 if w['t'] == 6 else max(w['w'] or 0, 6) / 2 + 4.5 for w in ways] + [q[1] for q in D]); P = []
    for q in json.load(open(W + 'walls.json')):
        for p in lines(q.get('the_geom')):
            l = shapely.LineString(p).simplify(.12)
            if l.length < 4: continue
            l = np.array(shapely.segmentize(l, 1.6).coords); m = (l[1:] + l[:-1]) / 2; d = np.diff(l, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; P.append(np.c_[m, -d[:, 1], d[:, 0]])
    x, y, nx, ny = np.concatenate(P).T; at_ = lambda o: np.where(np.isnan(r := raw(x + nx * o, y + ny * o)), STEP * sample(G, (x + nx * o - gx) / g2, (y + ny * o - gy) / g2), r); a, b = at_(2.5), at_(-2.5); s_ = np.where(a < b, 1, -1); lo, hi = np.minimum(a, b), np.maximum(a, b); nx, ny = nx * s_, ny * s_      # towards the foot
    street = np.zeros(len(x), bool)
    for o in (-1.5, -4, -7):
        pt = shapely.points(x + nx * o, y + ny * o); i, j = T.query(pt, 'dwithin', 20); street[i[shapely.distance(pt[i], T.geometries.take(j)) < B[j]]] = True
    k = (hi - lo > .9) & ~street; x, y, nx, ny, lo = (v[k] for v in (x, y, nx, ny, lo)); i, j = np.floor((x - gx) / g2).astype(int), np.floor((y - gy) / g2).astype(int); R, C, V = [], [], []
    for a in (0, 1):
        for b in (0, 1): d = (gx + (i + a) * g2 - x) * nx + (gy + (j + b) * g2 - y) * ny; R.append(j + b); C.append(i + a); V.append((lo + np.where(d > 0, np.minimum(.12 + .05 * d, .4), 0)) / STEP)
    R, C, V = (np.concatenate(v) for v in (R, C, V)); o = np.lexsort((V, C, R)); R, C, V = R[o], C[o], V[o]; f = np.r_[True, (np.diff(R) != 0) | (np.diff(C) != 0)]; log('walls stand clear', int(k.sum() * 1.6 / 1000), 'km, points', int(f.sum())); return R[f], C[f], V[f]
def shipped():
    """the points as they are shipped: in the last 60 m before a square that nobody has, the ground runs into the far one. The laser's own noise is calmed: a point within 12 cm of the mean round it takes the mean, which makes the file a tenth smaller"""
    from scipy.ndimage import convolve; from scipy import ndimage as nd; K = np.array([[1, 2, 1], [2, 4, 2], [1, 2, 1]]) / 16
    H = grid('ground.i2', '<i2', SH); G = F // 2; own = np.zeros((NY + 2, NX + 2), bool); S = wanted(); FR, FC, FV = feet_of_walls()
    for x, y in S: own[TY1 - y + 1, x - TX0 + 1] = True
    def tile(x, y):
        j, i = (TY1 - y) * G - 2, (x - TX0) * G - 2; r = np.arange(j, j + G + 5); c = np.arange(i, i + G + 5); h = np.asarray(H[np.clip(r, 0, SH[0] - 1)][:, np.clip(c, 0, SH[1] - 1)]).astype(float); m = convolve(h, K); h = np.maximum(np.where(np.abs(m - h) < 6, m, h), -3 / STEP)[1:-1, 1:-1]; a_, b_ = np.searchsorted(FR, (j + 1, j + G + 4)); f_ = (FC[a_:b_] >= i + 1) & (FC[a_:b_] < i + G + 4); fr, fc = FR[a_:b_][f_] - j - 1, FC[a_:b_][f_] - i - 1; h[fr, fc] = np.minimum(h[fr, fc], FV[a_:b_][f_]); q = corner(TX0, TY1); v = np.arange(-4, G + 5); C, Q = np.meshgrid(v + i + 2, v + j + 2); w = np.asarray(H[np.clip(v + j + 2, 0, SH[0] - 1)][:, np.clip(v + i + 2, 0, SH[1] - 1)]).astype(float); wet = nd.binary_dilation((w < -2.5 / STEP) | (w < 1 / STEP) & (sea(q[0] + C * CELL * 2, q[1] + Q * CELL * 2) > 12), np.ones((3, 3)), 2)[3:-3, 3:-3]; C, Q = np.meshgrid(np.arange(-1, G + 2), np.arange(-1, G + 2)); h = np.where(wet & (h < SEA / STEP), SEA / STEP, h); o = own[TY1 - y:TY1 - y + 3, x - TX0:x - TX0 + 3]
        if not o.all():
            d = np.full(h.shape, 99.)
            for a in range(3):
                for b in range(3):
                    if not o[a, b]: d = np.minimum(d, np.hypot(np.maximum(0, np.maximum((b - 1) * G - C, C - b * G)), np.maximum(0, np.maximum((a - 1) * G - Q, Q - a * G))))
            t = np.clip(d / 12, 0, 1); t = t * t * (3 - 2 * t); x0, y0 = corner(x, y); h = h * t + (1 - t) * coarse(x0 + C * CELL * 2, y0 + Q * CELL * 2) / STEP
        return np.floor(h + .5 + 1e-5).astype(np.int16)      # halves always go up, whichever square asks
    return S, tile
def along(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; n = max(2, int(d[-1] / step) + 1); t = np.linspace(0, d[-1], n); return np.column_stack([np.interp(t, d, p[:, k]) for k in range(p.shape[1])]), d[-1]
def things():
    """retaining walls, step streets and closed gaps, by square"""
    import shapely
    from shapely.ops import linemerge
    A_, B, C = (collections.defaultdict(list) for _ in range(3)); home = lambda x, y: (int((x + OX / MPM) // SIZE), N - 1 - int((y + (1 - OY) / MPM) // SIZE)); ground = lambda x, y: np.where(np.isnan(r := raw(x, y)), region(x, y), r)
    RL = [w for w in json.load(open(W + 'ways.json')) if w['t'] in (1, 6, 10, 13) and len(w['p']) > 1]; RW = [shapely.LineString(w['p']) for w in RL]; RB = [max(w['w'] or 0, 3) / 2 + 1 for w in RL]; RT = shapely.STRtree(RW)
    for r in json.load(open(W + 'walls.json')):
        for p in lines(r.get('the_geom')):
            g = shapely.LineString(p).simplify(.12)
            if g.length < 2: continue
            for k in RT.query(g, 'crosses'): g = shapely.difference(g, RW[k].buffer(RB[k], cap_style='flat'))      # no wall across a street
            if g.is_empty: continue
            x0, y0, x1, y1 = g.bounds; a, b = home(x0, y0), home(x1, y1)
            for tx in range(a[0], b[0] + 1):
                for ty in range(b[1], a[1] + 1):
                    c = corner(tx, ty)
                    for l in shapely.get_parts(shapely.intersection(g, shapely.box(*c, c[0] + SIZE, c[1] + SIZE))):
                        if l.geom_type != 'LineString' or l.length < 1: continue
                        l = np.array(shapely.segmentize(l, 9).coords); d = np.gradient(l, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.c_[-d[:, 1], d[:, 0]] * 2.5; A_[tx, ty].append(np.column_stack([l, ground(*(l + n).T), ground(*(l - n).T)]))
    by = collections.defaultdict(list)
    for w in json.load(open(W + 'ways.json')):
        if w['t'] == 7 and len(w['p']) > 1: by[w['n']].append(w)
    for name, L in by.items():
        m = linemerge([shapely.LineString(w['p']) for w in L]) if len(L) > 1 else shapely.LineString(L[0]['p'])
        for l in shapely.get_parts(m):
            if l.length < 3: continue
            p, _ = along(np.array(l.coords)[:, :2], 2.4); z = ground(*p.T); z = np.median(np.stack([np.r_[z[:1], z[:-1]], z, np.r_[z[1:], z[-1:]]]), 0); q = np.c_[p, z]; q = q if z[0] <= z[-1] else q[::-1]; B[home(*l.interpolate(.5, normalized=True).coords[0])].append((name, max(w['w'] or 3 for w in L), q))
    P = json.load(open(W + 'patches.json'))
    for g in P['patches'] + P['cross']:
        p = np.array(g['p']); kind = 0 if not g['by'] else 1 if g['g'] < 0 else 2; q, _ = along(p, 5); m = p[len(p) // 2]; C[home(*m[:2])].append((g['n'], 2 * g['h'], q, float(ground(p[:, 0], p[:, 1]).min() if g['g'] < 0 else ground(p[:, 0], p[:, 1]).max()), kind))
    log('walls', sum(map(len, A_.values())), 'step streets', sum(map(len, B.values())), 'gaps', sum(map(len, C.values()))); return A_, B, C
def tiles_():
    S, tile = shipped(); A_, B, C = things(); o = only(); T = []; named = lambda L, c, extra: blk('\n'.join(g[0].title() for g in L).encode()) + nums(round(g[1] * 10) for g in L) + (nums((round(g[3] / .05) for g in L), True) + nums(g[4] for g in L) if extra else b'') + paths([g[2] for g in L], *c, [STEP])
    for t in sorted(S if not o else S & set(o)):
        c = corner(*t); lo, hi = folded(tile(*t)); T.append((t, gzip.compress(nums([1, F // 2 + 3]) + blk(lo) + blk(hi) + blk(paths(A_[t], *c, [.05, .05])) + blk(named(B[t], c, False)) + blk(named(C[t], c, True)), 9, mtime=0)))
    if o: n = [len(d) for _, d in T]; log(len(n), 'squares, mean', int(np.mean(n)), 'bytes, largest', max(n), 'smallest', min(n)); return
    save('height.pmtiles', T, 'Heights of the ground in metres over NAVD88, for src/height.js')

# ------------------------------------------------------------------ feet: where the houses stand
def unfolded(lo, hi, n):
    v = np.frombuffer(lo, np.uint8, n * n).astype(np.int64) | np.frombuffer(hi, np.uint8, n * n).astype(np.int64) << 8; r = (v >> 1 ^ -(v & 1)).reshape(n, n); return np.cumsum(np.cumsum(r, 0), 1).astype(np.int16)      # the guess from three neighbours is undone by two running sums
def reread():
    """the same squares out of the files that are shipped"""
    global _far
    P = Pieces(MAP + 'height.pmtiles'); d = gzip.decompress(open(MAP + 'height-far.bin', 'rb').read()); m = FN * FN; _far = unfolded(d[32:], d[32 + m:], FN) * STEP
    return {t for t in tiles() if P.get(*t)}, lambda x, y: reread_(P.get(x, y))
def reread_(d):
    p = 0; B = []
    for _ in range(3):
        r = s = 0
        while True:
            c = d[p]; p += 1; r |= (c & 127) << s; s += 7
            if c < 128: break
        B.append(d[p:p + r]); p += r
    return unfolded(B[1], B[2], F // 2 + 3)
def feet(again=False):
    S, tile = reread() if again or not os.path.exists(W + 'ground.i2') else shipped(); f = [Pieces(MAP + k) for k in solid_files()]; G = np.zeros((0, 6)); had = Pieces(MAP + 'feet.pmtiles') if again else None
    if not again: grades(); G = np.load(W + 'grades.npy'); G = G[np.argsort(G[:, 0], kind='stable')]
    T = []; tall = []; got = 0; near_ = collections.OrderedDict()
    def grid_of(x, y):
        if (x, y) not in near_: near_[x, y] = tile(x, y) if (x, y) in S else None
        if len(near_) > 300: near_.popitem(False)
        return near_[x, y]
    def h(x, y):      # as the page reads it, also just across the border
        out = np.empty(len(x)); u = (x + OX / MPM) / SIZE; v = (y + (1 - OY) / MPM) / SIZE; i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        for a, b in set(zip(i.tolist(), j.tolist())):
            m = (i == a) & (j == b); g = grid_of(a, N - 1 - b); out[m] = coarse(x[m], y[m]) if g is None else sample(g * STEP, (u[m] - a) * F / 2 + 1, (v[m] - b) * F / 2 + 1)
        return out
    for t in tiles():
        d = next((d for d in (p.get(*t) for p in f) if d), None)
        if not d: continue
        H = houses(d); n = H['n']; c = corner(*t); s = n; base = []; low = []; high = []; fl = []; bits = []
        for b in H['bin'].tolist(): s = (s * 31 + b) & 0xffffffff
        P = []; own = []
        for i in range(n):
            r = H['rings'][i][0] + c; e = int(H['front'][i]); k = len(r)
            if 0 <= e < k: a, b = r[e], r[(e + 1) % k]; g = (0, 1 / 5, 1 / 2, 4 / 5)[H['more'][i] >> 3 & 3] or .5; q = a + (b - a) * g; l = math.hypot(*(b - a)) or 1; q = q + np.array([b[1] - a[1], a[0] - b[0]]) / l * .4
            else: q = r.mean(0)
            w, _ = along(np.r_[r, r[:1]], 4); own.append(len(w) + 1 + k); P += [q[None], w, r]
        z = h(*np.concatenate(P).T); at = np.r_[0, np.cumsum(own)]; k = np.searchsorted(G[:, 0], H['bin'])
        for i in range(n):
            v = z[at[i]:at[i + 1]]; b = round(v[0] / STEP); base.append(b); b *= STEP; low.append(min(255, math.ceil(max(0, b - v.min()) * 20 - 1e-6))); high.append(min(255, math.ceil(max(0, v.max() - b) * 20 - 1e-6))); tall.append(v.max() - v.min()); g = G[k[i]] if k[i] < len(G) and G[k[i], 0] == H['bin'][i] and H['bin'][i] % 1000000 else None; y = 255; m = 0
            if g is not None:
                m = 1 | (g[5] > 0) << 1; d = g[4] - g[3]      # the surveyor's own two heights, so that a grid of another year does not matter
                if math.isfinite(d) and -4.95 < d < 7.6 and abs(g[3] - b) < 6: y = round(d * 20) + 100; got += 1
            fl.append(y); bits.append(m)
        if again:      # what the surveyor said of the floors and cellars stays
            d = had.get(*t); p = 0; B = []
            for _ in range(6): q, p = one(d, p); B.append(d[q:p])
            assert list(numbers(B[0])) == [1, n, s], t; fl, bits = list(B[4]), list(B[5]); got += sum(v < 255 for v in fl)
        T.append((t, gzip.compress(nums([1, n, s]) + nums(base, True, True) + blk(bytes(low)) + blk(bytes(high)) + blk(bytes(fl)) + blk(bytes(int(m) for m in bits)), 9, mtime=0)))
    log('houses', len(tall), 'floors measured', got, 'ground differs round a house by', np.round(np.percentile(tall, [50, 90, 99]), 2)); save('feet.pmtiles', T, 'Ground at the houses of solids-*.pmtiles, for src/height.js')

def one(d, p):
    r = s = 0
    while True:
        b = d[p]; p += 1; r |= (b & 127) << s; s += 7
        if b < 128: return p, p + r
def numbers(b):
    r = s = 0
    for v in b:
        r |= (v & 127) << s; s += 7
        if v < 128: yield r; r = s = 0
def feet_():
    """the feet of the houses after level: as feet, but without the city's list of grades: the floors and cellars stay as they were"""
    feet(True)
def level():
    """the courts of the parks lie level: work/level.json from scripts/17_height_level.mjs, put into the squares as they are shipped. Not one of the steps that run without a name"""
    P = Pieces(MAP + 'height.pmtiles'); L = json.load(open(W + 'level.json')); R = json.load(open(W + 'walls.json')) if os.path.exists(W + 'walls.json') else {}; T = []; n = 0      # walls.json: the retaining walls of a square, all of them, from 17_height_cuts.mjs
    for t in tiles():
        d = P.get(*t)
        if not d: continue
        c = L.get(f'{t[0]},{t[1]}', []); w = R.get(f'{t[0]},{t[1]}')
        if c or w:
            p = 0; at = [0]
            for _ in range(3):
                r = s = 0
                while True:
                    b = d[p]; p += 1; r |= (b & 127) << s; s += 7
                    if b < 128: break
                p += r; at.append(p)
            h = reread_(d); c = np.array(c, int).reshape(-1, 2); n += len(c); h.reshape(-1)[c[:, 0]] = c[:, 1]; lo, hi = folded(h); e, f = one(d, at[3]); d = d[:at[1]] + blk(lo) + blk(hi) + (blk(paths([np.array(p).reshape(-1, 4) for p in w], 0, 0, [.05, .05])) + d[f:] if w else d[at[3]:])
        T.append((t, gzip.compress(d, 9, mtime=0)))
    log('points', n); save('height.pmtiles', T, 'Heights of the ground in metres over NAVD88, for src/height.js')

def border():
    """beyond the city line the heights of the flight end in an edge of 5 to 40 m, now 200 m, now a kilometre behind the line (Mount Vernon, Pelham, Nassau): there the ground is the region's, joined to the city's at the line -> work/level.json for level"""
    from PIL import Image, ImageDraw; from scipy import ndimage as nd
    if not os.path.exists(W + 'line.json'): keep('line.json', get('https://data.cityofnewyork.us/resource/gthc-hcne.geojson?$limit=10'))
    os.makedirs(W + 'raw', exist_ok=True); G = F // 2; C = 2 * CELL; Q = 120; P = Pieces(MAP + 'height.pmtiles'); rings = [[loc(r) for r in p] for f in json.load(open(W + 'line.json'))['features'] for p in f['geometry']['coordinates']]; out = {}; pics = {}; n = 2 ** FZ * 256; most = []
    def bare(x, y):
        c = (OX + x * MPM) * n - .5; r = (OY - y * MPM) * n - .5; i, j = np.floor(c).astype(int), np.floor(r).astype(int); u, v = c - i, r - j
        def px(a, b):
            z = np.zeros(a.shape)
            for t in set(zip((a >> 8).ravel().tolist(), (b >> 8).ravel().tolist())):
                if t not in pics:
                    f = f'raw/r{t[0]}-{t[1]}.png'
                    if not os.path.exists(W + f): keep(f, get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{FZ}/{t[0]}/{t[1]}.png'))
                    q = np.asarray(Image.open(W + f).convert('RGB')).astype(np.float32); pics[t] = q[..., 0] * 256 + q[..., 1] + q[..., 2] / 256 - 32768
                m = (a >> 8 == t[0]) & (b >> 8 == t[1]); z[m] = pics[t][b[m] & 255, a[m] & 255]
            return z
        return (px(i, j) * (1 - u) + px(i + 1, j) * u) * (1 - v) + (px(i, j + 1) * (1 - u) + px(i + 1, j + 1) * u) * v
    H_ = {}
    def sq(x, y):
        if (x, y) not in H_: d = P.get(x, y); H_[x, y] = reread_(d) * STEP if d else None
        return H_[x, y]
    for tx, ty in tiles():
        if sq(tx, ty) is None: continue
        c = corner(tx, ty); lng, lat = lnglat(c[0] + SIZE / 2, c[1] + SIZE / 2)
        if not (lat > 40.86 and lng > -73.905 or lng > -73.79 and lat > 40.55): continue      # New Jersey never had other heights than the region's
        m = G + 1 + 2 * Q; I = Image.new('L', (m + 2, m + 2)); D = ImageDraw.Draw(I)
        for p in rings:
            for k, r in enumerate(p):
                q = (r - (c[0] - Q * C - C, c[1] - Q * C - C)) / C
                if q[:, 0].max() > 0 and q[:, 1].max() > 0 and q[:, 0].min() < m + 2 and q[:, 1].min() < m + 2: D.polygon([tuple(v) for v in q], fill=0 if k else 1)
        I = np.asarray(I) > 0; mine = (slice(Q, Q + G + 3), slice(Q, Q + G + 3))
        if I[mine].all(): continue
        d, (j, i) = nd.distance_transform_edt(~I, return_indices=True) if I.any() else (np.full(I.shape, 1e3), np.zeros((2, *I.shape), int)); d = d[mine]; j, i = j[mine], i[mine]; b, a = np.mgrid[0:G + 3, 0:G + 3]; had = sq(tx, ty); X, Y = c[0] + (a - 1) * C, c[1] + (b - 1) * C; g = bare(X, Y) - KERB; go = (d > 0) & (had > SEA + .06) & (g > 1.6) | (d > 0) & (g > 3); off = np.zeros(had.shape)
        if I.any():      # how much higher the city's own ground lies at the nearest place on the line, as long as that is its ground and no hole in it
            u = i + tx * 0 - Q - 1; v = j - Q - 1; z = np.full(had.shape, np.nan)
            for e in range(-1, 2):
                for f in range(-1, 2):
                    if (n_ := sq(tx + e, ty - f)) is None: continue
                    k = (u >= e * G) & (u < (e + 1) * G) & (v >= f * G) & (v < (f + 1) * G); z[k] = n_[v[k] - f * G + 1, u[k] - e * G + 1]
            o = z - (bare(c[0] + u * C, c[1] + v * C) - KERB); off = np.where(np.isfinite(o) & (np.abs(o) < 6) & (z > SEA + .06), o, 0); off = nd.gaussian_filter(off, 2)
        t = np.clip(d / 6, 0, 1); new = had * (1 - t) + (g + off * np.exp(-d * C / 200)) * t; new = np.where(go, np.maximum(new, SEA + .1), had); k = np.flatnonzero(np.abs(new - had).ravel() > .03); most.append(np.abs(new - had).ravel()[k])
        if len(k): out[f'{tx},{ty}'] = np.c_[k, np.round(new.ravel()[k] / STEP)].astype(int).ravel().tolist()
    # a point at the edge belongs to up to four squares and is the same in all of them: the first that moved it decides
    V = {}; there = {t for t in tiles() if P.get(*t)}
    for k, v in out.items():
        x, y = map(int, k.split(',')); v = np.array(v).reshape(-1, 2); r, i = v[:, 0] // (G + 3), v[:, 0] % (G + 3); e = (r < 3) | (i < 3) | (r > G - 1) | (i > G - 1)
        for a, b, z in zip((i[e] - 1 + x * G).tolist(), (r[e] - 1 + (N - 1 - y) * G).tolist(), v[e, 1].tolist()): V.setdefault((a, b), z)
    O = collections.defaultdict(dict)
    for (a, b), z in V.items():
        for x in {(a + e) // G for e in (-2, -1, 0, 1)}:
            for y in {(b + e) // G for e in (-2, -1, 0, 1)}:
                i, r = a - x * G + 1, b - y * G + 1
                if 0 <= i < G + 3 and 0 <= r < G + 3 and (x, N - 1 - y) in there: O[f'{x},{N - 1 - y}'][r * (G + 3) + i] = z
    for k, v in O.items(): had = dict(zip(out.get(k, [])[::2], out.get(k, [])[1::2])); had.update(v); out[k] = [q for p in had.items() for q in p]
    q = np.concatenate(most); log(len(out), 'squares,', len(q), 'points beyond the city line, half of them moved by less than', round(float(np.median(q)), 2), 'm,', int((q > 5).sum()), 'by more than five'); keep('level.json', json.dumps(out).encode())

STEPS = dict(fetch=fetch, unpack=unpack, shapes=shapes, bridges=bridges, ground=ground, mend=mend, ends=ends, far=far, tiles=tiles_, feet=feet)
MORE = dict(level=level, feet_=feet_, border=border)
if __name__ == '__main__':
    for k in A.step or STEPS: log('---', k); (STEPS.get(k) or MORE[k])()
