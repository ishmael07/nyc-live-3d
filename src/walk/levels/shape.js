// The shapes of the raised roads and tunnels: from a ribbon to walls, girders, piers, tiles and lamps. Pure numbers, no three.js: the tests build them, too.
// Everything is a band between two lines of a cross-section: o metres to the left of the middle of the roadway, h metres above its surface.
import { PIERS, FILL, CUT, ROOF, TUBE, DEEP, SLAB, TUNNELS, roomOf, mouth } from './net.js';
const { min, max, abs, hypot, round, floor, ceil, atan2, PI } = Math;
export const K = { ROAD: 0, CONC: 1, STEEL: 2, TILE: 3, CEIL: 4, LAMP: 5, UNDER: 6, SIGN: 7, STONE: 8, RAIL: 9, WALK: 10, SIGNAL: 11 };
/** What a road of this name is built of: colour of the steel (see TINT in look.js), piers of steel or concrete, a rail on the parapet, the stone of its walls. */
const KIN = [[/FDR|Harlem River/, { steel: 0, pier: 'bent', rail: 1, wall: 1 }], [/Gowanus/, { steel: 2, pier: 'bent', rail: 1, wall: 1 }], [/Queens Expressway|Kosciuszko/, { steel: 1, pier: 'wall', rail: 1, wall: 1 }], [/Bruckner|Deegan|Sheridan/, { steel: 3, pier: 'bent', rail: 1, wall: 1 }], [/Cross Bronx|Trans-Man/, { steel: 4, pier: 'wall', rail: 0, wall: 8 }], [/Henry Hudson|Miller|West Side/, { steel: 3, pier: 'bent', rail: 1, wall: 8 }], [/Parkway/, { steel: 3, pier: 'wall', rail: 1, wall: 8 }]], REST = { steel: 4, pier: 'wall', rail: 0, wall: 1 };
export const kin = (e) => (e.kin ||= KIN.find(([r]) => r.test(e.name))?.[1] || REST);

export class Bag {
  constructor() { this.p = []; this.n = []; this.k = []; this.u = []; this.x = []; this.i = []; this.c = 0; this.kind(0); }
  kind(k, a = 0, b = 0, c = 0) { this.kk = [k, a, b, c]; return this; }
  v(x, y, z, a, b, c, u, v, e) { this.p.push(x, y, z); this.n.push(round(a * 127), round(b * 127), round(c * 127), 0); this.k.push(...this.kk); this.u.push(u, v); this.x.push(e[0], e[1], e[2], e[3]); return this.c++; }
  quad(a, b, c, d, uv, e) { const X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], P = d[0] - a[0], Q = d[1] - a[1], R = d[2] - a[2]; let n = [Y * R - Z * Q, Z * P - X * R, X * Q - Y * P]; const l = hypot(...n) || 1; n = n.map((v) => v / l); const i = this.c; [a, b, c, d].forEach((q, j) => this.v(q[0], q[1], q[2], ...n, uv[j][0], uv[j][1], e)); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  /** A box in a turned frame: middle x, y, from z0 to z1, half sizes a along, b across, direction ux, uy. */
  box(x, y, z0, z1, a, b, ux, uy, e, faces = 'abcdt') { const P = (i, j, z) => [x + ux * a * i - uy * b * j, y + uy * a * i + ux * b * j, z], h = z1 - z0; for (const f of faces) { if (f === 'a') this.quad(P(1, -1, z0), P(1, 1, z0), P(1, 1, z1), P(1, -1, z1), [[0, 0], [2 * b, 0], [2 * b, h], [0, h]], e); if (f === 'b') this.quad(P(-1, 1, z0), P(-1, -1, z0), P(-1, -1, z1), P(-1, 1, z1), [[0, 0], [2 * b, 0], [2 * b, h], [0, h]], e); if (f === 'c') this.quad(P(1, 1, z0), P(-1, 1, z0), P(-1, 1, z1), P(1, 1, z1), [[0, 0], [2 * a, 0], [2 * a, h], [0, h]], e); if (f === 'd') this.quad(P(-1, -1, z0), P(1, -1, z0), P(1, -1, z1), P(-1, -1, z1), [[0, 0], [2 * a, 0], [2 * a, h], [0, h]], e); if (f === 't') this.quad(P(-1, -1, z1), P(1, -1, z1), P(1, 1, z1), P(-1, 1, z1), [[0, 0], [2 * a, 0], [2 * a, 2 * b], [0, 2 * b]], e); if (f === 'u') this.quad(P(-1, 1, z0), P(1, 1, z0), P(1, -1, z0), P(-1, -1, z0), [[0, 0], [2 * a, 0], [2 * a, 2 * b], [0, 2 * b]], e); } return this; }
  done() { return { pos: Float32Array.from(this.p), nor: Int8Array.from(this.n), kind: Uint8Array.from(this.k), uv: Float32Array.from(this.u), ext: Float32Array.from(this.x), idx: this.c < 65536 ? Uint16Array.from(this.i) : Uint32Array.from(this.i) }; }
}

