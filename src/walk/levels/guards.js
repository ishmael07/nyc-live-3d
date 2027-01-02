// Guard rails along the highways where they lie on the ground: the steel beam on posts beside the roadway, the concrete barrier between two that run against each other. On viaducts and in cuts the barriers belong to the road (shape.js); here nothing stood at all.
// Nobody has them in a list. They follow the kerb of the city's own survey (streets.kerb), some hand-widths behind it, and where there is no kerb (a ramp leaves, a street crosses, a turning bay) there is no rail.
import { GROUND, GHOST } from './net.js';
import { K, band, profile } from './shape.js';
import { hills } from '../../height.js'; import { CS } from '../tile.js';
const { abs, hypot, min, max, floor, ceil, round, atan2 } = Math;
export const STEP = 3, CHUNK = CS; const LEAST = 15, OUT = 0.3, SEE = 6.4, HIGH = 0.76, WALL = 0.86;
const NAMED = /^(FDR Drive|Franklin D|Harlem River Drive|Miller Highway|(Henry Hudson|Grand Central|Belt|Shore|Cross Island|Bronx River|Hutchinson River|Jackie Robinson|Saw Mill River|Laurelton|Southern|Korean War Veterans|Gowanus|Staten Island) Parkway)|Expressway|Expwy|Thruway|Turnpike/, RUSTY = /Bronx River|Hutchinson|Henry Hudson|Saw Mill/; // parkways that got the steel that is left to rust
export const fast = (e) => !!e.hw && !e.link && !e.bridge && !e.ghost && !e.street && !e.drawn && !e.hall && NAMED.test(e.name);
const NONE = [], kindOf = (e, k) => e.f[k] & 7, way = (e, k) => { const l = e.s[k + 1] - e.s[k] || 1; return [(e.x[k + 1] - e.x[k]) / l, (e.y[k + 1] - e.y[k]) / l]; };

