"""More that people wear: hats with a brim, berets, helmets, vests of those who work in the street, aprons, belts, what Santa needs."""
import numpy as np, scipy.ndimage as nd
from extras import *; from extras import fur_mesh, fur_picture
from tailor import piece
from look import skirt

# ------------------------------------------------------------------ hats
def skull(L, brow=.045, slope=.16, n=48, low=None, limit=.126):
    """The head as a ball, and the edge of a hat on it: brow over the eyes in front, sinking by slope per metre backwards. -> places, triangles, eyes, middle, ball, angles, edge (degrees over the horizon), weights"""
    X, F, e = scalp(L); c = np.array([0, e[1] + .085, e[2] + .035]); B = Ball(X, F, c).close(14, 12); B.R = np.minimum(B.R, limit); B.soft(9, 7); a = np.linspace(-180, 180, n + 1); el = np.zeros(n + 1); low = low or (lambda a, y: e[2] + brow - slope * (y - (e[1] - .02)))
    for _ in range(6): q = B.place(a, el, B.at(a, el)); el = np.degrees(np.arctan2(low(a, q[:, 1]) - c[2], np.hypot(q[:, 0], q[:, 1] - c[1])))
    el = nd.gaussian_filter1d(el[:-1], 1.5, mode='wrap'); el = np.r_[el, el[0]]; return X, F, e, c, B, a, el, bones(L.p, Head=1)
def clear(B, P, gap=.004):
    """Pushes places out of the head."""
    q = P - B.c; r = np.linalg.norm(q, axis=-1); a = np.degrees(np.arctan2(q[..., 0], -q[..., 1])); e = np.degrees(np.arcsin(np.clip(q[..., 2] / np.maximum(r, 1e-9), -1, 1))); return B.c + q * np.maximum(1, (B.at(a, e) + gap) / np.maximum(r, 1e-9))[..., None]
def topped(L, B, a, el, t, mat, **o): cards, skin_ = under_hat(L, B, lambda x: np.interp((x + 180) % 360 - 180, a, el)); return t.done(mat, hide=cards | skin_, **o)
def visor_net(base, long_, tilt=.16, drop=.012, wide=1.04, m=6, power=(2.4, .55), snap=0):
    """A stiff peak from the places base (from his right to his left) forwards; rows from its outer edge to the cap."""
    u = np.linspace(-1, 1, len(base)); l = long_ * (1 - np.abs(u) ** power[0]) ** power[1]; R = []
    for q in np.linspace(0, 1, m): x = base.copy(); x[:, 1] -= l * q; x[:, 0] *= 1 + (wide - 1) * q; x[:, 2] += -tilt * l * q - drop * u ** 2 * q + snap * q * q; R.append(x)
    return np.stack(R[::-1])
def ringed(P): P[:, -1] = P[:, 0]; return P
def cap(L, color='#1c2230', paint=None, brow=.037, slope=.20, brim=.072, high=.013, T=1024, seed=0, mat='hat', visor=None, button_=True, thread=None):
    """Baseball cap: six panels, stiff front, a peak with rows of stitches."""
    X, F, e, c, B, a, el, W = skull(L, brow, slope); s = np.linspace(0, 1, 12); E = el + (90 - el) * s[:, None]; A = np.broadcast_to(a, E.shape); R = B.at(A, E) + .0055 + high * np.exp(-(A / 44) ** 4) * np.sin(np.pi * np.clip(s * 1.2, 0, 1))[:, None] ** .8 + .003 * np.sin(np.pi * s)[:, None]; P = ringed(B.place(A, E, R)); P[-1] = P[-1].mean(0); u = np.linspace(0, 1, len(a)) * lengths(P[:3], 1)[-1, -1]; t = Things(T); Q = turn_in(P, .003); t.net('crown', Q, W, netuv(Q, u))
    b = np.linspace(-60, 60, 17); base = B.place(b, np.interp(b, a, el) + 1.5, B.at(b, np.interp(b, a, el) + 1.5) + .0075); t.net('visor', visor_net(base, brim), W, both=.0035)
    if button_: t.net('knob', ball_net(P[-1, 0] + [0, 0, .001], .007, 10, 6, 0), W, scale=.6)
    C = t.paint(); paint = paint or (lambda c, i: twill(c, color, None or '#%02x%02x%02x' % tuple(int(min(255, 255 * v * 1.35 + 12)) for v in hexa(color)), .0016, i, .7))
    for i, (n, q) in enumerate(C.items()): paint(q, seed + i) if n != 'visor' or not visor else twill(q, visor, visor, .0016, i, .7)
    q = C['crown']; w = u[-1]; v0, v1 = q.lo[1], q.hi[1]
    for k in range(6): x = w * ((k + .5) / 6 + (0 if k else 0)) % w; seam(q, [(x, v0), (x, v1)], deep=.0008); [stitch(q, [(x + o, v0), (x + o, v1)], thread) for o in (-.004, .004)]
    stitch(q, [(0, v0 + .012), (w, v0 + .012)], thread); q = C['visor']; [stitch(q, [(q.lo[0], q.lo[1] + .006 + k * .0085), (q.hi[0], q.lo[1] + .006 + k * .0085)], thread) for k in range(6)]; t.shade([(X, F)]); [finish_shade(q, .15) for q in C.values()]; return topped(L, B, a, el, t, mat)
def flatcap(L, paint, brow=.046, slope=.22, brim=.042, T=1024, seed=0, mat='hat'):
    """Flat cap of tweed: the crown falls forwards onto a short stiff peak."""
    X, F, e, c, B, a, el, W = skull(L, brow, slope); rim = B.place(a, el, B.at(a, el) + .006); f = np.clip(np.cos(np.radians(a)), 0, 1) ** 1.5; top = float(X[np.unique(F)][:, 2].max()) + .014; o = unit((rim - c) * [1, 1, 0]); mid = np.array([0, c[1] + .012, top]); rows = [rim, rim + o * (.010 + .012 * f)[:, None] + [0, 0, .006], rim + o * (.017 + .030 * f)[:, None] + np.stack([0 * f, 0 * f, .016 - .004 * f], 1), rim + o * (.019 + .034 * f)[:, None] + np.stack([0 * f, 0 * f, .026 - .004 * f], 1)]; b = rows[-1]
    for q in np.linspace(0, 1, 9)[1:]: x = b + (mid - b) * [q, q, 0][0:3]; x[:, :2] = b[:, :2] + (mid[:2] - b[:, :2]) * q; x[:, 2] = b[:, 2] + (top - b[:, 2]) * (1 - (1 - q) ** 1.9) + .0035 * np.sin(np.radians(a) * 5 + seed) * np.sin(np.pi * q); rows.append(x)
    P = ringed(clear(B, np.stack(rows), .004)); t = Things(T); Q = turn_in(P, .003); u = np.linspace(0, 1, len(a)) * lengths(P[2:4], 1)[-1, -1]; t.net('crown', Q, W, netuv(Q, u)); k = np.linspace(-54, 54, 15); ek = np.interp(k, a, el); t.net('visor', visor_net(B.place(k, ek + 1, B.at(k, ek + 1) + .010), brim, .30, .010, 1.02, 5, (2.2, .6)), W, both=.004); C = t.paint(); [paint(q, seed + i) for i, q in enumerate(C.values())]; q = C['crown']; v = lengths(Q, 0)[:, :-1].mean(1)[6]; seam(q, [(q.lo[0], v), (q.hi[0], v)], deep=.0008); seam(q, [(u[-1] * .999, q.lo[1]), (u[-1] * .999, q.hi[1])], deep=.0008); seam(q, [(.001, q.lo[1]), (.001, q.hi[1])], deep=.0008); q = C['visor']; stitch(q, [(q.lo[0], q.lo[1] + .005), (q.hi[0], q.lo[1] + .005)]); t.shade([(X, F)]); [finish_shade(q, .2) for q in C.values()]; return topped(L, B, a, el, t, mat)
