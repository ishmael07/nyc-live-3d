// The two directions of a highway lie beside each other, not on each other: nobody drives head-on through anybody.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process';
test('opposite roadways of the highways do not lie on each other', () => {
  const r = spawnSync(process.execPath, ['scripts/16_levels_apart.mjs', 'check'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }); console.log(r.stdout.trim()); assert.equal(r.status, 0, r.stdout + r.stderr); // 51.6 km before
});
