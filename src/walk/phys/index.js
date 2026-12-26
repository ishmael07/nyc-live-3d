// Loose things in the street. What somebody comes close to is taken out of the street's own picture and becomes a body of the small world (world.js) that sleeps exactly where it stood; feet, bodies and cars then move it, and it lies where it came to rest.
// Whatever was not touched goes back when one walks on, whatever was moved goes back when nobody can see it any more.
//   play.phys.hit(x, y, vx, vy, reach)   somebody hits what stands there;  .toss(name, { x, y, z, vx, vy, vz })  a can, cup, bottle or ball is thrown;  .near(x, y, r)  what is loose there
//   play.on('loose', ({ name, x, y, v, by }) => ...)   something was hit hard for the first time
import { settings } from '../../settings.js';
import { hills } from '../../height.js';
import { wind } from '../gfx/wind.js';
import { buzz } from '../play/buzz.js';
import { hash } from '../things/index.js';
import { DT, createWorld, shape, turnOf } from './world.js';
import { FREE, KINDS, SMALL, formed, upTo } from './kinds.js';
import { createGround } from './street.js';
import { createDraw, createSmall } from './draw.js';
import { createContact } from './contact.js';
import { createJet, height, roofOver } from './jet.js';
import { createSurface } from './float.js';

const { abs, atan2, cos, max, min, sin, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), clamp = (x, a, b) => max(a, min(b, x));
settings.register({ key: 'loose', label: 'Things that can be knocked over', kind: 'choice', default: 'all', options: [['none', 'None'], ['few', 'Few'], ['all', 'All']], group: 'Feel', note: 'Cones, bags, boxes, baskets, cans. Few saves power.' });
const MAN = shape({ box: [-0.15, -0.21, 0.02, 0.15, 0.21, 1.72] }), HEAVY = 4.6;
export function createPhys(play) {
  const { walk, me, low, group } = play, streets = walk.streets, props = walk.props, W = createWorld({ bodies: low ? 64 : 160, movers: low ? 20 : 48, contacts: low ? 160 : 420, awake: low ? 14 : 48 }), surface = createSurface({ streets, view: () => walk.view }), ground = createGround({ surface, streets, solids: () => walk.solids, icons: () => walk.icons, wind, stairs: (x, y) => walk.stairs?.floor(x, y), climb: () => streets.levels?.climb }), draw = createDraw({ things: props.things, group, low, room: low ? 64 : 160 }), bits = createSmall({ group, low }), touch = createContact({ me, play }), jet = createJet({ group, low, env: play.app?.env, wind });
  const L = [], of = new Array(W.N).fill(null), out = [0, 0, 0], g = [0, 0], M16 = new Float32Array(16), seenBins = new Map(), hulls = new Map(), BUDGET = low ? 0.6 : 1.2; let acc = 0, turn = 0, mark = 0, ms = 0, over = 0, scanT = 0, beat = 0, noise = 0, busy = false, kicked = 0;
  const amount = () => settings.get('loose'), most = () => (amount() === 'all' ? (low ? 64 : 160) : 24), outside = (inside) => !inside && !walk.inside && !play.world && abs(me.z) < 1.6;
  /** An obstacle for those who walk: the player and the crowd go round heavy things, cars push them (streets.js, collide). */
  function block(b) {
    const r = b.q.block; if (!r) return; const p = b.i * 3, x = W.P[p], y = W.P[p + 1], c = streets.get(x, y), here = b.post && b.post.c === c; if (!c?.posts) { unblock(b); return; } if (!here) { unblock(b); let k = c.posts.length; for (let i = 0; i < k; i += 3) if (c.free?.has(i) && !(c.posts[i + 2] > 0)) { k = i; break; } (c.free ||= new Set()).add(k); c.posts[k] = x; c.posts[k + 1] = y; c.posts[k + 2] = r * b.k; c.tops[k / 3] = 1; b.post = { c, k }; b.told = false; }
    const { k } = b.post; c.posts[k] = x; c.posts[k + 1] = y; if (W.st[b.i] === 2 && !b.told) { b.told = true; if (c.told === c.posts.length && c.told > 1800) c.posts.length -= 3; else c.posts.push(1e7, 0, 0); c.told = c.posts.length; } // a new row makes people/ground.js sort the block again
  }
  function unblock(b) { if (!b.post) return; const { c, k } = b.post; c.posts[k] = 1e7; c.posts[k + 2] = 0; b.post = null; }
  /** One thing out of the street's list, asleep where it stands. */
  function loosen(x, y, names, r) {
    if (!draw.start() || L.length >= most() && !evict()) return null; const t = props.take(x, y, names, r); if (!t) return null; const q = KINDS[t.name], m = t.matrix, kx = hypot(m[0], m[1], m[2]), kz = hypot(m[8], m[9], m[10]), d = q ? draw.add(t) : -1; if (d < 0) { t.giveBack(); return null; }
    const z = t.z + hills.h(t.x, t.y), i = W.add({ shape: formed(q, kx, kz), mass: q.m * kx * kx * kz, x: t.x, y: t.y, z, q: turnOf(m), mu: q.mu, rest: q.e, roll: q.roll, drag: q.drag, dense: q.dense, asleep: true }); if (i < 0) { draw.drop(d); t.giveBack(); return null; }
    if (/^news/.test(t.name)) paper(t); const b = { i, q, t, d, k: kx, kz, name: t.name, x0: t.x, y0: t.y, moved: false, post: null, told: false, hitT: 0, kickT: 0, born: play.t || 0, box: { min: { x: q.form.box[0], y: q.form.box[1], z: q.form.box[2] }, max: { x: q.form.box[3], y: q.form.box[4], z: q.form.box[5] } } }; W.wet[i] = 0; L.push(b); of[i] = b; ground.changed(); block(b); return b;
  }
  /** The paper behind the window of a box that lies on its face is not for sale (play/goods/stands.js). */
  function paper(t) { const R = props.herds?.newsface?.rows; if (!R) return; for (const [k, rows] of R) { const n = rows.findIndex((r) => abs(r[0] - t.x) < 0.1 && abs(r[1] - t.y) < 0.1); if (n >= 0) { const row = rows[n]; R.set(k, rows.filter((r) => r !== row)); t.paper = () => { const now = R.get(k); if (now && !now.includes(row)) R.set(k, [...now, row]); }; return; } } }
  /** One of the small things. */
  function toss(name, o) { const q = SMALL[name]; if (!q || L.length >= most() && !evict()) return null; let n = 0; for (const b of L) if (b.small) n++; if (n >= (low ? 12 : 36)) { const old = L.find((b) => b.small && hypot(W.P[b.i * 3] - me.x, W.P[b.i * 3 + 1] - me.y) > 12) || L.find((b) => b.small && W.st[b.i] === 2); if (!old) return null; leave(old); } const i = W.add({ shape: (q.shape ||= formed(q)), mass: q.m, mu: q.mu, rest: q.e, roll: q.roll, drag: q.drag, dense: q.dense, ...o }); if (i < 0) return null; const r = hash(o.x * 3.1, o.y * 2.3), b = { i, q, t: null, d: -1, k: 1, kz: 1, name, small: true, tint: bits.tint(name, r), x0: o.x, y0: o.y, moved: true, home: !!o.home, post: null, hitT: 0, kickT: 0, born: play.t || 0 }; L.push(b); of[i] = b; return b; }
  /** Out of the world; what came from the street stands there again. */
  function leave(b) { const n = L.indexOf(b); if (n < 0) return; L[n] = L[L.length - 1]; L.pop(); unblock(b); if (of[b.i] === b) { if (W.st[b.i]) W.drop(b.i); of[b.i] = null; } if (b.d >= 0) draw.drop(b.d); if (b.t) { b.t.giveBack(); b.t.paper?.(); ground.changed(); } }
  /** Room for something nearer: first what never moved, then what is far away and out of the picture. */
  function evict() { let best = null, bv = 0; for (const b of L) { if (W.st[b.i] === 1) continue; const p = b.i * 3, dx = W.P[p] - me.x, dy = W.P[p + 1] - me.y, d = hypot(dx, dy), seen = d < 45 && cos(atan2(dy, dx) - me.yaw) > 0.3; if (d < 3 || (b.moved && seen)) continue; const v = d + (b.moved ? 0 : 40) + (b.small ? 10 : 0); if (v > bv) { bv = v; best = b; } } if (!best) return false; leave(best); return true; }

  // ------------------------------------------------------------------ who touches things
  /** What stands in the way of a car, just before it gets there: so that it knocks it over instead of standing before it. v: metres a second along its heading. */
  function ahead(c, v, dt, mine) {
    const s = v < 0 ? -1 : 1, w = (c.w || 0.7) / 2, l = (c.len || c.l || 1.8) / 2, run = abs(v) * dt * 2.5 + 0.35, co = cos(c.h), si = sin(c.h), names = upTo(mine && (c.len || 0) < 2.4 ? min(1, abs(v)) : abs(v)), n = max(1, Math.ceil((w * 2) / 0.55)); let any = false;
    for (let k = 0; k <= n; k++) { const u = s * (l + run * 0.5), e = -w + (2 * w * k) / n, x = c.x + co * u - si * e, y = c.y + si * u + co * e, r = 0.34 + run * 0.5; for (let q = 0; q < 3; q++) { const b = loosen(x, y, names, r); if (!b) break; any = true; if (b.q.bolt) torn(b, c, v, mine); } } return any;
  }
  /** A bolted thing tears off: it costs the car some way, and it is thrown. */
  function torn(b, c, v, mine) {
    b.moved = true; const p = b.i * 3, m = c.b?.m || 1500, dv = min(abs(v) * 0.7, b.q.break / m); if (c.b && abs(v) > 0.1) { const k = 1 - dv / abs(v); c.b.vx *= k; c.b.vy *= k; } sound(b.q.snd, b, clamp(0.4 + abs(v) / 16, 0.4, 1)); if (mine) { me.jolt?.(cos(c.h) * v * 0.02, sin(c.h) * v * 0.02, 0); buzz('wall', clamp(abs(v) / 12, 0.3, 1)); if (b.q.break > 250 && abs(v) > 3) play.emit('crash', { car: c, speed: min(abs(v) * 0.45, 6), with: 'post', x: W.P[p], y: W.P[p + 1], loose: b.name }); }
    if (b.q.jet) spray({ x: b.x0, y: b.y0, z: b.t.z });
  }
  const hullOf = (c, wide) => { const l = c.len || c.l || 1.8, w = c.w || 0.6, k = `${l.toFixed(2)}|${w.toFixed(2)}|${wide}`; let h = hulls.get(k); if (!h) { const bike = w < 1.1; h = wide ? shape({ box: [-l * 0.3, -w * 0.42, 0.7, l * 0.2, w * 0.42, 1.42] }) : shape({ box: [-l / 2, -w / 2, bike ? 0.1 : 0.17, l / 2, w / 2, bike ? 0.9 : l > 6.5 ? 2.9 : 0.78] }); hulls.set(k, h); } return h; };
  const cabins = new WeakMap(), cabinOf = (c) => { let o = cabins.get(c); if (!o) cabins.set(c, (o = {})); return o; };
  /** Is anything loose within r of (x, y)? */
  const loose = (x, y, r) => { for (const b of L) { const p = b.i * 3, dx = W.P[p] - x, dy = W.P[p + 1] - y; if (dx < r && dx > -r && dy < r && dy > -r) return true; } return false; };
  /** Everybody who can touch something now becomes a mover, at the place he had at the end of the last frame. */
  function movers(dt) {
    let any = false; const put = (id, sh, x, y, z, h, vx, vy, m) => { any ||= abs(vx) + abs(vy) > 0.05; return W.mover(id, sh, x - vx * dt, y - vy * dt, z + (hills.on ? hills.h(x, y) : 0), h, vx, vy, m); };
    const V = play.vehicle; if (!V && me.mode !== 'down' && loose(me.x, me.y, 1.6)) put(me, MAN, me.x, me.y, me.z, me.heading, me.vx, me.vy, 75);
    if (V && loose(V.x, V.y, (V.len || 2) / 2 + 2.5)) put(V, hullOf(V), V.x, V.y, V.z || 0, V.h, cos(V.h) * (V.v || 0), sin(V.h) * (V.v || 0), V.kind === 'bike' ? 90 : 1600);
    const car = (c) => { if (c === V || c.off || c.gone || abs(c.x - me.x) > 24 || abs(c.y - me.y) > 24 || abs(c.z || 0) > 1.6) return; const l = c.len || c.l || 4.5; if (V && hypot(c.x - V.x, c.y - V.y) < 0.6) return; if (!loose(c.x, c.y, l / 2 + 1)) return; const v = c.v || 0; put(c, hullOf(c), c.x, c.y, 0, c.h, cos(c.h) * v, sin(c.h) * v, 1800); if (c.w > 1.5 && l < 6.5) put(cabinOf(c), hullOf(c, true), c.x, c.y, 0, c.h, cos(c.h) * v, sin(c.h) * v, 1800); }; const T = walk.traffic; if (T) { for (const c of T.near) car(c); if (T.extra) for (const c of T.extra) car(c); for (const c of T.buses) car(c); }
    const folk = (p) => { if (p.gone >= 1 || p.dead || p.pitch || abs(p.x - me.x) > 12 || abs(p.y - me.y) > 12 || abs(p.z) > 1 || !loose(p.x, p.y, 0.9)) return; const v = p.speed || p.v || 0; put(p, MAN, p.x, p.y, p.z || 0, p.heading, cos(p.heading) * v, sin(p.heading) * v, 70); }; for (const p of walk.people?.walkers?.list || []) folk(p); for (const p of play.cast?.list || []) folk(p); return any;
  }
  /** Feet: a light thing in the way is kicked, a heavy one is pushed with the weight of the body, at most 250 N. */
  function feet(dt) {
    if (play.vehicle || me.mode === 'down' || me.mode === 'jump') return; const v = me.speed, wx = me.wx || 0, wy = me.wy || 0, w = hypot(wx, wy); if (v < 0.4 && w < 0.3) return; const dx = v > 0.4 ? me.vx / (hypot(me.vx, me.vy) || 1) : wx / (w || 1), dy = v > 0.4 ? me.vy / (hypot(me.vx, me.vy) || 1) : wy / (w || 1), now = play.t || 0;
    for (const b of L) {
      const p = b.i * 3, x = W.P[p] - me.x, y = W.P[p + 1] - me.y, f = x * dx + y * dy, s = -x * dy + y * dx; if (f < -0.05 || f > 1 || abs(s) > 0.75) continue; const m = 1 / W.IM[b.i], R = min(W.H[p], W.H[p + 1]) + 0.05, top = W.P[p + 2] - (hills.on ? hills.h(W.P[p], W.P[p + 1]) : 0) - me.z;
      if (m < HEAVY && !b.q.block) { if (f > 0.34 + R || abs(s) > 0.2 + R || top > 0.6 || top < -0.3 || v < 0.6 || now - b.kickT < 0.42) continue; b.kickT = now; b.moved = true; const J = m * min(9, 1.3 + 1.65 * v) / (1 + m * 0.22), a = clamp(s * 2.2, -0.5, 0.5) + (hash(b.i, now) - 0.5) * 0.25, c = cos(a), e = sin(a), ux = dx * c - dy * e, uy = dx * e + dy * c; W.hit(b.i, ux * J, uy * J, J * (0.16 + 0.12 * hash(now, b.i)), W.P[p] - ux * R * 0.6, W.P[p + 1] - uy * R * 0.6, W.P[p + 2] - 0.02); sound(b.q.snd, b, clamp(0.12 + J / 14, 0.12, 0.7)); buzz('kick', clamp(m / 3, 0.15, 0.8)); kicked++; }
      else { const reach = 0.42 + (b.q.block || 0.2) * b.k; if (hypot(x, y) > reach + 0.06 || w < 0.5 || (b.q.bolt && b.q.bolt > 1.7) || m > 130) continue; const run = v > 3.2 && b.kickT < now - 0.6, d = hypot(x, y) || 1, nx = x / d, ny = y / d, along = (wx * nx + wy * ny) / w; if (along < 0.35) continue; const vn = W.V[p] * nx + W.V[p + 1] * ny, z = W.P[p + 2] - top + min(1, W.C[p + 2] - W.P[p + 2] + top + W.H[p + 2] * 0.55); // hands and hips: at the upper half of what stands there
        if (run) { b.kickT = now; b.moved = true; const J = min(75, m * 2.4) * along; W.hit(b.i, nx * J, ny * J, J * 0.05, x + me.x - nx * R, y + me.y - ny * R, z); sound(b.q.snd, b, 0.5); buzz('shoulder', clamp(m / 20, 0.3, 1)); me.jolt?.(-nx * 0.35, -ny * 0.35, 0); me.stumble?.(nx, ny, clamp(m / 16, 0.3, 1)); continue; }
        if (vn < min(1.1, w * 0.7)) { b.moved = true; const J = min(250 * dt * along, m * (1.1 - vn) * 0.5); W.hit(b.i, nx * J, ny * J, 0, x + me.x - nx * R, y + me.y - ny * R, W.P[p + 2] + 0.02); } }
    }
  }
  function sound(name, b, k) { if (noise > 3 || k < 0.05) return; const now = play.t || 0; if (now - b.hitT < 0.1) return; b.hitT = now; noise++; const p = b.i * 3; api.hit ? api.hit(name, { x: W.P[p], y: W.P[p + 1] }, k) : play.emit('sound', { name, x: W.P[p], y: W.P[p + 1], gain: k, sure: true }); }
  /** What was hit: its sound, those it hit, and what falls out of a basket that goes over. */
  function told(b) {
    W.struck(b.i, out); const J = out[0], v = out[1], by = out[2], m = 1 / W.IM[b.i], p = b.i * 3; if (J > 0.004 && v > 0.45) { const E = 0.5 * m * v * v; sound(b.q.snd, b, clamp(0.09 * E ** 0.32 + (m > 5 ? 0.08 : 0), 0, 0.9)); }
    if (by >= 0 && W.st[by] === 3 && J > 0.5) { const w = W.V[p] ** 2 + W.V[p + 1] ** 2, id = W.idOf(by); if (id === me && b.kickT < (play.t || 0) - 1 && v > 3 && m > 0.3) { const J = out[0], l = hypot(me.x - W.P[p], me.y - W.P[p + 1]) || 1, x = (me.x - W.P[p]) / l, y = (me.y - W.P[p + 1]) / l; me.jolt?.(x * min(0.4, J * 0.01), y * min(0.4, J * 0.01), 0); /* something heavy flies at him: he staggers, or goes down and gets up again */ if (J > 130 && play.folk?.fall) play.folk.fall(x * min(3.5, J / 60), y * min(3.5, J / 60), 'thing', 0.4); else if (J > 25) me.stumble?.(x, y, clamp(J / 130, 0.2, 1)); } else if (id && id !== me && id.heading !== undefined && id.look !== undefined && w > 9 && v > 3 && m > 1.5 && !id.dead) play.folk?.struck?.(id, { vx: (W.V[p] * m) / 70, vy: (W.V[p + 1] * m) / 70, by: b }); }
    if (!b.moved && hypot(W.V[p], W.V[p + 1], W.V[p + 2]) > 0.12) b.moved = true;
    if (b.q.spill && !b.spilt && W.R[b.i * 9 + 8] < 0.42) { b.spilt = true; const R = W.R, o = b.i * 9, h = W.H[p + 2] * 1.05, n = low ? Math.ceil(b.q.spill / 2) : b.q.spill, V = W.V; for (let k = 0; k < n; k++) { const r = hash(b.x0 + k, b.y0, k), u = hash(b.y0, b.x0 + k, k) - 0.5, side = hash(k, b.x0, 7) - 0.5; toss(r < 0.45 ? 'can' : r < 0.75 ? 'cup' : 'bottle', { x: W.C[p] + R[o + 2] * (h + k * 0.05) + R[o] * u * 0.3, y: W.C[p + 1] + R[o + 5] * (h + k * 0.05) + R[o + 3] * u * 0.3, z: W.C[p + 2] + R[o + 8] * h + side * 0.12, vx: V[p] + R[o + 2] * (0.8 + r), vy: V[p + 1] + R[o + 5] * (0.8 + r), vz: 0.2, wx: u * 9, wy: side * 9, q: [r - 0.5, u, side, 0.3 + r] }); } }
  }
  /** What lies about without anybody's doing: near one basket in two a can or a cup in the gutter, the same ones every time. */
  function litter() {
    const near = streets.around(me.x, me.y, 26, []); for (const c of near) { const P = c?.props?.bins; if (!P) continue; for (let i = 0; i < P.length; i += 4) { const x = P[i], y = P[i + 1], key = `${x.toFixed(1)},${y.toFixed(1)}`, d = hypot(x - me.x, y - me.y); if (d > 24 || d < 5 || seenBins.has(key)) continue; seenBins.set(key, 1); const n = floor(hash(x, y, 3) * (low ? 1.9 : 2.7)); for (let k = 0; k < n; k++) { const along = (hash(y, x, k) - 0.5) * 5, e = ground.kerb(x, y), l = hypot(...ground.way(g)); if (abs(e) > 5 || l < 0.5) continue; const nx = g[0] / l, ny = g[1] / l, off = -0.12 - hash(x, y, k + 9) * 0.35, u = x + nx * (off - e) - ny * along, v = y + ny * (off - e) + nx * along; const e2 = ground.kerb(u, v); if (e2 > -0.07 || e2 < -0.9) continue; const r = hash(u, v, 1), name = r < 0.5 ? 'can' : r < 0.8 ? 'cup' : 'bottle', a = r * 40; toss(name, { x: u, y: v, z: hills.h(u, v) + (SMALL[name].form.rings[0][3] || 0.03) + 0.002, q: [sin(a / 2) * 0.7071, cos(a / 2) * 0.7071, sin(a / 2) * 0.7071, cos(a / 2) * 0.7071], asleep: true, home: true }); } } }
    if (seenBins.size > 400) seenBins.clear();
  }
  function write(b, k) {
    if (b.d >= 0) { const A = draw.pool.mats.image.data; W.matrix(b.i, k, A, b.d * 16, b.k, b.kz); if (hills.on) A[b.d * 16 + 14] -= hills.h(A[b.d * 16 + 12], A[b.d * 16 + 13]); draw.moved(b.d, max(b.k, b.kz)); }
  }
  let jetT = 0, soundT = 0; /** Water out of the ground where a hydrant stood. Others hear of it: on('hydrant', { x, y, on }): puddles, people. */
  function spray(o) { jet.open({ roof: roofOver(streets, o.x, o.y, o.z), ...o }); jetT = 0; soundT = 0; play.emit('hydrant', { ...o, on: true }); play.sound('splash', o, 0.9); play.folk?.F?.react?.gather?.(o.x, o.y, 16, low ? 3 : 6); }
  function fountain(dt) {
    const J = jet.on, k = jet.update(dt, me.x, me.y); if (!J) return; if (!jet.on) { play.emit('hydrant', { ...J, on: false }); return; } if ((soundT -= dt) < 0) { soundT = 0.55; play.emit('sound', { name: 'water', x: J.x, y: J.y, gain: 0.15 + 0.6 * k, sure: true }); } const z0 = J.z + hills.h(J.x, J.y), top = min(height(k), J.roof);
    for (const b of L) { const p = b.i * 3, dx = W.P[p] - J.x, dy = W.P[p + 1] - J.y, r = hypot(dx, dy), under = z0 + J.roof - W.S[b.i].rad; if (r < 3 && W.P[p + 2] > under && W.P[p + 2] < under + 1) { W.P[p + 2] = under; W.V[p + 2] = min(0, W.V[p + 2]); continue; } /* the planks */ if (r > 0.6 || W.P[p + 2] - z0 > top) continue; const F = jet.push(W.P[p + 2] - z0, r), m = 1 / W.IM[b.i]; if (F > 0) { b.moved = true; const v = min(F * dt, m * 1.2); W.hit(b.i, ((dx + 0.02) / (r + 0.05)) * v * 0.35, (dy / (r + 0.05)) * v * 0.35, v, W.P[p] + 0.02, W.P[p + 1], W.P[p + 2]); } }
    const d = hypot(me.x - J.x, me.y - J.y); if (d < 0.75 && k > 0.2 && !play.vehicle && me.grounded && (jetT -= dt) < 0) { jetT = 0.35; const l = d || 1; me.vx += ((me.x - J.x) / l) * 1.6 * k; me.vy += ((me.y - J.y) / l) * 1.6 * k; me.jolt?.(((me.x - J.x) / l) * 0.2, ((me.y - J.y) / l) * 0.2, 0.1); }
  }
  /** Where the river is near: a bottle, a can, a crate of boards on the water by the quay. */
  function drift() { let n = 0; for (const b of L) if (b.sea) n++; if (n >= (low ? 2 : 4)) return; const a = hash(floor(me.x / 9), floor(me.y / 9), beat) * 6.283, r = 6 + 16 * hash(beat, me.x), x = me.x + cos(a) * r, y = me.y + sin(a) * r, h = surface.height(x, y); if (!(h === h)) return; const d = streets.dry(x, y); if (d > -0.6 || d < -7) return; const u = hash(x, y), b = toss(u < 0.45 ? 'bottle' : u < 0.7 ? 'can' : u < 0.9 ? 'cup' : 'ball', { x, y, z: h + 0.02, q: [0.7, 0.1, 0, 0.7] }); if (b) b.sea = true; }
  const shown = []; let ended = null; const near2 = (a, b) => a.far - b.far;
  const api = {
    world: W, ground, draw, list: L, toss, leave, jet, surface, spray, hit: null, get ms() { return ms; }, get kicked() { return kicked; },
    /** What is loose within r metres, the nearest first: [{ name, x, y, z, m }] */ near(x, y, r = 2) { return L.map((b) => ({ b, name: b.name, x: W.P[b.i * 3], y: W.P[b.i * 3 + 1], z: W.P[b.i * 3 + 2], m: 1 / W.IM[b.i] })).filter((o) => hypot(o.x - x, o.y - y) < r).sort((p, q) => hypot(p.x - x, p.y - y) - hypot(q.x - x, q.y - y)); },
    /** Somebody knocks what stands within reach: kg m/s. */ knock(x, y, jx, jy, reach = 0.6, jz = 0) { let b = loosen(x, y, FREE, reach); if (!b) { let d = reach; for (const o of L) { const e = hypot(W.P[o.i * 3] - x, W.P[o.i * 3 + 1] - y); if (e < d) { d = e; b = o; } } } if (!b) return null; b.moved = true; const p = b.i * 3; W.hit(b.i, jx, jy, jz, W.P[p], W.P[p + 1], W.P[p + 2] + W.H[p + 2] * 0.4); return b.name; },
    /** Before anything moves: the way of a car is made free of what it can knock over. */
    move(inp, dt) { if (!(dt > 0)) return; const V = play.vehicle; if (V && V.kind !== 'cab' && V.kind !== 'boat' && abs(V.v || 0) > 0.8 && outside(false) && amount() !== 'none') ahead(V, V.v, dt, true); return false; },
    touch, update(dt, inside) { if (!(dt > 0)) dt = 0;
      touch.update(dt);
      if (!outside(inside) || amount() === 'none') { if (L.length && amount() === 'none') api.reset(); return; } const t0 = performance.now(); beat++; noise = 0; ground.tick(dt); const T = walk.traffic;
      if (T?.extra) for (const c of T.extra) if (!c.off && c !== T.mine && abs(c.v || 0) > 3 && abs(c.x - me.x) < 50 && abs(c.y - me.y) < 50 && (streets.kerb(c.x, c.y) > -1.2)) ahead(c, c.v, dt, false);
      // what one comes close to is loose from now on
      if (!play.vehicle && beat % 3 === 0 && (me.speed > 0.3 || hypot(me.wx || 0, me.wy || 0) > 0.3)) { const k = 0.35 + dt * 3; if (!loosen(me.x + me.vx * k, me.y + me.vy * k, FREE, 1.05)) loosen(me.x + me.vx * k, me.y + me.vy * k, NEWSY, 0.75); }
      if (L.length) { const b = L[turn++ % L.length]; if (W.st[b.i] === 1) for (let q = 0; q < 3; q++) if (!loosen(W.P[b.i * 3], W.P[b.i * 3 + 1], FREE, W.S[b.i].rad + 0.42)) break; } if ((scanT -= dt) < 0) { scanT = 1.1; litter(); drift(); tidy(); }
      // the world goes on in steps of its own; the picture shows the moment between two of them
      mark = W.ticks; const some = movers(dt); feet(dt); acc = min(acc + dt, DT * 4.999); fountain(dt); busy = W.awake > 0 || some; let n = floor(acc / DT + 1e-6); acc -= n * DT; if (busy) for (let k = 0; k < n; k++) { W.step(ground); W.drift(DT); } W.clean(mark); back();
      const k = clamp(acc / DT, 0, 1); shown.length = 0; for (let j = L.length - 1; j >= 0; j--) { const b = L[j]; if (of[b.i] !== b || !W.st[b.i]) { leave(b); continue; } const on = W.st[b.i] === 1; if (on || b.was) { write(b, k); if (b.q.block) block(b); if (on) { told(b); b.far = (W.P[b.i * 3] - me.x) ** 2 + (W.P[b.i * 3 + 1] - me.y) ** 2; if (b.d >= 0) shown.push(b); } b.was = on; if (!on) b.told = false; } }
      if (shown.length > 1) shown.sort(near2); if (!ended && L.length) ended = walk.view?.moves?.(moving) || null; bits.begin(); for (const b of L) if (b.small) { W.matrix(b.i, W.st[b.i] === 1 ? k : 1, M16, 0, 1, 1); bits.put(b.name, M16, b.tint, b); } bits.end(); draw.flush(me.x, me.y);
      const spent = performance.now() - t0; ms += (spent - ms) * 0.05; if (ms > BUDGET) { if (++over > 20) { over = 0; calm(); } } else over = 0;
    },
    reset() { touch.reset(); const J = jet.on; jet.stop(); if (J) play.emit('hydrant', { ...J, on: false }); /* the puddle under it dries */ while (L.length) leave(L[L.length - 1]); W.clean(1e12); seenBins.clear(); acc = 0; bits.begin(); bits.end(); draw.flush(me.x, me.y); },
  };
  const NEWSY = ['news0', 'news1', 'news2', 'news3', 'news4', 'news5'];
  const moving = { get n() { return shown.length; }, matrix: (i, M) => { const b = shown[i]; M.fromArray(draw.pool.mats.image.data, b.d * 16); }, box: (i) => shown[i].box, id: (i) => shown[i] };
  /** The push the things gave back slows the car. */
  function back() { const V = play.vehicle; if (!V) return; const c = V.b ? V : play.drive?.car; if (!c?.b) return; for (let i = W.bodies; i < W.N; i++) if (W.st[i] === 3 && W.idOf(i) === V) { W.back(i, out); const m = c.b.m || 1500; c.b.vx += clamp(out[0] / m, -0.6, 0.6); c.b.vy += clamp(out[1] / m, -0.6, 0.6); } }
  /** Things whose hour has passed go back: untouched ones soon, moved ones when they are far away or nobody looks. */
  function tidy() { for (let j = L.length - 1; j >= 0; j--) { const b = L[j], p = b.i * 3; if (W.st[b.i] === 1) { const d = hypot(W.P[p] - me.x, W.P[p + 1] - me.y); if (d > (b.sea ? 40 : 90) || W.P[p + 2] - hills.h(W.P[p], W.P[p + 1]) < -5) leave(b); continue; } const dx = W.P[p] - me.x, dy = W.P[p + 1] - me.y, d = hypot(dx, dy), seen = cos(atan2(dy, dx) - me.yaw) > 0.2; if (!b.moved ? d > 9 : d > 75 || (b.sea && d > 40) || W.P[p + 2] - hills.h(W.P[p], W.P[p + 1]) < -5 || (d > 42 && !seen) || (b.small && d > 34)) { if (b.home) for (const k of seenBins.keys()) { const [x, y] = k.split(',').map(Number); if (hypot(x - b.x0, y - b.y0) < 6) seenBins.delete(k); } leave(b); } } }
  /** Too much is going on for this machine: what is far away and slow stops where it is. */
  function calm() { let best = null, d = 0; for (const b of L) if (W.st[b.i] === 1) { const p = b.i * 3, e = hypot(W.P[p] - me.x, W.P[p + 1] - me.y) - hypot(W.V[p], W.V[p + 1], W.V[p + 2]) * 4; if (e > d) { d = e; best = b; } } if (best) W.quiet[best.i] = 0.6; }
  streets.on.drop.push((c) => { for (let j = L.length - 1; j >= 0; j--) if (L[j].post?.c === c || streets.get(W.P[L[j].i * 3], W.P[L[j].i * 3 + 1]) === c) leave(L[j]); }); me.swell = (x, y) => surface.swell(x, y, 0.5); return api;
}
