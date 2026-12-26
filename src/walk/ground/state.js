// The state of the ground around one block, as numbers a shader can look up: how the street runs, where its lanes lie, what the sidewalk is made of, where water would stand and where the asphalt is tired.
import { paving, rating, setts } from '../pave.js';
import { lanesOf, TN } from '../build.js';
import { PT } from '../survey.js';
import { WALK, zone, walkOf, kerbOf, crowdOf, parkside } from './where.js';

export const LOT = 7.62; // metres of sidewalk one owner looks after: five flags
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483587 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** The same soft noise for a whole block of points: its corners are worked out once instead of four times for every point. */
const softly = (gx, gy, size, k, S) => { const i0 = Math.floor(gx / size), j0 = Math.floor(gy / size), w = Math.floor((gx + S) / size) - i0 + 3, m = Math.floor((gy + S) / size) - j0 + 3, C = new Float64Array(w * m); for (let j = 0; j < m; j++) for (let i = 0; i < w; i++) C[j * w + i] = hash(i0 + i, j0 + j, k);
  return (gx2, gy2) => { const x = gx2 / size, y = gy2 / size, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (j - j0) * w + i - i0, a = C[q], b = C[q + 1], c = C[q + w], d = C[q + w + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));

/** What belongs to a street as a whole: its district, the kerbs left and right, how worn it is. Worked out once. */
export function character(e, x0, y0) {
  if (e.look) return e.look; const p = e.pts, m = p.length, x = p[(m >> 2) * 2] + x0, y = p[(m >> 2) * 2 + 1] + y0, z = zone(x, y), no = Math.round((p[0] + x0) * 3) ^ Math.round((p[1] + y0) * 5), q = [hash(no, 1), hash(no, 2)], L = lanesOf(e), D = L.lanes, a = D.length ? Math.max(...D.map((l) => l.o + l.w / 2)) : e.w / 2, b = D.length ? Math.min(...D.map((l) => l.o - l.w / 2)) : -e.w / 2;
  return (e.look = { no, z, q, kerbs: q.map((r, i) => kerbOf(z, e.rank, hash(no, 5, i))), crowd: crowdOf(z, e.rank, x, y), rate: rating(e.info, x, y), stone: setts(e.name, (p[0] + p[m - 2]) / 2 + x0, (p[1] + p[m - 1]) / 2 + y0), park: parkside(e.name, x, y), left: a, right: b, lane: (a - b) / Math.max(1, D.length), lanes: D.length });
}
/**
 * Three pictures of n x n points, one above the other, four bytes a point.
 * 1: see paving().   2: how far across its lane the point lies, counted to the left of the direction in 1 (256 = a lane); width of a lane x 50; kind of sidewalk x 32; on the walk how many people pass, on the road (number of the lane + 8) x 16 + how many there are.
 * 3: how low the ground lies (128 = even); tired asphalt, 0 sound .. 255 a net of cracks; leaves and dirt that gather; 255 on a strip between two roads.
 * Also returned: which street each point belongs to.
 */
export function stateMap(F, X, Y, n, h) {
  const N = n * n, own = { e: new Uint16Array(N), s: new Float32Array(N), o: new Float32Array(N), t: new Int8Array(N) }, side = paving(F.net, X, Y, n, h, F.x0, F.y0, own), out = new Uint8Array(N * 12), E = F.net.edges, sv = F.sv, S = (n - 1) * h, green = F.green, road = F.road; out.set(side);
  const i0 = Math.round(X / h), j0 = Math.round(Y / h), deep = (q) => road[(j0 + ((q / n) | 0)) * TN + i0 + (q % n)], leafy = (x, y, r) => { for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const i = i0 + Math.round((x + dx) / h), j = j0 + Math.round((y + dy) / h); if (i >= 0 && j >= 0 && i < TN && j < TN && green[j * TN + i] > 0.6) return true; } return false; };
  const g0 = X + F.x0, h0 = Y + F.y0, n1 = softly(g0, h0, 6.3, 1, S), n2 = softly(g0, h0, 2.9, 2, S), n3 = softly(g0, h0, 9, 3, S), n4 = softly(g0, h0, 11, 4, S), n5 = softly(g0, h0, 14, 5, S), n6 = softly(g0, h0, 4.3, 6, S);
  for (let q = 0; q < N; q++) {
    const a = N * 4 + q * 4, b = N * 8 + q * 4, x = (q % n) * h, y = ((q / n) | 0) * h, gx = x + X + F.x0, gy = y + Y + F.y0, d = deep(q), no = own.e[q]; out[b] = 128; if (!no) { out[a + 1] = 160; out[a] = 46; out[a + 3] = 40; continue; }
    const e = E[no - 1], C = character(e, F.x0, F.y0), left = own.o[q] > 0, at = (own.t[q] > 0 ? own.o[q] - C.right : C.left - own.o[q]) / C.lane, no2 = Math.max(-8, Math.min(7, Math.floor(at))); out[a] = Math.floor((at - Math.floor(at)) * 256); out[a + 1] = byte(C.lane * 50); out[a + 3] = d < 0 ? (no2 + 8) * 16 + Math.min(15, C.lanes) : byte(C.crowd * 255);
    if (d > -h * 1.5) { const lot = Math.floor(own.s[q] / LOT); out[a + 2] = (C.park && leafy(x, y, 11) ? WALK.hex : walkOf(C.z, e.name, e.rank, hash(C.no, lot, left ? 3 : 4), C.q[left ? 0 : 1])) * 32; }
    // the road sags where it is old and along the gutter, and is highest in the middle of the street
    const old = Math.max(0, Math.min(1, (9 - C.rate) / 4)), D = -d, sag = n1(gx, gy) * 0.6 + n2(gx, gy) * 0.4, gut = Math.max(0, 1 - Math.max(0, D) / 2.6) * (0.3 + 0.7 * n3(gx, gy));
    out[b] = d < 0 ? byte(128 + (sag - 0.56) * (90 + 150 * old) + gut * 70 - Math.min(1, D / 6) * 22) : byte(128 + (sag - 0.6) * 130);
    out[b + 1] = byte(255 * Math.max(0, (n4(gx, gy) * 0.7 + n6(gx, gy) * 0.3 - 0.74 + 0.27 * old) * 2.6 * (0.25 + old))); out[b + 2] = byte(255 * (0.25 + 0.35 * n5(gx, gy)));
  }
  // a strip between two roads: its flags lie in straight rows from end to end and do not turn towards the nearer kerb
  for (let q = 0; q < N; q++) { const d = deep(q); if (d <= 0 || d > 8) continue; const i = q % n, j = (q / n) | 0, th = (side[q * 4] / 256) * Math.PI, ax = -Math.sin(th), ay = Math.cos(th); let w = 0; for (const s of [1, -1]) { let k = 1; for (; k < 12; k++) { const u = i0 + i + Math.round(ax * k * s), v = j0 + j + Math.round(ay * k * s); if (u < 0 || v < 0 || u >= TN || v >= TN) k = 99; else if (road[v * TN + u] < 0) break; } w += k; } if (w > 12) continue; for (let v = Math.max(0, j - 1); v <= Math.min(n - 1, j + 1); v++) for (let u = Math.max(0, i - 1); u <= Math.min(n - 1, i + 1); u++) out[N * 8 + (v * n + u) * 4 + 3] = 255; }
  const add = (cx, cy, r, c, v) => { const x = cx - X, y = cy - Y; if (x < -r || y < -r || x > S + r || y > S + r) return; for (let j = Math.max(0, Math.ceil((y - r) / h)); j <= Math.min(n - 1, (y + r) / h); j++) for (let i = Math.max(0, Math.ceil((x - r) / h)); i <= Math.min(n - 1, (x + r) / h); i++) { const k = 1 - Math.hypot(i * h - x, j * h - y) / r; if (k > 0) { const o = N * 8 + (j * n + i) * 4 + c; out[o] = byte(out[o] + v * Math.min(1, k * 1.6)); } } };
  if (sv) {
    for (const q of sv.points) if (q.kind === PT.basin) { add(q.x, q.y, 5, 0, 26); add(q.x, q.y, 2.6, 0, -40); } else if (q.kind === PT.shelter) for (const k of [-5, 0, 5]) add(q.x + k * 0.7, q.y + k * 0.7, 9, 1, 60); // just at the inlet it runs off; where buses brake the asphalt gives way
    for (const q of F.geo?.ramps || []) add((q.A[0] + q.B[0]) / 2, (q.A[1] + q.B[1]) / 2, 3.2, 0, 62); // everybody knows the puddle at the foot of the ramp
    for (const q of sv.trees) add(q.x, q.y, 5.5, 2, 130);
  }
  for (const e of E) for (const k of [0, 1]) if (e.stop && e.look && (k ? e.b : e.a).cross) { const st = e.stop[k], dir = k ? -1 : 1; for (const s of [2, 7, 12, 17]) { const at = st + dir * s; if (at < 0 || at > e.len) continue; let i = 1; while (i < e.s.length - 1 && e.s[i] < at) i++; const f = (at - e.s[i - 1]) / (e.s[i] - e.s[i - 1] || 1), x = e.pts[i * 2 - 2] + (e.pts[i * 2] - e.pts[i * 2 - 2]) * f, y = e.pts[i * 2 - 1] + (e.pts[i * 2 + 1] - e.pts[i * 2 - 1]) * f; add(x, y, e.w / 2 + 1, 1, (e.rank >= 2 ? 40 : 16) * (e.look.rate < 8.6 ? 1 : 0)); } }
  return { map: out, own };
}
