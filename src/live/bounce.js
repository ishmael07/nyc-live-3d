// The light that floor, walls and ceiling of a station throw back and forth. A platform looks the same for its whole length, so its cross-section is enough: the outline is cut into short strips,
// the lamps light them once, then every strip looks around and takes what the others give back. Kept are, for a grid of points, how much comes from the right, the left, above and below,
// and how bright ceiling, floor and the two walls are: that is what polished tiles and floors mirror.
/** Points across and up; four more rows for the mirror: ceiling, floor, left wall, right wall. */
export const NX = 48, NZ = 20, ROWS = NZ + 4;
const RAYS = 40, STEP = 0.3, TURNS = 5;

/** What is seen from (x, z) in direction (dx, dz): the number of the nearest piece of outline and how far it is. P: x0, z0, x1, z1 of each piece, all of them seen from both sides. */
function hit(P, n, x, z, dx, dz, out) {
  let best = 1e9, who = -1; for (let i = 0; i < n; i++) { const k = i * 4, ex = P[k + 2] - P[k], ez = P[k + 3] - P[k + 1], den = dx * ez - dz * ex; if (den > -1e-9 && den < 1e-9) continue; const ox = P[k] - x, oz = P[k + 1] - z, t = (ox * ez - oz * ex) / den; if (t < 1e-4 || t >= best) continue; const u = (ox * dz - oz * dx) / den; if (u >= -1e-6 && u <= 1.000001) { best = t; who = i; out.u = u; } }
  out.t = best; return who;
}
/** The outline of a station as pieces { x0, z0, x1, z1, a: share of the light it gives back }. s: { lo, hi, bed, floor, top, pl: [{ a, b, w }], white, dark, ground, wall }; walls stand at lo and hi. */
export function outline(s) {
  const o = [], add = (x0, z0, x1, z1, a) => { if (Math.hypot(x1 - x0, z1 - z0) > 1e-4) o.push({ x0, z0, x1, z1, a }); }, P = [...s.pl].sort((a, b) => a.a - b.a); let x = s.lo;
  for (const p of P) { if (p.a > x + 1e-3) { add(x, s.bed, p.a, s.bed, s.track); add(x, s.top, p.a, s.top, s.dark); } add(p.a, s.bed, p.a, s.floor, s.track); add(p.a, s.floor, p.b, s.floor, s.ground); add(p.b, s.floor, p.b, s.bed, s.track); add(p.a, s.top, p.b, s.top, s.white); x = p.b; }
  if (s.hi > x + 1e-3) { add(x, s.bed, s.hi, s.bed, s.track); add(x, s.top, s.hi, s.top, s.dark); }
  for (const [w, k] of [[s.lo, P[0] && P[0].a < s.lo + 0.01], [s.hi, P.length && P[P.length - 1].b > s.hi - 0.01]]) { if (!k) add(w, s.bed, w, s.floor, s.track); add(w, s.floor, w, s.top, k ? s.wall : s.wall * 0.7); }
  return o;
}
/** How much of the light of a tube with a housing above it goes this way; c: 1 straight down, 0 level (as in under.js). */
const housing = (c) => { const t = Math.max(0, Math.min(1, (c + 0.32) / 0.44)); return t * t * (3 - 2 * t); };
/** s: outline values, rows: [[x, z], ...] of the tubes, POWER: light of a row on a surface that faces it from one metre. Gives { data: NX x ROWS x 4 numbers }, in the measure of under.js: brightness of what is seen = share given back x light. */
export function bounce(s, rows, POWER = 1.42) {
  const big = outline(s), n = big.length, P = new Float64Array(n * 4); big.forEach((q, i) => P.set([q.x0, q.z0, q.x1, q.z1], i * 4)); const out = { t: 0, u: 0 }, first = [], S = [];
  big.forEach((q, i) => { const L = Math.hypot(q.x1 - q.x0, q.z1 - q.z0), m = Math.max(1, Math.round(L / STEP)); first.push(S.length); for (let k = 0; k < m; k++) S.push({ i, m, u: (k + 0.5) / m, x: q.x0 + ((q.x1 - q.x0) * (k + 0.5)) / m, z: q.z0 + ((q.z1 - q.z0) * (k + 0.5)) / m, nx: 0, nz: 0, e: 0, b: 0, see: null }); });
  const mx = (s.lo + s.hi) / 2, mz = (s.floor + s.top) / 2, strip = (i, u) => first[i] + Math.min(S[first[i]].m - 1, Math.floor(u * S[first[i]].m));
  for (const q of S) { // which way it looks: where there is room
    const g = big[q.i], ex = g.x1 - g.x0, ez = g.z1 - g.z0, L = Math.hypot(ex, ez); let nx = -ez / L, nz = ex / L; const flat = Math.abs(nz) > 0.5; if (flat) { if ((q.z > mz) === nz > 0) { nx = -nx; nz = -nz; } } else { const inside = s.pl.some((p) => q.z < s.floor && q.x + nx * 0.05 > p.a && q.x + nx * 0.05 < p.b), beyond = q.x + nx * 0.05 < s.lo || q.x + nx * 0.05 > s.hi; if (inside || beyond) { nx = -nx; nz = -nz; } } q.nx = nx; q.nz = nz; q.x += nx * 0.004; q.z += nz * 0.004;
    for (const [lx, lz] of rows) { const dx = lx - q.x, dz = lz - q.z, r = Math.hypot(dx, dz), c = (dx * nx + dz * nz) / r; if (c <= 0) continue; if (hit(P, n, q.x, q.z, dx / r, dz / r, out) >= 0 && out.t < r - 0.02) continue; q.e += (POWER * housing(dz / r) * c) / r; }
    q.see = new Int32Array(RAYS); for (let k = 0; k < RAYS; k++) { const a = Math.asin(((k + 0.5) / RAYS) * 2 - 1), ca = Math.cos(a), sa = Math.sin(a), dx = nx * ca - nz * sa, dz = nz * ca + nx * sa, i = hit(P, n, q.x, q.z, dx, dz, out); q.see[k] = i < 0 ? -1 : strip(i, out.u); } // more rays where the surface looks
    q.b = q.e * g.a;
  }
  for (let t = 0; t < TURNS; t++) { const was = S.map((q) => q.b); for (const q of S) { let e = 0; for (const k of q.see) if (k >= 0) e += was[k]; q.b = big[q.i].a * (q.e + (e / RAYS) * 0.94); } } // people and columns swallow a little
  const data = new Float32Array(NX * ROWS * 4), ok = new Uint8Array(NX * NZ), solid = (x, z) => z < s.floor && s.pl.some((p) => x > p.a && x < p.b), W = s.hi - s.lo, H = s.top - s.bed, N = 48;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = s.lo + ((i + 0.5) / NX) * W, z = s.bed + ((j + 0.5) / NZ) * H; if (solid(x, z)) continue; ok[j * NX + i] = 1; let r = 0, l = 0, u = 0, d = 0;
    for (let k = 0; k < N; k++) { const a = ((k + 0.5) / N) * 2 * Math.PI, dx = Math.cos(a), dz = Math.sin(a), h = hit(P, n, x, z, dx, dz, out); if (h < 0) continue; const b = S[strip(h, out.u)].b; if (dx > 0) r += b * dx; else l -= b * dx; if (dz > 0) u += b * dz; else d -= b * dz; } const m = Math.PI / N; data.set([r * m, l * m, u * m, d * m], (j * NX + i) * 4);
  }
  for (let t = 0; t < NZ; t++) { let more = false; const was = ok.slice(); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (was[q]) continue; let c = 0; const v = [0, 0, 0, 0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b, k = J * NX + I; if (I < 0 || J < 0 || I >= NX || J >= NZ || !was[k]) continue; c++; for (let e = 0; e < 4; e++) v[e] += data[k * 4 + e]; } if (!c) { more = true; continue; } ok[q] = 1; for (let e = 0; e < 4; e++) data[q * 4 + e] = v[e] / c; } if (!more) break; } // points inside the platforms take what is next to them
  const line = (row, at) => { const v = Array.from({ length: NX }, (_, i) => at((i + 0.5) / NX)), soft = (w) => v.map((_, i) => { let a = 0, b = 0; for (let k = -Math.ceil(w * 2); k <= w * 2; k++) { const g = Math.exp(-(k * k) / (2 * w * w)), j = Math.max(0, Math.min(NX - 1, i + k)); a += g * v[j]; b += g; } return a / b; }), p = soft(1.6), q = soft(4.5); for (let i = 0; i < NX; i++) data.set([v[i], p[i], q[i], 1], ((NZ + row) * NX + i) * 4); };
  const look = (x, z, dx, dz) => { const h = hit(P, n, x, z, dx, dz, out); return h < 0 ? 0 : S[strip(h, out.u)].b; }; line(0, (u) => look(s.lo + u * W, s.floor + 0.3, 0, 1)); line(1, (u) => look(s.lo + u * W, s.top - 0.3, 0, -1));
  for (const [row, x, d] of [[2, s.lo, 1], [3, s.hi, -1]]) line(row, (u) => { const z = s.bed + u * H, X = x + d * 0.5; return look(solid(X, z) ? x + d * 1e-3 : X, Math.max(z, solid(X, z) ? s.floor + 0.01 : 0), -d, 0); });
  return { data, strips: S, outline: big };
}
