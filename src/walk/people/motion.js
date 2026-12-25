// How one person moves, frame by frame: the steps of rig.js plus what makes a body look alive. A foot that has been put down stays where it is in the city until it
// is lifted again; the next one is aimed at the ground where it will land, on the tread of a stair or behind the edge of a kerb. The body leans into every start, stop and
// bend, arms and head follow a moment later, standing people turn by stepping. Eyes, lids, the mouth and the fingers go along in the two texels after the bones (see skin.js).
import * as R from './rig.js';
import { ARMS as STYLE, OVER } from './moves.js';

const { B, N, D, FEET, GRAB, SIZE } = R, TAU = Math.PI * 2, { sin, cos, abs, hypot, min, max } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), damp = (r, dt) => 1 - Math.exp(-r * dt), wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const strideWalk = R.stride('walk'), strideRun = R.stride('run');
/** Metres per cycle at a speed, both for a body of 1.78 m: people walk with 100 to 125 steps a minute and run with 165 to 190. */
export const paceWalk = (v) => (120 * v) / (66 + 35 * v), paceRun = (v) => (120 * v) / (150 + 6 * v);
const STAND = 0, WALK = 1, RUN = 2, AIR = 3, SIT = 4, L3 = N * 3 + 3, R3 = N * 3 + 4, HX = N * 3, HY = HX + 1, HZ = HX + 2;

