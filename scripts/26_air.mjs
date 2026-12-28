// The colours of the far air for the map (HOURS in src/air.js): the sky of the walk (src/walk/gfx/atmo.js) at a few heights of the sun, opened and developed by its film (src/walk/gfx/film.js) as in the near view (src/walk/view.js).
//   node scripts/26_air.mjs          prints the list;   node scripts/26_air.mjs write   puts it into src/air.js
import { readFileSync, writeFileSync } from 'node:fs';
import { skyOf, whiteOf } from '../src/walk/gfx/atmo.js';
import { eyeOf, printOf, curve, develop } from '../src/walk/gfx/film.js';

const { max, min, sqrt, round, log2, sin, PI, abs } = Math, unit = (x) => max(0, min(1, x)), ease = (x) => x * x * (3 - 2 * x), SIDE = PI / 2;
export const SUNS = [-18, -12, -9, -7.5, -6, -4, -2.5, -1, 1, 3, 5, 8, 14, 26, 40, 72];
/** Whoever stands in a street at this hour: at(az, el) the sky there (az from the sun, el the sine of the height), show(c) a light as the picture shows it, 0..255. */
export function hourAt(alt, cloud = 0) {
  const night = ease(unit((1 - alt) / 10.5)), golden = unit(1 - abs(alt - 3) / 11), T = skyOf(alt, cloud, { az: 0, moon: null, white: 0, town: { az: SIDE, k: 0 } }), open = 6 / max(0.12, T.sun[1] * (0.5 * sin((max(alt, 0) * PI) / 180) + 0.3) + T.E[1]);
  const e = eyeOf({ night, golden, white: 0, open, high: 1, rain: 0, fog: 0 }), p = printOf({ night: e.dusk, golden, cloud, white: e.white }), f = curve(p.a, p.d, p.mid, p.top), wb = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }; whiteOf(T.E, T.sun, night, wb, golden);
  { const up = max(0, sin((alt * PI) / 180)) * 0.5, o = T.sun.map((v, i) => T.E[i] + v * up * 2), m = 0.25 * o[0] + 0.6 * o[1] + 0.15 * o[2], k = 0.7 * (1 - night) * (1 - golden); wb.x += (m / o[0] - wb.x) * k; wb.y += (m / o[1] - wb.y) * k; wb.z += (m / o[2] - wb.z) * k; const low = (1 - night) * golden; wb.x *= 1 + 0.1 * low; wb.y *= 1 - 0.12 * low; wb.z *= 1 - 0.07 * low; } // the last step of the white, as in view.js
  const at = (az, el) => { const i = ((round(((az + PI) / (2 * PI)) * T.w - 0.5) % T.w) + T.w) % T.w, j = round((sqrt(el) * 0.5 + 0.5) * (T.h - 1)), o = (j * T.w + i) * 4; return [T.data[o], T.data[o + 1], T.data[o + 2]]; };
  const V = e.V, ev = (m) => { const a = m - 0.6, b = -m - 0.6, c = m - 2.6; return -V[0] * 0.5 * (a + sqrt(a * a + 0.5)) - V[3] * 0.5 * (c + sqrt(c * c + 1)) + V[1] * 0.5 * (b + sqrt(b * b + 0.5)); };
  const show = (c) => { const k = e.open * 2 ** ev(log2(0.25 * c[0] + 0.6 * c[1] + 0.15 * c[2] + 1e-5) + log2(e.open) + 2.474), o = [0, 0, 0]; develop(c[0] * wb.x * k, c[1] * wb.y * k, c[2] * wb.z * k, p, f, o); return o.map((v) => round(v * 255)); };
  return { T, at, show };
}
/** The colour that a thin veil of this air, a fifth of the way, seems to have before a dark wall: the film shows dim gold deeper than bright gold. By day it is that of the air itself. */
const veil = (q, h) => { const wall = q.T.E.map((v) => v * 0.0315), full = q.show(h), a = q.show(wall), b = q.show(wall.map((v, i) => v * 0.8 + h[i] * 0.2)), x = (b[0] - a[0]) / (full[0] - a[0]); return full.map((v, i) => round(max(v * 0.5, min(255, a[i] + (b[i] - a[i]) / x)))); };
export const hours = () => SUNS.map((alt) => { const q = hourAt(alt), g = hourAt(alt, 0.97), m = 0.27; return [alt, ...q.show(q.at(SIDE, 0.04)), ...q.show(q.at(0, 0.04)), ...q.show(q.at(-SIDE, 0.17)), ...q.show(q.at(-SIDE, 0.5)), ...g.show(g.T.E.map((v) => v * m)), ...veil(q, q.at(SIDE, 0.04)), ...veil(q, q.at(0, 0.04))]; });
if (process.argv[1]?.endsWith('26_air.mjs')) {
  const text = `export const HOURS = [${hours().map((r) => `[${r.join(', ')}]`).join(', ')}];`; if (process.argv[2] !== 'write') console.log(text); else { const f = new URL('../src/air.js', import.meta.url), s = readFileSync(f, 'utf8'), n = s.match(/export const HOURS = .*;/g); if (n?.length !== 1) throw new Error('HOURS'); writeFileSync(f, s.replace(n[0], text)); }
}
