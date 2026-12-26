#!/usr/bin/env python3
"""NYC map pipeline, step 18: what the city's own lists say about the street of today -> public/data/map/facts.pmtiles, one small text (JSON) per z15 tile, read by src/walk/facts.js.
Needs the downloads of 6_city_data.py (env NYC says where) and the lists of `python3 scripts/facts/fetch.py`, and .cache/overture/infrastructure.parquet (1_download.py).
Every list is flat; places are decimetres from the south-west corner of the tile.
  c  crossings: x, y, bits (facts/controls.py), direction of the main street (64 to a full turn), way to the middle of the whole junction dx, dy, number of legs with a stop sign, their directions
  h  humps: x, y, degrees, kind    t  calmed turns: x, y    d  tables outside: x, y, degrees, kind    g  rain gardens: x, y, length, width, kind    m  painted crossings: x, y, style
  p  plazas: rings of x, y         s  courts: x, y, tenths of a degree, length, width, sport, ground
`python3 scripts/18_facts.py d h` makes only these lists again and keeps all others as they are in the file."""
import collections, gzip, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, shapely
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from facts import controls, courts, street
from facts.common import ROOT, SIZE, corner, loc, tile
OUT = f'{ROOT}/public/data/map/facts.pmtiles'
def lights(put, dm):
    """crossings with what stands there"""
    out, v, G, by, names = controls.build(); P, W = controls.crossings(); mid, main_ = {}, {}
    for g in set(G.tolist()):
        I = np.flatnonzero(G == g); mid[g] = P[I].mean(0); w = max((w for i in I for w in W[i]), key=lambda w: (w[2], w[1])); main_[g] = round((w[0] % math.pi) / (2 * math.pi) * 64) % 32
    for i, (x, y, b, L) in enumerate(out): m = mid[G[i]]; put('c', x, y, [b, main_[G[i]], dm(m[0] - x), dm(m[1] - y), len(L), *L], 45)
def main():
    T = collections.defaultdict(lambda: collections.defaultdict(list)); dm = lambda v: round(v * 10)
    def put(k, x, y, rest, pad=0):
        for tx, ty in {tile(x + a, y + b) for a in (-pad, pad) for b in (-pad, pad)}: X, Y = corner(tx, ty); T[tx, ty][k] += [dm(x - X), dm(y - Y), *rest]
    only = set(sys.argv[1:]); do = lambda k: not only or k in only
    if only:
        from pmtiles.reader import MmapSource, Reader, all_tiles
        with open(OUT, 'rb') as f:
            for (_, tx, ty), z in all_tiles(MmapSource(f)):
                for k, L in json.loads(gzip.decompress(z)).items():
                    if k not in only: T[tx, ty][k] = L
    if do('c'): lights(put, dm)
    for k, L, pad in (('h', street.humps, 25), ('t', street.turns, 25), ('d', street.dining, 40), ('g', street.gardens, 0), ('m', street.marks, 20), ('s', courts.courts, 0)):
        for r in L() if do(k) else (): put(k, r[0], r[1], [int(q) for q in r[2:]], pad)
    for name, p in street.plazas() if do('p') else ():
        x0, y0, x1, y1 = p.bounds; a, b = tile(x0, y1), tile(x1, y0)
        for tx in range(a[0], b[0] + 1):
            for ty in range(a[1], b[1] + 1): X, Y = corner(tx, ty); T[tx, ty]['p'].append([dm(v) for q in shapely.get_coordinates(p.exterior)[:-1] for v in (q[0] - X, q[1] - Y)])
    f = open(OUT + '.t', 'wb'); w = Writer(f); n = 0; sizes = []
    for (tx, ty) in sorted(T, key=lambda k: zxy_to_tileid(15, *k)): z = gzip.compress(json.dumps(T[tx, ty], separators=(',', ':')).encode(), 9, mtime=0); sizes.append(len(z)); w.write_tile(zxy_to_tileid(15, tx, ty), z); n += 1
    w.finalize(dict(tile_type=TileType.UNKNOWN, tile_compression=Compression.GZIP, min_zoom=15, max_zoom=15, min_lon_e7=-742600000, min_lat_e7=404900000, max_lon_e7=-736900000, max_lat_e7=409200000, center_zoom=15, center_lon_e7=-739800000, center_lat_e7=407400000), dict(name='NYC street facts', attribution='NYC Open Data, OpenStreetMap')); f.close(); os.replace(OUT + '.t', OUT)
    print(f'{n} tiles, {os.path.getsize(OUT) / 1e3:.0f} KB, largest {max(sizes) / 1e3:.1f} KB', {k: sum(len(t[k]) for t in T.values()) for k in 'chtdgmsp'})
if __name__ == '__main__': main()
