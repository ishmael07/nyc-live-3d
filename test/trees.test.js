// The trees: every species grows, a street tree leaves room for the traffic, bare wood is grey and mostly sky, and a wood too big for its budget is thinned evenly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES, buildTree, twigs, girth, thin } from '../src/walk/treegen.js';

const big = Object.entries(SPECIES).filter(([, S]) => S.h > 3), sound = (q, n) => { for (const v of [q.p, q.n, q.u]) for (const x of v) assert.ok(Number.isFinite(x)); for (const i of q.i) assert.ok(i < n); };
test('every species grows at every level, within its size and its budget', () => {
  for (const [name, S] of Object.entries(SPECIES)) for (let lod = 0; lod < 3; lod++) {
    const T = buildTree(S, 3, lod, { street: false }); sound(T.wood, T.wood.p.length / 3); sound(T.fine, T.fine.w.length); assert.ok(T.cards > 0, name); assert.ok(T.up > S.h * 0.7 && T.up < S.h * 1.9, `${name} ${lod} is ${T.up} high`); assert.ok(T.tris < [7000, 4000, 1400][lod], `${name} ${lod} has ${T.tris}`);
  }
});
test('the same seed gives the same tree', () => { const a = buildTree(SPECIES.plane, 7, 1), b = buildTree(SPECIES.plane, 7, 1), c = buildTree(SPECIES.plane, 8, 1); assert.deepEqual(a.fine.p, b.fine.p); assert.notDeepEqual(a.fine.p, c.fine.p); });
test('a street tree is pruned: its crown starts higher than in a park', () => {
  const low = (T, S) => { let z = 1e9; for (let i = 0; i < T.fine.p.length; i += 3) if (Math.hypot(T.fine.p[i], T.fine.p[i + 1]) > 1.5) z = Math.min(z, T.fine.p[i + 2]); return z / S.h; };
  for (const name of ['plane', 'locust', 'maple', 'pinoak', 'zelkova']) { const S = SPECIES[name], st = low(buildTree(S, 3, 1, { street: true }), S), pk = low(buildTree(S, 3, 1), S); assert.ok(st > 0.27, `${name}: ${st}`); assert.ok(st > pk, name); }
});
test('twigs in winter are thin and grey-brown, never orange', () => { // those of a pagoda tree are a little green
  for (const [name, S] of big) { if (S.ever) continue; const t = twigs(S, 256); t.data = t.data.subarray(0, 512 * 256 * 4); assert.ok(t.cover > 0.004 && t.cover < 0.06, `${name} covers ${t.cover}`); let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < t.data.length; i += 4) if (t.data[i + 3] > 128) { r += t.data[i]; g += t.data[i + 1]; b += t.data[i + 2]; n++; } assert.ok(r / n < 150 && (r - b) / r < (name === 'redwood' ? 0.42 : 0.32) && r >= g - 3 * n && g >= b, `${name}: ${[r / n, g / n, b / n].map(Math.round)}`); }
});
test('a limb gets thicker with its length', () => { assert.ok(girth(1) < girth(2) && girth(6) < 0.09 && girth(1) > 0.002); });
test('thinning: all of the near ones, an even share of the far ones, and the budget is kept', () => {
  assert.deepEqual(thin(100, 200), [100, 1]); const [from, chance] = thin(5000, 2000); assert.equal(from, 1100); assert.ok(Math.abs(from + (5000 - from) * chance - 2000) < 1);
});

