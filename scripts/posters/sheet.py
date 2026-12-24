# Puts the pictures of scenes.py and their lettering side by side into one big sheet. The lettering goes into the alpha channel: on the screens it stands still while the picture behind it moves.
#   FONTS=folder of ttf files python scripts/posters/sheet.py PICTURES OUT      then pack OUT/posters.high.png and posters.low.png (see the end). Prints the table for src/walk/posters.js.
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
FONTS = os.environ.get('FONTS', '.cache/posters/fonts'); IN, OUT = sys.argv[1], sys.argv[2]; C, COLS, ROWS = 512, 16, 8; SHAPE = {'S': (1, 1), 'H': (2, 1), 'V': (1, 2), 'W': (4, 1)}
FB = {'anton': 'anton-400', 'bebas': 'bebas-neue-400', 'play': 'playfair-display-700', 'playb': 'playfair-display-900', 'mont': 'montserrat-500', 'montb': 'montserrat-900', 'montl': 'montserrat-300', 'pop': 'poppins-500', 'popb': 'poppins-800', 'abril': 'abril-fatface-400', 'arch': 'archivo-black-400', 'dm': 'dm-serif-display-400', 'osw': 'oswald-500', 'grot': 'space-grotesk-700', 'pac': 'pacifico-400', 'right': 'righteous-400', 'mono': 'monoton-400', 'corm': 'cormorant-garamond-500', 'bung': 'bungee-400', 'out': 'outfit-800', 'outl': 'outfit-300', 'vt': 'vt323-400', 'syne': 'syne-800'}
# name.shape: colour of the lettering, how the picture moves (posters.js), words: (text, font, size, x, y, side it is set from l m r, space between letters). 512 units to a cell.
P = {
 'meridian.W': ('#ffffff', 5, [('MERIDIAN ONE', 'outl', 100, 70, 150, 'l', 9), ('All electric. All yours.', 'outl', 48, 74, 238, 'l', 1)]),
 'starfall.W': ('#fff2c4', 1, [('STARFALL', 'mono', 190, 60, 250, 'l', 6), ('ONLY IN CINEMAS', 'osw', 46, 1990, 90, 'r', 10)]),
 'halcyon.W': ('#ffffff', 2, [('Halcyon', 'pac', 170, 1010, 170, 'm', 0), ('ISLANDS    DIRECT FROM NEW YORK', 'mont', 38, 1010, 452, 'm', 8)]),
 'flow.W': ('#ffffff', 3, [('see it move', 'syne', 210, 1024, 250, 'm', -4)]),
 'noctis.V': ('#ffd9a0', 1, [('NOCTIS', 'corm', 128, 256, 180, 'm', 16), ('eau de parfum', 'corm', 46, 256, 268, 'm', 4)]),
 'pomo.V': ('#ffffff', 1, [('POMO', 'anton', 218, 256, 180, 'm', 4), ('THE TOMATO SODA', 'osw', 46, 256, 330, 'm', 8)]),
 'juniper.V': ('#ffffff', 1, [('Juniper', 'abril', 122, 256, 120, 'm', 0), ('BITTER LEMON. NO SUGAR.', 'osw', 34, 256, 960, 'm', 6)]),
 'terrane.V': ('#f2dcb8', 1, [('TERRANE', 'corm', 104, 256, 118, 'm', 14), ('made to be handed down', 'corm', 42, 256, 930, 'm', 2)]),
 'bloomwell.V': ('#ffffff', 1, [('Bloom', 'playb', 132, 256, 100, 'm', -2), ('well', 'playb', 132, 256, 214, 'm', -2)]),
 'scoop.V': ('#ffffff', 1, [('SCOOP', 'bung', 118, 256, 118, 'm', 0), ('CITY', 'bung', 118, 256, 228, 'm', 0), ('three flavours an hour, all summer', 'pop', 26, 256, 968, 'm', 0)]),
 'starfall.V': ('#fff2c4', 1, [('STAR', 'mono', 150, 256, 660, 'm', 2), ('FALL', 'mono', 150, 256, 800, 'm', 2), ('ONLY IN CINEMAS', 'osw', 38, 256, 930, 'm', 9)]),
 'hudson.V': ('#ffffff', 3, [('hudson', 'out', 126, 256, 190, 'm', -4), ('the bank by the river', 'outl', 42, 256, 290, 'm', 0), ('Member of nothing. Owned by you.', 'outl', 27, 256, 950, 'm', 0)]),
 'fern.V': ('#24483a', 1, [('fern & co', 'dm', 118, 256, 170, 'm', 0), ('flowers, delivered by noon', 'mont', 30, 256, 930, 'm', 0)]),
 'noodle.V': ('#ffffff', 1, [('NOODLE', 'bebas', 190, 256, 770, 'm', 6), ('MOON', 'bebas', 190, 256, 916, 'm', 6)]),
 'nightshift.V': ('#ffffff', 1, [('NIGHT', 'anton', 172, 256, 640, 'm', 4), ('SHIFT', 'anton', 172, 256, 812, 'm', 4), ('A NEW SERIES. EVERY SUNDAY.', 'osw', 30, 256, 960, 'm', 4)]),
 'wildtrack.V': ('#fff4dc', 1, [('WILD', 'right', 150, 256, 130, 'm', 2), ('TRACK', 'right', 128, 256, 262, 'm', 2), ('boots for every weather', 'pop', 32, 256, 950, 'm', 0)]),
 'dances.V': ('#ffffff', 3, [('CITY', 'play', 150, 256, 110, 'm', 4), ('DANCES', 'play', 118, 256, 232, 'm', 4), ('the winter season', 'corm', 44, 256, 960, 'm', 2)]),
 'ferry.V': ('#ffe8bc', 2, [('The Last', 'dm', 100, 256, 120, 'm', 0), ('Ferry', 'dm', 156, 256, 238, 'm', 0), ('A NEW PLAY', 'osw', 36, 256, 965, 'm', 12)]),
 'oka.V': ('#1a2350', 1, [('oka', 'syne', 230, 256, 170, 'm', -6), ('look up', 'pop', 46, 256, 950, 'm', 0)]),
 'orle.V': ('#ffffff', 1, [('MAISON ORLE', 'corm', 74, 256, 90, 'm', 6), ('AUTUMN  WINTER', 'mont', 26, 256, 965, 'm', 9)]),
 'harbor.V': ('#ffffff', 2, [('The Glass', 'play', 92, 256, 110, 'm', 0), ('Harbor', 'play', 128, 256, 222, 'm', 0), ('ON STAGE NOW', 'osw', 38, 256, 966, 'm', 10)]),
 'zest.V': ('#ffffff', 1, [('ZEST', 'anton', 232, 256, 150, 'm', 6), ('ORANGE, AWAKE', 'osw', 48, 256, 944, 'm', 7)]),
 'bloomwell.H': ('#ffffff', 1, [('Bloomwell', 'playb', 100, 700, 70, 'm', -2)]),
 'overtone.H': ('#ffffff', 1, [('OVERTONE', 'montb', 74, 800, 230, 'm', 0), ('hear the room, not the street', 'mont', 25, 800, 296, 'm', 0)]),
 'larkspur.H': ('#1d1f4a', 1, [('larkspur', 'out', 104, 800, 220, 'm', -3), ('the phone that puts itself away', 'outl', 29, 800, 300, 'm', 0)]),
 'pip.H': ('#7a1640', 1, [('Pip & Crumb', 'pac', 96, 700, 96, 'm', 0)]),
 'cacao.H': ('#ffdcae', 1, [('Cacao', 'abril', 110, 800, 130, 'm', 0), ('No. 7', 'abril', 78, 800, 226, 'm', 0), ('dark, salted, slow', 'corm', 40, 800, 452, 'm', 2)]),
 'meridian.H': ('#ffffff', 5, [('MERIDIAN ONE', 'outl', 62, 990, 84, 'r', 6), ('All electric. All yours.', 'outl', 30, 990, 140, 'r', 0)]),
 'queens.H': ('#ffffff', 4, [('Midnight in Queens', 'dm', 104, 512, 74, 'm', 0), ('A NEW MUSICAL', 'osw', 38, 512, 466, 'm', 14)]),
 'kite.H': ('#0b4a58', 1, [('KITE AIR', 'montb', 92, 780, 96, 'm', 2), ('anywhere from $89', 'mont', 34, 780, 168, 'm', 0)]),
 'wren.H': ('#ffffff', 1, [('WREN', 'arch', 118, 830, 150, 'm', 0), ('the e-bike that folds', 'pop', 25, 840, 236, 'm', 0)]),
 'nightshift.H': ('#ffffff', 1, [('NIGHT', 'anton', 150, 790, 170, 'm', 4), ('SHIFT', 'anton', 150, 790, 330, 'm', 4), ('A NEW SERIES. EVERY SUNDAY.', 'osw', 27, 790, 446, 'm', 4)]),
 'paper.H': ('#ffffff', 1, [('PAPER', 'bung', 78, 850, 196, 'm', 0), ('PLANET', 'bung', 78, 850, 276, 'm', 0), ('FOR SMALL ASTRONAUTS', 'osw', 26, 850, 344, 'm', 5)]),
 'copper.H': ('#ffffff', 1, [('Copper', 'dm', 118, 230, 170, 'm', 0), ('& Kin', 'dm', 118, 230, 276, 'm', 0), ('denim, made slowly', 'corm', 40, 230, 372, 'm', 1)]),
 'golong.H': ('#101820', 1, [('GO', 'anton', 128, 36, 92, 'l', 3), ('LONG', 'anton', 128, 36, 216, 'l', 3)]),
 'oka.H': ('#1a2350', 1, [('oka', 'syne', 210, 800, 190, 'm', -6), ('eyewear for tall cities', 'pop', 32, 800, 318, 'm', 0)]),
 'pizza.H': ('#fff4d8', 1, [('BIG', 'anton', 196, 770, 150, 'm', 4), ('SLICE', 'anton', 196, 770, 344, 'm', 4), ('OPEN TILL FOUR', 'osw', 36, 770, 470, 'm', 8)]),
 'halcyon.H': ('#ffffff', 2, [('Halcyon', 'pac', 112, 450, 96, 'm', 0), ('ISLANDS', 'mont', 30, 450, 186, 'm', 22)]),
 'pomo.H': ('#ffffff', 1, [('POMO', 'anton', 178, 812, 170, 'm', 4), ('THE TOMATO SODA', 'osw', 40, 812, 292, 'm', 8)]),
 'wildtrack.H': ('#fff4dc', 1, [('WILDTRACK', 'right', 84, 740, 90, 'm', 4), ('boots for every weather', 'pop', 28, 740, 160, 'm', 0)]),
 'noctis.S': ('#ffd9a0', 1, [('NOCTIS', 'corm', 92, 256, 66, 'm', 14), ('eau de parfum', 'corm', 38, 256, 470, 'm', 4)]),
 'pomo.S': ('#ffffff', 1, [('POMO', 'anton', 136, 256, 84, 'm', 4)]),
 'terrane.S': ('#f2dcb8', 1, [('TERRANE', 'corm', 64, 256, 474, 'm', 14)]),
 'overtone.S': ('#ffffff', 1, [('OVERTONE', 'montb', 72, 256, 452, 'm', 0)]),
 'larkspur.S': ('#1d1f4a', 1, [('larkspur', 'out', 92, 256, 446, 'm', -3)]),
 'scoop.S': ('#ffffff', 1, [('SCOOP CITY', 'bung', 66, 256, 56, 'm', 0)]),
 'pip.S': ('#7a1640', 1, [('Pip & Crumb', 'pac', 80, 256, 76, 'm', 0)]),
 'cacao.S': ('#ffdcae', 1, [('Cacao No. 7', 'abril', 74, 256, 66, 'm', 0), ('dark, salted, slow', 'corm', 36, 256, 474, 'm', 2)]),
 'starfall.S': ('#fff2c4', 1, [('STARFALL', 'mono', 84, 256, 400, 'm', 2), ('ONLY IN CINEMAS', 'osw', 28, 256, 474, 'm', 8)]),
 'queens.S': ('#ffffff', 4, [('Midnight', 'dm', 92, 256, 60, 'm', 0), ('in Queens', 'dm', 60, 256, 130, 'm', 0), ('A NEW MUSICAL', 'osw', 30, 256, 484, 'm', 10)]),
 'kite.S': ('#0b4a58', 1, [('KITE AIR', 'montb', 82, 256, 74, 'm', 2), ('anywhere from $89', 'mont', 30, 256, 466, 'm', 0)]),
 'orbitel.S': ('#ffffff', 1, [('ORBITEL', 'grot', 88, 256, 62, 'm', 0), ('signal everywhere', 'pop', 30, 256, 474, 'm', 0)]),
 'louder.S': ('#ffffff', 4, [('LOUDER', 'montb', 100, 256, 440, 'm', 0), ('THE NEW ALBUM', 'osw', 28, 256, 494, 'm', 9)]),
 'hudson.S': ('#ffffff', 3, [('hudson', 'out', 110, 256, 100, 'm', -4), ('the bank by the river', 'outl', 34, 256, 440, 'm', 0)]),
 'fern.S': ('#24483a', 1, [('fern & co', 'dm', 88, 256, 70, 'm', 0), ('flowers, delivered by noon', 'mont', 25, 256, 474, 'm', 0)]),
 'pizza.S': ('#fff4d8', 1, [('BIG SLICE', 'anton', 92, 256, 62, 'm', 3), ('OPEN TILL FOUR', 'osw', 34, 256, 480, 'm', 7)]),
 'noodle.S': ('#ffffff', 1, [('NOODLE MOON', 'bebas', 104, 256, 456, 'm', 3)]),
 'salt.S': ('#ffffff', 2, [('SALT', 'syne', 134, 310, 330, 'm', -2), ('swim', 'pac', 58, 410, 440, 'm', 0)]),
 'wren.S': ('#ffffff', 1, [('WREN', 'arch', 106, 256, 76, 'm', 0), ('the e-bike that folds', 'pop', 30, 256, 468, 'm', 0)]),
 'harbor.S': ('#ffffff', 2, [('The Glass Harbor', 'play', 58, 256, 56, 'm', 0), ('ON STAGE NOW', 'osw', 30, 256, 484, 'm', 10)]),
 'zest.S': ('#ffffff', 1, [('ZEST', 'anton', 128, 256, 430, 'm', 5)]),
 'golong.S': ('#101820', 1, [('GO LONG', 'anton', 112, 256, 76, 'm', 3)]),
 'paper.S': ('#ffffff', 1, [('PAPER PLANET', 'bung', 52, 256, 452, 'm', 0)]),
 'bloomwell.S': ('#ffffff', 1, [('Bloomwell', 'playb', 80, 256, 448, 'm', -2)]),
}
NEWS = [('#ff8a1a', 'vt', ['CITY FERRY ADDS NIGHT BOATS ON THE EAST RIVER', 'SNOW BY THURSDAY, THEN SUN', 'THE BALL GETS A NEW COAT OF LIGHT', 'HAWK SEEN ON A LAMP POST AT 45 ST']), ('#ff3a2a', 'osw', ['MERIDIAN 214.60 +2.1%', 'ORBITEL 88.12 +0.4%', 'HUDSON BANK 41.07 -0.6%', 'POMO 19.85 +3.2%', 'KITE AIR 12.40 +0.9%', 'NOCTIS 130.02 +0.2%', 'COPPER & KIN 27.44 +1.7%', 'OKA 54.90 +4.0%']), ('#ffffff', 'grot', ['WELCOME TO TIMES SQUARE', 'CROSS AT THE LIGHTS', 'TICKETS FOR TONIGHT AT THE RED STEPS', 'BROADWAY IS OPEN', 'MIND THE CYCLISTS', 'LOOK UP']), ('#5ad8ff', 'vt', ['36 F  CLOUDS LATER', 'N Q R W 1 2 3 7 S  GOOD SERVICE', 'CURTAIN UP AT 7:00 AND 8:00', 'SUNSET 4:31 PM', 'HIGH TIDE AT THE BATTERY 9:12 PM', 'ICE RINK OPEN TILL MIDNIGHT'])]
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); fonts = {}
def font(n, s): return fonts.setdefault((n, s), ImageFont.truetype(f'{FONTS}/{FB[n]}.ttf', s))
def words(g, W, t, f, s, x, y, side, sp, k=2):
    """One line, letter by letter where they are spaced; y is the middle of a capital. W: width of the picture: what would come closer to its edge than a twentieth is set smaller."""
    has = (2 * min(x, W - x) if side == 'm' else W - x if side == 'l' else x) - W * (.10 if side == 'm' else .05); l = font(f, round(s * k)).getlength(t) / k + sp * (len(t) - 1); q = min(1, has / l); s *= q; sp *= q
    F = font(f, round(s * k)); cap = F.getbbox('H'); w = F.getlength(t) + sp * k * (len(t) - 1); X = x * k - (w / 2 if side == 'm' else w if side == 'r' else 0); Y = y * k - (cap[1] + cap[3]) / 2
    if not sp: g.text((X, Y), t, fill=255, font=F); return w / k
    for i, c in enumerate(t): g.text((X + F.getlength(t[:i + 1]) - F.getlength(c) + i * sp * k, Y), c, fill=255, font=F)
    return w / k
