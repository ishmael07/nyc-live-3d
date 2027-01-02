// How a car moves: engine and gears, four wheels that each turn, carry their share of the weight and hold as well as the road lets them (tyre.js), brakes with ABS, a hand brake that lets the back step out, four springs with the body on them.
// No browser and no three.js in here: numbers in, numbers out, so that the tests can drive every type for minutes in a blink.
import { slick, curve, hold, loaded } from './tyre.js';
import { modelOf, TABLE } from '../../cars/kinds.js'; import { MODELS } from '../../cars/models.js';
const { min, max, abs, hypot, cos, sin, sign, atan2, atan, exp, sqrt, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), TAU = PI * 2;
export const wrap = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI, STEP = 1 / 60;
const G = 9.81;
export { slick };
/** What makes one car another. m kg, L between the axles, a from the middle to the front axle, hp, top m/s, grip of the tyres on dry asphalt, back: grip of the back tyres against the front ones (under 1 the tail is loose),
 *  low: height of the weight, steer: how far the wheels turn (radians) and how quickly, soft: springs, drive: share of the back axle, gears (1: electric), thirst for revs, bite: how hard it can pull from a stand, in g.
 *  swap: seconds without much pull while it changes gear. hook: how well the driven wheels bite on the gas. pace and slow: small corrections of engine and brakes, so that each model takes the time to sixty and the way to a stop that were measured with the real one (TUNE). */
