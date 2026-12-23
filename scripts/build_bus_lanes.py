#!/usr/bin/env python3
"""Where in the street a bus drives: for every route shape, the distance (decimetres, to the right of the drawn line) of the
lane the bus uses, one value per 25 m. Uses the measured street widths and one-way flags of 2_basemap.py.
  in : .cache/tmp/basemap.geojsonl, public/data/bus/*.json      out: public/data/bus/*.json (key r, delta coded)
"""
import json, glob, math, os, sys
import numpy as np, shapely
from shapely import STRtree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); STEP = 25
KX, KY = 111320 * math.cos(math.radians(40.74)), 111132.0
DRIVE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'}
A, B, W, O = [], [], [], []
for l in open(ROOT + '/.cache/tmp/basemap.geojsonl'):
    if '"layer":"road"' not in l[:80]: continue
    f = json.loads(l); p = f['properties']
    if p.get('c') not in DRIVE: continue
    g = f['geometry']
    for c in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']):
        c = np.asarray(c, float)[:, :2] * [KX, KY]
        for i in range(len(c) - 1): A.append(c[i]); B.append(c[i + 1]); W.append(p['w']); O.append(bool(p.get('one')))
A, B, W, O = np.array(A), np.array(B), np.array(W), np.array(O); D = B - A; L = np.hypot(*D.T); ok = L > .3; A, B, W, O, D, L = A[ok], B[ok], W[ok], O[ok], D[ok], L[ok]; D = D / L[:, None]
tree = STRtree(shapely.linestrings(np.stack([A, B], 1))); print(len(A), 'road pieces', flush=True)
def lanes(p):
    c = np.cumsum(np.array(p, float).reshape(-1, 2), 0) / 1e5 * [KX, KY]; g = shapely.linestrings(c); n = max(2, int(g.length // STEP) + 2)
    s = np.minimum(np.arange(n) * STEP, g.length); P = shapely.get_coordinates(shapely.line_interpolate_point(g, s)); Q = shapely.get_coordinates(shapely.line_interpolate_point(g, np.minimum(s + 3, g.length))) - shapely.get_coordinates(shapely.line_interpolate_point(g, np.maximum(s - 3, 0)))
    Q /= np.maximum(np.hypot(*Q.T), 1e-6)[:, None]; i, j = tree.query(shapely.points(P), predicate='dwithin', distance=22)
    par = np.sum(Q[i] * D[j], 1); k = (np.abs(par) > .92) & ~(O[j] & (par < 0)); i, j, par = i[k], j[k], par[k]
    v = P[i] - A[j]; u = np.clip(np.sum(v * D[j], 1), 0, L[j]); d = np.hypot(*(v - D[j] * u[:, None]).T); r = np.full(n, np.nan)
    o = np.lexsort((d, i)); i, j, d, par = i[o], j[o], d[o], par[o]; f = np.r_[True, i[1:] != i[:-1]] if len(i) else np.zeros(0, bool); i, j, par = i[f], j[f], par[f]
    if len(i):
        v = P[i] - A[j]; q = Q[i]; lat = v[:, 0] * q[:, 1] - v[:, 1] * q[:, 0]  # how far right of the street's middle the drawn line lies
        w = W[j]; want = np.where(O[j], np.where(w > 9.5, w / 2 - 4.0, 0), np.where(w > 11, w / 2 - 4.0, np.where(w > 9.3, 1.45, np.maximum(1.45, w / 4))))  # next to the parked cars
        r[i] = np.clip(want - lat, -9, 14)
    m = np.isfinite(r); r = np.interp(np.arange(n), np.flatnonzero(m), r[m]) if m.any() else np.full(n, 3.0)
    r = np.pad(r, 3, 'edge'); r = np.median(np.stack([r[k:k + n + 2] for k in range(5)]), 0); r = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
    return np.round(r * 10).astype(int), m.mean()
tot = 0; hit = []; al = []
for f in sorted(glob.glob(ROOT + '/public/data/bus/*.json')):
    d = json.load(open(f))
    for q in d: r, h = lanes(q['p']); hit.append(h); al.append(r); q['r'] = [int(r[0])] + np.diff(r).tolist()
    json.dump(d, open(f, 'w'), separators=(',', ':')); tot += os.path.getsize(f)
al = np.concatenate(al) / 10; print('matched', round(np.mean(hit), 3), 'offsets p5/25/50/75/95', np.percentile(al, [5, 25, 50, 75, 95]), 'total KB', tot // 1024)
