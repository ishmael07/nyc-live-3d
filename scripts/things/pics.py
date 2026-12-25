"""Pictures for the things: covers of magazines, packets, dishes, boards, fruit, leaves, knitwear. All names and motifs are made up here."""
import colorsys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import paint
from paint import font
INK = ['#101012', '#f6f4ee', '#c8232c', '#1b4f9c', '#e8b11a', '#2c7d4a', '#d6336c', '#6a3f9c', '#e8702a', '#2aa3a8', '#7a4a2a', '#9aa3a8']
def canvas(W, H, c='#000000', k=2): im = Image.new('RGB', (max(4, int(W * k)), max(4, int(H * k))), c); return im, ImageDraw.Draw(im), im.width, im.height
def done(im, W, H): return im.resize((max(1, int(W)), max(1, int(H))), Image.LANCZOS)
def grain(im, k=6, seed=0): a = np.asarray(im, np.float32); r = np.random.default_rng(seed); return Image.fromarray(np.clip(a + r.normal(0, k, a.shape[:2])[..., None], 0, 255).astype(np.uint8))
def fit(d, t, x, y, w, h, f, c, a='mm'): F = font(f, h); q = d.textlength(t, font=F); F = font(f, h * min(1, w / max(1, q))); d.text((x, y), t, font=F, fill=c, anchor=a)
def face(d, x, y, s, r):
    """A head seen from the front, as printed small."""
    sk = r.choice(['#e8b894', '#c98f68', '#8a5a3c', '#5a3826', '#f0cdb0']); hr = r.choice(['#1a1412', '#3a241a', '#8a5a2c', '#d8b26a', '#5a1f18']); d.ellipse([x - s * .62, y - s * .82, x + s * .62, y + s * .5], fill=hr); d.polygon([(x - s * .2, y + s * .4), (x + s * .2, y + s * .4), (x + s * .26, y + s * .9), (x - s * .26, y + s * .9)], fill=sk); d.ellipse([x - s * .44, y - s * .56, x + s * .44, y + s * .62], fill=sk); d.pieslice([x - s * .5, y - s * .72, x + s * .5, y + s * .3], 180, 360, fill=hr)
    for e in (-.17, .17): d.ellipse([x + s * (e - .06), y - s * .06, x + s * (e + .06), y + s * .04], fill='#1a1414')
    d.ellipse([x - s * .13, y + s * .26, x + s * .13, y + s * .36], fill=r.choice(['#b03a3a', '#8a3030', '#c85a50']))
TITLES = ['ORBIT', 'Parlor', 'BRICK', 'Tidal', 'NOON', 'Fig.', 'KICKS&CO', 'Loam', 'VERSO', 'Marrow', 'GLOSS!', 'Avenue C', 'STOOP', 'Hearth', 'SIX TRAINS', 'BOROUGH', 'Quill', 'RIVET', 'Plum', 'ECHO', 'Sundry', 'HALF COURT']
def cover(W, H, i):
    """Front of a magazine nobody prints: mostly people before a plain ground, some food, houses, cars; a big name, lines of small print."""
    r = random.Random(i * 13 + 5); g = r.random(); back = r.choice(['#e9e6df', '#dcdad4', '#c9c4ba', '#f3f1ea', '#23252b', '#8f9aa6', '#b9c4c9']) if g < .62 else '#%02x%02x%02x' % tuple(int(255 * q) for q in colorsys.hsv_to_rgb(r.choice([0, .02, .09, .13, .55, .6, .33]), r.uniform(.35, .72), r.uniform(.4, .85))); dark = back in ('#23252b',); im, d, w, h2 = canvas(W, H, back, 4); k = r.random(); cl = r.choice(['#16171b', '#7a1f24', '#e8e4da', '#23406e', '#b8a27c', '#3c4a3a', '#c8232c'])
    if k < .62: # a head and shoulders
        x, y, s = w * r.uniform(.42, .58), h2 * r.uniform(.44, .54), w * r.uniform(.40, .56); d.polygon([(x - s * 1.05, h2), (x - s * .8, y + s * 1.0), (x - s * .22, y + s * .74), (x + s * .22, y + s * .74), (x + s * .8, y + s * 1.0), (x + s * 1.05, h2)], fill=cl); face(d, x, y, s, r)
    elif k < .74: d.ellipse([w * .06, h2 * .34, w * .94, h2 * .94], fill='#f4f1e8'); [d.ellipse([(q := w * r.uniform(.18, .62)), (z := h2 * r.uniform(.42, .72)), q + w * .22, z + h2 * .12], fill=r.choice(['#a8502a', '#6f8f3a', '#d8a23a', '#7a3a1c', '#e6d8b0'])) for _ in range(14)]
    elif k < .88: [d.rectangle([w * q / 6, h2 * (v := r.uniform(.35, .75)), w * (q + .95) / 6, h2], fill=r.choice(['#4a5058', '#6a6660', '#2c3036', '#8a8276'])) for q in range(6)]
    else: d.rounded_rectangle([w * .08, h2 * .55, w * .92, h2 * .76], h2 * .05, fill=cl); d.polygon([(w * .24, h2 * .56), (w * .36, h2 * .44), (w * .68, h2 * .44), (w * .80, h2 * .56)], fill='#1c2026'); [d.ellipse([w * q - w * .09, h2 * .69, w * q + w * .09, h2 * .82], fill='#101112') for q in (.27, .73)]
    ink = '#ffffff' if dark else r.choice(['#c8161e', '#c8161e', '#101010', '#101010', '#ffffff', '#1b3f8c']); fit(d, r.choice(TITLES), w / 2, h2 * .12, w * .94, h2 * .21, r.choice(['anton', 'dm', 'arch', 'montb', 'abril', 'play']), ink); small = '#ffffff' if dark or ink == '#ffffff' else r.choice(['#101010', '#c8161e'])
    for j in range(r.randrange(3, 7)): y = h2 * (.29 + .088 * j); d.rectangle([w * .05, y, w * r.uniform(.2, .40), y + h2 * .022], fill=small); r.random() < .6 and d.rectangle([w * .05, y + h2 * .034, w * r.uniform(.14, .32), y + h2 * .048], fill=small)
    d.rectangle([w * .74, h2 * .89, w * .95, h2 * .97], fill='#ffffff'); [d.line([(w * (.76 + .022 * q), h2 * .9), (w * (.76 + .022 * q), h2 * .955)], fill='#101010', width=1) for q in range(8)]
    return done(im, W, H)
