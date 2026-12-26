// Nothing may ask the graphics card how picture rows are packed: the page would stand still until the card has caught up, in every frame.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { noted } from '../src/asked.js';
test('the packing of picture rows is known without asking the card, and stays right whoever sets it', () => {
  const N = { UNPACK_ROW_LENGTH: 3314, UNPACK_IMAGE_HEIGHT: 32878, UNPACK_SKIP_PIXELS: 3316, UNPACK_SKIP_ROWS: 3315, UNPACK_SKIP_IMAGES: 32877, MAX_TEXTURE_SIZE: 3379 }, real = { 3379: 8192 }; let asked = 0;
  class Card { pixelStorei(k, v) { assert.ok(this instanceof Card); real[k] = v; } getParameter(k) { assert.ok(this instanceof Card); asked++; return real[k] ?? 0; } } Object.assign(Card.prototype, N); const gl = new Card(); real[N.UNPACK_ROW_LENGTH] = 12; noted(gl); asked = 0;
  assert.equal(gl.getParameter(N.UNPACK_ROW_LENGTH), 12); for (const [k, v] of [[N.UNPACK_ROW_LENGTH, 256], [N.UNPACK_SKIP_ROWS, 7], [N.UNPACK_ROW_LENGTH, 0]]) { gl.pixelStorei(k, v); assert.equal(real[k], v, 'the card gets it too'); assert.equal(gl.getParameter(k), v); }
  assert.equal(asked, 0); assert.equal(gl.getParameter(N.MAX_TEXTURE_SIZE), 8192); assert.equal(asked, 1, 'everything else is still asked for');
});
test('the one picture of the page is made with it', () => assert.match(readFileSync(new URL('../src/scene.js', import.meta.url), 'utf8'), /context: noted\(gl\)/));
