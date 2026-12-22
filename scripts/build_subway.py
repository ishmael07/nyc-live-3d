#!/usr/bin/env python3
"""Bake the subway network from the MTA's static GTFS plus OpenStreetMap track geometry (via Overture Maps).

  in : .cache/gtfs/sub/*.txt   (https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip, unzipped)
       .cache/rail.parquet     (scripts/fetch_rail.py)
  out: public/data/subway.json      stations, routes, track geometry between consecutive stops
       public/data/timetable.json   compact regular timetable (used for running times and as the offline fallback)
       public/data/lines.geojson    the coloured lines, with parallel lines fanned out
       public/data/structure.json   elevated structure and track centrelines
"""
import csv, json, math, collections, statistics, sys, os
import numpy as np, shapely
import shapely.ops
from shapely import wkb, LineString, Point, STRtree
import pyarrow.parquet as pq
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G=ROOT+'/.cache/gtfs/sub/'; OUT=ROOT+'/public/data/'
# ---- same frame as src/geo.js
O=(-73.98,40.74); R=40075016.68557849
mx=lambda l:(180+l)/360
my=lambda l:(180-(180/math.pi)*math.log(math.tan(math.pi/4+l*math.pi/360)))/360
M=1/(R*math.cos(math.radians(O[1]))); OX,OY=mx(O[0]),my(O[1])
loc=lambda lng,lat:((mx(lng)-OX)/M,-(my(lat)-OY)/M)
def inv(x,y):
    X=OX+x*M;Y=OY-y*M
    return (round(X*360-180,6),round((360/math.pi)*math.atan(math.exp((180-Y*360)*math.pi/180))-90,6))
rd=lambda f:csv.DictReader(open(G+f,encoding='utf-8-sig'))
hms=lambda s:int(s[:-6])*3600+int(s[-5:-3])*60+int(s[-2:])

routes={r['route_id']:r for r in rd('routes.txt')}
stops={r['stop_id']:r for r in rd('stops.txt')}
par=lambda s:stops[s]['parent_station'] or s
shapes=collections.defaultdict(list)
for r in rd('shapes.txt'): shapes[r['shape_id']].append(loc(float(r['shape_pt_lon']),float(r['shape_pt_lat'])))
shapes={k:LineString(v) for k,v in shapes.items()}
trips={r['trip_id']:r for r in rd('trips.txt')}
st=collections.defaultdict(list)
for r in rd('stop_times.txt'): st[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],hms(r['arrival_time']),hms(r['departure_time'])))
print('loaded',len(trips),'trips')

# ---- patterns + timetable
pats={}; plist=[]; prof={}; proflist=[]; table=collections.defaultdict(list)
edge_rt=collections.defaultdict(list); edge_shape=collections.defaultdict(collections.Counter); route_stop=collections.defaultdict(collections.Counter)
heads=collections.defaultdict(collections.Counter)
for tid,t in trips.items():
    s=sorted(st[tid]);
    if len(s)<2: continue
    seq=tuple(par(x[1]) for x in s); d='N' if s[0][1][-1]=='N' else 'S'
    k=(t['route_id'],d,seq)
    if k not in pats: pats[k]=len(plist); plist.append(dict(r=k[0],d=d,s=seq,h=t['trip_headsign'],n=0,shape=t['shape_id']))
    p=pats[k]; plist[p]['n']+=1
    t0=s[0][3]; rel=tuple(round((x[2]-t0)/15)*15 for x in s); dw=tuple(x[3]-x[2] for x in s)
    pk=(p,rel)
    if pk not in prof: prof[pk]=len(proflist); proflist.append([p,rel])
    table[t['service_id']].append((t0,prof[pk]))
    for i in range(len(s)-1):
        e=(seq[i],seq[i+1],d); edge_rt[e].append(s[i+1][2]-s[i][3]); edge_shape[e][t['shape_id']]+=1
    for x in seq:
        route_stop[x][k[0]]+=1; heads[(x,d)][(t['route_id'],t['trip_headsign'])]+=1
