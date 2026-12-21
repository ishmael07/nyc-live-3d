#!/usr/bin/env python3
"""NYC map pipeline, step 5: the city seen from far. See 1_download.py.

aerial.pmtiles  z8-13 raster (512 px WebP) computed from the same data as the 3D city: every roof in its own colour with its
                sun shadow, every street, yard, park and tree. It is what you see at zooms where 3D houses would be too small.
lights.pmtiles  the same at night: street lamps and lit windows as a transparent overlay.
water.png       signed distance to the shoreline, used by the water shader (src/city/water.js).
"""
import io, json, math, os, pickle, time
import numpy as np, shapely, pyarrow.parquet as pq
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); IN = f'{HERE}/../.cache/overture/'; TMP = f'{HERE}/../.cache/tmp/'; OUT = f'{HERE}/../public/data/map/'
t0 = time.time(); log = lambda *a: print(f'[{time.time()-t0:4.0f}s]', *a, flush=True)
Z, TS, SS = 13, 512, 2
mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + lat * math.pi / 360))) / 360
LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (40075016.68557849 * math.cos(math.radians(LAT0))); OX, OY = mx(LNG0), float(my(LAT0))
n = 2 ** Z; X0, X1 = int(mx(-74.27) * n), int(mx(-73.68) * n) + 1; Y0, Y1 = int(my(40.93) * n), int(my(40.48) * n) + 1
W, H = (X1 - X0) * TS * SS, (Y1 - Y0) * TS * SS; PPM = n * MPM * TS * SS          # pixels per metre
log(W, H, f'{1/PPM:.2f} m/px')
def ll(g): return shapely.transform(g, lambda c: np.column_stack([(mx(c[:, 0]) * n - X0) * TS * SS, (my(c[:, 1]) * n - Y0) * TS * SS]))
def lo(c): return np.column_stack([((c[:, 0] * MPM + OX) * n - X0) * TS * SS, ((OY - c[:, 1] * MPM) * n - Y0) * TS * SS])
C = dict(ground=(178, 173, 162), yard=(128, 142, 98), park=(122, 148, 90), cemetery=(134, 156, 108), golf=(134, 166, 92), wood=(74, 104, 58), wetland=(132, 144, 104), scrub=(114, 134, 82), grass=(134, 160, 98), garden=(126, 152, 90), sand=(214, 200, 164),
         dirt=(172, 154, 126), rock=(160, 154, 142), playground=(150, 128, 114), track=(160, 98, 78), plaza=(196, 190, 178), parking=(134, 132, 130), campus=(184, 182, 166), industrial=(168, 163, 154), pier=(168, 156, 138), pitch=(118, 154, 86))
img = Image.new('RGB', (W, H), C['ground']); d = ImageDraw.Draw(img)
def poly(dr, g, fill, hole=None):
    for p in shapely.get_parts(g):
        if p.geom_type != 'Polygon': continue
        c = np.asarray(p.exterior.coords)
        if len(c) > 2: dr.polygon(c.ravel().tolist(), fill=fill)
water = Image.new('L', (W, H), 0); dw = ImageDraw.Draw(water)
land = {}; waters = []; roads = []; piers = []
for line in open(TMP + 'basemap.geojsonl'):
    f = json.loads(line); l = f['tippecanoe']['layer']; p = f['properties']
    if l == 'land' and p['k'] != 'pier': land.setdefault(p.get('o', 5), []).append((f['geometry'], p))
    elif l == 'land': piers.append(f['geometry'])
    elif l == 'water' and p['k'] != 'pool': waters.append(f['geometry'])
    elif l == 'road' and p.get('s') != 't': roads.append((f['geometry'], p))
G = lambda gs: ll(np.array([shapely.geometry.shape(g) for g in gs], dtype=object))
for o in sorted(land):
    gs = G([g for g, _ in land[o]])
    for g, (_, p) in zip(gs, land[o]): poly(d, g, C.get(p['k'], C['ground']))
log('land')
def wpoly(g):   # respects islands: draw on a scratch mask only when there are holes
    for p in shapely.get_parts(g):
        if p.geom_type != 'Polygon': continue
        dw.polygon(np.asarray(p.exterior.coords).ravel().tolist(), fill=255)
        for r in p.interiors: dw.polygon(np.asarray(r.coords).ravel().tolist(), fill=0)
