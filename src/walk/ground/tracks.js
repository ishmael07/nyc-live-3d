// Tracks that lie on the ground: the yards at Hudson Yards and Sunnyside, the Long Island Rail Road at Woodside. The map draws the same lines (city/style.js: railbed, rail); here they get their ballast, sleepers and rails (pieces.js, glsl.js: WALK).
// Runs in the worker, once for a tile. Lines are relative to the corner of the tile.
import { SIZE } from '../tile.js';
import { TN, H } from '../build.js';

/** Half the bed: it goes a little beyond the sleepers, so that the beds of a yard meet (its tracks lie 4 to 5 m apart). */
export const BED = 2.5;
const { hypot, min, max, floor, ceil } = Math;
/** What of a line is seen on the ground: not in a tunnel, not on a bridge, not under the level of the streets. */
export const onGround = (r) => r.s !== 't' && r.s !== 'b' && !(r.l < 0);
/** The lines cut into steps of at most `step` metres, at the edges of the tile, and wherever free(x, y) says no: a street, a house, water. */
export function tracksOf(rails, free, step = 9) {
  const out = []; for (const r of rails || []) { if (!onGround(r)) continue; const p = r.pts; let run = []; const end = () => { if (run.length > 1) out.push(run); run = []; };
    for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay; let a = 0, b = 1; for (const [o, d] of [[ax, dx], [ay, dy]]) { if (Math.abs(d) < 1e-9) { if (o < 0 || o > SIZE) b = -1; continue; } const u = -o / d, v = (SIZE - o) / d; a = max(a, min(u, v)); b = min(b, max(u, v)); }
      const l = hypot(dx, dy) * (b - a); if (b <= a || l < 0.05) { if (b <= a) end(); continue; } if (a > 0) end(); const n = ceil(l / step), at = (k) => { const f = a + ((b - a) * k) / n; return [ax + dx * f, ay + dy * f]; }; if (!run.length) run.push(at(0));
      for (let k = 0; k < n; k++) { const q = at(k), z = at(k + 1), m = at(k + 0.5); if (free(...m)) { if (!run.length) run.push(q); run.push(z); } else end(); } if (b < 1) end(); }
    end(); }
  return out;
}
/** No lawn, no tree and no blade of grass between the rails. Returns the grid of what they cover, or null. */
export function clearTracks(t, F) {
  const L = (t.rails || []).filter(onGround); if (!L.length) return null; const o = new Uint8Array(TN * TN), R = BED + 0.4; let any = false;
  for (const { pts: p } of L) for (let k = 0; k + 3 < p.length; k += 2) for (let n = ceil(hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 12) || 1, u = 0; u < n; u++) { const dx = (p[k + 2] - p[k]) / n, dy = (p[k + 3] - p[k + 1]) / n, ax = p[k] + dx * u, ay = p[k + 1] + dy * u, l2 = dx * dx + dy * dy || 1; for (let j = max(0, ceil((min(ay, ay + dy) - R) / H)), j1 = min(TN - 1, floor((max(ay, ay + dy) + R) / H)); j <= j1; j++) for (let i = max(0, ceil((min(ax, ax + dx) - R) / H)), i1 = min(TN - 1, floor((max(ax, ax + dx) + R) / H)); i <= i1; i++) { const f = max(0, min(1, ((i * H - ax) * dx + (j * H - ay) * dy) / l2)); if (hypot(i * H - ax - dx * f, j * H - ay - dy * f) < R) { const q = j * TN + i; if (F.road[q] < 0.4) continue; o[q] = 1; F.green[q] = 0; any = true; } } }
  return any ? o : null;
}
