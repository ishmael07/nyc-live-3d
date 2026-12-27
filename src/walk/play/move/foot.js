// The player's own body beyond walking: over things and onto them, across a hood, down on a bench, against a wall, low, along an edge, in the water and out of it, and hard on the pavement. Breath runs out. No three.js, no page: tested in node.
import * as Pose from './pose.js';
import { HOOD } from './ways.js';
import { hills } from '../../../height.js';
const { clamp, wrap, damp, lerp, ease, part, bump } = Pose, { hypot, cos, sin, abs, min, max, sign, PI, exp } = Math;
export const TIDE = -1.45, SPRINT = 16, HARD = 7.4, HURT = 8.6, FLAT = 13; // seconds of sprint; landing speeds: from where one rolls, from where it hurts, from where one stays down

/** me: the player (src/walk/player.js). world(): the ground and the walls he walks in. open(): is he out in the street (not in a train, a station or a room). lifted(): on a raised road, a bridge or in a tunnel, where only world() knows the ground. touch(q, r): walls only. tell(what, data): what happened, for sounds, hints, the law. */
export function createFoot({ me, streets, ways, mover, world, open = () => true, lifted = () => false, touch = null, tell = () => {}, rnd = Math.random }) {
  let S = null, up = false, low = false, breath = 1, spent = false, last = 0, now = 0, idle = 0, seat = null, seatT = -9, wall = null, wallT = -9, tip = 0, ph = 0, wetT = 0; const q = [0, 0], g = [0, 0], on = { b: null, x: 0, y: 0, h: 0 };
  const base = (x, y) => (streets.dry && streets.get?.(x, y) && streets.dry(x, y) < -0.05 ? -9 : streets.height(x, y)), high = { height: (x, y, z) => ways.ground(x, y, z ?? me.z, base(x, y), now), collide: (p, r) => ways.press(p, r, me.z, now) };
  const fit = (x, y, z) => { q[0] = x; q[1] = y; if (streets.blocked?.(x, y)) return false; ways.press(q, 0.26, z, now); return hypot(q[0] - x, q[1] - y) < 0.12; }, flat = (vx = 0, vy = 0) => { me.vx = vx; me.vy = vy; }, look = () => clamp(wrap(me.yaw - me.heading), -1.6, 1.6);
  const begin = (k, T, pose, secs = 0.12, more = {}) => { S = { k, t: 0, T, u: 0, x0: me.x, y0: me.y, z0: me.z, h0: me.heading, v: hypot(me.vx, me.vy), ...more }; if (pose) mover.change((s, dt, o) => pose(s, S || more, dt, o), secs, more.fade); else mover.change(null, secs); low = false; me.low = 0; return true; };
  const end = (vx = 0, vy = 0) => { S = null; flat(vx, vy); me.vz = 0; me.landT = 1; me.mode = 'idle'; mover.change(null, 0.22); return true; }, face = (h, dt, r = 14) => { me.heading = wrap(me.heading + wrap(h - me.heading) * damp(r, dt)); };
  const place = (x, y, z, dt) => { me.moved = hypot(x - me.x, y - me.y); me.speed = lerp(me.speed, min(6, me.moved / max(dt, 1e-3)), damp(12, dt)); me.x = x; me.y = y; me.z = z; };

  // ---- one movement from here to there
  function go(w) {
    const v = hypot(me.vx, me.vy), far = hypot(w.to[0] - me.x, w.to[1] - me.y), more = { w, far, a: w.a }; me.grounded = true; idle = 0;
    if (w.how === 'vault') { const T = clamp(far / max(2.5, v * 0.92), 0.5, 0.95), s = rnd() < 0.5 ? 1 : -1; begin('vault', T, (p, m) => Pose.vault(p, m.u, { side: m.side, dx: m.w.d0 + 0.06 - m.gone, dz: m.w.top - me.z }), 0.1, { ...more, side: s }); tell('vault', { on: w.b.kind }); }
    else if (w.how === 'slide') { begin('slide', clamp(far / max(3.4, v * 0.9), 0.6, 0.9), (p, m) => Pose.slide(p, m.u, { side: m.side }), 0.12, { ...more, side: 1 }); tell('slide', { car: w.b.q }); }
    else if (w.top - me.z < 0.8) begin('step', 0.42 + 0.12 * (w.top - me.z), null, 0.1, more);
    else { begin('climb', 0.62 + 0.42 * (w.top - me.z), (p, m) => Pose.climb(p, m.u, { side: m.side, dx: max(0.05, m.w.d0 + 0.02 - m.gone), dz: m.w.top - me.z }), 0.14, { ...more, side: rnd() < 0.5 ? 1 : -1 }); tell('climb', { on: w.b.kind, car: w.b.q }); } return true;
  }
  function run(dt) { // the movements with an end
    const m = S, w = m.w; m.t += dt; const u = (m.u = min(1, m.t / m.T)); face(m.a, dt);
    if (w?.b?.q) { const c = w.b.q, k = w.car; if (k) { m.x0 += c.x - k.x; m.y0 += c.y - k.y; w.to[0] += c.x - k.x; w.to[1] += c.y - k.y; k.x = c.x; k.y = c.y; } else w.car = { x: c.x, y: c.y }; } // a car that rolls takes the climber along
    const at = (p) => [lerp(m.x0, w.to[0], p), lerp(m.y0, w.to[1], p)];
    if (m.k === 'vault') { const e = clamp((w.d0 + w.d1) / 2 / m.far, 0.2, 0.8), ground = lerp(m.z0, max(-0.5, w.z1 ?? m.z0), u), H = max(0.12, w.top - 0.5 - ground), a = u < e ? (e - u) / e : (u - e) / (1 - e), [x, y] = at(u); m.gone = u * m.far; place(x, y, ground + H * (1 - a * a), dt); if (u < 1) return true; const v = max(1.2, min(m.v, 5)); end(cos(m.a) * v, sin(m.a) * v); up = true; me.grounded = me.z - high.height(me.x, me.y, me.z) < 0.3; return true; }
    if (m.k === 'slide') { const [x, y] = at(u); m.gone = u * m.far; place(x, y, lerp(m.z0, HOOD + 0.02, part(u, 0.04, 0.26) * (1 - part(u, 0.76, 1))), dt); if (u < 1) return true; const v = max(2.2, m.v * 0.85); up = true; return end(cos(m.a) * v, sin(m.a) * v); }
    if (m.k === 'step') { const [x, y] = at(ease(u)); me.mode = 'jump'; me.grounded = false; me.vz = u < 0.5 ? 2 : -1; place(x, y, lerp(m.z0, w.top, part(u, 0, 0.75)) + 0.14 * bump(u, 0.1, 1), dt); if (u < 1) return true; me.grounded = true; up = true; return end(cos(m.a) * min(m.v, 1.6), sin(m.a) * min(m.v, 1.6)); }
    if (m.k === 'climb') { const p1 = max(0, w.d0 - 0.34) / m.far, p = lerp(lerp(0, p1, part(u, 0, 0.3)), 1, part(u, 0.52, 0.86)), [x, y] = at(p), hang = max(m.z0, w.top - 0.98); m.gone = p * m.far; place(x, y, lerp(lerp(m.z0, hang, part(u, 0.14, 0.58)), w.top, part(u, 0.54, 0.86)) + (w.rail ? 0.75 * bump(u, 0.5, 1) : 0), dt); if (u < 1) return true; up = !w.land; me.grounded = true; if (w.land) tell('ashore', {}); return end(); }
    if (m.k === 'roll') { const v = lerp(max(3, min(m.v, 5.2)), 2.2, u), h = up ? high : world(); q[0] = me.x + cos(m.a) * v * dt; q[1] = me.y + sin(m.a) * v * dt; h.collide(q, 0.32); place(q[0], q[1], lerp(me.z, h.height(q[0], q[1], me.z), damp(18, dt)), dt); if (u < 1) return true; return end(cos(m.a) * 2.4, sin(m.a) * 2.4); }
    return end();
  }

  // ---- down
  /** Thrown to the ground: vx, vy metres a second, vz up; why: for the others. hurt: health it costs */
  function fall(vx, vy, why = '', { vz = 1.6, hurt = 0, from = null, long = 0 } = {}) {
    if (S?.k === 'down') return false; const v = hypot(vx, vy), h = v > 0.8 ? Math.atan2(vy, vx) : me.heading; leaveSeat(); if (from) Object.assign(me, from); begin('down', 9, (s, m) => (m.up > 0 ? Pose.rise(s, m.up, { t: now }) : Pose.thrown(s, m.k1, { t: now })), 0.14, { vx, vy, vz, h, k1: 0, up: 0, lie: 0, still: 0.75 + min(1.3, v * 0.1) + long, fade: { world: true } }); me.grounded = false; me.mode = 'down'; tell('fall', { by: why, speed: v, hurt }); return true;
  }
  function down(dt) {
    const m = S; me.mode = 'down'; m.t += dt; face(m.h, dt, 9); const W = world(), on = lifted(), out = open() && !on, h = !on && (up || out) ? high : W; q[0] = me.x + m.vx * dt; q[1] = me.y + m.vy * dt; if (out) { ways.press(q, 0.3, me.z, now); if (me.z > -0.3 && base(q[0], q[1]) > -1) W.collide(q, 0.3); } else W.collide(q, 0.3); const real = hypot(q[0] - me.x, q[1] - me.y) / max(dt, 1e-3), want = hypot(m.vx, m.vy); if (want > 1 && real < want * 0.6) { m.vx *= 0.4; m.vy *= 0.4; }
    const z = h.height(q[0], q[1], me.z); let nz = me.z; if (!me.grounded) { m.vz -= 11.5 * dt; nz += m.vz * dt; if (out && z < -5 && nz < TIDE + 0.3) { me.x = q[0]; me.y = q[1]; return splash(-m.vz, m.vx, m.vy); } if (nz <= z && m.vz < 0) { nz = z; me.grounded = true; tell('thud', { speed: hypot(-m.vz, want) }); m.vz = 0; } m.k1 = min(0.55, m.k1 + dt * 1.5); }
    else { if (nz - z > 0.45) me.grounded = false; else nz = lerp(nz, z, damp(16, dt)); m.k1 = min(1, m.k1 + dt * 4.5); const f = exp(-dt * 3.2), w = max(0, want - 2.4 * dt); m.vx *= min(f, want > 0.01 ? w / want : 0); m.vy *= min(f, want > 0.01 ? w / want : 0); if (want < 0.5) m.lie += dt; }
    place(q[0], q[1], nz, dt); me.vx = m.vx; me.vy = m.vy; me.low = lerp(me.low || 0, me.first ? 1.2 * (1 - m.up) : 0.75 * (1 - m.up), damp(6, dt)); if (m.lie > m.still) { m.up = min(1, m.up + dt / 1.45); if (m.up >= 1) { me.low = 0; tell('up', {}); return end(); } } return true;
  }

  // ---- water
  function splash(v, vx = me.vx, vy = me.vy) { up = false; begin('swim', 0, (s, m) => Pose.swim(s, { ph: m.ph, v: m.flat, fast: m.fast, t: now, look: look() }), 0.35, { ph: 0, flat: 0, fast: 0, vx: vx * 0.4, vy: vy * 0.4, dip: clamp(v * 0.17, 0.2, 1.5), deep: 0, cold: 0, told: false }); me.mode = 'swim'; me.grounded = true; me.vz = 0; wetT = 1; tell('splash', { speed: v }); return true; }
  /** The stones of the quay, where no ladder is anywhere near. */
  function quay() { const L = ways.ladder(me.x, me.y, 160); if (L && L.d < 60) return null; const d = streets.dry(me.x, me.y, g), l = hypot(g[0], g[1]); return d > -0.55 && d < 1 && l > 0.02 ? { x: me.x + (g[0] / l) * -d, y: me.y + (g[1] / l) * -d, h: Math.atan2(g[1], g[0]), rail: true } : null; }
  function swim(inp, dt, jump) {
    const m = S, c = cos(me.yaw), s = sin(me.yaw), M = min(1, hypot(inp.x, inp.y)), fast = inp.run && M > 0.3 && !spent, v = M * (fast ? 1.8 : 1.05) * (1 - 0.35 * (breath < 0.05 ? 1 : 0)), tx = (c * inp.y + s * inp.x) * v, ty = (s * inp.y - c * inp.x) * v; m.t += dt; m.vx += (tx - m.vx) * damp(1.5, dt); m.vy += (ty - m.vy) * damp(1.5, dt); const sp = hypot(m.vx, m.vy); if (sp > 0.15 && M > 0.05) { const e = wrap(Math.atan2(m.vy, m.vx) - me.heading); me.heading = wrap(me.heading + clamp(e * damp(5, dt), -2.6 * dt, 2.6 * dt)); }
    m.flat = lerp(m.flat, clamp((sp - 0.15) / 0.6, 0, 1), damp(2.5, dt)); m.fast = lerp(m.fast, fast ? 1 : 0, damp(3, dt)); m.ph = (m.ph + dt * lerp(0.42, lerp(0.55, 0.78, m.fast), m.flat)) % 1; m.dip *= exp(-dt * 2.1); q[0] = me.x + m.vx * dt * (1 - 0.35 * m.flat * (1 - m.fast) * cos(m.ph * 2 * PI)); q[1] = me.y + m.vy * dt * (1 - 0.35 * m.flat * (1 - m.fast) * cos(m.ph * 2 * PI));
    for (let k = 0; k < 3; k++) { const d = streets.dry(q[0], q[1], g), l = hypot(g[0], g[1]); if (d < -0.42 || d > 8 || l < 1e-3) break; q[0] -= (g[0] / l) * (d + 0.44); q[1] -= (g[1] / l) * (d + 0.44); } if (streets.dry(q[0], q[1]) > 0 || !streets.get(q[0], q[1])) { q[0] = me.x; q[1] = me.y; m.vx = m.vy = 0; } // the quay, or the end of the loaded world
    place(q[0], q[1], hills.tide(q[0], q[1]) + (me.swell ? me.swell(q[0], q[1]) + 0.012 * sin(now * 2.1) : 0.035 * sin(now * 1.3) + 0.02 * sin(now * 2.7 + me.x)) - m.dip * 1.1 * min(1, m.t * 7), dt); me.vx = m.vx; me.vy = m.vy; me.mode = 'swim'; me.low = lerp(me.low || 0, me.first ? 1.46 : 0.75, damp(4, dt)); breath = clamp(breath + (fast ? -dt / 20 : dt / 22), 0, 1); m.cold += dt; if (m.cold > 75) { m.cold -= 6; tell('cold', {}); } m.beat = (m.beat || 0) - dt * (0.4 + sp); if (m.beat < 0) { m.beat = 1; tell('stroke', { fast }); }
    const L = ways.ladder(me.x, me.y, 160); m.L = L; if (L && L.d < 1.35 && (jump || (M > 0.4 && cos(wrap(Math.atan2(ty, tx) - L.h)) > 0.5 && m.t > 1))) return rungs(L); if (streets.dry(me.x, me.y) > 8 && streets.get(me.x, me.y)) { place(me.x, me.y, streets.height(me.x, me.y), dt); end(); return true; } /* no water here after all: the map came later than he did */ if (jump) { const Q = quay(); if (Q) return rungs(Q); } return true; // no ladder anywhere near: the stones of the quay have to do
  }
  function rungs(L) { me.low = 0; const x = L.x - cos(L.h) * 0.44, y = L.y - sin(L.h) * 0.44; begin('ladder', 0, (s, m) => Pose.ladder(s, m.ph), 0.3, { L, x, y, a: L.h, ph: 0, z: min(TIDE, hills.tide(x, y)) - 1.05 }); /* on the hills a quay may be higher than in the flat city */ me.mode = 'climb'; tell('ladder', {}); return true; }
  function ladder(dt) { const m = S; m.t += dt; face(m.a, dt, 8); const k = damp(7, dt), v = m.t < 0.4 ? 0.2 : 0.68; m.z = min(-0.78, m.z + v * dt); m.ph = (m.ph + (v * dt) / 0.6) % 1; place(lerp(me.x, m.x, k), lerp(me.y, m.y, k), lerp(me.z, m.z, damp(9, dt)), dt); if (m.z < -0.79) return true; const L = m.L; return go({ how: 'climb', b: { kind: 'quay' }, top: 0.15, d0: 0.42, d1: 2, to: [L.x + cos(L.h) * 1.25, L.y + sin(L.h) * 1.25], a: L.h, rail: L.rail, land: true }); }
  /** Off the edge into the river. */
  function leap(a, v) { begin('dive', 9, (s, m) => Pose.dive(s, min(1, m.t / 0.75)), 0.12, { a, vx: cos(a) * max(2.6, v * 0.85), vy: sin(a) * max(2.6, v * 0.85), vz: 2.7 }); me.grounded = false; tell('leap', {}); return true; }
  function dive(dt) { const m = S; m.t += dt; m.vz -= 10.5 * dt; face(m.a, dt); place(me.x + m.vx * dt, me.y + m.vy * dt, me.z + m.vz * dt, dt); me.mode = 'jump'; if (me.z < TIDE - 0.1) return splash(-m.vz, m.vx, m.vy); if (m.t > 2.5) { up = true; return end(); } return true; }

  // ---- at rest
  function sitDown(p) { begin('sit', 0.45, null, 0.2, { p, down: false, a: p.h }); tell('sit', { on: p.kind }); return true; }
  function leaveSeat() { if (me.seat && !me.seat.back) me.seat = null; }
  function sit(inp, dt, jump) { const m = S, p = m.p; m.t += dt; const u = min(1, m.t / m.T); if (m.out) { me.seat = null; const k = min(1, (m.out += dt / 0.5)); place(lerp(p.x, p.out[0], ease(k)), lerp(p.y, p.out[1], ease(k)), lerp(p.z, p.zOut, ease(k)), dt); return k < 1 ? true : end(); }
    face(p.h, dt, 11); place(lerp(m.x0, p.x, ease(u)), lerp(m.y0, p.y, ease(u)), lerp(m.z0, p.z, ease(u)), dt); if (u > 0.55 && !me.seat) { me.seat = { outdoors: true, h: 0.45 }; } if (me.seat) { me.mode = 'sit'; me.speed = 0; } if (u >= 1 && m.t > 0.8 && (hypot(inp.x, inp.y) > 0.3 || jump)) { m.out = 1e-3; me.mode = 'idle'; p.zOut = streets.height(p.out[0], p.out[1]); } return true; }
  function leanOn(w) { return begin('lean', 0.4, (s) => Pose.lean(s, { t: now, look: look() }), 0.45, { p: w, a: w.h }); }
  function lean(inp, dt, jump) { const m = S; m.t += dt; const u = ease(min(1, m.t / m.T)); face(m.a, dt, 8); place(lerp(m.x0, m.p.x, u), lerp(m.y0, m.p.y, u), me.z, dt); me.mode = 'lean'; me.speed = 0; if (m.t > 0.7 && (hypot(inp.x, inp.y) > 0.3 || jump)) return end(); return true; }

  /** Everything the engine's own steps do not know. True when the player has been moved. */
  function step(inp, dt, jump) {
    now += dt; const v = hypot(me.vx, me.vy), M = hypot(inp.x, inp.y), out = open(); wetT = max(0, wetT - dt / 150); if (S?.k !== 'swim') breath = clamp(breath + (inp.run && M > 0.3 && v > 3.3 && !S ? -dt / SPRINT : dt / (M < 0.1 ? 7 : v < 2 ? 11 : 24)), 0, 1); if (breath <= 0 && !spent) { spent = true; tell('spent', {}); } else if (spent && breath > 0.34) spent = false;
    if (S && !out && S.k !== 'down') { reset(); return false; }
    if (S) { switch (S.k) { case 'down': return down(dt); case 'swim': return swim(inp, dt, jump); case 'ladder': return ladder(dt); case 'dive': return dive(dt); case 'sit': return sit(inp, dt, jump); case 'lean': return lean(inp, dt, jump); default: return run(dt); } }
    if (spent) { inp.jog = inp.run; inp.run = false; } /* out of breath he jogs on, he does not fall into a stroll */ else if (inp.run && breath < 0.22) { const k = 0.78 + breath; inp.x *= k; inp.y *= k; } idle = M < 0.05 && me.speed < 0.2 ? idle + dt : 0;
    // coming down from a height
    if (!me.grounded) last = me.vz; else if (last) { const hit = -last; last = 0; if (hit > HARD && me.landT < 0.2) { const hurt = max(0, hit - HURT) * 6.5; if (hit > FLAT) { me.grounded = true; return fall(me.vx, me.vy, 'height', { vz: 0, hurt, long: 0.6 }); } if (hurt) tell('drop', { speed: hit, hurt }); else tell('drop', { speed: hit, hurt: 0 }); if (M > 0.3 || v > 1.5) { const a = M > 0.3 && !me.first ? Math.atan2(sin(me.yaw) * inp.y - cos(me.yaw) * inp.x, cos(me.yaw) * inp.y + sin(me.yaw) * inp.x) : me.heading; return begin('roll', 0.78, (s, m) => Pose.roll(s, m.u), 0.08, { a }); } } }
    if (!out || lifted()) { up = false; if (low) { creep(inp, dt, jump); return true; } return false; }
    const here = streets.height(me.x, me.y), way = M > 0.2 ? Math.atan2(sin(me.yaw) * inp.y - cos(me.yaw) * inp.x, cos(me.yaw) * inp.y + sin(me.yaw) * inp.x) : me.heading;
    if (jump && me.grounded) { const w = ways.ahead(me.x, me.y, me.z, way, v, fit, { must: low, now }); if (w) { if (w.how === 'vault' && streets.dry && streets.dry(w.to[0], w.to[1]) < 0.4) for (let k = 0; k <= 1.3; k += 0.1) { const x = w.to[0] + cos(way) * k, y = w.to[1] + sin(way) * k; if (streets.dry(x, y) < -0.35 && streets.get(x, y)) { w.to = [x, y]; break; } } /* a rail right at the edge: one lands in the water, not on the rim */ if (w.how === 'vault') w.z1 = max(-0.5, high.height(w.to[0], w.to[1], me.z)); return go(w); } const k = 1.1 + v * 0.22; if (streets.dry && streets.dry(me.x + cos(way) * k, me.y + sin(way) * k) < -0.35 && streets.dry(me.x + cos(way) * 2.6, me.y + sin(way) * 2.6) < -0.45 && streets.get(me.x + cos(way) * 4, me.y + sin(way) * 4) && me.z > -0.5) return leap(way, v); }
    if (up) { if (me.grounded && me.z < here + 0.22 && base(me.x, me.y) > -1) { up = false; on.b = null; mover.change(null, 0.2); return false; } if (me.z < TIDE + 0.15 && base(me.x, me.y) < -1) return splash(-me.vz); return above(inp, dt, jump, M, v); }
    if (low) { creep(inp, dt, jump); return true; } return false;
  }
  /** Standing or falling somewhere above the street. */
  function above(inp, dt, jump, M, v) {
    ways.ground(me.x, me.y, me.z + 0.1, -9, now); const b = me.grounded ? ways.ground.on : null; if (b?.q) { if (on.b === b.q) { const c = b.q, d = wrap(c.h - on.h), X = me.x - on.x, Y = me.y - on.y; me.x = c.x + X * cos(d) - Y * sin(d); me.y = c.y + X * sin(d) + Y * cos(d); me.heading = wrap(me.heading + d); if (abs(c.v || 0) > 3 && !on.told) { on.told = true; tell('surf', { car: c }); } if (abs(c.v || 0) > 6.5 && (on.t += dt) > 1.6) { up = true; on.b = null; return fall(cos(c.h) * c.v * 0.7, sin(c.h) * c.v * 0.7, 'car', { vz: 1.8, hurt: 9 }); } } else { on.b = b.q; on.t = 0; on.told = false; } on.x = b.q.x; on.y = b.q.y; on.h = b.q.h; } else on.b = null;
    const narrow = b && min(b.l, b.w) < 0.75; if (!narrow) { tip *= exp(-dt * 6); if (mover.now && S === null && !low) mover.change(null, 0.25); if (low) { creep(inp, dt, jump); return true; } me.walk(inp, dt, high, jump); return true; }
    // on something no wider than a foot: the arms go out, and one has to steer against the tipping
    const rail = b.kind === 'rail', c = cos(me.heading), s = sin(me.heading), wx = sin(me.yaw) * inp.x + cos(me.yaw) * inp.y, wy = -cos(me.yaw) * inp.x + sin(me.yaw) * inp.y, side = -wx * s + wy * c; tip += ((tip * 1.5 + side * 2.6 + (sin(now * 1.9) + sin(now * 3.1 + 1)) * (0.12 + 0.3 * min(1, v)) * (0.5 + breath * -0.2 + 0.2)) * dt); if (M < 0.05) tip *= exp(-dt * 0.9); if (jump) { tip = 0; mover.change(null, 0.12); me.walk(inp, dt, high, true); return true; }
    if (abs(tip) > 1) { const k = sign(tip); tip = 0; mover.change(null, 0.15); me.vx += -s * k * 1.9; me.vy += c * k * 1.9; me.x += -s * k * 0.12; me.y += c * k * 0.12; me.grounded = false; me.vz = 0.6; tell('slip', {}); return true; }
    let along = wx * c + wy * s; if (rail) { const a = b.h + (cos(wrap(b.h - me.yaw)) < 0 ? PI : 0); face(a, dt, 8); along = wx * cos(a) + wy * sin(a); const X = me.x - b.x, Y = me.y - b.y, n = -X * sin(b.h) + Y * cos(b.h); me.x += sin(b.h) * n * damp(10, dt); me.y -= cos(b.h) * n * damp(10, dt); me.vx = lerp(me.vx, cos(a) * along * 0.9, damp(5, dt)); me.vy = lerp(me.vy, sin(a) * along * 0.9, damp(5, dt)); } else { if (M > 0.1) face(Math.atan2(wy, wx), dt, 5); me.vx = lerp(me.vx, wx * 0.8, damp(5, dt)); me.vy = lerp(me.vy, wy * 0.8, damp(5, dt)); }
    const nx = me.x + me.vx * dt, ny = me.y + me.vy * dt, h = high.height(nx, ny, me.z); if (me.z - h > 0.45) { if (rail && h > -5) { me.vx = me.vy = 0; } mover.change(null, 0.15); me.grounded = false; me.vz = 0; me.walk(inp, dt, high, false); return true; } place(nx, ny, lerp(me.z, h, damp(16, dt)), dt); ph = (ph + me.moved / 0.72) % 1; me.mode = 'idle'; if (!mover.now) mover.change((s2) => Pose.balance(s2, { v: clamp(me.speed / 0.8, 0, 1), ph, t: now, tip }), 0.3); return true;
  }
  /** Low and quiet. */
  function creep(inp, dt, jump) {
    if (inp.run && hypot(inp.x, inp.y) > 0.3) { stand(); return; } const i = creep.i || (creep.i = { x: 0, y: 0, run: false }); i.x = inp.x * 0.58; i.y = inp.y * 0.58; if (jump) stand(); me.walk(i, dt, up ? high : world(), false); if (!me.grounded) { stand(); return; } ph = (ph + me.moved / 0.86) % 1; me.mode = 'crouch'; me.low = lerp(me.low || 0, 0.42, damp(9, dt)); if (!mover.now) mover.change((s) => Pose.crouch(s, { v: clamp(me.speed / 0.5, 0, 1), ph, t: now, look: look(), pitch: me.pitch, first: me.first }), 0.24);
  }
  function stand() { low = false; me.low = 0; mover.change(null, 0.24); }
  /** soft: something else takes over the body, the picture fades. */
  function reset(soft = false) { S = null; up = low = false; me.low = 0; last = tip = idle = 0; on.b = null; leaveSeat(); if (me.mode === 'down' || me.mode === 'swim' || me.mode === 'sit' || me.mode === 'lean' || me.mode === 'climb') me.mode = 'idle'; if (soft) return; mover.now = null; mover.reset(); }
  return {
    step, fall, reset, ways, high, splash,
    get state() { return S?.k || (low ? 'crouch' : up ? 'up' : ''); }, get S() { return S; }, get breath() { return breath; }, set breath(v) { breath = v; }, get spent() { return spent; }, get wet() { return wetT; }, get idle() { return idle; }, get up() { return up; },
    crouch(v = !low) { if (S || !me.grounded) return false; if (!v) stand(); else low = true; return low; },
    /** What E could do for somebody who stands here. */
    offer() {
      if (S?.k === 'swim') { const L = S.L; if (L && L.d < 1.6) return { text: 'Climb the ladder', d: 0.5, run: () => rungs(L) }; const Q = L && L.d < 60 ? null : quay(); return Q ? { text: 'Climb out', d: 0.5, run: () => rungs(Q) } : null; } if (S?.k === 'sit') return S.u !== undefined && S.t > 0.8 && !S.out ? { text: 'Get up', d: 0.2, run: () => { S.out = 1e-3; S.p.zOut = streets.height(S.p.out[0], S.p.out[1]); me.mode = 'idle'; } } : null; if (S?.k === 'lean') return { text: 'Stand up', d: 0.2, run: () => end() }; if (S || up || low || !open() || !me.grounded || me.speed > 2.4) return null;
      if (now - seatT > 0.3 || now < seatT) { seatT = now; seat = ways.seat(me.x, me.y, me.z, now); } if (seat) return { text: 'Sit down', d: 1.1 + seat.d, run: () => sitDown(seat) };
      if (idle > 2.2 && touch) { if (wallT < 0) { wallT = now; wall = ways.wall(me.x, me.y, touch); } /* once for each time he stops */ if (wall && hypot(wall.x - me.x, wall.y - me.y) < 0.8) return { text: 'Lean on the wall', d: 2.6, run: () => leanOn(wall) }; } else { wall = null; wallT = -9; } return null;
    },
    camera(dt, W, aspect, t) { if (!S || (S.k !== 'swim' && S.k !== 'ladder' && S.k !== 'dive')) return false; const C = (createFoot.view ||= {}); C.clear = W.clear; C.things = W.things; C.room = W.room; C.top = W.top; C.height = (x, y) => max(hills.tide(x, y) + 0.08, base(x, y)); me.camera(dt, C, aspect, t); return true; }, // over the water the lens may go down to the water
  };
}
