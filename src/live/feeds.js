// Talks to the MTA. Everything the UI needs to say about freshness lives in `status`.
import { FEEDS, POLL } from '../config.js';
import { decodeFeed } from './gtfsrt.js';
import { Train, readSubwayFeed } from './trains.js';
import { Clock, serverTime } from './clock.js';
import { Fleet, sameTrain, linesOf } from './fleet.js';
import { follow, near } from './apart.js';
const AGAIN = [5, 15, 45, 120], KEEP = 90 /* so long a train or bus that is missing from the answers drives on by its last forecast, seconds */;

/** Goes on after the next picture is drawn. scheduler.yield was no pause at all: what waits there comes before the next picture, and ten slices of 4 ms were one of 40. */
export const breath = () => new Promise((r) => { if (typeof requestAnimationFrame !== 'function' || globalThis.document?.hidden) return void setTimeout(r, 0); let late = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(late); late = setTimeout(r, 0); }); });
// ---- the files are fetched and taken apart by a worker; where there is none (tests, a script that did not load) the page does it itself
let crew, asked = 0; const wait = new Map();
function worker() {
  if (crew !== undefined) return crew; if (typeof Worker === 'undefined' || typeof document === 'undefined') return (crew = null);
  const lose = () => { crew?.terminate?.(); crew = null; for (const q of wait.values()) q.no(Object.assign(new Error('no worker'), { lost: true })); wait.clear(); };
  try { crew = new Worker(new URL('./feeds.worker.js', import.meta.url), { type: 'module' }); crew.onerror = lose; } catch { return (crew = null); }
  crew.onmessage = ({ data: d }) => { const q = wait.get(d.id); if (!q) return; if (d.list) return void (q.f[d.k] = q.f[d.k].length ? q.f[d.k].concat(d.list) : d.list); wait.delete(d.id); if (d.done) { q.f.ts = d.ts; q.ok(q.f); } else q.no(Object.assign(new Error(d.error), { status: d.status })); };
  return crew;
}
async function grab(url, ms = 12000) {
  const w = worker(); if (w) { const id = ++asked; let t; try { return await new Promise((ok, no) => { wait.set(id, { ok, no, f: { ts: 0, trips: [], vehicles: [], alerts: [] } }); t = setTimeout(() => { wait.delete(id); no(new Error('too late')); }, ms + 5000); w.postMessage({ id, url: new URL(url, location.href).href, ms }); }); } catch (e) { if (!e.lost) throw e; } finally { clearTimeout(t); } }
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store' });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return decodeFeed(await r.arrayBuffer());
  } finally { clearTimeout(t); }
}

