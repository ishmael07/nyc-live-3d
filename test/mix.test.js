// Forty models, of which most are not made yet (fixtures/models.mjs makes them up): who drives what and where, and that a phone never has more than a handful of them in memory while nobody sees a car change into another one.
import test from 'node:test';
import assert from 'node:assert/strict';
import './fixtures/models.mjs';
import { all, before } from './fixtures/models.mjs';
import * as THREE from 'three';
globalThis.document ||= { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: () => true }) }) }; // pictures that nobody looks at

const { MODELS, likeness, unlike, sortOf } = await import('../src/walk/cars/models.js'), { STAND, REGISTRY, columnAt, privateCar, hiredCar, shares, lists, SPICE } = await import('../src/walk/cars/mix.js'), { lines, dealt, modelOf, numbersOf, carOf, specOf } = await import('../src/walk/cars/kinds.js');
const { TYPES, dims, looks } = await import('../src/walk/cars.js'), { createFleet } = await import('../src/walk/cars/fleet.js'), { coat } = await import('../src/walk/cars/paint.js'), { toLocal } = await import('../src/geo.js'), P = await import('../src/walk/play/car/physics.js'), { MOTORS, motorOf, hornOf } = await import('../src/audio/motors.js');
await import('../src/walk/play/law/bodies.js'); // the ambulance and the fire engine
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647, column = (n) => REGISTRY.columns.indexOf(n);
const many = (c, n = 60000, o = {}) => { const rnd = dice(11 + c), N = {}; for (let i = 0; i < n; i++) { const [m] = privateCar(c, rnd(), rnd(), o); N[m] = (N[m] || 0) + 100 / n; } return (m) => N[m] || 0; };

