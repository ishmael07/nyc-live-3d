"""The wardrobe: who wears what. Every look is a person of the library in winter clothes, handed over as a folder in WEAR_OUT:
    <look>/person.npz            arrays as in ../raw.py (same bones, same frame); more materials than the library has: coat, hat, scarf, glove, bag, fur, hard...; what nobody can see of the body is gone
    <look>/<material>_color.png  _normal.png (OpenGL, green up)  _orm.png (shade, roughness, metal)      for the new materials; legs_body_{color,normal,specular}.png when the legs are somebody else's; <material of the library>_color.png where hair, skin or trousers have another colour here
    <look>/look.json             { base, build, season, tags (as in src/walk/people/cast.js), tint: { part: [other colours] }, cloth: { part: what it is made of }, mean: { part: its colour }, alpha: [parts with holes], triangles }
    python looks.py <look> ... | all | list        (garments are kept in WEAR_TMP, a look takes about a minute; WEAR_PICS: where the pictures to check go)"""
import os, sys, time, numpy as np
from garments import *; from look import deepen, lap; from extras import *; from more import *; import dye
PICS = os.environ.get('WEAR_PICS', f'{SCR}/lab/pics/r4-wardrobe'); LOOKS = {}

# ------------------------------------------------------------------ yarns and colours
def tweedy(dark, light, checks=None, **k): return lambda c, i: (soft_wool(c, dark, light, i), checks and plaid(c, None, checks, seed=i))
def chunky(color, light=None, stitch=.0085, rib=0): return lambda c, i: knit(c, color, light, stitch, rib, i, 1.2, .15)
def fine(color, light=None): return lambda c, i: knit(c, color, light, .0045, 2, i, .8, .10)
def jersey(color): return lambda c, i: (fleece(c, color, i), c.height.__imul__(.35))
def shell(color, rough=.5): return lambda c, i: nylon(c, color, i, .8, rough)
def duck_(color): return lambda c, i: plain(c, color, None, i, .0014, 1.1, .85, fleck=.2)
CHECK1 = [(.11, .02, .030, '#1d2536', .55), (.11, .055, .004, '#c9b48c', .6)]; CHECK2 = [(.09, .0, .022, '#17181b', .7), (.09, .045, .003, '#d8d2c4', .7)]; CHECK3 = [(.12, .0, .034, '#1f3a2e', .6), (.12, .034, .010, '#c9b27a', .5), (.12, .07, .004, '#7a2430', .7)]
WOOLS = ['#17181b', '#1c2230', '#3a3c41', '#8d6d49', '#4a4038', '#43232a']; DOWNS = ['#17181b', '#1c2230', '#3c3f36', '#5a5d62', '#6e2027', '#23435a']; SCARVES = ['#6d1f2c', '#2b3450', '#8b8c92', '#c8bda8', '#2f4a3a', '#1b1c1f']; KNITS = ['#1b1c1f', '#23283a', '#5b5d62', '#c4bba9', '#6b2a2c', '#a8803a']
SHELLS = ['#3d4030', '#17181b', '#1c2230', '#4a4a4c', '#6a5a3e', '#23333f']; HIDES = ['#1a1818', '#2a1c14', '#3d2719', '#14161a']; PILES = ['#8a6a48', '#c9b99e', '#5a4636', '#1d1c1c', '#6d6a66']; PACKS = ['#22252b', '#2c3a2f', '#3a3c41', '#5a2126', '#1c2230']; FUR = ('#3a3023', '#8a7455', '#cdbb9a'); FURDARK = ('#0f0e0d', '#2a2724', '#5a544d'); FURPALE = ('#6d6257', '#b5aa9b', '#ece6da')
# garment: (top, cloth, other colours, long)
KIND = dict(overcoat=('coat', 'wool', WOOLS, 1), overcamel=('coat', 'wool', ['#a07b52', '#17181b', '#1c2230', '#55585e', '#6a675f'], 1), peacoat=('coat', 'wool', ['#1c2230', '#17181b', '#3a3c41', '#4a4038'], 0), livery=('coat', 'wool', [], 1), puffer=('puffer', 'nylon', DOWNS, 0), downlong=('puffer', 'nylon', DOWNS, 1), parka=('parka', 'nylon', SHELLS, 0), parkablack=('parka', 'nylon', SHELLS, 0), duck=('jacket', 'cotton', ['#8a6238', '#1f2024', '#4a4a3a', '#2b3140'], 0), sherpa=('jacket', 'denim', [], 0), biker=('jacket', 'leather', HIDES, 0), bikerbrown=('jacket', 'leather', HIDES, 0), bomber=('jacket', 'nylon', SHELLS, 0), bomberblack=('jacket', 'nylon', SHELLS, 0), track=('jacket', 'nylon', ['#1c2a4a', '#17181b', '#5a1f26', '#23433a'], 0), barn=('jacket', 'nylon', SHELLS, 0), barnnavy=('jacket', 'nylon', SHELLS, 0), vest=('jacket', 'fleece', [], 0), vestblack=('jacket', 'fleece', [], 0),
    belted=('coat', 'wool', ['#a07b52', '#17181b', '#55585e', '#1c2230', '#d8cdb8', '#5a1f29'], 1), flong=('coat', 'wool', ['#17181b', '#1c2230', '#3a3c41', '#4a4038', '#43232a'], 1), fwrap=('coat', 'wool', ['#6a6c72', '#17181b', '#8d6d49', '#2b3140'], 1), redcoat=('coat', 'wool', ['#7a1a22', '#17181b', '#1c2230', '#8d6d49', '#2f4a3a'], 1), trench=('coat', 'cotton', ['#a8916a', '#1f2024', '#1c2230', '#5a5a48'], 1), fpuffer=('puffer', 'nylon', ['#8e4a16', '#17181b', '#6e2027', '#23435a', '#c9c2b4', '#4a2f4a'], 0), fpufferblack=('puffer', 'nylon', DOWNS, 0), fpufferblue=('puffer', 'nylon', DOWNS, 0), fdown=('puffer', 'nylon', DOWNS, 1), fparka=('parka', 'nylon', SHELLS, 0), fparkamustard=('parka', 'nylon', [], 0), teddy=('coat', 'fleece', PILES, 0), teddycream=('coat', 'fleece', PILES, 0), fbiker=('jacket', 'leather', HIDES, 0), fquilt=('jacket', 'nylon', SHELLS, 0), fquiltolive=('jacket', 'nylon', SHELLS, 0))

