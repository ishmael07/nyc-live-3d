"""Coats and jackets: each a cut (block.py), a cloth (hang.py) and what the tailor adds (cloths.py). A garment is made once per build and then fits everybody of it, as all men and all women of the library share a skeleton; it is kept in WEAR_TMP/garments."""
import os, pickle, time, numpy as np
from kit import *; from block import *; from hang import *; from finish import *; from cloths import *; from look import Look, skirt, STAND

class Garment:
    """mesh in the standing pose with weights for all bones, pictures, material"""
    def __init__(s, mesh, pics, mat='coat', cut=0, **o): s.mesh, s.pics, s.mat, s.cut, s.o = mesh, pics, mat, cut, o
def cached(f):
    def g(new=False, **k):
        os.makedirs(f'{TMP}/garments', exist_ok=True); p = f"{TMP}/garments/{f.__name__}{'-' + '-'.join(f'{a}_{b}' for a, b in sorted(k.items())) if k else ''}.pkl".replace('#', '')
        if not new and os.path.exists(p): return pickle.load(open(p, 'rb'))
        t = time.time(); r = f(**k); pickle.dump(r, open(p + '.tmp', 'wb')); os.replace(p + '.tmp', p); print(f.__name__, k, f'made in {time.time() - t:.0f} s', len(r.mesh.F), 'triangles'); return r
    return g
def kept(name, f, new=False):
    """Steps that take long are kept while the ones after them are still being worked on (WEAR_KEEP=1)."""
    p = f'{TMP}/garments/_{name}.pkl'
    if os.environ.get('WEAR_KEEP') and os.path.exists(p) and not new: return pickle.load(open(p, 'rb'))
    r = f(); os.makedirs(f'{TMP}/garments', exist_ok=True); pickle.dump(r, open(p, 'wb')); return r

class Work:
    """A hung garment on the tailor's table: charts to paint on, places on the pieces, buttons."""
    def __init__(w, h, d, T=2048, want=3400, extra=None, calm=4, folds=.35, rim=.028, others=()):
        w.h, w.d, w.o = h, d, Outer.of(h, calm=calm); o = w.o; w.T = T; w.F, w.note = light(o, want, folds=folds, rim=rim); w.C, w.dens = layout([(n, o.sheet[i][1], o.sheet[i][2], 1.0, o.lines(i)) for i, n in enumerate(o.names)] + [('lining', *patch2(.24, .24), .35, {})] + [(n, *patch2(*wh), sc, {}) for n, wh, sc in (extra or [])], T)
        cnt = {}; [cnt.__setitem__(n, cnt.get(n, 0) + 1) for q in o.pieces for n, _ in q.lines]; w.shared = {n for n, k in cnt.items() if k > 1} | {'innerL', 'innerR'}; w.cloth = [w.C[n] for n in o.names]; w.props = []
        p = d.p; Xb, Nb = h.body; P, F = [o.X, Xb], [o.F, p.F + len(o.X)]; o.open = shadeof(np.concatenate(P), np.concatenate(F), o.X, o.N, sides=200); places(o, w.C); print('  charts', f'{w.dens:.0f} pixels a metre,', w.note)
    def __getitem__(w, n): return w.C[n]
    def at(w, name, x, z, y=-.3): return w.o.flat(name, (x, y, z))
    def done(w, thick=.0042, inner=None, sink=.004, part=.4, strong=1.0, long_=None, mat='coat', **k):
        """Rims, lining, buttons, baking; long_: settings of skirt() for coats that go over the hips."""
        o = w.o; m, NL = shell(o, w.C, w.F, thick, inner, sink=sink, part=part); bake(o, w.C, w.F, NL, strong); r = Mesh(); r.add(m.P, m.N, m.F, m.W, m.UV); [f(r, o) for f in w.props]; r.done(); at = w.d.p.at
        if long_ is not None: arm = r.W[:, [i for i, b in enumerate(w.d.p.bones) if any(q in b for q in ARM)]].sum(1); r.W = skirt(r.W, r.P, at, smooth(.25, .6, arm), **long_)
        return Garment(r, pictures(w.C, w.T), mat, **k)
    def button(w, name, q, chart='button', **k): w.props.append(lambda m, o: button(m, o, w.C[chart], name, q, **k))
def edge_stitch(c, name, d=.007, **k): L = c.lines[name]; stitch(c, beside(c, L, d), **k)
def horn(c, color, r=.0138, rough=.3, holes=4):
    """The picture of a button on its own little chart."""
    c.color[:] = hexa(color); mid = (c.lo + c.hi) / 2; k = (c.hi[0] - c.lo[0]) / 2 * .92; disc(c, mid, k, color, rough, .003, holes); c.shade[:] = np.maximum(c.shade, .75); c.rough[:] = rough
