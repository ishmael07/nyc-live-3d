# python3 balance.py walk.json roads.json walk-was.json: weighs what a change of the ground brings the roadway against what it costs the sidewalks.
# balance.py walk.json roads.json walk-was.json : a street is changed only where its roadway gains more than its sidewalks lose, and the roadway itself across. walk.json, walk-was.json = scripts/check/ground.mjs --out, roads.json, roads-was.json = steps.mjs, now and before. Regions that cost the sidewalks more than they bring the roadway keep their ground (added to revert.npy)
import sys,os; from net import *
P=pieces(os.environ.get('PRE','road')+'.jsonl'); G=graph(P); x,y=G['x'],G['y']; d=np.load('solved.npz'); st=np.load('work/state.npz'); m=np.flatnonzero((st['use']|st['over'])&~d['netm']); T=cKDTree(np.c_[x[m],y[m]])
flags=lambda f: (lambda J: np.array([b[1:4] for b in (J['bad'] if 'bad' in J else [b for L in J.values() for b in L]) if b[0] in('flags','road','rim') and b[3]>.4]))(json.load(open(f))); road=lambda f: np.array([q[1:4] for q in json.load(open(f))['bad'] if q[0] in('rstep','bstep')])
pr=T.query_pairs(22,output_type='ndarray'); k,c=connected_components(sp.csr_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),(len(m),len(m))),False)
def cnt(Q,big=None,r=30): dd,j=T.query(Q[:,:2]); return np.bincount(c[j[dd<r]],weights=np.ones((dd<r).sum()) if big is None else big(np.abs(Q[dd<r,2])),minlength=k)
tall=lambda h: 3+3*np.minimum(h,5.)
r0,r1,w0,w1=cnt(road('roads-was.json'),tall),cnt(road(sys.argv[2]),tall),cnt(flags(sys.argv[3])),cnt(flags(sys.argv[1])); gain=(r0-r1)-(w1-w0); H=np.concatenate([np.array(L)[:,:2] for L in json.load(open('heights.json'))]); held=np.zeros(k,bool); dd,j=T.query(H); held[c[j[dd<30]]]=True
bad=(gain<0)&~held|(gain<=0)&(w1>w0)&~held; print('regions',k,'given back',bad.sum(),'places too steep across',int((w1-w0)[bad].sum()),'road steps lost',round((r0-r1)[bad].sum()/4)); q=m[bad[c]]; R=np.load('revert.npy')[:,:2]; np.save('revert.npy',np.r_[R,np.c_[x[q],y[q]]]); print('nodes',len(q))
