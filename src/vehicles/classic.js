// The room for the passengers in the older subway cars, after photographs of R62A, R68 and R44 cars: single seats in yellow, orange and red set into cream shells, walls of brushed steel, cream
// window bays, light boxes over the doors with a line of light along the car cards between them, a shiny brown ceiling. Measures in metres; the floor lies at fl, the walls at y = +-hi.
import { rgb } from './geom.js';
import { rrect } from './hero-geom.js';
import { K, KIT, bend, floorOf, shade } from './saloon.js';
import { M, H } from './ids.js';
import { seatPlan } from './seats.js';

const { hypot, min, max, sin, cos, PI, abs, round } = Math;
// a seat from under its front edge over the pan and the back to the ledge at the wall: how far from the wall, how high, how deep the hollow is there
const PROFILE = [[0.30, 0.348, 0], [0.505, 0.354, 0], [0.529, 0.380, 0], [0.527, 0.424, 0], [0.514, 0.440, 0], [0.465, 0.438, 0.55], [0.36, 0.426, 1], [0.255, 0.414, 1], [0.19, 0.419, 1], [0.150, 0.450, 1], [0.128, 0.51, 1], [0.090, 0.68, 0.8], [0.063, 0.834, 0.25], [0.045, 0.866, 0], [0, 0.873, 0]];
const RUN = PROFILE.reduce((a, p, i) => { a.push(i ? a[i - 1] + hypot(p[0] - PROFILE[i - 1][0], p[1] - PROFILE[i - 1][1]) : 0); return a; }, []), RIM = RUN[4];

/** A surface through a grid of points with smooth normals. G[i][j] = point; uv(i, j) = numbers for the shader; out = a rough direction the front looks to. */
export function sheet(b, G, col, mat, uv, out) {
  const n = G.length, m = G[0].length, N = G.map((r, i) => r.map((_, j) => { const a = G[max(0, i - 1)][j], e = G[min(n - 1, i + 1)][j], c = G[i][max(0, j - 1)], d = G[i][min(m - 1, j + 1)], u = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...k) || 1, o = out(i, j), s = k[0] * o[0] + k[1] * o[1] + k[2] * o[2] < 0 ? -1 : 1; return k.map((q) => (q * s) / l); }));
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j + 1 < m; j++) b.quad(G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1], out(i, j), col, mat, uv ? [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)] : null, [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]]);
}

/** A row of single seats. P(u, d, z) = the point u metres along the row, d in front of the wall or the back, z over the floor; hues = colour of each seat (0 yellow, 1 orange, 2 red). */
function seats(b, P, out, len, hues) {
  const n = hues.length, w = len / n, US = [0, 0.06, 0.27, 0.73, 0.94, 1], dip = (t) => 0.021 * (1 - (2 * t - 1) ** 4); b.set(1);
  for (let k = 0; k < n; k++) sheet(b, US.map((t) => PROFILE.map(([d, z, h], i) => { const a = PROFILE[max(0, i - 1)], e = PROFILE[min(PROFILE.length - 1, i + 1)], l = hypot(e[0] - a[0], e[1] - a[1]) || 1, q = dip(t) * h; return P((k + t) * w, d - ((e[1] - a[1]) / l) * q, z + ((e[0] - a[0]) / l) * q); })), [1, 1, 1], H.SEAT, (i, j) => [(US[i] - 0.5) * w, RUN[j] - RIM, 3 + hues[k], w], (i, j) => { const a = PROFILE[max(0, j - 1)], e = PROFILE[min(PROFILE.length - 1, j + 1)]; return out(e[1] - a[1], a[0] - e[0]); });
  for (const [u, s] of [[0, -1], [len, 1]]) for (let i = 1; i + 1 < PROFILE.length; i++) { const [d0, z0] = PROFILE[i], [d1, z1] = PROFILE[i + 1]; b.quad(P(u, 0, z0), P(u, d0, z0), P(u, d1, z1), P(u, 0, z1), P(s, 0, 0, 1), [1, 1, 1], H.SEAT, Array(4).fill([0, 9, 3, w])); }
}

