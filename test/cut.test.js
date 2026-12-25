// The old city has to fold away exactly where the new buildings stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { OX, OY, MERC_PER_M } from '../src/geo.js';
import { LEVELS, readBuildings } from '../src/walk/homes.js';
import { inner, Mesh, addBuilding } from '../src/city/mesh.js';
import { CUT, initCut, setCut, clearCut, flushCut, folded } from '../src/walk/gfx/cut.js';
import * as THREE from 'three';
import { cityLooks } from '../src/walk/gfx/city.js';
import { cut, strip, squares, coarse, inView } from '../src/walk/gfx/split.js';

const DIR = new URL('../public/data/map/', import.meta.url), FIX = new URL('./fixtures/', import.meta.url), files = {};
const fakeGL = { initTexture() {}, getContext: () => null, properties: { get: () => ({}) }, resetState() {} }; // switches the mask on without a screen
async function source(name) { return (files[name] ||= await (async () => { const h = await open(new URL(name, DIR)); return new PMTiles({ getKey: () => name, async getBytes(o, l) { const b = Buffer.alloc(l); await h.read(b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + l) }; } }); })()); }
/** All parts of the old city whose inner point lies in a box, from its three levels. */
async function old(x0, y0, x1, y1) {
  const out = []; for (const L of LEVELS) { const n = 2 ** L.z, s = 1 / n / MERC_PER_M, X = (v) => Math.floor((OX + v * MERC_PER_M) * n), Y = (v) => Math.floor((OY - v * MERC_PER_M) * n);
    for (let a = X(x0); a <= X(x1); a++) for (let b = Y(y1); b <= Y(y0); b++) { const t = await (await source(L.file)).getZxy(L.z, a, b); if (!t) continue; let d = new Uint8Array(t.data); if (d[0] === 31 && d[1] === 139) d = new Uint8Array(gunzipSync(d));
      const cx = (a / n - OX) / MERC_PER_M, cy = (OY - b / n) / MERC_PER_M, unit = s / L.extent; for (const o of readBuildings(d, { x0: cx, y0: cy, size: s, extent: L.extent }).list) { const p = inner(o.rings), mx = cx + s / 2, my = cy - s / 2, q = [mx + Math.round((p[0] - mx) / unit) * unit, my + Math.round((p[1] - my) / unit) * unit]; if (q[0] >= x0 && q[0] < x1 && q[1] >= y0 && q[1] < y1) out.push({ ...o, p: q }); } } } return out;
}
/** Outlines and flags of a solids tile (plan 3.2, blocks 0-22). */
async function solids(k) {
  const d = new Uint8Array(await readFile(new URL(`solids-${k}.bin`, FIX))), j = JSON.parse(await readFile(new URL(`solids-${k}.json`, FIX), 'utf8')), raw = d[0] === 31 && d[1] === 139 ? new Uint8Array(gunzipSync(d)) : d; let p = 0; const B = [];
  while (p < raw.length && B.length < 23) { let l = 0, s = 0, b; do { b = raw[p++]; l |= (b & 127) << s; s += 7; } while (b & 128); B.push(raw.subarray(p, p + l)); p += l; }
  const nums = (a, z) => { const o = []; let i = 0, t = 0; while (i < a.length) { let r = 0, s = 0, b; do { b = a[i++]; r |= (b & 127) << s; s += 7; } while (b & 128); r >>>= 0; o.push(z ? (t += (r >>> 1) ^ -(r & 1)) : r); } return o; };
  const n = nums(B[0])[1], nr = nums(B[19]), rl = nums(B[20]), X = nums(B[21], 1), Y = nums(B[22], 1), U = j.size / 32768, list = []; let r = 0, v = 0;
  for (let i = 0; i < n; i++) { const rings = []; for (let q = 0; q < nr[i]; q++) { const a = new Float32Array(rl[r++] * 2); for (let e = 0; e < a.length; e += 2, v++) { a[e] = j.x0 + X[v] * U; a[e + 1] = j.y0 + Y[v] * U; } rings.push(a); } list.push({ rings, keep: !!(B[16][i] & 64) }); }
  return { ...j, list };
}
const within = (R, x, y) => { let c = false; for (const r of R) for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) if (r[i * 2 + 1] > y !== r[j * 2 + 1] > y && x < ((r[j * 2] - r[i * 2]) * (y - r[i * 2 + 1])) / (r[j * 2 + 1] - r[i * 2 + 1]) + r[i * 2]) c = !c; return c; };

