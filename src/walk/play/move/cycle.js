// How two wheels move: legs or a motor, weight that leans into a bend before it turns, brakes with only so much grip, kerbs, hops. No three.js, no page: test/play-wheels.test.js rides it in node.
import { clamp, damp, wrap, lerp } from './pose.js';
const G = 9.81, TAU = Math.PI * 2;
/** axle: where the wheels stand, r their radius; mass with rider; legs / burst: watts of the rider easy and out of the saddle; motor: newtons and watts, until `cut` m/s (the law: 15 mph for e-bikes and scooters); drag; lean: the steepest angle; brake m/s². */
export const KINDS = {
  citibike: { name: 'bike', axle: [-0.52, 0.60], r: 0.33, mass: 95, legs: 180, burst: 480, push: 260, drag: 0.40, roll: 0.010, lean: 0.46, brake: 5.2, len: 1.8, w: 0.6, gear: 5.4, hop: 2.7 },
  ebike: { name: 'e-bike', axle: [-0.52, 0.60], r: 0.33, mass: 108, legs: 150, burst: 360, push: 210, motor: 190, watt: 500, cut: 6.7, drag: 0.40, roll: 0.012, lean: 0.46, brake: 5.6, len: 1.8, w: 0.6, gear: 5.8, hop: 2.4 },
  scooter: { name: 'scooter', axle: [-0.42, 0.52], r: 0.13, mass: 92, legs: 0, burst: 0, push: 0, motor: 170, watt: 420, cut: 6.7, drag: 0.42, roll: 0.018, lean: 0.36, brake: 4.6, len: 1.15, w: 0.5, gear: 0, hop: 2.3 },
  moped: { name: 'moped', axle: [-0.66, 0.62], r: 0.215, mass: 190, legs: 0, burst: 0, push: 0, motor: 620, watt: 5200, cut: 17.5, drag: 0.36, roll: 0.016, lean: 0.56, brake: 6.6, len: 1.85, w: 0.68, gear: 0, hop: 0 },
};
/** A new one. h: heading in radians. */
export function cycle(kind, x, y, h, o = {}) { return { kind, x, y, z: 0.15, h, v: 0, vz: 0, lean: 0.12, tip: 0, steer: 0, turn: Math.PI * 1.5, roll: 0, up: 0, down: 1, hop: 0, air: 0, grounded: true, slip: 0, side: 0, kick: 0, breath: 1, brake: 0, pedal: 0, bell: 0, jolt: 0, fallen: 0, len: KINDS[kind].len, w: KINDS[kind].w, owned: false, ...o }; }
/** What the ground does to a tyre: grip (1 = dry asphalt) and how much it holds back. */
export function ground(what, wet = 0, white = 0) { const g = what === 'grass' ? [0.62, 4.2] : what === 'stone' ? [0.8, 1.5] : what === 'steel' ? [0.5, 1] : [0.92, 1]; return { grip: g[0] * (1 - 0.42 * clamp(wet, 0, 1)) * (1 - 0.6 * clamp(white, 0, 1)), roll: g[1] + 2.5 * clamp(white, 0, 1) }; }
/** One step. i: { x: -1 left .. 1 right, y: -1 brake or back .. 1 go, run: out of the saddle, hop: pressed now, slam: rear brake held }. world: { height(x, y, z), collide(q, r) -> hit, ground: see ground() }.
 *  Returns what happened: { bump: metres of a kerb taken, land: speed of coming down, hit: speed into something, nx, ny: away from it, slide: true when the tyres have let go } */
