// What people wear follows the air of the day: no winter coat in the heat, no bare arms in the frost, and when the weather turns while one plays those out of sight come back rightly dressed, those in view keep their things.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
import { airOf, comfort, fits, level, nearest, off, suits } from '../src/walk/people/clothes.js';
import { EVERYBODY, YOU, crowd, dressed, part, rota } from '../src/walk/people/cast.js';
import { LOOKS } from '../src/walk/people/looks.js';
import { onDuty } from '../src/walk/play/law/uniform.js';
import { is } from '../src/walk/play/jobs/looks.js';
import { COATS } from '../src/walk/people/company.js';

const { createPeople } = await import('../src/walk/people/index.js'), THICK = ['coat', 'parka', 'puffer'], day = (T, o = {}) => ({ T, wet: 0, sun: 1, ...o }), rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), warmly = (l) => THICK.includes(l.top) || l.gloves || l.scarf || l.hat === 'beanie';
test('each look knows the air it is made for', () => {
  for (const l of LOOKS) { const [a, b] = comfort(l); assert.ok(b - a >= 5, `${l.id}: ${a} to ${b}`); } const by = (o) => comfort({ top: 'jacket', ...o }); assert.ok(by({ gloves: 1 })[1] < by({})[1]); assert.ok(off({ top: 'parka' }, 34) > 20); assert.ok(off({ top: 'tee' }, 0) < -15); assert.equal(off({ top: 'tee' }, 34), 0);
  const hood = { top: 'hoodie', hood: 2 }, dark = { top: 'tee', shades: 1 }; assert.ok(suits(hood, day(12, { wet: 1 })) > 10 * suits(hood, day(12))); assert.ok(!fits(hood, day(12))); assert.ok(fits(hood, day(12, { wet: 1 }))); assert.ok(suits(dark, day(28)) > 1); assert.ok(suits(dark, day(28, { sun: 0 })) < 0.05); assert.ok(!fits(dark, day(28, { sun: 0 })));
  const w = { temp: 7, rain: 1, snow: 0, cloud: 0.9 }; assert.deepEqual(airOf(w, 0), { T: 7, wet: 1, sun: 0 }); assert.equal(airOf({ temp: 3, rain: 0, snow: 0, cloud: 0 }, 1).sun, 0);
});
test('from ten below to thirty eight there are enough people who are dressed for it, women and men, old and young', () => {
  for (let T = -10; T <= 38; T += 2) { const O = rota(EVERYBODY, 14, { hour: 13, air: day(T) }, rng(T + 99)), L = O.map((i) => EVERYBODY[i]); assert.ok(O.length >= 12, `${T}: ${O.length}`); assert.ok(L.filter((l) => l.female).length >= 4 && L.filter((l) => !l.female).length >= 4, `${T}`); for (const l of L) { assert.ok(Math.abs(off(l, T)) < 7, `${l.id} at ${T}`); if (T >= 20) assert.ok(!warmly(l), `${l.id} at ${T}`); if (T < 6) assert.ok(!['tee', 'shirt'].includes(l.top) && l.bottom !== 'shorts', `${l.id} at ${T}`); } }
});
test('whoever has a part comes in something for the cold and for the heat, and there is always somebody to play it', () => {
  const all = EVERYBODY.map((_, i) => i); for (const [k, sex] of [['police', true], ['police', false], ['medic', true], ['medic', false]]) { const S = all.filter((i) => onDuty(k, sex)(EVERYBODY[i])); for (const T of [-5, 32]) for (const i of nearest(EVERYBODY, S, day(T))) assert.ok(T < 0 ? warmly(EVERYBODY[i]) || EVERYBODY[i].top === 'jacket' : !warmly(EVERYBODY[i]), `${EVERYBODY[i].id} at ${T}`); }
  for (const who of ['roz', 'teddy', 'imani', 'vic', 'lou', 'pell', 'jo', 'may', 'vendor', 'doorman', 'music', 'crossing']) { const S = all.filter((i) => is(who)(EVERYBODY[i])), hot = nearest(EVERYBODY, S, day(33)), cold = nearest(EVERYBODY, S, day(-3)); assert.ok(hot.length && cold.length, who); for (const i of hot) assert.ok(!warmly(EVERYBODY[i]) || EVERYBODY[i].hat === 'beanie' && EVERYBODY[i].top === 'shirt', `${EVERYBODY[i].id} in the heat`); assert.ok(part(who)?.duty === who); }
  assert.equal(part(null), null); assert.equal(part('nobody'), null); for (let m = 0; m < 12; m++) assert.ok(crowd(m).some((l) => l.duty === 'fire'));
});
test('you yourself: a coat in the cold, none in the heat, always your own face, and what you have bought stays on', () => {
  assert.equal(level('', 2), 'cold'); assert.equal(level('', 15), 'mild'); assert.equal(level('', 30), 'hot'); assert.equal(level('cold', 11.8), 'cold'); assert.equal(level('hot', 18.2), 'hot'); assert.equal(level('hot', 15), 'mild');
  for (const y of YOU) { const look = (d) => LOOKS.find((l) => l.file === dressed(y, d).body), cold = look('cold'), hot = look('hot'); assert.ok(THICK.includes(cold.top) || cold.top === 'jacket', `${y.name}: ${cold.id} in the cold`); assert.ok(['tee', 'shirt'].includes(hot.top) && !warmly(hot), `${y.name}: ${hot.id} in the heat`); for (const d of ['cold', 'mild', 'hot']) { const D = dressed(y, d); assert.equal(D.base, y.body.base); assert.equal(D.build, y.body.build); assert.equal(LOOKS.find((l) => l.file === D.head).base, y.body.base, `${y.name} keeps his face`); }
    const bought = { ...y, look: { ...y.look, top: 'coat' }, cols: Object.assign([...y.cols], { 2: ['#123456'], bag: y.cols.bag }) }; assert.equal(LOOKS.find((l) => l.file === dressed(bought, 'hot').body).top, 'coat'); }
});
test('dogs have coats of dogs: nothing glows orange', () => { for (const h of COATS) { const c = [h >> 16, (h >> 8) & 255, h & 255], hi = Math.max(...c), lo = Math.min(...c); assert.ok((hi - lo) / Math.max(hi, 60) < 0.56, h.toString(16)); assert.ok(hi - lo < 64, h.toString(16)); } });

