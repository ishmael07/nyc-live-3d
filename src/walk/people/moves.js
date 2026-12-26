// What people do with their arms while they walk, stand or sit, and the table of all motions that the crowd is drawn from.
import * as R from './rig.js';
import * as C from './capture.js';

const { B, N, D, GRAB, blend, arms, grip, set, grab } = R, { sin, cos, max, min, abs, floor, PI } = Math, W = PI / 15, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)); // everything here repeats after 30 s, most of it sooner: see ROWS
/** Both arms by simple numbers: which one, how far the upper arm is raised, the elbow bent, the hand turned in. */
const lift = (P, a, b, c, d, e = d) => { for (const s of [1, -1]) if (s > 0 ? a : b) { const A = s > 0 ? B.armR : B.armL, F = s > 0 ? B.foreR : B.foreL; set(P, A, s * 8, -c, s * 6); set(P, F, 0, -d, s * e); } return P; };

/** An umbrella: the shaft stands in the right fist in front of the shoulder, the elbow close to the body, the hand almost still while the body goes up and down. */
export const SHAFT = [0.2, -0.17, 1.13];
export function umbrella(P, t = 0, gait = 0, ph = 0) { set(P, B.armR, -4, -18, 6); set(P, B.foreR, 0, -100, 4); set(P, B.handR, 0, -6, 0); P[N * 3 + 4] = 0.95; grab(P, -1, SHAFT[0] - 0.075 + 0.012 * gait * cos(ph * PI * 2), SHAFT[1] + 0.006 * sin(t * W * 7), SHAFT[2] + 0.012 * gait * cos(ph * PI * 4), 1); return P; }
/** A cigarette or a cup: down for a while, up to the mouth, a pause there, down again. */
export function smoke(P, t) {
  const c = (t % 10) / 10, up = c < 0.12 ? 0 : c < 0.24 ? (c - 0.12) / 0.12 : c < 0.36 ? 1 : c < 0.48 ? 1 - (c - 0.36) / 0.12 : 0, k = up * up * (3 - 2 * up), out = max(0, 1 - abs(c - 0.52) / 0.08); arms(P, -1, 5, 52, 6, -22); blend(P, B.armR, 2, -46, 14, k); blend(P, B.foreR, 0, -128, 34, k); blend(P, B.handR, -20, 8, 0, k); P[N * 3 + 4] = 0.42;
  P[B.neck * 3 + 1] -= out * 0.12; P[B.head * 3 + 1] -= out * 0.1; P[B.head * 3 + 2] += out * 0.35 - k * 0.06; blend(P, B.armL, -9, 9, 16, 0.9); blend(P, B.foreL, 0, -42, 0, 0.9); return P;
}
/** Hailing a cab: the right arm high, the hand open, now and then a wave, the eyes on the traffic. */
export function hail(P, t) { const w = max(0, sin(t * W * 4)) * sin(t * W * 34); set(P, B.armR, 16 + 5 * w, -142 + 5 * sin(t * W * 6), 0); set(P, B.foreR, 6 * w, -14 - 6 * w, 0); set(P, B.handR, 0, -8 + 10 * w, 0); P[N * 3 + 4] = 0.06; P[B.spine * 3] += 5 * D; P[B.chest * 3 + 1] -= 4 * D; P[B.head * 3 + 2] += (12 + 16 * sin(t * W * 2)) * D; return P; }
/** The guide of a group: one arm up with a small flag, the other explains. */
export function guide(P, t) { R.talk(P, t, 1); set(P, B.armR, 14, -128 + 3 * sin(t * W * 5), 0); set(P, B.foreR, 0, -26, 0); set(P, B.handR, 0, 0, 0); P[N * 3 + 4] = 0.95; const on = 0.6 + 0.4 * sin(t * W * 3); blend(P, B.armL, -16, -34 - 12 * sin(t * W * 9), -26 + 14 * sin(t * W * 4), on); blend(P, B.foreL, 0, -48 + 12 * sin(t * W * 13), -10, on); P[N * 3 + 3] = 0.1; P[B.head * 3 + 2] += 14 * sin(t * W * 2) * D; return P; }
/** Looking up at a tower, one hand over the eyes for a moment. */
export function gaze(P, t) { const k = ease(sin(t * W * 2) * 1.5), u = 0.75 + 0.25 * sin(t * W * 2 + 2); P[B.chest * 3 + 1] -= 7 * D * u; P[B.neck * 3 + 1] -= 14 * D * u; P[B.head * 3 + 1] -= 17 * D * u; P[B.head * 3 + 2] += 16 * sin(t * W * 4) * D; blend(P, B.armR, 14, -84, 20, k); blend(P, B.foreR, 0, -112, 46, k); blend(P, B.handR, 0, 8, 0, k); P[N * 3 + 4] += (0.05 - P[N * 3 + 4]) * k; return P; }
/** A guitar in front of the belly: the left hand on the neck changes chords, the right one strums. */
export function guitar(P, t) { const beat = sin(t * W * 60), c = sin(t * W * 6); set(P, B.armR, 16, 6, 24); set(P, B.foreR, 0, -86, 44); set(P, B.handR, -20, 14 + 18 * beat, 0); set(P, B.armL, -26, -26, 14); set(P, B.foreL, 0, -96, -14); set(P, B.handL, 24, 0, 0); grip(P, 0.7, 0.45); grab(P, -1, 0.2, -0.04, 1.02 + 0.035 * beat, 1); grab(P, 1, 0.19 + 0.02 * c, 0.42 + 0.04 * c, 1.2 + 0.015 * c, 1); P[B.neck * 3 + 1] += 6 * D; P[B.head * 3 + 1] += (4 + 4 * abs(sin(t * W * 30))) * D; P[B.head * 3 + 2] += 8 * D; P[B.chest * 3] += 1.6 * sin(t * W * 30) * D; return P; }
/** Both hands before the mouth, a warm breath into them, twice. u: 0 .. 1 of the time it takes. */
export function warm(P, u) { const b = max(0, sin(u * PI * 4)), r = sin(u * PI * 18) * (1 - b); set(P, B.armR, -4, -20, 55); set(P, B.foreR, 0, -110, 40); set(P, B.armL, 4, -20, -55); set(P, B.foreL, 0, -110, -40); grab(P, -1, 0.155, -0.035 + 0.006 * r, 1.45 + 0.012 * r, 1); grab(P, 1, 0.155, 0.035 - 0.006 * r, 1.45 - 0.012 * r, 1); grip(P, 0.5); P[B.neck * 3 + 1] += 7 * D; P[B.head * 3 + 1] += (6 + 4 * b) * D; P[B.chest * 3 + 1] += 2 * D; return P; }
/** Bent over a lock at the frame of a bicycle. */
export function lock(P, t) { const a = sin(t * W * 24), b = sin(t * W * 9); P[B.pelvis * 3 + 1] += 34 * D; P[B.spine * 3 + 1] += 22 * D; P[B.chest * 3 + 1] += 12 * D; P[B.neck * 3 + 1] -= 6 * D; P[N * 3 + 2] -= 0.17; P[N * 3] -= 0.12; grip(P, 0.6 + 0.2 * a, 0.6 - 0.2 * a); set(P, B.armR, 4, -58, 6); set(P, B.foreR, 0, -30, 10); set(P, B.armL, -4, -58, -6); set(P, B.foreL, 0, -30, -10); grab(P, -1, 0.42 + 0.02 * b, -0.07 + 0.015 * a, 0.62 + 0.02 * a, 1); grab(P, 1, 0.42, 0.09, 0.62 - 0.02 * b, 1); return P; }
/** Taking a picture of somebody: both hands hold the phone in front of the face. */
export const photo = (P) => { lift(P, 1, 1, 52, 84, 26); grab(P, -1, 0.3, -0.055, 1.47, 1); grab(P, 1, 0.3, 0.06, 1.46, 1); grip(P, 0.5, 0.6); P[B.neck * 3 + 1] += 3 * D; return P; };
/** Posing for it: an arm on the hip or a wave, chin up. */
export function pose(P, t) { const w = ease(sin(t * W * 3) * 1.8); set(P, B.armL, -34, 14, 20); set(P, B.foreL, 0, -78, -62); blend(P, B.armR, 24, -60, 10, w); blend(P, B.foreR, 6 * sin(t * W * 39), -112, 0, w); P[N * 3 + 4] += (0.05 - P[N * 3 + 4]) * w; P[B.head * 3 + 1] -= 3 * D; P[B.head * 3] += 5 * D; return P; }
/** Arms wrapped round the body or a folder: cold and wet without an umbrella. */
export function hunch(P) { set(P, B.armL, 8, -22, -14); set(P, B.foreL, 0, -98, -50); set(P, B.armR, -8, -20, 14); set(P, B.foreR, 0, -94, 46); grip(P, 0.6); P[B.chest * 3 + 1] += 7 * D; P[B.neck * 3 + 1] += 9 * D; P[B.head * 3 + 1] += 2 * D; return P; }
/** Short careful steps in the snow: the arms a little away from the body, the eyes on the ground. */
export const shuffle = (P) => { P[B.armL * 3] += 9 * D; P[B.armR * 3] -= 9 * D; P[B.foreL * 3 + 1] -= 16 * D; P[B.foreR * 3 + 1] -= 16 * D; P[B.chest * 3 + 1] += 4 * D; P[B.neck * 3 + 1] += 6 * D; P[B.head * 3 + 1] += 5 * D; return P; };
/** A paper cup carried in front of the body, and a shopping bag that hangs from a long arm and swings a little. */
export const CUP = [0.27, -0.19, 1.1], SHOP = [0.02, -0.255];
export const cup = (P, t = 0, gait = 0, ph = 0) => { set(P, B.armR, -2, -14, 4); set(P, B.foreR, 0, -88, 12); set(P, B.handR, 0, -4, 0); P[N * 3 + 4] = 0.66; grab(P, -1, CUP[0] - 0.08 + 0.014 * gait * cos(ph * PI * 2), CUP[1], CUP[2] + 0.008 * gait * cos(ph * PI * 4), 1); return P; };
export const shop = (P, t = 0, gait = 0, ph = 0) => { set(P, B.armR, 2, 0, 0); set(P, B.foreR, 0, -8, 0); set(P, B.handR, 0, 0, 0); P[N * 3 + 4] = 0.97; const g = R.use(); grab(P, -1, SHOP[0] - 0.005 + 0.05 * gait * cos(ph * PI * 2), SHOP[1], g.O[B.armR * 3 + 2] - (g.UP + g.FORE) * 0.985, 1); return P; };
/** Holding the rail under the ceiling of a bus, which runs along in front of the face. */
export const RAIL = [0.12, 1.96];
export const rail = (P) => { set(P, B.armR, 12, -150, 0); set(P, B.foreR, 0, -20, 0); P[N * 3 + 4] = 0.97; grab(P, -1, RAIL[0] - 0.02, -0.19, RAIL[1] - 0.075, 1); return P; };
/** Both hands on the handle of a stroller. */
export const push = (P) => { lift(P, 1, 1, 24, 34, 4); grip(P, 0.9); grab(P, -1, 0.31, -0.17, 1.03, 1); grab(P, 1, 0.31, 0.17, 1.03, 1); return P; };
export const leash = (P) => { lift(P, 1, 0, 12, 34, 2); grab(P, -1, 0.21, -0.23, 0.97, 1); P[N * 3 + 4] = 0.9; return P; };
/** The phone comes out of the pocket first. a: how far this has got, 0 .. 1. */
export function phone(P, t, gait, ph, a = 1) { const k = min(1, max(0, (a - 0.35) / 0.65)); if (k < 1) { blend(P, B.armR, 13, 8, -18, 1); blend(P, B.foreR, 0, -46, 0, 1); P[N * 3 + 4] = 0.55; P[B.head * 3 + 1] += 8 * D; } return R.phone(P, k * k * (3 - 2 * k)); }
/** A phone at the ear. */
export const call = (P) => { set(P, B.armR, 16, -34, 30); set(P, B.foreR, 0, -138, 34); set(P, B.handR, -8, 4, 0); R.shape(P, -1, 'phone'); grab(P, -1, 0.02, -0.165, 1.565, 1); P[B.head * 3] += 5 * D; return P; };

