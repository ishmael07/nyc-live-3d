// Nothing long in a single picture: what used to be built in one go is built in pieces, begun before it is needed, and comes out the same.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
/** Runs a generator to its end: [what it gives back, how many pieces it was cut into]. */
const drain = (w) => { let n = 0; for (;;) { const r = w.next(); n++; if (r.done) return [r.value, n]; } };

test('the undersides of loose things are closed one model at a time, before anybody has touched one', async () => {
  const { unpack } = await import('../src/walk/assets/format.js'), { geometryOf } = await import('../src/walk/assets/index.js'), { closed, closing } = await import('../src/walk/phys/draw.js');
  const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.high.mdl', import.meta.url))), g = m.lods.map(geometryOf)[0], a = closed(g), [b, n] = drain(closing(g));
  assert.ok(n > 40, `only ${n} pieces`); assert.deepEqual(b.at, a.at); assert.deepEqual(b.index, a.index);
});

test('a famous building comes out of the worker exactly as the page would build it, with its drawings and surfaces', async () => {
  globalThis.OffscreenCanvas ??= class { constructor(w, h) { this.width = w; this.height = h; } getContext() { const w = this.width, h = this.height; return new Proxy({}, { get: (t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(w * h * 4).fill(7) }) : k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) }); } };
  const K = await import('../src/walk/icons/kit.js'), { build } = await import('../src/walk/icons/worker.js'), { FILES } = await import('../src/walk/icons/files.js');
  for (const [file, key] of [['downtown', 'woolworth'], ['timessquare', 'duffy'], ['midtown', 'esb']]) {
    const e = (await FILES[file]()).MODELS.find((q) => q.key === key) || (await FILES[file]()).MODELS[0]; for (const near of [true, false]) {
      const had = K.pages.state(), [o, move] = await build({ file, bin: e.bin, near, low: false, sheet: had }), M = new K.Mason({ near }); assert.equal(o.had, had.cells.length); assert.ok(o.sheet.cells.every((c) => c.pix.data.length === c.w * c.h * 4 && !c.draw)); structuredClone(o); assert.equal(new Set(move).size, move.length);
      e.build(M); const g = M.done(), A = g.attributes; assert.deepEqual(o.pos, A.position.array); assert.deepEqual(o.aS, A.aS.array); assert.deepEqual(o.uv, A.uv.array); assert.deepEqual(o.idx, g.index.array); assert.equal(!!o.walls, near);
    } }
  // other numbers for the same surfaces: packed and unpacked again
  const s = Uint8Array.from([5, 255, 9, 254, 200, 128, 3, 21]), was = [K.sidOf(s, 0), K.sidOf(s, 4)]; K.renumber(s, new Map([[was[0], 777], [was[1], 3]])); assert.deepEqual([K.sidOf(s, 0), K.sidOf(s, 4)], [777, 3]); assert.deepEqual([s[2], s[3] >> 1, s[1] >> 1, s[7] >> 1], [9, 127, 127, 10]);
  // whoever has drawn something meanwhile gets the model once more
  const n = K.pages.size; assert.equal(K.pages.add({ cells: [], sky: [], foot: [0, 0] }, n - 1), false); assert.equal(K.pages.size, n);
});

test('the famous buildings are built by the worker, the nearest first, one at a time and before one stands in front of them', async () => {
  const { createIcons } = await import('../src/walk/icons/index.js'), { build } = await import('../src/walk/icons/worker.js'), log = []; let open = 0, most = 0; class ImageDataStub {} globalThis.ImageData ??= ImageDataStub;
  const crew = () => { const w = { onmessage: null, terminate() {}, postMessage(m) { most = Math.max(most, ++open); log.push([m.bin, m.near]); build(m).then(([o]) => { open--; w.onmessage({ data: { id: m.id, ...o } }); }); } }; return w; };
  const I = createIcons({ quality: 'high', crew }), wait = (ms) => new Promise((r) => setTimeout(r, ms)), list = (await import('../src/city/icons.json')).default.list, hall = list.find((e) => /City Hall/.test(e.name)), [x, y] = hall.at;
  for (let i = 0; i < 400 && !(I.known(x - 40, y, 60) && log.length > 4); i++) { I.update(x - 200, y); await wait(15); }
  assert.equal(most, 1); assert.ok(log.some(([b, near]) => b === hall.bin && near), 'the near model is asked for from 200 m on'); assert.ok(I.on.some((e) => e.bin === hall.bin)); I.dispose();
});

