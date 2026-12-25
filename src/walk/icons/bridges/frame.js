// The frame of a bridge: t runs along its middle line, o across it (positive to the left of t), z above the street. The line may bend. Only numbers, no three.js, so that workers and tests can use it.
const { hypot, max, min } = Math;
/** Smooth curve through points [t, z] that never overshoots (monotone cubic). */
export function curve(P) {
  const n = P.length, h = [], d = [], m = new Array(n).fill(0); for (let i = 0; i + 1 < n; i++) { h.push(P[i + 1][0] - P[i][0]); d.push((P[i + 1][1] - P[i][1]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i + 1 < n; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (t) => { if (t <= P[0][0]) return P[0][1]; if (t >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (t > P[i + 1][0]) i++; const s = (t - P[i][0]) / h[i], a = s * s, b = a * s; return (2 * b - 3 * a + 1) * P[i][1] + (b - 2 * a + s) * h[i] * m[i] + (3 * a - 2 * b) * P[i + 1][1] + (b - a) * h[i] * m[i + 1]; };
}
/** Main cable of a suspension bridge: `top` at both towers, `low` in the middle; over the side spans the same curve hangs on to the anchorage at `end`. */
export const cable = (L, side, top, low, end, straight = false) => (t) => { if (t >= 0 && t <= L) return low + (top - low) * ((2 * t) / L - 1) ** 2; const s = min(1, (t < 0 ? -t : t - L) / side), sag = straight ? 0 : (top - low) * (side / L) ** 2; return top + (end - top) * s - 4 * sag * s * (1 - s); };

/** Middle line of a bridge from points of the map. p: x, y, ...; t0: t of the first point. */
export class Line {
  constructor(p, t0) {
    const n = (this.n = p.length / 2); this.x = []; this.y = []; this.t = [t0]; this.ux = []; this.uy = []; for (let i = 0; i < n; i++) { this.x.push(p[i * 2]); this.y.push(p[i * 2 + 1]); if (i) this.t.push(this.t[i - 1] + hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])); }
    for (let i = 0; i < n; i++) { const a = max(0, i - 1), b = min(n - 1, i + 1), dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a], l = hypot(dx, dy) || 1; this.ux.push(dx / l); this.uy.push(dy / l); }
    this.box = [min(...this.x), min(...this.y), max(...this.x), max(...this.y)];
  }
  seg(t) { let a = 0, b = this.n - 2; while (a < b) { const m = (a + b + 1) >> 1; if (this.t[m] <= t) a = m; else b = m - 1; } return a; }
  /** Direction of the line at t: [x, y], of length 1. */
  dir(t, out = [0, 0]) { const i = this.seg(t), k = max(0, min(1, (t - this.t[i]) / (this.t[i + 1] - this.t[i]))), x = this.ux[i] + (this.ux[i + 1] - this.ux[i]) * k, y = this.uy[i] + (this.uy[i + 1] - this.uy[i]) * k, l = hypot(x, y); out[0] = x / l; out[1] = y / l; return out; }
  place(t, o, out = [0, 0]) { const i = this.seg(t), k = (t - this.t[i]) / (this.t[i + 1] - this.t[i]); this.dir(t, D); out[0] = this.x[i] + (this.x[i + 1] - this.x[i]) * k - D[1] * o; out[1] = this.y[i] + (this.y[i + 1] - this.y[i]) * k + D[0] * o; return out; }
  along(x, y, out = [0, 0]) {
    let best = 1e18, bt = 0, bo = 0; for (let i = 0; i + 1 < this.n; i++) { const ax = this.x[i], ay = this.y[i], dx = this.x[i + 1] - ax, dy = this.y[i + 1] - ay, l = this.t[i + 1] - this.t[i]; let k = ((x - ax) * dx + (y - ay) * dy) / (l * l); if (i > 0) k = max(0, k); if (i + 2 < this.n) k = min(1, k); const ex = x - ax - dx * k, ey = y - ay - dy * k, d = ex * ex + ey * ey; if (d < best) { best = d; bt = this.t[i] + k * l; bo = (dx * ey - dy * ex) / l; } }
    for (let n = 0; n < 2; n++) { this.place(bt, 0, C); this.dir(bt, D); const ex = x - C[0], ey = y - C[1]; bt += ex * D[0] + ey * D[1]; bo = D[0] * ey - D[1] * ex; } out[0] = bt; out[1] = bo; return out; // the sides turn smoothly where the line bends in a corner
  }
}
const D = [0, 0], C = [0, 0];
