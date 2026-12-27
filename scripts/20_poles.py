#!/usr/bin/env python3
"""Which streets of New York have wooden poles with wires over them, and on which side they stand -> public/data/walk/poles.bin, read by src/walk/things/wires.js.
The city's list of street signs says for 181,000 signs what they hang on: WP a wooden pole, LP a lamp post. That is 35,700 wooden poles at their true place (none in Manhattan); src/walk gets those with the signs
(poles of the street tiles with on = 8). But only a third of the streets have such a sign, so this script says for all others how likely they have wires, from the signs around and four more open lists:
  tbgj-tdd6  10,344 poles that telephone companies have reserved for small antennas: a wooden one of the power company or a steel one of the city
  bdjm-n7q4  90,400 orders for work on street trees at which the crew found electric wires in the branches: the tree stands on the side of the wires
  82zj-84is  37,155 places for street trees where somebody noted what hangs overhead. 0 means wires and 1 none, not the other way round: near reserved poles .85-.90 of them are wooden at 0, .30 at 1
  the city's centerlines, signs and lots (scripts/6_city_data.py, scripts/solids/fetch.py)
A straight sum (logistic regression) of what is known near by, on the same street and around it; what it is worth is tested on squares it has not seen: python 20_poles.py check
  python 20_poles.py            downloads what is missing into .cache/poles (17 MB); the first run reads the sign list too (one to two minutes on an idle machine)
The file: see write()."""
import csv, gzip, json, os, re, struct, sys, urllib.parse, urllib.request, collections
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'solids'))
from common import IN, ROOT, loc, log, num, ident, rows
from scipy.spatial import cKDTree
DL = f'{ROOT}/.cache/poles/'; OUT = f'{ROOT}/public/data/walk/poles.bin'; BORO = {'Manhattan': 1, 'Bronx': 2, 'Brooklyn': 3, 'Queens': 4, 'Staten_Island': 5, 'Staten Island': 5}

def got(name, table, **q):
    p = f'{DL}{name}'
    if not os.path.exists(p):
        os.makedirs(DL, exist_ok=True); log('download', name); u = f'https://data.cityofnewyork.us/resource/{table}.{name.split(".")[1]}?' + urllib.parse.urlencode({f'${k}': v for k, v in q.items()})
        with urllib.request.urlopen(u, timeout=300) as r, open(p + '.t', 'wb') as o: o.write(r.read())
        os.replace(p + '.t', p)
    return p
def lists():
    R = json.load(open(got('res.json', 'tbgj-tdd6', limit=20000))); point = lambda t: [float(v) for v in re.findall(r'-?\d+\.\d+', t)[:2]]
    C = [r for r in csv.DictReader(open(got('conf.csv', 'bdjm-n7q4', select='geometry,wowireconflict,physicalid', where="wowireconflict not like 'No%'", limit=300000))) if r['geometry']]
    P = [r for r in csv.DictReader(open(got('spaces.csv', '82zj-84is', select='boroughcode,streetname,geometry,overheadutilities,physicalid,bbl', where='overheadutilities is not null', limit=100000))) if r['geometry']]
    N = {ident(r['physicalid']): int(r['count']) for r in csv.DictReader(open(got('cnt.csv', 'bdjm-n7q4', select='physicalid,count(*)', group='physicalid', limit=300000))) if r['physicalid']}
    R = [r for r in R if r.get('latitude') and r.get('pole_type') in ('UTILITY', 'CITY') and r.get('borough') in BORO]
    return dict(rx=loc(np.array([[float(r['longitude']), float(r['latitude'])] for r in R])), ry=np.array([r['pole_type'] == 'UTILITY' for r in R]), rb=np.array([BORO[r['borough']] for r in R]), rn=[plain(r.get('on_street', '')) for r in R],
                cx=loc(np.array([point(r['geometry']) for r in C])), co=np.array([ident(r['physicalid']) for r in C]), px=loc(np.array([point(r['geometry']) for r in P])), po=np.array([ident(r['physicalid']) for r in P]), py=np.array([float(r['overheadutilities']) < .5 for r in P]), n=N)
SAY = dict(STREET='ST', AVENUE='AVE', AV='AVE', PLACE='PL', ROAD='RD', BOULEVARD='BLVD', DRIVE='DR', LANE='LN', PARKWAY='PKWY', COURT='CT', TERRACE='TER', TERR='TER', EAST='E', WEST='W', NORTH='N', SOUTH='S', SAINT='ST', FIRST='1', SECOND='2', THIRD='3', FOURTH='4', FIFTH='5')
def plain(t): return ' '.join(SAY.get(w, w) for w in re.sub(r"[.'’]", '', re.sub(r'\b(\d+)(ST|ND|RD|TH)\b', r'\1', t.upper())).split())