test('the slab of the elevated lines is cut into squares a little at a time, long before one stands under it, and into the same squares', async () => {
  const { createStructure, lines } = await import('../src/live/structure.js'), { Network } = await import('../src/live/network.js'), { readFileSync } = await import('node:fs'), J = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url)));
  const make = () => createStructure({ data: J('structure'), net: new Network(J('subway')), env: { night: 0 } }), small = (st) => st.group.children.filter((m) => m.geometry?.index?.array.length === 11900 * 3).map((m) => [m.geometry.index.count, m.geometry.index.array, m.geometry.attributes.position.array]);
  const a = make(), L = lines.now, s = L.stations.find((q) => q.el); let n = 1; while (!L.early(0)) n++; assert.ok(n > 40, `${n} pieces`); assert.ok(L.early(0)); L.gone(new Set([`${Math.floor(s.x / L.CELL)},${Math.floor(s.y / L.CELL)}`]), [s], s.x, s.y);
  const b = make(); lines.now.gone(new Set([`${Math.floor(s.x / L.CELL)},${Math.floor(s.y / L.CELL)}`]), [lines.now.stations.find((q) => q.key === s.key)], s.x, s.y); assert.equal(small(a).length, 3); assert.ok(small(a)[0][0] > 100); assert.deepEqual(small(a), small(b)); lines.now = null;
});

test('the letters of a sign are measured only where there are any, with the same result', async () => {
  const { field } = await import('../src/walk/city/shopsigns.js'), w = 128, h = 64, GAP = 9; for (const [cx, r] of [[64, 14], [6, 5], [120, 20], [0, 0]]) {
    const a = new Uint8ClampedArray(w * h * 4); if (r) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[(y * w + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, 3.5 - Math.abs(Math.hypot(x - cx, y - 32) - r))); const o = field(a, w, h, new Uint8Array(w * h).fill(3));
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { let out = 1e12, ins = 1e12; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = a[(j * w + i) * 4 + 3] / 255, d = (i - x) ** 2 + (j - y) ** 2; out = Math.min(out, d + (v >= 1 ? 0 : v <= 0 ? 1e12 : Math.max(0, 0.5 - v) ** 2)); ins = Math.min(ins, d + (v <= 0 ? 0 : v >= 1 ? 1e12 : Math.max(0, v - 0.5) ** 2)); } const want = r ? Math.max(0, Math.min(255, Math.round(127.5 + ((Math.sqrt(ins) - Math.sqrt(out)) / GAP) * 127.5))) : 0; assert.equal(o[y * w + x], want, `${x},${y}`); }
  }
});

test('shadows, showers and mirrored cars do without their program until it is there: no picture waits for it', async () => {
  const { createWarm } = await import('../src/walk/gfx/warm.js'), asked = []; let ready = false; const P = new Map(), r = { extensions: { has: () => true }, outputColorSpace: 'srgb', toneMapping: 4, target: 'mine', getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; }, properties: { get: (m) => P.get(m) || P.set(m, {}).get(m) },
    compile(things, cam, scene) { things.traverse((o) => { asked.push([o.material, scene, this.outputColorSpace, this.target]); P.get(o.material)?.x; this.properties.get(o.material).currentProgram = { isReady: () => ready }; }); } };
  const W = createWarm({ now: () => 0 }), sun = {}, air = {}, depth = { n: 'depth' }, rain = { n: 'rain' }, car = { material: { n: 'paint' }, layers: { mask: 1 }, userData: {} }, drops = { material: rain, layers: { mask: 1 }, userData: {} };
  assert.ok(W.extra(car, depth, sun), 'a card that cannot build beside the page draws as ever'); W.begin(r); assert.ok(!W.extra(car, depth, sun)); assert.ok(!W.extra(drops, rain, air, false)); W.hold(r, 'street', {}); assert.deepEqual(asked, [[depth, sun, 'srgb', 'mine'], [rain, air, 'srgb', null]]); assert.equal(r.outputColorSpace, 'srgb'); assert.equal(r.toneMapping, 4); assert.ok(!W.extra(car, depth, sun)); assert.ok(!W.news);
  ready = true; W.hold(r, 'street', {}); assert.ok(W.news && W.extra(car, depth, sun) && W.extra(drops, rain, air, false)); assert.equal(asked.length, 2, 'each is asked for once');
});

