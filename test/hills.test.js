// The hills in the picture (src/walk/hills.js): the sum in the shader against hills.h, how the words before gl_Position are read, and that nothing at all changes while the hills are off.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), createElementNS: () => ({}) };
const { hills, STEP, MELT } = await import('../src/height.js'), { HILL, createHills, hill, onHills, whereOf, looking, seeing, liftAt } = await import('../src/walk/hills.js'), THREE = await import('three'), { PART, UNIT } = await import('../src/walk/climb/earth.js');
const root = new URL('../src/', import.meta.url), files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(new URL(`${e.name}/`, d)) : e.name.endsWith('.js') ? [new URL(e.name, d)] : []));
const dice = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

const stand = (L, x, y) => L.follow({ x, y, z: 0.15, grounded: true }, { position: new THREE.Vector3(x, y, 1.7), updateMatrixWorld() {} }, 0.016);
/** hillE() of the shader: what the walls add, out of the window round the player. */
function wallsInShader(px, py) {
  const o = HILL.uHo.value, w = HILL.uHw.value, F = Math.fround, n = w.w, t = HILL.uHl.value.image, far = w.z - Math.max(Math.abs(px - w.x), Math.abs(py - w.y)); if (far <= 0) return 0; const x = F(F(F(px) - F(o.x)) * F(o.z)) * PART, y = F(F(F(py) - F(o.y)) * F(o.z)) * PART, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, lo = f + g < 1, s = lo ? f : 1 - g, q = lo ? g : 1 - f, L = (a, b) => { assert.ok(a >= 0 && b >= 0); return ((b % n) * n + (a % n)) * 4; }, A = lo ? L(i, j) : L(i + 1, j + 1), B = L(i + 1, j), C = L(i, j + 1), v = (k) => t.data[A + k] + (t.data[B + k] - t.data[A + k]) * s + (t.data[C + k] - t.data[A + k]) * q;
  return (v(2) > 0 ? v(0) : v(1)) * UNIT * Math.min(1, far * 0.033);
}
/** hillAt() of the shader, line by line, on the same two textures. */
function inShader(px, py) {
  const n = HILL.uHn.value.image, f = HILL.uHf.value.image, o = HILL.uHo.value, g = HILL.uHg.value, e = HILL.uHe.value, F = Math.fround, N = n.width, mix = (a, b, t) => a + (b - a) * t;
  const T = (i, j) => { assert.ok(i >= 0 && j >= 0, 'the window is counted from its own corner'); return n.data[(j % N) * N + (i % N)]; }, m = Math.min(1, Math.max(0, (Math.hypot(F(px) - F(e.x), F(py) - F(e.y)) - MELT[0]) / (MELT[1] - MELT[0]))); let h = 0;
  if (m < 1) { const x = F(F(F(px) - F(o.x)) * F(o.z)), y = F(F(F(py) - F(o.y)) * F(o.z)), i = Math.floor(x), j = Math.floor(y); const b = T(i + 1, j), c = T(i, j + 1); if (x - i + y - j < 1) { const a = T(i, j); h = a + (b - a) * (x - i) + (c - a) * (y - j); } else { const d = T(i + 1, j + 1); h = d + (c - d) * (1 - x + i) + (b - d) * (1 - y + j); } }
  if (m > 0) { const c = (v) => Math.min(g.w - 1.0001, Math.max(0, v)), x = c(F(F(F(px) - F(g.x)) * F(g.z))), y = c(F(F(F(py) - F(g.y)) * F(g.z))), i = Math.floor(x), j = Math.floor(y), S = (a, b) => f.data[b * f.width + a]; h = mix(h, mix(mix(S(i, j), S(i + 1, j), x - i), mix(S(i, j + 1), S(i + 1, j + 1), x - i), y - j), m); }
  return h * STEP;
}

