// The player's body where the walking engine (people/motion.js) knows no answer: on a saddle, over a wall, in the water, on the ground. Poses are written with the rig of src/walk/people/rig.js: angles for the
// back and the limbs, places for hands and feet, and a turn of the whole body. mover() sits between the figure and its engine and fades from one to the other, so that nothing ever jumps.
import * as R from '../../people/rig.js';
import { PARENT as CHAIN } from '../../people/bones.js';
const { B, N, SIZE, FEET, D, ROW, BIKE, set, arms, grip } = R, sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt), lerp = (a, b, k) => a + (b - a) * k;
export const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)), part = (u, a, b) => ease((u - a) / (b - a)), bump = (u, a, b) => (u <= a || u >= b ? 0 : sin(((u - a) / (b - a)) * Math.PI));
const HX = N * 3, HY = HX + 1, HZ = HX + 2; let big = 1; // how tall the body is whose turn it is (1 = 1.78 m), see mover(); which of the two bodies: R.use()
/** How far the hips are shifted when they are z metres above the ground. */
const hips = (z) => z / big - R.use().hip;

/** One picture of the body. P: see rig.js pose(). g: turn of the whole body: roll, pitch, yaw in radians round the point px, pz (metres ahead of and above the feet), then a shift x, y, z.
 *  hand, foot (left, right): x, y, z in metres in front of the player's own place, how much they are bound to it (0..1); a foot also how it is tipped and turned. */
export function shape() { return { P: R.pose(), g: new Float64Array(8), hand: [new Float64Array(4), new Float64Array(4)], foot: [new Float64Array(7), new Float64Array(7)] }; }
const LISTS = (s) => [s.P, s.g, s.hand[0], s.hand[1], s.foot[0], s.foot[1]];
export function clear(s) { for (const l of LISTS(s)) l.fill(0); s.floor = 0; return s; }
/** o = a + (b - a) k. A hand that only one of both binds keeps its place and loses its hold. */
export function between(a, b, k, o) {
  for (let i = 0; i < SIZE; i++) o.P[i] = a.P[i] + (b.P[i] - a.P[i]) * k; for (let i = 0; i < 8; i++) o.g[i] = a.g[i] + (b.g[i] - a.g[i]) * k;
  for (const [n, w] of [['hand', 3], ['foot', 6]]) for (let s = 0; s < 2; s++) { const p = a[n][s], q = b[n][s], r = o[n][s], p1 = p[w], q1 = q[w], t = p1 + (q1 - p1) * k, m = p1 < 0.01 ? 1 : q1 < 0.01 ? 0 : k; for (let i = 0; i < w; i++) r[i] = p[i] + (q[i] - p[i]) * m; r[w] = t; } return o;
}
const legs = (P, side, hip, knee, foot = 0, out = 0, toe = 0) => { const a = side > 0 ? B.thighL : B.thighR; set(P, a, side * out, -hip, 0); set(P, a + 1, 0, knee, 0); set(P, a + 2, -side * out, foot - knee + hip, side * 5); set(P, a + 3, 0, toe, 0); }; // foot: how the sole is tipped at the end, 0 flat
const back = (P, pelvis, spine, chest, neck, head, side = 0, turn = 0) => { set(P, B.pelvis, side, pelvis, 0); set(P, B.spine, -side * 0.5, spine, turn * 0.4); set(P, B.chest, -side * 0.4, chest, turn * 0.6); set(P, B.neck, 0, neck, -turn * 0.4); set(P, B.head, 0, head, -turn * 0.5); };
/** Hands that lie flat on something ahead: f, e: the angles of upper arm and elbow. */
const palms = (P, side, f, e, k = 1) => set(P, side > 0 ? B.handL : B.handR, 0, (f + e - 90) * k - 4, 0);
const hold = (s, i, x, y, z, k = 1) => { const h = s.hand[i]; h[0] = x; h[1] = y; h[2] = z; h[3] = k; }, step = (s, i, x, y, z, f = 0, turn = 0, k = 1, toe = 0) => { const h = s.foot[i]; h[0] = x; h[1] = y; h[2] = z; h[3] = f; h[4] = turn; h[5] = toe; h[6] = k; }, turn = (s, roll, pitch, yaw, px, pz, x = 0, y = 0, z = 0) => { const g = s.g; g[0] = roll; g[1] = pitch; g[2] = yaw; g[3] = px; g[4] = pz; g[5] = x; g[6] = y; g[7] = z; };