/** Arms by name, and which name every motion has. */
export const OVER = { phone, pocket: (P) => R.pockets(P), bag: (P) => R.bag(P), hold: (P) => R.hold(P), selfie: (P) => R.selfie(P), talk: (P, t) => R.talk(P, t), listen: (P, t) => R.listen(P, t), work: (P, t) => R.work(P, t), umbrella, smoke, hail, guide, gaze, guitar, lock, photo, pose, hunch, push, leash, rail, shuffle, cup, shop, call, sittalk: (P, t) => { P[B.head * 3 + 1] += 3 * D * sin(t * W * 23); return P; }, sitlisten: (P, t) => { P[B.head * 3 + 1] += 3 * D * max(0, sin(t * W * 17)) * max(0, sin(t * W * 3)); return P; }, cheer: (P, t) => { const u = 6 * sin(t * W * 31); set(P, B.armL, -18, -140 + u, 0); set(P, B.armR, 18, -140 - u, 0); set(P, B.foreL, 0, -38 - u, 0); set(P, B.foreR, 0, -38 + u, 0); grip(P, 0.7); return P; }, laugh: (P, t) => { P[B.chest * 3 + 1] += (3 + 2 * sin(t * W * 60)) * D; P[B.head * 3 + 1] -= 6 * D; return P; } };
export const ARMS = { talk: 'talk', listen: 'listen', work: 'work', text: 'phone', read: 'phone', sitread: 'phone', phone: 'phone', pocket: 'pocket', cold: 'pocket', bag: 'bag', hold: 'hold', selfie: 'selfie', umbrella: 'umbrella', shelter: 'umbrella', smoke: 'smoke', hail: 'hail', guide: 'guide', gaze: 'gaze', guitar: 'guitar', lock: 'lock', photo: 'photo', pose: 'pose', hurry: 'hunch', push: 'push', leash: 'leash', rail: 'rail', shuffle: 'shuffle', cup: 'cup', cupstand: 'cup', shop: 'shop', shopstand: 'shop', call: 'call', callstand: 'call', cheer: 'cheer', laugh: 'laugh', sittalk: 'sittalk', sitlisten: 'sitlisten' };

