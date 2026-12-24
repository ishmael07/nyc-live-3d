// The parks one can stand in, by outline or by middle and reach in metres: their name takes the place of the neighbourhood's.
import { toLocal } from '../geo.js';
const LIST = [
  ['Central Park', [-73.9819, 40.7681, -73.973, 40.7644, -73.9493, 40.7969, -73.9582, 40.8006]], ['Prospect Park', [-73.9697, 40.6732, -73.9635, 40.6628, -73.9622, 40.656, -73.9645, 40.6508, -73.972, 40.6508, -73.9797, 40.661]],
  ['Riverside Park', [-73.9858, 40.7806, -73.9836, 40.7797, -73.9716, 40.8009, -73.9622, 40.8144, -73.9641, 40.8152, -73.9742, 40.8016]],
  ['Washington Square Park', -73.9973, 40.7308, 125], ['Bryant Park', -73.9833, 40.7536, 95], ['Madison Square Park', -73.988, 40.7423, 105], ['Union Square', -73.9904, 40.7359, 120], ['Tompkins Square Park', -73.9817, 40.7264, 125], ['The Battery', -74.0157, 40.7033, 210],
  ['Brooklyn Bridge Park', -73.9972, 40.6995, 330], ['Fort Greene Park', -73.9757, 40.6914, 180], ['Marcus Garvey Park', -73.9437, 40.8046, 130], ['Morningside Park', -73.9583, 40.8057, 160], ['Flushing Meadows Corona Park', -73.8448, 40.74, 950], ['Astoria Park', -73.9216, 40.7795, 320], ['City Hall Park', -74.0069, 40.7126, 120],
].map(([name, a, b, r]) => { if (r) return { name, at: toLocal(a, b), r }; const P = []; for (let i = 0; i < a.length; i += 2) P.push(toLocal(a[i], a[i + 1])); return { name, P }; });
export function parkAt(x, y) {
  for (const { name, P, at, r } of LIST) { if (at) { if (Math.hypot(at[0] - x, at[1] - y) < r) return name; continue; } let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) o = !o; if (o) return name; }
  return '';
}