export function ride(b, i, dt, world, out = {}) {
  const K = KINDS[b.kind], T = world.ground || { grip: 0.92, roll: 1 }; out.bump = out.land = out.hit = out.nx = out.ny = 0; out.slide = false; dt = Math.min(dt, 0.1);
  const v = b.v, av = Math.abs(v), go = clamp(i.y || 0, 0, 1), stop = clamp(-(i.y || 0), 0, 1), slam = !!i.slam && av > 0.3, wants = go > 0.05;
  // ---- along: legs give force at once and power for long, a motor helps up to what the law allows
  const stand = wants && K.push && (i.run || (av < 2.2 && go > 0.6)) && b.breath > 0.02 && !b.air, fresh = lerp(0.55, 1, clamp(b.breath * 2.5, 0, 1)); b.up += ((stand ? 1 : 0) - b.up) * damp(stand ? 5 : 3.5, dt); b.breath = clamp(b.breath + (i.run && wants && K.push ? -dt / 24 : dt / (av > 5 ? 26 : 14)), 0, 1);
  let F = 0; if (wants && b.grounded) {
    if (K.push) F += go * Math.min(K.push * (stand ? 1.25 : 1), ((stand ? K.burst * fresh : K.legs * (i.run ? 1.4 : 1)) + 25) / Math.max(av, 0.6)) * (0.72 + 0.28 * Math.abs(Math.sin(b.turn))); // the dead points of the pedal stroke can be felt
    if (K.motor && av < K.cut + 0.6 && (K.push || b.kind !== 'scooter' || av > 1.1)) F += go * Math.min(K.motor, K.watt / Math.max(av, 0.8)) * clamp((K.cut + 0.6 - av) / 1.2, 0, 1) * (K.push ? clamp(av / 0.8, 0.25, 1) : 1); }
  if (b.kind === 'scooter') { if (b.kick <= 0 && wants && av < 1.9 && b.grounded) b.kick = 1e-3; if (b.kick > 0) { b.kick += dt / 0.62; if (b.kick > 0.3 && b.kick < 0.72) F += 210; if (b.kick >= 1) b.kick = 0; } } else b.kick = 0;
  const slope = world.height && b.grounded ? clamp(b.grade || 0, -0.2, 0.2) : 0; let a = F / K.mass - Math.sign(v) * ((K.drag * v * v) / K.mass + (av > 0.05 ? K.roll * T.roll * G : 0)) - G * slope;
  const most = K.brake * Math.min(1, T.grip / 0.92), want = Math.max(stop * (v > 0.05 ? 1 : 0), slam ? 0.75 : 0) * most; b.brake += ((want > 0.1 ? 1 : 0) - b.brake) * damp(12, dt); if (b.grounded && want > 0 && v > 0) a -= want; if (!wants && !stop && av < 0.35 && Math.abs(slope) < 0.03) a -= v * 4;
  const was = b.v; b.v = v + a * dt; if (v > 0 && b.v < 0 && !wants) b.v = 0; if (stop > 0.3 && v <= 0.05 && b.grounded) b.v = Math.max(-0.9, v - 1.6 * dt); // stopped: walk it back
  // ---- across: the body leans first, the bend follows from the lean; at a walking pace it is the bars that steer
  const can = Math.min(K.lean, Math.atan(T.grip * 0.95)), ask = clamp(-(i.x || 0), -1, 1), slow = clamp((av - 0.4) / 2.4, 0, 1), to = b.grounded ? ask * can * Math.min(1, 0.25 + av / 5) * slow : b.lean * 0.96, acc = (to - b.lean) * (b.kind === 'moped' ? 44 : 62) - (b.dl || 0) * (b.kind === 'moped' ? 12.5 : 14); b.dl = (b.dl || 0) + acc * dt; b.lean += b.dl * dt;
  // lean is measured to the left (positive), as is the turn of the way
  const base = K.axle[1] - K.axle[0], bars = ask * lerp(0.62, 0.1, clamp(av / 6, 0, 1)), byBars = (b.v * Math.tan(bars)) / base, byLean = av > 0.5 ? (G * Math.tan(b.lean)) / Math.max(av, 1.6) : 0; let w = lerp(byBars, byLean * Math.sign(b.v || 1), slow); if (av < 0.35 && !b.air) w += ask * 1.3 * (1 - av / 0.35); // one lifts the rear wheel round
  if (b.grounded) { b.w = w; b.h = wrap(b.h + w * dt); } const show = av > 0.6 ? clamp(Math.atan((w * base) / Math.max(av, 0.9)) * 1.25, -0.6, 0.6) : bars; b.steer += (show - b.steer) * damp(10, dt);
  // ---- grip: bend and brakes share it; whoever asks for more for a moment too long lies on the side
  const lat = Math.abs(w * b.v) / G, lon = Math.abs(want > 0 && v > 0.5 ? want : F / K.mass) / G, need = Math.hypot(lat, lon) / T.grip, over = need > 1 && av > 2.6 && b.grounded; b.slip = clamp(b.slip + (over || (slam && av > 3) ? dt * 5 : -dt * 4), 0, 1); b.tired = over ? (b.tired || 0) + dt * (need - 0.85) * 5 : Math.max(0, (b.tired || 0) - dt * 2); if (b.tired > 0.62) { out.slide = true; b.tired = 0; }
  b.side += ((slam && av > 2.5 ? ask * 0.35 : 0) - b.side) * damp(6, dt);
  // ---- the way
  const ox = b.x, oy = b.y, c = Math.cos(b.h), s = Math.sin(b.h), n = Math.max(1, Math.ceil((av * dt) / 0.2)), q = (world.q ||= [0, 0]); for (let k = 0; k < n; k++) {
    b.x += (c * b.v * dt) / n; b.y += (s * b.v * dt) / n; if (!world.collide) continue; const e = b.v >= 0 ? K.axle[1] * 0.75 : K.axle[0] * 0.75;
    for (const at of [e, 0]) { q[0] = b.x + c * at; q[1] = b.y + s * at; const px = q[0], py = q[1]; if (!world.collide(q, at ? 0.24 : 0.3)) continue; const dx = q[0] - px, dy = q[1] - py, d = Math.hypot(dx, dy); if (d < 1e-5) continue; b.x += dx; b.y += dy; const nx = dx / d, ny = dy / d, into = -(c * nx + s * ny) * b.v; if (into > out.hit) { out.hit = into; out.nx = nx; out.ny = ny; }
      if (into > 0.05) { const square = Math.abs(c * nx + s * ny); if (square > 0.82) b.v *= -0.12; else { const t = Math.atan2(nx, -ny), e = Math.abs(wrap(t - b.h)) < Math.PI / 2 ? wrap(t - b.h) : wrap(t + Math.PI - b.h); b.v *= 1 - 0.6 * (1 - Math.sqrt(1 - square * square)); b.h = wrap(b.h + clamp(e, -7 * dt, 7 * dt)); } } } } // a glancing blow turns the wheel along the wall
  const real = Math.hypot(b.x - ox, b.y - oy); b.roll = (b.roll + ((b.v >= 0 ? 1 : -1) * (slam && b.slip > 0.5 ? 0.15 : 1) * real) / K.r) % TAU;
  // ---- up and down: each wheel has its own ground, the frame hangs between them
  const H = world.height; if (H) {
    const zf = H(b.x + c * K.axle[1], b.y + s * K.axle[1], b.z), zr = H(b.x + c * K.axle[0], b.y + s * K.axle[0], b.z), mid = (zf * -K.axle[0] + zr * K.axle[1]) / base, tip = Math.atan2(zf - zr, base);
    if (b.zf != null) { const up = Math.max(zf - b.zf, zr - b.zr), dn = Math.min(zf - b.zf, zr - b.zr); if (b.grounded && av > 0.8) { if (up > 0.06) { out.bump = up; b.jolt = Math.min(1, up * (2 + av)); b.v *= 1 - Math.min(0.25, up * 0.9); } else if (dn < -0.06) { out.bump = dn; b.jolt = Math.max(b.jolt, Math.min(0.7, -dn * (1 + av * 0.6))); } } } b.zf = zf; b.zr = zr;
    if (b.grounded) {
      if (i.hop && K.hop && b.hop >= 0) b.hop = -1e-3; if (b.hop < 0) { b.hop -= dt / 0.11; if (b.hop <= -1) { b.vz = K.hop * (0.75 + 0.25 * clamp(av / 3, 0, 1)); b.grounded = false; b.hop = 1; b.air = 1e-3; } } else b.hop += -b.hop * damp(7, dt);
      if (b.grounded && b.z - mid > 0.34) { b.grounded = false; b.vz = 0; b.air = 1e-3; b.hop = 0; } if (b.grounded) { b.z += (mid - b.z) * damp(mid > b.z ? 26 : 20, dt); b.tip += (tip - b.tip) * damp(18, dt); b.grade = lerp(b.grade || 0, Math.sin(tip), damp(4, dt)); b.air = 0; }
    } else { b.air += dt; b.vz -= G * 1.12 * dt; b.z += b.vz * dt; b.hop = lerp(b.hop, 0.2, damp(3, dt)); b.tip += (clamp(b.vz * 0.09, -0.35, 0.3) - b.tip) * damp(9, dt); if (b.z <= mid && b.vz < 0) { b.z = mid; out.land = -b.vz; b.grounded = true; b.air = 0; b.hop = 0; b.jolt = Math.min(1, out.land * 0.16); b.zf = zf; b.zr = zr; } }
  }
  b.jolt = Math.max(0, b.jolt - dt * 3.2); b.bell = Math.max(0, b.bell - dt * 3);
  // ---- what is seen: cranks that fit the speed, a foot down when it stands
  if (K.gear) { const turning = wants && b.grounded; b.pedal += ((turning ? 1 : 0) - b.pedal) * damp(7, dt); const cad = Math.max((av / K.r) * (1 / lerp(1.35, 2.65, clamp(av / 7, 0, 1))), turning ? 1.6 : 0); b.turn = (b.turn + (b.pedal * Math.min(cad, 11.5) + (b.pedal < 0.45 && av > 0.3 ? wrap(Math.PI * 1.5 - b.turn) * 2 : 0)) * dt + TAU) % TAU; }
  const still = av < 0.45 && !wants && b.grounded; b.down += ((still ? 1 : 0) - b.down) * damp(still ? 8 : 6, dt); if (b.down > 0.5 && K.gear) b.turn += wrap(Math.PI * 1.5 - b.turn) * damp(6, dt);
  b.acc = lerp(b.acc || 0, (b.v - was) / Math.max(dt, 1e-3), damp(8, dt)); return out;
}
/** How the frame stands: the lean of the bend, a little swing under a rider out of the saddle, resting on the foot when it waits. Radians, left positive, for a turn round x it is the other way round. */
export const tilt = (b) => -(b.lean * (1 - b.down)) + (b.down * -0.10) + (b.up * 0.075 * Math.sin(b.turn) + 0.016 * Math.sin(b.turn) * clamp(3.5 - Math.abs(b.v), 0, 2)) * (KINDS[b.kind].gear ? 1 - b.down : 0);
/** A bike without a rider: it goes on a little, falls over and slides to a stop. True while it moves. */
export function tumble(b, dt, world) { if (b.fallen >= 1 && Math.abs(b.v) < 0.02 && Math.abs(b.dh || 0) < 0.02) return false; const z = world.height?.(b.x, b.y, b.z) ?? 0.15; b.fallen = Math.min(1, b.fallen + dt * (1.2 + 3 * b.fallen)); const q = [b.x + (b.vx || 0) * dt, b.y + (b.vy || 0) * dt]; world.collide?.(q, 0.35); b.x = q[0]; b.y = q[1]; const k = Math.exp(-dt * (b.fallen > 0.8 ? 3.4 : 1)); b.vx = (b.vx || 0) * k; b.vy = (b.vy || 0) * k; b.dh = (b.dh || 0) * k; b.h = wrap(b.h + b.dh * dt); b.v = Math.hypot(b.vx, b.vy); b.z += (z - b.z) * damp(14, dt); b.tip *= 1 - damp(6, dt); return true; }

// ---------------------------------------------------------------- what it costs
export const FARE = { classic: 499, electric: 499, perMinute: 41, pass: 2500, free: 30, away: 2500, lost: 120000 }; // cents and minutes, as on the operator's price list for people without a membership; `away`: picked up from somewhere in the street
/** What a ride of so many seconds costs beyond the first payment. */
export const extra = (electric, secs) => { const m = Math.ceil(secs / 60); return electric ? m * FARE.perMinute : Math.max(0, m - FARE.free) * FARE.perMinute; };
