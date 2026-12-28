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

/** The bodies of all parts, cut into pieces of twelve triangles, as one picture of numbers: four of its dots hold one corner (place and slot of the material, then how it moves with the width, the height and the depth of a part, each with a number of the normal). So one draw can show any mixture of parts. first, many: where the pieces of kind * 2 + level begin and how many there are */
export const PIECE = 12; let book = null;
export function pieces() {
  if (book) return book; const C = KIND.flatMap((k) => [compile(k, 0), compile(k, 1)]), first = new Int32Array(C.length), many = new Int32Array(C.length), K = PIECE * 3; let n = 0; C.forEach((c, i) => { if (!c) return; first[i] = n; n += many[i] = Math.ceil(c.tris / PIECE); });
  const W = 1024, rows = Math.ceil((n * K * 4) / W), a = new Float32Array(W * rows * 4); C.forEach((c, i) => { if (!c) return; for (let v = 0, e = many[i] * K; v < e; v++) { const q = c.idx[min(v, c.idx.length - 1)], o = (first[i] * K + v) * 16; for (let k = 0; k < 3; k++) { a[o + k] = c.pos[q * 3 + k]; for (let m = 0; m < 3; m++) a[o + 4 + m * 4 + k] = c.mov[m][q * 3 + k]; a[o + 7 + k * 4] = c.nor[q * 4 + k]; } a[o + 3] = c.nor[q * 4 + 3]; } }); // a piece that is not full ends in triangles without any size
  const tex = new THREE.DataTexture(a, W, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return (book = { tex, first, many, tris: C.map((c) => c?.tris || 0), n });
}
/** The parts of the houses near by: a list per kind and level, and one draw for all kinds of a level (and one or two more for the shadow maps). The lists are made anew in small slices beside those that are drawn, whenever the player has moved or turned a little, and take their place when they are whole. */
export function createParts({ mats, low, group }) {
  const herds = [], all = [], none = ghost(), B = pieces(), box = new THREE.Sphere(new THREE.Vector3(), 260), draws = new Map(), ones = new THREE.BufferAttribute(new Float32Array(PIECE * 9).map((_, i) => (i % 3 ? 0 : i / 3)), 3); const lines = new Uint8Array(257); let rec = new Float32Array(0), tex = null; mats.U.uPiece.value = B.tex;
  /** One draw: every herd of a level that throws its shadow into the same maps. */
  const draw = (lod, cast, seen) => { const key = `${lod}|${cast}|${seen}`; let d = draws.get(key); if (d) return d; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', ones); g.boundingSphere = box; g.instanceCount = 0; const m = new THREE.Mesh(g, seen ? mats.part[lod] : none); m.frustumCulled = false; m.visible = false; m.castShadow = cast > 0; m.customDepthMaterial = mats.partDark[lod]; m.userData.cast = cast; m.userData.mirror = seen; /* gfx/planar.js: without them the houses have holes for windows */ m.name = `house parts ${lod}${seen ? '' : ` shadow ${cast}`}`; group.add(m); draws.set(key, (d = { m, g, seen, list: [], a: new Uint32Array(0), at: null, n: 0 })); return d; };
  const herd = (i, lod, cast, seen) => { const h = { i, tris: B.tris[i], at: 0, cap: 0, n: 0, k: 0, a: null, b: new Float32Array(64) }; draw(lod, cast, seen).list.push(h); all.push(h); return h; }; // a, n: what is drawn; b, k: what is being collected; at: its first record in the picture of all records
  KIND.forEach((k, kind) => { for (const lod of [0, 1]) {
    if (lod && /^win[1-9]$/.test(k.name)) { herds.push(herds[1]); continue; } // from afar all windows have the same shape
    const i = kind * 2 + lod; if (!B.many[i]) { herds.push(null); continue; } const h = herd(i, lod, !low && lod ? k.cast & 4 : 0, true), wide = k.cast & (low ? 6 : 2);
    h.s0 = k.cast & 1 && (!lod || k.cast & 4) ? herd(i, lod, 1, false) : null; h.s1 = wide ? herd(i, lod, wide, false) : null; herds.push(h);
  } });
  if (!/^win0$/.test(KIND[0].name)) throw Error('windows come first');
  const room = (h, n) => { const b = new Float32Array(max(n, Math.ceil(h.b.length / 16 * 1.5)) * 16); b.set(h.b.subarray(0, h.k * 16)); h.b = b; };
  const put = (h, I, from, q, dx, dy, row, plain) => { if ((h.k + q) * 16 > h.b.length) room(h, h.k + q); const b = h.b; let o = h.k * 16; for (let i = from * 16, e = i + q * 16; i < e; i += 16, o += 16) { b[o] = I[i] + dx; b[o + 1] = I[i + 1] + dy; for (let j = 2; j < 15; j++) b[o + j] = I[i + j]; b[o + 10] += row; b[o + 15] = plain; } h.k += q; };
  /** Makes room for more records: every herd gets its place in a new picture, four dots a record, 256 records a line. */
  const lay = () => { let at = 0, more = 0; for (const h of all) more += h.k > h.cap ? Math.ceil(h.k * 1.3) + 4 : h.cap; for (const h of all) { h.at = at; h.cap = more > 65535 ? h.k : h.k > h.cap ? Math.ceil(h.k * 1.3) + 4 : h.cap; at += h.cap; } const rows = max(4, Math.ceil(at / 256)); rec = new Float32Array(rows * 4096); tex?.dispose(); tex = new THREE.DataTexture(rec, 1024, rows, THREE.RGBAFormat, THREE.FloatType); tex.onUpdate = () => lines.fill(0); lines.fill(1); mats.U.uRec.value = tex; for (const h of all) { h.a = rec.subarray(h.at * 16, (h.at + h.cap) * 16); h.n = 0; } };
  /** The collected lists become the drawn ones. Returns how many numbers are new. */
  const swap = () => {
    let sent = 0; const anew = all.some((h) => h.k > h.cap); if (anew) lay();
    for (const h of all) { const n = h.k, e = n * 16, a = h.a, b = h.b; let i = 0, j = e; if (h.n === n) while (i < e && a[i] === b[i]) i++; if (i < e) { if (h.n === n) while (a[j - 1] === b[j - 1]) j--; a.set(b.subarray(i, j), i); sent += j - i; lines.fill(1, (h.at * 16 + i) >> 12, ((h.at * 16 + j - 1) >> 12) + 1); } h.moved = h.n !== n; h.n = n; }
    if (sent || anew) { let n = 0; const m = rec.length / 4096; for (let i = 0; i < m; i++) n += lines[i]; tex.clearUpdateRanges(); if (n < m * 0.6) for (let i = 0; i < m; i++) if (lines[i]) tex.addUpdateRange(i * 4096, 4096); tex.needsUpdate = true; } // only the lines of the picture that differ from what the graphics card has: a list may be replaced before it was ever drawn
    for (const d of draws.values()) { if (!anew && !d.list.some((h) => h.moved)) continue; let n = 0, k = 0; for (const h of d.list) n += h.n * B.many[h.i]; if (n > d.a.length) { d.g.dispose(); d.a = new Uint32Array(Math.ceil(n * 1.3) + 16); d.at = new THREE.InstancedBufferAttribute(d.a, 1); d.at.setUsage(THREE.DynamicDrawUsage); d.g.setAttribute('iP', d.at); }
      const a = d.a; for (const h of d.list) for (let i = 0, p0 = B.first[h.i], p1 = p0 + B.many[h.i]; i < h.n; i++) for (let p = p0; p < p1; p++) a[k++] = ((p << 16) | (h.at + i)) >>> 0; d.n = n; d.g.instanceCount = n; d.m.visible = n > 0; if (n) { d.at.clearUpdateRanges(); d.at.addUpdateRange(0, n); d.at.needsUpdate = true; } }
    return sent;
  };
  let job = null; const now = () => performance.now();
  return {
    herds, get bytes() { let n = B.tex.image.data.byteLength + rec.byteLength; for (const d of draws.values()) n += d.a.byteLength; return n; }, get busy() { return !!job; },
    /** Starts a new list. chunks near the player; origin = where the group will stand; look = [x, y, k] of the view, for what lies behind: k = cosine of half its width; hide(x, y, z, nx, ny) = covered by a board; sun = direction to it. */
    begin(chunks, eye, origin, look, level, { hide = null, reach, full, sun }) { for (const h of all) h.k = 0; job = { chunks, eye, ox: origin.x, oy: origin.y, lx: look[0], ly: look[1], lk: look[2] ?? 0.38, level, hide, reach, full, sx: sun.x, sy: sun.y, sun, c: 0, g: 0 }; },
    /** Goes on with the list until the clock shows `end`; true when it is whole. */
    step(end = Infinity) {
      if (!job) return true; const { chunks, eye, ox, oy, lx, ly, lk, level, hide, reach, full, sx, sy, sun } = job, bx = eye.lens ? eye.lens.x - eye.x : 0, by = eye.lens ? eye.lens.y - eye.y : 0 /* as in pickWalls */; let turn = 0;
      for (; job.c < chunks.length; job.c++, job.g = 0) { const c = chunks[job.c], N = c.near; if (!N) continue; const dx = c.x - ox, dy = c.y - oy, G = N.groups, S = N.spans, I = N.inst, ex = eye.x - c.x, ey = eye.y - c.y, m = G.length, row = c.row; for (let g = job.g; g < m; g += 8) {
        if ((++turn & 15) === 0 && now() > end) { job.g = g; return false; }
        const was = level(c, G[g + 6]); if (was <= 0) continue; const x = ex - G[g], y = ey - G[g + 1], z = eye.z - G[g + 2], r = G[g + 3], nx = G[g + 4], ny = G[g + 5], d = sqrt(x * x + y * y + z * z); const rich = was > 1; // upper floors of a tall house are far away even at its foot
        const u = x + bx, v = y + by, flat = sqrt(u * u + v * v); if (u * nx + v * ny < -r * 0.2 - 1.2 && (bx || by ? flat : d) > r) continue; if (flat > 16 + r && -(u * lx + v * ly) < flat * lk - r) continue; if (hide && hide(G[g] + c.x, G[g + 1] + c.y, G[g + 2], nx, ny)) continue;
        const lit = nx * sx + ny * sy > -0.02 ? beside(x, y, z, sun) - r : 1e9, s0 = lit < NEAR0, s1 = low ? lit < 1e8 : lit < NEAR1; // a wall in its own shade throws none that anybody sees
        const e = g + 8 < m ? G[g + 15] : S.length / 3; for (let s = G[g + 7]; s < e; s++) { const k = S[s * 3]; if (!FILL[k] && d - r > reach * last[k]) continue; const from = S[s * 3 + 1], q = S[s * 3 + 2], plain = rich && d - r * 0.6 > full * close[k] ? 1 : 0, L = plain ? 1 : was; for (let lod = 0; lod < 2; lod++) {
          if (lod === 0 ? L <= 1 : L >= 2) continue; const h = herds[k * 2 + lod]; if (!h) continue; put(h, I, from, q, dx, dy, row, plain); if (h.s0 && s0) put(h.s0, I, from, q, dx, dy, row, plain); if (h.s1 && s1) put(h.s1, I, from, q, dx, dy, row, plain);
        } }
      } }
      return true;
    },
    /** Draws the finished list from now on. Returns how many numbers went to the graphics card. */
    show() { const n = job ? swap() : 0; job = null; return n; },
    stop() { job = null; },
    count() { let t = 0, d = 0, n = 0; for (const h of new Set(herds)) if (h?.n) { t += h.n * h.tris; n += h.n; } for (const q of draws.values()) if (q.seen && q.n) d++; return { triangles: t, draws: d, instances: n }; },
    dispose() { for (const d of draws.values()) { d.g.dispose(); d.m.removeFromParent(); } tex?.dispose(); B.tex.dispose(); none.dispose(); },
  };
}
/** Picks the near walls of a chunk that face the eye, and of these the ones the sun can reach for the two finest shadow maps. meshes = [drawn, first map, second map]. */
let WANT = new Int32Array(1536); const AT = [0, 0, 0], AT0 = [0, 0], SIG = [1, 1, 1];
export function pickWalls(c, meshes, eye, look, sun, low) {
  const R = c.near.runs, all = c.near.idx, X = eye.x - c.x, Y = eye.y - c.y, lk = look[2] ?? 0.38, back = eye.lens ? [eye.lens.x - eye.x, eye.lens.y - eye.y] : AT0 /* seen from above the lens hangs far behind the place the houses are chosen from: what faces it, and what lies beside its picture, is asked of the lens itself */; let w = 0; AT[0] = AT[1] = AT[2] = 0; SIG[0] = SIG[1] = SIG[2] = 1; if (WANT.length < R.length / 8 * 3) WANT = new Int32Array(R.length);
  for (let i = 0; i < R.length; i += 8) {
    if (!c.near.on(R[i + 2])) continue; const x = X - R[i + 3], y = Y - R[i + 4], h = R[i + 5], nx = R[i + 6], ny = R[i + 7], u = x + back[0], v = y + back[1], d = sqrt(u * u + v * v); if (u * nx + v * ny < -1.3 || (d > 18 + h && -(u * look[0] + v * look[1]) < d * lk - h)) continue;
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
