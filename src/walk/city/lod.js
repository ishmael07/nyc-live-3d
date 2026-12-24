// How much of each house is drawn: walls with real openings and full windows close by, simple ones further off, flat ones beyond. Keeps the lists of parts and walls.
import * as THREE from 'three';
import { KIND, compile } from './parts.js';
const { max, min, hypot, sqrt } = Math;
// how far (share of the full radius) the rich form of a part is worth its triangles
const CLOSE = { fe: 0.5, feLast: 0.5, gooseneck: 0.6, balcony: 0.6, rail: 0.7, fence: 0.7, bracket: 0.65, voussoir: 0.5, arch: 0.6, hood: 0.6, planter: 0.6, ac: 0.75, column: 0.5, jack: 0.6, slab: 0.65, door1: 0.7, door2: 0.7, portal: 0.7, awning: 0.8, lantern: 0.7, goose: 0.7, shutter: 0.6, baluster: 0.6, gateHome: 0.7, attic: 0.7, post: 0.7, bin: 0.7 }, close = KIND.map((k) => CLOSE[k.name] ?? (/^win/.test(k.name) ? 0.72 : 0.9));
// and how far (share of the whole reach) small things are drawn at all
const FAR = { slab: 0.75, dentil: 0.6, jack: 0.75, voussoir: 0.75, ac: 0.75, sleeve: 0.5, intercom: 0.4, pipe: 0.5, hatch: 0.5, planter: 0.7, goose: 0.6, gooseneck: 0.75, bracket: 0.8, hood: 0.85, grille: 0.8, bar: 0.9, shutter: 0.9, baluster: 0.8, bin: 0.6 }, last = KIND.map((k) => FAR[k.name] ?? 1);
/** For meshes that only throw shadows: the picture leaves them out, the shadow maps draw them with their own depth material. */
export const ghost = () => new THREE.MeshBasicMaterial({ visible: false });
/** Distance from the ray through the eye towards the sun to a point (x, y, z from the eye): what is far from it cannot shade anything near. */
const FILL = KIND.map((k) => /^(win|arch|door|shop|gate)/.test(k.name)); // what closes an opening: drawn as long as the wall has its openings
const beside = (x, y, z, s) => { const p = x * s.x + y * s.y + z * s.z; return sqrt(max(0, x * x + y * y + z * z - p * p)); };
/** The same for an upright line between two heights. */
const besideLine = (x, y, z0, z1, s) => { const k = 1 - s.z * s.z, z = k > 1e-4 ? ((x * s.x + y * s.y) * s.z) / k : z0; return beside(x, y, max(z0, min(z1, z)), s); };
const NEAR0 = 21, NEAR1 = 70; // metres around the eye that the first and second shadow map can show

