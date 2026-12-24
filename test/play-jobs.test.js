// Jobs: somebody plays every single one from start to end, in a made-up city; and the small rules one by one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city, playJob, JOBS } from './lib/player.mjs';
import { toLocal } from '../src/geo.js';
import { WORK } from '../src/walk/play/jobs/work.js';
import { RACE } from '../src/walk/play/jobs/race.js';
import { STORY, MAIL } from '../src/walk/play/jobs/story.js';
const X = (lng) => toLocal(lng, 40.7)[0], Y = (lat) => toLocal(-74, lat)[1], harbor = (x, y) => x < X(-74.0179) && x > X(-74.0722) && y < Y(40.70) && y > Y(40.62), bad = /undefined|NaN|\[object|null|function/;
const at = (C, p) => { const [x, y] = toLocal(p[0], p[1]); C.me.x = x; C.me.y = y; };
const clean = (C) => { for (const t of C.texts) assert.ok(!bad.test(t), t); };

for (const j of STORY) test(`chapter ${j.n}: ${j.title}`, async () => {
  const C = city({ wet: harbor }); for (const k of STORY) if (k.n < j.n) C.store.data.jobs.done[k.id] = { n: 1, stars: 3 }; at(C, j.at.x == null ? j.at : [-73.99, 40.74]); C.live.trains.set('x', {}); const r = await playJob(C, j.id); if (process.env.TALK) console.log([...new Set(C.texts)].join('\n')); assert.ok(r.won, `${JSON.stringify({ ...r, step: r.step && { do: r.step.do, who: r.step.who, goal: String(r.step.goal) }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); assert.deepEqual(r.lost, []); assert.ok(r.pay > 0); clean(C); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars);
});
for (const j of WORK) test(`work: ${j.title}`, async () => { const C = city(); at(C, [-73.9857, 40.7484]); const r = await playJob(C, j.id); if (process.env.TALK) console.log(C.texts.join('\n')); assert.ok(r.won, `${JSON.stringify({ ...r, step: r.step && { do: r.step.do, goal: String(r.step.goal) }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); assert.deepEqual(r.lost, []); clean(C); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars, r.pay); });
for (const j of RACE) test(`race: ${j.title}`, async () => { const C = city(), q = j.at(C.J); C.me.x = q.x + 60; C.me.y = q.y + 8; if (j.id === 'race-seven') C.live.add('7', ['710', '709', '708', '707', '706', '705'], C.live.now() + 95); const r = await playJob(C, j.id); assert.ok(r.won || (j.rivals && r.lost.length), `${JSON.stringify({ ...r, step: r.step && { do: r.step.do }, steps: [...r.steps] })}\n${C.texts.slice(-8).join('\n')}`); clean(C); assert.ok(r.steps.has('race')); if (process.env.TIME) console.log(j.id, Math.round(r.t), 's', r.stars, r.pay); });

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
