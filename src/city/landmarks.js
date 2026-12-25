// Hand-made models for the things building footprints cannot describe: the great bridges, the Statue of Liberty,
// the Unisphere, the Vessel, Coney Island. The map is flat (decks at z = 0), so bridge towers are given their height above the deck.
import earcut from 'earcut';
import { toLocal } from '../geo.js';
import { Mesh } from './mesh.js';

const STEEL = { blue: [118, 142, 158], grey: [148, 154, 158], wburg: [140, 134, 142], green: [120, 146, 138], buff: [142, 128, 108], red: [150, 74, 62], white: [208, 212, 214] };
const GRANITE = [158, 142, 122], CABLE = [96, 98, 100];

// extruded vertical plate: outline + holes in (t, z) metres, t along direction a, thickness d across
function plate(M, cx, cy, a, d, outline, holes, c) {
  const flat = [], hi = []; for (const r of [outline, ...holes]) { if (flat.length) hi.push(flat.length / 2); for (const p of r) flat.push(p[0], p[1]); }
  const T = earcut(flat, hi.length ? hi : null), nx = -Math.sin(a), ny = Math.cos(a), P = (t, z, s) => [cx + t * Math.cos(a) + nx * s, cy + t * Math.sin(a) + ny * s, z];
  for (const s of [d / 2, -d / 2]) for (let i = 0; i < T.length; i += 3) M.face([0, 1, 2].map((k) => P(flat[T[i + k] * 2], flat[T[i + k] * 2 + 1], s)), c, 0, 999);
  for (const r of [outline, ...holes]) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; M.face([P(p[0], p[1], d / 2), P(q[0], q[1], d / 2), P(q[0], q[1], -d / 2), P(p[0], p[1], -d / 2)], c, 0, 999); }
}
const arch = (t0, t1, z0, zs, zt, n = 6) => { // pointed gothic opening
  const m = (t0 + t1) / 2, w = (t1 - t0) / 2, o = [[t0, z0], [t1, z0]];
  for (let k = 0; k <= n; k++) { const u = k / n; o.push([m + w * Math.cos((u * Math.PI) / 2) ** 0.8, zs + (zt - zs) * Math.sin((u * Math.PI) / 2)]); }
  for (let k = n - 1; k >= 0; k--) { const u = k / n; o.push([m - w * Math.cos((u * Math.PI) / 2) ** 0.8, zs + (zt - zs) * Math.sin((u * Math.PI) / 2)]); }
  return o;
};

const towers = {
  brooklyn(M, x, y, a, H) {
    plate(M, x, y, a, 13, [[-21.5, -2], [21.5, -2], [20.5, H * 0.93], [21.5, H * 0.93], [21.5, H], [-21.5, H], [-21.5, H * 0.93], [-20.5, H * 0.93]], [arch(-15.6, -5.4, 0, H * 0.42, H * 0.76), arch(5.4, 15.6, 0, H * 0.42, H * 0.76)], GRANITE);
    M.box(x, y, 45, 15.5, a, H, H + 1.6, GRANITE); for (const t of [-18.5, 0, 18.5]) M.box(x + t * Math.cos(a), y + t * Math.sin(a), 6.5, 15.2, a, 0, H * 0.5, GRANITE);
  },
  steel(M, x, y, a, H, o) {
    const w = o.w, legs = o.legs || [-w, w], c = o.c, ca = Math.cos(a), sa = Math.sin(a), at = (t, z) => [x + t * ca, y + t * sa, z];
    for (const t of legs) { M.box(x + t * ca, y + t * sa, o.leg || 3.4, o.deep || 6, a, 0, H, c); M.cone(x + t * ca, y + t * sa, 1.6, 0.5, H, H + 3.5, c, 6); }
    const beams = o.beams || [0.12, 0.5, 0.96], o0 = legs[0], o1 = legs[legs.length - 1];
    for (const f of beams) M.bar(at(o0, H * f), at(o1, H * f), 2.4, c, 2.6);
    if (o.x) { const n = o.x, z0 = H * (o.x0 || 0.14), dz = (H * 0.95 - z0) / n; for (let i = 0; i < n; i++) for (let k = 0; k + 1 < legs.length; k++) if (!(o.open && k === 1)) { M.bar(at(legs[k], z0 + i * dz), at(legs[k + 1], z0 + (i + 1) * dz), 0.9, c); M.bar(at(legs[k + 1], z0 + i * dz), at(legs[k], z0 + (i + 1) * dz), 0.9, c); } }
    if (o.arch) { const r = o1 - o0, N = 8; for (let k = 0; k < N; k++) { const g = (u) => at(o0 + r * u, H * o.arch + H * 0.12 * Math.sin(u * Math.PI)); M.bar(g(k / N), g((k + 1) / N), 2, c, 3); } }
  },
};

