// Roads on more than one level: highways on piers, ramps, cuts, underpasses and tunnels, as ribbons with a height. Read from public/data/walk/levels.bin (scripts/16_levels*). No browser and no three.js in here: the wheels, the feet, the traffic and the tests ask the same numbers.
// The city itself is flat: a road lies at 0. A ribbon says how high its surface runs above that, and what it is built like.
import { hills } from '../../height.js';
const { min, max, abs, hypot, floor, sqrt } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const GROUND = 0, PIERS = 1, FILL = 2, CUT = 3, ROOF = 4, TUBE = 5, GHOST = 6; // lies on the street | on piers | on earth between walls | open cut | cut with a street over it | tunnel | a line for wheels only
export const DEEP = 1.45, SLAB = 1.05, WALL = 0.42; // metres from the surface to the underside of a deck; the street over a cut; how thick the wall of a cut is
/** The great tunnels: name, room above the road in metres (published clearance and a little air), width between the kerbs, how the walls look, and which year. tag as in the file. */
export const TUNNELS = [null,
  { key: 'queens-midtown', name: 'Queens-Midtown Tunnel', year: 1940, high: 4.1, sign: "12'-1\"", limit: 40 },
  { key: 'lincoln', name: 'Lincoln Tunnel', year: 1937, high: 4.15, sign: "13'-0\"", limit: 35 },
  { key: 'holland', name: 'Holland Tunnel', year: 1927, high: 4.0, sign: "12'-6\"", limit: 35 },
  { key: 'carey', name: 'Hugh L. Carey Tunnel', year: 1950, high: 4.1, sign: "12'-1\"", limit: 40 },
  { key: 'park', name: 'Park Avenue Tunnel', year: 1870, high: 3.0, sign: "8'-11\"", limit: 30 },
  { key: 'first', name: 'First Avenue Tunnel', year: 1953, high: 4.3, sign: "13'-6\"", limit: 30 },
  { key: 'battery', name: 'Battery Park Underpass', year: 1949, high: 4.1, sign: "12'-6\"", limit: 40 },
  { key: 'trans', name: 'Trans-Manhattan Expressway', year: 1962, high: 4.7, sign: "14'-6\"", limit: 50 }];
export const roomOf = (e) => TUNNELS[e.tag]?.high || (e.hw ? 4.4 : 4.2);

