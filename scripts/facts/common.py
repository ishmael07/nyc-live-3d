"""What all parts of scripts/17_facts.py share: the frame of the walk mode, names of streets, the centre lines and their crossings."""
import collections, gzip, json, math, os, pickle, re
import numpy as np, shapely
from scipy.spatial import cKDTree
from .fetch import OUT as FACTS, read
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); NYC = os.environ.get('NYC', f'{ROOT}/.cache/nyc') + '/'   # the large downloads of 6_city_data.py
R = 40075016.68557849; LNG0, LAT0 = -73.98, 40.74; MPM = 1 / (R * math.cos(math.radians(LAT0))); mx = lambda lng: (180 + np.asarray(lng, float)) / 360
my = lambda lat: (180 - 180 / math.pi * np.log(np.tan(math.pi / 4 + np.asarray(lat, float) * math.pi / 360))) / 360
OX, OY = float(mx(LNG0)), float(my(LAT0)); Z, N = 15, 2 ** 15; SIZE = 1 / N / MPM; DATUM = (.12, -.92)   # as in solids/common.py: the outlines of the houses are published that far off
def loc(c): c = np.asarray(c, float).reshape(-1, 2); return np.column_stack([(mx(c[:, 0]) - OX) / MPM, -(my(c[:, 1]) - OY) / MPM])
def tile(x, y): return math.floor((OX + x * MPM) * N), math.floor((OY - y * MPM) * N)
def corner(tx, ty): return (tx / N - OX) / MPM, -((ty + 1) / N - OY) / MPM
def num(v, d=0.):
    try: return float(v)
    except (TypeError, ValueError): return d
def rows(name):
    with gzip.open(f'{NYC}{name}.jsonl.gz', 'rt') as f:
        for l in f:
            if l.strip(): yield json.loads(l)
def shape(g): return shapely.transform(shapely.force_2d(shapely.make_valid(shapely.from_geojson(json.dumps(g)))), loc)
def ov(cls):
    """Points of one or more classes from the infrastructure of Overture Maps (1_download.py infrastructure): positions and tags."""
    import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa
    T = pq.read_table(f'{ROOT}/.cache/overture/infrastructure.parquet', columns=['class', 'geometry', 'source_tags'], filters=[('class', 'in', list(cls))]); G = shapely.centroid(shapely.from_wkb(T['geometry'].to_pylist()))
    return loc(np.column_stack([shapely.get_x(G), shapely.get_y(G)])), T['class'].to_pylist(), [dict(t or []) for t in T['source_tags'].to_pylist()]
# ------------------------------------------------------------------ names of streets
SHORT = dict(STREET='ST', STR='ST', AVENUE='AVE', AV='AVE', BOULEVARD='BLVD', PLACE='PL', ROAD='RD', DRIVE='DR', PARKWAY='PKWY', TERRACE='TER', LANE='LN', PLAZA='PLZ', SQUARE='SQ', COURT='CT', HIGHWAY='HWY', EXPRESSWAY='EXPY', TURNPIKE='TPKE', CONCOURSE='CONC', EAST='E', WEST='W', NORTH='N', SOUTH='S', SAINT='ST', FORT='FT', MOUNT='MT', CIRCLE='CIR', BRIDGE='BR', EXTENSION='EXT', ALLEY='ALY', HEIGHTS='HTS', JUNIOR='JR', ANDREWS='ANDREWS')
ALSO = {'AVE OF THE AMERICAS': '6 AVE', 'AVE OF AMERICAS': '6 AVE', 'ADAM CLAYTON POWELL JR BLVD': '7 AVE', 'ADAM C POWELL BLVD': '7 AVE', 'ADAM CLAYTON POWELL BLVD': '7 AVE', 'FREDERICK DOUGLASS BLVD': '8 AVE', 'FRED DOUGLASS BLVD': '8 AVE', 'MALCOLM X BLVD': 'LENOX AVE', 'GRAND CONCOURSE': 'GRAND CONC', 'DR M L KING JR BLVD': 'W 125 ST', 'DR MARTIN LUTHER KING JR BLVD': 'W 125 ST', 'FASHION AVE': '7 AVE'}
def street(s):
    s = re.sub(r"[.']", '', (s or '').upper()); s = re.sub(r'[^A-Z0-9 ]', ' ', s); w = [SHORT.get(q, q) for q in s.split()]; w = [re.sub(r'^(\d+)(ST|ND|RD|TH)$', r'\1', q) for q in w]; w = [q.lstrip('0') or q if q.isdigit() else q for q in w]
    s = ' '.join(q for q in w if q not in ('EB', 'WB', 'NB', 'SB', 'SR', 'NR', 'THE') or len(w) < 3); s = re.sub(r' (SERVICE RD|SVC RD|EXIT|ENTRANCE|RAMP)( .*)?$', '', s); return ALSO.get(s, s)
STREETY = ('1', '2', '3', '4', '9', '10', '13')
def crossings():
    """Where centre lines of streets meet: positions, the names there, and the ways out [(angle, name, width, rw_type)]."""
    f = f'{FACTS}/crossings.pkl'; src = f'{NYC}centerline.jsonl.gz'
    if os.path.exists(f) and os.path.getmtime(f) > max(os.path.getmtime(src), os.path.getmtime(__file__)): return pickle.load(open(f, 'rb'))
    at = collections.defaultdict(list)
    for r in rows('centerline'):
        if not r.get('the_geom') or r.get('rw_type') not in STREETY or r.get('status', '2') != '2': continue
        for part in r['the_geom']['coordinates']:
            c = loc([p[:2] for p in part])
            for q in (c, c[::-1]):
                p = q[0]; L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); d = min(14, L[-1]); b = (np.interp(d, L, q[:, 0]), np.interp(d, L, q[:, 1])); lv = r.get('from_level_code' if q is c else 'to_level_code') or '13'
                at[(round(p[0] * 2), round(p[1] * 2), lv)].append((p[0], p[1], math.atan2(b[1] - p[1], b[0] - p[0]), street(r.get('stname_label') or r.get('full_street_name')), num(r.get('streetwidth'), 30) * .3048, r['rw_type'], int(num(r.get('boroughcode'))), r.get('trafdir')))
    P, W = [], []
    for v in at.values():
        if len(v) < 3 or len({q[3] for q in v}) < 2: continue
        P.append((v[0][0], v[0][1])); W.append([q[2:] for q in v])
    out = np.array(P), W
    with open(f, 'wb') as o: pickle.dump(out, o, 4)
    return out
