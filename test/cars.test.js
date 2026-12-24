// The cars themselves: every body is whole at every level and stays inside its budget, nobody drives a car that does not fit its own numbers, and the traffic is a New York mix that starts one after the other when the light turns green.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BODIES, TYPES, WHEEL, looks } from '../src/walk/cars.js';
import { city } from './fixtures/street.mjs';
import { light, phase } from '../src/walk/signals.js';

test('every body is drawn whole at three levels, inside its box and its budget', () => {
  for (const [b, B] of BODIES.entries()) for (const [i, fine] of [true, false, null].entries()) {
    const g = B.geo(fine), p = g.attributes.position.array, n = g.attributes.normal.array, tri = g.index.count / 3; assert.ok(tri < [10000, 3600, 850][i], `${B.spec} ${i}: ${tri} triangles`);
    for (const q of p) assert.ok(Number.isFinite(q)); for (const v of new Set(g.index.array)) { const k = v * 3; assert.ok(Math.abs(Math.hypot(n[k], n[k + 1], n[k + 2]) - 1) < 0.01, `${B.spec} ${i}: normal ${v}`); } let lo = 9, hi = -9, wide = 0, floor = 9, top = 0; for (let k = 0; k < p.length; k += 3) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); wide = Math.max(wide, Math.abs(p[k + 1])); floor = Math.min(floor, p[k + 2]); top = Math.max(top, p[k + 2]); }
    const T = TYPES.filter((t) => t.body === b); assert.ok(T.length > 0); for (const t of T) { assert.ok(hi - lo > t.len - 0.35 && hi - lo < t.len + 0.35, `${t.name}: ${(hi - lo).toFixed(2)} m long, said to be ${t.len}`); assert.ok(wide * 2 < t.w + 0.55, `${t.name}: ${wide}`); } assert.ok(Math.abs(floor) < 0.03, `${B.spec} stands on the road: ${floor}`); assert.ok(top > 1.35 && top < 3.6);
    if (fine !== null) { assert.ok(g.attributes.uv.array.some((q, k) => k % 2 && q === 5), 'has wheels'); }
  }
});
test('lamps and grilles differ from car to car, cabs all look alike', () => {
  for (const [t, T] of TYPES.entries()) { const S = new Set(); for (let no = 0; no < 256; no++) { const q = looks(t, no); assert.ok(Number.isInteger(q) && q >= 0 && q < 512); assert.ok(q % 8 < 6 && (q >> 3) % 8 < 6 && q >> 6 < 5); S.add(q); } if (T.taxi || T.police) assert.equal(S.size, 1); else if (['sedan', 'suv', 'hatch', 'wagon'].includes(T.name)) assert.ok(S.size >= 4, `${T.name}: ${S.size} faces`); assert.ok(WHEEL[t] > 0.28 && WHEEL[t] < 0.5); }
});
test('traffic: a New York mix, queues that start one after the other, free junctions', async () => {
  const W = await city(-73.9857, 40.7484, { yaw: 1.1 }), T = W.traffic; W.clock(14); W.run(4); const all = [...T.parked.values()].flat(), kind = (L, ...n) => L.filter((c) => n.includes(TYPES[c.t].name)).length / L.length; assert.ok(all.length > 60, `${all.length} parked`); assert.ok(kind(all, 'suv', 'big') < 0.42, 'no sea of off-roaders'); assert.ok(new Set(all.map((c) => c.t)).size >= 9, 'ten kinds at the kerb');
  const react = [], red = new Map(); let gaps = [], box = 0, n = 0, dip = 0, steer = 0, still = 0; W.run(100, (i) => { if (i % 6) return; for (const c of T.cars) {
    n++; dip = Math.max(dip, Math.abs(c.dip)); if (c.turn && Math.abs(c.next.a) > 1) steer = Math.max(steer, Math.abs(c.steer)); assert.ok(Math.abs(c.dip) < 0.05 && Math.abs(c.lean) < 0.06 && Math.abs(c.steer) < 0.62); if (c.turn && c.v < 0.1 && !c.gone) box++; if (c.stay > 0 || c.turn) continue; const g = T.roads.get(c.k); if (!g) continue; const e = g.edges[c.e], nd = g.nodes[c.d > 0 ? e.b : e.a]; let lead = null; for (const o of T.cars) if (o !== c && !o.turn && o.k === c.k && o.e === c.e && o.d === c.d && o.lane === c.lane && o.u > c.u && (!lead || o.u < lead.u)) lead = o;
    if (lead && c.v < 0.05 && lead.v < 0.05) { gaps.push(lead.u - c.u - (lead.len + c.len) / 2); still++; } if (!lead && nd.signal) { const l = light(c.d > 0 ? e.gb : e.ga, phase(nd.x, nd.y, W.now / 1000)), left = T.roads.stopAt(e, c.d) - c.u - c.len / 2; if (l === 2 && c.v < 0.05 && left < 2.5) red.set(c, 0); else if (l === 0 && red.has(c)) { if (c.v > 0.2) { react.push(red.get(c)); red.delete(c); } else red.set(c, red.get(c) + 0.1); } } } });
  react.sort((a, b) => a - b); assert.ok(react.length > 0 && react[react.length >> 1] > 0.4, `starts after ${react.map((r) => r.toFixed(1))} s`); gaps.sort((a, b) => a - b); assert.ok(still > 20); assert.ok(gaps[Math.floor(gaps.length * 0.1)] > 1.2 && gaps[gaps.length >> 1] < 4.5, `gaps ${gaps[0]} to ${gaps[gaps.length - 1]}`); assert.ok(gaps[Math.floor(gaps.length * 0.85)] - gaps[Math.floor(gaps.length * 0.15)] > 0.3, 'not all the same'); assert.ok(box < n * 0.06, `${box} of ${n} stand in a junction`); assert.ok(dip > 0.008, `springs: ${dip}`); assert.ok(steer > 0.12, `steering: ${steer}`);
});
