"""Coats and jackets: each a cut (block.py), a cloth (hang.py) and what the tailor adds (cloths.py). A garment is made once per build and then fits everybody of it, as all men and all women of the library share a skeleton; it is kept in WEAR_TMP/garments.
    python garments.py <name> [new]      (new: hang it again, too)"""
import os, pickle, sys, time, numpy as np
from kit import *; from block import *; from hang import *; from finish import *; from cloths import *; from look import Look, skirt, STAND, sheet
ALL = {}

class Garment:
    """mesh in the standing pose with weights for all bones, pictures, name of the material"""
    def __init__(s, mesh, pics, mat='coat', cut=0, **o): s.mesh, s.pics, s.mat, s.cut, s.o = mesh, pics, mat, cut, o
class Pattern:
    """cut() -> (dummy, pieces ready to hang); the painter gets a Work and returns the Garment."""
    def __init__(s, cut, **o): s.name, s.cut, s.o, s.paint, s.of = cut.__name__, cut, o, None, None; ALL[s.name] = s
    def painter(s, f): s.paint = f; return s
    def file(s, k): os.makedirs(f'{TMP}/garments', exist_ok=True); return f"{TMP}/garments/{k}{s.of if k and s.of else s.name}.pkl"
    def hung(s, new=False, **k):
        if new or not os.path.exists(s.file('_')): d, h = s.cut(); h.go(**k); h.light(); pickle.dump((d.p.name, h), open(s.file('_') + '.tmp', 'wb')); os.replace(s.file('_') + '.tmp', s.file('_'))
        n, h = pickle.load(open(s.file('_'), 'rb')); return Person(n), h
    def __call__(s, new=0):
        """new: 0 as it was made, 1 painted anew, 2 hung anew"""
        if not new and os.path.exists(s.file('')): return pickle.load(open(s.file(''), 'rb'))
        t = time.time(); p, h = s.hung(new > 1); r = s.paint(Work(h, p, **s.o)); pickle.dump(r, open(s.file('') + '.tmp', 'wb')); os.replace(s.file('') + '.tmp', s.file('')); print(s.name, f'made in {time.time() - t:.0f} s,', len(r.mesh.F), 'triangles', flush=True); return r
def pattern(**o): return lambda f: Pattern(f, **o)
def variant(name, of, **o):
    """The same cut and folds in another cloth."""
    s = ALL[of]; p = Pattern(s.cut, **{**s.o, **o}); ALL[s.name], ALL[name] = s, p; p.name, p.of = name, s.of or of; return p.painter

class Work:
    """A hung garment on the tailor's table: charts to paint on, places on the pieces, buttons."""
    def __init__(w, h, p, T=2048, want=3400, extra=None, calm=4, folds=.35, rim=.028):
        w.h, w.p, w.o = h, p, Outer.of(h, calm=calm); o = w.o; w.T = T; w.F, w.note = light(o, want, folds=folds, rim=rim); w.C, w.dens = layout([(n, o.sheet[i][1], o.sheet[i][2], 1.0, o.lines(i)) for i, n in enumerate(o.names)] + [('lining', *patch2(.24, .24), .35, {})] + [(n, *patch2(*wh), sc, {}) for n, wh, sc in (extra or [])], T)
        cnt = {}; [cnt.__setitem__(n, cnt.get(n, 0) + 1) for q in o.pieces for n, _ in q.lines]; w.shared = {n for n, k in cnt.items() if k > 1}; w.shared |= {n + '2' for n in w.shared} | {'innerL', 'innerR'}; w.cloth = [w.C[n] for n in o.names]; w.props = []
        Xb, Nb = h.body; P, F = [o.X, Xb], [o.F, p.F + len(o.X)]; o.open = shadeof(np.concatenate(P), np.concatenate(F), o.X, o.N, sides=200); places(o, w.C); print('  charts', f'{w.dens:.0f} pixels a metre,', w.note)
    def __getitem__(w, n): return w.C[n]
    def __contains__(w, n): return n in w.C
    def at(w, name, x, z, y=-.3): return w.o.flat(name, (x, y, z))
    def done(w, thick=.0042, inner=None, sink=.004, part=.4, strong=1.0, long_=None, mat='coat', **k):
        """Rims, lining, buttons, baking; long_: settings of skirt() for coats that go over the hips."""
        o = w.o; m, NL = shell(o, w.C, w.F, thick, inner, sink=sink, part=part); bake(o, w.C, w.F, NL, strong); r = Mesh(); r.add(m.P, m.N, m.F, m.W, m.UV); [f(r, o) for f in w.props]; r.done(); at = w.p.at
        if long_ is not None: arm = r.W[:, [i for i, b in enumerate(w.p.bones) if any(q in b for q in ARM)]].sum(1); r.W = skirt(r.W, r.P, at, smooth(.25, .6, arm), **long_)
        return Garment(r, pictures(w.C, w.T), mat, **k)
    def button(w, name, q, chart='button', **k): w.props.append(lambda m, o: button(m, o, w.C[chart], name, q, **k))
