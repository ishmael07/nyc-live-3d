// The skeleton of a person and how it moves. x forward, y left, z up, metres, for somebody 1.78 m tall. The rest pose has the arms a little out.
// A step begins at the foot: where it stands, how it rolls from the heel over the ball to the toes, how it swings. Hips and knees follow from that and are
// checked against measured human gait (thigh, knee and ankle of every pose lie within a few degrees of it), so that a planted foot stands still by itself.
// There are two bodies, 'm' and 'f' (bones.js): use(build) says whose turn it is, from then on every function works with his joints. The first 19 bones are moved by hand below; the middle of the back, the
// collar bones and the fingers follow from them (see fk and digits), unless a recording says how they lie.
import { BUILD, PARENT as CHAIN, COUNT } from './bones.js';
export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, toeL: 14, thighR: 15, shinR: 16, footR: 17, toeR: 18, back: 19, clavL: 20, clavR: 21, fingL: 22, fingR: 37 };
/** Math.hypot makes an object for every call; this does not, and hundreds of them are asked for in every frame. */
export const hypot = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
/** How many bones; how many of them the poses below move; texels and numbers of one row of the pose texture (see emit and hands); one degree. */
export const N = COUNT, MAIN = 19, WIDTH = N * 3 + 4, ROW = WIDTH * 4, FACE = N * 12, D = Math.PI / 180;
/** The bone whose turn each one goes along with. Its joint hangs on CHAIN instead: the chest sits on the middle of the back, the arms on the collar bones. */
export const PARENT = CHAIN.map((p, i) => (i === B.chest ? B.spine : i === B.armL || i === B.armR ? B.chest : p));
/** What differs between the two bodies: joints in the rest pose, legs and feet. heel, tip: where the sole meets the ground when it rolls; ball: the joint of the toes, which lies on the sole; top: the hips over a stiff leg. */
function body(k, heel, tip) {
  const { O, J, C } = BUILD[k], far = (a, b) => hypot(O[a * 3] - O[b * 3], O[a * 3 + 1] - O[b * 3 + 1], O[a * 3 + 2] - O[b * 3 + 2]), at = (i) => [O[i * 3], O[i * 3 + 1], O[i * 3 + 2]], from = (list) => list.map((p, i) => at(i).map((v, q) => (p < 0 ? v : v - O[p * 3 + q])));
  return { k, O: Float64Array.from(O), J: Float64Array.from(J), C: Float64Array.from(C), JOINT: CHAIN.map((_, i) => at(i)), OFF: from(PARENT), HANG: from(CHAIN), LT: far(11, 12), LS: far(12, 13), UP: far(5, 6), FORE: far(6, 7), hip: O[35], half: O[34], ank: O[41], ball: O[42], heel, tip, top: O[35] - 0.014, seat: null };
}
export const BODY = { m: body('m', 0.07, 0.203), f: body('f', 0.056, 0.186) };
let G = BODY.m;
/** From now on everything is worked out for this body, 'm' or 'f'. */
export function use(build) { if (build && G.k !== build) G = BODY[build] || G; return G; }
/** The rest pose of the men, for things that are made to fit a hand or a head. */
export const ARM = Math.PI / 8, JOINT = BODY.m.JOINT, SH = JOINT[5], HIP = JOINT[11], KNEE = JOINT[12], ANK = JOINT[13], TOE = JOINT[14], UP = BODY.m.UP, FORE = BODY.m.FORE;

/** A pose: three angles per bone (about x, y, z; applied z, y, x) in radians, then the shift of the hips, how far the left and the right hand are closed (0 the hand at rest, 1 a fist),
 *  for the left and the right foot where it goes: x, y, height, tip (forward over the ball, back on the heel), turn, tip of the toes, and for the left and the right hand a place
 *  it holds on to: x, y, z of the wrist above the ground between the feet, and how much it does (0 .. 1). OWN: how much the back, the left and the right collar bone follow the angles given here instead of the
 *  chest and the arms. RIDE: how much the places both hands hold on to go along with the hips (a pocket, a belt) instead of staying where they are. HAND: what each hand does besides (see SHAPES), five numbers 0 .. 1 for the left one, five for the right one. The angles of the fingers come on top of all that. */
export const FEET = N * 3 + 5, GRAB = FEET + 12, OWN = GRAB + 8, RIDE = OWN + 3, HAND = RIDE + 2, SHAPES = { point: 0, phone: 1, cup: 2, bar: 3, pinch: 4 }, SIZE = HAND + 10, pose = () => new Float32Array(SIZE);
const grip = (P, l, r = l) => { P[N * 3 + 3] = l; P[N * 3 + 4] = r; };
/** One hand (1 left, -1 right) takes a shape by name, k: how much of it; what is left over stays with the grip. */
export function shape(P, side, name, k = 1) { const h = HAND + (side > 0 ? 0 : 5), g = N * 3 + (side > 0 ? 3 : 4); for (let i = 0; i < 5; i++) P[h + i] *= 1 - k; P[h + SHAPES[name]] += k; P[g] *= 1 - k; return P; }
const mix = (a, b, k, out) => { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; };
export { mix };

