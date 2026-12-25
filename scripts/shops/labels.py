# The printed matter of the shop pictures: fronts of boxes, cans, bags, bottles and books, menu boards, posters, paintings. All names are made up.
# python scripts/shops/labels.py <out.png> <folder with fonts (OFL)>     16 x 16 cells; which row holds what is written down in ROWS, goods.py reads the same table.
import sys, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N, C, K = 16, 192, 2
ROWS = dict(box=0, dry=1, can=2, chips=3, drug=4, wine=5, book=6, book2=7, soap=8, screen=9, poster=10, poster2=11, menu=12, menu2=13, art=14, sign=15)
FD = sys.argv[2] if len(sys.argv) > 2 else '/usr/share/fonts'
F = lambda n, s: ImageFont.truetype(f'{FD}/{n}.ttf', max(6, int(s)))
SANS, HEAVY, SLAB, SERIF, HAND, THIN = ['WorkSans-Bold', 'Outfit-Bold', 'InstrumentSans-Bold', 'BricolageGrotesque-Bold'], ['EricaOne-Regular', 'BigShoulders-Bold', 'Boldonse-Regular', 'Tektur-Medium'], ['YoungSerif-Regular', 'Gloock-Regular', 'IBMPlexSerif-Bold'], ['CrimsonPro-Regular', 'LibreBaskerville-Regular', 'InstrumentSerif-Regular', 'Lora-Regular'], ['NothingYouCouldDo-Regular', 'Lora-BoldItalic', 'CrimsonPro-Italic'], ['Jura-Light', 'PoiretOne-Regular', 'Italiana-Regular', 'WorkSans-Regular']
A, B, D = ['Sun', 'Gold', 'Hill', 'Mira', 'Oak', 'Bright', 'Nor', 'Vel', 'Tru', 'Lum', 'Fair', 'Pep', 'Zes', 'Bel', 'Cor', 'Hon', 'Maple', 'Blue', 'Kin', 'Ora'], ['field', 'lee', 'tora', 'ora', 'well', 'crest', 'wick', 'dale', 'ito', 'ana', 'berry', 'mora', 'ella', 'cora', 'ivo', 'mont'], ['FRESH', 'FAMILY SIZE', 'NEW', 'LOW FAT', 'ORIGINAL', 'EXTRA', 'CLASSIC', 'NATURAL', 'DAILY']
r = random.Random(11); name = lambda: r.choice(A) + r.choice(B); pick = r.choice
PAL = [('#d3202a', '#ffd23a', '#ffffff'), ('#0d4ea6', '#ffffff', '#ffd23a'), ('#0f7a3c', '#f6e7b0', '#ffffff'), ('#f08a1c', '#7a1b12', '#ffffff'), ('#5b2a86', '#ffcf3a', '#ffffff'), ('#f3d23b', '#b3201d', '#1b3f8a'), ('#ffffff', '#c8202a', '#1d4f9e'), ('#13233f', '#e8b24a', '#ffffff'), ('#e8e2d2', '#3a5a34', '#a83a24'), ('#19a0a8', '#ffffff', '#ffe14a'), ('#7b1d1d', '#f2d9a0', '#ffffff'), ('#1a1a1c', '#d8a640', '#ffffff')]
def words(d, box, t, font, fill, align='c', tight=.96):
    """Text as large as fits into a box."""
    x0, y0, x1, y1 = box; s = (y1 - y0); f = F(font, s); b = d.textbbox((0, 0), t, font=f); k = min(tight * (x1 - x0) / max(1, b[2] - b[0]), (y1 - y0) / max(1, b[3] - b[1])); f = F(font, s * k); b = d.textbbox((0, 0), t, font=f); w, h = b[2] - b[0], b[3] - b[1]
    x = x0 + ((x1 - x0) - w) / 2 if align == 'c' else x0 if align == 'l' else x1 - w; d.text((x - b[0], y0 + ((y1 - y0) - h) / 2 - b[1]), t, font=f, fill=fill)
