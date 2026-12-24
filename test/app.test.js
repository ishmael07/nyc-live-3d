import test from 'node:test';
import assert from 'node:assert/strict';
import { createBack } from '../src/back.js';
import { createStay, watchGraphics } from '../src/stay.js';
import { createControls } from '../src/walk/controls.js';

// a browser's history: steps back and forward arrive a moment later, like in a real one
function browser(entries = [{ s: null, u: '/#station=127' }], i = 0) {
  const on = new Set(), loc = {}, jobs = [], show = () => { const u = new URL(entries[i].u, 'http://x'); Object.assign(loc, { pathname: u.pathname, search: u.search, hash: u.hash }); }; show(); const left = { n: 0 };
  const history = { get state() { return entries[i].s; }, pushState(s, _, u = entries[i].u) { entries.length = ++i; entries.push({ s, u }); show(); }, replaceState(s, _, u = entries[i].u) { entries[i] = { s, u }; show(); }, go(d) { jobs.push(() => { if (i + d < 0) { left.n++; return; } if (i + d >= entries.length) return; i += d; show(); for (const f of on) f({ state: entries[i].s }); }); } };
  return { win: { history, location: loc, addEventListener: (t, f) => t === 'popstate' && on.add(f) }, tick() { while (jobs.length) jobs.shift()(); }, back() { history.go(-1); this.tick(); }, forward() { history.go(1); this.tick(); }, entries, get i() { return i; }, left };
}
function game(b) { // walk mode and its phone, as far as the back button knows them
  const g = { walk: false, phone: false, log: [] }; g.back = createBack({ win: b.win, patience: 5, close(n) { g.log.push(`close ${n}`); if (n < 2) g.phone = false; if (n < 1) g.walk = false; }, open(n) { g.log.push(`open ${n}`); if (n > 1 && g.walk) g.phone = true; else g.walk = true; } });
  g.frame = () => { g.back.level(g.walk ? (g.phone ? 2 : 1) : 0); b.tick(); }; g.set = (walk, phone) => { g.walk = walk; g.phone = phone; g.frame(); }; return g;
}
test('back closes the phone, then leaves walk mode, then leaves the page', () => {
  const b = browser(), g = game(b); g.frame(); g.set(true, false); g.set(true, true); assert.equal(b.i, 2); assert.equal(b.entries[2].u, '/#station=127');
  b.back(); g.frame(); assert.deepEqual([g.walk, g.phone, b.i], [true, false, 1]); b.back(); g.frame(); assert.deepEqual([g.walk, b.i, b.left.n], [false, 0, 0]); b.back(); assert.equal(b.left.n, 1); assert.deepEqual(g.log, ['close 1', 'close 0']);
});
test('leaving with the buttons takes the entries away, however quickly it is done', () => {
  const b = browser(), g = game(b); g.set(true, false); g.set(true, true); g.set(true, false); assert.equal(b.i, 1); g.set(false, false); assert.equal(b.i, 0); assert.deepEqual(g.log, []);
  g.walk = g.phone = true; g.back.level(2); g.back.level(1); g.back.level(2); g.back.level(0); g.back.level(1); b.tick(); assert.equal(b.i, 1); assert.deepEqual(g.log, []); // the phone and the walk opened and closed before the browser has answered
});
test('forward goes back in, and a failed start leaves no dead entry', () => {
  const b = browser(), g = game(b); g.set(true, false); b.back(); g.frame(); b.forward(); g.frame(); assert.deepEqual([g.walk, g.phone, b.i], [true, false, 1]); g.set(true, true); b.back(); g.frame(); b.forward(); g.frame(); assert.deepEqual([g.walk, g.phone, b.i], [true, true, 2]);
  b.back(); b.back(); g.frame(); b.forward(); g.walk = false; g.frame(); assert.equal(b.i, 1); g.back.sync(); b.tick(); assert.equal(b.i, 0);
});
test('after a reload: on foot nothing is added twice, on the map the old levels are given back', () => {
  const E = () => [{ s: null, u: '/' }, { s: { lv: 1 }, u: '/' }, { s: { lv: 2 }, u: '/?q=low' }]; let b = browser(E(), 2), g = game(b); b.win.history.replaceState(null, ''); g.set(true, false); assert.equal(b.i, 1); b.back(); g.frame(); assert.deepEqual([g.walk, b.i], [false, 0]);
  assert.equal(b.entries[0].u, '/?q=low'); // the graphics chosen on foot stay
  b = browser(E(), 1); g = game(b); g.frame(); g.back.sync(); b.tick(); assert.equal(b.i, 0); b.back(); assert.equal(b.left.n, 1);
});

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
test('a reload on foot comes back to the same corner; a second one right after leads to the map', () => {
  const store = memory(), corner = { at: [10, 20, 1.5, 0], light: 'night' }, t = { v: 1e6 }, now = () => t.v; let s = createStay({ where: () => corner, store, now }); assert.equal(s.kept, null); s.leave(); s = createStay({ where: () => corner, store, now }); assert.deepEqual(s.kept, corner); assert.equal(store.m.size, 0);
  t.v += 5000; s.leave(); s = createStay({ where: () => corner, store, now }); assert.equal(s.kept, null); t.v += 60000; s.leave(); s = createStay({ where: () => corner, store, now }); t.v += 60000; s.leave(); assert.ok(store.m.size); s.returned(); assert.equal(store.m.size, 0);
  s = createStay({ where: () => null, store, now }); s.leave(); assert.equal(store.m.size, 0); store.setItem('walk-at', '{"at":[1,null]}'); assert.equal(createStay({ where: () => null, store, now }).kept, null);
});
test('lost graphics: reload at the same corner, then on the map, then never again by itself', () => {
  const store = memory(), t = { v: 1e6 }, log = [], load = () => { const on = {}, seen = []; let hidden = false; const doc = { get hidden() { return hidden; }, addEventListener: (_, f) => seen.push(f) }; watchGraphics({ on: (k, f) => (on[k] = f) }, { store, doc, now: () => t.v, wait: 1, keep: (v) => log.push(v), reload: () => log.push('reload'), ask: () => log.push('ask') }); return { lose: () => on.webglcontextlost(), give: () => on.webglcontextrestored(), hide(v) { hidden = v; seen.forEach((f) => f()); } }; };
  let p = load(); p.hide(true); p.lose(); p.give(); assert.deepEqual(log, []); p.hide(false); assert.deepEqual(log.splice(0), [true, 'reload']); t.v += 20000; p = load(); p.lose(); p.give(); p.give(); assert.deepEqual(log.splice(0), [false, 'reload']); t.v += 20000; p = load(); p.lose(); p.give(); assert.deepEqual(log.splice(0), ['ask']);
  t.v += 90000; p = load(); p.lose(); p.give(); assert.deepEqual(log.splice(0), [true, 'reload']);
});
test('graphics that never come back: reload after a short wait', async () => {
  const on = {}, log = []; watchGraphics({ on: (k, f) => (on[k] = f) }, { store: memory(), doc: { hidden: false, addEventListener() {} }, wait: 5, keep: (v) => log.push(v), reload: () => log.push('reload'), ask() {} }); on.webglcontextlost(); assert.deepEqual(log, []); await new Promise((r) => setTimeout(r, 30)); assert.deepEqual(log, [true, 'reload']);
});

