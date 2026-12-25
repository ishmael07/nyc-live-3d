// The room for the passengers in the newer subway cars, after photographs of R142, R188, R160 and R211 cars: moulded window frames, one-piece seat shells that hang from the wall, steel rails
// with their hangers, the rungs at the end of every bench, car cards between two edges of light, vents in the ceiling. Measures in metres; the floor lies at fl, the walls at y = +-hi.
import { rgb } from './geom.js';
import { rrect } from './hero-geom.js';
import { M, H } from './ids.js';
import { seatPlan } from './seats.js';

const { hypot, min, max, sin, cos, PI, abs, round, floor } = Math; export const K = { black: rgb('#0b0c0e'), dark: rgb('#1b1d20'), rail: rgb('#c9cdd1'), white: rgb('#f2f3f4'), yellow: rgb('#f0b52a'), navy: rgb('#23306f'), red: rgb('#c4161c'), rubber: rgb('#0b0b0b'), vent: rgb('#3a3c3f') };
/** What differs from class to class. wall, trim: colours; metal: walls of brushed steel; rungs: bars at the end of a bench; loop: the pole parts in two; mid: rails under the middle of the ceiling. */
export const KIT = {
  a: { wall: '#e6e7e8', trim: '#e2e4e5', floor: '#2a292c', fleck: 0.42, rungs: 5, base: '#3b3d41', wave: 1 },
  b: { wall: '#d6d8da', trim: '#d9dbdd', floor: '#2f2a2c', fleck: 0.5, rungs: 6, base: '#33363a', mid: 1 },
  c: { wall: '#e6e7ee', trim: '#dfe1e9', floor: '#2f356f', fleck: 0.9, rungs: 7, base: '#8f959b', patch: 1 },
  d: { wall: '#a9a69e', trim: '#ddd3b8', floor: '#1c1d20', fleck: 0.5, top: '#c3ab8b', hues: [0, 0, 2, 2, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 2, 2, 1, 0], old: 1 }, // R62, R62A: walls of steel
  e: { wall: '#a8a59f', trim: '#d6cbb4', floor: '#1b1c1e', fleck: 0.6, top: '#b9a68f', hues: [1, 0, 1, 1, 1, 0, 0, 1, 0, 2, 1, 1, 0], glow: 1, old: 1 }, // R68, R68A
  f: { wall: '#cdbb94', trim: '#d8c9a4', floor: '#4d463a', fleck: 0.7, top: '#d2c19c', hues: [1, 0, 1, 0, 0, 1, 1], old: 1 }, // R46, R44: beige melamine and wood
};
/** A path with its bends rounded: one more point on both sides of each corner that is sharper than about ten degrees. */
export const bend = (P, k = 0.34) => P.flatMap((p, i) => { if (!i || i === P.length - 1) return [p]; const a = P[i - 1], e = P[i + 1], u = a.map((v, j) => v - p[j]), w = e.map((v, j) => v - p[j]), lu = hypot(...u), lw = hypot(...w); if ((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (lu * lw) < -0.94) return [p]; const r = k * min(lu, lw), A = p.map((v, j) => v + (u[j] / lu) * r), B = p.map((v, j) => v + (w[j] / lw) * r); return [A, p.map((v, j) => v * 0.5 + (A[j] + B[j]) * 0.25), B]; });
const smooth = (P, flip = 1) => P.map((_, i) => { const a = P[max(0, i - 1)], e = P[min(P.length - 1, i + 1)], l = hypot(e[0] - a[0], e[1] - a[1]) || 1; return [(flip * (e[1] - a[1])) / l, (-flip * (e[0] - a[0])) / l]; });
// the seat shell from below the front edge over the seat to the top of the back: how far from the wall, how high
const SHELL = [[0.10, 0.330], [0.36, 0.335], [0.455, 0.352], [0.492, 0.386], [0.487, 0.420], [0.455, 0.441], [0.36, 0.430], [0.24, 0.414], [0.155, 0.415], [0.108, 0.448], [0.078, 0.54], [0.050, 0.70], [0.030, 0.812], [0.016, 0.838], [0, 0.842]];

/** The floor, fine enough for the shade under the seats. */
export function floorOf(b, Q, { hi, fl, xb, xc }, gold = 0) {
  const ys = [-hi, -hi + 0.2, -hi + 0.42, -hi + 0.56, -hi + 0.75, 0, hi - 0.75, hi - 0.56, hi - 0.42, hi - 0.2, hi], fx = round((xc - xb) / 0.7), F = rgb(Q.floor); b.set(1);
  for (let i = 0; i < fx; i++) for (let j = 0; j + 1 < ys.length; j++) { const p = xb + ((xc - xb) * i) / fx, q = xb + ((xc - xb) * (i + 1)) / fx; b.quad([p, ys[j], fl], [q, ys[j], fl], [q, ys[j + 1], fl], [p, ys[j + 1], fl], [0, 0, 1], F, H.FLOOR, Array(4).fill([0, 0, Q.fleck, gold])); }
}
export function saloon(X, kit) {
  const { b, c, L, S, hi, hw, fl, zc, xb, xc, holes, doorX, dw, cab } = X, RV = 0.285, zr = fl + 1.805, Q = KIT[kit], W = rgb(Q.wall), T = rgb(Q.trim), WM = Q.metal ? M.STEEL : H.LINER, TM = Q.metal ? M.STEEL : H.GLOSS, zs = fl + 1.885, u0 = b.x.length / 4, seats = [], tube = (p, r, n = 6) => b.set(1).tube(p, r, n, K.rail, H.POLE);
  floorOf(b, Q, { hi, fl, xb, xc }, kit === 'c' ? 1 : 0);
  if (Q.patch) for (const s of [1, -1]) for (const x of doorX) if (!cab || x < xc) { // yellow fields at the doors, with arrows for those who get in and out
    const y0 = s * (hi + 0.02), y1 = s * (hi - 0.36), w = dw / 2 - 0.1, z = fl + 0.0025, P = (o) => o.map(([a, e]) => [x + a, y0 + (y1 - y0) * e, z]), o = [[-w, 0], [-w, 0.72]]; for (let k = 0; k <= 4; k++) { const a = (k / 4) * PI / 2; o.push([-w + 0.09 - 0.09 * cos(a) + 0, 0.75 + 0.25 * sin(a)]); }
    const mir = o.map(([a, e]) => [-a, e]); for (let k = 0; k + 1 < o.length; k++) { const [a, e] = P([o[k], o[k + 1]]), [g, h] = P([mir[k + 1], mir[k]]); b.quad(a, e, g, h, [0, 0, 1], K.yellow, M.PAINT); }
    for (const d of [-1, 1]) { const m = d * w * 0.55, A = (pts) => { const q = pts.map(([a, e]) => [x + m + a, y0 + (y1 - y0) * (0.5 + e), z + 0.001]); b.quad(q[0], q[1], q[2], q[3], [0, 0, 1], K.navy, M.PAINT); }, k = d; A([[-0.022, -0.24], [0.022, -0.24], [0.022, 0.26], [-0.022, 0.26]]); for (const e of [-1, 1]) A([[0, k * 0.30], [e * 0.022, k * 0.30], [e * 0.105, k * 0.06], [e * 0.062, k * 0.06]]); }
  }
  // ---------------------------------------------------------------- the two sides
  const plan = seatPlan(L, X, cab), rows = plan.rows; for (const q of plan.seats) if (q.rider) b.person(q.x, q.y, fl, q.a, q.rider, true);
  const frame = 0.062, big = holes.map((h) => (h.door ? h : h.cab ? null : { x0: h.x0 - frame, x1: h.x1 + frame, z0: h.z0 - frame - 0.02, z1: min(h.z1 + frame, zs - 0.03), h })).filter(Boolean);
  for (const s of [1, -1]) {
    b.set(1).wall(s, hi, xb, xc, [{ z0: fl, z1: fl + 0.11, mat: H.PLASTIC, col: K.dark }, { z0: fl + 0.11, z1: fl + 0.36, mat: M.PAINT, col: rgb(Q.base) }, ...[0.36, 0.60, 0.84, 0.90, 1.02, 1.30, 1.70, 1.885].flatMap((z, i, a) => (i ? [{ z0: fl + a[i - 1], z1: fl + z, mat: WM, col: W }] : []))], [...big, ...holes.filter((h) => h.cab)]);
    for (const { x0, x1, z0, z1, h } of big) if (h) { // the frame: a smooth lip, then a funnel down to the pane; its sill leans into the room
      const O = (r, y) => r.map(([x, z]) => [x, s * y, z]), a = rrect(x0, x1, z0, z1, 1e-4), o = rrect(x0, x1, z0, z1, 0.135), m = rrect(x0 + 0.014, x1 - 0.014, z0 + 0.014, z1 - 0.012, 0.125), i = rrect(h.x0, h.x1, h.z0, h.z1, 0.09), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, N = (k) => (_, j) => { const [x, z] = o[j], ex = max(0, abs(x - cx) - (x1 - x0) / 2 + 0.135) * Math.sign(x - cx), ez = max(0, abs(z - cz) - (z1 - z0) / 2 + 0.135) * Math.sign(z - cz), l = hypot(ex, ez) || 1, w = hypot(1, k); return [(-ex / l) * (k / w), -s / w, (-ez / l) * (k / w)]; }, out = o.map(N(-1.2)), top = o.map(N(0)), fun = o.map(N(1.1)), end = o.map(N(3));
      b.set(1).strip(O(a, hi), O(o, hi), W, WM); b.strip(O(o, hi), O(rrect(x0 + 0.004, x1 - 0.004, z0 + 0.004, z1 - 0.004, 0.132), hi - 0.007), T, TM, true, out, top); b.strip(O(rrect(x0 + 0.004, x1 - 0.004, z0 + 0.004, z1 - 0.004, 0.132), hi - 0.007), O(m, hi - 0.004), T, TM, true, top, fun); b.strip(O(m, hi - 0.004), O(i, hi + 0.044), T, TM, true, fun, end); b.strip(O(i, hi + 0.044), O(rrect(h.x0 + 0.004, h.x1 - 0.004, h.z0 + 0.004, h.z1 - 0.004, 0.088), hw - 0.017), K.rubber, H.RUBBER, true, end, end);
      const wide = h.x1 - h.x0 > 0.7, y = hw - 0.034; if (wide) { const zt = h.z1 - 0.27; b.box(h.x0 + 0.01, h.x1 - 0.01, min(s * y, s * (y - 0.022)), max(s * y, s * (y - 0.022)), zt - 0.016, zt + 0.016, S, M.STEEL); for (const x of [h.x0 + 0.17, h.x1 - 0.17]) b.bbox(x - 0.03, x + 0.03, min(s * (y - 0.02), s * (y - 0.045)), max(s * (y - 0.02), s * (y - 0.045)), h.z1 - 0.035, h.z1 - 0.012, S, H.GLOSS, 0.004); }
    }
    // seams of the panels, and cards in their frames beside the windows
    const card = (x0, x1, z0, z1, id) => { b.set(1).box(x0 - 0.013, x1 + 0.013, min(s * hi, s * (hi - 0.009)), max(s * hi, s * (hi - 0.009)), z0 - 0.013, z1 + 0.013, S, M.STEEL, s > 0 ? 'Y' : 'y'); const up = z1 - z0 > x1 - x0; b.panel(-s, -(hi - 0.0105), x0, x1, z0, z1, K.white, H.ADS, up ? [[0, 0, id, 0], [1, 0, id, 0], [1, 1, id, 0], [0, 1, id, 0]] : [[id, 0, 0, 0], [id + 0.999, 0, 0, 0], [id + 0.999, 1, 0, 0], [id, 1, 0, 0]]); };
    rows.forEach(([p, q], k) => {
      if (q - p < 0.85) return; const ws = big.filter((h) => h.h && h.x1 > p && h.x0 < q), lo = min(...ws.map((h) => h.x0)), up = max(...ws.map((h) => h.x1)), n0 = 40 + k * 4 + (s > 0 ? 2 : 0);
      for (const [a, e, d] of [[p - 0.03, lo, 0], [up, q + 0.03, 1]]) { if (!ws.length || e - a < 0.40) continue; const m = (a + e) / 2, w = min(0.185, (e - a) / 2 - 0.07); for (const x of [a + 0.03, e - 0.02]) if (!Q.metal) b.panel(-s, -(hi - 0.0008), x - 0.0025, x + 0.0025, fl + 0.86, zs, K.vent, M.PAINT); card(m - w, m + w, fl + 1.60 - w * 3.6, fl + 1.60, (k + d + (s > 0 ? 1 : 0)) % 4 === 0 ? 1 : (k + d) % 5 === 2 ? 2 : 100 + n0 + d); }
      if (ws.length && min(...ws.map((h) => h.x1 - h.x0)) > 0.7) { const m = (lo + up) / 2, z1 = ws[0].z1; if (zs - z1 > 0.10 && (k + (s > 0 ? 1 : 0)) % 2) card(m - 0.36, m + 0.36, z1 + 0.012, zs - 0.012, n0 + 20); else if (L.led && zs - z1 > 0.09) { b.set(1).box(m - 0.76, m + 0.76, min(s * hi, s * (hi - 0.02)), max(s * hi, s * (hi - 0.02)), z1 + 0.004, zs - 0.004, K.black, H.GLOSS, s > 0 ? 'Y' : 'y'); const h = (zs - z1 - 0.008) / 2; b.panel(-s, -(hi - 0.021), m - 0.74, m + 0.74, z1 + 0.006, zs - 0.006, K.black, kit === 'a' || L.flagLow ? H.LEDMAP : H.SCREEN, kit === 'a' || L.flagLow ? [[0, -0.6, 0, 0], [1.5, -0.6, 0, 0], [1.5, 0.6, 0, 0], [0, 0.6, 0, 0]] : [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]]); void h; } }
      bench(X, s, p + 0.02, q - 0.02, !!Q.patch && k === (s > 0 ? 1 : 3)); seats.push([p, q, s]); if (q - p > 1.9) post((p + q) / 2 + (Q.patch ? 0.24 : 0), s);
      for (const [x, d] of [[p + 0.05, 1], [q - 0.05, -1]]) { const x1 = x + d * 0.44; b.set(1).box(min(x, x1), max(x, x1), min(s * hi, s * (hi - 0.33)), max(s * hi, s * (hi - 0.33)), fl + 0.015, fl + 0.285, S, M.STEEL, 'zZ'); b.panel(-s, -(hi - 0.332), min(x, x1) + 0.05, max(x, x1) - 0.05, fl + 0.06, fl + 0.13, K.vent, M.GRILLE); }
      const first = k === 0, last = k === rows.length - 1 && !cab; for (const [x, d] of [[p, -1], [q, 1]]) if (!((first && d < 0) || (last && d > 0))) rungs(x, s, d);
    });
    // overhead: the rail on its hangers, cards, light, ceiling
    const runs = kit === 'c' ? rows.filter(([p, q]) => q - p > 0.85).map(([p, q]) => [p - 0.03, q + 0.03]) : [[xb, xc]];
    for (const [p, q] of runs) { const Y = (v) => s * (hi - v), hook = (x) => [[x, Y(0.472), zc + 0.01], [x, Y(0.468), zr + 0.14], [x, Y(0.445), zr + 0.055], [x, Y(0.385), zr + 0.008], [x, Y(RV), zr]], n = max(1, round((q - p) / 1.15)); tube([[p, Y(RV), zr], [q, Y(RV), zr]], 0.0165, 8); for (let i = 0; i <= n; i++) { const x = p + ((q - p) * i) / n; if (kit !== 'c' && (i === 0 || i === n)) continue; tube(bend(hook(x), 0.4), 0.0155, 6); } }
    const P = [[hi, zs], [hi - 0.012, zs + 0.004], [hi - 0.30, zc - 0.006], [hi - 0.312, zc + 0.004]], n = round((xc - xb) / 0.80), lens = [[hi - 0.316, zc + 0.002], [hi - 0.345, zc - 0.012], [hi - 0.40, zc - 0.017], [hi - 0.455, zc - 0.012], [hi - 0.484, zc + 0.002]];
    const run = (A, B, col, mat, x0 = xb, x1 = xc, uv = null, na = null, nb = null) => b.quad([x0, s * A[0], A[1]], [x1, s * A[0], A[1]], [x1, s * B[0], B[1]], [x0, s * B[0], B[1]], [0, -s * 0.6, -1], col, mat, uv, na ? [na, na, nb, nb] : null);
    b.set(1); run(P[0], P[1], S, M.STEEL); run(P[1], P[2], K.white, H.ADS, xb, xc, [[0, 0, 0, 0], [n, 0, 0, 0], [n, 1, 0, 0], [0, 1, 0, 0]]); run(P[2], P[3], S, M.STEEL); run(P[3], lens[0], K.vent, M.PAINT);
    { const nn = lens.map((p, i) => { const a = lens[max(0, i - 1)], e = lens[min(4, i + 1)], l = hypot(e[0] - a[0], e[1] - a[1]); return [0, (s * (e[1] - a[1])) / l * 1, -abs(e[0] - a[0]) / l]; }); for (let x = xb + 0.03; x < xc - 0.3; x += 1.5) { const e = min(xc - 0.03, x + 1.475); for (let i = 0; i < 4; i++) run(lens[i], lens[i + 1], K.white, H.LAMPIN, x, e, null, nn[i], nn[i + 1]); } } run([hi - 0.316, zc + 0.006], [hi - 0.484, zc + 0.006], K.vent, M.PAINT);
    const C2 = [[hi - 0.484, zc + 0.002], [hi - 0.50, zc - 0.004], [0.47, zc + 0.022], [0.455, zc + 0.022]], vents = [0.435, 0.385, 0.335], col = Q.metal ? rgb('#d3d4d3') : rgb('#e3e4e4'); run(C2[0], C2[1], S, M.STEEL); run(C2[1], C2[2], col, H.LINER); let at = 0.455; for (const y of vents) { run([at, zc + 0.022], [y + 0.010, zc + 0.022], col, H.PLASTIC); run([y + 0.010, zc + 0.034], [y - 0.010, zc + 0.034], K.black, M.PAINT); at = y - 0.010; } run([at, zc + 0.022], [0.30, zc + 0.022], col, H.PLASTIC); run([0.30, zc + 0.020], [0, zc + 0.020], col, H.LINER);
    // over the doors: header with its notice
    for (const x of doorX) if (!cab || x < xc) { b.panel(-s, -(hi - 0.002), x - 0.21, x + 0.21, zs - 0.0, zs + 0.001, K.white, M.PAINT); if (Q.patch) for (const d of [-1, 1]) b.set(1).box(x + d * (dw / 2 + 0.045) - 0.013, x + d * (dw / 2 + 0.045) + 0.013, min(s * hi, s * (hi - 0.008)), max(s * hi, s * (hi - 0.008)), fl + 0.72, fl + 1.78, K.white, M.DOORLED, s > 0 ? 'Y' : 'y'); }
  }
  /** A bent post from the overhead rail down along the front of the seat and in under it. */
  function post(x, s, foot = true) { const y = (v) => s * (hi - v); tube(bend([[x, y(RV), zr], [x, y(0.345), zr - 0.025], [x, y(0.415), fl + 1.66], [x, y(0.470), fl + 1.42], [x, y(0.512), fl + 1.12], [x, y(0.524), fl + 0.80], [x, y(0.520), fl + 0.50], [x, y(0.485), fl + 0.35], [x, y(0.40), fl + 0.292], ...(foot ? [[x, y(0.14), fl + 0.287]] : [])]), 0.0165, 7); }
  /** The end of a bench at a door: the post, a bow from it round to the wall and under the seat, and rungs that lean down to the aisle. */
  function rungs(x, s, d) {
    const n = Q.rungs, y = (v) => s * (hi - v), xx = x + d * 0.036, tall = kit === 'c' ? 0.15 : 0, z1 = 1.03 + tall, up = 0.14; post(xx, s, false);
    tube(bend([[xx, y(0.517), fl + z1], [xx, y(0.33), fl + z1 + up * 0.62], [xx, y(0.18), fl + z1 + up], [xx, y(0.10), fl + z1 + up - 0.012], [xx, y(0.062), fl + z1 + up - 0.065], [xx, y(0.052), fl + 0.95], [xx, y(0.056), fl + 0.50], [xx, y(0.10), fl + 0.36], [xx, y(0.19), fl + 0.296], [xx, y(0.41), fl + 0.292]]), 0.0145, 6);
    for (let i = 0; i < n - 1; i++) { const z = fl + 0.455 + ((z1 - 0.13 - 0.455) * i) / (n - 2); tube(Q.wave ? [[xx, y(0.521), z], [xx, y(0.42), z + 0.022], [xx, y(0.21), z + 0.105], [xx, y(0.054), z + 0.128]] : [[xx, y(0.521), z], [xx, y(0.054), z + 0.135]], 0.0105, 5); }
  }
  // ---------------------------------------------------------------- poles in the middle, who stands there
  doorX.forEach((x, k) => {
    if (cab && x > xc) return; const top = zc + 0.02, foot = (z, r0, r1, h) => b.set(1).tube([[x, 0, z], [x, 0, z + h]], [r0, r1], 10, K.rail, H.POLE);
    if (L.loop) { tube([[x, 0, fl], [x, 0, fl + 0.93]], 0.0175, 8); for (const s of [1, -1]) tube([[x, 0, fl + 0.925], ...[0.35, 0.8, 1.2, 1.57].map((a) => [x, s * 0.084 * sin(a), fl + 1.012 - 0.084 * cos(a)]), ...[1.57, 1.2, 0.8, 0.35].map((a) => [x, s * 0.084 * sin(a), fl + 1.735 + 0.084 * cos(a)]), [x, 0, fl + 1.822]], 0.0145, 7); tube([[x, 0, fl + 1.81], [x, 0, top]], 0.0175, 8); } else tube([[x, 0, fl], [x, 0, top]], 0.0175, 8);
    foot(fl + 0.001, 0.034, 0.0185, 0.028); foot(top - 0.03, 0.0185, 0.034, 0.03);
    if (Q.mid) for (const d of [1, -1]) { const zz = top - 0.105, x0 = x + d * 0.10, x1 = x + d * 1.02, r = 0.05; for (const s of [1, -1]) { tube([[x0 + d * r, 0, zz], [x0, s * 0.05, zz], [x0, s * (0.155 - r), zz], [x0 + d * 0.015, s * 0.14, zz], [x0 + d * r, s * 0.155, zz], [x1, s * 0.155, zz]], 0.0125, 6); for (const h of [x0 + d * 0.30, x1 - d * 0.06]) tube([[h, s * 0.155, zz], [h, s * 0.155, top]], 0.0125, 6); } tube([[x1, -0.155, zz], [x1, 0.155, zz]], 0.0125, 6); }
    b.person(x + 0.22, 0.16, fl, 2.6 + k, 101 + k * 5, false); if (k % 2 === 0) b.person(x - 0.30, -0.18, fl, 0.5 + k * 1.7, 104 + k * 6, false); b.person(x + (k % 2 ? 0.55 : -0.62), k % 2 ? 0.36 : -0.30, fl, k * 2.1, 140 + k * 3, false);
  });
  shade(b, u0, { hi, fl, zc, xb, xc, seats, open: !!c.gangway });
}