def lines(d, x0, y0, x1, n, step, c, h=2, gap=.35):
    for i in range(n): d.rectangle([x0, y0 + i * step, x1 - r.random() * gap * (x1 - x0), y0 + i * step + h], fill=c)
def mix(a, b, t): p = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]; return '#%02x%02x%02x' % tuple(int(x + (y - x) * t) for x, y in zip(p(a), p(b)))
def blob(im, x, y, R, cs, n=26, squash=.8):
    """Something to eat: a heap of round pieces, lit from above."""
    d = ImageDraw.Draw(im)
    for i in range(n): a, q = r.random() * 6.28, r.random() ** .5 * R; s = R * r.uniform(.16, .34); px, py = x + math.cos(a) * q, y + math.sin(a) * q * squash; c = pick(cs); d.ellipse([px - s, py - s * .86, px + s, py + s * .86], fill=mix(c, '#000000', .38)); d.ellipse([px - s * .9, py - s * .9, px + s * .84, py + s * .6], fill=c); d.ellipse([px - s * .5, py - s * .66, px + s * .1, py - s * .16], fill=mix(c, '#ffffff', .42))
FOOD = [['#e8b04a', '#d8923a', '#f0d08a'], ['#c8321e', '#e8562a', '#f09a4a'], ['#7a4a24', '#a86a34', '#c99050'], ['#5a9a32', '#84b84a', '#c8d86a'], ['#f0e4c4', '#e0c890', '#fff4dc'], ['#8a2a3a', '#b84a5a', '#e08a94'], ['#5a2f1a', '#8a4a28', '#3a1c10']]
def dish(im, x, y, R, kind=None):
    """A plate from above and in front, as on the picture menus of every takeaway."""
    d = ImageDraw.Draw(im); k = r.randrange(6) if kind is None else kind; d.ellipse([x - R, y - R * .62, x + R, y + R * .7], fill='#1c1612'); d.ellipse([x - R, y - R * .7, x + R, y + R * .6], fill='#f4f1ea'); d.ellipse([x - R * .82, y - R * .56, x + R * .82, y + R * .46], fill='#dcd6c8')
    if k == 0: # a burger, cut from the side
        for q, (h, c, w) in enumerate([(.20, '#c98a3e', .62), (.10, '#5f9a34', .68), (.13, '#5a2c18', .64), (.07, '#f2b52c', .67), (.08, '#c8301e', .6), (.34, '#d9993f', .64)]): y0 = y + R * (.34 - .16 * q); d.rounded_rectangle([x - R * w, y0 - R * h * 1.3, x + R * w, y0 + R * .06], R * .12, fill=c)
        d.pieslice([x - R * .64, y - R * 1.02, x + R * .64, y + R * .2], 180, 360, fill='#dfa349'); d.pieslice([x - R * .5, y - R * .94, x + R * .3, y - R * .1], 190, 330, fill='#edbe6c')
    elif k == 1: # a pie
        d.ellipse([x - R * .86, y - R * .6, x + R * .86, y + R * .5], fill='#b8752e'); d.ellipse([x - R * .76, y - R * .52, x + R * .76, y + R * .4], fill='#e2a63a'); [d.ellipse([px - R * .11, py - R * .08, px + R * .11, py + R * .08], fill='#b3261a') for px, py in ((x + math.cos(a) * q * R, y - R * .05 + math.sin(a) * q * R * .62) for a, q in ((i * 1.1, .28 + .3 * (i % 2)) for i in range(9)))]
    else: blob(im, x, y - R * .12, R * .6, FOOD[k] + FOOD[r.randrange(7)][:1], 30, .6)
