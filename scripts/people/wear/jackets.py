"""Jackets, parkas and down coats: more cuts and cloths in the way of garments.py."""
from garments import *

# ------------------------------------------------------------------ parts they share
CANVAS = dict(mass=.58, warp=5500, weft=5500, shear=1300, bend=1.7e-4); SHELL = dict(mass=.36, warp=3500, weft=3500, shear=900, bend=1.0e-4); HIDE = dict(mass=.85, warp=6000, weft=6000, shear=1900, bend=2.3e-4); SOFT = dict(mass=.42, warp=2600, weft=2600, shear=700, bend=1.6e-4); SHAG = dict(mass=.8, warp=4000, weft=4000, shear=1000, bend=6e-4)
MAN = dict(r=[.056, .059, .055, .052, .049, .048], over=.006, wrist=.02); TURN = {'collar': FOLDED}; ARMS = dict(wide=1.03, long_=1.075); OPEN = [['frontL', 'frontR', 'back'], ['collar']]
def closed(d, P, inf, stuff, stack=OPEN, stiff=40, more=None, **k): return d, Hung(P, d, stuff, stack=stack, ties=held(inf, (), pins=('neckB', 'rollL', 'rollR'), stiff=stiff, more=more), **k)
def band(c, L, wide, paint, deep=.0010):
    """Another cloth along the border L: rib at cuffs and hem, a sewn-on band."""
    e, _ = near(c, L, wide + .02); k = smooth(wide + .0004, wide - .0004, e); keep = {n: getattr(c, n).copy() for n in ('color', 'height', 'rough', 'shade', 'metal')}; c.height[:] = 0; paint(c)
    for n, a in keep.items(): t = k[..., None] if a.ndim == 3 else k; getattr(c, n)[:] = a * (1 - t) + getattr(c, n) * t
    g = np.exp(-((e - wide) / .0016) ** 2); c.height -= deep * g; c.shade *= 1 - .4 * g; return e
def edges(w, names): return [(c, l, L) for c in w.cloth for l, L in c.lines.items() if any(l.startswith(n) for n in names)]
def ribbed(w, color, light=None, hem=.058, cuff=.058, stitch=.0040, rib=2, collar=True):
    f = lambda c: knit(c, color, light, stitch, rib, 3, .8)
    for c, l, L in edges(w, ('hem', 'cuff')): (hem if l[:3] == 'hem' else cuff) and band(c, L, hem if l[:3] == 'hem' else cuff, f)
    if collar and 'collar' in w: c = w['collar']; c.height[:] = 0; f(c)
def placket(w, wide=.046, beyond=.010, rows=(.008, -.006), color=None):
    """The strip that covers the zipper of a parka: it belongs to the left front and reaches a little over the right one. Its middle line is returned (for snaps)."""
    for c, l, L in edges(w, ('zip',)):
        left = c.name == 'frontL' or (c.name == 'collar' and L[:, 0].mean() < (c.lo[0] + c.hi[0]) / 2) == w_left(w); k = wide if left else beyond; e, _ = near(c, L, .09); m = smooth(k + .0005, k - .0005, e); c.height += .0030 * m; c.shade *= 1 - .55 * np.exp(-((e - k) / .0045) ** 2) * (1 - m); c.color *= (1 - .10 * np.exp(-((e - k) / .0012) ** 2))[..., None]
        if left: [stitch(c, beside(c, L, k - q if q > 0 else -q), color) for q in rows]
def w_left(w):
    """True if the collar's flat picture begins (small u) at the left front."""
    c = w['collar']; o = w.o; no = o.names.index('collar'); i = o.wn == no; x = o.X[o.wp[i]]; u = o.U[i][:, 0]; f = x[:, 1] < np.quantile(x[:, 1], .15); return bool(u[f][x[f, 0] > .01].mean() < u[f][x[f, 0] < -.01].mean()) if (x[f, 0] > .01).any() and (x[f, 0] < -.01).any() else True
def snaps(w, places, name='frontL', r=.0078, high=.0026, chart='snap'):
    for x, z in places: w.button(name, w.at(name, x, z), chart=chart, r=r, high=high, lift=.0025)
def metal(c, color='#8d8f92', rough=.32, holes=0): horn(c, color, rough=rough, holes=holes); c.metal[:] = 1
def cord_channel(w, z, wide=.024, seed=0):
    """A drawstring runs round the waist inside the coat: two stitched lines, the cloth gathered between and beside them."""
    for n in ('frontL', 'frontR', 'back'):
        c = w[n]; m = w.o.wn == w.o.names.index(n); U, X = w.o.U[m], w.o.X[w.o.wp[m]]; s = 1 if n != 'back' else -1; q = np.linspace(U[:, 0].min(), U[:, 0].max(), 30); v = [np.median(U[k][:, 1]) if k.any() else np.nan for k in [(np.abs(U[:, 0] - a) < .02) & (np.abs(X[:, 2] - z) < .012) for a in q]]; v = np.array(v); ok = np.isfinite(v)
        if ok.sum() < 3: continue
        v = nd.gaussian_filter1d(np.interp(q, q[ok], v[ok]), 2, mode='nearest'); L = np.stack([q, v], 1); [stitch(c, L + [0, o]) for o in (-wide / 2, wide / 2)]; e, _ = near(c, L, .09); g = nd.gaussian_filter(np.random.default_rng([seed, 15]).standard_normal((c.h, c.w), np.float32), (.020 * c.d, .0042 * c.d)); g /= g.std() + 1e-9; c.height += .0016 * g * .6 * smooth(.075, .008, e); c.shade *= 1 - .16 * np.exp(-((np.abs(e) - wide / 2) / .004) ** 2)
def bellows(c, o, w_, h, turn=0, flap_=.062, color=None, r=.010):
    """A big pocket sewn on, with its own flap."""
    a = np.radians(turn); up = np.array([-np.sin(a) * -1, np.cos(a)]); m = np.asarray(o, float); patch(c, rect(m, w_, h, turn, r), .0040, .0040, dark=.32, soft=.007); [stitch(c, inset(np.concatenate([(q := rect(m, w_, h, turn, r)), q[:1]])[:-1], k), color) for k in (.004,)]; flap(c, m + up * (h / 2 - .004), w_ + .008, flap_, turn, .010, color, thick=.0030, gap=False)
def cuff_tab(w, wide=.034, long_=.075, z=.045, color=None, chart='snap'):
    """A strap at the cuff with a snap."""
    for s, k in ((1, 'sleeveL'), (-1, 'sleeveR')): c = w[k]; q = w.o.flat(k, wrist(w, s)) + [0, z]; patch(c, rect(q, long_, wide, 0, [.002, .012, .012, .002] if s > 0 else [.012, .002, .002, .012]), .0022); stitch(c, inset(rect(q, long_, wide, 0, .010), .004), color); w.button(k, q + [s * long_ * .32, 0], chart=chart, r=.0075, high=.0024, lift=.002)
def double_seams(w, color=None, names=('shoulder', 'arm', 'side'), d=(.005, .011)):
    """Rows of stitches beside the seams, as on work clothes and leather."""
    for c, l, L in edges(w, names):
        if c.name[:6] != 'sleeve' or l[:3] == 'arm': [stitch(c, beside(c, L, k), color) for k in d]