test('whether the programs could be built is asked a few at a time', async () => {
  const { createWarm } = await import('../src/walk/gfx/warm.js'); let clock = 0, n = 0; const programs = Array.from({ length: 20 }, (_, i) => ({ name: `p${i}`, program: i, isReady: () => true })), r = { info: { programs }, getContext: () => ({ LINK_STATUS: 1, getProgramParameter: (p) => { n++; clock += 0.7; return p !== 13; }, isContextLost: () => false }) };
  const W = createWarm({ now: () => clock }); let turns = 0, bad = null; do { const was = n; bad = W.broken(r); assert.ok(n - was < 5); turns++; } while (W.due); assert.ok(turns > 4); assert.equal(n, 20); assert.deepEqual(bad, [], 'one look is no proof'); assert.deepEqual(W.broken(r), ['p13']);
});

test('the net of highways and tunnels is put together in short pieces, with the same result', async () => {
  const { readFileSync } = await import('node:fs'), { gunzipSync } = await import('node:zlib'), { parse, whole, link, createNet } = await import('../src/walk/levels/net.js'), { decks } = await import('../src/city/spans.js'), { central } = await import('../src/walk/levels/central.js'), f = readFileSync(new URL('../public/data/walk/levels.bin', import.meta.url)), raw = f[0] === 31 ? gunzipSync(f) : f;
  const build = async (pause) => { const E = whole(await parse(Uint8Array.from(raw).buffer, pause), decks(), central()); const n0 = n; await link(E, pause); const n1 = n; const N = await createNet(E, pause); return [E, N, n1 - n0]; }; let n = 0;
  const [a, A] = await build(null), [b, B, most] = await build(async () => { n++; }); assert.ok(most > 100, `${most} pieces for the joints`); assert.equal(a.length, b.length); const ends = (l) => (l || []).map(([e, k]) => [e.i, k]);
  for (let i = 0; i < a.length; i++) { assert.deepEqual(ends(a[i].next), ends(b[i].next)); assert.deepEqual(ends(a[i].prev), ends(b[i].prev)); assert.deepEqual(a[i].far, b[i].far); assert.deepEqual(a[i].f, b[i].f); if (i % 40 === 0 && a[i].x.length) { const p = [a[i].x[0], a[i].y[0], a[i].z[0]], q = A.at(...p), z = q && { ...q, e: q.e.i }, w = B.at(...p); assert.deepEqual(z, w && { ...w, e: w.e.i }); } }
});

