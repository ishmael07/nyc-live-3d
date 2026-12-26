// How a car moves: engine and gears, four tyres in two axles whose grip runs out, brakes, a hand brake that lets the back step out, springs that dip and roll the body, kerbs that knock on them.
// No browser and no three.js in here: numbers in, numbers out, so that the tests can drive every type for minutes in a blink.
const { min, max, abs, hypot, cos, sin, sign, atan2, atan, exp, sqrt, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), TAU = PI * 2;
export const wrap = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI, STEP = 1 / 60;
const G = 9.81;
/** What makes one car another. m kg, L between the axles, a from the middle to the front axle, hp, top m/s, grip of the tyres on dry asphalt, back: grip of the back tyres against the front ones (under 1 the tail is loose),
 *  low: height of the weight, steer: how far the wheels turn (radians) and how quickly, soft: springs, drive: share of the back axle, gears, thirst for revs. */
const kind = (o) => ({ m: 1500, L: 2.82, a: 1.44, hp: 170, top: 50, grip: 1.06, back: 1.03, low: 0.54, lock: 0.62, quick: 1, soft: 1, rear: 0, gears: 6, brake: 1, idle: 750, red: 6200, tough: 1, ...o });
const SEDAN = kind({}), SUV = kind({ m: 1720, L: 2.69, a: 1.33, hp: 180, top: 48, grip: 1.0, low: 0.64, soft: 1.15 });
export const KINDS = [
  SEDAN, SUV,
  { ...SUV, m: 1780, hp: 185, soft: 1.3, brake: 1.05, quick: 1.12 }, // a cab: tired springs, a driver who knows its brakes
  { ...SEDAN, m: 1620, hp: 180, soft: 1.3, quick: 1.12 },
  kind({ m: 2550, L: 3.68, a: 1.93, hp: 240, top: 41, grip: 0.86, back: 1.06, low: 0.86, lock: 0.66, quick: 0.8, soft: 1.5, rear: 1, tough: 1.5 }),
  kind({ m: 5600, L: 4.17, a: 2.42, hp: 250, top: 33, grip: 0.76, back: 1.1, low: 1.12, lock: 0.72, quick: 0.62, soft: 1.7, rear: 1, brake: 0.85, idle: 620, red: 3200, tough: 2.4 }),
  kind({ m: 2480, L: 2.85, a: 1.44, hp: 355, top: 52, grip: 0.95, low: 0.72, quick: 0.92, soft: 1.45, rear: 0.7, red: 5800, tough: 1.35 }),
  kind({ m: 2050, L: 3.06, a: 1.6, hp: 260, top: 47, grip: 0.95, low: 0.62, soft: 1.3, quick: 0.95 }),
  kind({ m: 2350, L: 2.85, a: 1.44, hp: 400, top: 61, grip: 1.12, back: 1.0, low: 0.64, soft: 0.9, rear: 0.7, quick: 1.15, brake: 1.15, tough: 1.8 }), // police: stiff, strong, loud
  kind({ m: 2350, L: 3.68, a: 1.93, hp: 330, top: 47, grip: 0.92, back: 0.93, low: 0.74, soft: 1.35, rear: 1, quick: 0.86, tough: 1.5 }),
  kind({ m: 2050, L: 3.06, a: 1.6, hp: 260, top: 47, grip: 0.95, low: 0.62, soft: 1.3, quick: 0.95 }),
  kind({ m: 1180, L: 2.52, a: 1.27, hp: 128, top: 48, grip: 1.08, low: 0.5, quick: 1.2, soft: 0.9, tough: 0.85 }),
  kind({ m: 1640, L: 2.76, a: 1.44, hp: 182, top: 50, grip: 1.03, low: 0.58, rear: 0.4 }),
  kind({ m: 1950, L: 2.62, a: 1.4, hp: 270, top: 42, grip: 0.9, back: 0.97, low: 0.78, soft: 1.5, rear: 0.5, tough: 1.5 }),
  kind({ m: 1850, L: 2.92, a: 1.5, hp: 220, top: 47, grip: 0.88, back: 0.9, low: 0.58, lock: 0.66, quick: 0.8, soft: 1.75, rear: 1, gears: 4, red: 4800, tough: 1.25 }), // the old one: a boat on rubber springs, and it likes to go sideways
];
/** What lies under the wheels: how much grip is left, and what rolls hard. */
export const GROUND = { road: [1, 0.013], walk: [0.96, 0.016], grass: [0.62, 0.09] };
/** Rain, standing water and snow take grip away. */
export const slick = (w) => 1 - 0.3 * clamp(w?.wet || 0, 0, 1) - 0.36 * clamp(w?.white || 0, 0, 1);

