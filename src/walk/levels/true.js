// The true heights of what does not lie on the ground: raised roads, cuts, tunnels, the great bridges, the elevated. From public/data/map/decks.bin (scripts/18_decks.*), cut in two for the page (scripts/25_first_pieces.mjs), only read while the hills are on.
// Every line keeps two numbers at each point. Z: its height over the sea, straight from point to point. z: the height above the ground there, as the flat city counts, for whoever only wants to know "raised or not".
// The height above the ground at any place is Z less the ground of that place (above()): so a deck stays level while the ground below it rises and falls.
import { gunzipSync } from 'fflate';
import { hills } from '../../height.js';
import { dataUrl } from '../../city/source.js';
import { BRIDGES, CROSSINGS } from '../../city/spans.js';
import { GROUND, PIERS, CUT, edge } from './net.js';
import { FOOT } from './shape.js';
const { max, min, abs, hypot } = Math;
/** The file as it comes out of the sum: { roads: number -> line, rails: name -> line, bridges: key -> { t, Z, z }, streets: decks of streets that cross over something and that only the hills know }. A line: k (corner it lies behind), t (how far to the next, 0..1), Z, z, f. */
export function readDecks(u) {
  let p = 0; const v = () => { let r = 0, s = 1, b; do { b = u[p++]; r += (b & 127) * s; s *= 128; } while (b > 127); return r; }, zig = (n) => { const a = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { const q = v(); s += q & 1 ? -(q + 1) / 2 : q / 2; a[i] = s / 50; } return a; }, text = () => { const n = v(), s = new TextDecoder().decode(u.subarray(p, p + n)); p += n; return s; };
  if (v() !== 0x4b || v() !== 1) throw new Error('No heights of roads in this file'); const out = { roads: new Map(), rails: new Map(), bridges: new Map(), streets: [] }; let m = v();
  while (m--) {
    const kind = v(), id = kind ? text() : v(), n = v(); if (kind === 2) { out.bridges.set(id, { t: zig(n), Z: zig(n), z: zig(n) }); continue; } if (kind === 3) { const w = v() / 10, foot = !!v(); out.streets.push({ name: id, w, foot, x: zig(n), y: zig(n), Z: zig(n), z: zig(n) }); continue; }
    const corners = v(), k = new Uint16Array(n); let s = 0; for (let i = 0; i < n; i++) k[i] = s += v(); const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = u[p++] / 255; const Z = zig(n), z = zig(n), f = kind ? null : u.slice(p, (p += n)); (kind ? out.rails : out.roads).set(id, { corners, k, t, Z, z, f });
  }
  return out;
}
let asked = null, first = null;
const file = async (name, base) => { const r = await fetch(dataUrl(new URL(name, base || hills.plain().base).href)); if (!r.ok) throw new Error(`${name}: ${r.status}`); let u = new Uint8Array(await r.arrayBuffer()); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); return readDecks(u); };
/** The tracks and the great bridges alone, for the map: a third of the bytes (scripts/25_first_pieces.mjs cuts decks.bin in two). Once for everybody; null while the city is flat. */
export function trueLines(base = null) { if (!hills.on) return Promise.resolve(null); if (!first) { const p = (first = file('decks-lines.bin', base).then((D) => { spans(D); return D; })); p.catch(() => { first = null; }); } return first; }
/** With the roads, for whoever walks. */
export function trueHeights(base = null) {
  if (!hills.on) return Promise.resolve(null); if (!asked) { const p = (asked = Promise.all([trueLines(base), file('decks-roads.bin', base)]).then(([D, R]) => Object.assign(D, { roads: R.roads, streets: R.streets }))); p.catch(() => { asked = null; }); } return asked;
}
/** For the tests. */
export function give(bytes) { const D = readDecks(bytes); spans(D); asked = first = Promise.resolve(D); return D; }
/** The great bridges: b.high(t) = height of the lower roadway over the sea, b.air(t): over the ground or the water below its middle. */
function spans(D) { for (const b of [...BRIDGES, ...CROSSINGS]) { const q = D.bridges.get(b.key); if (!q) continue; const read = (V) => { let at = 0; return (t) => { const T = q.t, n = T.length; if (t <= T[0]) return V[0]; if (t >= T[n - 1]) return V[n - 1]; while (at > 0 && T[at] > t) at--; while (at < n - 2 && T[at + 1] < t) at++; return V[at] + ((V[at + 1] - V[at]) * (t - T[at])) / (T[at + 1] - T[at]); }; }; b.high = read(q.Z); b.air = read(q.z); } }
/** How high over the ground at x, y something lies that is Z metres over the sea. far: what to say where the ground is not known yet. */
export const above = (Z, x, y, far) => { const g = hills.near(x, y); return g === g ? Z - g : far; };
/** A road of the flat city gets its true heights: more points, the same line, the same length. */
export function applyRoad(e, q) {
  const n = q.k.length, X = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), side = new Uint8Array(max(1, n - 1)); if (q.corners !== e.x.length) return false;
  for (let i = 0; i < n; i++) { const k = q.k[i], t = q.t[i], b = min(e.x.length - 1, k + 1); X[i] = e.x[k] + (e.x[b] - e.x[k]) * t; Y[i] = e.y[k] + (e.y[b] - e.y[k]) * t; S[i] = e.s[k] + (e.s[b] - e.s[k]) * t; if (i < n - 1) side[i] = (e.f[min(k, e.f.length - 1)] & ~7) | (q.f[i] & 7); }
  Object.assign(e, { x: X, y: Y, s: S, z: q.z, Z: q.Z, f: side }); return done(e);
}
/** Roads that lie on a house or lead up to one (Park Avenue round the terminal): level at the height of its door, at their ends on the street. at: the ground at that door. */
export function applyHouse(e, at) { const n = e.x.length, Z = new Float32Array(n), z = new Float32Array(n); for (let i = 0; i < n; i++) { const h = hills.true(e.x[i], e.y[i]), t = max(0, min(1, e.z[i] / 4)), w = t * t * (3 - 2 * t); z[i] = e.z[i] + (at - h) * w; Z[i] = z[i] + h; } e.z = z; e.Z = Z; return done(e); }
/** A carriageway of a great bridge: as far over the sea as the bridge, and as far over its lower roadway as before. */
export function applySpan(e, b, along) { if (!b?.high) return false; const n = e.x.length, Z = new Float32Array(n), o = [0, 0]; for (let i = 0; i < n; i++) { along(b, e.x[i], e.y[i], o); const up = e.z[i] - b.deck(o[0]); Z[i] = b.high(o[0]) + up; e.z[i] = b.air(o[0]) + up; } e.Z = Z; return done(e); }
/** The decks of streets over streets, creeks and railways: roads like the others, with sidewalks and a railing instead of barriers. */
export const streetsOver = (D, from) => D.streets.map((q, i) => edge({ name: q.name, ref: '', one: false, link: false, hw: false, ghost: false, lanes: q.foot ? 1 : max(1, Math.round((q.w - (q.w > 9 ? 4.8 : 1)) / 3.4)), w: q.w, l: 1, tag: 0, mph: 30, x: q.x.slice(), y: q.y.slice(), z: q.z.slice(), Z: q.Z, f: new Uint8Array(q.x.length - 1).fill(PIERS), bents: bents(q), feet: [], bridge: null, street: true, foot: q.foot }, from + i));
/** Piers under a long one: no more than 18 m apart, where it stands high enough. */
function bents(q) { const n = q.x.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + hypot(q.x[i] - q.x[i - 1], q.y[i] - q.y[i - 1])); const l = s[n - 1], m = Math.floor(l / 18), o = []; if (l > 34) for (let k = 1; k < m; k++) o.push(Math.round((l * 10 * k) / m)); return o; }
/** The cars of the map go over it: the line of a street (streets.worker.js) gets more points and their heights where it runs along such a deck. Returns whether it does. */
export function lay(e, decks) {
  const p = e.pts, n = p.length / 2; let any = false; const o = [], z = [], Z = []; const on = (x, y, ux, uy) => { for (const d of decks) { if (d.foot || x < d.x0 - 9 || x > d.x1 + 9 || y < d.y0 - 9 || y > d.y1 + 9) continue; for (let k = 0; k + 1 < d.x.length; k++) { const l = d.s[k + 1] - d.s[k] || 1, a = (d.x[k + 1] - d.x[k]) / l, b = (d.y[k + 1] - d.y[k]) / l, t = (x - d.x[k]) * a + (y - d.y[k]) * b; if (t < -0.01 || t > l + 0.01 || abs((y - d.y[k]) * a - (x - d.x[k]) * b) > d.w / 2 + 1 || abs(a * ux + b * uy) < 0.75) continue; return d.Z[k] + ((d.Z[k + 1] - d.Z[k]) * t) / l; } } return NaN; };
  if (!decks.some((d) => { for (let i = 0; i + 1 < n; i++) if (min(p[i * 2], p[i * 2 + 2]) < d.x1 + 9 && max(p[i * 2], p[i * 2 + 2]) > d.x0 - 9 && min(p[i * 2 + 1], p[i * 2 + 3]) < d.y1 + 9 && max(p[i * 2 + 1], p[i * 2 + 3]) > d.y0 - 9) return true; return false; })) return false;
  for (let i = 0; i + 1 < n; i++) { const x = p[i * 2], y = p[i * 2 + 1], dx = p[i * 2 + 2] - x, dy = p[i * 2 + 3] - y, l = hypot(dx, dy) || 1, m = max(1, Math.ceil(l / 3)); for (let j = 0; j < m + (i === n - 2 ? 1 : 0); j++) { const X = x + (dx * j) / m, Y = y + (dy * j) / m, h = on(X, Y, dx / l, dy / l), g = hills.land(X, Y); o.push(X, Y); Z.push(h === h ? h : g); z.push(h === h && abs(h - g) > 0.02 ? h - g : 0); if (z[z.length - 1]) any = true; } }
  if (!any) return false; e.pts = Float32Array.from(o); e.z = Float32Array.from(z); e.Z = Float32Array.from(Z); return true;
}
/** Marks the pieces of the roads on piers that run over a road in a cut: there no wall goes down to the ground, however low they lie (shape.js, skirt). */
export function spanning(E) {
  const G = new Map(), C = 60, key = (i, j) => i * 65536 + j; for (const e of E) for (let k = 0; k < e.f.length; k++) if ((e.f[k] & 7) === CUT) { const x0 = min(e.x[k], e.x[k + 1]) - 25, x1 = max(e.x[k], e.x[k + 1]) + 25, y0 = min(e.y[k], e.y[k + 1]) - 25, y1 = max(e.y[k], e.y[k + 1]) + 25; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) { const q = key(i, j); if (!G.has(q)) G.set(q, []); G.get(q).push(e, k); } }
  const gap = (x, y, e, k) => { const dx = e.x[k + 1] - e.x[k], dy = e.y[k + 1] - e.y[k], t = max(0, min(1, ((x - e.x[k]) * dx + (y - e.y[k]) * dy) / (dx * dx + dy * dy || 1))); return hypot(x - e.x[k] - dx * t, y - e.y[k] - dy * t); };
  for (const e of E) { if (!e.Z || e.bridge || e.street || e.ghost) continue; for (let k = 0; k < e.f.length; k++) { if ((e.f[k] & 7) !== PIERS) continue; let free = true; const l = hypot(e.x[k + 1] - e.x[k], e.y[k + 1] - e.y[k]), n = max(1, Math.ceil(l / 8)); for (let i = 0; i <= n && free; i++) { const x = e.x[k] + ((e.x[k + 1] - e.x[k]) * i) / n, y = e.y[k] + ((e.y[k + 1] - e.y[k]) * i) / n, L = G.get(key(Math.floor(x / C), Math.floor(y / C))); if (L) for (let q = 0; q < L.length && free; q += 2) if (L[q] !== e && gap(x, y, L[q], L[q + 1]) < (e.w + L[q].w) / 2 + 1) free = false; } if (!free) (e.span ||= new Uint8Array(e.f.length))[k] = 1; } } return E;
}
function done(e) { let lo = 1e9, hi = -1e9; for (const z of e.z) { lo = min(lo, z); hi = max(hi, z); } e.lo = lo; e.hi = hi; e.flat = e.f.every((f) => (f & 7) === GROUND); return true; }
/** A track: [x, y, z, ...] with the true heights, F: the same with the height over the sea. */
export function applyRail(f, q) { const n = q.k.length, m = f.length / 3, o = new Array(n * 3), F = new Float32Array(n); if (m !== q.corners) return null; for (let i = 0; i < n; i++) { const a = q.k[i] * 3, b = min(m - 1, q.k[i] + 1) * 3, t = q.t[i]; o[i * 3] = f[a] + (f[b] - f[a]) * t; o[i * 3 + 1] = f[a + 1] + (f[b + 1] - f[a + 1]) * t; o[i * 3 + 2] = q.z[i]; F[i] = q.Z[i]; } return { f: o, F }; }
/** Corners that hang on a deck were built as if the ground under them were level with that under the middle of the road: here each gets the ground of its own place back, those on the ground none of it, those between a part.
 *  p: numbers of a mesh, x y z each; from: the first corner; e: the road, a..b: which part of it. */
