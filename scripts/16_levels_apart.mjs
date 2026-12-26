#!/usr/bin/env node
// Map pipeline, step 16d: the two roadways of a highway lie beside each other. The lines of the map run nearer together than the lanes are wide (Gowanus Expressway 7.2 m, FDR Drive 4.6 m, three lanes of 10 to 12 m each): the inner lanes of both
// directions lay on each other and cars drove head-on through each other. Each roadway moves to its right as far as it takes and gets narrower where the lanes allow it (never under 2.75 m a lane). Places where roads part or join move as one. Changes public/data/walk/levels.bin in place, format unchanged; a second run finds nothing to do.
// Usage: node scripts/16_levels_apart.mjs [check]
import fs from 'node:fs'; import zlib from 'node:zlib';
import '../test/lib/hook.mjs';
const { parse, createNet } = await import('../src/walk/levels/net.js'), F = new URL('../public/data/walk/levels.bin', import.meta.url), { max, min, hypot, round, abs } = Math;
const raw = zlib.gunzipSync(fs.readFileSync(F)), d = new Uint8Array(raw), V = new DataView(d.buffer), E = await parse(d.buffer.slice(0)); E.forEach((e, i) => { e.i = i; }); const net = await createNet(E), check = process.argv[2] === 'check';
/** the opposite roadway to the left of a place: metres between the two lines, or 0 */
function twin(e, k, t) {
  const dx = e.x[k + 1] - e.x[k], dy = e.y[k + 1] - e.y[k], l = hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, x = e.x[k] + dx * t, y = e.y[k] + dy * t, z = e.z[k] + (e.z[k + 1] - e.z[k]) * t; let best = null;
  net.all(x, y, 14, (q, j, Z) => { if (q === e || !q.one || q.ghost || abs(Z - z) > 1) return; const qx = q.x[j + 1] - q.x[j], qy = q.y[j + 1] - q.y[j], ql = hypot(qx, qy) || 1; if ((qx * ux + qy * uy) / ql > -0.94) return; const o = -((x - q.x[j]) * qy - (y - q.y[j]) * qx) / ql, left = (q.x[j] + qx * 0.5 - x) * -uy + (q.y[j] + qy * 0.5 - y) * ux; const D = abs(o); if (left < 0 && D > 1.5) return; if (D < (e.w + q.w) / 2 - 0.3 && (!best || D < best.d)) best = { d: D, w: q.w }; }); return best;
}
const T = E.map((e) => (e.one && !e.ghost && e.len > 4 ? Array.from(e.x, (_, k) => twin(e, min(k, e.f.length - 1), k === e.f.length ? 1 : 0)) : null)); let km = 0, n = 0;
E.forEach((e, i) => { const t = T[i]; if (!t || !t.some(Boolean)) return; let on = 0; for (let k = 0; k < e.f.length; k++) if (t[k] && t[k + 1]) on += e.s[k + 1] - e.s[k]; if (on) { n++; km += on / 1000; } }); console.log(`${n} roadways with ${km.toFixed(1)} km on top of the other direction`);
if (check) process.exit(km > 4 ? 1 : 0);
// how wide each will be, and how far each of its points moves to the right
const W = E.map((e, i) => { const t = T[i]; if (!t || !e.lanes) return e.w; const D = t.filter(Boolean).map((q) => q.d).sort((a, b) => a - b); if (D.length < t.length * 0.6) return e.w; return min(e.w, max(e.lanes * 2.75 + 0.7, (e.w + D[D.length >> 1]) / 2)); });
const S = E.map((e, i) => { const t = T[i]; if (!t || !t.some(Boolean)) return null; const s = Float32Array.from(t, (q) => (q ? min(3.6, max(0, (W[i] - q.d) / 2 + 0.12)) : 0)); for (let r = 0; r < 2; r++) { for (let k = 1; k < s.length; k++) s[k] = max(s[k], s[k - 1] - (e.s[k] - e.s[k - 1]) / 22); for (let k = s.length - 2; k >= 0; k--) s[k] = max(s[k], s[k + 1] - (e.s[k + 1] - e.s[k]) / 22); } return s; });
const right = (e, k) => { const a = max(0, k - 1), b = min(e.x.length - 1, k + 1), dx = e.x[b] - e.x[a], dy = e.y[b] - e.y[a], l = hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
const nodes = new Map(), key = (e, k) => `${round(e.x[k] * 20)},${round(e.y[k] * 20)},${round(e.z[k] * 25)}`; E.forEach((e, i) => { for (const k of [0, e.x.length - 1]) { const q = key(e, k), N = nodes.get(q) || nodes.set(q, { x: 0, y: 0, n: 0 }).get(q); if (!S[i] || S[i][k] < 0.05) continue; const [a, b] = right(e, k), w = e.hw ? 4 : 1; N.x += a * S[i][k] * w; N.y += b * S[i][k] * w; N.n += w; } }); for (const N of nodes.values()) if (N.n) { N.x /= N.n; N.y /= N.n; }
let p = 8 + V.getUint32(4, true), moved = 0, slim = 0, far = 0; const h = p;
E.forEach((e, i) => {
  const at = p, m = e.x.length, A = nodes.get(key(e, 0)), B = nodes.get(key(e, m - 1)), X = new Float64Array(e.x), Y = new Float64Array(e.y); p += 20 + m * 2 + (m - 1) * 4 + (m - 1) + d[at + 19] * 3; if ((p - h) & 1) p++;
  if (W[i] < e.w - 0.05) { d[at + 5] = round(W[i] * 10); slim++; } if (!S[i] && !A.n && !B.n) return; const own = (k) => { if (!S[i]) return [0, 0]; const r = right(e, k); return [r[0] * S[i][k], r[1] * S[i][k]]; }, o0 = own(0), o1 = own(m - 1), L = min(40, e.len / 2) || 1;
  for (let k = 0; k < m; k++) { const o = own(k), a = max(0, 1 - e.s[k] / L), b = max(0, 1 - (e.len - e.s[k]) / L), dx = o[0] + (A.x - o0[0]) * a + (B.x - o1[0]) * b, dy = o[1] + (A.y - o0[1]) * a + (B.y - o1[1]) * b; X[k] += dx; Y[k] += dy; far = max(far, hypot(dx, dy)); }
  moved++; let x = round(X[0] * 20), y = round(Y[0] * 20), q = at + 20 + m * 2; V.setInt32(at + 10, x, true); V.setInt32(at + 14, y, true); for (let k = 1; k < m; k++) { const u = round(X[k] * 20), v = round(Y[k] * 20); V.setInt16(q, u - x, true); V.setInt16(q + 2, v - y, true); q += 4; x = u; y = v; }
});
fs.writeFileSync(F, zlib.gzipSync(d, { level: 9 })); console.log(`${moved} roadways moved, at most ${far.toFixed(1)} m, ${slim} made narrower`);
