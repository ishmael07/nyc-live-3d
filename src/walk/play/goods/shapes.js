// Clay for the small things: the kit of the walk mode with bent surfaces, blobs and rings, uneven baked colours and printed labels. Runs without a browser.
import * as THREE from 'three';
import { Kit } from '../../kit.js';

const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), C = new THREE.Color(), TAU = Math.PI * 2;
const h3 = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); };
/** Soft noise in space, 0..1. */
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), m = (p, q, t) => p + (q - p) * t; return m(m(m(h3(i, j, k), h3(i + 1, j, k), a), m(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), m(m(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), m(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); }
/** uv.x says what a surface is: 0..1 printed (the label), 2 plain colour, 4 clear plastic or glass. */
export class Clay extends Kit {
  constructor() { super(); this.print = false; this.clear = false; this.rag = 0; this.fq = 60; this.top = null; }
  /** Colour with unevenness: rag = how much lighter and darker it gets, fq = how fine. */
  of(color, rough = 0.7, rag = 0, fq = 60, metal = 0, glow = 0) { this.set(color, rough, metal, glow); this.rag = rag; this.fq = fq; this.top = null; return this; }
  pos(x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0, sx = 1, sy = sx, sz = sx) { super.at(x, y, z, rz, ry, rx); this.m.scale(v.set(sx, sy, sz)); return this; }
  vert(x, y, z, a, b, c, s = 0, t = 0) {
    v.set(x, y, z).applyMatrix4(this.m); nm.getNormalMatrix(this.m); n.set(a, b, c).applyMatrix3(nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); C.copy(this.col); if (this.top) C.lerp(this.top[0], Math.max(0, Math.min(1, (n.z - this.top[1]) / (this.top[2] - this.top[1])))); if (this.rag) { const f = this.fq, q = 1 + (noise(v.x * f + 9, v.y * f + 5, v.z * f + 3) + 0.5 * noise(v.x * f * 2.7, v.y * f * 2.7, v.z * f * 2.7) - 0.75) * this.rag * 2; C.multiplyScalar(q); }
    this.c.push(C.r, C.g, C.b); this.k.push(...this.kk); if (this.print) this.u.push(s, 0.0625 + 0.9375 * t); else this.u.push(this.clear ? 4 : 2, 0.02); return this.p.length / 3 - 1;
  }
  /** Another colour where a surface looks up: from = where it begins (the z of the normal), to = where it is all of it. */
  over(color, from = 0, to = 0.8) { this.top = [new THREE.Color(color), from, to]; return this; }
  /** A bent sheet: f(u, v) gives the point, both 0..1. Normals come from the shape. */
  skin(nu, nv, f, flip = false) {
    const b = this.p.length / 3, e = 1e-3, A = new THREE.Vector3(), B = new THREE.Vector3(), slope = (s, t) => { const a0 = f(Math.max(0, s - e), t), a1 = f(Math.min(1, s + e), t), b0 = f(s, Math.max(0, t - e)), b1 = f(s, Math.min(1, t + e)); A.set(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]); B.set(b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]); const k = A.lengthSq() * B.lengthSq(); return A.cross(B).lengthSq() > k * 1e-8 && k > 1e-30; };
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = i / nu, t = j / nv, p = f(s, t); if (!slope(s, t) && !slope(0.02 + s * 0.96, 0.02 + t * 0.96)) A.set(0, 0, 1); /* a point where the sheet comes together takes the slope beside it */ A.normalize(); if (flip) A.negate(); this.vert(p[0], p[1], p[2], A.x, A.y, A.z, s, t); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; if (flip) this.i.push(a, a + 1, c + 1, a, c + 1, c); else this.i.push(a, c, c + 1, a, c + 1, a + 1); } return this;
  }
  /** Turns all faces made since index `from` outward, seen from their middle: for closed bodies put together from sheets. */
  outward(from = 0) { const I = this.i, P = this.p, c = [0, 0, 0]; let m = 0; for (let i = from; i < I.length; i++) { m++; for (let q = 0; q < 3; q++) c[q] += P[I[i] * 3 + q]; } for (let q = 0; q < 3; q++) c[q] /= m || 1; const seen = new Set();
    for (let i = from; i < I.length; i += 3) { const [a, b, d] = [I[i], I[i + 1], I[i + 2]].map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (N[0] * (a[0] - c[0]) + N[1] * (a[1] - c[1]) + N[2] * (a[2] - c[2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; N.forEach((_, q) => { N[q] = -N[q]; }); } for (const k of [I[i], I[i + 1], I[i + 2]]) { if (seen.has(k)) continue; seen.add(k); const M = this.n; if (M[k * 3] * N[0] + M[k * 3 + 1] * N[1] + M[k * 3 + 2] * N[2] < 0) for (let q = 0; q < 3; q++) M[k * 3 + q] = -M[k * 3 + q]; } } return this; }
  /** Ball or egg at a place. */
  blob(x, y, z, a, b = a, c = b, seg = 10, rz = 0, ry = 0, rx = 0) { const m = this.m.clone(); this.pos(x, y, z, rz, ry, rx, a, b, c); this.m.premultiply(m); const L = [], h = Math.max(4, Math.round(seg * 0.6)); for (let i = 0; i <= h; i++) { const q = -Math.PI / 2 + (Math.PI * i) / h; L.push([i === 0 || i === h ? 0 : Math.cos(q), Math.sin(q)]); } this.round(L, seg); this.m.copy(m); return this; }
  /** Turned shape whose normals run smoothly over the whole profile. */
  round(L, seg = 14, a0 = 0, a1 = TAU) { const f = (t) => { const q = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(q)), w = q - i; return [L[i][0] + (L[i + 1][0] - L[i][0]) * w, L[i][1] + (L[i + 1][1] - L[i][1]) * w]; }, m = L.length - 1, b = this.p.length / 3, N = L.map((_, i) => { const p = L[Math.max(0, i - 1)], q = L[Math.min(m, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; }); if (L[0][0] < 1e-6) N[0] = [0, L[m][1] > L[0][1] ? -1 : 1]; if (L[m][0] < 1e-6) N[m] = [0, L[m][1] > L[0][1] ? 1 : -1]; void f;
    for (let i = 0; i <= m; i++) for (let j = 0; j <= seg; j++) { const a = a0 + ((a1 - a0) * j) / seg, c = Math.cos(a), s = Math.sin(a); this.vert(c * L[i][0], s * L[i][0], L[i][1], c * N[i][0], s * N[i][0], N[i][1], j / seg, i / m); } for (let i = 0; i < m; i++) for (let j = 0; j < seg; j++) { const a = b + i * (seg + 1) + j, c = a + seg + 1; if (L[i][0] > 1e-6) this.i.push(a, a + 1, c + 1); if (L[i + 1][0] > 1e-6) this.i.push(a, c + 1, c); } return this; }
  /** Ring lying flat: R to the middle of its body, a wide, b high. */
  ring(R, a, b = a, seg = 20, s2 = 9) { return this.skin(seg, s2, (p, q) => { const A = p * TAU, B = q * TAU; return [(R + a * Math.cos(B)) * Math.cos(A), (R + a * Math.cos(B)) * Math.sin(A), b * Math.sin(B)]; }); }
  /** A long body along x: list of [x, y, z, half width, half height]. `sq` 2 = ellipse, more = boxy. */
  loaf(S, seg = 12, sq = 2) { const at = (t) => { const q = Math.min(t * (S.length - 1), S.length - 1.0001), i = Math.floor(q), w = q - i, e = w * w * (3 - 2 * w); return S[i].map((a, k) => a + (S[i + 1][k] - a) * (k < 3 ? w : e)); }, pw = (c) => Math.sign(c) * Math.abs(c) ** (2 / sq); const f = (p, q) => { const [x, y, z, a, b] = at(p), t = q * TAU; return [x, y + pw(Math.cos(t)) * a, z + pw(Math.sin(t)) * b]; }; this.skin((S.length - 1) * 2, seg, f); for (const e of [0, 1]) { const [x, y, z] = at(e), c = this.vert(x, y, z, e ? 1 : -1, 0, 0), m = this.p.length / 3; for (let i = 0; i <= seg; i++) this.vert(...f(e, i / seg), e ? 1 : -1, 0, 0); for (let i = 0; i < seg; i++) if (e) this.i.push(c, m + i, m + i + 1); else this.i.push(c, m + i + 1, m + i); } return this; }
  /** A flat piece with the outline P ([x, y] counter-clockwise, convex enough), from z0 to z1. */
  plate(P, z0, z1, side = null) { const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; this.quad([...c, z1], [...p, z1], [...q, z1], [...q, z1]); this.quad([...c, z0], [...q, z0], [...p, z0], [...p, z0]); }); if (side) this.of(...side); P.forEach((p, i) => { const q = P[(i + 1) % P.length]; this.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1]); }); return this; }
  /** Sheet between two corners in the plane x = 0 seen from both sides; printed on the side toward -x when `print` is on. */
  card(x, y0, z0, y1, z1, t = 0.001) { const p = this.print; this.quad([x, y1, z0], [x, y0, z0], [x, y0, z1], [x, y1, z1], [0, 0, 1, 1]); this.print = false; const q = x + t; this.quad([q, y0, z0], [q, y1, z0], [q, y1, z1], [q, y0, z1]); this.quad([x, y0, z1], [q, y0, z1], [q, y1, z1], [x, y1, z1]); this.quad([x, y0, z0], [q, y0, z0], [q, y0, z1], [x, y0, z1]); this.quad([q, y1, z0], [x, y1, z0], [x, y1, z1], [q, y1, z1]); this.quad([x, y1, z0], [q, y1, z0], [q, y0, z0], [x, y0, z0]); this.print = p; return this; }
  lab(on = true) { this.print = on; if (on) this.of(0xffffff, 0.6); return this; }
  glass(on = true, tint = 0xe8f1f4) { this.clear = on; if (on) this.of(tint, 0.08); return this; }
}
export const circle = (r, k = 14, cx = 0, cy = 0) => Array.from({ length: k }, (_, i) => [cx + Math.cos((i / k) * TAU) * r, cy + Math.sin((i / k) * TAU) * r]);
export const spread = (k, f) => { for (let i = 0; i < k; i++) f(h3(i, 3.1, 1.7), h3(i, 8.3, 4.9), h3(i, 5.7, 9.1), i); };