def beret(L, color='#1a1a1d', light=None, side=1, brow=.052, slope=.30, wide=.034, T=1024, seed=0, mat='hat'):
    """Beret of felt, pulled to one side."""
    X, F, e, c, B, a, el, W = skull(L, brow, slope); rim = B.place(a, el, B.at(a, el) + .004); top = float(X[np.unique(F)][:, 2].max()) + .014; o = unit((rim - c) * [1, 1, 0]); r = np.radians(a); lean = 1 + .85 * np.sin(r) * side + .35 * -np.cos(r); mid = np.array([side * .020, c[1] + .020, top]); rows = [rim, rim + [0, 0, .012]]
    for d, z in ((.45, .016), (.85, .020), (1.0, .030), (.92, .040)): rows.append(rim + o * (wide * d * np.maximum(lean, .15))[:, None] + np.stack([0 * r, 0 * r, z - .012 * np.sin(r) * side * d], 1))
    b = rows[-1]
    for q in np.linspace(0, 1, 9)[1:]: x = b.copy(); x[:, :2] = b[:, :2] + (mid[:2] - b[:, :2]) * q; x[:, 2] = b[:, 2] + (top - b[:, 2]) * np.sin(np.pi / 2 * q) ** .9 + .004 * np.sin(r * 4 + seed + q * 3) * np.sin(np.pi * q); rows.append(x)
    P = ringed(clear(B, np.stack(rows), .004)); P[-1] = P[-1].mean(0); t = Things(T); Q = turn_in(P, .002); u = np.linspace(0, 1, len(a)) * lengths(P[3:5], 1)[-1, -1]; t.net('felt', Q, W, netuv(Q, u)); h = P[-1, 0]; t.net('stalk', tube_net(np.array([h - [0, 0, .003], h + [.001, .001, .003], h + [.003, .001, .007]]), np.array([.0022, .0020, .0014]), 6, (0, 1, 0)), W); C = t.paint(); [wool(q, color, light, seed + i, 1.3, .25) for i, q in enumerate(C.values())]; q = C['felt']; v = lengths(Q, 0)[:, :-1].mean(1)[4]; seam(q, [(q.lo[0], v), (q.hi[0], v)], deep=.0008); t.shade([(X, F)]); [finish_shade(q, .2) for q in C.values()]; return topped(L, B, a, el, t, mat)
def fedora(L, color='#3a3531', band='#17161a', brow=.036, slope=.16, brim=.054, tall=.098, T=1024, seed=0, mat='hat'):
    """Hat of felt with a brim, a ribbon and a crease in the crown."""
    X, F, e, c, B, a, el, W = skull(L, brow, slope); rim = B.place(a, el, B.at(a, el) + .005); r = np.radians(a); o = unit((rim - c) * [1, 1, 0]); t = Things(T); rows = [rim + o * (brim * q)[None].T[0] if 0 else rim + o * brim * q + np.stack([0 * r, 0 * r, q ** 1.4 * (.012 * np.abs(np.sin(r)) ** 2 - .014 * np.clip(np.cos(r), 0, 1) ** 2 + .008 * np.clip(-np.cos(r), 0, 1) ** 2)], 1) for q in np.linspace(1, 0, 6)]; t.net('brim', ringed(np.stack(rows)), W, both=.0028); ctr = np.array([0, rim[:, 1].mean(), 0]); rows = []; zt = rim[:, 2]
    for q in np.linspace(0, 1, 9): k = 1 - .17 * q ** 1.4 - .12 * smooth(.55, 1, q) * np.exp(-((np.abs(a) - 38) / 22) ** 2); x = ctr + (rim - ctr) * k[:, None] if np.ndim(k) else ctr + (rim - ctr) * k; x[:, 2] = zt + (rim[:, 2].max() + tall - zt) * q - .006 * smooth(.8, 1, q); rows.append(x)
    b = rows[-1]; m = b.mean(0)
    for q in np.linspace(0, 1, 7)[1:]: x = b + (m - b) * q; x[:, 2] = b[:, 2] + .010 * np.sin(np.pi / 2 * min(1, q * 2)) - .026 * np.exp(-(x[:, 0] / .026) ** 2) * smooth(0, .4, q) * np.exp(-((x[:, 1] - m[1] + .02) / .09) ** 2); rows.append(x)
    P = ringed(np.stack(rows)); P[-1] = P[-1].mean(0); P[1:9] = clear(B, P[1:9], .003); t.net('crown', P, W); C = t.paint(); [wool(q, color, None, seed + i, .8, .18) for i, q in enumerate(C.values())]; q = C['crown']; k = smooth(.037, .0365, q.V - q.lo[1]); q.color[:] = mix(q.color, hexa(band) * (1 + .1 * ridges(q.V / .0022))[..., None], k); q.height += .0012 * k; q.rough[:] = q.rough * (1 - k) + .6 * k; q.shade *= 1 - .3 * np.exp(-((q.V - q.lo[1] - .038) / .003) ** 2); q = C['brim']; stitch(q, [(q.lo[0], q.lo[1] + .005), (q.hi[0], q.lo[1] + .005)]); t.shade([(X, F)]); [finish_shade(q, .2) for q in C.values()]; return topped(L, B, a, el, t, mat)