KIND_LONG = {n: .90 for n in ('overcoat', 'overcamel', 'overblack', 'livery', 'flong', 'flonggrey', 'flonggreen')}      # how far the front follows the thighs
HIPS = {*KIND_LONG, 'belted', 'beltedbeige', 'fwrap', 'trench', 'redcoat', 'fdown', 'downlong'}
def inside(L, mesh, name):
    """What nobody ever sees of somebody in this coat: sleeves within its sleeves, the sides of the chest, the hips under a long one. It came through at the armhole when the arms swung, and through the lap of those who sat."""
    p, x, m = L.p, L.X, L.p.build == 'm'; body = np.isin(p.M, [i for i in range(len(p.mats)) if p.part(i) == 'body']); lead = np.array(p.bones)[p.BI[np.arange(len(p.P)), p.BW.argmax(1)]]; mid = x[p.F].mean(1); hem = float(mesh.P[:, 2].min()); k = np.zeros(len(p.F), bool)
    if name in HIPS: k |= (mid[:, 2] > max(hem + .26, .76)) & (mid[:, 2] < 1.12) & (np.hypot(mid[:, 0], mid[:, 1]) < .24)
    if name[:4] != 'vest':
        arm = np.isin(lead, [f'{a} {b}' for a in 'LR' for b in ('UpperArm', 'Forearm')]); hand = np.minimum(*[np.linalg.norm(p.P - p.J[p.at[f'{a} Hand']], axis=1) for a in 'LR']); k |= (arm & (hand > .05))[p.F].all(1)
        trunk = np.char.find(lead.astype(str), 'Spine') + np.char.find(lead.astype(str), 'Clavicle') > -2; k |= trunk[p.F].all(1) & (np.abs(mid[:, 0]) > (.135 if m else .122)) & (mid[:, 2] > hem + .05) & (mid[:, 2] < p.J[p.at['Neck']][2] - .09)
    return k & body

# ------------------------------------------------------------------ what goes with a coat: functions of the look with their tags, cloth and other colours
class Part:
    def __init__(s, f, tags=None, cloth=None, tint=None): s.f, s.tags, s.cloth, s.tint = f, tags or {}, cloth or {}, tint or {}
    def __call__(s, L): return s.f(L)
def knitcap(color, light=None, **k): return Part(lambda L: beanie(L, color, light, **k), dict(hat='beanie'), dict(hat='knit'), dict(hat=KNITS))
def ballcap(color, **k): return Part(lambda L: cap(L, color, **k), dict(hat='cap'), dict(hat='cotton'), dict(hat=['#1c2230', '#17181b', '#4a4a3a', '#5a1f26', '#8b8c92']))
def tweedcap(dark, light, **k): return Part(lambda L: flatcap(L, lambda c, i: herringbone(c, dark, light, .009, .0028, i), **k), dict(hat='cap'), dict(hat='wool'))
def feltberet(color, light=None, **k): return Part(lambda L: beret(L, color, light, **k), dict(hat='beanie', beret=True), dict(hat='wool'), dict(hat=['#1a1a1d', '#6d1a24', '#c4bba9', '#1c2230']))
def felthat(color, band='#17161a', **k): return Part(lambda L: fedora(L, color, band, **k), dict(hat='cap', brim=True), dict(hat='wool'))
def muffs(color, light, band='#1a1a1c'): return Part(lambda L: headphones(L, band, mat='hatmuffs', fluff=(color, light)), dict(), dict(hatmuffs='fleece'))
def phones(**k): return Part(lambda L: headphones(L, **k), dict(phones=True), dict(hardphones='hard'))
def lenses(color='#15130f', size=(.0255, .0195), power=2.6, **k): return Part(lambda L: glasses(L, color, size, power, **k), dict(glasses=True), dict(hardglasses='hard'))
def shades(color='#141210', size=(.0275, .0215), power=2.7, lens='#0d0e10', **k): return Part(lambda L: glasses(L, color, size, power, lens=lens, **k), dict(glasses=True, shades=True), dict(hardglasses='hard'))
def tucked(paint, kind='wool', **k): return Part(lambda L: scarf(L, paint, 'in', **k), dict(scarf=True), dict(scarf=kind), dict(scarf=SCARVES))
def wrapped(paint, kind='wool', **k): return Part(lambda L: scarf(L, paint, 'over', **k), dict(scarf=True), dict(scarf=kind), dict(scarf=SCARVES))
def mitts(color, kind='leather', **k): return Part(lambda L: gloves(L, color, kind, **k), dict(gloves=True), dict(glove=kind))
def pack(color, second=None, **k): return Part(lambda L: backpack(L, color, second, **k), dict(bag='backpack'), dict(bag='cotton' if k.get('kind', 'canvas') == 'canvas' else k['kind']), dict(bag=PACKS))
def carry(color, kind='canvas', handle=None, **k): return Part(lambda L: tote(L, color, kind, handle=handle or color, **k), dict(bag='tote', leather=kind == 'leather'), dict(bag='cotton' if kind == 'canvas' else kind), dict(bag=['#cdc3ad', '#1d1e21', '#5a4634'] if kind == 'canvas' else ['#3a2117', '#17161a', '#6d4427', '#5a1f26']))
def sling(color, kind='leather', **k): return Part(lambda L: messenger(L, color=color, kind=kind, **k), dict(bag='messenger', leather=kind == 'leather'), dict(bag='cotton' if kind == 'canvas' else kind))
def hood(paint, trim=None, up=False, kind='nylon', mat='coathood', **k): return Part(lambda L: (hood_up if up else hood_down)(L, paint, trim, mat=mat, **k), dict(hood=2 if up else 1), {mat: kind, **({'fur': 'fur'} if trim else {})})
def bearded(colors=('#0d0b0a', '#231c18', '#3d332c'), long_=.026, **k): return Part(lambda L: beard(L, colors, long_, **k), dict(beard=True), dict(furbeard='fur'))
def plaited(**k): return Part(lambda L: braids(L, **k), dict(hair='braids'), dict(furbraids='fur'))
def thing(f, tags=None, cloth=None, **k): return Part(lambda L: f(L, **k), tags, cloth)
def hivis(color='#c6d92b', trim='#d9571c', **k): return Part(lambda L: vest_over(L, color, trim, **k), dict(vest=True), dict(coatvest='nylon'))