test('a large picture goes to the graphics card in strips, every byte once, and whole when nobody walks', async () => {
  const THREE = await import('three'), { createPour, strips, sizeOf } = await import('../src/walk/assets/pour.js'); let clock = 5000; const timers = [], P = createPour({ now: () => clock, later: (f) => timers.push(f), calm: 1.6e6, rush: 1.6e6 });
  const make = (w, h, deep = 0) => { const mips = []; for (let a = w, b = h; ; a = Math.max(1, a >> 1), b = Math.max(1, b >> 1)) { const n = Math.ceil(a / 4) * Math.ceil(b / 4) * 16 * (deep || 1); mips.push({ data: Uint8Array.from({ length: n }, (_, i) => (i * 31 + a) & 255), width: a, height: b }); if (a === 1 && b === 1) break; } return deep ? new THREE.CompressedArrayTexture(mips, w, h, deep, THREE.RGBA_BPTC_Format) : new THREE.CompressedTexture(mips, w, h, THREE.RGBA_BPTC_Format); };
  const card = new Map(); let whole = 0, sent = 0, on = null; const put = (i, l, y, h, d) => { const c = card.get(on), m = on.mipmaps[i], row = Math.ceil(m.width / 4) * 16, rows = Math.ceil(m.height / 4), at = (l * rows + y / 4) * row; assert.equal(y % 4, 0); assert.ok(y + h === m.height || h % 4 === 0); for (let k = 0; k < d.length; k++) { assert.equal(c[i][at + k], undefined); c[i][at + k] = d[k]; } sent += d.length; };
  const gl = { TEXTURE_2D: 1, TEXTURE_2D_ARRAY: 2, TEXTURE0: 0, isContextLost: () => false, compressedTexSubImage2D: (_, i, x, y, w, h, f, d) => put(i, 0, y, h, d), compressedTexSubImage3D: (_, i, x, y, l, w, h, n, f, d) => put(i, l, y, h, d) }, r = { getContext: () => gl, extensions: { has: () => true, get: () => ({ COMPRESSED_RGBA_BPTC_UNORM_EXT: 7 }) }, properties: { get: (t) => ({ __webglTexture: t }) }, state: { bindTexture: (k, t) => { on = t; }, unbindTexture() { on = null; } }, initTexture(t) { assert.equal(t.source.dataReady, false, 'only room is made'); card.set(t, t.mipmaps.map((m) => [])); t.onUpdate?.(t); whole++; } };
  const a = make(2048, 2048), b = make(1024, 512, 6); let told = 0; a.onUpdate = () => told++; assert.equal(await P.add(a), false, 'nobody walks'); P.step(r); assert.equal(await P.add(make(256, 256)), false, 'a small one is not worth it'); const all = Promise.all([P.add(a), P.add(b)]); let pictures = 0;
  while (P.waiting) { sent = 0; clock += 16; P.step(r); pictures++; assert.ok(sent <= 1.6e6 + 0.75e6, `${sent}`); assert.ok(pictures < 50); } assert.deepEqual(await all, [true, true]); assert.ok(pictures >= 4); assert.equal(told, 0); assert.equal(whole, 2);
  for (const t of [a, b]) t.mipmaps.forEach((m, i) => assert.deepEqual(Uint8Array.from(card.get(t)[i]), m.data)); assert.ok(strips(b).length >= 6 * b.mipmaps.length); assert.ok(sizeOf(b) > 1e6);
  const c = make(2048, 2048), v = c.version, p = P.add(c); clock += 16; P.step(r); clock += 2000; timers.shift()(); assert.equal(await p, false, 'the walk ended meanwhile'); assert.ok(c.source.dataReady && c.version > v + 1);
});

test('the box and the ball round a model come from the worker, the same as three.js would find', async () => {
  const fs = await import('node:fs'), { unpack, measure } = await import('../src/walk/assets/format.js'), { geometryOf } = await import('../src/walk/assets/index.js');
  for (const f of ['cars/crown', 'cars/mini', 'things/things.high']) { const read = () => unpack(fs.readFileSync(new URL(`../public/data/walk/${f}.mdl`, import.meta.url))), a = read(), b = measure(read()); a.lods.forEach((l, i) => { const p = geometryOf(l), q = geometryOf(b.lods[i]); assert.ok(b.lods[i].ball); for (const k of ['x', 'y', 'z']) { assert.ok(Math.abs(p.boundingBox.min[k] - q.boundingBox.min[k]) < 1e-5 && Math.abs(p.boundingBox.max[k] - q.boundingBox.max[k]) < 1e-5); assert.ok(Math.abs(p.boundingSphere.center[k] - q.boundingSphere.center[k]) < 1e-5); } assert.ok(Math.abs(p.boundingSphere.radius - q.boundingSphere.radius) < 1e-5); }); }
});

