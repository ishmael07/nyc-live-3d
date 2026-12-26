// Fountains: when they run, where their water lands, how big their stone is.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dayOf } from '../src/year.js';

registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } }); // Vite reads .json as a module, node does not
const { FOUNTAINS, MOST, jetsOf, flight, runs, running, stoneOf, bed, foldOf } = await import('../src/walk/fountains.js'), { basins, inBasin } = await import('../src/walk/basins.js'), { Mason } = await import('../src/walk/icons/kit.js');

test('the fountains run from April to October and stand still in the cold', () => {
  for (const [m, d, on] of [[0, 25, false], [2, 20, false], [3, 18, true], [6, 15, true], [9, 30, true], [10, 5, false], [11, 26, false]]) assert.equal(runs(dayOf(m, d)), on, `${m + 1}/${d}`); { const by = (n) => FOUNTAINS.find((f) => f.name === n); assert.ok(running(by('Bryant Park'), 20, 1), 'runs through snow and ice'); assert.ok(!running(by('City Hall Park'), 20, 0) && running(by('City Hall Park'), 200, 0) && !running(by('City Hall Park'), 110, 0.6)); }
});
test('every jet comes down inside its own basin, and none is longer than the buffer', () => {
  for (const f of FOUNTAINS) for (const few of [false, true]) { const J = jetsOf(f, few); assert.ok(J.length && J.length / 8 <= (f.arcs ? MOST : 64), `${f.name}: ${J.length / 8}`); for (let i = 0; i < J.length; i += 8) { const [x, y, z, , vx, vy, vz, w] = J.slice(i, i + 8), t = flight(vz, z - (f.pool ?? -0.28)), d = Math.hypot(x + vx * t - f.at[0], y + vy * t - f.at[1]); assert.ok(d < f.r - 0.6, `${f.name}: ${d.toFixed(2)} of ${f.r}`); assert.ok(z + vz * vz / 19.62 < 7 && w < 0.3); } }
});
test('the stone covers the bank of the basin and stays small', () => {
  for (const f of FOUNTAINS) for (const near of [true, false]) { const M = new Mason({ near, low: false }); stoneOf(M, f, true); let r = 0; for (let i = 0; i < M.p.length; i += 3) r = Math.max(r, f.side == null ? Math.hypot(M.p[i], M.p[i + 1]) : Math.abs(M.p[i] * Math.cos(f.side) + M.p[i + 1] * Math.sin(f.side))); assert.ok(r > f.r + 0.2 && r < f.r + 0.7, f.name); assert.ok(M.p.every(Number.isFinite)); assert.ok(M.tris < (near ? 9000 : 900), `${f.name}: ${M.tris}`); }
});

