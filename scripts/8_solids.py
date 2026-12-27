#!/usr/bin/env python3
"""NYC map pipeline, step 8: the real building behind every official footprint, as z15 tiles -> public/data/map/solids-m.pmtiles (tiles that touch Manhattan), solids-x.pmtiles (all others) and solids.json.

Shape and height from the city's footprints and the 2017 lidar (scripts/solids/roofs.py), kind, storeys, materials, shops, names, fire escapes, stoops, tanks from the city's lists. Run 6_city_data.py, scripts/solids/fetch.py and scripts/solids/survey.py first,
then roofs.py for the tiles that should get their real roofs; without them a building is a plain box, or keeps the old city's shape when that is the better one (flag 14).
Usage: 8_solids.py [m|x|all] [lng0 lat0 lng1 lat1]      or: 8_solids.py new   (only what newer.py changes)      or: 8_solids.py bronx|brooklyn|queens|staten   (a file of its own for a borough with measured roofs, taken out of solids-x).   env JOBS (2), OUT (folder), PACK (1: bake nothing, only pack all files anew from .cache/solids/rec/; after a run with TILES), TILES ("9645_12329 9668_12323": only these; what reaches in from next door comes from the records of the last run, .cache/solids/rec). Bytes: scripts/solids/pack.py, rules: rules.py and tones_in.py."""
import collections, multiprocessing as mp, os, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'solids'))
from common import *
from pmtiles.reader import Reader, MmapSource
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
import fetch, kin, newer, pack, pieces, rules, tones_in as tn
from tones_in import T, TYPES, ROWS
ICONS = {int(r['bin']) for r in json.load(open(f'{ROOT}/src/city/icons.json'))['list']}; NOLIDAR, ROOFS = os.environ.get('NOLIDAR'), os.environ.get('ROOFS', 'roofs'); S = {}

# ------------------------------------------------------------------ the old city (buildings-low, buildings-tall): what stands there today
OLD = [(12, 40000, 'buildings-tall.pmtiles'), (13, 32768, 'buildings-tall.pmtiles'), (15, 16384, 'buildings-low.pmtiles')]; _r, _o = {}, {}
# the files of the map have the houses since 2017 in them now (map_view.py). What stood there before is asked here, so it takes the first version, else new houses are taken for old ones and stand twice or on the lot next door:
def old_city(d=f'{ROOT}/.cache/old-city/'):
    for f in ('buildings-low.pmtiles', 'buildings-tall.pmtiles'):
        if os.path.exists(d + f): continue
        q = subprocess.run(['git', '-C', ROOT, 'show', f'7be76c9:public/data/map/{f}'], capture_output=True)
        if q.returncode or len(q.stdout) < 1e6: print('WARNING: the first version of', f, 'is not in this copy of the repository (a shallow one?). The map of today is read in its place: some twenty new houses will stand wrong', flush=True); return MAP
        os.makedirs(d, exist_ok=True); open(d + f + '.t', 'wb').write(q.stdout); os.replace(d + f + '.t', d + f)
    return d
OLD_CITY = old_city()
def old_tile(l, x, y):
    if (l, x, y) in _o: return _o[l, x, y]
    z, ext, f = OLD[l]
    if f not in _r: _r[f] = Reader(MmapSource(open(OLD_CITY + f, 'rb')))
    d = _r[f].get(z, x, y); out = []
    if d:
        d = gzip.decompress(d); p = 0; n2 = 2 ** z; size = 1 / n2 / MPM; X0, Y0 = (x / n2 - OX) / MPM, -((y + 1) / n2 - OY) / MPM
        def one():
            nonlocal p; r = s = 0
            while True:
                b = d[p]; p += 1; r |= (b & 127) << s; s += 7
                if not b & 128: return r
        def block(): nonlocal p; l_ = one(); a = d[p:p + l_]; p += l_; return a
        def nums(zig=False):
            a = np.frombuffer(block(), np.uint8); e = np.flatnonzero(a < 128); st = np.r_[0, e[:-1] + 1]; v = np.zeros(len(e), np.int64)
            for k in range(int((e - st).max()) + 1 if len(e) else 0): m = st + k <= e; v[m] |= (a[st[m] + k] & 127).astype(np.int64) << (7 * k)
            return (v >> 1) ^ -(v & 1) if zig else v
        n, _ = nums(); [block() for _ in range(6)]; base, top = nums(), nums(); nums(); nr, rl = nums(), nums(); XY = np.column_stack([np.cumsum(nums(True)) * (size / ext) + X0, np.cumsum(nums(True)) * (size / ext) + Y0]); v = np.r_[0, np.cumsum(rl)]; k = 0
        for i in range(n): R = [XY[v[q]:v[q + 1]] for q in range(k, k + nr[i])]; k += nr[i]; out.append((inner(R), R, base[i] / 10, top[i] / 10))
    if len(_o) > 60: _o.clear()
    _o[l, x, y] = out; return out
def old_near(tx, ty, m):
    x0, y0 = corner(tx, ty); X, Y = x0 + np.array([-m, SIZE + m]), y0 + np.array([-m, SIZE + m]); out = []
    for l, (z, _, _) in enumerate(OLD):
        a = np.floor((OX + X * MPM) * 2 ** z).astype(int); b = np.floor((OY - Y * MPM) * 2 ** z).astype(int)
        for q in range(a[0], a[1] + 1):
            for w in range(b[1], b[0] + 1): out += [o for o in old_tile(l, q, w) if X[0] < o[0][0] < X[1] and Y[0] < o[0][1] < Y[1]]
    return out
class Old:
    """the parts of one old building"""
    def __init__(s, P): s.P = P; s.top = max(p[3] for p in P); t = [p[3] for p in P if abs(area(p[1][0])) > 8 and p[2] < p[3] - .5] or [s.top]; s.step = max(t) - min(t); s.vol = sum((abs(area(p[1][0])) - sum(abs(area(h)) for h in p[1][1:])) * (p[3] - p[2]) for p in P); s.G = None
    def at(s, p):
        s.G = s.G or [shapely.make_valid(polygon(q[1])) for q in s.P]; z = np.zeros(len(p))
        for g, q in zip(s.G, s.P):
            if q[2] < 4: m = shapely.contains_xy(g, p[:, 0], p[:, 1]); z[m] = np.maximum(z[m], q[3])
        return z

# ------------------------------------------------------------------ records of one tile
_roof = {}
def roofs(tx, ty):
    k = (tx, ty)
    if k not in _roof:
        if len(_roof) > 12: _roof.clear()
        f = f'{OWN}{ROOFS}/{tx}_{ty}.pkl'; _roof[k] = pickle.load(open(f, 'rb')) if os.path.exists(f) and not NOLIDAR else {}
    return _roof[k]
