// How one person moves, frame by frame: the gait curves of rig.js plus what makes a body look alive. Feet stay where they were
// put down, standing people turn by stepping, kerbs and stairs bend the legs, and speeding up, braking, landing and tiring show. Eyes, lids,
// the mouth and the fingers go along in the two texels after the bones (see skin.js).
import * as R from './rig.js';

const { B, N, D } = R, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (r, dt) => 1 - Math.exp(-r * dt), wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, ease = (t) => t * t * (3 - 2 * t);
export const strideWalk = R.stride('walk'), strideRun = R.stride('run');
const STAND = 0, WALK = 1, RUN = 2, AIR = 3, SIT = 4;
// when a foot carries weight, as a share of its own cycle
const HOLD = { walk: [0.055, 0.585], run: [0.03, 0.31] };

/** What the arms are doing on top of the walk; every one of them fades in and out. */
const OVER = { phone: (P) => R.phone(P), pocket: (P) => R.pockets(P), bag: (P) => R.bag(P), hold: (P) => R.hold(P), selfie: (P) => R.selfie(P), talk: (P, t) => R.talk(P, t), listen: (P, t) => R.listen(P, t), work: (P, t) => R.work(P, t) }, STYLE = { talk: 'talk', listen: 'listen', work: 'work', text: 'phone', read: 'phone', sitread: 'phone', pocket: 'pocket', cold: 'pocket', bag: 'bag', hold: 'hold', phone: 'phone', selfie: 'selfie' };

/** A damped spring: pull(target, dt) returns where it is; kick(v) knocks it. */
const spring = (k, c) => { let x = 0, v = 0; return { kick(a) { v += a; }, set(a) { x = a; v = 0; }, get v() { return v; }, pull(to, dt) { for (let n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; n > 0; n--) { v += ((to - x) * k - v * c) * h; x += v * h; } return x; } }; };

/**
 * h, wide: size of the body (1 = 1.78 m). seed: makes two people differ.
 * update(dt, s, out, at): s = { x, y, z, heading, speed, vz, mode: 'jump' while in the air, seat, look, pitch, first, busy, style: see STYLE, ground(x, y, z), slide: [forward, left] push of a moving floor }
 */
