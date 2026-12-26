// Works out the light between the houses off the main thread (see volume.js). The houses come from the same files as those on the screen.
import { gunzipSync } from 'fflate';
import { openTiles } from '../../city/source.js';
import { tileToLocal } from '../../geo.js';
import { LEVELS, readBuildings } from '../homes.js';
import { readSolids } from '../city/solids.js';
import { SIZE, CH, CS, Z, tileAt } from '../tile.js';
import { parseTones } from '../mat/tones.js';
import raw from '../../../public/data/walk/tones.json' with { type: 'json' };
import { fromRecords, fromOutlines } from './outlines.js';
import { createSolver, N, STEP, DEPTH } from './volume.js';
import { skyAt } from './atmo.js';
import { TERRACE } from '../climb/built.js';

const files = {}, tiles = new Map(), TONES = parseTones(raw), open = (u) => (files[u] ||= openTiles(u)); let base = '', list = null, S = null, map = '';
/** Houses of one zoom-15 tile: the records, and where the city has none the old outlines. */
async function load(tx, ty) {
  const { x0, y0, size } = tileToLocal(Z, tx, ty), Y0 = y0 - size, out = []; let has = null; list ||= fetch(`${base}solids.json`).then((r) => (r.ok ? r.json() : { files: [] })).catch(() => { list = null; return { files: [] }; });
  for (const f of (await list).files) { const [a, b, c, d] = f.z15 || [0, 0, 1e9, 1e9]; if (tx < a || tx > c || ty < b || ty > d) continue; const r = await open(new URL(f.url, base).href).getZxy(Z, tx, ty); if (!r) continue; let u = new Uint8Array(r.data); if (u[0] === 31 && u[1] === 139) u = gunzipSync(u); const q = readSolids(u, SIZE); has = q.chunks; out.push(...fromRecords(q.list.filter((b) => !TERRACE.bins.includes(b.bin)) /* two outlines in the park that are no houses: where they lay it was pitch dark */, x0, Y0, TONES)); break; }
  if (!has || has.some((n) => n < 0)) for (const l of LEVELS) { const k = 2 ** (Z - l.z), a = Math.floor(tx / k), b = Math.floor(ty / k), d = await open(base + l.file).getZxy(l.z, a, b); if (!d) continue; const old = readBuildings(new Uint8Array(d.data), { ...tileToLocal(l.z, a, b), extent: l.extent }).list.filter((h) => { const x = (h.x0 + h.x1) / 2 - x0, y = (h.y0 + h.y1) / 2 - Y0; return x >= 0 && y >= 0 && x < size && y < size && (!has || has[Math.floor(y / CS) * CH + Math.floor(x / CS)] < 0); }); out.push(...fromOutlines(old)); }
  return out;
}
/** Houses that touch a rectangle. A house belongs to the tile its middle lies in, so the neighbours are asked too when it is near the edge. */
async function houses(x0, y0, x1, y1) {
  const L = [], [a, d] = tileAt(x0 - 40, y0 - 40), [c, b] = tileAt(x1 + 40, y1 + 40); for (let x = a; x <= c; x++) for (let y = b; y <= d; y++) { const k = `${x}/${y}`; let p = tiles.get(k); if (p) tiles.delete(k); else { p = load(x, y); p.catch(() => tiles.delete(k)); } tiles.set(k, p); if (tiles.size > 9) tiles.delete(tiles.keys().next().value); L.push(p); }
  return (await Promise.all(L)).flat().filter((h) => h.x1 > x0 && h.y1 > y0 && h.x0 < x1 && h.y0 < y1);
}
const F = new Float32Array(1), I = new Int32Array(F.buffer), half = (v) => { F[0] = v; const b = I[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112, m = b & 0x7fffff; if (e <= 0) return e < -10 ? s : s | ((m | 0x800000) >> (14 - e)); return e >= 31 ? s | 0x7bff : s | (e << 10) | (m >> 13); };
self.onmessage = async ({ data: m }) => {
  try {
    base = new URL(m.base, self.location.href).href; S ||= createSolver(); const ms = {}; await S.solve(m.x, m.y, { sun: m.sun, sunE: m.sunE, skyE: m.sky.E, skyL: (d) => skyAt(m.sky, d, m.sun), key: m.key, snow: m.snow, wet: m.wet }, houses, ms);
    const out = new Uint16Array(N * N * DEPTH * 4), D = S.data; for (let i = 0; i < out.length; i++) out[i] = half(D[i]);
    // the heights around, for what hides what: cells of 2 m
    const [ox, oy] = S.origin, n = S.WIN / 2, k = `${ox},${oy}`; let top = null; if (k !== map) { top = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) top[j * n + i] = S.h[S.slot(ox + i * 2 + 1, oy + j * 2 + 1)]; map = k; }
    self.postMessage({ id: m.id, x: m.x, y: m.y, vx: S.wide.I * STEP, vy: S.wide.J * STEP, nx: S.fine.I, ny: S.fine.J, data: out, top, n, cell: 2, hx: ox, hy: oy, eye: S.even(m.x, m.y), mir: S.mir, ms }, top ? [out.buffer, top.buffer] : [out.buffer]);
  } catch (e) { S = null; map = ''; self.postMessage({ id: m.id, error: String(e?.stack || e) }); }
};
