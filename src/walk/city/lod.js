// How much of each house is drawn: walls with real openings and full windows close by, simple ones further off, flat ones beyond. Keeps the lists of parts and walls.
import * as THREE from 'three';
import { KIND, compile } from './parts.js';
const { max, min, sqrt } = Math;
// how far (share of the full radius) the rich form of a part is worth its triangles
const CLOSE = { fe: 0.5, feLast: 0.5, gooseneck: 0.6, balcony: 0.6, rail: 0.7, fence: 0.7, bracket: 0.65, voussoir: 0.5, arch: 0.6, hood: 0.6, planter: 0.6, ac: 0.75, column: 0.5, jack: 0.6, slab: 0.65, door1: 0.7, door2: 0.7, portal: 0.7, awning: 0.8, lantern: 0.7, goose: 0.7, shutter: 0.6, baluster: 0.6, gateHome: 0.7, attic: 0.7, post: 0.7, bin: 0.7, awningBox: 0.8, string: 0.5, wreath: 0.6, crate: 0.6, bucket: 0.5, fir: 0.7, aframe: 0.7 }, close = KIND.map((k) => CLOSE[k.name] ?? (/^win/.test(k.name) ? 0.72 : 0.9));
// and how far (share of the whole reach) small things are drawn at all
const FAR = { slab: 0.75, dentil: 0.6, jack: 0.75, voussoir: 0.75, ac: 0.75, sleeve: 0.5, intercom: 0.4, pipe: 0.5, hatch: 0.5, planter: 0.7, goose: 0.6, gooseneck: 0.75, bracket: 0.8, hood: 0.85, grille: 0.8, bar: 0.9, shutter: 0.9, baluster: 0.8, bin: 0.6, string: 0.6, wreath: 0.75, crate: 0.8, bucket: 0.6, aframe: 0.7 }, last = KIND.map((k) => FAR[k.name] ?? 1);
/** For meshes that only throw shadows: the picture leaves them out, the shadow maps draw them with their own depth material. */
export const ghost = () => new THREE.MeshBasicMaterial({ visible: false });
/** Distance from the ray through the eye towards the sun to a point (x, y, z from the eye): what is far from it cannot shade anything near. */
const FILL = KIND.map((k) => /^(win|arch|door|shop|gate)/.test(k.name)); // what closes an opening: drawn as long as the wall has its openings
const beside = (x, y, z, s) => { const p = x * s.x + y * s.y + z * s.z; return sqrt(max(0, x * x + y * y + z * z - p * p)); };
/** The same for an upright line between two heights. */
const besideLine = (x, y, z0, z1, s) => { const k = 1 - s.z * s.z, z = k > 1e-4 ? ((x * s.x + y * s.y) * s.z) / k : z0; return beside(x, y, max(z0, min(z1, z)), s); };
const NEAR0 = 21, NEAR1 = 70; // metres around the eye that the first and second shadow map can show

