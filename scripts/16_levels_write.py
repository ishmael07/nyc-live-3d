# Map pipeline, step 16c: the solved roads of 16_levels.py -> public/data/walk/levels.bin. What each piece is built like (piers, walls of earth, open cut, roof), where its barriers stand and where another roadway joins it.
import collections, gzip, json, math, pickle, re, struct, sys
import numpy as np, shapely
from shapely.geometry import LineString
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'public/data/walk/levels.bin'
edges, roof, pairs, z, X, Y, fixed, given, LAND = pickle.load(open('.cache/levels/net.pkl', 'rb')); X, Y, z = X.copy(), Y.copy(), z.copy(); N = len(z)
z[fixed] = given[fixed]; z[np.abs(z) < .12] = 0
# the lines of the map have corners; a roadway has none: two rounds of smoothing, places on a street stay
arms = collections.defaultdict(set)
for e in edges:
    for a, b in zip(e['id'], e['id'][1:]): arms[a].add(b); arms[b].add(a)
two = np.array([i for i in arms if len(arms[i]) == 2 and not fixed[i]]); nb = np.array([sorted(arms[i]) for i in two])
for _ in range(3):
    for V in (X, Y): V[two] = V[two] * .5 + V[nb].sum(1) * .25
# ramps that lead onto one of the four bridges of src/city/spans.js meet its deck at the height it has there
from scipy.spatial import cKDTree
B4 = re.compile(r'^(Manhattan|Brooklyn|Williamsburg|Ed Koch Queensboro|Queensboro) Bridge'); P4 = np.array([q for r in json.load(open('.cache/levels/roads.json')) if B4.match(r['n']) and r['c'] != 'service' for q in zip(r['p'][::2], r['p'][1::2])]); D4 = [np.array(d['p']).reshape(-1, 3) for d in json.load(open('.cache/levels/decks.json')) if d['b'] in ('manhattan', 'brooklyn', 'queensboro', 'williamsburg')]
used = np.array(sorted({i for e in edges for i in (e['id'][0], e['id'][-1])})); far = cKDTree(P4).query(np.column_stack([X[used], Y[used]]))[0]; pins = 0
for i in used[far < 1.2]:
    b = (9., 0.)
    for D in D4:
        l = LineString(D[:, :2]); p = shapely.Point(X[i], Y[i]); d = l.distance(p)
        if d < b[0]: b = (d, float(np.interp(l.project(p), np.r_[0, np.cumsum(np.hypot(*np.diff(D[:, :2], axis=0).T))], D[:, 2])))
    if b[0] < 9 and b[1] > .3: z[i] = b[1]; fixed[i] = True; pins += 1
print('ramps joined to bridges', pins)
# nowhere steeper than 8 %: the solver may leave a short piece that is, where a ramp is squeezed between two crossings
A1 = np.concatenate([e['id'][:-1] for e in edges]).astype(int); B1 = np.concatenate([e['id'][1:] for e in edges]).astype(int); LEN = np.maximum(np.hypot(X[A1] - X[B1], Y[A1] - Y[B1]), .3); free = np.ones(N); free[fixed] = 0; z0 = z.copy()
# where two roadways part or join, they are one floor until there is room between them: height tied for as long as their widths overlap
from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import dijkstra
HALF = np.concatenate([np.full(len(e['id']) - 1, e['wide'] / 2) for e in edges] * 1); SA = np.concatenate([e['id'][:-1] for e in edges]).astype(int); SB = np.concatenate([e['id'][1:] for e in edges]).astype(int); OWN = np.concatenate([np.full(len(e['id']) - 1, k) for k, e in enumerate(edges)])
SEG = shapely.linestrings(np.stack([np.column_stack([X[SA], Y[SA]]), np.column_stack([X[SB], Y[SB]])], 1)); STS = shapely.STRtree(SEG); PT = shapely.points(np.column_stack([X[SA], Y[SA]])); qa, qb = STS.query(PT, predicate='dwithin', distance=np.full(len(PT), HALF.max() * 2))
ok = (OWN[qa] != OWN[qb]) & (SA[qa] != SA[qb]) & (SA[qa] != SB[qb]); qa, qb = qa[ok], qb[ok]; ux, uy = (X[SB] - X[SA]) / LEN, (Y[SB] - Y[SA]) / LEN; gap = shapely.distance(PT[qa], SEG[qb]); ok = (gap < HALF[qa] + HALF[qb] - .6) & (np.abs(ux[qa] * ux[qb] + uy[qa] * uy[qb]) > .8) & (np.abs(z[SA[qa]] - (z[SA[qb]] + z[SB[qb]]) / 2) < 4.4); qa, qb = qa[ok], qb[ok]
W = csr_matrix((np.r_[LEN, LEN], (np.r_[A1, B1], np.r_[B1, A1])), (N, N)); C1 = []
for n in np.unique(SA[qa]):
    m = np.flatnonzero(SA[qa] == n); far = dijkstra(W, indices=n, limit=260)
    for k in m:
        if min(far[SA[qb[k]]], far[SB[qb[k]]]) < 260: t = float(np.clip((X[n] - X[SA[qb[k]]]) * ux[qb[k]] + (Y[n] - Y[SA[qb[k]]]) * uy[qb[k]], 0, LEN[qb[k]]) / LEN[qb[k]]); C1.append((n, SA[qb[k]], SB[qb[k]], t))