def grade(a):
    """As a LED wall shows it: full colours, black that is black, nothing grey."""
    a = np.asarray(a, 'f') / 255; lo, hi = np.percentile(a.max(2), 1), np.percentile(a.max(2), 99.3); a = np.clip((a - lo * .75) / max(.25, hi - lo * .75), 0, 1); y = (a * (.3, .59, .11)).sum(2, keepdims=True); a = np.clip(y + (a - y) * 1.05, 0, 1); a = a * a * (3 - 2 * a) * .15 + a * .85; return Image.fromarray((a * 255).astype('uint8'))
sheet = np.zeros((ROWS * C, COLS * C, 4), 'uint8'); free = np.ones((ROWS - 1, COLS), bool); rows = []; free_w = [k for k in P if k.endswith('.W')]; order = {'V': 0, 'H': 1, 'S': 2, 'W': 3}
def room(w, h, y0=0):
    for y in range(y0, ROWS - 1 - h + 1):
        for x in range(COLS - w + 1):
            if free[y:y + h, x:x + w].all(): free[y:y + h, x:x + w] = False; return x, y
    raise SystemExit('the sheet is full')
for key in sorted(P, key=lambda k: order[k[-1]]):
    col, move, T = P[key]; name, s = key.split('.'); w, h = SHAPE[s]; x, y = room(w, h, 6 if s == 'W' else 0); f = f'{IN}/{key}.png'
    if not os.path.exists(f): print('missing', key, file=sys.stderr); f = None
    im = grade(Image.open(f).convert('RGB').resize((w * C, h * C), Image.LANCZOS)) if f else Image.new('RGB', (w * C, h * C), '#345'); m = Image.new('L', (w * C * 2, h * C * 2), 0); g = ImageDraw.Draw(m)
    for t in T:
        words(g, w * C, *t)
    m = m.resize((w * C, h * C), Image.LANCZOS); a = np.asarray(im, 'f'); k = np.asarray(m, 'f')[..., None] / 255
    d = hexc(col); lum = .3 * d[0] + .59 * d[1] + .11 * d[2]; soft = np.asarray(m.filter(ImageFilter.GaussianBlur(26)), 'f')[..., None] / 255; a = np.clip(a * (1 - .42 * np.clip(soft * 1.6, 0, 1)) if lum > 140 else a + (255 - a) * .34 * np.clip(soft * 1.6, 0, 1), 0, 255) # a breath of shade behind light words, of light behind dark ones
    sheet[y * C:(y + h) * C, x * C:(x + w) * C, :3] = a; sheet[y * C:(y + h) * C, x * C:(x + w) * C, 3] = k[..., 0] * 255; full = a * (1 - k) + np.array(d) * k; lin = ((full / 255) ** 2.2).mean((0, 1)) ** (1 / 2.2) * 255; rows.append((s, name, '#%02x%02x%02x' % tuple(int(v) for v in lin), col, move, x, y))
