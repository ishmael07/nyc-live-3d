// People who are busy where they are: talking in small groups, waiting for the bus, sitting on benches, in line at a cart, smoking at an office door, hailing a cab, locking a bicycle,
// looking into shop windows; on the squares friends, people who take pictures of each other, a guide with a tour group, a busker with listeners.
// Where they stand follows from the street itself, so the same corner has the same habits; how many there are follows the hour and the weather.
import { stage } from './gear.js';
import { tradesmen } from './trade.js';
import { part } from './cast.js';
import { year } from '../../year.js';
const TAU = Math.PI * 2, Z = 0.15;
const hash = (a, b, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };

/** The people of one square of the street: [{ x, y, z, heading, move, need }]; need = share of the usual crowd from which on this spot is taken, fair: not in the rain. hot: how busy the place is by nature, 0 .. 1. */
export function plan(c, { kerb, blocked }, hot = 0) {
  const out = [], P = c.props, add = (x, y, heading, move, need, more) => out.push({ x, y, z: Z, heading, move, need, seed: hash(x, y, heading), ...more }), g = [0, 0], turned = (o, a, u, v) => [o[0] + Math.cos(a) * u - Math.sin(a) * v, o[1] + Math.sin(a) * u + Math.cos(a) * v];
  const free = (x, y) => kerb(x, y, g) > 0.6 && !blocked(x, y) && !(c.posts || []).some((v, i, A) => i % 3 === 0 && Math.hypot(v - x, A[i + 1] - y) < A[i + 2] + 0.35);
  for (let i = 0; i < P.benches.length; i += 4) { const o = [P.benches[i], P.benches[i + 1]], a = P.benches[i + 2], r = hash(...o); const Q = [1, 2, 3].map((k) => hash(...o, k)), two = Q[1] > 0.42 || hash(...o, 41) > 0.7 ? -1 : Q[0] <= 0.42 ? 0 : Q[2] <= 0.42 ? 1 : -1; /* two side by side who know each other */ for (const [k, v] of [[0, -0.62], [1, 0.02], [2, 0.66]]) { const q = Q[k]; if (q > 0.42) continue; const pair = two >= 0 && (k === two || k === two + 1), [x, y] = turned(o, a, -0.02, v + (r - 0.5) * 0.12); add(x, y, a + (pair ? (k === two ? 0.3 : -0.3) : (q - 0.17) * 0.5), pair ? 'sitlisten' : q < 0.16 ? 'sitread' : 'sit', 0.25 + (pair ? Math.min(Q[two], Q[two + 1]) : q) * 2, { seat: true, fair: true, ...(pair && { talk: `b${c.i},${c.j},${i}`, turn: k - two, of: 2, tune: r }) }); } }
  for (let i = 0; i < P.shelters.length; i += 4) {
    const o = [P.shelters[i], P.shelters[i + 1]], a = P.shelters[i + 2]; for (let k = 0; k < 4; k++) { const q = hash(...o, k + 5); if (q > 0.4) continue; const [x, y] = turned(o, a, -0.09, -0.5 + k * 0.62); add(x, y, a, q < 0.2 ? 'sitread' : 'sit', 0.2 + q * 1.8, { seat: true }); }
    for (let k = 0; k < 3; k++) { const q = hash(...o, k + 11); if (q > 0.62) continue; const [x, y] = turned(o, a, 0.62 + 0.5 * hash(...o, k), -1.7 + k * 1.55 + q * 0.5); if (kerb(x, y, g) > 0.45) add(x, y, a + (q < 0.3 ? 1.3 : -0.4) * (k - 1 || 0.6), ['read', 'wait', 'cold', 'callstand', 'wait'][Math.floor(q * 8) % 5], 0.3 + q); }
  }
  for (const t of c.carts || []) { // the seller behind the counter and the line in front of it, longer where many people work, bent along the sidewalk where it gets long
    const o = [t[0], t[1]], a = t[3], n = Math.min(8, Math.floor(hash(...o, 3) * 4.2 + hot * 5)), turn = hash(...o, 4) < 0.5 ? 1 : -1; const [vx, vy] = turned(o, a, -0.12, -0.1); add(vx, vy, a + Math.PI, 'work', 0.35, { z: Z + 0.27, small: true, fixed: true, as: hash(...o, 6) < 0.6 ? 'vendor' : null });
    let px = 0, py = 0; for (let k = 0; k < n; k++) { const q = hash(...o, k + 21), m = Math.max(0, k - 2), [x, y] = turned(o, a, -1.3 - 0.78 * Math.min(k, 2) - 0.12 * Math.min(1, m), 0.12 + (q - 0.5) * 0.3 + turn * 0.74 * m); if (!free(x, y)) break; add(x, y, (k ? Math.atan2(py - y, px - x) : a) + (q - 0.5) * 0.6, k ? ['read', 'stand', 'cold', 'folded', 'read', 'stand'][Math.floor(q * 6)] : 'stand', 0.42 + k * 0.07); px = x; py = y; }
  }
  for (let i = 0; i < P.racks?.length; i += 4) { // somebody locks the bicycle that cycles.js has put at this rack
    const x = P.racks[i], y = P.racks[i + 1], h = P.racks[i + 2], r = hash(x, y), side = r * 7.13 % 1 <= 0.36 ? 1 : r * 13.7 % 1 <= 0.36 ? -1 : 0, q = hash(x, y, 31); if (!side || q > 0.07 + 0.12 * hot) continue; const u = x + Math.cos(h) * side * 0.66, v = y + Math.sin(h) * side * 0.66; if (kerb(u, v, g) > 0.15 && !blocked(u, v)) add(u, v, h + (side > 0 ? Math.PI : 0), 'lock', 0.3 + q * 3, { fair: true });
  }
  const met = new Set(); for (let i = 0; i < (P.signals?.length || 0) && hot > 0.35; i += 6) { // where it is busy a traffic agent stands at the corner, one at a junction
    const n = P.signals[i + 4]; if (met.has(n) || hash(n, 3, 71) > 0.12 + 0.35 * hot) continue; const x = P.signals[i], y = P.signals[i + 1], a = P.signals[i + 2]; for (const [u, v] of [[-1, 0.5], [-1, -0.5], [0.4, 1.1], [0.4, -1.1]]) { const p = turned([x, y], a, u, v); if (!free(...p)) continue; met.add(n); add(...p, a + (hash(n, 4, 72) - 0.5) * 1.6, ['akimbo', 'stand', 'folded', 'stand'][Math.floor(hash(n, 5, 73) * 4)], 0.45, { as: 'crossing', fixed: true }); break; }
  }
  const F = c.fronts; let groups = 0; for (let i = 0; i < F.length; i += 11) {
    const ax = F[i], ay = F[i + 1], dx = F[i + 2] - ax, dy = F[i + 3] - ay, l = Math.hypot(dx, dy), shop = F[i + 6] > 0, r = hash(ax, ay, 7); if (l < 5) continue; const nx = dy / l, ny = -dx / l, f = 0.2 + 0.6 * hash(ax, ay, 8), at = (u, d) => [ax + dx * u + nx * d, ay + dy * u + ny * d], out2 = Math.atan2(ny, nx);
    if (r < (shop ? 0.16 : 0.05) && groups < 3) { // two or three people talking: one speaks, the others face them
      const [x, y] = at(f, 1.55 + hash(ax, ay, 9) * 0.5); if (free(x, y) && kerb(x, y, g) > 1.7) { groups++; const n = hash(ax, ay, 10) < 0.68 ? 2 : 3, a0 = hash(ax, ay, 11) * TAU, id = `${c.i},${c.j},${i}`; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, R = n === 2 ? 0.46 : 0.6; add(x + Math.cos(a) * R, y + Math.sin(a) * R, a + Math.PI + (n === 2 ? 0.22 : 0), 'listen', 0.3 + r * 3, { talk: id, turn: k, of: n, tune: hash(ax, ay, 15) }); } continue; }
    }
    const office = !shop && F[i + 4] > 28 && l > 9, k = hash(ax, ay, 16); if (office && k < 0.08 + 0.24 * hot) { // out for a cigarette, alone or with a colleague
      const [x, y] = at(f, 0.75), two = k < 0.04 + 0.14 * hot; if (free(x, y)) { const a = two ? Math.atan2(dy, dx) : out2 + (r - 0.5) * 0.9; add(x, y, a - (two ? 0.25 : 0), 'smoke', 0.4 + k * 0.5); if (two) { const u = x + Math.cos(a) * 0.95, v = y + Math.sin(a) * 0.95; if (free(u, v)) add(u, v, a + Math.PI + 0.2, k * 40 % 1 < 0.5 ? 'smoke' : 'listen', 0.45 + k * 0.5); } continue; }
    }
    if (k > 0.985 - 0.045 * hot) { // at the edge of the road, an arm up for a cab
      let d = 1.4; while (d < 9 && kerb(...at(f, d), g) > 0.55) d += 0.3; const [x, y] = at(f, d), [u, v] = at(f, d + 3); if (d < 9 && kerb(x, y, g) > 0.2 && kerb(u, v, g) < -1 && !blocked(x, y) && !(c.posts || []).some((q, j, A) => j % 3 === 0 && Math.hypot(q - x, A[j + 1] - y) < A[j + 2] + 0.4)) { add(x, y, out2 + (r < 0.5 ? 0.8 : -0.8), 'hail', 0.35 + (1 - k) * 6); continue; }
    }
    if (r > 0.955 - (shop ? 0.05 : 0)) { const [x, y] = at(f, 0.42); if (free(x, y)) add(x, y, out2 + (r - 0.95) * 6, ['read', 'callstand', 'read', 'cold', 'read', 'cold', 'akimbo'][Math.floor(hash(ax, ay, 12) * 7)], 0.35 + hash(ax, ay, 13) * 0.5); }
    else if (shop && r > 0.80) { const [x, y] = at(f, 0.95); if (free(x, y)) add(x, y, out2 + Math.PI + (r - 0.87) * 5, r > 0.92 ? 'folded' : r > 0.88 ? 'stand' : 'cold', 0.5 + hash(ax, ay, 14) * 0.5); }
  }
  return out;
}

