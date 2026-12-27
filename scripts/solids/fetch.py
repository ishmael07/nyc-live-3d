"""City lists that 6_city_data.py does not hold, into .cache/solids/: housing violations that name a fire escape, a few more lot columns.  Usage: python3 fetch.py"""
import collections, sys, urllib.parse, urllib.request, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
HOST = 'https://data.cityofnewyork.us/resource/'
SETS = {   # name: (dataset, columns, filter)
    'escapes': ('wvxf-dwi5', 'bin,novdescription', "novdescription like '%FIRE ESCAPE%'"),
    'lots': ('64uk-42ks', 'bbl,proxcode,lotarea,lottype,ext', None),
    'housing': ('64uk-42ks', 'bbl', "ownername like '%HOUSING AUTH%'"),      # which lots belong to the housing authority; owners' names are not kept
}
def get(url, tries=9):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'open-data-download/1'}), timeout=240) as f: d = f.read()
            d = gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d
            if '.json?' in url: json.loads(d)  # a server under load breaks off in the middle of an answer: asked again
            return d
        except Exception as e: log('   again:', str(e)[:120]); time.sleep(min(120, 3 * 2 ** k))
    raise SystemExit(f'gave up on {url[:100]}')
def fetch(name, page=50000):
    ident, cols, where = SETS[name]; done = f'{OWN}{name}.jsonl.gz'
    if os.path.exists(done): return
    os.makedirs(OWN, exist_ok=True); n = 0
    with gzip.open(done + '.t', 'wt', compresslevel=5) as f:
        while True:
            q = {'$limit': page, '$offset': n, '$order': ':id', '$select': cols, **({'$where': where} if where else {})}; L = json.loads(get(f'{HOST}{ident}.json?{urllib.parse.urlencode(q)}'))
            for r in L: f.write(json.dumps(r, separators=(',', ':')) + '\n')
            n += len(L); log(name, n)
            if len(L) < page: break
    os.replace(done + '.t', done)

# ------------------------------------------------------------------ the lists, joined to the footprints
SHORT = dict(WEST='W', EAST='E', NORTH='N', SOUTH='S', STREET='ST', AVENUE='AVE', AV='AVE', PLACE='PL', PLCE='PL', ROAD='RD', BOULEVARD='BLVD', DRIVE='DR', LANE='LN', SQUARE='SQ', PARKWAY='PKWY', TERRACE='TER', COURT='CT', HIGHWAY='HWY', EXPRESSWAY='EXPY', TURNPIKE='TPKE', PLAZA='PLZ', SAINT='ST', FORT='FT', MOUNT='MT', ALLEY='ALY', HEIGHTS='HTS')
SAME = {'AVE OF THE AMERICAS': '6 AVE', 'AVE OF AMERICAS': '6 AVE', '7 AVE S': '7 AVE', 'ADAM CLAYTON POWELL JR BLVD': '7 AVE', 'FREDERICK DOUGLASS BLVD': '8 AVE', 'PARK AVE S': 'PARK AVE', 'WASHINGTON SQ N': 'WASHINGTON SQ NORTH'}
def street(s):
    """one spelling for a street name, so that "WEST   4 STREET", "W 4TH ST" and "W 4 ST" agree"""
    s = re.sub(r"[.,']", '', (s or '').upper()); w = [re.sub(r'^(\d+)(ST|ND|RD|TH)$', r'\1', SHORT.get(q, q)) for q in s.split()]; s = ' '.join(w); return SAME.get(s, s)
def door(a):
    """house number and street of an address. Queens numbers "83-28" become 100000 + 8328"""
    m = re.match(r'\s*(\d+)(?:-(\d+))?[A-Z]?\s+(?:REAR\s+|GARAGE\s+|1/2\s+)?(.*)', (a or '').upper())
    if not m: return 0, ''
    n = int(m[1]); q = m[2]; return (100000 + n * 100 + int(q) if q and len(q) == 2 and n < 1000 else n if n < 100000 else 0), street(m[3])