// ---------------------------------------------------------------- one step
const TAU = Math.PI * 2, STEP = [1.42, 2.1]; // metres per cycle at size 1, walking and running
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), limit = (x, a, b) => (x < a ? a : x > b ? b : x);
/** How far the toes are tipped while their ends are still on the ground and the foot is tipped by a: a shoe bends little by little (measured on the recorded steps). */
export const roll = (a) => (a > 0 ? a * (0.25 + 0.2865 * a) : a);
/** Where the ankle is over a foot that stands at 0 and is tipped by a: on its heel, over the ball and the ends of the toes. o: x, z. */
export function ankle(a, o) {
  const c = Math.cos(a), s = Math.sin(a), { heel, ank, ball, tip } = G; if (a < 0) { o[0] = -heel + heel * c + ank * s; o[1] = -heel * s + ank * c; return o; }
  const t = roll(a), l = tip - ball; o[0] = tip - l * Math.cos(t) - ball * c + ank * s; o[1] = l * Math.sin(t) + ball * s + ank * c; return o;
}
const reachOf = (knee) => Math.sqrt(G.LT * G.LT + G.LS * G.LS + 2 * G.LT * G.LS * Math.cos(knee * D)); // from hip to ankle with a bent knee
/** Thigh and knee for an ankle x in front of the hip and z below it, in degrees. */
function bend(x, z, o) { const { LT, LS } = G, d = Math.min(hypot(x, z), (LT + LS) * 0.9995); o[1] = Math.acos(limit((d * d - LT * LT - LS * LS) / (2 * LT * LS), -1, 1)) / D; o[0] = (Math.atan2(x, z) + Math.acos(limit((LT * LT + d * d - LS * LS) / (2 * LT * d), -1, 1))) / D; return o; }
const KU = new Float64Array(6), KV = new Float64Array(6); let kn = 0, k0 = 0, k1 = 0; // a smooth curve through up to six points, with the slope at both ends
const from = (slope, v) => { kn = 1; KU[0] = 0; KV[0] = v; k0 = slope; }, via = (u, v) => { KU[kn] = u; KV[kn++] = v; }, to = (v, slope) => { via(1, v); k1 = slope; };
function curve(u) { let i = 0; while (i < kn - 2 && u > KU[i + 1]) i++; const h = KU[i + 1] - KU[i], a = KV[i], b = KV[i + 1], ma = i ? ((b - KV[i - 1]) / (KU[i + 1] - KU[i - 1])) * h : k0 * h, mb = i < kn - 2 ? ((KV[i + 2] - a) / (KU[i + 2] - KU[i])) * h : k1 * h, t = (u - KU[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (3 * t2 - 2 * t3) * b + (t3 - t2) * mb; }

const Q = { run: false, S: 1, d: 0.6, k: 0, X: 0, fs: 0, fo: 0, h: 0, top: 0, rise: 0, dip: 0, bob: 1, t0: 0, k0: 0, t1: 0, k1: 0 }, F = { x: 0, l: 0, f: 0 }, A2 = [0, 0], B2 = [0, 0];
/** How high the hips are at time p of the cycle: walking over a stiff leg, running down into the leg and off the ground. */
function hipAt(p) { if (!Q.run) return Q.h + (Q.top - Q.h) * (0.5 - 0.5 * Math.cos(2 * TAU * (p - 0.038))) * Q.bob; p = p % 0.5; if (p < Q.d) return Q.h - Q.dip * Math.sin((Math.PI * p) / Q.d); const u = (p - Q.d) / (0.5 - Q.d); return Q.h + Q.rise * 4 * u * (1 - u); }
/** The foot while it stands: F.x from the hip, F.f how it is tipped. */
function standing(p) { const w = p / Q.d; F.x = Q.X - Q.S * p; F.l = 0; if (Q.run) F.f = w < 0.18 ? Q.fs * (1 - smooth(w / 0.18)) : w > 0.38 ? Q.fo * ((w - 0.38) / 0.62) ** 1.7 : 0; else F.f = p < 0.08 ? Q.fs * (1 - smooth(p / 0.08)) : p > 0.3 ? Q.fo * ((p - 0.3) / (Q.d - 0.3)) ** 2.1 : 0; }
/** Sets up a gait with S metres per cycle for a body of 1.78 m. push: how much of the push from the toes is left (old people roll less), bob: how much the hips rise and fall. */
function plan(run, S, push = 1, bob = 1) {
  Q.run = run; Q.S = S; Q.bob = bob; if (run) {
    const k = (Q.k = (S - 2.1) / 1.45), v = (150 * S) / (120 - 6 * S), T = S / v, d = (Q.d = limit(0.35 - 0.056 * (S - 2.1), 0.22, 0.42)), air = (0.5 - d) * T; Q.rise = (9.81 * air * air) / 8; Q.dip = (9.81 * air * d * T) / TAU; Q.X = (0.31 + 0.03 * k) * d * S; Q.fs = -9 + 3 * k; Q.fo = 64 + 11 * k; // speed, seconds per cycle, share on the ground and in the air
    ankle(Q.fo * D, A2); ankle(Q.fs * D, B2); Q.h = Math.min(A2[1] + Math.sqrt(Math.max(0.2, reachOf(30 - 9 * k) ** 2 - (Q.X - S * d + A2[0]) ** 2)), B2[1] + Math.sqrt(Math.max(0.2, reachOf(17) ** 2 - (Q.X + B2[0]) ** 2)));
  } else { Q.d = 0.655 - 0.03 * S; Q.X = 0.243 * S; Q.fs = -(8 + 9 * S) * push; Q.fo = (42 + 14 * S) * push; ankle(Q.fs * D, B2); Q.top = G.top; Q.h = Math.min(Q.top - 0.006, B2[1] + Math.sqrt(Math.max(0.2, reachOf(6) ** 2 - (Q.X + B2[0]) ** 2))); }
  standing(Q.d); ankle(Q.fo * D, A2); bend(F.x + A2[0], hipAt(Q.d) - A2[1], B2); Q.t0 = B2[0]; Q.k0 = B2[1]; standing(0); ankle(Q.fs * D, A2); bend(F.x + A2[0], hipAt(0) - A2[1], B2); Q.t1 = B2[0]; Q.k1 = B2[1];
}
/** The foot at time p (0 the heel comes down): F.x, F.l how far off the ground, F.f how it is tipped, degrees. In the air thigh and knee swing like pendulums and carry it. */
function footAt(p) {
  p -= Math.floor(p); if (p < Q.d) return standing(p); const u = (p - Q.d) / (1 - Q.d), k = Q.k, S = Q.S, { LT, LS } = G; let t, n;
  if (Q.run) { from(-25, Q.t0); via(0.16, Q.t0 + 4); via(0.42, 12 + 8 * k); via(0.72, 38 + 17 * k); to(Q.t1, -40 - 30 * k); t = curve(u); from(120, Q.k0); via(0.36, 88 + 20 * k); via(0.62, 72 + 18 * k); via(0.88, 18 + 8 * k); to(Q.k1, 0); n = curve(u); from(160, Q.fo); via(0.14, Q.fo + 22 + 8 * k); via(0.36, 72 + 14 * k); via(0.62, 28 + 10 * k); via(0.86, -8); to(Q.fs, 0); }
  else { from(38, Q.t0); via(0.38, Q.t0 + (Q.t1 - Q.t0) * 0.62); via(0.72, Q.t1 + 2.5); to(Q.t1, -8); t = curve(u); from(130, Q.k0); via(0.27, 47 + 10 * S); via(0.55, 30 + 7 * S); via(0.86, 4 + S); to(Q.k1, 5); n = curve(u); from(120, Q.fo); via(0.14, Q.fo + 4); via(0.36, Q.fo * 0.55); via(0.58, 1); via(0.8, Q.fs * 0.92); to(Q.fs, 0); }
  F.f = curve(u); ankle(F.f * D, A2); F.x = LT * Math.sin(t * D) + LS * Math.sin((t - n) * D) - A2[0]; F.l = Math.max(0, hipAt(p) - LT * Math.cos(t * D) - LS * Math.cos((t - n) * D) - A2[1]) + (Q.run ? 0 : 0.05 * u * (1 - u));
}
/** When a foot is on the ground: the share of its own cycle that it stands. */
export const duty = (kind, o) => (kind === 'run' ? limit(0.35 - 0.056 * (STEP[1] * (o?.size ?? 1) - 2.1), 0.22, 0.42) : 0.655 - 0.03 * STEP[0] * (o?.size ?? 1));
const set = (P, b, x, y, z) => { P[b * 3] = x * D; P[b * 3 + 1] = y * D; P[b * 3 + 2] = z * D; };
function arms(P, side, fwd, elbow, out = 5, twist = 0) { const s = side > 0 ? 1 : -1, a = side > 0 ? B.armL : B.armR; set(P, a, -s * (22.5 - out), -fwd, twist * s); set(P, a + 1, 0, -elbow, 0); set(P, a + 2, 0, -4, 0); }
const legs = (P, side, hip, knee, ank, toe, out = 0) => { const a = side > 0 ? B.thighL : B.thighR; set(P, a, side * out, -hip, 0); set(P, a + 1, 0, knee, 0); set(P, a + 2, -side * out, -ank, side * 5); set(P, a + 3, 0, -toe, 0); };
const goal = (P, side, x, y, l, f, turn, toe = f) => { const g = FEET + (side > 0 ? 0 : 6); P[g] = x; P[g + 1] = y; P[g + 2] = l; P[g + 3] = f * D; P[g + 4] = turn * D; P[g + 5] = toe * D; };
/** o: size (length of a step), sway (of the hips), arm (how far out), push, bob: see plan(); wide: distance of the feet, stoop: degrees the back is bent. */
export function gait(kind, ph, P = pose(), o = {}) {
  P.fill(0); const run = kind === 'run', q = o.size ?? 1, S = STEP[run ? 1 : 0] * q, sway = o.sway ?? 1, k = run ? (S - 2.1) / 1.45 : limit(S / 1.42, 0, 1.3), wide = (run ? 0.034 : 0.058) * (o.wide ?? 1); plan(run, S, o.push, o.bob);
  const c = Math.cos(ph * TAU), s1 = Math.sin((ph + 0.03) * TAU), yaw = (run ? 8 + 2 * k : 5.5 * k) * c, tilt = (run ? 4.5 : 4.2) * s1 * sway, lean = run ? 7.5 + 4 * k : 1.5 + 1.2 * k, pitch = run ? 8 + 3 * k : 2, stoop = o.stoop || 0; P[N * 3 + 2] = hipAt(((ph % 1) + 1) % 1) - G.hip;
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; footAt(ph + i * 0.5); const f = F.f, l = F.l, x = F.x, lie = roll(f * D) / D, toe = lie + ((f > 0 ? f * 0.45 : f * 1.15) - lie) * smooth(l / 0.05); goal(P, s, x, s * wide, l, f, s * (run ? 3 : 6), toe); ankle(f * D, A2); bend(x + A2[0], P[N * 3 + 2] + G.hip - l - A2[1], B2); legs(P, s, B2[0] + pitch, B2[1], B2[1] - B2[0] - f, f - toe, run ? 0 : -1.5); }
  set(P, B.pelvis, tilt, pitch, -yaw); set(P, B.spine, -tilt * 0.8, (lean - pitch * 0.6) * 0.5 + stoop * 0.4, yaw * 0.9); set(P, B.chest, -tilt * 0.35, (lean - pitch * 0.4) * 0.5 + stoop * 0.6, yaw * 0.95); set(P, B.neck, 0, -lean * 0.35 + stoop * 0.3, -yaw * 0.45); set(P, B.head, tilt * 0.15, -lean * 0.45 - stoop * 0.9, -yaw * 0.3); // the pelvis turns with the leg in front, the shoulders against it, the head stays quiet
  const w = ph * TAU - 0.25, big = run ? 1 + 0.28 * k : k * (1 - 0.35 * limit(stoop / 14, 0, 1)); grip(P, run ? 0.78 : 0.3); // elbow and wrist follow the shoulder a moment later, the hands swing a little toward the middle
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = w + (i ? 0 : Math.PI), f = Math.cos(a), e = Math.cos(a - 0.5), h = Math.cos(a - 1.5), hand = (s > 0 ? B.handL : B.handR) * 3; if (run) { arms(P, s, 1 + 37 * f * big, 92 + (e > 0 ? 17 : 9) * e * big, 8, -13 - 7 * f); P[hand + 1] = (-6 - 7 * h) * D; } else { arms(P, s, 1.5 + (f > 0 ? 18 : 21) * f * big, 13 + 15 * Math.max(0, e + 0.25) * big, 6 + (o.arm || 0), -4 - 6 * f); P[hand + 1] = (-3 - 7 * h * big) * D; } }
  P[N * 3] = 0; P[N * 3 + 1] = (run ? 0.01 : 0.024 * (o.wide ?? 1)) * s1 * sway; return P;
}
/** Standing, the weight on one leg for a while and then over on the other. Both feet stay where they are: the hip sinks on the free side, that knee gives, and the shoulders answer. */
export function still(t, P = pose(), o = {}) {
  P.fill(0); const w = Math.PI / 15, k0 = Math.sin(t * w * 2 + (o.seed || 0)) * 0.7 + Math.sin(t * w + (o.seed || 0) * 2) * 0.3, k = (k0 * 1.02) / Math.sqrt(0.05 + k0 * k0), br = Math.sin(t * w * 7), u = (o.lean ?? 1) * k, r = Math.sin(t * w * 11 + (o.seed || 0)), free = Math.abs(u);
  legs(P, 1, 3, 6, 3, 0, 1); legs(P, -1, 2, 6, 4, 0, 1); goal(P, 1, 0.012, 0.104, 0, 0, 9); goal(P, -1, -0.014, -0.104, 0, 0, -11); set(P, B.pelvis, 4.6 * u, 1.5 + 1.5 * free, 4 * k + 0.4 * r); set(P, B.spine, -3.6 * u, 0.5 - 0.5 * br, -1.2 * k); set(P, B.chest, -2.8 * u, -0.8 - 0.6 * br - free, -3 * k + 0.5 * r); set(P, B.neck, 0.6 * u, 2.5, 0); set(P, B.head, 1.6 * u, 1 + 0.6 * br, (o.look ?? 9) * Math.sin(t * w + 1 + (o.seed || 0)) + 3 * Math.sin(t * w * 3));
  arms(P, 1, 2 + 0.8 * br - 2 * u, 14, 4.5 + Math.max(0, -u), -8); arms(P, -1, 1 + 0.8 * br + 2 * u, 17, 4.5 + Math.max(0, u), -8); grip(P, 0.3, 0.36); P[N * 3] = 0.004 * r; P[N * 3 + 1] = 0.046 * u + 0.002 * r; P[N * 3 + 2] = -0.001 - 0.0085 * free; return P;
}
/** One hand holds a phone and the eyes are on it. */
export function phone(P, k = 1) { blend(P, B.armR, 20, -34, 14, k); blend(P, B.foreR, 0, -88, 26, k); blend(P, B.handR, -10, 6, 0, k); blend(P, B.neck, 0, 12, 0, k); blend(P, B.head, 0, 16, -4, k); P[N * 3 + 4] += (0.62 - P[N * 3 + 4]) * k; return P; }
const blend = (P, b, x, y, z, k) => { b *= 3; P[b] += (x * D - P[b]) * k; P[b + 1] += (y * D - P[b + 1]) * k; P[b + 2] += (z * D - P[b + 2]) * k; };
export { blend, arms, grip, set };
/** Both arms by all their angles, for the left one: upper arm, forearm, hand, x, y, z each. */
export function both(P, a, s = 0) { for (const k of s ? [s] : [1, -1]) for (let j = 0; j < 3; j++) set(P, (k > 0 ? B.armL : B.armR) + j, k * a[j * 3], a[j * 3 + 1], k * a[j * 3 + 2]); return P; }
/** Hands in the pockets of trousers or a coat: the wrists stay where the pockets are. */
export function pockets(P) { both(P, [-21, 25, -27, -3, -74, -12, 12, 18, 26]); for (const s of [1, -1]) { grab(P, s, 0.05, s * (G.half + 0.078), G.hip + 0.087, 1); P[s > 0 ? RIDE : RIDE + 1] = 1; } return grip(P, 0.42), P; }
export function sit(t, P = pose(), o = {}) { const w = Math.PI / 15, br = Math.sin(t * w * 7 + (o.seed || 0)); P.fill(0); sitLegs(P); set(P, B.pelvis, 0, -8, 0); set(P, B.spine, 0, 6, 0); set(P, B.chest, 0, 6 - 0.6 * br, 0); set(P, B.neck, 0, 4, 0); set(P, B.head, 0, 0, 7 * Math.sin(t * w + (o.seed || 0)) + 3 * Math.sin(t * w * 2)); arms(P, 1, 24, 52, 7, -16); arms(P, -1, 24, 54, 7, -16); grip(P, 0.28); P[N * 3] = P[N * 3 + 1] = 0; if (!G.seat) { P[N * 3 + 2] = 0; fk(P); stand(P); for (let i = 0; i < 2; i++) P[FEET + i * 6 + 2] = P[FEET + i * 6 + 3] = P[FEET + i * 6 + 5] = 0; G.seat = P.slice(N * 3 + 2, GRAB); } P[N * 3 + 2] = G.seat[0]; for (let i = FEET; i < GRAB; i++) P[i] = G.seat[i - N * 3 - 2]; return P; }
const sitLegs = (P) => { legs(P, 1, 86, 88, 2, 0, 5); legs(P, -1, 86, 86, 0, 0, 5); }; // hips and feet of somebody who sits are worked out once for each body
/** Talking with the hands: bursts of small beats, now and then with both. t in seconds, repeats after 30 s. */
export function talk(P, t, k = 1) {
  const w = Math.PI / 15, on = Math.max(0, Math.sin(t * w * 3)) ** 0.5 * k, two = Math.max(0, Math.sin(t * w * 2 + 1.2)) * on, b1 = Math.sin(t * w * 34), b2 = Math.sin(t * w * 21 + 0.7), b3 = Math.sin(t * w * 13);
  blend(P, B.armR, 13 + 3 * b3, -17 - 7 * b2, 12 + 5 * b3, on); blend(P, B.foreR, 0, -66 - 11 * b1 - 8 * b3, 14 + 16 * b2, on); blend(P, B.handR, -20 - 12 * b1, 6 * b2, 0, on); blend(P, B.armL, -13 - 3 * b3, -14 - 6 * b1, -10 - 4 * b2, two); blend(P, B.foreL, 0, -62 - 10 * b2, -14 - 14 * b1, two); blend(P, B.handL, 20 + 10 * b2, 0, 0, two); P[N * 3 + 4] += (0.22 + 0.2 * b2 - P[N * 3 + 4]) * on; P[N * 3 + 3] += (0.22 + 0.2 * b1 - P[N * 3 + 3]) * two;
  P[B.head * 3 + 1] += on * (2.4 * b2 + 1.6 * b1) * D; P[B.head * 3] += on * 3 * b3 * D; P[B.chest * 3 + 2] += on * 3 * b3 * D; P[B.chest * 3 + 1] += on * 2 * D; return P;
}
/** Listening: weight on one side, small nods. */
export function listen(P, t) { const w = Math.PI / 15, n = Math.max(0, Math.sin(t * w * 4 + 2)) * Math.sin(t * w * 26); P[B.head * 3 + 1] += (2 + 4 * n) * D; P[B.head * 3] += 4 * Math.sin(t * w * 2) * D; return P; }
/** Both hands busy on a counter in front, eyes on them. */
export function work(P, t) {
  const w = Math.PI / 15, a = Math.sin(t * w * 17), b = Math.sin(t * w * 11 + 1), c = Math.sin(t * w * 5); set(P, B.armR, 10, -26 - 9 * a, 4 + 6 * b); set(P, B.foreR, 0, -58 + 10 * a, 20 + 14 * b); set(P, B.handR, -8, 10 * a, 0); set(P, B.armL, -10, -24 - 7 * b, -4 + 6 * c); set(P, B.foreL, 0, -56 + 9 * b, -18 - 12 * a); set(P, B.handL, 8, 8 * b, 0); grip(P, 0.5 + 0.2 * a, 0.5 + 0.2 * b);
  P[B.spine * 3 + 1] += 5 * D; P[B.neck * 3 + 1] += 11 * D; P[B.head * 3 + 1] += (13 + 4 * c) * D; P[B.head * 3 + 2] += 12 * c * D; return P;
}
/** On a bicycle; the origin is the ground between the wheels, x forward. ph: turn of the crank, 0 = left pedal on top. down: waiting off the saddle, the left foot on the asphalt. Writes the finished bones. */
export const BIKE = { seat: [-0.27, 0.97], crank: [-0.06, 0.29, 0.17], grip: [0.27, 0.29, 1.06], pedal: 0.125 };
export function ride(ph, P, out, at = 0, down = false, build) {
  use(build); const lift = (down ? Math.min(0.9, G.hip - 0.035) : BIKE.seat[1] + 0.068) - G.hip, w = ph * 2 * Math.PI, c = Math.cos(w); P.fill(0); for (const [s, q] of [[1, w], [-1, w + Math.PI]]) legs(P, s, 58 + 20 * Math.cos(q), 74, 74 - 58 - 20 * Math.cos(q) - 9 - 7 * Math.sin(q + 0.8), 0, 4);
  set(P, B.pelvis, down ? 3 : 1.4 * c, 15, 0); set(P, B.spine, down ? -2 : -1.2 * c, 11, 0); set(P, B.chest, 0, 7, 0); set(P, B.neck, 0, -9, 0); set(P, B.head, 0, -17, down ? 14 : 0); for (const s of [1, -1]) { arms(P, s, 56, 42, 13); set(P, s > 0 ? B.foreL : B.foreR, 0, -42, -s * 36); set(P, s > 0 ? B.handL : B.handR, 0, -4, -s * 40); }
  P[N * 3] = BIKE.seat[0] + (down ? 0.2 : 0.02); P[N * 3 + 1] = down ? 0.05 : 0; for (const s of [1, -1]) shape(P, s, 'bar'); fk(P); for (const [s, q] of [[1, w], [-1, w + Math.PI]]) {
    if (down && s > 0) { put(1, -0.08, 0.3, -lift, 0, 0.2, 0); continue; } const f = (15 + 7 * Math.sin(q + 0.8)) * D, x = BIKE.crank[0] + Math.sin(q) * BIKE.crank[2], z = BIKE.crank[1] + Math.cos(q) * BIKE.crank[2] + 0.014; // the ball of the foot stays on the pedal, the heel above it
    put(s, x - G.ball, s * BIKE.pedal, z - lift, f, s * 0.06, f); }
  for (const s of [1, -1]) reach(s > 0 ? B.armL : B.armR, BIKE.grip[0] - 0.085, s * BIKE.grip[1], BIKE.grip[2] + 0.03 - lift, -1, -s * 0.7); hands(P, out, at); return emit(out, at, lift);
}
/** Holding on to a pole in front, a little to the right: the hand stays there while the body sways. */
export const POLE = [0.4, -0.13, 1.32];
export function hold(P) { P[N * 3 + 4] = 0.97; set(P, B.armR, 8, -48, 4); set(P, B.foreR, 0, -46, 8); set(P, B.handR, 0, -4, 0); grab(P, -1, POLE[0] - 0.075, POLE[1], POLE[2], 1); return P; }
/** A hand holds on to a point: x, y, z of the wrist. */
export const grab = (P, side, x, y, z, k = 1) => { const g = GRAB + (side > 0 ? 0 : 4); P[g] = x * k; P[g + 1] = y * k; P[g + 2] = z * k; P[g + 3] = k; }; // the place times the share, so that two poses can be mixed
/** A phone held out for a picture. */
export function selfie(P) { P[N * 3 + 3] = 0.6; set(P, B.armL, -8, -74, 22); set(P, B.foreL, 0, -14, 0); set(P, B.handL, 0, -8, 0); return P; }
/** A bag on the right shoulder: the hand is on its strap. */
export function bag(P) { both(P, [-9, 0, 0, -4, -112, -70, -14, -30, -20], -1); P[N * 3 + 4] = 0.85; const f = G.k === 'f'; grab(P, -1, f ? 0.12 : 0.13, f ? -0.14 : -0.165, f ? 1.265 : 1.25, 1); return P; }
/** In the air. v: speed upwards in units of the jump (1 off the ground, 0 at the top, -1 coming down), run: 0 on the spot .. 1 over a gap, lead: which leg goes first. */
export function air(P = pose(), v = 0, run = 0, lead = 1) {
  P.fill(0); const up = smooth((v - 0.25) / 0.75), down = smooth((-v - 0.2) / 0.8), top = 1 - up - down, m = (a, b, c) => a * up + b * top + c * down; for (const s of [1, -1]) { const f = s === lead ? 1 : -1; // off the ground stretched to the toes, knees up at the top, legs reaching for the ground
    legs(P, s, m(4 + run * (f > 0 ? 58 : -26), 34 + 6 * f + run * (f > 0 ? 34 : -44), 24 + run * (f > 0 ? 20 : -12)), m(8 + run * (f > 0 ? 62 : 14), 62 + 8 * f + run * (f > 0 ? -8 : 0), 30 + run * (f > 0 ? -14 : 46)), m(-38 + run * (f > 0 ? 36 : 0), -16, 4 - run * (f > 0 ? -8 : 20)), m(run * 10, 0, 0), 2);
    arms(P, s, m(62 - run * (f > 0 ? 88 : 14), 44 - run * 40 * f, 26 - run * 26 * f), m(38 + 40 * run, 46 + 30 * run, 40 + 20 * run), m(14, 30, 34), -10); }
  set(P, B.pelvis, 0, m(2, 12, 8) + 6 * run, 0); set(P, B.spine, 0, m(-3, 11, 7), 5 * run * lead * (up - down)); set(P, B.chest, 0, m(-3, 7, 5), 8 * run * lead * up); set(P, B.neck, 0, m(-2, -4, 2), 0); set(P, B.head, 0, m(-5, -6, 6), 0); grip(P, 0.2 + 0.3 * run); P[N * 3] = P[N * 3 + 1] = 0; P[N * 3 + 2] = m(0.05, 0.02, -0.02); fk(P); stand(P, P[N * 3 + 2]); return P;
}