// ---------------------------------------------------------------- from a shape to bones
const G = new Float64Array(12), q3 = [0, 0, 0], J = [0, 0, 0], tmp = new Float32Array(ROW);
function frame(g, h) { // the whole body's turn as a matrix: first the turn round (px, 0, pz), then the shift
  const cx = cos(g[0]), sx = sin(g[0]), cy = cos(g[1]), sy = sin(g[1]), cz = cos(g[2]), sz = sin(g[2]), px = g[3] / h, pz = g[4] / h;
  G[0] = cz * cy; G[1] = cz * sy * sx - sz * cx; G[2] = cz * sy * cx + sz * sx; G[4] = sz * cy; G[5] = sz * sy * sx + cz * cx; G[6] = sz * sy * cx - cz * sx; G[8] = -sy; G[9] = cy * sx; G[10] = cy * cx;
  G[3] = px + g[5] / h - G[0] * px - G[2] * pz; G[7] = g[6] / h - G[4] * px - G[6] * pz; G[11] = pz + g[7] / h - G[8] * px - G[10] * pz;
}
const back3 = (x, y, z) => { x -= G[3]; y -= G[7]; z -= G[11]; q3[0] = G[0] * x + G[4] * y + G[8] * z; q3[1] = G[1] * x + G[5] * y + G[9] * z; q3[2] = G[2] * x + G[6] * y + G[10] * z; return q3; }; // a place in the street seen from the turned body
/** Writes the bones of shape s for a body of size h (1 = 1.78 m) to out. */
export function write(s, out, at = 0, h = 1) {
  const P = s.P; frame(s.g, h); R.fk(P); const dz = P[HZ];
  for (let i = 0; i < 2; i++) { const f = s.foot[i], k = f[6]; if (k < 0.01) continue; const side = i ? -1 : 1, a = side > 0 ? B.footL : B.footR; back3(f[0] / h, f[1] / h, f[2] / h); if (k > 0.99) R.put(side, q3[0], q3[1], q3[2] - dz, f[3], f[4], f[5]); else { const e = R.joint(a, J); R.reach(a - 2, lerp(e[0], q3[0], k), lerp(e[1], q3[1], k), lerp(e[2], q3[2] + R.use().ank - dz, k), 1); } }
  for (let i = 0; i < 2; i++) { const f = s.hand[i], k = f[3]; if (k < 0.01) continue; const a = i ? B.armR : B.armL, e = R.joint(a + 2, J); back3(f[0] / h, f[1] / h, f[2] / h); const x = lerp(e[0], q3[0], k), y = lerp(e[1], q3[1], k), z = lerp(e[2], q3[2] - dz, k), w = i ? 0.6 : -0.6; R.reach(a, x, y, z, -1, w); R.shrug(i, P, k); R.reach(a, x, y, z, -1, w); } // the shoulder goes along
  R.emit(tmp, 0, dz); R.hands(P, tmp, 0);
  for (let b = 0; b < N; b++) { const k = b * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[at + k + r * 4 + c] = G[r * 4] * tmp[k + c] + G[r * 4 + 1] * tmp[k + 4 + c] + G[r * 4 + 2] * tmp[k + 8 + c] + (c === 3 ? G[r * 4 + 3] : 0); }
  for (let i = N * 12; i < ROW && at + i < out.length; i++) out[at + i] = tmp[i]; if (s.floor) floor(out, at, s.floor); return out;
}
// What of a body touches the ground first when it lies, kneels or rolls: bone, place from its joint, flesh round that
const FLESH = [[B.head, 0, 0.2, 0.01], [B.head, -0.09, 0.11, 0.01], [B.head, 0.08, 0.13, 0.01], [B.chest, -0.1, 0, 0.02], [B.chest, 0.1, 0, 0.02], [B.pelvis, -0.1, -0.02, 0.02], [B.shinL, 0, 0, 0.055], [B.shinR, 0, 0, 0.055], [B.footL, 0, 0, 0.05], [B.footR, 0, 0, 0.05]]; // an ankle is higher over a sole than over the back of the foot
/** Nobody goes into the ground: he lies on it with trunk, head and knees, and the feet give. k: how much of that (s.floor). */
function floor(out, at, k) {
  const J = R.use().J; let low = 0; for (const [b, x, z, r] of FLESH) { const i = at + b * 12 + 8, j = b * 3; low = Math.min(low, out[i] * (J[j] + x) + out[i + 1] * J[j + 1] + out[i + 2] * (J[j + 2] + z) + out[i + 3] - r - (b === B.footL || b === B.footR ? 0.045 * Math.max(0, out[i + 2]) : 0)); } if (low < 0) for (let b = 0; b < N; b++) out[at + b * 12 + 11] -= low * k;
  for (const b of [B.footL, B.footR]) {
    const p = R.spot(out, b, null, at), t = b + 1, o = R.use().JOINT[t], q = R.spot(out, t, [o[0] + 0.06, o[1], 0.005], at), x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], l = Math.hypot(x, y, z), g = Math.hypot(x, y); if (q[2] >= 0 || g < 1e-3) continue;
    const w = lerp(z / l, clamp(-p[2] / l, -1, 1), k), a = Math.atan2(z / l, g / l), d = Math.asin(w) - a, c = cos(d), n = sin(d), ux = y / g, uy = -x / g; // round the level axis across the foot, until its tip lies on the ground
    for (const m of [b, t]) { const i = at + m * 12; for (let e = 0; e < 4; e++) { const o = +(e === 3), X = out[i + e] - o * p[0], Y = out[i + 4 + e] - o * p[1], Z = out[i + 8 + e] - o * p[2], s1 = (ux * X + uy * Y) * (1 - c); out[i + e] = X * c + uy * Z * n + ux * s1 + o * p[0]; out[i + 4 + e] = Y * c - ux * Z * n + uy * s1 + o * p[1]; out[i + 8 + e] = Z * c + (ux * Y - uy * X) * n + o * p[2]; } }
  }
}
/** Where a point of the rest pose (left out: the joint) is after write(), from the finished bones. */
export const spot = (out, b, p = null, at = 0) => R.spot(out, b, p, at);
const tr = new Float64Array(N * 3), rA = new Float64Array(N * 9), A3 = [0, 0, 0], B3 = [0, 0, 0], ORDER = []; while (ORDER.length < N) for (let n = 0; n < N; n++) if (!ORDER.includes(n) && (CHAIN[n] < 0 || ORDER.includes(CHAIN[n]))) ORDER.push(n); // every bone after the one it hangs on
/** Between two sets of bones without shrinking a limb: every bone turns, the joints follow from the hips. a may stand elsewhere: M = its place seen from here (cos, sin of the turn, x, y, z). */
export function mixBones(a, b, k, out, at = 0, bAt = at, M = null) {
  const c = M ? M[0] : 1, s = M ? M[1] : 0, O = R.use().J, pt = (A, g, w, n) => A[g + w * 4] * O[n * 3] + A[g + w * 4 + 1] * O[n * 3 + 1] + A[g + w * 4 + 2] * O[n * 3 + 2] + A[g + w * 4 + 3]; // O: the joints as the mesh is stored
  for (let n = 0; n < N; n++) {
    const i = n * 12, j = bAt + n * 12, r = n * 9, m = rA; for (let q = 0; q < 3; q++) { const x = a[i + q], y = a[i + 4 + q], z = a[i + 8 + q]; m[r + q] = lerp(c * x - s * y, b[j + q], k); m[r + 3 + q] = lerp(s * x + c * y, b[j + 4 + q], k); m[r + 6 + q] = lerp(z, b[j + 8 + q], k); }
    let l = Math.hypot(m[r], m[r + 3], m[r + 6]); if (l < 0.05) { for (let q = 0; q < 3; q++) for (let w = 0; w < 3; w++) m[r + w * 3 + q] = b[j + w * 4 + q]; l = 1; } m[r] /= l; m[r + 3] /= l; m[r + 6] /= l; const d = m[r] * m[r + 1] + m[r + 3] * m[r + 4] + m[r + 6] * m[r + 7]; m[r + 1] -= d * m[r]; m[r + 4] -= d * m[r + 3]; m[r + 7] -= d * m[r + 6]; l = Math.hypot(m[r + 1], m[r + 4], m[r + 7]) || 1; m[r + 1] /= l; m[r + 4] /= l; m[r + 7] /= l;
    m[r + 2] = m[r + 3] * m[r + 7] - m[r + 6] * m[r + 4]; m[r + 5] = m[r + 6] * m[r + 1] - m[r] * m[r + 7]; m[r + 8] = m[r] * m[r + 4] - m[r + 3] * m[r + 1];
  }
  for (const n of ORDER) { const p = CHAIN[n], i = n * 12, j = bAt + i, m = rA; if (p < 0) { const x = pt(a, i, 0, n), y = pt(a, i, 1, n), z = pt(a, i, 2, n); tr[0] = lerp(c * x - s * y + (M ? M[2] : 0), pt(b, j, 0, n), k); tr[1] = lerp(s * x + c * y + (M ? M[3] : 0), pt(b, j, 1, n), k); tr[2] = lerp(z + (M ? M[4] : 0), pt(b, j, 2, n), k); }
    else { let u = O[n * 3] - O[p * 3], v = O[n * 3 + 1] - O[p * 3 + 1], q = O[n * 3 + 2] - O[p * 3 + 2]; if (n === B.spine) { const f = p * 12, g = bAt + f; for (let w = 0; w < 3; w++) A3[w] = pt(a, i, w, n) - pt(a, f, w, p); for (let w = 0; w < 3; w++) B3[w] = pt(b, j, w, n) - pt(b, g, w, p); u = lerp(a[f] * A3[0] + a[f + 4] * A3[1] + a[f + 8] * A3[2], b[g] * B3[0] + b[g + 4] * B3[1] + b[g + 8] * B3[2], k); v = lerp(a[f + 1] * A3[0] + a[f + 5] * A3[1] + a[f + 9] * A3[2], b[g + 1] * B3[0] + b[g + 5] * B3[1] + b[g + 9] * B3[2], k); q = lerp(a[f + 2] * A3[0] + a[f + 6] * A3[1] + a[f + 10] * A3[2], b[g + 2] * B3[0] + b[g + 6] * B3[1] + b[g + 10] * B3[2], k); } // the back slips on the hips by itself
      for (let w = 0; w < 3; w++) tr[n * 3 + w] = tr[p * 3 + w] + m[p * 9 + w * 3] * u + m[p * 9 + w * 3 + 1] * v + m[p * 9 + w * 3 + 2] * q; }
  }
  for (let n = 0; n < N; n++) { const g = at + n * 12, r = n * 9, o = n * 3; for (let w = 0; w < 3; w++) { for (let q = 0; q < 3; q++) out[g + w * 4 + q] = rA[r + w * 3 + q]; out[g + w * 4 + 3] = tr[o + w] - rA[r + w * 3] * O[o] - rA[r + w * 3 + 1] * O[o + 1] - rA[r + w * 3 + 2] * O[o + 2]; } }
  for (let i = N * 12; i < ROW; i++) if (at + i < out.length) out[at + i] = b[bAt + i]; return out; // the face is the new one
}

