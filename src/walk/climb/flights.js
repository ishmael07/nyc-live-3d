// The step streets of the city: from the line of the map and the ground below it to flights of steps with landings, as they are built. Pure, so the tests can walk on them.
// A flight has risers of 15 to 17.5 cm, treads of 30 to 36 cm and 14 steps at the most, then comes a landing. The ground of the hills is a grid with cells of 4.8 m, so the stairs lie on it or a little over it, never below it.
const { max, min, round, floor, ceil, hypot } = Math;
export const RISE = 0.165, GO = 0.33, FLIGHT = 14, REST = 1.4;

/** line: [x, y, z, ...] from the lower end up, w: width in metres; ground(x, y): height over the sea.
 *  -> { L, w, x, y, s: the line, z0, z1, parts: [{ a, b, za, zb, n }] from below, n steps from a to b (0: a landing) } or null where no steps are needed */
export function planFlights(line, w, ground) {
  const n = line.length / 3, x = [], y = [], s = [0]; for (let i = 0; i < n; i++) { x.push(line[i * 3]); y.push(line[i * 3 + 1]); if (i) s.push(s[i - 1] + hypot(x[i] - x[i - 1], y[i] - y[i - 1])); }
  const L = s[n - 1]; if (!(L > 2.4)) return null; const W = max(2.2, min(5, w * 0.82)), D = { L, w: W, x, y, s, parts: [] }, step = 0.4, m = ceil(L / step), G = new Float32Array(m + 1);
  for (let i = 0; i <= m; i++) { const q = at(D, (L * i) / m); let g = -1e9; for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) g = max(g, ground(q.x - q.uy * o * W, q.y + q.ux * o * W)); G[i] = g; }
  const g0 = ground(x[0], y[0]), g1 = ground(x[n - 1], y[n - 1]), H = g1 - g0; if (H < 0.45) return null; const N = max(2, round(H / RISE)), r = H / N, go = min(GO, max(0.28, (L * 0.94) / N)), most = N * go > L * 0.75 ? FLIGHT : N * go > L * 0.55 ? 11 : 8, over = (a) => G[min(m, max(0, round((a / L) * m)))];
  // from the upper end down: a landing goes back until the steps below it may begin, so that nowhere the ground comes through. Where that leaves too little room, the ground may lie a little higher, and is dug away
  for (const deep of [0, 0.15, 0.3, 0.5, 0.8, 1.2, 9]) {
    const P = []; let z = g1, a = L, left = N, ok = true; while (left > 0) {
      let c = min(left, most); if (left > most && left < most + 4) c = ceil(left / 2); const more = min(ceil(left / most) - 1, floor(max(0, a - left * go) / REST)), need = left * go + more * REST; let b = a - (P.length ? REST : 0), good = false; if (b < need) b = min(a, need); if (b > a + 1e-6 || need > a + 0.5) { ok = false; break; }
      for (; b >= need - 0.35; b -= step / 2) { good = true; for (let i = 0; i <= c && good; i++) if (z - i * r < over(b - i * go) - deep) good = false; if (good) break; } if (!good) { if (deep < 9) { ok = false; break; } b = min(a, need); }
      if (a - b > 0.02) P.push({ a: b, b: a, za: z, zb: z, n: 0 }); P.push({ a: b - c * go, b, za: z - c * r, zb: z, n: c }); a = b - c * go; z -= c * r; left -= c;
    }
    if (!ok) continue; if (a > 0.02) P.push({ a: 0, b: a, za: z, zb: z, n: 0 }); D.parts = P.reverse(); D.deep = deep; break;
  }
  if (!D.parts.length) return null; D.r = r; D.go = go; D.z0 = g0; D.z1 = g1; D.n = N; const q = D.parts[0]; if (q.a < 0) q.a = min(0, q.a); D.x0 = min(...x) - W; D.x1 = max(...x) + W; D.y0 = min(...y) - W; D.y1 = max(...y) + W; return D;
}
/** A place on the line: { x, y, ux, uy }. */
export function at(D, s) { let k = 0; const n = D.s.length; while (k < n - 2 && D.s[k + 1] < s) k++; const l = D.s[k + 1] - D.s[k] || 1, ux = (D.x[k + 1] - D.x[k]) / l, uy = (D.y[k + 1] - D.y[k]) / l, t = s - D.s[k]; return { x: D.x[k] + ux * t, y: D.y[k] + uy * t, ux, uy }; }
/** Where a place lies: { s along, o to the left }, or null beside the stairs. m: so much more on each side. */
export function onto(D, x, y, m = 0) {
  if (x < D.x0 - m || x > D.x1 + m || y < D.y0 - m || y > D.y1 + m) return null; let b = null, bd = 1e9; const e = D.parts[0].a; for (let k = 0; k + 1 < D.s.length; k++) { const l = D.s[k + 1] - D.s[k] || 1, ux = (D.x[k + 1] - D.x[k]) / l, uy = (D.y[k + 1] - D.y[k]) / l, px = x - D.x[k], py = y - D.y[k], t = px * ux + py * uy, c = max(k ? 0 : e, min(l, t)), d = hypot(px - ux * c, py - uy * c); if (d < bd) { bd = d; b = { s: D.s[k] + c, o: py * ux - px * uy, end: (k === 0 && t < e - 0.02) || (k + 2 === D.s.length && t > l + 0.02), ux, uy }; } }
  return b && !b.end && bd <= D.w / 2 + m ? b : null;
}
/** Height over the sea at s: of the body (an even slope) and of the foot (the tread itself). */
export const heightAt = (D, s, tread = false) => { for (const p of D.parts) if (s <= p.b + 1e-6 || p === D.parts[D.parts.length - 1]) { if (!p.n) return p.za; const k = max(0, min(1, (s - p.a) / (p.b - p.a))); return tread ? p.za + ((p.zb - p.za) * min(p.n, floor(k * p.n + 1e-6) + 1)) / p.n : p.za + (p.zb - p.za) * min(1, k + 0.5 / p.n); } return D.z0; };
/** The same for any line: where the way goes down again in between it is taken apart there. -> a list of stairs */
export function climbs(line, w, ground, deep = 0) {
  const n = line.length / 3; if (n < 2) return []; const D = planFlights(line, w, ground); if (!D) return []; let top = 0, k = 0; for (let i = 1; i + 1 < n; i++) { const d = heightAt(D, D.s[i]) - ground(D.x[i], D.y[i]); if (d > top) { top = d; k = i; } } if (top < 2.9 || deep > 2 || n < 4) return top < 4 ? [D] : [];
  const turn = (a) => { const m = a.length / 3; if (ground(a[0], a[1]) <= ground(a[m * 3 - 3], a[m * 3 - 2])) return a; const o = []; for (let i = m - 1; i >= 0; i--) o.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); return o; }, L = [...line]; return [...climbs(turn(L.slice(0, k * 3 + 3)), w, ground, deep + 1), ...climbs(turn(L.slice(k * 3)), w, ground, deep + 1)];
}