def box(im, d, S, row): # breakfast, biscuits, tea
    a, b, c = pick(PAL); d.rectangle([0, 0, S, S], fill=a); 
    if r.random() < .5: d.polygon([(0, S * .62), (S, S * r.uniform(.4, .6)), (S, S), (0, S)], fill=b)
    else: d.ellipse([-S * .3, S * .42, S * 1.3, S * 1.6], fill=c)
    blob(im, S * r.uniform(.42, .58), S * .72, S * .24, pick(FOOD), 22); d.rounded_rectangle([S * .06, S * .08, S * .94, S * .36], S * .05, fill=c if r.random() < .6 else a); words(d, (S * .1, S * .1, S * .9, S * .34), name().upper() if r.random() < .5 else name(), pick(HEAVY[:2] + SANS + SLAB), b if r.random() < .8 else '#1a1a1a'); words(d, (S * .1, S * .38, S * .6, S * .44), pick(D), pick(SANS), b, 'l'); d.rectangle([0, S * .95, S, S], fill=b)
def can(im, d, S, row):
    a, b, c = pick(PAL); d.rectangle([0, 0, S, S], fill=a); d.rectangle([0, S * .3, S, S * .66], fill=c); words(d, (S * .08, S * .34, S * .92, S * .6), name(), pick(SLAB + SANS + HEAVY[:2]), a if a != '#ffffff' else b); blob(im, S * .5, S * .82, S * .13, pick(FOOD), 12, .7); d.rectangle([0, 0, S, S * .05], fill=b); words(d, (S * .2, S * .12, S * .8, S * .22), pick(['TOMATO', 'BEANS', 'CORN', 'TUNA', 'SOUP', 'PEAS', 'OLIVES', 'COCONUT', 'SAUCE']), pick(SANS), b if a != '#ffffff' else '#222222')
def chips(im, d, S, row):
    a, b, c = pick(PAL); d.rectangle([0, 0, S, S], fill=a); 
    for i in range(18): d.line([S * .5, S * .5, S * .5 + math.cos(i * .349) * S, S * .5 + math.sin(i * .349) * S], fill=mix(a, '#ffffff', .2), width=int(S * .05))
    blob(im, S * .5, S * .74, S * .22, FOOD[pick([0, 1, 4])], 16); d.ellipse([S * .08, S * .2, S * .92, S * .54], fill=b); words(d, (S * .14, S * .26, S * .86, S * .48), name().upper(), pick(HEAVY), a if a != '#ffffff' else '#c8202a'); d.rectangle([0, 0, S, S * .05], fill='#d8d8d8'); d.rectangle([0, S * .95, S, S], fill='#d8d8d8')
def drug(im, d, S, row):
    a, b, c = pick(PAL); w = pick(['#ffffff', '#f4f7fa', '#eef3f0', '#fbf6ee']); a = a if a != '#ffffff' else '#1d4f9e'; d.rectangle([0, 0, S, S], fill=w); k = r.random(); d.rectangle([0, S * (.6 if k < .5 else 0), S, S * (1 if k < .5 else .3)], fill=a); words(d, (S * .08, S * .34, S * .92, S * .56), name(), pick(SANS + THIN[3:]), a); words(d, (S * .1, S * .66, S * .9, S * .76) if k < .5 else (S * .1, S * .08, S * .9, S * .22), pick(['RELIEF 24 TABLETS', 'DAILY CREAM', 'VITAMIN C 500', 'SHAMPOO', 'SENSITIVE', 'COLD + COUGH', 'NIGHT SERUM']), pick(SANS), '#ffffff'); lines(d, S * .1, S * .82, S * .8, 3, S * .045, mix(a, '#ffffff', .4))