def covers(W, H, cols, rows, seed=0, show=.72, back='#1a1a1c'):
    """A rack: rows of covers, each row hides the foot of the one behind it."""
    im = Image.new('RGB', (int(W), int(H)), back); r = random.Random(seed); cw, rh = W / cols, H / rows
    for j in range(rows):
        for i in range(cols):
            a = cover(cw * .93, cw * 1.28, seed * 31 + r.randrange(90)); a = a.point(lambda v, q=r.uniform(.8, 1.04): min(255, int(v * q))); im.paste(a, (int(i * cw + cw * .035 + r.uniform(-.02, .02) * cw), int(j * rh + rh * .04)))
        d = ImageDraw.Draw(im); y = int((j + 1) * rh); d.rectangle([0, y - rh * .10, W, y], fill='#8a8d8f'); d.line([(0, y - rh * .10), (W, y - rh * .10)], fill='#d5d8da', width=max(1, int(rh * .02)))
    return im
def packets(W, H, rows, seed=0, back='#201d1a', size=(.55, .95)):
    """Shelves with bags of crisps, bars, bottles, boxes."""
    im, d, w, h = canvas(W, H, back); r = random.Random(seed); rh = h / rows
    for j in range(rows):
        x = 0; k = r.random(); y1 = (j + 1) * rh - rh * .08
        while x < w:
            u = rh * r.uniform(.28, .6) if k < .7 else rh * .24; hh = rh * r.uniform(*size) * .9; c = r.choice(INK[2:] + ['#f4f4f0', '#e23b2e', '#f0c41b']); n = r.randrange(1, 4)
            for q in range(n):
                if k < .7: d.rounded_rectangle([x, y1 - hh, x + u * .94, y1], u * .08, fill=c); d.rectangle([x + u * .08, y1 - hh * .62, x + u * .84, y1 - hh * .34], fill='#ffffff' if r.random() < .6 else '#101010'); d.ellipse([x + u * .3, y1 - hh * .3, x + u * .66, y1 - hh * .08], fill=r.choice(INK[2:])); d.line([(x + u * .12, y1 - hh * .96), (x + u * .12, y1 - hh * .06)], fill='#ffffff', width=max(1, int(u * .03)))
                else: d.rounded_rectangle([x + u * .1, y1 - hh * .8, x + u * .9, y1], u * .16, fill=c); d.rectangle([x + u * .36, y1 - hh, x + u * .64, y1 - hh * .78], fill='#e8e8e4'); d.rectangle([x + u * .1, y1 - hh * .5, x + u * .9, y1 - hh * .2], fill='#f4f2ea')
                x += u
        d.rectangle([0, y1, w, (j + 1) * rh], fill='#6a6d70'); d.line([(0, y1), (w, y1)], fill='#c5c8ca', width=max(1, int(rh * .03))); [d.rectangle([q, y1 + rh * .015, q + rh * .16, y1 + rh * .065], fill='#f0ead0') for q in np.arange(rh * .1, w, rh * .45)]
    return done(im, W, H)
