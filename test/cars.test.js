// The cars themselves: every body is whole at every level and stays inside its budget, nobody drives a car that does not fit its own numbers, and the traffic is a New York mix that starts one after the other when the light turns green.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { BODIES, TYPES, WHEEL, YELLOW, dims, looks } from '../src/walk/cars.js';
import { TABLE, lampsOf, modelOf } from '../src/walk/cars/kinds.js';
import { Row, createFleet, hollow } from '../src/walk/cars/fleet.js';
import { unpack } from '../src/walk/assets/format.js';
import { geometryOf } from '../src/walk/assets/index.js';
import { layout, fittings } from '../src/walk/play/car/cabin.js';
import { worst } from '../src/walk/play/car/hero.js';
import { city } from './fixtures/street.mjs';
import { light, phase } from '../src/walk/signals.js';

test('every body is drawn whole at three levels, inside its box and its budget', () => {
  for (const [b, B] of BODIES.entries()) for (const [i, fine] of [true, false, null].entries()) {
    const g = B.geo(fine), p = g.attributes.position.array, n = g.attributes.normal.array, tri = g.index.count / 3; assert.ok(tri < [10000, 3600, 850][i], `${B.spec} ${i}: ${tri} triangles`);
    for (const q of p) assert.ok(Number.isFinite(q)); for (const v of new Set(g.index.array)) { const k = v * 3; assert.ok(Math.abs(Math.hypot(n[k], n[k + 1], n[k + 2]) - 1) < 0.01, `${B.spec} ${i}: normal ${v}`); } let lo = 9, hi = -9, wide = 0, floor = 9, top = 0; for (let k = 0; k < p.length; k += 3) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); wide = Math.max(wide, Math.abs(p[k + 1])); floor = Math.min(floor, p[k + 2]); top = Math.max(top, p[k + 2]); }
    const T = TYPES.filter((t) => t.body === b); assert.ok(T.length > 0); for (const t of T) { assert.ok(hi - lo > t.len - 0.35 && hi - lo < t.len + 0.35, `${t.name}: ${(hi - lo).toFixed(2)} m long, said to be ${t.len}`); assert.ok(wide * 2 < t.w + 0.55, `${t.name}: ${wide}`); } assert.ok(Math.abs(floor) < 0.03, `${B.spec} stands on the road: ${floor}`); assert.ok(top > 1.35 && top < 3.6);
    if (fine !== null) { assert.ok(g.attributes.uv.array.some((q, k) => k % 2 && q === 5), 'has wheels'); }
  }
});
test('lamps and grilles differ from car to car, cabs all look alike', () => {
  for (const [t, T] of TYPES.entries()) { const S = new Set(); for (let no = 0; no < 256; no++) { const q = looks(t, no); assert.ok(Number.isInteger(q) && q >= 0 && q < 512); assert.ok(q % 8 < 6 && (q >> 3) % 8 < 6 && q >> 6 < 5); S.add(q); } if (T.taxi || T.police) assert.equal(S.size, 1); else if (['sedan', 'suv', 'hatch', 'wagon'].includes(T.name)) assert.ok(S.size >= 4, `${T.name}: ${S.size} faces`); assert.ok(WHEEL[t] > 0.28 && WHEEL[t] < 0.5); }
});
test('traffic: a New York mix, queues that start one after the other, free junctions', async () => {
  const W = await city(-73.9857, 40.7484, { yaw: 1.1 }), T = W.traffic; W.clock(14); W.run(4); const all = [...T.parked.values()].flat(), kind = (L, ...n) => L.filter((c) => n.includes(TYPES[c.t].name)).length / L.length; assert.ok(all.length > 60, `${all.length} parked`); { const s = kind(all, 'suv', 'big'); assert.ok(s > 0.35 && s < 0.68, `two of three cars registered here have a tail gate: ${s}`); } assert.ok(new Set(all.map((c) => c.t)).size >= 9, `${new Set(all.map((c) => c.t)).size} kinds at the kerb`);
  const react = [], red = new Map(); let gaps = [], box = 0, n = 0, dip = 0, steer = 0, still = 0; W.run(100, (i) => { if (i % 6) return; for (const c of T.cars) {
    n++; dip = Math.max(dip, Math.abs(c.dip)); if (c.turn && Math.abs(c.next.a) > 1) steer = Math.max(steer, Math.abs(c.steer)); assert.ok(Math.abs(c.dip) < 0.05 && Math.abs(c.lean) < 0.06 && Math.abs(c.steer) < 0.62); if (c.turn && c.v < 0.1 && !c.gone) box++; if (c.stay > 0 || c.turn) continue; const g = T.roads.get(c.k); if (!g) continue; const e = g.edges[c.e], nd = g.nodes[c.d > 0 ? e.b : e.a]; let lead = null; for (const o of T.cars) if (o !== c && !o.turn && o.k === c.k && o.e === c.e && o.d === c.d && o.lane === c.lane && o.u > c.u && (!lead || o.u < lead.u)) lead = o;
    if (lead && c.v < 0.05 && lead.v < 0.05) { gaps.push(lead.u - c.u - (lead.len + c.len) / 2); still++; } if (!lead && nd.signal) { const l = light(c.d > 0 ? e.gb : e.ga, phase(nd.x, nd.y, W.now / 1000)), left = T.roads.stopAt(e, c.d) - c.u - c.len / 2; if (l === 2 && c.v < 0.05 && left < 2.5) red.set(c, 0); else if (l === 0 && red.has(c)) { if (c.v > 0.2) { react.push(red.get(c)); red.delete(c); } else red.set(c, red.get(c) + 0.1); } } } });
  react.sort((a, b) => a - b); assert.ok(react.length > 0 && react[react.length >> 1] > 0.4, `starts after ${react.map((r) => r.toFixed(1))} s`); gaps.sort((a, b) => a - b); assert.ok(still > 20); assert.ok(gaps[Math.floor(gaps.length * 0.1)] > 1.2 && gaps[gaps.length >> 1] < 4.5, `gaps ${gaps[0]} to ${gaps[gaps.length - 1]}`); assert.ok(gaps[Math.floor(gaps.length * 0.85)] - gaps[Math.floor(gaps.length * 0.15)] > 0.3, 'not all the same'); assert.ok(box < n * 0.06, `${box} of ${n} stand in a junction`); assert.ok(dip > 0.008, `springs: ${dip}`); assert.ok(steer > 0.12, `steering: ${steer}`);
});
// ---------------------------------------------------------------- the real models (scripts/cars, src/walk/cars)
const at = (f) => new URL(`../public/data/walk/cars/${f}`, import.meta.url), file = (f) => unpack(readFileSync(at(f))), of = (g, name) => g.attributes[name];
test('every kind of car has a real model, always the same one for the same number', () => {
  for (const [t, T] of TYPES.entries()) { const S = new Set(); for (let no = 0; no < 256; no++) {
    const n = modelOf(t, no), I = TABLE[n], B = dims(t, no); assert.ok(I, `${T.name} ${no}: ${n}`); assert.equal(modelOf(t, no), n); S.add(n); assert.deepEqual([B.len, B.w, B.h], I.size); assert.ok(Math.abs(B.len - T.len) < 1.1 && Math.abs(B.w - T.w) < 0.35, `${n} is no ${T.name}: ${I.size}`);
    const l = lampsOf(t, no); assert.ok(l && l[0] > B.len * 0.3 && l[3] < -B.len * 0.3 && l[1] > 0.35 && l[4] > 0.35 && l[1] < B.w / 2 && l[4] < B.w / 2 + 0.03 && l[2] > 0.4 && l[5] > 0.4, `${n}: lamps at ${l}`);
  } if (['sedan', 'suv', 'cab3', 'wagon'].includes(T.name)) assert.ok(S.size >= 1); if (T.name === 'sedan') assert.ok(S.size >= 3, 'three faces at least'); }
});
test('the tread of every tyre looks outwards: from in front of a car nobody sees through its wheels', () => {
  for (const [n, I] of Object.entries(TABLE)) for (const [i, l] of file(`${n}.mdl`).lods.slice(0, 2).entries()) {
    const g = geometryOf(l), p = of(g, 'position'), k = of(g, 'kit'), q = g.index, [f, , , , z] = I.hub; let out = 0, into = 0;
    for (let t = 0; t < q.count; t += 3) { const v = [0, 1, 2].map((j) => q.getX(t + j)); if (Math.round(k.getX(v[0])) % 32 !== 3) continue; const [a, b, c] = v.map((j) => [p.getX(j) - f, p.getY(j), p.getZ(j) - z]), x = (a[0] + b[0] + c[0]) / 3, h = (a[2] + b[2] + c[2]) / 3, r = Math.hypot(x, h); if (r < I.r * 0.93 || r > I.r * 1.1) continue; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s = ((u[1] * w[2] - u[2] * w[1]) * x + (u[0] * w[1] - u[1] * w[0]) * h) / r / 2; if (s > 0) out += s; else into -= s; }
    assert.ok(out > 0.25 && into < out * 0.12, `${n} level ${i}: ${out.toFixed(2)} m² of tread to be seen, ${into.toFixed(2)} inside out`);
  }
});
test('the files of the real models: whole, on their wheels, inside their box, light enough', () => {
  let all = 0; for (const [n, I] of Object.entries(TABLE)) {
    let sum = 0; for (const f of ['.mdl', '.in.mdl', '.ktx2', '.s.ktx2']) { assert.ok(existsSync(at(n + f)), n + f); sum += statSync(at(n + f)).size; } all += sum; assert.ok(sum < 2.9e6, `${n}: ${sum} bytes`);
    const [L, W, H] = I.size, street = file(`${n}.mdl`).lods, seat = file(`${n}.in.mdl`).lods; assert.equal(street.length, 4); assert.equal(seat.length, 2);
    for (const [i, l] of [...street, ...seat].entries()) {
      const g = geometryOf(l), p = of(g, 'position'), k = of(g, 'kit'), q = g.index.array, tri = q.length / 3, name = `${n} level ${i}`; assert.ok(tri < [36000, 12500, 4300, 1700, 24000, 9000][i], `${name}: ${tri} triangles`); { const { solid, glass, pane, shell } = g.userData.parts, all = [solid, glass, pane].filter(Boolean); assert.equal(all.reduce((s, [, c]) => s + c, 0), q.length, `${name}: ranges`); if (i < 2) assert.ok(shell[0] === 0 && shell[1] > 0 && shell[1] <= solid[1], `${name}: shell`); }
      let lo = 9, hi = -9, wide = 0, floor = 9, top = 0; for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); assert.ok(Number.isFinite(x + y + z)); lo = Math.min(lo, x); hi = Math.max(hi, x); wide = Math.max(wide, Math.abs(y)); floor = Math.min(floor, z); top = Math.max(top, z); const part = Math.round(k.getX(j)) % 32, door = Math.round(k.getX(j)) >> 5; assert.ok(part < 17 && door < 5, `${name}: part ${part}, door ${door}`); }
      if (i > 3) { assert.ok(lo > -L / 2 && hi < L / 2 && wide < W / 2 + 0.34 && floor > 0.05 && top < H + 0.06, `${name}: the inside is inside: ${[lo, hi, wide, floor, top]}`); continue; } // it brings the glass of the mirrors outside, too
      assert.ok(Math.abs(hi - L / 2) < 0.12 && Math.abs(lo + L / 2) < 0.12, `${name}: from ${lo} to ${hi}, said to be ${L} long`); assert.ok(wide > W / 2 - 0.08 && wide < W / 2 + 0.34, `${name}: ${wide} to the side`); assert.ok(Math.abs(floor) < 0.045, `${name} stands ${floor} above the road`); assert.ok(top > H - 0.08 && top < H + 0.46, `${name}: ${top} high, said to be ${H}, and a board on the roof of some cabs`);
    }
    const [f, r, yf, yr, z] = I.hub; assert.ok(f > 0.9 && r < -0.9 && Math.abs(z - I.r) < 0.03 && yf < W / 2 && yr < W / 2 && f + I.r < L / 2 && r - I.r > -L / 2, `${n}: wheels`); assert.ok(Object.keys(I.doors || {}).length >= 2, `${n}: doors`);
  } { const n = Object.keys(TABLE).length; assert.ok(all < 1.875e6 * n, `${(all / 1e6).toFixed(1)} MB for ${n} models`); }
});
const jam = async (low) => { // every lane of an avenue full, both kerbs parked, the eye on the sidewalk
  const group = new THREE.Group(), F = createFleet({ group, low, files: { loadModel: async (f) => ({ lods: file(f.replace('walk/cars/', '')).lods.map(geometryOf) }), loadPicture: async () => new THREE.Texture() } }), cars = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); F.renderer = {};
  const mix = [0, 0, 2, 2, 2, 3, 3, 6, 6, 1, 1, 12, 4, 4, 5, 8, 10, 11, 7, 9]; for (let l = 0; l < 6; l++) for (let x = -70; x < 210; ) { const t = l % 5 ? mix[Math.floor(rnd() * 20)] : [0, 1, 6, 12, 11, 4, 0, 13][Math.floor(rnd() * 8)], no = Math.floor(rnd() * 256), B = dims(t, no); x += B.len / 2; if (cars.length < (low ? 116 : 330)) cars.push({ x, y: l * 3.2 + 2.6, z: 0, h: 0, t, no, col: YELLOW, roll: 0, brake: 0, on: 1, hire: 1, look: looks(t, no), steer: 0, dip: 0, lean: 0, sig: 0 }); x += B.len / 2 + (l % 5 ? 2.2 : 1); }
  const cam = new THREE.PerspectiveCamera(50); cam.position.set(0, 0, 1.7); let bare = 0, turns = 0, dots = 0; for (let i = 0; i < 1300; i++) { const was = i > 700 ? cars.map((c) => c.lv) : null; F.begin(cam, i < 400 ? 0.5 : 0.016 /* what is far away is fetched only after a quiet while */); bare = 0; for (const c of cars) if (Math.hypot(c.x, c.y) < (low ? 130 : 210) && !F.put(c, false)) bare++; F.end(); if (was) cars.forEach((c, k) => { if (c.lv !== was[k]) turns++; if (c.lf < 1) dots++; }); if (i % 4 === 0) await new Promise((r) => setTimeout(r, 0)); }
  let calls = 0, tri = 0; for (const o of group.children) if (o.visible && o.count && o.material.visible) { calls++; tri += (o.geometry.drawRange.count === Infinity ? o.geometry.index.count : o.geometry.drawRange.count) / 3 * o.count; } const used = F.used.slice(); F.dispose(); return { calls, tri, used, bare, turns, dots, cars: cars.length };
};
test('a jam from kerb to kerb stays inside the budget, and nobody is left without a model', async () => {
  const a = await jam(false), b = await jam(true); console.log('# jam high', a, 'low', b); assert.equal(a.bare, 0); assert.equal(b.bare, 0); assert.ok(a.calls <= 60 && a.tri <= 400000, `high: ${a.calls} calls, ${a.tri} triangles`); assert.ok(b.calls <= 30 && b.tri <= 125000, `low: ${b.calls} calls, ${b.tri} triangles`);
  assert.ok(a.turns + a.dots + b.turns + b.dots <= 12, `nothing moves for ten seconds, and still cars change their level ${a.turns} and ${b.turns} times and are drawn as two sets of dots in ${a.dots} and ${b.dots} pictures`);
});
test('who drives sits inside the car, behind its wheel, and sees over the dashboard', () => {
  for (const [t, T] of TYPES.entries()) for (const no of [3, 77, 140, 201, 255]) {
    const real = modelOf(t, no), c = { t, no, hero: { real } }, I = TABLE[real], q = layout(c), [ex, ey, ez] = q.eye; assert.equal(q.name, real); assert.ok(q.wheel.r > 0.16 && q.wheel.r < 0.27, `${T.name} ${no}: a wheel of ${q.wheel.r}`); assert.ok(Math.abs(ey) < I.size[1] / 2 - 0.25 && ey > 0.2, `${T.name} ${no}: eye at ${q.eye}`); const roof = Math.min(I.size[2], I.room + 0.1) /* over the seat: the box of a truck stands higher than its cab */; assert.ok(ez < roof - 0.06 && ez > roof * 0.62, `${T.name} ${no}: eye ${ez} of ${roof}`); assert.ok(ex < q.wheel.x - 0.2 && ex > q.wheel.x - 0.95 && ez > q.wheel.z + 0.05, `${T.name} ${no}: eye ${ex} ${ez}, wheel ${q.wheel.x} ${q.wheel.z}`); assert.ok(q.top < ez && q.doors.length >= 2 && q.doors.every(([a, b]) => b - a > 0.6 && b - a < 1.7), `${T.name}: ${q.doors}`); assert.ok(Math.abs(q.back ? q.back.x - q.seat[0] + 0.9 : 0) < 0.45, `${real}: the seat behind`);
  }
  for (const [n, I] of Object.entries(TABLE)) { assert.ok(I.dial, `${n} has instruments`); const [x, y, z, a] = I.dial, h = I.helm; assert.ok(x > h[0] + 0.03 && x < h[0] + 0.6 && Math.abs(y - h[1]) < 0.02 && z > h[2] - 0.2 && z < h[2] + 0.2 && a > -0.1 && a < 1.3, `${n}: instruments at ${I.dial}, wheel ${h}`); }
  const tri = (t, no) => fittings({ t, no, hero: { real: modelOf(t, no) } }).index.count / 3; for (const [t, no] of [[2, 1], [3, 9], [8, 4]]) assert.ok(tri(t, no) > tri(0, 1) + 50, 'a partition');
});
test('a car keeps its worst dents', () => {
  const hits = Array.from({ length: 14 }, (_, i) => ({ x: i, y: 0, z: 0.5, k: (i * 37 % 14) / 14 })), w = worst(hits, 8); assert.equal(w.length, 8); const least = Math.min(...w.map((h) => h.k)); assert.equal(hits.filter((h) => h.k > least).length, 7);
});
test('only the kinds of cars that come near are fetched at the start, far ones with the small picture; whoever comes close gets the full one', async () => {
  const asked = [], gone = [], F = createFleet({ group: new THREE.Group(), low: false, files: { loadModel: async (f) => { asked.push(f); return { lods: file(f.replace('walk/cars/', '')).lods.map(geometryOf) }; }, loadPicture: async (r, f) => { asked.push(f); const t = new THREE.Texture(); t.addEventListener('dispose', () => gone.push(f)); return t; } } }), cam = new THREE.PerspectiveCamera(50); F.renderer = {}; cam.position.set(0, 0, 1.7);
  const one = (t, x) => ({ x, y: 0, z: 0, h: 0, t, no: 7, col: YELLOW, roll: 0, brake: 0, on: 1, hire: 1, look: 0, steer: 0, dip: 0, lean: 0, sig: 0 }), near = one(2, 40), far = one(6, 160), run = async (n, dt = 0.016) => { for (let i = 0; i < n; i++) { F.begin(cam, dt); F.put(near, false); F.put(far, false); F.end(); await new Promise((r) => setTimeout(r, 0)); } }, A = modelOf(2, 7), B = modelOf(6, 7);
  assert.notEqual(A, B); await run(30); assert.ok(asked.includes(`walk/cars/${A}.s.ktx2`)); assert.ok(!asked.includes(`walk/cars/${A}.ktx2`), 'nobody sees the difference at 40 m'); assert.ok(F.ready(A)); assert.ok(!asked.some((f) => f.startsWith(`walk/cars/${B}.`)), 'nobody asks for what is 160 m away');
  near.x = 12; await run(20); assert.ok(asked.includes(`walk/cars/${A}.ktx2`)); assert.deepEqual(gone, [`walk/cars/${A}.s.ktx2`]); far.x = 80; await run(20); assert.ok(F.ready(B), 'it is there long before it is close'); F.dispose();
});
test('a row of cars that is taken away gives back the buffers of its places and colours too', () => {
  const lod = new THREE.BoxGeometry(); lod.userData.parts = {}; const r = new Row(3, lod, [[new THREE.MeshBasicMaterial(), null, {}], [new THREE.MeshBasicMaterial(), null, {}]]); let geo = 0, own = 0; for (const m of r.meshes) { m.geometry.addEventListener('dispose', () => geo++); m.addEventListener('dispose', () => own++); }
  r.dispose(); assert.equal(geo, 2); assert.equal(own, 2, 'only this event makes three delete instanceMatrix and instanceColor');
});
test('the body that throws the shade of a car stays closed: corners at one place go the same way', () => {
  for (const n of Object.keys(TABLE).slice(0, 6)) { const g = geometryOf(file(`${n}.mdl`).lods[2]), p = g.attributes.position, q = hollow(g, 0.022).attributes.position, at = new Map(); let far = 0, worst = 0;
    for (let i = 0; i < p.count; i++) { const k = [0, 1, 2].map((c) => Math.round(p.array[i * 3 + c] * 500)).join(), v = [0, 1, 2].map((c) => q.array[i * 3 + c] - p.array[i * 3 + c]), w = at.get(k); far = Math.max(far, Math.hypot(...v)); if (w) worst = Math.max(worst, Math.hypot(...v.map((x, c) => x - w[c]))); else at.set(k, v); }
    assert.ok(worst < 0.004, `${n}: torn by ${worst} m`); assert.ok(far > 0.02 && far < 0.05, `${n}: moved by ${far} m`); }
});
