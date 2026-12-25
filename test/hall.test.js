// The hall between the street and the trains: the arms of the turnstiles, and the people who walk through them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armAt, spin, pushed, cabinet, tripod, exitGate, vendor, booth, BOOTH, LANE, HALF, HUB } from '../src/live/gates.js';
import { createHallCrowd, wayOf } from '../src/walk/people/hall.js';

const near = (a, b, e = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < e), TURN = (2 * Math.PI) / 3;
test('three arms, one across the way; a third of a turn puts the next one in its place', () => {
  assert.ok(near(armAt(0), [-1, 0, 0])); for (const k of [1, 2]) { const a = armAt(k * TURN); assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-9 && a[2] < -0.7 && a[0] > -0.3, `${a}`); }
  for (const t of [0.3, 1, TURN]) assert.ok(near(spin(armAt(0), t), armAt(t), 1e-9)); assert.ok(near(spin(armAt(2 * TURN), TURN), armAt(0), 1e-9)); assert.ok(armAt(0.6)[1] > 0, 'pushed the way one walks in');
  assert.equal(pushed(-1), 0); assert.equal(pushed(1), 1); assert.ok(pushed(0) > 0.3 && pushed(0) < 0.6);
});
test('the parts of a turnstile are whole, and between two of them there is room for a person', () => {
  for (const P of [cabinet(true), cabinet(false), tripod, exitGate(), vendor, booth]) { assert.ok(P.n > 100 && P.i.length % 3 === 0); for (const k of ['p', 'a', 'u', 'c']) assert.ok(P[k].every(Number.isFinite)); assert.ok(P.i.every((i) => i < P.n)); }
  let reach = 0; for (let i = 0; i < tripod.n; i++) reach = Math.min(reach, tripod.p[i * 3]); assert.ok(LANE - 2 * HALF > 0.6); assert.ok(HUB[0] + reach > -(LANE - HALF) + 0.03, 'the arm does not touch the next cabinet'); assert.ok(HUB[0] + reach < -(LANE - HALF) + 0.2, 'and nobody slips past it');
  for (let i = 0; i < booth.n; i++) { const [l, a, h] = booth.p.subarray(i * 3, i * 3 + 3); assert.ok(l > -0.2 && l < BOOTH.d + 0.01 && Math.abs(a) < BOOTH.a + 0.11 && h >= 0 && h < BOOTH.h + 0.01, `the booth keeps to its place: ${l} ${a} ${h}`); }
});
// a hall as station.js returns it, without its picture
const hall = (n = 2, ways = []) => { const W = 5.6, S0 = -12, S1 = 12, G0 = -2.7, dw = n > 2 ? 2.2 : 2.6, boxes = [[-W - 1, -W, S0, S1], [W, W + 1, S0, S1], [2.65, W, -7.05, -3.55], [-W, -W + 0.68, -8.7, -5.5], [-W, -2.85, -0.12, 0.12], [2.85, W, -0.12, 0.12]]; for (let i = 0; i <= 6; i++) boxes.push([G0 + i * 0.9 - HALF, G0 + i * 0.9 + HALF, -0.66, 0.66]); for (const [x, y] of [[-3.5, -9.144], [3.5, -9.144], [-3.5, -4.572], [-3.5, 0], ...[-1, 1].flatMap((d) => (ways.some((w) => w.sd === d) ? [6.3, 10.7] : [4.572, 9.144]).slice(0, n > 2 ? 1 : 2).map((y) => [d * 3.5, y]))]) boxes.push([x - 0.25, x + 0.25, y - 0.25, y + 0.25]);
  return { W, S0, S1, X: 100, Y: 200, up: { l: 0, w: 3 }, gates: [0, 1, 2, 3, 4, 5].map((i) => G0 + i * 0.9 + 0.45), downs: Array.from({ length: n }, (_, i) => ({ l: (i - (n - 1) / 2) * (n > 2 ? 3.5 : 4.6), w: dw })), ways, boxes }; };
test('the way through the hall runs clear of everything that stands there', () => {
  for (const n of [1, 2, 3]) for (const ways of [[], [{ sd: 1, s: 4.2, trigger: 7.5 }, { sd: -1, s: 4.2, trigger: -7.5 }, { sd: 1, s: 8.4, trigger: 7.5 }]]) { const h = hall(n, ways); for (let k = 0; k < 6; k++) for (const end of [...h.downs, ...ways]) for (const u of [0, 0.3, 0.7, 1]) for (const inwards of [true, false]) {
    const P = wayOf(h, k, end, u, inwards); for (let i = 1; i < P.length; i++) for (let t = 0; t <= 1; t += 0.02) { const l = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, s = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t; for (const b of h.boxes) { if (Math.abs(b[0]) >= 5.6 - 1e-9 && ways.length && Math.abs(l) > 5) continue; const r = 0.17; assert.ok(!(l > b[0] - r && l < b[1] + r && s > b[2] - r && s < b[3] + r), `${n} stairs, gate ${k}, ${inwards ? 'in' : 'out'}, at ${l.toFixed(2)} ${s.toFixed(2)} in ${b}`); } }
  } }
});
test('people come and go, push the arms, never stand inside each other or in a cabinet, and leave no one behind', () => {
  let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), h = hall(2), S = { kind: 'hall', hall: h }, me = { x: 100, y: 210, speed: 0, heading: 0 }, taps = [], inside = { state: S, world: { height: () => -5 } };
  const C = createHallCrowd({ make: () => ({ r: rnd(), h: 1, style: 'walk' }), me, inside, rnd, clock: () => Date.UTC(2026, 5, 10, 12, 30), sound: (n) => taps.push(n) }); let turned = 0, most = 0, tight = 0, through = 0; const seen = new Set();
  for (let i = 0; i < 60 * 240; i++) { C.update(1 / 60); most = Math.max(most, C.list.length); for (const p of C.list) { seen.add(p); const l = p.x - h.X, s = p.y - h.Y; assert.ok(Number.isFinite(l + s) && p.under); assert.ok(p.way === undefined || typeof p.way === 'string', '`way` is how somebody walks, not where to: people/motion.js reads it'); for (const b of h.boxes.slice(2)) if (l > b[0] + 0.02 && l < b[1] - 0.02 && s > b[2] + 0.02 && s < b[3] - 0.02) through++; for (const q of C.list) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 0.2) tight++; } for (const t of h.crowd) if (t > 0) turned++; }
  assert.ok(most <= 17 && most > 6, `${most} at once`); assert.ok(seen.size > 60, `${seen.size} people in four minutes`); assert.ok(taps.length > 20 && taps.every((t) => t === 'tap')); assert.ok(turned > 600, `${turned}`); assert.ok(through === 0, `${through} frames inside a thing`); assert.ok(tight < 60 * 240 * 0.02, `${tight} frames too close`);
  S.kind = 'plat'; C.update(1 / 60); assert.equal(C.list.length, 0); assert.equal(h.crowd, null);
});
