// The surveyed street of one zoom-15 tile: reads streets.pmtiles (scripts/7_streets.py) and turns the kerb outlines into clean ground.
// Pure functions, run in the worker and in the tests. Everything in metres from the tile's south-west corner.
import earcut from 'earcut';
import { SIZE, CS } from './tile.js';

export const EDGE = 14, PT = { hydrant: 1, basin: 2, ramp: 3, meter: 4, rack: 5, basket: 6, link: 7, newsstand: 8, shelter: 9, bench: 10, alarm: 11 }, POLY = { road: 0, paint: 2, grate: 3, plaza: 4, exit: 5 };
const { abs, min, max, hypot, floor, ceil } = Math, U = SIZE / 32768;

export function readSurvey(d) {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  const nums = () => { const a = block(), o = []; let i = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); o.push(r >>> 0); } return o; }, place = () => { const a = nums(), o = new Float64Array(a.length); let v = 0; for (let i = 0; i < a.length; i++) { v += (a[i] >>> 1) ^ -(a[i] & 1); o[i] = v * U; } return o; };
  const [ver, nPoly, nWay, nPt, nTree, nPole] = nums(); if (ver !== 1) return null; const kinds = block(), rc = nums(), rl = nums(), X = place(), Y = place(), F = block(), polys = [];
  for (let i = 0, r = 0, k = 0; i < nPoly; i++) { const g = { kind: kinds[i], rings: [] }; for (let q = 0; q < rc[i]; q++) { const n = rl[r++], a = new Float64Array(n * 2), notch = new Uint8Array(n); for (let v = 0; v < n; v++, k++) { a[v * 2] = X[k]; a[v * 2 + 1] = Y[k]; notch[v] = (F[k >> 3] >> (k & 7)) & 1; } if (n > 2) g.rings.push({ p: a, notch }); else if (!q) { r += rc[i] - 1; for (let z = r - rc[i] + 1; z < r; z++) k += rl[z]; break; } } if (g.rings.length) polys.push(g); }
  const wx = place(), wy = place(), wa = block(), wl = block(), ln = block(), bk = block(), bu = block(), wr = block(), wd = block(), ww = block(), ways = []; for (let i = 0; i < nWay; i++) ways.push({ x: wx[i], y: wy[i], th: (wa[i] / 128) * Math.PI, half: wl[i] * 2, lanes: ln[i] >> 4, park: ln[i] & 15, bike: bk[i] & 3, bikeTwo: !!(bk[i] & 4), bikeLeft: !!(bk[i] & 8), bus: bu[i] & 3, busRed: !!(bu[i] & 4), rating: wr[i] / 25, way: wd[i], w: ww[i] / 10 });
  const pk = block(), px = place(), py = place(), pe = block(), points = []; for (let i = 0; i < nPt; i++) points.push({ kind: pk[i], x: px[i], y: py[i], e: pe[i] });
  const ts = block(), td = block(), tx = place(), ty = place(), trees = []; for (let i = 0; i < nTree; i++) trees.push({ x: tx[i], y: ty[i], kind: ts[i], dbh: td[i] });
  const ox = place(), oy = place(), os = block(), on = block(), pt = nums(), pa = block(), texts = new TextDecoder().decode(block()).split('\n'), poles = []; for (let i = 0, k = 0; i < nPole; i++) { const plates = []; for (let q = 0; q < on[i]; q++, k++) plates.push({ t: texts[pt[k]], a: (pa[k] / 128) * Math.PI }); poles.push({ x: ox[i], y: oy[i], on: os[i], plates }); }
  const sh = [place(), place(), place(), place()], sheds = []; for (let i = 0; i < sh[0].length; i++) sheds.push([sh[0][i], sh[1][i], sh[2][i], sh[3][i]]);
  return { polys, ways, points, trees, poles, sheds };
}