def wine(im, d, S, row):
    p = pick(['#f3ecdb', '#efe6cf', '#ffffff', '#1c1a1a', '#5a1420', '#e6dcc4', '#22352c']); dark = p in ('#1c1a1a', '#5a1420', '#22352c'); i = '#d9b45a' if dark else pick(['#5a1420', '#2a2622', '#3a4a34']); d.rectangle([0, 0, S, S], fill=p); d.rectangle([S * .06, S * .06, S * .94, S * .94], outline=i, width=int(S * .012)); k = r.randrange(3)
    if k == 0: [d.polygon([(S * (.2 + j * .15), S * .42), (S * (.3 + j * .15), S * .2), (S * (.4 + j * .15), S * .42)], fill=mix(i, p, .2 * j)) for j in range(4)]
    elif k == 1: d.ellipse([S * .36, S * .14, S * .64, S * .42], outline=i, width=int(S * .02)); words(d, (S * .42, S * .2, S * .58, S * .36), pick('ABCDELMNRSV'), 'Gloock-Regular', i)
    else: [d.arc([S * .5 - q, S * .3 - q * .6, S * .5 + q, S * .3 + q * .6], 180, 360, fill=i, width=int(S * .01)) for q in (S * .08, S * .14, S * .2, S * .26)]
    words(d, (S * .1, S * .48, S * .9, S * .66), pick(['Castel ', 'Vigna ', 'Clos ', 'Monte ', 'Casa ']) + pick(['Oriano', 'Belmere', 'Sauvin', 'Teralba', 'Corvane', 'Lunais']), pick(SERIF + HAND[1:] + SLAB), i); words(d, (S * .25, S * .7, S * .75, S * .78), str(r.randrange(2016, 2026)), pick(SERIF), i); words(d, (S * .16, S * .82, S * .84, S * .88), pick(['ROSSO', 'BLANC DE BLANCS', 'RISERVA', 'PINOT NOIR', 'CHARDONNAY', 'MERLOT', 'MALBEC']), pick(SANS), i)
T1, T2 = ['The Quiet', 'A Winter', 'Salt', 'Notes on', 'Seven', 'After the', 'Small', 'The Long', 'City of', 'North', 'Bright', 'Under the', 'The Last', 'Paper'], ['River', 'Orchard', 'Machines', 'Hours', 'Bridge', 'Light', 'Rooms', 'Tide', 'Letters', 'Garden', 'Avenue', 'Season', 'Birds', 'Stairs']
def book(im, d, S, row):
    a = pick(['#c8442e', '#f0c23a', '#1f4e6e', '#e8dcc4', '#2a2a2c', '#3f7a5a', '#d8708a', '#ece8e0', '#6a4a8a', '#e07a2a', '#87b8c8', '#8a1f2a', '#f4f0e8']); lit = a in ('#f0c23a', '#e8dcc4', '#ece8e0', '#87b8c8', '#f4f0e8'); i = pick(['#1c1c1e', '#8a1f2a', '#1f3e6e']) if lit else pick(['#ffffff', '#f4e4b4', '#ffd84a']); d.rectangle([0, 0, S, S], fill=a); k = r.randrange(5)
    if k == 0: [d.ellipse([S * x - q, S * y - q, S * x + q, S * y + q], fill=mix(a, i, r.uniform(.1, .5))) for q, x, y in ((S * .1, .2, .8), (S * .16, .8, .6))]; d.ellipse([S * .3, S * .46, S * .7, S * .82], fill=pick(PAL)[0])
    elif k == 1: [d.rectangle([0, S * (.5 + j * .07), S, S * (.535 + j * .07)], fill=mix(a, i, .2 + .1 * j)) for j in range(6)]
    elif k == 2: [d.polygon([(S * x, S), (S * (x + .3), S * r.uniform(.45, .7)), (S * (x + .6), S)], fill=mix(a, pick(PAL)[0], .6)) for x in (-.2, .1, .4)]
    elif k == 3: d.rectangle([S * .16, S * .46, S * .84, S * .84], fill=mix(a, '#000000', .3)); blob(im, S * .5, S * .65, S * .15, pick(FOOD), 10)
    else: d.line([(S * q / 12, S * (.68 + .12 * math.sin(q * 1.3))) for q in range(13)], fill=i, width=int(S * .03))
    f = pick(SERIF + SLAB + SANS + HEAVY[:2]); words(d, (S * .08, S * .08, S * .92, S * .22), pick(T1), f, i); words(d, (S * .08, S * .24, S * .92, S * .4), pick(T2), f, i); words(d, (S * .2, S * .88, S * .8, S * .94), pick(['M. ', 'A. ', 'J. ', 'L. ', 'K. ']) + pick(['Verano', 'Holt', 'Osei', 'Lindqvist', 'Marchetti', 'Tran', 'Abbas', 'Reyes']), pick(SANS), i)
