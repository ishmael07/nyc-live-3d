// What stands above the walls: roof surfaces, parapets, setbacks, sloped roofs, water tanks, stair houses, chimneys. Always drawn, near or far.
import earcut from 'earcut';
import { SLOT } from './parts.js';
import { FAR, parapetOf, levelOf, winOf } from './walls.js';
import { layout } from './grammar.js';
import { turner, inside } from './solids.js';
import { SMALL, slope, grow, ends, dormer, crest } from './cottage.js';
import { drum, crate, block, tank, tower, skylight, fan, aerials, deck, own } from './skin/rooftop.js';
const { max, min, abs, hypot, round, sin, cos, PI, sqrt } = Math;

/** Flat roof with holes. */
function cap(M, rings, z, row, slot = SLOT.roof) { const pts = [], flat = [], holes = []; rings.forEach((r, k) => { if (k) holes.push(flat.length / 2); for (let i = 0; i < r.length; i += 2) { flat.push(r[i], r[i + 1]); pts.push([r[i], r[i + 1], z]); } }); const t = earcut(flat, holes.length ? holes : null); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [pts[t[i]], pts[t[i + 1]], pts[t[i + 2]]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [t[i], t[i + 2]] = [t[i + 2], t[i]]; } if (t.length) M.poly(pts, slot, row, FAR.keep, t); }
/** Parapet along one side: its top and its inner face. The outer face is the wall itself. ha, hb = height of the neighbours' parapets */
function rim(M, a, b, z, p, row, slot, ha = 0, hb = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy); if (l < 0.3 || p < 0.06) return; const T = min(0.3, l * 0.3), nx = (-dy / l) * T, ny = (dx / l) * T, tx = (dx / l) * T, ty = (dy / l) * T, i0 = [a[0] + nx + tx, a[1] + ny + ty], i1 = [b[0] + nx - tx, b[1] + ny - ty], t = z + p; if (M.low) { if (z > 40) return; M.use(1); M.wall(b[0], b[1], a[0], a[1], z, t, slot, row, FAR.keep | FAR.blank, foot(z)); M.use(0); return; } // a phone gets a parapet as thin as paper
  M.use(2); M.poly([[a[0], a[1], t], [b[0], b[1], t], [i1[0], i1[1], t], [i0[0], i0[1], t]], SLOT.trim, row); M.wall(i1[0], i1[1], i0[0], i0[1], z, t, slot, row, FAR.keep | FAR.blank, foot(z)); M.use(1);
  if (ha < p - 0.02) M.wall(i0[0], i0[1], a[0], a[1], z + ha, t, slot, row, FAR.keep | FAR.blank); if (hb < p - 0.02) M.wall(b[0], b[1], i1[0], i1[1], z + hb, t, slot, row, FAR.keep | FAR.blank); M.use(0);
}
const foot = (z) => [max(0, round(z * 100)), 1, 0, 0]; // for blank walls that stand on a roof: where their foot is, so that the felt can run up on them
const local = (h, pts, T, ox, oy) => { const a = new Float64Array(pts.length); for (let i = 0; i < pts.length; i += 2) { const [x, y] = T(pts[i], pts[i + 1]); a[i] = x - ox; a[i + 1] = y - oy; } return a; };

