// Where the great bridges of the East River run and how high: towers, deck, cables. Only numbers, so that the model (src/walk/icons/bridges.js), the trains and the tests agree.
// Every bridge has a frame of its own: t runs along the bridge from the middle of the tower on the Manhattan side, o across it (positive to the left of t), z above the street.
// The city of the map is flat, so the ends come down to the street more steeply than they do in reality. Heights are the published ones above high water, less 3 m for the bank.
const { hypot, abs, max, min } = Math;

/** Smooth curve through points [t, z] that never overshoots (monotone cubic). */
export function curve(P) {
  const n = P.length, h = [], d = [], m = new Array(n).fill(0); for (let i = 0; i + 1 < n; i++) { h.push(P[i + 1][0] - P[i][0]); d.push((P[i + 1][1] - P[i][1]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i + 1 < n; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (t) => { if (t <= P[0][0]) return P[0][1]; if (t >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (t > P[i + 1][0]) i++; const s = (t - P[i][0]) / h[i], a = s * s, b = a * s; return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + s) * h[i] * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h[i] * m[i + 1]; };
}
/** Main cable of a suspension bridge: `top` at both towers, `low` in the middle; over the side spans the same curve hangs on to the anchorage at `end`. */
const cable = (L, side, top, low, end, straight = false) => (t) => { if (t >= 0 && t <= L) return low + (top - low) * ((2 * t) / L - 1) ** 2; const s = min(1, (t < 0 ? -t : t - L) / side), sag = straight ? 0 : (top - low) * (side / L) ** 2; return top + (end - top) * s - 4 * sag * s * (1 - s); };

// ---------------------------------------------------------------- Manhattan Bridge (1909): spans 221 + 448 + 221 m, cables 98 m above the water at the towers, 41 m of air under the middle
const MB = {
  key: 'manhattan', a: [-968.86, -3471.64], b: [-794.02, -3884.14], L: 448, side: [221, 221], from: -727, to: 1137, half: 18.4, names: /^Manhattan Bridge/,
  /** Lower roadway, in the middle. The bottom of the trusses is 1.3 m lower. */
  deck: curve([[-727, 0.16], [-690, 3.9], [-657, 8.6], [-594, 13.6], [-516, 18.6], [-433, 23.4], [-351, 27.7], [-293, 30.7], [-221, 34.2], [0, 37.9], [224, 39.4], [448, 37.9], [669, 34.2], [742, 31.9], [800, 28.9], [877, 23.2], [935, 18.9], [986, 14.8], [1040, 10], [1078, 6.9], [1110, 3.2], [1137, 0.16]]),
  /** How far the two upper roadways lie above it. */
  up: curve([[-727, 0], [-690, 0.6], [-657, 1.5], [-594, 3.2], [-516, 5.3], [-440, 6.9], [896, 6.9], [1000, 5.1], [1078, 1.6], [1110, 0.5], [1137, 0]]),
  cable: cable(448, 221, 95, 50, 41.8), cables: [-14.6, -6.1, 6.1, 14.6], anchor: [[-293, -221], [669, 728]],
  /** Where one can walk: [t0, t1, o0, o1]. Here the two paths outside the trusses. */
  walks: [[-727, 1137, 15.05, 18.05], [-727, 1137, -18.05, -15.05]], path: 0,
  // trains of the map cross at 8.6 m on tracks drawn close together: on foot they ride where the real ones do, beside the inner trusses under the upper roadways
  rails: { from: -500, to: 1002, down: 22, z: 0.35, o: (o) => (o > 0 ? 8.1 + (o - 4.8) * 0.9 : -8.1 + (o + 3.7) * 1.05) },
};
// ---------------------------------------------------------------- Brooklyn Bridge (1883): spans 283.5 + 486.3 + 283.5 m, floor of the tower arches 36.4 m above the water, 41 m of air under the middle
const BB = {
  key: 'brooklyn', a: [-1546, -3642.6], b: [-1210.3, -3995.3], L: 486.3, side: [283.5, 283.5], from: -704, to: 1104, half: 13.1,
  deck: curve([[-704, 0.16], [-690, 1], [-650, 4.2], [-622, 6.2], [-560, 9.8], [-396, 19.6], [-322, 23.7], [-283.5, 25.4], [-16, 33.4], [16, 33.4], [243, 39.4], [470.3, 33.4], [502.3, 33.4], [770, 25.4], [809, 22.8], [884, 15.6], [980, 8.6], [1022, 6.2], [1067, 4.9], [1090, 1.7], [1104, 0.16]]),
  /** How far the promenade lies above the roadways. */
  up: curve([[-704, 0], [-600, 0], [-420, 5.5], [905, 5.5], [1040, 0], [1104, 0]]), path: 1,
  cable: cable(486.3, 283.5, 79, 43.2, 27.2), cables: [-12.7, -3.75, 3.75, 12.7], anchor: [[-322.5, -283.5], [769.8, 808.8]],
  /** The promenade; at the towers it widens and goes round the middle pier. */
  walks: [[-704, -13.5, -2.35, 2.35], [-15, -8.7, -7.3, 7.3], [-9.6, 9.6, 2.85, 7.3], [-9.6, 9.6, -7.3, -2.85], [8.7, 15, -7.3, 7.3], [13.5, 472.8, -2.35, 2.35], [471.3, 477.6, -7.3, 7.3], [476.7, 495.9, 2.85, 7.3], [476.7, 495.9, -7.3, -2.85], [495, 501.3, -7.3, 7.3], [499.8, 1104, -2.35, 2.35]],
};
export const BRIDGES = [MB, BB];
/** Height of the path one walks on. */
export const tread = (b, t) => b.deck(t) + (b.path ? b.up(t) : 0);
/** Keeps a walker of radius r on the paths of a bridge. at: [t, o], changed in place; false when there is no path at t. */
export function keep(b, at, r = 0) {
  let best = null, far = 1e9; for (const w of b.walks) { if (at[0] < w[0] || at[0] > w[1]) continue; const o = max(w[2] + r, min(w[3] - r, at[1])), d = abs(o - at[1]); if (d < far) { far = d; best = o; } } if (best == null) return false; at[1] = best; return true;
}
for (const b of BRIDGES) { const l = hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]); b.u = [(b.b[0] - b.a[0]) / l, (b.b[1] - b.a[1]) / l]; b.turn = Math.atan2(b.u[1], b.u[0]); }
/** City -> frame of the bridge: [t, o]. */
export const along = (b, x, y, out = [0, 0]) => { const dx = x - b.a[0], dy = y - b.a[1]; out[0] = dx * b.u[0] + dy * b.u[1]; out[1] = dy * b.u[0] - dx * b.u[1]; return out; };
/** Frame of the bridge -> city. */
export const place = (b, t, o, out = [0, 0]) => { out[0] = b.a[0] + t * b.u[0] - o * b.u[1]; out[1] = b.a[1] + t * b.u[1] + o * b.u[0]; return out; };

const q = [0, 0], smooth = (x) => { const s = max(0, min(1, x)); return s * s * (3 - 2 * s); };
/** Lifts a point of a train on to the real height of the bridge it crosses. p: x, y, z in the city, changed in place. Off while the map is seen from above, where bridges lie at the height of the streets. */
export const LIFT = { on: false, at(p) {
  for (const b of BRIDGES) { const r = b.rails; if (!r) continue; along(b, p[0], p[1], q); const [t, o] = q; if (t < r.from - r.down || t > r.to + r.down || abs(o) > 16 || p[2] < -9) continue;
    const k = t < r.from ? smooth(1 - (r.from - t) / r.down) : t > r.to ? smooth(1 - (t - r.to) / r.down) : 1, w = o + (r.o(o) - o) * k, z = b.deck(t) + r.z; p[2] = z * k - 9 * (1 - k); place(b, t, w, q); p[0] = q[0]; p[1] = q[1]; return true; }
  return false;
} };
/** Streets of the map that lie high up on these bridges: on foot nothing of them belongs on the ground or the water. */
export const RAISED = /^(Manhattan|Brooklyn|Williamsburg|Ed Koch Queensboro|Queensboro) Bridge/;