def diamonds(c, pitch=.052, deep=.0030, seed=0, fat=.0022):
    """Quilted all over in diamonds."""
    r = 2 ** -.5; a, b = (c.U + c.V) * r, (c.U - c.V) * r; d = lambda q: np.abs(q / pitch - np.round(q / pitch)) * pitch; x, y = d(a), d(b); e = np.minimum(x, y); c.height += fat * (smooth(0, .5, x / pitch) * smooth(0, .5, y / pitch)) ** .5 - deep * np.exp(-(e / .0030) ** 2); s = .5 + .5 * np.sin((c.U) * 2 * np.pi / .003); c.shade *= 1 - .34 * np.exp(-(e / .0036) ** 2); c.color *= (1 - .20 * np.exp(-(e / .0014) ** 2) * (1 - .5 * s))[..., None]

# ------------------------------------------------------------------ parka
def parka_(who, top, hem, waist, high, **k):
    d = Dummy(Person(who), h=.008); o = outside(d, **k, tip=.002); P, inf = zipped(d, o, top, lambda x, y: hem - .035 * smooth(-.02, .12, y), lambda q: high + .004 * q, out=.012, lean=.004); return closed(d, P, inf, {'': dict(CANVAS, mass=.46, bend=1.3e-4), 'sleeveL': ARMS, 'sleeveR': ARMS, 'collar': dict(bend=9e-4)}, stack=())
@pattern(want=3700, extra=[('snap', (.02, .02), 1.6)])
def parka():
    """Down to the thigh, strong cotton, a strip over the zipper, four pockets, a cord round the waist; the hood comes from extras.py."""
    return parka_('Male_Adult_11', 1.500, .765, 1.06, .062, room=[(1.0, .024), (1.36, .024), (1.46, .015), (1.52, .010), (1.6, .008)], flare=[(.6, .06), (.9, .08), (1.0, .10), (1.08, -.10), (1.16, -.10), (1.3, -.05)], flank=[(.6, .06), (.9, .08), (1.0, .10), (1.08, -.18), (1.18, -.26), (1.32, -.28)], sleeve=dict(r=[.061, .064, .060, .056, .052, .050], over=.010, wrist=.02))
def parka_paint(w, dark, light, waist, chest, hips, x, z0, cloth=None, snap='#4a4a46', tab=True, lining='#2b2c26'):
    for i, c in enumerate(w.cloth): (cloth or (lambda c, i: twill(c, dark, light, .0017, seed=i, depth=.7)))(c, i); sew(c, w.shared - ZIPS, dark=.14)
    double_seams(w, d=(.006,)); placket(w); cord_channel(w, waist)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): bellows(w[n], w.at(n, s * x, hips), .165, .175, turn=-3 * s); zip_pocket(w[n], w.at(n, s * (x - .035), chest + .055), w.at(n, s * (x + .02), chest - .055)); [w.button(n, w.at(n, s * (x + k), hips + .055), chart='snap', r=.0075, high=.0024, lift=.004) for k in (-.055, .055)]
    snaps(w, [(.023, z) for z in z0]); tab and cuff_tab(w); [stitch(c, beside(c, L, .022)) for c, l, L in edges(w, ('hem', 'cuff'))]; vent(w['back'], .16, seam_=False)
    for c, l, L in edges(w, ('hem', 'cuff', 'collartop')): wear(c, near(c, L, .05)[0], .10, .10, wide=.010)
    [finish_shade(c, .2, .06, .74) for c in w.cloth]; satin(w['lining'], lining); w['lining'].shade *= .55; metal(w['snap'], snap); return w.done(inner=dict(hem=.24, cuff=.06, collartop=.12), sink=.003)
@parka.painter
def _(w): return parka_paint(w, '#33372a', '#565b42', 1.06, 1.29, .915, .135, (1.46, 1.36, 1.25, 1.14, 1.03, .92, .82))
@variant('parkablack', 'parka')
def _(w): return parka_paint(w, '#141518', '#292b30', 1.06, 1.29, .915, .135, (1.46, 1.36, 1.25, 1.14, 1.03, .92, .82), cloth=lambda c, i: nylon(c, '#17181b', i, .9, .62), snap='#2b2c2f')

# ------------------------------------------------------------------ short jackets of men
TRIM = dict(room=[(1.0, .014), (1.36, .015), (1.46, .010), (1.52, .007), (1.6, .007)], flare=[(.8, .0), (1.0, -.03), (1.15, -.08), (1.3, -.05)], flank=[(.8, .0), (1.0, -.06), (1.10, -.14), (1.2, -.32), (1.32, -.32)])
def jacket_(who, top, hem, fit, stuff, sleeve=MAN, width=((0, .062), (.08, .064), (.14, .074), (.20, .084)), lean=.30, cuff=.02, drawn=None, stiff=40):
    d = Dummy(Person(who), h=.008); o = outside(d, **fit, sleeve=sleeve); P, inf = fronts(d, o, top=top, over=0, hem=hem, cuff=cuff, zip_=True); P.append(turndown(o, P, inf, width, lean)); q = {'': stuff, 'sleeveL': ARMS, 'sleeveR': ARMS, **TURN}
    if drawn: q[''] = dict(stuff, wide=lambda u, v: np.where(v < drawn[0], drawn[1], 1.0))
    return closed(d, P, inf, q, stiff=stiff)
@pattern(want=3300, extra=[('snap', (.02, .02), 1.6), ('pull', (.02, .02), 1.5)])
def duck():
    """Work jacket of brown canvas with a corduroy collar."""
    return jacket_('Male_Adult_11', 1.455, .885, TRIM, CANVAS, drawn=(.045, .95))
