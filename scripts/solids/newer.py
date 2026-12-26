"""Houses finished since the lidar flight of 2017 that the outline list of the city lacks, or holds with a height from the building site. 8_solids.py calls apply() before it builds; map_view.py puts the same bodies into the map tiles, and shops/rehouse.mjs hands the shops over to the new list of houses.

What is new comes from the city's Housing Database (.cache/facts/newer.json.gz, fetched by scripts/facts/fetch.py): place, floors, class, year. Rules:
  there already   something at least 2.3 m a floor high stands on the spot (30 m around for seven floors and more, 10 m for lower ones): nothing is done
  too low         the outline stays, the height becomes that of the map view (Overture, OpenStreetMap) if it is within 20 % of floors x storey, else that rule
  absent          the outline of the map view, else the size of the house in the lot record, set on its street, less what stands next door
Seven floors and more get steps by the rules of the zoning law (street wall, setback, slab or tower on a base, engine floor): body(). Towers one can look up get their own from towers.py."""
import collections
from common import *
import fetch, towers
FT_ = .3048; SRC = f'{ROOT}/.cache/facts/newer.json.gz'
def jobs():
    """one row per finished new house: place, floors, year, class. Hotels have higher storeys than flats"""
    out = {}
    for r in json.load(gzip.open(SRC)):
        y = int(num(r.get('compltyear'))); fl = num(r.get('floorsprop'))
        if r['job_status'][:1] not in '45' or y < 2017 or r['job_type'] != 'New Building' or fl < 1 or fl > 110 or 'Family' in (r.get('bldg_class') or '') and fl > 5: continue      # 36 floors for two families is a slip of the pen
        x, yy = loc(np.array([r['the_geom']['coordinates']], float))[0] + DATUM; c = r.get('bldg_class') or ''; c = (c if re.match(r'[A-Z]\d', c) else {'1': 'A1', '2': 'B1'}.get(c[:1], 'D1' if fl > 6 and r.get('residflag') else '')).encode(); homes = (r.get('residflag') or '') != ''; h = num(r.get('hotelinit') or r.get('hotelprop')); per = 3.1 if homes and c[:1] != b'H' else 3.4
        no, st = fetch.door(f"{r.get('addressnum') or ''} {r.get('addressst') or ''}"); q = dict(bin=ident(r.get('bin')), bbl=ident(r.get('bbl')), x=x, y=yy, fl=fl, year=y, cls=c[:2], rule=fl * per + 1.5, homes=homes, no=no, st=st); k = (q['bin'] or (round(x), round(yy)))
        if k not in out or out[k]['fl'] < fl: out[k] = q
    return list(out.values())
biggest = lambda g: max((p for p in shapely.get_parts(shapely.make_valid(g)) if p.geom_type == 'Polygon'), key=lambda p: p.area, default=None)
def rings_of(g):
    g = shapely.orient_polygons(shapely.simplify(g, .08), exterior_cw=False); return [shapely.get_coordinates(r)[:-1] for r in [g.exterior, *[h for h in g.interiors if shapely.Polygon(h).area > 4]]]
def frame(ring):
    """direction of the longest wall, 0 to 90 degrees"""
    d = np.roll(ring, -1, 0) - ring; k = int(np.argmax(np.hypot(d[:, 0], d[:, 1]))); a = math.atan2(d[k, 1], d[k, 0]) % (math.pi / 2); return a
def turn(p, c, a): p = np.asarray(p, float) - c; return np.column_stack([p[:, 0] * math.cos(a) + p[:, 1] * math.sin(a), -p[:, 0] * math.sin(a) + p[:, 1] * math.cos(a)])