for g in sorted(G(waters), key=lambda g: -g.area): wpoly(g)
for g in G(piers): poly(dw, g, 0); poly(d, g, C['pier'])
glow = Image.new('L', (W, H), 0); dg = ImageDraw.Draw(glow)
gs = G([g for g, _ in roads]); order = sorted(range(len(roads)), key=lambda i: roads[i][1].get('w', 5))
for i in order:
    p = roads[i][1]; w = max(1, round((p.get('w', 5) + (0 if p['c'] == 'service' else 1)) * PPM)); col = (126, 125, 124) if p['c'] in ('motorway', 'trunk') else (108, 108, 109) if p['c'] != 'service' else (134, 132, 128)
    for q in shapely.get_parts(gs[i]):
        c = np.asarray(q.coords).ravel().tolist(); d.line(c, fill=col, width=w, joint='curve')
        if p['c'] != 'service' or p.get('sub') is None: dg.line(c, fill=230 if p['c'] in ('motorway', 'trunk', 'primary', 'secondary') else 130 if p['c'] != 'service' else 50, width=max(1, w - 1))
        if p.get('s') == 'b': dw.line(c, fill=0, width=w + 2)
log('roads')
city = pickle.load(open(TMP + 'city.pkl', 'rb')); cg = shapely.from_wkb(city['geom']); cg = shapely.transform(cg, lo); top, roof, base = city['top'], city['roof'], city['base']
# context buildings that have no 3D tile (New Jersey, Nassau, Westchester)
bt = pq.read_table(IN + 'building.parquet', columns=['geometry', 'height', 'bbox']); bb = bt['bbox'].combine_chunks(); bx = np.asarray(bb.field('xmin')); by = np.asarray(bb.field('ymin'))
bg = ll(shapely.from_wkb(bt['geometry'].to_numpy(zero_copy_only=False))); bh = np.nan_to_num(np.array(bt['height'].to_pylist(), float), nan=7)
rng = np.random.default_rng(5); shade = Image.new('L', (W, H), 0); ds = ImageDraw.Draw(shade)
kx, ky = -.42 * PPM, -.5 * PPM                                     # shadow offset per metre of height: sun in the south-east
def shadow(c, h):
    o = np.array([kx, ky]) * h; hull = np.concatenate([c, c + o]); ds.polygon(c.ravel().tolist(), fill=150); ds.polygon((c + o).ravel().tolist(), fill=150)
    for a, b in zip(c, c[1:]): ds.polygon([*a, *b, *(b + o), *(a + o)], fill=150)