/** Stands in for people.own.move. mine.now = null (the engine walks) or a function (s: shape, dt, o: what the engine is told) that fills a shape. change(fn, seconds, { world }) fades over; world: the old picture stays where it was in the street (getting on, getting up), else it moves along with the body. */
export function mover(engine) {
  const last = new Float32Array(ROW), from = new Float32Array(ROW), next = new Float32Array(ROW), M = [1, 0, 0, 0, 0], was = { x: 0, y: 0, z: 0, h: 0 }, old = { x: 0, y: 0, z: 0, h: 0 }, s = shape(); let u = 1, T = 0.2, any = false, stay = false, stale = false;
  const mine = {
    now: null, engine, bones: last, get build() { return engine.build; }, set build(v) { engine.build = v; }, get walk() { return engine.walk; }, set walk(v) { engine.walk = v; }, get h() { return engine.h; }, set h(v) { engine.h = v; }, get feet() { return engine.feet; }, get hand() { return engine.hand; }, get phase() { return engine.phase; }, set phase(v) { engine.phase = v; },
    reset() { engine.reset(); u = 1; any = false; },
    change(fn, secs = 0.2, { world = false } = {}) { if (fn === mine.now) return; if (!fn) { stale = true; } mine.now = fn; if (!any) return; from.set(last); Object.assign(old, was); stay = world; T = Math.max(secs, 1e-3); u = 0; },
    update(dt, o, out, at = 0) {
      const h = engine.h || 1; R.use(engine.build); big = h; if (stale && !mine.now) { engine.reset(); stale = false; }
      if (mine.now) { clear(s); mine.now(s, dt, o); write(s, next, 0, h); } else engine.update(dt, o, next, 0);
      if (u < 1) { u = Math.min(1, u + dt / T); let m = null; if (stay) { const c = cos(o.heading), n = sin(o.heading), x = old.x - o.x, y = old.y - o.y, a = old.h - o.heading; m = M; m[0] = cos(a); m[1] = sin(a); m[2] = (c * x + n * y) / h; m[3] = (c * y - n * x) / h; m[4] = (old.z - o.z) / h; } mixBones(from, next, ease(u), last, 0, 0, m); if (u < 1) for (let i = N * 12; i < last.length; i++) last[i] = next[i]; } else last.set(next);
      any = true; was.x = o.x; was.y = o.y; was.z = o.z; was.h = o.heading; for (let i = 0; i < last.length && at + i < out.length; i++) out[at + i] = last[i]; return 0;
    },
  };
  return mine;
}