@duck.painter
def _(w):
    T = '#b98d55'
    for i, c in enumerate(w.cloth): plain(c, '#6e4a2a', '#94683d', i, .0021, 1.2, .86); sew(c, w.shared - ZIPS, dark=.22); big = noise(c, .05, 60 + i) * .5 + noise(c, .012, 70 + i) * .5; c.color *= (1 + .07 * big)[..., None]
    double_seams(w, T, d=(.004, .009, .014)); b = w['back']; L = [w.at('back', x, 1.335, .4) for x in np.linspace(-.21, .21, 9)]; seam(b, L); [stitch(b, [q - [0, k] for q in L], T) for k in (.004, .009)]
    for s, n in ((1, 'frontL'), (-1, 'frontR')): c = w[n]; L = [w.at(n, s * .115, 1.10), w.at(n, s * .175, .965)]; slot(c, *L, .0026, .0018); [stitch(c, [q + [-s * k, 0] for q in L], T) for k in (.006, .012)]; q = rect(w.at(n, s * .125, 1.01), .155, .20, 0, .012); stitch(c, q, T); stitch(c, inset(q, .006), T)
    c = w['frontL']; q = rect(w.at('frontL', .105, 1.265), .120, .135, 0, .012); patch(c, q, .0018); [stitch(c, inset(q, k), T) for k in (.004, .009)]; e = np.array([.056, 0]); m = w.at('frontL', .105, 1.265) + [0, .045]; stitch(c, [m - e, m + e], T)
    for c, l, L in edges(w, ('hem', 'cuff')): band(c, L, .046, lambda c: plain(c, '#6b4727', '#8f643a', 7, .0021, 1.2, .86)); [stitch(c, beside(c, L, k), T) for k in (.005, .041, .051)]; wear(c, near(c, L, .05)[0], .22, .05, wide=.004)
    for c, l, L in edges(w, ('zip',)): zipper(c, L, color='#3a2a1c', teeth='#a98a4c', metal=.8); stitch(c, beside(c, L, .014), T)
    c = w['collar']; c.height[:] = 0; cord(c, '#3a281c', .0036, 5); edge_stitch(c, 'edge', .006); wear(c, near(c, c.lines['edge'], .05)[0], .25, wide=.004); [finish_shade(c, .2, .05, .88) for c in w.cloth]; plain(w['lining'], '#3b2c22', '#5a3b2b', 1); w['lining'].shade *= .55; w['pull'].color[:] = hexa('#a98a4c'); w['pull'].metal[:] = .8; w['pull'].rough[:] = .4; pull(w, 'frontL', w.at('frontL', .004, 1.40)); return w.done(inner=dict(hem=.10, cuff=.05, front=.05, zip=.07), sink=.003)
@variant('sherpa', 'duck')
def _(w):
    T = '#b27a3c'
    for i, c in enumerate(w.cloth): twill(c, '#22324a', '#5b7497', .0019, i, .9, wear=.10 * noise(c, .05, 80 + i)); sew(c, w.shared - ZIPS, dark=.25)
    double_seams(w, T, d=(.003, .009)); b = w['back']; L = [w.at('back', x, 1.335, .4) for x in np.linspace(-.21, .21, 9)]; seam(b, L); [stitch(b, [q - [0, k] for q in L], T) for k in (.003, .009)]; [(seam(b, q), [stitch(b, [p + [k, 0] for p in q], T) for k in (.003, .009)]) for s in (1, -1) for q in [[w.at('back', s * .115, 1.33, .4), w.at('back', s * .085, .94, .4)]]]
    for s, n in ((1, 'frontL'), (-1, 'frontR')):
        c = w[n]; m = w.at(n, s * .110, 1.300); L = [w.at(n, s * x, 1.302) for x in (.012, .06, .11, .16, .20)]; seam(c, L); stitch(c, [q + [0, .004] for q in L], T); flap(c, m, .125, .052, 0, .010, T, .0022); w.button(n, m - [0, .034], chart='snap', r=.0085, high=.003, lift=.002)
        for a in (-.035, .040): q = [w.at(n, s * (.110 + a), 1.245), w.at(n, s * (.095 + a * .5), .94)]; seam(c, q); [stitch(c, [p + [k, 0] for p in q], T) for k in (.003, .009)]
        L = [w.at(n, s * .115, 1.09), w.at(n, s * .160, .975)]; welt(c, (L[0] + L[1]) / 2, .024, .13, turn=-20 * s)
    for c, l, L in edges(w, ('hem', 'cuff')): band(c, L, .040, lambda c: twill(c, '#22324a', '#5b7497', .0019, 9, .9)); [stitch(c, beside(c, L, k), T) for k in (.004, .036)]; wear(c, near(c, L, .05)[0], .7, wide=.0035)
    for c, l, L in edges(w, ('zip',)): e, _ = near(c, L, .06); left = c.name == 'frontL'; k = .034 if left else .004; c.height += .0022 * smooth(k + .0005, k - .0005, e); c.shade *= 1 - .4 * np.exp(-((e - k) / .004) ** 2) * (e > k); left and [stitch(c, beside(c, L, q), T) for q in (.004, .030)]; wear(c, e, .3, wide=.003)
    snaps(w, [(.017, z) for z in (1.42, 1.315, 1.205, 1.095, .985, .905)], r=.0088, high=.003); c = w['collar']; c.height[:] = 0; pile(c, '#d6ccb6', '#efe8d8', .0065, 5, 1.3); [finish_shade(c, .2, .05, .88) for c in w.cloth]; pile(w['lining'], '#cfc4ad', '#e8dfcc', .0065, 2); w['lining'].shade *= .7; metal(w['snap'], '#a98254', .38); return w.done(thick=.007, inner=dict(hem=.10, cuff=.05, front=.05, zip=.07), sink=.003)
@pattern(want=3300, extra=[('pull', (.02, .02), 1.5), ('snap', (.02, .02), 1.6)])
def biker():
    """Black leather jacket of a man, zipped, with a turned-down collar."""
    return jacket_('Male_Adult_11', 1.415, .925, dict(TRIM, room=[(1.0, .012), (1.36, .013), (1.46, .010), (1.52, .007), (1.6, .007)]), HIDE, sleeve=dict(r=[.053, .056, .052, .049, .046, .045], over=.004, wrist=.02), width=((0, .055), (.08, .057), (.14, .068), (.20, .080), (.25, .084)), lean=.36, drawn=(.035, .97))
def leather_paint(w, color, zips='#b9bbbd', chest=1.27, hip=1.03, x=.115, yoke=1.36, worn=1.0, hem=.90, pullz=1.36, collar_snaps=False):
    for i, c in enumerate(w.cloth): leather(c, color, i, worn=worn); sew(c, w.shared - ZIPS, deep=.0012, dark=.12)
    double_seams(w, names=('shoulder', 'arm'), d=(.004, .009)); b = w['back']; L = [w.at('back', a, yoke - .02 * (1 - (a / .2) ** 2), .4) for a in np.linspace(-.20, .20, 11)]; seam(b, L); [stitch(b, [q - [0, k] for q in L]) for k in (.004,)]; m = (b.lo[0] + b.hi[0]) / 2; seam(b, [w.at('back', 0, yoke - .02, .4), w.at('back', 0, hem + .05, .4)])
    for s, n in ((1, 'frontL'), (-1, 'frontR')):
        c = w[n]; L = [w.at(n, s * a, z) for a, z in ((x + .055, yoke + .02), (x + .035, chest - .02), (x + .03, hip), (x + .035, hem + .04))]; seam(c, L); stitch(c, [q + [-s * .004, 0] for q in L]); zip_pocket(c, w.at(n, s * (x - .035), hip + .065), w.at(n, s * (x + .015), hip - .065), '#0c0c0d', zips); s > 0 and zip_pocket(c, w.at(n, s * (x - .05), chest + .012), w.at(n, s * (x + .03), chest - .012), '#0c0c0d', zips)
    for c, l, L in edges(w, ('hem', 'cuff')): seam(c, beside(c, L, .036)); [stitch(c, beside(c, L, k)) for k in (.004, .032)]
    for c, l, L in edges(w, ('zip',)): zipper(c, L, color='#0e0e0f', teeth=zips, metal=.9, shine=.28); e, _ = near(c, L, .03); c.height += .0012 * smooth(.022, .010, e); stitch(c, beside(c, L, .013))
    c = w['collar']; edge_stitch(c, 'edge', .006)
    for c, l, L in edges(w, ('hem', 'cuff', 'edge', 'zip', 'collarL', 'collarR')): wear(c, near(c, L, .05)[0], .55 * worn, wide=.0035)
    [finish_shade(c, .15) for c in w.cloth]; satin(w['lining'], '#141416'); w['lining'].shade *= .55; w['pull'].color[:] = hexa(zips); w['pull'].metal[:] = 1; w['pull'].rough[:] = .3; metal(w['snap']); pull(w, 'frontL', w.at('frontL', .004, pullz)); return w.done(inner=dict(hem=.10, cuff=.05, zip=.08, collarL=.03, collarR=.03, edge=.03), sink=.003, thick=.0036)