def signs():
    """what the signs of the city hang on, one line for each post: place, wooden or not, borough, street"""
    f = f'{DL}signs.npz'
    if not os.path.exists(f):
        from pyproj import Transformer
        o = []
        for l in gzip.open(f'{IN}signs.jsonl.gz', 'rt'):
            i = l.find('"support":"')
            if i < 0 or l[i + 11:i + 14] not in ('WP"', 'LP"'): continue
            r = json.loads(l)
            if num(r.get('sign_x_coord')) > 1e5 and r.get('borough') in BORO: o.append((float(r['sign_x_coord']), float(r['sign_y_coord']), r['support'] == 'WP', BORO[r['borough']], plain(r.get('on_street') or '')))
        x, y = Transformer.from_crs(2263, 4326, always_xy=True).transform([v[0] for v in o], [v[1] for v in o]); xy = loc(np.column_stack([x, y])); k = np.unique(np.column_stack([np.round(xy / 3), [v[2] for v in o]]).astype(int), axis=0, return_index=True)[1]
        os.makedirs(DL, exist_ok=True); np.savez(f, x=xy[k], y=np.array([o[i][2] for i in k]), b=np.array([o[i][3] for i in k]), n=np.array([o[i][4] for i in k]))
    return np.load(f)
class Streets:
    """the city's centerlines: pieces from corner to corner, with their name; points every 8 m to find the nearest"""
    def __init__(s):
        s.L = []
        for d in rows('centerline'):
            if d.get('the_geom') and d.get('rw_type') == '1' and d.get('status', '2') == '2': s.L += [(ident(d['physicalid']), int(d['boroughcode']), plain(d.get('full_street_name') or ''), num(d.get('streetwidth')) * .3048, loc(np.array(c, float)[:, :2])) for c in d['the_geom']['coordinates']]
        s.id = np.array([l[0] for l in s.L]); s.boro = np.array([l[1] for l in s.L]); s.w = np.array([l[3] for l in s.L]); s.len = np.array([np.hypot(*np.diff(l[4], axis=0).T).sum() for l in s.L]); names = {}; s.name = np.array([names.setdefault((l[1], l[2]) if l[2] else i, len(names)) for i, l in enumerate(s.L)]); s.names = names; s.of = {}
        for i, k in enumerate(s.id): s.of.setdefault(int(k), i)
        P, I, D = [], [], []
        for i, l in enumerate(s.L):
            for a, b in zip(l[4], l[4][1:]):
                n = np.hypot(*(b - a))
                if n < .1: continue
                m = max(1, int(n / 8)); f = (np.arange(m) + .5) / m; P.append(a + (b - a) * f[:, None]); I += [i] * m; D += [tuple((b - a) / n)] * m
        s.P, s.I, s.D = np.concatenate(P), np.array(I), np.array(D); s.T = cKDTree(s.P); s.mid = np.array([s.at(l[4]) for l in s.L])
    @staticmethod
    def at(p, f=.5): d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); return [np.interp(f * d[-1], d, p[:, k]) for k in (0, 1)]
    def find(s, xy, own=None, name=None):
        """for each point its street (its own number or name first, else the nearest) and the way from the street's line to it"""
        d, k = s.T.query(xy, k=10); m = np.zeros(len(xy), bool)
        if own is not None: m = np.array([s.of.get(int(o), -1) for o in own])[:, None] == s.I[k]
        if name is not None: q = np.array(name)[:, None] == s.name[s.I[k]]; m = q
        j = np.where(m.any(1), m.argmax(1), 0); b = k[np.arange(len(xy)), j]; v = xy - s.P[b]; t = s.D[b]; return s.I[b], t[:, 0] * v[:, 1] - t[:, 1] * v[:, 0]

def houses():
    """lots: place, and what matters about the houses: small ones, free standing ones, floors, shops"""
    px = {ident(r['bbl']): num(r.get('proxcode')) for r in rows('lots', True)}; o = []
    for r in rows('pluto'):
        if r.get('latitude') and r['borough'] != 'MN': c = (r.get('bldgclass') or 'Z')[0]; o.append((float(r['longitude']), float(r['latitude']), c in 'AB', px.get(ident(r['bbl'])) == 1, min(20, num(r.get('numfloors'))), num(r.get('retailarea')) > 0 or c in 'KS', num(r.get('yearbuilt')) >= 1965, c in 'CDR', c in 'EFGVUTWZ'))
    a = np.array(o, float); return loc(a[:, :2]), a[:, 2:]