test('forty houses on both sides of the edge of the mask: only their squares go to the card, not the whole picture', async () => {
  const { CUT, initCut, setCut, flushCut } = await import('../src/walk/gfx/cut.js'), N = 2048; initCut({ cell: 1 }); const card = new Uint8Array(N * N), store = {}; let sent = 0, calls = 0; const gl = new Proxy({ pixelStorei: (k, v) => { store[k] = v; }, texSubImage2D: (t, l, x, y, w, h, f, y2, d) => { calls++; sent += w * h; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) card[(y + j) * N + x + i] = d[(store.UNPACK_SKIP_ROWS + j) * store.UNPACK_ROW_LENGTH + store.UNPACK_SKIP_PIXELS + i]; } }, { get: (o, k) => o[k] ?? (/^[A-Z]/.test(k) ? k : () => {}) });
  const r = { getContext: () => gl, properties: { get: () => ({ __webglTexture: 1 }) }, resetState() {}, initTexture(t) { card.set(t.image.data); } }; flushCut(r); sent = 0;
  for (let i = 0; i < 40; i++) { const x = -150 + (i % 8) * 40, y = -90 + Math.floor(i / 8) * 40; setCut(`h${i}`, [[Float32Array.from([x, y, x + 30, y, x + 30, y + 30, x, y + 30])]]); }
  assert.notDeepEqual(card, CUT.uCut.value.image.data); flushCut(r); assert.ok(Buffer.from(card).equals(Buffer.from(CUT.uCut.value.image.data)), 'the card has what the page has'); assert.ok(sent < 0.35e6 && calls < 60, `${sent} bytes in ${calls} pieces`); for (let i = 0; i < 40; i++) setCut(`h${i}`, null); flushCut(r);
});

test('the light of a wall of screens is painted a few rows at a time, into the same picture', async () => {
  const { createLamps } = await import('../src/walk/lamps.js'), { NIGHT } = await import('../src/walk/gfx/lamplight.js'), real = performance.now; const paint = (step) => { let t = 1000, asked = 0, most = 0; const L = createLamps({ low: false }); L.add('w', [[-20, 0, 90, 3, 2, 1, 1, 0, 30], [30, 10, 46, 1, 3, 1, -1, 0, 12], [5, 5, 20, 4, 3.8, 3, 0, 0, 0, 8.9, 1, 0]]); performance.now = () => { asked++; return (t += step); }; let n = 0; try { while (n < 4000 && !(NIGHT.uLampM.value.version > 1)) { asked = 0; L.update(0, 0, 1); most = Math.max(most, asked); t += 16; n++; } } finally { performance.now = real; } const d = NIGHT.uLampM.value.image.data.slice(); return { d, n, most }; };
  const a = paint(0), b = paint(5); assert.equal(a.n, 1); assert.ok(b.n > 10 && b.n < 4000, `${b.n} pictures`); assert.ok(a.d.some((v) => v)); assert.deepEqual(a.d, b.d);
  const L = createLamps({ low: true }), v = NIGHT.uLampM.value.version; L.add('d', [[5, 5, 20, 4, 3.8, 3, 0, 0, 0, 8.9, 1, 0]]); for (let i = 0; i < 40; i++) L.update(i * 9, 0, 0); assert.equal(NIGHT.uLampM.value.version, v, 'by day nothing is painted'); for (let i = 0; i < 40; i++) L.update(400, 0, 0.05); assert.ok(NIGHT.uLampM.value.version > v, 'and with the first lamp it is'); L.dispose();
});

test('of the table of all street things only what is new goes to the card, and three.js sends it the way it is noted down', async () => {
  const THREE = await import('three'), { Pool } = await import('../src/walk/things/batch.js'), three = (await import('node:fs')).readFileSync(new URL('../node_modules/three/build/three.module.js', import.meta.url), 'utf8'); assert.match(three, /function updateTexture\( texture, image, glFormat, glType \)[\s\S]{0,400}updateRanges\.length === 0/, 'three knows pieces of a table'); assert.match(three, /const componentStride = 4;/); assert.ok(new THREE.DataTexture().updateRanges);
  const P = new Pool(1024), card = new Map(); let sent = 0; const upload = () => { for (const t of [P.mats, P.more]) { const { data, width: w } = t.image; if (card.get(t)?.v === t.version) continue; let c = card.get(t); if (!c) card.set(t, (c = { d: new Float32Array(data.length).fill(NaN) })); const R = t.updateRanges; if (!R.length) { c.d.set(data); sent += data.byteLength; } for (const { start, count } of R) { assert.equal(Math.floor(start / 4 / w), Math.floor((start + count - 1) / 4 / w), 'a piece stays in its row'); c.d.set(data.subarray(start, start + count), start); sent += count * 4; } c.v = t.version; t.clearUpdateRanges(); t.onUpdate?.(t); } }, same = () => [P.mats, P.more].every((t) => Buffer.from(card.get(t).d.buffer).equals(Buffer.from(t.image.data.buffer)));
  const block = (n, s) => P.add(null, Array.from({ length: n }, (_, i) => ({ x: s + i, y: i * 2, h: i, seed: s }))); const a = block(300, 1), b = block(90, 500); upload(); assert.ok(same()); const all = sent; sent = 0; P.drop(b); const c = block(60, 900); upload(); assert.ok(same()); assert.ok(sent <= 60 * 96 && sent < all / 8, `${sent} of ${all} bytes`); assert.equal(c.ids.length, 60);
  P.tone(3, 1, 0, 0, 2); upload(); assert.ok(same()); const old = P.mats; for (let i = 0; i < 9; i++) block(100, i * 1000); assert.notEqual(P.mats, old); upload(); assert.ok(same(), 'a larger table goes up whole'); P.drop(a); for (let i = 0; i < 700; i++) P.tone((i * 37) % 700, 0, 1, 0, 1); block(300, 7); upload(); assert.ok(same(), 'a great many pieces: whole again');
});