lights = np.zeros((H // SS, W // SS), np.float32)
have = shapely.STRtree(shapely.centroid(cg)); q = np.unique(have.query(bg, predicate='contains')[0]); rest = np.ones(len(bg), bool); rest[q] = False
for g, h in zip(bg[rest], bh[rest]):
    g = max(shapely.get_parts(g), key=lambda p: p.area); c = np.asarray(g.exterior.coords)
    if g.area > 6: shadow(c, min(h, 40))
for g, h in zip(cg, top):
    if h > 3: shadow(np.asarray(g.exterior.coords), h)
log('shadows')
a = np.array(img); shade = np.asarray(shade.filter(ImageFilter.BoxBlur(.6)))
for y in range(0, H, 512):                                         # in strips: the full image does not fit in memory as floats
    k = shade[y:y + 512, :, None].astype(np.float32) / 255; a[y:y + 512] = (a[y:y + 512] * (1 - .72 * k) + k * np.array([6, 9, 16], np.float32)).clip(0, 255)
img = Image.fromarray(a); del a, shade; d = ImageDraw.Draw(img)
pal = [(150, 147, 141), (118, 114, 110), (166, 162, 155), (104, 100, 98), (138, 128, 118)]
for g in bg[rest]:
    g = max(shapely.get_parts(g), key=lambda p: p.area)
    if g.area > 3: d.polygon(np.asarray(g.exterior.coords).ravel().tolist(), fill=pal[int(rng.integers(5))])
for i in np.argsort(top, kind='stable'):
    g = cg[i]; c = np.asarray(g.exterior.coords).ravel().tolist(); d.polygon(c, fill=tuple(int(min(255, v * 1.04)) for v in roof[i]))
    if len(g.interiors): [d.polygon(np.asarray(r.coords).ravel().tolist(), fill=(92, 90, 84)) for r in g.interiors if len(r.coords) > 3]
log('roofs')
T = lo(city['trees']); R = np.maximum(.9, city['size'] * 3.4 * PPM)
for (x, y), r, k in zip(T, R, rng.integers(0, 4, len(T))): d.ellipse([x - r, y - r, x + r, y + r], fill=((74, 98, 54), (86, 110, 62), (66, 90, 50), (94, 112, 66))[k])
log('trees')
# night: lamps along the streets, windows by floor area
gl = np.asarray(glow.resize((W // SS, H // SS), Image.BOX)).astype(np.float32) / 255; L = gl * .55 + gaussian_filter(gl, 1.6) * .9 + gaussian_filter(gl, 7) * .6
cc = shapely.get_coordinates(shapely.centroid(cg)) / SS; vol = city['area'] * np.maximum(3, top - base); cnt = np.minimum(60, vol / 2600 + (rng.random(len(vol)) < .3)).astype(int); ix = np.repeat(np.arange(len(cg)), cnt); sp = np.sqrt(city['area'][ix]) * PPM / SS * .5
px = (cc[ix] + rng.uniform(-1, 1, (len(ix), 2)) * sp[:, None]).astype(int); ok = (px[:, 0] >= 0) & (px[:, 1] >= 0) & (px[:, 0] < W // SS) & (px[:, 1] < H // SS)
np.add.at(L, (px[ok, 1], px[ok, 0]), rng.uniform(.15, .75, ok.sum())); L = gaussian_filter(L, .45); L *= 1 - np.asarray(water.resize((W // SS, H // SS), Image.BOX)) / 255. * .97
warm = np.stack([np.full(L.shape, 255), 196 + 34 * np.clip(L - .7, 0, 1), 124 + 80 * np.clip(L - .7, 0, 1), np.clip(L, 0, 1) ** .9 * 225], -1).clip(0, 255).astype(np.uint8); lit = Image.fromarray(warm, 'RGBA'); del L, gl, warm
log('lights')
# shoreline distance field (metres, +inside water), 2048 px wide, 8 bit: 128 + d / 2
m = np.asarray(water.resize((W // 4, H // 4), Image.BOX)) > 127; mp = 4 / PPM; sd = (edt(m) - edt(~m)) * mp
Image.fromarray((128 + sd / 2).clip(0, 255).astype(np.uint8)).resize((2048, round(2048 * H / W)), Image.BILINEAR).save(OUT + 'water.png', optimize=True)
json.dump({'x0': (X0 / n - OX) / MPM, 'y1': -(Y0 / n - OY) / MPM, 'w': (X1 - X0) / n / MPM, 'h': (Y1 - Y0) / n / MPM}, open(OUT + 'water.json', 'w'))
aer = img.resize((W // SS, H // SS), Image.LANCZOS); del img
# fade out towards the edge of the data so that no hard frame is visible from high up
bx0, bx1 = (mx(-74.27) * n - X0) * TS, (mx(-73.68) * n - X0) * TS; by0, by1 = (my(40.93) * n - Y0) * TS, (my(40.48) * n - Y0) * TS; F = 2600 * PPM / SS
fx = np.clip(np.minimum(np.arange(W // SS) - bx0, bx1 - np.arange(W // SS)) / F, 0, 1); fy = np.clip(np.minimum(np.arange(H // SS) - by0, by1 - np.arange(H // SS)) / F, 0, 1); fade = np.outer(fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx))
aer.putalpha(Image.fromarray((fade * 255).astype(np.uint8))); la = np.asarray(lit)[..., 3]; lit.putalpha(Image.fromarray((la * fade).astype(np.uint8)))
def pyramid(im, name, q, day):
    tiles = []; z = Z; x0, y0 = X0, Y0
    while z >= 8:
        a = np.asarray(im)
        for ty in range(a.shape[0] // TS):
            for tx in range(a.shape[1] // TS):
                t = a[ty * TS:ty * TS + TS, tx * TS:tx * TS + TS]
                if t[..., 3].max() < 6: continue
                if t.shape[2] == 4 and t[..., 3].min() == 255: t = t[..., :3]
                b = io.BytesIO(); Image.fromarray(t).save(b, 'WEBP', quality=q, method=6, alpha_quality=60, exact=False); tiles.append((zxy_to_tileid(z, x0 + tx, y0 + ty), b.getvalue()))
        z -= 1; px_, py_ = (x0 % 2) * TS, (y0 % 2) * TS; w, h = im.size[0] + px_, im.size[1] + py_; w += -w % (2 * TS); h += -h % (2 * TS)
        big = Image.new(im.mode, (w, h), (150, 152, 132, 0) if day else (255, 196, 124, 0)); big.paste(im, (px_, py_)); im = big.resize((w // 2, h // 2), Image.LANCZOS if day else Image.BOX); x0 //= 2; y0 //= 2
    tiles.sort()
    with open(OUT + name, 'wb') as f:
        wr = Writer(f)
        for i, b in tiles: wr.write_tile(i, b)
        wr.finalize({'tile_type': TileType.WEBP, 'tile_compression': Compression.NONE, 'min_lon_e7': int(-74.27e7), 'min_lat_e7': int(40.48e7), 'max_lon_e7': int(-73.68e7), 'max_lat_e7': int(40.93e7), 'center_zoom': 12, 'center_lon_e7': int(-73.98e7), 'center_lat_e7': int(40.74e7)}, {})
    log(name, f'{os.path.getsize(OUT + name)/1e6:.1f} MB', len(tiles), 'max', max(len(b) for _, b in tiles))
pyramid(aer, 'aerial.pmtiles', 62, True); pyramid(lit, 'lights.pmtiles', 50, False)
