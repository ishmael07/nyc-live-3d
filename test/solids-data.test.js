// The baked buildings: every block decodes, rings are sound, entrances are on the street, roofs stand on their footprints. Holds its own reader, so that baker and browser are checked against each other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { readSolids as browser } from '../src/walk/city/solids.js';

function readSolids(d, size) {
  let p = 0; const U = size / 32768, vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; };
  const block = () => { if (p === d.length) return []; const l = vi(), a = d.subarray(p, p + l); p += l; return a; }, nums = (zig, sum) => { const a = block(), o = []; let i = 0, t = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); const v = zig ? (r >>> 1) ^ -(r & 1) : r >>> 0; o.push(sum ? (t += v) : v); } return o; };
  const [version, n] = nums(); if (version !== 1) throw new Error('solids version ' + version);
  const chunks = nums().map((c) => c - 1), /* buildings per chunk, row by row from the south-west; -1 = no official data here, keep the old city */ type = block(), floors = block(), H = nums(), gz = nums(true, true), g = block(), rise = block(), bays = block(), use = block(), wall = block(), trim = block(), corn = block(), roof = block(), year = block(), lo = block(), hi = block(), bin = block(), front = nums(), nr = nums(), rl = nums(), X = nums(true, true), Y = nums(true, true), kind = block(), low = nums(), len = nums(), body = block(), nn = block(), ni = nums(), text = new TextDecoder().decode(block()), names = text ? text.split('\n') : [], more = block(), door = nums(), kin = block(), form = block(), two = block(), split = block(), bits = block(); assert.equal(p, d.length, 'nothing is left over');
  const list = []; let v = 0, r = 0, q = 0, s = 0, w = 0;
  for (let i = 0; i < n; i++) {
    const rings = [], kinds = [], lows = []; for (let k = 0; k < nr[i]; k++) { const L = rl[r++], a = new Float64Array(L * 2); for (let j = 0; j < L; j++, v++) { a[j * 2] = X[v] * U; a[j * 2 + 1] = Y[v] * U; const e = (kind[v >> 2] >> ((v & 3) * 2)) & 3; kinds.push(e); lows.push(e === 2 ? low[q++] / 10 : 0); } rings.push(a); }
    const b = { bin: bin[i] | (bin[n + i] << 8) | (bin[2 * n + i] << 16), type: type[i], floors: floors[i], H: H[i] / 10, gz: gz[i] / 10, g: g[i] / 20, rise: rise[i] / 10, bays: bays[i], shops: use[i] >> 4, use: use[i] & 15, wall: wall[i], trim: trim[i], corn: corn[i], roof: roof[i], year: year[i] ? 1800 + year[i] : 0, flags: lo[i] | (hi[i] << 8), front: front[i] - 1, rings, kinds, lows, names: Array.from({ length: nn[i] }, () => names[ni[w++]]), solid: null, more: more[i], door: door[i], kin: kin[i] || 0, form: form[i] || 0, two: two[i] || 0, split: (split[i] || 0) / 10, bits: bits[i] || 0 };
    if (len[i]) { b.solid = solid(body.subarray(s, s + len[i])); s += len[i]; } list.push(b);
  }
  return { chunks, list };
}
function solid(d) {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, zz = () => { const r = vi(); return (r >>> 1) ^ -(r & 1); }, many = (n, f) => Array.from({ length: n }, f);
  const ang = (vi() * Math.PI) / 1800, parapet = vi() / 10;
  const tiers = many(vi(), () => { const dz = vi() / 10, parapet = vi() / 10; return { dz, parapet, polys: many(vi(), () => many(vi(), () => {
    const h = vi(), n = h >> 2, alt = h & 2, yf = h & 1, a = new Float64Array(n * 2); let x = zz(), y = zz(); a[0] = x; a[1] = y;
    if (alt) { for (let k = 0; k < n - 2; k++) { if ((k + yf) & 1) y += zz(); else x += zz(); a[k * 2 + 2] = x; a[k * 2 + 3] = y; } if (yf) { a[n * 2 - 2] = x; a[n * 2 - 1] = y; if ((n - 2 + yf) & 1) a[n * 2 - 1] = a[1]; else a[n * 2 - 2] = a[0]; } else { a[n * 2 - 2] = x; a[n * 2 - 1] = y; if ((n - 2) & 1) a[n * 2 - 1] = a[1]; else a[n * 2 - 2] = a[0]; } }
    else for (let k = 1; k < n; k++) { x += zz(); y += zz(); a[k * 2] = x; a[k * 2 + 1] = y; }
    return { pts: a.map((q) => q / 10), on: many(n, () => vi() - 1) }; })) }; });
  const wings = many(vi(), () => { const n = vi(), box = many(4, () => zz() / 10), eave = vi() / 10; return { box, eave, planes: many(n, () => { const a = (vi() * Math.PI) / 90, k = Math.tan((vi() * Math.PI) / 360); return [k * Math.cos(a), k * Math.sin(a), zz() / 10]; }) }; });
  const objects = many(vi(), () => ({ kind: vi(), x: zz() / 5, y: zz() / 5, w: vi() / 5, d: vi() / 5, z0: vi() / 10, top: vi() / 10 })); assert.equal(p, d.length, 'a solid record is read to its last byte');
  return { ang, parapet, tiers, wings, objects };
}

