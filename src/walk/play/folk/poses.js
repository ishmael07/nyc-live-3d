// What people do with their arms, backs and heads when they talk, film, fight, are afraid or hurt. The motion engine (src/walk/people/motion.js) knows every one of these by its name, like its own.
// Whoever is worked out right now stands in `who`: seconds since the pose began, how strong it is, and at what angle something is that he points to.
import * as R from '../../people/rig.js';
import { OVER, ARMS } from '../../people/moves.js';

const { B, N, D, set, blend, grab, grip } = R, { sin, cos, max, min, abs, exp, PI } = Math, W = PI / 15, HZ = N * 3 + 2, HX = N * 3, HY = N * 3 + 1, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), bell = (t, a, b, c) => (t < a ? 0 : t < b ? (t - a) / (b - a) : t < c ? 1 - (t - b) / (c - b) : 0), soft = (k) => k * k * (3 - 2 * k);
export const who = { t: 0, k: 1, a: 0, s: 1 };
const nod = (P, a, b = 0, c = 0) => { P[B.neck * 3 + 1] += a * 0.45 * D; P[B.head * 3 + 1] += a * 0.55 * D; P[B.head * 3] += b * D; P[B.head * 3 + 2] += c * D; }, bow = (P, a) => { P[B.spine * 3 + 1] += a * 0.45 * D; P[B.chest * 3 + 1] += a * 0.55 * D; }, twist = (P, a) => { P[B.spine * 3 + 2] += a * 0.4 * D; P[B.chest * 3 + 2] += a * 0.6 * D; };
/** Both arms where the fists are; the elbow angles are only a start for the hands to find their place. */
const hands = (P, l, r, k = 1) => { if (r) { set(P, B.armR, 8, -40, 6); set(P, B.foreR, 0, -80, 10); grab(P, -1, r[0], r[1], r[2], k); } if (l) { set(P, B.armL, -8, -40, -6); set(P, B.foreL, 0, -80, -10); grab(P, 1, l[0], l[1], l[2], k); } return P; };

