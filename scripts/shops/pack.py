# Puts the pictures of rooms.py together into one array for the walk mode, with painted floors and ceilings and the sheet of stickers for the glass.
#   python scripts/shops/pack.py <folder with rooms> <folder with fonts> <work folder> [folder of the ktx tool]     needs numpy, scipy, Pillow
# Layers of 1024 x 512: first 8 x 4 stickers, then what is painted on shutters, then three a room (names, order and how many go into each file: src/walk/city/front/rooms.js):
#   0 what stands in the window, 1 the middle of the room; alpha: 0 nothing there, else .3 (far from the glass) to 1 (at the glass)
#   2 upper half: back wall | side wall, 6 x 3 m each; lower half: floor 3 x 3 m | ceiling 3 x 3 m | their second half is the shine of the room for frosted glass (unused so far)
import sys, os, json, math, random, subprocess, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
SRC, FD, WORK = sys.argv[1:4]; KTX = sys.argv[4] if len(sys.argv) > 4 else ''
src = open(os.path.join(HERE, '../../src/walk/city/front/rooms.js')).read(); ROOMS = re.search(r"ROOMS = '([^']+)'", src).group(1).split(' ')
W, H = 1024, 512; rng = np.random.default_rng(3); rnd = random.Random(8)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def noise(n, s, k): # soft noise that repeats
    a = gaussian_filter(rng.standard_normal((n, n)), s, mode='wrap'); a -= a.mean(); return a / (a.std() + 1e-9) * k
def layer(name, part):
    """Colour and depth of a picture with holes. Colours are drawn out over the holes, so that no dark rim appears where the picture is made smaller."""
    f = f'{SRC}/{name}.{part}.png'
    if not os.path.exists(f) or not os.path.exists(f.replace('.png', '.z.png')): return np.zeros((H, W, 4), 'uint8')
    a = np.asarray(Image.open(f).convert('RGBA').resize((W, H), Image.LANCZOS)).astype(float); z = np.asarray(Image.open(f.replace('.png', '.z.png'))); z = (z[..., 0] if z.ndim == 3 else z) / (255. if z.dtype == np.uint8 else 65535.); z = np.asarray(Image.fromarray(z.astype('float32')).resize((W, H), Image.NEAREST))
    if part == 'M': # of the floor only the shadows are kept (half grey = in full light): the shader puts them on the floor of the room, which is finer
        t = math.radians(8); v = (1 - (np.arange(H) + .5) / H)[:, None] * 3; y = (1 - z) * 2.6; fl = ((v - y * math.sin(t)) / math.cos(t) < .03) & (a[..., 3] > 110)
        if fl.sum() > 999: g = (a[..., :3] / 255) ** 2.2 @ np.array([.25, .6, .15]); full = np.percentile(g[fl], 85); a[fl, :3] = (255 * np.clip(g[fl] / full * .5, 0, 1) ** (1 / 2.2))[:, None]
    on = a[..., 3] > 110; i = distance_transform_edt(~on, return_distances=False, return_indices=True) if on.any() else np.indices(on.shape); far = distance_transform_edt(~on)[..., None]; c = a[..., :3][i[0], i[1]]; mean = c[on].mean(0) * .5 if on.any() else 0; c = np.where(far > 0, c + (mean - c) * np.clip(far / 40 - .15, 0, 1), c)
    zz = z[i[0], i[1]]; al = np.where(on, .3 + .7 * np.clip(zz, 0, 1), 0) * 255; return np.dstack([c, al]).round().clip(0, 255).astype('uint8')
def flat(name, part):
    f = f'{SRC}/{name}.{part}.png'
    if not os.path.exists(f): f = f'{SRC}/{name}.B.png'
    if not os.path.exists(f): return np.full((256, 512, 3), 90, 'uint8')
    a = Image.open(f).convert('RGBA').resize((512, 256), Image.LANCZOS); g = Image.new('RGBA', a.size, (60, 58, 55, 255)); g.alpha_composite(a); return np.asarray(g.convert('RGB'))