def near(T, xy, r):
    """pairs (i, j, d) of the points xy with those of a tree within r metres"""
    M = cKDTree(xy).sparse_distance_matrix(T, r, output_type='coo_matrix'); return M.row, M.col, M.data
def features(xy, seg, S, E, H):
    """what is known about the places xy on the streets seg, without the signs that hang on the piece of street itself. E: places that speak { x, y (wires or not), s (street), kind 0 sign, 1 reserved pole, 2 tree }"""
    n = len(xy); X = []; nm = S.name[seg]; i, j, d = near(E['T'], xy, 500); k = E['kind'][j]; q = (k > 0) | (S.id[E['s'][j]] != S.id[seg][i]); i, j, d, k = i[q], j[q], d[q], k[q]
    same = S.name[E['s'][j]] == nm[i]; y = E['y'][j]
    for m, r in ((~same, 70.), (~same, 180.), (same, 90.), (same, 220.)):   # a tree without wires may stand across the road from them, so the two answers are counted apart, and trees apart from poles
        for v in (0, 1, 2): w = np.exp(-d / r) * (m & (k == v)); a = np.bincount(i, w * y, n); b = np.bincount(i, w * ~y, n); X += [np.log1p(a * 4), np.log1p(b * 4), (a - b) / (a + b + .4)]
    i, j, d = near(E['CT'], xy, 300); same = S.name[E['cs'][j]] == nm[i]
    for m, r in ((~same, 60.), (same, 90.)): X.append(np.log1p(np.bincount(i[m], np.exp(-d[m] / r), n) * 4))
    c = np.bincount(E['cs'], minlength=len(S.L)); k = np.array([E['n'].get(int(v), 0) for v in S.id]); X += [np.log1p(c[seg]), np.log1p(k[seg]), np.log1p(c[seg]) - np.log1p(k[seg])]
    d, k = H[0].query(xy, k=24); f = H[1][k]; w = np.exp(-d / 45)[:, :, None] + 1e-6; q = (f * w).sum(1) / w.sum(1); X += [q[:, v] for v in range(q.shape[1])]; X += [q[:, 0] * q[:, 1], np.log(q[:, 2] + 1), np.log1p(d[:, :12].mean(1) / 30)]
    b = S.boro[seg]; X += [(b == v).astype(float) for v in (2, 3, 4)]; X += [(b == v) * q[:, 0] for v in (2, 3, 4)]; w = S.w[seg]; X += [np.clip(w, 6, 25) / 10, np.minimum(S.len[seg], 300) / 100]; return np.column_stack(X)
def fit(X, y, l2=2.):
    m, s = X.mean(0), X.std(0) + 1e-6; A = np.column_stack([(X - m) / s, np.ones(len(X))]); t = np.zeros(A.shape[1]); R = np.eye(len(t)) * l2; R[-1, -1] = 0
    for _ in range(25): p = 1 / (1 + np.exp(-A @ t)); g = A.T @ (p - y) + R @ t; h = (A * (p * (1 - p))[:, None]).T @ A + R; q = np.linalg.solve(h, g); t -= q
    return m, s, t
def say(M, X): m, s, t = M; return 1 / (1 + np.exp(-np.clip(np.column_stack([(X - m) / s, np.ones(len(X))]) @ t, -30, 30)))

def all_known():
    S = Streets(); log(len(S.L), 'pieces of street'); Q = lists(); G = signs(); a, b = G['b'] > 1, Q['rb'] > 1; name = lambda bb, nn: [S.names.get((int(v), str(n)), -1) for v, n in zip(bb, nn)]
    g, go = S.find(G['x'], name=name(G['b'], G['n'])); r = S.find(Q['rx'], name=name(Q['rb'], Q['rn']))[0]; p = S.find(Q['px'], own=Q['po'])[0]; c, off = S.find(Q['cx'], own=Q['co']); keep = S.boro[p] > 1
    E = dict(x=np.concatenate([G['x'][a], Q['rx'][b], Q['px'][keep]]), y=np.concatenate([G['y'][a], Q['ry'][b], Q['py'][keep]]), s=np.concatenate([g[a], r[b], p[keep]]), kind=np.repeat([0, 1, 2], [a.sum(), b.sum(), keep.sum()]), so=go[a], cs=c, off=off, cx=Q['cx'], n=Q['n'])
    E['T'] = cKDTree(E['x']); E['CT'] = cKDTree(E['cx']); h = houses(); log(len(h[0]), 'lots'); return S, E, (cKDTree(h[0]), h[1])
