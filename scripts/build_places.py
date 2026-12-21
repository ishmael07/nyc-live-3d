#!/usr/bin/env python3
"""Neighbourhoods and parks for the search box, from Overture Maps -> public/data/places.json"""
import requests,re,io,time,json,os,collections,concurrent.futures as cf
import pyarrow.parquet as pq, pyarrow.compute as pc, shapely
from shapely import wkb
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B='https://overturemaps-us-west-2.s3.amazonaws.com/'; REL='release/2026-12-16.0/'
class H(io.RawIOBase):
    def __init__(s,k,n): s.u=B+k.replace('=','%3D'); s.n=n; s.p=0; s.s=requests.Session()
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        if n==0: return b''
        for a in range(5):
            try: r=s.s.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=120); r.raise_for_status(); break
            except Exception:
                if a==4: raise
                time.sleep(2**a)
        s.p+=len(r.content); return r.content
W,E,So,N=-74.26,-73.69,40.49,40.92
def scan(theme,typ,cols):
    x=requests.get(B+f'?list-type=2&prefix={REL}theme%3D{theme}/type%3D{typ}/').text
    ks=re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x); job=[]
    def meta(a):
        f=pq.ParquetFile(H(a[0],int(a[1])),pre_buffer=True); md=f.metadata; nm={md.schema.column(i).path:i for i in range(md.num_columns)}; o=[]
        for g in range(md.num_row_groups):
            s=lambda c:md.row_group(g).column(nm[c]).statistics
            if s('bbox.xmin').min>E or s('bbox.xmax').max<W or s('bbox.ymin').min>N or s('bbox.ymax').max<So: continue
            o.append((a,g))
        return o
    with cf.ThreadPoolExecutor(12) as ex:
        for o in ex.map(meta,ks): job+=o
        def ld(j):
            t=pq.ParquetFile(H(j[0][0],int(j[0][1])),pre_buffer=True).read_row_group(j[1],columns=cols+['bbox','geometry']); b=t['bbox'].combine_chunks()
            m=pc.and_(pc.and_(pc.less(b.field('xmin'),E),pc.greater(b.field('xmax'),W)),pc.and_(pc.less(b.field('ymin'),N),pc.greater(b.field('ymax'),So))); return t.filter(m).to_pylist()
        return [r for l in ex.map(ld,job) for r in l]
out=[];seen=set()
def add(n,k,x,y,extra=''):
    q=(n,round(x,2),round(y,2))
    if n and q not in seen: seen.add(q); out.append([n,k,round(x,5),round(y,5),extra])
bor=[('Manhattan',-73.9712,40.7831),('Brooklyn',-73.9442,40.6782),('Queens',-73.7949,40.7282),('The Bronx',-73.8648,40.8448),('Staten Island',-74.1502,40.5795)]
LM=[('Times Square',-73.9855,40.7580),('Empire State Building',-73.9857,40.7484),('One World Trade Center',-74.0134,40.7127),('Statue of Liberty',-74.0445,40.6892),('Central Park',-73.9654,40.7829),('Prospect Park',-73.9690,40.6602),('Rockefeller Center',-73.9787,40.7587),('Madison Square Garden',-73.9934,40.7505),('Penn Station',-73.9935,40.7506),('Grand Central Terminal',-73.9772,40.7527),('Yankee Stadium',-73.9262,40.8296),('Citi Field',-73.8458,40.7571),('Barclays Center',-73.9752,40.6827),('Coney Island Boardwalk',-73.9791,40.5727),('Brooklyn Bridge',-73.9969,40.7061),('JFK Airport',-73.7781,40.6413),('LaGuardia Airport',-73.8740,40.7769),('Hudson Yards',-74.0014,40.7538),('The High Line',-74.0048,40.7480),('Washington Square Park',-73.9973,40.7308),('Union Square',-73.9904,40.7359),('Bryant Park',-73.9832,40.7536),('Columbia University',-73.9626,40.8075),('Metropolitan Museum of Art',-73.9632,40.7794),('American Museum of Natural History',-73.9740,40.7813),('Museum of Modern Art',-73.9776,40.7614),('Brooklyn Museum',-73.9636,40.6712),('Bronx Zoo',-73.8769,40.8506),('Flushing Meadows Corona Park',-73.8407,40.7397),('UBS Arena',-73.7224,40.7120),('Port Authority Bus Terminal',-73.9903,40.7569),('South Street Seaport',-74.0030,40.7061),('Industry City',-74.0072,40.6562),('Domino Park',-73.9684,40.7146),('St George Ferry Terminal',-74.0737,40.6437)]
for n,x,y in LM: add(n,'landmark',x,y)
for b in bor: add(b[0],'borough',b[1],b[2])
D=scan('divisions','division',['names','subtype','class','region','country'])
print(collections.Counter((r['subtype'],r['region']) for r in D))
for r in D:
    if r['region']=='US-NY' and r['subtype'] in('neighborhood','macrohood','microhood'):
        p=wkb.loads(r['geometry']); add(r['names']['primary'],'neighborhood',p.x,p.y)
P=scan('places','place',['names','basic_category','confidence','addresses'])
keep={'museum','stadium_arena','airport','hospital','college_university','zoo','bridge','library','monument','park','beach','theatre_venue','aquarium','botanical_garden','music_venue','shopping_mall'}
c=collections.Counter(); allc=collections.Counter()
for r in P:
    k=r['basic_category']; allc[k]+=1
    a=(r['addresses'] or [{}])[0] or {}
    if k in keep and (r['confidence'] or 0)>0.82 and a.get('region')=='NY':
        p=wkb.loads(r['geometry']); add(r['names']['primary'],k.replace('_',' '),p.x,p.y,(a.get('freeform') or '')); c[k]+=1
print(len(out),c); print(allc.most_common(150)); json.dump(out,open(ROOT+'/public/data/places.json','w'),separators=(',',':'),ensure_ascii=False); print(os.path.getsize(ROOT+'/public/data/places.json')//1024,'KB')