print(len(plist),'patterns',len(proflist),'profiles',len(edge_rt),'edges')

# ---- OSM tracks: each vertex pair gets a structure class
T=pq.read_table(ROOT+'/.cache/rail.parquet').to_pylist()
def parts(row):
    g=shapely.transform(wkb.loads(row['geometry']),lambda a:np.array([loc(*p) for p in a]))
    cuts={0.0,1.0}; rf=row['rail_flags'] or []; lv=row['level_rules'] or []
    for q in rf+lv:
        for b in (q['between'] or []): cuts.add(float(b))
    c=sorted(cuts)
    for a,b in zip(c,c[1:]):
        if b-a<1e-7: continue
        m=(a+b)/2; inn=lambda q:not q['between'] or q['between'][0]<=m<=q['between'][1]
        fl=set(v for q in rf if inn(q) for v in q['values']); L=next((q['value'] for q in lv if inn(q)),0)
        kind='tunnel' if ('is_tunnel' in fl or 'is_covered' in fl) else 'bridge' if 'is_bridge' in fl else 'surface'
        yield shapely.ops.substring(g,a,b,normalized=True),kind,L
tracks=[]
for r in T:
    if r['class']!='subway' : continue
    for g,k,L in parts(r):
        if g.geom_type=='LineString' and g.length>0.5: tracks.append((g,k,L,(r['names'] or {}).get('primary') or ''))
print(len(tracks),'track pieces',collections.Counter(k for _,k,_,_ in tracks))
tree=STRtree([t[0] for t in tracks])
def ang(l,s,h=6):
    a=l.interpolate(max(0,s-h)); b=l.interpolate(min(l.length,s+h)); return math.atan2(b.y-a.y,b.x-a.x)
def around(p,th,rad=24):
    """tracks crossing the perpendicular through p: [(lateral offset to the right, kind, level)]"""
    nx,ny=math.sin(th),-math.cos(th)
    probe=LineString([(p.x-nx*rad,p.y-ny*rad),(p.x+nx*rad,p.y+ny*rad)]); out=[]
    for i in tree.query(probe,predicate='intersects'):
        g=tracks[i][0]; q=g.intersection(probe)
        for pt in getattr(q,'geoms',[q]):
            if pt.geom_type!='Point': continue
            a=ang(g,g.project(pt),4); da=abs((a-th+math.pi/2)%math.pi-math.pi/2)
            if da<0.35: out.append(((pt.x-p.x)*nx+(pt.y-p.y)*ny,tracks[i][1],tracks[i][2]))
    return sorted(out)
def smooth(a,w):
    a=np.asarray(a,float); k=np.hanning(2*w+3)[1:-1]; k/=k.sum()
    return np.convolve(np.pad(a,w,'edge'),k,'valid')
Z={'tunnel':-13.0,'surface':0.6,'bridge':8.6}
express=set()
byd=collections.defaultdict(set)
for p in plist: 
    for i in range(len(p['s'])-1): byd[p['d']].add((p['s'][i],p['s'][i+1]))
# an edge is "express" when some pattern in the same direction makes extra stops between the same two stations
span={}
for p in plist:
    pos={s:i for i,s in enumerate(p['s'])}
    for (a,b) in byd[p['d']]:
        if a in pos and b in pos and pos[b]-pos[a]>1: span.setdefault((a,b,p['d']),[]).append(sum(statistics.median(edge_rt[(p['s'][i],p['s'][i+1],p['d'])]) for i in range(pos[a],pos[b])))
edges={}; stat=collections.Counter(); miss=0
def cluster(tr):
    i0=min(range(len(tr)),key=lambda i:abs(tr[i][0])); lo=hi=i0
    while lo>0 and tr[lo][0]-tr[lo-1][0]<6.5: lo-=1
    while hi<len(tr)-1 and tr[hi+1][0]-tr[hi][0]<6.5: hi+=1
    return tr[lo:hi+1] if abs(tr[i0][0])<14 else None