export const POSES = {
  /** On the phone: at the ear, a turn of the head, the free hand talks along. who.k: how upset. */
  call(P, t) { hands(P, null, [0.045, -0.125, 1.575]); nod(P, 5, -7); P[N * 3 + 4] = 0.6; const e = who.k, on = max(0, sin(t * W * 5) + sin(t * W * 13) * 0.7 - 0.2) * min(1, 0.4 + e * 0.6); blend(P, B.armL, -14, -26 - 16 * sin(t * W * 21) * e, -20 + 16 * sin(t * W * 8), min(1, on)); blend(P, B.foreL, 0, -58 - 22 * sin(t * W * 34) * e, -16, min(1, on)); P[N * 3 + 3] = 0.12; bow(P, 3 * e * sin(t * W * 9)); return P; },
  /** Holding the phone up to film: one hand under it, the other steadies it. */
  film(P, t) { hands(P, [0.37, 0.055, 1.475 + 0.006 * sin(t * W * 5)], [0.37, -0.05, 1.485 + 0.006 * sin(t * W * 5)]); grip(P, 0.55, 0.62); nod(P, 3); return P; },
  preach(P, t) { const u = 0.5 + 0.5 * sin(t * W * 3), b = sin(t * W * 31); hands(P, [0.27, 0.13, 1.2], [0.3 + 0.08 * u, -0.27 - 0.06 * u, 1.36 + 0.34 * u + 0.05 * b]); grip(P, 0.8, 0.25); bow(P, -4 + 5 * max(0, b)); nod(P, -6 + 5 * b, 0, 26 * sin(t * W * 2)); P[HZ] -= 0.012 * abs(b); return P; },
  guard(P, t) { const b = sin(t * W * 27); hands(P, [0.35, 0.09, 1.38 + 0.015 * b], [0.27, -0.11, 1.4 - 0.012 * b]); grip(P, 1); bow(P, 11); twist(P, -16); nod(P, 7, 0, 14); P[HZ] -= 0.055 + 0.012 * b; return P; },
  /** One blow: who.t seconds since it started, who.s the arm (1 left, -1 right), who.k how far it is drawn back first. */
  punch(P) { const t = who.t, back = soft(bell(t, 0, 0.24, 0.36)), out = soft(bell(t, 0.24, 0.36, 0.62)), s = who.s, tip = [0.3 - 0.2 * back + 0.44 * out, s * (0.12 + 0.12 * back - 0.13 * out), 1.38 + 0.03 * back + 0.08 * out], rest = [0.3, -s * 0.1, 1.41]; s > 0 ? hands(P, tip, rest) : hands(P, rest, tip); grip(P, 1); bow(P, 11 + 7 * out); twist(P, s * (24 * back - 34 * out)); nod(P, 6, 0, -s * (10 * back - 22 * out)); P[HX] += 0.1 * out - 0.05 * back; P[HZ] -= 0.05 + 0.02 * back; return P; },
  shove(P) { const t = who.t, back = soft(bell(t, 0, 0.13, 0.22)), out = soft(bell(t, 0.13, 0.25, 0.6)), x = 0.33 - 0.12 * back + 0.33 * out; hands(P, [x, 0.14, 1.27], [x, -0.14, 1.27]); grip(P, 0.05); bow(P, 8 + 12 * out - 6 * back); nod(P, -4); P[HX] += 0.12 * out - 0.04 * back; P[HZ] -= 0.05; return P; },
  block(P) { hands(P, [0.21, 0.07, 1.56], [0.2, -0.075, 1.54]); grip(P, 1); bow(P, 17); nod(P, 13); P[HZ] -= 0.075; return P; },
  /** Has just been hit: the head goes with it, then it comes back. */
  reel(P) { const k = exp(-who.t * 5) * who.k, s = who.s; hands(P, [0.24, 0.2, 1.3 + 0.1 * k], [0.24, -0.2, 1.3 + 0.1 * k], 0.8); grip(P, 0.5); bow(P, 8 - 30 * k); nod(P, 6 - 34 * k, 16 * k * s, 46 * k * s); twist(P, 24 * k * s); P[HX] -= 0.09 * k; P[HZ] -= 0.05; return P; },
  /** The belly. */
  fold(P) { const k = exp(-who.t * 1.8); hands(P, [0.17, 0.08, 1.06], [0.18, -0.07, 1.03]); bow(P, 14 + 28 * k); nod(P, 4 + 8 * k); P[HX] -= 0.05 + 0.06 * k; P[HZ] -= 0.05 + 0.04 * k; return P; },
  duckaside(P) { const k = soft(bell(who.t, 0, 0.16, 0.55)), s = who.s; hands(P, [0.27, 0.11, 1.34 - 0.1 * k], [0.26, -0.11, 1.35 - 0.1 * k]); grip(P, 1); bow(P, 12 + 14 * k); P[B.spine * 3] += s * 20 * k * D; P[B.chest * 3] += s * 13 * k * D; P[HY] += -s * 0.1 * k; P[HZ] -= 0.06 + 0.16 * k; nod(P, -8 * k); return P; },
  /** Afraid: shoulders up, hands before the face. */
  cower(P, t) { const b = sin(t * W * 63) * 0.006; hands(P, [0.22, 0.1, 1.5 + b], [0.2, -0.08, 1.46 - b]); P[N * 3 + 3] = P[N * 3 + 4] = 0.15; bow(P, 20); nod(P, 16, 0, 12); P[HZ] -= 0.09; return P; },
  /** Runs with the hands over the head. */
  cover(P) { hands(P, [0.05, 0.1, 1.74], [0.04, -0.1, 1.73]); bow(P, 22); nod(P, 14); return P; },
  gasp(P, t) { hands(P, [0.17, 0.045, 1.5], [0.17, -0.045, 1.495]); P[N * 3 + 3] = P[N * 3 + 4] = 0.1; bow(P, -3); nod(P, 2 + sin(t * W * 7)); return P; },
  /** Holds the left arm that hurts. */
  sore(P, t) { hands(P, null, [0.15, 0.13, 1.2 + 0.006 * sin(t * W * 13)]); set(P, B.armL, -4, -16, -6); set(P, B.foreL, 0, -74, -26); P[N * 3 + 3] = 0.35; P[N * 3 + 4] = 0.7; bow(P, 9); P[B.spine * 3] -= 5 * D; nod(P, 9, -6, 14); return P; },
  /** Every step hurts: a hand on the ribs, the body falls over the good leg. */
  hurt(P, t, g, ph) { const s = sin(ph * PI * 2), c = max(0, s); hands(P, [0.15, 0.1, 1.14], null); P[N * 3 + 3] = 0.3; bow(P, 13 + 3 * c * g); P[B.spine * 3] -= (4 + 9 * c * g) * D; P[B.pelvis * 3] -= 4 * c * g * D; P[HZ] -= (0.018 + 0.045 * c) * g + 0.015; P[HY] += 0.03 * c * g; nod(P, 9 + 2 * sin(t * W * 15), 5); return P; },
  rub(P, t) { hands(P, null, [0.07, -0.02, 1.68 + 0.012 * sin(t * W * 41)]); P[N * 3 + 4] = 0.15; nod(P, 12, -5, -10); bow(P, 6); return P; },
  brush(P, t) { const a = sin(t * W * 52), b = sin(t * W * 7) > 0; hands(P, b ? [0.16, 0.12, 0.95 + 0.07 * a] : [0.14, 0.05, 1.2 + 0.05 * a], b ? [0.17, -0.12, 0.95 - 0.07 * a] : [0.12, 0.14, 1.22 - 0.05 * a]); bow(P, b ? 20 : 8); nod(P, 18); P[N * 3 + 3] = P[N * 3 + 4] = 0.12; return P; },
  /** An arm out towards who.a (0 is straight ahead, to the left is more). */
  point(P, t) { const a = clamp(who.a, -2.2, 2.2), s = a >= -0.15 ? 1 : -1, r = 0.66, h = [cos(a) * r, s * 0.17 + sin(a) * r, 1.43 + 0.02 * sin(t * W * 11)]; s > 0 ? hands(P, h, null) : hands(P, null, h); set(P, s > 0 ? B.armL : B.armR, -s * 10, -84, 0); set(P, s > 0 ? B.foreL : B.foreR, 0, -12, 0); P[N * 3 + (s > 0 ? 3 : 4)] = 0.3; twist(P, clamp(a / D, -50, 50) * 0.35); nod(P, 0, 0, clamp(a / D, -70, 70) * 0.42 * max(0.25, sin(t * W * 4 + 1))); return P; },
  wave(P, t) { const w = sin(t * W * 38); hands(P, null, [0.2, -0.32 + 0.09 * w, 1.72]); set(P, B.armR, 26, -98, 0); set(P, B.foreR, 0, -62, 0); P[N * 3 + 4] = 0.04; nod(P, -2, 3 * w * 0.4); return P; },
  /** Two open hands: what do you want me to do. */
  shrug(P, t) { const k = soft(clamp(max(0, sin(who.t * 1.6 + 0.3)) * 1.6, 0, 1)); R.talk(P, t, 0.35); blend(P, B.armL, -26, -26, -10, k); blend(P, B.foreL, 0, -74, 26, k); blend(P, B.armR, 26, -26, 10, k); blend(P, B.foreR, 0, -74, -26, k); P[N * 3 + 3] *= 1 - 0.8 * k; P[N * 3 + 4] *= 1 - 0.8 * k; nod(P, -4 * k, 9 * k); return P; },
  /** Angry: the finger, the chin, the shoulders. */
  scold(P, t) { const b = sin(t * W * 46), on = max(0, min(1, sin(t * W * 4) * 3 + 1.4)); R.talk(P, t, 1.25); set(P, B.armR, 12, -50 * on - 10, 12); set(P, B.foreR, 0, -70, 12); grab(P, -1, 0.42 + 0.05 * b, -0.12, 1.33 + 0.04 * b, on); P[N * 3 + 4] = 0.5; bow(P, 9); nod(P, 2 + 5 * b, 0, 0); P[HX] += 0.03; return P; },
  shout(P) { hands(P, [0.17, 0.085, 1.52], [0.17, -0.085, 1.52]); P[N * 3 + 3] = P[N * 3 + 4] = 0.12; bow(P, 7); nod(P, -8); return P; },
  clap(P, t) { const o = abs(sin(t * W * 44)) * 0.13; hands(P, [0.31, 0.035 + o, 1.27], [0.31, -0.035 - o, 1.25]); P[N * 3 + 3] = P[N * 3 + 4] = 0.04; nod(P, 3 * sin(t * W * 22)); return P; },
  akimbo(P) { set(P, B.armL, -36, 16, 22); set(P, B.foreL, 0, -80, -64); set(P, B.armR, 36, 16, -22); set(P, B.foreR, 0, -80, 64); P[N * 3 + 3] = P[N * 3 + 4] = 0.5; bow(P, -3); return P; },
  folded(P, t) { hands(P, [0.2, -0.1, 1.2], [0.23, 0.08, 1.245]); P[N * 3 + 3] = 0.3; P[N * 3 + 4] = 0.35; nod(P, 2, 0, 6 * sin(t * W * 3)); P[HY] += 0.02 * sin(t * W * 2); return P; },
  give(P) { const k = soft(min(1, who.t * 3)); hands(P, null, [0.26 + 0.24 * k, -0.1, 1.12]); P[N * 3 + 4] = 0.45; bow(P, 5 * k); nod(P, 6 * k); return P; },
  look(P) { const k = 0.6 + 0.4 * sin(who.t * 1.3); bow(P, 30); nod(P, 26, 0, 40 * sin(who.t * 1.1)); set(P, B.armR, 8, -34 * k, 0); set(P, B.foreR, 0, -26, 0); set(P, B.armL, -8, -20, 0); set(P, B.foreL, 0, -30, 0); P[HZ] -= 0.09; P[HX] -= 0.05; return P; },
  pick(P) { const k = soft(bell(who.t, 0, 0.55, 1.15)); set(P, B.pelvis, 0, 52 * k, 0); bow(P, 44 * k); nod(P, 8 * k); P[HZ] -= 0.34 * k; P[HX] -= 0.14 * k; grab(P, -1, 0.42, -0.08, 1.05 - 0.98 * k, k); return P; },
  /** Dancing: four moves that take turns, on the beat of 104 a minute. */
  dance(P) { const b = who.t * (104 / 60), h = abs(sin(b * PI)), s = sin(b * PI), q = Math.floor(b / 8) % 4, f = sin(b * PI * 2), d = q === 2 ? 0.17 : 0.085; P[HZ] -= 0.03 + d * h; P[HY] += 0.055 * s; P[HX] -= 0.03; P[B.pelvis * 3 + 2] += 13 * s * D; P[B.pelvis * 3] += 5 * s * D; P[B.chest * 3 + 2] -= 20 * s * D; P[B.chest * 3] -= 7 * s * D; bow(P, 7 + 7 * h); nod(P, 9 * h - 4, 0, 8 * s);
    if (q === 0) hands(P, [0.3 - 0.13 * s, 0.24, 1.2 + 0.2 * s], [0.3 + 0.13 * s, -0.24, 1.2 - 0.2 * s]); else if (q === 1) hands(P, [0.16, 0.42 + 0.1 * f, 1.5 + 0.2 * h], [0.16, -0.42 - 0.1 * f, 1.5 + 0.2 * h]); else if (q === 2) hands(P, [0.42, 0.13, 1.02 + 0.32 * h], [0.42, -0.13, 1.02 + 0.32 * h]); else { const a = b * PI, k = 0.26; hands(P, [0.27 + k * 0.5 * cos(a), 0.22 + k * sin(a), 1.32], [0.27 - k * 0.5 * cos(a), -0.22 + k * sin(a), 1.32]); } grip(P, 0.45); return P; },
};
for (const k in POSES) { OVER[k] = POSES[k]; ARMS[k] = k; }
/** What the crowd farther away is drawn with instead: only motions that are in its table. */
export const FAR = { call: 'read', film: 'read', preach: 'talk', guard: 'talk', punch: 'talk', shove: 'talk', scold: 'talk', shrug: 'talk', point: 'talk', wave: 'talk', dance: 'work', clap: 'work', give: 'stand', cower: 'stand', gasp: 'stand' };
/** These are drawn with a phone in the hand. */
export const PHONED = { call: 1, film: 1 };
