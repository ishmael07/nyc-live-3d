// Roads on more than one level: the numbers in the file, the net made of them, and real cars that drive through every tunnel and over the highways and bridges.
import './lib/hook.mjs'; import { cost } from './lib/cost.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parse, whole, createNet, link, mouth, roomOf, GROUND, PIERS, FILL, CUT, ROOF, TUBE, GHOST, DEEP } from '../src/walk/levels/net.js';
import { Bag, build, feetOf } from '../src/walk/levels/shape.js';
import { back } from '../src/walk/levels/jersey.js';
import { graphOf, rise } from '../src/walk/levels/graph.js';
import { central, spot, GATE } from '../src/walk/levels/central.js';
import { decks } from '../src/city/spans.js';
import { createSim } from '../src/walk/play/car/sim.js';
import { body } from '../src/walk/play/car/physics.js';

const { abs, hypot, max, min, sin, cos, atan2 } = Math, RAW = await parse(gunzipSync(fs.readFileSync(new URL('../public/data/walk/levels.bin', import.meta.url)))), SPAN = new Set(RAW.map((e) => e.over).filter(Boolean)), MORE = central(), E = whole(RAW, decks(), MORE); await link(E); const net = await createNet(E), kindOf = (e, k) => e.f[k] & 7;
const place = (e, s, o = 0) => { let k = 0; while (k < e.f.length - 1 && e.s[k + 1] <= s) k++; const l = e.s[k + 1] - e.s[k] || 1, t = max(0, min(1, (s - e.s[k]) / l)), ux = (e.x[k + 1] - e.x[k]) / l, uy = (e.y[k + 1] - e.y[k]) / l; return { x: e.x[k] + (e.x[k + 1] - e.x[k]) * t - uy * o, y: e.y[k] + (e.y[k + 1] - e.y[k]) * t + ux * o, z: e.z[k] + (e.z[k + 1] - e.z[k]) * t, h: atan2(uy, ux), k }; };

