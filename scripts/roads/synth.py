# From the heights of the roadways to the ground: points of the grid, walls where two levels lie side by side, decks where one road runs over another; what does not fit is taken back to the ground as it was (run.sh).
from net import *
from scipy.sparse.csgraph import dijkstra
R0N=32768; CELLS=192; SIZE=1/R0N/MPM; CELL=SIZE/CELLS; OFX,OFY=OX/MPM,(1-OY)/MPM; STEP=.02; M=CELLS+3; W0=1.5; K=20
PRE=sys.argv[1] if len(sys.argv)>1 else 'road'; SOL=sys.argv[2] if len(sys.argv)>2 else 'solved.npz'; OUT=sys.argv[3] if len(sys.argv)>3 else 'work'; os.makedirs(OUT,exist_ok=True)
P=pieces(PRE+'.jsonl'); G=graph(P); x,y,pc,first,A,B,D=(G[k] for k in ('x','y','pc','first','A','B','D')); n=len(x); al=pc[A]==pc[B]; d_=np.load(SOL); Z,O,use,netm,near,nb,cc=(d_[k] for k in ('Z','O','use','netm','near','nb','cc')); g_=lambda k: np.concatenate([p[k] for p in P]); att=lambda f: np.array([f(p) for p in P])[pc]
nkv=g_('nk'); h=g_('h'); a=np.concatenate([p['a'] for p in P]); s=np.concatenate([p['k_'] for p in P]); w=att(lambda p:p['w'] or 7).astype(float); rk=att(lambda p:RANK[p['c']]); br=att(lambda p:p['s']=='b'); name=att(lambda p:p['n']); hole=g_('hole')>0
# roadways whose height the city's own spot heights give, where the map's ground has the street beside it: [x, y, z] along the middle; at its last point the streets that were changed to meet the wrong height go back
held_=np.zeros(n,bool)
for L_ in json.load(open('heights.json')):
    L_=np.array(L_,float); lo_=np.flatnonzero((x>L_[:,0].min()-90)&(x<L_[:,0].max()+90)&(y>L_[:,1].min()-90)&(y<L_[:,1].max()+90)); bd=np.full(len(lo_),9.); bz=np.zeros(len(lo_))
    for p_,q_ in zip(L_[:-1],L_[1:]):
        v_=q_[:2]-p_[:2]; t_=np.clip(((x[lo_]-p_[0])*v_[0]+(y[lo_]-p_[1])*v_[1])/(v_@v_),0,1); e_=np.hypot(x[lo_]-p_[0]-t_*v_[0],y[lo_]-p_[1]-t_*v_[1]); m_=e_<bd; bd[m_]=e_[m_]; bz[m_]=(p_[2]+(q_[2]-p_[2])*t_)[m_]
    on_=bd<4.5; bk_=~on_&~netm[lo_]&(np.hypot(x[lo_]-L_[-1,0],y[lo_]-L_[-1,1])<45); Z[lo_[bk_]]=O[lo_[bk_]]; use[lo_[bk_]]=False; Z[lo_[on_]]=bz[on_]; use[lo_[on_]]=True; held_[lo_[on_]]=True; log('heights of the city',int(on_.sum()),'nodes')
near=near|held_
# direction of the road at each node
ux=np.zeros(n); uy=np.zeros(n); f=np.flatnonzero(al)
for e in (A,B): np.add.at(ux,e[f],x[B[f]]-x[A[f]]); np.add.at(uy,e[f],y[B[f]]-y[A[f]])
l=np.hypot(ux,uy)+1e-9; ux/=l; uy/=l; off=(np.arange(2*K+3)-K-1)*W0; KM=a.shape[1]//2; off=(np.arange(a.shape[1])-KM)*W0
# grade along
gr=np.zeros(n); gn=np.zeros(n); q=(Z[B[f]]-Z[A[f]])/D[f]; 
for e in (A,B): np.add.at(gr,e[f],q); np.add.at(gn,e[f],1)
gr/=np.maximum(gn,1)
# how far the street reaches: to 2.8 m behind the kerb, a highway 1 m
def reach(side):
    lim=np.where(rk>=5,2.1,2.8)[:,None]; S=s[:,KM:] if side>0 else s[:,KM::-1]; bad=S>lim; bad[:,0]=False; k=np.where(bad.any(1),bad.argmax(1),S.shape[1]-1); c=(k-1)*W0+np.clip((lim[:,0]-S[np.arange(n),np.maximum(k-1,0)])/np.maximum(.1,S[np.arange(n),k]-S[np.arange(n),np.maximum(k-1,0)]),0,1)*W0
    un=S[:,0]>.3; base=w/2+np.where(rk>=5,2.1,3.); return np.where(un,base,np.clip(c,w/2+.5,w/2+np.where(rk>=5,5,7)))
c=np.stack([reach(1),reach(-1)],1)      # left, right
# the cross section of the nearest place where the road lies as it should
RVF=[f for f in ('revert.npy','revert_d.npy') if os.path.exists(f)]
if RVF:
    RV=np.concatenate([np.load(f)[:,:2] for f in RVF]); q_=np.hypot(*(np.zeros(2)[:,None])) if 0 else None; dr_=cKDTree(RV[:,:2]).query(np.c_[x,y])[0]<1.; dr_&=~held_; use=use&~dr_; Z=np.where(use,Z,O); log('nodes that keep their ground',int(dr_.sum()))
qu_=use&~netm&~held_&(np.abs(Z-O)<.15); mv_=np.flatnonzero(use&(np.abs(Z-O)>=.15)); qu_&=cKDTree(np.load('steps.npy')[:,:2]).query(np.c_[x,y])[0]>20.; qu_&=cKDTree(np.c_[x[mv_],y[mv_]]).query(np.c_[x,y])[0]>12.; use=use&~qu_; Z=np.where(use,Z,O); log('nodes that hardly move and keep ground and walls',int(qu_.sum()))
good=~use&~netm&~hole&(nb==0)&np.isfinite(a).all(1)&(np.abs(h-Z)<.3); link=sp.csr_matrix((D,(A,B)),(n,n)); link=link+link.T
dist,pred,src=dijkstra(link,indices=np.flatnonzero(good),min_only=True,return_predecessors=True,limit=160) if good.any() else (None,)*3
has=np.isfinite(dist)&(src>=0); src=np.where(has,src,0); flip=(ux*ux[src]+uy*uy[src])<0
rel=a[src]-Z[src][:,None]; rel[flip]=rel[flip][:,::-1]; rel[~has]=np.nan; own_=(np.abs(h-Z)<.3)&np.isfinite(a).all(1)&~near; rel[own_]=a[own_]-Z[own_][:,None]; has=has|own_
# a trench: the ground climbs by more than 1.5 m within 3 m; so wide
def trench(side):
    q=rel[:,KM:] if side>0 else rel[:,KM::-1]; o=np.arange(q.shape[1])*W0; cs=c[:,0 if side>0 else 1]; r=np.full(n,np.inf)
    for k in range(1,min(q.shape[1]-2,14)): hit=~np.isfinite(r)&(q[:,min(k+2,q.shape[1]-1)]-q[:,k-1]>1.6)&(q[:,min(k+2,q.shape[1]-1)]>1.2)&(o[k]>=w/2); r[hit]=o[k]-W0*.5
    return np.where(np.isfinite(r),np.maximum(r,w/2+.6),np.inf)
