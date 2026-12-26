// Small things with a foot of their own stand on it. Where each corner takes the ground under itself, a blade of grass or a drop that lies across the line of a retaining wall is torn over the whole height of the wall.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { modesIn } from '../src/walk/gfx/modes.js';
test('grass, leaves, rain and snow take one height for all their corners', () => {
  for (const [f, n] of [['grass', 2], ['leaves', 1], ['weather', 3]]) { const L = modesIn(fs.readFileSync(new URL(`../src/walk/${f}.js`, import.meta.url), 'utf8')).filter((m) => m.mode && m.mode !== 'none'); assert.ok(L.length >= n, `${f}: ${L.length}`); for (const m of L) assert.notEqual(m.mode, 'drape', `${f}.js line ${m.line}`); }
});