NOISE = re.compile(r"\b(INC|LLC|L\.L\.C|CORP|CORPORATION|LTD|CO|INCORPORATED|NYC|NEW YORK|RESTAURANT GROUP)\b\.?")
ADULT = re.compile(r"GENTLEM[AE]N|CABARET|STRIP CLUB|FLASH ?DANCERS|HUSTLER|MUSEUM OF SEX|HOOTERS|PLATINUM DOLLS")  # not on the signs of this city
def shop_name(s):
    """a sign's words from an inspection record: no company form, no notes in brackets"""
    s = re.sub(r'\(.*?\)|\(.*$|#\s*\d+|@.*$| - .*$|\bSTORE \d+', ' ', (s or '').upper().replace('&AMP;', '&').replace('`', "'")); s = re.sub(r'\s+', ' ', re.sub(r'[^A-Z0-9&\'./+!\- \u00c0-\u00ff]', ' ', NOISE.sub(' ', s))).strip(" ,.-/&'")
    if len(s) > 24:
        s = re.sub(r'\b(RESTAURANT|AND|THE|OF)\b', lambda m: '&' if m[0] == 'AND' else '', s); s = re.sub(r'\s+', ' ', s).strip(" ,.-/&'")
        if len(s) > 24: s = s[:25].rsplit(' ', 1)[0].strip(" ,.-/&'")[:24]
    return s if len(s) > 1 else ''
def lists():
    """what the lists say per building number: small dictionaries"""
    L = {}; f = lambda r, *k: tuple((r.get(q) or '') if (r.get(q) or '0') != '0' else '' for q in k)
    lm = {}
    for r in rows('landmarks'):
        b = ident(r.get('bin'))
        if b: lm.setdefault(b, (int(num(r.get('date_low'))), *f(r, 'style_prim', 'mat_prim', 'mat_sec', 'mat_third', 'mat_four', 'build_type', 'use_orig'), r.get('altered') == '1', ident(r.get('bbl'))))
    L['landmark'] = lm; T = collections.defaultdict(dict)
    for r in rows('facades'):
        t = ' ; '.join(r.get(k) or '' for k in ('exterior_wall_type_s_', 'exterior_wall_type_other_description', 'exterior_wall_material_s_', 'exterior_wall_material_other_description')).upper()
        if t.strip(' ;'): T[ident(r.get('bin'))][t] = 1
    L['filing'] = {b: ' ; '.join(t) for b, t in T.items() if b}; S = collections.defaultdict(lambda: collections.defaultdict(dict))
    for r in rows('shops'):
        if r.get('bin') and r.get('reporting_year') in ('2024', '2025'): S[ident(r['bin'])][r['reporting_year']][(r.get('property_number'), r.get('property_street'), r.get('unit'), len(S[ident(r['bin'])][r['reporting_year']]) if not r.get('unit') else 0)] = r.get('vacant_on_12_31') == 'YES'
    L['shops'] = {b: (len(v), sum(v.values())) for b, y in S.items() for v in [y.get('2025') or y['2024']]}; N_ = collections.defaultdict(dict)
    for r in rows('food'):
        n = '' if ADULT.search((r.get('dba') or '').upper()) else shop_name(r.get('dba'))
        if n and r.get('bin'): N_[ident(r['bin'])].setdefault(n, int(num(r.get('camis'))))
    L['food'] = {b: sorted(v, key=lambda n: -v[n]) for b, v in N_.items() if b % 1000000}; K = collections.defaultdict(dict)
    for r in rows('tanks'):
        if r.get('tank_num') not in (None, '0'): K[ident(r.get('bin'))].setdefault(r.get('reporting_year') or '', set()).add(r['tank_num'])
    L['tanks'] = {b: len(v[max(v)]) for b, v in K.items() if b and max(v) >= '2021'}; E = collections.Counter()
    for r in rows('escapes', True):
        t = r.get('novdescription') or ''
        if not r.get('bin') or 'FIRE ESCAPE' not in t: continue
        a = re.sub(r'REAR OF THE FRONT|FRONT (OF|AND) ', '', t); s = (1 if re.search(r'(BUILDING|BLDG|STREET) FRONT|FRONT FIRE ESCAPE|FIRE ESCAPE AT (THE )?FRONT|AT FRONT', a) else 0) | (2 if re.search(r'REAR FIRE ESCAPE|FIRE ESCAPE AT (THE )?REAR|AT (THE )?(BUILDING )?REAR|BUILDING REAR', a) else 0); E[ident(r['bin'])] |= s or 4
    L['escape'] = dict(E); L['housing'] = {ident(r['bbl']) for r in rows('housing', True)}; W = collections.defaultdict(list)
    for r in rows('cooling'):
        if r.get('bin') and r.get('the_geom'):
            c = loc(np.array(r['the_geom']['coordinates'][0][0], float)[:, :2]); b = shapely.get_coordinates(shapely.minimum_rotated_rectangle(shapely.Polygon(c)))[:4]
            if len(b) == 4: W[ident(r['bin'])].append((*b.mean(0).round(2), round(float(np.hypot(*(b[1] - b[0]))), 2), round(float(np.hypot(*(b[2] - b[1]))), 2), round(math.atan2(*(b[1] - b[0])[::-1]), 3)))
    L['cooling'] = dict(W); return L
