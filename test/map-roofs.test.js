// What stands on the roofs of the map from above: the same things as on foot, at the same places (roofs.pmtiles beside houses.pmtiles, scripts/23_map_roofs.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decode, placer, LEVELS, THING } from '../src/city/record.js';
import { readSolids } from '../src/walk/city/solids.js';
import { plan, FarMesh } from '../src/walk/city/walls.js';
import { roofs, usual } from '../src/walk/city/roofs.js';
import { OWN } from '../src/walk/city/chunk.js';
import { lowered } from '../src/city/spans.js';
const { file, cornerOf, sizeOf } = await import('../scripts/20_map_houses.mjs'), { build, tops } = await import('../src/city/buildings.worker.js'), SIZE = sizeOf(15), E = LEVELS[2].extent, at = (f) => new URL(`../public/data/map/${f}`, import.meta.url);
const PLACES = { hudson: [9648, 12315], times: [9649, 12314], brooklyn: [9649, 12322], woodside: [9657, 12316], bronx: [9657, 12302] };
const H = await file('houses.pmtiles'), R = await file('roofs.pmtiles'), list = JSON.parse(fs.readFileSync(at('solids.json'))).files, bytes = async (f, z, x, y) => { const d = await f.getZxy(z, x, y); return d && new Uint8Array(d.data); };
const records = async (x, y) => { for (const q of list) if (x >= q.z15[0] && x <= q.z15[2] && y >= q.z15[1] && y <= q.z15[3]) { const d = await bytes(await file(q.url), 15, x, y); if (d) return readSolids(d, SIZE).list; } return []; };
/** Every thing that the map has in a z15 tile, from both files: [x, y, top], metres from its corner. */
async function onMap(x, y) {
  const [X, Y] = cornerOf(15, x, y), out = [], take = (cx, cy) => (h) => { if (!h.things.length) return; const P = placer(h); for (const o of h.things) if (o.kind < THING.porch) { const p = P(o.x, o.y); out.push([p[0] + cx - X, p[1] + cy - Y, o.top, o.kind]); } };
  for (const [l, { z, extent }] of LEVELS.entries()) { const s = 15 - z, d = await bytes(H, z, x >> s, y >> s); if (d) decode(d, sizeOf(z), extent, take(...cornerOf(z, x >> s, y >> s))); void l; } const r = await bytes(R, 15, x, y); if (r) decode(r, SIZE, E, take(X, Y)); return out;
}
const own = (b) => !b.rings.length || b.rings[0].length < 6 || b.flags & 0xc000 || OWN.has(b.bin) || !(b.H > 1.5);

