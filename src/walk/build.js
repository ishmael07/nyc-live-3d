// Turns one decoded map tile into streets you can stand on: kerbs, raised sidewalks, road paint, crosswalks, street furniture spots
// and the junctions that traffic and signals use. Pure functions, run in a worker (streets.worker.js) and in the tests.
import { SIZE, CH, CS, N } from './tile.js';

export const GN = 96, H = CS / GN, TN = GN * CH + 1, KERB = 0.15; // grid cells per chunk, metres per cell, points per tile side
const BAND = 12, FILLET = 4.2, WATERBED = -2.6;
const STREET = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const RANK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, unclassified: 1, living_street: 0 };
const GREEN = new Set(['park', 'grass', 'garden', 'golf', 'wood', 'scrub', 'wetland', 'cemetery', 'dirt', 'yard', 'rock']);
export const isStreet = (r) => STREET.has(r.c) && r.s !== 't';
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483587 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------------ fields on the tile grid
// distance of every grid point to strips along lines; two nearest strips of different direction are kept so that corners can be rounded
function strips(list, half, band, out) {
  const { a, b, dir } = out;
  for (const r of list) {
    const p = r.pts, hw = half(r), R = hw + band;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const ax = p[k], ay = p[k + 1], dx = p[k + 2] - ax, dy = p[k + 3] - ay, L2 = dx * dx + dy * dy; if (L2 < 1e-6) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, ax + dx) - R) / H)), i1 = Math.min(TN - 1, Math.floor((Math.max(ax, ax + dx) + R) / H)), j0 = Math.max(0, Math.ceil((Math.min(ay, ay + dy) - R) / H)), j1 = Math.min(TN - 1, Math.floor((Math.max(ay, ay + dy) + R) / H));
      let th = Math.atan2(dy, dx); if (th < 0) th += Math.PI;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * H - ax, y = j * H - ay, t = clamp((x * dx + y * dy) / L2, 0, 1), ex = x - dx * t, ey = y - dy * t, d = Math.sqrt(ex * ex + ey * ey) - hw; if (d > band) continue;
        const q = j * TN + i; if (!b) { if (d < a[q]) a[q] = d; continue; }
        let da = Math.abs(th - dir[q]); if (da > Math.PI / 2) da = Math.PI - da;
        if (a[q] >= band || da < 0.6) { if (d < a[q]) { a[q] = d; dir[q] = th; } } else if (d < a[q]) { b[q] = a[q]; a[q] = d; dir[q] = th; } else if (d < b[q]) b[q] = d;
      }
    }
  }
}
// antialiased coverage of polygons at the grid points
function cover(polys, out, value = 1) {
  const S = 3, xs = [];
  for (const g of polys) {
    let y0 = 1e9, y1 = -1e9; for (const r of g.rings) for (let k = 1; k < r.length; k += 2) { y0 = Math.min(y0, r[k]); y1 = Math.max(y1, r[k]); }
    const j0 = Math.max(0, Math.floor(y0 / H)), j1 = Math.min(TN - 1, Math.ceil(y1 / H));
    for (let j = j0; j <= j1; j++) for (let s = 0; s < S; s++) {
      const y = (j + (s + 0.5) / S - 0.5) * H + 1e-5; xs.length = 0;
      for (const r of g.rings) for (let k = 0, n = r.length, p = n - 2; k < n; p = k, k += 2) { const ya = r[p + 1], yb = r[k + 1]; if (ya > y !== yb > y) xs.push(r[p] + ((r[k] - r[p]) * (y - ya)) / (yb - ya)); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const u = xs[k] / H + 0.5, v = xs[k + 1] / H + 0.5, a = Math.max(0, Math.floor(u)), b = Math.min(TN - 1, Math.floor(v));
        for (let i = a; i <= b; i++) { const q = j * TN + i; out[q] = Math.min(1, out[q] + (value * (Math.min(v, i + 1) - Math.max(u, i))) / S); }
      }
    }
  }
}

