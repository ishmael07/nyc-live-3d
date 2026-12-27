#!/usr/bin/env python3
"""The same new houses in the map from above: puts what newer.py has found, in the shape 8_solids.py has built (rec-new/), into buildings-low.pmtiles and buildings-tall.pmtiles. The format of 3_buildings.py stays, tiles without a change are copied.
Usage: map_view.py [check | tones]   (check: every tile is read and written again and must come out the same; tones: nothing but the walls of the towers, as the walk has them)"""
import collections, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import fetch
from pmtiles.reader import Reader, MmapSource, all_tiles
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
LEVELS = [(12, 40000, 'buildings-tall'), (13, 32768, 'buildings-tall'), (15, 16384, 'buildings-low')]; STYLE = dict(row=1, prewar=2, glass=3, slab=4, ribbon=5, house=6, indus=7, grid=8, piers=9)
hexed = lambda h: tuple(int(h[k:k + 2], 16) for k in (1, 3, 5)); GLASS = {41: '#8195a0', 42: '#5f7f94', 43: '#5d8583', 44: '#6b5a4a'}
def read(d):
    """tile -> (bodies, trees as they are)"""
    p = 0
    def one():
        nonlocal p; r = s = 0
        while True:
            b = d[p]; p += 1; r |= (b & 127) << s; s += 7
            if not b & 128: return r
    def block(): nonlocal p; n = one(); a = d[p:p + n]; p += n; return a
    def nums(a, zig=False):
        a = np.frombuffer(a, np.uint8); e = np.flatnonzero(a < 128); st = np.r_[0, e[:-1] + 1][:len(e)]; v = np.zeros(len(e), np.int64)
        for k in range(int((e - st).max()) + 1 if len(e) else 0): m = st + k <= e; v[m] |= (a[st[m] + k] & 127).astype(np.int64) << (7 * k)
        return (v >> 1) ^ -(v & 1) if zig else v
    n, nt = nums(block()); pal = np.frombuffer(block(), np.uint8).reshape(-1, 3); sty, flags, shape, wc, rc = (block() for _ in range(5)); base, top, ex, nr, rl = (nums(block()) for _ in range(5)); XY = np.column_stack([np.cumsum(nums(block(), True)), np.cumsum(nums(block(), True))]); bits = np.frombuffer(block(), np.uint8); bits = np.stack([bits >> 2 * k & 3 for k in range(4)], 1).ravel(); trees = (nt, block(), block(), block()); v = np.r_[0, np.cumsum(rl)]; k = e = t = 0; out = []
    for i in range(n):
        R = [XY[v[q]:v[q + 1]] for q in range(k, k + nr[i])]; k += nr[i]; c = sum(map(len, R)); h = None
        if flags[i] & 2: h = bits[t:t + c]; t += c
        x = None
        if shape[i]: x = tuple(ex[e:e + 2]); e += 2
        out.append(dict(R=R, sty=sty[i], flags=flags[i], shape=shape[i], wall=tuple(int(v) for v in pal[wc[i]]), roof=tuple(int(v) for v in pal[rc[i]]), base=int(base[i]), top=int(top[i]), ex=x, hide=h))
    return out, trees, [tuple(int(v) for v in q) for q in pal]
