// The switch for the real hills: the address first, then what somebody chose, then what holds for everybody; and a change loads the page again without the word in the address.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSettings, settings } from '../src/settings.js';
import { hilly, without, BY_DEFAULT } from '../src/hillswitch.js';
const box = (v) => { const m = new Map(v ? [['settings', v]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, w) => m.set(k, String(w)) }; }, row = () => settings.list.find((o) => o.key === 'hills');

test('who says nothing gets the default; who chose keeps it; the address outdoes both', () => {
  assert.equal(row().label, 'Real hills'); assert.equal(row().kind, 'switch'); assert.equal(hilly(''), BY_DEFAULT); assert.equal(hilly('?q=low'), BY_DEFAULT);
  for (const all of [false, true]) for (const chosen of [undefined, false, true]) { const s = createSettings({ store: box(chosen === undefined ? null : JSON.stringify({ hills: chosen })) }); s.register({ ...row(), default: all }); assert.equal(hilly('?q=high', s), chosen ?? all); assert.equal(hilly('?hills=1', s), true); assert.equal(hilly('?q=low&hills=0&light=day', s), false); assert.equal(hilly('?foothills=1', s), chosen ?? all); assert.equal(hilly('?hills=10', s), chosen ?? all); }
});
test('the switch is kept, and the page comes again without the word in the address', () => {
  const store = box(), s = createSettings({ store }); s.register(row()); assert.ok(s.set('hills', !BY_DEFAULT)); const t = createSettings({ store }); t.register(row()); assert.equal(hilly('', t), !BY_DEFAULT);
  assert.equal(without('https://x.y/city/?q=low&hills=0&light=day#16/1/2').href, 'https://x.y/city/?q=low&light=day#16/1/2');
  const m = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), at = m.indexOf("settings.on('hills'"), line = m.slice(at, m.indexOf('\n', at)); assert.ok(at > 0 && line.includes('stay.keep()') && line.includes('without(location.href)') && line.includes('location.reload()')); assert.ok(m.includes('on: hilly(location.search)'));
  for (const f of ['main.js', 'walk/index.js', 'walk/hills.js']) assert.ok(!/hills=1/.test(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')), `${f} asks the address by itself`);
});