/** The outline of an upper level without the corners that nobody sees: the lidar draws small steps where a wall runs straight. A corner goes if the triangle it makes with its neighbours is smaller than tol square metres; sides that stand on the front of the house stay there. */
export function thin(ring, tol) {
  const P = [], on = []; for (let i = 0; i < ring.on.length; i++) { P.push([ring.pts[i * 2], ring.pts[i * 2 + 1]]); on.push(ring.on[i]); }
  const size = (i) => { const n = P.length, a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n]; return on[(i + n - 1) % n] !== on[i] ? 1e9 : abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2 * (on[i] < 0 ? 1 : 40); };
  while (P.length > 4) { let k = -1, s = tol; for (let i = 0; i < P.length; i++) { const q = size(i); if (q < s) { s = q; k = i; } } if (k < 0) break; P.splice(k, 1); on.splice(k, 1); } return P.length === ring.on.length ? ring : { ...ring, pts: Float64Array.from(P.flat()), on };
}
export function roofs(M, h, ox, oy) {
  const { b, row, rings, A } = h, S = b.solid, T = S && turner(b), big = /SET|LIM|INT|GLS|PMO|PWT|WBA|NYB|PWA/.test(h.type), out = { top: h.top }, floor = [[h.H, rings]];
  cap(M, rings, h.H, row); // the main roof; whatever stands on it hides what it covers
  const byRing = rings.map((_, k) => h.walls.filter((w) => w.ring === k)); for (const ws of byRing) ws.forEach((w, i) => { const n = ws.length, p = parapetOf(h, w), q = (o) => parapetOf(h, o); for (const [a, c, z] of w.strips) if (z < h.H + 0.05) rim(M, [w.ax + w.tx * a, w.ay + w.ty * a], [w.ax + w.tx * c, w.ay + w.ty * c], h.H, p, row, SLOT.side, a > 0.01 ? 0 : q(ws[(i + n - 1) % n]), c < w.L - 0.01 ? 0 : q(ws[(i + 1) % n])); });
  if (S) {
    let below = h.lev[0]; const step = M.low ? 1.5 : 0.6; S.tiers.forEach((t, k) => { // setbacks: every level stands on the one below; a level that is hardly a step is left out, the next one then reaches down to where it stood
      const z0 = below, z1 = h.lev[k + 1]; if (z1 - z0 < step * (k + 1 < S.tiers.length ? 1 : 0.5)) return; below = z1; const p = min(1.6, t.parapet > 0.1 ? t.parapet : big ? 0.9 : 0.3); for (const whole of t.polys) { const poly = whole.map((r) => thin(r, M.low ? 1.6 : 0.3));
        const rs = poly.map((r) => local(h, r.pts, T, ox, oy)); if (abs(rs[0].length) < 6) continue; cap(M, rs, z1, row); floor.push([z1, rs]); rs.forEach((r, ri) => { const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [r[i * 2], r[i * 2 + 1]], c = [r[j * 2], r[j * 2 + 1]], L = hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue; const on = poly[ri].on[i] >= 0; rim(M, a, c, z1, on ? max(p, parapetOf(h, { kind: 3, top: z1 })) : p, row, SLOT.side, p, p);
          const put = (a, c, L) => { const small = z1 - z0 < 2.6 || L < 2.2, face = big && !small; if (small) { M.wall(a[0], a[1], c[0], c[1], z0, z1 + p, big ? SLOT.wall : SLOT.side, row, FAR.keep | FAR.blank); return; }
          const o = layout({ type: h.type, A, L, H: z1, z0, floors: h.st.n, ...h.st, seed: h.bin, own: 100 + k * 40 + i, shop: false, front: face ? 'street' : 'side', main: false, noCornice: true, zMax: 0 }); M.wall(a[0], a[1], c[0], c[1], z0, z1 + p, face ? (A.curtain ? SLOT.curtain : SLOT.front) : SLOT.side, row, FAR.keep | (face ? 0 : FAR.side) | 4 * FAR.ground, winOf(h, o, z1)); }; if (!on) { put(a, c, L); continue; }
          const w = h.link[poly[ri].on[i]]; if (!w) continue; const s = (q) => (q[0] - w.ax) * w.tx + (q[1] - w.ay) * w.ty, from = -s(a), over = s(c) - w.L, at = (v) => [a[0] + ((c[0] - a[0]) * v) / L, a[1] + ((c[1] - a[1]) * v) / L]; // farWalls draws this side only as far as the wall on the ground reaches: what goes on beyond it belongs to the level
          if (from > 0.5) put(a, at(min(L, from)), min(L, from)); if (over > 0.5) put(at(max(0, L - over)), c, min(L, over)); } }); } });
    const c = cos(S.ang), s = sin(S.ang), r = b.rings[0], foot = []; for (let i = 0; i < r.length; i += 2) { const dx = r[i] - r[0], dy = r[i + 1] - r[1]; foot.push([dx * c + dy * s, dy * c - dx * s]); }
    for (const w of S.wings) wing(M, h, w, foot, (x, y) => { const [p, q] = T(x, y); return [p - ox, q - oy]; });
    if (S.wings.length) for (const d of ends(h).dormers) dormer(M, h, d);
    // what lies under a place: the highest level below z, or the top of a box on it
    const under = (o, z) => { const [p, q] = T(o.x, o.y), x = p - ox, y = q - oy; let l = h.H; for (const [k, rs] of floor) if (k > l && k < z && inside(rs[0], x, y) && !rs.slice(1).some((g) => inside(g, x, y))) l = k; for (const g of S.objects) if (g.kind === 1 && g.top > l && g.top < z && abs(g.x - o.x) < g.w / 2 - 0.4 && abs(g.y - o.y) < g.d / 2 - 0.4) l = g.top; return l; };
    S.objects.forEach((o, i) => { const s = o.kind === 2 ? inward(h, T(o.x, o.y), [ox, oy], hypot(o.w, o.d) / 2) : NOWHERE; object(M, h, o, (x, y) => { const [p, q] = T(o.x + x, o.y + y); return [p - ox + s[0], q - oy + s[1]]; }, out, under, own(b.bin, i)); });
  } else plainRoof(M, h, out);
  if (h.b.look) { crest(M, h); out.top = max(out.top, h.top); }
  if (!h.flat && !S?.wings.length) { const main = h.walls.find((w) => w.main); if (main && !h.b.crown) aerials(M, h, main, parapetOf(h, main), floor.length > 1); if (floor.length < 2) deck(M, h, rings, S?.objects.map((o) => { const [p, q] = T(o.x, o.y); return [p - ox, q - oy, max(o.w, o.d) / 2]; }) || []); }
  return out;
}
/** The part of a polygon where a x + b y + c >= 0. */
const cut = (poly, a, b, c) => { const o = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], u = a * p[0] + b * p[1] + c, v = a * q[0] + b * q[1] + c; if (u >= -1e-6) o.push(p); if ((u > 1e-6 && v < -1e-6) || (u < -1e-6 && v > 1e-6)) { const t = u / (u - v); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
/** Sloped roof: the footprint, cut where the next slope takes over, and the wall under a gable. */
/** How high the end of a roof begins: where the wall below it stops short of the eaves, right there. The vault of the Kingsbridge Armory stood open under its gable. */
function footing(h, x, y, z) { for (const w of h.walls) { const s = (x - w.ax) * w.tx + (y - w.ay) * w.ty; if (abs((x - w.ax) * w.ty - (y - w.ay) * w.tx) < 0.5 && s > 0 && s < w.L) for (const [a, c, top] of w.strips) if (s >= a && s <= c && top < z) return top - 0.1; } return z; }
function wing(M, h, w, foot, P) {
  const [x0, y0, x1, y1] = w.box; if (!w.planes.length || x1 - x0 < 0.5 || y1 - y0 < 0.5) return; let yard = 0; if (h.rings.length > 1) for (let i = 0; i < 49; i++) { const g = P(x0 + ((x1 - x0) * ((i % 7) + 0.5)) / 7, y0 + ((y1 - y0) * ((i / 7 | 0) + 0.5)) / 7); if (h.rings.slice(1).some((q) => inside(q, g[0], g[1]))) yard++; } if (yard > 6) return;
  const base = cut(cut(cut(cut(foot, 1, 0, -x0), -1, 0, x1), 0, 1, -y0), 0, -1, y1), base0 = levelOf(h.lev, w.eave), E = min(w.eave, base0 + 1), at = (p, x, y) => p[0] * x + p[1] * y + p[2]; if (base.length < 3) return;
  // a cottage has eaves: its roof hangs over by a foot wherever no neighbour is in the way
  const hang = (SMALL.test(h.type) || h.yard) && max(...w.planes.map((p) => hypot(p[0], p[1]))) > 0.12 ? (h.yard ? 0.2 : 0.36) : 0; let wide = null; if (hang) { const f = foot.flat(); wide = grow(base, base.map((a, i) => { const b = base[(i + 1) % base.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * 0.4, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * 0.4]; if (inside(f, ...m)) return 0; const g = P(...m); return h.walls.some((q) => (q.kind === 1 || q.kind === 2) && abs((g[0] - q.ax) * q.ty - (g[1] - q.ay) * q.tx) < 0.6 && (g[0] - q.ax) * q.tx + (g[1] - q.ay) * q.ty > 0 && (g[0] - q.ax) * q.tx + (g[1] - q.ay) * q.ty < q.L) ? 0.04 : hang; })); }
  const low = (p, m) => w.planes.some((q) => q !== p && abs(at(q, ...m) - at(p, ...m)) < 0.02);
  if (hang) w.planes.forEach((p) => { let poly = wide; for (const q of w.planes) if (q !== p && poly.length > 2) poly = cut(poly, q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (poly.length < 3 || poly.some(([x, y]) => !(at(p, x, y) < base0 + 14))) return; const g = hypot(p[0], p[1]); slope(M, h.row, poly, (x, y) => at(p, x, y) + 0.015, P, (a, b) => !low(p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), g); });
  w.planes.forEach((p, i) => {
    let poly = cut(base, p[0], p[1], p[2] - E); w.planes.forEach((q, j) => { if (j !== i && poly.length > 2) poly = cut(poly, q[0] - p[0], q[1] - p[1], q[2] - p[2]); }); if (poly.length < 3) return;
    const up = poly.map(([x, y]) => { const g = P(x, y); return [g[0], g[1], at(p, x, y)]; }); if (up.some((q) => !(q[2] < base0 + 14))) return; const t = earcut(poly.flat()); if (!t.length) return;
    for (let k = 0; k < t.length; k += 3) { const [a, b, c] = [poly[t[k]], poly[t[k + 1]], poly[t[k + 2]]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) [t[k], t[k + 2]] = [t[k + 2], t[k]]; } if (!hang) M.poly(up, SLOT.roof, h.row, 0, t);
    for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], u = up[k], v = up[(k + 1) % poly.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, z = at(p, mx, my); if (max(u[2], v[2]) < E + 0.05 || hypot(a[0] - b[0], a[1] - b[1]) < 0.05 || w.planes.some((q, j) => j !== i && abs(at(q, mx, my) - z) < 0.02)) continue; M.wall(u[0], u[1], v[0], v[1], footing(h, (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, min(E, base0) - 0.1), u[2], SLOT.wall, h.row, FAR.keep | FAR.blank, null, 0, 0, v[2]); }
  });
}
const ring12 = (P, r, n = 12) => Array.from({ length: n }, (_, k) => P(cos((k / n) * 2 * PI) * r, sin((k / n) * 2 * PI) * r));
const GLASSY = /TNL|TOL|LFT|ITL|NGQ|RWB|TAX|GRK|FED/;
const NOWHERE = [0, 0];
/** The survey sees a chimney only roughly: one that would stand in the wall of the street, and come out through its cornice, moves back until 60 cm are left behind it. Returns how far. */
export function inward(h, at, o, r) {
  const x = at[0] - o[0], y = at[1] - o[1]; for (const w of h.walls) { if (w.face !== 'street') continue; const nx = w.ty, ny = -w.tx, s = (x - w.ax) * w.tx + (y - w.ay) * w.ty, d = (x - w.ax) * nx + (y - w.ay) * ny; if (s < -r || s > w.L + r || d < -r - 0.6 || d > 2) continue; const k = -r - 0.6 - d; return [nx * k, ny * k]; } return NOWHERE;
}
/** One thing from the survey of the roof. The lidar tells place, size and height; what it is follows from those and from the house. id: a number of its own, 0..65535 */
function object(M, h, o, P, out, under, id) {
  const w = o.w / 2, d = o.d / 2; if (!(o.top > o.z0 + 0.3) || w < 0.15 || d < 0.15 || o.top > h.top + 16) return; const z0 = o.z0 - 0.2, tall = o.top - o.z0, A = o.w * o.d, k = id / 65536; out.top = max(out.top, o.top);
  if (o.kind === 0) { out.top = max(out.top, tank(M, h.row, P, min(w, d), under(o, o.top - 2.4), o.top, id)); return; } // the record only knows its lid: it stands on whatever is below
  if (o.kind === 1) return bulkhead(M, h, P, w, d, z0, o.top, id); if (o.kind === 2 && A < 6.4 && h.H < 32) return chimney(M, h, P, w, d, z0, o.top);
  const small = A < (M.low ? 7 : 3.4) && tall < 2.5; if (small) M.use(1);
  if (o.kind === 2 && tall < 1.7 && A > 1.2 && A < 14 && GLASSY.test(h.type) && k < 0.5) skylight(M, h.row, P, w, d, z0, o.top, id);
  else if (o.kind === 2 && (tall > 2.1 || k > 0.72)) block(M, P, -w, w, -d, d, z0, o.top, SLOT.side, h.row, SLOT.trim, FAR.keep | FAR.blank);
  else if (A > 12 && tall > 1.9 && min(w, d) > 1.2) tower(M, h.row, P, w, d, z0, o.top, id);
  else if (small && tall < 1.5 && A < 2 && k < 0.45) fan(M, h.row, P, min(w, d), z0, o.top, id);
  else crate(M, P, -w, w, -d, d, z0, o.top, min(w, d) * 5 < max(w, d) ? 3 : 1, h.row, id);
  M.use(0);
}
function bulkhead(M, h, P, w, d, z0, z1, id = 0) { block(M, P, -w, w, -d, d, z0, z1, SLOT.side, h.row, SLOT.roof, FAR.keep | FAR.blank); if (z1 - z0 > 2) { M.use(1); if (id & 1 && w > 1 && d > 1.4) crate(M, P, w - 0.02, w + 0.16, -0.4, 0.4, z1 - 1.1, z1 - 0.4, 1, h.row, id); if (id % 3 === 0 && !M.low) drum(M, (x, y) => P(x + w * 0.4, y + d * 0.4), 6, 0.09, z1, 0.09, z1 + 0.9, SLOT.metal, h.row); const a = P(-0.5, -d - 0.02), b = P(0.5, -d - 0.02); M.wall(a[0], a[1], b[0], b[1], z0 + 0.2, z0 + 2.15, SLOT.door, h.row); M.use(0); } }
function chimney(M, h, P, w, d, z0, z1) { if (M.low) { M.use(1); M.box(P, -w, w, -d, d, z0, z1, SLOT.side, h.row, SLOT.trim, FAR.keep | FAR.blank | FAR.stack); return M.use(0); } if (w * d < 0.5 && z1 - z0 < 2.6) M.use(1); M.box(P, -w, w, -d, d, z0, z1 - 0.1, SLOT.side, h.row, SLOT.trim, FAR.keep | FAR.blank | FAR.stack); M.use(1); M.box(P, -w - 0.05, w + 0.05, -d - 0.05, d + 0.05, z1 - 0.1, z1, SLOT.trim, h.row); for (let x = -w + 0.22; x <= min(w - 0.1, -w + 2); x += 0.45) for (let k = 0, c = ring12((u, v) => P(x + u, v), 0.11, 6); k < 6; k++) M.wall(c[k][0], c[k][1], c[(k + 1) % 6][0], c[(k + 1) % 6][1], z1, z1 + 0.35, SLOT.trim, h.row); M.use(0); }
/** No survey of this roof: the usual things by the rules, on a spot that is surely inside: [{ kind (hut, box, tank, stack), P (from metres beside its middle to the tile), w, d (half its size), z0, top, id }]. The map from above asks here too (scripts/23_map_roofs.mjs): the same dice, the same things. */
export function usual(h) {
  const { type, H, R, rings, b } = h, L = [], main = h.walls.find((w) => w.main) || h.walls[0]; if (!main || h.area < 24) return L; const t = [main.tx, main.ty], r0 = rings[0], ok = (x, y, m) => [[-m, -m], [m, -m], [m, m], [-m, m]].every(([u, v]) => { const px = x + u * t[0] - v * t[1], py = y + u * t[1] + v * t[0]; return inside(r0, px, py) && !rings.slice(1).some((q) => inside(q, px, py)); });
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r0.length; i += 2) { x0 = min(x0, r0[i]); x1 = max(x1, r0[i]); y0 = min(y0, r0[i + 1]); y1 = max(y1, r0[i + 1]); } const used = [], spot = (m) => { for (let k = 0; k < 30; k++) { const x = x0 + (x1 - x0) * R(), y = y0 + (y1 - y0) * R(); if (ok(x, y, m + 0.5) && !used.some((u) => hypot(u[0] - x, u[1] - y) < u[2] + m * 1.5)) { used.push([x, y, m * 1.5]); return (u, v) => [x + u * t[0] - v * t[1], y + u * t[1] + v * t[0]]; } } return null; }, put = (kind, P, w, d, up, id = 0) => L.push({ kind, P, w, d, z0: H, top: H + up, id });
  if (h.flat) return L; if (/GAR|TAX|FRM/.test(type)) { if (h.area > 120) for (let i = 0; i < min(5, h.area / 160); i++) { const P = spot(1); if (P) put('box', P, 0.9, 0.7, 1.1, own(b.bin, 80 + i)); } return L; }
  const n = h.st.n; if (n >= 4) { const P = spot(1.6); if (P) put('hut', P, 1.3, 1.9, 2.7); } if (n >= 6 && n < 45 && R() < 0.75 && h.area > 160) { const P = spot(2.2); if (P) { const l = 2.5 + R() * 3; put('tank', P, 1.95, 1.95, l + 4.2, own(b.bin, 60)); } }
  if (/FED|GRK|ITL|NGQ|TOL|RWB|TNL/.test(type)) for (let i = 0; i < 2; i++) { const P = spot(0.7); if (P) put('stack', P, 0.55, 0.3, 1.3 + R() * 0.5); } if (h.area > 200) for (let i = 0, k = min(9, h.area / 130); i < k; i++) { const s = 0.5 + R() * 0.9, P = spot(s); if (P) put('box', P, s, s * 0.7, 0.6 + s, own(b.bin, 70 + i)); } return L;
}
function plainRoof(M, h, out) {
  for (const { kind, P, w, d, z0, top, id } of usual(h)) if (kind === 'hut') { bulkhead(M, h, P, w, d, z0, top); out.top = max(out.top, top); } else if (kind === 'tank') out.top = max(out.top, tank(M, h.row, P, w, z0, top, id)); else if (kind === 'stack') chimney(M, h, P, w, d, z0, top); else crate(M, P, -w, w, -d, d, z0, top, 1, h.row, id);
}
