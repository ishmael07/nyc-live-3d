// Reads the building records of a tile and builds one chunk at a time, away from the page's own thread.
import { gunzipSync } from 'fflate';
import { openTiles, dataUrl as kept } from '../../city/source.js';
import { SIZE, CH, CS, chunkTile, chunkOrigin, chunkAt } from '../tile.js';
import { readSolids, centre } from './solids.js';
import { buildChunk, buffers, TONES } from './chunk.js';
import { DIM, TYPES, rnd } from './grammar.js';
import { year } from '../../year.js';
import { hills } from '../../height.js';

let base = '', sample = '', low = false, files = null, portals = null, walls = null /* the ground at the retaining walls, only fetched for the hills */; const tiles = new Map();
/** Which files hold the houses. An answer that is not the list (a server in trouble, the sign-in page of a hotel) is a failure: the next chunk asks again. */
async function list() { const r = await fetch(kept(`${base}solids.json`), { cache: 'no-cache' }); if (r.status === 404) return []; if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error(`The list of houses did not arrive (${r.status})`); const j = await r.json(); return j.files.map((f) => ({ ...f, tiles: openTiles(new URL(f.url, base).href) })); }
/** Tile -> 64 lists of houses, or null where there are no records. */
async function load(tx, ty) {
  for (const f of await (files ||= list().catch((e) => { files = null; throw e; }))) { const [a, b, c, d] = f.z15 || [0, 0, 1e9, 1e9]; if (tx < a || tx > c || ty < b || ty > d) continue; const r = await f.tiles.getZxy(15, tx, ty); if (!r) continue; let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); const { chunks, list: all } = readSolids(u, SIZE), F = hills.on ? await hills.feet(tx, ty).catch(() => null) : null; if (F) all.forEach((b, k) => { b.foot = F.of(k); }); let at = 0; return chunks.map((n, k) => { if (n < 0) return null; const l = all.slice(at, (at += n)); for (const b of l) { b.ox = (k % CH) * CS; b.oy = Math.floor(k / CH) * CS; } return l; }); }
  return null;
}
/** For the test page: two sample squares that do not lie on the tile grid. There is no old city there, so the houses that would keep its shape are plain boxes. */
let samples = null; async function fixture(i, j) {
  samples ||= Promise.all(sample.split(',').map(async (s) => { const [url, x0, y0] = s.split('@'); if (url === 'types') return row(+x0, +y0); const u = new Uint8Array(await (await fetch(url)).arrayBuffer()), { list: all } = readSolids(u[0] === 31 ? gunzipSync(u) : u, SIZE); return all.map((b) => { if (((b.more >> 1) & 3) === 2) b.flags &= ~0x4000; const [x, y] = centre(b.rings[0]); b.wx = +x0; b.wy = +y0; b.key = chunkAt(+x0 + x, +y0 + y).join(); return b; }); })).then((a) => a.flat());
  const [X, Y] = chunkOrigin(i, j), l = (await samples).filter((b) => b.key === `${i},${j}`); for (const b of l) { b.ox = X - b.wx; b.oy = Y - b.wy; } return l.length ? l : null;
}
/** For the test page as well: every type of house once, in its usual size, in two rows that face each other over a street of 16 m. */
const USUAL = { FED: [7.6, 9.6, 3], GRK: [7.6, 11.6, 3], ITL: [7.6, 14, 4], NGQ: [6.1, 13.6, 4], TOL: [7.6, 17.6, 5], TNL: [12, 20, 6], LFT: [7.6, 21.5, 5], LFB: [22, 38, 10], LIM: [22, 48, 12], SET: [30, 95, 25], PWA: [24, 19.5, 6], PWT: [30, 52, 15], WBA: [36, 23, 7], HSP: [34, 38, 14], INT: [34, 90, 23], PMO: [34, 98, 25], GLS: [28, 104, 32], NYB: [24, 36, 11], RWB: [18.3, 9.1, 3], BRH: [18.3, 5.9, 2], FRM: [6.4, 5.8, 2], INF: [12.2, 9, 3], GAR: [15, 5, 1], TAX: [24, 4.6, 1], CIV: [26, 15, 3], CHU: [16, 12, 1], SCH: [40, 18.5, 4] };
function row(x0, y0) {
  const out = []; let at = [0, 0], k = 0; for (const [type, [L, H, floors]] of Object.entries(USUAL)) for (let copy = 0; copy < (L < 15 ? 2 : 1); copy++) {
    const s = at[0] <= at[1] ? 0 : 1, x = at[s], D = Math.min(24, 12 + L / 3), A = DIM[type], yard = A.yard || (A.stoop ? 1.5 : 0), y = s ? 8 + yard : -8 - yard; at[s] += L + (/FRM/.test(type) ? 1 : 0); k++;
    const ring = s ? [x, y, x + L, y, x + L, y + D, x, y + D] : [x + L, y, x, y, x, y - D, x + L, y - D], mix = TONES.mix[type] || [[1, 1]], shop = A.ground === 'shop' || (type === 'TOL' && copy); let q = rnd(k * 97)() * mix.reduce((a, m) => a + m[1], 0), wall = mix[0][0]; for (const [w, p] of mix) if ((q -= p) <= 0) { wall = w; break; }
    out.push({ bin: 5000000 + k * 37, type: TYPES.indexOf(type), floors, H, gz: 0, g: 0, rise: A.stoop?.rise ?? 0, bays: 0, shops: shop ? Math.max(1, Math.round(L / 7.5)) : 0, use: 0, wall, trim: 13, corn: 20, roof: /FRM/.test(type) ? 5 : 1, year: 1900, flags: (shop ? 1 : 0) | (/TOL|TNL|LFT/.test(type) ? 2 : 0) | (A.stoop && !shop ? 32 : 0), front: 0, rings: [new Float64Array(ring)], kinds: [3, 0, 0, 0], lows: [0, 0, 0, 0], names: [], solid: null, more: 0, num: 100 + k * 2, wx: x0, wy: y0, key: chunkAt(x0 + x + L / 2, y0 + y + (s ? D : -D) / 2).join() });
  } return out;
}
const tile = (tx, ty) => { const k = `${tx}/${ty}`; let p = tiles.get(k); if (p) { tiles.delete(k); tiles.set(k, p); return p; } p = load(tx, ty); p.catch(() => tiles.delete(k)); tiles.set(k, p); if (tiles.size > 12) tiles.delete(tiles.keys().next().value); return p; };
self.onmessage = async ({ data: m }) => {
  if (m.base !== undefined) { base = m.base; sample = m.sample || ''; low = m.low; portals = m.portals || null; if (m.hills?.on) { hills.start(m.hills); walls = import('../climb/earth.js').then((e) => e.join()).catch(() => 0); } return; } const { id, i, j, near } = m; year.take(m.year);
  try {
    const l = sample ? await fixture(i, j) : (await tile(...chunkTile(i, j)))?.[(((j % CH) + CH) % CH) * CH + (((i % CH) + CH) % CH)]; if (!l) return self.postMessage({ id, i, j, near, none: true }); const [X, Y] = chunkOrigin(i, j); if (hills.on) await Promise.all([walls, hills.around(X + CS / 2, Y + CS / 2, CS).catch(() => 0)]); const t = performance.now(), o = buildChunk(l, { near, low, X, Y, portals, ground: hills.on ? (x, y) => hills.land(X + x, Y + y) /* with the retaining walls: that is what is drawn and walked on */ : null }); o.ms = performance.now() - t; self.postMessage({ id, i, j, near, ...o }, [...new Set(buffers(o))]);
  } catch (e) { self.postMessage({ id, i, j, near, error: String(e?.message || e) }); }
};
