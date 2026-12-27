"""Which of the 54 tones of public/data/walk/tones.json a building's walls, trim and cornice get: landmark reports, facade filings and class codes first, a measured mix per type, borough and time after that."""
import re
from common import json, MAP, pick
TJ = json.load(open(f'{MAP}../walk/tones.json')); TYPES = TJ['types']; T = {n: i for i, n in enumerate(TYPES)}; KIND = {t['id']: t['kind'] for t in TJ['tones']}; MIX = {T[k]: v for k, v in TJ['mix'].items()}
BRICKY = ('brick', 'paintbrick'); ROWS = tuple(T[k] for k in ('FED', 'GRK', 'ITL', 'NGQ'))
RED, PLAIN = [(1, 66), (2, 22), (33, 12)], [(1, 55), (2, 20), (3, 25)]
ERA = lambda y: 0 if y < 1850 else 1 if y < 1880 else 2 if y < 1900 else 3 if y < 1920 else 4 if y < 1946 else 5
# shares measured on the 38,110 landmark records, where they differ from the city-wide mix: (type, borough or 0, era) -> mix
PRIOR = {(T['ITL'], 1, 1): [(1, 32), (2, 6), (34, 5), (35, 5), (11, 23), (12, 9), (17, 9), (4, 3)], (T['NGQ'], 1, 2): [(11, 32), (12, 10), (1, 20), (4, 9), (13, 11), (2, 6), (33, 4)], (T['NGQ'], 1, 3): [(1, 26), (4, 12), (2, 5), (13, 30), (11, 12), (14, 6)],
    (T['ITL'], 3, 1): [(11, 40), (12, 15), (1, 26), (2, 6), (34, 3), (35, 3)], (T['NGQ'], 3, 2): [(11, 44), (12, 14), (1, 15), (2, 5), (4, 4), (13, 8), (15, 2)], (T['NGQ'], 3, 3): [(13, 39), (11, 22), (12, 7), (1, 12), (4, 10)],
    (T['PWA'], 2, 4): [(4, 32), (5, 16), (6, 12), (1, 20), (3, 20)], (T['PWA'], 4, 4): [(1, 48), (3, 26), (2, 16), (4, 10)], (T['TNL'], 4, 3): [(5, 40), (4, 20), (8, 17), (1, 13), (3, 10)], (T['TNL'], 2, 3): [(1, 30), (4, 26), (5, 20), (3, 14), (8, 10)], (T['RWB'], 4, 3): [(5, 44), (8, 30), (4, 12), (3, 14)],
    (T['LFT'], 1, 1): [(18, 18), (19, 7), (1, 48), (31, 8), (13, 7), (2, 6), (34, 6)], (T['LFT'], 1, 2): [(18, 17), (19, 8), (1, 45), (4, 8), (11, 8), (13, 8), (2, 6)]}
BUFF = (4, 5, 6, 8); REDS = {T['TNL'], T['PWA']}
def mix_of(ty, boro, y, listed=True):
    """listed: in a landmark district, where the shares were counted. Outside, tenements and apartment houses are more often red: 15 points go from the buff bricks to the red ones"""
    m = PRIOR.get((ty, boro, ERA(y))) or MIX.get(ty) or PLAIN
    if listed or ty not in REDS: return m
    b = sum(p for t, p in m if t in BUFF); r = sum(p for t, p in m if t in (1, 2)); return [(t, p * (1 - 15 / b) if t in BUFF else p * (1 + 15 / r) if t in (1, 2) else p) for t, p in m] if b > 20 and r else m
