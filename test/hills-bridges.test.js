// The great bridges and the railways on the hills: the models meet the true roadway, their piers stand in the ground, trains run where the steel is.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { hills } from '../src/height.js';
import { BRIDGES, CROSSINGS, place, along, aloft, LIFT } from '../src/city/spans.js';
import { give, trueRails, bridgeUp } from '../src/walk/levels/true.js';
import { Network, Path } from '../src/live/network.js';
import { heights } from '../src/live/structure.js';
const { model: great } = await import('../src/walk/icons/bridges.js'), { model: small } = await import('../src/walk/icons/bridges/index.js');

const { abs, hypot, max, min } = Math, at = (p) => new URL(`../public/data/${p}`, import.meta.url);
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
const json = (f) => JSON.parse(fs.readFileSync(at(f))), flat = new Network(json('subway.json'));
hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(at('map/height.pmtiles'))) }, far: fs.readFileSync(at('map/height-far.bin')) });
give(gunzipSync(fs.readFileSync(at('map/decks.bin')))); const net = await trueRails(new Network(json('subway.json')));

test('a bridge takes its true height: roadway at the true one, piers in the ground, cables with the deck', async () => {
  for (const [b, make] of [...BRIDGES.map((b) => [b, great]), ...CROSSINGS.slice(0, 6).map((b) => [b, small])]) {
    assert.ok(b.high, b.key); const q = [0, 0]; for (let t = b.from; t <= b.to; t += 300) { place(b, t, 0, q); await hills.around(q[0], q[1], 60); }
    const P = []; for (let t = b.from + 5; t < b.to; t += 17) P.push(t, 0, 0, t, 0, b.deck(t), t, 0, b.deck(t) + 20); const F = Float32Array.from(P); bridgeUp(P, b, place);
    for (let i = 0; i < P.length; i += 9) { const t = P[i]; place(b, t, 0, q); if (b.deck(t) < 0.3) continue; assert.ok(abs(P[i + 5] - b.high(t)) < 1e-6); assert.ok(P[i + 2] < hills.true(q[0], q[1]) - 0.3, 'a foot in the ground'); assert.ok(abs(P[i + 8] - P[i + 5] - 20) < 1e-3); } void F; void make;
  }
});
test('the model and the roads of the bridge agree', () => { const b = BRIDGES[0], q = [0, 0]; for (let t = b.from; t < b.to; t += 50) { place(b, t, 0, q); assert.ok(abs(aloft(b, t, q[0], q[1]) + hills.h(q[0], q[1]) - b.high(t)) < 1e-6); } });
test('tracks keep their line and their stops, and get true heights', () => {
  let n = 0, worst = 0; for (const [k, e] of net.edges) { const o = flat.edges.get(k); assert.ok(abs(e.len - o.len) < 0.6, `${k}: ${e.len} for ${o.len}`); const m = e.f.length - 3, w = o.f.length - 3; worst = max(worst, hypot(e.f[0] - o.f[0], e.f[1] - o.f[1]), hypot(e.f[m] - o.f[w], e.f[m + 1] - o.f[w + 1])); if (e.F) n++; } assert.ok(n > 300); assert.ok(worst < 0.01);
  const S = (name, r) => Object.values(net.stops).find((s) => s.n === name && (!r || s.r.includes(r)));
  assert.ok(S('125 St', '1').z > 14, `125 St: ${S('125 St', '1').z}`); assert.ok(S('Smith-9 Sts').z > 20, `Smith-9 Sts ${S('Smith-9 Sts').z}`); assert.equal(S('Times Sq-42 St').z, flat.stops[S('Times Sq-42 St').id].z);
});
test('two tracks that meet in a station meet at one height', () => {
  const ends = new Map(), bad = []; for (const [k, e] of net.edges) { if (!e.F) continue; const [a, b, d] = k.split('>'); for (const [id, i] of [[a, 0], [b, e.F.length - 1]]) { const q = `${id}${d}`; if (e.f[i * 3 + 2] < 2) continue; (ends.get(q) || ends.set(q, []).get(q)).push([e.F[i], k, e.f[i * 3], e.f[i * 3 + 1]]); } }
  for (const [q, L] of ends) for (const l of L) if (hypot(l[2] - L[0][2], l[3] - L[0][3]) < 3 && abs(l[0] - L[0][0]) > 0.3) bad.push(`${q} ${l[1]} ${(l[0] - L[0][0]).toFixed(2)}`); assert.ok(bad.length < 4, `${bad.length}: ${bad.slice(0, 8).join('; ')}`);
});
test('no train climbs up to the street over its cut and down again: the tracks in cuts and on banks run even, also where one goes on into the next', () => {
  const steep = [], step = [], ends = new Map(); let n = 0; for (const [k, e] of net.edges) { if (!e.F) continue; const [a, b, way] = k.split('>'), D = e.d, N = D.length; let i = 0; const at = (s) => { while (i < N - 2 && D[i + 1] < s) i++; return e.F[i] + ((e.F[i + 1] - e.F[i]) * min(1, max(0, (s - D[i]) / (D[i + 1] - D[i] || 1)))); }; let last = at(0); for (let s = 10; s < e.len; s += 10) { const z = at(s); n++; if (abs(z - last) > 1.4) steep.push(`${k} ${e.f[i * 3] | 0},${e.f[i * 3 + 1] | 0} ${((abs(z - last) / 10) * 100) | 0} %`); last = z; } for (const [q, j] of [[a + way, 0], [b + way, N - 1]]) (ends.get(q) || ends.set(q, []).get(q)).push([k, e.F[j], e.f[j * 3], e.f[j * 3 + 1]]); }
  for (const L of ends.values()) for (const l of L) if (hypot(l[2] - L[0][2], l[3] - L[0][3]) < 1 && abs(l[1] - L[0][1]) > 0.3) step.push(`${l[0]} ${(l[1] - L[0][1]).toFixed(1)} m`); assert.ok(n > 50000, `${n}`); assert.ok(steep.length < 20, `${steep.length} of ${n}: ${steep.slice(0, 6).join('; ')}`); assert.ok(step.length < 4, `${step.length}: ${step.slice(0, 6).join('; ')}`);
});
test('the floor of a car does not bob over the streets that cross above its cut', async () => {
  const { poise } = await import('../src/live/motion.js'), c = {}, A = [0, 0, 0], B = [0, 0, 0], was = LIFT.on, high = net.high; LIFT.on = true; net.high = true; const bad = []; let n = 0;
  try { for (const [X, Y, R] of [[1550, -12335, 260], [-2585, -11739, 200], [-12200, -19270, 260], [-10800, -17770, 200], [9611, 12250, 120]]) for (const [k, e] of net.edges) { if (!e.F) continue; const [a, b, way] = k.split('>'), P = new Path(net, [a, b], way); let last = null; for (let s = 8; s < P.len - 8; s += 8) { P.point(s, A); if (hypot(A[0] - X, A[1] - Y) > R) { last = null; continue; } await hills.around(A[0], A[1], 60); P.point(s + 6.4, A); P.point(s - 6.4, B); c.x = (A[0] + B[0]) / 2; c.y = (A[1] + B[1]) / 2; poise(c, A, B); const z = c.z + hills.land(c.x, c.y); n++; if (last !== null && abs(z - last) > 1.2) bad.push(`${k} ${c.x | 0},${c.y | 0} ${(z - last).toFixed(1)} m`); last = z; } } } finally { LIFT.on = was; net.high = high; }
  assert.ok(n > 400, `${n}`); assert.ok(bad.length <= n * 0.01, `${bad.length} of ${n}: ${bad.slice(0, 8).join('; ')}`);
});
test('a train that runs through under a street is not gone while its middle is below, only one that lies in a tunnel from end to end', async () => {
  const { buried } = await import('../src/live/apart.js'), O = [0, 0, 0], was = LIFT.on, high = net.high; LIFT.on = true; net.high = true; let mid = 0, seen = 0, deep = 0;
  try { const P = new Path(net, ['S22', 'S21'], 'S'); for (let s = 90; s < P.len - 90; s += 6) { P.point(s, O); await hills.around(O[0], O[1], 200); const t = { path: P, dist: s, _half: 45, pos: [...P.point(s, O)] }; if (t.pos[2] >= -3) { assert.ok(!buried(t)); continue; } mid++; const ends = [-43, 43].map((d) => P.point(s + d, O)[2]); if (ends.some((z) => z >= -3)) { seen++; assert.ok(!buried(t), `${s | 0} m: middle ${t.pos[2].toFixed(1)}, ends ${ends.map((z) => z.toFixed(1))}`); } }
    const T = Object.assign(Object.create(Path.prototype), { d: [0, 1000], f: [0, 0, -13, 1000, 0, -13], H: [NaN, NaN], net, _i: 0 }); deep = buried({ path: T, dist: 500, _half: 80, pos: [500, 0, -13] }); } finally { LIFT.on = was; net.high = high; }
  assert.ok(mid > 3 && seen > 3, `${mid} ${seen}`); assert.equal(deep, true); assert.equal(buried({ path: { H: null }, dist: 5, pos: [0, 0, -4] }), true); assert.equal(buried({ path: { H: null }, dist: 5, pos: [0, 0, -2] }), false);
});
test('the steel of the elevated lies under its trains', async () => {
  const lift = heights(net); assert.ok(lift.high); let n = 0, worst = 0; const L = []; for (const [k, e] of net.edges) { if (!e.F) continue; for (let i = 0; i < e.F.length; i++) { if (e.f[i * 3 + 2] < 4) continue; const z = lift.high(e.f[i * 3], e.f[i * 3 + 1]), d = abs(z - e.F[i]); n++; if (d > 0.35) L.push([d, k, e.f[i * 3] | 0, e.f[i * 3 + 1] | 0, e.F[i].toFixed(1), z.toFixed(1)]); worst = max(worst, d); } } L.sort((a, b) => b[0] - a[0]); assert.ok(n > 5000); assert.ok(L.length < n * 0.03, `${L.length} of ${n}: ${L.slice(0, 12).map((q) => q.join(' ')).join('; ')}`);
});
test('trains on the great bridges ride on the bridge', async () => {
  const b = BRIDGES[0], q = [0, 0]; for (const t of [-200, 0, 224, 448, 700]) { place(b, t, 9, q); await hills.around(q[0], q[1], 60); const p = [q[0], q[1], 8.6]; LIFT.on = true; assert.ok(LIFT.at(p)); LIFT.on = false; assert.ok(abs(p[2] + hills.h(q[0], q[1]) - b.high(t) - 0.35) < 0.6, `${t}: ${p[2]}`); }
});
void along; void min;
test('a great bridge meets the street it comes down to, on both its sides', async () => {
  const bad = []; let n = 0; for (const b of [...BRIDGES, ...CROSSINGS]) { if (!b.high || (b.half || 10) > 20 || (b.roads && !b.roads.length && !b.names)) continue; for (const t of [b.from, b.to]) { if (abs(b.deck(t)) > 0.6) continue; n++; let off = 0; for (const o of [-0.7, 0, 0.7]) { const q = place(b, t, o * (b.half || 10), [0, 0]) || [0, 0]; await hills.around(q[0], q[1], 60); off = max(off, abs(hills.true(q[0], q[1]) - b.high(t))); } if (off > 1.6) bad.push(`${b.key} ${off.toFixed(1)}`); } }
  assert.ok(n > 40, `${n}`); assert.ok(bad.length < 3, bad.join(', '));
});
test('who rides in an open cut stays in the city under each street that crosses it: the world does not turn into a tunnel for a moment and back', async () => {
  const { tunnelled } = await import('../src/live/apart.js'), O = [0, 0, 0], was = LIFT.on, high = net.high; LIFT.on = true; net.high = true; let under = 0; try {
    for (const ids of [['D28', 'D31', 'D35'], ['S22', 'S21', 'S20', 'S19', 'S18', 'S17'], ['N02', 'N03', 'N04', 'N05', 'N06', 'N07', 'N08']]) {
      const P = new Path(net, ids, 'S'), Q = new Path(flat, ids, 'S'); let b = false, n = 0, old = false, m = 0, real = 0, f = false; for (let s = 0; s < Q.len; s += 5) { const u = Q.point(s, O)[2] < -1.2; if (u !== f) real++; f = u; } for (let s = 0; s < P.len; s += 5) { P.point(s, O); await hills.around(O[0], O[1], 200); P.point(s, O); const v = tunnelled(P, s, O[2], b), u = O[2] < -1.2; if (u !== old) m++; if (v !== b) n++; if (u && !v) under++; b = v; old = u; }
      assert.equal(n, real, `${ids[0]}: ${n} times into a tunnel or out of it, ${real} in the flat city; by the height alone ${m}`); assert.ok(m > n + 6, `${m}`); }
    const T = Object.assign(Object.create(Path.prototype), { d: [0, 1000], f: [0, 0, -13, 1000, 0, -13], H: [NaN, NaN], net, _i: 0 }); assert.equal(tunnelled(T, 500, -13, false), true, 'a real tunnel is one');
  } finally { LIFT.on = was; net.high = high; }
  assert.ok(under > 40, `${under}`); assert.equal(tunnelled({ H: null }, 5, -2, false), true); assert.equal(tunnelled({ H: null }, 5, -1, true), false, 'in the flat city the height alone says it');
});