/** Everything about a tile that its 64 chunks share. */
export function tileField(t) {
  const M = TN * TN, streets = t.roads.filter(isStreet).filter((r) => !(r.s === 'b' && (r.l || 1) > 0 && RANK[r.c] >= 5)); // motorway viaducts stay out of the way of the streets below
  const a = new Float32Array(M).fill(BAND), b = new Float32Array(M).fill(BAND), dir = new Float32Array(M); strips(streets, (r) => r.w / 2, BAND, { a, b, dir });
  const road = a; for (let i = 0; i < M; i++) { const u = Math.max(FILLET - a[i], 0), v = Math.max(FILLET - b[i], 0); if (b[i] < BAND) road[i] = Math.min(a[i], Math.max(FILLET, Math.min(a[i], b[i])) - Math.hypot(u, v)); }
  const path = new Float32Array(M).fill(3); strips(t.paths.filter((p) => p.k !== 'crosswalk' && p.s !== 't' && !(p.l < 0)), (p) => (p.k === 'bike' ? 1.6 : p.k === 'steps' ? 1.4 : 1.5), 3, { a: path });
  const tar = new Float32Array(M).fill(3); strips(t.roads.filter((r) => !isStreet(r) && r.c !== 'pedestrian' && r.s !== 't'), (r) => (r.w || 4) / 2, 3, { a: tar });
  const zero = () => new Float32Array(M), green = zero(), sand = zero(), plaza = zero(), lot = zero(), wet = zero(), L = (...k) => t.land.filter((g) => k.includes(g.k));
  cover(t.land.filter((g) => GREEN.has(g.k) || (g.k === 'pitch' && g.s !== 'court')), green); cover(L('sand'), sand); cover(L('plaza', 'pier'), plaza); cover(L('parking', 'playground').concat(t.land.filter((g) => g.k === 'pitch' && g.s === 'court')), lot); cover(t.water.filter((w) => w.k !== 'pool'), wet);
  const pier = zero(); cover(L('pier'), pier); let hasWater = false; for (let i = 0; i < M; i++) { if (pier[i]) wet[i] = Math.max(0, wet[i] - pier[i]); if (wet[i] > 0) hasWater = true; }
  const mall = new Float32Array(M).fill(0.6); strips(t.roads.filter((r) => r.c === 'pedestrian'), (r) => (r.w || 6) / 2, 0.6, { a: mall }); for (let i = 0; i < M; i++) if (mall[i] < 0) plaza[i] = 1;
  return { road, path, tar, green, sand, plaza, lot, wet, hasWater, net: junctions(t, streets, road) };
}
/** 1 where a building stands (tile grid), slightly generous so that nothing is placed inside a wall. */
export function solidMask(list, x0, y0) {
  const c = new Float32Array(TN * TN), o = new Uint8Array(TN * TN); for (const h of list) cover([{ rings: h.rings.map((r) => r.map((v, i) => v - (i & 1 ? y0 : x0))) }], c);
  for (let i = 0; i < o.length; i++) o[i] = c[i] > 0.12 ? 1 : 0; return o;
}
export function sampler(F) { // bilinear value and gradient of the kerb distance, tile coordinates
  return (x, y, g) => {
    const u = clamp(x / H, 0, TN - 1.001), v = clamp(y / H, 0, TN - 1.001), i = u | 0, j = v | 0, f = u - i, k = v - j, q = j * TN + i, a = F[q], b = F[q + 1], c = F[q + TN], d = F[q + TN + 1];
    if (g) { g[0] = ((b - a) * (1 - k) + (d - c) * k) / H; g[1] = ((c - a) * (1 - f) + (d - b) * f) / H; }
    return (a * (1 - f) + b * f) * (1 - k) + (c * (1 - f) + d * f) * k;
  };
}