def edge_stitch(c, name, d=.007, **k): L = c.lines[name]; stitch(c, beside(c, L, d), **k)
def horn(c, color, r=.0138, rough=.3, holes=4):
    """The picture of a button on its own little chart."""
    c.color[:] = hexa(color); mid = (c.lo + c.hi) / 2; k = (c.hi[0] - c.lo[0]) / 2 * .92; disc(c, mid, k, color, rough, .003, holes); c.shade[:] = np.maximum(c.shade, .75); c.rough[:] = rough
def brass(c, color='#b8923e', rough=.28): horn(c, color, rough=rough, holes=0); c.metal[:] = 1; mid = (c.lo + c.hi) / 2; r = np.hypot(c.U - mid[0], c.V - mid[1]) / (c.hi[0] - c.lo[0]) * 2; c.height += .0012 * smooth(.62, .5, r) * smooth(.40, .5, r)
def wrist(w, s):
    """A place behind the wrist, where the buttons of a cuff sit (standing pose)."""
    p = w.p; n = ('L' if s > 0 else 'R') + ' Hand'; i = p.at[n]; x = w.h.A[i][:, :3] @ p.J[i] + w.h.A[i][:, 3]; return x + np.array([s * .03, .055, .01])
def vent(b, long_=.34, seam_=True):
    """Seam down the middle of the back and the slit at its end."""
    m = (b.lo[0] + b.hi[0]) / 2; y = b.lo[1]
    if seam_: seam(b, [(m, b.hi[1]), (m, y + long_)], deep=.0006)
    slot(b, (m, y + long_), (m, y), .0022, .0016); e, _ = near(b, [(m, y + long_), (m, y)], .03); b.height += .0016 * ((b.U > m) & (e < .03)) * smooth(.03, .001, e); stitch(b, [(m - .028, y + long_ + .035), (m, y + long_ + .005)])
def cuff_buttons(w, color='#17130f', n=3, r=.0078):
    for s, k in ((1, 'sleeveL'), (-1, 'sleeveR')): q = w.o.flat(k, wrist(w, s)); [disc(w[k], q + [0, .030 + .021 * i], r, color, .3, .003) for i in range(n)]

# ------------------------------------------------------------------ cuts
FIT = dict(room=[(1.0, .018), (1.36, .015), (1.46, .009), (1.52, .007), (1.6, .007)], flare=[(.5, .06), (.8, .06), (1.0, .02), (1.15, -.06), (1.3, -.06)], flank=[(.5, .08), (.8, .08), (1.0, .04), (1.10, -.10), (1.2, -.34), (1.32, -.34)])     # straight, for men
WAIST = dict(room=[(1.0, .012), (1.10, .010), (1.30, .012), (1.40, .008), (1.5, .007)], flare=[(.3, .14), (.8, .16), (.95, .30), (1.03, .20), (1.08, -.30), (1.18, -.50), (1.24, -.10)], flank=[(.3, .14), (.8, .16), (.95, .34), (1.03, .20), (1.08, -.40), (1.18, -.70), (1.24, -.30)])   # drawn in by a belt, for women
WOOL = dict(mass=.75, warp=4000, weft=4000, shear=900, bend=2.0e-4); SLEEVE = dict(wide=1.02, long_=1.03); FOLDED = dict(bend=8e-4, shape=.8); PARTS = {'sleeveL': SLEEVE, 'sleeveR': SLEEVE, 'lapelL': FOLDED, 'lapelR': FOLDED, 'collar': FOLDED}
STACK = [['frontR', 'back'], ['lapelR'], ['frontL'], ['lapelL'], ['collar']]
def held(inf, zs, x=0., other='frontR', name='frontL', pins=('neckB', 'turnL', 'turnR'), stiff=60, more=None):
    """Buttons tie the upper front to the lower one; the collar is held where the tailor put it."""
    def f(s, S, D, X):
        b = s.tris(S, [other]); i = np.nonzero(s.has(S, [name]))[0]
        for zb in zs:
            for xb in np.atleast_1d(x): q = i[np.argmin(np.linalg.norm(S.X[i][:, [0, 2]] - [xb, zb], axis=1))]; T, B, _ = nearest(S.X, S.F[b], S.X[[q]], .05); D.layer([q], b[T], B, .004, .006, down=3000, along=3000)
        k = np.unique(np.concatenate([S.seams[n] for n in pins if n in S.seams])) if pins else []
        if len(k): D.pin(k, S.X[k], stiff)
        if more: more(s, S, D, X)
    return f

