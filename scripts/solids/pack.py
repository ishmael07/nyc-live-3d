"""Bytes: the solid record of a building (tiers, wings, roof objects) and a finished tile, version 1. The browser's reader lists the blocks in the same order (src/walk/city/solids.js); test/solids-data.test.js holds a second one.

What the numbers mean (z in metres above the building's own ground, which is the sidewalk at its street wall):
  H       top of the lowest roof level: the whole footprint is filled up to here. Without a solid record this is simply the height of the building
  tiers   what stands on top of it, each `dz` above the one before. Nested: tier k lies inside tier k-1. `link` k+1 = this edge lies on edge k of the outer ring: the facade runs up unbroken
  floors  storeys of the whole building, up to the top of its main mass (H + the sum of dz up to there), not of the lowest level
  door    house number; Queens numbers with a hyphen, 83-28, are 100000 + 8328
  more    bit 0: the old city has no walls here; bits 1-2: why flag 14 is set; bits 3-4: where the stoop or door stands on the front edge, seen along the edge (0 unknown, 1 first third, 2 middle, 3 last third)
  kin     seed of the row or series that one builder put up, 1-255; 0 = the house stands alone. What such a row shares is drawn from it, never from the building number
  form    kind of house within the type: FORM below, the same numbers as in src/walk/city/forms.js
  two     tone of a second wall material (0 none): it covers the wall from the ground up to `split` decimetres, `wall` is what stands above it
  bits    1 a garage by the record, 2 it lies under the house, 4 the top one of the `floors` is half a storey under a pitched roof (its windows sit in the gable), 8 a church with a tower, 16 a street with wooden poles
These five came last: readers of before skip them, and a tile without them reads as 0"""
from common import *
KINDS = dict(tank=0, bulkhead=1, chimney=2, unit=3)
FORM = dict(CAPE=1, BUNG=2, RANCH=3, SIT=4, NEWV=5, FED=6, TUD=7, PWB=8, PWD=9, BOW=10, SUN=11, ENG=12, FRR=13, FSQ=14, GAB=15, COL=16, HIGH=17, SPLIT=18, TEN=20, CARR=21, BANK=22, STAGE=23, MANS=24, NAVE=30, SPIRE=31); GARAGE, UNDER, HALF, TOWER, POLES = 1, 2, 4, 8, 16
class Solid:
    """a roof model of roofs.py, seen from the building's ground g (NAVD88)"""
    def __init__(s, m, R, g):
        s.m, s.g = m, g; a = m['ang']; s.ca, s.sa = math.cos(a), math.sin(a); s.c = np.array(m['c'], float); s.R = R
        s.H = max(2., m['levels'][0][0] - g); s.levels = [(s.H, m['levels'][0][1], None)]
        for z, p, P in m['levels'][1:]:
            P = [q for q in P if q]
            if P and z - g > s.levels[-1][0] + .25: s.levels.append((z - g, p, [[s.world(r) for r in q] for q in P]))
        s.objects = list(m['objects'])
        s.shapes = [polygon(R)] + [shapely.union_all([shapely.make_valid(shapely.Polygon(q[0], q[1:])) for q in P]) for _, _, P in s.levels[1:]]
    def world(s, r): r = np.asarray(r, float); return np.column_stack([s.c[0] + r[:, 0] * s.ca - r[:, 1] * s.sa, s.c[1] + r[:, 0] * s.sa + r[:, 1] * s.ca])
    def turned(s, p): d = np.asarray(p, float) - s.c; return d[:, 0] * s.ca + d[:, 1] * s.sa, -d[:, 0] * s.sa + d[:, 1] * s.ca
    def at(s, p, roofs=True):
        """height of the walls at world points"""
        p = np.atleast_2d(p); z = np.full(len(p), s.H)
        for (h, _, _), g in zip(s.levels[1:], s.shapes[1:]): z[shapely.contains_xy(g, p[:, 0], p[:, 1])] = h
        if roofs and s.m['pitched']:
            u, v = s.turned(p)
            for w in s.m['pitched']:
                b = w['box']; i = (u >= b[0] - .4) & (v >= b[1] - .4) & (u <= b[2] + .4) & (v <= b[3] + .4); q = np.maximum(w['eave'], np.min([a * u + b_ * v + c for a, b_, c in w['planes']], 0)) - s.g; z[i] = np.maximum(z[i], q[i])
        return z
    def cut(s, k):
        """take off level k and all above it, with what stands there"""
        z = s.levels[k][0]; s.levels, s.shapes = s.levels[:k], s.shapes[:k]; s.objects = [o for o in s.objects if o.get('z0', o['top'] - 6) - s.g < z - 1.5]
    def spire(s): x, y, z = s.m['mast'][:3]; u, v = s.turned([(x, y)]); w = min(2.4, .35 + s.m['mast'][3] / 250); s.objects.append(dict(kind='unit', x=float(u[0]), y=float(v[0]), w=w, d=w, z0=s.levels[-1][0] + s.g - 1, top=z))
    def main(s):
        """height of the main mass: the tower on a podium, but not the lift house on a tower"""
        return max(zip(s.levels, s.shapes), key=lambda q: q[0][0] * math.sqrt(max(1, q[1].area)))[0][0]
    def top(s): return max(s.levels[-1][0], max((float(max(w['eave'], w.get('hi', w['eave']))) - s.g for w in s.m['pitched']), default=0))
