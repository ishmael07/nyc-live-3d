"""What New Yorkers have registered: the makes, bodies, paints and ages of the private cars of the five boroughs and of ten neighbourhoods -> src/walk/cars/registry.js.
    pyv/bin/python scripts/cars/registry.py [folder for the raw answers, else a temporary one]
Source: New York State Department of Motor Vehicles, "Vehicle, Snowmobile, and Boat Registrations", data.ny.gov w4pv-hbkt. Only counts are asked for, no single car."""
import collections as C, json, os, sys, tempfile, time, urllib.parse, urllib.request
SITE, SET = 'https://data.ny.gov', 'w4pv-hbkt'
FIVE = "record_type='VEH' and county in('NEW YORK','KINGS','QUEENS','BRONX','RICHMOND')"
OWN, HIRED = f"{FIVE} and registration_class in('PAS','SRF','ORG','SPO','MED')", f"{FIVE} and registration_class in('OMT','OMS')"  # private plates of all sorts; plates of taxis and of cars one calls
COUNTY = {'NEW YORK': 'manhattan', 'KINGS': 'brooklyn', 'QUEENS': 'queens', 'BRONX': 'bronx', 'RICHMOND': 'statenisland'}
AREA = {'uppereast': '10021 10028 10065 10075 10128 10162', 'upperwest': '10023 10024 10025 10069', 'downtown': '10007 10012 10013 10014 10280 10282', 'uptown': '10026 10027 10029 10030 10031 10032 10033 10034 10035 10037 10039 10040',
        'williamsburg': '11211 11222 11249', 'brownstone': '11201 11215 11217 11231 11238', 'southshore': '11223 11224 11229 11235', 'flushing': '11354 11355 11357 11358 11360 11361 11364', 'foresthills': '11374 11375', 'riverdale': '10463 10471'}
COLUMNS = ['manhattan', 'uppereast', 'upperwest', 'downtown', 'uptown', 'brooklyn', 'williamsburg', 'brownstone', 'southshore', 'queens', 'flushing', 'foresthills', 'bronx', 'riverdale', 'statenisland']  # a borough: what is left of it without its neighbourhoods
BODY = {'SUBN': 'S', 'UTIL': 'S', '4DSD': 'D', 'SEDN': 'D', '2DSD': 'C', 'CONV': 'C', 'PICK': 'P', 'VAN': 'V'}  # SUBN: everything with a tail gate, from the small crossover to the minivan
SAME = {'CHEV': 'CHEVR', 'CHEVY': 'CHEVR', 'SPRIN': 'ME/BE', 'DATSU': 'NISSA'}
PAINT = {'GY': 0, 'LT GY': 0, 'DK GY': 0, 'BK': 1, 'LT BK': 1, 'WH': 2, 'BL': 3, 'DK BL': 3, 'LT BL': 3, 'RD': 4, 'DK RD': 4, 'MR': 4, 'DK MR': 4, 'GR': 5, 'DK GR': 5, 'LT GR': 5, 'TN': 6, 'BR': 6, 'GL': 6, 'LT TN': 6, 'LT BR': 6, 'DK BR': 6, 'LT GL': 6, 'OR': 7, 'YW': 7, 'PR': 7}  # grey is silver, too
AGES = [2008, 2014, 2019, 2023]
SUPER = {'LAMBO', 'FERRA', 'MCLAR', 'AS/MA', 'BENTL', 'RO/RO', 'LOTUS', 'MASER'}  # so few that they would fall below the line