def peaked(L, color='#13161f', band='#0f1118', strap_='#b8923e', visor='#0b0b0c', flare=.034, tall=.052, front=.018, brow=.044, slope=.08, corners=0, shield=None, piping=None, T=1024, seed=0, mat='hat'):
    """Cap with a wide flat top and a shiny peak: doormen, police. corners: 8 for a top with corners; shield: colour of a blank metal plate in front."""
    X, F, e, c, B, a, el, W = skull(L, brow, slope); rim = B.place(a, el, B.at(a, el) + .006); r = np.radians(a); o = unit((rim - c) * [1, 1, 0]); f = np.clip(np.cos(r), 0, 1); z0 = rim[:, 2]; up = lambda h: np.stack([0 * r, 0 * r, h * np.ones_like(r)], 1); hb = .040; oc = 1 + (.10 * np.cos(corners * r) if corners else 0 * r); w = flare * oc
    rows = [rim, rim + up(hb * .5) + o * .0015, rim + up(hb) + o * .002, rim + up(hb + .002) + o * .004, rim + up(hb + tall * .35 + front * f * .4) + o * (w * .62)[:, None], rim + up(hb + tall * .70 + front * f * .8) + o * (w * .97)[:, None], rim + up(hb + tall * .80 + front * f) + o * w[:, None], rim + up(hb + tall * .86 + front * f) + o * (w * .93)[:, None]]; b = rows[-1]; m = np.array([0, b[:, 1].mean(), b[:, 2].mean() + .002])
    for q in np.linspace(0, 1, 6)[1:]: x = b + (m - b) * q; x[:, 2] = b[:, 2] * (1 - q) + m[2] * q - .004 * np.sin(np.pi * q); rows.append(x)
    P = ringed(clear(B, np.stack(rows), .003)); P[-1] = P[-1].mean(0); t = Things(T); Q = turn_in(P, .002); u = np.linspace(0, 1, len(a)) * lengths(P[4:6], 1)[-1, -1]; t.net('cap', Q, W, netuv(Q, u)); k = np.linspace(-64, 64, 17); ek = np.interp(k, a, el); base = B.place(k, ek + 1, B.at(k, ek + 1) + .0085); t.net('visor', visor_net(base, .056, .62, .012, 1.0, 6, (2.3, .6)), W, both=.0028); s = np.interp(k, a, np.arange(len(a))); sp = base + unit((base - c) * [1, 1, 0]) * .0055 + [0, 0, .006]; t.net('strap', tube_net(sp, .0042, 6, (0, 0, 1)), W)
    for sd, n in ((0, 'l'), (-1, 'r')): t.net('knob' + n, ball_net(sp[sd], .0072, 8, 5, 0), W, scale=.5)
    if shield: h = np.array([0, rim[len(a) // 2, 1] - .012, rim[len(a) // 2, 2] + hb + .020]); v = np.linspace(-1, 1, 7); g = np.linspace(-1, 1, 7); wd = np.interp(v, [-1, -.5, .2, .8, 1], [.05, .62, 1, .92, .75]); S = np.stack([wd[:, None] * g * .021, -(.007 * (1 - g ** 2) * np.ones((7, 1))) - .010 * (v[:, None] + 1) / 2 * 0 - .006 * (v[:, None] + 1), v[:, None] * .027 + 0 * g], -1) + h - [0, .006, 0]; t.net('shield', S, W, both=.002)
    C = t.paint(); q = C['cap']; twill(q, color, None or '#%02x%02x%02x' % tuple(int(min(255, 255 * v * 1.5 + 10)) for v in hexa(color)), .0018, seed, .7); vb = lengths(Q, 0)[:, :-1].mean(1); lo, hi = vb[3], vb[5] + .001; k = smooth(hi + .0006, hi - .0006, q.V); q.color[:] = mix(q.color, hexa(band) * (1 + .15 * ridges(q.V / .0026))[..., None], k); q.height += .0008 * ridges(q.V / .0026) * k
    if piping: [q.color.__setitem__(slice(None), mix(q.color, hexa(piping), smooth(.0022, .0014, np.abs(q.V - x)))) for x in (hi, vb[9])]
    q = C['visor']; q.color[:] = hexa(visor); q.rough[:] = .16 + noise(q, .02, 3) * .03; seam(q, [(q.lo[0], q.lo[1] + .004), (q.hi[0], q.lo[1] + .004)], deep=.0005)
    for n in ('strap', 'knobl', 'knobr'): q = C[n]; q.color[:] = hexa(strap_) * (.8 + .2 * ridges((q.U + q.V) / .003))[..., None]; q.height += .0006 * ridges((q.U + q.V) / .003) * (n == 'strap'); m_ = hexa(strap_).max() > .4; q.metal[:] = m_ * .9; q.rough[:] = .32
    if shield: q = C['shield']; q.color[:] = hexa(shield); q.metal[:] = 1; q.rough[:] = .28; d = np.hypot((q.U - (q.lo[0] + q.hi[0]) / 2) / .021, (q.V - (q.lo[1] + q.hi[1]) / 2 - .004) / .027); q.height += .0012 * smooth(.55, .45, d) + .0008 * np.exp(-((d - .78) / .05) ** 2)
    t.shade([(X, F)]); [finish_shade(q, .15) for q in C.values()]; return topped(L, B, a, el, t, mat)
def bikehelmet(L, color='#1b1d20', second='#0c0d0e', T=1024, seed=0, mat='hathelmet'):
    """Helmet of a cyclist: a smooth shell with long holes, two straps to the chin."""
    X, F, e, c, B, a, el, W = skull(L, low=lambda a, y: e_z(a)) if 0 else skull(L, .056, .30); s = np.r_[0, .02, np.linspace(.08, 1, 12)]; E = el + (90 - el) * s[:, None]; A = np.broadcast_to(a, E.shape); g = smooth(0, .22, s)[:, None]; R = B.at(A, E) + .007 + .024 * g + .012 * smooth(110, 180, np.abs(A)) * g + .006 * np.sin(np.radians(E)) * g; P = ringed(B.place(A, E, R)); P[-1] = P[-1].mean(0); t = Things(T); Q = turn_in(P, .004); t.net('shell', Q, W, netuv(Q, np.linspace(0, 1, len(a)) * lengths(P[3:5], 1)[-1, -1])); rd = Round(X, F, c[1], e[2] - .16, e[2] + .06); rd.fill()
    for sd, n in ((1, 'l'), (-1, 'r')):
        for a0, m_ in ((68, ''), (112, 'b')): v = np.linspace(0, 1, 11); an = sd * (a0 + ((78 if a0 < 90 else 84) - a0) * smooth(0, .55, v) + (17 - 80) * smooth(.5, 1, v)); z = e[2] + .045 * (1 - v) - .135 * v ** 1.15 + .018 * smooth(.6, 1, v) * 0; r = np.array([rd.at(x, y) for x, y in zip(an, z)]) + .0035; C_ = np.stack([np.sin(np.radians(an)) * r, c[1] - np.cos(np.radians(an)) * r, z], 1); T_ = unit(np.gradient(C_, axis=0)); N_ = unit((C_ - [0, c[1], 0]) * [1, 1, 0]); S_ = unit(np.cross(T_, N_)); st = np.stack([C_ - S_ * .007, C_ + S_ * .007], 1); st = st if sd < 0 else st; t.net('strap' + n + m_, st, W, both=.0015)
    C = t.paint(); q = C['shell']; q.color[:] = hexa(color) * (1 + noise(q, .05, 3) * .03)[..., None]; q.rough[:] = .30; t.shade([(X, F)]); x, y, z = [q.X3[..., i] - (c[i] if i else 0) for i in range(3)]; u = np.arctan2(x, np.maximum(z, .001) + .05) / .30; k = np.abs(u - np.round(u)); along = np.degrees(np.arctan2(-y, np.maximum(z, .001))); hole = np.maximum.reduce([smooth(.24, .18, k) * smooth(w, w - 5, np.abs(along - m_)) for m_, w in ((40, 21), (-12, 24), (-62, 18))]) * smooth(.020, .032, z); hole = nd.gaussian_filter(hole, 1); q.height -= .010 * hole; q.color[:] = mix(q.color, hexa(second) * .6, smooth(.35, .7, hole)); q.shade *= 1 - .75 * hole; q.rough[:] += .5 * hole; e_, _ = near(q, q.lines['low'], .03); vv = q.V - q.lo[1]; q.color[:] = mix(q.color, hexa(second), smooth(.020, .018, vv))
    for n, q in C.items():
        if n != 'shell': plain(q, '#17181a', None, 3, .0016)
    [finish_shade(q, .15) for q in C.values()]; return topped(L, B, a, el, t, mat)
def santahat(L, red='#8f1720', T=1024, seed=0, mat='hat', side=1):
    X, F, e, c, B, a, el, W = skull(L, .040, .22); rim = B.place(a, el, B.at(a, el) + .008); m0 = rim[:-1].mean(0); r0 = float(np.hypot(rim[:-1, 0], rim[:-1, 1] - m0[1]).mean()); r = np.radians(a); ring_ = np.stack([np.sin(r), -np.cos(r), 0 * r], 1); way = np.array([(0, 0, .0), (0, .002, .035), (0, .006, .070), (.004, .012, .102), (.020, .020, .130), (.052, .030, .142), (.088, .040, .128), (.112, .048, .094), (.124, .052, .052), (.130, .054, .010)]) * [side, 1, 1] + m0; rad = np.array([1.02, 1.05, 1.0, .88, .68, .50, .36, .26, .18, .11]) * r0; T_ = unit(np.gradient(way, axis=0)); rows = [rim]
    for i in range(1, len(way)): d = T_[i]; x_ = unit(np.array([d[2], 0, -d[0]])) if abs(d[2]) > .05 or abs(d[0]) > .05 else np.array([1., 0, 0]); y_ = np.cross(d, x_); q = way[i] + rad[i] * (np.sin(r)[:, None] * x_ - np.cos(r)[:, None] * -y_ * -1); rows.append(q)
    for i in range(1, len(rows)):
        if np.linalg.norm(rows[i][len(a) // 2] - rows[i - 1][len(a) // 2]) > np.linalg.norm(rows[i][0] - rows[i - 1][len(a) // 2]) + .001: rows[i] = rows[i][::-1]
    P = np.stack(rows); P[:5] = clear(B, P[:5], .006); w = wobble(len(a), seed, 5); P[3:-1] += (unit(P[3:-1] - way[3:-1, None]) * (w[None, :, None] * .006)); P = ringed(P); t = Things(T); t.net('bag', P, W, netuv(P, np.linspace(0, 1, len(a)) * lengths(P[1:3], 1)[-1, -1])); h = np.linspace(-1, 1, 7); prof = np.stack([.016 * np.sqrt(np.clip(1 - h ** 2 * .96, 0, 1)), h * .028], 1); o = unit((rim - m0) * [1, 1, 0]); t.net('fluff', ringed(np.stack([rim + o * (d - .001) + [0, 0, z + .010] for d, z in prof])), W); t.net('pom', ball_net(way[-1] - [0, 0, .012], .030, seed=3), W); C = t.paint(); fleece(C['bag'], red, 2); [pile(C[n], '#d9d6cf', '#f6f4ef', .0075, 4, 2.0) for n in ('fluff', 'pom')]; t.shade([(X, F)]); [finish_shade(q, .2) for q in C.values()]; return topped(L, B, a, el, t, mat)
def beard(L, colors=('#b5b0a6', '#d8d4cb', '#f6f4ef'), long_=.085, seed=5, mat='furbeard'):
    """White beard and moustache of hair cards that grow from the jaw."""
    X, _, e = scalp(L); p = L.p; b = p.BI[np.arange(len(p.P)), p.BW.argmax(1)]; op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); F = p.F[~op & (p.J[b, 2] > p.J[p.at['Neck'], 2] + .01)[p.F].all(1)]; c = np.array([0, e[1] + .085, e[2] - .01]); B = Ball(X, F, c).soft(3, 2); m = Mesh()
    def row_(an, ev, l, lift): C = B.place(an, ev, B.at(an, ev) + .001); N = unit(C - c); d = np.array([0, 0, -1.0]); t_ = unit(d - N * (N @ d)[:, None] + d * .25); out_ = unit(t_ * (1 - lift) + N * lift); f = np.gradient(C, axis=0); return C, out_, unit(np.cross(f, out_)), from_body(L, C), l      # combed down along the skin
    a = np.linspace(-82, 82, 31); q = np.abs(a); K = [0, 14, 30, 50, 82]; parts = [row_(a, np.interp(q, K, [-52, -52, -50, -36, -8]), 1.05, .50), row_(a, np.interp(q, K, [-46, -46, -42, -28, -2]), 1.0, .36), row_(a * .94, np.interp(q, K, [-41, -41, -35, -21, 3]), .90, .30), row_(a * .86, np.interp(q, K, [-37, -36.5, -28, -14, 4]), .66, .26)]; b = np.linspace(-24, 24, 11); parts.append(row_(b, -20.5 - 8 * (np.abs(b) / 24) ** 1.6, .40, .34))
    for i, (C, O, D, w, l) in enumerate(parts):
        q = fur_mesh([(C, O, D, w)], long_=long_ * l, wide=.042, step=.012, rows=((-7, .95), (9, 1.0)), roll=.003, droop=.10, seed=seed + i); m.add(q.P, q.N, q.F, q.W, q.UV)
    from garments import Garment
    return Garment(m.done(), fur_picture(*colors, seed=seed, n=1200), mat, 1)

# ------------------------------------------------------------------ over the coat
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def letters(c, text, mid, high, color='#e9e9e4', back=True, rough=.55, wide=1.0):
    """Plain capital letters on a chart that knows where its pixels are (X3), printed on the flat cloth: folds bend them, but none is lost in one. mid: (x, z) of their middle, seen from behind or from the front."""
    from PIL import ImageDraw, ImageFont
    f = ImageFont.truetype(FONT, 160); b = f.getbbox(text); im = Image.new('L', (b[2] - b[0] + 20, b[3] - b[1] + 20)); ImageDraw.Draw(im).text((10 - b[0], 10 - b[1]), text, 255, f); A = np.asarray(im, np.float32) / 255; k = (b[3] - b[1]) / high; side = -1 if back else 1
    x, z = (c.X3[..., 0] - mid[0]) * side, c.X3[..., 2] - mid[1]; ok = c.inside & (c.N3[..., 1] * side < -.1); near = ok & (np.hypot(x, z) < max(.035, high * 1.2)); M = np.stack([x[near], z[near], np.ones(near.sum())], 1); q = np.linalg.lstsq(M, np.stack([c.U[near], c.V[near]], 1), rcond=None)[0]      # where that place is on the pattern, and which way is up there
    u, _, w = np.linalg.svd(q[:2].T); R = u @ w; e = np.stack([c.U - q[2, 0], c.V - q[2, 1]], -1) @ R; u, v = e[..., 0] * k / wide + A.shape[1] / 2, -e[..., 1] * k + A.shape[0] / 2; m = nd.map_coordinates(A, [v, u], order=1, cval=0) * c.inside; c.color[:] = mix(c.color, hexa(color), m * .95); c.rough[:] = c.rough * (1 - m) + rough * m; c.height += .0003 * m; return m
def tape(c, d, wide=.050, color='#c3c7cb', edge=None, rough=.34):
    """A strip that throws light back; d: distance from its middle line."""
    k = smooth(wide / 2 + .0006, wide / 2 - .0006, d)
    if edge: e = smooth(wide / 2 + .0126, wide / 2 + .0114, d) * (1 - k); c.color[:] = mix(c.color, hexa(edge), e); c.height += .0004 * e
    g = .94 + .06 * ridges((c.U + c.V) / .004) * ridges((c.U - c.V) / .004); c.color[:] = mix(c.color, hexa(color) * g[..., None], k); c.rough[:] = c.rough * (1 - k) + rough * k; c.height += .0006 * k; c.shade *= 1 - .25 * np.exp(-((d - wide / 2) / .002) ** 2)
def overcoat_net(L, coat='coat', soft=6, lift=.011):
    """The outside of what is worn on the trunk as one net without seams, smoothed: vests and the like are cut from it. -> places, triangles, weights"""
    q = next(q for q in L.parts if q[0] == coat); P, F = q[1], q[3][:q[7]] if q[7] else q[3]; w = np.zeros((len(P), len(L.p.bones)), F32); np.add.at(w, (np.arange(len(P))[:, None], q[5].astype(int)), q[6]); first = weld(P); F = first[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])]; from block import ARM; arm = w[:, [i for i, b in enumerate(L.p.bones) if any(k in b for k in ARM)]].sum(1); F = F[(arm[F].mean(1) < .62)]; u, i = np.unique(F, return_inverse=True); X, F, w = P[u], i.reshape(-1, 3), w[u]; from drape import neighbours; import scipy.sparse as sp
    A = neighbours(len(X), F); A = sp.diags(1 / np.maximum(1, np.asarray(A.sum(1)).ravel())) @ A
    for _ in range(soft): X = .5 * X + .5 * (A @ X)
    P0 = P[u]; X = X + normals(X, F) * lift
    for _ in range(4):                                                                 # it hangs over buttons, folds and quilted ribs, not in between
        n = normals(X, F); o = rays(P0, F, X - n * .004, n, .06); up = np.where(o < .055, o + lift * .55, 0); g = up
        for _ in range(3): g = np.maximum(up, .4 * g + .6 * (A @ g))
        X = X + n * g[:, None]; X = .75 * X + .25 * (A @ X)
    return X, F, w
def vest_over(L, color='#c6d92b', trim='#d9571c', hem=None, tape_=None, zs=(1.14, 1.02), text=None, neck=None, T=1024, seed=0, mat='coatvest', shoulder=.168, straps=.128, silver='#c3c7cb', name=None):
    """Safety vest over the jacket: two bands round the body, one over each shoulder."""
    p = L.p; f = p.build == 'f'; from block import Marks; m = Marks(p.build); P, F, w = overcoat_net(L); x, y, z = P.T; dz = -.06 if f else 0; hem = hem or (.90 + dz * .5); neck = neck or 1.27 + dz; shoulder += -.022 * f; straps += -.015 * f; arm = shoulder + .42 * np.maximum(0, 1.45 + dz - z) - np.abs(x); ys = m.y(z); V = np.abs(x) - (z - neck) * (.50 if not f else .46); N = np.hypot(x / (.122 - .012 * f), (z - (1.580 + dz)) / .098) - 1; L_ = []
    for s, n in ((1, 'left'), (-1, 'right')): L_.append(piece(n, P, F, dict(ys=ys - y, arm=arm, hem=z - hem, mid=s * x + 1e-5, neck=V), lambda t, q: t))
    L_.append(piece('back', P, F, dict(ys=y - ys, arm=arm, hem=z - hem, neck=N), lambda t, q: t)); t = Things(T)
    for q in L_: tb, b, _ = nearest_(P, F, q.P); ww = (b[..., None] * w[F[tb]]).sum(1); t.sheet(q.name, q.P, q.F, q.U, ww, {n: q.U[i] for n, i in q.lines}, both=.0025)
    C = t.paint(); k = Trunk(L); t.shade([(k.P, k.F)])
    for i, c in enumerate(C.values()):
        plain(c, color, None, i, .0024, .9, .62, fleck=.16); x, z = c.X3[..., 0], c.X3[..., 2]
        for zb in zs: tape(c, np.abs(z - zb), .050, silver, tape_ or trim)
        up = np.where(z > max(zs) + .025, np.abs(np.abs(x) - straps), 9); tape(c, up, .050, silver, tape_ or trim)
        for l, U in c.lines.items():
            if l != 'ys': e, _ = near(c, U, .03); g = smooth(.0095, .0088, e); c.color[:] = mix(c.color, hexa(trim if l != 'mid' else '#1a1a1a'), g); c.height += .0007 * g; stitch(c, beside(c, U, .0095))
        if text and c.name == 'back': letters(c, text, (0, (zs[0] + 1.42 + dz) / 2 + .01), .055, '#23262b')
        c.height += noise(c, .05, 20 + i) * .0022 + noise(c, .018, 30 + i) * .0008; finish_shade(c, .2)
    return t.done(mat)
def nearest_(P, F, Q):
    from tailor import nearest
    return nearest(P, F, Q, .3, .04)
def cover(L, over, mats_=('coat',), reach=.045, edge=.014):
    """Takes away what lies under a piece worn over it (away from its edges): nothing can come through."""
    P, F = [(q[1], q[3]) for q in L.parts if q[0] == over][-1]; w = weld(P)[F]; e = np.sort(np.concatenate([w[:, [0, 1]], w[:, [1, 2]], w[:, [2, 0]]]), 1); u, k = np.unique(e, axis=0, return_counts=True); rim = P[u[k == 1]]; rim = np.concatenate([rim[:, 0] * (1 - t) + rim[:, 1] * t for t in (0, .33, .67)]); far = cKDTree(rim); n = 0
    for i, q in enumerate(L.parts):
        if q[0] not in mats_: continue
        x, f = q[1], q[3]; N = normals(x, f, weld(x)); S = [x[f].mean(1)] + [x[f[:, j]] * .8 + x[f].mean(1) * .2 for j in range(3)]; D = unit(N[f].mean(1)); arm = [i for i, b in enumerate(L.p.bones) if any(k in b for k in ('UpperArm', 'Forearm', 'Hand'))]; go = (np.abs(D[:, 2]) < .62) & ((np.asarray(q[6]) * np.isin(q[5], arm)).sum(1)[f].mean(1) < .5)      # a sleeve hangs beside it, not under it
        for s_ in S: h = rays(P, F, s_ - D * .012, D, reach + .012); go &= h < reach + .011; go &= far.query(s_ + D * np.minimum(h, reach)[:, None])[0] > edge
        n += int(go.sum()); L.parts[i] = (*q[:3], f[~go], *q[4:7], int((~go[:q[7]]).sum()) if q[7] else 0)
    return n
def beneath(L, over='scarf', back=.03, reach=.05, edge=.010):
    """Triangles of the body's own clothes under a scarf that is tucked in, also those that stand out through it."""
    p = L.p; P, F = [(q[1], q[3]) for q in L.parts if q[0] == over][-1]; w = weld(P)[F]; e = np.sort(np.concatenate([w[:, [0, 1]], w[:, [1, 2]], w[:, [2, 0]]]), 1); u, k = np.unique(e, axis=0, return_counts=True); rim = P[u[k == 1]]; far = cKDTree(np.concatenate([rim[:, 0] * (1 - t) + rim[:, 1] * t for t in (0, .33, .67)])) if len(rim) else None
    x = L.X[p.F]; lo, hi = P.min(0) - .03, P.max(0) + .03; mid = x.mean(1); go = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'body']) & (mid > lo).all(1) & (mid < hi).all(1); i = np.nonzero(go)[0]; D = unit(L.N[p.F[i]].mean(1)); D[:, 2] *= .3; D = unit(D); ok = np.ones(len(i), bool)
    for s_ in [mid[i]] + [x[i, j] * .85 + mid[i] * .15 for j in range(3)]:
        h = rays(P, F, s_ - D * back, D, reach + back); ok &= h < reach + back - .001
        if far is not None: ok &= far.query(s_ + D * (np.minimum(h, reach + back) - back)[:, None])[0] > edge
    go[i[~ok]] = False; return go
