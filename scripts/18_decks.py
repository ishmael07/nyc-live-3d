# Map pipeline, step 18, second half: the true height of every raised road, ramp, cut, tunnel, great bridge and elevated track. One sum for the whole net: near the city's own spot heights, on the measured ground where the road
# lies on the ground, as smooth as a road or a track is built, with room for a truck where something passes below.
#   python3 scripts/18_decks.py --work DIR --points OUT.json [--hold 5]   (DIR: the folder of 17_height.py; --hold n: every n-th spot height is left out and used as a check)
import argparse, gzip, json, struct, sys, os, importlib.util
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = argparse.ArgumentParser(); P.add_argument('--work', required=True); P.add_argument('--points', required=True); P.add_argument('--hold', type=int, default=0); P.add_argument('--out', default=f'{ROOT}/public/data/map/decks.bin'); A = P.parse_args()
arg, sys.argv = sys.argv, ['17', '--work', A.work]; spec = importlib.util.spec_from_file_location('h17', f'{ROOT}/scripts/17_height.py'); H = importlib.util.module_from_spec(spec); spec.loader.exec_module(H); sys.argv = arg; W = A.work.rstrip('/') + '/'
GROUND, PIERS, FILL, CUT, ROOF, TUBE, GHOST = range(7); RAIL, SPAN = 8, 9
L = json.load(open(A.points)); n = sum(len(l['x']) for l in L); at = np.zeros(n, int); first = np.cumsum([0] + [len(l['x']) for l in L]); g = lambda k: np.concatenate([np.asarray(l[k], float) for l in L])
x, y, z, h = g('x'), g('y'), g('z'), g('h'); line = np.repeat(np.arange(len(L)), [len(l['x']) for l in L]); wide = np.array([l['w'] for l in L])[line]; kind = np.concatenate([np.array(l['f']) if l['kind'] == 'road' else np.full(len(l['x']), RAIL if l['kind'] == 'rail' else SPAN) for l in L]); link = np.array([l.get('link', 0) for l in L])[line]
rail = kind == RAIL; span = kind == SPAN; up = np.concatenate([np.array(l.get('up') or [0.] * len(l['x'])) for l in L])
# points that are one: ends of roads that meet
node = np.arange(n); by = {}
for i, l in enumerate(L):
    if l['kind'] == 'bridge': continue
    for q in (first[i], first[i + 1] - 1): by.setdefault((l['kind'], round(x[q] * 4), round(y[q] * 4)), []).append(q)
for v in by.values():
    for q in v[1:]:
        for p in v:
            if p != q and node[p] <= node[q] and abs(z[p] - z[q]) < .8: node[q] = node[p]; break
raw = np.full(n, np.nan)
for i in range(0, n, 4000): raw[i:i + 4000] = H.raw(x[i:i + 4000], y[i:i + 4000])
# streets on the ground, for the room below: points every 4 m
ways = json.load(open(W + 'ways.json')); S = []
for w in ways:
    if w.get('a') != 13 or w.get('b') != 13 or w.get('t') in (6, 10, 9, 2): continue
    p = np.array(w['p'], float); d = np.hypot(*(p[1:] - p[:-1]).T)
    for i in range(len(d)): m = max(1, int(d[i] / 4)); S.append(p[i] + (p[i + 1] - p[i]) * (np.arange(m)[:, None] / m))
S = np.concatenate(S); TS = cKDTree(S); T = cKDTree(np.column_stack([x, y]))
rows, cols, vals, rhs, wgt, cls = [], [], [], [], [], []; eq = 0
def add(c, v, b, w, k):
    """equations: c, v: m x q places and factors, b: right side, w: 1 / sigma, k: robust with this scale (0: not)"""
    global eq
    c = np.atleast_2d(c); m = len(c)
    if not m: return
    rows.append(np.repeat(np.arange(eq, eq + m), c.shape[1])); cols.append(node[c].ravel()); vals.append(np.broadcast_to(v, c.shape).ravel().astype(float)); rhs.append(np.broadcast_to(b, m).astype(float)); wgt.append(np.broadcast_to(w, m).astype(float)); cls.append(np.broadcast_to(k, m).astype(float)); eq += m
