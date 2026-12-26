// How finely the depth of the picture is told apart: what is laid on a wall or a road far away must not flicker with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } });
const { nearest } = await import('../src/walk/view.js');
test('in the street a sign 4 cm before a wall is told from it as far as 400 m, and nothing before the eye is cut', () => {
  const step = (z, near) => (z * z) / (near * 2 ** 24); // metres between two neighbouring numbers of a depth of 24 bits
  assert.ok(step(400, 0.12) > 0.04, 'with what is needed in a room it is not'); assert.ok(step(400, nearest(false)) < 0.04); assert.ok(nearest(true) <= 0.12);
  assert.match(readFileSync(new URL('../src/walk/index.js', import.meta.url), 'utf8'), /view\.close = me\.first \|\| me\.camNear/, 'the walk says when something may stand right before the eye');
});
