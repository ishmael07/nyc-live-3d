// Turns one decoded map tile into streets you can stand on: kerbs, raised sidewalks, road paint, crosswalks, street furniture spots
// and the junctions that traffic and signals use. Pure functions, run in a worker (streets.worker.js) and in the tests.
import { hills } from '../height.js';
import { judge, painted, shut } from './facts.js';
import { SIZE, CH, CS, N } from './tile.js';
import { furnish, rocksOf, rockMesh } from './parkland.js';
import { INK as PAINT, GLYPH } from './ground/kinds.js';
import { character, stateMap } from './ground/state.js';
import { outline, kerbField, chunkGround, POLY, PT } from './survey.js';
import { islandsOf, outside, within, paintIslands } from './ground/islands.js';
import { wetCells, withShore } from './ground/shores.js';
import { raised, overhead } from '../city/spans.js';

export const GN = 96, H = CS / GN, TN = GN * CH + 1, KERB = 0.15; // grid cells per chunk, metres per cell, points per tile side
const BAND = 14, FILLET = 4.2, WATERBED = -2.6, POND = -0.28;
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

/** Lawns on the map often reach over the sidewalk. Along a city street the first 3.8 m from the kerb are paved; only roads inside a park, green on both sides, keep grass at the kerb. */
export function pave(green, road, n = TN, h = H) {
  const C = 8, m = Math.ceil(n / C), sum = new Float32Array((m + 1) * (m + 1)), r = Math.max(1, Math.round(24 / (C * h)));
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const g = Math.min(1, green[Math.min(n - 1, j * C + 4) * n + Math.min(n - 1, i * C + 4)]); sum[(j + 1) * (m + 1) + i + 1] = g + sum[j * (m + 1) + i + 1] + sum[(j + 1) * (m + 1) + i] - sum[j * (m + 1) + i]; }
  const share = (i, j) => { const a = Math.max(0, i - r), b = Math.min(m, i + r + 1), c = Math.max(0, j - r), d = Math.min(m, j + r + 1); return (sum[d * (m + 1) + b] - sum[c * (m + 1) + b] - sum[d * (m + 1) + a] + sum[c * (m + 1) + a]) / ((b - a) * (d - c)); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; if (green[q] > 0 && road[q] < 4 + 0.85 * h && share(i >> 3, j >> 3) < 0.7) green[q] *= Math.max(0, Math.min(1, (road[q] - 4) / (1.7 * h) + 0.5)); /* almost two cells wide: a narrower edge comes out of the grid in waves */ }
}

/** The map's yards reach right up to the houses. In front of a shop, a tall house or one that stands close to the kerb everything is sidewalk; most stoops of a row have paving too, some a small garden. Detached houses keep their lawn. Homes in local metres, x0, y0 = corner of the tile. */
export function paveFronts(F, homes, x0, y0, solid = () => false) {
  const { green, road } = F, at = sampler(F.road), end = (TN - 1) * H, g = [0, 0]; let done = 0;
  const clear = (x, y, line) => { const i = Math.floor(x / H), j = Math.floor(y / H); for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < TN && q < TN && green[q * TN + p] > 0) { green[q * TN + p] = line === undefined ? 0 : Math.min(green[q * TN + p], clamp((road[q * TN + p] - line) / (1.7 * H) + 0.5, 0, 1)); done++; } } };
  for (const h of homes) {
    // a row house: one side is hidden by its neighbour, wholly (1) or in part (2)
    const row = (h.hide.includes(1) || h.hide.includes(2)) && h.top - (h.base || 0) > 7.5, tall = h.top > 17, keep = row && !h.shop && hash(Math.round(h.x0 * 4), Math.round(h.y0 * 4), 5) < 0.35; const reach = h.shop ? 24 : tall ? 13 : row ? 15 : 6.2, W = []; let e = 0, line = 1e9;
    for (const r of h.rings) for (let k = 0, n = r.length / 2; k < n; k++, e++) {
      if (h.hide[e] === 1) continue; const q = ((k + 1) % n) * 2, ax = r[k * 2] - x0, ay = r[k * 2 + 1] - y0, dx = r[q] - x0 - ax, dy = r[q + 1] - y0 - ay, l = Math.hypot(dx, dy); if (l < 1.2) continue; const ux = dx / l, uy = dy / l, mx = ax + dx / 2, my = ay + dy / 2; if (mx < -30 || my < -30 || mx > end + 30 || my > end + 30) continue;
      const d = at(clamp(mx + uy, 0, end), clamp(my - ux, 0, end)); if (d > reach || at(clamp(mx + uy * 4, 0, end), clamp(my - ux * 4, 0, end)) > d - 1.5) continue; // only walls that look at the street
      W.push([ax, ay, ux, uy, l, d, mx, my]); line = Math.min(line, d - 2.3);
    }
    if (line < 5.2) line = 4; // where pave() ends the lawns: neighbours in one line
    // everything is paved straight towards the kerb, so that a round bay leaves no bulges; the gardens of a row all end in one line, a little more than three metres before the houses
    for (const [ax, ay, ux, uy, l, d, mx, my] of W) {
      at(clamp(mx, 0, end), clamp(my, 0, end), g); const gl = Math.hypot(g[0], g[1]), vx = gl > 0.3 ? -g[0] / gl : uy, vy = gl > 0.3 ? -g[1] / gl : -ux;
      for (let s = -1.4; s <= l + 1.4; s += H * 0.8) for (let o = -0.4; o < d + 2; o += H * 0.8) { const x = ax + ux * s + vx * o, y = ay + uy * s + vy * o; if (o > 0.8 && (solid(x, y) || at(clamp(x, 0, end), clamp(y, 0, end)) < 3)) break; clear(x, y, keep ? line : undefined); }
    }
  }
  return done;
}