/** Stations along an edge from a to b: place, height, direction. Corners are shared by the pieces on both sides, so that no gap opens on the outside of a bend. */
export function stations(e, a, b, step) {
  const S = [a], n = e.x.length; for (let k = 0; k < n; k++) if (e.s[k] > a + 0.05 && e.s[k] < b - 0.05) S.push(e.s[k]); S.push(b); const T = []; for (let k = 0; k + 1 < S.length; k++) { const m = max(1, ceil((S[k + 1] - S[k]) / step - 0.01)); for (let j = 0; j < m; j++) T.push(S[k] + ((S[k + 1] - S[k]) * j) / m); } T.push(b);
  let k = 0; const dir = (j) => { const l = e.s[j + 1] - e.s[j] || 1; return [(e.x[j + 1] - e.x[j]) / l, (e.y[j + 1] - e.y[j]) / l]; };
  return T.map((s) => { while (k < n - 2 && e.s[k + 1] <= s + 1e-3) k++; const l = e.s[k + 1] - e.s[k] || 1, t = min(1, max(0, (s - e.s[k]) / l)); let [ux, uy] = dir(k); const near = 4; if (s - e.s[k] < near && k > 0) { const q = dir(k - 1), w = 0.5 * (1 - (s - e.s[k]) / near); ux += (q[0] - ux) * w; uy += (q[1] - uy) * w; } if (e.s[k + 1] - s < near && k < n - 2) { const q = dir(k + 1), w = 0.5 * (1 - (e.s[k + 1] - s) / near); ux += (q[0] - ux) * w; uy += (q[1] - uy) * w; } if (e.lead && s < 0.01) [ux, uy] = e.lead; if (e.tail && s > e.len - 0.01) [ux, uy] = e.tail; const h = hypot(ux, uy) || 1; return { s, x: e.x[k] + (e.x[k + 1] - e.x[k]) * t, y: e.y[k] + (e.y[k + 1] - e.y[k]) * t, z: e.z[k] + (e.z[k + 1] - e.z[k]) * t, ux: ux / h, uy: uy / h, f: e.f[k], far: e.far ? mouth(e, k, s) : 200 }; });
}
/** Where a picture lies on the sheet of signs: [u0, v0, u1, v1]. 0..9 green signs, then the small ones (look.js draws them). */
export const SHEET = { W: 2048, H: 1024, green: 10 };
export function cell(i) { const { W: w, H: h } = SHEET; if (i < 10) { const x = (i % 2) * 512, y = floor(i / 2) * 204; return [x / w, 1 - (y + 204) / h, (x + 512) / w, 1 - y / h]; } const j = i - 10, x = 1024 + (j % 4) * 256, y = floor(j / 4) * 256; return [x / w, 1 - (y + 256) / h, (x + 256) / w, 1 - y / h]; }
const V = (v, t) => (typeof v === 'function' ? v(t) : v);
/** One band along the stations between the lines A = [o, h] and B; seen from the side to which "along, then A to B" turns right-handed: to the left = from above, upwards = from the right. at: which number goes into v: 'o', 'h', 'z' (above the street) or 'w' (length of the band). */
export function band(M, T, A, B, at = 'h', ext = [0, 0, 0], flip = false) {
  if (flip) [A, B] = [B, A]; const base = M.c; let prev = -1; for (const t of T) {
    const o0 = V(A[0], t), h0 = V(A[1], t), o1 = V(B[0], t), h1 = V(B[1], t), a = o1 - o0, b = h1 - h0, l = hypot(a, b) || 1, nl = -b / l, nu = a / l, nx = -t.uy * nl, ny = t.ux * nl, ang = atan2(t.uy, t.ux), e = [ext[0], ext[1], ang, t.far ?? 200]; const v0 = at === 'o' ? o0 : at === 'h' ? h0 : at === 'z' ? t.z + h0 : 0, v1 = at === 'o' ? o1 : at === 'h' ? h1 : at === 'z' ? t.z + h1 : l;
    const i = M.v(t.x - t.uy * o0, t.y + t.ux * o0, t.z + h0, nx, ny, nu, t.s, v0, e); M.v(t.x - t.uy * o1, t.y + t.ux * o1, t.z + h1, nx, ny, nu, t.s, v1, e); if (prev >= 0) M.i.push(prev, i, i + 1, prev, i + 1, prev + 1); prev = i;
  } return base;
}
/** A line of corners, one band each. sg 1: the left side of the road as it stands, -1: its mirror on the right. */
export function profile(M, T, P, sg, at, ext) { for (let i = 0; i + 1 < P.length; i++) band(M, T, [sgn(P[i][0], sg), P[i][1]], [sgn(P[i + 1][0], sg), P[i + 1][1]], at, ext, sg < 0); }
const sgn = (o, s) => (s > 0 ? o : typeof o === 'function' ? (t) => -o(t) : -o);

