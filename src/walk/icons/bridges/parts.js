// The kit of parts of which every bridge of table.js is put together: roadways with their barriers, lamps and drains, girders on columns, hung decks, towers, trusses, arches, stays, lifting, turning and tilting spans, stone piers.
// All parts are drawn in the straight frame of the bridge (x along, y across, z up); Bender lays the finished shape along the line on the map.
import { surface, rect, decal } from '../kit.js';
import { Smith } from '../steel.js';

export const { hypot, abs, max, min, round, ceil, sin, cos, sqrt, PI } = Math, lerp = (a, b, k) => a + (b - a) * k, BOTH = [-1, 1], clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const Q = [0, 0], D = [0, 0];
export class Bender extends Smith {
  constructor(o, b) { super(o); this.way = b; this.plain = true; /* floodlight without shade: baking that takes too long for so many towers */ }
  /** Bends the finished shape along the line, once. */
  warp() { if (this.bent) return false; this.bent = true; const { line, org } = this.way, p = this.p, n = this.n; for (let i = 0, k = 0; i < p.length; i += 3, k += 4) { const t = p[i]; line.place(t, p[i + 1], Q); line.dir(t, D); p[i] = Q[0] - org[0]; p[i + 1] = Q[1] - org[1]; const a = n[k], b = n[k + 1]; n[k] = round(a * D[0] - b * D[1]); n[k + 1] = round(a * D[1] + b * D[0]); } return true; }
  done() { this.warp(); return super.done(); }
  /** A profile [[t, z], ...] seen from the right-hand side, counter-clockwise, drawn out from o0 to o1. */
  drawn(P, o0, o1, sides = true) { if (sides) { this.facet(P.map(([t, z]) => [t, o0, z])); this.facet([...P].reverse().map(([t, z]) => [t, o1, z])); } for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = hypot(b[0] - a[0], b[1] - a[1]); this.quad([a[0], o0, a[1]], [a[0], o1, a[1]], [b[0], o1, b[1]], [b[0], o0, b[1]], { uv: [[o0, 0], [o1, 0], [o1, l], [o0, l]] }); } return this; }
  /** The same across the bridge: a profile [[o, z], ...] seen from the start of the bridge with o to the left ... drawn out from t0 to t1. */
  across(P, t0, t1) { this.facet(P.map(([o, z]) => [t1, o, z])); this.facet([...P].reverse().map(([o, z]) => [t0, o, z])); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = hypot(b[0] - a[0], b[1] - a[1]); this.quad([t1, a[0], a[1]], [t0, a[0], a[1]], [t0, b[0], b[1]], [t1, b[0], b[1]], { uv: [[t1, 0], [t0, 0], [t0, l], [t1, l]] }); } return this; }
  /** Four-sided leg that grows narrower: [t, o, z, depth, width] below and above. */
  leg(a, b, skip = 'tb') { const c = ([t, o, z, d, w]) => [[t - d / 2, o - w / 2, z], [t + d / 2, o - w / 2, z], [t + d / 2, o + w / 2, z], [t - d / 2, o + w / 2, z]], A = c(a), B = c(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, l = i % 2 ? a[4] : a[3], m = i % 2 ? b[4] : b[3]; this.quad(A[i], A[j], B[j], B[i], { uv: [[-l / 2, a[2]], [l / 2, a[2]], [m / 2, b[2]], [-m / 2, b[2]]] }); } if (!skip.includes('t')) this.quad(...B); if (!skip.includes('b')) this.quad(...A.reverse()); return this; }
}
// ---------------------------------------------------------------- surfaces
const hex = (c, k) => '#' + [1, 3, 5].map((i) => round(clamp(parseInt(c.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join(''), made = new Map();
let shared = null; const all = (n, o) => surface(`br ${n}`, o);
/** What all bridges have in common: ropes, roads, concrete, stone, lamps. */
export const common = () => (shared ||= {
    cable: all('cable', { kind: 'paint', c: '#a3a59f', rough: 0.55, relief: 0.4, soot: 0, rust: 0.05 }), band: all('band', { kind: 'paint', c: '#777b7b', rough: 0.6, soot: 0, rust: 0.08 }), guard: all('guard', { kind: 'lace', c: '#8f9494', rough: 0.5, soot: 0, rust: 0.05, lace: [0, 0, 0, 0.02, 2.4, 0.13, 0.4, 0.2, 0.8] }), handrope: all('handrope', { kind: 'lace', c: '#7d8080', rough: 0.6, soot: 0, lace: [0, 0, 0, 0, 12, 0.05, 1.1, 0.035, 1.12] }),
    road: all('road', { kind: 'road', c: '#4b4b4a', layer: 9, relief: 1, rough: 0.95 }), conc: all('concrete', { kind: 'stone', c: '#a29e95', layer: 6, relief: 0.8, soot: 0.5 }), barrier: all('barrier', { kind: 'stone', c: '#aeaaa1', layer: 6, relief: 0.6, soot: 0.35, block: [6, 2], jw: 0.02, vary: 0.05 }), path: all('path', { kind: 'stone', c: '#8f8d87', layer: 6, relief: 0.7, soot: 0.1, block: [3, 40], jw: 0.015, vary: 0.06 }), soffit: all('soffit', { kind: 'stone', c: '#77746d', layer: 6, relief: 0.6, soot: 0.2 }),
    granite: all('granite', { kind: 'stone', c: '#9a9184', layer: 5, block: [1.6, 0.72], jw: 0.02, vary: 0.14, relief: 1.3, soot: 0.6 }), dressed: all('dressed', { kind: 'stone', c: '#a69d8f', layer: 3, soot: 0.5 }), dark: all('dark', { kind: 'stone', c: '#26282a', layer: 3, soot: 0 }), pole: all('pole', { kind: 'paint', c: '#8c9091', rough: 0.45, soot: 0, rust: 0.03 }), glow: all('glow', { kind: 'paint', c: '#e8e4d8', rough: 0.4, flood: [3, -9, 400], soot: 0 }), wood: all('wood', { kind: 'stone', c: '#5a4c3c', layer: 14, block: [3, 0.3], jw: 0.02, vary: 0.25, soot: 0.5 }), ties: all('ties', { kind: 'lace', c: '#3d3732', rough: 0.9, relief: 0.4, soot: 0, rust: 0.2, lace: [0, 0, 0, 0, 0.56, 0.28, 0, 0, 40] }), steelrail: all('steel rail', { kind: 'paint', c: '#77706a', rough: 0.4, soot: 0, rust: 0.3 }), drain: all('drain', { kind: 'lace', c: '#2b2b2b', rough: 0.8, soot: 0, lace: [0, 0, 0, 0.05, 0.1, 0.05, 0, 0, 0.36] }), window: all('house window', { kind: 'paint', c: '#2a3238', rough: 0.15, soot: 0, flood: [2.2, -9, 400] }), red: all('red light', { kind: 'paint', c: '#b01a10', rough: 0.4, flood: [6, -9, 500], tint: '#ff2a16', soot: 0 }),
  });
/** Colours of one bridge; bridges painted alike share them. flood: [strength, from, to] of the light on its towers at night. */
export function paint(c, flood = null, tint = null) {
  const key = `${c}${flood || ''}${tint || ''}`; if (made.has(key)) return made.get(key); const steel = (n, k, o = {}) => surface(`br ${key} ${n}`, { kind: 'paint', c: hex(c, k), rough: 0.62, relief: 0.5, soot: 0, rust: 0.14, ...o }), lace = (n, k, l, o = {}) => surface(`br ${key} ${n}`, { kind: 'lace', c: hex(c, k), rough: 0.7, relief: 0.3, soot: 0, rust: 0.08, lace: l, ...o }), F = flood ? { flood, ...(tint ? { tint } : {}) } : {};
  const S = {
    plate: steel('plate', 1, { carve: ['rivets', 2.1, 0.17, 0.012], ...F }), smooth: steel('smooth', 1.04, { rust: 0.08, ...F }), brace: steel('brace', 0.94, { carve: ['bolts', 0.17, 0.2, 0.01], ...F }), truss: steel('truss', 0.97, { carve: ['bolts', 0.15, 0.21, 0.01] }), girder: steel('girder', 0.9, { carve: ['girder', 1.8, 2.3, 0.4], rust: 0.22 }), under: steel('under', 0.68, { rust: 0.3 }), rail: lace('rail', 0.92, [0, 0, 0, 0.07, 2.4, 0.09, 0.36, 0.05, 1.15]), fence: lace('fence', 0.9, [0.07, 0.07, 0.006, 0.06, 2.4, 0.07, 0, 0, 2.4]), web: lace('web', 0.95, [18.3, 17.8, 0.8, 0.8, 18.3, 0.6, 0, 0, 8.9]), lacing: lace('lacing', 0.95, [1.5, 1.5, 0.15, 0.2, 0, 0, 0, 0, 1.6]),
    ...common(),
  };
  made.set(key, S); return S;
}
export const tones = (b) => (b.tones ||= paint(b.c, b.susp ? [0.3, b.susp.tower.H * 0.35, b.susp.tower.H] : null));
/** Carriageway: its marks are drawn by the material, which has to know width, lanes and driving direction. Bridges share the rows of equal ones. */
const roadOf = (w, lanes, way) => surface(`road ${w.toFixed(1)} ${lanes} ${way}`, { kind: 'road', c: '#4b4b4a', layer: 9, relief: 1, rough: 0.95, road: [w, lanes, clamp((w - lanes * 3.3) * 0.36, 0.25, 1.4), clamp((w - lanes * 3.3) * 0.64, 0.25, 2.6), way ? 0 : 1, way > 0 ? 1 : 0, 0, 0] });
export { roadOf };

// ---------------------------------------------------------------- the roadways
/** Concrete barrier along the bridge at o = q; a and c: height of the road at t0 and t1. */
export function barrier(M, t0, t1, a, c, q, h = 0.86, w = 0.42) {
  M.use(common().barrier); if (!M.near || M.low) { M.run(t0, t1, q - 0.2, q + 0.2, [a, a + h], [c, c + h], 'b01'); return; } const p = [[w / 2, 0], [w * 0.28, 0.36], [w * 0.2, h], [-w * 0.2, h], [-w * 0.28, 0.36], [-w / 2, 0]];
  for (let i = 0; i < 5; i++) { const e = p[i], f = p[i + 1]; M.quad([t0, q + f[0], a + f[1]], [t0, q + e[0], a + e[1]], [t1, q + e[0], c + e[1]], [t1, q + f[0], c + f[1]], { uv: [[t0, f[1]], [t0, e[1]], [t1, e[1]], [t1, f[1]]] }); }
}
/** Steel rails on a kerb, as along the old bridges. e: the side on which the road lies, the other side of the kerb is not drawn. */
export function guard(M, t0, t1, a, c, q, e = 0) {
  const S = common(); M.use(S.barrier).run(t0, t1, q - 0.16, q + 0.16, [a, a + 0.22], [c, c + 0.22], e ? (e > 0 ? 'b01r' : 'b01l') : 'b01'); if (M.near) M.use(S.guard).veil(t0, t1, q, [a + 0.2, a + 1], [c + 0.2, c + 1]);
}
/** Roadways of one of the four old bridges, as their ribbons say (LANES in city/spans.js), on a deck from s0 to s1: asphalt with its lines, concrete between, drains by the kerb. walls: [o, 'c' concrete, 'k' a kerb, 's' steel rails] */
export function laid(M, t0, t1, a, c, s0, s1, L, walls = [], drains = true) {
  const S = common(), fine = M.near && !M.low, on = L.map((r) => [r[1] - r[2] / 2, r[1] + r[2] / 2, r]).sort((p, q) => p[0] - q[0]); let o = s0; const slab = (p, q) => { if (q > p + 0.02) M.use(S.path, 0.9).quad([t0, p, a], [t1, p, c], [t1, q, c], [t0, q, a], { uv: [[t0, p], [t1, p], [t1, q], [t0, q]] }); };
  for (const [x0, x1, r] of on) { slab(o, x0); M.use(roadOf(r[2], r[3] || 2, r[4])).quad([t0, x0, a], [t1, x0, c], [t1, x1, c], [t0, x1, a], { uv: [[t0, 0], [t1, 0], [t1, x1 - x0], [t0, x1 - x0]] }); o = x1; if (fine && drains) for (const [q, k] of r[3] ? [[x0, 1], [x1, -1]] : []) { const z = a + 0.012, d = ((c - a) * 0.9) / (t1 - t0); M.use(S.drain).quad([t0 + 1, min(q, q + k * 0.36), z], [t0 + 1.9, min(q, q + k * 0.36), z + d], [t0 + 1.9, max(q, q + k * 0.36), z + d], [t0 + 1, max(q, q + k * 0.36), z]); } } slab(o, s1);
  for (const [q, e] of walls) if (e === 'c') barrier(M, t0, t1, a, c, q); else if (e === 'k') M.use(S.barrier).run(t0, t1, q - 0.18, q + 0.18, [a, a + 0.3], [c, c + 0.3], 'b01'); else guard(M, t0, t1, a, c, q, q < (on[0][0] + on[on.length - 1][1]) / 2 ? 1 : -1);
}
/** The painters' and riggers' platform that hangs under a deck and rolls along it: a floor of grating between two light trusses, on wheels that run on a rail at each side. t: where it stands, half: as wide as the deck to each side, z: lowest steel of the deck there. */
export function traveller(M, t, half, z) {
  const S = common(), w = half + 0.5, y = z - 2.15, n = Math.round((2 * w) / 4.6), e = (i) => -w + (2 * w * i) / n; M.use(S.pole);
  for (const o of [-w + 2.6, w - 2.6]) { M.strut([t - 14, o, z - 0.15], [t + 14, o, z - 0.15], 0.13, 0.26, 't'); for (const i of [-1, 0, 1]) M.strut([t + i * 13, o, z - 0.02], [t + i * 13, o, z + 1.35], 0.08, 0.3, 'tb'); for (const x of [t - 1.15, t + 1.15]) M.strut([x, o, y - 0.1], [x, o, z - 0.2], 0.1, 0.1, 'tb'); }
  for (const x of [t - 1.12, t + 1.12]) { for (const [h, d] of [[-0.42, 0.09], [0.02, 0.09], [0.6, 0.05], [1.12, 0.06]]) M.strut([x, -w, y + h], [x, w, y + h], d, d, 't'); for (let i = 0; i <= n; i++) { M.strut([x, e(i), y - 0.42], [x, e(i), y + 1.12], 0.05, 0.05, 'tb'); if (i < n) M.strut([x, e(i), y + (i & 1 ? 0 : -0.42)], [x, e(i + 1), y + (i & 1 ? -0.42 : 0)], 0.05, 0.05, 'tb'); } }
  M.use(S.path, 0.8).run(t - 1.05, t + 1.05, -w, w, [y - 0.05, y], [y - 0.05, y], 'lr'); M.use(S.barrier).run(t - 0.6, t + 0.5, w - 3.4, w - 2.2, [y, y + 0.62], [y, y + 0.62], 'b'); // and a chest for tools
}
/** Heights of level 0 (lower) or 1 (upper). */
export const height = (b, up) => (up ? (t) => b.deck(t) + b.up(t) : b.deck);
const levels = (b, t0, t1) => (b.drop && b.up((t0 + t1) / 2) > 0.4 ? [0, 1] : [b.drop ? 1 : 0]); // where both decks have come together only the main one is drawn
export function roadway(M, b, t0, t1, { thick = 0.3, floor = true, solid = false } = {}) {
  const S = tones(b), n = M.near, fine = n && !M.low, gap = (e) => b.gaps?.some((g) => g[2] === e && g[0] < t1 && g[1] > t0); // where another roadway comes in from the side (1, -1) or runs across the middle (0)
  for (const up of levels(b, t0, t1)) {
    const z = height(b, up), a = z(t0), c = z(t1), Rd = b.roads.filter((r) => (b.drop ? !!r[5]?.up === !!up : true)), Ph = b.paths.filter(() => !b.drop || !!b.pathUp === !!up || (up && b.up((t0 + t1) / 2) < 0.4)), flat = (sid, o0, o1, dz = 0, ao = 1) => M.use(sid, ao).run(t0, t1, o0, o1, [a + dz - thick, a + dz], [c + dz - thick, c + dz], 'blr01');
    const sl = b.drop && !up ? [[min(...Rd.map((r) => r[1] - r[2] / 2)) - 0.9, max(...Rd.map((r) => r[1] + r[2] / 2), ...Ph.map((p) => p[1])) + 0.9]] : b.slabs;
    for (const [s0, s1] of sl) { // concrete between the roadways, the edge beam and the underside
      const on = Rd.filter((r) => r[1] > s0 && r[1] < s1).map((r) => [r[1] - r[2] / 2, r[1] + r[2] / 2, r]).sort((p, q) => p[0] - q[0]), ways = Ph.filter((p) => p[0] < s1 && p[1] > s0); let o = s0; const gaps = [];
      for (const [x0, x1, r] of on) { if (x0 > o + 0.02) gaps.push([o, x0]); M.use(roadOf(r[2], r[3], r[4])).quad([t0, x0, a], [t1, x0, c], [t1, x1, c], [t0, x1, a], { uv: [[t0, 0], [t1, 0], [t1, x1 - x0], [t0, x1 - x0]] }); o = x1; } if (s1 > o + 0.02) gaps.push([o, s1]);
      for (const [g0, g1] of gaps) flat(S.path, g0, g1, 0, 0.9); if (floor && !solid) M.use(S.soffit, 0.55).run(t0, t1, s0, s1, [a - thick, a], [c - thick, c], 't01'); else if (!solid) M.use(S.conc).run(t0, t1, s0, s1, [a - thick, a], [c - thick, c], 'tb01');
      const wall = (q) => barrier(M, t0, t1, a, c, q);
      // barriers: one where two roadways meet, one along every outer edge of a roadway
      for (let i = 0; i < on.length; i++) { if (i && on[i][0] - on[i - 1][1] < 3) { if (!gap(0)) wall((on[i][0] + on[i - 1][1]) / 2); } else { if (i || !gap(-1)) wall(on[i][0] - 0.25); if (i) wall(on[i - 1][1] + 0.25); } } if (on.length && !gap(1)) wall(on[on.length - 1][1] + 0.25);
      if (n) { M.use(S.pole); for (const e of on.length ? [gap(-1) ? null : on[0][0] - 0.25, gap(1) ? null : on[on.length - 1][1] + 0.25] : []) if (e != null) M.strut([t0, e, a + 1.12], [t1, e, c + 1.12], 0.09, 0.09); if (fine) { for (const e of on) for (const [q, k] of [[e[0], 1], [e[1], -1]]) M.use(S.drain).quad([t0 + 1, min(q, q + k * 0.36), a + 0.012], [t0 + 1.9, min(q, q + k * 0.36), a + 0.012 + ((c - a) * 0.9) / (t1 - t0)], [t0 + 1.9, max(q, q + k * 0.36), a + 0.012 + ((c - a) * 0.9) / (t1 - t0)], [t0 + 1, max(q, q + k * 0.36), a + 0.012]); } }
      for (const [p0, p1] of ways) { if (p1 > s1 + 0.1 || p0 < s0 - 0.1 || gap(p0 > 0 ? 1 : -1)) continue; if (n) { M.use(S.fence).veil(t0, t1, abs(p0) > abs(p1) ? p0 : p1, [a + 0.05, a + 2.45], [c + 0.05, c + 2.45]); M.use(S.rail).veil(t0, t1, abs(p0) > abs(p1) ? p1 : p0, [a + 0.05, a + 1.2], [c + 0.05, c + 1.2]); } }
    }
    for (const [p0, p1] of Ph) { if (sl.some((s) => p0 >= s[0] - 0.1 && p1 <= s[1] + 0.1)) continue; // a path that hangs outside the deck on brackets
      flat(S.path, p0, p1); M.use(S.under, 0.7).run(t0, t1, p0, p1, [a - 0.3, a], [c - 0.3, c], 'tlr01'); const out = abs(p0) > abs(p1) ? p0 : p1, inn = out === p0 ? p1 : p0; M.use(S.brace).strut([t0, out, a - 0.2], [t1, out, c - 0.2], 0.14, 0.6, n ? '' : 'tb'); if (n) { M.use(b.stone ? S.rail : S.fence).veil(t0, t1, out, [a + 0.05, a + (b.stone ? 1.2 : 2.45)], [c + 0.05, c + (b.stone ? 1.2 : 2.45)]); M.use(S.rail).veil(t0, t1, inn, [a + 0.05, a + 1.2], [c + 0.05, c + 1.2]); if (!solid) M.use(S.brace).strut([t0 + 0.4, inn, a - 1], [t0 + 0.4, out, a - 0.4], 0.18, 0.4); } else M.use(S.rail).veil(t0, t1, out, [a + 0.05, a + 1.2], [c + 0.05, c + 1.2]); }
    if (b.tracks) for (const o of b.tracks) { M.use(S.ties, 0.8).sheet([t0, o - 1.3, a + 0.02], [t1, o - 1.3, c + 0.02], [t1, o + 1.3, c + 0.02], [t0, o + 1.3, a + 0.02], [[t0, 0], [t1, 0], [t1, 2.6], [t0, 2.6]], true); if (n) for (const g of [-0.72, 0.72]) M.use(S.steelrail).strut([t0, o + g, a + 0.16], [t1, o + g, c + 0.16], 0.08, 0.17, 'b'); }
  }
  lampsOn(M, b, t0, t1);
}
const CAGE = new Set(['truss', 'cantilever', 'lift', 'swing']); // spans whose steel closes overhead: their lamps hang from it
/** Where the lamp posts stand: [t, side]. */
export function posts(b) { if (b.posts) return b.posts; const L = b.lamps, out = []; if (L) { const [gap] = L, n = round((b.to - b.from) / gap); for (let i = 1; i < n; i++) { const t = b.from + ((b.to - b.from) * i) / n; if (b.stops?.some((s) => abs(s - t) < 9) || b.great.some(([a, z, k]) => t > a - 2 && t < z + 2 && (CAGE.has(Array.isArray(k) ? k[0] : k) || (k === 'bascule' && t > b.bascule.t[0] - 15 && t < b.bascule.t[1] + 15)))) continue; if (b.roads.length < 2 && b.half < 9) out.push([t, i % 2 ? 1 : -1]); else out.push([t, 1], [t, -1]); } } return (b.posts = out); }
export const edge = (b, e) => { const R = b.roads.length ? b.roads.map((r) => (e > 0 ? r[1] + r[2] / 2 : r[1] - r[2] / 2)) : b.paths.map((p) => (e > 0 ? p[1] : p[0])); return e > 0 ? max(...R) + 0.35 : min(...R) - 0.35; };
function lampsOn(M, b, t0, t1) { if (!M.near || !b.lamps) return; const S = tones(b), z = height(b, b.drop), H = b.lamps[3] || 9.2; for (const [t, e] of posts(b)) if (t >= t0 && t < t1) { const o = edge(b, e), h = z(t) + 0.8, arm = H < 6 ? 0.7 : 2.4; M.use(S.pole).leg([t, o, h, 0.24, 0.24], [t, o, h + H - 1, 0.13, 0.13]).tube([[t, o, h + H - 1.1], [t, o - e * arm * 0.35, h + H - 0.25], [t, o - e * arm, h + H]], 0.06, 5).box(t - 0.16, o - e * arm - 0.36, h + H - 0.08, t + 0.16, o - e * arm + 0.36, h + H + 0.12, ''); M.use(S.glow).box(t - 0.12, o - e * arm - 0.3, h + H - 0.13, t + 0.12, o - e * arm + 0.3, h + H - 0.08, 't'); } }

// ---------------------------------------------------------------- approaches
/** Beams under the deck. */
export function girders(M, b, t0, t1, depth, up = 0, always = false) {
  const S = tones(b), n = M.near, z = height(b, up), a = z(t0) - 0.3, c = z(t1) - 0.3, conc = b.way?.style === 'concrete' && b.c === '#c4c4bf'; if (!always && (b.way?.style === 'masonry' || b.way?.style === 'aqueduct')) return;
  for (const [s0, s1] of b.slabs) { const e = 0.9, w = s1 - s0 - 2 * e, k = n ? max(2, ceil(w / (M.low ? 5.4 : 3.6)) + 1) : 2; for (let i = 0; i < k; i++) { const o = s0 + e + (w * i) / (k - 1), rim = i === 0 || i === k - 1; M.use(conc ? S.conc : rim ? S.girder : S.under, rim ? 1 : 0.65).strut([t0, o, a - depth / 2], [t1, o, c - depth / 2], conc ? 0.7 : 0.4, depth, 't' + (n ? '' : i ? 'r' : 'l')); }
    if (n && !conc) { const tm = (t0 + t1) / 2, m = z(tm) - 0.3; M.use(S.under, 0.6).strut([tm, s0 + e, m - depth * 0.45], [tm, s1 - e, m - depth * 0.45], 0.24, depth * 0.6, 't'); } }
}
/** The upper of two decks on its columns over the lower one, where no truss carries it. */
export function storey(M, b, t0, t1) {
  if (!b.drop || b.up((t0 + t1) / 2) < 2.6) return; girders(M, b, t0, t1, 1, 1); const S = tones(b), k = max(1, round((t1 - t0) / 14)), R = b.roads.filter((r) => !r[5]?.up), o = min(b.half - 0.7, max(...R.map((r) => abs(r[1]) + r[2] / 2)) + 1.1);
  for (let i = 0; i < k; i++) { const t = lerp(t0, t1, (i + 0.5) / k), z = b.deck(t), h = z + b.up(t) - 1.3; if (h - z < 2.4) continue; M.use(S.brace).strut([t, -b.half + 0.5, h - 0.45], [t, b.half - 0.5, h - 0.45], 0.5, 0.9); for (const e of BOTH) M.strut([t, e * o, z], [t, e * o, h - 0.9], 0.5, 0.5, 'tb'); }
}
/** One pier or bent under the approach at t; skip: legs left out because a street runs there. */
export function pier(M, b, t, mask = 0) {
  const S = tones(b), n = M.near, w = b.way, legs = w.legs.filter((_, i) => !((mask >> i) & 1)), top = b.deck(t) - 0.3 - w.depth, wet = b.wet.some((q) => t > q[0] - 4 && t < q[1] + 4), z0 = wet ? -4 : -0.2; if (top < 1.2 || !legs.length) return;
  const at = (i) => legs[i], wide = [min(...b.slabs.flat()) + 0.6, max(...b.slabs.flat()) - 0.6];
  if (w.style === 'steel') { const c = 0.9; M.use(S.girder); M.strut([t, wide[0], top - 0.65], [t, wide[1], top - 0.65], 1, 1.3); for (const o of legs) { M.use(S.plate).box(t - c / 2, o - c / 2, z0, t + c / 2, o + c / 2, top - 1.3, 'bt'); if (n) M.use(S.conc).box(t - 1.1, o - 1.1, z0, t + 1.1, o + 1.1, wet ? 1.6 : 0.7); }
    if (n) M.use(S.brace); for (let i = 0; i + 1 < legs.length; i++) if (top > 8) { const k = max(1, round((top - 4) / 9)); for (let j = 0; j < k; j++) { const h0 = lerp(3, top - 1.4, j / k), h1 = lerp(3, top - 1.4, (j + 1) / k); M.use(S.brace).strut([t, at(i), h0], [t, at(i + 1), h1], 0.3, 0.4, n ? '' : 'tb').strut([t, at(i + 1), h0], [t, at(i), h1], 0.3, 0.4, n ? '' : 'tb'); if (n) M.strut([t, at(i), h0], [t, at(i + 1), h0], 0.35, 0.5); } } return; }
  if (w.style === 'arcade') { const o = 7.4, d = 1.9 + top * 0.022, P = [[-o - top * 0.02, z0], [o + top * 0.02, z0], [o, top], [-o, top]]; M.use(S.conc); if (n && top > 9) { const op = { x: o, w: 6.6, z0: 0, z1: top - 7.6, arch: 'round', d: d * 2 }; M.pierced(t + d, -o, t + d, o, z0, top, [op], { seg: 12 }).pierced(t - d, o, t - d, -o, z0, top, [{ ...op, skip: true }], { seg: 12 }); for (const e of BOTH) e < 0 ? M.wall(t - d, -o, t + d, -o, z0, top) : M.wall(t + d, o, t - d, o, z0, top); } else M.across(P, t - d, t + d); M.use(S.dressed).box(t - d - 0.35, -o - 0.4, top - 1, t + d + 0.35, o + 0.4, top + 0.2, ''); if (n) M.use(S.conc).box(t - d - 0.6, -o - 0.8, z0, t + d + 0.6, o + 0.8, 1); return; }
  if (w.style === 'stone') { M.use(S.granite).box(t - 1.3, wide[0] + 0.4, z0, t + 1.3, wide[1] - 0.4, top - 0.7, 'bt'); M.use(S.dressed).box(t - 1.6, wide[0], top - 0.7, t + 1.6, wide[1], top, ''); return; }
  // concrete: tapered columns under a haunched beam, for each half of a twin bridge
  const r = clamp(0.8 + top * 0.022, 0.9, 1.9), beam = clamp(1.4 + top * 0.02, 1.4, 2.4); for (const [s0, s1] of b.slabs) { const L = legs.filter((o) => o > s0 && o < s1); if (!L.length) continue; const l0 = min(...L), l1 = max(...L), e0 = s0 + 1, e1 = s1 - 1; M.use(S.conc).across([[l0 - r, top - beam], [l1 + r, top - beam], [e1, top - beam * 0.5], [e1, top], [e0, top], [e0, top - beam * 0.5]], t - r * 0.9, t + r * 0.9);
    for (const o of L) { if (n) M.turn([[r * 1.12, z0], [r, top - beam]], 14, { x: t, y: o, smooth: true }); else M.leg([t, o, z0, r * 2, r * 2], [t, o, top - beam, r * 1.8, r * 1.8]); if (n) M.box(t - r * 1.7, o - r * 1.7, z0, t + r * 1.7, o + r * 1.7, wet ? 1.4 : 0.35); } if (top > 26) for (let i = 0; i + 1 < L.length; i++) M.box(t - r * 0.7, L[i], top * 0.52, t + r * 0.7, L[i + 1], top * 0.52 + 1.8, ''); }
}
/** Where the deck runs low: walls of stone or concrete with earth between them. */
export function ramp(M, b, t0, t1) { const S = tones(b), n = M.near, a = b.deck(t0), c = b.deck(t1), w = b.way?.style === 'steel' || b.way?.style === 'stone' || b.stone ? S.granite : S.conc; roadway(M, b, t0, t1, { floor: false, solid: true }); for (const [s0, s1] of b.slabs) { M.use(w).run(t0, t1, s0, s1, [-0.3, a - 0.28], [-0.3, c - 0.28], 'tb01'); if (n) M.use(S.dressed).run(t0, t1, s0 - 0.12, s1 + 0.12, [a - 0.32, a - 0.02], [c - 0.32, c - 0.02], 't01'); } for (const [p0, p1] of b.paths) if (!b.slabs.some((s) => p0 >= s[0] - 0.1 && p1 <= s[1] + 0.1)) M.use(w).run(t0, t1, p0, p1, [-0.3, a - 0.28], [-0.3, c - 0.28], 'tb01'); }
/** The face of the earth ramp where the first open span begins. */
export function face(M, b, t, dir) { const S = tones(b), z = b.deck(t) - 0.28, r = min(...b.slabs.flat(), ...b.paths.flat()), l = max(...b.slabs.flat(), ...b.paths.flat()); M.use(b.way?.style === 'concrete' ? S.conc : S.granite).run(min(t, t + dir * 0.7), max(t, t + dir * 0.7), r, l, [-0.3, z], [-0.3, z], dir > 0 ? 'tblr0' : 'tblr1'); }
/** A stone arcade: round arches of width gap - pier from t0 to t1, as wide as the deck. */
export function arcade(M, b, t0, t1, half = b.half) {
  const S = tones(b), n = M.near, g = b.way.gap, k = max(1, round((t1 - t0) / g)), w = (t1 - t0) / k, thick = b.way.style === 'aqueduct' ? 2.6 : 3.4; for (let i = 0; i < k; i++) { const a = t0 + w * i, z = a + w, top = min(b.deck(a), b.deck(z)) - 0.3 - 0.9, r = (w - thick) / 2, sp = top - r - 0.7; M.use(S.granite); if (sp < 0.4) { M.run(a, z, -half, half, [-0.3, b.deck(a) - 0.3], [-0.3, b.deck(z) - 0.3], '01t'); continue; }
    const op = { x: w / 2, w: r * 2, z0: -0.3, z1: sp, arch: 'round', d: half * 2, rs: S.conc }; M.pierced(a, -half, z, -half, -0.3, top, [op], { seg: n ? 20 : 8 }).pierced(z, half, a, half, -0.3, top, [{ ...op, skip: true }], { seg: n ? 20 : 8 }); M.run(a, z, -half, half, [top, b.deck(a) - 0.3], [top, b.deck(z) - 0.3], '01tb');
    if (n) { M.use(S.dressed).surround(a, -half, z, -half, op, 0.7, 0.12, { seg: 20 }).surround(z, half, a, half, op, 0.7, 0.12, { seg: 20 }); for (const e of BOTH) M.run(a, z, e * half - (e < 0 ? 0.35 : 0), e * half + (e > 0 ? 0.35 : 0), [b.deck(a) - 0.75, b.deck(a) - 0.3], [b.deck(z) - 0.75, b.deck(z) - 0.3], '01'); M.box(a - thick / 2 - 0.1, -half - 0.2, sp - 0.5, a + thick / 2 + 0.1, -half, sp, 'n').box(a - thick / 2 - 0.1, half, sp - 0.5, a + thick / 2 + 0.1, half + 0.2, sp, 's'); } }
}

// ---------------------------------------------------------------- green signs over the road
/** What a sign says, as short as the signs of the road write it, on two lines at most. */
export const words = (s) => { const t = s.replace(/Robert F\. Kennedy/, 'RFK').replace(/Expressway/, 'Expwy').replace(/Parkway/, 'Pkwy').replace(/ Bridge$/, ' Br').replace(/^(East|West) (?=\d)/, (q) => q[0] + ' ').replace(/ Street$/, ' St').replace(/ Avenue$/, ' Ave').replace(/Dr\. Martin Luther King Jr\./, 'M L King Jr').replace(/Korean War Veterans/, 'Korean War Vets').replace(/[–]/g, '-'); if (t.length < 15) return [t]; const w = t.split(' '), m = t.length / 2; let k = 1, best = 99; for (let i = 1; i < w.length; i++) { const d = abs(w.slice(0, i).join(' ').length - m); if (d < best) { best = d; k = i; } } return [w.slice(0, k).join(' '), w.slice(k).join(' ')]; };
/** White letters and border on green, the way all roads of the country have them; n arrows, one over each lane. */
const board = (T, n) => (g, w, h) => { const r = h * 0.09; g.fillStyle = '#0b5c43'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#eef2ee'; g.lineWidth = h * 0.028; g.beginPath(); if (g.roundRect) g.roundRect(h * 0.035, h * 0.035, w - h * 0.07, h * 0.93, r); else g.rect(h * 0.035, h * 0.035, w - h * 0.07, h * 0.93); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; const top = n ? 0.72 : 0.92, H = (h * top) / T.length;
  T.forEach((t, i) => { let f = min(H * 0.72, h * 0.34); g.font = `600 ${f}px "Overpass", "Helvetica Neue", Arial, sans-serif`; const m = g.measureText(t).width; if (m > w * 0.88) { f *= (w * 0.88) / m; g.font = `600 ${f}px "Overpass", "Helvetica Neue", Arial, sans-serif`; } g.fillText(t, w / 2, h * 0.06 + H * (i + 0.5)); }); for (let i = 0; i < n; i++) { const x = (w * (i + 0.5)) / n, y = h * 0.75, a = h * 0.17; g.fillRect(x - a * 0.12, y, a * 0.24, a * 0.6); g.beginPath(); g.moveTo(x - a * 0.5, y + a * 0.45); g.lineTo(x + a * 0.5, y + a * 0.45); g.lineTo(x, y + a); g.fill(); } };
/** A mast beside the roadway r at t with its sign over the lanes, facing those who come. text: what it says, arrows: one over each lane. */
export function guide(M, b, t, r, text, arrows) {
  if (!M.near) return; const S = tones(b), up = b.drop && (r[5]?.up || b.up(t) < 0.4), z = height(b, up)(t), way = r[4] || 1, e = r[1] > 0 ? 1 : -1, o = r[1] + e * (r[2] / 2 + 0.42), W = min(6, r[2] - 1), H = W * 0.36, c = r[1] - e * 0.1, h = z + 5.6, n = arrows ? min(r[3], 4) : 0, T = words(text), x = t - way * 0.3, uv = decal(`br sign ${T.join('|')} ${n}`, 288, 104, board(T, n)), face = surface('br sign', { kind: 'decal', c: '#ffffff', rough: 0.4, glow: [0.05, 0] });
  M.use(S.pole).leg([t, o, z, 0.36, 0.36], [t, o, h + H * 0.8, 0.26, 0.26]); M.box(t - 0.32, o - 0.32, z, t + 0.32, o + 0.32, z + 0.14, 'b'); for (const k of [0.25, 0.8]) M.strut([t, o, h + H * k], [t, c - e * W / 2, h + H * k], 0.16, 0.16); if (!M.low) for (let i = 0, m = 6; i < m; i++) { const p = lerp(o, c - (e * W) / 2, i / m), q = lerp(o, c - (e * W) / 2, (i + 1) / m); M.strut([t, p, h + H * (i % 2 ? 0.8 : 0.25)], [t, q, h + H * (i % 2 ? 0.25 : 0.8)], 0.07, 0.07); }
  const a = c + (way * W) / 2, d = c - (way * W) / 2; M.use(S.pole).quad([x + way * 0.05, d, h], [x + way * 0.05, a, h], [x + way * 0.05, a, h + H], [x + way * 0.05, d, h + H]); M.use(face).quad([x, a, h], [x, d, h], [x, d, h + H], [x, a, h + H], { uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] });
}