/** One buffer of parts per kind and level. The list is made anew in small slices beside the one that is drawn, whenever the player has moved or turned a little, and takes its place when it is whole. Each has up to two smaller twins for the shadow maps. */
export function createParts({ mats, low, group }) {
  const herds = [], all = [], none = ghost(); let bytes = 0; const box = new THREE.Sphere(new THREE.Vector3(), 260);
  function herd(k, c, lod, cast, seen) {
    const g = new THREE.InstancedBufferGeometry(), at = (n, a, s, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); at('position', c.pos, 3); at('aMw', c.mov[0], 3); at('aMh', c.mov[1], 3); at('aMd', c.mov[2], 3); at('aNor', c.nor, 4); g.setIndex(new THREE.BufferAttribute(c.idx, 1)); g.boundingSphere = box; g.instanceCount = 0;
    const m = new THREE.Mesh(g, seen ? mats.part[lod] : none); m.frustumCulled = false; m.visible = false; m.castShadow = cast > 0; m.customDepthMaterial = mats.partDark[lod]; m.userData.cast = cast; m.name = `${k.name}${lod}${seen ? '' : ' shadow'}`; group.add(m); bytes += c.pos.byteLength * 4 + c.nor.byteLength + c.idx.byteLength; const h = { m, g, tris: c.tris, cap: 0, n: 0, k: 0, buf: null, a: null, b: new Float32Array(64) }; // a, n: what is drawn; b, k: what is being collected
     all.push(h); return h;
  }
  for (const k of KIND) for (const lod of [0, 1]) {
    if (lod && /^win[1-9]$/.test(k.name)) { herds.push(herds[1]); continue; } // from afar all windows have the same shape: one draw for the lot
    const c = compile(k, lod); if (!c) { herds.push(null); continue; } const h = herd(k, c, lod, !low && lod ? k.cast & 4 : 0, true), wide = k.cast & (low ? 6 : 2);
    h.s0 = k.cast & 1 && (!lod || k.cast & 4) ? herd(k, c, lod, 1, false) : null; h.s1 = wide ? herd(k, c, lod, wide, false) : null; herds.push(h);
  }
  if (!/^win0$/.test(KIND[0].name)) throw Error('windows come first');
  const room = (h, n) => { const b = new Float32Array(max(n, Math.ceil(h.b.length / 16 * 1.5)) * 16); b.set(h.b.subarray(0, h.k * 16)); h.b = b; };
  const put = (h, I, from, q, dx, dy, row, plain) => { if ((h.k + q) * 16 > h.b.length) room(h, h.k + q); const b = h.b; let o = h.k * 16; for (let i = from * 16, e = i + q * 16; i < e; i += 16, o += 16) { b[o] = I[i] + dx; b[o + 1] = I[i + 1] + dy; for (let j = 2; j < 15; j++) b[o + j] = I[i + j]; b[o + 10] += row; b[o + 15] = plain; } h.k += q; };
  /** The collected list becomes the drawn one; only what differs goes to the graphics card. */
  const swap = (h) => {
    const n = h.k, e = n * 16, b = h.b; h.n = n; h.m.visible = n > 0; h.g.instanceCount = n; if (!n) return 0;
    if (n > h.cap) { h.cap = b.length / 16; h.a = b.slice(); h.buf = new THREE.InstancedInterleavedBuffer(h.a, 16); h.buf.setUsage(THREE.DynamicDrawUsage); h.g.dispose(); ['iA', 'iB', 'iC', 'iD'].forEach((s, i) => h.g.setAttribute(s, new THREE.InterleavedBufferAttribute(h.buf, 4, i * 4))); return e; }
    const a = h.a; let i = 0, j = e; while (i < e && a[i] === b[i]) i++; if (i === e) return 0; while (a[j - 1] === b[j - 1]) j--; a.set(b.subarray(i, j), i);
    if (h.buf.updateRanges.length > 3) { h.buf.clearUpdateRanges(); h.buf.addUpdateRange(0, a.length); } else h.buf.addUpdateRange(i, j - i); h.buf.needsUpdate = true; return j - i;
  };
  let job = null; const now = () => performance.now();
  return {
    herds, get bytes() { return bytes + all.reduce((a, h) => a + h.cap * 64 + h.b.length * 4, 0); }, get busy() { return !!job; },
    /** Starts a new list. chunks near the player; origin = where the group will stand; look = [x, y, k] of the view, for what lies behind: k = cosine of half its width; hide(x, y, z, nx, ny) = covered by a board; sun = direction to it. */
    begin(chunks, eye, origin, look, level, { hide = null, reach, full, sun }) { for (const h of all) h.k = 0; job = { chunks, eye, ox: origin.x, oy: origin.y, lx: look[0], ly: look[1], lk: look[2] ?? 0.38, level, hide, reach, full, sx: sun.x, sy: sun.y, sun, c: 0, g: 0 }; },
    /** Goes on with the list until the clock shows `end`; true when it is whole. */
    step(end = Infinity) {
      if (!job) return true; const { chunks, eye, ox, oy, lx, ly, lk, level, hide, reach, full, sx, sy, sun } = job; let turn = 0;
      for (; job.c < chunks.length; job.c++, job.g = 0) { const c = chunks[job.c], N = c.near; if (!N) continue; const dx = c.x - ox, dy = c.y - oy, G = N.groups, S = N.spans, I = N.inst, ex = eye.x - c.x, ey = eye.y - c.y, m = G.length, row = c.row; for (let g = job.g; g < m; g += 8) {
        if ((++turn & 15) === 0 && now() > end) { job.g = g; return false; }
        const was = level(c, G[g + 6]); if (was <= 0) continue; const x = ex - G[g], y = ey - G[g + 1], z = eye.z - G[g + 2], r = G[g + 3], nx = G[g + 4], ny = G[g + 5], d = sqrt(x * x + y * y + z * z); const rich = was > 1; // upper floors of a tall house are far away even at its foot
        if (x * nx + y * ny < -r * 0.2 - 1.2 && d > r) continue; const flat = sqrt(x * x + y * y); if (flat > 16 + r && -(x * lx + y * ly) < flat * lk - r) continue; if (hide && hide(G[g] + c.x, G[g + 1] + c.y, G[g + 2], nx, ny)) continue;
        const lit = nx * sx + ny * sy > -0.02 ? beside(x, y, z, sun) - r : 1e9, s0 = lit < NEAR0, s1 = low ? lit < 1e8 : lit < NEAR1; // a wall in its own shade throws none that anybody sees
        const e = g + 8 < m ? G[g + 15] : S.length / 3; for (let s = G[g + 7]; s < e; s++) { const k = S[s * 3]; if (!FILL[k] && d - r > reach * last[k]) continue; const from = S[s * 3 + 1], q = S[s * 3 + 2], plain = rich && d - r * 0.6 > full * close[k] ? 1 : 0, L = plain ? 1 : was; for (let lod = 0; lod < 2; lod++) {
          if (lod === 0 ? L <= 1 : L >= 2) continue; const h = herds[k * 2 + lod]; if (!h) continue; put(h, I, from, q, dx, dy, row, plain); if (h.s0 && s0) put(h.s0, I, from, q, dx, dy, row, plain); if (h.s1 && s1) put(h.s1, I, from, q, dx, dy, row, plain);
        } }
      } }
      return true;
    },
    /** Draws the finished list from now on. Returns how many numbers went to the graphics card. */
    show() { let n = 0; if (job) for (const h of all) n += swap(h); job = null; return n; },
    stop() { job = null; },
    count() { let t = 0, d = 0, n = 0; for (const h of new Set(herds)) if (h?.n) { t += h.n * h.tris; d++; n += h.n; } return { triangles: t, draws: d, instances: n }; },
    dispose() { for (const h of all) { h.g.dispose(); h.m.removeFromParent(); } none.dispose(); },
  };
}
/** Picks the near walls of a chunk that face the eye, and of these the ones the sun can reach for the two finest shadow maps. meshes = [drawn, first map, second map]. */
let WANT = new Int32Array(1536); const AT = [0, 0, 0], SIG = [1, 1, 1];
export function pickWalls(c, meshes, eye, look, sun, low) {
  const R = c.near.runs, all = c.near.idx, X = eye.x - c.x, Y = eye.y - c.y, lk = look[2] ?? 0.38; let w = 0; AT[0] = AT[1] = AT[2] = 0; SIG[0] = SIG[1] = SIG[2] = 1; if (WANT.length < R.length / 8 * 3) WANT = new Int32Array(R.length);
  for (let i = 0; i < R.length; i += 8) {
    if (!c.near.on(R[i + 2])) continue; const x = X - R[i + 3], y = Y - R[i + 4], h = R[i + 5], nx = R[i + 6], ny = R[i + 7], d = sqrt(x * x + y * y); if (x * nx + y * ny < -1.3 || (d > 18 + h && -(x * look[0] + y * look[1]) < d * lk - h)) continue;
    const l = nx * sun.x + ny * sun.y > -0.02 ? besideLine(-x, -y, -eye.z, 46 - eye.z, sun) - h : 1e9; WANT[w] = i; WANT[w + 1] = l < NEAR0 ? 1 : 0; WANT[w + 2] = l < (low ? 1e8 : NEAR1) ? 1 : 0; for (let k = 0; k < 3; k++) if (k === 0 || WANT[w + k]) SIG[k] = (Math.imul(SIG[k], 31) + i + 7) | 0; w += 3;
  }
  for (let k = 0; k < 3; k++) {
    const m = meshes[k], g = m.geometry, b = g.index, a = b.array; if (m.userData.sig === SIG[k]) continue; m.userData.sig = SIG[k]; let at = 0, same = -1; // walls that stand where they stood need no copy and no upload
    for (let q = 0; q < w; q += 3) { if (k && !WANT[q + k]) continue; const f = R[WANT[q]], n = R[WANT[q] + 1]; if (at + n > a.length) break; if (same < 0 && n && (a[at] !== all[f] || a[at + n - 1] !== all[f + n - 1])) same = at; if (same >= 0) a.set(all.subarray(f, f + n), at); at += n; }
    g.setDrawRange(0, at); m.visible = at > 0; if (same >= 0) { if (b.updateRanges?.length > 3) { b.clearUpdateRanges(); b.addUpdateRange(0, a.length); } else b.addUpdateRange(same, at - same); b.needsUpdate = true; }
  }
  return meshes[0].geometry.drawRange.count / 3;
}
/** Wanted detail of a house at distance d: 2 full, 1 simple, 0 flat; keeps what it has until the border is passed by some way. */
export function want(d, has, near, far) { if (d < near * (has >= 2 ? 1.12 : 1)) return 2; if (d < far * (has >= 1 ? 1.1 : 1)) return 1; return 0; }