def paperfront(W, H, i=0):
    """Front page of a made-up paper."""
    r = random.Random(i * 3 + 2); im, d, w, h = canvas(W, H, '#e6e2d6'); n = ['CITY WEEKLY', 'The Borough Post', 'HOMES', 'JOBS', 'after dark', 'LA ESQUINA', 'Mott St Daily', 'EL FARO'][i % 8]; t = ['Rent up again', 'Snow by night?', 'Two rooms, one cat', 'Hiring now', 'The long weekend', 'Fiesta en la 116', 'New Year, new noodles', 'Otra vez el frio'][i % 8]; fit(d, n, w / 2, h * .10, w * .9, h * .15, ['dm', 'play', 'arch', 'anton', 'syne', 'abril', 'play', 'dm'][i % 8], ['#a8201c', '#141414', '#1f6b46', '#141414', '#141414', '#b3341f', '#141414', '#1d4a92'][i % 8]); d.line([(w * .05, h * .19), (w * .95, h * .19)], fill='#222222', width=2); fit(d, t, w / 2, h * .27, w * .9, h * .12, 'dm', '#141414'); d.rectangle([w * .06, h * .37, w * .58, h * .72], fill=r.choice(['#7a8fa8', '#a88d6a', '#5a6a5a', '#4a3f5a'])); face(d, w * .32, h * .55, w * .13, r)
    for c in ((.62, .94), (.06, .3), (.34, .58), (.62, .94)):
        for y in np.arange(.38 if c[0] > .6 else .75, .97, .022): d.line([(w * c[0], h * y), (w * r.uniform(c[1] - .05, c[1]), h * y)], fill='#6a6862', width=max(1, int(h * .007)))
    return done(im, W, H)
# ---------------------------------------------------------------- food
pi_ = math.pi
def _blob(d, x, y, a, b, c, r, n=1, lit=1.25):
    """One rounded piece with its shadow and its shine."""
    f = lambda k: tuple(max(0, min(255, int(int(c[j:j + 2], 16) * k))) for j in (1, 3, 5)); d.ellipse([x - a, y - b * .9, x + a, y + b * 1.1], fill=f(.42)); d.ellipse([x - a * .94, y - b * .94, x + a * .9, y + b * .84], fill=f(.92 * n)); d.ellipse([x - a * .55, y - b * .66, x + a * .15, y - b * .05], fill=f(lit * n))
