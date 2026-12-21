#!/usr/bin/env python3
"""Bake MTA bus routes, stops and route shapes from the static GTFS feeds (gtfs_{m,bx,b,q,si,busco}.zip).
  in : .cache/gtfs/bus/<feed>/*.txt      out: public/data/bus.json, public/data/bus/<route>.json (loaded on demand)
"""
import duckdb, json, os, collections, math, sys
from shapely import LineString
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); G=ROOT+'/.cache/gtfs/bus/'; OUT=ROOT+'/public/data/'
c=duckdb.connect(); feeds=['m','bx','b','q','si','busco']
rd=lambda f:"read_csv(["+','.join(f"'{G}{x}/{f}.txt'" for x in feeds)+"],header=true,all_varchar=true,union_by_name=true)"
R={}
for r in c.execute(f"select route_id,any_value(route_short_name),any_value(route_long_name),any_value(route_desc),any_value(route_color),any_value(route_text_color),any_value(agency_id) from {rd('routes')} group by 1").fetchall():
    R[r[0]]=dict(n=r[1],l=(r[2] or '').strip(),d=(r[3] or '').strip(),c='#'+(r[4] or '1D59B3'),t='#'+(r[5] or 'FFFFFF'),a=r[6])
c.execute(f"create table trips as select trip_id,any_value(route_id) route_id,any_value(shape_id) shape_id,any_value(direction_id) dir,any_value(trim(trip_headsign)) head from {rd('trips')} group by 1")
c.execute(f"create table st as select stop_id,trip_id,cast(stop_sequence as int) seq from {rd('stop_times')}")
sr=c.execute("select stop_id,route_id,dir,mode(head),count(*) n from st join trips using(trip_id) group by 1,2,3").fetchall()
S={}
for s in c.execute(f"select trim(stop_id),any_value(stop_name),any_value(trim(stop_lat)),any_value(trim(stop_lon)) from {rd('stops')} group by 1").fetchall():
    S[s[0]]=[s[1],round(float(s[3]),6),round(float(s[2]),6),collections.OrderedDict(),collections.Counter()]
for s,r,d,h,n in sorted(sr,key=lambda x:-x[4]):
    if s in S: S[s][3].setdefault(r,h); S[s][4][h]+=n
used={r for s in S.values() for r in s[3]}
rid=sorted(used); ix={r:i for i,r in enumerate(rid)}
stops=[[k,v[0].title().replace("'S","'s"),v[1],v[2],[ix[r] for r in v[3]]] for k,v in S.items() if v[3]]
json.dump(dict(routes={r:R[r] for r in rid},order=rid,stops=stops),open(OUT+'bus.json','w'),separators=(',',':'),ensure_ascii=False)
# shapes: the two or three most used per direction, plus anything that adds coverage
sh=c.execute("select route_id,dir,shape_id,mode(head),count(*) n from trips where shape_id is not null group by 1,2,3 order by n desc").fetchall()
pts=collections.defaultdict(list)
for a,la,lo in c.execute(f"select shape_id,shape_pt_lat,shape_pt_lon from (select distinct shape_id,cast(shape_pt_sequence as int) q,shape_pt_lat,shape_pt_lon from {rd('shapes')}) order by shape_id,q").fetchall():
    pts[a].append((float(lo),float(la)))
# ordered stops of the busiest trip per shape
rep=c.execute("with t as (select shape_id,min(trip_id) trip_id from trips group by 1) select shape_id,list(stop_id order by seq) from st join t using(trip_id) group by 1").fetchall(); rep=dict(rep)
os.makedirs(OUT+'bus',exist_ok=True); by=collections.defaultdict(list)
for r,d,s,h,n in sh:
    if len(pts[s])<2: continue
    l=LineString(pts[s]).simplify(0.00001)
    if any(q['_g'].buffer(0.0003).covers(l) and q['d']==d for q in by[r]): continue
    if len(by[r])>=12: continue
    fl=[];px=py=0
    for x,y in l.coords:
        X,Y=round(x*1e5),round(y*1e5); fl+=[X-px,Y-py]; px,py=X,Y
    by[r].append(dict(id=s,d=d,h=h,n=n,s=rep.get(s,[]),p=fl,_g=l))
tot=0
for r,v in by.items():
    for q in v: q.pop('_g')
    f=OUT+f'bus/{r.replace("+","_SBS")}.json'; json.dump(v,open(f,'w'),separators=(',',':')); tot+=os.path.getsize(f)
print(len(stops),'stops',len(rid),'routes',os.path.getsize(OUT+'bus.json')//1024,'KB; shapes',tot//1024,'KB',len(by),'files')
print(set(rid)-set(by))
