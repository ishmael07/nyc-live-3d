// The loop of the page and the map take turns in the ticks of the screen: nobody may lose every second one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { everyPicture } from '../src/every.js';

/** A screen that ticks, and a map that keeps one request at a time, as MapLibre does. */
function bench() { let queue = [], drawn = 0; const heard = new Set(), raf = (f) => queue.push(f), map = { _frameRequest: null, triggerRepaint() { if (this._frameRequest) return; this._frameRequest = {}; raf(() => { this._frameRequest = null; drawn++; for (const f of heard) f(); }); }, on: (n, f) => heard.add(f), off: (n, f) => heard.delete(f) }; return { raf, map, get drawn() { return drawn; }, tick(n) { while (n--) { const q = queue; queue = []; for (const f of q) f(); } } }; }
const page = (B) => (function loop() { B.raf(loop); B.map.triggerRepaint(); })();

test('with the loop alone every second tick stays without a picture, asked again after each picture none does', () => {
  const a = bench(); page(a); a.tick(60); assert.ok(a.drawn <= 31, `${a.drawn} of 60: that is why this file exists`);
  let on = true; const b = bench(), end = everyPicture(b.map, () => on); page(b); b.tick(60); assert.ok(b.drawn >= 59, `${b.drawn} of 60`); on = false; const was = b.drawn; b.tick(60); assert.ok(b.drawn - was <= 31, 'a still map is left alone'); end(); assert.equal(typeof end, 'function');
});
test('the map still works like that, and the page uses it', () => {
  const dir = new URL('../node_modules/maplibre-gl/dist/', import.meta.url), f = readdirSync(dir).find((n) => /^maplibre-gl\.m?js$/.test(n)); assert.match(readFileSync(new URL(f, dir), 'utf8'), /triggerRepaint\(\)\{this\.style&&!this\._frameRequest&&/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /everyPicture\(map, /);
});