// ------------------------------------------------------------------ junctions
/** Street pieces between junctions. Points come in exact tile units, so ways that meet share a point. */
export function junctions(t, streets) {
  const U = SIZE / 4096, key = (x, y) => Math.round(x / U) * 8192 + Math.round(y / U), use = new Map(), nodes = new Map(), edges = [];
  for (const r of streets) { const p = r.pts; for (let k = 0; k < p.length; k += 2) { const q = key(p[k], p[k + 1]); use.set(q, (use.get(q) || 0) + (k === 0 || k === p.length - 2 ? 1 : 2)); } }
  const node = (x, y) => { const q = key(x, y); let n = nodes.get(q); if (!n) nodes.set(q, (n = { id: nodes.size, x, y, out: [] })); return n; };
  for (const r of streets) {
    const p = r.pts; let from = 0;
    for (let k = 2; k < p.length; k += 2) if (k === p.length - 2 || use.get(key(p[k], p[k + 1])) > 2) {
      const pts = p.slice(from, k + 2), a = node(pts[0], pts[1]), b = node(pts[pts.length - 2], pts[pts.length - 1]); from = k; if (a === b) continue;
      const s = new Float64Array(pts.length / 2); for (let i = 1; i < s.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      const e = { id: edges.length, a, b, pts, s, len: s[s.length - 1], w: r.w, c: r.c, rank: RANK[r.c], one: !!r.one, ln: r.ln || 2, name: r.name || '', link: !!r.link, bridge: r.s === 'b' }; edges.push(e); a.out.push({ e, end: 0 }); b.out.push({ e, end: 1 });
    }
  }
  for (const n of nodes.values()) {
    for (const o of n.out) { const d = Math.min(8, o.e.len), p = along(o.e, o.end ? o.e.len - d : d); o.th = Math.atan2(p[1] - n.y, p[0] - n.x); }
    const dirs = []; for (const o of n.out) if (!dirs.some((q) => Math.abs(turn(q - o.th)) < 0.5)) dirs.push(o.th);
    n.ways = dirs.length; const big = n.out.reduce((m, o) => (!m || o.e.rank > m.e.rank || (o.e.rank === m.e.rank && o.e.w > m.e.w) ? o : m), null); n.axis = big.th;
    for (const o of n.out) { const d = Math.abs(turn((o.th - n.axis) * 2)) / 2; o.group = d > 0.6 ? 1 : 0; }
    const cross = n.ways > 2 && n.out.some((o) => o.group) && n.out.some((o) => !o.group);
    n.cross = cross; const names = new Set(n.out.map((o) => o.e.name).filter(Boolean)); n.signal = cross && names.size > 1 && (n.out.some((o) => o.e.rank >= 2) || inManhattan(t.x0 + n.x, t.y0 + n.y)) && big.e.rank < 5;
    for (const o of n.out) { let s = 0; if (n.ways > 2) for (const q of n.out) { const f = Math.abs(turn(q.th - o.th)); if (q === o || f < 0.4 || f > 2.75) continue; s = Math.max(s, (q.e.w / 2 + (o.e.w / 2) * Math.abs(Math.cos(f))) / Math.sin(f)); } o.set = Math.min(s, 28); }
  }
  return { nodes: [...nodes.values()], edges };
}
export const turn = (a) => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
const inManhattan = (x, y) => { const u = x * 0.8746 - y * 0.4848; return y > -4800 && u > -2700 && u < 1300 + Math.max(0, y - 5000) * 0.1 && y < 15000; };
export function along(e, s, out = [0, 0, 0]) {
  const S = e.s, p = e.pts; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const f = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), ax = p[i * 2 - 2], ay = p[i * 2 - 1], bx = p[i * 2], by = p[i * 2 + 1];
  out[0] = ax + (bx - ax) * f; out[1] = ay + (by - ay) * f; out[2] = Math.atan2(by - ay, bx - ax); return out;
}
/** Parking and driving lanes of a street: sideways offsets from its middle, positive = left of the direction it was drawn in. */
export function lanesOf(e) {
  const park = e.rank >= 5 || e.link || e.w < 7.4 ? 0 : 2.35, inner = e.w - 2 * park, out = [];
  if (e.one) { const n = Math.max(1, Math.round(inner / 3.35)), w = inner / n; for (let i = 0; i < n; i++) out.push({ o: -inner / 2 + w * (i + 0.5), dir: 1 }); return { park, inner, w, n, lanes: out }; }
  const n = Math.max(1, Math.floor(inner / 2 / 2.9)), w = inner / 2 / n; for (let i = 0; i < n; i++) { out.push({ o: -w * (i + 0.5), dir: 1 }); out.push({ o: w * (i + 0.5), dir: -1 }); }
  return { park, inner, w, n, lanes: out };
}

