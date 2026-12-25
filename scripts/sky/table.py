#!/usr/bin/env python3
"""The clear sky over New York from noon to deep night, worked out once and in full, for src/walk/gfx/skytable.js.

Light of the sun in 18 colours of the spectrum goes through a round atmosphere: air, ozone, haze near the ground and the thin veil of droplets 20 km up that makes the purple light.
Scattered once it keeps its direction, scattered more often (8 times) it is taken as even; it may come from far away, where the sun still shines, which is what twilight lives on.
Numbers: solar spectrum ASTM E490, ozone after Bogumil et al. 2003, scattering of air after Penndorf, colours by the CIE 1931 curves (fit of Wyman, Sloan, Shirley 2013). Own code.
Out, per height of the sun: brightness of the sky in linear sRGB, in units in which the light on level ground comes out in lux; checked against the tables of the US Naval Observatory (Janiczek and DeYoung 1987).

  python3 scripts/sky/table.py            writes src/walk/gfx/skytable.js (about a minute)
"""
import base64, os, sys, numpy as np
RG, RT = 6360.0, 6450.0
SUN = np.array([1.11776,1.14259,1.01249,1.14716,1.72765,1.73054,1.6887,1.61253,1.91198,2.03474,2.02042,2.02212,1.93377,1.95809,1.91686,1.8298,1.8685,1.8931,1.85149,1.8504,1.8341,1.8345,1.8147,1.78158,1.7533,1.6965,1.68194,1.64654,1.6048,1.52143,1.55622,1.5113,1.474,1.4482,1.41018,1.36775,1.34188,1.31429])  # W/m2/nm, 360 to 730 nm
O3 = np.array([1.18e-27,2.182e-28,2.818e-28,6.636e-28,1.527e-27,2.763e-27,5.52e-27,8.451e-27,1.582e-26,2.316e-26,3.669e-26,4.924e-26,7.752e-26,9.016e-26,1.48e-25,1.602e-25,2.139e-25,2.755e-25,3.091e-25,3.5e-25,4.266e-25,4.672e-25,4.398e-25,4.701e-25,5.019e-25,4.305e-25,3.74e-25,3.215e-25,2.662e-25,2.238e-25,1.852e-25,1.473e-25,1.209e-25,9.423e-26,7.455e-26,6.566e-26,5.105e-26,4.15e-26])  # m2 per molecule
nm = np.arange(385, 730, 20.0); K = len(nm); G = np.arange(360, 740, 10.0); box = lambda a: np.array([np.mean([np.interp(l + o, G, a) for o in (-7.5, -2.5, 2.5, 7.5)]) for l in nm]); S0 = box(SUN); XO = box(O3)
def cmf(l):
    g = lambda l, a, m, s1, s2: a * np.exp(-0.5 * ((l - m) / np.where(l < m, s1, s2)) ** 2)
    return np.stack([g(l,1.056,599.8,37.9,31.0)+g(l,.362,442.0,16.0,26.7)-g(l,.065,501.1,20.4,26.2), g(l,.821,568.8,46.9,40.5)+g(l,.286,530.9,16.3,31.1), g(l,1.217,437.0,11.8,36.0)+g(l,.681,459.0,26.0,13.8)])
RGBM = np.array([[3.2404542,-1.5371385,-0.4985314],[-0.9692660,1.8760108,0.0415560],[0.0556434,-0.2040259,1.0572252]])
TO = (683 * 20 * RGBM @ cmf(nm)).T * S0[:, None]   # per wavelength -> lux in sRGB, the sun's own spectrum already in it
LUMA = np.array([.2126,.7152,.0722])
AOD = float(os.environ.get('AOD', .065)); STRAT = .007; DU = 335   # haze over a clean winter city; the layer at 20 km; ozone over New York in winter, Dobson units
um = nm / 1000; BR = 1.24062e-3 * um ** -4   # per km at sea level
BM = AOD / 1.2 * (um / .55) ** -1.3 * np.ones(K); WM = .93; BS = STRAT / 6.0 * (um / .55) ** -1.1; BO = XO * DU * 2.687e20 / 15 * 1000 / 1000   # per km in the layer (a tent 30 km wide holds 15 km)
def dens(h):
    r = np.exp(-h / 8.0); m = np.exp(-h / 1.2); o = np.maximum(0, 1 - np.abs(h - 23) / 15); s = np.exp(-((h - 20.5) / 3.4) ** 2); return r, m, o, s