test('every make and body that is counted has somebody who stands for it, and every model has its numbers', () => {
  for (const k of [...Object.keys(REGISTRY.cars), ...Object.keys(REGISTRY.hire)]) assert.ok(STAND[k], k); for (const [k, L] of Object.entries(STAND)) for (const [n] of L) assert.ok(MODELS[n], `${k}: ${n}`); assert.ok(all.length >= 40, `${all.length} models`);
  for (const [n, M] of Object.entries(MODELS)) { assert.ok(TYPES[M.t], n); assert.ok(M.motor.every((q) => MOTORS[q]), `${n}: ${M.motor}`); assert.ok(M.size[0] > 3.5 && M.size[0] < 7 && M.kg > 1000 && M.hp > 90 && M.top > 30, n); if (M.cls !== 'work') { assert.equal(modelOf(...carOf(n, 0.5)), n); assert.ok(numbersOf(n).length >= 8, `${n}: ${numbersOf(n).length} numbers`); assert.ok(Math.abs(TYPES[M.t].len - M.size[0]) < 1.1, `${n} is no ${TYPES[M.t].name}`); } }
  for (const L of [lines(all), lines(before)]) for (const t of TYPES.keys()) { if (t === 18) continue; const D = dealt(L[t], all.filter((n) => L[t].some(([q]) => q === n))); assert.ok(D?.length === 256 && D.every(Boolean), `${TYPES[t].name}`); }
});
test('what the game calls a car names no maker', () => {
  const makers = /honda|toyota|nissan|bmw|merc|benz|audi|ford|jeep|tesla|porsche|lambo|acura|lexus|subaru|chevr|dodge|lincoln|mustang|civic|accord|camry|explorer|tahoe|urus|hurac|911|cyber/i; for (const [n, M] of Object.entries(MODELS)) { assert.ok(M.word && !makers.test(M.word), `${n}: ${M.word}`); assert.ok(M.word === M.word.trim() && M.word.length < 20); }
});
test('the streets follow the register, with a handful of cars on top that one turns round for: everywhere some, more where the money is', () => {
  const ues = many(column('uppereast')), soho = many(column('downtown')), bronx = many(column('bronx')), queens = many(column('queens')), will = many(column('williamsburg'));
  assert.ok(ues('p911') + ues('cayenne') > 4 && ues('p911') + ues('cayenne') < 8, `Upper East Side: ${ues('p911')} and ${ues('cayenne')} of a hundred`); assert.ok(bronx('p911') + bronx('cayenne') < 3.5); assert.ok(soho('p911') > 1.8 * bronx('p911')); assert.ok(will('p911') > bronx('p911'));
  for (const [q, lo, hi] of [[ues, 3, 5], [soho, 3, 5], [bronx, 1.5, 3.5], [queens, 1.5, 3.5]]) { const s = q('huracan') + q('urus'); assert.ok(s >= lo && s <= hi, `${s} of a hundred`); } assert.ok(will('huracan') + will('urus') > bronx('huracan') + bronx('urus'));
  for (const q of [ues, bronx, queens]) { const tall = all.filter((n) => ['small', 'large'].includes(MODELS[n].cls)).reduce((s, n) => s + q(n), 0); assert.ok(tall > 44 && tall < 60, `${tall} of a hundred with a tail gate`); } assert.ok(bronx('crv') > 5 && bronx('civic') > 4 && bronx('rangerover') < ues('rangerover') / 3);
  for (const c of REGISTRY.columns.keys()) { const q = many(c, 20000), L = lists(all).at[c], T = L.reduce((s, r) => s + r[1], 0), honda = L.filter((r) => r[0] === 'HONDA').reduce((s, r) => s + r[1], 0) / T * 100, mine = q('crv') + q('civic') + q('accord'); assert.ok(Math.abs(honda - mine) < honda * 0.5 + 1, `${REGISTRY.columns[c]}: ${honda} Hondas, ${mine} drawn`); }
  const rnd = dice(5), N = {}; for (let i = 0; i < 20000; i++) { const [m] = hiredCar(rnd(), rnd()); N[m] = (N[m] || 0) + 1; } assert.ok(!N.huracan && !N.p911 && N.camry > 500 && N.highlander > 500, JSON.stringify(N));
  for (const c of REGISTRY.columns.keys()) { const q = many(c, 20000), sum = (...L) => L.reduce((s, n) => s + q(n), 0), k = many(c, 20000, { kerb: true }), n = REGISTRY.columns[c]; assert.ok(q('crv') < 8 && q('camry') < 4 && q('crv') + q('camry') < 10.5, `${n}: not every other car is a CR-V or a Camry`); assert.ok(sum('integra', 'tlx', 'mdx', 'nsx') > 8, `${n}: Acuras`); assert.ok(sum('mustang', 'm4', 'corvette', 'p911', 'nsx', 'f488', 'huracan') > 11, `${n}: sports cars`); assert.ok(k('urus') < 5 && ['huracan', 'f488', 'nsx', 'corvette', 'p911', 'm4', 'mustang'].reduce((s, m) => s + k(m), 0) > 4, `${n}: some of them parked`); }
  const S = shares(all); assert.ok(Math.abs(Object.values(S).reduce((a, b) => a + b) - 1) < 1e-6);
});
test('places and their neighbourhoods', () => {
  for (const [n, lng, lat] of [['uppereast', -73.96, 40.774], ['downtown', -74.0, 40.7235], ['downtown', -74.009, 40.718], ['williamsburg', -73.957, 40.717], ['manhattan', -73.985, 40.757], ['uptown', -73.945, 40.81], ['bronx', -73.9, 40.85], ['riverdale', -73.908, 40.895], ['queens', -73.88, 40.75], ['flushing', -73.83, 40.76], ['brooklyn', -74.03, 40.63], ['statenisland', -74.12, 40.6]]) assert.equal(REGISTRY.columns[columnAt(...toLocal(lng, lat))], n);
});
test('a parked car of the extra ones has the height and the paint of the one it stands for: the map from above knows no more of it', () => {
  const rnd = dice(3), low = (n) => ['sedan', 'coupe', 'sports'].includes(MODELS[n].cls), plain = all.filter((n) => !SPICE.some(([m]) => m === n)); let other = 0; assert.ok(plain.length > 15);
  for (let i = 0; i < 4000; i++) { const r = rnd(), q = rnd(), c = i % 15, [n, make] = privateCar(c, r, q, { kerb: true }), rows = lists(all).at[c].find((l) => l[0] === make && l[2].some(([m]) => m === n)) ? 0 : lists(all).at[c].filter((l) => l[0] === make); if (!rows) continue; other++; assert.ok(rows.some((l) => l[2].some(([m]) => low(m) === low(n))), `${n} for a ${make}`); } assert.ok(other > 400, `${other}`);
});
test('a car is the same for everybody and for ever, and without a model its likeness takes the place', () => {
  const a = [...privateCar(3, 0.3331, 0.7713)], b = [...privateCar(3, 0.3331, 0.7713)]; assert.deepEqual(a, b); for (const t of [0, 1, 6, 2, 3]) for (let no = 0; no < 256; no += 17) assert.equal(modelOf(t, no), modelOf(t, no));
  const old = many(column('uppereast'), 20000, { have: before }); for (const n of all) if (!before.includes(n)) assert.equal(old(n), 0, n); assert.ok(old('suv') + old('patrol') + old('wagon') > 34);
  assert.equal(likeness('p911', all.filter((n) => n !== 'p911')), 'nsx'); assert.ok(['small', 'large'].includes(MODELS[likeness('crv', before)].cls)); assert.equal(likeness('van', all.filter((n) => n !== 'van')), null, 'nobody stands in for a van'); for (const x of all) for (const y of all) assert.equal(unlike(x, y), unlike(y, x));
  for (const n of ['rav4', 'camry', 'mkz', 'suv']) for (const t of [2, 3, 7]) assert.ok(TYPES[carOf(n, 0.4, t)[0]].taxi, `a yellow ${n} stays a cab`); assert.equal(modelOf(2, 9), 'rav4'); let c = 0; for (let no = 0; no < 256; no++) c += modelOf(3, no) === 'camry'; assert.ok(c > 180);
});
test('paint follows what is counted of a make', () => {
  const part = (make, hired) => { let dark = 0, loud = 0; for (let i = 0; i < 2000; i++) { const c = coat(make, (i + 0.5) / 2000, hired), l = c.r + c.g + c.b; if (l < 0.03) dark++; if (Math.max(c.r, c.g, c.b) > 0.25 && Math.min(c.r, c.g, c.b) < 0.05 && c.r > c.b * 5 && c.g > 0.06 || c.g > c.r * 3) loud++; } return [dark / 20, loud / 20]; };
  assert.ok(Math.abs(part('HONDA')[0] - 19) < 4, `${part('HONDA')}`); assert.ok(part('ME/BE')[0] > 27); assert.ok(part('LAMBO')[1] > 10 && part('HONDA')[1] < 4, `${part('LAMBO')} ${part('HONDA')}`); assert.ok(part('TOYOT', true)[0] > 38, 'a called car is often black'); assert.ok(coat('NOBODY', 0.999) && coat('NOBODY', 0));
});
test('they drive as what they are', () => {
  const car = (n) => { const [t, no] = carOf(n, 0.3), B = dims(t, no); return { t, no, x: 0, y: 0, z: 0, h: 0, v: 0, len: B.len, w: B.w, r: B.r, steer: 0 }; }, W = {}, sixty = (n) => { const c = car(n); P.body(c); c.b.on = true; for (let i = 1; i < 60 * 25; i++) { P.drive(c, { gas: 1 }, P.STEP, W); if (c.v > 26.8) return i * P.STEP; } return 99; };
  const s = Object.fromEntries(['civic', 'rav4', 'mustang', 'p911', 'huracan', 'urus', 'tesla', 'prius'].map((n) => [n, sixty(n)])); assert.ok(s.huracan < 4.4 && s.p911 < 5.6 && s.mustang < 6.6 && s.rav4 > 7.5 && s.rav4 < 10.5 && s.prius > 9.5 && s.civic > 7.5, JSON.stringify(s));
  assert.ok(P.numbersOf(car('huracan')).grip > P.numbersOf(car('rav4')).grip + 0.25); assert.ok(P.numbersOf(car('huracan')).top > 85); assert.equal(P.numbersOf({ t: 4, no: 3 }), P.KINDS[4], 'a van keeps its own'); assert.equal(P.numbersOf({ t: 0 }), P.KINDS[0]); assert.ok(P.numbersOf({ t: 2, no: 3 }).soft > P.numbersOf(car('rav4')).soft, 'a cab has tired springs');
  assert.deepEqual(['huracan', 'p911', 'mustang', 'tesla'].map((n) => motorOf(...carOf(n, 0.3))), ['v10', 'flat6', 'muscle8', 'electric']); assert.ok(MOTORS.v10.red > MOTORS.four.red && MOTORS.v10.loud > MOTORS.four.loud); assert.ok(hornOf(...carOf('p911', 0)).f.length >= 2); assert.equal(specOf(...carOf('gwagen', 0)).word, 'boxy luxury SUV');
});
// ---------------------------------------------------------------- memory
const lod = () => { const g = new THREE.BoxGeometry(); g.setAttribute('kit', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); g.userData.parts = { solid: [0, 24], glass: [24, 12] }; return g; };
/** A walk past parked cars and through traffic, with files that are only counted. */
async function walk(low, seconds, { place = 'uppereast', count = 260, speed = 6, seen } = {}) {
  const asked = [], alive = new Set(), forgotten = [], F = createFleet({ group: new THREE.Group(), low, files: { loadModel: async (f) => { asked.push(f); return { lods: [lod(), lod(), lod(), lod()] }; }, loadPicture: async (r, f) => { asked.push(f); const t = new THREE.Texture(); alive.add(t); t.addEventListener('dispose', () => alive.delete(t)); return t; }, forget: (f) => forgotten.push(f) } }); F.renderer = {};
  const rnd = dice(77), cars = []; for (let i = 0; i < count; i++) { const u = rnd(), [n] = privateCar(column(place), rnd(), rnd(), { kerb: true }), [t, no] = u < 0.12 ? [4, 5] : u < 0.16 ? [2 + Math.floor(rnd() * 2), Math.floor(rnd() * 256)] : u < 0.18 ? [8, 1] : carOf(n, rnd()); cars.push({ x: i * 6.4, y: (i % 2) * 9 - 4.5, z: 0, h: 0, t, no, col: coat('*', rnd()), roll: 0, brake: 0, on: 0, hire: 0, look: looks(t, no) + (TYPES[t].taxi ? 512 : 0), steer: 0, dip: 0, lean: 0, sig: 0 }); }
  const cam = new THREE.PerspectiveCamera(50); let most = 0, bare = 0, shown = 0, changed = 0, own = 0, by = 0, dt = 1 / 30; const slotsSeen = new Set(); for (let i = 0; i < seconds * 30; i++) {
    cam.position.set(Math.min(i * dt * speed, count * 6.4 - 60), 0, 1.7); F.begin(cam, dt); const was = cars.map((c) => (c.seen === undefined ? null : [c.as, c.seen, c.lv])); for (const [k, c] of cars.entries()) { const dx = c.x - cam.position.x; if (Math.abs(dx) > 200) continue; const d2 = dx * dx + c.y * c.y; if (dx < -3) { F.pass(c, d2); continue; } if (!F.put(c, false)) { bare++; continue; } shown++; if (d2 < 2500) { by++; if (c.as === modelOf(c.t, c.no)) own++; } if (was[k] && was[k][1] === c.seen - 1 && was[k][0] !== c.as && !(was[k][2] === 3 && sortOf(was[k][0]) === sortOf(c.as))) changed++; } F.end(); const n = [...F.models.values()].filter((M) => M.slot).length; for (const M of F.models.values()) if (M.slot) slotsSeen.add(M.name); most = Math.max(most, n, [...F.models.values()].filter((M) => M.ready || M.got || M.asked).length); assert.ok(alive.size <= n + 3, `${alive.size} pictures of ${n} models`); if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0)); seen?.(F, cars, cam);
  }
  const files = asked.length, kinds = slotsSeen.size; F.dispose(); assert.equal(alive.size, 0, 'nothing stays behind'); return { most, bare: bare / (bare + shown), own: own / by, changed, files, kinds, forgotten: forgotten.length };
}
test('never more than twenty-two models at once (thirteen on a phone), however far one goes, and nobody sees a car change', async () => {
  const a = await walk(false, 200), b = await walk(true, 200); console.log('# walk high', a, 'low', b); assert.ok(a.most <= 22 && b.most <= 13, `${a.most} and ${b.most}`); assert.ok(a.kinds > 22 && b.kinds > 13, `${a.kinds} and ${b.kinds} in all: the places change hands`); assert.ok(a.forgotten > 0 && b.forgotten > 0); assert.equal(a.changed, 0); assert.equal(b.changed, 0); assert.ok(a.bare < 0.03 && b.bare < 0.05, `${a.bare} and ${b.bare} without a model`); assert.ok(a.own > 0.4 && b.own > 0.3, `${a.own} are drawn as what they are`);
});
test('standing still, nothing is fetched after a while, and what is there stays there', async () => {
  let at = 0, files = [], n = 0; const a = await walk(false, 260, { speed: 0, count: 90, seen: (F) => { if (++n === 200 * 30) files = [...F.models.values()].filter((M) => M.ready).map((M) => M.name); if (n === 259 * 30) at = [...F.models.values()].filter((M) => M.ready).map((M) => M.name); } }); assert.deepEqual(at.sort(), files.sort()); assert.ok(files.length <= 22);
});
