// How a train covers the track between two stops: it pulls away, runs up to a cruising speed, slows for curves and brakes into the
// platform, all within what New York's cars do. The cruising speed is chosen so that the run takes exactly the time the MTA predicts.
const ACC = 1.05, BRK = 1.15, TOP = 24.5, SIDE = 0.8; // m/s², m/s², m/s (55 mph), sideways acceleration allowed in a curve
import { hills } from '../height.js';
const p = [0, 0, 0], q = [0, 0, 0], r = [0, 0, 0], G = [0, 0];
/** A car on the hills: c between the places a and b of its two trucks (x, y, metres over the ground THERE). Its z counts from the ground under its middle, and the shader leans what stands on the ground with the slope of that ground (hill:tilt, less and less from 0.6 to 1.4 m over it): so both are asked for here, or a car on a level track bobs over every street that crosses above it. hills.land, not hills.h: that one answers with the floor of the car for whoever rides in it. */
export function poise(c, a, b) {
  const A = hills.land(a[0], a[1]), B = hills.land(b[0], b[1]), L = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z = (a[2] + A + b[2] + B) / 2 - hills.land(c.x, c.y), t = Math.max(0, Math.min(1, (z - 0.6) / 0.8)); hills.grade(c.x, c.y, G);
  c.z = z; c.pitch = Math.atan((a[2] + A - b[2] - B) / L - ((G[0] * (a[0] - b[0]) + G[1] * (a[1] - b[1])) / L) * (1 - t * t * (3 - 2 * t)));
}

// speed each spot on the way from stop i to the next allows
function limits(path, i) {
  const c = (path._lim ||= []); if (c[i]) return c[i]; const a = path.at[i], L = path.at[i + 1] - a, n = Math.max(4, Math.min(260, Math.ceil(L / 9))), ds = L / n, v = new Float32Array(n + 1);
  for (let k = 0; k <= n; k++) { const s = a + k * ds, W = 22; path.point(s - W, p); path.point(s, q); path.point(s + W, r); let d = Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]); d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / W; v[k] = Math.max(4.4, Math.min(TOP, Math.sqrt(SIDE / Math.max(d, 1e-4)))); } // the sharpest curves (City Hall, South Ferry, Union Sq) are taken at 10 mph
  return (c[i] = { n, ds, v });
}
function drive(l, cap, v, t) { // fills speeds and times, returns the total
  const { n, ds } = l; v[0] = 0; for (let k = 1; k <= n; k++) v[k] = Math.min(l.v[k], cap, Math.sqrt(v[k - 1] ** 2 + 2 * ACC * ds)); v[n] = 0; for (let k = n - 1; k > 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[k + 1] ** 2 + 2 * BRK * ds));
  t[0] = 0; for (let k = 1; k <= n; k++) t[k] = t[k - 1] + (2 * ds) / (v[k] + v[k - 1]); return t[n];
}
/** Metres from stop i after `t` seconds of a run that takes `span` seconds. */
export function travel(path, i, t, span) {
  const L = path.at[i + 1] - path.at[i]; if (t <= 0 || L <= 0) return 0; if (t >= span) return L; if (L < 30) { const u = t / span; return L * u * u * (3 - 2 * u); }
  const c = (path._run ||= []); let e = c[i];
  if (!e || Math.abs(e.span - span) > 0.01) {
    const l = limits(path, i); e = c[i] = { span, l, v: e?.v || new Float32Array(l.n + 1), t: e?.t || new Float32Array(l.n + 1) }; let lo = 1.2, hi = TOP;
    if (drive(l, hi, e.v, e.t) < span) { for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (drive(l, m, e.v, e.t) > span) lo = m; else hi = m; } drive(l, hi, e.v, e.t); }
    e.k = e.t[l.n] / span; // what is left over (or a time no train could keep) stretches the run a little
  }
  const { l, v, t: T } = e, x = t * e.k; let lo = 0, hi = l.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= x) lo = m; else hi = m - 1; }
  const D = T[lo + 1] - T[lo], u = x - T[lo]; return Math.min(L, lo * l.ds + v[lo] * u + ((v[lo + 1] - v[lo]) * u * u) / (2 * D));
}