KIN=('tunnel','surface','bridge'); zshape={}
# the MTA's own list says whether a station is underground, elevated or at ground level
try: OFF={r['gtfs_stop_id']:{'Subway':0,'Elevated':2,'Viaduct':2}.get(r['structure'],1) for r in json.load(open(ROOT+'/.cache/stations.json')) if r['structure']!='Embankment'}
except FileNotFoundError: OFF={}
on_shape=collections.defaultdict(set)
for (a_,b_,d_),c_ in edge_shape.items():
    for s_ in c_: on_shape[s_].update((a_,b_))
def shape_z(sh):
    # Viterbi over the whole line: a tunnel that merely passes under an elevated station must not win
    if sh in zshape: return zshape[sh]
    l=shapes[sh]; n=max(2,int(l.length/12)+1); ss=np.linspace(0,l.length,n); cost=np.zeros((n,3)); lev=np.zeros(n)
    for i,q in enumerate(ss):
        tr=around(l.interpolate(q),ang(l,q)); c=cluster(tr) if tr else None
        if not c: continue
        cnt=collections.Counter(q[1] for q in c)
        for j,k in enumerate(KIN): cost[i,j]=1.0-cnt[k]/len(c)*0.6 if cnt[k] else 2.5
        lev[i]=max([q[2] for q in c if q[1]=='bridge'] or [0])
    for s in on_shape[sh]:
        if s not in OFF: continue
        q=l.project(Point(loc(float(stops[s]['stop_lon']),float(stops[s]['stop_lat'])))); hit=np.abs(ss-q)<70
        for j in range(3):
            if j!=OFF[s] and not (OFF[s]==1 and j==0): cost[hit,j]+=6
    SW=np.array([[0,8,14],[8,0,8],[14,8,0]],float); D=cost[0].copy(); B=[]
    for i in range(1,n):
        m=D[:,None]+SW; b=m.argmin(0); B.append(b); D=m[b,range(3)]+cost[i]
    j=int(D.argmin()); path=[j]
    for b in reversed(B): j=int(b[j]); path.append(j)
    path=path[::-1]; z=np.array([Z[KIN[j]]+(4 if j==2 and lev[i]>=3 else 0) for i,j in enumerate(path)])
    zshape[sh]=(ss,z); return zshape[sh]