/** Groups on a square or in a street without cars: friends talking, somebody posing for a photo, people who wait and look around, and where it is busy a tour group and a busker. open: x, y pairs of places on it; hot: how busy the spot is, 0 .. 1; lane: true where there are no cars and so no kerb to keep away from. */
export function square(c, open, hot, { kerb, blocked, lane }) {
  const out = [], P = c.posts || [], g = [0, 0], n = open.length / 2, near = (A, m, x, y, d) => { for (let i = 0; i < A.length; i += m) if (Math.hypot(A[i] - x, A[i + 1] - y) < A[i + 2] + d) return true; return false; };
  const free = (x, y) => { if (blocked(x, y) || (kerb(x, y, g) < 1 && !lane?.(x, y)) || near(P, 3, x, y, 0.4)) return false; for (const p of out) if (Math.hypot(p.x - x, p.y - y) < 0.75) return false; return true; };
  const add = (x, y, heading, move, need, more) => out.push({ x, y, z: Z, heading, move, need, seed: hash(x, y, heading), fair: true, ...more });
  /** Somebody who is watched, at the first of a few places with room around it: turned so that the others have the most of it. */
  const act = (salt, move, count, r0, r1, arc, need, does, as) => {
    for (let t = 0; t < 14; t++) { const i = Math.floor(hash(c.i, c.j, salt + t) * n) * 2, x = open[i], y = open[i + 1]; if (!free(x, y) || out.some((p) => Math.hypot(p.x - x, p.y - y) < r1 + 1.4)) continue; const a = hash(x, y, salt) * TAU, A = [];
      for (let k = 0; k < count * 2 && A.length < count; k++) { const b = a + ((k + 0.5 + (hash(x, y, k + 60) - 0.5) * 0.7) / count - (k < count ? 0 : 1) - 0.5) * arc, R = k < count ? r0 + hash(x, y, k + 80) * 0.7 : r1 - hash(x, y, k + 90) * 0.6, u = x + Math.cos(b) * R, v = y + Math.sin(b) * R; if (free(u, v) && !A.some((q) => Math.hypot(q[0] - u, q[1] - v) < 0.62)) A.push([u, v, b + Math.PI, k]); }
      if (A.length < count * 0.6) continue; add(x, y, a, move, need, { fixed: true, as }); for (const [u, v, h, k] of A) add(u, v, h + (hash(u, v, 3) - 0.5) * 0.5, does[Math.floor(hash(u, v, 4) * does.length)], need + 0.02 * k, move === 'guitar' ? { song: hash(x, y, 6), claps: hash(u, v, 5) < 0.82 } : undefined); return; }
  };
  if (hot > 0.3 && n > 24) { act(200, 'guide', 7 + Math.floor(hash(c.i, c.j, 57) * 6), 1.7, 3.2, 3.4, 0.4, ['listen', 'gaze', 'stand', 'photo', 'gaze', 'cold', 'listen', 'read']); if (hash(c.i, c.j, 58) < 0.35 + hot * 0.4) act(300, 'guitar', 5 + Math.floor(hash(c.i, c.j, 59) * 5), 2.5, 4, 2.6, 0.45, ['stand', 'cold', 'stand', 'photo', 'listen', 'stand'], 'music'); }
  if (year.date.getMonth() === 11 && hot > 0.4 && n > 16 && hash(c.i, c.j, 61) < 0.3 + hot * 0.4) act(400, 'pose', 3 + Math.floor(hash(c.i, c.j, 62) * 3), 1.5, 2.6, 1.7, 0.35, ['photo', 'stand', 'photo', 'listen'], 'santa'); // before Christmas a Santa stands on the busy squares
  for (let m = 0, step = n > 9 ? 7919 % n || 1 : 1; m < n && out.length < 46; m++) { const i = ((m * step) % n) * 2;
    const r = hash(open[i], open[i + 1], 51) / (0.012 + 0.10 * hot); if (r > 1) continue; const x = open[i] + (hash(open[i], open[i + 1], 52) - 0.5) * 2, y = open[i + 1] + (hash(open[i], open[i + 1], 53) - 0.5) * 2, a0 = hash(x, y, 54) * TAU, kind = hash(x, y, 55), need = 0.28 + r * 0.8;
    if (kind < 0.46) { const n = kind < 0.24 ? 2 : kind < 0.39 ? 3 : 4, R = 0.34 + n * 0.09, id = `s${c.i},${c.j},${i}`, A = []; for (let k = 0; k < n; k++) A.push([x + Math.cos(a0 + (k / n) * TAU) * R, y + Math.sin(a0 + (k / n) * TAU) * R]); if (A.every((q) => free(...q))) A.forEach((q, k) => add(...q, a0 + (k / n) * TAU + Math.PI + (n === 2 ? 0.22 : 0), 'listen', need, { talk: id, turn: k, of: n, tune: hash(x, y, 57) })); }
    else if (kind < 0.76) { const d = 1.9 + hash(x, y, 56) * 1.1, u = x + Math.cos(a0) * d, v = y + Math.sin(a0) * d; if (!free(x, y) || !free(u, v)) continue; add(x, y, a0, 'photo', need); add(u, v, a0 + Math.PI, kind < 0.62 ? 'pose' : 'photo', need); if (kind > 0.56 && kind < 0.68) { const e = u - Math.sin(a0) * 0.5, f = v + Math.cos(a0) * 0.5; if (free(e, f)) add(e, f, a0 + Math.PI + 0.12, kind < 0.62 ? 'pose' : 'stand', need); } } // one takes the picture, one or two stand for it
    else if (free(x, y)) add(x, y, a0, ['read', 'stand', 'cold', 'gaze', 'photo', 'gaze', 'callstand', 'akimbo', 'stand'][Math.floor(kind * 191) % 9], need);
  } return out;
}