test('the picture of the lawn keeps what it knows when one walks on, and has the same numbers as one made afresh', async () => {
  const THREE = await import('three'), { createGrass } = await import('../src/walk/grass.js'), sq = {}; let asked = 0, wall = false; const S = { G: { uTurf: { value: new THREE.Vector4() } }, version: 0, loading: 0, H: 1.2, get: (x) => (sq[Math.floor(x / 120)] ||= { ox: 1 }), turf: (x, y) => { asked++; return Math.sin(x * 0.3) + Math.cos(y * 0.2); }, kerb: (x, y) => Math.sin((x + y) * 0.1) * 3, blocked: (x) => wall && x > 20 }, make = () => createGrass({ low: true, bare: { value: 0 }, streets: S }), at = (x, y) => ({ player: { x, y, z: 0 }, env: null }), of = (G) => { const u = G.mesh.material.uniforms; return [u.uAt.value.x, u.uAt.value.y, ...u.uMask.value.image.data]; };
  const G = make(); G.update(at(0, 0)); assert.equal(asked, 4096); let most = 0; for (let i = 1; i < 200; i++) { asked = 0; G.update(at(i * 0.23, i * 0.11)); most = Math.max(most, asked); } assert.ok(most < 1500, `${most} places asked for in a picture`);
  wall = true; sq[0] = { ox: 2 }; for (let i = 0; i < 80; i++) G.update(at(46, 22)); const F = make(); F.update(at(...of(G).slice(0, 2))); assert.deepEqual(of(G), of(F));
});

test('whether one can still walk away from here is worked out over some pictures, with the same answer as at once', async () => {
  const { createOpen } = await import('../src/walk/nav/open.js'), { H, GN } = await import('../src/walk/build.js'), n1 = GN + 1, sdf = new Int16Array(n1 * n1); for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) sdf[j * n1 + i] = Math.max(-60, Math.min(90, (Math.abs(j * H - 60) - 6) * 10)); const b = { ox: 0, oy: 0, sdf, walls: [], posts: [] }, S = { around: (x, y, r, o) => { o.length = 0; o.push(b); return o; }, collide() {}, known: () => true }, O = createOpen({ streets: S }), me = { x: 60, y: 70 };
  const ask = (ms = 0) => { const f = O.look(me); let n = 0, r; do { r = f(ms); n++; me.x += 0.01; } while (r === undefined); return [r, n]; }; let [r, n] = ask(); assert.equal(r, true); assert.ok(n > 5, `${n} pictures`); assert.deepEqual(O.find(me.x, me.y, { how: 'walk', stay: true }), [me.x, me.y]);
  const [x, y] = [me.x, me.y]; b.walls = [x - 2, y - 2, x + 2, y - 2, x + 2, y - 2, x + 2, y + 2, x + 2, y + 2, x - 2, y + 2, x - 2, y + 2, x - 2, y - 2]; assert.equal(ask()[0], false, 'walls all round'); const p = O.find(me.x, me.y, { how: 'walk', stay: true }); assert.ok(Math.hypot(p[0] - x, p[1] - y) > 1.9, 'and he is let out');
  b.walls = []; const f = O.look(me); f(0); O.find(1, 1); assert.equal(f(0), false, 'another question came between');
});

