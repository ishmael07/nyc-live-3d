// The other bank of a wide river: low houses and trees within 200 m of the shore of wide water, for the walk mode to draw from 1 km on, where the full map of houses and the pictures of trees end. Without them the far bank of the Hudson, the Narrows and the bay is a bare line.
// Reads the houses of the map (NYC building footprints and heights, buildings-low.pmtiles), the shores (water.png) and how wooded the ground is (green.png); writes public/data/map/bank.bin. Houses are the real ones, trees stand by lot where the map has woods.
// Run after 10_greens.mjs and 15_bridges.shore.mjs: node scripts/15_bridges.bank.mjs
import { openSync, readSync, fstatSync, readFileSync, writeFileSync } from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { tileToLocal, OX, OY, MERC_PER_M, toLocal } from '../src/geo.js';
import { readBuildings } from '../src/walk/homes.js';
import { openTiles } from '../src/city/source.js';
const files = {}; globalThis.fetch = async (u, o) => { const f = fileURLToPath(String(u).split('?')[0]); files[f] ??= openSync(f); const m = /bytes=(\d+)-(\d+)/.exec(o.headers.range), total = fstatSync(files[f]).size, a = +m[1], b = Math.min(+m[2], total - 1), buf = Buffer.alloc(b - a + 1); readSync(files[f], buf, 0, buf.length, a); return new Response(buf, { status: 206, headers: { 'content-range': `bytes ${a}-${b}/${total}`, etag: 'x' } }); };
const { floor, round, min, max, hypot, abs, sqrt, atan2, PI } = Math, DIR = new URL('../public/data/map/', import.meta.url), B = JSON.parse(readFileSync(new URL('water.json', DIR)));
/** A small PNG reader: 8 bits, 1 or 3 bytes per point, not interlaced. */
function png(name) {
  const d = readFileSync(new URL(name, DIR)), parts = []; let p = 8, w = 0, h = 0, c = 1; while (p < d.length) { const l = d.readUInt32BE(p), t = d.toString('latin1', p + 4, p + 8); if (t === 'IHDR') { w = d.readUInt32BE(p + 8); h = d.readUInt32BE(p + 12); if (d[p + 16] !== 8 || d[p + 20]) throw new Error(name); c = { 0: 1, 2: 3 }[d[p + 17]]; if (!c) throw new Error(name); } else if (t === 'IDAT') parts.push(d.subarray(p + 8, p + 8 + l)); p += l + 12; }
  const z = zlib.inflateSync(Buffer.concat(parts)), n = w * c, out = new Uint8Array(n * h); for (let y = 0; y < h; y++) { const f = z[y * (n + 1)]; for (let x = 0; x < n; x++) { const a = x >= c ? out[y * n + x - c] : 0, b = y ? out[(y - 1) * n + x] : 0, e = x >= c && y ? out[(y - 1) * n + x - c] : 0, q = a + b - e, pa = abs(q - a), pb = abs(q - b), pe = abs(q - e); out[y * n + x] = z[y * (n + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pe ? a : pb <= pe ? b : e][f]; } }
  return (x, y, k = 0) => { const i = floor(((x - B.x0) / B.w) * w), j = floor(((B.y1 - y) / B.h) * h); return i < 0 || j < 0 || i >= w || j >= h ? 0 : out[(j * w + i) * c + k]; };
}
const water = png('water.png'), green = png('green.png'), shore = (x, y) => (water(x, y) / 255 - 0.502) * 510, C = 512, cell = new Map(), at = (x, y) => { const k = `${floor(x / C)},${floor(y / C)}`; let c = cell.get(k); if (!c) cell.set(k, (c = { h: [], t: [] })); return c; };
/** Is there wide water in front of it (450 m and more)? Creeks and basins are seen from close by only. */
const known = new Map(), wide = (x, y) => { const k = `${floor(x / 64)},${floor(y / 64)}`; let v = known.get(k); if (v === undefined) { v = false; for (let q = 0; q < 48 && !v; q++) { const a = (q % 16) * 0.3927, r = 230 + 130 * floor(q / 16); v = shore((floor(x / 64) + 0.5) * 64 + Math.cos(a) * r, (floor(y / 64) + 0.5) * 64 + Math.sin(a) * r) > 225; } known.set(k, v); } return v; };
const DEEP = 200, dice = (a, b, k) => { let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + k * 7919, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** The rectangle of a footprint along its longest wall, made smaller until it has the area of the house: middle, half length, half depth, direction 0..PI of the length. */
export function rect(R) {
  let area = 0, best = 0, a = 0; for (let i = 0, n = R.length / 2, j = n - 1; i < n; j = i++) { const dx = R[i * 2] - R[j * 2], dy = R[i * 2 + 1] - R[j * 2 + 1], l = hypot(dx, dy); area += (R[j * 2] * R[i * 2 + 1] - R[i * 2] * R[j * 2 + 1]) / 2; if (l > best) { best = l; a = atan2(dy, dx); } }
  const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < R.length; i += 2) { const u = R[i] * c + R[i + 1] * s, v = R[i + 1] * c - R[i] * s; u0 = min(u0, u); u1 = max(u1, u); v0 = min(v0, v); v1 = max(v1, v); }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, f = sqrt(min(1, abs(area) / ((u1 - u0) * (v1 - v0)))); let w = ((u1 - u0) / 2) * f, d = ((v1 - v0) / 2) * f; if (d > w) { [w, d] = [d, w]; a += PI / 2; } return [u * c - v * s, u * s + v * c, w, d, ((a % PI) + PI) % PI];
}
const file = openTiles(new URL('buildings-low.pmtiles', DIR).href), N = 2 ** 15, tx = (x) => floor((OX + x * MERC_PER_M) * N), ty = (y) => floor((OY - y * MERC_PER_M) * N), [a, b] = [toLocal(-74.27, 40.93), toLocal(-73.68, 40.48)];
for (let X = tx(a[0]); X <= tx(b[0]); X++) for (let Y = ty(a[1]); Y <= ty(b[1]); Y++) {
  const T = tileToLocal(15, X, Y), t = await file.getZxy(15, X, Y); if (!t) continue; for (const h of readBuildings(new Uint8Array(t.data), { ...T, extent: 16384 }).list) {
    const mx = (h.x0 + h.x1) / 2, my = (h.y0 + h.y1) / 2; if (mx < T.x0 || mx >= T.x0 + T.size || my > T.y0 || my <= T.y0 - T.size || h.base > 1 || h.top < 5 || shore(mx, my) < -DEEP || !wide(mx, my)) continue; const [x, y, w, d, r] = rect(h.rings[0]); if (w * d < 13) continue; // sheds are not seen
    const [R, G, E] = h.col, l = (0.3 * R + 0.59 * G + 0.11 * E) / 255, tone = (R - E > 26 ? 4 : 0) + min(3, max(0, floor((l - 0.3) * 6))); at(x, y).h.push([x, y, w, d, r, h.top, tone]);
  }
}
const STEP = 17; for (let i = floor(a[0] / STEP); i <= b[0] / STEP; i++) for (let j = floor(b[1] / STEP); j <= a[1] / STEP; j++) { const x = (i + 0.1 + 0.8 * dice(i, j, 1)) * STEP, y = (j + 0.1 + 0.8 * dice(i, j, 2)) * STEP, s = shore(x, y); if (s > -9 || s < -120 || !wide(x, y) || dice(i, j, 3) >= (green(x, y, 1) / 252) * (s > -70 ? 1.05 : 0.75)) continue; at(x, y).t.push([x, y]); }
// head: number of squares of 512 m, then for each: i, j (Int16), how many houses, how many trees (Uint16). Then square by square its houses, 6 bytes each: x, y (2 m), half length, half depth (25 cm), top (30 cm), direction in 32 steps << 3 | tone; and its trees, 2 bytes: x, y (2 m)
const K = [...cell.keys()], nh = K.reduce((n, k) => n + cell.get(k).h.length, 0), nt = K.reduce((n, k) => n + cell.get(k).t.length, 0), o = new DataView(new ArrayBuffer(4 + K.length * 8 + nh * 6 + nt * 2)), u8 = (v) => max(0, min(255, round(v))); o.setUint32(0, K.length, true); let p = 4;
for (const k of K) { const [i, j] = k.split(',').map(Number), c = cell.get(k); o.setInt16(p, i, true); o.setInt16(p + 2, j, true); o.setUint16(p + 4, c.h.length, true); o.setUint16(p + 6, c.t.length, true); p += 8; }
for (const k of K) { const [i, j] = k.split(',').map(Number), c = cell.get(k); for (const [x, y, w, d, r, z, t] of c.h) { for (const v of [((x - i * C) / C) * 256 - 0.5, ((y - j * C) / C) * 256 - 0.5, w * 4, d * 4, z / 0.3, ((round((r / PI) * 32) & 31) << 3) | t]) o.setUint8(p++, u8(v)); } for (const [x, y] of c.t) { o.setUint8(p++, u8(((x - i * C) / C) * 256 - 0.5)); o.setUint8(p++, u8(((y - j * C) / C) * 256 - 0.5)); } }
writeFileSync(new URL('bank.bin', DIR), new Uint8Array(o.buffer)); console.log(`${nh} houses, ${nt} trees, ${K.length} squares, ${o.byteLength} bytes, ${zlib.gzipSync(new Uint8Array(o.buffer)).length} packed`);