// ------------------------------------------------------------------ outlines
const rim = (v) => abs(v + EDGE) < 0.12 || abs(v - SIZE - EDGE) < 0.12, cutEdge = (ax, ay, bx, by) => (abs(ax - bx) < 0.12 && rim(ax)) || (abs(ay - by) < 0.12 && rim(ay)); // made by the tile's border, not a kerb
const area = (p) => { let s = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return s / 2; };
const within = (p, x, y) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const plain = (r) => { if (!r.notch.includes(1)) return r.p; const o = []; for (let i = 0; i < r.notch.length; i++) if (!r.notch[i]) o.push(r.p[i * 2], r.p[i * 2 + 1]); return Float64Array.from(o); };
const triangles = (outer, holes) => { const f = Array.from(outer), h = []; for (const q of holes) { h.push(f.length / 2); for (const v of q) f.push(v); } const t = earcut(f, h.length ? h : null), o = new Float32Array(t.length * 2); for (let i = 0; i < t.length; i++) { o[i * 2] = f[t[i] * 2]; o[i * 2 + 1] = f[t[i] * 2 + 1]; } return o; };

/** Kerbs, ramps and the triangles of roadway and blocks, once per tile. Kerb pieces: walking along them the road is on the right. */
export function outline(sv) {
  const roads = sv.polys.filter((g) => g.kind === POLY.road), road = [], land = [], kerbs = [], ramps = [], edges = []; if (!roads.length) return null;
  const big = EDGE + 3, root = { p: Float64Array.from([-big, -big, SIZE + big, -big, SIZE + big, SIZE + big, -big, SIZE + big]), holes: [], a: 1e12 }, blocks = [root]; for (const g of roads) for (const r of g.rings.slice(1)) blocks.push({ p: r.p, holes: [], a: abs(area(r.p)) }); blocks.sort((a, b) => a.a - b.a);
  for (const g of roads) { road.push(triangles(plain(g.rings[0]), g.rings.slice(1).map(plain))); const [x, y] = g.rings[0].p, own = g.rings.slice(1).map((r) => r.p); (blocks.find((b) => !own.includes(b.p) && (b === root || within(b.p, x, y))) || root).holes.push(g.rings[0].p); }
  for (const b of blocks) land.push(triangles(b.p, b.holes));
  const pads = new Map(); for (const q of sv.points) if (q.kind === PT.ramp) pads.set(`${Math.round(q.x)},${Math.round(q.y)}`, q); const pad = (x, y) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = pads.get(`${Math.round(x) + i},${Math.round(y) + j}`); if (q) return q.e & 1; } return 0; };
  for (const g of roads) g.rings.forEach((r, ri) => {
    const n = r.notch.length, out = (area(r.p) > 0) === (ri === 0); let run = []; const P = (i) => { const k = (((out ? i : -i) % n) + n) % n; return [r.p[k * 2], r.p[k * 2 + 1], r.notch[k]]; }; // counter-clockwise around the road: the road lies on the left
    const flush = () => { if (run.length > 1) kerbs.push(run); run = []; }; let s0 = 0; while (s0 < n && !P(s0)[2]) s0++; s0 = s0 >= n ? 0 : s0 + (P(s0 + 1)[2] ? 2 : 1); const whole = !r.notch.includes(1);
    for (let i = 0; i <= n; i++) {
      const a = P(s0 + i); if (a[2]) { const c = P(s0 + i + 1), A = P(s0 + i - 1), B = P(s0 + i + 2); flush(); if (c[2] && i < n) { ramps.push({ A, B, D: a, C: c, pad: pad((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) }); edges.push(A[0], A[1], B[0], B[1]); i++; } continue; }
      if (run.length) { const q = run[run.length - 1]; if (cutEdge(q[0], q[1], a[0], a[1])) flush(); else edges.push(q[0], q[1], a[0], a[1]); } if (i === n && !whole) break; run.push([a[0], a[1]]);
    }
    if (whole && run.length === n + 1) run.closed = true; flush();
  });
  return { road, land, kerbs, ramps, edges };
}

