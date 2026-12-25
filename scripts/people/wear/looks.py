"""The wardrobe: who wears what. Every look is a person of the library in winter clothes, handed over as a folder in WEAR_OUT:
    <look>/person.npz            arrays as in ../raw.py (same bones, same frame); more materials than the library has: coat, hat, scarf, glove, bag, fur, hard...; what nobody can see of the body is gone
    <look>/<material>_color.png  _normal.png (OpenGL, green up)  _orm.png (shade, roughness, metal)      for the new materials; legs_body_{color,normal,specular}.png when the legs are somebody else's
    <look>/look.json             { base, build, season, tags (as in src/walk/people/cast.js), tint: { part: [other colours] }, cloth: { part: what it is made of }, mean: { part: its colour }, alpha: [parts with holes], triangles }
    python looks.py <look> ... | all | list        (garments are kept in WEAR_TMP, a look takes about a minute; WEAR_PICS: where the pictures to check go)"""
import os, sys, time, numpy as np
from garments import *; from extras import *
PICS = os.environ.get('WEAR_PICS', f'{SCR}/lab/pics/r4-wardrobe'); LOOKS = {}

# ------------------------------------------------------------------ yarns and colours
def tweedy(dark, light, checks=None, **k): return lambda c, i: (soft_wool(c, dark, light, i), checks and plaid(c, None, checks, seed=i))
def chunky(color, light=None, stitch=.0085, rib=0): return lambda c, i: knit(c, color, light, stitch, rib, i, 1.2, .15)
def fine(color, light=None): return lambda c, i: knit(c, color, light, .0045, 2, i, .8, .10)
BLACK, NAVY, GREY, CAMEL, OLIVE, COLOUR = ['#17181b', '#1c1d20'], ['#1c2230', '#232c40'], ['#3a3c41', '#55585e'], ['#a07b52', '#8d6d49'], ['#3d4030', '#4a4a38'], ['#5a1f29', '#1f3f4a']
WOOLS = ['#17181b', '#1c2230', '#3a3c41', '#8d6d49', '#4a4038', '#43232a']; DOWNS = ['#17181b', '#1c2230', '#3c3f36', '#5a5d62', '#6e2027', '#23435a']; SCARVES = ['#6d1f2c', '#2b3450', '#8b8c92', '#c8bda8', '#2f4a3a', '#1b1c1f']; KNITS = ['#1b1c1f', '#23283a', '#5b5d62', '#c4bba9', '#6b2a2c', '#a8803a']

def look(name, who, *worn, tags, tint=None, legs=None, stand=None, base=None, note=None, cloth=None, **o):
    """worn: garments (names) and functions of the look that return one."""
    LOOKS[name] = dict(who=who, worn=worn, tags=tags, tint=tint or {}, legs=legs, note=note, cloth=cloth or {}, o=o)
def make(name, check=True):
    q = LOOKS[name]; t = time.time(); p = Person(q['who'])
    if q['legs']: p.legs(q['legs'])
    L = Look(name, p); skip = np.zeros(len(p.F), bool); cl = {}
    for w in q['worn']:
        for g in (lambda r: r if isinstance(r, (list, tuple)) else [r])(ALL[w]() if isinstance(w, str) else w(L)):
            if g is None: continue
            if 'hide' in g.o: skip |= g.o['hide']
            L.wear(g.mat, g.mesh, *g.pics, cut=g.cut); g.mat == 'coat' and L.tuck(hem=float(g.mesh.P[:, 2].min())); cl.update(g.o.get('cloth', {}))
    gone = ~L.keep; L.hide(skip=skip | gone); r = L.save(q['tags'], q['tint'], {**cl, **q['cloth']}, note=q['note'], legs=q['legs'], **q['o']) if False else L.save(q['tags'], q['tint'], {**cl, **q['cloth']}, note=q['note'])
    if check: small(L, f'{PICS}/look-{name}.jpg')
    print(name, f'{time.time() - t:.0f} s', flush=True); return L
def small(L, path, size=(330, 800)):
    """Six pictures: standing all round, near by, in the stride, sitting."""
    top = L.p.build == 'm'; s = L.scene(sides=40); a = [shot(s, k, .93, 3.9, 50, size=size) for k in (20, 95, 200)] + [shot(s, k, 1.50 if top else 1.43, 1.35, 50, size=(480, 800)) for k in (28, 200)]; s = L.scene('stride', sides=24); a.append(shot(s, 35, .93, 3.9, 50, size=size)); s = L.scene('sit', sides=24); a.append(shot(s, 35, .80, 3.9, 50, size=size)); row(a, path, 88)