def fits(m, b, lot):
    """may this lidar roof be used? '' or the reason why not"""
    top = max([l[0] for l in m['levels']] + [w['eave'] for w in m['pitched']]) - m['ground']; h = float(b['h'])
    if b['year'] >= 2017: return 'newer than the lidar'
    if m['err'][0] > 1 or m['n'] < 25: return 'poor fit'
    if top < 2.2 and h > 3.5 or top < 1.6: return 'nothing there in 2017'
    if h > 5 and lot['ya'] >= 2016 and h > top + 2.6: return 'raised since'
    if h > 12 and h > 1.4 * top + 6: return 'rebuilt since'
    return ''
def since(o, m, b, lot):
    """the old city, drawn later than the lidar was flown, has a tower here, and the lot's record agrees: 2017 saw a building site or the house before it"""
    top = m['levels'][-1][0] - m['ground']; return o.top > 1.2 * top + 8 and lot['cls'][:1] != b'M' and o.vol < 2 * b['area'] * o.top and (lot['yb'] >= 2015 or lot['ya'] >= 2016 or b['year'] == 0 or lot['nb'] == 1 and lot['nf'] * 2.6 > 1.2 * top)
MARGIN = 90
def records(key):
    tx, ty = key; F, J, L = S['F'], S['J'], S['L']; X0, Y0 = corner(tx, ty); I = F.near(tx, ty, MARGIN); b = F.b[I]; lot, door = J['lot'][I], J['door'][I]; n = len(I); home = (b['tx'] == tx) & (b['ty'] == ty)
    if not home.any(): return key, []
    # the lot's record knows a new building, the footprint still has the height and year of the one before it (277 lots): height from the storeys
    f = (lot['nb'] == 1) & (b['fc'] != 5110) & (b['area'] > 60) & (lot['yb'] >= 2015) & (b['year'] < lot['yb'] - 1) & (lot['nf'] * 2.6 > 1.5 * b['h']) & ((lot['nf'] >= 5) | (b['h'] <= 0) & (lot['nf'] >= 1)); b['h'][f] = (lot['nf'] * np.where(np.char.startswith(lot['cls'], b'O') | np.char.startswith(lot['cls'], b'H'), 3.7, 3.15) + 1.2)[f]; b['year'][f] = lot['yb'][f]
    # rows and series: what one builder put up together (kin.py). They share one throw of the dice wherever the records are silent. MEND: what the row says about each small house
    TX = S['O'][I]; MEND = {}; KIN = kin.rows_of(F, J, L, *key, S['O'], MEND); MEND = {i: MEND[int(q)] for i, q in enumerate(I) if int(q) in MEND}
    new = {i: F.new[int(q)] for i, q in enumerate(I) if int(q) in F.new} if hasattr(F, 'new') else {}      # finished since the lidar flight: newer.py
    R = [F.rings(i) for i in I]; G = np.array([polygon(r) for r in R], object); tree = shapely.STRtree(G); fc = b['fc']; main_fc = fc != 5110
    # ---- the old city's parts, by the footprint their inner point lies in
    parts = collections.defaultdict(list); O = old_near(tx, ty, MARGIN + 60)
    if O:
        p, q = tree.query(shapely.points([o[0] for o in O]), predicate='within'); seen = set()
        for a, c in zip(p.tolist(), q.tolist()):
            if a not in seen: seen.add(a); parts[c].append(O[a])
    old = {i: Old(P) for i, P in parts.items()}
    # ---- edges of all buildings: a to z, outward normal
    A = np.concatenate([r for q in R for r in q]); Z_ = np.concatenate([ahead(r) for q in R for r in q]); ne = np.array([sum(map(len, q)) for q in R]); st = np.r_[0, np.cumsum(ne)]; own = np.repeat(np.arange(n), ne); D = Z_ - A; EL = np.hypot(D[:, 0], D[:, 1]); D = D / np.maximum(EL, 1e-6)[:, None]; NO = np.column_stack([D[:, 1], -D[:, 0]]); M = (A + Z_) / 2
    # ---- streets: from the middle of a wall straight out to a centre line, nothing in between
    W, WS = S['ways'], J['wayst']
    def look(e, far):
        a, c = M[e] + NO[e] * .3, M[e] + NO[e] * far; ray = shapely.linestrings(np.stack([a, c], 1)); p, q = S['wtree'].query(ray, predicate='intersects'); d = shapely.distance(shapely.points(M[e][p]), shapely.intersection(ray[p], W[q])) if len(p) else np.zeros(0); o = np.lexsort((d, p)); p, q, d = p[o], q[o], d[o]; f = np.r_[True, np.diff(p) > 0][:len(p)]; p, q, d = p[f], q[f], d[f]
        sight = shapely.linestrings(np.stack([a[p], M[e][p] + NO[e][p] * np.maximum(.4, d)[:, None]], 1)); u, v = tree.query(sight, predicate='intersects'); hit = np.zeros(len(p), bool); hit[u[v != own[e[p[u]]]]] = True; return e[p[~hit]], WS[q[~hit]], d[~hit]
    st_of = np.full(len(A), -1); e, w, _ = look(np.flatnonzero((EL > 1.2) & main_fc[own]), 32); st_of[e] = w; has = np.zeros(n, bool); has[own[e]] = True
    e, w, _ = look(np.flatnonzero((EL > 2) & main_fc[own] & ~has[own]), 60); st_of[e] = w
    # ---- lidar roofs, floors, and which buildings keep their old shape
    sol = [None] * n; why = [''] * n; H = np.zeros(n); Ht = np.zeros(n); GZ = np.zeros(n); keep = np.zeros(n, int)
    for i in range(n):
        r = b[i]; m = roofs(int(r['tx']), int(r['ty'])).get((int(r['bin']), round(float(r['cx']) * 10), round(float(r['cy']) * 10))); h = float(i in MEND and MEND[i]['h'] or r['h']); GZ[i] = door[i]['grade'] if door[i]['ok'] and door[i]['grade'] else r['gz']
        if i in new:
            m = None
            if new[i]['m']: sol[i] = pack.Solid(newer.on(new[i]['m'], GZ[i]), R[i], GZ[i]); H[i] = sol[i].H; Ht[i] = sol[i].main()
        if m:
            why[i] = fits(m, r, lot[i])
            if not why[i] and i in old and since(old[i], m, r, lot[i]): why[i] = 'a taller one was built since'
            if not why[i]:
                e = np.arange(st[i], st[i] + len(R[i][0])); g = [(EL[k], v) for k, v in zip(e, m['front']) if v is not None and st_of[k] >= 0]; gz = min(max(np.average([v for _, v in g], weights=[l for l, _ in g]), m['ground'] - .5), m['ground'] + 3.5) if g else m['ground']
                if m['levels'][0][0] - gz < 1.6 and len(m['levels']) < 2: gz = m['ground']
                sol[i] = pack.Solid(m, R[i], gz); GZ[i] = gz; H[i] = sol[i].H; Ht[i] = sol[i].main()
        if sol[i] is None: H[i] = Ht[i] = h if h > 0 else 3. if fc[i] == 5110 or r['area'] < 40 else 0
        o = old.get(i)
        if i in new: pass
        elif int(r['bin']) in ICONS: keep[i] = 1
        elif sol[i] is None and o and h <= 0: keep[i] = 3
        elif sol[i] is None and o and (o.step > 3 or o.top > h + 6): keep[i] = 2
        if H[i] <= 0: H[i] = Ht[i] = 3.5 if r['area'] < 60 else 6.
    # a strip as high as the tower next door on the edge of a low house is that tower's wall, a metre or two off its footprint (some 200 houses)
    for i in range(n):
        s, h = sol[i], float(b[i]['h'])
        if s is None or h < 3 or s.levels[-1][0] < 1.35 * h + 4: continue
        k = next((k for k in range(1, len(s.levels)) if s.levels[k][0] > 1.35 * h + 4 and s.shapes[k].area < .5 * s.shapes[0].area), 0)
        if k and max((float(b[j]['h']) for j in tree.query(G[i], predicate='dwithin', distance=3) if j != i), default=0) > s.levels[k][0] - 8: s.cut(k); Ht[i] = s.main()
    # spires and antennas: a real one stands clear of its own walls and of every taller neighbour (whose wall would look the same from above), with returns all the way up
    for i in np.flatnonzero(home):
        k = sol[i] and sol[i].m.get('mast')
        if not k or k[3] < 8 or len(k) > 4 and k[4] < .5 or k[2] - GZ[i] < sol[i].levels[-1][0] + 5: continue
        c = shapely.Point(k[0], k[1]); near = [j for j in tree.query(c, predicate='dwithin', distance=16) if j != i]
        if shapely.distance(G[i].boundary, c) > 1.8 and not any(GZ[j] + (sol[j].top() if sol[j] else H[j]) > k[2] - 4 for j in near): sol[i].spire()
    def height(j, p): return old[j].at(p) if keep[j] and j in old else sol[j].at(p) if sol[j] else np.full(len(p), H[j])
    # ---- what each wall borders on: 0 open, 1 shared, 2 blank above a lower neighbour, 3 street front
    kind = np.zeros(len(A), int); low = np.zeros(len(A)); probe = np.concatenate([A + D * (EL * s)[:, None] + NO * .45 for s in (.12, .5, .88)]); p, q = tree.query(shapely.points(probe), predicate='intersects'); f = own[p % len(A)] != q; p, q = p[f], q[f]; z = np.zeros(len(probe)); o = np.argsort(q, kind='stable'); p, q = p[o], q[o]
    for s in np.split(np.arange(len(q)), np.flatnonzero(np.diff(q)) + 1) if len(q) else []: z[p[s]] = np.maximum(z[p[s]], height(q[s[0]], probe[p[s]]))
    z = z.reshape(3, -1).min(0); up = np.zeros(len(A))
    for i in np.flatnonzero(home): e = np.arange(st[i], st[i + 1]); up[e] = np.max([height(i, A[e] + D[e] * (EL[e] * s)[:, None] - NO[e] * .45) for s in (.12, .5, .88)], 0) if keep[i] or sol[i] else H[i]; up[e] = np.where(up[e] > 0, up[e], H[i])
    kind[z > 1] = 2; kind[(z >= up - .4) & (z > 1)] = 1; low = np.where(kind == 2, z, 0); kind[(kind != 1) & (st_of >= 0)] = 3; low[kind == 3] = 0
    # a bay is one front: its slanted and short pieces see no street of their own, but they stand in the line of the front beside them (2.6 m), turn less than 70 degrees from it and nobody is built against them
    bay = np.flatnonzero((st_of < 0) & (kind == 0) & (EL >= .3) & main_fc[own]); face = np.flatnonzero((st_of >= 0) & (EL > 1.2) & (kind == 3)); f0 = np.searchsorted(own[face], np.arange(n + 1)); add = []
    for k in bay:
        c = face[f0[own[k]]:f0[own[k] + 1]]
        if len(c): c = c[(NO[c] @ NO[k] > .342) & (np.abs(((M[k] - M[c]) * NO[c]).sum(1)) < 2.6)]
        if len(c): add.append((k, st_of[c[np.hypot(*(M[c] - M[k]).T).argmin()]]))
    if add: k, v = np.array(add).T; kind[k] = 3; st_of[k] = v
    # ---- main entrance: the longest front on the street of the address, else the longest front; other buildings: the longest open wall, garages: the one that faces the street
    front = np.full(n, -1); width = np.zeros(n)
    for i in range(n):
        e = np.arange(st[i], st[i + 1]); s = e[st_of[e] >= 0]
        if len(s):
            own_st = {int(v) for v in (door[i]['st'], lot[i]['st']) if v}; a = [k for k in s if int(st_of[k]) in own_st and EL[k] > 2] or list(s); k = max(a, key=lambda k: EL[k]); front[i] = k; width[i] = EL[s][(NO[s] @ NO[k]) > .86].sum()
        elif home[i]:
            s = e[(kind[e] == 0) & (EL[e] > 1)]; s = s if len(s) else e
            if fc[i] == 5110:
                w = S['wtree'].nearest(shapely.Point(*M[e].mean(0))); t = shapely.get_coordinates(shapely.shortest_line(shapely.Point(*M[e].mean(0)), W[w]))[1] - M[e].mean(0); t = t / max(1e-6, np.hypot(*t)); front[i] = max(s, key=lambda k: NO[k] @ t - (EL[k] < 1.8))
            else: front[i] = max(s, key=lambda k: EL[k])
    # ---- lots with several buildings: the record describes the tallest
    top = collections.defaultdict(float)
    for i in np.flatnonzero(main_fc): top[int(b[i]['bbl'])] = max(top[int(b[i]['bbl'])], Ht[i])
    touch = np.zeros(n, int); p, q = tree.query(G, predicate='dwithin', distance=.45); f = (p != q) & main_fc[p] & main_fc[q]; p, q = p[f], q[f]; np.add.at(touch, p, 1); P = [None] * n
    for i in range(n):
        r, l, d = b[i], lot[i], door[i]; bn = int(r['bin']); lm = L['landmark'].get(bn); y, known = rules.year(r, l, lm); boro = bn // 1000000; kn = KIN.get(int(I[i]), (0, 1))[0]
        if lm and r['h'] > 75 * FT and max(int(r['year']), int(l['yb']) if l['yb'] != 1931 else 0) - (lm[0] or 1900) > 40 and r['year']: lm = None; y, known = rules.year(r, l, None)      # the report is about an old front that was kept
        c = l['cls'].decode(); big = l['nb'] <= 1 or Ht[i] >= .8 * top[int(r['bbl'])]; nf = float(l['nf']) if big and fc[i] != 5110 else 0.; ok = nf > 0 and (2.7 if nf > 12 else 2.4) < Ht[i] / nf < (12 if c[:1] in 'MJPYQ' else 6.5); mend = MEND.get(i) if big and i not in new and fc[i] != 5110 else None; tax = TX[i] if big and i not in new and (not TX[i]['yb'] or not y or abs(int(TX[i]['yb']) - y) < 12 or y < 1946 and TX[i]['yb'] < 1946) else S['none']
        if mend and ok and mend['nf'] and abs(mend['nf'] - nf) < 1.1 and int(I[i]) in KIN and (2.4 < Ht[i] / mend['nf'] < 6.5): nf = mend['nf']      # one of a row: as many storeys as the others
        if nf > 7 and not ok and sol[i]:         # a tower that steps back all the way up: the record counts to the top, floors here to the top of the main mass
            t = [v / nf for v in (float(r['h']), sol[i].top()) if 2.8 < v / nf < 5]
            if t: nf, ok = max(1., round(Ht[i] / t[0])), True
        step = float(d['floor'] - d['grade']) if d['ok'] else KIN.get(int(I[i]), (0, 1, 0, '', -1.))[4]; rise = min(3.5, max(0., step))      # not surveyed: as high as the rest of its row
        tx_ = L['filing'].get(bn, ''); glass = 'CURTAIN' in tx_ or 'GLASS' in tx_; g_n = (nf if mend and nf == mend['nf'] else float(l['nf']) or nf) if nf > 0 else max(1, round(Ht[i] / 3.4)); hd = J['districts'][l['hd']]; w = width[i] or float(l['bf']) or 7.
        if fc[i] == 5110: ty = 'GAR'
        elif fc[i] in (1000, 1002, 1004) or r['area'] < 25 or (Ht[i] < 3.6 and r['area'] < 60): ty = 'none'
        else:
            a = KIN.get(int(I[i])); c = a[3] if a and a[2] and 0 < y < 1946 and c[:1] in 'ABCRS' and nf < 7 else c      # one builder, one kind of house: a store or a second flat put in later does not change it
            own_ = touch[i] == 0 and not (a and a[2]); ty = rules.base_type(c, y if l['yb'] != 1931 or known > 1 else 1925, g_n, w, boro, int(l['ur']), bool(l['ha']), int(l['lot']), int(l['nb']), hd, own_, glass)
            if ty == '': ty = 'TAX' if g_n < 3 else 'NGQ' if y and y < 1910 and g_n < 6 else 'BRH' if g_n < 5 else 'LIM' if y and y < 1917 else 'SET' if y and y < 1946 and g_n > 11 else 'PWA' if y and y < 1946 else 'WBA' if y and y < 1976 else 'GLS' if g_n > 11 else 'NYB'
            if ty == 'none' and r['area'] > 60 and Ht[i] > 4.5: ty = 'CIV' if c[:1] in 'QTUZ' else 'GAR'
            if mend and not lm and boro > 1: ty = rules.small_type(ty, c, y, g_n, mend['prox'], mend['fr'], mend['style'], boro)
            if lm: ty = rules.report_type(lm, ty, y, g_n, w, boro, 'iron' in f'{lm[2]} {lm[3]}'.lower().replace('iron-spot', '')) or ty
            if c[:1] == 'M' and not lm: ty = parish(ty, c, y, big, w, touch[i], r['area'], Ht[i], boro)
        wing = None; n_ = Ht[i]; form = 0 if fc[i] == 5110 or i in new and boro == 1 else rules.form_of(ty, c, y, (mend and mend['nf']) or nf or g_n, mend['prox'] if mend else 1 if touch[i] == 0 else 2, w, boro, mend['style'] if mend else int(tax['style']), int(tax['wall']) == 4, lm)
        if boro > 1 and sol[i] is None and not keep[i] and fc[i] != 5110 and ty != 'none' and r['area'] > 40 and Ht[i] > 3.6 and mend and big and g_n <= 3 and ty in rules.SMALL and mend['score'] > 0 and not (mend['prox'] == 3 and y < 1975):
            v = kn or bn; e4 = rules.ERA4(y); a = rules.WAY.get((mend['prox'], e4, int(mend['w'] >= 7.2))) or rules.WAY.get((mend['prox'], e4, 0)) or (50, 25, 25); way = pick(list(enumerate(a)), seed(v, 70)); half = mend['nf'] % 1 > .05 or form in (1, 2); low_ = 2.5 if half or g_n < 1.6 else max(2.5, .6 * Ht[i])
            wing = rules.pitched(R[i], EL[st[i]:st[i + 1]], float(Ht[i]), way, NO[front[i]] if front[i] >= 0 else None, rules.slope_of(y, mend['style'], seed(v, 71)), low_); n_ = wing[1]
        if sol[i] and Ht[i] > 70 and Ht[i] > 2.2 * r['h'] + 10 and ty not in ('CHU', 'INT', 'PMO', 'GLS', 'SET', 'NYB', 'PWT', 'WBA', 'HSP'): ty, y, known, lm, tx_ = 'GLS', 1995, 0, None, ''      # the record is of the old house, a tower stands over it
        if (nf if ok else Ht[i] / 3.6) >= 12 and fc[i] != 5110 and not (lm and y < 1946): ty = rules.tall(ty, y, c)
        if i in new and ty == 'GLS' and not (new[i]['look'] or {}).get('type') and c[:1] not in 'OH' and seed(bn, 78) < .5: ty = 'NYB'      # half of the new flats stand behind brick and panels
        t = T[(new[i]['look'] or {}).get('type', ty)] if i in new else T[ty]; P[i] = dict(wing=wing, i=i, bin=bn, y=y, known=known, t=t, ok=ok, n=rules.whole(nf, bool(wing or sol[i] and sol[i].m['pitched']) and ty in rules.SMALL, form, float(Ht[i])) if ok else rules.storeys(ty, n_, rise), rise=rise, lm=lm, tx=tx_, glass=glass, boro=boro, c=l['cls'].decode(), w=w, hd=bool(l['hd']) or bool(lm), big=big, sure=bool(d['ok']) or step >= 0, run=bn, form=form, nf=(mend and mend['nf']) or nf, tax=tax, mend=mend)
    # an old row house that was made over from the cellar up has a young year in the records; the neighbours on both sides and its own height say what stands there
    near = collections.defaultdict(list); [near[i].append(j) for i, j in zip(p.tolist(), q.tolist())]
    for i in np.flatnonzero(home):
        a = P[i]
        if a['y'] < 1946 or i in new or a['lm'] or sol[i] is None and b[i]['year'] >= 1946 or not 6 < width[i] + 1.5 < 11 or a['c'][:1] not in 'ABCSR': continue
        v = [j for j in near[i] if P[j]['t'] in (*ROWS, T['TOL'], T['RWB']) and 0 < P[j]['y'] < 1925 and abs(Ht[j] - Ht[i]) < 1.1 and front[i] >= 0 and front[j] >= 0 and abs(NO[front[i]] @ (M[front[j]] - M[front[i]])) < 1]
        if len(v) > 1: a['t'], a['y'], a['known'], a['form'], a['tax'] = P[v[0]]['t'], P[v[0]]['y'], 1, 0, S['none']
    # ---- runs: neighbours built together look alike
    up_ = list(range(n))
    def root(i):
        while up_[i] != i: up_[i] = up_[up_[i]]; i = up_[i]
        return i
    for i, j in zip(p.tolist(), q.tolist()):
        if i < j and P[i]['y'] and P[i]['y'] == P[j]['y'] and P[i]['c'] == P[j]['c'] and abs(Ht[i] - Ht[j]) <= .5 and abs(width[i] - width[j]) <= .4 and width[i] > 0 and b[i]['bbl'] // 10000 == b[j]['bbl'] // 10000: up_[root(i)] = root(j)
    run = collections.defaultdict(list); [run[root(i)].append(P[i]['bin']) for i in range(n)]; RUN = {k: (min(v), len(v)) for k, v in run.items()}
    # ---- the rest of the record
    yard = collections.Counter(b['bbl'][~main_fc].tolist()); house = {}
    for i in np.flatnonzero(main_fc):
        k = int(b['bbl'][i])
        if k not in house or Ht[i] > Ht[house[k]]: house[k] = i
    out = []
    for i in np.flatnonzero(home):
        q = P[i]; r, l, d = b[i], lot[i], door[i]; bn, t, y = q['bin'], q['t'], q['y']; ty = TYPES[t]; lm = q['lm']; rk, rn = KIN.get(int(I[i]), RUN[root(i)])[:2]; tax, form, two, split = q['tax'], q['form'], 0, 0; e0 = st[i]; e = np.arange(st[i], st[i + 1]); fronts = e[kind[e] == 3]
        wall = trim = src = 0; s1, s2, s3 = seed(rk, 1), seed(rk, 2), seed(rk, 3)
        if fc[i] == 5110: v = seed(int(r['bbl']) & 0xffffffff, 5); j = house.get(int(r['bbl'])); own = P[j] if j is not None else None; wood = own and own['tax']['wall'] in (2, 3, 5, 6); wall = (tn.assessed(own['tax'], own['t'], q['boro'], own['y'], seed(KIN.get(int(I[j]), RUN[root(j)])[0], 1), 0)[0] if v < .6 else pick([(1, 40), (16, 30), (17, 30)], v / .4 - 1.5)) if own and own['tax']['wall'] == 1 else pick([(27, 30), (28, 14), (29, 14), (17, 24), (16, 18)] if wood else [(1, 26), (3, 12), (7, 14), (16, 18), (17, 16), (27, 14)], v) if q['boro'] > 1 else pick([(1, 60), (3, 20), (16, 20)], s1)
        if i in new and new[i]['look']: wall = new[i]['look'].get('wall', 0)
        if lm and not wall:
            wall = tn.words(lm[2], t, q['boro'], y, s1); src = 3 if wall else 0; w2 = [tn.words(v, t, q['boro'], y, s2) for v in lm[3:6]]; trim = next((v for v in w2 if v and tn.KIND[v] == 'stone' and v != wall), 0)
            if wall and re.search('concrete|steel', lm[2].lower()) and not re.search('stone|marble|granite|terra', lm[2].lower()) and any(tn.KIND.get(v) == 'brick' for v in w2): wall = next(v for v in w2 if tn.KIND.get(v) == 'brick')
            if q['n'] >= 9 and ty in ('PWA', 'PWT', 'WBA', 'SET') and tn.KIND.get(wall) == 'stone' and any(tn.KIND.get(v) == 'brick' for v in w2): two, wall, trim, split = wall, next(v for v in w2 if tn.KIND.get(v) == 'brick'), wall, 3 if ty in ('SET', 'PWT') and s3 < .6 or s3 < .25 else 1      # the reports name what one sees from the ground up: a stone foot, a brick shaft
        if not wall and q['tx']: wall, trim = tn.filed(q['tx'], t, q['boro'], y, s1); src = 2 if wall else 0
        a = KIN.get(int(I[i])); said = dict(wall=tax['wall'] or (1 if a and a[5] == 1 and t in (*ROWS, T['TOL'], T['TNL'], T['RWB'], T['BRH']) else 0), style=a and a[6] or tax['style'])      # brick or stone is the builder's choice: what is not written down is as in the rest of the row
        if not wall and said['wall'] and t and ty not in ('GAR', 'CHU') and q['n'] < 9: wall, two = tn.assessed(said, t, q['boro'], y, s1, seed(bn, 1)); src = 1 if wall else 0
        if not wall and ty == 'FRM': wall = pick(tn.MIX[t], seed(bn, 1)); src = 1
        if not wall and q['c'] == 'B1': wall = tn.brick(t, q['boro'], y, s1); src = 1
        if not wall and ty == 'INF' and form in (4, 5, 6): wall, two = tn.unwritten(form, q['boro'], s1, seed(bn, 1))
        if not wall: wall = pick(tn.mix_of(t, q['boro'], y, q['hd']) if t else [(16, 40), (1, 30), (17, 30)], s1)
        if t in tn.CURTAIN and q['n'] <= 7 and 0 < y < 1960 and not q['glass'] and i not in new: t = T['TAX' if q['n'] < 3 else 'LFB']; ty = TYPES[t]; wall = wall if wall not in range(41, 45) else pick([(4, 32), (1, 28), (13, 25), (10, 15)], s1)      # small offices of before 1960 are brick or stone with windows, not glass
        if ty == 'PWA' and not two and tn.KIND[wall] == 'brick' and seed(rk, 11) < .5: two, split = 13 if seed(rk, 12) < .7 else 14, 1      # a light stone foot under about half of them
        if two and split: split = min(250, round(10 * (max(0, q['rise'] if q['rise'] < 3.4 else 1.5) + rules.STOREY[ty][0] + (split - 1) * rules.STOREY[ty][1])))
        elif two: split = round(10 * (min(q['rise'], 1.6) + 2.9)); two, split = (two, split) if (q['wing'] or sol[i] and sol[i].m['pitched'] or split < H[i] * 10 - 12) and split > 0 else (0, 0)      # brick around the ground floor, something light above
        if rn > 1 and t in (*ROWS, T['TOL']) and tn.KIND[wall] == 'brick' and seed(bn, 9) < .13: wall = pick([(35, 40), (34, 30), (37, 8), (36, 7), (39, 8), (38, 7)], seed(bn, 10))      # one owner of a row painted the front
        trim, corn = tn.trim_corn(t, wall, trim, s2, s3); shops, vacant = L['shops'].get(bn, (0, 0)); food = L['food'].get(bn, [])[:15]; ret = int(l['ret']) if q['big'] and len(fronts) else 0
        if not shops and (ret > 250 or food and q['c'][:1] in 'KSCDORLH') and len(fronts) and fc[i] != 5110: shops = max(1, round(min(width[i], ret / 2.5 if ret else 8) / 7.5))
        if not len(fronts): shops = 0
        use = rules.ground_use(q['c'], t, shops, food, ret, len(fronts), fc[i], q['n']); esc = L['escape'].get(bn, 0); flats = q['n'] >= 3 and ty in ('TOL', 'TNL', 'LFT'); s = seed(bn, 4)
        fe1 = bool(esc & 1) or flats and (bool(esc & 4) and not esc & 2 and s < .9 or bool(esc & 2) and s < .5 or not esc and s < (.18 if q['n'] == 3 else .5 if q['n'] == 4 else .7)); fe2 = bool(esc & 2) or flats and s > .45 and not esc & 3; rise = q['rise'] if q['rise'] < 3.4 else 1.5
        row = ty in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL', 'RWB', 'BRH', 'FRM', 'TNL', 'INF') and not shops and len(fronts) > 0; place, seen, up2 = steps(sol[i].m if sol[i] else None, front[i] - e0, q['sure'] and rise)
        if row and seen and place and not q['sure'] and .5 < up2 < 2.4: rise = min(2.4, 1.3 * up2)
        stoop = row and rise >= (.6 if place else .9) and (place > 0 or not seen and q['sure']); place = place if stoop else 0
        if not stoop and ty not in ('CHU', 'CIV', 'SCH'): rise = min(rise, .6)       # a raised floor without steps outside: they are inside the door
        f = (use in (2, 3)) | fe1 << 1 | fe2 << 2 | (wall in range(41, 45)) << 3 | (vacant > 0) << 4 | stoop << 5 | (34 <= wall <= 39) << 6 | bool(lm and lm[8]) << 7 | src << 8 | q['ok'] << 10 | (sol[i] is not None and i not in new) << 11 | q['hd'] << 12 | bool(l['lm']) << 13 | (keep[i] > 0) << 14
        pitched = bool(sol[i] and sol[i].m['pitched']); rec = b''; h = max(1, round(H[i] * 10))
        if sol[i] and not keep[i]: h, rec = pack.solid(sol[i])
        elif not keep[i] and fc[i] != 5110:
            ang, par, objs = rules.roof_things(R[i], EL[e], t, q['n'], float(Ht[i]), y, L['tanks'].get(bn, 0), L['cooling'].get(bn, []), bn, [(x, y_, w, z1 - GZ[i]) for x, y_, w, _, z1 in S['tanks'].get(bn, [])])
            if q['wing']: ang, e_, w_ = q['wing']; pitched = True; h = max(20, round(e_ * 10)); rec = pack.flat(ang, 0, [rules.on_slope(o, w_[0]) for o in objs if o[0] == 'chimney'][:1], w_)
            elif objs: rec = pack.flat(ang, par, objs)
        bits = (pack.GARAGE if tax['garage'] else 0) | (pack.HALF if ty in rules.SMALL and pitched and q['n'] > 1 and (q['nf'] % 1 > .05 or form == pack.FORM['CAPE']) else 0) | (pack.TOWER if form in (30, 31) and tower(sol[i], old.get(i), float(Ht[i]), r['area']) else 0); form = 31 if bits & pack.TOWER else form
        if ty in rules.SMALL and front[i] >= 0 and yard.get(int(r['bbl']), 0) == 0 and (bits & 1 or y >= 1920) and not shops and cut_before(A[front[i]], Z_[front[i]], NO[front[i]]): bits |= pack.GARAGE | pack.UNDER      # no garage in the yard and the curb is cut right before the house: one drives in under it
        no = int(d['no']) or (int(l['no']) if q['big'] else 0); m_ = (0 if i in old or i in new else 1) | int(keep[i]) << 1 | place << 3
        out.append(dict(bin=bn, key=(bn, round(float(r['cx']) * 10), round(float(r['cy']) * 10)), rings=R[i], type=t, floors=max(1, q['n']), H=h, gz=round(GZ[i] * 10), g=0, rise=round(rise * 10), bays=0, use=min(15, shops) << 4 | use, wall=wall, trim=trim, corn=corn, roof=rules.roof_kind(t, y, seed(rk if pitched else bn, 6), pitched, f'{lm[3]} {lm[4]}'.lower() if lm else '', q['boro']), year=max(1, min(255, y - 1800)) if y else 0, flags=int(f), front=int(front[i] - e0 + 1) if front[i] >= 0 else 0,
            kind=kind[e].tolist(), low=low[e].tolist(), solid=rec, names=food if use == 3 else [], more=m_, door=no, kin=kin.seed_of(KIN[int(I[i])][0]) if int(I[i]) in KIN and t else 0, form=form, two=two, split=split, bits=bits, why=why[i], Ht=round(Ht[i], 1), city=round(float(r['h']), 1), old=(round(old[i].top, 1), round(old[i].step, 1), round(old[i].vol)) if i in old else None, vol=volume(sol[i], H[i], r['area']), area=float(r['area']), w=float(width[i]), src=src, cls=q['c']))
    return key, pieces.whole(out, OLD_CITY)      # what kept the shape of the first map gets it as a body of its own, with windows and doors