def brass(c, color='#b8923e', rough=.28): horn(c, color, rough=rough, holes=0); c.metal[:] = 1; mid = (c.lo + c.hi) / 2; r = np.hypot(c.U - mid[0], c.V - mid[1]) / (c.hi[0] - c.lo[0]) * 2; c.height += .0012 * smooth(.62, .5, r) * smooth(.40, .5, r)

FIT = dict(room=[(1.0, .018), (1.36, .015), (1.46, .009), (1.52, .007), (1.6, .007)], flare=[(.5, .06), (.8, .06), (1.0, .02), (1.15, -.06), (1.3, -.06)], flank=[(.5, .08), (.8, .08), (1.0, .04), (1.10, -.10), (1.2, -.34), (1.32, -.34)])
WOOL = dict(mass=.75, warp=4000, weft=4000, shear=900, bend=2.0e-4); SLEEVE = dict(wide=1.02, long_=1.03); FOLDED = dict(bend=8e-4, shape=.8)
def buttons_hold(inf, zs, x=0., other='frontR', name='frontL', pins=('neckB', 'turnL', 'turnR'), stiff=60):
    """Buttons tie the upper front to the lower one; the collar is held where the tailor put it."""
    def f(s, S, D, X):
        b = s.tris(S, [other]); i = np.nonzero(s.has(S, [name]))[0]
        for zb in zs:
            for xb in np.atleast_1d(x): q = i[np.argmin(np.linalg.norm(S.X[i][:, [0, 2]] - [xb, zb], axis=1))]; T, B, _ = nearest(S.X, S.F[b], S.X[[q]], .05); D.layer([q], b[T], B, .004, .006, down=3000, along=3000)
        k = np.unique(np.concatenate([S.seams[n] for n in pins if n in S.seams])) if pins else []
        if len(k): D.pin(k, S.X[k], stiff)
    return f
STACK = [['frontR', 'back'], ['lapelR'], ['frontL'], ['lapelL'], ['collar']]

@cached
def overcoat():
    """The long one of wool that goes over a suit: notched lapels, three buttons, flap pockets, a slit in the back."""
    d = Dummy(Person('Business_Male_03'), h=.008); top = 1.13; zs = (top - .012, top - .135, top - .255)
    def hang():
        o = outside(d, **FIT, sleeve=dict(r=[.056, .059, .056, .053, .051, .051], over=.006, wrist=.02), tip=.216); P, inf = fronts(d, o, top=top, neck=.084, stand=1.578, nape=(.086, 1.582), gorge=1.478, cuff=.028); P += revers(o, P, inf)
        return Hung(P, d, {'': WOOL, 'sleeveL': SLEEVE, 'sleeveR': SLEEVE, 'lapelL': FOLDED, 'lapelR': FOLDED, 'collar': FOLDED}, stack=STACK, over=lapped(['frontL', 'lapelL'], ['collar'], top=top), ties=buttons_hold(inf, zs)).go().light()
    h = kept('overcoat', hang); w = Work(h, d, extra=[('button', (.03, .03), 2.6)])
    for i, c in enumerate(w.cloth): herringbone(c, '#1d1e21', '#4b4c51', seed=i); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .150, .905), .165, .058, turn=-5 * s); edge_stitch(w[n], 'front' + n[-1])
    welt(w['frontL'], w.at('frontL', .105, 1.285), .10, .024, turn=12); [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge')
    for z in zs: q = w.at('frontL', 0, z); buttonhole(w['frontL'], q + [-.010, 0], .030); w.button('frontL', q + [.002, 0], r=.0135, high=.0042)
    b = w['back']; m = (b.lo[0] + b.hi[0]) / 2; y = b.lo[1]; seam(b, [(m, b.hi[1]), (m, y + .34)], deep=.0006); slot(b, (m, y + .34), (m, y), .0022, .0016); e, _ = near(b, [(m, y + .34), (m, y)], .03); b.height += .0016 * ((b.U > m) & (e < .03)) * smooth(.03, .001, e); stitch(b, [(m - .028, y + .375), (m, y + .345)])
    for s, n in ((1, 'sleeveL'), (-1, 'sleeveR')):                                # three small buttons at the back of the cuff
        c = w[n]; q = w.o.flat(n, d_wrist(h, d, s)); [disc(c, q + [0, .030 + .021 * k], .0078, '#17130f', .3, .003) for k in range(3)]
    [finish_shade(c, .2, .28, .56) for c in w.cloth]; satin(w['lining'], '#1a1b1f'); w['lining'].shade *= .55; horn(w['button'], '#1c1713'); return w.done(inner=dict(hem=.30, cuff=.07, front=.09), long_={})
def d_wrist(h, d, s):
    """A place behind the wrist, where the buttons of a cuff sit (standing pose)."""
    p = d.p; n = ('L' if s > 0 else 'R') + ' Hand'; i = p.at[n]; x = h.A[i][:, :3] @ p.J[i] + h.A[i][:, 3]; return x + np.array([s * .03, .055, .01])