/* On the map a bridge lies at the height of the street. On foot it has to hang where it really does: BUILD_VS lifts what carries one of these marks by M.oy / 10 metres.
   UP: lifted. UP + 1: only the top is lifted, the foot stays on the ground (legs, piers). + 2: seen on foot only (the deck, which on the map is the road itself). */
const UP = -32766;
/** Deck, anchorages and ramps of a bridge that hangs `up` metres high; from s0 to s1 along it, w: half its width, ramps: how far it runs on over land before it is down on the street. */
function aloft(M, P, a, s0, s1, w, up, c, ramps = [0, 0]) {
  const oy = M.oy, ox = M.ox, strip = (s, t, h, k) => { M.ox = UP + 2; for (const [x, y, z, x1, y1, z1, n] of [[-w, 0, -0.35, w, 0, -0.35, [0, 0, 1]], [w, 0, -2.6, -w, 0, -2.6, [0, 0, -1]], [-w, 0, -2.6, -w, 0, -0.35, [Math.sin(a - Math.PI / 2), -Math.cos(a - Math.PI / 2), 0]], [w, 0, -0.35, w, 0, -2.6, [-Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2), 0]]]) { M.room(4, 6); const i = M.n, v = (q, e, u, f) => { const p = P(q, 0, e); M.oy = Math.round(f * 10); M.v(p[0], p[1], u, 999, 0, 0, ...n, z < -1 && n[2] < 0 ? [70, 72, 74] : c, 0); }; v(s, x, z, h); v(t, x, z, k); v(t, x1, z1, k); v(s, x1, z1, h); M.quad(i, i + 1, i + 2, i + 3); void y; void y1; } };
  const post = (s, h, d, wide, col) => { M.ox = UP + 3; M.oy = Math.round(h * 10); const p = P(s, 0, 0); M.box(p[0], p[1], wide, d, a, 0, 0.5, col); };
  for (let i = 0; i < 12; i++) strip(s0 + ((s1 - s0) * i) / 12, s0 + ((s1 - s0) * (i + 1)) / 12, up, up);
  for (const [s, d, R] of [[s0, -1, ramps[0]], [s1, 1, ramps[1]]]) { post(s + d * 22, up - 2.6, 44, w * 2 + 9, GRANITE); strip(...(d < 0 ? [s - 44, s] : [s, s + 44]), up, up); if (!R) continue; const h = (k) => up * (1 - k), N = Math.ceil(R / 40); for (let i = 0; i < N; i++) { const t0 = s + d * (44 + (R * i) / N), t1 = s + d * (44 + (R * (i + 1)) / N), h0 = h(i / N), h1 = h((i + 1) / N); d > 0 ? strip(t0, t1, h0, h1) : strip(t1, t0, h1, h0); if (i && h0 > 6) post(t0, h0 - 2.6, 3, w * 1.7, GRANITE); } }
  M.ox = ox; M.oy = oy;
}
function suspension(M, A, B, o) {
  if (o.up) { M.ox = UP; M.oy = o.up * 10; }
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, a = Math.atan2(uy, ux) + Math.PI / 2, px = -uy, py = ux, H = o.H;
  if (o.up) M.ox = UP + 1; for (const p of [A, B]) towers[o.tower](M, p[0], p[1], a, H, o); if (o.up) M.ox = UP;
  const P = (s, z, off) => [A[0] + ux * s + px * off, A[1] + uy * s + py * off, z], low = o.low || 3;
  for (const off of o.cables) {
    const main = (s) => low + (H - low) * ((2 * s) / L - 1) ** 2, N = 28; let q = null;
    for (let i = 0; i <= N; i++) { const p = P((L * i) / N, main((L * i) / N), off); if (q) M.bar(q, p, o.cw || 0.7, o.cc || CABLE); q = p; }
    const step = o.step || 14; for (let s = step; s < L - step / 2; s += step) if (main(s) > 2.5) M.bar(P(s, 0.5, off), P(s, main(s), off), 0.16, o.cc || CABLE);
    for (const [s0, dir, len] of [[0, -1, o.side[0]], [L, 1, o.side[1]]]) {
      const f = (t) => H * (1 - t) ** (o.straight ? 1 : 1.55); q = null;
      for (let i = 0; i <= 10; i++) { const p = P(s0 + dir * len * (i / 10), Math.max(0.5, f(i / 10)), off); if (q) M.bar(q, p, o.cw || 0.7, o.cc || CABLE); q = p; }
      if (!o.straight) for (let s = step; s < len; s += step) if (f(s / len) > 2.5) M.bar(P(s0 + dir * s, 0.5, off), P(s0 + dir * s, f(s / len), off), 0.16, o.cc || CABLE);
      if (o.stays) for (let k = 1; k <= 9; k++) M.bar(P(s0, H * 0.97, off), P(s0 + dir * k * 12, 0.5, off), 0.12, CABLE);
    }
    if (o.stays) for (const [s0, dir] of [[0, 1], [L, -1]]) for (let k = 1; k <= 10; k++) M.bar(P(s0, H * 0.97, off), P(s0 + dir * k * 12, 0.5, off), 0.12, CABLE);
  }
  if (o.truss) for (const off of o.truss) { // stiffening truss / railings along the deck edge
    const h = o.th || 3, s0 = -o.side[0], s1 = L + o.side[1], n = Math.round((s1 - s0) / 16), d = (s1 - s0) / n;
    M.bar(P(s0, h, off), P(s1, h, off), 0.5, o.c || STEEL.grey); for (let i = 0; i < n; i++) M.bar(P(s0 + i * d, i & 1 ? h : 0, off), P(s0 + (i + 1) * d, i & 1 ? 0 : h, off), 0.35, o.c || STEEL.grey);
  }
  if (o.up) aloft(M, (s, z, off) => P(s, z, off), a, -o.side[0], L + o.side[1], (o.truss || [0, o.w])[1], o.up, o.c || STEEL.grey, o.ramps);
}

