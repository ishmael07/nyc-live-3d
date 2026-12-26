// The sky in numbers, against what was measured under real ones, and the way from one hour to the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { skyOf, skyAt, luxOf, moonLux, clearLux, unitOf, lampsAt, glowAt, sunBeam } from '../src/walk/gfx/atmo.js';
import { createLight, airFor } from '../src/walk/light.js';
import { env, updateEnv } from '../src/env.js';
import { sensor, burning, driving } from '../src/walk/lamps.js';
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, near = (v, a, b, m) => assert.ok(v >= a && v <= b, `${m}: ${v}`), dir = (az, el) => [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
test('the light of the open sky is the one the almanacs print, at noon, at sunset and at the three ends of twilight', () => {
  for (const [a, lo, hi] of [[60, 95000, 115000], [26, 38000, 50000], [10, 9000, 13000], [0, 600, 900], [-0.8, 400, 520], [-6, 3, 3.8], [-12, 0.0075, 0.0087], [-18, 0.0005, 0.0008]]) near(luxOf(a), lo, hi, `${a} degrees`);
  for (let a = -18; a <= 73; a += 0.5) { const c = clearLux(a), all = lum(c.E) + lum(c.sun) * Math.max(0, Math.sin((a * Math.PI) / 180)); near(all / luxOf(a), 0.93, 1.07, `the table at ${a}`); }
  near(moonLux(90, 1), 0.24, 0.3, 'full moon overhead'); near(moonLux(60, 0.5) / moonLux(60, 1), 0.05, 0.13, 'half moon: a tenth'); assert.ok(moonLux(60, 0) < 0.001 && moonLux(-3, 1) === 0);
});
test('from -18 to 73 degrees nothing jumps: neither the light, nor the picture, nor what lamps and windows get', () => {
  let was = null; for (let i = 0; i <= 1820; i++) { const a = -18 + i * 0.05, u = unitOf(a), b = sunBeam(a, [0, 0, 0]), q = { u, lamps: lampsAt(a), glow: glowAt(a), sun: lum(b) }; if (was) { near(u / was.u, 0.90, 1.001, `unit at ${a.toFixed(2)}`); assert.ok(Math.abs(q.lamps - was.lamps) < 0.035 && Math.abs(q.glow - was.glow) < 0.06, `lamps at ${a.toFixed(2)}`); assert.ok(Math.abs(q.sun - was.sun) < 0.05, `sun at ${a.toFixed(2)}: ${q.sun - was.sun}`); } was = q; }
  let old = null; for (let a = -14; a <= 30; a += 0.25) { const s = skyOf(a, 0.1, { az: 0 }), v = [lum(s.E), ...[[0, 0.1], [0, 0.6], [1.57, 0.4], [3.1, 0.1], [0, 1.5]].map(([z, e]) => lum(skyAt(s, dir(z, e))))]; if (old) v.forEach((x, i) => near(x / old[i], 0.82, 1.22, `place ${i} at ${a}`)); old = v; }
});
test('twilight has its parts: the belt above the shadow of the earth, pink light a quarter of an hour after sunset, then blue', () => {
  const s = skyOf(-2, 0, { az: 0 }), away = (e) => skyAt(s, dir(Math.PI, e)), rb = (c) => c[0] / c[2]; assert.ok(rb(away(0.2)) > rb(away(0.02)) * 1.25, 'the belt is redder than the shadow below it'); assert.ok(lum(away(0.2)) > lum(away(0.02)) * 1.3, 'and brighter'); assert.ok(rb(away(0.2)) > rb(away(0.9)) * 1.6, 'and redder than the sky above');
  const p = skyAt(skyOf(-4, 0, { az: 0 }), dir(0, 0.3)), q = skyAt(skyOf(-1, 0, { az: 0 }), dir(0, 0.3)); assert.ok(p[0] / p[1] > (q[0] / q[1]) * 1.15 && p[2] > p[1] * 0.95, `purple light: ${p.map((v) => v.toFixed(3))}`); const z = skyAt(skyOf(-6, 0, { az: 0 }), dir(1, 1.4)); assert.ok(z[2] / z[0] > 2, 'the blue hour');
  const fire = skyOf(-1.5, 0); assert.ok(lum(fire.sun) < 0.002 && lum(fire.ice) > 0.15 && fire.ice[0] > fire.ice[2] * 1.6, 'high clouds burn when the streets have no sun left');
});
test('the sun stands where it stands: the brightest side of the sky turns with it, and the moon lights a night of its own', () => {
  for (const az of [-3, -1.2, 0.4, 2.5]) { const s = skyOf(3, 0, { az }); let best = 0, at = 0; for (let i = 0; i < 128; i++) { const a = (i / 128) * 2 * Math.PI - Math.PI, l = lum(skyAt(s, dir(a, 0.1))); if (l > best) { best = l; at = a; } } assert.ok(Math.abs(at - az) < 0.08, `${at} for ${az}`); }
  const dark = skyOf(-20, 0, { az: 0 }), full = skyOf(-20, 0, { az: 0, moon: { alt: 60, az: 1, lux: 0.25 } }); assert.ok(lum(dark.sun) === 0 && full.sun[1] > 0.03 && full.sun[1] < 0.08); assert.ok(lum(full.E) > lum(dark.E)); const town = skyOf(-20, 0, { az: 0, town: { az: 1, k: 1.5 } }); assert.ok(lum(skyAt(town, dir(1, 0.05))) > 1.6 * lum(skyAt(town, dir(-2.1, 0.05))), 'the glow over Midtown'); assert.ok(lum(skyAt(skyOf(-20, 0.95, { az: 0 }), dir(0, 1.4))) > 2.5 * lum(skyAt(dark, dir(0, 1.4))), 'low clouds throw it back');
});
test('street lamps come on one after another within a quarter of an hour, and at dusk the sky wins over them', () => {
  const at = Array.from({ length: 600 }, (_, i) => sensor(i * 34, (i % 7) * 11)); assert.ok(Math.min(...at) < -3.8 && Math.max(...at) > -1.8 && Math.min(...at) > -4.2 && Math.max(...at) < -1.4); const lit = (a, o) => at.reduce((n, _, i) => n + burning({ altDeg: a, az: 3, cloud: 0, ...o }, i * 34, (i % 7) * 11), 0) / 600;
  assert.equal(lit(0), 0); near(lit(-2.8), 0.35, 0.65, 'half of them'); assert.equal(lit(-4.3), 1); assert.ok(lit(-2, { cloud: 1 }) > lit(-2) + 0.3, 'earlier under clouds'); assert.ok(lit(-2.8, { az: 0 }) >= lit(-2.8), 'in the morning they stay on a little longer'); let drive = 0; for (let i = 0; i < 200; i++) drive += driving({ altDeg: -0.8, cloud: 0 }, i) / 200; near(drive, 0.6, 1, 'cars at sunset'); assert.equal(driving({ altDeg: 20, cloud: 0 }, 3), 0);
  // 26 lux under a lamp, unit 1.5 x 1 on the picture: against the open sky
  const share = (a) => (lampsAt(a) * 1.5 * 4.3) / lum(skyOf(a, 0).E); assert.ok(share(-1) < 0.15 && share(-3) < 1, `${share(-3)}`); assert.ok(share(-9) > 40);
});
test('a day in 48 minutes runs smoothly: no picture differs from the one before by more than an eye can follow', () => {
  const weather = { cloud: 0.2, white: 0 }, sky = { U: {}, set() {}, place() {} }, up = [], L = createLight({ env, weather, sky, open: (E) => up.push([...E]) }), t0 = Date.parse('2026-03-20T09:00Z'); let was = null, looks = 0, last = null, worst = 0; env.t = 0; // pinned to the moments below
  for (let i = 0; i < 48 * 60 * 5; i++) { updateEnv(new Date(t0 + i * 200 * 30)); if (!i) L.now(); L.step(0.2, 0, 0); if (L.s !== last) { looks++; last = L.s; } const v = [lum(L.s.E), env.night, env.lamps, env.glow, lum(env.sunColor.toArray())]; if (was) { worst = Math.max(worst, Math.abs(v[0] / was[0] - 1)); assert.ok(Math.abs(v[0] / was[0] - 1) < 0.045, `sky ${v[0] / was[0]} at ${env.altDeg}`); for (const k of [1, 2, 3]) assert.ok(Math.abs(v[k] - was[k]) < 0.04, `${k} at ${env.altDeg}`); assert.ok(Math.abs(v[4] - was[4]) < 0.06, `sun ${v[4]} ${was[4]} at ${env.altDeg}`); } was = v; }
  assert.ok(looks > 500 && looks < 15000, `${looks} skies`);
});
test('the air changes with the day: thick in July, crystal after rain, and on some calm mornings mist that is gone by ten', () => {
  const at = (iso, alt, az, w = {}) => airFor(Date.parse(iso), alt, az, { cloud: 0.1, ...w }), mean = (m, f) => Array.from({ length: 28 }, (_, d) => f(`2026-${m}-${String(d + 1).padStart(2, '0')}T16:00Z`)).reduce((a, b) => a + b, 0) / 28; assert.ok(mean('01', (t) => at(t, 30, -1).clear) > 1.35 * mean('07', (t) => at(t, 60, -1).clear));
  assert.ok(at('2026-07-10T16:00Z', 60, -1, { wet: 1 }).clear > 1.2 * at('2026-07-10T16:00Z', 60, -1).clear); let misty = 0; for (let d = 1; d <= 30; d++) { const t = `2026-09-${String(d).padStart(2, '0')}T10:45Z`, m = at(t, 1, 0.1).mist; assert.ok(m >= 0 && m <= 1); if (m > 0.4) misty++; assert.equal(at(t, 1, 3).mist, 0, 'not in the evening'); assert.equal(at(t, 16, 0.1).mist, 0, 'not by ten'); assert.equal(at(t, 1, 0.1, { rain: 1 }).mist, 0); } assert.ok(misty >= 6 && misty <= 22, `${misty} misty mornings in September`);
  for (let d = 0; d < 365; d++) { const q = airFor(Date.UTC(2026, 0, 1 + d, 15), 20, -1, {}); assert.ok(q.clear > 0.45 && q.clear < 1.9 && q.dust > 0.2 && q.dust < 1.8); }
});
test('after sunset the west burns through gold and not like neon, and the change to the colours of the night has no step', () => {
  const at = (T, el) => { const a = (el * Math.PI) / 180; return skyAt(T, [Math.cos(a), 0, Math.sin(a)]); };
  for (let alt = -1; alt >= -8; alt -= 0.5) { const [r, g, b] = at(skyOf(alt, 0, { az: 0 }), 3); assert.ok(r > g && g > b, `${alt}: ${[r, g, b]}`); assert.ok(b < 0.7 * g + 0.02 && r < 6 * g, `${alt}: ${[r, g, b]}`); }
});