def soak(L, over='scarf', reach=.05, dark=.75):
    """The shirt behind a scarf takes on the colour of the wool: a gap between its two ends is not white then."""
    from dye import paint
    p = L.p; P, F = [(q[1], q[3]) for q in L.parts if q[0] == over][-1]; x = L.X[p.F]; mid = x.mean(1); c = L.pics[over][0]; c = np.median(np.asarray(c)[..., :3].reshape(-1, 3)[::97], 0) * dark; top = p.J[p.at['Neck']][2] - .02
    for m in [m for m in range(len(p.mats)) if p.part(m) == 'body']:
        i = np.nonzero((p.M == m) & (mid > P.min(0) - .02).all(1) & (mid < P.max(0) + .02).all(1) & (mid[:, 2] < top) & (mid[:, 1] < p.J[p.at['Neck']][1]))[0]
        if not len(i): continue
        D = unit(L.N[p.F[i]].mean(1)); D[:, 2] *= .3; D = unit(D); n = sum((rays(P, F, s_ - D * .03, D, reach + .03) < reach + .029).astype(int) for s_ in [mid[i]] + [x[i, j] * .85 + mid[i] * .15 for j in range(3)]); i = i[n >= 2]
        if len(i): a = p.own(m); k = paint(p, p.F[i], *a.shape[:2])[..., None]; a[..., :3] = a[..., :3] * (1 - k) + c * k
