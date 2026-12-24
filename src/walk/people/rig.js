// The skeleton of a person and how it moves. x forward, y left, z up, metres, for somebody 1.78 m tall. The rest pose has the arms a little out.
// A step begins at the foot: where it stands, how it rolls from the heel over the ball to the toes, how it swings. Hips and knees follow from that and are
// checked against measured human gait (thigh, knee and ankle of every pose lie within a few degrees of it), so that a planted foot stands still by itself.
export const ARM = Math.PI / 8, SH = [-0.012, 0.172, 1.392], HIP = [0, 0.092, 0.93], KNEE = [0.006, 0.098, 0.5], ANK = [-0.012, 0.102, 0.085], TOE = [0.115, 0.108, 0.03], UP = 0.285, FORE = 0.255;
const along = (l) => [SH[0], SH[1] + Math.sin(ARM) * l, SH[2] - Math.cos(ARM) * l], mir = (p) => [p[0], -p[1], p[2]];
// name, parent, joint
export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, toeL: 14, thighR: 15, shinR: 16, footR: 17, toeR: 18 };
export const JOINT = [[0, 0, 0.98], [-0.005, 0, 1.08], [-0.01, 0, 1.24], [-0.028, 0, 1.49], [-0.012, 0, 1.575], SH, along(UP), along(UP + FORE), mir(SH), mir(along(UP)), mir(along(UP + FORE)), HIP, KNEE, ANK, TOE, mir(HIP), mir(KNEE), mir(ANK), mir(TOE)];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17], N = JOINT.length, D = Math.PI / 180;
const OFF = JOINT.map((j, i) => (PARENT[i] < 0 ? j : j.map((v, k) => v - JOINT[PARENT[i]][k])));

/** A pose: three angles per bone (about x, y, z; applied z, y, x) in radians, then the shift of the hips, how far the left and the right hand are closed (0 flat, 1 a fist),
 *  for the left and the right foot where it goes: x, y, height, tip (forward over the ball, back on the heel), turn, tip of the toes, and for the left and the right hand a place
 *  it holds on to: x, y, z of the wrist above the ground between the feet, and how much it does (0 .. 1). */
export const FEET = N * 3 + 5, GRAB = FEET + 12, SIZE = GRAB + 8, pose = () => new Float32Array(SIZE);
const grip = (P, l, r = l) => { P[N * 3 + 3] = l; P[N * 3 + 4] = r; };
const mix = (a, b, k, out) => { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; };
export { mix };

