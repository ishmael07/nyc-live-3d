// The raised roads, cuts, tunnels and great bridges on the hills: true heights, no step where two pieces meet, room below, level decks, feet on the ground.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { OX, OY, MERC_PER_M } from '../src/geo.js';
import { hills } from '../src/height.js';
import { parse, whole, createNet, link, GROUND, PIERS, FILL, CUT, ROOF, TUBE, GHOST, DEEP } from '../src/walk/levels/net.js';
import { Bag, build, feetOf } from '../src/walk/levels/shape.js';
import { graphOf, rise } from '../src/walk/levels/graph.js';
import { central, spot } from '../src/walk/levels/central.js';
import { give, settle } from '../src/walk/levels/true.js';
import { decks, BRIDGES, CROSSINGS } from '../src/city/spans.js';

const { truly } = await import('../src/walk/levels/index.js');
const { abs, hypot, max, min } = Math, at = (p) => new URL(`../public/data/${p}`, import.meta.url), S = 1 / 32768 / MERC_PER_M;
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(at('map/height.pmtiles'))) }, far: fs.readFileSync(at('map/height-far.bin')) });
const sq = (x, y) => [Math.floor((x + OX / MERC_PER_M) / S), 32767 - Math.floor((y + (1 - OY) / MERC_PER_M) / S)], land = async (x, y) => { const [a, b] = sq(x, y); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) await hills.load(a + i, b + j); };
const D = give(gunzipSync(fs.readFileSync(at('map/decks.bin')))), RAW = await parse(gunzipSync(fs.readFileSync(at('walk/levels.bin')))), E = await truly(whole(RAW, decks(), central())); await link(E); const net = await createNet(E);

