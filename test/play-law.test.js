// Law, danger and help: what counts as a crime and when, how it is forgotten, how police cars find their way and keep to the road, who takes whom where.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeat, CRIMES, LEVEL, COOL, RING } from '../src/walk/play/law/heat.js';
import { PRECINCTS, HOSPITAL, nearest } from '../src/walk/play/law/places.js';
import { toLocal } from '../src/geo.js';

const dice = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), here = { x: 0, y: 0, car: null, worn: null }, crowd = (n) => Array.from({ length: n }, (_, i) => ({ id: i }));
/** Lets seconds pass; f(t) says what the police see. */
function pass(h, s, f = () => ({ seen: false, ...here }), dt = 0.1) { let top = h.level; for (let t = 0; t < s; t += dt) { h.update(dt, f(t)); top = Math.max(top, h.level); } return top; }

test('a crime nobody sees is no crime, and a small one needs an officer', () => {
  const h = createHeat({ rnd: dice(3) }); for (const k of Object.keys(CRIMES)) assert.equal(h.crime(k, here), null); pass(h, 30); assert.equal(h.level, 0);
  for (const k of ['speed', 'red', 'fare']) { const g = createHeat({ rnd: () => 0 }); assert.equal(g.crime(k, here, { people: crowd(20) }), null); pass(g, 20); assert.equal(g.level, 0); assert.equal(g.crime(k, here, { cop: true }), 'seen'); assert.equal(g.level, 1); assert.ok(g.minor); }
});
test('whoever sees it needs a moment to call, and can be talked out of it', () => {
  const h = createHeat({ rnd: () => 0.1 }), W = crowd(3); assert.equal(h.crime('hit', here, { people: W }), 'call'); assert.equal(h.level, 0); pass(h, 4); assert.equal(h.level, 0); pass(h, 7); assert.equal(h.level, 1);
  const g = createHeat({ rnd: () => 0.1 }); g.crime('car', here, { people: W }); g.hush(W[0]); pass(g, 20); assert.equal(g.level, 0);
});
test('a bump and a shove now and then bring no star', () => { let n = 0; for (let s = 1; s <= 400; s++) { const h = createHeat({ rnd: dice(s) }); h.crime('shove', here, { people: crowd(6) }); if (pass(h, 20)) n++; } assert.equal(n, 0); });
test('the first minute never goes beyond three stars, whatever happens', () => {
  for (let s = 1; s <= 300; s++) { const r = dice(s), h = createHeat({ rnd: r }), kinds = ['hit', 'crash', 'car', 'fight', 'ram', 'flee', 'police']; let first = 0, at3 = 0; for (let t = 0; t < 60; t += 0.1) { if (r() < 0.05) h.crime(kinds[Math.floor(r() * kinds.length)], here, { people: crowd(5), cop: r() < 0.6 }); h.update(0.1, { ...here, seen: true }); if (h.level && !first) first = t; if (h.level >= 3 && !at3) at3 = t; assert.ok(h.level <= 4); if (t - first < 21) assert.ok(h.level <= 2, `${h.level} stars after ${(t - first).toFixed(1)} s`); if (t - first < 45) assert.ok(h.level <= 3); } }
});
test('one star after the other, never two at once above two', () => { const seen = [], h = createHeat({ rnd: () => 0, tell: (n, d) => n === 'level' && seen.push([h.time, d.level, d.was]) }); for (let t = 0; t < 200; t += 0.1) { if (Math.round(t * 10) % 40 === 0) h.crime('police', here, { cop: true }); h.update(0.1, { ...here, seen: true }); } assert.equal(h.level, 5); for (let i = 1; i < seen.length; i++) { assert.equal(seen[i][1] - seen[i][2], 1); assert.ok(seen[i][0] - seen[i - 1][0] >= 6.9); } });
test('out of sight it cools down in steps; far away, below the street or in other clothes faster', () => {
  const run = (o) => { const h = createHeat({ rnd: () => 0 }); h.crime('police', { ...here }, { cop: true }); h.crime('car', { ...here }, { cop: true }); let t = 0; while (h.level && t < 400) { h.update(0.1, { ...here, seen: false, ...o }); t += 0.1; } return t; };
  const still = run({}); assert.ok(still > COOL[1] + COOL[2] - 3 && still < COOL[1] + COOL[2] + 3, `${still} s`); assert.ok(run({ x: RING[2] + 5 }) < still * 0.75); assert.ok(run({ worn: 'cap' }) < still * 0.75); assert.ok(run({ under: true }) < still * 0.8); assert.ok(run({ under: true, worn: 'cap', x: 300 }) < 13);
  const h = createHeat({ rnd: () => 0 }); h.crime('police', here, { cop: true }); pass(h, COOL[2] - 2); assert.equal(h.level, 2); h.update(0.1, { ...here, seen: true }); pass(h, COOL[2] - 2); assert.equal(h.level, 2); // seen again: it starts over
});
test('they look for the car and the clothes they saw', () => { const h = createHeat({ rnd: () => 0 }); h.crime('car', { x: 0, y: 0, car: 'taxi', worn: null }, { cop: true }); pass(h, 3, () => ({ x: 0, y: 0, car: 'taxi', worn: null, seen: false })); assert.ok(h.known({ car: 'taxi' }) > 40); assert.ok(h.known({ car: 'van' }) < 20); assert.ok(h.known({ car: 'taxi' }, 1) < h.known({ car: 'taxi' }, 0)); });
test('fines: the dearest in full, half of the rest', () => { const h = createHeat({ rnd: () => 0 }); h.crime('red', here, { cop: true }); assert.equal(h.fine, CRIMES.red.fine); h.crime('speed', here, { cop: true }); assert.equal(h.fine, CRIMES.red.fine + CRIMES.speed.fine / 2); assert.equal(h.worst, 'red'); });

test('the precinct houses and hospitals are the real ones', () => {
  assert.equal(PRECINCTS.length, 78); assert.ok(HOSPITAL.length > 40); for (const p of [...PRECINCTS, ...HOSPITAL]) { assert.ok(p.lng > -74.26 && p.lng < -73.69 && p.lat > 40.49 && p.lat < 40.92, p.name); assert.ok(/\d/.test(p.address), p.address); }
  const at = (kind, lng, lat) => nearest(kind, ...toLocal(lng, lat)).name; assert.equal(at('police', -73.9857, 40.7484), 'Midtown South Precinct'); assert.equal(at('police', -73.985, 40.7625), 'Midtown North Precinct'); assert.equal(at('hospital', -73.9857, 40.7484), 'NYU Langone Tisch Hospital'); assert.equal(at('police', -73.98, 40.575), '60th Precinct'); assert.equal(at('hospital', -73.98, 40.575), 'South Brooklyn Health');
});
