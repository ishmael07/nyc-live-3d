// Houses on a slope: the house is level, every threshold, stoop and fence meets the sidewalk before it, and without the hills nothing changes.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { TYPES } from '../src/walk/city/grammar.js';
import { plan, dress } from '../src/walk/city/walls.js';
import { onto, pieces, stand } from '../src/walk/city/slope.js';
import { buildChunk } from '../src/walk/city/chunk.js';
import { readSolids } from '../src/walk/city/solids.js';
import { CH, CS } from '../src/walk/tile.js';
import { hills } from '../src/height.js';
import { OX, OY, MERC_PER_M, toLocal } from '../src/geo.js';
import { once } from './lib/cost.mjs';

const T = (t) => TYPES.indexOf(t), { abs, max, floor } = Math, box = (x, y, w, d) => Float64Array.of(x, y + d, x, y, x + w, y, x + w, y + d), foot = { base: 0, low: -1, high: 1, floor: null, cellar: null };
const house = (o) => ({ bin: 1000001, type: T('TNL'), floors: 5, H: 16, gz: 5, g: 0, rise: 0, bays: 0, shops: 0, use: 0, wall: 1, trim: 13, corn: 20, roof: 1, year: 1905, flags: 0, front: 1, rings: [box(20, 20, 24, 18)], kinds: [1, 3, 1, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 12, ox: 0, oy: 0, foot, ...o });
const up = (g, x0) => (x) => (x - x0) * g;

test('every shop on a hill has its threshold on the sidewalk, its sign stays level under the first floor', () => {
  let shops = 0; for (let i = 0; i < 60; i++) for (const g of [-0.08, -0.04, 0.03, 0.08]) {
    const h = plan(house({ bin: 1000001 + i, shops: 4, flags: 1 }), 0, 0, 46), flat = dress(h, h.walls.find((w) => w.main)), G = up(g, 32); stand(h, G); const w = h.walls.find((q) => q.main), o = dress(h, w);
    assert.equal(o.shops.length, flat.shops.length); o.shops.forEach((s, k) => { shops++; const a = o.holes.find((q) => q[1] < 2 && abs(q[0] - s.x) < 0.01), b = flat.holes.find((q) => q[1] < 2 && abs(q[0] - s.x) < 0.01), z = w.g(s.door); assert.equal(a[3], b[3], 'the head of the opening moved'); assert.equal(s.fascia, flat.shops[k].fascia); const step = o.stoops.some((q) => abs(q.x - s.door) < 0.01); assert.ok(abs(a[1] - z) < 0.11 || step || a[1] < z && z - a[1] < 0.75, `shop at ${s.door.toFixed(1)}: threshold ${a[1].toFixed(2)}, ground ${z.toFixed(2)}`); assert.ok(a[3] - a[1] > Math.min(2.2, b[3] - 0.01), `${a} ${b}`); });
    for (const p of o.parts) { assert.ok(Number.isFinite(p.y) && p.h >= 0, `${p.p} ${p.y} ${p.h}`); if (/^shop/.test(p.p)) { const q = o.holes.find((e) => e[1] < 2 && p.x > e[0] && p.x < e[2]); assert.ok(abs(p.y - q[1]) < 0.02 && abs(p.y + p.h - q[3]) < 0.05, `${p.p} ${p.y} ${p.h} ${q}`); } }
  } assert.ok(shops > 200, `${shops}`);
});
test('no shop is buried or closed where a side street climbs past the ground storey: its whole front goes up with the sidewalk, the way into the house stays', () => {
  let open = 0, high = 0, ways = 0; const bad = (s) => { throw new Error(s); }; for (let i = 0; i < 60; i++) for (const g of [0.06, 0.12, -0.12]) { const h = plan(house({ bin: 1000001 + i, shops: 6, flags: 1, kinds: [3, 3, 3, 0] }), 0, 0, 46), F = h.walls.map((w) => (w.face === 'street' ? dress(h, w) : null)); stand(h, (x, y) => (y - 20) * g * 1.8 + (x - 20) * g); h.walls.forEach((w, k) => { if (w.face !== 'street') return; const o = dress(h, w); assert.deepEqual(o.shops.map((s) => s.order), F[k].shops.map((s) => s.order), 'a shop of the level city is missing');
    for (const s of o.shops) { const q = o.holes.find((e) => abs(e[0] - s.x) < 0.01 && abs(e[1] - (s.z || 0)) < 0.01) || bad('a shop without its opening'), v = w.g(s.door, 0.5), up = o.stoops.find((e) => abs(e.x - s.door) < 0.01), z = up && onto(up, w)?.dy; open++; if (q[1] > 1) high++; assert.ok(abs(v - q[1]) < 0.36 || up && abs(v - (z ?? up.rise)) < 0.36, `shop at ${s.door.toFixed(1)} of ${w.L.toFixed(1)}: ${(v - q[1]).toFixed(2)} m under the ground`); assert.ok(q[3] - q[1] > 2.04, `an opening of ${(q[3] - q[1]).toFixed(2)} m`); assert.ok(abs(q[3] - q[1] - s.h) < 0.01 && s.y === s.h && s.fascia > 0.4, 'its sign does not hang over its own door');
      for (const e of o.holes) if (e !== q) assert.ok(e[0] > q[2] - 0.05 || e[2] < q[0] + 0.05 || e[1] >= q[3] + s.fascia - 0.01 || e[3] <= q[1] + 0.01, 'a window of the storey above in the sign or in the front'); for (const p of o.parts) if (/^shop/.test(p.p) && p.x > q[0] && p.x < q[2] && p.y < 100) assert.ok(p.y > q[1] - 0.03 && p.y + p.h < q[3] + 0.06, `${p.p} at ${p.y} in an opening ${q}`); }
    if (F[k].doorAt) { ways++; assert.ok(o.doorAt, 'the way into the house is gone'); const q = o.holes.find((e) => e[0] < o.doorAt.x && e[2] > o.doorAt.x && abs(e[1] - (o.doorAt.y || 0)) < 0.02) || bad('no opening for the door of the house'); assert.ok(q[3] - q[1] > 1.9); } }); } assert.ok(open > 900 && high > 200 && ways > 100, `${open} ${high} ${ways}`);
});
test('a stoop reaches the sidewalk with even steps, a fence goes down the street in level pieces', () => {
  for (const g of [-0.7, -0.3, 0, 0.3]) for (const rise of [0.4, 1.2, 1.8]) { const w = { g: () => g }, q = onto({ x: 3, w: 1.6, rise, platform: 1, steps: max(1, Math.round(rise / 0.185)), most: 3 }, w); if (rise - g < 0.05) { assert.equal(q, null); continue; } assert.equal(q.dy, g); assert.ok(abs(q.s.rise + q.dy - rise) < 1e-9, 'the landing is not at the door'); const r = q.s.rise / q.s.steps; assert.ok(r > 0.05 && r < 0.215, `a step of ${r.toFixed(3)}`); }
  const w = { g: (x) => x * 0.1 }, L = pieces({ x0: 0, x1: 10, yard: 1.4, gate: 1 }, w); assert.ok(L.length >= 4); L.forEach((q, i) => { assert.ok(abs(q.f.x1 - q.f.x0) > 1.3); if (i) assert.ok(abs(q.f.x0 - L[i - 1].f.x1) < 1e-9 && abs(q.dy - L[i - 1].dy) < 0.3); }); assert.equal(L.filter((q) => q.f.gate).length, 1);
});
test('without the hills the chunk is the same to the last bit, with level ground nearly so', () => {
  const list = () => [house({ shops: 4, flags: 1 }), house({ bin: 1000002, type: T('NGQ'), floors: 4, H: 14, rise: 1.5, flags: 32, rings: [box(44, 20, 6.1, 14)] }), house({ bin: 4000003, type: T('FRM'), floors: 2, H: 8, rise: 0.5, rings: [box(52, 20, 7.5, 12)], kinds: [0, 3, 0, 0] })];
  for (const near of [false, true]) { const a = buildChunk(list(), { near }), b = buildChunk(list().map((q) => ({ ...q, foot: undefined })), { near, ground: () => 5 }); assert.deepEqual(a.mesh, b.mesh); if (near) assert.deepEqual(a.inst, b.inst); }
});
class Disk { constructor(f) { this.f = fs.openSync(f, 'r'); this.n = f.href; } getKey() { return this.n; } async getBytes(o, n) { const b = Buffer.alloc(n), k = fs.readSync(this.f, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
const at = (p) => new URL(`../public/data/map/${p}`, import.meta.url), S = 1 / 32768 / MERC_PER_M;
test('real hillsides: stoops end on the sidewalk, nothing flies, the time for a chunk stays small', async (t) => {
  hills.start({ on: true, files: { 'height.pmtiles': new PMTiles(new Disk(at('height.pmtiles'))), 'feet.pmtiles': new PMTiles(new Disk(at('feet.pmtiles'))) }, far: fs.readFileSync(at('height-far.bin')) }); const files = JSON.parse(fs.readFileSync(at('solids.json'))).files; let ends = 0, off = 0, doors = 0, worst = 0, ms = [0, 0], err = [];
  for (const [name, lng, lat] of [['Hamilton Heights', -73.9475, 40.8245], ['Washington Heights', -73.9355, 40.8505], ['Highbridge', -73.925, 40.8385], ['Park Slope', -73.979, 40.6715], ['Riverdale, with porches', -73.9085, 40.8925], ['Grymes Hill, with porches', -74.0935, 40.6165]]) {
    const [x, y] = toLocal(lng, lat), X0 = OX / MERC_PER_M, Y0 = (1 - OY) / MERC_PER_M, tx = floor((x + X0) / S), row = floor((y + Y0) / S), ty = 32767 - row; let u = null; for (const f of files) { const [a, b, c, d] = f.z15 || [0, 0, 1e9, 1e9]; if (tx < a || tx > c || ty < b || ty > d) continue; const r = await new PMTiles(new Disk(at(f.url))).getZxy(15, tx, ty); if (r) { u = new Uint8Array(r.data); if (u[0] === 31) u = gunzipSync(u); break; } } assert.ok(u, name);
    const F = await hills.feet(tx, ty); await hills.around(x, y, 1200); const { chunks, list } = readSolids(u, S); list.forEach((b, k) => { b.foot = F.of(k); }); let i0 = 0; chunks.forEach((n, k) => { if (n < 0) return; const l = list.slice(i0, (i0 += n)); if (!l.length || k % 5) return; const X = tx * S - X0 + (k % CH) * CS, Y = row * S - Y0 + floor(k / CH) * CS; for (const b of l) { b.ox = (k % CH) * CS; b.oy = floor(k / CH) * CS; }
      const ground = (p, q) => hills.land(X + p, Y + q), go = (g) => once(() => buildChunk(l.map((b) => ({ ...b })), { near: true, X, Y, ground: g })), [, a] = go(null), [o, b] = go(ground); ms[0] += a; ms[1] += b; for (const v of o.mesh.pos) assert.ok(Number.isFinite(v)); for (const v of o.inst) assert.ok(Number.isFinite(v));
      for (const b of l) { if (!b.rings.length || b.rings[0].length < 6 || !(b.H > 1.5) || b.flags & 0xc000) continue; const h = plan(b, b.ox, b.oy, 46); if (h.build) continue; stand(h, ground); for (const w of h.walls) { if (!w.g || !w.face || w.from) continue; const d = dress(h, w); for (const q of d.holes) if (q[1] <= 0.011 && q[3] - q[1] > 1.7 && !d.stoops.some((s) => abs(s.x - (q[0] + q[2]) / 2) < 1)) { const s = d.shops.find((k) => abs(k.x - q[0]) < 0.05), e = abs(q[1] - w.g(s ? s.door : (q[0] + q[2]) / 2)); err.push(e); } for (const s of d.stoops) { const k = onto(s, w); if (k) { ends++; const r = k.s.rise / k.s.steps; if (r > 0.215) off++; worst = max(worst, k.s.steps - s.steps); } } } }
      doors += o.doors.length; });
  }
  err.sort((a, b) => a - b); t.diagnostic(`${err.length} thresholds: median ${err[err.length >> 1].toFixed(3)} m, 95 % ${err[floor(err.length * 0.95)].toFixed(2)}, 99 % ${err[floor(err.length * 0.99)].toFixed(2)}; ${ends} stoops, up to ${worst} steps more than on level ground`); assert.equal(off, 0, `${off} flights too steep`); assert.ok(err[floor(err.length * 0.95)] < 0.12); t.diagnostic(`${doors} doors, near chunks ${ms[0].toFixed(0)} ms flat, ${ms[1].toFixed(0)} ms on the hills`); assert.ok(ms[1] < ms[0] * 1.6 + 200);
});
test('the small houses with porches, garages and driveways are built on level ground and on a slope, near and far', () => {
  let porches = 0, garages = 0; for (const type of ['FRM', 'BRH', 'INF', 'RWB']) for (let i = 0; i < 24; i++) for (const near of [true, false]) for (const g of [null, 0, 0.09, -0.09]) {
    const b = house({ bin: 4000003 + i, type: T(type), floors: 2, H: 8, rise: 0.5, year: 1920 + (i % 3) * 18, room: [2, 2, 2, 2], rings: [box(52, 20, 7.5, 12)], kinds: [0, 3, 0, 0], foot: g === null ? undefined : foot }), o = buildChunk([b], { near, X: 0, Y: 0, ground: g === null ? null : (x, y) => (x - 55) * g + (y - 20) * 0.05 }); for (const v of o.mesh.pos) assert.ok(Number.isFinite(v));
    const h = plan(house({ ...b }), 0, 0, 46), O = h.walls.filter((w) => w.main).map((w) => dress(h, w))[0]; if (O?.porch) porches++; if (h.wish?.garage) garages++;
  } assert.ok(porches > 40 && garages > 10, `${porches} porches, ${garages} garages`);
});
