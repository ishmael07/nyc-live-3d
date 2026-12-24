"""What a building is: type (27 New York kinds), storeys, year, roof, use of the ground floor, fire escapes, stoop - from the lot, landmark, door-height and violation records, by fixed rules (studied on 5,132 matched buildings)."""
from common import *
from tones_in import T, TYPES, ROWS
OLDROW = lambda y: 'FED' if y < 1835 else 'GRK' if y < 1852 else 'ITL' if y < 1877 else 'NGQ'
# storey: ground, typical, what the raised basement or parapet adds - used where the lot record has no usable number of floors
STOREY = dict(FED=(3, 2.75), GRK=(3.5, 3), ITL=(3.7, 3.15), NGQ=(3.6, 3.15), TOL=(3.6, 3.2), TNL=(3.5, 3.1), LFT=(4.7, 4), LFB=(4.8, 3.75), LIM=(5.2, 3.85), SET=(5.2, 3.7), PWA=(3.6, 3.05), PWT=(4.6, 3.3), WBA=(3.6, 2.85), HSP=(2.9, 2.65), INT=(5.6, 3.8), PMO=(5.8, 3.85), GLS=(5.5, 3.25), NYB=(4.2, 3.05), RWB=(3.1, 3), BRH=(2.8, 2.7), FRM=(2.9, 2.6), INF=(2.7, 2.75), GAR=(4.6, 4), TAX=(4.4, 3.3), CIV=(5, 4.4), CHU=(6.5, 5), SCH=(4.3, 4.2), none=(3.5, 3.2))
def year(b, lot, lm):
    """landmark report, then the footprint's own year, then the lot's; 1931 on a lot means "unknown, before 1931"."""
    y = lm[0] if lm and lm[0] > 1650 else 0; known = 3 if y else 0
    if not y and 1650 < b['year'] < 2030: y, known = int(b['year']), 2
    if not y and 1650 < lot['yb'] < 2030: y, known = int(lot['yb']), 1
    return y, known
LOFTS = ('SoHo', 'Tribeca', 'Ladies', 'NoHo')
def base_type(c, y, n, w, boro, units, ha, lotarea, nb, hd, det, glass):
    """from the lot's class code, year (0 = unknown), floors, front width"""
    k = c[:1]; y = y or 1920
    if k in ('V', 'T') and k or c in ('Q0', 'Z2', 'Z7', 'G7') or (n == 0 and k and k in 'GQUZ'): return 'none'
    if k == 'M': return 'CHU'
    if k == 'W': return 'SCH' if y < 2000 or n <= 6 else 'NYB'
    if k in ('P', 'Y') or (k == 'I' and y < 1950) or k in ('U', 'Z', 'Q'): return 'CIV'
    if k in ('G', 'E') or (k == 'F' and n <= 3): return 'GAR'
    if ha and n >= 5: return 'HSP'
    if k in ('A', 'B') or c in ('C0', 'C3'):                                   # one to four families
        if (boro == 1 or c == 'A4' or (boro == 3 and y < 1915 and n >= 2.75 and not det)) and y < 1920: return OLDROW(y)
        if c == 'B2' or (c in ('A0', 'A2', 'A6') and y < 1946) or (c in ('A1', 'B3', 'B9', 'A9', 'A3') and det and y < 1946): return 'FRM' if y < 1975 else 'INF'
        if y >= 1975: return 'INF'
        return 'RWB' if y < 1932 and c != 'A5' or y < 1925 else 'BRH'
    if k == 'K' or k == 'S' and n <= 2 and y >= 1900 or k == 'O' and n <= 2.5:
        if n <= 2.5: return 'TAX'
        if y < 1902: return 'LFT'
        return 'GLS' if y >= 2000 else 'PMO' if y >= 1946 else 'LFB' if n >= 4 else 'LFT'
    if k in ('S', 'C', 'D', 'R', 'N', 'I', 'L'):
        if k == 'L': return 'LFT' if y < 1902 else 'LFB'
        if y < 1902:
            if n >= 4 and y >= 1850 and any(h in hd for h in LOFTS): return 'LFT'
            ten = (c in ('C1', 'C4', 'C7', 'CM') or n >= 5 or units / max(n, 1) >= 1.75) and n >= 5 and (w >= 7 or w == 0)      # lower or under 23 ft wide: a converted row house
            return 'TOL' if ten and y >= 1852 else OLDROW(y)
        if n <= 2.5: return 'RWB' if y < 1940 else 'BRH' if y < 1975 else 'INF'
        if y < 1946:
            if n >= 17: return 'PWT'
            if k in ('D', 'R', 'I') or n >= 7 or (c in ('C6', 'C8', 'C9') and w >= 18.3): return 'PWA'
            return 'TNL' if y < 1932 or n <= 4 else 'PWA'
        if y < 1976: return 'HSP' if k == 'D' and lotarea > 80000 and nb >= 3 else 'WBA'
        if glass: return 'GLS'
        if y < 2000: return 'WBA' if n >= 7 else 'INF'
        return 'GLS' if n >= 20 else 'NYB'
    if k in ('O', 'H', 'J', 'F'):
        if k == 'J' and n <= 4: return 'CIV' if y < 1946 else 'TAX'
        if y < 1917: return 'LIM' if (n >= 5 and k == 'O' or k == 'H') else 'LFT'
        if y < 1946: return 'SET' if n >= 9 else 'LIM' if k == 'H' else 'LFB'
        if y < 1976: return 'INT'
        if y < 2000: return 'GLS' if glass and n >= 20 else 'PMO'
        return 'GLS' if n >= 8 or glass else 'NYB'
    return ''