const kind = (o) => ({ m: 1500, L: 2.82, a: 1.44, hp: 170, top: 50, grip: 1.06, back: 1.03, low: 0.54, lock: 0.62, quick: 1, soft: 1, rear: 0, gears: 6, brake: 1, idle: 750, red: 6200, tough: 1, bite: 0.5, swap: 0.15, hook: 1.06, pace: 1, slow: 0.89, ...o });
const SEDAN = kind({}), SUV = kind({ m: 1720, L: 2.69, a: 1.33, hp: 180, top: 48, grip: 1.0, low: 0.64, soft: 1.15 });
export const KINDS = [
  SEDAN, SUV,
  { ...SUV, m: 1780, hp: 185, soft: 1.3, brake: 1.05, quick: 1.12 }, // a cab: tired springs, a driver who knows its brakes
  { ...SEDAN, m: 1620, hp: 180, soft: 1.3, quick: 1.12 },
  kind({ m: 2550, L: 3.68, a: 1.93, hp: 240, top: 41, grip: 0.86, back: 1.06, low: 0.86, lock: 0.66, quick: 0.8, soft: 1.5, rear: 1, tough: 1.5 }),
  kind({ m: 5600, L: 4.17, a: 2.42, hp: 250, top: 33, grip: 0.76, back: 1.1, low: 1.12, lock: 0.72, quick: 0.62, soft: 1.7, rear: 1, idle: 620, red: 3200, tough: 2.4, swap: 0.3 }),
  kind({ m: 2480, L: 2.85, a: 1.44, hp: 355, top: 52, grip: 0.95, low: 0.72, quick: 0.92, soft: 1.45, rear: 0.7, red: 5800, tough: 1.35 }),
  kind({ m: 2050, L: 3.06, a: 1.6, hp: 260, top: 47, grip: 0.95, low: 0.62, soft: 1.3, quick: 0.95 }),
  kind({ m: 2350, L: 2.85, a: 1.44, hp: 400, top: 61, grip: 1.12, back: 1.0, low: 0.64, soft: 0.9, rear: 0.7, quick: 1.15, brake: 1.15, tough: 1.8 }), // police: stiff, strong, loud
  kind({ m: 2350, L: 3.68, a: 1.93, hp: 330, top: 47, grip: 0.92, back: 0.93, low: 0.74, soft: 1.35, rear: 1, quick: 0.86, tough: 1.5 }),
  kind({ m: 2050, L: 3.06, a: 1.6, hp: 260, top: 47, grip: 0.95, low: 0.62, soft: 1.3, quick: 0.95 }),
  kind({ m: 1180, L: 2.52, a: 1.27, hp: 128, top: 48, grip: 1.08, low: 0.5, quick: 1.2, soft: 0.9, tough: 0.85 }),
  kind({ m: 1640, L: 2.76, a: 1.44, hp: 182, top: 50, grip: 1.03, low: 0.58, rear: 0.4 }),
  kind({ m: 1950, L: 2.62, a: 1.4, hp: 270, top: 42, grip: 0.9, back: 0.97, low: 0.78, soft: 1.5, rear: 0.5, tough: 1.5 }),
  kind({ m: 1850, L: 2.92, a: 1.5, hp: 220, top: 47, grip: 0.88, back: 0.9, low: 0.58, lock: 0.66, quick: 0.8, soft: 1.75, rear: 1, gears: 4, red: 4800, tough: 1.25, swap: 0.3 }), // the old one: a boat on rubber springs, and it likes to go sideways
  kind({ m: 1760, L: 2.72, a: 1.4, hp: 400, top: 66, grip: 1.12, back: 0.97, low: 0.5, quick: 1.12, soft: 0.95, rear: 1, bite: 0.6, swap: 0.1 }), // a coupe
  kind({ m: 1590, L: 2.45, a: 1.24, hp: 380, top: 80, grip: 1.26, back: 1.08, low: 0.44, quick: 1.35, soft: 0.7, rear: 1, bite: 0.8, brake: 1.15, swap: 0.07, hook: 1.25 }), // a sports car
  kind({ m: 5200, L: 4.0, a: 2.3, hp: 280, top: 38, grip: 0.78, back: 1.1, low: 1.0, lock: 0.7, quick: 0.66, soft: 1.6, rear: 1, idle: 650, red: 3400, tough: 2.2, swap: 0.28 }), // an ambulance
];
/** What was missing to the real car: [engine, brakes, launch], found by trying (test/drive-real.test.js checks them). */
const TUNE = { civic: [0.97, 0.919], accord: [1.16, 0.927], camry: [1.17, 0.927], altima: [1.08, 0.927], sonata: [1.17, 0.941], tlx: [1.2, 0.919, 1.16], integra: [1.21, 0.919], bmw3: [1.2, 0.972, 1.43], cclass: [1.2, 0.967, 1.36], mkz: [1.2, 0.912, 1.03], tesla: [1.2, 0.902, 1.1], prius: [1.04, 0.967], charger: [1.2, 0.97, 1.3], crv: [1, 0.976], rav4: [1.06, 0.946], rogue: [1.03, 0.946], forester: [0.95, 0.947], q5: [1.2, 0.954, 1.24], suv: [1.05, 0.945], wagon: [0.98, 0.94], jeep: [1.04, 1.009], highlander: [1.19, 0.952], mdx: [1.2, 0.946, 1.06], explorer: [1.2, 0.963, 1.09], tahoe: [1.02, 0.966], patrol: [1.2, 0.963, 1.17], x5: [1.2, 0.987, 1.36], gle: [1.2, 0.929, 1.14], rangerover: [1.2, 0.938, 1.17], gwagen: [1.2, 0.983, 1.13], cayenne: [1.2, 0.936, 1.14], urus: [1.2, 1.5, 1.36], mini: [1.15, 0.974], mustang: [1.2, 1.043, 1.37], m4: [1.2, 0.939, 1.28], corvette: [1.2, 0.912, 1.54], nsx: [1.2, 0.887, 1.27], f488: [1.2, 0.904, 1.32], p911: [1.2, 0.926, 1.37], huracan: [1.2, 0.909, 1.24], f150: [1.2, 0.977, 1.23], pickup: [1.2, 0.951, 1.15], cybertruck: [1.2, 0.946, 1.07], crown: [0.88, 1.01], impala: [0.84, 0.986], van: [0.87, 0.905], truck: [1.04, 0.926], cop: [1.2, 0.845, 1.1], medic: [1.2, 0.899] };
const tuned = (K, name) => { const q = TUNE[name]; if (q) { K.pace = q[0]; K.slow = q[1]; if (q[2]) { K.bite *= q[2]; K.hook *= q[2]; } } return K; };
for (const [t, name] of [[4, 'van'], [5, 'truck'], [8, 'cop'], [17, 'medic']]) tuned(KINDS[t], name);
const own = new Map(), PLAIN = { sedan: 0, small: 1, large: 6, coupe: 15, sports: 16, pickup: 9 };
/** The numbers of one model (cars/models.js): what is usual for its class, then what it alone has, on the axles its drawing has. A cab has tired springs and a driver who knows its brakes. Those that work keep the numbers of their kind. */
export function made(name, t) {
  const M = MODELS[name], I = TABLE[name], cab = t === 2 || t === 3 || t === 7, k = `${name} ${cab}`; if (!M || M.cls === 'work') return null; let K = own.get(k); if (K) return K; const P = KINDS[PLAIN[M.cls]], wb = I ? { L: I.hub[0] - I.hub[1], a: I.hub[0] } : {}; own.set(k, (K = { ...P, m: M.kg, hp: M.hp, top: M.top, ...M.drive, ...wb })); tuned(K, name); if (cab) { K.soft *= 1.2; K.quick = Math.max(K.quick, 1.12); K.brake = 1.05; } return K;
}
/** The numbers of a car: those of its model, or of its kind when it carries no number. */
export const numbersOf = (c) => (c.no === undefined ? null : made(modelOf(c.t, c.no), c.t)) || KINDS[c.t] || SEDAN;
/** What lies under the wheels: how much grip is left, and what rolls hard. */
export const GROUND = { road: [1, 0.013], walk: [0.96, 0.016], grass: [0.62, 0.09] };