/** Seats along the wall: shells of a good metre each, a hair of dark between them, closed and rounded at both ends. */
function bench({ b, hi, fl, S }, s, x0, x1, second = false) {
  const m = max(1, round((x1 - x0) / 1.18)), w = (x1 - x0) / m, last = SHELL.length - 1, N = smooth(SHELL).map(([a, e]) => [0, -s * a, e]), seat = (d, z, k) => [s * (hi - 0.004 - d * k), fl + z]; b.set(1);
  for (let j = 0; j < m; j++) {
    const a = x0 + j * w + (j ? 0.002 : 0), e = x0 + (j + 1) * w - (j < m - 1 ? 0.002 : 0), cut = [[a, j ? 0.985 : 0.90], [a + 0.012, j ? 1 : 0.955], [a + 0.05, 1], [e - 0.05, 1], [e - 0.012, j < m - 1 ? 1 : 0.955], [e, j < m - 1 ? 0.985 : 0.90]];
    for (let k = 0; k + 1 < cut.length; k++) for (let i = 0; i < last; i++) { const [xa, ka] = cut[k], [xe, ke] = cut[k + 1], P = (x, q, r) => { const [y, z] = seat(SHELL[r][0], SHELL[r][1], q); return [x, y, z]; }, side = k === 0 && !j ? -0.8 : k === cut.length - 2 && j === m - 1 ? 0.8 : 0, nn = (r, f) => { const v = N[r], l = hypot(f, 1); return [f / l, v[1] / l, v[2] / l]; };
      b.quad(P(xa, ka, i), P(xe, ke, i), P(xe, ke, i + 1), P(xa, ka, i + 1), [0, -s, 1], [1, 1, 1], H.SEAT, Array(4).fill([0.5, 2, 0, second ? 1 : 0]), [nn(i, side < 0 ? side : 0), nn(i, side > 0 ? side : 0), nn(i + 1, side > 0 ? side : 0), nn(i + 1, side < 0 ? side : 0)]); }
  }
  for (const [x, d] of [[x0, -1], [x1, 1]]) for (let i = 1; i < last; i++) { const [ya, za] = seat(SHELL[i][0], SHELL[i][1], 0.90), [yb, zb] = seat(SHELL[i + 1][0], SHELL[i + 1][1], 0.90); b.quad([x, s * hi, za], [x, ya, za], [x, yb, zb], [x, s * hi, zb], [d, 0, 0], [1, 1, 1], H.SEAT, Array(4).fill([0.5, 2, 0, second ? 1 : 0])); }
  for (let x = x0 + 0.35; x < x1; x += 0.95) b.box(x - 0.02, x + 0.02, min(s * hi, s * (hi - 0.36)), max(s * hi, s * (hi - 0.36)), fl + 0.27, fl + 0.332, S, M.STEEL, 'Z'); // brackets
}

