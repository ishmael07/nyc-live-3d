// One track, wherever it lies: two running rails, polished on top, rusty at the sides, and the third rail under its board. Lengthwise pieces are drawn by the caller's sweep (an outline that runs along the track).
import { THING as T, detail } from './under.js'; import { rgb } from './parts.js';
export const GAUGE = 0.7535, THIRD = 1.42; // m from the middle of the track to the middle of a rail and of the third rail
/** Which side the third rail lies on: away from the platform. c: middle of the track, pl: platforms beside it. */
export const third = (c, pl) => (pl.some((p) => Math.abs(p.a - c - 1.62) < 0.4) ? -THIRD : THIRD);
/** The frame n as the end of the piece that begins at f, where the section changes in between: each track runs on to the one that goes on from it. */
const next = (n, c) => { let b = null, d = 1.3; for (const x of n.tr) if (Math.abs(x - c) < d) { d = Math.abs(x - c); b = x; } return b; };
export const follow = (f, n) => ({ ...n, tr: f.tr.map((c) => next(n, c) ?? c), pl: f.pl, lo: f.lo, hi: f.hi });
/** The tracks of f that end before n. */
export const loose = (f, n) => f.tr.filter((c) => next(n, c) == null);
/** Where the line runs straight, what lies along it is drawn in pieces of up to ten metres: for each frame the last frame of the piece that begins there, 0 where none does. */
export function straight(F, same) {
  const long = F.map(() => 0); for (let k = 0; k + 1 < F.length; ) { let e = k + 1; while (e + 1 < F.length && e - k < 4 && same(F[k], F[e]) && same(F[k], F[e + 1]) && F[k].rx * F[e + 1].rx + F[k].ry * F[e + 1].ry > 0.99998 && F[k].pl.every((p, j) => Math.abs(p.a - F[e + 1].pl[j].a) + Math.abs(p.b - F[e + 1].pl[j].b) < 0.02)) e++; long[k] = e; k = e; }
  return long;
}
/** An outline P [[l, h], ...] that runs along the track from frame f, shifted by a, to frame g, shifted by b. q: { m, k, c }; round: smooth, with the middle [l, h]. */
export const sweeper = (M, f, g) => (q, a, b, P, round = null) => {
  for (let i = 0; i + 1 < P.length; i++) { const [x, h] = P[i], [X, H] = P[i + 1], d = Math.hypot(X - x, H - h) || 1, e = [(H - h) / d, 0, -(X - x) / d], c = round && ((x0, h0) => { const l = Math.hypot(x0 - round[0], h0 - round[1]) || 1; return [(x0 - round[0]) / l, 0, (h0 - round[1]) / l]; }); M.quad(q, [[f, a + x, h, 0, 0], [g, b + x, h, 0, 0], [g, b + X, H, 0, 0], [f, a + X, H, 0, 0]], round ? [c(x, h), c(x, h), c(X, H), c(X, H)] : e, q.c, q.k); }
};
const HEAD = [[-0.031, 0], [-0.036, -0.006], [-0.036, -0.034]], WEB = [[-0.036, -0.034], [-0.010, -0.045], [-0.012, -0.125], [-0.070, -0.147]], flip = (P) => P.map(([x, h]) => [-x, h]).reverse(), HEAD_ = flip(HEAD), WEB_ = flip(WEB), OUT = [...HEAD, ...WEB.slice(1)], OUT_ = flip(OUT), PLAIN = [[-0.036, 0], [-0.036, -0.034], [-0.07, -0.147]], PLAIN_ = flip(PLAIN);
/** m: material; c, d: middle of the track here and at the far frame; w: place of the third rail; col: colours of the rusty sides and of the board over the third rail. */
export function track(sweep, m, c, d, w, { rust = '#3b2a20', board = '#a39a80' } = {}) {
  const kind = (k, hex) => ({ m, k, c: rgb(hex) }), top = kind(T.metal(0.93), '#d9dcde'), worn = kind(T.metal(0.6), '#8d8782'), side = kind(T.paint(0.2), rust), foot = kind(T.paint(0.2), '#4a3a2e'), s = Math.sign(w), o = s * 0.05;
  if (detail.low) { // the shapes one sees from the platform, no more
    for (const e of [-GAUGE, GAUGE]) { sweep(top, c + e, d + e, [[0.036, 0], [-0.036, 0]]); sweep(side, c + e, d + e, PLAIN); sweep(side, c + e, d + e, PLAIN_); } sweep(foot, c + w, d + w, [[0.045, -0.05], [0.045, 0.1], [-0.045, 0.1], [-0.045, -0.05]]); return sweep(kind(T.wood(0.14), board), c + w, d + w, [[o + 0.135, 0.2], [o + 0.135, 0.245], [o - 0.135, 0.245], [o - 0.135, 0.2]]);
  }
  for (const e of [-GAUGE, GAUGE]) { sweep(top, c + e, d + e, [[0.031, 0], [-0.031, 0]]); sweep(worn, c + e, d + e, e > 0 ? HEAD : HEAD_); sweep(side, c + e, d + e, e > 0 ? OUT_ : OUT); sweep(side, c + e, d + e, e > 0 ? WEB : WEB_); } // the inner side of the head is polished by the wheels' flanges
  sweep(kind(T.metal(0.7), '#8a8682'), c + w, d + w, [[0.045, 0.02], [0.045, 0.1], [-0.045, 0.1], [-0.045, 0.02]]); sweep(foot, c + w, d + w, [[0.06, -0.05], [0.012, -0.02], [0.012, 0.02], [0.045, 0.02]]); sweep(foot, c + w, d + w, [[-0.045, 0.02], [-0.012, 0.02], [-0.012, -0.02], [-0.06, -0.05]]);
  sweep(kind(T.wood(0.14), board), c + w, d + w, [[o + 0.135, 0.2], [o + 0.135, 0.245], [o - 0.135, 0.245], [o - 0.135, 0.2], [o + 0.135, 0.2]]);
}
