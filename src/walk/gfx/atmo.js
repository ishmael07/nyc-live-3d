// Light of the sky through a whole day. The hard part is worked out beforehand by scripts/sky/table.py: sunlight in 18 colours, scattered up to eight times in a round atmosphere with ozone, from noon to 18 degrees below the horizon.
// Here the table is read for the moment, scaled to the light that was measured under real skies, and joined with clouds, the moon and the glow of the city.
// The same table feeds the dome, the haze, the reflections and the light between the houses, so they always agree.
// Units: the picture's. How many of them a lux is worth (unitOf) changes over the day as the eye opens: 1 at noon is about 20,000 lux, at night about 5.
import { TABLE as T0 } from './skytable.js';
const PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const along = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const [a, u] = T[i], [b, v] = T[i + 1]; return mix(u, v, clamp((x - a) / (b - a), 0, 1)); };

/** Light on level ground under a clear sky, sun and sky together, in lux, by the height of the sun in degrees: the almanac formula of Janiczek and DeYoung (US Naval Observatory 1987). Sunset 460, 6 degrees below 3.4, 12 below .008. */
export function luxOf(a) { const x = clamp(a, -18, 90) / 90, c = a >= 20 ? [3.74, 3.97, -4.07, 1.47] : a >= 5 ? [3.05, 13.28, -45.98, 64.33] : a >= -0.8 ? [2.88, 22.26, -207.64, 1034.3] : a >= -5 ? [2.88, 21.81, -258.11, -858.36] : a >= -12 ? [2.7, 12.17, -431.69, -1899.83] : [13.84, 262.72, 1447.42, 2797.93]; return 10 ** (c[0] + x * (c[1] + x * (c[2] + x * c[3]))); }
/** The same for the full moon (.27 lux when it stands overhead), times the share that its phase leaves: k = 0 new, 1 full. A half moon gives only a tenth. */
export function moonLux(a, k) { if (a < -0.8) return 0; const x = Math.min(a, 90) / 90, c = a >= 20 ? [-1.95, 4.06, -4.24, 1.56] : a >= 5 ? [-2.58, 12.58, -42.58, 59.06] : [-2.79, 24.27, -252.95, 1321.29], f = Math.acos(1 - 2 * clamp(k, 0, 1)), t = Math.tan(f / 2); return 10 ** (c[0] + x * (c[1] + x * (c[2] + x * c[3]))) * (t > 1e-6 ? 0.892 * Math.exp(-3.343 / t ** 0.632) + 0.0344 * (Math.sin(f) - f * Math.cos(f)) : 0); }
export const NIGHT_UNIT = 0.212, DAY_UNIT = 5.5e-5; // picture's units for one lux: at night a lamp's 4 lux make a white wall shine with .27 (lamplight.js)
// what the light of the open sky shall come to on the picture as the sun goes down. The eye opens by twelve stops between sunset and night: it needs a quarter of an hour for the first half of it
const DUSK = [[-9, 0.0246], [-8.25, 0.041], [-7.5, 0.063], [-6.75, 0.082], [-6, 0.098], [-5.25, 0.112], [-4.5, 0.124], [-3.75, 0.136], [-3, 0.148], [-2.25, 0.16], [-1.5, 0.172], [-0.75, 0.186], [0, 0.202], [0.75, 0.216], [1.5, 0.226], [2.25, 0.235], [4, 0.25], [6.5, 0.262], [9, 0.275]];
// The glow over the place where the sun went down is up to sixty times as bright as the sky overhead, more than any picture holds while the streets can still be seen: it is held back, as a photographer's graduated filter does. 1 / the brightness it is halved at
const HOLD = [[-13, 0], [-10, 1.07], [-9, 3.51], [-8, 3.37], [-7, 3.72], [-6, 4.18], [-5, 3.76], [-4, 3.07], [-3, 2.42], [-2, 1.96], [-1, 1.82], [0, 1.7], [1, 1.64], [6, 1.4], [14, 0.7], [26, 0.25], [50, 0.1]];
const W0 = T0.w, H0 = T0.h, NC = T0.n, NA = T0.alts.length;
/** Row for row the clear sky for one height of the sun, in lux per unit of solid angle: H0 x W0 x 3, the angle to the sun across. */
function rows(alt, out) {
  const A = T0.alts, x = clamp(alt, A[0], A[NA - 1]); let i = 0; while (i < NA - 2 && A[i + 1] < x) i++; const f = (x - A[i]) / (A[i + 1] - A[i]), n = H0 * 3 * NC, C = T0.coef, B = T0.base, q = rows.q ||= new Float64Array(NC);
  for (let j = 0, c = 0; j < H0 * 3; j++, c += NC) { const r = (j / 3) | 0, k = j - r * 3, a = i * n + c, b = a + n; for (let e = 0; e < NC; e++) q[e] = (C[a + e] * (1 - f) + C[b + e] * f) * T0.scale[e]; for (let w = 0; w < W0; w++) { let s = B[w]; for (let e = 0; e < NC; e++) s += q[e] * B[(e + 1) * W0 + w]; out[(r * W0 + w) * 3 + k] = 2 ** s; } } return out;
}
const EL = Array.from({ length: H0 }, (_, j) => ((2 * (j + H0)) / (2 * H0 - 1) - 1) ** 2), BAND = 20, READ = Array.from({ length: BAND }, (_, j) => { const el = (j + 0.5) / BAND, v = (Math.sqrt(el) * 0.5 + 0.5) * (2 * H0 - 1) - H0, a = clamp(Math.floor(v), 0, H0 - 2); return [a, clamp(v - a, 0, 1), (el * 2 * PI) / BAND]; });
function level(R, o = [0, 0, 0]) { o[0] = o[1] = o[2] = 0; for (const [a, f, w] of READ) for (let i = 0; i < W0; i++) { const k = (w * (i === 0 || i === W0 - 1 ? 0.5 : 1)) / (W0 - 1), p = (a * W0 + i) * 3, q = p + W0 * 3; for (let c = 0; c < 3; c++) o[c] += k * (R[p + c] * (1 - f) + R[q + c] * f); } return o; }
/** Sunlight on a surface that faces the sun, in lux as the table has it. h: 0 in the street, 1 where the clouds hang, 2 among the ice high up, where the sun shines for another twenty minutes. */
function beam(alt, h, o = [0, 0, 0]) { const A = T0.sunAlts, n = A.length, x = clamp(alt, A[0], A[n - 1]); let i = 0; while (i < n - 2 && A[i + 1] < x) i++; const f = (x - A[i]) / (A[i + 1] - A[i]); for (let c = 0; c < 3; c++) { const p = (h * n + i) * 3 + c; o[c] = Math.max(0, T0.sun[p] * (1 - f) + T0.sun[p + 3] * f); } return o; }
const R1 = new Float32Array(H0 * W0 * 3), R2 = new Float32Array(H0 * W0 * 3), fits = new Map();
/** By how much the table is off what was measured (between .5 and 1.3 of it, at every height). Between two heights of the table this is taken between their two factors, else the kink of a fit would show. */
function fitOf(i) { let v = fits.get(i); if (v === undefined) { const a = T0.alts[i], E = level(rows(a, R2)); fits.set(i, (v = luxOf(a) / (lum(E) + lum(beam(a, 0)) * Math.max(0, Math.sin((a * PI) / 180))))); } return v; }
const fit = (alt) => { const A = T0.alts; if (alt <= A[0]) return fitOf(0); let i = 0; while (i < NA - 2 && A[i + 1] < alt) i++; const f = clamp((alt - A[i]) / (A[i + 1] - A[i]), 0, 1); return fitOf(i) ** (1 - f) * fitOf(i + 1) ** f; };
/** The clear sky and its sun in true numbers: { E, sun } in lux, linear sRGB. For tests and whoever needs lux. */
export function clearLux(alt) { const k = fit(alt); return { E: level(rows(alt, R1)).map((v) => v * k), sun: beam(alt, 0).map((v) => v * k) }; }
const UNITS = DUSK.map(([a, e]) => [a, Math.log(e / lum(clearLux(a).E))]); UNITS[0][1] = Math.log(NIGHT_UNIT); { const t = UNITS[UNITS.length - 1]; t[1] = Math.max(t[1], Math.log(DAY_UNIT)); } UNITS.unshift([-18, Math.log(NIGHT_UNIT)]); UNITS.push([15, Math.log(DAY_UNIT)], [90, Math.log(DAY_UNIT)]); for (let i = UNITS.length - 2; i >= 0; i--) UNITS[i][1] = Math.max(UNITS[i][1], UNITS[i + 1][1]); // never brighter again on the way down
/** Units of the picture per lux for a height of the sun. */
export const unitOf = (alt) => Math.exp(along(UNITS, alt));
/** Sunlight on a surface that faces it, under a clear sky, in the picture's units: for every picture, while skyOf() is asked now and then. */
export function sunBeam(alt, o) { const S = unitOf(alt) * fit(alt), a = 0.12, w = step(9, 0, alt); beam(alt, 0, o); const l = lum(o); o[0] = mix(o[0], l * (1 + 0.3 * w), a) * S; o[1] = mix(o[1], l, a) * S; o[2] = mix(o[2], l * (1 - 0.38 * w), a) * S; return o; }
/** What the air leaves of the light of a star or the moon at this height, as a share per colour, against what comes from high up. */
export function through(alt, o) { beam(Math.max(alt, 0), 0, o); beam(60, 0, through.top ||= [1, 1, 1]); for (let i = 0; i < 3; i++) o[i] = Math.min(1, o[i] / through.top[i] + 0.004); return o; }
/** How much of its brightness by night a lamp of the street keeps on the picture: next to nothing at sunset (26 lux against 700), a sixth 6 degrees below the horizon, where it draws level with the sky, all of it at 9. */
export const lampsAt = (alt) => unitOf(alt) / NIGHT_UNIT;
/** And what shines into the eye itself: windows, signs, the glass of a lamp. A lit room has 100 to 200 cd/m2, a wall at sunset 50: they are seen from sunset on. On the picture they are drawn darker than they are, so they are there earlier than the light they throw. */
export const glowAt = (alt) => Math.min(1, (unitOf(alt) * 150) / 1.6);