def posts(S, E): k = E['kind'] == 0; return [np.bincount(E['s'][k], E['y'][k] == v, len(S.L)) for v in (True, False)]
def lesson(S, E):
    """streets to learn from: with a sign on a wooden pole, or with two or more signs on lamp posts and none on wood"""
    a, b = posts(S, E); g = np.where((S.boro > 1) & ((a > 0) | (b > 1)))[0]; return g, a[g] > 0
def check():
    S, E, H = all_known(); g, y = lesson(S, E); X = features(S.mid[g], g, S, E, H); log('features', X.shape); sq = (np.floor(S.mid[g, 0] / 1500) * 7 + np.floor(S.mid[g, 1] / 1500) * 3).astype(int) % 5; p = np.zeros(len(g))
    for k in range(5): p[sq == k] = say(fit(X[sq != k], y[sq != k].astype(float)), X[sq == k])
    for b, t in ((0, 'all'), (2, 'Bronx'), (3, 'Brooklyn'), (4, 'Queens'), (5, 'Staten Island')): m = (S.boro[g] == b) | (b == 0); print(f'  {t}, {m.sum()} streets with signs, their own not used: right {((p > .5) == y)[m].mean():.3f}, always the same {max(y[m].mean(), 1 - y[m].mean()):.3f}, expected / true {p[m].mean():.3f} {y[m].mean():.3f}; >.8: {y[m & (p > .8)].mean():.2f} of {(m & (p > .8)).sum()}, <.2: {y[m & (p < .2)].mean():.2f} of {(m & (p < .2)).sum()}')
def way(S):
    """the direction of each piece from end to end, and the way to its left"""
    d = np.array([l[4][-1] - l[4][0] for l in S.L]); d /= np.hypot(*d.T)[:, None] + 1e-9; return d, np.column_stack([-d[:, 1], d[:, 0]])
def sides(S, E, left):
    """on which side of each piece the wires hang: 1 left, -1 right. Its own signs on wooden poles and trees with wires in them speak first, then those of the same street further on, then a throw of the dice for the whole street"""
    n = len(S.L); k = (E['kind'] == 0) & E['y']; o = np.concatenate([E['so'][k[:len(E['so'])].nonzero()[0]], E['off']]); i = np.concatenate([E['s'][k], E['cs']]); w = np.repeat([4., 1.], [k.sum(), len(E['off'])]) * ((abs(o) > 2.5) & (abs(o) < 18)); m = w > 0; i = i[m]; V = left[i] * (np.sign(o[m]) * w[m])[:, None]; v = np.column_stack([np.bincount(i, V[:, k], n) for k in (0, 1)]); own = np.where(np.bincount(i, minlength=n) > 0)[0]
    a, b, d = near(cKDTree(S.mid[own]), S.mid, 700); q = S.name[a] == S.name[own[b]]; a, b, d = a[q], own[b[q]], d[q]; w = np.exp(-d / 130) * np.where(a == b, 3, 1); u = np.column_stack([np.bincount(a, w * v[b, k], n) for k in (0, 1)]); s = (u * left).sum(1)
    dice = np.array([(int(k) * 2654435761 >> 13) & 1 for k in S.name]) * 2 - 1.; ang = np.arctan2(left[:, 1], left[:, 0]); return np.where(abs(s) > .02, np.sign(s), dice * np.sign(np.cos(ang - 1.17))), abs(s) > .02   # the dice go by the compass: pieces of one street are drawn in both directions
def chances(S, E, H):
    """how likely each piece of street has wooden poles: from all that is known, evened out along the street, so that the poles do not change from corner to corner"""
    g, y = lesson(S, E); M = fit(features(S.mid[g], g, S, E, H), y.astype(float)); n = len(S.L); p = np.zeros(n); g = np.where(S.boro > 1)[0]; wood, lamp = posts(S, E)
    for k in range(0, len(g), 8000): q = g[k:k + 8000]; p[q] = say(M, features(S.mid[q], q, S, E, H))
    o = p / (1 - p + 1e-9) * .45 ** np.minimum(lamp, 4); p = np.where(wood > 0, np.where(lamp > 4 * wood, .7, .97), o / (1 + o))   # and now its own signs: each one on a lamp post makes wires less likely
    a, b, d = near(cKDTree(S.mid[g]), S.mid[g], 330); a = np.concatenate([g[a], g]); b = np.concatenate([g[b], g]); d = np.concatenate([d, np.zeros(len(g))]); q = S.name[a] == S.name[b]; a, b, d = a[q], b[q], d[q]; w = np.exp(-d / 120) * np.minimum(S.len[b], 150); o = p.copy(); s = np.bincount(a, w, n); z = s > 0; o[z] = (np.bincount(a, w * p[b], n))[z] / s[z]; return o
