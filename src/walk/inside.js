// Everything that is not the street: station halls, platforms, and the inside of live trains and buses.
// Each is a `world` for the player (height, collide, clear). Platforms are walked in track coordinates: s along the line, l to the right of our track.
import { pushed } from '../live/gates.js';
import * as THREE from 'three';
import { coming } from '../live/tubes.js'; import { tunnelled } from '../live/apart.js';
import { Path } from '../live/network.js';
import { carClass, consist } from '../vehicles/fleet.js';
import { carLayout, lookOf } from '../vehicles/trains.js';
import { busRoom } from '../vehicles/hero-buses.js';
import { seatPlan } from '../vehicles/seats.js';
import { GOING, RISE, FIRST } from '../live/fittings.js';
import { TREAD, TOP as PAVED, depth as depthAt, world as onStairs, local as toStairs } from './ground/pits.js';

const HALL_Z = -7, FARE = '$3.00', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), R = 0.3, STAIR = 0.175 / 0.3, UNDER = -1.2;

export function createInside({ app, me, walk, doors, nav, outdoors }) {
  const { net, live, bus, tunnel, sc, env, struct } = app, st = tunnel.stations, A = [0, 0, 0], B = [0, 0, 0], o = {}, F = {}, dirV = new THREE.Vector3();
  let S = null, busy = false, paid = false, saidRide = '', gates = [], cars = [];
  const street = { kind: 'street' }, nice = (s) => (s || '').replace(/-/g, '–'), routesOf = (s) => s.r.filter((r) => !/X$/.test(r));
  const go = (fn) => { if (busy) return; busy = true; app.dip(() => { try { if (walk.active) fn(); } finally { busy = false; } walk.view.snap(); return () => walk.active && walk.inside && !walk.view.settled; }); }; // who has gone back to the map meanwhile stays there. And it stays dark until everything of the new place can be drawn: else the signs and posters come in one after the other
  // ---------------------------------------------------------------- track coordinates
  function frame(path, x, y, s, out) { for (let k = 0; k < 5; k++) { path.point(s - 1.5, A); path.point(s + 1.5, B); const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; out.tx = (B[0] - A[0]) / L; out.ty = (B[1] - A[1]) / L; const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, e = (x - mx) * out.tx + (y - my) * out.ty; out.l = (x - mx) * out.ty - (y - my) * out.tx; out.z = (A[2] + B[2]) / 2; s += e; if (Math.abs(e) < 0.004) break; } out.s = s; return out; }
  const place = (path, s, l) => { path.point(s - 1.5, A); path.point(s + 1.5, B); const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, tx = (B[0] - A[0]) / L, ty = (B[1] - A[1]) / L; return { x: (A[0] + B[0]) / 2 + ty * l, y: (A[1] + B[1]) / 2 - tx * l, z: (A[2] + B[2]) / 2, h: Math.atan2(ty, tx) }; };
  function stopPath(id, dir) { const w = net.way(id, dir); if (w.length < 2) return null; const path = new Path(net, w, dir); return { path, i: path.ids.indexOf(id) }; }
  const setIn = (v) => { if (walk.inside !== v) { walk.inside = v; app.cityVisible(); app.relight(); walk.view.snap(); } };
  // push a point out of a box in (l, s)
  const out4 = (q, l0, l1, s0, s1, r) => { const a = l0 - r, b = l1 + r, c = s0 - r, d = s1 + r; if (q.l <= a || q.l >= b || q.s <= c || q.s >= d) return false; const m = Math.min(q.l - a, b - q.l, q.s - c, d - q.s); if (m === q.l - a) q.l = a; else if (m === b - q.l) q.l = b; else if (m === q.s - c) q.s = c; else q.s = d; return true; };
  const cut = (ax, ay, bx, by, x0, x1, y0, y1) => { let t0 = 0, t1 = 1; for (const [a, d, p, q] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) { if (Math.abs(d) < 1e-9) { if (a <= p || a >= q) return 1; continue; } let u = (p - a) / d, v = (q - a) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return 1; } return t0; };

  // ---------------------------------------------------------------- the hall
  const halls = new Map();
  function hallOf(id) {
    const bin = (o) => { o.group.removeFromParent(); for (const m of o.group.children) m.geometry.dispose(); o.free(); }; let h = halls.get(id); if (h) { halls.delete(id); if (h.relit()) { halls.set(id, h); return h; } bin(h); } /* its light went to another place: build it anew */
    const s = net.stops[id], P = ['N', 'S'].map((d) => ({ d, p: stopPath(id, d) })).filter((q) => q.p), c = net.cross(id), z = P[0] ? P[0].p.path.point(P[0].p.path.at[P[0].p.i], [0, 0, 0]) : [0, 0, -13], rise = z[2] > 3, label = (d) => s.dl?.[d] || { N: 'Northbound', S: 'Southbound' }[d], heads = (d) => (s.h?.[d] || []).slice(0, 2).map(nice).join(' · '), bullets = routesOf(s).slice(0, 5).map((r) => ({ r })), ar = { a: rise ? -Math.PI / 2 : Math.PI / 2 };
    const one = P.length > 1 && (c ? c.pl.length === 1 : P[0].p.path.side(P[0].p.i) === 'L'), downs = one ? [{ dir: 'N', both: true, items: [...bullets, { t: `${label('N')} & ${label('S')}` }, ar] }] : P.map(({ d }) => ({ dir: d, items: [...bullets, { t: label(d), two: heads(d) }, ar] }));
    const ways = Object.entries(net.stops).filter(([k, q]) => k !== id && q.c === s.c && q.r.length).map(([k, q]) => ({ id: k, items: [...routesOf(q).slice(0, 6).map((r) => ({ r })), { t: q.n === s.n ? 'Transfer' : nice(q.n) }, { a: -Math.PI / 2 }] })).slice(0, 4);
    const b = st.buildHall(id, { downs, ways, day: env.altDeg > -3 ? 1 : 0, rise, routes: [s, ...ways.map((w) => net.stops[w.id])].flatMap(routesOf) }), group = new THREE.Group(); for (const m of [...b.meshes.meshes([0, 0, 0]), ...b.arms.meshes]) group.add(m); group.visible = false; sc.scene.add(group);
    h = { ...b, id, group, X: 0, Y: 0, count: bullets.length + ways.length * 2 }; halls.set(id, h); while (halls.size > 4) { const [k, old] = halls.entries().next().value; if (old === S?.hall) break; halls.delete(k); bin(old); } return h;
  }
  const hallWorld = {
    room: 2.7, get top() { const h = S.hall, s = me.y - h.Y; return HALL_Z + (s < h.S0 || s > h.S1 ? h.floor + 2.3 + hallWorld.climb(s) : h.H); },
    climb(s) { const h = S.hall; return s < h.S0 ? (h.S0 - s) * STAIR * (h.rise ? -1 : 1) : s > h.S1 ? (s - h.S1) * STAIR * (h.rise ? 1 : -1) : 0; },
    height(x, y) { return HALL_Z + S.hall.floor + hallWorld.climb(y - S.hall.Y); },
    /** The step as it is drawn, for the feet: the player himself goes up and down on a plane. */
    tread(x, y) { const h = S.hall, s = y - h.Y, a = s < h.S0 ? h.S0 - s : s - h.S1; return HALL_Z + h.floor + (a > 0 ? Math.min(17, Math.floor(a / GOING) + 1) * RISE * (s < h.S0 === !h.rise ? 1 : -1) : 0); },
    collide(q, r) { const h = S.hall, p = { l: q[0] - h.X, s: q[1] - h.Y }, s0 = p.s; let hit = false; for (let k = 0; k < 2; k++) for (const b of h.boxes) hit = out4(p, b[0], b[1], b[2], b[3], Math.min(r, 0.27)) || hit;
      if (walk.hallFolk) { const w = [p.l + h.X, p.s + h.Y]; walk.hallFolk.bump(w, r); p.l = w[0] - h.X; p.s = w[1] - h.Y; }
      if (Math.abs(s0) < 0.95 && Math.abs(p.s - s0) > 1e-5) { const d = h.gates.reduce((a, g) => (Math.abs(g - p.l) < Math.abs(a) ? g - p.l : a), 9); if (Math.abs(d) < 0.56) p.l += Math.sign(d) * Math.min(Math.abs(d), 0.022); } // walked into the front of a turnstile: over to the way through beside it
      p.s = clamp(p.s, h.S0 - 4.4, h.S1 + 4.4); q[0] = p.l + h.X; q[1] = p.s + h.Y; return hit; },
    clear(ax, ay, bx, by) { const h = S.hall, s = ay - h.Y, t = by - h.Y, lo = h.S0 + 0.35, hi = h.S1 - 0.35; let f = 1; if (s > lo && t < lo) f = (s - lo) / (s - t); else if (s < hi && t > hi) f = (hi - s) / (t - s); /* who is in the hall is seen from the hall, not through the beam over its door */ for (const b of h.boxes) if (!b[4]) f = Math.min(f, cut(ax - h.X, ay - h.Y, bx - h.X, by - h.Y, b[0], b[1], b[2], b[3])); return f; },
  };
  function hall(id, { at = 'street', x, y, door, from, dir } = {}) {
    leave(); const h = hallOf(id), s = net.stops[id]; h.X = x ?? s.x; h.Y = y ?? s.y; h.group.position.set(h.X, h.Y, HALL_Z); h.group.visible = true; S = { kind: 'hall', hall: h, id, door, side: 1 }; tunnel.hide(); struct.setRide(false); walk.hall = true; setIn(true);
    let l = 0, q = h.S0 + 3.1, a = Math.PI / 2; if (at === 'platform') { const d = h.downs.find((k) => k.both || k.dir === dir) || h.downs[0]; l = d.l; q = h.S1 - 3.1; a = -Math.PI / 2; } else if (at === 'way') { const w = h.ways.find((k) => k.id === from) || h.ways[0]; if (w) { l = w.trigger - w.sd * 1.6; q = w.s; a = w.sd > 0 ? Math.PI : 0; } }
    S.side = Math.sign(q) || 1; me.place(h.X + l, h.Y + q, HALL_Z + h.floor, a); walk.place = { kind: 'station', id, title: nice(s.n), sub: 'Station hall' };
  }
  function inHall() {
    const h = S.hall, l = me.x - h.X, s = me.y - h.Y; { const T = h.crowd ? h.crowd.slice() : [], k = Math.abs(s) < 0.6 && me.z < HALL_Z + h.floor + 0.22 ? h.gates.findIndex((g) => Math.abs(g - l) < 0.42) : -1; if (k >= 0) T[k] = pushed(s); h.arms.turn(T); } // whoever goes through takes the arms along
    const side = s > 0.7 ? 1 : s < -0.7 ? -1 : S.side; if (side !== S.side) { S.side = side; if (side > 0 && !paid) { paid = true; if (!(me.z > HALL_Z + h.floor + 0.22 && walk.play?.law?.leap?.())) app.toast(walk.play?.goods?.tap?.() || `Tapped in. ${FARE}`); } }
    if (s < h.S0 - 2.2) return go(() => toStreet(S.door)); if (s > h.S1 + 2.2) { const d = h.downs.reduce((a, b) => (Math.abs(b.l - l) < Math.abs(a.l - l) ? b : a)); return go(() => platform(S.id, d.dir)); }
    for (const w of h.ways) if (l * w.sd > w.trigger * w.sd && Math.abs(s - w.s) < 1.3) { const { X, Y } = h, from = S.id; return go(() => hall(w.id, { at: 'way', from, x: X, y: Y })); }
  }

  // ---------------------------------------------------------------- platforms
  const stripOf = (p, sec) => sec.pl[p.j] || sec.pl[0], midOf = (p) => (p.a + p.b) / 2;
  function stairOf(p, open) { const w = open ? Math.min(1.9, p.b - p.a - 2.3) : Math.min(2, p.b - p.a - 2.8); return w < (open ? 0.9 : 1.1) ? null : { w, x: open ? (p.w > 0 ? p.b - w / 2 - 0.06 : p.w < 0 ? p.a + w / 2 + 0.06 : midOf(p)) : p.w > 0 ? p.b - w / 2 : p.w < 0 ? p.a + w / 2 : midOf(p) }; }
  function gateAt(x, y, deep) { for (const g of gates) { const c = Math.cos(g.h), s = Math.sin(g.h), dx = x - g.x, dy = y - g.y, u = dx * c + dy * s, v = (-dx * s + dy * c) * g.sg; if (Math.abs(u - g.u) < g.half - (deep ? 0 : 0.18) && v < g.hw + 0.62 && v > g.hw - 1.2) return { g, u, v, c, s }; } return null; }
  const platWorld = {
    get room() { return 2.6; }, get top() { return S.open ? null : S.z + (S.up ? 6.6 : 4.35); },
    onStair(q) { if (S.open) return null; const sec = tunnel.section(q.s), p = sec && stripOf(S, sec), t = p && stairOf(p, false), a = q.s - S.at; return t && Math.abs(q.l - t.x) < t.w / 2 + 0.05 && Math.abs(a) > 23.9 && Math.abs(a) < 30.6 ? Math.abs(a) - 24 : null; },
    height(x, y) { frame(S.path, x, y, S.s, F); const k = platWorld.onStair(F); return F.z + S.floor + (k != null && S.up ? Math.max(0, k + 0.25) * STAIR : 0); },
    tread(x, y) { frame(S.path, x, y, S.s, F); const k = platWorld.onStair(F); return F.z + S.floor + (k != null && S.up ? Math.min(21, Math.floor((k - FIRST) / GOING) + 1) * RISE : 0); },
    collide(q, r) {
      const lane = gateAt(q[0], q[1], S.lane); S.lane = null;
      if (lane && lane.v < lane.g.hw + 0.3) { const { g, c, s } = lane, u = clamp(lane.u, g.u - g.half + 0.27, g.u + g.half - 0.27), v = lane.v * g.sg; q[0] = g.x + c * u - s * v; q[1] = g.y + s * u + c * v; S.lane = g; if (lane.v < g.hw - 0.28) S.enter = g; return false; }
      frame(S.path, q[0], q[1], S.s, o); const s0 = o.s, l0 = o.l; o.s = clamp(o.s, S.at - S.half + 1.7, S.at + S.half - 1.7); const sec = tunnel.section(o.s), p = sec && sec.pl.length ? stripOf(S, sec) : S.strip; if (!p) return false; S.strip = p; const a = o.s - S.at, L = S.lay, rr = 0.25;
      const t = stairOf(p, S.open); if (t) { const g = Math.sign(a) || 1, m = Math.abs(a); if (S.open) out4(o, t.x - t.w / 2, t.x + t.w / 2, S.at + (g > 0 ? 20 : -S.foot), S.at + (g > 0 ? S.foot : -20), rr);
        else if (S.up || (m > 23.7 && m < 24.6 && Math.abs(o.l - t.x) < t.w / 2 - 0.12)) { S.up = m > 23.6 && m < 30.4; if (S.up) { o.l = clamp(o.l, t.x - t.w / 2 + 0.3, t.x + t.w / 2 - 0.3); o.s = S.at + g * Math.min(m, 28.6); } } else out4(o, t.x - t.w / 2 - 0.12, t.x + t.w / 2 + 0.12, S.at + (g > 0 ? 24 : -30.7), S.at + (g > 0 ? 30.7 : -24), rr); }
      if (!S.up) {
        const k = Math.round(a / L.step); if (Math.abs(k * L.step) < L.len) for (const x of L.cols(p)) out4(o, x - L.r, x + L.r, S.at + k * L.step - L.r, S.at + k * L.step + L.r, 0.2);
        L.standing(p, (b, x, ha, hl) => { if (Math.abs(b - a) < 3) out4(o, x - hl, x + hl, S.at + b - ha, S.at + b + ha, 0.19); });
      }
      const ea = p.w < 0 ? r : 0.12, eb = p.w > 0 ? r : 0.12; if (!lane) o.l = clamp(o.l, p.a + ea, p.b - eb); const ds = o.s - s0, dl = o.l - l0; q[0] += o.tx * ds + o.ty * dl; q[1] += o.ty * ds - o.tx * dl; return Math.abs(ds) + Math.abs(dl) > 1e-4;
    },
    clear(ax, ay, bx, by) {
      let f = 1; const a = frame(S.path, ax, ay, S.s, {}), b = frame(S.path, bx, by, S.s, {}), sec = tunnel.section(a.s); if (sec && !S.open) { const lo = sec.lo + 0.12, hi = sec.hi - 0.12; if (b.l > hi && b.l !== a.l) f = Math.min(f, Math.max(0, (hi - a.l) / (b.l - a.l))); if (b.l < lo && b.l !== a.l) f = Math.min(f, Math.max(0, (a.l - lo) / (a.l - b.l))); const p = stripOf(S, sec), t = p && stairOf(p, false); if (t && !S.up) for (const g of [1, -1]) f = Math.min(f, cut(a.l, a.s, b.l, b.s, t.x - t.w / 2 - 0.1, t.x + t.w / 2 + 0.1, S.at + (g > 0 ? 25 : -30.7), S.at + (g > 0 ? 30.7 : -25))); }
      if (S.open && S.strip) { const t = stairOf(S.strip, true); if (t) for (const g of [1, -1]) f = Math.min(f, cut(a.l, a.s, b.l, b.s, t.x - t.w / 2 - 0.1, t.x + t.w / 2 + 0.1, S.at + (g > 0 ? 19.8 : -S.foot - 0.2), S.at + (g > 0 ? S.foot + 0.2 : -19.8))); }
      for (const c of cars) { const k = Math.cos(c.h), s = Math.sin(c.h), w = (x, y) => [(x - c.x) * k + (y - c.y) * s, -(x - c.x) * s + (y - c.y) * k], [p, q] = w(ax, ay), [u, v] = w(bx, by); f = Math.min(f, cut(p, q, u, v, -c.l / 2, c.l / 2, -c.w / 2, c.w / 2)); } return f;
    },
  };
  // what the camera has to keep clear of on a platform: columns, posts and screens, hanging signs and clocks (layout() in src/live/station.js)
  const seen = { of: null, a: 0, l: 0, o: { posts: [], boxes: [], hang: [] } }; platWorld.things = (x, y) => {
    frame(S.path, x, y, S.s, F); const a = F.s - S.at, o = seen.o, L = S.lay, p = S.strip; if (seen.of === S && seen.p === p && Math.abs(seen.a - a) < 1) return o; seen.of = S; seen.p = p; seen.a = a; o.posts.length = o.boxes.length = o.hang.length = 0; if (!p) return o;
    for (let k = Math.ceil((a - 8) / L.step); k * L.step < a + 8; k++) if (Math.abs(k * L.step) < L.len) for (const q of L.cols(p)) { const w = place(S.path, S.at + k * L.step, q); o.posts.push(w.x, w.y, L.r, w.z + 4.4); }
    L.standing(p, (q, x, ha, hl, top) => { if (top < 2 || Math.abs(q - a) > 9) return; const w = place(S.path, S.at + q, x); if (hl < 0.2) o.posts.push(w.x, w.y, hl, w.z + S.floor + top); else o.boxes.push({ x: w.x, y: w.y, h: w.h, l: ha * 2, w: hl * 2, top: w.z + S.floor + top }); });
    const m = midOf(p); L.overhead(p, (q, wide, lo, hi) => { if (Math.abs(q - a) < 9) { const w = place(S.path, S.at + q, m); o.hang.push({ x: w.x, y: w.y, h: w.h, l: 0.2, w: wide, lo: w.z + lo, hi: w.z + hi }); } }); return o;
  };
  function setPlat(path, i, dir, s, l) {
    path.point(path.at[i], A); const id = path.ids[i], open = A[2] > UNDER; S = { kind: 'plat', path, i, dir, id, at: path.at[i], half: path.cs[i]?.half || 82, open, z: A[2], foot: A[2] < 3 ? 26 : 23, /* how far from the middle the stairs of an open station reach: up to the house over the tracks, or down through the deck */ s, floor: 1.06, lay: st.layout(id, open), j: 0, strip: null, up: false, tick: 0 };
    walk.hall = false; struct.setRide(open, tunnel); setIn(!open); tunnel.show(path, dir, s, 170, 170); const sec = tunnel.section(s); if (sec?.pl.length) { let b = 1e9; sec.pl.forEach((p, k) => { const d = l == null ? 0 : Math.max(p.a - l, l - p.b, 0); if (d < b) { b = d; S.j = k; } }); S.strip = sec.pl[S.j]; }
    const q = net.stops[id]; walk.place = { kind: 'station', id, title: nice(q.n), sub: 'Platform' }; return sec;
  }
  function platform(id, dir, sg = Math.random() < 0.5 ? -1 : 1) {
    const q = stopPath(id, dir); if (!q) return; leave(); const s = q.path.at[q.i] + sg * (net.stops[id].z > UNDER ? 15.5 : 23.2), sec = setPlat(q.path, q.i, dir, s); // our own track is at 0, the platform on its side
    if (sec?.pl.length) { const right = q.path.side(q.i) !== 'L'; let b = 1e9; sec.pl.forEach((p, k) => { const e = right ? Math.abs(p.a - 1.62) : Math.abs(p.b + 1.62); if (e < b) { b = e; S.j = k; } }); S.strip = sec.pl[S.j]; } const p = S.strip, t = p && stairOf(p, S.open), w = place(q.path, s, p ? (t ? t.x : midOf(p)) : 3.4); me.place(w.x, w.y, w.z + S.floor, sg > 0 ? w.h + Math.PI : w.h);
  }
  function up() { const { id, dir, path } = S, strip = S.strip, right = strip && strip.a > 0, own = path.side(S.i) !== 'L'; const d = strip && Math.abs(strip.w ? (right === own ? 0 : 1) : Math.min(Math.abs(strip.a - 1.62), Math.abs(strip.b + 1.62)) < 0.5 ? 0 : 1) ? (dir === 'N' ? 'S' : 'N') : dir; hall(id, { at: 'platform', dir: d }); }
  function onPlat(now) { frame(S.path, me.x, me.y, S.s, F); S.s = F.s; if (S.enter) { const g = S.enter; S.enter = null; return board(g.tr, g.i); } if (S.up && Math.abs(F.s - S.at) > 27.2) go(up); void now; }

  // ---------------------------------------------------------------- inside a car
  const rooms = new Map();
  function room(cls, cab) {
    const key = cls + cab; let r = rooms.get(key); if (r) return r; const c = carClass(cls), L = lookOf(cls), y = carLayout(c, L, cab), hi = y.hw - 0.085, last = y.doorX[y.doorX.length - 1] + y.dw / 2, xc = cab ? Math.max(last + 0.22, y.xf - 1.45) : y.xf - 0.02, xb = y.xr + 0.02, seats = [], block = [];
    const plan = seatPlan(L, y, cab); for (const e of plan.benches) block.push([e.s, e.p, e.q, 0.5]); for (const e of plan.pairs) block.push([e.s, Math.min(e.x, e.x + e.t * 0.5), Math.max(e.x, e.x + e.t * 0.5), 0.95]);
    for (const q of plan.seats) if (!q.rider) seats.push({ u: q.x, v: q.y, z: y.fl, h: q.a });
    const poles = plan.poles.map((x) => [x, 0]); rooms.set(key, (r = { hw: y.hw, hi, fl: y.fl, zc: y.fl + 2.1, x0: xb + 0.3, x1: xc - 0.3, doorX: y.doorX, dw: y.dw, block, seats, poles, cab })); return r;
  }
  /** Where a car stands: its middle, the way its own front points, and its room. */
  const flips = (tr) => { const f = app.fleetOf(tr); return consist(f.cls, f.cars); }, pose = (tr, i) => { const d = tr._d, c = d.cars[i], k = flips(tr)[i]; return { x: c.x, y: c.y, z: c.z, h: c.heading + (k.flip ? Math.PI : 0), p: c.pitch * (k.flip ? -1 : 1), flip: k.flip, room: room(d.cls, k.cab) }; };
  const toCar = (P, x, y) => { const c = Math.cos(P.h), s = Math.sin(P.h), dx = x - P.x, dy = y - P.y; return [dx * c + dy * s, -dx * s + dy * c]; }, fromCar = (P, u, v) => { const c = Math.cos(P.h), s = Math.sin(P.h); return [P.x + u * c - v * s, P.y + u * s + v * c]; };
  const vehWorld = {
    room: 1.9, get top() { return S.P.z + S.P.room.zc + Math.sin(S.P.p) * 2; },
    height(x, y) { const P = S.P, r = P.room, [u] = toCar(P, x, y); return P.z + r.fl + u * Math.sin(P.p) + (!r.step || u >= r.xs ? 0 : u < r.xs - r.rise ? r.step : r.step / 2); },
    collide(q) {
      const P = S.P, r = P.room; let [u, v] = toCar(P, q[0], q[1]); const u0 = u, v0 = v; S.out = null;
      if (S.kind === 'car') {
        const sg = S.openSide, near = r.doorX.find((x) => Math.abs(u - x) < r.dw / 2 - (S.lane ? 0 : 0.12)); S.lane = false;
        if (near != null && sg && v * sg > r.hi - 0.45) { S.lane = true; u = clamp(u, near - r.dw / 2 + 0.27, near + r.dw / 2 - 0.27); if (v * sg > r.hw + 0.3) S.out = sg; }
        else { u = clamp(u, r.x0, r.x1); let m = r.hi - 0.26; for (const [s, p, q2, d] of r.block) if (s === Math.sign(v) && u > p - 0.12 && u < q2 + 0.12) m = Math.min(m, r.hi - d - 0.12); if (Math.abs(v) > m) { const at = r.doorX.reduce((a, b) => (Math.abs(b - u) < Math.abs(a - u) ? b : a)), e = r.dw / 2 - 0.05; if (Math.abs(v0) < r.hi - 0.2 && Math.abs(u - at) < e + 0.14) u = at + clamp(u - at, -e, e); else v = Math.sign(v) * m; } for (const [x, y] of r.poles) { const d = Math.hypot(u - x, v - y); if (d < 0.2 && d > 1e-4) { u = x + ((u - x) / d) * 0.2; v = y + ((v - y) / d) * 0.2; } } }
      } else { u = clamp(u, r.x0, r.x1); let m = r.hi - 0.28; for (const [s, p, q2, d] of r.rows) if (s === Math.sign(v) && u > p - 0.15 && u < q2 + 0.15) m = Math.min(m, r.hi - d); if (!r.coach) for (const x of r.axles) if (Math.abs(u - x) < r.arch + 0.2 && u > r.xs) m = Math.min(m, r.hi - 0.62); if (u > r.driver - 0.2 && v > 0) m = Math.min(m, 0.02); v = clamp(v, -Math.max(m, 0.02), Math.max(m, 0.02)); }
      const [x, y] = fromCar(P, u, v); q[0] = x; q[1] = y; return Math.abs(u - u0) + Math.abs(v - v0) > 1e-4;
    },
    clear(ax, ay, bx, by) { const P = S.P, r = P.room, [u, v] = toCar(P, ax, ay), [p, q] = toCar(P, bx, by); let f = 1; const lim = (a, b, lo, hi) => { if (b > hi) f = Math.min(f, Math.max(0, (hi - a) / (b - a))); if (b < lo) f = Math.min(f, Math.max(0, (a - lo) / (a - b))); }; lim(u, p, r.x0 - 0.2, r.driver && u < r.driver ? r.driver - 0.12 : r.x1 + 0.2); lim(v, q, -r.hi + 0.1, r.hi - 0.1); return f; },
  };
  const poles = { posts: [], boxes: [], hang: [] }; vehWorld.things = () => { const P = S.P, L = P.room.poles; poles.posts.length = 0; if (L) for (const [u, v] of L) if (Math.abs(u - S.u) < 4) { const [x, y] = fromCar(P, u, v); poles.posts.push(x, y, 0.02, P.z + 4); } return poles; };
  function board(tr, i, u, v = 0) {
    const from = S, P = pose(tr, i); let q = toCar(P, me.x, me.y); if (u != null) q = [u, v]; if (S?.kind !== 'plat') leave(); S = { kind: 'car', tr, i, P, u: q[0], v: q[1], path: tr.path, s: from?.s ?? tr.dist, openSide: 0, lane: u == null }; const [x, y] = fromCar(P, q[0], q[1]); me.x = x; me.y = y; if (u != null) me.z = P.z + P.room.fl;
    const s = () => net.stops[tr.path.ids[tr.where(live.now()).i]]; walk.hall = false;
    walk.place = { kind: 'train', train: tr, get id() { return tr.path.ids[tr.where(live.now()).i]; }, get title() { return `${net.route(tr.route).n} to ${nice(net.stops[tr.last].n)}`; }, get sub() { const w = tr.where(live.now()); return `${w.at || (tr.speed < 0.2 && Math.abs(tr.dist - tr.path.at[w.i]) < 4) ? (tr.speed > 0.6 ? 'Arriving at' : 'At') : 'Next stop'}: ${nice(s().n)}`; } };
  }
  function off(force) { // out of the car onto the platform it stands at
    const { tr } = S, w = tr.where(live.now()), i = force ? tr.path.near(tr.dist) : w.i, q = frame(tr.path, me.x, me.y, S.s, {}); me.seat = null; const sec = setPlat(tr.path, i, tr.dir, clamp(q.s, tr.path.at[i] - 78, tr.path.at[i] + 78), q.l), p = S.strip; if (force || !sec) { const k = place(S.path, S.s, p ? midOf(p) : 3.4); me.place(k.x, k.y, k.z + S.floor, k.h); }
  }
  function inCar(now) {
    const { tr } = S, q = toCar(S.P, me.x, me.y); S.u = q[0]; S.v = q[1]; if (S.out) return off(); if (live.trains.get(tr.id) !== tr) return go(() => { app.toast('This train is out of service'); off(true); });
    const w = tr.where(now); if (w.at && w.i === tr.path.ids.length - 1 && saidRide !== tr.id && tr.speed < 0.2) { saidRide = tr.id; app.toast('Last stop on this train. Everybody please leave the train.'); }
  }
  // buses
  const busPose = (b) => ({ x: b.x, y: b.y, z: 0, h: b.h, p: 0, room: S?.P?.room || busRoom(app.busModelFor(b.id, b.route).id) });
  const heading = (b) => String(app.busDest(b) || '').split(/ via /i)[0]; // "South Ferry Via 7 Av" is too long for a title
  function boardBus(b) { leave(); const room = busRoom(app.busModelFor(b.id, b.route).id), d = room.drs[0]; S = { kind: 'bus', b, P: { ...busPose(b), room }, u: Math.min(room.driver - 0.9, (d.x0 + d.x1) / 2 - 1.5), v: -0.2 }; b.mine = true; walk.riding = b; const [x, y] = fromCar(S.P, S.u, S.v); me.place(x, y, room.fl, S.P.h + Math.PI); walk.place = { kind: 'bus', bus: b, id: b.id, get title() { return `${bus.route(b.route).n || b.route} to ${heading(b)}`; }, get sub() { return b.bell ? 'Stop requested' : (b.vis ?? b.speed) < 0.4 ? 'Stopped' : 'Moving'; } }; const fare = walk.play?.goods?.tap?.('bus'); if (fare) app.toast(fare); }
  function offBus() { const { P, b } = S, r = P.room, i = r.drs.length > 1 && S.u < (r.drs[0].x0 + r.drs[1].x1) / 2 ? 1 : 0, d = r.drs[i], [x, y] = fromCar(P, (d.x0 + d.x1) / 2, -r.hw - 1.5), h = b.h; toStreet(null, { x, y, heading: h - Math.PI / 2 }); }

  // ---------------------------------------------------------------- the street again
  function foot(d) { const c = Math.cos(d.h), s = Math.sin(d.h), k = d.f ? d.f.L / 2 + 0.7 : d.k === 0 ? 4 : d.k === 3 ? 1.5 : d.k === 1 ? 2.7 : 1.4; return { x: d.x - c * k, y: d.y - s * k, heading: d.h + Math.PI }; }
  /** Out of the ground: five steps below the sidewalk, looking up them. */
  const rising = (d) => { if (!d.f) return foot(d); const u = d.f.first + 5.4 * TREAD, [x, y] = onStairs(d.f, u, 0); return { x, y, z: PAVED - depthAt(d.f, u), heading: d.h + Math.PI }; };
  function exitDoor(id) { const s = net.stops[id], l = nav.trip?.legs.slice(nav.trip.i).find((q) => q.kind === 'walk' && q.exit), same = l && net.stops[l.station]?.c === s.c, at = (same && l.from) || [s.x, s.y], tx = at[0], ty = at[1]; return doors.of(s.c).sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))[0]; }
  function toStreet(d, at) { const id = S?.id, l = nav.trip?.legs[nav.trip.i], e = id && (l?.exit || !d) ? exitDoor(id) : d; leave(); S = null; paid = false; setIn(false); walk.place = street; const p = at || (e ? rising(e) : { x: me.x, y: me.y, heading: me.yaw }); me.place(p.x, p.y, p.z ?? 0.15, p.heading); walk.streets.update(me.x, me.y); walk.arrival.begin(p); }
  /** Down the stairs in the sidewalk far enough: the hall of the station. */
  function down() {
    const f = walk.stairs?.at(me.x, me.y); if (!f || PAVED - me.z < 1.7 || walk.play?.vehicle) return; if (f.exit) { const [u] = toStairs(f, me.x, me.y), lim = f.first + 9 * TREAD; if (u > lim) { const [x, y] = onStairs(f, lim, toStairs(f, me.x, me.y)[1]); me.x = x; me.y = y; me.z = PAVED - depthAt(f, lim); } if (performance.now() - told > 9000) { told = performance.now(); app.toast('These stairs are an exit only. Use another entrance.'); } return; }
    const d = doors.list.find((q) => q.f && q.x === f.x && q.y === f.y); if (d) go(() => hall(d.id, { x: d.x, y: d.y, door: d }));
  } let told = -1e9;
  function leave() { if (walk.play?.vehicle) walk.play.hooks.reset(); /* nobody goes into a station, or out of one, sitting in a car: it would carry him on while the street is waited for elsewhere */ me.seat = null; if (S?.kind === 'bus') S.b.mine = S.b.asked = false; if (S?.hall) S.hall.group.visible = false; if (S && S.kind !== 'hall') tunnel.hide(); struct.setRide(false); walk.hall = false; walk.riding = null; gates = []; cars = []; if (S) S.out = null; }

  // ---------------------------------------------------------------- every frame
  live.aboard = () => (S?.kind === 'car' ? S.tr : S?.kind === 'bus' ? S.b : null); // the feed does not take it away under the player: live/feeds.js
  const api = {
    get world() { return !S ? outdoors : S.kind === 'hall' ? hallWorld : S.kind === 'plat' ? platWorld : vehWorld; }, get state() { return S; }, get paid() { return paid; }, get gates() { return gates; }, hall, platform, board, boardBus, toStreet, go,
    /** For the people on the platform: track coordinates, the stairs, and a line to walk along. */
    track: { frame, place, stairs(s) { const sec = tunnel.section(s), p = sec?.pl.length && stripOf(S, sec); return p ? stairOf(p, S.open) : null; }, walk(s, side) { const sec = tunnel.section(s), p = sec?.pl.length && stripOf(S, sec); return p ? clamp((p.w > 0 ? p.a + 1.25 : p.w < 0 ? p.b - 1.25 : midOf(p)) + side * 0.6, p.a + 0.7, p.b - 0.7) : 0; } },
    /** Before the player moves: vehicles carry whoever is inside. */
    before(dt, now) {
      if (!S) return; if (S.kind === 'plat') { S.tick -= dt; const near = []; gates = []; cars = []; for (const tr of live.trains.values()) { if (!tr._d || !tr.pos || tr.asleep(now) || Math.hypot(tr.pos[0] - me.x, tr.pos[1] - me.y) > 170 || Math.abs(tr.pos[2] - S.z) > 2.5) continue; near.push(tr); }
        for (const tr of near) { tr.step(now); app.trainDraw(tr, 1, now, 0); const d = tr._d; for (let i = 0; i < d.cars.length; i++) { const c = d.cars[i]; if (Math.hypot(c.x - me.x, c.y - me.y) > 16) continue; const P = pose(tr, i), r = P.room; cars.push({ x: P.x, y: P.y, h: P.h, l: c.len, w: r.hw * 2 }); if (d.doors > 0.8 && tr.speed < 0.1) { const sg = (d.doorSide === 'L' ? 1 : -1) * (P.flip ? -1 : 1); for (const u of r.doorX) gates.push({ tr, i, x: P.x, y: P.y, h: P.h, u, sg, hw: r.hw, half: r.dw / 2 }); } } } st.front(coming(near, me)); return; }
      if (S.kind !== 'car' && S.kind !== 'bus') return; const P0 = S.P; let P;
      if (S.kind === 'car') { const { tr } = S; tr.step(now); app.trainDraw(tr, 1, now, 0); P = pose(tr, Math.min(S.i, tr._d.cars.length - 1)); const d = tr._d; S.openSide = d.doors > 0.8 && tr.speed < 0.1 ? (d.doorSide === 'L' ? 1 : -1) * (P.flip ? -1 : 1) : 0; if (S.path !== tr.path) S.path = tr.path; S.s = frame(tr.path, P.x, P.y, tr.dist, F).s; }
      else { const { b } = S; if (bus.map.get(b.id) !== b) return go(() => { app.toast('This bus is out of service'); offBus(); }); bus.step(b, now, dt, true); P = busPose(b); }
      S.P = P; const [x, y] = fromCar(P, S.u, S.v), dh = P.h - P0.h; me.x = x; me.y = y; const dz = P.z - P0.z; me.z += dz; if (Math.abs(dh) < 0.5) { me.yaw += dh; me.heading += dh; }
      if (S.kind === 'car') { const under = tunnelled(S.path, S.s, P.z, walk.inside); if (under !== walk.inside) { struct.setRide(!under, tunnel); setIn(under); } }
    },
    /** After the player has moved. */
    after(now) { if (!S && !busy) down(); if (!S || busy) { if (S?.kind === 'car' || S?.kind === 'bus') { const q = toCar(S.P, me.x, me.y); S.u = q[0]; S.v = q[1]; } return; } if (S.kind === 'hall') inHall(); else if (S.kind === 'plat') onPlat(now); else if (S.kind === 'car') inCar(now); else { const q = toCar(S.P, me.x, me.y); S.u = q[0]; S.v = q[1]; } },
    /** Track, tunnel and signs around the camera. */
    draw(now, cam) { if (!S) return; cam.getWorldDirection(dirV); if (S.kind === 'plat') tunnel.show(S.path, S.dir, S.s, 170, 170); else if (S.kind === 'car') tunnel.show(S.path, S.tr.dir, S.s, 150, 190); if (S.kind !== 'bus') tunnel.light(cam.position, dirV, S.kind === 'car' ? 0.12 : 0, now); },
    offer() {
      if (busy) return null;
      if (!S) {
        const d = doors.near(me.x, me.y, 9).map((q) => ({ q, f: foot(q) })).map((e) => ({ ...e, d: Math.min(Math.hypot(e.f.x - me.x, e.f.y - me.y), Math.hypot(e.q.x - me.x, e.q.y - me.y)) })).sort((a, b) => a.d - b.d)[0]; if (d && d.d < 3.4) { const q = d.q; return { text: `Enter ${nice(net.stops[q.id].n)}`, d: d.d, run: () => go(() => hall(q.id, { x: q.x, y: q.y, door: q })) }; }
        for (const b of bus.list) { const e = Math.hypot(b.x - me.x, b.y - me.y); if (e > 14) continue; if (b.dwell > 1.2 || (b.vis ?? b.speed) < 0.15) { const room = (b._room ||= busRoom(app.busModelFor(b.id, b.route).id)), P = { x: b.x, y: b.y, h: b.h }, [u, v] = toCar(P, me.x, me.y); for (const k of room.drs) { const dd = Math.hypot(u - (k.x0 + k.x1) / 2, v + room.hw); if (dd < 3.6 && v < 0) return { text: `Board the ${bus.route(b.route).n || b.route} to ${heading(b)}`, d: dd, run: () => go(() => boardBus(b)) }; } } }
        return null;
      }
      if (S.kind === 'plat') { let b = null; for (const g of gates) { const [x, y] = fromCar(g, g.u, g.sg * g.hw), e = Math.hypot(x - me.x, y - me.y); if (e < 3.2 && (!b || e < b.e)) b = { g, e }; } if (b) { const { g } = b; return { text: `Board the ${net.route(g.tr.route).n} to ${nice(net.stops[g.tr.last].n)}`, d: b.e, run: () => board(g.tr, g.i, g.u, g.sg * (g.hw - 0.75)) }; }
        if (S.open && S.strip) { frame(S.path, me.x, me.y, S.s, F); const t = stairOf(S.strip, true), a = Math.abs(F.s - S.at); if (!t || (a > 17 && a < 21 && Math.abs(F.l - t.x) < 1.6)) return { text: `Exit to the street`, d: 1, run: () => go(up) }; } else if (S.strip && !stairOf(S.strip, false)) { const a = Math.abs(S.s - S.at); if (a > 20 && a < 28) return { text: 'Take the stairs up', d: 1, run: () => go(up) }; } return null; }
      if (S.kind === 'car' || S.kind === 'bus') {
        const r = S.P.room, rolling = S.kind === 'bus' && (S.b.vis ?? S.b.speed) > 0.4 && !(S.b.dwell > 0) && !S.b.bell, atDoor = (w) => r.drs.some((d) => Math.abs((d.x0 + d.x1) / 2 - S.u) < w), ring = { text: 'Request a stop', d: 1, run() { const { b } = S || {}; if (!b || S.kind !== 'bus' || b.bell) return; b.asked = b.bell = S.rang = true; walk.play?.sound?.('ding'); app.toast('Stop requested'); } };
        if (S.kind === 'bus' && S.rang && S.b.dwell > 1.2) return { text: 'Get off here', d: 0.5, run: () => go(offBus) }; /* who has rung gets off from wherever he sits */
        if (me.seat) return rolling ? ring /* one gets up by walking as well */ : { text: 'Stand up', d: 1, run: stand }; if (rolling && atDoor(1.9)) return ring;
        if (S.kind === 'car' && S.openSide) { const x = r.doorX.reduce((a, b) => (Math.abs(b - S.u) < Math.abs(a - S.u) ? b : a)); if (Math.abs(S.u - x) < 2) { const w = S.tr.where(live.now()); return { text: `Get off at ${nice(net.stops[S.tr.path.ids[w.i]].n)}`, d: 0.5, run() { const [px, py] = fromCar(S.P, x, S.openSide * (r.hw + 0.75)); me.x = px; me.y = py; off(); } }; } }
        if (S.kind === 'bus' && (S.b.dwell > 1.2 || (S.b.vis ?? S.b.speed) < 0.2) && atDoor(1.9)) return { text: 'Get off here', d: 0.5, run: () => go(offBus) };
        if (S.kind === 'car') for (const [e, k] of [[r.x0, -1], [r.x1, 1]]) if (Math.abs(S.u - e) < 0.7) { const c = flips(S.tr), j = S.i - k * (S.P.flip ? -1 : 1), front = j > S.i; if ((k > 0 && r.cab) || !c[j] || (c[j].cab && c[j].flip !== front)) continue; return { text: 'Go to the next car', d: 1, run() { const P = pose(S.tr, j), end = front ? 1 : -1, u = (P.flip ? -end : end) > 0 ? P.room.x1 : P.room.x0, turn = me.yaw; go(() => { board(S.tr, j, u, 0); me.yaw = me.heading = turn; }); } }; }
        let b = null; for (const q of r.seats) { const e = Math.hypot(q.u - S.u, q.v - S.v); if (e < 1 && (!b || e < b.e)) b = { q, e }; } if (b) return { text: 'Sit down', d: 2, run() { const { q } = b; me.seat = { ...q, back: [S.u, S.v] }; S.u = q.u; S.v = q.v; const [x, y] = fromCar(S.P, q.u, q.v); me.x = x; me.y = y; me.z = S.P.z + q.z; me.vx = me.vy = me.speed = 0; me.heading = S.P.h + q.h; if (!me.first) me.yaw = me.heading; me.mode = 'sit'; } }; if (rolling) return ring;
      }
      return null;
    },
    /** Seated: stay in the seat; moving stands you up. */
    sit(inp) { if (!me.seat) return false; if (Math.hypot(inp.x, inp.y) > 0.3 || S?.openSide === undefined && S?.kind === 'car') { stand(); return false; } me.speed = 0; me.mode = 'sit'; me.z = S.P.z + me.seat.z + S.u * Math.sin(S.P.p); return true; },
    reset() { leave(); S = null; paid = false; busy = false; walk.place = street; },
  };
  function stand() { const b = me.seat?.back; me.seat = null; me.mode = 'idle'; if (b && S?.P) { S.u = b[0]; S.v = b[1]; const [x, y] = fromCar(S.P, S.u, S.v); me.x = x; me.y = y; } }
  return api;
}