def hanging(T, Z, wide=5, soft=4, slope=.10):
    """Depth of the front of the dressed body as cloth sees it that hangs down from it: a picture (rows: height)."""
    D = nd.gaussian_filter(nd.minimum_filter(fill(T.front.D), wide), soft); r = T.front.res
    for i in range(D.shape[0] - 2, -1, -1): D[i] = np.minimum(D[i], D[i + 1] + slope * r)
    return D
def apron(L, paint, top=1.30, waist=1.07, hem=.62, wide=(.25, .45, .43), T=1024, seed=0, mat='coatapron', pocket=True, strings=None):
    """Apron with a bib over whatever is worn, tied behind."""
    k = Trunk(L); p = L.p; f = p.build == 'f'; dz = -.05 if f else 0; top, waist = top + dz, waist + dz * .5; D = hanging(k, None); z = np.linspace(hem, top, 24); w = np.interp(z, [hem, waist - .02, waist + .05, top], [wide[2], wide[1], wide[1] * .72, wide[0]]); u = np.linspace(-.5, .5, 19); X = u * w[:, None]; Z = np.broadcast_to(z[:, None], X.shape); Y = k.front.at(X, Z, D) - .007; low = smooth(waist, hem, z)[:, None]; Y = Y - low * .010 * np.sin(u * 14 + seed) - low * .012 * np.abs(u); Y = np.maximum(Y, k.front.at(0 * X, Z, D) - .03); Y = Y + .085 * (2 * np.abs(u)) ** 2.6 * smooth(top, waist - .05, z)[:, None]; Y = np.minimum(Y, k.front.at(X, Z, D) - .007); P = np.stack([X, Y, Z], -1); W = from_body(L, P.reshape(-1, 3), quads(np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2])), 8); W = skirt(W, P.reshape(-1, 3), p.at, np.zeros(len(W)), leg1=max(.55, hem)); t = Things(T); t.net('cloth', P, W, both=.0025); a, b = P[-1, 1], P[-1, -2]; S = joint(L, 'L UpperArm'); n = L.A[p.at['Neck']][:, :3] @ p.J[p.at['Neck']] + L.A[p.at['Neck']][:, 3]
    way = [a, a + [-.012, .01, .10], (-.082, n[1] - .035, n[2] - .005), (0, n[1] + .085, n[2] + .012), (.082, n[1] - .035, n[2] - .005), b + [.012, .01, .10], b]; G = strap(k, way, .020, .003, flat=3, thick=.0012); t.net('loop', G, from_body(L, G.reshape(-1, 3))); i = int(np.argmin(np.abs(z - waist))); a, b = P[i, 0], P[i, -1]; g = np.radians(np.linspace(62, 298, 9)); r = .19; way = [b] + [(np.sin(q) * r, .02 - np.cos(q) * r * .8, waist) for q in g] + [a]; G = strap(k, way, .020, .003, flat=3, thick=.0012); t.net('strings', G, from_body(L, G.reshape(-1, 3))); C = t.paint(); [paint(c, seed + i) for i, c in enumerate(C.values())]; c = C['cloth']
    for q in ('left', 'right', 'low', 'high'): stitch(c, beside(c, c.lines[q], .010))
    if pocket: o = np.array([(c.lo[0] + c.hi[0]) / 2, c.lo[1] + (waist - .16 - hem)]); q = rect(o, .30, .17, 0, .01); patch(c, q, .0014); stitch(c, inset(q, .005)); seam(c, [o + [0, -.08], o + [0, .08]], deep=.0004)
    c.height += noise(c, .06, 9) * .004 * smooth(c.lo[1] + .7, c.lo[1], c.V); t.shade([(k.P, k.F)]); [finish_shade(c, .2) for c in C.values()]; return t.done(mat)
