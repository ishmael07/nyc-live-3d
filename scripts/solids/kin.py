"""Which houses one builder put up together: the rows and series that share their roof, brick, cornice, porch and first step.

Joined when they touch, or stand no more than a driveway apart, on the same side of the same block (block number of the lot, street of the address) and are twins by the record:
  touching          built in the same year, or up to 3 years apart with one class code; the same letter of the class, or both houses to live in, with stores or without (A, B, C, D, R, S: of 11,900 such neighbours in the landmark lists .94 have the same wall); width and height within a metre
  a driveway apart  only houses for one to four families: one year, one class code, width and height within 0.6 m. Two that stand free on all sides only since 1936: the years of older ones are round guesses (1920, 1925, 1930)
The answer does not depend on the tile that asks: it looks 320 m round it, further than a side of a block is long, and takes the lowest building number of the row as its name."""
import collections
from common import *
import rules
FAR, WALL, DRIVE = 320, .45, 4.5; HOMES = lambda c: c[:1] in 'AB' or c in ('C0', 'C1', 'C2', 'C3')
def widths(G):
    """short side of the smallest box round each outline: the width of a house in a row, whatever was added in the yard"""
    c = shapely.get_coordinates(shapely.oriented_envelope(G)); n = shapely.get_num_coordinates(shapely.oriented_envelope(G)); o = np.zeros(len(G)); ok = n == 5; p = c[np.repeat(ok, n)].reshape(-1, 5, 2); o[ok] = np.minimum(np.hypot(*(p[:, 1] - p[:, 0]).T), np.hypot(*(p[:, 2] - p[:, 1]).T)); return o
