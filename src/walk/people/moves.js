// What people do with their arms while they walk, stand or sit, and the table of all motions that the crowd is drawn from.
import * as R from './rig.js';

const { B, N, D, blend, arms, grip, set, grab } = R, { sin, cos, max, min, abs, PI } = Math, W = PI / 15; // everything here repeats after 30 s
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
export function gaze(P, t) { const k = min(1, max(0, sin(t * W * 2) * 3)), u = 0.75 + 0.25 * sin(t * W * 1); P[B.chest * 3 + 1] -= 7 * D * u; P[B.neck * 3 + 1] -= 14 * D * u; P[B.head * 3 + 1] -= 17 * D * u; P[B.head * 3 + 2] += 16 * sin(t * W * 3) * D; blend(P, B.armR, 14, -84, 20, k); blend(P, B.foreR, 0, -112, 46, k); blend(P, B.handR, 0, 8, 0, k); P[N * 3 + 4] += (0.05 - P[N * 3 + 4]) * k; return P; }
/** A guitar in front of the belly: the left hand on the neck changes chords, the right one strums. */
export function guitar(P, t) { const beat = sin(t * W * 58), c = sin(t * W * 6); set(P, B.armR, 16, 6, 24); set(P, B.foreR, 0, -86, 44); set(P, B.handR, -20, 14 + 18 * beat, 0); set(P, B.armL, -26, -26, 14); set(P, B.foreL, 0, -96, -14); set(P, B.handL, 24, 0, 0); grip(P, 0.7, 0.45); grab(P, -1, 0.2, -0.04, 1.02 + 0.035 * beat, 1); grab(P, 1, 0.19 + 0.02 * c, 0.42 + 0.04 * c, 1.2 + 0.015 * c, 1); P[B.neck * 3 + 1] += 6 * D; P[B.head * 3 + 1] += (4 + 4 * abs(sin(t * W * 29))) * D; P[B.head * 3 + 2] += 8 * D; P[B.chest * 3] += 1.6 * sin(t * W * 14.5 * 2) * D; return P; }
/** Bent over a lock at the frame of a bicycle. */
export function lock(P, t) { const a = sin(t * W * 23), b = sin(t * W * 9); P[B.pelvis * 3 + 1] += 34 * D; P[B.spine * 3 + 1] += 22 * D; P[B.chest * 3 + 1] += 12 * D; P[B.neck * 3 + 1] -= 6 * D; P[N * 3 + 2] -= 0.17; P[N * 3] -= 0.12; grip(P, 0.6 + 0.2 * a, 0.6 - 0.2 * a); set(P, B.armR, 4, -58, 6); set(P, B.foreR, 0, -30, 10); set(P, B.armL, -4, -58, -6); set(P, B.foreL, 0, -30, -10); grab(P, -1, 0.42 + 0.02 * b, -0.07 + 0.015 * a, 0.62 + 0.02 * a, 1); grab(P, 1, 0.42, 0.09, 0.62 - 0.02 * b, 1); return P; }
/** Taking a picture of somebody: both hands hold the phone in front of the face. */
export const photo = (P) => { lift(P, 1, 1, 52, 84, 26); grab(P, -1, 0.3, -0.055, 1.47, 1); grab(P, 1, 0.3, 0.06, 1.46, 1); grip(P, 0.5, 0.6); P[B.neck * 3 + 1] += 3 * D; return P; };
/** Posing for it: an arm on the hip or a wave, chin up. */
export function pose(P, t) { const w = max(0, min(1, sin(t * W * 3) * 4)); set(P, B.armL, -34, 14, 20); set(P, B.foreL, 0, -78, -62); blend(P, B.armR, 24, -60, 10, w); blend(P, B.foreR, 6 * sin(t * W * 40), -112, 0, w); P[N * 3 + 4] += (0.05 - P[N * 3 + 4]) * w; P[B.head * 3 + 1] -= 3 * D; P[B.head * 3] += 5 * D; return P; }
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

/** Arms by name, and which name every motion has. */
export const OVER = { phone, pocket: (P) => R.pockets(P), bag: (P) => R.bag(P), hold: (P) => R.hold(P), selfie: (P) => R.selfie(P), talk: (P, t) => R.talk(P, t), listen: (P, t) => R.listen(P, t), work: (P, t) => R.work(P, t), umbrella, smoke, hail, guide, gaze, guitar, lock, photo, pose, hunch, push, leash, rail, shuffle, cup, shop };
export const ARMS = { talk: 'talk', listen: 'listen', work: 'work', text: 'phone', read: 'phone', sitread: 'phone', phone: 'phone', pocket: 'pocket', cold: 'pocket', bag: 'bag', hold: 'hold', selfie: 'selfie', umbrella: 'umbrella', shelter: 'umbrella', smoke: 'smoke', hail: 'hail', guide: 'guide', gaze: 'gaze', guitar: 'guitar', lock: 'lock', photo: 'photo', pose: 'pose', hurry: 'hunch', push: 'push', leash: 'leash', rail: 'rail', shuffle: 'shuffle', cup: 'cup', cupstand: 'cup', shop: 'shop', shopstand: 'shop' };

