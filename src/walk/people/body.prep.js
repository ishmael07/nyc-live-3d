// What the worker does with a body file (scripts/people/bake.py). No three.js here.
import { unpack } from '../assets/format.js';

const SHAPES = 28, WIDE = 2048, MOUTH = 5, TOP = 6, COAT = 9 /* numbers of parts, see PARTS in skin.js */;
/** Normals of a mesh from its triangles, weighted by area; points at the same place share them. same: number of the first point at each place. */
function normals(P, F, n, same) { const N = new Float32Array(n * 3); for (let i = 0; i < F.length; i += 3) { const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const q of [F[i], F[i + 1], F[i + 2]]) { const s = same[q] * 3; N[s] += x; N[s + 1] += y; N[s + 2] += z; } } for (let i = 0; i < n; i++) { const s = same[i] * 3; if (same[i] !== i) continue; const l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; N[s] /= l; N[s + 1] /= l; N[s + 2] /= l; } return N; }
/** For every point the first one at the same place. */
function places(P, n) { const key = new Map(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = (Math.round(P[i * 3] * 2e4) + 4e4) * 1e5 * 1e5 + (Math.round(P[i * 3 + 1] * 2e4) + 4e4) * 1e5 + Math.round(P[i * 3 + 2] * 2e4) + 4e4, q = key.get(k); if (q === undefined) key.set(k, i); same[i] = q ?? i; } return same; }
/** Texture of the face shapes: SHAPES rows of moves, SHAPES rows of what they do to the normals; a head with many points goes on in the rows below. */
function shapes(D, n, P, F, scale) {
  const w = Math.ceil(n / Math.ceil(n / WIDE)), h = Math.ceil(n / w), out = new Int8Array(w * h * SHAPES * 2 * 4), same = places(P, n), at = (i, s) => ((Math.floor(i / w) * SHAPES * 2 + s) * w + (i % w)) * 4;
  const f = F.filter((_, i) => { const t = i - (i % 3); return F[t] < n && F[t + 1] < n && F[t + 2] < n; }), base = P.slice(0, n * 3), N0 = normals(base, f, n, same), Q = new Float32Array(n * 3);
  for (let s = 0; s < SHAPES; s++) {
    let any = false; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = D[i * SHAPES * 3 + s * 3 + c]; out[at(i, s) + c] = v; Q[i * 3 + c] = base[i * 3 + c] + (v / 127) * scale; if (v) any = true; } if (!any) continue;
    const N1 = normals(Q, f, n, same); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[at(i, SHAPES + s) + c] = Math.max(-127, Math.min(127, Math.round((N1[same[i] * 3 + c] - N0[same[i] * 3 + c]) * 127)));
  }
  return { data: out, w, h: h * SHAPES * 2 };
}
/** The finest level once more as fine: a point in the middle of every edge, pushed out onto the round surface between its ends (Phong tessellation). Hair and lashes stay flat cards. a: numbers of each point (position, normal, uv, tan, bone, weight, part), D: moves of the first `heads` points. */
export function rounder({ a, n, index, parts, heads, D, K = 0.72 }) {
  const P = a.position, N = a.normal, nk = N.length / n, same = places(P, n), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) S[same[i] * 3 + c] += N[i * nk + c]; for (let i = 0; i < n; i++) { const l = Math.hypot(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) S[i * 3 + c] /= l; }
  const mids = new Map(), pair = [], tri = [], out = []; const mid = (i, j) => { const k = i < j ? i * 65536 + j : j * 65536 + i; let m = mids.get(k); if (m === undefined) { m = pair.length / 2; pair.push(Math.min(i, j), Math.max(i, j)); mids.set(k, m); } return -1 - m; }; // new points are counted below zero until all are known
  for (const [name, t0, m] of parts) { const at = tri.length / 3; for (let t = t0; t < t0 + m; t++) { const x = index[t * 3], y = index[t * 3 + 1], z = index[t * 3 + 2]; if (name === 'card' || name === 'lash') { tri.push(x, y, z); continue; } const u = mid(x, y), v = mid(y, z), w = mid(z, x); tri.push(x, u, w, u, y, v, w, v, z, u, v, w); } out.push([name, at, tri.length / 3 - at]); }
  const extra = pair.length / 2, all = n + extra, number = new Int32Array(extra), old = new Int32Array(n); let h = heads; for (let i = 0; i < extra; i++) if (pair[i * 2 + 1] < heads) number[i] = h++; let k = h; for (let i = 0; i < n; i++) old[i] = i < heads ? i : k++; for (let i = 0; i < extra; i++) if (pair[i * 2 + 1] >= heads) number[i] = k++; // the points of the head stay the first ones
  const grown = (z, w) => { const o = new z.constructor(all * w); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[old[i] * w + c] = z[i * w + c]; return o; }, O = { position: grown(P, 3), normal: grown(N, nk), uv: grown(a.uv, 2), tan: grown(a.tan, 4), bone: grown(a.bone, 4), weight: grown(a.weight, 4), part: grown(a.part, 2) }, D2 = D && new Int8Array(h * SHAPES * 3); if (D) D2.set(D.subarray(0, heads * SHAPES * 3));
  const w = new Float32Array(52), q = [0, 0, 0]; for (let e = 0; e < extra; e++) {
    const i = pair[e * 2], j = pair[e * 2 + 1], o = number[e], si = same[i] * 3, sj = same[j] * 3, turn = S[si] * S[sj] + S[si + 1] * S[sj + 1] + S[si + 2] * S[sj + 2]; let da = 0, db = 0; for (let c = 0; c < 3; c++) { q[c] = (P[i * 3 + c] + P[j * 3 + c]) / 2; const half = (P[j * 3 + c] - P[i * 3 + c]) / 2; da += half * S[si + c]; db -= half * S[sj + c]; }
    const f = turn > 0.2 ? K / 2 : 0; for (let c = 0; c < 3; c++) O.position[o * 3 + c] = q[c] - f * (da * S[si + c] + db * S[sj + c]);
    let l = 0; for (let c = 0; c < 3; c++) l += (N[i * nk + c] + N[j * nk + c]) ** 2; l = 127 / (Math.sqrt(l) || 1); for (let c = 0; c < 3; c++) O.normal[o * nk + c] = Math.round((N[i * nk + c] + N[j * nk + c]) * l);
    for (let c = 0; c < 2; c++) O.uv[o * 2 + c] = Math.round((a.uv[i * 2 + c] + a.uv[j * 2 + c]) / 2); l = 0; for (let c = 0; c < 3; c++) l += (a.tan[i * 4 + c] + a.tan[j * 4 + c]) ** 2; l = 127 / (Math.sqrt(l) || 1); for (let c = 0; c < 3; c++) O.tan[o * 4 + c] = Math.round((a.tan[i * 4 + c] + a.tan[j * 4 + c]) * l); O.tan[o * 4 + 3] = a.tan[i * 4 + 3];
    O.part[o * 2] = a.part[i * 2]; O.part[o * 2 + 1] = (a.part[i * 2 + 1] + a.part[j * 2 + 1]) >> 1; for (const x of [i, j]) for (let c = 0; c < 4; c++) w[a.bone[x * 4 + c]] += a.weight[x * 4 + c];
    let sum = 0, big = -1; for (let c = 0; c < 4; c++) { let b = 0; for (let g = 1; g < 52; g++) if (w[g] > w[b]) b = g; const v = w[b]; w[b] = 0; O.bone[o * 4 + c] = v ? b : 0; O.weight[o * 4 + c] = Math.round(v / 2); sum += O.weight[o * 4 + c]; if (big < 0) big = o * 4 + c; } w.fill(0); O.weight[big] += 255 - sum;
    if (D && o < h) for (let s = 0; s < SHAPES * 3; s++) D2[o * SHAPES * 3 + s] = Math.round((D[i * SHAPES * 3 + s] + D[j * SHAPES * 3 + s]) / 2);
  }
  const wide = all > 65535; return { a: O, n: all, index: (wide ? Uint32Array : Uint16Array).from(tri, (v) => (v < 0 ? number[-1 - v] : old[v])), parts: out, heads: h, D: D2, old };
}
/** One number of every four of a small picture, softened over 2 r + 1 points along and across, twice. The way the hairs lie is read out of a painted picture and jumps from lock to lock: as it is, the shine on hair falls into patches. */
function soften(px, w, h, c, r = 3) {
  let a = new Float32Array(w * h), b = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = px[i * 4 + c]; const at = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v), k = 1 / (2 * r + 1);
  for (let q = 0; q < 4; q++) { const n = q % 2 ? h : w, lines = q % 2 ? w : h, one = q % 2 ? w : 1, next = q % 2 ? 1 : w; for (let l = 0; l < lines; l++) { const o = l * next; let s = 0; for (let i = -r; i <= r; i++) s += a[o + at(i, n) * one]; for (let i = 0; i < n; i++) { b[o + i * one] = s * k; s += a[o + at(i + r + 1, n) * one] - a[o + at(i - r, n) * one]; } } [a, b] = [b, a]; }
  for (let i = 0; i < w * h; i++) px[i * 4 + c] = Math.round(a[i]);
}
/** What dressing a person leaves behind. Under a coat the sleeves of the shirt are never seen, but come through when an arm goes up: they go. A mouth that has lost triangles (see teeth() in bake.py) would show the sky behind the head: it gets a dark wall at its back. */
function mend(at, n, levels, whole) {
  const P = at.position, Q = at.part, nk = at.normal.length / n, arm = (i) => { let s = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (at.bone[k] > 4 && at.bone[k] < 11) s += at.weight[k]; return s; }, under = (i) => Q[i * 2] === TOP && Math.abs(P[i * 3 + 1]) > 0.125 && Math.abs(P[i * 3 + 1]) < 0.6 && arm(i) > 64 /* a hood lies on the shoulders too, but hangs on the neck and the back */; let coat = false, m = 0, first = -1, last = -1, z = 0, c = 0;
  for (let i = 0; i < n; i++) { if (Q[i * 2] === COAT) coat = true; else if (Q[i * 2] === MOUTH) { if (first < 0 || P[i * 3] > P[first * 3]) first = i; if (last < 0 || P[i * 3] < P[last * 3]) last = i; } }
  if (coat) levels = levels.map((l) => { const o = new l.constructor(l.length); let k = 0; for (let t = 0; t < l.length; t += 3) if (!(under(l[t]) && under(l[t + 1]) && under(l[t + 2]))) { o[k++] = l[t]; o[k++] = l[t + 1]; o[k++] = l[t + 2]; } return o.slice(0, k); });
  for (let t = 0; t < levels[0].length; t += 3) if (Q[levels[0][t] * 2] === MOUTH) m++; if (!m || m >= whole) return [at, n, levels];
  const x = P[first * 3]; for (let i = 0; i < n; i++) if (Q[i * 2] === MOUTH && P[i * 3] > x - 0.012) { z += P[i * 3 + 2]; c++; } z /= c; const wall = [[x - 0.032, 0, z - 0.006]]; for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4, u = Math.cos(a), v = Math.sin(a); wall.push([x - 0.017 - 0.008 * u * u, 0.026 * u, z + (v > 0 ? 0.014 : 0.030) * v]); }
  const more = (a, w, row) => { const o = new a.constructor((n + 9) * w); o.set(a); for (let j = 0; j < 9; j++) o.set(row(j), (n + j) * w); return o; }, same = (a, w, i) => more(a, w, () => a.subarray(i * w, i * w + w)), tris = []; for (let j = 0; j < 8; j++) tris.push(n, n + 1 + j, n + 1 + ((j + 1) % 8));
  return [{ position: more(P, 3, (j) => wall[j]), normal: more(at.normal, nk, () => [127, 0, 0, 0].slice(0, nk)), uv: same(at.uv, 2, last), tan: more(at.tan, 4, () => [0, 127, 0, 127]), bone: same(at.bone, 4, first), weight: same(at.weight, 4, first), part: more(Q, 2, () => [MOUTH, 30]) }, n + 9, levels.map((l) => { const o = new l.constructor(l.length + 24); o.set(l); o.set(tris, l.length); return o; })];
}
/** bytes of a .mdl → everything body.js needs, and what can be handed over without a copy. fine: with one more level before the first, for the player */
export function prepare(bytes, fine = false) {
  const { info, lods } = unpack(bytes), a = lods[0].at, n = lods[0].n, uv = new Uint16Array(n * 2), src = a.uv.a; for (let i = 0; i < n * 2; i++) uv[i] = Math.max(0, Math.min(65535, Math.round(src[i] * 65535)));
  const k = lods.findIndex((l) => l.at.D), mask = lods.find((l) => l.at.mask).at.mask.a, px = new Uint8Array(mask.length); for (let i = 0; i < mask.length; i++) px[i] = i % 4 ? Math.min(255, mask[i] * 4 + 1) : mask[i]; soften(px, info.mask[0], info.mask[1], 1); soften(px, info.mask[0], info.mask[1], 2);
  let at = { position: a.position.a, normal: a.normal.a, uv, tan: a.aTan.a, bone: a.aBone.a, weight: a.aWeight.a, part: a.aPart.a.slice() }, levels = lods.slice(0, k).map((l) => (l.index instanceof Uint16Array ? l.index : new Uint16Array(l.index))), heads = info.heads, D = lods[k].at.D.a, all = n;
  { let front = -9; const p = at.part, x = at.position; for (let i = 0; i < n; i++) if (p[i * 2] === MOUTH) front = Math.max(front, x[i * 3]); for (let i = 0; i < n; i++) if (p[i * 2] === MOUTH) p[i * 2 + 1] = Math.round(255 * Math.max(0, 1 - (front - x[i * 3]) / 0.04)); } // how near the lips a tooth is: the shade in the pictures was computed with the lips closed
  if (fine) { const r = rounder({ a: at, n, index: levels[0], parts: lods[0].parts, heads, D }); at = r.a; levels = [r.index, ...levels.map((l) => l.map((v) => r.old[v]))]; heads = r.heads; D = r.D; all = r.n; }
  [at, all, levels] = mend(at, all, levels, fine ? 1600 : 400);
  const m = { info, n: all, heads, ...at, levels, fine, shape: shapes(D, heads, at.position, levels[0], info.move), mask: { data: px, w: info.mask[0], h: info.mask[1] } };
  return [m, [m.position.buffer, m.normal.buffer, m.uv.buffer, m.tan.buffer, m.bone.buffer, m.weight.buffer, m.part.buffer, m.shape.data.buffer, m.mask.data.buffer, ...m.levels.map((l) => l.buffer)]];
}
/** The far bodies of all looks (crowd.mdl) → one texture of whole numbers: a row for each look, a texel for each corner of its triangles. FAR.box: the box the places are counted in. */
export const FAR = { wide: 1024, lo: [-1.2, -1.2, -0.2], size: 2.4 };
export function prepareCrowd(bytes) {
  const { info, lods } = unpack(bytes), { at, index, parts } = lods[0], P = at.position.a, N = at.normal.a, nk = N.length / lods[0].n, U = at.uv.a, B = at.b.a, h = parts.length, px = new Uint8Array(FAR.wide * h * 16), v = new DataView(px.buffer), q = (x, i) => Math.max(0, Math.min(65535, Math.round(((x - FAR.lo[i]) / FAR.size) * 65535))), wrap = (a, b) => (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); let most = 0;
  parts.forEach(([, t0, n], y) => { most = Math.max(most, n * 3); for (let k = 0; k < Math.min(n * 3, FAR.wide); k++) {
    const i = index[t0 * 3 + k], o = (y * FAR.wide + k) * 16; for (let c = 0; c < 3; c++) v.setUint16(o + c * 2, q(P[i * 3 + c], c), true); let x = N[i * nk], w = N[i * nk + 1], z = N[i * nk + 2]; const s = Math.abs(x) + Math.abs(w) + Math.abs(z) || 1; x /= s; w /= s; if (z < 0) [x, w] = [wrap(x, w), wrap(w, x)];
    px[o + 6] = Math.round((x * 0.5 + 0.5) * 255); px[o + 7] = Math.round((w * 0.5 + 0.5) * 255); v.setUint16(o + 8, Math.max(0, Math.min(65535, Math.round(U[i * 2] * 65535))), true); v.setUint16(o + 10, Math.max(0, Math.min(65535, Math.round(U[i * 2 + 1] * 65535))), true); for (let c = 0; c < 4; c++) px[o + 12 + c] = B[i * 4 + c]; } });
  const data = new Uint32Array(px.buffer); return [{ info, names: parts.map((p) => p[0]), corners: Math.min(most, FAR.wide), data, w: FAR.wide, h }, [data.buffer]];
}
export async function run({ url, all, fine }) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = await r.arrayBuffer(); return all ? prepareCrowd(b) : prepare(b, fine); }