def parish(ty, c, y, big, w, touch, a, H, boro):
    """a lot of a church holds more than the church: the priest's house (M3), convents and halls (M4, M9), the school beside it; and many a small church meets in an old row house or a store"""
    if c == 'M3' or not big and a < 260 and H < 13: return 'NGQ' if y and y < 1910 and boro in (1, 3) else 'RWB' if y < 1932 else 'BRH'
    if c in ('M4', 'M9') or not big: return 'SCH' if a > 350 else 'CIV'
    if touch and 0 < w < 8.5 and a < 260: return ('NGQ' if boro in (1, 3) else 'RWB') if y and y < 1925 and H > 7 else 'TAX' if H < 7 else 'BRH'
    return ty
def tower(s, o, H, a):
    """does something much smaller than the nave stand well above it?"""
    if s: return any(z > s.H + 5 and 6 < g.area < .3 * s.shapes[0].area for (z, _, _), g in zip(s.levels[1:], s.shapes[1:])) or bool(s.m.get('mast') and s.m['mast'][2] - s.g > s.top() + 4)
    return bool(o and o.top > H + 5)
def cut_before(a, z, nrm):
    """is the curb cut for a car in front of this wall, and is it this house's own cut?"""
    C, tree = S['cuts']; m = (a + z) / 2; k = tree.query_ball_point(m + nrm * 6, 9); L_ = np.hypot(*(z - a)); d = (z - a) / max(L_, 1e-6)
    for q in k:
        u = (C[q] - m) @ d; v = (C[q] - m) @ nrm
        if 1.5 < v < 14 and abs(u) < L_ / 2 - .2: return True
    return False