# what the assessor's words mean on a wall (fetch.WALLS). Compared with 17,744 landmark houses: siding .97 right, brick or stone .95, stucco .83
VINYL, BOARD, WOOD, CREAM, FAUX, SPLIT = [(27, 46), (28, 27), (29, 27)], [(30, 20), (29, 30), (28, 28), (27, 22)], [(27, 40), (28, 24), (29, 28), (30, 8)], [(17, 46), (51, 28), (52, 26)], [(53, 60), (17, 20), (4, 20)], [(27, 40), (28, 20), (29, 20), (51, 8), (52, 12)]
# town houses that the assessor calls brick or stone, by style and time, as counted on the landmark houses of the same record: row, or none of the two; those he calls brownstones follow the shares of the landmark districts
BRICKROW = {1: [(1, 55), (2, 13), (11, 17), (12, 5), (34, 5), (35, 5)], 2: [(1, 44), (2, 12), (4, 9), (11, 19), (12, 5), (13, 5), (15, 6)], 3: [(1, 24), (4, 14), (2, 4), (13, 32), (11, 14), (12, 4), (15, 8)]}
FINE = {1: [(11, 40), (15, 18), (13, 10), (17, 12), (1, 20)], 2: [(11, 34), (13, 20), (15, 12), (1, 24), (4, 10)], 3: [(13, 50), (15, 12), (1, 28), (11, 10)]}
# rows of Brooklyn the assessor calls brownstones: what the landmark reports see on 5,840 of them (brownstone, limestone, brick), by the years they were built
SAID = ((1885, (69, 1, 30)), (1895, (62, 13, 25)), (1905, (43, 33, 24)), (1915, (33, 54, 13)))
def said(m, y):
    of = lambda w: 0 if w in (11, 12) else 1 if w in (13, 14, 31) else 2; p = next(p for t, p in SAID if y < t); n = [sum(q for w, q in m if of(w) == k) for k in range(3)]
    m = [(w, q * p[of(w)] / n[of(w)]) for w, q in m]; return m + [(w, p[k]) for k, w in enumerate((11, 13, 1)) if not n[k]]
def assessed(o, ty, boro, y, s, own):
    """(wall, tone of the foot) from the assessor's record, or (0, 0). s: the dice of the row, own: of the house - bricks are the builder's, siding and stucco the owner's"""
    w = int(o['wall']); e = min(3, max(1, ERA(y)))
    if w == 1 and ty == T['RWB'] and boro == 3 and y < 1915 and s < .2: return 13 if s < .12 else 11, 0      # the bow fronts of Brooklyn: one in five is stone
    if w == 1 and ty in ROWS and boro == 3 and int(o['style']) == 5 and 1700 < y < 1915: return pick(said([q for q in mix_of(ty, boro, y) if KIND[q[0]] != 'siding' and q[0] != 17], y), s), 0
    if w == 1: return (pick(BRICKROW[e], s) if int(o['style']) != 5 and boro in (1, 3) and y >= 1850 else pick([q for q in mix_of(ty, boro, y) if KIND[q[0]] != 'siding' and q[0] != 17], s) if boro in (1, 3) else brick(ty, boro, y, s)) if ty in ROWS else brick(ty, boro, y, s), 0
    if w == 8: return pick(FINE[e], s) if ty in ROWS else pick([(15, 45), (13, 20), (1, 35)], own), 0
    if w == 4: return pick(CREAM if own < .8 and 1919 < y < 1946 and int(o['style']) == 12 else SPLIT, own), brick(ty if ty != T['FRM'] else T['RWB'], boro, y, s)
    return (pick({2: VINYL, 3: BOARD, 5: CREAM, 6: WOOD, 7: FAUX}[w], own) if w else 0), 0
# new houses where nobody has written down the wall, by form (pack.FORM): SIT, NEWV, FED. (wall, foot)
def unwritten(form, boro, s, own):
    if form == 4: return pick(SPLIT, own), pick([(7, 45), (1, 25), (3, 30)], s)
    if form == 5: return (pick(CREAM, own) if own < .4 else pick([(7, 40), (1, 35), (10, 25)], own)), 0
    return (pick(CREAM, own) if s < .3 else pick([(7, 45), (1, 25), (10, 30)], s)), 0
def brick(ty, boro, y, s):
    m = [q for q in mix_of(ty, boro, y) if KIND[q[0]] in BRICKY]; return pick(m if sum(p for _, p in m) >= 8 else PLAIN, s)