# ------------------------------------------------------------------ shapes
def body(rings, H, fl, homes, s, steps=None):
    """roof model of a new house in the form of roofs.py, ground at 0: levels from below, each inside the one before. steps: [(top in m, share of the length, share of the width, shift along, shift across)] of a tower one can look up"""
    a = frame(rings[0]); c = rings[0].mean(0); P = shapely.Polygon(turn(rings[0], c, a), [turn(r, c, a) for r in rings[1:]]); x0, y0, x1, y1 = P.bounds; L, W = x1 - x0, y1 - y0; A = P.area; long_x = L >= W; f = H / fl
    def cut(g, ends, sides):
        """less so many metres at the two short ends and the two long sides"""
        ex, ey = (ends, sides) if long_x else (sides, ends); b = g.bounds; return biggest(g.intersection(shapely.box(b[0] + ex, b[1] + ey, b[2] - ex, b[3] - ey)))
    def tower(area, k=.5):
        """a slab of about this area in the middle of the lot, on its narrow side as wide as the lot allows"""
        l, w = max(L, W), min(L, W); w2 = min(w - (6 if w > 26 else 0), 24 if homes else 36); l2 = min(l - (6 if l > 30 else 0), max(w2 * .9, area / w2)); return cut(P, (l - l2) / 2, (w - w2) / 2)
    T = []
    if steps:
        for z, sl, sw, u, v in steps:
            l, w = (sl, sw) if long_x else (sw, sl); dx, dy = (u, v) if long_x else (v, u); mx_, my_ = (x0 + x1) / 2 + dx * L, (y0 + y1) / 2 + dy * W; T.append((z, biggest(P.intersection(shapely.box(mx_ - l * L / 2, my_ - w * W / 2, mx_ + l * L / 2, my_ + w * W / 2)))))
    elif fl < 7: T = [(H, P)]
    else:
        side = min(3.05, max(0, (min(L, W) - 13) / 2)); base = round(min(fl - 1, 5 + s * 4)) if fl < 13 else round(6 + s * 3)
        if fl < 12: T = [(base * f, P), (H, cut(P, 3.05 if max(L, W) > 20 else 1.5, side if s > .5 else 0))]
        elif fl < 25 and A > 2600: T = [(base * f, P), (H, tower(min(2200, .6 * A)))]
        elif fl < 25: T = [(base * f, P), ((fl - (2 if s > .4 else 0)) * f, cut(P, 4.5 if max(L, W) > 26 else 2, side)), (H, cut(P, 7 if max(L, W) > 30 else 3.5, side + .6))][:3 if s > .4 else 2]
        elif A < 620: T = [(H * (.32 + .2 * s), P), (H * .93, cut(P, 1.5, min(side, 1.2))), (H, cut(P, 4, min(side, 2) + .8))]
        else:
            t = tower(min(1150 if homes else 2300, max(480, .52 * A))); T = [((4 + round(2 * s)) * f, P), (H * .955, t)]
            if t is not None and not t.is_empty: T.append((H, cut(t, 3 + 2 * s, 1.6)))
        T[-1] = (H, T[-1][1])
    lv, last = [], None
    for z, g in T:
        if last is not None:
            g = None if g is None else biggest(g.intersection(last))
            if g is None or g.area < max(24, .12 * last.area): continue
        lv.append([z, g]); last = g
    if len(lv) == 1 and fl >= 7:            # a winding outline: the upper floors stand back all round
        g = biggest(P.buffer(-3.05, join_style='mitre')); z = round(min(fl - 1, 6)) * f
        if g is not None and g.area > .3 * A: lv = [[z, P], [H, g]]
    lv[-1][0] = max(lv[-1][0], H); near = lambda g: [[np.asarray(r.coords)[:-1] for r in [g.exterior, *g.interiors]]]; top = lv[-1][1]; bx = top.bounds; obj = []
    if fl < 25 and not steps:                       # the lift and the stairs come out on the roof, machines stand beside them
        w, d = min(7.5, (bx[2] - bx[0]) * .45), min(6, (bx[3] - bx[1]) * .5); u, v = top.representative_point().coords[0]; obj.append(dict(kind='bulkhead', x=u, y=v, w=w, d=d, z0=H, top=H + (3.2 if fl < 7 else 4.4)))
        for k in range(1 if top.area < 200 else 3):
            q = (u + (w / 2 + 2.4 + 3 * k) * (1 if s > .5 else -1), v + (1.2 if k % 2 else -1.2))
            if shapely.contains_xy(top.buffer(-1.4), *q): obj.append(dict(kind='unit', x=q[0], y=q[1], w=2.1, d=1.5, z0=H, top=H + 1.7))
    return dict(ang=a, c=c, ground=0., levels=[(lv[0][0], 1.07, [])] + [(z, 1.07 if fl < 25 else .6, near(g)) for z, g in lv[1:]], pitched=[], objects=obj, err=[0, 0], n=0, new=True)