test('the picture of the shores is unpacked beside the page, byte for byte as the page did it', async () => {
  const { shorePictures } = await import('../src/walk/shorebits.js'), pic = (n) => ({ n, at: (k) => Uint8ClampedArray.from({ length: k * k * 4 }, (_, i) => (i * 7) % 251) }), o = shorePictures(pic(8), pic(4)), d = pic(8).at(8), g = pic(4).at(4); assert.equal(o.n, 8); assert.equal(o.gn, 4); assert.equal(o.water.length, 64); assert.equal(o.green.length, 32); assert.equal(o.coarse.length, 512 * 512); for (let i = 0; i < 64; i++) assert.equal(o.water[i], d[i * 4]); for (let i = 0; i < 16; i++) { assert.equal(o.green[i * 2], g[i * 4]); assert.equal(o.green[i * 2 + 1], g[i * 4 + 1]); }
  const text = ['far', 'water'].map((f) => fs.readFileSync(new URL(`../src/walk/${f}.js`, import.meta.url), 'utf8')); for (const t of text) assert.ok(!/TextureLoader|water\.png/.test(t));
});

test('a great bridge is finished in short pieces while somebody comes near, and is the same as at one go', async () => {
  const { model } = await import('../src/walk/icons/bridges.js'), { slice, slicing } = await import('../src/walk/icons/slice.js'), { flooding, bakeFlood } = await import('../src/walk/icons/flood.js'), run = (g) => { let n = 0, r; while (!(r = g.next()).done) n++; return [r.value, n]; };
  const m = model('brooklyn'), [pos, idx] = m.deck.solid, at = [3, 4, 0.2], [a, n] = run(slicing(pos, idx, at)), b = slice(pos, idx, at); assert.ok(n > 10, `${n} pieces`); assert.deepEqual(a.body.seg, b.body.seg); assert.deepEqual(a.view.seg, b.view.seg);
  const g = m.tower, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, yes = () => true, [f, k] = run(flooding(P, N, I, yes, yes)); assert.ok(k > 16, `${k} pieces`); assert.deepEqual(f, bakeFlood(P, N, I, yes, yes));
  const text = fs.readFileSync(new URL('../src/walk/icons/bridges.js', import.meta.url), 'utf8'); assert.ok(!/\bslice\(bridgeDown/.test(text)); assert.equal(text.match(/M\.done\(\)/g).length, 1, 'only model() finishes at one go');
});

test('the stairs of a subway station come in three pictures: sign, advertisement, steps; who turns away leaves nothing behind', async () => {
  const doc = globalThis.document, any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'measureText' ? () => ({ width: 10 }) : any), apply: () => any, set: () => true }); globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
  try {
    const { createStairs } = await import('../src/walk/stairs.js'), { flight } = await import('../src/walk/ground/pits.js'), f = flight([10, 0, 0, 0, 'A', 5, 1.6]); assert.ok(f);
    const S = createStairs({ list: [{ ...f, ad: 1 }], net: { stops: { A: { n: 'Here', r: [] } }, route: () => ({ n: 'A', c: '#000' }) }, data: { look: {}, ids: ['A'] }, ads: () => ({ width: 8, height: 8, addEventListener() {} }) }); const n = []; for (let i = 0; i < 4; i++) { S.update(0, 0); n.push(S.group.children.length); } assert.deepEqual(n, [0, 0, 1, 1]);
    S.reset(); S.update(0, 0); S.reset(); assert.equal(S.group.children.length, 0);
  } finally { globalThis.document = doc; }
});

test('the stone of a fountain is laid in one picture and finished in the next ones, and stands there whole', async () => {
  const { createFountains } = await import('../src/walk/fountains.js'), S = createFountains({}), e = S.list.find((q) => q.f.name === 'Lincoln Center'), eye = { x: 0, y: 0, z: 0 }; let n = 0; const go = () => S.update(0.5, e.f.at[0] + 30, e.f.at[1], eye, 180, 0, 0, [1, 0], 0);
  while (!e.last && n++ < 2000) go(); assert.ok(e.last, 'laid'); assert.equal(e.mesh, null); while (e.kind !== 0 && n++ < 4000) go(); assert.ok(e.mesh && !e.last); assert.ok(e.mesh.geometry.index.count > 1000);
});
