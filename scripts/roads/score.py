# python3 score.py was.json now.json [-w]: which regions got better and which worse; -w: these go back to the ground as it was.
# score.py was.json now.json : regions of change that got worse -> revert.npy (added to)
import sys,os; from net import *
P=pieces('road2.jsonl'); G=graph(P); x,y=G['x'],G['y']; d=np.load('solved.npz'); st=np.load('work/state.npz'); m=np.flatnonzero((st['use']|st['over'])&~d['netm']); T=cKDTree(np.c_[x[m],y[m]]); pr=T.query_pairs(22,output_type='ndarray'); k,c=connected_components(sp.csr_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),(len(m),len(m))),False)
def score(f):
    o=np.zeros(k); n=np.zeros(k); B=[b for b in json.load(open(f))['bad'] if b[0] in('rstep','bstep')]; dd,j=T.query(np.array([[b[1],b[2]] for b in B])); far=0
    for b,q,i in zip(B,dd,j):
        if q<30: o[c[i]]+=.3+abs(b[3]); n[c[i]]+=1
        else: far+=1
    return o,n,far
a,na,fa=score(sys.argv[1]); b,nb_,fb=score(sys.argv[2]); print('regions',k,'steps outside them',fa,fb,'better',(b<a).sum(),'same',(a==b).sum(),'worse',(b>a).sum(),'steps in the worse',na[b>a].sum(),nb_[b>a].sum(),'clean now',((nb_==0)&(na>0)).sum(),'of',(na>0).sum())
bad=b>a*float(sys.argv[3]) if 0 else b>a+.05
for z in np.argsort(a-b)[:25]: i=m[c==z]; print(int(x[i].mean()),int(y[i].mean()),'nodes',len(i),'was',na[z],round(a[z],1),'now',nb_[z],round(b[z],1))
if '-w' in sys.argv:
    R=np.c_[x[m[bad[c]]],y[m[bad[c]]]]; R=np.r_[np.load('revert.npy')[:,:2],R] if os.path.exists('revert.npy') else R; np.save('revert.npy',R); print('kept back',len(R))