test('the file: small, whole, and as smooth as a road', () => {
  assert.ok(fs.statSync(new URL('../public/data/walk/levels.bin', import.meta.url)).size < 6e6); assert.ok(E.length > 6000); let steep = 0, long = 0, worst = 0, kink = 0; for (const e of E) if (!e.bridge && !e.over) for (let k = 0; k < e.f.length; k++) { const l = e.s[k + 1] - e.s[k], g = (e.z[k + 1] - e.z[k]) / (l || 1); assert.ok(l > 0 && Number.isFinite(g)); long += l; if (abs(g) > 0.09) steep += l; if (l > 6) worst = max(worst, abs(g)); if (k && l > 6 && e.s[k] - e.s[k - 1] > 6) kink = max(kink, abs(g - (e.z[k] - e.z[k - 1]) / (e.s[k] - e.s[k - 1]))); }
  assert.ok(steep / long < 0.004, `steeper than 9 %: ${((steep / long) * 100).toFixed(2)} % of the way`); assert.ok(worst < 0.6, `steepest ${worst}`); void kink;
});
test('pieces that follow each other meet without a step or a gap', () => {
  let n = 0, bad = 0; for (const e of E) { if (e.bridge) continue; const m = e.x.length - 1; for (const [q, k] of e.next || []) { const j = k ? q.x.length - 1 : 0, tube = kindOf(e, m - 1) === TUBE || kindOf(q, k ? j - 1 : 0) === TUBE || q.bridge; n++; if (hypot(q.x[j] - e.x[m], q.y[j] - e.y[m]) > (tube ? 4.6 : 0.12) || abs(q.z[j] - e.z[m]) > (tube ? 0.7 : 0.06)) bad++; /* two lines before a tube are one in it */ } } assert.ok(n > 5000); assert.equal(bad, 0, `${bad} of ${n}`);
  // every end that hangs in the air or under ground without a neighbour is an error, unless a tunnel leaves the city there
  let loose = []; for (const e of E) { if (e.bridge || e.ghost) continue; const m = e.x.length - 1; for (const [k, L] of [[0, e.prev], [m, e.next]]) if (!L?.length && abs(e.z[k]) > 0.6) { let near = false; net.all(e.x[k], e.y[k], 1.5, (q, i, z) => { if (q !== e && abs(z - e.z[k]) < 0.8) near = true; }); if (!near) loose.push(`${e.name || e.ref} ${e.i} z${e.z[k].toFixed(1)}`); } } assert.ok(loose.length < 60, `${loose.length} loose ends: ${loose.slice(0, 12).join(', ')}`);
});
test('every tube goes on at both ends, and the traffic can follow', async () => {
  const G = await graphOf(net); for (const e of E) { if (e.ghost || !(e.tag > 0 && e.tag < 5)) continue; for (const k of [0, 1]) { if ((e.f[k ? e.f.length - 1 : 0] & 7) !== TUBE) continue; const L = k ? e.next : e.prev; assert.ok(L?.length, `${e.name} ${e.i} ends at ${k}`); if (k) { const g = G.edges[e.i]; assert.ok(!g.ways[0].length || G.out[g.b].some(([i]) => i !== e.i), `${e.name} ${e.i}: no way on for cars`); } } }
});
test('where a great bridge comes down the highway goes on', () => {
  assert.ok(SPAN.size > 8, `${[...SPAN]}`); const have = E.filter((e) => e.bridge && SPAN.has(e.bridge)), lone = []; for (const e of E) assert.ok(!e.over || e.late || !have.some((d) => d.bridge === e.over), 'a road of the file on a bridge that has decks of its own');
  for (const e of have) for (const k of [0, e.x.length - 1]) if (e.z[k] < 1 && !(k ? e.next : e.prev)?.length) lone.push(`${e.bridge} ${k ? 'end' : 'start'} ${e.x[k] | 0},${e.y[k] | 0}`); /* the rest: New Jersey, bridges that come down on a street, second decks beside the first */ assert.ok(lone.length <= have.length * 0.5, `${lone.length} of ${have.length}: ${lone.join('; ')}`);
});
test('there is room for a truck under every deck', () => {
  let n = 0; const low = []; for (const e of E) { if (e.flat || e.ghost || e.bridge) continue; for (let s = 6; s < e.len - 6; s += 12) { const p = place(e, s); if (kindOf(e, p.k) !== PIERS) continue; net.all(p.x, p.y, -0.6, (q, k, z, o, at) => { if (q === e || q.ghost || at < 5 || at > q.len - 5 || abs(sin(place(q, at).h - p.h)) < 0.5) return; /* what runs alongside is about to join */ const d = p.z - DEEP - z; if (d < -DEEP + 0.5 || p.z - z < 1.2) return; n++; if (d < 3.6) low.push(`${e.name}/${q.name} ${d.toFixed(1)}`); }); } } assert.ok(n > 400, `only ${n} places looked at, ${low.length} low`); assert.ok(low.length < n * 0.05, `${low.length} of ${n} are low: ${low.slice(0, 8).join(', ')}`);
});
test('levels.at is quick and finds the right storey', () => {
  const P = E.filter((e) => !e.flat && !e.ghost && e.len > 40), Q = []; for (let i = 0; i < 20000; i++) { const e = P[(i * 7919) % P.length], p = place(e, 8 + ((i * 37) % (e.len - 16))); if (kindOf(e, p.k) !== GROUND) Q.push(p.x, p.y, p.z); } let hit = 0; for (let i = 0; i < Q.length; i += 3) { const r = net.at(Q[i], Q[i + 1], Q[i + 2]); if (r && abs(r.z - Q[i + 2]) < 1.25) hit++; } assert.ok(hit / (Q.length / 3) > 0.995, `${hit}`);
  const PART = 1500 /* 500 places at a time */, best = cost((k) => { for (let i = k * PART, n = min(Q.length, i + PART); i < n; i += 3) net.at(Q[i], Q[i + 1], Q[i + 2]); }, { parts: Math.ceil(Q.length / PART), rounds: 14 }) / (Q.length / 3); if (process.env.SHOW) console.log(best * 1000, 'us'); assert.ok(best < 0.005, `${(best * 1000).toFixed(2)} microseconds`);
  assert.equal(net.at(-1104, 347, 0.15), null, '23rd Street is a street');
  for (const e of E) if (e.far && !e.ghost) for (let k = 0; k < e.f.length; k++) if ((e.f[k] & 7) === TUBE) { const r = net.at((e.x[k] + e.x[k + 1]) / 2, (e.y[k] + e.y[k + 1]) / 2, (e.z[k] + e.z[k + 1]) / 2); assert.ok(r && !r.e.ghost, `${e.name} ${e.i}: whoever stands in a tube stands in it, not on a line for wheels (its light hangs on that)`); }
});
test('shapes are made of numbers, and a piece is quick to build', () => {
  for (const near of [true, false]) { let n = 0; for (let i = 0; i < E.length; i += 7) { const e = E[i]; if (e.flat || e.ghost) continue; const b = { road: new Bag(), deep: new Bag() }; build(b, e, 0, min(64, e.len), near, false); for (const B of [b.road, b.deep]) { assert.ok(B.p.every(Number.isFinite), `${e.name} ${e.i}`); assert.equal(B.p.length / 3, B.c); assert.ok(B.i.every((v) => v < B.c)); n += B.i.length / 3; } } assert.ok(n > 1000); }
});