test('Lincoln Center, Columbus Circle, Bryant Park and City Hall Park have theirs, where the city has them', async () => {
  const { toLocal } = await import('../src/geo.js'); for (const [n, lng, lat, m] of [['Lincoln Center', -73.983396, 40.772307, 0.5], ['City Hall Park', -74.007146, 40.712162, 1], ['Columbus Circle', -73.981891, 40.768069, 0.8], ['Bryant Park', -73.984115, 40.753991, 3]]) { const f = FOUNTAINS.find((q) => q.name === n), p = toLocal(lng, lat); assert.ok(f, n); assert.ok(Math.hypot(f.at[0] - p[0], f.at[1] - p[1]) < m, n); }
});
test('the 99 jets of Columbus Circle fall into the troughs of the three beds and never on a path', () => {
  const f = FOUNTAINS.find((q) => q.arcs), J = jetsOf(f); assert.equal(J.length / 8, 99); for (let i = 0; i < J.length; i += 8) { const [x, y, z, , vx, vy, vz] = J.slice(i, i + 8); for (const t of [0, flight(vz, z + 0.28)]) { const u = x + vx * t - f.at[0], v = y + vy * t - f.at[1], r = Math.hypot(u, v), a = (Math.atan2(v, u) + Math.PI * 2) % (Math.PI * 2); assert.ok(r > f.inner + 0.5 && r < f.r - 0.5, `${r}`); assert.ok(f.arcs.some(([p, q]) => [a, a - Math.PI * 2].some((w) => w > p && w < q)), `${a}`); } }
});
test('water that rises from the pavement stands over it, inside its wall, and nobody walks through', () => {
  for (const f of FOUNTAINS) { if (!f.pool) { assert.equal(inBasin(...f.at), !!f.arcs, 'a sunken one ends at the shore of the map, the monument stands on dry ground'); continue; } assert.ok(f.pool > 0.2 && f.pool < 0.6); const M = new Mason({ near: true, low: false }); stoneOf(M, f, false); let top = 0; for (let i = 0; i < M.p.length; i += 3) if (Math.hypot(M.p[i], M.p[i + 1]) > f.r) top = Math.max(top, M.p[i + 2] + 0.15); assert.ok(top > f.pool + 0.08, f.name); assert.ok(inBasin(...f.at)); }
  const L = FOUNTAINS.find((q) => q.name === 'Lincoln Center'), C = FOUNTAINS.find((q) => q.arcs); let n = 0; for (let x = -10; x < 10; x += 4) for (let y = -10; y < 10; y += 4) if (basins(L.at[0] + x, L.at[1] + y, 4).length) n++; assert.ok(n >= 9, 'every piece of ground that touches it knows it'); assert.equal(basins(0, 0, 64).length, 0); for (let i = 0; i < 3; i++) assert.ok((C.arcs[(i + 1) % 3][0] + (i === 2 ? Math.PI * 2 : 0) - C.arcs[i][1]) * C.inner > 4.5, 'three paths lead to the monument');
});
test('the stone of Columbus Circle and City Hall Park lies on the shore of the water in the map', async () => {
  const { PMTiles } = await import('pmtiles'), { decodeTile, tileAt } = await import('../src/walk/tile.js'), b = readFileSync(new URL('../public/data/map/basemap.pmtiles', import.meta.url)), P = new PMTiles({ getKey: () => 'x', getBytes: async (o, l) => ({ data: b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l) }) });
  for (const [n, N] of [['Columbus Circle', 3], ['City Hall Park', 1]]) { const f = FOUNTAINS.find((q) => q.name === n), [tx, ty] = tileAt(...f.at), t = decodeTile((await P.getZxy(15, tx, ty)).data, tx, ty), L = t.water.map((w) => w.rings[0]).filter((r) => Math.hypot(r[0] + t.x0 - f.at[0], r[1] + t.y0 - f.at[1]) < 40); assert.equal(L.length, N, n);
    for (const r of L) for (let i = 0; i < r.length; i += 2) { const x = r[i] + t.x0 - f.at[0], y = r[i + 1] + t.y0 - f.at[1]; let off; if (f.arcs) { const d = Math.hypot(x, y), a = Math.atan2(y, x), e = Math.min(...f.arcs.flat().map((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))))) * d; off = Math.min(Math.abs(d - f.r), Math.abs(d - f.inner), e); } else { const c = Math.cos(f.side), s = Math.sin(f.side), u = Math.abs(x * c + y * s), v = Math.abs(y * c - x * s), m = Math.max(u, v), k = Math.min(u, v); off = Math.min(Math.abs(m - f.half), Math.abs(Math.hypot(m - (f.r - f.bay), k) - f.bay), Math.abs(k - f.bay)); } assert.ok(off < 0.75, `${n}: ${off.toFixed(2)} m at ${x.toFixed(1)}, ${y.toFixed(1)}`); } }
});
test('Columbus Circle on the hills: its walls stand on the ground they run over, the monument on its own, and the plain block of the old city is folded away', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) }; const { hills } = await import('../src/height.js'), f = FOUNTAINS.find((q) => q.arcs);
  hills.start({ on: true, base: 'http://x/data/map/' }); await hills.around(...f.at); assert.ok(hills.settled(...f.at, 40)); const mid = hills.true(...f.at);
  try { for (const near of [true, false]) { const M = new Mason({ near, low: false }); stoneOf(M, f, false); const P = M.done().attributes.position.array, was = P.slice(); bed(P, f); let off = 0, bare = 0; for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i], P[i + 1]); if (d < 9) { assert.equal(P[i + 2], was[i + 2]); continue; } const g = hills.true(f.at[0] + P[i], f.at[1] + P[i + 1]) - mid; off = Math.max(off, Math.abs(P[i + 2] - was[i + 2] - g)); bare = Math.max(bare, Math.abs(g)); } assert.ok(off < 0.12, `${off.toFixed(2)} m over the ground`); assert.ok(bare > 0.5, 'without it the test would see nothing'); } } finally { hills.start({ on: false }); }
  const R = foldOf(f); for (const [x, y] of [[0, 0], [6, 3], [-5, -5]]) { let on = false; for (let a = 0, n = 12, b = 11; a < n; b = a++) if (R[a * 2 + 1] > f.at[1] + y !== R[b * 2 + 1] > f.at[1] + y && f.at[0] + x < ((R[b * 2] - R[a * 2]) * (f.at[1] + y - R[a * 2 + 1])) / (R[b * 2 + 1] - R[a * 2 + 1]) + R[a * 2]) on = !on; assert.ok(on, `${x}, ${y}`); }
});
test('no house of the official records stands on a fountain', async () => {
  const { readFileSync } = await import('node:fs'), { gunzipSync } = await import('node:zlib'), { PMTiles } = await import('pmtiles'), S = await import('../src/walk/city/solids.js'), T = await import('../src/walk/tile.js'), { OWN } = await import('../src/walk/city/chunk.js');
  const d = readFileSync(new URL('../public/data/map/solids-m.pmtiles', import.meta.url)), file = new PMTiles({ getKey: () => 'm', getBytes: async (o, l) => ({ data: d.buffer.slice(d.byteOffset + o, d.byteOffset + o + l) }) }); let n = 0;
  for (const f of FOUNTAINS) { const [i, j] = T.chunkAt(...f.at), tx = Math.floor(i / 8), ty = T.N - 1 - Math.floor(j / 8), r = await file.getZxy(15, tx, ty); if (!r) continue; const u = new Uint8Array(r.data), { list } = S.readSolids(u[0] === 31 ? gunzipSync(u) : u, T.SIZE), [ox, oy] = T.chunkOrigin(tx * 8, (T.N - 1 - ty) * 8), x = f.at[0] - ox, y = f.at[1] - oy;
    for (const b of list) { const q = b.rings[0]; if (!q) continue; let on = false; for (let a = 0, m = q.length / 2, c = m - 1; a < m; c = a++) if (q[a * 2 + 1] > y !== q[c * 2 + 1] > y && x < ((q[c * 2] - q[a * 2]) * (y - q[a * 2 + 1])) / (q[c * 2 + 1] - q[a * 2 + 1]) + q[a * 2]) on = !on; if (on) { n++; assert.ok(OWN.has(b.bin), `${f.name}: ${b.bin}, ${b.H} m high`); } } }
  assert.ok(n > 0, 'the terrace of Bryant Park is in the records');
});
