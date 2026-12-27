// The light map of the street: a lamp lights a round patch, a wall of screens lights the whole width of the street in front of it and nothing behind, and it is marked as screen light.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLamps, pool, share, cobra, fall, front, facing, frontOf, fit, shopTone, mood, awake, lightBox, entranceLights, PANE, SHOP, sensor, EYES, GLSL_SENSOR, sodium, SODIUM } from '../src/walk/lamps.js';
import { NIGHT, LAMPS } from '../src/walk/gfx/lamplight.js';
import { W, HEAD, OUT2, once } from '../src/walk/shade.js';

const read = (L, x, y) => { const t = W.uLamp.value, b = W.uLampB.value, n = t.image.width, i = Math.floor((x - b.x) * b.z * n), j = Math.floor((y - b.y) * b.z * n), q = (j * n + i) * 4; return [0, 1, 2, 3].map((c) => THREE.DataUtils.fromHalfFloat(t.image.data[q + c])); };
const settle = (L) => { for (let i = 0; i < 400; i++) L.update(0, 0, 1); };

test('a lamp lights its surroundings and is not screen light', () => {
  const L = createLamps({ low: true }); L.add('a', [[0, 0, 20, 3, 2.6, 2, 0, 0]]); settle(L); const near = read(L, 1, 1), out = read(L, 25, 0); assert.ok(near[0] > 2, `${near}`); assert.equal(out[0], 0); assert.equal(near[3], 0); L.dispose();
});
test('a wall of screens lights the street in front of it, far and softly, in its own colour', () => {
  const L = createLamps({ low: false }); L.add('b', [[0, 0, 46, 0.5, 0.2, 3, 1, 0, 8]]); settle(L); const a = read(L, 10, 0), side = read(L, 10, 7), far = read(L, 30, 0), behind = read(L, -8, 0), off = read(L, 60, 0);
  assert.ok(a[2] > 1, `${a}`); assert.ok(a[2] > 5 * a[0], 'blue stays blue'); assert.ok(side[2] > a[2] * 0.9, 'as bright all along the wall'); assert.ok(far[2] > a[2] * 0.08 && far[2] < a[2], 'it reaches over the street'); assert.equal(behind[2], 0); assert.equal(off[2], 0); assert.ok(a[3] > 0.95, 'marked as light of a screen'); L.dispose();
});
test('screen light and lamp light mix', () => { const L = createLamps({ low: true }); L.add('a', [[8, 0, 20, 3, 3, 3, 0, 0]]); L.add('b', [[0, 0, 46, 1, 1, 1, 1, 0, 6]]); settle(L); const m = read(L, 9, 0); assert.ok(m[3] > 0.05 && m[3] < 0.8, `${m}`); L.drop('a'); settle(L); assert.ok(read(L, 9, 0)[3] > 0.95); L.dispose(); });
test('street lamps make pools with darkness between them, longer along the road than across it', () => {
  const at = (m) => pool(m / 20); assert.ok(at(3) > 0.95 && at(5) > 0.8, 'bright under the lamp'); assert.ok(Math.abs(at(8) - 0.5) < 0.05, 'half at 8 m'); assert.ok(at(14) < 0.1 && at(17) < 0.03, 'dark further out'); assert.equal(pool(1.1), 0);
  const l = [0, 0, 20, 1, 1, 1, 0, 0, 0, 8.9, 0, 1]; assert.ok(share(l, 0, 9) > share(l, 9, 0) * 1.25, 'the road runs north'); const row = (x) => [0, 1, 2].reduce((s, i) => s + share([i * 34, 0, 20, 1, 1, 1, 0, 0], x, 0), 0); assert.ok(row(17) < row(34) * 0.12, `between two lamps ${row(17).toFixed(3)}`);
});
test('the strongest lights near by are handed out one by one, at most two walls of screens, and they come and go softly', () => {
  const L = createLamps({ low: false }), lamp = (x, y) => [x, y, 20, 4, 3.8, 3, 0, 0, 0, 8.9, 1, 0]; L.add('a', [lamp(5, 0), lamp(30, 0), lamp(-28, 3), lamp(300, 0), [2, 2, 5, 9, 9, 9, 0, 0]]); L.add('b', [20, 24, 28].map((x) => [x, 9, 46, 6, 6, 6, 0, -1, 8]));
  L.update(0, 0, 1); const n = W.uLn.value, use = L.slots.filter((s) => s.l); assert.ok(n > 1 && n <= 4); assert.ok(use.filter((s) => s.l[8]).length <= 2, 'not only screens'); assert.ok(use.some((s) => s.l[0] === 5), 'the lamp overhead'); assert.ok(use.every((s) => s.l[2] > 11 && Math.hypot(s.l[0], s.l[1]) < 45), 'no small light, none far away');
  const i = L.slots.findIndex((s) => s.l?.[0] === 5); assert.ok(W.uLc.value[i].w < 1, 'it fades in'); assert.ok(Math.abs(W.uLs.value[i].z - 8.9) < 1e-6); L.update(0, 0, 0); assert.equal(W.uLn.value, 0); L.dispose();
  const P = createLamps({ low: true }); P.add('a', [lamp(5, 0), lamp(9, 0)]); P.update(0, 0, 1); assert.equal(P.slots.length, 1); P.dispose();
});
const LUX = 4 * 1.5, Y = (l) => l[3] * 0.34 + l[4] * 0.52 + l[5] * 0.14; // 1 is 4 lux; at night the lamps run with 1.5
const cobraAt = (x, y) => [x, y - Math.sign(y) * 2.2, 20, 4.1, 3.85, 3.3, 0, 0, 0, 8.9, Math.sign(y), 0]; // a pole beside a road along x, its arm over the road
test('lamps of an avenue and of a street of homes as they are measured: 15 to 30 lux below, 3 to 6 between two of them, little behind the pole', () => {
  for (const [shops, lo, hi] of [[true, 22, 30], [false, 15, 21]]) {
    const L = createLamps({ low: true }), P = [cobraAt(0, 6), cobraAt(38, 6)]; L.add('p', P); if (shops) L.add('s', [frontOf({ x: 0, y: 11, tx: 1, ty: 0, w: 12, h: 4, seed: 0.4 }), frontOf({ x: 20, y: 11, tx: 1, ty: 0, w: 12, h: 4, seed: 0.4 })]); for (let i = 0; i < 400; i++) L.update(0, 0, 1); const S = L.slots[0].l, c = [S[3] / S[4], S[5] / S[4]];
    const A = Y(S) * LUX, between = 2 * share(S, 19, S[1]) * A; assert.ok(A > lo && A < hi, `${A.toFixed(1)} lux below`); assert.ok(between > 2.4 && between < 6.5, `${between.toFixed(1)} lux between`); assert.ok(shops ? c[0] < 1.15 && c[1] > 0.8 : c[0] > 1.27 && c[1] < 0.65, `colour ${c}`); assert.equal(P[0][3], 4.1, 'the list of the others stays as it was'); L.dispose();
  }
  assert.ok(cobra(1.2, 0) > 1.5, 'the wing along the road'); assert.ok(cobra(0, -1) < 0.45 * cobra(0, 1), 'little into the houses'); assert.ok(cobra(4.5, 0) < 0.1, 'no light above 75 degrees');
});
test('a shop window is a long low area of light: the closed form meets the exact integral, bright before it and gone after eight metres', () => {
  const exact = (f, s, w, up) => { let e = 0; const n = 200, m = 40, [a, b] = PANE; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const y = -w + (2 * w * (i + 0.5)) / n - s, z = a + ((b - a) * (j + 0.5)) / m - (up ? 0 : 1.2), d2 = f * f + y * y + z * z; e += ((up ? z : f) * f) / (d2 * d2); } return (e * ((2 * w) / n)) * ((b - a) / m); };
  for (const w of [1, 2.5, 6]) for (const f of [1, 2, 4, 8]) for (const s of [0, w * 0.8]) { const a = front(f, s, w), b = exact(f, s, w, true); assert.ok(Math.abs(a / b - 1) < (f < 8 ? 0.16 : 0.4), `${f} m before, ${s} m beside, half width ${w}: ${a.toFixed(3)} against ${b.toFixed(3)}`); } assert.ok(Math.abs(facing(2, 0, 2.5) / exact(2, 0, 2.5, false) - 1) < 0.15); assert.ok(facing(2, 0, 2.5) > 2.2 * front(2, 0, 2.5), 'who faces it gets most');
  const l = frontOf({ x: 0, y: 0, tx: 1, ty: 0, w: 6, h: 3.6, seed: 0.3 }), lux = (d) => share(l, 0, -d) * Y(l) * LUX; assert.ok(lux(1) > 35 && lux(1) < 100, `${lux(1).toFixed(0)} lux at 1 m`); assert.ok(lux(8) < 4 && lux(8) > 0.5); assert.equal(lux(12.5), 0); assert.equal(share(l, 0, 1), 0, 'nothing behind the wall'); const F = fall(l, 0, -2); assert.ok(F[2] > 0 && Math.abs(F[1]) < 1e-6, 'and it comes from the wall');
});
test('points in a row of one shop become one pane, two shops stay two, lanterns of a park hang on their post', () => {
  const p = (x, t) => [x, 0.3, 9, 2.7 + t, 2.2, 1.6, 0, 1], L = fit([p(2.5, 0.2), p(7.5, 0.2), p(12.5, 0.2), p(18, 0.7), [40, 0, 5, 1, 1, 1, 0, 0]]); assert.equal(L.length, 3); assert.ok(Math.abs(L[0][0] - 7.5) < 1e-6 && Math.abs(L[0][12] - 7.25) < 0.01 && Math.abs(L[0][1]) < 1e-6, `${L[0]}`); assert.equal(L[1][0], 18); assert.equal(L[2][2], 5);
  const l = fit([[0.5, 0, 13, 3, 2.4, 1.4, 0, 0, 0, 6.6, 0, 1]])[0]; assert.ok(Math.abs(l[0]) < 1e-9 && l[9] === 3.35 && !l[10] && !l[11]);
  const T = Array.from({ length: 300 }, (_, i) => shopTone(i / 300)), warm = T.filter((c) => c[0] / c[1] > 1.15).length; assert.ok(warm > 100 && warm < 200, `${warm} of 300 shops are warm`); assert.ok(T.every((c) => c[1] >= 0.55 && c[1] <= 1.45)); assert.ok(T.some((c) => c[2] / c[1] > 0.95)); for (let i = 0; i < 20; i++) { const [bar, cafe, pharmacy] = [6, 4, 10].map((k) => shopTone(i / 20, k)); assert.ok(cafe[0] / cafe[1] > pharmacy[0] / pharmacy[1] + 0.2 && cafe[1] < pharmacy[1] && bar[1] < cafe[1], 'a cafe is warmer than a pharmacy and less bright, a bar is dim'); }
});
test('the nearest shop fronts are handed out as areas of their own, softly, and the picture holds them all', () => {
  for (const low of [false, true]) { const L = createLamps({ low }), real = performance.now; let t = real.call(performance); L.add('s', [0, 9, 18, 27, 36, 120].map((x) => frontOf({ x, y: 6, tx: 1, ty: 0, w: 7, h: 4, seed: 0.3 }))); performance.now = () => t; try { L.update(4, 3, 1); const k = NIGHT.uFc.value[0].w; for (let i = 0; i < 300; i++) { t += 16; L.update(4, 3, 1); } assert.ok(k < 0.6 && NIGHT.uFc.value[0].w === 1, 'comes in softly'); } finally { performance.now = real; }
    const n = NIGHT.uFrN.value.x; assert.equal(n, L.fronts.length); const X = NIGHT.uFr.value.slice(0, n).map((v) => v.x).sort((a, b) => a - b); assert.ok(X[0] === 0 && X.every((x) => x < 60), `${X}`); assert.ok(read(L, 27, 4)[0] > 2, 'also those that are not near'); L.dispose(); assert.equal(NIGHT.uFrN.value.x, 0); }
});
test('the shaders draw with the same numbers as the picture', () => { for (const k of ['.3*', '7.3', '3.4:2.6', '.1296', '1.15*r', '14.', '1.5306', '2.5-q/57.6', '1.6*inversesqrt(q+2.56)', '.8*(q+1.)']) assert.ok(LAMPS.includes(k), k); assert.equal((LAMPS.match(/texture2D\(/g) || []).length, 1, 'one place that reads the picture'); assert.ok(SHOP > 5); });
test('a wall of screens shines in the colours it shows at that moment, and in its mean over time', () => {
  const l = [0, 0, 46, 3, 3, 3, 1, 0, 8]; l.pics = [[60, 0.31, { r: 1, g: 0.1, b: 0.1 }, { r: 0.1, g: 0.2, b: 1 }]]; const red = [], sum = [0, 0, 0]; let jump = 0, was = null; for (let i = 0; i < 6000; i++) { const m = mood(l, i / 30); red.push(m[0] / m[2]); for (let c = 0; c < 3; c++) sum[c] += m[c] / 6000; if (was) jump = Math.max(jump, Math.abs(m[0] - was)); was = m[0]; }
  assert.ok(Math.max(...red) > 2.5 && Math.min(...red) < 0.5, 'now red, now blue'); assert.ok(sum.every((v) => Math.abs(v - 1) < 0.12), `${sum}`); assert.ok(jump < 0.12, 'one picture melts into the other');
});
test('who is awake: homes fill in the evening and empty after midnight, offices the other way round', () => {
  const [h22, o22] = awake(22), [h3, o3] = awake(3), [h18, o18] = awake(18); assert.ok(h22 > 0.85 && h3 < 0.2 && h18 > 0.8); assert.ok(o18 === 1 && o22 < 0.55 && o3 < 0.25); let was = awake(0); for (let h = 0; h <= 48; h += 0.05) { const a = awake(h); assert.ok(a.every((v, i) => v > 0.1 && v <= 1 && Math.abs(v - was[i]) < 0.03), `${h} ${a}`); was = a; } assert.deepEqual(awake(24), awake(0));
});
test('kiosks light the sidewalk on both sides, a theatre its whole entrance, and light comes out of the stairs of the subway', () => {
  const lux = (L, x, y) => L.reduce((s, l) => s + share(l, x, y) * Y(l) * LUX, 0), K = lightBox(0, 0, Math.PI / 2); assert.equal(K.length, 2); assert.ok(Math.abs(lux(K, 0, 1.2) - lux(K, 0, -1.2)) < 0.01, 'both sides alike'); assert.ok(lux(K, 0, 1.2) > 8 && lux(K, 0, 1.2) < 40, `${lux(K, 0, 1.2).toFixed(0)} lux 1.2 m before it`); assert.ok(lux(K, 0, 6) < 2 && lux(K, 1.5, 0) < 2, 'a small light');
  const shop = { x: 0, y: 9, tx: 1, ty: 0, w: 9, h: 4, seed: 0.3 }, T = [frontOf({ ...shop, kind: 'theatre' })], S = [frontOf(shop)]; assert.ok(lux(T, 0, 7.8) > 130 && lux(T, 0, 7.8) < 400, `${lux(T, 0, 7.8).toFixed(0)} lux under the marquee`); assert.ok(lux(T, 0, 7.8) > 2 * lux(S, 0, 7.8) && lux(T, 0, 1) < 20);
  const E = entranceLights([{ x: 0, y: 0, h: 0, k: 0 }, { x: 90, y: 0, h: 0, k: 2 }]); assert.ok(E.every((l) => l[0] < 0 && Math.abs(l[1]) < 1.2), 'at the head of the stairs, none where nobody knows an entrance'); assert.ok(lux(E, -3.6, 0) > 12 && lux(E, -3.6, 0) < 60, `${lux(E, -3.6, 0).toFixed(0)} lux before the stairs`); assert.ok(lux(E, 6, 0) < 1);
});
test('a program that calls lit() in many places holds all the light only once', () => {
  const at = (x) => `lit(vec3(${x}),vec3(0.,0.,1.),.5,0.,1.,0.);`, main = `void main(){ if(vWpos.x>0.){ ${at('1.')} gl_FragColor.rgb+=vec3(.1); return; } ${at('.5')} }`, f = once(OUT2 + HEAD + main), a = f.indexOf('#define lit note'), m = f.indexOf(main), b = f.indexOf('#undef lit');
  assert.ok(f.indexOf('void lit(') > 0 && f.indexOf('void lit(') < a && a < m && m < b, 'lit() itself, then the note that stands for it, then the program'); assert.equal(f.slice(b).match(/\blit\(/g).length, 1, 'the one real call comes last'); assert.equal(HEAD.split('//lit\n').length, 2);
});
test('the light of a place stands after a few frames, also on a slow computer: it is worked out by the time a frame takes, not by the number of frames', () => {
  const now = performance.now, run = (frame) => { // a clock of our own: every look at it costs 0.4 ms of work, every frame `frame` ms
    let t = 1000; performance.now = () => (t += 0.4); const L = createLamps({ low: true }); for (let i = 0; i < 300; i++) L.add(`k${i}`, [[(i % 20) * 14 - 130, Math.floor(i / 20) * 18 - 130, 20, 4, 3.8, 3, 0, 0, 0, 8.9, 0, 1]]);
    const until = (x, y) => { let n = 0; for (;;) { t += frame; L.update(x, y, 1); n++; if (Math.hypot(W.uLampB.value.x + 100 - x, W.uLampB.value.y + 100 - y) < 3 || n > 2000) return n; } }; const first = until(0, 0), next = until(40, 0), far = until(-900, 0); L.dispose(); return [first, next, far]; };
  try { const [a, b] = run(16), [c, d, e] = run(5000), s = run(100); assert.ok(a < 40, `a new place: ${a} frames`); assert.ok(b > a && b < 200, `on the way: ${b} frames in small slices`); assert.ok(c <= 8 && d <= 8 && e <= 8, `one frame in five seconds: ${c}, ${d}, ${e} frames`); assert.ok(s[1] * 100 < 6000, `ten frames a second: ${s[1]} frames`); } finally { performance.now = now; }
});
test('a great screen higher than the map of its shadows lights the ground on every card', () => { assert.match(LAMPS, /texture\(uCsm,vec3\(c,min\(\.5\+\.5\*\(LFN\.x-LFN\.y\/z\),1\.\)\)\)/); });

test('the pool under a lamp comes with its glass: at dusk one burns while its neighbour is still dark, and by night all do', () => {
  const at = []; for (let x = -130; x < 130; x += 40) at.push([x, 5]); at.sort((a, b) => sensor(...b) - sensor(...a)); const mid = (sensor(...at[2]) + sensor(...at[3])) / 2, L = createLamps({ low: false }); EYES.value.set(mid, 0.006);
  L.add('a', at.map(([x, y]) => [x, y, 13, 3.3, 2.5, 1.4, 0, 0, 0, 3.2, 0, 0])); settle(L); const on = () => at.map(([x, y]) => read(L, x, y)[1] > 1); assert.deepEqual(on(), at.map((_, i) => i < 3)); assert.ok(L.slots.filter((s, i) => s.l && W.uLc.value[i].w > 0.5).every((s) => sensor(s.l[0], s.l[1]) > mid));
  EYES.value.set(-30, 0.006); const now = performance.now; let t = now.call(performance) + 1000; performance.now = () => (t += 0.02); try { settle(L); } finally { performance.now = now; } assert.ok(on().every(Boolean), 'painted again'); EYES.value.set(-90, 0.006); L.dispose();
});
test('the card finds the same moment for a lamp as the script does', () => {
  const U = (v) => BigInt.asUintN(32, v), card = (x, y) => { let h = U(BigInt(Math.floor(x / 12)) * 0x9e3779b1n) ^ U(BigInt(Math.floor(y / 12)) * 0x85ebca77n); h ^= h >> 15n; h = U(h * 0xc2b2ae3dn); h ^= h >> 13n; return -1.5 - (2.6 * Number(h >> 8n)) / 16777216; };
  for (const c of ['0x9e3779b1u', '0x85ebca77u', '0xc2b2ae3du', 'h>>15', 'h>>13', 'h>>8']) assert.ok(GLSL_SENSOR.includes(c)); for (let i = 0; i < 3000; i++) { const x = Math.sin(i) * 9000, y = Math.cos(i * 1.7) * 12000; assert.equal(sensor(x, y), card(x, y)); }
});
test('most street lamps are white diodes, a few still burn orange, single ones and whole blocks, and the card picks the same ones', () => {
  const U = (v) => BigInt.asUintN(32, v), mix = (x, y, z) => { let h = U(BigInt(x) * 0x9e3779b1n) ^ U(BigInt(y) * 0x85ebca77n) ^ z; h ^= h >> 15n; h = U(h * 0xc2b2ae3dn); return h ^ (h >> 13n); }, card = (x, y) => (mix(Math.floor(x / 12), Math.floor(y / 12), 0x5bd1e995n) & 1023n) < 14n || (mix(Math.floor(x / 170), Math.floor(y / 170), 0x27d4eb2fn) & 1023n) < 20n;
  let n = 0; for (let i = 0; i < 20000; i++) { const x = Math.sin(i) * 9000, y = Math.cos(i * 1.7) * 12000, s = sodium(x, y); assert.equal(s, card(x, y)); n += s; } assert.ok(n / 20000 > 0.015 && n / 20000 < 0.06, `${(n / 200).toFixed(1)} of a hundred are orange`);
  for (const c of ['0x5bd1e995u', '0x27d4eb2fu', 'p/170.', '&1023u)<14u', '&1023u)<20u']) assert.ok(GLSL_SENSOR.includes(c)); assert.ok(Math.abs(SODIUM[0] * 0.34 + SODIUM[1] * 0.52 + SODIUM[2] * 0.14 - 1) < 0.02, 'orange, not brighter');
});
test('no two lanterns of a park shine alike', () => {
  const rec = (x) => [x, 40, 13, 3.3, 2.5, 1.4, 0, 0, 0, 3.2, 0, 0], L = fit(Array.from({ length: 60 }, (_, i) => rec(i * 11))), b = L.map((l) => l[3] * 0.34 + l[4] * 0.52 + l[5] * 0.14), m = b.reduce((a, v) => a + v, 0) / 60; assert.ok(Math.max(...b) / Math.min(...b) > 1.6 && Math.max(...b) / Math.min(...b) < 2.1); assert.ok(Math.abs(m / 2.62 - 0.97) < 0.12, 'together as bright as before'); assert.ok(L.every((l) => l[3] > l[4] && l[4] > l[5]), 'all of them warm');
});
test('a street of houses with front gardens has street lamps, a drive through a park keeps its lanterns', async () => {
  await import('./lib/hook.mjs'); const { openTiles } = await import('../src/city/source.js'), T = await import('../src/walk/tile.js'), B = await import('../src/walk/build.js'), S = await import('../src/walk/survey.js'), { toLocal } = await import('../src/geo.js'), [tx, ty] = T.tileAt(...toLocal(-73.809, 40.792));
  const get = async (k) => new Uint8Array((await openTiles(`http://x/data/map/${k}.pmtiles`).getZxy(15, tx, ty)).data), t = T.decodeTile(await get('basemap'), tx, ty), D = B.tileField(t, S.readSurvey(await get('streets'))), at = B.sampler(D.road), g = [0, 0];
  const count = (solid) => { const c = [0, 0, 0]; for (const b of B.dress(t, D, solid).values()) for (let i = 3; i < b.lamps.length; i += 4) c[b.lamps[i]]++; return c; }, open = count(() => false), lived = count((x, y) => at(x, y, g) > 10);
  assert.ok(open[2] > 300, `${open}`); assert.ok(lived[2] < 12 && lived[0] + lived[1] > 300, `${lived}`);
});
test('from high above the ground is lit twice as far as on foot, and back on foot it is as it was', () => {
  const lamp = (x) => [x, 0, 20, 4, 3.8, 3, 0, 0, 0, 8.9, 1, 0], L = createLamps({ low: false }), now = performance.now; let t = 1000; performance.now = () => (t += 0.02); EYES.value.set(-30, 0.006);
  try {
    L.add('a', [lamp(5), lamp(240)]); settle(L); const inside = (x) => (x - W.uLampB.value.x) * W.uLampB.value.z < 1; assert.ok(read(L, 5, 1)[1] > 1); assert.equal(inside(240), false);
    L.wide = true; assert.equal(inside(240), false, 'the old picture stays until the new one is painted'); assert.ok(read(L, 5, 1)[1] > 1); settle(L); assert.ok(inside(240) && read(L, 240, 1)[1] > 1 && read(L, 5, 1)[1] > 1);
    L.wide = false; settle(L); assert.equal(inside(240), false); assert.ok(read(L, 5, 1)[1] > 1); assert.equal(1 / W.uLampB.value.z, 300);
  } finally { performance.now = now; EYES.value.set(-90, 0.006); L.dispose(); }
});
