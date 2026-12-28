// One zoom-15 map tile (926 m square) as plain numbers in the local metre frame, for the street builder and the route finder.
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader as Pbf } from 'pbf';
import { tileToLocal, OX, OY, MERC_PER_M } from '../geo.js';

export const Z = 15, N = 2 ** Z, SIZE = 1 / N / MERC_PER_M, CH = 8, CS = SIZE / CH; // tiles per side of the world, tile and chunk size in metres
export const tileAt = (x, y) => [Math.floor((OX + x * MERC_PER_M) * N), Math.floor((OY - y * MERC_PER_M) * N)];
// chunks: every tile is cut into 8 x 8; numbered from the south-west so that x and y grow with metres
export const chunkAt = (x, y) => [Math.floor((OX / MERC_PER_M + x) / CS), Math.floor(((1 - OY) / MERC_PER_M + y) / CS)];
export const chunkOrigin = (i, j) => [i * CS - OX / MERC_PER_M, j * CS - (1 - OY) / MERC_PER_M];
export const chunkTile = (i, j) => [Math.floor(i / CH), N - 1 - Math.floor(j / CH)];

/** Lines and polygons with coordinates relative to the tile's south-west corner; `q` keeps the exact tile units of road points. */
export function decodeTile(data, tx, ty) {
  const v = new VectorTile(new Pbf(new Uint8Array(data))), t = tileToLocal(Z, tx, ty), X0 = t.x0, Y0 = t.y0 - t.size;
  const read = (name, keep) => {
    const L = v.layers[name], out = []; if (!L) return out; const k = SIZE / L.extent;
    for (let i = 0; i < L.length; i++) {
      const f = L.feature(i), p = f.properties; if (keep && !keep(p)) continue;
      const g = f.loadGeometry().map((r) => { const a = new Float64Array(r.length * 2); r.forEach((pt, j) => { a[j * 2] = pt.x * k; a[j * 2 + 1] = SIZE - pt.y * k; }); return a; });
      if (f.type === 3) out.push({ ...p, rings: g }); else for (const pts of g) if (pts.length > 2 || f.type === 1) out.push({ ...p, pts });
    }
    return out;
  };
  return { tx, ty, x0: X0, y0: Y0, roads: read('road'), paths: read('path'), land: read('land'), water: read('water'), rails: read('rail'), labels: read('label') };
}