const DIRS = (() => { const o = []; for (let i = 0; i < 20; i++) { const z = 1 - (i + 0.5) / 20, a = i * 2.39996, r = Math.sqrt(1 - z * z); o.push([r * cos(a), r * sin(a), z]); } return o; })();
/** How much of the room a point sees: rays against floor, ceiling, walls and benches, near things count more. Written into the first number of aX, times what is there. */
export function shade(b, u0, { hi, fl, zc, xb, xc, seats, deep = 0.48 }) {
  const FAR = 0.85, n = b.x.length / 4, memo = new Map(), bins = new Map(), boxes = seats.flatMap(([p, q, s, t]) => (t ? [[p, q, 0, 0.93, 0.335, 0.43, s], [t > 0 ? p : q - 0.07, t > 0 ? p + 0.07 : q, 0, 0.93, 0.43, 0.87, s]] : [[p, q, 0, deep, 0.335, 0.425, s], [p, q, 0, 0.07, 0.425, 0.83, s]])); for (let v = u0; v < n; v++) {
    const mt = round(b.c[v * 4 + 3] * 255); if (b.x[v * 4 + 1] || mt === H.LAMPIN || mt === H.POLE) continue; const px = b.p[v * 3], py = b.p[v * 3 + 1], pz = b.p[v * 3 + 2], nx = b.n[v * 3], ny = b.n[v * 3 + 1], nz = b.n[v * 3 + 2], key = `${round(px * 50)},${round(py * 100)},${round(pz * 100)},${round(nx * 4)},${round(ny * 4)},${round(nz * 4)}`; let k = memo.get(key);
    if (k === undefined) {
      const bin = floor(px * 2); let close = bins.get(bin); if (!close) bins.set(bin, (close = boxes.filter(([p, q]) => q > bin / 2 - FAR - 0.02 && p < bin / 2 + 0.5 + FAR + 0.02))); // only what stands near
      const ux = abs(nz) > 0.9 ? 1 : -ny, uy = abs(nz) > 0.9 ? 0 : nx, l = hypot(ux, uy) || 1, tx = ux / l, ty = uy / l, bx = -nz * ty, by = nz * tx, bz = nx * ty - ny * tx, ox = px + nx * 0.012, oy = py + ny * 0.012, oz = pz + nz * 0.012; let sum = 0, all = 0;
      for (const [a, e, z] of DIRS) {
        const dx = tx * a + bx * e + nx * z, dy = ty * a + by * e + ny * z, dz = bz * e + nz * z; let t = FAR, dark = 1; const at = (v, k) => { if (v < t) { t = v; dark = k; } }; if (dz < 0) at((fl - oz) / dz, 1); else if (dz > 0) at((zc + 0.03 - oz) / dz, 0.42); if (dy > 0) at((hi + 0.01 - oy) / dy, 0.4); else if (dy < 0) at((-hi - 0.01 - oy) / dy, 0.4); t = max(t, 0); /* bright things nearby take less light away than dark ones */
        for (const [p, q, d0, d1, z0, z1, s] of close) { if (ox + dx * t < p - 0.01 && ox < p - 0.01) continue; if (ox + dx * t > q + 0.01 && ox > q + 0.01) continue; { const y0 = s > 0 ? hi - d1 : -hi + d0, y1 = s > 0 ? hi - d0 : -hi + d1; let a0 = 0, a1 = t; for (const [o, d, lo, up] of [[ox, dx, p, q], [oy, dy, y0, y1], [oz, dz, fl + z0, fl + z1]]) { if (abs(d) < 1e-6) { if (o < lo || o > up) a1 = -1; continue; } const m = (lo - o) / d, w = (up - o) / d; a0 = max(a0, min(m, w)); a1 = min(a1, max(m, w)); } if (a1 > a0 + 0.004 && a0 < t) { t = a0; dark = 0.75; } } }
        const w = z * (0.6 + 0.8 * max(0, dz)); all += w; sum += w * (1 - dark * (1 - t / FAR) ** 2);
      } k = 0.16 + 0.84 * (sum / all) ** 1.25; memo.set(key, k);
    } b.x[v * 4] *= k;
  }
}