def write(B, trees, pal):
    """the same bytes again; a colour that is not in the tile's palette yet is added, or takes the nearest if it is full"""
    pal = list(pal); at = {c: i for i, c in reversed(list(enumerate(pal)))}
    def tone(c):
        if c in at: return at[c]
        q = tuple((v >> 3) * 8 + 4 for v in c)
        if q in at: return at[q]
        if len(pal) < 255: pal.append(q); at[q] = len(pal) - 1; return at[q]
        return min(range(len(pal)), key=lambda i: sum((a - b) ** 2 for a, b in zip(pal[i], q)))
    wc, rc = [tone(b['wall']) for b in B], [tone(b['roof']) for b in B]; X = np.concatenate([r for b in B for r in b['R']]) if B else np.zeros((0, 2), np.int64); dX = np.diff(X, axis=0, prepend=np.zeros((1, 2), np.int64)); h = np.concatenate([b['hide'] for b in B if b['flags'] & 2] or [np.zeros(0, np.uint8)]).astype(np.uint8); h = np.r_[h, np.zeros(-len(h) % 4, np.uint8)].reshape(-1, 4); block = lambda x: vi(len(x)) + bytes(x)
    return b''.join(block(x) for x in (vs([len(B), trees[0]]), bytes(v for c in pal for v in c), bytes(b['sty'] for b in B), bytes(b['flags'] for b in B), bytes(b['shape'] for b in B), bytes(wc), bytes(rc), vs(b['base'] for b in B), vs(b['top'] for b in B), vs(v for b in B if b['ex'] for v in b['ex']), vs(len(b['R']) for b in B), vs(len(r) for b in B for r in b['R']), zs(dX[:, 0]), zs(dX[:, 1]), (h[:, 0] | h[:, 1] << 2 | h[:, 2] << 4 | h[:, 3] << 6).astype(np.uint8).tobytes(), *trees[1:]))
def look(c, r, tones, types):
    ty, w, fl = types[r['type']], r['wall'], c['fl']; wall = hexed(GLASS[w]) if w in GLASS else hexed(tones[w]['c'][0]); s = 'glass' if ty == 'GLS' else 'house' if ty in ('FRM', 'INF', 'RWB') and fl < 4 and c['area'] < 160 else 'row' if fl < 7 else 'grid' if seed(c['bin'], 5) < .5 else 'slab'; return STYLE[s], wall, hexed(['#a5a29b', '#b5b2ab', '#605c57'][int(seed(c['bin'], 6) * 3)])
def pieces(c, r, tones, types):
    """outline up to the lowest roof, then every step as a piece of its own: [(outline in metres, base, top)]"""
    P = polygon(r['rings']); m = c['m']; out = [(P, 0., (m['levels'][0][0] if m else c['H']))]; a = m and m['ang']
    for z, _, Q in (m['levels'][1:] if m else []):
        for q in Q: L = [np.column_stack([m['c'][0] + p[:, 0] * math.cos(a) - p[:, 1] * math.sin(a), m['c'][1] + p[:, 0] * math.sin(a) + p[:, 1] * math.cos(a)]) for p in map(np.asarray, q)]; out.append((shapely.Polygon(L[0], L[1:]), out[-1][2] if len(Q) == 1 else out[0][2], z))
    return out
