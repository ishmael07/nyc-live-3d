// All street things in a few draw calls: one geometry per layer (solid, cut out, clear) that holds every shape at every level, one list of copies for the three,
// and for each camera a list of what it sees. three's BatchedMesh draws the same way, but culls and sorts every mesh by itself and knows no levels; the few fields the renderer reads are filled here
// (test/things.test.js watches that three still asks for them by these names).
import * as THREE from 'three';

const { hypot, min, max, ceil, sqrt, cos, sin } = Math, BAND = 0.07, BUCKETS = 64; // BAND: share of a level's distance over which it is dissolved into the next
export const FADE = 24; // the copy's number takes the lower bits of what the shader gets; then six bits of how much, one bit for the way
const table = (n, type, format, T) => { const s = max(4, ceil(sqrt(n) / 4) * 4), t = new THREE.DataTexture(new T(s * s * (format === THREE.RGBAFormat ? 4 : 1)), s, s, format, type); t.needsUpdate = true; return t; };

// Of a table that lies on the card already only what is new is sent (all of it is 5 MB, and somewhere a block comes or goes in every other picture). three wants pieces that stay in their row.
const whole = (t) => { t.userData.whole = true; t.clearUpdateRanges(); t.onUpdate = () => { t.userData.whole = false; }; return t; };
const wrote = (t, at, n) => { t.needsUpdate = true; if (t.userData.whole) return; const R = t.updateRanges, l = R[R.length - 1], row = t.image.width * 4; if (l && Math.floor(l.start / row) === Math.floor(at / row) && (at === l.start + l.count || at + n === l.start)) { l.start = min(l.start, at); l.count += n; } else if (R.length > 400) whole(t); else t.addUpdateRange(at, n); };

