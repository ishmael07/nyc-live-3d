// Joins the ground of a block with everything that lies on it (pieces.js) into one mesh, so that a street and its past are one draw call.
// No piece needs a hole cut for it: the shader moves each one a hair towards the eye, by its level, and what lies on top is drawn first.
import { CS } from '../tile.js';
import { BOX, FREE, OVER } from './pieces.js';
import { K, INK, LAY } from './kinds.js';
import { CELLS, PAGE } from './cells.js';
import { BIT, NAMES } from './litter.js';

const UNIT = 512; // steps per metre of the sizes in `ext`
const SMALL = (k) => k === K.crack || (k >= K.paint + INK.glyph + 12 && k < K.iron); // not to be seen beyond the next block
/** The part of a flat outline inside a square. p: x, y, x, y ... */
export function trim(p, x0, y0, x1, y1) {
  for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const o = []; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n, a = (p[i * 2 + k] - v) * s, b = (p[j * 2 + k] - v) * s; if (a >= 0) o.push(p[i * 2], p[i * 2 + 1]); if (a >= 0 !== b >= 0) { const f = a / (a - b); o.push(p[i * 2] + (p[j * 2] - p[i * 2]) * f, p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * f); } } p = o; if (!p.length) break; } return p;
}
/**
 * mesh: what chunkMesh() made (pos, nor, kind, loc, idx), W: the lists of this chunk, X, Y: its corner in the tile, kerbOf(x, y): kind of kerbstone there.
 * Adds to the mesh: tag (level, seed, angle, age of what is under it), ext (half length, half width, a, b), cuts: how many corners of triangles to draw from afar, from the next block, from near by, and where the bare ground lies in the list.
 */