// ---------------------------------------------------------------- on wheels
const [SX, SZ] = BIKE.seat, [CX, CZ, CR] = BIKE.crank, [GX, GY, GZ] = BIKE.grip;
/** Where the grips are when the bars are turned by a round the head of the fork. */
const bars = (s, i, gx, gy, gz, hx, a) => { const y = i ? -gy : gy, c = cos(a), n = sin(a), x = gx - hx; hold(s, i, hx + x * c - y * n, x * n + y * c, gz); };
/** On a bicycle. o: ph turn of the crank (0..1, 0 = left pedal on top), up 0..1 standing on the pedals, down 0..1 left foot on the ground, steer, lean, tip (radians), hop -1 crouched .. 1 pulled up, low 0..1 bent down for speed, look: where the eyes go (radians, left positive). */
export function ride(s, o) {
  const P = s.P, w = o.ph * TAU, c = cos(w), n = sin(w), up = o.up || 0, dn = o.down || 0, low = o.low || 0, hop = o.hop || 0, crouch = Math.max(0, -hop), pull = Math.max(0, hop), sway = up * n * 0.05, lk = clamp(o.look || 0, -1.1, 1.1), st = clamp(o.steer || 0, -0.7, 0.7);
  back(P, 15 + 20 * up + 5 * low + 14 * crouch, 11 + 6 * up + 7 * low + 6 * crouch, 7 + 3 * low, -9 - 6 * up - 5 * low - 4 * crouch, -17 - 15 * up - 8 * low - 12 * crouch, (1.4 + 3 * up) * c * (1 - dn) + 3 * dn, (lk * 0.18 + st * 0.35) / D); P[B.neck * 3 + 2] += lk * 0.32; P[B.head * 3 + 2] += lk * 0.45;
  P[HX] = SX / big + 0.02 + 0.08 * dn + up * (0.23 + 0.02 * c) - crouch * 0.1; P[HY] = 0.05 * dn - sway * 0.7; const G = R.use(), high = (CZ - CR + 0.14) / big + (G.LT + G.LS) * 0.965; P[HZ] = lerp(lerp(hips(SZ + 0.068), high - G.hip, up), Math.min(0, hips(SZ + 0.02)) - 0.035, dn) + up * 0.02 * cos(2 * w + 0.5) + crouch * 0.05 + pull * 0.10; // on the saddle, or as high as his legs are long over the pedal that is down
 
  for (const [i, a] of [[0, w], [1, w + Math.PI]]) { const side = i ? -1 : 1, f = (9 + 7 * sin(a + 0.8) + up * 8 + pull * 16) * D, px = CX + sin(a) * CR, pz = CZ + cos(a) * CR, ax = px - R.use().ball * big, az = pz + 0.014; legs(P, side, 60, 80, f / D, 4); const g = s.foot[i]; step(s, i, ax, side * BIKE.pedal, az, f, 0, 1, f); // the ball of the foot stays on the pedal
    if (dn && !i) { g[0] = lerp(g[0], -0.05, dn); g[1] = lerp(g[1], 0.31, dn); g[2] = lerp(g[2], 0.0, dn); g[3] = lerp(g[3], 12 * D, dn); g[4] = 0.15 * dn; g[5] = lerp(g[5], 12 * D, dn); } }
  for (const side of [1, -1]) { arms(P, side, 58 + 6 * up, 40 - 14 * up + 22 * crouch, 13 + 10 * crouch); set(P, side > 0 ? B.foreL : B.foreR, 0, -40, -side * 36); set(P, side > 0 ? B.handL : B.handR, 0, -4, -side * 40); }
  for (let i = 0; i < 2; i++) bars(s, i, GX - 0.085, GY, GZ + 0.03, GX + 0.14, st); if (o.bell > 0) { s.hand[1][2] += 0.012 * o.bell; } grip(P, 0.95, 0.95 - 0.3 * (o.bell || 0)); turn(s, o.lean || 0, -(o.tip || 0), 0, 0, 0, 0, 0, 0); return s;
}
/** Two wheels with a motor: both feet on the boards, upright, elbows out. */
export const SEAT = { moped: { seat: [-0.24, 0.80], feet: [0.17, 0.135, 0.335], grip: [0.33, 0.32, 1.035], head: 0.42 }, scooter: { feet: [0.0, 0.04, 0.165], grip: [0.385, 0.25, 1.07], head: 0.46 } };
export function moped(s, o) {
  const P = s.P, m = SEAT.moped, dn = o.down || 0, lk = clamp(o.look || 0, -1.1, 1.1), st = clamp(o.steer || 0, -0.6, 0.6), low = o.low || 0; back(P, -2 + 8 * low, 8 + 5 * low, 6 + 4 * low, -4 - 4 * low, -8 - 11 * low, 0, (lk * 0.2 + st * 0.3) / D); P[B.neck * 3 + 2] += lk * 0.32; P[B.head * 3 + 2] += lk * 0.45; P[HX] = m.seat[0]; P[HZ] = hips(m.seat[1] + 0.068);
  for (let i = 0; i < 2; i++) { const side = i ? -1 : 1; legs(P, side, 80, 80, 0, 7); step(s, i, lerp(m.feet[0], -0.02, dn), side * lerp(m.feet[1], 0.34, dn), lerp(m.feet[2] - 0.01, 0, dn), 0, side * 0.12, 1); arms(P, side, 44, 50, 18); set(P, side > 0 ? B.foreL : B.foreR, 0, -46, -side * 30); set(P, side > 0 ? B.handL : B.handR, 0, -4, -side * 34); bars(s, i, m.grip[0] - 0.085, m.grip[1], m.grip[2] + 0.03, m.head, st); }
  grip(P, 0.95); turn(s, o.lean || 0, -(o.tip || 0), 0, 0, 0); return s;
}
/** Standing on a scooter: the left foot in front, the other behind it, or pushing on the ground (kick 0..1 through one push, 0 = none). */
export function scooter(s, o) {
  const P = s.P, m = SEAT.scooter, k = o.kick || 0, on = k ? bump(k, 0, 1) : 0, lk = clamp(o.look || 0, -1.1, 1.1), st = clamp(o.steer || 0, -0.6, 0.6), low = o.low || 0, crouch = Math.max(0, -(o.hop || 0)), lift = Math.max(0, o.hop || 0);
  back(P, 5 + 9 * on + 6 * low + 12 * crouch, 4 + 4 * on + 5 * low + 8 * crouch, 3, -2 - 3 * on, -7 - 9 * on - 9 * low - 14 * crouch, 0, (lk * 0.2 + st * 0.3) / D); P[B.neck * 3 + 2] += lk * 0.32; P[B.head * 3 + 2] += lk * 0.45; P[HX] = -0.05 + 0.03 * on - 0.05 * low - 0.06 * crouch; P[HY] = 0.02; P[HZ] = m.feet[2] - 0.055 - 0.07 * on - 0.03 * low - 0.2 * crouch + 0.05 * lift;
  legs(P, 1, 20, 24, 0, 0); legs(P, -1, 8, 24, 0, 0); step(s, 0, m.feet[0] + 0.12, 0.028, m.feet[2], 0, 0.1, 1); // the other foot swings forward beside the board, treads down and pushes back
  { const u = k, down = k ? part(u, 0.12, 0.32) * (1 - part(u, 0.74, 0.95)) : 0, x = k ? lerp(lerp(-0.2, 0.26, part(u, 0, 0.3)), -0.42, part(u, 0.3, 0.75)) : -0.2, z = lerp(m.feet[2], 0, down) + 0.07 * bump(u, 0.78, 1); step(s, 1, lerp(x, -0.2, part(u, 0.78, 1)), lerp(-0.03, -0.17, on > 0.02 ? Math.min(1, on * 2.4) : 0), z, on * 30 * D * part(u, 0.45, 0.8), -0.28 * (1 - on), 1); }
  for (let i = 0; i < 2; i++) { const side = i ? -1 : 1; arms(P, side, 34, 44, 12); set(P, side > 0 ? B.foreL : B.foreR, 0, -44, -side * 26); set(P, side > 0 ? B.handL : B.handR, 0, -4, -side * 30); bars(s, i, m.grip[0] - 0.085, m.grip[1], m.grip[2] + 0.03, m.head, st); }
  grip(P, 0.95); turn(s, o.lean || 0, -(o.tip || 0), 0, 0, 0); return s;
}