tr=np.stack([trench(1),trench(-1)],1); tr[tr>c+9]=np.inf; tr[tr<c+.4]=np.inf; tr[~use]=np.inf
ext=np.where(np.isfinite(tr),tr,c)
T=cKDTree(np.c_[x,y])
act=np.flatnonzero(use&~netm); log('changed nodes',len(act))
# ------------------------------------------------ what runs over what
nearact=np.unique(np.concatenate([np.array(q,int) for q in T.query_ball_point(np.c_[x[act],y[act]],30)])); cand=nearact[np.isfinite(Z[nearact])]; over=np.zeros(n,bool); TC=cKDTree(np.c_[x[cand],y[cand]]); pr=TC.query_pairs(24,output_type='ndarray'); i,j=cand[pr[:,0]],cand[pr[:,1]]; up=Z[i]>Z[j]; p=np.where(up,i,j); q=np.where(up,j,i); ok=(Z[p]-Z[q]>2.2)&(pc[p]!=pc[q])&~netm[p]; p,q=p[ok],q[ok]
t=(x[p]-x[q])*ux[q]+(y[p]-y[q])*uy[q]; o=-(x[p]-x[q])*uy[q]+(y[p]-y[q])*ux[q]; ex=np.where(o>0,ext[q,0],ext[q,1]); cr=np.abs(ux[p]*ux[q]+uy[p]*uy[q]); ok=(np.abs(t)<1.9)&(np.abs(o)<ex+.6)&(br[p]|(cr<.8)); over[p[ok]]=True
val=~netm&(Z-h>1.0)&use; m_=(over|val)&~netm; e_=np.flatnonzero(m_[A]&m_[B]); kv,cv=connected_components(sp.csr_matrix((np.ones(len(e_)),(A[e_],B[e_])),(n,n)),False); hasx=np.zeros(kv,bool); hasx[cv[over]]=True; cross=over.copy(); over|=val&hasx[cv]&((br)|(Z-h>2.2)); DK=np.array(json.load(open('rails.json'))['decks']); DK=np.r_[DK,[[p[0],p[1],p[2],21.,2,-1,0] for L_ in json.load(open('bridgefix.json')).values() for p in L_]]; TD=cKDTree(DK[:,:2]); dd9,j9=TD.query(np.c_[x,y],k=4); dup=((dd9<DK[j9,3]/2+1.5)&(np.abs(DK[j9,2]-Z[:,None])<2)).any(1); over&=~dup; over&=~(cKDTree(np.load('noover.npy')).query(np.c_[x,y])[0]<1.) if os.path.exists('noover.npy') else True; log('nodes that run over something',int(cross.sum()),'with the valley between',int(over.sum()),'left to a deck of the net',int(dup[use].sum()))
# short pieces between two decks belong to them, and each goes on a little on both sides
dd=dijkstra(link,indices=np.flatnonzero(over),min_only=True,limit=8) if over.any() else np.full(n,np.inf); e=np.flatnonzero(np.isfinite(dd)&~over&~netm)
sm=[]
for v in e:
    o_=np.flatnonzero(over[T.query_ball_point([x[v],y[v]],7)]); L=np.array(T.query_ball_point([x[v],y[v]],7))[o_]; L=L[(name[L]==name[v])&(np.abs(Z[L]-Z[v])<1.5)]
    if len(L) and ((x[L]-x[v])*ux[v]+(y[L]-y[v])*uy[v]).max()>1 and ((x[L]-x[v])*ux[v]+(y[L]-y[v])*uy[v]).min()<-1: sm.append(v)
over[sm]=True
# ------------------------------------------------ decks: along the roads
decks=[]; sub=np.flatnonzero(over); idx=-np.ones(n,int); idx[sub]=np.arange(len(sub)); m=over[A]&over[B]; gA,gB,gD=idx[A[m]],idx[B[m]],D[m]; N=len(sub); LG=sp.csr_matrix((gD,(gA,gB)),(N,N)); LG=LG+LG.T; left=np.ones(N,bool)
while left.any():
    k_,cp=connected_components(LG,False); done=True
    for z in np.unique(cp[left]):
        I=np.flatnonzero((cp==z)&left)
        if len(I)<2: left[I]=False; continue
        dm=dijkstra(LG,indices=I[0]); dm[~np.isin(np.arange(N),I)]=np.inf; s0=I[np.argmax(np.where(np.isfinite(dm[I]),dm[I],-1))]; dm,pp=dijkstra(LG,indices=s0,return_predecessors=True); fi=np.where(np.isfinite(dm[I]),dm[I],-1); e0=I[np.argmax(fi)]; path=[e0]
        while path[-1]!=s0: path.append(pp[path[-1]])
        left[path]=False; keep=np.ones(N,bool); keep[path]=False; decks.append(sub[path])
        # what branches off is a deck of its own
        Kp=sp.diags((keep|True).astype(float))
    keep=sp.diags(left.astype(float)); LG=(keep@LG@keep).tocsr(); LG.eliminate_zeros()
def onward(v,prev,far):
    """the road beyond the end of a deck"""
    out=[]; dd=0
    while dd<far:
        nb_=link.indices[link.indptr[v]:link.indptr[v+1]]; dl=link.data[link.indptr[v]:link.indptr[v+1]]; b_=None
        for u,d1 in zip(nb_,dl):
            if u==prev or netm[u] or over[u]: continue
            cx=(x[u]-x[v])*(x[v]-x[prev])+(y[u]-y[v])*(y[v]-y[prev]); q=cx/((math.hypot(x[u]-x[v],y[u]-y[v])*math.hypot(x[v]-x[prev],y[v]-y[prev])) or 1)
            if q>.8 and (b_ is None or q>b_[0]): b_=(q,u,d1)
        if b_ is None: break
        out.append(b_[1]); prev,v=v,b_[1]; dd+=b_[2]
    return out
Ds=[]
for path in decks:
    L=np.hypot(np.diff(x[path]),np.diff(y[path])).sum()
    if L<2.5 and not br[path].any(): continue
    path=list(path); a0=onward(path[0],path[1],1.6)[::-1]; a1=onward(path[-1],path[-2],1.6); q=a0+path+a1
    X,Y,ZZ=x[q],y[q],Z[q]; keep=np.r_[True,np.hypot(np.diff(X),np.diff(Y))>.05]; X,Y,ZZ=X[keep],Y[keep],ZZ[keep]
    if len(X)<2: continue
    hw=np.median(w[path])/2; fast=np.median(rk[path])>=5; side=hw+(.6 if fast else 2.4); Ds.append(dict(q=np.array(q),n=name[path[0]] or ('Ramp' if fast else ''),x=X,y=Y,Z=ZZ,l=side,r=side,hw=hw,fast=bool(fast)))