/** Gives a car (anything with x, y, h, t) what it needs to be driven. */
export function body(c) {
  const K = numbersOf(c); if (c.b?.K === K) return c.b; const long = c.len || c.l || 4.8, wide = c.w || 1.85, z = c.z || 0, k = (K.m / 4) * (TAU * 1.3) ** 2 / K.soft, big = K.m > 4000;
  const b = { K, vx: cos(c.h) * (c.v || 0), vy: sin(c.h) * (c.v || 0), yr: 0, m: K.m, i: (K.m * (long * long + wide * wide)) / 12 * 1.05, z, vz: 0, air: 0, gear: 1, shift: 0, rpm: K.idle, load: 0, spin: 0, slipF: 0, slipR: 0, skid: 0, ax: 0, ay: 0, dipV: 0, leanV: 0, dip: 0, lean: 0, nose: 0, tilt: 0, hop: 0, w: [z, z, z, z], on: false, health: 100, still: 0, slide: 0, wheel: 0, ground: 'road', back: false, foot: 0, pedal: 0, stood: 0, let: true,
    // springs: stiffness of one, of its damper in and out, of the tyre; roll bars front and back; mass of a wheel with its axle end; the body's own turning mass
    k, cIn: 0.6 * sqrt((k * K.m) / 4), cOut: 0.72 * sqrt((k * K.m) / 4), kt: big ? 5e5 : 2e5, barF: 0.8 * k, barR: 0.5 * k, mu: big ? 90 : 40, iP: K.m * (K.L * K.L * 0.21 + 0.25), iR: K.m * (wide * wide * 0.1 + 0.02), q: wide / 2 - 0.14, up: z, pitch: 0, roll: 0,
    zu: new Float64Array(4).fill(z), zv: new Float64Array(4), ramp: new Uint8Array(4), zr: new Float64Array(4).fill(z), fz: new Float64Array(4), ws: new Float64Array(4).fill(c.v || 0), mz: new Float64Array(4), rest: new Float64Array(4) };
  const f = (K.m * G * (K.L - K.a)) / K.L / 2, r = (K.m * G * K.a) / K.L / 2; b.rest[0] = b.rest[1] = b.fz[0] = b.fz[1] = f; b.rest[2] = b.rest[3] = b.fz[2] = b.fz[3] = r; return (c.b = b);
}
/** Sets the car down on ground of height z (after it was carried there), without a bounce. */
export function settle(c, z = c.z || 0) { const b = c.b; if (!b) return; b.z = b.up = c.z = z; b.vz = b.dipV = b.leanV = b.pitch = b.roll = b.dip = b.lean = 0; b.w.fill(z); b.zu.fill(z); b.zr.fill(z); b.zv.fill(0); b.ramp.fill(0); b.fz.set(b.rest); b.air = 0; b.rides = true; b.goes = 0; }
/** How far the front wheels turn at most at this speed (radians), for tyres that give mu: a little more than they can hold, so that one can feel where it ends. */
export const locked = (K, u, mu = K.grip) => min(K.lock, atan((K.L * mu * G) / max(6, u * u)) + 0.02 + curve(mu / K.grip).top * 0.6);
const tq = (r) => 0.62 + 0.38 * sin(min(1, max(0.06, r)) * PI * 0.72); // torque over the revs, 0..1
const TOPS = [0, 0.19, 0.33, 0.49, 0.67, 0.84, 1.04], TOPS4 = [0, 0.3, 0.55, 0.82, 1.06], TOPS1 = [0, 1.06]; // where each gear runs out, share of the top speed
const HILL = [0, 0], PAUSE = 0.7;

