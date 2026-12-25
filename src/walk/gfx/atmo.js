// Light of the sky from first principles, small enough to run between two frames: how much sunlight the air lets through, how often it is scattered,
// and one table with the brightness of the sky around the sun (method after Hillaire 2020, UnrealEngineSkyAtmosphere, MIT; own code).
// The same table feeds the dome, the haze, the reflections and the light between the houses, so they always agree.
// Units: relative to SUN0 (light of the sun above the air), z is up, metres become km inside.
const RG = 6360, RT = 6460, PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
export function atmosphere({ haze = 7.5 /* 1 = 0.005 optical depth; the dry, clean air of a northwest wind in winter: a deep sky and little light in the shade */, ground = [0.16, 0.155, 0.15], sun0 = 5.4 } = {}) {
  const BR = [8.84e-3, 13.558e-3, 26.5e-3] /* scattering of air at 612, 549 and 465 nm, the middles of the sRGB primaries */, BMs = 3.996e-3 * haze, BMa = 0.444e-3 * haze, BO = [2.1e-3, 1.88e-3, 0.2e-3], HR = 8, HM = 1.2, S0 = [1.05 * sun0, sun0, 0.93 * sun0];
  const med = (h) => { const r = Math.exp(-h / HR), m = Math.exp(-h / HM), o = Math.max(0, 1 - Math.abs(h - 25) / 15); return [r, m, o]; };
  const ext = (d) => [0, 1, 2].map((i) => BR[i] * d[0] + (BMs + BMa) * d[1] + BO[i] * d[2]);
  const hitS = (r, mu, R) => { const d = r * r * (mu * mu - 1) + R * R; if (d < 0) return -1; const s = Math.sqrt(d), a = -r * mu - s, b = -r * mu + s; return a > 1e-4 ? a : b > 1e-4 ? b : -1; };
  // how much gets through towards space, by height (km) and direction
  const TW = 64, TH = 24, T = new Float32Array(TW * TH * 3), muOf = (u) => -0.2 + 1.2 * u * u, uOf = (mu) => Math.sqrt(clamp((mu + 0.2) / 1.2, 0, 1));
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const h = 100 * (j / (TH - 1)) ** 2, r = RG + h + 1e-3, mu = muOf(i / (TW - 1)), L = hitS(r, mu, RT), g = mu < 0 && hitS(r, mu, RG) > 0, N = 32, od = [0, 0, 0]; for (let k = 0; k < N; k++) { const t = ((k + 0.5) / N) ** 2 * L, dt = (((k + 1) / N) ** 2 - (k / N) ** 2) * L, h2 = Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG, e = ext(med(Math.max(0, h2))); for (let c = 0; c < 3; c++) od[c] += e[c] * dt; } for (let c = 0; c < 3; c++) T[(j * TW + i) * 3 + c] = g ? 0 : Math.exp(-od[c]); }
  const trans = (h, mu, o = [0, 0, 0]) => { const u = uOf(mu) * (TW - 1), v = Math.sqrt(clamp(h / 100, 0, 1)) * (TH - 1), i = Math.min(TW - 2, u | 0), j = Math.min(TH - 2, v | 0), a = u - i, b = v - j; for (let c = 0; c < 3; c++) { const q = (j * TW + i) * 3 + c; o[c] = (T[q] * (1 - a) + T[q + 3] * a) * (1 - b) + (T[q + TW * 3] * (1 - a) + T[q + TW * 3 + 3] * a) * b; } return o; };
  // light scattered more than once, taken as even in all directions
  const MW = 16, MH = 8, M = new Float32Array(MW * MH * 3);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const h = 100 * (j / (MH - 1)) ** 2 + 0.01, r = RG + h, mus = -0.3 + 1.3 * (i / (MW - 1)), L2 = [0, 0, 0], F = [0, 0, 0], D = 24, tr = [0, 0, 0]; const sx = Math.sqrt(Math.max(0, 1 - mus * mus));
    for (let q = 0; q < D; q++) { const mu = 1 - (2 * (q + 0.5)) / D, ph = q * 2.39996, dx = Math.sqrt(1 - mu * mu) * Math.cos(ph), g = mu < 0 ? hitS(r, mu, RG) : -1, L = g > 0 ? g : hitS(r, mu, RT), N = 14, th = [1, 1, 1];
      for (let k = 0; k < N; k++) { const dt = L / N, t = (k + 0.5) * dt, r2 = Math.sqrt(r * r + t * t + 2 * r * mu * t), h2 = r2 - RG, m = med(Math.max(0, h2)), e = ext(m), ms = (r * mus + t * (dx * sx + mu * mus)) / r2; trans(h2, ms, tr); const sh = hitS(r2, ms, RG) > 0 && ms < 0 ? 0 : 1; for (let c = 0; c < 3; c++) { const s = BR[c] * m[0] + BMs * m[1], st = Math.exp(-e[c] * dt), I = (1 - st) / Math.max(e[c], 1e-9); L2[c] += (th[c] * s * I * tr[c] * sh) / (4 * PI) / D; F[c] += (th[c] * s * I) / D; th[c] *= st; } }
      if (g > 0) { const m2 = clamp((r * mus + L * (dx * sx + mu * mus)) / RG, 0, 1); trans(0, m2, tr); for (let c = 0; c < 3; c++) L2[c] += (th[c] * tr[c] * m2 * ground[c]) / PI / D; } }
    for (let c = 0; c < 3; c++) M[(j * MW + i) * 3 + c] = L2[c] / (1 - F[c]);
  }
  const multi = (h, mus, o) => { const u = clamp((mus + 0.3) / 1.3, 0, 1) * (MW - 1), v = Math.sqrt(clamp(h / 100, 0, 1)) * (MH - 1), i = Math.min(MW - 2, u | 0), j = Math.min(MH - 2, v | 0), a = u - i, b = v - j; for (let c = 0; c < 3; c++) { const q = (j * MW + i) * 3 + c; o[c] = (M[q] * (1 - a) + M[q + 3] * a) * (1 - b) + (M[q + MW * 3] * (1 - a) + M[q + MW * 3 + 3] * a) * b; } return o; };
  /** Brightness of the sky: el = sine of the height looked at, caz = cosine of the angle to the sun on the ground, smu = sine of the sun's height. */
  function sky(el, caz, smu, N = 22) {
    const h = 0.05, r = RG + h, g = el < 0 ? hitS(r, el, RG) : -1, L = g > 0 ? g : hitS(r, el, RT), ce = Math.sqrt(Math.max(0, 1 - el * el)), cs = Math.sqrt(Math.max(0, 1 - smu * smu)), nu = ce * cs * caz + el * smu, pr = (3 / (16 * PI)) * (1 + nu * nu), G = 0.8, pm = (3 / (8 * PI)) * (((1 - G * G) * (1 + nu * nu)) / ((2 + G * G) * Math.pow(1 + G * G - 2 * G * nu, 1.5))), o = [0, 0, 0], th = [1, 1, 1], tr = [0, 0, 0], ms = [0, 0, 0];
    for (let k = 0; k < N; k++) { const a = (k / N) ** 2 * L, b = ((k + 1) / N) ** 2 * L, dt = b - a, t = a + dt * 0.3, r2 = Math.sqrt(r * r + t * t + 2 * r * el * t), h2 = r2 - RG, m = med(Math.max(0, h2)), e = ext(m), mu2 = (r * smu + t * nu) / r2; trans(h2, mu2, tr); multi(h2, mu2, ms); for (let c = 0; c < 3; c++) { const sr = BR[c] * m[0], sm = BMs * m[1], S = (sr * pr + sm * pm) * tr[c] + (sr + sm) * ms[c], st = Math.exp(-e[c] * dt); o[c] += (th[c] * S * (1 - st)) / Math.max(e[c], 1e-9); th[c] *= st; } }
    for (let c = 0; c < 3; c++) o[c] *= S0[c]; return o;
  }
  return { sky, trans, S0, ground };
}