// ------------------------------------------------------------------ street dressing: paint and furniture, sorted into chunks
const PAINT = { white: 0, yellow: 1, box: 2 };
export function dress(t, F, solid) {
  const { edges, nodes } = F.net, at = sampler(F.road), g = [0, 0], bins = new Map(), q3 = [0, 0, 0];
  const bin = (x, y) => { if (!(x >= 0 && y >= 0 && x < SIZE && y < SIZE)) return null; const k = Math.floor(y / CS) * CH + Math.floor(x / CS); let b = bins.get(k); if (!b) bins.set(k, (b = { paint: [], cross: [], cars: [], lamps: [], hydrants: [], bins: [], mail: [], meters: [], racks: [], signals: [], signs: [], stops: [], manholes: [], steam: [], kiosks: [], sheds: [], boxes: [], bags: [] })); return b; };
  const put = (k, x, y, ...v) => { const b = bin(x, y); if (b) b[k].push(x, y, ...v); };
  // rectangle centred at x, y, `l` long in direction c, s and `w` wide
  const mark = (x, y, c, s, l, w, col) => { const b = bin(x, y); if (b) b.paint.push(x, y, c, s, l, w, col); };
  // slides a point to the given distance from the kerb (positive = on the sidewalk); null when there is no such place near by
  const toKerb = (x, y, want, far = 4) => { let X = x, Y = y; for (let k = 0; k < 7; k++) { const d = at(X, Y, g), m = Math.hypot(g[0], g[1]); if (m < 0.3) return null; X += ((want - d) * g[0]) / (m * m); Y += ((want - d) * g[1]) / (m * m); } if (Math.abs(at(X, Y, g) - want) > 0.25 || Math.hypot(X - x, Y - y) > far || solid(X, Y)) return null; return [X, Y, Math.atan2(-g[1], -g[0])]; }; // heading looks at the road
  // crossings drawn in the map data, found by where they meet a street
  const found = new Map(); const add = (e, c) => { if (!found.has(e)) found.set(e, []); found.get(e).push(c); };
  const segs = []; for (const p of t.paths) if (p.k === 'crosswalk') for (let k = 0; k + 3 < p.pts.length; k += 2) segs.push([p.pts[k], p.pts[k + 1], p.pts[k + 2], p.pts[k + 3]]);
  for (const e of edges) for (const [cx, cy, dx, dy] of segs) for (let i = 0; i + 1 < e.s.length; i++) {
    const ax = e.pts[i * 2], ay = e.pts[i * 2 + 1], ux = e.pts[i * 2 + 2] - ax, uy = e.pts[i * 2 + 3] - ay, vx = dx - cx, vy = dy - cy, den = ux * vy - uy * vx; if (Math.abs(den) < 1e-6) continue;
    const f = ((cx - ax) * vy - (cy - ay) * vx) / den, h = ((cx - ax) * uy - (cy - ay) * ux) / den; if (f < 0 || f > 1 || h < -0.15 || h > 1.15) continue;
    const l = Math.hypot(vx, vy); if (Math.abs(den) / (l * Math.hypot(ux, uy)) > 0.7) add(e, { s: e.s[i] + f * (e.s[i + 1] - e.s[i]), ux: vx / l, uy: vy / l });
  }
  for (const e of edges) {
    if (e.bridge && e.rank > 4) continue; const L = e.len, La = lanesOf(e), half = e.w / 2, ends = [e.a.out.find((o) => o.e === e && !o.end), e.b.out.find((o) => o.e === e && o.end)], real = found.get(e) || [], stop = [0, L], cut = [0, L], seed = Math.round((t.x0 + e.pts[0]) * 7 + (t.y0 + e.pts[1]) * 13);
    const name = e.name;
    for (const k of [0, 1]) {
      const o = ends[k], n = k ? e.b : e.a; if (!n.cross) { continue; } const from = (s) => (k ? L - s : s);
      cut[k] = from(o.set + 0.6); stop[k] = from(o.set + 1.2); if (o.set > L * 0.8) { stop[k] = cut[k] = L / 2; continue; }
      const map = real.filter((c) => { const s = from(c.s); return s > o.set * 0.35 && s < o.set + 13; }).sort((p, q) => from(p.s) - from(q.s))[0]; const wide = n.signal || (e.rank > 1 && n.out.some((q) => q.e.rank > 1));
      if (map || wide) crossing(map ? map.s : from(o.set + 2.3), map, n, o, k);
      function crossing(s, m, node, out, side) {
        if (s < 1 || s > L - 1) return; along(e, s, q3); const [x, y, th] = q3, c = Math.cos(th), sn = Math.sin(th); let ux = m ? m.ux : -sn, uy = m ? m.uy : c; if (ux * -sn + uy * c < 0) { ux = -ux; uy = -uy; }
        let l0 = 0, l1 = 0; while (l0 < e.w && at(x - ux * (l0 + 0.4), y - uy * (l0 + 0.4)) < 0) l0 += 0.4; while (l1 < e.w && at(x + ux * (l1 + 0.4), y + uy * (l1 + 0.4)) < 0) l1 += 0.4; if (l0 + l1 < 3 || l0 + l1 > e.w * 1.5 + 2) return;
        const len = l0 + l1, nb = Math.floor((len - 0.5) / 0.92), sk = Math.abs(ux * -sn + uy * c); for (let i = 0; i < nb; i++) { const d = -l0 + (len - (nb - 1) * 0.92) / 2 + i * 0.92; mark(x + ux * d, y + uy * d, c, sn, 3.1, 0.34 * sk, PAINT.white); }
        const b = bin(x, y); if (b) b.cross.push(x - ux * (l0 + 0.9), y - uy * (l0 + 0.9), x + ux * (l1 + 0.9), y + uy * (l1 + 0.9), node.signal ? node.id : -1, out.group);
        const ds = from(s) + 1.55; cut[side] = from(ds + 0.6); stop[side] = from(ds + 1.5);
      }
    }
    for (const c of real) if (c.s > (ends[0].set || 0) + 13 && c.s < L - (ends[1].set || 0) - 13) { along(e, c.s, q3); for (let d = -half + 0.7; d < half - 0.3; d += 0.92) mark(q3[0] + c.ux * d, q3[1] + c.uy * d, Math.cos(q3[2]), Math.sin(q3[2]), 3.1, 0.34, PAINT.white); const b = bin(q3[0], q3[1]); if (b) b.cross.push(q3[0] - c.ux * (half + 0.9), q3[1] - c.uy * (half + 0.9), q3[0] + c.ux * (half + 0.9), q3[1] + c.uy * (half + 0.9), -1, 0); }
    e.stop = stop; if (stop[1] - stop[0] < 6) continue;
    // ---- lines along the street
    const line = (o, s0, s1, w, col) => { for (let s = s0; s < s1 - 0.05;) { let i = 1; while (i < e.s.length - 1 && e.s[i] <= s + 0.01) i++; const d = Math.min(s1, e.s[i] > s + 0.01 ? e.s[i] : s1, s + 12); along(e, (s + d) / 2, q3); const c = Math.cos(q3[2]), n = Math.sin(q3[2]); mark(q3[0] - n * o, q3[1] + c * o, c, n, d - s + 0.02, w, col); s = d; } };
    const dash = (o) => { for (let s = Math.ceil((stop[0] + 2) / 12) * 12; s + 3 < stop[1] - 1; s += 12) line(o, s, s + 3.05, 0.14, PAINT.white); };
    const A = cut[0] + 0.4, B = cut[1] - 0.4;
    if (e.one) for (let i = 1; i < La.n; i++) dash(-La.inner / 2 + i * La.w); else if (e.rank >= 1 || e.w > 8) { line(0.14, A, B, 0.12, PAINT.yellow); line(-0.14, A, B, 0.12, PAINT.yellow); for (let i = 1; i < La.n; i++) { dash(i * La.w); dash(-i * La.w); } }
    if (La.park && e.rank >= 2) { line(La.inner / 2, A + 3, B - 3, 0.11, PAINT.white); line(-La.inner / 2, A + 3, B - 3, 0.11, PAINT.white); }
    if (e.b.cross) { const h = e.one ? 0 : -La.inner / 4, w = (e.one ? La.inner : La.inner / 2) - 0.4; along(e, stop[1], q3); mark(q3[0] - Math.sin(q3[2]) * h, q3[1] + Math.cos(q3[2]) * h, Math.cos(q3[2]), Math.sin(q3[2]), 0.45, w, PAINT.white); }
    if (e.a.cross && !e.one) { along(e, stop[0], q3); mark(q3[0] - Math.sin(q3[2]) * (La.inner / 4), q3[1] + Math.cos(q3[2]) * (La.inner / 4), Math.cos(q3[2]), Math.sin(q3[2]), 0.45, La.inner / 2 - 0.4, PAINT.white); }
    if (e.rank > 4) continue;
    // ---- furniture on both kerbs
    const spot = (s, sd, want, far) => { along(e, s, q3); const o = sd * (half + want); return toKerb(q3[0] - Math.sin(q3[2]) * o, q3[1] + Math.cos(q3[2]) * o, want, far); }, busy = e.rank >= 2, taken = [[], []];
    for (const sd of [1, -1]) {
      const T = taken[sd > 0 ? 0 : 1], free = (s, r) => T.every(([a, b]) => Math.abs(a - s) > b + r), take = (s, r) => T.push([s, r]);
      for (let s = stop[0] + 7 + (sd > 0 ? 0 : 17), k = 0; s < stop[1] - 5; s += 34, k++) { const p = spot(s, sd, 0.55); if (p) { put('lamps', p[0], p[1], p[2], busy ? 1 : 0); take(s, 1.2); } }
      const h = stop[0] + 12 + hash(seed, sd, 1) * 30; if (h < stop[1] - 6) { const p = spot(h, sd, 0.7); if (p) { put('hydrants', p[0], p[1], p[2], hash(seed, sd, 2)); take(h, 3.6); } }
      for (const s of [stop[0] + 1.5, stop[1] - 1.5]) if (hash(seed, sd, s * 3) < (busy ? 0.8 : 0.35)) { const p = spot(s, sd, 0.9); if (p) { put('bins', p[0], p[1], p[2], hash(seed, s, 3)); take(s, 1); } }
      if (busy && hash(seed, sd, 5) < 0.3) { const s = stop[1] - 4.2, p = spot(s, sd, 0.8); if (p) { put('mail', p[0], p[1], p[2], 0); take(s, 1); } }
      if (busy && hash(seed, sd, 6) < 0.45) { const s = stop[0] + 4.6, p = spot(s, sd, 0.8); if (p) { put('boxes', p[0], p[1], p[2], hash(seed, sd, 7)); take(s, 1.6); } }
      if (busy && hash(seed, sd, 8) < 0.4 && inManhattan(t.x0 + e.pts[0], t.y0 + e.pts[1])) { const s = stop[0] + 20 + hash(seed, sd, 9) * 20, p = s < stop[1] - 8 && free(s, 1) && spot(s, sd, 1.1); if (p) { put('kiosks', p[0], p[1], p[2], hash(seed, sd, 10)); take(s, 1.4); } }
      for (let s = stop[0] + 16; s < stop[1] - 10; s += 27) { const r = hash(seed, sd, s * 7); if (r < 0.4 && free(s, 1)) { const p = spot(s, sd, 0.6); if (p) { put(r < 0.17 ? 'meters' : 'racks', p[0], p[1], p[2], r); take(s, 0.9); } } else if (r > 0.86 && e.rank <= 2 && free(s, 1.6)) { const p = spot(s, sd, 0.95); if (p) { put('bags', p[0], p[1], p[2], r); take(s, 1.6); } } }
      if (La.park) for (let s = stop[0] + 7.5; s < stop[1] - 6.5; s += 5.9 + hash(seed, s * 5, sd) * 0.7) {
        const h1 = T.some(([a, b]) => b === 3.6 && Math.abs(a - s) < 5), r = hash(seed, s * 11, sd + 3); if (h1 || r < (busy ? 0.3 : 0.12)) continue; along(e, s, q3); const o = sd * (half - 1.12 - r * 0.12), x = q3[0] - Math.sin(q3[2]) * o, y = q3[1] + Math.cos(q3[2]) * o, d = at(x, y, g); if (d > -0.85 || d < -1.6) continue;
        const flip = e.one ? 0 : sd > 0 ? Math.PI : 0; put('cars', x, y, q3[2] + flip + (r - 0.5) * 0.03, hash(seed, s * 3, sd + 9));
      }
    }
    for (let s = stop[0] + 9; s < stop[1] - 6; s += 23 + hash(seed, s, 4) * 20) { along(e, s, q3); const o = (hash(seed, s, 12) - 0.5) * (La.inner - 1.6); put('manholes', q3[0] - Math.sin(q3[2]) * o, q3[1] + Math.cos(q3[2]) * o, 0, hash(seed, s, 13)); }
    if (busy && e.w > 13 && hash(seed, 3, 21) < 0.16 && inManhattan(t.x0 + e.pts[0], t.y0 + e.pts[1])) { along(e, (stop[0] + stop[1]) / 2, q3); const o = La.inner * 0.22; put('steam', q3[0] - Math.sin(q3[2]) * o, q3[1] + Math.cos(q3[2]) * o, q3[2], hash(seed, 1, 22)); }
  }
  // ---- signals, stop signs and street names at the junctions
  for (const n of nodes) {
    if (!n.cross || !(n.x > -5 && n.y > -5 && n.x < SIZE + 5 && n.y < SIZE + 5)) continue;
    const corner = (th, w, s) => toKerb(n.x + Math.cos(th) * s - Math.sin(th) * w, n.y + Math.sin(th) * s + Math.cos(th) * w, 0.75, 6);
    const names = []; for (const o of n.out) if (o.e.name && !names.some((q) => q.name === o.e.name)) names.push({ name: o.e.name, th: o.th });
    for (const o of n.out) {
      const into = o.end === 1 || !o.e.one; if (!into) continue; const th = o.th + Math.PI; // driving direction towards the junction
      if (n.signal) {
        const far = Math.max(4, ...n.out.filter((q) => q.group !== o.group).map((q) => q.e.w / 2)), p = corner(th, -(o.e.w / 2 + 0.8), far + 1.2); if (p) put('signals', p[0], p[1], o.th, o.group, n.id, o.e.w > 12 ? 1 : 0);
        if (o.e.one && o.e.w > 9) { const q = corner(th, o.e.w / 2 + 0.8, far + 1.2); if (q) put('signals', q[0], q[1], o.th, o.group, n.id, 2); }
      } else if (o.group === 1 || o.e.rank <= 1) { const p = corner(o.th, o.end === 1 ? o.e.w / 2 + 0.7 : -(o.e.w / 2 + 0.7), (o.set || 5) + 3); if (p && o.group === 1) put('stops', p[0], p[1], o.th, 0); }
    }
    if (names.length > 1) for (const k of [0, 1]) { const o = n.out.find((q) => q.group === 0), w = o.e.w / 2 + 0.7, p = corner(o.th + (k ? Math.PI : 0), w, 5.5 + (n.out.find((q) => q.group === 1)?.e.w || 9) / 2); if (p) { const b = bin(p[0], p[1]); if (b) b.signs.push(p[0], p[1], names[0].th, names[1].th, names[0].name, names[1].name); } }
  }
  return bins;
}