def floor(kind, c='#8a6240', c2=None):
    n = 256; o = np.zeros((n, n, 3)); y, x = np.mgrid[0:n, 0:n] / n; c, c2 = rgb(c), rgb(c2 or c)
    if kind == 'wood': # planks 12 cm wide along the depth of the room
        for i in range(24): v = rnd.uniform(.78, 1.16); o[:, int(i * n / 24):int((i + 1) * n / 24)] = c * v
        o *= (1 + noise(n, (14, .8), .06))[..., None]; o[:, (np.arange(24) * n / 24).astype(int)] *= .55; [o.__setitem__((int(rnd.random() * n), slice(int(i * n / 24), int((i + 1) * n / 24))), c * .5) for i in range(24)]
    elif kind == 'tile':
        k = 8 if c2 is not None else 5; g = np.minimum(np.abs((x * k + .5) % 1 - .5), np.abs((y * k + .5) % 1 - .5)) * n / k; q = ((x * k).astype(int) + (y * k).astype(int)) % 2; o[:] = np.where(q[..., None] == 0, c, c2) * (1 + noise(n, 3, .03))[..., None]; o[g < .7] *= .7
    elif kind == 'stone': o[:] = c * (1 + noise(n, 18, .05) + noise(n, 3, .025) + noise(n, .7, .03))[..., None]; g = np.minimum(np.abs((x * 3 + .5) % 1 - .5), np.abs((y * 3 + .5) % 1 - .5)); o[g < .006] *= .72
    elif kind == 'hex': # white six-sided stones of an inch, every so often a flower of dark ones: the floors of 1900
        k = 40; r = np.floor(y * k * 1.1).astype(int); u = x * k + .5 * (r % 2); i = np.floor(u).astype(int) % k; v = y * k * 1.1 - r; g = np.minimum(.5 - np.abs(u % 1 - .5), .5 - np.abs(v - .5)); a, b = i % 8, r % 8; dark = (np.abs(a - 4) + np.abs(b - 4) <= 1) & (np.abs(a - 4) + np.abs(b - 4) > 0); tone = rng.uniform(.9, 1.08, (64, 64))[r % 64, i % 64]; o[:] = np.where(dark[..., None], c2, c) * tone[..., None] * (1 + noise(n, 22, .05))[..., None]; o[g < .1] *= .74
    elif kind == 'carpet': o[:] = c * (1 + noise(n, .6, .1) + noise(n, 9, .04))[..., None]
    return o.clip(0, 255).round().astype('uint8')
def ceiling(kind, c='#c8c8c4'):
    n = 256; k = n / 3; o = Image.new('RGB', (n * 2, n * 2), c); d = ImageDraw.Draw(o); m = lambda *a: [v * k * 2 for v in a]; dark = '#%02x%02x%02x' % tuple(int(v * .8) for v in rgb(c))
    if kind == 'grid': [(d.line(m(i * .6, 0, i * .6, 3), fill=dark, width=3), d.line(m(0, i * .6, 3, i * .6), fill=dark, width=3)) for i in range(6)]; [d.rectangle(m(x + .03, y + .03, x + .57, y + 1.17), fill='#ffffff') for x, y in ((.6, .6), (2.4 - .6, .6 + 1.2))]; [d.rectangle(m(x + .1, y + .1, x + .5, y + .5), outline=dark, width=3) for x, y in ((0, 0), (2.4, 0))]
    elif kind == 'spots': [d.ellipse(m(x - .05, y - .05, x + .05, y + .05), fill='#fff6e4') for x in (.5, 1.5, 2.5) for y in (.5, 1.5, 2.5)]
    elif kind == 'black': # painted out: pipes, a duct, rails with spots
        [d.line(m(0, y, 3, y), fill='#2c2c2e', width=int(w * k * 2)) for y, w in ((.3, .05), (2.7, .08))]; d.rectangle(m(1.2, 0, 1.75, 3), fill='#38383a'); [d.line(m(1.2, y, 1.75, y), fill='#28282a', width=3) for y in (.4, 1.4, 2.4)]; d.rectangle(m(1.24, 0, 1.32, 3), fill='#4c4c50'); [(d.line(m(0, y, 3, y), fill='#0c0c0d', width=6), [d.ellipse(m(x - .045, y - .045, x + .045, y + .045), fill='#ffeccc') for x in (.4, 1.0, 2.1, 2.7)]) for y in (.75, 2.05)]
    elif kind == 'tin': # pressed metal of the old shops
        [(d.rectangle(m(i * .5 + .02, j * .5 + .02, i * .5 + .48, j * .5 + .48), outline=dark, width=4), d.ellipse(m(i * .5 + .1, j * .5 + .1, i * .5 + .4, j * .5 + .4), outline=dark, width=4), d.ellipse(m(i * .5 + .2, j * .5 + .2, i * .5 + .3, j * .5 + .3), fill=dark)) for i in range(6) for j in range(6)]; [d.ellipse(m(x - .09, y - .09, x + .09, y + .09), fill='#fff0d0') for x, y in ((.75, .75), (2.25, 2.25))]
    elif kind == 'tubes': [d.line(m(0, i * 1.0, 3, i * 1.0), fill=dark, width=3) for i in range(3)]; [d.rectangle(m(.2, y - .05, 2.8, y + .05), fill='#ffffff') for y in (.5, 1.5, 2.5)]
    elif kind == 'beams': [d.rectangle(m(x, 0, x + .14, 3), fill=dark) for x in (.2, 1.2, 2.2)]; [d.ellipse(m(x - .04, y - .04, x + .04, y + .04), fill='#ffe8c0') for x in (.75, 1.75, 2.75) for y in (.75, 2.25)]
    return np.asarray(o.resize((n, n), Image.LANCZOS))
