// The skeleton of a person and how it moves. x forward, y left, z up, metres, for somebody 1.78 m tall. The rest pose has the arms a little out.
// Walking and running follow joint curves of the human gait; the hips are then set so that the lowest foot touches the ground.
export const ARM = Math.PI / 8, SH = [-0.012, 0.172, 1.392], HIP = [0, 0.092, 0.93], KNEE = [0.006, 0.098, 0.5], ANK = [-0.012, 0.102, 0.085], TOE = [0.115, 0.108, 0.03], UP = 0.285, FORE = 0.255;
const along = (l) => [SH[0], SH[1] + Math.sin(ARM) * l, SH[2] - Math.cos(ARM) * l], mir = (p) => [p[0], -p[1], p[2]];
// name, parent, joint
export const B = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, handL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, toeL: 14, thighR: 15, shinR: 16, footR: 17, toeR: 18 };
export const JOINT = [[0, 0, 0.98], [-0.005, 0, 1.08], [-0.01, 0, 1.24], [-0.028, 0, 1.49], [-0.012, 0, 1.575], SH, along(UP), along(UP + FORE), mir(SH), mir(along(UP)), mir(along(UP + FORE)), HIP, KNEE, ANK, TOE, mir(HIP), mir(KNEE), mir(ANK), mir(TOE)];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 13, 0, 15, 16, 17], N = JOINT.length, D = Math.PI / 180;
const OFF = JOINT.map((j, i) => (PARENT[i] < 0 ? j : j.map((v, k) => v - JOINT[PARENT[i]][k])));