/** A damped spring: pull(target, dt) returns where it is; kick(v) knocks it. */
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } kick(a) { this.v += a; } set(a) { this.x = a; this.v = 0; } pull(to, dt) { for (let n = max(1, Math.ceil(dt / 0.012)), h = dt / n; n > 0; n--) { this.v += ((to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }
const spring = (k, c) => new Spring(k, c);
/** One foot. x, y, z, yaw: where it is in the city. on: it carries weight and does not move. */
const foot = (side) => ({ side, leg: side > 0 ? B.thighL : B.thighR, g: side > 0 ? FEET : FEET + 6, on: false, x: 0, y: 0, z: 0, yaw: 0, dyaw: 0, step: 0, T: 0.3, sx: 0, sy: 0, sz: 0, syaw: 0, tx: 0, ty: 0, tz: 0, u: 0, over: 0, ex: 0, ey: 0, el: 0, ef: 0, l0: 0, f0: 0, landed: false, wx: 0, wy: 0, high: 0, f: 0, toe: 0, lift: 0, aim: 0, dx: 0, dy: 0 });

/**
 * build: 'm' or 'f', whose joints (see rig.js). h, wide: size of the body (1 = 1.78 m). seed: makes two people differ. age: 0 young .. 1 old. load: 0 .. 1 something heavy on the back.
 * update(dt, s, out, at): s = { x, y, z, heading, speed, vz, mode: 'jump' while in the air, seat, look, pitch, first, busy, style: see ARMS in rig.js, ground(x, y, z), slide: [forward, left] push of a moving floor,
 *   near: 1 everybody walks his own way .. 0 like the table for the people far away, hurry: 0 .. 1 }
 */
export function createMotion({ h = 1, wide = 1, seed = 0, sway = 1, age = 0, load = 0, build = 'm' } = {}) {
  const P = R.pose(), A = R.pose(), Q = R.pose(), W = new Float64Array([1, 0, 0, 0, 0]), want = new Float64Array(5), J = [0, 0, 0], feet = [foot(1), foot(-1)], O = { size: 1, sway: 1, arm: 0, push: 1, bob: 1, wide: 1, stoop: 0 }, SO = { seed, look: 5, lean: 1 };
  const nod = spring(62, 11), roll = spring(54, 10.5), sink = spring(120, 15), lookY = spring(55, 13), lookP = spring(55, 13), chestY = spring(26, 9), swing = [spring(420, 21), spring(420, 21), spring(330, 17), spring(330, 17)];
  let ph = 0, running = false, moving = false, t = seed * 17, breath = seed, effort = 0, pel = 0, base = null, h0 = 0, spin = 0, wasAir = false, fall = 0, over = 0, idle = 0, act = -1, actU = 0, actK = 0, started = false, lastZ = 0, S = 1, vx = 0, vy = 0, af = 0, al = 0, ax = 0, ay = 0, go = 0, back = false, rel = 0, hipYaw = 0, sat = 0, seatX = 0, seatY = 0, seatA = 0, seatK = 0, hadSeat = false, live = 0, slope = 0, wander = 3, glance = 0, look2 = 0, lead = 1, landing = 0, flip = false;
  const arm = {}, own = (k) => { const x = sin(seed * 91.17 + k * 47.3) * 9631.7; return (x - Math.floor(x)) * 2 - 1; };
  // nobody walks like the next one: how fast the steps follow each other, how far the arms go, how much the elbows give, how shoulders and head are carried
  const WAY = { arm: own(1) * 2.5 + 1, swing: 1 + own(2) * 0.26 - 0.25 * age, bias: own(3) * 0.15, slouch: own(4) * 0.045 + 0.05 * age, open: own(6) * 0.08, step: 1 + own(7) * 0.055 - 0.12 * age, bob: 1 + own(8) * 0.28 - 0.3 * age, wide: 1 + own(9) * 0.28 + 0.35 * age, push: 1 + own(10) * 0.1 - 0.3 * age, stoop: max(0, own(11)) * 3 + 13 * age * age + 5 * load, tilt: own(12) * 0.025, chin: own(13) * 0.05, sway: sway * (1 + own(14) * 0.25), limp: own(15) * 0.018 + (age > 0.75 ? 0.03 * Math.sign(own(16)) : 0), low: 0.012 * age + 0.006 * load };
  // the eyes: where they rest, when they jump next, lids that fall when they jump far
  const eye = { x: 0, y: 0, tx: 0, ty: 0, next: 0.5, shut: 0, smile: 0 }; let turnK = 0, rand = abs(sin(seed * 12.9898 + 1) * 43758.5453) % 1; const dice = () => (rand = (rand * 9301.37 + 0.49297) % 1);

  const to = (b, x, y, z, k) => { b *= 3; P[b] += (x * D - P[b]) * k; P[b + 1] += (y * D - P[b + 1]) * k; P[b + 2] += (z * D - P[b + 2]) * k; }, add = (k) => { for (let i = 0; i < SIZE; i++) P[i] += A[i] * k; };
  // things people do while they wait: seconds, and what (k: how far faded in, u: 0 .. 1 of the time)
  const ACTS = [
    [4.2, (k, u) => { const w = sin(u * TAU); P[B.neck * 3 + 2] += k * 0.5 * w; P[B.head * 3 + 2] += k * 0.5 * w; P[B.chest * 3 + 2] += k * 0.24 * sin(u * TAU - 0.4); P[B.pelvis * 3 + 2] += k * 0.08 * sin(u * TAU - 0.7); }], // a look around
    [8.5, (k) => { to(B.armL, -13.5, 9, 18, k); to(B.foreL, 0, -40, 0, k); to(B.armR, 13.5, 9, -18, k); to(B.foreR, 0, -40, 0, k); P[L3] += (0.5 - P[L3]) * k; P[R3] += (0.5 - P[R3]) * k; }], // hands in the pockets
    [2.6, (k) => { to(B.armL, 12, -38, -8, k); to(B.foreL, 0, -92, -46, k); to(B.handL, 24, 0, 0, k); to(B.neck, 0, 14, 10, k); to(B.head, 0, 16, 9, k); P[L3] += (0.55 - P[L3]) * k; }], // what time is it
    [3.4, (k, u) => { const w = sin(u * TAU * 1.5); P[B.neck * 3] += k * 0.16 * w; P[B.neck * 3 + 1] += k * 0.12 * abs(w); P[B.head * 3] += k * 0.16 * w; P[B.chest * 3 + 1] -= k * 0.05; }], // loosens the neck
    [3.2, (k, u) => { const w = sin(u * TAU * 2) * 0.5 + 0.5; to(B.armL, 4, -16, -26, k); to(B.foreL, 0, -78 - 5 * w, -34, k); to(B.armR, -4, -18, 26, k); to(B.foreR, 0, -80 + 5 * w, 34, k); to(B.handL, -8 + 6 * w, 8, 0, k); to(B.handR, 8 - 6 * w, 8, 0, k); P[L3] += (0.35 - P[L3]) * k; P[R3] += (0.45 - P[R3]) * k; P[B.neck * 3 + 1] += k * 0.08; }], // rubs the hands
    [2.8, (k, u) => { const w = sin(u * TAU); P[B.chest * 3 + 1] -= k * 0.09; P[B.spine * 3 + 1] -= k * 0.05; P[B.armL * 3] -= k * (0.10 + 0.05 * w); P[B.armR * 3] += k * (0.10 + 0.05 * w); P[B.armL * 3 + 1] += k * 0.2; P[B.armR * 3 + 1] += k * 0.2; P[B.neck * 3 + 1] += k * 0.05; P[L3] += (0.6 - P[L3]) * k; P[R3] += (0.6 - P[R3]) * k; }], // straightens up, shoulders back
    [2.2, (k, u) => { const w = sin(u * TAU * 3) * (u < 0.7 ? 1 : 0); to(B.armR, 34, -62, 30, k); to(B.foreR, 0, -128, 30, k); to(B.handR, 0, -14 + 9 * w, 0, k); P[B.neck * 3 + 1] += k * 0.1; P[B.head * 3 + 1] += k * 0.08; P[R3] += (0.25 - P[R3]) * k; }], // through the hair
    [6.5, (k) => { to(B.armL, 10, -30, -34, k); to(B.foreL, 0, -98, -62, k); to(B.armR, -10, -26, 34, k); to(B.foreR, 0, -92, 58, k); P[L3] += (0.4 - P[L3]) * k; P[R3] += (0.4 - P[R3]) * k; P[B.chest * 3 + 1] += k * 0.03; }], // arms folded
  ];
  const nothing = () => 0;

  const me = {
    h, build, feet, P, hand: [0, 0, 0], get phase() { return ph; }, set phase(p) { ph = p; }, get weights() { return W; }, get effort() { return effort; }, get pelvis() { return pel; }, get stride() { return S; },
    /** Put somewhere else: nothing of the old place may pull at the feet. */
    reset() { base = null; vx = vy = af = al = ax = ay = spin = slope = 0; seatK = 0; started = false; for (const f of feet) { f.on = false; f.step = 0; } },
    update(dt, s, out, at = 0) {
      dt = clamp(dt, 1e-4, 0.1); R.use(me.build); const c = cos(s.heading), q = sin(s.heading), H = me.h, K = wide * H, G = s.ground || nothing, floor = !s.ground, jump = s.mode === 'jump', sit = !!s.seat; t += dt;
      if (started && !(sit !== hadSeat) && hypot(s.x - me.x, s.y - me.y) > 1.5 + s.speed * dt * 2) me.reset(); const fresh = !started; if (fresh) { h0 = s.heading; vx = c * s.speed; vy = q * s.speed; me.x = s.x; me.y = s.y; lastZ = s.z; go = 0; }
      // ---- how the body really moves: speed, direction seen from the chest, and how hard it speeds up, brakes and turns
      let mx = s.x - me.x, my = s.y - me.y; if (sit !== hadSeat && !fresh) { seatX = -(mx * c + my * q) / K; seatY = -(my * c - mx * q) / K; seatA = wrap(h0 - s.heading); seatK = 1; h0 = s.heading; mx = my = 0; for (const f of feet) f.step = f.on = 0; } hadSeat = sit; if (fresh) { mx = vx * dt; my = vy * dt; }
      { const k = damp(20, dt), x0 = vx, y0 = vy, ka = damp(11, dt); vx += (mx / dt - vx) * k; vy += (my / dt - vy) * k; ax += (clamp((vx - x0) / dt, -14, 14) - ax) * ka; ay += (clamp((vy - y0) / dt, -14, 14) - ay) * ka; } const V = hypot(vx, vy), v = V / H; me.x = s.x; me.y = s.y;
      { const w = wrap(s.heading - h0) / dt; h0 = s.heading; spin += (clamp(w, -9, 9) - spin) * damp(9, dt); } af = (ax * c + ay * q) / H; al = (ay * c - ax * q) / H;
      const near = (live = min(1, live + dt / 0.6)) * (s.near ?? 1);
      // ---- which gait: a clear decision with some slack, never a mixture that lasts
      const was = moving; flip = false; moving = !jump && !sit && (moving ? v > 0.1 : v > 0.24) && !(v < 1.5 && abs(spin) > 2.2 && V > 0.2 && cos(Math.atan2(vy, vx) - s.heading) < 0.65 && !s.first); /* turning round: the feet pivot by themselves */ running = moving && (running ? v > 2.05 : v > 2.45);
      if (V > 0.25) { const d = wrap(Math.atan2(vy, vx) - s.heading), a = abs(d); const b0 = back; back = v < 3 && (back ? a > 1.35 : a > 1.95); flip = back !== b0 && was; const r = back ? wrap(d + Math.PI) : d; rel = fresh || !was ? r : rel + wrap(r - rel) * damp(9, dt); } const turnTo = moving ? clamp(rel, -0.95, 0.95) : 0; hipYaw += (turnTo - hipYaw) * (fresh ? 1 : damp(9, dt)); // to the side and backwards: hips and feet turn towards the way, the chest stays
      if (jump && !wasAir && !fresh) lead = was ? (ph < 0.5 ? -1 : 1) : lead; // the leg that is swinging goes ahead over the gap
      if (moving && !was && !fresh) {
        if (W[AIR] > 0.5) { ph = lead > 0 ? 0.03 : 0.53; S = running ? paceRun(max(v, 1.6)) : clamp(paceWalk(v), 0.42, 1.8); } // comes down on the leg in front and runs on
        else { const e = cos(s.heading + rel), n = sin(s.heading + rel), a = (feet[0].x - s.x) * e + (feet[0].y - s.y) * n, b = (feet[1].x - s.x) * e + (feet[1].y - s.y) * n; lead = abs(a - b) > 0.05 ? (a < b ? 1 : -1) : spin > 0.4 ? 1 : spin < -0.4 ? -1 : P[HY] > 0 ? -1 : 1; ph = lead > 0 ? 0.655 : 0.155; S = 0.62; const up = feet[0].step ? feet[0] : feet[1].step ? feet[1] : null; if (up) { ph = (up.side > 0 ? 0.655 : 0.155) + 0.32 * up.step; up.u = 2; flip = true; } } for (const f of feet) f.step = 0;
      } // the foot behind goes first, or the one without weight
      want.fill(0); want[jump ? AIR : running ? RUN : moving ? WALK : STAND] = 1; sat = clamp(sat + (sit ? dt / 0.95 : -dt / 0.8), 0, 1); if (fresh) sat = sit ? 1 : 0; const kSit = ease(sat);
      { let sum = 0; for (let i = 0; i < 4; i++) { W[i] = fresh ? want[i] : W[i] + (want[i] - W[i]) * damp(i === AIR || W[AIR] > 0.1 ? 15 : i === RUN || (i === WALK && W[RUN] > 0.05) ? 7 : 8.5, dt); sum += W[i]; } for (let i = 0; i < 4; i++) W[i] *= (1 - kSit) / sum; W[SIT] = kSit; }
      const gaits = W[WALK] + W[RUN], mw = W[RUN] / max(1e-3, gaits), treads = !floor && abs(slope) > 0.28;
      { let to_ = (moving ? (running ? paceRun(max(v, 1.6)) : clamp(paceWalk(v), 0.42, 1.8)) : S) * (1 + (WAY.step - 1) * near); if (moving && !running && near < 1) to_ += (strideWalk - to_) * (1 - near); if (s.style === 'shuffle' && !running) to_ *= 0.8; if (treads && moving) to_ = (v < 1.45 ? 0.6 : 1.2) / H; S += (to_ - S) * (fresh ? 1 : damp(running ? 7 : 9, dt)); } // on stairs a step takes a whole number of treads
      const along = mx * cos(s.heading + rel) + my * sin(s.heading + rel); if (moving) { const d = along / (S * H); ph = (((ph + d) % 1) + 1) % 1; }
      // ---- the pose
      O.sway = 1 + (WAY.sway - 1) * near; O.arm = WAY.arm * near; O.push = 1 + (WAY.push - 1) * near; O.bob = 1 + (WAY.bob - 1) * near; O.wide = 1 + (WAY.wide - 1) * near; O.stoop = WAY.stoop * near; if (s.style === 'shuffle') { O.wide += 0.4; O.push *= 0.7; }
      P.fill(0); if (W[STAND] > 0.003) { R.still(t, A, SO); add(W[STAND]); } if (W[WALK] > 0.003) { O.size = clamp(S, 0.42, 1.85) / strideWalk; R.gait('walk', ph, A, O); add(W[WALK]); } if (W[RUN] > 0.003) { O.size = clamp(S, 1.7, 4.3) / strideRun; R.gait('run', ph, A, O); add(W[RUN]); } if (W[AIR] > 0.003) { R.air(A, clamp((s.vz || 0) / 3.4, -1, 1), clamp((V - 1.5) / 3, 0, 1), lead); add(W[AIR]); } if (W[SIT] > 0.003) { R.sit(t, A, SO); add(W[SIT]); }
      const dStep = R.duty(mw > 0.5 ? 'run' : 'walk', O); { const f = 1 + (WAY.swing - 1) * near, rest = 0.03; P[B.armL * 3 + 1] = (P[B.armL * 3 + 1] + rest) * (1 + (f * (1 + WAY.bias * near) - 1) * W[WALK]) - rest; P[B.armR * 3 + 1] = (P[B.armR * 3 + 1] + rest) * (1 + (f * (1 - WAY.bias * near) - 1) * W[WALK]) - rest; P[B.chest * 3 + 1] += WAY.slouch * near; P[B.neck * 3 + 1] += WAY.slouch * 0.6 * near; P[B.head * 3 + 1] += (WAY.chin - WAY.slouch * 1.4) * near; P[B.head * 3] += WAY.tilt * near; P[B.chest * 3] += WAY.tilt * 0.6 * near; P[L3] += WAY.open * (W[STAND] + W[WALK]); P[R3] += WAY.open * (W[STAND] + W[WALK]); P[HZ] -= (WAY.low * (1 - kSit) + abs(WAY.limp) * gaits * max(0, Math.sign(WAY.limp) * sin(ph * TAU))) * near; }
      if (back && moving) { const k = gaits; P[B.spine * 3 + 1] += 0.05 * k; P[B.neck * 3 + 1] += 0.03 * k; }
      { const y = hipYaw * gaits; P[B.pelvis * 3 + 2] += y; P[B.spine * 3 + 2] -= y * 0.45; P[B.chest * 3 + 2] -= y * 0.55; }
      if (kSit > 0.001 && kSit < 0.999) { const k = sin(Math.PI * kSit); P[B.pelvis * 3 + 1] += 0.34 * k; P[B.spine * 3 + 1] += 0.22 * k; P[B.chest * 3 + 1] += 0.12 * k; P[B.neck * 3 + 1] -= 0.22 * k; P[B.armL * 3 + 1] -= 0.4 * k; P[B.armR * 3 + 1] -= 0.4 * k; P[HX] += 0.05 * k; } // sitting down and getting up the weight goes forward over the feet
      if (seatK > 0) { seatK = max(0, seatK - dt / 0.85); const k = ease(seatK), a = seatA * k; P[HX] += seatX * k; P[HY] += seatY * k; P[B.pelvis * 3 + 2] += a; }
      // ---- weight: the whole body leans into a start, against a stop, into a bend and against the push of a moving floor, from the feet up
      const push = s.slide, pf = push ? clamp(push[0], -5, 5) : 0, pl = push ? clamp(push[1], -5, 5) : 0, fast = clamp(v / 2, 0.35, 1), up = clamp(slope * 0.3, -0.12, 0.2) * gaits, tip = nod.pull(jump ? 0 : clamp((af * 0.034 * fast + pf * 0.055) * (1 - kSit * 0.4), -0.27, 0.3), dt), lean = roll.pull(jump ? 0 : clamp((al * 0.036 * fast + pl * 0.055) * (1 - kSit * 0.4), -0.3, 0.3), dt);
      { const g = kSit, legs = 1 - g; P[HX] += sin(tip) * 0.62 * legs; P[HY] += sin(lean) * 0.62 * legs; P[HZ] -= (abs(tip) * 0.16 + abs(lean) * 0.1) * legs; P[B.pelvis * 3 + 1] += tip * 0.5 + up * 0.45; P[B.spine * 3 + 1] += tip * 0.34 + up * 0.4; P[B.chest * 3 + 1] += tip * 0.2 + up * 0.3; P[B.neck * 3 + 1] -= tip * 0.45 + up * 0.5; P[B.head * 3 + 1] -= tip * 0.3 + up * 0.35; P[B.pelvis * 3] -= lean * 0.55; P[B.spine * 3] -= lean * 0.3; P[B.chest * 3] -= lean * 0.15; P[B.neck * 3] += lean * 0.4; P[B.head * 3] += lean * 0.4; }
      { const off = clamp((hypot(tip, lean) - 0.1) * 3.2, 0, 0.7) * (1 - W[RUN]) * (1 - kSit) * (push ? 1 : 0.35); if (off > 0.01) { P[B.armL * 3] += off * 0.8; P[B.armR * 3] -= off * 0.8; P[B.armL * 3 + 1] -= off * 0.4; P[B.armR * 3 + 1] -= off * 0.4; P[B.foreL * 3 + 1] -= off * 0.6; P[B.foreR * 3 + 1] -= off * 0.6; } } // out of balance the arms go out
      turnK += (clamp(spin * 0.16, -0.5, 0.5) - turnK) * damp(7, dt); { const f = s.first ? 0 : 1; P[B.spine * 3 + 2] += turnK * 0.12; P[B.chest * 3 + 2] += turnK * 0.22; P[B.neck * 3 + 2] += turnK * 0.4 * f; P[B.head * 3 + 2] += turnK * 0.45 * f; } // into a turn the head goes first, then the shoulders
      // ---- breath, deeper after a run
      effort += ((v > 3 ? 1 : v > 1 ? 0.12 : 0) - effort) * damp(v > 3 ? 0.16 : 0.07, dt); breath += dt * (0.24 + 0.5 * effort) * TAU; { const b = sin(breath) * (0.007 + 0.036 * effort) * (1 - 0.6 * W[RUN]); P[B.chest * 3 + 1] -= b; P[B.neck * 3 + 1] += b * 0.8; P[B.armL * 3] += b * 0.6; P[B.armR * 3] -= b * 0.6; }
      if (W[STAND] > 0.5) { const e = effort * W[STAND]; P[B.spine * 3 + 1] += e * 0.14; P[B.chest * 3 + 1] += e * 0.08; P[B.neck * 3 + 1] -= e * 0.14; }
      // ---- landing: knees, back and arms take it up, the more the higher
      if (!jump) { if (wasAir) { landing = clamp(-fall, 0, 9); sink.kick(-landing * 0.62); } wasAir = false; } else { wasAir = true; fall = min(0, s.vz || 0); }
      const drop = sink.pull(s.mode === 'crouch' ? -0.13 : 0, dt), squat = clamp(-drop / 0.3, 0, 1.2) * (1 - kSit); if (squat > 0.01) { P[B.pelvis * 3 + 1] += 0.42 * squat; P[B.spine * 3 + 1] += 0.3 * squat; P[B.chest * 3 + 1] += 0.16 * squat; P[B.neck * 3 + 1] -= 0.4 * squat; P[HX] -= 0.07 * squat; const k = 1 - W[RUN], b = s.mode === 'crouch' ? -0.7 : 0.55; P[B.armL * 3 + 1] -= b * squat * k; P[B.armR * 3 + 1] -= b * squat * k; P[B.armL * 3] += 0.2 * squat * k; P[B.armR * 3] -= 0.2 * squat * k; }
      // ---- waiting
      idle = !moving && !jump && !sit && !s.busy && !s.first && !STYLE[s.style] ? idle + dt : 0; if (act < 0 && idle > 5 + (sin(t * 3.7 + seed) + 1) * 3) { act = Math.floor((sin(t * 91.7 + seed * 7) * 0.5 + 0.5) * (ACTS.length - 0.001)); actU = 0; } if (act >= 0) { const T = ACTS[act][0]; actU = idle ? actU + dt : max(actU, T); const on = actU < T; actK += ((on ? 1 : 0) - actK) * damp(on ? 4 : 8, dt); ACTS[act][1](ease(actK), clamp(actU / T, 0, 1)); if (!on && actK < 0.02) { act = -1; actK = 0; idle = min(idle, 1); } }
      // ---- what the hands are busy with
      { const now = STYLE[s.style]; if (now && !(now in arm)) arm[now] = fresh ? 1 : 0; for (const k in arm) { if (arm[k] === 0 && k !== now) continue; const T = k === 'phone' ? 1.15 : 0.55; arm[k] = clamp(arm[k] + (k === now ? dt : -1.3 * dt) / T, 0, 1); if (!arm[k]) continue; const w = ease(k === 'phone' ? arm[k] / 0.4 : arm[k]); Q.set(P); OVER[k](Q, t, W[WALK] + W[RUN], ph, arm[k]); for (let i = 0; i < SIZE; i++) if (i < FEET || i >= GRAB) P[i] += (Q[i] - P[i]) * w; } }
      // ---- the eyes lead, the chest follows; on the way people look at this and that
      if ((wander -= dt) < 0) { wander = glance ? 2.5 + dice() * 6 : 0.7 + dice() * 1.4; glance = glance || STYLE[s.style] === 'phone' ? 0 : (dice() - 0.5) * 1.7; } look2 += ((s.look || s.first || !moving || running ? 0 : glance * near) - look2) * damp(4, dt);
      const see = s.first ? 0 : clamp((s.look || 0) + look2, -1.25, 1.25), ly = lookY.pull(see, dt), cy = chestY.pull(see * (moving ? 0.08 : 0.2), dt), lp = lookP.pull(clamp(s.pitch || 0, -0.6, 0.6), dt); P[B.chest * 3 + 2] += cy; P[B.neck * 3 + 2] += (ly - cy) * 0.42; P[B.head * 3 + 2] += (ly - cy) * 0.5; P[B.neck * 3 + 1] -= lp * 0.35; P[B.head * 3 + 1] -= lp * 0.45;
      // ---- arms hang from the shoulders: they come after, and swing on when the body stops
      { const kick = -clamp(af, -8, 8) * 0.012 * (1 - W[RUN] * 0.5); for (let i = 0; i < 4; i++) { const j = (i === 0 ? B.armL : i === 1 ? B.armR : i === 2 ? B.foreL : B.foreR) * 3 + 1, w = P[j]; if (fresh) swing[i].set(w); P[j] = min(swing[i].pull(w - (i < 2 ? kick * -1 : 0), dt), i < 2 ? 1.25 : -0.03); } }
      // ---- eyes that jump ahead of the head and rest, lids that fall when they jump, hands that close with effort
      { const far = see - ly + turnK * 0.5, high = clamp(s.pitch || 0, -0.6, 0.6) - lp, down = STYLE[s.style] === 'phone' ? -0.3 : s.style === 'work' ? -0.28 : 0; eye.next -= dt; if (eye.next < 0) { eye.next = 0.5 + dice() * (s.look ? 2.6 : 1.9); const k = down ? 0.3 : 1; eye.tx = (dice() - 0.5) * (moving ? 0.3 : 0.5) * k; eye.ty = (dice() - 0.6) * 0.16 * k; if (dice() < 0.3) eye.shut = 1; }
        const x = clamp(eye.tx * (s.look ? 0.25 : 1) + far, -0.5, 0.5), y = clamp(eye.ty + high + down, -0.38, 0.3); if (hypot(x - eye.x, y - eye.y) > 0.42) eye.shut = 1; const k = damp(38, dt); eye.x += (x - eye.x) * k; eye.y += (y - eye.y) * k; eye.shut -= dt / 0.17;
        const glad = s.style === 'selfie' ? 0.9 : s.style === 'talk' ? 0.25 + 0.5 * max(0, sin(t * 5.3) * sin(t * 1.7)) : s.style === 'listen' ? 0.3 + 0.25 * sin(t * 0.6) : s.look && !s.pitch ? 0.35 : 0.06 + WAY.bias * 0.4 - effort * 0.25; eye.smile += (glad - eye.smile) * damp(4, dt); }

      // ---------------------------------------------------------------- feet on the ground
      const plant = !jump, rise = s.z - lastZ; if (floor || !plant) { for (const f of feet) f.z += rise; if (base != null) base += rise; } lastZ = s.z; if (base == null) base = s.z;
      const e = s.heading + rel * gaits, ce = cos(e), se = sin(e), yaw = s.heading + hipYaw * gaits, cn = -sin(yaw), sn = cos(yaw), sa = seatK > 0 ? ease(seatK) : 0; let low = 0, high = 0, stood = 0;
      for (let i = 0; i < 2; i++) { // where the pose wants each foot, in the city
        const f = feet[i], g = f.g, X = P[g] * K, Y = P[g + 1] * K; f.wx = s.x + ce * X + cn * Y; f.wy = s.y + se * X + sn * Y; f.aim = yaw + P[g + 4]; if (push && !moving && !sit) { f.wx += (c * tip - q * lean) * 0.6; f.wy += (q * tip + c * lean) * 0.6; } if (sa) { f.wx += (c * seatX - q * seatY) * sa * K; f.wy += (q * seatX + c * seatY) * sa * K; f.aim += seatA * sa; } f.f = P[g + 3]; f.toe = P[g + 5]; f.lift = max(0, P[g + 2]);
        if (fresh) { f.x = f.wx; f.y = f.wy; f.z = floor ? s.z : G(f.wx, f.wy, s.z + 0.2); if (abs(f.z - s.z) > 0.6) f.z = s.z; f.yaw = f.aim; f.step = f.u = 0; f.on = false; f.dx = f.dy = f.over = f.ex = f.ey = 0; f.tz = f.z; }
      }
      for (let i = 0; i < 2; i++) {
        const f = feet[i], o = feet[1 - i], p = (ph + (i ? 0.5 : 0)) % 1, air = (p - dStep) / (1 - dStep), wasOn = f.on; let hold = false;
        if (!plant) { const k = damp(14, dt); f.on = false; f.step = 0; f.x += mx; f.y += my; f.x += (f.wx - f.x) * k; f.y += (f.wy - f.y) * k; f.z += (s.z - f.z) * k; f.yaw += wrap(f.aim - f.yaw) * k; f.dx = f.x - f.wx; f.dy = f.y - f.wy; f.sx = f.x; f.sy = f.y; f.sz = f.z; f.syaw = f.yaw; f.u = 0.5; f.over = f.ex = f.ey = 0; f.tz = s.z; f.landed = false; if (floor) f.z = s.z; continue; }
        if (moving) {
          f.step = 0; const u = back ? 1 - air : air; hold = p < dStep && (wasOn || (back ? p > 0.2 : p < 0.35)); if (!hold) { if (wasOn || u < f.u - 0.3) { f.sx = f.x; f.sy = f.y; f.sz = f.z; f.syaw = f.yaw; f.dx = f.x - f.wx; f.dy = f.y - f.wy; f.over = 0; f.on = false; f.ex = f.ey = 0; } f.u = clamp(u, 0, 1); aimAt(f, s, G, floor, dStep, ce, se, cn, sn, K, V, dt); }
          else if (!f.on) { f.on = true; f.z = f.tz ?? f.z; if (floor) f.z = s.z; else { const z = G(f.x, f.y, s.z + 0.25); f.z = f.landed ? f.tz : abs(z - s.z) < 0.6 ? z : s.z; } f.landed = false; }
        } else { // standing: one foot after the other steps to where it belongs
          if (!f.step && !f.on && !fresh) begin(f, s, 0.26); else if (!f.step && !o.step && W[STAND] + W[SIT] > 0.55) { const off = hypot(f.x - f.wx, f.y - f.wy) / H, tw = abs(wrap(f.yaw - f.aim)), oo = hypot(o.x - o.wx, o.y - o.wy) / H, ot = abs(wrap(o.yaw - o.aim)); if ((off > (sit ? 0.06 : 0.085) || tw > 0.38) && !(oo + ot * 0.25 > off + tw * 0.25 + 0.02)) begin(f, s, abs(spin) > 1.2 || off > 0.25 ? 0.25 : 0.34); }
          if (f.step) { f.step += dt / f.T; const u = min(1, f.step), k = ease(u), w = sin(u * Math.PI), aim = f.aim + clamp(spin * 0.17, -0.5, 0.5); f.tz = floor ? s.z : G(f.wx, f.wy, s.z + 0.25); if (abs(f.tz - s.z) > 0.6) f.tz = s.z; f.x = f.sx + (f.wx - f.sx) * k; f.y = f.sy + (f.wy - f.sy) * k; f.yaw = f.syaw + wrap(aim - f.syaw) * k; f.z = f.sz + (f.tz - f.sz) * (f.tz > f.sz ? ease(u * 1.7) : ease(u * 1.7 - 0.7)); const far = min(1, hypot(f.wx - f.sx, f.wy - f.sy) * 4 + abs(wrap(aim - f.syaw))); f.lift = max(f.lift, w * (0.022 + 0.045 * far)); f.f = max(f.f * (1 - u), 0) + (u < 0.45 ? 0.38 * sin((u / 0.45) * Math.PI) : -0.2 * sin(((u - 0.45) / 0.55) * Math.PI)) * far; f.toe = f.f * 0.4; if (u >= 1) { f.step = 0; f.on = true; } } else hold = true;
        }
        if (flip && !f.on) { f.el = f.l0 - f.lift; f.ef = f.f0 - f.f; } else { const k = f.on ? 0 : 1 - damp(13, dt); f.el *= k; f.ef *= k; } f.lift += f.el; f.f += f.ef; f.toe += f.ef * 0.5; f.l0 = f.lift; f.f0 = f.f; // a change of plan in the middle of a step does not make the foot jump
        if (hold) { f.on = true; const dx = f.x - f.wx, dy = f.y - f.wy, d = hypot(dx, dy), m = (moving ? 0.34 : 0.5) * H; if (d > m) { f.x = f.wx + (dx * m) / d; f.y = f.wy + (dy * m) / d; } } // a leg cannot be longer than it is
        f.dyaw = clamp(wrap(f.yaw - yaw), -1.05, 1.05); f.yaw = yaw + f.dyaw; // in a fast turn the foot pivots on its ball
        if (f.on) { if (!stood) low = high = f.z; else { low = min(low, f.z); high = max(high, f.z); } stood++; }
      }
      if (!floor && moving) { const k = 0.45, z = (G(s.x + ce * k, s.y + se * k, s.z + 0.2) - G(s.x - ce * k, s.y - se * k, s.z + 0.2)) / (2 * k); slope += ((abs(z) < 1.4 ? clamp(z, -0.8, 0.8) : 0) - slope) * damp(6, dt); } else slope -= slope * damp(6, dt);
      // ---- the hips ride smoothly over it all, low enough for the lower foot
      if (plant) {
        let next = s.z, r = 12; if (!floor && stood) { if (!moving) next = low + (high - low) * 0.38; else { // going down the standing knee bends until the other foot is there, going up the leg in front lifts the body once it has the weight
          const pl_ = (ph + 1) % 1, i = back ? (feet[0].on && (!feet[1].on || pl_ > 0.25) ? 0 : 1) : feet[0].on && (!feet[1].on || pl_ < 0.5) ? 0 : 1, a = feet[i], b = feet[1 - i], p = (ph + (i ? 0.5 : 0)) % 1, u = back ? dStep - p : p, was_ = b.on ? b.z : b.sz; r = 22;
          next = !b.on && b.tz < a.z - 0.02 ? a.z + (b.tz - a.z) * ease((b.u - 0.15) / 0.8) : a.z > was_ + 0.02 && a.z - was_ < 0.5 ? was_ + (a.z - was_) * ease(u / 0.42) : a.z; } }
        base += (next - base) * (fresh ? 1 : damp(r, dt));
      } else base = s.z; over -= over * damp(9, dt); const dz = P[HZ] + max(-0.44, drop) - over, hang = (base - s.z) / H; pel = dz + hang;
      R.fk(P); for (let i = 0; i < 2; i++) { const f = feet[i], x = f.x - s.x, y = f.y - s.y, far = R.put(f.side, (c * x + q * y) / K, (c * y - q * x) / K, (f.z - base) / H + f.lift - dz, f.f, f.dyaw + (yaw - s.heading), f.toe); if (f.on && far > 0.002) over = max(over, min(0.14, over + far)); }
      R.hang(P, dz); R.joint(B.handR, J); me.hand[0] = J[0]; me.hand[1] = J[1]; me.hand[2] = J[2] + pel;
      started = true; R.emit(out, at, pel); R.hands(P, out, at); const m = at + R.FACE; if (m + 16 <= out.length) { out[m] = sin(Math.PI * clamp(eye.shut, 0, 1)); out[m + 1] = eye.x; out[m + 2] = eye.y; out[m + 3] = clamp(eye.smile, -0.3, 1); } return pel;
    },
  };
  const begin = (f, s, T) => { f.step = 1e-4; f.T = T; f.sx = f.x; f.sy = f.y; f.sz = f.z; f.syaw = f.yaw; f.on = false; };
  /** A foot in the air: on its way from where it left the ground to where it will come down. Looks at the ground there: a whole tread for the foot, no heel over an edge going down, no toes in the riser going up. */
  function aimAt(f, s, G, floor, d, ce, se, cn, sn, K, V, dt) {
    const shoe = R.use(), HEEL = -shoe.heel - 0.008, TIP = shoe.tip + 0.012, u = f.u, k0 = 1 - ease(u / 0.75), rest = ((1 - u) * (1 - d) * S * me.h) / max(V, 0.3); let shift = 0, tz = s.z;
    if (!floor) {
      if (u < 0.8) { // where it lands: the body moves on until then
        const X = (0.243 * S + (back ? -d * S : 0)) * K, Y = P[f.g + 1] * K, lx = s.x + vx * rest + ce * X + cn * Y, ly = s.y + vy * rest + se * X + sn * Y, zt = s.z + 0.3 + max(0, slope) * 0.4, hz = G(lx + ce * HEEL, ly + se * HEEL, zt), bz = G(lx + ce * TIP, ly + se * TIP, zt); tz = max(hz, bz); if (abs(hz - bz) > 0.045) { let a = HEEL, b = TIP; for (let n = 0; n < 4; n++) { const m = (a + b) / 2; if (abs(G(lx + ce * m, ly + se * m, zt) - hz) < 0.045) a = m; else b = m; } const edge = (a + b) / 2, part = (edge - HEEL) / (TIP - HEEL); if (bz > hz) { if (part > 0.52) { shift = edge - TIP - 0.012; tz = hz; } else { tz = bz; shift = 0; } } else if (part < 0.55) { shift = edge - HEEL + 0.012; tz = bz; } else { tz = hz; } }
        if (abs(tz - s.z) > 0.75) { tz = s.z; shift = 0; } f.tz = tz; f.over += (shift - f.over) * damp(u < 0.1 ? 60 : 16, dt); f.landed = true;
      } tz = f.tz;
    } else { f.tz = tz; f.landed = true; f.over = 0; }
    const k1 = ease(u), kf = 1 - damp(11, dt); let x = f.wx + f.dx * k0 + ce * f.over * k1, y = f.wy + f.dy * k0 + se * f.over * k1; if (flip) { f.ex = f.x - x; f.ey = f.y - y; } else { f.ex *= kf; f.ey *= kf; } x += f.ex; y += f.ey; f.x = x; f.y = y; f.yaw = f.syaw + wrap(f.aim - f.syaw) * ease(u / 0.7);
    if (floor) { f.z = s.z; return; } const step = tz - f.sz; let z = f.sz + step * (step > 0 ? ease(u / 0.5) : ease((u - 0.35) / 0.65)); if (abs(step) > 0.03 || abs(slope) > 0.1) { const a = max(G(x + ce * TIP * 0.9, y + se * TIP * 0.9, s.z + 0.35), G(x + ce * HEEL, y + se * HEEL, s.z + 0.35)); z = max(z, min(a, max(f.sz, tz) + 0.02) + 0.012 * (1 - k1)); f.lift += sin(u * Math.PI) * 0.035; } f.high = z > f.z ? f.z + (z - f.z) * damp(38, dt) : f.z + (z - f.z) * damp(22 + 30 * k1, dt); f.z = f.high;
  }
  return me;
}