export function settle(p, from, e, a, b) {
  if (!e.Z) return; const n = e.x.length; let k0 = 0, k1 = n - 2; while (k0 < n - 2 && e.s[k0 + 1] < a - 30) k0++; while (k1 > k0 && e.s[k1] > b + 30) k1--;
  for (let i = from * 3; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1]; let d = 1e18, cx = x, cy = y, Z = 0; for (let k = k0; k <= k1; k++) { const dx = e.x[k + 1] - e.x[k], dy = e.y[k + 1] - e.y[k], t = max(0, min(1, ((x - e.x[k]) * dx + (y - e.y[k]) * dy) / (dx * dx + dy * dy || 1))), qx = e.x[k] + dx * t, qy = e.y[k] + dy * t, D = (qx - x) ** 2 + (qy - y) ** 2; if (D < d) { d = D; cx = qx; cy = qy; Z = e.Z[k] + (e.Z[k + 1] - e.Z[k]) * t; } }
    if (d > 1600) continue; const hc = hills.true(cx, cy), hv = hills.true(x, y), r = Z - hc, z = p[i + 2]; if (r > -0.3 && abs(z + FOOT) < 0.004) { p[i + 2] = z - (hills.wet(x, y) ? 4 : 0) + min(0, hills.earth(x, y)); continue; } /* the foot of a wall (shape.js) stands in the ground of its own place */ if (abs(r) > 0.1 && abs(z) < 0.02) { p[i + 2] = z - (hills.wet(x, y) ? 4 : 0.35) + min(0, hills.earth(x, y)); continue; } /* what stands on the ground goes a little into it: between two corners the ground may dip */ const w = abs(r) < 0.6 ? 1 : r > 0 ? min(1, max(0, z / max(0.05, r - 1.6 > 0.4 ? r - 1.6 : r - 0.05))) : z >= 0 ? 0 : min(1, z / (r < -7 ? r + 5.5 : r + 0.05)); if (w > 0) p[i + 2] = z + (hc - hv) * w;
  }
}
/** decks.bin lays a track that is neither on steel nor in a tunnel on the ground, and where a street crosses its cut or goes under its bank the ground is that street: the trains climbed 6 m up to every street and down again, one metre in three. A railway does not do that. Where a track climbs more than STEEP the middle height of 128 m counts (which knows no hump shorter than half of that and leaves a ramp as it is), evened over 112 m. Under a street the track then lies deep enough to be built as a tunnel, over one high enough for steel (live/tunnel.js).
 *  A track goes on into the next one, so each is looked at together with what comes before and behind it, and all that meet at a stop meet at one height. */