// ---------------------------------------------------------------- turns: the same pose as quaternions (x, y, z, w for every bone, against the bone it follows)
// Recordings come like this and poses are mixed like this; angles run into trouble where an arm points straight forward. What is added to a mixed pose (a lean, a look, a breath) is a small pose vector again.
/** Four numbers per bone, all at rest, then (from SLIP on) how far the root of the spine has slipped on the hips: x, y, z. */
export const SLIP = N * 4, turns = () => { const Q = new Float32Array(SLIP + 3); for (let b = 0; b < N; b++) Q[b * 4 + 3] = 1; return Q; };
const E4 = new Float64Array(4), V3 = new Float64Array(3);
const quarter = (x, y, z) => { const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2); E4[0] = sx * cy * cz - cx * sy * sz; E4[1] = cx * sy * cz + sx * cy * sz; E4[2] = cx * cy * sz - sx * sy * cz; E4[3] = cx * cy * cz + sx * sy * sz; };
/** The angles of a whole pose as turns, the back, the collar bones and the fingers too. */
export function toTurns(P, Q) {
  for (let b = 0; b < 22; b++) {
    const i = b * 3; let x = P[i], y = P[i + 1], z = P[i + 2]; if (b === B.back) { const k = 0.5 * (1 - P[OWN]), c = B.chest * 3; x += P[c] * k; y += P[c + 1] * k; z += P[c + 2] * k; } else if (b > B.back) { yoke(P, b); x += GI[0]; z += GI[1]; }
    quarter(x, y, z); Q[i + b] = E4[0]; Q[i + b + 1] = E4[1]; Q[i + b + 2] = E4[2]; Q[i + b + 3] = E4[3];
  }
  for (let h = 0; h < 2; h++) for (let f = 0; f < 15; f++) { const b = (h ? B.fingR : B.fingL) + f, i = b * 3, j = b * 4; curl(P, h, f, V3); const [x, y, z] = V3, t = Math.sqrt(x * x + y * y + z * z), k = t > 1e-5 ? Math.sin(t / 2) / t : 0.5, w = Math.cos(t / 2), u = x * k, v = y * k, q = z * k; if (P[i] || P[i + 1] || P[i + 2]) { quarter(P[i], P[i + 1], P[i + 2]); const [a, c, d, e] = E4; Q[j] = e * u + a * w + c * q - d * v; Q[j + 1] = e * v - a * q + c * w + d * u; Q[j + 2] = e * q + a * v - c * u + d * w; Q[j + 3] = e * w - a * u - c * v - d * q; } else { Q[j] = u; Q[j + 1] = v; Q[j + 2] = q; Q[j + 3] = w; } }
  Q[SLIP] = Q[SLIP + 1] = Q[SLIP + 2] = 0; return Q;
}
/** Q goes the share k of the way to T, bones a to z - 1. */
export function toward(Q, T, k, a = 0, z = N) { if (k <= 0) return Q; for (let b = a; b < z; b++) turnBy(Q, b * 4, T, b * 4, k); if (a <= B.spine && z > B.spine) for (let i = SLIP; i < SLIP + 3; i++) Q[i] += (T[i] - Q[i]) * k; return Q; }
const turnBy = (Q, i, T, j, k) => { const s = Q[i] * T[j] + Q[i + 1] * T[j + 1] + Q[i + 2] * T[j + 2] + Q[i + 3] * T[j + 3] < 0 ? -k : k, r = 1 - k, x = Q[i] * r + T[j] * s, y = Q[i + 1] * r + T[j + 1] * s, z = Q[i + 2] * r + T[j + 2] * s, w = Q[i + 3] * r + T[j + 3] * s, l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); Q[i] = x * l; Q[i + 1] = y * l; Q[i + 2] = z * l; Q[i + 3] = w * l; };
/** One bone goes the share k of the way to the angles x, y, z. */
export function toward1(Q, b, x, y, z, k) { quarter(x, y, z); turnBy(Q, b * 4, E4, 0, k); }
/** Everything that belongs to one arm: 1 left, -1 right. With the collar bone and the fingers. */
export function towardArm(Q, T, side, k) { if (k <= 0) return Q; const a = side > 0 ? B.armL : B.armR, f = side > 0 ? B.fingL : B.fingR; toward(Q, T, k, a, a + 3); toward(Q, T, k, f, f + 15); const c = side > 0 ? B.clavL : B.clavR; return toward(Q, T, k, c, c + 1); }
/** Left and right change places, as in a mirror. */
const OTHER = PARENT.map((_, b) => (b === B.clavL ? B.clavR : b === B.clavR ? B.clavL : b >= 37 ? b - 15 : b >= 22 ? b + 15 : b >= 15 && b < 19 ? b - 4 : b >= 11 && b < 15 ? b + 4 : b >= 8 && b < 11 ? b - 3 : b >= 5 && b < 8 ? b + 3 : b));
export function mirror(Q) { for (let b = 0; b < N; b++) { const o = OTHER[b], i = b * 4, j = o * 4; if (o < b) continue; const x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3]; Q[i] = -Q[j]; Q[i + 1] = Q[j + 1]; Q[i + 2] = -Q[j + 2]; Q[i + 3] = Q[j + 3]; Q[j] = -x; Q[j + 1] = y; Q[j + 2] = -z; Q[j + 3] = w; } Q[SLIP + 1] *= -1; return Q; }

