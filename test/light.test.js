// The light between the houses and the table of the sky, as numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { skyOf, skyAt, balance, whiteOf } from '../src/walk/gfx/atmo.js';
import { createSolver, lightAt, read, horizon, behind, sunAt, follow, zOf, nzOf, SPAN, N, STEP, LV, NLV, PARTS, MAT, MIR, MSTEP, TILE } from '../src/walk/gfx/volume.js';
import { fromRecords, fromOutlines, front, panes } from '../src/walk/gfx/outlines.js';
import { slabsOf, createField, kindOf } from '../src/walk/gfx/field.js';
import { unpack } from '../src/walk/assets/format.js';
import { geometryOf } from '../src/walk/assets/index.js';
import { Batch, Pool } from '../src/walk/things/batch.js';
import { kinds } from '../src/walk/things/index.js';
import * as RIG from '../src/walk/people/rig.js';
import * as THREE from 'three';
import { shade, W as shared } from '../src/walk/shade.js';
import { createMotion } from '../src/walk/gfx/motion.js';
import { createAtlas } from '../src/walk/gfx/atlas.js';
import { printOf, curve, develop } from '../src/walk/gfx/film.js';

const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, BRICK = [0.26, 0.15, 0.11], box = (x0, y0, x1, y1, top, col = [0.33, 0.29, 0.25]) => ({ x0, y0, x1, y1, top, col, rings: [Float64Array.from([x0, y0, x1, y0, x1, y1, x0, y1])] });
/** The light between the houses of `list` around a place, by the sky of `alt` degrees. */
const solved = async (list, sun, sky, x = 0, y = 0, o = {}, S = createSolver()) => S.solve(x, y, { sun, sunE: sky.sun, skyE: sky.E, skyL: (d) => skyAt(sky, d, sun), key: 'a', ...o }, async (a, b, c, d) => list.filter((h) => h.x1 > a && h.y1 > b && h.x0 < c && h.y0 < d));
/** Light on a surface at a place, from the fine grid or the wide one, between their points as the shader reads it. */
const lightOn = (S, x, y, z, n, fine = true) => {
  const g = fine ? S.fine : S.wide, lv = fine ? NLV : LV, first = fine ? PARTS * LV : 0, h = fine ? 0.8 : 2.2, u = (x + n[0] * h) / g.step - g.I - 0.5, v = (y + n[1] * h) / g.step - g.J - 0.5, w = Math.min(lv - 1.001, fine ? Math.log2(1 + z) : Math.log2(1 + z / 2) / Math.log2(2.2)), F = new Float32Array(16), i = Math.floor(u), j = Math.floor(v), k = Math.floor(w);
  for (let q = 0; q < 8; q++) { const a = q & 1, b = (q >> 1) & 1, c = q >> 2, s = (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j) * (c ? w - k : 1 - w + k); for (let p = 0; p < PARTS; p++) for (let e = 0; e < 4; e++) F[p * 4 + e] += s * S.data[(((first + p * lv + k + c) * N + j + b) * N + i + a) * 4 + e]; } return read(F, 0, ...n);
};
test('the sky is finite and plausible from deep night to noon', () => {
  let last = 0; for (const c of [0, 0.25, 0.9]) for (let a = -18; a <= 74; a += 2) { const s = skyOf(a, c); assert.ok(s.data.every((v) => Number.isFinite(v) && v >= 0 && v < 60), `alt ${a}`); for (const v of [...s.sun, ...s.E]) assert.ok(Number.isFinite(v) && v >= 0); if (c === 0 && a > -16) { assert.ok(lum(s.E) >= last * 0.97, `brighter with the sun: ${a}`); last = lum(s.E); } else last = 0; }
  const d = skyOf(30, 0), ratio = d.E[2] / d.E[0]; assert.ok(ratio > 1.1 && ratio < 1.6, `clear sky light is a little blue: ${ratio.toFixed(2)}`); assert.ok(lum(d.sun) * 0.5 > lum(d.E) * 2.2, 'the sun is the main light'); const g = skyOf(30, 1); assert.ok(Math.abs(g.E[2] / g.E[0] - 1.08) < 0.05 && lum(g.sun) < 0.2, 'grey under clouds');
  assert.ok(lum(skyOf(-15, 0).E) < 0.09 && lum(skyOf(-15, 0).E) > 0.01);
});
test('open ground sees the whole sky', async () => {
  const sky = skyOf(40, 0), sun = [0.5, -0.58, 0.643], S = await solved([], sun, sky), up = lightAt(S.data, N / 2, N / 2, 0, 0, 0, 1); assert.ok(Math.abs(lum(up) - lum(sky.E)) < lum(sky.E) * 0.1, `${lum(up)} against ${lum(sky.E)}`);
  // a plain white sky must come out exactly: even part 1/4 of the sum over the sphere, level ground half of the upper sphere's light, a wall half of that
  const W = await solved([], sun, { sun: [0, 0, 0], E: [Math.PI, Math.PI, Math.PI] }, 0, 0, { skyL: () => [1, 1, 1], ground: [0, 0, 0], key: 'white' }); for (const [n, e] of [[[0, 0, 0], Math.PI / 2], [[0, 0, 1], Math.PI], [[1, 0, 0], Math.PI / 2], [[0, -1, 0], Math.PI / 2]]) for (const c of lightAt(W.data, N / 2, N / 2, 0, ...n)) assert.ok(Math.abs(c - e) < e * 0.04, `${n}: ${c} for ${e}`);
});
test('a street between houses is darker at the ground than higher up, and warmer opposite a sunny wall', async () => {
  const sky = skyOf(35, 0), sun = [0, -0.819, 0.574], S = await solved([box(-250, 10, 250, 60, 20), box(-250, -60, 250, -10, 20)], sun, sky);
  const i = N / 2, j = N / 2, low = lum(lightAt(S.data, i, j, 0, 0, 0, 1)), high = lum(lightAt(S.data, i, j, 4, 0, 0, 1)); assert.ok(low < high * 0.9, `${low.toFixed(3)} at the ground, ${high.toFixed(3)} at ${zOf(4).toFixed(0)} m`);
  const toSunny = lightAt(S.data, i, j, 1, 0, 1, 0), away = lightAt(S.data, i, j, 1, 0, -1, 0); assert.ok(lum(toSunny) > lum(away), 'the sunny wall gives light back'); assert.ok(toSunny[0] / toSunny[2] > away[0] / away[2], 'and it is warmer'); assert.equal(STEP * N, SPAN);
});
test('the light between houses is that of traced paths', async () => {
  // a street 18 m wide with brick houses of 14 m on both sides in blocks of 80 m, sun 26 degrees high from the south: light on nine surfaces without the direct sun, traced with 100,000 paths of five bounces
  const list = []; for (let i = -4; i < 4; i++) for (const y of [9, -49, 67, -107]) list.push(box(i * 98 + 9, y, i * 98 + 89, y + 40, 14, BRICK));
  const a = (26 * Math.PI) / 180, b = (200 * Math.PI) / 180, sun = [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], sky = skyOf(26, 0.12), S = await solved(list, sun, sky, 47, 0, { ground: [0.17, 0.165, 0.16] });
  let sum = 0, warm = 0; const T = [['middle of the road', [47, 0, 0], [0, 0, 1], 0.274, 0.91], ['by the north wall', [47, 8, 0], [0, 0, 1], 0.326, 1.18], ['by the south wall', [47, -8, 0], [0, 0, 1], 0.171, 0.8], ['north wall', [47, 9, 5], [0, -1, 0], 0.262, 0.97], ['south wall', [47, -9, 5], [0, 1, 0], 0.218, 1.15], ['somebody seen from the north', [47, 0, 1.4], [0, 1, 0], 0.256, 1.76], ['from the south', [47, 0, 1.4], [0, -1, 0], 0.087, 1.04], ['from the east', [47, 0, 1.4], [1, 0, 0], 0.175, 1.09]];
  for (const [name, p, n, e, w] of T) { const v = lightOn(S, ...p, n), q = lum(v) / e; assert.ok(q > 0.78 && q < 1.28, `${name}: ${lum(v).toFixed(3)} for ${e}`); sum += Math.abs(Math.log2(q)); warm += Math.abs(Math.log2(v[0] / v[2] / w)); } assert.ok(sum / T.length < 0.2, `off by ${(sum / T.length).toFixed(2)} stops`); assert.ok(warm / T.length < 0.2, `warmth off by ${(warm / T.length).toFixed(2)} stops`);
});
test('walking on asks only for new strips, and gives the light that a fresh look around gives', async () => {
  const list = []; for (let i = -6; i < 7; i++) for (let j = -6; j < 7; j++) list.push(box(i * 60 + 8, j * 60 + 9, i * 60 + 52, j * 60 + 51, 9 + ((i * 7 + j * 13 + 90) % 5) * 5, BRICK)); const sun = [-0.6, -0.66, 0.45], sky = skyOf(27, 0.1), S = createSolver(), t = [{}, {}, {}];
  await solved(list, sun, sky, 0, 0, {}, S); await S.solve(9, 3, { sun, sunE: sky.sun, skyE: sky.E, skyL: (d) => skyAt(sky, d, sun), key: 'a' }, async () => assert.fail('no new houses are needed for nine metres'), t[1]); assert.ok(!t[1].wide && t[1].fine > 0 && t[1].fine < N * N * NLV * 0.25, `${t[1].fine} new points`);
  let asked = 0; await S.solve(70, -34, { sun, sunE: sky.sun, skyE: sky.E, skyL: (d) => skyAt(sky, d, sun), key: 'a' }, async (a, b, c, d) => { asked += (c - a) * (d - b); return list.filter((h) => h.x1 > a && h.y1 > b && h.x0 < c && h.y0 < d); }, t[2]); assert.ok(asked < 512 * 512 * 0.25, 'only the new strips of the map'); assert.ok(t[2].wide < N * N * LV * 0.5);
  const A = S.data.slice(), F = await solved(list, sun, sky, 70, -34); let worst = 0, sum = 0, n = 0; for (let k = 0; k < A.length; k += 4) { const s = Math.floor(k / (N * N * 4)); if ((s >= LV && s < PARTS * LV) || s >= PARTS * LV + NLV) continue; // the even part of the brightness, both grids
    const e = Math.abs(A[k] - F.data[k]); worst = Math.max(worst, e); sum += e / Math.max(F.data[k], 0.05); n++; } assert.ok(sum / n < 0.03, `off by ${((100 * sum) / n).toFixed(1)} % on average, at most ${worst.toFixed(3)}`);
});
test('windows in the sun throw it back across the street: which wall, how high, and from where', async () => {
  // 20 m wide, 18 m high, the sun 40 degrees high in the south: the north side is sunny from 1.2 m up, and its panes send the sun down to the south side
  const a = (40 * Math.PI) / 180, sun = [0, -Math.cos(a), Math.sin(a)], sky = skyOf(40, 0.1), list = [{ ...box(-120, 10, 5, 30, 18), pane: 0.24 }, { ...box(5, 10, 120, 30, 18), pane: 0.8 }, { ...box(-120, -30, 120, -10, 18), pane: 0.24 }], S = await solved(list, sun, sky);
  const at = (x, y, k = 0) => { const u = (x - S.mir.x) / MSTEP, v = (y - S.mir.y) / MSTEP, a = u >= TILE ? 1 : 0, b = v >= TILE ? 1 : 0, o = (((MAT + k * 4 + a + b * 2) * N + Math.floor(v) - b * TILE + 1) * N + Math.floor(u) - a * TILE + 1) * 4, w = S.data[o + 3]; return [S.data[o] / w + S.mir.d[k * 2 + 1][2], S.data[o + 1] / w, S.data[o + 2] / w, w]; };
  assert.equal(S.mir.d.length, 2, 'one way the sunny walls look'); const [m, w] = S.mir.d; assert.ok(Math.abs(m[0]) < 1e-6 && Math.abs(m[1] - Math.cos(a)) < 1e-6 && Math.abs(m[2] - Math.sin(a)) < 1e-6 && m[3] > 0.1 && m[3] < 0.3, `the mirrored sun stands in the north, weaker: ${m}`); assert.ok(w[1] === -1);
  for (const [x, y] of [[-20, -8], [-7, -4], [-31, 3]]) { const q = at(x, y); assert.ok(Math.abs(q[0] + 10) < 0.02, `the wall stands at y = 10: ${q[0]}`); assert.ok(q[1] > 0.2 && q[1] < 2.4 && Math.abs(q[2] - 18) < 0.1 && q[3] === 1, `sunny between ${q[1].toFixed(1)} and ${q[2].toFixed(1)}`); } assert.ok(at(20, -6)[2] < -17, 'a glass front is told from a wall with windows');
  for (let q = 0; q < 4; q++) for (let j = 1; j < N - 1; j++) { const o = ((MAT + (q & 2)) * N + j) * N * 4, l = o + (N - 2) * 4, r = o + N * N * 4; if (q & 1) continue; for (let e = 0; e < 4; e++) assert.ok(S.data[l + e] === S.data[r + e] && S.data[l + 4 + e] === S.data[r + 4 + e], 'the pieces of the map overlap by one cell'); }
  assert.equal((await solved(list, [0, -0.9994, 0.035], skyOf(2, 0.1))).mir.d.length, 0, 'not when the sun is nearly down'); assert.equal((await solved(list, sun, skyOf(40, 1))).mir.d.length, 0, 'nor under clouds'); assert.ok(MIR * MSTEP > 180);
  const along = [0.83, -0.25, 0.5], row = (pane) => [{ ...box(-120, 10, 120, 30, 18), pane }, { ...box(-120, -30, 120, -10, 18), pane }]; assert.equal((await solved(row(0.24), along, skyOf(30, 0.1))).mir.d.length, 0, 'sun along the street does not get past the reveals of the windows'); assert.equal((await solved(row(0.8), along, skyOf(30, 0.1))).mir.d.length, 2, 'but a glass front has none');
  const G = [0, 1, 2, 3].map((k) => { const [x, y, z, w] = S.mir.d[k] || [0, 0, 0, 0]; return { x, y, z, w }; }), later = [0.2, -Math.sqrt(0.96 - 0.4), Math.sqrt(0.4)], T = await solved(list, later, sky); follow(G, { x: later[0], y: later[1], z: later[2] }); T.mir.d[0].slice(0, 3).forEach((v, e) => assert.ok(Math.abs([G[0].x, G[0].y, G[0].z][e] - v) < 1e-6, 'between two answers the mirrored sun goes with the sun')); assert.deepEqual(G[2], { x: 0, y: 0, z: 0, w: 0 });
});
test('houses for the light: every step of a tower, the walls darker for soot and panes', () => {
  const tones = { types: ['ROW', 'GLS'], tones: [{ soot: 0.5, c: [[0.4, 0.3, 0.2]] }, { soot: 0.5, c: [[0.4, 0.3, 0.2]] }] }, ring = Float32Array.from([0, 0, 20, 0, 20, 30, 0, 30]), b = { H: 12, wall: 0, type: 0, shops: 1, flags: 0, rings: [ring], corner: 0, solid: null };
  const [p] = fromRecords([b], 100, 200, tones); assert.deepEqual([p.x0, p.y0, p.x1, p.y1, p.top, p.shop], [100, 200, 120, 230, 12, true]); assert.ok(p.col[0] < 0.4 && p.col[0] > 0.2 && p.col[0] > p.col[2]); const g = front({ wall: 1, type: 1 }, tones); assert.ok(g[0] < 0.15 && g[2] / g[0] > p.col[2] / p.col[0], 'a glass tower gives back little, and less warm');
  const old = fromOutlines([{ rings: [ring], base: 0, top: 9, style: 1, col: [150, 120, 100], shop: false, x0: 0, y0: 0, x1: 20, y1: 30 }, { rings: [ring], base: 12, top: 40, style: 1, col: [150, 120, 100], x0: 0, y0: 0, x1: 20, y1: 30 }]); assert.equal(old.length, 1, 'what stands on another house is left out'); assert.ok(p.pane === 0.24 && old[0].pane > 0.1 && panes({ type: 1 }, tones) === 0.8, 'and how much of each front is glass'); assert.ok(old[0].col.every((v) => v > 0.05 && v < 0.5));
});
test('the boxes that stand in for things around: a table is hollow, a post is full, and one that hangs overhead is none', () => {
  const g = (...q) => { const P = []; for (const [x0, y0, z0, x1, y1, z1] of q) { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed().attributes.position.array; P.push(...b); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return m; };
  const [bin, ...more] = slabsOf(g([-0.3, -0.25, 0, 0.3, 0.25, 0.9])); assert.equal(more.length, 0); assert.ok(Math.abs(bin[2] - 0.3) < 0.02 && Math.abs(bin[3] - 0.25) < 0.02 && bin[4] < 0.02 && Math.abs(bin[5] - 0.9) < 0.02 && bin[6] > 0.9, bin.join(' '));
  const table = slabsOf(g([-1, -0.4, 0.7, 1, 0.4, 0.78], [-1, -0.4, 0, -0.94, -0.34, 0.7], [0.94, -0.4, 0, 1, -0.34, 0.7], [-1, 0.34, 0, -0.94, 0.4, 0.7], [0.94, 0.34, 0, 1, 0.4, 0.7])); assert.ok(table.some((b) => b[4] < 0.1 && b[6] < 0.3) && table.some((b) => b[4] > 0.6 && b[6] > 0.8), JSON.stringify(table)); assert.equal(slabsOf(g([-1, -1, 3, 1, 1, 3.1])).length, 0);
  const [drum] = slabsOf(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16).rotateX(Math.PI / 2).translate(0, 0, 0.45)); assert.ok(Math.abs(drum[2] - 0.228) < 0.012 && Math.abs(drum[3] - 0.228) < 0.012 && drum[6] > 0.95, `what is round hides less than a box as wide as it: ${drum.join(' ')}`);
  const seat = slabsOf(g([0, -1, 0, 0.04, -0.96, 0.42], [0.42, 0.96, 0, 0.46, 1, 0.42], ...Array.from({ length: 8 }, (_, i) => [i * 0.06, -1, 0.42, i * 0.06 + 0.045, 1, 0.45]))), slats = seat.at(-1); assert.ok(slats[4] >= 0.4 - 1e-6 && slats[5] < 0.46 && (slats[5] - slats[4]) * slats[6] < 0.045, `eight slats behind one another are as thick as one: ${JSON.stringify(seat)}`);
  const cart = slabsOf(g([-0.5, -1, 0.2, 0.5, 1, 1.2], [-0.03, -0.03, 1.2, 0.03, 0.03, 2], [-1.1, -1.6, 2, 1.1, 1.6, 2.7])); assert.ok(cart.every((b) => b[5] < 2.05), 'an umbrella is overhead, and what is overhead lies in the picture of the map from above');
  const [foot, body] = slabsOf(g([-0.4, -0.4, 0, 0.4, 0.4, 0.3], [-0.2, -0.2, 0.3, 0.2, 0.2, 1.3])); assert.ok(foot[7] === 0 && body[7] > 0.95, 'the lower box hides the bottom of the upper one'); assert.ok(table.at(-1)[7] < 0.35, 'four legs do not hide the bottom of a table');
});
test('street things take light from the ground too: each copy of the one mesh that draws them all, where it stands, and nothing at the middle of the map', () => {
  const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.high.mdl', import.meta.url))), lods = m.lods.map(geometryOf), K = kinds({ info: m.info, lods }), pool = new Pool(16), at = (kind, x, y, z = 0.15, h = 0) => ({ kind: K[kind], x, y, z, h }), F = createField({ low: false }); F.ms = 1e9;
  const mesh = (g, y) => new Batch(g, new THREE.MeshBasicMaterial(), pool, y), list = lods.slice(0, 2).flatMap((g, y) => [mesh(g, y), y ? 3 : 31]), aim = (...L) => { const b = pool.add(null, L), s = F.aim(0, list, 0, 0, 512), [A, B, C] = s.A; pool.drop(b); return Array.from({ length: s.n }, (_, i) => ({ x: A[i * 4], y: A[i * 4 + 1], turn: Math.atan2(A[i * 4 + 3], A[i * 4 + 2]), hx: B[i * 4], hy: B[i * 4 + 1], z0: B[i * 4 + 2], z1: B[i * 4 + 3], c: C[i * 4], base: C[i * 4 + 1], on: C[i * 4 + 3] })); };
  const box = aim(at('mail', 4, 1, 0.15, Math.PI / 2)), top = Math.max(...box.map((b) => b.z1)); assert.ok(box.length > 0 && box.length < 4 && box.every((b) => Math.hypot(b.x - 4, b.y - 1) < 0.1 && Math.abs(b.turn - Math.PI / 2) < 0.02 && Math.abs(b.base - 0.15) < 1e-6 && b.hx > 0.2 && b.hx < 0.32), JSON.stringify(box)); assert.ok(top > 1.15 && top < 1.35, `a mailbox is 1.29 m high: ${top}`); assert.ok(box.some((b) => b.c > 0.9));
  assert.equal(aim(at('head', 2, -4, 3.5), at('lens', 2, -4, 3.5), at('leaves0', 1, 1), at('mail', 60, 0)).length, 0, 'not the head of a signal, no leaves, nothing far away'); const pile = aim(at('box0', -5, -5), at('box0', -5, -5, 0.49)); assert.ok(pile.every((b) => Math.abs(b.base - 0.15) < 0.01) && pile.some((b) => b.z0 > 0.3 && b.z1 > 0.6), `a box on a box stands on the same ground: ${JSON.stringify(pile)}`); assert.equal(aim().length, 0);
  const seat = aim(at('parkbench', 0, 6)); assert.ok(seat.some((b) => b.z0 >= 0.3 && b.hy > 1.1) && seat.filter((b) => b.z1 < 0.35).every((b) => b.c < 0.4), 'under a bench there is air'); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new THREE.BoxGeometry(1, 1, 1).toNonIndexed().attributes.position.array, 3)); assert.equal(F.aim(0, [new THREE.Mesh(g, new THREE.MeshBasicMaterial()), 7], 0, 0, 512).n, 0, 'copies that only a shader places are left out'); F.dispose();
});
test('the blocks of the shadow maps know how high above the sea a thing stands, for every map and at every height of the sun', () => {
  const scene = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2), new THREE.MeshStandardMaterial()), eye = new THREE.PerspectiveCamera(); box.castShadow = true; scene.add(box); eye.position.set(120, -40, 1.7); eye.up.set(0, 0, 1); eye.lookAt(130, -30, 1.7); eye.updateMatrixWorld(true); shared.uSunE.value.set(3, 3, 2); shared.uLn.value = 0; const seen = new Map();
  const gl = { createSampler: () => ({}), samplerParameteri() {}, bindSampler() {} }, r = { setRenderTarget() {}, clear() {}, render(s) { const u = s.children[0]?.material?.uniforms; if (u?.uTo) seen.set(u.uAt.value.slice(0, 2).join(), u.uTo.value.clone()); }, info: { render: { triangles: 12, calls: 1 } }, properties: { get: () => ({}) }, getContext: () => gl };
  for (const low of [false, true]) for (const alt of [6, 26, 70]) {
    const a = (alt * Math.PI) / 180, sun = new THREE.Vector3(Math.cos(a) * 0.6, -Math.cos(a) * 0.8, Math.sin(a)), A = createAtlas({ low, scene, city: { cast: () => 0, castVersion: 0, shadowScene: new THREE.Scene() } }); seen.clear(); for (let f = 1; f < 12; f++) A.update(r, eye, sun, f); const C = low ? 3 : 4, NN = low ? 1024 : 2048; assert.equal(seen.size, C);
    for (let i = 0; i < C; i++) for (const p of [[122, -36, 0], [118, -41, 3.5], [125, -38, -2], [140, 20, 88]]) {
      const q = new THREE.Vector3(...p).applyMatrix4(shared.uCsmR.value), m = shared.uCsmS.value[i], n = i === 3 ? NN / 2 : NN, row = ((q.y - m.y) / m.z / 2 + 0.5) * n, d = q.z * shared.uCsmZ.value.x + shared.uCsmO.value.getComponent(i), to = seen.get([(i & 1) * NN, (i >> 1) * NN].join()); assert.ok(Math.abs(row * to.x + to.y + d * to.z - p[2]) < 1e-3, `map ${i}, sun ${alt}: ${(row * to.x + to.y + d * to.z).toFixed(3)} for ${p[2]}`);
    } A.dispose();
  }
});
test('who and what takes light from the ground: people as two boxes, nothing far away, no thin post in the coarse picture', () => {
  const F = createField({ low: false }), herd = (g, at) => { const o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(), at.length), M = new THREE.Matrix4(); at.forEach(([x, y, h = 0, k = 1], i) => o.setMatrixAt(i, M.makeRotationZ(h).scale(new THREE.Vector3(k, k, k)).setPosition(x, y, 0.15))); o.updateMatrixWorld(); return o; };
  const man = new THREE.BoxGeometry(0.5, 0.5, 1.8); man.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(man.attributes.position.count * 4), 4)); const post = new THREE.BoxGeometry(0.06, 0.06, 1).translate(0, 0, 0.5), bin = new THREE.BoxGeometry(0.6, 0.6, 1).translate(0, 0, 0.5), high = new THREE.BoxGeometry(3, 1, 0.1).translate(0, 0, 2.6);
  F.ms = 1e9; const list = [herd(man, [[2, 1, Math.PI / 2], [500, 0]]), 7, herd(post, [[3, 3]]), 7, herd(bin, [[-4, 2]]), 7, herd(high, [[0, 0]]), 7], near = F.aim(0, list, 0.01, 0, 512); assert.equal(near.n, 4, 'two for the man, one for the post, one for the bin; the one 500 m away and what hangs overhead are left out');
  const [A, B, C] = near.A; assert.ok(Math.abs(A[0] - 2) < 1e-6 && Math.abs(A[1] - 1) < 1e-6 && Math.abs(A[3] - 1) < 1e-6, 'he looks north'); assert.ok(B[2] === 0 && Math.abs(B[3] - 0.84) < 1e-6 && Math.abs(C[1] - 0.15) < 1e-6, 'and stands on the sidewalk'); const far = F.aim(1, list, 0, 0, 256); assert.equal(far.n, 3, 'the post is too thin for the coarse picture'); F.dispose();
});
test('the soft shade under people goes with their feet, everybody is there once, and nobody gets darker while he fades from one body into another', () => {
  const rows = new Float32Array(3 * RIG.ROW), g = new THREE.BufferGeometry(), inst = (...v) => new THREE.InstancedBufferAttribute(new Float32Array(v), 4); g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3)); RIG.solve(RIG.gait('walk', 0.02, RIG.pose()), rows, 0, true, 'm'); RIG.solve(RIG.sit(0, RIG.pose()), rows, RIG.ROW, true, 'm');
  const F = createField({ low: true }), crowd = (row, body, bone) => { const q = g.clone(), n = body.length / 4, o = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial(), n); if (bone) q.setAttribute('aBone', new THREE.Float32BufferAttribute(new Array(12).fill(0), 4)); q.setAttribute('aAnim', inst(...body.flatMap((_, i) => (i % 4 ? [] : [row, row, 0, 0])))); q.setAttribute('aBody', inst(...body)); o.customDepthMaterial = new THREE.MeshDepthMaterial(); o.customDepthMaterial.userData.bones = { image: { data: rows, width: RIG.WIDTH } }; for (let i = 0; i < n; i++) o.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(1, 2, 0.15)); o.updateMatrixWorld(); return o; }, one = [1, 1, 0, 0];
  const walks = crowd(0, one), s = F.aim(0, [walks, 7], 0, 0, 256), [A, B, C] = s.A; assert.equal(s.n, 6, 'two shoes, two shins, thighs, body'); assert.ok(Math.abs(A[0] - 1) < 0.15 && Math.abs(A[8] - 1) < 0.15 && A[1] - A[9] > 0.55, `the left shoe is a step in front of the right one, north of it: ${A[1] - A[9]}`); assert.ok(B[2] < 0.05 && B[3] < 0.2 && B[22] > 0.8 && B[23] > 1.6 && C[1] === Math.fround(0.15)); const whole = C[0] + C[4];
  assert.equal(F.aim(0, [walks, 6, crowd(0, one, true), 1], 0, 0, 256).n, 6, 'the one drawn once more for the wider maps is the same person'); assert.equal(F.aim(0, [crowd(2, one), 7], 0, 0, 256).n, 2, 'a pose that is not there yet: somebody standing'); const sits = F.aim(0, [crowd(1, one), 7], 0, 0, 256); assert.ok(sits.n === 6 && sits.A[1][18] > 0.35 && sits.A[1][19] < 0.65, 'the thighs of somebody who sits lie flat'); const two = F.aim(0, [crowd(0, [1, 1, 0, 0.3, 1, 1, 0, -0.3], true), 1], 0, 0, 256); assert.ok(two.n === 12 && Math.abs(two.A[2][0] + two.A[2][4] + two.A[2][24] + two.A[2][28] - whole) < 1e-5); F.dispose();
  const car = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 1); car.geometry.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(1), 1)); assert.deepEqual([kindOf(car, 7), kindOf(walks, 7), kindOf(walks, 6), kindOf(new THREE.Mesh(), 7)], [1, 2, -1, 0], 'the mirrors ask who is a car and who is a person');
});
test('what stands behind a row of houses is known to be hidden, what looks over it is not', () => {
  const n = 288, cell = 2, top = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 152; i < 158; i++) top[j * n + i] = 200; // a wall 20 m high, 16 to 28 m east of the eye
  const H = horizon({ top, n, cell, hx: -288, hy: -288 }, 0, 0, 1.7); assert.ok(behind(H, 300, 0, 10, 20, 20, 10)); assert.ok(!behind(H, 300, 0, 300, 20, 20, 300)); assert.ok(!behind(H, -300, 0, 10, 20, 20, 10)); assert.ok(!behind(H, 30, 0, 10, 10, 10, 10)); assert.ok(!behind(H, 40, 280, 10, 60, 20, 10));
});
test('a window knows whether the sun looks into it over the roofs across the street', () => {
  const n = 288, cell = 2, top = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 152; i < 158; i++) top[j * n + i] = 200; // the same wall: its west face stands at x 16, 20 m high
  const map = { top, n, cell, hx: -288, hy: -288 }, sun = (alt, az) => { const a = (alt * Math.PI) / 180, b = (az * Math.PI) / 180; return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]; }, edge = (Math.atan2(20 - 1.4, 16) * 180) / Math.PI;
  assert.equal(sunAt(map, 0, 0, 1.4, sun(edge - 4, 0)), 0, 'the wall hides it'); assert.equal(sunAt(map, 0, 0, 1.4, sun(edge + 4, 0)), 1, 'higher up it looks over the roof'); assert.equal(sunAt(map, 0, 0, 1.4, sun(10, 180)), 1, 'on the other side nothing is in its way'); assert.equal(sunAt(map, 0, 0, 1.4, sun(-1, 180)), 0, 'and at night there is none');
  let last = 0, soft = 0; for (let a = edge - 3; a < edge + 3; a += 0.1) { const v = sunAt(map, 0, 0, 1.4, sun(a, 0)); assert.ok(v >= last - 1e-9 && v <= 1); if (v > 0.02 && v < 0.98) soft++; last = v; } assert.ok(soft >= 2, 'it comes over the edge step by step');
});
test('the colours never tip over, however little light was measured', () => {
  const out = { v: null, set(...v) { this.v = v; return this; } }; for (const e of [null, [0, 0, 0], [0, 1, 0], [1e-9, 1e-9, 1e-9], [0.02, 9, 0.02], [3, 4, 6]]) { const { v } = balance(e, 0.6, out); assert.ok(v[1] === 1 && v.every((q) => q >= 0.75 && q <= 1.4), `${e}: ${v}`); }
  assert.deepEqual(balance([0, 0, 0], 0.6, out).v, [1, 1, 1]); const c = balance([3, 4, 6], 0.6, out).v; assert.ok(c[0] > 1 && c[2] < 1, 'blue shade gets warmer');
});
test('the white of the picture keeps shade cool, sun warm and a street full of lamps from turning brown', () => {
  const v = new THREE.Vector3(), eye = [0.105, 0.109, 0.13], day = skyOf(24, 0.25), w = whiteOf(eye, day.sun, 0, v).clone(), rb = (c) => (c[0] * w.x) / (c[2] * w.z); // measured in a shaded street in SoHo
  assert.ok(rb(eye) > 0.7 && rb(eye) < 0.97, `shade ${rb(eye).toFixed(2)}`); assert.ok(rb(day.sun) > 1.2 && rb(day.sun) < 1.6, `sun ${rb(day.sun).toFixed(2)}`); assert.deepEqual(whiteOf(null, day.sun, 0, v).toArray(), [1, 1, 1]);
  whiteOf(eye, [0, 0, 0], 1, v); assert.ok((5.2 * v.x) / (2.1 * v.z) < 2 && v.x / v.z > 0.7, 'lamps are nearly white, white screens hardly blue'); assert.ok(v.y === 1);
});
test('shade() finds its places in the shaders of three.js, and a second time changes nothing', () => {
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1 }); assert.equal(shade(m), m); const s = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; m.onBeforeCompile(s, {});
  const f = s.fragmentShader, at = (q) => { const i = f.indexOf(q); assert.ok(i >= 0, `missing: ${q}`); return i; };
  assert.ok(at('material.roughness=max(gRk.x,uVeil)') < at('material.roughness=gRk.x;')); assert.ok(at('directLight.color=uSunE*sunVis') < at('irradiance=volE(vWpos,wn)')); at('gB=vec4(octN('); assert.ok(s.vertexShader.includes('vWpos=(modelMatrix*wq).xyz')); assert.ok(at('radiance=(envL(') > 0 && !f.includes('radiance+=')); for (const k of ['uCsm', 'uVol', 'uEnvC', 'uSheen', 'uVeil']) assert.ok(s.uniforms[k], k);
  const again = f.length; m.onBeforeCompile(s, {}); assert.equal(s.fragmentShader.length, again); assert.ok(!/=through\(/.test(f), 'solid things let nothing through');
  const cloth = shade(new THREE.MeshStandardMaterial(), { thru: [0.3, 0.2, 0.1] }), c = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; cloth.onBeforeCompile(c, {}); assert.ok(c.fragmentShader.includes('directDiffuse+=through(') && c.fragmentShader.includes('vec3(0.300,0.200,0.100)')); assert.notEqual(cloth.customProgramCacheKey(), shade(new THREE.MeshStandardMaterial()).customProgramCacheKey(), 'and it is a program of its own');
});
test('riders of a fast train are not taken for their neighbours', () => {
  const rows = 24, run = (board) => {
    const mv = createMotion(), cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500), o = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 1), new THREE.MeshStandardMaterial(), rows), at = new THREE.Matrix4(), M = new THREE.Matrix4(), carry = new THREE.Matrix4(); cam.up.set(0, 0, 1); let n = 0;
    for (let f = 0; f < 4; f++) {
      const X = 9000 + f * 10.2; at.makeRotationZ(0.3).setPosition(X, 4000 + f * 3.1, 2); for (let i = 0; i < rows; i++) o.setMatrixAt(i, M.makeTranslation(i * 0.6 - 6, i % 2 ? 1 : -1, 0.8 + (i === 3 && f === 3 ? 0.1 : 0)).premultiply(at)); o.instanceMatrix.needsUpdate = true; o.updateMatrixWorld();
      cam.position.setFromMatrixPosition(at).add(new THREE.Vector3(0, 0, 1.6)); cam.lookAt(cam.position.x + 5, cam.position.y + 1.5, 3.6); cam.updateMatrixWorld(); carry.makeTranslation(-10.2, -3.1, 0);
      mv.begin(cam, 0.03, f === 0, board && f ? { cab: { m: at, hw: 1.5, len: 80 }, carry } : null); mv.see(o); n = mv.count;
    } return n; };
  assert.equal(run(true), 1); assert.ok(run(false) > 1);
});
test('the film: sunny concrete stays below white, white cloth keeps its folds, shade is dark but not black', () => {
  // the print as the table of the shader has it
  const p = printOf(), print = curve(p.a, p.d, p.mid, p.top), film = (v) => develop(v, v, v, p, print, [])[1];
  const T = skyOf(24, 0.12), sy = T.sun[1], open = 6 / (sy * (0.5 * Math.sin(0.42) + 0.3 * Math.cos(0.42)) + T.E[1]), lit = (alb) => ((alb * (sy * Math.sin(0.42) + T.E[1] * 0.8)) / Math.PI) * open, shade = (alb) => ((alb * T.E[1] * 0.45) / Math.PI) * open;
  assert.ok(film(lit(0.33)) > 0.68 && film(lit(0.33)) < 0.86, `sunny pavement ${film(lit(0.33)).toFixed(2)}`); assert.ok(film(lit(0.7)) < 0.975, `white cloth ${film(lit(0.7)).toFixed(3)}`); assert.ok(film(lit(0.7)) - film(lit(0.55)) > 0.015, 'and light greys are still told apart');
  assert.ok(film(shade(0.33)) > 0.2 && film(shade(0.33)) < 0.5, `pavement in the shade ${film(shade(0.33)).toFixed(2)}`); assert.ok(film(shade(0.04)) < 0.12, `black cloth in the shade ${film(shade(0.04)).toFixed(2)}`); let last = -1; for (let v = 0; v < 40; v += 0.01) { const y = film(v); assert.ok(y >= last && y <= 1.0001); last = y; }
});
test('the light of a low sun is golden, not a burning band, and the shade beside it is blue', () => {
  const T = skyOf(4, 0.1); for (const el of [0.03, 0.08, 0.2]) { const c = skyAt(T, [Math.cos(el), 0, Math.sin(el)], [1, 0]); assert.ok(c[0] / c[2] < 8 && c[2] > 0.02, `${el}: ${c.map((v) => v.toFixed(2))}`); } assert.ok(T.E[2] / T.E[0] > 1.2, 'blue from above'); assert.ok(T.sun[0] / T.sun[2] > 2.5, 'gold from the sun');
  let last = 9; for (let a = 0; a >= -16; a--) { const S = skyOf(a, 0.1), c = lum(skyAt(S, [Math.cos(0.05), 0, Math.sin(0.05)], [1, 0])); assert.ok(c < last, `the glow over the place where the sun went down fades: ${a}`); last = c; } const B = skyAt(skyOf(-4, 0.1), [0, Math.cos(0.8), Math.sin(0.8)], [1, 0]); assert.ok(B[0] / B[1] < 0.9 && B[2] / B[1] > 1.6, 'the blue hour is blue, not purple');
});
test('shadow maps: the moving sun never makes one frame draw them all; after dark lamps take the place of the finest map', () => {
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2), new THREE.MeshStandardMaterial()), scene = new THREE.Scene(); box.castShadow = true; box.position.set(3, 1, 1); box.updateMatrixWorld(true); scene.add(box);
  let drawn = 0; const r = { setRenderTarget() {}, clear() {}, render() { drawn++; }, info: { render: { triangles: 12, calls: 1 } }, properties: { get: () => ({}) }, getContext: () => ({}) }, A = createAtlas({ low: false, scene, city: { cast: () => 0, castVersion: 0, shadowScene: new THREE.Scene() } });
  const eye = new THREE.PerspectiveCamera(); eye.position.set(0, 0, 1.7); eye.up.set(0, 0, 1); eye.lookAt(10, 0, 1.7); eye.updateMatrixWorld(true); shared.uSunE.value.set(3, 3, 2); shared.uLn.value = 0; const sun = (f) => new THREE.Vector3(0.6, -0.6 + f * 1e-5, 0.45).normalize();
  for (let f = 1; f < 12; f++) A.update(r, eye, sun(f), f); let most = 0; for (let f = 12; f < 44; f++) { A.update(r, eye, sun(f), f); most = Math.max(most, A.maps.filter((m) => m.frame === f).length); } assert.ok(most <= 3 && A.maps[0].frame === 43, `${most} maps in one frame`); assert.equal(shared.uLt.value, 0);
  shared.uSunE.value.set(0.05, 0.05, 0.08); shared.uLn.value = 2; shared.uLs.value[0].set(2, 0, 8.9, 20); shared.uLs.value[1].set(80, 0, 8.9, 20); shared.uLc.value[0].set(4, 4, 3, 1); shared.uLc.value[1].set(4, 4, 3, 1); drawn = 0; A.update(r, eye, sun(0), 44); A.update(r, eye, sun(0), 45);
  assert.ok(shared.uLt.value > 0 && A.spots[0].frame >= 44); assert.ok(A.spots[0].calls === 1, 'the box stands under the first lamp'); assert.equal(A.spots[1].calls, 0, 'and not under the second'); assert.ok(shared.uCsmS.value[0].z < 0.001, 'nothing asks the finest map of the sun'); shared.uLn.value = 0; shared.uSunE.value.set(3, 3, 2); A.update(r, eye, sun(0), 46); assert.ok(shared.uLt.value === 0 && A.maps[0].frame === 46); A.dispose();
});
test('the part that draws the walk mode can be read', () => { execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../src/walk/view.js', import.meta.url))], { stdio: 'pipe' }); }); // no other test loads it: a comment in the wrong place would only show in the browser
test('a side that looks away from the sun gets none, however rough its picture is: no white dots under a roof', async () => {
  const { shade } = await import('../src/walk/shade.js'), THREE = await import('three'), m = shade(new THREE.MeshStandardMaterial()), s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s, null); const f = s.fragmentShader, a = f.indexOf('directLight.color=uSunE'), g = f.indexOf('dot(nonPerturbedNormal,directLight.direction)'); assert.ok(a > 0 && g > a && g < f.indexOf('RE_Direct( directLight', g)); assert.match(f.slice(a, g), /#ifdef USE_NORMALMAP/);
});
