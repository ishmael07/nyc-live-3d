# Map pipeline, step 11, first half: the lists that say which shops there are. Kept in .cache/nyc (or the folder given), some 60 MB.
#   pip install pyarrow requests && python3 scripts/shops/fetch.py [folder]
# Overture Maps places (names and trades, read straight out of the parquet files, only the parts over New York), the city's premises licences and permits for signs, the state's lists of food stores, liquor licences, hair and nail salons,
# lottery and tobacco sellers and dispensaries. Of all of them only the name of the business, the address and the kind: never who owns it or who applied.
# The city's storefront register, restaurant inspections and address points are fetched by step 8.
import gzip, io, json, os, re, sys, time
import requests

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../.cache/nyc'); RELEASE = os.environ.get('RELEASE', '2026-12-16.0')
S = requests.Session(); S.headers['User-Agent'] = 'open-data-download/1'; W, E, SO, N = -74.26, -73.69, 40.49, 40.92
BASE = 'https://overturemaps-us-west-2.s3.amazonaws.com/'

def get(url, **k):
    for a in range(7):
        try: r = S.get(url, timeout=240, **k); r.raise_for_status(); return r.content
        except requests.RequestException as e:
            if a == 6: raise
            print('again', str(e)[:90], flush=True); time.sleep(2 ** a)

class Remote(io.RawIOBase):
    """a far file, read in pieces"""
    def __init__(s, key, size): s.u, s.n, s.p = BASE + key.replace('=', '%3D'), size, 0
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def read(s, n=-1):
        n = s.n - s.p if n < 0 else n
        if not n: return b''
        d = get(s.u, headers={'Range': f'bytes={s.p}-{s.p + n - 1}'}); s.p += len(d); return d

def save(name, rows):
    with gzip.open(f'{OUT}/{name}.jsonl.gz.t', 'wt') as f:
        for r in rows: f.write(json.dumps(r, separators=(',', ':'), default=str) + '\n')
    os.replace(f'{OUT}/{name}.jsonl.gz.t', f'{OUT}/{name}.jsonl.gz'); print(name, len(rows), flush=True)

def places():
    import pyarrow.parquet as pq
    keys = re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', get(f'{BASE}?list-type=2&prefix=release/{RELEASE}/theme%3Dplaces/type%3Dplace/').decode()); out = []
    for k, n in keys:
        f = pq.ParquetFile(Remote(k, int(n)), pre_buffer=True); md = f.metadata; col = {md.schema.column(i).path: i for i in range(md.num_columns)}
        for g in range(md.num_row_groups):
            a, b, c, d = (md.row_group(g).column(col['bbox.' + q]).statistics for q in ('xmin', 'xmax', 'ymin', 'ymax'))
            if a and (a.min > E or b.max < W or c.min > N or d.max < SO): continue
            for r in f.read_row_group(g, columns=['bbox', 'names', 'confidence', 'brand', 'addresses', 'sources', 'basic_category', 'taxonomy', 'operating_status']).to_pylist():
                q = r['bbox']
                if W < q['xmin'] < E and SO < q['ymin'] < N: out.append(dict(x=round(q['xmin'], 6), y=round(q['ymin'], 6), n=(r['names'] or {}).get('primary'), c=round(r['confidence'] or 0, 3), b=((r['brand'] or {}).get('names') or {}).get('primary'), a=((r['addresses'] or [{}])[0] or {}).get('freeform'), k=r['basic_category'], t=(r['taxonomy'] or {}).get('primary'), o=r['operating_status'], s=sorted({s['dataset'] for s in r['sources'] or [] if not s['property']})))
    return out

LISTS = dict(
    licences=('https://data.cityofnewyork.us/resource/w7w3-xahh.json', 'dba_trade_name,business_name,business_category,bin,latitude,longitude,address_building,address_street_name', "license_type='Premises' and license_status in('Active','Ready for Renewal')"),
    stores=('https://data.ny.gov/resource/9a8c-vfzj.json', 'dba_name,estab_type,street_number,street_name,georeference', "county in('NEW YORK','KINGS','QUEENS','BRONX','RICHMOND')"),
    liquor=('https://data.ny.gov/resource/9s3h-dpkz.json', 'description,dba,legalname,actualaddressofpremises,georeference', "premisescounty in('New York','Kings','Queens','Bronx','Richmond')"),
    salons=('https://data.ny.gov/resource/y3u4-jbgh.json', 'license_type,license_expiration_date,business_name,business_address_1,georeference', f'within_box(georeference,{N},{W},{SO},{E})'),
    lottery=('https://data.ny.gov/resource/2vvn-pdyi.json', 'name,street,georeference', f'within_box(georeference,{N},{W},{SO},{E})'),
    tobacco=('https://data.ny.gov/resource/55xf-9jat.json', 'last_or_bus_name,phys_ln_2_adr,georeference', f'within_box(georeference,{N},{W},{SO},{E})'),
    weed=('https://data.ny.gov/resource/jskf-tt3q.json', 'dba,entity_name,address_line_1,zip_code,retail_date_opened_to_public', "business_purpose='Adult-Use Retail Sales' and license_status='Active' and county in('New York','Kings','Queens','Bronx','Richmond')"),
    permits=('https://data.cityofnewyork.us/resource/rbx6-tga4.json', 'bin,house_no,street_name,latitude,longitude,issued_date,job_description', "work_type='Sign'"),
    filings=('https://data.cityofnewyork.us/resource/nyis-y4yr.json', 'bin__,house__,street_name,latest_action_date,job_status,landmarked,sign_type,sign_illumination_type,sign_height_curb,sign_projection,sign_sq_footage,sign_advertising,text_on_sign', "job_type='SG' and doc__='01'"))
def table(url, cols, where):
    out = []
    while True:
        r = json.loads(get(url, params={'$limit': 50000, '$offset': len(out), '$order': ':id', '$select': cols, '$where': where})); out += r
        if len(r) < 50000: return out

def areas():
    """How much of the lot under a house is shops, by the city's lot list: square metres, metres of front, houses on the lot. Both lists are those of step 8."""
    at = lambda n: gzip.open(next(p for p in (f'{OUT}/{n}.jsonl.gz', f'{HERE}/../../.cache/nyc/{n}.jsonl.gz') if os.path.exists(p)), 'rt'); lot = {}; out = []; num = lambda v: float(v or 0)
    for l in at('pluto'):
        r = json.loads(l)
        if num(r.get('retailarea')) > 0: lot[str(r['bbl']).split('.')[0]] = (round(num(r['retailarea']) * .0929), round(num(r.get('lotfront')) * .3048, 1), int(num(r.get('numbldgs'))))
    for l in at('footprints'):
        b, q = re.search(r'"bin":"?(\d+)', l), re.search(r'"mappluto_bbl":"?(\d+)', l) or re.search(r'"base_bbl":"?(\d+)', l); a = b and q and lot.get(q[1])
        if a: out.append(dict(bin=int(b[1]), a=a[0], f=a[1], n=a[2]))
    return out

os.makedirs(OUT, exist_ok=True)
for name, q in LISTS.items():
    if not os.path.exists(f'{OUT}/{name}.jsonl.gz'): save(name, table(*q))
if not os.path.exists(f'{OUT}/areas.jsonl.gz'): save('areas', areas())
if not os.path.exists(f'{OUT}/places.jsonl.gz'): save('places', places())
