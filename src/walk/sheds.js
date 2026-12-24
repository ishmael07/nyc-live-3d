// Sidewalk sheds where the city has a permit for one: steel posts and beams, a plank deck, green plywood around it. Built to the length of the front and the depth of its sidewalk.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';

const Z0 = 0.15, STEEL = [0x7e8588, 0.42, 0.7], DECK = 2.92, WALL = 1.07;
/** Ground plan of one shed: origin at the front's first corner, ux/uy along the front, nx/ny toward the road. `kerb` gives metres to the kerb. */
export function plan(ax, ay, bx, by, kerb) {
  const L = Math.hypot(bx - ax, by - ay); if (L < 3) return null; const ux = (bx - ax) / L, uy = (by - ay) / L, mx = (ax + bx) / 2, my = (ay + by) / 2, side = kerb(mx + uy * 1.5, my - ux * 1.5) < kerb(mx - uy * 1.5, my + ux * 1.5) ? 1 : -1, nx = uy * side, ny = -ux * side;
  let d = 9; for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) { const x = ax + (bx - ax) * f, y = ay + (by - ay) * f; let q = 0.4; while (q < 6 && kerb(x + nx * q, y + ny * q) > 0.55) q += 0.2; d = Math.min(d, q); } if (d < 1.5) return null;
  const depth = Math.min(d, 4.4), n = Math.max(1, Math.round(L / 2.7)), posts = []; for (let i = 0; i <= n; i++) { const t = 0.12 + ((L - 0.24) * i) / n; for (const q of [0.32, depth]) posts.push([ax + ux * t + nx * q, ay + uy * t + ny * q]); }
  return { L, ux, uy, nx, ny, depth, n, posts };
}
/** Geometry of a shed relative to (ox, oy). */
export function build(k, ax, ay, P, ox, oy, fine) {
  const { L, ux, uy, nx, ny, depth: D, n } = P, flip = ux * ny - uy * nx < 0, at = (t, q, z) => [ax + ux * t + nx * q - ox, ay + uy * t + ny * q - oy, z + Z0];
  const face = (a, b, c, d, uv) => (flip ? k.quad(b, a, d, c, uv) : k.quad(a, b, c, d, uv)), box = (t0, q0, z0, t1, q1, z1) => { const p = (t, q, z) => at(t, q, z); face(p(t0, q0, z1), p(t1, q0, z1), p(t1, q1, z1), p(t0, q1, z1)); face(p(t0, q1, z0), p(t1, q1, z0), p(t1, q0, z0), p(t0, q0, z0)); face(p(t0, q0, z0), p(t1, q0, z0), p(t1, q0, z1), p(t0, q0, z1)); face(p(t1, q1, z0), p(t0, q1, z0), p(t0, q1, z1), p(t1, q1, z1)); face(p(t1, q0, z0), p(t1, q1, z0), p(t1, q1, z1), p(t1, q0, z1)); face(p(t0, q1, z0), p(t0, q0, z0), p(t0, q0, z1), p(t0, q1, z1)); };
  const T = (i) => 0.12 + ((L - 0.24) * i) / n, tube = (a, b, r, s) => k.tube([a, b], r, s); k.set(...STEEL);
  for (let i = 0; i <= n; i++) for (const q of [0.32, D]) { tube(at(T(i), q, 0), at(T(i), q, DECK - 0.38), 0.045, fine ? 8 : 5); box(T(i) - 0.1, q - 0.1, 0, T(i) + 0.1, q + 0.1, 0.018); }
  for (const q of [0.32, D]) box(-0.1, q - 0.05, DECK - 0.38, L + 0.1, q + 0.05, DECK - 0.2); const J = Math.max(2, Math.round(L / (fine ? 0.61 : 1.22))); for (let i = 0; i <= J; i++) { const t = 0.05 + ((L - 0.1) * i) / J; box(t - 0.03, 0.12, DECK - 0.2, t + 0.03, D + 0.3, DECK - 0.1); }
  for (let i = 0; i < n; i++) { if (i % 2 === 0) { tube(at(T(i), 0.32, 0.3), at(T(i + 1), 0.32, DECK - 0.6), 0.017, 4); tube(at(T(i), 0.32, DECK - 0.6), at(T(i + 1), 0.32, 0.3), 0.017, 4); } } for (let i = 0; i <= n; i += Math.max(1, n)) { tube(at(T(i), 0.32, DECK - 0.55), at(T(i), D, DECK - 1.15), 0.017, 4); tube(at(T(i), D, DECK - 0.55), at(T(i), 0.32, DECK - 1.15), 0.017, 4); } for (const q of [0.32]) tube(at(0.12, q, 1.05), at(L - 0.12, q, 1.05), 0.022, 5);
  k.set(0x8b7452, 0.92); box(-0.12, 0.06, DECK - 0.1, L + 0.12, D + 0.34, DECK - 0.05); // planks
  // plywood: sheets of 4 ft, each a little different in tone
  const G = new THREE.Color(0x1f4a36), sheet = (t0, q0, t1, q1, out) => { const l = Math.hypot(t1 - t0, q1 - q0), m = Math.max(1, Math.round(l / 1.22)); for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m, g = 0.9 + 0.22 * Math.abs(Math.sin(ax * 7.3 + ay * 3.1 + i * 12.9 + q0 * 5)); k.set(G.clone().multiplyScalar(g), 0.62); const e = 0.006 / l, p = (f, z, o) => at(t0 + (t1 - t0) * f + out[0] * o, q0 + (q1 - q0) * f + out[1] * o, z); const A = p(a + e, DECK - 0.24, 0.012), B = p(b - e, DECK - 0.24, 0.012), C = p(b - e, DECK + WALL, 0.012), E = p(a + e, DECK + WALL, 0.012); quad2(A, B, C, E); const A2 = p(a, DECK - 0.05, -0.012), B2 = p(b, DECK - 0.05, -0.012), C2 = p(b, DECK + WALL, -0.012), E2 = p(a, DECK + WALL, -0.012); quad2(B2, A2, E2, C2); } k.set(0x17382a, 0.6); };
  const quad2 = (a, b, c, d) => face(a, b, c, d), F = D + 0.32; sheet(L + 0.12, F, -0.12, F, [0, 1]); sheet(-0.12, F, -0.12, 0.06, [-1, 0]); sheet(L + 0.12, 0.06, L + 0.12, F, [1, 0]);
  k.set(0x24523d, 0.6); box(-0.16, F - 0.02, DECK + WALL, L + 0.16, F + 0.05, DECK + WALL + 0.04); box(-0.16, F - 0.02, DECK - 0.27, L + 0.16, F + 0.04, DECK - 0.22); if (fine) for (let i = 0, m = Math.round(L / 2.44); i <= m; i++) { const t = (L * i) / Math.max(1, m); box(t - 0.02, F + 0.012, DECK - 0.22, t + 0.02, F + 0.035, DECK + WALL); }
  k.set(0xf1f1ec, 0.55); const w = at(1.0, F + 0.04, 0); void w; box(0.7, F + 0.014, DECK + 0.28, 1.62, F + 0.03, DECK + 0.86); k.set(0x20456e, 0.55); box(0.7, F + 0.03, DECK + 0.74, 1.62, F + 0.034, DECK + 0.86);
  k.set(0xfff0d2, 0.3, 0, 9); for (let i = 0; i < n; i += 2) { const t = (T(i) + T(i + 1)) / 2; box(t - 0.3, D * 0.5 - 0.05, DECK - 0.27, t + 0.3, D * 0.5 + 0.05, DECK - 0.21); } return k;
}
export function createSheds({ streets, lamps, quality }) {
  const group = new THREE.Group(), mat = kitMaterial(), made = new Map(), fine = quality !== 'low'; let count = 0;
  streets.on.add.push((c) => {
    if (!c.sheds?.length) return; const key = `${c.i},${c.j}`, k = new Kit(), S = c.sheds, light = []; let n = 0;
    for (let i = 0; i < S.length; i += 4) { const [ax, ay, bx, by] = S.subarray(i, i + 4), P = plan(ax, ay, bx, by, (x, y) => streets.kerb(x, y)); if (!P) continue; build(k, ax, ay, P, c.ox, c.oy, fine); n++; for (const [x, y] of P.posts) c.posts.push(x, y, 0.07); for (let q = 0; q < P.n; q += 2) { const t = ((q + 1) * P.L) / P.n; light.push([ax + P.ux * t + P.nx * P.depth * 0.5, ay + P.uy * t + P.ny * P.depth * 0.5, 7, 2.6, 2.2, 1.6, 0, 0]); } }
    if (!n) return; const g = k.done(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.position.set(c.ox, c.oy, 0); m.castShadow = m.receiveShadow = true; group.add(m); made.set(key, { m, n }); count += n; if (light.length) lamps?.add(`shed${key}`, light);
  });
  streets.on.drop.push((c) => { const key = `${c.i},${c.j}`, o = made.get(key); if (!o) return; made.delete(key); count -= o.n; o.m.removeFromParent(); o.m.geometry.dispose(); lamps?.drop(`shed${key}`); });
  return { group, get count() { return count; }, get triangles() { let t = 0; for (const o of made.values()) t += o.m.geometry.index.count / 3; return t; }, update() {}, dispose() { for (const o of made.values()) o.m.geometry.dispose(); mat.dispose(); } };
}
