// Cars that drive by themselves along the real street graph: the way there, corners taken at a speed one can believe, room made around whoever stands in the way, and staying on the tail of somebody.
// The car runs along a line laid through lanes and junctions and only moves sideways on it, so it can never end up in a wall, however wild the chase.
import { light, phase } from '../../signals.js';
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createRoads({ streets, traffic, rnd = Math.random, now = () => Date.now() / 1000 }) {
  const R = traffic.roads, index = new WeakMap(), P = [0, 0, 0]; let tiles = '', bots = [], asked = 0;
  const usable = (e) => e.rank <= 4 && e.lanes.length > 0 && e.len >= 3;
  /** What a tile's graph offers besides what the traffic needs: which streets touch a corner, and the box around each street. */
  function look(g) {
    let I = index.get(g); if (I) return I; R.prep(g); const touch = g.nodes.map(() => []), box = []; g.edges.forEach((e, i) => { if (!usable(e)) return; touch[e.a].push([i, 1]); touch[e.b].push([i, -1]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < e.pts.length; k += 2) { x0 = Math.min(x0, e.pts[k]); x1 = Math.max(x1, e.pts[k]); y0 = Math.min(y0, e.pts[k + 1]); y1 = Math.max(y1, e.pts[k + 1]); } box.push([i, x0, y0, x1, y1]); });
    index.set(g, (I = { touch, box, link: new Map() })); return I;
  }
  /** The nearest street to a place, the best one of every map square: { k, g, i, e, d: direction that fits the heading, u, o: metres left of the drawn line, dist }. */
  function near(x, y, h = null, r = 30) {
    const out = []; for (const [k, g] of streets.tiles) { if (!g) continue; const I = look(g); let b = null, bd = r; for (const [i, x0, y0, x1, y1] of I.box) {
      if (x < x0 - bd || x > x1 + bd || y < y0 - bd || y > y1 + bd) continue; const e = g.edges[i], q = e.pts; for (let j = 0; j + 3 < q.length; j += 2) { const ax = q[j], ay = q[j + 1], dx = q[j + 2] - ax, dy = q[j + 3] - ay, l2 = dx * dx + dy * dy || 1, t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1), D = Math.hypot(x - ax - dx * t, y - ay - dy * t), l = Math.sqrt(l2), c = h == null ? 1 : (dx * Math.cos(h) + dy * Math.sin(h)) / l, m = D + (h == null ? 0 : (1 - Math.abs(c)) * 9);
        if (m < bd) { bd = m; const s = e.s[j / 2] + t * l, d = c >= 0 ? 1 : -1; b = { k, g, i, e, d, u: d > 0 ? s : e.len - s, o: ((y - ay) * dx - (x - ax) * dy) / l, dist: D, m }; } } } if (b) out.push(b); }
    return out.sort((a, b) => a.m - b.m);
  }
  /** The same street, seen from the other side. */
  const flip = (p) => ({ ...p, d: -p.d, u: p.e.len - p.u });
  const wayOf = (e, d) => e.ways[d > 0 ? 0 : 1];
  /** Where a street goes on in the neighbouring map square: its last corner there, or the middle of the same street. */
  function onward(k, g, n, h) {
    const I = look(g), key = n * 8 + (Math.round((h / TAU) * 8) & 7); let L = I.link.get(key); if (L && L.tiles === tiles) return L; L = []; L.tiles = tiles; const p = g.nodes[n];
    for (const q of near(p.x, p.y, h, 6)) if (q.k !== k && q.dist < 4 && q.e.len - q.u > 6) L.push(q); I.link.set(key, L); return L;
  }
  /** The way from one place on the graph to another: a list of { k, g, i, e, d, u0, u1 }, or null. wild: against one-way streets and turning round in the road, if that is much shorter. */
  function find(from, goals, { wild = false, far = 1500 } = {}) {
    if (!from || !goals.length) return null; const t = [...streets.tiles.keys()].join(' '); if (t !== tiles) tiles = t; const best = new Map(), open = [], G = goals[0]; R.at(G.e, G.d, 0, G.u, P); const gx = P[0], gy = P[1], id = (k, i, d) => `${k}|${i}|${d}`; let end = null, endC = Infinity, n = 0;
    const push = (q) => { const key = id(q.k, q.i, q.d), b = best.get(key); if (b && b.c <= q.c) return; best.set(key, q); q.key = key; R.at(q.e, q.d, 0, q.e.len, P); q.f = q.c + (q.e.len - q.u0) * q.w + Math.hypot(P[0] - gx, P[1] - gy); let i = open.length; open.push(q); while (i > 0) { const j = (i - 1) >> 1; if (open[j].f <= q.f) break; open[i] = open[j]; i = j; } open[i] = q; };
    const pop = () => { const top = open[0], q = open.pop(); if (open.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= open.length) break; if (j + 1 < open.length && open[j + 1].f < open[j].f) j++; if (open[j].f >= q.f) break; open[i] = open[j]; i = j; } open[i] = q; } return top; };
    const wt = (e, d) => (wayOf(e, d).length ? 1 : wild ? 2.4 : 0); const start = (p, c) => { const w = wt(p.e, p.d); if (w) push({ k: p.k, g: p.g, i: p.i, e: p.e, d: p.d, u0: p.u, c, w, up: null }); }; start(from, 0); start(flip(from), wild ? 26 : 90);
    while (open.length && n++ < 4000) {
      const q = pop(); if (best.get(q.key) !== q || q.f >= endC) continue; for (const g of goals) if (g.k === q.k && g.i === q.i) { const u = g.d === q.d ? g.u : g.e.len - g.u; if (u >= q.u0 - 1) { const c = q.c + (u - q.u0) * q.w; if (c < endC) { endC = c; end = { ...q, u1: u }; } } }
      const c = q.c + (q.e.len - q.u0) * q.w; if (c > far) continue; const nn = q.d > 0 ? q.e.b : q.e.a; R.at(q.e, q.d, 0, q.e.len, P); const h = P[2]; let any = false; for (const [i, d] of look(q.g).touch[nn]) { const e = q.g.edges[i], w = wt(e, d); if (i === q.i || !w) continue; any = true; R.at(e, d, 0, 0, P); const a = Math.abs(wrap(P[2] - h)); if (a > 2.5 && !wild) continue; push({ k: q.k, g: q.g, i, e, d, u0: 0, c: c + a * 9, w, up: q }); }
      if (!any || nn >= 0) for (const p of onward(q.k, q.g, nn, h)) { const w = wt(p.e, p.d); if (w) push({ k: p.k, g: p.g, i: p.i, e: p.e, d: p.d, u0: p.u, c: c + 0.5, w, up: q, hop: true }); }
    }
    if (!end) return null; const L = []; for (let q = end; q; q = q.up) L.unshift({ k: q.k, g: q.g, i: q.i, e: q.e, d: q.d, u0: q.u0, u1: q.u1 ?? q.e.len, hop: !!q.hop }); return L;
  }
  /** Straight on from the end of a way, for so many metres: where somebody who flees is most likely to go. */
  function extend(L, m) {
    let q = L[L.length - 1], left = m - (q.e.len - q.u1); q.u1 = Math.min(q.e.len, q.u1 + m); while (left > 0) { const n = q.d > 0 ? q.e.b : q.e.a; R.at(q.e, q.d, 0, q.e.len, P); const h = P[2]; let b = null, ba = 1.9; for (const [i, d] of look(q.g).touch[n]) { if (i === q.i) continue; const e = q.g.edges[i]; if (!wayOf(e, d).length) continue; R.at(e, d, 0, 0, P); const a = Math.abs(wrap(P[2] - h)); if (a < ba) { ba = a; b = { k: q.k, g: q.g, i, e, d, u0: 0, hop: false }; } }
      if (!b) { const p = onward(q.k, q.g, n, h)[0]; if (!p || !wayOf(p.e, p.d).length) break; b = { k: p.k, g: p.g, i: p.i, e: p.e, d: p.d, u0: p.u, hop: true }; } b.u1 = Math.min(b.e.len, b.u0 + left); left -= b.u1 - b.u0; L.push(b); q = b; } return L;
  }
  const middle = (e, d, calm) => { const W = wayOf(e, d), A = W.length ? W : e.lanes; let a = 1e9, b = -1e9; for (const l of A) { if (l.bus && A.length > 1 && calm) continue; const L = l.o * d; a = Math.min(a, L); b = Math.max(b, L); } return calm ? a : (a + b) / 2; };
  const room = (e, d) => { let a = 1e9, b = -1e9; for (const l of e.lanes) { a = Math.min(a, l.o * d); b = Math.max(b, l.o * d); } return [a - 0.5, b + 0.5]; };
  /** Turns a list of streets into a line to drive: points every three metres with the way so far, how far one may move to the right and left there, and how fast the bend can be taken. */
  function lay(L, { at = null, calm = false, lane = null } = {}) {
    const X = [], Y = [], A = [], B = [], S = [], J = [], K = [], H = []; const put = (x, y, a, b, j, q) => { const n = X.length; if (n && Math.hypot(x - X[n - 1], y - Y[n - 1]) < 0.35) return; S.push(n ? S[n - 1] + Math.hypot(x - X[n - 1], y - Y[n - 1]) : 0); X.push(x); Y.push(y); A.push(a); B.push(b); J.push(j); K.push(q); };
    const curve = (p, q, a, b, j, k) => { const D = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.abs(wrap(q[2] - p[2])), f = D * (t > 2.4 ? 0.95 : t > 0.5 ? 0.52 : 0.35), n = Math.max(2, Math.ceil(D * (t > 2.4 ? 1.8 : 1) / 1.6)), x1 = p[0] + Math.cos(p[2]) * f, y1 = p[1] + Math.sin(p[2]) * f, x2 = q[0] - Math.cos(q[2]) * f, y2 = q[1] - Math.sin(q[2]) * f; for (let i = 1; i < n; i++) { const v = i / n, w = 1 - v, a0 = w * w * w, a1 = 3 * w * w * v, a2 = 3 * w * v * v, a3 = v * v * v; put(a0 * p[0] + a1 * x1 + a2 * x2 + a3 * q[0], a0 * p[1] + a1 * y1 + a2 * y2 + a3 * q[1], a, b, j, k); } };
    let end = at ? [at.x, at.y, at.h] : null; if (end) put(end[0], end[1], 0, 0, false, L[0]);
    L.forEach((q, n) => { const { e, d } = q, mid = lane == null ? middle(e, d, calm) : clamp(lane, room(e, d)[0], room(e, d)[1]), [lo, hi] = room(e, d), st = R.startAt(e, d), sp = R.stopAt(e, d); let u0 = q.u0, u1 = q.u1; if (n && !q.hop) u0 = Math.max(u0, Math.min(st + 1, e.len * 0.45)); if (n < L.length - 1 && !L[n + 1].hop) u1 = Math.min(u1, Math.max(sp, e.len * 0.55)); if (end && !n) u0 += Math.min(Math.max(5, at.v || 0), Math.max(0, u1 - u0) * 0.6); if (u1 < u0) u1 = u0; q.lo = lo; q.hi = hi;
      const first = R.at(e, d, mid * d, u0, P).slice(); if (end) curve(end, first, n ? -0.4 : lo - mid, n ? 0.4 : hi - mid, n > 0 && !q.hop, q); const m = Math.max(1, Math.ceil((u1 - u0) / 3)); for (let i = 0; i <= m; i++) { R.at(e, d, mid * d, u0 + ((u1 - u0) * i) / m, P); put(P[0], P[1], lo - mid, hi - mid, false, q); if (i === 0) q.s0 = S[S.length - 1]; } q.s1 = S[S.length - 1]; q.mid = mid; end = [P[0], P[1], P[2]]; });
    const n = X.length; if (n < 2) return null; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); H.push(Math.atan2(Y[b] - Y[a], X[b] - X[a])); }
    if (!calm) for (let i = 0; i < n; i++) if (J[i]) { const s = Math.sin(H[i]), c = Math.cos(H[i]), g = (o) => streets.kerb(X[i] - s * o, Y[i] + c * o) < -1.35; let a = 0, b = 0; while (a > -5.5 && g(a - 0.7)) a -= 0.7; while (b < 5.5 && g(b + 0.7)) b += 0.7; A[i] = Math.min(A[i], a); B[i] = Math.max(B[i], b); } // a junction is wide: whoever has a siren drives around what stands there
    const V = new Array(n).fill(99); for (let i = 1; i < n - 1; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), bend = Math.abs(wrap(H[b] - H[a])) / Math.max(1, S[b] - S[a]); V[i] = clamp(Math.sqrt(5.2 / Math.max(1e-3, bend)), 3.4, 99); } for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 5.5 * (S[i + 1] - S[i])));
    return { X, Y, H, S, A, B, J, K, V, n, len: S[n - 1], L };
  }
  const spot = (W, s) => { let a = 0, b = W.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (W.S[m] <= s) a = m; else b = m; } return a; };
  /** A place on the line: s metres along, o to the left. out: x, y, heading. */
  function pose(W, s, o, out) { const i = spot(W, s), j = Math.min(W.n - 1, i + 1), f = clamp((s - W.S[i]) / (W.S[j] - W.S[i] || 1), 0, 1), h = W.H[i] + wrap(W.H[j] - W.H[i]) * f; out[0] = W.X[i] + (W.X[j] - W.X[i]) * f - Math.sin(h) * o; out[1] = W.Y[i] + (W.Y[j] - W.Y[i]) * f + Math.cos(h) * o; out[2] = h; return i; }
  /** Where something stands along the line: [metres along, metres to the left], looked for between i0 and i1. */
  function along(W, x, y, i0 = 0, i1 = W.n - 1, out = [0, 0]) { let b = -1, bd = 1e9; for (let i = Math.max(0, i0); i <= Math.min(W.n - 1, i1); i++) { const d = (W.X[i] - x) ** 2 + (W.Y[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } const c = Math.cos(W.H[b]), s = Math.sin(W.H[b]), dx = x - W.X[b], dy = y - W.Y[b]; out[0] = W.S[b] + dx * c + dy * s; out[1] = -dx * s + dy * c; out.d = Math.sqrt(bd); return out; }

  /** From where to where, as a line to drive. Returns null when the map does not reach. */
  function way(a, b, o = {}) { const F = near(a.x, a.y, a.h ?? null, 40)[0], T = near(b.x, b.y, b.v > 2 ? b.h : null, o.reach || 60); if (!F || !T.length) return null; const L = find(F, T, o); if (!L) return null; if (o.beyond) extend(L, o.beyond); return lay(L, { at: a.h == null ? null : a, calm: o.calm, lane: o.lane }); }

  const Q = [0, 0], N = [];
  /** Who stands or drives around here, for the next moments. */
  function around(c, skip) { N.length = 0; const f = (o) => { if (o === c || o === skip || o.off || o.gone || o.passThrough) return; const dx = o.x - c.x, dy = o.y - c.y; if (dx * dx + dy * dy < 2300) N.push(o); }; for (const o of traffic.cars) f(o); for (const o of traffic.extra) f(o); for (const o of traffic.buses) f(o); return N; }
  /** Sets a car in motion. plan: { to: { x, y } } or { path: { pts } } or { chase: thing }, and { v: top speed, siren, calm: like everybody else, slot: metres before (+) or behind (-) the one it chases, gap: stop so far from a goal, done(how) }. Gives back { stop(), at }. */
  function bot(car, plan) {
    const b = { car, plan, W: null, s: 0, o: 0, want: 0, v: car.v || 0, re: 0, look: 0, idle: 0, push: 0, sT: 0, arrived: false, dead: false, list: [], stop() { b.dead = true; }, get far() { return b.W ? Math.max(0, (plan.chase ? b.sT : b.W.len) - b.s) : Infinity; } }; for (const q of bots) if (q.car === car) q.dead = true; bots.push(b); return b;
  }
  function replan(b) {
    const c = b.car, T = b.plan.chase, W = b.W, i = W ? spot(W, b.s) : 0; if (W && W.J[i]) return false; /* not in the middle of a corner */ asked++; const goal = T || b.plan.to; if (!goal && b.plan.path) { const q = b.plan.path.pts, L = []; for (let j = 0; j < q.length; j += 2) L.push([q[j], q[j + 1]]); b.W = line(L, c); b.s = b.o = b.want = 0; return true; } if (!goal) return false;
    const wild = !b.plan.calm, F = near(c.x, c.y, c.h, 45)[0], G = near(goal.x, goal.y, (goal.v || 0) > 2 ? goal.h : null, b.plan.reach || 90); if (!F || !G.length) return false; const L = find(F, G, { wild }); if (!L) return false; if (T) extend(L, 40 + Math.max(0, b.plan.slot || 0) + (T.v || 0) * 2); const N = lay(L, { at: { x: c.x, y: c.y, h: c.h, v: b.v }, calm: b.plan.calm }); if (!N) return false; b.W = N; b.s = b.o = b.want = 0; b.sT = N.len; if (T) { b.sT = along(N, T.x, T.y, 0, N.n - 1, Q)[0]; } return true;
  }
  function line(L, c) { const X = [], Y = [], S = []; for (const [x, y] of L) { const n = X.length; if (n && Math.hypot(x - X[n - 1], y - Y[n - 1]) < 0.4) continue; S.push(n ? S[n - 1] + Math.hypot(x - X[n - 1], y - Y[n - 1]) : 0); X.push(x); Y.push(y); } const n = X.length; if (n < 2) return null; const H = X.map((_, i) => Math.atan2(Y[Math.min(n - 1, i + 1)] - Y[Math.max(0, i - 1)], X[Math.min(n - 1, i + 1)] - X[Math.max(0, i - 1)])), V = new Array(n).fill(99); for (let i = 1; i < n - 1; i++) V[i] = clamp(Math.sqrt(5.2 / Math.max(1e-3, Math.abs(wrap(H[i + 1] - H[i - 1])) / Math.max(1, S[i + 1] - S[i - 1]))), 3.4, 99); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 11 * (S[i + 1] - S[i]))); return { X, Y, H, S, A: X.map(() => -1), B: X.map(() => 1), J: X.map(() => false), K: X.map(() => null), V, n, len: S[n - 1], L: [] }; }
  function drive(b, dt) {
    const c = b.car, p = b.plan, T = p.chase; if (b.px !== undefined && Math.hypot(c.x - b.px, c.y - b.py) > 0.12) { b.W = null; b.v = 0; b.hold = 0.9; b.re = 0; } /* somebody has pushed it: it lets itself be pushed, and finds its way again afterwards */ b.px = c.x; b.py = c.y; if (b.hold > 0) { b.hold -= dt; b.v = 0; return; } b.re -= dt; if ((!b.W || b.re <= 0) && asked < 1) { const ok = T || !b.W ? replan(b) : true; b.re = ok ? (T ? 0.8 + rnd() * 0.5 : 9) : 0.5; } const W = b.W; if (!W) { b.v = Math.max(0, b.v - 6 * dt); c.v = b.v; b.idle += dt; if (b.idle > 6 && !b.arrived) { b.arrived = true; p.done?.('lost'); } return; }
    const i = spot(W, b.s), near2 = i + 16; let top = Math.min(p.v || 15, W.V[i]), v0 = 99; if (T) { along(W, T.x, T.y, i - 12, W.n - 1, Q); b.sT = Q[0]; b.lT = Q[1]; }
    // who is in the way, and on which side there is room
    b.look -= dt; if (b.look <= 0) { b.look = 0.18; b.list = around(c, p.ram ? T : null).slice(); }
    if (p.siren && b.idle > 5 && (!T || b.sT - b.s > 14)) b.push = 1.8; else if (b.push > 0) b.push -= dt; const squeeze = p.siren && b.idle > 1.4 ? 0.25 : 0; // hopelessly wedged in: it gets through somehow
    const half = c.len / 2, wide = c.w / 2, lim = { gap: 1e9, v: 0 }, free = (o, keep) => { let gap = 60, lead = 0; for (const q of b.list) { if (q._f === undefined) continue; const f = q._f - b.s - q._e - half; if (q._f < b.s - 1 || Math.abs(q._l - o) > wide + q._w + (keep ? 0.12 : 0.32) - squeeze) continue; if (b.push > 0 && (q._v || 0) < 0.4 && q !== traffic.mine && q !== T) continue; const g = q._v < -1 ? f * 0.5 : f; if (g < gap) { gap = g; lead = q._v; } } lim.gap = gap; lim.v = lead; return gap; };
    for (const q of b.list) { along(W, q.x, q.y, i - 2, near2, Q); if (Q.d > 14) { q._f = undefined; continue; } const a = q.h - W.H[Math.min(W.n - 1, spot(W, Q[0]))], C = Math.abs(Math.cos(a)), S = Math.abs(Math.sin(a)); q._f = Q[0]; q._l = Q[1]; q._e = (C * q.len) / 2 + (S * q.w) / 2; q._w = (S * q.len) / 2 + (C * q.w) / 2; q._v = (q.v || 0) * Math.cos(a); }
    const lo = W.A[Math.min(W.n - 1, i + 2)], hi = W.B[Math.min(W.n - 1, i + 2)]; if (b.push > 0) v0 = 2.4; if ((b.pick = (b.pick || 0) - dt) <= 0 && !p.calm) {
      b.pick = 0.22; const ahead = T && b.sT - b.s, pref = T && p.slot > 0 ? (ahead > -2 ? clamp(b.lT + (b.lT > (lo + hi) / 2 ? -3 : 3), lo, hi) : clamp(b.lT, lo, hi)) : T && ahead < 26 ? clamp(b.lT, lo, hi) : 0; let bs = 1e9; const n = Math.max(1, Math.ceil((hi - lo) / 0.55)); for (let k = 0; k <= n; k++) { const o = lo + ((hi - lo) * k) / n, g = free(o), m = (g < 28 ? 90 / (Math.max(0, g) + 3) + Math.max(0, b.v - lim.v) * 0.25 : 0) + Math.abs(o - pref) * 0.45 + Math.abs(o - b.o) * 0.3; if (m < bs) { bs = m; b.want = o; } }
    }
    free(b.o, true); let g = lim.gap, lv = lim.v; if (Math.abs(b.want - b.o) > 0.4 && g < 40) { free(b.want, true); if (lim.gap > g) { g = g + (lim.gap - g) * 0.35 * clamp(b.v / 6, 0, 1); lv = Math.max(lv, 1.5); } }
    let v = Math.min(top, v0, Math.sqrt(Math.max(0, Math.max(0, lv) ** 2 + 2 * 5.5 * Math.max(0, g - 0.9)))); for (const w of traffic.walkers) { const dx = w.x - c.x, dy = w.y - c.y; if (Math.abs(dx) + Math.abs(dy) > 30) continue; const f = dx * Math.cos(c.h) + dy * Math.sin(c.h), l = Math.abs(-dx * Math.sin(c.h) + dy * Math.cos(c.h)); if (f > half && l < 1.7) v = Math.min(v, Math.max(p.siren && b.idle > 1.5 ? 1.2 : 0, Math.sqrt(Math.max(0, 11 * (f - half - 1.6))))); }
    const seg = W.K[i]; if (seg && !W.J[i] && seg !== W.L[W.L.length - 1]) { const node = seg.g.nodes[seg.d > 0 ? seg.e.b : seg.e.a], left = seg.s1 - b.s - half; if (node?.signal && left > -1 && left < 60 && light(seg.d > 0 ? seg.e.gb : seg.e.ga, phase(node.x, node.y, now())) === 2) v = Math.min(v, p.siren ? 8.5 + Math.max(0, left) * 0.45 : Math.sqrt(Math.max(0, 6 * (left - 0.5)))); } // red: whoever has a siren slows down and looks, everybody else waits
    if (T) { const vT = (T.v || 0), slot = p.slot ?? -8, ds = b.sT + slot - b.s; v = Math.min(v, slot <= 0 && Math.abs(vT) < 1 ? Math.sqrt(Math.max(0, 9 * ds)) : Math.max(0, vT + clamp(ds * 0.55, -9, 14))); } else { const left = W.len - (p.gap || 0) - b.s; v = Math.min(v, Math.sqrt(Math.max(0, 2 * 3.2 * left))); if (left < 0.8 && b.v < 0.6 && !b.arrived) { b.arrived = true; p.done?.('there'); } }
    const acc = v > b.v ? Math.min(v - b.v, (b.v < 9 ? 4.6 : 3) * dt) : Math.max(v - b.v, -8.5 * dt), was = b.v; b.v = Math.max(0, b.v + acc); if (b.v < 0.05 && v < 0.3) b.v = 0; b.idle = b.v < 0.3 ? b.idle + dt : 0; const ds = ((was + b.v) / 2) * dt, roomy = Math.min(2.6, b.v * 0.3) * dt; let side = clamp(b.want - b.o, -roomy, roomy); if (side) for (const q of b.list) if (q._f !== undefined && Math.abs(q._f - b.s) < half + q._e + 0.5 && (q._l - b.o) * side > 0 && Math.abs(q._l - b.o - side) < wide + q._w + 0.15) side = 0; /* somebody is right beside */ b.s = Math.min(W.len, b.s + ds); b.o += side; pose(W, b.s, b.o, P); // sideways only as fast as wheels can do it
    const aim = P[2] + (ds > 1e-3 ? Math.atan2(side, ds) * 0.8 : 0), turn = wrap(aim - c.h); c.x = P[0]; c.y = P[1]; const h0 = c.h; c.h = wrap(c.h + (ds > 1e-4 ? clamp(turn, -3.2 * dt, 3.2 * dt) : 0)); c.v = b.v; c.roll = (c.roll + ds / (c.r || 0.35)) % TAU; const bend = ds > 0.004 ? clamp(wrap(c.h - h0) / ds, -0.3, 0.3) : 0; c.steer += (clamp(Math.atan(2.85 * bend), -0.6, 0.6) - c.steer) * Math.min(1, dt * 8); c.brake += ((acc < -1.5 * dt || b.v < 0.2 ? 1 : 0) - c.brake) * Math.min(1, dt * 10);
    c.dip += (clamp((-acc / Math.max(dt, 1e-3)) * 0.0052, -0.03, 0.045) - c.dip) * Math.min(1, dt * 6); c.lean += (clamp(b.v * b.v * bend, -7, 7) * 0.0085 - c.lean) * Math.min(1, dt * 5); b.at = i; b.px = c.x; b.py = c.y;
  }
  /** Everybody pulls over for a siren: slower, and out of its line. */
  const calmed = new Map();
  function yieldTo(S, dt) {
    for (const c of traffic.cars) { let hit = null, best = 52; for (const s of S) { const dx = c.x - s.x, dy = c.y - s.y; if (Math.abs(dx) > 52 || Math.abs(dy) > 52) continue; const f = dx * Math.cos(s.h) + dy * Math.sin(s.h), l = -dx * Math.sin(s.h) + dy * Math.cos(s.h); if (f > -3 && f < best && Math.abs(l) < 6.5) { best = f; hit = [f, l, s]; } }
      let k = calmed.get(c); if (!hit) { if (k) { k.t -= dt; if (k.t <= 0) { c.fast = k.fast; c.rush = false; calmed.delete(c); } } continue; } if (!k) calmed.set(c, (k = { fast: c.fast, t: 0, side: Math.abs(hit[1]) > 0.6 ? Math.sign(hit[1]) : -1 })); k.t = 1.6; const same = Math.cos(c.h - hit[2].h); c.rush = hit[2].stuck && same > 0.5 && Math.abs(hit[1]) < 3.6; if (c.rush) { c.fast = k.fast * 1.15; continue; } /* no room beside: whoever stands at the red light goes across it */ c.fast = k.fast * (Math.abs(same) < 0.5 ? 0.3 : 0.42); if (Math.abs(same) < 0.8 || c.turn || c.lc >= 0 || c.v < 0.25) continue; const left = k.side * Math.sign(same) * c.d, goal = clamp(left * 0.95, -1, 1); c.off += clamp(goal - c.off, -0.9 * dt, 0.9 * dt); }
    if (calmed.size > 60) for (const c of calmed.keys()) if (c.gone || !traffic.cars.includes(c)) calmed.delete(c);
  }
  return {
    near, find, extend, lay, way, pose, along, flip, bot, yieldTo, get bots() { return bots; },
    update(dt) { asked = 0; for (const b of bots.slice()) if (!b.dead && !b.car.off && !b.off) drive(b, dt); bots = bots.filter((b) => !b.dead && !b.car.off); if (bots.length > 1) bots.push(bots.shift()); /* the next one asks for its way first */ },
    clear() { bots = []; for (const [c, k] of calmed) { c.fast = k.fast; c.rush = false; } calmed.clear(); },
  };
}