def dish(W, H, i=0, name='CHICKEN OVER RICE'):
    """What a cart sells, photographed from above on a dark or coloured cloth."""
    S = 200; r = random.Random(i * 7 + 9); bg = ['#2a1f18', '#7a1a14', '#1c2a3a', '#3a2a18', '#23402c'][i % 5]; im = Image.new('RGB', (S, S), bg); d = ImageDraw.Draw(im); has = lambda *q: any(k in name for k in q); U = r.uniform
    for _ in range(60): x, y = U(0, S), U(0, S); d.ellipse([x - 9, y - 6, x + 9, y + 6], fill=tuple(max(0, min(255, int(int(bg[j:j + 2], 16) * U(.75, 1.3)))) for j in (1, 3, 5)))
    zig = lambda c, y, n=9, a=9: d.line([(24 + 152 * q / n, y + (a if q % 2 else -a)) for q in range(n + 1)], fill=c, width=6, joint='curve')
    if has('HOT DOG', 'SAUSAGE', 'PHILLY'):
        d.rounded_rectangle([10, 52, 190, 152], 14, fill='#f4f1e8'); _blob(d, 100, 88, 86, 34, '#d99a52', r); _blob(d, 100, 122, 86, 34, '#c98440', r)
        if has('PHILLY'): [_blob(d, U(26, 174), U(88, 120), U(8, 17), U(5, 9), r.choice(['#6e3f22', '#8a5230', '#5a3018', '#f0d27a']), r) for _ in range(60)]
        else: d.rounded_rectangle([8, 90, 192, 122], 16, fill='#7a2414' if has('HOT DOG') else '#5e2a14'); d.rounded_rectangle([12, 92, 188, 110], 10, fill='#b8432a' if has('HOT DOG') else '#8a4420'); d.line([(20, 97), (178, 97)], fill='#e58a62', width=4); zig('#f0c020', 106)
        if has('SAUSAGE'): [d.arc([x, U(76, 100), x + 34, U(112, 130)], 0, 300, fill=r.choice(['#e8dcae', '#3f8a3a', '#b8322a']), width=5) for x in range(14, 160, 14)]
    elif has('PRETZEL'):
        for c, q in (('#4a240c', 27), ('#9a5a1e', 21), ('#c98434', 9)): d.arc([22, 34, 116, 136], 40, 320, fill=c, width=q); d.arc([84, 34, 178, 136], 220, 140, fill=c, width=q); d.line([(72, 158), (128, 92)], fill=c, width=q); d.line([(128, 158), (72, 92)], fill=c, width=q)
        [d.rectangle([x, y, x + 5, y + 4], fill='#ffffff') for x, y in ((U(30, 170), U(40, 150)) for _ in range(46))]
    elif has('KNISH'): d.rounded_rectangle([34, 40, 168, 164], 26, fill='#5e3410'); d.rounded_rectangle([36, 38, 162, 156], 26, fill='#c98a34'); d.rounded_rectangle([48, 46, 140, 112], 22, fill='#e3ac55'); [d.ellipse([x, y, x + 12, y + 7], fill='#a5661e') for x, y in ((U(40, 146), U(46, 140)) for _ in range(26))]; zig('#f0c020', 100, 7, 12)
    elif has('KEBAB'):
        for y in (66, 128): d.line([(6, y), (194, y - 8)], fill='#d9c9a0', width=5); [_blob(d, 24 + q * 22, y - 4 + U(-3, 3), 13, 17, ['#7a3a1c', '#c8322a', '#8a4a24', '#3f8a3a', '#6e3216', '#efe6c8', '#8a4a24', '#c8322a'][q % 8], r) for q in range(8)]
    elif has('GYRO'):
        d.polygon([(30, 190), (64, 24), (150, 24), (170, 190)], fill='#c9ced2'); [d.line([(U(34, 160), U(90, 190)), (U(34, 160), U(90, 190))], fill=r.choice(['#ffffff', '#8f979c']), width=4) for _ in range(16)]; d.ellipse([36, 14, 170, 104], fill='#d9ab68'); d.ellipse([46, 24, 160, 96], fill='#efd8a6')
        [_blob(d, U(58, 148), U(34, 84), U(8, 16), U(5, 9), r.choice(['#6e3a1c', '#8a4a24', '#d8402a', '#5f9a3a', '#f4f0e4', '#7a4220']), r) for _ in range(46)]; zig('#fbf8ee', 58, 6, 8)
    elif has('EGG'): _blob(d, 100, 118, 88, 58, '#c98440', r); d.ellipse([12, 78, 188, 140], fill='#f2c53a'); d.ellipse([22, 84, 176, 132], fill='#f7e08a'); d.polygon([(20, 100), (180, 100), (164, 150), (40, 146)], fill='#f0a92a'); _blob(d, 100, 78, 88, 44, '#d99a52', r); [d.ellipse([x, y, x + 6, y + 4], fill='#f6ecd0') for x, y in ((U(40, 160), U(46, 84)) for _ in range(30))]
    elif has('BAGEL', 'DONUT'):
        c = '#c98440' if has('BAGEL') else '#e8a0b4'; _blob(d, 100, 104, 84, 74, '#b87434', r); _blob(d, 98, 96, 78, 66, c, r); d.ellipse([72, 76, 128, 116], fill='#4a2a16'); d.ellipse([78, 84, 122, 114], fill=bg); [d.rectangle([x, y, x + 6, y + 4], fill=r.choice(['#f6ecd0', '#f6ecd0', '#2a1a10'] if has('BAGEL') else ['#ffffff', '#e23b2e', '#2a7ac8', '#f0c41b'])) for x, y in ((100 + math.cos(a) * u * 1.05, 92 + math.sin(a) * u * .85) for a, u in ((U(0, 6.28), U(40, 66)) for _ in range(70)))]
    elif has('COFFEE'): d.polygon([(56, 40), (144, 40), (130, 190), (70, 190)], fill='#c9b090'); d.polygon([(60, 62), (140, 62), (129, 186), (71, 186)], fill='#5a3218'); [d.polygon([(x, y), (x + 20, y - 7), (x + 27, y + 12), (x + 7, y + 19)], fill=r.choice(['#8a5a34', '#a8754a'])) for x, y in ((U(66, 104), U(64, 130)) for _ in range(9))]; d.rounded_rectangle([50, 32, 150, 46], 6, fill='#e8ebec'); d.line([(112, 4), (100, 60)], fill='#2c7d4a', width=8)
    elif has('NUT', 'CASHEW', 'ALMOND', 'PECAN'):
        c = {'P': '#a8662e', 'C': '#dcae6a', 'A': '#8a4a22'}[name[0]] if not has('PECAN') else '#6a3416'; d.polygon([(40, 96), (160, 96), (140, 198), (60, 198)], fill='#f6f3ea'); d.polygon([(48, 130), (152, 130), (145, 165), (55, 165)], fill='#c3161c'); [_blob(d, 100 + U(-62, 62) * (1 - (96 - y) / 130), y, 13, 9, c, r, U(.8, 1.15)) for y in sorted(U(34, 104) for _ in range(74))]
    elif has('FISH', 'FRIES'): d.ellipse([4, 14, 196, 190], fill='#f2efe6'); [d.line([(x, y), (x + U(-34, 34), y + U(-26, 26))], fill=r.choice(['#f0c24a', '#e0a52e', '#f6d676']), width=10) for x, y in ((U(100, 160), U(50, 150)) for _ in range(40))]; [_blob(d, 66 + q * 14, 74 + q * 26, 40, 17, '#c8822e', r) for q in range(3)]; d.pieslice([24, 130, 70, 176], 0, 360, fill='#f6e27a')
    elif has('PIZZA'): d.polygon([(20, 34), (180, 34), (104, 192)], fill='#b8702a'); d.polygon([(30, 50), (170, 50), (104, 180)], fill='#f0c050'); [d.ellipse([x - 13, y - 11, x + 13, y + 11], fill='#b0301c') for x, y in ((64, 70), (106, 66), (142, 74), (88, 106), (118, 112), (104, 146))]
    else: # rice, meat, salad, white sauce, a line of red
        m = '#c98a3c' if has('CHICKEN') else '#7a4220' if has('LAMB') else '#9a4f1e' if has('FALAFEL') else '#a8602a'; d.ellipse([4, 12, 198, 194], fill='#f6f4ec'); d.ellipse([14, 22, 188, 184], fill='#e6c25a'); [d.line([(x, y), (x + U(-6, 6), y + U(-5, 5))], fill=r.choice(['#f4dc8c', '#d8ac3e', '#efe0a8']), width=4) for x, y in ((100 + math.cos(a) * u, 103 + math.sin(a) * u * .93) for a, u in ((U(0, 6.28), 82 * U(0, 1) ** .5) for _ in range(330)))]
        for _ in range(90 if not has('FALAFEL') else 26):
            a, u = U(1.7, 4.6), 76 * U(.05, 1) ** .5; k = r.random(); c = m if not has('MIX') or k < .5 else '#6e3a1c'; q = 11 if not has('FALAFEL') else 17; _blob(d, 100 + math.cos(a) * u, 103 + math.sin(a) * u * .9, q * U(.7, 1.3), q * .62 * U(.7, 1.2) if not has('FALAFEL') else q * .9, c, r, U(.8, 1.2))
        for _ in range(60): a, u = U(-1.15, 1.1), 78 * U(.35, 1) ** .5; d.line([(100 + math.cos(a) * u, 103 + math.sin(a) * u * .9), (100 + math.cos(a) * u + U(-16, 16), 103 + math.sin(a) * u * .9 + U(-12, 12))], fill=r.choice(['#5f9a3a', '#8fc25a', '#4a7f2c', '#cfe3a0', '#d8402a']), width=6)
        for c, v, o in (('#fbf9f2', 8, 0), ('#c21a12', 4, 7)): d.line([(34 + q * 2.7 + 5 * math.sin(q * .37 + i), 104 + o + 44 * math.sin(q * .56 + i * 1.3 + o * .06) * (1 - .55 * abs(q / 24 - 1))) for q in range(49)], fill=c, width=v, joint='curve')
    return im.filter(ImageFilter.GaussianBlur(1.3)).resize((max(1, int(W)), max(1, int(H))), Image.LANCZOS)