def rows_of(F, J, L, tx, ty, O=None, mend=None):
    """global index of a house -> (name of its row = lowest building number, how many houses, does the row stand wall to wall, the class most of them have: stores left out where there is another, how high its first floors lie above the sidewalk: the middle of the surveyed ones, or -1, and the assessor's wall and style of most of them, or 0). Houses that stand alone are not in it.
    O: the assessor's record per house of F.b (fetch.of_lot): then `mend` is filled for every small house, global index -> dict(h: the height of its row where its own is 2 m off and nothing explains it, else 0; score: rules.leans, nf: storeys, style, fr: 1 frame 2 masonry, prox - each what most of the row says)"""
    I = F.near(tx, ty, FAR); b = F.b[I]; k = (b['fc'] != 5110) & (b['area'] > 28) & (b['h'] > 2.4) & (b['bin'] % 1000000 != 0); I = I[k]; n = len(I)
    if n < 2: return {}
    b = F.b[I]; lot, door = J['lot'][I], J['door'][I]; c = np.char.decode(lot['cls']); home = np.array([HOMES(q) for q in c]); let = np.char.ljust(c, 1, ' ').astype('U1'); let = np.where(np.isin(let, list('ABCDRS')), 'A', let); h = b['h']; blk = b['bbl'] // 10000; s1 = door['st'].astype(int); s2 = lot['st'].astype(int)
    y = np.array([rules.year(b[i], lot[i], L['landmark'].get(int(b['bin'][i])))[0] for i in range(n)]); G = np.array([polygon(F.rings(i)) for i in I], object); w = widths(G); t = shapely.STRtree(G); p, q = t.query(G, predicate='dwithin', distance=DRIVE); f = p < q; p, q = p[f], q[f]
    side = (blk[p] == blk[q]) & (b['bbl'][p] != b['bbl'][q]) & (((s1[p] > 0) & (s1[p] == s1[q])) | (s2[p] > 0) & (s2[p] == s2[q])) & (y[p] > 0) & (let[p] == let[q]); p, q = p[side], q[side]; near = shapely.distance(G[p], G[q]) < WALL; free = np.ones(n, bool); free[p[near]] = free[q[near]] = False
    # one house that stands 2 m out of a row of five and more that is otherwise alike: a slip of the pen, unless somebody has built on it
    f = near & home[p] & (np.abs(w[p] - w[q]) <= 1) & (np.abs(y[p] - y[q]) <= 3) & (b['bin'][p] >= 2000000); up = list(range(n))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i, j in zip(p[f].tolist(), q[f].tolist()): up[root(i)] = root(j)
    g = {}; [g.setdefault(root(i), []).append(i) for i in set(p[f].tolist()) | set(q[f].tolist())]; h = np.array(h, float); fix = {}
    odd = lambda v, nf: abs(v / nf - 3.4)      # metres per storey away from what is usual
    for m in g.values():
        if len(m) < 5: continue
        m = np.array(m); v = float(np.median(h[m])); s = float(np.median(lot['nf'][m])); t = np.median(y[m])
        for i in m[(np.abs(h[m] - v) >= 2) & (lot['ya'][m] < 1950) & (np.abs(lot['nf'][m] - s) < .6) & (y[m] == t) & (np.abs(b['year'][m] - t) <= 3)]:
            nf = float(lot['nf'][i])      # only a house, and only where its own height cannot be: 11.7 m for two storeys among sisters of 8.6
            if 0 < nf <= 3.6 and not 2.7 < h[i] / nf < 4.6 and odd(v, nf) < odd(h[i], nf): fix[int(i)] = v; h[i] = v
    dy, dh, dw = np.abs(y[p] - y[q]), np.abs(h[p] - h[q]), np.abs(w[p] - w[q]); one = c[p] == c[q]; wall = near & ((dy == 0) | (dy <= 3) & one) & (dh <= 1) & (dw <= 1); drive = ~near & home[p] & one & (dy == 0) & (dh <= .6) & (dw <= .6) & (~(free[p] & free[q]) | (y[p] >= 1936)); f = wall | drive
    up = list(range(n))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i, j in zip(p[f].tolist(), q[f].tolist()): up[root(i)] = root(j)
    R = [root(i) for i in range(n)]; name, many, tight = {}, {}, set()
    for i, r in enumerate(R): v = int(b['bin'][i]); name[r] = min(name.get(r, v), v); many[r] = many.get(r, 0) + 1
    for i in p[wall].tolist(): tight.add(R[i])
    if mend is not None:
        E = [(rules.timber(o), int(o['style']), int(l['prox']) or (1 if free[i] else 2), float(l['nf'])) for i, (o, l) in enumerate(zip(O[I], lot))]; G = {}; most = lambda v: collections.Counter(v).most_common(1)[0][0]
        for i, r in enumerate(R):
            if home[i] and b['bin'][i] >= 2000000: G.setdefault(r, []).append(i)
        for m in G.values():
            fr, style, prox = (most([E[i][k] for i in m if E[i][k]] or [0]) for k in (0, 1, 2)); nf = most([E[i][3] for i in m if E[i][3] > 0] or [0.]); s = float(np.mean([rules.leans(c[i], y[i], h[i], nf or 2., prox, w[i], fr, style) for i in m]))
            for i in m: mend[int(I[i])] = dict(h=fix.get(i, 0), score=s, nf=nf, style=style, fr=fr, prox=prox, w=float(w[i]))
    K = {}
    for i, r in enumerate(R):
        if many[r] > 1: K.setdefault(r, []).append(str(c[i]))
    cls = {r: collections.Counter(sorted([q for q in v if q[:1] not in 'SR'] or v)).most_common(1)[0][0] for r, v in K.items()}
    up = {r: [] for r in K}; [up[r].append(float(door['floor'][i] - door['grade'][i])) for i, r in enumerate(R) if r in up and door['ok'][i]]; up = {r: float(np.median(v)) if len(v) > 1 else -1. for r, v in up.items()}
    ws = {r: [[], []] for r in K}; [ws[r][k].append(int(O[I[i]][n])) for i, r in enumerate(R) if r in ws and O is not None for k, n in enumerate(('wall', 'style')) if O[I[i]][n]]; ws = {r: [collections.Counter(sorted(q)).most_common(1)[0][0] if q else 0 for q in v] for r, v in ws.items()}
    return {int(I[i]): (name[r], many[r], r in tight, cls[r], up[r], *ws[r]) for i, r in enumerate(R) if many[r] > 1}
def seed_of(name): return 1 + int(seed(name, 81) * 255)