// ---------------------------------------------------------------- drives
const world = { collide: () => false, kerb: () => 9, lawn: () => false, dry: () => 9, height: () => 0, tiles: new Map(), levels: { at: (...a) => net.at(...a), keep: (...a) => net.keep(...a), bar: () => false } };
/** Drives along the edges of a list in the lane given (metres to the left of the middle, as a share of the half width). Returns what happened. */
function tour(path, o = {}) {
  const knocks = [], sim = createSim({ streets: world, traffic: { cars: [], parked: new Map(), extra: [], buses: [], take: (c) => c }, on: { hit: (h) => knocks.push(h.speed) } }), S = [0]; for (const [e] of path) S.push(S.at(-1) + e.len); const len = S.at(-1);
  const at = (s) => { let i = 0; while (i < path.length - 1 && S[i + 1] < s) i++; const [e, d] = path[i], u = d > 0 ? s - S[i] : e.len - s + S[i], n = max(1, e.lanes), w = (e.w - 0.7) / n, lane = e.one ? (n > 1 ? -w / 2 * (n - 1) : 0) : -w / 2 * d, p = place(e, max(0, min(e.len, u)), o.mid ? 0 : lane); if (d < 0) p.h += Math.PI; p.e = e; return p; };
  const a = at(3), c = { t: o.t || 0, lv: path[0][0].i, x: a.x, y: a.y, z: a.z, h: a.h, v: 0, len: o.t === 5 ? 7 : 4.8, w: o.t === 5 ? 2.38 : 1.88, steer: 0 }; body(c).on = true; c.b.z = a.z; c.b.w.fill(a.z); let first = null, s = 3, off = 0, air = 0, fell = 0, time = 0, top = 0; const dt = 1 / 30;
  while (s < len - 6 && time < len / 4 + 60) { time += dt; for (let q = 0; q < 40; q++) { const p = at(s + 0.5); if ((p.x - c.x) * cos(p.h) + (p.y - c.y) * sin(p.h) > 0) break; s += 0.5; } const look = at(min(len, s + 5 + max(0, c.v) * 0.75)), e = atan2(look.y - c.y, look.x - c.x) - c.h, a = atan2(sin(e), cos(e)), far = at(min(len, s + 10 + c.v * 2.6)), bend = abs(atan2(sin(far.h - at(s).h), cos(far.h - at(s).h))), v = min(o.v || 20, 21 / (1 + bend * 5)); sim.move(c, { gas: c.v < v ? 0.7 : 0, brake: c.v > v + 1.5 ? 0.6 : 0, steer: max(-1, min(1, -a * 3.2)) }, dt); const p = at(s); off = max(off, hypot(p.x - c.x, p.y - c.y)); top = max(top, c.v); if (abs(c.z - p.z) > 0.5) { if (!fell++) first = [p.e.name, p.e.i, s, p.z, c.z, c.x, c.y, p.o].map((v) => v?.toFixed?.(1) ?? v); } if (c.b.air > 0.35) air++; }
  return { first, all: time * 30, done: s >= len - 6, s, len, off, fell, air, top, knocks, c, time };
}
const named = (f, tag) => E.filter((e) => !e.ghost && e.len > 20 && f(e) && (tag == null || e.tag === tag));
/** From an edge on and back as long as something of the same road follows. */
function way(e, ok = () => true, most = 6000) { const P = [[e, 1]], seen = new Set([e]); let len = 0; for (const k of [1, 0]) for (len = e.len;;) { /* so far in each direction */ const [q, d] = k ? P.at(-1) : P[0], L = ((d > 0) === !!k ? q.next : q.prev) || [], n = L.find(([r]) => !seen.has(r) && !r.ghost && ok(r)); if (!n || len > most) break; seen.add(n[0]); len += n[0].len; const dir = k ? (n[1] ? -1 : 1) : n[1] ? 1 : -1; if (k) P.push([n[0], dir]); else P.unshift([n[0], dir]); } return P; }
const cruise = (name, path, o = {}) => { const r = tour(path, o); assert.ok(r.done, `${name}: stopped after ${r.s.toFixed(0)} of ${r.len.toFixed(0)} m, ${JSON.stringify([r.c.x, r.c.y, r.c.z].map(Math.round))}, knocks ${r.knocks.length}`); assert.ok(r.fell < r.all * 0.015, `${name}: ${r.fell} pictures not on the road, from ${r.first}`); assert.ok(r.off < 4.5, `${name}: ${r.off.toFixed(1)} m beside its lane`); assert.ok(r.knocks.filter((v) => v > 3).length === 0, `${name}: ${r.knocks.length} knocks, the worst ${max(...r.knocks).toFixed(1)} m/s`); return r; };
const TUBES = [[1, 'Queens-Midtown', 2, 1700], [2, 'Lincoln', 3, 2000], [3, 'Holland', 2, 2300], [4, 'Hugh L. Carey', 2, 2600], [5, 'Park Avenue', 1, 380], [6, 'First Avenue', 2, 380], [7, 'Battery Park', 2, 600]];
test('through every tunnel, from mouth to mouth', () => {
  for (const [tag, name, count, long] of TUBES) {
    const used = new Set(); let n = 0; for (const e of named((q) => q.f.some((f) => (f & 7) === TUBE), tag).sort((a, b) => b.len - a.len)) { if (used.has(e)) continue; const P = way(e, (q) => q.tag === tag || !q.link); let deep = 0; for (const [q] of P) { used.add(q); if (q.tag === tag) for (let k = 0; k < q.f.length; k++) if (kindOf(q, k) === TUBE) deep += q.s[k + 1] - q.s[k]; } if (deep < long) continue; n++; const r = cruise(`${name} ${n}`, P, { v: 17 }); assert.ok(r.top > 10); } assert.equal(n, count, `${name}: ${n} tubes`);
  }
});
test('over the highways and the great bridges', () => {
  for (const [name, need] of [['FDR Drive', 8000], ['Brooklyn–Queens Expressway', 4000], ['Gowanus Expressway', 3000], ['Major Deegan Expressway', 4000], ['Cross Bronx Expressway', 3000], ['Bruckner Expressway', 2000]]) { const L = named((e) => e.name === name && !e.link && !e.flat).sort((a, b) => b.len - a.len), P = way(L[0], (q) => !q.link && !q.ghost, need), r = cruise(name, P); assert.ok(r.len > need * 0.4, `${name}: only ${r.len.toFixed(0)} m`); }
  for (const e of E.filter((q) => q.bridge)) cruise(`${e.bridge} ${e.name}`, [[e, 1]], { v: 15 });
});
test('Park Avenue goes round Grand Central on both sides and through the house at 46th Street', () => {
  const [ramp, eastA, eastB, westA, westB] = MORE; for (const [name, P] of [['north', [[ramp, 1], [eastA, 1], [eastB, 1]]], ['south', [[westB, 1], [westA, 1], [ramp, -1]]]]) { for (let i = 0; i < 2; i++) { const [e, d] = P[i]; assert.ok((d > 0 ? e.next : e.prev).some(([q]) => q === P[i + 1][0]), `${name}: a gap after ${i}`); } const r = cruise(`Park Avenue ${name}`, P, { v: 9 }); assert.ok(r.len > 500); }
  assert.ok(!E.some((e) => e.name === 'Park Avenue' && !MORE.includes(e) && e.x.some((x, i) => hypot(x - ramp.x[4], e.y[i] - ramp.y[4]) < 20)), 'twice'); for (const y of [204, 212, 220]) { const [x, v] = spot(-14, y); assert.equal(net.at(x, v, 0), null, 'the street stays a street'); } for (const x of [30, 14]) { const [a, b] = spot(x, 213), c = net.ceil(a, b, 0); assert.ok(c > 3.9 || c > 1e8, `45th Street: ${c.toFixed(1)} m`); } assert.ok(/discard|bool gate/.test(GATE)); for (const e of [eastB, westB]) assert.ok(kindOf(e, e === eastB ? 40 : 20) === TUBE || e.f.includes(TUBE));
});
test('a truck on a ramp works for it, a car left alone on one stays, and the barrier holds', () => {
  const e = named((q) => !q.flat && q.lo > 2 && q.len > 200 && q.f.every((f) => (f & 7) === PIERS)).sort((a, b) => b.len - a.len)[0], a = place(e, 60), c = { t: 0, x: a.x, y: a.y, z: a.z, h: a.h + 0.6, v: 0, len: 4.8, w: 1.88, steer: 0 }; body(c).on = true; c.b.z = a.z; c.b.w.fill(a.z); c.b.vx = 25 * cos(c.h); c.b.vy = 25 * sin(c.h); const sim = createSim({ streets: world, traffic: { cars: [], parked: new Map(), extra: [], buses: [] } }); for (let k = 0; k < 240; k++) { sim.move(c, { gas: 1 }, 1 / 30); const r = net.at(c.x, c.y, c.z); assert.ok(r && abs(r.z - c.z) < 0.6, `on the road at ${k}`); }
  const S = named((q) => !q.flat && q.len > 60).map((q) => { for (let k = 0; k < q.f.length; k++) if (q.s[k + 1] - q.s[k] > 14 && abs(q.z[k + 1] - q.z[k]) / (q.s[k + 1] - q.s[k]) > 0.045) return [q, (q.s[k] + q.s[k + 1]) / 2]; return null; }).find(Boolean), p = place(...S), d = { t: 5, x: p.x, y: p.y, z: p.z, h: p.h, v: 0, len: 7, w: 2.38, steer: 0 }; body(d).on = true; d.b.z = p.z; d.b.w.fill(p.z); for (let k = 0; k < 300; k++) sim.move(d, {}, 1 / 30); assert.ok(hypot(d.x - p.x, d.y - p.y) < 0.5, 'stands');
});
test('New Jersey: near the far mouth the car comes back through the other tube', () => {
  let n = 0; for (const tag of [2, 3]) for (const e of E) { if (e.tag !== tag || e.ghost || !e.far) continue; for (let k = 0; k < e.f.length; k++) for (const way of e.one ? [1] : [1, -1]) { if ((e.f[k] & 7) !== TUBE) continue; const s = (e.s[k] + e.s[k + 1]) / 2, p = place(e, s), r = net.at(p.x, p.y, p.z); if (r.e !== e) continue; const west = cos(p.h) * way < 0, d = mouth(e, r.k, r.s), b = back(E, r, way); if (!b) { assert.ok(!(west && d < 165 && d > 25 && e.x[k] < (tag === 2 ? -2100 : -3100)), `${e.i} at ${d.toFixed(0)} m goes on`); continue; } n++; assert.ok(west && d <= 170); const q = net.at(b.x, b.y, b.z); assert.ok(q && q.kind === TUBE && abs(q.z - b.z) < 0.1 && cos(b.h) > 0.1 && abs(mouth(q.e, q.k, q.s) - d) < 9, `${e.i} -> ${b.key}`); } } assert.ok(n >= 10, `${n}`);
});
test('the traffic gets a graph with heights', async () => {
  const G = await graphOf(net), o = [0, 0]; assert.equal(G.edges.length, E.length); let n = 0; for (const g of G.edges) { if (!g.use) continue; n++; assert.ok(g.lanes.length > 0 && g.lanes.every((l) => abs(l.o) < g.w / 2)); rise(g, g.len / 2, o); assert.ok(o[0] >= g.src.lo - 0.01 && o[0] <= g.src.hi + 0.01); } assert.ok(n > 2500); const a = E.find((e) => e.name === 'FDR Drive' && e.lo > 3); G.around(a.x[0], a.y[0], 200); assert.ok(G.big.length > 0 && G.big.length < 400);
});
void GROUND; void FILL; void CUT; void ROOF; void GHOST; void feetOf; void mouth; void roomOf;