// ---------------------------------------------------------------- on foot
const A = shape(), C = shape();
/** Runs through a list of [time, pose function] as one movement. */
function keys(s, u, list, o) { let i = 0; while (i < list.length - 2 && u >= list[i + 1][0]) i++; const [a, f] = list[i], [b, g] = list[i + 1]; clear(A); clear(C); f(A, o); g(C, o); return between(A, C, ease((u - a) / (b - a)), s); }
const tuck = (s, k = 1) => { const P = s.P; back(P, 34 * k, 34 * k, 24 * k, 26 * k, 26 * k); for (const side of [1, -1]) { legs(P, side, 112 * k, 118 * k, 20 * k, 4); arms(P, side, 52 * k, 96 * k, 2); } grip(P, 0.6); P[HX] = 0.02; return s; };
/** Over a barrier with one hand on it, legs to the side. u 0..1; o.top: how high it is above the ground, o.side: 1 legs go left, -1 right; o.dx, o.dz: the edge seen from the player now. */
export function vault(s, u, o) {
  const P = s.P, over = bump(u, 0.05, 0.95), sd = o.side || 1, i = sd > 0 ? 1 : 0, lift = ease(over); back(P, 12 + 34 * over, 8 + 10 * over, 6, -6 * over, -12 * over, -sd * 26 * over, -sd * 8 * over);
  for (const q of [1, -1]) { const first = q === sd, a = part(u, first ? 0.02 : 0.1, first ? 0.4 : 0.5), b = part(u, first ? 0.55 : 0.62, first ? 0.92 : 1); legs(P, q, lerp(lerp(first ? 30 : -14, first ? 88 : 70, a), first ? 26 : 2, b), lerp(lerp(first ? 40 : 30, first ? 74 : 100, a), first ? 16 : 34, b), lerp(-10, 8, b), 14 * over); }
  arms(P, sd, 34 + 24 * over, 62 - 20 * over, 26 + 34 * over); arms(P, -sd, 40, 20, 14); grip(P, 0.35); P[HZ] = 0.02 - 0.05 * bump(u, 0.8, 1.2); const k = part(u, 0.08, 0.22) * (1 - part(u, 0.62, 0.8)); hold(s, i, o.dx ?? 0.2, -sd * 0.3, (o.dz ?? 0) + 0.06, k); turn(s, -sd * 0.42 * lift, 0, 0, 0, 0.9); return s;
}
/** Up onto something. u 0..1: reach, pull, one knee over the edge, stand. dx, dz: the edge seen from the player now. */
export function climb(s, u, o) {
  const P = s.P, pull = part(u, 0.18, 0.62), over = part(u, 0.55, 0.8), st = part(u, 0.8, 1), sd = o.side || 1;
  back(P, lerp(lerp(2, 16, pull), lerp(48, 6, st), over), lerp(-4, 22, over) * (1 - st), lerp(-6, 12, over) * (1 - st), -8 * (1 - st), lerp(-16, -20, over) * (1 - st), 0, 0);
  for (const q of [1, -1]) { const lead = q === sd, k = part(u, lead ? 0.42 : 0.6, lead ? 0.72 : 0.9); legs(P, q, lerp(lerp(lead ? 12 : -4, lead ? 40 : 18, pull), lerp(lead ? 104 : 74, 4, st), k), lerp(lerp(lead ? 24 : 12, lead ? 62 : 40, pull), lerp(lead ? 112 : 104, 8, st), k), lerp(30, 0, k) * (1 - st), 5); const f = lerp(lerp(150, 96, pull), 34, over) * (1 - st) + 6 * st, e = lerp(lerp(24, 86, pull), 22, over); arms(P, q, f, e, 8 + 14 * pull * (1 - over)); palms(P, q, f, e, 1 - st); }
  const k = part(u, 0, 0.14) * (1 - part(u, 0.8, 0.92)); for (let i = 0; i < 2; i++) hold(s, i, (o.dx ?? 0.35) + 0.05, (i ? -1 : 1) * 0.24, (o.dz ?? 1.4) + 0.03, k); grip(P, 0.55 * (1 - st) + 0.2); P[HZ] = -0.30 * over * (1 - st); return s;
}
/** Over a hood on the seat of the pants: u 0..1, leaning back on one hand, legs ahead. The player's own height is that of the metal. */
export function slide(s, u, o) {
  const P = s.P, on = part(u, 0.06, 0.28) * (1 - part(u, 0.74, 1)), sd = o.side || 1; back(P, -20 * on + 10 * (1 - on), 8, 12, 10 * on, 14 * on, sd * 10 * on, sd * 16 * on); legs(P, 1, lerp(24, 88, on), lerp(34, 42, on), -24 * on, 5); legs(P, -1, lerp(-6, 72, on), lerp(30, 58, on), -20 * on, 5); arms(P, sd, 20 + 34 * on, 40, 16 + 26 * on); arms(P, -sd, -34 * on, 14 + 10 * on, 18); grip(P, 0.2);
  P[HZ] = lerp(-0.03, hips(0.93 + (o.hips ?? -0.86)), on); hold(s, sd > 0 ? 1 : 0, -0.24, -sd * 0.38, 0.05, on); turn(s, 0, 0, sd * 0.5 * on, 0, 0.3); return s;
}
/** Over the shoulder and back on the feet: u 0..1. */
export function roll(s, u) { const a = part(u, 0.04, 0.8), k = Math.min(part(u, 0, 0.18), 1 - part(u, 0.72, 1)); tuck(s, k * 0.98 + 0.02); if (k < 0.5) { legs(s.P, 1, 112 * k + 24 * (1 - k), 118 * k + 40 * (1 - k), 0, 3); legs(s.P, -1, 112 * k - 8 * (1 - k), 118 * k + 30 * (1 - k), 12 * (1 - k), 3); } s.P[HZ] = -0.30 * k; turn(s, 0.35 * bump(u, 0.1, 0.8), a * TAU, 0.3 * bump(u, 0.1, 0.8), 0, 0.46, 0, 0, -0.08 * k + 0.24 * bump(u, 0.16, 0.52) - 0.22 * bump(u, 0.36, 0.68)); s.floor = 1; return s; }
/** Bent knees, a straight back, eyes ahead. ph: the step, v 0..1 how much it walks. */
export function crouch(s, o) { const P = s.P, v = clamp(o.v || 0, 0, 1), f = o.first; if (v > 0.02) R.gait('walk', o.ph || 0, P, { size: 0.62, sway: 0.7 }); else R.still(o.t || 0, P, { look: 4, lean: 0.3 }); const br = sin((o.t || 0) * 1.4); P[HZ] -= 0.30; P[HX] -= 0.06; P[B.pelvis * 3 + 1] += 26 * D; P[B.spine * 3 + 1] += (14 + br) * D; P[B.chest * 3 + 1] += 10 * D; P[B.neck * 3 + 1] -= 14 * D; P[B.head * 3 + 1] -= (22 - (f ? 0 : clamp(o.pitch || 0, -0.5, 0.5) * -20)) * D; P[B.head * 3 + 2] += clamp(o.look || 0, -1, 1) * 0.6; arms(P, 1, 30, 74, 9, -20); arms(P, -1, 26, 78, 9, -20); grip(P, 0.5); for (let i = 0; i < 2; i++) { const g = FEET + i * 6; if (v <= 0.02) { P[g] += i ? -0.16 : 0.14; P[g + 1] *= 1.35; if (i) { P[g + 3] = 0.42; P[g + 5] = 0.05; } } step(s, i, P[g], P[g + 1], P[g + 2], P[g + 3], P[g + 4], 1, P[g + 5]); } return s; }
/** The back against a wall, one foot up on it. t seconds. */
export function lean(s, o) { const P = s.P, t = o.t || 0, br = sin(t * 1.35), lk = clamp(o.look || 0, -1.1, 1.1); back(P, -7, 4 - 0.7 * br, 6 - 0.6 * br, 6, 5, 2, 0); P[B.head * 3 + 2] = lk * 0.7 + 0.16 * sin(t * 0.31); P[B.neck * 3 + 2] = lk * 0.3; P[HX] = -0.10; P[HZ] = -0.035; legs(P, 1, 14, 10, 0, 1); legs(P, -1, 34, 92, 30, 2); step(s, 0, 0.17, 0.10, 0, 0, 0.12, 1); step(s, 1, -0.195, -0.1, 0.36, 74 * D, -0.05, 1); arms(P, 1, 28, 92, -12, -46); arms(P, -1, 24, 96, -12, -46); hold(s, 0, 0.17, -0.10, 1.17 + 0.004 * br, 1); hold(s, 1, 0.13, 0.10, 1.13 + 0.004 * br, 1); grip(P, 0.55, 0.3); return s; }
/** One foot in front of the other on something narrow, arms out. tip: how far the balance is gone, -1..1 (left positive). */
export function balance(s, o) { const P = s.P, v = clamp(o.v || 0, 0, 1), tip = clamp(o.tip || 0, -1, 1), t = o.t || 0; if (v > 0.03) R.gait('walk', o.ph || 0, P, { size: 0.5, wide: 0.15, sway: 0.5 }); else R.still(t, P, { look: 2, lean: 0.2 }); P[HZ] -= 0.05; const g = FEET; if (v <= 0.03) { P[g] = 0.14; P[g + 1] = 0.02; P[g + 4] = 0.1; P[g + 6] = -0.13; P[g + 7] = -0.02; P[g + 10] = -0.35; } for (let i = 0; i < 2; i++) step(s, i, P[g + i * 6], P[g + i * 6 + 1], P[g + i * 6 + 2], P[g + i * 6 + 3], P[g + i * 6 + 4], 1, P[g + i * 6 + 5]); P[B.spine * 3] += tip * 0.28; P[B.chest * 3] += tip * 0.22; P[B.head * 3] -= tip * 0.3; P[B.head * 3 + 1] += 16 * D; for (const side of [1, -1]) arms(P, side, 6 + 8 * sin(t * 2.1 + side), 14 + 10 * Math.abs(tip), 78 - side * tip * 34 + 5 * sin(t * 1.7 + side * 2)); grip(P, 0.1); return s; }

