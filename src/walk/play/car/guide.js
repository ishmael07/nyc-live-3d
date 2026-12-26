// The way by car to a goal: the coloured line on the small map and on the phone, what the next turn is and how long it takes. It finds a new way by itself when one takes another street. Bikes use it too when a job sends them.
import { Track } from './bot.js';
import { Follow, Clock, here, say, lanesFor, changed, chosen } from '../../nav/follow.js';
import { miles } from '../../nav/format.js';
import { hourOf } from '../../nav/eta.js';
const { max, hypot, abs, cos } = Math, NEAR = 26;
export function createGuide({ way, at, emit = () => {}, color = '#b07cff' }) {
  let G = null, tick = 0, no = 0, drawn = { T: null, i: -1, had: false, list: [] }; const mem = () => here.mem, ms = () => (here.app?.live?.now?.() ?? Date.now() / 1000) * 1000, by = (p) => (/^(bike|scooter)$/.test(p.kind) ? 'bike' : 'car'), habit = (g) => (g.by === 'bike' ? 'bike' : g.to.quiet ? 'cab' : 'car'), call = (to) => (!to.name || to.name === 'Dropped pin' ? 'your pin' : to.name);
  const api = {
    /** What the screen shows: see Follow.tells in nav/follow.js, with eta, min, arrive, note, lanes; or null. */ now: null, version: 0,
    get to() { return G?.to || null; }, get track() { return G?.track || null; }, get left() { return G?.track ? max(0, G.track.len - G.s) : G ? hypot(at().x - G.to.x, at().y - G.to.y) : 0; },
    /** The way with the place on it, for the list of turns on the phone. */ get follow() { return G?.f || null; },
    /** to: { x, y, name, r: how near is near enough } or null. */
    /** w: a way that has been found already. */
    async set(to, w = null) {
      const n = ++no; api.version++; api.now = null; here.guide = api; if (to) here.bye = null; if (!to) { G = null; return true; } const p = at(); G = { to, track: null, s: 0, off: 0, back: 0, late: 0, busy: true, w: null, by: by(p), clock: null, f: null, note: null }; const g = G; w ||= g.by === 'car' ? chosen(to, [p.x, p.y]) : null;
      if (w) { take(g, w); g.busy = false; } else await find(g); return n === no && !!g.track;
    },
    paths() { if (!G?.track) return []; const T = G.track, i = T.seg(G.s), had = G.s > 5; if (drawn.T === T && drawn.i === i && drawn.had === had) return drawn.list; const o = []; drawn = { T, i, had, list: o }; if (G.s > 5) o.push({ pts: T.pts.slice(0, (i + 1) * 2), color: '#7d8693', done: true, car: true }); o.push({ pts: T.pts.slice((i + 1) * 2), color, lead: true, car: true }); return o; },
    update(dt) {
      if (!G || (tick -= dt) > 0) return; const step = 0.2 - tick; tick = 0.2; const p = at(), d = hypot(p.x - G.to.x, p.y - G.to.y), T = G.track, v = abs(p.v || 0); const r = G.to.r || NEAR; if (d < r && !(T ? T.len - G.s > r * 3 && abs(p.z || 0) > 2.5 !== !!G.w.up : G.busy && abs(p.z || 0) > 2.5)) return there(p); // over it on a bridge or under it in a tunnel is not there yet
      if (!T) { api.now = { icon: 'flag', big: miles(d), small: call(G.to), name: call(G.to), plain: true, d }; if (!G.busy && (G.late += step) > 8) { G.late = 0; find(G); } return; }
      let n = T.near(p.x, p.y); if (n.d > 60) { const q = T.near(p.x, p.y, true); if (q.d < 20) n = q; } const lane = T.wide?.[T.i] || 4;
      if (n.d > max(18, lane + 9)) { G.off += step; if (G.off > (n.d > 45 ? 0.4 : 0.9) && !G.busy) { G.off = 0; find(G); } } else { const was = G.s; G.off = 0; if (n.s > 20) G.met = true; G.s = n.s; const h = T.pos(n.s)[2]; G.back = p.h != null && v > 2.5 && cos(p.h - h) < -0.5 && n.s <= was + 0.1 ? G.back + step : 0; if (G.back > 2.5 && !G.busy) { G.back = 0; find(G); } }
      if (T.len - G.s < 6 && d < 90) return there(p); // the street ends beside it
      if (T.len - G.s < 6 && (G.w.gap || 0) > 60) { const to = G.to; G = null; api.version++; api.now = null; last({ icon: 'flag', big: 'End of the way', small: `${miles(d)} from here on foot`, done: true, d: 0, left: 0 }, 8); if (!to.quiet) say('This is as close as the streets go.'); return; }
      const f = G.f; f.set(G.s, T.i, n.d); G.clock.learn(f.planned(), step, v); const g = f.tells(call(G.to), v), c = G.clock.out(f.rest(0, G.clock.k), step, ms() / 1000); g.eta = c.left; g.min = c.min; g.arrive = c.at; g.mode = G.by;
      if (g.stage && g.stage !== 'now' || g.stage === 'now' && G.lanes) { const s = f.step, key = `${s.at}`; if (G.laneKey !== key || (!G.lanes && (G.laneT = (G.laneT || 0) + step) > 1)) { G.laneKey = key; G.laneT = 0; const q = T.pos(max(G.s, s.at - 22)); G.lanes = G.by === 'car' ? lanesFor(s, q[0], q[1], q[2]) : null; } if (g.d < 420) g.lanes = G.lanes; } else G.lanes = null;
      if (G.note && (G.note.t -= step) > 0) g.note = G.note.text; if (!G.to.quiet) { const t = f.words(v); if (t) say(t); } api.now = g;
    },
  };
  function there(p) {
    const to = G.to, side = G.w?.steps[G.w.steps.length - 1].side || (p.h != null ? (cos(p.h) * (to.y - p.y) - Math.sin(p.h) * (to.x - p.x) > 0 ? 'left' : 'right') : ''), far = hypot(p.x - to.x, p.y - to.y) > 7; keep(G); G = null; api.version++; api.now = null; if (to.quiet) return;
    if (to.name) { last({ icon: 'flag', big: 'You have arrived', small: to.name, deed: far && side ? `On your ${side}` : '', side: far ? side : '', done: true, d: 0, left: 0, eta: 0 }); say(`You have arrived.${far && side ? ` ${call(to) === 'your pin' ? 'Your pin' : to.name} is on your ${side}.` : ''}`); } emit('there', { to });
  }
  /** The last words stay on the screen for a moment, after the goal itself is gone. */
  function last(n, t = 6) { here.bye = { ...n, until: Date.now() + t * 1000 }; }
  /** What this drive has taught about the time things take stays for the next one. */
  function keep(g) { const m = mem(); if (m && g.clock && g.s > 600) { m.k[habit(g)] = g.clock.k; m.save(); } }
  function take(g, w) { const name = g.f?.caller, first = !g.w; g.w = w; g.track = new Track(w); g.s = 0; g.f = new Follow(w, g.by, call(g.to)); if (name) { g.f.caller.key = name.key; g.f.caller.done = name.done; } g.clock ||= new Clock(habit(g), mem()?.k[habit(g)] ?? 0.75); const d = g.clock.fresh(g.f.rest(0, g.clock.k)); if (!first && g.met) /* still on the way to the first street: nothing has changed for the driver */ g.note = { text: changed(d), t: 6 }; g.laneKey = null; g.lanes = null; api.version++; }
  async function find(g) { g.busy = true; const p = at(); g.by = by(p); try { const w = await way([p.x, p.y], [g.to.x, g.to.y], { h: (p.v || 0) > 2 || g.track ? p.h : null, z: p.z ?? null, when: g.by === 'car' ? hourOf(ms()) : null, bike: g.by === 'bike' }); if (g === G && w) take(g, w); } catch { /* no map: the arrow to the goal stays */ } g.busy = false; }
  return api;
}
