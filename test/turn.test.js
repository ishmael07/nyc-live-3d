// Turning the head: the list of house parts that is drawn always holds what the picture shows, or walls stand there for some frames without windows.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs';
registerHooks({ resolve(s, c, n) { return /\?(url|worker)/.test(s) ? { url: 'data:text/javascript,export default ""', shortCircuit: true } : n(s, c); }, load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } });
const { covers, widthOf, leadOf, turnOf } = await import('../src/walk/city/index.js');
const wide = 0.72; // half of what a wide screen covers
/** Turns the head with `speed(t)`; the new list needs `need` pictures. Returns how often a picture had to wait for a list and how many lists were made. */
function look(speed, { need = 3, fps = 60, secs = 4 } = {}) {
  let a = 0, last = 0, rate = 0, drawn = { a: 0, w: widthOf(wide) }, shown = drawn, job = 0, waits = 0, made = 0, bare = 0;
  for (let f = 0; f < secs * fps; f++) { a += speed(f / fps) / fps; const d = turnOf(a, last); rate += (d * fps - rate) * 0.5; last = a; let now = !covers(drawn, a, wide); if (now && job && !covers(shown, a, wide)) job = 0;
    if (!job && (now || !covers(shown, a, wide, 0.16))) { shown = { a: a + leadOf(rate), w: widthOf(wide, rate) }; job = need; made++; } if (job && now) { job = 1; waits++; } if (job && !--job) drawn = shown; if (!covers(drawn, a, wide)) bare++; }
  return { waits, made, bare };
}
test('a calm turn never waits for a list', () => { for (const v of [0.5, 1.5, 3, -3]) { const q = look((t) => v * Math.min(1, t * 4)); assert.equal(q.bare, 0, `${v}`); assert.equal(q.waits, 0, `${v}: ${JSON.stringify(q)}`); assert.ok(q.made < Math.abs(v) * 4 * 6 + 2, `${v}: ${JSON.stringify(q)}`); } });
test('a flick of the head may cost one longer picture, but shows no bare wall', () => { for (const v of [8, 14, 25]) { const q = look((t) => (t % 1 < 0.15 ? v : 0)); assert.equal(q.bare, 0, `${v}`); assert.ok(q.waits <= 12, `${v}: ${JSON.stringify(q)}`); } });
test('the list is not made much wider than before for who stands still', () => { assert.ok(widthOf(wide) < 1.2); assert.equal(widthOf(3), Math.PI); assert.ok(covers({ a: 3.1, w: 1.3 }, -3.1, 0.7), 'over the back of the circle'); });
