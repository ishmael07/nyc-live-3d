// The speed limit where a car is: 25 mph everywhere in the city since 2014 unless a sign says something else. The exceptions come from the city's own list (scripts/15_limits.mjs).
const CELL = 25, W = 4096, H0 = 2048;
/** A square of the map and which way the street runs through it, as one number. */
export const cellOf = (x, y, h) => ((Math.floor(y / CELL) + H0) * W + Math.floor(x / CELL) + H0) * 4 + (((Math.round((h / Math.PI) * 4) % 4) + 4) % 4);
export function readLimits(d) { const m = new Map(); let p = 0; while (p < d.length) { const v = d[p], n = d[p + 1] | (d[p + 2] << 8) | (d[p + 3] << 16); p += 4; let c = 0; for (let i = 0; i < n; i++) { let r = 0, k = 1, b; do { b = d[p++]; r += (b & 127) * k; k *= 128; } while (b & 128); c += r; m.set(c, v); } } return m; }
/** M: readLimits() or null; big: 1 on a bridge or in a tunnel, 2 on a highway, 3 on a ramp, where 0 means that the list does not know. The neighbours count too, since the two maps differ by a few metres. */
export function limitAt(M, x, y, h, big = false) {
  const fall = big === 3 ? 0 : big > 1 ? 45 : 25; if (!M) return fall; const look = (layer) => { let best = 0, bd = 1e9; for (const q of [0, 1, -1]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const v = M.get(cellOf(x + i * 12, y + j * 12, h + (q * Math.PI) / 4) * 2 + layer), d = Math.abs(i) + Math.abs(j) + Math.abs(q) * 1.5; if (v && d < bd) { bd = d; best = v; } } return best; };
  return big === 3 ? look(1) : big ? look(1) || look(0) || fall : look(0) || fall;
}