pos_at={}
for e,rt in edge_rt.items():
    a,b,d=e; sh=next((s for s,_ in edge_shape[e].most_common() if s in shapes),None)
    pa=Point(loc(float(stops[a]['stop_lon']),float(stops[a]['stop_lat']))); pb=Point(loc(float(stops[b]['stop_lon']),float(stops[b]['stop_lat'])))
    if sh is None: g=LineString([pa,pb]); miss+=1
    else:
        l=shapes[sh]; sa=l.project(pa); sb=l.project(pb)
        if sb<=sa+5:   # loop or bad projection: search b after a
            rest=shapely.ops.substring(l,sa+20,l.length); sb=sa+20+rest.project(pb)
        g=shapely.ops.substring(l,sa,sb)
    n=max(2,int(g.length/12)+1); ss=np.linspace(0,g.length,n); pts=[g.interpolate(s) for s in ss]; ths=[ang(g,s) for s in ss]
    ex=(e in span) and min(span[e])<4*statistics.median(rt)
    off=[]
    for p,th in zip(pts,ths):
        tr=around(p,th); best=None
        if tr:
            c=cluster(tr)
            if c:
                m=[]
                for q in c:                                   # stacked tracks project onto each other
                    if not m or q[0]-m[-1][0]>1.5: m.append(q)
                best=m
        if best:
            n_=len(best); i=n_-1
            if ex and n_>=3: i=n_-2
            if n_>=5: i=max(n_//2, n_-2 if not ex else n_-3)
            off.append(best[i][0]); stat['ok']+=1
        else: off.append(np.nan); stat['none']+=1
    off=np.array(off); ok=~np.isnan(off)
    off=np.interp(np.arange(n),np.where(ok)[0],off[ok]) if ok.any() else np.full(n,1.9)
    med=np.array([np.median(off[max(0,i-4):i+5]) for i in range(n)]); med=np.clip(smooth(med,4),-16,16)
    med_z=np.full(n,Z['surface'])
    if sh is not None: q,zv=shape_z(sh); med_z=np.interp(sa+ss,q,zv)
    xy=[(p.x+math.sin(t)*o,p.y-math.cos(t)*o) for p,t,o in zip(pts,ths,med)]
    edges[e]=dict(xy=xy,z=med_z,rt=int(statistics.median(rt)),x=int(bool(ex)))
print('structure samples',stat,'edges without shape',miss)
# one height per station and direction so consecutive edges join, then ramp at about 4.5 %
zs=collections.defaultdict(list)
for (a,b,d),e in edges.items(): zs[(a,d)].append((e['xy'][0],e['z'][0])); zs[(b,d)].append((e['xy'][-1],e['z'][-1]))
node={}
for k,v in zs.items():
    node[k]=(statistics.median(p[0][0] for p in v),statistics.median(p[0][1] for p in v),statistics.median(p[1] for p in v))
def lim(z,step):
    z=z.copy()
    for i in range(1,len(z)): z[i]=min(z[i],z[i-1]+step)
    for i in range(len(z)-2,-1,-1): z[i]=min(z[i],z[i+1]+step)
    return z
outE={}
for (a,b,d),e in edges.items():
    xy=np.array(e['xy']);n=len(xy);L=np.hypot(*np.diff(xy,axis=0).T).sum();step=max(1,L/(n-1))*0.045
    z=e['z'];z[0]=node[(a,d)][2];z[-1]=node[(b,d)][2]
    z=smooth((lim(z,step)-lim(-z,step))/2,2); k=np.arange(n)*step*1.4; z0=node[(a,d)][2]; z1=node[(b,d)][2]     # no cliffs next to a station
    lo_=np.maximum(z0-k,z1-k[::-1]); hi_=np.minimum(z0+k,z1+k[::-1]); z=np.where(lo_<=hi_,np.clip(z,lo_,np.maximum(lo_,hi_)),np.linspace(z0,z1,n)); z[0]=z0; z[-1]=z1
    w=np.clip(1-np.arange(n)*L/(n-1)/90,0,1)[:,None]                         # ease ends onto the shared station point
    A=np.array(node[(a,d)][:2])-xy[0];B=np.array(node[(b,d)][:2])-xy[-1]
    A*=min(1,12/max(1e-6,np.hypot(*A)));B*=min(1,12/max(1e-6,np.hypot(*B)))
    xy=xy+w*A+w[::-1]*B
    g3=LineString([(x,y,q*3) for (x,y),q in zip(xy,z)])
    # simplify in 3D-ish: keep vertices where plan or height bends
    keep=[0]
    s=LineString(xy).simplify(0.35); sset={(round(x,3),round(y,3)) for x,y in s.coords}
    for i in range(1,n-1):
        if (round(xy[i][0],3),round(xy[i][1],3)) in sset or abs(z[i+1]-2*z[i]+z[i-1])>0.02 or i-keep[-1]>=12: keep.append(i)
    keep.append(n-1)
    flat=[]
    for i in keep: flat+= [round(float(xy[i][0]),1),round(float(xy[i][1]),1),round(float(z[i]),1)]
    outE[f'{a}>{b}>{d}']=[e['rt'],e['x'],flat]
# ---- stations and complexes
uf={}
def find(x):
    uf.setdefault(x,x)
    while uf[x]!=x: x=uf[x]
    return x
for r in rd('transfers.txt'):
    a,b=par(r['from_stop_id']),par(r['to_stop_id'])
    if r['transfer_type']!='3': uf[find(a)]=find(b)
order={r:int(v['route_sort_order']) for r,v in routes.items()}
S={}
for sid,s in stops.items():
    if s['parent_station']: continue
    if sid not in route_stop: 
        rs=[]
    else:
        tot=route_stop[sid]; rs=sorted(tot,key=lambda r:order[r])
    x,y=loc(float(s['stop_lon']),float(s['stop_lat'])); zz=[node[(sid,d)][2] for d in 'NS' if (sid,d) in node]
    hd={}
    for d in 'NS':
        c=collections.Counter()
        for (r,h),n in heads[(sid,d)].items(): c[h]+=n
        hd[d]=[h for h,_ in c.most_common(3)]
    S[sid]=dict(n=s['stop_name'],p=[float(s['stop_lon']),float(s['stop_lat'])],x=round(x,1),y=round(y,1),z=round(statistics.mean(zz),1) if zz else 0,r=rs,c=find(sid),h=hd,w=sum(route_stop[sid].values()))
R_={k:dict(n=v['route_short_name'],l=v['route_long_name'],c='#'+v['route_color'],t='#'+(v['route_text_color'] or 'FFFFFF'),d=v['route_desc'],o=order[k]) for k,v in routes.items()}
P=[[p['r'],p['d'],p['h'],list(p['s']),p['n']] for p in plist]
json.dump(dict(stops=S,routes=R_,edges=outE,patterns=P),open(OUT+'subway.json','w'),separators=(',',':'),ensure_ascii=False)
cal={r['service_id']:[int(r[d]) for d in('sunday','monday','tuesday','wednesday','thursday','friday','saturday')]+[r['start_date'],r['end_date']] for r in rd('calendar.txt')}
exc=collections.defaultdict(dict)
for r in rd('calendar_dates.txt'): exc[r['date']][r['service_id']]=int(r['exception_type'])
tt={}
for sv,l in table.items():
    l.sort(); f=[];t0=0
    for t,p in l: f+=[t-t0,p]; t0=t
    tt[sv]=f
pr=[]
for p,rel in proflist: pr.append([p]+[ (rel[i]-rel[i-1])//15 for i in range(1,len(rel))])
json.dump(dict(profiles=pr,services=tt,calendar=cal,exceptions=exc),open(OUT+'timetable.json','w'),separators=(',',':'))

# ---- coloured lines with fan-out
cols={}
for p in sorted(plist,key=lambda p:-p['n']):
    if p['shape'] in shapes and p['n']>=6: cols.setdefault(R_[p['r']]['c'],{}).setdefault((p['r'],p['shape']),p['n'])
rank={c:min(order[r] for r,_ in v) for c,v in cols.items()}
STEP=12
def samples(l): 
    n=max(2,int(l.length/STEP)+1); return [(l.interpolate(s),ang(l,s,12)) for s in np.linspace(0,l.length,n)]
net={c:[] for c in cols}   # colour -> list of [(x,y,th)]
class Grid:
    def __init__(s): s.g=collections.defaultdict(list)
    def add(s,x,y,th): s.g[(int(x//40),int(y//40))].append((x,y,th))
    def near(s,x,y,th,r):
        b=None;i,j=int(x//40),int(y//40)
        for u in(i-1,i,i+1):
            for v in(j-1,j,j+1):
                for q in s.g.get((u,v),()):
                    D=math.hypot(q[0]-x,q[1]-y)
                    if D<r and abs((q[2]-th+math.pi/2)%math.pi-math.pi/2)<0.45 and (b is None or D<b[0]): b=(D,q)
        return b
grids={c:Grid() for c in cols}
for c,v in cols.items():
    for (r,s),n in sorted(v.items(),key=lambda q:-q[1]):
        run=[];pts=samples(shapes[s]);new=[]
        for i,(p,th) in enumerate(pts):
            hit=grids[c].near(p.x,p.y,th,16)
            if hit is None:
                if not run and i: 
                    h=grids[c].near(pts[i-1][0].x,pts[i-1][0].y,pts[i-1][1],16)
                    if h: run.append((h[1][0],h[1][1],pts[i-1][1]))
                run.append((p.x,p.y,th))
            elif run:
                run.append((hit[1][0],hit[1][1],th)); new.append(run); run=[]
        if run: new.append(run)
        for q in new:
            if len(q)>=4:
                net[c].append((q,r)); [grids[c].add(*z) for z in q]
F=[]
allc=sorted(cols,key=lambda c:rank[c])
for c in allc:
    for run,r in net[c]:
        lab=[]
        for x,y,th in run:
            present=[]
            for k in allc:
                h=(0,(x,y,th)) if k==c else grids[k].near(x,y,th,24)
                if h: present.append((k,h[1][2]))
            i=[k for k,_ in present].index(c); ref=present[0][1]
            flip=math.cos(ref-th)<0
            lab.append(((i-(len(present)-1)/2),flip))
        # absorb short flicker
        i=0
        runs=[]
        for j,l in enumerate(lab):
            if runs and runs[-1][0]==l: runs[-1][2]=j
            else: runs.append([l,j,j])
        ch=True
        while ch and len(runs)>1:
            ch=False
            for q,(l,a,b) in enumerate(runs):
                if b-a<12:
                    if q==0: runs[1][1]=a
                    elif q==len(runs)-1: runs[q-1][2]=b
                    else: 
                        m=(a+b)//2; runs[q-1][2]=m; runs[q+1][1]=m+1
                    runs.pop(q); ch=True; break
            if ch:
                m=[runs[0]]
                for z in runs[1:]:
                    if z[0]==m[-1][0]: m[-1][2]=z[2]
                    else: m.append(z)
                runs=m
        for (o,fl),a,b in runs:
            co=[(x,y) for x,y,_ in run[a:min(len(run),b+2)]]
            if len(co)<2: continue
            if fl: co=co[::-1]
            l=LineString(co).simplify(1.2)
            F.append(dict(type='Feature',properties=dict(c=c,o=o,k=allc.index(c)),geometry=dict(type='LineString',coordinates=[inv(*p) for p in l.coords])))
json.dump(dict(type='FeatureCollection',features=F),open(OUT+'lines.geojson','w'),separators=(',',':'))
print(len(F),'line pieces')

# ---- elevated structure + tracks
used=shapely.unary_union([LineString([(f[i],f[i+1]) for i in range(0,len(f),3)]).simplify(1) for _,_,f in outE.values()]).buffer(16)
shapely.prepare(used)
el=[];tr={'tunnel':[],'surface':[],'bridge':[]}
for g,k,L,_ in tracks:
    if not used.intersects(g): continue
    if k=='bridge' and g.length>8: el.append(g.buffer(2.15,cap_style='flat'))
    if used.contains(g.interpolate(.5,normalized=True)):
        tr[k].append([round(v,1) for p in g.simplify(0.25).coords for v in p[:2]])
u=shapely.unary_union(el).buffer(1.6).buffer(-1.6).simplify(0.3)
polys=[];colm=[]
for p in getattr(u,'geoms',[u]):
    if p.area<60: continue
    polys.append([[round(v,1) for q in ring.coords[:-1] for v in q] for ring in [p.exterior,*p.interiors] if ring.length>25])
    e=p.buffer(-0.7).exterior if not p.buffer(-0.7).is_empty and p.buffer(-0.7).geom_type=='Polygon' else p.exterior
    for s in np.arange(6,e.length,15):
        q=e.interpolate(s); colm+=[round(q.x,1),round(q.y,1)]
json.dump(dict(decks=polys,columns=colm,tracks=tr),open(OUT+'structure.json','w'),separators=(',',':'))
print(len(polys),'decks',len(colm)//2,'columns')
for f in('subway.json','timetable.json','lines.geojson','structure.json'): print(f,os.path.getsize(OUT+f)//1024,'KB')