def coef(h):
    r, m, o, s = dens(h); r, m, o, s = [x[..., None] for x in (r, m, o, s)]; return BR * r, BM * WM * m, BS * s, BR * r + BM * m + BS * s + BO * o   # air, haze, droplets high up, everything that dims
# ---- how much of the sun arrives at height h when it stands at cosine mu there
NH, NM = 56, 420; HS = 90 * (np.arange(NH) / (NH - 1)) ** 2.2; hz = lambda h: -np.sqrt(1 - (RG / (RG + h)) ** 2)
def tau(h, mu, N=160):
    r = RG + h; L = -r * mu + np.sqrt(np.maximum(0, r * r * (mu * mu - 1) + RT * RT)); tc = np.clip(-r * mu, 0, L); od = 0
    for a, b, e in ((tc * 0, tc, 1), (tc, L, 0)):   # from the lowest point of the way to both sides, finely where the air is thick
        u = (np.arange(N) + .5) / N; w = 2 * u / N; t = (b - (b - a) * u[:, None, None] ** 2) if e else (a + (b - a) * u[:, None, None] ** 2); hh = np.sqrt(r * r + t * t + 2 * r * mu * t) - RG; od = od + np.einsum('n...k,n...->...k', coef(np.maximum(0, hh))[3], w[:, None, None] * (b - a))
    return od
DEG = np.concatenate([np.linspace(-1.6, 3, 300), np.linspace(3, 95, NM - 300 + 1)[1:]])   # degrees above the horizon as seen from there
hzA = np.arcsin(hz(HS)); MU = np.sin(np.minimum(hzA[:, None] + np.radians(DEG[None]), np.pi / 2)); TT = np.zeros((NH, NM, K))
for i in range(0, NM, 60): TT[:, i:i+60] = tau(HS[:, None], MU[:, i:i+60])
def disc(d): x = np.clip(d / .2665, -1, 1); return .5 + (x * np.sqrt(1 - x * x) + np.arcsin(x)) / np.pi   # how much of the sun's disc is over the edge
def sunlight(h, mu):   # share of the sunlight per colour that reaches a place
    a = np.degrees(np.arcsin(np.clip(mu, -1, 1)) - np.arcsin(hz(h))); a = a + .57 * np.exp(-np.maximum(h, 0) / 8) * np.clip(1 - np.abs(a) / 5, 0, 1)   # the air lifts a low sun by its own width
    u = np.interp(np.maximum(a, .02), DEG, np.arange(NM)); v = np.interp(h, HS, np.arange(NH)); i = np.minimum(u.astype(int), NM - 2); j = np.minimum(v.astype(int), NH - 2); f = (u - i)[..., None]; g = (v - j)[..., None]
    t = (TT[j, i] * (1 - f) + TT[j, i + 1] * f) * (1 - g) + (TT[j + 1, i] * (1 - f) + TT[j + 1, i + 1] * f) * g; return np.exp(-t) * disc(a)[..., None]
# ---- the even light of everything scattered more often, on a grid of height and sun
MH = 26; MA = 72; hG = 85 * (np.arange(MH) / (MH - 1)) ** 2; aG = np.concatenate([np.linspace(-32, 10, 56), np.linspace(10, 90, 17)[1:]]); ALB = .16 * (um / .55) ** .25
def look(tab, h, mu):
    a = np.degrees(np.arcsin(np.clip(mu, -1, 1))); u = np.interp(a, aG, np.arange(MA)); v = np.interp(h, hG, np.arange(MH)); i = np.minimum(u.astype(int), MA - 2); j = np.minimum(v.astype(int), MH - 2); f = (u - i)[..., None]; g = (v - j)[..., None]
    return (tab[j, i] * (1 - f) + tab[j, i + 1] * f) * (1 - g) + (tab[j + 1, i] * (1 - f) + tab[j + 1, i + 1] * f) * g
def path(r, mu, N):   # points along a line of sight: length of each piece, where it is
    d = r * r * (mu * mu - 1) + RG * RG; g = (mu < 0) & (d > 0); L = np.where(g, -r * mu - np.sqrt(np.maximum(d, 0)), -r * mu + np.sqrt(np.maximum(0, r * r * (mu * mu - 1) + RT * RT)))
    u = (np.arange(N + 1) / N) ** 1.7; t0 = u[:-1]; t1 = u[1:]; tm = (t0 + t1) / 2; return L, g, tm, t1 - t0