export const SKY_W = 128, SKY_H = 2 * H0; // across: the whole round, from the west over south, east and north; up: signed root of the sine of the height
const elOf = (j) => { const q = (2 * j) / (SKY_H - 1) - 1; return Math.sign(q) * q * q; }, turn = (i) => ((i + 0.5) / SKY_W) * 2 * PI - PI, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const FILM = [1.12, 1.04, 0.42]; // the west after sunset, too bright for the picture: it goes through gold and not through pink
const UP = [0.0060, 0.0079, 0.0146], TOWN = [0.054, 0.0435, 0.0365], LID = [1.34, 0.985, 0.64]; // the city at night: straight up, over the roofs, and what its lamps, windows and signs paint on closed clouds: a warm grey (the white lamps of today, no longer the orange of 2010)
/**
 * Everything the renderer needs for one moment. alt: height of the sun in degrees, cloud 0..1. o: az: where the sun stands over the ground (radians counter-clockwise from east; without it the table is made about the sun and skyAt() takes its direction from the caller);
 * moon: { alt, az, lux }; town: { az, k }: where the brightest part of the city lies and how much more it glows than the rest; white: snow on the ground.
 * data: SKY_W x SKY_H, rgba; sun: light of the sun (or of the moon) on a surface facing it; high, ice: the same 1.6 and 9 km up; E: light of the open sky on level ground; night 0..1; unit: units per lux; lamps, glow: see above; share: how much of the sun the clouds leave on the whole; moon: light of the moon on a surface facing it
 */
