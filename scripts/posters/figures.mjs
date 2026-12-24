// People and a car of the walk mode itself, frozen in a pose, for the pictures on the screens of Times Square (scenes.py). node scripts/posters/figures.mjs <folder>
import { writeFileSync, mkdirSync } from 'node:fs';
import { build, MAT } from '../../src/walk/people/shape.js';
import { YOU, ALL } from '../../src/walk/people/cast.js';
import * as R from '../../src/walk/people/rig.js';
const out = process.argv[2] || '.cache/posters/figures', NEAR = { body: 0.017, fine: 0.0068, hair: 3 }, D = Math.PI / 180, B = R.B; mkdirSync(out, { recursive: true });
const save = (name, m) => { const q = (a, k) => Array.from(a, (v) => Math.round(v * k) / k); writeFileSync(`${out}/${name}.json`, JSON.stringify({ pos: q(m.pos, 1e4), idx: Array.from(m.idx), mat: Array.from(m.mat), ...(m.col ? { col: q(m.col, 1e3) } : {}), ...(m.kit ? { kit: q(m.kit, 1e3) } : {}), cols: m.cols })); console.log(name, m.pos.length / 3, 'corners'); };
/** Bends a body with the rig of the walk mode. */
function person(name, look, cols, pose) {
  const m = build(look, NEAR), P = R.pose(), M = new Float32Array(R.N * 12 + 8); pose(P); R.solve(P, M); const n = m.pos.length / 3, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = m.weights[i * 4 + k] / 255; if (!w) continue; const b = m.bones[i * 4 + k] * 12, x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; for (let j = 0; j < 3; j++) pos[i * 3 + j] += w * (M[b + j * 4] * x + M[b + j * 4 + 1] * y + M[b + j * 4 + 2] * z + M[b + j * 4 + 3]); }
  save(name, { pos, idx: m.idx, mat: m.mat, cols });
}
const you = (n) => YOU.find((q) => q.name === n), turn = (P, b, x, y, z) => { P[b * 3] += x * D; P[b * 3 + 1] += y * D; P[b * 3 + 2] += z * D; };
const all = ALL(), find = (f) => all.find(f), cols = (a) => a.map((c) => [c]);
person('coat', you('Coat').look, you('Coat').cols, (P) => { R.still(1.2, P); R.pockets(P); turn(P, B.head, 0, -6, 24); turn(P, B.chest, 0, -3, 6); });
person('suit', you('Suit').look, you('Suit').cols, (P) => { R.gait('walk', 0.12, P); turn(P, B.head, 0, -4, -16); });
person('denimA', you('Jacket').look, [['#c4977d'], ['#1d1613'], ['#3d5a80'], ['#22324a'], ['#dcdcd8'], ['#eeeeea'], ['#333'], ['#e9e2d2']], (P) => { R.still(0.4, P); R.pockets(P); turn(P, B.head, 0, 0, 14); });
person('denimB', find((l) => l.female && l.top === 'jacket') || you('Coat').look, cols(['#d8a888', '#5a2a14', '#b8542a', '#33465f', '#3a2417', '#1d1a19', '#7c2f33', '#e6e4df']), (P) => { R.still(5.1, P); turn(P, B.head, 0, -4, -18); });
person('runA', find((l) => l.top === 'tee' && l.bottom === 'shorts' && l.female) || you('T-shirt').look, cols(['#7a4a2e', '#16181c', '#ff3d5a', '#16181c', '#e9f23c', '#ffffff', '#222', '#ccc']), (P) => { R.gait('run', 0.06, P); });
person('runB', find((l) => l.top === 'tee' && l.bottom === 'shorts' && !l.female) || you('T-shirt').look, cols(['#c4977d', '#2a1a10', '#2a6cff', '#16181c', '#ff5a1a', '#ffffff', '#222', '#ccc']), (P) => { R.gait('run', 0.55, P); });
person('leap', find((l) => l.bottom === 'leggings' && l.top === 'tee' && l.hair === 'bob') || you('T-shirt').look, cols(['#e8c0a4', '#2a120c', '#f4e9e4', '#f4e9e4', '#f0c8b8', '#f0c8b8', '#fff', '#fff']), (P) => { R.air(P); P[B.thighL * 3 + 1] = -92 * D; P[B.shinL * 3 + 1] = 6 * D; P[B.thighR * 3 + 1] = 66 * D; P[B.shinR * 3 + 1] = 12 * D; P[B.footL * 3 + 1] = 40 * D; P[B.footR * 3 + 1] = 45 * D; P[B.armL * 3] = 60 * D; P[B.armR * 3] = -70 * D; P[B.foreL * 3 + 1] = -8 * D; P[B.foreR * 3 + 1] = -8 * D; turn(P, B.chest, 0, -10, 0); turn(P, B.head, 0, -14, 0); });
person('listen', you('Hoodie').look, you('Hoodie').cols, (P) => { R.still(2, P); turn(P, B.head, 0, 10, 20); });
{ const { TYPES } = await import('../../src/walk/cars.js'), g = TYPES[0].geo(true), A = g.attributes; console.log(Object.keys(A).join(' ')); const w = Object.keys(A).find((k) => /what|kind/i.test(k)); save('car', { pos: A.position.array, idx: g.index.array, mat: w ? A[w].array : [], col: A.color.array, kit: A.kit.array }); }
void MAT;