def look(name, who, *worn, wear='', tags=None, tint=None, legs=None, body=None, note=None, cloth=None, dye=None, season=('winter',), **o):
    """body: his head on what this one wears, down to the shoes (summer). worn: garments (names) and parts. wear: trousers, shoes and hair as in cast.js ('jeans sneaker short'). dye: function of the person, before it is dressed. tint: other colours of a part; an empty list: only as it is. share: how many of them there are next to others (1), kind: where they go about (../all.py)."""
    b, s, h = (wear.split() + ['jeans', 'sneaker', 'short'][len(wear.split()):])[:3]; t = dict(bottom=b, shoes=s, hair=None if h == 'none' else h); c, col = {}, {}
    for w in worn:
        if isinstance(w, str): k = KIND.get(w) or KIND[ALL[w].of]; t['top'] = k[0]; c['coat'] = k[1]; k[2] and col.setdefault('coat', k[2]); t.update({'long': True} if k[3] else {}, **({'leather': True} if k[1] == 'leather' else {}))
        else: t.update(w.tags); c.update(w.cloth); [col.setdefault(a, v) for a, v in w.tint.items()]
    t.update(tags or {}); col.update(tint or {}); LOOKS[name] = dict(who=who, worn=worn, tags={k: v for k, v in t.items() if v is not False}, tint=col, legs=legs, body=body, note=note, cloth={**c, **(cloth or {})}, dye=dye, season=season, o=o)
def make(name, check=True):
    q = LOOKS[name]; t = time.time(); p = Person(q['who'])
    if q['legs']: p.legs(q['legs'])
    if q['body']: p.body(q['body'])
    if q['dye']: q['dye'](p)
    L = Look(name, p); shut = q['o'].get('shut'); skip = np.isin(p.M, [m for m in range(len(p.mats)) if 'stetoskop' in p.mats[m]]); under = {'coatvest': dict(), 'coatapron': dict(reach=.03, edge=.02)}
    for w in q['worn']:
        for g in (lambda r: r if isinstance(r, (list, tuple)) else [r])(ALL[w]() if isinstance(w, str) else w(L)):
            if g is None: continue
            if 'hide' in g.o: skip |= g.o['hide']
            if g.mat == 'hardglasses': skip |= np.isin(p.M, [m for m in range(len(p.mats)) if 'glasses' in p.mats[m]])      # one pair is enough
            if g.mat == 'coat': deepen(g.mesh); KIND_LONG.get(w) and lap(g.mesh, p.at, KIND_LONG[w])
            if g.mat == 'coat' and isinstance(w, str): skip |= inside(L, g.mesh, w)
            L.wear(g.mat, g.mesh, *g.pics, cut=g.cut); g.mat == 'coat' and L.tuck(hem=float(g.mesh.P[:, 2].min())); g.mat in under and cover(L, g.mat, **under[g.mat])
            if g.mat == 'scarf': skip |= beneath(L); soak(L)
    if shut:                                                                       # wide things under a closed jacket: gone down to its hem (or to the height shut, where legs go on), with all that hangs from the arms
        lead = np.array(p.bones)[p.BI[np.arange(len(p.P)), p.BW.argmax(1)]]; low = min(float(x[1][:, 2].min()) for x in L.parts if x[0] == 'coat'); low = low if shut is True else max(low, shut); arm = np.isin(lead, [f'{a} {b}' for a in 'LR' for b in ('UpperArm', 'Forearm')]); hand = np.char.find(lead, 'Hand') + np.char.find(lead, 'Finger') > -2; body = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'body']); neck = p.J[p.at['Neck']][2] - .03; z = L.X[:, 2]; skip |= body & (((z > low + .015) & (z < neck) | arm) & ~hand)[p.F].any(1) & ~hand[p.F].any(1)
    if q['tags'].get('hat') == 'hijab': skip |= ~np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'body']) & (L.X[p.F].mean(1)[:, 2] < p.J[p.at['Neck']][2] + .008)      # a headscarf ends inside the collar
    if q['tags'].get('hood') == 1:                                                 # long hair ends inside a hood that hangs down, it does not come out under it
        for x in L.parts:
            if x[0] in ('hood', 'coathood'): ny = p.J[p.at['Neck']][1]; back = x[1][x[1][:, 1] > ny + .05]; mid = L.X[p.F].mean(1); skip |= (bare_head(p) | dye.tresses(p, next(m for m in range(len(p.mats)) if p.part(m) == 'head'), True)) & (mid[:, 2] < np.percentile(back[:, 2], 98) - .03) & (mid[:, 1] > ny - .02)
    if q['tags'].get('hair') == 'tail':                                            # a pony tail that goes into a thick scarf ends in it
        for x in L.parts:
            if x[0] == 'scarf': ny = p.J[p.at['Neck']][1]; back = x[1][x[1][:, 1] > ny + .07]; mid = L.X[p.F].mean(1); skip |= bool(len(back)) and bare_head(p) & (mid[:, 1] > ny + .02) & (mid[:, 2] < (np.percentile(back[:, 2], 45) if len(back) else 0))
    if q['tags'].get('hair') == 'long' and q['tags'].get('scarf') and max(float(x[1][:, 1].max()) for x in L.parts if x[0] == 'scarf') > p.J[p.at['Neck']][1] + .10:      # long hair goes into a scarf that is wrapped outside of the coat, and does not come out below it like a tongue
        for x in L.parts:
            if x[0] == 'scarf': ny = p.J[p.at['Neck']][1]; back = x[1][x[1][:, 1] > ny + .05]; mid = L.X[p.F].mean(1); skip |= (bare_head(p) | dye.tresses(p, next(m for m in range(len(p.mats)) if p.part(m) == 'head'), True)) & (mid[:, 2] < np.percentile(back[:, 2], 55)) & (mid[:, 1] > ny - .02)
    L.hide(skip=skip) if L.parts else setattr(L, 'keep', ~skip); L.save(q['tags'], q['tint'], q['cloth'], q['season'], note=q['note'], **({'body': q['body']} if q['body'] else {}), **{k: v for k, v in q['o'].items() if k != 'shut'})
    if check: small(L, f'{PICS}/look-{name}.jpg')
    print(name, f'{time.time() - t:.0f} s', flush=True); return L
