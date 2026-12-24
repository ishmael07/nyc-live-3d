"""What a building is: type (27 New York kinds), storeys, year, roof, use of the ground floor, fire escapes, stoop - from the lot, landmark, door-height and violation records, by fixed rules (studied on 5,132 matched buildings)."""
from common import *
from tones_in import T, TYPES, ROWS
OLDROW = lambda y: 'FED' if y < 1835 else 'GRK' if y < 1852 else 'ITL' if y < 1877 else 'NGQ'
# storey: ground, typical, what the raised basement or parapet adds - used where the lot record has no usable number of floors
STOREY = dict(FED=(3, 2.75), GRK=(3.5, 3), ITL=(3.7, 3.15), NGQ=(3.6, 3.15), TOL=(3.6, 3.2), TNL=(3.5, 3.1), LFT=(4.7, 4), LFB=(4.8, 3.75), LIM=(5.2, 3.85), SET=(5.2, 3.7), PWA=(3.6, 3.05), PWT=(4.6, 3.3), WBA=(3.6, 2.85), HSP=(2.9, 2.65), INT=(5.6, 3.8), PMO=(5.8, 3.85), GLS=(5.5, 3.25), NYB=(4.2, 3.05), RWB=(3.1, 3), BRH=(2.8, 2.7), FRM=(2.9, 2.6), INF=(2.7, 2.75), GAR=(4.6, 4), TAX=(4.4, 3.3), CIV=(5, 4.4), CHU=(6.5, 5), SCH=(4.3, 4.2), none=(3.5, 3.2))
def year(b, lot, lm):
    """landmark report, then the footprint's own year, then the lot's; 1931 on a lot means "unknown, before 1931"."""
    y = lm[0] if lm and lm[0] > 1650 else 0; known = 3 if y else 0
    if not y and 1650 < b['year'] < 2030: y, known = int(b['year']), 2
    if not y and 1650 < lot['yb'] < 2030: y, known = int(lot['yb']), 1
    return y, known
LOFTS = ('SoHo', 'Tribeca', 'Ladies', 'NoHo')
def base_type(c, y, n, w, boro, units, ha, lotarea, nb, hd, det, glass):
    """from the lot's class code, year (0 = unknown), floors, front width"""
    k = c[:1]; y = y or 1920
    if k in ('V', 'T') and k or c in ('Q0', 'Z2', 'Z7', 'G7') or (n == 0 and k and k in 'GQUZ'): return 'none'
    if k == 'M': return 'CHU'
    if k == 'W': return 'SCH' if y < 2000 or n <= 6 else 'NYB'
    if k in ('P', 'Y') or (k == 'I' and y < 1950) or k in ('U', 'Z', 'Q'): return 'CIV'
    if k in ('G', 'E') or (k == 'F' and n <= 3): return 'GAR'
    if ha and n >= 5: return 'HSP'
    if k in ('A', 'B') or c in ('C0', 'C3'):                                   # one to four families
        if (boro == 1 or c == 'A4' or (boro == 3 and y < 1915 and n >= 2.75 and not det)) and y < 1920: return OLDROW(y)
        if c == 'B2' or (c in ('A0', 'A2', 'A6') and y < 1946) or (c in ('A1', 'B3', 'B9', 'A9', 'A3') and det and y < 1946): return 'FRM' if y < 1975 else 'INF'
        if y >= 1975: return 'INF'
        return 'RWB' if y < 1932 and c != 'A5' or y < 1925 else 'BRH'
    if k == 'K' or k == 'S' and n <= 2 and y >= 1900 or k == 'O' and n <= 2.5:
        if n <= 2.5: return 'TAX'
        if y < 1902: return 'LFT'
        return 'GLS' if y >= 2000 else 'PMO' if y >= 1946 else 'LFB' if n >= 4 else 'LFT'
    if k in ('S', 'C', 'D', 'R', 'N', 'I', 'L'):
        if k == 'L': return 'LFT' if y < 1902 else 'LFB'
        if y < 1902:
            if n >= 4 and y >= 1850 and any(h in hd for h in LOFTS): return 'LFT'
            ten = (c in ('C1', 'C4', 'C7', 'CM') or n >= 5 or units / max(n, 1) >= 1.75) and n >= 5 and (w >= 7 or w == 0)      # lower or under 23 ft wide: a converted row house
            return 'TOL' if ten and y >= 1852 else OLDROW(y)
        if n <= 2.5: return 'RWB' if y < 1940 else 'BRH' if y < 1975 else 'INF'
        if y < 1946:
            if n >= 17: return 'PWT'
            if k in ('D', 'R', 'I') or n >= 7 or (c in ('C6', 'C8', 'C9') and w >= 18.3): return 'PWA'
            return 'TNL' if y < 1932 or n <= 4 else 'PWA'
        if glass and n >= 12 and y < 2000: return 'GLS' if y >= 1965 else 'INT'
        if y < 1976: return 'HSP' if k == 'D' and lotarea > 80000 and nb >= 3 else 'WBA'
        if glass: return 'GLS'
        if y < 2000: return 'WBA' if n >= 7 else 'INF'
        return 'GLS' if n >= 20 else 'NYB'
    if k in ('O', 'H', 'J', 'F'):
        if k == 'J' and n <= 4: return 'CIV' if y < 1946 else 'TAX'
        if y < 1917: return 'LIM' if (n >= 5 and k == 'O' or k == 'H') else 'LFT'
        if y < 1946: return 'SET' if n >= 9 else 'LIM' if k == 'H' else 'LFB'
        if y < 1976: return 'INT'
        if y < 2000: return 'GLS' if glass and n >= 20 else 'PMO'
        return 'GLS' if n >= 8 or glass else 'NYB'
    return ''