def from_parts(parts, H):
    """the same from the pieces of the map view (outline, top): what is still there at a height, from below; and the outline of all"""
    tops = []
    for z in sorted({round(t, 1) for _, t in parts}):
        if tops and z - tops[-1] < 2.5: tops[-1] = z
        else: tops.append(z)
    L = []
    for z in tops:
        g = biggest(shapely.union_all([p.buffer(.06, join_style='mitre') for p, t in parts if t > z - 2.4]).buffer(-.06, join_style='mitre'))
        if L: g = biggest(g.intersection(L[-1][1]))
        if g is None or g.area < 20: break
        L.append((z, g))
    if len(L) < 2: return None, None
    R = rings_of(L[0][1]); a = frame(R[0]); c = R[0].mean(0); base = shapely.Polygon(R[0], R[1:]); lv = [(L[0][0], 1.07, [])]
    for z, g in L[1:]: g = shapely.simplify(g, .1); lv.append((z, .6, [[turn(np.asarray(r.coords)[:-1], c, a) for r in [g.exterior, *g.interiors]]]))
    return dict(ang=a, c=c, ground=0., levels=lv, pitched=[], objects=[], err=[0, 0], n=0, new=True), base
def on(m, gz):
    """the same model on its ground"""
    return {**m, 'ground': gz, 'levels': [(z + gz, p, P) for z, p, P in m['levels']], 'objects': [{**o, 'z0': o['z0'] + gz, 'top': o['top'] + gz} for o in m['objects']]}

