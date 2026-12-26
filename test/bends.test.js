// Round a bend nothing goes faster than its wheels turn: the outer lanes are longer than the line in the middle of the street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
import { Buses } from '../src/live/buses.js';

test('on the ramps and bends at City Hall no car covers more ground than it drives', async () => {
  let seed = 5; const random = Math.random, now = Date.now; Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; Date.now = () => 1.8e12;
  try {
    const W = await city(-74.0050, 40.7113); W.clock(14); const S = new Map(), bad = []; let n = 0;
    W.run(60, () => { for (const c of W.traffic.cars) { const o = S.get(c); if (o) { const m = Math.hypot(c.x - o.x, c.y - o.y), v = Math.max(o.v, c.v) / 60; if (v > 0.02) n++; if (m > v * 1.2 + 0.05) bad.push(`${m.toFixed(2)} m instead of ${v.toFixed(2)} at ${c.x.toFixed(0)},${c.y.toFixed(0)}`); o.x = c.x; o.y = c.y; o.v = c.v; } else S.set(c, { x: c.x, y: c.y, v: c.v }); } });
    assert.ok(n > 5000, `${n} steps seen`); assert.ok(bad.length < n / 5000, `${bad.length} of ${n}: ${bad.slice(0, 6).join('; ')}`);
  } finally { Math.random = random; Date.now = now; }
});

test('a bus on the outside of a bend, and one whose lane moves, go no faster than they drive', () => {
  const f = [], len = [0]; for (let i = 0; i <= 40; i++) f.push(i * 5, 0); for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; f.push(200 + 9 * Math.sin(a), -9 + 9 * Math.cos(a)); } for (let i = 1; i <= 40; i++) f.push(209, -9 - i * 5); for (let i = 2; i < f.length; i += 2) len.push(len.at(-1) + Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]));
  const lane = new Float32Array(Math.ceil(len.at(-1) / 25) + 1).fill(-6); lane[3] = 6; const s = { lane, d: 0, h: '', s: [], f, len, near: [] }, B = new Buses({ routes: {}, order: [], stops: [] }, 'http://x/'); B.shapes.set('M1', { list: [s] });
  const b = { id: 'a', route: 'M1', x: 5, y: 0, fx: 5, fy: 0, vx: 9, vy: 0, h: 0, hr: 0, ft: 0, speed: 9, fresh: true, lost: 0, on: false, shown: false, ox: 0, oy: 0, dwell: 0, nx: null, sd: null, sh: null, ss: null, vis: undefined }; B.map.set('a', b); let far = 0, x = null, y = 0, t = 1000; b.ft = t;
  for (let i = 0; i < 60 * 60; i++) { t += 1 / 60; if (i % 1800 === 0) { b.ft = t; if (i) { const q = B.at(s, b.sd + 20, [0, 0]); b.fx = q[0]; b.fy = q[1]; b.fresh = true; } } B.step(b, t, 1 / 60, true); if (x != null) { const m = Math.hypot(b.x - x, b.y - y), v = (b.vis || 0) / 60; far = Math.max(far, m - v * 1.2); } x = b.x; y = b.y; }
  assert.ok(b.sd > 200, `it got on: ${b.sd}`); assert.ok(far < 0.02, `it moved ${far.toFixed(2)} m more than it drove in one picture`);
});
