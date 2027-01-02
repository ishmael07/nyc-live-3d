// Model files as scripts/assets/model.py writes them, unpacked into plain arrays. No three.js here: it runs in a worker.
import { gunzipSync } from 'fflate';

const KIND = { q16: [Uint16Array, 2], u16: [Uint16Array, 2], i8n: [Int8Array, 1], u8n: [Uint8Array, 1], u8: [Uint8Array, 1], u32: [Uint32Array, 4] };
/** Undoes the differences between neighbours: n rows of k numbers of `w` bytes, stored column by column, low bytes first. */
function spread(b, at, n, k, w, out) {
  for (let c = 0; c < k; c++) {
    const lo = at + c * n * w, hi = lo + n; let v = 0;
    if (w === 1) for (let i = 0; i < n; i++) { const z = b[lo + i]; out[i * k + c] = v = (v + ((z >>> 1) ^ -(z & 1))) | 0; }
    else if (w === 2) for (let i = 0; i < n; i++) { const z = b[lo + i] | (b[hi + i] << 8); out[i * k + c] = v = (v + ((z >>> 1) ^ -(z & 1))) | 0; }
    else for (let i = 0; i < n; i++) { const z = (b[lo + i] | (b[hi + i] << 8) | (b[hi + n + i] << 16) | (b[hi + 2 * n + i] << 24)) >>> 0; out[i * k + c] = v = (v + ((z >>> 1) ^ -(z & 1))) | 0; }
  }
  return out;
}
/** bytes (packed or not) → { info, lods: [{ n, m, parts: [[name, first triangle, how many]], index, at: { name: { a, k, unit } } }] }; unit: whole numbers that stand for 0..1 or -1..1 */
export function unpack(bytes) {
  let b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'MDL1') throw new Error('not a model file'); const n = new DataView(b.buffer, b.byteOffset).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), B = b.subarray(8 + n);
  return { info: head.info, lods: head.lods.map((l) => {
    const at = {}, wide = l.index.t === 'u32', [I, w] = KIND[l.index.t], index = spread(B, l.index.i, l.m * 3, 1, w, new I(l.m * 3));
    for (const q of l.at) {
      if (q.t === 'f32') { at[q.a] = { a: new Float32Array(B.slice(q.i, q.i + l.n * q.k * 4).buffer), k: q.k, unit: false }; continue; }
      const [T, s] = KIND[q.t], a = spread(B, q.i, l.n, q.k, s, new T(l.n * q.k)); if (q.t !== 'q16') { at[q.a] = { a, k: q.k, unit: q.t.endsWith('n') }; continue; }
      const f = new Float32Array(a.length); for (let c = 0; c < q.k; c++) { const o = q.o[c], m = q.s[c]; for (let i = c; i < a.length; i += q.k) f[i] = o + a[i] * m; } at[q.a] = { a: f, k: q.k, unit: false };
    }
    return { n: l.n, m: l.m, parts: l.parts, index, wide, at };
  }) };
}
/** Pieces of a seat or of the dashboard that were taken for a part of the door beside them: they would swing out into the street with it. What lies far inside the sheet of the door and does not reach out to it stays in the car. */
function stays(l, doors) {
  const { a, k } = l.at.kit, P = l.at.position.a, I = l.index, root = new Map(), find = (x) => { let r = x; while (root.get(r) !== r) r = root.get(r); while (root.get(x) !== r) { const n = root.get(x); root.set(x, r); x = n; } return r; }, of = (v) => a[v * k] >> 5, id = (v) => `${of(v)} ${Math.round(P[v * 3] * 250)} ${Math.round(P[v * 3 + 1] * 250)} ${Math.round(P[v * 3 + 2] * 250)}`;
  const V = new Map(), box = new Map(), tall = {};
  for (let t = 0; t < I.length; t += 3) { const d = of(I[t]); if (!d || d !== of(I[t + 1]) || d !== of(I[t + 2])) continue; const q = [0, 1, 2].map((j) => { const v = I[t + j]; let n = V.get(v); if (n === undefined) V.set(v, (n = id(v))); if (!root.has(n)) root.set(n, n); return n; }); root.set(find(q[1]), find(q[0])); root.set(find(q[2]), find(q[0])); }
  for (const [v, n] of V) { const r = find(n), y = Math.abs(P[v * 3 + 1]), z = P[v * 3 + 2], b = box.get(r) || box.set(r, { d: of(v), lo: 9, hi: 0, z0: 9, z1: -9 }).get(r), h = (tall[b.d] ||= [9, -9]); b.lo = Math.min(b.lo, y); b.hi = Math.max(b.hi, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); h[0] = Math.min(h[0], z); h[1] = Math.max(h[1], z); }
  for (const b of box.values()) { const skin = Math.abs(doors[b.d]?.[0][1] || 0), h = tall[b.d]; b.in = (b.hi < skin - 0.25 || (b.lo < skin - 0.38 && b.hi < skin - 0.1)) && (b.z0 + b.z1) / 2 < (h[0] + h[1]) / 2 + 0.2 /* the frame round the glass leans in too, but it is the door's */; }
  for (const [v, n] of V) if (box.get(find(n)).in) a[v * k] &= 31; return box;
}
/** Triangles of a car that hang on a door with one corner and on the body with the next: an opening door would draw them out into long strips across the street. Each goes to where most of it is; the corners that would pull at it are doubled. kit[0] = part + 32 * door; doors: where they hang, as in cars/table.js. */
export function hinge(m, doors = m.info?.doors) {
  for (const l of m.lods) {
    const K = l.at.kit; if (!K) continue; if (doors) stays(l, doors); const a = K.a, k = K.k, I = l.index, add = [], door = (v) => a[v * k] >> 5, known = new Map();
    for (let t = 0; t < I.length; t += 3) { const x = door(I[t]), y = door(I[t + 1]), z = door(I[t + 2]); if (x === y && y === z) continue; const d = x === y || x === z ? x : y === z ? y : 0;
      for (let j = t; j < t + 3; j++) { const v = I[j]; if (door(v) === d) continue; const key = v * 8 + d; let n = known.get(key); if (n === undefined) { n = l.n + add.length; if (!l.wide && n > 65534) continue; known.set(key, n); add.push([v, (a[v * k] & 31) + 32 * d]); } I[j] = n; } }
    if (!add.length) continue;
    for (const q of Object.values(l.at)) { const o = q.a, w = new o.constructor(o.length + add.length * q.k); w.set(o); add.forEach(([v], i) => w.copyWithin(o.length + i * q.k, v * q.k, (v + 1) * q.k)); q.a = w; }
    add.forEach(([, d], i) => { K.a[(l.n + i) * k] = d; }); l.n += add.length;
  } return m;
}
/** Everything that can be handed over without a copy. */
export const buffers = (m) => m.lods.flatMap((l) => [l.index.buffer, ...Object.values(l.at).map((q) => q.a.buffer)]);
/** The box and the ball round every level, as three.js reckons them: hundreds of thousands of corners, which the page need not go through. */
export function measure(m) {
  for (const l of m.lods) { const p = l.at.position; if (!p || p.k !== 3) continue; const a = p.a, u = !p.unit ? 1 : a instanceof Int16Array ? 1 / 32767 : a instanceof Uint16Array ? 1 / 65535 : a instanceof Int8Array ? 1 / 127 : a instanceof Uint8Array ? 1 / 255 : 1, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) { const v = Math.max(a[i + k] * u, u === 1 ? -Infinity : -1); if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; }
    const x = (b[0] + b[3]) / 2, y = (b[1] + b[4]) / 2, z = (b[2] + b[5]) / 2; let r = 0; for (let i = 0; i < a.length; i += 3) { const dx = a[i] * u - x, dy = a[i + 1] * u - y, dz = a[i + 2] * u - z, d = dx * dx + dy * dy + dz * dz; if (d > r) r = d; } l.box = b; l.ball = [x, y, z, Math.sqrt(r)]; } return m;
}
