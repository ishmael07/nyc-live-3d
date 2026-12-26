// The ground one sees is the ground one stands on: every triangle of a block, lifted at its corners as the shader does it, against hills.h.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles } from 'pmtiles';
const { toLocal } = await import('../src/geo.js'), { hills } = await import('../src/height.js'), { readSurvey } = await import('../src/walk/survey.js'), { decodeTile, CS, CH, chunkAt, chunkOrigin, chunkTile } = await import('../src/walk/tile.js'), { tileField, dress, chunkMesh } = await import('../src/walk/build.js'), { works } = await import('../src/walk/ground/pieces.js'), { layOut, layOver } = await import('../src/walk/ground/lay.js'), { K } = await import('../src/walk/ground/kinds.js'), { KERBS } = await import('../src/walk/ground/where.js'), { onCells, overCells } = await import('../src/walk/hillcut.js');
const root = new URL('../public/data/map/', import.meta.url), disk = (f) => { const d = fs.openSync(new URL(f, root), 'r'); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => { const b = Buffer.alloc(l), k = fs.readSync(d, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }); };
const maps = disk('basemap.pmtiles'), survey = disk('streets.pmtiles'), dice = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
hills.start({ on: true, files: { 'height.pmtiles': disk('height.pmtiles') }, far: fs.readFileSync(new URL('height-far.bin', root)) });
const known = new Map(); async function block(lng, lat) {
  const [x, y] = toLocal(lng, lat); await hills.around(x, y, 700); const [i, j] = chunkAt(x, y), [ox, oy] = chunkOrigin(i, j), [tx, ty] = chunkTile(i, j), cx = i % CH, cy = j % CH; let T = known.get(`${tx},${ty}`); if (!T) { const t = decodeTile(new Uint8Array((await maps.getZxy(15, tx, ty)).data), tx, ty), sv = readSurvey(new Uint8Array((await survey.getZxy(15, tx, ty)).data)), F = tileField(t, sv); T = { F, W: works(t, F, dress(t, F, () => false), { low: false }) }; known.set(`${tx},${ty}`, T); }
  const W = T.W.get(cy * CH + cx); return { ox, oy, flat: layOut(chunkMesh(T.F, cx, cy), W, cx * CS, cy * CS, () => KERBS.granite), over: layOver(W, cx * CS, cy * CS) };
}
/** Largest gap between drawn and true ground, and how much area the triangles cover, by looking from above. */
function gap(m, from, to, ox, oy) {
  const r = dice(5), P = m.pos, I = m.idx; let worst = 0, area = 0, down = 0; for (let k = from; k < to; k += 3) { const [a, b, c] = [I[k], I[k + 1], I[k + 2]].map((v) => [P[v * 3], P[v * 3 + 1], hills.h(P[v * 3] + ox, P[v * 3 + 1] + oy)]), s = ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; area += s; if (s < -1e-3) down++; for (let q = 0; q < 6; q++) { let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v; worst = Math.max(worst, Math.abs(a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v - hills.h(x + ox, y + oy))); } }
  return { worst, area, down };
}
test('the ground of a block lies on the hills everywhere, not only at its corners', async (t) => {
  for (const [name, lng, lat] of [['Fort Tryon Park', -73.9318, 40.8634], ['West 215th Street', -73.9168, 40.87], ['Broadway at 125th Street', -73.9585, 40.816], ['Highbridge', -73.9274, 40.8417], ['Bay Ridge', -74.032, 40.628], ['West 187th Street', -73.9364, 40.8547], ['West 116th Street', -73.95, 40.81]]) {
    const { ox, oy, flat, over } = await block(lng, lat), t0 = performance.now(), m = onCells(flat), ms = performance.now() - t0, a = gap(flat, flat.cuts[3], flat.cuts[3] + flat.cuts[4], ox, oy), b = gap(m, m.cuts[3], m.cuts[3] + m.cuts[4], ox, oy); assert.ok(b.worst < 0.004 /* pieces under 15 cm, such as the ends of kerb stones, are not cut */, `${name}: ${b.worst}`); assert.ok(Math.abs(a.area - b.area) < 0.05, `${name}: ${a.area} m2 became ${b.area}, there is a hole`); assert.ok(b.down <= a.down, `${name}: ${b.down} pieces look down, ${a.down} before`);
    const n = m.pos.length / 3, [far, mid, near, start, count] = m.cuts; assert.ok(start + count === far && far <= mid && mid <= near && near === m.idx.length); for (const [k, s] of [['nor', 4], ['kind', 1], ['loc', 2], ['tag', 4], ['ext', 4]]) assert.equal(m[k].length, n * s, k); for (const v of m.idx) assert.ok(v < n); for (const v of m.pos) assert.ok(Number.isFinite(v));
    for (let k = 0; k < m.idx.length; k += 3) { const [p, q, r] = [m.idx[k], m.idx[k + 1], m.idx[k + 2]]; assert.ok(m.kind[p] === m.kind[q] && m.kind[p] === m.kind[r]); for (let e = 0; e < 4; e++) assert.ok(m.tag[p * 4 + e] === m.tag[q * 4 + e] || m.kind[p] < K.patch, 'a piece keeps what is written on it'); }
    let last = 999; for (let k = 0; k < start; k += 3) { const v = m.tag[m.idx[k] * 4]; assert.ok(v <= last); last = v; } // what lies on top still comes first
    assert.ok(m.idx.length / 3 < 11000, `${m.idx.length / 3} triangles`); if (over) { const o = overCells(over), g = gap(o, 0, o.idx.length, ox, oy); assert.ok(g.worst < 0.12, `${name}: over ${g.worst}`); }
    t.diagnostic(`${name}: ${a.worst.toFixed(2)} m off before, ${(b.worst * 1000).toFixed(1)} mm now; ${flat.idx.length / 3} triangles became ${m.idx.length / 3}, ${flat.pos.length / 3} corners ${n}; ${ms.toFixed(0)} ms`);
  }
});
test('the water of a pool lies on the hills without a slit: its rows are of unequal length, and each ran straight through the ground', async (t) => {
  const { waterCells } = await import('../src/walk/hillcut.js'), [x, y] = toLocal(-73.98189, 40.76793); await hills.around(x, y, 700); const [i, j] = chunkAt(x, y), [ox, oy] = chunkOrigin(i, j); await block(-73.98189, 40.76793); const { F } = known.get(`${chunkTile(i, j).join(',')}`), flat = chunkMesh(F, i % CH, j % CH).pond; assert.ok(flat?.idx.length > 30, 'the pools of Columbus Circle');
  const m = waterCells(flat), a = gap(flat, 0, flat.idx.length, ox, oy), b = gap(m, 0, m.idx.length, ox, oy); assert.ok(b.worst < 0.004, `${b.worst} m off the ground`); assert.ok(Math.abs(a.area - b.area) < 0.05, `${a.area} m2 became ${b.area}`); assert.ok(m.idx.length < flat.idx.length * 8); t.diagnostic(`${a.worst.toFixed(3)} m off before, ${(b.worst * 1000).toFixed(1)} mm now; ${flat.idx.length / 3} triangles became ${m.idx.length / 3}`);
});