@biker.painter
def _(w): return leather_paint(w, '#1a1817')
@variant('bikerbrown', 'biker')
def _(w): return leather_paint(w, '#4a2f1f', '#a8884e', worn=1.6)
@pattern(want=3300, extra=[('pull', (.02, .02), 1.5)])
def bomber():
    """Short jacket with a round body and knitted collar, cuffs and waistband."""
    d = Dummy(Person('Male_Adult_11'), h=.008); o = outside(d, room=[(1.0, .024), (1.36, .022), (1.46, .015), (1.52, .008), (1.6, .007)], flare=[(.8, -.05), (.98, -.30), (1.06, .0), (1.15, -.02), (1.3, -.04)], flank=[(.8, -.05), (.98, -.35), (1.06, -.05), (1.15, -.15), (1.32, -.25)], sleeve=dict(r=[.060, .063, .060, .057, .051, .043], over=.010, wrist=.02), tip=.002); P, inf = zipped(d, o, 1.488, .925, lambda q: .036 + .006 * q, out=.006, lean=.003); s = dict(SHELL, long_=lambda u, v: np.where(v < .058, 1, 1.03))
    return closed(d, P, inf, {'': dict(s, wide=lambda u, v: np.where(v < .058, .87, 1.03)), 'sleeveL': dict(wide=lambda u, v: np.where(v < .058, .80, 1.04), long_=1.05), 'sleeveR': dict(wide=lambda u, v: np.where(v < .058, .80, 1.04), long_=1.05), 'collar': dict(bend=9e-4, wide=.95)}, stack=())
def bomber_paint(w, cloth, rib, light=None, pockets=True, zips='#8a8c90', stripes=None, arm=True):
    for i, c in enumerate(w.cloth): cloth(c, i); sew(c, w.shared - ZIPS, deep=.0010, dark=.16)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): L = [w.at(n, s * .110, 1.13), w.at(n, s * .165, 1.005)]; welt(w[n], (L[0] + L[1]) / 2, .026, .15, turn=-23 * s); w.button(n, (L[0] + L[1]) / 2 + [s * .001, 0], chart='pull', r=.0070, high=.002, lift=.002)
    if arm: c = w['sleeveL']; q = w.o.flat('sleeveL', (.34, -.02, 1.30)); zip_pocket(c, q + [0, .05], q - [0, .05], '#15161a', zips)
    if stripes:
        for k in ('sleeveL', 'sleeveR'): c = w[k]; m = w.o.flat(k, ((.42, -.42)[k == 'sleeveR'], .05, 1.20)); e = np.abs(c.U - m[0]); [c.color.__setitem__(slice(None), mix(c.color, hexa(col) * (1 + .1 * noise(c, .002, 4))[..., None], smooth(wd / 2 + .0006, wd / 2 - .0006, np.abs(c.U - m[0] - o)))) for o, wd, col in stripes]
    ribbed(w, rib, light)
    for c, l, L in edges(w, ('zip',)): zipper(c, L, teeth=zips, metal=.6)
    [finish_shade(c, .2) for c in w.cloth]; satin(w['lining'], rib); w['lining'].shade *= .55; w['pull'].color[:] = hexa(zips); w['pull'].metal[:] = .8; w['pull'].rough[:] = .35; pull(w, 'frontL', w.at('frontL', .004, 1.46)); return w.done(inner=dict(hem=.06, cuff=.05, collartop=.06), sink=.003, thick=.005)
@bomber.painter
def _(w): return bomber_paint(w, lambda c, i: (nylon(c, '#3a3f2e', i, .8, .58), None), '#2b2f22', '#454a36')
@variant('bomberblack', 'bomber')
def _(w): return bomber_paint(w, lambda c, i: nylon(c, '#16171a', i, .8, .55), '#121315', '#2a2b2f')
@variant('track', 'bomber')
def _(w): return bomber_paint(w, lambda c, i: (knit(c, '#1d2a44', '#2a3b5e', .0022, 0, i, .22), c.rough.__setitem__(slice(None), .68)), '#18233a', '#2c3c5c', zips='#c9cbce', stripes=[(-.017, .011, '#d9d9d6'), (.004, .011, '#d9d9d6'), (.025, .011, '#d9d9d6')], arm=False)
@pattern(want=3500, extra=[('snap', (.02, .02), 1.6)])
def barn():
    """Quilted jacket for bad weather with a corduroy collar and patch pockets."""
    return jacket_('Male_Adult_11', 1.455, .800, dict(TRIM, room=[(1.0, .019), (1.36, .018), (1.46, .011), (1.52, .007), (1.6, .007)], flare=[(.7, .04), (1.0, .02), (1.15, -.06), (1.3, -.05)], flank=[(.7, .05), (1.0, .03), (1.10, -.10), (1.2, -.30), (1.32, -.30)]), dict(SOFT, mass=.5, bend=3.2e-4))
def barn_paint(w, color, collar, x=.125, hip=.93, snap_z=(1.42, 1.29, 1.16, 1.03, .90), hem=.80, chest=None, trim=None, cordy=True):
    trim = trim or collar
    for i, c in enumerate(w.cloth):
        nylon(c, color, i, .7, .66)
        if c.name != 'collar': diamonds(c, .050, seed=i)
        sew(c, w.shared - ZIPS, deep=.0014, dark=.2)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): c = w[n]; m = w.at(n, s * x, hip); patch(c, rect(m, .165, .185, -3 * s, .012), .0030, .003, soft=.006); q = m + [0, .0925]; flap(c, q, .172, .056, -3 * s, .012, None, .0026, gap=False)
    f = lambda c: (cord(c, trim, .0030, 4) if cordy else twill(c, trim, trim, .002, 4))
    for c, l, L in edges(w, ('hem', 'cuff')): band(c, L, .010, f)
    for c, l, L in edges(w, ('zip',)): left = c.name == 'frontL'; k = .040 if left else .003; e, _ = near(c, L, .06); c.height += .0026 * smooth(k + .0005, k - .0005, e); c.shade *= 1 - .45 * np.exp(-((e - k) / .005) ** 2) * (e > k); left and [stitch(c, beside(c, L, q)) for q in (.005, .035)]
    snaps(w, [(.020, z) for z in snap_z], r=.0085, high=.003); c = w['collar']; c.height[:] = 0; f(c); edge_stitch(c, 'edge', .006); [finish_shade(c, .2, .06, hem) for c in w.cloth]; plaid_lining(w); metal(w['snap'], '#6e6a5e'); return w.done(thick=.006, inner=dict(hem=.20, cuff=.05, zip=.08), sink=.003)
