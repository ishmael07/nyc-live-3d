/* Puts the ways of the trains onto the tracks that are really there. usage: node scripts/build_tracks.mjs [path of subway.json to write]
   build_subway.py lays each direction on the nearest group of tracks; where the two tracks of a line lie further apart than such a group (8 m on the
   Jamaica line, beside every island platform), both directions landed on one track and the trains drove through each other. Here every pair of
   directions that lies closer than 3.2 m looks for two tracks of its own among the centrelines of structure.json (OpenStreetMap); without any, they
   part to 4 m. Edges that meet at a stop stay joined, hops of trains that skip stations follow the local track where they lay on it.
   A fourth field on an edge says why both directions stay on one place: 1 one track for both (middle express track, single track), 2 one above the other.
   Runs once, on what build_subway.py wrote. */
import fs from 'node:fs';
import { Network } from '../src/live/network.js';
const HERE = new URL('../public/data/', import.meta.url), J = (n) => JSON.parse(fs.readFileSync(new URL(n, HERE))), sub = J('subway.json'), T = J('structure.json').tracks, plans = J('platforms.json'), net = new Network(sub);
if (Object.values(sub.edges).some((e) => e.length > 3)) { console.log('subway.json lies on the tracks already'); process.exit(0); }
const G = 40, STEP = 6, NEAR = 3.2, WIDE = 4, grid = new Map(), E = sub.edges;
for (const k in T) for (const f of T[k]) for (let i = 0; i + 3 < f.length; i += 2) { const s = [f[i], f[i + 1], f[i + 2], f[i + 3], k]; for (let a = Math.floor((Math.min(s[0], s[2]) - 20) / G); a <= Math.floor((Math.max(s[0], s[2]) + 20) / G); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - 20) / G); b <= Math.floor((Math.max(s[1], s[3]) + 20) / G); b++) { const q = `${a},${b}`; (grid.get(q) || grid.set(q, []).get(q)).push(s); } }
/** Tracks across a line at (x, y) with direction (dx, dy): metres to the right of it, from left to right. */
function across(x, y, z, dx, dy, want = z > 3 ? 'bridge' : z < -1.5 ? 'tunnel' : null) {
  const o = [];
  for (const [a, b, c, d, k] of grid.get(`${Math.floor(x / G)},${Math.floor(y / G)}`) || []) { if (want && k !== want) continue; const u = (a - x) * dx + (b - y) * dy, v = (c - x) * dx + (d - y) * dy; if (u * v > 0 || u === v || Math.abs((c - a) * dx + (d - b) * dy) < 0.94 * Math.hypot(c - a, d - b)) continue; const w = u / (u - v), l = (a + (c - a) * w - x) * dy - (b + (d - b) * w - y) * dx; if (Math.abs(l) < 19 && !o.some((q) => Math.abs(q - l) < 1.3)) o.push(l); }
  return !o.length && want === 'bridge' ? across(x, y, z, dx, dy, 'surface') : o.sort((p, q) => p - q);
}
const len = (f) => { const d = [0]; for (let i = 3; i < f.length; i += 3) d.push(d[d.length - 1] + Math.hypot(f[i] - f[i - 3], f[i + 1] - f[i - 2])); return d; };
/** Points every few metres with a direction taken over 16 m, so that a bend does not throw the tracks about. */
function sample(f) {
  const d = len(f), L = d[d.length - 1], n = Math.max(2, Math.round(L / STEP) + 1), at = (s) => { s = Math.max(0, Math.min(L, s)); let i = 1; while (i < d.length - 1 && d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1), q = i * 3; return [0, 1, 2].map((k) => f[q - 3 + k] + (f[q + k] - f[q - 3 + k]) * t); };
  return Array.from({ length: n }, (_, i) => { const s = (L * i) / (n - 1), [x, y, z] = at(s), a = at(s - 8), b = at(s + 8), q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { s, x, y, z, dx: (b[0] - a[0]) / q, dy: (b[1] - a[1]) / q }; });
}
/** How far to the right of the point the line f passes (null: not beside it, or on another level). */
function beside(P, f) { let best = null; for (let i = 0; i + 3 < f.length; i += 3) { const u = (f[i] - P.x) * P.dx + (f[i + 1] - P.y) * P.dy, v = (f[i + 3] - P.x) * P.dx + (f[i + 4] - P.y) * P.dy; if (u * v > 0 || u === v) continue; const w = u / (u - v), l = (f[i] + (f[i + 3] - f[i]) * w - P.x) * P.dy - (f[i + 1] + (f[i + 4] - f[i + 1]) * w - P.y) * P.dx; if (Math.abs(l) < 24 && Math.abs(f[i + 2] + (f[i + 5] - f[i + 2]) * w - P.z) < 2.5 && (best === null || Math.abs(l) < Math.abs(best))) best = l; } return best; }
/** The stops between two on the way of the local trains. */
const chain = (a, b, d) => { const q = [[a]], seen = new Set([a]); while (q.length) { const w = q.shift(), l = w[w.length - 1]; if (l === b) return w; if (w.length > 14) continue; for (const n of net.next[d].get(l) || []) if (!seen.has(n) && !E[`${l}>${n}>${d}`][1]) { seen.add(n); q.push([...w, n]); } } return null; };
const line = (w, d, from) => w.slice(1).flatMap((n, i) => (from ? from[`${w[i]}>${n}>${d}`] : E[`${w[i]}>${n}>${d}`][2]).slice(i ? 3 : 0));
const pairs = []; for (const k in E) { const [a, b, d] = k.split('>'), o = `${b}>${a}>S`; if (d === 'N') pairs.push({ k, o: E[o] ? o : null, a, b, x: E[k][1] && (!E[o] || E[o][1]) }); }
for (const k in E) { const [a, b, d] = k.split('>'); if (d === 'S' && !E[`${b}>${a}>N`]) pairs.push({ k, o: null, a, b, x: E[k][1] }); }
const node = new Map(), votes = new Map(), first = {}, heads = new Map(), name = {}; /* On the Jamaica line the M goes north where the J goes south: a stop then has two places for one direction, told apart by where the train heads. */
for (const k in E) first[k] = E[k][2].slice();
for (const k in E) { const [a, b, d] = k.split('>'), P = sample(first[k]); name[k] = [a, b].map((id, e) => { const q = P[e ? P.length - 1 : 0], l = heads.get(id + d) || heads.set(id + d, []).get(id + d); let i = l.findIndex((h) => h[0] * q.dx + h[1] * q.dy > 0); if (i < 0) i = l.push([q.dx, q.dy]) - 1; const n = id + d + (i || ''); node.set(n, [q.x, q.y]); return n; }); }
for (const p of pairs) if (!p.o) { const d = p.k.slice(-1) === 'N' ? 'S' : 'N', w = chain(p.b, p.a, d); if (w) p.ref = line(w, d); }
const wide = (id) => { const p = plans[id]; return p && p.t === 4 && !p.i && p.s === 2 && sub.stops[id].z > -1.5; }; /* four tracks with platforms beside them: the local trains stop at the outer two */ for (const p of pairs) p.out = !p.x && (wide(p.a) || wide(p.b));
const deep = (id) => !!plans[id]?.v;
/** The two tracks for a pair of directions: at every point one of the possible pairs, the whole way at the least cost. `ends`: where the stops ask for them. */
function choose(p, ends) {
  const P = sample(E[p.k][2]), S = p.o ? first[p.o] : p.ref; let g = P.map((q) => (S ? beside(q, S) : null)); const known = g.filter((v) => v !== null).length; if (S && known) for (let i = 0, l = null; i < g.length; i++) { if (g[i] !== null) l = g[i]; else { let j = i; while (j < g.length && g[j] === null) j++; g[i] = l === null ? g[j] : j < g.length ? l + ((g[j] - l) * 1) / (j - i + 1) : l; l = g[i]; } }
  const tr = P.map((q) => across(q.x, q.y, q.z, q.dx, q.dy)), one = P.map((q, i) => { const l = tr[i]; const c = l.filter((v) => Math.abs(v) < 9.6); if (p.o && (g[i] === null || Math.abs(g[i]) > 1.3)) return 0; if (p.x && c.length === 3 && Math.abs(c[1]) < 1.6 && c[0] < -2.5 && c[2] > 2.5) return 1; if (!p.o) return 0; const far = l.filter((v) => Math.abs(v) < 14); if (q.z > -1.5 && far.length === 1 && Math.abs(far[0]) < 1.3) return /^S0/.test(p.a) ? 1 : 0; if (q.z < -1.5 && far.length < 2 && deep(p.a) && deep(p.b)) return 2; return 0; });
  /* a short piece of another opinion inside does not count */ for (const w of [1, 2]) if (one.filter((v) => v === w).length > one.length * 0.55) for (let i = 0; i < one.length; i++) if (!one[i] && Math.abs(g[i] ?? 9) < NEAR) one[i] = w;
  const opts = P.map((q, i) => {
    const l = tr[i], N = l.slice(), O = l.slice(), a0 = 0, b0 = g[i]; if (!l.some((v) => Math.abs(v) < 0.7)) N.push(0); const free = new Set(l.some((v) => Math.abs(v) < 0.7) ? [] : [0]);
    if (b0 === null) return N.map((v) => ({ n: v, s: null, c: Math.abs(v) * 0.06 + (free.has(v) ? 0.12 : 0) }));
    const fs = new Set(); if (!p.o) O.splice(0, 99, b0); else if (!l.some((v) => Math.abs(v - b0) < 0.7)) { O.push(b0); fs.add(b0); } const c = [], mid = (a0 + b0) / 2; const two = l.filter((v) => v > Math.min(a0, b0) - 10 && v < Math.max(a0, b0) + 10);
    for (const n of N) for (const s of O) { const gap = n - s; let v = (Math.abs(n) + Math.abs(s - b0)) * 0.06 + (free.has(n) ? 0.12 : 0) + (fs.has(s) ? 0.12 : 0); if (one[i] && Math.abs(gap) < 1.3) v -= 0.1; else if (gap < (gap > 2.4 && Math.abs(n) < 0.7 && Math.abs(s - b0) < 0.7 ? 2.4 : NEAR)) v += 2.5 + (NEAR - gap) * 0.3; if (!p.x && gap >= NEAR && (p.out || (Math.abs(b0) < NEAR && two.length <= 4))) { if (l.some((t) => t > n + 2.5 && t < n + 9.2)) v += 0.6; if (l.some((t) => t < s - 2.5 && t > s - 9.2)) v += 0.6; } if (gap > 14) v += (gap - 14) * 0.1; c.push({ n, s, c: v }); }
    if (Math.abs(b0) < NEAR) c.push(p.o ? { n: mid + WIDE / 2, s: mid - WIDE / 2, c: two.length > 1 && two[two.length - 1] - two[0] > NEAR ? 2 : 0.9 } : { n: b0 + WIDE, s: b0, c: 0.9 }); return c;
  });
  if (ends) for (const i of [0, P.length - 1]) { const e = ends[i ? 1 : 0]; opts[i] = [{ n: e[0], s: g[i] === null ? null : g[i] - e[1], c: 0 }]; }
  const jump = (a, b) => Math.max(0, Math.abs(a - b) - 0.6), J = 1.1; let cost = opts[0].map((o) => o.c), back = [];
  for (let i = 1; i < opts.length; i++) { const nx = [], bk = []; for (const o of opts[i]) { let m = 1e9, w = 0; opts[i - 1].forEach((q, j) => { const t = cost[j] + J * (jump(o.n, q.n) + (o.s === null || q.s === null ? 0 : jump(o.s - g[i], q.s - g[i - 1]))); if (t < m) { m = t; w = j; } }); nx.push(m + o.c); bk.push(w); } cost = nx; back.push(bk); }
  let j = cost.indexOf(Math.min(...cost)); const way = [j]; for (let i = back.length - 1; i >= 0; i--) way.unshift((j = back[i][j]));
  const n = way.map((w, i) => opts[i][w].n), s = way.map((w, i) => (opts[i][w].s === null ? 0 : g[i] - opts[i][w].s)); /* both: metres to the own right */
  if (S) for (let i = ends ? 1 : 0; i < n.length - (ends ? 1 : 0); i++) { const gap = g[i] === null ? 9 : n[i] - g[i] + s[i], d = one[i] ? 0 : Math.max(0, NEAR + 0.1 - gap); if (d < 1.2) { n[i] += p.o ? d / 2 : d; if (p.o) s[i] += d / 2; } } /* tracks that the map draws closer than two trains can pass */
  return { P, g, one, n, s };
}
const tight = (p) => { const P = sample(E[p.k][2]), S = p.o ? E[p.o][2] : p.ref; if (!S) return 0; let n = 0; for (const q of P) { const g = beside(q, S); if (g !== null && g > -NEAR) n++; } return n * STEP; };
/** Where a stop's train stands after the shift, as a vote of one edge. */
const vote = (k, end, sh, w) => { if (!k) return; const n = name[k][end]; (votes.get(n) || votes.set(n, []).get(n)).push([sh, w]); };
const dirAt = (f, end) => { const P = sample(f); return P[end ? P.length - 1 : 0]; };
for (const p of pairs) if (!p.o && !p.x) for (const e of [0, 1]) { /* one direction alone, on the middle one of three tracks */ const q = dirAt(first[p.k], e), c = across(q.x, q.y, q.z, q.dx, q.dy).filter((v) => Math.abs(v) < 10); if (q.z > -1.5 && c.length === 3 && Math.abs(c[1]) < 0.9) vote(p.k, e, c[2], 3); }
for (const p of pairs) if (!p.x) for (const [k, i] of [[p.k, 0], [p.o, 1]]) if (k) for (const e of [0, 1]) { if (!wide([p.a, p.b][i ? 1 - e : e])) continue; const q = dirAt(first[k], e); let o = 0; for (const v of across(q.x, q.y, q.z, q.dx, q.dy)) if (v > o + 2.5 && v < o + 9.6) o = v; if (o) vote(k, e, o, 3); }
for (const p of pairs) { p.tight = tight(p); if (p.tight < 12) continue; const r = choose(p), n = r.P.length, m = Math.min(n, 3), w = (p.x ? 0.2 : 1); const near = (i) => r.one[i] ? 0 : 1;
  for (const [e, i, l] of [[0, 0, [0, m]], [1, n - 1, [n - m, n]]]) { const close = r.g.slice(...l).filter((v) => v !== null && v > -NEAR).length / m; if (close < 0.25 || !near(i)) { vote(p.k, e, 0, 0.35 * w); vote(p.o, 1 - e, 0, 0.35 * w); continue; } const q = r.P[i], c = across(q.x, q.y, q.z, q.dx, q.dy).filter((v) => Math.abs(v) < 10); if (!p.x && p.o && c.length === 3 && Math.abs(c[1]) < 0.9 && Math.abs(r.g[i] ?? 9) < 1) { /* three tracks: the local trains have the outer two */ vote(p.k, e, c[2], 3); vote(p.o, 1 - e, r.g[i] - c[0], 3); continue; }
    vote(p.k, e, r.n[i], w * (0.5 + close)); vote(p.o, 1 - e, r.s[i], w * (0.5 + close)); } }