export class Live extends EventTarget {
  constructor({ net, loadTimetable, bus, clock = new Clock(), timeOf = serverTime }) {
    super();
    this.net = net; this.bus = bus; this.loadTimetable = loadTimetable;
    this.clock = clock; this.timeOf = timeOf; this.trains = new Fleet(); this.aboard = null; /* () => the train or bus the player sits in: it does not go away under him */ this.upcoming = []; this.alerts = []; this.groups = {};
    this.status = { subway: 'loading', subwayTs: 0, failed: [], bus: 'loading', busTs: 0, busReason: '' };
    this.busTrips = null;
  }
  now() { return this.clock ? this.clock.now() : Date.now() / 1000 + (this.skew || 0); } // the city's time, whatever the visitor's clock says: clock.js
  start() {
    this.pollSubway(); this.pollAlerts(); this.pollBus();
    this._n = 0; this.timers = [setInterval(() => { if (this.close && !navigator.connection?.saveData || ++this._n % 3 !== 1) this.pollSubway(); }, POLL.subway / 1.5), setInterval(() => this.pollAlerts(), POLL.alerts), setInterval(() => this.pollBus(), POLL.bus)];
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.pollSubway(); this.pollBus(); } });
  }
  emit(n) { this.dispatchEvent(new Event(n)); }

  async pollSubway() {
    if (document.hidden || this._subBusy) return; this._subBusy = true;
    const res = await Promise.allSettled(FEEDS.subwayGroups.map((g) => grab(FEEDS.subway + g)));
    let ts = 0; const failed = []; try {
    for (const [i, r] of res.entries()) { // eight lines after each other with a picture between them: all at once held the page up for a tenth of a second, every few seconds
      const g = FEEDS.subwayGroups[i];
      if (r.status === 'fulfilled' && r.value.ts) { this.groups[g] = { ts: r.value.ts, list: readSubwayFeed(r.value, this.net) }; ts = Math.max(ts, r.value.ts); await breath(); }
      else failed.push(g);
    } } finally { this._subBusy = false; }
    if (ts && this.clock.stamp(ts) && !this._asked) { this._asked = true; const t = await this.timeOf(); if (t) { this.clock.told(t); this.clock.stamp(ts); } }
    const now = this.now();
    // a group that keeps failing is dropped after 3 minutes instead of showing stale trains as live
    const fresh = Object.values(this.groups).filter((g) => now - g.ts < 180);
    this.status.failed = failed;
    if (fresh.length) {
      this.status.subway = 'live'; this.status.subwayTs = Math.max(...fresh.map((g) => g.ts));
      const dead = FEEDS.subwayGroups.filter((g) => !(this.groups[g] && now - this.groups[g].ts < 180)), list = fresh.flatMap((g) => g.list); // a file that has failed for long: its lines run by the timetable, the others stay live
      if (dead.length && now - (this._deadT ??= now) > 60 && await this.timetable()) { const L = new Set(dead.flatMap(linesOf)); for (const u of list) L.delete(u.route); list.push(...this.tt.running(now, 5400, L)); } if (!dead.length) this._deadT = null;
      const work = this.slices(list, now), mine = this._run = (this._run || 0) + 1; for (let t = performance.now(); !work.next().done;) if (performance.now() - t > 4) { await breath(); if (mine !== this._run) return; /* newer answers are at it already */ t = performance.now(); }
    } else await this.useTimetable();
    this.emit('subway');
  }
  /** The timetable; a load that failed is tried again after 5, 15, 45, then every 120 seconds. */
  async timetable() {
    if (this.tt) return true; if (this._ttT) return false; try { this.tt = await this.loadTimetable(); this._ttN = 0; return true; } catch { const s = AGAIN[Math.min(this._ttN = this._ttN || 0, 3)]; this._ttN++; this._ttT = setTimeout(() => { this._ttT = null; this.pollSubway(); }, s * 1000); this._ttT?.unref?.(); return false; }
  }
  async useTimetable() {
    if (!await this.timetable()) { if (!this.trains.size) this.status.subway = 'error'; return; } const now = this.now();
    this.status.subway = 'schedule'; this.status.subwayTs = now;
    this.apply(this.tt.running(now, 5400), now);
  }
  apply(list, now) { for (const _ of this.slices(list, now)); }
  /** The same in small pieces: whoever calls may let a picture be drawn between two of them. */
  *slices(list, now) {
    const seen = new Set(), fresh = [], upcoming = []; let k = 0;
    for (const u of list) { if (++k % 6 === 0) yield;
      const first = u.stops[0], end = u.stops[u.stops.length - 1];
      if ((end.arr || end.dep) < now - 60) continue;
      upcoming.push(u);
      const starts = (first.dep || first.arr) - now;
      const atOrigin = !this.net.before(u.route, u.dir, u.stops.map((s) => s.id), 1).length;
      if (!u.assigned || (atOrigin && starts > (u.source === 'live' ? 420 : 60))) continue; // not on the road yet
      if (u.cur?.ts && now - u.cur.ts > 900 && starts < -300) continue;                   // ghost
      seen.add(u.id);
      const t = this.trains.get(u.id); if (!t) { fresh.push(u); continue; } if (t.id !== u.id) this.trains.rename(t, u.id); t.lost = 0; t.update(u, now);
    }
    const made = new Map(); for (const u of fresh) { if (++k % 6 === 0) yield; const t = new Train(this.net, u.id); t.update(u, now); made.set(u, t); } // from here on all at once: nobody sees half a change
    this._ap = 0; this.upcoming = upcoming; const held = this.aboard?.();
    if (fresh.length) { const lost = new Set(); for (const t of this.trains.values()) if (!seen.has(t.id)) lost.add(t);
      for (const u of fresh) { let t = made.get(u); const p = t.path.point(t.target(now), [0, 0, 0]) || t.pos, old = lost.size ? sameTrain(u, p, lost) : null; if (old) { lost.delete(old); this.trains.rename(old, u.id); old.lost = 0; old.update(u, now); } else { t.born = performance.now(); this.trains.set(u.id, t); } } } // the same train under a new number stays the same train
    for (const t of [...this.trains.values()]) if (!seen.has(t.id)) { t.lost ||= now; const end = t.stops?.[t.stops.length - 1], over = !end || (end.arr || end.dep) < now - 60, stands = t.times && t.where(now).at && !(t.speed > 0.1); if (t === held ? now - t.lost > KEEP && stands : over || now - t.lost > (t.source === this.status.subway || t.source === 'live' && this.status.subway === 'live' ? KEEP : t._d ? 30 : 0)) this.trains.delete(t.id); } // whoever sits in it gets to a platform first
  }
  /** Once per picture: every two seconds each train learns which one is before it on its track. */
  keepApart(now) { const q = Math.abs(now - (this._ap || 0)); if (q < 2) { if (q >= 1 && !this._nr) { this._nr = true; near(this.trains.values(), now); } return; } this._ap = now; this._nr = false; follow(this.trains.values(), now); }
  // next departures from a set of parent stations, both directions
  arrivals(ids, limit = 40) {
    const set = new Set(ids), now = this.now(), out = [];
    if (this._byOf !== this.upcoming) { this._byOf = this.upcoming; const by = (this._by = new Map()); for (const u of this.upcoming) for (let i = 0; i < u.stops.length; i++) { const k = u.stops[i].id, l = by.get(k); if (l) l.push(u, i); else by.set(k, [u, i]); } } // who stops where, sorted out once per answer: every sign and every row of the panel asks for it
    for (const id of set) { const l = this._by.get(id); if (l) for (let q = 0; q < l.length; q += 2) { const u = l[q], i = l[q + 1], s = u.stops[i];
      const t = s.dep || s.arr, a = s.arr || s.dep;
      if (t < now - 15 || i === u.stops.length - 1 && u.stops.length > 1) { if (t < now - 15) continue; }
      out.push({ trip: u, stop: s.id, t: a, dep: t, track: s.track, last: i === u.stops.length - 1, dest: u.stops[u.stops.length - 1].id, away: i });
    } }
    return out.sort((a, b) => a.t - b.t).slice(0, limit);
  }
  async pollAlerts() {
    if (document.hidden) return;
    try { const f = await grab(FEEDS.subwayAlerts); this.alerts = f.alerts; this.alertsTs = f.ts; this.emit('alerts'); } catch { /* alerts are optional */ }
  }
  activeAlerts(route, stop) {
    const n = this.now();
    return this.alerts.filter((a) => a.header && (!a.periods.length || a.periods.some(([s, e]) => s <= n && (!e || e >= n)))
      && a.informed.some((i) => (route && i.route === route) || (stop && i.stop === stop)));
  }
  async pollBus() {
    if (!FEEDS.busVehicles) { this.status.bus = 'off'; this.status.busReason = 'none'; return; }
    if (document.hidden || this._busBusy) return; this._busBusy = true;
    try {
      const f = await grab(FEEDS.busVehicles, 20000);
      this.status.bus = 'live'; this.status.busTs = f.ts; this.bus.apply(f.vehicles, f.ts, this.now(), this.aboard?.());
    } catch {
      if (this.now() - this.status.busTs > 180) { this.status.bus = 'off'; this.status.busReason = 'net'; this.bus.apply([], this.now(), this.now(), this.aboard?.()); } // those in view drive on out of it
    }
    this._busBusy = false; this.emit('bus');
  }
  // per-stop bus predictions: a large file, so only while a bus stop or bus is open
  async loadBusTrips() {
    if (!FEEDS.busTrips) { this.busTripsFailed = true; return; }
    if (this._btBusy || (this.busTrips && Date.now() - this.busTrips.at < POLL.busTrips)) return; this._btBusy = true;
    try {
      const f = await grab(FEEDS.busTrips, 30000); const byStop = new Map(), byTrip = new Map();
      let at0 = performance.now(); for (const t of f.trips) { if (performance.now() - at0 > 4) { await breath(); at0 = performance.now(); }
        byTrip.set(t.trip?.tripId, t);
        for (const s of t.stops) { const at = s.arr || s.dep; if (at) { if (!byStop.has(s.stop)) byStop.set(s.stop, []); byStop.get(s.stop).push({ at, t }); } }
      }
      this.busTrips = { at: Date.now(), byStop, byTrip }; this.busTripsFailed = false;
    } catch { this.busTripsFailed = true; }
    this._btBusy = false; this.emit('bustrips');
  }
}
