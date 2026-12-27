// The street things: the files hold every shape the street asks for, the batch draws each copy once in the right shape, and the rules leave room to walk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { unpack } from '../src/walk/assets/format.js';
import { geometryOf } from '../src/walk/assets/index.js';
import { FADE, List, Pool, levelsAt, look } from '../src/walk/things/batch.js';
import { copyVertex } from '../src/walk/things/material.js';
import { createThings, kinds, readable } from '../src/walk/things/index.js';
import { dress, dressing, due, floorOf, frontsOf, heap, learn, room, rubbish } from '../src/walk/things/rules.js';
import { oldPosts, oldRow, oldShape } from '../src/walk/things/old.js';
import { hang, tipped } from '../src/walk/things/plates.js';
import { aloft, blade, hosted, parse, spell } from '../src/walk/things/poles.js';
import { LISTS, makeWay } from '../src/walk/props.js';
import { pieces, plan } from '../src/walk/sheds.js';

const DIR = new URL('../public/data/walk/things/', import.meta.url), model = (q) => { const m = unpack(fs.readFileSync(new URL(`things.${q}.mdl`, DIR))); return { info: m.info, lods: m.lods.map(geometryOf) }; }, M = { high: model('high'), low: model('low') }, K = { high: kinds(M.high), low: kinds(M.low, 0.5) };
const ALSO = 'head lens walk hand d0 d9 railpost post news0 news1 news2 news3 news4 news5 cabinet cabinetp hydpost relay guard leaves0 leaves1 litter0 litter1 litter2 litter3 litter4 litter5 cone horse barricade drum plate net fence bollard banner bin0 bin1 bin2 board0 board1 board2 planter0 planter1 pallet goods truck table0 table1 table2 sprinkler crate chair mattress umbrella bundle box0 box1 box2 bag0 bag1 bag2 bag3 hotdog coffee nuts fruit hoopu bike0 bike1 bike2 bike3 ebike sharebike dock dockpost shedpost shedbeam sheddeck shedwall0 shedwall1 shedwall2 shedwall3 shedbrace shedlamp shedbanner0 shedbanner3 permit scaff scaffb'.split(' ');