export function skyOf(alt, cloud = 0, o = {}) {
  const n = SKY_W * SKY_H, half = (SKY_H >> 1) * SKY_W, data = new Float32Array(n * 4), unit = unitOf(alt), S = unit * fit(alt), k = clamp(cloud * 1.05, 0, 1) ** 1.6, dark = step(-1.5, -9, alt), smu = Math.max(0, Math.sin((alt * PI) / 180)), az = o.az ?? 0, R = rows(alt, R1), dusk = step(9, 0, alt);
  // the light of the sun itself. Very low it is so red that no screen can show it: a little white in it, as every camera sees it
  const soft = (c, q, a = 0.12) => { const l = lum(c); return c.map((v, i) => mix(v, l * [1 + 0.3 * dusk, 1, 1 - 0.38 * dusk][i], a) * q); }, sunC = soft(beam(alt, 0), S), high = soft(beam(alt, 1), S, 0.12 + 0.13 * dusk), ice = soft(beam(alt, 2), S, 0.12 + 0.3 * dusk);
  const M = o.moon && o.moon.lux > 0 ? o.moon : null, mk = M ? (M.lux * unit) / luxOf(Math.max(M.alt, 0)) : 0, Q = mk * lum([1, 1, 1]) > 1e-9 ? rows(M.alt, R2) : null, mfit = Q ? mk * fit(M.alt) : 0, moonC = M ? [0.92, 1, 1.12].map((v) => (v * M.lux * unit * 0.8) / Math.max(0.05, Math.sin((Math.max(M.alt, 2) * PI) / 180))) : [0, 0, 0], swap = step(-3.6, -5.2, alt); // swap: the moon takes the place of the sun as the light that throws shadows
  const E0 = level(R).map((v) => v * S), total = (lum(E0) + lum(sunC) * smu) * 0.36, grey = [total * 0.97, total, total * 1.05], Lz = 9 / (7 * PI), pale = 0.12 - 0.08 * step(0, -3, alt) * step(-11, -8, alt) + 0.24 * step(-1, 12, alt) /* a camera's film is less blue than the true sky */, hold = along(HOLD, alt), lamps = unit / NIGHT_UNIT, glow = lamps * (1 + 1.6 * k) * (1 + 0.7 * (o.white || 0)), tz = o.town;
  for (let i = 0; i < SKY_W; i++) {
    const a = turn(i), u = (Math.abs(wrap(a - az)) / PI) * (W0 - 1), p = Math.min(W0 - 2, u | 0), f = u - p, um = Q ? (Math.abs(wrap(a - M.az)) / PI) * (W0 - 1) : 0, pm = Math.min(W0 - 2, um | 0), fm = um - pm, tk = tz ? 1 + tz.k * (0.5 + 0.5 * Math.cos(a - tz.az)) ** 3 : 1;
    for (let j = 0; j < H0; j++) {
      const el = EL[j], q = (j * W0 + p) * 3, qm = (j * W0 + pm) * 3, oc = (1 + 2 * el) / 3, low = (1 - el) ** 5, tw = clamp(low + 0.55 * k, 0, 1), tl = mix(lum(UP), lum(TOWN), tw) * mix(1, tk, 0.35 + 0.65 * low) * (1 + 1.1 * k * low) /* lit air below a lit deck: the last degrees over the roofs are the brightest */, to = (half + j * SKY_W + i) * 4, r = [0, 0, 0]; let l = 0, wan = pale;
      for (let c = 0; c < 3; c++) r[c] = (R[q + c] * (1 - f) + R[q + 3 + c] * f) * S; l = lum(r); if (hold) { const h = 1 / (1 + l * hold); r[0] *= h; r[1] *= h; r[2] *= h; l *= h; wan += 0.38 * (1 - h) * dusk; /* and what is held back turns paler, as film has it: else the west burns like neon */ }
      for (let c = 0; c < 3; c++) data[to + c] = mix(mix(r[c], l * mix(1, FILM[c], (wan - pale) * 2.6), wan) + (Q ? (Q[qm + c] * (1 - fm) + Q[qm + 3 + c] * fm) * mfit : 0), grey[c] * Lz * oc, k) + glow * mix(mix(UP[c], TOWN[c] * mix(1, tk, 0.8), tw), LID[c] * tl, k); data[to + 3] = 1;
    }
  }
  const E = [0, 0, 0]; for (const [a, f, w] of READ) for (let i = 0; i < SKY_W; i++) { const p = half * 4 + (a * SKY_W + i) * 4, q = p + SKY_W * 4; for (let c = 0; c < 3; c++) E[c] += (w / SKY_W) * (data[p + c] * (1 - f) + data[q + c] * f); }
  const sun = sunC.map((v, i) => v * (1 - 0.97 * k) + moonC[i] * swap * (1 - 0.95 * k)), up = Math.max(smu, M ? Math.sin((Math.max(0, M.alt) * PI) / 180) * swap : 0);
  // below the horizon: the lit ground, fading in from the haze
  for (let j = 0; j < SKY_H >> 1; j++) { const f = Math.min(1, -elOf(j) / 0.18); for (let i = 0; i < SKY_W; i++) for (let c = 0; c < 4; c++) data[(j * SKY_W + i) * 4 + c] = c === 3 ? 1 : mix(data[(half + i) * 4 + c], (([0.16, 0.155, 0.15][c] * (E[c] + sun[c] * up)) / PI) * 0.55, f); }
  return { data, w: SKY_W, h: SKY_H, az: o.az, sun, moon: lum(moonC) * swap, share: 1 - 0.97 * k, E, night: dark, high: high.map((v, i) => v + moonC[i] * swap), ice: ice.map((v, i) => v + moonC[i] * swap), unit, lamps, glow: glowAt(alt) };
}
/** Reads the table: d = direction, s = direction of the sun (both need not be unit length on the ground); a table that was made for a place of the sun does not need it. */
export function skyAt(T, d, s) { const l = Math.hypot(d[0], d[1], d[2]) || 1e-6, el = d[2] / l, a = wrap(Math.atan2(d[1], d[0]) - (T.az === undefined ? Math.atan2(s[1], s[0]) : 0)), i = ((Math.round(((a + PI) / (2 * PI)) * T.w - 0.5) % T.w) + T.w) % T.w, j = Math.round((Math.sign(el) * Math.sqrt(Math.abs(el)) * 0.5 + 0.5) * (T.h - 1)), o = (j * T.w + i) * 4; return [T.data[o], T.data[o + 1], T.data[o + 2]]; }
/** skyU: where a direction over the ground lies in the table; its picture repeats across. */
export const GLSL_SKY = /* glsl */ `
float skyU(vec2 h){ return atan(h.y,h.x+(h.x==0.&&h.y==0.?1e-5:0.))*.15915494+.5; }
vec3 skyAt(vec3 d){ return textureLod(tSky,vec2(skyU(d.xy),(sign(d.z)*sqrt(abs(d.z))*.5+.5)*(47./48.)+.5/48.),0.).rgb; }
`;
/** The same function for the finished picture of the sky with its clouds (sky.js, uniform tSeen), so that it can take the place of the table. */
export const GLSL_SEEN = /* glsl */ `vec3 skyAt(vec3 d){ d.z=max(d.z,.004); vec2 q=d.xy/(abs(d.x)+abs(d.y)+d.z); return litSky(textureLod(tSky,vec2(q.x+q.y,q.x-q.y)*.5+.5,0.).rgb,d); }
`;
/** How the eye takes the colour out of the light around it. Where hardly any light was measured (walled in, or not worked out yet) it changes nothing, and it never goes far. From blue to yellow it goes k of the way; a pink cast, which red brick and blue sky make together and no lamp or sky has by itself, it takes out almost whole, as every camera does. */
export function balance(e, k, out) {
  const g = e ? Math.min(e[0], e[1], e[2]) : 0; if (!k || !(g > 1e-4)) return out.set(1, 1, 1); const x = Math.log(e[0] / e[1]), z = Math.log(e[2] / e[1]), pink = Math.max(0, (x + z) / 2 - 0.1 * (z - x)) * (1 - k) * 0.9, q = (v) => Math.max(0.75, Math.min(1.4, Math.exp(-v * k - pink))); return out.set(q(x), 1, q(z));
}
const LAMPS = [1.17, 1, 0.74]; // a street with nothing but lamps
/** The white of the picture. By day nearer to the sun than to the light around the eye, so that sunny stone is only a little warm and the shade a little blue, as cameras keep it, at any height of the sun (with less of it a whole street turned steel blue on an autumn afternoon);
 *  by night the lamps, but only half of the way: photos of the city at night keep a warm cast (saturation .39 to .48), with the lamps taken for white a street looks like a black and white picture. */
