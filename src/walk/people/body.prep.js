// What the worker does with a body file (scripts/people/bake.py). No three.js here.
import { unpack } from '../assets/format.js';

const SHAPES = 28;
/** Normals of a mesh from its triangles, weighted by area; points at the same place share them. same: number of the first point at each place. */
function normals(P, F, n, same) { const N = new Float32Array(n * 3); for (let i = 0; i < F.length; i += 3) { const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const q of [F[i], F[i + 1], F[i + 2]]) { const s = same[q] * 3; N[s] += x; N[s + 1] += y; N[s + 2] += z; } } for (let i = 0; i < n; i++) { const s = same[i] * 3; if (same[i] !== i) continue; const l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; N[s] /= l; N[s + 1] /= l; N[s + 2] /= l; } return N; }
/** Texture of the face shapes: SHAPES rows of moves, SHAPES rows of what they do to the normals. */
function shapes(D, n, P, F, scale) {
  const out = new Int8Array(n * SHAPES * 2 * 4), key = new Map(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; const q = key.get(k); if (q === undefined) key.set(k, i); same[i] = q ?? i; }
  const f = F.filter((_, i) => { const t = i - (i % 3); return F[t] < n && F[t + 1] < n && F[t + 2] < n; }), base = P.slice(0, n * 3), N0 = normals(base, f, n, same), Q = new Float32Array(n * 3);
  for (let s = 0; s < SHAPES; s++) {
    let any = false; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const v = D[i * SHAPES * 3 + s * 3 + c]; out[(s * n + i) * 4 + c] = v; Q[i * 3 + c] = base[i * 3 + c] + (v / 127) * scale; if (v) any = true; } if (!any) continue;
    const N1 = normals(Q, f, n, same); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[((SHAPES + s) * n + i) * 4 + c] = Math.max(-127, Math.min(127, Math.round((N1[same[i] * 3 + c] - N0[same[i] * 3 + c]) * 127)));
  }
  return { data: out, w: n, h: SHAPES * 2 };
}
/** bytes of a .mdl → everything body.js needs, and what can be handed over without a copy */
export function prepare(bytes) {
  const { info, lods } = unpack(bytes), a = lods[0].at, n = lods[0].n, uv = new Uint16Array(n * 2), src = a.uv.a; for (let i = 0; i < n * 2; i++) uv[i] = Math.max(0, Math.min(65535, Math.round(src[i] * 65535)));
  const k = lods.findIndex((l) => l.at.D), mask = lods.find((l) => l.at.mask).at.mask.a, px = new Uint8Array(mask.length); for (let i = 0; i < mask.length; i++) px[i] = i % 4 ? Math.min(255, mask[i] * 4 + 1) : mask[i];
  const m = { info, n, position: a.position.a, normal: a.normal.a, uv, tan: a.aTan.a, bone: a.aBone.a, weight: a.aWeight.a, part: a.aPart.a, levels: lods.slice(0, k).map((l) => (l.index instanceof Uint16Array ? l.index : new Uint16Array(l.index))), parts: lods.slice(0, k).map((l) => l.parts), shape: shapes(lods[k].at.D.a, info.heads, a.position.a, lods[0].index, info.move), mask: { data: px, w: info.mask[0], h: info.mask[1] } };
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
export async function run({ url, all }) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return (all ? prepareCrowd : prepare)(await r.arrayBuffer()); }