/** The table for people farther away: name, rows, how a row is made (p: 0 .. 1 of the cycle or of 30 s), and true if that writes finished bones. */
export const GAIT = 32, REST = 60, KINDS = [
  ['walk', GAIT, (p, P) => R.gait('walk', p, P)], ['stroll', GAIT, (p, P) => R.gait('walk', p, P, { sway: 1.45, arm: 2, wide: 0.7 })], ['text', GAIT, (p, P) => R.phone(R.gait('walk', p, P))], ['pocket', GAIT, (p, P) => R.pockets(R.gait('walk', p, P))], ['bag', GAIT, (p, P) => R.bag(R.gait('walk', p, P, { sway: 1.35 }))], ['run', GAIT, (p, P) => R.gait('run', p, P)],
  ['stand', REST, (p, P) => R.still(p * 30, P)], ['read', REST, (p, P) => R.phone(R.still(p * 30, P, { look: 2 }))], ['cold', REST, (p, P) => R.pockets(R.still(p * 30, P, { look: 24 }))], ['hold', REST, (p, P) => R.hold(R.still(p * 30, P, { lean: 0.5 }))], ['sit', REST, (p, P) => R.sit(p * 30, P)], ['talk', REST, (p, P) => R.talk(R.still(p * 30, P, { look: 3 }), p * 30)], ['listen', REST, (p, P) => R.listen(R.still(p * 30, P, { look: 3 }), p * 30)], ['work', REST, (p, P) => R.work(R.still(p * 30, P, { look: 0, lean: 0.4 }), p * 30)], ['sitread', REST, (p, P) => R.phone(R.sit(p * 30, P))],
  ['ride', GAIT, (p, P, d, at) => R.ride(p, P, d, at), true], ['foot', 1, (p, P, d, at) => R.ride(0.75, P, d, at, true), true], ['photo', REST, (p, P) => photo(R.still(p * 30, P, { look: 1, lean: 0.5 }))], ['push', GAIT, (p, P) => push(R.gait('walk', p, P))], ['leash', GAIT, (p, P) => leash(R.gait('walk', p, P))],
  ['umbrella', GAIT, (p, P) => umbrella(R.gait('walk', p, P), 0, 1, p)], ['shelter', REST, (p, P) => umbrella(R.still(p * 30, P), p * 30)], ['cup', GAIT, (p, P) => cup(R.gait('walk', p, P), 0, 1, p)], ['cupstand', REST, (p, P) => cup(R.still(p * 30, P))], ['shop', GAIT, (p, P) => shop(R.gait('walk', p, P), 0, 1, p)], ['shopstand', REST, (p, P) => shop(R.still(p * 30, P))], ['shuffle', GAIT, (p, P) => shuffle(R.gait('walk', p, P, { arm: 1, wide: 1.4 }))], ['hurry', GAIT, (p, P) => hunch(R.gait('walk', p, P, { arm: 0 }))], ['smoke', REST, (p, P) => smoke(R.still(p * 30, P, { look: 12 }), p * 30)], ['hail', REST, (p, P) => hail(R.still(p * 30, P, { look: 3, lean: 0.6 }), p * 30)], ['guide', REST, (p, P) => guide(R.still(p * 30, P, { look: 3 }), p * 30)], ['gaze', REST, (p, P) => gaze(R.still(p * 30, P, { look: 3 }), p * 30)], ['guitar', REST, (p, P) => guitar(R.still(p * 30, P, { look: 3, lean: 0.6 }), p * 30)], ['lock', REST, (p, P) => lock(R.still(p * 30, P, { look: 0, lean: 0.2 }), p * 30)], ['pose', REST, (p, P) => pose(R.still(p * 30, P, { look: 2 }), p * 30)], ['rail', REST, (p, P) => rail(R.still(p * 30, P, { lean: 0.5 }))], ['call', GAIT, (p, P) => call(R.gait('walk', p, P))], ['callstand', REST, (p, P) => call(R.still(p * 30, P, { look: 14 }))],
], HAS_PHONE = { text: 1, read: 1, sitread: 1, photo: 1, call: 1, callstand: 1 };
/** What looks like something else from ten metres away and needs no rows of its own: at the kerb, and two on a bench who talk. */
export const SAME = { wait: 'stand', sittalk: 'sit', sitlisten: 'sit', scold: 'talk', folded: 'stand', akimbo: 'stand', clap: 'stand', cheer: 'stand' };
/** The motions by name: at (first row), n (rows), sit; the number of rows in all. */
export function table() { const T = {}; let at = 0; for (const [k, n] of KINDS) { T[k] = { at, n, sit: k.startsWith('sit') }; at += n; } for (const k in SAME) T[k] = T[SAME[k]]; return { T, rows: at }; }
/** Row i of one of the KINDS for one body ('m' or 'f'), whole, into out from number at on. The table of the women stands behind that of the men: T[k].at + rows. */
export function row(kind, i, P, out, at, build) { const [, n, f, whole] = kind; R.use(build); if (whole) f(i / n, P, out, at); else { f(i / n, P); R.solve(P, out, at, true, build); } }
/** A table that does not know a motion yet draws the nearest thing to it; people close by are worked out by their name in any case. */
const LIKE = { umbrella: 'text', shelter: 'read', hurry: 'pocket', shuffle: 'walk', cup: 'text', cupstand: 'read', shop: 'bag', shopstand: 'stand', smoke: 'stand', hail: 'stand', guide: 'talk', gaze: 'stand', guitar: 'work', lock: 'work', pose: 'stand', rail: 'hold', call: 'text', callstand: 'read' };
export function complete(T) { for (const k in LIKE) T[k] ||= T[LIKE[k]]; return T; }
/** Both hands on a steering wheel. Where it is, seen from the hips of the driver (metres ahead, above his feet), and how far it is turned: set by whoever drives (play/drive.js). The hands go along with it and grip again. */
export const WHEEL = { x: 0.43, z: 0.8, r: 0.185, tilt: 0.42, turn: 0 };
export function wheel(P) { const W2 = WHEEL, a = max(-0.95, min(0.95, W2.turn * 0.75)); lift(P, 1, 1, 46, 58, 14); for (const s of [1, -1]) { const q = s * 0.95 + a, y = sin(q) * W2.r, u = cos(q) * W2.r; grab(P, s, W2.x - 0.045 + sin(W2.tilt) * u, y, W2.z + cos(W2.tilt) * u - 0.03, 1); } grip(P, 0.92); P[B.head * 3 + 2] += a * 0.16; P[B.chest * 3 + 2] += a * 0.05; return P; }
OVER.wheel = wheel; ARMS.wheel = 'wheel';
/** The guide's flag alone, for somebody whose other hand explains by itself. */
OVER.flag = (P, t) => { set(P, B.armR, 14, -128 + 3 * sin(t * W * 5), 0); set(P, B.foreR, 0, -26, 0); set(P, B.handR, 0, 0, 0); P[N * 3 + 4] = 0.95; return P; };

