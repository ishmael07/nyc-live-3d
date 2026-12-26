// The flowers round the box in the tubs of the shops.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const THREE = await import('three'), { createTubs, wreath } = await import('../src/walk/things/tubs.js'), { cityOn } = await import('../src/pheno.js');
const pool = (n) => { const M = new Float32Array(n * 16), at = new Float32Array(n * 4); for (let i = 0; i < n; i++) { M.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, i * 2, 3, 0.15, 1], i * 16); at.set([i * 2, 3, 0.4, 1], i * 4); } return { v: 1, at, mats: { image: { data: M } }, kind: Array.from({ length: n }, (_, i) => ({ name: i % 2 ? 'planter1' : 'planter0' })), gone: new Uint8Array(n), blocks: [{ x: n, y: 3, r: n, ids: Array.from({ length: n }, (_, i) => i) }] }; };
test('a wreath lies on the rim of the tub, hangs over it at most a hand, and costs little', () => { for (const w of ['bulbs', 'summer', 'mums', 'greens']) for (const low of [false, true]) { const g = wreath(w, low); g.computeBoundingBox(); const b = g.boundingBox; assert.ok(b.max.z < 0.62 && b.min.z > 0.22 && b.max.x < 0.55 && b.min.x > -0.55, `${w}: ${JSON.stringify(b)}`); assert.ok(g.index.count / 3 < (low ? 900 : 2600), `${w}: ${g.index.count / 3}`); assert.ok([...g.attributes.position.array].every(Number.isFinite)); } });
test('each season has its own flowers, the worst of winter none, and a tub that is gone has none', () => {
  const things = { state: 'here', pool: pool(80) }, T = createTubs({ things, group: new THREE.Group(), low: false }), on = (day) => { T.update(40, 3, cityOn(day, {}).beds); return [T.now, T.count]; };
  const seen = {}; for (const d of [40, 100, 196, 280, 340]) { const [w, n] = on(d); seen[w || 'none'] = n; } assert.deepEqual(Object.keys(seen), ['none', 'bulbs', 'summer', 'mums', 'greens']); assert.equal(seen.none, 0); assert.ok(seen.summer > 20 && seen.summer < 40, `${seen.summer} of 40 tubs`);
  const n = T.count; things.pool.gone.fill(1); things.pool.v++; for (let i = 0; i < 20; i++) T.update(40, 3, 'greens'); assert.ok(n > 0); assert.equal(T.count, 0);
});
test('the street asks for them every frame', () => { const s = readFileSync(new URL('../src/walk/props.js', import.meta.url), 'utf8'); assert.match(s, /tubs\.update\(ctx\.player\.x, ctx\.player\.y, year\.state\.beds\)/); });
test('the boxes at the windows have no flowers in the cold months', () => { const s = readFileSync(new URL('../src/walk/city/material.js', import.meta.url), 'utf8'), m = /if\(h>\.86&&fract\(sd\*7\.\)>(\.4)\+uCold\*([\d.]+)\)/.exec(s); assert.ok(m); assert.ok(+m[1] + 0.5 * +m[2] > 1, 'none in March and November either'); });