# ------------------------------------------------------------------ what has to change
def changes(F, J, old_near):
    """[dict(bin, i: outline that stays or -1, rings, H, fl, year, cls, how, m: shape or None, gone: outlines that are not there any more)]"""
    b = F.b; by = collections.defaultdict(list); out = []; ways = shapely.from_wkb(J['ways']); wt = shapely.STRtree(ways); lots = None
    for q in jobs(): by[tuple(int(v[0]) for v in tile_of([q['x']], [q['y']]))].append(q)
    need = {q['bbl'] for Q in by.values() for q in Q}; lots = {}
    for r in rows('pluto'):
        k = ident(r['bbl'])
        if k in need: lots[k] = {n: num(r.get(n)) for n in ('lotfront', 'lotdepth', 'bldgfront', 'bldgdepth', 'latitude', 'longitude', 'numfloors')}
    log(sum(map(len, by.values())), 'finished new houses in', len(by), 'tiles'); used = set(); n = 0; land = street_land([(q['x'], q['y']) for Q in by.values() for q in Q]); lt = shapely.STRtree(land)
    for key in sorted(by):
        I = F.near(*key, 60); at = shapely.STRtree(shapely.points([(q['x'], q['y']) for q in by[key]])); close = lambda P: np.unique(at.query(shapely.points(P), predicate='dwithin', distance=150)[0]) if len(P) else np.zeros(0, int); I = I[close(np.column_stack([b['cx'][I], b['cy'][I]]).astype(float))]; G = np.array([polygon(F.rings(i)) for i in I], object); t = shapely.STRtree(G); O = old_near(*key, 60); O = [O[k] for k in close([o[0] for o in O])]; OG = np.array([shapely.make_valid(shapely.transform(polygon(o[1]), lambda c: c + DATUM)) for o in O], object); ot = shapely.STRtree(OG) if len(O) else None; n += 1
        if n % 100 == 0: log(n, 'tiles', len(out), 'changes')
        for q in sorted(by[key], key=lambda q: -q['fl']):
            p = shapely.Point(q['x'], q['y']); fl = q['fl']; low = 2.3 * fl; r = 30 if fl >= 7 else 10; known = towers.TOWERS.get((q['no'], q['st'])) if fl > 20 else None; aim = known['h'] if known else q['rule']; near = t.query(p, predicate='dwithin', distance=r); own = [k for k in range(len(I)) if q['bin'] % 1000000 and b['bin'][I[k]] == q['bin'] and G[k].distance(p) < 120]
            ok = lambda k: b['fc'][I[k]] != 5110 and (float(b['h'][I[k]]) >= low or J['lot'][I[k]]['nb'] == 1 and J['lot'][I[k]]['yb'] >= 2015 and J['lot'][I[k]]['nf'] >= fl - 1 and b['year'][I[k]] < J['lot'][I[k]]['yb'] - 1 and G[k].area > 60 and fl >= 5)
            lot = [k for k in range(len(I)) if q['bbl'] and b['bbl'][I[k]] == q['bbl'] and G[k].distance(p) < 60]; there = {*own, *lot, *[k for k in near if b['year'][I[k]] >= 2014]} if fl >= 7 else own or lot or [k for k in near if G[k].distance(p) < 4]
            if fl > 20 and (q['no'], q['st']) in towers.LOWER: continue
            if any(ok(k) for k in there) and not known: continue
            if not known and any(b['year'][I[k]] >= 2015 and 0 < J['lot'][I[k]]['nf'] < .6 * fl and J['lot'][I[k]]['yb'] >= 2015 and b['h'][I[k]] >= 2.4 * J['lot'][I[k]]['nf'] for k in own): continue      # the tax record and the outline agree on a lower one (520 W 28 St: 11 floors, not 25)
            mine = ot.query(p, predicate='dwithin', distance=r) if ot is not None else []; tol = .35 if fl > 30 else .2; hi = [k for k in mine if (O[k][2] < 4 or fl >= 12) and abs(O[k][3] - aim) <= tol * aim + (1.5 if fl < 7 else 0) and OG[k].area > 25]; hi = max(hi, key=(lambda k: (round(O[k][3]), OG[k].area)) if fl >= 12 else lambda k: OG[k].area) if hi else None; whole = None
            H = float(O[hi][3]) if hi is not None else q['rule']; how = 'map' if hi is not None else 'floors'; steps = None
            if known: H, steps, how = known['h'], known.get('steps'), 'published'
            cand = [k for k in {*own, *[k for k in near if G[k].distance(p) < (12 if fl >= 7 else 3)]} if b['fc'][I[k]] != 5110 and G[k].area > (90 if fl >= 7 else 25) and int(I[k]) not in used]; k = max(cand, key=lambda k: (k in own, b['year'][I[k]] >= q['year'] - 4, G[k].intersection(p.buffer(12)).area)) if cand else None; ring = None
            if hi is not None and fl >= 12 and not steps:       # a tower that the map view has in pieces
                near_hi = [j for j in ot.query(OG[hi], predicate='dwithin', distance=.4) if O[j][3] > 6 and (O[j][2] > 4 or O[j][3] >= .55 * H or OG[j].intersection(OG[hi]).area > .3 * min(OG[j].area, OG[hi].area) or k is not None and b['year'][I[k]] >= 2015 and G[k].buffer(1).contains(OG[j]))]; whole, base = from_parts([(OG[j], float(O[j][3])) for j in near_hi], H)
                if whole is not None and (base.area > 4500 or base.area < 90 or k is not None and k in own and b['year'][I[k]] >= 2015 and base.area < .5 * G[k].area): whole = None
            if known and known.get('lot'): ring = lot_house(q, lots.get(q['bbl']), ways, wt); how += ', outline from the lot'
            elif whole is not None: ring = base; how += ', in pieces'
            elif hi is not None and O[hi][2] < 4 and fl >= 7 and (k is None or b['year'][I[k]] < 2015 and shapely.area(G[k].intersection(OG[hi])) < .6 * OG[hi].area): ring = biggest(OG[hi]); how += ', outline of the map'
            elif k is None or b['year'][I[k]] < 2010 and k not in own: ring = lot_house(q, lots.get(q['bbl']), ways, wt); how += ', outline from the lot'
            if known and known.get('size'): ring = box_at(p, *known['size'], ways, wt); how = 'published'
            gone = []; keep = []
            if ring is not None:
                lot_ = 'lot' in how or how == 'published' and known and known.get('size'); L_ = shapely.union_all(land[lt.query(ring, predicate='dwithin', distance=22)]) if lot_ else None; keep = [int(j) for j in t.query(ring, predicate='dwithin', distance=22)]
                if lot_: ring = settle(ring, road_at(p, ways, wt)[0], L_, [G[j] for j in keep if b['h'][I[j]] >= .6 * H or b['year'][I[j]] >= q['year'] - 3])
                for j in keep if ring is not None else ():
                    if G[j].area and G[j].intersection(ring).area > .5 * G[j].area and (b['h'][I[j]] < .6 * H or b['year'][I[j]] < q['year'] - 3) and b['year'][I[j]] < q['year']: gone.append(int(I[j]))
                rest = [G[j] for j in keep if int(I[j]) not in gone and int(I[j]) not in used]; rest += [polygon(c['rings']).buffer(.05) for c in out[-40:] if c['rings'] is not None]; ring = biggest(ring.difference(shapely.union_all(rest).buffer(.05, join_style='mitre'))) if rest and ring is not None else ring; ring = None if ring is None else biggest(ring.buffer(-.8, join_style='mitre').buffer(.8, join_style='mitre'))
                if ring is None or ring.area < (90 if fl >= 7 else 30): ring = None; gone = []
            if ring is None and (k is None or int(I[k]) in used): continue
            same = whole is not None and ring is not None and ring.area > .97 * base.area; R = rings_of(ring) if ring is not None else F.rings(I[k]); i = -1 if ring is not None else int(I[k]); used.add(i) if i >= 0 else used.update(gone); s = seed(q['bin'] or round(q['x']), 77)
            out.append(dict(bin=q['bin'] if q['bin'] % 1000000 else int(str(q['bbl'])[:1] or 1) * 1000000 + 990000 + len(out) % 9999, bbl=q['bbl'], i=i, rings=R if i < 0 else None, H=H, fl=fl, year=q['year'], cls=q['cls'], how=how, gone=gone, look=known, m=whole if same else body(R, H, fl, q['homes'], s, steps) if fl >= 7 or known else None, no=q['no'], st=q['st'], x=q['x'], y=q['y'], area=polygon(R).area))
    return out
