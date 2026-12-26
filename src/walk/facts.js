// What the city's own lists say about the street of today (scripts/18_facts.py): which crossing has a light, a stop sign or nothing, where the humps, raised crossings, plazas, gardens, courts and tables are.
// Runs in the worker that builds the streets. Without the file, or where no list says anything, the street is made by rule as before.
import { sampler, along, lanesOf, KERB, TN, H } from './build.js';
import { SIZE, CS, CH } from './tile.js';
import { K, INK, LAY } from './ground/kinds.js';
import { KIT } from './courts.js';
import { POLY } from './survey.js';
import { year } from '../year.js';
const { hypot, abs, min, max, sin, cos, atan2, round, floor, ceil, PI } = Math, TAU = PI * 2, clamp = (x, a, b) => max(a, min(b, x)), turn = (a) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
/** Do the restaurants have their tables in the parking lane? April to November. */
export const outside = (month = year.month) => month > 2 && month < 11;
/** Is a parked car in the way of one of these tables? D: x, y, z, heading of each */
export const held = (D, x, y) => { for (let i = 0; D && i < D.length; i += 4) if (hypot(D[i] - x, D[i + 1] - y) < 6.2) return true; return false; };
/** Bits of a crossing, see scripts/facts/controls.py. */
export const CTL = { light: 1, early: 2, button: 4, all: 8, bike: 16, arm: 32, stops: 64, allstop: 128, known: 256 };
export const readFacts = (u8) => JSON.parse(new TextDecoder().decode(u8));

// ------------------------------------------------------------------ lights and stop signs
/** The crossings of a tile as the lists have them: [{ x, y, bits, axis, mx, my (the middle of the whole junction), legs: directions with a stop sign }], metres in the tile. */
export function controls(t) {
  if (t.controls) return t.controls; const c = t.facts?.c || [], o = (t.controls = []); for (let i = 0; i < c.length;) { const [x, y, bits, a, dx, dy, n] = c.slice(i, i + 7); o.push({ x: x / 10, y: y / 10, bits, axis: (a / 64) * TAU, mx: (x + dx) / 10, my: (y + dy) / 10, legs: c.slice(i + 7, i + 7 + n).map((v) => (v / 64) * TAU) }); i += 7 + n; } return o;
}
/** Which way has to stop at a crossing without a light: 1 stops, 0 has the right of way. The lists say which leg; where they do not, it is the smaller street, and the one that ends here. */
function halts(n, q) {
  const into = n.out.filter((o) => o.end === 1 || !o.e.one); for (const o of n.out) o.halt = 0; if (q.bits & CTL.allstop) { for (const o of into) o.halt = 1; return; }
  const hit = into.filter((o) => q.legs.some((a) => abs(turn(a - o.th)) < 0.6)); if (hit.length) { for (const o of hit) o.halt = 1; return; }
  const ends = into.filter((o) => !n.out.some((p) => p !== o && abs(turn(p.th - o.th)) > 2.5)); for (const o of n.ways === 3 && ends.length === 1 ? ends : into.filter((p) => p.group === 1)) o.halt = 1;
}
/** Decides for a node of the street net (its ways out are known) what stands there. Sets signal, stops, plan, button, arm; on its ways: group and halt. */
export function judge(t, n) {
  if (!t.facts || n.ways < 3) return; const R = clamp(max(...n.out.map((o) => o.e.w)) * 0.75 + 6, 11, 24); let q = null, bd = R; for (const c of controls(t)) { const d = hypot(c.x - n.x, c.y - n.y); if (d < bd) { bd = d; q = c; } } if (!q || !(q.bits & CTL.known)) return;
  const lit = (q.bits & CTL.light) > 0; n.listed = q; if (lit) { // the main street of the whole junction counts, so that both halves of a divided avenue have the same green
    const a = n.out.reduce((m, o) => { const d = abs(turn((o.th - q.axis) * 2)); return !m || d < m[0] ? [d, o.th] : m; }, null); if (a[0] < 0.7) { const g = n.out.map((o) => (abs(turn((o.th - a[1]) * 2)) / 2 > 0.6 ? 1 : 0)); if (g.includes(0) && g.includes(1)) { n.axis = a[1]; n.out.forEach((o, i) => { o.group = g[i]; }); n.cross = true; } }
  }
  n.signal = lit && n.cross; n.stops = !lit && (q.bits & CTL.stops) > 0; if (n.stops && n.cross) halts(n, q); n.arm = (q.bits & CTL.arm) > 0; n.button = (q.bits & CTL.button) > 0;
  if (n.signal) n.plan = [q.bits & CTL.all ? 2 : q.bits & CTL.early ? 1 : 0, q.mx + t.x0, q.my + t.y0];
}

