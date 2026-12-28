// The near view goes on to the horizon with the streets of the map: which layers they are, how rarely they are painted, in what tone.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const { RARE, createGround, farthest, groundOf, toneOf } = await import('../src/near/ground.js'), { groundTone, setGroundCover } = await import('../src/city/style.js'), { LAID } = await import('../src/walk/far.js');
const eye = (pitch, up = 230) => { const c = new THREE.PerspectiveCamera(37, 1.7, 5, 9000), p = (pitch * Math.PI) / 180; c.up.set(0, 0, 1); c.position.set(3000, -2000 - Math.sin(p) * up, Math.cos(p) * up); c.lookAt(3000, -2000 + 1e-3, 0); c.updateMatrixWorld(true); return new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); };
const env = { night: 0, golden: 0 }, canvas = () => { const did = []; return { did, P: { context: { gl: new Proxy({ drawingBufferWidth: 960, drawingBufferHeight: 540, createTexture: () => ({}) }, { get: (o, k) => o[k] ?? (/^[A-Z_0-9]+$/.test(String(k)) ? k : () => { did.push(k); }) }), setCustomLayerDefaults() {}, setDirty() {}, clear() { did.push('wiped'); } }, setBaseState() {} } }; };
const LAYERS = { background: 'background', land: 'fill', river: 'custom', road: 'line', street: 'symbol', lines: 'line', scene3d: 'custom', stations: 'circle' }, order = Object.keys(LAYERS);

test('the ground of the map: what lies below the first names, without what draws by itself and without the coloured lines', () => { const S = groundOf(order, 'scene3d', (id) => LAYERS[id]); assert.deepEqual([...S], ['background', 'land', 'road']); assert.equal(S.end, 'street'); });
test('the picture is taken when the streets are in it, not at the water in the middle of the layers', () => { const land = groundOf(order, 'scene3d', (id) => LAYERS[id]), G = createGround(), { P, did } = canvas(); play(G, P, land, 1, eye(60), false, 0); for (const id of order.slice(0, 5)) G.layer(P, id, 'translucent', land, () => { did.push(id); }); assert.ok(did.indexOf('road') >= 0 && did.indexOf('road') < did.indexOf('copyTexImage2D'), `${did}`); G.drop(); });
/** Plays pictures of the map as MapLibre paints them; returns how many layers of the ground were painted. */
function play(G, P, land, n, M, moving, t0) { let drawn = 0; for (let i = 0; i < n; i++) { for (const pass of ['opaque', 'translucent']) for (const id of order) { if (id === 'scene3d') { G.layer(P, id, pass, land, () => {}); break; } const mine = G.layer(P, id, pass, land, () => { drawn++; }); assert.equal(mine, land.has(id)); } G.step(typeof M === 'function' ? M(i) : M, t0 + i * 16.7, moving, { x: 3000, y: -2000 }, { x: 3000, y: -2060 }, 240, env, { wet: 0, white: 0 }); } return drawn; }
test('it is painted anew in one of ten pictures while one moves, every two seconds when still, and never where all one sees is loaded', () => {
  const land = groundOf(order, 'scene3d', (id) => LAYERS[id]), G = createGround(), { P, did } = canvas(); play(G, P, land, 3, eye(60), false, 0); assert.equal(G.count, 1, 'at once'); assert.ok(did.indexOf('wiped') > did.indexOf('copyTexImage2D'), 'the names come onto an empty canvas'); assert.ok(LAID.uPic.value.isExternalTexture);
  play(G, P, land, 400, eye(60), true, 100); assert.ok(G.count >= 36 && G.count <= 42, `${G.count}`); const c = G.count; play(G, P, land, 600, eye(60), false, 7000); assert.ok(G.count - c >= 5 && G.count - c <= 7, `${G.count - c} in ten seconds`); assert.ok(LAID.uPicK.value.x > 0.99);
  G.off(); assert.equal(LAID.uPicK.value.x, 0, 'nothing of it on foot'); const d = G.count; assert.equal(play(G, P, land, 200, eye(0), true, 2e4), 0, 'straight from above'); assert.equal(G.count, d); assert.equal(RARE.move, 10); G.drop(); assert.equal(LAID.uPic.value, LAID.none);
});
test('on the hills the plate stays plain: there the ground of the map is baked into pictures that are kept', async () => {
  const { hills } = await import('../src/height.js'), was = hills.on, land = groundOf(order, 'scene3d', (id) => LAYERS[id]), G = createGround(), { P } = canvas();
  try { hills.on = true; assert.equal(play(G, P, land, 60, eye(60), true, 0), 0); assert.equal(G.count, 0); assert.equal(LAID.uPicK.value.x, 0); } finally { hills.on = was; }
  play(G, P, land, 3, eye(60), true, 2000); assert.equal(G.count, 1, 'without hills it comes'); G.drop();
});
test('how far one sees', () => { assert.equal(farthest(eye(80), 3000, -2000), Infinity); const d = farthest(eye(0, 230), 3000, -2000); assert.ok(d > 140 && d < 160, `${d}`); });
test('roadway and sidewalk of the map come out as bright as those of the walk, by day, at golden hour, at night and in snow', () => {
  for (const e of [env, { night: 0, golden: 1 }, { night: 1, golden: 0 }]) for (const white of [0, 1]) { setGroundCover(white, 0); const [r, s] = groundTone(e), [k, R, p] = toneOf([r, s], 0, white), to = (l) => R * (l / k) ** p; assert.ok(Math.abs(to(r) - (white ? 0.067 : 0.108)) < 1e-4); if (s > r * 1.15) assert.ok(Math.abs(to(s) - (white ? 0.72 : 0.27)) < 0.09, `${JSON.stringify(e)} ${white}: ${to(s)}`); } setGroundCover(0, 0);
});
test('the plate beyond the streets reads that picture, only from above', () => { const f = readFileSync(new URL('../src/walk/far.js', import.meta.url), 'utf8'); assert.match(f, /vec4 laid\(vec2 p, vec4 c\)\{ if\(uPicK\.x<=0\.\) return c;/); assert.equal(f.split('c=laid(vWpos.xy,c);').length, 3); assert.match(readFileSync(new URL('../src/near/index.js', import.meta.url), 'utf8'), /else if \(!on && plain\) \{ ground\.off\(\);/); });
test('a slow computer does not paint the ground of the map more often than in one picture of ten', () => {
  const land = groundOf(order, 'scene3d', (id) => LAYERS[id]);
  for (const ms of [3000, 400, 16.7]) { const G = createGround(), { P } = canvas(); for (let i = 0; i < 40; i++) play(G, P, land, 1, eye(60), false, 1e4 + i * ms); assert.ok(G.count >= 1 && G.count <= 5, `${G.count} of 40 pictures of ${ms} ms`); G.drop(); }
});