def small(L, path, size=(330, 800)):
    """Seven pictures: standing all round, near by, in the stride, sitting."""
    top = L.p.build == 'm'; s = L.scene(sides=20); a = [shot(s, k, .93, 3.9, 50, size=size) for k in (20, 95, 200)] + [shot(s, k, 1.50 if top else 1.43, 1.35, 50, size=(480, 800)) for k in (28, 200)]; s = L.scene('stride', sides=12); a.append(shot(s, 35, .93, 3.9, 50, size=size)); s = L.scene('sit', sides=12); a.append(shot(s, 35, .80, 3.9, 50, size=size)); row(a, path, 88)

# ------------------------------------------------------------------ men
look('m-overcoat-charcoal', 'Business_Male_03', 'overcoat', wear='slacks dress short')
look('m-overcoat-scarf', 'Business_Male_05', 'overcoat', tucked(tweedy('#4a4b50', '#8b8c92', CHECK1)), mitts('#2a1d15'), sling('#3a2417'), wear='slacks dress short')
look('m-overcoat-old', 'Male_Adult_03', 'overcoat', tucked(tweedy('#5d1c26', '#8e3a45', CHECK2), seed=4), felthat('#33302d'), lenses('#3a2a1c', (.0240, .0200), 2.2), mitts('#1b1a19'), wear='slacks dress short', tags=dict(old=True), share=0.6)
look('m-camel', 'Business_Male_02', 'overcamel', tucked(tweedy('#1c2538', '#3f4d6d'), seed=2), mitts('#1b1a19'), wear='slacks dress short')
look('m-peacoat', 'Male_Adult_06', 'peacoat', knitcap('#20283a', seed=2), wear='jeans boot curly', legs='Male_Adult_13')
look('m-puffer-black', 'Male_Adult_02', 'puffer', knitcap('#23262d'), pack('#22252b'), mitts('#151516', 'nylon'), wear='slacks sneaker short')
look('m-puffer-phones', 'Male_Adult_12', 'puffer', phones(), wear='jeans sneaker crop', tint=dict(coat=['#3c3f36', '#17181b', '#1c2230', '#7a2a20', '#5a5d62']))
look('m-puffer-asian', 'Male_Adult_10', 'puffer', wrapped(chunky('#4b4d52'), 'knit', seed=8, big=.85, fringe=False), wear='sweat sneaker short')
look('m-down-long', 'Business_Male_07', 'downlong', knitcap('#1b1c1f', seed=5), mitts('#151516', 'nylon'), wear='jeans boot none', legs='Male_Adult_13')
look('m-parka-hood', 'Male_Adult_15', 'parka', hood(duck_('#3f4636'), FUR, up=True, lining=jersey('#2a2c28')), wear='jeans boot short', legs='Male_Adult_13', share=0.5)
look('m-parka-black', 'Male_Adult_20', 'parkablack', hood(shell('#191b1f', .6), FURDARK, lining=jersey('#1c1d20')), knitcap('#5b5d62', seed=7), mitts('#1a1a1b', 'nylon'), wear='jeans sneaker short', legs='Male_Adult_11')
look('m-bomber', 'Male_Adult_16', 'bomber', ballcap('#1d2126'), wear='jeans sneaker short')
look('m-duck', 'Wood_Male_01', 'duck', hood(jersey('#6d6f73'), None, kind='cotton', mat='hood', cords='#c9c7c0'), mitts('#6a4a2a'), wear='jeans boot short', tags=dict(hat='cap'))
look('m-fleece-vest', 'Male_Adult_13', 'vest', lenses('#1a1a1c', (.0265, .0180), 3.4), wear='jeans dress short', tags=dict(old=True), share=0.7)
look('m-barn', 'Male_Adult_05', 'barn', tweedcap('#3a352d', '#8a7f6c'), mitts('#3a2a1c'), wear='slacks boot short', tags=dict(old=True), share=0.7)
look('m-track', 'Male_Adult_08', 'track', wrapped(chunky('#8b8c92'), 'knit', seed=3, big=.9, fringe=False), knitcap('#17181b', cuff=0, slouch=.05, tall=.045, brow=.045), wear='jeans sneaker short')
look('m-sherpa', 'Male_Adult_07', 'sherpa', knitcap('#6b2a2c', stitch=.0075, seed=4), wear='jeans boot short')
look('m-bomber-black', 'Sports_Male_04', 'bomberblack', hood(jersey('#4a4c50'), None, kind='cotton', mat='hood', cords='#d0cec8'), wear='jeans boot short', legs='Male_Adult_08')
look('m-vest-office', 'Business_Male_06', 'vestblack', phones(color='#e8e6e1', cup='#dedbd4', soft='#b9b5ac', big=.92), sling('#1f2226', 'canvas'), wear='slacks dress short')
look('m-barn-navy', 'Male_Adult_14', 'barnnavy', tucked(tweedy('#6a5a44', '#a5927a'), seed=6), lenses('#5a5d62', (.0245, .0175), 2.4, metal=.8), wear='slacks dress short', tags=dict(old=True), share=0.6)
look('m-leather-brown', 'Male_Adult_17', 'bikerbrown', hood(jersey('#0a2f68'), None, kind='cotton', mat='hood', cords='#d8d8d4'), wear='jeans sneaker short', tags=dict(hat='cap'))
look('m-afro-down', 'Male_Adult_18', 'puffer', wear='jeans sneaker short', tags=dict(hood=2))
look('m-puffer-olive', 'Male_Adult_01', 'pufferolive', knitcap('#1d1f24', seed=9), wear='jeans sneaker short', legs='Male_Adult_12')
# ------------------------------------------------------------------ women
look('f-belted-camel', 'Female_Adult_13', 'belted', wrapped(chunky('#c8bda8'), 'knit', seed=3), carry('#3a2117', 'leather'), mitts('#2a1d15'), wear='jeans boot short')
# her striped hair slide shows under every hat
look('f-long-black', 'Business_Female_01', 'flong', wrapped(tweedy('#6d1f2c', '#a34152', CHECK2), seed=5), knitcap('#1d1e21', stitch=.0055, brow=.046), mitts('#151413'), wear='slacks dress bob', legs='Business_Female_04', dye=lambda p: dye.wipe(p, 'head', (.130, .655, .222, .822), .05, '#1a130e'))
look('f-wrap-grey', 'Business_Female_03', 'fwrap', feltberet('#1a1a1d'), carry('#17161a', 'leather', size=(.155, .055, .125)), mitts('#17161a'), wear='jeans boot bob', legs='Female_Adult_14', dye=lambda p: dye.trousers(p, '#1b1c20'))
look('f-trench', 'Business_Female_04', 'trench', tucked(tweedy('#8f8674', '#c9bfa8', CHECK3), seed=4), sling('#4a2a1a'), wear='slacks dress bun')
look('f-puffer-orange', 'Female_Adult_01', 'fpuffer', knitcap('#c9c0b0', pom=('#d8d2c6', '#f2eee6', .040), tall=.022, stitch=.0075), mitts('#c9c0b0', 'knit'), wear='jeans sneaker tail', dye=dye.tail)
look('f-puffer-blue', 'Female_Adult_17', 'fpufferblue', muffs('#cfc8bb', '#f2eee6'), wear='jeans dress bun', legs='Female_Adult_07')
look('f-puffer-black', 'Sports_Female_02', 'fpufferblack', ballcap('#17181b'), pack('#5a2f38', size=(.135, .070, .20)), wear='leggings sneaker tail')
look('f-quilt-old', 'Female_Adult_02', 'fquiltolive', wrapped(tweedy('#8b8c92', '#c2c3c6', CHECK1), seed=9, big=.8), knitcap('#43232a', seed=6), wear='slacks boot tail', legs='Business_Female_02', dye=lambda p: dye.hair(p, '#8f8b85'), tags=dict(old=True), share=0.6)
look('f-parka-hood', 'Female_Adult_03', 'fparka', hood(duck_('#4a4f3c'), FUR, up=True, lining=jersey('#2a2c28')), wear='slacks boot long', legs='Female_Adult_14')
look('f-leather', 'Female_Adult_04', 'fbiker', wrapped(chunky('#d6cfc2', stitch=.010), 'knit', seed=11, fringe=False), wear='slacks boot bun')
look('f-hijab', 'Female_Adult_06', 'flong', wrapped(tweedy('#c4bdb0', '#d8d2c6'), seed=5), carry('#1d1e21', 'leather'), wear='slacks dress none', legs='Business_Female_04', tags=dict(hat='hijab'), share=0.5)
look('f-teddy', 'Female_Adult_07', 'teddy', muffs('#3a2f26', '#6a5745'), wear='jeans boot bun')
look('f-down-long', 'Female_Adult_08', 'fdown', knitcap('#23262d', pom=('#4a4540', '#8a8178', .042), tall=.022, stitch=.0075), mitts('#17181a', 'nylon'), wear='jeans boot long')
look('f-abaya', 'Female_Adult_10', 'fpufferblack', mitts('#17171a', 'wool'), wear='skirt dress none', tags=dict(hat='hijab', long=True), dye=lambda p: dye.tights(p, '#17161a', .06, True), shut=True, share=0.25)
look('f-red', 'Female_Adult_12', 'redcoat', feltberet('#17171a', side=-1), mitts('#17161a'), wear='slacks boot tail', legs='Female_Adult_14')
look('f-teddy-cream', 'Female_Party_02', 'teddycream', tucked(chunky('#8a4a2a'), 'knit', seed=2), wear='slacks boot afro', legs='Female_Adult_08', dye=lambda p: (dye.skin_(p, '#8a6048'), dye.trousers(p, '#17181b')))
look('f-knit-dress', 'Female_Adult_11', 'fquilt', wrapped(chunky('#7a7c80'), 'knit', seed=6, big=.9), carry('#3a2117', 'leather'), wear='skirt boot bun', dye=lambda p: (dye.skin_(p, '#a87a5c'), dye.tights(p, '#17161a')), tags=dict(tights=True))
look('f-parka-beanie', 'Female_Adult_14', 'fparka', hood(duck_('#4a4f3c'), FUR, lining=jersey('#2a2c28')), knitcap('#8a3a2a', seed=3), wear='jeans boot bob')
# ------------------------------------------------------------------ people at work who walk about (kind and share: see ../all.py)
look('w-builder', 'Construction_Male_07', 'duck', hood(jersey('#4a4c50'), None, kind='cotton', mat='hood', cords='#c9c7c0'), hivis(), mitts('#8a6a3a'), wear='jeans boot short', tags=dict(hat='hard'), tint=dict(coat=['#8a6238', '#1f2024', '#2b3140']), share=.3)
look('w-rider', 'Male_Adult_16', 'parkablack', thing(bikehelmet, dict(hat='helmet'), dict(hathelmet='hard'), color='#23262b', second='#8b9095'), mitts('#151516', 'nylon'), thing(cubebag, dict(bag='cube'), dict(bag='nylon')), wear='jeans boot short', legs='Male_Adult_13', tint=dict(coat=[], bag=['#c2381c', '#1f6e4a', '#d08a1c', '#23262b']), share=.35, kind='work')
look('w-subway', 'Construction_Male_03', 'parkablack', hivis('#d8571a', '#d2d62e'), mitts('#4a3a2a'), wear='slacks boot short', tags=dict(hat='hard'), tint=dict(coat=[]), share=.2)
# ------------------------------------------------------------------ on duty: play/law/uniform.js asks for the first five by name
NAVY = lambda p: dye.trousers(p, '#141a27')
look('police-m', 'Police_Male_06', 'bomberpolice', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#10151f', corners=8, shield='#b9bcc0'), mitts('#121213'), wear='slacks boot short', dye=NAVY, tags=dict(duty='police'), tint=dict(coat=[], hat=[]))
# shut: the stethoscope of the library's doctor
look('police-f', 'Medical_Female_02', 'fparkapolice', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#10151f', corners=8, shield='#b9bcc0'), mitts('#121213'), wear='slacks boot tail', legs='Female_Adult_14', dye=NAVY, shut=1.0, tags=dict(duty='police'), tint=dict(coat=[], hat=[]))
look('medic-m', 'Police_Male_07', 'parkamedic', knitcap('#141b2c', seed=3), mitts('#20304e', 'nylon'), wear='slacks boot short', dye=NAVY, tags=dict(duty='medic'), tint=dict(coat=[], hat=[]))
look('medic-f', 'Medical_Female_01', 'fparkamedic', mitts('#20304e', 'nylon'), wear='slacks boot bun', legs='Female_Adult_14', dye=NAVY, shut=1.0, tags=dict(duty='medic'), tint=dict(coat=[]))
look('fire-m', 'Fire_Male_06', wear='slacks boot short', dye=lambda p: dye.wipe(p, 'helmet', (.798, .776, .921, .932), -1, '#161412', flat=True), tags=dict(duty='fire', top='coat', hat='helmet', gloves=True))
look('doorman', 'Business_Male_04', 'livery', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#1a2136', band='#141826', strap_='#b08a3a', piping='#b08a3a'), mitts('#dedbd4', 'wool'), wear='slacks dress none', tags=dict(duty='doorman'), tint=dict(coat=[], hat=[]))
look('vendor', 'Male_Adult_07', 'puffer', thing(apron, dict(apron=True), dict(coatapron='cotton'), paint=lambda c, i: plain(c, '#d8d5cc', '#efede6', i, .0016, 1.0, .85)), knitcap('#5a2126', seed=2), mitts('#26262a', 'knit'), wear='jeans boot short', legs='Male_Adult_13', tags=dict(duty='vendor'), tint=dict(coat=[]), shut=True)
look('crossing', 'Female_Adult_02', 'fparkanavy', hivis('#c6d92b', '#c6d92b'), ballcap('#141b2b'), mitts('#dedcd6', 'knit'), wear='slacks boot tail', legs='Female_Adult_14', dye=lambda p: dye.hair(p, '#8a8580'), tags=dict(duty='crossing', old=True), tint=dict(coat=[], hat=[]))
look('santa', 'Male_Adult_03', 'santa', thing(girdle, cloth=dict(hardbelt='leather'), z=1.04, wide=.055), thing(santahat, dict(hat='beanie'), dict(hat='fleece')), thing(beard, dict(beard=True), dict(furbeard='fur')), mitts('#e8e5dc', 'wool'), wear='slacks boot short', dye=lambda p: dye.trousers(p, '#7d121c'), tags=dict(duty='santa', old=True), tint=dict(coat=[], hat=[]))
look('music', 'Male_Adult_09', 'sherpa', thing(guitarbag, dict(bag='guitar'), dict(bag='nylon')), knitcap('#3f4a3a', cuff=0, slouch=.05, tall=.045, brow=.045), tucked(tweedy('#6a5a44', '#a5927a', CHECK3), seed=2), wear='jeans sneaker tail', tags=dict(duty='music'), tint=dict(bag=[]))
# ------------------------------------------------------------------ the eight of the story: src/walk/play/jobs/looks.js asks for them by name
look('roz', 'Business_Female_02', 'flonggrey', wrapped(tweedy('#7a1f38', '#b04a62'), seed=5), lenses('#3a2418', (.0240, .0180), 2.6), carry('#3d2618', 'leather'), wear='slacks boot bob', dye=lambda p: dye.hair(p, '#a5a29d'), tags=dict(duty='roz', old=True), tint=dict(coat=[], scarf=[], bag=[]))
look('teddy', 'Male_Adult_04', wear='jeans sneaker afro', dye=lambda p: (dye.swap(p, [(lambda a, l, s: (s > .55) & (a[..., 2] > a[..., 0] * .8), '#8b8f92', .8), (lambda a, l, s: (s <= .55) & (l < .13), '#2b4a6e', .8), (lambda a, l, s: (s <= .40) & (l >= .13), '#7c8ea3', .8)]), dye.skin_(p, '#6e4c3a'), dye.trousers(p, '#25344a')), tags=dict(duty='teddy', top='jacket', open=True, hood=1))
look('imani', 'Female_Adult_11', 'fpuffernut', plaited(), wear='jeans sneaker braids', legs='Sports_Female_02', dye=lambda p: (dye.skin_(p, '#684635'), dye.trousers(p, '#1b1e25'), dye.shoes(p, '#d9d8d2')), tags=dict(duty='imani'), tint=dict(coat=[]))
look('vic', 'Delivery_Male_01', 'barnbrown', wear='jeans boot short', dye=lambda p: dye.trousers(p, '#33363b'), tags=dict(duty='vic', hat='beanie', beard=True), tint=dict(coat=[]))
look('lou', 'Female_Adult_15', 'fparkamustard', hood(lambda c, i: twill(c, '#8a6718', '#b98f2c', .0017, seed=i, depth=.7), None, lining=jersey('#5d4a20')), knitcap('#1d2b45', seed=4), wear='jeans boot long', legs='Female_Adult_07', dye=lambda p: dye.hair(p, '#93836b'), tags=dict(duty='lou', old=True), tint=dict(coat=[], hat=[]))
look('pell', 'Business_Male_01', 'overblack', tucked(tweedy('#3f4146', '#6c6f75'), seed=7), lenses('#24211d', (.0250, .0170), 3.0), mitts('#141313'), wear='slacks dress short', dye=lambda p: dye.hair(p, '#7a7772'), tags=dict(duty='pell', old=True), tint=dict(coat=[], scarf=[]))
look('jo', 'Female_Adult_09', 'flonggreen', tucked(tweedy('#8d6d49', '#c79f66'), seed=8), wear='slacks boot bun', legs='Female_Adult_14', dye=lambda p: (dye.hair(p, '#d6d2ca', solid=2.5), dye.trousers(p, '#26272b')), tags=dict(duty='jo', old=True), tint=dict(coat=[], scarf=[]))
look('may', 'Female_Adult_05', 'beltedbeige', wrapped(tweedy('#26332c', '#4c6155'), seed=12), carry('#b5a78c'), wear='jeans boot bob', legs='Female_Adult_13', tags=dict(duty='may'), tint=dict(coat=[], scarf=[], bag=[]))
# ------------------------------------------------------------------ the player (people/cast.js: YOU): seen from behind, three metres away, all the time. No hats: the game lets you change them, so the hair must be there
look('you-jacket-m', 'Male_Adult_11', 'biker', hood(jersey('#6d6f73'), None, kind='cotton', mat='hood', cords='#c9c7c0'), wear='jeans boot short', tint=dict(coat=[]))
look('you-coat-f', 'Female_Adult_08', 'belted', wrapped(chunky('#d6cfc2', stitch=.009), 'knit', seed=4), mitts('#2a1d15'), wear='jeans boot long', tint=dict(coat=[], scarf=[]))
look('you-parka-m', 'Male_Adult_12', 'parka', hood(duck_('#3f4636'), FUR, lining=jersey('#2a2c28')), mitts('#1a1a1b', 'nylon'), wear='jeans sneaker short', tint=dict(coat=[]))
look('you-puffer-f', 'Female_Adult_01', 'fpufferwine', mitts('#1d1d20', 'knit'), wear='jeans boot tail', legs='Female_Adult_13', tint=dict(coat=[]))
look('you-coat-m', 'Business_Male_02', 'overcoat', tucked(tweedy('#4a1a22', '#7d3a45'), seed=5), mitts('#1b1a19'), wear='slacks dress short', tint=dict(coat=[], scarf=[]))
# ------------------------------------------------------------------ the warm months: what the library's people wear themselves, on more faces than it has them on. top: as in cast.js
SUN, WARM, ANY = ('summer',), ('summer', 'mild'), ('mild',); on = lambda f=None: (lambda p: (f and f(p), dye.match(p)))
look('m-tee-crop', 'Male_Adult_12', body='Male_Adult_16', wear='jeans sneaker crop', dye=on(), tags=dict(top='tee'), kind='young home', season=SUN)
look('m-tee-ink', 'Male_Adult_10', shades(), body='Male_Adult_09', wear='jeans sneaker short', dye=on(), tags=dict(top='tee'), kind='young tour', season=SUN)
look('m-tee-cap', 'Male_Adult_16', ballcap('#1d2126'), wear='jeans sneaker short', tags=dict(top='tee'), kind='home tour', season=SUN)
look('m-polo', 'Male_Adult_01', shades('#3a2418', (.0265, .0220), 2.3), wear='shorts sneaker short', tags=dict(top='tee'), kind='tour home', season=SUN)
look('m-polo-dark', 'Business_Male_05', body='Male_Adult_01', wear='shorts sneaker short', dye=on(), tags=dict(top='tee'), kind='home tour', season=SUN)
look('m-short-sleeve', 'Male_Adult_11', wear='jeans boot short', tags=dict(top='shirt'), kind='home office', season=SUN)
look('m-office-white', 'Business_Male_05', sling('#2a1d15'), body='Business_Male_06', wear='slacks dress short', dye=on(), tags=dict(top='shirt'), kind='office rich', season=WARM)
look('m-old-straw', 'Male_Adult_14', felthat('#c9b78f', '#3a2a1c'), lenses('#3a2a1c', (.0240, .0200), 2.2), wear='slacks dress short', tags=dict(top='shirt', old=True), kind='old home', season=SUN, share=0.7)
look('m-tank-run', 'Sports_Male_04', wear='shorts sneaker crop', dye=lambda p: dye.skin_(p, '#8a6048'), tags=dict(top='tee'), kind='sport young', season=SUN, share=0.6)
look('w-bib', 'Construction_Male_04', wear='slacks boot short', tags=dict(top='tee', hat='hard'), kind='work', season=WARM, share=.3)
look('f-tee-grey', 'Female_Adult_08', shades('#2a1a12', (.0290, .0240), 2.2), carry('#cdc3ad'), wear='jeans boot long', tags=dict(top='tee'), kind='young tour', season=SUN)
look('f-tee-green', 'Female_Adult_17', wear='jeans dress bun', dye=lambda p: (dye.hair(p, '#2a1d16'), dye.skin_(p, '#b0805f')), tags=dict(top='tee'), kind='young home', season=SUN)
look('f-tee-dark', 'Business_Female_01', body='Female_Adult_17', wear='jeans dress bun', dye=on(), tags=dict(top='tee'), kind='home office', season=SUN)
look('f-top-plum', 'Female_Adult_03', wear='slacks dress bob', tags=dict(top='tee'), kind='young home', season=SUN)
look('f-top-shades', 'Female_Adult_11', shades(), body='Female_Adult_03', wear='slacks dress bun', dye=on(lambda p: dye.skin_(p, '#7a5240')), tags=dict(top='tee'), kind='young rich', season=SUN)
look('f-vest-old', 'Female_Adult_13', lenses('#5a2a22', (.0250, .0190), 2.4), wear='jeans boot short', dye=lambda p: dye.hair(p, '#b9b5ad'), tags=dict(top='tee', old=True), kind='old home', season=SUN, share=0.8)
look('f-curls', 'Female_Party_02', wear='skirt dress curly', dye=lambda p: dye.skin_(p, '#8a6048'), tags=dict(top='tee'), kind='young rich', season=SUN)
look('f-tank', 'Sports_Female_02', ballcap('#d8d5cc'), wear='sweat sneaker tail', tags=dict(top='tee'), kind='sport young', season=SUN, share=0.7)
look('f-skirt', 'Female_Adult_14', body='Female_Party_02', wear='skirt dress bob', dye=on(), tags=dict(top='tee'), kind='young tour', season=SUN)
# on duty, and the eight of the story, in the warm months
look('police-m-warm', 'Male_Adult_15', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#10151f', corners=8, shield='#b9bcc0'), body='Police_Male_05', wear='slacks dress short', dye=on(lambda p: (dye.top(p, '#1b2540', contrast=.6, net=1), dye.trousers(p, '#141a27', net=1))), tags=dict(duty='police', top='shirt'), season=WARM, tint=dict(top=[], hat=[]))
look('police-f-warm', 'Medical_Female_02', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#10151f', corners=8, shield='#b9bcc0'), body='Female_Adult_01', wear='slacks boot tail', dye=on(lambda p: (dye.top(p, '#1b2540', contrast=.6, net=1), dye.trousers(p, '#141a27', net=1))), tags=dict(duty='police', top='shirt'), season=WARM, tint=dict(top=[], hat=[]))
look('medic-m-warm', 'Police_Male_07', body='Male_Adult_08', wear='slacks boot short', dye=on(lambda p: (dye.top(p, '#26324a', contrast=.7, net=1), dye.trousers(p, '#141a27', net=1))), tags=dict(duty='medic', top='shirt'), season=WARM, tint=dict(top=[]))
look('medic-f-warm', 'Medical_Female_01', wear='slacks sneaker bun', dye=lambda p: (dye.top(p, '#26324a', contrast=.6, net=1, bare=True), dye.trousers(p, '#141a27', net=1)), tags=dict(duty='medic', top='shirt'), season=WARM, tint=dict(top=[]))
look('doorman-warm', 'Business_Male_04', thing(peaked, dict(hat='cap'), dict(hat='wool'), color='#1a2136', band='#141826', strap_='#b08a3a', piping='#b08a3a'), wear='slacks dress none', tags=dict(duty='doorman', top='shirt'), season=WARM, tint=dict(hat=[]))
look('vendor-warm', 'Male_Adult_07', thing(apron, dict(apron=True), dict(coatapron='cotton'), paint=lambda c, i: plain(c, '#d8d5cc', '#efede6', i, .0016, 1.0, .85)), ballcap('#23283a'), body='Male_Adult_16', wear='jeans boot short', dye=on(), tags=dict(duty='vendor', top='tee'), season=WARM)
look('music-warm', 'Male_Adult_09', thing(guitarbag, dict(bag='guitar'), dict(bag='nylon')), wear='jeans sneaker tail', tags=dict(duty='music', top='tee'), season=WARM, tint=dict(bag=[]))
look('crossing-warm', 'Female_Adult_02', ballcap('#141b2b'), body='Female_Adult_13', wear='jeans boot tail', dye=on(lambda p: (dye.hair(p, '#8a8580'), dye.top(p, '#c6d92b', contrast=.7, net=1, bare=True))), tags=dict(duty='crossing', top='tee', old=True), season=WARM, tint=dict(top=[], hat=[]))
look('teddy-warm', 'Male_Adult_04', body='Male_Adult_09', wear='jeans sneaker afro', dye=on(lambda p: (dye.skin_(p, '#6e4c3a'), dye.top(p, '#2b4a6e', net=1, bare=True))), tags=dict(duty='teddy', top='tee'), season=WARM, tint=dict(top=[]))
look('imani-warm', 'Female_Adult_11', plaited(), body='Female_Adult_08', wear='jeans boot braids', dye=on(lambda p: (dye.skin_(p, '#684635'), dye.top(p, '#a8602a', net=1, bare=True))), tags=dict(duty='imani', top='tee'), season=WARM, tint=dict(top=[]))
look('vic-warm', 'Delivery_Male_01', body='Male_Adult_11', wear='jeans boot short', dye=on(lambda p: dye.top(p, '#4c3a2a', net=1)), tags=dict(duty='vic', top='shirt', hat='beanie', beard=True), season=WARM, tint=dict(top=[]))
look('lou-warm', 'Female_Adult_15', body='Female_Adult_01', wear='jeans sneaker long', dye=on(lambda p: (dye.hair(p, '#93836b'), dye.top(p, '#b98f2c', net=1))), tags=dict(duty='lou', top='shirt', old=True), season=WARM, tint=dict(top=[]))
look('pell-warm', 'Business_Male_01', lenses('#24211d', (.0250, .0170), 3.0), body='Business_Male_06', wear='slacks dress short', dye=on(lambda p: (dye.hair(p, '#7a7772'), dye.top(p, '#3a3c41', net=1))), tags=dict(duty='pell', top='shirt', old=True), season=WARM, tint=dict(top=[]))
look('jo-warm', 'Female_Adult_09', body='Female_Adult_13', wear='jeans boot bun', dye=on(lambda p: (dye.hair(p, '#d6d2ca', solid=2.5), dye.top(p, '#2f6b58', net=1, bare=True))), tags=dict(duty='jo', top='tee', old=True), season=WARM, tint=dict(top=[]))
look('may-warm', 'Female_Adult_05', carry('#b5a78c'), body='Female_Adult_17', wear='jeans dress bob', dye=on(lambda p: dye.top(p, '#cbbfa6', net=1, bare=True)), tags=dict(duty='may', top='tee'), season=WARM, tint=dict(top=[], bag=[]))
look('roz-warm', 'Business_Female_02', lenses('#3a2418', (.0240, .0180), 2.6), carry('#3d2618', 'leather'), body='Female_Adult_01', wear='jeans sneaker bob', dye=on(lambda p: (dye.hair(p, '#a5a29d'), dye.top(p, '#7a2a40', net=1))), tags=dict(duty='roz', top='shirt', old=True), season=WARM, tint=dict(top=[], bag=[]))
# the player without his coat (people/cast.js: lighter)
look('you-warm-m', 'Male_Adult_11', wear='jeans boot short', tags=dict(top='shirt'), season=SUN, tint=dict(top=[]), share=0)
look('you-warm-f', 'Female_Adult_08', wear='jeans boot long', tags=dict(top='tee'), season=SUN, tint=dict(top=[]), share=0)
look('you-warm-crop', 'Male_Adult_12', body='Male_Adult_16', wear='jeans sneaker crop', dye=on(), tags=dict(top='tee'), season=SUN, tint=dict(top=[]), share=0)
look('you-warm-office', 'Business_Male_02', body='Business_Male_06', wear='slacks dress short', dye=on(), tags=dict(top='shirt'), season=SUN, tint=dict(top=[]), share=0)

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'list': print('\n'.join(f"{k}: {v['who']}, {[w if isinstance(w, str) else '+' for w in v['worn']]} {v['tags']}" for k, v in LOOKS.items()))
    import looks, traceback
    for n in (list(LOOKS) if a[:1] == ['all'] else a if a[:1] != ['list'] else []):
        try: looks.make(n)
        except Exception: traceback.print_exc(); print(n, 'FAILED', flush=True)
