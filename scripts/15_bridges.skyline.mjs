// What stands on the roofs of the taller houses, seen from far off across the water: water tanks, the houses of lifts and stairs, masts. Reads the houses of the map (NYC building footprints and heights, public/data/map/buildings-tall.pmtiles)
// and writes public/data/map/skyline.bin: 8 bytes each, sorted by squares of 512 m. Which house has what is drawn by lot, for every house the same one: a tank is prescribed for houses of more than six floors. Run after 3_buildings.py: node scripts/15_bridges.skyline.mjs
import { openSync, readSync, fstatSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tileToLocal, OX, OY, MERC_PER_M, toLocal } from '../src/geo.js';
import { inner } from '../src/city/mesh.js';
import { openTiles } from '../src/city/source.js';
const files = {}; globalThis.fetch = async (u, o) => { const f = fileURLToPath(String(u).split('?')[0]); files[f] ??= openSync(f); const m = /bytes=(\d+)-(\d+)/.exec(o.headers.range), total = fstatSync(files[f]).size, a = +m[1], b = Math.min(+m[2], total - 1), buf = Buffer.alloc(b - a + 1); readSync(files[f], buf, 0, buf.length, a); return new Response(buf, { status: 206, headers: { 'content-range': `bytes ${a}-${b}/${total}`, etag: 'x' } }); };
const { hypot, floor, round, abs, min, max } = Math, file = openTiles(new URL('../public/data/map/buildings-tall.pmtiles', import.meta.url).href), out = [];
const dice = (a, b, k) => { let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + k * 7919, 0x85ebca6b)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const inside = (R, x, y) => { let on = false; for (const q of R) for (let i = 0, n = q.length / 2, j = n - 1; i < n; j = i++) if (q[i * 2 + 1] > y !== q[j * 2 + 1] > y && x < ((q[j * 2] - q[i * 2]) * (y - q[i * 2 + 1])) / (q[j * 2 + 1] - q[i * 2 + 1]) + q[i * 2]) on = !on; return on; };
/** Houses of one tile, as buildings.worker.js reads them. */
function houses(d, size, extent, cx, cy) {
  let p = 0; const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; }, block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  const nums = (zig) => { const a = block(), o = []; let i = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); o.push(zig ? (r >>> 1) ^ -(r & 1) : r >>> 0); } return o; };
  const [n] = nums(); block(); const sty = block(); block(); const shape = block(); block(); block(); const base = nums(), top = nums(); nums(); const nr = nums(), rl = nums(), dx = nums(true), dy = nums(true), unit = size / extent, half = size / 2, H = []; let k = 0, x = 0, y = 0, ri = 0;
  for (let i = 0; i < n; i++) { const rings = []; for (let r = 0; r < nr[i]; r++) { const L = rl[ri++], a = []; for (let v = 0; v < L; v++) { x += dx[k]; y += dy[k++]; a.push(x * unit - half + cx, y * unit - half + cy); } rings.push(a); } H.push({ rings, base: base[i] / 10, top: top[i] / 10, style: sty[i], shape: shape[i] }); } return H;
}
const KIND = { tank: 0, shed: 1, mast: 2 }; let all = 0;
for (const [z, extent] of [[12, 40000], [13, 32768]]) {
  const [a, b] = [toLocal(-74.27, 40.93), toLocal(-73.68, 40.48)], n = 2 ** z, tx = (x) => floor((OX + x * MERC_PER_M) * n), ty = (y) => floor((OY - y * MERC_PER_M) * n);
  for (let X = tx(a[0]); X <= tx(b[0]); X++) for (let Y = ty(a[1]); Y <= ty(b[1]); Y++) {
    const t = await file.getZxy(z, X, Y); if (!t) continue; const { x0, y0, size } = tileToLocal(z, X, Y), H = houses(new Uint8Array(t.data), size, extent, x0 + size / 2, y0 - size / 2);
    for (const h of H) {
      const s = h.style; if (h.top < 20 || h.shape || s === 0 || s >= 14) continue; const R = h.rings[0]; let area = 0; for (let i = 0, m = R.length / 2, j = m - 1; i < m; j = i++) area += (R[j * 2] * R[i * 2 + 1] - R[i * 2] * R[j * 2 + 1]) / 2; area = abs(area); if (area < 90 || area > 9000) continue; all++;
      const [mx, my] = inner(h.rings), i = round(mx), j = round(my), r = (k) => dice(i, j, k), free = (x, y, w) => [[-w, -w], [w, -w], [w, w], [-w, w]].every(([u, v]) => inside(h.rings, x + u, y + v)) && !H.some((o) => o !== h && o.top > h.top + 1 && o.base < h.top + 12 && inside(o.rings, x, y)), glass = s === 3 || s === 5 || s === 7;
      let w = 1.7 + r(1) * 0.9; if (!glass && h.top < 125 && r(2) < (h.top < 26 ? 0.45 : 0.72)) for (let k = 0; k < 6; k++) { const x = mx + (r(10 + k) - 0.5) * Math.sqrt(area) * 0.7, y = my + (r(20 + k) - 0.5) * Math.sqrt(area) * 0.7; if (!free(x, y, w + 0.4)) continue; out.push([x, y, h.top, KIND.tank, w, 3 + r(3) * 4.5]); if (area > 500 && r(4) < 0.4 && free(x + w * 2.6, y, w + 0.3)) out.push([x + w * 2.6, y, h.top, KIND.tank, w * 0.95, 3 + r(3) * 4.5]); break; }
      if (area > 180 && r(5) < 0.8) { w = min(5, Math.sqrt(area) * (0.12 + 0.12 * r(6))); for (let k = 0; k < 6; k++) { const x = mx + (r(30 + k) - 0.5) * Math.sqrt(area) * 0.6, y = my + (r(40 + k) - 0.5) * Math.sqrt(area) * 0.6; if (!free(x, y, w) || out.slice(-3).some((o) => hypot(o[0] - x, o[1] - y) < o[4] + w)) continue; out.push([x, y, h.top, KIND.shed, w, 2.8 + r(7) * 2.6]); break; } }
      if (h.top > 45 && h.top < 250 && r(8) < (h.top > 110 ? 0.4 : 0.16) && free(mx, my, 1)) out.push([mx, my, h.top, KIND.mast, 0.1 + 0.12 * r(9), 6 + r(9) * (h.top > 110 ? 26 : 9)]);
    }
  }
}
// near and far tiles overlap at their edges: one thing per place
const seen = new Set(), list = out.filter((o) => { const k = `${round(o[0] / 2)}/${round(o[1] / 2)}`; if (seen.has(k)) return false; seen.add(k); return true; }), C = 512, cell = new Map();
for (const o of list) { const k = `${floor(o[0] / C)},${floor(o[1] / C)}`; let c = cell.get(k); if (!c) cell.set(k, (c = [])); c.push(o); }
// head: number of squares, then for each: i, j (Int16), how many (Uint32); then the things: x, y (Uint16: 0..65535 over 512 m), foot in dm (Uint16), size: kind | width | height (2 + 7 + 7 bits, widths in 5 cm, heights in 3 dm)
const K = [...cell.keys()], buf = new DataView(new ArrayBuffer(4 + K.length * 8 + list.length * 8)); buf.setUint32(0, K.length, true); let at = 4; for (const k of K) { const [i, j] = k.split(',').map(Number); buf.setInt16(at, i, true); buf.setInt16(at + 2, j, true); buf.setUint32(at + 4, cell.get(k).length, true); at += 8; }
for (const k of K) { const [i, j] = k.split(',').map(Number); for (const [x, y, z, kind, w, h] of cell.get(k)) { buf.setUint16(at, min(65535, ((x - i * C) / C) * 65536), true); buf.setUint16(at + 2, min(65535, ((y - j * C) / C) * 65536), true); buf.setUint16(at + 4, round(z * 10), true); buf.setUint16(at + 6, (kind << 14) | (min(127, round(w * 20)) << 7) | min(127, round(h / 0.3)), true); at += 8; } }
writeFileSync(new URL('../public/data/map/skyline.bin', import.meta.url), new Uint8Array(buf.buffer)); const c = [0, 0, 0]; for (const o of list) c[o[3]]++; console.log(`${all} houses, ${c[0]} tanks, ${c[1]} sheds, ${c[2]} masts, ${K.length} squares, ${buf.byteLength} bytes`);