def flat(ang, parapet, objects, wings=()):
    """a plain box with things on its roof, by rule: the same record without tiers. objects: (kind, x, y, w, d, z0, top) in metres, in the frame of all solid records: turned by ang about the first corner. wings: (box, eave, planes (direction in 2 degrees, slope in half degrees, height at the first corner))"""
    return vi(ang) + vi(round(parapet * 10)) + vi(0) + vi(len(wings)) + b''.join(vi(len(P)) + zs(round(v * 10) for v in q) + vi(round(e * 10)) + b''.join(vi(az) + vi(sl) + zz(round(c * 10)) for az, sl, c in P) for q, e, P in wings) + vi(len(objects)) + b''.join(vi(KINDS[o[0]]) + zz(round(o[1] * 5)) + zz(round(o[2] * 5)) + vi(max(1, round(o[3] * 5))) + vi(max(1, round(o[4] * 5))) + vi(max(0, round(o[5] * 10))) + vi(max(0, round(o[6] * 10))) for o in objects)
def ring(L, link):
    """one ring in decimetres. Right-angled rings need one number per corner: the coordinate that changes"""
    c = np.round(L * 10).astype(int); keep = [k for k in range(len(c)) if (c[k] != c[k - 1]).any()]; c = c[keep]; L = L[keep]; n = len(c)
    if n < 3: return None
    d = np.roll(c, -1, 0) - c; q = d.copy(); q[np.abs(q) <= 1] = 0; ax = q[:, 0] == 0; alt = n % 2 == 0 and ((q[:, 0] == 0) != (q[:, 1] == 0)).all() and (ax != np.roll(ax, -1)).all(); yf = int(alt and ax[0])
    o = vi(n * 4 + (2 if alt else 0) + yf) + zz(c[0, 0]) + zz(c[0, 1])
    if alt:
        x, y = c[0]
        for k in range(n - 2):
            a = (k + yf) & 1; new = c[k + 1, a]; o += zz(new - (y if a else x)); x, y = (x, new) if a else (new, y)
    else:
        for k in range(n - 1): o += zz(d[k, 0]) + zz(d[k, 1])
    return o + vs(link(L[k], L[(k + 1) % n]) for k in range(n))
