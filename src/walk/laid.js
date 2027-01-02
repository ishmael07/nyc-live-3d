// Streets that the map lays over each other: beside a wide roadway its own turning lanes once more, the arms of a fork still as wide as the whole road, two carriageways of a highway half a lane too near to each other.
// Whoever drives on the one is not in the row of those on the other, so they stood beside each other in one lane and wedged themselves in. Here every such lane is left to one of the two. Nothing is drawn by this: only who drives where. No three.js in here.
const { abs, max, cos, sin, atan2, floor } = Math;
const NEAR = 2 /* metres between the middles of two lanes: less, and two cars do not fit beside each other */, STEP = 5;
const wayOf = (e, d) => e.ways[d > 0 ? 0 : 1], P = [0, 0, 0, 0, 0], Z = [0, 0, 0, 0, 0];
/** The middle of a street every five metres: x, y, the way it runs (cosine, sine), its height. Asked once and kept: every street is held against dozens of others. */
const SEEN = new WeakMap(), middle = (e, at, u0, u1) => { const o = SEEN.get(e); if (o && o.u0 === u0 && o.u1 === u1) return o.A; const A = []; for (let s = u0; s <= u1; s += STEP) { at(e, 1, 0, s, P); A.push(P[0], P[1], cos(P[2]), sin(P[2]), P[3] || 0); } SEEN.set(e, { u0, u1, A }); return A; };
/** What the one covers of the other, both ways at once. at: the place on a street (traffic.js), from, to: where on e lanes count at all. Gives null, or per direction of e: { e, d, f, d2, hits: [lane of e, lane of f, number of the step], side: how far e lies left of f at most, seen as they drive }. both: those who come towards each other too (anti). */
export function over(e, f, at, reach = (g) => [2, g.len - 2], both = false) {
  const A = f.pts, n = f.s.length, B = f.src, C = f.box2, off = max(0, e.w / 2 - 4), [u0, u1] = reach(e), [v0, v1] = reach(f), wide = (e.w + f.w) / 2 + 2; let R = null; if (u1 - u0 < 8 || v1 - v0 < 8) return null; const M = middle(e, at, u0, u1);
  for (let s = u0, k = 0; s <= u1; s += STEP, k++) {
    const x = M[k * 5], y = M[k * 5 + 1]; if (B && (x < B.x0 - wide || x > B.x1 + wide || y < B.y0 - wide || y > B.y1 + wide)) continue; if (C && (x < C[0] - off || x > C[2] + off || y < C[1] - off || y > C[3] + off)) continue; let best = 40, o = 0, c = 0, z = 0; for (let j = 0; j + 1 < n; j++) { const ax = A[j * 2], ay = A[j * 2 + 1], dx = A[j * 2 + 2] - ax, dy = A[j * 2 + 3] - ay, l = f.s[j + 1] - f.s[j]; if (l < 0.01) continue; const t = ((x - ax) * dx + (y - ay) * dy) / l; if (t < -0.5 || t > l + 0.5 || f.s[j] + t < v0 || f.s[j] + t > v1) continue; const q = ((y - ay) * dx - (x - ax) * dy) / l; if (abs(q) < best) { best = abs(q); o = q; c = (dx * M[k * 5 + 2] + dy * M[k * 5 + 3]) / l; z = f.s[j] + t; } }
    if (best === 40 || abs(c) < 0.9) continue; for (const d of [1, -1]) for (const anti of both ? [false, true] : [false]) { const E = wayOf(e, d), d2 = c > 0 !== anti ? d : -d, F = wayOf(f, d2); if (!E.length || !F.length) continue; const r = ((R ||= {})[anti ? d * 2 : d] ||= { e, d, f, d2, anti, hits: [], side: 0 }), left = o * d2; if (abs(left) > abs(r.side)) r.side = left; if (best > wide) continue; if (e.z || f.z) { at(f, 1, 0, z, Z); if (abs(M[k * 5 + 4] - (Z[3] || 0)) > 2.4) continue; } const sg = c > 0 ? 1 : -1; for (const l of E) for (const m of F) if (abs(o + l.o * sg - m.o) < NEAR) r.hits.push(l, m, k); }
  } return R && Object.values(R).some((r) => r.hits.length) ? R : null;
}
/** Metres that these two lanes lie on each other. */
const long = (r, l, m) => { let n = 0; for (let i = 0; i < r.hits.length; i += 3) if (r.hits[i] === l && r.hits[i + 1] === m) n++; return n * STEP; };
/** Shares the lanes out between two streets that lie side by side: the left one gives up its rightmost ones, the right one its leftmost, by turns, until none lies on another. Each keeps one at least. most: so many metres on each other are a fork or a merging, as it should be. Gives how many lanes went. */
export function share(r, most) {
  let gone = 0; for (let turn = 0; turn < 16; turn++) {
    const E = wayOf(r.e, r.d), F = wayOf(r.f, r.d2), le = new Set(), lf = new Set(); for (const l of E) for (const m of F) if (long(r, l, m) >= most) { le.add(l); lf.add(m); } if (!le.size) return gone; if (E.length < 2 && F.length < 2) return gone;
    const mine = F.length < 2 || (E.length > 1 && (E.length > F.length || (E.length === F.length && (!!r.e.link !== !!r.f.link ? r.e.link : r.e.len < r.f.len)))), W = mine ? E : F, L = mine ? le : lf, low = !r.anti && mine === r.side >= 0 /* the lane that lies nearer to the other; of those who come towards each other each gives up his leftmost */, G = W.filter((l) => L.has(l) && !l.bus), of = G.length ? G : W.filter((l) => L.has(l)), out = low ? of[0] : of[of.length - 1];
    const left = W.filter((l) => l !== out), g = mine ? r.e : r.f; g.ways[(mine ? r.d : r.d2) > 0 ? 0 : 1] = left; gone++;
  } return gone;
}
/** Is the net still whole without this street? Whoever comes to its beginning has to get on, and whoever drives on behind its end has to come from somewhere. */
function spare(g, e, at) {
  const ends = (n) => { const L = []; for (const [, f] of g.big) if (f !== e) { if (f.a === n) L.push([f, 1]); if (f.b === n) L.push([f, -1]); } return L; }, away = (f, d) => { at(f, d, 0, 0, P); return P[2]; };
  for (const d of [1, -1]) { if (!wayOf(e, d).length) continue; const p = d > 0 ? e.a : e.b, n = d > 0 ? e.b : e.a, I = ends(p), O = ends(n);
    for (const [f, k] of I) { if (!wayOf(f, -k).length) continue; const back = away(f, k); if (!I.some(([q, m]) => { if (q === f || !wayOf(q, m).length) return false; const a = away(q, m) - back; return abs(atan2(sin(a), cos(a))) > 0.95; })) return false; }
    for (const [f, k] of O) { if (!wayOf(f, k).length) continue; if (!O.some(([q, m]) => q !== f && wayOf(q, -m).length)) return false; } } return true;
}
/** One square of the map: first the streets that lie on others from end to end go, as long as the net stays whole, then the lanes that are left are shared out. */
export function clean(g, at, reach) { const w = cleaning(g, at, reach); for (;;) { const r = w.next(); if (r.done) return r.value; } }
/** The same in small pieces, one street at a time (traffic.js: prepare). */
export function* cleaning(g, at, reach) {
  const pairs = [], B = g.big; for (let i = 0; i < B.length; i++) { const e = B[i][1], b = e.box2; if (e.inner) continue; for (let j = i + 1; j < B.length; j++) { const f = B[j][1], c = f.box2; if (f.inner || b[0] > c[2] - 6 || b[2] < c[0] + 6 || b[1] > c[3] - 6 || b[3] < c[1] + 6) continue; const R = over(e, f, at, reach, true); if (!R) continue; const Q = over(f, e, at, reach, true); pairs.push([e, f, R, Q]); } yield; }
  if (!pairs.length) return 0; const dead = new Set(), by = new Map(); for (const [e, f, R, Q] of pairs) for (const [x, S] of [[e, R], [f, Q]]) if (S) for (const r of Object.values(S)) if (r.hits.length) (by.get(x) || by.set(x, []).get(x)).push(r); let gone = 0;
  const covered = (e) => { let all = 0, on = 0; const [u0, u1] = reach(e), n = floor((u1 - u0) / STEP) + 1; for (const d of [1, -1]) for (const l of wayOf(e, d)) { const S = new Set(); for (const r of by.get(e)) if (r.d === d && !r.anti && !dead.has(r.f)) for (let i = 0; i < r.hits.length; i += 3) if (r.hits[i] === l) S.add(r.hits[i + 2]); if (S.size < n * 0.7) return 0; on += S.size; all += n; } return on / max(1, all) > 0.75 ? on * STEP : 0; };
  const known = new Map(); for (;;) { let best = null, bm = 0; for (const e of by.keys()) { if (dead.has(e)) continue; let m = known.get(e); if (m === undefined) known.set(e, (m = covered(e))); if (m > bm && spare(g, e, at)) { bm = m; best = e; } } if (!best) break; gone += best.ways[0].length + best.ways[1].length; best.ways = [[], []]; dead.add(best); for (const r of by.get(best)) known.delete(r.f); yield; } yield;
  for (const [e, f, R] of pairs) if (!dead.has(e) && !dead.has(f)) for (const r of Object.values(R)) if (r.hits.length) { const from = (q, d) => (d > 0 ? q.a : q.b), to = (q, d) => (d > 0 ? q.b : q.a); gone += share(r, from(e, r.d) === from(f, r.d2) && !r.anti ? 40 /* a fork: they come from one row of cars and part again */ : from(e, r.d) === to(f, r.d2) || to(e, r.d) === from(f, r.d2) || to(e, r.d) === to(f, r.d2) ? 20 : 12); yield; } return gone;
}
/** The same for the raised roads, the tunnels and the highways, whose net is that of the whole city: only those near by, a few in every picture, each two once. Gives a function (net) → through with it? busy: does somebody drive there just now? Then the two are passed over, for the lane must not move under a car: nobody comes back to them by himself, they are looked at again only when the list of those near by (u.big) is made anew, on the way to somewhere else. */
export function createForks({ at, busy }) {
  const done = new Set(); let asked = null, i = 0; return (u) => {
    if (asked !== u.big) { asked = u.big; i = 0; } const L = u.big; let work = 0; for (; i < L.length; i++) { if (work > 20000) return false; const [a, e] = L[i], A = e.src; work += L.length; for (let j = i + 1; j < L.length; j++) {
      const [b, f] = L[j], B = f.src; if (A.x0 > B.x1 + 6 || A.x1 < B.x0 - 6 || A.y0 > B.y1 + 6 || A.y1 < B.y0 - 6) continue; const k = a * 16384 + b; if (done.has(k)) continue; if (busy(a) || busy(b)) continue; done.add(k); work += (e.len / STEP) * f.s.length; const R = over(e, f, at, undefined, true); if (R) for (const r of Object.values(R)) if (r.hits.length) share(r, r.anti ? STEP : 20); /* those who come towards each other too: where the two roadways of the expressway begin to climb over each other at Joralemon Street, the left lane of the one lay in that of the other, and both stood nose to nose for ever */
    } } return true;
  };
}
/** From where to where a street lies within R metres of a place, seen as they drive in direction d. */
function stretch(f, d, x, y, R) {
  let lo = 1e9, hi = -1e9; const A = f.pts; for (let j = 0; j + 1 < f.s.length; j++) { const ax = A[j * 2], ay = A[j * 2 + 1], l = f.s[j + 1] - f.s[j]; if (l < 1e-6) continue; const dx = (A[j * 2 + 2] - ax) / l, dy = (A[j * 2 + 3] - ay) / l, t = (x - ax) * dx + (y - ay) * dy, o = (y - ay) * dx - (x - ax) * dy; if (abs(o) > R) continue; const w = Math.sqrt(R * R - o * o), t0 = max(0, t - w), t1 = Math.min(l, t + w); if (t0 > t1) continue; lo = Math.min(lo, f.s[j] + t0); hi = max(hi, f.s[j] + t1); }
  return d > 0 ? [lo, hi] : [f.len - hi, f.len - lo];
}
/** Where the map knows neither a light nor a stop sign, it lets every street end in the middle of the corner, and whoever waited there stood in the way of those he waited for (66 cars under the el at Queens Plaza). Here the line to wait at is moved back as far as it takes to leave the ways of the others free, twenty-six metres at most. */
export function* lines(g, at) {
  const into = g.nodes.map(() => []), W = [], q = [0, 0, 0, 0, 0], h = [0, 0, 0, 0, 0]; for (const [i, e] of g.big) for (const d of [1, -1]) if (wayOf(e, d).length) into[d > 0 ? e.b : e.a].push([e, d, i]);
  for (const [n, I] of into.entries()) { const nd = g.nodes[n]; if (I.length < 2 || nd.signal || nd.stops || nd.cross) continue; for (const [e, d] of I) { yield;
    if (e.inner || e.up || e.len < 16 || (d > 0 ? e.len - e.stop[1] : e.stop[0]) > 1) continue; at(e, d, 0, e.len, h); const a = h[2]; W.length = 0;
    for (const [f, k] of I) { if (f === e) continue; at(f, k, 0, f.len, q); const b = q[2]; if (cos(b - a) > 0.9) continue; for (const l of wayOf(f, k)) for (let u = 0; u < 16 && u < f.len; u += 1.5) { at(f, k, l.o, f.len - u, q); W.push(q[0], q[1]); } for (const [j, m] of g.out[n]) { const o = g.edges[j]; if (o === f || !wayOf(o, m).length) continue; at(o, m, 0, 0, q); const t = abs(atan2(sin(q[2] - b), cos(q[2] - b))); if (t > 2.2) continue; for (const l of wayOf(o, m)) for (let u = 0; u < 16 && u < o.len; u += 1.5) { at(o, m, l.o, u, q); W.push(q[0], q[1]); } } }
    if (!W.length) continue; for (const [, f] of g.big) { const b = f.box2; if (f === e || f.inner || f.a === n || f.b === n || nd.x < b[0] - 20 || nd.x > b[2] + 20 || nd.y < b[1] - 20 || nd.y > b[3] + 20) continue; for (const k of [1, -1]) for (const l of wayOf(f, k)) { const [lo, hi] = stretch(f, k, nd.x, nd.y, 27.5 + abs(l.o)); for (let u = max(0, Math.ceil(lo / 1.5)) * 1.5; u <= f.len && u <= hi; u += 1.5) { at(f, k, l.o, u, q); if ((q[0] - nd.x) ** 2 + (q[1] - nd.y) ** 2 < 729 && abs(cos(q[2] - a)) < 0.9) W.push(q[0], q[1]); } } } // nor in the next corner, which may be fifteen metres before this one
    let back = 0; for (; back <= 26 && back < e.len * 0.6; back++) { let free = true; for (const l of wayOf(e, d)) for (const w of [0.9, -0.9]) { at(e, d, l.o, e.len - back, h); const X = h[0] - sin(h[2]) * w, Y = h[1] + cos(h[2]) * w; for (let j = 0; free && j < W.length; j += 2) if ((W[j] - X) ** 2 + (W[j + 1] - Y) ** 2 < 2.56) free = false; } if (free) break; }
    if (back > 0 && back <= 26 && back < e.len * 0.6) { e.stop = [e.stop[0], e.stop[1]]; if (d > 0) e.stop[1] = e.len - back; else e.stop[0] = back; }
  } }
}