def thin(p, tol=.6):
    """as few corners as hold a line within tol metres"""
    if len(p) < 3: return p
    d = p[-1] - p[0]; l = np.hypot(*d); v = p - p[0]; e = abs(v[:, 0] * d[1] - v[:, 1] * d[0]) / l if l > .1 else np.hypot(*v.T); k = int(e.argmax()); return np.vstack([p[0], p[-1]]) if e[k] < tol else np.vstack([thin(p[:k + 1], tol)[:-1], thin(p[k:], tol)])
def runs(S, on, side):
    """streets with poles as long lines, the poles always on their left: pieces that follow each other with the same name, side and width become one"""
    left, ends = {}, collections.defaultdict(list)
    for i in np.where(on)[0]: g = S.L[i][4]; left[i] = g if side[i] > 0 else g[::-1]
    key = lambda q, i: (round(q[0]), round(q[1]), int(S.name[i])); first = {}
    for i, g in left.items(): ends[key(g[0], i)].append(i)
    out, used = [], set(); into = collections.Counter(key(g[-1], i) for i, g in left.items())
    for start in sorted(left, key=lambda i: into[key(left[i][0], i)] > 0):
        if start in used: continue
        g, i = [left[start]], start; used.add(i)
        while True:
            j = next((j for j in ends[key(left[i][-1], i)] if j not in used and abs(S.w[j] - S.w[i]) < 2.5), None)
            if j is None: break
            used.add(j); g.append(left[j][1:]); i = j
        out.append((float(np.median([S.w[start], S.w[i]])), thin(np.concatenate(g))))
    return out
def write(R, f=OUT):
    """gzip of: 'WP1 ', number of lines (u32); then for all lines together: number of points, width of the road in half metres (0: not known); then the points in half metres, each as the way from the one before (the first from the first of the line before).
    All numbers in the order they are read, 7 bits to a byte, the lowest first, and signed ones folded (0, -1, 1, -2 ...). In the frame of src/geo.js."""
    R = sorted(R, key=lambda r: (int(r[1][0][0] // 1500), int(r[1][0][1] // 300), r[1][0][0])); b = bytearray()
    def num_(v):
        while v > 127: b.append(v & 127 | 128); v >>= 7
        b.append(v)
    for w, p in R: num_(len(p))
    for w, p in R: num_(int(round(w * 2)) if 4 < w < 40 else 0)
    at = np.zeros(2, int)
    for w, p in R:
        for k, q in enumerate(np.round(p * 2).astype(int)):
            for v in q - at: num_(int(v * 2 if v >= 0 else -v * 2 - 1))
            at = q
        at = np.round(p[0] * 2).astype(int)
    import gzip; d = b'WP1 ' + struct.pack('<I', len(R)) + bytes(b); g = gzip.compress(d, 9, mtime=0)
    if os.path.islink(f): os.unlink(f)   # never through a link into somebody else's copy
    open(f, 'wb').write(g); log(f, len(R), 'lines', sum(len(p) for _, p in R), 'points', len(g), 'bytes')
def main():
    S, E, H = all_known(); left = way(S)[1]; p = chances(S, E, H); s, sure = sides(S, E, left); on = ((p > .5) | (posts(S, E)[0] > 0) & (posts(S, E)[1] < 5)) & (S.boro > 1); km = S.len / 1000
    for b, t in ((2, 'Bronx'), (3, 'Brooklyn'), (4, 'Queens'), (5, 'Staten Island')): m = S.boro == b; print(f'{t}: poles on {(km * on)[m].sum():.0f} of {km[m].sum():.0f} km, expected {(km * p)[m].sum():.0f}; the side is known on {(km * (on & sure))[m].sum() / (km * on)[m].sum():.2f}')
    write(runs(S, on, s))
if __name__ == '__main__': check() if sys.argv[1:] == ['check'] else main()
