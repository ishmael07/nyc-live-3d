# The streets of the city as one net of points a metre apart, with what the map says of each (read by solve.py and synth.py).
import sys,json,math,time,os; sys.path.insert(0,os.environ.get('ROADS_PY','')) if os.environ.get('ROADS_PY') else None
import numpy as np, scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.optimize import linprog
from scipy.sparse.csgraph import connected_components
t0=time.time(); log=lambda *a: print(f'[{time.time()-t0:4.0f}s]',*a,flush=True)
RANK=dict(motorway=6,trunk=5,primary=4,secondary=3,tertiary=2,residential=1,unclassified=1,living_street=0)
R0=40075016.68557849; MPM=1/(R0*math.cos(math.radians(40.74))); mx=lambda g:(180+g)/360; my=lambda a:(180-180/math.pi*np.log(np.tan(math.pi/4+a*math.pi/360)))/360; OX,OY=mx(-73.98),float(my(40.74))
def spots():
    f='spots.npy'
    if not os.path.exists(f):
        a=np.loadtxt('../p16c/spots.txt'); np.save(f,np.column_stack([(mx(a[:,0])-OX)/MPM,-(my(a[:,1])-OY)/MPM,a[:,2]]))
    return np.load(f)
def pieces(f='road.jsonl'):
    import pickle; c=f+'.pkl'
    if os.path.exists(c) and (not os.path.exists(f) or os.path.getmtime(c)>os.path.getmtime(f)): return pickle.load(open(c,'rb'))
    P=pieces_(f); pickle.dump(P,open(c,'wb'),-1); return P
def pieces_(f):
    P=[]
    for l in open(f):
        d=json.loads(l)
        for k in ('x','y','h','nz'): d[k]=np.array([np.nan if v is None else v for v in d[k]],float)
        for k in ('v','hole','nk','nn','wet'): d[k]=np.array(d[k],int)
        d['k_']=np.array([[99 if v is None else v for v in r] for r in d.pop('k')],np.float32); d['a']=np.array([[np.nan if v is None else v for v in r] for r in d['a']],np.float32); P.append(d)
    return P
def graph(P):
    """nodes of all pieces, edges along them and where they join"""
    first=np.cumsum([0]+[len(p['x']) for p in P]); n=first[-1]; x=np.concatenate([p['x'] for p in P]); y=np.concatenate([p['y'] for p in P]); pc=np.repeat(np.arange(len(P)),np.diff(first)); v=np.concatenate([p['v'] for p in P]); end=np.zeros(n,bool); end[first[:-1]]=True; end[first[1:]-1]=True; lv=np.array([p['l'] for p in P])[pc]; br=np.array([p['s']=='b' for p in P])[pc]
    i=np.arange(n-1); i=i[pc[i]==pc[i+1]]; A=[i]; B=[i+1]; D=[np.hypot(x[i+1]-x[i],y[i+1]-y[i])]
    T=cKDTree(np.c_[x,y]); q=T.query_pairs(.62,output_type='ndarray'); a,b=q.T; d=np.hypot(x[a]-x[b],y[a]-y[b]); same=pc[a]==pc[b]; bd=(end[a]|end[b]); mid=(v[a]>0)&(v[b]>0)&(lv[a]==lv[b])&(br[a]==br[b])&(d<.3); tile=np.array([hash(p['t']) for p in P])[pc]; ok=~same&(bd&((d<.32)|(tile[a]!=tile[b]))|mid); A.append(a[ok]); B.append(b[ok]); D.append(d[ok])
    # an end on the middle of another piece
    e=np.flatnonzero(end); near=T.query_ball_point(np.c_[x[e],y[e]],2.2); J=set(zip(a[ok].tolist(),b[ok].tolist())); deg=np.zeros(n,int); np.add.at(deg,a[ok],1); np.add.at(deg,b[ok],1); aa,bb=[],[]
    for k,L in zip(e,near):
        if deg[k]: continue
        for m in L:
            if pc[m]==pc[k]: continue
            for o in (m-1,m+1):
                if o<0 or o>=n or pc[o]!=pc[m]: continue
                ux,uy=x[o]-x[m],y[o]-y[m]; l2=ux*ux+uy*uy or 1; t=max(0,min(1,((x[k]-x[m])*ux+(y[k]-y[m])*uy)/l2)); 
                if math.hypot(x[m]+ux*t-x[k],y[m]+uy*t-y[k])<.45 and t<=.5: aa.append(k); bb.append(m)
    aa,bb=np.array(aa,int),np.array(bb,int); A.append(aa); B.append(bb); D.append(np.hypot(x[aa]-x[bb],y[aa]-y[bb]))
    A,B,D=map(np.concatenate,(A,B,D)); log('nodes',n,'edges',len(A),'joints',int(ok.sum()),'ends on a middle',len(aa)); return dict(first=first,x=x,y=y,pc=pc,A=A,B=B,D=np.maximum(D,.01),end=end)
