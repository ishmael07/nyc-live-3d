// The ground as people need it, many times in every frame: how far the kerb is, what stands in the way, where a path or a square is.
// One record per square of the map, found by number; walls and posts are sorted into cells of four metres. Nothing here makes garbage once a square is known.
import * as THREE from 'three';
import { CS, chunkOrigin, tileAt } from '../tile.js';
import { GN, H } from '../build.js';
import { lost, cutVersion } from '../gfx/cut.js';
import { hills } from '../../height.js';

const [X0, Y0] = chunkOrigin(0, 0), C = 29, CELL = CS / C, FAT = 0.62, n1 = GN + 1, half = THREE.DataUtils.fromHalfFloat, key = (i, j) => (i & 1023) * 1024 + (j & 1023);
export function createGround(streets) {
  const map = new Map(), add = (c) => { api.version++; map.set(key(c.i, c.j), dress({ c, ox: c.ox, oy: c.oy, src: null, solid: c.solid, more: null, walls: null, posts: -1, cut: -1, free: null, head: new Int32Array(C * C + 1), items: null, spots: null })); }; let last = null, told = 0, small = 0, marks = [];
  /** The great steps, columns and blocks before the famous houses (city/holds.js) stand in the way like walls. */
  const dress = (r) => { let S = r.c.solid, more = null, deep = false, thin = null; for (const b of marks) { const R = Math.hypot(b.l, b.w) / 2 + 1; if (b.x + R < r.ox || b.x - R > r.ox + CS || b.y + R < r.oy || b.y - R > r.oy + CS) continue; more ||= []; const c = Math.cos(b.h), s = Math.sin(b.h), l = b.l / 2, w = b.w / 2, P = [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]); P.forEach((p, i) => more.push(...p, ...P[(i + 1) & 3])); if (b.thin) { (thin ||= []).push(b); continue; } /* a stoop is walked round, the sidewalk goes on as it was */ if (!deep) { deep = true; S = new Uint8Array(S); } for (let j = Math.max(0, Math.floor((b.y - R - r.oy) / H)); j < Math.min(GN, (b.y + R - r.oy) / H); j++) for (let i = Math.max(0, Math.floor((b.x - R - r.ox) / H)); i < Math.min(GN, (b.x + R - r.ox) / H); i++) { const dx = r.ox + (i + 0.5) * H - b.x, dy = r.oy + (j + 0.5) * H - b.y; if (Math.abs(dx * c + dy * s) < l + 0.25 && Math.abs(dy * c - dx * s) < w + 0.25) S[j * GN + i] = 1; } } if (deep && r.solid && r.solid.length === S.length && S.every((v, i) => v === r.solid[i])) S = r.solid; if (S !== r.solid) r.free = r.spots = null; /* looked over again only where something has changed: that takes long */ if (more?.length !== r.more?.length || more?.some((v, i) => v !== r.more[i])) r.src = null; r.more = more; r.thin = thin && byCell(r, thin); r.solid = S; return r; };
  /** The stoops by the cells they reach into: a row of brownstones has hundreds, and everybody near by asks for them several times a second. */
  const byCell = (r, L) => { const o = []; for (const b of L) { const R = (b.l + b.w) / 2 + 0.3, i1 = cap(Math.floor((b.x + R - r.ox) / CELL)), j1 = cap(Math.floor((b.y + R - r.oy) / CELL)); for (let j = cap(Math.floor((b.y - R - r.oy) / CELL)); j <= j1; j++) for (let i = cap(Math.floor((b.x - R - r.ox) / CELL)); i <= i1; i++) (o[j * C + i] ||= []).push(b); } return o; };
  streets.on.add.push(add); streets.on.drop.push((c) => { const k = key(c.i, c.j), r = map.get(k); if (r?.c !== c) return; map.delete(k); if (last === r) last = null; api.version++; });
  const find = (x, y) => { if (last && x >= last.ox && y >= last.oy && x < last.ox + CS && y < last.oy + CS) return last; const r = map.get(key(Math.floor((x - X0) / CS), Math.floor((y - Y0) / CS))); if (!r || x < r.ox - 1 || x > r.ox + CS + 1 || y < r.oy - 1 || y > r.oy + CS + 1) return null; return (last = r); };
  const cap = (v) => (v < 0 ? 0 : v >= C ? C - 1 : v);
  /** Walls and posts of a square into cells: first how many, then which. Again whenever houses were folded away or a cart was put up. */
  function sort(r) {
    r.src = r.c.allWalls || r.c.walls; let W = r.src; const P = r.c.posts || [], L = r.c.loose || []; if (r.more) { const n = W.length; W = new Float64Array(n + r.more.length); W.set(r.src); W.set(r.more, n); } r.walls = W; r.cut = cutVersion; r.posts = P.length; const skip = new Uint8Array(W.length / 4 + 1); for (let k = 0; k < L.length; k += 5) if (L[k + 4] && lost(L[k + 2], L[k + 3])) skip.fill(1, L[k] / 4, L[k + 1] / 4); // houses with a new shape keep their old outline here, kiosks that are gone do not
    const n = r.head.fill(0), put = (k, x0, y0, x1, y1, pass) => { const a = cap(Math.floor((x0 - FAT - r.ox) / CELL)), b = cap(Math.floor((x1 + FAT - r.ox) / CELL)), c = cap(Math.floor((y0 - FAT - r.oy) / CELL)), d = cap(Math.floor((y1 + FAT - r.oy) / CELL)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = j * C + i; if (pass) r.items[--n[q]] = k; else n[q]++; } };
    const all = (pass) => { for (let k = 0; k < W.length; k += 4) if (!skip[k / 4]) put(k, Math.min(W[k], W[k + 2]), Math.min(W[k + 1], W[k + 3]), Math.max(W[k], W[k + 2]), Math.max(W[k + 1], W[k + 3]), pass); for (let k = 0; k < P.length; k += 3) put(-k - 1, P[k] - P[k + 2], P[k + 1] - P[k + 2], P[k] + P[k + 2], P[k + 1] + P[k + 2], pass); };
    all(false); let s = 0; for (let q = 0; q <= C * C; q++) { s += n[q]; n[q] = s; } r.items = new Int32Array(s); all(true); // counted down to the start of each cell
  }
  const cell = (r, x, y) => { if (r.src !== (r.c.allWalls || r.c.walls) || r.cut !== cutVersion || r.posts !== (r.c.posts?.length || 0)) sort(r); return cap(Math.floor((y - r.oy) / CELL)) * C + cap(Math.floor((x - r.ox) / CELL)); };
  /** One value of the map of a square, at the nearest point: 1 metres to the edge of a path (below 0: on it), 2 grass (+) or sand (-), 3 paving (+) or asphalt (-). */
  const value = (r, x, y, ch) => { const i = Math.round((x - r.ox) / H), j = Math.round((y - r.oy) / H); return half(r.c.map.image.data[((j < 0 ? 0 : j > GN ? GN : j) * n1 + (i < 0 ? 0 : i > GN ? GN : i)) * 4 + ch]); };
  const lean = [0, 0], BANK = 0.5; // the steepest sidewalk of the city rises by three in ten
  const aloft = (x, y) => (streets.levels?.top?.(x, y) || 0) > 0.05; // on a deck or on steps: how the ground lies under them is all the same
  const api = {
    version: 0, find, value,
    /** On the hills: ground so steep that nobody walks there, the bank beside a ramp or a cut that the map calls a sidewalk. */
    bank(x, y) { if (!hills.on) return false; hills.grade(x, y, lean); return lean[0] * lean[0] + lean[1] * lean[1] > BANK * BANK && !aloft(x, y); },
    /** Does the way from x, y to u, v lead over the edge of a retaining wall, up or down? The ground is level on both sides of it, so that bank() does not tell. */
    brink(x, y, u, v) { if (!hills.on) return false; const l = Math.sqrt((u - x) ** 2 + (v - y) ** 2), n = Math.max(1, Math.ceil(l / 0.5)); let h = hills.land(x, y); for (let i = 1; i <= n; i++) { const a = x + ((u - x) * i) / n, b = y + ((v - y) * i) / n, z = hills.land(a, b); if (Math.abs(z - h) > 0.3 + l / n && !aloft(a, b)) return true; h = z; } return false; },
    /** No step from x, y to u, v: a bank or the edge of a wall. */
    steep: (x, y, u, v) => api.bank(u, v) || api.brink(x, y, u, v),
    /** Have such steps come or gone with their houses since the last time? */
    mind() { const F = streets.holds; if (!F || (F.version === told && F.small === small)) return false; const big = F.version !== told; told = F.version; small = F.small; marks = F.list(); if (F.boxes) marks.push(...F.boxes()); for (const r of map.values()) dress(r); if (big) api.version++; return big; },
    /** In a stoop or a front yard? Nobody begins there: he would not get out. */
    within(x, y, m = 0.3) { const r = find(x, y); const T = r?.thin?.[cap(Math.floor((y - r.oy) / CELL)) * C + cap(Math.floor((x - r.ox) / CELL))]; if (T) for (const b of T) { const dx = x - b.x, dy = y - b.y, R = (b.l + b.w) / 2 + m; if (dx > R || dx < -R || dy > R || dy < -R) continue; const c = Math.cos(b.h), s = Math.sin(b.h); if (Math.abs(dx * c + dy * s) < b.l / 2 + m && Math.abs(dy * c - dx * s) < b.w / 2 + m) return true; } return false; },
    /** Metres from the kerb, positive on the sidewalk; g gets the way up. Unknown ground counts as sidewalk. */
    kerb(x, y, g) {
      const r = find(x, y); if (!r) { if (g) g[0] = g[1] = 0; return 3; } let u = (x - r.ox) / H, v = (y - r.oy) / H; u = u < 0 ? 0 : u > GN - 0.001 ? GN - 0.001 : u; v = v < 0 ? 0 : v > GN - 0.001 ? GN - 0.001 : v; const i = u | 0, j = v | 0, f = u - i, k = v - j, S = r.c.sdf, q = j * n1 + i, a = S[q] / 10, b = S[q + 1] / 10, d = S[q + n1] / 10, e = S[q + n1 + 1] / 10;
      if (g) { g[0] = ((b - a) * (1 - k) + (e - d) * k) / H; g[1] = ((d - a) * (1 - f) + (e - b) * f) / H; } return (a * (1 - f) + b * f) * (1 - k) + (d * (1 - f) + e * f) * k;
    },
    blocked(x, y) { const r = find(x, y); if (!r) return false; const i = ((x - r.ox) / H) | 0, j = ((y - r.oy) / H) | 0; return r.solid[(j < 0 ? 0 : j >= GN ? GN - 1 : j) * GN + (i < 0 ? 0 : i >= GN ? GN - 1 : i)] > 0; },
    /** Over open water? Paths of the map run out past the bank here and there. The small bridges in the parks count as land. */
    sea(x, y, room = 0.6) { const r = find(x, y); return !!r?.c.brim && !!streets.dry && streets.dry(x, y) < room; },
    /** What one walks on away from the streets: 1 a path, 2 a square, 3 a drive in a park, 0 none of them. */
    kind(x, y) { const r = find(x, y); if (!r || api.blocked(x, y) || api.sea(x, y)) return 0; const a = value(r, x, y, 3); if (a > 0.5) return 2; if (value(r, x, y, 1) < 0.1) return 1; return a < -0.5 ? 3 : 0; },
    /** Pushes a circle out of walls and posts; p is changed in place. True when something was touched. */
    push(p, rad) {
      const r = find(p[0], p[1]); if (!r) return false; const q = cell(r, p[0], p[1]), W = r.walls, P = r.c.posts; let hit = false;
      for (let it = 0; it < 2; it++) { let moved = false; for (let n = r.head[q], end = r.head[q + 1]; n < end; n++) { const k = r.items[n];
        if (k < 0) { const o = -k - 1, dx = p[0] - P[o], dy = p[1] - P[o + 1], R = P[o + 2] + rad, d2 = dx * dx + dy * dy; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2), f = (R - d) / d; p[0] += dx * f; p[1] += dy * f; moved = true; } }
        else { const ax = W[k], ay = W[k + 1], dx = W[k + 2] - ax, dy = W[k + 3] - ay; let t = ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = p[0] - ax - dx * t, ey = p[1] - ay - dy * t, d2 = ex * ex + ey * ey; if (d2 < rad * rad && d2 > 1e-6) { const d = Math.sqrt(d2), f = (rad - d) / d; p[0] += ex * f; p[1] += ey * f; moved = true; } } }
        if (!moved) break; hit = true; }
      return hit;
    },
    /** Does the step from x, y to p lead through a wall? Whoever goes fast or is asked only now and then could be on the other side of it before push() feels it. */
    through(x, y, p) {
      const r = find(p[0], p[1]); if (!r) return false; const q = cell(r, p[0], p[1]), W = r.walls, ux = p[0] - x, uy = p[1] - y; for (let n = r.head[q], end = r.head[q + 1]; n < end; n++) { const k = r.items[n]; if (k < 0) continue; const ax = W[k] - x, ay = W[k + 1] - y, dx = W[k + 2] - W[k], dy = W[k + 3] - W[k + 1], D = ux * dy - uy * dx; if (D === 0) continue; const t = (ax * dy - ay * dx) / D, s = (ax * uy - ay * ux) / D; if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return true; } return false;
    },
    /** The next post in the way within `reach` metres: how far aside one has to step to pass it (left positive), 0 when the way is free. c, s: direction. */
    post(x, y, c, s, reach = 2) {
      const r = find(x + c, y + s); if (!r) return 0; const q = cell(r, x + c, y + s), P = r.c.posts; let best = reach, out = 0;
      for (let n = r.head[q], end = r.head[q + 1]; n < end; n++) { const k = r.items[n]; if (k >= 0) continue; const o = -k - 1, dx = P[o] - x, dy = P[o + 1] - y, f = dx * c + dy * s; if (f < 0 || f > best) continue; const l = -dx * s + dy * c, w = P[o + 2] + 0.34 - Math.abs(l); if (w > 0) { best = f; out = l > 0 ? -w : w; } } return out;
    },
    /** Streets without cars, as at the Stock Exchange or Stone Street: paved ground with no street of the map's network next to it. One mark per point of the grid, 1 where people may walk from wall to wall; null while the network is still loading. */
    calm(r) {
      if (r.free) return r.free; const E = []; for (let a = 0; a < 4; a++) { const g = streets.tiles?.get(tileAt(r.ox + (a & 1) * CS, r.oy + (a >> 1) * CS).join('/')); if (!g) return null; if (!E.includes(g)) E.push(g); }
      const D = r.c.map.image.data, F = new Uint8Array(n1 * n1), near = new Uint8Array(n1 * n1), hard = (q) => half(D[q * 4 + 3]) > 0.5; let any = false;
      for (const g of E) for (const e of g.edges) { const w = e.w / 2 + 2.4, P = e.pts; for (let k = 0; k + 3 < P.length; k += 2) { const ax = P[k] - r.ox, ay = P[k + 1] - r.oy, dx = P[k + 2] - P[k], dy = P[k + 3] - P[k + 1]; if (Math.max(ax, ax + dx) < -w || Math.min(ax, ax + dx) > CS + w || Math.max(ay, ay + dy) < -w || Math.min(ay, ay + dy) > CS + w) continue; const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / H)), R = Math.ceil(w / H); for (let m = 0; m <= n; m++) { const x = (ax + (dx * m) / n) / H, y = (ay + (dy * m) / n) / H, i0 = Math.max(0, Math.ceil(x - R)), i1 = Math.min(GN, Math.floor(x + R)); for (let j = Math.max(0, Math.ceil(y - R)); j <= Math.min(GN, Math.floor(y + R)); j++) for (let i = i0; i <= i1; i++) if ((i - x) ** 2 + (j - y) ** 2 < (w / H) ** 2) near[j * n1 + i] = 1; } } }
      const wall = (i, j) => r.solid[Math.min(GN - 1, j) * GN + Math.min(GN - 1, i)] > 0; for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const q = j * n1 + i; if (hard(q) && !near[q] && !wall(i, j)) { F[q] = 1; any = true; } }
      if (any) for (let k = 2; k < 8; k++) for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { const q = j * n1 + i; if (F[q] || near[q] || wall(i, j) || half(D[q * 4 + 2]) > 0.4) continue; const m = k - 1; if ((i && F[q - 1] === m) || (i < GN && F[q + 1] === m) || (j && F[q - n1] === m) || (j < GN && F[q + n1] === m)) F[q] = k; } // from the paving out to the houses, over what is left of the old kerbs
      for (let q = 0; q < F.length; q++) if (F[q]) F[q] = 1; return (r.free = F);
    },
    /** Is this a street without cars? */
    lane(x, y) { const r = find(x, y); if (!r?.free) return false; const i = Math.round((x - r.ox) / H), j = Math.round((y - r.oy) / H); return i >= 0 && j >= 0 && i <= GN && j <= GN && r.free[j * n1 + i] > 0; },
    /** The places in a square of the map where people stroll away from the streets, 3.6 m apart: path[], open[] as x, y pairs; park when much of it is green. */
    spots(r) {
      if (r.spots) return r.spots; const free = api.calm(r), path = [], open = []; let green = 0, all = 0; const D = r.c.map.image.data, S = r.c.sdf, F = (i, j, ch) => half(D[(j * n1 + i) * 4 + ch]), park = (i, j) => { let n = 0; for (const [a, b] of [[-9, 0], [9, 0], [0, -9], [0, 9]]) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p <= GN && q <= GN && F(p, q, 2) > 0.5) n++; } return n > 1; };
      for (let j = 1; j < GN; j += 3) for (let i = 1; i < GN; i += 3) { all++; if (F(i, j, 2) > 0.5) green++; const k = S[j * n1 + i] / 10; if (free?.[j * n1 + i] && !r.solid[Math.min(GN - 1, j) * GN + Math.min(GN - 1, i)] && free[j * n1 + i - 1] && free[j * n1 + i + 1] && free[(j - 1) * n1 + i] && free[(j + 1) * n1 + i]) { open.push(r.ox + i * H, r.oy + j * H); continue; } if (k < 1 || r.solid[Math.min(GN - 1, j) * GN + Math.min(GN - 1, i)] || r.c.wet?.[j * GN + i]) continue; const a = F(i, j, 3), x = r.ox + i * H, y = r.oy + j * H; if (a > 0.5) open.push(x, y); else if (k > 7 && (F(i, j, 1) < 0.1 || (a < -0.5 && park(i, j)))) path.push(x, y); }
      const o = { path, open, park: green > all * 0.22 }; if (free) r.spots = o; return o;
    },
    *all() { yield* map.values(); },
  };
  for (const c of streets.chunks?.values?.() || []) if (c.ox) add(c); return api;
}