COST = {'CHICKEN OVER RICE': 8, 'LAMB OVER RICE': 9, 'MIX PLATTER': 10, 'GYRO': 7, 'FALAFEL': 6, 'FISH & FRIES': 9, 'PHILLY': 8, 'HOT DOG': 3, 'SAUSAGE': 5, 'KNISH': 4, 'PRETZEL': 4, 'SHISH KEBAB': 7, 'EGG & CHEESE': 4, 'BAGEL': 2, 'DONUT': 2, 'ICED COFFEE': 3, 'PEANUTS': 4, 'CASHEWS': 6, 'ALMONDS': 6, 'PECANS': 6}
def menu(W, H, title='HALAL FOOD', items=('CHICKEN OVER RICE', 'LAMB GYRO', 'FALAFEL', 'MIX PLATTER', 'HOT DOG', 'PRETZEL'), back='#c8141b', ink='#ffd61f', pics=6, seed=0, prices=True):
    """Board of a cart: a big word, below it photos side by side with their names and prices, as many as fit."""
    im, d, w, h = canvas(W, H, back, 3); d.rectangle([0, 0, w, h * .025], fill=ink); top = .37 if pics else .62; dark = tuple(int(int(back[j:j + 2], 16) * .35) for j in (1, 3, 5)); fit(d, title, w / 2 + h * .012, h * top * .56 + h * .016, w * .93, h * top * .98, 'anton', dark); fit(d, title, w / 2, h * top * .56, w * .93, h * top * .98, 'anton', ink)
    if pics:
        q = w / pics; y0, y1 = h * .39, h * .975; g = h * .012
        for i in range(pics):
            n = items[i % len(items)]; x0, x1 = q * i + g, q * (i + 1) - g; s = max(x1 - x0, y1 - y0); a = dish(s, s, i + seed, n); u, v = (s - (x1 - x0)) / 2, (s - (y1 - y0)) / 2; im.paste(a.crop((int(u), int(v), int(u + x1 - x0), int(v + y1 - y0))), (int(x0), int(y0))); d.rectangle([x0, y1 - h * .125, x1, y1], fill=dark); fit(d, n, (x0 + x1) / 2, y1 - h * .062, (x1 - x0) * .94, h * .11, 'roadb', '#ffffff')
            if prices: cx, cy, R = x1 - h * .085, y0 + h * .09, h * .088; d.polygon([(cx + math.cos(k * pi_ / 9) * R * (1 if k % 2 else .78), cy + math.sin(k * pi_ / 9) * R * (1 if k % 2 else .78)) for k in range(18)], fill='#ffe11f'); fit(d, f'${COST.get(n, 7)}', cx, cy, R * 1.5, R * 1.05, 'anton', '#c3121a')
    else: fit(d, '  '.join(items), w / 2, h * .78, w * .92, h * .22, 'roadb', '#ffffff')
    return done(im, W, H)