export const SKY_W = 64, SKY_H = 48; // across: angle to the sun 0..180 degrees; up: signed root of the sine of the height
const elOf = (j) => { const q = (2 * j) / (SKY_H - 1) - 1; return Math.sign(q) * q * q; };
// The eye (and a camera) opens up as the day ends. Street lamps and lit windows are drawn as bright as they look at night, so dusk is lifted to meet them: brightness wanted for the light of the open sky by height of the sun.
const DUSK = [[-18, 0.012], [-12, 0.018], [-9, 0.032], [-6, 0.062], [-4, 0.10], [-2, 0.155], [0, 0.21], [3, 0.25], [6, 0.265], [9, 0.275]], want = (alt) => { let i = 0; while (i < DUSK.length - 2 && DUSK[i + 1][0] < alt) i++; const [a, u] = DUSK[i], [b, v] = DUSK[i + 1]; return mix(u, v, clamp((alt - a) / (b - a), 0, 1)); };
let AIR = null; const kept = new Map();
/** The clear sky for a height of the sun in degrees, before clouds. */
function clear(alt) {
  const key = Math.round(alt * 5); let t = kept.get(key); if (t) return t; AIR ||= atmosphere(); const smu = Math.sin((alt * PI) / 180), d = new Float32Array(SKY_W * SKY_H * 3), E = [0, 0, 0];
  for (let j = SKY_H >> 1; j < SKY_H; j++) for (let i = 0; i < SKY_W; i++) { const L = AIR.sky(Math.max(elOf(j), 0.002), Math.cos((PI * i) / (SKY_W - 1)), smu), o = (j * SKY_W + i) * 3; for (let c = 0; c < 3; c++) d[o + c] = L[c]; }
  for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) { const el = (j + 0.5) / 12, L = AIR.sky(el, Math.cos((PI * (i + 0.5)) / 16), smu, 12); for (let c = 0; c < 3; c++) E[c] += (L[c] * el * 2 * PI) / (12 * 16); }
  t = { d, E, sun: AIR.trans(0.05, smu).map((v, c) => v * AIR.S0[c]) }; if (kept.size > 12) kept.delete(kept.keys().next().value); kept.set(key, t); return t;
}
/**
 * Everything the renderer needs for one moment. alt: height of the sun in degrees, cloud 0..1.
 * data: SKY_W x SKY_H, rgba; sun: light of the sun (or the moon) on a surface facing it; high, ice: the same 1.6 and 9 km up, where nothing dims it; E: light of the open sky on level ground; night 0..1
 */