/** The short piece of a street between the two halves of a divided avenue: whoever is on it has passed the light already, and drives out of the junction. */
export const between = (e) => !!(e.len < 32 && e.a.plan && e.b.plan && hypot(e.a.plan[1] - e.b.plan[1], e.a.plan[2] - e.b.plan[2]) < 4);

/** How the crossing at a place of the tile is painted: 0 two lines, 1 bars, 2 both, -1 not noted. */
export function painted(t, x, y) { const m = t.facts?.m || []; let b = -1, bd = 7; for (let i = 0; i + 2 < m.length; i += 3) { const dx = m[i] / 10 - x, dy = m[i + 1] / 10 - y; if (dx < bd && dx > -bd && dy < bd && dy > -bd) { const d = hypot(dx, dy); if (d < bd) { bd = d; b = m[i + 2]; } } } return b; }
const inside = (P, x, y) => { let o = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > y !== P[j + 1] > y && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) o = !o; return o; };
/** Has the city made this piece of a street into a plaza? Then no car drives or stands there. p: its points, metres in the tile. The plazas come from the list of the city and from its survey; a street that only touches one, or shares its breadth with one, stays open. */
export function shut(t, sv, p) {
  const L = (t.plazas ||= [...(t.facts?.p || []).map((r) => r.map((v) => v / 10)), ...(sv ? sv.polys.filter((g) => g.kind === POLY.plaza).map((g) => g.rings[0].p) : [])]); if (!L.length) return false; let n = 0, k = 0, run = 0, most = 0;
  for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = hypot(dx, dy), m = max(1, round(l / 3)); for (let q = 0; q < m; q++) { const x = p[i] + (dx * (q + 0.5)) / m, y = p[i + 1] + (dy * (q + 0.5)) / m; n += l / m; if (L.some((P) => inside(P, x, y))) { k += l / m; run += l / m; if (run > most) most = run; } else run = 0; } } return most > 60 || (k > 18 && k > n * 0.6);
}
/** The ground under the courts is asphalt, not the lawn of the park round them, and that of the city's plazas is paved. Changes the fields of a tile before anything is put on them. */
export function pads(t, F) {
  const q = t.facts; if (!q) return; const each = (x0, y0, x1, y1, fn) => { for (let j = max(0, ceil(y0 / H)); j <= min(TN - 1, y1 / H); j++) for (let i = max(0, ceil(x0 / H)); i <= min(TN - 1, x1 / H); i++) fn(i * H, j * H, j * TN + i); };
  for (let i = 0; i + 6 < (q.s || []).length; i += 7) { if (q.s[i + 6] === 3) continue; const x = q.s[i] / 10, y = q.s[i + 1] / 10, a = (q.s[i + 2] / 1800) * PI, c = cos(a), s = sin(a), l = q.s[i + 3] / 20 + 2.2, w = q.s[i + 4] / 20 + 2.2, r = hypot(l, w); each(x - r, y - r, x + r, y + r, (u, v, k) => { const e = max(abs((u - x) * c + (v - y) * s) - l, abs(-(u - x) * s + (v - y) * c) - w); if (e > 0 || F.road[k] < 1) return; F.lot[k] = 1; F.green[k] = F.sand[k] = F.wood[k] = 0; }); }
  for (const R of q.p || []) { const P = R.map((v) => v / 10), X = P.filter((_, i) => !(i & 1)), Y = P.filter((_, i) => i & 1); each(min(...X), min(...Y), max(...X), max(...Y), (u, v, k) => { if (F.road[k] > 0 && inside(P, u, v)) { F.plaza[k] = 1; F.green[k] = 0; } }); }
}