def gather(src, N=44, ground=None):   # mean over all directions of the light that arrives, for every point of the grid; src(h, mu) = light that a km of air sends out per direction
    H = hG[:, None] + .01; A = np.radians(aG)[None]; ms = np.sin(A); cs = np.cos(A); r = RG + H; q = np.arcsin(hz(H)); out = np.zeros((MH, MA, K)); D = 20; P = 8
    x, w = np.polynomial.legendre.leggauss(D // 2)
    for part in (0, 1):   # above and below the horizon apart, and finely near it
        for k in range(D // 2):
            u = (x[k] + 1) / 2; e = q + (np.pi / 2 - q) * u ** 2 if part == 0 else q - (np.pi / 2 + q) * u ** 2; de = (np.pi / 2 - q if part == 0 else np.pi / 2 + q) * 2 * u * w[k] / 2; mu = np.sin(e); wt = np.cos(e) * de / 2   # share of the sphere
            L, g, tm, dt = path(r, mu, N)
            for p in range(P):
                ph = np.pi * (p + .5) / P; nu = np.cos(e) * np.cos(ph) * cs + mu * ms; T = np.ones((MH, MA, K)); acc = np.zeros((MH, MA, K))
                for n in range(N):
                    t = L * tm[n]; r2 = np.sqrt(r * r + t * t + 2 * r * mu * t); h2 = np.maximum(0, r2 - RG); m2 = (r * ms + t * nu) / r2; ex = coef(h2 + 0 * m2)[3]; st = np.exp(-ex * (L * dt[n])[..., None]); acc += T * src(h2 + 0 * m2, m2, nu) * (1 - st) / np.maximum(ex, 1e-12); T *= st
                if ground is not None: m2 = np.clip((r * ms + L * nu) / RG, -1, 1); acc += np.where(g[..., None], T * ground(m2), 0)
                out += acc * (wt + 0 * nu)[..., None] / P
    return out
RAY = lambda nu: 3 / (16 * np.pi) * (1 + nu * nu)
def HG(nu, g): return 3 / (8 * np.pi) * ((1 - g * g) * (1 + nu * nu)) / ((2 + g * g) * np.power(1 + g * g - 2 * g * nu, 1.5))
def once(h, mu, nu): a, m, s, _ = coef(h); n = nu[..., None] * np.ones(1); return sunlight(h, mu) * (a * RAY(n) + m * HG(n, .76) + s * HG(n, .72))
def bright(a): return a @ TO
def orders(n=8):
    e0 = lambda m: ALB / np.pi * np.maximum(m, 0)[..., None] * sunlight(0 * m, m); J = gather(once, ground=e0); tot = J.copy()
    for k in range(n - 1):
        G_ = J; below = G_[0] * 2 * np.pi * ALB / np.pi * 1.0   # light on the ground from the order before, about even over the upper half
        gd = lambda m: np.stack([np.interp(np.degrees(np.arcsin(m)), aG, below[:, c]) for c in range(K)], -1)
        def src(h, mu, nu, G_=G_): a, m, s, _ = coef(h); return (a + m + s) * look(G_, h, mu)
        J = gather(src, ground=gd); tot += J; print(f'  scattered {k + 2} times: {100 * bright(J[0])[:, 1].max() / bright(tot[0])[:, 1].max():.1f} % by day', flush=True)
    return tot
def view(el, az, alt, M, N=90, h=.05):   # el: sines, az: radians from the sun, alt: degrees
    r = RG + h; mu = el[:, None]; cel = np.sqrt(1 - mu * mu); s = np.radians(alt); nu = cel * np.cos(az)[None] * np.cos(s) + mu * np.sin(s); L, g, tm, dt = path(r, mu + 0 * nu, N); T = np.ones(nu.shape + (K,)); acc = np.zeros_like(T)
    for n in range(N):
        t = L * tm[n]; r2 = np.sqrt(r * r + t * t + 2 * r * mu * t); h2 = np.maximum(0, r2 - RG); m2 = (r * np.sin(s) + t * nu) / r2; a, m, x, ex = coef(h2); q = nu[..., None]; S = sunlight(h2, m2) * (a * RAY(q) + m * HG(q, .76) + x * HG(q, .72)) + (a + m + x) * look(M, h2, m2); st = np.exp(-ex * (L * dt[n])[..., None]); acc += T * S * (1 - st) / np.maximum(ex, 1e-12); T *= st
    return acc
def usno(a):   # clear sky with the sun, lux on level ground
    x = a / 90; c = (3.74,3.97,-4.07,1.47) if a >= 20 else (3.05,13.28,-45.98,64.33) if a >= 5 else (2.88,22.26,-207.64,1034.30) if a >= -.8 else (2.88,21.81,-258.11,-858.36) if a >= -5 else (2.70,12.17,-431.69,-1899.83) if a >= -12 else (13.84,262.72,1447.42,2797.93); return 10 ** (c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3)
ALTS = np.array([-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8.25,-7.5,-6.75,-6,-5.25,-4.5,-3.75,-3,-2.25,-1.5,-.75,0,.75,1.5,2.25,3,4,5,6.5,8,10,12.5,15,18,22,26,31,37,44,52,61,73,90.])
W, H = 64, 24; EL = ((2 * np.arange(24, 48)) / 47 - 1) ** 2; AZ = np.pi * np.arange(W) / (W - 1)
if __name__ == '__main__':
    M = orders(); sky = []
    for a in ALTS:
        s = np.maximum(bright(view(np.maximum(EL, .003), AZ, a, M)), 1e-9); sky.append(s); e = (np.arange(200) + .5) / 200; q = np.stack([[np.interp(e, EL, s[:, i, c]) for i in range(W)] for c in range(3)], -1); E = (q * e[None, :, None]).mean((0, 1)) * 2 * np.pi; D = bright(sunlight(np.array(.05), np.array(np.sin(np.radians(a))))); tot = E + D * max(0, np.sin(np.radians(a))); print(f'{a:6.2f} deg  sky {E @ LUMA:10.4g} lux  with the sun {tot @ LUMA:10.4g}  published {usno(a):10.4g}  colour of the sky r/g {E[0]/E[1]:.2f} b/g {E[2]/E[1]:.2f}  sun {np.round(D / 1000, 2)}', flush=True)
    sky = np.array(sky); np.savez(sys.argv[1] if len(sys.argv) > 1 else '/tmp/sky.npz', sky=sky, alts=ALTS, M=M)
    # as logarithms, the turn around the horizon as a sum of a few curves that all skies share
    L = np.log2(sky).transpose(0, 1, 3, 2).reshape(-1, W); mean = L.mean(0); U, Sg, Vt = np.linalg.svd(L - mean, full_matrices=False); n = 9; B = Vt[:n]; C = (L - mean) @ B.T; err = np.abs(C @ B + mean - L); print('curves', n, 'error in stops: mean', err.mean(), 'worst', err.max())
    b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode(); k = np.abs(C).reshape(-1, n).max(0) / 32000; ci = np.round(C / k).astype('<i2')
    SA = np.concatenate([np.arange(-6, 6, .25), np.arange(6, 20, 1), np.arange(20, 91, 5.)]); SH = [.05, 1.6, 9.]; sun = np.array([[bright(sunlight(np.array(h), np.array(np.sin(np.radians(a))))) for a in SA] for h in SH]).astype('<f4')
    out = f'''// Made by scripts/sky/table.py: the clear sky over New York for {len(ALTS)} heights of the sun, in lux per unit of solid angle, linear sRGB. Not to be edited by hand.
const bytes = (s) => {{ const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) o[i] = b.charCodeAt(i); return o.buffer; }};
/** alts: heights of the sun, degrees. coef: per height, row (sine of the angle over the horizon = root of the row) and colour, {n} numbers; times scale. base: mean and {n} curves over the angle to the sun. sun: light of the sun on a surface that faces it, at {SH} km, for the heights sunAlts */
export const TABLE = {{ alts: {ALTS.tolist()}, w: {W}, h: {H}, n: {n}, scale: {[float(f'{v:.6g}') for v in k]}, coef: new Int16Array(bytes('{b64(ci)}')), base: new Float32Array(bytes('{b64(np.vstack([mean, B]).astype('<f4'))}')), sunAlts: {SA.tolist()}, sun: new Float32Array(bytes('{b64(sun)}')) }};
'''
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/walk/gfx/skytable.js'); open(f, 'w').write(out); print(len(out) // 1024, 'KB')
