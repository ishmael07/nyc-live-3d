// Bethesda Terrace in Central Park: the court below, the terrace above, the steps between them and the stone round them fit together, and the two plain blocks of the city's list are gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.HILLS ||= '1'; await import('./lib/hook.mjs');
const { hills } = await import('../src/height.js'), B = await import('../src/walk/climb/built.js'), F = await import('../src/walk/climb/flights.js'), { build, SOLID } = await import('../src/walk/arcade.js'), { Mason } = await import('../src/walk/icons/kit.js'), { fromRecords } = await import('../src/walk/gfx/outlines.js'), { parseTones } = await import('../src/walk/mat/tones.js');
const { AT, FLIGHTS, HIGH, LOW, TERRACE, frame, stepsAt, world } = B; await hills.around(AT[0], AT[1] - 40, 1900);
const L = (u, v) => hills.land(...world(u, v));
test('the frame of the terrace goes there and back', () => { for (const [u, v] of [[0, 0], [11, -52], [-24, -100]]) { const q = frame(...world(u, v)); assert.ok(Math.hypot(q[0] - u, q[1] - v) < 1e-6); } });
test('the court lies level up to the arches, the terrace behind them too', () => {
  for (let v = -51.4; v < -40; v += 0.4) for (let u = -10.4; u <= 10.4; u += 0.4) assert.ok(Math.abs(L(u, v) - LOW) < 0.2, `court ${u.toFixed(1)} ${v.toFixed(1)}: ${L(u, v)}`);
  for (let v = -57; v < -53; v += 0.4) for (let u = -10; u <= 10; u += 0.4) assert.ok(Math.abs(L(u, v) - HIGH) < 0.5, `terrace ${u.toFixed(1)} ${v.toFixed(1)}: ${L(u, v)}`);
});
test('no ground lies over the steps, and none is missing beside the way down from the Mall', () => {
  FLIGHTS.forEach((D, k) => { for (let s = 0.05; s < D.L; s += 0.2) for (const o of [-0.48, -0.25, 0, 0.25, 0.48]) { const q = F.at(D, s), up = hills.land(q.x - q.uy * o * D.w, q.y + q.ux * o * D.w) - F.heightAt(D, s, true); assert.ok(up < 0 && up > -1.3, `flight ${k} at ${s.toFixed(1)}, ${o}: ${up}`); } });
  for (let v = -102; v < -80; v += 0.4) for (const s of [-1, 1]) for (let u = 4.4; u < 7; u += 0.4) assert.ok(L(TERRACE.mid + s * u, v) > 22.7, `beside the well ${s * u} ${v}: ${L(TERRACE.mid + s * u, v)}`);
});
test('the steps lead from the court to the terrace', () => { for (const D of FLIGHTS) { assert.ok(D.z0 < LOW + B.KERB + 0.1 && D.z1 > 23 + B.KERB); const r = (D.z1 - D.z0) / D.n; assert.ok(r > 0.14 && r < 0.19, `a riser of ${r}`); } assert.ok(Math.abs(stepsAt(-40) - LOW) < 0.1 && Math.abs(stepsAt(-70) - 23.15) < 0.1); });
test('the stone: whole numbers, every face looks out, light enough far off', () => {
  for (const near of [true, false]) { const M = new Mason({ near, low: false }), I = new Mason({ near, low: false }); M.plain = I.plain = true; build(M, I); let n = 0;
    for (const G of [M.done(), I.done()]) { const p = G.attributes.position.array, q = G.attributes.normal.array, x = G.index.array; n += x.length / 3; for (const v of p) assert.ok(Number.isFinite(v)); let bad = 0; for (let i = 0; i < x.length; i += 3) { const [a, b, c] = [x[i] * 3, x[i + 1] * 3, x[i + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), w = [0, 1, 2].map((k) => p[c + k] - p[a + k]), s = G.attributes.normal.itemSize, m = x[i] * s; if ((u[1] * w[2] - u[2] * w[1]) * q[m] + (u[2] * w[0] - u[0] * w[2]) * q[m + 1] + (u[0] * w[1] - u[1] * w[0]) * q[m + 2] < -1e-3) bad++; } assert.equal(bad, 0); }
    assert.ok(n > 500 && n < (near ? 20000 : 3000), `${n} triangles`); } });
test('the plain blocks of the list are not built', () => { assert.match(readFileSync(new URL('../src/walk/city/chunk.js', import.meta.url), 'utf8'), /TERRACE\.bins/); assert.deepEqual(TERRACE.bins, [1090516, 1091041]); assert.ok(!SOLID.some((r) => r[0] < -18 && r[2] > -18 && r[1] < -45 && r[3] > -45), 'the crowd may use the steps'); });
test('the shader of the stone lets itself be put on the bare grid, and the hall into the shade', async () => { const { material } = await import('../src/walk/icons/kit.js'), m = material({ low: false }), src = readFileSync(new URL('../src/walk/arcade.js', import.meta.url), 'utf8'); for (const [, a] of src.matchAll(/Shader\.replace\('([^']+)'/g)) assert.ok(m.vertexShader.includes(a) || m.fragmentShader.includes(a), a); assert.equal([...src.matchAll(/Shader\.replace\('/g)].length, 2); });
test('the light between the houses knows no house where the terrace stands, and the flags lie on the ground', () => {
  const tones = parseTones(JSON.parse(readFileSync(new URL('../public/data/walk/tones.json', import.meta.url), 'utf8'))), house = (bin) => ({ bin, H: 6, wall: 1, type: 0, shops: 0, flags: 0, rings: [[0, 0, 20, 0, 20, 20, 0, 20]] });
  assert.equal(fromRecords([...TERRACE.bins, 1000001].map(house), 0, 0, tones).length, 1);
  for (let v = -58.7; v < -53; v += 0.1) for (const s of [-1, 1]) for (const u of [10.1, 10.6, 11.2]) { const z = v < -56.4 ? 23.26 + ((v + 58.8) / 2.4) * 0.04 : v < -55.4 ? 23.3 + (v + 56.4) * 0.07 : 23.37; const up = L(s * u, v) - z; assert.ok(up < 0.01, `${s * u} ${v.toFixed(1)}: ${up}`); }
});
test('whoever walks gets up and down all three flights, and through no wall and over no balustrade', async () => {
  const { createClimb } = await import('../src/walk/climb/index.js'), C = createClimb({ low: false, material: () => ({}) });
  const walk = (a, b) => { const p = world(...a), q = world(...b), P = [...p]; for (let i = 0; i < 3000; i++) { const d = Math.hypot(q[0] - P[0], q[1] - P[1]), o = [...P]; if (d < 0.06) return true; P[0] += ((q[0] - P[0]) / d) * 0.05; P[1] += ((q[1] - P[1]) / d) * 0.05; C.collide(P, 0.3, Math.max(B.KERB, C.lift(...o)), ...o); } return false; };
  for (const [a, b] of [[[-17.9, -38], [-17.9, -61]], [[17.9, -61], [17.9, -38]], [[0.6, -105], [0.6, -80.5]], [[0.6, -80.5], [0.6, -105]], [[-20, -61], [20, -61]]]) assert.ok(walk(a, b), `from ${a} to ${b} he is held`);
  for (const [a, b] of [[[0, -45], [0, -60]], [[0, -60], [0, -45]], [[-13, -50], [-9, -50]], [[0.6, -70], [0.6, -85]], [[-6, -90], [2, -90]], [[-28, -50], [-20, -50]]]) assert.ok(!walk(a, b), `from ${a} to ${b} he goes through the stone`);
  // a landing at the head: no dip between the last step and the terrace
  for (const u of [-17.9, 17.9]) for (let v = -56.9; v > -59.5; v -= 0.1) { const [x, y] = world(u, v), h = hills.land(x, y) + Math.max(B.KERB, C.lift(x, y)); assert.ok(Math.abs(h - 23.27) < 0.09, `${u} ${v.toFixed(1)}: ${h}`); }
});
test('the risers are marked, so that snow lies in their corners; the treads are not', async () => {
  const { stairs } = await import('../src/walk/climb/shape.js'), { Bag } = await import('../src/walk/levels/shape.js'), M = new Bag(), D = { ...FLIGHTS[0], stone: true }; stairs(M, D, (x, y) => hills.true(x, y), true, false); const d = M.done(); let up = 0, face = 0;
  for (let i = 0; i < d.kind.length / 4; i++) { const riser = d.kind[i * 4 + 2] === 9, flat = d.nor[i * (d.nor.length / (d.kind.length / 4)) + 2] > 60; assert.ok(!(riser && flat) && (riser || flat), `corner ${i}`); assert.equal(d.kind[i * 4 + 1], 2); riser ? face++ : up++; }
  assert.equal(face, D.n * 8); assert.ok(up >= D.n * 4);
  assert.match(readFileSync(new URL('../src/walk/levels/look.js', import.meta.url), 'utf8'), /vK\.z>8\.5&&\(k==1\|\|k==8\)\) sn=uSnow/);
});
test('no patches of earth in the paving at the head of the steps: the ground there counts as no bank', () => { const o = [0, 0]; let most = 0; for (const k of [-1, 1]) for (let u = 12.5; u < 23; u += 0.25) for (let v = -60.6; v < -58.7; v += 0.2) { hills.grade(...world(k * u, v), o); most = Math.max(most, Math.hypot(o[0], o[1])); } assert.ok(most * 1.35 < 0.31 /* BANK in hills.js */, `the slope is ${most}`); });
