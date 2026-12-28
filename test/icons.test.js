// The famous buildings: does every model fit its place, its height and the triangle budget? Vite reads .json as a module, plain node needs a small hook for that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } });
const { Mason, sunHead, grow, rect } = await import('../src/walk/icons/kit.js');
const { modelled, fence } = await import('../src/walk/icons/index.js');
const table = JSON.parse(readFileSync(new URL('../src/city/icons.json', import.meta.url), 'utf8')).list;
const FILES = {}; for (const f of ['midtown', 'downtown', 'village', 'museums', 'timessquare', 'liberty', 'rock', 'plaza', 'barclays', 'ballparks', 'viaduct']) FILES[f] = (await import(`../src/walk/icons/${f}.js`)).MODELS;
const all = Object.values(FILES).flat(), built = new Map(), report = process.env.ICONS_REPORT;
const { year } = await import('../src/year.js'); year.jump({ season: 356 }); // the 22nd of December, on whatever day the tests run: some models change with the year
for (const m of all) { const o = {}; for (const near of [true, false]) { const t = performance.now(), M = new Mason({ near }); m.build(M); const g = M.done(); o[near ? 'near' : 'far'] = { g, tris: g.index.count / 3, ms: performance.now() - t }; } built.set(m.key, o); }
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const away = (r, x, y) => { let d = 1e9, at = null; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], ay = r[j + 1], bx = r[i] - ax, by = r[i + 1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); const l = Math.hypot(x - ax - bx * t, y - ay - by * t); if (l < d) { d = l; at = [ax + bx * t, ay + by * t]; } } return at; };
/** How far the farthest vertex stands outside the building's plan and its declared yard, in metres, and where in its own frame. */
function over(m, g) { const p = g.attributes.position.array, [ox, oy, a] = m.at, c = Math.cos(a), s = Math.sin(a), R = m.rings.map((q) => q[0]), seen = new Set(); let w = [0]; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], k = `${Math.round(x * 5)},${Math.round(y * 5)}`; if (seen.has(k)) continue; seen.add(k); if (m.yard?.some(([x0, y0, x1, y1]) => x > x0 - 0.01 && x < x1 + 0.01 && y > y0 - 0.01 && y < y1 + 0.01)) continue; const X = ox + x * c - y * s, Y = oy + x * s + y * c; if (R.some((r) => inside(r, X, Y))) continue; const d = Math.min(...R.map((r) => { const q = away(r, X, Y), u = X - q[0], v = Y - q[1]; return Math.max(Math.abs(u * c + v * s), Math.abs(v * c - u * s)); })); // measured along the building's own axes: a cornice of 3 m may reach 3 m on both sides of a corner
    if (d > w[0]) w = [d, x, y, p[i + 2]].map((v) => +v.toFixed(1)); } return w; }

test('icons.json: numbers are unique, every entry drawn as a model has one', () => {
  assert.equal(new Set(table.map((e) => e.bin)).size, table.length); assert.equal(new Set(all.map((m) => m.bin)).size, all.length);
  for (const e of table) { assert.ok(['old', 'model', 'part'].includes(e.mode), e.name); if (e.mode === 'part') assert.ok(table.some((q) => q.bin === e.of && q.mode !== 'part'), `${e.name}: belongs to nothing`); }
  for (const e of modelled(table)) { const m = FILES[e.file]?.find((q) => q.bin === e.bin); assert.ok(m, `${e.name}: no model in ${e.file}`); assert.ok(Math.hypot(e.at[0] - m.at[0], e.at[1] - m.at[1]) < 150, `${e.name}: 'at' is ${e.at}, model stands at ${m.at}`); }
});
test('triangles: 25,000 near and 2,000 far', () => { if (report) for (const m of all) { const b = built.get(m.key); console.log(m.key.padEnd(12), b.near.tris, `${b.near.ms.toFixed(0)} ms`, b.far.tris, `${b.far.ms.toFixed(0)} ms`, 'over', over(m, b.near.g).join(' '), 'top', b.near.g.boundingBox.max.z.toFixed(1), m.top); }
  for (const m of all) { const b = built.get(m.key); assert.ok(b.near.tris <= 25000, `${m.key} near ${b.near.tris}`); assert.ok(b.far.tris <= 2000, `${m.key} far ${b.far.tris}`); } });
