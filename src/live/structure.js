// The elevated lines themselves: steel deck, girders, columns, rails and station platforms.
import * as THREE from 'three';
import earcut from 'earcut';
import { hangs } from '../city/spans.js';
import { airIn } from '../air.js';
import { hills } from '../height.js';
import { cut, squares as seen } from '../walk/gfx/split.js';
const TOP = 8.1, DEPTH = 1.5, CELL = 64;
/** The lines that stand now, for the pieces the walk mode puts in their place near the walker (src/walk/icons/elevated.js). */
export const lines = { now: null };
/** Cuts a convex polygon [[x, y, z], ...] along the squares of a grid and calls put(square, polygon). */
export function squares(P, put, size = CELL) {
  const cut = (Q, k, v, s) => { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], da = (a[k] - v) * s, db = (b[k] - v) * s; if (da >= 0) o.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } return o; };
  const rows = (Q, k, f) => { let lo = 1e9, hi = -1e9; for (const q of Q) { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); } const a = Math.floor(lo / size), b = Math.max(a, Math.ceil(hi / size) - 1); if (a === b) return f(Q, a); let rest = Q; for (let i = a; i <= b; i++) { const one = i < b ? cut(rest, k, (i + 1) * size, -1) : rest; if (one.length > 2) f(one, i); if (i < b) rest = cut(rest, k, (i + 1) * size, 1); if (rest.length < 3) break; } };
  rows(P, 0, (Q, i) => rows(Q, 1, (R, j) => put(`${i},${j}`, R)));
}
/** The same on the hills. lift(x, y): as below, over the ground there; high(x, y): the rails over the sea, ground(x, y): the land under them, both at the nearest track. */
function above(net, usual, G) {
  const at = new Map(), cell = (x, y) => (Math.floor(x / G) + 8192) * 16384 + Math.floor(y / G), pad = 26, now = [0, 0]; let lx = NaN, ly = NaN;
  for (const e of net.edges.values()) { const p = e.f; if (!e.F) continue; for (let i = 0; i + 5 < p.length; i += 3) { if (p[i + 2] < -1 && p[i + 5] < -1) continue; const q = [p, i, e.F]; for (let a = Math.floor((Math.min(p[i], p[i + 3]) - pad) / G); a <= Math.floor((Math.max(p[i], p[i + 3]) + pad) / G); a++) for (let b = Math.floor((Math.min(p[i + 1], p[i + 4]) - pad) / G); b <= Math.floor((Math.max(p[i + 1], p[i + 4]) + pad) / G); b++) { const k = (a + 8192) * 16384 + b, l = at.get(k); if (l) l.push(q); else at.set(k, [q]); } } }
  const ask = (x, y) => { if (x === lx && y === ly) return; lx = x; ly = y; let best = pad * pad; now[0] = NaN; for (const [p, i, F] of at.get(cell(x, y)) || []) { const dx = p[i + 3] - p[i], dy = p[i + 4] - p[i + 1], u = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1))), a = p[i] + dx * u - x, b = p[i + 1] + dy * u - y, d = a * a + b * b + (p[i + 2] < 3 ? 40 : 0); if (d < best) { best = d; const j = i / 3, Z = F[j] + (F[j + 1] - F[j]) * u; now[0] = Z; now[1] = Z - p[i + 2] - (p[i + 5] - p[i + 2]) * u; } } if (now[0] !== now[0]) { now[1] = hills.true(x, y); now[0] = now[1] + usual; } };
  const lift = (x, y) => { ask(x, y); return now[0] - hills.true(x, y) - usual; }; lift.high = (x, y) => { ask(x, y); return now[0]; }; lift.ground = (x, y) => { ask(x, y); return now[1]; };
  lift.dense = (f, closed = false) => { const o = [], n = f.length / 2; for (let i = 0; i < n; i++) { const x = f[i * 2], y = f[i * 2 + 1]; o.push(x, y); if (!closed && i === n - 1) break; const j = (i + 1) % n, dx = f[j * 2] - x, dy = f[j * 2 + 1] - y, m = Math.ceil(Math.hypot(dx, dy) / 12); for (let k = 1; k < m; k++) o.push(x + (dx * k) / m, y + (dy * k) / m); } return o; };
  return lift;
}
/** How much higher (or lower) than the usual 8.6 m the rails lie at a place: viaducts, stations on two levels, ramps. Taken from the ways of the trains. */
export function heights(net, usual = 8.6, G = 32) {
  if (net.high) return above(net, usual, G);
  const odd = new Set(), at = new Map(), cell = (x, y) => (Math.floor(x / G) + 8192) * 16384 + Math.floor(y / G), runs = (f) => { for (const e of net.edges.values()) { const p = e.f; for (let i = 0; i + 5 < p.length; i += 3) if (p[i + 2] > 3 && p[i + 5] > 3) f(p, i); } };
  const over = (p, i, pad, f) => { for (let a = Math.floor((Math.min(p[i], p[i + 3]) - pad) / G); a <= Math.floor((Math.max(p[i], p[i + 3]) + pad) / G); a++) for (let b = Math.floor((Math.min(p[i + 1], p[i + 4]) - pad) / G); b <= Math.floor((Math.max(p[i + 1], p[i + 4]) + pad) / G); b++) f((a + 8192) * 16384 + b); };
  runs((p, i) => { if (Math.abs(p[i + 2] - usual) > 0.1 || Math.abs(p[i + 5] - usual) > 0.1) over(p, i, 24, (k) => odd.add(k)); }); runs((p, i) => over(p, i, 24, (k) => { if (odd.has(k)) (at.get(k) || at.set(k, []).get(k)).push([p, i]); }));
  const lift = (x, y) => { const l = at.get(cell(x, y)); if (!l) return 0; let best = 576, z = usual; for (const [p, i] of l) { const dx = p[i + 3] - p[i], dy = p[i + 4] - p[i + 1], u = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1))), a = p[i] + dx * u - x, b = p[i + 1] + dy * u - y, d = a * a + b * b; if (d < best) { best = d; z = p[i + 2] + (p[i + 5] - p[i + 2]) * u; } } return z - usual; };
  /** The same line with more points where the height changes. */
  lift.dense = (f, closed = false) => { const o = [], n = f.length / 2; for (let i = 0; i < n; i++) { const x = f[i * 2], y = f[i * 2 + 1]; o.push(x, y); if (!closed && i === n - 1) break; const j = (i + 1) % n, dx = f[j * 2] - x, dy = f[j * 2 + 1] - y, m = Math.ceil(Math.hypot(dx, dy) / 12); if (m < 2) continue; let any = false; for (let k = 0; k <= m && !any; k++) any = !!lift(x + (dx * k) / m, y + (dy * k) / m); if (any) for (let k = 1; k < m; k++) o.push(x + (dx * k) / m, y + (dy * k) / m); } return o; };
  return lift;
}
/** A mesh from growing lists. The lists are emptied: 600,000 corners as plain numbers held 47 MB on a phone, next to the very same mesh. Directions and colours in bytes. */
function packed(p, n, c, i) {
  const g = new THREE.BufferGeometry(), N = new Int8Array(n.length), C = new Uint8Array(c.length); for (let k = 0; k < n.length; k++) { N[k] = Math.round(n[k] * 127); C[k] = Math.round(c[k] * 255); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setIndex(new THREE.BufferAttribute(p.length / 3 < 65536 ? new Uint16Array(i) : new Uint32Array(i), 1));
  p.length = n.length = c.length = i.length = 0; return g;
}
export function createStructure({ data, net, env }) {
  const V = data.viaducts; if (V) data = { ...data, decks: [...data.decks, ...V.decks], columns: [...data.columns, ...V.columns], tracks: { ...data.tracks, bridge: [...data.tracks.bridge, ...V.bridge] } }; // the High Line (scripts/24_high_line.mjs): of the same steel, for the map and for whoever walks under it
  const group = new THREE.Group(), own = heights(net), real = !!own.high; // on the hills everything here is drawn at its height over the sea
  const lift = real ? Object.assign((x, y) => own.high(x, y) - 8.6, own) : own, over = (m) => { if (real) m.userData.hill = 'level 0.'; return m; };
  // Snow on what is level, for the map from above; the walk mode has its own on the same things (shade.js) and then this rests.
  const frost = { value: 0 }; let white = () => 0; const cold = (m) => { /*hill:level*/ m.onBeforeCompile = (s) => { s.uniforms.uFrost = frost; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFrost;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrost=normal.z;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFrost; uniform float uFrost;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),uFrost*smoothstep(.45,.8,vFrost));'); airIn(s); }; m.customProgramCacheKey = () => 'frost'; return m; };
  const far = (m) => { /*hill:level*/ m.onBeforeCompile = airIn; m.customProgramCacheKey = () => 'far'; return m; }; // the air of the map, src/air.js
  const steel = cold(over(new THREE.MeshStandardMaterial({ color: 0x4f6b5c, roughness: 0.75, metalness: 0.25, side: THREE.DoubleSide, vertexColors: true })));
  // decks: polygons extruded downwards
  const pos = [], nor = [], col = [], idx = [];
  const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const tie = [0.62, 0.52, 0.44], girder = [0.62, 0.78, 0.68];
  for (const plan of data.decks) {
    const rings = plan.map((r) => lift.dense(r, true)), flat = [], holes = [];
    rings.forEach((r, i) => { if (i) holes.push(flat.length / 2); for (const q of r) flat.push(q); });
    const b = pos.length / 3; for (let i = 0; i < flat.length; i += 2) v(flat[i], flat[i + 1], TOP + lift(flat[i], flat[i + 1]), 0, 0, 1, tie);
    for (const t of earcut(flat, holes)) idx.push(b + t);
    for (const r of rings) for (let i = 0; i < r.length; i += 2) {
      const x = r[i], y = r[i + 1], X = r[(i + 2) % r.length], Y = r[(i + 3) % r.length], L = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / L, ny = -(X - x) / L;
      const p = TOP + lift(x, y), q = TOP + lift(X, Y), a = v(x, y, p + 0.35, nx, ny, 0, girder), c = v(X, Y, q + 0.35, nx, ny, 0, girder), d = v(X, Y, q - DEPTH, nx, ny, 0, girder), e = v(x, y, p - DEPTH, nx, ny, 0, girder);
      idx.push(a, e, d, a, d, c);
    }
  }
  const g = packed(pos, nor, col, idx);
  const deck = new THREE.Mesh(g, steel); deck.frustumCulled = false;
  const C = data.columns.filter((_, i, a) => !hangs(a[i & ~1], a[i | 1])), cg = new THREE.BoxGeometry(0.55, 0.55, TOP - 0.6); cg.translate(0, 0, (TOP - 0.6) / 2);
  const cm = new THREE.InstancedMesh(cg, far(over(new THREE.MeshStandardMaterial({ color: 0x3f5a4c, roughness: 0.8, metalness: 0.2 }))), C.length / 2), m = new THREE.Matrix4();
  const foot = (x, y) => (real ? lift.ground(x, y) - 1.2 : 0), tall = (x, y) => 1 + (lift(x, y) - foot(x, y)) / (TOP - 0.6);
  for (let i = 0; i < C.length; i += 2) cm.setMatrixAt(i / 2, m.makeScale(1, 1, tall(C[i], C[i + 1])).setPosition(C[i], C[i + 1], foot(C[i], C[i + 1])));
  cm.frustumCulled = false;
  // rails: thin ribbons per track
  const ribbon = (lists, z, half, gauge) => {
    const p = [], ix = [], el = z > 5; if (el || (real && z > 0)) lists = lists.map((f) => lift.dense(f));
    for (const f of lists) for (const off of gauge) {
      const n = f.length / 2; let s = p.length / 3;
      for (let i = 0; i < n; i++) {
        const j = Math.min(i, n - 2), k = Math.max(0, i - 1); let dx = f[j * 2 + 2] - f[k * 2], dy = f[j * 2 + 3] - f[k * 2 + 1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const x = f[i * 2] - dy * off, y = f[i * 2 + 1] + dx * off;
        const h = el ? z + lift(f[i * 2], f[i * 2 + 1]) : real && z > 0 ? z + own.high(f[i * 2], f[i * 2 + 1]) : z; p.push(x - dy * half, y + dx * half, h, x + dy * half, y - dx * half, h);
        if (i) { const a = s + i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); }
      }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); return q;
  };
  const railM = far(over(new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, color: 0xb9c0c6, side: THREE.DoubleSide }))), bedM = far(over(new THREE.MeshBasicMaterial({ color: 0x6d655c, side: THREE.DoubleSide })));
  const rails = new THREE.Group();
  for (const [k, z] of [['bridge', TOP + 0.22], ['surface', 0.35]]) {
    if (k === 'surface') { const b = new THREE.Mesh(ribbon(data.tracks[k], 0.18, 1.5, [0]), bedM); b.frustumCulled = false; rails.add(b); }
    const r = new THREE.Mesh(ribbon(data.tracks[k], z, 0.11, [-0.72, 0.72]), railM); r.frustumCulled = false; rails.add(r);
  }
  // tunnels: glowing track pairs seen through the ground in the underground view
  const tunM = new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const tun = new THREE.Mesh(ribbon(data.tracks.tunnel, -13.2, 1.5, [0]), tunM); tun.frustumCulled = false; tun.renderOrder = 5;
  // platforms along the track at every elevated or open-air station
  const bag = () => ({ p: [], n: [], i: [], c: [] }), platG = bag(), roofG = bag(); let G = platG;
  const quad = (a, b, c, d, n, k) => { const s = G.p.length / 3; for (const q of [a, b, c, d]) { G.p.push(...q); G.n.push(...n); G.c.push(...k); } G.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const slab = (x, y, X, Y, w0, w1, z0, z1, k) => {
    const L = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / L, ny = -(X - x) / L; const P = (px, py, w, z) => [px + nx * w, py + ny * w, z];
    quad(P(x, y, w0, z1), P(x, y, w1, z1), P(X, Y, w1, z1), P(X, Y, w0, z1), [0, 0, 1], k);
    for (const [w, s] of [[w0, -1], [w1, 1]]) quad(P(x, y, w, z0), P(X, Y, w, z0), P(X, Y, w, z1), P(x, y, w, z1), [nx * s, ny * s, 0], k);
  };
  /** What was just built for a track at height z goes along with the true one: b, where its corners begin in both bags. */
  const follow = (b, z) => [platG, roofG].forEach((g, k) => { for (let i = b[k]; i < g.p.length; i += 3) g.p[i + 2] += own.high(g.p[i], g.p[i + 1]) - z; });
  const stations = [], houses = [], from = () => [platG.i.length, roofG.i.length]; // which triangles belong to which station
  const done = new Set(), plates = [], mids = new Map(), GR = [0.24, 0.42, 0.36], CR = [0.80, 0.78, 0.68];
  const post = (x, y, z0, z1, r, k) => { for (const [a, b, n] of [[[-r, -r], [r, -r], [0, -1, 0]], [[r, -r], [r, r], [1, 0, 0]], [[r, r], [-r, r], [0, 1, 0]], [[-r, r], [-r, -r], [-1, 0, 0]]]) quad([x + a[0], y + a[1], z0], [x + b[0], y + b[1], z0], [x + b[0], y + b[1], z1], [x + a[0], y + a[1], z1], n, k); };
  for (const id in net.stops) for (const dir of 'NS') {
    const s = net.stops[id]; if (s.z < 0 || done.has(id + dir)) continue;
    const nxt = net.way(id, dir).next; if (!nxt) continue; done.add(id + dir);
    const e = net.edges.get(`${id}>${nxt}>${dir}`), f = e.f; const x = f[0], y = f[1], z = real && f[2] > 5 ? 8.6 : f[2]; let k = 1; while (k < e.d.length - 1 && e.d[k] < 40) k++;
    const L = Math.hypot(f[k * 3] - x, f[k * 3 + 1] - y) || 1, dx = (f[k * 3] - x) / L, dy = (f[k * 3 + 1] - y) / L, H = /^[1-7GS]/.test(s.r[0] || '') && s.r[0] !== 'G' ? 78 : s.r[0] === 'SI' ? 45 : 90;
    const a = [x - dx * H, y - dy * H], b = [x + dx * H, y + dy * H];
    const isl = net.platformSide(id, dir) === 'L', W = (p, q) => (isl ? [-Math.min(q, 4.2), -p] : [p, q]); // island platforms sit between the two directions
    const i0 = from(), b0 = [platG.p.length, roofG.p.length], n0 = plates.length; G = platG; slab(...a, ...b, ...W(1.75, 5.2), z - 0.9, z + 1.05, [0.78, 0.77, 0.73]); slab(...a, ...b, ...W(1.72, 2.2), z + 1.04, z + 1.08, [0.95, 0.76, 0.16]);           // platform with yellow edge
    const at = (o, w) => [x + dx * o + dy * w, y + dy * o - dx * w], sgn = isl ? -1 : 1, hd = Math.atan2(dy, dx), C0 = H * 0.55;
    if (!isl) { // windscreen: green below, pale panes above, posts between; name signs hang on it
      slab(...at(-C0, 0), ...at(C0, 0), 5.1, 5.22, z + 1.05, z + 2.15, GR); slab(...at(-C0, 0), ...at(C0, 0), 5.12, 5.20, z + 2.15, z + 3.55, CR); slab(...at(-C0, 0), ...at(C0, 0), 5.08, 5.24, z + 3.55, z + 3.70, GR);
      for (const q of [-1, 1]) { const u = at(q * C0, 0), w = at(q * H, 0); slab(...(q < 0 ? [...w, ...u] : [...u, ...w]), 5.12, 5.17, z + 2.05, z + 2.12, GR); slab(...(q < 0 ? [...w, ...u] : [...u, ...w]), 5.12, 5.17, z + 1.55, z + 1.60, GR); for (let o = C0; o <= H; o += 2.4) { const r = at(q * o, 5.15); post(r[0], r[1], z + 1.05, z + 2.12, 0.035, GR); } }
      for (let o = -C0; o <= C0 + 0.1; o += (2 * C0) / Math.round((2 * C0) / 3)) { const r = at(o, 5.14); post(r[0], r[1], z + 1.05, z + 4.3, 0.09, GR); }
      for (let o = -C0 + 8; o < C0; o += 18) { const r = at(o, 5.04); plates.push({ id, x: r[0], y: r[1], z: z + 2.75, h: hd }); }
    } else for (let o = -C0 + 8; o < C0; o += 18) { const r = at(o, -3.4); plates.push({ id, x: r[0], y: r[1], z: z + 3.2, h: hd }); }
    for (let o = -C0 + 3; o <= C0 - 2; o += 6) { const r = at(o, sgn * 3.3); post(r[0], r[1], z + 1.05, z + 4.4, 0.10, GR); }
    for (let o = -H + 6; o <= H; o += 12) if (Math.abs(o) > C0) { const r = at(o, sgn * 4.7); post(r[0], r[1], z + 1.05, z + 5.0, 0.05, [0.35, 0.38, 0.38]); post(r[0], r[1], z + 5.0, z + 5.22, 0.17, [0.95, 0.93, 0.85]); } // platform lamps
    G = roofG; const c0 = at(-C0, 0), c1 = at(C0, 0); slab(...c0, ...c1, ...W(1.9, 5.5), z + 4.42, z + 4.54, [0.40, 0.45, 0.43]); slab(...c0, ...c1, ...W(1.86, 1.96), z + 4.22, z + 4.56, GR); // canopy with its fascia
    if (real) { follow(b0, z); for (let i = n0; i < plates.length; i++) { const q = plates[i]; q.z += own.high(q.x, q.y) - z - own.ground(q.x, q.y); } }
    stations.push({ key: id + dir, id, x, y, z, dx, dy, H, C0, isl, el: s.st === 'e' && z > 5, name: s.n, from: i0, to: from() });
    if (s.st === 'e' && z > 5) { const m = mids.get(id) || mids.set(id, []).get(id); m.push([x, y, dx, dy, isl]); }
  }
  // the station house hangs below the tracks of an elevated station
  G = platG; for (const [id, m] of mids) {
    const [x, y, dx, dy] = m[0], q = m[1] || m[0], cx = (x + q[0]) / 2, cy = (y + q[1]) / 2, w = Math.min(8, Math.abs((q[0] - x) * dy - (q[1] - y) * dx) / 2 + 3.2), A = [cx - dx * 9, cy - dy * 9, cx + dx * 9, cy + dy * 9], z0 = TOP - DEPTH - 2.75, z1 = TOP - DEPTH + 0.02, i0 = from(), b0 = [platG.p.length, roofG.p.length];
    slab(...A, -w, w, z0 - 0.18, z0, [0.40, 0.42, 0.42]); slab(...A, -w + 0.1, w - 0.1, z0, z0 + 1.0, GR); slab(...A, -w + 0.16, w - 0.16, z0 + 1.0, z0 + 1.95, [0.70, 0.76, 0.76]); slab(...A, -w + 0.1, w - 0.1, z0 + 1.95, z1, GR);
    for (const e of [-1, 1]) { const X = cx + dx * 9 * e, Y = cy + dy * 9 * e, nx = dy, ny = -dx, P = (o, z) => [X + nx * o, Y + ny * o, z]; quad(P(-w, z0 - 0.18), P(w, z0 - 0.18), P(w, z1), P(-w, z1), [dx * e, dy * e, 0], GR); }
    for (let o = -9; o <= 9; o += 2.25) for (const e of [-1, 1]) post(cx + dx * o + dy * e * (w - 0.08), cy + dy * o - dx * e * (w - 0.08), z0, z1, 0.06, GR);
    if (real) follow(b0, 8.6);
    houses.push({ key: id, id, x: cx, y: cy, dx, dy, w, z0, z1, el: true, from: i0, to: from() });
  }
  const solid = (g, o) => { const m = new THREE.Mesh(packed(g.p, g.n, g.c, g.i), cold(over(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, ...o })))); m.frustumCulled = false; return m; };
  const plat = solid(platG), roof = solid(roofG, { transparent: true });
  group.add(deck, cm, rails, tun, plat, roof);
  // The map draws of the big meshes only the squares in the picture, not those of the whole city: the same corners with a list sorted by place, as on foot (view.js). Only while the map draws; whoever else looks at these meshes finds them whole.
  const FR = new THREE.Frustum(), BX = new THREE.Box3(), VP = new THREE.Matrix4(), UP = 130; /* metres: the hills of the city, which the shader may add */ let lean = null;
  const inside = (x, y, z, hx, hy, hz) => { BX.min.set(x - hx, y - hy, z - hz - 4); BX.max.set(x + hx, y + hy, z + hz + UP); return FR.intersectsBox(BX); };
  // The posts are a herd: those of the squares in the picture get a list of their own, filled again only when these squares change.
  const legsOf = { all: null, n: 0, key: '', v: -1, list: null, some: null, mine: 0 }, legs = () => {
    if (!cm.visible) return; const E = cm.instanceMatrix; if (!legsOf.list) { const at = new Map(); for (let i = 0; i < C.length; i += 2) { const x = Math.floor(C[i] / 256), y = Math.floor(C[i + 1] / 256), k = x * 65536 + y; let q = at.get(k); if (!q) at.set(k, (q = { x: x * 256 + 128, y: y * 256 + 128, i: [] })); q.i.push(i / 2); } legsOf.list = [...at.values()]; }
    let key = '', n = 0; const now = []; for (let k = 0; k < legsOf.list.length; k++) { const q = legsOf.list[k]; if (inside(q.x, q.y, UP / 2, 129, 129, UP / 2)) { key += k + ' '; n += q.i.length; now.push(q); } }
    if (key !== legsOf.key || legsOf.v !== E.version || !legsOf.some) { if (!legsOf.some || legsOf.some.count < n) legsOf.some = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(256, Math.ceil(n * 1.5)) * 16), 16); const o = legsOf.some; let w = 0; for (const q of now) for (const i of q.i) { o.array.set(E.array.subarray(i * 16, i * 16 + 16), w); w += 16; } o.clearUpdateRanges(); o.addUpdateRange(0, w); o.needsUpdate = true; Object.assign(legsOf, { key, v: E.version, mine: n }); }
    legsOf.all = E; legsOf.n = cm.count; cm.instanceMatrix = legsOf.some; cm.count = legsOf.mine;
  };
  const parts = (camera) => { lean ||= [deck, plat, roof].map((m) => { const c = cut(m.geometry), geo = new THREE.BufferGeometry(); for (const k in c.geo.attributes) geo.setAttribute(k, c.geo.attributes[k]); geo.setIndex(c.geo.index); return { m, c, geo, mats: [null], g: null, mat: null }; }); FR.setFromProjectionMatrix(VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); legs(); for (const q of lean) { q.g = null; if (!q.m.visible || Array.isArray(q.m.material)) continue; seen(q.c, q.m, q.geo, inside, 8); q.g = q.m.geometry; q.mat = q.mats[0] = q.m.material; q.m.geometry = q.geo; q.m.material = q.mats; } }, whole = () => { if (legsOf.all) { cm.instanceMatrix = legsOf.all; cm.count = legsOf.n; legsOf.all = null; } if (lean) for (const q of lean) if (q.g) { q.m.geometry = q.g; q.m.material = q.mat; q.g = null; } };
  let ug = 0, want = 0, riding = false, way = null; const plainly = () => riding && !way; // a ride on the map keeps the plain slab; on foot the built steel stays while one stands above the street
  // Near the walker the slab, the plain posts and the stations step aside for built ones. `gone` is told every frame; when nobody tells it any more (the map, a ride), everything is back as before.
  // The big meshes are never touched (the walk mode sorts their buffers into squares, once): what is left of them near the walker stands in three small meshes of their own.
  const plain = [deck, plat, roof].map((m) => m.material), roofM = roof.material; // the map's own materials: on foot the meshes wear copies, which follow these
  const MOST = 11900 * 3, FAR = 1100, ROOF = 600; // corners in one small mesh; beyond FAR the lines are lost in the haze between the houses
  let beat = 0, sign = '', cells = null, near = null; const hid = new Set();
  const few = (mat, g) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(MOST), 1)); q.index.count = 0; const m = new THREE.Mesh(q, mat); m.frustumCulled = m.visible = false; group.add(m); return m; };
  function* split() { // the slab in squares: a little in every picture on foot, the rest at once when it is needed
    const p = [], n = [], c = [], I = new Map(), put = (P, N, C) => squares(P, (k, R) => { const b = p.length / 3; for (const q of R) { p.push(...q); n.push(...N); c.push(...C); } const l = I.get(k) || I.set(k, []).get(k); for (let i = 2; i < R.length; i++) l.push(b, b + i - 1, b + i); });
    const idx = g.index.array, V = (i, k = 'position', u = 1) => Array.from(g.attributes[k].array.subarray(i * 3, i * 3 + 3), (v) => v / u); for (let i = 0; i < idx.length; i += 3) { if (i % 48 === 0) yield; put([V(idx[i]), V(idx[i + 1]), V(idx[i + 2])], V(idx[i], 'normal', 127), V(idx[i], 'color', 255)); }
    yield; const q = packed(p, n, c, []); q.setIndex(null); yield; cells = [...I].map(([k, v]) => ({ k, v, x: (parseInt(k) + 0.5) * CELL, y: (+k.slice(k.indexOf(',') + 1) + 0.5) * CELL }));
    near = [q, plat.geometry, roof.geometry].map((g, k) => few(plain[k], g));
  }
  let work = null; const early = (ms = 0.8) => { if (near) return true; work ||= split(); const end = performance.now() + ms; do if (work.next().done) { work = null; return true; } while (performance.now() < end); return false; };
  /** Fills a small mesh with pieces, the nearest first, as many as fit. */
  function fill(m, L) {
    const I = m.geometry.index; let n = 0; for (const v of L) { if (n + v.length > MOST) break; I.array.set(v, n); n += v.length; } I.array.fill(0, n, Math.max(n, m.n || 0)); m.n = n; I.count = n; I.needsUpdate = true;
  }
  function hide(set, L, x, y) {
    const key = set ? [...set].join(' ') + '|' + L.map((s) => s.key).join(' ') + `|${Math.round(x / 160)},${Math.round(y / 160)}` : ''; if (key === sign) return; sign = key;
    if (set) {
      early(Infinity); const by = (A, far = FAR) => A.map((q) => [Math.hypot(q.x - x, q.y - y), q]).filter((q) => q[0] < far).sort((a, b) => a[0] - b[0]).map((q) => q[1]); fill(near[0], by(cells.filter((q) => !set.has(q.k))).map((q) => q.v));
      const no = new Set(L), left = [...stations, ...houses].filter((q) => !no.has(q)); [plat, roof].forEach((m, k) => fill(near[k + 1], by(left, k ? ROOF : FAR).map((s) => m.geometry.index.array.subarray(s.from[k], s.to[k]))));
    }
    const E = cm.instanceMatrix, now = new Set(); if (set) for (let i = 0; i < C.length; i += 2) if (set.has(`${Math.floor(C[i] / CELL)},${Math.floor(C[i + 1] / CELL)}`)) now.add(i / 2);
    const size = (i, v) => { E.array[i * 16] = E.array[i * 16 + 5] = v; E.array[i * 16 + 10] = v && tall(C[i * 2], C[i * 2 + 1]); E.addUpdateRange(i * 16, 16); }; E.clearUpdateRanges(); for (const i of hid) if (!now.has(i)) { hid.delete(i); size(i, 1); } for (const i of now) if (!hid.has(i)) { hid.add(i); size(i, 0); } E.needsUpdate = true;
  }
  lines.now = { TOP, DEPTH, CELL, columns: C, decks: data.decks, tracks: data.tracks.bridge, stations, houses, lift: own, get riding() { return plainly(); }, /** What of the line is built around somebody who stands on it; null: not ready yet, undefined: nobody stands there. */ get way() { return riding && way ? way.over : undefined; }, early, gone(set, L, x, y) { if (plainly()) return; beat = 3; hide(set, L, x, y); } };
  return {
    group, plates, /** Right before and right after a picture of the map: scene.js. */ parts, whole, /** on: the viewer rides or stands above the street. w: the way built around him (tunnel.js), on foot only. */ setRide(v, w = null) { riding = v; way = w; }, setUnderground(on) { want = on ? 1 : 0; }, /** f() → snow, 0..1, and 0 for whoever walks: he sees the lines from below. */ setCover(f) { white = f; },
    update({ zoom, dt }) {
      if (beat > 0 && !--beat) hide(null, []); frost.value = white();
      ug += (want - ug) * Math.min(1, dt * 5);
      deck.visible = zoom > 13; cm.visible = zoom > 14.3; rails.visible = zoom > 17.2 && !plainly(); rails.children[0].visible = !(beat > 0 && sign); plat.visible = zoom > 14 && !plainly();
      const built = beat > 0 && !!sign;
      const ro = beat > 0 ? 1 : Math.max(0, Math.min(1, 18.4 - zoom)); if (roofM.transparent !== (beat <= 0)) { roofM.transparent = beat <= 0; roofM.needsUpdate = true; } roofM.opacity = ro; roofM.depthWrite = ro > 0.98; roof.visible = plat.visible && ro > 0.01; if (near) for (const m of near) m.visible = built; if (built) deck.visible = plat.visible = roof.visible = false; // platform roofs lift away as you zoom in on a train
      deck.position.z = plainly() ? -0.55 : 0;
      tunM.opacity = ug * 0.55; tun.visible = ug > 0.02 && zoom > 13;
      const k = 1 - 0.72 * env.night; railM.color.setHex(0xb9c0c6).multiplyScalar(k); bedM.color.setHex(0x6d655c).multiplyScalar(k);
    },
  };
}