export function classic(X, kit) {
  const { b, L, S, hi, fl, zc, xb, xc, holes, doorX, dw, cab, signAt } = X, Q = KIT[kit], W = rgb(Q.wall), T = rgb(Q.trim), beige = kit === 'f', zs = fl + 1.845, zr = fl + 1.850, RV = 0.425, u0 = b.x.length / 4, tube = (p, r, n = 7) => b.set(1).tube(p, r, n, K.rail, H.POLE), plan = seatPlan(L, X, cab);
  const Y = (s) => (v) => s * (hi - v), cone = (x, y, z, r0, r1, h) => b.set(1).tube([[x, y, z], [x, y, z + h]], [r0, r1], 9, K.rail, H.POLE), lone = doorX.filter((x) => !cab || x < xc);
  floorOf(b, Q, { hi, fl, xb, xc }, 2);
  // ---------------------------------------------------------------- walls: steel (or melamine), with a cream bay round every window
  const bay = 0.10, big = holes.map((h) => (h.door ? h : h.cab ? null : { x0: h.x0 - bay, x1: h.x1 + bay, z0: h.z0 - 0.085, z1: zs - 0.004, h })).filter(Boolean), wm = beige ? H.LINER : M.STEEL;
  for (const s of [1, -1]) {
    const y = Y(s), O = (r, v) => r.map(([x, z]) => [x, y(v), z]);
    b.set(1).wall(s, hi, xb, xc, [{ z0: fl, z1: fl + 0.10, mat: H.PLASTIC, col: K.dark }, { z0: fl + 0.10, z1: fl + 0.36, mat: H.PLASTIC, col: T }, ...[0.36, 0.60, 0.80, 0.95, 1.2, 1.5, 1.7, 1.845].flatMap((z, i, a) => (i ? [{ z0: fl + a[i - 1], z1: fl + z, mat: wm, col: beige ? W : S }] : []))], [...big, ...holes.filter((h) => h.cab)]);
    for (const { x0, x1, z0, z1, h } of big) if (h) { // the bay slopes in to the window; its sash is black rubber in a steel frame, the upper part opens inwards
      const a = rrect(x0, x1, z0, z1, 0.012), m = rrect(x0 + 0.016, x1 - 0.016, z0 + 0.018, z1 - 0.010, 0.05), e = rrect(h.x0 - 0.012, h.x1 + 0.012, h.z0 - 0.012, h.z1 + 0.012, 0.085), i = rrect(h.x0 + 0.012, h.x1 - 0.012, h.z0 + 0.012, h.z1 - 0.012, 0.07);
      b.set(1).strip(O(a, 0), O(m, 0.004), T, H.PLASTIC); b.set(0.9).strip(O(m, 0.004), O(e, -0.044), T, H.PLASTIC); b.set(0.8).strip(O(e, -0.044), O(i, -0.050), S, M.STEEL); b.strip(O(i, -0.050), O(rrect(h.x0 + 0.022, h.x1 - 0.022, h.z0 + 0.022, h.z1 - 0.022, 0.06), -0.062), K.rubber, H.RUBBER);
      if (signAt && L.sideSign === 'window' && signAt.x0 > h.x0 && signAt.x1 < h.x1) continue; const zt = h.z1 - 0.29, bx = (a0, a1, v0, v1, z, z2, col, mat) => b.box(a0, a1, min(y(v0), y(v1)), max(y(v0), y(v1)), z, z2, col, mat); if (h.x1 - h.x0 > 0.55) { bx(h.x0 + 0.01, h.x1 - 0.01, -0.052, -0.030, zt - 0.017, zt + 0.017, S, M.STEEL); for (const x of [h.x0 + 0.035, h.x1 - 0.035]) bx(x - 0.016, x + 0.016, -0.030, -0.006, zt - 0.03, zt + 0.004, K.dark, H.PLASTIC); }
    }
    // the box of the roll sign in the upper part of its window
    if (signAt && L.sideSign === 'window') { const q = signAt, x0 = q.x0 - 0.07, x1 = q.x1 + 0.07, z0 = q.z0 - 0.07, z1 = zs - 0.006, i = rrect(q.x0, q.x1, q.z0, q.z1, 0.022); b.set(1).strip(O(rrect(x0, x1, z0, z1, 0.02), -0.036), O(rrect(x0 + 0.006, x1 - 0.006, z0 + 0.008, z1 - 0.004, 0.03), -0.010), T, H.PLASTIC); b.strip(O(rrect(x0 + 0.006, x1 - 0.006, z0 + 0.008, z1 - 0.004, 0.03), -0.010), O(i, -0.010), T, H.PLASTIC); b.strip(O(i, -0.010), O(i, -0.024), K.black, H.RUBBER); b.panel(-s, -(hi + 0.022), q.x0, q.x1, q.z0, q.z1, K.black, M.SIDESIGN); for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [q.z0 + 0.03, q.z1 - 0.03]) b.panel(-s, -(hi + 0.009), x - 0.006, x + 0.006, z - 0.006, z + 0.006, K.vent, M.PAINT); }
    // the wall between bay and door: ribbed or wooden, a picture behind a clear sheet in a steel frame, a small notice above it
    const ends = [...lone.flatMap((x) => [[x - dw / 2, -1], [x + dw / 2, 1]])]; ends.forEach(([x, d], k) => {
      const w = big.filter((h) => h.h && (d > 0 ? h.x0 > x : h.x1 < x)).sort((p, q) => d * (p.x0 - q.x0))[0], far = w ? (d > 0 ? w.x0 : w.x1) : d > 0 ? xc : xb, lo = min(x, far) + 0.035, up = max(x, far) - 0.035, W2 = up - lo; if (W2 < 0.16) return;
      const m = (lo + up) / 2, no = (k * 2 + (s > 0 ? 1 : 0)) % 4 === 0 ? 1 : 100 + k * 3 + (s > 0 ? 40 : 0), fw = min(0.56, W2 - 0.04), fh = 0.80, z0 = fl + 0.925, map = no === 1, pw = map ? min(fw, 0.42) : min(fw - 0.06, 0.33), ph = min(pw * 1.98, fh), zp = map ? z0 + (fh - ph) / 2 : z0 + fh - ph - 0.06, b0 = beige ? max(lo, m - fw / 2 - 0.085) : lo, b1 = beige ? min(up, m + fw / 2 + 0.085) : up; // ribbed steel, or a border of wood
      b.set(1).panel(-s, -(hi - 0.003), b0, b1, beige ? z0 - 0.085 : fl + 0.90, beige ? z0 + fh + 0.05 : zs - 0.02, beige ? rgb('#5d4127') : S, beige ? H.WOOD : M.STEEL, [[b0, fl + 0.9, 1, 0], [b1, fl + 0.9, 1, 0], [b1, zs, 1, 0], [b0, zs, 1, 0]]);
      const F = (x0, x1, za, zb, t, col, mat) => { for (const [a0, a1, c0, c1] of [[x0, x1, za, za + t], [x0, x1, zb - t, zb], [x0, x0 + t, za + t, zb - t], [x1 - t, x1, za + t, zb - t]]) b.box(a0, a1, min(y(0.003), y(0.016)), max(y(0.003), y(0.016)), c0, c1, col, mat, s > 0 ? 'Y' : 'y'); };
      F(m - fw / 2 - 0.02, m + fw / 2 + 0.02, z0 - 0.02, z0 + fh + 0.02, 0.02, S, M.STEEL); b.panel(-s, -(hi - 0.0065), m - fw / 2, m + fw / 2, z0, z0 + fh, rgb('#2b2d30'), H.GLOSS); b.panel(-s, -(hi - 0.0075), m - pw / 2, m + pw / 2, zp, zp + ph, K.white, H.ADS, [[0, 0, no, 0], [1, 0, no, 0], [1, 1, no, 0], [0, 1, no, 0]]);
      if (W2 > 0.3) b.panel(-s, -(hi - 0.006), m - 0.13, m + 0.13, zs - 0.075, zs - 0.041, K.white, H.ADS, [[0, 0, -4, 0], [1, 0, -4, 0], [1, 1, -4, 0], [0, 1, -4, 0]]);
    });
  }
  // ---------------------------------------------------------------- seats
  const HUE = Q.hues, hue = (k) => HUE[k % HUE.length]; let at = 0;
  for (const { s, p, q, n } of plan.benches) {
    const y = Y(s), door = (x) => lone.some((e) => abs(abs(x - e) - dw / 2) < 0.35); seats(b, (u, d, z, dir) => (dir ? [u, 0, 0] : [p + u, s * (hi - 0.003 - d), fl + z]), (a, e) => [0, -s * a, e], q - p, Array.from({ length: n }, (_, i) => hue(at + i))); at += n;
    b.set(1).box(p + 0.04, q - 0.04, min(y(0), y(0.23)), max(y(0), y(0.23)), fl + 0.03, fl + 0.30, S, M.STEEL, 'zZ'); for (let x = p + 0.3; x < q - 0.4; x += 0.62) b.panel(-s, -(hi - 0.232), x, x + 0.34, fl + 0.10, fl + 0.20, K.vent, M.GRILLE);
    for (const [x, d] of [[p - 0.022, -1], [q + 0.022, 1]]) { if (!door(x)) continue; // at a door: a post from the ceiling that bends in under the bench, and an arm rest from it to the wall
      tube(bend([[x, y(0.552), zc], [x, y(0.552), fl + 0.30], [x, y(0.49), fl + 0.235], [x, y(0.02), fl + 0.225]], 0.5), 0.0175, 8); cone(x, y(0.552), zc - 0.07, 0.0185, 0.032, 0.07); void d;
      tube(bend([[x, y(0), fl + 0.935], [x, y(0.10), fl + 0.93], [x, y(0.20), fl + 0.865], [x, y(0.40), fl + 0.655], [x, y(0.50), fl + 0.628], [x, y(0.552), fl + 0.625]], 0.42), 0.0165, 8); b.set(1).tube([[x, y(0.552), fl + 0.585], [x, y(0.552), fl + 0.665]], 0.0225, 8, K.rail, H.POLE, true); cone(x, y(0.552), fl + 1.72, 0.0225, 0.0225, 0.06); }
  }
  for (const { s, x, t, n } of plan.pairs) { // seats across the car; x = where the back stands, t = where they look to
    const w = n * 0.448, y0 = s * (hi - 0.03), P = (u, d, z, dir) => (dir ? [0, -s * u, 0] : [x + t * d, y0 - s * u, fl + z]); seats(b, P, (a, e) => [t * a, 0, e], w, Array.from({ length: n }, () => hue(at))); at++;
    b.set(0.9).box(min(x, x - t * 0.018), max(x, x - t * 0.018), min(y0, y0 - s * w), max(y0, y0 - s * w), fl + 0.35, fl + 0.873, T, H.PLASTIC); b.set(0.8).box(min(x + t * 0.03, x + t * 0.30), max(x + t * 0.03, x + t * 0.30), min(y0 - s * 0.05, y0 - s * (w - 0.10)), max(y0 - s * 0.05, y0 - s * (w - 0.10)), fl + 0.02, fl + 0.35, S, M.STEEL, 'zZ');
    if (t > 0) { const yp = y0 - s * (w - 0.035); tube([[x - 0.01, yp, fl + 0.872], [x - 0.01, yp, zc]], 0.0165, 7); cone(x - 0.01, yp, zc - 0.07, 0.0175, 0.031, 0.07); cone(x - 0.01, yp, fl + 0.872, 0.028, 0.0175, 0.02); }
  }
  for (const q of plan.seats) if (q.rider) b.person(q.x, q.y, fl, q.a, q.rider, true);
  if (beige) for (const x of lone) for (const s of [1, -1]) for (const d of [-1, 1]) { const px = x + d * (dw / 2 + 0.06); if (!plan.benches.some((e) => e.s === s && (abs(e.p - px) < 0.2 || abs(e.q - px) < 0.2))) continue; // wooden screens with a pane beside the doors
    const y = Y(s), y0 = min(y(0), y(0.56)), y1 = max(y(0), y(0.56)), R = (r, e) => r.map(([a, z]) => [px + e, a, z]), wood = rgb('#5d4127'); for (const e of [-0.013, 0.013]) { b.set(1).quad([px + e, y0, fl + 0.33], [px + e, y1, fl + 0.33], [px + e, y1, fl + 0.98], [px + e, y0, fl + 0.98], [e, 0, 0], wood, H.WOOD, [[y0, 0, 1, 0], [y1, 0, 1, 0], [y1, 0.65, 1, 0], [y0, 0.65, 1, 0]]); b.strip(R(rrect(y0, y1, fl + 0.98, fl + 1.66, 0.012), e), R(rrect(y0 + 0.028, y1 - 0.028, fl + 1.01, fl + 1.63, 0.02), e), K.dark, H.GLOSS); }
    b.box(px - 0.016, px + 0.016, y0, y1, fl + 0.972, fl + 0.988, S, M.STEEL); b.box(px - 0.016, px + 0.016, y0, y1, fl + 1.65, fl + 1.668, S, M.STEEL); X.g?.quad([px, y0 + 0.02, fl + 1.0], [px, y1 - 0.02, fl + 1.0], [px, y1 - 0.02, fl + 1.64], [px, y0 + 0.02, fl + 1.64], [d, 0, 0], [0.8, 0, 0], 0); }
  // ---------------------------------------------------------------- light, cards and ceiling
  const tan = rgb(Q.top), DOOR = [[0.012, zs + 0.012], [0.085, zs - 0.018], [0.125, zs - 0.012], [0.30, zs + 0.105], [0.405, zs + 0.185], [0.435, zs + 0.225], [0.440, zc]], CARD = [[0.070, zs + 0.066], [0.150, zs + 0.138], [0.283, zs + 0.226]], LOW = [[0.002, zs + 0.001], [0.030, zs + 0.012], [0.062, zs + 0.054]], UP = [[0.292, zs + 0.230], [0.335, zs + 0.240], [0.388, zs + 0.247]];
  for (const s of [1, -1]) {
    const y = Y(s), row = (P, x0, x1, col, mat, uv = null) => sheet(b, [x0, x1].map((x) => P.map(([v, z]) => [x, y(v), z])), col, mat, uv && ((i, j) => uv(i ? x1 : x0, j / (P.length - 1))), () => [0, -s, -1]); b.set(1);
    const lamps = lone.map((x) => [max(xb, x - 0.86), min(xc, x + 0.86)]), spans = []; let a = xb; for (const [p, q] of lamps) { if (p - a > 0.2) spans.push([a, p]); a = q; } if (xc - a > 0.2) spans.push([a, xc]);
    for (const [p, q] of lamps) { row(DOOR.slice(0, 2), p + 0.02, q - 0.02, S, M.STEEL); row(DOOR.slice(1, 6), p + 0.02, q - 0.02, K.white, H.LAMPIN, (x, v) => [x < (p + q) / 2 ? 0 : 1, v, 0, 2]); row(DOOR.slice(5), p + 0.02, q - 0.02, S, M.STEEL); for (const [x, d] of [[p, 1], [q, -1]]) { const cap = (e) => DOOR.map(([v, z], i) => [x + e, y(v + (i ? 0.012 : 0)), z - 0.010]); b.strip(cap(0), cap(d * 0.024), S, M.STEEL, false); for (let i = 0; i + 1 < DOOR.length; i++) b.quad([x, y(DOOR[i][0]), zc], cap(0)[i], cap(0)[i + 1], [x, y(DOOR[i + 1][0]), zc], [-d, 0, 0], S, M.STEEL); } }
    for (const [p, q] of spans) { const n = max(1, round((q - p) / 0.72)); row(LOW, p, q, K.white, H.LAMPIN); row([LOW[2], CARD[0]], p, q, S, M.STEEL); row(CARD, p, q, K.white, H.ADS, (x, v) => [round((p - xb) / 0.72) + (n * (x - p)) / (q - p), v, 0, Q.glow]); row([CARD[2], UP[0]], p, q, S, M.STEEL); row(UP, p, q, K.white, H.LAMPIN); }
    const sl = [0.40, 0.355, 0.31], z1 = zc + 0.004, run = (v0, v1, zz, col, mat) => b.quad([xb, s * v0, zz], [xc, s * v0, zz], [xc, s * v1, zz], [xb, s * v1, zz], [0, 0, -1], col, mat); run(hi - 0.385, sl[0] + 0.009, z1, tan, H.GLOSS); let e = sl[0] + 0.009; sl.forEach((v, i) => { if (i) run(e, v + 0.009, z1, tan, H.GLOSS); run(v + 0.009, v - 0.009, z1 + 0.012, K.black, M.PAINT); e = v - 0.009; }); run(e, 0, z1, tan, H.GLOSS);
    for (let x = xb + 0.7; x < xc; x += 1.42) { b.quad([x - 0.002, y(0.39), z1 - 0.0015], [x + 0.002, y(0.39), z1 - 0.0015], [x + 0.002, 0, z1 - 0.0015], [x - 0.002, 0, z1 - 0.0015], [0, 0, -1], K.vent, M.PAINT); }
    for (let x = xb + 1.5; x < xc - 0.5; x += 3.1) for (const [r0, r1, z] of [[0.075, 0.062, 0.010], [0.062, 0, 0.007]]) { const C = (r) => Array.from({ length: 14 }, (_, i) => [x + r * cos((i / 14) * 2 * PI), s * 0.60 + r * sin((i / 14) * 2 * PI), z1 - z]); b.strip(C(r0), C(max(r1, 0.001)), r1 ? T : K.vent, r1 ? H.PLASTIC : M.GRILLE); }
    // the rail over the seats on short stems from the ceiling
    const n = max(1, round((xc - xb) / 1.02)); tube([[xb, y(RV), zr], [xc, y(RV), zr]], 0.0165, 8); for (let i = 1; i < n; i++) { const x = xb + ((xc - xb) * i) / n; tube([[x, y(RV), zr], [x, y(RV), zc]], 0.0135, 6); cone(x, y(RV), zc - 0.055, 0.0145, 0.029, 0.055); }
  }
  // ---------------------------------------------------------------- posts in the middle, who stands there
  for (const x of plan.poles) { tube([[x, 0, fl], [x, 0, zc]], 0.0175, 8); cone(x, 0, fl + 0.001, 0.033, 0.018, 0.045); cone(x, 0, zc - 0.075, 0.0185, 0.032, 0.075); }
  lone.forEach((x, k) => { b.person(x + 0.22, 0.16, fl, 2.6 + k, 101 + k * 5, false); if (k % 2 === 0) b.person(x - 0.30, -0.18, fl, 0.5 + k * 1.7, 104 + k * 6, false); });
  shade(b, u0, { hi, fl, zc, xb, xc, seats: [...plan.benches.map((e) => [e.p, e.q, e.s]), ...plan.pairs.map((e) => [min(e.x, e.x + e.t * 0.5), max(e.x, e.x + e.t * 0.5), e.s, e.t])], deep: 0.52 });
}