def words(t, ty, boro, y, s):
    """a material named in a record -> tone, or 0"""
    t = (t or '').lower()
    if not t or t in ('0', 'none', 'not determined', 'undetermined'): return 0
    has = lambda *k: any(q in t for q in k)
    if has('brick') and not has('brick veneer') or has('masonry') and not has('concrete', 'rock') and not (t.strip() == 'masonry' and (TYPES[ty] in ('CIV', 'CHU', 'SCH') or ty in ROWS)):
        if has('parged'): return 17
        if has('glazed', 'white', 'light gray'): return 9
        if has('orange', 'amber', 'salmon'): return 7
        if has('buff', 'beige', 'blonde', 'cream', 'light', 'sand'): return 8 if has('spot') else 4
        if has('yellow', 'ochre', 'gold'): return 5
        if has('tan'): return 6
        if has('gray', 'grey', 'taupe'): return 10
        if has('brown', 'tapestry', 'textured', 'rustic', 'multi', 'polychrom'): return 3
        if has('dark', 'black', 'purple', 'plum', 'burn'): return 2
        if has('pink', 'rose'): return 36
        if has('spot'): return 8
        if has('roman'): return pick([(4, 45), (6, 30), (3, 25)], s)
        if has('red', 'philadelphia', 'flemish', 'english', 'bond', 'pressed'): return pick(RED, s)
        return brick(ty, boro, y, s)
    if has('brownstone', 'sandstone'): return 12 if has('stucco') or s > .76 else 11
    if has('terra'): return 14
    if has('cast iron', 'cast-iron') or t == 'iron': return 18 if s < .68 else 19
    if has('limestone', 'travertine'): return 13
    if has('marble'): return 31
    if has('granite', 'schist', 'gneiss', 'fieldstone', 'rubble', 'bluestone', 'westchester'): return 40 if has('black', 'dark') else 15
    if has('concrete', 'cement block', 'cast stone', 'cinder', 'precast'): return 16
    if has('stucco', 'cement', 'parge', 'eifs', 'formstone', 'permastone', 'stoneface', 'faux stone'): return 12 if ty in ROWS and s < .4 else 17
    if has('asphalt'): return 30
    if has('wood', 'clapboard', 'shingle', 'siding', 'vinyl', 'aluminum siding', 'frame') and not has('steel', 'concrete'): return 27 if s < .42 else 28 if s < .7 else 29
    if has('glass', 'curtain'): return glass(y, s)
    if has('steel', 'metal', 'alumin'): return 26
    if has('bronze'): return 25
    if has('brick'): return brick(ty, boro, y, s)
    if has('stone', 'masonry'): return (13 if has('masonry') else 15) if TYPES[ty] in ('CIV', 'CHU', 'SCH') and y < 1888 else 11 if y and y < 1888 and has('stone') else 13
    return 0
def glass(y, s): return pick([(41, 45), (43, 30), (44, 25)] if y < 1976 else [(41, 30), (42, 25), (44, 45)] if y < 2000 else [(41, 48), (42, 46), (43, 6)], s)
def filing(tx):
    """facade filing text -> set of plain classes"""
    s = set()
    if re.search('CURTAIN|GLASS|GLAZ|WINDOW WALL', tx): s.add('glass')
    if 'BRICK' in tx: s.add('brick')
    if 'LIMESTONE' in tx: s.add('limestone')
    if 'MARBLE' in tx and 'STONE MARBLE' not in tx: s.add('marble')
    if 'GRANITE' in tx or re.search(r'NATURAL STONE|STONE MARBLE|(?<!LIME)(?<!CAST )(?<!BROWN)STONE', tx): s.add('stone')
    if 'BROWNSTONE' in tx: s.add('brownstone')
    if re.search('TERRA ?-?COTTA', tx): s.add('terra')
    if 'CAST IRON' in tx: s.add('iron')
    if re.search('STUCCO|EIFS', tx): s.add('stucco')
    if re.search('CONCRETE(?! FRAME)|CAST STONE|PRECAST', tx): s.add('concrete')
    if re.search(r'METAL|ALUMIN|STEEL PANEL', tx): s.add('metal')
    if not s and 'MASONRY' in tx: s.add('brick')
    return s
