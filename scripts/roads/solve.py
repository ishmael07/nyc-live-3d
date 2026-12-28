# How high every roadway runs: the heights along it change as little as they can, so that no street climbs more than its kind may, and streets that meet do so at one height. A linear programme over all points near a step (run.sh).
from net import *
PRE=os.environ.get('PRE','road'); P=pieces(PRE+'.jsonl'); log('read',len(P)); G=graph(P); x,y,pc,first,A,B,D=(G[k] for k in ('x','y','pc','first','A','B','D')); n=len(x); g=lambda k: np.concatenate([p[k] for p in P]); att=lambda f: np.array([f(p) for p in P])[pc]
h=g('h'); nz=g('nz'); nk=g('nk'); hole=g('hole')>0; wet=g('wet')>0; br=att(lambda p:p['s']=='b'); rk=att(lambda p:RANK[p['c']]); w=att(lambda p:p['w'] or 7); cls=att(lambda p:p['c']); name=att(lambda p:p['n']); prof=np.concatenate([p['a'] for p in P])
along=np.arange(len(A))<np.flatnonzero(np.r_[np.diff(A)<0,True])[0]+1; al=pc[A]==pc[B]
netm=np.isfinite(nz)
if os.path.exists('mis.npy') and '--first' not in sys.argv: netm&=~np.load('mis.npy'); nz=np.where(netm,nz,np.nan)
EN=json.load(open('ename.json')); nn=g('nn'); ek=np.array([EN.get(str(int(k)),['','',0,0,'',0])[0] if k==k and k>=0 else '' for k in nn]); wrong=netm&(rk<5)&~br&(ek!=name)&(nz-h>2.5); pf=np.bincount(pc,netm,len(P))/np.maximum(1,np.bincount(pc,minlength=len(P))); wrong|=netm&~br&(nz-h>2.5)&(pf[pc]<.6); netm&=~wrong; nz=np.where(netm,nz,np.nan); log('streets under a raised road',int(wrong.sum()))

for key,L in json.load(open('bridgefix.json')).items():      # the end of a great bridge that the net lets down too early
    L=np.array(L); m=np.array([EN.get(str(int(k)),['']*5)[4]==key if k==k and k>=0 else False for k in nn])&netm&(x>L[0,0]-1); nz[m]=np.interp(x[m],L[:,0],L[:,2])
ds=np.zeros(n); np.add.at(ds,A[al],D[al]/2); np.add.at(ds,B[al],D[al]/2)
wh=np.where(netm,0,np.where(hole,0,1.))*ds; LK=json.load(open('links.json')); LK={(t,i) for t,L in LK.items() for i in L}; lk=att(lambda p:(p['t'],p['ri']) in LK)
AA=sp.csr_matrix((np.ones(len(A)),(A,B)),(n,n)); AA=AA+AA.T; bb=np.flatnonzero(br&~netm); kb,cb=connected_components(AA[bb][:,bb],False); low=np.ones(len(bb),bool); gr0=~br&~netm&~hole&np.isfinite(h)
nbh=[[] for _ in range(kb)]; C=AA[bb].tocoo()
for u,v in zip(C.row,C.col):
    if gr0[v]: nbh[cb[u]].append(v)
for q,u in enumerate(bb):
    L=nbh[cb[q]]
    if L: L=np.array(L); dd=np.hypot(x[L]-x[u],y[L]-y[u])+.5; low[q]=abs(h[u]-(h[L]/dd**2).sum()/(1/dd**2).sum())>1.5
fl_=np.zeros(n); fl_[bb]=np.where(low,.02,.6); m=br&~netm; wh[m]*=fl_[m]; wh[lk&~netm]*=.5; wh[wet&~netm]*=.1
i=np.flatnonzero(al); st=i[(np.abs(h[A[i]]-h[B[i]])>np.maximum(.35,.3*D[i]))]; near=np.zeros(n,bool); near[A[st]]=near[B[st]]=True; SP=np.load('steps.npy'); Ts=cKDTree(SP); sd_=Ts.query(np.c_[x,y])[0]; near|=(sd_<3.2); forced=(sd_<9)&~netm; WS=np.load('wsteps.npy'); tx_=np.zeros(n); ty_=np.zeros(n); f9=np.flatnonzero(pc[A]==pc[B])
for e9 in (A,B): np.add.at(tx_,e9[f9],x[B[f9]]-x[A[f9]]); np.add.at(ty_,e9[f9],y[B[f9]]-y[A[f9]])
l9=np.hypot(tx_,ty_)+1e-9; tx_/=l9; ty_/=l9; walk=np.zeros(n,bool)
for (X9,Y9,_),L9 in zip(WS,cKDTree(np.c_[x,y]).query_ball_point(WS[:,:2],24)):
    if L9: L9=np.array(L9); walk[L9[(np.abs((X9-x[L9])*tx_[L9]+(Y9-y[L9])*ty_[L9])<5)&(np.abs(-(X9-x[L9])*ty_[L9]+(Y9-y[L9])*tx_[L9])<w[L9]/2+4.5)]]=True