const back = (b) => { b /= 255; return b <= 0.04045 ? b / 12.92 : ((b + 0.055) / 1.055) ** 2.4; };
test('leaves are drawn as numbers: every leaf has one number all over, any number is as likely as any other, and nothing is missing round the edge', () => {
  for (const [name, S] of big) { const t = twigs(S, 128, 2.05), W = 128; assert.equal(t.h, W * t.rows); assert.equal(t.rows, S.ever ? 2 : S.flower ? 3 : 2); assert.ok(t.leaves > (name === 'ginkgo' ? 0.08 : 0.12) && t.leaves < 0.75, `${name} ${t.leaves}`);
    const H = [0, 0, 0, 0]; let n = 0, light = 0; for (let i = W * 2 * W * 4; i < W * 2 * W * 8; i += 4) if (t.data[i + 3] > 128) { H[Math.min(3, Math.floor(back(t.data[i + 1]) * 4))]++; light += back(t.data[i]); n++; } if (!S.ever) assert.ok(Math.max(...H) < n * 0.45 && Math.min(...H) > n * 0.08, `${name} ${H}`); assert.ok(light / n > 0.5 && light / n < 1.05, `${name} ${light / n}`); }
});
test('the leaves on the cards of the further levels have the size of leaves, not of plates', () => { for (const [, S] of big) for (let lod = 1; lod < 3; lod++) { const T = buildTree(S, 3, lod); let wide = 0, n = 0; for (let i = 0; i < T.fine.w.length; i++) if (!T.fine.w[i]) { const q = i * 3; if (i + 1 < T.fine.w.length && !T.fine.w[i + 1]) { wide = Math.hypot(T.fine.p[q] - T.fine.p[q + 3], T.fine.p[q + 1] - T.fine.p[q + 4], T.fine.p[q + 2] - T.fine.p[q + 5]); n += wide; i += 3; } } const mean = n / T.cards, drawn = S.card * (S.ever ? 1.7 : 2.05); assert.ok(mean / drawn < 1.6 && mean / drawn > 0.5, `${mean} ${drawn}`); } });