idx = np.arange(n); I = lambda m: idx[m][:, None]
tie = (kind == GROUND) | (rail & (np.abs(z) < 1.2)) | (rail & (z < 0));
# A highway on the ground does not climb the bank of the street that crosses over it, nor fall into the creek below: where the measured ground is steeper along the road than any road is built, the road leaves it
import heapq
def bumps(most=.12, off=.5):
    nb = {}
    for i, l in enumerate(L):
        if l['kind'] != 'road': continue
        for q in range(first[i], first[i + 1] - 1):
            if kind[q] in (TUBE, GHOST) or kind[q + 1] in (TUBE, GHOST): continue
            d = max(.5, np.hypot(x[q + 1] - x[q], y[q + 1] - y[q])); nb.setdefault(node[q], []).append((node[q + 1], d)); nb.setdefault(node[q + 1], []).append((node[q], d))
    out = []
    for sg in (1, -1):
        v = {k: sg * (h[k] + z[k]) for k in nb}; heap = [(v[k], k) for k in nb]; heapq.heapify(heap)
        while heap:
            c, k = heapq.heappop(heap)
            if c > v[k]: continue
            for b, d in nb[k]:
                if v[b] > c + most * d + 1e-6: v[b] = c + most * d; heapq.heappush(heap, (v[b], b))
        out.append(v)
    bad = np.zeros(n, bool)
    for k in nb: bad[k] = abs((out[0][k] - out[1][k]) / 2 - h[k] - z[k]) > off
    bad = bad[node]; return bad & (kind == GROUND) & np.isin(np.arange(n), [q for i, l in enumerate(L) if l['kind'] == 'road' for q in range(first[i], first[i + 1])])
loose = bumps(); tie &= ~loose; print('points of roads that leave a bank or a creek', int(loose.sum())); add(I(tie), 1, (h + z)[tie], 1 / .03, 0)
m = np.isin(kind, (FILL, CUT, ROOF)) & np.isfinite(raw); add(I(m), 1, raw[m], np.where(kind[m] == ROOF, 1 / .6, 1 / .3), 1)
flow = np.isin(kind, (PIERS, FILL, CUT, ROOF, GHOST)) | (rail & ~tie) | loose; add(I(flow), 1, (h + z)[flow], np.where(rail[flow], 1 / 14., np.where(kind[flow] == PIERS, 1 / 20., 1 / 15.)), 0)
tag = np.array([l.get('tag', 0) for l in L])[line]; river = (kind == TUBE) & (tag > 0) & (tag < 5) | (kind == GHOST) & (z < -12); deep = river & (z < -12); add(I(deep), 1, z[deep] + 2.5, 1 / 1.5, 0)  # the four tunnels under the rivers: their published depths under the water
m = (kind == TUBE) & ~river; add(I(m), 1, (h + z)[m], 1 / 6., 0); add(I(river & ~deep), 1, (h + z)[river & ~deep], 1 / 5., 0)
for name, at_, up_ in (('Smith-9 Sts', (-1386., -7352.), 26.2),):  # the highest station of the city, 87 feet over the canal: no spot height on it
    q = idx[rail & (np.hypot(x - at_[0], y - at_[1]) < 60)]; add(q[:, None], 1, up_, 1 / .3, 0)
q = idx[(kind == PIERS) & (z > 10.4) & (x > -1566) & (x < -1420) & (y > -5000) & (y < -4640)]; add(q[:, None], 1, 14.9, 1 / .1, 0)  # Brooklyn Heights: the upper roadway hangs on the wall 5.5 m below the Promenade (20.3), the lower one is measured
WATER = 3.7; ends = np.zeros(n, bool)  # the heights of the bridges count from 3 m over high water, which is .7 m over the zero of the city
for i, l in enumerate(L):
    if l['kind'] != 'bridge': continue
    a, b = first[i], first[i + 1]; Z = z[a:b]; top = Z.max(); ends[[a, b - 1]] = Z[[0, -1]] < 1.5; q = idx[a:b]; add(q[Z > .75 * top][:, None], 1, (Z + WATER)[Z > .75 * top], 1 / 1.5, 0); add(q[ends[a:b]][:, None], 1, (h + z)[a:b][ends[a:b]], 1 / .05, 0); r = Z <= .75 * top; add(q[r][:, None], 1, np.maximum(h[a:b], 0)[r] + Z[r], 1 / 12., 0)
