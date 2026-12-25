// The people and the dressed dummies of the shop pictures (rooms.py): bodies of the walk mode, frozen in a pose. node scripts/shops/figures.mjs <folder>
import { writeFileSync, mkdirSync } from 'node:fs';
import { build } from '../../src/walk/people/shape.js';
import * as R from '../../src/walk/people/rig.js';
const out = process.argv[2] || '.cache/shops/figures', B = R.B, D = Math.PI / 180, SIZE = { body: 0.013, fine: 0.0066, hair: 3 }; mkdirSync(out, { recursive: true });
/** Bends a body with the rig of the walk mode and writes it down: places, triangles, which cloth each corner has. */
export function person(name, look, pose, size = SIZE) {
  const m = build(look, size), P = R.pose(), M = new Float32Array(R.N * 12 + 8); pose(P); R.solve(P, M); const n = m.pos.length / 3, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = m.weights[i * 4 + k] / 255; if (!w) continue; const b = m.bones[i * 4 + k] * 12, x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; for (let j = 0; j < 3; j++) pos[i * 3 + j] += w * (M[b + j * 4] * x + M[b + j * 4 + 1] * y + M[b + j * 4 + 2] * z + M[b + j * 4 + 3]); }
  const q = (a, k) => Array.from(a, (v) => Math.round(v * k) / k); writeFileSync(`${out}/${name}.json`, JSON.stringify({ pos: q(pos, 1e4), idx: Array.from(m.idx), mat: Array.from(m.mat) })); console.log(name, n, 'corners');
}
const turn = (P, b, x, y, z) => { P[b * 3] += x * D; P[b * 3 + 1] += y * D; P[b * 3 + 2] += z * D; }, look = (f, top, bottom, shoes, hair, o = {}) => ({ ...(f ? { female: 1 } : {}), top, bottom, shoes, hair, ...o });
// dummies in a window stand still, one leg bears the weight, one arm is bent
const stand = (t, o = {}) => (P) => { R.still(t, P); if (o.hip) { turn(P, B.armR, 14, -10, 0); turn(P, B.foreR, 0, -70, 60); } if (o.pocket) R.pockets(P); if (o.step) R.gait('walk', o.step, P); turn(P, B.head, 0, o.nod ?? -4, o.look ?? 12); };
const L = [
  ['d-coat', look(1, 'coat', 'leggings', 'boot', 'bald', { scarf: 1 }), stand(1.2, { look: 18 })], ['d-open', look(1, 'coat', 'slacks', 'boot', 'bald', { open: 1, loose: 1 }), stand(3.1, { step: 0.12, look: -14 })], ['d-puffer', look(1, 'puffer', 'jeans', 'boot', 'bald', { long: 1 }), stand(2.2, { pocket: 1, look: -20 })], ['d-dress', look(1, 'shirt', 'skirt', 'dress', 'bald'), stand(0.7, { hip: 1, look: 10 })],
  ['d-man', look(0, 'coat', 'slacks', 'dress', 'bald', { scarf: 1 }), stand(2.8, { pocket: 1, look: 8 })], ['d-parka', look(0, 'parka', 'jeans', 'boot', 'bald'), stand(1.7, { step: 0.62, look: -8 })], ['d-jacket', look(0, 'jacket', 'jeans', 'sneaker', 'bald', { open: 1, hood: 1 }), stand(0.4, { pocket: 1, look: 22 })], ['d-suit', look(0, 'shirt', 'slacks', 'dress', 'bald'), stand(4.4, { hip: 1, look: -6 })],
  ['p-stand', look(1, 'coat', 'jeans', 'boot', 'long', { bag: 'tote' }), stand(0.9, { look: 24, nod: 10 })], ['p-phone', look(0, 'jacket', 'jeans', 'sneaker', 'short', { open: 1, hood: 1 }), (P) => { R.still(1.4, P); R.phone(P); }], ['p-talk', look(1, 'hoodie', 'jeans', 'sneaker', 'bun'), (P) => { R.still(2, P); R.talk(P, 1.3); }], ['p-work', look(0, 'shirt', 'slacks', 'dress', 'crop'), (P) => { R.still(0.6, P); R.work(P, 0.9); }], ['p-workf', look(1, 'tee', 'jeans', 'sneaker', 'tail'), (P) => { R.still(2.6, P); R.work(P, 2.1); }],
  ['p-puffer', look(0, 'puffer', 'slacks', 'boot', null, { hat: 'beanie' }), stand(3.3, { pocket: 1, look: -30, nod: 6 })], ['p-sit', look(1, 'hoodie', 'jeans', 'boot', 'bob'), (P) => { R.sit(0.8, P); turn(P, B.head, 0, 12, 8); }], ['p-sitm', look(0, 'shirt', 'jeans', 'sneaker', 'swept'), (P) => { R.sit(2.8, P, { seed: 2 }); turn(P, B.head, 0, 4, -16); }], ['p-sitc', look(0, 'hoodie', 'jeans', 'sneaker', 'curly'), (P) => { R.sit(4.1, P, { seed: 5 }); turn(P, B.head, 0, 16, 4); }], ['p-back', look(1, 'parka', 'leggings', 'boot', 'long'), stand(5.2, { look: 4, nod: 14 })],
];
const only = process.argv[3]; for (const [n, l, p] of L) if (!only || n.startsWith(only)) person(n, l, p);
