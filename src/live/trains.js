// Turns stop-by-stop predictions into continuously moving trains.
import { Path, isFast } from './network.js';
import { travel } from './motion.js';
const DWELL = 22; // seconds, when the feed gives one time per stop

// distance fraction for a run with smooth start and stop
export function runCurve(u, T) {
  if (u <= 0) return 0; if (u >= 1) return 1;
  const a = Math.min(0.42, 22 / Math.max(30, T)), v = 1 / (1 - a);
  if (u < a) return (v * u * u) / (2 * a);
  if (u > 1 - a) return 1 - (v * (1 - u) * (1 - u)) / (2 * a);
  return v * (u - a / 2);
}

export class Train {
  constructor(net, id) { this.net = net; this.id = id; this.err = 0; this.dist = null; this.pos = [0, 0, 0]; this.ahead = [0, 0, 0]; }
  // u: { route, dir:'N'|'S', stops:[{id,arr,dep,track}], cur:{stop,status,ts}|null, assigned, source, trainId, ts }
  update(u, now) {
    const old = this.path ? { path: this.path, dist: this.dist } : null;
    Object.assign(this, u);
    const up = u.stops.map((s) => s.id);
    const fast = {}; for (const q of u.stops) { const f = isFast(this.net, q.id, q.track); if (f !== undefined) fast[q.id] = f; }
    const key = up.map((id) => id + (fast[id] === undefined ? '' : fast[id] ? '+' : '-')).join();
    if (key !== this.key) {
      // stops this train was already seen serving beat the inferred ones
      let prev = [];
      if (this.path && this.route === u.route) {
        const i = this.path.ids.indexOf(up[0]);
        if (i > 0) prev = this.path.ids.slice(Math.max(0, i - 3), i);
      }
      if (!prev.length) prev = this.net.before(u.route, u.dir, up);
      this.path = new Path(this.net, [...prev, ...up], u.dir, { ...this.path?.fast, ...fast }); // the track it came in on still counts after the feed has dropped that stop
      this.first = this.path.ids.indexOf(up[0]);
      this.key = key;
    }
    // time marks per path stop: [arrive, depart]
    const P = this.path, f = this.first, n = P.ids.length;
    const T = (this.times = new Array(n));
    for (let i = f; i < n; i++) {
      const s = u.stops[i - f]; let a = s.arr || s.dep, d = s.dep || s.arr;
      if (d - a < 5) d = i === n - 1 ? a : a + Math.min(DWELL, (u.stops[i - f + 1]?.arr - a) * 0.35 || DWELL);
      T[i] = [a, d];
    }
    for (let i = f - 1; i >= 0; i--) { const t = T[i + 1][0] - Math.max(25, P.hopRt[i] ?? 90); T[i] = [t - DWELL, t]; }
    this.origin = f === 0;
    // What the train itself reports. "Stopped" is also what the feed says after it has left, until the next report,
    // so the departure is worked back from the next predicted arrival and never earlier than a short stop.
    const c = u.cur, run = (i) => (P.at[i + 1] - P.at[i]) / 19 + 14, now0 = u.source === 'live' ? now : -Infinity; let k = f;
    if (c && c.stop) {
      const i = P.ids.indexOf(c.stop);
      if (i >= 0 && c.status === 1 && i <= f) {
        k = i; const nx = i < f ? f : f + 1, arr = c.ts && c.ts < now + 30 ? c.ts : T[i][0]; let dep = arr + DWELL;
        if (nx < n) { let r = 0, m = 14; for (let j = i; j < nx; j++) { r += P.hopRt[j] ?? 90; m += (P.at[j + 1] - P.at[j]) / 19; } dep = Math.max(dep, T[nx][0] - Math.max(r * 0.9, m)); }
        if (i === f && u.stops[0].dep) dep = Math.max(dep, u.stops[0].dep);
        T[i] = [Math.min(arr, dep), dep];
        for (let j = i + 1; j < f; j++) { const t = dep + ((T[f][0] - dep) * (P.at[j] - P.at[i])) / (P.at[f] - P.at[i] || 1); T[j] = [t, t]; } // passed without stopping
      } else if (i === f && T[f][0] < now0 + 4) { const w = now0 + 4 - T[f][0]; T[f] = [T[f][0] + w, Math.max(T[f][1], T[f][0] + w + DWELL)]; } // still on its way: late
    }
    // no stretch faster than a real train can run it
    for (let i = k; i < n - 1; i++) { const need = T[i][1] + (T[i + 1][0] === T[i + 1][1] && i + 1 < f ? run(i) - 14 : run(i)), w = need - T[i + 1][0]; if (w > 0) { const dw = T[i + 1][1] - T[i + 1][0]; T[i + 1] = [need, Math.max(T[i + 1][1], need + Math.min(dw, DWELL))]; } }
    if (old && old.dist != null) {
      // keep the drawn train where it was, then let the correction fade
      const j = P.ids.findIndex((x) => old.path.ids.includes(x));
      if (j >= 0) {
        const was = old.dist - old.path.at[old.path.ids.indexOf(P.ids[j])] + P.at[j];
        for (let i = 0; i < n - 1; i++) { const w = now - (was - P.at[i]) / 15 - 3; if (P.at[i] < was - 5 && T[i][1] > w) T[i] = [Math.min(T[i][0], w - DWELL), w]; } // what lies behind it, it has left, whatever the feed counts back to
        const e = was - this.target(now);
        const seen = this._t != null && Math.abs(now - this._t) < 1.5, far = Math.abs(e) > (seen ? 6000 : 1200); this.err = far ? 0 : e; this.dist = far ? null : was; if (!far) this.late(now); this.err = far ? 0 : was - this.target(now); // under somebody's eyes it makes up for the way, or waits; it does not jump
      } else { this.err = 0; this.dist = null; }
    }
  }
  // It has not been at its next stop yet, but its times say it has left there: the stop comes later, it is not passed by
  late(now) {
    const { at } = this.path, T = this.times, n = at.length; let k = 0; while (k < n && at[k] < this.dist + 2) k++; if (k >= n || k < this.first) return; // before the first stop of the feed it is told to run through
    const w = now + (at[k] - this.dist) / 19 + 6 - T[k][0]; if (w > 0 && T[k][1] < now + 8) this.shift(k, w, false);
  }
  // Everything from stop k on moves back by w seconds; run: with the departure from the stop before it
  shift(k, w, run) { const T = this.times; if (run && k > 0) T[k - 1] = [T[k - 1][0], T[k - 1][1] + w]; for (let i = k; i < T.length; i++) T[i] = [T[i][0] + w, T[i][1] + w]; }
  // As far as it may go for the train before it (apart.js), and w seconds of waiting there
  cap() { const L = this.lead; return !L || L.o.path !== L.op || L.p !== this.path ? Infinity : this.path.at[L.i] - L.op.at[L.j] + (L.o.dist ?? L.o._at) - L.gap; }
  hold(w) { const { at } = this.path; let k = 0; while (k < at.length - 1 && at[k] < this.dist - 1.5) k++; if (Math.abs(at[k] - this.dist) <= 1.5) { this.times[k] = [this.times[k][0], this.times[k][1] + w]; k++; this.shift(k, w, false); } else this.shift(k, w, true); }
  target(t) {
    const P = this.path, T = this.times, n = T.length;
    if (t <= T[0][1]) return P.at[0];
    for (let i = 0; i < n - 1; i++) {
      if (t < T[i][1]) return P.at[i];
      if (t < T[i + 1][0]) {
        const span = T[i + 1][0] - T[i][1];
        return P.at[i] + travel(P, i, t - T[i][1], span);
      }
    }
    return P.at[n - 1];
  }
  // The drawn train chases its timetable the way a real one would: it speeds up and brakes within what the motors and brakes can do,
  // so a new prediction changes its speed gently instead of making it jump. One that nobody has looked at for more than a second is simply put where it belongs.
  step(t) {
    const gap = this._t == null ? 0 : t - this._t, dt = Math.max(0, Math.min(1.2, gap)); if (!gap && this.dist != null) return this.pos; this._t = t;
    // Ahead of its times it lets them come nearer, slowly. Behind them it runs on at the speed of a real train until it has them again: it does not creep up to the platform.
    const way = Math.max(0, (this.target(t + 0.2) - this.target(t - 0.2)) / 0.4), g60 = Math.max(0, Math.min(60, gap)), up = this.err < 0 ? Math.max(-this.err / 14, Math.max(1, Math.min(11, 20 - way))) : -this.err / 14; this.err = this.err < 0 ? Math.min(0, this.err + up * g60) : this.err * Math.exp(-g60 / 14);
    if (this.dist != null && gap < 1.2 && this.err < -4 && (this._l = (this._l || 0) + dt) > 0.5) { this._l = 0; const n = this.times[this.times.length - 1][1]; this.late(t); if (this.times[this.times.length - 1][1] !== n) this.err = Math.min(0, this.dist - this.target(t)); } // it does not leave a stop that it has not reached
    // One that comes early stands at the platform, not behind it.
    let d = this.target(t) + this.err, early = false; const cap0 = this.cap(); if (this.err > 0 && this.dist != null) { const T = this.times, { at } = this.path; let k = 0; while (k < at.length - 1 && (T[k][1] <= t || T[k][1] - T[k][0] < 3)) k++; const room = at[k] - this.dist, soon = T[k][0] - t; if (room > -1 && room < 240 && soon > 0 && soon < 75) { const q = Math.min(at[k], this.dist + 3.5 * Math.min(10, Math.sqrt(1.6 * Math.max(0, room)) + 0.3), cap0); if (q > d) { d = q; early = true; } }
      if (room > -1 && d > at[k]) { d = at[k]; early = true; } if (Math.abs(room) < 0.6 && soon > 0 && soon < 75 && this.speed < 0.1) { T[k][0] = t; this.err = 0; } } const cap = this.cap(), held = d > cap; if (held) { if (this.dist != null && gap < 1.2) this.hold(d > cap + 5 ? dt * 3 : dt); else { this.dist = this.dist == null ? Math.min(d, Math.max(cap, this.path.at[0])) : this.dist; for (let i = 0; i < 90 && this.target(t) > cap && this.target(t) > this.path.at[0]; i++) this.hold(5); this.err = 0; } d = Math.max(this.path.at[0], Math.min(d, cap)); } const want = early ? 0 : Math.max(0, Math.min(27, way + (this.err < 0 ? up : -this.err / 14)));
    if (this.dist != null && gap < 1.2 && Math.abs(d - this.dist) < 6500) {
      const e = d - this.dist, v = this.speed || 0; let to = Math.max(0, Math.min(27, want + e / 3.5)); if (want < 0.05 && e > 0) to = Math.max(to, Math.min(9, Math.sqrt(1.6 * e))); /* the last metres to where it stands: one steady braking */ // catching up, never faster than about 60 mph
      if (cap < Infinity) to = Math.min(to, Math.sqrt(2.2 * Math.max(0, cap - this.dist))); // the red signal behind the train before it
      const at = this.path.at; let k = this._k || 0; if (k >= at.length || at[k] < this.dist - 1 || (k && at[k - 1] > this.dist)) { k = 0; while (k < at.length - 1 && at[k] < this.dist - 1) k++; this._k = k; } const room = at[k] - this.dist; if (room >= 0 && d <= at[k] + 0.5) to = Math.min(to, Math.sqrt(3 * room) + 0.02); // brakes for the platform it has not been cleared to leave
      let nx = v + Math.max(-2.6 * dt, Math.min(1.35 * dt, to - v)); if (nx < 0.02 && want < 0.05) nx = 0; if (e > 0 && want < 0.05) nx = Math.min(nx, Math.sqrt(2 * 1.5 * e) + 0.02); // settles exactly at the stopping point
      this.speed = nx; d = this.dist + nx * dt; // ahead of its times it waits where it is: trains do not back up
    } else this.speed = want;
    this.dist = d; if (early) this.err = Math.max(0, d - this.target(t));
    this.path.point(d, this.pos); this.path.point(d + 12, this.ahead);
    this.heading = Math.atan2(this.ahead[1] - this.pos[1], this.ahead[0] - this.pos[0]);
    return this.pos;
  }
  // still waiting for its trip to begin, somewhere out of sight
  asleep(t) { if (this.dist != null && this.dist <= this.path.at[0] + 1 && this.cap() < this.path.at[0] - 5) return true; /* the platform is still taken */ return this.dist != null && this.dist <= this.path.at[0] + 1 && this.times[0][1] - t > (this.origin ? 240 : 30); }
  // index of the next stop on the path (or the one it stands at)
  where(t) {
    const T = this.times, P = this.path;
    for (let i = 0; i < T.length; i++) { if (t < T[i][0]) return { i, at: false }; if (t < T[i][1]) return { i, at: true }; }
    return { i: P.ids.length - 1, at: true };
  }
  remaining(t) {
    const w = this.where(t), out = [];
    for (let i = w.i; i < this.path.ids.length; i++) out.push({ id: this.path.ids[i], arr: this.times[i][0], dep: this.times[i][1], track: this.stops[i - this.first]?.track, at: i === w.i && w.at });
    return out;
  }
  get last() { return this.stops[this.stops.length - 1].id; }
}