# spots
spots = np.load(W + 'spots.npy'); check = np.zeros(len(spots), bool)
if A.hold: check[::A.hold] = True
near = T.query_ball_point(spots[:, :2], 26); cs, cp, cu = [], [], []
for s, q in enumerate(near):
    if not q: continue
    q = np.array(q); d = np.hypot(x[q] - spots[s, 0], y[q] - spots[s, 1]); q = q[d < np.where(kind[q] == RAIL, 5.5, wide[q] / 2 + 4)]; d = np.hypot(x[q] - spots[s, 0], y[q] - spots[s, 1])
    for l in np.unique(line[q]):
        o = q[line[q] == l][np.argmin(d[line[q] == l])]
        if kind[o] in (GROUND, TUBE, GHOST) or (kind[o] == RAIL and z[o] < 3): continue
        for v in ({0., up[o]} if kind[o] == SPAN else {0.}): cs.append(s); cp.append(o); cu.append(v)
cs, cp, cu = np.array(cs), np.array(cp), np.array(cu); e0 = eq; keep = ~check[cs]; add(cp[keep][:, None], 1, spots[cs[keep], 2] - cu[keep], 1 / .25, 1); e1 = eq
# as smooth as it is built: the change of slope from piece to piece
a, b, c = [], [], []
for i in range(len(L)): q = idx[first[i]:first[i + 1]]; a.append(q[:-2]); b.append(q[1:-1]); c.append(q[2:])
ends_of = {}
for i, l in enumerate(L):
    if l['kind'] == 'bridge' or first[i + 1] - first[i] < 2: continue
    q = idx[first[i]:first[i + 1]]; ends_of.setdefault(node[q[0]], []).append((q[0], q[1])); ends_of.setdefault(node[q[-1]], []).append((q[-1], q[-2]))
for v in ends_of.values():
    for i in range(len(v)):
        for j in range(i):
            (p, r), (_, s) = v[i], v[j]; u1 = np.array([x[p] - x[r], y[p] - y[r]]); u2 = np.array([x[s] - x[p], y[s] - y[p]]); q = np.hypot(*u1) * np.hypot(*u2)
            if q > 0 and (u1 @ u2) / q > .94: a.append([r]); b.append([p]); c.append([s])
a, b, c = map(np.concatenate, (a, b, c)); d1 = np.maximum(.5, np.hypot(x[b] - x[a], y[b] - y[a])); d2 = np.maximum(.5, np.hypot(x[c] - x[b], y[c] - y[b])); free = ~(tie[a] & tie[b]) & ~(tie[b] & tie[c]) & ~(tie[a] & tie[b] & tie[c])
bend = (z[c] - z[b]) / d2 - (z[b] - z[a]) / d1; soft = np.where(tie[b], .03, np.where(rail[b], .0012, np.where(span[b], .0014, np.where(link[b] > 0, .006, .0025)))) * np.sqrt(np.maximum(.2, (d1 + d2) / 12)); shape = np.where((kind[b] == TUBE) | (kind[b] == GHOST), bend, 0.)
add(np.column_stack([a, b, c])[free], np.column_stack([1 / d1, -1 / d1 - 1 / d2, 1 / d2])[free], shape[free], 1 / soft[free], 0)
# tracks and roadways side by side
def twins(m, far, dz, w):
    q = idx[m][::2]; t = cKDTree(np.column_stack([x[m], y[m]])); d, j = t.query(np.column_stack([x[q], y[q]]), k=12, distance_upper_bound=far); a, b = [], []
    M = idx[m]
    for i, (dd, jj) in enumerate(zip(d, j)):
        for e, k in zip(dd, jj):
            if np.isfinite(e) and line[M[k]] != line[q[i]] and node[M[k]] != node[q[i]] and abs(z[M[k]] - z[q[i]]) < dz: a.append(q[i]); b.append(M[k]); break
    if a: add(np.column_stack([a, b]), [1, -1], z[a] - z[b], w, 1)
