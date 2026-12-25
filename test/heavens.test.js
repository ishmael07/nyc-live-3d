// The heavens against published places: almanac values for New York and well-known events.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moonAt, planetsAt, starsAt, sunAt, toGround, days, lift, STARS } from '../src/walk/gfx/heavens.js';
import { sunPosition } from '../src/env.js';
const RAD = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], apart = (a, b) => Math.acos(Math.min(1, dot(a, b))) / RAD, at = (s) => new Date(s);
test('the sun of this file is the sun of env.js', () => { for (const s of ['2026-01-05T15:00Z', '2026-06-21T23:00Z', '2026-10-01T03:00Z']) { const p = sunPosition(at(s)), v = sunAt(days(at(s))); assert.ok(apart(v, [Math.sin(p.az) * Math.cos(p.alt), Math.cos(p.az) * Math.cos(p.alt), Math.sin(p.alt)]) < 0.02, s); } });
test('the moon covers the sun when it did: total eclipse of 8 April 2024, partial over New York at 15:25, nine tenths', () => {
  const t = at('2024-04-08T19:25:30Z'), m = moonAt(t), s = sunAt(days(t)), gap = apart(m.dir, s); assert.ok(gap < 0.3, `${gap.toFixed(3)} degrees apart`); assert.ok(m.k < 0.001);
  const full = moonAt(at('2025-03-14T06:59Z')); assert.ok(full.k > 0.998, 'total eclipse of the moon'); assert.ok(full.alt > 0.6, 'high over New York');
});
test('the phases of 2026 come on their days', () => { // US Naval Observatory: full 3 Jan 10:03, 3 Mar 11:38, 29 Jun 23:57; new 18 Jan 19:52, 12 Aug 17:37; first quarter 26 Jan 04:47; last quarter 10 Jan 15:48 (UT)
  for (const s of ['2026-01-03T10:03Z', '2026-03-03T11:38Z', '2026-06-29T23:57Z']) assert.ok(moonAt(at(s)).k > 0.995, s); for (const s of ['2026-01-18T19:52Z', '2026-08-12T17:37Z']) assert.ok(moonAt(at(s)).k < 0.004, s);
  const a = moonAt(at('2026-01-26T04:47Z')), b = moonAt(at('2026-01-10T15:48Z')); assert.ok(Math.abs(a.k - 0.5) < 0.015 && a.wax, `${a.k}`); assert.ok(Math.abs(b.k - 0.5) < 0.015 && !b.wax, `${b.k}`);
  for (let i = 0; i < 60; i++) { const m = moonAt(new Date(Date.UTC(2026, 0, 1 + i * 6))); assert.ok(m.size > 0.0042 && m.size < 0.0050 && m.km > 355000 && m.km < 408000); assert.ok(Math.abs(Math.hypot(...m.dir) - 1) < 1e-9 && Math.abs(dot(m.north, m.dir)) < 1e-9); }
});
test('stars and planets stand where the almanac has them', () => {
  const d = at('2026-01-15T03:00Z'), G = toGround(days(d)), S = starsAt(d), up = (v) => [dot(G[0], v), dot(G[1], v), dot(G[2], v)], alt = (v) => Math.asin(up(v)[2]) / RAD, pole = S[31]; assert.ok(Math.abs(alt(pole.dir) - 40.74) < 0.8, `Polaris ${alt(pole.dir).toFixed(2)}`); assert.ok(alt(S[0].dir) > 20 && alt(S[0].dir) < 34 && up(S[0].dir)[1] < 0, 'Sirius in the south on a January evening'); assert.ok(alt(S[2].dir) < 5, 'Vega is down');
  const J = planetsAt(d).find((p) => p.name === 'Jupiter'), pollux = S[11]; assert.ok(apart(J.dir, pollux.dir) < 9 && J.mag < -2.4 && J.mag > -3, `Jupiter in the Twins in January 2026: ${apart(J.dir, pollux.dir).toFixed(1)}, ${J.mag.toFixed(1)}`);
  const c = planetsAt(at('2020-12-21T18:20Z')), [ju, sa] = [c[3], c[4]]; assert.ok(apart(ju.dir, sa.dir) < 0.25, `the great conjunction: ${apart(ju.dir, sa.dir).toFixed(3)}`); const v = planetsAt(at('2026-08-15T00:00Z'))[1]; assert.ok(v.mag < -4 && v.mag > -4.7, `Venus ${v.mag.toFixed(2)}`);
  let seen = 0; for (const s of S) if (alt(s.dir) > 5 && s.mag < 3.6) seen++; assert.ok(seen >= 40 && seen <= 100, `${seen} stars`); assert.ok(STARS.every((s) => s[0] >= 0 && s[0] < 24 && Math.abs(s[1]) < 90));
});
test('the air lifts the sun by half a degree when it sets', () => { assert.ok(lift(-0.5) > 0.5 && lift(-0.5) < 0.65); assert.ok(lift(0) > 0.45 && lift(0) < 0.5); assert.ok(lift(45) < 0.02); });