def plaid_lining(w):
    from extras import plaid
    plain(w['lining'], '#2f3b33', '#3e4b41', 1); plaid(w['lining'], None, [(.05, .01, .012, '#8a2f2c', .6), (.05, .032, .003, '#d8c9a4', .7)]); w['lining'].shade *= .6
@barn.painter
def _(w): return barn_paint(w, '#2f3527', '#4a3423')
@variant('barnnavy', 'barn')
def _(w): return barn_paint(w, '#1a2132', '#3a2618')
@pattern(want=4200, extra=[('pull', (.02, .02), 1.5)])
def vest():
    """A down vest over a fleece jacket, in one piece."""
    d = Dummy(Person('Male_Adult_11'), h=.008); o = outside(d, room=[(1.0, .020), (1.36, .020), (1.46, .015), (1.52, .010), (1.6, .008)], flare=[(.8, .03), (1.0, .0), (1.15, -.05), (1.3, -.05)], flank=[(.8, .03), (1.0, .0), (1.10, -.12), (1.2, -.30), (1.32, -.30)], sleeve=dict(r=[.050, .054, .051, .049, .046, .044], over=.004, wrist=.02)); P, inf = zipped(d, o, 1.500, .875, lambda k: .066 + .004 * k, out=.012, lean=.004); body = dict(rolls(.060, .022, fat=1.09, wide=1.02, draw=.985, press=45, ends=[(0, .022, .97)]), bend=4.5e-4, mass=.5)
    return closed(d, P, inf, {'': dict(DOWN, **body), 'sleeveL': dict(SOFT, **ARMS), 'sleeveR': dict(SOFT, **ARMS), 'collar': dict(DOWN, bend=6e-4, **rolls(.033, 0, fat=1.12, press=80))}, stack=(), thick=.006)
def vest_paint(w, shell, arms, light=None, rough=.54):
    for i, c in enumerate(w.cloth): (fleece(c, arms, i) if arms and c.name[:6] == 'sleeve' else nylon(c, shell, i, 1.0, rough))
    for i, c in enumerate(w.cloth):
        if c.name[:6] == 'sleeve':
            sew(c, w.shared, dark=.1)
            for l, L in c.lines.items():
                e, _ = near(c, L, .06)
                if l[:3] == 'arm': c.shade *= 1 - .55 * np.exp(-(e / .009) ** 2); c.height -= .003 * np.exp(-(e / .004) ** 2)
                if l[:4] == 'cuff': band(c, L, .050, lambda c: knit(c, arms, light, .0034, 1, 3, .6))
            continue
        q = (.060, .022) if c.name != 'collar' else (.033, 0); quilt(c, *q, seed=i); sew(c, w.shared - ZIPS, deep=.0014, dark=.2)
        for l, L in c.lines.items():
            if l[:3] == 'hem': gather(c, near(c, L, .08)[0], .022, i)
            if l[:3] == 'arm': gather(c, near(c, L, .05)[0], .009, i); stitch(c, beside(c, L, .009))
            if l in ZIPS: zipper(c, L, teeth='#3a3b3e')
    for s, n in ((1, 'frontL'), (-1, 'frontR')): zip_pocket(w[n], w.at(n, s * .145, 1.10), w.at(n, s * .160, .955))
    [finish_shade(c, .15) for c in w.cloth]; fleece(w['lining'], arms or shell); w['lining'].shade *= .6; w['pull'].color[:] = hexa('#2c2d30'); w['pull'].rough[:] = .4; pull(w, 'collar', w.at('collar', .004, 1.54)); return w.done(thick=.009, inner=dict(hem=.06, cuff=.04, collartop=.10), sink=.003)
@vest.painter
def _(w): return vest_paint(w, '#1b2333', '#6b6d72', '#8c8e93')
@variant('vestblack', 'vest')
def _(w): return vest_paint(w, '#17181b', '#5a4a3a', '#7d6a55')

# ------------------------------------------------------------------ down coats
@pattern(want=4600, extra=[('pull', (.02, .02), 1.5)])
def downlong():
    """Down coat of a man, to the knee."""
    d = Dummy(Person('Male_Adult_02'), h=.008); o = outside(d, room=[(1.0, .022), (1.36, .023), (1.46, .016), (1.52, .010), (1.6, .008)], flare=[(.4, .03), (.8, .04), (1.0, .02), (1.15, -.05), (1.3, -.05)], flank=[(.4, .04), (.8, .05), (1.0, .03), (1.10, -.10), (1.2, -.25), (1.32, -.25)], sleeve=dict(r=[.063, .066, .062, .058, .052, .049], over=.010, wrist=.02), tip=.002)
    P, inf = zipped(d, o, 1.500, .515, lambda k: .074 + .004 * k, out=.012, lean=.004); body = dict(rolls(.084, .030, fat=1.10, wide=1.02, draw=.985, press=50), bend=4.5e-4, mass=.5); arm = rolls(.080, .024, ends=[(0, .024, .80)]); return closed(d, P, inf, {'': dict(DOWN, **body), 'sleeveL': dict(DOWN, **arm), 'sleeveR': dict(DOWN, **arm), 'collar': dict(DOWN, bend=6e-4, **rolls(.037, 0, fat=1.12, press=80))}, stack=(), thick=.007)
def down_paint(w, color, body, arm, collar, x, hip, z, hem=.024, rough=.52, long_=None, pockets=.15, teeth='#3a3b3e', cloth=None):
    nylon_shell(w, color, rough=rough)
    if cloth: [cloth(c, i) for i, c in enumerate(w.cloth)]
    all_quilted(w, *body, arm, collar, hem=hem, teeth=teeth)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): zip_pocket(w[n], w.at(n, s * x, hip + pockets / 2), w.at(n, s * (x + .015), hip - pockets / 2))
    [finish_shade(c, .15) for c in w.cloth]; nylon(w['lining'], color); w['lining'].shade *= .55; w['pull'].color[:] = hexa('#2c2d30'); w['pull'].rough[:] = .4; pull(w, 'collar', w.at('collar', .004, z)); return w.done(thick=.010, inner=dict(hem=.06 if long_ is None else .20, cuff=.05, collartop=.10), sink=.003, long_=long_)
@downlong.painter
def _(w): return down_paint(w, '#1a1c20', (.084, .030), (.080, .024), (.037, 0), .155, 1.0, 1.55, hem=0, long_=dict())
FDOWN = dict(r=[.057, .060, .056, .053, .048, .046], over=.009, wrist=.02)
@pattern(want=4200, extra=[('pull', (.02, .02), 1.5)])
def fpuffer():
    """Short down jacket of a woman, in a strong colour."""
    d = Dummy(Person('Female_Adult_13'), h=.008); o = outside(d, room=[(1.0, .018), (1.30, .021), (1.40, .015), (1.46, .010), (1.54, .008)], flare=[(.8, .03), (1.0, .0), (1.10, -.06), (1.25, -.06)], flank=[(.8, .03), (1.0, .0), (1.06, -.14), (1.16, -.30), (1.26, -.30)], sleeve=FDOWN, tip=.002)
    P, inf = zipped(d, o, 1.440, .905, lambda k: .070 + .004 * k, out=.012, lean=.004); body = rolls(.062, .024, ends=[(0, .024, .92)]); arm = rolls(.062, .022, ends=[(0, .022, .80)]); return closed(d, P, inf, {'': dict(DOWN, **body), 'sleeveL': dict(DOWN, **arm), 'sleeveR': dict(DOWN, **arm), 'collar': dict(DOWN, bend=6e-4, **rolls(.035, 0, fat=1.12, press=80))}, stack=(), thick=.007)
