// Who is in the street, on the real map: the traffic-free streets around the Stock Exchange are full of people, scenes take place there, and rain changes everybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
import { crowded, heat } from '../src/walk/people/places.js';
import { heldAt, brolly, createGear, stage } from '../src/walk/people/gear.js';
import { toLocal } from '../src/geo.js';
import * as R from '../src/walk/people/rig.js';
import { KINDS } from '../src/walk/people/moves.js';
let dice = 20261227; Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647; // the same people every time: one run in twenty had nobody on the phone in its twenty seconds

const W = await city(-74.0107, 40.7069), { me, walkers, scenes, streets, env } = W, near = (L, r) => L.filter((p) => Math.hypot(p.x - me.x, p.y - me.y) < r).length;
test('Wall Street and Broad Street are full at lunch, from wall to wall', () => {
  W.clock(13); W.run(6); const n = near(walkers.list, 40); assert.ok(n >= 40, `${n} people within 40 m`); let mid = 0, stuck = 0; for (const p of walkers.list) { if (streets.kerb(p.x, p.y) < 0.4) mid++; if (walkers.ground.blocked(p.x, p.y)) stuck++; } assert.ok(mid > 8, `${mid} walk where the road was`); assert.ok(stuck <= 2, `${stuck} in a house`);
  const kinds = new Set(); for (const s of scenes.all.values()) for (const p of s.people || []) kinds.add(p.busy); for (const k of ['guide', 'gaze', 'photo', 'pose', 'listen', 'smoke']) assert.ok(kinds.has(k), k); assert.ok(near(scenes.list, 60) >= 12, `${near(scenes.list, 60)} stand around`);
  for (const s of scenes.all.values()) for (const p of s.people || []) if (p.move !== 'work') { assert.ok(!streets.blocked(p.x, p.y), p.move); assert.ok(Math.abs(p.z - streets.height(p.x, p.y)) < 0.02 || p.seat, 'on the ground'); }
});
test('a busy place needs no shops to be busy, a quiet one stays quiet', () => { const at = (lng, lat) => crowded(heat(...toLocal(lng, lat))[0]); assert.ok(at(-74.0107, 40.7069) >= 0.2); assert.ok(at(-73.98, 40.7576) >= 0.2); assert.ok(at(-73.8913, 40.7466) >= 0.2); assert.equal(at(-73.95, 40.6), 0); });
test('groups talk by turns and look at whoever speaks, pairs on the way as well, a few are on the phone, everybody walks as fast as his way of walking', () => {
  const said = new Set(); let calls = 0, all = 0; for (let i = 0; i < 40; i++) {
    W.run(0.5); for (const p of scenes.list) if (p.talk && p.move !== 'shelter' && p.crew.every((o) => scenes.list.includes(o))) { const T = p.crew.filter((o) => o.move === 'talk' || o.move === 'sittalk'); assert.equal(T.length, 1, `${T.length} speak at once`); assert.ok(p.pal && p.pal !== p && p.crew.includes(p.pal)); if (T[0] !== p) assert.equal(p.pal, T[0], 'listens to somebody else'); said.add(T[0]); }
    for (const w of walkers.list) { all++; if (w.style === 'call') calls++; assert.ok(['brisk', 'easy', 'calm', 'cool'].includes(w.way), w.way); if (w.pal && w.d < 14 && !w.pal.dead && w.age > 6) said.add(w.words ? w : w.pal.words ? w.pal : null); if (w.halt && w.speed < 0.1 && w.style === 'call') assert.equal(w.move, 'callstand'); }
  } assert.ok(said.size > 12, `${said.size} have spoken`); assert.ok(calls > all * 0.005 && calls < all * 0.12, `${((calls / all) * 100).toFixed(1)} % on the phone`);
});
test('rain: half the people have an umbrella, many hurry, and all of it ends with the rain', () => {
  const pace = () => { const L = walkers.list.filter((p) => p.speed > 0.6 && p.style !== 'run'); return L.reduce((s, p) => s + p.speed, 0) / L.length; }, dry = pace(), gear = createGear({ low: false }); env.rain = 1; env.wet = 1; W.run(5); const n = walkers.list.length, up = walkers.list.filter((p) => p.open > 0.9).length, fast = walkers.list.filter((p) => p.style === 'hurry').length; assert.ok(up > n * 0.3 && up < n * 0.65, `${up} umbrellas for ${n}`); assert.ok(fast > n * 0.1, `${fast} hurry`); assert.ok(pace() > dry * 1.03, `${pace()} against ${dry}`);
  assert.ok(stage.fresh); gear.draw(); assert.ok(gear.count[0] >= up * 0.7, `${gear.count[0]} drawn`); gear.draw(); assert.equal(gear.count[0], 0, 'underground there are none'); env.rain = env.wet = 0; W.run(5); assert.equal(walkers.list.filter((p) => p.open > 0.05).length, 0, 'folded again'); assert.ok(brolly().index.count / 3 < 140);
});
test('snow: short steps', () => { env.snow = 1; W.run(4); assert.ok(walkers.list.filter((p) => p.style === 'shuffle').length > walkers.list.length * 0.15); env.snow = 0; W.run(3); assert.equal(walkers.list.filter((p) => p.style === 'shuffle').length, 0); });
test('people standing in view neither pop up nor vanish when the weather turns', () => {
  const fade = () => { for (const p of scenes.list) p.gone = p.leave ? Math.min(1, p.gone + 0.1) : Math.max(0, p.gone - 0.1); }; for (let i = 0; i < 3; i++) W.run(0.3, fade); // the drawing does this in the page
  const turn = (rain) => { env.rain = rain; let bad = 0, moved = 0; const was = new Set(scenes.list); for (let i = 0; i < 240; i++) { const old = new Map(scenes.list.map((p) => [p, p.gone])); W.run(0.1, fade); const on = new Set(scenes.list), seen = (p) => p.d < 90 && Math.cos(Math.atan2(p.y - me.y, p.x - me.x) - me.yaw) > 0.5; for (const p of on) if (!old.has(p) && p.gone < 0.4 && seen(p)) bad++; for (const [p, g] of old) if (!on.has(p) && g < 0.3 && seen(p)) bad++; } for (const p of was) if (!scenes.list.includes(p)) moved++; for (const p of scenes.list) if (!was.has(p)) moved++; return [bad, moved]; };
  const a = turn(1), b = turn(0); env.rain = 0; assert.equal(a[0] + b[0], 0, `${a[0] + b[0]} jumps`); assert.ok(a[1] + b[1] > 4, 'some go inside, and come back');
});
test('the hand is where the umbrella, the cup and the bag are drawn', () => {
  const P = R.pose(), out = new Float32Array(R.ROW), fist = () => R.palm(-1); for (const build of ['m', 'f']) for (const [name, kind, slack] of [['umbrella', 'umbrella', 0.035], ['shelter', 'umbrella', 0.025], ['cup', 'cup', 0.035], ['cupstand', 'cup', 0.025], ['shop', 'shop', 0.06], ['shopstand', 'shop', 0.02]]) { const at = heldAt(kind, build); R.use(build); const K = KINDS.find((k) => k[0] === name); for (let i = 0; i < 16; i++) { P.fill(0); K[2](i / 16, P); const dz = R.solve(P, out), f = fist(), d = Math.hypot(f[0] - at[0], f[1] - at[1], f[2] + dz - at[2]); assert.ok(d < slack, `${name} at ${i}/16: ${(d * 100).toFixed(1)} cm away`); } }
});
test('the crowd far away fills the streets without cars as well', () => { W.run(6); const L = W.crowd.list.filter((p) => p.on), free = L.filter((p) => p.r); assert.ok(free.length > 20, `${free.length} of ${L.length}`); assert.ok(free.filter((p) => walkers.ground.blocked(p.x, p.y)).length <= free.length * 0.1, 'not in houses'); });
test('who arrives and is turned to the sight sees people there, not behind his back', () => {
  const ahead = () => walkers.list.filter((p) => Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - me.y, p.x - me.x) - me.yaw), Math.cos(Math.atan2(p.y - me.y, p.x - me.x) - me.yaw))) < 1.05).length / walkers.list.length; walkers.reset(); me.yaw = me.heading = 0; W.run(1.5); const a = ahead(); me.yaw = me.heading = Math.PI; W.run(1); const b = ahead(); assert.ok(a > 0.42 && b > 0.42, `${a.toFixed(2)}, turned round ${b.toFixed(2)}`); me.yaw = me.heading = 0;
});
test('all walkers are one make of object: what the drawing and the talk keep in them is there from the start', () => {
  walkers.reset(); W.run(2); const L = walkers.list.filter((p) => !p.folk); assert.ok(L.length > 20); const all = new Set(L.map((p) => { const k = Object.keys(p); return k.slice(0, k.indexOf('folk') + 1).join(); })); assert.equal(all.size, 1);
  for (const k of ['eye', 'seen', 'on', 'q', 'q0', 'next', 'base0', 'jolt', 'mix', 'rf', 'ra', 'rb', 'twist', 'turns', 'var', 'change', 'live', 'shock', 'folk', 'leg', 'lead', 'pit']) assert.ok(k in L[0], k);
});