/** Signed distance to the kerb on the tile's grid (negative on the road), from the exact outlines. */
export function kerbField(o, sv, TN, H, band) {
  const f = new Float32Array(TN * TN).fill(band * band), e = o.edges;
  for (let k = 0; k < e.length; k += 4) {
    const ax = e[k], ay = e[k + 1], dx = e[k + 2] - ax, dy = e[k + 3] - ay, L2 = dx * dx + dy * dy || 1e-9, i0 = max(0, ceil((min(ax, ax + dx) - band) / H)), i1 = min(TN - 1, floor((max(ax, ax + dx) + band) / H)), j0 = max(0, ceil((min(ay, ay + dy) - band) / H)), j1 = min(TN - 1, floor((max(ay, ay + dy) + band) / H));
    for (let j = j0; j <= j1; j++) { const y = j * H - ay; let q = j * TN + i0; for (let i = i0; i <= i1; i++, q++) { const x = i * H - ax; let t = (x * dx + y * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - dx * t, ey = y - dy * t, d = ex * ex + ey * ey; if (d < f[q]) f[q] = d; } }
  }
  const xs = Array.from({ length: TN }, () => []); for (const g of sv.polys) if (g.kind === POLY.road) for (const r of g.rings) { const p = plain(r); for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const ya = p[j + 1] / H, yb = p[i + 1] / H; if (ya === yb) continue; for (let v = max(0, ceil(min(ya, yb))); v < TN && v < max(ya, yb); v++) xs[v].push((p[j] + ((p[i] - p[j]) * (v - ya)) / (yb - ya)) / H); } }
  for (let j = 0; j < TN; j++) { const x = xs[j].sort((a, b) => a - b); let k = 0; for (let i = 0; i < TN; i++) { while (k < x.length && x[k] <= i) k++; const q = j * TN + i; f[q] = Math.sqrt(f[q]) * (k & 1 ? -1 : 1); } }
  return f;
}