const X0 = R.pose(), X1 = R.pose(), TX = R.turns(), SHARE = new Float32Array(13);
/** Lays one of the poses above over the turns T and the angles P, w: how much of it. What such a pose sets is taken over and what it adds is added: which of the two it is shows when it is asked twice, with an empty pose and with one full of ones. */
export function lay(f, T, P, w) {
  X0.fill(0); X1.fill(1); f(X0); f(X1); for (let i = N * 3; i < N * 3 + 3; i++) P[i] += w * (X0[i] + (X1[i] - X0[i] - 1) * P[i]); for (let i = GRAB; i < R.HAND; i++) P[i] += w * (X0[i] + (X1[i] - X0[i] - 1) * P[i]);
  for (let b = 0; b < 11; b++) { const i = b * 3, k = SHARE[b] = clamp(1 - (X1[i] - X0[i] + X1[i + 1] - X0[i + 1] + X1[i + 2] - X0[i + 2]) / 3, 0, 1); if (k < 0.02) { for (let j = i; j < i + 3; j++) { P[j] += X0[j] * w; X0[j] = 0; } } else { for (let j = i; j < i + 3; j++) X0[j] /= k; if (b < B.armL) R.toward1(T, b, X0[i], X0[i + 1], X0[i + 2], k * w); } }
  for (let h = 0; h < 2; h++) { const g = N * 3 + 3 + h, k = clamp(1 - X1[g] + X0[g], 0, 1); SHARE[11 + h] = k; if (k < 0.02) { P[g] += X0[g] * w; X0[g] = 0; } else { X0[g] /= k; for (let j = 0; j < 5; j++) X0[R.HAND + h * 5 + j] /= k; } }
  R.toTurns(X0, TX); for (let h = 0; h < 2; h++) { const a = h ? B.armR : B.armL, c = B.clavL + h, g = h ? B.fingR : B.fingL; for (let j = 0; j < 3; j++) R.toward(T, TX, SHARE[a + j] * w, a + j, a + j + 1); R.toward(T, TX, SHARE[a] * w, c, c + 1); R.toward(T, TX, SHARE[11 + h] * w, g, g + 15); }
}