// cantilever through-truss (Queensboro): peaks at the four towers
function queensboro(M, T, c) {
  const S = [0]; for (let i = 1; i < T.length; i++) S.push(S[i - 1] + Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]));
  const L = S[3], ux = (T[3][0] - T[0][0]) / L, uy = (T[3][1] - T[0][1]) / L, P = (s, z, off) => [T[0][0] + ux * s - uy * off, T[0][1] + uy * s + ux * off, z], H = 58, a = Math.atan2(uy, ux);
  const top = (s) => { let d = 1e9; for (const t of S) d = Math.min(d, Math.abs(s - t)); return 14 + (H - 14) * Math.max(0, 1 - d / 135) ** 1.7; };
  for (const off of [-13.5, 13.5]) {
    const N = Math.round((L + 270) / 18); let q = null;
    for (let i = 0; i <= N; i++) { const s = -135 + ((L + 270) * i) / N, t = P(s, top(s), off), b = P(s, 1, off); M.bar(b, t, 0.7, c); if (q) { M.bar(q[0], t, 1.2, c); M.bar(q[1], b, 1, c); M.bar(i & 1 ? q[0] : q[1], i & 1 ? b : t, 0.6, c); } q = [t, b]; }
    for (const t of S) { const p = P(t, 0, off); M.box(p[0], p[1], 4, 3, a, 0, H, c); M.cone(p[0], p[1], 1.6, 0.1, H, H + 11, c, 6); }
  }
  for (const t of S) for (const f of [0.35, 0.7, 0.98]) M.bar(P(t, H * f, -13.5), P(t, H * f, 13.5), 1.6, c, 2);
}