test('on no day of the year is a model too large or too high', () => { // the Plaza was, from May to September, as soon as the water ran in its fountain
  const L = all.filter((m) => 'when' in m), seen = new Map(L.map((m) => [m.key, new Set()])); assert.ok(L.length >= 2); try { for (let day = 1; day < 366; day += 7) { year.jump({ season: day }); for (const m of L) { if (seen.get(m.key).has(m.when)) continue; seen.get(m.key).add(m.when); for (const near of [true, false]) { const M = new Mason({ near }); m.build(M); const g = M.done(), n = g.index.count / 3; assert.ok(n <= (near ? 25000 : 2000), `${m.key} ${near ? 'near' : 'far'} on day ${day}: ${n}`); assert.ok(Math.abs(g.boundingBox.max.z - m.top) <= 2, `${m.key} on day ${day}: ${g.boundingBox.max.z} instead of ${m.top}`); } } } } finally { year.jump({ season: 356 }); }
  for (const [k, s] of seen) assert.ok(s.size >= 2, `${k} looks the same all the year`);
});
test('models stand inside their plan + 3 m and reach their known height', () => { for (const m of all) for (const k of ['near', 'far']) { const g = built.get(m.key)[k].g, d = over(m, g); assert.ok(d[0] <= 3, `${m.key} ${k}: ${d}`); assert.ok(Math.abs(g.boundingBox.max.z - m.top) <= 2, `${m.key} ${k}: ${g.boundingBox.max.z} instead of ${m.top}`); assert.ok(g.boundingBox.min.z > -0.5, `${m.key} ${k} below the ground`); } });
test('numbers are finite and faces look the way their normals say', () => { for (const m of all) { const { g } = built.get(m.key).near, p = g.attributes.position.array, q = g.attributes.normal.array, I = g.index.array; for (const v of p) assert.ok(Number.isFinite(v), m.key); const S = g.attributes.normal.itemSize; let bad = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-7) continue; const e = (I[i] * S), d = (n[0] * q[e] + n[1] * q[e + 1] + n[2] * q[e + 2]) / l; if (d < 0) bad++; } if (report) console.log(m.key, 'faces turned away', bad); assert.ok(bad / (I.length / 3) < 0.02, `${m.key}: ${bad} of ${I.length / 3} faces are turned away`); } });
test('the shade of the recesses reaches the light function', () => { assert.match(sunHead(), /gSun\*sunVis\(vWpos/); });
test('rings grow outwards', () => { const r = grow(rect(0, 0, 10, 6), 1); assert.deepEqual(r.map((v) => Math.round(v * 100) / 100), [-1, -1, 11, -1, 11, 7, -1, 7]); });

// ---------------------------------------------------------------- the elevated lines
const J = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url)));
const { createStructure, squares } = await import('../src/live/structure.js');
test('polygons are cut along the squares without losing area', () => {
  const P = [[-30, -20, 1], [150, 10, 1], [90, 170, 1]], area = (Q) => { let s = 0; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s / 2; }; let sum = 0;
  squares(P, (k, Q) => { sum += area(Q); const [i, j] = k.split(',').map(Number); for (const q of Q) assert.ok(q[0] >= i * 64 - 1e-6 && q[0] <= (i + 1) * 64 + 1e-6 && q[1] >= j * 64 - 1e-6 && q[1] <= (j + 1) * 64 + 1e-6); }); assert.ok(Math.abs(sum - area(P)) < 1e-6 * area(P));
});
test('elevated lines: built near the walker, posts where they were, the map untouched afterwards', async () => {
  const { Network } = await import('../src/live/network.js'), { createElevated, sort } = await import('../src/walk/icons/elevated.js'), { lines } = await import('../src/live/structure.js'), data = J('structure'), net = new Network(J('subway')), was = globalThis.fetch; globalThis.fetch = async () => ({ json: async () => J('stations') });
  const st = createStructure({ data, net, env: { night: 0 } }), [deck, posts, , , plat, roof] = st.group.children, before = [deck.geometry, deck.geometry.index.count, plat.geometry.index, roof.geometry.index, posts.instanceMatrix.array.slice()], sum = () => st.group.children.length;
  const s = Object.values(net.stops).find((q) => q.n === '82 St-Jackson Hts'), E = createElevated({}); E.update(s.x, s.y); await new Promise((f) => setTimeout(f, 20)); for (let i = 0; i < 60; i++) { E.update(s.x, s.y); st.update({ zoom: 18, dt: 0.016 }); } globalThis.fetch = was;
  const q = E.stats(); assert.ok(q.pieces > 8 && q.triangles < 45000, JSON.stringify(q)); const few = st.group.children.slice(6); assert.equal(few.length, 3); assert.deepEqual([deck, plat, roof, ...few].map((m) => m.visible), [false, false, false, true, true, true]);
  for (const m of few) { const I = m.geometry.index; assert.ok((I.count > 30 || m === few[2]) && I.count <= 35700, `${I.count / 3} triangles`); /* roofs of other stations only stand within 600 m, here there are none */ assert.ok(I.array.subarray(I.count).every((v) => !v)); }
  { const I = few[1].geometry.index, P = plat.geometry.attributes.position, own = lines.now.stations.filter((q) => q.name === s.n); assert.ok(own.length); for (let i = 0; i < I.count; i += 3) assert.ok(own.every((q) => Math.abs((P.getX(I.array[i]) - q.x) * q.dx + (P.getY(I.array[i]) - q.y) * q.dy) > q.H - 5 || Math.abs((P.getX(I.array[i]) - q.x) * q.dy - (P.getY(I.array[i]) - q.y) * q.dx) > 30), 'the old platform is gone'); }
  for (const m of E.group.children) for (const v of m.geometry.attributes.position.array) assert.ok(Number.isFinite(v), m.name);
  const { BRIDGES, along, hangs } = await import('../src/city/spans.js'), { toLocal } = await import('../src/geo.js'), left = data.columns.length, B = toLocal(-73.91107, 40.87365); data.columns = data.columns.filter((_, i, a) => !hangs(a[i & ~1], a[i | 1])); /* the Broadway Bridge carries its line on trusses */ { const k = (left - data.columns.length) / 2; assert.ok(k > 8 && k < 20, `${k} posts of the line over the Harlem River`); for (let i = 0; i < data.columns.length; i += 2) assert.ok(Math.hypot(data.columns[i] - B[0], data.columns[i + 1] - B[1]) > 50); } const G = sort(lines.now); let n = 0, hidden = 0, high = 0; for (const l of G.posts.values()) n += l.length; assert.equal(n, data.columns.length / 2); for (let i = 0; i < n; i++) if (posts.instanceMatrix.array[i * 16] === 0) { const x = data.columns[i * 2], y = data.columns[i * 2 + 1], b = BRIDGES.find((q) => { const [t, o] = along(q, x, y); return q.rails && t > q.from - 91 && t < q.to + 91 && Math.abs(o) < 16 + 91; }); if (b) { high++; continue; } hidden++; assert.ok(Math.hypot(x - s.x, y - s.y) < 250 + 91); } assert.ok(hidden > 20, `${hidden} posts replaced`); assert.ok(high > 200, `${high} plain posts under the Manhattan Bridge have gone, its own model stands there`);
  for (let i = 0; i < 5; i++) st.update({ zoom: 15, dt: 0.016 }); assert.equal(deck.geometry, before[0]); assert.equal(deck.geometry.index.count, before[1]); assert.equal(plat.geometry.index, before[2]); assert.equal(roof.geometry.index, before[3]); assert.deepEqual(posts.instanceMatrix.array, before[4]); assert.deepEqual([deck, plat, roof, ...few].map((m) => m.visible), [true, true, true, false, false, false]); assert.equal(sum(), 9);
});
test('elevated lines: the steel lies under the wheels everywhere, and under the feet of somebody who stands up there', async () => {
  const { Network, Path } = await import('../src/live/network.js'), { createElevated } = await import('../src/walk/icons/elevated.js'), { lines, heights } = await import('../src/live/structure.js'), net = new Network(J('subway')), lift = heights(net), at = (id) => net.stops[id];
  assert.equal(lift(at('711').x, at('711').y), 0); for (const id of ['712', 'F22', 'D42', '718']) assert.ok(Math.abs(lift(at(id).x, at(id).y) - 4) < 0.05, `${at(id).n} lies higher`);
  const st = createStructure({ data: J('structure'), net, env: { night: 0 } }), E = createElevated({}), was = globalThis.fetch; globalThis.fetch = async () => ({ json: async () => ({ entrances: [] }) });
  const top = (x, y, n = 80) => { for (let i = 0; i < n; i++) E.update(x, y); let z = 0; for (const m of E.group.children) if (m.visible && /^elevated -?\d+,-?\d+/.test(m.name)) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) + m.position.x - x, p.getY(i) + m.position.y - y) < 6) z = Math.max(z, p.getZ(i)); } return z; };
  const s = at('712'), way = { key: 'a', has: (x, y) => Math.hypot(x - s.x, y - s.y) < 40 }; const street = top(s.x, s.y); assert.ok(street > 12.4 && street < 14, `ties at ${street}`);
  st.setRide(true); E.update(s.x, s.y); assert.equal(E.group.visible, false, 'a ride on the map keeps the plain slab'); st.setRide(true, { over: null }); E.update(s.x, s.y); assert.equal(E.group.visible, false, 'nothing moves before the way is built'); st.setRide(true, { over: way }); const above = top(s.x, s.y); globalThis.fetch = was;
  assert.ok(E.group.visible && above > 11.5 && above < 12.3, `only girders are left under the ties: ${above}`); assert.ok(E.group.children.every((m) => !m.visible || !m.name.startsWith('elevated s712')), 'its platforms are the ones he stands on'); st.setRide(false); assert.equal(lines.now.way, undefined); assert.ok(Math.abs(top(s.x, s.y) - street) < 1e-6);
});
test('the layer: far version first, near one when close, the old shape cut only while a model stands there', async () => {
  const { createIcons } = await import('../src/walk/icons/index.js'), { RINGS } = await import('../src/walk/gfx/cut.js'), { carver } = await import('../src/walk/icons/kit.js'), hall = all.find((m) => m.key === 'hall'), key = `icon:${hall.bin}`, I = createIcons({ quality: 'high', solids: null, streets: null }), [x, y] = hall.at;
  const go = async (x, y, n) => { for (let i = 0; i < n; i++) { I.update(x, y); await new Promise((r) => setTimeout(r)); } }, me = () => I.on.find((q) => q.bin === hall.bin);
  assert.equal(RINGS.has(key), false); await go(x + 420, y, 400); assert.equal(me()?.lod, 1); assert.ok(RINGS.has(key));
  await go(x + 20, y - 40, 900); assert.equal(me()?.lod, 0); assert.ok(me().tris > 20000); assert.equal(carver.done.size, 0, 'carvings are not kept'); assert.equal(I.group.children.filter((m) => m.visible && m.name.startsWith(`icon ${hall.name}`)).length, 1);
  await go(x + 9000, y, 3); assert.equal(me(), undefined); assert.equal(RINGS.has(key), false); I.dispose(); assert.equal([...RINGS.keys()].filter((k) => String(k).startsWith('icon:')).length, 0);
});
test('the tree at Rockefeller Center comes and goes when another day is chosen, and the plaza never blinks', async () => {
  const { createIcons } = await import('../src/walk/icons/index.js'), { year, dayOf } = await import('../src/year.js'), p = all.find((m) => m.key === 'plaza'); year.jump({ season: 'summer' }); const I = createIcons({ quality: 'high', solids: null, streets: null }), [x, y] = [(p.rings[0][0][0] + p.rings[0][0][4]) / 2, (p.rings[0][0][1] + p.rings[0][0][5]) / 2 - 20];
  const mine = () => I.group.children.filter((m) => m.visible && m.name.startsWith(`icon ${p.name}`)), top = () => { const [m] = mine(); m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max.z; }, go = async (n) => { for (let i = 0; i < n; i++) { const was = mine().length; I.update(x, y); if (was) assert.equal(mine().length, 1, 'always one of them stands there'); await new Promise((r) => setTimeout(r)); } };
  try { await go(900); assert.equal(I.on.find((q) => q.bin === p.bin)?.lod, 0); const low = top(), n = I.group.children.length; assert.ok(low < 12, `${low}`); year.jump({ season: dayOf(11, 10) }); await go(400); assert.ok(top() > 22, `a tree of ${top()} m`); assert.equal(I.group.children.length, n, 'nothing is left behind'); year.jump({ season: 'summer' }); await go(400); assert.ok(Math.abs(top() - low) < 0.01); } finally { year.jump({ season: 'date' }); I.dispose(); }
});
test('the old house folds away as well when the new layer has a record of the building', async () => {
  const { createIcons } = await import('../src/walk/icons/index.js'), { CUT, flushCut, folded } = await import('../src/walk/gfx/cut.js'), { inner } = await import('../src/city/mesh.js'), hall = all.find((m) => m.key === 'hall'), [x, y] = hall.at, p = inner(hall.rings[0]);
  const record = { bin: hall.bin, rings: hall.rings[0].map((r) => Float32Array.from(r)) }, run = async (solids) => { const I = createIcons({ quality: 'high', solids, streets: null }); for (let i = 0; i < 400 && !I.on.some((q) => q.bin === hall.bin); i++) { I.update(x + 420, y); await new Promise((r) => setTimeout(r)); } flushCut({ initTexture() {}, getContext: () => null, properties: { get: () => ({}) }, resetState() {} }); CUT.uCutP.value.set(x, y); const is = folded(...p); I.dispose(); return is; };
  assert.equal(await run(null), true); assert.equal(await run({ icons: new Map([[hall.bin, record]]) }), true); assert.equal(folded(...p), false);
});
test('weak devices get the same buildings with fewer triangles', async () => {
  const { Mason, carver } = await import('../src/walk/icons/kit.js'), count = (m, low) => { carver.low = low; const M = new Mason({ near: true, low }); try { m.build(M); } finally { carver.low = false; } return M.done().index.count / 3; };
  let sum = 0; for (const key of ['library', 'central', 'arch', 'met', 'chrysler', 'hall', 'dakota', 'flatiron']) { const m = all.find((q) => q.key === key), n = count(m, true); sum += n; assert.ok(n < 19000 && n < count(m, false) * 0.8, `${key}: ${n}`); } assert.ok(sum / 8 < 15000, `${sum / 8} in the middle`);
});
test('all drawings fit on one sheet, whatever the order, and none lies on another', async () => {
  const { Mason, sheetUse, drawings } = await import('../src/walk/icons/kit.js'); for (const m of [...all].reverse()) for (const near of [false, true]) m.build(new Mason({ near }));
  assert.ok(sheetUse() < 0.95, `${sheetUse()}`); for (const a of drawings) { assert.ok(a.x >= 0 && a.x + a.w <= 2048 && a.y + a.h <= 3072, a.key); for (const b of drawings) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.key} on ${b.key}`); }
});

// ---------------------------------------------------------------- floodlight
test('floodlight from below: a wall shines, the wall just above a ledge lies in its shade', async () => {
  const { bakeFlood } = await import('../src/walk/icons/flood.js'); const p = [], n = [], i = []; const quad = (a, b, c, d, m) => { const k = p.length / 3; for (const v of [a, b, c, d]) { p.push(...v); n.push(m[0] * 127, m[1] * 127, m[2] * 127, 0); } i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const wall = (z0, z1) => quad([-10, 0, z0], [10, 0, z0], [10, 0, z1], [-10, 0, z1], [0, -1, 0]); wall(0, 9.5); wall(10.2, 11); wall(20, 22); quad([-13, -3, 10], [-13, 0, 10], [13, 0, 10], [13, -3, 10], [0, 0, -1]); quad([-13, -3, 10], [13, -3, 10], [13, 0, 10], [-13, 0, 10], [0, 0, 1]);
  const o = bakeFlood(p, n, i, () => true, () => true, { low: false }), at = (q) => [0, 1, 2, 3].reduce((s, k) => s + o[q * 4 + k], 0) / 4; for (const v of o) assert.ok(v >= 0 && v <= 127);
  assert.ok(at(0) > 80, `open wall ${at(0)}`); assert.ok(at(1) < 45, `above the ledge ${at(1)}`); assert.ok(at(2) > at(1) + 25, `far above it ${at(2)}`);
});
test('a hand-made shape of the map folds away where a model stands, else one would stand inside the other', async () => {
  const { buildLandmarks } = await import('../src/city/landmarks.js'); let n = 0; for (const l of buildLandmarks()) for (const m of all) if (m.rings.some((r) => inside(r[0], l.x, l.y))) { n++; const o = l.mesh.own; for (let i = 0; i < o.length; i += 2) assert.ok(l.gone || (o[i] === 0 && o[i + 1] === 0), `${m.name}: the old shape stays`); }
  assert.ok(n >= 2, 'the Statue of Liberty and the Vessel have such a shape');
});
test('nobody of the crowd walks over the sunken plaza', async () => {
  const { pitOf } = await import('../src/walk/icons/rock.js'), e = table.find((q) => q.closed), H = 1.2, n = 96, [ox, oy] = [e.at[0] - 110, e.at[1] - 10], c = { solid: new Uint8Array(n * n), ox, oy }, C = Math.cos(e.turn), S = Math.sin(e.turn); assert.ok(fence(c, H, table) > 500);
  const shut = (x, y) => c.solid[Math.floor((e.at[1] + x * S + y * C - oy) / H) * n + Math.floor((e.at[0] + x * C - y * S - ox) / H)] === 1, [a, b, d, f] = pitOf.rect; for (let k = 0; k <= 20; k++) for (let l = 0; l <= 20; l++) assert.ok(shut(a + ((d - a) * k) / 20, b + ((f - b) * l) / 20), `${k} ${l}`);
  assert.ok(!shut(1.75, 63.5) && !shut(-4.5, 30) && !shut(8, 30), 'the gardens and the steps before the plaza stay open');
});
