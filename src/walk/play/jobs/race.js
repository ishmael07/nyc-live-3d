// Races: over real streets, against others, the clock, or a real train.
import { gates, track, dist, clamp } from './ground.js';
import { usd } from './work.js';
import { TYPE, alive } from './rides.js';
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`;
/** title, by, course as [lng, lat] corners, medals: seconds for gold, silver, bronze per 100 m; rivals: names. */
const RACES = [
  { id: 'race-park', title: 'Park Avenue by the lights', by: 'car', pay: 9000, course: [[-73.9702, 40.7618], [-73.9755, 40.7545], [-73.9808, 40.7470], [-73.9868, 40.7389]], v: 15.5, rivals: ['Marisol', 'The Dentist', 'Quiet Greg'], text: 'From 59th down to Union Square. Three others, no lights, one tunnel nobody agrees about.' },
  { id: 'race-ocean', title: 'Ocean Parkway to the sea', by: 'car', pay: 12000, course: [[-73.9697, 40.6250], [-73.9672, 40.6080], [-73.9660, 40.5930], [-73.9683, 40.5768]], v: 18, rivals: ['Aunt Fira', 'Benny Brakes', 'Two-Door Tina'], text: 'Straight as a promise, from Avenue J to the boardwalk. Whoever smells the sea first has won.' },
  { id: 'race-concourse', title: 'Grand Concourse', by: 'car', pay: 10000, course: [[-73.9247, 40.8262], [-73.9169, 40.8340], [-73.9085, 40.8460], [-73.8995, 40.8610]], v: 16.5, rivals: ['Deacon', 'Yolanda', 'Mister Softly'], text: 'The Champs-Élysées of the Bronx, uphill, from the ball park to Fordham Road.' },
  { id: 'trial-loop', title: 'Harlem Hill', by: 'bike', pay: 5000, course: [[-73.9581, 40.7947], [-73.9530, 40.7985], [-73.9570, 40.7995], [-73.9600, 40.7940]], v: 6.6, text: 'The top of Central Park on two wheels. The hill has broken better people, so do not take it personally.' },
  { id: 'trial-river', title: 'River time', by: 'bike', pay: 4500, course: [[-74.0010, 40.7640], [-74.0085, 40.7500], [-74.0103, 40.7360]], v: 7.4, text: 'The greenway down the Hudson. Bell, manners, and no brakes for tourists. Fine, some brakes.' },
  { id: 'trial-bridge', title: 'Over the Manhattan Bridge', by: 'bike', pay: 5500, course: [[-73.9938, 40.7160], [-73.9905, 40.7065], [-73.9858, 40.6985]], v: 6.9, text: 'Up in the wind next to the Q train, down into Brooklyn. Do not look at the water. Look at the water.' },
];
const medal = (t, M) => (t <= M[0] ? 'Gold' : t <= M[1] ? 'Silver' : t <= M[2] ? 'Bronze' : '');
async function course(J, C, by) {
  const L = C.map((c) => J.local(c)), pts = [L[0].x, L[0].y]; for (let i = 1; i < L.length; i++) { let r = null; try { r = by === 'car' && J.play.drive?.path ? await J.play.drive.path(L[i - 1], L[i]) : await J.ground.route(L[i - 1], L[i]); } catch { /* straight on */ } const q = r?.pts || [L[i].x, L[i].y]; for (let k = 0; k < q.length; k += 2) if (Math.hypot(q[k] - pts[pts.length - 2], q[k + 1] - pts[pts.length - 1]) > 2) pts.push(Math.round(q[k] * 10) / 10, Math.round(q[k + 1] * 10) / 10); } return pts;
}
/** Others who race: real cars that drive.bot steers; where they are is measured along the course. */
function others(J, names, pts, v) {
  const T = track(pts), L = []; J.after.push(() => { for (const o of L) { o.bot?.stop?.(); if (o.car) o.car.owned = o.car.kept = false; } });
  return { L, place() { const a = T.at(6, {}); names.forEach((name, i) => { const side = (i % 2 ? 1 : -1) * 1.7, back = 5 + i * 5, c = J.can('bot') ? J.play.drive.spawn(TYPE[['hatch', 'old', 'sedan'][i % 3]], a.x - Math.cos(a.h) * back - Math.sin(a.h) * side, a.y - Math.sin(a.h) * back + Math.cos(a.h) * side, a.h, { col: [0xb3202a, 0x1f4d8f, 0xd9d2c0][i % 3] }) : null; L.push({ name, car: c, s: -back, v: v * (0.93 + 0.05 * i), done: 0 }); }); },
    go() { for (const o of L) if (o.car) o.bot = J.play.drive.bot(o.car, { path: { pts }, v: o.v * 1.12, calm: false, done(ok) { if (ok === false) o.stuck = true; else o.done ||= J.data.time; } }); }, // who is stuck or out of sight goes on by the clock
    run(dt, share) { for (const o of L) { if (o.done) continue; if (alive(o.car) && !o.stuck) { const g = nearest(T, o.car, o.s); o.s = Math.max(o.s, g); } else o.s += o.v * clamp(1 + (share * T.len - o.s) / 900, 0.86, 1.12) * dt; if (o.s >= T.len - 6) o.done = J.data.time; } }, ahead: (s) => L.filter((o) => o.done || o.s > s).length };
}
function nearest(T, p, from) { let b = from, bd = 1e9; const o = {}; for (let s = Math.max(0, from - 10); s < Math.min(T.len, from + 90); s += 5) { T.at(s, o); const d = Math.hypot(o.x - p.x, o.y - p.y); if (d < bd) { bd = d; b = s; } } return b; }

const make = (q) => ({
  id: q.id, kind: 'race', title: q.title, need: [q.by, ...(q.rivals ? ['bot'] : [])], worth: usd(q.pay), text: q.text, at: (J) => J.local(q.course[0]), pay: (J) => Math.round(q.pay * ({ Gold: 1, Silver: 0.6, Bronze: 0.35 }[J.data.medal] || 0.35)), sum: (J) => `${J.data.medal || 'Done'} in ${clock(J.data.time)}`,
  async plan(J) { const pts = await course(J, q.course, q.by), T = track(pts); if (T.len < 300) return null; const t = T.len / q.v; return { pts, medals: [t, t * 1.15, t * 1.35], time: 0, gate: 0 }; },
  steps(J) { const D = J.data, T = track(D.pts), G = gates(D.pts, q.by === 'car' ? 190 : 120, 60), o = q.rivals ? others(J, q.rivals, D.pts, T.len / D.medals[1]) : null; return [
    { do: 'mount', by: q.by, ride: q.by === 'car' ? { type: 'hatch', col: 0x1f8a70 } : { kind: 'ebike' } }, { do: 'go', by: q.by, to: { x: D.pts[0], y: D.pts[1] }, road: q.by === 'car', r: 9, stop: true, goal: 'To the start', name: 'the start' },
    { do: 'race', by: q.by, gates: G, r: q.by === 'car' ? 13 : 8, check: true, set(j) { D.time = 0; D.gate = 0; o?.place(); }, go: () => o?.go(), goal: (j) => `${clock(D.time)}   Gate ${Math.min(G.length, (j.engine.notes?.i || 0) + 1)} of ${G.length}${o ? `   ${nth(o.ahead(sOf(G, j)) + 1)}` : ''}`,
      run(j, n, dt) { o?.run(dt, sOf(G, j) / T.len); return D.time > D.medals[2] * 1.7 ? 'Everybody has gone home.' : null; }, last() { const p = o ? o.L.filter((r) => r.done && r.done <= D.time).length : 0; D.place = p + 1; D.medal = o ? ['Gold', 'Silver', 'Bronze', ''][p] : medal(D.time, D.medals); return o && p > 2 ? 'Last. It happens to the best. Not to them, though.' : !o && !D.medal ? `${clock(D.time)}. Bronze is ${clock(D.medals[2])}.` : true; } }]; },
  style: [['Podium with a view', (J) => J.data.medal === 'Gold' || J.data.medal === 'Silver'], [q.by === 'car' ? 'Not a scratch' : 'Stayed on', (J) => !J.stat.crash && !J.stat.fall]], best: (J) => J.data.time,
});
const sOf = (G, J) => { const i = J.engine.notes?.i || 0, g = G[i], p = G[i - 1]; if (!g) return G[G.length - 1].s; const a = p ? p.s : 0; return clamp(g.s - dist(J.me, g), a, g.s); }, nth = (n) => `${n}${['', 'st', 'nd', 'rd'][n] || 'th'}`;

/** Along Roosevelt Avenue, under the 7, against the next real train that leaves 74th Street. */
const LINE = ['710', '709', '708', '707', '706', '705'];
export function nextTrain(J, from = LINE[0], to = LINE[4]) {
  const live = J.app.live, now = live.now(); let b = null; for (const t of live.trains.values()) { const ids = t.path?.ids; if (!ids || !/^7/.test(t.route)) continue; const a = ids.indexOf(from), z = ids.indexOf(to); if (a < 0 || z < a) continue; const w = t.where?.(now); if (!w || w.i > a) continue; const q = t.times?.[a], dep = q?.[1] ?? null; if (dep == null || dep < now + 6 || dep > now + 900) continue; if (!b || dep < b.dep) b = { t, id: t.id, dep, a, z }; } return b;
}
const seven = { id: 'race-seven', kind: 'race', title: 'You against the 7', need: ['bike', 'train'], worth: usd(7000), pay: (J) => (J.data.won ? 7000 : 2000), text: 'Roosevelt Avenue in Queens. Above you the real 7 train, the next one that leaves 74th Street. First to 103rd wins. The train does not know, but it feels it.', at: (J) => J.station(LINE[0]), sum: (J) => (J.data.won ? `${Math.round(J.data.lead)} seconds before the train` : `${Math.round(-J.data.lead)} seconds after the train`),
  async plan(J) { const A = J.app.net.stops[LINE[0]], B = J.app.net.stops[LINE[4]], S = LINE.slice(0, 5).map((id) => J.app.net.stops[id]); if (!A || !B) return null; const pts = []; for (let i = 0; i + 1 < S.length; i++) { let r = null; try { r = await J.ground.route(S[i], S[i + 1]); } catch { /* straight */ } const q = r?.pts || [S[i].x, S[i].y, S[i + 1].x, S[i + 1].y]; for (let k = 0; k < q.length; k += 2) if (!pts.length || Math.hypot(q[k] - pts[pts.length - 2], q[k + 1] - pts[pts.length - 1]) > 2) pts.push(Math.round(q[k] * 10) / 10, Math.round(q[k + 1] * 10) / 10); } return { pts, time: 0, gate: 0 }; },
  steps(J) { const D = J.data, G = gates(D.pts, 170, 60); let tr = null; const wait = (j, n) => { if (!tr || !j.app.live.trains.has(tr.id)) { tr = nextTrain(j); } const now = j.app.live.now(); if (!tr) { n.hint = 'Waiting for the next 7. This is the real one'; return false; } const s = tr.dep - now; n.hint = s > 1 ? `The 7 to Flushing leaves in ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : ''; return s <= 4; };
    return [{ do: 'mount', by: 'bike', ride: { kind: 'ebike' } }, { do: 'go', by: 'bike', to: { x: D.pts[0], y: D.pts[1] }, r: 10, stop: true, goal: 'To 74th Street and Roosevelt', name: 'the start' }, { do: 'wait', check: true, till: wait, text: 'Wait for the train' },
      { do: 'race', by: 'bike', gates: G, r: 11, set() { D.time = 0; D.gate = 0; D.train = 0; }, goal: (j) => `${clock(D.time)}   ${tr?.mark || 'The train is coming'}`, run(j) { const now = j.app.live.now(), t = tr && j.app.live.trains.get(tr.id), w = t?.where?.(now); if (t && w && !D.train) { const T = track(D.pts), s = nearest0(T, t.pos), m = sOf(G, j); tr.mark = m > s ? `You lead by ${Math.round((m - s) * 3.281 / 50) * 50} feet` : `The train leads by ${Math.round((s - m) * 3.281 / 50) * 50} feet`; if (w.i > tr.z || (w.i === tr.z && w.at) || s >= T.len - 15) { D.train = D.time; j.chat([['', 'The 7 is in. You are not. Keep going, for the honor.']]); } } return D.time > 1200 ? 'The next train is already here.' : null; },
        last(j) { const t = tr && j.app.live.trains.get(tr.id), times = t?.times?.[tr.z], arr = times?.[0] ?? 0; D.lead = D.train ? D.train - D.time : Math.max(1, arr - j.app.live.now()); D.won = !D.train; return true; } }]; },
  style: [['Faster than the MTA', (J) => J.data.won], ['Stayed on', (J) => !J.stat.crash && !J.stat.fall]] };
function nearest0(T, p) { let b = 0, bd = 1e9; const o = {}, x = p?.[0] ?? p?.x, y = p?.[1] ?? p?.y; for (let s = 0; s <= T.len; s += 12) { T.at(s, o); const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; b = s; } } return b; }
export const RACE = [...RACES.map(make), seven];
export { others, course, nearest, clock, sOf, nth, LINE };
