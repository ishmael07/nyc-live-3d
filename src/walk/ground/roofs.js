// What stands under a roof over the sidewalk (sheds.js), written into the picture that the ground of a block looks up: the snow with a thickness knows it only round the player (../snowfield.js), the ground beyond asks here.
// It lies in the lower four bits of the kind of sidewalk, state.js picture 2, third byte: 0 open .. 15 under the planks. The shader rounds the kind (x 32) and never sees them.
import { CS, chunkAt } from '../tile.js';
const { floor, ceil, min, max, round } = Math;
/** Under the roof over a sidewalk no snow falls; the wind blows a little in at its open sides. r: [x, y of its first corner at the wall, along the wall, away from it, length, depth]; 0..1, above one half the ground is free. */
export function sheltered([ax, ay, ux, uy, nx, ny, L, D], x, y) { const u = (x - ax) * ux + (y - ay) * uy, v = (x - ax) * nx + (y - ay) * ny; return v < -0.4 ? 0 : max(0, min(1, 0.5 + (min(u, L - u, D - v) - 0.4) / 0.9)); }
/** Writes roofs into the picture `side` (n x n points, h apart, corner at ox, oy). True if something changed. */
export function write(side, n, h, ox, oy, roofs) {
  let any = false; for (const r of roofs) {
    const [ax, ay, ux, uy, nx, ny, L, D] = r, X = [ax, ax + ux * L, ax + nx * D, ax + ux * L + nx * D].map((v) => (v - ox) / h), Y = [ay, ay + uy * L, ay + ny * D, ay + uy * L + ny * D].map((v) => (v - oy) / h);
    for (let j = max(0, floor(min(...Y)) - 1); j <= min(n - 1, ceil(max(...Y)) + 1); j++) for (let i = max(0, floor(min(...X)) - 1); i <= min(n - 1, ceil(max(...X)) + 1); i++) { const v = round(15 * sheltered(r, ox + i * h, oy + j * h)), q = (n * n + j * n + i) * 4 + 2; if (v > (side[q] & 15)) { side[q] = (side[q] & 224) | v; any = true; } }
  }
  return any;
}
/** A block has come: its roofs go into its own picture and into those beside it, and theirs into its. */
export function roofed(streets, c) {
  const { chunks, H } = streets, put = (to, from) => { const t = to?.sideMap; if (t && from?.under?.length && write(t.image.data, t.image.width, H, to.ox, to.oy, from.under)) t.needsUpdate = true; }, [i, j] = chunkAt(c.ox + CS / 2, c.oy + CS / 2);
  put(c, c); for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { const o = chunks.get(`${i + a},${j + b}`); if (!o?.ox) continue; put(o, c); put(c, o); }
}
