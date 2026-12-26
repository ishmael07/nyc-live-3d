// Jobs: somebody plays every single one from start to end, in a made-up city; and the small rules one by one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, playJob, JOBS } from './lib/player.mjs';
import { toLocal } from '../src/geo.js';
import { WORK } from '../src/walk/play/jobs/work.js';
import { RACE } from '../src/walk/play/jobs/race.js';
import { STORY, MAIL } from '../src/walk/play/jobs/story.js';
import { fare } from '../src/walk/play/jobs/context.js';
import { sees, lensOf, recognise, SIGHTS } from '../src/walk/play/jobs/photo.js';
import { notice } from '../src/walk/play/jobs/tail.js';
import { sail } from '../src/walk/play/jobs/boat.js';
import { gates, track } from '../src/walk/play/jobs/ground.js';
import { CREW } from '../src/walk/play/jobs/looks.js';
import { PEOPLE } from '../src/walk/play/jobs/people.js';
import { wardrobe } from '../src/walk/people/cast.js';
import { sunrise, SPOT } from '../src/walk/play/jobs/spots.js';
const X = (lng) => toLocal(lng, 40.7)[0], Y = (lat) => toLocal(-74, lat)[1], harbor = (x, y) => x < X(-74.0179) && x > X(-74.0722) && y < Y(40.70) && y > Y(40.62), bad = /undefined|NaN|\[object|null|function/;
const at = (C, p) => { const [x, y] = toLocal(p[0], p[1]); C.me.x = x; C.me.y = y; };
const clean = (C) => { for (const t of C.texts) assert.ok(!bad.test(t), t); };

for (const j of STORY) test(`chapter ${j.n}: ${j.title}`, async () => {
  const C = city({ wet: harbor }); for (const k of STORY) if (k.n < j.n) C.store.data.jobs.done[k.id] = { n: 1, stars: 3 }; at(C, j.at.x == null ? j.at : [-73.99, 40.74]); C.live.trains.set('x', {}); const r = await playJob(C, j.id); if (process.env.TALK) console.log([...new Set(C.texts)].join('\n')); assert.ok(r.won, `${JSON.stringify({ ...r, step: r.step && { do: r.step.do, who: r.step.who, goal: String(r.step.goal) }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); assert.ok(!C.texts.includes('! stolen'), 'nobody has to steal for a job'); assert.deepEqual(r.lost, []); assert.ok(r.pay > 0); clean(C); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars);
});
for (const j of WORK) test(`work: ${j.title}`, async () => { const C = city(); at(C, [-73.9857, 40.7484]); const r = await playJob(C, j.id); if (process.env.TALK) console.log(C.texts.join('\n')); assert.ok(r.won, `${JSON.stringify({ ...r, step: r.step && { do: r.step.do, goal: String(r.step.goal) }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); assert.deepEqual(r.lost, []); clean(C); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars, r.pay); assert.ok(!C.texts.includes('! stolen')); });
for (const j of RACE) test(`race: ${j.title}`, async () => { const C = city(), q = j.at(C.J); C.me.x = q.x + 60; C.me.y = q.y + 8; if (j.id === 'race-seven') C.live.add('7', ['710', '709', '708', '707', '706', '705'], C.live.now() + 95); const r = await playJob(C, j.id); assert.ok(r.won || (j.rivals && r.lost.length), `${JSON.stringify({ ...r, step: r.step && { do: r.step.do }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); clean(C); assert.ok(r.steps.has('race')); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars, r.pay); assert.ok(!C.texts.includes('! stolen')); });

test('every job knows who, what and how much; ids are unique, letters lead to chapters that exist', () => {
  const ids = new Set(JOBS.map((j) => j.id)); assert.equal(ids.size, JOBS.length); assert.equal(STORY.length, 12); for (const j of JOBS) { assert.ok(j.title && j.text && j.text.length < 220 && j.worth, j.id); assert.ok(typeof j.pay === 'number' || typeof j.pay === 'function', j.id); for (const a of j.after || []) assert.ok(ids.has(a)); }
  for (const m of MAIL) { assert.ok(!m.when || ids.has(m.when), m.id); assert.ok(!m.next || ids.has(m.next), m.id); } for (const j of STORY) assert.ok(MAIL.some((m) => m.next === j.id), `nobody writes about ${j.id}`);
});
test('a mistake costs a checkpoint, not the job: the cake breaks, one tries again and arrives', async () => {
  const C = city({ wet: harbor }); C.store.data.jobs.done.c1 = { n: 1, stars: 1 }; at(C, STORY[1].at); let hits = 0; const r = await playJob(C, 'c2', { clumsy(c, out) { const s = c.play.jobs.engine.step; if (!out.lost.length && s?.do === 'go' && s.time && c.play.vehicle && ++hits % 30 === 0) c.play.emit('crash', { car: c.play.vehicle, speed: 9, with: 'wall' }); } }); assert.equal(r.lost.length, 1); assert.match(r.lost[0], /cake/); assert.ok(r.won); clean(C);
});
test('what is running survives a reload and a jump across the city', async () => {
  const C = city(); at(C, [-73.9857, 40.7484]); await playJob(C, 'dog', { stop: (o) => o.steps.has('wait') }); // leaving it on purpose forgets it
  assert.equal(C.store.data.jobs.run, undefined); const p = playJob(C, 'van', { stop: () => C.play.jobs.engine.data === 1 }); void p; for (let i = 0; i < 400 && !C.store.data.jobs.run?.i; i++) await new Promise((ok) => setImmediate(ok)); const run = JSON.parse(JSON.stringify(C.store.data.jobs.run)); assert.equal(run.id, 'van'); assert.ok(run.i > 0); C.store.save();
  const B = city({ box: C.box }); assert.equal(B.store.data.jobs.run.id, 'van'); assert.deepEqual(B.store.data.jobs.run.data.drops, run.data.drops); const r = await playJob(B, 'van'); assert.ok(r.won, JSON.stringify(r.lost)); assert.equal(B.store.data.jobs.run, undefined);
});

// ---------------------------------------------------------------- the small rules
test('the meter is the real one: $3 to start, 70 cents a fifth of a mile, and what the city adds', () => {
  assert.equal(fare({ metres: 0 }), 450); assert.equal(fare({ metres: 1609.35 }), 450 + 5 * 70); assert.equal(fare({ metres: 1609.35, slow: 180 }), 450 + 8 * 70);
  assert.equal(fare({ hour: 17 }) - fare({ hour: 12 }), 250); assert.equal(fare({ hour: 17, weekday: false }), fare({ hour: 12 })); assert.equal(fare({ hour: 23 }) - fare({ hour: 12 }), 100); assert.equal(fare({ south96: true, south60: true }) - fare({}), 325); assert.equal(fare({ jfk: true, metres: 9 }), 7150);
});
test('a picture counts when the thing is in it: right side, near enough, not from below its belt, not behind a wall', () => {
  const s = SIGHTS.flatiron || Object.values(SIGHTS)[0], from = s.from, d = Math.hypot(s.x - from.x, s.y - from.y), P = { x: from.x, y: from.y, z: 1.7, yaw: Math.atan2(s.y - from.y, s.x - from.x), pitch: Math.atan2(Math.min(s.high * 0.5, d * 0.5), d), fov: 60, aspect: 1.6 };
  assert.ok(sees(s, P)[0], sees(s, P)[1]); assert.ok(!sees(s, { ...P, yaw: P.yaw + 2 })[0]); assert.ok(!sees(s, { ...P, pitch: -1 })[0]); assert.ok(!sees(s, { ...P, x: P.x - Math.cos(P.yaw) * 9000, y: P.y - Math.sin(P.yaw) * 9000 })[0]); assert.equal(recognise(P)?.key, s.key);
  for (const q of Object.values(SIGHTS)) { const D = Math.hypot(q.x - q.from.x, q.y - q.from.y); assert.ok(D < q.far, `${q.key} cannot be photographed from where one is sent`); assert.ok(q.fact.length > 30 && /[.!]$/.test(q.fact), q.key); }
  const e = new Array(16).fill(0); e[8] = -1; e[12] = 5; const L = lensOf({ matrixWorld: { elements: e }, fov: 60, aspect: 1 }); assert.equal(L.x, 5); assert.ok(Math.abs(L.yaw) < 1e-9);
});
test('whoever is followed notices: near is worse than far, running worse than standing, behind a corner nothing', () => {
  assert.ok(notice(3, {}) > notice(12, {})); assert.ok(notice(8, { speed: 4 }) > notice(8, { speed: 0 })); assert.ok(notice(8, { looking: true }) > notice(8, {})); assert.equal(notice(3, { seen: false, speed: 5 }), 0); assert.ok(notice(8, { busy: true }) <= notice(8, {}));
});
test('the boat: slow to start, slides in a turn, stops at the shore', () => {
  const b = { x: 0, y: 0, h: 0, v: 0, side: 0 }, run = (inp, s, wet = () => true) => { for (let i = 0; i < s * 30; i++) sail(b, inp, 1 / 30, wet); }; run({ gas: 1, turn: 0 }, 2); const v2 = b.v; run({ gas: 1, turn: 0 }, 20); assert.ok(b.v > v2 && b.v < 25, `${b.v}`); assert.ok(b.x > 50); run({ gas: 1, turn: 1 }, 2); assert.ok(Math.abs(b.side) > 0.05, 'no slide'); assert.ok(Math.abs(b.h) > 0.2); for (const k of ['x', 'y', 'h', 'v']) assert.ok(Number.isFinite(b[k])); const x = b.x; b.h = 0; b.side = 0; run({ gas: 1, turn: 0 }, 8, (u) => u < x + 10); assert.ok(b.x < x + 14, 'ran ashore');
});
test('gates stand along the way, evenly, the last one at its end', () => {
  const G = gates([0, 0, 500, 0, 500, 300], 100, 50); assert.ok(G.length >= 7); for (let i = 1; i < G.length; i++) assert.ok(G[i].s > G[i - 1].s); const l = G[G.length - 1]; assert.ok(Math.hypot(l.x - 500, l.y - 300) < 1); assert.ok(Math.abs(G[1].h) < 1e-6); const T = track([0, 0, 10, 0, 10, 10]); assert.equal(T.len, 20); assert.deepEqual([T.at(15).x, T.at(15).y], [10, 5]);
});
test('the sun comes up when it does', () => { assert.equal(sunrise(Date.UTC(2026, 5, 21, 16)), '5:25'); const [h] = sunrise(Date.UTC(2026, 11, 24, 16)).split(':'); assert.equal(h, '7'); for (const [k, p] of Object.entries(SPOT)) if (typeof p[0] === 'number') assert.ok(p[0] < -73.8 && p[0] > -74.1 && p[1] > 40.6 && p[1] < 40.9, k); });
test('sent home to wait: a job that finds nothing says so and leaves nothing behind', async () => {
  const C = city(), J = C.J; C.walk.store.spot = async () => null; at(C, [-73.9857, 40.7484]); const r = await playJob(C, 'dog'); assert.ok(r.refused); assert.equal(C.play.jobs.now, null); assert.equal(C.store.data.jobs.run, undefined); assert.ok(!C.play.marks.has("job0")); assert.ok(C.texts.some((t) => /Nobody here/.test(t))); void J;
});
test('without cars, bikes, rooms and police there is still enough to do, and nobody hears of what is missing', () => {
  const C = city({ parts: { car: false, bike: false, law: false } }), L = C.play.jobs.list.map((q) => q.id); assert.ok(L.includes('c1') && L.includes('dog') && L.includes('tour') && L.includes('lost') && L.includes('courier')); assert.ok(!L.includes('van') && !L.includes('cab')); for (let i = 0; i < 200; i++) C.tick(0.1); clean(C);
  // the chain does not stop at a chapter that needs what is not there
  for (const id of ['c1', 'c2', 'c3', 'c4']) C.store.data.jobs.done[id] = { n: 1, stars: 1 }; const n = C.play.jobs.list.find((q) => q.next); assert.ok(n && n.id !== 'c5', n?.id);
});
test('leaving the walk and coming back: the job goes on, nobody from the scene is left over', async () => {
  const C = city(); at(C, STORY[0].at); const p = playJob(C, 'c1', { stop: (o) => o.steps.has('buy') && !(o.hop = o.hop || 0) && (o.hop = 1) }); await p; const J = C.play.jobs; assert.equal(J.now, null); await J.start('dog'); for (let i = 0; i < 20; i++) C.tick(0.1); assert.ok(J.now); J.reset(); for (let i = 0; i < 20; i++) C.tick(0.1); assert.ok(J.now); assert.equal(J.scene, null); J.quit(); assert.equal(C.play.marks.get('job0'), undefined);
});
test('people of the story always look the same, in January and in July, and their looks can travel to a worker', () => {
  for (const warm of [false, true]) { const L = CREW.filter((l) => l.id.endsWith('-warm') === warm); assert.deepEqual(L.map((l) => l.duty).sort(), Object.keys(PEOPLE).sort()); for (const l of L) { structuredClone(l); const W = wardrobe(l, 4, Math.random); for (const w of W) { assert.deepEqual([...w], [...W[0]]); assert.equal(w.length, 8); assert.equal(w.face.length, 20); assert.ok(w.bag); for (const c of w) assert.match(c[0], /^#[0-9a-f]{6}$/); } assert.ok(L.filter(PEOPLE[l.duty].look).length === 1); } }
});
test('after a job the light is what it was, unless somebody chose another hour meanwhile', async () => {
  const j = STORY.find((q) => q.light === 'night'); for (const mine of [null, 'h9.00']) { const C = city({ wet: harbor }), app = C.play.app; for (const k of STORY) if (k.n < j.n) C.store.data.jobs.done[k.id] = { n: 1, stars: 3 }; at(C, j.at?.x == null && j.at ? j.at : [-73.99, 40.74]); app.lightMode('golden'); assert.ok(await C.play.jobs.start(j.id)); assert.equal(app.lightMode(), 'night'); if (mine) app.lightMode(mine); C.play.jobs.quit(); assert.equal(app.lightMode(), mine || 'golden'); }
});