def fruit(W, H, i=0, n=None):
    """A crate of fruit from above, heaped. 0 oranges 1 apples 2 bananas 3 grapes 4 lemons 5 avocados 6 berries 7 mangoes 8 green apples 9 plums"""
    P = [('#e8811a', 1), ('#b3201f', 1), ('#e8c22a', 0), ('#5a2a5a', .42), ('#ecd23a', .8), ('#3a4a26', 1), ('#a8182a', .5), ('#d89a2a', 1.15), ('#8fb83a', 1), ('#3a2048', .8)][i % 10]; r = random.Random(i * 5 + 1); im, d, w, h = canvas(W, H, '#1c1812'); s = max(w, h) / 13 * (P[1] or 1); c = np.array([int(P[0][j:j + 2], 16) for j in (1, 3, 5)], float); f = lambda k: tuple(int(max(0, min(255, v))) for v in c * k + (12 if k > 1 else 0))
    if i % 10 == 2:
        for _ in range(26):
            x, y, a = r.uniform(0, w), r.uniform(0, h), r.uniform(-.5, .5)
            for j in range(5): q = s * 2.6; o = j * s * .62; pts = [(x + o * math.cos(a + 1.57) + q * t * math.cos(a), y + o * math.sin(a + 1.57) + q * t * math.sin(a) + s * .8 * t * t) for t in np.linspace(-1, 1, 9)]; d.line(pts, fill=f(.62), width=int(s * .74)); d.line([(u, v - s * .06) for u, v in pts], fill=f(1.0), width=int(s * .5)); d.line([(u, v - s * .16) for u, v in pts], fill=f(1.12), width=int(s * .16)); d.ellipse([pts[-1][0] - s * .15, pts[-1][1] - s * .15, pts[-1][0] + s * .15, pts[-1][1] + s * .15], fill='#3a2c14')
        return done(im, W, H)
    for y in np.arange(-s, h + s, s * 1.05 if P[1] > .6 else s * .8):
        for x in np.arange(-s + (int(y / s) % 2) * s * .9, w + s, s * 1.85):
            X, Y, k = x + r.uniform(-.25, .25) * s, y + r.uniform(-.25, .25) * s, r.uniform(.84, 1.1); d.ellipse([X - s, Y - s * .9, X + s, Y + s], fill=f(.34 * k)); d.ellipse([X - s * .95, Y - s * .95, X + s * .93, Y + s * .84], fill=f(.72 * k)); d.ellipse([X - s * .82, Y - s * .88, X + s * .66, Y + s * .56], fill=f(.95 * k)); d.ellipse([X - s * .55, Y - s * .66, X - s * .02, Y - s * .2], fill=f(1.22 * k))
            if i % 10 in (1, 8) and r.random() < .5: d.line([(X, Y - s * .3), (X + s * .1, Y - s * .7)], fill='#3a2814', width=max(1, int(s * .1)))
    return done(im.filter(ImageFilter.GaussianBlur(max(.5, s * .05))), W, H)
def price(W, H, word, much, back='#f4d02a'):
    im, d, w, h = canvas(W, H, back); fit(d, word, w / 2, h * .27, w * .9, h * .34, 'pop', '#141414'); fit(d, much, w / 2, h * .68, w * .92, h * .56, 'anton', '#c8161a'); return done(im, W, H)