export function skyOf(alt, cloud = 0) {
  const A = clear(clamp(alt, -6, 90)) /* further down this simple air has no light left to scale up */, n = SKY_W * SKY_H, data = new Float32Array(n * 4), k = clamp(cloud * 1.05, 0, 1) ** 1.6, dark = step(-1.5, -9, alt), smu = Math.max(0, Math.sin((alt * PI) / 180));
  const e0 = lum(A.E), gain = alt > 9 ? 1.12 : (want(alt) / Math.max(e0, 1e-6)) * mix(1, 0.75, dark), sg = alt > 9 ? 1 : Math.min(gain / 1.12, 1.7), moon = step(-3, -8, alt) * (1 - 0.9 * k), sun = A.sun.map((v, c) => v * sg * (1 - 0.97 * k) + [0.050, 0.062, 0.095][c] * moon); { const d = 0.09 * step(11, 3, alt) * Math.max(0, sun[0] - sun[2]); sun[1] -= 0.45 * d; sun[2] += d; }
  // the clear sky keeps its colours but is a little livelier than the bare numbers, as in a photograph
  const E = [0, 0, 0], total = (lum(A.E) * gain + lum(A.sun) * sg * smu) * 0.36, grey = [total * 0.97, total, total * 1.05], Lz = (9 / (7 * PI)), glow = step(1, -7, alt), town = [0.034, 0.027, 0.026], up = [0.0030, 0.0042, 0.0085], lid = [1.19, 1, 0.78].map((v, i, q) => v / lum(q)) /* closed clouds over a city are lit by its lamps from below, not by the blue of the night above them: without this they and the snow under them were violet */, last = 1 - 0.9 * step(-8, -16, alt), red = Math.exp(-(((alt - 0.5) / 5.5) ** 2)) * (1 - 0.8 * k), blue = step(2, -4, alt) * (1 - k), peach = step(11, 3, alt) * (1 - 0.7 * k), rose = Math.exp(-(((alt - 0.8) / 3.6) ** 2)) * (1 - k); // red: the warm band of a low sun, which this simple air makes too pale; blue: ozone, which makes the blue hour blue; peach: warm light is the orange of a photograph, not mustard; rose: the pink band opposite the sun with the grey-blue shadow of the earth under it
  for (let j = SKY_H >> 1; j < SKY_H; j++) { const el = elOf(j), oc = (1 + 2 * el) / 3, low = (1 - el) ** 5; for (let i = 0; i < SKY_W; i++) { const o = j * SKY_W + i, s = o * 3, az = 0.5 + 0.5 * Math.cos((PI * i) / (SKY_W - 1)), w1 = red * (1 - el) ** 7 * (0.4 + 0.6 * az), w2 = red * Math.exp(-(((el - 0.3) / 0.22) ** 2)) * (0.25 + 0.75 * az) * 0.6, b1 = rose * (1 - az) ** 1.4, tw = clamp(low + 0.55 * k, 0, 1), tl = mix(lum(up), lum(town), tw), w3 = b1 * Math.exp(-(((el - 0.16) / 0.1) ** 2)), w4 = b1 * step(0.09, 0.015, el), pc = peach * 0.09 * Math.max(0, A.d[s] - A.d[s + 2]) * gain * last; for (let c = 0; c < 3; c++) data[o * 4 + c] = mix((A.d[s + c] * gain * last + [0, -0.45, 1][c] * pc) * mix(1, [1.18, 0.95, 0.88][c], w1) * mix(1, [1.16, 0.95, 1.2][c], w3) * mix(1, [0.84, 0.92, 1.12][c], w4) * mix(1, [1.05, 0.97, 1.02][c], w2) * mix(1, [0.84, 0.97, 1.09][c], blue * clamp(el * 3, 0, 1)), grey[c] * Lz * oc, k) + glow * mix(mix(up[c], town[c], tw), lid[c] * tl, k) * (1 + 0.9 * k); data[o * 4 + 3] = 1; } }
  for (let j = 0; j < 24; j++) { const el = (j + 0.5) / 24, v = (Math.sqrt(el) * 0.5 + 0.5) * (SKY_H - 1), a = Math.min(SKY_H - 2, v | 0), f = v - a; for (let i = 0; i < SKY_W; i++) { const w = (el * 2 * PI) / (24 * SKY_W); for (let c = 0; c < 3; c++) E[c] += w * mix(data[(a * SKY_W + i) * 4 + c], data[((a + 1) * SKY_W + i) * 4 + c], f); } }
  // below the horizon: the lit ground, fading in from the haze
  for (let j = 0; j < SKY_H >> 1; j++) { const f = Math.min(1, -elOf(j) / 0.18), h = (SKY_H >> 1) * SKY_W; for (let i = 0; i < SKY_W; i++) for (let c = 0; c < 4; c++) data[(j * SKY_W + i) * 4 + c] = c === 3 ? 1 : mix(data[(h + i) * 4 + c], (([0.16, 0.155, 0.15][c] * (E[c] + sun[c] * smu)) / PI) * 0.55, f); }
  const warm = (q) => { const d = 0.13 * peach * Math.max(0, q[0] - q[2]); return [q[0], q[1] - 0.45 * d, q[2] + d]; }, up2 = (h) => warm(AIR.trans(h, Math.sin((alt * PI) / 180)).map((v, c) => Math.min(9, (v * AIR.S0[c] * gain) / 1.12) * (1 - dark) + [0.050, 0.062, 0.095][c] * moon)); // the sun as clouds see it: it leaves them later than the street
  return { data, w: SKY_W, h: SKY_H, sun, E, night: dark, high: up2(1.6), ice: up2(9) };
}
/** Reads the table: d = direction, s = direction of the sun (both need not be unit length on the ground). */
export function skyAt(T, d, s) { const l = Math.hypot(d[0], d[1]) || 1e-6, m = Math.hypot(s[0], s[1]) || 1e-6, el = d[2] / Math.hypot(d[0], d[1], d[2]), i = Math.round((Math.acos(clamp((d[0] * s[0] + d[1] * s[1]) / (l * m), -1, 1)) / PI) * (T.w - 1)), j = Math.round((Math.sign(el) * Math.sqrt(Math.abs(el)) * 0.5 + 0.5) * (T.h - 1)), o = (j * T.w + i) * 4; return [T.data[o], T.data[o + 1], T.data[o + 2]]; }
export const GLSL_SKY = /* glsl */ `
vec3 skyAt(vec3 d){ vec2 s=normalize(uSunV.xy+1e-5), h=normalize(d.xy+1e-5); float el=d.z; return texture2D(tSky,vec2(acos(clamp(dot(s,h),-1.,1.))/3.14159265*(63./64.)+.5/64.,(sign(el)*sqrt(abs(el))*.5+.5)*(47./48.)+.5/48.)).rgb; }
vec3 skyAz(float c, float el){ return texture2D(tSky,vec2(acos(clamp(c,-1.,1.))/3.14159265*(63./64.)+.5/64.,(sign(el)*sqrt(abs(el))*.5+.5)*(47./48.)+.5/48.)).rgb; } // the same by the cosine of the angle to the sun on the ground
`;
/** The same function for the finished picture of the sky with its clouds (sky.js, uniform tSeen), so that it can take the place of the table. */
export const GLSL_SEEN = /* glsl */ `vec3 skyAt(vec3 d){ d.z=max(d.z,.004); vec2 q=d.xy/(abs(d.x)+abs(d.y)+d.z); return textureLod(tSky,vec2(q.x+q.y,q.x-q.y)*.5+.5,0.).rgb; }
`;
/** How the eye takes the colour out of the light around it. Where hardly any light was measured (walled in, or not worked out yet) it changes nothing, and it never goes far. */
export function balance(e, k, out) {
  const g = e ? Math.min(e[0], e[1], e[2]) : 0; if (!k || !(g > 1e-4)) return out.set(1, 1, 1); const q = (v) => Math.max(0.75, Math.min(1.4, (e[1] / v) ** k)); return out.set(q(e[0]), 1, q(e[2]));
}
const LAMPS = [1.17, 1, 0.74]; // a street with nothing but lamps
/** The white of the picture. By day nearer to the sun than to the light around the eye, so that sunny stone is only a little warm and the shade clearly blue, as cameras keep it;
 *  by night the lamps, but only half of the way: photos of the city at night keep a warm cast (saturation .39 to .48), with the lamps taken for white a street looks like a black and white picture. */
export function whiteOf(eye, sun, night, out, low = 0, town = LAMPS) { // low: 1 when the sun stands low, whose warm light nobody wants corrected away; town: the colour of the lights around
  const e = eye && Math.min(...eye) > 1e-4 ? eye.map((v, i) => v + 0.02 * sun[i]) : null, day = 1 - night, s = Math.min(...sun) > 0.05 ? 0.12 * day * (1 - 0.8 * low) : 0, q = (v, k) => Math.max(0.8, Math.min(1.35, v ** k)); balance(e, 0.7 * day * (1 - 0.45 * low), out); if (!e) return out;
  return out.set(out.x * q(sun[1] / sun[0], s) * q(town[1] / town[0], 0.48 * night), 1, out.z * q(sun[1] / sun[2], s) * q(town[1] / town[2], 0.48 * night));
}