def found(F, J, old_near):
    f = f'{OWN}newer.pkl'
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    C = changes(F, J, old_near); pickle.dump(C, open(f + '.t', 'wb'), 4); os.replace(f + '.t', f); return C
def road_at(p, ways, wt):
    w = ways[int(wt.nearest(p))]; c = shapely.get_coordinates(shapely.shortest_line(p, w)); d = c[1] - c[0]; return d / max(1e-6, math.hypot(*d)), math.hypot(*d)
def street_land(P):
    """roadways and sidewalks near these places, one polygon each: no house stands on them"""
    f = f'{OWN}street-land.pkl'
    if os.path.exists(f): return np.array(shapely.from_wkb(pickle.load(open(f, 'rb'))), object)
    from scipy.spatial import cKDTree
    T = cKDTree(np.array(P)); first = re.compile(r'\[\[\[+(-7\d\.\d+),\s*(4\d\.\d+)'); out = []
    for name in ('roadbed', 'sidewalk'):
        with gzip.open(f'{IN}{name}.jsonl.gz', 'rt') as o:
            for l in o:
                m = first.search(l)
                if not m or T.query(loc(np.array([[float(m[1]), float(m[2])]]))[0])[0] > 700: continue      # a piece is as long as a block
                g = shapely.transform(shapely.force_2d(shapely.from_geojson(json.dumps(json.loads(l)['the_geom']))), loc); g = shapely.get_parts(shapely.make_valid(g)); x0, y0, x1, y1 = shapely.bounds(g).T; i = [k for k, c in enumerate(zip((x0 + x1) / 2, (y0 + y1) / 2, np.hypot(x1 - x0, y1 - y0) / 2)) if shapely.area(g[k]) and T.query(c[:2])[0] < c[2] + 60]; out += [q for q in g[i] if q.geom_type == 'Polygon']
        log(name, len(out), 'pieces near new houses')
    pickle.dump(shapely.to_wkb(np.array(out, object)).tolist(), open(f, 'wb'), 4); return np.array(out, object)
