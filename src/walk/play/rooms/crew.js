// The people in a room: who stands behind the counter, who waits, sits, looks at the goods, comes in and leaves again. They are play.cast people who know the way round the furniture.
import { pathOf } from './path.js';
import { into, out } from './doors.js';
import * as S from './stock.js';
const SIT = 0.46; // how far the hips of a sitting body come down (people/index.js)
/** play, the door's place d, the built room r. low: fewer of them. */
export function createCrew(play, d, r, { trade, layout, low = false, seed = 0.5, night = false, home = false, stay = false, z = d.z }) {
  let s = (seed * 1e6) | 0 || 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, turn = Math.atan2(d.ty, d.tx), list = [], spots = (k) => r.spots.filter((q) => q.kind === k), grid = r.grid, line = spots('line').sort((a, b) => a.n - b.n), seats = spots('sit').map((q) => ({ ...q, who: null })), looks = spots('look'), out0 = [], eats = S.eats(trade); let come = 6 + rnd() * 10, serveT = 5, calls = 0, live = true;
  const place = (q, u, v) => { const p = out(d, u, v); q.x = p[0]; q.y = p[1]; };
  function add(spot, move, o = {}) { const p = play.cast.add({ heading: turn + (spot.a ?? 0), move, seed: rnd(), street: false, z: z + (spot.kind === 'sit' ? (spot.z || SIT) - SIT : 0), ...o }); place(p, spot.x, spot.y); p.spot = spot; p.u = spot.x; p.v = spot.y; list.push(p); return p; }
  /** Walks him along a way round the shelves; then he turns to `a` and does `move`. */
  async function send(p, u, v, a = null, move = 'stand') { const id = (p.trip = (p.trip || 0) + 1), at = [p.u, p.v], way = pathOf(grid, at, [u, v]); if (!way) return false; p.z = z; p.rest = 'stand'; for (const [x, y] of way) { const w = out(d, x, y); if (!(await p.go(w[0], w[1], { near: 0.12 })) || p.trip !== id || !live) return false; p.u = x; p.v = y; } if (a != null) p.turn(turn + a); p.rest = p.move = move; return true; }
  const staff = spots('staff').sort((a, b) => (a.work || 0) - (b.work || 0)), name = S.ROLE[layout] || 'Clerk'; if (!home) staff.slice(0, low ? 1 : 3).forEach((q, i) => { const p = add(q, q.sit ? 'sit' : q.work ? 'work' : 'stand', { name: i && !q.host ? '' : name }); p.staff = true; p.first = !i; });
  const clerk = list.find((p) => p.first) || null, busy = night ? 0.5 : 1;
  if (!home) {
    const n = Math.min(line.length, Math.floor(rnd() * (low ? 2.2 : 3.6) * busy)); for (let i = 0; i < n; i++) { const p = add(line[i], ['stand', 'text', 'pocket', 'bag'][Math.floor(rnd() * 4)]); p.place = i; }
    let sat = 0; const most = low ? 3 : 9, share = layout === 'gym' ? 0.6 : 0.42 * busy; for (const q of seats) if (sat < most && rnd() < share) { const p = add(q, 'sit'); p.rest = p.move = ['sit', 'sit', 'sitread', 'sit'][Math.floor(rnd() * 4)]; q.who = p; p.seat = true; sat++; }
    for (const q of looks) if (list.length < (low ? 6 : 16) && rnd() < 0.45 * busy) { const p = add(q, 'stand'); p.browse = 4 + rnd() * 9; }
    for (const q of spots('sport')) if (rnd() < 0.5) { const p = add(q, q.move || 'run'); p.fixed = true; p.speed = q.move === 'run' || !q.move ? 2.6 : 0; p.sport = p.speed; }
  }
  const free = (q) => !list.some((p) => p.spot === q && !p.leave), after = (sec, f) => out0.push([sec, f]);
  /** Out of the door and a few steps along the street, then he is one of the many. */
  async function go(p) { p.spot = null; p.browse = 0; if (p.seat) { p.seat = false; for (const q of seats) if (q.who === p) q.who = null; p.z = z; } if (!(await send(p, r.door, r.niche + 0.5))) { p.trip++; } calls++; const w = out(d, r.door, -0.7), side = rnd() < 0.5 ? -1 : 1, w2 = out(d, r.door + side * 5, -1.4); await p.go(w[0], w[1], { near: 0.2 }); calls--; if (!live) return; await p.go(w2[0], w2[1], { near: 0.4 }); p.leave = true; const i = list.indexOf(p); if (i >= 0) list.splice(i, 1); }
  async function enter() { if (list.length > (low ? 6 : 15)) return; const q = line.find((l) => free(l)), look = looks.filter(free), to = q && (!look.length || rnd() < 0.6) ? q : look[Math.floor(rnd() * look.length)]; if (!to) return; const side = rnd() < 0.5 ? -1 : 1, p = play.cast.add({ move: 'stand', seed: rnd(), street: false, z, heading: turn, gone: 1 }); place(p, r.door + side * 5.5, -1.5); p.gone = 0; p.spot = to; p.u = r.door; p.v = r.niche + 0.5; list.push(p); const a = out(d, r.door, -0.8), b = out(d, r.door, r.niche + 0.5); if (!(await p.go(a[0], a[1], { near: 0.2 }))) return; calls++; const ok = await p.go(b[0], b[1], { near: 0.2 }); calls--; if (!ok || !live) return; if (to.kind === 'line') p.place = to.n; else p.browse = 5 + rnd() * 9; await send(p, to.x, to.y, to.a, 'stand'); }
  return {
    list, clerk, seats, /** how many of them are passing through the door now */ get passing() { return calls; },
    say(text) { if (clerk) clerk.say(text); else play.ui.say(name, text); },
    face() { if (clerk && !clerk.seat) clerk.turn(play.me); }, back() { if (clerk?.spot) clerk.turn(turn + clerk.spot.a); },
    update(dt, inside) {
      for (let i = out0.length - 1; i >= 0; i--) if ((out0[i][0] -= dt) < 0) out0.splice(i, 1)[0][1](); if (home) return; for (const p of list) if (p.sport) p.speed = p.sport;
      if ((serveT -= dt) < 0) { serveT = 9 + rnd() * 12; const p = list.find((q) => q.place === 0 && q.move === 'stand' && !q.goal); if (p) { p.place = -1; const w = seats.find((q) => !q.who && q.z < 0.6), stay = eats && w && rnd() < 0.4; if (stay) { w.who = p; send(p, w.x, w.y + (w.chair ? 0 : 0), null).then((ok) => { if (!ok) return void go(p); place(p, w.x, w.y); p.u = w.x; p.v = w.y; p.spot = w; p.seat = true; p.z = z + (w.z || SIT) - SIT; p.heading = turn + w.a; p.rest = p.move = 'sit'; after(40 + rnd() * 60, () => go(p)); }); } else go(p); } for (const q of list) if (q.place > 0 && !list.some((o) => o.place === q.place - 1)) { q.place--; const t = line[q.place]; q.spot = t; send(q, t.x, t.y, t.a, 'stand'); } }
      for (const p of list) if (p.browse > 0 && !p.goal && (p.browse -= dt) <= 0) { p.browse = 5 + rnd() * 10; const L = looks.filter(free); if (stay && !L.length) continue; if (!stay && (rnd() < 0.2 || !L.length)) go(p); else { const q = L[Math.floor(rnd() * L.length)]; p.spot = q; send(p, q.x, q.y, q.a, ['stand', 'read', 'text'][Math.floor(rnd() * 3)]); } }
      if (!stay && (come -= dt) < 0) { come = (night ? 22 : 11) + rnd() * 16; enter(); }
    },
    /** They make room for the player. q = [x, y] in the world. */
    bump(q, r0) { for (const p of list) { const dx = q[0] - p.x, dy = q[1] - p.y, D = Math.hypot(dx, dy) || 0.01, o = r0 + 0.2 - D; if (o <= 0 || p.seat || p.v < 0) continue; q[0] += (dx / D) * o * 0.8; q[1] += (dy / D) * o * 0.8; if (p.staff || p.fixed || p.goal) continue; const side = p.seed < 0.5 ? 0.7 : -0.7, k = Math.min(0.02, o * 0.5), x = p.x + (-dx / D + (dy / D) * side) * k, y = p.y + (-dy / D - (dx / D) * side) * k, [u, v] = into(d, x, y), i = Math.floor(u / 0.2), j = Math.floor(v / 0.2); if (i > 0 && j > 0 && i < grid.n && j < grid.m && grid.a[j * grid.n + i]) { p.x = x; p.y = y; p.u = u; p.v = v; } } }, // whoever is leaned on takes a step aside
    nearest(x, y, m = 1.6) { let b = null, bd = m; for (const p of list) { const D = Math.hypot(p.x - x, p.y - y); if (D < bd) { bd = D; b = p; } } return b; },
    remove() { live = false; for (const p of list) { p.leave = true; p.gone = 1; p.trip = (p.trip || 0) + 1; p.goal?.done?.(false); p.goal = null; } list.length = 0; },
  };
}
