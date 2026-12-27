// What drives what: the motor of every type of car in the street and of everything one can ride, and the gearbox that ties its revolutions to speed and pedal.
// fire: when each cylinder fires within two turns of the crank (0..1) and into which of the two exhausts. An even row of four purrs, a big V8 with its crossed crank burbles, because each exhaust gets uneven breaths.
import { specOf } from '../walk/cars/kinds.js';
const row = (n) => Array.from({ length: n }, (_, i) => [i / n, 0]), banks = (s) => [...s].map((b, i, a) => [i / a.length, +b]);
const FIRE = { 1: [[0, 0]], 2: [[0, 0], [0.375, 0]], 3: row(3), 4: row(4), 5: row(5), 6: banks('010101'), i6: row(6), 8: banks('01011010'), flat8: banks('01010101'), 10: banks('0101010101'), f4: [[0, 0], [0.25, 0], [0.5, 1], [0.75, 1]] };
const A6 = [4.4, 2.6, 1.86, 1.35, 1, 0.77], A8 = [4.7, 3.13, 2.1, 1.67, 1.29, 1, 0.84, 0.67], A7 = [3.6, 2.4, 1.75, 1.35, 1.08, 0.89, 0.74], V1 = [2.6];
/** pipe: metres of exhaust, mute: 0 open .. 1 whisper, rasp: how much of the upper throat is heard, red: highest revolutions, turn: engine turns per metre in direct gear. */
const M = (o) => ({ cyl: 4, fire: FIRE[4], fuel: 'gas', idle: 720, red: 6300, pipe: 2.6, mute: 0.72, rasp: 0.25, boost: 0, sport: 0, tick: 0.3, gears: A6, final: 3.4, loud: 1, tyre: 1, ...o });
export const MOTORS = {
  four: M({}), quiet4: M({ mute: 0.84, gears: A8, tick: 0.22 }), hybrid: M({ fuel: 'hybrid', mute: 0.86, gears: V1, idle: 980, red: 5400, final: 3.2 }), turbo4: M({ boost: 0.7, sport: 0.45, mute: 0.62, rasp: 0.4, gears: A8, red: 6600 }), flat4: M({ fire: FIRE.f4, boost: 0.3, mute: 0.6, rasp: 0.3, pipe: 3.1 }),
  six: M({ cyl: 6, fire: FIRE[6], idle: 650, mute: 0.74, rasp: 0.3, pipe: 2.8 }), police: M({ cyl: 6, fire: FIRE[6], idle: 680, boost: 0.55, sport: 0.5, mute: 0.58, rasp: 0.42, gears: A8, red: 6500, loud: 1.15 }), eight: M({ cyl: 8, fire: FIRE[8], idle: 600, red: 5900, pipe: 3.2, mute: 0.56, rasp: 0.3, sport: 0.25, gears: A8, loud: 1.2, tick: 0.2 }),
  old8: M({ cyl: 8, fire: FIRE[8], idle: 640, red: 4900, pipe: 3.7, mute: 0.4, rasp: 0.24, sport: 0.5, gears: [2.5, 1.5, 1, 0.75], final: 3.75, lumpy: 0.5, loud: 1.3, tick: 0.5 }), diesel: M({ cyl: 6, fire: FIRE.i6, fuel: 'diesel', idle: 640, red: 2700, pipe: 3.6, mute: 0.55, rasp: 0.2, boost: 0.8, tick: 1, gears: [6.2, 3.6, 2.3, 1.55, 1.15, 0.87], final: 3.1, loud: 1.4, tyre: 1.5 }),
  // the fast ones: a straight six that hums, a V8 with two turbos, a big V8 with a crossed crank and little in its pipes, the hoarse flat six at the back, ten cylinders that scream
  turbo6: M({ cyl: 6, fire: FIRE.i6, idle: 660, boost: 0.6, sport: 0.5, mute: 0.62, rasp: 0.38, gears: A8, red: 6800, pipe: 3, loud: 1.05 }), biturbo8: M({ cyl: 8, fire: FIRE[8], idle: 620, boost: 0.6, sport: 0.8, mute: 0.44, rasp: 0.42, gears: A8, red: 6800, pipe: 3, loud: 1.3, tick: 0.2 }), muscle8: M({ cyl: 8, fire: FIRE[8], idle: 700, sport: 0.85, mute: 0.34, rasp: 0.4, gears: A6, red: 7300, pipe: 3.3, loud: 1.35, lumpy: 0.35, tick: 0.25 }),
  flat6: M({ cyl: 6, fire: FIRE[6], idle: 760, boost: 0.35, sport: 0.8, mute: 0.4, rasp: 0.72, gears: A7, final: 3.6, red: 7500, pipe: 1.5, loud: 1.25, tick: 0.45 }), v10: M({ cyl: 10, fire: FIRE[10], idle: 900, sport: 1, mute: 0.2, rasp: 0.9, gears: A7, final: 3.9, red: 8500, pipe: 1.7, loud: 1.5, tick: 0.35 }),
  van5: M({ cyl: 6, fire: FIRE[6], idle: 650, mute: 0.66, tick: 0.5, tyre: 1.2, loud: 1.1 }), electric: M({ cyl: 0, fire: [], fuel: 'electric', idle: 0, red: 14000, gears: V1, mute: 1, loud: 0.8 }),
  moped: M({ cyl: 1, fire: FIRE[1], idle: 1750, red: 8800, pipe: 1.05, mute: 0.42, rasp: 0.85, gears: V1, final: 9, loud: 0.7, tick: 0.6, tyre: 0.4 }), scooter: M({ cyl: 0, fire: [], fuel: 'hub', idle: 0, red: 1000, gears: V1, loud: 0.5, tyre: 0.35 }), boat: M({ cyl: 4, fire: FIRE[4], idle: 800, red: 5600, pipe: 1.6, mute: 0.5, rasp: 0.35, gears: V1, final: 9, loud: 1.1, tyre: 0, water: 1 }),
};
// number of the type in cars.js: sedan, suv, cab, cab2, van, truck, big, cab3, police, pickup, mini, hatch, wagon, boxer, old
const OF = ['four', 'six', 'hybrid', 'hybrid', 'van5', 'diesel', 'eight', 'six', 'police', 'eight', 'six', 'quiet4', 'flat4', 'eight', 'old8', 'muscle8', 'flat6', 'diesel', 'diesel'], ALSO = { 0: ['quiet4', 'hybrid', 'electric', 'turbo4'], 1: ['quiet4', 'hybrid', 'electric'], 4: ['electric'], 11: ['four', 'electric', 'turbo4'], 12: ['four', 'electric'] };
const whole = (no) => (Number.isFinite(no) ? Math.abs(Math.floor(no)) : 0);
/** The motor of a car: its model and its own number decide, so that a car always sounds the same. Cabs, vans, trucks and the police go by their kind. */
export function motorOf(t = 0, no = 0) { const S = specOf(t, whole(no)); if (S && S.cls !== 'work' && t !== 2 && t !== 3 && t !== 7) return S.motor[whole(no) % S.motor.length]; const L = ALSO[t], i = whole(no) % 7, k = L && i < L.length ? L[i] : OF[t] || 'four'; return k; }
/** What its horn is made of: two notes a third or so apart for cars, deeper ones for what is bigger, a thin one for the small. */
export function hornOf(t = 0, no = 0) { const j = 1 + ((whole(no) * 37) % 23 - 11) * 0.004; return t === 16 ? { f: [440 * j, 554 * j, 659 * j], air: 0, hard: 0.65 } : t === 5 ? { f: [262 * j, 311 * j, 370 * j], air: 0.25, hard: 0.9 } : t === 4 || t === 9 || t === 6 ? { f: [349 * j, 440 * j], air: 0, hard: 0.75 } : t === 14 ? { f: [311 * j, 392 * j, 523 * j], air: 0, hard: 0.5 } : t === 11 || t === 10 ? { f: [466 * j, 523 * j], air: 0, hard: 0.6 } : { f: [415 * j, 523 * j], air: 0, hard: 0.7 }; }
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
/** The state between pedal and motor. step(v, gas, brake, dt) gives { rpm, load, gear, shift: just changed } for a car that is moved by somebody else: only its speed is known for certain. */
export function gearbox(name, wheel = 0.34) {
  const m = MOTORS[name] || MOTORS.four, turn = (60 * m.final) / (2 * Math.PI * wheel), B = { rpm: m.idle, load: 0, gear: 0, shift: 0, hold: 0, ev: 0, keep: 0, m };
  B.step = (v, gas, brake, dt) => {
    const s = Math.abs(v), g = m.gears; gas = cl(gas, 0, 1); B.shift = 0; B.hold = Math.max(0, B.hold - dt); B.keep = Math.max(gas * 0.9, B.keep - dt * 0.35); let want; // who has just lifted the foot does not change up at once
    if (m.fuel === 'electric' || m.fuel === 'hub') { B.rpm = s * 420; B.load += ((brake > 0.05 ? -0.6 * brake : gas) - B.load) * (1 - Math.exp(-dt / 0.08)); return B; }
    if (g.length === 1) { // belt, or the electric split of a hybrid: revolutions follow the pedal, speed comes after
      want = m.idle + (m.red * 0.92 - m.idle) * cl(gas * (0.35 + 0.65 * cl(s / 16, 0, 1)) + cl(s / 45, 0, 1) * 0.3, 0, 1); if (m.fuel === 'hybrid') { B.ev = s < 9 && gas < 0.34 ? Math.min(1, B.ev + dt * 2.2) : Math.max(0, B.ev - dt * 4); if (B.ev >= 1) want = 0; } if (m === MOTORS.moped) want = Math.max(m.idle, Math.min(m.red, m.idle + s * 430 + gas * 1600));
    } else {
      const at = (i) => s * turn * g[i], up = Math.max(m.idle * 2.35 + (m.red * 0.93 - m.idle * 2.35) * Math.pow(gas, 1.25), B.keep * m.red), down = up * 0.42 + (gas > 0.8 ? m.red * 0.16 : 0); if (B.hold <= 0 && v >= 0) { let k = B.gear; if (k < g.length - 1 && at(k) > up) k++; else if (k > 0 && at(k) < Math.min(down, at(k - 1) > m.red * 0.94 ? 0 : down)) k--; if (k !== B.gear) { B.shift = k - B.gear; B.gear = k; B.hold = 0.42; } } if (v < -0.1) B.gear = 0;
      const lock = at(B.gear), stall = m.idle + (m.red * 0.36 - m.idle) * gas; want = Math.max(m.idle, lock, lock * 0.55 + stall * cl(1.35 - s / 9, 0, 1)); // below some speed the converter slips
    }
    const k = 1 - Math.exp(-dt / (want > B.rpm ? 0.13 : 0.2)); B.rpm += (Math.min(m.red * 1.02, want) - B.rpm) * k; const cut = B.hold > 0.3 ? 0.25 : 1; B.load += (gas * cut - B.load) * (1 - Math.exp(-dt / 0.06)); return B;
  };
  return B;
}