LOT = [('cls', 'S2'), ('nb', 'i2'), ('nf', 'f4'), ('ur', 'i4'), ('ut', 'i4'), ('bf', 'f4'), ('lf', 'f4'), ('yb', 'i2'), ('ya', 'i2'), ('ret', 'i4'), ('off', 'i4'), ('com', 'i4'), ('lot', 'i4'), ('prox', 'i1'), ('hd', 'i2'), ('lm', '?'), ('ha', '?'), ('no', 'i4'), ('st', 'i4')]
FEET = [('ok', '?'), ('grade', 'f4'), ('floor', 'f4'), ('seen', '?'), ('no', 'i4'), ('st', 'i4')]
def join(F):
    """lot record, surveyed door height and street number for every footprint: arrays in the order of the footprints"""
    ST = {'': 0}; HD = ['']; sid = lambda s: ST.setdefault(s, len(ST)); lots = {}; ext = {}; ha = {ident(r['bbl']) for r in rows('housing', True)}
    for r in rows('lots', True): ext[ident(r['bbl'])] = (int(num(r.get('lotarea'))), int(num(r.get('proxcode'))))
    HI = {'': 0}
    for r in rows('pluto'):
        b = ident(r['bbl']); no, st = door(r.get('address')); la, pc = ext.get(b, (0, 0)); hd = HI.setdefault(r.get('histdist') or '', len(HI)); q = lambda k: max(0, int(num(r.get(k)))); lots[b] = ((r.get('bldgclass') or '').encode(), min(30000, q('numbldgs')), num(r.get('numfloors')), q('unitsres'), q('unitstotal'), num(r.get('bldgfront')) * FT, num(r.get('lotfront')) * FT, q('yearbuilt'), max(q('yearalter1'), q('yearalter2')), q('retailarea'), q('officearea'), q('comarea'), la, pc, hd, bool(r.get('landmark')), b in ha, no, sid(st))
    k = np.fromiter(lots, 'i8', len(lots)); v = np.array(list(lots.values()), LOT); o = np.argsort(k); k, v = k[o], v[o]; del lots, ext; q = np.asarray(F.b['bbl']); i = np.clip(np.searchsorted(k, q), 0, len(k) - 1); L = v[i]; L[k[i] != q] = np.zeros((), LOT); log('lots joined', float((k[i] == q).mean()))
    G = {}
    for r in rows('grade'): no, st = door(r.get('address')); G[ident(r.get('bin'))] = (True, num(r.get('z_grade')) * FT, num(r.get('z_floor')) * FT, 'Successfully' in (r.get('notes1') or ''), no, sid(st))
    k = np.fromiter(G, 'i8', len(G)); v = np.array(list(G.values()), FEET); o = np.argsort(k); k, v = k[o], v[o]; q = np.asarray(F.b['bin'], 'i8'); i = np.clip(np.searchsorted(k, q), 0, len(k) - 1); E = v[i]; E[(k[i] != q) | (q % 1000000 == 0)] = np.zeros((), FEET); log('doors joined', float(E['ok'].mean()))
    W, A = [], []
    for r in rows('centerline'):
        if r.get('rw_type') in ('1', '7', '10', '5') and r.get('the_geom'):
            W.append(json.dumps(r['the_geom'])); A.append(sid(street(r.get('full_street_name') or r.get('stname_label'))))
    g = shapely.transform(shapely.force_2d(shapely.from_geojson(W)), loc); log('centre lines', len(g)); return dict(lot=L, door=E, ways=shapely.to_wkb(g), wayst=np.array(A), districts=list(HI), streets=list(ST))