export function layOut(mesh, W, X, Y, kerbOf, round = 14) {
  const pos = [], nor = [], kind = [], tag = [], loc = [], ext = [], big = [], small = [], loose = [];
  const add = (x, y, z, n, k, T, u, v, e) => { pos.push(x, y, z); nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); kind.push(k); tag.push(...T); loc.push(u, v); ext.push(...e); return pos.length / 3 - 1; }, UP = [0, 0, 1], fit = (v) => Math.max(-32767, Math.min(32767, Math.round(v * UNIT)));
  const B = W?.box || [], Q = W?.free || []; for (let i = 0; i < B.length; i += BOX) {
    const [x, y, c, s, hx, hy, m, k, lv, z, a, b, seed, base, shape, u0, v0, u1, v1] = B.slice(i, i + BOX), ang = Math.round((Math.atan2(s, c) / (2 * Math.PI)) * 256) & 255, T = [lv, seed, ang, base], e = [fit(hx), fit(hy), fit(a), fit(b)], tex = u1 > u0, mark = k >= K.paint && k < K.iron, list = k >= K.litter ? loose : SMALL(k) || (k >= K.iron && hx < 0.2) ? small : big, tris = [];
    const at = (u, v) => (tex ? (mark ? [(u0 + u1) / 2 - (v / hy) * (u1 - u0) * 0.5, (v0 + v1) / 2 - (u / hx) * (v1 - v0) * 0.5] : [(u0 + u1) / 2 + (u / hx) * (u1 - u0) * 0.5, (v0 + v1) / 2 - (v / hy) * (v1 - v0) * 0.5]) : [u, v]); // marks are read by who drives towards them, all else lies along its length
    if (shape === 1) { const p = []; for (const [f, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = f * (hx + m), v = g * (hy + m); p.push(x - X + u * c - v * s, y - Y + u * s + v * c); } const r = trim(p, -0.01, -0.01, CS + 0.01, CS + 0.01); if (r.length < 6) continue; const f = pos.length / 3; for (let q = 0; q < r.length; q += 2) { const dx = r[q] + X - x, dy = r[q + 1] + Y - y; add(r[q], r[q + 1], z, UP, k, T, dx * c + dy * s, dy * c - dx * s, e); } for (let q = 1; q + 1 < r.length / 2; q++) tris.push(f, f + q, f + q + 1); }
    else if (shape === 2) { const n = hx < 0.2 ? 8 : round, f = pos.length / 3, r = 1 / Math.cos(Math.PI / n); for (let q = 0; q < n; q++) { const w = (q + 0.5) * 2 * Math.PI / n, u = Math.max(-1, Math.min(1, Math.cos(w) * r)) * hx, v = Math.max(-1, Math.min(1, Math.sin(w) * r)) * hy; add(x - X + u * c - v * s, y - Y + u * s + v * c, z, UP, k, T, ...at(u, v), e); } for (let q = 1; q + 1 < n; q++) tris.push(f, f + q, f + q + 1); }
    else { const f = pos.length / 3; for (const [g, h] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = g * (hx + m), v = h * (hy + m); add(x - X + u * c - v * s, y - Y + u * s + v * c, z, UP, k, T, ...at(u, v), k >= K.litter ? [fit(u * c - v * s), fit(u * s + v * c), e[2], e[3]] : e); } tris.push(f, f + 1, f + 2, f, f + 2, f + 3); }
    list.push([lv, tris]);
  }
  for (let i = 0; i < Q.length; i += FREE) {
    const p = Q.slice(i, i + 8), [s0, s1, w, L, k, lv, zl, zr, a, b, seed, base] = Q.slice(i + 8, i + FREE), dx = p[4] - p[2], dy = p[5] - p[3], l = Math.hypot(dx, dy) || 1, T = [lv, seed, Math.round((Math.atan2(dy, dx) / (2 * Math.PI)) * 256) & 255, base], e = [fit(Math.min(L, 63)), fit(w), fit(a), fit(b)], f = pos.length / 3, sl = (zl - zr) / Math.max(0.05, Math.hypot(p[0] - p[2], p[1] - p[3])), m = Math.hypot(sl, 1), n = [((dy / l) * sl) / m, ((-dx / l) * sl) / m, 1 / m];
    add(p[0] - X, p[1] - Y, zl, n, k, T, s0, w, e); add(p[2] - X, p[3] - Y, zr, n, k, T, s0, -w, e); add(p[4] - X, p[5] - Y, zr, n, k, T, s1, -w, e); add(p[6] - X, p[7] - Y, zl, n, k, T, s1, w, e); (SMALL(k) ? small : big).push([lv, [f, f + 1, f + 2, f, f + 2, f + 3]]);
  }
  // leaves and litter: thousands of small pictures, each a little bent
  const L = W?.bits || [], base = LAY.loose * 16; for (let i = 0; i < L.length; i += BIT) {
    const C = CELLS[NAMES[L[i + 5]]], z = L[i + 2], w = L[i + 3], h = C[5] * L[i + 4] * 0.5, c = Math.cos(w) * h, s = Math.sin(w) * h, seed = L[i + 7] & 255, T = [base + (z > 0 ? 8 : 0) + ((i / BIT) & 7), seed, Math.round((w / (2 * Math.PI)) * 256) & 255, L[i + 7] >> 8], k = K.litter + C[0] - PAGE.leaves, f = pos.length / 3, up = L[i + 6] * h * 0.22;
    for (let q = 0; q < 4; q++) { const u = q === 1 || q === 2 ? 1 : -1, v = q > 1 ? 1 : -1, dx = u * c - v * s, dy = u * s + v * c; add(L[i] - X + dx, L[i + 1] - Y + dy, z + up * (((seed >> (q * 2)) & 3) / 3), UP, k, T, (u > 0 ? C[3] : C[1]) / 512, (v > 0 ? C[2] : C[4]) / 512, [fit(dx), fit(dy), 0, 0]); }
    loose.push([T[0], seed & 1 ? [f, f + 1, f + 2, f, f + 2, f + 3] : [f, f + 1, f + 3, f + 1, f + 2, f + 3]]);
  }
  const n0 = mesh.pos.length / 3, n1 = pos.length / 3, n = n0 + n1, order = (l) => l.sort((p, q) => q[0] - p[0]).flatMap((e) => e[1]), far = order(big), mid = order(small), near = order(loose), I = new (n < 65536 ? Uint16Array : Uint32Array)(far.length + mesh.idx.length + mid.length + near.length);
  const join = (A, a, b) => { const o = new A(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, up = (l, at) => { for (let i = 0; i < l.length; i++) I[at + i] = l[i] + n0; }; up(far, 0); I.set(mesh.idx, far.length); up(mid, far.length + mesh.idx.length); up(near, far.length + mesh.idx.length + mid.length);
  const T0 = new Uint8Array(n0 * 4); for (let i = 0; i < n0; i++) if (mesh.kind[i] === K.kerb) T0[i * 4 + 1] = kerbOf(mesh.pos[i * 3], mesh.pos[i * 3 + 1]);
  for (let i = 0; i < n0; i++) if (mesh.kind[i] === K.pad) { const a = Math.round((mesh.pos[i * 3] + X) / 26), b = Math.round((mesh.pos[i * 3 + 1] + Y) / 26), v = Math.floor((Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1) * 255); for (let q = 0; q < 4; q++) T0[(i + q) * 4 + 1] = v; i += 3; } // the plates of one corner were laid together: one colour
  const cuts = [far.length + mesh.idx.length, far.length + mesh.idx.length + mid.length, I.length, far.length, mesh.idx.length];
  return { ...mesh, pos: join(Float32Array, mesh.pos, pos), nor: join(Int8Array, mesh.nor, nor), kind: join(Uint8Array, mesh.kind, kind), loc: join(Float32Array, mesh.loc, loc), tag: join(Uint8Array, T0, tag), ext: join(Int16Array, new Int16Array(n0 * 4), ext), idx: I, cuts };
}
/** What lies over everything (rubber, oil, wet patches): place, metres along and share across, kind, strength and seed. */
export function layOver(W, X, Y) {
  const O = W?.over || [], n = O.length / OVER; if (!n) return null; const pos = new Float32Array(n * 12), loc = new Float32Array(n * 8), tag = new Uint8Array(n * 16), idx = n * 4 < 65536 ? new Uint16Array(n * 6) : new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) { const p = i * OVER, z = O[p + 14] > 1 ? 0.15 : 0; for (let k = 0; k < 4; k++) { const v = i * 4 + k; pos[v * 3] = O[p + k * 2] - X; pos[v * 3 + 1] = O[p + k * 2 + 1] - Y; pos[v * 3 + 2] = z; loc[v * 2] = O[p + (k < 2 ? 8 : 9)]; loc[v * 2 + 1] = O[p + (k === 0 || k === 3 ? 10 : 11)]; tag[v * 4] = O[p + 12]; tag[v * 4 + 1] = Math.round(O[p + 13] * 255); tag[v * 4 + 2] = Math.round((O[p + 14] % 1) * 255); } idx.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6); }
  return { pos, loc, tag, idx };
}
export { LAY };
