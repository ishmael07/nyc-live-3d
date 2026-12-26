// Where somebody can be put down: the ground round a place as a grid, with everything drawn in that stops a walker. Only the part of it from which one can walk away counts,
// so nobody ends up inside a house, in a closed yard, between a fence and a wall or out on the water.
import { H, GN } from '../build.js';
import { CS } from '../tile.js'; import { cross } from '../icons/slice.js';

const { max } = Math, BODY = 0.33, PASS = [[0.3, 303], [0.6, 467]]; // a walker's radius, a little more than the collisions use (0.32); size and number of the cells: 45 m around the place, and 140 m when nothing is found
const SHUT = 0, ROAD = 1, EDGE = 2, WALK = 3, OPEN = 4, n1 = GN + 1; // what a cell is: closed, roadway, kerb, sidewalk, other open ground
const LOOK = [[45, true], [120, false]]; // m: walls that come up within the first may shut somebody in, those within the second are only remembered
const COST = { walk: [0, 24, 7, 0, 5], here: [0, 6, 2, 0, 0] }; // metres that one goes farther for something better

/** flights: the stairs down to the subway (ground/pits.js): nobody is put down on them. */
export function createOpen({ streets, solids, icons, flights = [] }) {
  let kind = null, part = null, room = null, queue = null, streetsHere = false, X = 0, Y = 0, C = 0.3, N = 303; const blocks = [], houses = [], models = [], close = [], marks = new WeakMap(), box = { n: 0, road: [], size: [], edge: [] };
  const cellX = (x) => Math.floor((x - X) / C), cellY = (y) => Math.floor((y - Y) / C);
  function disc(x, y, r) { const i0 = Math.max(0, cellX(x - r)), i1 = Math.min(N - 1, cellX(x + r)), j0 = Math.max(0, cellY(y - r)), j1 = Math.min(N - 1, cellY(y + r)), q = r * r; for (let j = j0; j <= j1; j++) { const dy = Y + (j + 0.5) * C - y; for (let i = i0; i <= i1; i++) { const dx = X + (i + 0.5) * C - x; if (dx * dx + dy * dy < q) kind[j * N + i] = SHUT; } } }
  function line(ax, ay, bx, by) { // a wall: discs close together along the part of it that lies in the picture
    const S = N * C, dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1; for (const [a, d, o] of [[ax, dx, X], [ay, dy, Y]]) { if (Math.abs(d) < 1e-9) { if (a < o - BODY || a > o + S + BODY) return; continue; } const u = (o - BODY - a) / d, v = (o + S + BODY - a) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return; }
    const n = Math.max(1, Math.ceil(((t1 - t0) * Math.hypot(dx, dy)) / Math.min(0.16, C * 0.5))); for (let k = 0; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n; disc(ax + dx * t, ay + dy * t, BODY); }
  }
  function block(b) { const c = Math.cos(b.h), s = Math.sin(b.h), a = b.l / 2 + BODY, w = b.w / 2 + BODY, R = Math.hypot(a, w); for (let j = Math.max(0, cellY(b.y - R)); j <= Math.min(N - 1, cellY(b.y + R)); j++) for (let i = Math.max(0, cellX(b.x - R)); i <= Math.min(N - 1, cellX(b.x + R)); i++) { const dx = X + (i + 0.5) * C - b.x, dy = Y + (j + 0.5) * C - b.y; if (Math.abs(dx * c + dy * s) < a && Math.abs(-dx * s + dy * c) < w) kind[j * N + i] = SHUT; } }
  function ground(c) { // kerb and bank of one block of streets, between its points as the walker's own functions do it
    const S = c.sdf, W = c.brim; for (let j = Math.max(0, cellY(c.oy)); j <= Math.min(N - 1, cellY(c.oy + CS)); j++) for (let i = Math.max(0, cellX(c.ox)); i <= Math.min(N - 1, cellX(c.ox + CS)); i++) {
      const u = (X + (i + 0.5) * C - c.ox) / H, v = (Y + (j + 0.5) * C - c.oy) / H; if (u < 0 || v < 0 || u >= GN || v >= GN) continue; const a = u | 0, b = v | 0, f = u - a, k = v - b, q = b * n1 + a, d = ((S[q] * (1 - f) + S[q + 1] * f) * (1 - k) + (S[q + n1] * (1 - f) + S[q + n1 + 1] * f) * k) / 10;
      kind[j * N + i] = W && Math.max((0.5 - ((W[q] * (1 - f) + W[q + 1] * f) * (1 - k) + (W[q + n1] * (1 - f) + W[q + n1 + 1] * f) * k) / 255) * H, -d) < BODY ? SHUT : d < -1 ? ROAD : d < 0.6 ? EDGE : d < 4.5 ? WALK : OPEN;
    }
  }
  /** Marks the ground that belongs to the public: streets, and what they open into over at least 3.6 m: squares, parks, wide courts. An alley or a yard behind a gate leads out as well, but nobody arrives there. */
  function open2(M) {
    const far = Math.round(1.5 / C); for (let q = 0; q < M; q++) { if (!kind[q]) { room[q] = 0; continue; } const i = q % N; room[q] = i && q >= N ? Math.min(250, room[q - 1], room[q - N], room[q - N - 1], i < N - 1 ? room[q - N + 1] : 250) + 1 : 250; } // steps to the nearest wall, from above and then from below
    for (let q = M - 1; q >= 0; q--) { const i = q % N; if (room[q] && i < N - 1 && q < M - N) room[q] = Math.min(room[q], room[q + 1] + 1, room[q + N] + 1, room[q + N + 1] + 1, i ? room[q + N - 1] + 1 : 250); }
    let n = 0; const take = (q) => { if (room[q] > far && !(room[q] & 256)) { room[q] |= 256; queue[n++] = q; } }; for (let q = 0; q < M; q++) if (kind[q] && kind[q] < OPEN) take(q);
    if (n) for (let h = 0; h < n; h++) { const q = queue[h], i = q % N; if (i) take(q - 1); if (i < N - 1) take(q + 1); if (q >= N) take(q - N); if (q < M - N) take(q + N); } return n > 0;
  }
  function flood(id, F, M) { // four thousand cells at a time
    let { h, n, road, edge } = F; const take = (p) => { if (kind[p] && !part[p]) { part[p] = id; queue[n++] = p; } };
    for (let e = h + 4096; h < n && h < e; h++) { const q = queue[h], i = q % N; if (kind[q] === ROAD) road++; if (i > 0) take(q - 1); else edge = true; if (i < N - 1) take(q + 1); else edge = true; if (q >= N) take(q - N); else edge = true; if (q < M - N) take(q + N); else edge = true; } F.h = h; F.n = n; F.road = road; F.edge = edge;
  }
  /** Draws the ground round x, y with cells of c metres and numbers the parts of it that hang together. In pieces for look(), at once for draw(). */
  let run = 0; const draw = (...a) => { run++; const g = drawing(...a); for (;;) { const o = g.next(); if (o.done) return o.value; } };
  function* drawing(x, y, c, n, arrive) {
    const most0 = PASS[1][1] ** 2; kind ||= new Uint8Array(most0); part ||= new Uint16Array(most0); room ||= new Uint16Array(most0); queue ||= new Int32Array(most0); C = c; N = n; X = x - (N * C) / 2; Y = y - (N * C) / 2; const R = (N * C) / 2; kind.fill(SHUT); part.fill(0);
    const S = streets.around(x, y, R, []); for (const b of S) if (b) { ground(b); yield; }
    for (const b of S) if (b) { const L = b.walls; for (let k = 0; k < L.length; k += 4) { line(L[k], L[k + 1], L[k + 2], L[k + 3]); if (k % 128 === 124) yield; } yield; }
    if (solids) for (const h of solids.around(x, y, R, [])) { yield; const B = h.walls; for (let k = 0; k < B.length; k += 5) { const a = Math.cos(B[k + 2]), s = Math.sin(B[k + 2]), l = B[k + 3] / 2, u = h.x + B[k] + s * 0.15, v = h.y + B[k + 1] - a * 0.15; line(u - a * l, v - s * l, u + a * l, v + s * l); } const Q = h.near?.boxes; if (Q) for (let k = 0; k < Q.length; k += 5) block({ x: h.x + Q[k], y: h.y + Q[k + 1], h: Q[k + 2], l: Q[k + 3], w: Q[k + 4] }); }
    if (icons) for (const m of icons.around(x, y, R, [])) { const S = m.body.seg; for (let k = 0; k < S.length; k += 4) { line(S[k], S[k + 1], S[k + 2], S[k + 3]); if (k % 128 === 124) yield; } }
    for (const f of flights) if (Math.abs(f.x - x) < R + 6 && Math.abs(f.y - y) < R + 6) block({ x: f.x, y: f.y, h: f.h, l: f.L, w: f.W });
    if (arrive) streetsHere = open2(N * N); for (const b of S) if (b) { const P = b.posts; for (let k = 0; k < P.length; k += 3) disc(P[k], P[k + 1], P[k + 2] + BODY); }
    yield; box.n = 0; box.road.length = box.size.length = box.edge.length = 1;
    const M = N * N, F = { h: 0, n: 0, road: 0, edge: false }; let turn = 0; for (let q0 = 0; box.n < 65000; q0++) { // flood, four neighbours
      while (q0 < M && (!kind[q0] || part[q0])) q0++; if (q0 >= M) break; const id = ++box.n; part[q0] = id; queue[0] = q0; F.h = 0; F.n = 1; F.road = 0; F.edge = false; do { flood(id, F, M); if (F.h < F.n || ++turn % 64 === 0) yield; } while (F.h < F.n);
      box.road.push(F.road * C * C); box.size.push(F.n * C * C); box.edge.push(F.edge);
    }
    // which parts lead out into the city: those with a good piece of street in them. In a park, on an island: the largest one
    let most = 0, big = 0; for (let k = 1; k <= box.n; k++) { most = Math.max(most, box.road[k]); big = Math.max(big, box.size[k]); }
    box.good = box.size.map((s, k) => k > 0 && (most > 20 ? box.road[k] > most * 0.15 && (box.edge[k] || box.road[k] === most) : s === big && s > 60)); return box.good.some(Boolean);
  }
  const taken = (x, y) => !!solids?.has(x, y) || !!icons?.has(x, y);
  const free = (q, i, j) => i > 1 && j > 1 && i < N - 2 && j < N - 2 && kind[q - 2] && kind[q + 2] && kind[q - 2 * N] && kind[q + 2 * N]; // a little room on all sides
  function best(x, y, how) {
    const K = COST[how], no = [], W = (N >> 2) + 1; let rough = null; for (let turn = 0; turn < 60; turn++) {
      let b = 1e9, at = -1; for (let j = 0; j < N; j++) { const dy = Y + (j + 0.5) * C - y; if (Math.abs(dy) >= b) continue; for (let i = 0; i < N; i++) { const q = j * N + i, k = kind[q]; if (!k || !box.good[part[q]] || (rough && rough[(j >> 2) * W + (i >> 2)])) continue; const dx = X + (i + 0.5) * C - x; let c = Math.hypot(dx, dy) + K[k] + (k === OPEN && streetsHere && !(room[q] & 256) ? 45 : 0); if (c >= b) continue; if (!free(q, i, j)) c += 3; if (c >= b) continue; if (no.length && no.some((p) => Math.hypot(p[0] - x - dx, p[1] - y - dy) < 2)) continue; b = c; at = q; } }
      if (at < 0) return null; const p = [X + ((at % N) + 0.5) * C, Y + (((at / N) | 0) + 0.5) * C]; if (!taken(...p)) return p; no.push(p); // the inside of a house whose wall has a gap
      if (!rough) { rough = new Uint8Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (taken(X + (i * 4 + 2) * C, Y + (j * 4 + 2) * C)) rough[j * W + i] = 1; } // a big hall, Grand Central: leave all of it out at once
    } return null;
  }
  /** p is pushed out of walls. → 2: it lies on ground that leads out into the city, 1: on some that goes on beyond the picture, 0: neither. */
  function under(p) { streets.collide(p, 0.32); solids?.collide(p, 0.32); icons?.collide(p, 0.32); const i = cellX(p[0]), j = cellY(p[1]); let on = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = (j + a) * N + i + b; if (kind[q] && Math.hypot(X + (i + b + 0.5) * C - p[0], Y + (j + a + 0.5) * C - p[1]) < 0.64) on = max(on, box.good[part[q]] ? 2 : box.edge[part[q]] ? 1 : 0); } return on; }
  const large = (x, y) => { const n = icons?.around(x, y, 45, models).length; models.length = 0; return !!n; }; // a famous building can be larger than the small picture, with roadways inside: the ramps round Grand Central
  const api = {
    /** The same question for somebody who walks on meanwhile: does the ground at `me` still lead out? → a function to be called once a picture with the milliseconds it may take: undefined while it is not known yet, true: yes, false: ask find(). */
    look(me) { const [c, n] = PASS[+large(me.x, me.y)], no = ++run, g = drawing(me.x, me.y, c, n, false); return (ms) => { if (no !== run) return false; const end = performance.now() + ms; do if (g.next().done) { const p = [me.x, me.y], on = under(p); return on === 2 || (on === 1 && c > 0.5); } while (performance.now() < end); }; },
    /** The nearest place to x, y from which one can walk away. how: 'walk' looks for a sidewalk, 'here' takes the closest. stay: keep the place itself if one can stand there; inside: not if that is within a house. Returns [x, y], the same place when it is good, or null when there is none within 140 m. */
    find(x, y, { how = 'here', stay = how === 'here', inside = false } = {}) {
      const big = large(x, y);
      for (const [c, n] of big ? PASS.slice(1) : PASS) {
        let some = draw(x, y, c, n, !stay); if (stay && !(inside && taken(x, y))) { // the piece of ground one stands on already. Where a wall is touched, the walker's own collisions say on which side of it that is
          const p = [x, y], on = under(p);
          if (on === 2 || (on && c > 0.5)) return Math.hypot(p[0] - x, p[1] - y) < 0.05 ? [x, y] : p; if (on) continue; // it goes on beyond the picture (a big park with walls round it): look farther before saying that it is closed
        }
        if (stay && some) some = draw(x, y, c, n, true); const p = some && best(x, y, how); if (p) return p;
      } return null;
    },
    /** Have walls come up close to x, y since the last look? What stood already farther off and only comes nearer on the way does not count: it was walked up to. */
    changed(x, y) {
      let on = false; streets.known(x, y, 45); const see = (o, n, judge) => { const was = marks.get(o) ?? 0; if (n > was && judge) on = true; if (n !== was) marks.set(o, n); };
      for (const [r, judge] of LOOK) {
        for (const b of streets.around(x, y, r, blocks)) if (b) see(b, b.walls.length + b.posts.length + 1, judge);
        if (solids) for (const h of solids.around(x, y, r, houses)) { see(h, h.walls.length + 1, judge); if (h.near && (!judge || solids.around(x, y, 20, close).includes(h))) see(h.near, h.near.boxes.length + 1, judge); } // stoops and fences come later than the walls, but still well before one is there
        if (icons) for (const m of icons.around(x, y, r, models)) see(m, 1, judge);
      } blocks.length = houses.length = models.length = close.length = 0; return on;
    },
    /** How far one can look from x, y before a wall comes: a function of the direction, up to R metres. */
    sees(x, y, R = 50) {
      const S = []; const add = (ax, ay, bx, by) => { if (Math.min(ax, bx) < x + R && Math.max(ax, bx) > x - R && Math.min(ay, by) < y + R && Math.max(ay, by) > y - R) S.push(ax, ay, bx, by); };
      for (const b of streets.around(x, y, R, blocks)) if (b) { const L = b.walls, n = b.high ?? b.tall ?? L.length; for (let k = 0; k < n; k += 4) add(L[k], L[k + 1], L[k + 2], L[k + 3]); }
      if (solids) for (const h of solids.around(x, y, R, houses)) { const B = h.walls; for (let k = 0; k < B.length; k += 5) { const a = Math.cos(B[k + 2]), s = Math.sin(B[k + 2]), l = B[k + 3] / 2, u = h.x + B[k], v = h.y + B[k + 1]; add(u - a * l, v - s * l, u + a * l, v + s * l); } }
      if (icons) for (const m of icons.around(x, y, R, models)) { const q = m.view?.seg || m.body.seg; for (let k = 0; k < q.length; k += 4) add(q[k], q[k + 1], q[k + 2], q[k + 3]); }
      blocks.length = houses.length = models.length = 0; return (a) => { const ux = Math.cos(a) * R, uy = Math.sin(a) * R; let f = 1; for (let k = 0; k < S.length; k += 4) f = Math.min(f, cross(x, y, ux, uy, S[k], S[k + 1], S[k + 2], S[k + 3])); return f * R; };
    },
    /** Do all walls near x, y stand? */
    known: (x, y, r = 45) => streets.known(x, y, r) && (solids?.known(x, y, r) ?? true) && (icons?.known(x, y, r) ?? true),
    taken,
  };
  return api;
}
