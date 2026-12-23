// Parked cars along the kerbs near the viewer: scenery, not live data. Streets, their widths and one-way flags come from the
// base map; corners, bus stops and driveways stay free. The same spot always holds the same car.
import * as THREE from 'three';
import { toLocal } from '../geo.js';

const h1 = (n) => { const s = Math.sin(n * 91.3458) * 47453.5453; return s - Math.floor(s); };
const CLASS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street']);
const PAINT = [0x1b1c1f, 0x1b1c1f, 0x2a2c30, 0xd9dbdc, 0xd9dbdc, 0xe9eaea, 0x8d9195, 0x8d9195, 0x6b7075, 0x1f2f4c, 0x5d1a1c, 0x3b4a3f, 0x7a6a55, 0x27405e];
// side outlines, metres: body and cabin (x forward, z up), half width
const KINDS = [
  { w: 0.90, body: [[-2.32, 0.42], [-2.34, 0.78], [-2.22, 0.98], [-1.5, 1.02], [0.98, 0.98], [2.0, 0.82], [2.30, 0.66], [2.32, 0.38]], cab: [[-1.72, 1.0], [-1.05, 1.42], [0.2, 1.44], [1.08, 0.97]], ax: 1.38, r: 0.33 }, // saloon
  { w: 0.95, body: [[-2.32, 0.46], [-2.36, 0.95], [-2.30, 1.12], [0.95, 1.08], [2.02, 0.98], [2.32, 0.78], [2.34, 0.44]], cab: [[-2.28, 1.1], [-2.02, 1.64], [0.05, 1.70], [1.02, 1.07]], ax: 1.42, r: 0.37 }, // SUV
  { w: 1.0, body: [[-2.75, 0.5], [-2.78, 1.95], [-2.68, 2.10], [0.7, 2.10], [1.05, 1.98], [1.78, 1.18], [2.6, 0.98], [2.72, 0.5]], cab: [[0.35, 1.3], [0.5, 2.0], [1.04, 1.96], [1.72, 1.2]], ax: 1.75, r: 0.36 }, // van
];
function shapes(k) {
  const P = [], N = [], C = [], paint = { P: [], N: [] }; const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (o, p, q, r, c) => { a.subVectors(q, p); b.subVectors(r, p); n.crossVectors(a, b).normalize(); for (const v of [p, q, r]) { o.P.push(v.x, v.y, v.z); o.N.push(n.x, n.y, n.z); if (c) C.push(...c); } }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const trim = { P, N };
  const hull = (o, L, w, w2, z0, c, top) => { // extruded outline, sides leaning in from half width w at z0 to w2 at the top
    const zt = Math.max(...L.map((q) => q[1])), W = (z) => w + (w2 - w) * Math.max(0, (z - z0) / (zt - z0)), m = L.length;
    for (let i = 0; i < m - 1; i++) { const [x0, a0] = L[i], [x1, a1] = L[i + 1], A = V(x0, W(a0), a0), B = V(x1, W(a1), a1), D = V(x1, -W(a1), a1), E = V(x0, -W(a0), a0); const o2 = top && i === top ? paint : o, cc = o2 === paint ? null : c; tri(o2, A, B, D, cc); tri(o2, A, D, E, cc); }
    for (const s of [1, -1]) for (let i = 1; i < m - 1; i++) { const A = V(L[0][0], s * W(L[0][1]), L[0][1]), B = V(L[i][0], s * W(L[i][1]), L[i][1]), D = V(L[i + 1][0], s * W(L[i + 1][1]), L[i + 1][1]); s > 0 ? tri(o, A, D, B, c) : tri(o, A, B, D, c); }
  };
  hull(paint, k.body, k.w, k.w - 0.04, 0.4); hull(trim, k.cab, k.w - 0.05, k.w - 0.20, k.cab[0][1], [0.018, 0.022, 0.027], 1); // glass house with a painted roof
  const box = (x0, x1, y0, y1, z0, z1, c) => { const q = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map((v) => V(...v)); for (const [i, j, l, m] of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) { tri(trim, q[i], q[j], q[l], c); tri(trim, q[i], q[l], q[m], c); } };
  const xf = k.body.at(-1)[0], xb = k.body[0][0]; for (const s of [1, -1]) {
    const y0 = s > 0 ? k.w - 0.42 : -k.w + 0.08, y1 = y0 + 0.34; box(xf - 0.16, xf - 0.01, y0, y1, 0.62, 0.76, [0.62, 0.63, 0.62]); box(xb - 0.035, xb + 0.1, y0, y1, 0.74, 0.92, [0.30, 0.012, 0.012]); const m = s * (k.w + 0.07), cx = k.cab.at(-1)[0] - 0.28, cz = k.cab.at(-1)[1] + 0.06; box(cx - 0.05, cx + 0.05, m - 0.07, m + 0.07, cz, cz + 0.13, [0.02, 0.02, 0.022]);
    for (const x of [k.ax, -k.ax]) { const yy = s * (k.w + 0.012), S = 12; for (let i = 0; i < S; i++) { const t0 = (i / S) * 6.2832, t1 = ((i + 1) / S) * 6.2832, A = V(x, yy, k.r), B = V(x + Math.cos(t0) * k.r, yy, k.r + Math.sin(t0) * k.r), D = V(x + Math.cos(t1) * k.r, yy, k.r + Math.sin(t1) * k.r), Bi = V(x + Math.cos(t0) * k.r * 0.62, yy + s * 0.004, k.r + Math.sin(t0) * k.r * 0.62), Di = V(x + Math.cos(t1) * k.r * 0.62, yy + s * 0.004, k.r + Math.sin(t1) * k.r * 0.62); s > 0 ? (tri(trim, A, D, B, [0.012, 0.012, 0.013]), tri(trim, A, Di, Bi, [0.30, 0.31, 0.32])) : (tri(trim, A, B, D, [0.012, 0.012, 0.013]), tri(trim, A, Bi, Di, [0.30, 0.31, 0.32])); } }
  }
  box(xb + 0.05, xf - 0.05, -k.w + 0.1, k.w - 0.1, 0.18, 0.46, [0.01, 0.01, 0.011]); box(xf - 0.02, xf + 0.015, -0.42, 0.42, 0.5, 0.66, [0.012, 0.012, 0.013]);
  const geo = (o, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  return [geo(paint), geo(trim, C)];
}

export function createParked({ map, low, stops }) {
  const group = new THREE.Group(), MAX = low ? 260 : 800, R = low ? 130 : 240; group.matrixAutoUpdate = false; group.visible = false;
  const matP = new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.25, side: THREE.DoubleSide }), matT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.1, side: THREE.DoubleSide });
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'); g2.filter = 'blur(6px)'; g2.fillStyle = '#000'; g2.fillRect(13, 15, 38, 34);
  const matS = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.75, color: 0 });
  const sets = KINDS.map((k) => shapes(k).map((g, i) => { const m = new THREE.InstancedMesh(g, i ? matT : matP, MAX); m.count = 0; m.frustumCulled = false; group.add(m); return m; })), shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), matS, MAX); shade.count = 0; shade.frustumCulled = false; group.add(shade);
  let cx = 1e9, cy = 1e9, t0 = 0, n = 0, tries = 0; const M = new THREE.Matrix4(), col = new THREE.Color();
  const stopGrid = new Map(); for (const s of stops) { const k = Math.floor(s[5] / 40) * 4099 + Math.floor(s[6] / 40), l = stopGrid.get(k); l ? l.push(s) : stopGrid.set(k, [s]); }
  const atStop = (x, y) => { const I = Math.floor(x / 40), J = Math.floor(y / 40); for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) for (const s of stopGrid.get(i * 4099 + j) || []) if (Math.hypot(s[5] - x, s[6] - y) < 24) return true; return false; };
  function fill(x0, y0) {
    const F = map.querySourceFeatures('city', { sourceLayer: 'road' }), used = new Set(), cars = [], ends = new Map(), roads = []; const key = (x, y) => Math.round(x / 3) * 100003 + Math.round(y / 3);
    for (const f of F) { const p = f.properties; if (!CLASS.has(p.c) || p.s || p.link || p.sub) continue; for (const c of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) {
      const q = c.map((v) => toLocal(v[0], v[1])); let near = false; for (const v of q) if (Math.abs(v[0] - x0) < R + 80 && Math.abs(v[1] - y0) < R + 80) { near = true; break; } if (!near) continue; roads.push([q, p]);
      q.forEach((v, i) => { const k = key(...v); ends.set(k, (ends.get(k) || 0) + (i && i < q.length - 1 ? 2 : 1)); }); } }
    const cross = []; for (const [q] of roads) for (const v of q) if (ends.get(key(...v)) > 2) cross.push(v); // where streets meet
    const cg = new Map(); for (const v of cross) { const k = Math.floor(v[0] / 20) * 4099 + Math.floor(v[1] / 20); cg.has(k) || cg.set(k, v); }
    const corner = (x, y, w) => { const I = Math.floor(x / 20), J = Math.floor(y / 20); for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) { const v = cg.get(i * 4099 + j); if (v && Math.hypot(v[0] - x, v[1] - y) < 11 + w / 2) return true; } return false; };
    for (const [q, p] of roads) {
      const w = p.w, sides = p.one ? (w >= 8 ? [1, -1] : w >= 6.4 ? [1] : []) : w >= 9.4 ? [1, -1] : []; if (!sides.length) continue;
      for (let i = 0; i < q.length - 1; i++) { const ax = q[i][0], ay = q[i][1], L = Math.hypot(q[i + 1][0] - ax, q[i + 1][1] - ay); if (L < 7) continue; const ux = (q[i + 1][0] - ax) / L, uy = (q[i + 1][1] - ay) / L;
        for (const s of sides) for (let d = 3.2; d < L - 3; d += 6.1) {
          const x = ax + ux * d + uy * s * (w / 2 - 1.12), y = ay + uy * d - ux * s * (w / 2 - 1.12), D = Math.hypot(x - x0, y - y0); if (D > R) continue; const id = Math.round(x / 2.5) * 7919 + Math.round(y / 2.5), r = h1(id * 0.013); if (r > (p.c === 'residential' ? 0.84 : 0.66)) continue;
          const u = Math.round(x / 5) * 100003 + Math.round(y / 5); if (used.has(u) || corner(x, y, w) || atStop(x, y)) continue; used.add(u); cars.push([D, x + ux * (h1(id * 0.7) - 0.5) * 0.7 - uy * s * h1(id * 1.9) * 0.18, y + uy * (h1(id * 0.7) - 0.5) * 0.7 + ux * s * h1(id * 1.9) * 0.18, Math.atan2(uy, ux) + (p.one || s > 0 ? 0 : Math.PI) + (h1(id * 2.3) - 0.5) * 0.03, id]);
        } }
    }
    cars.sort((a, b) => a[0] - b[0]); cars.length = Math.min(cars.length, MAX); const c = [0, 0, 0]; let i = 0;
    for (const [, x, y, a, id] of cars) { const v = h1(id * 3.7), k = v < 0.42 ? 0 : v < 0.93 ? 1 : 2, cc = Math.cos(a), ss = Math.sin(a); M.set(cc, -ss, 0, x, ss, cc, 0, y, 0, 0, 1, 0.02, 0, 0, 0, 1); const [A, B] = sets[k]; A.setMatrixAt(c[k], M); B.setMatrixAt(c[k], M); A.setColorAt(c[k], col.set(k === 2 && h1(id * 5.1) < 0.7 ? 0xe4e5e4 : PAINT[Math.floor(h1(id * 4.3) * PAINT.length)])); c[k]++; M.set(cc * 5.6, -ss * 2.9, 0, x, ss * 5.6, cc * 2.9, 0, y, 0, 0, 1, 0.05, 0, 0, 0, 1); shade.setMatrixAt(i++, M); }
    sets.forEach(([A, B], k) => { A.count = B.count = c[k]; A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; if (A.instanceColor) A.instanceColor.needsUpdate = true; }); shade.count = i; shade.instanceMatrix.needsUpdate = true; return i;
  }
  return {
    group, get count() { return n; }, visible: true,
    update(ctx) {
      const on = this.visible && !ctx.tunnel && ctx.zoom > 16.1; group.visible = on && n > 0; if (!on) return; const e = map.transform?.center || map.getCenter(), [x, y] = toLocal(e.lng, e.lat), t = performance.now();
      if (Math.hypot(x - cx, y - cy) > R * 0.28 && t - t0 > 500) { t0 = t; cx = x; cy = y; tries = 0; n = fill(x, y); } else if (tries < 3 && t - t0 > 1500) { t0 = t; tries++; n = fill(x, y); } // again once more of the map has arrived
    },
  };
}
