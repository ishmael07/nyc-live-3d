"""Courts of the parks: sport, place, direction of the long side, length and width, and what they are made of. Only those whose lines and things we draw."""
import collections, json, math
import numpy as np, shapely
from .common import read, shape
KIND = dict(BKB=0, TNS=1, HDB=2, PKB=3, VLB=4)
def courts(log=print):
    out = []
    for r in read('courts'):
        k = KIND.get(r.get('primary_sport')); g = r.get('multipolygon')
        if k is None or not g or r.get('featurestatus') != 'Active': continue
        for p in shapely.get_parts(shape(g)):
            if p.area < 25: continue
            q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(p)); a, b = q[1] - q[0], q[2] - q[1]; la, lb = np.hypot(*a), np.hypot(*b); u = a if la >= lb else b; c = q[:4].mean(0)
            out.append((c[0], c[1], round(math.degrees(math.atan2(u[1], u[0])) * 10) % 3600, round(max(la, lb) * 10), round(min(la, lb) * 10), k, {'Asphalt': 0, 'Concrete': 1, 'Hard Top': 0}.get(r.get('surface_type'), 2 if 'Synth' in (r.get('surface_type') or '') or r.get('surface_type') in ('Rubber', 'Mondo') else 3 if r.get('surface_type') in ('Sand', 'Natural', 'Clay') else 0)))
    log(f'{len(out)} courts: {collections.Counter(o[5] for o in out)}'); return out