C1 = np.array(C1); gi, gp, gq = C1[:, :3].astype(int).T; gt = C1[:, 3]; gw = free[gi] + (1 - gt) ** 2 * free[gp] + gt ** 2 * free[gq]; print('one floor where roads part', len(C1))
# the same beside a bridge: its deck stays, the ramp gives way
C2 = {}
for d in json.load(open('.cache/levels/decks.json')):
    D = np.array(d['p']).reshape(-1, 3); l = LineString(D[:, :2]); S0 = np.r_[0, np.cumsum(np.hypot(*np.diff(D[:, :2], axis=0).T))]
    for k in STS.query(l, predicate='dwithin', distance=12):
        n = SA[k]; p = shapely.Point(X[n], Y[n]); g = l.distance(p); u = l.project(p); h = float(np.interp(u, S0, D[:, 2])); a, b = l.interpolate(max(0, u - 3)), l.interpolate(u + 3); m = math.hypot(b.x - a.x, b.y - a.y) or 1
        if 1 < u < l.length - 1 and g < HALF[k] + d['w'] / 2 - .4 and abs((b.x - a.x) * ux[k] + (b.y - a.y) * uy[k]) / m > .8 and abs(z[n] - h) < 3.4 and not fixed[n] and (n not in C2 or C2[n][0] > g): C2[n] = (g, h)
bi = np.array(sorted(C2), int); bh = np.array([C2[n][1] for n in bi]); print('beside a bridge', len(bi))
# what crosses keeps its room: 5 m from road to road, over and under the streets of the map too
P3 = np.array([q for q in pairs if (1 - q[2]) * z[int(q[0])] + q[2] * z[int(q[1])] - (1 - q[5]) * z[int(q[3])] - q[5] * z[int(q[4])] > 4.2]); pi = P3[:, [0, 1, 3, 4]].astype(int).T; pt = P3[:, [2, 5]].T; pc = [1 - pt[0], pt[0], pt[1] - 1, -pt[1]]; pw = np.maximum(sum(c ** 2 * free[i] for c, i in zip(pc, pi)), .3)
ST0 = [LineString(np.reshape(r['p'], (-1, 2))) for r in json.load(open('.cache/levels/roads.json')) if not r['s'] and not r['l'] and not r['link'] and r['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified') and len(r['p']) > 3]
ka, kb = shapely.STRtree(ST0).query(SEG, predicate='crosses'); cr = shapely.centroid(shapely.intersection(SEG[ka], np.array(ST0)[kb])); ct = np.clip(shapely.distance(cr, shapely.points(np.column_stack([X[SA[ka]], Y[SA[ka]]]))) / LEN[ka], 0, 1); cz = (1 - ct) * z[SA[ka]] + ct * z[SB[ka]]; on = np.abs(cz) > 4.3; ci = SA[ka][on], SB[ka][on]; ct = ct[on]; cs = np.sign(cz[on]); cw = np.maximum((1 - ct) ** 2 * free[ci[0]] + ct ** 2 * free[ci[1]], .3); print('crossings', len(P3), 'over or under streets', len(ct))
def rows(cols, n): r = np.arange(n); return csr_matrix((np.concatenate([np.broadcast_to(c, n) for c, _ in cols]), (np.tile(r, len(cols)), np.concatenate([i for _, i in cols]))), (n, N))
from scipy.sparse import vstack, diags
M = vstack([rows([(1., B1), (-1., A1)], len(A1)), rows([(1., gi), (gt - 1, gp), (-gt, gq)], len(gi)), rows(list(zip(pc, pi)), len(P3)), rows([(cs * (1 - ct), ci[0]), (cs * ct, ci[1])], len(ct))]).tocsr(); n1, n2 = len(A1), len(A1) + len(gi)
lo = np.r_[-.08 * LEN, np.full(len(gi), -.08), np.full(len(P3) + len(ct), 5.2)]; hi = np.r_[.08 * LEN, np.full(len(gi), .08), np.full(len(P3) + len(ct), 1e9)]
Mf = M @ diags(free); wm = np.asarray(Mf.multiply(Mf).sum(1)).ravel(); lo[wm < .01] = -1e9; hi[wm < .01] = 1e9 # nothing in it can move: two decks of a bridge
wm = np.maximum(wm, .3); T = diags(1 / wm) @ Mf; T = T.T.tocsr(); H = (abs(M).T > 1e-9).astype(float).tocsr()
if '--same' in sys.argv: z = np.load('.cache/levels/z.npy') # the heights of the last run: only what is built of them changes
for it in range(2 if '--same' in sys.argv else 20000):
    z[bi] = np.clip(z[bi], bh - .15, bh + .15); d = M @ z; v = np.clip(d, lo, hi) - d; z += 1.4 * (T @ v) / np.maximum(H @ (v != 0), 1)
    if np.abs(v[:n1]).max() < .015 and np.abs(v[n1:n2]).max() < .1: break