// ------------------------------------------------------------------ chunk geometry
/** Ground mesh of chunk (cx, cy) inside the tile: road plane, raised walkway, granite kerbs, quay walls. Positions relative to the chunk's south-west corner. */
export function chunkMesh(F, cx, cy) {
  const pos = [], nor = [], kind = [], idx = [], I0 = cx * GN, J0 = cy * GN, V = (x, y, z, nx, ny, nz, k) => { pos.push(x, y, z); nor.push(nx * 127, ny * 127, nz * 127, 0); kind.push(k); return pos.length / 3 - 1; };
  const lvl = new Float32Array((GN + 1) * (GN + 1)), at = (i, j) => (J0 + j) * TN + I0 + i; let water = false;
  if (F.hasWater) for (let j = 0; j <= GN && !water; j++) for (let i = 0; i <= GN; i++) if (F.wet[at(i, j)] > 0) { water = true; break; }
  const fill = (z, k, onEdge) => { // marching squares over lvl > 0
    const W = GN + 1, P = new Float64Array(16);
    for (let j = 0; j < GN; j++) {
      let run = -1; const flush = (i) => { if (run < 0) return; const a = V(run * H, j * H, z, 0, 0, 1, k); V(i * H, j * H, z, 0, 0, 1, k); V(i * H, (j + 1) * H, z, 0, 0, 1, k); V(run * H, (j + 1) * H, z, 0, 0, 1, k); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); run = -1; };
      for (let i = 0; i < GN; i++) {
        const a = lvl[j * W + i], b = lvl[j * W + i + 1], c = lvl[(j + 1) * W + i + 1], d = lvl[(j + 1) * W + i], m = (a > 0) + (b > 0) + (c > 0) + (d > 0);
        if (m === 4) { if (run < 0) run = i; continue; } flush(i); if (!m) continue;
        const v = [a, b, c, d], X = [i, i + 1, i + 1, i], Y = [j, j, j + 1, j + 1]; let n = 0; const edge = [];
        for (let q = 0; q < 4; q++) { const r = (q + 1) & 3; if (v[q] > 0) { edge[n] = 0; P[n * 2] = X[q] * H; P[n * 2 + 1] = Y[q] * H; n++; } if (v[q] > 0 !== v[r] > 0) { const f = clamp(v[q] / (v[q] - v[r]), 0.002, 0.998); edge[n] = 1; P[n * 2] = (X[q] + (X[r] - X[q]) * f) * H; P[n * 2 + 1] = (Y[q] + (Y[r] - Y[q]) * f) * H; n++; } }
        const s = V(P[0], P[1], z, 0, 0, 1, k); for (let q = 1; q < n; q++) V(P[q * 2], P[q * 2 + 1], z, 0, 0, 1, k); for (let q = 1; q + 1 < n; q++) idx.push(s, s + q, s + q + 1);
        if (onEdge) for (let q = 0; q < n; q++) { const r = (q + 1) % n; if (edge[q] && edge[r]) onEdge(P[q * 2], P[q * 2 + 1], P[r * 2], P[r * 2 + 1]); }
      }
      flush(GN);
    }
  };
  const grad = (A, x, y, o) => { const u = clamp(x / H, 0, GN - 0.001) | 0, v = clamp(y / H, 0, GN - 0.001) | 0, f = x / H - u, k = y / H - v, q = at(u, v), a = A[q], b = A[q + 1], c = A[q + TN], d = A[q + TN + 1], gx = (b - a) * (1 - k) + (d - c) * k, gy = (c - a) * (1 - f) + (d - b) * f, l = Math.hypot(gx, gy) || 1; o[0] = gx / l; o[1] = gy / l; return o; };
  // the walkway: everything that is neither road nor water
  for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const q = at(i, j); lvl[j * (GN + 1) + i] = water ? Math.min(F.road[q], (0.5 - F.wet[q]) * H) : F.road[q]; }
  const g0 = [0, 0], g1 = [0, 0];
  fill(KERB, 2, (ax, ay, bx, by) => {
    const mx = (ax + bx) / 2, my = (ay + by) / 2, shore = water && F.wet[at(clamp(Math.round(mx / H), 0, GN), clamp(Math.round(my / H), 0, GN))] > 0.02 && F.road[at(clamp(Math.round(mx / H), 0, GN), clamp(Math.round(my / H), 0, GN))] > 1.4;
    if (shore) { const l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l, a = V(ax, ay, WATERBED, nx, ny, 0, 3); V(bx, by, WATERBED, nx, ny, 0, 3); V(bx, by, KERB, nx, ny, 0, 3); V(ax, ay, KERB, nx, ny, 0, 3); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); return; }
    grad(F.road, ax, ay, g0); grad(F.road, bx, by, g1); const w = 0.17, z = KERB + 0.004, b = 0.02;
    const a = V(ax, ay, -0.02, -g0[0], -g0[1], 0.1, 1); V(bx, by, -0.02, -g1[0], -g1[1], 0.1, 1); V(bx + g1[0] * b, by + g1[1] * b, z - 0.015, -g1[0] * 0.8, -g1[1] * 0.8, 0.6, 1); V(ax + g0[0] * b, ay + g0[1] * b, z - 0.015, -g0[0] * 0.8, -g0[1] * 0.8, 0.6, 1); V(bx + g1[0] * (b + 0.02), by + g1[1] * (b + 0.02), z, 0, 0, 1, 1); V(ax + g0[0] * (b + 0.02), ay + g0[1] * (b + 0.02), z, 0, 0, 1, 1); V(bx + g1[0] * w, by + g1[1] * w, z, 0, 0, 1, 1); V(ax + g0[0] * w, ay + g0[1] * w, z, 0, 0, 1, 1);
    for (const q of [0, 2, 4]) { const [i, j, k, l] = q === 0 ? [0, 1, 2, 3] : q === 2 ? [3, 2, 4, 5] : [5, 4, 6, 7]; idx.push(a + i, a + j, a + k, a + i, a + k, a + l); }
  });
  let anyRoad = false; for (let j = 0; j <= GN && !anyRoad; j += 2) for (let i = 0; i <= GN; i += 2) if (F.road[at(i, j)] < 1.5) { anyRoad = true; break; }
  if (anyRoad) { if (water) { for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) lvl[j * (GN + 1) + i] = 0.35 - F.road[at(i, j)]; fill(0, 0); } else { const n = 6, a = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) V((i / n) * CS, (j / n) * CS, 0, 0, 0, 1, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = a + j * (n + 1) + i; idx.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } } }
  const nv = pos.length / 3; return { pos: new Float32Array(pos), nor: new Int8Array(nor), kind: new Uint8Array(kind), idx: nv < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), water };
}
/** Texture of the chunk (97 x 97 points): r = kerb distance, g = path distance, b = grass (above the middle) or sand (below), a = plaza paving (above) or asphalt (below). */
export function chunkTexture(F, cx, cy) {
  const n = GN + 1, o = new Uint8Array(n * n * 4), sdf = new Int8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = (cy * GN + j) * TN + cx * GN + i, k = j * n + i, tar = Math.max(clamp(0.5 - F.tar[q] / 2.4, 0, 1), F.lot[q]);
    sdf[k] = clamp(Math.round(F.road[q] * 10), -127, 127); o[k * 4] = clamp(128 + F.road[q] * 10.6, 0, 255); o[k * 4 + 1] = clamp(128 + F.path[q] * 42, 0, 255);
    o[k * 4 + 2] = clamp(128 + 127 * F.green[q] * (1 - tar) - 127 * F.sand[q], 0, 255); o[k * 4 + 3] = clamp(128 + 127 * F.plaza[q] - 127 * tar, 0, 255);
  }
  return { tex: o, sdf };
}
/** Quads for the road paint of a chunk: position (chunk metres), place inside the quad (metres) and colour. */
export function paintMesh(list, ox, oy) {
  const n = list.length / 7, pos = new Float32Array(n * 8), uv = new Float32Array(n * 8), col = new Uint8Array(n * 4), idx = n * 4 < 65536 ? new Uint16Array(n * 6) : new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const [x, y, c, s, l, w, k] = list.slice(i * 7, i * 7 + 7), a = l / 2, b = w / 2; let q = 0;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = i * 8 + q * 2; pos[p] = x - ox + u * a * c - v * b * s; pos[p + 1] = y - oy + u * a * s + v * b * c; uv[p] = u * a; uv[p + 1] = v * b; col[i * 4 + q++] = k; }
    idx.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);
  }
  return { pos, uv, col, idx };
}
