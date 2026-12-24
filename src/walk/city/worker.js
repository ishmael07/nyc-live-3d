// Reads the building records of a tile and builds one chunk at a time, away from the page's own thread.
import { gunzipSync } from 'fflate';
import { openTiles } from '../../city/source.js';
import { SIZE, CH, CS, chunkTile, chunkOrigin, chunkAt } from '../tile.js';
import { readSolids, centre } from './solids.js';
import { buildChunk, buffers } from './chunk.js';

let base = '', sample = '', low = false, files = null; const tiles = new Map();
async function list() { const r = await fetch(`${base}solids.json`, { cache: 'no-cache' }); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return []; const j = await r.json(); return j.files.map((f) => ({ ...f, tiles: openTiles(new URL(f.url, base).href) })); }
/** Tile -> 64 lists of houses, or null where there are no records. */
async function load(tx, ty) {
  for (const f of await (files ||= list().catch((e) => { files = null; throw e; }))) { const [a, b, c, d] = f.z15 || [0, 0, 1e9, 1e9]; if (tx < a || tx > c || ty < b || ty > d) continue; const r = await f.tiles.getZxy(15, tx, ty); if (!r) continue; let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); const { chunks, list: all } = readSolids(u, SIZE); let at = 0; return chunks.map((n, k) => { if (n < 0) return null; const l = all.slice(at, (at += n)); for (const b of l) { b.ox = (k % CH) * CS; b.oy = Math.floor(k / CH) * CS; } return l; }); }
  return null;
}
/** For the test page: two sample squares that do not lie on the tile grid. */
let samples = null; async function fixture(i, j) {
  samples ||= Promise.all(sample.split(',').map(async (s) => { const [url, x0, y0] = s.split('@'), u = new Uint8Array(await (await fetch(url)).arrayBuffer()), { list: all } = readSolids(u[0] === 31 ? gunzipSync(u) : u, SIZE); return all.map((b) => { const [x, y] = centre(b.rings[0]); b.wx = +x0; b.wy = +y0; b.key = chunkAt(+x0 + x, +y0 + y).join(); return b; }); })).then((a) => a.flat());
  const [X, Y] = chunkOrigin(i, j), l = (await samples).filter((b) => b.key === `${i},${j}`); for (const b of l) { b.ox = X - b.wx; b.oy = Y - b.wy; } return l.length ? l : null;
}
const tile = (tx, ty) => { const k = `${tx}/${ty}`; let p = tiles.get(k); if (p) { tiles.delete(k); tiles.set(k, p); return p; } p = load(tx, ty); p.catch(() => tiles.delete(k)); tiles.set(k, p); if (tiles.size > 12) tiles.delete(tiles.keys().next().value); return p; };
self.onmessage = async ({ data: m }) => {
  if (m.base !== undefined) { base = m.base; sample = m.sample || ''; low = m.low; return; } const { id, i, j, near } = m;
  try {
    const l = sample ? await fixture(i, j) : (await tile(...chunkTile(i, j)))?.[(((j % CH) + CH) % CH) * CH + (((i % CH) + CH) % CH)]; if (!l) return self.postMessage({ id, i, j, near, none: true }); const [X, Y] = chunkOrigin(i, j), t = performance.now(), o = buildChunk(l, { near, low, X, Y }); o.ms = performance.now() - t; self.postMessage({ id, i, j, near, ...o }, [...new Set(buffers(o))]);
  } catch (e) { self.postMessage({ id, i, j, near, error: String(e?.message || e) }); }
};