// ------------------------------------------------------------------ one chunk
export const KIND = { road: 0, kerb: 1, walk: 2, quay: 3, ramp: 4, pad: 5, grate: 6, hatch: 7 };
function clip(p, x0, y0, x1, y1) { // convex polygon against a rectangle
  let a = p; for (let s = 0; s < 4 && a.length; s++) { const k = s & 1, lim = [x0, y0, x1, y1][s], sg = s < 2 ? 1 : -1, o = []; for (let i = 0, n = a.length; i < n; i += 2) { const j = (i + 2) % n, d0 = (a[i + k] - lim) * sg, d1 = (a[j + k] - lim) * sg; if (d0 >= 0) o.push(a[i], a[i + 1]); if (d0 >= 0 !== d1 >= 0) { const t = d0 / (d0 - d1); o.push(a[i] + (a[j] - a[i]) * t, a[i + 1] + (a[j + 1] - a[i + 1]) * t); } } a = o; }
  return a;
}
/** Ground of the chunk (cx, cy): positions relative to its south-west corner, `loc` = metres along and across for kerbs, ramps and grates. */
export function chunkGround(o, sv, cx, cy, KERB) {
  const X0 = cx * CS, Y0 = cy * CS, X1 = X0 + CS, Y1 = Y0 + CS, pos = [], nor = [], kind = [], at = [], idx = [], here = (x, y) => x >= X0 && y >= Y0 && x < X1 && y < Y1, V = (x, y, z, nx, ny, nz, k, u = 0, v = 0) => { pos.push(x - X0, y - Y0, z); nor.push(nx * 127, ny * 127, nz * 127, 0); kind.push(k); at.push(u, v); return pos.length / 3 - 1; };
  const flat = (sets, z, k) => { const s = 0.01; for (const T of sets) for (let i = 0; i < T.length; i += 6) { const xa = min(T[i], T[i + 2], T[i + 4]), xb = max(T[i], T[i + 2], T[i + 4]), ya = min(T[i + 1], T[i + 3], T[i + 5]), yb = max(T[i + 1], T[i + 3], T[i + 5]); if (xb < X0 || xa > X1 || yb < Y0 || ya > Y1) continue; const c = clip([T[i], T[i + 1], T[i + 2], T[i + 3], T[i + 4], T[i + 5]], X0 - s, Y0 - s, X1 + s, Y1 + s); if (c.length < 6) continue; const a = V(c[0], c[1], z, 0, 0, 1, k); for (let q = 2; q < c.length; q += 2) V(c[q], c[q + 1], z, 0, 0, 1, k); const up = (c[2] - c[0]) * (c[5] - c[1]) - (c[3] - c[1]) * (c[4] - c[0]) > 0; for (let q = 1; q + 1 < c.length / 2; q++) if (up) idx.push(a, a + q, a + q + 1); else idx.push(a, a + q + 1, a + q); } };
  flat(o.road, 0, KIND.road); flat(o.land, KERB, KIND.walk);
  // kerb stones: face, rounded edge, top; [step back from the road, height, normal out, normal up]
  const prof = [[-0.012, -0.02, 1, 0.08], [0, KERB - 0.028, 1, 0.12], [0.009, KERB - 0.008, 0.72, 0.7], [0.03, KERB + 0.003, 0.1, 1], [0.155, KERB + 0.003, 0, 1]], np = prof.length;
  for (const run of o.kerbs) {
    const n = run.length, c = run.closed; let s = 0, last = -1, prev = null; for (let i = 0; i < n; i++) {
      const p = run[i], a = i ? run[i - 1] : c ? run[n - 2] : null, b = i < n - 1 ? run[i + 1] : c ? run[1] : null; let ux = 0, uy = 0, vx = 0, vy = 0; if (a) { const l = hypot(p[0] - a[0], p[1] - a[1]) || 1; ux = (p[0] - a[0]) / l; uy = (p[1] - a[1]) / l; if (i) s += l; } if (b) { const l = hypot(b[0] - p[0], b[1] - p[1]) || 1; vx = (b[0] - p[0]) / l; vy = (b[1] - p[1]) / l; } if (!a) { ux = vx; uy = vy; } if (!b) { vx = ux; vy = uy; }
      const sharp = ux * vx + uy * vy < 0.8, sides = sharp ? [[ux, uy], [vx, vy]] : [[ux + vx, uy + vy]]; let mx = uy + vy, my = -(ux + vx), ml = hypot(mx, my) || 1; const k = min(1.6, 1 / max(0.3, (mx * uy - my * ux) / ml)); mx /= ml; my /= ml; // into the pavement: right of the way
      sides.forEach(([tx, ty], q) => {
        const tl = hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl; // towards the road
        const e = pos.length / 3; for (const [st, z, no, nu] of prof) V(p[0] + mx * st * k, p[1] + my * st * k, z, nx * no, ny * no, nu, KIND.kerb, s, st + z); if (last >= 0 && q === 0 && prev && here((prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2)) for (let r = 0; r + 1 < np; r++) idx.push(last + r + 1, e + r, last + r, last + r + 1, e + r + 1, e + r); last = e; });
      prev = p;
    }
  }
  const R = []; for (const { A, B, C, D, pad } of o.ramps) { // A, B on the kerb line, D, C behind them
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, l = hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l, nx = uy, ny = -ux, f = (D[0] - A[0]) * ux + (D[1] - A[1]) * uy, dp = (D[0] - A[0]) * nx + (D[1] - A[1]) * ny, w = l - 2 * f, lo = 0.012, a = [A[0] + ux * f, A[1] + uy * f], b = [B[0] - ux * f, B[1] - uy * f]; if (hypot(mx - X0 - CS / 2, my - Y0 - CS / 2) < CS) R.push(mx, my, Math.atan2(ny, nx), w / 2, dp, f); if (!here(mx, my)) continue;
    const sl = (KERB - lo) / dp, ln = hypot(1, sl), q = V(a[0], a[1], lo, -nx * sl / ln, -ny * sl / ln, 1 / ln, KIND.ramp, 0, 0); V(b[0], b[1], lo, -nx * sl / ln, -ny * sl / ln, 1 / ln, KIND.ramp, w, 0); V(C[0], C[1], KERB, -nx * sl / ln, -ny * sl / ln, 1 / ln, KIND.ramp, w, dp); V(D[0], D[1], KERB, -nx * sl / ln, -ny * sl / ln, 1 / ln, KIND.ramp, 0, dp); idx.push(q + 1, q, q + 3, q + 1, q + 3, q + 2);
    for (const [P, i, I, g] of [[A, a, D, 1], [B, b, C, -1]]) { const h = (KERB - lo) / f, L = hypot(1, h), e = V(P[0], P[1], KERB, ux * h * g / L, uy * h * g / L, 1 / L, KIND.ramp, 0, 0); V(i[0], i[1], lo, ux * h * g / L, uy * h * g / L, 1 / L, KIND.ramp, f, 0); V(I[0], I[1], KERB, ux * h * g / L, uy * h * g / L, 1 / L, KIND.ramp, f, dp); if (g > 0) idx.push(e + 1, e, e + 2); else idx.push(e, e + 1, e + 2); const c = V(P[0], P[1], -0.02, -nx, -ny, 0, KIND.kerb, 0, 0); V(i[0], i[1], -0.02, -nx, -ny, 0, KIND.kerb, f, 0); V(i[0], i[1], lo, -nx, -ny, 0, KIND.kerb, f, 0.02); V(P[0], P[1], KERB, -nx, -ny, 0, KIND.kerb, 0, 0.17); if (g > 0) idx.push(c, c + 2, c + 1, c, c + 3, c + 2); else idx.push(c, c + 1, c + 2, c, c + 2, c + 3); }
    if (pad) { const z = (d) => lo + sl * d + 0.004, v0 = 0.12, v1 = 0.73, e = V(a[0] + nx * v0, a[1] + ny * v0, z(v0), 0, 0, 1, KIND.pad, 0, 0); V(b[0] + nx * v0, b[1] + ny * v0, z(v0), 0, 0, 1, KIND.pad, w, 0); V(b[0] + nx * v1, b[1] + ny * v1, z(v1), 0, 0, 1, KIND.pad, w, v1 - v0); V(a[0] + nx * v1, a[1] + ny * v1, z(v1), 0, 0, 1, KIND.pad, 0, v1 - v0); idx.push(e + 1, e, e + 3, e + 1, e + 3, e + 2); }
  }
  for (const g of sv.polys) if (g.kind === POLY.grate || g.kind === POLY.exit || g.kind === POLY.paint) {
    const p = g.rings[0].p, n = p.length / 2, paint = g.kind === POLY.paint; if (!paint && !here(p[0], p[1])) continue; let best = 0, ux = 1, uy = 0; for (let i = 0; i < n; i++) { const j = ((i + 1) % n) * 2, dx = p[j] - p[i * 2], dy = p[j + 1] - p[i * 2 + 1], l = hypot(dx, dy); if (l > best) { best = l; ux = dx / l; uy = dy / l; } }
    if (paint) { const s = pos.length / 3; flat([triangles(p, g.rings.slice(1).map((r) => r.p))], 0.005, KIND.hatch); for (let i = s; i < pos.length / 3; i++) { const x = pos[i * 3] + X0 - p[0], y = pos[i * 3 + 1] + Y0 - p[1]; at[i * 2] = x * ux + y * uy; at[i * 2 + 1] = -x * uy + y * ux; } continue; }
    const t = earcut(p, null), e = pos.length / 3; for (let i = 0; i < n; i++) { const x = p[i * 2] - p[0], y = p[i * 2 + 1] - p[1]; V(p[i * 2], p[i * 2 + 1], KERB + 0.005, 0, 0, 1, KIND.grate, x * ux + y * uy, -x * uy + y * ux); } const up = area(p) > 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], cr = (p[b * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]) - (p[b * 2 + 1] - p[a * 2 + 1]) * (p[c * 2] - p[a * 2]) > 0; if (cr) idx.push(e + a, e + b, e + c); else idx.push(e + a, e + c, e + b); } void up;
  }
  const nv = pos.length / 3; return { pos: new Float32Array(pos), nor: new Int8Array(nor), kind: new Uint8Array(kind), loc: new Float32Array(at), idx: nv < 65536 ? new Uint16Array(idx) : new Uint32Array(idx), ramps: new Float32Array(R), water: false };
}