twins(rail & (z > 3), 7, .4, 1 / .15); twins(np.isin(kind, (PIERS, FILL, CUT, ROOF)), 14, .15, 1 / .5)
# room below: only counts where it is broken
def room():
    lo, hi, need = [], [], []; q = idx[((kind == PIERS) & (z > 3.5)) | (rail & (z > 4))]; d, _ = TS.query(np.column_stack([x[q], y[q]])); f = q[d < 3.5]; lo.append(np.full(len(f), -1)); hi.append(f); need.append(np.where(rail[f], 6.3, 5.6))
    U = idx[np.isin(kind, (PIERS, FILL)) | (rail & (z > 3)) | (span & (z > 4))]
    for p, c in zip(U, T.query_ball_point(np.column_stack([x[U], y[U]]), 6)):
        for o in c:
            if line[o] != line[p] and z[p] - z[o] > 3.6 and not (span[p] or span[o]): lo.append([o]); hi.append([p]); need.append([6.3 if rail[p] else 5.6])
    return map(np.concatenate, (lo, hi, need))
lo, hi, need = room(); lo, hi = lo.astype(int), hi.astype(int); cap = idx[(kind == ROOF) | (kind == TUBE) & (z < -4.4)]
R, C, V, B, G, K = map(np.concatenate, (rows, cols, vals, rhs, wgt, cls)); M0 = sp.csr_matrix((V, (R, C)), shape=(eq, n)); Z = h + z; free0 = np.bincount(C, minlength=n) == 0; print('points', n, 'equations', eq, 'spots on decks', e1 - e0, 'crossings', len(lo))
for it in range(24):
    r = (M0 @ Z)[: eq] - B if it else np.zeros(eq); sc = max(.8, 8 * .75 ** it); w = np.where(K > 0, G / (1 + (r / sc) ** 2), G); w[e0:e1] = np.where(it > 0, w[e0:e1], G[e0:e1] * np.where(spots[cs[keep], 2] - h[cp[keep]] > 2.5, .5, .03))  # first of all the points that are certainly not on the ground
    N = M0.T @ sp.diags(w ** 2) @ M0; rh = M0.T @ (w ** 2 * B)
    if it > 2:
        base = np.where(lo < 0, h[hi], Z[node[np.maximum(lo, 0)]]); bad = Z[node[hi]] - base < need; i, o, t = node[hi][bad], lo[bad], need[bad]; k = 1 / .4 ** 2; g0 = o < 0; D = np.zeros(n); np.add.at(D, i, k); np.add.at(rh, i[g0], k * (h[hi][bad][g0] + t[g0])); j = node[o[~g0]]; np.add.at(D, j, k); np.add.at(rh, i[~g0], k * t[~g0]); np.add.at(rh, j, -k * t[~g0]); X = sp.coo_matrix((np.full(len(j), -k), (i[~g0], j)), shape=(n, n)); N = N + sp.diags(D) + X + X.T
        c = cap[Z[node[cap]] > h[cap] - 5.3]; D = np.zeros(n); np.add.at(D, node[c], k); np.add.at(rh, node[c], k * (h[c] - 5.3)); N = N + sp.diags(D)
    N = (N + sp.diags(np.where(np.arange(n) != node, 1., 1e-9))).tocsc(); Zn = splu(N, permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0., options=dict(SymmetricMode=True)).solve(rh); step = np.abs(Zn - Z)[node == np.arange(n)].max(); Z = Zn; print(it, 'moved', round(float(step), 3), flush=True)
    if step < .02 and it > 9: break
