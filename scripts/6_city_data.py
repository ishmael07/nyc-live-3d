#!/usr/bin/env python3
"""NYC map pipeline, step 6: the city's own records, from data.cityofnewyork.us (NYC Open Data, free to use), into .cache/nyc/<name>.jsonl.gz

Pages of rows are kept as they come, so a stopped download goes on where it left off.  Usage: 6_city_data.py [name ...]
"""
import gzip, json, os, sys, time, urllib.parse, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.cache', 'nyc'); HOST = 'https://data.cityofnewyork.us/resource/'
# name: (dataset, columns or None for all, filter, rows per page)
SETS = {
    'footprints': ('5zhs-2jue', 'the_geom,bin,base_bbl,mappluto_bbl,construction_year,feature_code,height_roof,ground_elevation', None, 20000),
    'pluto': ('64uk-42ks', 'bbl,borough,landuse,bldgclass,ownertype,numbldgs,numfloors,unitsres,unitstotal,lotfront,lotdepth,bldgfront,bldgdepth,yearbuilt,yearalter1,yearalter2,histdist,landmark,retailarea,officearea,comarea,garagearea,address,latitude,longitude', None, 50000),
    'landmarks': ('gpmc-yuvp', None, None, 10000),
    'facades': ('xubg-57si', None, None, 20000),
    'grade': ('bsin-59hv', None, None, 50000),
    'shops': ('92iy-9c3n', None, None, 50000),
    'food': ('43nn-pn8j', 'camis,dba,building,street,zipcode,cuisine_description,latitude,longitude,bin,bbl', None, 50000),
    'tanks': ('gjm4-k24g', None, None, 50000),
    'cooling': ('x748-37q7', None, None, 20000),
    'sidewalk': ('52n9-sdep', None, None, 5000),
    'roadbed': ('i36f-5ih7', None, None, 5000),
    'median': ('ees7-4ufv', None, None, 10000),
    'curb': ('5xvt-8cbk', 'the_geom', None, 10000),
    'centerline': ('inkn-q76z', None, None, 20000),
    'signs': ('qt6m-xctn', None, "record_type='Current'", 50000),
    'hydrants': ('5bgh-vtsn', None, None, 50000),
    'basins': ('2w2g-fk3i', None, None, 50000),
    'ramps': ('ufzp-rrqu', None, None, 50000),
    'meters': ('693u-uax6', None, None, 50000),
    'racks': ('592z-n7dk', None, None, 50000),
    'baskets': ('8znf-7b2c', None, None, 50000),
    'kiosks': ('s4kf-3yrf', None, None, 50000),
    'newsstands': ('w9zq-xm8b', None, None, 50000),
    'shelters': ('t4f2-8md7', None, None, 50000),
    'seats': ('esmy-s8q5', None, None, 50000),
    'alarms': ('v57i-gtxb', None, None, 50000),
    'transport': ('dwer-xbgx', None, None, 10000),
    'plaza': ('ue2e-9jm2', None, None, 10000),
    'bike': ('mzxg-pwib', None, "status='Current'", 20000),
    'buslanes': ('ycrg-ses3', None, None, 20000),
    'rating': ('6yyb-pb25', None, None, 50000),
    'sheds': ('rbx6-tga4', None, "work_type='Sidewalk Shed'", 50000),
    'height': ('9uxf-ng6q', 'the_geom,feat_code,elevation', 'feat_code=3000', 50000),
    'trees': ('hn5i-inap', 'objectid,dbh,tpstructure,tpcondition,genusspecies,location', None, 50000),
}
def get(url, tries=9):
    for k in range(tries):
        try:
            r = urllib.request.Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'open-data-download/1'})
            with urllib.request.urlopen(r, timeout=180) as f: d = f.read()
            d = gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d
            if '.json?' in url: json.loads(d)  # a server under load breaks off in the middle of an answer: asked again
            return d
        except Exception as e:
            print('   again:', str(e)[:120], flush=True); time.sleep(min(120, 3 * 2 ** k))
    raise SystemExit(f'gave up on {url[:120]}')
def fetch(name):
    ident, cols, where, page = SETS[name]; done = f'{OUT}/{name}.jsonl.gz'; tmp = f'{OUT}/{name}.pages'
    if os.path.exists(done): return print(name, 'is there'), None
    os.makedirs(tmp, exist_ok=True); i = 0; n = 0; t0 = time.time()
    while True:
        p = f'{tmp}/{i:05d}.gz'
        if os.path.exists(p): rows = json.loads(gzip.open(p).read())
        else:
            q = {'$limit': page, '$offset': i * page, '$order': ':id'}
            if cols: q['$select'] = cols
            if where: q['$where'] = where
            d = get(f'{HOST}{ident}.json?{urllib.parse.urlencode(q)}'); rows = json.loads(d)
            with open(p + '.t', 'wb') as f: f.write(gzip.compress(d, 5))
            os.replace(p + '.t', p); time.sleep(.3)
        n += len(rows); i += 1
        if i % 5 == 0: print(f'{name}: {n} rows, {time.time() - t0:.0f} s', flush=True)
        if len(rows) < page: break
    with gzip.open(done + '.t', 'wt', compresslevel=5) as f:
        for j in range(i):
            for r in json.loads(gzip.open(f'{tmp}/{j:05d}.gz').read()): f.write(json.dumps(r, separators=(',', ':')) + '\n')
    os.replace(done + '.t', done)
    for j in range(i): os.remove(f'{tmp}/{j:05d}.gz')
    os.rmdir(tmp); print(f'{name}: {n} rows, {os.path.getsize(done) / 1e6:.1f} MB', flush=True)
os.makedirs(OUT, exist_ok=True)
for name in sys.argv[1:] or SETS: fetch(name)