// feed entities -> updates; trips not yet assigned to a physical train are kept only as predictions
export function readSubwayFeed(feed, net) {
  const cur = new Map(); for (const v of feed.vehicles) cur.set(v.trip?.tripId, v);
  const out = [];
  for (const t of feed.trips) {
    const id = t.trip?.tripId; if (!id || !t.stops.length) continue;
    let route = t.trip.routeId || id.split('_')[1]?.split('.')[0]; if (route === 'SS') route = 'SI';
    const stops = [];
    for (const s of t.stops) {
      if (s.rel === 1 || !s.stop) continue;
      const p = net.stops[s.stop] ? s.stop : s.stop.replace(/[NS]$/, '');
      if (net.stops[p] && (s.arr || s.dep)) stops.push({ id: p, arr: s.arr || 0, dep: s.dep || 0, track: s.actualTrack || s.track });
    }
    if (!stops.length) continue;
    const raw = t.stops[0].stop; const dir = /[NS]$/.test(raw) ? raw.slice(-1) : t.trip.dir === 1 ? 'N' : 'S';
    const v = cur.get(id);
    out.push({ id: `${id}|${t.trip.startDate || ''}`, tripId: id, trainId: t.trip.trainId, route, dir, stops, assigned: t.trip.assigned !== false && (t.trip.assigned || !!v),
      cur: v ? { stop: (v.stop || '').replace(/[NS]$/, ''), status: v.status ?? 2, ts: v.ts } : null, ts: feed.ts, source: 'live' });
  }
  return out;
}