/** The roadway that comes towards this one, seen from a place beside it: how far its near edge is from the middle of ours, or 1e9. o: how far to the left of our middle the place lies. */
function against(net, e, x, y, ux, uy, o) { let best = 1e9; net.all(x - uy * o, y + ux * o, 0.3, (q, j, z, O) => { if (q === e || !q.hw || q.ghost || kindOf(q, j) !== GROUND) return; const [a, b] = way(q, j); if (a * ux + b * uy > -0.85) return; best = min(best, o + O - q.w / 2); }); return best; }
/** Where the rail stands beside one place of a road: { o: metres from its middle to the side sg, wall: concrete } or null. */
function spot(G, e, x, y, ux, uy, sg) {
  const { net, kerb } = G, w = e.w / 2, at = (o) => kerb(x - uy * o * sg, y + ux * o * sg); let a = w - 1.6, ka = at(a); if (ka >= 0) return null; // the road is not where the map has it
  for (let o = a + 0.5; o < w + SEE; o += 0.5) {
    const k = at(o); if (k < 0) { ka = k; a = o; continue; } const edge = a + (0.5 * -ka) / (k - ka || 1); let b = edge + 0.4; while (b < edge + 3 && at(b) > 0) b += 0.3; const room = b - edge;
    if (room >= 2.9) return { o: edge + OUT, wall: false }; if (sg > 0 && against(net, e, x, y, ux, uy, b + 1.2) < 1e9) return ux > 0 || (ux === 0 && uy > 0) ? { o: edge + room / 2, wall: true } : null; return room >= 0.8 ? { o: edge + room / 2 - 0.1, wall: false } : null;
  }
  if (sg < 0) return null; for (let o = w + 0.6; o < w + 7; o += 0.8) { const q = against(net, e, x, y, ux, uy, o); if (q > 1e8) continue; const gap = q - w; return gap > 0.7 && (ux > 0 || (ux === 0 && uy > 0)) ? { o: w + gap / 2, wall: true } : null; } return null; // one paved surface for both ways
}
/** The lanes of the streets in a square, as the traffic drives them: [ax, ay, bx, by, ...], sorted into cells. tiles: the graphs of the street map. */
export function lanes(tiles, x0, y0, size, pad = 24) {
  const o = [], cells = new Map(); for (const g of tiles) for (const e of g?.edges || []) { if (!e.lanes.length) continue; const P = e.pts; for (let i = 0; i + 3 < P.length; i += 2) { const ax = P[i], ay = P[i + 1], bx = P[i + 2], by = P[i + 3]; if (max(ax, bx) < x0 - pad || min(ax, bx) > x0 + size + pad || max(ay, by) < y0 - pad || min(ay, by) > y0 + size + pad) continue; const l = hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l; for (const q of e.lanes) o.push(ax + nx * q.o, ay + ny * q.o, bx + nx * q.o, by + ny * q.o); } }
  for (let i = 0; i < o.length; i += 4) { const n = ceil(hypot(o[i + 2] - o[i], o[i + 3] - o[i + 1]) / 4) || 1; let was = null; for (let k = 0; k <= n; k++) { const q = cellOf(o[i] + ((o[i + 2] - o[i]) * k) / n, o[i + 1] + ((o[i + 3] - o[i + 1]) * k) / n); if (q === was) continue; was = q; const c = cells.get(q); if (c) c.push(i); else cells.set(q, [i]); } } return { o, cells };
}
const cellOf = (x, y) => floor(x / 6) * 65536 + floor(y / 6);
/** Is there room: no house, no lane, no other road on a bank or in a cut. */
const free = (G, x, y) => { if (G.blocked?.(x, y)) return false; const L = G.lanes?.o; if (L) for (let a0 = -1; a0 <= 1; a0++) for (let b0 = -1; b0 <= 1; b0++) for (const i of G.lanes.cells.get(cellOf(x + a0 * 3, y + b0 * 3)) || NONE) { const dx = L[i + 2] - L[i], dy = L[i + 3] - L[i + 1], X = x - L[i], Y = y - L[i + 1], u = max(0, min(1, (X * dx + Y * dy) / (dx * dx + dy * dy || 1))), a = X - dx * u, b = Y - dy * u; if (a * a + b * b < 2.4) return false; } let ok = true; G.net.all(x, y, 0.6, (q, j, z) => { const t = kindOf(q, j); if (t !== GROUND && t !== GHOST && abs(z) < 3.4) ok = false; }); return ok; };
/** The rails in the square of `size` metres from x0, y0. G: { edges: the fast ones, net, kerb(x, y), blocked(x, y) }. Each: { e, sg, wall, pts: [{ x, y, s, ux, uy }], head, tail: does it really end there }. */
export function plan(G, x0, y0, size = CHUNK) { const g = planning(G, x0, y0, size); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same a little at a time. */
export function* planning(G, x0, y0, size = CHUNK) {
  const out = [], M = 26, inn = (x, y, m) => x >= x0 - m && x < x0 + size + m && y >= y0 - m && y < y0 + size + m;
  for (const e of G.edges) {
    if (e.x1 < x0 - M || e.x0 > x0 + size + M || e.y1 < y0 - M || e.y0 > y0 + size + M) continue; const runs = [null, null];
    const close = (n, end) => { const r = runs[n]; runs[n] = null; if (!r || r.pts.length < 2) return; r.tail = end; const P = r.pts, long = P[P.length - 1].s - P[0].s; if (long < LEAST && r.head && r.tail) return; const O = P.map((p) => p.o); for (let i = 1; i + 1 < P.length; i++) P[i].o = (O[i - 1] + O[i] * 2 + O[i + 1]) / 4; for (const p of P) { p.x = p.cx - p.uy * p.o * r.sg; p.y = p.cy + p.ux * p.o * r.sg; }
      let cut = null; const put = () => { if (cut && cut.pts.length > 1) out.push(cut); cut = null; }; for (let i = 0; i + 1 < P.length; i++) { const p = P[i], q = P[i + 1]; if (!inn((p.x + q.x) / 2, (p.y + q.y) / 2, 0)) { put(); continue; } cut ||= { e, sg: r.sg, wall: r.wall, pts: [p], head: r.head && i === 0, tail: false }; cut.pts.push(q); if (i + 2 === P.length) cut.tail = r.tail; } put(); };
    for (let k = 0; k < e.f.length; k++) {
      if (kindOf(e, k) !== GROUND) { close(0, false); close(1, false); continue; } /* there the road has its own barrier: it goes on without a cushion */ if (max(e.x[k], e.x[k + 1]) < x0 - M || min(e.x[k], e.x[k + 1]) > x0 + size + M || max(e.y[k], e.y[k + 1]) < y0 - M || min(e.y[k], e.y[k + 1]) > y0 + size + M) { close(0, false); close(1, false); continue; }
      const [ux, uy] = way(e, k), from = k === 0 || kindOf(e, k - 1) !== GROUND, to = k === e.f.length - 1 || kindOf(e, k + 1) !== GROUND, i0 = ceil(e.s[k] / STEP), S = from && i0 * STEP > e.s[k] + 0.3 ? [e.s[k]] : []; for (let i = i0; i * STEP < e.s[k + 1] - (to ? 0.3 : 0); i++) S.push(i * STEP); if (to) S.push(e.s[k + 1]); for (const s of S) {
        const x = e.x[k] + ux * (s - e.s[k]), y = e.y[k] + uy * (s - e.s[k]); if (!inn(x, y, M)) { close(0, false); close(1, false); continue; } yield;
        if (G.known && !G.known(x, y)) { close(0, false); close(1, false); continue; } /* the ground there is not loaded: its own square goes on with it */ for (const n of [0, 1]) { const sg = n ? -1 : 1, q = spot(G, e, x, y, ux, uy, sg), r = runs[n], p = r?.pts[r.pts.length - 1]; if (!q || !free(G, x - uy * q.o * sg, y + ux * q.o * sg)) { close(n, true); continue; } if (r && (r.wall !== q.wall || abs(p.o - q.o) > 0.9 || p.s >= s)) close(n, true); const first = !runs[n], edge = (from && s === S[0]) || !inn(x - ux * STEP, y - uy * STEP, M); (runs[n] ||= { sg, wall: q.wall, pts: [], head: first && !edge }).pts.push({ cx: x, cy: y, ux, uy, s, o: q.o, x: 0, y: 0 }); }
      }
    }
    close(0, false); close(1, false);
  }
  return out;
}
/** The lines nobody gets through: [ax, ay, bx, by, height] with the straight stretches in one. */
export function lines(runs) { const o = []; for (const r of runs) { const P = r.pts; let a = 0; for (let i = 1; i < P.length; i++) { if (i + 1 < P.length && P[i + 1].s - P[a].s < 14) { const p = P[a], q = P[i + 1], l = hypot(q.x - p.x, q.y - p.y) || 1; let off = 0; for (let j = a + 1; j <= i; j++) off = max(off, abs((P[j].x - p.x) * (q.y - p.y) - (P[j].y - p.y) * (q.x - p.x)) / l); if (off < 0.06) continue; } o.push([P[a].x, P[a].y, P[i].x, P[i].y, r.wall ? WALL : HIGH]); a = i; } } return o; }
const HALF = [[-0.3, 0], [-0.25, 0.08], [-0.11, 0.33], [-0.07, WALL], [0, WALL]], BEAM = [[0.08, 0.44], [0, 0.49], [0, 0.53], [0.075, 0.585], [0, 0.64], [0, 0.68], [0.08, 0.73]], PLAIN = [[0.03, 0.44], [0, 0.585], [0.03, 0.73]];
/** Their shape, into a bag (shape.js). */
export function shape(M, runs, low = false) {
  for (const r of runs) {
    const T = r.pts.map((p, i, P) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b.x - a.x, b.y - a.y) || 1, z = hills.earth(p.x, p.y); return { x: p.x, y: p.y, z /* what a retaining wall does to the ground there */, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l, s: p.s, far: 200 }; }), ext = [0, 0, 0], at = (t, d, o) => [t.x + t.ux * d - t.uy * o * r.sg, t.y + t.uy * d + t.ux * o * r.sg], X = (t) => [0, 0, atan2(t.uy, t.ux), 200];
    if (r.wall) { M.kind(K.CONC, 6, 1, 0); for (const s of [1, -1]) profile(M, T, HALF, s, 'h', ext); for (const [on, t, d] of [[r.head, T[0], -1], [r.tail, T[T.length - 1], 1]]) if (on) { M.kind(K.CONC, 9, 9, 0); M.box(...at(t, d * 0.35, 0), t.z - 0.1, t.z + 0.8, 0.36, 0.28, t.ux, t.uy, X(t)); } continue; }
    if (RUSTY.test(r.e.name)) M.kind(K.STEEL, 5, 0, 0); else M.kind(K.RAIL, 0, 0, 0); profile(M, T, low ? PLAIN : BEAM, r.sg, 'h', ext); profile(M, T, [[0.084, 0.73], [0.084, 0.44]], r.sg, 'h', ext);
    const gap = low ? 3.8 : 1.905; for (let k = 0, i = ceil(T[0].s / gap); i * gap < T[T.length - 1].s; i++) { const s = i * gap; while (k < T.length - 2 && T[k + 1].s < s) k++; const a = T[k], b = T[k + 1], t = (s - a.s) / (b.s - a.s || 1), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t, o = 0.17 * r.sg; M.box(x - a.uy * o, y + a.ux * o, z - 0.3, z + 0.71, 0.05, 0.085, a.ux, a.uy, X(a), 'abcdt'); }
    for (const [on, t, d] of [[r.head, T[0], -1], [r.tail, T[T.length - 1], 1]]) if (on) { M.kind(K.CONC, 9, 9, 0); M.box(...at(t, d * 0.1, 0.03), t.z + 0.36, t.z + 0.78, 0.12, 0.17, t.ux, t.uy, X(t)); }
  }
  return M;
}
/** In the street: a square of the ground gets its rails as soon as all round it is there. piece(bag, x, y, name): makes a mesh of it. */
export function createGuards({ streets, levels, low = false }) {
  const made = new Map(), FAR = low ? 120 : 250, beside = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => streets.get(c.ox + CHUNK * (0.5 + a), c.oy + CHUNK * (0.5 + b))); let edges = null, beat = 0, G = null, job = null;
  const passes = (c) => edges.some((e) => e.x1 > c.ox - 9 && e.x0 < c.ox + CHUNK + 9 && e.y1 > c.oy - 9 && e.y0 < c.oy + CHUNK + 9), gone = (c) => { const m = made.get(c); made.delete(c); if (m) { m.removeFromParent(); m.geometry.dispose(); } }; streets.on.drop.push(gone);
  function fence(c, runs) { const L = lines(runs); if (!L.length) return; const W = L.flatMap((q) => q.slice(0, 4)), on = (a) => { const o = new Float32Array(a.length + W.length); o.set(a); o.set(W, a.length); return o; }; if (c.allWalls && c.allWalls !== c.walls) { c.allWalls = on(c.allWalls); c.walls = on(c.walls); } else { c.walls = on(c.walls); if (c.allWalls) c.allWalls = c.walls; } c.guards = L.flatMap(([ax, ay, bx, by, h]) => [(ax + bx) / 2, (ay + by) / 2, atan2(by - ay, bx - ax), hypot(bx - ax, by - ay), h]); }
  function finish(c, runs) { if (!runs.length) { made.set(c, null); return; } const m = levels.piece((B) => shape(B, runs, low), c.ox + CHUNK / 2, c.oy + CHUNK / 2, `guards ${c.i},${c.j}`); made.set(c, m); if (m) { m.visible = true; m.castShadow = m.receiveShadow = true; m.userData.cast = 0b0011; } fence(c, runs); }
  return {
    get count() { let n = 0; for (const m of made.values()) if (m) n++; return n; }, made,
    update(x, y) {
      if (job) { const { c, g } = job, t0 = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t0 < 1); if (r.done) { job = null; if (streets.chunks.get(`${c.i},${c.j}`) === c) finish(c, r.value); } return; }
      if (beat++ % 5 || !levels.net || !levels.piece) return; if (!edges) { edges = levels.edges.filter(fast); G = { edges, net: levels.net, kerb: streets.kerb, blocked: streets.blocked, known: (a, b) => !!streets.get(a, b) }; }
      let best = null, bd = 1e9; for (const c of streets.chunks.values()) { if (!c?.ox) continue; const d = hypot(max(0, abs(x - c.ox - CHUNK / 2) - CHUNK / 2), max(0, abs(y - c.oy - CHUNK / 2) - CHUNK / 2)), m = made.get(c); if (m) m.visible = d < FAR; if (m === undefined && !passes(c)) { made.set(c, null); continue; } if (m === undefined && d < bd && d < FAR && streets.tiles.get(c.tile) && (d < 45 || beside(c))) { bd = d; best = c; } }
      if (!best) return; G.lanes = lanes(streets.tiles.values(), best.ox, best.oy, CHUNK); job = { c: best, g: planning(G, best.ox, best.oy) };
    },
    dispose() { for (const c of [...made.keys()]) gone(c); const i = streets.on.drop.indexOf(gone); if (i >= 0) streets.on.drop.splice(i, 1); },
  };
}
