// The panel of the day: its words, the moon and the sun of a date, and that every button does what it says and shows what was chosen elsewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buttonOf, clocks, dateOf, moonHours, moonOf, pick, words, SEASONS, WEATHERS } from '../src/walk/daypanel.js';
import { WORDS } from '../src/walk/forecast.js';
import { createYear, dayOf } from '../src/year.js';
import { createDaytime } from '../src/walk/daytime.js';
const at = (s) => Date.parse(s), near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} for ${b}`);
test('words of the panel', () => {
  assert.equal(dateOf(1), 'January 1'); assert.equal(dateOf(365), 'December 31'); assert.equal(dateOf(dayOf(10, 5)), 'November 5'); assert.equal(words({ T: -4, mean: 5, from: 310 }, 'snow'), '25°F (-4°C), snow, wind NW 11 mph'); assert.equal(words({ T: 20, mean: 0.5, from: 0 }, 'clear'), '68°F (20°C), clear, calm');
  for (const w of WORDS) assert.ok(WEATHERS.some(([k]) => k === buttonOf(w)), w); assert.equal(buttonOf(''), 'real'); assert.equal(buttonOf('veil'), 'clear');
});
test('the moon of a date: full on 3 January 2026, new on 17 February 2026, half between; up and down within a quarter of an hour of the almanac', () => {
  assert.equal(moonOf(at('2026-01-03T10:00Z')).name, 'Full moon'); assert.equal(moonOf(at('2026-02-17T12:00Z')).name, 'New moon'); assert.equal(moonOf(at('2026-01-10T16:00Z')).name, 'Last quarter'); const w = moonOf(at('2026-02-21T00:00Z')); assert.ok(w.wax && w.name === 'Waxing crescent'); assert.ok(/^M0-10A10 10 0 0 1 0 10A/.test(w.path));
  const f = moonHours(at('2026-01-03T17:00Z')); assert.ok(f.rise > 16.5 && f.rise < 18.2, `a full moon comes up at sunset: ${f.rise}`); assert.ok(f.set > 7 && f.set < 9, `${f.set}`); let none = 0; for (let d = 0; d < 30; d++) { const o = moonHours(at('2026-01-03T17:00Z') + d * 86400000); if (o.rise === null) none++; } assert.equal(none, 1, 'once in a month it does not come up between two midnights');
});
test('a pick is kept by the year, and what a job had set gives way', () => {
  const y = createYear({ now: () => at('2026-12-26T18:00Z'), wait: () => 0 }), told = []; pick('snow', { set: (k) => told.push(k) }, y); assert.deepEqual(told, [null]); assert.equal(y.weather, 'snow'); for (const [k] of SEASONS) { y.jump({ season: k }); assert.equal(y.choice.season, k); } pick('real', null, y); assert.equal(y.weather, 'date', 'another date has its own weather'); y.jump({ season: 'date' }); pick('real', null, y); assert.equal(y.weather, 'real'); near(y.day, 360.54, 0.02);
});
test('the phone keeps the real time and says so as soon as the sky shows another hour or day', () => {
  const y = createYear({ now: () => at('2026-12-26T08:12Z'), wait: () => 0 }), c = createDaytime({ now: () => y.now(), date: y }); assert.deepEqual(clocks(c, y), { real: '', sky: '', whole: '' });
  c.fix(13); assert.equal(clocks(c, y).real, 'real time'); assert.equal(clocks(c, y).sky, '1:00 PM'); y.jump({ season: 'summer' }); assert.equal(clocks(c, y).sky, 'July 15, 1:00 PM'); c.live(); assert.equal(clocks(c, y).sky, 'July 15'); assert.ok(clocks(c, y).whole.endsWith('Outside it is July 15')); y.jump({ season: 'date' }); assert.equal(clocks(c, y).whole, '');
});
