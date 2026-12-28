// The law in the real streets without a browser: a small stand-in for the game around it, a player who walks, runs or drives as a test tells him, and whatever the screen would have shown.
import { city } from './street.mjs';
import { real } from '../lib/steady.mjs';
const { createStore } = await import('../../src/walk/play/store.js'), { createCast } = await import('../../src/walk/play/cast.js'), { createLaw } = await import('../../src/walk/play/law.js');
export async function town(lng, lat, { low = false, seed = 7, hour = 14, yaw = 0, warm = 4, dropAt = null } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), W = await city(lng, lat, { quality: low ? 'low' : 'high', yaw }), { me, streets, traffic } = W; W.clock(hour); W.run(warm); Object.assign(me, { mode: 'idle', grounded: true, vx: 0, vy: 0 });
  const L = new Map(), log = { notes: [], says: [], stars: [], cards: [], moves: [], asked: [], events: [] }, filter = { style: {} }, group = { add() {} }, T = { W, me, log, rnd, answer: () => null, keys: new Set() };
  const emit = (n, d = {}) => { log.events.push([n, d]); for (const f of L.get(n) || []) f(d); }, store = createStore({ emit, box: null }), marks = new Map();
  const people = { make: (seed2, look) => ({ look: 0, set: 0, h: 1, wide: 1, ph: rnd(), r: seed2 ?? rnd(), move: 'stand', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, style: 'walk', duty: look?.duty }), others: [], walkers: W.walkers, scenes: W.scenes };
  const ui = { note: (t, o = {}) => log.notes.push([t, o.title]), say: (who, t) => log.says.push([who, t]), goal(t, o) { ui.goalNow = t ? { text: t, ...o } : null; }, goalNow: null, card: (...a) => log.cards.push(a), stars: (n, f) => log.stars.push([n, f]), ask: async (o) => { log.asked.push(o); return T.answer(o); }, close() {}, icon: () => '', pads() {} };
  const walk = { streets, traffic, people, ins: { state: null }, inside: false, solids: null, view: {}, drop: async (p) => (dropAt === false ? null : { x: p.x, y: p.y, heading: 0 }) };
  const play = { app: { map: { getCanvas: () => filter }, toast() {} }, walk, me, low, group, store, marks, ui, ctl: { st: {} }, vehicle: null, world: null, busy: false, on: (n, f) => { if (!L.has(n)) L.set(n, new Set()); L.get(n).add(f); }, emit, sound(n) { (log.sounds ||= []).push(n); }, mark(id, m) { if (m) marks.set(id, m); else marks.delete(id); }, async move(to) { log.moves.push(to); me.x = to.x; me.y = to.y; law.reset(); play.cast.clear(); }, drive: null };
  play.cast = createCast({ people, streets, me, ui }); const law = createLaw(play, rnd); Object.assign(T, { play, law, store, ui, marks, filter, fps: 30, ms: 0, worst: 0, frames: 0 });
  /** One frame. steer(dt) may move the player before the game looks at him. */
  T.step = (dt = 1 / 60, steer = null) => { const inp = { x: 0, y: 0 }, jump = T.keys.delete('jump'); steer?.(dt); law.move(inp, dt, jump); W.step(dt); play.now = W.now; const ctx = { dt, now: W.now, t: W.now / 1000, player: me, env: W.env, camera: { position: { x: me.x, y: me.y, z: 1.7 }, up: { x: 0, y: 0, z: 1 }, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, t0 = real(); play.cast.update(dt); law.update(dt, walk.inside, ctx); const ms = real() - t0; T.ms += ms; T.worst = Math.max(T.worst, ms); T.frames++; };
  T.run = async (sec, steer = null, stop = null) => { for (let i = 0; i < sec * T.fps; i++) { T.step(1 / T.fps, steer); if (i % 12 === 0) { streets.update(me.x, me.y); await new Promise((r) => setTimeout(r, 0)); } if (stop?.()) return i / T.fps; } return sec; };
  /** On foot with this speed in this direction, along walls instead of through them. */
  T.go = (h, v) => (dt) => { const k = law.move({ x: 1, y: 1 }, 0, false) ? 0 : 1, q = [me.x + Math.cos(h) * v * dt * k, me.y + Math.sin(h) * v * dt * k]; streets.collide(q, 0.3); me.speed = Math.hypot(q[0] - me.x, q[1] - me.y) / dt; me.x = q[0]; me.y = q[1]; me.heading = me.yaw = h; };
  /** Onto a sidewalk where people are. */
  T.stand = () => { const w = W.walkers.list.filter((q) => streets.kerb(q.x, q.y) > 1).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]; if (w) { me.x = w.x + 0.8; me.y = w.y; me.z = streets.height(me.x, me.y); } return !!w; }; T.stand();
  return T;
}