const W = await city(-74.0107, 40.7069), view = { weather: { temp: 0, rain: 0, snow: 0, cloud: 0 }, melt() {} }, idle = () => {};
const P = createPeople({ streets: W.streets, me: Object.assign(W.me, { mode: 'idle', vx: 0, vy: 0, vz: 0 }), quality: 'high', view, traffic: W.traffic, prefs: { me: 0 }, env: W.env, tunnel: { group: { visible: false }, folk: [], stations: { simple: idle } }, vehicles: { setFolk: idle }, inside: { state: null, world: W.streets, gates: [] } });
let now = 1.8e12, t = 100; const run = (s, each) => { for (let i = 0; i < s * 30; i++) { now += 1000 / 30; t += 1 / 30; each?.(); P.update({ dt: 1 / 30, now, t, player: W.me, env: W.env, weather: view.weather, camera: null }, false); for (const p of P.walkers.list) p.gone = p.leave ? Math.min(1, p.gone + 0.2) : Math.max(0, p.gone - 0.2); } }, lookOf = (p) => EVERYBODY[p.look], street = () => [...P.walkers.list, ...P.scenes.list];
test('summer comes while one plays: who is out of sight has changed within seconds, who is in view has not, and nobody is left in a coat once he has been out of sight', () => {
  P.walkers.clock = 13; run(6); let L = street(); assert.ok(L.length > 30, `${L.length} people`); for (const p of L) assert.ok(Math.abs(off(lookOf(p), 0)) < 8, `${lookOf(p).id} at 0 degrees`); assert.ok(L.filter((p) => warmly(lookOf(p))).length > L.length * 0.6);
  const watched = L.filter((_, i) => i % 3 === 0), before = new Map(watched.map((p) => [p, `${p.look}/${p.set}`])), stare = () => { for (const p of watched) { p.seen = t; p.eye = 12; } }; view.weather.temp = 33; run(4, stare); let kept = 0; for (const p of watched) if (!p.dead) { kept++; assert.equal(`${p.look}/${p.set}`, before.get(p), 'changed before our eyes'); } assert.ok(kept > 5);
  L = street().filter((p) => !watched.includes(p)); const thick = L.filter((p) => warmly(lookOf(p))); assert.ok(L.length > 15); assert.deepEqual(thick.map((p) => lookOf(p).id), [], 'still in winter things'); for (const p of watched) p.eye = 1e9; /* you have walked on */ run(3); assert.deepEqual(street().filter((p) => warmly(lookOf(p))).map((p) => lookOf(p).id), [], 'and those who were in view follow');
  for (const p of street()) { assert.equal(!!p.female, !!lookOf(p).female); assert.equal(p.build, lookOf(p).build); assert.equal(Math.floor(p.set / 14), p.look, 'the colours belong to the clothes'); }
});
test('and back: the frost returns, the coats return; every part finds somebody in every weather, frame after frame', () => {
  view.weather.temp = -4; view.weather.snow = 1; run(5); assert.deepEqual(street().filter((p) => ['tee', 'shirt'].includes(lookOf(p).top)).map((p) => lookOf(p).id), []); for (const T of [-4, 12, 30, 5]) { view.weather.temp = T; run(0.2); for (const d of new Set(EVERYBODY.map((l) => l.duty).filter(Boolean))) { const p = P.make(0.37, is(d)); assert.equal(lookOf(p).duty, d); } for (let i = 0; i < 40; i++) assert.ok(lookOf(P.make(i / 40, (l) => !l.bag))); }
  view.weather.snow = 0; view.weather.temp = 30; run(1); const a = P.make(0.2212), b = P.make(0.2212); assert.equal(a.look, b.look, 'the same number is the same person'); assert.ok(lookOf(P.make(0.5, null, true)).top !== 'parka');
});
test('a cloudburst in July brings umbrellas and no winter hoods', () => { view.weather.temp = 24; view.weather.rain = 1; run(10); assert.deepEqual(street().filter((p) => warmly(lookOf(p)) || p.hood).map((p) => lookOf(p).id), []); assert.ok(P.walkers.list.filter((p) => p.open > 0.9).length > 5); view.weather.rain = 0; run(4); });
test('rain: some have their hoods up, and they are down again soon after it; umbrellas go by the clock and not by the pictures', () => {
  view.weather.temp = 5; view.weather.rain = 1; run(12); const up = street().filter((p) => p.hood).length; assert.ok(up > 1, `${up} hoods`); assert.ok(P.walkers.list.filter((p) => p.open > 0.9).length > 5); view.weather.rain = 0; run(5); assert.equal(street().filter((p) => p.hood).length, 0); assert.equal(street().filter((p) => p.open > 0.05).length, 0, 'umbrellas'); view.weather.rain = 1; for (let i = 0; i < 10; i++) { now += 500; t += 0.5; P.update({ dt: 0.5, now, t, player: W.me, env: W.env, weather: view.weather, camera: null }, false); } assert.ok(P.walkers.list.filter((p) => p.open > 0.9).length > 5, 'two pictures a second: up within five seconds'); view.weather.rain = 0; for (let i = 0; i < 10; i++) { now += 500; t += 0.5; P.update({ dt: 0.5, now, t, player: W.me, env: W.env, weather: view.weather, camera: null }, false); } assert.equal(street().filter((p) => p.open > 0.05).length, 0, 'and down within five');
});
test('in mild air nobody new is sent for all the time: once dressed for it, the street is left in peace', () => {
  for (const T of [14, 31]) { view.weather.temp = T; run(3); for (let k = 0; k < 40; k++) { const L = rota(EVERYBODY, 20, { hour: 13, air: day(T) }, rng(100 + k)); assert.ok(L.length > 8); const bad = L.filter((i) => !fits(EVERYBODY[i], day(T))).length; if (bad) assert.ok(L.length - bad >= 12, `${bad} of ${L.length} would be changed again at ${T} degrees`); } let was = P.about().join(), n = 0; run(15, () => { const q = P.about().join(); if (q !== was) { n++; was = q; } }); assert.ok(n <= 2, `${n} times in 15 s at ${T} degrees`); }
});
test('people go round the low iron fence of a tree, they do not walk through it', () => {
  const x0 = W.me.x, y0 = W.me.y, G = P.walkers.ground, q = [0, 0]; let pits = 0; for (const c of W.streets.chunks.values()) if (c.posts && c.ox) { c.posts.push(x0 + 1.2, y0, 0.72); c.tops[c.posts.length / 3 - 1] = 0.5; pits++; break; } assert.ok(pits); q[0] = x0 + 1.2 + 0.3; q[1] = y0 + 0.1; assert.ok(G.push(q, 0.24)); assert.ok(Math.hypot(q[0] - x0 - 1.2, q[1] - y0) > 0.9);
});