@pattern(extra=[('button', (.03, .03), 2.6)])
def overcoat():
    """The long one of wool that goes over a suit: notched lapels, three buttons, flap pockets, a slit in the back."""
    d = Dummy(Person('Business_Male_03'), h=.008); top = 1.13; o = outside(d, **FIT, sleeve=dict(r=[.056, .059, .056, .053, .051, .051], over=.006, wrist=.02)); P, inf = fronts(d, o, top=top, gorge=True, cuff=.028); P += revers(o, P, inf)
    return d, Hung(P, d, {'': WOOL, **PARTS}, stack=STACK, over=lapped(['frontL', 'lapelL'], ['collar'], inf), ties=held(inf, (top - .012, top - .135, top - .255)))
@overcoat.painter
def _(w):
    top = 1.13
    for i, c in enumerate(w.cloth): herringbone(c, '#1d1e21', '#4b4c51', seed=i); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .150, .905), .165, .058, turn=-5 * s); edge_stitch(w[n], 'front' + n[-1])
    welt(w['frontL'], w.at('frontL', .105, 1.285), .10, .024, turn=12); [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge')
    for z in (top - .012, top - .135, top - .255): q = w.at('frontL', 0, z); buttonhole(w['frontL'], q + [-.010, 0], .030); w.button('frontL', q + [.002, 0], r=.0135, high=.0042)
    vent(w['back']); cuff_buttons(w); [finish_shade(c, .2, .28, .56) for c in w.cloth]; satin(w['lining'], '#1a1b1f'); w['lining'].shade *= .55; horn(w['button'], '#1c1713'); return w.done(inner=dict(hem=.30, cuff=.07, front=.09), long_={})

def tied(s, S, D, X):
    """Belt ends begin at the knot."""
    for n in ('tailA', 'tailB'):
        if n + 'top' in S.seams: b = s.tris(S, ['belt']); i = np.array(S.seams[n + 'top']); t, B, _ = nearest(S.X, S.F[b], S.X[i], .06); D.layer(i, b[t], B, .004, .008, down=800, along=800)
@pattern(extra=[('button', (.03, .03), 2.6), ('knot', (.16, .10), 1.2)], want=3600)
def belted():
    """Long camel coat of a woman, drawn in with a tied belt, wide notched lapels."""
    d = Dummy(Person('Female_Adult_13'), h=.008); top = 1.12; o = outside(d, **WAIST, sleeve=dict(r=[.050, .053, .052, .050, .049, .050], over=.007, wrist=.02)); P, inf = fronts(d, o, top=top, over=.055, hem=.44, gorge=True, cuff=.030); P += revers(o, P, inf, lapel=((.0, .0), (.08, .052), (.18, .092), (.25, .108), (.30, .112)), notch=(.070, .2), collar=((0, .062), (.08, .066), (.14, .080), (.19, .098), (.25, .11))); z = 1.06
    P += [belt(o, z, .048, .016), tail(o, 'tailA', .015, z - .012, .046, .36, .14, .022), tail(o, 'tailB', -.005, z - .012, .046, .30, -.10, .029)]; hard = dict(bend=5e-4, mass=.6)
    return d, Hung(P, d, {'': dict(WOOL, mass=.62, bend=1.6e-4), **PARTS, 'belt': dict(hard, wide=.92), 'tailA': hard, 'tailB': hard}, stack=STACK + [dict(on=['belt'], along=40)] + [['tailA'], ['tailB']], over=lapped(['frontL', 'lapelL'], ['collar'], inf), ties=held(inf, (top - .02,), more=tied))
def knotted(c, pleat=.013):
    """A knot in a belt, seen from the front: the cloth runs over it on the slant, in soft pleats, darker where it goes under."""
    m, r = (c.lo + c.hi) / 2, (c.hi - c.lo) / 2; u, v = (c.U - m[0]) / r[0], (c.V - m[1]) / r[1]; q = (c.U - m[0]) * .86 + (c.V - m[1]) * .5; w = q / pleat + .35 * np.sin(v * 2.2); f = np.abs(w - np.round(w)) * 2; c.height += .0016 * f ** .7; c.shade *= (.70 + .30 * smooth(0, .5, f)) * smooth(1.15, .7, np.maximum(np.abs(u), np.abs(v))); c.color *= (.78 + .22 * smooth(1.05, .75, np.maximum(np.abs(u), np.abs(v))))[..., None]
def belted_paint(w, dark, light, lining, button_, fleck=.30):
    for i, c in enumerate([*w.cloth, w['knot']]): wool(c, dark, light, seed=i, fleck=fleck); c.name != 'knot' and sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): welt(w[n], w.at(n, s * .135, .945), .030, .165, turn=-14 * s); edge_stitch(w[n], 'front' + n[-1])
    [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge'); [edge_stitch(w[n], e, .005) for n, e in (('belt', 'beltlow'), ('belt', 'belthigh'), ('tailA', 'tailAlow'), ('tailB', 'tailBlow'), ('tailA', 'tailAleft'), ('tailB', 'tailBright'), ('tailA', 'tailAright'), ('tailB', 'tailBleft'))]
    [edge_stitch(w[n], e, .030) for n, e in (('sleeveL', 'cuffL'), ('sleeveR', 'cuffR'))]; q = w.at('frontL', -.012, 1.10); buttonhole(w['frontL'], q + [-.012, 0], .032); w.button('frontL', q, r=.0145, high=.0045); knotted(w['knot']); m = w.o.flat('belt', (.004, -.3, 1.055)); w.props.append(lambda r, o: lump(r, o, w['knot'], 'belt', m, (.026, .027, .015), n=(14, 5), turn=-12, power=.62))
    vent(w['back'], .38); [finish_shade(c, .2, .10, .44) for c in w.cloth]; satin(w['lining'], lining); w['lining'].shade *= .55; horn(w['button'], button_); return w.done(inner=dict(hem=.34, cuff=.07, front=.12, belt=0), long_=dict(leg1=.58))
@belted.painter
def _(w): return belted_paint(w, '#8f6a44', '#c39a6c', '#6b4f36', '#3a2617')

# ------------------------------------------------------------------ down
def rolls(pitch, first, fat=1.20, wide=1.05, press=110, draw=.96, ends=()):
    """Quilted chambers along lines v = first + k pitch: more cloth between the lines, air that pushes the middle out and holds the lines in (together no force, so that the jacket hangs and does not blow up). ends: [(from, to, how wide)] elastic bands."""
    d = lambda v: np.abs((v - first) / pitch - np.round((v - first) / pitch)) * 2                             # 0 on a line, 1 in the middle
    def w(u, v):
        a = draw + (wide - draw) * smooth(0, .5, d(v))
        for lo, hi, k in ends: a = np.where((v >= lo) & (v < hi), k, a)
        return a
    def air(u, v):
        q = d(v); on = (v >= first) & (v >= 0); up = q > .30; n = max(1, (on & ~up).sum()); a = np.where(up, 1.0, -(on & up).sum() / n); k = np.round((v - first) / pitch)
        for i in np.unique(k[on]): m = on & (k == i); lo = m & ~up; a[lo] = -(m & up).sum() / max(1, lo.sum()) if lo.sum() * 12 > m.sum() else 0; a[m & up] *= lo.sum() * 12 > m.sum()       # as large triangles meet the lines unevenly, each chamber is balanced by itself
        return press * np.where(on, a, 0)
    return dict(wide=w, long_=lambda u, v: 1 + (fat - 1) * smooth(0, .3, d(v)), air=air)
ZIPS = {'zip', 'zipc', 'zipc2'}; DOWN = dict(mass=.42, warp=2500, weft=2500, shear=700, bend=1.2e-4)
def zipped(d, o, top, hem, high, cuff=.02, **k):
    P, inf = fronts(d, o, top=top, over=0, hem=hem, cuff=cuff, zip_=True, neck=k.pop('neck', .008), stand=k.pop('stand', -.024), nape=k.pop('nape', (0, -.022))); P.append(standing(P, inf, high, **k)); return P, inf
@pattern(want=4200, extra=[('pull', (.02, .02), 1.5)])
def puffer():
    """Hip-long quilted down jacket with a standing collar."""
    d = Dummy(Person('Male_Adult_02'), h=.008); o = outside(d, room=[(1.0, .020), (1.36, .022), (1.46, .016), (1.52, .010), (1.6, .008)], flare=[(.8, .03), (1.0, .0), (1.15, -.05), (1.3, -.05)], flank=[(.8, .03), (1.0, .0), (1.10, -.10), (1.2, -.25), (1.32, -.25)], sleeve=dict(r=[.063, .066, .062, .058, .052, .049], over=.010, wrist=.02), tip=.002)
    P, inf = zipped(d, o, 1.500, .86, lambda k: .072 + .004 * k, out=.012, lean=.004); body = dict(rolls(.066, .024, fat=1.12, wide=1.03, draw=.985, press=60, ends=[(0, .024, .96)]), bend=4.0e-4, mass=.5); arm = rolls(.066, .022, ends=[(0, .022, .80)])
    return d, Hung(P, d, {'': dict(DOWN, **body), 'sleeveL': dict(DOWN, **arm), 'sleeveR': dict(DOWN, **arm), 'collar': dict(DOWN, bend=6e-4, **rolls(.036, 0, fat=1.12, press=80))}, thick=.007, ties=held(inf, (), pins=('neckB', 'rollL', 'rollR'), stiff=40))
def pull(w, name, q, long_=.034, chart='pull', turn=0):
    """The slider of a zipper with its tab, hanging down."""
    def f(m, o): x, n, u, W = o.spot(name, q); c = w.C[chart]; mid, hw = (c.lo + c.hi) / 2, (c.hi - c.lo) / 2 * .95; box(m, x + n * .0035 - u * long_ * .5, np.cross(u, n), u, n, (.0042, long_ / 2, .0016), W, c.uv(mid[None])[0], c, mid, hw); box(m, x + n * .003, np.cross(u, n), u, n, (.0058, .0085, .0034), W, c.uv(mid[None])[0], c, mid, hw)
    w.props.append(f)
def box(m, x, s, u, n, half_, W, uv, c, mid, hw):
    """A small block with bevelled front."""
    a, b, h = half_; q = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]); P = np.concatenate([x + q[:, :1] * a * s + q[:, 1:] * b * u - n * h, x + q[:, :1] * a * s + q[:, 1:] * b * u + n * h * .5, x + q[:, :1] * a * .75 * s + q[:, 1:] * b * .9 * u + n * h]); N = np.concatenate([unit(q[:, :1] * s + q[:, 1:] * u), unit(q[:, :1] * s + q[:, 1:] * u + .5 * n), unit(q[:, :1] * s * .3 + q[:, 1:] * u * .3 + n)]); i = np.arange(4); j = (i + 1) % 4; F = np.concatenate([np.concatenate([np.stack([i + 4 * k, j + 4 * k, j + 4 * k + 4], 1), np.stack([i + 4 * k, j + 4 * k + 4, i + 4 * k + 4], 1)]) for k in (0, 1)] + [np.array([[8, 9, 10], [8, 10, 11]])]); m.add(P, N, F, np.tile(W, (12, 1)), c.uv(mid + np.concatenate([q, q * .9, q * .7]) * hw))
