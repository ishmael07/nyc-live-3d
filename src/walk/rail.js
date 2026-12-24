// Railings along the quays: the pieces of the water's edge are joined, smoothed and cut into panels of equal length.
export const PANEL = 2.1;
/** S: ax, ay, bx, by, lake for every piece of the edge, land on the left hand going from a to b or on the right; keep(x, y, nx, ny): is there a promenade behind it (n points inland). Returns x, y (middle), direction and length of each panel. */
export function railing(S, keep, inland = 0.45) {
  const key = (x, y) => `${Math.round(x * 40)},${Math.round(y * 40)}`, from = new Map(), to = new Set(), out = [], used = new Set(); for (let k = 0; k < S.length; k += 5) if (!S[k + 4]) { from.set(key(S[k], S[k + 1]), k); to.add(key(S[k + 2], S[k + 3])); }
  const chain = (k0) => { const P = [[S[k0], S[k0 + 1]]]; for (let k = k0; k !== undefined && !used.has(k); k = from.get(key(S[k + 2], S[k + 3]))) { used.add(k); P.push([S[k + 2], S[k + 3]]); } return P; };
  const lines = []; for (const [q, k] of from) if (!to.has(q) && !used.has(k)) lines.push(chain(k)); for (const k of from.values()) if (!used.has(k)) lines.push(chain(k));
  for (let P of lines) {
    if (P.length < 4) continue; for (let r = 0; r < 4; r++) P = P.map((p, i) => (i === 0 || i === P.length - 1 ? p : [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * p[1] + P[i + 1][1]) / 4]));
    // marching squares goes round the land so that the water is on the right
    P = P.map((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * inland, p[1] + ((b[0] - a[0]) / l) * inland]; });
    let [x, y] = P[0]; for (let i = 1; i < P.length; i++) { const [px, py] = P[i], d = Math.hypot(px - x, py - y); const ux = (px - x) / d, uy = (py - y) / d; if (d < PANEL) { if (i < P.length - 1 || d < 0.25) continue; x = px - ux * PANEL; y = py - uy * PANEL; } // the last panel ends where the line ends and overlaps the one before
      const mx = x + (ux * PANEL) / 2, my = y + (uy * PANEL) / 2; if (keep(mx, my, -uy, ux)) out.push(mx, my, Math.atan2(uy, ux), PANEL); x += ux * PANEL; y += uy * PANEL; if (d > PANEL * 1.12) i--; }
  }
  return out;
}
