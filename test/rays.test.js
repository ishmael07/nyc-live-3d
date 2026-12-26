import test from 'node:test';
import assert from 'node:assert/strict';
import { CAP, PICTURES, createRoom, room, sharpness } from '../src/ultra.js';
import { readFileSync } from 'node:fs';
import { HEAD, OUT2 } from '../src/walk/shade.js';
import { read } from '../src/walk/gfx/volume.js';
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
test('every program of the solid picture fills all three targets, also one that says nothing', () => {
  assert.match(OUT2, /#ifndef OUT2_OFF[^]*location=2\) out highp vec4 gC;\n#define main\(\) main1\(\); void\/\*\*\/main\(\)\{ gC=vec4\(0\.\); main1\(\); \} void main1\(\)\n#endif/); assert.ok(!/void\s+main\s*\(/.test(OUT2), 'who puts lines at the start of main must not find this one');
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
test('the panorama stands in the street it was taken in: which way its walls lie, how far off and how high', async () => {
  const { streetBox } = await import('../src/walk/gfx/daylight.js'), n = 720, up = new Float32Array(n), off = new Float32Array(n), S = { set(...v) { this.v = v; } }, H = { set(...v) { this.v = v; } }, dir = 0.5; // walls 6 m to the left and 12 m to the right, 20 and 30 m high
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * Math.PI, c = Math.cos(a - dir); const d = c > 0 ? 6 / c : 12 / -c; if (d < 200) { off[i] = d; up[i] = (c > 0 ? 17.4 : 27.4) / d; } else { off[i] = 1e9; up[i] = 0; } }
  streetBox(up, off, 2.6, S, H); const [x, y, a, b] = S.v, s = Math.abs(Math.atan2(y, x) - dir) < 0.1; assert.ok(s || Math.abs(Math.atan2(-y, -x) - dir) < 0.1, `${S.v}`); const near = s ? a : b, far = s ? b : a; assert.ok(Math.abs(near - 6) < 0.5 && Math.abs(far - 12) < 0.8, `${near} ${far}`); assert.ok(Math.abs(H.v[s ? 0 : 1] - 20) < 1 && Math.abs(H.v[s ? 1 : 0] - 30) < 1.5, `${H.v}`);
  up.fill(0); off.fill(1e9); streetBox(up, off, 2.6, S, H); assert.equal(S.v[2], 0, 'no street in a field');
});

test('the houses give main a name of their own: the macro of the third output is out of their way first', () => {
  const s = readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'); assert.match(HEAD, /^\s*#ifdef PLY[^\n]*\n#undef main\n#endif/); assert.match(s, /#define main surface/); assert.ok(s.indexOf('OUT2 +') < s.indexOf('SUN + PLIES'), 'HEAD comes between OUT2 and their define');
});

test('between a red wall in the sun and a blue sky a wall in the shade gets its true colour, though the green is kept from above only', () => {
  const V = new Float32Array(16), put = (d, L) => { const [x, y, z] = d, Y0 = 0.3 * L[0] + 0.59 * L[1] + 0.11 * L[2], w = L[0] - L[2], g = L[1] - 0.5 * (L[0] + L[2]), s = [0.25, 0.5 * x, 0.5 * y, 0.5 * z], q = [0.785398 * 0.315392 ** 2 * (3 * z * z - 1), 0.785398 * 0.546274 ** 2 * (x * x - y * y), 0.785398 * 1.092548 ** 2 * x * y];
    for (let i = 0; i < 4; i++) { V[i] += Y0 * s[i]; V[4 + i] += w * s[i]; } for (let i = 0; i < 3; i++) { V[8 + i] += Y0 * q[i]; V[12 + i] += w * q[i]; } V[11] += g * s[0]; V[15] += g * s[3]; };
  const red = [1.2, 0.4, 0.22], sky = [0.3, 0.42, 0.8], on = (d, n) => { const [x, y, z] = d, [a, b, c] = n; return 0.25 + 0.5 * (x * a + y * b + z * c) + 0.785398 * (0.315392 ** 2 * (3 * z * z - 1) * (3 * c * c - 1) + 0.546274 ** 2 * (x * x - y * y) * (a * a - b * b) + 1.092548 ** 2 * x * y * a * b); };
  const A = [0, 0.9, 0.43589], B = [0, 0.2, 0.9798]; put(A, red); put(B, sky);
  for (const n of [[0, 1, 0], [0, 0, 1], [0.6, 0.8, 0]]) { const a = on(A, n), b = on(B, n), got = read(V, 0, ...n); got.forEach((v, c) => { const t = a * red[c] + b * sky[c]; assert.ok(Math.abs(v - t) < 0.02 * t, `${n} ${c}: ${v} ${t}`); }); }
});

test('a mirror image takes away exactly the panorama that the surface showed: the same sheen, and what things close by had taken from it', () => {
  const lit = HEAD.slice(HEAD.indexOf('void lit(')); assert.ok(!lit.includes('uSheen') && !JOIN.includes('uSheen'), 'held back on one side only, bright sky stays in every dark mirror image'); assert.match(lit, /gC=vec4\(sqrt\(clamp\(dif,0\.,1\.\)\),\.48\*gCov\)/); assert.match(JOIN, /\(1\.-2\.\*pm\.a\)/); assert.match(JOIN, /s\.rgb-=m\*kept/);
});
test('light spreads between neighbours of the grid only in the open', async () => {
  const { createSolver, N, PARTS, LV } = await import('../src/walk/gfx/volume.js'), S = createSolver(), o = { key: 'a', sun: [0.3, 0.7, 0.65], sunE: [3, 2.7, 2.2], skyE: [0.6, 0.8, 1.2], skyL: () => [0.2, 0.26, 0.38] }, H = [{ x0: -120, y0: 9, x1: 120, y1: 23, base: 0, top: 20, col: [0.4, 0.15, 0.1], rings: [Float64Array.from([-120, 9, 120, 9, 120, 23, -120, 23])], pane: 0, shop: false }, { x0: -120, y0: -23, x1: 120, y1: -9, base: 0, top: 18, col: [0.45, 0.4, 0.33], rings: [Float64Array.from([-120, -23, 120, -23, 120, -9, -120, -9])], pane: 0, shop: false }];
  await S.solve(0, 0, o, (x0, y0, x1, y1) => H.filter((b) => b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1)); const at = (x, y, k) => S.data[(((PARTS * LV + k) * N + (y - S.fine.J)) * N + (x - S.fine.I)) * 4], row = []; for (let x = -12; x < 12; x++) row.push(at(x, 8, 1));
  const bend = Math.max(...row.slice(1, -1).map((v, i) => Math.abs(v - (row[i] + row[i + 2]) / 2))); assert.ok(row.every((v) => v > 0.05) && bend < 0.001, `stripes along the wall: ${bend}`); // it was 0.007 of 0.29
});
