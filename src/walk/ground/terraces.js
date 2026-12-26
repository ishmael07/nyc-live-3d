// What a paved square is laid with, where it is not the grey stone of the others. The outline comes from the map (land "plaza"); here is only which square has which floor.
//   plaza of a tile's field: 0 none, 1 granite setts as everywhere, 2 (BRICK) red brick in herringbone, in squares framed by bands of granite
// The brick is drawn in glsl.js (WALK) out of the place alone: no picture, no uniform.
import { TN, H } from '../build.js';

export const BRICK = 2;
/** at: middle in metres (geo.js), r: how far the floor goes, floor: see above. Bethesda: the lower terrace round the fountain and the landing by the arcade, bricks laid in the 1860s and again in the 1980s. */
export const TERRACES = [{ name: 'Bethesda Terrace', at: [773.1, 3821], r: 84, floor: BRICK }];
/** Gives the squares of a tile their floor. Call after everything else that paves (build.js tileField, facts.js pads). */
export function terraces(t, F) {
  for (const q of TERRACES) { const x = q.at[0] - t.x0, y = q.at[1] - t.y0, a = Math.max(0, Math.ceil((x - q.r) / H)), b = Math.min(TN - 1, Math.floor((x + q.r) / H)), c = Math.max(0, Math.ceil((y - q.r) / H)), d = Math.min(TN - 1, Math.floor((y + q.r) / H));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = j * TN + i; if (F.plaza[k] > 0 && F.road[k] > 1.5 && Math.hypot(i * H - x, j * H - y) < q.r) F.plaza[k] = Math.min(1, F.plaza[k]) * q.floor; } }
}