def agree(F, skip, edit, tile, place, unit, old):
    """one height for both views: a house that is one piece in the map and there more than 4 m and a quarter away from its record gets the height of the record. What keeps the shape of the map in the walk (flag 14) is right by itself"""
    H = collections.defaultdict(list); n = far = many = 0; big = []
    for l in range(3):                     # all pieces that begin at the ground, by the z15 tile they lie in
        z, _, f = LEVELS[l]
        for k in [k for k in old[f] if k[0] == z]:
            x0, y0, u = unit(l, *k[1:]); E = edit.get(k); B = E[1] if E else read(gzip.decompress(old[f][k]))[0]; P = [(tuple(map(float, inner([w * u + (x0, y0) + DATUM for w in b['R']]))), i, l, k, b['top'] / 10, polygon([w * float(u) for w in b['R']]).area) for i, b in enumerate(B) if not b.get('new')]
            if P: tx, ty = tile_of(*np.array([p[0] for p in P]).T); [H[a, c].append(p) for a, c, p in zip(tx.tolist(), ty.tolist(), P)]
    lift = collections.defaultdict(list); doubt = []; J = fetch.joined(F)['lot']; floors = {int(b): float(l) for b, l, k in zip(F.b['bin'], J['nf'], J['nb']) if k < 2 and l > 0}
    for k in sorted(F.at):
        p = next((p for p in (f'{OWN}rec-new/{k[0]}_{k[1]}.pkl', f'{OWN}rec/{k[0]}_{k[1]}.pkl') if os.path.exists(p)), None); L = H.get(k)
        if not p or not L: continue
        R = [r for r in pickle.load(open(p, 'rb')) if r['bin'] not in skip and not r['flags'] & 0xc000]; t = shapely.STRtree([polygon(r['rings']) for r in R]); at, of = t.query(shapely.points([q[0] for q in L]), predicate='intersects'); by = collections.defaultdict(list); [by[j].append(i) for i, j in zip(at.tolist(), of.tolist())]
        for j, I in by.items():
            r = R[j]; h = float(r['Ht']) if r['solid'] else r['H'] / 10; hi = max(h, r['H'] / 10, float(r['city'] or 0)); q = max((L[i] for i in I), key=lambda q: q[4]); off = max(r['H'] / 10 - q[4], q[4] - hi); n += 1
            if off <= max(4, .25 * max(h, q[4])): continue
            far += 1; fl = floors.get(r['bin'], 0)      # the tax record says who is right: the outline list has wrong heights too
            young = 1800 + r['year'] >= 2010 or r['why'] in ('rebuilt since', 'newer than the lidar')      # the tax record is older than the house
            if fl and not (young and h > q[4]) and abs(math.log(3.2 * fl / max(2, q[4]))) < abs(math.log(3.2 * fl / max(2, h))): doubt.append((r['bin'], q[4], h, fl, r['area'], r['why'], len(I), 1800 + r['year'])); continue
            if len(I) > 1 or not .5 < q[5] / max(1, r['area']) < 1.6: many += 1; continue
            lift[q[3]].append((q[1], q[2], h, r)); big.append((off, r['bin'], round(q[4]), round(h)))
    done = 0
    for k, Q in lift.items():
        E = tile(Q[0][1], *k[1:]); out = set(); E.append(1)
        for i, l, h, r in Q:
            b = E[1][i] if not E[1][i].get('new') else None
            if b is None: continue
            to = 0 if h >= 55 else 1 if h >= 20 else 2; done += 1
            if to == l: b['top'] = round(h * 10); b.update(shape=0, ex=None) if b['shape'] and h < 8 else None; continue
            out.add(i); m = np.array(inner(r['rings'])); t = place(to, m - DATUM); G = tile(to, *t); x0, y0, u = unit(to, *t); g = shapely.orient_polygons(shapely.simplify(polygon(r['rings']), .15), exterior_cw=False); G.append(1)
            G[1].append(dict(R=[np.round((shapely.get_coordinates(v)[:-1] - DATUM - (x0, y0)) / u).astype(np.int64) for v in [g.exterior, *g.interiors]], sty=b['sty'] if h > 14 or b['sty'] != STYLE['house'] else STYLE['row'], flags=b['flags'] & 8, shape=0, wall=b['wall'], roof=b['roof'], base=0, top=round(h * 10), ex=None, hide=None, new=True))
        E[1][:] = [b for i, b in enumerate(E[1]) if i not in out]
    pickle.dump(doubt, open(f'{OWN}doubt.pkl', 'wb')); log(len(doubt), 'where the tax record agrees with the map: left')
    log(n, 'houses compared,', far, 'differ,', done, 'now have the height of their record,', many, 'left alone (several pieces)'); log(sorted(big, key=lambda q: -q[0])[:12])