// ------------------------------------------------------------------ things and marks
/** Of a speed hump and of a raised crossing: half its length along the street, half of its flat top, height. */
export const BUMP = [[1.85, 0, 0.085], [3.1, 1.75, 0.125]];
const lift = (kind, u) => { const [l, f, h] = BUMP[kind], a = abs(u); return a >= l ? 0 : a <= f ? h : f ? h * (l - a) / (l - f) : h * (1 - (u / l) ** 2); };
/** How much higher the road is at x, y because of a hump. L: 6 numbers each: middle, direction of the street, half width, kind (chunk.bumps). */
export function rise(L, x, y) { if (L) for (let i = 0; i < L.length; i += 6) { const dx = x - L[i], dy = y - L[i + 1]; if (dx > 14 || dx < -14 || dy > 14 || dy < -14) continue; const c = cos(L[i + 2]), s = sin(L[i + 2]), v = -dx * s + dy * c, u = dx * c + dy * s; if (abs(v) < L[i + 3] && abs(u) < 3.1) { const z = lift(L[i + 4], u); if (z > 0) return z; } } return 0; }
const rnd = (a, b, k = 0) => { const v = sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453; return v - floor(v); };
/**
 * Puts what the lists know into a finished tile: more heads and stop signs into bins, humps and lines of courts into W (the lists of ground/pieces.js), and gives back, by block,
 * { bumps, rows: [name of a thing, x, y, z, heading, size], posts: [x, y, radius, height], walls: [ax, ay, bx, by] }, places in metres of the tile. month: 0 January; the tables on the roadway are there from April to November.
 */
