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
test('drawn in the same turn as it is worked out, whoever of the two came first: no picture is one tick old', () => {
  const run = (draw) => { let queue = [], hand = 0, body = -1, late = 0, n = 0, on = null, twice = 0, tick = -1; const raf = (f) => { const q = { f }; queue.push(q); return q; }, map = { q: null, paint() { map.q = null; n++; if (tick === hand) twice++; tick = hand; if (body !== hand) late++; map.triggerRepaint(); /* the city asks again from inside its own picture */ }, triggerRepaint() { map.q ||= raf(map.paint); }, redraw() { if (map.q) map.q.f = () => {}; map.q = null; map.paint(); } };
    map.triggerRepaint(); /* the map was there first */ raf(function loop() { raf(loop); body = hand; draw(map); }); for (; hand < 100; hand++) { const q = queue; queue = []; for (const x of q) x.f(); } return { late, n, twice }; };
  const was = run((m) => m.triggerRepaint()), now = run((m) => m.redraw()); assert.ok(was.late >= 99, `asked for: ${was.late} of 100 pictures show the hand of the tick before`); assert.ok(now.late <= 1 && now.n <= 101 && now.twice <= 1, JSON.stringify(now));
});
test('the map still works like that, and the page uses it', () => {
  const dir = new URL('../node_modules/maplibre-gl/dist/', import.meta.url), f = readdirSync(dir).find((n) => /^maplibre-gl\.m?js$/.test(n)); assert.match(readFileSync(new URL(f, dir), 'utf8'), /triggerRepaint\(\)\{this\.style&&!this\._frameRequest&&/);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.match(main, /everyPicture\(map, /); assert.match(main, /walk\?\.frame\(frameNow, t\); camera\(t\);[^\n]*map\.redraw\(\)/, 'on foot it is drawn right after everything has moved');
});