/** Everything of one edge between two marks along it. near: with girders, rails and lamps; else only what one sees from afar. M: { road, deep } two bags, what lies under the street goes into the second. */
export function build(out, e, a, b, near, low) {
  if (e.ghost || e.bridge || b - a < 0.02) return; const T = stations(e, a, b, near ? 8 : 26); let i = 0;
  while (i < T.length - 1) { let j = i + 1; while (j < T.length - 1 && T[j].f === T[i].f) j++; const f = T[i].f, t = f & 7, run = T.slice(i, j + 1); if (t === TUBE) tube(out.deep, e, run, f, near, low); else if (t) open(out.road, e, run, f, t, near, low); i = j; }
  if (near || low) for (let k = 0; k < e.bents.length; k++) { const s = e.bents[k] / 10; if (s >= a && s < b) pier(out.road, e, s, e.feet[k], near); } else for (let k = 0; k < e.bents.length; k++) { const s = e.bents[k] / 10; if (s >= a && s < b) pier(out.road, e, s, e.feet[k], false); }
}
/** Street lamps on the parapets: a pole every 46 m, an arm over the road, a flat head. M.lights, when there is one, takes the light for the ground (lamps.js). */
function poles(M, e, T, sd, t, near) {
  const w = e.w / 2 + 0.3, arm = min(2.6, e.w * 0.3); each(e, T, 46, 21, (q) => {
    const base = t === CUT ? max(0.8, -q.z + 0.9) : 0.8, up = base + (t === CUT ? 7.6 : 9.2), ox = -q.uy * sd, oy = q.ux * sd, x = q.x + ox * w, y = q.y + oy * w, hx = q.x + ox * (w - arm), hy = q.y + oy * (w - arm), ext = X(q);
    M.kind(K.RAIL, 0, 0, 0); if (near) M.box(x, y, q.z + base - 0.05, q.z + base + 0.22, 0.17, 0.17, q.ux, q.uy, ext, 'abcdt'); M.box(x, y, q.z + base, q.z + up, near ? 0.055 : 0.08, near ? 0.055 : 0.08, q.ux, q.uy, ext, 'abcdt'); M.box((x + hx) / 2, (y + hy) / 2, q.z + up - 0.07, q.z + up + 0.03, 0.04, arm / 2, q.ux, q.uy, ext, 'abcdtu'); M.box(hx, hy, q.z + up - 0.04, q.z + up + 0.09, 0.17, 0.36, q.ux, q.uy, ext, 'abcdt');
    M.kind(K.LAMP, 0, 0, 0); M.box(hx, hy, q.z + up - 0.05, q.z + up, 0.13, 0.28, q.ux, q.uy, ext, 'u'); if (near) M.lights?.push([hx, hy, 20, LED[0], LED[1], LED[2], 0, 0, 0, up, -ox, -oy]);
  });
}
const LED = [4.1, 3.85, 3.3]; // a cobra head of the city, 1 = 4 lux
const JERSEY = (w) => [[w, 0], [w + 0.05, 0.08], [w + 0.2, 0.33], [w + 0.26, 0.86], [w + 0.46, 0.86]];
function open(M, e, T, f, t, near, low) {
  const w = e.w / 2, L = (f >> 3) & 3, R = (f >> 5) & 3, my = kin(e), ext = [e.w, 0], lift = e.link ? 0.004 : 0.012, top = lift, flags = (e.one ? 1 : 0) | (e.hw ? 2 : 0) | (e.link ? 4 : 0) | (L === 2 ? 8 : 0) | (R === 2 ? 16 : 0), reach = (s) => w + (s === 1 ? 1.7 : s === 2 ? 0.05 : 0.02), wl = reach(L), wr = reach(R);
  M.kind(K.ROAD, e.lanes, t === PIERS ? 1 : t === FILL ? 0 : 2, flags); band(M, T, [-wr, top], [wl, top], 'o', ext);
  for (const [side, sg] of [[L, 1], [R, -1]]) {
    if (side === 2) { if (t === PIERS) { M.kind(K.CONC, 7, 0, 0); profile(M, T, [[w, 0], [w, -0.5]], sg, 'h', ext); } if (t === FILL) { M.kind(K.CONC, 7, 0, 0); profile(M, T, [[w, 0], [w, (q) => -max(0, q.z)]], sg, 'z', ext); } continue; }
    if (side === 1) { M.kind(K.CONC, 6, 1, 0); profile(M, T, near ? JERSEY(w + 0.3) : [[w + 0.4, 0], [w + 0.5, 0.86], [w + 0.8, 0.86]], sg, 'h', ext); if (t === ROOF) roofPosts(M, e, T, sg * (w + 1.2)); continue; }
    if (t === PIERS || t === FILL) {
      M.kind(K.CONC, 6, 1, 0); profile(M, T, near ? JERSEY(w) : [[w, 0], [w + 0.26, 0.86], [w + 0.46, 0.86]], sg, 'h', ext);
      if (t === PIERS) { M.kind(K.CONC, 6, 2, 0); profile(M, T, [[w + 0.46, 0.86], [w + 0.46, -0.42]], sg, 'h', ext); profile(M, T, [[w + 0.46, -0.42], [w - 0.5, -0.5]], sg, 'w', ext); } else { M.kind(my.wall, my.wall === 1 ? 7 : 0, 3, 0); profile(M, T, [[w + 0.46, 0.86], [w + 0.46, (q) => -max(0, q.z)]], sg, 'z', ext); }
      if (near && my.rail) rails(M, e, T, sg * (w + 0.36), 0.86);
    } else { // a cut: its wall, a parapet above the street, and the outer side of that
      const up = t === ROOF ? (q) => max(0.05, -q.z - SLAB) : (q) => max(0.02, -q.z + 0.92), foot = near ? [[w, 0], [w + 0.02, 0.5], [w + 0.14, 0.72]] : [[w, 0]]; if (near) { M.kind(K.CONC, 6, 1, 0); profile(M, T, foot, sg, 'h', ext); }
      M.kind(my.wall, my.wall === 1 ? 7 : 0, 3, t === ROOF ? 1 : 0); profile(M, T, [[near ? w + 0.14 : w, (q) => min(near ? 0.72 : 0, up(q))], [w + 0.14, up]], sg, 'h', ext); if (t !== ROOF) { M.kind(K.CONC, 6, 2, 0); profile(M, T, [[w + 0.14, up], [w + 0.14 + 0.3, up], [w + 0.14 + 0.3, (q) => max(0, -q.z)]], sg, 'z', ext); }
    }
  }
  if (t !== ROOF && (e.hw || e.link || t === PIERS) && (L === 0 || R === 0) && e.len > 40) poles(M, e, T, R === 0 ? -1 : 1, t, near);
  if (t === PIERS) under(M, e, T, f, near, low, my, wl, wr);
  if (t === ROOF) { M.kind(K.UNDER, my.steel, 1, 1); band(M, T, [wl + 0.2, (q) => -q.z - SLAB], [-wr - 0.2, (q) => -q.z - SLAB], 'o', ext); for (const q of [T[0], T[T.length - 1]]) { const end = q === T[0] ? -1 : 1; M.kind(K.CONC, 7, 2, 0); face(M, q, end, -wr - 0.2, wl + 0.2, -q.z - SLAB, -q.z + 0.95, ext); face(M, { ...q, x: q.x - q.ux * end * 0.3, y: q.y - q.uy * end * 0.3 }, -end, -wr - 0.2, wl + 0.2, -q.z, -q.z + 0.95, ext); M.kind(K.CONC, 6, 2, 0); const c = q.z; band(M, end > 0 ? [{ ...q, x: q.x - q.ux * 0.3, y: q.y - q.uy * 0.3 }, q] : [q, { ...q, x: q.x + q.ux * 0.3, y: q.y + q.uy * 0.3 }], [-wr - 0.2, -c + 0.95], [wl + 0.2, -c + 0.95], 'o', ext); if (near) lampRow(M, e, T, -q.z - SLAB - 0.12, w - 1.2, 9); } }
}
/** A wall across the road at a station, seen from ahead (end = 1) or from behind (-1). */
export function face(M, q, end, o0, o1, h0, h1, ext, at = 'h') { const P = (o, h) => [q.x - q.uy * o, q.y + q.ux * o, q.z + h], e = [ext[0], ext[1], atan2(q.uy, q.ux), q.far ?? 200], [a, b] = end > 0 ? [o0, o1] : [o1, o0]; M.quad(P(a, h0), P(b, h0), P(b, h1), P(a, h1), [[a, h0], [b, h0], [b, h1], [a, h1]].map(([u, v]) => (at === 'z' ? [u, v + q.z] : [u, v])), e); }
function each(e, T, step, first, fn) { const a = T[0].s, b = T[T.length - 1].s; let k = 0; for (let s = ceil((a - first) / step) * step + first; s < b; s += step) { while (k < T.length - 2 && T[k + 1].s < s) k++; const p = T[k], q = T[k + 1], t = (s - p.s) / (q.s - p.s || 1), l = hypot(q.x - p.x, q.y - p.y) || 1; fn({ s, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, ux: (q.x - p.x) / l, uy: (q.y - p.y) / l, far: (p.far ?? 200) + ((q.far ?? 200) - (p.far ?? 200)) * t }); } }
export { each };
const X = (q, w = 0, h = 0) => [w, h, atan2(q.uy, q.ux), q.far ?? 200];
function rails(M, e, T, o, h) { M.kind(K.RAIL, 0, 0, 0); for (const z of [0.2, 0.42]) { band(M, T, [o - 0.035, h + z], [o - 0.035, h + z + 0.07], 'h'); band(M, T, [o + 0.035, h + z + 0.07], [o + 0.035, h + z], 'h'); band(M, T, [o - 0.035, h + z + 0.07], [o + 0.035, h + z + 0.07], 'h'); } each(e, T, 2.4, 0.7, (q) => M.box(q.x - q.uy * o, q.y + q.ux * o, q.z + h, q.z + h + 0.46, 0.035, 0.03, q.ux, q.uy, X(q), 'abcd')); }
function roofPosts(M, e, T, o) { M.kind(K.CONC, 7, 2, 1); each(e, T, 5, 1, (q) => M.box(q.x - q.uy * o, q.y + q.ux * o, q.z, -SLAB, 0.32, 0.25, q.ux, q.uy, X(q), 'abcd')); }
function lampRow(M, e, T, h, o, step) { M.kind(K.LAMP, 0, 0, 1); each(e, T, step, 2, (q) => { for (const s of [-1, 1]) M.box(q.x - q.uy * o * s, q.y + q.ux * o * s, q.z + h, q.z + h + 0.1, 0.35, 0.12, q.ux, q.uy, X(q), 'abcdu'); }); }
/** What carries the deck: girders along the road with their flanges, beams between them, the slab above. */
function under(M, e, T, f, near, low, my, wl, wr) {
  const ext = [e.w, 0], h = -0.5, d = -DEEP; if (!near) { M.kind(K.STEEL, my.steel, 1, 1); profile(M, T, [[wl - 0.4, h], [wl - 0.4, d]], 1, 'h', ext); profile(M, T, [[wr - 0.4, h], [wr - 0.4, d]], -1, 'h', ext); M.kind(K.UNDER, my.steel, 2, 1); band(M, T, [wl - 0.4, d], [-wr + 0.4, d], 'o', ext); return; }
  M.kind(K.UNDER, my.steel, 0, 1); band(M, T, [wl, h], [-wr, h], 'o', ext); const a = -wr + 0.5, b = wl - 0.5, n = max(2, round((b - a) / (low ? 3.4 : 2.5)));
  for (let i = 0; i <= n; i++) { const o = a + ((b - a) * i) / n; M.kind(K.STEEL, my.steel, 1, i && i < n ? 1 : 0); band(M, T, [o + 0.01, h], [o + 0.01, d], 'h', ext); band(M, T, [o - 0.01, d], [o - 0.01, h], 'h', ext); M.kind(K.STEEL, my.steel, 0, 1); band(M, T, [o + 0.17, d], [o - 0.17, d], 'o', ext); if (!low) { band(M, T, [o - 0.17, d + 0.04], [o + 0.17, d + 0.04], 'o', ext); } }
  if (!low) { M.kind(K.STEEL, my.steel, 0, 1); each(e, T, 6.1, 3, (q) => { const P = (o, z, s) => [q.x - q.uy * o + q.ux * s, q.y + q.ux * o + q.uy * s, q.z + z]; for (const s of [-1, 1]) { const [o0, o1] = s > 0 ? [a, b] : [b, a]; M.quad(P(o0, -1.12, 0), P(o1, -1.12, 0), P(o1, -0.72, 0), P(o0, -0.72, 0), [[0, 0], [b - a, 0], [b - a, 0.4], [0, 0.4]], X(q)); } }); }
}
/** One pier: two steel columns with a girder across, or a concrete wall on a foot. feet 3: a column on each side, 4: one in the middle. */
export function pier(M, e, s, feet, near) {
  let q = null; { let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < s) k++; if ((e.f[k] & 7) !== PIERS) return; const l = e.s[k + 1] - e.s[k] || 1, t = (s - e.s[k]) / l; q = { x: e.x[k] + (e.x[k + 1] - e.x[k]) * t, y: e.y[k] + (e.y[k + 1] - e.y[k]) * t, z: e.z[k] + (e.z[k + 1] - e.z[k]) * t, ux: (e.x[k + 1] - e.x[k]) / l, uy: (e.y[k + 1] - e.y[k]) / l }; }
  const my = kin(e), top = q.z - DEEP, x = X(q), w = e.w / 2, at = (o) => [q.x - q.uy * o, q.y + q.ux * o]; if (top < 0.9) return;
  if (near && top > 2 && (Math.round(s) & 1)) { const [px, py] = at(-(feet === 3 ? w - 0.35 : 0.9)); M.kind(K.RAIL, 0, 0, 1); M.box(px + q.ux * 0.42, py + q.uy * 0.42, 0.12, q.z - 0.55, 0.055, 0.055, q.ux, q.uy, x, 'abcd'); M.box(px + q.ux * 0.42, py + q.uy * 0.42, 1.4, 1.5, 0.085, 0.085, q.ux, q.uy, x, 'abcdtu'); M.box(px + q.ux * 0.56, py + q.uy * 0.56, 0.06, 0.18, 0.2, 0.055, q.ux, q.uy, x, 'abcdt'); } // the pipe that brings the rain down
  if (my.pier === 'bent' || q.z > 16) { const c = q.z > 16 ? 1.1 : 0.27, cap = min(0.95, top * 0.3); M.kind(q.z > 16 ? K.CONC : K.STEEL, q.z > 16 ? 7 : my.steel, 2, 1); M.box(q.x, q.y, top - cap, top, c * 0.8, feet === 3 ? w - 0.35 : w * 0.8, q.ux, q.uy, x, 'abcdu'); for (const o of feet === 3 ? [w - 0.9, 0.9 - w] : [0]) { const [X0, Y0] = at(o), g = feet === 3 ? c : c * 1.5; if (near && q.z <= 16) { M.kind(K.STEEL, my.steel, 2, 1); for (const k of [-1, 1]) M.box(X0 + q.ux * g * 0.92 * k, Y0 + q.uy * g * 0.92 * k, 0.55, top - cap, 0.022, g, q.ux, q.uy, x, 'abcd'); M.box(X0, Y0, 0.55, top - cap, g * 0.9, 0.02, q.ux, q.uy, x, 'cd'); M.kind(K.CONC, 7, 2, 1).box(X0, Y0, 0, 0.55, 0.55, 0.55, q.ux, q.uy, x, 'abcdt'); } else M.box(X0, Y0, 0, top - cap, g, g, q.ux, q.uy, x, 'abcd'); } }
  else { M.kind(K.CONC, 7, 2, 1); M.box(q.x, q.y, top - 0.95, top, 0.62, w - 0.2, q.ux, q.uy, x, 'abcdu'); for (const o of feet === 3 ? [w - 1.3, 1.3 - w] : [0]) { const [X0, Y0] = at(o); M.box(X0, Y0, 0, top - 0.95, 0.5, feet === 3 ? 0.5 : 1.1, q.ux, q.uy, x, 'abcd'); } }
}
/** Where the feet of a pier stand, for those who must not walk through them: [x, y, r, ...]. */
export function feetOf(e, o = []) { let k = 0; const w = e.w / 2, my = kin(e); for (let i = 0; i < e.bents.length; i++) { const s = e.bents[i] / 10; while (k < e.f.length - 1 && e.s[k + 1] < s) k++; if ((e.f[k] & 7) !== PIERS) continue; const l = e.s[k + 1] - e.s[k] || 1, t = (s - e.s[k]) / l, ux = (e.x[k + 1] - e.x[k]) / l, uy = (e.y[k + 1] - e.y[k]) / l, x = e.x[k] + (e.x[k + 1] - e.x[k]) * t, y = e.y[k] + (e.y[k + 1] - e.y[k]) * t, z = e.z[k] + (e.z[k + 1] - e.z[k]) * t; if (z - DEEP < 0.9) continue; const m = z > 16 || my.pier === 'bent' ? w - 0.9 : w - 1.3; for (const d of e.feet[i] === 3 ? [m, -m] : [0]) o.push(x - uy * d, y + ux * d, z > 16 ? 1.3 : 0.6); } return o; }

