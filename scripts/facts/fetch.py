#!/usr/bin/env python3
"""The short lists of the city behind the facts of the street (scripts/17_facts.py) and of the comparison (scripts/truth.py), from NYC Open Data and data.ny.gov, into .cache/facts/<name>.json.gz

Every page is kept as it comes, so a stopped download goes on where it left off. Only the columns that are needed; the repair log of the traffic lights is asked for as sums per crossing.
Usage: python3 scripts/facts/fetch.py [name ...]      MAXAGE=30 fetches lists again that are older than so many days."""
import gzip, json, os, sys, time, urllib.parse, urllib.request
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.environ.get('FACTS', os.path.join(ROOT, '.cache', 'facts')); CITY, STATE = 'data.cityofnewyork.us', 'data.ny.gov'
def log(where): return dict(select='latitude,longitude,intersection_street_1 as a,intersection_street_2 as b,count(*) as n,max(created_date) as d', where=where + ' and latitude is not null', group='latitude,longitude,intersection_street_1,intersection_street_2', order='latitude,longitude,intersection_street_1,intersection_street_2')
LIGHT = "complaint_type='Traffic Signal Condition'"
# name: (host, dataset, query, rows per page)
SETS = {
    'walk-first': (CITY, 'xc4v-ntf4', dict(select='main_street as a,cross_stree as b,lat,long'), 20000),          # pedestrians get their sign some seconds before the cars
    'button': (CITY, 'de3m-c5p4', dict(select='location,the_geom'), 20000),                                       # talking push buttons
    'bus-first': (CITY, 'ps5m-zmfg', dict(select='main_street as a,cross_street as b,latitude as lat,longitude as long'), 20000),
    'bus-jump': (CITY, '9tj3-ecrv', dict(select='main_street as a,cross_street as b,latitude as lat,longitude as long'), 5000),
    'all-walk': (CITY, '8kuj-2n3u', dict(select='main_stree as a,cross_stre as b,the_geom'), 5000),               # all cars wait while people cross
    'log-light': (CITY, 'erm2-nwe9', log(LIGHT + " and descriptor in('Controller','Controller Cabinet','LED Lense','Pedestrian Signal','Ped Multiple Lamps','Ped Lamp','LED Pedestrian Unit','Vehicle Signal','Veh Signal Head','Veh Signal Lamp','Veh Signal Lens','Veh Signal Visor','Veh Sgnl Mult Lamps','Mast Arm','APS')"), 20000),
    'log-bike': (CITY, 'erm2-nwe9', log(LIGHT + " and descriptor='Bike Signal'"), 20000),
    'log-arm': (CITY, 'erm2-nwe9', log(LIGHT + " and descriptor='Mast Arm'"), 20000),
    'log-stop': (CITY, 'erm2-nwe9', log("complaint_type in('Street Sign - Damaged','Street Sign - Dangling','Street Sign - Missing') and descriptor='Stop'"), 20000),
    'studies': (CITY, 'w76s-c5u4', dict(select='requesttype,statusdescription,statusdate,borough,mainstreet,crossstreet1,crossstreet2,midblock,removal', where="statusdescription in('Signal Approval','A/W Approval','T/S Exists','A/W Exists','Conditional Signal Appoval','APS Installed','LPI Approval','L/T Approval')"), 20000),
    'humps': (CITY, 'jknp-skuy', dict(select='the_geom,on_street,from_stree,to_street,humps,date_insta'), 10000),
    'raised': (CITY, 'uh2s-ftgh', dict(), 5000), 'enhanced': (CITY, '6ax4-q5k4', dict(select='lat,long,date_imple'), 5000), 'turns': (CITY, 'sm2x-35i7', dict(select='lat,long,treatment_,completion'), 5000),
    'plazas': (CITY, 'k5k6-6jex', dict(), 1000), 'gardens': (CITY, 'df32-vzax', dict(select='the_geom,asset_type,status_gro,asset_leng,asset_widt,tree_commo,row_onsite', where="status_gro='Constructed'"), 20000),
    'dining': (CITY, 'fpeh-f7ci', dict(select='assumed_name_s,street,license_type,license_status,license_expiration_date,bin,bbl,latitude,longitude'), 10000),
    'courts': (CITY, 'qnem-b8re', dict(select='system,primary_sport,surface_type,featurestatus,field_lighted,basketball,tennis,handball,volleyball,pickleball,multipolygon', where="featurestatus='Active'"), 2000),
    'newer': (CITY, 'br6q-ssj3', dict(select='the_geom,job_type,job_status,compltyear,datecomplt,datepermit,bin,bbl,boro,addressnum,addressst,floorsinit,floorsprop,bldg_class,occ_prop,classaprop,hotelprop,residflag', where="job_type in('New Building','Demolition','Alteration') and (compltyear>='2015' or job_status like '%Permitted%') and (job_type!='Alteration' or floorsprop>floorsinit)"), 25000),
    'doors': (CITY, 'uf93-f8nk', dict(select='the_geom,bin,house_number,full_street_name'), 50000),
    'entrances': (STATE, 'i9wp-a4ja', dict(select='stop_name,gtfs_stop_id,daytime_routes,entrance_type,entry_allowed,exit_allowed,entrance_latitude,entrance_longitude'), 5000),
}
def get(url, tries=9):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'open-data-download/1'}), timeout=170) as f: d = f.read()
            d = gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d
            if '.json?' in url: json.loads(d)  # a server under load breaks off in the middle of an answer: asked again
            return d
        except urllib.error.HTTPError as e:
            if e.code == 400: raise SystemExit(f'{url[:160]}\n{e.read()[:400]}')
            print('   again:', e.code, flush=True); time.sleep(min(120, 3 * 2 ** k))
        except Exception as e: print('   again:', str(e)[:120], flush=True); time.sleep(min(120, 3 * 2 ** k))
    raise SystemExit(f'gave up on {url[:160]}')
def fetch(name):
    host, ident, q, page = SETS[name]; done = f'{OUT}/{name}.json.gz'; old = float(os.environ.get('MAXAGE', 1e9)) * 86400
    if os.path.exists(done) and time.time() - os.path.getmtime(done) < old: return
    rows, i = [], 0
    while True:
        part = f'{OUT}/{name}.{i:03d}'
        if os.path.exists(part): r = json.loads(gzip.open(part).read())
        else:
            r = json.loads(get(f'https://{host}/resource/{ident}.json?' + urllib.parse.urlencode({'$order': ':id', **{'$' + k: v for k, v in q.items()}, '$limit': page, '$offset': i * page})))
            with gzip.open(part + '.t', 'wt', compresslevel=5) as f: json.dump(r, f, separators=(',', ':'))
            os.replace(part + '.t', part); time.sleep(.3)
        rows += r; i += 1
        if len(r) < page: break
    with gzip.open(done + '.t', 'wt', compresslevel=6) as f: json.dump(rows, f, separators=(',', ':'))
    os.replace(done + '.t', done)
    for k in range(i): os.remove(f'{OUT}/{name}.{k:03d}')
    print(f'{name}: {len(rows)} rows, {os.path.getsize(done) / 1e6:.2f} MB', flush=True)
def read(name): return json.loads(gzip.open(f'{OUT}/{name}.json.gz').read())
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name in sys.argv[1:] or SETS: fetch(name)
