// The surface of the water as loose things and swimmers feel it: the mean height of the tide and the four long waves. Where the picture of the water works out its own long waves once a frame (view.waves, uniforms uLong and uEyeP: kx, ky, height, phase now), those very numbers are used; else quiet small ones.
import { hills } from '../../height.js';
import { TIDE } from '../water.js';
const { sin, cos, sqrt, max, min } = Math;
const OWN = [[0.265, 0.021], [0.385, 0.017], [0.528, 0.013], [0.757, 0.01]].map(([k, a], i) => ({ x: k * cos(-0.6 + i * 0.3), y: k * sin(-0.6 + i * 0.3), z: a, w: 0, run: sqrt(9.81 * k) }));
export function createSurface({ streets, view = () => null }) {
  let t = 0, waves = null; const at = { x: 0, y: 0 };
  /** The long waves over the mean water, metres. open: 0 close to a wall, 1 where it is wide. */
  function swell(x, y, open = 1) { let h = 0; const U = waves, L = U ? U.uLong.value : OWN, e = U ? U.uEyeP.value : at; for (const q of L) { const a = q.x * (x - e.x) + q.y * (y - e.y) - q.w, m = sqrt(q.x * q.x + q.y * q.y) * q.z; h += q.z * (sin(a) - 0.5 * m * cos(2 * a)); } return h * open; }
  return {
    swell, tick(dt) { t += dt; for (const q of OWN) q.w = (q.run * t) % 6.283185307; const u = view()?.waves?.uniforms; waves = u?.uLong && u.uEyeP ? u : null; },
    /** Height of the water at a place, as solid things have their heights; NaN where there is none. */
    height(x, y) { const d = streets.dry ? streets.dry(x, y) : 9; if (!(d < -0.05) || !streets.get(x, y)) return NaN; return TIDE + swell(x, y, max(0.25, min(1, -d / 25))) + (hills.on ? hills.h(x, y) : 0); },
  };
}