@fpuffer.painter
def _(w): return down_paint(w, '#8e4a16', (.062, .024), (.062, .022), (.035, 0), .135, 1.05, 1.485, pockets=.13)
@variant('fpufferblack', 'fpuffer')
def _(w): return down_paint(w, '#17181b', (.062, .024), (.062, .022), (.035, 0), .135, 1.05, 1.485, pockets=.13, rough=.42)
@variant('fpufferblue', 'fpuffer')
def _(w): return down_paint(w, '#1d4a78', (.062, .024), (.062, .022), (.035, 0), .135, 1.05, 1.485, pockets=.13, rough=.42)
@pattern(want=4900, extra=[('pull', (.02, .02), 1.5), ('buckle', (.07, .06), 1.6)])
def fdown():
    """Down coat of a woman to the calves, with a belt."""
    d = Dummy(Person('Female_Adult_13'), h=.008); o = outside(d, room=[(1.0, .016), (1.10, .015), (1.30, .019), (1.40, .015), (1.46, .010), (1.54, .008)], flare=[(.3, .06), (.8, .10), (.97, .22), (1.04, .12), (1.08, -.25), (1.18, -.35), (1.24, -.08)], flank=[(.3, .06), (.8, .10), (.97, .26), (1.04, .14), (1.08, -.35), (1.18, -.50), (1.24, -.25)], sleeve=FDOWN, tip=.002)
    P, inf = zipped(d, o, 1.440, .415, lambda k: .072 + .004 * k, out=.012, lean=.004); body = dict(rolls(.074, .028, fat=1.09, wide=1.02, draw=.99, press=45), bend=4.5e-4, mass=.5); arm = rolls(.070, .024, ends=[(0, .024, .82)]); P.append(belt(o, 1.055, .042, .016)); P.append(tail(o, 'tailA', .070, 1.047, .040, .17, -.05, .026)); hard = dict(bend=7e-4, mass=.5, warp=4000, weft=4000)
    return closed(d, P, inf, {'': dict(DOWN, **body), 'sleeveL': dict(DOWN, **arm), 'sleeveR': dict(DOWN, **arm), 'collar': dict(DOWN, bend=6e-4, **rolls(.036, 0, fat=1.12, press=80)), 'belt': dict(hard, wide=.90), 'tailA': hard}, stack=[['frontL', 'frontR', 'back'], dict(on=['belt'], along=40), ['tailA']], thick=.007, more=tied)
@fdown.painter
def _(w):
    q = w.o.flat('belt', (.045, -.3, 1.055)); buckled(w, 'belt', q, (.030, .026), '#17181b'); [edge_stitch(w[n], e, .005) for n, e in (('belt', 'beltlow'), ('belt', 'belthigh'))]; T = w.cloth; w.cloth = [c for c in T if c.name not in ('belt', 'tailA')]; [nylon(w[n], '#1a1b1e', 8, .6, .5) for n in ('belt', 'tailA')]; [sew(w[n], w.shared) for n in ('belt', 'tailA')]; [finish_shade(w[n], .15) for n in ('belt', 'tailA')]; return down_paint(w, '#1a1b1e', (.074, .028), (.070, .024), (.036, 0), .135, .96, 1.485, hem=0, long_=dict(leg1=.58))

# ------------------------------------------------------------------ women
@pattern(want=3700, extra=[('snap', (.02, .02), 1.6)])
def fparka():
    """Parka of a woman, drawn in at the waist."""
    return parka_('Female_Adult_13', 1.440, .755, 1.055, .060, room=[(1.0, .018), (1.10, .014), (1.30, .019), (1.40, .013), (1.46, .009), (1.54, .008)], flare=[(.6, .08), (.9, .14), (.98, .24), (1.04, .10), (1.08, -.26), (1.17, -.34), (1.24, -.08)], flank=[(.6, .08), (.9, .14), (.98, .28), (1.04, .12), (1.08, -.36), (1.17, -.50), (1.24, -.28)], sleeve=dict(r=[.055, .058, .055, .052, .048, .047], over=.009, wrist=.02))
@fparka.painter
def _(w): return parka_paint(w, '#33372a', '#565b42', 1.055, 1.24, .895, .120, (1.40, 1.31, 1.21, 1.11, 1.01, .91, .81))
@variant('fparkamustard', 'fparka')
def _(w): return parka_paint(w, '#8a6718', '#b98f2c', 1.055, 1.24, .895, .120, (1.40, 1.31, 1.21, 1.11, 1.01, .91, .81), snap='#5a4a22', lining='#5d4a20')
@pattern(want=3500, extra=[('button', (.036, .036), 2.4)])
def teddy():
    """Wide coat of curly pile with big lapels."""
    return double(Dummy(Person('Female_Adult_13'), h=.008), dict(room=[(.8, .026), (1.0, .025), (1.30, .024), (1.40, .014), (1.5, .009)], flare=[(.5, .02), (.8, .03), (1.0, .03), (1.12, -.02), (1.24, -.04)], flank=[(.5, .02), (.8, .03), (1.0, .04), (1.10, -.06), (1.24, -.20)]), 1.14, .66, over=.060, x=.043, rows=(0, -.12), sleeve=dict(r=[.060, .063, .061, .059, .058, .060], over=.012, wrist=.02), rev=dict(lapel=((.0, .0), (.07, .060), (.15, .098), (.23, .118), (.28, .122)), notch=(.074, .16), collar=((0, .070), (.08, .075), (.14, .090), (.19, .108), (.25, .118))), cloth=SHAG)
@teddy.painter
def _(w):
    for i, c in enumerate(w.cloth): pile(c, '#b08a5c', '#d6b586', .0072, i, 1.25); sew(c, w.shared, deep=.0016, dark=.10)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): welt(w[n], w.at(n, s * .150, .955), .034, .165, turn=-10 * s)
    rows_of(w, 1.14, (-.014, -.135), .043, cut_=False, r=.0165, high=.0055, lift=.004); [finish_shade(c, .22, .04, .66) for c in w.cloth]; satin(w['lining'], '#7a5c3c'); w['lining'].shade *= .55; horn(w['button'], '#4a3220'); return w.done(thick=.010, inner=dict(hem=.26, cuff=.07, front=.10), sink=.005, long_=dict(leg1=.62), cloth=dict(coat='fleece'))