const moved = new Map(); for (const [k, v] of votes) { let best = 0, bw = -1; for (const [s] of v) { const w = v.filter((q) => Math.abs(q[0] - s) < 1).reduce((a, q) => a + q[1], 0); if (w > bw) { bw = w; best = s; } } const g = v.filter((q) => Math.abs(q[0] - best) < 1), s = g.reduce((a, q) => a + q[0] * q[1], 0) / g.reduce((a, q) => a + q[1], 0); if (Math.abs(s) > 0.12) moved.set(k, s); }
/* the platform of a stop points one way for all edges that meet there: the shift becomes a place */
const place = new Map(); for (const [k, s] of moved) { let dx = 0, dy = 0; for (const e in E) for (const i of [0, 1]) if (name[e][i] === k) { const P = dirAt(first[e], i); dx += P.dx; dy += P.dy; } const L = Math.hypot(dx, dy) || 1, n = node.get(k); place.set(k, [n[0] + (dy / L) * s, n[1] - (dx / L) * s]); }
const at = (k, end) => { const f = first[k], q = place.get(name[k][+end]), P = dirAt(f, end); return q ? (q[0] - P.x) * P.dy - (q[1] - P.y) * P.dx : 0; };
/** Moves a line to its right by sh (at the points s), with changes of track drawn out to a curve, and leaves away what it does not need. */
function shift(k, s, sh, z = null) {
  const f = first[k], P = sample(f), L = P[P.length - 1].s, get = (v, arr) => { let i = 1; while (i < s.length - 1 && s[i] < v) i++; const t = Math.max(0, Math.min(1, (v - s[i - 1]) / (s[i] - s[i - 1] || 1))); return arr[i - 1] + (arr[i] - arr[i - 1]) * t; };
  const q = sh.slice(), n = q.length, ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)); for (let i = 1; i < n; i++) { const j = sh[i] - sh[i - 1]; if (Math.abs(j) < 0.7) continue; const c = (s[i] + s[i - 1]) / 2, r = Math.min(24 + Math.abs(j) * 5, L / 2 - 1), c1 = Math.max(r, Math.min(L - r, c)); for (let m = 0; m < n; m++) q[m] += j * (ease((s[m] - c1 + r) / (2 * r)) - (m >= i ? 1 : 0)); }
  const a = q[0], b = q[n - 1], w = 3, o = q.map((_, i) => { let t = 0, u = 0; const e = Math.min(w, i, n - 1 - i); for (let m = -e; m <= e; m++) { const h = 1 + Math.cos((Math.PI * m) / (e + 1)); t += q[i + m] * h; u += h; } return t / u; }); o[0] = a; o[n - 1] = b;
  const pts = P.map((p) => { const v = get(p.s, o); return [p.x + p.dy * v, p.y - p.dx * v, p.z]; }), kA = place.get(name[k][0]), kB = place.get(name[k][1]); 
  for (const e of [0, 1]) { /* the end of the line meets the place of the stop without a corner */ const Q = e ? pts.slice().reverse() : pts, A = Q[0], id = e ? kB : kA; if (!id) continue; const x = id[0] - A[0], y = id[1] - A[1]; let d = 0; for (let i = 0; i < Q.length && d < 45; i++) { const t = 1 - ease(d / 45), l = i + 1 < Q.length ? Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]) : 99; Q[i][0] += x * t; Q[i][1] += y * t; d += l; } }
  return thin(pts);
}
/** Fewer points: what lies within 9 cm of the straight line between its neighbours goes (height counted three times). */
function thin(p) { const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const go = (a, b) => { let m = 0.09, w = -1; const A = p[a], B = p[b], d = [B[0] - A[0], B[1] - A[1], (B[2] - A[2]) * 3], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1; for (let i = a + 1; i < b; i++) { const v = [p[i][0] - A[0], p[i][1] - A[1], (p[i][2] - A[2]) * 3], t = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / L, e = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t); if (e > m) { m = e; w = i; } } if (w < 0 && Math.sqrt(L) > 160) w = (a + b) >> 1; if (w > 0) { keep[w] = 1; go(a, w); go(w, b); } }; go(0, p.length - 1); const o = []; p.forEach((q, i) => { if (keep[i]) o.push(...q.map((v) => +v.toFixed(1))); }); return o; }
let done = 0; const why = {};
for (const p of pairs) {
  const eN = [at(p.k, 0), at(p.k, 1)], eS = p.o ? [at(p.o, 1), at(p.o, 0)] : [0, 0], touch = [...eN, ...eS].some((v) => Math.abs(v) > 0.05); if (p.tight < 12 && !touch && (p.o || !p.x)) continue;
  const r = choose(p, [[eN[0], eS[0]], [eN[1], eS[1]]]), c = [1, 2].map((w) => r.one.filter((v) => v === w).length); for (const w of [1, 2]) if (c[w - 1] * STEP > 60 || c[w - 1] > r.one.length / 2) { why[p.k] = w; if (p.o) why[p.o] = w; }
  const s = r.P.map((q) => q.s); if (r.n.some((v) => Math.abs(v) > 0.12)) { E[p.k][2] = shift(p.k, s, r.n); done++; }
  if (p.o && r.s.some((v) => Math.abs(v) > 0.12)) { const f = first[p.o], d = len(f), L = d[d.length - 1], n = r.P.length, sS = [], hS = []; let last = L + 1; r.P.forEach((q, i) => { /* the same place, measured along the other direction */ const g = r.g[i] ?? 0, x = q.x + q.dy * g, y = q.y - q.dx * g; let b = 1e9, t = 0; for (let j = 0; j + 3 < f.length; j += 3) { const dx = f[j + 3] - f[j], dy = f[j + 4] - f[j + 1], u = Math.max(0, Math.min(1, ((x - f[j]) * dx + (y - f[j + 1]) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(f[j] + dx * u - x, f[j + 1] + dy * u - y); if (e < b) { b = e; t = d[j / 3] + Math.hypot(dx, dy) * u; } } if (i === 0) t = L; if (i === n - 1) t = 0; if (t < last - 0.01) { last = t; sS.unshift(t); hS.unshift(r.s[i]); } }); if (sS[0] > 0) { sS.unshift(0); hS.unshift(r.s[n - 1]); } hS[0] = r.s[n - 1]; E[p.o][2] = shift(p.o, sS, hS); done++; }
}
/* trains that skip stations but ran on the local track still do */
const mid = { ...why }; let joined = 0;
for (const k in E) { if (!E[k][1]) continue; const [a, b, d] = k.split('>'), w = chain(a, b, d); if (!w || w.length < 3) continue; const old = line(w, d, first), now = line(w, d);
  const P = sample(first[k]), off = P.filter((q) => { const v = beside(q, old); return v === null || Math.abs(v) > 1.5; }).length / P.length; const same = w.slice(0, -1).every((x, i) => { const e = `${x}>${w[i + 1]}>${d}`; return E[e][2].length === first[e].length && E[e][2].every((v, j) => v === first[e][j]); }); const side = E[k][2][2] > 3 && (w.length === 3 || [a, b].some((i) => plans[i]?.i === 0 && plans[i].t === 3)); /* one stop left out, or a stop with platforms at the outer tracks only */ if (side ? mid[k] || !same : off < 0.12 && !same) { E[k][2] = now; delete why[k]; delete why[`${b}>${a}>${d === 'N' ? 'S' : 'N'}`]; joined++; } }
for (const k in E) { E[k].length = 3; if (why[k]) E[k].push(why[k]); }
fs.writeFileSync(process.argv[2] || new URL('subway.json', HERE), JSON.stringify(sub)); console.log(`${done} edges moved, ${joined} hops on the local track, ${moved.size} stops moved, one place for both: ${Object.values(why).filter((v) => v === 1).length} on one track, ${Object.values(why).filter((v) => v === 2).length} stacked`);