def settle(ring, n, street, others):
    """a house drawn from the size of its lot is moved off the street and its neighbours, as little as it takes, and what still stands in the street is cut off. n: the way to the street"""
    bad = shapely.union_all([street, *[g.buffer(.05) for g in others]]) if others else street; t = np.array([-n[1], n[0]]); best = None
    if shapely.area(shapely.intersection(ring, bad)) > .02 * ring.area:
        for d in range(0, 21, 1):
            for u in (0, 1.5, -1.5, 3, -3, 5, -5, 8, -8, 12, -12):
                g = shapely.transform(ring, lambda c: c - n * d + t * u); a = g.area - shapely.area(shapely.intersection(g, bad)) - ring.area * .004 * (d + abs(u))
                if best is None or a > best[0]: best = a, g
        ring = best[1]
    return biggest(ring.difference(street.buffer(.05)))
def box_at(p, l, w, ways, wt):
    n, _ = road_at(p, ways, wt); t = np.array([-n[1], n[0]]); c = np.array(p.coords[0]); return shapely.Polygon([c + t * a * l / 2 + n * e * w / 2 for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]).normalize()
def lot_house(q, lot, ways, wt):
    """the house in the size of the lot record on its street: front at the lot line, the yard behind it"""
    if not lot or lot['lotfront'] < 10 or lot['lotdepth'] < 20: return None
    c = loc(np.array([[lot['longitude'], lot['latitude']]]))[0] + DATUM if lot['longitude'] else np.array([q['x'], q['y']]); c = np.array([q['x'], q['y']]) if math.hypot(c[0] - q['x'], c[1] - q['y']) > 60 else c; n, _ = road_at(shapely.Point(c), ways, wt); t = np.array([-n[1], n[0]]); lf, ld = lot['lotfront'] * FT_, lot['lotdepth'] * FT_
    w = min(lf, (lot['bldgfront'] * FT_ if lot['bldgfront'] > 9 else lf)); d = min(ld, lot['bldgdepth'] * FT_ if lot['bldgdepth'] > 15 else ld - 9.1 if ld > 24 else ld * .7); f = c + n * ld / 2; return shapely.Polygon([f - t * w / 2 - n * d, f + t * w / 2 - n * d, f + t * w / 2, f - t * w / 2])