def ask(folder, name, what, where):
    f = os.path.join(folder, name + '.json')
    if not os.path.exists(f):
        q = urllib.parse.urlencode({'$select': f'{what},count(*) as n', '$where': where, '$group': what, '$order': 'n desc', '$limit': 50000}); urllib.request.urlretrieve(f'{SITE}/resource/{SET}.json?{q}', f); time.sleep(3)
    return [(r, int(r['n'])) for r in json.load(open(f))]


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); meta = json.load(urllib.request.urlopen(f'{SITE}/api/views/{SET}.json')); date = time.strftime('%Y-%m-%d', time.gmtime(meta['rowsUpdatedAt']))
    zips = {z: a for a, L in AREA.items() for z in L.split()}; at = lambda r: zips.get((r.get('zip') or '')[:5]) or COUNTY[r['county']]; make = lambda r: SAME.get(r.get('make'), r.get('make') or '?')
    cars, all_, by, age, paint, hire, hpaint, cab = C.defaultdict(C.Counter), C.Counter(), C.Counter(), C.defaultdict(C.Counter), C.defaultdict(C.Counter), C.Counter(), C.Counter(), C.Counter()
    for r, n in ask(folder, 'zip', 'county,zip,make,body_type', OWN):
        b = BODY.get(r.get('body_type'))
        if b: k = f'{make(r)} {b}'; cars[k][at(r)] += n; all_[at(r)] += n; by[k] += n
    for r, n in ask(folder, 'year', 'county,zip,model_year', OWN):
        y = int(r.get('model_year') or 0)
        if 1900 < y < 2100: age[at(r)][sum(y >= a for a in AGES)] += n
    for r, n in ask(folder, 'colour', 'make,color', OWN):
        if r.get('color') in PAINT: paint[make(r)][PAINT[r['color']]] += n; paint['*'][PAINT[r['color']]] += n
    for r, n in ask(folder, 'hire', 'make,body_type,color', HIRED):
        if r.get('body_type') == 'TAXI': cab[make(r)] += n; continue
        b = BODY.get(r.get('body_type'))
        if b: hire[f'{make(r)} {b}'] += n
        if b and r.get('color') in PAINT: hpaint[PAINT[r['color']]] += n
    T, H = sum(by.values()), sum(hire.values()); rows = [k for k, n in by.most_common() if n > T * 4e-4 or n > 20 and (k.split()[0] in SUPER or k == 'TESLA P')]; makes = {k.split()[0] for k in rows}; pc = lambda c: [round(100 * c[i] / sum(c.values())) for i in range(8)]
    out = ['// Written by scripts/cars/registry.py. Not to be changed by hand. Source: New York State DMV, "Vehicle, Snowmobile, and Boat Registrations", data.ny.gov w4pv-hbkt: private cars registered in the five boroughs, only counts.', 'export default {',
           f'  date: {json.dumps(date)}, count: {T}, columns: {json.dumps(COLUMNS)},', f'  size: {json.dumps([all_[c] for c in COLUMNS])}, // private cars there',
           '  /** Make and body (S with a tail gate: crossovers, off-roaders, wagons, minivans; D four doors; C coupe or open; P pickup; V van): of 100000 private cars of each column. Rare ones are left out. */', '  cars: {']
    out += [f'    {json.dumps(k)}: {json.dumps([round(1e5 * cars[k][c] / all_[c]) for c in COLUMNS], separators=(",", ":"))},' for k in rows]
    out += ['  },', f'  /** Of a hundred: how many were built before {AGES[0]}, before {AGES[1]}, before {AGES[2]}, before {AGES[3]}, later. */', f'  age: {json.dumps([[round(100 * age[c][i] / sum(age[c].values())) for i in range(5)] for c in COLUMNS], separators=(",", ":"))},',
            '  /** Of a hundred of a make, * all of them: grey and silver, black, white, blue, red, green, brown and gold, loud ones. */', '  paint: {' + ', '.join(f'{json.dumps(m)}: {json.dumps(pc(paint[m]), separators=(",", ":"))}' for m in ['*'] + sorted(makes) if sum(paint[m].values()) > 40) + '},',
            '  /** Cars one calls (plates of the taxi commission, no yellow ones), of ten thousand, and their paint. */', '  hire: {' + ', '.join(f'{json.dumps(k)}: {round(1e4 * n / H)}' for k, n in hire.most_common() if n > H * .002) + '},', f'  black: {json.dumps(pc(hpaint), separators=(",", ":"))},',
            '  /** Those registered as yellow cabs, by make. */', f'  cab: {json.dumps(dict(cab.most_common(4)))},', '};', '']
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/walk/cars/registry.js'); open(f, 'w').write('\n'.join(out)); print(f'{T} cars of {date}, {len(rows)} rows, {os.path.getsize(f)} bytes')


main()