@variant('teddycream', 'teddy')
def _(w):
    for i, c in enumerate(w.cloth): pile(c, '#c9bda6', '#efe7d7', .0072, i, 1.25); sew(c, w.shared, deep=.0016, dark=.10)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): welt(w[n], w.at(n, s * .150, .955), .034, .165, turn=-10 * s)
    rows_of(w, 1.14, (-.014, -.135), .043, cut_=False, r=.0165, high=.0055, lift=.004); [finish_shade(c, .22, .05, .66) for c in w.cloth]; satin(w['lining'], '#8f8574'); w['lining'].shade *= .55; horn(w['button'], '#6b5a48'); return w.done(thick=.010, inner=dict(hem=.26, cuff=.07, front=.10), sink=.005, long_=dict(leg1=.62), cloth=dict(coat='fleece'))
@pattern(extra=[('button', (.03, .03), 2.6)], want=3600)
def flong():
    """Long narrow black coat of a woman, one row of buttons."""
    d = Dummy(Person('Female_Adult_13'), h=.008); top = 1.15; o = outside(d, room=[(1.0, .014), (1.10, .013), (1.30, .013), (1.40, .008), (1.5, .007)], flare=[(.3, .06), (.8, .08), (.95, .14), (1.04, .04), (1.10, -.14), (1.18, -.20), (1.24, -.08)], flank=[(.3, .06), (.8, .08), (.95, .16), (1.04, .04), (1.10, -.20), (1.18, -.36), (1.24, -.28)], sleeve=LADY); P, inf = fronts(d, o, top=top, over=.036, hem=.40, gorge=True, cuff=.030); P += revers(o, P, inf, lapel=((.0, .0), (.08, .044), (.17, .076), (.24, .092), (.29, .096)), notch=(.060, .2), collar=((0, .054), (.08, .057), (.14, .069), (.19, .086), (.25, .098)))
    return d, Hung(P, d, {'': dict(WOOL, mass=.66, bend=1.8e-4), **PARTS}, stack=STACK, over=lapped(['frontL', 'lapelL'], ['collar'], inf), ties=held(inf, (top - .012, top - .125, top - .235)))