def tall(ty, y, c):
    """twelve storeys or more cannot be a row house, a garage or a town hall: the type a tower of that year has"""
    y = y or 2000; flats = c[:1] in ('C', 'D', 'R', 'S') or c in ('RM', 'H8')
    if ty == 'CHU' or ty in ('CIV', 'SCH') and y < 1946 or c == 'G1': return ty
    if ty in ('CIV', 'SCH', 'none', 'INF', 'GAR', 'TAX', 'RWB', 'BRH', 'FRM') and y >= 1946: return 'GLS' if y >= 1995 or y >= 1976 and not flats else 'WBA' if flats else 'INT'
    if ty in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL', 'TNL', 'RWB', 'BRH', 'FRM'): return 'PWA' if flats and y < 1922 else 'PWT' if flats else 'LIM' if y < 1917 else 'SET'
    return 'LIM' if ty in ('LFT', 'GAR', 'TAX') and y < 1917 else 'SET' if ty in ('LFT', 'GAR', 'TAX') else ty
def report_type(lm, base, y, n, w, boro, iron):
    """a landmark report names the building: its words win over the lot's class code. None = the report does not help"""
    st, bt = lm[1].lower(), f'{lm[6]} {lm[7]}'.lower(); has = lambda *k: any(q in bt for q in k)
    if has('church', 'synagogue', 'chapel', 'meeting house', 'cathedral', 'temple') and not has('rectory', 'parsonage', 'house and', 'sunday', 'convent', 'mission', 'parish house'): return 'CHU'
    if has('garage', 'stable', 'carriage') and not has('free-standing', 'residence'): return 'GAR'
    if has('school', 'college', 'university', 'seminary') and not has('row house'): return 'SCH'
    if has('library', 'museum', 'court', 'police', 'fire station', 'firehouse', 'armory', 'post office', 'club', 'bathhouse', 'public bath', 'city hall', 'power house', 'substation', 'community', 'cultural') or bt.startswith('bank ') or has('theater', 'theatre') and n < 7: return 'CIV'
    if iron and y < 1912 and n >= 3: return 'LFT'
    if has('loft', 'warehouse', 'factory', 'storehouse', 'counting', 'department store', 'workshop', 'manufactur'): return 'LFT' if y < 1904 else 'LFB' if n >= 4 else 'GAR' if has('factory', 'warehouse', 'workshop') else 'LFB'
    if has('taxpayer'): return 'TAX'
    if has('row house', 'town house', 'rowhouse', 'double house', 'mansion', 'converted dwelling', 'altered dwelling', 'dwelling', 'row houses', 'residential structure', 'attached house') and not has('multiple', 'wood frame'):
        if re.search(r'federal|georgian|colonial', st) and (y < 1840 or y >= 1895) and 'grec' not in st: return 'FED' if boro in (1, 3) or y < 1840 else base
        if 'greek' in st: return 'GRK'
        if re.search('italianate|second empire|gothic|round arch', st) and y < 1885: return 'ITL'
        if re.search('grec|queen|romanesque|renaissance|beaux|eastlake|victorian|flemish|francois|chateau|classic', st) and y < 1925: return 'NGQ'
        if y < 1920 and (boro in (1, 3) or base in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL')): return OLDROW(y)
        return base if base not in ('TOL', 'TNL') else OLDROW(y) if y < 1920 else base
    if has('tenement', 'flats', 'store and residence', 'store and dwelling', 'multiple dwelling'):
        if n >= 7: return 'PWA'
        return ('TOL' if n >= 4 or w >= 7.3 else OLDROW(y)) if y < 1902 else 'TNL' if y < 1932 else base
    if has('apartment', 'garden apartments') and y < 1946: return 'PWT' if n >= 17 else 'PWA' if n >= 6 or y >= 1920 else 'TOL' if y < 1902 and n >= 4 else 'TNL'
    if has('office', 'bank'): return 'LIM' if y < 1917 and n >= 5 else 'SET' if y < 1946 and n >= 9 else 'CIV' if 'bank' in bt and n < 5 and y < 1946 else base
    if has('free-standing', 'detached', 'two-family', 'wood frame') and boro != 1 and y < 1946: return 'FRM' if 'wood' in lm[2].lower() or 'shingle' in lm[2].lower() or 'clapboard' in lm[2].lower() else 'BRH' if y >= 1925 else 'RWB' if base in ('RWB', 'BRH') else base
    return None
def storeys(ty, H, rise):
    """number of floors from the height"""
    g, t = STOREY[ty]; top = {'FED': .3, 'GRK': .3}.get(ty, .9 if H > 6 else .3); return max(1, 1 + round((H - rise * (ty in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL', 'RWB', 'BRH', 'FRM')) - g - top) / t))
def roof_kind(ty, y, s, pitched, named, boro=1):
    n = TYPES[ty]
    if n == 'FRM' or (n in ('BRH', 'RWB') and pitched): return 4 if s < .93 else 7
    if n in ('CHU',): return 7 if s < .6 else 4
    if n in ('CIV', 'LIM') and 'copper' in named: return 6
    if pitched and n in ROWN: return 7 if s < .3 else 4 if s < .5 else 0
    if pitched and boro > 1: return 4
    if y >= 2009: return 3 if s < .7 else 1 if s < .9 else 8
    if n in ('WBA', 'HSP', 'INT', 'PMO', 'GLS', 'NYB', 'SCH'): return 1 if s < .5 else 3 if s < .78 else 0
    if n in ('SET', 'LIM', 'LFB', 'PWT', 'PWA'): return 0 if s < .45 else 1 if s < .62 else 2 if s < .85 else 3
    return 2 if s < .48 else 0 if s < .82 else 3
ROWN = ('FED', 'GRK', 'ITL', 'NGQ')
def ground_use(c, ty, shops, food, retail, front, fc, n):
    """low four bits of the use byte"""
    k = c[:1]; name = TYPES[ty]
    if fc == 5110: return 4
    if ty == 0: return 14
    if food and (shops or retail > 0 or k in ('K', 'S')): return 3
    if shops or retail > 0 and k not in ('W', 'M', 'I'): return 2
    if k == 'H': return 10
    if k == 'J': return 11
    if k == 'I': return 12
    if name == 'SCH' or k == 'W': return 6
    if name == 'CHU': return 7
    if k in ('K',): return 2
    if k == 'G' and front: return 4
    if k in ('E', 'F'): return 5
    if k in ('U', 'T'): return 14
    if name == 'CIV' or k in ('P', 'Y'): return 8
    if k in ('O', 'L') or (k in ('D', 'R') and n >= 6): return 1
    return 0
def gable(c, y, n, touch, boro, s):
    """has the house a pitched roof? Shares counted on 1,791 houses in nine quarters of four boroughs that were read from the lidar"""
    if boro == 1 or n > 3 or not c: return False
    late = y >= 1946; t = min(2, touch)
    if c in ('A0', 'A1', 'A2', 'A3', 'A6', 'A8', 'A9'): p = (1, 1, .5)[t] if late else (.8, .67, .25)[t]
    elif c == 'A5': p = .83 if late else .25
    elif c in ('B2', 'B3', 'B9'): p = (.96, .79, 0)[t] if late else (.66, .09, .03)[t]
    elif c in ('B1', 'S1'): p = (.4, .15, 0)[t] if late else (.5, .1, 0)[t]
    elif c == 'C0': p = .38 if late else (.34, .09, 0)[t]
    else: p = 0
    return s < p
PAR = dict(FED=.2, GRK=.5, ITL=.5, NGQ=.6, RWB=.6, BRH=.4, FRM=0, INF=.6, TOL=.8, TNL=.8, PWA=1, PWT=.9, LIM=1, SET=.8, LFT=.7, LFB=.8, TAX=.8, GLS=1.1, WBA=.8, HSP=.9, PMO=.8, INT=.9)
OLD_ = ('PWA', 'PWT', 'LIM', 'SET', 'LFT', 'LFB', 'HSP', 'TNL', 'TOL', 'WBA', 'SCH'); BIG = ('GLS', 'NYB', 'INT', 'PMO', 'WBA', 'HSP', 'SCH', 'CIV')
def frame(R, EL):
    """the frame of solid records: angle of the longest wall in tenths of a degree, and the turn into it about the first corner"""
    k = int(EL[:len(R)].argmax()); d = R[(k + 1) % len(R)] - R[k]; a = round(math.degrees(math.atan2(d[1], d[0])) * 10) % 900; t = math.radians(a / 10); c, s = math.cos(t), math.sin(t); return a, lambda p: np.column_stack([(p[:, 0] - R[0, 0]) * c + (p[:, 1] - R[0, 1]) * s, -(p[:, 0] - R[0, 0]) * s + (p[:, 1] - R[0, 1]) * c])
def grid(g, x0, y0, x1, y1, step=.6): X, Y = np.meshgrid(np.arange(x0 + step / 2, x1, max(step, (x1 - x0) / 24)), np.arange(y0 + step / 2, y1, max(step, (y1 - y0) / 24))); return X, Y, shapely.contains_xy(g, X, Y)
def pitched(rings, EL, H, brick, b):
    """a likely pitched roof on the main body of a small house. H is the ridge (the city's roof height is, by 603 houses that were read). -> (angle, eave height, wings) for pack.flat"""
    a, turn = frame(rings[0], EL); L = turn(rings[0]); S = [seed(b, 70 + q) for q in range(4)]; bx = [*L.min(0), *L.max(0)]
    if abs(area(L)) < .8 * (bx[2] - bx[0]) * (bx[3] - bx[1]):                # an L or a porch: cut the box where a corner is, as long as that loses less house than it saves air
        X, Y, M = grid(polygon([L]), *bx, .4); score = lambda q: (np.where(M, 1., -1.6) * ((X > q[0]) & (X < q[2]) & (Y > q[1]) & (Y < q[3]))).sum()
        for _ in range(2): c = [bx] + [[v if k == j else w for k, w in enumerate(bx)] for p in L for j, v in ((0, p[0]), (1, p[1]), (2, p[0]), (3, p[1]))]; bx = max((q for q in c if q[2] - q[0] > 3 and q[3] - q[1] > 3), key=score, default=bx)
    w, d = bx[2] - bx[0], bx[3] - bx[1]; along = w >= d; along = along if S[0] < (.72 if max(w, d) > 1.4 * min(w, d) else .5) else not along; half = (d if along else w) / 2; sl = 21 + 18 * S[1]; rise = max(.9, min(.34 * H, math.tan(math.radians(sl)) * half)); sl = min(110, round(math.degrees(math.atan(rise / half)) * 2)); k = math.tan(math.radians(sl / 2)); e = H - k * half
    P = [(45, sl, e - k * bx[1]), (135, sl, e + k * bx[3])] if along else [(0, sl, e - k * bx[0]), (90, sl, e + k * bx[2])]
    if S[2] < (.35 if brick else .12): P += [(0, sl, e - k * bx[0]), (90, sl, e + k * bx[2])] if along else [(45, sl, e - k * bx[1]), (135, sl, e + k * bx[3])]      # hipped
    return a, e, [(bx, e, P)]
def on_slope(o, wing):
    """a chimney of roof_things moved from the flat roof onto a pitched one: it starts just under the tiles at its own place and ends above the ridge"""
    kind, x, y, w, d, z0, z1 = o; bx, eave, P = wing; mx, my = (bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2; near = lambda v, m, r: m + max(-r, min(r, v - m))
    if P[0][0] == 45: x, y = near(x, mx, (bx[2] - bx[0]) / 2 - w / 2 - .15), near(y, my, .9)      # beside the ridge, where the fireplaces' flues come out
    else: x, y = near(x, mx, .9), near(y, my, (bx[3] - bx[1]) / 2 - d / 2 - .15)
    at = lambda x, y: max(eave, min(math.tan(math.radians(s / 2)) * (math.cos(math.radians(a * 2)) * x + math.sin(math.radians(a * 2)) * y) + c for a, s, c in P))
    return kind, x, y, w, d, min(at(x + i * w / 2, y + j * d / 2) for i in (-1, 1) for j in (-1, 1)) - .3, z1
def roof_things(rings, EL, ty, n, H, y, tanks, cooling, b):
    """a likely roof where the lidar was not read: (angle in tenths of a degree, parapet, objects) in the frame of pack.flat. How often each thing stands on which kind of house is counted on 3,500 roofs of the Village and Midtown that were read"""
    name = TYPES[ty]; par = PAR.get(name, .6); R = rings[0]; a, turn = frame(R, EL); A = abs(area(R)); S = [seed(b, 40 + q) for q in range(12)]; out = []; want = []
    if name in ('GAR', 'none') or A < 45: return a, par, out
    p = (0 if n < 5 else .1 if n == 5 else .28 if n < 9 else .6) if name in OLD_ and y < 1970 else .35 if n >= 14 and name in BIG else 0; p *= 1 if b < 2000000 else .7; m = min(3, tanks) if tanks else (1 + (n > 13 and S[1] < .4)) if S[0] < p and A > 110 else 0
    for q in range(m): w = 3.4 + .8 * S[2 + q]; z = H + 2 + 2.6 * S[3]; want.append(('tank', w, w, z, z + w * 1.05 + .6, q))
    for x, y_, w, d_, g in cooling[:3]: u = turn(np.array([[x, y_]]))[0]; out.append(('unit', float(u[0]), float(u[1]), min(8., max(1.5, w)), min(8., max(1.5, d_)), H, H + 3))
    p = 0 if n < 3 else .33 if name in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL', 'TNL', 'RWB') else .55 if n < 7 else .8
    if S[5] < p: want.append(('bulkhead', 2.6, 3.4 if A < 400 else 5.2, H, H + 2.7 + (1.6 if n > 6 else 0), 3))
    if n > 11 and A > 700: want.append(('bulkhead', 7, 5, H, H + 4.5, 4))
    old = y < 1965 and name not in ('GLS', 'NYB'); want += [('chimney', .8, 1.4, H, H + 1.1 + S[7], 5 + q) for q in range((1 + (S[6] < .3)) if old and n < 7 and S[8] < .55 else 0)]
    if name in ('TAX', 'LFT', 'LFB', 'LIM', 'SET', 'GLS', 'NYB', 'CIV', 'INT', 'HSP', 'SCH'): want += [('unit', 2.4, 1.8, H, H + 1.5, 8 + q) for q in range(min(4, (S[9] < .45) + int(A / 700)))]
    if not want: return a, par, out
    L = turn(R); g = polygon([L] + [turn(r) for r in rings[1:]]); x0, y0 = L.min(0); x1, y1 = L.max(0); X, Y, M = grid(g, x0, y0, x1, y1); X, Y, M = X.ravel(), Y.ravel(), M.ravel(); D = np.where(M, shapely.distance(shapely.points(X, Y), g.boundary), 0)
    for kind, w, d_, z0, z1, q in want:      # chimneys on a wall, all else at a place of its own well inside
        r = max(w, d_) / 2; ok = (D > .3) & (D < 1.1) if kind == 'chimney' else D > r + (.5 if kind != 'bulkhead' else .15)
        for o in out: ok &= (np.abs(X - o[1]) > (w + o[3]) / 2 + .3) | (np.abs(Y - o[2]) > (d_ + o[4]) / 2 + .3)
        k = np.flatnonzero(ok)
        if len(k): j = k[int(seed(b, 60 + q) * len(k))]; out.append((kind, float(X[j]), float(Y[j]), w, d_, z0, z1))
    return a, par, out