def chalk(W, H, i=0):
    """Board with chalk on it."""
    im, d, w, h = canvas(W, H, '#22262a'); r = random.Random(i); T = [('coffee', 'is always', 'a good idea', 'latte 5  drip 3', 'bagels all day'), ('TODAY', 'lentil soup', 'grilled cheese', '+ pickle', '$ 11'), ('Happy', 'Holidays', 'mulled wine', 'by the glass', '4 - 7 pm')][i % 3]; C = ['#f2efe6', '#f4d36a', '#f2a8a0', '#a8d8c0', '#f2efe6']
    for j, s in enumerate(T): fit(d, s, w / 2, h * (.17 + .165 * j), w * .82, h * (.19 if j < 2 else .12), ['pac', 'bung', 'pac'][i % 3] if j < 2 else 'pop', C[(j + i) % 5])
    a = np.asarray(im, np.float32); g = np.random.default_rng(i).random(a.shape[:2])[..., None]; a = a * (.62 + .55 * g) * (a > 60) + a * (a <= 60) + 14 * g; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); return done(im, W, H)
# ---------------------------------------------------------------- leaves
def leafage(W, H, seed=0, n=420, size=.05, cols=('#2c4a22', '#3c5c2a', '#1e3618', '#4a6a34'), needle=False, back=None, thin=0):
    """Small leaves or needles, with holes between them (RGBA)."""
    r = random.Random(seed); k = 2; im = Image.new('RGBA', (int(W * k), int(H * k)), (0, 0, 0, 0) if back is None else tuple(int(back[j:j + 2], 16) for j in (1, 3, 5)) + (255,)); d = ImageDraw.Draw(im); w, h = im.size; s = min(w, h) * size
    for i in range(n):
        x, y, a = r.uniform(s, w - s), r.uniform(s, h - s), r.uniform(0, tau); q = .45 + .75 * i / n * r.uniform(.8, 1.1); c = r.choice(cols); c = tuple(min(255, int(int(c[j:j + 2], 16) * q)) for j in (1, 3, 5)) + (255,)
        if thin and math.hypot(x / w - .5, y / h - .5) > .5 - thin * r.random(): continue
        if needle: d.line([(x, y), (x + s * 1.6 * math.cos(a), y + s * 1.6 * math.sin(a))], fill=c, width=max(1, int(s * .16)))
        else: p = [(x + s * u * math.cos(a) - s * v * math.sin(a), y + s * u * math.sin(a) + s * v * math.cos(a)) for u, v in ((-1, 0), (-.4, .42), (.4, .36), (1, 0), (.4, -.36), (-.4, -.42))]; d.polygon(p, fill=c); d.line([p[0], p[3]], fill=tuple(min(255, int(v * 1.3)) for v in c[:3]) + (255,), width=max(1, int(s * .08)))
    return im.resize((int(W), int(H)), Image.LANCZOS)
tau = 2 * math.pi
def fallen(W, H, seed=0, n=60, size=.09):
    """Dry leaves lying about (RGBA): ginkgo, plane, oak, pear."""
    r = random.Random(seed); k = 3; im = Image.new('RGBA', (int(W * k), int(H * k)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); w, h = im.size; s0 = min(w, h) * size; C = ['#7a5426', '#8a6a34', '#5a3a1e', '#a07a38', '#6a4a2a', '#94622a', '#4a3420', '#b08c3e']
    for i in range(n):
        x, y, a, s = r.gauss(.5, .20) * w, r.gauss(.5, .19) * h, r.uniform(0, tau), s0 * r.uniform(.6, 1.25); c0 = r.choice(C); q = r.uniform(.6, 1.1); c = tuple(int(int(c0[j:j + 2], 16) * q) for j in (1, 3, 5)); kind = r.random()
        if not (s < x < w - s and s < y < h - s): continue
        if kind < .4: p = [(r2 * math.cos(b), r2 * math.sin(b)) for b, r2 in ((b, s * (1 if j % 2 == 0 else .55) * r.uniform(.85, 1.1)) for j, b in enumerate(np.linspace(-2.5, 2.5, 9)))] + [(-s * .4, 0)]
        elif kind < .7: p = [(s * u, s * v) for u, v in ((-1, 0), (-.5, .4), (.1, .5), (.7, .3), (1.05, 0), (.7, -.3), (.1, -.5), (-.5, -.4))]
        else: p = [(s * math.cos(b) * .9, s * math.sin(b) * .9) for b in np.linspace(-1.2, 1.2, 7)] + [(-s * .5, 0)]
        P = [(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a)) for u, v in p]; d.polygon([(u + s * .08, v + s * .12) for u, v in P], fill=(18, 14, 10, 150)); d.polygon(P, fill=c + (255,)); d.line([(x - s * 1.3 * math.cos(a), y - s * 1.3 * math.sin(a)), (x + s * .8 * math.cos(a), y + s * .8 * math.sin(a))], fill=tuple(int(v * .6) for v in c) + (255,), width=max(1, int(s * .07)))
    return im.resize((int(W), int(H)), Image.LANCZOS)