export function createMotion({ h = 1, wide = 1, seed = 0, sway = 1 } = {}) {
  const P = R.pose(), A = R.pose(), Q = R.pose(), arm = {}, W = [1, 0, 0, 0, 0], sx = () => wide * me.h, J = [0, 0, 0], K = [0, 0, 0];
  const foot = (side) => ({ side, leg: side > 0 ? B.thighL : B.thighR, on: false, ox: 0, oy: 0, lx: 0, ly: 0, lz: 0, g: 0, yaw: 0, dyaw: 0, step: 0, T: 0.34, fx: 0, fy: 0, fyaw: 0, aim: 0, x: 0, y: 0, z: 0 }), feet = [foot(1), foot(-1)];
  const nod = spring(70, 13), roll = spring(60, 12), sink = spring(150, 17), lookY = spring(55, 13), lookP = spring(55, 13), chestY = spring(26, 9);
  let ph = 0, running = false, moving = false, t = seed * 17, breath = seed, effort = 0, pel = 0, base = null, v0 = 0, acc = 0, h0 = null, spin = 0, wasAir = false, fall = 0, slope = 0, over = 0, idle = 0, act = null, actK = 0, started = false, lastZ = 0;
  // nobody walks like the next one: how far the arms go, how much the elbows give, how the shoulders are carried
  const own = (k) => { const x = Math.sin(seed * 91.17 + k * 47.3) * 9631.7; return (x - Math.floor(x)) * 2 - 1; }, WAY = { arm: own(1) * 2.5 + 1, swing: 1 + own(2) * 0.22, bias: own(3) * 0.14, slouch: own(4) * 0.05, turnout: own(5) * 0.03, open: own(6) * 0.08 };
  // the eyes: where they rest, when they jump next, lids that fall when they jump far
  const eye = { x: 0, y: 0, tx: 0, ty: 0, next: 0.5, shut: 0, smile: 0 }; let turnK = 0, rand = Math.abs(Math.sin(seed * 12.9898 + 1) * 43758.5453) % 1; const dice = () => (rand = (rand * 9301.37 + 0.49297) % 1), L3 = N * 3 + 3, R3 = N * 3 + 4;

  // things people do while they wait
  const ACTS = [
    { T: 4.2, f(k, u) { P[B.neck * 3 + 2] += k * 0.55 * Math.sin(u * TAU); P[B.head * 3 + 2] += k * 0.55 * Math.sin(u * TAU); P[B.chest * 3 + 2] += k * 0.22 * Math.sin(u * TAU - 0.4); } }, // a look around
    { T: 8.5, f(k) { to(B.armL, -13.5, 9, 18, k); to(B.foreL, 0, -40, 0, k); to(B.armR, 13.5, 9, -18, k); to(B.foreR, 0, -40, 0, k); P[L3] += (0.5 - P[L3]) * k; P[R3] += (0.5 - P[R3]) * k; } }, // hands in the pockets
    { T: 2.6, f(k) { to(B.armL, 12, -38, -8, k); to(B.foreL, 0, -92, -46, k); to(B.handL, 24, 0, 0, k); to(B.neck, 0, 14, 10, k); to(B.head, 0, 16, 9, k); P[L3] += (0.55 - P[L3]) * k; } }, // what time is it
    { T: 3.4, f(k, u) { const w = Math.sin(u * TAU * 1.5); P[B.neck * 3] += k * 0.16 * w; P[B.neck * 3 + 1] += k * 0.12 * Math.abs(w); P[B.head * 3] += k * 0.16 * w; P[B.chest * 3 + 1] -= k * 0.05; } }, // loosens the neck
    { T: 3.2, f(k, u) { const w = Math.sin(u * TAU * 2) * 0.5 + 0.5; to(B.armL, 4, -16, -26, k); to(B.foreL, 0, -78 - 5 * w, -34, k); to(B.armR, -4, -18, 26, k); to(B.foreR, 0, -80 + 5 * w, 34, k); to(B.handL, -8 + 6 * w, 8, 0, k); to(B.handR, 8 - 6 * w, 8, 0, k); P[L3] += (0.35 - P[L3]) * k; P[R3] += (0.45 - P[R3]) * k; P[B.neck * 3 + 1] += k * 0.08; } }, // rubs the hands
    { T: 2.8, f(k, u) { const w = Math.sin(u * TAU); P[B.chest * 3 + 1] -= k * 0.09; P[B.spine * 3 + 1] -= k * 0.05; P[B.armL * 3] -= k * (0.10 + 0.05 * w); P[B.armR * 3] += k * (0.10 + 0.05 * w); P[B.armL * 3 + 1] += k * 0.2; P[B.armR * 3 + 1] += k * 0.2; P[B.neck * 3 + 1] += k * 0.05; P[L3] += (0.6 - P[L3]) * k; P[R3] += (0.6 - P[R3]) * k; } }, // straightens up, shoulders back
  ];
  const to = (b, x, y, z, k) => { const V = [x * D, y * D, z * D]; for (let i = 0; i < 3; i++) P[b * 3 + i] += (V[i] - P[b * 3 + i]) * k; }, add = (Q, k) => { for (let i = 0; i < P.length; i++) P[i] += Q[i] * k; };
  const holds = (f, kind) => { let p = (ph + (f.side > 0 ? 0 : 0.5)) % 1; const [a, b] = HOLD[kind]; return p > a && p < b; };

  const swing = (f, kind) => { const p = (ph + (f.side > 0 ? 0 : 0.5)) % 1, [a, b] = HOLD[kind]; return (p > b ? p - b : p + 1 - b) / (1 - b + a); }; // how far a foot is through the air, 0 to 1

  const me = {
    h, feet, P, get phase() { return ph; }, set phase(p) { ph = p; }, get weights() { return W; }, get effort() { return effort; }, get pelvis() { return pel; },
    /** Put somewhere else: nothing of the old place may pull at the feet. */
    reset() { for (const f of feet) { f.on = false; f.ox = f.oy = f.g = f.dyaw = f.step = 0; } base = null; h0 = null; v0 = 0; acc = 0; started = false; },
    update(dt, s, out, at = 0) {
      dt = Math.min(dt, 0.1); const c = Math.cos(s.heading), q = Math.sin(s.heading), v = s.speed / me.h, S = sx(), jump = s.mode === 'jump', sit = !!s.seat; t += dt;
      if (started && Math.hypot(s.x - me.x, s.y - me.y) > 1.5 + s.speed * dt * 2) me.reset(); me.x = s.x; me.y = s.y;
      // ---- which gait: a clear decision with some slack, never a mixture that lasts
      const was = moving; moving = !jump && !sit && (moving ? v > 0.12 : v > 0.3); running = moving && (running ? v > 2.15 : v > 2.6);
      if (moving && !was) { const [L, r] = feet, back = (f) => (f.x - s.x) * c + (f.y - s.y) * q; if (started) ph = back(L) < back(r) ? 0.56 : 0.06; for (const f of feet) f.step = 0; } // the foot behind goes first
      const want = [0, 0, 0, 0, 0]; want[sit ? SIT : jump ? AIR : running ? RUN : moving ? WALK : STAND] = 1; let sum = 0; for (let i = 0; i < 5; i++) { W[i] += (want[i] - W[i]) * damp(i === AIR ? 13 : i === RUN || (i === WALK && W[RUN] > 0.05) ? 6.5 : 8.5, dt); sum += W[i]; } for (let i = 0; i < 5; i++) W[i] /= sum;
      const mw = W[RUN] / Math.max(1e-3, W[WALK] + W[RUN]), go = W[WALK] + W[RUN], size = clamp(0.28 + v * 0.53, 0.42, 1.22), len = strideWalk * size * (1 - mw) + strideRun * clamp(0.42 + v * 0.125, 0.6, 1.16) * mw; ph = (ph + (s.speed * dt) / (len * me.h)) % 1;
      // ---- the pose
      P.fill(0); if (W[STAND] > 0.003) add(R.still(t, A, { seed, look: 5 }), W[STAND]); if (W[WALK] > 0.003) add(R.gait('walk', ph, A, { size, sway, arm: WAY.arm }), W[WALK]); if (W[RUN] > 0.003) add(R.gait('run', ph, A, { size: clamp(0.42 + v * 0.125, 0.6, 1.12) }), W[RUN]); if (W[AIR] > 0.003) add(R.air(A), W[AIR]); if (W[SIT] > 0.003) add(R.sit(t, A, { seed }), W[SIT]);
      { const f = 1 + (WAY.swing - 1) * go, rest = 0.03; for (const [k, m] of [[B.armL, 1 + WAY.bias], [B.armR, 1 - WAY.bias]]) P[k * 3 + 1] = (P[k * 3 + 1] + rest) * (1 + (f * m - 1) * W[WALK]) - rest; P[B.chest * 3 + 1] += WAY.slouch; P[B.neck * 3 + 1] += WAY.slouch * 0.6; P[B.head * 3 + 1] -= WAY.slouch * 1.4; P[L3] += WAY.open * (W[STAND] + W[WALK]); P[R3] += WAY.open * (W[STAND] + W[WALK]); }
      // ---- weight: leaning into a start, back when braking, into a bend
      const a = (v - v0) / Math.max(dt, 1e-3); v0 = v; acc += (clamp(a, -9, 9) - acc) * damp(9, dt); const w = h0 == null ? 0 : wrap(s.heading - h0) / Math.max(dt, 1e-3); h0 = s.heading; spin += (clamp(w, -9, 9) - spin) * damp(9, dt);
      const push = s.slide || [0, 0], tip = nod.pull(jump ? 0 : clamp(acc * 0.026 + push[0] * 0.05, -0.17, 0.2) + clamp(slope * 0.34, -0.1, 0.2) * W[WALK] + slope * 0.2 * W[RUN], dt), bend = roll.pull(clamp(-spin * v * 0.02 - push[1] * 0.05, -0.24, 0.24), dt);
      P[B.pelvis * 3 + 1] += tip * 0.3; P[B.spine * 3 + 1] += tip * 0.4; P[B.chest * 3 + 1] += tip * 0.3; P[B.neck * 3 + 1] -= tip * 0.45; P[B.pelvis * 3] += bend * 0.5; P[B.spine * 3] += bend * 0.35; P[B.chest * 3] += bend * 0.25; P[B.head * 3] -= bend * 0.5;
      turnK += (clamp(spin * 0.16, -0.5, 0.5) - turnK) * damp(7, dt); P[B.spine * 3 + 2] += turnK * 0.12; P[B.chest * 3 + 2] += turnK * 0.22; P[B.neck * 3 + 2] += turnK * 0.4 * (s.first ? 0 : 1); P[B.head * 3 + 2] += turnK * 0.45 * (s.first ? 0 : 1); // into a turn the head goes first, then the shoulders
      // ---- breath, deeper after a run
      effort += ((v > 3 ? 1 : v > 1 ? 0.12 : 0) - effort) * damp(v > 3 ? 0.16 : 0.07, dt); breath += dt * (0.24 + 0.5 * effort) * TAU; { const b = Math.sin(breath) * (0.006 + 0.036 * effort) * (1 - 0.6 * W[RUN]); P[B.chest * 3 + 1] -= b; P[B.neck * 3 + 1] += b * 0.8; P[B.armL * 3] += b * 0.5; P[B.armR * 3] -= b * 0.5; }
      if (W[STAND] > 0.5) { const e = effort * W[STAND]; P[B.spine * 3 + 1] += e * 0.14; P[B.chest * 3 + 1] += e * 0.08; P[B.neck * 3 + 1] -= e * 0.14; }
      // ---- waiting
      idle = !moving && !jump && !sit && !s.busy && !s.first && !STYLE[s.style] ? idle + dt : 0; if (!act && idle > 5 + (Math.sin(t * 3.7 + seed) + 1) * 3) act = { ...ACTS[Math.floor((Math.sin(t * 91.7 + seed * 7) * 0.5 + 0.5) * (ACTS.length - 0.001))], u: 0 }; if (act) { if (idle) act.u += dt; else act.u = Math.max(act.u, act.T); const live = act.u < act.T; actK += ((live ? 1 : 0) - actK) * damp(live ? 4 : 8, dt); act.f(ease(clamp(actK, 0, 1)), clamp(act.u / act.T, 0, 1)); if (!live && actK < 0.02) { act = null; actK = 0; idle = Math.min(idle, 1); } }
      { const now = STYLE[s.style]; if (now && !(now in arm)) arm[now] = started ? 0 : 1; for (const k in arm) { arm[k] += ((k === now ? 1 : 0) - arm[k]) * damp(k === now ? 7 : 9, dt); if (arm[k] < 0.004 && k !== now) { delete arm[k]; continue; } Q.set(P); OVER[k](Q, t); const w = ease(clamp(arm[k], 0, 1)); for (let i = 0; i < P.length; i++) P[i] += (Q[i] - P[i]) * w; } }
      // ---- the eyes lead, the chest follows
      const ly = lookY.pull(s.first ? 0 : clamp(s.look || 0, -1.25, 1.25), dt), cy = chestY.pull(s.first ? 0 : clamp(s.look || 0, -1.25, 1.25) * (moving ? 0.08 : 0.2), dt), lp = lookP.pull(clamp(s.pitch || 0, -0.6, 0.6), dt); P[B.chest * 3 + 2] += cy; P[B.neck * 3 + 2] += (ly - cy) * 0.42; P[B.head * 3 + 2] += (ly - cy) * 0.5; P[B.neck * 3 + 1] -= lp * 0.35; P[B.head * 3 + 1] -= lp * 0.45;
      // ---- eyes that jump ahead of the head and rest, lids that fall when they jump, hands that close with effort
      { const far = clamp(s.look || 0, -1.25, 1.25) - ly + turnK * 0.5, up = clamp(s.pitch || 0, -0.6, 0.6) - lp, down = STYLE[s.style] === 'phone' ? -0.3 : s.style === 'work' ? -0.28 : 0; eye.next -= dt; if (eye.next < 0) { eye.next = 0.5 + dice() * (s.look ? 2.6 : 1.9); const k = down ? 0.3 : 1; eye.tx = (dice() - 0.5) * (moving ? 0.3 : 0.5) * k; eye.ty = (dice() - 0.6) * 0.16 * k; if (dice() < 0.3) eye.shut = 1; }
        const x = clamp(eye.tx * (s.look ? 0.25 : 1) + far, -0.5, 0.5), y = clamp(eye.ty + up + down, -0.38, 0.3), jump2 = Math.hypot(x - eye.x, y - eye.y); if (jump2 > 0.42) eye.shut = 1; const k = damp(38, dt); eye.x += (x - eye.x) * k; eye.y += (y - eye.y) * k; eye.shut -= dt / 0.17;
        const glad = s.style === 'selfie' ? 0.9 : s.style === 'talk' ? 0.25 + 0.5 * Math.max(0, Math.sin(t * 5.3) * Math.sin(t * 1.7)) : s.style === 'listen' ? 0.3 + 0.25 * Math.sin(t * 0.6) : s.look && !s.pitch ? 0.35 : 0.06 + WAY.bias * 0.4 - effort * 0.25; eye.smile += (glad - eye.smile) * damp(4, dt); }

      // ---------------------------------------------------------------- feet on the ground
      R.fk(P); const flat = P[N * 3 + 2] - R.lowest() * (1 - W[AIR]), G = s.ground, plant = !jump && !sit;
      if (!jump) { if (wasAir) sink.kick(-clamp(-fall, 0, 8) * 0.98); wasAir = false; } else { if (!wasAir) sink.kick(0.5); wasAir = true; fall = Math.min(0, s.vz || 0); }
      let low = 0, high = 0, n = 0; const rise = started && !jump && !sit ? clamp(s.z - lastZ, -0.6, 0.6) : 0; if (rise) { for (const f of feet) f.g -= rise; if (base != null) base -= rise / me.h; }
      feet.forEach((f, i) => {
        const o = feet[1 - i]; R.joint(f.leg + 3, J); const bx = s.x + (c * J[0] - q * J[1]) * S, by = s.y + (q * J[0] + c * J[1]) * S, up = J[2] + flat; f.bx = J[0]; f.by = J[1]; let hold = plant && (moving ? holds(f, running ? 'run' : 'walk') : !f.step), lift = 0;
        if (!started) { f.ox = f.oy = 0; f.yaw = s.heading; f.lz = G ? G(bx, by, s.z) : s.z; f.on = false; }
        if (plant && !moving && !f.step && f.on && W[STAND] > 0.6) { // standing: step when the foot no longer fits under the body
          const off = Math.hypot(f.lx - bx, f.ly - by), tw = Math.abs(wrap(f.yaw - s.heading)), oo = Math.hypot(o.lx - o.x0, o.ly - o.y0) || 0; if (!o.step && (off > 0.12 || tw > 0.42) && !(oo > off + 0.03 && Math.abs(wrap(o.yaw - s.heading)) > tw - 0.02)) { f.step = 1e-4; f.T = Math.abs(spin) > 1.2 ? 0.25 : 0.36; f.aim = clamp(spin * 0.17, -0.5, 0.5); f.fx = f.ox; f.fy = f.oy; f.fyaw = f.dyaw; f.on = false; hold = false; }
        }
        f.x0 = bx; f.y0 = by;
        if (f.step) { f.step += dt / f.T; const u = clamp(f.step, 0, 1), e = ease(u); f.ox = f.fx * (1 - e); f.oy = f.fy * (1 - e); f.dyaw = f.fyaw * (1 - e) + f.aim * e; lift = Math.sin(u * Math.PI) * 0.055; if (f.step >= 1) { f.step = 0; hold = plant; } }
        if (hold && !f.step) {
          if (!f.on) { f.on = true; f.lx = bx + f.ox; f.ly = by + f.oy; f.yaw = s.heading + f.dyaw; f.lz = G ? G(f.lx, f.ly, s.z + 0.25) : s.z; if (Math.abs(f.lz - s.z) > 0.6) f.lz = s.z; }
          f.ox = f.lx - bx; f.oy = f.ly - by; const d = Math.hypot(f.ox, f.oy), m = moving ? 0.3 : 0.42; if (d > m) { f.ox *= m / d; f.oy *= m / d; f.lx = bx + f.ox; f.ly = by + f.oy; } f.dyaw = clamp(wrap(f.yaw - s.heading), -0.95, 0.95); f.g += (f.lz - s.z - f.g) * damp(40, dt);
        } else {
          f.on = false; const late = moving ? ease(clamp((swing(f, running ? 'run' : 'walk') - 0.55) / 0.35, 0, 1)) : 1; let back = 0; if (plant && G && moving && late > 0) { const z0 = G(bx + c * 0.1, by + q * 0.1, s.z + 0.25); if (Math.abs(z0 - s.z) < 0.6) while (back < 0.17 && G(bx + c * (0.11 - back), by + q * (0.11 - back), s.z + 0.25) - G(bx - c * back, by - q * back, s.z + 0.25) > 0.05) back += 0.03; }
          if (!f.step) { const k = damp(moving ? 11 : 9, dt), kb = damp(26, dt) * late; f.ox -= f.ox * k * (1 - late * (back > 0)); f.oy -= f.oy * k * (1 - late * (back > 0)); if (back) { f.ox += (-c * back - f.ox) * kb; f.oy += (-q * back - f.oy) * kb; } f.dyaw -= f.dyaw * k; }
          if (plant && G) { const see = (d) => { const z = G(bx + f.ox + c * d, by + f.oy + q * d, s.z + 0.25) - s.z; return Math.abs(z) < 0.6 ? z : 0; }, here = see(0), z = moving ? here + (Math.max(here, see(0.13)) - here) * (1 - late) : here; f.g += (z - f.g) * damp(z > f.g ? 30 : 16 + 20 * late, dt); } else f.g -= f.g * damp(10, dt);
        }
        f.up = up; f.lift = lift; f.x = bx + f.ox; f.y = by + f.oy; f.z = s.z + f.g; const g = f.g / me.h; if (!n++) low = high = g; else { low = Math.min(low, g); high = Math.max(high, g); }
      });
      if (G && moving) { const k = 0.4, z = (G(s.x + c * k, s.y + q * k, s.z + 0.2) - G(s.x - c * k, s.y - q * k, s.z + 0.2)) / (2 * k); slope += ((Math.abs(z) < 1.2 ? clamp(z, -0.75, 0.75) : 0) - slope) * damp(6, dt); } else slope -= slope * damp(6, dt);
      // the hips ride smoothly over it all, low enough for the lower foot
      const rest = low + (high - low) * 0.3, drop = sink.pull(0, dt); base = base == null ? rest : base + (rest - base) * damp(plant ? 11 : 30, dt); over += (0 - over) * damp(9, dt); const dz = (pel = flat + (plant ? base : base * 0.3) + Math.max(-0.38, drop) - over);
      if (!sit || W[SIT] < 0.6) for (const f of feet) {
        R.joint(f.leg + 2, K); const k = 1 - W[SIT], cy2 = Math.cos(f.dyaw), sy2 = Math.sin(f.dyaw), rx = K[0] - f.bx, ry = K[1] - f.by, mx = (c * f.ox + q * f.oy) / S, my = (-q * f.ox + c * f.oy) / S, x = f.bx + mx + rx * cy2 - ry * sy2, y = f.by + my + rx * sy2 + ry * cy2, z = K[2] + flat + (f.g / me.h) * (1 - W[AIR]) + f.lift - dz;
        const far = R.reach(f.leg, K[0] + (x - K[0]) * k, K[1] + (y - K[1]) * k, K[2] + (z - K[2]) * k, 1, f.dyaw * 0.6 * k); if (f.on && far > 0.002) over = Math.max(over, Math.min(0.12, far)); if (Math.abs(f.dyaw) > 0.005) R.spin(f.leg + 2, f.dyaw * k);
      }
      started = true; lastZ = s.z; R.emit(out, at, dz); R.hands(P, out, at); const m = at + N * 12; if (m + 8 <= out.length) { out[m] = Math.sin(Math.PI * clamp(eye.shut, 0, 1)); out[m + 1] = eye.x; out[m + 2] = eye.y; out[m + 3] = clamp(eye.smile, -0.3, 1); } return dz;
    },
  };
  return me;
}