forced|=walk&~netm; log('beside steps in sidewalks',int(walk.sum())); wh[near]*=.3
# a street that passes a bridge on which it does not end: nobody knows from the ground whose height that is
bi=np.flatnonzero(br&~netm); lo_=np.flatnonzero(~br&~netm); TB_=cKDTree(np.c_[x[bi],y[bi]]); q_=TB_.query_ball_point(np.c_[x[lo_],y[lo_]],14); ends=np.zeros(n,bool); jn=np.flatnonzero(pc[A]!=pc[B]); ends[A[jn]]=ends[B[jn]]=True; und=np.zeros(n,bool)
vx=np.zeros(n); vy=np.zeros(n); f_=np.flatnonzero(al)
for e_ in (A,B): np.add.at(vx,e_[f_],x[B[f_]]-x[A[f_]]); np.add.at(vy,e_[f_],y[B[f_]]-y[A[f_]])
vl=np.hypot(vx,vy)+1e-9; vx/=vl; vy/=vl; ncl,ccl=connected_components(sp.csr_matrix((np.ones(al.sum()),(A[al],B[al])),(n,n))+sp.csr_matrix((np.ones(len(jn)),(A[jn],B[jn])),(n,n)),False); near2=AA
for u,L in zip(lo_,q_):
    if not L: continue
    L=bi[np.array(L)]; t_=np.abs((x[u]-x[L])*vx[L]+(y[u]-y[L])*vy[L]); o_=np.abs(-(x[u]-x[L])*vy[L]+(y[u]-y[L])*vx[L]); hit_=(t_<2.2)&(o_<w[L]/2+6)&(np.abs(vx[u]*vx[L]+vy[u]*vy[L])<.9)
    if hit_.any(): und[u]=True
# not where it does end on the bridge or at its foot: within 9 m along the net of streets
e0=np.flatnonzero(br); reach_=np.zeros(n); reach_[e0]=1
for _ in range(4): reach_=np.maximum(reach_,(AA@reach_>0))
und&=(reach_==0); wh[und]*=.02; log('streets under bridges',int(und.sum()))
wn=np.where(netm,100.,0)*ds
S=spots(); T=cKDTree(np.c_[x,y]); lo=np.array([x.min(),y.min()])-9; hi=np.array([x.max(),y.max()])+9; S=S[(S[:,:2]>lo).all(1)&(S[:,:2]<hi).all(1)]; dd,jj=T.query(S[:,:2],k=6,distance_upper_bound=4.0); sn,sz,sw=[],[],[]; O0=np.where(netm,nz,h)
J=json.load(open('rails.json')); RL=np.array([r for r in J['rails'] if r[2]>2.5]); DK=np.array(J['decks']); bb=np.flatnonzero(br); xy=S[:,:2]; TB=cKDTree(np.c_[x[bb],y[bb]]); over=(cKDTree(RL[:,:2]).query(xy)[0]<10)|(cKDTree(DK[:,:2]).query(xy)[0]<9)|(TB.query(xy)[0]<14); stn=cKDTree(np.c_[x[near],y[near]]); byfault=stn.query(xy)[0]<130
for q in range(len(S)):
    j=jj[q,0]
    if not np.isfinite(dd[q,0]) or netm[j] and not br[j]: continue
    if not br[j] and np.isfinite(O0[j]) and abs(S[q,2]-O0[j])>1.5 and (over[q] or not byfault[q]): continue
    seen=set(); L=[(dd[q,k],jj[q,k]) for k in range(6) if np.isfinite(dd[q,k])]; 
    for k0,(d,j) in enumerate(L):
        if pc[j] in seen or d>L[0][0]+1.5: continue
        if k0!=0 and br[j]!=br[jj[q,0]]: continue
        seen.add(pc[j]); sn.append(j); sz.append(S[q,2]); sw.append(6.)
