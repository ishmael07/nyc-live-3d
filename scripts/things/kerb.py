"""What stands along the kerb: posts, signal faces, cabinets, call boxes, pipes, racks, meters, bins, benches, guards, kiosks. +x looks at the roadway unless a line says otherwise."""
import math, random
import numpy as np
import paint
from bake import thing
from shape import pi, tau, move, soft, curve, rect, rrect, ring, unit
from street import bolts, chain, circle, dirtypole, label, paper, sticker
import street
from PIL import Image, ImageDraw
W3 = (245, 245, 240)
def octagon(d): r = d / 2 / math.cos(pi / 8); return [(r * math.cos(a), r * math.sin(a)) for a in (np.arange(8) + .5) / 8 * tau]
def road(text, W, H, ink, font='road', squeeze=1.0):
    """Letters of the road signs, narrower where squeeze is below 1, exactly filling a box."""
    F = paint.font(font, H * 1.38); b = F.getbbox(text); im = Image.new('RGBA', (max(1, b[2] - b[0]), max(1, b[3] - b[1])), tuple(ink) + (0,)); ImageDraw.Draw(im).text((-b[0], -b[1]), text, font=F, fill=tuple(ink) + (255,)); w = min(W, im.width * H / im.height * squeeze); return im.resize((max(1, int(w)), max(1, int(H))), Image.LANCZOS)
def onto(im, a, x, y): im.paste(a, (int(x - a.width / 2), int(y - a.height / 2)), a); return im
# ---------------------------------------------------------------- what shines in the signals; the copy's colour is the light's
def leds(W, H, draw, pitch):
    """A shape made of round lamps in rows on black. pitch in pixels."""
    k = 4; m = Image.new('L', (W * k, H * k), 0); draw(ImageDraw.Draw(m), W * k, H * k); m = np.asarray(m.resize((W, H), Image.LANCZOS), float) / 255; y, x = np.mgrid[0:H, 0:W] + .5; nx, ny = max(1, round(W / pitch)), max(1, round(H / pitch)); px, py = W / nx, H / ny; cx, cy = (np.floor(x / px) + .5) * px, (np.floor(y / py) + .5) * py; on = m[np.clip(cy.astype(int), 0, H - 1), np.clip(cx.astype(int), 0, W - 1)] > .5
    d = np.hypot(x - cx, y - cy) / (min(px, py) / 2); v = on * np.clip(1.35 - d, 0, 1) + .22 * m; v = np.clip(v, 0, 1); return np.repeat(v[..., None], 3, 2)
def _hand(d, W, H):
    L = lambda x0, y0, x1, y1, w: (d.line([(x0 * W, y0 * H), (x1 * W, y1 * H)], fill=255, width=int(w * W)), [d.ellipse([a * W - w * W / 2, b * H - w * W / 2, a * W + w * W / 2, b * H + w * W / 2], fill=255) for a, b in ((x0, y0), (x1, y1))])
    for x, y in ((.33, .16), (.48, .08), (.63, .12), (.78, .24)): L(x + (x - .5) * .06, y, .5 + (x - .5) * .72, .60, .135)
    L(.10, .50, .34, .74, .15); d.ellipse([W * .24, H * .46, W * .84, H * .90], fill=255); d.rectangle([W * .34, H * .78, W * .74, H * .97], fill=255)
def _man(d, W, H):
    L = lambda P, w: [(d.line([(a * W, b * H), (c * W, e * H)], fill=255, width=int(w * W)), d.ellipse([c * W - w * W / 2, e * H - w * W / 2, c * W + w * W / 2, e * H + w * W / 2], fill=255), d.ellipse([a * W - w * W / 2, b * H - w * W / 2, a * W + w * W / 2, b * H + w * W / 2], fill=255)) for (a, b), (c, e) in zip(P, P[1:])]
    d.ellipse([W * .43, H * .02, W * .67, H * .19], fill=255); L([(.52, .27), (.50, .56)], .24); L([(.50, .27), (.28, .40), (.20, .55)], .10); L([(.56, .27), (.72, .43), (.86, .50)], .10); L([(.50, .58), (.64, .74), (.72, .95)], .14); L([(.48, .58), (.40, .78), (.18, .94)], .14)
