#!/usr/bin/env python3
"""The quarters of the city for the line under the street name while walking: areas from NYC Open Data (DCP, 2020 Neighborhood Tabulation Areas), names of the smaller
quarters inside them from public/data/places.json -> public/data/areas.json: [[[name, x, y], ...], [ring, ...]] per area; rings are steps in metres of the local frame."""
import json, math, os, re, urllib.request
from shapely.geometry import shape, Point, Polygon
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = 40075016.68557849; K = 1 / (R * math.cos(math.radians(40.74)))
mx = lambda lng: (180 + lng) / 360
my = lambda lat: (180 - (180 / math.pi) * math.log(math.tan(math.pi / 4 + lat * math.pi / 360))) / 360
local = lambda lng, lat: ((mx(lng) + 73.98 / 360 - .5) / K, -(my(lat) - my(40.74)) / K)
# what nobody calls the place where he lives: boards, estates, tiny squares, parts of a street
NOT = re.compile(r'Community (Board|District)|Historic|Plaza|Triangle|Monument|Houses|Station$|Flower District|Diamond District|Duffy|Greeley|Beastie|Foley|Albee|Fowler|Pritchard|Weusi|Clemente|Rose Hill|Whitehall|Five Points|(University|Washington Square) Village|Chelsea District|^(Manhattan|Brooklyn|Queens|The Bronx|South Bronx|Lower Manhattan)$|^The |Junction|Hamilton Park|Clinton$|Manor$|Palmer|By The Sea|Grand Army|Veterans|^Bedford$|^Sutton$|^West Brighton$')
MORE = [('Times Square', -73.9855, 40.7575), ('Rockefeller Center', -73.9787, 40.7587), ('Union Square', -73.9905, 40.7359), ('Hudson Yards', -74.0010, 40.7537), ('Sutton Place', -73.9620, 40.7575), ('Downtown Flushing', -73.8301, 40.7596)]
ISLES = [('The Battery', -74.0160, 40.7033), ('Governors Island', -74.0168, 40.6895), ('Ellis Island', -74.0396, 40.6995), ('Liberty Island', -74.0445, 40.6892)]
CLEAN = {'Harlem (South)': 'Harlem', 'Harlem (North)': 'Harlem', 'Flushing-Willets Point': 'Flushing', 'Midtown-Times Square': 'Midtown'}
def get():
    u = 'https://data.cityofnewyork.us/resource/9nt8-h7nd.geojson?$limit=400'
    with urllib.request.urlopen(u, timeout=120) as r: return json.load(r)['features']
def main():
    hoods = [(p[0], *local(p[2], p[3])) for p in json.load(open(ROOT + '/public/data/places.json')) if p[1] == 'neighborhood' and (not NOT.search(p[0]) or p[0] == 'Richmond Hill')] + [(n, *local(a, b)) for n, a, b in MORE]
    out = []
    for f in get():
        name = f['properties']['ntaname']; g = shape(f['geometry']); L = [[local(*q) for q in p.exterior.coords] for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g])]; rings = []
        for l in L:
            p = Polygon(l).simplify(14)
            if p.area < 15000 or p.geom_type != 'Polygon': continue
            q = [(round(x), round(y)) for x, y in p.exterior.coords][:-1]; r = [*q[0]]
            for a, b in zip(q, q[1:]): r += [b[0] - a[0], b[1] - a[1]]
            rings.append(r)
        if not rings: continue
        whole = [Polygon(l) for l in L]; inside = [[n, *map(round, local(a, b))] for n, a, b in ISLES] if 'Ellis' in name else [] if f['properties']['ntatype'] != '0' else [[n, round(x), round(y)] for n, x, y in hoods if any(p.contains(Point(x, y)) for p in whole)]
        c = max(whole, key=lambda p: p.area).representative_point(); own = CLEAN.get(name) or re.sub(r' \(.*?\)', '', name if f['properties']['ntatype'] != '0' else name.split('-')[0])
        out.append([inside or [[own, round(c.x), round(c.y)]], rings])
    f = ROOT + '/public/data/areas.json'; json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out), 'areas', os.path.getsize(f) // 1024, 'KB')
if __name__ == '__main__': main()
