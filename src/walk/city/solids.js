// The building records of one zoom-15 tile, as scripts/8_solids.py writes them: rings, height, storeys, type, materials, shops and roof shape per house.
// Pure: bytes (already unzipped) in, plain numbers out. Metres from the tile's south-west corner; z above the building's own ground.
import { relate, inside } from './lots.js';
import { amend } from './skin/known.js';
export { inside };
export function readSolids(d, size) {
  let p = 0; const U = size / 32768, vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; };
  const block = () => { if (p >= d.length) return new Uint8Array(0); const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  const nums = (zig, sum) => { const a = block(), o = []; let i = 0, t = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); const v = zig ? (r >>> 1) ^ -(r & 1) : r >>> 0; o.push(sum ? (t += v) : v); } return o; };
  const [version, n] = nums(); if (version !== 1) throw new Error(`solids version ${version}`);
  const chunks = nums().map((c) => c - 1), type = block(), floors = block(), H = nums(), gz = nums(true, true), g = block(), rise = block(), bays = block(), use = block(), wall = block(), trim = block(), corn = block(), roof = block(), year = block(), lo = block(), hi = block(), bin = block(), front = nums(), nr = nums(), rl = nums(), X = nums(true, true), Y = nums(true, true), kind = block(), low = nums(), len = nums(), body = block(), nn = block(), ni = nums(), text = new TextDecoder().decode(block()), names = text ? text.split('\n') : [], more = block(), num = nums(), kin = block(), form = block(), two = block(), split = block(), bits = block(); // the last five came later: a tile without them reads as 0
  const list = []; let v = 0, r = 0, q = 0, s = 0, w = 0;
  for (let i = 0; i < n; i++) {
    const rings = [], kinds = [], lows = []; for (let k = 0; k < nr[i]; k++) { const L = rl[r++], a = new Float64Array(L * 2); for (let j = 0; j < L; j++, v++) { a[j * 2] = X[v] * U; a[j * 2 + 1] = Y[v] * U; const e = (kind[v >> 2] >> ((v & 3) * 2)) & 3; kinds.push(e); lows.push(e === 2 ? low[q++] / 10 : 0); } rings.push(a); }
    const b = { bin: bin[i] | (bin[n + i] << 8) | (bin[2 * n + i] << 16), type: type[i], floors: floors[i], H: H[i] / 10, gz: gz[i] / 10, g: g[i] / 20, rise: rise[i] / 10, bays: bays[i], shops: use[i] >> 4, use: use[i] & 15, wall: wall[i], trim: trim[i], corn: corn[i], roof: roof[i], year: year[i] ? 1800 + year[i] : 0, flags: lo[i] | (hi[i] << 8), front: front[i] - 1, rings, kinds, lows, names: Array.from({ length: nn[i] || 0 }, () => names[ni[w++]] || ''), solid: null, more: more[i] || 0, num: num[i] || 0, kin: kin[i] || 0, form: form[i] || 0, two: two[i] || 0, split: (split[i] || 0) / 10, bits: bits[i] || 0 };
    if (len[i]) { b.solid = solid(body.subarray(s, s + len[i])); s += len[i]; } list.push(amend(b));
  }
  return { chunks, list: relate(list) };
}
function solid(d) { // the shape above the footprint: stepped levels, sloped roofs, things on the roof
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, zz = () => { const r = vi(); return (r >>> 1) ^ -(r & 1); }, many = (n, f) => Array.from({ length: n }, f), ang = (vi() * Math.PI) / 1800, parapet = vi() / 10;
  const tiers = many(vi(), () => { const dz = vi() / 10, parapet = vi() / 10; return { dz, parapet, polys: many(vi(), () => many(vi(), (_, hole) => {
    const h = vi(), n = h >> 2, alt = h & 2, yf = h & 1, a = new Float64Array(n * 2); let x = zz(), y = zz(); a[0] = x; a[1] = y;
    if (alt) { for (let k = 0; k < n - 2; k++) { if ((k + yf) & 1) y += zz(); else x += zz(); a[k * 2 + 2] = x; a[k * 2 + 3] = y; } a[n * 2 - 2] = x; a[n * 2 - 1] = y; if ((n - 2 + yf) & 1) a[n * 2 - 1] = a[1]; else a[n * 2 - 2] = a[0]; }
    else for (let k = 1; k < n; k++) { x += zz(); y += zz(); a[k * 2] = x; a[k * 2 + 1] = y; }
    return facing({ pts: a.map((q) => q / 10), on: many(n, () => vi() - 1) }, hole > 0); })) }; });
  const wings = many(vi(), () => { const n = vi(), box = many(4, () => zz() / 10), eave = vi() / 10; return { box, eave, planes: many(n, () => { const a = (vi() * Math.PI) / 90, k = Math.tan((vi() * Math.PI) / 360); return [k * Math.cos(a), k * Math.sin(a), zz() / 10]; }) }; });
  const objects = many(vi(), () => ({ kind: vi(), x: zz() / 5, y: zz() / 5, w: vi() / 5, d: vi() / 5, z0: vi() / 10, top: vi() / 10 })); if (p !== d.length) throw new Error(`solid record: ${p} of ${d.length}`);
  return { ang, parapet, tiers, wings, objects };
}
/** Rings run like the footprint's, the outline to the left and holes to the right, so that walls look outwards. The records hold them the other way round. on[i] belongs to the side from corner i to the next. */
function facing(r, hole) {
  const { pts, on } = r, n = on.length; let a = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; } if (a > 0 !== hole) return r;
  const q = new Float64Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = pts[(n - 1 - i) * 2]; q[i * 2 + 1] = pts[(n - 1 - i) * 2 + 1]; } return { pts: q, on: on.map((_, i) => on[(2 * n - 2 - i) % n]) };
}
/** Shape records are turned by `ang` about the first corner of the footprint; this turns a point back. */
export const turner = (b) => { const c = Math.cos(b.solid.ang), s = Math.sin(b.solid.ang), x0 = b.rings[0][0], y0 = b.rings[0][1]; return (x, y) => [x0 + x * c - y * s, y0 + x * s + y * c]; };
/** Mean of the corners: it decides which chunk owns a building. */
export function centre(ring) { let x = 0, y = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; y += ring[i + 1]; } return [(x * 2) / ring.length, (y * 2) / ring.length]; }