CURTAIN = tuple(T[k] for k in ('INT', 'PMO', 'GLS'))
def filed(tx, ty, boro, y, s):
    """(wall, trim) from a filing. Filings name materials, not which one dominates: before the war the stone is base and trim and brick the shaft; later, glass with stone is a stone-panel curtain wall"""
    k = filing(tx)
    if not k: return 0, 0
    c = re.search(r'(WHITE|GLAZED|RED|BUFF|TAN|BROWN|GRAY|GREY|BEIGE|YELLOW|BLACK|LIGHT|DARK)[ A-Z]{0,12}BRICK', tx); stone = 13 if 'limestone' in k else 14 if 'terra' in k else 31 if 'marble' in k else 15 if 'stone' in k else 11 if 'brownstone' in k else 16 if 'concrete' in k else 0
    if y >= 1946 and 'glass' in k and ('brick' not in k or ty in CURTAIN):
        if stone and 'metal' not in k and ty not in (T['GLS'],): return (15 if stone in (13, 31) and s < .3 else stone), 40 if s < .4 else 26
        return glass(y, s), 26 if y >= 1976 or s < .5 else 25
    if 'brick' in k: return words(c[0], ty, boro, y, s) if c else (brick(ty, boro, y, s) if ty not in CURTAIN else brick(T['WBA'], boro, y, s)), stone
    if 'glass' in k: return glass(y, s), 26
    if stone: return stone, stone
    if 'iron' in k: return 18, 18
    if 'stucco' in k: return 17, 13
    if 'metal' in k: return 26, 26
    return 0, 0
# trim (sills, lintels, base) and cornice per type; 0 = same as the wall
TRIM = dict(FED=[(11, 52), (18, 28), (13, 20)], GRK=[(11, 62), (18, 22), (13, 16)], ITL=[(11, 66), (13, 14), (18, 20)], NGQ=[(11, 48), (13, 52)], TOL=[(11, 40), (14, 20), (13, 22), (18, 18)], TNL=[(13, 58), (14, 26), (16, 16)], LFT=[(18, 40), (13, 40), (11, 20)], LFB=[(13, 60), (14, 40)], LIM=[(13, 70), (14, 30)], SET=[(13, 80), (14, 20)], PWA=[(13, 62), (14, 38)], PWT=[(13, 80), (14, 20)],
    WBA=[(16, 70), (13, 30)], HSP=[(16, 100)], INT=[(26, 42), (25, 28), (23, 30)], PMO=[(26, 40), (25, 25), (40, 35)], GLS=[(26, 60), (23, 40)], NYB=[(16, 40), (26, 35), (23, 25)], RWB=[(13, 48), (16, 22), (11, 30)], BRH=[(16, 80), (13, 20)], FRM=[(27, 100)], INF=[(16, 70), (13, 30)], GAR=[(16, 80), (13, 20)], TAX=[(16, 50), (13, 50)], CIV=[(13, 80), (15, 20)], CHU=[(13, 80), (11, 20)], SCH=[(13, 80), (14, 20)])
CORN = dict(FED=[(18, 46), (23, 28), (20, 26)], GRK=[(18, 42), (23, 32), (20, 26)], ITL=[(20, 34), (23, 28), (21, 12), (18, 18), (11, 8)], NGQ=[(20, 38), (23, 22), (21, 15), (11, 25)], TOL=[(20, 34), (21, 20), (23, 20), (18, 16), (22, 10)], TNL=[(20, 28), (21, 24), (22, 14), (18, 18), (23, 16)], LFT=[(18, 45), (20, 20), (19, 20), (23, 15)], LFB=[(14, 40), (13, 30), (22, 14), (20, 16)], LIM=[(13, 52), (14, 18), (22, 30)], PWA=[(14, 45), (13, 35), (22, 20)], RWB=[(20, 30), (21, 22), (18, 28), (23, 20)], CIV=[(13, 80), (22, 20)])
def trim_corn(ty, wall, named, s1, s2):
    """named: a second material from a record, or 0"""
    n = TYPES[ty]
    if n == 'none': return wall or 16, 23
    if wall in (11, 12, 13, 14, 15, 31, 18, 19) and n not in ('INT', 'GLS'): t = 11 if wall == 12 else wall
    else: t = pick(TRIM[n], s1)
    if named and KIND[named] in ('stone', 'paint', 'metal') and named != wall: t = named
    c = wall if n == 'LFT' and wall in (18, 19) else pick(CORN[n], s2) if n in CORN else t
    if c == 11 and wall not in (11, 12): c = 20
    return t, c
