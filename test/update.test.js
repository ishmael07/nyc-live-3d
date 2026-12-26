// A tab that stays open while the site is published again: it reloads by itself or offers to, once, and never in circles.
import test from 'node:test'; import assert from 'node:assert/strict';
const box = new Map(); globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
let loads = 0, page = 'main-old.js', online = true; const on = {}; globalThis.location = { reload: () => { loads++; } }; globalThis.addEventListener = (n, f) => { on[n] = f; };
globalThis.document = { hidden: false, addEventListener: (n, f) => { on[n] = f; }, querySelector: () => ({ src: 'https://x/assets/main-old.js' }) };
globalThis.fetch = async () => { if (!online) throw new TypeError('offline'); return { ok: true, text: async () => `<script type="module" src="./assets/${page}"></script>` }; };
let ticks = null; const clock = globalThis.setInterval; globalThis.setInterval = (f) => { ticks = f; return 0; }; const { watchVersion } = await import('../src/update.js');
let offers = [], now = 1e9; Date.now = () => now; watchVersion('./', (go) => offers.push(go)); globalThis.setInterval = clock; const rest = () => new Promise((r) => setTimeout(r, 5));

test('a file that is missing without a newer version changes nothing', async () => { on['vite:preloadError'](); await rest(); assert.equal(loads, 0); assert.equal(offers.length, 0); online = false; now += 31000; on.newversion(); await rest(); assert.equal(loads, 0); online = true; });
test('a file of the old version is gone: the page loads the new one', async () => { page = 'main-new.js'; now += 31000; on['vite:preloadError'](); await rest(); assert.equal(loads, 1); });
test('the reload brought the old page once more (an old copy on the way): it does not go in circles, but the visitor is offered to load it', async () => {
  now += 31000; on.newversion(); await rest(); assert.equal(loads, 1); assert.equal(offers.length, 1, 'something is missing and nobody says so'); offers[0](); assert.equal(loads, 2);
  now += 60000; on.newversion(); await rest(); assert.equal(offers.length, 1, 'not again every minute');
});
test('a tab in use is asked, one that was away reloads by itself', async () => { page = 'main-third.js'; box.clear(); await ticks(); document.hidden = true; on.visibilitychange(); document.hidden = false; now += 7e4; await on.visibilitychange(); await rest(); assert.ok(loads >= 3); });