def nylon_shell(w, color, seed=0, rough=.50, crinkle=1.0):
    for i, c in enumerate(w.cloth): nylon(c, color, seed + i, crinkle, rough)
def all_quilted(w, pitch, first, arm=None, collar=None, hem=.024, cuff=.022, zip_=True, teeth='#3a3b3e'):
    """Lines, elastic edges and the zipper of a down jacket."""
    for i, c in enumerate(w.cloth):
        n = c.name; f = arm if n[:6] == 'sleeve' else (pitch, first) if n != 'collar' else collar
        if f: quilt(c, f[0], f[1], seed=i)
        sew(c, w.shared - ZIPS, deep=.0014, dark=.2)
        for l, L in c.lines.items():
            if l[:3] == 'hem' and hem: gather(c, near(c, L, .08)[0], hem, i)
            if l[:4] == 'cuff' and cuff: gather(c, near(c, L, .08)[0], cuff, i)
            if l in ('zip', 'zipc', 'zipc2') and zip_: zipper(c, L, teeth=teeth)
def puffer_paint(w, color, lining, slider):
    nylon_shell(w, color); all_quilted(w, .066, .024, (.066, .022), (.036, 0))
    for s, n in ((1, 'frontL'), (-1, 'frontR')): zip_pocket(w[n], w.at(n, s * .150, 1.10), w.at(n, s * .165, .945))
    [finish_shade(c, .15) for c in w.cloth]; nylon(w['lining'], lining); w['lining'].shade *= .6; w['pull'].color[:] = hexa(slider); w['pull'].rough[:] = .4; pull(w, 'collar', w.at('collar', .004, 1.55) + [0, 0]); return w.done(thick=.010, inner=dict(hem=.06, cuff=.05, collartop=.10), sink=.003)