def steps(m, e, rise):
    """the lidar in the two metres before the entrance wall: (where the steps stand: 0 nowhere, 1 2 3 = first, middle, last third of the wall, could it see the ground at all, height reached)"""
    v = np.array((m or {}).get('steps', {}).get(e, []))[:-1]
    if len(v) < 6 or (v > -90).mean() < .7: return 0, False, 0
    up = np.r_[False, (v >= 4) & (v <= max(16, 10 * rise + 5)), False]; a = np.flatnonzero(up[1:] & ~up[:-1]); z = np.flatnonzero(~up[1:] & up[:-1]); r = [(v[p:q].sum(), p, q) for p, q in zip(a, z) if 2 <= q - p <= 7]
    if up.mean() > .6: return 0, False, 0                  # planters or a raised yard along the whole front
    if not r: return 0, True, 0
    _, p, q = max(r); return min(3, 1 + int((p + q) / 2 / len(v) * 3)), True, float(v[p:q].max()) / 10
def volume(s, H, a): return round(sum(g.area * (z - (s.levels[k - 1][0] if k else 0)) for k, ((z, _, _), g) in enumerate(zip(s.levels, s.shapes)))) if s else round(float(H * a))
def safe(k):
    try: return records(k)
    except Exception: import traceback; log('FAILED', k, traceback.format_exc()[-900:]); return k, None