H = C // len(NEWS)
for i, (col, f, L) in enumerate(NEWS):
    m = Image.new('L', (COLS * C, H), 0); g = ImageDraw.Draw(m); F = font(f, 104 if f == 'vt' else 84); t = [q for q in L]; tot = sum(F.getlength(q) for q in t); n = 1
    while (tot * (n + 1)) + (n + 1) * len(t) * 110 < COLS * C: n += 1
    t = t * n; gap = (COLS * C - sum(F.getlength(q) for q in t)) / len(t); x = gap / 2; cap = F.getbbox('H')
    for q in t: g.text((x, H / 2 - (cap[1] + cap[3]) / 2), q, fill=255, font=F); x += F.getlength(q) + gap; g.ellipse((x - gap / 2 - 9, H / 2 - 9, x - gap / 2 + 9, H / 2 + 9), fill=255)
    k = np.asarray(m, 'f')[..., None] / 255; sheet[(ROWS - 1) * C + i * H:(ROWS - 1) * C + (i + 1) * H, :, :3] = np.array(hexc(col)) * k + np.array([9, 9, 13]) * (1 - k); sheet[(ROWS - 1) * C + i * H:(ROWS - 1) * C + (i + 1) * H, :, 3] = 0
os.makedirs(OUT, exist_ok=True); im = Image.fromarray(sheet, 'RGBA'); im.save(f'{OUT}/posters.high.png', compress_level=1)
low = np.dstack([np.asarray(Image.fromarray(sheet[..., i]).resize((COLS * C // 2, ROWS * C // 2), Image.LANCZOS)) for i in range(4)]); Image.fromarray(low, 'RGBA').save(f'{OUT}/posters.low.png', compress_level=1)
A = np.asarray(sheet, 'f'); k = A[..., 3:] / 255; cols = np.zeros_like(A[..., :3])
for s, name, mean, col, move, x, y in rows: w, h = SHAPE[s]; cols[y * C:(y + h) * C, x * C:(x + w) * C] = hexc(col)
Image.fromarray((A[..., :3] * (1 - k) + cols * k).astype('uint8')).resize((COLS * 160, ROWS * 160), Image.LANCZOS).save(f'{OUT}/preview.jpg', quality=88)
for i, r in enumerate(sorted(rows, key=lambda r: 'SHVW'.index(r[0]))): print('  ' + str([*SHAPE[r[0]], r[2], r[1], r[3], r[4], r[5], r[6]]).replace('"', "'") + ',')
# ktx create --format R8G8B8A8_SRGB --assign-tf srgb --generate-mipmap --encode basis-lz --clevel 1 --qlevel 160 posters.high.png public/data/walk/posters.high.ktx2