// ---------------------------------------------------------------- the table for both bodies, from the recordings
/** What the rows of a motion are made of. way: how somebody walks (WALKS in capture.js) and how fast, one variant each; clip: names in the library, one variant each, and where to begin (seconds, for the man and for the woman): they all start and end in the same pose, so that whoever comes to the end of one can go on
 *  with any other. s: seconds, n: rows (fast hands need more of them), arms: what is laid over it (OVER or LAYERS), few: variants on a phone, left: recorded with the thing in the left hand, the first variant is mirrored, big: how much the hips swing. What is not here is worked out as in KINDS. */
const ROWS = {
  walk: { way: ['easy 1.35', 'calm 1.2', 'brisk 1.5', 'cool 1.25'], few: 2 }, stroll: { way: ['easy 1.25', 'cool 1.15'], big: 1.25 }, text: { way: ['calm 1.15', 'easy 1.25'], arms: 'phone' }, pocket: { way: ['cool 1.3', 'easy 1.35'], arms: 'pocket' }, bag: { way: ['easy 1.3', 'brisk 1.45'], arms: 'bag' }, run: { way: ['run 2.75', 'hard 3.2'] },
  push: { way: ['calm 1.1'], arms: 'push' }, leash: { way: ['easy 1.1'], arms: 'leash' }, umbrella: { way: ['easy 1.4', 'calm 1.25'], arms: 'umbrella', left: 1, few: 1 }, cup: { way: ['easy 1.3'], arms: 'cup' }, shop: { way: ['easy 1.25'], arms: 'shop' }, shuffle: { way: ['calm 1'], arms: 'shuffle' }, hurry: { way: ['brisk 1.6'], arms: 'hurry' },
  stand: { clip: ['idle_neutral_01 0 3.5', 'idle_neutral_05 10.9 20.7', 'idle_neutral_03 18.2 3.5'], s: 12, n: 48, few: 2 }, read: { clip: ['cell_phone_textmessage'], s: 14, n: 48 }, cold: { clip: ['idle_neutral_04 24.7 18.3'], arms: 'pocket', s: 12, n: 44 }, hold: { clip: ['idle_neutral_03 18.2 3.5'], arms: 'hold', s: 10, n: 32 },
  sit: { clip: ['sit_chair_idle_neutral_01 2.1 1.4', 'sit_chair_idle_relaxed_01 22.4 2.1'], s: 14, n: 56, few: 1 }, talk: { clip: ['gestic_talk_neutral_01 21.4 1.6', 'gestic_talk_relaxed_02 15.6 7', 'gestic_talk_neutral_04 40.1 21.1'], s: 9, n: 64, few: 2 }, listen: { clip: ['gestic_listen_neutral_01 0.2 2.5', 'gestic_listen_relaxed_01 24.3 0'], s: 11, n: 52 },
  work: { clip: ['idle_neutral_02'], arms: 'work', s: 30, n: 90 }, sitread: { clip: ['sit_chair_idle_neutral_01 2.1 1.4'], arms: 'phone', s: 14, n: 48 }, photo: { clip: ['take_picture'], s: 5, n: 20 }, shelter: { clip: ['umbrella_idle_01 3.6 14.2', 'umbrella_idle_01 3.6 14.2'], left: 1, few: 1, s: 12, n: 36 }, cupstand: { clip: ['drink_drinking 0 0.9'], s: 11, n: 56 }, shopstand: { clip: ['hold_bag_idle 2.1 2.1'], s: 11, n: 44 },
  smoke: { clip: ['idle_neutral_05 10.9 20.7'], arms: 'smoke', s: 10, n: 60 }, hail: { clip: ['idle_neutral_03'], arms: 'hail', s: 15, n: 60 }, guide: { clip: ['gestic_presentation_left_02 15.2 24.9'], arms: 'flag', s: 12, n: 96 }, gaze: { clip: ['idle_neutral_02'], arms: 'gaze', s: 15, n: 60 }, guitar: { clip: ['idle_neutral_02'], arms: 'guitar', s: 5, n: 60 }, lock: { clip: ['idle_neutral_02'], arms: 'lock', s: 10, n: 48 }, pose: { clip: ['idle_neutral_03'], arms: 'pose', s: 10, n: 60 }, rail: { clip: ['idle_neutral_03 18.2 3.5'], arms: 'rail', s: 10, n: 32 }, call: { way: ['easy 1.3'], arms: 'call' }, callstand: { clip: ['cell_phone_listen_01|cell_phone_talk_01'], s: 9, n: 48 },
};
/** The fist and how it is turned: a point in the middle of it, one 10 cm further on the side of the thumb and one along the fingers, for the left and the right hand of both bodies; and the same for a phone at the right ear, whose lower end is near the mouth. */
const FIST = {}; for (const b of ['m', 'f']) FIST[b] = [1, -1].map((s) => { const j = R.BODY[b].JOINT[s > 0 ? B.handL : B.handR], c = cos(R.ARM), q = sin(R.ARM), at = (x, d) => [j[0] + x, j[1] + s * (q * d - c * 0.024), j[2] - c * d - q * 0.024]; return [at(0, 0.076), at(0.1, 0.076), at(0, 0.176)]; }).concat([[[0, 0, 0], [-0.0827, -0.0165, 0.0537], [0.0544, 0, 0.0838]].map((v) => v.map((x, i) => R.BODY[b].JOINT[B.head][i] + [0.046, b === 'm' ? -0.093 : -0.089, 0.053][i] + x))]);
const V0 = [0, 0, 0], V1 = [0, 0, 0];
const P0 = R.pose(), P1 = R.pose(), T0 = R.turns(), T1 = R.turns(), HX = N * 3, HZ = HX + 2, much = new Float32Array(N).fill(1);
/** What the arms do besides, laid over T and P: t seconds (or the share of a step), walking: 1 or 0. */
function dress(arms, build, t, walking, ph, T, P, flip) {
  const L = C.LAYERS[arms]; if (L) { const c = C.clip(C.ROLES[L.role].main[0], build); if (c) { const [a, b] = c.hold || [0, 1], l = (b - a) * c.T, x = walking ? 0.5 * l : t % (2 * l), u = a + (x > l ? 2 * l - x : x) / c.T; C.one(c, u, T1, P1, null, flip); const w = flip && L.m ? L.m : L.w; for (let b = 1; b < N; b++) if (w[b]) R.toward(T, T1, w[b], b, b + 1); return; } }
  const f = OVER[ARMS[arms] || arms]; if (f) lay((X) => f(X, t, walking, ph, 1), T, P, 1);
}
/** The faces of the crowd: how far up the eyes look, the smile, and how much of the time somebody talks; from ten metres away a mouth that opens and shuts is enough. */
const FACES = { text: [-0.28], read: [-0.28], sitread: [-0.28], work: [-0.22], lock: [-0.24], guitar: [-0.14, 0.16], gaze: [0.12, 0.12], talk: [0, 0.2, 1], listen: [0, 0.2], call: [-0.05, 0.05, 0.6], callstand: [-0.05, 0.05, 0.6], guide: [0, 0.3, 0.9], pose: [0, 0.75], photo: [0, 0.15], stroll: [0, 0.08], shuffle: [-0.18] };
function face(out, m, kind, i) { const [up = 0, glad = 0, talk = 0] = FACES[kind] || [], some = (k) => { const x = sin(k) * 43758.5453; return x - floor(x); }; out[m + 2] = up; out[m + 3] = glad; if (some((i >> 3) * 7.13 + 2) < talk) { out[m + 4] = 10; out[m + 5] = 0.5 * some(i * 12.9898); out[m + 6] = 13; out[m + 7] = 0.35 * some(i * 78.233); } }
/** The recording a variant is made of: 'name' or 'the man's|the woman's', then the seconds where it begins, for him and for her. */
const source = (text, build) => { const [name, m, f] = text.split(' '), [a, b] = name.split('|'); return [build === 'f' && b ? b : a, +(build === 'm' ? m : f) || 0]; };
/** One lot of rows: a motion in one variant for one body. from(): the recordings it needs, or null. */
class Lot {
  constructor(T, kind, build, v, n) { this.kind = kind; this.T = T; this.build = build; this.v = v; this.n = n; this.at = 0; this.i = 0; this.done = false; this.real = false; this.wanted = false; this.s = 30; this.S = R.stride(kind[0] === 'run' ? 'run' : 'walk'); this.steps = null; this.c = null; this.K = null; }
  /** True if its recordings are here now and it was not made of them before: it begins anew. */
  found() {
    const q = ROWS[this.kind[0]], { build, v } = this; if (this.real || !q) return false; if (q.way) { if (!C.walks(build, q.way[v].split(' ')[0])) return false; } else if (!C.clip(source(q.clip[v], build)[0], build) || !C.clip(source(q.clip[0], build)[0], build)) return false;
    if (C.LAYERS[q.arms] && !C.clip(C.ROLES[C.LAYERS[q.arms].role].main[0], build)) return false; this.q = q; this.i = 0; return (this.real = true);
  }
  /** Unpacks them, just before the first row is made: that takes a few milliseconds. */
  begin() {
    const { q, build, v } = this; if (q.way) { const [way, speed] = q.way[v].split(' '); this.steps = C.createSteps(build, way); this.steps.pick(+speed); this.S = this.steps.S; return; }
    const [name, from] = source(q.clip[v], build), c = (this.c = C.clip(name, build)), [a, b] = c.hold || [0, 1], l = (b - a) * c.T; this.K = C.clip(source(q.clip[0], build)[0], build); this.s = q.s; this.n0 = 0; this.a = a; /* a recording that is too short is played several times, a long one is cut */
    if (q.s > l * 1.02) { this.n0 = max(1, floor(q.s / l + 0.5)); this.l = l; if (l > q.s * 0.55 && !q.arms) { this.n0 = 1; this.s = l; } } else this.a = a + clamp(from, 0, l - q.s) / c.T;
  }
  /** Row i, into out. */
  row(out, base) {
    const { kind, build, n, i, q } = this, at = (base + this.at + i) * R.ROW, p = i / n; this.i++; if (!this.real) { row(kind, (i * kind[1]) / n, P0, out, at, build); return; } if (!i) this.begin(); P0.fill(0);
    if (this.steps) { const g = this.steps, ph = C.phase(p, g.half); much[B.pelvis] = q.big || 1; g.pose(ph, g.S, T0, P0, much); if (q.arms) dress(q.arms, build, 0, 1, ph, T0, P0, q.left && !this.v); }
    else {
      const { c, s, a, K } = this, flip = q.left && !this.v, t = p * s, sits = kind[0].startsWith('sit'); let low = 0; if (sits) { R.use(build); R.sit(0, P1); low = P1[HZ]; } C.one(c, a + (this.n0 ? (p * this.n0 % 1) * this.l : t) / c.T, T0, P0, null, flip); const k = this.n0 && !c.hold ? 0 : 1 - ease(min(t, s - t) / 1.1); if (k > 0) { C.one(K, K.hold ? K.hold[0] : 0, T1, P1, null, flip); R.toward(T0, T1, k); for (let j = HX; j < GRAB; j++) if (j < HX + 3 || j >= R.FEET) P0[j] += (P1[j] - P0[j]) * k; } // both ends are the pose all of them begin with
      if (sits) P0[HZ] += low - (this.up ??= c.height()); if (q.arms) dress(q.arms, build, t, 0, 0, T0, P0);
    } R.solve(P0, out, at, true, build, T0);
  }
}
/**
 * The poses for everybody who is not worked out anew in every frame, for both bodies. low: less of everything, for phones; live: how many rows at the end are kept free for those who are. A row is made when somebody needs it, the rest little by little; first as computed, and
 * once more when the recordings have arrived.
 * -> T: { name: { at, n, sit, s: seconds, gait } }, rows: the first of the free rows, data: all rows; step(ms): goes on making rows, true if any are new: `fresh` says which ([first, how many], empty it); place(p, dt): moves p.ph on and says in p.ra, p.rb and p.rf which two rows to draw somebody with
 * and how far he is between them. p: { move, ph, speed, h, r, female (or build), way (see manner in capture.js), table: true if somebody else sets ph }. hand(p, 1 left or -1 right, o): where the hand is of somebody who has his rows
 * (p.ra, p.rb, p.rf): o.x, y, z the middle of the fist seen from his feet, for a body of 1.78 m; o.tx, ty, tz the way a stick in it points on the side of the thumb; o.fx, fy, fz the way his fingers point. 0 instead of
 * 1 or -1: a phone at his right ear, the long way and the short way of it.
 */