# what the assessor's office writes down about a lot: outer wall, style, frame or masonry (survey.py), and the garage of the city's lot list
WALLS = {'Brick/Masonary': 1, 'Aluminum/Vinyl': 2, 'Composition': 3, 'Combination': 4, 'Stucco': 5, 'Wood': 6, 'Expensive Wood': 6, 'Artificial MS': 7, 'Expensive Mas': 8}
STYLES = {'Old Style': 1, 'Row': 2, 'Conventional': 3, 'Cape Cod': 4, 'Brownstone': 5, 'Ranch': 6, 'Colonial': 7, 'High Ranch': 8, 'Split-Level': 9, 'Bungalow': 10, 'Town House': 11, 'Tudor': 12}
FRAMES = {'Frame': 1, 'Wood': 1, 'Brick': 2, 'C Blck + Brick': 2, 'Masonry': 2, 'Stone': 2, 'Cinder Block': 2, 'Reinfor Conc': 3, 'Fireprof Steel': 3, 'Non-Firprof St': 3, 'Fireproof Unsp': 3}
OFFICE = [('wall', 'i1'), ('style', 'i1'), ('frame', 'i1'), ('yb', 'i2'), ('garage', '?')]
def office():
    """lot number -> OFFICE: (sorted numbers, records)"""
    ext = {ident(r['bbl']) for r in rows('lots', True) if r.get('ext') in ('G', 'EG')}; g = iter(rows('tax', True)); k = {n: i for i, n in enumerate(next(g))}; T = {}
    for r in g:
        if r[0].isdigit(): f = lambda n: r[k[n]] or ''; T[int(r[0])] = (WALLS.get(f('EXTERIOR_WALL'), 0), STYLES.get(f('STYLE'), 0), FRAMES.get(f('CONSTRUCTION_TYPE'), 0), max(0, min(2100, int(num(f('YRBUILT'))))), int(r[0]) in ext)
    for b in ext - set(T): T[b] = (0, 0, 0, 0, True)
    b = np.fromiter(T, 'i8', len(T)); v = np.array(list(T.values()), OFFICE); o = np.argsort(b); log('lots of the assessor', len(b)); return b[o], v[o]
def of_lot(O, bbl): q = np.asarray(bbl, 'i8'); i = np.clip(np.searchsorted(O[0], q), 0, len(O[0]) - 1); v = O[1][i]; v[O[0][i] != q] = np.zeros((), OFFICE); return v
def tanks():
    """water tanks as the city drew them from the air in 2022: building number -> (x, y, diameter, foot, top above the sea)"""
    T = collections.defaultdict(list)
    for r in rows('tanks', True):
        c = loc(np.array(r['ring'], float)[:, :2]) + DATUM; m = (c.min(0) + c.max(0)) / 2; T[ident(r.get('BIN'))].append((*m.round(2).tolist(), round(float((c.max(0) - c.min(0)).mean()), 2), round(num(r['BASE_ELEVATION']) * FT, 2), round(num(r['TOP_ELEVATION']) * FT, 2)))
    return dict(T)
def surveyed(): return kept('join2', office, f'{OWN}tax.jsonl.gz', f'{OWN}lots.jsonl.gz'), kept('tanks2', tanks, f'{OWN}tanks.jsonl.gz')
def joined(F): s = [f'{IN}{n}.jsonl.gz' for n in ('pluto', 'grade', 'centerline')] + [f'{OWN}lots.jsonl.gz']; return kept('join1', lambda: join(F), *s)
def listed(): s = [f'{IN}{n}.jsonl.gz' for n in ('landmarks', 'facades', 'shops', 'food', 'tanks', 'cooling')] + [f'{OWN}escapes.jsonl.gz']; return kept('lists1', lists, *s)
if __name__ == '__main__':
    for k in sys.argv[1:] or SETS: fetch(k)
    F = footprints(); joined(F); listed(); surveyed(); log('ready')