const FORMS = new Set([...Array(19).keys(), 20, 21, 22, 23, 24, 30, 31]);
const area = (a) => { let s = 0; const n = a.length / 2; for (let k = 0; k < n; k++) { const j = (k + 1) % n; s += a[k * 2] * a[j * 2 + 1] - a[j * 2] * a[k * 2 + 1]; } return s / 2; };
function sound(T, name) {
  const n = T.list.length; assert.equal(T.chunks.reduce((a, c) => a + Math.max(0, c), 0), n); let bad = 0, corners = 0, openFront = 0, tiers = 0;
  for (const b of T.list) {
    const id = `${name} ${b.bin}`; assert.ok(b.H > 0.5 && b.H < 560 && b.floors > 0 && b.type < 28 && b.wall < 64 && b.trim < 64 && b.corn < 64 && b.roof < 9, id); assert.ok(FORMS.has(b.form) && b.two < 64 && b.bits < 32 && b.two > 0 === b.split > 0, `${id} form ${b.form}, second wall ${b.two} up to ${b.split}`); assert.ok(area(b.rings[0]) > 3, `${id} outer ring runs against the clock`); for (const h of b.rings.slice(1)) assert.ok(area(h) < 0, `${id} hole runs with the clock`);
    for (const r of b.rings) { assert.ok(r.length >= 6, id); corners += r.length / 2; } assert.equal(b.kinds.length, b.rings.reduce((s, r) => s + r.length / 2, 0));
    assert.ok(b.front < b.kinds.length, id); if (b.front >= 0) { if (b.kinds.includes(3)) assert.equal(b.kinds[b.front], 3, `${id} entrance not on the street`); else openFront++; } else bad++;
    b.kinds.forEach((k, e) => { if (k === 2) assert.ok(b.lows[e] >= 0.9 && b.lows[e] < 560, id); }); for (const t of b.names) assert.ok(t.length > 1 && t.length <= 24, t);
    if (b.solid) { let z = b.H; const x = b.rings[0], c = Math.cos(b.solid.ang), s = Math.sin(b.solid.ang); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let k = 0; k < x.length; k += 2) { const u = (x[k] - x[0]) * c + (x[k + 1] - x[1]) * s, v = -(x[k] - x[0]) * s + (x[k + 1] - x[1]) * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      for (const t of b.solid.tiers) { tiers++; z += t.dz; assert.ok(t.dz > 0 && t.parapet < 7, id); for (const P of t.polys) for (const [q, g] of P.entries()) { if (!q) assert.ok(Math.abs(area(g.pts)) > 1, `${id} empty tier`); g.on.forEach((k) => assert.ok(k < x.length / 2, id)); for (let k = 0; k < g.pts.length; k += 2) assert.ok(g.pts[k] > x0 - 1.2 && g.pts[k] < x1 + 1.2 && g.pts[k + 1] > y0 - 1.2 && g.pts[k + 1] < y1 + 1.2, `${id} tier outside its footprint`); } } assert.ok(z < 560, id);
      for (const w of b.solid.wings) assert.ok(w.planes.length > 0 && w.planes.flat().every(Number.isFinite), id); for (const o of b.solid.objects) assert.ok(o.kind < 4 && o.w > 0 && o.d > 0 && o.top < 580, id); } }
  assert.ok(bad < n * 0.01, `${name}: ${bad} of ${n} without an entrance`); return { n, corners, openFront, tiers };
}
for (const [k, limit] of [['v', 115], ['m', 280]]) test(`fixture ${k} decodes to sound buildings`, () => {
  const u = new URL(`./fixtures/solids-${k}`, import.meta.url), m = JSON.parse(readFileSync(`${u.pathname}.json`)), z = readFileSync(`${u.pathname}.bin`), T = readSolids(new Uint8Array(gunzipSync(z)), m.size); assert.equal(T.list.length, m.buildings); const s = sound(T, k); assert.equal(s.corners, m.vertices); assert.ok(T.list.filter((b) => b.flags >> 11 & 1).length === m.lidar && m.lidar > 0);
  for (const c of m.check) { const b = T.list.filter((q) => q.bin === c.bin).find((q) => Math.hypot(q.rings[0][0] + m.x0 - c.ring[0][0], q.rings[0][1] + m.y0 - c.ring[0][1]) < 0.05); assert.ok(b, `${c.bin} is there`); assert.ok(Math.abs(b.H - c.H) < 0.051); c.ring.forEach((p, i) => assert.ok(Math.hypot(b.rings[0][i * 2] + m.x0 - p[0], b.rings[0][i * 2 + 1] + m.y0 - p[1]) < 0.021, `${c.bin} corner ${i}`)); }
  console.log(`# ${k}: ${s.n} buildings, ${(z.length / s.n).toFixed(0)} bytes each, ${s.tiers} upper roof levels`); assert.ok(z.length / s.n < limit);
});
test('a tile from before the rows and forms still reads: 0 in the five last blocks, all else the same', () => {
  const m = JSON.parse(readFileSync(new URL('./fixtures/solids-v.json', import.meta.url))), u = new Uint8Array(gunzipSync(readFileSync(new URL('./fixtures/solids-v.bin', import.meta.url)))), size = (v) => { const o = []; while (v > 127) { o.push((v & 127) | 128); v >>>= 7; } return [...o, v]; };
  let p = 0; for (let k = 0; k < 32; k++) { let l = 0, s = 0, b; do { b = u[p++]; l |= (b & 127) << s; s += 7; } while (b & 128); p += l; } const old = u.subarray(0, p), n = m.buildings, NEW = ['kin', 'form', 'two', 'split', 'bits'], make = [(i) => i % 256, (i) => [0, 7, 31][i % 3], (i) => (i % 4 ? 0 : 13), (i) => (i % 4 ? 0 : 29), (i) => i % 32];
  const now = Uint8Array.from([...old, ...make.flatMap((f) => [...size(n), ...Array.from({ length: n }, (_, i) => f(i))])]), bare = (b) => { const q = { ...b }; for (const k of NEW) delete q[k]; return q; };
  for (const read of [readSolids, browser]) { const a = read(old, m.size).list, b = read(now, m.size).list; assert.equal(a.length, n); a.forEach((q, i) => { for (const k of NEW) assert.equal(q[k], 0, k); assert.deepEqual(NEW.map((k) => b[i][k]), make.map((f, k) => (k === 3 ? f(i) / 10 : f(i)))); if (i % 7 === 0) assert.deepEqual(bare(b[i]), bare(q)); }); }
});
test('tiles of the city: the list names the file, dense tiles decode', async () => {
  const root = new URL('../public/data/map/', import.meta.url), J = JSON.parse(readFileSync(new URL('solids.json', root))); assert.equal(J.version, 1); const size = 40075016.68557849 * Math.cos((40.74 * Math.PI) / 180) / 2 ** 15;
  for (const f of J.files) {
    const b = readFileSync(new URL(f.url, root)), P = new PMTiles({ getKey: () => f.url, getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) }, undefined, async (d) => (d.byteLength && new Uint8Array(d)[0] === 31 ? new Uint8Array(gunzipSync(Buffer.from(d))).slice().buffer : d)); assert.ok(b.length < 95e6, 'GitHub refuses files over 100 MB');
    const [x0, y0, x1, y1] = f.z15; let seen = 0; for (const [x, y] of [[9648, 12318], [9649, 12315], [9649, 12314], [9649, 12325], [9640, 12330], [9670, 12322], [9660, 12316]]) { if (!(x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue; const d = await P.getZxy(15, x, y); if (!d) continue; seen++; sound(readSolids(new Uint8Array(d.data), size), `${x},${y}`); } assert.ok(seen, f.url);
  }
});
