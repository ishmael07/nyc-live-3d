// The regular MTA timetable, used when the live feed cannot be reached (always labelled as scheduled in the UI).
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function nyParts(ms) { const o = {}; for (const p of NY.formatToParts(ms)) o[p.type] = p.value; return o; }
// GTFS clock zero ("noon minus 12 h") of the New York date `dayOffset` days from ms
export function serviceDay(ms, dayOffset = 0) {
  const p0 = nyParts(ms), noonUtc = Date.UTC(+p0.year, +p0.month - 1, +p0.day + dayOffset, 12), p = nyParts(noonUtc); // by the calendar: the days on which the clocks change have 23 or 25 hours
  const q = nyParts(noonUtc); const off = (12 - +q.hour) * 3600; // hours behind UTC
  return { date: `${p.year}${p.month}${p.day}`, dow: new Date(noonUtc).getUTCDay(), zero: noonUtc / 1000 + off - 43200 };
}
export class Timetable {
  constructor(json, net) {
    this.net = net; this.cal = json.calendar; this.exc = json.exceptions; this.services = {};
    this.profiles = json.profiles.map((p) => { const t = [0]; for (let i = 1; i < p.length; i++) t.push(t[i - 1] + p[i] * 15); return { p: p[0], t, dur: t[t.length - 1] }; });
    for (const s in json.services) { const f = json.services[s], a = []; let t = 0; for (let i = 0; i < f.length; i += 2) { t += f[i]; a.push([t, f[i + 1]]); } this.services[s] = a; }
  }
  active(day) {
    const e = this.exc[day.date] || {};
    const valid = Object.values(this.cal).some((c) => day.date >= c[7] && day.date <= c[8]); // past its last day an old timetable is still better than a city without trains
    return Object.keys(this.services).filter((s) => e[s] === 1 || (e[s] !== 2 && this.cal[s]?.[day.dow] && (!valid || (day.date >= this.cal[s][7] && day.date <= this.cal[s][8]))));
  }
  // every trip running now, or starting within `ahead` seconds, in the shape readSubwayFeed() returns
  running(now, ahead = 0, routes = null) {
    const out = [];
    for (const off of [-1, 0]) {
      const day = serviceDay(now * 1000, off);
      for (const s of this.active(day)) {
        this.services[s].forEach(([t0, pi], k) => {
          const st = day.zero + t0; if (st > now + ahead) return;
          const pr = this.profiles[pi]; if (st + pr.dur < now) return;
          const [route, dir, , ids] = this.net.patterns[pr.p]; if (routes && !routes.has(route)) return;
          const stops = [];
          for (let i = 0; i < ids.length; i++) if (st + pr.t[i] > now - 1 || i === ids.length - 1) stops.push({ id: ids[i], arr: st + pr.t[i], dep: st + pr.t[i] });
          out.push({ id: `sch|${s}|${k}|${day.date}`, tripId: '', route, dir, stops, assigned: st <= now + 60, cur: null, ts: now, source: 'schedule' });
        });
      }
    }
    return out;
  }
}