def painted(old):
    """a tower keeps its look when one walks up to it: all pieces of a house of 60 m and more in the city that stands far away take the wall of its record, or that of the famous houses (skin/known.js)"""
    import subprocess
    TJ = json.load(open(f'{MAP}../walk/tones.json')); T = {t['id']: t for t in TJ['tones']}; R = []; seen = np.zeros(4, int); gone = []
    js = "import('./src/walk/city/skin/known.js').then((m) => console.log(JSON.stringify(Object.fromEntries(Object.entries(m.KNOWN).map(([b, k]) => [b, [k.type ? m.frontOf(k.type) : -1, k.wall ?? -1, k.c?.[0] || '', !!k.bars]])))))"; K = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True, cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')).stdout)
    for f in sorted(os.listdir(f'{OWN}rec')):
        for r in take(f'{OWN}rec/{f}'):
            if r['flags'] >> 15 & 1 or not max(float(r['Ht'] or 0), r['H'] / 10) >= 60: continue
            ty, w, k = TJ['types'][r['type']], r['wall'], K.get(str(r['bin']), [-1, -1, '', False]); w = k[1] if k[1] >= 0 else w; glass = ty == 'GLS' if k[0] < 0 else k[0] == 3
            c = GLASS[w] if w in GLASS else T[w]['c'][0]      # seen from far away a pane is the sky in it, not its dark colour
            if k[2] and not (glass or w in GLASS and not k[3]): c = k[2]
            R.append((polygon(r['rings']), hexed(c), glass, ty in ('SET', 'LIM'), r['bin']))
    t = shapely.STRtree([q[0] for q in R]); new = {}
    for key, d in old.items():
        z, x, y = key; l = [v[0] for v in LEVELS].index(z); s = 1 / 2 ** z / MPM; o = np.array([(x / 2 ** z - OX) / MPM, -((y + 1) / 2 ** z - OY) / MPM]) + DATUM; B, trees, pal = read(gzip.decompress(d)); n = 0
        if not B: continue
        at, of = t.query(shapely.points([inner([w * (s / LEVELS[l][1]) + o for w in b['R']]) for b in B]), predicate='intersects'); mine = dict(zip(at.tolist(), of.tolist()))
        for i, b in enumerate(B):
            if i not in mine: continue
            _, wall, glass, piers, _ = R[mine[i]]; was = b['sty'] == STYLE['glass']; far = math.dist(b['wall'], wall); gone.append(far); seen += (1, was != glass, far > 45, 0)
            if was == glass and far < 8: continue      # as near as the palette of a tile comes
            b['wall'] = wall; n += 1
            if was != glass: b['sty'] = STYLE['glass'] if glass else STYLE['piers'] if piers else STYLE['grid']
        if n: new[key] = gzip.compress(write(B, trees, pal), 9, mtime=0); seen[3] += n
    log(len(R), 'towers,', seen[0], 'pieces,', seen[1], 'were glass in one view only,', seen[2], 'more than 45 of 255 apart (middle', round(float(np.median(gone))), '),', seen[3], 'painted'); return new