/** The table for people farther away: name, rows, how a row is made (p: 0 .. 1 of the cycle or of 30 s), and true if that writes finished bones. */
export const GAIT = 32, REST = 60, KINDS = [
  ['walk', GAIT, (p, P) => R.gait('walk', p, P)], ['stroll', GAIT, (p, P) => R.gait('walk', p, P, { sway: 1.45, arm: 2, wide: 0.7 })], ['text', GAIT, (p, P) => R.phone(R.gait('walk', p, P))], ['pocket', GAIT, (p, P) => R.pockets(R.gait('walk', p, P))], ['bag', GAIT, (p, P) => R.bag(R.gait('walk', p, P, { sway: 1.35 }))], ['run', GAIT, (p, P) => R.gait('run', p, P)],
  ['stand', REST, (p, P) => R.still(p * 30, P)], ['read', REST, (p, P) => R.phone(R.still(p * 30, P, { look: 2 }))], ['cold', REST, (p, P) => R.pockets(R.still(p * 30, P, { look: 24 }))], ['hold', REST, (p, P) => R.hold(R.still(p * 30, P, { lean: 0.5 }))], ['sit', REST, (p, P) => R.sit(p * 30, P)], ['talk', REST, (p, P) => R.talk(R.still(p * 30, P, { look: 3 }), p * 30)], ['listen', REST, (p, P) => R.listen(R.still(p * 30, P, { look: 3 }), p * 30)], ['work', REST, (p, P) => R.work(R.still(p * 30, P, { look: 0, lean: 0.4 }), p * 30)], ['sitread', REST, (p, P) => R.phone(R.sit(p * 30, P))],
  ['ride', GAIT, (p, P, d, at) => R.ride(p, P, d, at), true], ['foot', 1, (p, P, d, at) => R.ride(0.75, P, d, at, true), true], ['photo', REST, (p, P) => photo(R.still(p * 30, P, { look: 1, lean: 0.5 }))], ['push', GAIT, (p, P) => push(R.gait('walk', p, P))], ['leash', GAIT, (p, P) => leash(R.gait('walk', p, P))],
  ['umbrella', GAIT, (p, P) => umbrella(R.gait('walk', p, P), 0, 1, p)], ['shelter', REST, (p, P) => umbrella(R.still(p * 30, P), p * 30)], ['cup', GAIT, (p, P) => cup(R.gait('walk', p, P), 0, 1, p)], ['cupstand', REST, (p, P) => cup(R.still(p * 30, P))], ['shop', GAIT, (p, P) => shop(R.gait('walk', p, P), 0, 1, p)], ['shopstand', REST, (p, P) => shop(R.still(p * 30, P))], ['shuffle', GAIT, (p, P) => shuffle(R.gait('walk', p, P, { arm: 1, wide: 1.4 }))], ['hurry', GAIT, (p, P) => hunch(R.gait('walk', p, P, { arm: 0 }))], ['smoke', REST, (p, P) => smoke(R.still(p * 30, P, { look: 12 }), p * 30)], ['hail', REST, (p, P) => hail(R.still(p * 30, P, { look: 3, lean: 0.6 }), p * 30)], ['guide', REST, (p, P) => guide(R.still(p * 30, P, { look: 3 }), p * 30)], ['gaze', REST, (p, P) => gaze(R.still(p * 30, P, { look: 3 }), p * 30)], ['guitar', REST, (p, P) => guitar(R.still(p * 30, P, { look: 3, lean: 0.6 }), p * 30)], ['lock', REST, (p, P) => lock(R.still(p * 30, P, { look: 0, lean: 0.2 }), p * 30)], ['pose', REST, (p, P) => pose(R.still(p * 30, P, { look: 2 }), p * 30)], ['rail', REST, (p, P) => rail(R.still(p * 30, P, { lean: 0.5 }))],
], HAS_PHONE = { text: 1, read: 1, sitread: 1, photo: 1 };
/** The motions by name: at (first row), n (rows), sit; the number of rows in all. */
export function table() { const T = {}; let at = 0; for (const [k, n] of KINDS) { T[k] = { at, n, sit: k.startsWith('sit') }; at += n; } return { T, rows: at }; }
/** Row i of one of the KINDS for one body ('m' or 'f'), whole, into out from number at on. The table of the women stands behind that of the men: T[k].at + rows. */
export function row(kind, i, P, out, at, build) { const [, n, f, whole] = kind; R.use(build); if (whole) f(i / n, P, out, at); else { f(i / n, P); R.solve(P, out, at, true, build); } }
/** A table that does not know a motion yet draws the nearest thing to it; people close by are worked out by their name in any case. */
const LIKE = { umbrella: 'text', shelter: 'read', hurry: 'pocket', shuffle: 'walk', cup: 'text', cupstand: 'read', shop: 'bag', shopstand: 'stand', smoke: 'stand', hail: 'stand', guide: 'talk', gaze: 'stand', guitar: 'work', lock: 'work', pose: 'stand', rail: 'hold' };
export function complete(T) { for (const k in LIKE) T[k] ||= T[LIKE[k]]; return T; }
/** Both hands on a steering wheel. Where it is, seen from the hips of the driver (metres ahead, above his feet), and how far it is turned: set by whoever drives (play/drive.js). The hands go along with it and grip again. */
export const WHEEL = { x: 0.43, z: 0.8, r: 0.185, tilt: 0.42, turn: 0 };
export function wheel(P) { const W2 = WHEEL, a = max(-0.95, min(0.95, W2.turn * 0.75)); lift(P, 1, 1, 46, 58, 14); for (const s of [1, -1]) { const q = s * 0.95 + a, y = sin(q) * W2.r, u = cos(q) * W2.r; grab(P, s, W2.x - 0.045 + sin(W2.tilt) * u, y, W2.z + cos(W2.tilt) * u - 0.03, 1); } grip(P, 0.92); P[B.head * 3 + 2] += a * 0.16; P[B.chest * 3 + 2] += a * 0.05; return P; }
OVER.wheel = wheel; ARMS.wheel = 'wheel';
