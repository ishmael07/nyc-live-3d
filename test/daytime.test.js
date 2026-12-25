// The clock of the light: live, a day in 48 minutes, a fixed hour; and that a choice outlives a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDaytime, lightButtons, marksOf, hourOf, zone, say, SPEED } from '../src/walk/daytime.js';
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} for ${b}`), box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
test('clocks of New York agree with the time zone data, through both changes', () => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }); for (const y of [2025, 2026, 2027]) for (const [m, d] of [[0, 15], [2, 8], [2, 9], [2, 14], [2, 15], [6, 4], [10, 1], [10, 2], [10, 7], [11, 31]]) for (let h = 0; h < 24; h++) { const t = Date.UTC(y, m, d, h, 30), p = Object.fromEntries(f.formatToParts(t).map((q) => [q.type, q.value])); near(hourOf(t), +p.hour + +p.minute / 60, 0.001, new Date(t).toISOString()); }
});
test('sunrise, noon and sunset are those of the almanac', () => { // timeanddate.com and the Naval Observatory for New York
  for (const [s, rise, noon, set] of [['2026-12-21T17:00Z', 7.28, 11.9, 16.53], ['2026-06-21T17:00Z', 5.42, 12.97, 20.51], ['2026-03-20T17:00Z', 6.98, 13.05, 19.13]]) { const m = marksOf(Date.parse(s)); near(m.sunrise, rise, 0.05, 'sunrise'); near(m.noon, noon, 0.06, 'noon'); near(m.sunset, set, 0.05, 'sunset'); assert.ok(m.dawn < m.sunrise && m.golden < m.sunset && m.sunset < m.blue && m.blue - m.sunset < 0.6); }
});
test('live follows the time, the day cycle runs through a day in 48 minutes, a fixed hour stays', () => {
  let t = Date.parse('2026-01-15T15:00Z'); const c = createDaytime({ now: () => t }); near(c.hour, 10, 0.001); assert.equal(c.mode, 'live'); c.cycle(); near(c.hour, 10, 0.001, 'goes on from where it is'); t += 60000; near(c.hour, 10.5, 0.001); t += 47 * 60000; near(c.hour, 10, 0.001, 'round once'); assert.equal((24 * 60) / SPEED, 48);
  c.fix(17.25); t += 3600000; near(c.hour, 17.25, 1e-6); assert.equal(hourOf(c.date), c.hour); c.live(); near(c.hour, hourOf(t), 1e-6);
  let last = 0; c.cycle(23.9); for (let i = 0; i < 600; i++) { t += 100; assert.ok(c.t > last, 'midnight is no step back'); last = c.t; }
});
test('the words the rest of the game uses still work, and a choice outlives a reload', () => {
  const s = box(), t = Date.parse('2026-01-15T15:00Z'), now = () => t, c = createDaytime({ now, store: s }); for (const [w, h] of [['day', 13], ['night', 23]]) { c.light = w; assert.equal(c.light, w); near(c.hour, h, 0.001); } c.light = 'golden'; near(c.hour, c.marks.sunset - 0.45, 0.15); assert.equal(createDaytime({ now, store: s }).light, 'golden');
  c.fix(6.5); assert.equal(c.light, 'h6.50'); near(createDaytime({ now, store: s }).hour, 6.5, 0.001); const was = c.light; c.light = 'night'; c.light = was; near(c.hour, 6.5, 0.01, 'a job puts it back'); c.cycle(20); const d = createDaytime({ now, store: s }); assert.equal(d.mode, 'cycle'); near(d.hour, 20, 0.01); c.light = 'auto'; assert.equal(c.mode, 'live'); c.light = 'nonsense'; assert.equal(c.mode, 'live');
  let n = 0; const end = c.on(() => n++); c.fix(3); end(); c.fix(4); assert.equal(n, 1); assert.equal(say(0), '12:00 AM'); assert.equal(say(16.5), '4:30 PM'); assert.equal(say(12.999), '1:00 PM');
});
test('the streets empty and fill with the hour that was chosen, and live by the real clock otherwise', async () => {
  const { hourOf: street, hourNow } = await import('../src/walk/people/places.js'), { daytime } = await import('../src/walk/daytime.js'); assert.equal(street(null), hourNow()); daytime.fix(3); assert.ok(Math.abs(street(1) - 3) < 0.01); daytime.live(); assert.equal(street(null), hourNow());
});
test('the light of a job, a bed or a link ends with the visit, the choice of the visitor does not', () => {
  const s = box(), now = () => Date.parse('2026-01-15T17:00Z'), next = () => createDaytime({ now, store: s }); let c = next(), n = 0; c.on(() => n++); c.show('night'); assert.equal(c.light, 'night'); assert.equal(n, 1, 'everybody hears of it'); assert.equal(next().light, 'auto');
  c.light = 'golden'; c.show('night'); assert.equal(next().light, 'golden'); c.show('golden'); c.fix(9); assert.equal(next().light, 'h9.00');
});
test('the buttons of the map show what was chosen on foot, and an hour without a button by its name', () => {
  const c = createDaytime({ now: () => Date.parse('2026-01-15T17:00Z') }), children = ['auto', 'day', 'golden', 'night'].map((v) => ({ dataset: { v }, setAttribute(k, on) { this.on = on; } })), el = { children }, title = {}, seen = () => [children.filter((b) => b.on).map((b) => b.dataset.v).join(), title.textContent];
  lightButtons(el, title, c); assert.deepEqual(seen(), ['auto', 'Light']); el.onclick({ target: children[3] }); assert.equal(c.light, 'night'); assert.deepEqual(seen(), ['night', 'Light']); c.live(); assert.deepEqual(seen(), ['auto', 'Light']);
  c.fix(21); assert.deepEqual(seen(), ['', 'Light: 9:00 PM']); c.cycle(); assert.deepEqual(seen(), ['', 'Light: day cycle']); c.show('day'); assert.deepEqual(seen(), ['day', 'Light']);
});