/** One roadway: pts as three rows of numbers, s metres along, f per piece: how it is built (0..6) | left side << 3 | right side << 5; a side: 0 barrier, 1 joined to its twin, 2 open into another roadway. */
export function edge(o, i) {
  const n = o.x.length, s = new Float32Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + hypot(o.x[k] - o.x[k - 1], o.y[k] - o.y[k - 1]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, lo = 1e9, hi = -1e9; for (let k = 0; k < n; k++) { x0 = min(x0, o.x[k]); x1 = max(x1, o.x[k]); y0 = min(y0, o.y[k]); y1 = max(y1, o.y[k]); lo = min(lo, o.z[k]); hi = max(hi, o.z[k]); }
  return Object.assign(o, { i, s, len: s[n - 1], x0, y0, x1, y1, lo, hi, flat: lo === 0 && hi === 0 });
}
/** `pause`: called now and then while it works, so that no picture waits: see calm() in index.js. */
export async function parse(buffer, pause = null) {
  const d = new Uint8Array(buffer), V = new DataView(d.buffer, d.byteOffset, d.length); if (V.getUint32(0) !== 0x4c564c31) throw new Error('No levels in this file'); const h = V.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(d.subarray(8, 8 + h))), out = []; let p = 8 + h;
  for (let i = 0; i < head.n; i++) {
    if (pause && !(i & 63)) await pause(); const name = head.names[V.getUint16(p, true)], ref = head.refs[d[p + 2]], g = d[p + 3], lanes = d[p + 4], w = d[p + 5] / 10, l = V.getInt8(p + 6), tag = d[p + 7], n = V.getUint16(p + 8, true); let X = V.getInt32(p + 10, true), Y = V.getInt32(p + 14, true); const mph = d[p + 18], nb = d[p + 19]; p += 20;
    const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), f = new Uint8Array(n - 1); for (let k = 0; k < n; k++) z[k] = V.getInt16(p + k * 2, true) / 100; p += n * 2; x[0] = X / 20; y[0] = Y / 20; for (let k = 1; k < n; k++) { X += V.getInt16(p, true); Y += V.getInt16(p + 2, true); p += 4; x[k] = X / 20; y[k] = Y / 20; } f.set(d.subarray(p, p + n - 1)); p += n - 1; const bents = new Uint16Array(nb), feet = d.slice(p, p + nb); for (let k = 0; k < nb; k++) { bents[k] = V.getUint16(p, true); feet[k] = d[p + 2]; p += 3; } if (p - h & 1) p++;
    out.push(edge({ name, ref, one: !!(g & 1), link: !!(g & 2), hw: !!(g & 4), ghost: !!(g & 8), lanes, w, l, tag, mph, x, y, z, f, bents, feet, bridge: null }, i));
  }
  out.signs = head.signs; for (const b in head.over || {}) for (const i of head.over[b]) if (out[i]) out[i].over = b; return out;
}
/** All roads of the city: those of the file, the decks of the great bridges (src/city/spans.js) and what is drawn by hand (`more`: central.js). The file has the bridges too, for as long as one is missing there. */
export function whole(E, list, more = []) {
  const have = new Set(list.map((r) => r.bridge || r.key)), sign = (E.signs || []).map(([i, name, ref]) => [E[i], name, ref]), out = E.filter((e) => !e.over || !have.has(e.over)); out.forEach((e, i) => { e.i = i; }); out.signs = sign.filter(([e]) => e && out[e.i] === e).map(([e, name, ref]) => [e.i, name, ref]); const S = out.signs; out.push(...ofDecks(list, out.length)); for (const e of more) { e.i = out.length; out.push(e); } out.signs = S; return out;
}
/** The carriageways of the great bridges, as src/city/spans.js gives them, in the same shape. */
export function ofDecks(list, from) {
  return list.filter((r) => !r.walk).map((r, k) => { const n = r.pts.length / 3, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), f = new Uint8Array(n - 1); for (let i = 0; i < n; i++) { x[i] = r.pts[i * 3]; y[i] = r.pts[i * 3 + 1]; z[i] = r.pts[i * 3 + 2]; } for (let i = 0; i < n - 1; i++) f[i] = max(z[i], z[i + 1]) > 0.05 ? PIERS : GROUND; return edge({ name: r.name, ref: '', one: r.oneway, link: false, hw: true, ghost: false, lanes: r.lanes, w: r.w, l: 1, tag: 0, mph: 35, x, y, z, f, bents: [], feet: [], bridge: r.bridge || r.key, key: r.key, bike: !!r.bike }, from + k); });
}

