// The map draws bridges, elevated tracks and their sleepers for the whole city in one go. From the pavement one sees a street or two of them,
// so on foot such a big thing is drawn in squares: the same buffers, with an index sorted by place, and only the pieces of a herd that are near.
import * as THREE from 'three';

const SIZE = 128, MANY = 12000;
const cuts = new WeakMap();
/** Sorted copy of a geometry with one box per square; made once. geo is for the eye, geoC for the sun. */
export function cut(g) {
  let c = cuts.get(g); if (c) return c; const p = g.attributes.position, idx = g.index, n = (idx ? idx.count : p.count) / 3, at = (i) => (idx ? idx.getX(i) : i), of = new Int32Array(n), ids = new Map(), cells = [];
  for (let t = 0; t < n; t++) { const a = at(t * 3), k = Math.floor(p.getX(a) / SIZE) * 65536 + Math.floor(p.getY(a) / SIZE); let q = ids.get(k); if (q === undefined) { ids.set(k, (q = cells.length)); cells.push({ start: 0, count: 0, materialIndex: 0, b: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }); } of[t] = q; cells[q].count += 3; }
  let s = 0; for (const q of cells) { q.start = s; s += q.count; } const w = cells.map((q) => q.start), out = new Uint32Array(n * 3);
  for (let t = 0; t < n; t++) { const q = of[t], b = cells[q].b; for (let k = 0; k < 3; k++) { const a = at(t * 3 + k), x = p.getX(a), y = p.getY(a), z = p.getZ(a); out[w[q]++] = a; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z; if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z; } }
  const ix = new THREE.BufferAttribute(out, 1), copy = () => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ix); return q; }, geo = copy(), geoC = copy(); c = { geo, geoC, cells }; cuts.set(g, c); g.addEventListener('dispose', () => { geo.dispose(); geoC.dispose(); cuts.delete(g); }); return c;
}
const M = new THREE.Matrix4(), F = new THREE.Frustum(), B = new THREE.Box3();
/** Is it worth it? 1: one big mesh, 2: a big herd. */
export function big(o) { const g = o.geometry; if (!o.isMesh || !g?.attributes.position || g.isInstancedBufferGeometry || g.groups.length || o.isSkinnedMesh) return 0; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; return o.isInstancedMesh ? (o.count * n > MANY && o.count > 5 && !o.instanceColor ? 2 : 0) : n > MANY && !Array.isArray(o.material) ? 1 : 0; }
/** Which squares of a big mesh pass a test (middle and half size of a box in metres). The mesh draws `geo` with a list of one material. */
export function squares(c, o, geo, test) {
  const G = [], e = o.matrixWorld.elements, X = e[12], Y = e[13], Z = e[14]; let last = null;
  for (const q of c.cells) { const b = q.b, x = (b[0] + b[3]) / 2 + X, y = (b[1] + b[4]) / 2 + Y, z = (b[2] + b[5]) / 2 + Z, hx = (b[3] - b[0]) / 2, hy = (b[4] - b[1]) / 2, hz = (b[5] - b[2]) / 2; if (!test(x, y, z, hx, hy, hz)) continue; if (last && last.start + last.count === q.start) last.count += q.count; else G.push((last = { start: q.start, count: q.count, materialIndex: 0 })); }
  geo.groups = G; return G.length;
}
/** The test for a camera. */
export const inView = (cam, behind) => { F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return (x, y, z, hx, hy, hz) => { B.min.set(x - hx, y - hy, z - hz); B.max.set(x + hx, y + hy, z + hz); return F.intersectsBox(B) && !behind?.(x, y, z, hx, hy, hz); }; };
/** The members of a big herd within `far` metres, in a mesh of its own. */
export function around(o, s, eye, far) {
  const v = o.instanceMatrix.version; if (s.herd && s.v === v && s.n === o.count && Math.hypot(eye.x - s.x, eye.y - s.y) < far * 0.12) return s.herd; const a = o.instanceMatrix.array, e = o.matrixWorld.elements, X = eye.x - e[12], Y = eye.y - e[13], R = far * 1.15; let n = 0; const pick = []; for (let i = 0; i < o.count; i++) { const q = i * 16; if (Math.abs(a[q + 12] - X) < R && Math.abs(a[q + 13] - Y) < R) { pick.push(q); n++; } }
  if (!s.herd || s.herd.instanceMatrix.count < n) { s.herd?.dispose(); s.herd = new THREE.InstancedMesh(o.geometry, o.material, Math.max(64, Math.ceil(n * 1.4))); s.herd.frustumCulled = false; s.herd.matrixAutoUpdate = false; s.herd.renderOrder = o.renderOrder; }
  const h = s.herd, w = h.instanceMatrix.array; pick.forEach((q, i) => { for (let k = 0; k < 16; k++) w[i * 16 + k] = a[q + k]; }); h.count = n; h.instanceMatrix.needsUpdate = true; h.matrix.copy(o.matrixWorld); h.matrixWorld.copy(o.matrixWorld); Object.assign(s, { v, n: o.count, x: eye.x, y: eye.y }); return h;
}