test('off: no text, no key and no number changes', () => {
  const was = hills.on; if (process.env.HILLS) hills.on = false; /* HILLS=1 has them on from the beginning: here the flat city is asked */ assert.equal(hills.on, false); const m = new THREE.MeshStandardMaterial(), k = m.customProgramCacheKey(), v = m.version; hill(m); assert.equal(m.customProgramCacheKey(), k); assert.equal(m.version, v); assert.ok(!Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')); seeing(true); assert.equal(THREE.Frustum.prototype.intersectsSphere.length, 1); seeing(false); assert.equal(liftAt(0, 0), 0); hills.on = was;
});

test('every program that brings a corner to the eye says where that corner stands', () => {
  let n = 0; for (const f of files(root)) { if (/walk\/hills\.js|gfx\/modes\.js/.test(f.pathname)) continue; const v = readFileSync(f, 'utf8'); for (const m of v.matchAll(/\/\*hill:(\w+)([^*]*)\*\/\s*gl_Position\s*=/g)) { if (m[1] === 'none') continue; let i = m.index + m[0].length, d = 0, j = i; for (; j < v.length && (d || v[j] !== ';'); j++) d += v[j] === '(' ? 1 : v[j] === ')' ? -1 : 0; const w = whereOf(v.slice(i, j), v.slice(Math.max(0, v.lastIndexOf('void main', m.index)), m.index)); assert.ok(w || m[2].trim() || /city\/water\.js|city\/photo\.js/.test(f.pathname), `${f.pathname.split('/src/')[1]}: ${v.slice(m.index, j).slice(0, 90)}`); n++; } }
  assert.ok(n > 40, `${n}`);
});

test('the line from a place to the eye gets its height back, nothing else does', () => {
  assert.equal(looking('vec3 V=normalize(uEyeW-vWpos);'), 'vec3 V=normalize((uEyeW-vWpos-vec3(0.,0.,vHill)));'); assert.equal(looking('float d=distance(uEyeW,vWpos);'), 'float d=length(uEyeW-vWpos-vec3(0.,0.,vHill));'); assert.equal(looking('length(uEyeW.xy-vWpos.xy)'), 'length(uEyeW.xy-vWpos.xy)');
  const s = { vertexShader: 'varying vec3 vWpos; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWpos=w.xyz; /*hill:drape*/gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 vWpos; void main(){ gl_FragColor=vec4(1.); }', uniforms: {} }; assert.ok(onHills(s)); assert.ok(!/varying float vHill/.test(s.vertexShader + s.fragmentShader), 'a number that nobody reads takes no place'); assert.match(s.vertexShader, /vHill=hillLift\(hillAt\(\(\(\(w\.xyz\)\)\.xy\)\)\)/);
  const w = { vertexShader: 'void main(){ /*hill:none*/gl_Position=vec4(position,1.); }', fragmentShader: '', uniforms: {} }; assert.equal(onHills(w), false);
});

test('the shader reads the same heights as hills.h: anywhere, over the edges of the squares, while one walks on', async () => {
  if (process.env.HILLS) hills.on = false; const land = createHills({ base: 'http://x/data/map/' }); assert.ok(!hills.on); hills.start({ on: true, base: 'http://x/data/map/' }); const L = createHills({ base: 'http://x/data/map/' }); void land; const r = dice(7);
  let worst = 0, n = 0, beside = 0, edge = 0; for (const [x, y] of [[4240, 14330], [1880, 8020], [-3580, -3560], [4700, 14900], [5600, 14330], [-900, 200], [2139, 9456]]) { // West 215th Street, Broadway at 125th Street, the Battery, on over an edge, far out
    L.look(x, y); await hills.around(x, y); stand(L, x, y); assert.ok(L.ready(x, y)); L.walls(x, y); for (let i = 0; i < 20000; i++) { const R = (x === 2139 ? 190 : 1500) * Math.sqrt(r()), a = r() * 6.2832, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, in_ = HILL.uHw.value.z - Math.max(Math.abs(px - x), Math.abs(py - y)), d = Math.abs(inShader(px, py) + wallsInShader(px, py) - (in_ > 31 ? hills.h(px, py) : in_ <= 0 ? hills.h(px, py) - (Math.hypot(px - x, py - y) < MELT[0] ? hills.earth(px, py) : 0) : NaN)); n++; if (in_ > 31 && Math.abs(hills.earth(px, py)) > 0.3) beside++; if (d > worst) { if (d > 0.012 && Math.abs(hills.earth(px + 0.004, py) - hills.earth(px - 0.004, py)) + Math.abs(hills.earth(px, py + 0.004) - hills.earth(px, py - 0.004)) > 0.05) { edge++; continue; } worst = d; } } }
  assert.ok(n === 140000 && worst < 0.012, `worst ${worst.toFixed(4)} m`); assert.ok(beside > 40 && edge < 6, `${beside} places beside a wall, ${edge} on the very edge of one`); console.log(`  ${n} places, worst difference ${(worst * 1000).toFixed(2)} mm`);
});

test('a bank steeper than any street is earth and grass, not flags; the flat city knows nothing of it', async () => {
  const { BODY, HEAD } = await import('../src/walk/ground/glsl.js'), { BARE, BANK, PAVED, SLOPE, WALLS } = await import('../src/walk/hills.js');
  for (const low of [false, true]) { const body = BODY(low); assert.equal(body.split(BARE).length, 2, 'the ground shader says it otherwise now: BARE in hills.js has to follow'); assert.ok(body.indexOf('kd=m.r') < body.indexOf(BARE) && /float nz\(vec2/.test(HEAD(low))); const s = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: `${body}\n#include <lights_physical_fragment>` }; assert.ok(onHills(s, 'drape')); assert.equal(body.split(PAVED).length, 2, 'PAVED in hills.js has to follow too'); assert.ok(s.fragmentShader.includes(SLOPE)); for (const [a, b] of WALLS) { assert.equal(body.split(a).length, 2, 'WALLS in hills.js has to follow'); assert.ok(s.fragmentShader.includes(b) && !s.fragmentShader.includes(a)); } assert.match(s.fragmentShader, /varying float vHill;/); for (const t of [BANK, SLOPE]) { let n = 0; for (const c of t) { n += c === '(' ? 1 : c === ')' ? -1 : 0; assert.ok(n >= 0); } assert.equal(n, 0, 'every bracket is closed: no card builds the ground otherwise'); } for (const w of ['m0', 'm1', 'm2', 'm3', 'mf']) assert.ok(new RegExp(`\\b${w}=`).test(body.slice(0, body.indexOf(BARE))), `${w} is known where BANK asks for it`); assert.ok(s.fragmentShader.includes(BANK) && !s.fragmentShader.includes(BARE + ',') && /varying vec2 vHillG/.test(s.fragmentShader)); }
});
test('what stands on a hill beside the flat picture is not thrown out of it', async () => {
  const x = 4240, y = 14330; await hills.around(x, y); const L = createHills({ base: 'http://x/data/map/' }); stand(L, x, y); const cam = new THREE.PerspectiveCamera(50, 1.8, 0.1, 5000); cam.up.set(0, 0, 1); cam.position.set(x, y, 1.7);
  let a = 0, b = 0, lost = 0; const F = new THREE.Frustum(), P = new THREE.Vector3(), Q = new THREE.Vector4(), r = dice(3), M = new THREE.Matrix4(); for (let k = 0; k < 4000; k++) { cam.lookAt(x + Math.cos(k), y + Math.sin(k), 1.7 + (r() - 0.5) * 0.6); cam.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const d = 20 + 700 * r(), g = r() * 6.28, sx = x + Math.cos(g) * d, sy = y + Math.sin(g) * d, s = new THREE.Sphere(new THREE.Vector3(sx, sy, 1), 1.5); P.set(sx, sy, 1 + liftAt(sx, sy)); Q.set(P.x, P.y, P.z, 1).applyMatrix4(M); const really = Q.w > 0 && Math.abs(Q.x) < Q.w && Math.abs(Q.y) < Q.w; const flat = F.intersectsSphere(s); seeing(true); const hilly = F.intersectsSphere(s); seeing(false); if (really) { a++; if (!hilly) lost++; if (!flat) b++; } }
  assert.equal(lost, 0); assert.ok(a > 300 && b > 0, `${a} seen, ${b} of them the flat test would have lost`);
});

test('a room behind a door is level, in the shader and for the feet, and the hill comes back when one leaves', async () => {
  const { createHills, HILL } = await import('../src/walk/hills.js'); const was = hills.on; hills.on = true; const L = createHills({ base: 'http://localhost/', on: true }), d = { ox: 100, oy: 50, tx: 0.6, ty: 0.8, lift: 12.5 };
  L.room(d, 6, 10); const at = (u, v) => [d.ox + d.tx * u - d.ty * v, d.oy + d.ty * u + d.tx * v]; for (const [u, v] of [[0.1, 0.1], [5.9, 9.9], [3, 5]]) assert.equal(hills.h(...at(u, v)), 12.5); for (const [u, v] of [[3, -0.3], [3, 10.4], [-0.4, 5], [6.4, 5]]) assert.notEqual(hills.h(...at(u, v)), 12.5); assert.deepEqual(hills.grade(...at(3, 5)), [0, 0]); assert.equal(HILL.uHr.value[1].z, 1);
  L.room(null); assert.equal(hills.room, null); assert.equal(HILL.uHr.value[1].z, 0); assert.notEqual(hills.h(...at(3, 5)), 12.5); hills.on = was;
});
test('the ground under the player is asked for again when others have pushed it out', async () => {
  const x = 4636, y = 13494, L = createHills({ base: 'http://x/data/map/' }); L.look(x, y); await hills.around(x, y); L.look(x, y); assert.ok(L.ready(x, y)); // the map, the great bridges and the relief ask for squares of the whole city, and only so many are kept
  for (let i = 0; i < 14; i++) await hills.around(-9000 + 2800 * (i % 5), -16000 + 2800 * Math.floor(i / 5)); assert.ok(!hills.settled(x, y, 120), 'they are gone: this test asks for enough'); let k = 0; for (; k < 240 && !L.ready(x, y); k++) { L.look(x, y); await new Promise((r) => setTimeout(r, 5)); } assert.ok(L.ready(x, y), 'no street comes any more'); console.log(`  back after ${k} pictures`);
});
test('on the stairs of the subway the lens stays under the edge of the sidewalk, on the open street it stays over the slope', async () => {
  const { flight, world, foot } = await import('../src/walk/ground/pits.js'), was = hills.on, x = 4240, y = 14330; hills.on = true; await hills.around(x, y).catch(() => {}); const L = createHills({ base: 'http://x/data/map/', on: true }), f = flight([x, y, 0.4, 0, 'A07', 3.9, 1.62]), q = [0, 0], follow = (u, z, lens, under, well) => { world(f, u, 0, q); const me = { x: q[0], y: q[1], z, grounded: true }; world(f, lens, 0.2, q); const zc = hills.h(q[0], q[1]) - hills.h(me.x, me.y) - under, cam = { position: new THREE.Vector3(q[0], q[1], zc), updateMatrixWorld() {} }; if (well && lens > 1.8) cam.position.z = min(zc, -0.6); const z0 = cam.position.z; L.follow(me, cam, 10, { well }); return cam.position.z - z0; }, { min } = Math;
  assert.equal(follow(-0.3, -0.75, 2.1, 0.6, f), 0, 'under the edge'); assert.equal(follow(-0.9, -0.3, 1.2, 0.1, f), 0, 'in the opening'); assert.ok(follow(-0.3, -0.75, -3.5, 0.2, f) > 0.5, 'before the first step it is over the sidewalk'); assert.ok(follow(-4, 0.15, 2.1, 0.6, null) > 0.9, 'without a stair it comes up'); assert.ok(foot(f) > f.end - 9); hills.on = was;
});