/** A pose: three angles per bone (about x, y, z; applied z, y, x) in radians, then the shift of the hips and how far the left and the right hand are closed (0 flat, 1 a fist). */
export const pose = () => new Float32Array(N * 3 + 5);
const grip = (P, l, r = l) => { P[N * 3 + 3] = l; P[N * 3 + 4] = r; };
const mix = (a, b, k, out) => { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; };
export { mix };
// periodic curve through [phase, value] keys
const curve = (keys) => { const n = keys.length; return (p) => { p -= Math.floor(p); let i = n - 1; while (i > 0 && keys[i][0] > p) i--; if (keys[0][0] > p) i = n - 1; const at = (k) => { const q = keys[((k % n) + n) % n], w = Math.floor(k / n); return [q[0] + w, q[1]]; }, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); if (p < b[0]) p += 1; if (keys[0][0] > p - 1 && i === n - 1 && p < b[0]) p += 1; const h = c[0] - b[0], t = (p - b[0]) / h, m0 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1; }; };
const W = { hip: curve([[0, 27], [0.12, 22], [0.3, 5], [0.5, -12], [0.6, -8], [0.72, 14], [0.86, 29], [0.95, 29]]), knee: curve([[0, 4], [0.08, 13], [0.16, 17], [0.3, 8], [0.4, 5], [0.5, 10], [0.6, 36], [0.7, 60], [0.8, 48], [0.9, 16], [0.97, 3]]), ank: curve([[0, 1], [0.07, -6], [0.16, 0], [0.3, 6], [0.44, 10], [0.54, 0], [0.62, -17], [0.72, -7], [0.82, 1], [0.93, 2]]), toe: curve([[0, 0], [0.38, 0], [0.5, 14], [0.6, 30], [0.68, 6], [0.76, 0]]) };
const R = { hip: curve([[0, 38], [0.12, 22], [0.34, -21], [0.45, -18], [0.6, 22], [0.76, 54], [0.9, 49]]), knee: curve([[0, 16], [0.12, 40], [0.24, 28], [0.34, 15], [0.46, 48], [0.6, 98], [0.74, 82], [0.88, 34]]), ank: curve([[0, 4], [0.14, 20], [0.26, 6], [0.36, -24], [0.5, -10], [0.7, 0], [0.88, 4]]), toe: curve([[0, 0], [0.2, 0], [0.32, 28], [0.4, 8], [0.5, 0]]) };
const set = (P, b, x, y, z) => { P[b * 3] = x * D; P[b * 3 + 1] = y * D; P[b * 3 + 2] = z * D; };
function arms(P, side, fwd, elbow, out = 5, twist = 0) { const s = side > 0 ? 1 : -1, a = side > 0 ? B.armL : B.armR; set(P, a, -s * (22.5 - out), -fwd, twist * s); set(P, a + 1, 0, -elbow, 0); set(P, a + 2, 0, -4, 0); }
const legs = (P, side, hip, knee, ank, toe, out = 0) => { const a = side > 0 ? B.thighL : B.thighR; set(P, a, side * out, -hip, 0); set(P, a + 1, 0, knee, 0); set(P, a + 2, -side * out, -ank, side * 5); set(P, a + 3, 0, -toe, 0); };
export function gait(kind, ph, P = pose(), o = {}) {
  const G = kind === 'run' ? R : W, run = kind === 'run', q = o.size ?? 1, sway = o.sway ?? 1; for (const [s, p] of [[1, ph], [-1, ph + 0.5]]) legs(P, s, G.hip(p) * q, G.knee(p) * (0.5 + 0.5 * q), G.ank(p), G.toe(p), run ? 0 : -1.5);
  const c = Math.cos(ph * 2 * Math.PI), s1 = Math.sin(ph * 2 * Math.PI), yaw = (run ? 9 : 6) * c * q, tilt = (run ? 5 : 4.5) * s1 * sway, lean = run ? 9 : 2.5;
  set(P, B.pelvis, tilt, run ? 7 : 2, -yaw); set(P, B.spine, -tilt * 0.8, lean * 0.4, yaw * 0.9); set(P, B.chest, -tilt * 0.35, lean * 0.4, yaw * 0.95); set(P, B.neck, 0, -lean * 0.35, -yaw * 0.5); set(P, B.head, tilt * 0.15, -lean * 0.4, -yaw * 0.35);
  const sw = (k, lag = 0) => Math.cos((ph + k) * 2 * Math.PI - 0.25 - lag); grip(P, run ? 0.78 : 0.3); // elbow and wrist follow the shoulder a moment later, the hands swing a little toward the middle
  for (const [s, k] of [[1, 0.5], [-1, 0]]) { const f = sw(k), e = sw(k, 0.5), h = sw(k, 1.5), hand = (s > 0 ? B.handL : B.handR) * 3; if (run) { arms(P, s, 3 + 41 * f, 95 + 15 * e, 8, -11 - 5 * f); P[hand + 1] = (-6 - 7 * h) * D; } else { arms(P, s, 1.5 + (f > 0 ? 19 : 22) * f * q, 13 + 14 * Math.max(0, e + 0.25) * q, 6 + (o.arm || 0), -2 - 5 * f); P[hand + 1] = (-3 - 7 * h * q) * D; } }
  P[N * 3] = 0; P[N * 3 + 1] = (run ? 0.012 : 0.022) * s1 * sway; P[N * 3 + 2] = run ? 0.05 * (0.5 - 0.5 * Math.cos(4 * Math.PI * (ph - 0.18))) : 0; return P;
}
export function still(t, P = pose(), o = {}) { // standing, the weight moving slowly from one leg to the other
  const w = Math.PI / 15, k0 = Math.sin(t * w * 2 + (o.seed || 0)) * 0.7 + Math.sin(t * w + (o.seed || 0) * 2) * 0.3, k = (k0 * 1.02) / Math.sqrt(0.05 + k0 * k0), br = Math.sin(t * w * 7), u = (o.lean ?? 1) * k, lf = Math.max(0, -u), rt = Math.max(0, u); // long on one leg, then over to the other: the hip sinks on the free side and the shoulders answer
  legs(P, 1, 2 + 6 * lf, 3 + 12 * lf, 1 + 6 * lf, 0, 3); legs(P, -1, 1 + 6 * rt, 3 + 12 * rt, 1 + 6 * rt, 0, 3); set(P, B.pelvis, 3.4 * u, 1, 2.6 * k); set(P, B.spine, -3 * u, 0.5 - 0.5 * br, -0.6 * k); set(P, B.chest, -1.7 * u, -0.6 * br, -2.4 * k); set(P, B.neck, 0.6 * u, 2, 0); set(P, B.head, 0.9 * u, 1 + 0.6 * br, (o.look ?? 9) * Math.sin(t * w + 1 + (o.seed || 0)) + 3 * Math.sin(t * w * 3));
  arms(P, 1, 2 + 0.8 * br - 2 * u, 14, 4.5 + 1.5 * lf, -8); arms(P, -1, 1 + 0.8 * br + 2 * u, 17, 4.5 + 1.5 * rt, -8); grip(P, 0.3, 0.36); P[N * 3] = 0; P[N * 3 + 1] = 0.026 * u; P[N * 3 + 2] = 0; return P;
}
/** One hand holds a phone and the eyes are on it. */
export function phone(P, k = 1) { const mixTo = (b, x, y, z) => { const v = [x, y, z]; for (let i = 0; i < 3; i++) P[b * 3 + i] += (v[i] * D - P[b * 3 + i]) * k; }; mixTo(B.armR, 20, -34, 14); mixTo(B.foreR, 0, -88, 26); mixTo(B.handR, -10, 6, 0); mixTo(B.neck, 0, 12, 0); mixTo(B.head, 0, 16, -4); P[N * 3 + 4] += (0.62 - P[N * 3 + 4]) * k; return P; }
/** Arms in the pockets of a coat. */
export function pockets(P) { arms(P, 1, -9, 40, 15, -18); arms(P, -1, -9, 40, 15, -18); grip(P, 0.5); return P; }
export function sit(t, P = pose(), o = {}) { const w = Math.PI / 15, br = Math.sin(t * w * 7 + (o.seed || 0)); legs(P, 1, 86, 88, 2, 0, 5); legs(P, -1, 86, 86, 0, 0, 5); set(P, B.pelvis, 0, -8, 0); set(P, B.spine, 0, 6, 0); set(P, B.chest, 0, 6 - 0.6 * br, 0); set(P, B.neck, 0, 4, 0); set(P, B.head, 0, 0, 7 * Math.sin(t * w + (o.seed || 0)) + 3 * Math.sin(t * w * 2)); arms(P, 1, 24, 52, 7, -16); arms(P, -1, 24, 54, 7, -16); grip(P, 0.28); P[N * 3] = 0; P[N * 3 + 1] = 0; P[N * 3 + 2] = 0; return P; }
/** Talking with the hands: bursts of small beats, now and then with both. t in seconds, repeats after 30 s. */
export function talk(P, t, k = 1) {
  const w = Math.PI / 15, on = Math.max(0, Math.sin(t * w * 3)) ** 0.5 * k, two = Math.max(0, Math.sin(t * w * 2 + 1.2)) * on, b1 = Math.sin(t * w * 34), b2 = Math.sin(t * w * 21 + 0.7), b3 = Math.sin(t * w * 13), mixTo = (b, x, y, z, e) => { const v = [x, y, z]; for (let i = 0; i < 3; i++) P[b * 3 + i] += (v[i] * D - P[b * 3 + i]) * e; };
  mixTo(B.armR, 13 + 3 * b3, -17 - 7 * b2, 12 + 5 * b3, on); mixTo(B.foreR, 0, -66 - 11 * b1 - 8 * b3, 14 + 16 * b2, on); mixTo(B.handR, -20 - 12 * b1, 6 * b2, 0, on); mixTo(B.armL, -13 - 3 * b3, -14 - 6 * b1, -10 - 4 * b2, two); mixTo(B.foreL, 0, -62 - 10 * b2, -14 - 14 * b1, two); mixTo(B.handL, 20 + 10 * b2, 0, 0, two); P[N * 3 + 4] += (0.22 + 0.2 * b2 - P[N * 3 + 4]) * on; P[N * 3 + 3] += (0.22 + 0.2 * b1 - P[N * 3 + 3]) * two;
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
/** Holding on to a pole or a bar overhead. */
export function hold(P) { P[N * 3 + 4] = 0.95; set(P, B.armR, 10, -118, 0); set(P, B.foreR, 0, -48, 0); set(P, B.handR, 0, -10, 0); return P; }
/** A phone held out for a picture. */
export function selfie(P) { P[N * 3 + 3] = 0.6; set(P, B.armL, -8, -74, 22); set(P, B.foreL, 0, -14, 0); set(P, B.handL, 0, -8, 0); return P; }
/** A bag on the right shoulder: that arm stays close. */
export function bag(P) { P[N * 3 + 4] = 0.8; set(P, B.armR, -10, 6, 0); set(P, B.foreR, 0, -72, 24); return P; }
export function air(P = pose()) { legs(P, 1, 38, 58, -14, 0); legs(P, -1, 8, 34, -18, 0); set(P, B.pelvis, 0, 4, 0); set(P, B.spine, 0, 5, 0); set(P, B.chest, 0, 4, 0); set(P, B.neck, 0, -3, 0); set(P, B.head, 0, -4, 0); arms(P, 1, 14, 42, 24); arms(P, -1, -8, 46, 26); P.fill(0, N * 3); grip(P, 0.15); return P; }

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
/** Both in one go. ground: put the lowest foot at height 0. */
export function solve(P, out, at = 0, ground = true) { fk(P); hands(P, out, at); return emit(out, at, P[N * 3 + 2] - (ground ? lowest() : 0)); }
/** The two texels after the bones, see skin.js: lids, eyes, smile | hands. */
export function hands(P, out, at = 0) { const k = at + N * 12; if (k + 8 > out.length) return; out.fill(0, k, k + 8); out[k + 4] = P[N * 3 + 3]; out[k + 5] = P[N * 3 + 4]; }
/** Where a joint is after fk. */
export const joint = (b, o = [0, 0, 0]) => { o[0] = tr[b * 3]; o[1] = tr[b * 3 + 1]; o[2] = tr[b * 3 + 2]; return o; };
const turnTo = (b, ux, uy, uz, vx, vy, vz) => { // turns bone b by the shortest way that takes direction u to v
  const l = Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz) || 1, c = (ux * vx + uy * vy + uz * vz) / l, x = (uy * vz - uz * vy) / l, y = (uz * vx - ux * vz) / l, z = (ux * vy - uy * vx) / l, k = 1 / (1 + Math.max(-0.999, c)), m = [c + k * x * x, k * x * y - z, k * x * z + y, k * x * y + z, c + k * y * y, k * y * z - x, k * x * z - y, k * y * z + x, c + k * z * z], r = b * 9;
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
export function stride(kind, o) { const P = pose(), out = new Float32Array(N * 12), f = (p) => { gait(kind, p, P, o); solve(P, out); return pt(B.footL, 0.06, 0.1, 0)[0]; }, a = kind === 'run' ? 0.06 : 0.12, b = kind === 'run' ? 0.28 : 0.42; return (f(a) - f(b)) / (b - a); }
/** Where a bone is after the last solve: place of a point given in the rest pose. */
export const where = (b, x, y, z) => pt(b, x, y, z);