// ---------------------------------------------------------------- from angles to bones
const rm = new Float64Array(N * 9), tr = new Float64Array(N * 3), L = new Float64Array(9), ORDER = [0, 1, 19, 2, 3, 4, 20, 21, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], SA = Math.sin(ARM), CA = Math.cos(ARM), GI = [0, 0]; let last = null, lastT = null; for (let b = 0; b < N; b++) rm[b * 9] = rm[b * 9 + 4] = rm[b * 9 + 8] = 1;
/** Three angles as a turn, into L. */
const turned = (ax, ay, az) => { const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az); L[0] = cz * cy; L[1] = cz * sy * sx - sz * cx; L[2] = cz * sy * cx + sz * sx; L[3] = sz * cy; L[4] = sz * sy * sx + cz * cx; L[5] = sz * sy * cx - cz * sx; L[6] = -sy; L[7] = cy * sx; L[8] = cy * cx; };
/** Bone b turns by L against bone p. */
const after = (b, p) => { const r = b * 9, q = p * 9; for (let i = 0; i < 9; i += 3) { const x = rm[q + i], y = rm[q + i + 1], z = rm[q + i + 2]; rm[r + i] = x * L[0] + y * L[3] + z * L[6]; rm[r + i + 1] = x * L[1] + y * L[4] + z * L[7]; rm[r + i + 2] = x * L[2] + y * L[5] + z * L[8]; } };
/** The joint of bone b, where the bone it hangs on carries it. */
const hung = (b) => { const p = CHAIN[b], q = p * 9, o = G.HANG[b]; for (let i = 0; i < 3; i++) tr[b * 3 + i] = tr[p * 3 + i] + rm[q + i * 3] * o[0] + rm[q + i * 3 + 1] * o[1] + rm[q + i * 3 + 2] * o[2]; };
/** How a collar bone goes along with the arm: up once that is lifted by more than 30 degrees, a fifth of the way overhead, and forward when it reaches forward. s: side, x, z: where the upper arm points, seen from the chest. */
const girdle = (s, x, z) => { GI[0] = s * 32 * D * smooth((Math.acos(limit(-z, -1, 1)) / D - 30) / 150); GI[1] = -s * (x > 0 ? 15 : 9) * D * x; };
const yoke = (P, b) => { const s = b === B.clavL ? 1 : -1, a = (s > 0 ? B.armL : B.armR) * 3, k = 1 - P[OWN + b - B.back]; if (k < 0.001) { GI[0] = GI[1] = 0; return; } const cx = Math.cos(P[a]), sx = Math.sin(P[a]), cy = Math.cos(P[a + 1]), sy = Math.sin(P[a + 1]), v = s * SA * cx + CA * sx, w = s * SA * sx - CA * cx; girdle(s, Math.cos(P[a + 2]) * w * sy - Math.sin(P[a + 2]) * v, w * cy); GI[0] *= k; GI[1] *= k; };
/** The turn that waits in L, then the one of bone b in Q. */
const with_ = (Q, b) => { const i = b * 4, x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3], a = 1 - 2 * (y * y + z * z), c = 2 * (x * y - z * w), d = 2 * (x * z + y * w), e = 2 * (x * y + z * w), f = 1 - 2 * (x * x + z * z), g = 2 * (y * z - x * w), h = 2 * (x * z - y * w), i2 = 2 * (y * z + x * w), j = 1 - 2 * (x * x + y * y); for (let r = 0; r < 9; r += 3) { const u = L[r], v = L[r + 1], t = L[r + 2]; L[r] = u * a + v * e + t * h; L[r + 1] = u * c + v * f + t * i2; L[r + 2] = u * d + v * g + t * j; } };
/** Forward kinematics into rm (a turn per bone) and tr (where each joint is), all but the fingers. T: turns of a pose (see toTurns), the angles of P come on top of them. */
export function fk(P, build, T = null) {
  use(build); last = P; lastT = T; for (let n = 0; n < 22; n++) {
    const b = ORDER[n], i = b * 3; let x = P[i], y = P[i + 1], z = P[i + 2];
    if (b === B.back) { const k = 0.5 * (1 - P[OWN]), c = B.chest * 3; x += P[c] * k; y += P[c + 1] * k; z += P[c + 2] * k; } // half of what the chest turns
    else if (b > B.back) { yoke(P, b); x += GI[0]; z += GI[1]; }
    turned(x, y, z); if (T) with_(T, b); if (b) { after(b, PARENT[b]); hung(b); if (T && b === B.spine) for (let r = 0; r < 3; r++) tr[3 + r] += rm[r * 3] * T[SLIP] + rm[r * 3 + 1] * T[SLIP + 1] + rm[r * 3 + 2] * T[SLIP + 2]; } else { for (let q = 0; q < 9; q++) rm[q] = L[q]; tr[0] = G.O[0] + P[N * 3]; tr[1] = G.O[1] + P[N * 3 + 1]; tr[2] = G.O[2]; }
  }
}
const C4 = new Float64Array(4);
/** An arm has been moved in another way (reach): its collar bone goes along, and the whole arm with that. i: 0 left, 1 right; much: how much of that. */
export function shrug(i, P, much = 1) {
  const a = i ? B.armR : B.armL, c = B.clavL + i, s = i ? -1 : 1, k = 1 - (P ? P[OWN + 1 + i] : 0); if (k < 0.01) return; const r = a * 9, q = B.chest * 9, u = s * SA, x = rm[r + 1] * u - rm[r + 2] * CA, y = rm[r + 4] * u - rm[r + 5] * CA, z = rm[r + 7] * u - rm[r + 8] * CA;
  girdle(s, rm[q] * x + rm[q + 3] * y + rm[q + 6] * z, rm[q + 2] * x + rm[q + 5] * y + rm[q + 8] * z); if (lastT) { const j = c * 4; for (let q = 0; q < 4; q++) C4[q] = lastT[j + q]; quarter(GI[0], 0, GI[1]); turnBy(C4, 0, E4, 0, much * k); turned(P ? P[c * 3] : 0, P ? P[c * 3 + 1] : 0, P ? P[c * 3 + 2] : 0); with_(C4, 0); } else turned(GI[0] * k + (P ? P[c * 3] : 0), P ? P[c * 3 + 1] : 0, GI[1] * k + (P ? P[c * 3 + 2] : 0)); after(c, B.chest); const j = a * 3, ox = tr[j], oy = tr[j + 1], oz = tr[j + 2]; hung(a);
  for (const b of [a + 1, a + 2]) { tr[b * 3] += tr[j] - ox; tr[b * 3 + 1] += tr[j + 1] - oy; tr[b * 3 + 2] += tr[j + 2] - oz; }
}
/** For whoever has set the turns and joints of the first 19 bones by himself: the middle of the back goes half way between the waist and the chest, the collar bones to the shoulders. */
export function fill() {
  const p = B.spine * 9, q = B.chest * 9, r = B.back * 9; for (let i = 0; i < 9; i++) rm[r + i] = rm[p + i] + rm[q + i]; let l = hypot(rm[r], rm[r + 3], rm[r + 6]) || 1; for (let i = 0; i < 9; i += 3) rm[r + i] /= l; const d = rm[r] * rm[r + 1] + rm[r + 3] * rm[r + 4] + rm[r + 6] * rm[r + 7]; for (let i = 0; i < 9; i += 3) rm[r + i + 1] -= d * rm[r + i]; l = hypot(rm[r + 1], rm[r + 4], rm[r + 7]) || 1; for (let i = 0; i < 9; i += 3) rm[r + i + 1] /= l;
  rm[r + 2] = rm[r + 3] * rm[r + 7] - rm[r + 6] * rm[r + 4]; rm[r + 5] = rm[r + 6] * rm[r + 1] - rm[r] * rm[r + 7]; rm[r + 8] = rm[r] * rm[r + 4] - rm[r + 3] * rm[r + 1]; hung(B.back);
  for (let i = 0; i < 2; i++) { const c = B.clavL + i, a = (i ? B.armR : B.armL) * 3; for (let n = 0; n < 9; n++) rm[c * 9 + n] = rm[q + n]; hung(c); const o = G.HANG[a / 3], u = rm[q] * o[0] + rm[q + 1] * o[1] + rm[q + 2] * o[2], v = rm[q + 3] * o[0] + rm[q + 4] * o[1] + rm[q + 5] * o[2], w = rm[q + 6] * o[0] + rm[q + 7] * o[1] + rm[q + 8] * o[2]; turnTo(c, u, v, w, tr[a] - tr[c * 3], tr[a + 1] - tr[c * 3 + 1], tr[a + 2] - tr[c * 3 + 2]); }
}
// ---------------------------------------------------------------- fingers
/** The hinge of the thumb, index, middle, ring and little finger of a left hand, seen from the hand at rest: all three joints of a finger bend about it. */
const HINGE = [[0.156, 0.987, -0.03], [-0.999, 0.018, 0.04], [-0.961, -0.276, 0.032], [-0.954, -0.299, 0.015], [-0.854, -0.515, 0.068]];
/** Degrees at every joint, and what the root of the thumb does besides (about x, y, z), as turns: axis times radians. */
const bent = (a, root) => { const v = new Float64Array(45); a.forEach((d, i) => HINGE[(i / 3) | 0].forEach((h, q) => (v[i * 3 + q] = h * d * D))); root.forEach((d, q) => (v[q] += d * D)); return v; };
/** What a left hand can do: first a fist, then the SHAPES. A right hand is its mirror image. */
export const HANDS = [bent([8, 34, 42, 62, 88, 52, 66, 92, 54, 68, 92, 54, 66, 88, 50], [16, 0, -38]), bent([4, 26, 34, -4, 6, 4, 62, 92, 54, 66, 92, 54, 64, 88, 50], [14, 0, -34]), bent([0, 14, 12, 18, 28, 20, 20, 38, 30, 18, 42, 32, 12, 40, 30], [10, -8, -30]), bent([0, 10, 16, 14, 34, 20, 20, 40, 24, 24, 44, 26, 26, 44, 26], [12, -10, -46]), bent([6, 26, 30, 44, 66, 34, 48, 70, 36, 50, 70, 36, 50, 68, 34], [16, -4, -44]), bent([4, 22, 30, 40, 48, 26, 46, 52, 28, 40, 48, 26, 34, 42, 24], [12, 2, -30])];
/** How finger bone f (0 .. 14) of a hand (0 left, 1 right) is bent by the grip and the shapes of a pose, as a turn vector. */
function curl(P, h, f, o) { const q = f * 3; let x = 0, y = 0, z = 0; for (let n = 0; n < 6; n++) { const w = n ? P[HAND + h * 5 + n - 1] : P[N * 3 + 3 + h]; if (w) { const v = HANDS[n]; x += v[q] * w; y += v[q + 1] * w; z += v[q + 2] * w; } } o[0] = h ? -x : x; o[1] = y; o[2] = h ? -z : z; }
function digits(P) {
  const T = P === last ? lastT : null; for (let h = 0; h < 2; h++) {
    const first = h ? B.fingR : B.fingL; for (let f = 0; f < 15; f++) {
      const b = first + f, i = b * 3; curl(P, h, f, V3); const x = V3[0], y = V3[1], z = V3[2], t = Math.sqrt(x * x + y * y + z * z), a = t > 1e-5 ? Math.sin(t) / t : 1, c = t > 1e-5 ? (1 - Math.cos(t)) / (t * t) : 0.5, own = P[i] || P[i + 1] || P[i + 2]; L[0] = 1 - c * (y * y + z * z); L[1] = c * x * y - a * z; L[2] = c * x * z + a * y; L[3] = c * x * y + a * z; L[4] = 1 - c * (x * x + z * z); L[5] = c * y * z - a * x; L[6] = c * x * z - a * y; L[7] = c * y * z + a * x; L[8] = 1 - c * (x * x + y * y);
      if (T) with_(T, b); after(b, own ? twist(b, P, i) : PARENT[b]); hung(b);
    }
  }
}
/** A finger with angles of its own: they come first, then what the grip does. The turn waits in the place of the bone itself. */
const L0 = new Float64Array(9), twist = (b, P, i) => { L0.set(L); turned(P[i], P[i + 1], P[i + 2]); after(b, PARENT[b]); L.set(L0); return b; };
/** One row for the body in the pose its mesh is stored in: 12 numbers per bone, three rows of a 3x4 matrix that takes a point of the mesh to where it is now, lifted by dz. P: whose fingers (left out: those of the pose fk has seen last). */
export function emit(out, at = 0, dz = 0, P = last) {
  if (P) digits(P); const { J, C } = G; for (let b = 0; b < N; b++) { const r = b * 9, j = b * 3, k = at + b * 12; for (let i = 0; i < 3; i++) { const u = r + i * 3, a = rm[u], d = rm[u + 1], e = rm[u + 2], x = a * C[r] + d * C[r + 1] + e * C[r + 2], y = a * C[r + 3] + d * C[r + 4] + e * C[r + 5], z = a * C[r + 6] + d * C[r + 7] + e * C[r + 8]; out[k + i * 4] = x; out[k + i * 4 + 1] = y; out[k + i * 4 + 2] = z; out[k + i * 4 + 3] = tr[j + i] - x * J[j] - y * J[j + 1] - z * J[j + 2] + (i === 2 ? dz : 0); } }
  return dz;
}
const LOOSE = new Float32Array(N * 12);
/** A finished row turned back into matrices for points of the rest pose (JOINT, a palm, the lips), for whoever wants to know from it where a hand or a head is. */
export function loose(row, at = 0, build, out = LOOSE) {
  const { J, C, O } = use(build); for (let b = 0; b < N; b++) { const k = at + b * 12, r = b * 9, j = b * 3, g = b * 12; for (let i = 0; i < 12; i += 4) { const x = row[k + i], y = row[k + i + 1], z = row[k + i + 2], a = x * C[r] + y * C[r + 3] + z * C[r + 6], d = x * C[r + 1] + y * C[r + 4] + z * C[r + 7], e = x * C[r + 2] + y * C[r + 5] + z * C[r + 8]; out[g + i] = a; out[g + i + 1] = d; out[g + i + 2] = e; out[g + i + 3] = row[k + i + 3] + x * J[j] + y * J[j + 1] + z * J[j + 2] - a * O[j] - d * O[j + 1] - e * O[j + 2]; } } return out;
}
/** Where a point p of the rest pose (left out: the joint) of bone b is according to a finished row. */
export function spot(row, b, p, at = 0, build, o = [0, 0, 0]) {
  const { J, C, O } = use(build), j = b * 3, r = b * 9, k = at + b * 12, x = p ? p[0] - O[j] : 0, y = p ? p[1] - O[j + 1] : 0, z = p ? p[2] - O[j + 2] : 0, u = J[j] + C[r] * x + C[r + 1] * y + C[r + 2] * z, v = J[j + 1] + C[r + 3] * x + C[r + 4] * y + C[r + 5] * z, w = J[j + 2] + C[r + 6] * x + C[r + 7] * y + C[r + 8] * z; for (let i = 0; i < 3; i++) o[i] = row[k + i * 4] * u + row[k + i * 4 + 1] * v + row[k + i * 4 + 2] * w + row[k + i * 4 + 3]; return o;
}
const G2 = [0, 0];
/** After fk: writes down where the feet are (see pose()), for poses that are given by angles. dz: how far the hips are shifted; left out: so that the lowest foot stands at 0. */
function stand(P, dz = -lowest()) {
  P[N * 3 + 2] = dz; for (let i = 0; i < 2; i++) { const b = i ? B.footR : B.footL, r = b * 9, t = r + 9, j = b * 3, g = FEET + i * 6, f = Math.atan2(-rm[r + 6], hypot(rm[r], rm[r + 3])), y = Math.atan2(-rm[r + 1], rm[r + 4]); ankle(f, G2); P[g] = tr[j] - Math.cos(y) * G2[0]; P[g + 1] = tr[j + 1] - Math.sin(y) * G2[0]; P[g + 2] = tr[j + 2] + dz - G2[1]; P[g + 3] = f; P[g + 4] = y; P[g + 5] = Math.atan2(-rm[t + 6], hypot(rm[t], rm[t + 3])); }
}
/** Hips and feet of a pose given by turns alone: hx, hy, hz (the shift of the hips) and where both feet are go into P. */
export function soles(T, hx, hy, hz, P, build) {
  use(build); for (let i = 0; i < 9; i++) L[i] = i % 4 ? 0 : 1; with_(T, 0); for (let i = 0; i < 9; i++) rm[i] = L[i]; tr[0] = G.O[0] + hx; tr[1] = G.O[1] + hy; tr[2] = G.O[2]; for (let b = B.thighL; b <= B.toeR; b++) { for (let i = 0; i < 9; i++) L[i] = i % 4 ? 0 : 1; with_(T, b); after(b, PARENT[b]); hung(b); } P[N * 3] = hx; P[N * 3 + 1] = hy; stand(P, hz);
}
export const LEG = { d: 0 }; // from hip to ankle (or shoulder to wrist) after the last reach
/** Puts a foot down: x, y, z of the ground under the ankle of a flat foot, f how it is tipped, y its turn, toe: how its toes are tipped. The leg follows, the knee points knee (0 .. 1) of the way from where the thigh has it to where the foot looks, and yaw further. Returns how much the leg was too short. last, most: from hip to ankle as LEG.d was the last time, and how far the knee may turn since then (0: as far as it takes); a leg that all but reaches its place in the air would else snap straight. */
export function put(side, x, y, z, f, turn, toe, knee = 0.7, yaw = 0, last = 0, most = 0, up = 0, over = 0) {
  let lo = 0, hi = 9; if (most && last) { const u = G.LT * G.LT + G.LS * G.LS, v = 2 * G.LT * G.LS, k = Math.acos(Math.max(-1, Math.min(1, (last * last - u) / v))); hi = Math.sqrt(u + v * Math.cos(Math.max(0, k - most))); lo = Math.sqrt(u + v * Math.cos(Math.min(2.7, k + most))); }
  const leg = side > 0 ? B.thighL : B.thighR, b = leg + 2, c = Math.cos(turn), s = Math.sin(turn); ankle(f, G2); /* the ground under the foot: ahead of it, to its left and straight up. up, over: how much it rises ahead and to the left (rise over run) */ const u1 = 1 / Math.sqrt(1 + up * up), f0 = c * u1, f1 = s * u1, f2 = up * u1, d0 = over * f2, l0_ = -s - d0 * f0, l1_ = c - d0 * f1, l2_ = over - d0 * f2, u2 = 1 / hypot(l0_, l1_, l2_), l0 = l0_ * u2, l1 = l1_ * u2, l2 = l2_ * u2, n0 = f1 * l2 - f2 * l1, n1 = f2 * l0 - f0 * l2, n2 = f0 * l1 - f1 * l0; const far = reach(leg, x + f0 * G2[0] + n0 * G2[1], y + f1 * G2[0] + n1 * G2[1], z + f2 * G2[0] + n2 * G2[1], 1, wrapHalf(turn - Math.atan2(rm[leg * 9 + 3], rm[leg * 9])) * knee + yaw, lo, hi), r = b * 9, t = r + 9, cf = Math.cos(f), sf = Math.sin(f), ct = Math.cos(toe), st = Math.sin(toe), o = G.HANG[b + 1], j = b * 3;
  rm[r] = f0 * cf - n0 * sf; rm[r + 1] = l0; rm[r + 2] = f0 * sf + n0 * cf; rm[r + 3] = f1 * cf - n1 * sf; rm[r + 4] = l1; rm[r + 5] = f1 * sf + n1 * cf; rm[r + 6] = f2 * cf - n2 * sf; rm[r + 7] = l2; rm[r + 8] = f2 * sf + n2 * cf; rm[t] = f0 * ct - n0 * st; rm[t + 1] = l0; rm[t + 2] = f0 * st + n0 * ct; rm[t + 3] = f1 * ct - n1 * st; rm[t + 4] = l1; rm[t + 5] = f1 * st + n1 * ct; rm[t + 6] = f2 * ct - n2 * st; rm[t + 7] = l2; rm[t + 8] = f2 * st + n2 * ct;
  for (let i = 0; i < 3; i++) tr[j + 3 + i] = tr[j + i] + rm[r + i * 3] * o[0] + rm[r + i * 3 + 1] * o[1] + rm[r + i * 3 + 2] * o[2]; return far;
}
/** After fk: how a planted foot (as for put) has to be tipped so that the leg is long enough: behind the body the heel comes up, in front the toes do (ball: the heel there too, as on the way down a stair). That is what people do before they go down in the knees. */
export function tiptoe(side, x, y, z, f, turn, ball = false) {
  const leg = (side > 0 ? B.thighL : B.thighR) * 3, c = Math.cos(turn), s = Math.sin(turn), L = (G.LT + G.LS) * 0.996, far = (a) => { ankle(a, G2); return hypot(x + c * G2[0] - tr[leg], y + s * G2[0] - tr[leg + 1], z + G2[1] - tr[leg + 2]) - L; };
  let d = far(f); if (d <= 0) return f; const way = ball || (tr[leg] - x) * c + (tr[leg + 1] - y) * s > 0 ? 0.05 : -0.05, n = way > 0 ? Math.ceil((1 - f) / 0.05) : Math.ceil((f + 0.42) / 0.05); let best = f, low = d; for (let i = 1, a = f; i <= n; i++) { a += way; const e = far(a); if (e <= 0) return a - (way * -e) / (d - e); if (e < low) { low = e; best = a; } d = e; } return best;
}
const wrapHalf = (a) => ((a + Math.PI * 3) % TAU) - Math.PI;
/** Everything in one go: the bones, the feet to where the pose wants them, the hands to what they hold, then a whole row. full: false leaves the texels of the face alone. T: turns the angles of P come on top of. */
export function solve(P, out, at = 0, full = true, build, T = null) { fk(P, build, T); const dz = P[N * 3 + 2]; for (let i = 0; i < 2; i++) { const g = FEET + i * 6; put(i ? -1 : 1, P[g], P[g + 1], P[g + 2] - dz, P[g + 3], P[g + 4], P[g + 5], T ? 0 : 0.7); } hang(P, dz); if (full) hands(P, out, at); return emit(out, at, dz, P); }
const OUT = 0.5; // how far the elbow of an arm that holds something is turned out
/** After fk: arms that hold on to something reach for it, and the shoulder goes along. dz: how far the hips are shifted. */
export function hang(P, dz) { for (let i = 0; i < 2; i++) { const g = GRAB + i * 4, k = P[g + 3]; if (k < 0.01) continue; const a = i ? B.armR : B.armL, j = (a + 2) * 3, o2 = (i ? -OUT : OUT) * (1 - 0.75 * Math.min(1, P[RIDE + i])) /* the elbow goes back, out and down, never into the ribs; with the hand in a pocket it stays close */; let x = P[g], y = P[g + 1], z = P[g + 2] - dz * k; if (P[RIDE + i] > 0.01) { const q = Math.min(1, P[RIDE + i] / k), u = x - G.O[0] * k, v = y - G.O[1] * k, t = P[g + 2] - G.O[2] * k; x += (tr[0] * k + rm[0] * u + rm[1] * v + rm[2] * t - x) * q; y += (tr[1] * k + rm[3] * u + rm[4] * v + rm[5] * t - y) * q; z += (tr[2] * k + rm[6] * u + rm[7] * v + rm[8] * t - z) * q; } if (k < 0.999) { // half way there: round the shoulder, not through it, so that the elbow keeps its side
      const s = a * 3, sx = tr[s], sy = tr[s + 1], sz = tr[s + 2], u = tr[j] - sx, v = tr[j + 1] - sy, q = tr[j + 2] - sz, e = x / k - sx, f = y / k - sy, h = z / k - sz, l = hypot(u, v, q) || 1, m = hypot(e, f, h) || 1, c = Math.max(-1, Math.min(1, (u * e + v * f + q * h) / l / m)), o = Math.acos(c), r = l + (m - l) * k; let p = 1 - k, t = k; if (o > 0.05) { const n = Math.sin(Math.min(o, 3)); p = Math.sin((1 - k) * o) / n; t = Math.sin(k * o) / n; }
      let X = (u / l) * p + (e / m) * t, Y = (v / l) * p + (f / m) * t, Z = (q / l) * p + (h / m) * t; if (c < -0.8) X += (-0.8 - c) * 5 * p * t; const n = r / (hypot(X, Y, Z) || 1); x = sx + X * n; y = sy + Y * n; z = sz + Z * n;
    } reach(a, x, y, z, -1, 0, 0, 9, o2); shrug(i, P, k); reach(a, x, y, z, -1, 0, 0, 9, o2); } }