# two roadways side by side share the space between them
for i in range(len(Ds)):
    for j in range(len(Ds)):
        if i==j: continue
        a_,b_=Ds[i],Ds[j]; m_=len(a_['x'])//2; ax=a_['x'][-1]-a_['x'][0]; ay=a_['y'][-1]-a_['y'][0]; la=math.hypot(ax,ay) or 1; bx=b_['x'][-1]-b_['x'][0]; by=b_['y'][-1]-b_['y'][0]; lb=math.hypot(bx,by) or 1
        if abs(ax*bx+ay*by)/la/lb<.93: continue
        k=np.argmin(np.hypot(b_['x']-a_['x'][m_],b_['y']-a_['y'][m_])); dx,dy=b_['x'][k]-a_['x'][m_],b_['y'][k]-a_['y'][m_]; o_=(-dx*ay+dy*ax)/la
        if math.hypot(dx,dy)>25 or abs(b_['Z'][k]-a_['Z'][m_])>1.5: continue
        s_='l' if o_>0 else 'r'; room=abs(o_)*a_['hw']/(a_['hw']+b_['hw'])
        if room>1.5: a_[s_]=min(a_[s_],room)
for q in Ds:
    o_=(q['l']-q['r'])/2; dx,dy=np.gradient(q['x']),np.gradient(q['y']); l_=np.hypot(dx,dy)+1e-9; q['cx']=q['x']-dy/l_*o_; q['cy']=q['y']+dx/l_*o_; q['w']=q['l']+q['r']
