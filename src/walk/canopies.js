// Roofs on posts (public/data/canopies.json, made by scripts/build_canopies.mjs): the map's houses have them as bare plates in the air. Here they get posts, a rim, a ceiling and, over petrol pumps, the light that one sees from three blocks away.
import * as THREE from 'three';
import { Kit, kitMaterial } from './kit.js';
import { dataUrl } from '../city/source.js';
import { chunkAt } from './tile.js';

const BRANDS = [[0xb8221e, 0xf1efe8], [0x1c5a37, 0xf0c22a], [0x1f4a8f, 0xf1efe8], [0xd9601a, 0x23366b], [0x2b2d30, 0xc9302c]];
/** Geometry of one roof: q = [underside, upper side, kind, direction * 100, corners, posts], lengths in decimetres. Kinds: 0 plain, 1 petrol station, 2 round pavilion. */
export function build(k, q, ox, oy, fine) {
  const [b0, t0, kind, dir] = q, b = b0 / 10, t = t0 / 10, O = [], n = q[4].length / 2, posts = []; for (let i = 0; i < n; i++) O.push([q[4][i * 2] / 10 - ox, q[4][i * 2 + 1] / 10 - oy]); for (let i = 0; i < q[5].length; i += 2) posts.push([q[5][i] / 10 - ox, q[5][i + 1] / 10 - oy]);
  const cx = O.reduce((s, p) => s + p[0], 0) / n, cy = O.reduce((s, p) => s + p[1], 0) / n, h = Math.abs(Math.sin(q[4][0] * 0.37 + q[4][1] * 0.71) * 43758.5453) % 1, brand = BRANDS[Math.floor(h * BRANDS.length)];
  const wide = (e) => O.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + ((x - cx) / l) * e, y + ((y - cy) / l) * e]; }), rim = (z0, z1, e) => { const W = wide(e); for (let i = 0; i < n; i++) { const a = W[i], c = W[(i + 1) % n]; k.quad([a[0], a[1], z0], [c[0], c[1], z0], [c[0], c[1], z1], [a[0], a[1], z1]); } };
  const flat = (z, up, e) => { const W = wide(e).map(([x, y]) => new THREE.Vector2(x, y)), at = W.map((p) => k.vert(p.x, p.y, z, 0, 0, up)); for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(W, [])) up > 0 ? k.i.push(at[i], at[j], at[m]) : k.i.push(at[i], at[m], at[j]); };
  if (kind === 2) { // iron and glass, green as the lamps of the city's parks
    k.set(0x24443a, 0.45, 0.4); rim(b - 0.12, t - 0.25, 0.06); k.set(0x31594b, 0.5, 0.3); const W = wide(0.14), top = t + Math.min(1.6, Math.hypot(O[0][0] - cx, O[0][1] - cy) * 0.3); for (let i = 0; i < n; i++) { const a = W[i], c = W[(i + 1) % n], m = 0.55, u = [cx + (a[0] - cx) * m, cy + (a[1] - cy) * m, t + (top - t) * 0.72], v = [cx + (c[0] - cx) * m, cy + (c[1] - cy) * m, t + (top - t) * 0.72]; k.set(i & 1 ? 0x31594b : 0x2b5044, 0.45, 0.4).quad([a[0], a[1], t - 0.25], [c[0], c[1], t - 0.25], v, u); k.quad(u, v, [cx, cy, top], u); } k.set(0x9db4b0, 0.4, 0, 0.8); flat(b - 0.02, -1, -0.1);
    k.set(0x24443a, 0.45, 0.4); for (const [x, y] of posts) k.at(x, y, 0).turn([[0.11, 0], [0.1, 0.5], [0.055, 0.62], [0.05, b - 0.3], [0.1, b - 0.12]], fine ? 10 : 6); k.at(cx, cy, top - 0.05).turn([[0.1, 0], [0.03, 0.25], [0, 0.5]], 6).at(); return k;
  }
  const petrol = kind === 1; k.set(petrol ? brand[1] : 0xa9adad, 0.45, 0.1, petrol ? 0.35 : 0); rim(b - 0.03, t + 0.05, 0.05); if (petrol) { k.set(brand[0], 0.4, 0.05, 0.9); rim(b + 0.08, b + 0.08 + (t - b) * 0.42, 0.07); } k.set(petrol ? 0xeceae4 : 0x8f9494, 0.7, 0, petrol ? 0.12 : 0); flat(b - 0.03, -1, 0.05); k.set(0x9b9890, 0.9); flat(t + 0.04, 1, 0.05);
  const c = Math.cos(dir / 100), s = Math.sin(dir / 100);
  if (!petrol) { k.set(0x70777a, 0.5, 0.5); for (const [x, y] of posts) { k.at(x, y, 0).turn([[0.075, 0], [0.075, b - 0.02]], fine ? 10 : 6); k.box(-0.14, -0.14, 0, 0.14, 0.14, 0.02); } k.at(); return k; }
  for (const [x, y] of posts) { // post, island, a pump on either side, posts of yellow steel against cars
    k.at(x, y, 0, dir / 100); k.set(0xc9c6bd, 0.85).box(-2.1, -0.55, 0, 2.1, 0.55, 0.15); k.set(0xe9e7e0, 0.5, 0.1).box(-0.16, -0.16, 0.15, 0.16, 0.16, b - 0.02); k.set(brand[0], 0.5).box(-0.17, -0.17, 0.15, 0.17, 0.17, 1.15);
    for (const e of [-1.05, 1.05]) { k.set(0xe4e2dc, 0.45, 0.15).box(e - 0.42, -0.25, 0.15, e + 0.42, 0.25, 1.75); k.set(brand[0], 0.45, 0.1, 0.7).box(e - 0.45, -0.28, 1.75, e + 0.45, 0.28, 2.05); if (!fine) continue; for (const f of [-1, 1]) { k.set(0x10141a, 0.15).box(e - 0.3, f * 0.262 - 0.012, 1.2, e + 0.3, f * 0.262 + 0.012, 1.6, ''); k.set(0x9fc4a2, 0.3, 0, 1.4).box(e - 0.24, f * 0.27 - 0.01, 1.42, e + 0.04, f * 0.27 + 0.01, 1.55, ''); for (let i = 0; i < 3; i++) k.set([0x1b1c1e, 0x1b1c1e, 0x1d6b3c][i], 0.5).box(e - 0.32 + i * 0.22, f * 0.3 - 0.05, 0.8, e - 0.2 + i * 0.22, f * 0.3 + 0.05, 1.1); k.set(0x161719, 0.7).tube([[e + 0.34, f * 0.28, 1.0], [e + 0.42, f * 0.42, 0.55], [e + 0.2, f * 0.44, 0.38], [e - 0.14, f * 0.36, 0.7], [e - 0.12, f * 0.3, 0.95]], 0.018, 5); } }
    k.set(0xe0b012, 0.5); for (const e of [-2.35, 2.35]) for (const f of [-0.4, 0.4]) { k.at(x + c * e - s * f, y + s * e + c * f, 0).turn([[0.07, 0], [0.07, 1.0], [0, 1.05]], 8); } k.at();
  }
  k.set(0xffffff, 0.3, 0, 7); for (const [x, y] of posts) for (const e of [-2.4, 2.4]) for (const f of [-1.6, 1.6]) { const px = x + c * e - s * f, py = y + s * e + c * f; k.at(px, py, 0, dir / 100); k.quad([-0.35, 0.35, b - 0.045], [0.35, 0.35, b - 0.045], [0.35, -0.35, b - 0.045], [-0.35, -0.35, b - 0.045]); } k.at(); return k;
}
export function createCanopies({ streets, lamps, base, quality }) {
  const group = new THREE.Group(), mat = kitMaterial(), cells = new Map(), made = new Map(), fine = quality !== 'low';
  const drop = (c) => { const key = `${c.i},${c.j}`, m = made.get(key); if (!m) return; made.delete(key); m.removeFromParent(); m.geometry.dispose(); lamps?.drop(`roof${key}`); };
  const add = (c) => {
    const L = cells.get(`${c.i},${c.j}`); if (!L || made.has(`${c.i},${c.j}`)) return; const k = new Kit(), light = [];
    for (const q of L) { build(k, q, c.ox, c.oy, fine); for (let i = 0; i < q[5].length; i += 2) { const x = q[5][i] / 10, y = q[5][i + 1] / 10; if (q[2] === 1) { light.push([x, y, 16, 5, 5, 4.7, 0, 0]); const s = Math.sin(q[3] / 100), a = Math.cos(q[3] / 100); for (const e of [-1.05, 0, 1.05]) { c.tops[c.posts.length / 3] = e ? 2.1 : 6; c.posts.push(x + a * e, y + s * e, e ? 0.5 : 0.25); } } else { c.tops[c.posts.length / 3] = q[0] / 10; c.posts.push(x, y, 0.1); } } }
    const m = new THREE.Mesh(k.done(), mat); m.position.set(c.ox, c.oy, 0.15); m.castShadow = m.receiveShadow = true; m.userData.still = true; group.add(m); made.set(`${c.i},${c.j}`, m); if (light.length) lamps?.add(`roof${c.i},${c.j}`, light);
  };
  fetch(dataUrl(`${base}data/canopies.json`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((D) => { for (const q of D) { const n = q[4].length / 2, x = q[4].reduce((s, v, i) => s + (i & 1 ? 0 : v), 0) / n / 10, y = q[4].reduce((s, v, i) => s + (i & 1 ? v : 0), 0) / n / 10, key = chunkAt(x, y).join(); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(q); } for (const c of streets.chunks.values()) add(c); }).catch(() => { /* without the list the roofs stay as they are */ });
  streets.on.add.push(add); streets.on.drop.push(drop);
  return { group, get count() { return made.size; }, update() {}, dispose() { for (const m of made.values()) m.geometry.dispose(); mat.dispose(); } };
}
