#!/usr/bin/env python3
"""Adds the MTA's own station facts to public/data/subway.json: direction signs, borough, step-free access, structure.
Source: "MTA Subway Stations", data.ny.gov/d/39hk-dx4f. Run after build_subway.py."""
import json, os, urllib.request
F = os.path.join(os.path.dirname(__file__), '..', 'public', 'data', 'subway.json')
rows = json.load(urllib.request.urlopen('https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000', timeout=60))
B = {'M': 'Manhattan', 'Bk': 'Brooklyn', 'Q': 'Queens', 'Bx': 'The Bronx', 'SI': 'Staten Island'}
T = {'Subway': 'u', 'Elevated': 'e', 'Viaduct': 'e', 'Open Cut': 'o', 'At Grade': 'o', 'Embankment': 'o'}
d = json.load(open(F)); n = 0
for r in rows:
    s = d['stops'].get(r['gtfs_stop_id'])
    if not s: continue
    n += 1
    dl = {k: r.get(v, '').strip() for k, v in (('N', 'north_direction_label'), ('S', 'south_direction_label'))}
    s['dl'] = {k: v for k, v in dl.items() if v and v.lower() not in ('last stop', 'nan')}
    s['b'] = B.get(r['borough'], ''); s['ada'] = int(r['ada']); s['st'] = T.get(r['structure'], 'u')
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)
print(n, 'stations of', len(d['stops']))