gore = np.abs(v[n1:n2]).max(); over = v[:n1]; np.save('.cache/levels/z.npy', z)
low = 5.2 - sum(c * z[i] for c, i in zip(pc, pi)); print('crossings below 4.6 m', int((low > .6).sum()), 'streets', int((cs * ((1 - ct) * z[ci[0]] + ct * z[ci[1]]) < 4.6).sum()))
bad = np.flatnonzero(np.abs(over) > .4); print('steep near', sorted({(edges[OWN[k]]['n'][:22], int(X[A1[k]] // 100), int(Y[A1[k]] // 100)) for k in bad})[:40]); bad = np.flatnonzero(np.abs(v[n1:n2]) > .6); print('floors apart near', sorted({(int(X[g] // 100), int(Y[g] // 100)) for g in gi[bad]})[:40]); bad = np.flatnonzero(cs * ((1 - ct) * z[ci[0]] + ct * z[ci[1]]) < 4.6); print('low over streets', [(edges[OWN[ka[on][k]]]['n'][:22], int(X[ci[0][k]] // 100), int(Y[ci[0][k]] // 100)) for k in bad])
print('slopes', it, 'floors apart', round(float(gore), 2), int((np.abs(z[gi] - (1 - gt) * z[gp] - gt * z[gq]) > .4).sum()), 'left', round(float(np.abs(over).max()), 2), 'moved', int((np.abs(z - z0) > .3).sum()), 'by at most', round(float(np.abs(z - z0).max()), 1))
GROUND, PIERS, FILL, CUT, ROOF, TUBE, GHOST = range(7)
LONG = r'Queens.Midtown Tunnel|Lincoln Tunnel$|Holland Tunnel|Brooklyn.Battery|Hugh L'
tag = lambda e: 1 if re.search('Queens.Midtown Tunnel', e['n']) else 2 if re.search('Lincoln Tunnel$', e['n']) else 3 if re.search('Holland Tunnel', e['n']) else 4 if re.search('Brooklyn.Battery|Hugh L', e['n']) else 5 if 'Park Avenue Tunnel' in e['n'] or e['n'] == 'Park Avenue' and e['s'] == 't' else 6 if '1st Avenue Tunnel' in e['n'] else 7 if 'Battery Park Underpass' in e['n'] else 8 if 'Trans-Manhattan' in e['n'] else 0
WIDE = {1: 6.4, 2: 6.55, 3: 6.1, 4: 6.5, 5: 5.6}
class Line: pass
L = []
for k, e in enumerate(edges):
    I = np.array(e['id']); o = Line(); o.e = e; o.k = k; o.x, o.y, o.z = X[I], Y[I], z[I]; o.s = np.r_[0, np.cumsum(np.hypot(np.diff(o.x), np.diff(o.y)))]
    if o.s[-1] < .05: continue
    o.w = e['wide']; o.lanes = e['lane']; o.tag = tag(e);
    if not o.tag and e['s'] == 't' and abs(o.x.mean() + 2830) < 420 and abs(o.y.mean() + 4310) < 330: o.tag = 7
    o.ghost = False; o.nodes = (I[0], I[-1]); L.append(o)
geo = lambda o: LineString(np.column_stack([o.x, o.y]))
# ways that the map draws once for every lane: in a tube they become one roadway, outside each keeps its own half
G = [geo(o) for o in L]; T = shapely.STRtree(G)
def side(o, j, n=9):  # how far the line j lies beside o (left positive), and whether it runs the same way
    g = G[j]; out = []
    for f in np.linspace(.08, .92, n):
        s = f * o.s[-1]; x, y = np.interp(s, o.s, o.x), np.interp(s, o.s, o.y); a, b = np.interp([s - 2, s + 2], o.s, o.x), np.interp([s - 2, s + 2], o.s, o.y); h = math.atan2(b[1] - b[0], a[1] - a[0]); t = g.project(shapely.Point(x, y)); q = g.interpolate(t)
        if t < .01 or t > g.length - .01: continue
        u, v = g.interpolate(max(0, t - 2)), g.interpolate(t + 2); d = math.cos(math.atan2(v.y - u.y, v.x - u.x) - h); out.append(((q.y - y) * math.cos(h) - (q.x - x) * math.sin(h), d, np.interp(t, L[j].s, L[j].z) - np.interp(s, o.s, o.z)))
    return out
twins = 0
for i, o in enumerate(L):
    if o.ghost or o.e['link'] or o.s[-1] < 12: continue
    big = 7.5 if o.tag in (1, 2, 3, 4) and o.e['s'] == 't' else 5.2
    for j in T.query(G[i].buffer(big)):
        q = L[j]
        if j == i or q.ghost or q.e['link'] or q.e['c'] != o.e['c'] or {*o.nodes} & {*q.nodes} and o.s[-1] < 60: continue
        r = side(o, j)
        if len(r) < 5: continue
        d = np.array([a for a, b, c in r]); same = np.mean([b for a, b, c in r]); dz = np.mean([abs(c) for a, b, c in r]); m = np.median(np.abs(d))
        if same < .9 or not 1.8 < m < big or dz > 1.5: continue
        if o.e['s'] == 't' and q.e['s'] == 't':
            # the shorter one goes on as a line for wheels only; the longer one takes both lanes
            a, b, sg = (o, q, 1) if o.s[-1] >= q.s[-1] else (q, o, -1)
            if a.ghost or getattr(a, 'both', 0): b.ghost = True; continue
            mid = np.median(d) / 2 if a is o else np.median([t[0] for t in side(q, i)] or [0]) / 2; hx, hy = np.gradient(a.x), np.gradient(a.y); l = np.hypot(hx, hy) + 1e-9
            a.x = a.x - hy / l * mid; a.y = a.y + hx / l * mid; a.both = 1; a.lanes = 2; a.w = WIDE.get(a.tag, 7); b.ghost = True; twins += 1
        else: o.w = min(o.w, m); o.lanes = max(1, min(o.lanes, round(m / 3.3)))
for o in L:
    if o.e['s'] == 't' and o.tag in WIDE and not o.ghost: o.lanes = 2; o.w = WIDE[o.tag]
# after that the pieces of a tube do not quite meet: their ends move together, over the last 60 m
Q = [(o, k) for o in L if o.e['s'] == 't' and o.tag in WIDE and not o.ghost for k in (0, -1)]; done = set()
def ahead(o, k): n = min(4, len(o.x) - 1); d = np.array([o.x[n] - o.x[0], o.y[n] - o.y[0]] if k == 0 else [o.x[-1] - o.x[-1 - n], o.y[-1] - o.y[-1 - n]]); return d / (np.hypot(*d) + 1e-9)
P2 = sorted((math.hypot(a.x[i] - b.x[k], a.y[i] - b.y[k]), m, n) for m, (a, i) in enumerate(Q) for n, (b, k) in enumerate(Q) if m < n and i != k and a is not b and a.tag == b.tag and abs(a.z[i] - b.z[k]) < 1.2 and math.hypot(a.x[i] - b.x[k], a.y[i] - b.y[k]) < 14 and float(ahead(a, i) @ ahead(b, k)) > .85)
for d, m, n in P2:
    if m in done or n in done: continue
    done |= {m, n}; (a, i), (b, k) = Q[m], Q[n]; c = ((a.x[i] + b.x[k]) / 2, (a.y[i] + b.y[k]) / 2, (a.z[i] + b.z[k]) / 2)
    for o, e in ((a, i), (b, k)):
        t = np.clip(1 - (o.s if e == 0 else o.s[-1] - o.s) / min(60, o.s[-1]), 0, 1); t = t * t * (3 - 2 * t); dx, dy, dz = c[0] - o.x[e], c[1] - o.y[e], c[2] - o.z[e]; o.x = o.x + dx * t; o.y = o.y + dy * t; o.z = o.z + dz * t; o.s = np.r_[0, np.cumsum(np.hypot(np.diff(o.x), np.diff(o.y)))]
print('ends of tubes joined', len(done) // 2)
for o in L:  # a short piece between two lines that have gone into their neighbours goes with them
    if o.ghost or o.e['s'] != 't' or o.tag not in (1, 2, 3, 4) or getattr(o, 'both', 0) or o.s[-1] > 60: continue
    near = [[q for q in L if q is not o and q.tag == o.tag and q.e['s'] == 't' and n in q.nodes] for n in o.nodes]
    if all(near) and all(q.ghost for N2 in near for q in N2): o.ghost = True
print('tubes of two lines', twins, 'ghosts', sum(o.ghost for o in L)); G = [geo(o) for o in L]
# where a great bridge lands the highway goes on exactly from its middle line: over 90 m it comes across
moved = 0
for o in L:
    if o.ghost or o.e['over'] or o.s[-1] < 1: continue
    for k in (0, -1):
        if not fixed[o.nodes[k]] or not .05 < given[o.nodes[k]] < 1: continue
        d = -ahead(o, k) if k else ahead(o, k); d = ahead(o, k); best = None
        for x, y, z0, u, v, off, hw, one in LAND:
            dot = d[0] * u + d[1] * v; g = math.hypot(o.x[k] - x, o.y[k] - y)
            if g > 16 or (dot < .85 if o.e['one'] and one else abs(dot) < .85) or (o.e['one'] and one and off != (k == 0)): continue
            if o.e['link'] and g > hw + 1: continue
            if best is None or g < best[0]: best = (g, x, y)
        if not best: continue
        t = np.clip(1 - (o.s if k == 0 else o.s[-1] - o.s) / min(90, o.s[-1]), 0, 1); t = t * t * (3 - 2 * t); dx, dy = best[1] - o.x[k], best[2] - o.y[k]; o.x = o.x + dx * t; o.y = o.y + dy * t; o.s = np.r_[0, np.cumsum(np.hypot(np.diff(o.x), np.diff(o.y)))]; moved += 1
# ramps that no height can save (from a high bridge to a street right below it): better none than a wall
def wild(o): d = np.maximum(np.diff(o.s), .1); g = np.abs(np.diff(o.z)) / d; return o.e['link'] and not o.e['over'] and float(d[g > .22].sum()) > 20
bad = [o for o in L if not o.ghost and wild(o)]; L = [o for o in L if o not in bad]; print('ramps left out as too steep', len(bad))
# what is still open: the highway that goes on lies at another height (a ramp cut below ground, say) or starts further on. Its end is brought to the height of the bridge, or it is drawn out to it.
late = 0; ends_at = collections.defaultdict(list)
for o in L:
    if not o.ghost and not o.e['over']: ends_at[o.nodes[0]].append((o, 0)); ends_at[o.nodes[-1]].append((o, -1))
for x, y, z0, u, v, off, hw, one in LAND:
    if any(math.hypot(o.x[k] - x, o.y[k] - y) < 3 and abs(o.z[k] - z0) < .5 and (not (o.e['one'] and one) or off == (k == 0)) for o in L if not o.ghost and not o.e['over'] for k in (0, -1)): continue
    best = None; sg = 1 if off else -1  # sg u, v leads away from the bridge
    for o in L:
        if o.ghost or o.e['over'] or o.e['name' if 'name' in o.e else 'n'] == '' and not o.e['link']: continue
        for k in (0, -1):
            if o.e['one'] and one and off != (k == 0): continue
            dx, dy = o.x[k] - x, o.y[k] - y; f = (dx * u + dy * v) * sg; g = abs(dx * -v + dy * u); d = ahead(o, k); dot = (d[0] * u + d[1] * v) * (1 if o.e['one'] and one else np.sign(d[0] * u + d[1] * v) or 1)
            if not -4 < f < 165 or dot < .85 or g > hw + 3 + f * .4 or abs(o.z[k] - z0) > 1.5 + max(f, 90) * .075: continue
            c = f + g * 3 + abs(o.z[k] - z0) * 2 + (15 if o.e['link'] else 0)
            if best is None or c < best[0]: best = (c, o, k, f)
    if not best: continue
    _, o, k, f = best; late += 1
    if f > 12:  # drawn out in a curve that leaves in the direction of the bridge
        d = ahead(o, k); l = math.hypot(o.x[k] - x, o.y[k] - y); s1 = 1 if k == 0 else -1; ux, uy = u * sg, v * sg; q = d[0] * ux + d[1] * uy; ex, ey = (d if q > 0 else (-d[0], -d[1])); t = np.arange(0, 1, 1 / max(3, round(l / 9))); h = [(1 + 2 * t) * (1 - t) ** 2, t * (1 - t) ** 2 * l, t * t * (3 - 2 * t), t * t * (t - 1) * l]; e2 = t * t * (3 - 2 * t)
        px, py, pz = h[0] * x + h[1] * ux + h[2] * o.x[k] + h[3] * ex, h[0] * y + h[1] * uy + h[2] * o.y[k] + h[3] * ey, z0 + (o.z[k] - z0) * e2
        if k == 0: o.x, o.y, o.z = np.r_[px, o.x], np.r_[py, o.y], np.r_[pz, o.z]; o.shift = len(t)
        else: o.x, o.y, o.z = np.r_[o.x, px[::-1]], np.r_[o.y, py[::-1]], np.r_[o.z, pz[::-1]]
        o.s = np.r_[0, np.cumsum(np.hypot(np.diff(o.x), np.diff(o.y)))]
    else:
        dx, dy, dz = x - o.x[k], y - o.y[k], z0 - o.z[k]
        for q, m in ends_at[o.nodes[k]]:
            t = q.s if m == 0 else q.s[-1] - q.s; r = np.clip(1 - t / min(200, q.s[-1]), 0, 1); r = r * r * (3 - 2 * r); q.x = q.x + dx * r; q.y = q.y + dy * r; q.z = q.z + dz * r; q.s = np.r_[0, np.cumsum(np.hypot(np.diff(q.x), np.diff(q.y)))]
print('ends brought to a bridge', moved, 'from further off', late); G = [geo(o) for o in L]
# pieces: a new corner wherever something changes
def between(o, s): return np.interp(s, o.s, o.x), np.interp(s, o.s, o.y), np.interp(s, o.s, o.z)
for o in L:
    e = o.e; cut = set(np.round(o.s, 2)); R = []
    I = {i: n + getattr(o, 'shift', 0) for n, i in enumerate(e['id'])}
    for a, b, t, half, sn in roof.get(o.k, []):
        s = o.s[I[a]] + (o.s[I[b]] - o.s[I[a]]) * t; h = (half + o.w * .5 * math.sqrt(max(0, 1 - sn * sn))) / max(.35, sn); R.append((max(0, s - h), min(o.s[-1], s + h)))
    R.sort(); M = []
    for a, b in R:
        if M and a - M[-1][1] < 6: M[-1][1] = max(M[-1][1], b)
        else: M.append([a, b])
    for a, b in M: cut |= {round(a, 2), round(b, 2)}
    low = -4.75 if o.tag != 5 else -3.55
    for a in range(len(o.s) - 1):  # exactly where it leaves the street, and where the roof begins
        za, zb = o.z[a], o.z[a + 1]
        for lv in ((-.03, .03) if e['s'] != 't' else (-.03, .03, low)):
            if (za - lv) * (zb - lv) < 0: cut.add(round(o.s[a] + (o.s[a + 1] - o.s[a]) * (lv - za) / (zb - za), 2))
    s = np.array(sorted(c for c in cut if -1e-9 <= c <= o.s[-1] + .02)); s = np.minimum(s, o.s[-1]); keep = np.r_[True, np.diff(s) > .15]
    if not keep[-1]: keep[-1] = True; keep[np.flatnonzero(keep)[-2]] = len(np.flatnonzero(keep)) < 3
    s = s[keep]; s[0] = 0; s[-1] = o.s[-1]; o.x, o.y, o.z = between(o, s); o.s = s; mz = (o.z[1:] + o.z[:-1]) / 2; ms = (s[1:] + s[:-1]) / 2; t = np.zeros(len(ms), int)
    for i, (v, m) in enumerate(zip(mz, ms)):
        if v > .02: t[i] = PIERS if v > 2.6 and (e['s'] == 'b' or v > 5) or e['s'] == 'b' and v > 1.8 else FILL
        elif v < -.02: t[i] = TUBE if e['s'] == 't' and v < low else ROOF if any(a <= m <= b for a, b in M) and v < -3.3 else CUT
    o.t = t
# who lies beside whom: barriers, joined medians, open mouths of ramps
S, own = [], []
for i, o in enumerate(L):
    if o.ghost: continue
    for a in range(len(o.s) - 1): S.append(((o.x[a], o.y[a]), (o.x[a + 1], o.y[a + 1]))); own.append((i, a))
S = shapely.linestrings(np.array(S)); T = shapely.STRtree(S); own = np.array(own)
def beside(o, a, sg):
    m = .5; hx, hy = o.x[a + 1] - o.x[a], o.y[a + 1] - o.y[a]; l = math.hypot(hx, hy) or 1; hx, hy = hx / l, hy / l; cx, cy, cz = (o.x[a] + o.x[a + 1]) / 2, (o.y[a] + o.y[a + 1]) / 2, (o.z[a] + o.z[a + 1]) / 2; best = 0; gap = 0
    for reach in (o.w / 2 + .35, o.w / 2 + 1.6, o.w / 2 + 3.4):
        p = shapely.Point(cx - hy * reach * sg, cy + hx * reach * sg)
        for k in T.query(p.buffer(12)):
            j, b = own[k]; q = L[j]
            if q is o: continue
            d = S[k].distance(p)
            if d > q.w / 2 + .15: continue
            c = S[k].project(p) / (S[k].length or 1); zz = q.z[b] + (q.z[b + 1] - q.z[b]) * c
            if abs(zz - cz) > .9: continue
            ux, uy = q.x[b + 1] - q.x[b], q.y[b + 1] - q.y[b]; same = (ux * hx + uy * hy) / (math.hypot(ux, uy) or 1)
            if reach < o.w / 2 + .5: return 2, 0
            if best == 0: best = 1 if same < .5 or reach > o.w / 2 + 2 or not (o.e['link'] or q.e['link']) else 2; gap = reach - o.w / 2 + .3
        if best: return best, gap
    return 0, 0
for o in L:
    o.L = np.zeros(len(o.t), int); o.R = np.zeros(len(o.t), int)
    if o.ghost: o.t[:] = GHOST; continue
    for a in range(len(o.t)):
        if o.t[a] == GROUND: continue
        o.L[a] = beside(o, a, 1)[0]; o.R[a] = beside(o, a, -1)[0]
# where the piers stand: every 20 m or so, never on a roadway below; a foot that cannot stand on one side is left out, and a girder bridges the gap
roads = json.load(open('.cache/levels/roads.json')); RS, RW = [], []
for r in roads:
    if r['s'] or r['l'] > 0 or r['o'] and r['c'] in ('service',): continue
    p = r['p']
    if min(p[0::2]) > X.max() + 50: continue
    for i in range(0, len(p) - 3, 2): RS.append(((p[i], p[i + 1]), (p[i + 2], p[i + 3]))); RW.append((r['w'] * .5 if r['c'] != 'service' else 2.2, -9))
for i, o in enumerate(L):
    if o.ghost: continue
    for a in range(len(o.t)):
        if o.e['c'] in ('motorway', 'trunk'): RS.append(((o.x[a], o.y[a]), (o.x[a + 1], o.y[a + 1]))); RW.append((o.w / 2 + .3, i))
RS = shapely.linestrings(np.array(RS)); RT = shapely.STRtree(RS); zmid = {}
def onroad(x, y, i, zz):  # is there a roadway lower than the deck at this foot?
    p = shapely.Point(x, y)
    for k in RT.query(p.buffer(12)):
        w, j = RW[k]
        if j == i: continue
        if RS[k].distance(p) > w + .45: continue
        if j < 0: return True
        q = L[j]; f = LineString(np.column_stack([q.x, q.y])).project(p)
        if np.interp(f, q.s, q.z) < zz - 3: return True
    return False
nb = 0
for i, o in enumerate(L):
    o.b = []
    if o.ghost or not (o.t == PIERS).any(): continue
    last = -99; span = 19. if re.search('FDR|Gowanus|Bruckner', o.e['n']) else 22.; s = 4. if o.s[-1] > 12 else o.s[-1] / 2
    while s < o.s[-1] - 2:
        done = False
        for d in (0, 2, -2, 4, -4, 6, -6, 8):
            q = s + d
            if q < 1 or q > o.s[-1] - 1 or q < last + 7: continue
            a = min(len(o.t) - 1, max(0, int(np.searchsorted(o.s, q)) - 1))
            if o.t[a] != PIERS: continue
            x, y, zz = between(o, q); hx, hy = o.x[a + 1] - o.x[a], o.y[a + 1] - o.y[a]; l = math.hypot(hx, hy) or 1; hx, hy = hx / l, hy / l; m = o.w / 2 - .9; bits = 0
            for b, off in ((1, m), (2, -m), (4, 0)):
                if not onroad(x - hy * off, y + hx * off, i, zz): bits |= b
            if (bits & 3) == 3 or (bits & 4 and abs(d) >= 4): o.b.append((q, 3 if (bits & 3) == 3 else 4)); last = q; done = True; break
        s = (last if done else s) + span
    nb += len(o.b)
print('piers', nb)
# what the green signs say: a ramp that leaves, and the first street or highway it comes to
start = collections.defaultdict(list); end = collections.defaultdict(list)
for i, o in enumerate(L): start[o.nodes[0]].append(i); end[o.nodes[1]].append(i)
stn = collections.defaultdict(set)
from scipy.spatial import cKDTree
SP, SN = [], []
for r in roads:
    if r['c'] in ('motorway', 'trunk', 'service') or not r['n'] or r['s']: continue
    p = r['p']
    for i in range(0, len(p), 2): SP.append((p[i], p[i + 1])); SN.append(r['n'])
SK = cKDTree(np.array(SP)); signs = []
def goal(i):
    n, seen = L[i].nodes[1], set()
    for _ in range(12):
        nx = [j for j in start[n] if j not in seen]
        big = [j for j in nx if not L[j].e['link'] and L[j].e['n']]
        if big: return L[big[0]].e['n'], L[big[0]].e['ref']
        d, k = SK.query((X[n], Y[n]))
        if d < 1.5: return SN[k], ''
        if not nx: return None
        seen.add(nx[0]); n = L[nx[0]].nodes[1]
    return None
for n, st in list(start.items()):
    main = [i for i in st if not L[i].e['link'] and L[i].e['c'] == 'motorway']; off = [i for i in st if L[i].e['link']]
    if len(main) != 1 or not off: continue
    back = [i for i in end[n] if L[i].e['n'] == L[main[0]].e['n'] and not L[i].ghost]
    if not back: continue
    g = goal(off[0])
    if g: signs.append([back[0], g[0], g[1]])
print('signs', len(signs))
# file
names, refs = [''], ['']
def idx(A, v):
    if v not in A: A.append(v)
    return A.index(v)
buf = bytearray(); pts = 0; km = collections.Counter()
for o in L:
    f = o.t | (o.L << 3) | (o.R << 5); keep = [0]; n = len(o.s)
    a = 0
    while a < n - 1:  # as few corners as the eye allows
        b = a + 1
        while b + 1 < n and f[b] == f[a] and o.s[b + 1] - o.s[a] < 70:
            i = np.arange(a + 1, b + 1); t = (o.s[i] - o.s[a]) / (o.s[b + 1] - o.s[a]); q = lambda V: np.abs(V[i] - V[a] - (V[b + 1] - V[a]) * t).max()
            if q(o.x) > .07 or q(o.y) > .07 or q(o.z) > .022: break
            b += 1
        keep.append(b); a = b
    e = o.e; flags = (1 if e['one'] else 0) | (2 if e['link'] else 0) | (4 if e['c'] in ('motorway', 'trunk') else 0) | (8 if o.ghost else 0)
    Q = np.round(np.column_stack([o.x, o.y])[keep] * 20).astype(int); Z = np.round(o.z[keep] * 100).astype(int); D = np.diff(Q, axis=0)
    buf += struct.pack('<HBBBBbBHii', idx(names, e['n']), idx(refs, e['ref']), flags, o.lanes, min(255, round(o.w * 10)), e['l'], o.tag, len(keep), *Q[0]); buf += struct.pack('<BB', e['mph'], min(255, len(o.b)))
    buf += struct.pack(f'<{len(keep)}h', *Z); buf += D.astype('<i2').tobytes(); buf += bytes(int(f[k]) for k in keep[:-1]); pts += len(keep)
    for q, b in o.b[:255]: buf += struct.pack('<HB', round(q * 10), b)
    if len(buf) % 2: buf += b'\0'
    for a in range(len(o.t)): km[int(o.t[a])] += (o.s[a + 1] - o.s[a]) / 1000
head = json.dumps({'names': names, 'refs': refs, 'n': len(L), 'signs': signs, 'over': {b: [i for i, o in enumerate(L) if o.e['over'] == b] for b in sorted({o.e['over'] for o in L} - {''})}}, ensure_ascii=False, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
raw = b'LVL1' + struct.pack('<I', len(head)) + head + bytes(buf); open(OUT, 'wb').write(gzip.compress(raw, 9, mtime=0)); import os
print(len(L), 'edges', pts, 'points', len(raw), 'bytes', os.path.getsize(OUT), 'packed', {['street', 'piers', 'earth', 'cut', 'roof', 'tube', 'ghost'][k]: round(float(v), 1) for k, v in km.items()}, 'km')
