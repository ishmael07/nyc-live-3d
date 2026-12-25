// How you hold, eat, drink and read, and how an umbrella is carried. One more style for the motion engine: it says where a thing should be, the arm reaches for it, and the thing is then drawn where the hand really is.
// Everything is in the frame of the body: x forward, y left, z up, metres of a body of 1.78 m. No browser needed.
import * as R from '../../people/rig.js';
import { OVER, ARMS } from '../../people/moves.js';

const { B, N, D, grab, ARM } = R, { sin, cos, max, min, PI } = Math, sA = sin(ARM), cA = cos(ARM), ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// places of the rest pose of each body: where the palms, the wrists, the mouth and the chest are
const MOUTH = [0.141, 0, 1.598], FIT = {};
/** Of the body whose turn it is (R.use): the engine has just worked it out. */
function body() { const G = R.use(); if (FIT[G.k]) return FIT[G.k]; const S = G.JOINT[B.armL], palm = (s, away = 0.078, inn = 0.02) => { const l = G.UP + G.FORE + away; return [S[0], s * (S[1] + sA * l - cA * inn), S[2] - cA * l - sA * inn]; }; return (FIT[G.k] = { tips: [palm(-1), palm(1)], wrist: [palm(-1, 0, 0), palm(1, 0, 0)], inn: [palm(-1, 0.078, 0.12), palm(1, 0.078, 0.12)], mouth: G.k === 'f' ? [0.1, 0, 1.602] : MOUTH, chest: G.JOINT[B.chest] }); }
/** What the fingers do round each kind of thing (SHAPES in rig.js). */
const ROUND = { cup: 'cup', up: 'cup', fwd: 'cup', small: 'pinch', shaft: 'bar', read: 'phone', hang: 'bar', board: 'bar', tray: 'pinch' };
/** What the hands do now. kind: how the right hand holds (see WAY), e: 0 at rest .. 1 at the mouth, edge: where the thing ends that is bitten or drunk from, full: 1 .. 0, left: '' | 'umbrella' | 'tray' | 'both', first: seen through your own eyes. kr, kl: how far each arm has taken this up, 0 hangs down .. 1. reach: the arm goes out to a counter, a gate, somebody's hand; low: down to the ground, 0 .. 1. near: how far the side that faces you is from the middle of the thing, nod: how much it leans toward your nose. lens, beam: how much less the camera sees up and down and to the sides than when the places for your own eyes were set. */
export const H = { on: false, kind: '', e: 0, edge: 0.1, r: 0.02, full: 1, left: '', first: false, tip: 0.13, shiver: 0, wave: 0, dig: 0, side: 0, wide: 0, straw: false, hangs: false, r2: 0.02, kr: 1, kl: 1, lift: 0, reach: 0, low: 0, near: 0, nod: 0, grip: false, lens: 1, beam: 1 };
/** Where the origin of the thing is while it is carried, how it lies (turn about z, up, roll) and how far the fist is closed. fp: the same through your own eyes. */
export const WAY = {
  cup: { at: [0.27, -0.255, 1.13], fp: [0.42, -0.17, 1.4], yaw: 0, up: 0, fist: 0.62, arm: [[-8, -14, 2], [0, -88, 2], [0, -4, 0]] },
  up: { at: [0.27, -0.25, 1.14], fp: [0.42, -0.15, 1.38], yaw: 0, up: 0, fist: 0.8, arm: [[-2, -14, 4], [0, -92, 12], [0, -4, 0]] },
  fwd: { at: [0.27, -0.25, 1.15], fp: [0.42, -0.17, 1.4], yaw: 8, up: 16, fist: 0.58, arm: [[-8, -16, 2], [0, -92, 6], [0, -6, 26]] },
  small: { at: [0.28, -0.24, 1.15], fp: [0.42, -0.14, 1.41], yaw: 20, up: 8, fist: 0.6, arm: [[-8, -18, 2], [0, -92, 6], [0, -6, 24]] },
  shaft: { at: [0.25, -0.24, 1.1], fp: [0.42, -0.18, 1.32], yaw: 0, up: 0, fist: 0.95, arm: [[-2, -14, 4], [0, -88, 8], [0, -6, 0]] },
  read: { at: [0.33, -0.135, 1.16], fp: [0.42, -0.15, 1.36], yaw: 0, up: -24, fist: 0.7, arm: [[-4, -26, 6], [0, -90, 16], [0, 0, 10]] },
  hang: { at: [0.04, -0.27, 0.74], fp: [0.42, -0.13, 1.46], yaw: 0, up: 0, fist: 0.9, arm: [[2, 0, 0], [0, -8, 0], [0, 0, 0]] },
  board: { at: [0.02, -0.27, 0.83], fp: [0.1, -0.28, 0.8], yaw: 0, up: 0, fist: 0.75, arm: [[-6, 2, 0], [0, -10, 0], [0, 0, 0]] },
  hip: { at: [0.12, -0.3, 1.0], fp: [0.12, -0.3, 1.0], yaw: 0, up: 0, fist: 0.12, arm: [[-22, 18, 0], [0, -78, 20], [0, 0, 30]] },
  plate: { at: [0.33, -0.14, 1.06], fp: [0.46, -0.12, 1.42], yaw: 0, up: 0, fist: 0.03, arm: [[-2, -16, 4], [0, -92, 14], [5, 17, -101]] }, // the empty dish, on the palm of the right hand
  tray: { at: [0.27, -0.06, 1.17], fp: [0.44, -0.13, 1.5], yaw: 62, up: -34, fist: 0.72, arm: [[-6, -22, 6], [0, -100, 26], [0, 4, 30]] }, // the right hand with fork, sticks or a piece of it
};
const FAR = [0.5, -0.15, 1.13], FAR1 = [0.64, -0.13, 1.34], LOW = [0.45, -0.1, 0.1], LOW1 = [0.6, -0.12, 0.98]; // the ends of both ways, by body and by eye
const DISH = { at: [0.31, 0.085, 1.055], fp: [0.46, 0.09, 1.42] }, SHAFT = [0.19, 0.17, 1.13], q = [0, 0, 0], O = [0, 0, 0], last = [new Float32Array(3), new Float32Array(3)], mouth = Float32Array.from(MOUTH), chest = Float32Array.from([0, 0, 0]);
/** The thing in the frame of the body after the last step: o its origin, m nine numbers (columns x, y, z). [right, left] */
export const OUT = [{ o: new Float32Array(3), m: new Float32Array(9) }, { o: new Float32Array(3), m: new Float32Array(9) }];
const frame = (m, x, up) => { // x: where it points, up: roughly its upper side
  const l = Math.hypot(x[0], x[1], x[2]) || 1, a = x[0] / l, b = x[1] / l, c = x[2] / l; let u = up[1] * c - up[2] * b, v = up[2] * a - up[0] * c, w = up[0] * b - up[1] * a; const k = Math.hypot(u, v, w) || 1; u /= k; v /= k; w /= k; m[0] = a; m[1] = b; m[2] = c; m[3] = u; m[4] = v; m[5] = w; m[6] = b * w - c * v; m[7] = c * u - a * w; m[8] = a * v - b * u; return m; }, X = [0, 0, 0], Z = [0, 0, 0], M = new Float32Array(9);