// ---------------------------------------------------------------- water
/** Swimming; the player's height is the surface. ph: one stroke 0..1, v 0 treading water .. 1 crawling; look: where the eyes go. */
export function swim(s, o) {
  const P = s.P, ph = o.ph || 0, w = ph * TAU, v = clamp(o.v || 0, 0, 1), f = clamp(o.fast || 0, 0, 1), t = o.t || 0, lk = clamp(o.look || 0, -0.9, 0.9);
  // treading water: upright, hands sculling, legs turning; on the way flat, breaststroke when slow, crawl when fast
  back(P, 6, 4, 4, -4, -8 - 38 * v, 0, 0); P[B.head * 3 + 2] = lk * 0.7 * (1 - v * 0.6);
  for (const [i, side] of [[0, 1], [1, -1]]) {
    const a = (((ph + i * 0.5) % 1) + 1) % 1, over = bump(a, 0.5, 1), k = sin(t * 5 + i * Math.PI), kick = clamp(sin(w - 0.9), 0, 1);
    const tread = [44 + 14 * k, 70 + 20 * k], breast = [lerp(6, 62, kick), lerp(6, 96, kick)], flut = [6 + 16 * sin(t * 13 + i * Math.PI), 14 + 10 * sin(t * 13 + i * Math.PI - 1)]; legs(P, side, lerp(lerp(tread[0], breast[0], v), flut[0], f), lerp(lerp(tread[1], breast[1], v), flut[1], f), lerp(20, 60, v), lerp(12, 4 + 26 * kick * (1 - f), v));
    const sc = sin(t * 4.2 + i), af = lerp(lerp(52 + 8 * sc, 172 - 112 * bump(ph, 0.05, 0.85), v), 180 - a * 360, f), ae = lerp(lerp(40, 10 + 96 * bump(ph, 0.25, 0.9), v), 10 + 66 * over + 20 * bump(a, 0, 0.5), f), ao = lerp(lerp(34 + 12 * sc, 6 + 48 * bump(ph, 0, 0.5), v), 6 + 30 * over, f); arms(P, side, af, ae, ao); // crawling the arm goes back through the water and forward over it
  }
  if (f > 0) { P[B.chest * 3] -= 0.2 * f * sin(w); P[B.head * 3 + 2] -= 0.95 * f * Math.max(0, sin(w)); } grip(P, 0.02); const flat = v * (1.34 - 0.10 * (1 - f)); turn(s, -0.42 * f * sin(w), flat, 0, 0, 1.2, 0, 0, -1.40 + 0.04 * sin(t * 1.9) + v * (0.05 + 0.05 * (1 - f) * sin(w))); return s;
}
/** Up a ladder in front: ph 0..1 is two rungs of 0.3 m; the hands and feet hold on while the body rises. */
export function ladder(s, ph) { const P = s.P, r = 0.3, sd = (u) => { u -= Math.floor(u); return u < 0.5 ? 1 - u * 2 : ease((u - 0.5) * 2); }; back(P, 6, 5, 3, -6, -22, 4 * sin(ph * TAU), 0); P[HX] = -0.06; for (let i = 0; i < 2; i++) { const side = i ? -1 : 1, u = sd(ph + i * 0.5), v = sd(ph + 0.5 + i * 0.5); legs(P, side, 40, 60, 0, 6); arms(P, side, 110, 60, 8); palms(P, side, 110, 60, 0.8); hold(s, i, 0.30, side * 0.21, 1.18 + u * 2 * r, 1); step(s, i, 0.16, side * 0.12, 0.06 + v * 2 * r * 0.9 - 0.02, -0.1, 0, 1); } grip(P, 0.95); return s; }