@puffer.painter
def _(w): return puffer_paint(w, '#16171a', '#202126', '#2c2d30')

# ------------------------------------------------------------------ double-breasted
WIDE = dict(lapel=((.0, .0), (.07, .058), (.15, .102), (.22, .126), (.27, .134)), notch=(.080, .18), collar=((0, .068), (.08, .073), (.14, .090), (.19, .114), (.25, .125)))
def double(d, fit, top, hem, over=.075, rev=WIDE, rows=(0, -.12, -.24), x=.056, cloth=None, sleeve=None, cuff=.028, belted_=None, ends=False, **k):
    """Two rows of buttons: the left front reaches far over the right one."""
    o = outside(d, **fit, sleeve=sleeve or dict(r=[.054, .057, .054, .051, .049, .049], over=.006, wrist=.02)); P, inf = fronts(d, o, top=top, over=over, hem=hem, gorge=True, cuff=cuff, **k); P += revers(o, P, inf, **rev); st = {'': cloth or dict(WOOL, bend=3.5e-4), **PARTS}; stack = list(STACK); ties = [(-x, top + r) for r in rows] + [(x, top + rows[0])]      # only the outer row is buttoned, and one button inside
    if belted_: P += [belt(o, belted_, .048, .012)] + ([tail(o, 'tailA', .070, belted_ - .010, .046, .20, -.05, .020)] if ends else []); st.update(belt=dict(bend=6e-4, mass=.5, wide=.93), tailA=dict(bend=6e-4, mass=.5)); stack += [dict(on=['belt'], along=40)] + ([['tailA']] if ends else [])
    def tie(s, S, D, X):
        b = s.tris(S, ['frontR']); i = np.nonzero(s.has(S, ['frontL']))[0]
        for xx, z in ties: q = i[np.argmin(np.linalg.norm(S.X[i][:, [0, 2]] - [xx, z], axis=1))]; T, B, _ = nearest(S.X, S.F[b], S.X[[q]], .05); T[0] >= 0 and D.layer([q], b[T], B, .004, .006, down=3000, along=3000)
        if ends: tied(s, S, D, X)
    return d, Hung(P, d, st, stack=stack, over=lapped(['frontL', 'lapelL'], ['collar'], inf), ties=held(inf, (), more=tie))