sn,sz,sw=np.array(sn,int),np.array(sz),np.array(sw); log('spots on streets',len(sn),'off by over 1 m',int((np.abs(sz-np.where(netm,nz,h)[sn])>1).sum()))
# where three heights in a row say that the ground is wrong, it does not count
e=sz-O0[sn]; mac=np.array([EN.get(str(int(k)),['']*5)[4]=='macombs' if k==k and k>=0 else False for k in nn]); ob=np.flatnonzero((np.abs(e)>1.8)&(~br[sn]&~netm[sn])); T2=cKDTree(np.c_[x[sn],y[sn]]); runs=[]
for i in ob:
    near_=[j for j in T2.query_ball_point([x[sn[i]],y[sn[i]]],95) if name[sn[j]]==name[sn[i]] and cls[sn[j]]==cls[sn[i]] and netm[sn[j]]==netm[sn[i]]]; agree=[j for j in near_ if abs(e[j]-e[i])<2.5]; good=[j for j in near_ if abs(e[j])<1.2 and pc[sn[j]]==pc[sn[i]] and math.hypot(x[sn[j]]-x[sn[i]],y[sn[j]]-y[sn[i]])<40]
    if len(agree)<2 or good: continue
    runs.append(i); q=np.array(T.query_ball_point([x[sn[i]],y[sn[i]]],48)); q=q[(name[q]==name[sn[i]])&(netm[q]==netm[sn[i]])]
    # only along the own line
    X=np.array([x[sn[i]],y[sn[i]]]); qq=q[[pc[k]==pc[sn[i]] or np.min(np.hypot(x[sn[agree]]-x[k],y[sn[agree]]-y[k]))<4 for k in q]]; wh[qq]*=.02; wn[qq]*=.02; near[sn[i]]=True
bs=np.flatnonzero(br[sn]&~netm[sn]&(np.abs(e)>2)); print('heights of bridges without a deck',len(bs))
log('spots that count against the ground',len(runs)); print(sorted({(round(x[sn[i]]/100)*100,round(y[sn[i]]/100)*100,name[sn[i]],round(float(e[i]),1)) for i in runs}))
# how steep: by class, more where the ground itself runs evenly steeper
cap=np.where(lk,.13,np.where(rk>=5,.075,.13)); obs=np.zeros(n); 
e=np.flatnonzero(al); s_=np.abs(h[A[e]]-h[B[e]])/D[e]; far=np.zeros(n,bool); ok=np.isfinite(s_)
adj=sp.csr_matrix((np.ones(len(e)),(A[e],B[e])),(n,n)); adj=adj+adj.T; nb=near.astype(float); 
for _ in range(4): nb=np.maximum(nb,(adj@nb>0))
v=np.where(ok,s_,0); m=np.zeros(n); np.maximum.at(m,A[e],v); np.maximum.at(m,B[e],v); m[nb>0]=0; cap=np.maximum(cap,np.minimum(.24,m*1.08)); 
for _ in range(2): cap=np.maximum(cap,np.where(rk<5,np.asarray((adj@sp.diags(np.where(nb>0,0,cap))).max(1).todense()).ravel(),0))
ce=np.maximum(cap[A],cap[B])
# two roadways of one street lie side by side
pr=T.query_pairs(15,output_type='ndarray'); a,b=pr.T; ok=(pc[a]!=pc[b])&(name[a]==name[b])&(name[a]!='')&(br[a]==br[b]); a,b=a[ok],b[ok]; ux=np.zeros(n); uy=np.zeros(n); f=np.flatnonzero(al); np.add.at(ux,A[f],x[B[f]]-x[A[f]]); np.add.at(ux,B[f],x[B[f]]-x[A[f]]); np.add.at(uy,A[f],y[B[f]]-y[A[f]]); np.add.at(uy,B[f],y[B[f]]-y[A[f]]); l=np.hypot(ux,uy)+1e-9; ux/=l; uy/=l; dx,dy=x[b]-x[a],y[b]-y[a]; dl=np.hypot(dx,dy)+1e-9; ok=(np.abs(ux[a]*ux[b]+uy[a]*uy[b])>.95)&(np.abs(dx*ux[a]+dy*uy[a])<1.6)&(dl>3); ta,tb=a[ok],b[ok]; log('pairs of roadways',len(ta))
O=np.where(netm,nz,h)
adjA=sp.csr_matrix((np.ones(len(A)),(A,B)),(n,n)); nc,comp=connected_components(adjA+sp.csr_matrix((np.ones(len(ta)),(ta,tb)),(n,n)),False); log('parts',nc)
Z=O.copy(); order=np.argsort(comp,kind='stable'); cut=np.r_[0,np.flatnonzero(np.diff(comp[order]))+1,n]
ec=comp[A]; eo=np.argsort(ec,kind='stable'); ecut=np.searchsorted(ec[eo],np.arange(nc+1)); tc=comp[ta]; to=np.argsort(tc,kind='stable'); tcut=np.searchsorted(tc[to],np.arange(nc+1)); sc=comp[sn]; so=np.argsort(sc,kind='stable'); scut=np.searchsorted(sc[so],np.arange(nc+1)); idx=np.zeros(n,int); fails=0
for c in range(nc):
    I=order[cut[c]:cut[c+1]]; m=len(I); idx[I]=np.arange(m); ee=eo[ecut[c]:ecut[c+1]]; te=to[tcut[c]:tcut[c+1]]; se=so[scut[c]:scut[c+1]]
    a,b=idx[A[ee]],idx[B[ee]]; lim=ce[ee]*D[ee]+np.where(al[ee],0,.02); of=np.where(np.isfinite(O[I]),O[I],0)
    if not len(ee) and not len(se): continue
    if (np.abs(O[I][a]-O[I][b])<=lim).all() and (np.abs(sz[se]-O[sn[se]])<1).all() and np.isfinite(O[I]).all(): continue
    wo=np.where(np.isfinite(O[I]),np.where(netm[I],wn[I],wh[I]),0); k1,k2,k3=np.flatnonzero(wo>0),len(te),len(se); se2=np.flatnonzero(lk[A[ee]]&lk[B[ee]]); u1=len(k1); k4=len(se2); N=m+u1+k2+k3+k4; cost=np.r_[np.zeros(m),wo[k1],np.full(k2,.8),sw[se],np.full(k4,30.)]; SL=sp.csr_matrix((np.ones(k4),(se2,m+u1+k2+k3+np.arange(k4))),(len(ee),N)); 
    def dif(p,q,s,base): r=np.arange(len(p)); return sp.csr_matrix((np.r_[np.ones(len(p)),-np.ones(len(p))],(np.r_[r,r],np.r_[p,q])),(len(p),N))
    M1=dif(a,b,0,0); E1=sp.csr_matrix((np.ones(u1),(np.arange(u1),k1)),(u1,N)); U1=sp.csr_matrix((np.ones(u1),(np.arange(u1),m+np.arange(u1))),(u1,N)); rows=[M1-SL,-M1-SL,E1-U1,-E1-U1]; rhs=[lim,lim,of[k1],-of[k1]]
    if k2: M2=dif(idx[ta[te]],idx[tb[te]],0,0); U2=sp.csr_matrix((np.ones(k2),(np.arange(k2),m+u1+np.arange(k2))),(k2,N)); rows+=[M2-U2,-M2-U2]; rhs+=[np.zeros(k2)]*2
    if k3: E3=sp.csr_matrix((np.ones(k3),(np.arange(k3),idx[sn[se]])),(k3,N)); U3=sp.csr_matrix((np.ones(k3),(np.arange(k3),m+u1+k2+np.arange(k3))),(k3,N)); rows+=[E3-U3,-E3-U3]; rhs+=[sz[se],-sz[se]]
    r=linprog(cost,A_ub=sp.vstack(rows).tocsr(),b_ub=np.concatenate(rhs),bounds=[(-30,140)]*m+[(0,None)]*(N-m),method='highs')
    if r.status: fails+=1; print('part',c,m,r.message[:80]); continue
    Z[I]=r.x[:m]
    if m>20000: log('part',c,m,'solved')