function archBridge(M, A, B, H, w, c, step = 16) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, n = Math.round(L / step), P = (s, z, off) => [A[0] + ux * s - uy * off, A[1] + uy * s + ux * off, z];
  const lo = (s) => H * 0.84 * (1 - (2 * s / L - 1) ** 2), hi = (s) => 14 + (H - 14) * (1 - (2 * s / L - 1) ** 2);
  for (const off of [-w, w]) { let q = null; for (let i = 0; i <= n; i++) { const s = (L * i) / n, a = P(s, lo(s), off), b = P(s, hi(s), off); M.bar(a, b, 0.7, c); if (lo(s) > 2) M.bar(P(s, 0.4, off), a, 0.35, c); if (q) { M.bar(q[0], a, 1.3, c); M.bar(q[1], b, 1.3, c); M.bar(q[i & 1], i & 1 ? a : b, 0.6, c); } q = [a, b]; } }
  for (let i = 1; i < n; i++) { const s = (L * i) / n; M.bar(P(s, hi(s), -w), P(s, hi(s), w), 0.6, c); }
}

function stayed(M, A, B, H, w, c, n = 8, reach = 150, up = 0) { // cable-stayed, two towers (or one when A === B direction only)
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, a = Math.atan2(uy, ux);
  if (up) M.oy = up * 10; for (const p of [A, B]) for (const off of [-w, w]) {
    const x = p[0] - uy * off, y = p[1] + ux * off; if (up) M.ox = UP + 1; M.box(x, y, 4, 3.2, a, 0, H, c); if (up) M.ox = UP;
    for (const d of [-1, 1]) for (let k = 1; k <= n; k++) M.bar([x, y, H * (0.55 + (0.42 * k) / n)], [x + ux * d * (reach * k) / n, y + uy * d * (reach * k) / n, 0.5], 0.28, STEEL.white);
  }
}

function liberty(M) {
  const G = [112, 158, 140], D = [96, 140, 124], z = 46.9, f = (-60 * Math.PI) / 180; // she faces south-east
  const dir = (r, o) => [Math.cos(f + o) * r, Math.sin(f + o) * r];
  M.cone(0, 0, 6.6, 5.6, z, z + 8, G, 14); M.cone(0, 0, 5.6, 4.7, z + 8, z + 17, D, 14, 0, 0.2); M.cone(0, 0, 4.7, 4.9, z + 17, z + 24, G, 14); M.cone(0, 0, 4.9, 4.2, z + 24, z + 27.5, G, 14); M.cone(0, 0, 4.2, 1.5, z + 27.5, z + 30.5, D, 12);
  M.cone(0, 0, 1.2, 1.1, z + 30, z + 32, G, 8); M.cone(0, 0, 1.2, 1.75, z + 31.6, z + 33.2, G, 10); M.cone(0, 0, 1.75, 1.3, z + 33.2, z + 35.2, G, 10); M.cone(0, 0, 1.3, 0, z + 35.2, z + 36, D, 10);
  for (let k = -3; k <= 3; k++) { const o = k * 0.42, p = dir(1.5, o), q = dir(4.1 - Math.abs(k) * 0.25, o); M.bar([p[0], p[1], z + 35], [q[0], q[1], z + 37.6 - Math.abs(k) * 0.5], 0.3, G); }
  const s = dir(3, -Math.PI / 2), h = dir(4.6, -Math.PI / 2 + 0.25); M.bar([s[0], s[1], z + 27.5], [h[0], h[1], z + 41], 1.7, G); M.cone(h[0], h[1], 0.6, 1.5, z + 40.5, z + 42.5, D, 8); M.cone(h[0], h[1], 0.95, 0.15, z + 42.5, z + 46, [222, 178, 74], 8);
  const l = dir(3.4, Math.PI / 2 - 0.3), t = dir(4.6, Math.PI / 2 - 0.55); M.bar([l[0] * 0.8, l[1] * 0.8, z + 27], [t[0], t[1], z + 20], 1.7, D); M.bar([t[0], t[1], z + 17.5], [t[0] * 0.92, t[1] * 0.92, z + 25], 3.4, G, 0.7);
}