test('the straw round a trunk is no yellower than dry grass', async () => {
  const { readFileSync } = await import('node:fs'); const src = readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8');
  const m = /so=mix\(so,vec3\(([.\d]+),([.\d]+),([.\d]+)\)\*\(\.55\+\.9\*dot\(g\.rgb/.exec(src); assert.ok(m, 'the turf gives brightness only'); assert.ok(m[1] / m[3] < 1.8);
});

test('a tree melts between two levels, but not on arrival and never into a picture that is not there', async () => {
  await import('./lib/hook.mjs'); const { meltOr } = await import('../src/walk/trees.js'), E = (l, t = 0) => ({ l, to: 3, t });
  assert.equal(meltOr(E(3), 3, 9, true, true), ''); assert.equal(meltOr(E(3, 5), 1, 9, true, true), '', 'one at a time');
  assert.equal(meltOr(E(3), 0, 0.4, true, true), 'jump'); assert.equal(meltOr(E(3), 0, 9, true, true), 'melt');
  assert.equal(meltOr(E(3), 0, 9, false, true), 'wait'); assert.equal(meltOr(E(2), 3, 0.4, true, false), 'wait'); assert.equal(meltOr(E(2), 3, 9, true, false), 'wait');
});

test('seen from further off no clump of leaves hangs in the air beside the crown', () => {
  for (const [name, S] of big) for (const lod of [1, 2]) for (const seed of [3, 14, 25]) { const F = buildTree(S, seed, lod, { street: false }).fine, C = []; for (let i = 0; i < F.w.length; i += F.w[i] ? 1 : 4) if (!F.w[i]) { const at = (k, j) => F.p[(i + j) * 3 + k]; C.push([...[0, 1, 2].map((k) => (at(k, 0) + at(k, 2)) / 2), Math.hypot(at(0, 0) - at(0, 1), at(1, 0) - at(1, 1), at(2, 0) - at(2, 1))]); }
    const g = C.map((_, i) => i), top = (i) => { while (g[i] !== i) i = g[i]; return i; }, m = {}; for (let i = 0; i < g.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1], C[i][2] - C[j][2]) < 0.4 * (C[i][3] + C[j][3])) g[top(i)] = top(j); g.forEach((_, i) => { m[top(i)] = (m[top(i)] || 0) + 1; });
    const few = Object.values(m).filter((n) => n < 4).length; assert.equal(few, 0, `${name}, level ${lod}, seed ${seed}: ${few} loose clumps`); assert.ok(g.length > 60, name); }
});
test('shapes and pictures of trees come by the clock, not by the picture', async () => {
  await import('./lib/hook.mjs'); const { portion } = await import('../src/walk/trees.js'); assert.equal(portion(16.7), 1); assert.equal(portion(8), 1); assert.equal(portion(undefined), 1); assert.equal(portion(50), 3); assert.equal(portion(4000), 6); assert.equal(portion(4000, 4), 4);
});
test('snow leaves the crowns after a day and a half, fresh snow is all there', async () => {
  await import('./lib/hook.mjs'); const { CROWNSNOW, ageOf } = await import('../src/walk/pack.js'), at = (hours) => new Function('uSnow', 'z', `const smoothstep=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }; return ${CROWNSNOW.replace('uPack.z', 'z')};`)(1, ageOf({ age: hours }));
  assert.ok(at(0) === 1 && at(6) > 0.98 && at(18) < 0.75 && at(18) > 0.2 && at(40) === 0 && at(150) === 0);
  const { readFileSync } = await import('node:fs'); for (const f of ['trees', 'far']) { const s = readFileSync(new URL(`../src/walk/${f}.js`, import.meta.url), 'utf8'); assert.ok(s.includes('${CROWNSNOW}'), f); if (f === 'trees') assert.ok(!/uSnow\*over_|uSnow\*\.42|uSnow\*\.6\)/.test(s)); }
});
test('on a slope the earth round a tree lies on the ground and its roots reach it on every side', async () => {
  await import('./lib/hook.mjs'); const THREE = await import('three'), { onHills } = await import('../src/walk/hills.js'), { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8');
  assert.match(src, /pitM\.userData\.hill = 'drape'/); assert.match(src, /bark\.userData\.hill = 'legs'/);
  for (const [word, re] of [['drape', /vHill=hillLift\(hillAt\(\(+hq\.xyz\)\.xy\)+;/], ['legs', /hillF\(vec3 p,vec2 o\)\{[^}]*hillAt\(p\.xy\)[^}]*smoothstep\(\.12,\.95[^]*hillLift\(hillF\(\(+hq\.xyz\)/]]) { const s = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} }; assert.ok(onHills(s, word)); assert.match(s.vertexShader, re, word); }
});
test('while a tree melts into another level its crown keeps its past: a tree goes nowhere', async () => {
  await import('./lib/hook.mjs'); const THREE = await import('three'), { createMotion } = await import('../src/walk/gfx/motion.js'), { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8');
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 0, 1.7); cam.up.set(0, 0, 1); cam.lookAt(10, 0, 1.7); cam.updateMatrixWorld(); const herd = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 6, 8), new THREE.MeshBasicMaterial(), 4); herd.customDepthMaterial = new THREE.MeshDepthMaterial(); herd.count = 1; herd.setMatrixAt(0, new THREE.Matrix4().makeTranslation(12, 0, 6)); herd.updateMatrixWorld();
  const film = () => { const m = createMotion(); let n = 0; for (let k = 0; k < 8; k++) { herd.instanceMatrix.needsUpdate = true; m.begin(cam, 1 / 60, false); m.see(herd); n = Math.max(n, m.count); } return n; }; assert.equal(film(), 1, 'what bends is told as moving, with doubts about its past, whenever its list is written again'); Object.assign(herd.userData, eval('(' + (src.match(/h\.userData = (\{[^}]*\})/)?.[1] || '{}').replace('max1', '9') + ')')); assert.equal(film(), 0);
});
test('no street tree stands in dots against the sky all winter: one that keeps a few brown leaves is laid over the picture like the bare ones', async () => {
  await import('./lib/hook.mjs'); const { VEIL } = await import('../src/walk/trees.js'), { shape, tree } = await import('../src/walk/wear.js'); let seen = 0;
  for (const day of [345, 360, 1, 26, 45, 70]) for (let kind = 0; kind <= 39; kind++) { if (['conifer', 'laurel', 'shrub'].includes(shape(kind))) continue; for (let i = 0; i < 60; i++) { const o = tree(kind, i * 13.1, i * 7.7, day, []); seen++; if (day !== 345) assert.ok(o[0] < VEIL * 0.7, `species ${kind} on day ${day}: ${o[0]} of its leaves`); } } assert.ok(seen > 5000);
});
test('a car at full speed does not have all trees sorted anew for every picture', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/walk/trees.js', import.meta.url), 'utf8'), i = src.indexOf('t - placed < PAUSE'), j = src.indexOf('place(x, y); stamp = [x, y]'); assert.ok(i > 0 && j > i, 'the pause stands before the sorting'); const pause = +/PAUSE = ([\d.]+)/.exec(src)[1], melt = +/1 \/ ([\d.]+)\)\.toFixed\(4\)/.exec(src)[1]; assert.ok(pause >= 0.2 && pause <= melt, `${pause} s: seldom enough, and never later than one melting`);
});