/** The survey joins the roadways of the great bridges to the streets, so strips of asphalt lay on the river. In the blocks with water only the streets of the map stay under those decks. */
function under(t, road, wet, streets) { // returns the blocks it has changed
  const M = TN * TN, w = new Uint8Array(CH * CH), done = new Uint8Array(CH * CH), at = (i) => Math.min(CH - 1, Math.floor(Math.floor(i / TN) / GN)) * CH + Math.min(CH - 1, Math.floor((i % TN) / GN)), low = new Float32Array(M).fill(BAND); for (let i = 0; i < M; i++) if (wet[i] > 0) w[at(i)] = 1;
  strips(streets, (r) => r.w / 2, BAND, { a: low }); for (let i = 0; i < M; i++) if (road[i] < low[i] && w[at(i)] && overhead(t.x0 + (i % TN) * H, t.y0 + Math.floor(i / TN) * H, BAND + 3) > 5) { road[i] = low[i]; done[at(i)] = 1; }
  return done;
}
/** Everything about a tile that its 64 chunks share. `sv` = the surveyed street (survey.js); where it has no road, widths from the map are used. */
/** A small bridge in a park, as over the Lake: one walks across at ground level. The great bridges are high up and not meant. */
const footbridge = (p) => { if (p.s !== 'b' || p.k === 'bike' || (p.l || 1) > 1) return false; let n = 0; const q = p.pts; for (let i = 0; i + 1 < q.length; i += 2) { if (q[i] < 1 || q[i + 1] < 1 || q[i] > SIZE - 1 || q[i + 1] > SIZE - 1) return false; if (i) n += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); } return n < 90; };
const crosses = (P, Q) => { const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { const a = P[i], b = P[i + 1], c = Q[k], d = Q[k + 1]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true; } return false; };
/** The survey file cuts the kerb ramps of the blocks out into the roadway, where they stood as wedges with their plates under the asphalt. Folds them over the kerb line into the sidewalk; ramps that already lie there stay as they are. */
export function mendRamps(sv) {
  for (const g of sv.polys) if (g.kind === POLY.road) g.rings.forEach((r, ri) => {
    const p = r.p, n = r.notch.length; let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += p[j * 2] * p[i * 2 + 1] - p[i * 2] * p[j * 2 + 1]; const s = (area > 0) === (ri === 0) ? 1 : -1, all = []; // s: on which side of the ring the block lies
    for (let i = 0; i < n; i++) { const d = (i + 1) % n, c = (i + 2) % n, b = (i + 3) % n; if (r.notch[i] || !r.notch[d] || !r.notch[c] || r.notch[b]) continue; const ax = p[i * 2], ay = p[i * 2 + 1], ux = p[b * 2] - ax, uy = p[b * 2 + 1] - ay, l = Math.hypot(ux, uy) || 1, nx = (s * uy) / l, ny = (-s * ux) / l, deep = (p[d * 2] - ax) * nx + (p[d * 2 + 1] - ay) * ny; if (Math.abs(deep) < 0.05) continue;
      const set = (k, by) => { p[k * 2] += nx * by; p[k * 2 + 1] += ny * by; }; if (deep < 0) { set(d, -2 * deep); set(c, -2 * deep); } all.push({ at: () => [i, d, c, b].map((k) => [p[k * 2], p[k * 2 + 1]]), x: ax + ux / 2, y: ay + uy / 2, deep: Math.abs(deep), less() { if (this.deep > 1) { const by = Math.min(0.2, this.deep - 0.95); set(d, -by); set(c, -by); this.deep -= by; return; } const wx = p[c * 2] - p[d * 2], wy = p[c * 2 + 1] - p[d * 2 + 1], w = Math.hypot(wx, wy); if (w < 0.95) return; const k = Math.min(0.09, (w - 0.9) / 2 / w); p[d * 2] += wx * k; p[d * 2 + 1] += wy * k; p[c * 2] -= wx * k; p[c * 2 + 1] -= wy * k; }, mended: deep < 0 }); }
    for (let pass = 0; pass < 7; pass++) for (let i = 0; i < all.length; i++) for (let k = 0; k < i; k++) { const A = all[i], B = all[k]; if (Math.hypot(A.x - B.x, A.y - B.y) < 7 && (A.mended || B.mended) && crosses(A.at(), B.at())) { A.less(); B.less(); } } // two ramps at one sharp corner: first shorter, though never shorter than their plate, then narrower, so that they do not meet
  });
  return sv;
}
/** A square inside a park is paved: the map gives the whole park as park and the square on top of it, and grass grew on the terraces round the fountains. A bed or a lawn that is smaller than the square it lies in stays green. */
function pavedSquares(t, squares, green) {
  if (!squares.length) return; const M = TN * TN, m = new Float32Array(M), box = (g) => { const r = g.rings[0], b = [1e9, 1e9, -1e9, -1e9]; let a = 0; for (let i = 0, n = r.length, p = n - 2; i < n; p = i, i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); a += r[p] * r[i + 1] - r[i] * r[p + 1]; } return [...b, Math.abs(a / 2)]; };
  cover(squares, m); const B = squares.map(box), own = t.land.filter((g) => { if (g.k === 'park' || g.k === 'yard' || !GREEN.has(g.k) && !(g.k === 'pitch' && g.s !== 'court')) return false; const [a, b, c, d, area] = box(g), x = (a + c) / 2, y = (b + d) / 2; return B.some((q) => q[4] > area && x > q[0] && x < q[2] && y > q[1] && y < q[3]); }), keep = new Float32Array(M); if (own.length) cover(own, keep);
  for (let i = 0; i < M; i++) if (m[i] > 0 && green[i] > 0) green[i] = Math.min(green[i], Math.max(1 - m[i], keep[i]));
}
export function tileField(t, sv = null) {
  const M = TN * TN, streets = t.roads.filter(isStreet).filter((r) => !(r.s === 'b' && (r.l || 1) > 0 && RANK[r.c] >= 5) && !raised(r, t.x0, t.y0) && !(RANK[r.c] < 4 && r.s !== 'b' && shut(t, sv, r.pts))); // motorway viaducts and the great bridges stay out of the way of the streets below
  const o = sv && outline(mendRamps(sv)), real = o && kerbField(o, sv, TN, H, BAND), S0 = real && sampler(real), old = new Uint8Array(CH * CH), covered = (r) => { // how much of a street lies on surveyed road
    let n = 0, k = 0; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], m = Math.max(1, Math.round(Math.hypot(dx, dy) / 8)); for (let q = 0; q < m; q++) { const x = p[i] + (dx * (q + 0.5)) / m, y = p[i + 1] + (dy * (q + 0.5)) / m; if (x < 0 || y < 0 || x > SIZE || y > SIZE) continue; n++; if (S0(x, y) < 1.5) k++; } } return n ? k / n : 1; };
  const bare = real ? streets.filter((r) => { const c = covered(r); return c < 0.35 && !(r.s === 'b' && c > 0.08); }) : streets;
  if (real && !hills.on) for (const r of streets) { if (bare.includes(r) || !(RANK[r.c] === 6 || (RANK[r.c] === 5 && r.link))) continue; const p = r.pts, hw = Math.max(0, r.w / 2 - 1.1); let run = null; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy) || 1, m = Math.max(1, Math.round(l / 4)); let out = false; for (let q = 0; q <= m && !out; q++) for (const o of [0, hw, -hw]) { const x = p[i] + (dx * q) / m - (dy / l) * o, y = p[i + 1] + (dy * q) / m + (dx / l) * o; if (x >= 0 && y >= 0 && x <= SIZE && y <= SIZE && S0(x, y) > -0.25) { out = true; break; } } if (!out) { run = null; continue; } if (run) run.pts.push(p[i + 2], p[i + 3]); else bare.push((run = { ...r, pts: [p[i], p[i + 1], p[i + 2], p[i + 3]] })); } } /* a highway or a ramp on the ground where the survey has a narrower roadway or none: its lanes are road all the same, or cars stood on a sidewalk between hydrants. Not on the hills: their heights were levelled for the roadway of the survey alone (scripts/17_height_cuts.mjs), and a strip more lay askew on the slopes beside the trenches */
  const a = new Float32Array(M).fill(BAND), b = new Float32Array(M).fill(BAND), dir = new Float32Array(M); strips(bare, (r) => r.w / 2, BAND, { a, b, dir });
  const road = a; for (let i = 0; i < M; i++) { const u = Math.max(FILLET - a[i], 0), v = Math.max(FILLET - b[i], 0); if (b[i] < BAND) road[i] = Math.min(a[i], Math.max(FILLET, Math.min(a[i], b[i])) - Math.hypot(u, v)); }
  if (real) for (let i = 0; i < M; i++) { if (road[i] < 2.5) old[Math.min(CH - 1, Math.floor(Math.floor(i / TN) / GN)) * CH + Math.min(CH - 1, Math.floor((i % TN) / GN))] = 1; road[i] = bare.length ? Math.min(road[i], real[i]) : real[i]; }
  const path = new Float32Array(M).fill(3); strips(t.paths.filter((p) => p.k !== 'crosswalk' && p.s !== 't' && !(p.l < 0) && !(p.s === 'b' && p.l > 1)), (p) => (p.k === 'bike' ? 1.6 : p.k === 'steps' ? 1.4 : 1.5), 3, { a: path });
  const tar = new Float32Array(M).fill(3); strips(t.roads.filter((r) => !isStreet(r) && r.c !== 'pedestrian' && r.s !== 't'), (r) => (r.w || 4) / 2, 3, { a: tar });
  const zero = () => new Float32Array(M), green = zero(), sand = zero(), plaza = zero(), lot = zero(), wet = zero(), wood = zero(), L = (...k) => t.land.filter((g) => k.includes(g.k));
  cover(t.land.filter((g) => GREEN.has(g.k) || (g.k === 'pitch' && g.s !== 'court')), green); pave(green, road); cover(L('sand'), sand); cover(L('wood', 'scrub'), wood); cover(L('plaza', 'pier'), plaza); cover(L('parking', 'playground').concat(t.land.filter((g) => g.k === 'pitch' && g.s === 'court')), lot); cover(t.water.filter((w) => w.k !== 'pool'), wet);
  const squares = L('plaza').concat(sv ? sv.polys.filter((g) => g.kind === POLY.plaza).map((g) => ({ rings: g.rings.map((q) => q.p), city: true })) : []); cover(squares.filter((g) => g.city), plaza); pavedSquares(t, squares, green); const pier = zero(); cover(L('pier'), pier); const span = new Float32Array(M).fill(1); strips(t.paths.filter(footbridge), () => 1.7, 1, { a: span }); const fresh = t.water.filter((w) => w.k === 'fresh'), lake = fresh.length ? zero() : null; if (lake) cover(fresh, lake); let hasWater = false; for (let i = 0; i < M; i++) { if (pier[i]) wet[i] = Math.max(0, wet[i] - pier[i]); if (span[i] < H) wet[i] = Math.min(wet[i], clamp(0.5 + span[i] / H, 0, 1)); if (wet[i] > 0) hasWater = true; }
  const decks = real && hasWater ? under(t, road, wet, streets) : null;
  const mall = new Float32Array(M).fill(0.6); strips(t.roads.filter((r) => r.c === 'pedestrian'), (r) => (r.w || 6) / 2, 0.6, { a: mall }); for (let i = 0; i < M; i++) if (mall[i] < 0) { plaza[i] = 1; green[i] = 0; }
  return { x0: t.x0, y0: t.y0, rocks: rocksOf(t.land), road, path, tar, green, wood, sand, plaza, lot, wet, lake, hasWater, geo: o, sv, old, decks, net: junctions(t, streets, real ? sampler(road) : null, sv) };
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
export function junctions(t, streets, at = null, sv = null) {
  const U = SIZE / 4096, key = (x, y) => Math.round(x / U) * 8192 + Math.round(y / U), use = new Map(), nodes = new Map(), edges = [];
  for (const r of streets) { const p = r.pts; for (let k = 0; k < p.length; k += 2) { const q = key(p[k], p[k + 1]); use.set(q, (use.get(q) || 0) + (k === 0 || k === p.length - 2 ? 1 : 2)); } }
  const node = (x, y) => { const q = key(x, y); let n = nodes.get(q); if (!n) nodes.set(q, (n = { id: nodes.size, x, y, out: [] })); return n; };
  for (const r of streets) {
    const p = r.pts; let from = 0;
    for (let k = 2; k < p.length; k += 2) if (k === p.length - 2 || use.get(key(p[k], p[k + 1])) > 2) {
      const pts = p.slice(from, k + 2); if (RANK[r.c] < 4 && r.s !== 'b' && shut(t, sv, pts)) { from = k; continue; } /* a plaza of today */ const a = node(pts[0], pts[1]), b = node(pts[pts.length - 2], pts[pts.length - 1]); from = k; if (a === b) continue;
      const s = new Float64Array(pts.length / 2); for (let i = 1; i < s.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      const e = { id: edges.length, a, b, pts, s, len: s[s.length - 1], w: r.w, c: r.c, rank: RANK[r.c], one: !!r.one, ln: r.ln || 2, name: r.name || '', link: !!r.link, bridge: r.s === 'b' }; edges.push(e); a.out.push({ e, end: 0 }); b.out.push({ e, end: 1 });
    }
  }
  if (at) { const way = edges.filter((e) => e.one && e.len > 12).map(line); for (const e of edges) measure(e, at, way); } if (sv) known(edges, sv.ways);
  // short pieces inside a junction see the whole junction: they take the width of the rest of the street
  if (at) { const by = new Map(); for (const e of edges) if (e.real && e.name && e.len > 30) { if (!by.has(e.name)) by.set(e.name, []); by.get(e.name).push(e.w); } for (const e of edges) { const l = (by.get(e.name) || []).sort((p, q) => p - q), m = l.length ? l[l.length >> 1] : e.info?.w || 0; if (m > 3 && (e.real ? e.w > m * 1.45 + 1 && e.len < 70 : true)) e.w = m; } }
  const evidence = sv ? sv.poles.map((p) => [p.x, p.y, p.on === 3, p.plates.some((q) => q.t.startsWith('R1-1|'))]).filter((p) => p[2] || p[3]) : null;
  for (const n of nodes.values()) {
    for (const o of n.out) { const d = Math.min(8, o.e.len), p = along(o.e, o.end ? o.e.len - d : d); o.th = Math.atan2(p[1] - n.y, p[0] - n.x); }
    const dirs = []; for (const o of n.out) if (!dirs.some((q) => Math.abs(turn(q - o.th)) < 0.5)) dirs.push(o.th);
    n.ways = dirs.length; const big = n.out.reduce((m, o) => (!m || o.e.rank > m.e.rank || (o.e.rank === m.e.rank && o.e.w > m.e.w) ? o : m), null); n.axis = big.th;
    for (const o of n.out) { const d = Math.abs(turn((o.th - n.axis) * 2)) / 2; o.group = d > 0.6 ? 1 : 0; }
    const cross = n.ways > 2 && n.out.some((o) => o.group) && n.out.some((o) => !o.group);
    n.cross = cross; const names = new Set(n.out.map((o) => o.e.name).filter(Boolean)); n.signal = cross && names.size > 1 && (n.out.some((o) => o.e.rank >= 2) || inManhattan(t.x0 + n.x, t.y0 + n.y)) && big.e.rank < 5;
    if (evidence && cross) { let lit = 0, stop = 0; const R = 9 + Math.max(...n.out.map((o) => o.e.w)) * 0.75; for (const p of evidence) if (Math.abs(p[0] - n.x) < R && Math.abs(p[1] - n.y) < R) { if (p[2]) lit++; if (p[3]) stop++; } if (lit || stop || evidence.length > 8) n.signal = lit > 0 && names.size > 1; n.stops = stop > 0; } judge(t, n); // lights hang where the city hangs signs on them, and where its lists say so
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
/** A one-way street as the map draws it, before its line is moved, with the box around it. */
const line = (e) => { const p = Float64Array.from(e.pts), b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } return { e, p, b }; };
/** How far it is from x, y along the ray nx, ny to the street that comes the other way: 1e9 where there is none. */
function opposite(L, x, y, nx, ny) { let best = 1e9; for (const { p } of L) for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i] - x, ay = p[i + 1] - y, dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], D = nx * dy - ny * dx; if (Math.abs(D) < 1e-9 || dx * ny - dy * nx > -0.94 * Math.hypot(dx, dy)) continue; const d = (ax * dy - ay * dx) / D, f = (ax * ny - ay * nx) / D; if (d > 1.5 && d < best && f >= 0 && f <= 1) best = d; } return best; }
/** Finds how wide the roadway really is along a street and moves the line to its middle. Where the map draws the two directions of one roadway as two streets, with nothing but paint between them, each gets its own half. */
function measure(e, at, way = []) {
  const p = [], L = e.len, m = Math.max(2, Math.ceil(L / 12) + 1), q = [0, 0, 0], W = [], O = []; let shared = 0; const b0 = e.one && way.length ? line(e).b : null, twins = b0 ? way.filter((o) => o.e !== e && o.b[0] < b0[2] + 26 && o.b[2] > b0[0] - 26 && o.b[1] < b0[3] + 26 && o.b[3] > b0[1] - 26) : []; for (let i = 1; i < e.s.length - 1; i++) p.push(e.s[i]); for (let i = 0; i < m; i++) p.push((L * i) / (m - 1)); p.sort((a, b) => a - b); const S = p.filter((v, i) => !i || v - p[i - 1] > 0.5 || i === p.length - 1);
  const reach = (x, y, nx, ny) => { let d = 0; for (let k = 0; k < 60; k++) { const f = at(x + nx * d, y + ny * d); if (f >= -0.02) return d; d += Math.max(0.12, -f * 0.98); if (d > 26) return 0; } return 0; };
  for (const s of S) { along(e, s, q); const nx = -Math.sin(q[2]), ny = Math.cos(q[2]), far = Math.min(s, L - s); let w = 0, o = 0; if (at(q[0], q[1]) < -0.4) { let a = reach(q[0], q[1], nx, ny); const b = reach(q[0], q[1], -nx, -ny); if (a && twins.length) { const d = opposite(twins, q[0], q[1], nx, ny) / 2; if (d < a) { a = d; shared++; } } if (a && b) { w = a + b; o = (a - b) / 2; } } W.push(far > 9 || L < 30 ? w : 0); O.push(o); }
  const known = W.filter((w) => w > 2.4).sort((a, b) => a - b); if (!known.length) return; const mid = known[known.length >> 1]; if (mid > 34) return; e.w = mid; e.real = true; e.twin = shared > S.length * 0.5;
  const good = W.map((w, i) => (w > 2.4 && Math.abs(w - mid) < Math.max(1.4, mid * 0.2) ? O[i] : null)), first = good.findIndex((v) => v !== null); if (first < 0) return; let last = good[first]; const off = good.map((v) => (v === null ? last : (last = v))); for (let i = off.length - 2; i >= 0; i--) if (good[i] === null && good[i + 1] !== null && i < first) off[i] = off[i + 1];
  const pts = new Float64Array(S.length * 2); S.forEach((s, i) => { along(e, s, q); const o = Math.max(-6, Math.min(6, off[i])); pts[i * 2] = q[0] - Math.sin(q[2]) * o; pts[i * 2 + 1] = q[1] + Math.cos(q[2]) * o; }); const sn = new Float64Array(S.length); for (let i = 1; i < sn.length; i++) sn[i] = sn[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]); e.pts = pts; e.s = sn; e.len = sn[sn.length - 1];
}
/** What the city says about each block: lanes, parking, bike and bus lanes, state of the asphalt. */
function known(edges, ways) {
  const q = [0, 0, 0]; for (const e of edges) { let best = null, bd = 13; for (const w of ways) { for (const f of [0.5, 0.25, 0.75]) { along(e, e.len * f, q); const dx = w.x - q[0], dy = w.y - q[1], c = Math.cos(w.th), s = Math.sin(w.th); if (Math.abs(Math.sin(w.th - q[2])) > 0.3) continue; const u = Math.max(0, Math.abs(dx * c + dy * s) - w.half), v = Math.abs(-dx * s + dy * c), d = Math.hypot(u, v) + (f === 0.5 ? 0 : 0.5); if (d < bd) { bd = d; best = w; e.same = Math.cos(w.th - q[2]) > 0; } } } e.info = best; }
}
/** Cross-section of a street from its left kerb to its right one, seen in the direction it was drawn: strips of parking, driving, bike and bus lanes. Offsets are from the middle, positive = left. */
export function lanesOf(e) {
  if (e.plan) return e.plan; const i = e.info, fast = e.rank >= 5 || e.link, L = [], R = [], bike = !fast && i && e.w > 7 ? i.bike : 0, bus = !fast && i && e.w > 9 ? i.bus : 0; let parks = fast || e.w < 5.4 ? 0 : i && i.lanes ? Math.min(2, i.park) : e.w < 7.4 ? 0 : 2; if (bus === 1 && parks === 2) parks = 1;
  const PK = 2.3, add = (a, kind, w, dir = 1) => a.push({ kind, w, dir }), left = e.one ? 1 : -1; // direction of the lanes on the left half
  const bk = bike === 1 ? 1.65 : bike === 2 ? 1.75 : 0, bl = e.one && !e.twin && (i?.bikeLeft || !bus); // one-way avenues have the bike lane on the left
  if (bk) { const both = !e.one, sides = both ? [L, R] : [bl ? L : R]; for (const a of sides) { const dir = a === L ? left : 1; if (bike === 2 && parks) { add(a, 'bike', i.bikeTwo && !both ? 2.7 : bk, dir); add(a, 'gap', 0.9, dir); } else a.later = [bk, dir]; } }
  const pl = !e.twin && (parks === 2 || (parks === 1 && (bus === 1 || (hash(Math.round(e.pts[0]), Math.round(e.pts[1]), 3) < 0.5 && !(bus === 2))))), pr = parks === 2 || (parks === 1 && !pl); if (pl) add(L, 'park', PK, left); if (pr) add(R, 'park', PK, 1);
  for (const a of [L, R]) if (a.later) { add(a, 'bike', a.later[0], a.later[1]); a.later = null; } if (bus) { add(R, 'bus', 3.2, 1); if (!e.one) add(L, 'bus', 3.2, -1); }
  const sum = (a) => a.reduce((s, q) => s + q.w, 0); while (e.w - sum(L) - sum(R) < (e.one ? 2.7 : 5) && (L.length || R.length)) (sum(L) >= sum(R) && L.length ? L : R).pop();
  const inner = e.w - sum(L) - sum(R), extra = bus ? (e.one ? 1 : 2) : 0, said = i && i.lanes ? i.lanes - extra : 0, want = e.twin && said * 2.95 > inner ? Math.round(said / 2) : said; /* the city counts both halves together */ let n = want > 0 ? want : Math.round(inner / 3.35); if (e.one) { n = Math.max(1, Math.min(n, Math.floor(inner / 2.65))); if (inner / n > 5.2) n = Math.round(inner / 3.6); } else { n = Math.max(1, Math.min(Math.round(n / 2), Math.floor(inner / 2 / 2.5))); if (inner / 2 / n > 5.2) n = Math.round(inner / 2 / 3.6); }
  const w = e.one ? inner / n : inner / 2 / n, strips = [...L]; for (let k = 0; k < (e.one ? n : 2 * n); k++) strips.push({ kind: 'lane', w, dir: e.one || k >= n ? 1 : -1 }); strips.push(...R.reverse()); let o = e.w / 2; for (const q of strips) { q.a = o; q.o = o - q.w / 2; o -= q.w; q.b = o; }
  const drive = strips.filter((q) => q.kind === 'lane' || q.kind === 'bus'), mid = strips.filter((q) => q.kind === 'lane'), parkL = L.find((q) => q.kind === 'park'), parkR = R.find((q) => q.kind === 'park');
  return (e.plan = { park: parkL || parkR ? PK : 0, parkL, parkR, inner, w, n, strips, left: mid[0].a, right: mid[mid.length - 1].b, lanes: drive.map((q) => ({ o: q.o, dir: q.dir, bus: q.kind === 'bus', w: q.w })), bikes: strips.filter((q) => q.kind === 'bike').map((q) => ({ o: q.o, dir: q.dir, w: q.w })) });
}