for (const [k, box] of [['v', [-2024, -1280, -1350, -612]], ['m', [-843, 1336, 0, 2227]]]) for (const cell of [1, 2]) test(`old parts fold where a new building stands: ${k}, ${cell} m cells`, async () => {
  const S = await solids(k), O = await old(...box), drawn = S.list.filter((b) => !b.keep), kept = S.list.filter((b) => b.keep), find = (L, p) => L.some((b) => within(b.rings, ...p)); initCut({ cell }); CUT.uCutP.value.set((box[0] + box[2]) / 2, (box[1] + box[3]) / 2); setCut('t', drawn.map((b) => b.rings)); flushCut(fakeGL);
  let on = 0, hit = 0, off = 0, wrong = 0, away = 0; for (const o of O) { if (find(drawn, o.p)) { on++; if (folded(...o.p)) hit++; } else if (find(kept, o.p)) { if (folded(...o.p)) wrong++; } else { off++; if (folded(...o.p)) away++; } }
  console.log(`  ${k} ${cell} m: ${O.length} old parts, ${on} on a new building, ${hit} fold; ${off} on none, ${away} of them fold; kept buildings hit: ${wrong}`);
  assert.ok(on > 300); assert.ok(hit / on >= 0.995, `${hit} of ${on}`); assert.ok(wrong <= on * 0.003, `${wrong} kept buildings folded`);
  CUT.uCutP.value.x += 2048; assert.equal(O.filter((o) => folded(...o.p)).length, 0, 'nothing folds far from the player'); CUT.uCutP.value.x -= 2048;
  clearCut(); assert.equal(O.filter((o) => folded(...o.p)).length, 0, 'the map view shows everything'); flushCut(fakeGL); assert.equal(O.filter((o) => find(drawn, o.p) && folded(...o.p)).length, hit, 'back again on the second visit');
  setCut('t', null); assert.equal(O.filter((o) => folded(...o.p)).length, 0, 'given back');
});
test('cells shared by two keys stay until both are gone', () => {
  initCut({ cell: 1 }); CUT.uCutP.value.set(0, 0); flushCut(fakeGL); const sq = (x) => [[Float32Array.from([x, 0, x + 10, 0, x + 10, 10, x, 10])]]; setCut('a', sq(0)); setCut('b', sq(5)); assert.ok(folded(7.5, 5) && folded(2, 5) && folded(12, 5));
  setCut('a', null); assert.ok(folded(7.5, 5) && !folded(2, 5)); setCut('b', sq(20)); assert.ok(!folded(7.5, 5) && folded(25, 5)); setCut('b', null); assert.ok(!folded(25, 5));
});
test('every corner of a part carries the same point, landmarks carry none', () => {
  const M = new Mesh(0.05), R = [[-20, -20, 20, -20, 20, -10, -10, -10, -10, 20, -20, 20]], p = inner(R); assert.ok(within(R, ...p)); M.ox = Math.round(p[0] / 0.05); M.oy = Math.round(p[1] / 0.05);
  addBuilding(M, { rings: R, base: 0, top: 30, style: 2, flags: 0, shape: 0, rh: 0, dir: 0, wall: [90, 80, 70], roof: [60, 60, 60], bits: null, low: false }); const g = M.finish(); assert.equal(g.own.length, g.n * 2); for (let i = 0; i < g.n; i++) assert.deepEqual([g.own[i * 2], g.own[i * 2 + 1]], [M.ox, M.oy]);
  const L = new Mesh(0.05); L.box(0, 0, 4, 4, 0, 0, 9, [1, 2, 3]); assert.ok(L.finish().own.every((v) => v === -32768));
});
test('cut into squares or strips, a big mesh still draws every triangle that matters', () => {
  const g = new THREE.PlaneGeometry(900, 700, 90, 70), o = new THREE.Mesh(g), near = (x, y, z, hx, hy) => Math.abs(x - 120) < 60 + hx && Math.abs(y + 40) < 60 + hy, p = g.attributes.position;
  const key = (i, x) => [x.getX(i), x.getX(i + 1), x.getX(i + 2)].sort((a, b) => a - b).join(), want = new Set(); for (let i = 0; i < g.index.count; i += 3) { let cx = 0, cy = 0; for (let k = 0; k < 3; k++) { const q = g.index.getX(i + k); cx += p.getX(q) / 3; cy += p.getY(q) / 3; } if (Math.abs(cx - 120) < 60 && Math.abs(cy + 40) < 60) want.add(key(i, g.index)); }
  for (const [c, geo, most] of [[cut(g), 'geo', 1e9], [strip(g), 'geoC', 5]]) {
    assert.ok(squares(c, o, c[geo], near, most) >= 1); const x = c[geo].index, got = new Set(); let n = 0; for (const q of c[geo].groups) { n += q.count; for (let i = q.start; i < q.start + q.count; i += 3) got.add(key(i, x)); } assert.ok(c[geo].groups.length <= most); assert.ok(n < g.index.count * 0.6, `draws ${n} of ${g.index.count}`); for (const k of want) assert.ok(got.has(k));
  }
  assert.equal(strip(new THREE.PlaneGeometry(1, 1, 4, 4)), null);
});
test('the old city is drawn in a few long runs, and far away only what stands tall', () => {
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [], ix = []; for (let h = 0; h < 4000; h++) { const x = (R() - 0.5) * 3000, y = (R() - 0.5) * 3000, H = R() < 0.06 ? 40 + R() * 150 : 8 + R() * 22, n = 12 + Math.floor(R() * 60); for (let i = 0; i < n; i++) { const b = p.length / 3; p.push(x + R() * 14, y + R() * 14, R() * H, x + R() * 14, y + R() * 14, R() * H, x + R() * 14, y + R() * 14, H); ix.push(b, b + 1, b + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const c = cut(g), o = new THREE.Object3D(), cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 9000); cam.up.set(0, 0, 1); assert.equal(c.cells.reduce((q, e) => q + e.count, 0), ix.length);
  for (let k = 0; k < 8; k++) { cam.position.set(k * 90 - 300, 200 - k * 60, 1.7); cam.lookAt(cam.position.x + Math.cos(k), cam.position.y + Math.sin(k), 2); cam.updateMatrixWorld(true); const t = inView(cam, null, 1400), need = c.cells.filter(({ b }) => t((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2)); assert.ok(squares(c, o, c.geo, t) <= 8); const G = c.geo.groups; for (const q of need) assert.ok(G.some((w) => w.start <= q.start && w.start + w.count >= q.start + q.count), 'a square one sees is drawn'); assert.ok(G.reduce((q, w) => q + w.count, 0) < need.reduce((q, w) => q + w.count, 0) * 2.2); }
  cam.position.set(0, 0, 1.7); cam.lookAt(1, 0, 2); cam.updateMatrixWorld(true); const t = inView(cam, null, 700); assert.ok(t(600, 0, 5, 20, 20, 5)); assert.ok(!t(1420, 0, 25, 20, 20, 25), '50 m tall, 1.4 km away'); assert.ok(t(1420, 0, 40, 20, 20, 40), '80 m tall'); assert.ok(!t(2900, 0, 150, 20, 20, 150), 'beyond four times the limit');
});
test('the card holds the same mask as the memory, also when the map has drawn with it before the first step on foot', () => {
  for (const c of [1, 2]) {
    initCut({ cell: 1 }); initCut({ cell: 2 }); initCut({ cell: c }); const N = 2048 / c, card = new Uint8Array(N * N), store = {}; let sent = 0;
    const gl = new Proxy({ texSubImage2D(t, l, x, y, w, h, f, k, d) { for (let j = 0; j < h; j++) card.set(d.subarray((y + j) * N + x, (y + j) * N + x + w), (y + j) * N + x); sent += w * h; } }, { get: (o, k) => o[k] ?? (/^[A-Z_0-9]+$/.test(String(k)) ? 1 : () => {}) });
    const renderer = { getContext: () => gl, properties: { get: () => store }, resetState() {}, initTexture(t) { if (store.version === t.version) return; store.version = t.version; store.__webglTexture = {}; card.set(t.image.data); } }; // like three: a picture goes up again only when it says that it changed
    const same = () => Buffer.compare(card, CUT.uCut.value.image.data) === 0, sq = (x, y) => [[Float32Array.from([x, y, x + 20, y, x + 20, y + 20, x, y + 20])]]; CUT.uCutP.value.set(0, 0);
    renderer.initTexture(CUT.uCut.value); setCut('p', sq(100, 60)); assert.ok(!same()); flushCut(renderer); assert.ok(same(), 'the first step'); assert.ok(folded(110, 70));
    setCut('q', sq(-1034, 1010)); flushCut(renderer); assert.ok(same() && sent > 0 && sent < 4000, `a piece across the edge: ${sent} cells`); setCut('p', null); setCut('q', null); flushCut(renderer); assert.ok(same() && !card.some((v) => v));
  }
});
test('blank low things in a square the new layer knows go too, kept houses stay', () => {
  initCut({ cell: 1 }); CUT.uCutP.value.set(0, 0); flushCut(fakeGL); const sq = (x, y, w = 10) => [Float32Array.from([x, y, x + w, y, x + w, y + w, x, y + w])], at = (x, y) => CUT.uCut.value.image.data[Math.floor(y) * 2048 + Math.floor(x)];
  setCut('c', [sq(0, 0)], [0, 0, 100, 100], [sq(40, 40)]); assert.deepEqual([at(5, 5), at(45, 45), at(80, 80), at(120, 5)], [255, 0, 110, 0]); assert.ok(folded(5, 5) && !folded(80, 80) && !folded(45, 45));
  setCut('icon', [sq(40, 40)]); assert.equal(at(45, 45), 255); setCut('icon', null); assert.equal(at(45, 45), 0); setCut('c', null); assert.deepEqual([at(5, 5), at(45, 45), at(80, 80)], [0, 0, 0]);
});
test('all corners of a house agree on whether it is a low one', async () => {
  const O = await old(-1700, -1000, -1400, -700); assert.ok(O.length > 50); const M = new Mesh(0.02); let seen = 0; for (const [i, o] of O.entries()) addBuilding(M, { rings: o.rings.map((r) => Float32Array.from(r, (v, k) => v - o.p[k & 1])), base: 0, top: 5 + (i % 9), style: i % 10, flags: i % 8, shape: i % 6, rh: 3, dir: i % 4, wall: [90, 80, 70], roof: [60, 60, 60], bits: null, low: i % 2 > 0 }); const d = M.finish(); for (let i = 0; i < d.idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => d.look[d.idx[i + k] * 4 + 3] & 128); if (a) seen++; assert.ok(a === b && b === c); } assert.ok(seen > 500 && seen < d.idx.length / 3 - 500);
});
test('the mirror shows the whole old city: its shader asks no mask', () => {
  const m = cityLooks({ uniforms: { uWords: { value: null } } }, false); assert.ok(/projectionMatrix\*viewMatrix/.test(m.cheap.vertexShader), 'seen from where you stand'); assert.ok(!/cutAt|uCut/.test(m.cheap.vertexShader) && /cutAt\(own/.test(m.list[0].vertexShader)); for (const v of [m.cheap, m.list[0]]) assert.equal((v.vertexShader.match(/{/g) || []).length, (v.vertexShader.match(/}/g) || []).length); m.dispose();
});
test('the coarse body for shadows is far lighter and hardly smaller', () => {
  const g = new THREE.SphereGeometry(0.5, 160, 120), c = coarse(g, 0.05), box = (q) => { const p = q.attributes.position, b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < q.index.count; i++) b.expandByPoint(v.fromBufferAttribute(p, q.index.getX(i))); return b; }, a = box(g), b = box(c);
  assert.ok(c.index.count < g.index.count * 0.2, `${c.index.count} of ${g.index.count}`); assert.equal(c.attributes.position, g.attributes.position); for (const k of ['x', 'y', 'z']) assert.ok(b.max[k] > a.max[k] - 0.05 && b.min[k] < a.min[k] + 0.05); assert.equal(coarse(g, 0.05), c);
});
