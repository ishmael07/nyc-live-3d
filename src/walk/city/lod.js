// How much of each house is drawn: walls with real openings and full windows close by, simple ones further off, flat ones beyond. Keeps the lists of parts.
import * as THREE from 'three';
import { KIND, compile } from './parts.js';
const { max, hypot } = Math;
// how far (share of the full radius) the rich form of a part is worth its triangles
const CLOSE = { fe: 0.5, feLast: 0.5, gooseneck: 0.6, balcony: 0.6, rail: 0.7, fence: 0.7, bracket: 0.65, voussoir: 0.65, arch: 0.75, hood: 0.75, planter: 0.6, ac: 0.75, column: 0.75 }, close = KIND.map((k) => CLOSE[k.name] ?? 0.9);

/** One buffer of parts per kind and level; filled anew whenever the player has moved a little. */
export function createParts({ mats, low, group }) {
  const herds = []; let bytes = 0; const box = new THREE.Sphere(new THREE.Vector3(), 260);
  for (const k of KIND) for (const lod of [0, 1]) {
    const c = compile(k, lod); if (!c) { herds.push(null); continue; } const g = new THREE.InstancedBufferGeometry(), at = (n, a, s, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); at('position', c.pos, 3); at('aMw', c.mov[0], 3); at('aMh', c.mov[1], 3); at('aMd', c.mov[2], 3); at('aNor', c.nor, 4); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); g.boundingSphere = box; g.instanceCount = 0;
    const m = new THREE.Mesh(g, mats.part[lod]); m.frustumCulled = false; m.visible = false; m.castShadow = k.cast > 0; m.customDepthMaterial = mats.partDark[lod]; m.userData.cast = lod ? k.cast & 6 : k.cast & 3; m.name = `${k.name}${lod}`; group.add(m); bytes += c.pos.byteLength * 4 + c.nor.byteLength + c.idx.byteLength; herds.push({ m, g, tris: c.tris, cap: 0, n: 0, buf: null, a: null });
  }
  const room = (h, n) => { if (n <= h.cap) return; const cap = max(16, n, Math.ceil(h.cap * 1.5)), a = new Float32Array(cap * 16); if (h.a) a.set(h.a); h.cap = cap; h.a = a; h.buf = new THREE.InstancedInterleavedBuffer(a, 16); h.buf.setUsage(THREE.DynamicDrawUsage); h.g.dispose(); ['iA', 'iB', 'iC', 'iD'].forEach((s, i) => h.g.setAttribute(s, new THREE.InterleavedBufferAttribute(h.buf, 4, i * 4))); };
  return {
    herds, get bytes() { return bytes + herds.reduce((a, h) => a + (h ? h.cap * 64 : 0), 0); },
    /** chunks near the player; origin = where the group stands; look = [x, y] of the view, for what lies behind; hide(x, y, z, nx, ny) = covered by a board. */
    fill(chunks, eye, origin, look, level, { hide = null, reach, full }) {
      for (const h of herds) if (h) h.n = 0; let n = 0;
      for (const c of chunks) { const N = c.near; if (!N) continue; const dx = c.x - origin.x, dy = c.y - origin.y, G = N.groups, S = N.spans, I = N.inst, ex = eye.x - c.x, ey = eye.y - c.y; for (let g = 0, m = G.length; g < m; g += 8) {
        const was = level(c, G[g + 6]); let L = was; if (L <= 0) continue; const x = ex - G[g], y = ey - G[g + 1], z = eye.z - G[g + 2], r = G[g + 3], d = hypot(x, y, z); if (d - r > reach) continue; const rich = L > 1; // upper floors of a tall house are far away even at its foot
        if (x * G[g + 4] + y * G[g + 5] < -r * 0.2 - 1.2 && d > r) continue; const flat = hypot(x, y); if (flat > 16 + r && -(x * look[0] + y * look[1]) < flat * 0.28 - r) continue; if (hide && hide(G[g] + c.x, G[g + 1] + c.y, G[g + 2], G[g + 4], G[g + 5])) continue;
        const e = g + 8 < m ? G[g + 15] : S.length / 3; for (let s = G[g + 7]; s < e; s++) { const k = S[s * 3], from = S[s * 3 + 1], q = S[s * 3 + 2], plain = rich && d - r > full * close[k] ? 1 : 0; L = plain ? 1 : was; for (const lod of [0, 1]) { if (lod === 0 ? L <= 1 : L >= 2) continue; const h = herds[k * 2 + lod]; if (!h) continue; room(h, h.n + q); const a = h.a; a.set(I.subarray(from * 16, (from + q) * 16), h.n * 16); for (let i = h.n; i < h.n + q; i++) { a[i * 16] += dx; a[i * 16 + 1] += dy; a[i * 16 + 10] += c.row; a[i * 16 + 15] = plain; } h.n += q; n += q; } }
      } }
      for (const h of herds) if (h) { h.m.visible = h.n > 0; h.g.instanceCount = h.n; if (h.n) { h.buf.clearUpdateRanges(); h.buf.addUpdateRange(0, h.n * 16); h.buf.needsUpdate = true; } } return n;
    },
    count() { let t = 0, d = 0, n = 0; for (const h of herds) if (h?.n) { t += h.n * h.tris; d++; n += h.n; } return { triangles: t, draws: d, instances: n }; },
    dispose() { for (const h of herds) if (h) { h.g.dispose(); h.m.removeFromParent(); } },
  };
}
/** Wanted detail of a house at distance d: 2 full, 1 simple, 0 flat; keeps what it has until the border is passed by some way. */
export function want(d, has, near, far) { if (d < near * (has >= 2 ? 1.12 : 1)) return 2; if (d < far * (has >= 1 ? 1.1 : 1)) return 1; return 0; }