def girdle(L, z=1.05, wide=.055, color='#121212', buckle='#c79a3a', T=512, seed=0, mat='hardbelt', size=(.040, .036)):
    """A belt over the coat with a big buckle."""
    k = Trunk(L); g = np.radians(np.linspace(180, -180, 17)); m = float(np.nanmean([k.front.at(0, z), k.back.at(0, z)])); way = [(np.sin(q) * .22, m - np.cos(q) * .19, z) for q in g]; G = strap(k, way, wide, .005, thick=.005); G[-1] = G[0]; t = Things(T); W = from_body(L, G.reshape(-1, 3), quads(np.arange(G.shape[0] * G.shape[1]).reshape(G.shape[:2])), 6); t.net('belt', G, W); y = float(np.nanmin(G[:, :, 1])); c0 = np.array([0, y - .004, z]); a = np.linspace(0, 2 * np.pi, 25); q = lambda v: np.sign(v) * np.abs(v) ** .3; C_ = c0 + np.stack([q(np.cos(a)) * size[0], 0 * a - .001, q(np.sin(a)) * size[1]], 1); wt = W.reshape(G.shape[0], G.shape[1], -1)[len(G) // 2, G.shape[1] // 2]; t.net('frame', tube_net(C_, .0055, 6, (0, 1, 0)), wt); t.net('pin', tube_net(np.array([c0 + [-size[0], -.003, 0], c0 + [0, -.006, 0], c0 + [size[0], -.003, 0]]), .0032, 6, (0, 0, 1)), wt); C = t.paint(); leather(C['belt'], color, 2, .0028, .5, .30)
    for n in ('frame', 'pin'): C[n].color[:] = hexa(buckle); C[n].metal[:] = 1; C[n].rough[:] = .25
    t.shade([(k.P, k.F)]); [finish_shade(c, .15) for c in C.values()]; return t.done(mat)
def cubebag(L, color='#c2381c', trim='#111214', size=(.200, .160, .205), T=1024, seed=0, mat='bag'):
    """Stiff square bag that keeps food warm, on the back of somebody who delivers it."""
    q = backpack(L, color, color, trim, size, None, mat, 'nylon', T, seed, .15, shape='cube'); return q
def guitarbag(L, color='#17181b', trim='#0d0e10', T=1024, seed=0, mat='bag'): return backpack(L, color, color, trim, (.190, .062, .50), 1.20, mat, 'nylon', T, seed, .35, shape='guitar')

# ------------------------------------------------------------------ hair
def bare_head(p, bun=True):
    """Triangles of somebody's own hair that stands off the head: cards (not the lashes) and pieces like buns, which have a place of their own in the picture of the head."""
    hd = next(m for m in range(len(p.mats)) if p.part(m) == 'head'); mid = p.P[p.F].mean(1); near = np.minimum(*[np.linalg.norm(mid - p.J[p.at[n]], axis=1) for n in ('LEye', 'REye')]); op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); uv = p.UV[p.F].mean(1); e = p.J[p.at['LEye']]; throat = (mid[:, 2] < e[2] - .085) & (mid[:, 1] < e[1] + .12); return op & (near > .036) | bun & (p.M == hd) & (uv[:, 1] < .40) & (uv[:, 0] > .345) & ~throat      # the throat has its place there too: an open collar shows it