def flong_paint(w, dark, light, lining, button_, fleck=.30):
    top = 1.15
    for i, c in enumerate(w.cloth): wool(c, dark, light, seed=i, fleck=fleck); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .130, .915), .145, .050, turn=-9 * s); edge_stitch(w[n], 'front' + n[-1]); seam(w[n], [w.at(n, s * a, z) for a, z in ((.120, 1.30), (.098, 1.22), (.090, 1.10), (.098, .98), (.105, .93))], deep=.0006)
    b = w['back']; [seam(b, [w.at('back', s * x, z, .4) for x, z in ((.105, 1.30), (.080, 1.18), (.070, 1.06), (.085, .92), (.10, .70), (.11, .45))], deep=.0006) for s in (1, -1)]; [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge')
    for z in (top - .012, top - .125, top - .235): q = w.at('frontL', 0, z); buttonhole(w['frontL'], q + [-.010, 0], .030); w.button('frontL', q + [.002, 0], r=.0130, high=.0042)
    vent(b, .40); cuff_buttons(w, button_, 2); [finish_shade(c, .2, .12, .40) for c in w.cloth]; satin(w['lining'], lining); w['lining'].shade *= .55; horn(w['button'], button_); return w.done(inner=dict(hem=.36, cuff=.07, front=.10), long_=dict(leg1=.58))
@flong.painter
def _(w): return flong_paint(w, '#131316', '#2c2c31', '#1a1518', '#121214')
@variant('flonggrey', 'flong')
def _(w): return flong_paint(w, '#24262b', '#50545c', '#2b2226', '#17171a', .45)
@variant('flonggreen', 'flong')
def _(w): return flong_paint(w, '#17473a', '#2f7560', '#1c2a26', '#2a1a14', .28)
@variant('fwrap', 'belted')
def _(w):
    for i, c in enumerate([*w.cloth, w['knot']]): herringbone(c, '#4c4e53', '#8f9196', .0095, .0029, seed=i); c.name != 'knot' and sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): bellows(w[n], w.at(n, s * .135, .885), .155, .165, turn=-6 * s, flap_=.045); edge_stitch(w[n], 'front' + n[-1])
    [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge'); [edge_stitch(w[n], e, .005) for n, e in (('belt', 'beltlow'), ('belt', 'belthigh'), ('tailA', 'tailAleft'), ('tailB', 'tailBright'), ('tailA', 'tailAright'), ('tailB', 'tailBleft'))]
    knotted(w['knot']); m = w.o.flat('belt', (.004, -.3, 1.055)); w.props.append(lambda r, o: lump(r, o, w['knot'], 'belt', m, (.026, .027, .015), n=(14, 5), turn=-12, power=.62)); vent(w['back'], .38); [finish_shade(c, .2, .10, .44) for c in w.cloth]; satin(w['lining'], '#3a3b40'); w['lining'].shade *= .55; horn(w['button'], '#2a2a2c'); return w.done(inner=dict(hem=.34, cuff=.07, front=.12, belt=0), long_=dict(leg1=.58))
LEAN = dict(room=[(1.0, .010), (1.10, .010), (1.30, .012), (1.40, .008), (1.5, .007)], flare=[(.8, .0), (.98, .06), (1.05, .0), (1.10, -.18), (1.18, -.30), (1.24, -.08)], flank=[(.8, .0), (.98, .08), (1.05, .0), (1.10, -.28), (1.18, -.48), (1.24, -.28)])
@pattern(want=3300, extra=[('pull', (.02, .02), 1.5), ('snap', (.02, .02), 1.6)])
def fbiker():
    """Leather jacket of a woman."""
    return jacket_('Female_Adult_13', 1.345, .935, LEAN, HIDE, sleeve=dict(r=[.047, .050, .047, .044, .042, .042], over=.004, wrist=.02), width=((0, .056), (.08, .060), (.14, .076), (.20, .092), (.26, .098)), lean=.40, drawn=(.035, .97))
@fbiker.painter
def _(w): return leather_paint(w, '#191716', chest=1.235, hip=1.045, x=.100, yoke=1.315, hem=.91, pullz=1.30)
@pattern(want=3500, extra=[('snap', (.02, .02), 1.6)])
def fquilt():
    """Quilted jacket of a woman, to the hips."""
    return jacket_('Female_Adult_13', 1.405, .805, dict(room=[(1.0, .014), (1.10, .013), (1.30, .015), (1.40, .010), (1.5, .007)], flare=[(.7, .06), (.95, .14), (1.04, .04), (1.10, -.16), (1.18, -.24), (1.24, -.08)], flank=[(.7, .06), (.95, .16), (1.04, .04), (1.10, -.24), (1.18, -.40), (1.24, -.28)]), dict(SOFT, mass=.5, bend=3.0e-4), sleeve=dict(r=[.050, .053, .050, .048, .045, .045], over=.006, wrist=.02), width=((0, .055), (.08, .057), (.14, .066), (.20, .076)))
@fquilt.painter
def _(w): return barn_paint(w, '#1b2233', '#4a3020', x=.115, hip=.915, snap_z=(1.375, 1.255, 1.135, 1.015, .895))
@variant('fquiltolive', 'fquilt')
def _(w): return barn_paint(w, '#4a4d3a', '#2c2a22', x=.115, hip=.915, snap_z=(1.375, 1.255, 1.135, 1.015, .895))
def overcoat_plain(w, dark, light, lining, button_, fleck=.30):
    top = 1.13
    for i, c in enumerate(w.cloth): wool(c, dark, light, seed=i, fleck=fleck); sew(c, w.shared)
    for s, n in ((1, 'frontL'), (-1, 'frontR')): flap(w[n], w.at(n, s * .150, .905), .165, .058, turn=-5 * s); edge_stitch(w[n], 'front' + n[-1])
    welt(w['frontL'], w.at('frontL', .105, 1.285), .10, .024, turn=12); [edge_stitch(w['lapel' + k], 'edge' + k) for k in 'LR']; edge_stitch(w['collar'], 'edge')
    for z in (top - .012, top - .135, top - .255): q = w.at('frontL', 0, z); buttonhole(w['frontL'], q + [-.010, 0], .030); w.button('frontL', q + [.002, 0], r=.0135, high=.0042)
    vent(w['back']); cuff_buttons(w, button_); [finish_shade(c, .2, .16, .56) for c in w.cloth]; satin(w['lining'], lining); w['lining'].shade *= .55; horn(w['button'], button_); return w.done(inner=dict(hem=.30, cuff=.07, front=.09), long_={})
@variant('overcamel', 'overcoat')
def _(w): return overcoat_plain(w, '#8a6540', '#bd9466', '#5d4530', '#3a2617')
@variant('overblack', 'overcoat')
def _(w): return overcoat_plain(w, '#101114', '#2a2b30', '#1c1a1e', '#141416')

# ------------------------------------------------------------------ colours of single people, clothes of people on duty
@variant('beltedbeige', 'belted')
def _(w): return belted_paint(w, '#94836a', '#cdbfa6', '#8d7d66', '#54402c')
@variant('barnbrown', 'barn')
def _(w): return barn_paint(w, '#47352a', '#241811')
@variant('fpuffernut', 'fpuffer')
def _(w): return down_paint(w, '#a85a1a', (.062, .024), (.062, .022), (.035, 0), .135, 1.05, 1.485, pockets=.13)
@variant('fparkanavy', 'fparka')
def _(w): return parka_paint(w, '#141b2b', '#263147', 1.055, 1.24, .895, .120, (1.40, 1.31, 1.21, 1.11, 1.01, .91, .81), snap='#3a3d44', lining='#171b26')
@variant('pufferolive', 'puffer')
def _(w): return puffer_paint(w, '#3a3f2d', '#2a2d22', '#2f3028')
@variant('puffernavy', 'puffer')
def _(w): return puffer_paint(w, '#18233c', '#1d2230', '#23252b')
@variant('bomberpolice', 'bomber')
def _(w):
    """Dark blue jacket of the police: POLICE on the back and small on the chest, nothing else."""
    from more import letters
    def cloth(c, i): nylon(c, '#111726', i, .8, .56); c.name == 'back' and letters(c, 'POLICE', (0, 1.315), .058); c.name == 'frontL' and letters(c, 'POLICE', (.105, 1.335), .0165, back=False)
    return bomber_paint(w, cloth, '#0d111c', '#1a2133', zips='#3a3c41')
@variant('parkamedic', 'parka')
def _(w):
    """Dark blue coat of an ambulance crew with bands that throw light back."""
    from more import letters, tape
    def cloth(c, i):
        nylon(c, '#141c30', i, .8, .60); z = c.X3[..., 2]
        if c.name == 'collar': return
        for h in ((1.175,) if c.name[:6] != 'sleeve' else (1.235, 1.06)): tape(c, z - h, .050, edge='#c3d42c')
        if c.name in ('frontL', 'frontR', 'back'): tape(c, z - .845, .050, edge='#c3d42c')
        c.name == 'back' and letters(c, 'EMT', (0, 1.315), .085); c.name == 'frontR' and letters(c, 'EMT', (-.105, 1.375), .020, back=False)
    return parka_paint(w, '#141c30', '#24304a', 1.06, 1.29, .915, .135, (1.46, 1.36, 1.25, 1.14, 1.03, .92, .82), cloth=cloth, snap='#2b2c2f', tab=False)
@variant('santa', 'parka')
def _(w):
    """Red cloth with white pile at the hem, the cuffs, down the front and round the neck."""
    white = lambda c: pile(c, '#ddd8cc', '#fbf9f3', .0080, 5, 1.7)
    for i, c in enumerate(w.cloth): fleece(c, '#8f1420', i); sew(c, w.shared - ZIPS, dark=.16)
    for c, l, L in edges(w, ('hem',)): band(c, L, .085, white, .003)
    for c, l, L in edges(w, ('cuff',)): band(c, L, .075, white, .003)
    for c, l, L in edges(w, ('zip',)): c.name != 'collar' and band(c, L, .050 if c.name == 'frontL' else .012, white, .003)
    c = w['collar']; c.height[:] = 0; white(c); [finish_shade(c, .2, .04, .74) for c in w.cloth]; satin(w['lining'], '#5d1018'); w['lining'].shade *= .55; metal(w['snap'], '#1c1c1e'); return w.done(thick=.008, inner=dict(hem=.24, cuff=.06, collartop=.12), sink=.004)
@variant('fpufferwine', 'fpuffer')
def _(w): return down_paint(w, '#4f1822', (.062, .024), (.062, .022), (.035, 0), .135, 1.05, 1.485, pockets=.13)
FPARKA = (1.055, 1.24, .895, .120, (1.40, 1.31, 1.21, 1.11, 1.01, .91, .81))
@variant('fparkapolice', 'fparka')
def _(w):
    """The police jacket of a woman: POLICE on the back and small on the chest, nothing else."""
    from more import letters
    def cloth(c, i): nylon(c, '#111726', i, .8, .58); c.name == 'back' and letters(c, 'POLICE', (0, 1.262), .052); c.name == 'frontL' and letters(c, 'POLICE', (.092, 1.318), .0150, back=False)
    return parka_paint(w, '#111726', '#1d2537', *FPARKA, cloth=cloth, snap='#2b2c2f', lining='#11151f')
@variant('fparkamedic', 'fparka')
def _(w):
    """The coat of a woman of an ambulance crew."""
    from more import letters, tape
    def cloth(c, i):
        nylon(c, '#141c30', i, .8, .60); z = c.X3[..., 2]
        if c.name == 'collar': return
        for h in ((1.125,) if c.name[:6] != 'sleeve' else (1.185, 1.03)): tape(c, z - h, .046, edge='#c3d42c')
        if c.name in ('frontL', 'frontR', 'back'): tape(c, z - .845, .046, edge='#c3d42c')
        c.name == 'back' and letters(c, 'EMT', (0, 1.258), .076); c.name == 'frontR' and letters(c, 'EMT', (-.092, 1.318), .018, back=False)
    return parka_paint(w, '#141c30', '#24304a', *FPARKA, cloth=cloth, snap='#2b2c2f', tab=False)