/** One buffer of parts per kind and level; filled anew whenever the player has moved a little. Each has up to two smaller twins for the shadow maps. */
export function createParts({ mats, low, group }) {
  const herds = [], all = [], none = ghost(); let bytes = 0; const box = new THREE.Sphere(new THREE.Vector3(), 260);
  function herd(k, c, lod, cast, seen) {
    const g = new THREE.InstancedBufferGeometry(), at = (n, a, s, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); at('position', c.pos, 3); at('aMw', c.mov[0], 3); at('aMh', c.mov[1], 3); at('aMd', c.mov[2], 3); at('aNor', c.nor, 4); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); g.boundingSphere = box; g.instanceCount = 0;
    const m = new THREE.Mesh(g, seen ? mats.part[lod] : none); m.frustumCulled = false; m.visible = false; m.castShadow = cast > 0; m.customDepthMaterial = mats.partDark[lod]; m.userData.cast = cast; m.name = `${k.name}${lod}${seen ? '' : ' shadow'}`; group.add(m); bytes += c.pos.byteLength * 4 + c.nor.byteLength + c.idx.byteLength; const h = { m, g, tris: c.tris, cap: 0, n: 0, buf: null, a: null }; all.push(h); return h;
  }
  for (const k of KIND) for (const lod of [0, 1]) {
    if (lod && /^win[1-9]$/.test(k.name)) { herds.push(herds[1]); continue; } // from afar all windows have the same shape: one draw for the lot
    const c = compile(k, lod); if (!c) { herds.push(null); continue; } const h = herd(k, c, lod, !low && lod ? k.cast & 4 : 0, true), wide = k.cast & (low ? 6 : 2);
    h.s0 = k.cast & 1 && (!lod || k.cast & 4) ? herd(k, c, lod, 1, false) : null; h.s1 = wide ? herd(k, c, lod, wide, false) : null; herds.push(h);
  }
  if (!/^win0$/.test(KIND[0].name)) throw Error('windows come first');
  const room = (h, n) => { if (n <= h.cap) return; const cap = max(16, n, Math.ceil(h.cap * 1.5)), a = new Float32Array(cap * 16); if (h.a) a.set(h.a); h.cap = cap; h.a = a; h.buf = new THREE.InstancedInterleavedBuffer(a, 16); h.buf.setUsage(THREE.DynamicDrawUsage); h.g.dispose(); ['iA', 'iB', 'iC', 'iD'].forEach((s, i) => h.g.setAttribute(s, new THREE.InterleavedBufferAttribute(h.buf, 4, i * 4))); };
  const put = (h, I, from, q, dx, dy, row, plain) => { room(h, h.n + q); const a = h.a; a.set(I.subarray(from * 16, (from + q) * 16), h.n * 16); for (let i = h.n; i < h.n + q; i++) { a[i * 16] += dx; a[i * 16 + 1] += dy; a[i * 16 + 10] += row; a[i * 16 + 15] = plain; } h.n += q; };
  return {
    herds, get bytes() { return bytes + all.reduce((a, h) => a + h.cap * 64, 0); },
    /** chunks near the player; origin = where the group stands; look = [x, y] of the view, for what lies behind; hide(x, y, z, nx, ny) = covered by a board; sun = direction to it. */
    fill(chunks, eye, origin, look, level, { hide = null, reach, full, sun }) {
      for (const h of all) h.n = 0; let n = 0;
      for (const c of chunks) { const N = c.near; if (!N) continue; const dx = c.x - origin.x, dy = c.y - origin.y, G = N.groups, S = N.spans, I = N.inst, ex = eye.x - c.x, ey = eye.y - c.y; for (let g = 0, m = G.length; g < m; g += 8) {
        const was = level(c, G[g + 6]); if (was <= 0) continue; const x = ex - G[g], y = ey - G[g + 1], z = eye.z - G[g + 2], r = G[g + 3], d = hypot(x, y, z); const rich = was > 1; // upper floors of a tall house are far away even at its foot
        if (x * G[g + 4] + y * G[g + 5] < -r * 0.2 - 1.2 && d > r) continue; const flat = hypot(x, y); if (flat > 16 + r && -(x * look[0] + y * look[1]) < flat * 0.38 - r) continue; if (hide && hide(G[g] + c.x, G[g + 1] + c.y, G[g + 2], G[g + 4], G[g + 5])) continue;
        const lit = G[g + 4] * sun.x + G[g + 5] * sun.y > -0.02 ? beside(x, y, z, sun) - r : 1e9; // a wall in its own shade throws none that anybody sees
        const e = g + 8 < m ? G[g + 15] : S.length / 3; for (let s = G[g + 7]; s < e; s++) { const k = S[s * 3]; if (!FILL[k] && d - r > reach * last[k]) continue; const from = S[s * 3 + 1], q = S[s * 3 + 2], plain = rich && d - r * 0.6 > full * close[k] ? 1 : 0, L = plain ? 1 : was; for (const lod of [0, 1]) {
          if (lod === 0 ? L <= 1 : L >= 2) continue; const h = herds[k * 2 + lod]; if (!h) continue; put(h, I, from, q, dx, dy, c.row, plain); n += q; if (h.s0 && lit < NEAR0) put(h.s0, I, from, q, dx, dy, c.row, plain); if (h.s1 && (low ? lit < 1e8 : lit < NEAR1)) put(h.s1, I, from, q, dx, dy, c.row, plain);
        } }
      } }
      for (const h of all) { h.m.visible = h.n > 0; h.g.instanceCount = h.n; if (h.n) { h.buf.clearUpdateRanges(); h.buf.addUpdateRange(0, h.n * 16); h.buf.needsUpdate = true; } } return n;
    },
    count() { let t = 0, d = 0, n = 0; for (const h of new Set(herds)) if (h?.n) { t += h.n * h.tris; d++; n += h.n; } return { triangles: t, draws: d, instances: n }; },
    dispose() { for (const h of all) { h.g.dispose(); h.m.removeFromParent(); } none.dispose(); },
  };
}
/** Picks the near walls of a chunk that face the eye, and of these the ones the sun can reach for the two finest shadow maps. meshes = [drawn, first map, second map]. */
export function pickWalls(c, meshes, eye, look, sun, low) {
  const R = c.near.runs, all = c.near.idx, X = eye.x - c.x, Y = eye.y - c.y, at = [0, 0, 0], sig = [1, 1, 1], ix = meshes.map((m) => m.geometry.index.array), want = []; for (let i = 0; i < R.length; i += 8) {
    if (!c.near.on(R[i + 2])) continue; const x = X - R[i + 3], y = Y - R[i + 4], h = R[i + 5], nx = R[i + 6], ny = R[i + 7], d = hypot(x, y); if (x * nx + y * ny < -1.3 || (d > 18 + h && -(x * look[0] + y * look[1]) < d * 0.38 - h)) continue;
    const l = nx * sun.x + ny * sun.y > -0.02 ? besideLine(-x, -y, -eye.z, 46 - eye.z, sun) - h : 1e9; want.push(i, l < NEAR0 ? 1 : 0, l < (low ? 1e8 : NEAR1) ? 1 : 0); for (let k = 0; k < 3; k++) if (k === 0 || want[want.length - 3 + k]) sig[k] = (Math.imul(sig[k], 31) + i + 7) | 0;
  }
  meshes.forEach((m, k) => {
    if (m.userData.sig === sig[k]) return; m.userData.sig = sig[k]; const a = ix[k]; for (let q = 0; q < want.length; q += 3) { if (k && !want[q + k]) continue; const f = R[want[q]], n = R[want[q] + 1]; if (at[k] + n > a.length) break; a.set(all.subarray(f, f + n), at[k]); at[k] += n; }
    const g = m.geometry, b = g.index; g.setDrawRange(0, at[k]); m.visible = at[k] > 0; if (at[k]) { b.clearUpdateRanges(); b.addUpdateRange(0, at[k]); b.needsUpdate = true; }
  });
  return meshes[0].geometry.drawRange.count / 3;
}
/** Wanted detail of a house at distance d: 2 full, 1 simple, 0 flat; keeps what it has until the border is passed by some way. */
export function want(d, has, near, far) { if (d < near * (has >= 2 ? 1.12 : 1)) return 2; if (d < far * (has >= 1 ? 1.1 : 1)) return 1; return 0; }