function wheel(M, z, r, c, plane, n = 24, w = 6) {
  const P = (k, R, s) => { const a = (k / n) * 2 * Math.PI, t = Math.cos(a) * R; return [Math.cos(plane) * t - Math.sin(plane) * s, Math.sin(plane) * t + Math.cos(plane) * s, z + Math.sin(a) * R]; };
  for (const s of [-w / 2, w / 2]) for (let k = 0; k < n; k++) { M.bar(P(k, r, s), P(k + 1, r, s), 0.4, c); M.bar(P(k, r * 0.62, s), P(k + 1, r * 0.62, s), 0.3, c); if (k % 2 === 0) M.bar(P(k, 0, s), P(k, r, s), 0.25, c); }
  for (let k = 0; k < n; k += 1) { const p = P(k, r + 0.6, 0); M.box(p[0], p[1], 2, 2.4, plane, p[2] - 1.2, p[2] + 1.2, k % 3 ? [186, 60, 52] : [52, 92, 160]); }
  for (const s of [-w, w]) for (const t of [-r * 0.45, r * 0.45]) M.bar([Math.cos(plane) * t - Math.sin(plane) * s, Math.sin(plane) * t + Math.cos(plane) * s, 0], P(0, 0, s / 2), 0.7, STEEL.white);
}

