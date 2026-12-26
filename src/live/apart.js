// Two trains are never in one place. The feed and the timetable know stations and times, not where other trains stand: at rush hour more than a hundred pairs stood or ran in each other within ten minutes.
// Here every train learns which one is before it on the same track: the one that stands at the next common stop or leaves it first. Trains.js then keeps it that far behind, as the signals would, and its times move back with it.
import { pickClass, carClass } from '../vehicles/fleet.js';
const SEE = 1600 /* metres ahead */, TAIL = 270 /* so long a train that has left still counts at the stop */, AIR = 25 /* metres between two trains */;
/** Half the length of a train, metres. */
export const halfLong = (t) => (t._half ||= (() => { const f = (t._fleet ||= pickClass(t.route, t.tripId || t.id)); return (f.cars * carClass(f.cls).len) / 2; })());
/** Two stops that lie on the same rails under two names (Queensboro Plaza has one for the 7 and one for the N and W) are one stop here. */
const same = (net, id) => { const s = net?.stops[id]; if (!s) return id; if (!s.on) { s.on = id; for (const o of net.complexes?.[s.c] || []) { const q = net.stops[o]; if (o < s.on && q.x === s.x && q.y === s.y && q.z === s.z && s.z > 0) s.on = o; } } return s.on; };
/** Gives each train its forerunner: t.lead = { o, j: common stop on the way of o, i: on the way of t, gap }. Call it every one or two seconds. */
export function follow(trains, now) {
  const all = [...trains];
  const at = new Map();
  for (const t of all) {
    t.lead = null; const P = t.path; if (!P || !t.times) continue; const d = (t._at = t.dist ?? t.target(now)), n = P.ids.length; let seen = 0;
    for (let i = 0; i < n; i++) {
      const go = P.at[i] - d; if (go < -TAIL) continue; if (go > SEE && seen) break; if (go > -2) seen++;
      const key = `${same(P.net, P.ids[i])}${t.dir}${P.cs[i] ? P.cs[i].own : ''}`, l = at.get(key) || at.set(key, []).get(key), here = Math.abs(go) < 100 || go < 0;
      l.push({ t, i, go, here: here && !(i === 0 && t.times[0][1] - now > 60), out: t.times[i][1] });
    }
  }
  for (const l of at.values()) {
    if (l.length < 2) continue; l.sort((a, b) => b.here - a.here || (a.here ? a.go - b.go : 0) && (Math.abs(a.go - b.go) > 30 ? a.go - b.go : 0) || a.out - b.out || (a.t.id < b.t.id ? -1 : 1));
    for (let k = 1; k < l.length; k++) { const b = l[k], a = l[k - 1], gap = halfLong(a.t) + halfLong(b.t) + AIR, cap = b.t._at + b.go - a.go - gap; if (!b.t.lead || cap < b.t.lead.cap) b.t.lead = { o: a.t, op: a.t.path, j: a.i, p: b.t.path, i: b.i, gap, cap }; }
  }
  for (const t of all) { let o = t.lead?.o, n = 0; while (o && o !== t && n++ < 24) o = o.lead?.o; if (o === t) t.lead = null; } // nobody waits for himself
}