SHORT = dict(room=[(1.0, .020), (1.36, .017), (1.46, .010), (1.52, .007), (1.6, .007)], flare=[(.7, .03), (1.0, .01), (1.15, -.05), (1.3, -.05)], flank=[(.7, .05), (1.0, .02), (1.10, -.10), (1.2, -.30), (1.32, -.30)])
def rows_of(w, top, rows, x, chart='button', cut_=True, **k):
    for r in rows:
        for xx in (-x, x):
            q = w.at('frontL', xx, top + r)
            if cut_: buttonhole(w['frontL'], q + [-.010, 0], .030)
            w.button('frontL', q, chart=chart, **k)
@pattern(extra=[('button', (.03, .03), 2.6)], want=3400)
def peacoat():
    """The short one of the navy: heavy dark wool, two rows of buttons, broad lapels, upright pockets."""
    return double(Dummy(Person('Male_Adult_02'), h=.008), SHORT, 1.19, .79)
@peacoat.painter
def _(w):
    for i, c in enumerate(w.cloth): wool(c, '#181c27', '#343b4e', seed=i, fleck=.30); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): welt(w[n], w.at(n, s * .165, .985), .032, .17, turn=-8 * s); edge_stitch(w[n], 'front' + n[-1])
    [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge'); rows_of(w, 1.19, (-.012, -.13, -.245), .056, r=.0150, high=.0045); vent(w['back'], .20); cuff_buttons(w, '#101114', 2, .009); [finish_shade(c, .2, .06, .79) for c in w.cloth]; satin(w['lining'], '#15161a'); w['lining'].shade *= .55; horn(w['button'], '#121317'); return w.done(inner=dict(hem=.22, cuff=.07, front=.09))
@pattern(extra=[('button', (.03, .03), 2.6)], want=3600)
def livery():
    """Long coat of a doorman: dark wool, two rows of brass buttons."""
    return double(Dummy(Person('Business_Male_03'), h=.008), FIT, 1.25, .50, rows=(0, -.13, -.26, -.39))
@livery.painter
def _(w):
    for i, c in enumerate(w.cloth): twill(c, '#15171d', '#2b2f3a', seed=i); sew(c, w.shared); [seam(c, beside(c, L, .011), deep=.0006, dark=-.9, wide=.0022) for l, L in c.lines.items() if l[:4] == 'edge' or l[:4] == 'cuff']
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .150, .90), .165, .058, turn=-5 * s)
    for k in ('sleeveL', 'sleeveR'): c = w[k]; L = next(L for l, L in c.lines.items() if l[:4] == 'cuff'); e, _ = near(c, L, .12); c.height += .0012 * smooth(.078, .076, e); c.color[:] = mix(c.color, hexa('#8d1f2a') * (.9 + .1 * noise(c, .002, 3))[..., None], smooth(.0018, .0008, np.abs(e - .076))); c.shade *= 1 - .3 * np.exp(-((e - .079) / .002) ** 2)
    rows_of(w, 1.25, (-.010, -.14, -.27, -.40), .058, r=.0145, high=.0055); vent(w['back'], .36); [finish_shade(c, .2, .05, .50) for c in w.cloth]; satin(w['lining'], '#3a1218'); w['lining'].shade *= .55; brass(w['button']); return w.done(inner=dict(hem=.30, cuff=.07, front=.09), long_={}, cloth=dict(coat='wool'))