def plaits(color, light, T=1024, n=6, long_=.46, wide=.070, seed=0):
    """Four strips side by side with n plaits each that hang down (scalp at the bottom edge of the picture). Colour with holes, normal, shade."""
    g = np.random.default_rng([seed, 78]); S = T * 2; v, u = np.mgrid[0:S, 0:S].astype(F32); x = (u + .5) / S * 4 * n; i = x.astype(int); y = (1 - (v + .5) / S) * long_; end = long_ * g.uniform(.80, .985, 4 * n)[i]; w0 = wide / n; amp = g.uniform(.02, .10, 4 * n)[i]; ph = g.uniform(0, 6.28, 4 * n)[i]; c = (x - i - .5) + amp * np.sin(y / long_ * g.uniform(3, 8, 4 * n)[i] + ph) * smooth(.03, .14, y)
    half_ = .47 * smooth(-.004, .012, y) * (1 - .38 * smooth(end - .075, end, y)) * (1 - .10 * smooth(.12, .30, y)); q = np.clip(np.abs(c) / half_, 0, 1.6); body = np.sqrt(np.clip(1 - q * q, 0, 1)); step = w0 * 1.05; side = np.sign(c); t = y / step + .5 * (side > 0) - q * .42 + ph; f = t % 1; lobe = np.clip(np.sin(np.pi * f), 0, 1) ** .7; hair = .5 + .5 * np.sin((c * side * 2.2 + f * .8) * 34 + ph * 3); h = body * (.55 + .45 * lobe) + .05 * hair * body; al = smooth(1.02, .94, q) * smooth(end, end - .002, y); al = np.maximum(al, y < .007)
    a, b = hexa(color), hexa(light); m = np.clip(.15 + .75 * lobe * body + .25 * (hair - .5), 0, 1) * g.uniform(.65, 1.1, 4 * n)[i]; col = a + (b - a) * m[..., None]; ends = smooth(end - .012, end - .004, y); col = col * (1 - .35 * ends[..., None]); sh = np.clip((.35 + .65 * lobe) * (.45 + .55 * body) + .12, 0, 1) * (1 - .30 * smooth(.02, 0, y)); px = 4 * wide / S; H = nd.gaussian_filter(h, 1.0) * w0 * .50; gx, gy = np.gradient(H, px, axis=1), np.gradient(H, long_ / S, axis=0); N = unit(np.stack([-gx, gy, np.ones_like(gx)], -1))
    red = lambda A: A.reshape(T, 2, T, 2, -1).mean((1, 3)); al = np.clip(red(al), 0, 1); near = nd.distance_transform_edt(al[..., 0] < .3, return_distances=False, return_indices=True); col = red(col)[tuple(near)]; N = unit(red(N))[tuple(near)]; sh = red(sh)[tuple(near)]
    return np.dstack([col * 255, al * 255]).clip(0, 255).astype(U8), (N * 127.5 + 127.5).clip(0, 255).astype(U8), np.dstack([sh * 255, np.full((T, T), 148), np.zeros((T, T))]).clip(0, 255).astype(U8)
