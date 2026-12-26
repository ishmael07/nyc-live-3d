// The date of the city: real by default, a day or season that was chosen, the hour of the wall in both; and that nobody asks the computer for a month behind its back.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createYear, dayAt, dayOf, DAYS, onDay } from '../src/year.js';
import { createDaytime, hourOf, marksOf, SPEED } from '../src/walk/daytime.js';
import { sunPosition } from '../src/env.js';
const box = (v) => { const m = new Map(v ? [['year', v]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, w) => m.set(k, String(w)) }; }, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} for ${b}`);
const T = Date.parse('2026-12-25T21:30Z'), fresh = (o = {}) => { let t = o.t ?? T; const jobs = [], y = createYear({ now: () => t, store: o.store || null, wait: (f, ms) => jobs.push([t + ms, f]) }); return { y, clock: () => t, go(ms) { for (const end = t + ms; ;) { jobs.sort((a, b) => a[0] - b[0]); if (!jobs.length || jobs[0][0] > end) { t = end; return; } t = jobs[0][0]; jobs.shift()[1](); } } }; };

test('without a choice it is the real moment, to the millisecond', () => {
  const { y } = fresh(); assert.equal(y.now(), T); assert.equal(+y.date, T); assert.equal(y.now(5), 5); assert.ok(y.real && !y.running); near(y.day, 359 + 16.5 / 24, 1e-6); assert.equal(y.month, 11); assert.deepEqual(y.parts(), { y: 2026, m: 11, d: 25 }); assert.equal(y.season, 'winter'); assert.deepEqual(y.choice, { season: 'date', weather: '', ground: 'auto' });
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }); for (let t = Date.UTC(2024, 0, 1, 3); t < Date.UTC(2027, 0, 1); t += 7.3 * 3600000) { const { y: q } = fresh({ t }), P = q.parts(); assert.equal(`${P.m + 1}/${P.d}/${P.y}`, f.format(t)); }
});
test('days have the same number in every year, and the number runs on without a jump but the hour of the clocks', () => {
  assert.deepEqual([dayOf(0, 25), dayOf(3, 18), dayOf(6, 15), dayOf(10, 5), dayOf(1, 29), dayOf(11, 31)], [DAYS.winter, DAYS.spring, DAYS.summer, DAYS.autumn, 59, 365]);
  for (const y of [2024, 2026]) { let last = 1; for (let t = Date.UTC(y, 0, 1, 5); t < Date.UTC(y + 1, 0, 1, 5); t += 3600000) { const d = dayAt(t); assert.ok(d > last - 1e-9 && d - last < 0.09 && d >= 1 && d < 366, `${new Date(t).toISOString()} ${d}`); last = d; } }
});
test('a chosen day keeps the hour on the wall, through both changes of the clocks and over New Year, and lies within half a year', () => {
  for (const s of ['2026-12-25T21:30Z', '2026-03-08T06:59Z', '2026-03-08T07:01Z', '2026-07-01T04:00Z', '2026-11-01T12:00Z', '2027-01-01T04:59Z', '2028-02-29T17:00Z']) for (let n = 1; n < 366; n += 7) { const t = Date.parse(s), u = onDay(t, n); assert.equal(Math.floor(dayAt(u)), n, `${s} ${n}`); if (hourOf(u) !== 3 || hourOf(t) !== 2) near(hourOf(u), hourOf(t), 1e-9, `${s} ${n}`); assert.ok(Math.abs(u - t) < 184 * 86400000); }
});
test('sun and length of the day follow the date, the clock does not', () => {
  const noon = (d) => { const { y, clock } = fresh({ t: Date.parse('2026-12-21T15:00Z') }); y.jump({ season: d }); const c = createDaytime({ now: () => y.now(), real: clock, date: y }); near(c.hour, 10, 1e-9); return (sunPosition(new Date(c.t + (marksOf(c.t).noon - 10) * 3600000)).alt * 180) / Math.PI; };
  for (const [n, a] of [[355, 25.8], [105, 59.2], [172, 72.7], [301, 36.0]]) near(noon(n), a, 0.35, `day ${n}`); near(noon('date'), 25.8, 0.2);
});
test('the clock of the light hears of another day and keeps its hour: live, fixed and in the day cycle', () => {
  const { y, clock, go } = fresh(), c = createDaytime({ now: () => y.now(), real: clock, date: y }); let n = 0; c.on(() => n++); y.set({ season: 'summer' }); assert.equal(n, 1); near(c.hour, 16.5, 1e-9); near(dayAt(c.t), 196.6875, 1e-4);
  c.fix(6); near(dayAt(c.t), 196.25, 1e-6); y.jump({ season: 'winter' }); near(dayAt(c.t), 25.25, 1e-6); c.cycle(20); go(60000); near(c.hour, 20.5, 1e-6); y.jump({ season: 'autumn' }); near(c.hour, 20.5, 1e-6); assert.equal(Math.floor(dayAt(c.t)), 309); go(60000); near(c.hour, 21, 1e-6); assert.equal(SPEED, 30);
  const m = n; y.set({ weather: 'snow' }); assert.equal(n, m, 'the weather is no other day'); let last = c.t; for (let i = 0; i < 500; i++) { go(60000); assert.ok(c.t > last, 'midnight is no step back in the day cycle'); last = c.t; }
});
test('after a choice the number of the day runs there in four seconds the shorter way round; jump does not wait', () => {
  const { y, go } = fresh(), told = []; const end = y.on((q, what) => told.push([what, q.day])); y.set({ season: 25 }); near(y.day, 359.6875, 1e-6, 'begins where it was'); assert.equal(y.parts().d, 25); assert.equal(y.parts().m, 0, 'the date is there at once'); go(2000); assert.ok(y.running); near(y.day, 359.6875 + 15.5 - 365, 0.01, 'half the way'); go(1200); assert.ok(y.day < 25); go(2000); near(y.day, 25.6875, 1e-3); assert.ok(!y.running);
  const run = told.filter((q) => q[0] === 'run'); assert.equal(told[0][0], 'date'); assert.equal(run.length, 16); near(run.at(-1)[1], 25.6875, 1e-3, 'the last call has the day itself'); y.jump({ season: 'summer' }); near(y.day, 196.6875, 1e-3); end(); const k = told.length; y.jump({ season: 'date' }); assert.equal(told.length, k); assert.equal(+y.date, y.now()); assert.ok(y.real);
});
test('a choice outlives a reload, nonsense does not come in, and a worker is told', () => {
  const store = box(), { y } = fresh({ store }); y.set({ season: 'spring', weather: 'rain', ground: 'none' }); assert.deepEqual(fresh({ store }).y.choice, { season: 'spring', weather: 'rain', ground: 'none' }); const w = fresh().y; w.take(structuredClone(y.plain())); assert.equal(+w.date, +y.date); assert.equal(w.at('autumn'), 309); w.take(undefined);
  for (const o of [{ season: 'never' }, { season: 0 }, { season: 400 }, { season: null }, { season: '' }, { ground: 'mud' }, { weather: 3 }, null]) { y.set(o); assert.equal(y.choice.season, 'spring'); assert.equal(y.ground, 'none'); assert.equal(y.weather, 'rain'); }
  for (const bad of ['{', '3', 'null', '{"season":{}}', '{"season":"constructor"}', '{"season":"toString","ground":"x"}']) assert.ok(fresh({ store: box(bad) }).y.real, bad); y.set({ weather: 'real' }); assert.equal(y.weather, 'date', 'the real weather belongs to the real date'); y.set({ season: 'date', weather: 'real' }); assert.equal(y.weather, 'real');
});

// ---- nobody but year.js asks the computer which month it is
const ALLOWED = { // file: why it may write `new Date()` with nothing in it
  'src/walk/sky.js': 'the stars move by a hair in a hundred years', 'src/walk/index.js': 'name of a photo file', 'src/vehicles/index.js': 'the clock in the trains', 'src/walk/play/goods.js': 'the hour alone: shops keep the real clock', 'src/walk/play/rooms/places.js': 'the hour alone', 'src/year.js': 'a comment',
};
test('months, feasts and seasons are asked of year.js only', () => {
  const root = new URL('..', import.meta.url).pathname, bad = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { walk(p); continue; } if (!/\.js$/.test(f)) continue; const name = path.relative(root, p), src = fs.readFileSync(p, 'utf8');
    if (/new Date\(\s*\)/.test(src) && !ALLOWED[name]) bad.push(`${name}: new Date()`); if (/new Date\(\s*(Date\.now\(\))?\s*\)\s*\.get(UTC)?(Month|Date)/.test(src)) bad.push(`${name}: a month of today`); } })(path.join(root, 'src'));
  assert.deepEqual(bad, [], 'use year.date of src/year.js, or say here why not');
});