export function whiteOf(eye, sun, night, out, low = 0, town = LAMPS) { // low: 1 when the sun stands low, whose warm light nobody wants corrected away; town: the colour of the lights around
  const part = eye ? Math.min(0.02, (5 * lum(eye) ** 2) / Math.max(lum(sun), 1e-6)) : 0 /* the sunny walls one sees count a little, and at the bottom of a deep, dark street hardly at all: there they were more than all the light of the place, and its shade turned steel blue */, e = eye && Math.min(...eye) > 1e-4 ? eye.map((v, i) => v + part * sun[i]) : null, day = 1 - night, s = Math.min(...sun) > 0.05 ? 0.12 * day * (1 - 0.8 * low) : 0, q = (v, k) => Math.max(0.8, Math.min(1.35, v ** k)); balance(e, 0.7 * day * (1 - 0.06 * low), out); if (!e) return out;
  return out.set(out.x * q(sun[1] / sun[0], s) * q(town[1] / Math.min(town[0], LAMPS[0] * town[1]), 0.48 * night), 1, out.z * q(sun[1] / sun[2], s) * q(town[1] / Math.max(town[2], LAMPS[2] * town[1]), 0.48 * night)); // where all lamps are warmer than those of an avenue, in a park or a street of homes, one sees that they are
}
