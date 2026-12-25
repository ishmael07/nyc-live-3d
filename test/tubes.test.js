// The light below ground: rows of tubes with a housing above them, the platform edge that shades the tracks, and where the rows hang near the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { over, shade, hang, nearRows, lightUp, coming, front, headNow, HEAD, TUBES, DECK, EDGE } from '../src/live/tubes.js';

test('the edge of the platform shades what lies deep beside it, not the platform and not the far track', () => {
  const x = 3.1, edge = x - EDGE; assert.equal(over(2.5, DECK, x, 4.4, edge), 1); assert.ok(over(edge - 0.05, 0, x, 4.4, edge) < 0.3, 'at the foot of the platform wall'); assert.ok(over(-2, 0, x, 4.4, edge) > 0.99, 'across the track the light gets in');
  let was = 0; for (let l = edge; l > -3; l -= 0.02) { const v = over(l, 0, x, 4.4, edge); assert.ok(v >= was - 1e-9 && v - was < 0.12, 'softly'); was = v; } assert.equal(over(-4.6, 0, -3.1, 4.4, -edge), over(4.6, 0, 3.1, 4.4, edge), 'the same on both sides');
});
test('nothing shines up past the housing', () => { assert.equal(shade(-0.5), 0); assert.equal(shade(1), 1); assert.ok(shade(0) > 0.5 && shade(0) < 0.95); });
test('the rows nearest to the player, by place and height', () => {
  const run = (y0, z, rows) => hang(Array.from({ length: 20 }, (_, k) => ({ x: k * 2.5, y: y0, z, rx: 0, ry: -1, st: k > 2 ? 0 : -1 })), () => rows, 4.4); run(0, -10, [3.1, -8.2, 999, 999]); run(400, -10, [3.1]); run(0, -20, [1.5, 4, -4, -7]);
  const a = nearRows({ x: 20, y: -3, z: -10 + 2.7 }); assert.equal(a.n, 2); assert.ok(Math.abs(a.p[0].y + 3.1) < 1e-9 && Math.abs(a.p[1].y - 8.2) < 1e-9 && Math.abs(a.p[0].z + 5.6) < 1e-9); assert.ok(Math.abs(a.d[0].x - 1) < 1e-9 && Math.abs(a.d[0].y) < 1e-9, 'along the platform');
  assert.equal(nearRows({ x: 20, y: -3, z: -20 + 2.7 }).n, 4, 'the platform below'); assert.equal(nearRows({ x: 20, y: 200, z: -7.3 }).n, 0); assert.equal(nearRows({ x: 20, y: 0, z: 1.7 }).n, 0, 'nobody in the street above'); assert.equal(TUBES.n, 0);
});
test('the light finds its place in the surfaces of under.js', () => {
  const src = readFileSync(new URL('../src/live/under.js', import.meta.url), 'utf8'), frag = src.slice(src.indexOf('const FRAG = `') + 14, src.indexOf('`;\nexport const mat')), m = { fragmentShader: frag, uniforms: {} }; lightUp(m);
  assert.ok(m.fragmentShader.includes('trainE(vW, vec3(n.x * r.xy + n.y * f.xy, n.z)') && m.fragmentShader.includes('eR - p') && !m.fragmentShader.includes('L += white * .23') && m.uniforms.uTrain); const once = m.fragmentShader; lightUp(m); assert.equal(m.fragmentShader, once, 'only once');
  let d = 0; for (const c of m.fragmentShader) { d += c === '{' ? 1 : c === '}' ? -1 : 0; assert.ok(d >= 0); } assert.equal(d, 0);
});
test('the lamps of the train that comes in: the nearest one ahead, not the one that has gone by, and never left burning', () => {
  const car = (x, h) => ({ _d: { cars: [{ x, y: 0, z: -9, heading: h, len: 18 }] } }), me = { x: 0, y: 3 }, a = coming([car(-120, 0), car(-60, 0), car(40, 0)], me);
  assert.ok(Math.abs(a.x + 51) < 1e-9 && a.dx > 0.99 && Math.abs(a.z + 7.75) < 1e-9, 'its front, 51 m away'); assert.equal(coming([car(40, 0), car(-300, 0), {}], me), null); assert.ok(coming([car(70, Math.PI)], me).x < 62, 'from the other side');
  front(a, 1000); assert.equal(headNow(1400).w, a.k); assert.equal(headNow(1600).w, 0); front(a, 2000); front(null); assert.equal(HEAD.uTrain.value.w, 0);
});
