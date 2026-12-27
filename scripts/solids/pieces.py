#!/usr/bin/env python3
"""Houses that the lidar of 2017 did not see as they are today kept the shape of the first map in the walk (flag 14): right in its steps, but without windows, doors, shops and lobby, and some with a wrong height. Here their pieces are read once more and become a solid record like that of all others, so that the walk builds the house from the ground up.
8_solids.py asks whole() for every tile it makes. Usage by itself: pieces.py   changes the finished records in .cache/solids/rec/ (a second run changes nothing), then PACK=1 8_solids.py packs the files anew."""
import collections, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import map_view, pack
from pmtiles.reader import Reader, MmapSource
_t, _r = {}, {}
def tile(d, l, x, y):
    """the pieces of one tile of the first map: outline (metres), base, top, shape of the roof (3_buildings.py), its height"""
    if (l, x, y) in _t: return _t[l, x, y]
    z, ext, f = map_view.LEVELS[l]
    if f not in _r: _r[f] = Reader(MmapSource(open(f'{d}{f}.pmtiles', 'rb')))
    v = _r[f].get(z, x, y); out = []
    if v:
        s = 1 / 2 ** z / MPM; o = np.array([(x / 2 ** z - OX) / MPM, -((y + 1) / 2 ** z - OY) / MPM]) + DATUM
        for b in map_view.read(gzip.decompress(v))[0]: R = [w * (s / ext) + o for w in b['R']]; out.append(dict(R=R, at=np.array(inner(R)), base=b['base'] / 10, top=b['top'] / 10, shape=b['shape'], ex=b['ex'], wall=b['wall']))
    if len(_t) > 80: _t.clear()
    _t[l, x, y] = out; return out
def near(d, box):
    out = []
    for l, (z, _, _) in enumerate(map_view.LEVELS):
        X, Y = np.array([box[0] - 40, box[2] + 40]) - DATUM[0], np.array([box[1] - 40, box[3] + 40]) - DATUM[1]; a = np.floor((OX + X * MPM) * 2 ** z).astype(int); b = np.floor((OY - Y * MPM) * 2 ** z).astype(int)
        for q in range(a[0], a[1] + 1):
            for w in range(b[1], b[0] + 1): out += [p for p in tile(d, l, q, w) if box[0] < p['at'][0] < box[2] and box[1] < p['at'][1] < box[3]]
    return out
def solidify(g): return [] if g is None or g.is_empty else [q for q in (shapely.get_parts(shapely.make_valid(g))) if q.geom_type == 'Polygon' and q.area > 12] if g.geom_type != 'GeometryCollection' else [q for v in shapely.get_parts(g) for q in solidify(v)]
def model(P, R):
    """pieces of one house and its outline -> roof model in the form of roofs.py, ground at 0. None where the pieces do not say more than the outline"""
    F = shapely.make_valid(polygon(R)); L = []
    for p in P:
        g = shapely.make_valid(polygon(p['R'])); z = p['top']; rh = p['ex'][0] / 10 if p['ex'] else 0
        if p['shape'] in (3, 4) and rh > 3 and z - rh > p['base'] - .1:            # a pyramid or a dome: in steps, drawn in towards its middle
            c = np.array(g.centroid.coords[0]); n = min(5, max(3, int(rh / 4)))
            for k in range(n): s = (1 - (k + .5) / n) if p['shape'] == 3 else math.sqrt(max(.04, 1 - ((k + .5) / n) ** 2)); L.append((shapely.transform(g, lambda q: (q - c) * s + c), z - rh + rh * (k + 1) / n))
            if z - rh > p['base'] + 1: L.append((g, z - rh))
        else: L.append((g, z - (rh / 2 if p['shape'] in (1, 2, 5, 6) else 0)))
    tops = []
    for z in sorted({round(z, 1) for _, z in L}):
        if tops and z - tops[-1] < 1.8: tops[-1] = z
        else: tops.append(z)
    if not tops or tops[-1] < 6: return None
    a = max(range(len(R[0])), key=lambda k: np.hypot(*(R[0][k] - R[0][k - 1]))); d = R[0][a] - R[0][a - 1]; a = math.atan2(d[1], d[0]) % (math.pi / 2); c = R[0].mean(0); ca, sa = math.cos(a), math.sin(a); into = lambda r: np.column_stack([(r[:, 0] - c[0]) * ca + (r[:, 1] - c[1]) * sa, -(r[:, 0] - c[0]) * sa + (r[:, 1] - c[1]) * ca])
    last, lv = F, []
    for z in tops:
        g = shapely.union_all([q.buffer(.12, join_style='mitre') for q, t in L if t > z - 1.79]).buffer(-.12, join_style='mitre'); part = F if not lv else shapely.simplify(shapely.intersection(g, last), .12); Q = solidify(part)
        if not Q: break
        if lv and part.area > .97 * last.area: lv[-1] = (z, lv[-1][1]); continue      # hardly a step
        lv.append((z, Q)); last = shapely.union_all(Q)
    return dict(ang=a, c=c, ground=0., levels=[(lv[0][0], 1.07 if tops[-1] < 80 else .6, [])] + [(z, 1.07 if tops[-1] < 80 else .6, [[into(np.asarray(r.coords)[:-1]) for r in [q.exterior, *q.interiors]] for q in Q]) for z, Q in lv[1:]], pitched=[], objects=[], err=[0, 0], n=0, new=True)