def report_type(lm, base, y, n, w, boro, iron):
    """a landmark report names the building: its words win over the lot's class code. None = the report does not help"""
    st, bt = lm[1].lower(), f'{lm[6]} {lm[7]}'.lower(); has = lambda *k: any(q in bt for q in k)
    if has('church', 'synagogue', 'chapel', 'meeting house', 'cathedral', 'temple') and not has('rectory', 'parsonage', 'house and', 'sunday', 'convent', 'mission', 'parish house'): return 'CHU'
    if has('garage', 'stable', 'carriage') and not has('free-standing', 'residence'): return 'GAR'
    if has('school', 'college', 'university', 'seminary') and not has('row house'): return 'SCH'
    if has('library', 'museum', 'court', 'police', 'fire station', 'firehouse', 'armory', 'post office', 'theater', 'theatre', 'club', 'bathhouse', 'public bath', 'city hall', 'power house', 'substation', 'community', 'cultural') or bt.startswith('bank '): return 'CIV'
    if iron and y < 1912 and n >= 3: return 'LFT'
    if has('loft', 'warehouse', 'factory', 'storehouse', 'counting', 'department store', 'workshop', 'manufactur'): return 'LFT' if y < 1904 else 'LFB' if n >= 4 else 'GAR' if has('factory', 'warehouse', 'workshop') else 'LFB'
    if has('taxpayer'): return 'TAX'
    if has('row house', 'town house', 'rowhouse', 'double house', 'mansion', 'converted dwelling', 'altered dwelling', 'dwelling', 'row houses', 'residential structure', 'attached house') and not has('multiple', 'wood frame'):
        if re.search(r'federal|georgian|colonial', st) and (y < 1840 or y >= 1895) and 'grec' not in st: return 'FED' if boro in (1, 3) or y < 1840 else base
        if 'greek' in st: return 'GRK'
        if re.search('italianate|second empire|gothic|round arch', st) and y < 1885: return 'ITL'
        if re.search('grec|queen|romanesque|renaissance|beaux|eastlake|victorian|flemish|francois|chateau|classic', st) and y < 1925: return 'NGQ'
        if y < 1920 and (boro in (1, 3) or base in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL')): return OLDROW(y)
        return base if base not in ('TOL', 'TNL') else OLDROW(y) if y < 1920 else base
    if has('tenement', 'flats', 'store and residence', 'store and dwelling', 'multiple dwelling'):
        if n >= 7: return 'PWA'
        return ('TOL' if n >= 4 or w >= 7.3 else OLDROW(y)) if y < 1902 else 'TNL' if y < 1932 else base
    if has('apartment', 'garden apartments') and y < 1946: return 'PWT' if n >= 17 else 'PWA' if n >= 6 or y >= 1920 else 'TOL' if y < 1902 and n >= 4 else 'TNL'
    if has('office', 'bank'): return 'LIM' if y < 1917 and n >= 5 else 'SET' if y < 1946 and n >= 9 else 'CIV' if 'bank' in bt and n < 5 and y < 1946 else base
    if has('free-standing', 'detached', 'two-family', 'wood frame') and boro != 1 and y < 1946: return 'FRM' if 'wood' in lm[2].lower() or 'shingle' in lm[2].lower() or 'clapboard' in lm[2].lower() else 'BRH' if y >= 1925 else 'RWB' if base in ('RWB', 'BRH') else base
    return None
def storeys(ty, H, rise):
    """number of floors from the height"""
    g, t = STOREY[ty]; top = {'FED': .3, 'GRK': .3}.get(ty, .9 if H > 6 else .3); return max(1, 1 + round((H - rise * (ty in ('FED', 'GRK', 'ITL', 'NGQ', 'TOL', 'RWB', 'BRH', 'FRM')) - g - top) / t))
def roof_kind(ty, y, s, pitched, named):
    n = TYPES[ty]
    if n == 'FRM' or (n in ('BRH', 'RWB') and pitched): return 4 if s < .93 else 7
    if n in ('CHU',): return 7 if s < .6 else 4
    if n in ('CIV', 'LIM') and 'copper' in named: return 6
    if pitched and n in ROWN: return 7 if s < .3 else 4 if s < .5 else 0
    if y >= 2009: return 3 if s < .7 else 1 if s < .9 else 8
    if n in ('WBA', 'HSP', 'INT', 'PMO', 'GLS', 'NYB', 'SCH'): return 1 if s < .5 else 3 if s < .78 else 0
    if n in ('SET', 'LIM', 'LFB', 'PWT', 'PWA'): return 0 if s < .45 else 1 if s < .62 else 2 if s < .85 else 3
    return 2 if s < .48 else 0 if s < .82 else 3
ROWN = ('FED', 'GRK', 'ITL', 'NGQ')
def ground_use(c, ty, shops, food, retail, front, fc, n):
    """low four bits of the use byte"""
    k = c[:1]; name = TYPES[ty]
    if fc == 5110: return 4
    if ty == 0: return 14
    if food and (shops or retail > 0 or k in ('K', 'S')): return 3
    if shops or retail > 0 and k not in ('W', 'M', 'I'): return 2
    if k == 'H': return 10
    if k == 'J': return 11
    if k == 'I': return 12
    if name == 'SCH' or k == 'W': return 6
    if name == 'CHU': return 7
    if k in ('K',): return 2
    if k == 'G' and front: return 4
    if k in ('E', 'F'): return 5
    if k in ('U', 'T'): return 14
    if name == 'CIV' or k in ('P', 'Y'): return 8
    if k in ('O', 'L') or (k in ('D', 'R') and n >= 6): return 1
    return 0
