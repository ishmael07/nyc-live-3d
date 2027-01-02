// Fetches, unpacks and meshes building tiles off the main thread. Tile format: src/city/record.js; written by scripts/20_map_houses.mjs (houses) and scripts/21_map_kerbs.mjs (lamps, parked cars, trees).
import { openTiles } from './source.js';
import { Mesh, addHome, addRoof, inner } from './mesh.js';
import { decode, readKerbs, FLAG, lighter, LEVELS } from './record.js';
import { buildLandmarks } from './landmarks.js';
import { tree, dress } from '../walk/wear.js';

const files = new Map();
const file = (url) => { let f = files.get(url); if (!f) files.set(url, (f = openTiles(url))); return f; };
const buffers = (m) => [m.pos.buffer, m.wall.buffer, m.nor.buffer, m.look.buffer, m.own.buffer, m.home.buffer, m.tint.buffer, m.idx.buffer];

if (typeof self !== 'undefined') self.onmessage = async ({ data: m }) => {
  if (m.wear) { const coat = coats(m.wear, m.x0, m.y0, m.day); self.postMessage({ id: m.id, coat }, [coat.buffer]); return; } // another day
  if (m.marks) { const marks = buildLandmarks(); self.postMessage({ marks }, marks.flatMap((l) => buffers(l.mesh))); return; }
  if (m.roofs) { try { const t = await file(m.roofs).getZxy(m.z, m.x, m.y), mesh = t ? tops(new Uint8Array(t.data), m) : null; self.postMessage({ id: m.id, roof: true, mesh }, mesh ? [...buffers(mesh), ...['at', 'box', 'el', 'els'].map((n) => mesh.cells[n].buffer)] : []); } catch (e) { self.postMessage({ id: m.id, roof: true, error: String(e) }); } return; }
  try {
    const [t, k] = await Promise.all([m.url ? file(m.url).getZxy(m.z, m.x, m.y) : null, m.kerbs ? file(m.kerbs).getZxy(m.z, m.x, m.y).catch(() => false) : null]), late = k === false; // late: the houses are shown without their lamps, cars and trees, and those are asked for again (then without m.url)
    if (!t && !k) { self.postMessage({ id: m.id, empty: true, late }); return; }
    const out = t ? build(new Uint8Array(t.data), m) : { mesh: null }; out.late = late; if (k) Object.assign(out, street(new Uint8Array(k.data), m));
    const tr = out.mesh ? buffers(out.mesh) : []; for (const n of ['trees', 'coat', 'lamps', 'cars']) if (out[n]) tr.push(out[n].buffer); if (out.mesh) for (const n of ['at', 'box', 'el', 'els']) tr.push(out.mesh.cells[n].buffer);
    self.postMessage({ id: m.id, ...out }, tr);
  } catch (e) { self.postMessage({ id: m.id, error: String(e) }); }
};

