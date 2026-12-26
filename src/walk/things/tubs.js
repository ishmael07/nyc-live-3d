// What the shops plant round the box in their tubs, by the time of the year (year.state.beds): pansies in spring, petunias that hang over the rim in summer, small mums in autumn, cut fir from the end of November to the first days of January, nothing in the worst of winter.
// Three in four tubs have it. A tub that was kicked away takes its flowers with it: the places are read from the things that stand there now, as caps.js does it.
//   tubs = createTubs({ things, group, low })   tubs.update(x, y, beds)   every frame
import * as THREE from 'three';
import { Kit, kitMaterial } from '../kit.js';

const { sin, cos, PI, hypot, floor } = Math, rnd = (a, b, c = 0) => { const v = sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - floor(v); }, NAME = 'planter0', RIM = 0.35, TOP = 0.485;
/** hang: how far it falls over the rim, metres; leaf, own: colours; r: size of a flower; petals; heads: how many. */
const PLANTS = {
  bulbs: { hang: 0.02, leaf: [0.055, 0.105, 0.034], r: 0.024, heads: 74, eye: [0.60, 0.42, 0.03], own: [[0.22, 0.09, 0.42], [0.60, 0.42, 0.04], [0.60, 0.57, 0.54], [0.34, 0.035, 0.08]] },
  summer: { hang: 0.17, leaf: [0.060, 0.120, 0.034], r: 0.027, heads: 96, eye: null, own: [[0.52, 0.06, 0.25], [0.60, 0.56, 0.60], [0.26, 0.06, 0.40], [0.60, 0.20, 0.28]] },
  mums: { hang: 0.05, leaf: [0.050, 0.092, 0.034], r: 0.017, heads: 150, eye: null, own: [[0.55, 0.32, 0.03], [0.36, 0.06, 0.045], [0.52, 0.19, 0.03], [0.34, 0.10, 0.22]] },
  greens: { hang: 0.11, leaf: [0.022, 0.060, 0.028], r: 0.007, heads: 26, eye: null, needle: true, own: [[0.42, 0.018, 0.016]] },
};
/** A wreath of leaves and flowers that lies on the rim. */
export function wreath(what, low) {
  const P = PLANTS[what], k = new Kit(), tri = (p, d, w, n) => { const l = hypot(d[0], d[1]) || 1, sx = -d[1] / l, sy = d[0] / l, a = k.vert(...p, ...n), b = k.vert(p[0] + d[0] * 0.5 + sx * w, p[1] + d[1] * 0.5 + sy * w, p[2] + d[2] * 0.5, ...n), c = k.vert(p[0] + d[0], p[1] + d[1], p[2] + d[2], ...n), e = k.vert(p[0] + d[0] * 0.5 - sx * w, p[1] + d[1] * 0.5 - sy * w, p[2] + d[2] * 0.5, ...n); k.i.push(a, b, c, a, c, e); };
  /** A place on the cushion: u round the tub, t 0 inside .. 1 where it hangs lowest. */
  const at = (u, t, up = 0) => { const wave = 0.55 + 0.45 * sin(u * 3 + 1) * sin(u * 5 + 2), h = P.hang * wave, r = RIM - 0.15 + 0.20 * sin(Math.min(1, t * 1.25) * PI * 0.5) + up * t, z = TOP + 0.028 + 0.030 * sin(Math.min(1, t * 2) * PI) + up * (1 - t) - (t > 0.5 ? (t - 0.5) * 2 * h : 0); return [[cos(u) * r, sin(u) * r, z], [cos(u) * (0.15 + t), sin(u) * (0.15 + t), 1.1 - t]]; };
  // the cushion itself, dark: what one sees between the leaves
  const A = low ? 16 : 28, B = low ? 3 : 5, id0 = k.p.length / 3; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = ((i % A) / A) * 2 * PI, g = 0.30 + 0.25 * rnd(i % A, j, 11), [p, n] = at(u, j / B, -0.006 + 0.014 * rnd(i % A, j, 12)); k.set(new THREE.Color(P.leaf[0] * g, P.leaf[1] * g, P.leaf[2] * g), 0.9); k.vert(...p, ...n); } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = id0 + i * (B + 1) + j, b = a + B + 1; k.i.push(a, a + 1, b + 1, a, b + 1, b); }
  const N = low ? 150 : P.needle ? 620 : 460; for (let i = 0; i < N; i++) { const u = i * 2.39996, t = rnd(i, 1), g = 0.6 + 0.7 * rnd(i, 2), [p, n] = at(u, t), a = u + (rnd(i, 3) - 0.5) * 2.4, s = (P.needle ? 0.085 : 0.050) * (low ? 1.5 : 1); k.set(new THREE.Color(P.leaf[0] * g, P.leaf[1] * g, P.leaf[2] * g), 0.75); tri(p, [cos(a) * s, sin(a) * s, 0.012 - t * 0.03 + (rnd(i, 4) - 0.5) * 0.03], (P.needle ? 0.007 : 0.015) * (low ? 1.4 : 1), n); }
  const H = low ? floor(P.heads * 0.45) : P.heads, big = low ? 1.4 : 1; for (let i = 0; i < H; i++) { const u = i * 2.39996 + 0.7 + (rnd(i, 5) - 0.5) * 0.9, t = 0.1 + 0.88 * rnd(i, 6), c = P.own[floor(rnd(floor(u * 1.4), 7) * P.own.length)], g = 0.75 + 0.4 * rnd(i, 8), [p, n] = at(u, t, 0.016), r = P.r * big * (0.8 + 0.4 * rnd(i, 9)), l = hypot(...n), z = n.map((q) => q / l), a = [-z[1], z[0], 0], al = hypot(...a) || 1, X = a.map((q) => q / al), Y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]];
    k.set(new THREE.Color(c[0] * g * 0.55, c[1] * g * 0.55, c[2] * g * 0.55), 0.7); const m = k.vert(...p, ...n), id = []; k.set(new THREE.Color(c[0] * g, c[1] * g, c[2] * g), 0.7); for (let j = 0; j < 7; j++) { const b = (j / 7) * 2 * PI + i, q = r * (j % 2 ? 0.86 : 1.06); id.push(k.vert(...p.map((v, e) => v + (X[e] * cos(b) + Y[e] * sin(b)) * q + z[e] * r * 0.35), ...n)); } for (let j = 0; j < 7; j++) k.i.push(m, id[j], id[(j + 1) % 7]);
    if (P.eye && !low) { k.set(new THREE.Color(...P.eye), 0.7); const o = p.map((v, e) => v + z[e] * r * 0.4), id2 = [0, 1, 2].map((j) => k.vert(...o.map((v, e) => v + (X[e] * cos(j * 2.094) + Y[e] * sin(j * 2.094)) * r * 0.24), ...n)); k.i.push(...id2); } }
  return k.done();
}
export function createTubs({ things, group, low }) {
  const REACH = low ? 45 : 90, made = {}, m4 = new THREE.Matrix4(); let mat = null, now = '', lx = 1e9, ly = 0, v = -1, wait = 0, mesh = null;
  const make = (geo, n) => { const m = new THREE.InstancedMesh(geo, (mat ||= kitMaterial({ side: THREE.DoubleSide })), n); m.name = 'tubs'; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; group.add(m); return m; };
  return {
    get count() { return mesh?.visible ? mesh.count : 0; }, get now() { return now; },
    update(x, y, beds) {
      const what = PLANTS[beds] ? beds : ''; if (what !== now) { now = what; v = -1; wait = 0; if (mesh) { mesh.removeFromParent(); mesh.dispose(); mesh = null; } } if (!now || things.state !== 'here' || --wait > 0 || (v === things.pool.v && hypot(x - lx, y - ly) < 6)) return; wait = 15; lx = x; ly = y; v = things.pool.v; mesh ||= make((made[now] ||= wreath(now, low)), 16);
      const P = things.pool, A = P.at, M = P.mats.image.data, L = []; for (const b of P.blocks) { if (hypot(b.x - x, b.y - y) > b.r + REACH) continue; for (const i of b.ids) if (P.kind[i]?.name === NAME && !P.gone[i] && hypot(A[i * 4] - x, A[i * 4 + 1] - y) < REACH && rnd(Math.round(M[i * 16 + 12] * 4), Math.round(M[i * 16 + 13] * 4), 5) < 0.75) L.push(i); }
      if (L.length > mesh.instanceMatrix.count) { const g = mesh.geometry; mesh.removeFromParent(); mesh.dispose(); mesh = make(g, L.length + 16); } L.forEach((i, n) => mesh.setMatrixAt(n, m4.fromArray(M, i * 16))); mesh.count = L.length; mesh.visible = L.length > 0; mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { mesh?.dispose(); for (const g of Object.values(made)) g.dispose(); mat?.dispose(); },
  };
}
