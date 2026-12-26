"""What the city itself wrote down about every house, from its public map server into .cache/solids/: the tax office's description of the building on each lot (outside wall, style, cellar, attached or free: no owners, no values), and from the survey of 2022 every driveway cut in the curb and every water tank on a roof.  Usage: python3 survey.py [tax|cuts|tanks]"""
import concurrent.futures as cf, os, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
HOST = 'https://services6.arcgis.com/yG5s3afENB5iO9fj/arcgis/rest/services/'
SETS = dict(tax=('DTM_ETL_DAILY_view/FeatureServer/18', 'PARID,BLDG_CLASS,BLD_STORY,BLD_FRT,BLD_DEP,YRBUILT,EXTERIOR_WALL,STYLE,CONSTRUCTION_TYPE,EXTERIOR_CONDITION,BASEMENT_TYPE,PROXIMITY,NUM_BLDGS'), cuts=('Curb_Cut_2022/FeatureServer/5', 'OBJECTID'), tanks=('Water_Tank_2022/FeatureServer/27', '*'))
def ask(what, **k):
    """one question; the server says when it left rows out, and that must never pass unseen"""
    u = f'{HOST}{SETS[what][0]}/query?' + urllib.parse.urlencode(dict(f='json', **k))
    for t in range(7):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'Accept-Encoding': 'gzip', 'User-Agent': 'open-data-download/1'}), timeout=120) as f: d = f.read()
            d = json.loads(gzip.decompress(d) if d[:2] == b'\x1f\x8b' else d)
            if 'error' not in d: return d
            log('   again:', str(d['error'])[:160])
        except Exception as e: log('   again:', str(e)[:120])
        time.sleep(3 * 2 ** t)
    raise SystemExit(f'gave up on {what}')
def all_of(what, step=1000):
    """every row, by ranges of the row number, two questions at a time"""
    _, cols = SETS[what]; q = ask(what, where='1=1', outStatistics=json.dumps([dict(statisticType=s, onStatisticField='OBJECTID', outStatisticFieldName='q' + s) for s in ('min', 'max', 'count')]))['features'][0]['attributes']; q = {k.lower(): v for k, v in q.items()}; lo, hi, n = q['qmin'], q['qmax'], q['qcount']; log(what, n, 'rows'); got = 0
    def part(a):
        d = ask(what, where=f'OBJECTID>={a} AND OBJECTID<{a + step}', outFields=cols, returnGeometry='false' if what == 'tax' else 'true', outSR=4326, geometryPrecision=7); assert not d.get('exceededTransferLimit'), a; return d['features']
    with cf.ThreadPoolExecutor(2) as X:
        S = list(range(lo, hi + 1, step))
        for i in range(0, len(S), 20):
            for F in X.map(part, S[i:i + 20]): got += len(F); yield from F
            if i % 100 == 0: log(what, got)
            time.sleep(.5)
    assert got == n, (what, got, n)
def fetch(what):
    done = f'{OWN}{what}.jsonl.gz' if what != 'cuts' else f'{OWN}cuts.npy'
    if os.path.exists(done): return
    if what == 'cuts':                          # only the two ends of each cut, in the metres of the footprints: where the drive meets the street
        P = [g[0][0] + g[-1][-1] for f in all_of(what) for g in [(f.get('geometry') or {}).get('paths')] if g and len(g[0]) > 1]; P = np.array(P, float); L = np.column_stack([loc(P[:, :2]), loc(P[:, 2:])]).astype('f4'); np.save(done + '.t.npy', L); os.replace(done + '.t.npy', done); return log('cuts', len(L))
    with gzip.open(done + '.t', 'wt', compresslevel=5) as o:
        if what == 'tax': o.write(json.dumps(SETS['tax'][1].split(',')) + '\n')
        for f in all_of(what): o.write(json.dumps([f['attributes'].get(k) for k in SETS['tax'][1].split(',')] if what == 'tax' else dict(f['attributes'], ring=(f.get('geometry') or {}).get('rings', [[]])[0])) + '\n')
    os.replace(done + '.t', done)
if __name__ == '__main__':
    os.makedirs(OWN, exist_ok=True)
    for k in sys.argv[1:] or SETS: fetch(k)