def _digit(n):
    seg = {0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd'}[n]; P = {'a': (.18, .08, .82, .08), 'b': (.82, .08, .82, .5), 'c': (.82, .5, .82, .92), 'd': (.18, .92, .82, .92), 'e': (.18, .5, .18, .92), 'f': (.18, .08, .18, .5), 'g': (.18, .5, .82, .5)}
    def f(d, W, H):
        w = W * .24
        for s in seg: a, b, c, e = P[s]; d.line([(a * W, b * H), (c * W, e * H)], fill=255, width=int(w)); [d.rectangle([x * W - w / 2, y * H - w / 2, x * W + w / 2, y * H + w / 2], fill=255) for x, y in ((a, b), (c, e))]
    return f
def lit(t, w, h, draw, pitch=.0088, key='lit'): t.use('print_', glow=.5, rough=.3, dirt=0, img=lambda W, H: leds(W, H, draw, pitch / w * W)); t.card(key, w, h, False, 0, 0, -h / 2)
SMALL = dict(far=(20, 60, 160), cast=0, ground=False)
@thing(den=230, far=(30, 110, 460), cast=0, ground=False)
def lens(t):
    """The lit lamp of a traffic signal, 30 cm across, its middle at 0."""
    def pic(W, H): y, x = (np.mgrid[0:H, 0:W] + .5) / W * 2 - 1; r = np.hypot(x, y); a = leds(W, H, lambda d, w, h: d.ellipse([0, 0, w, h], fill=255), .0125 / .292 * W)[..., 0]; return np.repeat(np.clip((.50 + .42 * a) * (1.08 - .30 * r ** 4), 0, 1)[..., None], 3, 2)
    t.use('print_', glow=.5, rough=.12, dirt=0, img=pic)
    with t.at(0, 0, 0, 0, 90): t.prism('lit', ring(.146, t.q(20, 12, 6)), 0, .004, 0, 't', sides=False)
@thing(den=420, **SMALL)
def hand(t): lit(t, .170, .235, _hand)
@thing(den=420, **SMALL)
def walk(t): lit(t, .170, .235, _man)
def _number(n):
    def d(t): lit(t, .080, .200, _digit(n))
    d.__name__ = f'd{n}'; return thing(den=400, uses='lit leds _digit', **SMALL)(d)
D10 = [_number(n) for n in range(10)]
# ---------------------------------------------------------------- posts and their boards
def rail(t, H, key='rail', z0=0, **k):
    """Rolled steel post of the signs: a hat shaped section with holes all the way up."""
    a = [(-.042, 0), (-.042, .004), (-.023, .004), (-.015, .031), (.015, .031), (.023, .004), (.042, .004), (.042, 0), (.020, 0), (.012, .027), (-.012, .027), (-.020, 0)] if t.L < 1 else [(-.042, .002), (-.019, .004), (-.015, .031), (.015, .031), (.019, .004), (.042, .002)] if t.L < 2 else [(-.04, 0), (0, .031), (.04, 0)]
    t.sweep(key, [(-.034, 0, z0), (-.034, 0, H)], a, up=(1, 0, 0), smooth=10, caps=t.L < 1); t.decal('slots', -.003, 0, (z0 + H) / 2 + .25, .016, H - z0 - .5, nx=1, ny=round((H - z0 - .5) / .0254), share=.40, r=1, on=key, depth=0, deep=.01)
@thing(den=185, far=(10, 40, 170), cast=3, uses='dirtypole paper')
def post(t):
    """Round steel post, 60 mm across, 3.6 m."""
    n = t.q(10, 6, 3); t.use('galv', bright=.95, wear=.3, dull=.9, dirt=1.1, tint=1); t.lathe('shaft', [(.030, .02), (.030, 3.565)], n); t.lathe('cap', [(.033, 3.53), (.033, 3.575), (.021, 3.59), (0, 3.594)], t.q(10, 6, 0)); t.lathe('sleeve', [(.037, 0), (.037, .25), (.031, .262)], t.q(10, 6, 0)); t.bolt(.037, 0, .16, (1, 0, 0), .010, .012); t.bolt(-.037, 0, .16, (-1, 0, 0), .010, .016); dirtypole(t, 'shaft', lambda z: .030, 5, 6, .8, 2.0)
    if t.L < 1: t.use('stone', color='#8d887e'); t.disc('patch', 0, 0, 0, .085, 12, .008)
@thing(den=170, far=(10, 40, 150), cast=3, uses='rail')
def railpost(t):
    """The rolled post alone, 3.05 m."""
    t.use('galv', bright=.9, wear=.22, dull=.9, dirt=1, tint=1); rail(t, 3.05)
def _stop(W, H): im = Image.new('RGB', (W * 2, H * 2), (174, 20, 28)); d = ImageDraw.Draw(im); q = W * 2; o = lambda k: [((x * k + .5) * q, (.5 - y * k) * q) for x, y in octagon(1)]; d.polygon(o(1), fill=(174, 20, 28)); d.polygon(o(.975), fill=W3); d.polygon(o(.925), fill=(176, 18, 27)); onto(im, road('STOP', q * .80, q * .335, W3, 'road', .86), q / 2, q / 2); return im.resize((W, H), Image.LANCZOS)
@thing(den=215, far=(12, 50, 190), cast=3, uses='rail octagon _stop')
def stop(t):
    """Stop sign, 76 cm, its lower edge 2.1 m up."""
    t.use('galv', bright=.9, wear=.2, dull=.9, dirt=1, den=150); rail(t, 2.93); o = octagon(.76)
    with t.at(.002, 0, 2.52, 0, 1.2):
        t.use('print_', img=_stop, rough=.34, dirt=.55, fade=.10); t.plate('face', o, .003, back=None); t.use('alu', bright=.86, dirt=1.4, den=130, rough=.5); t.plate('back', o, .003, back='own', edge=False) if 0 else None
        with t.at(0, 0, 0, 180): t.plate('rear', o, .003, back=None, edge=False); t.decal('sign', .0, .16, .08, .10, .10, img=lambda W, H: sticker(W, H, 9), on='rear', turn=12, seed=3); t.decal('sign', 0, -.18, -.10, .13, .08, img=lambda W, H: sticker(W, H, 16), on='rear', turn=-7, seed=5); t.decal('text', 0, .2, -.2, .11, .04, lines=['N.Y.C. D.O.T.', '4 19'], ink='#33322f', on='rear')
        for z in (.26, -.26): t.use('galv', den=600); t.bolt(.0015, 0, z, (1, 0, 0), .009, .006)
        t.decal('dent', 0, .30, -.12, .16, .2, on='face', depth=.006); t.decal('scratches', 0, .1, -.1, .5, .4, n=10, on='face', col='#d8c7c4'); t.decal('sign', 0, -.24, -.20, .07, .07, img=lambda W, H: sticker(W, H, 25), on='face', turn=20, seed=8, worn=.4)
# ---------------------------------------------------------------- cabinets and call boxes
def warning(W, H): return paint.words([('WARNING', 1.2, 'roadb', (20, 20, 20)), ('TRAFFIC SIGNAL EQUIPMENT', .7, 'road', (30, 30, 30)), ('tampering is a crime', .6, 'roadl', (30, 30, 30))], W, H, back=(236, 196, 40))
@thing(den=150, far=(9, 36, 150), cast=7, uses='warning')
def cabinet(t):
    """Control box of a crossing, 1.36 m, its door at +x."""
    W, D, H = .62, .43, 1.36; t.use('stone', color='#98938a', dirt=1.3); t.box('foot', -.265, -.36, 0, .265, .36, .12, .014, 't'); t.use('alu', bright=.80, rough=.5, dirt=1.35, foot=.45, tint=1); t.box('body', -D / 2, -W / 2, .12, D / 2, W / 2, H, .008, 't' if t.L > 1 else '')
    if t.L < 2:
        t.prism('roof', rect(D + .07, W + .05, .012), H, H + .035, .006, 'tb'); t.box('door', D / 2, -W / 2 + .03, .17, D / 2 + .018, W / 2 - .03, H - .03, .006, ''); t.box('handle', D / 2 + .018, .185, .74, D / 2 + .040, .215, .90, .005, ''); t.lathe('lockc', [(.0, 0)], 0)
        t.use('galv', bright=.8, den=400); [t.tube('hinge', [(D / 2 + .010, -W / 2 + .018, z), (D / 2 + .010, -W / 2 + .018, z + .10)], .009, t.q(6, 4)) for z in (.26, .72, 1.16)]
    d = (1, 0, 0); X = D / 2 + .018; t.decal('slots', X, 0, .33, .34, .16, d=d, ny=7, share=.42, on='door', depth=.006); t.decal('slots', X, 0, 1.24, .26, .07, d=d, ny=3, share=.42, on='door', depth=.006); t.decal('panel', X, .2, .82, .09, .26, d=d, on='door', raise_=-.004); t.decal('fill', X, .2, .655, .026, .026, d=d, r=.013, col='#5c5a52', metal=1, on='door'); t.decal('sign', X, -.10, 1.06, .20, .10, img=warning, on='door', worn=.3)
    for i, (y, z, s) in enumerate(((-.17, .86, .10), (-.02, .80, .08), (.06, .96, .07), (-.12, .68, .09), (.04, .60, .06), (-.20, .55, .07))): t.decal('sign', X, y, z, s * 1.15, s, img=lambda W, H, q=i * 5 + 2: sticker(W, H, q), on='door', turn=(i * 37) % 30 - 15, seed=i, worn=.15 + .08 * i)
    t.decal('tagline', X, .02, .50, .46, .2, seed=31, ink='#15151a', pen=.014, spray=.5, on='door')
    for s in (-1, 1): t.decal('slots', 0, s * W / 2, 1.24, .22, .08, d=(0, s, 0), ny=4, share=.42, on='body', depth=.006); t.decal('tagline', 0, s * W / 2, .78, .36, .26, d=(0, s, 0), seed=33 + s, ink='#b32a34' if s > 0 else '#e2e2dd', pen=.016, spray=.8, on='body'); t.decal('sign', .08, s * W / 2, .50, .13, .17, d=(0, s, 0), img=lambda w, h, q=s: paint.flyer(w, h, 2 + q), on='body', worn=.5, rough=.8, seed=s)
    t.decal('tagline', -D / 2, 0, .85, .52, .34, d=(-1, 0, 0), seed=38, ink='#101014', pen=.02, spray=1, on='body'); t.decal('dent', -D / 2, .1, .4, .3, .3, d=(-1, 0, 0), on='body', depth=.01)
@thing(den=165, far=(9, 36, 130), cast=3, ground=False)
def cabinetp(t):
    """Small box strapped to a signal pole that stands at 0; the box hangs at +x, 1.5 m up."""
    x0, x1, W, z0, z1 = .125, .385, .36, 1.32, 1.98; t.use('alu', bright=.82, rough=.5, dirt=1.2, foot=0, tint=1); t.box('body', x0, -W / 2, z0, x1, W / 2, z1, .008, 'tb' if t.L < 2 else 't')
    if t.L > 1: return
    t.box('door', x1, -W / 2 + .015, z0 + .02, x1 + .014, W / 2 - .015, z1 - .02, .005, ''); t.box('drip', x0 - .005, -W / 2 - .012, z1, x1 + .03, W / 2 + .012, z1 + .014, .004, 't'); X = x1 + .014
    t.decal('sign', X, 0, 1.80, .19, .09, img=warning, on='door', worn=.2); t.decal('fill', X, .13, 1.62, .024, .024, r=.012, col='#4c4a44', metal=1, on='door'); t.decal('sign', X, -.05, 1.60, .10, .08, img=lambda W, H: sticker(W, H, 12), on='door', turn=9); t.decal('sign', X, .06, 1.45, .08, .08, img=lambda W, H: sticker(W, H, 27), on='door', turn=-14, seed=4); t.decal('slots', X, -.06, 1.40, .14, .06, ny=3, share=.4, on='door')
    t.use('galv', bright=.8, dirt=1); [t.box('strap', -.13, -.12, z, x0 + .01, .12, z + .04, .003, '') for z in (1.42, 1.82)][:0]; [t.tube('strap', [(.125 * math.cos(a), .125 * math.sin(a), z) for a in np.linspace(.75, tau - .75, t.q(14, 8))], .010, 4, squash=1.6) for z in (1.44, 1.84)]
    t.tube('pipe', soft([(.24, .07, z0), (.24, .07, 1.16), (.135, .04, 1.08), (.135, .04, .1)], .06, t.q(3, 1)), .017, t.q(8, 5)); t.tube('pipe', [(.24, -.07, z1), (.24, -.07, 2.12), (.10, -.03, 2.22)], .017, t.q(8, 5))
@thing(den=190, far=(7, 28, 110), cast=3)
def hydpost(t):
    """Steel pipe filled with concrete, 90 cm, to keep bumpers off a hydrant."""
    n = t.q(14, 8, 5); t.use('enamel', color='#1d1f1e', gloss=.4, wear=.62, thick=1.3, rust=1, tint=1, old=('#c79a16', '#8b8d8a'), foot=.4); t.lathe('pipe', [(.057, 0), (.057, .875)], n); t.lathe('rim', soft([(.057, .87), (.056, .885), (.050, .889)], .004, 1), t.q(14, 8, 0)); t.use('stone', color='#a29d92'); t.lathe('fill', soft([(.051, .886), (.036, .905), (0, .915)], .02, 1) if t.L < 2 else [(.057, .875), (0, .91)], n); t.decal('sign', .057, 0, .62, .07, .06, img=lambda W, H: sticker(W, H, 13), on='pipe', turn=8, worn=.5, deep=.06)
def fluted(n, r0, r1, flat=.5): return [((r0 if i % 2 else r1) * math.cos(i / n / 2 * tau), (r0 if i % 2 else r1) * math.sin(i / n / 2 * tau)) for i in range(n * 2)]
def _ers(W, H): return paint.words([('EMERGENCY', 1, 'roadb', (170, 24, 26)), ('FIRE   POLICE', 1.1, 'roadb', (30, 30, 34)), ('push button', .8, 'roadl', (30, 30, 34)), ('wait for answer', .8, 'roadl', (30, 30, 34))], W, H, back=(236, 236, 230))
RED = dict(color='#8f1712', gloss=.36, wear=.34, thick=1.1, rust=1, old=('#c4c2ba', '#5f1210'))
@thing(den=190, far=(8, 32, 140), cast=3, uses='_ers')
def alarm(t):
    """Red call box with two buttons on an iron post, 1.55 m; its face looks at the sidewalk (-x)."""
    n = t.q(16, 8, 5); t.use('enamel', tint=1, **RED); S = lambda p, r=.006: soft(p, r, t.q(2, 1, 1)); t.lathe('foot', S([(.185, 0), (.185, .035), (.150, .06), (.140, .10), (.115, .16), (.120, .19), (.092, .24)]) if t.L < 2 else [(.18, 0), (.1, .2)], n, sharp=50); t.lathe('shaft', [(.082, .23), (.062, .95)] if t.L < 2 else [(.1, .2), (.062, .98)], n, sharp=60); t.decal('flute', 0, 0, .6, 9, .74, n=10, depth=.005, on='shaft', deep=9)
    if t.L < 2: t.lathe('neck', S([(.062, .93), (.085, .95), (.080, .97), (.105, 1.02), (.105, 1.045)]), n, sharp=50)
    t.box('box', -.10, -.16, 1.045, .10, .16, 1.50, .016, 'b' if t.L < 2 else 't')
    if t.L < 2: t.prism('hat', rrect(.22, .345, .02, t.q(3, 1)), 1.50, 1.522, .006, 'tb'); t.lathe('dome', S([(.055, 1.52), (.05, 1.55), (.025, 1.575), (0, 1.58)], .01), t.q(12, 7))
    with t.at(-.10, 0, 0, 180):
        t.use('inox', dirt=.9, foot=0, rough=.3)
        if t.L < 2: t.box('plate', 0, -.135, 1.085, .006, .135, 1.465, .003, '')
        t.decal('sign', .006, 0, 1.405, .20, .085, img=_ers, on='plate', worn=.2, d=(-1, 0, 0) if 0 else (1, 0, 0)); t.decal('slots', .006, 0, 1.31, .10, .055, nx=7, ny=5, share=.5, r=1, on='plate'); t.decal('groove', .006, 0, 1.275, .262, .372, wide=.002, on='plate')
        for y, c in ((-.062, '#1b47a8'), (.062, '#b0151a')):
            with t.at(.006, y, 1.205, 0, 90): t.use('plastic', color=c, rough=.3, scuff=.8, foot=0, den=420); t.lathe('b' + c[1:3], S([(.036, 0), (.036, .010), (.028, .016), (0, .017)], .003), t.q(14, 7, 0))
        t.decal('text', .006, -.062, 1.138, .09, .022, lines=['POLICE'], ink='#17191c', on='plate'); t.decal('text', .006, .062, 1.138, .09, .022, lines=['FIRE'], ink='#17191c', on='plate')
    for s in (-1, 1): t.decal('text', 0, s * .16, 1.30, .15, .08, d=(0, s, 0), lines=['FIRE'], ink=None, raise_=.003, on='box')
    t.decal('sign', .10, .03, 1.28, .11, .11, img=lambda W, H: sticker(W, H, 20), on='box', turn=9); t.decal('tagline', .10, 0, 1.13, .24, .1, seed=52, ink='#e2dfd4', on='box')
@thing(den=190, far=(8, 32, 140), cast=3, uses='fluted')
def alarmold(t):
    """The older iron box: small house with a gable on a fluted post, a torch on top; door at the sidewalk (-x)."""
    n = t.q(18, 9, 5); t.use('enamel', tint=1, **RED); S = lambda p, r=.008: soft(p, r, t.q(2, 1, 1)); t.lathe('foot', S([(.200, 0), (.200, .05), (.165, .075), (.160, .20), (.172, .23), (.130, .30), (.105, .40), (.112, .43), (.088, .47)]) if t.L < 2 else [(.2, 0), (.16, .2), (.09, .45)], n, sharp=50); t.decal('leaves', 0, 0, .14, 9, .16, n=8, depth=.008, on='foot', deep=9); t.lathe('shaft', [(.080, .46), (.062, .98)], n, sharp=60); t.decal('flute', 0, 0, .72, 9, .5, n=12, depth=.005, on='shaft', deep=9)
    if t.L < 2: t.lathe('neck', S([(.062, .96), (.080, .985), (.072, 1.00), (.120, 1.05), (.120, 1.07)]), n, sharp=50)
    o = [(-.15, 1.07), (.15, 1.07), (.15, 1.40), (0, 1.52), (-.15, 1.40)]
    with t.at(0, 0, 0, 0, 90, 0) if 0 else t.at(np.array([[0, 0, 1, -.10], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])): t.prism('box', o, 0, .20, .010, 'tb')
    if t.L < 2:
        for s in (-1, 1): a = math.atan2(.12, .15); t.sweep('roof', [(-.125, s * .165, 1.392), (.125, s * .165, 1.392)], [(0, 0), (0, 0)], caps=False) if 0 else None
        for s in (-1, 1):
            q = [(s * .175, 1.385), (0, 1.525), (0, 1.55), (s * .175, 1.405)]; q = q if s < 0 else q[::-1]
            with t.at(np.array([[0, 0, 1, -.125], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])): t.prism('roof', q, 0, .25, .004, 'tb')
        t.lathe('torch', S([(.028, 1.53), (.040, 1.56), (.022, 1.59), (.045, 1.63), (.050, 1.655), (.034, 1.665)]), t.q(12, 7)); t.use('lamp', color='#e8b23a', rough=.4); t.lathe('flame', S([(.030, 1.66), (.040, 1.69), (.022, 1.73), (0, 1.765)], .01), t.q(10, 6)); t.use('enamel', tint=1, **RED)
    with t.at(-.10, 0, 0, 180):
        if t.L < 2: t.box('door', 0, -.105, 1.10, .012, .105, 1.36, .006, ''); t.use('brass', dirt=1); t.tube('pull', [(.014, -.03, 1.19), (.036, -.03, 1.19), (.036, .03, 1.19), (.014, .03, 1.19)], .006, t.q(6, 4))
        t.decal('text', .012, 0, 1.315, .17, .055, lines=['FIRE'], ink='#ece8dc', worn=.3, on='door'); t.decal('text', .012, 0, 1.262, .17, .03, lines=['PULL HOOK DOWN'], ink='#ece8dc', worn=.3, on='door'); t.decal('groove', .012, 0, 1.23, .20, .25, wide=.002, on='door')
    t.decal('text', .10, 0, 1.24, .17, .08, lines=['2417'], ink=None, raise_=.004, on='box')
# ---------------------------------------------------------------- pipes of the fire department
@thing(den=250, far=(8, 30, 100), cast=3)
def standpipe(t):
    """Two mouths on a red pipe before a wall; +x is away from the wall."""
    n = t.q(14, 8, 5); t.use('enamel', color='#a3190f', gloss=.34, wear=.36, thick=1.2, rust=1, tint=1, old=('#d9d2c0',)); S = lambda p, r=.006: soft(p, r, t.q(2, 1, 1)); t.lathe('pipe', [(.062, 0), (.062, .66)], n); t.lathe('body', S([(.064, .62), (.088, .64), (.092, .70), (.092, .80), (.070, .86), (0, .885)], .02) if t.L < 2 else [(.09, .64), (.09, .8), (0, .88)], n, sharp=70)
    if t.L < 2: t.lathe('floor', S([(.12, 0), (.12, .012), (.066, .022)]), t.q(14, 8))
    for s in (-1, 1):
        with t.at(.035, s * .045, .755, s * 28, 84):
            t.use('enamel', color='#a3190f', gloss=.34, wear=.36, thick=1.2, rust=1, tint=1); t.lathe('mouth', [(.056, .02), (.050, .11), (.058, .115), (.058, .135)], n); t.use('brass', dirt=.8)
            t.lathe('cap', S([(.058, .134), (.064, .138), (.064, .185), (.050, .196), (.016, .198), (.016, .222), (0, .224)], .003) if t.L < 2 else [(.064, .134), (.064, .19), (0, .2)], n)
            if t.L < 1: [t.box('lug', .060 * math.cos(a) - .008, .060 * math.sin(a) - .008, .145, .060 * math.cos(a) + .008, .060 * math.sin(a) + .008, .178, .003, 't') for a in (.6, 2.7, 4.8)]
        if t.L < 1: t.use('brass', dirt=1); chain(t, curve([(.205, s * .155, .715), (.17, s * .15, .60), (.10, s * .10, .62), (.075, s * .05, .70)], 10), .014, .0022)
    if t.L < 2:
        t.use('brass', dirt=.7)
        with t.at(.092, 0, .70): t.plate('sign', rrect(.115, .06, .01, 2, 0, 0), .003, back=None); t.decal('text', 0, 0, 0, .105, .05, lines=['STAND PIPE', 'FIRE DEPT'], ink='#3a1010', on='sign', worn=.2, deep=.02)
@thing(den=250, far=(8, 28, 90), cast=1, ground=False)
def sprinkler(t):
    """Brass plate on a wall (x = 0) with two mouths, 45 by 24 cm, its middle at 0."""
    t.use('brass', dirt=.9, tint=1); n = t.q(14, 8, 0)
    if t.L > 1: t.card('plate', .45, .24, False, .008, 0, -.12); return
    t.plate('plate', rrect(.45, .24, .02, t.q(3, 1), 0, 0), .010, back=None); t.decal('text', 0, 0, .092, .26, .034, lines=['AUTO SPKR'], ink=None, raise_=.002, on='plate'); t.decal('groove', 0, 0, 0, .43, .22, wide=.0025, on='plate', r=.016); [t.bolt(.005, y, z, (1, 0, 0), .007, .004, 8) for y in (-.20, .20) for z in (-.095, .095)]; S = lambda p, r=.004: soft(p, r, t.q(2, 1, 1))
    for s in (-1, 1):
        with t.at(.004, s * .105, -.012, 0, 90): t.lathe('ring', S([(.078, 0), (.078, .010), (.066, .018), (.058, .040)]), n); t.lathe('cap', S([(.060, .036), (.066, .040), (.066, .082), (.050, .092), (.016, .094), (.016, .116), (0, .118)], .003), n); [t.box('lug', .062 * math.cos(a) - .008, .062 * math.sin(a) - .008, .046, .062 * math.cos(a) + .008, .062 * math.sin(a) + .008, .076, .003, 't') for a in ((.6, 2.7, 4.8) if t.L < 1 else ())]
        if t.L < 1: chain(t, curve([(.10, s * .16, -.05), (.07, s * .185, -.125), (.03, s * .20, -.11), (.012, s * .195, -.08)], 9), .013, .002)
# ---------------------------------------------------------------- racks and meters
@thing(den=200, far=(8, 32, 120), cast=3)
def hoop(t):
    """The city's bike rack: a cast ring of 86 cm with a bar through its middle, across the kerb's line."""
    m = t.q(30, 16, 9); t.use('galv', bright=.88, wear=.3, dull=.7, dirt=1, foot=.3, tint=1); P = [(0, .40 * math.sin(a), .46 + .40 * math.cos(a)) for a in np.linspace(0, tau, m + 1)]; t.tube('ring', P, .028, t.q(9, 6, 3), squash=.8, up=(0, 0, 1)); t.box('bar', -.017, -.385, .432, .017, .385, .488, .007, 'tb' if t.L < 2 else '')
    if t.L < 2: t.disc('foot', 0, 0, 0, .095, t.q(16, 9), .014, .004); t.box('neck', -.03, -.06, .010, .03, .06, .085, .008, ''); [t.bolt(.066 * math.cos(a), .066 * math.sin(a), .014, (0, 0, 1), .011, .012) for a in (.8, 2.36, 3.93, 5.5)]
    t.decal('text', .018, .16, .46, .20, .030, lines=['NYC'], ink=None, raise_=.002, on='bar'); t.decal('sign', 0, .405, .60, .07, .05, d=(0, 1, 0), img=lambda W, H: sticker(W, H, 21), on='ring', deep=.05)
@thing(den=200, far=(8, 32, 110), cast=3)
def hoopu(t):
    """Older rack: black pipe bent to an upside down U, 90 cm high."""
    t.use('enamel', color='#191b1b', gloss=.32, wear=.5, thick=1.2, rust=1, tint=1, old=('#8b8d8a',)); P = soft([(0, -.36, .0), (0, -.36, .90), (0, .36, .90), (0, .36, 0)], .17, t.q(7, 3, 1)); t.tube('pipe', P, .0245, t.q(10, 6, 3)); t.decal('sign', 0, .1, .9, .10, .05, d=(0, 0, 1), up=(1, 0, 0), img=lambda W, H: sticker(W, H, 30), on='pipe', turn=90); t.decal('sign', .02, -.36, .55, .06, .08, img=lambda W, H: sticker(W, H, 36), on='pipe')
    if t.L < 2: [(t.box('foot', -.07, y - .07, 0, .07, y + .07, .010, .003, 't'), [t.bolt(a, y + b, .010, (0, 0, 1), .010, .012) for a in (-.045, .045) for b in (-.045, .045)]) for y in (-.36, .36)]
def _pay(W, H): return paint.words([('PAY HERE', 1.3, 'roadb', W3), ('coins  cards', .8, 'roadl', W3)], W, H, back=(22, 92, 70))
def _screen(W, H): return paint.words([('10:42 AM', 1, 'mono', (24, 34, 24)), ('PRESS ANY KEY', .8, 'mono', (24, 34, 24)), ('TO START', .8, 'mono', (24, 34, 24))], W, H, back=(150, 164, 140))
@thing(den=205, far=(8, 30, 120), cast=3, uses='_pay _screen')
def meter(t):
    """Pay station for parking, 1.75 m with its solar panel; its face looks at the sidewalk (-x)."""
    t.use('enamel', color='#23312d', gloss=.38, wear=.3, rust=.4, tint=1, base=('#8c8f90', .5, 1), dirt=1)
    if t.L < 2: t.box('foot', -.17, -.17, 0, .17, .17, .016, .004, 't'); [t.bolt(x, y, .016, (0, 0, 1), .012, .014) for x in (-.14, .14) for y in (-.14, .14)]
    t.prism('stem', rrect(.21, .24, .03, t.q(3, 2, 1)), .012, .60, .004, ''); t.prism('body', rrect(.27, .33, .035, t.q(4, 2, 1)), .58, 1.50, .012, 'tb')
    with t.at(-.135, 0, 0, 180):
        t.use('inox', rough=.28, dirt=.7, foot=0)
        if t.L < 2: t.box('front', -.002, -.135, .66, .008, .135, 1.44, .004, '')
        else: t.card('front', .27, .78, False, .002, 0, .66)
        X = .008; t.decal('sign', X, 0, 1.385, .23, .085, img=_pay, on='front', worn=.12, peel=0); t.decal('sign', X, -.035, 1.255, .15, .105, img=_screen, on='front', worn=.05, peel=0, rough=.1); t.decal('groove', X, -.035, 1.255, .16, .115, wide=.003, on='front')
        for i in range(12): t.decal('fill', X, .068 + (i % 3) * .021 - .004, 1.295 - (i // 3) * .024, .015, .017, col='#1b1c1d', r=.003, rough=.4, hgt=.0015, on='front')
        t.decal('fill', X, -.07, 1.13, .010, .034, col='#060606', r=.003, on='front'); t.decal('panel', X, -.07, 1.13, .05, .07, raise_=.004, on='front'); t.decal('fill', X, .055, 1.13, .075, .012, col='#060606', r=.004, on='front'); t.decal('panel', X, .055, 1.13, .10, .05, raise_=.005, on='front'); t.decal('fill', X, .055, 1.10, .06, .006, col='#2f9e5b', rough=.3, on='front')
        t.decal('fill', X, 0, .93, .15, .11, col='#0b0b0b', r=.02, hgt=-.01, on='front'); t.decal('text', X, 0, 1.02, .18, .03, lines=['TAKE RECEIPT'], ink='#22262a', on='front'); t.decal('sign', X, .02, .78, .19, .12, img=lambda w, h: paint.words([('2 HOUR PARKING', 1, 'roadb', (20, 100, 60)), ('9AM-7PM', 1, 'road', (20, 100, 60)), ('EXCEPT SUNDAY', .7, 'roadl', (20, 100, 60))], w, h, back=(240, 240, 236)), on='front', worn=.25); t.decal('scratches', X, 0, 1.05, .26, .7, n=16, on='front', col='#4a4a48')
    t.decal('text', .135, 0, 1.30, .20, .16, lines=['P'], font_='roadb', ink='#e9ece8', on='body', worn=.15); t.decal('text', .135, 0, 1.16, .22, .04, lines=['MUNI METER'], ink='#e9ece8', on='body'); t.decal('sign', .135, .04, .92, .10, .10, img=lambda W, H: sticker(W, H, 18), on='body', turn=-9); t.decal('tagline', .135, -.02, .78, .24, .12, seed=61, ink='#d8d8d2', on='body')
    if t.L < 2: t.use('galv', bright=.7); t.lathe('mast', [(.022, 1.49), (.022, 1.66)], t.q(10, 6))
    with t.at(.01, 0, 1.655, 0, -14):  # the panel leans south somewhere; here to one side
        t.use('alu', bright=.7, rough=.5, dirt=1); t.box('tray', -.17, -.185, 0, .17, .185, .028, .004, 'b' if t.L < 2 else ''); t.use('plastic', color='#0f1830', rough=.12, scuff=.15, dirt=1.2, foot=0, grain=0); t.prism('cell', rect(.34, .37), .02, .029, 0, 't', sides=False)
    for i in range(3): t.decal('fill', .01 + (i - 1) * .085, 0, 1.69, .003, .36, d=(-.24, 0, .97), up=(0, 1, 0), col='#9aa3b0', metal=1, rough=.4, on='cell')