Z = Z[node]
# A street that crosses over needs its air: where the measured cut is a little too shallow the road dips below it, and with it all roads that meet there
import heapq
nb = {}; road = ~rail & ~span & (kind != GHOST)
for i in range(len(L)):
    if not road[first[i]]: continue
    for q in range(first[i], first[i + 1] - 1): p_, r_ = node[q], node[q + 1]; d = np.hypot(x[q + 1] - x[q], y[q + 1] - y[q]); nb.setdefault(p_, []).append((r_, d)); nb.setdefault(r_, []).append((p_, d))
q = idx[(kind == ROOF) & (Z - h > -4.7) & (Z - h < -1.5)]; heap = [(0., h[o] - 4.7, node[o]) for o in q]; low = {}
heap = [(b, 0., b, o) for _, b, o in heap]; heapq.heapify(heap)
while heap:
    v, d, b, o = heapq.heappop(heap)
    if low.get(o, 1e9) <= v or v >= Z[o] and d > 0: continue
    low[o] = v
    for r_, l_ in nb.get(o, ()): heapq.heappush(heap, (b + .06 * max(0, d + l_ - 4), d + l_, b, r_))
for o, v in low.items(): Z[o] = min(Z[o], v)
Z = Z[node]; print('dipped below a street', len(q), 'points moved', len(low)); rel = Z - h; np.savez_compressed(W + 'decks.npz', Z=Z, x=x, y=y, z=z, h=h, line=line, kind=kind, raw=raw)
def tell(name, v): v = np.abs(v); print(f'{name:34s} {len(v):6d}  median {np.median(v):.2f}  90 % {np.percentile(v, 90):.2f}  98 % {np.percentile(v, 98):.2f}') if len(v) else None
def best(sel):
    """the smallest error of each spot over the decks it may lie on"""
    e = np.abs(spots[cs[sel], 2] - cu[sel] - Z[cp[sel]]); o = np.full(len(spots), 1e9); np.minimum.at(o, cs[sel], e); return o
for name, m in (('roads', ~np.isin(kind[cp], (RAIL, SPAN))), ('tracks', kind[cp] == RAIL), ('bridges', kind[cp] == SPAN)):
    o = best(m); s = np.isfinite(o) & (o < 1e8); g0 = o.copy(); q = np.zeros(len(spots)); off = np.zeros(len(spots), bool); off[cs[m]] = np.abs(spots[cs[m], 2] - h[cp[m]]) > 2.5; tell(f'{name}: spots off the ground', o[s & off & ~check]); tell(f'{name}: left out', o[s & off & check])
gr = np.abs(np.diff(Z) / np.maximum(.5, np.hypot(np.diff(x), np.diff(y)))); same = (line[1:] == line[:-1]) & ~(tie[1:] & tie[:-1])
for name, m in (('road', np.isin(kind[1:], (1, 2, 3, 4)) & (link[1:] == 0)), ('ramp', np.isin(kind[1:], (1, 2, 3, 4)) & (link[1:] > 0)), ('track', rail[1:]), ('bridge', span[1:])): v = gr[m & same]; print(f'slope of a {name}: 95 % {np.percentile(v, 95) * 100:.1f} %, 99.5 % {np.percentile(v, 99.5) * 100:.1f} %, most {v.max() * 100:.1f} %')
base = np.where(lo < 0, h[hi], Z[np.maximum(lo, 0)]); air = Z[hi] - base; print('room below, surface to surface: 1 %', np.percentile(air, 1).round(2), 'under 5 m', (air < 5).sum(), 'of', len(air))
for k, name in enumerate(('ground', 'piers', 'fill', 'cut', 'roof', 'tube', 'ghost')): m = kind == k; print(name, m.sum(), 'over the ground', np.percentile(rel[m], [1, 10, 50, 90, 99]).round(1), 'before', np.percentile(z[m], [1, 10, 50, 90, 99]).round(1))
m = rail & (z > 5); print('tracks over the street', np.percentile(rel[m], [1, 10, 50, 90, 99]).round(1))