const within = (R, x, y) => { let c = false; for (const r of R) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > y !== r[j * 2 + 1] > y && x < ((r[j * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) c = !c; return c; };
/** Where each piece asks whether the detailed layer of the walk mode draws its house (own, see mesh.js): one that hangs over the ground asks where the piece under it asks. Each for itself, the box on a roof stayed in the air when its tower went, or a tower lost half its walls. */
export function asks(all) {
  const at = all.map((h) => (h.flags & FLAG.step ? null : inner(h.rings))), box = all.map((h) => { const r = h.rings[0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; }), low = all.map((h) => h.base || 0);
  return all.map((h, i) => { let p = at[i]; if (!p || low[i] < 2) return p; const [x, y] = p; let best = -1; for (let k = 0; k < all.length; k++) { const b = box[k]; if (k === i || !at[k] || low[k] > low[i] - 0.5 || x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; if (best >= 0 && (low[k] > low[best] || (low[k] === low[best] && (b[2] - b[0]) * (b[3] - b[1]) <= (box[best][2] - box[best][0]) * (box[best][3] - box[best][1])))) continue; if (within(all[k].rings, x, y)) best = k; } if (best < 0) p.alone = true; return best < 0 ? p : at[best]; });
}
/** The mesh of a tile's houses, around its middle. */
export function build(d, { size, extent, low }) {
  const unit = size / extent, half = size / 2, M = new Mesh(unit, 16384);
  const all = [], tall = extent !== LEVELS[2].extent; decode(d, size, extent, (h) => all.push({ ...h })); asks(all).forEach((p, i) => { const h = all[i]; h.ask = p && [p[0] - half, p[1] - half]; if (h.base > 12 && h.top - h.base < 12 && p?.alone) h.whole ??= 0; /* a box high up with nothing under it in this tile: where the detailed layer knows the ground it goes with the low things, for its tower has gone */ });
  const put = (h) => { for (const r of h.rings) for (let i = 0; i < r.length; i++) r[i] -= half; if (!(h.flags & FLAG.step)) { const own = h.ask || inner(h.rings); M.ox = Math.round(own[0] / unit); M.oy = Math.round(own[1] / unit); } addHome(M, h, low); }; // a piece that stands on another belongs to the same house
  if (low) { lighter(all, tall ? 5 : Math.min(2.6, Math.max(1.2, 1.2 + (all.length - 2800) / 1600)), !tall).forEach(put); /* of the towers a phone leaves out what is smaller than 5 m; of the low houses it leaves out the steps and corners below 1.2 m, and more of them where the houses stand closest: 2.6 m in the few tiles with 5000 pieces and more (southern Brooklyn, Ozone Park) */ } else all.forEach(put); // a computer draws what is in the file: what nobody can tell apart has been left out there (scripts/20_map_houses.mjs), and to leave out more of that a second time cost whole storeys
  return { mesh: M.n ? M.finish(size) : null };
}
/** What stands on the roofs of a tile and is not in houses.pmtiles (scripts/23_map_roofs.mjs). */
export function tops(d, { size, extent }) {
  const unit = size / extent, half = size / 2, M = new Mesh(unit, 4096); decode(d, size, extent, (h) => { const r = h.rings[0]; r[0] -= half; r[1] -= half; M.ox = Math.round(r[0] / unit); M.oy = Math.round(r[1] / unit); addRoof(M, h); }); return M.n ? M.finish(size) : null;
}
/** What the crowns of a tile wear on a day, by the same rules as on foot (src/walk/wear.js): colour as the root of its light, and how full they are. trees: x, y, a number of its own, height, radius, species. */
export function coats(trees, x0, y0, day) {
  const o = new Uint8Array((trees.length / 6) * 4), S = []; for (let i = 0, k = 0; i < trees.length; i += 6, k += 4) {
    const s = tree(trees[i + 5], x0 + trees[i], y0 + trees[i + 1], day, S), d = dress(s[7], trees[i + 2], s), turned = Math.min(1, s[2] + s[3]), full = Math.min(1, Math.max(s[0], s[4] * 0.8)), b = Math.min(0.8, s[4]);
    for (let c = 0; c < 3; c++) o[k + c] = Math.round(255 * Math.sqrt(Math.max(0, (d.green[c] * (1 - turned) + d.turned[c] * turned) * (1 - b) + d.petal[c] * b))); o[k + 3] = Math.round(255 * full);
  } return o;
}
/** trees: see coats(); lamps: x, y, kind; cars: x, y, direction, shape + 8 x paint. Metres from the middle of the tile. */
export function street(d, { size, x0 = 0, y0 = 0, day = 1 }) {
  const q = readKerbs(d), h = size / 2, pack = (L, n, f) => { if (!L.length) return null; const o = new Float32Array(L.length * n); L.forEach((l, i) => o.set(f(l), i * n)); return o; }, trees = pack(q.trees, 6, (t) => [t[0] - h, t[1] - h, Math.abs(Math.sin(t[0] * 12.9898 + t[1] * 78.233) * 43758.5453) % 1, t[2], t[3], t[4]]);
  return { trees, coat: trees && coats(trees, x0, y0, day), lamps: pack(q.lamps, 3, (l) => [l[0] - h, l[1] - h, l[2]]), cars: pack(q.cars, 4, (c) => [c[0] - h, c[1] - h, c[2], c[3] + 8 * c[4]]) };
}