log('solved, failed',fails); d=np.abs(Z-O); d[~np.isfinite(d)]=9; mv=d>.12; e=np.flatnonzero(mv[A]&mv[B]); k_,cc=connected_components(sp.csr_matrix((np.ones(len(e)),(A[e],B[e])),(n,n)),False); src=near|(np.isfinite(O)&False); hit=np.zeros(k_,bool); hit[cc[src&mv]]=True; use=mv&hit[cc]; big=np.zeros(k_); np.maximum.at(big,cc[np.isfinite(O)],d[np.isfinite(O)]); use&=big[cc]>.3; use&=~netm; use|=forced&np.isfinite(Z); mis=netm&(np.abs(Z-nz)>1.2)&((np.abs(Z-h)<1.2)|(np.abs(Z-h)<np.abs(Z-nz)-1)); print('not on the road of the net after all',mis.sum())
if '--first' in sys.argv: np.save('mis.npy',mis); sys.exit()
ZL=Z.copy(); Z=np.where(use,Z,O); print('regions',len(np.unique(cc[use])),'nodes',use.sum(),'km',round(ds[use].sum()/1000,1)); np.savez_compressed('solved.npz',netm=netm,ZL=ZL,Z=Z,O=O,near=near,nb=nb,use=use,cc=cc,cap=cap,ta=ta,tb=tb,sn=sn,sz=sz); d=np.abs(Z-O); print('moved over .25/1/3 m',[(d>k).sum() for k in (.25,1,3)],'left steps',int((np.abs(Z[A]-Z[B])>np.maximum(.35,.3*D)).sum()),'spots off >1 before',int((np.abs(O[sn]-sz)>1).sum()),'after',int((np.abs(Z[sn]-sz)>1).sum()))
