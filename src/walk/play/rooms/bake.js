// The light of a room, worked out once per corner while the room is built: how much of its lamps, of its accent lamps and of the sky in the window arrives there, and how closed in the place is.
// What stands in the way are the boxes the furniture has named (Room.shade). So there is a shadow under every table, and the back of a deep shop is darker than its window.
const { sqrt, max, min, abs, round, floor, hypot } = Math;
export const FULL = [4, 4, 1, 1]; // what a byte of 255 means, stored as a square root: lamps, accent, share of the window (0..1), openness

/** Is the way p -> p + d free of the boxes? O: flat list of x0 y0 z0 x1 y1 z1. */
export function free(O, px, py, pz, dx, dy, dz) {
  const ix = 1 / (abs(dx) < 1e-9 ? 1e-9 : dx), iy = 1 / (abs(dy) < 1e-9 ? 1e-9 : dy), iz = 1 / (abs(dz) < 1e-9 ? 1e-9 : dz);
  for (let i = 0; i < O.length; i += 6) {
    let a = (O[i] - px) * ix, b = (O[i + 3] - px) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (O[i + 1] - py) * iy; b = (O[i + 4] - py) * iy; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue;
    a = (O[i + 2] - pz) * iz; b = (O[i + 5] - pz) * iz; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t1 > t0 && t1 > 0.004 && t0 < 0.985) { if (t0 <= 0.004 && t1 < 0.02) continue; return false; }
  } return true;
}
/** Up to six lamps that stand for all of them: for people and things that move about. */
export function fewer(L, n = 6) {
  if (L.length <= n) return L.map((l) => ({ ...l })); const s = [...L].sort((a, b) => a.y - b.y || a.x - b.x), o = []; for (let k = 0; k < n; k++) { const g = s.slice(floor((k * s.length) / n), floor(((k + 1) * s.length) / n)), p = g.reduce((a, l) => a + l.p, 0) || 1; o.push({ x: g.reduce((a, l) => a + l.x * l.p, 0) / p, y: g.reduce((a, l) => a + l.y * l.p, 0) / p, z: g.reduce((a, l) => a + l.z * l.p, 0) / p, p }); } return o;
}
const DIRS = [[0, 0, 1], [0.8, 0, 0.5], [-0.8, 0, 0.5], [0, 0.8, 0.5], [0, -0.8, 0.5]];
/** room: Room with lamps, occ, and win = [x0, x1, z0, z1, y] or null. Returns the bytes for every corner of `shape` and the factor that brings the lamps to 1 at table height. */
export function light(room, shapes, { low = false, open = false } = {}) {
  const O = new Float32Array(room.occ.length * 6); room.occ.forEach((b, i) => O.set(b, i * 6)); const L = room.lamps.filter((l) => !l.warm), A = room.lamps.filter((l) => l.warm), w = room.win, S = [];
  if (w) { const nx = low ? 3 : 5, nz = 2, da = ((w[1] - w[0]) * (w[3] - w[2])) / nx / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) S.push([w[0] + ((w[1] - w[0]) * (i + 0.5)) / nx, w[4], w[2] + ((w[3] - w[2]) * (j + 0.5)) / nz, da]); }
  const from = (list, x, y, z, a, b, c, most) => { let e = 0; const near = list.length > most ? list.map((l) => [hypot(l.x - x, l.y - y, l.z - z) / sqrt(l.p + 0.01), l]).sort((p, q) => p[0] - q[0]).slice(0, most).map((p) => p[1]) : list; for (const l of near) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, d = sqrt(d2) || 1e-3, co = (dx * a + dy * b + dz * c) / d; if (co <= 0) continue; const em = l.all ? 1 : 0.25 + 0.75 * max(0, dz / d), v = (l.p * co * em) / (d2 + 0.12); if (v < 0.004) continue; if (free(O, x, y, z, dx, dy, dz)) e += v; } return e; };
  const at = (x, y, z, a, b, c) => { // one place
    const m = from(L, x, y, z, a, b, c, low ? 4 : 9), q = from(A, x, y, z, a, b, c, low ? 2 : 5); let day = 0, o = 0; for (const s of S) { const dx = s[0] - x, dy = s[1] - y, dz = s[2] - z, d2 = max(0.18, dx * dx + dy * dy + dz * dz), d = sqrt(d2), co = (dx * a + dy * b + dz * c) / d, cw = -dy / d; if (co <= 0 || cw <= 0) continue; if (free(O, x, y, z, dx, dy, dz)) day += (s[3] * co * cw) / d2 / 3.14159; }
    const tx = abs(c) > 0.7 ? [1, 0, 0] : [-b, a, 0], tl = hypot(...tx) || 1, t = tx.map((v) => v / tl), u = [b * t[2] - c * t[1], c * t[0] - a * t[2], a * t[1] - b * t[0]]; for (let i = 0; i < 5; i++) { const D = DIRS[i], X = t[0] * D[0] + u[0] * D[1] + a * D[2], Y = t[1] * D[0] + u[1] * D[1] + b * D[2], Z = t[2] * D[0] + u[2] * D[1] + c * D[2], k = 0.75, in1 = x + X * k > 0 && x + X * k < room.W && y + Y * k > 0 && y + Y * k < room.D && z + Z * k > 0 && z + Z * k < room.H; o += (free(O, x, y, z, X * k, Y * k, Z * k) ? 1 : 0.25) * (in1 ? 1 : 0.72) * (i ? 0.17 : 0.32); }
    return [m, q, min(1, day), o]; };
  // the measure: what arrives on a table, anywhere in the room
  let mean = 0, dm = 0, n = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { const x = (room.W * (i + 0.5)) / 5, y = 0.4 + ((room.D - 0.8) * (j + 0.5)) / 7; let m = 0; for (const l of L) { const dx = l.x - x, dy = l.y - y, dz = l.z - 0.95, d2 = dx * dx + dy * dy + dz * dz, d = sqrt(d2); if (dz > 0) m += (l.p * (dz / d) * (l.all ? 1 : 0.25 + 0.75 * (dz / d))) / (d2 + 0.12); } mean += m; for (const s of S) { const dx = s[0] - x, dy = s[1] - y, dz = s[2] - 0.95, d2 = dx * dx + dy * dy + dz * dz, d = sqrt(d2); if (dz > 0) dm += (s[3] * (dz / d) * max(0, -dy / d)) / d2 / 3.14159; } n++; }
  const norm = open ? 2.4 : L.length ? n / max(1e-3, mean) : 1, am = open ? 0 : 0.42, ad = min(0.12, (dm / n) * 0.9 + 0.01), out = [], cache = new Map(); for (const l of L) l.p *= norm; const enc = (v, k) => round(sqrt(min(1, max(0, v) / FULL[k])) * 255);
  for (const s of shapes) { const P = s.P.a, N = s.N.a, B = new Uint8Array(s.n * 4); for (let i = 0; i < s.n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 4] / 127, b = N[i * 4 + 1] / 127, c = N[i * 4 + 2] / 127; const key = ((round(x * 5) + 50) * 73856093) ^ ((round(y * 5) + 50) * 19349663) ^ ((round(z * 6) + 50) * 83492791) ^ ((round(a * 1.6) + 2) * 25 + (round(b * 1.6) + 2) * 5 + round(c * 1.6) + 2) * 2654435; let v = cache.get(key); if (!v) { const e = at(x + a * 0.03, y + b * 0.03, z + c * 0.03, a, b, c), k = 0.3 + 0.7 * e[3]; v = [enc(e[0] + am * k, 0), enc(e[1], 1), enc(e[2] + ad * k, 2), enc(e[3], 3)]; cache.set(key, v); }
    B[i * 4] = v[0]; B[i * 4 + 1] = v[1]; B[i * 4 + 2] = v[2]; B[i * 4 + 3] = v[3]; } out.push(B); }
  return { lit: out, few: fewer(L), places: cache.size };
}
