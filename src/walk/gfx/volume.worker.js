// Works out the light between the houses off the main thread (see volume.js). Tiles come from the same files as the old city.
import { openTiles } from '../../city/source.js';
import { tileToLocal, OX, OY, MERC_PER_M } from '../../geo.js';
import { LEVELS, readBuildings } from '../homes.js';
import { raster, solve, lightAt, SPAN, N } from './volume.js';
import { skyAt } from './atmo.js';

const files = {}, tiles = new Map(); let R = null, at = '';
async function houses(base, x0, y0, side) {
  const list = []; for (const l of LEVELS) { const q = 2 ** l.z, X = (v) => Math.floor((OX + v * MERC_PER_M) * q), Y = (v) => Math.floor((OY - v * MERC_PER_M) * q); for (let a = X(x0); a <= X(x0 + side); a++) for (let b = Y(y0 + side); b <= Y(y0); b++) {
    const k = `${l.z}/${a}/${b}`; if (!tiles.has(k)) { const d = await (files[l.file] ||= openTiles(base + l.file)).getZxy(l.z, a, b); tiles.set(k, d ? readBuildings(new Uint8Array(d.data), { ...tileToLocal(l.z, a, b), extent: l.extent }).list : []); if (tiles.size > 24) tiles.delete(tiles.keys().next().value); } const t = tiles.get(k); if (t) list.push(...t); } } return list;
}
const F = new Float32Array(1), I = new Int32Array(F.buffer), half = (v) => { F[0] = v; const b = I[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112, m = b & 0x7fffff; if (e <= 0) return e < -10 ? s : s | ((m | 0x800000) >> (14 - e)); return e >= 31 ? s | 0x7bff : s | (e << 10) | (m >> 13); };
self.onmessage = async ({ data: m }) => {
  try {
    const t0 = performance.now(), side = 576, cell = 2, x0 = m.x - side / 2, y0 = m.y - side / 2, key = `${m.x},${m.y}`; if (at !== key) { R = raster(await houses(m.base, x0, y0, side), x0, y0, side / cell, cell); at = key; }
    const t1 = performance.now(), vx = m.x - SPAN / 2, vy = m.y - SPAN / 2, S = solve(R, { sun: m.sun, sunE: m.sunE, skyE: m.sky.E, skyL: (d) => skyAt(m.sky, d, m.sun), x0: vx, y0: vy }), out = new Uint16Array(S.data.length); for (let i = 0; i < out.length; i++) out[i] = half(S.data[i]);
    const top = new Uint16Array(R.h.length); for (let i = 0; i < top.length; i++) top[i] = R.h[i] * 10;
    self.postMessage({ id: m.id, x: m.x, y: m.y, vx, vy, data: out, top, n: R.n, cell: R.cell, hx: R.x0, hy: R.y0, eye: lightAt(S.data, N / 2, N / 2, 1, 0, 0, 0), ms: [t1 - t0, performance.now() - t1] }, [out.buffer, top.buffer]);
  } catch (e) { at = ''; self.postMessage({ id: m.id, error: String(e) }); }
};
