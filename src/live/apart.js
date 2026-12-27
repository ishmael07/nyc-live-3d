// Two trains are never in one place. The feed and the timetable know stations and times, not where other trains stand: at rush hour more than a hundred pairs stood or ran in each other within ten minutes.
// Here every train learns which one is before it on the same track: the one that stands at the next common stop or leaves it first. Trains.js then keeps it that far behind, as the signals would, and its times move back with it.
import { pickClass, carClass } from '../vehicles/fleet.js';
const SEE = 1600 /* metres ahead */, TAIL = 270 /* so long a train that has left still counts at the stop */, AIR = 25 /* metres between two trains */;
/** Half the length of a train, metres. */
export const halfLong = (t) => (t._half ||= (() => { const f = (t._fleet ||= pickClass(t.route, t.tripId || t.id)); return (f.cars * carClass(f.cls).len) / 2; })());
/** Two stops that lie on the same rails under two names (Queensboro Plaza has one for the 7 and one for the N and W) are one stop here. */
const same = (net, id) => { const s = net?.stops[id]; if (!s) return id; if (!s.on) { s.on = id; for (const o of net.complexes?.[s.c] || []) { const q = net.stops[o]; if (o < s.on && q.x === s.x && q.y === s.y && q.z === s.z && s.z > 0) s.on = o; } } return s.on; };
/** The rails a train stands on at each of its stops. Which way it goes is told by the platform, not by its letter: on the Williamsburg Bridge an M to the south and a J to the north are on one track. */
const rails = (P, dir) => (P._rails ||= P.ids.map((id, i) => `${same(P.net, id)}${P.net?.platformOf ? P.net.platformOf(id, dir, P.ids[i + 1], P.ids[i - 1]) : dir}${P.cs[i] ? P.cs[i].own : ''}`));
/** The same without the track in the station: between two stations everybody runs on one line. */
const line = (P) => (P._line ||= P.ids.map((id, i) => (i ? `${same(P.net, P.ids[i - 1])}>${same(P.net, id)}` : '')));
/** Does train a stand or run on the rails that train b still has before it on the way to its stop i? Not one at a platform at which b does not stop: there b has a track of its own to pass it. */
const pa = [0, 0, 0], pb = [0, 0, 0], ahead = (a, i, b, j) => {
  const A = a.path.at, d = b.path.at[j] - (A[i] - a._at); for (let k = 0; k < A.length; k++) if (Math.abs(A[k] - a._at) < 60) { if (!rails(b.path, b.dir).includes(rails(a.path, a.dir)[k])) return false; break; }
  a.path.point(a._at, pa); b.path.point(d, pb); return Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) < 6 && Math.abs(pa[2] - pb[2]) < 3;
};
const heads = (t, o, i, j) => { const gap = halfLong(o) + halfLong(t) + AIR, cap = t.path.at[i] - o.path.at[j] + o._at - gap; if (!t.lead || cap < t.lead.cap) t.lead = { o, op: o.path, j, p: t.path, i, gap, cap }; };
/** Where a train that has no place yet will stand behind the one before it. */
const settle = (t, n) => { const l = t.lead; if (t.dist != null || !l || n > 24) return t._at; const A = t.path.at; return (t._at = Math.min(t._at, Math.max(A[0], A[l.i] - l.op.at[l.j] + settle(l.o, n + 1) - l.gap))); };
const at = new Map(), on = new Map(), into = (M, k, v) => { const l = M.get(k); if (l) l.push(v); else M.set(k, [v]); };
/** Gives each train its forerunner: t.lead = { o, j: common stop on the way of o, i: on the way of t, gap }. Call it every one or two seconds. */
export function follow(trains, now) {
  const all = [...trains]; at.clear(); on.clear();
  for (const t of all) {
    t.lead = null; const P = t.path; if (!P || !t.times) continue; const d = (t._at = t.dist ?? t.target(now)), n = P.ids.length, R = rails(P, t.dir); let seen = 0;
    for (let i = 0; i < n; i++) {
      const go = P.at[i] - d; if (go < -TAIL) continue; if (go > SEE && seen) break; if (go >= 0 && i && P.at[i - 1] - d <= 2 && !(i === 1 && t.times[0][1] - now > 60)) into(on, line(P)[i], { t, i, go }); if (go > -2) seen++;
      const here = Math.abs(go) < 100 || go < 0; into(at, R[i], { t, i, go, here: here && !(i === 0 && t.times[0][1] - now > 60), out: t.times[i][1] });
    }
  }
  for (const l of at.values()) {
    if (l.length < 2) continue; l.sort((a, b) => b.here - a.here || (a.here ? a.go - b.go : 0) && (Math.abs(a.go - b.go) > 30 ? a.go - b.go : 0) || a.out - b.out || (a.t.id < b.t.id ? -1 : 1));
    // whoever is on the way there already and before the other on the same rails goes first, whatever the times say: else the one before waited, and the other ran through it
    for (let k = 1; k < l.length; k++) { const a = l[k]; if (a.here || a.go < 0) continue; let m = k; for (let j = k - 1; j >= 0 && !l[j].here; j--) { const b = l[j]; if (a.go < b.go - 5 && ahead(a.t, a.i, b.t, b.i)) m = j; } if (m < k) { l.splice(k, 1); l.splice(m, 0, a); } }
    for (let k = 1; k < l.length; k++) heads(l[k].t, l[k - 1].t, l[k].i, l[k - 1].i);
  }
  // between two stations also those are behind each other who stop at different tracks of them: from when the first has left until it is in
  for (const l of on.values()) { if (l.length < 2) continue; l.sort((a, b) => a.go - b.go || (a.t.id < b.t.id ? -1 : 1)); for (let k = 1; k < l.length; k++) { const b = l[k]; for (let j = k - 1; j >= 0; j--) { const a = l[j]; if (a.go < 60 || a.t.path.at[a.i] - a.t.path.at[a.i - 1] - a.go < 3) continue; heads(b.t, a.t, b.i, a.i); break; } } }
  for (const t of all) { let o = t.lead?.o, n = 0; while (o && o !== t && n++ < 24) o = o.lead?.o; if (o !== t) continue; let w = t; for (o = t.lead.o; o !== t; o = o.lead.o) if (o.lead.cap - o._at < w.lead.cap - w._at) w = o; w.lead = null; } // nobody waits for himself: of those who wait for each other the foremost goes
  for (const t of all) if (t.dist == null && t.lead) settle(t, 0); // those who have just come take their places one behind the other
}