# ------------------------------------------------------------------ men
CHECK1 = [(.11, .02, .030, '#1d2536', .55), (.11, .055, .004, '#c9b48c', .6)]; CHECK2 = [(.09, .0, .022, '#17181b', .7), (.09, .045, .003, '#d8d2c4', .7)]; CHECK3 = [(.12, .0, .034, '#1f3a2e', .6), (.12, .034, .010, '#c9b27a', .5), (.12, .07, .004, '#7a2430', .7)]
look('m-overcoat-charcoal', 'Business_Male_03', 'overcoat', tags=dict(top='coat', bottom='slacks', shoes='dress', hair='short', long=True), tint=dict(coat=WOOLS), cloth=dict(coat='wool'))
look('m-overcoat-scarf', 'Business_Male_05', 'overcoat', lambda L: scarf(L, tweedy('#4a4b50', '#8b8c92', CHECK1)), lambda L: gloves(L, '#2a1d15'), lambda L: messenger(L, color='#3a2417', kind='leather'), tags=dict(top='coat', bottom='slacks', shoes='dress', hair='short', long=True, scarf=True, bag='messenger'), tint=dict(coat=['#8d6d49', '#17181b', '#1c2230', '#3a3c41', '#4a4038'], scarf=SCARVES), cloth=dict(coat='wool', scarf='wool', glove='leather', bag='leather'))
look('m-overcoat-old', 'Male_Adult_03', 'overcoat', lambda L: scarf(L, tweedy('#5d1c26', '#8e3a45', CHECK2), seed=4), lambda L: beanie(L, '#2b2d31', cuff=.055, seed=3), lambda L: glasses(L, '#3a2a1c', (.0240, .0200), 2.2), lambda L: gloves(L, '#1b1a19'), tags=dict(top='coat', bottom='slacks', shoes='dress', hair='short', hat='beanie', long=True, scarf=True, old=True), tint=dict(coat=['#1c2230', '#17181b', '#4a4038', '#3a3c41'], scarf=SCARVES, hat=KNITS), cloth=dict(coat='wool', scarf='wool', hat='knit', glove='leather', hard='hard'))
look('m-puffer-black', 'Male_Adult_02', 'puffer', lambda L: beanie(L, '#23262d'), lambda L: backpack(L, '#22252b'), lambda L: gloves(L, '#151516', 'nylon'), tags=dict(top='puffer', bottom='slacks', shoes='sneaker', hair='short', hat='beanie', bag='backpack'), tint=dict(coat=DOWNS, hat=KNITS, bag=['#22252b', '#2c3a2f', '#3a3c41', '#5a2126']), cloth=dict(coat='nylon', hat='knit', bag='cotton', glove='nylon'))
look('m-puffer-phones', 'Male_Adult_12', 'puffer', lambda L: headphones(L), tags=dict(top='puffer', bottom='jeans', shoes='sneaker', hair='crop', phones=True), tint=dict(coat=['#3c3f36', '#17181b', '#1c2230', '#7a2a20', '#5a5d62']), cloth=dict(coat='nylon', hard='hard'))
look('m-puffer-asian', 'Male_Adult_10', 'puffer', lambda L: scarf(L, chunky('#4b4d52'), 'over', seed=8, big=.85, fringe=False), tags=dict(top='puffer', bottom='sweat', shoes='sneaker', hair='short', scarf=True), tint=dict(coat=DOWNS, scarf=SCARVES), cloth=dict(coat='nylon', scarf='knit'))
# ------------------------------------------------------------------ women
look('f-belted-camel', 'Female_Adult_13', 'belted', lambda L: scarf(L, chunky('#c8bda8'), 'over', seed=3), lambda L: tote(L, '#3a2117', 'leather', handle='#3a2117'), lambda L: gloves(L, '#2a1d15'), tags=dict(top='coat', bottom='jeans', shoes='boot', hair='short', long=True, scarf=True, bag='tote', leather=True), tint=dict(coat=['#a07b52', '#17181b', '#55585e', '#1c2230', '#d8cdb8', '#5a1f29'], scarf=SCARVES), cloth=dict(coat='wool', scarf='knit', glove='leather', bag='leather'))
look('f-belted-tights', 'Business_Female_01', 'belted', lambda L: scarf(L, tweedy('#6d1f2c', '#a34152'), seed=5), lambda L: beanie(L, '#1d1e21', stitch=.0055, brow=.046), lambda L: gloves(L, '#151413'), tags=dict(top='coat', bottom='slacks', shoes='dress', hair='bob', hat='beanie', long=True, scarf=True), tint=dict(coat=['#1b1c20', '#a07b52', '#43232a', '#55585e'], scarf=SCARVES, hat=KNITS), cloth=dict(coat='wool', scarf='wool', hat='knit', glove='leather'))
look('f-belted-phones', 'Female_Adult_15', 'belted', lambda L: scarf(L, tweedy('#8b8c92', '#c2c3c6', CHECK2), 'over', seed=9, big=.9), lambda L: tote(L, '#cdc3ad', 'canvas', handle='#cdc3ad'), tags=dict(top='coat', bottom='skirt', shoes='boot', hair='long', long=True, scarf=True, bag='tote'), tint=dict(coat=['#1c2230', '#17181b', '#6a675f', '#5a1f29'], scarf=SCARVES, bag=['#cdc3ad', '#1d1e21', '#5a4634']), cloth=dict(coat='wool', scarf='wool', bag='cotton'))

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'list': print('\n'.join(f"{k}: {v['who']}, {[w if isinstance(w, str) else '+' for w in v['worn']]}" for k, v in LOOKS.items()))
    import looks
    for n in (list(LOOKS) if a[:1] == ['all'] else a if a[:1] != ['list'] else []): looks.make(n)
