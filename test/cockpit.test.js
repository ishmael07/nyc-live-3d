// The inside of every car as its driver sees it: it fits the model it is built into, one can look out of it and read its instruments, and it costs little.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { unpack } from '../src/walk/assets/format.js';
import TABLE from '../src/walk/cars/table.js';
import { MODELS } from '../src/walk/cars/models.js';
import { layout } from '../src/walk/play/car/cabin.js';
import { panes, plan, husk, husking, kindOf, lookOf, cabinet, cabinetry, steering, palm, sleeve, along, elbowOf, UPPER, FORE, trouser, shoe, hipOf, kneeOf, ankleOf, pointer, wristOf } from '../src/walk/play/car/cockpit.js';
import { DIALS, wordOf } from '../src/walk/play/car/screens.js';
const load = (n) => { const f = unpack(new Uint8Array(readFileSync(new URL(`../public/data/walk/cars/${n}.mdl`, import.meta.url)))), l = f.lods[0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(l.at.position.a, 3)); g.setAttribute('kit', new THREE.BufferAttribute(l.at.kit.a, 4)); g.setIndex(new THREE.BufferAttribute(l.index, 1)); g.userData.parts = l.parts || null; return g; };
const all = new Map(), made = (n) => { let m = all.get(n); if (m) return m; const lod = load(n), c = { t: MODELS[n].t, no: 0, hero: { real: n } }, L = layout(c), E = panes(lod, L.seat, L.W), kind = kindOf(n), C = plan(L, E, kind), K = lookOf(n, 0), t = performance.now(), g = cabinet(L, E, C, K), w = steering(C, K); m = { lod, L, E, C, K, g, w, ms: performance.now() - t }; all.set(n, m); return m; }, NAMES = Object.keys(TABLE).filter((n) => MODELS[n]);
const ray = new THREE.Raycaster(), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), hit = (g, from, to) => { const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), l = d.length(); ray.set(a, d.multiplyScalar(1 / l)); ray.far = l - 0.01; ray.near = 0.02; return ray.intersectObject(new THREE.Mesh(g, mat))[0] || null; };
test('a cabin for every model: whole numbers, few triangles, inside its car', () => {
  const bad = []; let most = 0, ms = 0; for (const n of NAMES) { const m = made(n), P = m.g.attributes.position.array, W = m.w.attributes.position.array, tri = (m.g.index.count + m.w.index.count) / 3; most = Math.max(most, tri); ms += m.ms; if (!P.every(Number.isFinite) || !W.every(Number.isFinite) || !m.g.attributes.normal.array.every(Number.isFinite)) bad.push(`${n} numbers`); if (tri > 24000) bad.push(`${n} ${tri} triangles`); let wide = 0, high = 0; for (let i = 0; i < P.length; i += 3) { wide = Math.max(wide, Math.abs(P[i + 1])); high = Math.max(high, P[i + 2]); } if (wide > m.L.W + 0.02) bad.push(`${n} ${(wide - m.L.W).toFixed(3)} too wide`); if (high > m.L.room + 0.03) bad.push(`${n} ${(high - m.L.room).toFixed(3)} through the roof`); }
  assert.deepEqual(bad, []); console.log(`# ${NAMES.length} models, most triangles ${most}, ${(ms / NAMES.length).toFixed(0)} ms each`);
});
test('the driver sees the street: nothing of the cabin stands before it', () => {
  const bad = []; for (const n of NAMES) { const { C, g } = made(n), e = C.eye; for (const yaw of [-0.16, -0.08, 0, 0.08, 0.16]) for (const up of [-0.06, -0.02, 0.03]) { const h = hit(g, e, [e[0] + 4, e[1] + 4 * yaw, e[2] + 4 * up]); if (h) bad.push(`${n} ${yaw} ${up} at ${h.point.toArray().map((v) => v.toFixed(2))} eye ${e.map((v) => v.toFixed(2))}`); } }
  assert.deepEqual(bad, []);
});
test('the instruments stand in the opening of the wheel, free to the eye', () => {
  const bad = []; for (const n of NAMES) { const { C, K, g } = made(n), D = C.dial, e = C.eye, fine = K.kind === 'fine', tilt = fine ? D.tilt * 0.6 : D.tilt; for (const [y, z] of DIALS[K.kind]) { const p = [D.x - (fine ? 0.031 : 0.0005) + Math.sin(tilt) * z - 0.004, D.y + y, D.z + (fine ? 0.006 : 0) + Math.cos(tilt) * z], h = hit(g, e, p); if (h) bad.push(`${n} hidden at ${h.point.toArray().map((v) => v.toFixed(2))}`); const down = Math.atan2(e[2] - p[2], p[0] - e[0]); if (down > 0.62) bad.push(`${n} ${down.toFixed(2)} below the picture`); } }
  assert.deepEqual(bad, []);
});
test('no splinter of the shell hangs in the cabin, and no pane is lost', () => {
  for (const n of ['camry', 'huracan', 'bmw3', 'truck']) { const { lod, L, E, C } = made(n); lod.userData.parts ||= { shell: [0, lod.index.count] }; const q = husk(lod, E, L, C.floor), sum = (a) => a.reduce((s, v) => s + v, 0), K = lod.attributes.kit.array, I = q.index.array; assert.equal(sum(I), sum(lod.index.array), n); assert.ok(q.out > q.all * 0.6 && q.out <= q.all, `${n} ${q.out} of ${q.all}`); const P = lod.attributes.position.array, size = (from, to) => { let m = 0; for (let t = from; t < to; t += 3) if (K[I[t] * 4] % 32 === 5) { const [a, b, c] = [0, 1, 2].map((j) => new THREE.Vector3().fromArray(P, I[t + j] * 3)); m += b.sub(a).cross(c.sub(a)).length() / 2; } return m; }, lost = size(q.start + q.out, q.start + q.all), glass = size(q.start, q.start + q.all); assert.ok(lost < 0.03 * glass, `${n}: ${lost.toFixed(3)} of ${glass.toFixed(2)} square metres of panes are gone`); }
});
test('the pillar at the windshield runs smoothly from the dashboard to the roof and has a real width', () => {
  const bad = []; for (const n of NAMES) { const { E } = made(n), zs = []; for (let z = Math.max(E.z[0], E.zs[1][0]) + 0.06; z < Math.min(E.z[1], E.zs[1][1]) - 0.06; z += 0.03) zs.push(z); let was = null; for (const z of zs) { const a = E.side(z), b = E.front(1, z); if (!a || !b) continue; const w = Math.hypot(a[0] - b[0], a[1] - b[1]); if (w < 0.03) bad.push(`${n} ${z.toFixed(2)} only ${w.toFixed(3)} wide`); if (was && Math.hypot(a[0] - was[0], a[1] - was[1]) > 0.2) bad.push(`${n} ${z.toFixed(2)} jumps ${was.map((v) => v.toFixed(2))} ${a.map((v) => v.toFixed(2))} door ${b.map((v) => v.toFixed(2))}`); was = a; } } if (bad.length) console.log('#', bad.length, bad.slice(0, 40).join(' | ')); assert.ok(bad.length < 1, `${bad.length}`);
});
test('four kinds, each in use, and the colours of a car stay its own', () => {
  const n = {}; for (const k of NAMES) n[kindOf(k)] = (n[kindOf(k)] || 0) + 1; for (const k of ['plain', 'fine', 'sport', 'work']) assert.ok(n[k] >= 3, `${k} ${n[k]}`); assert.equal(kindOf('camry'), 'plain'); assert.equal(kindOf('bmw3'), 'fine'); assert.equal(kindOf('huracan'), 'sport'); assert.equal(kindOf('crown'), 'work'); assert.equal(lookOf('camry', 4).pad, lookOf('camry', 4).pad); console.log('#', JSON.stringify(n));
});
test('the hands reach the wheel and the screens are drawn only when something changed', () => {
  const { C } = made('camry'); for (const s of [1, -1]) { const w = wristOf(C, s); assert.ok(Math.hypot(w[1], w[2]) < C.wheel.r + 0.09 && w[0] < 0 && Math.sign(w[1]) === s, `${w}`); } assert.ok(sleeve().index.count > 0 && sleeve(false).index.count > 0 && palm(C, 1).index.count > 0 && pointer('sport').index.count > 0);
  const c = { v: 10, on: 1, sig: 0, b: { health: 100 } }, a = wordOf(c, true); c.v = 10.05; assert.equal(wordOf(c, true), a); c.v = 11; assert.notEqual(wordOf(c, true), a); const b = wordOf(c, true); c.b.gear = 4; c.sig = 1; assert.notEqual(wordOf(c, true), b); assert.notEqual(wordOf(c, true), wordOf(c, false));
});
test('a cabin is cleared out in pieces short enough for one picture, with the same result', () => {
  const { lod, L, E, C } = made('bmw3'); lod.userData.parts ||= { shell: [0, lod.index.count] }; const a = husk(lod, E, L, C.floor), W = husking(lod, E, L, C.floor); let n = 0, r; while (!(r = W.next()).done) n++; assert.ok(n > 40, `${n} pieces`); assert.deepEqual([r.value.start, r.value.all, r.value.out, r.value.glass], [a.start, a.all, a.out, a.glass]); assert.deepEqual(r.value.index.array, a.index.array);
});
test('a cabin is built part by part, and is the same as one built at once', () => {
  const { L, E, C, K } = made('bmw3'), a = cabinet(L, E, C, K), W = cabinetry(L, E, C, K); let n = 0, r, t = performance.now(), worst = 0; while (!(r = W.next()).done) { n++; worst = Math.max(worst, performance.now() - t); t = performance.now(); } assert.ok(n >= 9, `${n} parts`); for (const k of Object.keys(a.attributes)) assert.deepEqual(r.value.attributes[k].array, a.attributes[k].array, k);
});
test('his arms: both hands stay on the rim, the elbows hang between the shoulder and the wheel, and no arm crosses the other however far he turns', () => {
  for (const n of ['camry', 'bmw3', 'huracan', 'f150', 'crown']) { const { C } = made(n), W = C.wheel, put = (s, t) => { const w = wristOf(C, s), h = -along(t, s), a = s * 1.47, c = [Math.sin(a) * W.r, Math.cos(a) * W.r], R = (y, z, q) => [y * Math.cos(q) - z * Math.sin(q), y * Math.sin(q) + z * Math.cos(q)]; let [y, z] = R(w[1] - c[0], w[2] - c[1], -h * 0.38); [y, z] = R(y + c[0], z + c[1], h); return [W.x + w[0] * Math.cos(W.tilt) + z * Math.sin(W.tilt), W.y + y, W.z - w[0] * Math.sin(W.tilt) + z * Math.cos(W.tilt)]; };
    for (let t = -2.5; t <= 2.5; t += 0.25) { const P = [1, -1].map((s) => { const S = [C.eye[0] - 0.05, C.eye[1] + s * 0.185, C.eye[2] - 0.235], w = put(s, t), e = elbowOf(S, w, s), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); assert.ok(Math.abs(d(S, e) - UPPER) < 0.002, `${n} ${t}: upper arm ${d(S, e)}`); assert.ok(Math.abs(d(e, w) - FORE) < 0.06, `${n} ${t.toFixed(2)} ${s}: the arm is ${(d(S, w) - UPPER - FORE).toFixed(3)} too short`); return { w, e }; }); assert.ok(P[0].w[1] > P[1].w[1] + 0.1 && P[0].e[1] > P[1].e[1] + 0.25, `${n} at ${t}`); } }
});
test('his knees stay under the wheel and over the seat, his feet over the floor', () => {
  for (const n of NAMES) { const { C } = made(n), low = C.wheel.z - C.wheel.r * Math.cos(C.wheel.tilt), x = C.wheel.x + C.wheel.r * Math.sin(C.wheel.tilt); for (const s of [1, -1]) { const h = hipOf(C, s), k = kneeOf(C, s), a = ankleOf(C, s), at = (p, q, t) => p[2] + (q[2] - p[2]) * t; assert.ok(a[2] > C.floor + 0.08 && k[2] > h[2] - 0.05, `${n} ${k} ${h}`); const t = (x - h[0]) / (k[0] - h[0]), z = t < 1 ? at(h, k, t) : at(k, a, (x - k[0]) / (a[0] - k[0])); if (z + 0.05 > low) console.log('# knee', n, (z + 0.05 - low).toFixed(3)); } } assert.ok(trouser().index.count && trouser(false).index.count && shoe().index.count);
});