log('decks',len(Ds),'metres',round(sum(np.hypot(np.diff(q['x']),np.diff(q['y'])).sum() for q in Ds)))
# ------------------------------------------------ the ground
GI=json.load(open(PRE+'.walls.json')); raw_=np.fromfile(PRE+'.grid',np.int16).reshape(-1,3,M,M); tidx={t:v['at']//(6*M*M) for t,v in GI.items()}; tab={}
for t in tidx: tx,ty=map(int,t.split('/')); tab[tx,R0N-1-ty]=tidx[t]
def cell(gi,gj,layer):
    X,Y=gi//CELLS,gj//CELLS; t=np.array([tab.get(k,-1) for k in zip(X.tolist(),Y.tolist())]); v=raw_[np.maximum(t,0),layer,gj-Y*CELLS+1,gi-X*CELLS+1].astype(float); return np.where(t<0,np.nan,v)
gx=lambda gi: gi*CELL-OFX; gy=lambda gj: gj*CELL-OFY
lying=~over&~netm&np.isfinite(Z); LY=np.flatnonzero(lying); TL=cKDTree(np.c_[x[LY],y[LY]])
def roads_at(X,Y,reach_=22,k=40):
    """the road whose kerb is nearest: node, metres beyond its half width, metres to the left, its height there"""
    d,j=TL.query(np.c_[X,Y],k=k,distance_upper_bound=reach_); okk=np.isfinite(d); v=LY[np.where(okk,j,0)]; dx=X[:,None]-x[v]; dy=Y[:,None]-y[v]; t=dx*ux[v]+dy*uy[v]; o=-dx*uy[v]+dy*ux[v]; lat=np.where(np.abs(t)<=1.7,np.abs(o),d); e=np.where(okk,lat-w[v]/2,1e9); b=e.argmin(1); r=np.arange(len(X)); return v[r,b],e[r,b],o[r,b],(Z[v]+gr[v]*np.clip(t,-2,2))[r,b]
ag=np.flatnonzero(use&lying); near_pts=set(); new={}
def bare(X,Y):
    """the new grid; how many of the corners are new"""
    u,v_=(X+OFX)/CELL,(Y+OFY)/CELL; i,j=np.floor(u).astype(int),np.floor(v_).astype(int); fu,fv=u-i,v_-j; r=0; cnt=np.zeros(len(X),int)
    for da,db,wt in ((0,0,(1-fu)*(1-fv)),(1,0,fu*(1-fv)),(0,1,(1-fu)*fv),(1,1,fu*fv)):
        z=cell(i+da,j+db,0)*STEP
        for k,(p_,q_) in enumerate(zip((i+da).tolist(),(j+db).tolist())):
            if (p_,q_) in new: z[k]=new[p_,q_]; cnt[k]+=1
        r=r+wt*z
    return r,cnt
for v in ag:
    r=min(20,ext[v].max()+3); i0,i1=math.floor((x[v]-r+OFX)/CELL),math.ceil((x[v]+r+OFX)/CELL); j0,j1=math.floor((y[v]-r+OFY)/CELL),math.ceil((y[v]+r+OFY)/CELL)
    for i in range(i0,i1+1):
        for j in range(j0,j1+1): near_pts.add((i,j))
Q=np.array(sorted(near_pts)); gi,gj=Q.T; X,Y=gx(gi),gy(gj); had=cell(gi,gj,0)*STEP; bits=np.nan_to_num(cell(gi,gj,2)).astype(int); v,e,o,zr=roads_at(X,Y); sd=np.where(o>0,0,1); lat=e+w[v]/2; cv=c[v,sd]; tv=tr[v,sd]
inside=lat<=np.where(np.isfinite(tv),tv,cv+.3); mine=use[v]&(e<1e8)&inside&np.isfinite(had)
slack=.06+.05*np.clip(e,0,4); val=zr+np.clip(had-zr,-slack,slack); wet=(bits&1>0)&(np.abs(had-1.44)<.05); dug=(bits&2)>0
EE=np.array([e for e in json.load(open('ends.json')) if abs(e[4])<.6]); TE=cKDTree(EE[:,:2]); dE,jE=TE.query(np.c_[X,Y]); held=(dE<EE[jE,3]/2+CELL*1.42)&(np.abs(EE[jE,2]-had)<.6); mine&=~(held&(np.abs(val-had)>.6))
mine&=~wet&~dug&(np.abs(val-had)>.05)
for i,j,z in zip(gi[mine],gj[mine],val[mine]): new[(int(i),int(j))]=float(z)
# where a deck stands over a valley the filled ground under it goes: it runs on as beside it
OV=np.flatnonzero(over&use|over&(Z-h<2)); land=np.flatnonzero(lying&(np.isfinite(dijkstra(link,indices=np.flatnonzero(over),min_only=True,limit=30)) if over.any() else False)); fill={}; TLa=cKDTree(np.c_[x[land],y[land]]) if len(land) else None; NL=np.flatnonzero(netm&np.isfinite(Z)&np.isin(nkv,(0,3))); TN=cKDTree(np.c_[x[NL],y[NL]]) 
for v in OV:
    r=w[v]/2+(9 if rk[v]<5 else 6)
    for i in range(math.floor((x[v]-r+OFX)/CELL),math.ceil((x[v]+r+OFX)/CELL)+1):
        for j in range(math.floor((y[v]-r+OFY)/CELL),math.ceil((y[v]+r+OFY)/CELL)+1):
            dx,dy=gx(i)-x[v],gy(j)-y[v]; t=dx*ux[v]+dy*uy[v]; o=-dx*uy[v]+dy*ux[v]
            if abs(t)<3.2 and abs(o)<r: 
                q=fill.get((i,j)); 
                if q is None or Z[v]<q: fill[i,j]=Z[v]
FQ=np.array([k for k in fill if k not in new]).reshape(-1,2); zt=np.array([fill[tuple(k)] for k in FQ]); X,Y=gx(FQ[:,0]),gy(FQ[:,1]); had_=cell(FQ[:,0],FQ[:,1],0)*STEP; b_=np.nan_to_num(cell(FQ[:,0],FQ[:,1],2)).astype(int); dl,jl=TLa.query(np.c_[X,Y]); jl=land[jl]; keepr=(dl<w[jl]/2+CELL*1.42)&(np.abs(Z[jl]-had_)<.8); j9,e9,_,z9=roads_at(X,Y); keepr|=(e9<CELL*1.42)&(np.abs(z9-had_)<.8)&(z9<zt-1.8); dE,jE=TE.query(np.c_[X,Y]); keepr|=(dE<EE[jE,3]/2+CELL*1.42)&(np.abs(EE[jE,2]-had_)<.6); go=np.isfinite(had_)&(had_>zt-1.8)&~keepr&~((b_&1)>0); dn,jn_=TN.query(np.c_[X,Y]); low_=go&(dn<w[NL[jn_]]/2+CELL)&(Z[NL[jn_]]<zt-2.2)
for k in np.flatnonzero(low_): new[tuple(int(q) for q in FQ[k])]=float(min(Z[NL[jn_[k]]]-.05,had_[k])); 
I_=[tuple(int(q) for q in FQ[k]) for k in np.flatnonzero(go&~low_)]; ZT={i:fill[i] for i in I_}; cur={i:None for i in I_}
def around_(i,top):
    o=[]
    for d1 in ((1,0),(-1,0),(0,1),(0,-1)):
        q=(i[0]+d1[0],i[1]+d1[1])
        if q in cur:
            if cur[q] is not None: o.append(cur[q])
        else:
            z=new.get(q); z=cell(np.array([q[0]]),np.array([q[1]]),0)[0]*STEP if z is None else z
            if np.isfinite(z) and z<top-1.8: o.append(z)
    return o
BD={i:[q for q in [(i[0]+a_,i[1]+b_) for a_,b_ in ((1,0),(-1,0),(0,1),(0,-1))]] for i in I_}; fix={}
for i in I_:
    for q in BD[i]:
        if q not in cur and q not in fix: z=new.get(q); fix[q]=cell(np.array([q[0]]),np.array([q[1]]),0)[0]*STEP if z is None else z
for _ in range(120):
    nx={}; ch=0
    for i in I_:
        L=[cur[q] if q in cur else (fix[q] if np.isfinite(fix[q]) and fix[q]<ZT[i]-1.8 else None) for q in BD[i]]; L=[q for q in L if q is not None]; nx[i]=sum(L)/len(L) if L else None
        if nx[i] is not None: ch=max(ch,9 if cur[i] is None else abs(nx[i]-cur[i]))
    cur=nx
    if ch<.02: break
gone_={i for i in I_ if cur[i] is not None}
for i in gone_: new[i]=float(cur[i])
log('points under decks',len(I_),'lowered',len(gone_),'by net roads',int(low_.sum()))
# each deck goes on until it stands on the ground
def low_at(X,Y,z,hw,dx,dy):
    q=0
    for o in (-hw,-hw/2,0,hw/2,hw): r,_=bare(np.array([X-dy*o]),np.array([Y+dx*o])); q=max(q,z-r[0]) if np.isfinite(r[0]) else q
    return q
ext_n=0
for q in Ds:
    for end_ in (0,1):
        e0_=q['q'][0] if end_==0 else q['q'][-1]; e1_=q['q'][1] if end_==0 else q['q'][-2]; g_o=0; ok_=0
        while g_o<9:
            v=e0_; dx,dy=x[v]-x[e1_],y[v]-y[e1_]; l_=math.hypot(dx,dy) or 1
            if low_at(x[v],y[v],Z[v],q['hw'],dx/l_,dy/l_)<.12: ok_+=1
            else: ok_=0
            if ok_>1: break
            nx_=onward(v,e1_,.5)
            if not nx_: break
            e1_,e0_=v,nx_[0]; g_o+=1; ext_n+=1; X1,Y1,Z1=x[e0_],y[e0_],Z[e0_]
            if end_==0: q['q']=np.r_[e0_,q['q']]
            else: q['q']=np.r_[q['q'],e0_]
    k=q['q']; X_,Y_,Z_=x[k],y[k],Z[k]; kk=np.r_[True,np.hypot(np.diff(X_),np.diff(Y_))>.05]; q['x'],q['y'],q['Z']=X_[kk],Y_[kk],Z_[kk]; o_=(q['l']-q['r'])/2; dx,dy=np.gradient(q['x']),np.gradient(q['y']); l_=np.hypot(dx,dy)+1e-9; q['cx']=q['x']-dy/l_*o_; q['cy']=q['y']+dx/l_*o_
log('points',len(Q),'set',len(new),'decks went on by',ext_n,'pieces')
# the ground before each end of a deck is as wide as the deck
pads=0; abut=[]
for q in Ds:
    for k0,k1 in ((0,1),(-1,-2)):
        dx,dy=q['x'][k0]-q['x'][k1],q['y'][k0]-q['y'][k1]; l_=math.hypot(dx,dy) or 1; dx/=l_; dy/=l_; X_,Y_,Z_=q['x'][k0],q['y'][k0],q['Z'][k0]; W_=q['l']+q['r']; oc=(q['l']-q['r'])/2*(1 if k0==-1 else -1); X_-=dy*oc; Y_+=dx*oc; r_,_=bare(np.array([X_]),np.array([Y_]))
        v9=q['q'][k0]; dead=link.indptr[v9+1]-link.indptr[v9]==1 and not netm[v9] and not (r_[0]>Z_)      # the road ends in the air (the edge of the map, a building): an abutment stands there
        if dead and not abs(r_[0]-Z_)<.6: abut.append((q['n'],round(float(X_)),round(float(Y_)),round(float(Z_-r_[0]),1)))
        elif not abs(r_[0]-Z_)<.6: continue
        R_=W_*.45+CELL*1.5+(20 if dead else 0); I9=[(i,j) for i in range(math.floor((X_-R_+OFX)/CELL),math.ceil((X_+R_+OFX)/CELL)+1) for j in range(math.floor((Y_-R_+OFY)/CELL),math.ceil((Y_+R_+OFY)/CELL)+1)]; P9=np.array(I9); gx9,gy9=gx(P9[:,0]),gy(P9[:,1]); t9=(gx9-X_)*dx+(gy9-Y_)*dy; o9=-(gx9-X_)*dy+(gy9-Y_)*dx; v9_,e9_,_,z9_=roads_at(gx9,gy9); had9=cell(P9[:,0],P9[:,1],0)*STEP; b9=np.nan_to_num(cell(P9[:,0],P9[:,1],2)).astype(int)
        ok9=(t9<CELL*1.05+(20 if dead else 0))&(t9>-CELL*1.05*(1.7 if dead else 1))&(np.abs(o9)<W_*.45+CELL)&~((e9_<.6)&(np.abs(z9_-Z_)>.6))&(np.isfinite(had9)|dead)&~((b9&1)>0); had9=np.where(np.isfinite(had9),had9,-99)
        for u in np.flatnonzero(ok9):
            z0=new.get(I9[u],had9[u]); 
            if abs(z0-Z_)>.25: new[I9[u]]=float(Z_); pads+=1
log('points before the ends of decks',pads,'abutments',abut)
# a deck must land on the ground or meet the net at its height; otherwise the place keeps what it had
DROP=json.load(open('drop.json')) if os.path.exists('drop.json') else []; EA=np.array(json.load(open('ends.json'))); TA_=cKDTree(EA[:,:2]); allE=np.array([[q['x'][k],q['y'][k],q['Z'][k],i] for i,q in enumerate(Ds) for k in (0,-1)]).reshape(-1,4); TB_=cKDTree(allE[:,:2]) if len(allE) else None; bad_=[]; why_={}
for i,q in enumerate(Ds):
    w_=[]
    for end_ in (0,1):
        k0,k1=(0,1) if end_==0 else (-1,-2); dx,dy=q['x'][k0]-q['x'][k1],q['y'][k0]-q['y'][k1]; l_=math.hypot(dx,dy) or 1; dx/=l_; dy/=l_; X_,Y_,Z_=q['x'][k0],q['y'][k0],q['Z'][k0]; W_=q['w'] if 'w' in q else q['l']+q['r']; off9=0
        for o in (-.45,0,.45): r_,_=bare(np.array([X_-dy*o*W_]),np.array([Y_+dx*o*W_])); off9=max(off9,abs(r_[0]-Z_))
        fits=lambda o: abs(bare(np.array([X_-dy*o]),np.array([Y_+dx*o]))[0][0]-Z_)
        ondeck=any(allE.shape[0] and q2 is not q and (lambda d_: d_.min()<1.2 and abs(q2['Z'][d_.argmin()]-Z_)<.3)(np.hypot(q2['x']-X_,q2['y']-Y_)) for q2 in Ds if abs(q2['x'][0]-X_)<600)
        dn_,jn_=TD.query([X_+dx*1.5,Y_+dy*1.5],k=6); okn=(dn_<DK[jn_,3]/2+1)&(np.abs(DK[jn_,2]-Z_)<.5)
        if not ondeck and off9>.55:      # the deck of the net begins a few metres on: as far as there
            dn_,jn_=TD.query([X_,Y_],k=30); fw=(DK[jn_,0]-X_)*dx+(DK[jn_,1]-Y_)*dy; ok8=(dn_<13)&(fw>.55*dn_)&(np.abs(DK[jn_,2]-Z_)<.25+.12*dn_)
            if ok8.any() and (not okn.any() or fw[ok8].min()>.4):
                j8=jn_[ok8][dn_[ok8].argmin()]; e8,o8=float((DK[j8,0]-X_)*dx+(DK[j8,1]-Y_)*dy)+1.2,0; ins=lambda a,v: np.r_[v,a] if end_==0 else np.r_[a,v]
                
                far9=[j9 for j9 in (j8-1,j8+1) if 0<=j9<len(DK) and DK[j9,5]==DK[j8,5] and math.hypot(DK[j9,0]-DK[j8,0],DK[j9,1]-DK[j8,1])<9 and (DK[j9,0]-DK[j8,0])*dx+(DK[j9,1]-DK[j8,1])*dy>0][:1]
                for j9 in [j8]+far9: q['x']=ins(q['x'],DK[j9,0]); q['y']=ins(q['y'],DK[j9,1]); q['Z']=ins(q['Z'],DK[j9,2]); q['q']=ins(q['q'],q['q'][k0]).astype(int)
                okn=ok8
        if ondeck or okn.any(): off9=0; q.setdefault('on',[]).append(end_)
        if not ondeck and not okn.any() and .55<fits(0)<1.7: q['Z'][k0]=Z_=float(bare(np.array([X_]),np.array([Y_]))[0][0]); off9=max(fits(o*W_) for o in (-.45,0,.45)); q['down']=1      # the end comes down to the street it ends on
        if not ondeck and not okn.any() and fits(0)<.55:      # a side over the lower street beside it: there the deck is narrower, without a sidewalk
            sgn=lambda sd_: 1 if (sd_=='l')==(end_==1) else -1; ot={'l':'r','r':'l'}; at9=lambda sd_: fits(sgn(sd_)*(.95*q[sd_]-.05*q[ot[sd_]])); lo9=.62*q['hw']
            for _ in range(60):
                b9_=[sd_ for sd_ in ('l','r') if at9(sd_)>.5 and q[sd_]>lo9]
                if not b9_: break
                for sd_ in b9_: q[sd_]=max(lo9,q[sd_]-.35)
            off9=0; f9=[at9('l'),at9('r')]; q['side']=q.get('side',0)+(max(f9)>.55)
            if max(f9)>.55: w_.append('a side in the air')
        j=TA_.query_ball_point([X_,Y_],.6); met=[abs(EA[v,2]-Z_) for v in j]
        v9=q['q'][k0]; bynet=netm[link.indices[link.indptr[v9]:link.indptr[v9+1]]].any() or netm[v9]
        if bynet and off9>.55 and os.environ.get('DBG2'): v8=TD.query([X_,Y_],k=5); print('  NET',q['n'],round(float(X_)),round(float(Y_)),round(float(Z_),1),'ground',round(float(off9),1),'net',[(round(float(d8),1),round(float(DK[j8,2]-Z_),1),DK[j8,3],int(DK[j8,5]),int(DK[j8,6])) for d8,j8 in zip(*v8)])
        if bynet and off9>.55: w_.append('goes on as a deck of the net')
        elif met and max(met)>.3: w_.append('net step')
        elif met and max(met)<=.3:
            for v in j: q['Z'][k0]=EA[v,2]
        elif off9>.55:
            w_.append('a stub in the air' if link.indptr[v9+1]-link.indptr[v9]==1 else 'no landing')
            if os.environ.get('DBG2'): fr=[round(float(Z_-bare(np.array([X_-dy*o*W_]),np.array([Y_+dx*o*W_]))[0][0]),1) for o in (-.45,0,.45)]; o9=[j2 for j2 in TB_.query_ball_point([X_,Y_],W_) if allE[j2,3]!=i]; v9=q['q'][k0]; print('  NL',q['n'],round(X_),round(Y_),'w',round(W_,1),'Z-ground',fr,'other deck ends',[(Ds[int(allE[j2,3])]['n'],round(allE[j2,2]-Z_,1)) for j2 in o9][:3],'nodes on',[(name[u],'over' if over[u] else 'net' if netm[u] else 'lie',round(float(Z[u]-Z_),1)) for u in link.indices[link.indptr[v9]:link.indptr[v9+1]]])
    ds=np.maximum(.1,np.hypot(np.diff(q['x']),np.diff(q['y']))); Zq=q['Z']=np.array(q['Z'],float); q['Z0']=Zq.copy()
    for _ in range(400):                 # no step in a deck: what is too steep spreads along it, the ends stay
        sl=np.diff(Zq)/ds
        if np.abs(sl).max()<.23 or len(Zq)<3: break
        i0=int(np.abs(sl).argmax()); over_=(abs(sl[i0])-.2)*ds[i0]*np.sign(sl[i0])/2
        if i0>0: Zq[i0]+=over_
        if i0+1<len(Zq)-1: Zq[i0+1]-=over_
    sl=np.abs(np.diff(Zq))/ds; q['mv']=float(np.abs(Zq-q['Z0']).max())
    if sl.max()>.3: w_.append('steep')
    if any(math.hypot(d_[0]-q['x'][e_],d_[1]-q['y'][e_])<14 and d_[2]==q['n'] for d_ in DROP for e_ in (0,-1)): w_.append('one falls there')
    q['why']=w_
    if w_: bad_.append(i); [why_.__setitem__(k,why_.get(k,0)+1) for k in w_]
log('decks',len(Ds),'that do not fit',len(bad_),why_)
if bad_ and '--rest' not in sys.argv:
    allun=np.concatenate([Ds[i]['q'] for i in bad_]); un=np.concatenate([Ds[i]['q'] for i in bad_ if Ds[i]['why'] not in (['goes on as a deck of the net'],['a stub in the air'])]+[np.zeros(0,int)]).astype(int); un=un if len(un) else allun[:1]; dn9=cKDTree(np.c_[x[un],y[un]]).query(np.c_[x,y])[0]; m9=np.isin(cc,np.unique(cc[use&(dn9<25)]))&use&(dn9<130); st9=[(int(k9),Ds[i]['n']) for i in bad_ if Ds[i]['why']==['a stub in the air'] for k9 in Ds[i]['q']]; sn9=np.array([k9 for k9,_ in st9],int); m9[sn9]=True; app=lambda f,R9: np.save(f,np.r_[np.load(f),R9] if os.path.exists(f) else R9); app('noover.npy',np.c_[x[allun],y[allun]]); app('revert_d.npy',np.r_[np.c_[x[m9],y[m9]],np.c_[x[un],y[un]]]); log('again without them: nodes',int(m9.sum())); sys.stdout.flush(); sys.exit() if os.environ.get('DBG2') else os.execv(sys.executable,[sys.executable]+sys.argv)
Ds=[q for i,q in enumerate(Ds) if i not in set(bad_)]
for q in Ds: o_=(q['l']-q['r'])/2; q['cx']=q['x']-np.gradient(q['y'])/(np.hypot(np.gradient(q['x']),np.gradient(q['y']))+1e-9)*o_; q['cy']=q['y']+np.gradient(q['x'])/(np.hypot(np.gradient(q['x']),np.gradient(q['y']))+1e-9)*o_; q['w']=q['l']+q['r']
log('ends on another deck',sum(len(q.get('on',[])) for q in Ds),'with a side in the air',sum(q.get('side',0) for q in Ds))
# ------------------------------------------------ the walls beside them
wallrun=[]; ST={}      # per node and side: position, inner and outer height
for sd in (0,1):
    sg=1 if sd==0 else -1; v=ag; b=np.where(np.isfinite(tr[v,sd]),tr[v,sd],c[v,sd]+.4); inn=Z[v]; at=lambda o: (x[v]-uy[v]*sg*o,y[v]+ux[v]*sg*o); pos=b.copy(); outz=np.full(len(v),np.nan); settled=np.zeros(len(v),bool); off_=np.zeros(len(v),bool)
    for k_ in range(56):      # another roadway before the edge?
        oo=1.+k_*.5+0*b; t=(oo<b+4.2)&~settled; X,Y=at(oo); q,e,_,zq=roads_at(X,Y,k=24); other=(e<oo-w[v]/2-.01)&(e<np.where(rk[q]>=5,1.2,3.2)); same=np.abs(zq-inn)<.7; hit=t&other&~same; pos[hit]=oo[hit]; outz[hit]=zq[hit]; settled|=hit; st=t&other&same&(oo<b+2.8)&(oo>w[v]/2-.6); off_|=st&~hit; settled|=st
    X,Y=at(b+2.8); nz_,cnt=bare(X,Y); o_=b+2.8; k=np.clip(np.round(o_/W0).astype(int),0,KM); prof=a[v,KM+sg*k]; X2,Y2=at(b+4.2); nz2,cnt2=bare(X2,Y2); k2=np.clip(np.round((b+4.2)/W0).astype(int),0,KM); prof2=a[v,KM+sg*k2]; o1=np.where(cnt>0,nz_,prof); o2=np.where(cnt2>0,nz2,prof2); far=np.where(np.abs(o2-inn)>np.abs(o1-inn),o2,o1); outz=np.where(settled&np.isfinite(outz),outz,np.where(np.isfinite(tr[v,sd])&has[v],np.maximum(o1,o2),far)); on=~off_&(np.abs(outz-inn)>.7)&np.isfinite(outz); PX,PY=at(pos)
    # not on the roadway of another street, nor inside a bend of the own one
    q,e,_,zq=roads_at(PX,PY,k=24); own=pos-w[v]/2; on&=~(e<own-1.1); sdb=np.nan_to_num(cell(np.round((PX+OFX)/CELL).astype(int),np.round((PY+OFY)/CELL).astype(int),2)).astype(int); on&=~((sdb&2)>0)
    for k in range(len(v)): ST[int(v[k]),sd]=(PX[k],PY[k],inn[k],outz[k],bool(on[k]),pos[k])
if os.environ.get('DBG'):
    X0,Y0,R_=map(float,os.environ['DBG'].split(','))
    for v in ag:
        if math.hypot(x[v]-X0,y[v]-Y0)<R_: print(name[v],int(pc[v]),round(x[v]),round(y[v]),'Z',round(Z[v],1),'c',np.round(c[v],1),'tr',tr[v],[tuple(np.round(ST[int(v),k],1)) for k in (0,1)])
def level9(p): z9=bare(np.array([p[0],p[0]+3,p[0]-3,p[0],p[0]]),np.array([p[1],p[1],p[1],p[1]+3,p[1]-3]))[0]; return float(z9[0]) if np.isfinite(z9).all() and np.ptp(z9)<.5 and z9[0]>p[4]+.6 else p[4]      # a wall ends at the height of the ground there, on both sides
runs=[]
for i in np.unique(pc[ag]):
    I=np.arange(first[i],first[i+1])
    for sd in (0,1):
        run=[]; 
        def end():
            global run
            if len(run)>1: runs.append((P[i]['t'],[q for q in run]))
            run=[]
        prev=None
        for v in I:
            s_=ST.get((int(v),sd))
            if s_ is None: end(); prev=None; continue
            pt=(s_[0],s_[1],s_[3],s_[2]) if sd==0 else (s_[0],s_[1],s_[2],s_[3])
            if s_[4]:
                if not run and prev is not None and math.hypot(prev[0]-pt[0],prev[1]-pt[1])<4: z9=level9(prev); run.append((prev[0],prev[1],z9,z9))
                if run and math.hypot(run[-1][0]-pt[0],run[-1][1]-pt[1])<1.2: pass
                elif run and math.hypot(run[-1][0]-pt[0],run[-1][1]-pt[1])>9: end(); run=[pt]
                else: run.append(pt)
            else:
                if run and math.hypot(run[-1][0]-pt[0],run[-1][1]-pt[1])<4: z9=level9((pt[0],pt[1],0,0,s_[2])); run.append((pt[0],pt[1],z9,z9))
                end()
            prev=(s_[0],s_[1],0,0,s_[2])
        end()
# where both roads made the same wall it stands once
def leng(q): return sum(math.hypot(q[k+1][0]-q[k][0],q[k+1][1]-q[k][1]) for k in range(len(q)-1))
runs.sort(key=lambda q:-leng(q[1])); GR={}; once=[]; twice=0
def norm(q):
    q=np.array(q); d=np.gradient(q[:,:2],axis=0); l=np.hypot(d[:,0],d[:,1])+1e-9; s_=np.sign(q[:,2]-q[:,3]); return np.c_[-d[:,1]/l*s_,d[:,0]/l*s_]
for t,q in runs:
    N_=norm(q); keep=[]
    for p_,n_ in zip(q,N_):
        hit=False; a_,b_=int(p_[0]//4),int(p_[1]//4)
        for i in (-1,0,1):
            for j in (-1,0,1):
                for o_ in GR.get((a_+i,b_+j),()):
                    if math.hypot(o_[0]-p_[0],o_[1]-p_[1])<2.6 and o_[2]*n_[0]+o_[3]*n_[1]>.8: hit=True
        keep.append(not hit)
    twice+=len(keep)-sum(keep); run=[]; mine_=[]
    for k,p_ in enumerate(q):
        if keep[k]: run.append(p_)
        else:
            if len(run)>1 and leng(run)>2.5: mine_.append(run)
            run=[]
    if len(run)>1 and leng(run)>2.5: mine_.append(run)
    for m_ in mine_:
        once.append((t,m_)); n2=norm(m_); 
        for k in range(len(m_)-1):
            L_=math.hypot(m_[k+1][0]-m_[k][0],m_[k+1][1]-m_[k][1]); c_=max(1,int(L_/1.2))
            for u in range(c_+1): X_=m_[k][0]+(m_[k+1][0]-m_[k][0])*u/c_; Y_=m_[k][1]+(m_[k+1][1]-m_[k][1])*u/c_; GR.setdefault((int(X_//4),int(Y_//4)),[]).append((X_,Y_,n2[k][0],n2[k][1]))
runs=once; log('points of walls that stood twice',twice)
log('new pieces of wall',len(runs),'metres',round(sum(math.hypot(q[k+1][0]-q[k][0],q[k+1][1]-q[k][1]) for _,q in runs for k in range(len(q)-1))))
# old walls: gone where the road runs now, or close beside its new edge
TF=cKDTree(np.array([(gx(i),gy(j)) for i,j in gone_]) if gone_ else np.zeros((1,2))); TA=cKDTree(np.c_[x[ag],y[ag]]); walls={}; cutm=0
for t,q in GI.items():
    tx,ty=map(int,t.split('/')); x0,y0=tx*SIZE-OFX,(R0N-1-ty)*SIZE-OFY; res=[]; touched=False
    for p in q['walls']:
        p=np.array(p).reshape(-1,4); S=[p[0]]
        for k in range(len(p)-1):
            l_=math.hypot(*(p[k+1,:2]-p[k,:2])); m_=max(1,int(l_/1.5))
            for u in range(1,m_+1): S.append(p[k]+(p[k+1]-p[k])*u/m_)
        S=np.array(S); X,Y=S[:,0]+x0,S[:,1]+y0; dn,_=TA.query(np.c_[X,Y])
        if dn.min()>26 and TF.query(np.c_[X,Y])[0].min()>12: res.append(p.tolist()); continue
        v,e,o,zr=roads_at(X,Y,k=30); sd=np.where(o>0,0,1); lat=e+w[v]/2; b=np.where(np.isfinite(tr[v,sd]),tr[v,sd],c[v,sd]+.4); gone=use[v]&(e<1e8)&(lat<b+3.)
        dx,dy=np.gradient(X),np.gradient(Y); l_=np.hypot(dx,dy)+1e-9; nx_,ny_=-dy/l_,dx/l_; L1,c1=bare(X+nx_*7,Y+ny_*7); R1,c2=bare(X-nx_*7,Y-ny_*7); dr=S[:,2]-S[:,3]; stale=(e<-.2)&(np.abs(L1-zr)<.7)&(np.abs(R1-zr)<.7)|((c1>0)|(c2>0))&(np.abs(dr)>.5)&((L1-R1)*np.sign(dr)<np.abs(dr)*.4); gone=gone|stale&((dn<26)|(TF.query(np.c_[X,Y])[0]<12))
        if not gone.any(): res.append(p.tolist()); continue
        touched=True; cutm+=gone.sum()*1.5; orig=np.zeros(len(S),bool); orig[0]=orig[-1]=True; run=[]
        for k in range(len(S)):
            if gone[k]:
                if len(run)>1: res.append([S[z].tolist() for z in run])
                run=[]
            else: run.append(k)
        if len(run)>1: res.append([S[z].tolist() for z in run])
    walls[t]=[touched,res]
def simple(p,tol=.05):
    """fewer points on straight pieces"""
    p=np.array(p,float); keep=[0]; i=0
    while i<len(p)-1:
        j=i+1
        while j+1<len(p) and math.hypot(*(p[j+1,:2]-p[i,:2]))<14:
            t=np.hypot(*(p[i+1:j+1,:2]-p[i,:2]).T)/max(1e-6,math.hypot(*(p[j+1,:2]-p[i,:2]))); 
            if np.abs(p[i]+(p[j+1]-p[i])*t[:,None]-p[i+1:j+1]).max()>tol*4: break
            j+=1
        keep.append(j); i=j
    return p[keep]
bytile={}
for t,q in runs: tx,ty=map(int,t.split('/')); x0,y0=tx*SIZE-OFX,(R0N-1-ty)*SIZE-OFY; q=np.array(q); q[:,0]=np.clip(q[:,0]-x0,0,SIZE); q[:,1]=np.clip(q[:,1]-y0,0,SIZE); bytile.setdefault(t,[]).append(simple(q))
back=lambda w_: w_[::-1][:,[0,1,3,2]]
def join(L):
    L=[np.array(q) for q in L]; more=True
    while more:
        more=False
        for i in range(len(L)):
            for j in range(i):
                for ea in (0,1):
                    for eb in (0,1):
                        a_=L[i] if ea else back(L[i]); b_=L[j] if not eb else back(L[j])
                        if math.hypot(a_[-1,0]-b_[0,0],a_[-1,1]-b_[0,1])<2.2 and abs((a_[-1,2]-a_[-1,3])-(b_[0,2]-b_[0,3]))<3.5 and abs(a_[-1,2]-b_[0,2])+abs(a_[-1,3]-b_[0,3])<4:
                            L[j]=np.r_[a_,b_[1:]] if len(b_)>1 else a_; del L[i]; more=True; break
                    if more: break
                if more: break
            if more: break
    return L
WJ={}
for t in GI:
    if not walls[t][0] and t not in bytile: continue
    L=walls[t][1]+[q.tolist() for q in bytile.get(t,[])]; L=[q for q in join(L) if len(q)>1]; WJ[t.replace('/',',')]=[[round(float(z),2) for z in np.array(q).ravel()] for q in L]
# where the map has two roadways one over the other and the ground was filled to the upper: the ground is the lower one (city heights)
for bx in json.load(open('caps.json')):
    nc=wc=0
    for i in range(math.ceil((bx[0]+OFX)/CELL),math.floor((bx[2]+OFX)/CELL)+1):
        for j in range(math.ceil((bx[1]+OFY)/CELL),math.floor((bx[3]+OFY)/CELL)+1):
            h9=float(cell(np.array([i]),np.array([j]),0)[0])*STEP
            if h9!=h9: raise SystemExit(f'no heights there {bx}')
            if new.get((i,j),h9)>bx[4]: new[(i,j)]=bx[4]; nc+=1
    for t in GI:
        tx,ty=map(int,t.split('/')); x0,y0=tx*SIZE-OFX,(R0N-1-ty)*SIZE-OFY; L=WJ.get(t.replace('/',',')) or [np.array(p).ravel().tolist() for p in walls[t][1]]; hit=False
        for p in L:
            for k in range(0,len(p),4):
                if bx[0]<p[k]+x0<bx[2] and bx[1]<p[k+1]+y0<bx[3] and max(p[k+2],p[k+3])>bx[4]: p[k+2],p[k+3]=min(p[k+2],bx[4]),min(p[k+3],bx[4]); hit=True; wc+=1
        if hit: WJ[t.replace('/',',')]=L
    log('lowered to the city heights',bx,nc,'points',wc,'of walls')
# places that stay as they are, whatever is dug beside them: old decks stand there on their walls
for hx,hy,hr in json.load(open('asis.json')):
    gone=[k for k in new if math.hypot(gx(k[0])-hx,gy(k[1])-hy)<hr]; [new.pop(k) for k in gone]; log('stays as it is',hx,hy,len(gone))
    for t in GI:
        tx,ty=map(int,t.split('/')); x0,y0=tx*SIZE-OFX,(R0N-1-ty)*SIZE-OFY; key=t.replace('/',',')
        if key not in WJ or not (x0-hr<hx<x0+SIZE+hr and y0-hr<hy<y0+SIZE+hr): continue
        def in_(p): q=np.array(p,float).reshape(-1,4); return bool((np.hypot(q[:,0]+x0-hx,q[:,1]+y0-hy)<hr).any())
        WJ[key]=[p for p in WJ[key] if not in_(p)]+[np.array(p,float).ravel().tolist() for p in GI[t]['walls'] if in_(p)]
LJ={}
for (i,j),z in new.items():
    for X_ in {(i+k)//CELLS for k in (-2,-1,0,1)}:
        for Y_ in {(j+k)//CELLS for k in (-2,-1,0,1)}:
            p,q=i-X_*CELLS+1,j-Y_*CELLS+1
            if 0<=p<M and 0<=q<M: LJ.setdefault(f'{X_},{R0N-1-Y_}',[]).extend([int(q*M+p),int(round(z/STEP))])
# a deck is no wider than the room between the walls before its ends
WP=[]
for t in GI:
    tx,ty=map(int,t.split('/')); x0,y0=tx*SIZE-OFX,(R0N-1-ty)*SIZE-OFY
    for p in WJ.get(t.replace('/',','),GI[t]['walls']):
        p=np.array(p).reshape(-1,4); 
        for k in range(len(p)-1):
            m_=max(1,int(math.hypot(*(p[k+1,:2]-p[k,:2]))/.7)); u=(np.arange(m_+1)/m_)[:,None]; g9=p[k]+(p[k+1]-p[k])*u; WP.append(np.c_[g9[:,0]+x0,g9[:,1]+y0,np.abs(g9[:,2]-g9[:,3])])
WP=np.concatenate(WP); WP=WP[WP[:,2]>.45]; TW=cKDTree(WP[:,:2]); slim=0; shut_=[]
for q in Ds:
    for end_ in (0,1):
        if end_ in q.get('on',[]): continue
        k0,k1=(0,1) if end_==0 else (-1,-2); dx,dy=q['x'][k0]-q['x'][k1],q['y'][k0]-q['y'][k1]; l_=math.hypot(dx,dy) or 1; dx/=l_; dy/=l_; I9=TW.query_ball_point([q['x'][k0],q['y'][k0]],14); 
        if not I9: continue
        v9=WP[I9][:,:2]-[q['x'][k0],q['y'][k0]]; t9=v9@[dx,dy]; o9=v9@[-dy,dx]; ok=(t9>-1.2)&(t9<4)
        for sd_ in ('l','r'):
            sg9=1 if (sd_=='l')==(end_==1) else -1; e9=(o9*sg9)[ok]; e9=e9[e9>0]
            if len(e9) and e9.min()<q[sd_]+.3:
                lim=max(.62*q['hw'],e9.min()-.3)
                if e9.min()-.3<.62*q['hw']: shut_.append((q['n'],round(float(q['x'][k0])),round(float(q['y'][k0])),round(float(e9.min()),1)))
                if lim<q[sd_]: q[sd_]=lim; slim+=1
log('sides of decks between walls',slim,'walls across',shut_)
for q in Ds: o_=(q['l']-q['r'])/2; l_=np.hypot(np.gradient(q['x']),np.gradient(q['y']))+1e-9; q['cx']=q['x']-np.gradient(q['y'])/l_*o_; q['cy']=q['y']+np.gradient(q['x'])/l_*o_; q['w']=q['l']+q['r']
json.dump(LJ,open(OUT+'/level.json','w')); json.dump(WJ,open(OUT+'/walls.json','w')); json.dump([dict(n=q['n'],w=round(float(q['w']),1),foot=0,x=np.round(q['cx'],2).tolist(),y=np.round(q['cy'],2).tolist(),Z=np.round(q['Z'],2).tolist()) for q in Ds],open(OUT+'/decks.json','w')); np.savez_compressed(OUT+'/state.npz',over=over,use=use,c=c,tr=tr)
log('squares of points',len(LJ),'of walls',len(WJ),'old wall taken away',round(cutm),'m')