// ------------------------------------------------------------------ street dressing: paint and furniture, sorted into chunks
export function dress(t, F, solid) {
  const sv = F.sv;
  const isles = islandsOf(sv), { edges, nodes } = F.net, at = sampler(F.road), g = [0, 0], bins = new Map(), q3 = [0, 0, 0];
  const bin = (x, y) => { if (!(x >= 0 && y >= 0 && x < SIZE && y < SIZE)) return null; const k = Math.floor(y / CS) * CH + Math.floor(x / CS); let b = bins.get(k); if (!b) bins.set(k, (b = { paint: [], cross: [], cars: [], lamps: [], hydrants: [], bins: [], mail: [], meters: [], racks: [], signals: [], signs: [], stops: [], manholes: [], steam: [], kiosks: [], sheds: [], boxes: [], bags: [], stands: [], shelters: [], benches: [], alarms: [], drains: [], poles: [], trees: [] })); return b; };
  const put = (k, x, y, ...v) => { const b = bin(x, y); if (b) b[k].push(x, y, ...v); };
  // paint: rectangle centred at x, y, `l` long in direction c, s and `w` wide; how worn it is 0..1 (`soft`: as the marks of this street are), ghost 0..1: scraped off long ago, a shade is left
  let soft = 0.3; const mark = (x, y, c, s, l, w, col, wear = soft, ghost = 0) => { let b = bin(x, y); if (!b && l > 5) { const rx = (Math.abs(c) * l + Math.abs(s) * w) / 2, ry = (Math.abs(s) * l + Math.abs(c) * w) / 2; if (x > -rx && y > -ry && x < SIZE + rx && y < SIZE + ry) b = bin(clamp(x, 0, SIZE - 0.01), clamp(y, 0, SIZE - 0.01)); } /* a line from the next tile that reaches into this one */ if (b) b.paint.push(x, y, c, s, l, w, col, Math.max(0, Math.min(1, wear)), ghost); };
  // slides a point to the given distance from the kerb (positive = on the sidewalk); null when there is no such place near by
  const toKerb = (x, y, want, far = 4) => { let X = x, Y = y; for (let k = 0; k < 7; k++) { const d = at(X, Y, g), m = Math.hypot(g[0], g[1]); if (m < 0.3) return null; X += ((want - d) * g[0]) / (m * m); Y += ((want - d) * g[1]) / (m * m); } if (Math.abs(at(X, Y, g) - want) > 0.25 || Math.hypot(X - x, Y - y) > far || solid(X, Y)) return null; return [X, Y, Math.atan2(-g[1], -g[0])]; }; // heading looks at the road
  // a lawn with a house behind it is a front garden, not a park
  const gardens = (p) => { const c = Math.cos(p[2]), s = Math.sin(p[2]); for (let k = 5; k <= 29; k += 2) for (let v = -12; v <= 12; v += 4) if (solid(p[0] - c * k - s * v, p[1] - s * k + c * v)) return true; return false; };
  const green = sampler(F.green), parkSide = (p) => { for (const k of [2.5, 4, 6]) if (green(p[0] - Math.cos(p[2]) * k, p[1] - Math.sin(p[2]) * k) > 0.8) return !gardens(p); return false; }; // a drive in a park has the lamps of the park
  // crossings drawn in the map data, found by where they meet a street
  const found = new Map(); const add = (e, c) => { if (!found.has(e)) found.set(e, []); found.get(e).push(c); };
  const wet = sv ? sv.points.filter((q) => q.kind === PT.hydrant).map((q) => toKerb(q.x, q.y, 0.6, 9) || [q.x, q.y, 0]) : [], hydrant = (x, y) => { for (const q of wet) if (Math.abs(q[0] - x) < 5.6 && Math.abs(q[1] - y) < 5.6 && Math.hypot(q[0] - x, q[1] - y) < 5.6) return true; return false; }; // nobody parks at a hydrant
  if (sv) items(sv, put, toKerb, bin, wet, at);
  const segs = []; for (const p of t.paths) if (p.k === 'crosswalk') for (let k = 0; k + 3 < p.pts.length; k += 2) segs.push([p.pts[k], p.pts[k + 1], p.pts[k + 2], p.pts[k + 3]]);
  for (const e of edges) for (const [cx, cy, dx, dy] of segs) for (let i = 0; i + 1 < e.s.length; i++) {
    const ax = e.pts[i * 2], ay = e.pts[i * 2 + 1], ux = e.pts[i * 2 + 2] - ax, uy = e.pts[i * 2 + 3] - ay, vx = dx - cx, vy = dy - cy, den = ux * vy - uy * vx; if (Math.abs(den) < 1e-6) continue;
    const f = ((cx - ax) * vy - (cy - ay) * vx) / den, h = ((cx - ax) * uy - (cy - ay) * ux) / den; if (f < 0 || f > 1 || h < -0.15 || h > 1.15) continue;
    const l = Math.hypot(vx, vy); if (Math.abs(den) / (l * Math.hypot(ux, uy)) > 0.7) add(e, { s: e.s[i] + f * (e.s[i + 1] - e.s[i]), ux: vx / l, uy: vy / l });
  }
  for (const e of edges) {
    if (e.bridge && e.rank > 4) continue; const L = e.len, La = lanesOf(e), half = e.w / 2, ends = [e.a.out.find((o) => o.e === e && !o.end), e.b.out.find((o) => o.e === e && o.end)], real = found.get(e) || [], stop = [0, L], cut = [0, L], seed = Math.round((t.x0 + e.pts[0]) * 7 + (t.y0 + e.pts[1]) * 13);
    const name = e.name, look = character(e, t.x0, t.y0), old = clamp((9.4 - look.rate) / 4.4, 0, 1), mid = look.z === 'midtown'; soft = clamp(0.04 + 0.45 * old + 0.45 * hash(seed, 77) * hash(seed, 78), 0, 0.9); e.walks = [];
    // the wheels of a lane run 0.8 m beside its middle: there the paint goes first
    const rut = (o) => { const k = (half - Math.abs(o) - (o > 0 ? half - look.left : half + look.right)) / look.lane; if (k < 0) return 0; return Math.max(0, 1 - Math.abs(Math.abs((k % 1) - 0.5) * look.lane - 0.8) * 2.6); };
    for (const k of [0, 1]) {
      const o = ends[k], n = k ? e.b : e.a; if (!n.cross) { continue; } const from = (s) => (k ? L - s : s);
      cut[k] = from(o.set + 0.6); stop[k] = from(o.set + 1.2); if (o.set > L * 0.8) { stop[k] = cut[k] = L / 2; continue; }
      const map = real.filter((c) => { const s = from(c.s); return s > o.set * 0.35 && s < o.set + 13; }).sort((p, q) => from(p.s) - from(q.s))[0]; const wide = n.signal || (e.rank > 1 && n.out.some((q) => q.e.rank > 1));
      if (map || wide) crossing(map ? map.s : from(o.set + 2.3), map, n, o, k);
      function crossing(s, m, node, out, side) {
        if (s < 1 || s > L - 1) return; along(e, s, q3); const [x, y, th] = q3, c = Math.cos(th), sn = Math.sin(th); let ux = m ? m.ux : -sn, uy = m ? m.uy : c; if (ux * -sn + uy * c < 0) { ux = -ux; uy = -uy; }
        const reach = e.twin ? e.w * 2 + 2 : e.w; let l0 = 0, l1 = 0; while (l0 < e.w && at(x - ux * (l0 + 0.4), y - uy * (l0 + 0.4)) < 0) l0 += 0.4; while (l1 < reach && at(x + ux * (l1 + 0.4), y + uy * (l1 + 0.4)) < 0) l1 += 0.4; if (l0 + l1 < 3 || l0 + l1 > (e.twin ? e.w * 2.6 : e.w * 1.5) + 2) return;
        bars(x, y, ux, uy, c, sn, l0, e.twin ? Math.min(l1, half) : l1 /* the other half paints its own */, hash(seed, side, 41), node.signal || !!m, side); e.walks.push({ s, half: 1.75 });
        const b = bin(x, y); if (b) b.cross.push(x - ux * (l0 + 0.9), y - uy * (l0 + 0.9), x + ux * (l1 + 0.9), y + uy * (l1 + 0.9), node.signal ? node.id : -1, out.group);
        const ds = from(s) + 1.55 + Math.min(9, Math.max(l0, l1) * Math.abs(ux * c + uy * sn)); // a slanted crossing pushes the stop line back
        cut[side] = from(ds + 0.6); stop[side] = from(ds + 1.5);
      }
    }
    // three ways to paint a crossing: bars of a foot with gaps of two, the broad bars of the busy avenues, and, at small corners, just two lines
    function bars(x, y, ux, uy, c, sn, l0, l1, r, big, side) {
      if (look.stone && hash(seed, side, 44) < 0.65) return; // between old stones the crossing is a way of smooth ones (ground/pieces.js), often without paint
      const len = l0 + l1, sk = Math.abs(ux * -sn + uy * c), broad = mid && e.rank >= 2 && r < 0.6, said = painted(t, x, y), lines = said < 0 ? !big && r < 0.45 : said === 0, step = broad ? 1.22 : 0.92, w = broad ? 0.61 : 0.31, lb = 3.05 + 0.9 * hash(seed, side, 43), put2 = (d, wear, ghost, sh = 0) => { const X = x + ux * (d + sh), Y = y + uy * (d + sh); mark(X, Y, c, sn, lb, w * sk, PAINT.white, wear, ghost); };
      if (lines || said === 2) for (const o of [-1, 1]) { const n = Math.max(1, Math.round(len / 5)); for (let i = 0; i < n; i++) { const d = -l0 + (len * (i + 0.5)) / n; mark(x + ux * d + c * o * 1.6, y + uy * d + sn * o * 1.6, ux, uy, len / n + 0.01, 0.31, PAINT.white, soft + 0.18 * hash(seed, side * 9 + i, o)); } } if (lines) return; // people who walked every street noted how each crossing is painted
      const nb = Math.floor((len - 0.5) / step), from0 = -l0 + (len - (nb - 1) * step) / 2, was = hash(seed, side, 47) < 0.14 ? 0.3 + 0.3 * hash(seed, side, 48) : 0; for (let i = 0; i < nb; i++) { const d = from0 + i * step, o = d * (ux * -sn + uy * c); if (was) put2(d, soft + 0.2, 0.4 + 0.6 * hash(seed, i, 49), was); put2(d, soft + 0.24 * rut(o) + 0.22 * (hash(seed, i * 3 + side, 45) - 0.4), 0); }
    }
    for (const c of real) if (c.s > (ends[0].set || 0) + 13 && c.s < L - (ends[1].set || 0) - 13) { along(e, c.s, q3); bars(q3[0], q3[1], c.ux, c.uy, Math.cos(q3[2]), Math.sin(q3[2]), half - 0.2, half - 0.2, hash(seed, 5, 41), true, 5); e.walks.push({ s: c.s, half: 1.75 }); const b = bin(q3[0], q3[1]); if (b) b.cross.push(q3[0] - c.ux * (half + 0.9), q3[1] - c.uy * (half + 0.9), q3[0] + c.ux * (half + 0.9), q3[1] + c.uy * (half + 0.9), -1, 0); }
    e.stop = stop; if (stop[1] - stop[0] < 6) continue;
    // ---- lines along the street
    const line = (o, s0, s1, w, col, wear, ghost) => { if (look.stone) return; for (let s = s0; s < s1 - 0.05;) { // nobody paints lines on granite blocks
      let i = 1; while (i < e.s.length - 1 && e.s[i] <= s + 0.01) i++; const d = Math.min(s1, e.s[i] > s + 0.01 ? e.s[i] : s1, s + 12); along(e, (s + d) / 2, q3); const c = Math.cos(q3[2]), n = Math.sin(q3[2]), X = q3[0] - n * o, Y = q3[1] + c * o, rest = outside(isles, X, Y, c, n, d - s + 0.02, w < 0.3 ? 0.5 : 0, col === PAINT.yellow); if (rest) for (const [a, b] of rest) mark(X + c * (a + b) / 2, Y + n * (a + b) / 2, c, n, b - a, w, col, wear, ghost); else mark(X, Y, c, n, d - s + 0.02, w, col, wear, ghost); s = d; } };
    const again = hash(seed, 81) < 0.32 ? (hash(seed, 82) - 0.5) * 0.9 : 0, dash = (o) => { for (let s = Math.ceil((stop[0] + 2) / 12) * 12; s + 3 < stop[1] - 1; s += 12) { if (again) line(o + again, s + 4 * hash(seed, 83), s + 4 * hash(seed, 83) + 3.05, 0.12, PAINT.white, 0.5, 0.55 + 0.4 * hash(seed, s, 84)); line(o, s, s + 3.05, 0.12, PAINT.white, soft + 0.2 * (hash(seed, s, 85) - 0.35)); } }; // the old lines beside the new ones
    const A = cut[0] + 0.4, B = cut[1] - 0.4, Q = La.strips, glyph = (o, s, dir, g, l, w) => { if (look.stone || s < stop[0] + 3 || s > stop[1] - 3) return; along(e, s, q3); const c = Math.cos(q3[2]) * dir, n = Math.sin(q3[2]) * dir, X = q3[0] - Math.sin(q3[2]) * o, Y = q3[1] + Math.cos(q3[2]) * o; if (!within(isles, X, Y)) mark(X, Y, c, n, l, w, g); };
    const quiet = e.w < 5.6 || (e.rank < 1 && !e.info); if (e.info?.bike === 3 && !Q.some((q) => q.kind === 'bike')) for (const q of Q) if (q.kind === 'lane') { for (let s = stop[0] + 11; s < stop[1] - 9; s += 52) glyph(q.o + (q.dir > 0 ? -0.35 : 0.35), q.dir > 0 ? s : L - s, q.dir, GLYPH.share, 2.8, 1.0); break; } // where bicycles share the lane
    for (const q of Q) { // coloured lanes lie under the lines
      if (q.kind === 'bike') { line(q.o, A, B, q.w - 0.1, PAINT.green); for (let s = stop[0] + 9; s < stop[1] - 8; s += 46) { const at2 = q.dir > 0 ? s : L - s; glyph(q.o, at2, q.dir, GLYPH.bike, 1.85, 0.95); glyph(q.o, at2 + 2.6 * q.dir, q.dir, GLYPH.ahead, 1.8, 0.6); } }
      else if (q.kind === 'bus') { if (e.info?.busRed) line(q.o, A, B, q.w - 0.1, PAINT.red); for (let s = stop[0] + 14; s < stop[1] - 12; s += 60) { const at2 = q.dir > 0 ? s : L - s; glyph(q.o, at2, q.dir, GLYPH.bus, 2.44, 2.1); glyph(q.o, at2 + 4.4 * q.dir, q.dir, GLYPH.only, 2.44, 2.5); } }
      else if (q.kind === 'gap') line(q.o, A, B, q.w, PAINT.hatch);
    }
    for (let k = 0; k + 1 < Q.length; k++) { const a = Q[k], b = Q[k + 1], o = a.b, pair = a.kind + '-' + b.kind; if (a.dir !== b.dir && a.kind !== 'gap' && b.kind !== 'gap') { if (!quiet) { line(o + 0.1, A, B, 0.1, PAINT.yellow); line(o - 0.1, A, B, 0.1, PAINT.yellow); } } else if (pair === 'lane-lane') dash(o); else if (pair.includes('bike') || pair.includes('bus') || pair.includes('gap')) line(o, A, B, pair.includes('bus') ? 0.2 : 0.11, PAINT.white); else if (pair.includes('park') && (e.rank >= 2 || e.info?.lanes > 1)) line(o, A + 3, B - 3, 0.1, PAINT.white); }
    if (e.twin && !quiet) line(half - 0.1, A, B, 0.1, PAINT.yellow); // the other direction paints the second of the two
    const drive = Q.filter((q) => q.kind === 'lane' || q.kind === 'bus' || q.kind === 'bike'), bar = (dir, s, n) => { const D = drive.filter((q) => q.dir === dir); if (!D.length || !n.cross || (!n.signal && !(ends[dir > 0 ? 1 : 0]?.halt ?? n.stops) && sv)) return; const a = D[0].a, b = D[D.length - 1].b; along(e, s, q3); const o = (a + b) / 2; const nb = Math.max(1, Math.round(Math.abs(a - b) / 3.2)), wide = hash(seed, 91) < 0.3 ? 0.6 : 0.31; for (let i = 0; i < nb; i++) { const v = b + 0.17 + ((Math.abs(a - b) - 0.34) * (i + 0.5)) / nb; mark(q3[0] - Math.sin(q3[2]) * v, q3[1] + Math.cos(q3[2]) * v, Math.cos(q3[2]), Math.sin(q3[2]), wide, (Math.abs(a - b) - 0.34) / nb + 0.01, PAINT.white, soft + 0.12 * hash(seed, i, 92)); } if (n.signal && dir > 0 ? e.rank >= 2 : e.rank >= 2) { const M = D.filter((q) => q.kind === 'lane'); if (M.length > 2) { glyph(M[0].o, s - 7 * dir, dir, dir > 0 ? GLYPH.left : GLYPH.right, 2.4, 1.1); } } };
    bar(1, stop[1], e.b); if (!e.one) bar(-1, stop[0], e.a);
    if (e.rank > 4) continue;
    // ---- furniture on both kerbs
    const near = sv ? lampsOf(sv) : null, spot = (s, sd, want, far) => { along(e, s, q3); const o = sd * (half + want); return toKerb(q3[0] - Math.sin(q3[2]) * o, q3[1] + Math.cos(q3[2]) * o, want, far); }, busy = e.rank >= 2, taken = [[], []];
    for (const sd of [1, -1]) {
      const T = taken[sd > 0 ? 0 : 1], free = (s, r) => T.every(([a, b]) => Math.abs(a - s) > b + r), take = (s, r) => T.push([s, r]);
      for (let s = stop[0] + 7 + (sd > 0 ? 0 : 17), k = 0; s < stop[1] - 5; s += 34, k++) { const p = spot(s, sd, 0.55); if (p && !(near && near(p[0], p[1], 15))) { put('lamps', p[0], p[1], p[2], parkSide(p) ? 2 : busy ? 1 : 0); take(s, 1.2); } }
      const h = stop[0] + 12 + hash(seed, sd, 1) * 30; if (!sv && h < stop[1] - 6) { const p = spot(h, sd, 0.7); if (p) { put('hydrants', p[0], p[1], p[2], hash(seed, sd, 2)); take(h, 3.6); } }
      for (const s of [stop[0] + 1.5, stop[1] - 1.5]) if (!sv && hash(seed, sd, s * 3) < (busy ? 0.8 : 0.35)) { const p = spot(s, sd, 0.9); if (p) { put('bins', p[0], p[1], p[2], hash(seed, s, 3)); take(s, 1); } }
      if (busy && hash(seed, sd, 5) < 0.3) { const s = stop[1] - 4.2, p = spot(s, sd, 0.8); if (p) { put('mail', p[0], p[1], p[2], 0); take(s, 1); } }
      if (busy && hash(seed, sd, 6) < 0.45) { const s = stop[0] + 4.6, p = spot(s, sd, 0.8); if (p) { put('boxes', p[0], p[1], p[2], hash(seed, sd, 7)); take(s, 1.6); } }
      if (!sv && busy && hash(seed, sd, 8) < 0.4 && inManhattan(t.x0 + e.pts[0], t.y0 + e.pts[1])) { const s = stop[0] + 20 + hash(seed, sd, 9) * 20, p = s < stop[1] - 8 && free(s, 1) && spot(s, sd, 1.1); if (p) { put('kiosks', p[0], p[1], p[2], hash(seed, sd, 10)); take(s, 1.4); } }
      for (let s = stop[0] + 16; s < stop[1] - 10; s += 27) { const r = hash(seed, sd, s * 7); if (!sv && r < 0.4 && free(s, 1)) { const p = spot(s, sd, 0.6); if (p) { put(r < 0.17 ? 'meters' : 'racks', p[0], p[1], p[2], r); take(s, 0.9); } } else if (r > 0.86 && e.rank <= 2 && free(s, 1.6)) { const p = spot(s, sd, 0.95); if (p) { put('bags', p[0], p[1], p[2], r); take(s, 1.6); } } }
      const pk = sd > 0 ? La.parkL : La.parkR; if (pk) for (let s = stop[0] + 7.5; s < stop[1] - 6.5; s += 5.9 + hash(seed, s * 5, sd) * 0.7) {
        const h1 = T.some(([a, b]) => b === 3.6 && Math.abs(a - s) < 5), r = hash(seed, s * 11, sd + 3); if (h1 || r < (busy ? 0.3 : 0.12)) continue; along(e, s, q3); const o = pk.o + sd * (0.06 - r * 0.12), x = q3[0] - Math.sin(q3[2]) * o, y = q3[1] + Math.cos(q3[2]) * o, d = at(x, y, g); if (d > -0.8 || hydrant(x, y)) continue;
        const flip = pk.dir < 0 ? Math.PI : 0; put('cars', x, y, q3[2] + flip + (r - 0.5) * 0.03, hash(seed, s * 3, sd + 9));
      }
    }
    if (busy && e.w > 13 && hash(seed, 3, 21) < 0.16 && inManhattan(t.x0 + e.pts[0], t.y0 + e.pts[1])) { along(e, (stop[0] + stop[1]) / 2, q3); const o = La.inner * 0.22; put('steam', q3[0] - Math.sin(q3[2]) * o, q3[1] + Math.cos(q3[2]) * o, q3[2], hash(seed, 1, 22)); }
  }
  if (isles.length) { const ways = []; for (const b of bins.values()) for (let i = 0; i < b.cross.length; i += 6) ways.push(b.cross.slice(i, i + 4)); paintIslands(isles, ways, t.x0, t.y0, mark, PAINT.white, PAINT.yellow, hash); }
  // ---- signals, stop signs and street names at the junctions
  for (const n of nodes) {
    if (!n.cross || !(n.x > -5 && n.y > -5 && n.x < SIZE + 5 && n.y < SIZE + 5)) continue;
    if (n.signal) for (const o of n.out) for (const p of n.out) { // short dashes that lead the lanes of an avenue across a wide junction
      if (o.e.id >= p.e.id || o.e.rank < 3 || o.e.name !== p.e.name || Math.abs(turn(o.th - p.th - Math.PI)) > 0.3 || hash(n.id, o.e.id, 61) > 0.45) continue; const ends2 = [o, p].map((v) => { const e = v.e, s = v.end ? e.stop?.[1] : e.stop?.[0]; if (s === undefined) return null; along(e, s, q3); const [x, y, th] = q3; return lanesOf(e).strips.slice(1).map((q, i) => (q.kind === 'lane' && lanesOf(e).strips[i].kind === 'lane' ? [x - Math.sin(th) * q.a, y + Math.cos(th) * q.a] : null)).filter(Boolean); }); if (!ends2[0] || !ends2[1]) continue;
      const nx = -Math.sin(o.th), ny = Math.cos(o.th); for (const a of ends2[0]) { let b = null, bd = 1.3; for (const v of ends2[1]) { const d = Math.abs((v[0] - a[0]) * nx + (v[1] - a[1]) * ny); if (d < bd) { bd = d; b = v; } } if (!b) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 16 || l > 60) continue; for (let s = 5.6; s < l - 5.6; s += 1.9) mark(a[0] + (dx * s) / l, a[1] + (dy * s) / l, dx / l, dy / l, 0.62, 0.12, PAINT.white, 0.25 + 0.5 * hash(n.id, s * 10, 62)); } }
    const corner = (th, w, s) => toKerb(n.x + Math.cos(th) * s - Math.sin(th) * w, n.y + Math.sin(th) * s + Math.cos(th) * w, 0.75, 6);
    if (sv && !n.signal) { for (const o of n.out) o.quiet = true; } const names = []; for (const o of n.out) if (o.e.name && !names.some((q) => q.name === o.e.name)) names.push({ name: o.e.name, th: o.th });
    for (const o of n.out) {
      const into = o.end === 1 || !o.e.one; if (!into) continue; const th = o.th + Math.PI; // driving direction towards the junction
      if (n.signal) {
        const far = Math.max(4, ...n.out.filter((q) => q.group !== o.group).map((q) => q.e.w / 2)), p = corner(th, -(o.e.w / 2 + 0.8), far + 1.2); if (p) put('signals', p[0], p[1], o.th, o.group, n.id, o.e.w > 12 ? 1 : 0);
        if (o.e.one && o.e.w > 9) { const q = corner(th, o.e.w / 2 + 0.8, far + 1.2); if (q) put('signals', q[0], q[1], o.th, o.group, n.id, 2); }
      } else if (!sv && (o.group === 1 || o.e.rank <= 1)) { const p = corner(o.th, o.end === 1 ? o.e.w / 2 + 0.7 : -(o.e.w / 2 + 0.7), (o.set || 5) + 3); if (p && o.group === 1) put('stops', p[0], p[1], o.th, 0); }
    }
    if (!sv && names.length > 1) for (const k of [0, 1]) { const o = n.out.find((q) => q.group === 0), w = o.e.w / 2 + 0.7, p = corner(o.th + (k ? Math.PI : 0), w, 5.5 + (n.out.find((q) => q.group === 1)?.e.w || 9) / 2); if (p) { const b = bin(p[0], p[1]); if (b) b.signs.push(p[0], p[1], names[0].th, names[1].th, names[0].name, names[1].name); } }
  }
  // benches and lamps along the walks of the parks, clear of trees and poles
  const full = new Map(), slot = (x, y) => Math.floor(x / 8) * 512 + Math.floor(y / 8); for (const q of sv ? [...sv.trees, ...sv.poles, ...sv.points] : []) { const k = slot(q.x, q.y), l = full.get(k); if (l) l.push(q.x, q.y); else full.set(k, [q.x, q.y]); }
  furnish(t, { at, path: sampler(F.path), green, plaza: sampler(F.plaza), wet: sampler(F.wet), solid, taken(x, y, r) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = full.get(slot(x + a * 2, y + b * 2)); if (l) for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - x) < r && Math.abs(l[i + 1] - y) < r) return true; } return false; } }, put);
  return bins;
}