# ------------------------------------------------------------------ the file
# Where a road runs within a hand of the ground it lies on it: the ground is drawn by the streets and the cars roll there. The step is eased, so that nothing jumps.
def ease(r, a=.3): q = np.abs(r); return np.sign(r) * np.where(q < a, 0, q - a * np.exp(-(np.maximum(q, a) - a) / .6))
if A.hold: sys.exit()
def vs(v):
    """whole numbers in 7 bits a byte"""
    o = bytearray()
    for a in v:
        a = int(a)
        while a > 127: o.append(a & 127 | 128); a >>= 7
        o.append(a)
    return bytes(o)
zig = lambda v: [2 * int(a) if a >= 0 else -2 * int(a) - 1 for a in v]; diff = lambda v: np.diff(np.r_[0, np.round(np.asarray(v) * 50).astype(int)])
def thin(s, V, must, most, tol):
    """which points stay so that no value between them is off by more than tol"""
    keep = [0]; i = 0; n = len(s)
    while i < n - 1:
        j = i + 1
        while j + 1 < n and not must[j] and s[j + 1] - s[i] <= most:
            t = (s[i + 1:j + 1] - s[i]) / max(1e-6, s[j + 1] - s[i])
            if any(np.abs(v[i] + (v[j + 1] - v[i]) * t - v[i + 1:j + 1]).max() > tol for v in V): break
            j += 1
        keep.append(j); i = j
    return np.array(keep)
over_ = np.zeros(n, bool)      # a bank of earth where a street runs through below: there it is a bridge
if os.path.exists(W + 'mend.json'):
    import shapely
    t_ = [shapely.LineString(np.array(q['p'])[:, :2]).buffer(q['h'] + 4, cap_style='flat') for q in json.load(open(W + 'mend.json'))['strips'] if q['g']]; i_, _ = shapely.STRtree(t_).query(shapely.points(x, y), 'intersects'); over_[i_] = True
body, count, kept = [], {'road': 0, 'rail': 0, 'bridge': 0}, 0; changed = np.zeros((7, 7), int); shallow = []
for i, l in enumerate(L):
    a, b = first[i], first[i + 1]; s = np.r_[0, np.cumsum(np.hypot(np.diff(x[a:b]), np.diff(y[a:b])))]; T_, H_ = Z[a:b].copy(), h[a:b]
    if l['kind'] == 'bridge': k = thin(s, [T_, (T_ - H_) / 8], np.zeros(b - a, bool), 40, .03); t = np.array(l['t'])[k]; body.append(vs([2, len(l['id'])]) + l['id'].encode() + vs([len(k)]) + vs(zig(diff(t))) + vs(zig(diff(T_[k]))) + vs(zig(diff((T_ - H_)[k])))); count['bridge'] += 1; kept += len(k); continue
    K_ = np.array(l['k'])
    corner = np.r_[True, K_[1:] != K_[:-1]]; corner[-1] = True; R_ = T_ - H_
    if l['kind'] == 'road':
        f = np.array(l['f']); solid_ = np.isin(f, (TUBE, GHOST)); near = np.r_[solid_[0], solid_[:-1]] | solid_; R_ = np.where(near & (R_ < -3), R_, ease(R_)); T_ = H_ + R_; m = (R_ + np.r_[R_[1:], R_[-1]]) / 2; f = np.where((f == FILL) & over_[a:b] & (m > 2.5), PIERS, f); still = (R_ == 0) & (np.r_[R_[1:], 0] == 0)
        nf = np.where(solid_, f, np.where(still, GROUND, np.where(m > 0, np.where((m > 1.8) & (f != FILL) | (m > 6.5), PIERS, FILL), np.where((f == ROOF) & (m < -3.8), ROOF, CUT)))); shallow += [(l['name'], round(x[a + q]), round(y[a + q]), round(m[q], 1)) for q in np.flatnonzero((f == ROOF) & (nf != ROOF) & (m < -.5))]; np.add.at(changed, (f, nf), 1)
        turn = np.r_[False, nf[1:] != nf[:-1]]; k = thin(s, [T_, R_], corner | turn, 24, .05); F = nf[k]
    else: F = None; k = thin(s, [T_, R_], corner, 18, .04)
    c = K_[k]; t = np.round((s[k] - s[np.searchsorted(K_, c)]) / np.maximum(1e-6, (np.r_[s[np.searchsorted(K_, np.arange(K_[-1] + 1))], s[-1]])[np.minimum(c + 1, K_[-1])] - s[np.searchsorted(K_, c)]) * 255).astype(int); t = np.where(c == K_[-1], 0, np.minimum(t, 255)); key = l['id'].encode() if l['kind'] == 'rail' else b''
    body.append((vs([1, len(key)]) + key if key else vs([0, l['id']])) + vs([len(k), K_[-1] + 1]) + vs(np.diff(np.r_[0, c])) + bytes(t.astype(np.uint8)) + vs(zig(diff(T_[k]))) + vs(zig(diff(R_[k]))) + (bytes(F.astype(np.uint8)) if F is not None else b'')); count[l['kind']] += 1; kept += len(k)