export function lay(t, F, bins, W, solid, { low = false } = {}) {
  const X = new Map(); if (!t.facts) return X; const at = sampler(F.road), g = [0, 0], q3 = [0, 0, 0], q = t.facts, { nodes, edges } = F.net, ok = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE, key = (x, y) => floor(y / CS) * CH + floor(x / CS), home = (x, y) => { if (!ok(x, y)) return null; const k = key(x, y); let b = X.get(k); if (!b) X.set(k, (b = { bumps: [], rows: [], posts: [], walls: [], decks: [] })); return b; };
  const thing = (name, x, y, z, h, k = 1, r = 0, top = 1) => { const b = home(x, y); if (!b) return false; b.rows.push(name, x, y, z, h, k); if (r) b.posts.push(x, y, r, top); return true; };
  const list = (x, y) => { if (!ok(x, y)) return null; const k = key(x, y); let b = W.get(k); if (!b) W.set(k, (b = { box: [], free: [], over: [], cellar: [] })); return b; }; let count = 0; const set = []; /* tables outside, x, y */
  const toKerb = (x, y, want, far) => { let u = x, v = y; for (let k = 0; k < 7; k++) { const d = at(u, v, g), m = hypot(g[0], g[1]); if (m < 0.3) return null; u += ((want - d) * g[0]) / (m * m); v += ((want - d) * g[1]) / (m * m); } if (abs(at(u, v, g) - want) > 0.25 || hypot(u - x, v - y) > far || solid(u, v)) return null; return [u, v, atan2(-g[1], -g[0])]; };
  heads(); humps(); for (let i = 0; i + 4 < (q.g || []).length; i += 5) garden(q.g[i] / 10, q.g[i + 1] / 10, q.g[i + 2] / 10, q.g[i + 3] / 10, q.g[i + 4]);
  for (let i = 0; i + 6 < (q.s || []).length; i += 7) court(q.s[i] / 10, q.s[i + 1] / 10, (q.s[i + 2] / 1800) * PI, q.s[i + 3] / 10, q.s[i + 4] / 10, q.s[i + 5], q.s[i + 6]);
  for (let i = 0; i + 3 < (q.d || []).length; i += 4) tables(q.d[i] / 10, q.d[i + 1] / 10, (q.d[i + 2] / 180) * PI, q.d[i + 3]);
  for (let i = 0; i + 1 < (q.t || []).length; i += 2) calm(q.t[i] / 10, q.t[i + 1] / 10);
  return X;

  /** Every way into a crossing sees at least two heads: the second hangs on the far corner to the left, on the pole that stands there for the cross street if there is one. And the stop signs the city's sign list does not have. */
  function heads() {
    const S = []; for (const b of bins.values()) for (let i = 0; i < b.signals.length; i += 6) S.push([b, i]); const plates = F.sv ? F.sv.poles.filter((p) => p.plates.some((v) => v.t.startsWith('R1-1|'))) : [];
    for (const n of nodes) {
      if (!n.cross || !(n.x > -5 && n.y > -5 && n.x < SIZE + 5 && n.y < SIZE + 5)) continue; const corner = (th, w, s, far = 6) => toKerb(n.x + cos(th) * s - sin(th) * w, n.y + sin(th) * s + cos(th) * w, 0.75, far), mine = S.filter(([b, i]) => b.signals[i + 4] === n.id);
      if (n.signal) { let arm = mine.some(([b, i]) => b.signals[i + 5] === 1); if (n.arm && !arm) for (const [b, i] of mine) if (!b.signals[i + 3] && !b.signals[i + 5]) { b.signals[i + 5] = 1; arm = true; }
        for (const o of n.out) { if (!(o.end === 1 || !o.e.one) || (o.e.one && o.e.w > 9) || (o.e.w < 7 && o.e.rank < 2)) continue; const other = o.end ? o.e.a : o.e.b; if (o.e.len < 32 && other.signal) continue; // the short piece between two halves of an avenue
          const far = max(4, ...n.out.filter((p) => p.group !== o.group).map((p) => p.e.w / 2)), p = corner(o.th + PI, o.e.w / 2 + 0.8, far + 1.2); if (!p || !ok(p[0], p[1])) continue; let at2 = null, bd = 5.5; for (const [b, i] of mine) { const d = hypot(b.signals[i] - p[0], b.signals[i + 1] - p[1]); if (d < bd && b.signals[i + 3] !== o.group) { bd = d; at2 = [b.signals[i], b.signals[i + 1]]; } } const [x, y] = at2 || p, b = bins.get(key(x, y)); if (b) b.signals.push(x, y, o.th, o.group, n.id, 2); }
        // a way in that no far corner had a place for (streets under a highway, wide squares) gets its light before the crossing
        for (const o of n.out) { if (!(o.end === 1 || !o.e.one) || between(o.e)) continue; const S2 = [...bins.values()], z = max(2, o.end ? o.e.len - (o.e.stop?.[1] ?? o.e.len - (o.set || 5)) : o.e.stop?.[0] ?? (o.set || 5)) /* where the stop line is */; if (S2.some((b) => { for (let i = 0; i < b.signals.length; i += 6) if (b.signals[i + 4] === n.id && abs(turn(b.signals[i + 2] - o.th)) < 0.4 && (b.signals[i] - n.x) * cos(o.th) + (b.signals[i + 1] - n.y) * sin(o.th) < z - 0.4 /* not behind whoever waits at the line */) return true; return false; })) continue;
          const h = o.e.w / 2 + 0.8; for (const [th, w, s, far = 6] of [[o.th, h, z - 1.2], [o.th, -h, z - 1.2], [o.th, h, z - 4], [o.th, -h, z - 4], [o.th, h, 0, 9], [o.th, -h, 0, 9], [o.th, h, -z * 0.6, 12], [o.th, -h, -z * 0.6, 12], [o.th, h, z * 0.5, 16], [o.th, -h, z * 0.5, 16], [o.th, h, z - 8, 24], [o.th, -h, z - 8, 24], null, [o.th, h, z + 0.8], [o.th, -h, z + 0.8], [o.th, h, z + 4]].map((v) => v || [o.th, 0, z, -1])) { const p = far < 0 ? island(n, o, z) : corner(th, w, s, far), on = p && (p[0] - n.x) * cos(th) + (p[1] - n.y) * sin(th); if (!p || !ok(p[0], p[1]) || on > (s > z ? z + 4.5 : z - 0.5) || on < -26) continue; bins.get(key(p[0], p[1]))?.signals.push(p[0], p[1], o.th, o.group, n.id, 0); break; } } }
      else if (n.stops && F.sv) for (const o of n.out) { if (!o.halt || !(o.end === 1 || !o.e.one)) continue; const p = corner(o.th, o.e.w / 2 + 0.7, (o.set || 5) + 3); if (!p || !ok(p[0], p[1]) || plates.some((v) => hypot(v.x - p[0], v.y - p[1]) < 11)) continue; bins.get(key(p[0], p[1]))?.stops.push(p[0], p[1], o.th, 0); }
    }
  }
  /** No kerb anywhere near, as under the highway over 3rd Avenue: the light stands between the roadways, on the first spot beyond the line that no lane runs over. */
  function island(n, o, z) {
    const c = cos(o.th), s = sin(o.th); let best = null, bd = 1e9; for (const off of [0.5, 0.1, -0.5]) if (!best) for (let a = z - 1.2; a > -20; a -= 1.2) for (let w = -16; w <= 16; w += 0.8) { const x = n.x + c * a - s * w, y = n.y + s * a + c * w, d = abs(w) + abs(z - 5 - a) * 0.5; if (d >= bd || abs(w) < o.e.w / 2 + 0.6 || !ok(x, y) || solid(x, y)) continue; let free = true; for (const e of edges) { if (e.bridge && e.rank > 4) continue; for (let i = 0; free && i + 1 < e.s.length; i++) { const ax = e.pts[i * 2], ay = e.pts[i * 2 + 1], dx = e.pts[i * 2 + 2] - ax, dy = e.pts[i * 2 + 3] - ay, f = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (hypot(x - ax - dx * f, y - ay - dy * f) < e.w / 2 + off) free = false; } if (!free) break; } if (free) { bd = d; best = [x, y]; } } return best;
  }
  function edgeAt(x, y, th, far) { let best = null, bd = far; for (const e of edges) { if (e.bridge && e.rank > 4) continue; for (let i = 0; i + 1 < e.s.length; i++) { const ax = e.pts[i * 2], ay = e.pts[i * 2 + 1], dx = e.pts[i * 2 + 2] - ax, dy = e.pts[i * 2 + 3] - ay, l2 = dx * dx + dy * dy || 1, f = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), d = hypot(x - ax - dx * f, y - ay - dy * f); if (d < bd && (th === null || abs(sin(atan2(dy, dx) - th)) < 0.4)) { bd = d; best = { e, s: e.s[i] + Math.sqrt(l2) * f }; } } } return best; }
  function humps() {
    const H0 = q.h || [], had = []; for (let i = 0; i + 3 < H0.length; i += 4) {
      const kind = H0[i + 3] ? 1 : 0, r = edgeAt(H0[i] / 10, H0[i + 1] / 10, H0[i + 3] === 2 ? null : (H0[i + 2] / 180) * PI, kind ? 16 : 10); if (!r) continue; const { e } = r, [s0, s1] = e.stop || [0, e.len]; let s = r.s;
      if (kind) { const w = (e.walks || []).map((v) => v.s).sort((a, b) => abs(a - s) - abs(b - s))[0]; if (w !== undefined && abs(w - s) < 14) s = w; else if (e.len > 12) s = clamp(s, 5, e.len - 5); } else { if (s1 - s0 < 22) continue; s = clamp(s, s0 + 10, s1 - 10); }
      if (had.some((v) => v[0] === e && abs(v[1] - s) < 12)) continue; had.push([e, s]); along(e, s, q3); const [x, y, th] = q3; let a = 0, b = 0; const c = cos(th), n = sin(th); if (at(x, y) > -1) continue; while (a < 12 && at(x - n * a, y + c * a) < 0.06) a += 0.1; while (b < 12 && at(x + n * b, y - c * b) < 0.06) b += 0.1; if (a + b < 4 || a + b > 23) continue; const o = (a - b) / 2; hump(e, x - n * o, y + c * o, c, n, (a + b) / 2, kind, o, th);
    }
  }
  /** One hump: slices of asphalt that rise and fall, and on them the paint: teeth that point up the ramp, bars where people cross. */
  function hump(e, x, y, c, s, w, kind, o, th) {
    const b = home(x, y); if (!b) return; b.bumps.push(x, y, th, w, kind, 0); const L = list(x, y), [l, f] = BUMP[kind], no = floor(rnd(x + t.x0, y + t.y0) * 255), age = 0.1 + 0.5 * rnd(y + t.y0, x + t.x0), P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const piece = (u0, u1, v0, v1, v2, v3, k, lay, a, up = 0) => L.free.push(...P(u0, v0), ...P(u1, v1), ...P(u1, v2), ...P(u0, v3), 0, max(0.05, v3 - v0), 6, 40, k, lay * 16 + (count++ & 7), lift(kind, u0) + up, lift(kind, u1) + up, a, 0, no, 0); // v0..v3: across the street at the lower and the upper edge
    const cuts = kind ? [-l, -f, f, l] : low ? [-l, -1.2, -0.5, 0.5, 1.2, l] : [-l, -1.5, -1.1, -0.66, -0.22, 0.22, 0.66, 1.1, 1.5, l]; for (let i = 0; i + 1 < cuts.length; i++) piece(cuts[i], cuts[i + 1], -w, -w, w, w, K.patch, LAY.young, age);
    const white = K.paint + INK.white, wear = 0.15 + 0.4 * rnd(x + t.x0, y + t.y0, 2); for (const lane of lanesOf(e).lanes) { const d = lane.dir, v0 = lane.o - o; for (const k of [-0.95, 0, 0.95]) { const v = v0 + k * min(1, lane.w / 3.2); if (abs(v) > w - 0.5) continue; const n = kind ? 1 : 3, a0 = l - 0.08, a1 = kind ? f + 0.12 : 0.35; for (let i = 0; i < n; i++) { const g0 = i / n, g1 = (i + 1) / n, u0 = -(a0 + (a1 - a0) * g0), u1 = -(a0 + (a1 - a0) * g1), h0 = 0.3 * (1 - g0), h1 = 0.3 * (1 - g1) + 0.005; if (d > 0) piece(u0, u1, v - h0, v - h1, v + h1, v + h0, white, LAY.iron, wear, 0.004); else piece(-u1, -u0, v - h1, v - h0, v + h0, v + h1, white, LAY.iron, wear, 0.004); } } }
    if (kind) for (let v = -w + 0.7; v < w - 0.5; v += 0.92) piece(-1.55, 1.55, v, v, v + 0.31, v + 0.31, white, LAY.iron, wear, 0.004);
  }
  /** Rubber kerbs with posts that keep who turns left out of the short cut: on the middle line of the wider street, from the crossing outwards. */
  function calm(x, y) {
    let n = null, bd = 20; for (const v of nodes) { const d = hypot(v.x - x, v.y - y); if (v.cross && d < bd) { bd = d; n = v; } } if (!n || n.calm) return; n.calm = true; for (const o of n.out) { const { e } = o; if (e.one || e.w < 9 || e.len < 24 || o.group) continue; const mid = lanesOf(e).strips.find((v, i, A) => i && v.dir === 1 && A[i - 1].dir === -1)?.a; if (mid === undefined) continue; const from = (e.walks || []).map((v) => (o.end ? e.len - v.s : v.s)).sort((a, b) => a - b)[0] ?? o.set; for (const d of [-3.4, -2.5, 2.6, 3.5, 4.4]) { const s = o.end ? e.len - from - d : from + d; if (s < 1 || s > e.len - 1) continue; along(e, s, q3); const u = q3[0] - sin(q3[2]) * mid, v = q3[1] + cos(q3[2]) * mid; if (at(u, v) < -2) thing('kerbpost', u, v, 0, q3[2], 1, 0.12, 0.9); } }
  }
  /** A bed in the sidewalk that takes the water of the gutter: along the kerb, with a low rail round it. */
  function garden(x, y, l, w, kind) {
    const q0 = toKerb(x, y, 0.35 + w / 2, 7); if (!q0) return; const size = l < 3.5 ? 3 : l < 4.9 ? 4 : 6, stand = []; for (const v of F.sv?.poles || []) if (hypot(v.x - x, v.y - y) < 14) stand.push(v.x, v.y); for (const B of bins.values()) for (const [k, n] of [['lamps', 4], ['stops', 4], ['signals', 6]]) for (let i = 0; i < B[k].length; i += n) if (hypot(B[k][i] - x, B[k][i + 1] - y) < 14) stand.push(B[k][i], B[k][i + 1]);
    for (const step of [0, 1, -1, 2, -2, 3, -3]) { // beside the poles, not round them
      const p = step ? toKerb(q0[0] - sin(q0[2]) * step, q0[1] + cos(q0[2]) * step, 0.35 + w / 2, 1) : q0; if (!p) continue; const [u, v, h] = p, nx = -cos(h), ny = -sin(h); if (solid(u + nx * (w / 2 + 0.9), v + ny * (w / 2 + 0.9)) || F.sv?.points.some((r) => abs(r.x - u) < 2 && abs(r.y - v) < 2)) continue;
      let ok2 = true; for (let i = 0; i < stand.length; i += 2) { const dx = stand[i] - u, dy = stand[i + 1] - v; if (abs(dx * cos(h) + dy * sin(h)) < 0.9 && abs(-dx * sin(h) + dy * cos(h)) < size / 2 + 0.2) ok2 = false; }
      const a = h + PI / 2; for (const o of [-l / 2, l / 2]) if (abs(at(u + cos(a) * o, v + sin(a) * o) - 0.35 - w / 2) > 0.35) ok2 = false; if (!ok2 || edges.some((e) => e.walks?.some((k) => { along(e, k.s, q3); return hypot(q3[0] - u, q3[1] - v) < e.w / 2 + 3.4 && abs(cos(q3[2]) * (u - q3[0]) + sin(q3[2]) * (v - q3[1])) < size / 2 + 2; }))) continue;
      if (!thing(`bed${size}${kind & 1 ? 'g' : ''}`, u, v, KERB, h, 1)) return; const b = home(u, v); for (let o = -size / 2 + 0.6; o < size / 2; o += 1) b.posts.push(u + cos(a) * o, v + sin(a) * o, 0.6, 0.5); return;
    }
  }
  /** Lines of a court on its asphalt, and what stands on it. */
  function court(x, y, th, l, w, sport, ground) {
    if (at(x, y) < 1.5) return; const c = cos(th), s = sin(th), b = list(x, y); if (!b) return; const no = floor(rnd(x + t.x0, y + t.y0) * 255), wear = 0.1 + 0.5 * rnd(y + t.y0, x + t.x0, 3), P = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    const line = (u0, v0, u1, v1, wide = 0.05, ink = INK.white) => { const p = P((u0 + u1) / 2, (v0 + v1) / 2), a = th + atan2(v1 - v0, u1 - u0), hx = hypot(u1 - u0, v1 - v0) / 2, e = [...p, cos(a), sin(a), hx, wide / 2, 0.022, K.paint + ink, LAY.paint * 16 + 8 + (count++ & 7), KERB, wear, 0, no, 0, hx > 2 ? 1 : 0, 0, 0, 0, 0]; if (e[14]) { const rx = abs(e[2]) * hx + 0.1, ry = abs(e[3]) * hx + 0.1; for (let j = floor((p[1] - ry) / CS); j <= floor((p[1] + ry) / CS); j++) for (let i = floor((p[0] - rx) / CS); i <= floor((p[0] + rx) / CS); i++) list((i + 0.5) * CS, (j + 0.5) * CS)?.box.push(...e); } else list(p[0], p[1])?.box.push(...e); };
    KIT[sport]?.(l, w, { line: ground === 3 ? () => {} : line, put: (name, u, v, h, r = 0, top = 1, k = 1) => thing(name, ...P(u, v), KERB, th + h, k, r, top), wall: (u0, v0, u1, v1) => home(x, y).walls.push(...P(u0, v0), ...P(u1, v1)), low, r: rnd(x + t.x0, y + t.y0, 5) });
  }
  /** Tables before a restaurant the city has given leave: along its wall, or behind a low planted fence in the parking lane. */
  function tables(x, y, th, road) { // several restaurants of one house share its front
    const taken = (u, v, r) => { for (let i = 0; i < set.length; i += 2) if (hypot(set[i] - u, set[i + 1] - v) < r) return true; return false; };
    const e = edgeAt(x, y, th, 60); if (!e) return; along(e.e, e.s, q3); const dx = q3[0] - x, dy = q3[1] - y, d = hypot(dx, dy); if (d < 2) return; const c = dx / d, s = dy / d, tx = -s, ty = c, luck = rnd(x + t.x0, y + t.y0, 7), clear = (u, v, r) => at(u, v) > 2.4 && !solid(u, v) && ![...(F.sv?.points || []), ...(F.sv?.poles || []), ...(F.sv?.trees || [])].some((p) => abs(p.x - u) < r && abs(p.y - v) < r);
    if (!road) { let n = 0; for (const o of [0, 1.9, -1.9, 3.8, -3.8]) { // the wall of the drawn house can stand a little before or behind the official one
        let k = -3; while (k < 1.5 && !solid(x + c * k + tx * o, y + s * k + ty * o)) k += 0.25; if (k >= 1.5) continue; while (k < d && solid(x + c * k + tx * o, y + s * k + ty * o)) k += 0.25; k = max(k, 0); if (k > 4 || k >= d - 2) continue;
        const u = x + c * (k + 0.95) + tx * o, v = y + s * (k + 0.95) + ty * o; if (!clear(u, v, 0.95) || taken(u, v, 1.8)) continue; const h = atan2(s, c); set.push(u, v); if (thing('cafe', u, v, KERB, h, 1, 0.42, 0.75)) for (const q of [-0.64, 0.64]) home(u, v).posts.push(u - s * q, v + c * q, 0.27, 0.9); /* its two chairs: nobody walks through them */ if (luck > 0.4) thing('shade', u, v, KERB, h); if (++n > 3) break; } return; }
    const E = e.e, sd = (x - q3[0]) * -sin(q3[2]) + (y - q3[1]) * cos(q3[2]) > 0 ? 1 : -1, pk = sd > 0 ? lanesOf(E).parkL : lanesOf(E).parkR, [s0, s1] = E.stop || [0, E.len]; if (!pk) return;
    for (const o of [0, 2, -2, 4, -4, 6, -6]) { // as near to the door as hydrants, trunks at the kerb, crossings and the neighbours let it stand
      const at2 = e.s + o; if (at2 < s0 + 5 || at2 > s1 - 5) continue; along(E, at2, q3); const h = q3[2], c2 = cos(h), s2 = sin(h), u = q3[0] - s2 * pk.o, v = q3[1] + c2 * pk.o, hit = (p, r) => abs((p.x - u) * c2 + (p.y - v) * s2) < 3.1 + r && abs(-(p.x - u) * s2 + (p.y - v) * c2) < 1.1 + r;
      if (at(u, v) > -0.6 || taken(u, v, 6.8) || F.sv?.points.some((p) => p.kind === 1 && hypot(p.x - u, p.y - v) < 8) || F.sv?.trees.some((p) => hit(p, 0.35)) || F.sv?.poles.some((p) => hit(p, 0.1)) || [-3, 3].some((k) => at(u + c2 * k, v + s2 * k) > -0.6)) continue;
      set.push(u, v); home(u, v)?.decks.push(u, v, 0, h + (sd > 0 ? 0 : PI)); /* they come and go with the season: facts-set.js, and the cars in their place: traffic.js */ return;
    }
  }
}