const CA9 = new Float64Array(9), CD9 = new Float64Array(9);
/** After hang: upper arms and forearms turn no faster against the chest than `most` (radians since the last time), whatever two poses and a hand on its way make of them. M: 36 numbers of his own, how they were then; fresh: there is no last time. */
export function calm(M, most, fresh) {
  const c = B.chest * 9, A = CA9, E = CD9; for (let n = 0; n < 4; n++) {
    const b = n < 2 ? B.armL + n : B.armR + n - 2, r = b * 9, m = n * 9; let t = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const v = (A[i * 3 + j] = rm[c + i] * rm[r + j] + rm[c + 3 + i] * rm[r + 3 + j] + rm[c + 6 + i] * rm[r + 6 + j]); t += v * M[m + i * 3 + j]; }
    const q = Math.max(-1, Math.min(1, (t - 1) / 2)); if (!fresh && q < Math.cos(Math.min(3, most))) {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) E[i * 3 + j] = A[i * 3] * M[m + j * 3] + A[i * 3 + 1] * M[m + j * 3 + 1] + A[i * 3 + 2] * M[m + j * 3 + 2]; let x = E[7] - E[5], y = E[2] - E[6], z = E[3] - E[1], l = hypot(x, y, z);
      if (l < 0.02) { const k = E[0] > E[4] ? (E[0] > E[8] ? 0 : 2) : E[4] > E[8] ? 1 : 2; x = E[k] + (k === 0); y = E[3 + k] + (k === 1); z = E[6 + k] + (k === 2); l = hypot(x, y, z) || 1; } x /= l; y /= l; z /= l;
      const s = Math.sin(most), o = Math.cos(most), k = 1 - o, a0 = o + k * x * x, a1 = k * x * y - z * s, a2 = k * x * z + y * s, a3 = k * x * y + z * s, a4 = o + k * y * y, a5 = k * y * z - x * s, a6 = k * x * z - y * s, a7 = k * y * z + x * s, a8 = o + k * z * z;
      for (let j = 0; j < 3; j++) { const u = M[m + j], v = M[m + 3 + j], w = M[m + 6 + j]; A[j] = a0 * u + a1 * v + a2 * w; A[3 + j] = a3 * u + a4 * v + a5 * w; A[6 + j] = a6 * u + a7 * v + a8 * w; } for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rm[r + i * 3 + j] = rm[c + i * 3] * A[j] + rm[c + i * 3 + 1] * A[3 + j] + rm[c + i * 3 + 2] * A[6 + j];
      if (n & 1) hung(b + 1); else { hung(b + 1); hung(b + 2); }
    } for (let i = 0; i < 9; i++) M[m + i] = A[i];
  }
}
/** The four texels after the bones: lids, eyes (across, up), smile, then six pairs of a face shape and how much of it (see face.js); at rest here. */
export function hands(P, out, at = 0) { const k = at + FACE; if (k + 16 <= out.length) out.fill(0, k, k + 16); }
/** Where a joint is after fk. */
export const joint = (b, o = [0, 0, 0]) => { o[0] = tr[b * 3]; o[1] = tr[b * 3 + 1]; o[2] = tr[b * 3 + 2]; return o; };
const M9 = new Float64Array(9);
/** Turns bone b by the shortest way that takes direction u to v. */
export const turnTo = (b, ux, uy, uz, vx, vy, vz) => {
  const l = hypot(ux, uy, uz) * hypot(vx, vy, vz) || 1, c = (ux * vx + uy * vy + uz * vz) / l, x = (uy * vz - uz * vy) / l, y = (uz * vx - ux * vz) / l, z = (ux * vy - uy * vx) / l, k = 1 / (1 + Math.max(-0.999, c)), m = M9, r = b * 9; m[0] = c + k * x * x; m[1] = k * x * y - z; m[2] = k * x * z + y; m[3] = k * x * y + z; m[4] = c + k * y * y; m[5] = k * y * z - x; m[6] = k * x * z - y; m[7] = k * y * z + x; m[8] = c + k * z * z;
  for (let j = 0; j < 3; j++) { const a = rm[r + j], d = rm[r + 3 + j], e = rm[r + 6 + j]; for (let i = 0; i < 3; i++) rm[r + i * 3 + j] = m[i * 3] * a + m[i * 3 + 1] * d + m[i * 3 + 2] * e; }
};
/** Two-bone reach: moves the joint at the end of a leg or an arm (root, root + 1, end = root + 2) to a point. bend: 1 knee forward, -1 elbow back; yaw turns that direction. Returns how much the target was out of reach. */
export function reach(root, x, y, z, bend = 1, yaw = 0, lo = 0, hi = 9, side = 0) {
  const h = root * 3, k = h + 3, a = h + 6, hx = tr[h], hy = tr[h + 1], hz = tr[h + 2], kx = tr[k] - hx, ky = tr[k + 1] - hy, kz = tr[k + 2] - hz, ax = tr[a] - tr[k], ay = tr[a + 1] - tr[k + 1], az = tr[a + 2] - tr[k + 2], la = hypot(kx, ky, kz), lb = hypot(ax, ay, az);
  let dx = x - hx, dy = y - hy, dz = z - hz; const far = hypot(dx, dy, dz) || 1e-6, d = (LEG.d = Math.max(Math.abs(la - lb) + 0.03, lo, Math.min((la + lb) * 0.9985, hi, far))); dx /= far; dy /= far; dz /= far;
  const r = root * 9; let px = rm[r] * bend, py = rm[r + 3] * bend, pz = rm[r + 6] * bend; if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), u = px; px = u * c - py * s; py = u * s + py * c; } if (side) { py += side; pz -= Math.abs(side) * 0.6; } const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const pl = hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
  const c = (la * la + d * d - lb * lb) / (2 * la * d), s = Math.sqrt(Math.max(0, 1 - c * c)), nx = (dx * c + px * s) * la, ny = (dy * c + py * s) * la, nz = (dz * c + pz * s) * la, ex = dx * d, ey = dy * d, ez = dz * d;
  turnTo(root, kx, ky, kz, nx, ny, nz); turnTo(root + 1, ax, ay, az, ex - nx, ey - ny, ez - nz); tr[k] = hx + nx; tr[k + 1] = hy + ny; tr[k + 2] = hz + nz;
  const mx = hx + ex - tr[a], my = hy + ey - tr[a + 1], mz = hz + ez - tr[a + 2]; for (let b = root + 2; b < N && b <= root + (root > 10 ? 3 : 2); b++) { tr[b * 3] += mx; tr[b * 3 + 1] += my; tr[b * 3 + 2] += mz; } return far - d;
}
/** Turns a foot on the spot around the ball of the foot (the joint after it). */
export function spin(b, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const r of [b * 9, b * 9 + 9]) for (let j = 0; j < 3; j++) { const u = rm[r + j], v = rm[r + 3 + j]; rm[r + j] = u * c - v * s; rm[r + 3 + j] = u * s + v * c; } const t = b * 3, x = tr[t + 3] - tr[t], y = tr[t + 4] - tr[t + 1]; tr[t + 3] = tr[t] + x * c - y * s; tr[t + 4] = tr[t + 1] + x * s + y * c; }
const pt = (b, x, y, z) => { const r = b * 9, j = G.JOINT[b]; return [0, 1, 2].map((i) => tr[b * 3 + i] + rm[r + i * 3] * (x - j[0]) + rm[r + i * 3 + 1] * (y - j[1]) + rm[r + i * 3 + 2] * (z - j[2])); };
/** After fk: the middle of the closed hand (1 left, -1 right), where the handle of what it holds runs through it: so far down from the wrist, and from there inwards to the palm. */
export const GRIP = [0.076, 0.024];
export function palm(side, o = [0, 0, 0]) { const b = side > 0 ? B.handL : B.handR, r = b * 9, y = side * (SA * GRIP[0] - CA * GRIP[1]), z = -CA * GRIP[0] - SA * GRIP[1]; for (let i = 0; i < 3; i++) o[i] = tr[b * 3 + i] + rm[r + i * 3 + 1] * y + rm[r + i * 3 + 2] * z; return o; }
/** The lowest point of the soles: heels, balls and tips of the feet. */
export function lowest() { let m = 9; for (const s of [1, -1]) { const f = s > 0 ? B.footL : B.footR, y = s * (G.half + 0.005); m = Math.min(m, pt(f, -G.heel, y, 0)[2], pt(f, G.ball, y, 0)[2], pt(f + 1, G.tip, y, 0)[2]); } return m; }
/** How far one full cycle carries the body, so that a planted foot does not slide. */
export const stride = (kind, o) => STEP[kind === 'run' ? 1 : 0] * (o?.size ?? 1);
/** Where a bone is after the last solve: place of a point given in the rest pose. */
export const where = (b, x, y, z) => pt(b, x, y, z);
/** The bones as fk leaves them, for whoever works a body out in another way (src/walk/play/folk/tumble.js): rm a turn per bone, tr the place of its joint, OFF: seen from PARENT, of the body whose turn it is. */
export const bones = { rm, tr, get OFF() { return G.OFF; } };
