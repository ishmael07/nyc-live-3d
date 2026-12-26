// The courts of the parks lie level on the hills: nobody plays tennis on a ramp.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PMTiles } from 'pmtiles';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const { toLocal } = await import('../src/geo.js'), { hills, CELL, CELLS, OFFSET } = await import('../src/height.js'), { join } = await import('../src/walk/climb/earth.js'), { readFacts } = await import('../src/walk/facts.js');
const SIZE = CELL * CELLS, root = new URL('../public/data/map/', import.meta.url), disk = (f) => { const d = fs.openSync(new URL(f, root), 'r'); return new PMTiles({ getKey: () => f, getBytes: async (o, l) => { const b = Buffer.alloc(l), k = fs.readSync(d, b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + k) }; } }); };
hills.start({ on: true, files: { 'height.pmtiles': disk('height.pmtiles') }, far: fs.readFileSync(new URL('height-far.bin', root)) }); join(); const facts = disk('facts.pmtiles');
test('courts lie level', async (t) => {
  const seen = new Set(), D = []; for (const [lng, lat] of [[-73.945, 40.83], [-73.94, 40.85], [-73.925, 40.865], [-73.93, 40.84], [-73.91, 40.845], [-73.99, 40.665]]) { const p = toLocal(lng, lat), X0 = Math.floor((p[0] + OFFSET[0]) / SIZE), Y0 = Math.floor((p[1] + OFFSET[1]) / SIZE); await hills.around(...p, 1300);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = X0 + i, Y = Y0 + j; if (seen.has(`${X},${Y}`)) continue; seen.add(`${X},${Y}`); const r = await facts.getZxy(15, X, 32767 - Y); if (!r) continue; const q = readFacts(new Uint8Array(r.data)).s || [];
      for (let k = 0; k + 6 < q.length; k += 7) { const x = X * SIZE - OFFSET[0] + q[k] / 10, y = Y * SIZE - OFFSET[1] + q[k + 1] / 10, a = (q[k + 2] / 1800) * Math.PI, c = Math.cos(a), s = Math.sin(a), H = []; for (let u = -0.95; u < 1; u += 0.19) for (let v = -0.95; v < 1; v += 0.19) { const l = (u * q[k + 3]) / 20, w = (v * q[k + 4]) / 20; H.push(hills.land(x + l * c - w * s, y + l * s + w * c)); } H.sort((a, b) => a - b); D.push(H[(H.length * 0.92) | 0] - H[(H.length * 0.08) | 0]); } } }
  D.sort((a, b) => a - b); const bad = D.filter((d) => d > 0.5).length; t.diagnostic(`${D.length} courts: half of them drop less than ${D[D.length >> 1].toFixed(2)} m, 90 % less than ${D[(D.length * 0.9) | 0].toFixed(2)}, ${bad} more than 0.5`); assert.ok(D.length > 200); assert.ok(bad < D.length * 0.14, `${bad} of ${D.length} drop more than half a metre`);
});
