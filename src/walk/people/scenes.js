// People who are busy where they are: talking in small groups, waiting for the bus, sitting on benches, buying lunch at a cart, looking into shop windows, taking pictures on the squares.
// Where they stand follows from the street itself, so the same corner has the same habits; how many there are follows the hour and the weather.
const TAU = Math.PI * 2, Z = 0.15;
const hash = (a, b, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };

/** The people of one square of the street: [{ x, y, z, heading, move, need }]; need = share of the usual crowd from which on this spot is taken. */
export function plan(c, { kerb, blocked }) {
  const out = [], P = c.props, add = (x, y, heading, move, need, more) => out.push({ x, y, z: Z, heading, move, need, seed: hash(x, y, heading), ...more }), g = [0, 0], turned = (o, a, u, v) => [o[0] + Math.cos(a) * u - Math.sin(a) * v, o[1] + Math.sin(a) * u + Math.cos(a) * v];
  const free = (x, y) => kerb(x, y, g) > 0.6 && !blocked(x, y) && !(c.posts || []).some((v, i, A) => i % 3 === 0 && Math.hypot(v - x, A[i + 1] - y) < A[i + 2] + 0.35);
  for (let i = 0; i < P.benches.length; i += 4) { const o = [P.benches[i], P.benches[i + 1]], a = P.benches[i + 2], r = hash(...o); for (const [k, v] of [[0, -0.62], [1, 0.02], [2, 0.66]]) { const q = hash(...o, k + 1); if (q > 0.42) continue; const [x, y] = turned(o, a, -0.02, v + (r - 0.5) * 0.12); add(x, y, a + (q - 0.17) * 0.5, q < 0.16 ? 'sitread' : 'sit', 0.25 + q * 2, { seat: true }); } }
  for (let i = 0; i < P.shelters.length; i += 4) {
    const o = [P.shelters[i], P.shelters[i + 1]], a = P.shelters[i + 2]; for (let k = 0; k < 4; k++) { const q = hash(...o, k + 5); if (q > 0.4) continue; const [x, y] = turned(o, a, -0.09, -0.5 + k * 0.62); add(x, y, a, q < 0.2 ? 'sitread' : 'sit', 0.2 + q * 1.8, { seat: true }); }
    for (let k = 0; k < 3; k++) { const q = hash(...o, k + 11); if (q > 0.62) continue; const [x, y] = turned(o, a, 0.62 + 0.5 * hash(...o, k), -1.7 + k * 1.55 + q * 0.5); if (kerb(x, y, g) > 0.45) add(x, y, a + (q < 0.3 ? 1.3 : -0.4) * (k - 1 || 0.6), ['read', 'stand', 'cold'][Math.floor(q * 4.8) % 3], 0.3 + q); }
  }
  for (const t of c.carts || []) { // the seller behind the counter, a short line in front of it
    const o = [t[0], t[1]], a = t[3], n = Math.floor(hash(...o, 3) * 4.2); const [vx, vy] = turned(o, a, -0.12, -0.1); add(vx, vy, a + Math.PI, 'work', 0.35, { z: Z + 0.27, small: true, fixed: true });
    for (let k = 0; k < n; k++) { const q = hash(...o, k + 21), [x, y] = turned(o, a, -1.3 - 0.78 * k, 0.12 + (q - 0.5) * 0.3); if (!free(x, y)) break; add(x, y, a + (q - 0.5) * 0.5, k ? ['read', 'stand', 'cold'][Math.floor(q * 3)] : 'stand', 0.45 + k * 0.14); }
  }
  const F = c.fronts; let groups = 0; for (let i = 0; i < F.length; i += 11) {
    const ax = F[i], ay = F[i + 1], dx = F[i + 2] - ax, dy = F[i + 3] - ay, l = Math.hypot(dx, dy), shop = F[i + 6] > 0, r = hash(ax, ay, 7); if (l < 5) continue; const nx = dy / l, ny = -dx / l, f = 0.2 + 0.6 * hash(ax, ay, 8), at = (u, d) => [ax + dx * u + nx * d, ay + dy * u + ny * d], out2 = Math.atan2(ny, nx);
    if (r < (shop ? 0.16 : 0.05) && groups < 3) { // two or three people talking: one speaks, the others face them
      const [x, y] = at(f, 1.55 + hash(ax, ay, 9) * 0.5); if (free(x, y) && kerb(x, y, g) > 1.7) { groups++; const n = hash(ax, ay, 10) < 0.68 ? 2 : 3, a0 = hash(ax, ay, 11) * TAU, id = `${c.i},${c.j},${i}`; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, R = n === 2 ? 0.46 : 0.6; add(x + Math.cos(a) * R, y + Math.sin(a) * R, a + Math.PI + (n === 2 ? 0.22 : 0), 'listen', 0.3 + r * 3, { talk: id, turn: k, of: n }); } continue; }
    }
    if (r > 0.955 - (shop ? 0.05 : 0)) { const [x, y] = at(f, 0.42); if (free(x, y)) add(x, y, out2 + (r - 0.95) * 6, hash(ax, ay, 12) < 0.6 ? 'read' : 'cold', 0.35 + hash(ax, ay, 13) * 0.5); }
    else if (shop && r > 0.80) { const [x, y] = at(f, 0.95); if (free(x, y)) add(x, y, out2 + Math.PI + (r - 0.87) * 5, r > 0.88 ? 'stand' : 'cold', 0.5 + hash(ax, ay, 14) * 0.5); }
  }
  return out;
}

