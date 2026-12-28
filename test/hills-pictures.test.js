// The hills bring three pictures for the corners of whatever stands on them. A program may have 16 for its colours and 16 for its corners; three.js counts them together and wrote a warning for every draw of a program with 17.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
await import('./lib/hook.mjs');
const { GLSL_HILL } = await import('../src/walk/hills.js'), scene = await import('../src/scene.js');
const card = (one, both) => { const g = { MAX_TEXTURE_IMAGE_UNITS: 34930, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 35661, getParameter: (k) => (k === 34930 ? one : k === 35661 ? both : 0) }; return { getContext: () => g, capabilities: { maxTextures: one } }; };
test('a card that allows 32 pictures to both stages together is not said to allow 16', () => {
  assert.equal(scene.roomy(card(16, 32)).capabilities.maxTextures, 32); assert.equal(scene.roomy(card(16, 0)).capabilities.maxTextures, 16, 'a card that does not say'); assert.equal(scene.roomy(card(32, 192)).capabilities.maxTextures, 192);
  assert.match(readFileSync(new URL('../src/scene.js', import.meta.url), 'utf8'), /new THREE\.WebGLRenderer\([^;]*\); roomy\(renderer\);/, 'as soon as there is a renderer');
});
test('the hills read three pictures and no more, all for the corners', () => { const L = [...GLSL_HILL.matchAll(/uniform[^;]*sampler2D([^;]*);/g)].flatMap((m) => m[1].split(',')); assert.equal(L.length, 3, L.join()); });