def soap(im, d, S, row):
    a, b, c = pick(PAL); d.rectangle([0, 0, S, S], fill=a); d.ellipse([S * .1, S * .14, S * .9, S * .66], fill=c); d.ellipse([S * .2, S * .22, S * .8, S * .58], fill=b if b != c else '#ffffff'); words(d, (S * .14, S * .28, S * .86, S * .52), name().upper(), pick(HEAVY), a if a not in (b, '#ffffff') else '#c8202a'); words(d, (S * .1, S * .72, S * .9, S * .82), pick(['LEMON', 'BLEACH', 'LAUNDRY', 'FRESH LINEN', 'GLASS CLEAN', 'DISH SOAP']), pick(SANS), b if b != a else c); [d.ellipse([S * x, S * .86, S * (x + .06), S * .92], fill=c) for x in (.2, .4, .6, .8)]
def screen(im, d, S, row): # what is on phones, televisions and tablets
    k = r.randrange(4); g = Image.new('RGB', (2, 2)); [g.putpixel((i % 2, i // 2), tuple(int(pick(['#1f6fe0', '#8a2be0', '#ff5a7a', '#ffb03a', '#19c0c0', '#101840', '#f06a2a', '#2a9a5a'])[j:j + 2], 16) for j in (1, 3, 5))) for i in range(4)]; im.paste(g.resize((S, S), Image.BICUBIC)); d = ImageDraw.Draw(im)
    if k == 0: [d.rounded_rectangle([S * (.12 + .2 * i), S * (.2 + .14 * j), S * (.26 + .2 * i), S * (.3 + .14 * j)], S * .03, fill=pick(['#ffffff', '#22c15a', '#1f8fff', '#ff453a', '#ffcc22', '#e8e8ee'])) for i in range(4) for j in range(5)]
    elif k == 1: words(d, (S * .1, S * .3, S * .9, S * .5), f'{r.randrange(1, 12)}:{r.randrange(10, 59)}', 'WorkSans-Regular', '#ffffff'); words(d, (S * .2, S * .54, S * .8, S * .6), '24 December', 'WorkSans-Regular', '#ffffff')
    elif k == 2: [d.ellipse([S * .5 - q, S * .5 - q, S * .5 + q, S * .5 + q], outline='#ffffff', width=int(S * .02)) for q in (S * .1, S * .2, S * .32)]
    else: d.rectangle([0, S * .6, S, S], fill='#2c6a2c'); d.ellipse([S * .3, S * .35, S * .5, S * .8], fill='#e8e8e8'); d.ellipse([S * .56, S * .4, S * .72, S * .8], fill='#c8302a')
def poster(im, d, S, row): # by column: 0 sale, 1 hair, 2 a dish, 3 a name in stripes, 4 colours, 5 a concert, then again
    a, b, c = pick(PAL); k = poster.i % N % 6; poster.i += 1; d.rectangle([0, 0, S, S], fill=a)
    if k == 0: t, u = pick([('SALE', 'WINTER CLEARANCE'), ('-50%', 'THIS WEEK ONLY'), ('-30%', 'ON EVERYTHING'), ('NEW', 'JUST ARRIVED'), ('2 FOR 1', 'THIS WEEK ONLY'), ('SALE', 'UP TO HALF OFF')]); words(d, (S * .06, S * .1, S * .94, S * .48), t, pick(HEAVY + SANS), b); words(d, (S * .1, S * .55, S * .9, S * .68), u, pick(SANS), c); lines(d, S * .2, S * .78, S * .8, 3, S * .05, c)
    elif k == 1: d.ellipse([S * .2, S * .16, S * .8, S * .9], fill=b); d.ellipse([S * .34, S * .3, S * .66, S * .68], fill='#c99a78'); d.pieslice([S * .28, S * .2, S * .72, S * .62], 180, 360, fill='#2a1a12'); d.rectangle([S * .28, S * .4, S * .35, S * .72], fill='#2a1a12'); d.rectangle([S * .65, S * .4, S * .72, S * .72], fill='#2a1a12'); words(d, (S * .1, S * .88, S * .9, S * .97), pick(['CUT + COLOR', 'STYLE', 'BLOW OUT', 'BEAUTY']), pick(THIN + SANS), c)
    elif k == 2: dish(im, S * .5, S * .56, S * .36); words(d, (S * .08, S * .06, S * .92, S * .2), pick(['LUNCH SPECIAL', 'HOT SOUP', 'FRESH JUICE', 'BREAKFAST', 'EGG + CHEESE']), pick(HEAVY + SANS), b); words(d, (S * .3, S * .84, S * .7, S * .97), f'${r.randrange(4, 14)}.{pick(["99", "50", "95"])}', pick(HEAVY), c)
    elif k == 3: [d.rectangle([S * .1, S * (.1 + j * .1), S * .9, S * (.16 + j * .1)], fill=mix(a, pick([b, c]), r.random())) for j in range(8)]; words(d, (S * .1, S * .34, S * .9, S * .56), name().upper(), pick(HEAVY), '#ffffff' if a != '#ffffff' else '#1a1a1a')
    elif k == 4: im.paste(Image.new('RGB', (S, S), mix(a, '#ffffff', .8))); d = ImageDraw.Draw(im); [d.ellipse([S * (.1 + .16 * i), S * (.1 + .13 * j), S * (.22 + .16 * i), S * (.2 + .13 * j)], fill=pick(['#c8202a', '#e88aa0', '#f4c8d0', '#7a1430', '#e8562a', '#b04a8a', '#f0a0b8'])) for i in range(5) for j in range(6)]; words(d, (S * .1, S * .88, S * .9, S * .97), 'COLORS OF THE SEASON', pick(SANS), '#5a2030')
    else: d.ellipse([S * .12, S * .3, S * .88, S * 1.06], fill=c); d.ellipse([S * .3, S * .46, S * .7, S * .86], fill=a); words(d, (S * .08, S * .06, S * .92, S * .24), pick(['LIVE', 'OPEN MIC', 'JAZZ FRIDAY', 'STUDIO', 'ART WALK']), pick(HEAVY + THIN), b)
def menu(im, d, S, row): # lit boards over a counter: photographs and prices
    a = pick(['#14100e', '#141414', '#7a1414', '#f6efe0', '#0f2a1c']); i = '#2a1a10' if a == '#f6efe0' else '#ffffff'; y = '#c8202a' if a == '#f6efe0' else '#ffd23a'; d.rectangle([0, 0, S, S], fill=a); words(d, (S * .06, S * .03, S * .94, S * .13), pick(['BURGERS', 'HEROS', 'PLATTERS', 'SMOOTHIES', 'PIZZA', 'WINGS', 'SALADS', 'COFFEE', 'GYROS', 'NOODLES', 'WRAPS', 'BREAKFAST']), pick(HEAVY + SANS), y)
    if r.random() < .62:
        for j in range(3):
            for q in range(2): x, yy = S * (.27 + .46 * q), S * (.27 + .27 * j); dish(im, x, yy, S * .16); words(d, (x - S * .18, yy + S * .115, x + S * .06, yy + S * .15), name(), SANS[0], i, 'l'); words(d, (x + S * .07, yy + S * .105, x + S * .19, yy + S * .155), f'{r.randrange(5, 16)}.{pick(["99", "50", "95"])}', SANS[0], y)
    else:
        for j in range(12): yy = S * (.18 + .065 * j); words(d, (S * .06, yy, S * .66, yy + S * .036), name() + ' ' + pick(['bowl', 'special', 'sandwich', 'plate', 'latte', 'roll']), SANS[j % 2], i, 'l', r.uniform(.6, .95)); words(d, (S * .78, yy, S * .94, yy + S * .036), f'{r.randrange(3, 18)}.{pick(["00", "50", "95"])}', SANS[0], y, 'r')
def art(im, d, S, row):
    bg = pick(['#efeae0', '#e4ddd0', '#d8d2c8', '#1d1c20', '#c8b8a0', '#f4f2ee']); d.rectangle([0, 0, S, S], fill=bg); k = r.randrange(5); cs = [pick(['#c8442e', '#1f4e6e', '#e8b23a', '#2a2a2c', '#5a7a5a', '#d88a94', '#8a9ab0', '#b86a3a', '#efe4d0', '#3a2a4a']) for _ in range(4)]
    if k == 0: [d.rectangle([S * .1, S * (.1 + .27 * j), S * .9, S * (.34 + .27 * j)], fill=cs[j]) for j in range(3)]
    elif k == 1: [d.ellipse([S * x, S * y, S * (x + r.uniform(.3, .6)), S * (y + r.uniform(.3, .6))], outline=cs[j % 4], width=int(S * r.uniform(.01, .06))) for j, x, y in ((j, r.uniform(-.1, .6), r.uniform(-.1, .6)) for j in range(9))]
    elif k == 2:
        for j in range(60): x, y = S * r.random(), S * r.random(); d.line([x, y, x + S * r.gauss(0, .16), y + S * r.gauss(0, .16)], fill=pick(cs), width=int(S * r.uniform(.006, .035)))
    elif k == 3: [d.rectangle([0, S * j / 40, S, S * (j + 1) / 40], fill=mix(cs[0], cs[1], j / 40) if j < 24 else mix(cs[2], cs[3], (j - 24) / 16)) for j in range(40)]; d.ellipse([S * .56, S * .18, S * .74, S * .36], fill='#f4e4b0')
    else: d.ellipse([S * .3, S * .2, S * .7, S * .7], fill=cs[0]); d.rectangle([S * .22, S * .66, S * .78, S], fill=cs[1]); d.pieslice([S * .28, S * .12, S * .72, S * .56], 180, 360, fill=cs[3])
    im.paste(im.filter(ImageFilter.GaussianBlur(S * .004)))
SG = [('OPEN', '#c8202a', '#ffffff'), ('SALE', '#c8202a', '#ffffff'), ('ATM', '#0d4ea6', '#ffffff'), ('LOTTERY', '#f0c21a', '#1a1a1a'), ('HOT COFFEE', '#3a2216', '#f4e4c4'), ('FRESH JUICE', '#f08a1c', '#ffffff'), ('ICE', '#1f8fd0', '#ffffff'), ('TAX FREE', '#0f7a3c', '#ffffff'), ('50% OFF', '#1a1a1c', '#ffd23a'), ('NEW IN', '#f4f0e8', '#1a1a1c'), ('COLD BEER', '#0f3a7a', '#ffffff'), ('WE BUY GOLD', '#ffd23a', '#1a1a1a'), ('REPAIR', '#ffffff', '#c8202a'), ('OPEN LATE', '#5b2a86', '#ffffff'), ('GIFTS', '#7a1430', '#f4e4c4'), ('WALK IN', '#19a0a8', '#ffffff')]
def sign(im, d, S, row): t, a, b = SG[sign.i % 16]; sign.i += 1; d.rectangle([0, 0, S, S], fill=a); d.rectangle([S * .04, S * .04, S * .96, S * .96], outline=b, width=int(S * .02)); q = t.split(' '); u = .4 if len(q) < 3 else .29; [words(d, (S * .1, S * (.5 + (j - len(q) / 2) * u), S * .9, S * (.5 + (j - len(q) / 2) * u + u * .85)), w, HEAVY[1] if len(w) > 3 else SANS[0], b) for j, w in enumerate(q)]
sign.i = poster.i = 0
if __name__ == '__main__':
    sheet = Image.new('RGB', (N * C, N * C)); kinds = [box, box, can, chips, drug, wine, book, book, soap, screen, poster, poster, menu, menu, art, sign]
    for j in range(N):
        for i in range(N): im = Image.new('RGB', (C * K, C * K), '#888888'); kinds[j](im, ImageDraw.Draw(im), C * K, j); sheet.paste(im.resize((C, C), Image.LANCZOS), (i * C, j * C))
    sheet.save(sys.argv[1]); print(sys.argv[1], sheet.size)