test('keys keep working after a switch was used, and Enter on a button is only for the button', () => {
  const on = {}, el = () => ({ append() {}, addEventListener() {}, style: {}, firstChild: { style: {} } }), was = { ...globalThis }; globalThis.matchMedia = () => ({ matches: false }); globalThis.addEventListener = (k, f) => (on[k] ||= f); globalThis.document = { createElement: el, activeElement: null, body: {} };
  try {
    const root = el(), c = createControls(root); c.set(true); const press = (code, target, o = {}) => { document.activeElement = target; let kept = false; on.keydown({ code, target, preventDefault() { kept = true; }, stopImmediatePropagation() {}, ...o }); return kept; }, tag = (tagName, type = '', phone = true) => ({ tagName, type, closest: (q) => (q === 'button,a' ? (/BUTTON|A/.test(tagName) ? {} : null) : phone ? {} : null) });
    const box = tag('INPUT', 'checkbox'), range = tag('INPUT', 'range'), text = tag('INPUT', 'search'), btn = tag('BUTTON'), out = {};
    for (const s of [box, range]) { assert.ok(press('KeyP', s)); assert.ok(c.take('phone')); press('Escape', s); assert.ok(c.take('back')); press('KeyW', s); assert.equal(c.read(out, 0.02).y, 1); on.keyup({ code: 'KeyW' }); assert.equal(press('ArrowRight', s), false); assert.equal(press('Space', s), false); assert.equal(c.read(out, 0.02).x, 0); assert.equal(c.take('jump'), false); }
    assert.equal(press('KeyP', text), false); assert.equal(c.take('phone'), false); assert.equal(press('Enter', btn), false); assert.equal(c.take('use'), false); assert.equal(press('Space', btn), false); assert.equal(c.take('jump'), false); assert.ok(press('Enter', root)); assert.ok(c.take('use')); assert.ok(press('Space', root)); assert.ok(c.take('jump'));
  } finally { for (const k of ['matchMedia', 'addEventListener', 'document']) { if (k in was) globalThis[k] = was[k]; else delete globalThis[k]; } }
});
