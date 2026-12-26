// What one sees from a hill: over the roofs of the streets below, and not through the houses on the crest.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { horizon, behind } = await import('../src/walk/gfx/volume.js');

const N = 288, CELL = 2, row = (from, to, h) => { const top = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = from; i < to; i++) top[j * N + i] = h * 10; return { top, n: N, cell: CELL, hx: -288, hy: -288 }; };
const landed = (m, f) => { const ln = (m.n >> 3) + 2, land = new Float32Array(ln * ln); for (let j = 0; j < ln; j++) for (let i = 0; i < ln; i++) land[j * ln + i] = f(m.hx + i * 8 * m.cell, m.hy + j * 8 * m.cell) - 2; return { ...m, land, ln }; };
test('from a hill the houses in the valley hide nothing that lies behind them as high as the eye', () => {
  const m = row(170, 180, 18), fall = (x) => (x > 20 ? -Math.min(30, (x - 20) * 0.6) : 0); // a row of houses 18 m high, 60 m away
  const flat = horizon(m, 0, 0, 1.7); assert.ok(behind(flat, 260, 0, 9, 10, 10, 9), 'in the flat city the row hides them');
  const H = horizon(landed(m, fall), 0, 0, 1.7 + fall(0)); assert.ok(!behind(H, 260, 0, 9 + fall(260) + 20, 10, 10, 9), 'the row stands 24 m deeper, one looks over it');
});
test('what stands on the crest hides the other side', () => {
  const m = row(170, 180, 18), rise = (x) => (x > 20 ? Math.min(20, (x - 20) * 0.5) : 0), H = horizon(landed(m, rise), 0, 0, 1.7); assert.ok(behind(H, 260, 0, 9 + rise(260), 10, 10, 9)); });