def solid(S):
    """Solid -> record bytes"""
    m = S.m; ang = round((math.degrees(m['ang']) % 90) * 10) % 900; t = math.radians(ang / 10); ca, sa = math.cos(t), math.sin(t); f = S.R[0]; f0 = f[0]; into = lambda p: np.column_stack([(p[:, 0] - f0[0]) * ca + (p[:, 1] - f0[1]) * sa, -(p[:, 0] - f0[0]) * sa + (p[:, 1] - f0[1]) * ca]); FL = into(f); D = np.roll(FL, -1, 0) - FL; N_ = np.hypot(D[:, 0], D[:, 1]); D = D / np.maximum(N_, 1e-9)[:, None]
    def link(p, q):
        e0 = np.abs(D[:, 0] * (p[1] - FL[:, 1]) - D[:, 1] * (p[0] - FL[:, 0])); e1 = np.abs(D[:, 0] * (q[1] - FL[:, 1]) - D[:, 1] * (q[0] - FL[:, 0])); s0 = ((p - FL) * D).sum(1); s1 = ((q - FL) * D).sum(1); ok = np.flatnonzero((N_ > .5) & (e0 < .25) & (e1 < .25) & (np.maximum(s0, s1) > .2) & (np.minimum(s0, s1) < N_ - .2)); return int(ok[0]) + 1 if len(ok) else 0
    dm = lambda v: max(0, min(63, round(v * 10))); H = max(1, round(S.H * 10)); z = H; T = []
    for h, p, P in S.levels[1:]:
        zt = max(z + 1, round(h * 10)); Q = [[r for r in (ring(into(q), link) for q in R_) if r] for R_ in P]; Q = [q for q in Q if q]
        if not Q: continue
        T.append(vi(zt - z) + vi(dm(p)) + vi(len(Q)) + b''.join(vi(len(q)) + b''.join(q) for q in Q)); z = zt
    o = vi(ang) + vi(dm(S.levels[0][1])) + vi(len(T)) + b''.join(T) + vi(len(m['pitched']))
    for w in m['pitched']:
        b = w['box']; c = into(S.world([(b[0], b[1]), (b[2], b[1]), (b[2], b[3]), (b[0], b[3])])); x0, y0 = c.min(0); x1, y1 = c.max(0); o += vi(len(w['planes'])) + zs(round(v * 10) for v in (x0, y0, x1, y1)) + vi(max(0, round((w['eave'] - S.g) * 10))); q = S.world([(0, 0), (10, 0), (0, 10)]); L = into(q)
        for A, C, E in w['planes']:
            m3 = np.linalg.solve(np.column_stack([L, np.ones(3)]), np.array([E, A * 10 + E, C * 10 + E]) - S.g); az = round(math.degrees(math.atan2(m3[1], m3[0])) % 360 / 2) % 180; sl = round(math.degrees(math.atan(math.hypot(m3[0], m3[1]))) * 2); k = math.tan(math.radians(sl / 2)); a2, b2 = k * math.cos(math.radians(az * 2)), k * math.sin(math.radians(az * 2)); mx_, my_ = (x0 + x1) / 2, (y0 + y1) / 2
            o += vi(az) + vi(sl) + zz(round((m3[0] * mx_ + m3[1] * my_ + m3[2] - a2 * mx_ - b2 * my_) * 10))       # rounded angles, exact height in the middle
    o += vi(len(S.objects))
    for x in S.objects: q = into(S.world([(x['x'], x['y'])]))[0]; sw = abs(math.sin(m['ang'] - t)) > .7; w_, d_ = (x['d'], x['w']) if sw else (x['w'], x['d']); o += vi(KINDS[x['kind']]) + zz(round(q[0] * 5)) + zz(round(q[1] * 5)) + vi(max(1, round(w_ * 5))) + vi(max(1, round(d_ * 5))) + vi(max(0, round((x.get('z0', x['top'] - 3) - S.g) * 10))) + vi(max(0, round((x['top'] - S.g) * 10)))
    return H, o
NAMES = 'head chunks type floors H gz g rise bays use wall trim corn roof year lo hi bin front nr rl dx dy kind low slen solid nn ni names more door kin form two split bits'.split()
def encode(B, x0, y0):
    """records (dicts of 8_solids.py) of the tile-sized square with this south-west corner -> payload before gzip, its blocks by name"""
    D = []; cn = [0] * 64
    for b in B: cx, cy = b['rings'][0].mean(0) - (x0, y0); D.append((min(7, max(0, int(cy // CS))) * 8 + min(7, max(0, int(cx // CS))), cx, b['bin'], b))
    D.sort(key=lambda d: d[:3]); X, Y, K, low, rl, idx, ni = [], [], [], [], [], {}, []
    for ch, _, _, b in D:
        cn[ch] += 1; e = 0
        for r in b['rings']:
            q = np.round((r - (x0, y0)) / U).astype(int); X += q[:, 0].tolist(); Y += q[:, 1].tolist(); rl.append(len(r))
        K += b['kind']; low += [round(l * 10) for k, l in zip(b['kind'], b['low']) if k == 2]; ni += [idx.setdefault(n, len(idx)) for n in b['names']]
    L = [d[3] for d in D]; c = lambda k: [b[k] for b in L]; K += [0] * (-len(K) % 4); s = c('solid')
    blocks = [vs([1, len(L), len(X), len(idx)]), vs(n + 1 if n else 0 for n in cn), u8(c('type')), u8(c('floors')), vs(c('H')), zs(delta(c('gz'))), u8(c('g')), u8(c('rise')), u8(c('bays')), u8(c('use')), u8(c('wall')), u8(c('trim')), u8(c('corn')), u8(c('roof')), u8(c('year')), u8(f & 255 for f in c('flags')), u8(f >> 8 for f in c('flags')),
        b''.join(bytes(b >> k & 255 for b in c('bin')) for k in (0, 8, 16)), vs(c('front')), vs(len(b['rings']) for b in L), vs(rl), zs(delta(X)), zs(delta(Y)), bytes(K[i] | K[i + 1] << 2 | K[i + 2] << 4 | K[i + 3] << 6 for i in range(0, len(K), 4)), vs(low), vs(map(len, s)), b''.join(s), u8(len(b['names']) for b in L), vs(ni), '\n'.join(idx).encode(), u8(c('more')), vs(c('door')), *(u8(b.get(k, 0) for b in L) for k in ('kin', 'form', 'two', 'split', 'bits'))]
    return b''.join(vi(len(b)) + b for b in blocks), dict(zip(NAMES, blocks))
