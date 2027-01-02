// Taking somebody by the hand: a passer-by, somebody who stands about, a rider on the platform. As long as he is held he does what the game tells him (walk there, turn, point, fall, sit on the kerb); then he goes back to his own business.
import { createMotion } from '../../people/motion.js';
import * as R from '../../people/rig.js';
import { createTumble } from './tumble.js';
import { who, FAR, PHONED } from './poses.js';

const TAU = Math.PI * 2, { cos, sin, atan2, hypot, min, max, abs } = Math, ROW = R.ROW, bodyOf = (p) => p.build || (p.female ? 'f' : 'm'), clamp = (x, a, b) => (x < a ? a : x > b ? b : x), q = [0, 0];
export const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const kindOf = (p) => (p.leg ? 'walk' : typeof p.go === 'function' ? 'cast' : p.ox != null ? 'scene' : p.home || p.state ? 'rider' : 'own');
/** ground(p): { height(x, y, z), collide(q, r) } for where this person is. */
export function createBodies({ me, ground, low = false, now = () => 0 }) {
  const all = new Set(), own = [];
  function hold(p, why = '') {
    if (p.folk) return p.folk; const kind = kindOf(p), was = p.live, m = was && !was.held ? was : createMotion({ h: p.h, wide: p.wide, seed: (p.r || 0.5) * 6, build: bodyOf(p), walk: p.way }); if (!was) m.phase = p.ph || 0; let seen = -9, buf = null, mix = 0, clock = 0, arm = '', armT = 0;
    const H = { p, kind, why, m, T: null, goal: null, at: null, eyes: null, mode: '', k: 1, a: 0, s: 1, box: null, t: 0, base: p.style || 'walk', idle: p.move, get arm() { return arm; }, get clock() { return clock; }, get down() { return !!H.T; },
      /** An attitude by name (poses.js, or one of the crowd's own motions); it goes away after some seconds, or with ''. */
      pose(name = '', secs = 0, o) { if (name !== arm || o?.again) clock = 0; arm = name; armT = secs; H.k = o?.k ?? 1; H.a = o?.a ?? 0; H.s = o?.s ?? 1; H.rate = o?.rate ?? 1; return H; },
      /** Goes there. o: run, near (metres), v (speed), face (angle at the end), late (gives up after so many seconds), of (goes after somebody and stays with him; once: until he is there), sure (the way is known to be free: he keeps to it). */
      go(x, y, o = {}) { H.goal?.done?.(false); return new Promise((done) => { H.goal = { x, y, near: 0.3, late: 14, ...o, done }; }); },
      stop() { const g = H.goal; H.goal = null; g?.done?.(false); return H; }, face(to) { H.at = to; return H; }, look(to) { H.eyes = to; return H; },
      /** Knocked off the feet. push: see tumble.js; box: the car that did it; stay: seconds on the ground; next: a list of UP to go through afterwards ('sit', 'kerb' stay there). */
      fall(push = {}, o = {}) { H.stop(); p.open = 0; if (H.T) { if (H.T.state === 'fall' || H.T.state === 'lie') return H; } buf ||= new Float32Array(ROW); if (!H.T) row(buf); const T = (H.T ||= createTumble({ h: p.h, build: bodyOf(p) })); H.sat = ''; H.rising = false; T.go(buf, 0, p, { vx: cos(p.heading) * (p.speed || 0), vy: sin(p.heading) * (p.speed || 0), ...push }); T.stay = o.stay ?? 1.2; T.next = o.next || null; H.box = o.box || null; H.then = o.then || null; p.speed = 0; p.pitch = p.roll = 0; return H; },
      /** Down on purpose: 'sit', 'kerb' or 'duck'; up() brings him back on his feet. */
      down_(name) { H.stop(); if (H.T) return H; buf ||= new Float32Array(ROW); row(buf); H.T = createTumble({ h: p.h, build: bodyOf(p) }); H.T.begin(buf, 0, p, name); H.sat = name; return H; }, up() { if (H.T?.state === 'hold') { H.T.play(H.sat === 'duck' ? 'unduck' : 'rise'); H.rising = false; H.sat = ''; } else if (H.T) H.rising = true; return H; },
      free() { if (!all.has(H)) return; all.delete(H); H.stop(); Object.defineProperty(p, 'live', { value: m, writable: true, configurable: true, enumerable: true }); p.folk = null; p.pitch = p.roll = 0; if (kind === 'cast') p.held = false; else if (kind === 'walk') { p.v = p.speed; p.vo = 0; p.hit = p.mad = 0; p.stuck = 0; p.dir = p.heading; if (T_(p.base0)) p.style = p.base0; } else if (kind === 'scene') { p.move = p.busy || 'stand'; if (hypot(p.x - p.hx0, p.y - p.hy0) < 0.4) { p.ox = p.hx0; p.oy = p.hy0; } else p.need = 99; } },
      get buf() { return buf; },
    }, T_ = (s) => typeof s === 'string';
    /** The pose he has at this moment, as a row of bones. */
    const s0 = {}, row = (out) => { set(s0); s0.look = 0; m.update(1e-3, s0, out, 0); }, set = (s) => { const W = ground(p); s.x = p.x; s.y = p.y; s.z = p.z; s.heading = p.heading; s.speed = p.speed || 0; s.mode = H.mode; s.seat = H.seated; s.style = arm || p.act || p.move; s.ground = W?.height || null; return s; };
    const eyes = (s) => { const o = H.eyes; s.look = 0; s.pitch = 0; if (!o) return; const a = typeof o === 'number' ? o : atan2(o.y - p.y, o.x - p.x), e = wrap(a - p.heading); if (abs(e) < 1.75) { s.look = clamp(e, -1.2, 1.2); if (typeof o === 'object') s.pitch = clamp(((o.z || 0) + (o.tall ?? 1.6) - p.z - 1.6 * p.h) / max(1, hypot(o.x - p.x, o.y - p.y)), -0.5, 0.5); } };
    H.seated = /^sit/.test(p.move); const carries = () => (p.style === 'umbrella' && p.open > 0.3 ? 1 : 0), live = { held: true, s: {}, get phase() { return m.phase; }, set phase(v) { m.phase = v; }, reset() { m.reset(); }, update(dt, s, out, at) {
      const t = now(); if (H.T) { out.set(buf, at); seen = t; return; } s.style = arm && !(carries() && /^(talk|listen|shrug|folded|akimbo)$/.test(arm)) ? arm : carries() ? (p.speed > 0.2 ? 'umbrella' : 'shelter') : s.style; s.mode = H.mode; s.seat = H.seated; if (H.eyes) eyes(s); if (t - seen > 0.4 && seen > 0) m.reset(); seen = t; who.t = clock; who.k = H.k; who.a = H.a; who.s = H.s; const r = out.subarray(at, at + ROW); m.update(dt, s, r, 0); if (mix > 0) { const k = mix * mix * (3 - 2 * mix); for (let i = 0; i < R.N * 12; i++) r[i] += (buf[i] - r[i]) * k; } } };
    Object.defineProperty(p, 'live', { configurable: true, enumerable: true, get: () => live, set() {} }); p.folk = H; all.add(H); if (kind === 'walk') p.base0 = p.style; if (kind === 'scene') { p.hx0 = p.ox; p.hy0 = p.oy; } if (kind === 'cast') { p.held = true; p.goal?.done?.(false); p.goal = null; }
    H.step = (dt) => {
      H.t += dt; clock += dt * (H.rate || 1); if (armT > 0 && (armT -= dt) <= 0) { arm = ''; } if (mix > 0) mix = max(0, mix - dt / 0.38); const W = ground(p); p.d = hypot(p.x - me.x, p.y - me.y); if (kind !== 'own' || !H.going) p.leave = !!H.going; p.stuck = 0; p.hit = 0;
      if (H.T) {
        const T = H.T; H.box && (T.box = H.box); T.update(dt, { height: W?.height, collide: W?.collide, box: T.t < 1.4 ? H.box : null }, buf, 0); p.x = T.x; p.y = T.y; p.z = T.z; p.heading = T.heading; p.speed = 0; p.move = 'stand'; const lying = T.state === 'fall' ? min(1, T.t * 2.4) : T.state === 'lie' ? 1 : T.state === 'rise' ? max(0, 1 - T.at * 0.45) : 0.35; p.pitch = p.eye > (low ? 9 : 15) ? (T.onBack ? 1 : -1) * 1.45 * lying : 0;
        if (H.rising && T.state === 'hold') H.up(); if (T.state === 'done') { H.T = null; H.rising = false; p.pitch = 0; mix = 1; m.reset(); m.update(1e-3, set(s0), new Float32Array(ROW), 0); const f = H.then; H.then = null; f?.(H); }
      } else {
        const g = H.goal; let want = 0; if (g) { const of = g.of || g, dx = of.x - p.x, dy = of.y - p.y, d = hypot(dx, dy); g.late -= dt; if (d <= g.near || g.late < 0) { if (g.of && g.late > 0 && !g.once) { want = 0; H.turn(atan2(dy, dx), dt, 4); } else { H.goal = null; if (g.face != null) H.at = g.face; g.done?.(d <= g.near + 0.3); } } else {
          if (g.bend && (g.hold -= dt) <= 0) g.bend = 0; const a = atan2(dy, dx) + (g.bend || 0), e = wrap(a - p.heading); H.turn(a, dt, g.run ? 8 : 5); want = (g.v || (g.run ? 4 : 1.35)) * max(0.12, cos(e)); if (!g.run && d < 1) want = min(want, 0.45 + d); } }
        else if (H.at != null) { const a = typeof H.at === 'number' ? H.at : atan2(H.at.y - p.y, H.at.x - p.x), e = wrap(a - p.heading); if (abs(e) > (H.turning ? 0.05 : typeof H.at === 'number' ? 0.05 : 0.5)) { H.turning = true; H.turn(a, dt, 4.2); } else H.turning = false; }
        p.speed += (want - p.speed) * min(1, dt * (want > p.speed ? 5 : 9)); if (p.speed < 0.04 && !want) p.speed = 0; if (p.speed > 0) { q[0] = p.x + cos(p.heading) * p.speed * dt; q[1] = p.y + sin(p.heading) * p.speed * dt; const wx = q[0], wy = q[1]; if (!H.ghost) W?.collide?.(q, 0.24); const off = hypot(q[0] - wx, q[1] - wy); if (g && !g.sure && off > p.speed * dt * 0.5 && !g.bend) { g.side = -(g.side || ((p.r || 0) < 0.5 ? 1 : -1)); g.bend = g.side * 1.15; g.hold = 0.8; } p.x = q[0]; p.y = q[1]; }
        if (H.nudge) { const n = H.nudge, k = Math.exp(-dt * 5); q[0] = p.x + n[0] * dt; q[1] = p.y + n[1] * dt; W?.collide?.(q, 0.24); p.x = q[0]; p.y = q[1]; n[0] *= k; n[1] *= k; if (abs(n[0]) + abs(n[1]) < 0.05) H.nudge = null; }
        const h = W?.height?.(p.x, p.y, p.z + 0.1); if (Number.isFinite(h)) p.z += (h - p.z) * min(1, dt * 14); const walking = p.speed > 0.2; p.move = walking ? (p.speed > 2.2 ? 'run' : PHONED[arm] ? 'text' : p.with?.kind === 'dog' ? 'leash' : p.with ? 'push' : 'walk') : H.seated ? H.idle : PHONED[arm] ? 'read' : FAR[arm] || (arm && arm in SAME ? arm : 'stand');
      }
      if (kind === 'scene') { p.ox = p.x; p.oy = p.y; } if (kind === 'walk') { p.v = p.speed; p.vx = p.vy = 0; p.dir = p.heading; p.halt = p.speed < 0.2; }
    };
    H.turn = (a, dt, r) => { p.heading = wrap(p.heading + clamp(wrap(a - p.heading), -r * dt, r * dt)); };
    return H;
  }
  const SAME = { talk: 1, listen: 1, read: 1, stand: 1, cold: 1, work: 1, hold: 1 };
  return {
    all, own, hold,
    /** After people.update, before the crowd is drawn. */
    update(dt) { dt = min(dt, 0.1); for (const H of all) { const p = H.p; if (p.dead || (H.kind === 'scene' && p.on === false) || (H.kind === 'rider' && p.state === 'gone')) { all.delete(H); H.stop(); p.folk = null; H.lost?.(); continue; } H.step(dt); } let n = 0; for (const p of own) { p.d = hypot(p.x - me.x, p.y - me.y); if (p.dead || (p.leave && p.gone >= 1)) { p.dead = true; continue; } own[n++] = p; } own.length = n; },
    clear() { for (const H of [...all]) { H.T = null; H.free(); } for (const p of own) p.dead = true; own.length = 0; },
  };
}
/** The same for the player: people.own.move is this as long as he is on the ground, holds a hand to his ribs, or raises his fists. */
export function createSelf({ me, own, ground, health }) {
  const orig = own.move, buf = new Float32Array(ROW), H = { T: null, arm: '', t: 0, k: 1, a: 0, s: 1, armT: 0, eyes: null }; let last = null, mix = 0;
  const move = Object.create(null, { build: { get: () => orig.build, set(v) { orig.build = v; } }, walk: { get: () => orig.walk, set(v) { orig.walk = v; } }, h: { get: () => orig.h, set(v) { orig.h = v; } }, phase: { get: () => orig.phase, set(v) { orig.phase = v; } }, feet: { get: () => orig.feet }, hand: { get: () => orig.hand } });
  move.reset = () => orig.reset(); move.update = (dt, s, out, at = 0) => {
    last = s; H.t += dt * (H.rate || 1); if (H.armT > 0 && (H.armT -= dt) <= 0) H.arm = ''; if (H.T && (s.seat || hypot(H.T.x - me.x, H.T.y - me.y) > 4)) H.stop(); /* he has been somewhere else since: a fall that was never finished would fetch him back to where he lay */ if (H.T) { const T = H.T, W = ground(); T.update(dt, { height: W?.height, collide: W?.collide, box: T.t < 1.4 ? H.box : null }, buf, 0); me.x = T.x; me.y = T.y; me.z = T.z; me.heading = T.heading; me.vx = me.vy = me.vz = me.speed = 0; out.set(buf, at); if (T.state === 'done') { H.T = null; mix = 1; orig.reset(); const f = H.then; H.then = null; f?.(); } return; }
    const hp = health(), limp = hp < 34 && !s.style && !s.seat; const was = s.style, look = s.look; if (H.arm && !s.seat) { s.style = H.arm; s.busy = false; } else if (limp) s.style = 'hurt'; if (H.eyes && !s.first) { const e = wrap(atan2(H.eyes.y - me.y, H.eyes.x - me.x) - me.heading); if (abs(e) < 1.6) s.look = clamp(e, -1, 1); } who.t = H.t; who.k = H.k; who.a = H.a; who.s = H.s; const r = out.subarray(at, at + ROW); orig.update(dt, s, r, 0); s.style = was; s.look = look; if (mix > 0) { mix = max(0, mix - dt / 0.38); const k = mix * mix * (3 - 2 * mix); for (let i = 0; i < R.N * 12; i++) r[i] += (buf[i] - r[i]) * k; }
  }; own.move = move;
  return Object.assign(H, {
    pose(name = '', secs = 0, o) { if (name !== H.arm || o?.again) H.t = 0; H.arm = name; H.armT = secs; H.k = o?.k ?? 1; H.a = o?.a ?? 0; H.s = o?.s ?? 1; H.rate = o?.rate ?? 1; },
    fall(push, o = {}) { if (H.T && (H.T.state === 'fall' || H.T.state === 'lie')) return false; if (!H.T) { const s = { ...(last || {}), x: me.x, y: me.y, z: me.z, heading: me.heading, speed: me.speed, mode: '', seat: null, style: '', ground: ground()?.height, slide: null }; orig.update(1e-3, s, buf, 0); H.T = createTumble({ h: own.h || 1, build: orig.build }); } H.T.go(buf, 0, me, { vx: me.vx || 0, vy: me.vy || 0, ...push }); H.T.stay = o.stay ?? 0.9; H.T.next = o.next || null; H.box = o.box || null; H.then = o.then || null; return true; },
    stop() { H.T = null; H.then = null; H.arm = ''; H.eyes = null; mix = 0; orig.reset(); },
  });
}
