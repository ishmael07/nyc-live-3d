// Fountains: when they run, where their water lands, how big their stone is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { dayOf } from '../src/year.js';

registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } }); // Vite reads .json as a module, node does not
const { FOUNTAINS, jetsOf, flight, runs, stoneOf } = await import('../src/walk/fountains.js'), { Mason } = await import('../src/walk/icons/kit.js');

test('the fountains run from April to October and stand still in the cold', () => {
  for (const [m, d, on] of [[0, 25, false], [2, 20, false], [3, 18, true], [6, 15, true], [9, 30, true], [10, 5, false], [11, 26, false]]) assert.equal(runs(dayOf(m, d)), on, `${m + 1}/${d}`);
});
test('every jet comes down inside its own basin, and none is longer than the buffer', () => {
  for (const f of FOUNTAINS) for (const few of [false, true]) { const J = jetsOf(f, few); assert.ok(J.length && J.length / 8 <= 64, `${f.name}: ${J.length / 8}`); for (let i = 0; i < J.length; i += 8) { const [x, y, z, , vx, vy, vz, w] = J.slice(i, i + 8), t = flight(vz, z + 0.28), d = Math.hypot(x + vx * t - f.at[0], y + vy * t - f.at[1]); assert.ok(d < f.r - 0.6, `${f.name}: ${d.toFixed(2)} of ${f.r}`); assert.ok(z + vz * vz / 19.62 < 7 && w < 0.3); } }
});
test('the stone covers the bank of the basin and stays small', () => {
  for (const f of FOUNTAINS) for (const near of [true, false]) { const M = new Mason({ near, low: false }); stoneOf(M, f, true); let r = 0; for (let i = 0; i < M.p.length; i += 3) r = Math.max(r, Math.hypot(M.p[i], M.p[i + 1])); assert.ok(r > f.r + 0.2 && r < f.r + 0.7, f.name); assert.ok(M.p.every(Number.isFinite)); assert.ok(M.tris < (near ? 9000 : 900), `${f.name}: ${M.tris}`); }
});
