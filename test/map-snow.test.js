// Snow in the streets of the map from above: by the hours since it fell, as the ground on foot has it (src/walk/ground/snow.js). It had black roads and shovelled sidewalks the moment the first flake lay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { updateEnv } from '../src/env.js';
const { applyEnv, setGroundCover } = await import('../src/city/style.js'), { fromAbove, ABOVE, GLSL_SNOW } = await import('../src/walk/ground/snow.js'), { createToday } = await import('../src/city/today.js');
const NOON = Date.UTC(2026, 11, 28, 17), GROUND = { falling: { sun: 0.06, shade: 0.06, since: 0, bank: 0 }, ploughed: { sun: 0.08, shade: 0.08, since: 20, bank: 0.25, salt: 0.8 }, bare: { since: 300 } };
/** What the map paints: { layer: { property: value } }. */
const paint = (N, at = NOON) => { const out = {}; setGroundCover(N.sun ? 1 : 0, 0, N.sun ? { ...fromAbove(N), path: ABOVE } : undefined); applyEnv({ getLayer: () => true, setPaintProperty: (l, k, v) => { (out[l] ||= {})[k] = v; }, setSky() {}, getLayoutProperty: () => 'none', setLayoutProperty() {} }, updateEnv(new Date(at))); setGroundCover(0, 0); return out; }, light = (s) => { const v = JSON.stringify(s).match(/rgba?\((\d+),(\d+),(\d+)/); return (+v[1] + +v[2] + +v[3]) / 3; };

test('the streets are white and trodden while it snows, and cleared but for rags a day later', () => {
  const a = fromAbove(GROUND.falling), b = fromAbove(GROUND.ploughed), c = fromAbove(GROUND.bare); assert.ok(a.rags > 0.3 && a.soak > 0.4, `${a.rags}`); assert.ok(b.rags < 0.12 && b.rags > 0.02, `${b.rags}`); assert.equal(c.rags, 0); assert.equal(c.way, 0);
  assert.ok(a.way < 0.01, 'nobody shovels while it falls'); assert.ok(b.way > 0.95); const h = [0, 2, 5, 9, 13, 20].map((since) => fromAbove({ ...GROUND.ploughed, since })); for (let i = 1; i < h.length; i++) { assert.ok(h[i].way >= h[i - 1].way); assert.ok(h[i].rags <= h[i - 1].rags + 1e-9); } assert.ok(a.ridge === 0 && b.ridge > 0.9, 'the ploughs leave a bank at the kerb');
});
test('the map paints its streets by that', () => {
  const a = paint(GROUND.falling), b = paint(GROUND.ploughed), c = paint(GROUND.bare); const road = (p) => light(p.road['line-color']); assert.ok(road(a) > road(b) + 15, `falling ${road(a)}, ploughed ${road(b)}`); assert.ok(road(b) < road(c));
  assert.equal(a.shovelled['line-opacity'] < 0.02, true); assert.ok(b.shovelled['line-opacity'] > 0.8); assert.equal(c.shovelled['line-opacity'], 0); assert.equal(c.rags['line-opacity'], 0); assert.ok(b.rags['line-opacity'] > 0.1);
  const way = light(b.shovelled['line-color']), snow = light(b.sidewalk['line-color']); assert.ok(way > 150 && way < snow - 15, `the shovelled way is trodden grey, no black bar: ${way} beside ${snow}`);
});
test('on foot the same numbers are in the shader', () => { const g = readFileSync(new URL('../src/walk/ground/glsl.js', import.meta.url), 'utf8'); const m = /float k=([.\d]+)\*uHi\.x[^}]*?wc=mix\(vec3\(([^)]*)\),wc,sn\)/.exec(g); assert.equal(+m[1], ABOVE.share); assert.deepEqual(m[2].split(',').map(Number), ABOVE.way); assert.ok(GLSL_SNOW.includes('4.+10.*lot.x*lot.x')); });
test('the day tells the map how the streets lie', () => { const told = [], T = createToday({ tell: (n) => told.push(structuredClone({ way: n.way, rags: n.rags, white: n.white })), clock: { t: NOON }, dates: { real: false, date: new Date(NOON), day: 362, weather: 'real', ground: 'old', choice: null, on: () => () => {} }, report: { on: () => () => {}, ask() {}, at() {} } }); T.step(true); T.dispose(); const n = told.at(-1); assert.ok(n.white > 0.9 && n.way > 0.95 && n.rags > 0.01, JSON.stringify(n)); });
test('at night a cleared, wet roadway is darker than a dry one: the snow beside it brings no light onto it', () => { const T = Date.UTC(2026, 11, 28, 4), road = (N) => light(paint(N, T).road['line-color']), dry = road(GROUND.bare), wet = road({ ...GROUND.ploughed, since: 60, salt: 0 }); assert.ok(wet < dry * 0.6, `${wet} beside ${dry}`); });
