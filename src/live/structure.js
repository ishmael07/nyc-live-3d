// The elevated lines themselves: steel deck, girders, columns, rails and station platforms.
import * as THREE from 'three';
import earcut from 'earcut';
const TOP = 8.1, DEPTH = 1.5;
export function createStructure({ data, net, env }) {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x4f6b5c, roughness: 0.75, metalness: 0.25, side: THREE.DoubleSide, vertexColors: true });
  // decks: polygons extruded downwards
  const pos = [], nor = [], col = [], idx = [];
  const v = (x, y, z, nx, ny, nz, c) => { pos.push(x, y, z); nor.push(nx, ny, nz); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };
  const tie = [0.62, 0.52, 0.44], girder = [0.62, 0.78, 0.68];
  for (const rings of data.decks) {
    const flat = [], holes = [];
    rings.forEach((r, i) => { if (i) holes.push(flat.length / 2); for (const q of r) flat.push(q); });
    const b = pos.length / 3; for (let i = 0; i < flat.length; i += 2) v(flat[i], flat[i + 1], TOP, 0, 0, 1, tie);
    for (const t of earcut(flat, holes)) idx.push(b + t);
    for (const r of rings) for (let i = 0; i < r.length; i += 2) {
      const x = r[i], y = r[i + 1], X = r[(i + 2) % r.length], Y = r[(i + 3) % r.length], L = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / L, ny = -(X - x) / L;
      const a = v(x, y, TOP + 0.35, nx, ny, 0, girder), c = v(X, Y, TOP + 0.35, nx, ny, 0, girder), d = v(X, Y, TOP - DEPTH, nx, ny, 0, girder), e = v(x, y, TOP - DEPTH, nx, ny, 0, girder);
      idx.push(a, e, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const deck = new THREE.Mesh(g, steel); deck.frustumCulled = false;
  const C = data.columns, cg = new THREE.BoxGeometry(0.55, 0.55, TOP - 0.6); cg.translate(0, 0, (TOP - 0.6) / 2);
  const cm = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: 0x3f5a4c, roughness: 0.8, metalness: 0.2 }), C.length / 2), m = new THREE.Matrix4();
  for (let i = 0; i < C.length; i += 2) cm.setMatrixAt(i / 2, m.makeTranslation(C[i], C[i + 1], 0));
  cm.frustumCulled = false;
  // rails: thin ribbons per track
  const ribbon = (lists, z, half, gauge) => {
    const p = [], ix = [];
    for (const f of lists) for (const off of gauge) {
      const n = f.length / 2; let s = p.length / 3;
      for (let i = 0; i < n; i++) {
        const j = Math.min(i, n - 2), k = Math.max(0, i - 1); let dx = f[j * 2 + 2] - f[k * 2], dy = f[j * 2 + 3] - f[k * 2 + 1]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
        const x = f[i * 2] - dy * off, y = f[i * 2 + 1] + dx * off;
        p.push(x - dy * half, y + dx * half, z, x + dy * half, y - dx * half, z);
        if (i) { const a = s + i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); }
      }
    }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setIndex(ix); return q;
  };
  const railM = new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, color: 0xb9c0c6, side: THREE.DoubleSide }), bedM = new THREE.MeshBasicMaterial({ color: 0x6d655c, side: THREE.DoubleSide });
  const rails = new THREE.Group();
  for (const [k, z] of [['bridge', TOP + 0.22], ['surface', 0.35]]) {
    if (k === 'surface') { const b = new THREE.Mesh(ribbon(data.tracks[k], 0.18, 1.5, [0]), bedM); b.frustumCulled = false; rails.add(b); }
    const r = new THREE.Mesh(ribbon(data.tracks[k], z, 0.11, [-0.72, 0.72]), railM); r.frustumCulled = false; rails.add(r);
  }
  // tunnels: glowing track pairs seen through the ground in the underground view
  const tunM = new THREE.MeshBasicMaterial({ color: 0x8fa3b8, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const tun = new THREE.Mesh(ribbon(data.tracks.tunnel, -13.2, 1.5, [0]), tunM); tun.frustumCulled = false; tun.renderOrder = 5;
  // platforms along the track at every elevated or open-air station
  const pp = [], pn = [], pi = [], pc = [];
  const quad = (a, b, c, d, n, k) => { const s = pp.length / 3; for (const q of [a, b, c, d]) { pp.push(...q); pn.push(...n); pc.push(...k); } pi.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  const slab = (x, y, X, Y, w0, w1, z0, z1, k) => {
    const L = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / L, ny = -(X - x) / L; const P = (px, py, w, z) => [px + nx * w, py + ny * w, z];
    quad(P(x, y, w0, z1), P(x, y, w1, z1), P(X, Y, w1, z1), P(X, Y, w0, z1), [0, 0, 1], k);
    for (const [w, s] of [[w0, -1], [w1, 1]]) quad(P(x, y, w, z0), P(X, Y, w, z0), P(X, Y, w, z1), P(x, y, w, z1), [nx * s, ny * s, 0], k);
  };
  const done = new Set();
  for (const id in net.stops) for (const dir of 'NS') {
    const s = net.stops[id]; if (s.z < 0 || done.has(id + dir)) continue;
    const nxt = net.next[dir].get(id)?.[0]; if (!nxt) continue; done.add(id + dir);
    const e = net.edges.get(`${id}>${nxt}>${dir}`), f = e.f; const x = f[0], y = f[1], z = f[2]; let k = 1; while (k < e.d.length - 1 && e.d[k] < 40) k++;
    const L = Math.hypot(f[k * 3] - x, f[k * 3 + 1] - y) || 1, dx = (f[k * 3] - x) / L, dy = (f[k * 3 + 1] - y) / L, H = /^[1-7GS]/.test(s.r[0] || '') && s.r[0] !== 'G' ? 78 : s.r[0] === 'SI' ? 45 : 90;
    const a = [x - dx * H, y - dy * H], b = [x + dx * H, y + dy * H];
    slab(...a, ...b, 1.75, 5.2, z - 0.9, z + 1.05, [0.78, 0.77, 0.73]); slab(...a, ...b, 1.72, 2.2, z + 1.04, z + 1.08, [0.95, 0.76, 0.16]);           // platform with yellow edge
    slab(x - dx * H * 0.55, y - dy * H * 0.55, x + dx * H * 0.55, y + dy * H * 0.55, 2.3, 5.5, z + 4.3, z + 4.5, [0.36, 0.45, 0.42]);                    // canopy
    slab(...a, ...b, 5.1, 5.25, z + 1.05, z + 2.4, [0.42, 0.5, 0.47]);                                                                                      // windscreen
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3)); pg.setIndex(pi);
  const plat = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); plat.frustumCulled = false;
  group.add(deck, cm, rails, tun, plat);
  let ug = 0, want = 0, riding = false;
  return {
    group, setRide(v) { riding = v; }, setUnderground(on) { want = on ? 1 : 0; },
    update({ zoom, dt }) {
      ug += (want - ug) * Math.min(1, dt * 5);
      deck.visible = zoom > 13; cm.visible = zoom > 14.3; rails.visible = zoom > 17.2 && !riding; plat.visible = zoom > 14 && !riding; deck.position.z = riding ? -0.55 : 0;
      tunM.opacity = ug * 0.55; tun.visible = ug > 0.02 && zoom > 13;
      const k = 1 - 0.72 * env.night; railM.color.setHex(0xb9c0c6).multiplyScalar(k); bedM.color.setHex(0x6d655c).multiplyScalar(k);
    },
  };
}
