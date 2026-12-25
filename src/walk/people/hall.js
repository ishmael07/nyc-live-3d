// People in the hall between the street and the trains. They come down from the street, hold a card to the reader, push through a turnstile and go on to the platforms; the load of a train comes up all at once and
// leaves; some stand before the map, at the machines, or wait for somebody. All places are metres in the hall: l across, s along, the turnstiles at s = 0 (src/live/station.js, buildHall).
import { pushed } from '../../live/gates.js';

const { min, max, abs, hypot, atan2, sign, PI } = Math, clamp = (x, a, b) => max(a, min(b, x)), wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
/** How full a station is by the hour of New York, 1 at its fullest. */
export const RUSH = [0.16, 0.1, 0.06, 0.06, 0.1, 0.28, 0.55, 0.95, 1, 0.8, 0.6, 0.6, 0.66, 0.66, 0.7, 0.82, 0.95, 1, 0.92, 0.75, 0.6, 0.5, 0.4, 0.26];
const hourOf = (t) => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }) % 24;

/** The way through a hall: points [l, s] from the street to the trains (in) or back; k: number of the turnstile; u, v: 0 to 1, who walks more to the left or right. h: the hall, end: a stair down or a passage. */
export function wayOf(h, k, end, u = 0.5, inwards = true) {
  const g = h.gates[k], e = (u - 0.5), U = h.up, P = [[U.l + e * (U.w - 1.1), h.S0 - 3.9], [U.l + e * (U.w - 1.1), h.S0 + 0.5], [clamp(g * 0.6 + U.l * 0.4 + e * 1.2, -2.3, 2.3), (h.S0 - 1.5) / 2], [g, -1.55], [g, -0.72], [g, 0.72], [g, 1.5]];
  if (end.sd) P.push([clamp(end.sd * 2.6, -2.7, 2.7), end.s - 0.2 + e * 0.6], [end.sd * (h.W + 0.6), end.s + e * 0.9], [end.trigger + end.sd * 0.6, end.s + e * 0.9]);
  else { const l = end.l + e * (end.w - 1.1), m = clamp(l, -2.75, 2.75); if (abs(l) > 2.75) P.push([m, 7.6]); P.push([l, h.S1 - 0.7], [l, h.S1 + 3.9]); }
  return inwards ? P : P.reverse();
}
export function createHallCrowd({ make, me, inside, low = false, sound = null, clock = Date.now, rnd = Math.random }) {
  const list = [], MOST = low ? 7 : 17; let hall = null, wait = 0, train = 0, load = 0, gap = 0, busy = 0.5, hour = -1, T = [];
  const go = (p, tx, ty, v, dt, stop) => { const dx = tx - p.x, dy = ty - p.y, d = hypot(dx, dy); if (d < stop) return true; p.speed += (v - p.speed) * min(1, dt * 4); const m = min(d, p.speed * dt); p.x += (dx / d) * m; p.y += (dy / d) * m; p.heading = wrap(p.heading + clamp(wrap(atan2(dy, dx) - p.heading), -5 * dt, 5 * dt)); p.move = p.speed < 0.12 ? 'stand' : p.style === 'text' ? 'walk' : p.style || 'walk'; return false; };
  const put = (p) => { p.z = inside.world.height(p.x, p.y); p.under = true; p.hall = true; };
  // the turnstile that costs the least: the way to it, who is before it, and most of all who comes towards one
  const lane = (l, inwards) => { let b = 0, c = 1e9; hall.gates.forEach((g, k) => { let q = abs(g - l) * 0.5 + rnd() * 0.8 + ((g > 0) === inwards ? 0 : 0.7); for (const p of list) if (p.lane === k && p.k < p.route.length - 2) q += p.inwards === inwards ? 1.1 : 4; if (q < c) { c = q; b = k; } }); return b; };
  function add(inwards, share = 0) {
    if (list.length >= MOST) return; const ends = [...hall.downs, ...(rnd() < 0.25 ? hall.ways : [])], end = ends[Math.floor(rnd() * ends.length)], u = rnd(), k = lane(inwards ? 0 : end.l || 0, inwards), way = wayOf(hall, k, end, u, inwards), p = make(); Object.assign(p, { route: way, k: 1, lane: k, inwards, v: 1.12 + rnd() * 0.42, speed: 1, tap: inwards ? 0.22 + rnd() * 0.5 : 0, state: 'walk', stuck: 0, fixed: false });
    let i = 1, x = way[0]; if (share > 0) { i = 1 + Math.floor(share * (way.length - 2)); const a = way[i - 1], b = way[i], t = (share * (way.length - 2)) % 1; x = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (abs(x[1]) < 1.6) x = way[(i = 2)]; } p.k = i; p.x = hall.X + x[0]; p.y = hall.Y + x[1]; p.heading = atan2(way[i][1] - x[1], way[i][0] - x[0]); if (list.some((q) => hypot(q.x - p.x, q.y - p.y) < 0.6)) return; put(p); list.push(p);
  }
  function stand() { // before the map, at a machine, beside a column with the phone
    const spots = [[-hall.W + 1.15, -4.78, PI, 'read'], [-hall.W + 1.3, -7.1, PI, 'stand'], [-hall.W + 1.3, -8.2, PI, 'stand'], [-hall.W + 1.1, 1.35, PI, 'wait'], [2.95, 5.5, -PI / 2, 'read'], [-2.95, 7.1, 0.3, 'cold'], [3.0, -8.9, 2.4, 'read']]; const n = Math.round((low ? 2 : 4) * (0.5 + busy * 0.6)); for (let i = 0; i < n; i++) { const [l, s, a, move] = spots.splice(Math.floor(rnd() * spots.length), 1)[0]; if (hypot(hall.X + l - me.x, hall.Y + s - me.y) < 1.4) continue; const p = make(); Object.assign(p, { x: hall.X + l, y: hall.Y + s, heading: a + (rnd() - 0.5) * 0.3, move, speed: 0, state: 'stand', left: 15 + rnd() * 90, route: null, lane: -1 }); p.face = p.heading; put(p); list.push(p); }
  }
  function begin(h, routes) { hall = h; list.length = 0; T = []; busy = RUSH[(hour = hourOf(clock()))] * clamp(0.45 + routes * 0.08, 0.45, 1); wait = 1 + rnd() * 2; train = 6 + rnd() * 40; load = 0; stand(); const n = Math.round((low ? 3 : 7) * (0.35 + busy * 0.75)); for (let i = 0; i < n; i++) add(rnd() < 0.55, rnd()); }
  return {
    list, get hall() { return hall; }, wayOf,
    update(dt) {
      const S = inside.state, h = S?.kind === 'hall' ? S.hall : null; if (h !== hall) { if (hall) hall.crowd = null; list.length = 0; hall = null; if (h) begin(h, h.count || 3); } if (!hall || !(dt > 0)) return; dt = min(dt, 0.1);
      if ((wait -= dt) < 0) { wait = (0.7 + rnd() * 1.6) * (low ? 3.4 : 1.9) / max(0.12, busy); add(true); } if ((train -= dt) < 0) { train = 40 + rnd() * 70; load = Math.round((low ? 4 : 11) * (0.3 + busy * 0.8) * (0.6 + rnd() * 0.6)); } if (load > 0 && (gap -= dt) < 0) { gap = 0.45 + rnd() * 0.9; load--; add(false); }
      T.length = 0; const X = hall.X, Y = hall.Y;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; if (p.folk) continue; if (p.dead || p.gone) { list.splice(i, 1); continue; }
        if (p.state === 'stand') { p.speed = 0; if (!p.fixed && (p.left -= dt) < 0) { const k = lane(p.x - X, true), end = hall.downs[Math.floor(rnd() * hall.downs.length)], way = wayOf(hall, k, end, rnd()); const past = p.y - Y > 0; Object.assign(p, { state: 'walk', route: past ? [[p.x - X, p.y - Y], ...way.slice(7)] : [[p.x - X, p.y - Y], ...way.slice(2)], k: 1, lane: past ? -1 : k, inwards: true, v: 1.2, tap: past ? 0 : 0.4 }); } continue; }
        const l = p.x - X, s = p.y - Y, q = p.route[p.k], near = abs(s) < 1.7; let v = p.v * (s < hall.S0 || s > hall.S1 ? 0.62 : near ? 0.8 : 1), side = 0;
        // who walks before somebody waits for him; in the open one makes a little room to the right
        const hx = Math.cos(p.heading), hy = Math.sin(p.heading); for (let j = -1; j < list.length; j++) { const o = j < 0 ? me : list[j]; if (o === p) continue; const dx = o.x - p.x, dy = o.y - p.y; if (abs(dx) > 1.6 || abs(dy) > 1.6) continue; const a = dx * hx + dy * hy, b = -dx * hy + dy * hx; if (a < 0 || a > 1.25 || abs(b) > 0.5) continue; const on = (o.heading === undefined ? 0 : Math.cos(wrap(o.heading - p.heading))) > 0.3; if (near) { if (a < 0.95 && (on || j < 0 || o.lane === p.lane)) v = min(v, max(0, (a - 0.55) * 2)); } else { side += (b > 0 ? -1 : 1) * (1.25 - a) * 0.55; if (on && a < 0.8) v = min(v, max(0.25, (o.speed || 0) * 0.95)); } }
        if (p.inwards && p.lane >= 0 && s > -1.05 && s < -0.6 && p.tap > 0) { v = 0; p.tap -= dt; p.move = 'stand'; if (p.tap <= 0) sound?.('tap', p, 0.35); }
        let tx = X + q[0], ty = Y + q[1]; if (side && !near && p.k < p.route.length - 1) { tx += hy * side; ty -= hx * side; const c = clamp(tx - X, -hall.W + 0.5, hall.W - 0.5); tx = X + c; }
        for (const o of list) if (o !== p) { const dx = p.x - o.x, dy = p.y - o.y; if (abs(dx) > 0.5 || abs(dy) > 0.5) continue; const d = hypot(dx, dy) || 0.01, w = (0.5 - d) * min(1, dt * 5); if (w <= 0) continue; if (near || o.lane === p.lane && abs(o.y - Y) < 1.7) { if (o.inwards === p.inwards && dy * (p.inwards ? 1 : -1) < 0) v = min(v, 0.1); } else { p.x += (dx / d) * w; p.y += (dy / d) * w; } }
        const x0 = p.x, y0 = p.y; if (v <= 0.01) { p.speed *= max(0, 1 - dt * 7); p.move = 'stand'; } else if (go(p, tx, ty, v, dt, near ? 0.08 : 0.35)) { if (++p.k >= p.route.length) { list.splice(i, 1); continue; } }
        if (p.lane >= 0 && abs(s) < 0.6) { const t = pushed(p.y - Y); if (t > 0 && t < 1) T[p.lane] = t; } p.stuck = hypot(p.x - x0, p.y - y0) < 0.08 * dt ? p.stuck + dt : 0; if (p.stuck > 9) { list.splice(i, 1); continue; } put(p);
      }
      hall.crowd = T;
    },
    /** You do not walk through them: both give way, in a way through a turnstile only forwards and back. q = [x, y] of the player, changed in place. */
    bump(q, r) { for (const p of list) { const dx = q[0] - p.x, dy = q[1] - p.y; if (abs(dx) > 0.7 || abs(dy) > 0.7) continue; const d = hypot(dx, dy) || 0.01, over = r + 0.2 - d; if (over <= 0) continue; const tight = hall && abs(p.y - hall.Y) < 1, own = p.state === 'stand' ? 0.15 : 0.5; if (!tight) { q[0] += (dx / d) * over * (1 - own); p.x -= (dx / d) * over * own; } q[1] += (dy / d) * over * (1 - own); p.y -= (dy / d) * over * own; } },
    reset() { if (hall) hall.crowd = null; list.length = 0; hall = null; },
  };
}