SLIM = dict(room=[(1.0, .013), (1.10, .011), (1.30, .012), (1.40, .008), (1.5, .007)], flare=[(.5, .12), (.8, .16), (.95, .22), (1.03, .10), (1.08, -.22), (1.18, -.36), (1.24, -.10)], flank=[(.5, .12), (.8, .16), (.95, .26), (1.03, .10), (1.08, -.30), (1.18, -.55), (1.24, -.30)]); LADY = dict(r=[.050, .053, .052, .050, .049, .050], over=.007, wrist=.02)
@pattern(extra=[('button', (.03, .03), 2.6)], want=3400)
def redcoat():
    """Fitted coat of a woman, down to the knee, two rows of buttons."""
    return double(Dummy(Person('Female_Adult_13'), h=.008), SLIM, 1.13, .60, over=.065, x=.047, rows=(0, -.10, -.20), sleeve=LADY, rev=dict(lapel=((.0, .0), (.07, .052), (.15, .088), (.23, .108), (.28, .114)), notch=(.068, .18), collar=((0, .058), (.08, .062), (.14, .078), (.19, .098), (.25, .11))))
@redcoat.painter
def _(w):
    for i, c in enumerate(w.cloth): wool(c, '#7a141d', '#b23540', seed=i, fleck=.30); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .125, .905), .13, .045, turn=-12 * s); edge_stitch(w[n], 'front' + n[-1]); L = [w.at(n, s * .098, z) for z in (1.30, 1.22, 1.12, 1.02, .93)]; seam(w[n], L, deep=.0006)
    b = w['back']; [seam(b, [w.at('back', s * x, z, .4) for x, z in ((.105, 1.30), (.080, 1.18), (.070, 1.06), (.085, .92), (.10, .75))], deep=.0006) for s in (1, -1)]; [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge'); rows_of(w, 1.13, (-.012, -.112, -.212), .047, r=.0140, high=.0045); vent(b, .26); cuff_buttons(w, '#1a1213', 2, .008); [finish_shade(c, .2, .06, .60) for c in w.cloth]; satin(w['lining'], '#4d1a20'); w['lining'].shade *= .55; horn(w['button'], '#1a1213'); return w.done(inner=dict(hem=.30, cuff=.07, front=.09), long_=dict(leg1=.60))
@pattern(extra=[('button', (.03, .03), 2.6), ('buckle', (.07, .06), 1.6)], want=3900)
def trench():
    """Raincoat of gabardine with belt and buckle, shoulder straps, a flap over the right shoulder, checked lining."""
    return double(Dummy(Person('Female_Adult_13'), h=.008), WAIST, 1.17, .52, over=.070, x=.050, rows=(0, -.11), sleeve=LADY, belted_=1.055, ends=True, cloth=dict(mass=.42, warp=5000, weft=5000, shear=1200, bend=1.5e-4))
@trench.painter
def _(w):
    from extras import plaid
    for i, c in enumerate(w.cloth): twill(c, '#a58a63', '#cdb58d', .0021, seed=i, depth=.8); sew(c, w.shared, dark=.12)
    f = w['frontR']; g = w['frontL']; patch(g, [w.at('frontL', x, z) for x, z in ((.045, 1.40), (.10, 1.47), (.165, 1.40), (.150, 1.30), (.085, 1.265), (.050, 1.30))], thick=.0018); [stitch(g, [w.at('frontL', x, z) for x, z in ((.150 - k, 1.302 + k), (.085, 1.268 + k), (.052, 1.302 + k))]) for k in (.006,)]
    b = w['back']; L = [w.at('back', x, z, .4) for x, z in ((-.17, 1.30), (-.09, 1.245), (0, 1.23), (.09, 1.245), (.17, 1.30))]; e, _ = near(b, L, .03); top_ = nd.gaussian_filter((b.V > np.interp(b.U, [q[0] for q in L], [q[1] for q in L])).astype(np.float32), 1); b.height += .0018 * top_; b.shade *= 1 - .45 * np.exp(-(e / .004) ** 2) * (1 - top_); stitch(b, [q + [0, .006] for q in L])
    for s, n in ((1, 'frontL'), (-1, 'frontR')): welt(w[n], w.at(n, s * .135, .945), .034, .165, turn=-14 * s); [stitch(w[n], beside(w[n], w[n].lines['front' + n[-1]], k)) for k in (.006,)]
    for k in 'LR':
        [stitch(w['lapel' + k], beside(w['lapel' + k], w['lapel' + k].lines['edge' + k], d_)) for d_ in (.005, .010)]; c = w['sleeve' + k]; L = next(L for l, L in c.lines.items() if l[:4] == 'cuff'); e, _ = near(c, L, .12); c.height += .0022 * smooth(.080, .078, e) * smooth(.052, .054, e); c.shade *= 1 - .35 * (np.exp(-((e - .082) / .003) ** 2) + np.exp(-((e - .050) / .003) ** 2)); [stitch(c, beside(c, L, q)) for q in (.055, .077)]; [stitch(c, beside(c, L, q)) for q in (.010, .014)]
    [stitch(w['collar'], beside(w['collar'], w['collar'].lines['edge'], q)) for q in (.005, .010)]; [stitch(w['belt'], beside(w['belt'], w['belt'].lines[n], q)) for n in ('beltlow', 'belthigh') for q in (.004, .010, .016)]; c = w['tailA']; [stitch(c, beside(c, c.lines[n], q)) for n in c.lines if n != 'tailAtop' for q in (.004, .010)]
    rows_of(w, 1.17, (-.012, -.10, -.24), .050, r=.0135, high=.0045); m = w.o.flat('belt', (.045, -.3, 1.055)); buckled(w, 'belt', m, (.033, .028)); vent(b, .36); [finish_shade(c, .2, .07, .52) for c in w.cloth]; plain(w['lining'], '#b9a27a', '#cdb890', 1); plaid(w['lining'], None, [(.06, .01, .014, '#3a2f26', .6), (.06, .035, .003, '#7a2430', .8)]); w['lining'].shade *= .6; horn(w['button'], '#4a3320'); return w.done(thick=.003, inner=dict(hem=.34, cuff=.07, front=.11), long_=dict(leg1=.58))
def buckled(w, name, q, half_=(.03, .026), color='#4a3320', wire=.0032, chart='buckle', metal=0, rough=.35):
    """A buckle: a frame of leather or metal on the belt."""
    c = w.C[chart]; c.color[:] = hexa(color); c.rough[:] = rough; c.metal[:] = metal
    def f(m, o): x, n, u, W = o.spot(name, q); s = np.cross(u, n); a = np.linspace(0, 2 * np.pi, 21); g = lambda v: np.sign(v) * np.abs(v) ** .35; from extras import tube_net; C = x + n * .005 + (g(np.cos(a)) * half_[0])[:, None] * s + (g(np.sin(a)) * half_[1])[:, None] * u; add_net(m, tube_net(np.concatenate([C, C[1:2]]), np.full(22, wire), 6, n), W, c); add_net(m, tube_net(np.stack([x + n * .006 - u * half_[1], x + n * .007, x + n * .006 + u * half_[1]]), np.full(3, wire * .8), 6, n), W, c)
    w.props.append(f)
def add_net(m, P, W, c):
    from extras import quads, weld
    from sheets import netuv
    X = P.reshape(-1, 3); F = quads(np.arange(len(X)).reshape(P.shape[:2])); U = netuv(P).reshape(-1, 2); U = c.lo + (c.hi - c.lo) * (.05 + .9 * (U - U.min(0)) / np.maximum(np.ptp(U, 0), 1e-6)); m.add(X, normals(X, F, weld(X)), F, np.tile(W, (len(X), 1)), c.uv(U))

from jackets import *                                                             # (more cuts; they enter themselves in ALL)
if __name__ == '__main__':
    import garments                                                           # (not as __main__, or the kept files would not open elsewhere)
    for n in sys.argv[1:]: n != 'new' and garments.ALL[n](2 if 'new' in sys.argv else 1)
