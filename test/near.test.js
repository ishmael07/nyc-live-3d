// What one sees from a step away: the pictures of the ground, roots of the trees, iron posts, old leaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGE, SPAN } from '../src/walk/ground/cells.js';
import { buildTree, SPECIES } from '../src/walk/treegen.js';
import { KIND, Geo } from '../src/walk/city/parts.js';
import { wires } from '../src/walk/city/front/doors.js';
import { LAWN } from '../src/walk/ground/glsl.js';
test('every page of the ground is in the four files, in the size each quality pays for', () => {
  const n = Object.keys(PAGE).length; assert.deepEqual(Object.values(PAGE), [...Array(n).keys()]); for (const k of Object.keys(SPAN)) assert.ok(k in PAGE && SPAN[k] > 0.4 && SPAN[k] < 1.3, k);
  let all = 0; for (const q of ['high', 'low']) for (const k of ['a', 'n']) { const b = readFileSync(new URL(`../public/data/walk/mat/ground_${k}.${q}.ktx2`, import.meta.url)); assert.equal(b.readUInt32LE(20), q === 'high' ? 512 : 256); assert.equal(b.readUInt32LE(32), n, `${k}.${q}: pages`); all += b.length; } assert.ok(all < 4.2e6, `${all} bytes`);
});
test('a stem widens into its roots and stands in the earth', () => {
  for (const name of ['plane', 'locust', 'pinoak']) for (const lod of [0, 1]) { const S = SPECIES[name], t = buildTree(S, 5, lod, { street: true }), p = t.wood.p, at = (a, b) => { let r = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 2] >= a && p[i + 2] <= b) r = Math.max(r, Math.hypot(p[i], p[i + 1])); return r; }; assert.ok(at(-0.2, 0.06) > S.dbh * 0.7, `${name} ${lod}`); assert.ok(at(-0.2, 0.06) < S.dbh * 1.6); let low = 9; for (let i = 2; i < p.length; i += 3) low = Math.min(low, p[i]); assert.ok(low < -0.05); for (let i = 0; i < t.wood.n.length; i += 3) assert.ok(Math.abs(Math.hypot(t.wood.n[i], t.wood.n[i + 1], t.wood.n[i + 2]) - 1) < 1e-3); }
});
test('an evergreen bush is closed down to the ground', () => {
  for (const lod of [0, 1, 2]) { const t = buildTree(SPECIES.laurel, 3, lod, { leafy: true, street: true }), q = new Set(); for (let i = 0; i < t.fine.w.length; i++) if (!t.fine.w[i] && t.fine.p[i * 3 + 2] < 0.35) q.add(Math.floor((Math.atan2(t.fine.p[i * 3 + 1], t.fine.p[i * 3]) + Math.PI) / 1.0472)); assert.ok(q.size >= 5, `level ${lod}: ${q.size} of 6 sides`); let foot = 0; for (let i = 0; i < t.fine.p.length; i += 3) if (t.fine.p[i + 2] < 0.35) foot = Math.max(foot, Math.hypot(t.fine.p[i], t.fine.p[i + 1])); assert.ok(foot > t.reach * 0.7, `level ${lod}: ${foot} of ${t.reach}`); }
});
test('iron posts before old shops: true size, few triangles far off', () => {
  const k = KIND.find((q) => q.name === 'column'), one = (l) => { const g = new Geo(); k.f(g, 0.29, 3.6, 0.29, l); return g; }, a = one(0), b = one(1); assert.ok(a.pos.every(Number.isFinite) && a.nor.every(Number.isFinite)); assert.ok(a.tris < 900 && b.tris < 80, `${a.tris} ${b.tris}`); let top = 0, out = 0; for (let i = 0; i < a.pos.length; i += 3) { top = Math.max(top, a.pos[i + 1]); out = Math.max(out, Math.abs(a.pos[i])); } assert.ok(Math.abs(top - 3.6) < 0.01 && out < 0.3);
});
test('blades of grass and the ground below ask the same colour', () => {
  assert.match(LAWN, /vec3 lawnTint\(vec4 ca, float thin, float winter\)/); assert.match(readFileSync(new URL('../src/walk/grass.js', import.meta.url), 'utf8'), /lawnTint\(/);
});
test('cables and tubes on a front stay on the wall and out of reach', () => {
  for (let k = 0; k < 40; k++) { let s = k * 7919 + 1; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), l = Array.from({ length: 20 }, rnd), out = [], L = 3.6 + rnd() * 28, y = 3.4 + rnd(), top = y + 1.6 + rnd() * 12; wires((p, x, z, d, w, h) => out.push({ p, x, z, w, h }), { L, y, top, low: k % 2 ? 1.5 : 0, t: (i) => l[i] }); assert.ok(out.length); for (const q of out) { assert.ok(q.x - q.w / 2 > -0.01 && q.x + q.w / 2 < L + 0.01, `${q.p} at ${q.x} of ${L}`); assert.ok(q.z + q.h <= top && q.z >= 1.5, `${q.p} ${q.z}`); if (q.p === 'cables') assert.ok(q.z > 2.9 && q.w <= 15); } }
  const g = new Geo(); KIND.find((q) => q.name === 'cables').f(g, 6, 0.2, 0.05, 0); assert.ok(g.tris < 500);
});