/** Gives a car (anything with x, y, h, t) what it needs to be driven. */
export function body(c) {
  const K = KINDS[c.t] || SEDAN; if (c.b?.K === K) return c.b; const long = c.len || c.l || 4.8, wide = c.w || 1.85;
  return (c.b = { K, vx: cos(c.h) * (c.v || 0), vy: sin(c.h) * (c.v || 0), yr: 0, m: K.m, i: (K.m * (long * long + wide * wide)) / 12 * 1.05, z: c.z || 0, vz: 0, air: 0, gear: 1, shift: 0, rpm: K.idle, load: 0, spin: 0, slipF: 0, slipR: 0, skid: 0, ax: 0, ay: 0, dipV: 0, leanV: 0, dip: 0, lean: 0, nose: 0, tilt: 0, hop: 0, w: [0, 0, 0, 0].fill(c.z || 0), on: false, health: 100, still: 0, slide: 0, wheel: 0, ground: 'road', back: false });
}
/** How far the front wheels turn at most at this speed (radians), for grip mu. */
export const locked = (K, u, mu = 1.2 * K.grip) => min(K.lock, atan((K.L * mu * G * 1.5) / max(6, u * u)) + 0.028);
const tq = (r) => 0.62 + 0.38 * sin(min(1, max(0.06, r)) * PI * 0.72); // torque over the revs, 0..1
const TOPS = [0, 0.19, 0.33, 0.49, 0.67, 0.84, 1.04], TOPS4 = [0, 0.3, 0.55, 0.82, 1.06]; // where each gear runs out, share of the top speed