export function createPoses({ low = false, live = low ? 5 : 16 } = {}) {
  C.load(); C.grips.both = !low; const T = {}, lots = [], LOTS = { m: {}, f: {} }; let rows = 0, have = 0, next = 0, quick = null, last = 0;
  for (const [i, build] of ['m', 'f'].entries()) for (const kind of KINDS) {
    const [k, n0, , whole] = kind, q = ROWS[k], gait = n0 === GAIT, n = n0 === 1 ? 1 : gait ? (low ? 20 : GAIT) : low ? min(q?.n || 30, k === 'talk' ? 40 : 26) : q?.n || n0, many = q ? min((q.way || q.clip).length, low ? q.few || 1 : 9) : 1, L = (LOTS[build][k] = []); if (!i) T[k] = { at: rows, n, sit: k.startsWith('sit'), s: 30, gait, many };
    for (let v = 0; v < many; v++) { const l = new Lot(T[k], kind, build, v, n); l.at = rows; rows += n; L.push(l); lots.push(l); } void whole;
  } for (const k in SAME) { T[k] = T[SAME[k]]; LOTS.m[k] = LOTS.m[SAME[k]]; LOTS.f[k] = LOTS.f[SAME[k]]; }
  lots.sort((a, b) => a.v - b.v); const data = new Float32Array((rows + live) * R.ROW), fresh = [], add = (l, i, n) => { const o = fresh[fresh.length - 1]; if (o && o[0] + o[1] === l.at + i) o[1] += n; else fresh.push([l.at + i, n]); }, one = (l) => { const i = l.i; l.row(data, 0); face(data, (l.at + i) * R.ROW + R.FACE, l.kind[0], i); add(l, i, 1); if (l.i >= l.n) l.done = true; };
  for (const b of ['m', 'f']) for (const k of ['stand', 'sit']) one(LOTS[b][k][0]); // something to draw from the first moment on
  const todo = (l) => l.i < l.n, me = {
    T, rows, data, fresh, get left() { let n = 0; for (const l of lots) n += l.n - l.i; return n; },
    step(ms = 2) {
      if (have !== C.recorded.have) { have = C.recorded.have; for (const l of lots) l.found(); next = 0; } const now = performance.now(), end = now + ms; let some = false; C.tidy(last ? min(1, (now - last) / 1000) : 0); last = now;
      do { if (!quick || !todo(quick)) { quick = null; for (const l of lots) if (l.wanted && todo(l)) { quick = l; break; } if (!quick) { while (next < lots.length && !todo(lots[next])) next++; if (next >= lots.length) return some; quick = lots[next]; } } one(quick); some = true; } while (performance.now() < end); return some;
    },
    place(p, dt) {
      const b = p.build || (p.female ? 'f' : 'm'), t = T[p.move] || T.stand, L = LOTS[b][T[p.move] ? p.move : 'stand']; let v = 0; if (t.many > 1) { if (t.gait) { const w = ROWS[p.move].way, y = (p.way ||= C.manner((p.r || 0) * 6, p.age)); v = floor((p.r || 0) * 97) % t.many; for (let i = 0; i < t.many; i++) if (w[i].startsWith(y)) { v = i; break; } } else v = p.var < t.many ? p.var : (p.var = floor((p.r || 0) * 97) % t.many); }
      if (t.many > 1 && ROWS[p.move]?.left) v = C.holds(p.move, (p.r || 0) * 6) < 0 ? 0 : 1; let l = L[v]; if (!l.done) { l.wanted = true; if (L[0].done) l = L[0]; }
      if (!p.table) { p.ph = (p.ph || 0) + (t.gait ? ((p.speed || 0) * dt) / (l.S * (p.h || 1)) : (dt * (0.92 + 0.16 * (p.r || 0))) / l.s); if (p.ph >= 1 || p.ph < 0) { p.ph -= floor(p.ph); if (!t.gait) { p.var = floor(((p.r || 0) * 31 + (p.turns = (p.turns || 0) + 1) * 0.618) * t.many) % t.many; if (L[p.var]?.done) l = L[p.var]; } } }
      if (!l.done) { const q = LOTS[b][t.sit ? 'sit' : 'stand'][0]; p.ra = p.rb = l.i > 0 && !t.gait ? l.at : q.at; p.rf = 0; return p; }
      const x = p.ph * l.n, i = floor(x) % l.n; p.ra = l.at + i; p.rb = l.at + ((i + 1) % l.n); p.rf = x - floor(x); return p;
    },
    stride(k, build, v = 0) { const l = LOTS[build][k][v]; if (!l.done) l.wanted = true; return l.S; },
    hand(p, side, o) {
      const b = p.build || (p.female ? 'f' : 'm'), k = side > 0 ? B.handL : side ? B.handR : B.head, f = FIST[b][side > 0 ? 0 : side ? 1 : 2], w = p.rf || 0; for (let i = 0; i < 3; i++) { R.spot(data, k, f[i], p.ra * R.ROW, b, V0); if (w > 0) { R.spot(data, k, f[i], p.rb * R.ROW, b, V1); for (let j = 0; j < 3; j++) V0[j] += (V1[j] - V0[j]) * w; } if (!i) { o.x = V0[0]; o.y = V0[1]; o.z = V0[2]; } else if (i < 2) { o.tx = (V0[0] - o.x) * 10; o.ty = (V0[1] - o.y) * 10; o.tz = (V0[2] - o.z) * 10; } else { o.fx = (V0[0] - o.x) * 10; o.fy = (V0[1] - o.y) * 10; o.fz = (V0[2] - o.z) * 10; } } return o;
    },
  }; return me;
}
