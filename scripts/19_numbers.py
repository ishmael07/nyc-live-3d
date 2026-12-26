#!/usr/bin/env python3
"""NYC map pipeline, step 19: every house number of a house that has more than one, at its own door, and the one number of a house whose record has another -> public/data/walk/numbers.pmtiles. From the city's address points (uf93-f8nk, fetched by scripts/facts/fetch.py doors).
One z15 tile, the squares of the house records: numbers as varints, n of houses, then per house: building number less the one before, how many, and per number x, y (decimetres from the south-west corner, the first from there, the others from the one before, zigzag) and the number less the one before (zigzag). Queens numbers 83-28 are 100000 + 8328 as in scripts/solids. Reader: src/walk/city/numbers.js"""
import collections, gzip, json, os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'solids'))
from common import *
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
def number(s):
    m = re.match(r'\s*(\d+)(?:-(\d+))?', s or '')
    if not m: return 0
    n = int(m[1]); return (100000 + n * 100 + int(m[2]) if len(m[2]) == 2 and n < 1000 else 0) if m[2] else n if n < 100000 else 0
def known():
    """the number each house has in its own record, from the list that `node scripts/facts/ours.mjs .cache/truth city` writes. A house whose only number is right there needs no line here"""
    p = f'{ROOT}/.cache/truth/city.csv'; o = collections.defaultdict(set)
    if os.path.exists(p):
        for l in open(p): v = l.rstrip().split(','); o[int(v[0])].add(int(v[-1]))
    return o
def main():
    rec = known()
    L = json.load(gzip.open(f'{ROOT}/.cache/facts/doors.json.gz')); H = collections.defaultdict(dict); P = loc(np.array([r['the_geom']['coordinates'] for r in L], float)) + DATUM
    for r, p in zip(L, P):
        b, n = ident(r.get('bin')), number(r.get('house_number'))
        if b % 1000000 and n: H[b].setdefault((n, r.get('full_street_name')), p)
    T = collections.defaultdict(list); k = 0
    for b, N in H.items():
        only = len(N) < 2 or len({n for n, _ in N}) < 2
        if only and (not rec.get(b) or next(iter(N))[0] in rec[b]): continue
        Q = [(n, *p) for (n, _), p in N.items()]; keep = []
        for q in sorted(Q):
            if not any(abs(q[1] - o[1]) + abs(q[2] - o[2]) < 1.2 for o in keep): keep.append(q)
        if len(keep) < 2 and not only and next(iter(N))[0] in rec.get(b, ()): continue
        x, y = (int(v[0]) for v in tile_of([np.mean([q[1] for q in keep])], [np.mean([q[2] for q in keep])])); T[x, y].append((b, keep[:24])); k += len(keep[:24])
    out = {}
    for t, B in T.items():
        x0, y0 = corner(*t); B.sort(key=lambda b: b[0]); d = vi(len(B)); last = 0
        for b, N in B:
            d += vi(b - last) + vi(len(N)); last = b; a = c = e = 0
            for n, x, y in N: u, v = round((x - x0) * 10), round((y - y0) * 10); d += zz(u - a) + zz(v - c) + zz(n - e); a, c, e = u, v, n
        out[t] = gzip.compress(d, 9, mtime=0)
    p = f'{MAP}../walk/numbers.pmtiles'
    with open(p + '.t', 'wb') as f:
        w = Writer(f)
        for t in sorted(out, key=lambda t: zxy_to_tileid(Z, *t)): w.write_tile(zxy_to_tileid(Z, *t), out[t])
        w.finalize(dict(tile_type=TileType.UNKNOWN, tile_compression=Compression.GZIP, min_zoom=Z, max_zoom=Z, min_lon_e7=int(-74.27e7), min_lat_e7=int(40.49e7), max_lon_e7=int(-73.68e7), max_lat_e7=int(40.93e7), center_zoom=Z, center_lon_e7=int(-73.98e7), center_lat_e7=int(40.74e7)), dict(credit='Address points: NYC Open Data (OTI), modified'))
    os.replace(p + '.t', p); log(len(L), 'points,', sum(len(b) for b in T.values()), 'houses with', k, 'numbers,', len(out), 'tiles,', os.path.getsize(p), 'bytes')
main()