// ---------------------------------------------------------------- one step
const LT = Math.hypot(KNEE[0] - HIP[0], KNEE[1] - HIP[1], KNEE[2] - HIP[2]), LS = Math.hypot(ANK[0] - KNEE[0], ANK[1] - KNEE[1], ANK[2] - KNEE[2]), ROLL = 46 * D, TAU = Math.PI * 2, STEP = [1.42, 2.1]; // thigh, shin; from here on the toes lift too; metres per cycle at size 1, walking and running
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), limit = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Where the ankle is over a foot that stands at 0 and is tipped by a: on its heel, on the ball, at last on the tips of the toes. o: x, z. */
export function ankle(a, o) {
  const c = Math.cos(a), s = Math.sin(a); if (a < 0) { o[0] = -0.063 + 0.063 * c + 0.085 * s; o[1] = -0.063 * s + 0.085 * c; return o; }
  const t = Math.max(0, a - ROLL), ct = Math.cos(t), st = Math.sin(t); o[0] = 0.207 - 0.08 * ct + 0.03 * st - 0.127 * c + 0.055 * s; o[1] = 0.08 * st + 0.03 * ct + 0.127 * s + 0.055 * c; return o;
}
const reachOf = (knee) => Math.sqrt(LT * LT + LS * LS + 2 * LT * LS * Math.cos(knee * D)); // from hip to ankle with a bent knee
/** Thigh and knee for an ankle x in front of the hip and z below it, in degrees. */
function bend(x, z, o) { const d = Math.min(Math.hypot(x, z), (LT + LS) * 0.9995); o[1] = Math.acos(limit((d * d - LT * LT - LS * LS) / (2 * LT * LS), -1, 1)) / D; o[0] = (Math.atan2(x, z) + Math.acos(limit((LT * LT + d * d - LS * LS) / (2 * LT * d), -1, 1))) / D; return o; }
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
    ankle(Q.fo * D, A2); Q.h = Math.min(A2[1] + Math.sqrt(Math.max(0.2, reachOf(30 - 9 * k) ** 2 - (Q.X - S * d + A2[0]) ** 2)), 0.09 + Math.sqrt(reachOf(17) ** 2 - (Q.X - 0.013) ** 2));
  } else { Q.d = 0.655 - 0.03 * S; Q.X = 0.243 * S; Q.fs = -(8 + 9 * S) * push; Q.fo = (42 + 14 * S) * push; const x = Q.X - 0.045; Q.top = 0.916; Q.h = Math.min(Q.top - 0.006, 0.1 - 0.003 * S + Math.sqrt(reachOf(6) ** 2 - x * x)); }
  standing(Q.d); ankle(Q.fo * D, A2); bend(F.x + A2[0], hipAt(Q.d) - A2[1], B2); Q.t0 = B2[0]; Q.k0 = B2[1]; standing(0); ankle(Q.fs * D, A2); bend(F.x + A2[0], hipAt(0) - A2[1], B2); Q.t1 = B2[0]; Q.k1 = B2[1];
}
/** The foot at time p (0 the heel comes down): F.x, F.l how far off the ground, F.f how it is tipped, degrees. In the air thigh and knee swing like pendulums and carry it. */
function footAt(p) {
  p -= Math.floor(p); if (p < Q.d) return standing(p); const u = (p - Q.d) / (1 - Q.d), k = Q.k, S = Q.S; let t, n;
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
  const c = Math.cos(ph * TAU), s1 = Math.sin((ph + 0.03) * TAU), yaw = (run ? 8 + 2 * k : 5.5 * k) * c, tilt = (run ? 4.5 : 4.2) * s1 * sway, lean = run ? 7.5 + 4 * k : 1.5 + 1.2 * k, pitch = run ? 8 + 3 * k : 2, stoop = o.stoop || 0; P[N * 3 + 2] = hipAt(((ph % 1) + 1) % 1) - HIP[2];
  for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; footAt(ph + i * 0.5); const f = F.f, l = F.l, x = F.x, lie = f > 0 ? Math.max(0, f - 46) : f, toe = lie + ((f > 0 ? f * 0.45 : f * 1.15) - lie) * smooth(l / 0.05); goal(P, s, x, s * wide, l, f, s * (run ? 3 : 6), toe); ankle(f * D, A2); bend(x + A2[0], P[N * 3 + 2] + HIP[2] - l - A2[1], B2); legs(P, s, B2[0] + pitch, B2[1], B2[1] - B2[0] - f, f - toe, run ? 0 : -1.5); }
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
/** Arms in the pockets of a coat. */
export function pockets(P) { arms(P, 1, -9, 40, 15, -18); arms(P, -1, -9, 40, 15, -18); grip(P, 0.5); return P; }
export function sit(t, P = pose(), o = {}) { const w = Math.PI / 15, br = Math.sin(t * w * 7 + (o.seed || 0)); P.fill(0); sitLegs(P); set(P, B.pelvis, 0, -8, 0); set(P, B.spine, 0, 6, 0); set(P, B.chest, 0, 6 - 0.6 * br, 0); set(P, B.neck, 0, 4, 0); set(P, B.head, 0, 0, 7 * Math.sin(t * w + (o.seed || 0)) + 3 * Math.sin(t * w * 2)); arms(P, 1, 24, 52, 7, -16); arms(P, -1, 24, 54, 7, -16); grip(P, 0.28); P[N * 3] = P[N * 3 + 1] = 0; if (!seat) { P[N * 3 + 2] = 0; fk(P); stand(P); for (let i = 0; i < 2; i++) P[FEET + i * 6 + 2] = P[FEET + i * 6 + 3] = P[FEET + i * 6 + 5] = 0; seat = P.slice(N * 3 + 2); } P[N * 3 + 2] = seat[0]; for (let i = FEET; i < SIZE; i++) P[i] = seat[i - N * 3 - 2]; return P; }
const sitLegs = (P) => { legs(P, 1, 86, 88, 2, 0, 5); legs(P, -1, 86, 86, 0, 0, 5); }; let seat = null; // hips and feet of somebody who sits, worked out once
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
/** On a bicycle; the origin is the ground between the wheels, x forward. ph: turn of the crank, 0 = left pedal on top. down: waiting with the left foot on the asphalt. Writes the finished bones. */
export const BIKE = { seat: [-0.27, 0.97], crank: [-0.06, 0.29, 0.17], grip: [0.27, 0.29, 1.06], pedal: 0.125 };
export function ride(ph, P, out, at = 0, down = false) {
  const lift = down ? 0.02 : 0.075, w = ph * 2 * Math.PI, c = Math.cos(w); P.fill(0); for (const [s, q] of [[1, w], [-1, w + Math.PI]]) legs(P, s, 58 + 20 * Math.cos(q), 74, 74 - 58 - 20 * Math.cos(q) - 9 - 7 * Math.sin(q + 0.8), 0, 4);
  set(P, B.pelvis, down ? 3 : 1.4 * c, 15, 0); set(P, B.spine, down ? -2 : -1.2 * c, 11, 0); set(P, B.chest, 0, 7, 0); set(P, B.neck, 0, -9, 0); set(P, B.head, 0, -17, down ? 14 : 0); for (const s of [1, -1]) { arms(P, s, 56, 42, 13); set(P, s > 0 ? B.foreL : B.foreR, 0, -42, -s * 36); set(P, s > 0 ? B.handL : B.handR, 0, -4, -s * 40); }
  grip(P, 0.95); P[N * 3] = BIKE.seat[0] + (down ? 0.1 : 0.02); P[N * 3 + 1] = down ? 0.07 : 0; fk(P); for (const [s, root, q] of [[1, B.thighL, w], [-1, B.thighR, w + Math.PI]]) { if (down && s > 0) reach(root, -0.1, 0.33, 0.135 - lift, 1, 0.15); else reach(root, BIKE.crank[0] + Math.sin(q) * BIKE.crank[2] - 0.115, s * BIKE.pedal, BIKE.crank[1] + Math.cos(q) * BIKE.crank[2] + 0.122 - lift, 1); }
  for (const s of [1, -1]) reach(s > 0 ? B.armL : B.armR, BIKE.grip[0] - 0.085, s * BIKE.grip[1], BIKE.grip[2] + 0.03 - lift, -1, -s * 0.7); emit(out, at, lift); hands(P, out, at); return lift;
}
/** Holding on to a pole in front, a little to the right: the hand stays there while the body sways. */
export const POLE = [0.4, -0.13, 1.32];
export function hold(P) { P[N * 3 + 4] = 0.97; set(P, B.armR, 8, -48, 4); set(P, B.foreR, 0, -46, 8); set(P, B.handR, 0, -4, 0); grab(P, -1, POLE[0] - 0.075, POLE[1], POLE[2], 1); return P; }
/** A hand holds on to a point: x, y, z of the wrist. */
export const grab = (P, side, x, y, z, k = 1) => { const g = GRAB + (side > 0 ? 0 : 4); P[g] = x * k; P[g + 1] = y * k; P[g + 2] = z * k; P[g + 3] = k; }; // the place times the share, so that two poses can be mixed
/** A phone held out for a picture. */
export function selfie(P) { P[N * 3 + 3] = 0.6; set(P, B.armL, -8, -74, 22); set(P, B.foreL, 0, -14, 0); set(P, B.handL, 0, -8, 0); return P; }
/** A bag on the right shoulder: that arm stays close. */
export function bag(P) { P[N * 3 + 4] = 0.8; set(P, B.armR, -10, 6, 0); set(P, B.foreR, 0, -72, 24); return P; }
/** In the air. v: speed upwards in units of the jump (1 off the ground, 0 at the top, -1 coming down), run: 0 on the spot .. 1 over a gap, lead: which leg goes first. */
export function air(P = pose(), v = 0, run = 0, lead = 1) {
  P.fill(0); const up = smooth((v - 0.25) / 0.75), down = smooth((-v - 0.2) / 0.8), top = 1 - up - down, m = (a, b, c) => a * up + b * top + c * down; for (const s of [1, -1]) { const f = s === lead ? 1 : -1; // off the ground stretched to the toes, knees up at the top, legs reaching for the ground
    legs(P, s, m(4 + run * (f > 0 ? 58 : -26), 34 + 6 * f + run * (f > 0 ? 34 : -44), 24 + run * (f > 0 ? 20 : -12)), m(8 + run * (f > 0 ? 62 : 14), 62 + 8 * f + run * (f > 0 ? -8 : 0), 30 + run * (f > 0 ? -14 : 46)), m(-38 + run * (f > 0 ? 36 : 0), -16, 4 - run * (f > 0 ? -8 : 20)), m(run * 10, 0, 0), 2);
    arms(P, s, m(62 - run * (f > 0 ? 88 : 14), 44 - run * 40 * f, 26 - run * 26 * f), m(38 + 40 * run, 46 + 30 * run, 40 + 20 * run), m(14, 30, 34), -10); }
  set(P, B.pelvis, 0, m(2, 12, 8) + 6 * run, 0); set(P, B.spine, 0, m(-3, 11, 7), 5 * run * lead * (up - down)); set(P, B.chest, 0, m(-3, 7, 5), 8 * run * lead * up); set(P, B.neck, 0, m(-2, -4, 2), 0); set(P, B.head, 0, m(-5, -6, 6), 0); grip(P, 0.2 + 0.3 * run); P[N * 3] = P[N * 3 + 1] = 0; P[N * 3 + 2] = m(0.05, 0.02, -0.02); fk(P); stand(P, P[N * 3 + 2]); return P;
}