/** Groups on a square: friends talking, somebody posing for a photo, people who wait and look around. open: x, y pairs of places on it; hot: how busy the spot is, 0 .. 1. */
export function square(c, open, hot, { kerb, blocked }) {
  const out = [], P = c.posts || [], g = [0, 0], free = (x, y) => { if (kerb(x, y, g) < 1 || blocked(x, y)) return false; for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - x, P[i + 1] - y) < P[i + 2] + 0.4) return false; for (const p of out) if (Math.hypot(p.x - x, p.y - y) < 0.75) return false; return true; };
  const add = (x, y, heading, move, need, more) => out.push({ x, y, z: Z, heading, move, need, seed: hash(x, y, heading), ...more });
  for (let i = 0; i < open.length && out.length < 26; i += 2) {
    const r = hash(open[i], open[i + 1], 51) / (0.012 + 0.10 * hot); if (r > 1) continue; const x = open[i] + (hash(open[i], open[i + 1], 52) - 0.5) * 2, y = open[i + 1] + (hash(open[i], open[i + 1], 53) - 0.5) * 2, a0 = hash(x, y, 54) * TAU, kind = hash(x, y, 55), need = 0.28 + r * 0.8;
    if (kind < 0.46) { const n = kind < 0.24 ? 2 : kind < 0.39 ? 3 : 4, R = 0.34 + n * 0.09, id = `s${c.i},${c.j},${i}`, A = []; for (let k = 0; k < n; k++) A.push([x + Math.cos(a0 + (k / n) * TAU) * R, y + Math.sin(a0 + (k / n) * TAU) * R]); if (A.every((q) => free(...q))) A.forEach((q, k) => add(...q, a0 + (k / n) * TAU + Math.PI + (n === 2 ? 0.22 : 0), 'listen', need, { talk: id, turn: k, of: n })); }
    else if (kind < 0.74) { const d = 1.9 + hash(x, y, 56) * 1.1, u = x + Math.cos(a0) * d, v = y + Math.sin(a0) * d; if (!free(x, y) || !free(u, v)) continue; add(x, y, a0, 'photo', need); add(u, v, a0 + Math.PI, kind < 0.6 ? 'stand' : 'photo', need); if (kind > 0.64) { const e = u - Math.sin(a0) * 0.55, f = v + Math.cos(a0) * 0.55; if (free(e, f)) add(e, f, a0 + Math.PI + 0.12, 'stand', need); } }
    else if (free(x, y)) add(x, y, a0, ['read', 'stand', 'cold', 'photo', 'stand'][Math.floor(kind * 191) % 5], need);
  } return out;
}

export function createScenes({ streets, me, make, low, hours, env, ground, heat }) {
  const all = new Map(), list = [], MAX = low ? 14 : 72, FAR = low ? 48 : 95; let t = 0, next = 0;
  streets.on.add.push((c) => all.set(`${c.i},${c.j}`, { c, people: null })); streets.on.drop.push((c) => all.delete(`${c.i},${c.j}`));
  function fill(s) { const r = ground?.find(s.c.ox + 58, s.c.oy + 58); s.people = [...plan(s.c, streets), ...(r ? square(s.c, ground.spots(r).open, heat(s.c.ox + 58, s.c.oy + 58)[0], streets) : [])].map((q) => { const p = make(q.seed); Object.assign(p, { ...q, top: 0, v: 0, speed: 0, busy: q.move, ox: q.x, oy: q.y }); if (q.small) p.h = Math.min(p.h, 0.92); p.ph = q.seed; if (q.move === 'cold' && p.style !== 'pocket' && !p.female) p.move = p.busy = 'stand'; return p; }); }
  return {
    list, get all() { return all; },
    update(ctx) {
      t += Math.min(0.1, ctx.dt); const now = performance.now(); if (now >= next) { // who is there: looked at again a few times a second
        next = now + 300; list.length = 0; const crowd = hours() * (ctx.env?.wet > 0.4 || env?.wet > 0.4 ? 0.5 : 1); for (const s of all.values()) { if (Math.hypot(s.c.ox + 58 - me.x, s.c.oy + 58 - me.y) > FAR + 82) continue; if (!s.people) { fill(s); break; } for (const p of s.people) { if (p.need > crowd + 0.25) continue; p.d = Math.hypot(p.x - me.x, p.y - me.y); if (p.d < FAR) list.push(p); } } list.sort((a, b) => a.d - b.d); if (list.length > MAX) list.length = MAX;
      }
      const back = Math.min(1, ctx.dt * 1.1); for (const p of list) if (p.x !== p.ox || p.y !== p.oy) { if (Math.hypot(me.x - p.ox, me.y - p.oy) > 0.95) { p.x += (p.ox - p.x) * back; p.y += (p.oy - p.y) * back; if (Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy) < 0.004) { p.x = p.ox; p.y = p.oy; } } } // whoever made room for you comes back
      for (const p of list) if (p.talk) { const k = Math.floor(t / (4.6 + p.seed * 0) + hash(p.of, p.talk.length)) % p.of; p.move = k === p.turn ? 'talk' : 'listen'; }
    },
  };
}