const AFOOT = -32767; // the mark of what src/walk/icons/bridges.js draws on foot: see BUILD_VS in shaders.js
export function buildLandmarks() {
  const out = [], add = (lng, lat, far, fn) => { const o = toLocal(lng, lat), M = new Mesh(0.05, 2048); M.seed = 11; fn(M, (a, b) => { const p = toLocal(a, b); return [p[0] - o[0], p[1] - o[1]]; }); let size = 60; for (let i = 0; i < M.n; i++) size = Math.max(size, Math.abs(M.pos[i * 4]) * 0.1, Math.abs(M.pos[i * 4 + 1]) * 0.1); out.push({ x: o[0], y: o[1], far, size, gone: M.ox === AFOOT, mesh: M.finish() }); };
  add(-73.99634, 40.70569, 11.5, (M, l) => { M.ox = AFOOT; suspension(M, l(-73.99833, 40.70727), l(-73.99435, 40.7041), { tower: 'brooklyn', H: 52, cables: [-12.8, -4.6, 4.6, 12.8], side: [270, 270], stays: true, step: 12, cw: 0.55, truss: [-13.2, 13.2], th: 2.6, c: [150, 138, 118] }); });
  add(-73.99046, 40.70697, 11.5, (M, l) => { M.ox = AFOOT; suspension(M, l(-73.99149, 40.70881), l(-73.98944, 40.70512), { tower: 'steel', H: 66, w: 18, legs: [-18, -6, 6, 18], x: 4, x0: 0.3, c: STEEL.blue, cc: STEEL.blue, beams: [0.27, 0.93], open: true, arch: 0.9, cables: [-18, -6, 6, 18], side: [221, 221], step: 12, truss: [-18.6, 18.6], th: 4 }); });
  add(-73.97214, 40.71357, 11.5, (M, l) => { M.ox = AFOOT; suspension(M, l(-73.97482, 40.71439), l(-73.96946, 40.71276), { tower: 'steel', H: 62, w: 18, legs: [-18, -7, 7, 18], x: 5, x0: 0.2, c: STEEL.wburg, beams: [0.18, 0.55, 0.95], cables: [-17, -6, 6, 17], side: [182, 182], straight: true, step: 13, truss: [-18.5, 18.5], th: 7 }); });
  add(-73.95474, 40.75699, 11.5, (M, l) => { M.ox = AFOOT; queensboro(M, [l(-73.95913, 40.75888), l(-73.95542, 40.75727), l(-73.95345, 40.75641), l(-73.95036, 40.75507)], STEEL.buff); });
  add(-73.9527, 40.8517, 11, (M, l) => { const c = l(-73.9527, 40.85177), d = l(-73.9466, 40.85048), k = Math.hypot(d[0] - c[0], d[1] - c[1]), u = [(d[0] - c[0]) / k, (d[1] - c[1]) / k]; suspension(M, [c[0] - u[0] * 548, c[1] - u[1] * 548], [c[0] + u[0] * 519, c[1] + u[1] * 519], { tower: 'steel', H: 122, w: 17, leg: 9, deep: 11, x: 7, x0: 0.16, c: STEEL.grey, beams: [0.14, 0.3, 0.86, 0.96], arch: 0.72, cables: [-17, -14.6, 14.6, 17], side: [186, 198], low: 6, step: 18, cw: 0.9, truss: [-18, 18], th: 3, up: 62, ramps: [0, 320] }); });
  add(-74.04545, 40.60634, 11, (M, l) => suspension(M, l(-74.05251, 40.60406), l(-74.03838, 40.60862), { tower: 'steel', H: 144, w: 15.5, leg: 7, deep: 10, c: STEEL.blue, beams: [0.12, 0.93], arch: 0.84, cables: [-15.8, -13.4, 13.4, 15.8], side: [370, 370], low: 6, step: 18, cw: 0.9, truss: [-16.5, 16.5], th: 5, up: 67, ramps: [300, 260] }));
  add(-73.82975, 40.80205, 11.5, (M, l) => suspension(M, l(-73.82793, 40.79921), l(-73.83157, 40.80489), { tower: 'steel', H: 76, w: 11.5, leg: 5, c: STEEL.blue, beams: [0.96], arch: 0.86, cables: [-11.5, 11.5], side: [224, 224], step: 15, truss: [-12, 12], th: 2, up: 39, ramps: [300, 300] }));
  add(-73.79362, 40.80028, 11.5, (M, l) => suspension(M, l(-73.79365, 40.80275), l(-73.7936, 40.79781), { tower: 'steel', H: 68, w: 14, leg: 5, c: STEEL.blue, beams: [0.96], arch: 0.86, cables: [-14, 14], side: [169, 169], step: 15, truss: [-14.5, 14.5], th: 4, up: 42, ramps: [300, 300] }));
  add(-73.9267, 40.77967, 11.5, (M, l) => suspension(M, l(-73.92795, 40.78131), l(-73.92544, 40.77803), { tower: 'steel', H: 56, w: 15, leg: 5, c: STEEL.grey, beams: [0.5, 0.95], x: 1, x0: 0.55, cables: [-15, 15], side: [214, 214], step: 14, truss: [-15.6, 15.6], th: 4, up: 40, ramps: [320, 420] }));
  add(-73.92199, 40.78255, 11.5, (M, l) => { M.ox = UP; M.oy = 360; archBridge(M, l(-73.92338, 40.78359), l(-73.92061, 40.78151), 52, 10, STEEL.red); M.ox = UP + 1; for (const p of [l(-73.92338, 40.78359), l(-73.92061, 40.78151)]) M.box(p[0], p[1], 14, 30, Math.atan2(-231, 233), 0, 40, [176, 160, 136]); });
  add(-74.1422, 40.6417, 11.5, (M, l) => { M.ox = UP; M.oy = 400; archBridge(M, l(-74.1453, 40.6379), l(-74.1391, 40.6455), 58, 13, STEEL.grey, 24); });
  add(-73.9288, 40.7283, 12, (M, l) => stayed(M, l(-73.9299, 40.7267), l(-73.9279, 40.7301), 60, 18, STEEL.white, 9, 150, 27));
  add(-74.04453, 40.68925, 12, (M) => { M.ox = M.oy = 0; liberty(M); }); // folds away on foot while her model stands, as the Vessel does
  add(-73.84507, 40.7464, 13, (M) => { // Unisphere
    const R = 18.3, z = 24.5, c = [176, 182, 186], S = (la, lo) => [R * Math.cos(la) * Math.cos(lo), R * Math.cos(la) * Math.sin(lo), z + R * Math.sin(la)], r = Math.PI / 180;
    for (let lo = 0; lo < 360; lo += 20) for (let la = -80; la < 80; la += 16) M.bar(S(la * r, lo * r), S((la + 16) * r, lo * r), 0.22, c);
    for (let la = -64; la <= 64; la += 16) for (let lo = 0; lo < 360; lo += 20) M.bar(S(la * r, lo * r), S(la * r, (lo + 20) * r), 0.22, c);
    for (const [a, b, e, f] of [[-35, 35, -20, 50], [0, 60, 40, 130], [-55, 10, 280, 325], [15, 65, 230, 295], [-38, -12, 115, 150]]) for (let la = a; la < b; la += 12) for (let lo = e; lo < f; lo += 12) if (Math.sin(la * 1.3 + lo * 0.7) > -0.55) M.face([S(la * r, lo * r), S(la * r, (lo + 12) * r), S((la + 12) * r, (lo + 12) * r), S((la + 12) * r, lo * r)], c, 0, 99);
    M.cone(0, 0, 3.4, 0.7, 0, 7, c, 3); for (const t of [0.5, 1.1, 2.3]) for (let k = 0; k < 24; k++) { const g = (a) => { const x = Math.cos(a) * (R + 3), y = Math.sin(a) * (R + 3); return [x, y * Math.cos(t), z + y * Math.sin(t)]; }; M.bar(g((k * Math.PI) / 12), g(((k + 1) * Math.PI) / 12), 0.25, c); }
  });
  add(-74.00216, 40.7538, 13.5, (M) => { M.ox = M.oy = 0; // Vessel: folds away on foot, like a house, while its model stands (src/walk/icons)
    const c = [168, 96, 60], N = 6, r = (i) => 8 + i * 2.05, P = (i, k, f = 1) => [Math.cos((k * 2 * Math.PI) / N) * r(i) * f, Math.sin((k * 2 * Math.PI) / N) * r(i) * f];
    for (let i = 0; i <= 8; i++) for (let k = 0; k < N; k++) { const z = i * 5.5 + 0.5, a = P(i, k), b = P(i, k + 1), d = P(i, k + 1, 0.78), e = P(i, k, 0.78); M.face([[...a, z], [...b, z], [...d, z], [...e, z]], c, 0, 99); M.bar([...a, z + 0.4], [...b, z + 0.4], 0.3, c, 1.3); M.bar([...e, z + 0.4], [...d, z + 0.4], 0.3, c, 1.3);
      if (i < 8) for (const f of [1, 0.8]) { const m = [(P(i + 1, k, f)[0] + P(i + 1, k + 1, f)[0]) / 2, (P(i + 1, k, f)[1] + P(i + 1, k + 1, f)[1]) / 2]; M.bar([...P(i, k, f), z], [...m, z + 5.5], 1.4, c, 0.8); M.bar([...P(i, k + 1, f), z], [...m, z + 5.5], 1.4, c, 0.8); } }
  });
  add(-73.9844, 40.57298, 12.5, (M) => { // Parachute Jump
    const c = [186, 62, 54]; for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3, b = a + Math.PI / 3, p = (A, r, z) => [Math.cos(A) * r, Math.sin(A) * r, z]; for (let i = 0; i < 9; i++) { const z = i * 8, r = 6.4 - i * 0.45, r2 = 6.4 - (i + 1) * 0.45; M.bar(p(a, r, z), p(a, r2, z + 8), 0.5, c); M.bar(p(a, r, z), p(b, r2, z + 8), 0.25, c); M.bar(p(a, r2, z + 8), p(b, r2, z + 8), 0.25, c); } }
    for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6, x = Math.cos(a), y = Math.sin(a), b = a + Math.PI / 6; M.bar([x * 2, y * 2, 70], [x * 11, y * 11, 75], 0.4, c); M.bar([x * 2, y * 2, 79], [x * 11, y * 11, 75], 0.4, c); M.bar([x * 11, y * 11, 75], [Math.cos(b) * 11, Math.sin(b) * 11, 75], 0.4, c); }
  });
  add(-73.97905, 40.57425, 13, (M) => wheel(M, 24, 22, [214, 206, 188], 0.3));
  return out;
}
