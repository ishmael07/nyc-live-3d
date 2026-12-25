import test from 'node:test';
import assert from 'node:assert/strict';
import { CAP, PICTURES, createRoom, room, sharpness } from '../src/ultra.js';
import { blank, OUT2 } from '../src/walk/shade.js';
import * as Y from '../src/walk/gfx/rays.js';
import { JOIN } from '../src/walk/gfx/passes.js';

const box = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; }, o });
const walk = (r, c, n, ms = 16.7, on = true, eased = false) => { for (let i = 0; i < n; i++) r.frame((c.t += ms), on, eased); };

test('three pictures, each with a line in plain words; Ultra has at least 1440 lines of points and at most two a point', () => {
  assert.deepEqual(PICTURES.map((p) => p[0]), ['low', 'high', 'ultra']); for (const [, name, line] of PICTURES) assert.ok(name.length < 8 && line.length > 20 && line.length < 90, line);
  assert.equal(sharpness('low', 3, 400, 800), 1.75); assert.equal(sharpness('high', 1, 1920, 1080), 1); assert.ok(Math.abs(sharpness('ultra', 1, 1920, 1080) ** 2 * 1920 * 1080 - 2560 * 1440) < 2); assert.equal(sharpness('ultra', 2, 1440, 900), 2); assert.equal(sharpness('ultra', 1, 3840, 2160), 1); assert.equal(sharpness('ultra', 1, 400, 300), 2); assert.ok(CAP.ultra >= 3840 * 2160 && CAP.low < CAP.high);
});
test('Ultra is asked about only when the card was measured to have room, and only once', () => {
  const p = 2.07e6, u = 3.7e6; assert.ok(room({ gpu: 1.5, now: p, then: u })); assert.ok(!room({ gpu: 3, now: p, then: u })); assert.ok(!room({ now: p, then: u, step: 16.7, name: 'NVIDIA GeForce RTX 5090' }), 'a name alone decides nothing'); assert.ok(room({ now: p, then: u, step: 6.9, name: 'Apple M4 Max' }));
  const s = box(), c = { t: 1000 }; let asked = 0, gauged = 0; const make = (gpu) => createRoom({ store: s, gauge: (n) => { if (n) gauged++; return { gpu, points: p }; }, then: () => u, ask: () => asked++ });
  let r = make(9); walk(r, c, 9000); assert.equal(asked, 0); assert.equal(gauged, 1, 'and looks again only after some minutes');
  r = make(1); walk(r, c, 2000); assert.equal(asked, 0, 'not before the city has settled'); walk(r, c, 2000); assert.equal(asked, 1); walk(r, c, 40000); assert.equal(asked, 1); r = make(1); walk(r, c, 9000); assert.equal(asked, 1, 'nor after the page has loaded again');
});
test('who had to step back from Ultra, or draws coarser already, is not asked', () => {
  let asked = 0; const s = box(), c = { t: 0 }, make = () => createRoom({ store: s, gauge: () => ({ gpu: 1, points: 2e6 }), then: () => 3e6, ask: () => asked++ }); walk(make(), c, 9000, 16.7, true, true); walk(make(), c, 9000, 16.7, false); assert.equal(asked, 0); make().never(); walk(make(), c, 9000); assert.equal(asked, 0);
});
test('every program of the solid picture fills all three targets', () => {
  const a = OUT2 + 'void main(){ gl_FragColor=vec4(1.); }', b = blank(a); assert.match(b, /void main\(\)\{\s*#ifdef TWO\s*gC=vec4\(0\.\);\s*#endif/); assert.equal(blank(b), b); assert.equal(blank('void main(){}'), 'void main(){}');
});
test('the passes ask for no more pictures than a card has to have, and the braces fit', () => {
  for (const [k, s] of Object.entries({ ...Y, JOIN })) { if (typeof s !== 'string' || !s.includes('main')) continue; const n = [...s.matchAll(/uniform (?:highp )?sampler\w+ ([^;[]+)(\[(\d)\])?;/g)].filter((m) => !/uCsm|uBlk/.test(m[1])).reduce((q, m) => q + m[1].split(',').length, 0); assert.ok(n <= 14, `${k} ${n}`); const c = s.replace(/\/\/.*$/gm, '').replace(/\/\*[^]*?\*\//g, ''); assert.equal(c.split('{').length, c.split('}').length, k); }
});
test('inside a tube the light is that of its lamps, the mouth has no step, and the eye opens', async () => {
  const { aimIn, depthIn, eyeDepth, lampColour, setTube, TUBE, whiteIn } = await import('../src/walk/gfx/tube.js'), T = { pts: [[0, 0, 0, 0], [100, 0, -6, 100], [200, 50, -8, 212]], w: 7, h: 4.2, every: 6, kelvin: 4000, lux: 100 };
  assert.equal(depthIn(null, 0, 0, 0), -99); assert.equal(depthIn(T, 50, 0, -2), 50); assert.equal(depthIn(T, 50, 9, -2), -99); assert.equal(depthIn(T, 50, 0, 6), -99, 'nor the street above'); assert.equal(eyeDepth(T, { x: 50, y: 0, z: -2 }), 1); assert.ok(eyeDepth(T, { x: 6, y: 0, z: 1 }) < 0.2);
  setTube(T, 5.5e-5, 1); const c = TUBE.uTuC.value; assert.equal(TUBE.uTuK.value.w, 3); assert.ok(Math.abs(0.3 * c.x + 0.6 * c.y + 0.1 * c.z - 0.0055) < 1e-4); setTube(null, 1, 0); assert.equal(TUBE.uTuK.value.w, 0);
  const a = lampColour(2100), b = lampColour(6500); assert.ok(a[0] > 1.2 && a[2] < 0.35 && Math.abs(b[0] - b[2]) < 0.15); const o = { goal: 0.53, lo: 0.3, hi: 64, say: 0.08, room: 1.3 }; aimIn(o, 0); assert.equal(o.hi, 64); aimIn(o, 1); assert.ok(o.hi > 200 && o.say === 0 && o.room > 10); const w = whiteIn(T, 1, { x: 1, y: 1, z: 1 }); assert.ok(w.z > 1.2 && w.x < 1);
});