/** 0 for what lies on the ground, 1 for what runs over it: the same step as in the shader that leans the cars (walk/hills.js). */
export const ease = (z) => { const t = max(0, min(1, (z - 0.6) / 0.8)); return t * t * (3 - 2 * t); };
const CELL = 20, B = 10; // numbers per piece: x, y, direction x, y, length, height, slope, half the width, kind and sides, metres along the edge
export async function createNet(edges, pause = null) {
  let total = 0; for (const e of edges) total += e.f.length; const E = new Int32Array(total), K = new Int32Array(total), D = new Float32Array(total * B), T = edges.some((e) => e.Z) ? new Float32Array(total * 2).fill(NaN) : null /* over the sea: height and slope (true.js) */, first = new Int32Array(edges.length); let q = 0;
  for (const e of edges) { if (pause && !(e.i & 127)) await pause(); first[e.i] = q; for (let k = 0; k < e.f.length; k++, q++) { const l = e.s[k + 1] - e.s[k] || 1e-6, d = q * B; E[q] = e.i; K[q] = k; D[d] = e.x[k]; D[d + 1] = e.y[k]; D[d + 2] = (e.x[k + 1] - e.x[k]) / l; D[d + 3] = (e.y[k + 1] - e.y[k]) / l; D[d + 4] = l; D[d + 5] = e.z[k]; D[d + 6] = (e.z[k + 1] - e.z[k]) / l; D[d + 7] = e.w / 2; D[d + 8] = e.f[k]; D[d + 9] = e.s[k]; if (e.Z && (e.f[k] & 7) !== GROUND) { T[q * 2] = e.Z[k]; T[q * 2 + 1] = (e.Z[k + 1] - e.Z[k]) / l; } } }
  // which pieces touch a square of 20 m: counted first, then filed; the squares lie in one table over the whole net
  let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9; for (const e of edges) { X0 = min(X0, e.x0); Y0 = min(Y0, e.y0); X1 = max(X1, e.x1); Y1 = max(Y1, e.y1); } X0 -= 40; Y0 -= 40; const NX = Math.ceil((X1 + 40 - X0) / CELL) || 1, NY = Math.ceil((Y1 + 40 - Y0) / CELL) || 1, H = new Int32Array(NX * NY + 1);
  const each = async (fn) => { for (let n = 0; n < total; n++) { if (pause && !(n & 511)) await pause(); const d = n * B, m = D[d + 7] + 1.7, ax = D[d] - X0, ay = D[d + 1] - Y0, ux = D[d + 2], uy = D[d + 3], bx = ax + ux * D[d + 4], by = ay + uy * D[d + 4], i0 = floor((min(ax, bx) - m) / CELL), i1 = floor((max(ax, bx) + m) / CELL), j0 = floor((min(ay, by) - m) / CELL), j1 = floor((max(ay, by) + m) / CELL), far = m + CELL * 0.71, turned = i1 > i0 && j1 > j0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (turned && abs(((i + 0.5) * CELL - ax) * uy - ((j + 0.5) * CELL - ay) * ux) > far) continue; fn(n, j * NX + i); } } };
  await each((n, c) => { H[c + 1]++; }); for (let i = 0; i < NX * NY; i++) { if (pause && !(i & 0xfffff)) await pause(); H[i + 1] += H[i]; } if (pause) await pause(); const L = new Int32Array(H[NX * NY]), put = H.slice(); await each((n, c) => { L[put[c]++] = n; });
  const hit = { z: 0, key: 0, kind: 0, nx: 0, ny: 0, nz: 1, e: null, k: 0, o: 0, s: 0, ux: 1, uy: 0, grade: 0 }, cell = (x, y) => { const i = floor((x - X0) / CELL), j = floor((y - Y0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; };
  let S = 0, O = 0, Z = 0, W2 = 0, F = 0; // of the piece looked at last: metres along the piece, to the left of it, height there, half its width, kind and sides
  function look(n, x, y, pad) { const d = n * B, X = x - D[d], Y = y - D[d + 1], u = D[d + 2], v = D[d + 3], l = D[d + 4]; S = X * u + Y * v; if (S < -pad || S > l + pad) return false; O = Y * u - X * v; const m = S < 0 ? 0 : S > l ? l : S; Z = D[d + 5] + D[d + 6] * m; if (T && T[n * 2] === T[n * 2]) { const g = hills.under(x, y); if (g === g) Z = T[n * 2] + T[n * 2 + 1] * m - g; } W2 = D[d + 7]; F = D[d + 8]; return true; }
  /** Is the street missing here, because a road runs in an open cut below it? `m`: metres more on each side. */
  function hole(x, y, m = WALL) { const c = cell(x, y); if (c < 0) return false; for (let i = H[c]; i < H[c + 1]; i++) { if ((D[L[i] * B + 8] & 7) !== CUT || !look(L[i], x, y, 0.35)) continue; if (Z < -0.02 && O <= W2 + (((F >> 3) & 3) === 1 ? 1.75 : m) && O >= -W2 - (((F >> 5) & 3) === 1 ? 1.75 : m)) return true; } return false; }
  const api = {
    edges, hole, get last() { return hit; },
    /** The roadway one stands on at x, y when one is at height z: the nearest that is not more than a step above. null: it is the street. stay: the key of the one a car is on already, it keeps it where two part. */
    at(x, y, z, stay = -1) {
      const c = cell(x, y); if (c < 0) return null; let best = -1e9, near = 1e9, n1 = -1, o = 0, s = 0, up = 1e9, n2 = -1, o2 = 0, s2 = 0;
      for (let i = H[c]; i < H[c + 1]; i++) { const n = L[i]; if ((D[n * B + 8] & 7) === GROUND || !look(n, x, y, 0.35) || O > W2 + 0.3 || O < -W2 - 0.3) continue; if (Z <= z + 1.2) { const d = abs(Z - z) - (E[n] === stay ? 0.5 : 0) + ((D[n * B + 8] & 7) === GHOST ? 0.3 : 0) /* the road that is drawn counts before a line in it that is there for wheels only */; if (d < near) { near = d; best = Z; n1 = n; o = O; s = S; } } else if (Z < up) { up = Z; n2 = n; o2 = O; s2 = S; } }
      if (n1 < 0 || best < 0) { if (z + 1.2 >= 0 && (best < -0.02 || n1 < 0) && !hole(x, y)) return null; if (n1 < 0) { if (n2 < 0 || z > -0.3) return null; n1 = n2; o = o2; s = s2; best = up; } } // under ground there is no street to fall back on
      return fill(n1, o, s, best);
    },
    /** Everything over or under a place, for whoever wants to choose: fn(edge, piece, height, metres to the left, metres along the edge). */
    all(x, y, m, fn) { const c = cell(x, y); if (c < 0) return; for (let i = H[c]; i < H[c + 1]; i++) { const n = L[i]; if (look(n, x, y, 0.35) && abs(O) <= W2 + m) fn(edges[E[n]], K[n], Z, O, D[n * B + 9] + S); } },
    /** The lowest thing overhead: the ceiling of a tunnel, the underside of a deck, the street over a cut. 1e9 under the open sky. */
    ceil(x, y, z) {
      const c = cell(x, y); let h = 1e9, cut = false; if (c < 0) return h; for (let i = H[c]; i < H[c + 1]; i++) { const n = L[i], t = D[n * B + 8] & 7; if (t === GROUND || !look(n, x, y, 0.35) || abs(O) > W2 + 0.6) continue; if (t === TUBE && Z < z + 1.4 && Z > z - 4.5) h = min(h, Z + roomOf(edges[E[n]])); if (t === CUT) cut = true; if (Z - DEEP > z && t !== TUBE && t !== ROOF && t !== CUT) h = min(h, Z - DEEP); if (t === ROOF && z < -1.2) h = min(h, -SLAB); }
      if (z < -1.5 && h > 1e8 && !cut && !hole(x, y)) h = -SLAB; return h;
    },
    /** Keeps a thing of radius r between the barriers. q: [x, y], changed in place; h: how high it stands. Returns 0: no roadway here, 1: free on one, 2: it touched. */
    keep(q, r, h) {
      const c = cell(q[0], q[1]); if (c < 0) return 0; let n1 = -1, o1 = 0, w1 = 1e9, found = 0; for (let i = H[c]; i < H[c + 1]; i++) { const n = L[i]; if ((D[n * B + 8] & 7) === GROUND || !look(n, q[0], q[1], 0.35) || abs(Z - h) > 1.3) continue; const a = abs(O); if (a > W2 + 1.6) continue; const side = O > 0 ? (F >> 3) & 3 : (F >> 5) & 3; if (a <= W2 - r || (side === 2 && a <= W2 + 0.4)) return 1; found = 1; const over = a - (W2 - r); if (side !== 2 && over < w1) { w1 = over; n1 = n; o1 = O; } }
      if (n1 < 0) return found; const m = (o1 > 0 ? -1 : 1) * min(w1, 1.2), d = n1 * B; q[0] -= D[d + 3] * m; q[1] += D[d + 2] * m; return 2;
    },
    /** From the street: walls of earth ramps, the railing round an open cut, piers and low undersides. Pushes q out; true when it touched. */
    bar(q, r) {
      const c = cell(q[0], q[1]); let any = false; if (c < 0) return any; for (let i = H[c]; i < H[c + 1]; i++) { const n = L[i], t = D[n * B + 8] & 7; if (t === GROUND || t > CUT || !look(n, q[0], q[1], 0)) continue; const w = W2 + WALL; if (t === PIERS ? Z - DEEP > 2.1 : t === FILL ? Z < 0.75 : Z > -0.5) continue; const side = O > 0 ? (F >> 3) & 3 : (F >> 5) & 3; if (side !== 0 || abs(O) >= w + r || abs(O) < w - 1.5) continue; const m = (w + r - abs(O)) * (O > 0 ? 1 : -1), d = n * B; q[0] -= D[d + 3] * m; q[1] += D[d + 2] * m; any = true; }
      return any;
    },
    /** How far one can look from a to b at height z before a wall of a cut or a tunnel stops it, 0..1. */
    clear(ax, ay, bx, by, z) { const l = hypot(bx - ax, by - ay), n = Math.ceil(l / 0.8); for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (inside(x, y, z)) continue; let a = (i - 1) / n, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (inside(ax + (bx - ax) * m, ay + (by - ay) * m, z)) a = m; else b = m; } /* to a centimetre: in steps of a stride the camera jumped */ return a; } return 1; },
    /** The heights along a line of the map ([x, y, ...]), for cars: [z0, z1, ...], or null where all of it is street. `lv`: the level the map gives it. */
    trace(pts, lv = 0, x0 = 0, y0 = 0) {
      const n = pts.length / 2; let out = null; for (let i = 0; i < n; i++) { const x = pts[i * 2] + x0, y = pts[i * 2 + 1] + y0, a = max(0, i - 1), b = min(n - 1, i + 1), dx = pts[b * 2] - pts[a * 2], dy = pts[b * 2 + 1] - pts[a * 2 + 1], dl = hypot(dx, dy) || 1, c = cell(x, y); let bd = 2.6, z = 0; if (c >= 0) for (let m = H[c]; m < H[c + 1]; m++) { const j = L[m], d0 = j * B, e = edges[E[j]]; if (e.bridge || !look(j, x, y, 1)) continue; const l = D[d0 + 4], p = abs(D[d0 + 2] * dx + D[d0 + 3] * dy) / dl; if (p < 0.86) continue; const d = abs(O) + (1 - p) * 4 + (e.l === lv ? 0 : 0.9) + max(0, -S, S - l) * 0.5; if (d < bd) { bd = d; z = Z; } } if (z) { out ||= new Float32Array(n); out[i] = z; } } return out;
    },
  };
  const G2 = [0, 0];
  /** climb: how steep the road itself is; grade: how steep over the ground, for whoever is laid on the slope of the ground as well (all that is near it: walk/hills.js, tilt). */
  function fill(n, o, s, z) { const d = n * B, real = !!T && T[n * 2] === T[n * 2], climb = real ? T[n * 2 + 1] : D[d + 6]; let g = climb; if (real) { const w = 1 - ease(z); if (w > 0) { hills.grade(D[d] + D[d + 2] * s - D[d + 3] * o, D[d + 1] + D[d + 3] * s + D[d + 2] * o, G2); g -= (G2[0] * D[d + 2] + G2[1] * D[d + 3]) * w; } } hit.climb = climb; const m = 1 / sqrt(1 + g * g), e = edges[E[n]]; hit.z = z; hit.key = e.i; hit.kind = D[d + 8] & 7; hit.e = e; hit.k = K[n]; hit.o = o; hit.s = D[d + 9] + s; hit.ux = D[d + 2]; hit.uy = D[d + 3]; hit.grade = g; hit.nx = -g * hit.ux * m; hit.ny = -g * hit.uy * m; hit.nz = m; return hit; }
  function inside(x, y, z) { const c = cell(x, y); if (c < 0) return false; for (let i = H[c]; i < H[c + 1]; i++) { if (!look(L[i], x, y, 0.6) || abs(O) > W2 - 0.1) continue; if (abs(Z - z) < 4.5) return true; } return false; }
  // a tube is open to the side only where another one joins it there; elsewhere it has a wall, also in the last metres before the mouth, where the roads before it begin to part
  for (const e of edges) if (e.far && !e.ghost) for (let k = 0; k < e.f.length; k++) { if (pause && !(k & 15)) await pause(); if ((e.f[k] & 7) !== TUBE) continue; for (const [at, sg] of [[3, 1], [5, -1]]) { if (((e.f[k] >> at) & 3) !== 2) continue; let any = false; for (const t of [0.1, 0.5, 0.9]) { const l = e.s[k + 1] - e.s[k] || 1, o = (e.w / 2 + 0.6) * sg, z0 = e.z[k] + (e.z[k + 1] - e.z[k]) * t; api.all(e.x[k] + (e.x[k + 1] - e.x[k]) * t - ((e.y[k + 1] - e.y[k]) / l) * o, e.y[k] + (e.y[k + 1] - e.y[k]) * t + ((e.x[k + 1] - e.x[k]) / l) * o, 0.3, (q, j, z) => { if (q !== e && !q.ghost && (q.f[j] & 7) === TUBE && abs(z - z0) < 1) any = true; }); } if (!any) { e.f[k] &= ~(3 << at); D[(first[e.i] + k) * B + 8] = e.f[k]; } } }
  return api;
}
/** Who goes on where: next[i] / prev[i] = the edges that begin where edge i ends, and end where it begins. Gives neighbours one direction at their common end, and every tunnel the distance to its nearest mouth (e.far: at each corner). */
export async function link(edges, pause = null) {
  const at = new Map(), key = (x, y) => Math.round(x * 20) * 4194304 + Math.round(y * 20); let c = 0; const rest = pause ? async () => { if (!(++c & 127)) await pause(); } : () => {}; for (const e of edges) { await rest(); if (e.bridge) continue; const n = e.x.length - 1; for (const [k, x, y] of [[0, e.x[0], e.y[0]], [1, e.x[n], e.y[n]]]) { const q = key(x, y); let l = at.get(q); if (!l) at.set(q, (l = [])); l.push(e, k); } }
  const dir = (e, k) => { const n = e.x.length - 1, i = k ? n - 1 : 0, l = e.s[i + 1] - e.s[i] || 1; return [(e.x[i + 1] - e.x[i]) / l, (e.y[i + 1] - e.y[i]) / l]; };
  for (const l of at.values()) { await rest(); for (let i = 0; i < l.length; i += 2) { const e = l[i], k = l[i + 1], a = dir(e, k), o = []; for (let j = 0; j < l.length; j += 2) { if (j === i) continue; const q = l[j], m = l[j + 1], b = dir(q, m), s = k === m ? -1 : 1, d = (a[0] * b[0] + a[1] * b[1]) * s; if (d > 0.6) o.push([d, q, m, s, b]); } o.sort((p, q) => (p[1].link === e.link ? 0 : 1) - (q[1].link === e.link ? 0 : 1) || q[0] - p[0]); if (k) e.next = o.map((q) => [q[1], q[2]]); else e.prev = o.map((q) => [q[1], q[2]]); if (o.length === 1 || (o.length && !e.link)) { const [, , , s, b] = o[0]; let x = a[0] + b[0] * s, y = a[1] + b[1] * s; const h = hypot(x, y) || 1; x /= h; y /= h; if (k) e.tail = [x, y]; else e.lead = [x, y]; } } }
  // the two lines of a tube are one roadway in it and two before it: its end joins whatever begins right there, a few metres to the side
  const lone = []; for (const e of edges) { await rest(); if (e.ghost || e.flat) continue; const n = e.x.length - 1; if (e.bridge) { for (const k of [0, 1]) if (e.z[k ? n : 0] < 1) lone.push([e, k, e.x[k ? n : 0], e.y[k ? n : 0], e.z[k ? n : 0], dir(e, k)]); continue; } /* a great bridge that lands: the highway goes on there */ for (const k of [0, 1]) { const tube = (e.f[k ? n - 1 : 0] & 7) === TUBE; if (tube && !(k ? e.next : e.prev)?.length) lone.push([e, k, e.x[k ? n : 0], e.y[k ? n : 0], e.z[k ? n : 0], dir(e, k)]); } }
  if (lone.length) for (const q of edges) { await rest(); if (q.bridge || q.ghost) continue; const n = q.x.length - 1; for (const m of [0, 1]) { const x = q.x[m ? n : 0], y = q.y[m ? n : 0], z = q.z[m ? n : 0]; for (const [e, k, X, Y, Z2, a] of lone) { if (e === q || abs(x - X) > 4.6 || abs(y - Y) > 4.6 || abs(z - Z2) > 0.7) continue; const b = dir(q, m), s = k === m ? -1 : 1, dx = x - X, dy = y - Y; if ((a[0] * b[0] + a[1] * b[1]) * s < (e.bridge ? 0.35 : 0.8) || abs(dx * a[0] + dy * a[1]) > 3.2 || hypot(dx, dy) > 4.6 || (q.one && e.one && s < 0)) continue; ((k ? (e.next ||= []) : (e.prev ||= []))).push([q, m]); const L = m ? (q.next ||= []) : (q.prev ||= []); if (!L.some((w) => w[0] === e)) L.push([e, k]); } } }
  // from every mouth inwards
  const deep = (e, k) => (e.f[k] & 7) === TUBE, Q = []; for (const e of edges) { await rest(); if (!e.f.some((_, k) => deep(e, k))) continue; const n = e.x.length; e.far = new Float32Array(n).fill(9999); for (let k = 0; k < n; k++) { const l = k > 0 ? deep(e, k - 1) : null, r = k < n - 1 ? deep(e, k) : null; let open = l === false || r === false; if (l === null || r === null) { const o = k ? e.next : e.prev; if (!o?.length || o.every(([q, m]) => !deep(q, m ? q.f.length - 1 : 0))) open = true; } if (open) e.far[k] = 0; } Q.push(e); }
  for (let pass = 0; pass < 60; pass++) { let any = false; for (const e of Q) { await rest(); const n = e.x.length, F = e.far; for (const [k, L] of [[0, e.prev], [n - 1, e.next]]) for (const [q, m] of L || []) if (q.far) { const v = q.far[m ? q.far.length - 1 : 0]; if (v < F[k] - 0.01) { F[k] = v; any = true; } } for (let k = 1; k < n; k++) F[k] = min(F[k], F[k - 1] + e.s[k] - e.s[k - 1]); for (let k = n - 2; k >= 0; k--) { const v = F[k + 1] + e.s[k + 1] - e.s[k]; if (v < F[k]) F[k] = v; } } if (!any) break; }
  return edges;
}
/** Metres to the nearest mouth of the tunnel at s metres along; 0 outside of tunnels. */
export function mouth(e, k, s) { if (!e.far || (e.f[k] & 7) !== TUBE) return 0; const l = e.s[k + 1] - e.s[k] || 1, t = clamp((s - e.s[k]) / l, 0, 1), a = e.far[k], b = e.far[k + 1]; return min(a + t * l, b + (1 - t) * l); }