const rm = new Float64Array(N * 9), tr = new Float64Array(N * 3), L = new Float64Array(9);
/** Forward kinematics into rm (a turn per bone) and tr (where each joint is). */
export function fk(P) {
  for (let b = 0; b < N; b++) {
    const ax = P[b * 3], ay = P[b * 3 + 1], az = P[b * 3 + 2], cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az), r = b * 9, p = PARENT[b], o = OFF[b];
    L[0] = cz * cy; L[1] = cz * sy * sx - sz * cx; L[2] = cz * sy * cx + sz * sx; L[3] = sz * cy; L[4] = sz * sy * sx + cz * cx; L[5] = sz * sy * cx - cz * sx; L[6] = -sy; L[7] = cy * sx; L[8] = cy * cx;
    if (p < 0) { for (let i = 0; i < 9; i++) rm[r + i] = L[i]; for (let i = 0; i < 3; i++) tr[i] = o[i] + (i < 2 ? P[N * 3 + i] : 0); continue; }
    const q = p * 9; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) rm[r + i * 3 + j] = rm[q + i * 3] * L[j] + rm[q + i * 3 + 1] * L[3 + j] + rm[q + i * 3 + 2] * L[6 + j]; tr[b * 3 + i] = tr[p * 3 + i] + rm[q + i * 3] * o[0] + rm[q + i * 3 + 1] * o[1] + rm[q + i * 3 + 2] * o[2]; }
  }
}
/** out: 12 numbers per bone (three rows of a 3x4 matrix that takes the rest pose to this one), lifted by dz. */
export function emit(out, at = 0, dz = 0) {
  for (let b = 0; b < N; b++) { const r = b * 9, j = JOINT[b], k = at + b * 12; for (let i = 0; i < 3; i++) { out[k + i * 4] = rm[r + i * 3]; out[k + i * 4 + 1] = rm[r + i * 3 + 1]; out[k + i * 4 + 2] = rm[r + i * 3 + 2]; out[k + i * 4 + 3] = tr[b * 3 + i] - (rm[r + i * 3] * j[0] + rm[r + i * 3 + 1] * j[1] + rm[r + i * 3 + 2] * j[2]) + (i === 2 ? dz : 0); } }
  return dz;
}
const G2 = [0, 0];
/** After fk: writes down where the feet are (see pose()), for poses that are given by angles. dz: how far the hips are shifted; left out: so that the lowest foot stands at 0. */
function stand(P, dz = -lowest()) {
  P[N * 3 + 2] = dz; for (let i = 0; i < 2; i++) { const b = i ? B.footR : B.footL, r = b * 9, t = r + 9, j = b * 3, g = FEET + i * 6, f = Math.atan2(-rm[r + 6], Math.hypot(rm[r], rm[r + 3])), y = Math.atan2(-rm[r + 1], rm[r + 4]); ankle(f, G2); P[g] = tr[j] - Math.cos(y) * G2[0]; P[g + 1] = tr[j + 1] - Math.sin(y) * G2[0]; P[g + 2] = tr[j + 2] + dz - G2[1]; P[g + 3] = f; P[g + 4] = y; P[g + 5] = Math.atan2(-rm[t + 6], Math.hypot(rm[t], rm[t + 3])); }
}
/** Puts a foot down: x, y, z of the ground under the ankle of a flat foot, f how it is tipped, y its turn, toe: how its toes are tipped. The leg follows. Returns how much the leg was too short. */
export function put(side, x, y, z, f, turn, toe) {
  const leg = side > 0 ? B.thighL : B.thighR, b = leg + 2, c = Math.cos(turn), s = Math.sin(turn); ankle(f, G2); const far = reach(leg, x + c * G2[0], y + s * G2[0], z + G2[1], 1, wrapHalf(turn - Math.atan2(rm[leg * 9 + 3], rm[leg * 9]) ) * 0.7), r = b * 9, t = r + 9, cf = Math.cos(f), sf = Math.sin(f), ct = Math.cos(toe), st = Math.sin(toe), o = OFF[b + 1], j = b * 3;
  rm[r] = c * cf; rm[r + 1] = -s; rm[r + 2] = c * sf; rm[r + 3] = s * cf; rm[r + 4] = c; rm[r + 5] = s * sf; rm[r + 6] = -sf; rm[r + 7] = 0; rm[r + 8] = cf; rm[t] = c * ct; rm[t + 1] = -s; rm[t + 2] = c * st; rm[t + 3] = s * ct; rm[t + 4] = c; rm[t + 5] = s * st; rm[t + 6] = -st; rm[t + 7] = 0; rm[t + 8] = ct;
  for (let i = 0; i < 3; i++) tr[j + 3 + i] = tr[j + i] + rm[r + i * 3] * o[0] + rm[r + i * 3 + 1] * o[1] + rm[r + i * 3 + 2] * o[2]; return far;
}
const wrapHalf = (a) => ((a + Math.PI * 3) % TAU) - Math.PI;
/** Both in one go: the bones, then the feet to where the pose wants them. */
export function solve(P, out, at = 0) { fk(P); const dz = P[N * 3 + 2]; for (let i = 0; i < 2; i++) { const g = FEET + i * 6; put(i ? -1 : 1, P[g], P[g + 1], P[g + 2] - dz, P[g + 3], P[g + 4], P[g + 5]); } hang(P, dz); hands(P, out, at); return emit(out, at, dz); }
/** After fk: arms that hold on to something reach for it. dz: how far the hips are shifted. */
export function hang(P, dz) { for (let i = 0; i < 2; i++) { const g = GRAB + i * 4, k = P[g + 3]; if (k < 0.01) continue; const a = i ? B.armR : B.armL, j = (a + 2) * 3; reach(a, tr[j] * (1 - k) + P[g], tr[j + 1] * (1 - k) + P[g + 1], tr[j + 2] * (1 - k) + P[g + 2] - dz * k, -1, i ? -0.35 : 0.35); } }
/** The two texels after the bones, see skin.js: lids, eyes, smile | hands. */
export function hands(P, out, at = 0) { const k = at + N * 12; if (k + 8 > out.length) return; out.fill(0, k, k + 8); out[k + 4] = P[N * 3 + 3]; out[k + 5] = P[N * 3 + 4]; }
/** Where a joint is after fk. */
export const joint = (b, o = [0, 0, 0]) => { o[0] = tr[b * 3]; o[1] = tr[b * 3 + 1]; o[2] = tr[b * 3 + 2]; return o; };
const M9 = new Float64Array(9);
const turnTo = (b, ux, uy, uz, vx, vy, vz) => { // turns bone b by the shortest way that takes direction u to v
  const l = Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz) || 1, c = (ux * vx + uy * vy + uz * vz) / l, x = (uy * vz - uz * vy) / l, y = (uz * vx - ux * vz) / l, z = (ux * vy - uy * vx) / l, k = 1 / (1 + Math.max(-0.999, c)), m = M9, r = b * 9; m[0] = c + k * x * x; m[1] = k * x * y - z; m[2] = k * x * z + y; m[3] = k * x * y + z; m[4] = c + k * y * y; m[5] = k * y * z - x; m[6] = k * x * z - y; m[7] = k * y * z + x; m[8] = c + k * z * z;
  for (let j = 0; j < 3; j++) { const a = rm[r + j], d = rm[r + 3 + j], e = rm[r + 6 + j]; for (let i = 0; i < 3; i++) rm[r + i * 3 + j] = m[i * 3] * a + m[i * 3 + 1] * d + m[i * 3 + 2] * e; }
};
/** Two-bone reach: moves the joint at the end of a leg or an arm (root, root + 1, end = root + 2) to a point. bend: 1 knee forward, -1 elbow back; yaw turns that direction. Returns how much the target was out of reach. */
export function reach(root, x, y, z, bend = 1, yaw = 0) {
  const h = root * 3, k = h + 3, a = h + 6, hx = tr[h], hy = tr[h + 1], hz = tr[h + 2], kx = tr[k] - hx, ky = tr[k + 1] - hy, kz = tr[k + 2] - hz, ax = tr[a] - tr[k], ay = tr[a + 1] - tr[k + 1], az = tr[a + 2] - tr[k + 2], la = Math.hypot(kx, ky, kz), lb = Math.hypot(ax, ay, az);
  let dx = x - hx, dy = y - hy, dz = z - hz; const far = Math.hypot(dx, dy, dz) || 1e-6, d = Math.max(Math.abs(la - lb) + 0.03, Math.min((la + lb) * 0.9985, far)); dx /= far; dy /= far; dz /= far;
  const r = root * 9; let px = rm[r] * bend, py = rm[r + 3] * bend, pz = rm[r + 6] * bend; if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), u = px; px = u * c - py * s; py = u * s + py * c; } const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
  const c = (la * la + d * d - lb * lb) / (2 * la * d), s = Math.sqrt(Math.max(0, 1 - c * c)), nx = (dx * c + px * s) * la, ny = (dy * c + py * s) * la, nz = (dz * c + pz * s) * la, ex = dx * d, ey = dy * d, ez = dz * d;
  turnTo(root, kx, ky, kz, nx, ny, nz); turnTo(root + 1, ax, ay, az, ex - nx, ey - ny, ez - nz); tr[k] = hx + nx; tr[k + 1] = hy + ny; tr[k + 2] = hz + nz;
  const mx = hx + ex - tr[a], my = hy + ey - tr[a + 1], mz = hz + ez - tr[a + 2]; for (let b = root + 2; b < N && b <= root + (root > 10 ? 3 : 2); b++) { tr[b * 3] += mx; tr[b * 3 + 1] += my; tr[b * 3 + 2] += mz; } return far - d;
}
/** Turns a foot on the spot around the ball of the foot (the joint after it). */
export function spin(b, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const r of [b * 9, b * 9 + 9]) for (let j = 0; j < 3; j++) { const u = rm[r + j], v = rm[r + 3 + j]; rm[r + j] = u * c - v * s; rm[r + 3 + j] = u * s + v * c; } const t = b * 3, x = tr[t + 3] - tr[t], y = tr[t + 4] - tr[t + 1]; tr[t + 3] = tr[t] + x * c - y * s; tr[t + 4] = tr[t + 1] + x * s + y * c; }
const pt = (b, x, y, z) => { const r = b * 9, j = JOINT[b]; return [0, 1, 2].map((i) => tr[b * 3 + i] + rm[r + i * 3] * (x - j[0]) + rm[r + i * 3 + 1] * (y - j[1]) + rm[r + i * 3 + 2] * (z - j[2])); };
const SOLE = [[B.footL, -0.075, 0.1], [B.footL, 0.115, 0.108], [B.toeL, 0.19, 0.11], [B.footR, -0.075, -0.1], [B.footR, 0.115, -0.108], [B.toeR, 0.19, -0.11]];
export function lowest() { let m = 9; for (const [b, x, y] of SOLE) m = Math.min(m, pt(b, x, y, 0)[2]); return m; }
/** How far one full cycle carries the body, so that a planted foot does not slide. */
export const stride = (kind, o) => STEP[kind === 'run' ? 1 : 0] * (o?.size ?? 1);
/** Where a bone is after the last solve: place of a point given in the rest pose. */
export const where = (b, x, y, z) => pt(b, x, y, z);
/** The bones as fk leaves them, for whoever works a body out in another way (src/walk/play/folk/tumble.js): rm a turn per bone, tr the place of its joint. */
export const bones = { rm, tr, OFF };