/** The wall at the end of the room (x), seen by someone who looks along d: a steel door with a rounded pane, windows or notices beside it, the red sign over it. back = the wall of the cab. */
export function endwall({ b, g, L, S, hi, fl, zc }, kit, x, d, back) {
  const Q = KIT[kit], steel = Q.old && kit !== 'f', W = steel ? S : rgb(Q.wall), LN = steel ? M.STEEL : H.LINER, T = rgb(Q.trim), P = (r, xx = x) => r.map(([y, z]) => [xx, y, z]), V = (y0, y1, z0, z1, col, mat, xx = x, uv = null) => b.quad([xx, y0, z0], [xx, y1, z0], [xx, y1, z1], [xx, y0, z1], [-d, 0, 0], col, mat, uv);
  const pane = (y0, y1, z0, z1, w0, w1, v0, v1, r, col, mat, rim) => { // a panel with a rounded opening, its rubber, and the way through to the glass
    b.strip(P(rrect(y0, y1, z0, z1, 1e-4)), P(rrect(w0, w1, v0, v1, r)), col, mat); b.strip(P(rrect(w0, w1, v0, v1, r)), P(rrect(w0 + 0.006, w1 - 0.006, v0 + 0.006, v1 - 0.006, r), x - d * 0.006), rim, H.RUBBER); b.strip(P(rrect(w0 + 0.006, w1 - 0.006, v0 + 0.006, v1 - 0.006, r), x - d * 0.006), P(rrect(w0 + 0.022, w1 - 0.022, v0 + 0.022, v1 - 0.022, r - 0.01), x + d * 0.03), rim, H.RUBBER);
    g?.quad([x + d * 0.024, w0 + 0.01, v0 + 0.01], [x + d * 0.024, w1 - 0.01, v0 + 0.01], [x + d * 0.024, w1 - 0.01, v1 - 0.01], [x + d * 0.024, w0 + 0.01, v1 - 0.01], [-d, 0, 0], [0.7, 0, 0], 0); };
  const dy = 0.37, top = fl + 1.93, zt = zc + 0.03, label = (yc, w, z0, z1, no, xx = x - d * 0.004) => V(yc - w / 2, yc + w / 2, z0, z1, K.white, H.ADS, xx, (d > 0 ? [1, 0, 0, 1] : [0, 1, 1, 0]).map((u, i) => [u, i < 2 ? 0 : 1, no, 1]));
  b.set(0.92); for (const s of [1, -1]) {
    const lo = min(s * dy, s * hi), up = max(s * dy, s * hi), z1 = fl + 0.92, z2 = fl + 1.78; V(lo, up, fl, fl + 0.22, S, M.STEEL); V(lo, up, fl + 0.22, z1, W, LN); for (const z of [fl + 0.222, fl + 0.915]) V(lo + 0.05, up - 0.05, z, z + 0.004, K.vent, M.PAINT, x - d * 0.0015); { const yq = s * (hi - 0.13); V(yq - 0.022, yq + 0.022, fl + 0.55, fl + 0.61, S, M.STEEL, x - d * 0.003); V(yq - 0.022, yq + 0.022, fl + 0.30, fl + 0.36, S, M.STEEL, x - d * 0.003); } V(lo, up, z2, zt, W, LN);
    if (kit === 'b' && !back) { const w0 = min(s * 0.52, s * (hi - 0.17)), w1 = max(s * 0.52, s * (hi - 0.17)); pane(lo, up, z1, z2, w0, w1, fl + 1.0, fl + 1.68, 0.09, W, LN, K.rubber); }
    else { V(lo, up, z1, z2, W, LN); const yc = s * (dy + (hi - dy) * 0.52); if (kit === 'c' && !back) { b.box(min(x, x - d * 0.03), max(x, x - d * 0.03), yc - 0.29, yc + 0.29, fl + 1.24, fl + 1.60, K.black, H.GLOSS, d > 0 ? 'X' : 'x'); label(yc, 0.0, 0, 0, 1); V(yc - 0.27, yc + 0.27, fl + 1.26, fl + 1.58, K.black, H.SCREEN, x - d * 0.031, (d > 0 ? [1, 0, 0, 1] : [0, 1, 1, 0]).map((u, i) => [u, i < 2 ? 0 : 1, 0, 0])); }
      else { const w = 0.34; b.box(min(x, x - d * 0.012), max(x, x - d * 0.012), yc - w / 2 - 0.014, yc + w / 2 + 0.014, fl + 1.02 - 0.014, fl + 1.02 + w * 1.96 + 0.014, S, M.STEEL, d > 0 ? 'X' : 'x'); label(yc, w, fl + 1.02, fl + 1.02 + w * 1.96, s * d > 0 ? 1 : 2, x - d * 0.0135); } }
    V(s * (dy + 0.035) - 0.003, s * (dy + 0.035) + 0.003, fl, top + 0.04, K.vent, M.PAINT, x - d * 0.002); b.box(min(x, x - d * 0.012), max(x, x - d * 0.012), min(s * dy, s * (dy + 0.03)), max(s * dy, s * (dy + 0.03)), fl, top + 0.03, S, M.STEEL, d > 0 ? 'X' : 'x');
  }
  // the door
  const dc = back ? T : S.map((v) => v * 0.98), dm = back ? LN : H.DOOR, w = kit === 'a' ? 0.155 : 0.17; V(-dy, dy, fl, fl + 0.95, dc, dm); V(-dy, dy, fl + 1.76, top, dc, dm); if (back) V(-dy, dy, fl + 0.95, fl + 1.76, dc, dm); else pane(-dy, dy, fl + 0.95, fl + 1.76, -w, w, fl + 1.0, fl + 1.70, 0.1, dc, dm, K.rubber); V(-dy, dy, top, zt, W, LN);
  if (!back) V(-0.14, 0.14, fl + 0.16, fl + 0.46, K.vent, M.GRILLE, x - d * 0.004);
  b.box(min(x, x - d * 0.02), max(x, x - d * 0.02), d * 0.30 - 0.05, d * 0.30 + 0.05, fl + 0.90, fl + 1.02, S, M.STEEL); tube2(b, [[x - d * 0.02, d * 0.30, fl + 0.98], [x - d * 0.06, d * 0.30, fl + 0.98], [x - d * 0.06, d * 0.21, fl + 0.965]], 0.011); if (!back) label(0, 0.30, fl + 0.80, fl + 0.838, -6); else label(0, 0.26, fl + 1.42, fl + 1.452, -4);
  if (Q.old) { if (!back) { label(0, 0.17, fl + 1.52, fl + 1.52 + 0.09, -5, x - d * 0.0065); for (const s of [1, -1]) label(s * (dy + (hi - dy) * 0.5), 0.30, fl + 1.80, fl + 1.838, -4); } return; }
  // the sign
  const z0 = zc - 0.155, z1 = zc - 0.02, xs = x - d * 0.10; b.set(1).box(min(x, xs), max(x, xs), -0.52, 0.52, z0, z1, K.black, H.GLOSS, d > 0 ? 'X' : 'x'); const uv = [-0.48, 0.48].map((y) => -y * d); b.quad([xs - d * 0.002, -0.48, z0 + 0.02], [xs - d * 0.002, 0.48, z0 + 0.02], [xs - d * 0.002, 0.48, z1 - 0.02], [xs - d * 0.002, -0.48, z1 - 0.02], [-d, 0, 0], [1, 0, 0], M.SIDESIGN, [[uv[0], -0.0475, 0.48, 0.0475], [uv[1], -0.0475, 0.48, 0.0475], [uv[1], 0.0475, 0.48, 0.0475], [uv[0], 0.0475, 0.48, 0.0475]]);
}
const tube2 = (b, p, r) => b.tube(p, r, 6, K.rail, H.POLE);