# streets over streets, creeks and railways that no road of the levels file knows: opened and laid by 17_height.py mend
G_ = H.grid('ground.i2', '<i2', H.SH); gx, gy = H.corner(H.TX0, H.TY1); count['street'] = 0
for q in json.load(open(W + 'mend.json'))['decks'] if os.path.exists(W + 'mend.json') else []:
    p = np.array(q['p'], float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; w = np.ones(5) / 5; T_ = p[:, 2].copy(); T_[2:-2] = np.convolve(T_, w, 'valid') if len(T_) > 6 else T_[2:-2]
    ground = lambda x, y: H.STEP * H.sample(G_, (np.asarray(x) - gx) / (2 * H.CELL), (np.asarray(y) - gy) / (2 * H.CELL))
    # it begins and ends 3 m behind the edge, level with the street; where the street below runs aslant one side of the deck is still in the air there: it goes on until both sides lie on the ground, but no further than it is wide
    for back in (False, True):
        if back: p, T_ = p[::-1], T_[::-1]
        d = p[0, :2] - p[1, :2]; d = d / max(.1, np.hypot(*d)); o = np.array([-d[1], d[0]]) * q['w'] * .42; U = np.arange(3, max(4.6, min(24, q['w'] + 6)), 1.5); c, l, r = (ground(*(p[0, :2] + d * U[:, None] + v).T) for v in (0 * o, o, -o)); off = np.maximum(np.maximum(abs(l - c), abs(r - c)), .5 * np.maximum(0, abs(c - T_[0]) - .06 * U)); u = float(U[np.argmax(off < .22)] if (off < .22).any() else U[np.argmin(off + .02 * U)])
        m = max(1, int(round(u / 3))); x = p[0, :2] + d * (u * np.arange(m, 0, -1) / m)[:, None]; z0 = float(ground(*x[0])); t = np.arange(m) / m; T_ = np.r_[z0 + (T_[0] - z0) * t, T_]; p = np.r_[np.c_[x, np.zeros(m)], p]
        if back: p, T_ = p[::-1], T_[::-1]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; g_ = ground(p[:, 0], p[:, 1])
    k = thin(s, [T_, p[:, 0], p[:, 1]], np.zeros(len(s), bool), 14, .06); name = q['n'].title().encode(); body.append(vs([3, len(name)]) + name + vs([len(k), round(q['w'] * 10), q['foot']]) + b''.join(vs(zig(diff(v[k]))) for v in (p[:, 0], p[:, 1], T_, T_ - g_))); count['street'] += 1; kept += len(k)
raw_ = vs([0x4b, 1, len(body)]) + b''.join(body); out = gzip.compress(raw_, 9, mtime=0); open(A.out + '.t', 'wb').write(out); os.replace(A.out + '.t', A.out)
print('written', count, 'points', kept, 'bytes', len(raw_), len(out)); print('kinds, from the flat city (rows) to the true one (columns)'); print(changed); print('a street over a cut that is no longer deep enough:', len(shallow), shallow[::max(1, len(shallow) // 25)])
