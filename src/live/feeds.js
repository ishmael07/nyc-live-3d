// Talks to the MTA. Everything the UI needs to say about freshness lives in `status`.
import { FEEDS, POLL } from '../config.js';
import { decodeFeed } from './gtfsrt.js';
import { Train, readSubwayFeed } from './trains.js';

async function grab(url, ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, cache: 'no-store' });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return decodeFeed(await r.arrayBuffer());
  } finally { clearTimeout(t); }
}

export class Live extends EventTarget {
  constructor({ net, loadTimetable, bus }) {
    super();
    this.net = net; this.bus = bus; this.loadTimetable = loadTimetable;
    this.trains = new Map(); this.upcoming = []; this.alerts = []; this.groups = {};
    this.skew = 0; // server clock minus ours, so a wrong phone clock does not shift the trains
    this.status = { subway: 'loading', subwayTs: 0, failed: [], bus: 'loading', busTs: 0, busReason: '' };
    this.busTrips = null;
  }
  now() { return Date.now() / 1000 + this.skew; }
  start() {
    this.pollSubway(); this.pollAlerts(); this.pollBus();
    this._n = 0; this.timers = [setInterval(() => { if (this.close && !navigator.connection?.saveData || ++this._n % 3 !== 1) this.pollSubway(); }, POLL.subway / 1.5), setInterval(() => this.pollAlerts(), POLL.alerts), setInterval(() => this.pollBus(), POLL.bus)];
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.pollSubway(); this.pollBus(); } });
  }
  emit(n) { this.dispatchEvent(new Event(n)); }

  async pollSubway() {
    if (document.hidden || this._subBusy) return; this._subBusy = true;
    const res = await Promise.allSettled(FEEDS.subwayGroups.map((g) => grab(FEEDS.subway + g)));
    this._subBusy = false;
    let ts = 0; const failed = [];
    res.forEach((r, i) => {
      const g = FEEDS.subwayGroups[i];
      if (r.status === 'fulfilled' && r.value.ts) { this.groups[g] = { ts: r.value.ts, list: readSubwayFeed(r.value, this.net) }; ts = Math.max(ts, r.value.ts); }
      else failed.push(g);
    });
    if (ts) { const s = ts - Date.now() / 1000; if (Math.abs(s) > 120) this.skew = s + 5; else if (Math.abs(this.skew) > 0 && Math.abs(s) < 60) this.skew = 0; }
    const now = this.now();
    // a group that keeps failing is dropped after 3 minutes instead of showing stale trains as live
    const fresh = Object.values(this.groups).filter((g) => now - g.ts < 180);
    this.status.failed = failed;
    if (fresh.length) {
      this.status.subway = 'live'; this.status.subwayTs = Math.max(...fresh.map((g) => g.ts));
      this.apply(fresh.flatMap((g) => g.list), now);
    } else await this.useTimetable();
    this.emit('subway');
  }
  async useTimetable() {
    this.tt ||= await this.loadTimetable();
    const now = this.now();
    this.status.subway = 'schedule'; this.status.subwayTs = now;
    this.apply(this.tt.running(now, 5400), now);
  }
  apply(list, now) {
    const seen = new Set(); this.upcoming = [];
    for (const u of list) {
      const first = u.stops[0], end = u.stops[u.stops.length - 1];
      if ((end.arr || end.dep) < now - 60) continue;
      this.upcoming.push(u);
      const starts = (first.dep || first.arr) - now;
      const atOrigin = !this.net.before(u.route, u.dir, u.stops.map((s) => s.id), 1).length;
      if (!u.assigned || (atOrigin && starts > (u.source === 'live' ? 420 : 60))) continue; // not on the road yet
      if (u.cur?.ts && now - u.cur.ts > 900 && starts < -300) continue;                   // ghost
      seen.add(u.id);
      let t = this.trains.get(u.id);
      if (!t) { t = new Train(this.net, u.id); this.trains.set(u.id, t); t.born = performance.now(); }
      t.update(u, now);
    }
    for (const id of this.trains.keys()) if (!seen.has(id)) this.trains.delete(id);
  }
  // next departures from a set of parent stations, both directions
  arrivals(ids, limit = 40) {
    const set = new Set(ids), now = this.now(), out = [];
    for (const u of this.upcoming) for (let i = 0; i < u.stops.length; i++) {
      const s = u.stops[i]; if (!set.has(s.id)) continue;
      const t = s.dep || s.arr, a = s.arr || s.dep;
      if (t < now - 15 || i === u.stops.length - 1 && u.stops.length > 1) { if (t < now - 15) continue; }
      out.push({ trip: u, stop: s.id, t: a, dep: t, track: s.track, last: i === u.stops.length - 1, dest: u.stops[u.stops.length - 1].id, away: i });
    }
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
      this.status.bus = 'live'; this.status.busTs = f.ts; this.bus.apply(f.vehicles, f.ts, this.now());
    } catch {
      if (this.now() - this.status.busTs > 180) { this.status.bus = 'off'; this.status.busReason = 'net'; this.bus.clear(); }
    }
    this._busBusy = false; this.emit('bus');
  }
  // per-stop bus predictions: a large file, so only while a bus stop or bus is open
  async loadBusTrips() {
    if (!FEEDS.busTrips) { this.busTripsFailed = true; return; }
    if (this._btBusy || (this.busTrips && Date.now() - this.busTrips.at < POLL.busTrips)) return; this._btBusy = true;
    try {
      const f = await grab(FEEDS.busTrips, 30000); const byStop = new Map(), byTrip = new Map();
      for (const t of f.trips) {
        byTrip.set(t.trip?.tripId, t);
        for (const s of t.stops) { const at = s.arr || s.dep; if (at) { if (!byStop.has(s.stop)) byStop.set(s.stop, []); byStop.get(s.stop).push({ at, t }); } }
      }
      this.busTrips = { at: Date.now(), byStop, byTrip }; this.busTripsFailed = false;
    } catch { this.busTripsFailed = true; }
    this._btBusy = false; this.emit('bustrips');
  }
}
