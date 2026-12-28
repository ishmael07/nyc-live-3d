// Two trains are never in one place. The feed and the timetable know stations and times, not where other trains stand: at rush hour more than a hundred pairs stood or ran in each other within ten minutes.
// Here every train learns which one is before it on the same track: the one that stands at the next common stop or leaves it first. Trains.js then keeps it that far behind, as the signals would, and its times move back with it.
import { pickClass, carClass } from '../vehicles/fleet.js';
const SEE = 1600 /* metres ahead */, TAIL = 270 /* so long a train that has left still counts at the stop */, AIR = 25 /* metres between two trains */;
/** Half the length of a train, metres. */
export const halfLong = (t) => (t._half ||= (() => { const f = (t._fleet ||= pickClass(t.route, t.tripId || t.id)); return (f.cars * carClass(f.cls).len) / 2; })());
/** Nothing of the train is to be seen from the street. On the hills (path.H) a track in a cut runs level under the streets that cross it, so there both ends must be down as well: else the whole train vanished whenever its middle passed under a street, also around whoever rides in it. */
export const buried = (t) => t.pos[2] < -3 && (!t.path?.H || t.dist == null || [-1, 1].every((k) => t.path.point(t.dist + k * (halfLong(t) - 2), [0, 0, 0])[2] < -3));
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
/** Points on the way of a train every fifteen metres, from its tail to as far as it needs to come to a stand: x y z and its distance from the middle of the train. */
const STEP = 15, reach = (t) => halfLong(t) + 40 + Math.min(200, (t.speed || 0) * 9), body = (t) => { if (t._bt === beat) return t._body; t._bt = beat; const h = halfLong(t), to = reach(t), n = Math.ceil((h + to) / STEP), B = (t._body ||= []); B.length = 0; for (let i = 0; i <= n; i++) { const s = -h + i * STEP; t.path.point(t._at + s, pa); B.push(pa[0], pa[1], pa[2], s); } return B; };
/** Where the middle of o lies on the way of t, metres from the middle of t, when the two are on the same rails and go the same way; null: they are not. Stations and names do not count here, only the place: after a junction, before it, and where one line of the map stands for the tracks of two. */
const beyond = (t, o) => { const A = body(t), B = body(o); for (let i = 0; i + 4 < A.length; i += 4) { const x = A[i], y = A[i + 1], ux = (A[i + 4] - x) / STEP, uy = (A[i + 5] - y) / STEP; for (let j = 0; j + 4 < B.length; j += 4) { const dx = B[j] - x, dy = B[j + 1] - y; if (dx > 9 || dx < -9 || dy > 9 || dy < -9 || Math.abs(B[j + 2] - A[i + 2]) > 3) continue; const l = dx * ux + dy * uy; if (Math.abs(l) > 8 || Math.abs(dx * uy - dy * ux) > 2.2 || (B[j + 4] - B[j]) * ux + (B[j + 5] - B[j + 1]) * uy < STEP * 0.9) continue; return A[i + 3] + l - B[j + 3]; } } return null; };
/** Those near each other of whom neither knows of the other yet. */
const touch = (all, now) => {
  beat++; const L = []; for (const t of all) { t.near = null; if (t.path && t.times) t._at = t.dist ?? t._at ?? t.target(now); } for (const t of all) { if (!t.path || !t.times || (t.dist == null ? t._at <= t.path.at[0] + 1 && t.times[0][1] - now > 30 : t.asleep?.(now))) continue; const m = (t._mid ||= [0, 0, 0, 0, 0, 0]); t.path.point(t._at + 20, pb); t.path.point(t._at, m); m[3] = pb[0] - m[0]; m[4] = pb[1] - m[1]; m[5] = reach(t); L.push(t); } L.sort((a, b) => a._mid[0] - b._mid[0]);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j], p = a._mid, q = b._mid, dx = q[0] - p[0]; if (dx > 580) break; const dy = Math.abs(q[1] - p[1]), far = Math.max(p[5] + halfLong(b), q[5] + halfLong(a)) + 10; if (dx > far || dy > far || dx * dx + dy * dy > far * far || p[3] * q[3] + p[4] * q[4] < -60 || a.lead?.o === b || b.lead?.o === a || Math.abs(p[2] - q[2]) > 14) continue; const u = beyond(a, b); if (u == null) continue;
    const t = u > 1 || (u >= -1 && a.id > b.id) ? a : b, o = t === a ? b : a, gap = halfLong(a) + halfLong(b) + AIR, cap = t._at + Math.abs(u) - gap; if (!t.near || cap < t.near.cap) t.near = { o, op: o.path, j: 0, p: t.path, i: 0, gap: t.path.at[0] - o.path.at[0] + o._at - cap, cap };
  }
};
const join = (all) => { for (const t of all) { const l = t.near; if (!l || l.o.path !== l.op || l.p !== t.path) continue; l.cap = l.p.at[0] - l.op.at[0] + l.o._at - l.gap; if (!t.lead || l.cap < t.lead.cap) t.lead = l; } rings(all); };
/** Nobody waits for himself: of those who wait for each other the foremost goes. */
const rings = (all) => { for (const t of all) { let o = t.lead?.o, n = 0; while (o && o !== t && n++ < 24) o = o.lead?.o; if (o !== t) continue; let w = t; for (o = t.lead.o; o !== t; o = o.lead.o) if (o.lead.cap - o._at < w.lead.cap - w._at) w = o; w.lead = null; } };
/** The second half of the work, by the place alone: a second after follow(), so that no picture has to wait for both. */
export function near(trains, now) { const all = [...trains]; touch(all, now); join(all); }
let beat = 0; const at = new Map(), on = new Map(), into = (M, k, v) => { const l = M.get(k); if (l) l.push(v); else M.set(k, [v]); };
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
  if (all.some((t) => t.dist == null && t.path && t.times)) touch(all, now); /* newcomers take their places at once */ join(all);
  for (const t of all) if (t.dist == null && t.lead) settle(t, 0); // those who have just come take their places one behind the other
}
const DOWN = -1.2, LONG = 120, o3 = [0, 0, 0];
/** Is whoever rides in a car with its floor z metres over the ground, s metres along the way, in a tunnel? In the flat city he is as soon as the street lies over him. On the hills a track in a cut runs level under the streets that cross it, one every eighty metres: under each the city went out and came back. There a tunnel is what stays under the ground for 120 m, and it ends where the track stays over it for as long as a car. */
export function tunnelled(path, s, z, was = false) {
  if (!path?.H) return z < DOWN; if (s == null) return was; const deep = (d) => path.point(s + d, o3)[2] < DOWN, run = (k, want, most) => { let d = 0; while (d < most && deep(k * (d + 6)) === want) d += 6; return d; };
  if (z < DOWN) return run(-1, true, LONG) + run(1, true, LONG) >= (was ? LONG / 3 : LONG); /* a gap in the roof: */ return was && run(-1, false, 24) + run(1, false, 24) < 24;
}