test('what the walk mode builds on a roof stands on the map at the same place and as high', async () => {
  for (const [name, [x, y]] of Object.entries(PLACES)) {
    const M = await onMap(x, y), [X, Y] = cornerOf(15, x, y), G = new Map(); for (const p of M) { const k = `${Math.floor(p[0] / 8)},${Math.floor(p[1] / 8)}`; if (!G.has(k)) G.set(k, []); G.get(k).push(p); } const near = (a, b, z) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if ((G.get(`${Math.floor(a / 8) + i},${Math.floor(b / 8) + j}`) || []).some((p) => Math.hypot(p[0] - a, p[1] - b) < 1.1 && Math.abs(p[2] - z) < 0.5)) return true; return false; };
    let n = 0, met = 0, built = 0; const houses = (await records(x, y)).filter((b) => !own(b) && (b.solid ? b.solid.objects.length : b.floors >= 4)); for (let i = 0; i < houses.length; i += Math.ceil(houses.length / 60)) {
      const b = houses[i]; b.ox = b.oy = 0; lowered(b, X, Y); const h = plan(b, 0, 0, 46); if (h.build) continue; h.row = 0; const F = new FarMesh(false), P = []; F.pos = { p4: (...v) => P.push(v) }; roofs(F, h, 0, 0); // the very corners the walk mode draws, before they are rounded
      const T = b.solid && ((c, s, r) => (o) => [r[0] + o.x * c - o.y * s, r[1] + o.x * s + o.y * c])(Math.cos(b.solid.ang), Math.sin(b.solid.ang), b.rings[0]), L = b.solid ? b.solid.objects.filter((o) => o.kind < 2 && o.w * o.d >= 5 && o.top - o.z0 > 1 && o.top < h.top + 16).map((o) => [...T(o), o.top, o.kind]) : usual(plan(b, 0, 0, 46)).filter((o) => o.kind === 'hut' || o.kind === 'tank').map((o) => [...o.P(0, 0), o.top]);
      for (const [a, c, z, k] of L) { n++; if (near(a, c, z)) met++; else if (process.env.SHOW) console.log('#', name, b.bin, !!b.solid, a, c, z, h.top); if (P.some((p) => Math.abs(p[2] / 50 - z) < (k === 0 ? 2.6 : 0.12) /* a tank has a least size there, whatever the lid of the record says */ && Math.hypot(p[0] / 50 - a, p[1] / 50 - c) < 12)) built++; else if (process.env.SHOW) console.log('# walk lacks', name, b.bin, k, a, c, z, h.top, h.H); }
    } assert.ok(n > 8, `${name}: ${n} things`); assert.ok(met >= n * 0.98, `${name}: the map has ${met} of ${n}`); assert.ok(built >= n * 0.98, `${name}: the walk has ${built} of ${n}`);
  }
});
test('a big roof at Hudson Yards is no bare field on the map: lift houses, machines and chimneys stand on it', async () => {
  const M = await onMap(...PLACES.hudson), all = M.filter((p) => p[2] > 20); assert.ok(all.length > 700, `${all.length} things higher than 20 m`); const r = await bytes(R, 15, ...PLACES.hudson); let n = 0; decode(r, SIZE, E, (h) => { assert.equal(h.rings[0].length, 2, 'only a place: the walls are in the other file'); n += h.things.length; }); assert.ok(n > 1500);
});
test('the dice of a roof that nobody has measured fall the same for the map and for the street', async () => {
  const b = (await records(...PLACES.hudson)).find((q) => !own(q) && !q.solid && q.floors >= 6 && !plan(q, 0, 0, 46).build && usual(plan(q, 0, 0, 46)).length > 2); assert.ok(b); const of = (ox, oy) => usual(plan(b, ox, oy, 46)).map((o) => { const p = o.P(0, 0); return [o.kind, p[0] + ox, p[1] + oy, o.top].map((v) => (typeof v === 'number' ? Math.round(v * 100) : v)); }); assert.ok(of(0, 0).length > 2); assert.deepEqual(of(0, 0), of(96, 192));
});
test('what they cost: small files, few triangles, and the large things first', async () => {
  assert.ok(fs.statSync(at('roofs.pmtiles')).size < 6e6); for (const [name, [x, y]] of Object.entries(PLACES)) {
    const d = await bytes(R, 15, x, y), m = tops(d, { size: SIZE, extent: E }); assert.ok(d.length < 90e3); assert.ok(m.ni / 3 < 36000 && m.cells.at[256] / 3 < 8000, `${name}: ${m.ni / 3} triangles, ${m.cells.at[256] / 3} far off`); assert.equal(m.cells.at[512], m.ni); for (let i = 0; i < m.n; i++) assert.ok(m.nor[i * 4] || m.nor[i * 4 + 1] || m.nor[i * 4 + 2]); for (let i = 0; i < m.n; i++) assert.ok(m.own[i * 2] > -32700, 'every corner knows its house: the walk mode takes it away together with that');
  }
});
test('the map makes up nothing of its own on the houses of the record', async () => { // it had put other huts and tanks there than the street has, by dice of its own
  const src = fs.readFileSync(new URL('../src/city/mesh.js', import.meta.url), 'utf8'); assert.match(src, /if \(old && !\(h\.flags & FLAG\.plain\) && !low\)/); assert.ok(build);
});
test('on the map they come softly and only where one looks; on foot and on a phone nobody asks for them', async () => {
  const THREE = await import('three'), asked = [], noop = () => {}, grad = () => ({ addColorStop: noop }), pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), pen = () => new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad, getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
  const G = globalThis, old = { document: G.document, Worker: G.Worker, fetch: G.fetch, location: G.location }; G.document = { baseURI: 'http://x/', createElement: () => ({ width: 1, height: 1, style: {}, getContext: pen, addEventListener: noop }), createElementNS: () => ({ style: {}, addEventListener: noop, removeEventListener: noop }) }; G.fetch = async () => { throw new Error('no net'); };
  G.Worker = class { postMessage(m) { asked.push([this, m]); } terminate() {} }; const near = async () => { for (const [w, m] of asked.splice(0)) { if (m.marks) continue; let d = null; if (m.roofs) { seen.push(m); const b = await bytes(R, m.z, m.x, m.y); d = { id: m.id, roof: true, mesh: b ? tops(b, m) : null }; } else if (m.url) { const b = m.z === 15 && await bytes(H, m.z, m.x, m.y); d = { id: m.id, mesh: b ? build(b, m).mesh : null }; } if (d) w.onmessage({ data: d }); } }, seen = [];
  try {
    const { createBuildings } = await import('../src/city/buildings.js'), { updateEnv } = await import('../src/env.js'), { toLocal, toLngLat } = await import('../src/geo.js'), env = updateEnv(new Date(Date.UTC(2026, 6, 1, 16))), [px, py] = toLocal(-74.0007, 40.7525), gl = new Proxy({}, { get: (t, k) => (k === 'getParameter' ? () => [0, 1] : k === 'createBuffer' ? () => ({}) : typeof k === 'string' && k === k.toUpperCase() ? 1 : noop) });
    const scene = async (quality) => {
      const map = { triggerRepaint: noop, getLayer: () => null, getCenter: () => { const [lng, lat] = toLngLat(px, py); return { lng, lat }; }, getZoom: () => 17 }, B = createBuildings({ map, env, quality, dataUrl: 'x/', water: false }), top = new THREE.Scene(); top.add(B.group); const cam = new THREE.PerspectiveCamera(37, 16 / 9, 1, 9000), eye = new THREE.Vector3(px, py - 420, 480); cam.up.set(0, 0, 1); cam.position.copy(eye); cam.lookAt(px, py, 0); cam.updateMatrixWorld(true); cam.projectionMatrix.multiply(cam.matrixWorldInverse);
      const renderer = { getContext: () => gl, getRenderTarget: () => null, setRenderTarget: noop, compile: noop, clear: noop, render: noop, resetState: noop }, fades = [], go = async (n) => { for (let i = 0; i < n; i++) { B.update({ renderer, camera: cam, eye, zoom: 17, dt: 1 / 60 }); await near(); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 13)); fades.push(drawn().map((m) => m.matrix.elements[3])); } }, drawn = () => B.group.children.filter((m) => m.visible && m.geometry.groups?.length && Array.isArray(m.material)); return { B, go, drawn, fades };
    };
    const a = await scene('high'); await a.go(260); assert.ok(seen.length > 1, `${seen.length} tiles asked for`); const n = a.B.stats().roofs; assert.ok(n > 3000 && n < 60000, `${n} triangles`); const steps = a.fades.flat(); assert.ok(steps.some((v) => v > 0.05 && v < 0.5) && steps.some((v) => v === 1), 'they come softly'); { const two = new Map(); for (const m of a.drawn()) { const k = [m.matrix.elements[12], m.matrix.elements[13]].join(); two.set(k, (two.get(k) || 0) + 1); } assert.ok([...two.values()].some((v) => v === 2), 'the large things and the small ones, each for itself'); }
    a.B.walk({ list: [new THREE.Material()], castList: [new THREE.Material()] }); await a.go(8); assert.equal(a.B.stats().roofs, 0, 'on foot'); a.B.setAbove(true); await a.go(8); assert.ok(a.B.stats().roofs > 2000, 'but in the near view the houses beyond it keep theirs'); a.B.walk(null); await a.go(40); assert.ok(a.B.stats().roofs > 3000);
    seen.length = 0; const b = await scene('low'); await b.go(120); assert.equal(seen.length, 0, 'a phone asks for none'); assert.equal(b.B.stats().roofs, 0);
  } finally { Object.assign(G, old); }
});
test('of the tall houses the squares in the picture are drawn, with the lift houses and tanks of those near by, however far off the middle of their tile is', async () => {
  const src = fs.readFileSync(new URL('../src/city/buildings.js', import.meta.url), 'utf8'); assert.match(src, /pick\(o, t, o\.geo, eyeTest, false, 0, CELLS \* CELLS, nearTest\)/); const l = 0, { z, extent } = LEVELS[l], s = 15 - z, d = await bytes(H, z, 9648 >> s, 12315 >> s), size = sizeOf(z), m = build(d, { size, extent, low: false }).mesh, [X, Y] = cornerOf(z, 9648 >> s, 12315 >> s), { toLocal } = await import('../src/geo.js'), [px, py] = toLocal(-74.0007, 40.7525);
  assert.ok(Math.hypot(X + size / 2 - px, Y + size / 2 - py) > 1300, 'the middle of the tile is far from Hudson Yards'); const G = m.cells, tris = (from, near) => { let n = 0; for (let i = 0; i < 256; i++) { const k = i + from, b = k * 5, a = (G.at[k + 1] - G.at[k]) / 3; if (!a) continue; const x = X + size / 2 + (G.box[b] + G.box[b + 2]) / 2, y = Y + size / 2 + (G.box[b + 1] + G.box[b + 3]) / 2; if (!near || Math.hypot(x - px, y - py) < 1300) n += a; } return n; };
  assert.ok(tris(256, true) > 1000, 'tanks and small things around it'); assert.ok(tris(0, true) + tris(256, true) < tris(0, false) * 0.75, `${tris(0, true)} and ${tris(256, true)} of ${tris(0, false)}: less than the whole tile`);
  const big = []; decode(d, size, extent, (h) => { for (const o of h.things) if (o.kind !== THING.tank && o.top >= 20 && o.w * o.d >= 60) big.push(o); }); assert.ok(big.length > 40); const P = m.pos, u = size / extent, top = new Set(); for (let i = 0; i < G.at[256]; i++) { const k = m.idx[i] * 4; const x = X + size / 2 + P[k] * u, y = Y + size / 2 + P[k + 1] * u; if (Math.hypot(x - px - 36, y - py + 138) < 9) top.add(Math.round(P[k + 2] * 2) / 100); } assert.ok([...top].some((v) => Math.abs(v - 48.5) < 0.3), `the lift house on the post office at 10th Avenue belongs to the far part: ${[...top].join(' ')}`);
});
