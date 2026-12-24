// Fetches, unpacks and meshes building tiles off the main thread. Tile format: see scripts/3_buildings.py.
import { openTiles } from './source.js';
import { Mesh, addBuilding, inner } from './mesh.js';
import { buildLandmarks } from './landmarks.js';

const files = new Map();
const file = (url) => { let f = files.get(url); if (!f) files.set(url, (f = openTiles(url))); return f; };
const buffers = (m) => [m.pos.buffer, m.wall.buffer, m.nor.buffer, m.look.buffer, m.own.buffer, m.idx.buffer];

self.onmessage = async ({ data: m }) => {
  if (m.marks) { const marks = buildLandmarks(); self.postMessage({ marks }, marks.flatMap((l) => buffers(l.mesh))); return; }
  try {
    const t = await file(m.url).getZxy(m.z, m.x, m.y);
    if (!t) { self.postMessage({ id: m.id, empty: true }); return; }
    const out = build(new Uint8Array(t.data), m);
    const tr = out.mesh ? buffers(out.mesh) : []; if (out.trees) tr.push(out.trees.buffer); if (out.mesh) for (const k of ['at', 'box', 'el', 'els']) tr.push(out.mesh.cells[k].buffer);
    self.postMessage({ id: m.id, ...out }, tr);
  } catch (e) { self.postMessage({ id: m.id, error: String(e) }); }
};

function build(d, { size, extent, low }) {
  let p = 0;
  const vi = () => { let r = 0, s = 0, b; do { b = d[p++]; r |= (b & 127) << s; s += 7; } while (b & 128); return r >>> 0; };
  const block = () => { const l = vi(), a = d.subarray(p, p + l); p += l; return a; };
  const nums = (zig) => { const a = block(), o = []; let i = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); o.push(zig ? (r >>> 1) ^ -(r & 1) : r >>> 0); } return o; };
  const [n, nt] = nums(), pal = block(), sty = block(), flags = block(), shape = block(), wc = block(), rc = block();
  const base = nums(), top = nums(), ex = nums(), nr = nums(), rl = nums(), dx = nums(true), dy = nums(true), bits = block(), tx = nums(true), ty = nums(true), ts = block();
  const unit = size / extent, half = size / 2, M = new Mesh(unit, Math.max(1024, dx.length * 5));
  const col = (i) => [pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]];
  let k = 0, x = 0, y = 0, ri = 0, ei = 0, bi = 0;
  for (let i = 0; i < n; i++) {
    const rings = []; let cnt = 0;
    for (let r = 0; r < nr[i]; r++) { const L = rl[ri++], a = new Array(L * 2); for (let v = 0; v < L; v++) { x += dx[k]; y += dy[k++]; a[v * 2] = x * unit - half; a[v * 2 + 1] = y * unit - half; } rings.push(a); cnt += L; }
    let eb = null;
    if (flags[i] & 2) { eb = new Uint8Array((cnt + 3) >> 2); for (let e = 0; e < cnt; e++, bi++) eb[e >> 2] |= ((bits[bi >> 2] >> ((bi & 3) * 2)) & 3) << ((e & 3) * 2); }
    let rh = 0, dir = 0; if (shape[i]) { rh = ex[ei++] / 10; dir = ex[ei++]; }
    M.seed = ((i * 37 + wc[i] * 11 + (x & 63)) & 255) - 128; const own = inner(rings); M.ox = Math.round(own[0] / unit); M.oy = Math.round(own[1] / unit);
    addBuilding(M, { rings, base: base[i] / 10, top: top[i] / 10, style: sty[i], flags: flags[i], shape: shape[i], rh, dir, wall: col(wc[i]), roof: col(rc[i]), bits: eb, low });
  }
  let trees = null;
  if (nt) { trees = new Int16Array(nt * 4); let X = 0, Y = 0; const h = extent / 2; for (let i = 0; i < nt; i++) { X += tx[i]; Y += ty[i]; trees[i * 4] = X - h; trees[i * 4 + 1] = Y - h; trees[i * 4 + 2] = ts[i]; trees[i * 4 + 3] = (i * 7919) & 255; } }
  return { mesh: M.n ? M.finish(size) : null, trees };
}