def fair(P, R):
    """do the pieces belong to this outline? The first map has whole blocks in one piece here and there"""
    F = shapely.make_valid(polygon(R)); U = shapely.union_all([shapely.make_valid(polygon(p['R'])) for p in P]); return U.area < 1.3 * F.area + 20 and U.intersection(F).area > .6 * U.area and U.intersection(F).area > .3 * F.area
def renew(r, d):
    """one kept record -> True if it has its own body now"""
    R = [np.asarray(q, float) for q in r['rings']]; b = [*R[0].min(0), *R[0].max(0)]; F = shapely.make_valid(polygon(R)).buffer(.3); shapely.prepare(F); P = [p for p in near(d, b) if shapely.contains_xy(F, *p['at'])]
    m = model(P, R) if P and fair(P, R) else None
    if m is None:                              # the pieces are not this house's, but they agree with the city on its height: a plain box of the right height has at least windows and doors
        if not r['old'] or r['H'] < 80 or not .85 < r['old'][0] / (r['H'] / 10) < 1.18: return False
        r.update(solid=b'', flags=r['flags'] & ~(1 << 14), more=r['more'] & ~6, why='height of the first map'); return True
    S = pack.Solid(m, R, 0.)
    if len(S.levels) == 1: h, rec = max(1, round(S.H * 10)), b''
    else: h, rec = pack.solid(S)
    r.update(H=h, solid=rec, Ht=round(S.main(), 1), flags=r['flags'] & ~(1 << 14), more=r['more'] & ~6, why='shape of the first map', vol=round(sum(g.area * (z - (S.levels[k - 1][0] if k else 0)) for k, ((z, _, _), g) in enumerate(zip(S.levels, S.shapes))))); return True
def whole(B, d, n=None):
    """the records of one tile, as 8_solids.py has just made them"""
    icons = {int(r['bin']) for r in json.load(open(f'{ROOT}/src/city/icons.json'))['list']}
    for r in B:
        if r['flags'] >> 14 & 1 and r['more'] >> 1 & 3 == 2 and r['bin'] not in icons: ok = renew(r, d); n is None or n.append((ok, r['old'][0] if r['old'] else 0, r['bin'], round(r['area'])))
    return B
def main():
    d = f'{ROOT}/.cache/old-city/'; d = d if os.path.exists(d + 'buildings-tall.pmtiles') else MAP; N = []
    for f in sorted(os.listdir(OWN + 'rec')):
        if not f.endswith('.pkl'): continue
        n = []; B = whole(take(f'{OWN}rec/{f}'), d, n); N += n
        if any(q[0] for q in n): put(f'{OWN}rec/{f}', B)
    log(sum(q[0] for q in N), 'have a new body,', sum(not q[0] for q in N), 'stay as they were:', sorted((q[1:] for q in N if not q[0]), reverse=True)[:12])
if __name__ == '__main__': main()
