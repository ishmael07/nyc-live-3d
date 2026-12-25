#!/usr/bin/env python3
"""Where the bike share stations stand: public/data/walk/docks.json.

The points of OpenStreetMap that carry the operator's own station number, as Overture Maps publishes them (theme base, type infrastructure, class bicycle_rental): place, name, number of docks. A browser that can reach the operator's
open feed gets today's stations and their bikes from there; this list is what everybody else sees. Before 2026-12 it was the city's list of inspections of March 2020 (5uei-swth, 873 stations, Manhattan and near by only).
Input: .cache/overture/infrastructure.parquet (1_download.py infrastructure). Usage: python3 scripts/12_docks.py"""
import json, math, os, re, sys
import pyarrow.parquet as pq, pyarrow.compute as pc, shapely
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = f'{ROOT}/.cache/overture/infrastructure.parquet'
T = pq.read_table(SRC, columns=['class', 'geometry', 'names', 'source_tags']); T = T.filter(pc.equal(T['class'], 'bicycle_rental')); out, seen, foreign = [], set(), 0
for g, n, t in zip(shapely.from_wkb(T['geometry'].to_pylist()), T['names'].to_pylist(), T['source_tags'].to_pylist()):
    t = dict(t or []); ref = t.get('ref:gbfs') or t.get('ref'); p = g if g.geom_type == 'Point' else g.centroid; name = re.sub(r'^Citi ?Bike\s*[-:]\s*', '', (n or {}).get('primary') or '').strip()
    if 'iti' not in (t.get('network') or t.get('brand') or '') or not name or not (p.x > -74.03 and 40.55 < p.y < 40.92): foreign += 1; continue   # west of the Hudson another city begins
    if ref in seen or any(math.hypot((p.x - o[1]) * 84400, (p.y - o[2]) * 111133) < 12 for o in out[-400:]): continue
    seen.add(ref); cap = re.match(r'\d+', t.get('capacity') or ''); out.append([name, round(p.x, 6), round(p.y, 6), None, int(cap[0]) if cap else 0])
out.sort(key=lambda q: (q[1], q[2])); keep = []
for q in out:
    if not any(math.hypot((q[1] - o[1]) * 84400, (q[2] - o[2]) * 111133) < 12 for o in keep[-60:]): keep.append(q)
json.dump(dict(note='name, lng, lat, null, number of docks (0: not known). Source: OpenStreetMap by way of Overture Maps', till=os.environ.get('TILL', '2026-12-16'), stations=keep), open(f'{ROOT}/public/data/walk/docks.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(T), 'rentals,', foreign, 'elsewhere or of others,', len(keep), 'stations,', sum(q[4] for q in keep), 'docks')