def scatter(W, H, seed=0, n=16):
    """What lies in a gutter, from above (RGBA): receipts, wrappers, lids, butts, a glove, a flat cup, straws."""
    r = random.Random(seed + 70); k = 3; im = Image.new('RGBA', (int(W * k), int(H * k)), (0, 0, 0, 0)); w, h = im.size; m = w / 1.5
    for i in range(n):
        q = r.random(); L = Image.new('RGBA', (int(m * .34),) * 2, (0, 0, 0, 0)); d = ImageDraw.Draw(L); c = L.width / 2; s = m * r.uniform(.02, .06); cm = m * .01
        if q < .22: a = m * r.uniform(.03, .05), m * r.uniform(.05, .11); P = [(c - a[0] / 2, c - a[1] / 2), (c + a[0] / 2, c - a[1] / 2 + cm * r.uniform(-1, 1)), (c + a[0] / 2, c + a[1] / 2), (c - a[0] / 2, c + a[1] / 2 + cm * r.uniform(-1, 1))]; col = r.choice(['#e9e6dc', '#dcd6c6', '#f0ede4']); d.polygon([(x + cm * .5, y + cm * .6) for x, y in P], fill=(15, 13, 11, 130)); d.polygon(P, fill=col); [d.line([(c - a[0] * .36, y), (c + a[0] * r.uniform(0, .36), y)], fill=(90, 88, 84, 255), width=max(1, int(cm * .25))) for y in np.arange(c - a[1] * .4, c + a[1] * .4, cm * .9)]
        elif q < .45: a, b = m * r.uniform(.025, .045), m * r.uniform(.06, .13); P = [(c + a * (1 + .3 * r.uniform(-1, 1)) * x, c + b * (1 + .2 * r.uniform(-1, 1)) * y) for x, y in ((-.5, -.5), (0, -.44), (.5, -.5), (.44, 0), (.5, .5), (0, .46), (-.5, .5), (-.46, 0))]; col = r.choice(INK[2:]); d.polygon([(x + cm * .5, y + cm * .6) for x, y in P], fill=(15, 13, 11, 130)); d.polygon(P, fill=col); d.line([P[0], P[3], P[6]], fill='#ffffff', width=max(1, int(cm * .3))); d.ellipse([c - a * .3, c - a * .3, c + a * .3, c + a * .3], fill='#f4f2ea')
        elif q < .60: R = m * r.uniform(.012, .042); d.ellipse([c - R + cm * .4, c - R + cm * .5, c + R + cm * .4, c + R + cm * .5], fill=(15, 13, 11, 140)); col = r.choice(['#1b1b1c', '#e8e6df', '#c8232c', '#c9c9c4']); d.ellipse([c - R, c - R, c + R, c + R], fill=col); d.ellipse([c - R * .7, c - R * .7, c + R * .7, c + R * .7], outline='#8a8a86', width=max(1, int(cm * .3)))
        elif q < .86: b = cm * r.uniform(1.4, 2.6); d.line([(c - b, c + cm * .25), (c + b, c + cm * .25)], fill=(15, 13, 11, 130), width=int(cm * .85)); d.line([(c - b, c), (c + b, c)], fill='#e8e2d2', width=int(cm * .8)); d.line([(c - b, c), (c - b * .3, c)], fill='#c88a4a', width=int(cm * .8))
        elif q < .92: d.line([(c - m * .09, c), (c, c + cm), (c + m * .1, c - cm)], fill=r.choice(['#f4f2ec', '#d8402f', '#3a7ab8']), width=int(cm * .7))
        elif q < .97: d.rounded_rectangle([c - m * .035, c - m * .03, c + m * .035, c + m * .06], m * .02, fill='#1c1d20'); [d.rounded_rectangle([c + x * m, c - m * (.10 - abs(j - 1.6) * .012), c + (x + .016) * m, c], m * .008, fill='#1c1d20') for j, x in enumerate((-.036, -.018, 0, .019))]; d.rounded_rectangle([c + m * .03, c + m * .0, c + m * .075, c + m * .018], m * .008, fill='#1c1d20')
        else: P = [(c - s, c - s * 1.8), (c + s, c - s * 1.5), (c + s * .7, c + s * 1.7), (c - s * .6, c + s * 1.6)]; d.polygon(P, fill='#f3f1ea'); d.polygon([(c - s * .9, c - s * .8), (c + s * .9, c - s * .7), (c + s * .8, c + s * .7), (c - s * .75, c + s * .6)], fill='#2f7d4a')
        L = L.rotate(r.uniform(0, 360), Image.BICUBIC); x, y = r.uniform(.02, .98) * w - c, (.5 + r.gauss(0, .22)) * h - c; x, y = min(max(0, x), w - L.width), min(max(0, y), max(0, h - L.height)); im.alpha_composite(L, (int(x), int(y)))
    return im.resize((int(W), int(H)), Image.LANCZOS)
