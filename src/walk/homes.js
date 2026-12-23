// Building footprints from the baked city tiles: what you bump into, and which fronts face the street.
// Same byte format as src/city/buildings.worker.js reads (see scripts/3_buildings.py).
export const LEVELS = [{ z: 12, extent: 40000, file: 'buildings-tall.pmtiles' }, { z: 13, extent: 32768, file: 'buildings-tall.pmtiles' }, { z: 15, extent: 16384, file: 'buildings-low.pmtiles' }];

/** Buildings of one tile: rings in local metres, x0/y0 = the tile's north-west corner. */
export function readBuildings(d, { x0, y0, size, extent }) {
  let p = 0;
  const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; };
  const block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  const nums = (zig) => { const a = block(), o = []; let i = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); o.push(zig ? (r >>> 1) ^ -(r & 1) : r >>> 0); } return o; };
  const [n, nt] = nums(), pal = block(), sty = block(), flags = block(), shape = block(), wc = block(); block();
  const base = nums(), top = nums(), ex = nums(), nr = nums(), rl = nums(), dx = nums(true), dy = nums(true), bits = block(), tx = nums(true), ty = nums(true), ts = block();
  const unit = size / extent, cx = x0, cy = y0 - size, out = []; let k = 0, x = 0, y = 0, ri = 0, bi = 0; void ex; void shape;
  for (let i = 0; i < n; i++) {
    const rings = [], hide = []; let cnt = 0, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let r = 0; r < nr[i]; r++) { const L = rl[ri++], a = new Float64Array(L * 2); for (let v = 0; v < L; v++) { x += dx[k]; y += dy[k++]; const X = (a[v * 2] = cx + x * unit), Y = (a[v * 2 + 1] = cy + y * unit); a0 = Math.min(a0, X); a1 = Math.max(a1, X); b0 = Math.min(b0, Y); b1 = Math.max(b1, Y); } rings.push(a); cnt += L; }
    if (flags[i] & 2) for (let e = 0; e < cnt; e++, bi++) hide.push((bits[bi >> 2] >> ((bi & 3) * 2)) & 3);
    const c = wc[i] * 3; out.push({ rings, hide, base: base[i] / 10, top: top[i] / 10, style: sty[i], shop: flags[i] & 1, col: [pal[c], pal[c + 1], pal[c + 2]], x0: a0, x1: a1, y0: b0, y1: b1 });
  }
  const trees = new Float32Array(nt * 3); let X = 0, Y = 0; for (let i = 0; i < nt; i++) { X += tx[i]; Y += ty[i]; trees[i * 3] = cx + X * unit; trees[i * 3 + 1] = cy + Y * unit; trees[i * 3 + 2] = ts[i]; }
  return { list: out, trees };
}