let lampCache = null; function lampsOf(sv) { if (lampCache?.sv !== sv) { const L = sv.poles.filter((p) => p.on === 2); lampCache = { sv, f: (x, y, r) => L.some((p) => Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) }; } return lampCache.f; }
/** Things that stand where the city's lists say, moved to where they belong at the kerb. */
function items(sv, put, toKerb, bin, wet, at) {
  const K = { [PT.meter]: ['meters', 0.5, 5], [PT.rack]: ['racks', 0.65, 6], [PT.basket]: ['bins', 0.75, 15], [PT.link]: ['kiosks', 1.1, 6], [PT.newsstand]: ['stands', 1.7, 9], [PT.shelter]: ['shelters', 1.3, 8], [PT.bench]: ['benches', 0.95, 6], [PT.alarm]: ['alarms', 0.6, 9] };
  wet.forEach((p, i) => put('hydrants', p[0], p[1], p[2], hash(i, Math.round(p[0]), 2)));
  for (const q of sv.points) { if (q.kind === PT.basin) { const p = toKerb(q.x, q.y, -0.3, 5); if (p) put('drains', p[0], p[1], p[2], 0); continue; } const k = K[q.kind]; if (!k) continue; if (q.kind === PT.rack && q.e === 2) { const g = [0, 0]; if (at(q.x, q.y, g) < -0.6) put('racks', q.x, q.y, Math.atan2(-g[1], -g[0]), 2); continue; } const p = toKerb(q.x, q.y, k[1], k[2]); if (p) put(k[0], p[0], p[1], p[2], q.e); }
  for (const p of sv.poles) { const b = bin(p.x, p.y); if (!b) continue; b.poles.push(p); if (p.on === 2) { const g = [0, 0]; at(p.x, p.y, g); put('lamps', p.x, p.y, Math.atan2(-g[1], -g[0]), 1); } } for (const q of sv.trees) put('trees', q.x, q.y, q.kind, q.dbh); for (const q of sv.sheds) { const b = bin((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); if (b) b.sheds.push(...q); }
}

// ------------------------------------------------------------------ chunk geometry
const wetChunk = (F, cx, cy) => { if (F.hasWater) for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) if (F.wet[(cy * GN + j) * TN + cx * GN + i] > 0) return true; return false; };
const shoreOf = (F, cx, cy) => (F.decks?.[cy * CH + cx] ? null : wetCells(F.wet, F.road, TN, cx * GN, cy * GN, GN));
/** Is the ground of this block made from the city's outlines (or out of the grid)? */
export const surveyed = (F, cx, cy) => !!F.geo && !F.old[cy * CH + cx] && (!wetChunk(F, cx, cy) || !!shoreOf(F, cx, cy));
/** A piece of kerb belongs to the block in which its middle lies, and with it it is left out of the picture when the block is behind the eye. So a long piece ends at every border: else 25 m of kerb vanished while one turned the head, and a block that makes kerbs of its own out of the grid lacked the part of its neighbour's. */
function ownKerbs(F) {
  if (F.cutKerbs) return; F.cutKerbs = true;
  F.geo.kerbs = F.geo.kerbs.map((run) => { const o = [run[0]]; for (let i = 1; i < run.length; i++) { const a = run[i - 1], b = run[i], cut = []; for (const q of [0, 1]) { const d = b[q] - a[q]; for (let k = Math.ceil(Math.min(a[q], b[q]) / CS); d && k * CS < Math.max(a[q], b[q]); k++) { const f = (k * CS - a[q]) / d; if (f > 1e-6 && f < 1 - 1e-6) cut.push(f); } }
    for (const f of cut.sort((p, q) => p - q)) o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); o.push(b); } if (run.closed) o.closed = true; return o; });
}
/** Ground mesh of chunk (cx, cy) inside the tile: road plane, raised walkway, granite kerbs, quay walls, rocks. Positions relative to the chunk's south-west corner. */
export function chunkMesh(F, cx, cy) {
  const m = plainMesh(F, cx, cy); if (!F.rocks?.length) return m; const road = sampler(F.road), path = sampler(F.path), tar = sampler(F.tar), hard = sampler(F.plaza), up = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const r = rockMesh(F.rocks, cx * CS, cy * CS, CS, F.x0, F.y0, (x, y) => up(0.8, 3, road(x, y)) * up(0.15, 1.8, path(x, y)) * up(0.4, 2, tar(x, y)) * (1 - up(0.2, 0.6, hard(x, y))), KERB); if (!r) return m; // schist outcrops: kind 9
  const n = m.pos.length / 3, k = r.pos.length / 3, join = (T, a, b) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  m.pos = join(Float32Array, m.pos, r.pos); m.nor = join(Int8Array, m.nor, r.nor); m.kind = join(Uint8Array, m.kind, new Uint8Array(k).fill(9)); m.loc = join(Float32Array, m.loc, new Float32Array(k * 2)); m.idx = join(n + k < 65536 ? Uint16Array : Uint32Array, m.idx, r.idx.map((v) => v + n)); return m;
}
function plainMesh(F, cx, cy) {
  let real = null, cells = null; if (F.geo) ownKerbs(F); if (surveyed(F, cx, cy)) { real = chunkGround(F.geo, (F.plain ||= { ...F.sv, polys: F.sv.polys.filter((g) => g.kind !== POLY.paint) }), cx, cy, KERB); /* painted islands are paint: ground/islands.js */ if (!wetChunk(F, cx, cy)) return real; cells = shoreOf(F, cx, cy); }
  const pos = [], nor = [], kind = [], idx = [], shore = [], I0 = cx * GN, J0 = cy * GN, V = (x, y, z, nx, ny, nz, k) => { pos.push(x, y, z); nor.push(nx * 127, ny * 127, nz * 127, 0); kind.push(k); return pos.length / 3 - 1; };
  const lvl = new Float32Array((GN + 1) * (GN + 1)), at = (i, j) => (J0 + j) * TN + I0 + i; let water = false;
  if (F.hasWater) for (let j = 0; j <= GN && !water; j++) for (let i = 0; i <= GN; i++) if (F.wet[at(i, j)] > 0) { water = true; break; }
  const fill = (z, k, onEdge, only = null) => { // marching squares over lvl > 0
    const W = GN + 1, P = new Float64Array(16);
    for (let j = 0; j < GN; j++) {
      let run = -1; const flush = (i) => { if (run < 0) return; const a = V(run * H, j * H, z, 0, 0, 1, k); V(i * H, j * H, z, 0, 0, 1, k); V(i * H, (j + 1) * H, z, 0, 0, 1, k); V(run * H, (j + 1) * H, z, 0, 0, 1, k); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); run = -1; };
      for (let i = 0; i < GN; i++) {
        const a = lvl[j * W + i], b = lvl[j * W + i + 1], c = lvl[(j + 1) * W + i + 1], d = lvl[(j + 1) * W + i], m = only && !only[j * GN + i] ? 0 : (a > 0) + (b > 0) + (c > 0) + (d > 0);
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
    const mx = (ax + bx) / 2, my = (ay + by) / 2, ci = clamp(Math.floor(mx / H), 0, GN - 1), cj = clamp(Math.floor(my / H), 0, GN - 1), top = (A) => Math.max(A[at(ci, cj)], A[at(ci + 1, cj)], A[at(ci, cj + 1)], A[at(ci + 1, cj + 1)]), edge = water && top(F.wet) > 0.4 && F.road[at(clamp(Math.round(mx / H), 0, GN), clamp(Math.round(my / H), 0, GN))] > 1.4;
    if (edge) { const lake = F.lake && top(F.lake) > 0.02; shore.push(ax, ay, bx, by, lake ? 1 : 0);
      if (lake) { grad(F.wet, ax, ay, g0); grad(F.wet, bx, by, g1); const o = 0.9, a = V(ax, ay, KERB, 0, 0, 1, 2); V(ax + g0[0] * o, ay + g0[1] * o, POND - 0.35, 0, 0, 1, 2); V(bx + g1[0] * o, by + g1[1] * o, POND - 0.35, 0, 0, 1, 2); V(bx, by, KERB, 0, 0, 1, 2); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); return; } // a pond has a bank of earth and grass
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l, a = V(ax, ay, WATERBED, nx, ny, 0, 3); V(bx, by, WATERBED, nx, ny, 0, 3); V(bx, by, KERB, nx, ny, 0, 3); V(ax, ay, KERB, nx, ny, 0, 3); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); return; }
    grad(F.road, ax, ay, g0); grad(F.road, bx, by, g1); const w = 0.17, z = KERB + 0.004, b = 0.02;
    const a = V(ax, ay, -0.02, -g0[0], -g0[1], 0.1, 1); V(bx, by, -0.02, -g1[0], -g1[1], 0.1, 1); V(bx + g1[0] * b, by + g1[1] * b, z - 0.015, -g1[0] * 0.8, -g1[1] * 0.8, 0.6, 1); V(ax + g0[0] * b, ay + g0[1] * b, z - 0.015, -g0[0] * 0.8, -g0[1] * 0.8, 0.6, 1); V(bx + g1[0] * (b + 0.02), by + g1[1] * (b + 0.02), z, 0, 0, 1, 1); V(ax + g0[0] * (b + 0.02), ay + g0[1] * (b + 0.02), z, 0, 0, 1, 1); V(bx + g1[0] * w, by + g1[1] * w, z, 0, 0, 1, 1); V(ax + g0[0] * w, ay + g0[1] * w, z, 0, 0, 1, 1);
    for (const q of [0, 2, 4]) { const [i, j, k, l] = q === 0 ? [0, 1, 2, 3] : q === 2 ? [3, 2, 4, 5] : [5, 4, 6, 7]; idx.push(a + i, a + j, a + k, a + i, a + k, a + l); }
  }, cells);
  let anyRoad = false; if (!real) for (let j = 0; j <= GN && !anyRoad; j += 2) for (let i = 0; i <= GN; i += 2) if (F.road[at(i, j)] < 1.5) { anyRoad = true; break; }
  if (anyRoad) { if (water) { for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) lvl[j * (GN + 1) + i] = 0.35 - F.road[at(i, j)]; fill(0, 0); } else { const n = 6, a = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) V((i / n) * CS, (j / n) * CS, 0, 0, 0, 1, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = a + j * (n + 1) + i; idx.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } } }
  let pond = null; if (water && F.lake) { // its water: up to one cell under the bank
    let any = false; for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { let v = -1; for (let a = -1; a <= 1 && v < 0; a++) for (let b = -1; b <= 1; b++) { const u = I0 + i + a, w = J0 + j + b; if (u >= 0 && w >= 0 && u < TN && w < TN && F.lake[w * TN + u] > 0.02) { v = 1; any = true; break; } } lvl[j * (GN + 1) + i] = v; }
    if (any) { const v0 = pos.length / 3, i0 = idx.length; fill(POND, 8); const ix = idx.splice(i0).map((v) => v - v0); pond = { pos: new Float32Array(pos.splice(v0 * 3)), idx: new Uint32Array(ix) }; nor.splice(v0 * 4); kind.splice(v0); }
  }
  const nv = pos.length / 3; if (real) return withShore(real, cells, GN, H, { pos, nor, kind, idx, water, shore, pond }); return { pos: new Float32Array(pos), nor: new Int8Array(nor), kind: new Uint8Array(kind), loc: new Float32Array(nv * 2), idx: nv < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), ramps: new Float32Array(0), water, shore, pond };
}
const F1 = new Float32Array(1), I1 = new Uint32Array(F1.buffer); export const half = (v) => { F1[0] = v; const b = I1[0], s = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | ((b >>> 13) & 1023); };
/** Textures of the chunk (97 x 97 points). tex, half floats: metres from the kerb, metres from a path, grass (+, up to 2 in the woods) or sand (-), plaza paving (+) or asphalt (-). side, bytes, three pictures one above the other: see stateMap(). */
export function chunkTexture(F, cx, cy) {
  const n = GN + 1, o = new Uint16Array(n * n * 4), sdf = new Int8Array(n * n), X = cx * CS, Y = cy * CS;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = (cy * GN + j) * TN + cx * GN + i, k = j * n + i, tar = Math.max(clamp(0.5 - F.tar[q] / 2.4, 0, 1), F.lot[q]);
    sdf[k] = clamp(Math.round(F.road[q] * 10), -127, 127); o[k * 4] = half(F.road[q]); o[k * 4 + 1] = half(F.path[q]); o[k * 4 + 2] = half(F.green[q] * (1 + F.wood[q]) * (1 - tar) - F.sand[q]); o[k * 4 + 3] = half(F.plaza[q] - tar);
  }
  const { map, own } = stateMap(F, X, Y, n, H); return { tex: o, sdf, side: map, own };
}