test('every raised road has its height over the sea', () => {
  let n = 0; for (const e of E) { if (e.flat && !e.Z) continue; assert.ok(e.Z, `${e.name} ${e.i}`); assert.equal(e.Z.length, e.x.length); assert.ok(e.Z.every(Number.isFinite)); n++; } assert.ok(n > 4000); assert.ok(D.rails.size > 400);
});
test('where two pieces meet there is no step', () => {
  let n = 0; const bad = []; for (const e of E) { if (e.bridge || !e.Z) continue; const m = e.x.length - 1; for (const [q, k] of e.next || []) { if (!q.Z || q.bridge) continue; const j = k ? q.x.length - 1 : 0, tube = (e.f[m - 1] & 7) >= TUBE || (q.f[k ? j - 1 : 0] & 7) >= TUBE; n++; const d = abs(q.Z[j] - e.Z[m]); if (d > (tube ? 0.7 : 0.06)) bad.push(`${e.name || e.ref} ${e.i} ${d.toFixed(2)} at ${e.x[m] | 0},${e.y[m] | 0}`); } } assert.ok(n > 4000); assert.ok(bad.length < 6, `${bad.length} of ${n}: ${bad.slice(0, 10).join('; ')}`);
});
test('no road is steeper than a truck climbs, but for some short ramps', () => {
  let long = 0, steep = 0; const L = []; for (const e of E) { if (!e.Z || e.ghost || e.hall) continue; for (let k = 0; k < e.f.length; k++) { const l = e.s[k + 1] - e.s[k], g = abs(e.Z[k + 1] - e.Z[k]) / l; long += l; if (g > 0.13) { steep += l; if (l > 3) L.push([g, `${e.name || 'ramp'} ${e.i} ${(g * 100) | 0} % ${l | 0} m at ${e.x[k] | 0},${e.y[k] | 0}`]); } } } L.sort((a, b) => b[0] - a[0]); let hung = 0; for (const e of E) if (e.Z && !e.ghost && !e.hall) for (let k = 0; k < e.f.length; k++) { const l = e.s[k + 1] - e.s[k]; if ((e.f[k] & 7) !== GROUND && abs(e.Z[k + 1] - e.Z[k]) > 0.3 * l) hung += l; } assert.ok(hung < 40, `${hung.toFixed(0)} m of raised road climb more than 30 %`); assert.ok(steep / long < 0.002, `${((steep / long) * 100).toFixed(2)} % of the way: ${L.slice(0, 12).map((q) => q[1]).join('; ')}`);
});
/** [x, y] of places with their ground: over the Cross Bronx cut, the Gowanus, the BQE at Brooklyn Heights, the FDR, the Major Deegan. */
const SPOTS = [['Cross Bronx', 6850, 11200], ['Gowanus', -1700, -8000], ['Brooklyn.Queens', -1480, -4800], ['FDR', 900, -1500], ['Major Deegan', 4300, 9000], ['Henry Hudson', 2900, 12400], ['Long Island Exp', 5000, 200], ['Bruckner', 6200, 7200]];
const close = (name, x, y) => { const r = new RegExp(name); let b = null, d = 1e9; for (const e of E) if (r.test(e.name) && !e.flat && !e.ghost && e.Z) for (let k = 0; k < e.x.length; k++) { const q = hypot(e.x[k] - x, e.y[k] - y); if (q < d && abs(e.z[k]) > 3) { d = q; b = [e, k]; } } return b; };
test('decks are straight and level across, their piers and walls reach the ground', async () => {
  for (const [name, x, y] of SPOTS) {
    const [e0, k0] = close(name, x, y); await land(e0.x[k0], e0.y[k0]); const near = E.filter((e) => e.Z && !e.flat && !e.ghost && !e.bridge && hypot(max(e.x0 - e0.x[k0], 0, e0.x[k0] - e.x1), max(e.y0 - e0.y[k0], 0, e0.y[k0] - e.y1)) < 200).slice(0, 14); let n = 0, road = 0;
    for (const e of near) { const a = 0, b = min(e.len, 200), B = { road: new Bag(), deep: new Bag() }; build(B, e, a, b, true, false); for (const M of [B.road, B.deep]) { settle(M.p, 0, e, a, b);
      for (let i = 0; i < M.c; i++) { const X = M.p[i * 3], Y = M.p[i * 3 + 1], z = M.p[i * 3 + 2] + hills.true(X, Y); assert.ok(Number.isFinite(z)); if (M.k[i * 4] !== 0) continue; /* the roadway */ const s = M.u[i * 2]; let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < s - 1e-3) k++; const Z = e.Z[k] + ((e.Z[k + 1] - e.Z[k]) * (s - e.s[k])) / (e.s[k + 1] - e.s[k]); if (abs(Z - hills.true(e.x[k], e.y[k])) < 1.5 || (e.f[k] & 7) === GROUND) continue; road = max(road, abs(z - Z)); n++; } } }
    assert.ok(n > 4, `${name}: ${n}`); assert.ok(road < 0.45, `${name}: the roadway lies ${road.toFixed(2)} m off`);
  }
});
test('a deck that lies low over the ground stands on a wall that reaches it, on the side where the hill falls away, too', async () => {
  let n = 0; for (const [name, x, y, r] of [['City Hall, before the Brooklyn Bridge', -2020, -3125, 60], ['Tudor City Place', 822, 1022, 40], ['Crotona Avenue', 8302, 13112, 40], ['Margaret Corbin Drive', 4001, 13716, 40]]) {
    await land(x, y); const hang = []; for (const e of E) { if (!e.Z || e.ghost || e.bridge || !e.f.includes(PIERS) || e.x0 > x + r || e.x1 < x - r || e.y0 > y + r || e.y1 < y - r) continue; const B = { road: new Bag(), deep: new Bag() }, M = B.road, m = new Map(), w = e.w / 2; build(B, e, 0, e.len, true, false); settle(M.p, 0, e, 0, e.len);
      for (let i = 0; i < M.c; i++) { if (M.k[i * 4] !== 1 && M.k[i * 4] !== 8) continue; const s = M.u[i * 2], X = M.p[i * 3], Y = M.p[i * 3 + 1]; let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < s - 1e-3) k++; const l = e.s[k + 1] - e.s[k] || 1, ux = (e.x[k + 1] - e.x[k]) / l, uy = (e.y[k + 1] - e.y[k]) / l, o = (Y - e.y[k]) * ux - (X - e.x[k]) * uy, up = e.Z[k] + ((e.Z[k + 1] - e.Z[k]) * (s - e.s[k])) / l; if ((e.f[k] & 7) !== PIERS || (o > 0 ? (e.f[k] >> 3) & 3 : (e.f[k] >> 5) & 3) || e.span?.[k] || abs(o) < w - 0.1 || abs(o) > w + 0.6 || abs((X - e.x[k]) * ux + (Y - e.y[k]) * uy - s + e.s[k]) > 0.3 || hypot(X - x, Y - y) > r || up - hills.true(e.x[k] + ux * (s - e.s[k]), e.y[k] + uy * (s - e.s[k])) > 1.6) continue; const q = `${e.i} ${o > 0} ${s.toFixed(1)}`; m.set(q, min(m.get(q) ?? 1e9, M.p[i * 3 + 2])); }
      for (const z of m.values()) { n++; if (z > 0.05) hang.push(z.toFixed(2)); } }
    assert.equal(hang.length, 0, `${name}: the wall ends ${hang.slice(0, 6)} m over the ground`); }
  assert.ok(n > 40, `${n}`);
});
test('a car on a deck feels the deck, not the ground below it', async () => {
  const o = [0, 0], G = await graphOf(net); for (const [name, x, y] of SPOTS) {
    const [e, k] = close(name, x, y); await land(e.x[k], e.y[k]); let last = null, jump = 0, off = 0, n = 0; for (let s = max(0, e.s[k] - 60); s < min(e.len, e.s[k] + 60); s += 0.5) {
      let j = 0; while (j < e.f.length - 1 && e.s[j + 1] <= s) j++; const t = (s - e.s[j]) / (e.s[j + 1] - e.s[j]), X = e.x[j] + (e.x[j + 1] - e.x[j]) * t, Y = e.y[j] + (e.y[j + 1] - e.y[j]) * t, Z = e.Z[j] + (e.Z[j + 1] - e.Z[j]) * t, r = net.at(X, Y, Z - hills.land(X, Y), e.i); if (!r) continue; const z = r.z + hills.land(X, Y); n++; off = max(off, abs(z - Z)); if (last !== null) jump = max(jump, abs(z - last - (r.climb || 0) * 0.5)); last = z;
      const g = G.edges.find((q) => q && q.i === e.i) || G.edges[e.i]; if (g?.Z && g.len && abs(g.len - e.len) < 0.1) { rise(g, s, o); assert.ok(abs(o[0] + hills.land(X, Y) - Z) < 0.06, `${name}: the traffic at ${s}: ${o[0] + hills.land(X, Y)} for ${Z}`); }
    } assert.ok(n > 12, `${name} ${n}`); assert.ok(off < 0.3, `${name}: ${off.toFixed(2)} m off`); assert.ok(jump < 0.08, `${name}: a jump of ${jump.toFixed(2)} m`);
  }
});
test('Park Avenue is level round the terminal', async () => {
  const H = E.filter((e) => e.hall); assert.ok(H.length >= 5); const [x, y] = spot(0, -24); await land(x, y); const L = []; for (const e of H) for (let k = 0; k < e.x.length; k++) if (e.Z[k] > e.Z.at(-1) - 99 && hypot(e.x[k] - x, e.y[k] - y) < 90 && hypot(e.x[k] - x, e.y[k] - y) < 90) L.push(e.Z[k]); assert.ok(L.length > 10); assert.ok(max(...L) - min(...L) < 1.3, `${min(...L)} to ${max(...L)}`);
});
test('the great bridges stand at their height over the sea', () => {
  const Z = (k, t) => [...BRIDGES, ...CROSSINGS].find((b) => b.key === k).high(t); const top = (k) => { let m = 0; for (let t = -900; t < 900; t += 10) m = max(m, Z(k, t)); return m; };
  for (const [k, lo, hi] of [['brooklyn', 38, 47], ['manhattan', 39, 48]]) assert.ok(top(k) > lo && top(k) < hi, `${k}: ${top(k).toFixed(1)} m`);
});
/** Does a deck go on as another one here, at the same height? */
const onward = (e, k) => { let on = false; const g = hills.land(e.x[k], e.y[k]); net.all(e.x[k], e.y[k], 0.3, (q, j, z) => { if (q !== e && !q.ghost && (q.f[j] & 7) !== GROUND && abs(z + g - e.Z[k]) < 0.5) on = true; }); return on && e.Z[k] - g > 0.6; };
test('one walks and drives over every deck of a street from the ground to the ground, and under it goes the street below', async (t) => {
  const Q = E.filter((e) => e.street); assert.ok(Q.length > 70, `${Q.length}`); let mid = 0, side = 0, walks = 0, shut = 0, float = 0; for (const e of Q) {
    const N = e.x.length, m = N - 1, P = [], U = (a, b) => { const l = hypot(e.x[a] - e.x[b], e.y[a] - e.y[b]) || 1; return [(e.x[a] - e.x[b]) / l, (e.y[a] - e.y[b]) / l]; }, u0 = U(1, 0), u1 = U(m, m - 1); for (const k of [0, N >> 1, m]) await land(e.x[k], e.y[k]); const on = [0, m].map((k) => onward(e, k) ? 3 : e.foot ? 2 : 15); // where it goes on as another deck, and before a foot bridge, one may turn: only the joint counts
    for (let s = on[0]; s > 0; s -= 0.4) P.push([e.x[0] - u0[0] * s, e.y[0] - u0[1] * s, ...u0]); for (let k = 0; k < m; k++) { const u = U(k + 1, k), l = e.s[k + 1] - e.s[k]; for (let s = 0; s < l; s += 0.4) P.push([e.x[k] + u[0] * s, e.y[k] + u[1] * s, ...u]); } for (let s = 0; s < on[1]; s += 0.4) P.push([e.x[m] + u1[0] * s, e.y[m] + u1[1] * s, ...u1]);
    for (const off of [0, 0.35, -0.35]) for (const R of [P, [...P].reverse()]) { let H = null, worst = 0; walks++; for (const [x0, y0, ux, uy] of R) { const x = x0 - uy * off * e.w, y = y0 + ux * off * e.w, g = hills.land(x, y), z = H === null ? 0 : H - g, r = net.at(x, y, z), h = g + (r && abs(r.z) > 0.02 && r.z < z + 1.3 ? r.z + 0.01 : 0); if (H !== null) worst = max(worst, abs(h - H)); H = h; } if (worst > 1.3) off ? side++ : mid++; }
    const k = N >> 1, r = e.z[k] > 3.5 && net.at(e.x[k], e.y[k], 0); if (r && r.z > 0.05 && r.z < (r.e.street ? 1.3 : 0.75)) (r.e.street ? shut++ : float++); /* the road in the cut down there is the way under it: only it may not float */
  } t.diagnostic(`${Q.length} decks, ${walks} walks: ${mid} falls in the middle, ${side} at a side, ${shut} streets below shut`); assert.equal(mid, 0); assert.ok(side < walks * 0.04); assert.ok(shut < 3); assert.ok(float < Q.length * 0.06, `${float} roads under a deck lie over their ground`);
});
test('where the deck of a street over a street lands, the ground is there on both its sides, or it goes on as the next deck', async () => {
  let n = 0; const bad = []; for (const e of E.over) { const m = e.x.length; await hills.around(e.x[0], e.y[0], e.s[m - 1] + 60); for (const k of [0, m - 1]) { if (onward(e, k)) continue; const a = max(0, k - 1), b = min(m - 1, k + 1), l = hypot(e.x[b] - e.x[a], e.y[b] - e.y[a]), ux = (e.x[b] - e.x[a]) / l, uy = (e.y[b] - e.y[a]) / l; n++; let off = 0; for (const o of [-0.45, 0, 0.45]) off = max(off, abs(hills.true(e.x[k] - uy * o * e.w, e.y[k] + ux * o * e.w) - e.Z[k])); if (off > 0.6) bad.push(`${e.name} ${off.toFixed(1)}`); } }
  assert.ok(n > 150); assert.ok(bad.length < 9, `${bad.length} of ${n}: ${bad.join('; ')}`);
});