# ------------------------------------------------------------------ into the arrays of the footprints
def apply(F, J, C):
    """footprints and records with the changes in them; F.new[index] = change"""
    b = np.array(F.b); lot, door = np.array(J['lot']), np.array(J['door']); gone = {i for c in C for i in c['gone']}; add = [c for c in C if c['i'] < 0]; n = len(b); B = np.zeros(len(add), b.dtype); LO, DO = np.zeros(len(add), lot.dtype), np.zeros(len(add), door.dtype); from scipy.spatial import cKDTree; T = cKDTree(np.column_stack([b['cx'], b['cy']]).astype(float)); of = {int(v): k for k, v in enumerate(b['bbl'])}
    def fill(r, l, c):
        r['h'] = c['H']; r['year'] = c['year']; l['nf'] = c['fl']; l['yb'] = c['year']; l['ya'] = 0
        if c['cls']: l['cls'] = c['cls']
    for c in C:
        if c['i'] >= 0: i = c['i']; fill(b[i:i + 1], lot[i:i + 1], c); b['bin'][i] = c['bin'] if b['bin'][i] % 1000000 == 0 else b['bin'][i]; c['bin'] = int(b['bin'][i])
    xy, ro, fo = [np.asarray(F.xy)], np.diff(F.r).tolist(), np.diff(F.f).tolist()
    for k, c in enumerate(add):
        r = B[k:k + 1]; q = c['rings'][0]; m = q.mean(0); r['bin'], r['bbl'], r['fc'], r['area'], r['cx'], r['cy'] = c['bin'], c['bbl'], 2100, c['area'], m[0], m[1]; r['x0'], r['y0'] = q.min(0); r['x1'], r['y1'] = q.max(0); r['tx'], r['ty'] = tile_of(m[0], m[1]); d, j = T.query(m, 12); r['gz'] = float(np.median(b['gz'][j[:5]]))
        if c['bbl'] in of: LO[k] = lot[of[c['bbl']]]
        LO['nb'][k] = 1; fill(r, LO[k:k + 1], c); LO['no'][k] = c['no']; xy.append(np.concatenate(c['rings']).astype('f4')); ro += [len(v) for v in c['rings']]; fo.append(len(c['rings']))
    b = np.concatenate([b, B]); lot, door = np.concatenate([lot, LO]), np.concatenate([door, DO]); xy = np.concatenate(xy); ro, fo = np.array(ro), np.array(fo); live = np.ones(len(b), bool); live[list(gone)] = False; o = np.flatnonzero(live)
    X, Y = corner(b['tx'][o].astype(float), b['ty'][o].astype(float)); ch = np.clip(((b['cy'][o] - Y) / CS).astype(int), 0, 7) * 8 + np.clip(((b['cx'][o] - X) / CS).astype(int), 0, 7); o = o[np.lexsort((b['bin'][o], b['cx'][o], ch, b['ty'][o], b['tx'][o]))]
    f0 = np.concatenate([[0], np.cumsum(fo)]); r0 = np.concatenate([[0], np.cumsum(ro)]); k = np.concatenate([np.arange(f0[i], f0[i + 1]) for i in o]); st, ln = r0[k], ro[k]; at = np.repeat(st - np.concatenate([[0], np.cumsum(ln)[:-1]]), ln) + np.arange(ln.sum()); b = b[o]; t = np.flatnonzero(np.r_[True, (np.diff(b['tx']) != 0) | (np.diff(b['ty']) != 0), True])
    F2 = Feet(dict(b=b, xy=xy[at], r=np.concatenate([[0], np.cumsum(ln)]), f=np.concatenate([[0], np.cumsum(fo[o])]), tiles=np.array([(b['tx'][a], b['ty'][a], a, z) for a, z in zip(t[:-1], t[1:])], 'i8'))); back = np.full(n + len(add), -1); back[o] = np.arange(len(o)); a = iter(range(n, n + len(add))); F2.new = {}
    for c in C: F2.new[int(back[c['i'] if c['i'] >= 0 else next(a)])] = c
    F2.new.pop(-1, None); log(len(C), 'new houses:', len(add), 'with an outline of their own,', len(gone), 'old ones gone'); return F2, {**J, 'lot': lot[o], 'door': door[o]}