/** Where every copy stands and what is special about it. Blocks of copies come and go with the pieces of the city. */
export class Pool {
  constructor(n = 2048) { this.max = 0; this.top = 0; this.free = []; this.blocks = new Set(); this.v = 0; this.grow(n); }
  grow(n) {
    const old = this.max ? this : null, was = old && { at: this.at, kind: this.kind, gone: this.gone, M: this.mats, X: this.more }; this.max = n; this.at = new Float32Array(n * 4); this.kind = new Array(n).fill(null); this.hid = new Uint8Array(n) /* behind a house just now: for the eye only, written anew all the time */; this.gone = new Uint8Array(n) /* taken from the street (things/index.js, take): for every camera, until it is given back */; this.mats = whole(table(n * 4, THREE.FloatType, THREE.RGBAFormat, Float32Array)); this.more = whole(table(n * 2, THREE.FloatType, THREE.RGBAFormat, Float32Array)); this.v++;
    if (was) { this.at.set(was.at); this.gone.set(was.gone); was.kind.forEach((k, i) => { this.kind[i] = k; }); this.mats.image.data.set(was.M.image.data); this.more.image.data.set(was.X.image.data); was.M.dispose(); was.X.dispose(); } // four texels in a row stay together at any width that four divides
  }
  slot() { if (this.free.length) return this.free.pop(); if (this.top >= this.max) this.grow(this.max * 2); return this.top++; }
  /** One copy: place, heading, size (sz: upwards), lean in radians toward `way`, colour, its own number, wear, dust, light. */
  put(i, kind, { x, y, z = 0, h = 0, k = 1, sz = k, lean = 0, way = 0, r = 1, g = 1, b = 1, seed = 0, wear = 0.5, dust = 1, glow = 1, flag = 0 }) {
    const M = this.mats.image.data, X = this.more.image.data, q = i * 16, e = i * 8, c = cos(h), s = sin(h), a = cos(way), o = sin(way), C = cos(lean), S = sin(lean);
    // turn about the upright, then tip about the level line across `way`
    const v = (px, py, pz, j) => { const u = px * a + py * o, w = -px * o + py * a, u2 = u * C + pz * S, z2 = -u * S + pz * C; M[q + j] = u2 * a - w * o; M[q + j + 1] = u2 * o + w * a; M[q + j + 2] = z2; M[q + j + 3] = 0; };
    v(c * k, s * k, 0, 0); v(-s * k, c * k, 0, 4); v(0, 0, sz, 8); M[q + 12] = x; M[q + 13] = y; M[q + 14] = z; M[q + 15] = 1; X[e] = r; X[e + 1] = g; X[e + 2] = b; X[e + 3] = seed; X[e + 4] = wear; X[e + 5] = dust; X[e + 6] = glow; X[e + 7] = flag;
    const m = kind?.mid || 0; this.at[i * 4] = x + M[q + 8] * m; this.at[i * 4 + 1] = y + M[q + 9] * m; this.at[i * 4 + 2] = z + M[q + 10] * m; this.at[i * 4 + 3] = (kind?.r || 1) * max(k, sz); this.kind[i] = kind; this.hid[i] = this.gone[i] = 0; wrote(this.mats, q, 16); wrote(this.more, e, 8); this.v++; return i;
  }
  /** Only what may change in every frame: colour and light. */
  tone(i, r, g, b, glow) { const X = this.more.image.data, e = i * 8; X[e] = r; X[e + 1] = g; X[e + 2] = b; X[e + 6] = glow; wrote(this.more, e, 8); }
  add(kind, copies, reach = 0) {
    const ids = copies.map((c) => this.put(this.slot(), c.kind || kind, c)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, r = 0, far = reach, cast = 0; for (const i of ids) { const k = this.kind[i], A = this.at, q = i * 4; x0 = min(x0, A[q]); x1 = max(x1, A[q]); y0 = min(y0, A[q + 1]); y1 = max(y1, A[q + 1]); z0 = min(z0, A[q + 2]); z1 = max(z1, A[q + 2]); r = max(r, A[q + 3]); far = max(far, k?.far[2] || 0); cast |= k?.cast || 0; }
    const b = { ids, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + r, far, cast }; this.blocks.add(b); return b;
  }
  drop(b) { if (!this.blocks.delete(b)) return; for (const i of b.ids) { this.kind[i] = null; this.free.push(i); } this.v++; }
  get count() { return this.top - this.free.length; }
}
/** What one camera sees: for each layer the pieces of the geometry and whose they are. */
export class List {
  constructor() { this.n = 0; this.tris = 0; this.copies = 0; this.v = -1; this.layers = [0, 1, 2].map(() => ({ starts: null, counts: null, n: 0, ids: null })); this.fit(256); }
  fit(n) { if (n <= this.n) return; this.n = ceil(n * 1.25); for (const l of this.layers) { l.ids?.dispose(); l.starts = new Int32Array(this.n); l.counts = new Int32Array(this.n); l.ids = table(this.n, THREE.UnsignedIntType, THREE.RedIntegerFormat, Uint32Array); l.ids.internalFormat = 'R32UI'; } }
  dispose() { for (const l of this.layers) l.ids.dispose(); }
}
const P = new Float64Array(24), code = [], piece = [], place = [], head = new Uint32Array(BUCKETS + 1);
/** Planes of a matrix that turns the world into the picture: left, right, bottom, top, near, far; normals of length 1. */
export function planes(e, out = P) { for (let i = 0; i < 6; i++) { const r = i >> 1, s = i & 1 ? -1 : 1, a = e[3] + s * e[r], b = e[7] + s * e[4 + r], c = e[11] + s * e[8 + r], d = e[15] + s * e[12 + r], l = hypot(a, b, c) || 1; out[i * 4] = a / l; out[i * 4 + 1] = b / l; out[i * 4 + 2] = c / l; out[i * 4 + 3] = d / l; } return out; }
/** Which levels to draw at a distance: `out` gets [level, how much of it 0..1, 1 = it comes in | 0 = it goes] pairs. F: where each level ends. */
export function levelsAt(d, F, from, out) {
  out.length = 0; let l = from; while (l < F.length && d >= F[l] * (1 + BAND)) l++; if (l >= F.length) return out; const a = F[l] * (1 - BAND); if (d <= a) { out.push(l, 1, 0); return out; }
  const t = (d - a) / (F[l] * 2 * BAND); out.push(l, t, 0); if (l + 1 < F.length && F[l + 1] > F[l]) out.push(l + 1, t, 1); return out;
}
const LV = [];
/** Fills the list for one camera. e: its matrix (world to picture); eye: where distances are taken from; scale: of the distances; from: the finest level that may be used; bits: only what throws a shadow into such a map; sure: metres added to every ball. */
export function look(pool, list, e, eye, { scale = 1, from = 0, bits = 0, fade = true, sure = 0, back = false } = {}) {
  planes(e); const A = pool.at, p = P, np = bits ? 4 : 5; let n = 0, tris = 0, copies = 0, most = 1; head.fill(0);
  const out = (x, y, z, r) => { for (let i = 0; i < np; i++) if (p[i * 4] * x + p[i * 4 + 1] * y + p[i * 4 + 2] * z + p[i * 4 + 3] < -r) return true; return false; };
  for (const b of pool.blocks) {
    if (bits && !(b.cast & bits)) continue; const bd = hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z) - b.r; if (bd > b.far * scale * (1 + BAND)) continue; const all = b.r > 2 && !out(b.x, b.y, b.z, -b.r); if (!all && out(b.x, b.y, b.z, b.r + sure)) continue;
    for (const i of b.ids) {
      const k = pool.kind[i]; if (!k || pool.gone[i] || (bits && !(k.cast & bits)) || (!bits && pool.hid[i])) continue; const q = i * 4, x = A[q], y = A[q + 1], z = A[q + 2]; if (!all && out(x, y, z, A[q + 3] + sure)) continue; const d = hypot(x - eye.x, y - eye.y, z - eye.z), F = k.far;
      levelsAt(d / scale, F, max(from, k.from), LV); if (!LV.length) continue; copies++;
      for (let j = 0; j < LV.length; j += 3) { const part = k.lv[LV[j]]; if (!part) continue; const t = fade ? LV[j + 1] : 1, m = t >= 1 && !LV[j + 2] ? 0 : min(62, max(0, Math.floor(t * 63))); if (!fade && LV.length > 3 && (LV[4] > 0.5 ? j === 0 : j > 0)) continue; const u = min(BUCKETS - 1, d / 3 | 0); code[n] = (i + (m || (fade && LV.length > 3) ? (m + 1) * 2 ** FADE : 0) + (LV[j + 2] && fade ? 2 ** 30 : 0)) >>> 0; piece[n] = part; place[n] = u; head[u + 1]++; most = max(most, u); tris += part.tris; n++; }
    }
  }
  list.fit(n); for (let i = 0; i < BUCKETS; i++) head[i + 1] += head[i]; const S = (list.slots ||= new Uint32Array(0)).length < n ? (list.slots = new Uint32Array(ceil(n * 1.5))) : list.slots; for (let i = 0; i < n; i++) S[head[place[i]]++] = i; // near before far: what stands behind is then not painted
  for (let y = 0; y < 3; y++) { const L = list.layers[y], ids = L.ids.image.data; let m = 0; for (let j = 0; j < n; j++) { const i = S[back && y === 2 ? n - 1 - j : j], g = piece[i][y]; if (!g) continue; L.starts[m] = g[0]; L.counts[m] = g[1]; ids[m++] = code[i]; } L.n = m; if (m) L.ids.needsUpdate = true; }
  list.tris = tris; list.copies = copies; list.v = pool.v; return list;
}
/** One layer of the batch as something three can draw. */
export class Batch extends THREE.Mesh {
  constructor(geometry, material, pool, layer, order = 0) {
    super(geometry, material); this.isBatchedMesh = true; this.pool = pool; this.layer = layer; this.frustumCulled = false; this.matrixAutoUpdate = false; this.renderOrder = order; this.userData.still = true; this.receiveShadow = true;
    this._multiDrawStarts = new Int32Array(1); this._multiDrawCounts = new Int32Array(1); this._multiDrawCount = 0; this._multiDrawInstances = null; this._indirectTexture = null; this._colorsTexture = null; this.show(new List());
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); geometry.boundingBox = null; if (!geometry.groups.length) geometry.addGroup(0, Infinity, 0); // the shadow atlas does not cut up what has groups
  }
  get _matricesTexture() { return this.pool.mats; }
  show(list, o = this) { const l = list.layers[this.layer]; o._multiDrawStarts = l.starts; o._multiDrawCounts = l.counts; o._multiDrawCount = l.n; o._indirectTexture = l.ids; }
}
