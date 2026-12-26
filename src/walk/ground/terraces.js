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
/** The round basins of fountains.js (its test compares them): middle and half width. */
export const BASINS = [[-1471.9, -1021.6, 11.66], [-654.8, 289.3, 7.11], [-2838.3, -3897.5, 6.75], [773.1, 3821, 14.12]];
/** Basins that rise from the pavement stand on stone, not in the lawn: middle, and how far the stone goes. Bryant Park: its round terrace in the survey; the two of Stuyvesant Square: a walk of three metres round them, an estimate. */
export const APRONS = [[-346.3, 1556, 7], [-298.2, -725.3, 7.6], [-372.7, -683.9, 7.6]];
/** Their edge is a circle, as the stone round them is. The field of the water knows corners of a metre only, and between those and the stone grass looked out of the basin. */
export function basins(t, F) {
  for (const [X, Y, r] of BASINS) { const x = X - t.x0, y = Y - t.y0, R = r + 2, a = Math.max(0, Math.ceil((x - R) / H)), b = Math.min(TN - 1, Math.floor((x + R) / H)), c = Math.max(0, Math.ceil((y - R) / H)), d = Math.min(TN - 1, Math.floor((y + R) / H));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = j * TN + i, e = Math.hypot(i * H - x, j * H - y); if (e > R) continue; F.green[k] = 0; F.plaza[k] = Math.max(1, F.plaza[k]); F.wet[k] = Math.max(0, Math.min(1, 0.5 - (e - r + 0.1) / H)); F.hasWater = true; } }
  for (const [X, Y, r] of APRONS) { const x = X - t.x0, y = Y - t.y0, R = r + H; for (let j = Math.max(0, Math.ceil((y - R) / H)); j <= Math.min(TN - 1, Math.floor((y + R) / H)); j++) for (let i = Math.max(0, Math.ceil((x - R) / H)); i <= Math.min(TN - 1, Math.floor((x + R) / H)); i++) { const k = j * TN + i, e = Math.hypot(i * H - x, j * H - y); if (e > r + H * 0.5) continue; F.green[k] = 0; F.plaza[k] = Math.max(1, F.plaza[k]); } }
}
/** Where a square goes down to a pond its edge is stone: no strip of lawn between the paving and the water. The park lies under the lake in the map, and the slope of the bank showed it. */
export function edges(F, reach = 2) {
  if (!F.hasWater) return 0; const { wet, plaza, green } = F, hit = []; for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { const k = j * TN + i; if (!(wet[k] > 0) || !(green[k] > 0)) continue; let near = false; for (let b = Math.max(0, j - reach); b <= Math.min(TN - 1, j + reach) && !near; b++) for (let a = Math.max(0, i - reach); a <= Math.min(TN - 1, i + reach); a++) { const q = b * TN + a; if (plaza[q] > 0.5 && wet[q] < 0.5 && green[q] < 0.5) { near = true; break; } } if (near) hit.push(k); }
  for (const k of hit) { green[k] = 0; plaza[k] = Math.max(1, plaza[k]); } return hit.length;
}