/** The hands on the wheel. Keys only know all or nothing: on a fast road the wheel goes over slowly, at a walk at once, and it comes back quicker than it went. was, want: -1 .. 1, v: m/s. keys: false for a stick or a thumb, which say themselves how far. */
export function turnTo(was, want, v, dt, keys = true) { const q = clamp((abs(v) - 3) / 24, 0, 1), home = want * was <= 0 || abs(want) < abs(was), rate = (keys ? 6.5 - 4.8 * sqrt(q) : 14 - 7 * q) * (home ? 1.7 : 1) * dt; return was + clamp(want - was, -rate, rate); }
/** One sixtieth of a second (or less). i: { gas 0..1, brake 0..1, steer -1 (left) .. 1 (right), hand, rev: a driver who means to go back at once, park: the brake is never the way back } ; w: what the street is like. slick 0.1..1: how well the road holds; grip(x, y, z): the same for the place under one wheel, with what it stands on;
 *  ground(x, y, z) -> 'road' | 'walk' | 'grass'; height(x, y, z); slope(c): how steeply a raised road climbs ahead of the car; hill(c, out): how steeply the ground climbs ahead and to the left. */
export function drive(c, i, dt, w) {
  const b = c.b || body(c), K = b.K, cs = cos(c.h), sn = sin(c.h), m = K.m, A = K.a, B = K.L - K.a, q = b.q, old = K.gears === 4; let u = b.vx * cs + b.vy * sn, v = -b.vx * sn + b.vy * cs; const sp = hypot(u, v), au = abs(u), u0 = u, v0 = v;
  b.ground = w.ground ? w.ground(c.x, c.y, b.z) : 'road'; const [gg, roll] = GROUND[b.ground] || GROUND.road, S = w.slick ?? 1; let mean = 0; for (let k = 0; k < 4; k++) { const x = k < 2 ? A : -B, y = k & 1 ? -q : q, g = w.grip ? w.grip(c.x + x * cs - y * sn, c.y + x * sn + y * cs, b.z) : S * gg; b.mz[k] = g; mean += g * 0.25; } const mu = K.grip * mean;
  const climb = w.slope ? w.slope(c) : 0; HILL[0] = HILL[1] = 0; if (w.hill) w.hill(c, HILL); /* it writes nothing where the car is on a raised road */ HILL[0] += climb; const hill = HILL[0] / sqrt(1 + HILL[0] * HILL[0]), side = HILL[1] / sqrt(1 + HILL[1] * HILL[1]);
  // ---- the pedals: the brake is the way back once the car stands, but only for who has let go of it and steps on it again, or keeps it down for a while
  let gas = clamp(i.gas || 0, 0, 1), brake = clamp(i.brake || 0, 0, 1); const hand = !!i.hand; if (b.back) { if (gas > 0.05 && u > -0.6) { b.back = false; b.let = false; } } else if (brake > 0.05 && gas < 0.05 && u < 0.45 && !hand && !i.park) { b.stood += dt; if (i.rev || b.let || b.stood > PAUSE || u < -0.5) b.back = true; } else if (brake <= 0.05) { b.stood = 0; b.let = u < 0.6; } else b.stood = 0; if (u > 1.2) b.let = false; if (b.back && ((brake < 0.05 && au < 0.3) || i.park)) { b.back = false; b.stood = 0; b.let = true; }
  let push = b.back ? -brake : gas; const want0 = b.back ? gas : brake; b.foot += clamp(want0 - b.foot, -dt / 0.08, dt / 0.1); b.pedal += clamp(push - b.pedal, -dt / 0.09, dt / 0.16); /* oil and springs: neither pedal is there in no time, but the brake is within a tenth of a second */ push = b.pedal * (push < 0 === b.pedal < 0 ? 1 : 0); let stop = b.foot; if (!b.on) push = 0; const dead = b.health <= 0 || !b.on;
  // ---- steering: less of it the faster one goes, as nobody turns the wheel all the way at 60; into a slide it finds the way out by itself
  const fast = max(0, au), most = locked(K, u, mu), slipAng = sp > 3 && u > 1 ? atan2(v, u) : 0, free = clamp(-(i.steer || 0) * most + clamp(slipAng, -0.6, 0.6) * (hand ? 0.35 : 0.72) * clamp((sp - 3) / 5, 0, 1), -K.lock, K.lock), way = u > 5 && !hand ? atan2(v + b.yr * A, u) : 0, feel = curve(mean).top * 1.25 + clamp((9 - u) * 0.05, 0, 0.3), want = u > 5 && !hand ? clamp(free, min(way, 0) - feel, max(way, 0) + feel) : free /* the wheel gets light in the hands where the front tyres have no more to give */, rate = (abs(want) < abs(c.steer) ? 5.2 : 3.1) * K.quick * (1 - 0.35 * clamp(fast / 35, 0, 1)) * dt;
  c.steer = (c.steer || 0) + clamp(want - (c.steer || 0), -rate, rate); b.wheel = i.steer || 0;
  // ---- engine and gears
  const tops = K.gears === 1 ? TOPS1 : old ? TOPS4 : TOPS, n = tops.length - 1; if (b.shift > 0) b.shift -= dt; let g = b.gear; const topOf = (z) => tops[z] * K.top; const revs = b.back ? au / (0.2 * K.top) : au / topOf(g);
  if (!b.back && b.shift <= 0) { const up = 0.62 + 0.33 * gas; if (g < n && revs > up) { b.gear = ++g; b.shift = K.swap; } else if (g > 1 && au / topOf(g - 1) < (gas > 0.9 ? 0.72 : 0.44)) { b.gear = --g; b.shift = K.swap * 0.7; } }
  const r = clamp(b.back ? au / (0.2 * K.top) : au / topOf(g), 0, 1.02), P = K.hp * 746 * 0.86 * K.pace, pull = K.gears === 1 ? 1 - 0.3 * r /* a motor without gears pulls from the first turn */ : tq(max(r, 0.35)); let F = 0; if (!dead && push) { const f = min((P / max(au, 4.2)) * pull, m * G * K.bite) /* the converter gives it all it can hold from a stand, also up a steep ramp */ * (b.health < 30 ? 0.55 : 1) * (b.shift > 0 ? 0.3 : 1); F = push > 0 ? (u > K.top * 1.02 ? 0 : f * push) : u < -K.top * 0.2 ? 0 : f * 0.62 * push; }
  const still = au < 0.14 && abs(v) < 0.14 && !push && (stop || hand || dead || au < 0.03) && hypot(hill, side) < mu * 0.95, flat = -G * hill, across = -G * side; // it stands, as long as the ground holds it
  // air, what rolls hard, and the engine that holds back; the last two never push it the other way
  const air = -0.42 * u * au * (m / 1500) ** 0.7, holds = roll * m * G + (push || dead ? 0 : m * (1 - stop) * (K.gears === 1 ? 1.5 * min(1, au / 4) /* a motor that charges its battery */ : 0.2 + 0.75 * r * min(1, au / 3)) * min(1, 0.2 + 0.8 * mu));
  // ---- the ground under each wheel: a kerb is a round push, for the tyre is round
  const ca = c.x, cb = c.y, big = b.kt > 3e5, rad = c.r || 0.35; let knock = 0, jolt = 0; if (w.height) for (let k = 0; k < 4; k++) { const x = k < 2 ? A : -B, y = k & 1 ? -q : q, px = ca + x * cs - y * sn, py = cb + x * sn + y * cs, at = abs(b.w[k] - b.z) > 1.5 ? b.z : b.w[k]; let z = w.height(px, py, at); if (abs(z - b.z) > 1.5) { /* between two decks, or past the edge of one: this wheel finds only the street far below. As long as the car itself or the wheel across from it still has the road, it hangs where it was: it fell there before, stayed down for good and the car leant over more and more */ const m = w.height(ca, cb, b.z), o = k ^ 3, ox = o < 2 ? A : -B, oy = o & 1 ? -q : q, f = abs(m - b.z) < 1 ? m : w.height(ca + ox * cs - oy * sn, cb + ox * sn + oy * cs, b.z); if (abs(f - b.z) < 1) z = at; } if (sp > 0.3) { const e = rad * 0.62 * (u < 0 ? -1 : 1), a = w.height(px + e * cs, py + e * sn, at) - rad * 0.215; if (a > z && a < b.z + 1.5) z = a; } if (z - b.w[k] > 0.24) b.ramp[k] = 1; if (b.ramp[k]) { const up = (min(sp * 0.14, 1) + abs(climb) * sp * 1.1) * dt + 0.002; /* on top of the slope of the road itself */ if (z - b.w[k] > up) z = b.w[k] + up; else b.ramp[k] = 0; } /* no wheel climbs that at once: where two decks of a highway meet at unlike heights it goes up as on a short ramp, and the springs do not throw the car into the air */ const d = z - b.w[k]; if (d > 0.05 || d < -0.05) jolt = max(jolt, abs(d)); b.w[k] = z; }
  if (climb && b.air <= 0) { const d = climb * u * dt; b.up += d; for (let k = 0; k < 4; k++) { b.zu[k] += d; b.zr[k] += d; } } /* up and down a ramp with the road, not after it. Who leaves the ground there takes this speed along, and gives it back when he is down again: without it a car that went light on the way down hung in the air, fell and bounced */ { const on = b.air <= 0, d = on === (b.rides ?? true) ? 0 : on ? -climb * u : b.goes || 0; if (d) { b.vz += d; for (let k = 0; k < 4; k++) b.zv[k] += d; } b.rides = on; b.goes = on ? climb * u : 0; }
  const SUB = max(1, Math.ceil(dt / (1 / 119))), h = dt / SUB, cd = cos(c.steer), sd = sin(c.steer), I = b.i, brk = stop * K.brake * m * G * 1.25 * clamp(0.55 + 0.25 * au, 0.55, 1) /* the last step is a soft one */, drF = (F * (1 - K.rear)) / 2, drR = (F * K.rear) / 2, wm = b.mu * 0.42 + (push ? m * 0.02 : 0); let yr = b.yr, sf = 0, sr = 0, spin = 0, lockup = 0;
  for (let s = 0; s < SUB; s++) {
    let X = air + m * flat, Y = m * across, N = 0, Mp = 0, Mr = 0, Up = 0; const zb = b.up, vz = b.vz;
    for (let k = 0; k < 4; k++) {
      const front = k < 2, x = front ? A : -B, y = k & 1 ? -q : q, o = k ^ 1, zr = (b.zr[k] += (b.w[k] - b.zr[k]) * (1 / (SUB - s)));
      // spring, damper, the stops at both ends, the bar that ties the two sides together
      const zc = zb - b.pitch * x + b.roll * y, d = b.zu[k] - zc, dv = b.zv[k] - (vz - b.dipV * x + b.leanV * y), other = b.zu[o] - (zb - b.pitch * x - b.roll * y); let fs = b.k * d + (dv > 0 ? b.cIn : b.cOut) * dv + (front ? b.barF : b.barR) * (d - other); if (d > 0.09) fs += 7 * b.k * (d - 0.09); else if (d < -0.09) fs += 7 * b.k * (d + 0.09);
      const ft = max(0, b.kt * (zr - b.zu[k]) + b.rest[k] - (b.kt > 3e5 ? 900 : 400) * b.zv[k] * 0.5); b.fz[k] = ft; b.zv[k] += ((ft - b.rest[k] - fs) / b.mu) * h; b.zv[k] = clamp(b.zv[k], -6, 6); b.zu[k] += b.zv[k] * h; if (b.zu[k] < zr - 0.06) { b.zu[k] = zr - 0.06; b.zv[k] = max(0, b.zv[k]); } Up += fs; Mp -= fs * x; Mr += fs * y;
      // the tyre: how fast its place on the ground goes past the wheel
      const gx = u - yr * y, gy = v + yr * x, c1 = front ? cd : 1, s1 = front ? sd : 0, f = gx * c1 + gy * s1, l = -gx * s1 + gy * c1, share = ft / b.rest[k], road = curve(b.mz[k]), cap = K.grip * b.mz[k] * (front ? 1 : K.back) * loaded(share) * ft * (stop > 0.02 ? K.slow * (1 + 0.2 * clamp((0.75 - b.mz[k]) / 0.5, 0, 1) * clamp((b.mz[k] - 0.1) / 0.12, 0, 1)) /* loose snow piles up before a wheel that brakes */ : (front ? drF : drR) ? K.hook : 1), base = max(abs(f), 2);
      let W = b.ws[k]; if (cap < 1) { W += ((front ? drF : drR) / wm) * h; b.ws[k] = clamp(W, -70, 70); continue; }
      const sx = (W - f) / base, sy = -l / base, sl = max(1e-4, hypot(sx, sy)), top = cap * hold(road, sl), stiff = top / sl / base; // what a metre a second of slip is worth at this slip
      const T = front ? drF : drR, br = (front ? 0.64 : 0.36) * 0.5 * brk + (hand && !front ? m * G * 0.6 : 0); W = (W * wm + h * (T + stiff * f)) / (wm + h * stiff); if (br) { const d1 = (h * br) / (wm + h * stiff); W = abs(W) <= d1 ? 0 : W - sign(W) * d1; }
      if (abs(f) > 1.6) { const lo = f - sign(f) * road.abs * base; if (br && !(hand && !front) && (f > 0 ? W < lo : W > lo)) { W = lo; lockup = max(lockup, 0.25); } if (T && abs(W - f) > road.tc * base && sign(W - f) === sign(T)) W = f + sign(T) * road.tc * base; } else if (T) W = clamp(W, f - 0.9, f + 0.9); // the brakes let go and grip again, the engine holds back
      b.ws[k] = clamp(W, -70, 70); const ax = (W - f) / base, al = max(1e-4, hypot(ax, sy)), tot = cap * hold(road, al), mine = ft / G; let fx = (tot * ax) / al, fy = (tot * sy) / al; const mostX = (abs(W - f) * mine * 0.9) / h, mostY = (abs(l) * mine * 0.62) / h; fx = clamp(fx, -mostX, mostX); fy = clamp(fy, -mostY, mostY); // never more than it takes to stop the slip
      if (al > road.top * 1.35 && ft > 60) { if (front) sf = max(sf, abs(l) + max(0, abs(W - f) - 1.5) * 0.4); else sr = max(sr, abs(l) + (hand ? abs(f) * 0.3 : max(0, abs(W - f) - 1.5) * 0.4)); } if (T && sign(W - f) === sign(T)) spin = max(spin, abs(W - f) / max(3, base) - 0.12);
      const Fx = fx * c1 - fy * s1, Fy = fx * s1 + fy * c1; X += Fx; Y += Fy; N += x * Fy - y * Fx; Mp -= Fx * K.low; Mr += Fy * K.low;
      const step = b.w[k] - (b.last?.[k] ?? b.w[k]) - max(0, climb * u) * dt; /* the slope of the road itself is no kerb */ if (step > 0.02) knock += (ft * min(1, step / max(0.05, sp * dt))) * 0.5; // over a kerb it costs way
    }
    u += (X / m) * h; v += (Y / m) * h; yr += (N / I) * h; { const d = (holds / m) * h; u = abs(u) <= d ? 0 : u - sign(u) * d; } if (knock) { const d = min(abs(u) * 0.25, (knock / m) * h); u -= sign(u) * d; }
    if (still) { u = v = 0; yr = 0; for (let k = 0; k < 4; k++) b.ws[k] = 0; }
    b.vz += (Up / m) * h; b.up += b.vz * h; b.dipV += (Mp / b.iP) * h; b.pitch = clamp(b.pitch + b.dipV * h, -0.35, 0.35); b.leanV += (Mr / b.iR) * h; b.roll = clamp(b.roll + b.leanV * h, -0.35, 0.35);
  }
  const L = (b.last ||= [0, 0, 0, 0]); for (let k = 0; k < 4; k++) L[k] = b.w[k]; yr *= exp(-dt * (sp < 1 ? 4 : 0.3));
  // ---- back into the street
  const ax = (u - u0) / dt - v0 * 0, ay = (v - v0) / dt; b.vx = u * cs - v * sn; b.vy = u * sn + v * cs; b.yr = yr; c.h = wrap(c.h + yr * dt); c.x += b.vx * dt; c.y += b.vy * dt; c.v = u; const e = min(1, dt * 14); b.ax += (clamp(ax, -14, 9) - b.ax) * e; b.ay += (clamp(ay, -14, 14) - b.ay) * e;
  b.spin += (clamp(spin * 1.1, 0, 1) - b.spin) * min(1, dt * 12); b.slipF += (sf - b.slipF) * min(1, dt * 16); b.slipR += (sr - b.slipR) * min(1, dt * 16); b.slide = slipAng; b.skid = b.air > 0.05 ? 0 : clamp((max(b.slipF / 5.5, b.slipR / 4.2, b.spin * 0.8, lockup * (au > 4 ? 1 : 0)) - 0.12) * min(1, 0.35 + mean * 0.7), 0, 1);
  c.roll = ((c.roll || 0) + ((K.rear > 0.5 ? (b.ws[2] + b.ws[3]) / 2 : (b.ws[0] + b.ws[1]) / 2) * dt) / rad) % TAU;
  const target = dead ? 0 : max(K.idle, K.idle + (K.red - K.idle) * clamp(max(r, b.spin * 0.9, au < 3 ? abs(push) * 0.34 : 0), 0, 1)); b.rpm += (target - b.rpm) * min(1, dt * (b.shift > 0 ? 9 : 14)); b.load += ((dead ? 0 : abs(push)) - b.load) * min(1, dt * 10); c.rev = b.back && !dead; c.brake = stop > 0.05 || (b.back && stop) ? 1 : max(0, (c.brake || 0) - dt * 9);
  pose(c, b, dt, jolt, sp); return c;
}
/** What the picture needs: the plane through the four wheels (z, nose, tilt), and how the body hangs on it (dip, lean). */
function pose(c, b, dt, jolt, sp) {
  const K = b.K, z = (b.zu[0] + b.zu[1] + b.zu[2] + b.zu[3]) / 4, off = b.fz[0] + b.fz[1] + b.fz[2] + b.fz[3] < 1; b.air = off ? b.air + dt : 0; b.nose = (b.zu[2] + b.zu[3] - b.zu[0] - b.zu[1]) / 2 / K.L; b.tilt = (b.zu[0] + b.zu[2] - b.zu[1] - b.zu[3]) / 4 / b.q; b.dip = clamp(b.pitch - b.nose, -0.12, 0.12); b.lean = clamp(b.roll - b.tilt, -0.15, 0.15);
  if (jolt > 0.05 && sp > 3) b.hop = max(b.hop, min(1, sp / 16) * min(1, jolt / 0.12)); if (b.hop > 0) b.hop = max(0, b.hop - dt * 5); b.z = c.z = z + clamp(b.up - z, -0.05, 0.05) * 0.4; c.dip = (b.dip * 1.6) / (1 + 10 * abs(b.dip)); /* seen a little stronger than it is, for it is what tells of a launch and a stop */ c.lean = b.lean; // the wheels hang on the body in the model: a part of its heave shows as height
}
/** A car nobody drives any more: hit, or left to roll. */
export const COAST = { gas: 0, brake: 0, steer: 0, hand: true };
/** Speed at a point of the car that lies rx, ry from its middle. */
export const at = (b, rx, ry, o) => { o[0] = b.vx - b.yr * ry; o[1] = b.vy + b.yr * rx; return o; };
/** How long the way to a stop is, metres. */
export const halt = (v, mu = 0.9) => (v * v) / (2 * G * mu);