def main(a):
    old = {f: {(z, x, y): d for (z, x, y), d in all_tiles(Reader(MmapSource(open(f'{MAP}{f}.pmtiles', 'rb'))).get_bytes)} for f in ('buildings-tall', 'buildings-low')}
    if a[:1] == ['check']:
        n = bad = 0
        for f, D in old.items():
            for k, d in D.items():
                raw = gzip.decompress(d); n += 1; bad += write(*read(raw)) != raw
        return log(n, 'tiles,', bad, 'differ')
    if a[:1] == ['tones']: n = painted(old['buildings-tall']); old['buildings-tall'].update(n); return save({'buildings-tall': old['buildings-tall']}, {'buildings-tall': len(n)})
    C = pickle.load(open(f'{OWN}newer.pkl', 'rb')); TJ = json.load(open(f'{MAP}../walk/tones.json')); tones = {t['id']: t for t in TJ['tones']}; F = footprints(); recs = {}; edit = {}
    def tile(l, x, y):
        z, _, f = LEVELS[l]; k = (z, x, y)
        if k not in edit: d = old[f].get(k); edit[k] = [l, *(read(gzip.decompress(d)) if d else ([], (0, b'', b'', b''), []))]
        return edit[k]
    def place(l, p): z = LEVELS[l][0]; return int((OX + p[0] * MPM) * 2 ** z), int((OY - p[1] * MPM) * 2 ** z)
    def unit(l, x, y): z, e, _ = LEVELS[l]; s = 1 / 2 ** z / MPM; return (x / 2 ** z - OX) / MPM, -((y + 1) / 2 ** z - OY) / MPM, s / e
    n = gone = 0
    for c in C:
        R = c['rings'] or F.rings(c['i']); m = R[0].mean(0); k = tuple(int(v[0]) for v in tile_of(m[:1], m[1:]))
        own = {c['bin'], int(F.b['bin'][c['i']]) if c['i'] >= 0 else 0}
        def of(k):
            if k not in recs: p = f'{OWN}rec-new/{k[0]}_{k[1]}.pkl'; recs[k] = pickle.load(open(p, 'rb')) if os.path.exists(p) else []; len(recs) > 9 and recs.pop(next(iter(recs)))
            return [r for r in recs[k] if r['bin'] in own]
        r = min(of(k) or [r for i in (-1, 0, 1) for j in (-1, 0, 1) for r in of((k[0] + i, k[1] + j))], key=lambda r: np.hypot(*(r['rings'][0].mean(0) - m)), default=None)
        if r is None: log('no record of', c['bin']); continue
        out = shapely.union_all([polygon(R)] + [polygon(F.rings(i)) for i in c['gone']]).buffer(.6); shapely.prepare(out)
        for l in range(3):      # what stands there now
            for t in {place(l, (m[0] + u, m[1] + v)) for u in (-60, 0, 60) for v in (-60, 0, 60)}:
                E = tile(l, *t); x0, y0, u = unit(l, *t); keep = []
                for b in E[1]:
                    q = b['R'][0]; near = abs(q[0][0] * u + x0 - m[0]) < 150 and abs(q[0][1] * u + y0 - m[1]) < 150
                    if near and not b.get('new') and shapely.contains_xy(out, *(np.array(inner([w * u + (x0, y0) + DATUM for w in b['R']])))): gone += 1; continue
                    keep.append(b)
                if len(keep) != len(E[1]): E[1] = keep; E.append(1)
        st, wall, roof = look(c, r, tones, TJ['types']); Q = pieces(c, {**r, 'rings': R}, tones, TJ['types']); top = Q[-1][2]; l = 0 if top >= 55 else 1 if top >= 20 else 2; t = place(l, m - DATUM); E = tile(l, *t); x0, y0, u = unit(l, *t); E.append(1); n += 1
        for i, (g, z0, z1) in enumerate(Q):
            g = shapely.orient_polygons(shapely.simplify(g, .15), exterior_cw=False); L = [np.round((shapely.get_coordinates(v)[:-1] - DATUM - (x0, y0)) / u).astype(np.int64) for v in [g.exterior, *g.interiors]]; E[1].append(dict(R=L, sty=st, flags=8 if i + 1 < len(Q) or g.area < 160 else 0, shape=0, wall=wall, roof=roof, base=round(z0 * 10), top=round(z1 * 10), ex=None, hide=None, new=True))
    log(n, 'houses set,', gone, 'pieces taken away'); new = collections.Counter()
    agree(F, {c['bin'] for c in C}, edit, tile, place, unit, old)
    for k, E in edit.items():
        if len(E) > 4: l, B, trees, pal = E[:4]; old[LEVELS[l][2]][k] = gzip.compress(write(B, trees, pal), 9, mtime=0); new[LEVELS[l][2]] += 1
    old['buildings-tall'].update(painted(old['buildings-tall'])); save(old, new)
def save(old, new):
    for f, D in old.items():
        p = f'{MAP}{f}.pmtiles'; r = Reader(MmapSource(open(p, 'rb'))); h, meta = r.header(), r.metadata()
        with open(p + '.t', 'wb') as o:
            w = Writer(o)
            for k in sorted(D, key=lambda k: zxy_to_tileid(*k)): w.write_tile(zxy_to_tileid(*k), D[k])
            w.finalize({q: h[q] for q in ('tile_type', 'tile_compression', 'min_lon_e7', 'min_lat_e7', 'max_lon_e7', 'max_lat_e7', 'center_zoom', 'center_lon_e7', 'center_lat_e7')}, meta)
        os.replace(p + '.t', p); log(f, new[f], 'of', len(D), 'tiles new,', round(os.path.getsize(p) / 1e6, 2), 'MB')
if __name__ == '__main__': main(sys.argv[1:])