F = dict(clothes=('wood', '#a5825a'), luxury=('stone', '#c8c0b4'), food=('wood', '#5a3c24'), fast=('tile', '#a8a49c', '#98948c'), cafe=('wood', '#9a7a56'), bakery=('tile', '#d8ccb8', '#b8a48a'), bar=('wood', '#3a2618'), wine=('wood', '#7a5a3a'), deli=('tile', '#c8c4b8', '#a8a498'), grocery=('stone', '#d0ccc0'), pharmacy=('tile', '#d8dada', '#ccd0d0'), hair=('stone', '#8a8886'), nails=('tile', '#d8d0c8', '#d0c6bc'), laundry=('tile', '#c8ccce', '#9aa4aa'), phone=('stone', '#c8ccd0'), hardware=('tile', '#a8a498', '#989486'), books=('wood', '#8a6240'), flowers=('stone', '#8a8a82'), home=('wood', '#a88660'), gallery=('stone', '#a8a6a2'), office=('carpet', '#7a7e84'), gym=('carpet', '#2e2f32'), lobby=('stone', '#b8b0a2'), empty=('stone', '#8a8478'), hall=('hex', '#d8d2c4', '#2a2c30'))
C = dict(clothes=('black', '#1c1c1e'), luxury=('spots', '#c8c0b0'), food=('tin', '#8a7458'), fast=('grid',), cafe=('black', '#242426'), bakery=('spots', '#d0c8b8'), bar=('tin', '#3a2a20'), wine=('beams', '#7a5c3c'), deli=('grid',), grocery=('tubes', '#8a8c8c'), pharmacy=('grid', '#d0d4d4'), hair=('spots', '#c4c2be'), nails=('spots', '#d8ccc6'), laundry=('grid',), phone=('tubes', '#c0c4c8'), hardware=('tubes', '#b0aea6'), books=('tin', '#b0a48c'), flowers=('beams', '#9a968a'), home=('spots', '#c4baaa'), gallery=('black', '#c8c8c6'), office=('grid',), gym=('black', '#161618'), lobby=('spots', '#b4aa9a'), empty=('beams', '#8a8678'), hall=('tin', '#cfc6b2'))
def stickers():
    """What is stuck on the glass, 8 x 4 pieces of 128 pixels with an alpha of their own. All words are of the plain kind every shop has."""
    S, k = 128, 3; o = Image.new('RGBA', (8 * S, 4 * S)); f = lambda n, s: ImageFont.truetype(f'{FD}/{n}.ttf', int(s)); B, M, N = 'WorkSans-Bold', 'WorkSans-Regular', 'BigShoulders-Bold'
    def put(i, draw): im = Image.new('RGBA', (S * k, S * k), (0, 0, 0, 0)); draw(im, ImageDraw.Draw(im), S * k); o.paste(im.resize((S, S), Image.LANCZOS), ((i % 8) * S, (i // 8) * S))
    def T(d, x, y, t, n, s, c): d.text((x, y), t, font=f(n, s), fill=c, anchor='mm')
    def grade(g, c): return lambda im, d, s: (d.rectangle([s * .12, 0, s * .88, s], fill='#f8f8f4', outline='#1a1a1a', width=2), T(d, s * .5, s * .1, 'SANITARY INSPECTION', B, s * .058, '#1a1a1a'), T(d, s * .5, s * .175, 'GRADE', B, s * .07, '#1a1a1a'), T(d, s * .5, s * .52, g, B, s * .62, c), [d.rectangle([s * .2, s * (.86 + .035 * j), s * (.8 - .1 * j), s * (.87 + .035 * j)], fill='#8a8a8a') for j in range(3)])
    put(0, grade('A', '#1f5fb8')); put(1, grade('B', '#2f8a3a'))
    put(2, lambda im, d, s: (d.rectangle([s * .1, s * .02, s * .9, s * .98], fill=(20, 22, 24, 0)), T(d, s * .5, s * .12, 'HOURS', B, s * .12, '#f4f2ec'), [T(d, s * .5, s * (.27 + .1 * j), t, M, s * .078, '#f4f2ec') for j, t in enumerate(('MON - FRI  10 - 8', 'SATURDAY  10 - 9', 'SUNDAY  11 - 7'))], T(d, s * .5, s * .66, 'CALL 212 555 0147', M, s * .066, '#f4f2ec')))
    put(3, lambda im, d, s: (d.rounded_rectangle([s * .08, s * .32, s * .92, s * .68], s * .04, fill='#1a1a1c'), T(d, s * .5, s * .5, 'PULL', B, s * .24, '#f4f2ec'))); put(4, lambda im, d, s: (d.rounded_rectangle([s * .08, s * .32, s * .92, s * .68], s * .04, fill='#d8d8d6'), T(d, s * .5, s * .5, 'PUSH', B, s * .24, '#1a1a1c')))
    put(5, lambda im, d, s: (d.line([s * .5, 0, s * .1, s * .3], fill='#8a8a8a', width=3), d.line([s * .5, 0, s * .9, s * .3], fill='#8a8a8a', width=3), d.rounded_rectangle([s * .04, s * .3, s * .96, s * .84], s * .04, fill='#c81c24', outline='#ffffff', width=5), T(d, s * .5, s * .52, 'OPEN', N, s * .4, '#ffffff'), T(d, s * .5, s * .76, 'COME IN', B, s * .08, '#ffffff')))
    put(6, lambda im, d, s: (d.line([s * .5, 0, s * .1, s * .3], fill='#8a8a8a', width=3), d.line([s * .5, 0, s * .9, s * .3], fill='#8a8a8a', width=3), d.rounded_rectangle([s * .04, s * .3, s * .96, s * .84], s * .04, fill='#1f3f8a', outline='#ffffff', width=5), T(d, s * .5, s * .52, 'CLOSED', N, s * .34, '#ffffff'), T(d, s * .5, s * .76, 'SEE YOU TOMORROW', B, s * .06, '#ffffff')))
    put(7, lambda im, d, s: (d.polygon([(s * .5, s * .04), (s * .9, s * .18), (s * .86, s * .6), (s * .5, s * .96), (s * .14, s * .6), (s * .1, s * .18)], fill='#1f4f9a'), d.polygon([(s * .5, s * .1), (s * .84, s * .22), (s * .8, s * .58), (s * .5, s * .88), (s * .2, s * .58), (s * .16, s * .22)], fill='#f4f4f0'), T(d, s * .5, s * .3, 'ALARM', B, s * .15, '#1f4f9a'), T(d, s * .5, s * .46, 'PROTECTED', B, s * .092, '#c81c24'), T(d, s * .5, s * .6, '24 HOURS', B, s * .08, '#1f4f9a')))
    put(8, lambda im, d, s: (d.rectangle([s * .04, s * .14, s * .96, s * .86], fill='#f2c81c'), d.rounded_rectangle([s * .3, s * .22, s * .62, s * .42], s * .02, fill='#1a1a1a'), d.polygon([(s * .62, s * .27), (s * .74, s * .22), (s * .74, s * .42), (s * .62, s * .37)], fill='#1a1a1a'), T(d, s * .5, s * .56, 'CAMERAS', B, s * .15, '#1a1a1a'), T(d, s * .5, s * .72, 'IN USE', B, s * .15, '#1a1a1a')))
    put(9, lambda im, d, s: (d.rectangle([s * .08, s * .08, s * .92, s * .92], fill='#f8f8f6'), d.rectangle([s * .26, s * .44, s * .66, s * .54], fill='#1a1a1a'), d.rectangle([s * .68, s * .44, s * .74, s * .54], fill='#c86a1c'), d.ellipse([s * .2, s * .18, s * .8, s * .78], outline='#c81c24', width=int(s * .065)), d.line([s * .3, s * .28, s * .7, s * .68], fill='#c81c24', width=int(s * .065)), T(d, s * .5, s * .86, 'NO SMOKING', B, s * .09, '#c81c24')))
    put(10, lambda im, d, s: [(d.rounded_rectangle([s * (.04 + .32 * (j % 3)), s * (.2 + .32 * (j // 3)), s * (.32 + .32 * (j % 3)), s * (.42 + .32 * (j // 3))], s * .02, fill=c, outline='#e8e8e8', width=3), d.rectangle([s * (.07 + .32 * (j % 3)), s * (.35 + .32 * (j // 3)), s * (.2 + .32 * (j % 3)), s * (.37 + .32 * (j // 3))], fill='#ffffff')) for j, c in enumerate(('#1f3f9a', '#f4f4f2', '#1f8fc0', '#e87a1c', '#2a6a4a', '#1a1a1c'))])
    put(11, lambda im, d, s: (d.ellipse([s * .04, s * .04, s * .96, s * .96], fill='#1f7a3a'), T(d, s * .5, s * .36, 'WE', B, s * .18, '#ffffff'), T(d, s * .5, s * .56, 'DELIVER', B, s * .18, '#ffe34a')))
    put(12, lambda im, d, s: (d.polygon([(s * (.5 + (.5 if j % 2 else .4) * math.cos(j * math.pi / 14)), s * (.5 + (.5 if j % 2 else .4) * math.sin(j * math.pi / 14))) for j in range(28)], fill='#d81c24'), T(d, s * .5, s * .5, 'SALE', N, s * .36, '#ffffff')))
    put(13, lambda im, d, s: (d.rectangle([s * .04, s * .2, s * .96, s * .8], fill='#1a1a1c'), T(d, s * .5, s * .38, 'HELP', B, s * .22, '#f06a1c'), T(d, s * .5, s * .62, 'WANTED', B, s * .2, '#f06a1c')))
    put(14, lambda im, d, s: (d.rectangle([0, s * .08, s, s * .92], fill='#c81c24'), T(d, s * .5, s * .3, 'FOR RENT', N, s * .27, '#ffffff'), T(d, s * .5, s * .54, 'RETAIL SPACE', B, s * .1, '#ffffff'), T(d, s * .5, s * .74, '212 555 0188', B, s * .13, '#ffffff')))
    put(15, lambda im, d, s: (d.rectangle([s * .02, s * .24, s * .98, s * .76], fill='#0d4ea6'), T(d, s * .5, s * .42, 'ATM', B, s * .3, '#ffffff'), T(d, s * .5, s * .65, 'INSIDE', B, s * .12, '#ffffff')))
    put(16, lambda im, d, s: (d.rectangle([s * .06, s * .06, s * .94, s * .94], fill='#f8f6ee'), T(d, s * .5, s * .22, 'PLEASE', B, s * .13, '#1a1a1a'), T(d, s * .5, s * .4, 'RING BELL', B, s * .13, '#1a1a1a'), T(d, s * .5, s * .66, '>', B, s * .4, '#c81c24')))
    put(17, lambda im, d, s: (d.rectangle([s * .05, s * .2, s * .95, s * .8], fill='#f8f6ee'), [T(d, s * .5, s * (.32 + .13 * j), t, 'NothingYouCouldDo-Regular', s * .11, '#1a2a6a') for j, t in enumerate(('back in', '15 minutes', 'thank you'))]))
    def flyer(a, b, t, seed):
        def g(im, d, s): q = random.Random(seed); d.rectangle([s * .14, 0, s * .86, s], fill=a); [d.ellipse([s * q.uniform(.1, .6), s * q.uniform(.2, .6), s * q.uniform(.62, .9), s * q.uniform(.62, .9)], fill=b if j % 2 else a) for j in range(4)]; T(d, s * .5, s * .12, t, N, s * .15, b); [d.rectangle([s * .22, s * (.8 + .05 * j), s * q.uniform(.5, .78), s * (.82 + .05 * j)], fill=b) for j in range(3)]
        return g
    put(18, flyer('#f0c83a', '#7a1c5a', 'LIVE MUSIC', 1)); put(19, flyer('#1f5a6a', '#f4ead0', 'ART FAIR', 2)); put(20, flyer('#f4f4f0', '#1a1a1a', 'LOST CAT', 3)); put(21, flyer('#e8502a', '#fff4e0', 'YOGA', 4))
    def tag(seed, c, w): # names scratched and sprayed: loops nobody can read
        def g(im, d, s):
            q = random.Random(seed); x, p = s * .06, []
            for j in range(9): h = q.uniform(.2, .42); p += [(x + s * .05 * math.cos(a) * 1.3 + j * 0, s * .5 + s * h * math.sin(a) * (1 if j % 2 else .7)) for a in np.linspace(-1.5, q.uniform(2.6, 4.4), 14)]; x += s * .1
            d.line(p, fill=c, width=int(s * w), joint='curve'); d.line([(s * .1, s * .86), (s * .9, s * .74)], fill=c, width=int(s * w))
        return g
    put(22, tag(3, '#e8ecee', .016)); put(23, tag(8, '#e8ecee', .012)); put(24, tag(5, '#1a1a1c', .035)); put(25, tag(12, '#c81c8a', .04)); put(26, tag(21, '#f4f4f4', .045))
    put(27, lambda im, d, s: [d.rounded_rectangle([s * x, s * y, s * (x + w), s * (y + h)], s * .02, fill=c, outline='#f4f4f4', width=4) or T(d, s * (x + w / 2), s * (y + h / 2), t, N, s * h * .5, '#ffffff') for x, y, w, h, c, t in ((.04, .1, .5, .24, '#1a1a1c', 'NOIZE'), (.42, .3, .5, .2, '#c81c24', 'EAST 9'), (.1, .5, .36, .36, '#1f8f6a', 'K7'), (.52, .56, .42, .3, '#e8a01c', 'PIGEON'))])
    put(28, lambda im, d, s: ([d.ellipse([s * (.5 + .1 * j - .05), s * (.3 - .05 * (j in (0, 1)) + .0), s * (.5 + .1 * j + .02), s * (.45 - .05 * (j in (0, 1)))], fill=(235, 238, 240, 90)) for j in (-2, -1, 0, 1)], d.ellipse([s * .3, s * .46, s * .66, s * .8], fill=(235, 238, 240, 50)))) # the mark of a hand
    put(29, lambda im, d, s: [d.rectangle([s * x, s * y, s * (x + .16), s * (y + .05)], fill=(232, 226, 200, 170)) for x, y in ((.1, .1), (.74, .12), (.12, .84), (.7, .8))]) # tape of a bill that is gone
    put(30, lambda im, d, s: (d.rectangle([s * .1, s * .1, s * .9, s * .9], fill='#f8f8f6'), [d.rectangle([s * (.24 + .04 * i), s * (.14 + .04 * j), s * (.28 + .04 * i), s * (.18 + .04 * j)], fill='#1a1a1a') for i in range(13) for j in range(13) if rnd.random() < .5 or (i < 3 or i > 9) and (j < 3 or j > 9) and (i, j) != (1, 1)], T(d, s * .5, s * .8, 'SCAN FOR MENU', B, s * .08, '#1a1a1a')))
    put(31, lambda im, d, s: (d.rectangle([s * .04, s * .3, s * .96, s * .7], fill='#f8f6ee'), T(d, s * .5, s * .42, 'NO PUBLIC', B, s * .12, '#c81c24'), T(d, s * .5, s * .58, 'RESTROOM', B, s * .12, '#c81c24')))
    a = np.asarray(o).copy(); on = a[..., 3] > 8; i = distance_transform_edt(~on, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][i[0], i[1]]; return a
def graffiti():
    """Four big pieces and four quick names, 2 x 4 fields of 512 x 128 pixels, each twice as wide as high on the wall. Grey: black outline, middle grey the paint inside, white the lights on it. The words mean nothing."""
    k, w, h = 2, 512, 256; o = Image.new('RGBA', (1024, 512)); f = lambda n, s: ImageFont.truetype(f'{FD}/{n}.ttf', int(s)); q = random.Random(41)
    for i, (word, face, size) in enumerate((('FENZO', 'EricaOne-Regular', 150), ('KUBLU', 'EricaOne-Regular', 150), ('MOOZE', 'Boldonse-Regular', 84), ('WIPSO', 'EricaOne-Regular', 150))):
        S = k * w, k * h; fill = Image.new('L', S, 0); x = 34 * k; parts = []
        for n, ch in enumerate(word): # fat letters that lean on each other
            g = Image.new('L', (260 * k, 260 * k), 0); ImageDraw.Draw(g).text((130 * k, 130 * k), ch, font=f(face, size * k * q.uniform(.92, 1.12)), fill=255, anchor='mm', stroke_width=k if i != 2 else 6 * k); g = g.rotate(q.uniform(-13, 13), Image.BICUBIC).filter(ImageFilter.GaussianBlur(4 * k)).point(lambda v: 255 if v > 122 else 0); b = g.getbbox(); parts.append((g.crop(b), x, int(128 * k - (b[3] - b[1]) / 2 + q.uniform(-14, 14) * k))); x += int((b[2] - b[0]) * .80)
        z = (w * k - 60 * k) / (x + 40 * k); img = Image.new('RGBA', S, (0, 0, 0, 0)); every = Image.new('L', S, 0); L = [(p.resize((int(p.width * z), int(p.height * min(1.12, z * 1.25)))), int(a * z), int(128 * k - p.height * min(1.12, z * 1.25) / 2 + (b - 128 * k + p.height / 2))) for p, a, b in parts]; [every.paste(255, (a, b), p) for p, a, b in L]
        fat = lambda m, r: m.filter(ImageFilter.GaussianBlur(r * k)).point(lambda v: 255 if v > 18 else 0); img.paste((236, 236, 236, 255), (0, 0), fat(every, 7)); img.paste((8, 8, 8, 255), (0, 0), fat(every, 3.6))
        for p, a, b in L:
            m = Image.new('L', S, 0); m.paste(255, (a, b), p); img.paste((8, 8, 8, 255), (0, 0), fat(m, 2.2)); y = np.linspace(152, 98, S[1])[:, None] * np.ones((1, S[0])); c = np.dstack([y] * 3 + [np.full_like(y, 255)]).astype('uint8'); img.paste(Image.fromarray(c), (0, 0), m); d = ImageDraw.Draw(img); [d.ellipse([a + p.width * u, b + p.height * v, a + p.width * u + r * k, b + p.height * v + r * k * .7], fill=(255, 255, 255, 255)) for u, v, r in ((.24, .16, 13), (.42, .13, 6))]
        d = ImageDraw.Draw(img); [d.line([(X, 190 * k), (X, q.uniform(205, 248) * k)], fill=(8, 8, 8, 255), width=int(q.uniform(1.6, 3.4) * k)) for X in [q.uniform(60, 440) * k for _ in range(5)] if every.getpixel((int(X), 188 * k))]; o.paste(img.resize((512, 128), Image.LANCZOS), ((i % 2) * 512, (i // 2) * 128))
    for i in range(4): # one line, drawn without lifting the hand: humps, loops and a tail
        img = Image.new('RGBA', (k * w, k * h), (0, 0, 0, 0)); d = ImageDraw.Draw(img); r = random.Random(70 + i); P = []; x = 50.; n = r.choice((4, 5, 6)); lean = r.uniform(.15, .5)
        for j in range(n): # strokes like letters: a stem, a bow, sometimes a loop or a spike
            H, wd, kind = r.uniform(80, 150) * (1.25 if j == 0 else 1), r.uniform(40, 74), r.randrange(4); y0 = 186.
            if kind == 0: P += [(x, y0 - H), (x - 4, y0), (x + 6, y0 - H * .5), (x + wd * .7, y0 - H * .62), (x + wd * .8, y0 - 4)]
            elif kind == 1: P += [(x + wd * .7 * (1 - math.cos(t)) / 2 + (0 if t < 3.2 else -wd * .2 * (t - 3.2) / 3), y0 - H * .5 - H * .5 * math.sin(t + .7)) for t in np.linspace(0, 6.0, 14)]
            elif kind == 2: P += [(x, y0 - H * .2), (x + wd * .36, y0 - H), (x + wd * .5, y0), (x + wd * .9, y0 - H * .9)]
            else: P += [(x + wd * .8, y0 - H * .9), (x + wd * .1, y0 - H * .75), (x + wd * .75, y0 - H * .4), (x, y0 + 4), (x + wd, y0 - 6)]
            x += wd * r.uniform(.85, 1.1)
        z = 410 / max(x, 1); P = [((a * z + (190 - b) * lean * .4 + 20) * k, b * k) for a, b in P]; X = []
        for a in range(len(P) - 1): # round the corners
            p0, p1, p2, p3 = P[max(0, a - 1)], P[a], P[a + 1], P[min(len(P) - 1, a + 2)]; X += [tuple(.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in (0, 1)) for t in np.linspace(0, 1, 10)]
        wide = r.choice((7, 9, 13)); [d.ellipse([a - wide * k / 2, b - wide * k / 2, a + wide * k / 2, b + wide * k / 2], fill=(128, 128, 128, 255)) for a, b in X]; d.line(X, fill=(128, 128, 128, 255), width=wide * k, joint='curve'); d.line([(60 * k, 226 * k), (430 * k, 212 * k), (380 * k, 232 * k)], fill=(128, 128, 128, 255), width=int(wide * k * .8), joint='curve'); o.paste(img.resize((512, 128), Image.LANCZOS), ((i % 2) * 512, 256 + (i // 2) * 128))
    a = np.asarray(o).copy(); on = a[..., 3] > 8; i = distance_transform_edt(~on, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][i[0], i[1]]; return a
def tool(): return (os.path.join(KTX, 'bin/ktx'), dict(os.environ, LD_LIBRARY_PATH=os.path.join(KTX, 'lib'))) if KTX else ('ktx', None)
if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True); L = [stickers(), graffiti()]
    for r in ROOMS:
        L += [layer(r, 'A'), layer(r, 'M')]; c = np.zeros((H, W, 4), 'uint8'); c[..., 3] = 255; c[:256, :512, :3] = flat(r, 'B'); c[:256, 512:, :3] = flat(r, 'S'); c[256:, :256, :3] = floor(*F[r]); c[256:, 256:512, :3] = ceiling(*C[r]); c[256:, 512:, :3] = np.asarray(Image.fromarray(flat(r, 'B')).filter(ImageFilter.GaussianBlur(9))); L.append(c)
    for i, a in enumerate(L): Image.fromarray(a).save(f'{WORK}/{i:02d}.png'); Image.fromarray(a).resize((W // 2, H // 2), Image.LANCZOS).save(f'{WORK}/s{i:02d}.png')
    if not KTX: print(len(L), 'pictures'); sys.exit() # only to look at
    out = os.path.join(HERE, '../../public/data/walk/shops'); os.makedirs(out, exist_ok=True); exe, env = tool()
    runs = [int(v) for v in re.search(r'FILES = \[([\d, ]+)\]', src).group(1).split(',')]; assert sum(runs) == len(L); at = 0
    for p, n in enumerate(runs):
        for q, pre in (('high', ''), ('low', 's')) if str(p) in os.environ.get('ONLY', '0123') else (): # ONLY=3: just the last file
            f = f'{out}/rooms{p}.{q}.ktx2'; subprocess.run([exe, 'create', '--format', 'R8G8B8A8_SRGB', '--assign-tf', 'srgb', '--generate-mipmap', '--threads', '2', '--layers', str(n), '--encode', 'basis-lz', '--clevel', '2', '--qlevel', os.environ.get('Q', '180'), *[f'{WORK}/{pre}{i:02d}.png' for i in range(at, at + n)], f], check=True, env=env); print(p, q, n, 'layers', os.path.getsize(f), 'bytes', flush=True)
        at += n