# ------------------------------------------------------------------ files
BORO = dict(bronx=2, brooklyn=3, queens=4, staten=5)
def tiles_of(what, box):
    F = S['F']; m = {(int(a), int(c)) for a, c in {(int(q['tx']), int(q['ty'])) for q in F.b[(F.b['bin'] // 1000000) == 1][['tx', 'ty']]}}; K = set(F.at)
    if box: a, z = ([int(v) for v in tile_of(*loc(np.array([q]))[0])] for q in (box[:2], box[2:])); K = {k for k in K if a[0] <= k[0] <= z[0] and z[1] <= k[1] <= a[1]}
    if os.environ.get('TILES'): return sorted(K & {tuple(map(int, k.split('_'))) for k in os.environ['TILES'].split()}), m
    if what in BORO:                       # a tile belongs to the borough most of its houses are in; what touches Manhattan stays in m
        n = collections.defaultdict(collections.Counter)
        for x, y, o in zip(F.b['tx'].tolist(), F.b['ty'].tolist(), (F.b['bin'] // 1000000).tolist()): n[x, y][o] += 1
        return sorted(k for k in K - m if n[k].most_common(1)[0][0] == BORO[what]), m
    return sorted(K & m) if what == 'm' else sorted(K - m) if what == 'x' else sorted(K), m
def setup():
    F = S['F'] = footprints(); S['J'] = fetch.joined(F); S['L'] = fetch.listed(); S['F'], S['J'] = newer.apply(F, S['J'], newer.found(F, S['J'], old_near)) if os.path.exists(newer.SRC) and not os.environ.get('PLAIN') else (F, S['J']); S['ways'] = shapely.from_wkb(S['J']['ways']); S['wtree'] = shapely.STRtree(S['ways']); survey()
def survey():
    """the assessor's record, the water tanks and the cuts in the curbs: survey.py"""
    from scipy.spatial import cKDTree
    O, S['tanks'] = fetch.surveyed(); S['O'] = fetch.of_lot(O, S['F'].b['bbl']); S['none'] = np.zeros(1, fetch.OFFICE)[0]; c = np.load(f'{OWN}cuts.npy').astype(float); l = np.hypot(c[:, 2] - c[:, 0], c[:, 3] - c[:, 1]); c = c[(l > 1.8) & (l < 9)]; C = (c[:, :2] + c[:, 2:]) / 2 + DATUM; S['cuts'] = C, cKDTree(C)
def reach(r, key):
    """tiles next door that a building reaches more than a chunk into: they get a copy (flag 15)"""
    a, z = r['rings'][0].min(0), r['rings'][0].max(0); x0, y0 = corner(*key); X = [d for d, v in ((-1, x0 - a[0]), (0, 1e9), (1, z[0] - x0 - SIZE)) if v > CS]; Y = [d for d, v in ((1, y0 - a[1]), (0, 1e9), (-1, z[1] - y0 - SIZE)) if v > CS]; return [(key[0] + i, key[1] + j) for i in X for j in Y if i or j]
def write(name, out):
    d = os.environ.get('OUT', MAP); os.makedirs(d, exist_ok=True); p = f'{d}/solids-{name}.pmtiles'
    with open(p + '.t', 'wb') as f:
        w = Writer(f)
        for (tx, ty) in sorted(out, key=lambda k: zxy_to_tileid(Z, *k)): w.write_tile(zxy_to_tileid(Z, tx, ty), out[tx, ty])
        w.finalize(dict(tile_type=TileType.UNKNOWN, tile_compression=Compression.GZIP, min_zoom=Z, max_zoom=Z, min_lon_e7=int(-74.27e7), min_lat_e7=int(40.49e7), max_lon_e7=int(-73.68e7), max_lat_e7=int(40.93e7), center_zoom=Z, center_lon_e7=int(-73.98e7), center_lat_e7=int(40.74e7)), dict(credit='Building data: NYC Open Data (OTI, DCP, LPC, DOB, DOHMH, DOF, HPD), modified. Roof shapes from the 2017 NYC topobathymetric lidar (City of New York, NOAA Digital Coast), modified'))
    os.replace(p + '.t', p); jp = f'{d}/solids.json'; J = json.load(open(jp)) if os.path.exists(jp) else dict(version=1, files=[]); k = list(out); J['files'] = sorted([f for f in J['files'] if f['url'] != f'solids-{name}.pmtiles'] + [dict(url=f'solids-{name}.pmtiles', z15=[min(a for a, _ in k), min(b for _, b in k), max(a for a, _ in k), max(b for _, b in k)], tiles=len(k))], key=lambda f: f['url']); json.dump(J, open(jp, 'w')); return os.path.getsize(p)
def renew():
    """only the tiles in which newer.py changes something; all others are copied as they are. The records of the tiles next door come from the last full run (rec/). One process, goes on where it stopped: rec-new/"""
    setup(); d = f'{OWN}rec-new/'; os.makedirs(d, exist_ok=True); F = S['F']; A = set()
    for i, c in F.new.items():
        b = F.b[i]; x, y = tile_of(np.array([b['x0'] - 35, b['x1'] + 35]), np.array([b['y1'] + 35, b['y0'] - 35])); A |= {(q, w) for q in range(x[0], x[1] + 1) for w in range(y[0], y[1] + 1)}
    A = sorted(A & set(F.at)); log(len(A), 'tiles to build'); rec = lambda k: take(next(p for p in (f'{d}{k[0]}_{k[1]}.pkl', f'{OWN}rec/{k[0]}_{k[1]}.pkl') if os.path.exists(p))) if k in F.at else []
    for n, k in enumerate(A):
        if os.path.exists(f'{d}{k[0]}_{k[1]}.pkl'): continue
        _, v = records(k); put(f'{d}{k[0]}_{k[1]}.pkl', v)
        if n % 20 == 19: log(n + 1, 'of', len(A))
    big = {}
    def reaching(k):
        if k not in big: big[k] = [(q, {**r, 'flags': r['flags'] | 1 << 15}) for r in rec(k) if r['area'] > 900 for q in reach(r, k)]
        return big[k]
    _, man = tiles_of('all', None); E = set(A) | {q for k in A for q, _ in reaching(k)}; E &= set(F.at); done = {'m': {}, 'x': {}}
    for k in sorted(E):
        extra = [r for i in (-1, 0, 1) for j in (-1, 0, 1) if (i or j) for q, r in reaching((k[0] + i, k[1] + j)) if q == k]; done['m' if k in man else 'x'][k] = gzip.compress(pack.encode(rec(k) + extra, *corner(*k))[0], 9, mtime=0)
    for f, o in done.items():
        r = Reader(MmapSource(open(f'{MAP}solids-{f}.pmtiles', 'rb'))); from pmtiles.reader import all_tiles; every = {(x, y): v for (z, x, y), v in all_tiles(r.get_bytes)}; every.update(o); log(f, len(o), 'of', len(every), 'tiles new'); write(f, every)
def main(a):
    if a and a[0] == 'new': return renew()
    what = a.pop(0) if a and a[0] in ('m', 'x', 'all', *BORO) else 'all'; box = [float(v) for v in a[:4]] if len(a) > 3 else None; setup(); keys, man = tiles_of(what, box); near = [] if os.environ.get('PACK') else keys if box or os.environ.get('TILES') else sorted({(x + i, y + j) for x, y in keys for i in (-1, 0, 1) for j in (-1, 0, 1)} & set(S['F'].at)); d = f'{OWN}rec/'; os.makedirs(d, exist_ok=True); log(len(keys), 'tiles'); extra = collections.defaultdict(list); done = 0
    # first the records, one file per tile, so that the whole city never has to fit in memory; then the bytes: a tile's own buildings and what reaches in from next door
    with mp.get_context('fork').Pool(int(os.environ.get('JOBS', 2)), maxtasksperchild=40) as pool:
        for i, (k, v) in enumerate(pool.imap_unordered(safe, near, 1)):
            if v is None: sys.exit('a tile failed, nothing written')
            done += len(v)
            for r in v:
                if r['area'] > 900:
                    for q in reach(r, k): extra[q].append({**r, 'flags': r['flags'] | 1 << 15})
            if k in set(keys): put(f'{d}{k[0]}_{k[1]}.pkl', v)
            if i % 20 == 19: log(i + 1, 'of', len(near), 'tiles,', done, 'buildings')
    if os.environ.get('TILES') or os.environ.get('PACK'):
        for k in sorted({(x + i, y + j) for x, y in keys for i in (-1, 0, 1) for j in (-1, 0, 1)} - set(near)):
            if not os.path.exists(f'{d}{k[0]}_{k[1]}.pkl'): continue
            for r in take(f'{d}{k[0]}_{k[1]}.pkl'):
                if r['area'] > 900:
                    for q in reach(r, k): extra[q].append({**r, 'flags': r['flags'] | 1 << 15})
    size = collections.Counter(); files = {'m': {}, 'x': {}}; num = collections.Counter()
    for k in keys:
        rec = take(f'{d}{k[0]}_{k[1]}.pkl'); raw, bl = pack.encode(rec + extra[k], *corner(*k)); f = what if what in BORO else 'm' if k in man else 'x'; files.setdefault(f, {})[k] = gzip.compress(raw, 9, mtime=0); num[f] += len(rec)
        for q, v in bl.items(): size[q] += len(gzip.compress(v, 6)) - 20
    if what in BORO:                       # a borough with measured roofs gets a file of its own, and its tiles leave solids-x: no file grows past 45 MB
        from pmtiles.reader import all_tiles
        files['x'] = {(x, y): v for (_, x, y), v in all_tiles(Reader(MmapSource(open(f'{MAP}solids-x.pmtiles', 'rb'))).get_bytes) if (x, y) not in files[what]}; num['x'] = 1
    log('bytes per building by block:', {q: round(v / sum(num.values()), 2) for q, v in size.most_common()})
    for q, o in files.items():
        if o: z = write(q, o); log(f'solids-{q}: {len(o)} tiles, {z / 1e6:.2f} MB, {num[q]} buildings, {z / num[q]:.1f} bytes each, largest tile {max(map(len, o.values())) / 1e3:.0f} KB')
    if os.environ.get('FIXTURES'): fixtures([r for k in keys if 9646 < k[0] < 9651 and 12313 < k[1] < 12319 for r in take(f'{d}{k[0]}_{k[1]}.pkl')])
def fixtures(rec):
    """the two test boxes as one tile-sized square each (not a real tile address) -> test/fixtures/solids-{v,m}.bin + .json"""
    for n, (x0, y0) in dict(v=(-2050., -1310.), m=(-890., 1315.)).items():
        q = [r for r in rec if x0 <= r['rings'][0][:, 0].mean() < x0 + SIZE and y0 <= r['rings'][0][:, 1].mean() < y0 + SIZE]; raw, _ = pack.encode(q, x0, y0); p = f'{ROOT}/test/fixtures/solids-{n}'; z = gzip.compress(raw, 9, mtime=0); open(p + '.bin', 'wb').write(z)
        json.dump(dict(x0=x0, y0=y0, size=SIZE, buildings=len(q), vertices=sum(map(len, (r for b in q for r in b['rings']))), lidar=sum(r['flags'] >> 11 & 1 for r in q), check=[dict(bin=r['bin'], ring=r['rings'][0].round(3).tolist(), H=r['H'] / 10, solid=len(r['solid'])) for r in q[::max(1, len(q) // 40)]]), open(p + '.json', 'w'), separators=(',', ':')); log('fixture', n, len(q), 'buildings', len(z), 'bytes')
if __name__ == '__main__': main(sys.argv[1:])
