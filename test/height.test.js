// The ground of the city (src/height.js, made by scripts/17_height.py): right against the city's own spot heights, whole at the borders of its squares, still while the switch is off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openSync, readSync, readFileSync, statSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { hills, readTile, readFar, readFeet, unfold, melt, CELLS, RING, CELL, STEP } from '../src/height.js';
import { readSolids } from '../src/walk/city/solids.js';
import { sumOf } from '../src/walk/city/names.js';
import { OX, OY, MERC_PER_M } from '../src/geo.js';

const MAP = new URL('../public/data/map/', import.meta.url), here = (f) => fileURLToPath(new URL(f, MAP)), N = 32768, SIZE = 1 / N / MERC_PER_M;
class File { constructor(f) { this.f = f; this.fd = openSync(here(f), 'r'); } getKey() { return this.f; } async getBytes(o, n) { const b = Buffer.alloc(n), k = readSync(this.fd, b, 0, n, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }
const files = () => ({ 'height.pmtiles': new PMTiles(new File('height.pmtiles')), 'feet.pmtiles': new PMTiles(new File('feet.pmtiles')) }), begin = () => { hills.clear(); hills.start({ on: true, files: files(), far: readFileSync(new URL('height-far.bin', MAP)) }); };
const square = (x, y) => [Math.floor((x + OX / MERC_PER_M) / SIZE), N - 1 - Math.floor((y + (1 - OY) / MERC_PER_M) / SIZE)], corner = (tx, ty) => [tx * SIZE - OX / MERC_PER_M, (N - 1 - ty) * SIZE - (1 - OY) / MERC_PER_M];
const FIX = JSON.parse(readFileSync(new URL('./fixtures/heights.json', import.meta.url))), at = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))], up = (a) => a.sort((p, q) => p - q);
/** Runs through points square by square, so that the few squares in memory are enough. */
async function each(list, n, f) {
  const by = new Map(); for (let i = 0; i < list.length; i += n) { const k = square(list[i], list[i + 1]).join(); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  for (const [k, at] of by) { await hills.load(...k.split(',').map(Number)); for (const i of at) f(list[i], list[i + 1], list[i + 2], i); }
}
if (!isMainThread) { // the same file as a worker: see 'a worker knows the same heights'
  hills.start({ ...workerData.plain, files: files(), far: readFileSync(new URL('height-far.bin', MAP)) }); await hills.around(...workerData.at[0]); parentPort.postMessage(workerData.at.map(([x, y]) => [hills.h(x, y), ...hills.grade(x, y)])); parentPort.close();
} else {
  test('off: every height is 0, nothing is loaded', async () => {
    assert.equal(hills.on, false); assert.equal(hills.h(0, 0), 0); assert.deepEqual(hills.grade(100, 200), [0, 0]); assert.equal(await hills.load(9651, 12312), null); assert.deepEqual(await hills.around(0, 0), []); assert.equal(await hills.feet(9651, 12312), null); assert.equal(hills.has(9651, 12312), false); assert.deepEqual(hills.start({ base: './data/map/' }).plain(), { base: 'http://localhost/data/map/', on: false });
  });
  test('the folded numbers come back', () => {
    const n = 5, a = Int16Array.from({ length: n * n }, (_, i) => Math.round(Math.sin(i * 1.7) * 6000)), lo = new Uint8Array(n * n), hi = new Uint8Array(n * n);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const l = i ? a[k - 1] : 0, b = j ? a[k - n] : 0, r = a[k] - (i && j ? l + b - a[k - n - 1] : l + b), z = r < 0 ? -2 * r - 1 : 2 * r; lo[k] = z & 255; hi[k] = z >> 8; } assert.deepEqual(unfold(lo, hi, n), a);
  });
  test('ten known places', async () => {
    begin(); assert.equal(FIX.places.length, 10); for (const p of FIX.places) {
      let h = 1e9; for (let x = -5; x <= 5; x += 2.5) for (let y = -5; y <= 5; y += 2.5) { await hills.load(...square(p.x + x, p.y + y)); const v = hills.true(p.x + x, p.y + y); if (Math.abs(v - p.z) < Math.abs(h - p.z)) h = v; } /* tops are rocks and walls narrower than a cell: the best within 5 m */ assert.ok(Math.abs(h - p.z) < 1, `${p.name}: ${h.toFixed(2)} m, the city's point says ${p.z}`); if (!p.feet) continue;
      let top = -9; for (let x = -40; x <= 40; x += 4) for (let y = -40; y <= 40; y += 4) { const q = [p.top[0] + x, p.top[1] + y]; await hills.load(...square(...q)); top = Math.max(top, hills.true(...q)); }
      const limit = p.name === 'Lookout Hill' ? 4.5 : 3; /* published 177 feet, but the city's own surveyed point on it says 187 */ assert.ok(Math.abs(top - p.feet * 0.3048) < limit, `${p.name}: ${(top / 0.3048).toFixed(1)} ft, published ${p.feet}`);
    }
  });
  test('2,000 random official heights on streets: half within 25 cm, 95 of 100 within 80 cm', async () => {
    begin(); const e = [], s = []; await each(FIX.streets, 3, (x, y, z) => { const d = hills.true(x, y) - z; e.push(Math.abs(d)); s.push(d); }); up(e); up(s); assert.equal(e.length, 2000);
    console.log(`# streets: median error ${at(e, 0.5).toFixed(3)} m, 90 % ${at(e, 0.9).toFixed(3)}, 95 % ${at(e, 0.95).toFixed(3)}, 99 % ${at(e, 0.99).toFixed(3)}; offset ${at(s, 0.5).toFixed(3)}`); assert.ok(at(e, 0.5) < 0.25 && at(e, 0.95) < 0.8 && Math.abs(at(s, 0.5)) < 0.1);
  });
  test('no street climbs more than 35 % along its axis, but for places where a wall or another street cuts it', async () => {
    begin(); const g = [], bad = []; await each(FIX.lines, 4, (x, y, dx, i) => { const o = hills.grade(x, y), s = Math.abs(o[0] * dx + o[1] * FIX.lines[i + 3]); g.push(s); if (s <= 0.35) return; const t = square(x, y), [x0, y0] = corner(...t), L = hills.tile(...t).lines(); let near = 1e9; for (const [list, n] of [[L.walls, 4], [L.gaps, 3]]) for (const { p } of list) for (let k = 0; k < p.length; k += n) near = Math.min(near, Math.hypot(p[k] + x0 - x, p[k + 1] + y0 - y)); if (near > 25) bad.push([x, y, s]); });
    up(g); console.log(`# slope of streets: half under ${(at(g, 0.5) * 100).toFixed(1)} %, 90 % under ${(at(g, 0.9) * 100).toFixed(1)}, 99 % under ${(at(g, 0.99) * 100).toFixed(1)}, steepest ${(at(g, 1) * 100).toFixed(1)}`); assert.deepEqual(bad, []); assert.ok(at(g, 0.99) < 0.2);
  });
  test('rivers and the harbour lie 1.44 m high, 20 m from the bank on: the water of the walk stands 1.45 m under its street, so that is the sea', async () => { begin(); await each(FIX.water, 2, (x, y) => { const h = hills.true(x, y); assert.ok(Math.abs(h - 1.44) < 0.021, `${x}, ${y}: ${h}`); }); });
  test('sidewalks, parks and the shore of every borough: official heights that the grid was not tuned on', async () => {
    begin(); for (const [name, list] of Object.entries(FIX.others)) { const e = [], s = []; assert.equal(list.length, 1600); await each(list, 4, (x, y, z, i) => { const d = hills.true(x, y) + (list[i + 3] ? 0 : 0.15) - z; e.push(Math.abs(d)); s.push(d); }); up(e); up(s); console.log(`# ${name}: median error ${at(e, 0.5).toFixed(3)} m, 90 % ${at(e, 0.9).toFixed(3)}, 95 % ${at(e, 0.95).toFixed(3)}; offset ${at(s, 0.5).toFixed(3)}`); assert.ok(at(e, 0.5) < 0.3 && at(e, 0.9) < 1 && Math.abs(at(s, 0.5)) < 0.2, name); }
  });
  test('streets between walls and on banks keep their height (underpasses of Cooper and Flushing Avenue, W 160 St)', async () => {
    begin(); const e = []; await each(FIX.hard, 3, (x, y, z) => { e.push(Math.abs(hills.true(x, y) - z)); }); up(e); console.log(`# hard streets: median error ${at(e, 0.5).toFixed(2)} m, 80 % ${at(e, 0.8).toFixed(2)}, 95 % ${at(e, 0.95).toFixed(2)}`); assert.ok(at(e, 0.5) < 0.35 && at(e, 0.8) < 1);
  });
  test('no bank of earth stands in a river, also not under its bridges', async () => {
    begin(); let n = 0, high = 0; await each(FIX.wet, 2, (x, y) => { n++; if (hills.true(x, y) > 1.47) high++; }); const b = []; await each(FIX.underBridges, 2, (x, y) => { b.push(hills.true(x, y)); }); up(b); console.log(`# water 16 m and more from the shore: ${high} of ${n} above it; under ${b.length} bridges: half below ${at(b, 0.5).toFixed(1)}, highest ${b.at(-1).toFixed(1)}`); assert.ok(high < n * 0.02); assert.ok(at(b, 0.5) < 1.47);
  });
  test('neighbours agree at the border to the bit, and every square is whole', async () => {
    const F = new PMTiles(new File('height.pmtiles')), keep = new Map(); let pairs = 0, n = 0, walls = 0, stairs = 0, gaps = 0;
    for (let y = 12294; y <= 12346; y++) { for (let x = 9624; x <= 9676; x++) {
      const r = await F.getZxy(15, x, y); if (!r) continue; const t = readTile(new Uint8Array(r.data)), h = t.h; n++; keep.set(`${x},${y}`, h); let a = 1e9, b = -1e9; for (const v of h) { if (v < a) a = v; if (v > b) b = v; } assert.ok(a * STEP > -20 && b * STEP < 126, `${x}/${y}: ${a * STEP} to ${b * STEP}`);
      const w = keep.get(`${x - 1},${y}`), u = keep.get(`${x},${y - 1}`); if (w) { pairs++; for (let j = 0; j < RING; j++) for (let k = 0; k < 3; k++) if (w[j * RING + CELLS + k] !== h[j * RING + k]) assert.fail(`${x}/${y} and its west neighbour, row ${j}`); }
      if (u) { pairs++; for (let i = 0; i < RING; i++) for (let k = 0; k < 3; k++) if (h[(CELLS + k) * RING + i] !== u[k * RING + i]) assert.fail(`${x}/${y} and its north neighbour, column ${i}`); }
      const L = t.lines(); walls += L.walls.length; stairs += L.stairs.length; gaps += L.gaps.length; for (const { p } of L.walls) for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]) && (i % 4 > 1 ? p[i] > -20 && p[i] < 126 : p[i] > -0.1 && p[i] < SIZE + 0.1)); for (const s of L.stairs) assert.ok(s.name && s.w >= 1 && s.p.length >= 6 && s.p[2] <= s.p.at(-1));
    } for (const k of keep.keys()) if (+k.split(',')[1] < y - 1) keep.delete(k); }
    console.log(`# ${n} squares, ${pairs} borders, ${walls} pieces of retaining walls, ${stairs} step streets, ${gaps} closed gaps; ${(statSync(here('height.pmtiles')).size / 1e6).toFixed(1)} MB`); assert.ok(n > 1000 && pairs > 1900 && walls > 4000 && stairs > 100 && gaps > 900);
  });
  test('the slope is the slope, and it has no jumps between cells or squares', async () => {
    begin(); const [x0, y0] = corner(9652, 12307); await Promise.all([hills.load(9652, 12307), hills.load(9651, 12307)]); const a = [0, 0], b = [0, 0], q = CELL;
    for (let i = 1; i < 190; i += 7) for (let j = 1; j < 190; j += 11) { const x = x0 + i * q, y = y0 + j * q; hills.grade(x, y, a); assert.ok(Math.abs(a[0] - (hills.h(x + q, y) - hills.h(x - q, y)) / 2 / q) < 1e-5 && Math.abs(a[1] - (hills.h(x, y + q) - hills.h(x, y - q)) / 2 / q) < 1e-5); }
    for (let k = 0; k < 400; k++) { const y = y0 + k * 2.31; assert.ok(Math.abs(hills.h(x0 - 1e-6, y) - hills.h(x0 + 1e-6, y)) < 1e-4); hills.grade(x0 - 1e-6, y, a); hills.grade(x0 + 1e-6, y, b); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4); }
  });
  test('far from the eye the fine ground melts into the far one', async () => {
    begin(); const x = 1300, y = 7700; await hills.around(x, y); const near = hills.true(x, y), F = readFar(readFileSync(new URL('height-far.bin', MAP))); assert.equal(F.h.length, F.n * F.n);
    hills.eye(x, y); assert.equal(hills.h(x, y), near); hills.eye(x - 1050, y); assert.ok(Math.abs(melt(x, y) - 0.5) < 1e-6); const half = hills.h(x, y); hills.eye(x - 1200, y); const far = hills.h(x, y); assert.ok(Math.abs(half - (near + far) / 2) < 1e-6); assert.ok(Math.abs(far - near) < 6); hills.eye(); assert.equal(hills.h(x, y), near);
    let last = null; for (let d = 990; d < 1115; d += 0.5) { hills.eye(x - d, y); const h = hills.h(x, y); if (last !== null) assert.ok(Math.abs(h - last) < 0.06); last = h; } hills.eye();
    const e = []; for (let i = 0; i < FIX.streets.length; i += 3) { hills.eye(FIX.streets[i] + 5000, FIX.streets[i + 1]); e.push(Math.abs(hills.h(FIX.streets[i], FIX.streets[i + 1]) - FIX.streets[i + 2])); } hills.eye(); up(e); console.log(`# the far ground on streets: median error ${at(e, 0.5).toFixed(2)} m, 95 % ${at(e, 0.95).toFixed(2)}`); assert.ok(at(e, 0.5) < 0.8);
  });
  test('the feet of the houses belong to the houses', async () => {
    begin(); const L = JSON.parse(readFileSync(new URL('../public/data/map/solids.json', import.meta.url))).files.map((f) => new PMTiles(new File(f.url))); let known = 0, all = 0; const off = [];
    for (const [tx, ty] of [[9652, 12307], [9641, 12328], [9650, 12325], [9656, 12304], [9653, 12303]]) {
      let r = null; for (const f of L) r ||= await f.getZxy(15, tx, ty); const { list } = readSolids(new Uint8Array(r.data), SIZE), f = await hills.feet(tx, ty), [x0, y0] = corner(tx, ty); assert.equal(f.n, list.length); assert.equal(f.sum, sumOf(list), 'the houses were baked anew: python3 scripts/17_height.py --work ... feet'); await hills.load(tx, ty);
      list.forEach((b, i) => { const q = f.of(i), c = b.rings[0]; all++; if (q.floor !== null) known++; assert.ok(q.low <= q.base && q.base <= q.high); const e = b.front, n = c.length / 2; if (e < 0 || e >= n) return; const k = (e + 1) % n, g = [0.5, 0.2, 0.5, 0.8][(b.more >> 3) & 3], x = x0 + c[e * 2] + (c[k * 2] - c[e * 2]) * g, y = y0 + c[e * 2 + 1] + (c[k * 2 + 1] - c[e * 2 + 1]) * g; if (hills.has(...square(x, y))) off.push(Math.abs(hills.h(x, y) - q.base)); });
      assert.equal(f.of(list.length), null);
    }
    up(off); console.log(`# feet: ${all} houses, floor measured at ${known}; base against ground at the door: 99 % within ${at(off, 0.99).toFixed(2)} m`); assert.ok(at(off, 0.99) < 0.35); assert.ok(known > all * 0.35);
  });
  test('a worker knows the same heights', async () => {
    begin(); const P = Array.from({ length: 200 }, (_, i) => [1300 + (i % 20) * 31.7, 7300 + Math.floor(i / 20) * 77.3]); await hills.around(...P[0]);
    const got = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { plain: hills.plain(), at: P } }); w.once('message', ok); w.once('error', no); }); assert.deepEqual(got, P.map(([x, y]) => [hills.h(x, y), ...hills.grade(x, y)]));
  });
  test('a missing file or a refused fetch leaves flat ground, and the next call tries again', async () => {
    hills.clear(); const old = globalThis.fetch; globalThis.fetch = async () => ({ ok: false, status: 503 }); try { hills.start({ on: true }); await assert.rejects(hills.far()); await assert.rejects(hills.far()); assert.equal(hills.h(0, 0), 0); globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => { const b = readFileSync(new URL('height-far.bin', MAP)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } }); assert.ok(await hills.far()); assert.ok(hills.h(0, 0) > 1); } finally { globalThis.fetch = old; }
  });
  test('a height costs less than a microsecond and leaves nothing behind', async () => {
    begin(); await hills.around(1300, 7700); hills.eye(1300, 7700); const o = [0, 0]; let s = 0; const run = (n) => { for (let i = 0; i < n; i++) { const x = 900 + ((i * 7919) % 8009) / 10, y = 7300 + ((i * 104729) % 7001) / 10; s += hills.h(x, y); } }, slope = (n) => { for (let i = 0; i < n; i++) { hills.grade(900 + ((i * 7919) % 8009) / 10, 7300 + ((i * 104729) % 7001) / 10, o); s += o[0]; } };
    run(3e5); slope(3e5); let best = 9, two = 9; for (let k = 0; k < 7; k++) { let t = performance.now(); run(3e5); best = Math.min(best, (performance.now() - t) / 300); t = performance.now(); slope(3e5); two = Math.min(two, (performance.now() - t) / 300); }
    console.log(`# h ${best.toFixed(3)} us, grade ${two.toFixed(3)} us`); assert.ok(Number.isFinite(s) && best < 1 && two < 1); hills.eye(); hills.clear(); hills.on = false;
  });
  test('files are as small as promised', () => { const mb = ['height.pmtiles', 'height-far.bin', 'feet.pmtiles'].map((f) => statSync(here(f)).size / 1e6); console.log(`# ${mb.map((m) => m.toFixed(2)).join(' + ')} MB`); assert.ok(mb[0] + mb[1] + mb[2] < 25); gunzipSync(readFileSync(here('height-far.bin'))); });
}