test('the files hold every thing the street asks for, on high and on low, and stay small', () => {
  for (const q of ['high', 'low']) for (const n of [...Object.values(LISTS).map(([m]) => m), ...ALSO]) assert.ok(K[q][n], `${n} is missing on ${q}`);
  const mb = (...n) => n.reduce((s, f) => s + fs.statSync(new URL(f, DIR)).size, 0) / 1e6; assert.ok(mb('a.high.ktx2', 'n.high.ktx2', 'g.ktx2', 'things.high.mdl') < 6, 'high'); assert.ok(mb('a.low.ktx2', 'n.low.ktx2', 'g.ktx2', 'things.low.mdl') < 2, 'low');
});
test('things have their real size, whole numbers, and cost less the farther they are', () => {
  const box = (q, name, l) => { const b = new THREE.Box3(); M[q].lods.forEach((g) => { const p = g.userData.parts[`${name}.${l}`]; if (!p) return; const P = g.attributes.position.array, I = g.index.array; for (let i = p[0]; i < p[0] + p[1]; i++) { const v = I[i] * 3; b.expandByPoint(new THREE.Vector3(P[v], P[v + 1], P[v + 2])); } }); return b; };
  const HIGH = { basket: 0.86, hydrant: 0.78, mail: 1.3, link: 2.95, shelter: 2.75, bench: 0.85, meter: 1.72, cone: 0.71, drum: 1.02, barricade: 1.31, shedpost: 2.55, stop: 2.95, lamp: 9.3, crook: 6.6, bike0: 1.05, halal: 2.88, cabinet: 1.37 };
  for (const g of M.high.lods) for (const a of ['position', 'normal', 'uv']) assert.ok(g.attributes[a].array.every(Number.isFinite), a);
  for (const [n, h] of Object.entries(HIGH)) { const b = box('high', n, 0); assert.ok(Math.abs(b.max.z - h) < Math.max(0.16, h * 0.09), `${n} is ${b.max.z.toFixed(2)} m high`); assert.ok(b.min.z > -0.12, `${n} starts at ${b.min.z}`); }
  for (const [n, k] of Object.entries(K.high)) { const t = k.lv.map((v) => v.tris); for (let i = 1; i < t.length; i++) assert.ok(t[i] <= t[i - 1], `${n} ${t}`); assert.ok(t[0] < 7000 && t.at(-1) < 460, `${n} ${t}`); assert.ok(k.far[0] < k.far[1] && k.far[1] < k.far[2], n); assert.ok(k.r > 0 && k.r < 7, `${n} ${k.r}`); }
});
test('three still draws many pieces at once by the names the batch fills in', () => {
  const src = fs.readFileSync(new URL('../node_modules/three/src/renderers/WebGLRenderer.js', import.meta.url), 'utf8'); for (const n of ['_multiDrawStarts', '_multiDrawCounts', '_multiDrawCount', '_matricesTexture', '_indirectTexture', '_colorsTexture', 'isBatchedMesh']) assert.ok(src.includes(n), `three no longer reads ${n}`);
  const v = copyVertex('#include <common>\n#include <batching_pars_vertex>\n#include <batching_vertex>'); assert.ok(v.includes('bCode&16777215u') && v.includes('uint bCode') && v.includes('tCopy'), 'the batching text of three has changed');
});
test('a level goes as the next one comes', () => {
  const F = [10, 40, 160], o = []; assert.deepEqual(levelsAt(5, F, 0, o), [0, 1, 0]); assert.deepEqual(levelsAt(100, F, 0, o), [2, 1, 0]); assert.equal(levelsAt(172, F, 0, o).length, 0); assert.deepEqual(levelsAt(5, F, 1, o), [1, 1, 0]);
  const m = levelsAt(10, F, 0, o); assert.equal(m.length, 6); assert.deepEqual([m[0], m[2], m[3], m[5]], [0, 0, 1, 1]); assert.ok(Math.abs(m[1] - m[4]) < 1e-9 && m[1] > 0.4 && m[1] < 0.6, 'half of each in the middle');
});
test('the list of a camera holds what it sees once, near before far', () => {
  const kind = (r, far, cast = 3) => ({ name: 't', r, mid: 0, far, cast, from: 0, lv: [100, 40, 12].map((tris, i) => Object.assign([[i * 300, tris * 3], null, null], { tris })) }), P = new Pool(16), A = kind(1, [10, 40, 160]), at = (x, y = 0) => ({ x, y, z: 1, kind: A });
  const a = P.add(null, [at(5), at(30), at(100), at(400), at(-20), at(60, 80)]), cam = new THREE.PerspectiveCamera(50, 1.8, 0.1, 1000); cam.up.set(0, 0, 1); cam.position.set(0, 0, 1.7); cam.lookAt(100, 0, 1.7); cam.updateMatrixWorld(); const e = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, L = new List();
  look(P, L, e, cam.position); assert.equal(L.copies, 3); assert.equal(L.tris, 152); assert.deepEqual([...L.layers[0].ids.image.data.slice(0, 3)].map((v) => v & (2 ** FADE - 1)), a.ids.slice(0, 3)); assert.deepEqual([...L.layers[0].counts.slice(0, 3)], [300, 120, 36]); assert.equal(L.layers[1].n, 0);
  look(P, L, e, cam.position, { bits: 4 }); assert.equal(L.copies, 0, 'throws no shadow into the far map'); look(P, L, e, cam.position, { bits: 2 }); assert.ok(L.copies >= 3); look(P, L, e, cam.position, { scale: 0.45 }); assert.ok(L.tris < 152, 'fewer triangles when there are too many');
  const top = P.top; P.drop(a); assert.equal(P.count, 0); look(P, L, e, cam.position); assert.equal(L.copies, 0); P.add(null, [at(5), at(30)]); assert.equal(P.top, top, 'free places are used again'); for (let i = 0; i < 40; i++) P.add(null, [at(5 + i)]); assert.ok(P.max >= 42 && P.at[0] !== undefined); look(P, L, e, cam.position); assert.equal(L.copies, 42);
});
// a made-up street along x: the kerbs at y = -6 and 6, houses from 10.5 on
const kerb = (x, y, g) => { const a = Math.abs(y) - 6; if (g) { g[0] = 0; g[1] = Math.sign(y); } return Math.min(a, 9); }, W = { kerb, blocked: (x, y) => Math.abs(y) > 10.5 };
function block(i = 3, more = {}) {
  const F = [], none = () => new Float32Array(0), props = Object.fromEntries(['cars', 'lamps', 'hydrants', 'bins', 'mail', 'boxes', 'kiosks', 'meters', 'racks', 'bags', 'signals', 'stops', 'manholes', 'steam', 'drains', 'stands', 'shelters', 'benches', 'alarms'].map((k) => [k, none()]));
  for (const s of [1, -1]) for (let x = 0; x < 110; x += 7.5) { const a = [x, s * 10.5], b = [x + 7.5, s * 10.5], q = s > 0 ? [a, b] : [b, a]; F.push(...q[0], ...q[1], 10 + ((x * 7 + i * 5) % 23), 0, x % 15 ? 1 : 0, 3.5, 1, 1, 1); }
  props.bins = new Float32Array([5, 7, -1.57, 0]); props.hydrants = new Float32Array([50, 6.6, -1.57, 0]); props.signals = new Float32Array([2, 7, 0, 0, 5, 1]); return { i, j: 4, ox: 0, oy: -58, props, trees: none(), wood: new Float32Array([30, 6.9, 0, 10, 60, 6.9, 0, 10, 80, 6.9, 0, 10]), poles: [{ x: 20, y: 6.6, on: 0 }, { x: 72, y: -6.6, on: 0 }], cross: none(), signs: [], fronts: new Float32Array(F), sheds: none(), ramps: none(), ...more };
}
test('the rules put the same things in the same places, leave room to walk, and keep the road free', () => {
  for (let i = 0; i < 14; i++) {
    const c = block(i), F = floorOf(c), D = dress(c, W, F), D2 = dress(block(i), W, floorOf(block(i))); assert.deepEqual(D.rows, D2.rows, 'same street, same things'); assert.ok(D.rows.length > 15, `${D.rows.length} things`);
    for (const r of [...D.rows, ...D.day]) { const [x, y, z, , , , , , , m] = r, d = Math.abs(y) - 6; assert.ok(r.slice(0, 9).every(Number.isFinite), m.kind); assert.ok(K.high[m.kind], m.kind); if (d < 0) assert.ok(z === 0 && d > -0.7 && /^(litter|leaves|cone)/.test(m.kind), `${m.kind} in the road at ${d}`); }
    const P = [...D.posts, ...D.day.filter((r) => r[9].room).map((r) => [r[0], r[1], r[9].room])], N = rubbish(c, W, room(F.list.slice()), { hour: 23, day: 3 }); P.push(...N.posts);
    for (let x = 1; x < 109; x += 0.25) for (const s of [1, -1]) { let free = 0, best = 0; for (let d = 0.2; d < 4.3; d += 0.1) { const y = s * (6 + d); if (P.some(([a, b, r]) => Math.hypot(a - x, b - y) < r)) free = 0; else best = Math.max(best, (free += 0.1)); } assert.ok(best > 1.15, `only ${best.toFixed(1)} m free at ${x}, side ${s}, block ${i}`); }
    for (const [x, y] of [...D.posts, ...N.posts]) if (Math.hypot(x - 50, y - 6.6) < 1.05) assert.ok(Math.hypot(x - 50, y - 6.6) < 0.9, 'only its own posts stand at the hydrant');
  }
  let steps = 0; for (const it = dressing(block(), W, floorOf(block())); !it.next().done; ) steps++; assert.ok(steps > 8, 'can be done in small bites');
});
test('rubbish comes out in the evening and is gone by noon', () => {
  let night = 0, noon = 0, off = 0; for (let i = 0; i < 12; i++) { const c = block(i), n = (hour, day) => rubbish(c, W, floorOf(c), { hour, day }).rows.filter((r) => /^bag/.test(r[9].kind)).length, d = due(true, 1, 12) ? [0, 1, 2, 3, 4, 5, 6] : []; for (const day of d) { night += n(22, day); noon += n(13, day); off += n(17, day); } }
  assert.ok(night > 400, `${night}`); assert.ok(noon < night * 0.08 && off < night * 0.08, `${noon} ${off} of ${night}`);
  const H = heap([0, 0, 0, 1, 0], 18, 5); assert.ok(H.rows.length >= 18); const on = H.rows.filter((r) => /^bag/.test(r[9].kind)); assert.ok(on.every((r) => r[2] < 1.1) && on.some((r) => r[2] > 0.4), 'bags lie on bags');
});
test('a shed is put together without gaps between wall and kerb', () => {
  for (const [ax, L] of [[0, 18], [3, 21], [7, 6], [40, 40]]) {
    const P = plan(ax, 10.5, ax + L, 10.5, (x, y) => Math.abs(y) - 6), R = pieces(ax, 10.5, P, { top: 40 }), of = (n) => R.filter((r) => r[9].kind.startsWith(n)); assert.ok(R.every((r) => K.high[r[9].kind] && r.slice(0, 9).every(Number.isFinite)));
    assert.equal(of('shedpost').length, P.posts.length); for (const r of of('shedpost')) assert.ok(P.posts.some(([x, y]) => Math.hypot(x - r[0], y - r[1]) < 1e-6), 'a post stands where one bumps into it');
    const front = of('shedwall').filter((r) => Math.abs(Math.cos(r[3])) < 0.01), wide = front.reduce((s, r) => s + r[4] * 2.7, 0); assert.ok(Math.abs(wide - (L + 0.24)) < 0.02, `${wide} of ${L}`); const roof = of('sheddeck').map((r) => [r[1] - 0.45 * r[4], r[1] + 0.45 * r[4]]).sort((a, b) => a[0] - b[0]); let y = roof[0][0]; for (const [a, b] of roof) { assert.ok(a <= y + 1e-6, 'no gap in the roof'); y = Math.max(y, b); }
  }
});
test('the plates of a sign lean with their post', () => {
  const P = new Pool(4), M = P.mats.image.data; for (const [lean, way, a, z] of [[0.1, 0.4, 2, 2.3], [0.05, 4, -1, 3], [0.02, 2.2, 0.3, 2.1]]) {
    P.put(0, null, { x: 0, y: 0, lean, way }); const top = [8, 9, 10].map((i) => M[i] * z), [x, y, w] = hang({ a, z, off: 0.03 }, lean, way), k = Math.floor(w / 2), roll = (k % 256) * 0.001 - 0.128, fore = Math.floor(k / 256) * 0.001 - 0.128;
    assert.ok(Math.hypot(x - 0.03 * Math.cos(a) - top[0], y - 0.03 * Math.sin(a) - top[1]) < 0.004, 'it stays on the post'); const u = [Math.cos(a), Math.sin(a)], up = [-roll * -u[1] + fore * u[0], -roll * u[0] + fore * u[1]]; assert.ok(Math.hypot(up[0] - M[8], up[1] - M[9]) < 0.003, `its upright is that of the post ${up} ${M[8]} ${M[9]}`);
  }
  for (const both of [false, true]) assert.equal(tipped(both, 0.01, -0.02) % 2, both ? 1 : 0); const [x, y] = hang({ a: Math.PI / 2, z: 3, off: 0, along: 0.5 }, 0, 0); assert.ok(Math.abs(x + 0.5) < 1e-9 && Math.abs(y) < 1e-9, 'a blade reaches out along itself');
});
test('signs of a signal hang on a signal, and the wide ones over the road', () => {
  const S = [{ x: 0, y: 0, h: 0, arm: true }, { x: 14, y: 0, h: 0, arm: false }], one = (x, y, ...t) => ({ x, y, on: 3, plates: t.map((q) => ({ t: q, a: 0 })) }), road = (x) => (x > 3 && x < 11 ? -4 : 1);
  const P = hosted([one(1.5, 1, 'R6-1|36|12|L|ONE WAY ARROW'), one(-1, -2, 'SN-830HD|24|9||BROADWAY'), one(12, 1, 'SN-1|30|9||PRINCE ST'), one(60, 0, 'SN-2|30|9||MOTT ST'), one(60, 9, 'PS-3G|18|12||NO STOPPING ANYTIME <->'), { x: 5, y: 5, on: 0, plates: [] }], S, road);
  assert.deepEqual(P.map((p) => [p.x, p.y, p.on, p.plates.length]), [[0, 0, 3, 2], [14, 0, 3, 1], [60, 0, 5, 1], [60, 9, 1, 1], [5, 5, 0, 0]], 'together on the nearest pole, or on a post'); assert.equal(P[0].sig, S[0]);
  assert.equal(hosted([one(7, 0, 'SN-1|30|9||X')], [{ x: 14.5, y: 0, h: 0 }], road)[0].on, 5, 'not on a pole across the road');
  for (const [t, up] of [['SN-1464OS|72|16||PRINCE ST', true], ['SN-830HD|24|9||BROADWAY', false], ["SR-1769|120|36||BROADWAY BUS LANE 7AM-6PM W/ 6 O'CLOCK ARROW", true], ['SR-688|48|30||LEFT TURN ARROW (ONLY)', true], ["SI-294K|48|24||WILLIAMSBURG BRIDGE W/ 12 O'CLOCK ARROW", false], ['PS-592C|18|24||2 HMP', false]]) assert.equal(aloft(parse(t)), up, t);
});
test('a blade runs along the street it names', () => {
  for (const [a, b] of [['PRINCE ST (SOHO-CAST IRON HISTORIC DIST)', 'Prince Street'], ['W HOUSTON STREET (NOHO', 'West Houston Street'], ['7 AV', 'Seventh Avenue'], ['AVENUE OF THE AMERICAS', '6th Avenue'], ['E 42 ST', 'East 42nd Street'], ['ROOSEVELT AVE', 'Roosevelt Avenue'], ["ST MARK'S PL", 'Saint Marks Place']]) assert.equal(spell(a), spell(b), a);
  const E = [{ name: 'Broadway', pts: [0, -100, 0, 0, 0, 100] }, { name: 'Prince Street', pts: [-100, 0, 100, 0] }, { name: 'Prince Street', pts: [-100, 500, 100, 600] }], up = (a) => Math.abs(Math.sin(a)); assert.ok(up(blade(E, 'BROADWAY', 8, 8)) < 1e-9 && up(blade(E, 'PRINCE ST', 8, 8)) > 1 - 1e-9); assert.equal(blade(E, 'MOTT ST', 8, 8), null); assert.equal(blade(E, 'PRINCE ST', 300, 300), null, 'too far away');
});
test('the signs of a corner are put together: posts, plates one above the other, blades that cross once the streets are known, boards on arms', async () => {
  await import('./lib/hook.mjs'); const pen = new Proxy({ measureText: (t) => ({ width: t.length * 3 }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true }), had = [globalThis.document, globalThis.FontFace];
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen }), fonts: { add() {} } }; globalThis.FontFace = class { load() { return Promise.resolve(this); } };
  try {
    const { createSigns } = await import('../src/walk/signs.js'), posts = {}, streets = { on: { add: [], drop: [] }, tiles: new Map(), chunks: new Map(), kerb: (x, y) => Math.min(-x, -y) - 4 }, plate = (t, a) => ({ t, a });
    const things = { ready: Promise.resolve(), kindOf: () => ({}), sort: (n) => ({ rows: new Map(), add: (k, R) => { posts[n] = R; }, drop: () => { posts[n] = []; }, flush() {} }) }, renderer = { copyTextureToTexture() {}, getContext: () => ({}), properties: { get: () => ({}) } };
    const c = { i: 0, j: 0, ox: -60, oy: -60, tile: 't', signs: [], posts: [-30, -5, 0.05, -5, -13, 0.05, -9, -9, 0.4], props: { signals: [-5, -5, 0, 0, 0, 0], lamps: [-4.5, -14, 0, 0] }, poles: [
      { x: -30, y: -5, on: 0, plates: [plate('PS-3G|12|18||NO STANDING ANYTIME <->', -1.6), plate('PS-9A|18|6||PAY BY CELL', -1.5), plate('PS-592C|12|18||2 HMP COMMERCIAL VEHICLES ONLY <->', 1.6)] },
      { x: -6, y: -6, on: 3, plates: [plate('SN-1|30|9||PRINCE ST', 0.4), plate('SN-2|30|9||BROADWAY', 0.4), plate('R6-1|36|12|L|ONE WAY ARROW', 0)] },
      { x: -5, y: -13, on: 0, plates: [plate("SR-1769|120|36||BROADWAY BUS LANE 7AM-6PM W/ 6 O'CLOCK ARROW", 1.57)] },
      { x: -40, y: -5, on: 3, plates: [plate('R1-1|30|30||STOP', 1.6)] }] };
    streets.chunks.set('0,0', c); const S = createSigns({ streets, quality: 'high', renderer, things }), run = async (n) => { for (let i = 0; i < n; i++) { S.update({ player: { x: 0, y: 0 } }); await 0; } }, list = () => { const o = []; S.plates.meshes.forEach((m) => { const A = m.geometry.getAttribute('pA').data.array; for (let i = 0; i < m.geometry.instanceCount; i++) o.push(A.slice(i * 12, i * 12 + 12)); }); return o; };
    streets.on.add.forEach((f) => f(c)); await new Promise((q) => setTimeout(q, 5)); await run(120); let P = list(); assert.equal(P.length, 8, 'every plate is there');
    const wide = (w) => P.filter((v) => Math.abs(v[4] * 2 - w * 0.0254) < 1e-4), one = P.filter((v) => Math.hypot(v[0] + 30, v[1] + 5) < 0.1), same = one.filter((v) => Math.sin(v[3]) < 0).sort((a, b) => a[2] - b[2]); assert.equal(one.length, 3); assert.equal(same.length, 2);
    assert.ok(same[0][2] + same[0][5] <= same[1][2] - same[1][5] + 1e-6 && same[0][2] - same[0][5] > 2, 'two plates on one side stand one above the other, over the heads'); const [board] = wide(120); assert.ok(board[2] - board[5] > 4.2 && streets.kerb(board[0], board[1]) < -1, `the board hangs over the road ${board}`);
    assert.equal(posts.railpost.length, 2); const hard = () => c.posts.filter((v, i) => i % 3 === 0).sort((a, b) => a - b); assert.deepEqual(hard(), [-40, -30, -9, 1e7], 'a post is in the way where one is drawn, and nowhere else'); assert.equal(posts.post.length, 2, 'the lamp carries the arm and its tie, no post'); assert.ok(P.filter((v) => Math.hypot(v[0] + 5, v[1] + 5) < 0.7).length === 3, 'the signal carries its three');
    streets.tiles.set('t', { edges: [{ name: 'Broadway', pts: [0, -100, 0, 100] }, { name: 'Prince Street', pts: [-100, 0, 100, 0] }] }); await run(12); P = list(); assert.equal(P.length, 8); assert.deepEqual(hard(), [-40, -30, -9, 1e7]); const [p, b] = wide(30); assert.ok(Math.abs(Math.cos(p[3] - b[3])) < 1e-3, 'the blades cross');
    streets.on.drop.forEach((f) => f(c)); await run(2); assert.equal(list().length, 0, 'and all go with their block'); S.dispose();
  } finally { [globalThis.document, globalThis.FontFace] = had; }
});
// what the houses say once they are there: a shop in every front of the made-up street, and a stand under the first two windows of each
const said = (c, n = 1e9) => { const o = []; for (let i = 0; i < c.fronts.length && o.length < n; i += 11) { const [ax, ay, bx, by] = c.fronts.slice(i, i + 4), l = Math.hypot(bx - ax, by - ay); o.push({ x: (ax + bx) / 2, y: (ay + by) / 2 + 0.6 * Math.sign(ay), nx: (by - ay) / l, ny: (ax - bx) / l }); } return o; };
const plainBlock = (i, more) => { const c = block(i, more); for (let k = 6; k < c.fronts.length; k += 11) c.fronts[k] = 0; return c; }, WALL = /^(planter|crate|board)/;
test('the houses say which fronts are shops, and things at the wall make room for what a shop puts out itself', () => {
  let less = 0, more = 0, wall = 0; for (let i = 0; i < 14; i++) {
    const c = plainBlock(i), a = dress(c, W, floorOf(c)), S = said(c), n = c.fronts.length / 11; assert.equal(learn(c, S.map((s) => ({ ...s, ny: -s.ny }))), 0, 'a shop on the other side of the wall is another one'); assert.equal(learn(c, S), n); assert.equal(learn(c, S), 0, 'only once'); assert.ok(frontsOf(c).every((f) => f.shop));
    const b = dress(c, W, floorOf(c)), all = [...b.rows, ...b.day], at = all.filter((r) => WALL.test(r[9].kind) && Math.abs(r[1]) > 9.2); less += a.day.length; more += b.day.length; wall += at.length;
    const d = dress(c, W, floorOf(c), { taken: (x, y) => Math.abs(y) > 9.2 }); assert.equal([...d.rows, ...d.day].filter((r) => WALL.test(r[9].kind) && Math.abs(r[1]) > 9.2).length, 0); assert.ok(d.rows.length + d.day.length >= all.length - at.length - 3, 'the others stay');
  } assert.ok(more > less + 40 && wall > 20, `${less} things of shops before, ${more} after, ${wall} at the wall`);
});
test('a block is done again when its houses come, and only then', async () => {
  const pen = new Proxy({ measureText: (t) => ({ width: t.length * 3 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true }), had = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen, style: {} }) };
  try {
    const { createProps } = await import('../src/walk/props.js'), { createGaze } = await import('../src/walk/kit.js'), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); none.setAttribute('kind', new THREE.Float32BufferAttribute([], 1)); none.setIndex([]);
    const c = plainBlock(4, { posts: [], tops: [], body: { geometry: none }, ang: 0, tile: 't', poles: [] }), streets = { on: { add: [], drop: [] }, tiles: new Map(), chunks: new Map([['0', c]]), version: 1, ...W }; let H = null, asked = 0; const lit = new THREE.Texture();
    const lamps = { add() {}, drop() {}, update() {} }, P = createProps({ streets, lamps, quality: 'high', houses: () => H, load: () => Promise.resolve([M.high, { a: lit, n: lit, g: lit }]) }), ctx = { dt: 0.3, now: 0, t: 0, player: { x: 50, y: 0 }, gaze: createGaze(), env: { night: 0, skyColor: new THREE.Color(1, 1, 1), sunIntensity: 3 } };
    const run = () => { for (let i = 0; i < 60; i++) { ctx.now += 300; ctx.t += 0.3; P.update(ctx); } assert.equal(P.left, 0); return { stay: P.herds.stay.rows.get('4,4') || [], day: P.herds.day.rows.get('4,4') || [] }; }; P.at(12, 3); streets.on.add.forEach((f) => f(c)); await P.things.ready; const a = run(); assert.ok(a.stay.length > 15);
    H = { shops: () => (asked++, said(c)), near: (x, y) => said(c).filter((s) => Math.hypot(s.x - x, s.y - y) < 12).map((s) => ({ x: s.x + s.nx * 0.5, y: s.y + s.ny * 0.5, h: 0, l: 4, w: 0.9 })) }; const b = run(), n = c.posts.length; assert.ok(b.day.length > a.day.length + 3, `${a.day.length} ${b.day.length}`); assert.ok(asked > 3);
    for (const r of [...b.stay, ...b.day]) if (WALL.test(r[9].kind)) assert.ok(!H.near(r[0], r[1]).some((q) => Math.abs(r[0] - q.x) < q.l / 2 && Math.abs(r[1] - q.y) < q.w / 2), `${r[9].kind} stands in a stand`);
    const d = run(); assert.equal(d.stay, b.stay, 'nothing new, nothing done'); assert.equal(c.posts.length, n);
    // taken through props, with the block laid again hour by hour: gone in every list, and at the end all is as it was
    const solid = () => { const o = []; for (let i = 0; i < c.posts.length; i += 3) if (c.posts[i + 2] > 0 && c.posts[i] < 1e6) o.push(`${c.posts[i].toFixed(3)} ${c.posts[i + 1].toFixed(3)} ${c.posts[i + 2].toFixed(3)}`); return o.sort(); }, drawn = () => { let k = 0; for (const s of P.things.sorts) for (const q of s.blocks.values()) for (const i of q.ids) if (!P.things.pool.gone[i]) k++; return k; }, was = solid(), all = drawn();
    const T = []; for (let x = 0; x < 110; x += 4) for (const y of [7, -7]) { const t = P.take(x, y, null, 3); if (t) T.push(t); } assert.ok(T.length > 25 && solid().length < was.length && drawn() === all - T.length); const less = solid(); P.at(23, 3); run(); P.at(12, 3); run(); assert.deepEqual(solid(), less, 'laid twice again, still gone'); assert.equal(drawn(), all - T.length); assert.equal(P.giveBack(), T.length); assert.deepEqual(solid(), was); assert.equal(drawn(), all);
    streets.on.drop.forEach((f) => f(c)); P.dispose();
  } finally { globalThis.document = had; }
});
test('another day is chosen in the running game: wreaths, stars and fir trees come and go with their light and their obstacles', async () => {
  const pen = new Proxy({ measureText: (t) => ({ width: t.length * 3 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true }), had = globalThis.document, { year, dayOf } = await import('../src/year.js');
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => pen, style: {} }) };
  try {
    const { createProps } = await import('../src/walk/props.js'), { createGaze } = await import('../src/walk/kit.js'), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.Float32BufferAttribute([], 3)); none.setAttribute('kind', new THREE.Float32BufferAttribute([], 1)); none.setIndex([]); year.jump({ season: 'summer' });
    const luck = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }; let sx = 30; while (luck(Math.fround(sx), 7) < 0.87) sx += 0.25; const I = [0, 4, 8, 12, 16].find((i) => luck(i / 4, 1) < 0.7), c = block(I, { posts: [], tops: [], body: { geometry: none }, ang: 0, tile: 't', poles: [], wood: new Float32Array(0) }); c.props.signals = new Float32Array([sx, 7, 0, 0, 5, 1]); c.props.lamps = new Float32Array([25, 6.6, -1.57, 0, 55, 6.6, -1.57, 0, 90, -6.6, 1.57, 0]);
    const lit = new Set(), streets = { on: { add: [], drop: [] }, tiles: new Map(), chunks: new Map([['0', c]]), version: 1, ...W }, tex = new THREE.Texture(), P = createProps({ streets, lamps: { add: (k) => lit.add(k), drop: (k) => lit.delete(k), update() {} }, quality: 'high', houses: () => null, load: () => Promise.resolve([M.high, { a: tex, n: tex, g: tex }]) }), ctx = { dt: 0.3, now: 0, t: 0, player: { x: 50, y: 0 }, gaze: createGaze(), env: { night: 0, skyColor: new THREE.Color(1, 1, 1), sunIntensity: 3 } };
    const run = () => { for (let i = 0; i < 60; i++) { ctx.now += 300; ctx.t += 0.3; P.update(ctx); } assert.equal(P.left, 0); let big = 0; for (let i = 0; i < c.posts.length; i += 3) if (c.posts[i] < 1e6 && c.posts[i + 2] === 0.72) big++; const n = (h) => P.herds[h].rows.get(`${I},4`)?.length || 0; return [n('firs'), n('feast0') + n('feast1'), big, lit.has(`${I},4f`)]; };
    P.at(12, 3); streets.on.add.forEach((f) => f(c)); await P.things.ready; streets.chunks.set('9,9', { i: 9, j: 9 }); /* a block that is still on its way */ const late = block(24, { posts: [], tops: [] }); streets.chunks.set('24,4', late); /* and one that is there, of which this one has not heard yet */ const bare = run(), rows = P.herds.stay.rows.get(`${I},4`).length; assert.deepEqual(bare, [0, 0, 0, false]); year.jump({ season: dayOf(11, 10) }); const full = run(); assert.deepEqual(full, [1, 3, 5, true]); assert.equal(late.posts.length, 0, 'nothing is put up in a block before its turn'); assert.ok(!P.herds.firs.rows.get('24,4')); year.jump({ season: dayOf(11, 29) }); assert.deepEqual(run(), [0, 3, 0, false], 'after Christmas only the wreaths');
    year.jump({ season: 'summer' }); assert.deepEqual(run(), bare); assert.equal(P.herds.stay.rows.get(`${I},4`).length, rows, 'as before'); year.jump({ season: dayOf(11, 10) }); assert.deepEqual(run(), full, 'and again'); streets.on.drop.forEach((f) => f(c)); P.dispose();
  } finally { year.jump({ season: 'date' }); globalThis.document = had; }
});
test('nothing is put onto small carts and fir stands', () => {
  const c = block(2, { stalls: [[33, 7.25, 0.15, -Math.PI / 2, 1]], firs: [[70, 7.25, 0.15, -Math.PI / 2, 1]] }), F = floorOf(c), D = dress(c, W, F), N = rubbish(c, W, F, { hour: 23, day: 3 }); assert.ok(!F.free(33.9, 7.2, 0.1) && !F.free(72.6, 7.2, 0.1) && F.free(38, 7.2, 0.1));
  for (const r of [...D.rows, ...D.day, ...N.rows]) if (!/^(litter|leaves)/.test(r[9].kind) && r[1] > 6) assert.ok(Math.hypot(r[0] - 33, r[1] - 7.25) > 1 && !(Math.abs(r[0] - 70) < 2.8 && Math.abs(r[1] - 7.25) < 0.8), `${r[9].kind} at ${r[0].toFixed(1)}`);
});
test('the plain shapes still stand in when the files are missing', () => {
  for (const n of ['lamps', 'hydrants', 'mail', 'bins', 'benches', 'stops', 'head', 'news', 'carts', 'rails', 'signal1']) for (const low of [false, true]) { const q = oldShape(n, low); assert.ok(q.geos.length && q.geos.every((g) => g.index.count > 0), n); }
  const G = new THREE.Group(), P = oldPosts(G); P.rail.add('0,0', [[1, 2, 0.15, 0, 1, undefined, undefined, undefined, 3.05]]); P.rail.flush(0, 0, null); assert.equal(G.children.length, 2, 'posts for the signs'); assert.ok(oldRow('news', [1, 2, 3, 0, 1, 1, 1, 1, 1, { kind: 'news2', paper: 2 }]).slice(0, 5).every(Number.isFinite));
});
test('a thing that was taken is gone for every camera, stays gone when its block is laid again, and comes back as it was', async () => {
  const group = new THREE.Group(), tex = () => new THREE.Texture(), T = createThings({ quality: 'high', group, load: async () => [M.high, { a: tex(), n: tex(), g: tex() }] }), bins = T.sort('basket', { turn: 6.28, lean: 0.07, shift: 0.1 }), bags = T.sort('bag0'); assert.equal(await T.ready, true);
  const rows = [[5, 0, 0.15, 0, 1], [8, 1, 0.15, 0, 1], [11, -1, 0.15, 0, 1]], sacks = [[8.4, 1.3, 0.15, 0, 1, 1, 1, 1, 1, { kind: 'bag1' }]]; bins.add('a', rows); bags.add('a', sacks); T.update(0, 0);
  const cam = new THREE.PerspectiveCamera(60, 1.8, 0.1, 500); cam.up.set(0, 0, 1); cam.position.set(0, 0, 1.7); cam.lookAt(10, 0, 1); cam.updateMatrixWorld(); const e = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, L = new List(), sees = (o) => look(T.pool, L, e, cam.position, o).copies, eye = sees({}), sun = sees({ bits: 1 }); assert.equal(eye, 4); assert.equal(sun, 4);
  assert.equal(T.take(8, 1, 'basket', 0.01), null); assert.equal(T.take(8, 1, 'hydrant', 5), null); const v = T.pool.v, t = T.take(8, 1, 'basket'); assert.equal(t.name, 'basket'); assert.ok(Math.hypot(t.x - 8, t.y - 1) < 0.1 && T.pool.v > v); assert.equal(t.matrix.length, 16); assert.equal(t.look.length, 8); assert.ok(Math.abs(t.matrix[14] - 0.15) < 1e-6); assert.equal(sees({}), 3); assert.equal(sees({ bits: 1 }), 3); assert.equal(sees({ from: 2, scale: 0.5 }), 3, 'the mirror too'); assert.equal(T.standing(['basket'], 8, 1, 6).length, 2); assert.notEqual(T.take(8, 1, null, 1).name, 'basket', 'not twice'); assert.equal(T.taken.length, 2);
  T.update(0, 0); T.pool.hid.fill(0); assert.equal(sees({}), 2, 'its flag is another than the one of the houses'); bins.add('a', rows.map((r) => [...r])); T.update(0, 0); assert.equal(sees({}), 2, 'the block was laid again'); bins.drop('a'); T.update(0, 0); bins.add('a', rows); for (let i = 0; i < 40; i++) T.pool.grow(T.pool.max + 16); T.update(0, 0); assert.equal(sees({}), 2, 'gone and come back, and more room');
  assert.equal(t.giveBack(), true); assert.equal(t.giveBack(), false); assert.equal(sees({}), 3); assert.deepEqual(T.take(8, 1, ['basket', 'better']).matrix, t.matrix, 'exactly where it was'); assert.equal(T.giveBack(), 2); assert.equal(sees({}), 4); assert.equal(T.giveBack(), 0);
});
test('its round obstacle goes with it, also the one of a list laid anew, and none comes back that its list has given up', () => {
  const near = (c, x, y) => { let n = 0; for (let i = 0; i < c.posts.length; i += 3) if (Math.hypot(c.posts[i] - x, c.posts[i + 1] - y) < 0.3) n++; return n; }, chunk = () => ({ posts: [5, 0, 0.3, 8, 1, 0.3, 8.6, 1, 0.3], tops: [] }), c = chunk(), chunks = new Map([['a', c]]), things = []; const T = { take(x, y) { const t = { name: 'cone', x, y, z: 0, matrix: [1, 0], giveBack: () => things.includes(t) && !!things.splice(things.indexOf(t), 1) }; things.push(t); return t; }, giveBack() { for (const t of [...things]) t.giveBack(); }, standing: () => [] }, way = makeWay({ chunks }, T);
  let t = way.take(8, 1); assert.deepEqual([near(c, 8, 1), near(c, 8.6, 1), near(c, 5, 0)], [0, 1, 1], 'only its own'); const n = c.posts.length; t.giveBack(); assert.deepEqual(c.posts.slice(0, 9), chunk().posts); assert.ok(c.posts.length > n, 'the block is sorted again'); assert.equal(t.giveBack(), false);
  t = way.take(8, 1); const d = chunk(); chunks.set('a', d); way.clear(d); assert.equal(near(d, 8, 1), 0, 'the block came anew'); d.posts[3] = 1e7; d.posts[5] = 0; d.posts.push(8, 1, 0.3); way.clear(d); assert.equal(near(d, 8, 1), 0, 'the list was laid anew'); t.giveBack(); assert.equal(near(d, 8, 1), 1, 'one, not two'); assert.equal(d.posts[3], 1e7);
});
test('what still stands keeps its obstacle: the tree over the leaves, the pole of a bicycle, the rest of a heap; and nothing invisible is left behind', async () => {
  const tex = () => new THREE.Texture(), T = createThings({ quality: 'high', group: new THREE.Group(), load: async () => [M.high, { a: tex(), n: tex(), g: tex() }] }), lists = Object.fromEntries(['basket', 'lamp', 'parkbench', 'news', 'bag0', 'cone'].map((n) => [n, T.sort(n, { turn: 0.03, lean: 0 })])); assert.equal(await T.ready, true);
  const c = { posts: [], tops: [], wood: new Float32Array([0, 0, 0, 10]), trees: new Float32Array(0), poles: [{ x: 10, y: 0, on: 0 }] }, way = makeWay({ chunks: new Map([['a', c]]) }, T), post = (...p) => c.posts.push(...p), at = (x, y, r = 0.05) => { let n = 0; for (let i = 0; i < c.posts.length; i += 3) if (c.posts[i + 2] > 0 && Math.hypot(c.posts[i] - x, c.posts[i + 1] - y) < r) n++; return n; }, put = (n, rows) => { lists[n].add(n, rows); T.update(0, 0); };
  post(0, 0, 0.2, 10, 0, 0.05, 20, 0, 0.2); put('cone', [[0, 0.02, 0.15, 0, 1, 1, 1, 1, 1, { kind: 'leaves0' }], [10, 0.17, 0.15, 0, 1, 1, 1, 1, 1, { kind: 'bike0' }], [20.2, 0.1, 0.15, 0, 1, 1, 1, 1, 1, { kind: 'bag0' }]]); put('lamp', [[20, 0, 0.15, 0, 1]]);
  assert.ok(way.take(0, 0, 'leaves0') && way.take(10, 0, 'bike0') && way.take(20.2, 0.1, 'bag0')); assert.deepEqual([at(0, 0), at(10, 0), at(20, 0)], [1, 1, 1], 'tree, pole and lamp are still solid'); way.giveBack();
  // a park bench across the way: an obstacle at each end
  const h = 0.7, ends = [-0.8, 0.8].map((o) => [30 - Math.sin(h) * o, Math.cos(h) * o]); post(30, 0, 0.5); for (const e of ends) post(...e, 0.42); put('parkbench', [[30, 0, 0.15, h, 1]]); let t = way.take(30, 0, 'parkbench'); assert.ok(t && !at(30, 0, 1.2), 'nothing invisible stays'); t.giveBack(); assert.equal(at(30, 0, 1.2), 3);
  // two newspaper boxes: one obstacle for the pair, one each
  post(40, 0, 0.4, 39.73, 0, 0.27, 40.27, 0, 0.27); put('news', [-1, 1].map((s) => [40 + s * 0.27, 0, 0.15, 0, 1, 1, 1, 1, 1, { kind: 'news1' }])); t = way.take(39.73, 0, 'news1'); assert.deepEqual([at(39.73, 0), at(40, 0), at(40.27, 0)], [0, 0, 1]); t.giveBack(); assert.deepEqual([at(39.73, 0), at(40, 0), at(40.27, 0)], [1, 1, 1]);
  // heaps of all sizes: something is in the way while one of its bags is there, nothing when all are gone, and all of it again in the end
  for (let n = 1; n < 16; n++) for (let q = 0; q < 6; q++) {
    const H = heap([60 + n, q, 0, 0, 1], n, q, { extras: false }), n0 = c.posts.length; put('bag0', H.rows); for (const p of H.posts) post(p[0], p[1], p[2]); const all = () => H.posts.filter((p) => at(p[0], p[1], 1e-6)).length, k = all(), kinds = ['bag0', 'bag1', 'bag2', 'bag3'], first = way.take(H.rows[0][0], H.rows[0][1], kinds, 0.2); assert.ok(first); if (n > 6) assert.equal(all(), k, `one of ${n} bags is not the heap`);
    for (let i = 1; i < n; i++) assert.ok(way.take(60 + n, q, kinds, 6), `bag ${i} of ${n}`); assert.equal(all(), 0, `a heap of ${n} leaves something invisible`); first.giveBack(); way.giveBack(); assert.equal(all(), k); c.posts.length = n0; put('bag0', []);
  }
});
test('what comes out from behind a corner is asked for every fourth frame, and once more from half a second ahead', async () => {
  const group = new THREE.Group(), tex = () => new THREE.Texture(), T = createThings({ quality: 'high', group, load: async () => [M.high, { a: tex(), n: tex(), g: tex() }] }), far = T.sort('basket'); await T.ready; far.add('a', Array.from({ length: 3000 }, (_, i) => [60 + (i % 60), -40 + Math.floor(i / 60) * 1.6, 0.15, 0, 1])); far.add('b', Array.from({ length: 60 }, (_, i) => [24 + (i % 12), -6 + Math.floor(i / 12), 0.15, 0, 1])); let asked = new Map(), f = 0, wall = () => true; T.hide = (x, y) => { asked.set(`${x.toFixed(2)},${y.toFixed(2)}`, f); return wall(x, y); };
  for (; f < 80; f++) T.update(0, 0); const near = () => { let n = 0; for (let i = 0; i < T.pool.top; i++) if (T.pool.at[i * 4] < 40) n += T.pool.hid[i]; return n; }; assert.equal(near(), 60); asked = new Map(); for (let k = 0; k < 8; k++, f++) T.update(0, 0); let n = 0; for (const k of asked.keys()) if (+k.split(',')[0] < 40) n++; assert.equal(n, 60, 'all of the near ones within eight frames');
  wall = () => false; for (let k = 0; k < 8; k++, f++) T.update(0, 0); assert.equal(near(), 0, 'and they are back at once');
  wall = () => true; for (let k = 0; k < 90; k++, f++) T.update(0, 0); assert.equal(near(), 60); wall = (x, y) => y > -5.5; let y = 0; for (let k = 0; k < 40; k++, f++) { y += 0.05; T.update(0, y); } let out = 0; for (let i = 0; i < T.pool.top; i++) if (T.pool.at[i * 4] < 40 && T.pool.at[i * 4 + 1] < -4.2 && !T.pool.hid[i]) out++; assert.ok(out >= 12, `${out} are shown before the eye is there`);
});
test('heaps of leaves lie at the kerb when leaves lie in the streets, a few old ones the rest of the year', async () => {
  const tex = () => new THREE.Texture(), T = createThings({ quality: 'high', group: new THREE.Group(), load: async () => [M.high, { a: tex(), n: tex(), g: tex() }] }), S = T.sort('mixed'); await T.ready; S.add('a', Array.from({ length: 200 }, (_, i) => [i * 1.7, 3 + (i % 5), 0.15, 0, 1, 1, 1, 1, 1, { kind: i < 160 ? 'leaves0' : 'basket' }]));
  const n = () => { T.update(0, 0); let a = 0; for (let i = 0; i < T.pool.top; i++) if (T.pool.kind[i]) a++; return a; }; assert.equal(n(), 200); T.fallen(0); const few = n(); assert.ok(few >= 41 && few < 60, `${few}`); T.fallen(0.5); const half = n(); assert.ok(half > 100 && half < 140, `${half}`); T.fallen(1); assert.equal(n(), 200);
});
test('the tables in the parking lane follow the chosen day: they come in April with what one bumps into, the cars leave for them, and in winter it is the other way round', async () => {
  await import('./lib/town.mjs'); const { createFacts } = await import('../src/walk/facts-set.js'), { createTraffic } = await import('../src/walk/traffic.js'), { outside } = await import('../src/walk/facts.js'), { year } = await import('../src/year.js'), c = { i: 1, j: 2, posts: [], tops: [], facts: [], decks: [20, 5, 0, 0.3], props: { cars: [21, 5.4, 0.3, 0.2, 34, 9, 0.3, 0.7] } };
  const streets = { on: { add: [], drop: [] }, chunks: new Map([['1,2', c]]), tiles: new Map(), get: () => null, kerb: () => -2, clear: () => 1 }, ctx = { player: { x: 0, y: 0 } }, posts = () => c.posts.filter((v, i) => i % 3 === 0 && v < 1e6 && c.posts[i + 2] > 0).length;
  try { year.jump({ season: 'winter' }); assert.ok(!outside()); assert.ok(outside(3) && outside(10) && !outside(11) && !outside(2)); const F = createFacts({ streets, quality: 'high' }), T = createTraffic({ streets, quality: 'low', buses: null }); streets.on.add.forEach((f) => f(c)); const cars = T.parked.get('1,2'), day = () => { F.update(ctx); T.tables(); return [!!F.flocks.dineout?.rows.has('1,2'), posts(), cars[0].off, cars[1].off]; };
    assert.deepEqual(day(), [false, 0, false, false]); year.jump({ season: 'summer' }); assert.deepEqual(day(), [true, 5, true, false]); year.jump({ season: 'winter' }); assert.deepEqual(day(), [false, 0, false, false]); cars[0].off = true; /* somebody drove off in it */ year.jump({ season: 'summer' }); assert.deepEqual(day(), [true, 5, true, false]); year.jump({ season: 'winter' }); assert.deepEqual(day(), [false, 0, true, false], 'it does not come back'); F.dispose(); } finally { year.jump({ season: 'date' }); }
});
test('the parasols of the restaurants open in May and are away in winter, also when the day is chosen in the running game', async () => {
  const { createFacts } = await import('../src/walk/facts-set.js'), { year } = await import('../src/year.js'), c = { i: 1, j: 2, posts: [], facts: ['cafe', 3, 3, 0.15, 0, 1, 'shade', 3, 3, 0.15, 0, 1] }, streets = { on: { add: [], drop: [] }, chunks: new Map([['1,2', c]]) }, there = (F) => [F.flocks.cafe.rows.has('1,2'), F.flocks.shade.rows.has('1,2')];
  try { year.jump({ season: 'winter' }); const F = createFacts({ streets, quality: 'high' }), ctx = { player: { x: 0, y: 0 } }; streets.on.add.forEach((f) => f(c)); F.update(ctx); assert.deepEqual(there(F), [true, false]); year.jump({ season: 'summer' }); F.update(ctx); assert.deepEqual(there(F), [true, true]); year.jump({ season: 'winter' }); F.update(ctx); assert.deepEqual(there(F), [true, false]); F.dispose(); } finally { year.jump({ season: 'date' }); }
});
test('the iron fence round a tree bed is in the way of whoever walks there: he goes round it', () => {
  const wood = new Float32Array(Array.from({ length: 24 }, (_, i) => [6 + i * 3.7, 6.9, 0, 10]).flat()), D = dress(block(3, { wood }), W, floorOf(block(3, { wood }))), G = D.rows.filter((r) => r[9].kind === 'guard'); assert.ok(G.length > 3, `${G.length} fences`);
  for (const [x, y, , h] of G) for (let u = -0.45; u <= 0.45; u += 0.15) for (let v = -1.15; v <= 1.15; v += 0.23) { const a = x + Math.cos(h) * u - Math.sin(h) * v, b = y + Math.sin(h) * u + Math.cos(h) * v; assert.ok(D.posts.some((p) => Math.hypot(p[0] - a, p[1] - b) < p[2]), `${u} ${v} is open`); }
});
test('a banner over the sidewalk reads the right way round from both sides', () => {
  for (const q of ['high', 'low']) { const g = model(q).lods[0], P = g.attributes.position.array, U = g.attributes.uv.array, I = g.index.array, count = () => { const o = [0, 0]; for (const [key, [at, n]] of Object.entries(g.userData.parts)) if (/^banner\./.test(key)) for (let t = at; t < at + n; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], e = (i, k) => P[i * 3 + k] - P[a * 3 + k]; if (Math.hypot(e(b, 1) * e(c, 2) - e(b, 2) * e(c, 1), e(b, 2) * e(c, 0) - e(b, 0) * e(c, 2), e(b, 0) * e(c, 1) - e(b, 1) * e(c, 0)) < 0.03) continue; o[(U[b * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1]) - (U[b * 2 + 1] - U[a * 2 + 1]) * (U[c * 2] - U[a * 2]) > 0 ? 1 : 0]++; } return o; };
    const [a, b] = count(); assert.ok(a > 10 && a === b, `${a} ${b}`); assert.ok(readable(g) > 10); assert.deepEqual(count(), [a + b, 0]); assert.equal(readable(g), 0, 'once is enough'); }
});
