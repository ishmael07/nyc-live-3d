#!/usr/bin/env python3
"""NYC map pipeline, step 1: cut the New York bounding box out of the Overture Maps release on public S3.

Whole pipeline (Python 3.11+, about 3 GB of disk in .cache/, ~30 min):
  pip install pyarrow shapely numpy scipy pillow tippecanoe pmtiles freetype-py
  python3 scripts/1_download.py        # -> .cache/overture/*.parquet
  python3 scripts/2_basemap.py         # -> public/data/map/basemap.pmtiles, far.json
  python3 scripts/3_buildings.py       # -> public/data/map/buildings-*.pmtiles
  python3 scripts/4_glyphs.py          # -> public/fonts/<stack>/<range>.pbf
  python3 scripts/5_aerial.py          # -> public/data/map/aerial.pmtiles, lights.pmtiles, water.png
"""
import os, sys, urllib.request, re, time
import pyarrow.dataset as ds, pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc

BBOX = (-74.27, 40.48, -73.68, 40.93)
OUT = os.path.join(os.path.dirname(__file__), '..', '.cache', 'overture')
BUCKET = 'overturemaps-us-west-2'
FAR = (-76.2, 39.3, -71.4, 42.2)   # only big water bodies, for the horizon
TYPES = {
    'division': 'divisions', 'division_area': 'divisions', 'infrastructure': 'base', 'land': 'base',
    'land_use': 'base', 'water': 'base', 'land_cover': 'base', 'segment': 'transportation',
    'place': 'places', 'building_part': 'buildings', 'building': 'buildings', 'water_far': 'base',
}

def latest():
    x = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    return sorted(re.findall(r'<Prefix>release/([^/<]+)/</Prefix>', x))[-1]

def main():
    os.makedirs(OUT, exist_ok=True)
    rel = os.environ.get('OVERTURE_RELEASE') or latest()
    print('release', rel)
    kw = {}
    if os.environ.get('HTTPS_PROXY'): kw['proxy_options'] = os.environ['HTTPS_PROXY']
    ca = os.environ.get('SSL_CERT_FILE') or os.environ.get('AWS_CA_BUNDLE')
    if ca: kw['tls_ca_file_path'] = ca
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', **kw)
    b = pc.field
    w, s, e, n = BBOX
    flt = (b('bbox', 'xmin') < e) & (b('bbox', 'xmax') > w) & (b('bbox', 'ymin') < n) & (b('bbox', 'ymax') > s)
    for t in (sys.argv[1:] or TYPES):
        out = f'{OUT}/{t}.parquet'
        if os.path.exists(out): continue
        t0 = time.time(); far = t.endswith('_far'); src = t.replace('_far', '')
        d = ds.dataset(f'{BUCKET}/release/{rel}/theme={TYPES[t]}/type={src}/', filesystem=s3, format='parquet')
        w1, s1, e1, n1 = FAR
        big = (b('bbox', 'xmin') < e1) & (b('bbox', 'xmax') > w1) & (b('bbox', 'ymin') < n1) & (b('bbox', 'ymax') > s1) & (b('bbox', 'xmax') - b('bbox', 'xmin') > .03)
        tab = d.to_table(filter=big, columns=['subtype', 'class', 'geometry']) if far else d.to_table(filter=flt)
        pq.write_table(tab, out + '.tmp', compression='zstd'); os.rename(out + '.tmp', out)
        print(t, tab.num_rows, f'{os.path.getsize(out)/1e6:.1f} MB', f'{time.time()-t0:.0f}s', flush=True)

main()