// ---------------------------------------------------------------- down and up again
const fly = (s) => { const P = s.P; back(P, 20, 10, 8, -10, -26); for (const side of [1, -1]) { legs(P, side, 30 + 14 * side, 44 + 12 * side, 30, 12); arms(P, side, 128, 34, 18); } grip(P, 0.05); turn(s, 0.15, 0.9, 0, 0, 0.95); return s; };
const lie = (s, o) => { const P = s.P, q = o.t || 0; back(P, 0, -3, -2 + 0.6 * sin(q * 2.2), 2, -6); P[B.head * 3 + 2] = 1.0; legs(P, 1, 26, 46, 60, 18); legs(P, -1, 2, 8, 60, 6); arms(P, 1, 150, 60, 30); arms(P, -1, 60, 60, 40); hold(s, 0, 0.66, 0.30, 0.07, 1); hold(s, 1, 0.22, -0.46, 0.07, 1); grip(P, 0.35); turn(s, 0.04, 1.545, 0, 0, 0.95, 0, 0, -0.80); return s; };
const press = (s) => { const P = s.P; back(P, 0, -8, -6, -10, -20); legs(P, 1, 70, 96, 50, 6); legs(P, -1, 34, 88, 50, 6); for (const side of [1, -1]) arms(P, side, 84, 20, 12); grip(P, 0.05); turn(s, 0, 1.12, 0, 0, 0.95, 0, 0, -0.56); hold(s, 0, 0.62, 0.24, 0.06, 1); hold(s, 1, 0.62, -0.24, 0.06, 1); return s; };
const kneel = (s) => { const P = s.P; back(P, 22, 18, 10, 0, -8, 0, -10); legs(P, 1, 84, 92, 0, 6); legs(P, -1, -4, 92, 70, 4); P[HZ] = -0.42; P[HX] = -0.02; step(s, 0, 0.32, 0.12, 0, 0, 0.1, 1); arms(P, 1, 44, 40, 6); arms(P, -1, 18, 46, 10); hold(s, 0, 0.36, 0.13, 0.60, 1); grip(P, 0.3); return s; };
const tall = (s, o) => { R.still(o.t || 0, s.P, { look: 3 }); for (let i = 0; i < 2; i++) { const g = FEET + i * 6, P = s.P; step(s, i, P[g], P[g + 1], P[g + 2], P[g + 3], P[g + 4], 1, P[g + 5]); } return s; };
/** Thrown off: k 0 in the air .. 1 flat on the ground. */
export const thrown = (s, k, o = {}) => { keys(s, k, [[0, fly], [1, lie]], o); s.floor = k; return s; };
/** From the ground onto the feet: u 0..1. */
export const rise = (s, u, o = {}) => { keys(s, u, [[0, lie], [0.32, press], [0.66, kneel], [1, tall]], o); s.floor = 1; return s; };
/** Arms ahead, feet last: off the edge into the water. */
export const dive = (s, u) => { const P = s.P, a = part(u, 0, 0.8); back(P, 14, 10, 6, 6, 4); for (const side of [1, -1]) { legs(P, side, lerp(30, 4, a), lerp(50, 6, a), lerp(0, 60, a), 3); arms(P, side, lerp(60, 172, part(u, 0, 0.35)), 8, 2); } grip(P, 0.05); turn(s, 0, lerp(0.2, 2.35, a), 0, 0, 1.0); return s; };
