#!/usr/bin/env python3
"""Every rail track in the New York area from Overture Maps (OpenStreetMap data) -> .cache/rail.parquet"""
import os,sys,time,concurrent.futures as cf
import requests,io,shapely
import pyarrow as pa, pyarrow.parquet as pq, pyarrow.compute as pc
S=requests.Session(); B='https://overturemaps-us-west-2.s3.amazonaws.com/'
import re
x=S.get(B+'?list-type=2&prefix=release/2026-12-16.0/theme%3Dtransportation/type%3Dsegment/').text
keys=re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x); print(len(keys))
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
            try:
                r=s.s.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=120); r.raise_for_status(); break
            except Exception as e:
                if a==4: raise
                time.sleep(2**a)
        s.p+=len(r.content); return r.content
W,E,So,N=-74.3,-73.65,40.47,40.95
def scan(kn):
    k,n=kn; f=pq.ParquetFile(H(k,int(n)),pre_buffer=True); md=f.metadata; hits=[]
    names={md.schema.column(i).path:i for i in range(md.num_columns)}
    for g in range(md.num_row_groups):
        rg=md.row_group(g); st=lambda c:rg.column(names[c]).statistics
        if st('bbox.xmin').min>E or st('bbox.xmax').max<W or st('bbox.ymin').min>N or st('bbox.ymax').max<So: continue
        hits.append(g)
    return k,n,hits
hits=[h for h in cf.ThreadPoolExecutor(16).map(scan,keys) if h[2]]
print([(h[0][-40:],h[2]) for h in hits])
def load(a):
    k,n,g=a; f=pq.ParquetFile(H(k,int(n)),pre_buffer=True)
    t=f.read_row_group(g,columns=['id','bbox','subtype','class','names','rail_flags','level_rules','geometry'])
    b=t['bbox'].combine_chunks()
    m=pc.and_(pc.equal(t['subtype'],'rail'),pc.and_(pc.and_(pc.less(b.field('xmin'),E),pc.greater(b.field('xmax'),W)),pc.and_(pc.less(b.field('ymin'),N),pc.greater(b.field('ymax'),So))))
    return t.filter(m)
out=list(cf.ThreadPoolExecutor(6).map(load,[(k,n,g) for k,n,gs in hits for g in gs]))
t=pa.concat_tables(out); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R+'/.cache',exist_ok=True); pq.write_table(t,R+'/.cache/rail.parquet')
import collections; print(t.num_rows,collections.Counter(t['class'].to_pylist()))