def braids(L, color='#120f0d', light='#2f2620', long_=.44, seed=0, mat='furbraids', part=.004):
    """Many thin plaits from a parting in the middle down over the shoulders: strips that lie on the scalp and then hang."""
    from garments import Garment
    p = L.p; X, F, e = scalp(L); mid = X[p.F].mean(1); away = bare_head(p) | np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) != 'body']) & (mid[:, 1] > e[1] + .152) & (mid[:, 2] > e[2] - .055); hd = p.BI[np.arange(len(p.P)), p.BW.argmax(1)] == p.at['Head']; op = np.isin(p.M, [m for m in range(len(p.mats)) if p.part(m) == 'opacity']); F = p.F[~op & ~away & hd[p.F].all(1)]; c = np.array([0, e[1] + .085, e[2] + .03]); B = Ball(X, F, c).soft(4, 4); g = np.random.default_rng([seed, 77]); W1, W2, W3 = bones(p, Head=1), bones(p, Neck=.5, Spine2=.5), bones(p, Spine2=1.0); keep = L.keep.copy(); L.keep &= ~away; G, D = L.field((-.26, c[1] - .26, e[2] - .55), (.26, c[1] + .24, e[2] + .17)); L.keep = keep; m = Mesh(); k = 0; k_ = Neck(L)
    unit_ = lambda fi, s: np.array([s * part * 9, -np.cos(np.radians(fi)), np.sin(np.radians(fi))]); to = lambda a, ev: np.array([np.sin(np.radians(a)) * np.cos(np.radians(ev)), -np.cos(np.radians(a)) * np.cos(np.radians(ev)), np.sin(np.radians(ev))])
    for layer in range(2):
        cuts = np.linspace(0, 1, 6 - layer)                                            # strips from the forehead to the back of the head
        for side in (1, -1):
            for j in range(len(cuts) - 1):
                u = np.linspace(cuts[j] - .012, cuts[j + 1] + .012, 4); l = long_ * g.uniform(.94, 1.05) * (1 - .12 * layer); R = []
                for q in u:
                    fi = 50 + 122 * q; a1 = side * (74 + 110 * q); d0, d1 = unit(unit_(fi, side)), unit(to(a1, -24)); s = np.linspace(0, 1, 8); om = np.arccos(np.clip(d0 @ d1, -1, 1)); d = (np.sin((1 - s) * om)[:, None] * d0 + np.sin(s * om)[:, None] * d1) / np.sin(om); a, ev = np.degrees(np.arctan2(d[:, 0], -d[:, 1])), np.degrees(np.arcsin(np.clip(d[:, 2], -1, 1))); r = B.at(a, ev); P = c + d * (np.maximum(r, .078) + .0008 + (.0030 + .0036 * layer) * smooth(0, .16, s) + .002 * np.sin(np.pi * s))[:, None]; done = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); rest = max(.05, l - done); z = np.linspace(0, rest, 9)[1:]; low = np.repeat(P[-1:], 8, 0); low[:, 2] -= z; low[:, :2] += d1[:2] * (.03 * z / rest)[:, None]; low[:, 0] += side * .010 * np.clip(z / .2, 0, 1); R.append(np.concatenate([P, low]))
                C = np.stack(R, 1)
                if k_.has:                                                         # outside of a standing collar
                    q = C[5:] - [0, k_.y, 0]; a = np.degrees(np.arctan2(q[..., 0], -q[..., 1])); r = np.hypot(q[..., 0], q[..., 1]); lim = np.nan_to_num(k_.cout.at(a, q[..., 2]), nan=0); lim = np.where((lim < .15) & (q[..., 2] > k_.z - .04), lim, 0); lim = nd.maximum_filter(lim, (3, 3)); f = np.maximum(r, lim + .007 + .006 * layer) / np.maximum(r, 1e-6); C[5:, :, 0] *= f; C[5:, :, 1] = k_.y + (C[5:, :, 1] - k_.y) * f; C[4:-1] = C[4:-1] * .5 + (C[3:-2] + C[5:]) * .25
                for _ in range(9):
                    x = C[8:].reshape(-1, 3); dd = np.nan_to_num(G.at(D, x), nan=1.0); h = .005; gr = np.stack([(np.nan_to_num(G.at(D, x + h * v), nan=1.0) - np.nan_to_num(G.at(D, x - h * v), nan=1.0)) / (2 * h) for v in np.eye(3)], 1); gr = unit(gr * [1, 1, .35]); C[8:] = (x + gr * np.clip(.007 + .006 * layer - dd, 0, .012)[:, None]).reshape(C[8:].shape); C[7:-1] = C[7:-1] * .6 + (C[6:-2] + C[8:]) * .2
                nr, nc = C.shape[:2]; long__ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C.mean(1), axis=0), axis=1))]; V = 1 - .012 / long_ - np.clip(long__ / long_, 0, 1) * (.994 - .012 / long_); t = (k * 7 + layer) % 4; U = np.stack(np.broadcast_arrays((t + np.linspace(.004, .996, nc)[None]) / 4, V[:, None]), -1); x = C.reshape(-1, 3); f = quads(np.arange(nr * nc).reshape(nr, nc)); N = normals(x, f); o = x - c; o[:, 2] *= .3; sg = np.sign((N * o).sum()); wz = smooth(e[2] - .06, e[2] - .17, x[:, 2])[:, None]; wl = smooth(e[2] - .17, e[2] - .30, x[:, 2])[:, None]; W = (W1 * (1 - wz) + W2 * wz) * (1 - wl) + W3 * wl; m.add(x, N * sg, f if sg > 0 else f[:, ::-1], W, U.reshape(-1, 2)); k += 1
    a, ev = np.meshgrid(np.linspace(60, 300, 13), np.linspace(-30, 90, 7)); P = B.place(a, ev, B.at((a + 180) % 360 - 180, ev) + .0004); x = P.reshape(-1, 3); f = quads(np.arange(x.shape[0]).reshape(a.shape)); N = unit(x - c); f = f if (np.cross(x[f[:, 1]] - x[f[:, 0]], x[f[:, 2]] - x[f[:, 0]]) * N[f[:, 0]]).sum() > 0 else f[:, ::-1]; m.add(x, N, f, np.repeat(W1, len(x), 0) if W1.shape[0] == 1 else np.tile(W1, (len(x), 1)), np.stack([.1 + .8 * a.ravel() / 360, np.full(len(x), 1 - .003 / long_)], 1))      # the scalp under them, where a bun was
    return Garment(m.done(), plaits(color, light, long_=long_, seed=seed), mat, 1, hide=away)