// ---------------------------------------------------------------- tunnels
/** How each one is lined: pattern of tiles (look.js), side of the catwalk (1 left), lamps: distance along, length, how far in from the wall, how the ceiling is made. */
export const LINING = [{ tile: 0, walk: 0, step: 7.5, long: 1.2, in: 1.6 }, { tile: 1, walk: 1, step: 3.05, long: 2.5, in: 0.34 }, { tile: 2, walk: 1, step: 3.05, long: 2.5, in: 0.34 }, { tile: 3, walk: 1, step: 3.05, long: 2.5, in: 0.34 }, { tile: 4, walk: 1, step: 3.05, long: 2.5, in: 0.34 }, { tile: 5, walk: 0, step: 6, long: 1.2, in: 1.0 }, { tile: 6, walk: 0, step: 6, long: 1.2, in: 1.2 }, { tile: 6, walk: 0, step: 4.5, long: 1.2, in: 0.6 }, { tile: 0, walk: 0, step: 8, long: 1.2, in: 1.6 }];
export const CATWALK = 0.72, STATE = { 2: -2758, 3: -3416 }; // the line between New York and New Jersey in the middle of the river, metres east (src/geo.js)
function tube(M, e, T, f, near, low) {
  const w = e.w / 2, H = roomOf(e), L = (f >> 3) & 3, R = (f >> 5) & 3, S = LINING[e.tag] || LINING[0], ext = [e.w, H], big = e.tag > 0 && e.tag < 5, wide = [0, 0];
  for (const [side, sg] of [[L, 1], [R, -1]]) {
    const cat = S.walk === sg && side === 0, o = side === 1 ? w + 1.7 : side === 2 ? w + 0.1 : w + (cat ? CATWALK + 0.1 : big ? 0.34 : 0.5); wide[sg > 0 ? 0 : 1] = o; if (side === 2) continue;
    if (side === 1) { M.kind(K.CONC, 6, 1, 1); profile(M, T, near ? JERSEY(w + 0.3) : [[w + 0.3, 0], [w + 0.5, 0.86], [w + 0.8, 0.86]], sg, 'h', ext); M.kind(K.CONC, 7, 2, 1); each(e, T, 4.6, 1, (q) => M.box(q.x - q.uy * sg * (w + 1.15), q.y + q.ux * sg * (w + 1.15), q.z, q.z + H, 0.3, 0.24, q.ux, q.uy, X(q, e.w, H), 'abcd')); continue; }
    if (cat) { M.kind(K.WALK, 0, S.tile, 1); profile(M, T, [[w, 0], [w, 0.92]], sg, 'h', ext); profile(M, T, [[w, 0.92], [o, 0.92]], sg, 'w', ext); M.kind(K.TILE, 0, S.tile, 1); profile(M, T, [[o, 0.92], [o, H - 0.32], [o - 0.3, H]], sg, 'h', ext); if (near) { M.kind(K.RAIL, 0, 0, 1); for (const h of [1.35, 1.88]) { band(M, T, [sg * (w + 0.09), h], [sg * (w + 0.09), h + 0.05], 'h', ext); band(M, T, [sg * (w + 0.14), h + 0.05], [sg * (w + 0.14), h], 'h', ext); band(M, T, [sg * (w + 0.115) - 0.03, h + 0.05], [sg * (w + 0.115) + 0.03, h + 0.05], 'h', ext); } each(e, T, 3.05, 1, (q) => M.box(q.x - q.uy * sg * (w + 0.115), q.y + q.ux * sg * (w + 0.115), q.z + 0.92, q.z + 1.92, 0.025, 0.025, q.ux, q.uy, X(q, e.w, H), 'abcd')); } }
    else { M.kind(K.WALK, 0, S.tile, 1); profile(M, T, big ? [[w, 0], [w, 0.3], [o, 0.3]] : [[w, 0], [w + 0.05, 0.1], [w + 0.2, 0.4], [w + 0.24, 0.8], [o, 0.8]], sg, 'h', ext); M.kind(K.TILE, 0, S.tile, 1); profile(M, T, [[o, big ? 0.3 : 0.8], [o, big ? H - 0.32 : H], ...(big ? [[o - 0.3, H]] : [])], sg, 'h', ext); }
  }
  const [a, b] = wide, g = big ? 0.3 : 0; M.kind(K.ROAD, e.lanes, 3, (e.one ? 1 : 0) | (e.hw ? 2 : 0) | (big ? 32 : 0) | (e.link ? 4 : 0)); band(M, T, [-(R === 0 ? w : b), 0], [L === 0 ? w : a, 0], 'o', ext); M.kind(K.CEIL, 0, S.tile, 1); band(M, T, [a - (L === 0 ? g : 0), H], [-b + (R === 0 ? g : 0), H], 'o', ext);
  if (near) { // lamps, and what hangs from the ceiling and on the walls
    M.kind(K.LAMP, 0, S.tile, 1); const lo = L === 0 ? a - S.in : w - 0.6, ro = R === 0 ? b - S.in : w - 0.6; each(e, T, S.step, S.step / 2, (q) => { for (const o of [lo, -ro]) M.box(q.x - q.uy * o, q.y + q.ux * o, q.z + H - (big ? 0.17 : 0.13), q.z + H - 0.02, S.long / 2, 0.11, q.ux, q.uy, X(q, e.w, H), big && !low ? 'abcdu' : 'cdu'); });
    if (big) each(e, T, 122, 40, (q) => { const n = 2; for (let i = 0; i < n; i++) { const o = (i - 0.5) * e.w * 0.5; M.kind(K.RAIL, 1, 0, 1).box(q.x - q.uy * o, q.y + q.ux * o, q.z + H - 0.52, q.z + H - 0.08, 0.1, 0.22, q.ux, q.uy, X(q, e.w, H), 'acdu'); M.kind(K.SIGNAL, e.one ? 1 : i, 0, 1); face(M, { ...q, x: q.x - q.ux * 0.105, y: q.y - q.uy * 0.105 }, -1, o - 0.2, o + 0.2, H - 0.5, H - 0.1, [0.4, 0.4]); } });
    const wall = (o, sg, step, first, h0, h1, wd, kind, a1) => each(e, T, step, first, (q) => { const P = (s, h) => [q.x + q.ux * s - q.uy * sg * (o - 0.03), q.y + q.uy * s + q.ux * sg * (o - 0.03), q.z + h], [s0, s1] = sg > 0 ? [-wd / 2, wd / 2] : [wd / 2, -wd / 2]; M.kind(kind, a1, 0, 1); const c = cell(a1); M.quad(P(s0, h0), P(s1, h0), P(s1, h1), P(s0, h1), [[c[0], c[1]], [c[2], c[1]], [c[2], c[3]], [c[0], c[3]]], X(q, e.w, H)); });
    if (big && !low) { // pipes for cables along the wall, their boxes, hose cabinets, cameras: what one passes for a mile and a half without looking
      const pipe = (o, sg, h, t) => { band(M, T, [sg * (o - t), h], [sg * (o - t), h + t], 'h', ext, sg < 0); band(M, T, [sg * o, h], [sg * (o - t), h], 'o', ext, sg > 0); }; M.kind(K.RAIL, 0, 0, 1); if (L === 0) { pipe(a, 1, H - 1.36, 0.06); pipe(a, 1, H - 1.5, 0.045); } if (R === 0) pipe(b, -1, H - 1.42, 0.05);
      const bx = (o, sg, step, first, h0, h1, l, d, dark) => each(e, T, step, first, (q) => { M.kind(K.RAIL, dark, 0, 1); const u = sg * (o - d / 2); M.box(q.x - q.uy * u, q.y + q.ux * u, q.z + h0, q.z + h1, l / 2, d / 2, q.ux, q.uy, X(q, e.w, H), 'abcdtu'); }); if (L === 0) bx(a, 1, 24.4, 6, H - 1.62, H - 1.24, 0.42, 0.13, 0); if (R === 0) { bx(b, -1, 61, 12.0, 1.13, 1.72, 0.52, 0.03, 0); bx(b, -1, 36.6, 20, H - 1.5, H - 1.3, 0.24, 0.1, 0); } bx(L === 0 ? a : w, 1, 183, 91, H - 0.72, H - 0.6, 0.22, 0.34, 1);
      const X0 = STATE[e.tag]; if (X0) for (let i = 0; i + 1 < T.length; i++) { const p = T[i], n = T[i + 1]; if ((p.x - X0) * (n.x - X0) > 0 || p.x === n.x) continue; const t = (X0 - p.x) / (n.x - p.x), c = cell(22), V0 = (c[3] - c[1]) / 3, west = p.ux < 0 ? 1 : -1; for (const [o, sg] of [[a, 1], [b, -1]]) for (const k of [-1, 1]) { /* the name of the state one comes into stands beyond the line */ const top = c[3] - (k * west > 0 ? 0 : 86 / 85) * V0, at = (s, h) => [p.x + (n.x - p.x) * t + p.ux * (k * 1.05 + s) - p.uy * sg * (o - 0.04), p.y + (n.y - p.y) * t + p.uy * (k * 1.05 + s) + p.ux * sg * (o - 0.04), p.z + (n.z - p.z) * t + h], r = 0.9 * -sg; M.kind(K.SIGN, 22, 0, 1); M.quad(at(r, 1.7), at(-r, 1.7), at(-r, 2.3), at(r, 2.3), [[c[2], top - V0], [c[0], top - V0], [c[0], top], [c[2], top]], X({ ...p, far: 200 }, e.w, H)); } }
    }
    if (big && !low) { wall(b, -1, 61, 12, 1.15, 1.7, 0.5, K.SIGN, 11); wall(a, 1, 61, 30, 1.6, 2.1, 0.5, K.SIGN, 10); wall(b, -1, 122, 73, 2.2, 2.7, 0.5, K.SIGN, 12); wall(b, -1, 244, 99, 1.75, 2.45, 0.7, K.SIGN, 18); }
  }
}
/** The front of a tunnel where it comes out into its cut: a wall from the ceiling up to the parapet at the street, with a frame of stone, and lamps. q: the station of the mouth, end: 1 when the road runs out there, -1 when it runs in. */
export function portal(M, e, q, end) {
  const T = TUNNELS[e.tag], H = roomOf(e), w = e.w / 2, up = -q.z + 1.05, o = w + 1.05, big = e.tag > 0 && e.tag < 8, x = [e.w, H], at = (d) => ({ ...q, x: q.x + q.ux * end * d, y: q.y + q.uy * end * d }); M.kind(big ? K.STONE : K.CONC, big ? 1 : 7, 2, 0);
  face(M, at(0.12), end, -o, o, H, up, x); for (const s of [-1, 1]) face(M, at(0.12), end, min(s * (w + 0.34), s * o), max(s * (w + 0.34), s * o), 0, H, x); face(M, at(-0.3), -end, -o, o, -q.z, up, x); const top = [at(0.12), at(-0.3)]; if (end > 0) top.reverse(); band(M, top, [-o, up], [o, up], 'o', x); if (big && up - H > 0.9) { M.kind(K.STONE, 2, 2, 0); const c = at(0.2), A = atan2(q.uy, q.ux); M.box(c.x, c.y, q.z + H - 0.02, q.z + H + 0.34, 0.12, o, q.ux, q.uy, [e.w, H, A, 200], 'abcdtu'); M.box(c.x, c.y, q.z + up - 0.2, q.z + up + 0.06, 0.2, o, q.ux, q.uy, [e.w, H, A, 200], 'abcdtu'); }
  return T;
}