export function createScenes({ streets, me, make, low, hours, env, ground, heat }) {
  const all = new Map(), list = [], MAX = low ? 14 : 72, FAR = low ? 48 : 95, more = [], byD = (a, b) => a.d - b.d, clamp = (x, a, b) => Math.max(a, Math.min(b, x)); let t = 0, next = 0, rain = false, damp = 0; stage.still = list;
  streets.on.add.push((c) => all.set(`${c.i},${c.j}`, { c, people: null })); streets.on.drop.push((c) => { const k = `${c.i},${c.j}`; for (const p of all.get(k)?.people || []) { p.leave = true; p.d = 1e9; } all.delete(k); });
  /** Who stands in one square of the map. False while the ground is not known yet. */
  function fill(s) {
    const r = ground?.find(s.c.ox + 58, s.c.oy + 58), hot = heat ? heat(s.c.ox + 58, s.c.oy + 58)[0] : 0; if (r && ground.calm && !ground.calm(r)) return false; const L = []; for (const q of [...plan(s.c, streets, hot), ...(r ? square(s.c, ground.spots(r).open, hot, { kerb: streets.kerb, blocked: (x, y) => streets.blocked(x, y) || !!ground.sea?.(x, y), lane: ground.lane }) : [])]) {
      L.push(one(q, L)); } for (const p of L) if (p.talk) p.crew = L.filter((o) => o.talk === p.talk); s.people = L; return true;
  }
  /** Somebody for a place of the plan. L: who is there already. */
  function one(q, L) {
    const near = (d) => L.some((o) => o.as && o.as === q.as && Math.abs(o.x - q.x) < d && Math.abs(o.y - q.y) < d), look = near(45) ? null : part(q.as); /* the same man is not at two carts of a corner */ let p = null; for (let k = 0; k < 6; k++) { p = make((q.seed + k * 0.1371) % 1, look); if (!L.some((o) => o.set === p.set && Math.abs(o.x - q.x) < 25 && Math.abs(o.y - q.y) < 25)) break; } // nobody has a double next to him
    Object.assign(p, { ...q, top: 0, v: 0, speed: 0, busy: q.move, ox: q.x, oy: q.y, luck: hash(q.x, q.y, 71), open: 0, on: false, leave: false, gone: 1 }); if (!q.seat && !q.small && !q.raised) p.z = streets.height?.(q.x, q.y) ?? q.z; if (q.small) p.h = Math.min(p.h, 0.92); p.ph = q.seed; if (q.move === 'cold' && p.style !== 'pocket' && !p.female) p.move = p.busy = 'stand'; if (q.tall < 1) p.h = Math.min(p.h, q.tall); return p;
  }
  /** The small carts and tables come later than the street and go in the evening, and with them whoever sells there and whoever looks at the wares. */
  function market(s, hot) {
    const { c } = s, had = s.sold || new Map(), now = new Map(), free = (x, y) => streets.kerb(x, y) > 0.6 && !streets.blocked(x, y) && !(c.posts || []).some((v, i, A) => i % 3 === 0 && Math.hypot(v - x, A[i + 1] - y) < A[i + 2] + 0.2); s.trade = c.trade;
    for (const t of c.trade) { const k = `${t[0].toFixed(1)},${t[1].toFixed(1)},${t[9].kind}`; if (now.has(k)) continue; const old = had.get(k); if (old) { now.set(k, old); continue; } const L = []; for (const q of tradesmen(t, free, hot)) L.push(one(q, [...s.people, ...L])); now.set(k, L); s.people.push(...L); }
    for (const [k, L] of had) if (!now.has(k)) { for (const p of L) { p.leave = true; p.d = 1e9; } s.people = s.people.filter((p) => !L.includes(p)); } s.sold = now;
  }
  return {
    list, get all() { return all; },
    update(ctx) {
      const dt = Math.min(0.1, ctx.dt), W = ctx.weather || ctx.env || {}; t += dt; rain = W.rain > 0.25; damp += clamp((rain || W.snow > 0.3 ? 1 : 0) - damp, -dt / 20, dt / 20); if (streets.near < 1) damp = Math.round(damp); const now = performance.now(); if (now >= next) { // who is there: looked at again a few times a second
        let todo = null, far = 1e9; const crowd = hours() * (1 - 0.45 * damp); more.length = 0; for (const s of all.values()) { const D = Math.hypot(s.c.ox + 58 - me.x, s.c.oy + 58 - me.y); if (!s.people) { if (D < FAR + 82 && D < far && !(s.wait > now)) { far = D; todo = s; } continue; } if (s.c.trade && s.trade !== s.c.trade && D < FAR + 82) market(s, heat ? heat(s.c.ox + 58, s.c.oy + 58)[0] : 0); for (const p of s.people) { p.d = Math.hypot(p.x - me.x, p.y - me.y); if (p.d < FAR && p.need <= crowd + 0.25 && !(p.fair && damp > p.luck * 0.9 + 0.05)) more.push(p); else if (p.on) p.leave = true; } }
        if (todo && !fill(todo)) todo.wait = now + 500; next = now + (todo ? 40 : 300); more.sort(byD); for (let i = 0; i < more.length; i++) { const p = more[i]; if (i >= MAX) { p.leave = true; continue; } p.leave = false; if (!p.on) { p.on = true; p.gone = 1; list.push(p); } } // they come and go dot by dot, like everybody in the street
        let n = 0; for (const p of list) { const off = p.d > FAR || Math.cos(Math.atan2(p.y - me.y, p.x - me.x) - me.yaw) < 0.3; if (p.leave && (p.gone >= 1 || off)) { p.on = false; continue; } if (off && !p.leave) p.gone = 0; list[n++] = p; } list.length = n; // whom you do not see is simply there when you turn round
      }
      const back = Math.min(1, ctx.dt * 1.1); for (const p of list) if (p.x !== p.ox || p.y !== p.oy) { if (Math.hypot(me.x - p.ox, me.y - p.oy) > 0.95) { p.x += (p.ox - p.x) * back; p.y += (p.oy - p.y) * back; if (Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy) < 0.004) { p.x = p.ox; p.y = p.oy; } } } // whoever made room for you comes back
      for (const p of list) { if (p.talk) { const x = t / 5.2 + (p.tune || 0) * 40, n = Math.floor(x + 0.32 * Math.sin(x * 2.1)), k = (n * 7 + (n >> 1)) % p.of, own = k === p.turn; p.move = p.seat ? (own ? 'sittalk' : 'sitlisten') : own ? 'talk' : 'listen'; if (p.talked !== n) { p.talked = n; const to = own ? (k + 1 + (n % Math.max(1, p.of - 1))) % p.of : k; for (const o of p.crew || []) if (o.turn === to) p.pal = o; } } // everybody looks at the one who speaks, and he at one of them
        else if (p.song !== undefined && p.claps) { const x = (t + p.song * 60) % 58; p.move = x > 50.5 + p.luck && x < 57 + p.luck * 0.9 ? (p.luck > 0.9 ? 'cheer' : 'clap') : p.busy; } } // the song is over
      stage.still = list; for (const p of list) { p.felt = Math.max(0, Math.min(1, (p.felt ?? (rain ? 1 : 0)) + (rain ? 1 : -1) * ctx.dt / (0.6 + 2.4 * ((p.luck * 7.3) % 1)))); /* not all in the same moment */ const up = p.felt > 0.5 && p.luck < 0.55 && !p.seat && !p.fixed && p.busy !== 'smoke' && p.busy !== 'hail'; p.open = up ? Math.min(1, p.open + ctx.dt * 2) : Math.max(0, p.open - ctx.dt * 1.6); if (up) p.move = 'shelter'; else if (p.move === 'shelter') p.move = p.busy; } // umbrellas go up
    },
  };
}