const STEEP = 0.07, STRIDE = 4, MIDDLE = 16, EVEN = 14, BEYOND = 48, REACH = 70, JOIN = 60;
export function evenRails(net) {
  const into = new Map(), out = new Map(), node = new Map(), put = []; for (const [k, e] of net.edges) { if (!e.F) continue; const [a, b, way] = k.split('>'); if (!into.has(b + way)) into.set(b + way, e); if (!out.has(a + way)) out.set(a + way, e); }
  const at = (e, s) => { const D = e.d; if (s <= 0) return e.F[0]; if (s >= e.len) return e.F[D.length - 1]; let i = 0, j = D.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (D[m] <= s) i = m; else j = m; } return e.F[i] + ((e.F[j] - e.F[i]) * (s - D[i])) / (D[j] - D[i] || 1); };
  const line = (p, e, q) => { // null: nothing is too steep there
    const n = Math.ceil(e.len / STRIDE) + 1 + 2 * BEYOND, Z = new Float64Array(n), far = new Float64Array(n).fill(1e9), M = new Float64Array(n), at_ = (i) => max(0, min(n - 1, i)); let any = false; for (let i = 0; i < n; i++) { const s = (i - BEYOND) * STRIDE; Z[i] = s < 0 && p ? at(p, p.len + s) : s > e.len && q ? at(q, s - e.len) : at(e, s); } for (let i = 2; i < n - 2; i++) if (abs(Z[i + 2] - Z[i - 2]) > STEEP * 4 * STRIDE) { far[i] = 0; any = true; } if (!any) return null;
    for (let i = 1; i < n; i++) far[i] = min(far[i], far[i - 1] + STRIDE); for (let i = n - 2; i >= 0; i--) far[i] = min(far[i], far[i + 1] + STRIDE); for (let i = 0; i < n; i++) { const L = []; for (let j = i - MIDDLE; j <= i + MIDDLE; j++) L.push(Z[at_(j)]); M[i] = L.sort((a, b) => a - b)[MIDDLE]; }
    for (let i = 0; i < n; i++) { let s = 0; for (let j = i - EVEN; j <= i + EVEN; j++) s += M[at_(j)]; Z[i] += (s / (2 * EVEN + 1) - Z[i]) * max(0, min(1, 2 - far[i] / REACH)); } return (s) => { const t = max(0, min(n - 1.001, s / STRIDE + BEYOND)), i = t | 0; return Z[i] + (Z[i + 1] - Z[i]) * (t - i); };
  };
  const meet = (k) => { let z = node.get(k); if (z === undefined) { const p = into.get(k), q = out.get(k), f = q ? line(p, q) : line(null, p); node.set(k, (z = f ? f(q ? 0 : p.len) : q ? q.F[0] : at(p, p.len))); } return z; };
  for (const [k, e] of net.edges) { if (!e.F) continue; const [a, b, way] = k.split('>'), own = line(into.get(a + way), e, out.get(b + way)) || ((s) => at(e, s)), u = meet(a + way) - own(0), v = meet(b + way) - own(e.len); put.push([e, e.F.map((z, i) => own(e.d[i]) + u * max(0, 1 - e.d[i] / JOIN) + v * max(0, 1 - (e.len - e.d[i]) / JOIN))]); }
  for (const [e, F] of put) for (let i = 0; i < F.length; i++) if (abs(F[i] - e.F[i]) > 1e-3) { e.f[i * 3 + 2] += F[i] - e.F[i]; e.F[i] = F[i]; }
}
/** The tracks of the elevated and of the lines in cuts, once, before anything is built along them (src/main.js). f: x, y, height above the ground; F: height over the sea. */
export async function trueRails(net, base) {
  if (!hills.on || net.high) return net; const D = await trueLines(base); if (!D) return net;
  for (const [k, e] of net.edges) { const q = D.rails.get(k); if (!q) continue; const r = applyRail(e.f, q); if (!r) continue; const f = r.f, n = f.length / 3, d = new Float32Array(n); for (let i = 1; i < n; i++) d[i] = d[i - 1] + hypot(f[i * 3] - f[i * 3 - 3], f[i * 3 + 1] - f[i * 3 - 2]); Object.assign(e, { f, F: r.F, d, len: d[n - 1] }); }
  evenRails(net); for (const [k, { f, F }] of net.edges) { if (!F) continue; const [a, b] = k.split('>'); for (const [id, z] of [[a, f[2]], [b, f[f.length - 1]]]) { const s = net.stops[id]; if (s && s.z > -1.2) s.z = z; } }
  net.high = true; return net;
}
/** The other way: a copy whose z counts from the ground again, for what one bumps into. at(x, y, out): where a corner lies in the city. */
export function bridgeDown(p, at) { if (!hills.on) return p; const o = Float32Array.from(p), q = [0, 0]; for (let i = 0; i < o.length; i += 3) { at(o[i], o[i + 1], q); o[i + 2] -= hills.land(q[0], q[1]); } return o; }
/** A shape drawn along a bridge of the flat city (t along it, o across, z over the street) gets its heights over the sea: what is below the roadway is stretched between the ground and the true roadway, what is above it goes along with it. */
export function bridgeUp(p, b, place, t0 = 0) {
  const q = [0, 0]; for (let i = 0; i < p.length; i += 3) { const t = p[i] + t0, z = p[i + 2]; place(b, t, p[i + 1], q); const d = max(0.3, b.deck(t)), T = b.high(t), g = hills.true(q[0], q[1]); p[i + 2] = z >= d ? z - d + T : z > 0 ? g + (z / d) * (T - g) : g + z - 0.5 + min(0, hills.earth(q[0], q[1])); }
}