/** One sixtieth of a second (or less). i: { gas 0..1, brake 0..1, steer -1 (left) .. 1 (right), hand } ; w: { slick 0..1, ground(x, y, z) -> 'road' | 'walk' | 'grass', height(x, y, z), slope(c): how steeply the road climbs ahead of the car }. */
export function drive(c, i, dt, w) {
  const b = c.b || body(c), K = b.K, cs = cos(c.h), sn = sin(c.h); let u = b.vx * cs + b.vy * sn, v = -b.vx * sn + b.vy * cs; const sp = hypot(b.vx, b.vy), A = K.a, B = K.L - K.a;
  const hill = w.slope ? w.slope(c) : 0; b.ground = w.ground ? w.ground(c.x, c.y, b.z) : 'road'; const [gg, roll] = GROUND[b.ground] || GROUND.road, mu = 1.2 * K.grip * gg * (w.slick ?? 1) * (b.air > 0.06 ? 0.05 : 1);
  // ---- the pedals: the brake is the way back once the car stands
  let gas = clamp(i.gas || 0, 0, 1), brake = clamp(i.brake || 0, 0, 1); const hand = !!i.hand; if (b.back) { if (gas > 0.05 && u > -0.6) b.back = false; } else if (brake > 0.05 && gas < 0.05 && u < 0.45 && !hand) b.back = true; if (b.back && brake < 0.05 && abs(u) < 0.3) b.back = false;
  let push = b.back ? -brake : gas, stop = b.back ? gas : brake; if (!b.on) push = 0; const dead = b.health <= 0 || !b.on;
  // ---- steering: less of it the faster one goes, as nobody turns the wheel all the way at 60; into a slide it finds the way out by itself
  const fast = max(0, abs(u)), most = min(K.lock, atan((K.L * mu * G * 1.5) / max(6, fast * fast)) + 0.028), slipAng = sp > 3 && u > 1 ? atan2(v, u) : 0, want = clamp(-(i.steer || 0) * most + clamp(slipAng, -0.6, 0.6) * (hand ? 0.35 : 0.72) * clamp((sp - 3) / 5, 0, 1), -K.lock, K.lock), rate = (abs(want) < abs(c.steer) ? 5.2 : 3.1) * K.quick * (1 - 0.35 * clamp(fast / 35, 0, 1)) * dt;
  c.steer = (c.steer || 0) + clamp(want - (c.steer || 0), -rate, rate); b.wheel = i.steer || 0;
  // ---- engine and gears
  const tops = K.gears === 4 ? TOPS4 : TOPS, n = tops.length - 1, au = abs(u); if (b.shift > 0) b.shift -= dt; let g = b.gear; const topOf = (q) => tops[q] * K.top; const revs = b.back ? au / (0.2 * K.top) : au / topOf(g);
  if (!b.back && b.shift <= 0) { const up = 0.62 + 0.33 * gas; if (g < n && revs > up) { b.gear = ++g; b.shift = K.gears === 4 ? 0.34 : 0.2; } else if (g > 1 && au / topOf(g - 1) < (gas > 0.9 ? 0.72 : 0.44)) { b.gear = --g; b.shift = 0.12; } }
  const r = clamp(b.back ? au / (0.2 * K.top) : au / topOf(g), 0, 1.02), P = K.hp * 746 * 0.86; let F = 0; if (!dead && push) { const f = min(P / max(au, 4.2), K.m * G * 0.62) * tq(max(r, 0.35)) * (b.health < 30 ? 0.55 : 1) * (b.shift > 0 ? 0.12 : 1); F = push > 0 ? (u > K.top * 1.02 ? 0 : f * push) : u < -K.top * 0.2 ? 0 : f * 0.62 * push; }
  const drag = -(0.42 * u * au * (K.m / 1500) ** 0.7 + (roll * K.m * G + (push || dead ? 0 : K.m * 0.38)) * clamp(u / 0.4, -1, 1)) - K.m * G * 0.96 * hill * (au < 0.25 && !push ? 0 : 1); // on a ramp the weight pulls, and a car left alone on it stands in gear; air, tyres, the engine that holds back
  // ---- how the weight sits on the axles: forward on the brakes, back on the gas
  const load = (K.m * b.ax * K.low) / K.L, Nf = max(0.12, (K.m * G * B) / K.L - load), Nr = max(0.12, (K.m * G * A) / K.L + load), brk = stop * K.brake * K.m * G * 1.3;
  // what each axle would do along the car: the drive, the brakes, the locked back wheels
  let Lf = F * (1 - K.rear) - sign(u) * min(brk * 0.64, abs(u) * K.m * 0.5 / dt), Lr = F * K.rear - sign(u) * min(brk * 0.36, abs(u) * K.m * 0.5 / dt); const mf = mu * Nf, mr = mu * Nr * K.back; const spin = max(0, abs(F * (1 - K.rear)) / mf - 1, abs(F * K.rear) / mr - 1);
  b.spin += ((push ? min(1, spin * 1.4) : 0) - b.spin) * min(1, dt * 12); const lock = stop > 0.92 && au > 4 ? 0.88 : 1; // the front ones still steer on full brakes, as with every car of today
  Lf = clamp(Lf, -mf * 0.97 * lock, mf * 0.97); Lr = hand ? 0 : clamp(Lr, -mr * 0.95, mr * 0.95);
  // ---- sideways: each axle holds as well as it can; what it cannot hold slides
  const cd = cos(c.steer), sd = sin(c.steer), m = K.m, I = b.i; let yr = b.yr, sf = 0, sr = 0; const SUB = 2, h = dt / SUB;
  for (let k = 0; k < SUB; k++) {
    u += ((Lf * cd + Lr + drag) / m) * h; v += ((Lf * sd) / m) * h; yr += ((Lf * sd * A) / I) * h;
    { // front: across the direction the wheels point
      const vf = v + yr * A, side = -u * sd + vf * cd, soft = 1 / m + (A * A * cd * cd) / I, need = (-side / soft) * 0.55, cap = sqrt(max(0.02, 1 - (Lf / mf) ** 2)) * mf * h, j = clamp(need, -cap, cap) * (abs(need) > cap * 2.2 ? 0.92 : 1); sf = max(sf, abs(need) - cap > 0 ? abs(side) : 0); u -= (j * sd) / m; v += (j * cd) / m; yr += (j * cd * A) / I; }
    { // back: along the car; with the hand brake on they only drag against the way they slide
      const vr = v - yr * B; if (hand && b.air < 0.05) { const s = hypot(u, vr), cap = mu * Nr * 0.72 * h, soft = 1 / m + (B * B) / I; if (s > 0.02) { const jx = -clamp((u / s) * cap, -abs(u) * m * 0.45, abs(u) * m * 0.45), jy = -clamp((vr / s) * cap, -abs(vr) / soft * 0.8, abs(vr) / soft * 0.8); u += jx / m; v += jy / m; yr -= (jy * B) / I; } sr = max(sr, s > 1.5 ? abs(vr) + s * 0.3 : 0); }
      else { const soft = 1 / m + (B * B) / I, need = (-vr / soft) * 0.55, q = min(0.96, abs(Lr / mr)), cap = sqrt(1 - q * q) * mr * h, j = clamp(need, -cap, cap) * (abs(need) > cap * 2.2 ? 0.86 : 1); sr = max(sr, abs(need) - cap > 0 ? abs(vr) : 0); v += j / m; yr -= (j * B) / I; } }
  }
  if (K.rear > 0.5 && b.spin > 0.1 && u > 1) sr = max(sr, b.spin * 1.5); yr *= exp(-dt * (sp < 1 ? 6 : 0.35)); if (au < 0.12 && !push && (stop || hand || abs(u) < 0.03) && abs(v) < 0.1) { u = v = 0; yr *= 0.5; }
  // ---- back into the street
  const cu = b.vx * cs + b.vy * sn, cv = -b.vx * sn + b.vy * cs, ax = (u - cu) / dt, ay = (v - cv) / dt; b.vx = u * cs - v * sn; b.vy = u * sn + v * cs; b.yr = yr; c.h = wrap(c.h + yr * dt); c.x += b.vx * dt; c.y += b.vy * dt; c.v = u; const e = min(1, dt * 14); b.ax += (clamp(ax, -14, 9) - b.ax) * e; b.ay += (clamp(ay, -14, 14) - b.ay) * e;
  b.slipF += (sf - b.slipF) * min(1, dt * 16); b.slipR += (sr - b.slipR) * min(1, dt * 16); b.slide = slipAng; const lockup = stop > 0.92 && au > 4 && b.ax < -5 ? 0.35 : 0; b.skid = b.air > 0.05 ? 0 : clamp(max(b.slipF / 5.5, b.slipR / 4.2, b.spin * 0.8, lockup) - 0.12, 0, 1);
  const Rw = c.r || 0.35; c.roll = ((c.roll || 0) + ((hand ? 0 : u) * dt) / Rw + (u > -1 && push > 0 ? b.spin * dt * 26 * (K.rear ? 1 : 0.6) : 0)) % TAU;
  const target = dead ? 0 : max(K.idle, K.idle + (K.red - K.idle) * clamp(max(r, b.spin * 0.9, au < 3 ? abs(push) * 0.34 : 0), 0, 1)); b.rpm += (target - b.rpm) * min(1, dt * (b.shift > 0 ? 9 : 14)); b.load += ((dead ? 0 : abs(push)) - b.load) * min(1, dt * 10); c.brake = stop > 0.05 || (b.back && stop) ? 1 : max(0, (c.brake || 0) - dt * 9);
  springs(c, b, dt, w, hill * u); return c;
}
/** The body on its springs, and the four wheels on what they stand on. */
function springs(c, b, dt, w, climb = 0) {
  if (climb && b.air <= 0) { b.z += climb * dt; for (let k = 0; k < 4; k++) b.w[k] += climb * dt; } // up and down a ramp with the road, not after it
  const K = b.K, cs = cos(c.h), sn = sin(c.h), W = 9.6 / sqrt(K.soft), soft = K.soft, f = K.a, r = -(K.L - K.a), q = (c.w || 1.85) / 2 - 0.14; let z0 = 0;
  if (w.height) { let jolt = 0; for (let k = 0; k < 4; k++) { const x = k < 2 ? f : r, y = k & 1 ? -q : q, z = w.height(c.x + x * cs - y * sn, c.y + x * sn + y * cs, b.w[k]), d = z - b.w[k]; b.w[k] += clamp(d, -dt * 9, dt * 9); if (d > 0.02 || d < -0.02) jolt = max(jolt, abs(d)); } z0 = (b.w[0] + b.w[1] + b.w[2] + b.w[3]) / 4; const v = hypot(b.vx, b.vy); if (jolt > 0.05 && v > 3 && b.air <= 0) { b.hop = max(b.hop, min(1, v / 16) * min(1, jolt / 0.12)); } }
  const nose = (b.w[2] + b.w[3] - b.w[0] - b.w[1]) / 2 / K.L, tilt = (b.w[0] + b.w[2] - b.w[1] - b.w[3]) / 2 / (2 * q); // which way the ground tips it
  // over a kerb at speed the whole car is thrown up a little
  const up = z0 - b.z; if (b.air <= 0 && up > 0.03 && hypot(b.vx, b.vy) > 9) { b.vz = max(b.vz, min(1.5, hypot(b.vx, b.vy) * 0.055)); } if (b.vz > 0 || b.z > z0 + 0.015) { b.vz -= G * dt; b.z += b.vz * dt; if (b.z <= z0) { b.z = z0; if (b.vz < -0.5) { b.leanV += (b.vz * (c.x % 1 > 0.5 ? 1 : -1)) * 0.05; b.dipV -= b.vz * 0.25; b.hop = max(b.hop, min(1, -b.vz / 2)); } b.vz = 0; b.air = 0; } else if (b.z > z0 + 0.03) b.air += dt; } else { b.z += (z0 - b.z) * min(1, dt * 22); b.vz = 0; b.air = 0; }
  const dipTo = -b.ax * 0.0068 * soft, leanTo = b.ay * 0.0088 * soft * (K.low / 0.56); let n = dt > 0.02 ? 2 : 1; const h = dt / n; for (; n > 0; n--) { b.dipV += ((dipTo - b.dip) * W * W - 0.62 * W * b.dipV) * h; b.dip = clamp(b.dip + b.dipV * h, -0.075, 0.085); b.leanV += ((leanTo - b.lean) * W * W - 0.66 * W * b.leanV) * h; b.lean = clamp(b.lean + b.leanV * h, -0.13, 0.13); }
  if (b.hop > 0) { b.hop = max(0, b.hop - dt * 5); } b.nose += (nose - b.nose) * min(1, dt * 16); b.tilt += (tilt - b.tilt) * min(1, dt * 16); c.dip = b.dip; c.lean = b.lean; c.z = b.z;
}
/** A car nobody drives any more: hit, or left to roll. */
export const COAST = { gas: 0, brake: 0, steer: 0, hand: true };
/** Speed at a point of the car that lies rx, ry from its middle. */
export const at = (b, rx, ry, o) => { o[0] = b.vx - b.yr * ry; o[1] = b.vy + b.yr * rx; return o; };
/** How long the way to a stop is, metres. */
export const halt = (v, mu = 0.9) => (v * v) / (2 * G * mu);