/** Orientation of the right thing: from the way it is carried to the way it is at the mouth. Returns nine numbers. */
export function turn(kind, e, full, out = M) {
  const w = WAY[kind] || WAY.small, f = ease(e), g = kind === 'small' ? 1 - f : 1, yaw = w.yaw * D * g, up = w.up * D * g; X[0] = cos(yaw) * cos(up); X[1] = sin(yaw) * cos(up); X[2] = sin(up); Z[0] = -cos(yaw) * sin(up); Z[1] = -sin(yaw) * sin(up); Z[2] = cos(up);
  if (kind === 'fwd') { const a = yaw + (2.68 - yaw) * f, b = up + (0.3 - up) * f + 0.25 * sin(f * PI); X[0] = cos(a) * cos(b); X[1] = sin(a) * cos(b); X[2] = sin(b); Z[0] = 0; Z[1] = 0; Z[2] = 1; return frame(out, X, Z); } // goes round in a flat bow, never through the body
  if (kind === 'cup' || kind === 'up' || kind === 'shaft') { const t = f * (H.nod || kind === 'shaft' ? H.nod : kind === 'up' ? 0.95 : H.straw ? 0.2 : 0.42 + 0.95 * (1 - full)); X[0] = cos(t); X[1] = 0; X[2] = sin(t); Z[0] = -sin(t); Z[1] = 0; Z[2] = cos(t); return frame(out, X, Z); }
  if (kind === 'tray') { const a = yaw + (2.75 - yaw) * f, b = up + (0.12 - up) * f + 0.5 * sin(f * PI); X[0] = cos(a) * cos(b); X[1] = sin(a) * cos(b); X[2] = sin(b); Z[0] = 0; Z[1] = 0; Z[2] = 1; return frame(out, X, Z); }
  if (kind === 'board') { Z[0] = 0; Z[1] = 1; Z[2] = 0.08; X[0] = 1; X[1] = 0; X[2] = 0.1; return frame(out, X, Z); } return frame(out, X, Z);
}
/** Through a longer lens, and on a phone held upright, the same spot in the picture is nearer to its middle. fov: degrees from top to bottom */
export function look(fov, aspect) { const t = Math.tan((fov * PI) / 360); H.lens = min(1, t / 0.7265); H.beam = min(H.lens, t * aspect * 1.4); }
const EYE = 1.64, fit = (v, i) => { if (!H.first) return v; if (i === 2) return EYE + (v - EYE) * H.lens; if (H.left !== 'both') return i ? v * H.beam : v; const up = 1 - H.beam / H.lens; return i ? v - (v + H.wide / 2) * min(1, 2 * up) : v + 0.2 * up; }; // a newspaper goes to the middle and a little farther away
/** Where the origin of the right thing should be. */
function goal(o, gait, ph, t) {
  const w = WAY[H.kind] || WAY.small, a = H.first ? w.fp : w.at, f = ease(H.e), m = turn(H.kind, H.e, H.full); let mx = mouth[0], my = mouth[1], mz = mouth[2]; if (H.first) { mx += H.nod ? 0.22 : 0.1; mz = fit(mz - (H.nod ? 0.02 : 0.1), 2); } // through your own eyes it stops short of the lens, a flower and a wand stay in sight
  const [lx, lz] = H.kind === 'cup' ? [H.near || -H.r * 0.9, H.edge] : H.kind === 'up' ? [0, H.edge] : H.kind === 'tray' ? [H.tip, 0] : H.kind === 'shaft' ? [H.near, H.edge] : H.kind === 'small' ? [H.near, 0] : [H.edge, 0], ly = H.kind === 'small' ? H.side : 0; // the point that goes to the lips
  const dig = H.kind === 'tray' ? H.dig * 0.05 : 0; for (let i = 0; i < 3; i++) { const lip = m[i] * lx + m[3 + i] * ly + m[6 + i] * lz, rest = fit(a[i], i) + chest[i] * (i === 2 ? 0.9 : 1), at = (i === 0 ? mx : i === 1 ? my : mz) - lip; o[i] = rest + (at - rest) * f; }
  o[0] += 0.03 * sin(f * PI) + 0.013 * gait * cos(ph * PI * 2) * (1 - f); o[2] += 0.008 * gait * cos(ph * PI * 4) * (1 - f) + 0.004 * sin(t * 1.3) * (1 - f) - dig + H.shiver * 0.004 * sin(t * 47); if (H.wave) { o[2] += 0.42 * H.wave; o[0] += 0.05 * H.wave; o[1] += (-0.12 + 0.06 * sin(t * 9)) * H.wave; }
  if (H.reach > 0 && H.kind !== 'tray') { const k = ease(H.reach), T = H.first ? FAR1 : FAR; if (H.left === 'both') o[0] += 0.15 * k; else for (let i = 0; i < 3; i++) o[i] += (fit(T[i], i) + chest[i] * (i === 2 ? 0.9 : 1) - o[i]) * k; } if (H.low > 0) { const k = ease(H.low), T = H.first ? LOW1 : LOW; for (let i = 0; i < 3; i++) o[i] += (fit(T[i], i) - o[i]) * k; } return o;
}
function right(P, t, gait, ph) {
  const w = WAY[H.kind] || WAY.small, f = ease(H.e), a = (H.first && H.kind === 'hang' ? WAY.small : w).arm, K = ease(H.kr), mix = (b, x, y) => { for (let i = 0; i < 3; i++) P[b * 3 + i] += ((x[i] + (y[i] - x[i]) * f) * D - P[b * 3 + i]) * K; }, drink = (H.kind === 'cup' || H.kind === 'up') && !H.nod;
  mix(B.armR, a[0], [6, -40, 12]); mix(B.foreR, a[1], [0, -126, 30]); mix(B.handR, a[2], drink ? [0, 14 + 30 * (1 - H.full), -6] : [-8, 6, 34]); P[N * 3 + 4] += (w.fist - P[N * 3 + 4]) * K; if (ROUND[H.kind]) R.shape(P, -1, ROUND[H.kind], K); goal(O, gait, ph, t); grab(P, -1, O[0] - last[0][0], O[1] - last[0][1], O[2] - last[0][2], K);
  if (drink) { P[B.head * 3 + 1] -= f * K * (H.straw ? -5 : 5 + 17 * (1 - H.full)) * D; P[B.neck * 3 + 1] -= f * K * (H.straw ? -4 : 3 + 7 * (1 - H.full)) * D; } else if (H.kind !== 'board' && H.kind !== 'hip') { P[B.head * 3 + 1] += f * 7 * D; P[B.neck * 3 + 1] += f * 5 * D; } if (H.kind === 'read') { P[B.head * 3 + 1] += 11 * D * K; P[B.neck * 3 + 1] += 9 * D * K; }
}
function left(P, t, gait, ph) {
  const w = H.left, K = ease(H.kl), bob = gait * cos(ph * PI * 4), arm = (b, x, y, z) => { P[b * 3] += (x * D - P[b * 3]) * K; P[b * 3 + 1] += (y * D - P[b * 3 + 1]) * K; P[b * 3 + 2] += (z * D - P[b * 3 + 2]) * K; }, fist = (v) => { P[N * 3 + 3] += (v - P[N * 3 + 3]) * K; };
  if (w === 'umbrella') { arm(B.armL, 4, -18, -6); arm(B.foreL, 0, -100, -4); arm(B.handL, 0, -6, 0); fist(0.95); const k = chest[2] * 0.9; grab(P, 1, SHAFT[0] - 0.075 + chest[0] - 0.012 * gait * cos(ph * PI * 2), SHAFT[1] + 0.006 * sin(t * 1.4), SHAFT[2] + k + 0.012 * bob, K); }
  else if (w === 'tray') { const a = H.first ? DISH.fp : DISH.at, out = 0.17 * ease(H.reach); if (H.grip) { arm(B.armL, 8, -14, -2); arm(B.foreL, 0, -88, -2); arm(B.handL, 0, -4, 0); } else { arm(B.armL, 2, -16, -4); arm(B.foreL, 0, -92, -14); if (H.hangs) arm(B.handL, 0, 8, -78); else arm(B.handL, -5, 17, 101); } fist(H.hangs ? 0.9 : H.grip ? 0.62 : 0.03); /* a plate on the level palm, a cone of nuts or a bag of chips held around its side */ grab(P, 1, a[0] + chest[0] + out - last[1][0], fit(a[1], 1) + chest[1] - last[1][1], fit(a[2], 2) + chest[2] * 0.9 + 0.006 * bob - last[1][2], K); }
  else if (w === 'lips') { const k = K * ease(H.e), a = (b, x, y, z) => { P[b * 3] += (x * D - P[b * 3]) * k; P[b * 3 + 1] += (y * D - P[b * 3 + 1]) * k; P[b * 3 + 2] += (z * D - P[b * 3 + 2]) * k; }; if (k > 0) { a(B.armL, -6, -40, -12); a(B.foreL, 0, -126, -30); a(B.handL, 8, 6, -34); P[N * 3 + 3] += (0.6 - P[N * 3 + 3]) * k; grab(P, 1, mouth[0] + 0.014 + (H.first ? 0.1 : 0) - last[1][0], mouth[1] + 0.034 - last[1][1], fit(mouth[2] - (H.first ? 0.1 : 0), 2) - last[1][2], k); } } // the other end of a harmonica
  else if (w === 'both') { const a = WAY[H.kind]?.at || WAY.read.at, b = H.first && WAY[H.kind] ? WAY[H.kind].fp : a, wide = H.wide || 0.24, out = 0.15 * ease(H.reach); arm(B.armL, 4, -26, -6); arm(B.foreL, 0, -90, -16); arm(B.handL, 0, 0, -10); fist(0.7); grab(P, 1, fit(b[0], 0) + chest[0] + out - 0.075, fit(b[1], 1) + wide, fit(b[2], 2) + chest[2] * 0.9 - 0.035, K); }
}
/** The back goes along: a little forward with the arm, all the way down to the ground. */
function lean(P) { const r = ease(H.reach), g = ease(H.low), add = (b, k, a) => { P[b * 3 + k] += a * D; }; add(B.spine, 1, 4 * r + 20 * g); add(B.chest, 1, 4 * r + 24 * g); add(B.chest, 2, 10 * r); add(B.head, 2, -8 * r); add(B.head, 1, 6 * g); add(B.pelvis, 1, 50 * g); P[N * 3] -= 0.13 * g; P[N * 3 + 2] -= 0.33 * g; if (g > 0 && !H.left) grab(P, 1, 0.24, 0.15, 0.58, g); } // the free hand on the knee
/** The style itself, called by the motion engine with the pose it is about to use. */
export function goods(P, t = 0, gait = 0, ph = 0) { if (!H.first && (H.reach > 0 || H.low > 0)) lean(P); if (H.kind) right(P, t, gait, ph); if (H.left) left(P, t, gait, ph); return P; }
OVER.goods = goods; ARMS.goods = 'goods'; OVER.goodsphone = (P, t, gait, ph) => { OVER.phone(P, t, gait, ph, 1); if (H.left === 'umbrella') left(P, t, gait, ph); return P; }; ARMS.goodsphone = 'goodsphone';
OVER.board = (P, t) => { const b = 0.5 + 0.5 * sin(t * 1.9), set = (n, x, y, z) => { P[n * 3] = x * D; P[n * 3 + 1] = y * D; P[n * 3 + 2] = z * D; }; P[N * 3 + 2] -= 0.12 + 0.012 * b; P[B.spine * 3 + 1] += 14 * D; P[B.chest * 3 + 1] += 8 * D; set(B.armL, 34 + 4 * b, -16, 0); set(B.armR, -30 - 5 * b, 10, 0); set(B.foreL, 0, -34, 0); set(B.foreR, 0, -40, 0); return P; }; ARMS.board = 'board'; // on the skateboard: low, the arms out for balance
// the phone in one hand, the umbrella in the other
const pt = (d, at, b, p, o) => { const k = at + b * 12; for (let i = 0; i < 3; i++) o[i] = d[k + i * 4] * p[0] + d[k + i * 4 + 1] * p[1] + d[k + i * 4 + 2] * p[2] + d[k + i * 4 + 3]; return o; }, a3 = [0, 0, 0], b3 = [0, 0, 0], c3 = [0, 0, 0];
/** After the bones are done: where the things are, and what the next step has to know. d: bone rows, at: first number. */
export function read(d, at = 0) {
  d = R.loose(d, at); at = 0; const { tips: TIPS, wrist: WRIST, inn: INN, mouth: LIPS, chest: CHEST } = body();
  for (let s = 0; s < 2; s++) { const b = s ? B.handL : B.handR, o = OUT[s]; pt(d, at, b, TIPS[s], a3); pt(d, at, b, WRIST[s], b3); pt(d, at, b, INN[s], c3); const l = Math.hypot(c3[0] - a3[0], c3[1] - a3[1], c3[2] - a3[2]) || 1, r = s ? (H.r2 || 0.02) + (H.first && H.left === 'tray' && !H.hangs && !H.grip ? 0.014 : 0) : H.r + (H.kind === 'plate' ? 0.013 : 0); for (let i = 0; i < 3; i++) { o.o[i] = a3[i] + ((c3[i] - a3[i]) / l) * r; last[s][i] = o.o[i] - b3[i]; } }
  pt(d, at, B.head, LIPS, q); for (let i = 0; i < 3; i++) mouth[i] = q[i]; pt(d, at, B.chest, CHEST, q); for (let i = 0; i < 3; i++) chest[i] = q[i] - CHEST[i]; turn(H.kind, H.e, H.full, OUT[0].m); if (H.kind === 'read' || H.kind === 'small') { const n = OUT[0].m; for (let i = 0; i < 3; i++) OUT[0].o[i] += n[3 + i] * (H.side || 0); } const m = OUT[1].m; // a page is held at its right edge
  m.fill(0); m[0] = m[4] = m[8] = 1; return OUT;
}
/** A place on the head in the frame of the body, for what is worn there: twelve numbers, three rows, for points of the rest pose. */
export const headOf = (d, at = 0) => R.loose(d, at).subarray(B.head * 12, B.head * 12 + 12); // good until the next call
export { mouth, MOUTH };
