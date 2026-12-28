// People as people: how they fall and get up, what they say and to whom, the way they show, the fight, and what must never happen to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/walk/people/rig.js';
import { createTumble, UP, key } from '../src/walk/play/folk/tumble.js';

const flat = { height: () => 0.15 }, bones = (P = R.still(0)) => { const b = new Float32Array(R.ROW); R.solve(P, b); return b; };
/** Where every joint of a figure is, in metres on the map. */
const joints = (t, row, h = 1, build = 'm') => { const b = R.loose(row, 0, build), c = Math.cos(t.heading), s = Math.sin(t.heading), out = []; for (let i = 0; i < R.N; i++) { const j = R.BODY[build].JOINT[i], m = i * 12, l = [0, 1, 2].map((a) => (b[m + a * 4] * j[0] + b[m + a * 4 + 1] * j[1] + b[m + a * 4 + 2] * j[2] + b[m + a * 4 + 3]) * h); out.push([t.x + c * l[0] - s * l[1], t.y + s * l[0] + c * l[1], t.z + l[2]]); } return out; };
function drop({ h = 1, build = 'm', push = {}, world = flat, dt = 1 / 60, P, sec = 9, each, box }) { R.use(build); const b = bones(P), t = createTumble({ h, build }), w = { ...world, box }; t.go(b, 0, { x: 0, y: 0, z: 0.15, heading: 0 }, push); let T = 0; for (; T < sec && t.state !== 'done'; T += dt) { t.update(dt, w, b, 0); if (box) { box.x += Math.cos(box.h) * box.v * dt; box.v = Math.max(0, box.v - 6 * dt); } each?.(t, b, T); } return { t, b, T }; }

test('a fall: down within a second and a half, never through the ground, never up in the air, and on the feet again', () => {
  for (const [name, push, P] of [['shoved', { kx: -2.6, high: 0.9 }], ['tripped', { vx: 2.5, kx: 1.6, high: 0.95 }, R.gait('walk', 0.2)], ['running', { vx: 5, kx: 1.6, high: 0.95 }, R.gait('run', 0.4)], ['from the side', { ky: 4, high: 0.4, up: 0.5, spin: 1 }], ['turned round', { kx: -1.7, ky: 1, high: 1, spin: 2 }]]) for (const dt of [1 / 60, 1 / 20]) {
    let high = 0, low = 9, down = 0; const { t, T } = drop({ push, P: P && Float64Array.from(P), dt, each: (t, b, T) => { for (const j of joints(t, b)) { assert.ok(j.every(Number.isFinite), name); high = Math.max(high, j[2]); low = Math.min(low, j[2]); } if (!down && t.state !== 'fall') down = T; } });
    assert.equal(t.state, 'done', `${name} is on the feet again`); assert.ok(high < 2.05, `${name}: ${high.toFixed(2)} m high`); assert.ok(low > 0.02, `${name}: ${low.toFixed(2)} m low`); assert.ok(down > 0.4 && down < 5.2, `${name}: at rest after ${down.toFixed(2)} s`); assert.ok(T < 11); assert.ok(Math.hypot(t.x, t.y) < 6);
  }
});
test('a body stays a body: no bone longer or shorter while it falls and gets up', () => {
  for (const build of ['m', 'f']) { const rest = R.BODY[build].JOINT, len = (a, i) => Math.hypot(...[0, 1, 2].map((k) => a[i][k] - a[R.PARENT[i]][k])); drop({ push: { kx: 3, ky: 2, high: 0.3, up: 1.5 }, h: 0.95, build, each: (t, b) => { const J = joints(t, b, 0.95, build); for (let i = 1; i < R.N; i++) if (R.PARENT[i] >= 0) assert.ok(Math.abs(len(J, i) - len(rest, i) * 0.95) < 0.03, `${build}, bone ${i}: ${len(J, i)} for ${len(rest, i) * 0.95}`); } }); }
});
test('hit by a car: thrown the way it goes, over the hood when it is quick', () => {
  const box = { x: -3, y: 0.2, h: 0, len: 4.7, w: 1.9, v: 8 }; let top = 0; const { t } = drop({ box, push: { kx: 4, high: 0.2, up: 1 }, each: (t) => (top = Math.max(top, t.X[2])) }); assert.ok(t.x > 2 && t.x < 12, `${t.x}`); assert.ok(Math.abs(t.y) < 3); assert.ok(top > 1.1, 'the hips are on the hood'); assert.equal(t.state, 'done');
});
test('a wall stops him', () => { const { t } = drop({ push: { vx: 4, kx: 2.6, high: 0.95 }, P: R.gait('run', 0.2), world: { ...flat, collide: (q, r) => { if (q[0] > 1.2 - r) q[0] = 1.2 - r; } } }); assert.ok(t.x < 1.25, `${t.x}`); assert.equal(t.state, 'done'); });
test('sitting down on the kerb and hiding under the arms: he stays there until he is told to get up', () => {
  for (const [down, up] of [['kerb', 'rise'], ['duck', 'unduck'], ['sit', 'rise']]) { const b = bones(), t = createTumble({}); t.begin(b, 0, { x: 5, y: 5, z: 0.15, heading: 1 }, down); for (let i = 0; i < 200; i++) t.update(1 / 60, flat, b, 0); assert.equal(t.state, 'hold'); assert.ok(joints(t, b)[1][2] < 0.75, `the hips are low: ${joints(t, b)[1][2]}`); assert.ok(Math.hypot(t.x - 5, t.y - 5) < 0.7); t.play(up); for (let i = 0; i < 200; i++) t.update(1 / 60, flat, b, 0); assert.equal(t.state, 'done'); assert.ok(joints(t, b)[1][2] > 0.95); }
  for (const l of Object.values(UP)) for (const [k] of l) assert.ok(key(k).q.every(Number.isFinite));
});

// ---------------------------------------------------------------- what they say
const { BOOK, open: openBook } = await import('../src/walk/play/folk/lines.js'), { createBook, borough, words } = await import('../src/walk/play/folk/say.js'), { open: openPlaces } = await import('../src/walk/play/folk/places.js'), { persona, nerve, KINDS } = await import('../src/walk/play/folk/who.js'), W8 = await import('../src/walk/play/folk/ways.js'), { toLocal } = await import('../src/geo.js');
test('the book: hundreds of lines, every condition and every blank is one the game knows', () => {
  const L = openBook(BOOK), known = new Set([...Object.keys(KINDS), ...'sweet gruff morning afternoon evening night late weekend weekday rush winter spring summer fall holiday rain snow cold hot wind fog clear nice works met live delays station platform hall train park water bumped wreck hurt wanted fought fell ran wear rich broke monday tuesday wednesday thursday friday saturday sunday manhattan brooklyn queens bronx statenisland'.split(' ')]), blanks = new Set('street cross hood boro station routes bad temp clock sight to name'.split(' ')), texts = new Set();
  assert.ok(L.size >= 800, `${L.size} lines`); for (const k in L) if (Array.isArray(L[k])) for (const l of L[k]) { for (const a of l.need) for (const t of a) assert.ok(known.has(t.replace('!', '')), `${l.id}: ${t}`); for (const m of l.text.matchAll(/\{(\w+)\}/g)) assert.ok(blanks.has(m[1]), `${l.id}: {${m[1]}}`); assert.ok(l.text.length > 1 && l.text.length < 240, l.text); assert.ok(!texts.has(l.text), `twice: ${l.text}`); texts.add(l.text); }
});
test('nobody hears the same sentence twice within an hour, and after that it may come back', () => {
  let t = 1e12; const B = createBook({ now: () => t }), T = new Set(['commuter', 'afternoon', 'weekday', 'clear', 'manhattan', 'live', 'station']), V = { hood: 'Chelsea', street: 'West 23rd Street', station: '23 St', routes: 'F and M', temp: 'in the 50s' }, seen = new Set(); let n = 0;
  for (const k of ['how', 'subway', 'pizza', 'joke', 'opinion', 'hood', 'phone', 'pass', 'advice']) for (;;) { t += 4000; const s = B.pick(k, T, V); if (!s) break; assert.ok(!seen.has(s), s); assert.ok(!/[{}*]|undefined/.test(s), s); seen.add(s); n++; } assert.ok(n > 120, `${n} different ones for one person alone`); assert.equal(B.has('phone', T, V), false); const C = createBook({ now: () => t, kept: JSON.parse(JSON.stringify(B.keep())) }); assert.equal(C.pick('phone', T, V), null, 'the memory outlives the page'); t += 3.7e6; assert.ok(C.pick('phone', T, V));
});
test('a visitor does not talk like somebody who was born here', () => { const B = createBook(), L = openBook(BOOK), V = { hood: 'SoHo' }; for (const k of ['how', 'job', 'subway', 'weather', 'eat']) for (let i = 0; i < 40; i++) { const s = B.pick(k, new Set(['tourist', 'afternoon']), V); if (!s) break; assert.ok(L[k].some((l) => l.need.some((a) => a.includes('tourist')) && l.text.replace(/\*/g, '').slice(0, 12) === s.slice(0, 12)), s); } });
test('the stories of the corners are near their corners', () => { const P = openPlaces(toLocal); assert.ok(P.length >= 140); const B = createBook(); B.extra = P; const [x, y] = toLocal(-73.9857, 40.7484), H = B.here(x, y); assert.ok(H.length >= 2 && H.length < 20); assert.ok(B.pick('place', new Set(), {}, { from: H })); assert.equal(B.here(1e6, 1e6).length, 0); });
test('who somebody is stays the same, and there are all kinds', () => { const n = {}; for (let i = 0; i < 600; i++) { const p = { r: i / 600, look: i % 12, style: 'walk' }, q = persona(p, { hot: 0.3, hour: 14, look: { bag: i % 3 ? null : 'backpack', old: i % 11 === 0, top: 'hoodie' } }); n[q.kind] = (n[q.kind] || 0) + 1; assert.equal(persona(p), q); assert.ok(['fight', 'back', 'run', 'moan'].includes(nerve(q))); } assert.ok(Object.keys(n).length >= 7, JSON.stringify(n)); const v = persona({ r: 0.3 }, { kind: 'vendor' }); assert.equal(v.kind, 'vendor'); assert.ok(v.talks); });
test('boroughs and the words of the day', () => {
  for (const [lng, lat, b] of [[-73.9857, 40.7484, 'manhattan'], [-73.9903, 40.6928, 'brooklyn'], [-73.9235, 40.7644, 'queens'], [-73.8893, 40.8558, 'bronx'], [-74.0755, 40.6437, 'statenisland'], [-73.95, 40.81, 'manhattan']]) assert.equal(borough(lng, lat), b);
  const T = words({ hour: 8.2, day: 1, month: 11, date: 20, W: { snow: 0.5, temp: -2 }, boro: 'queens', tags: ['live'] }); for (const k of ['morning', 'monday', 'weekday', 'rush', 'winter', 'holiday', 'snow', 'cold', 'queens', 'live']) assert.ok(T.has(k), k); assert.ok(!T.has('hot') && !T.has('weekend'));
});
test('the way: uptown and downtown by the grid, minutes and the compass elsewhere', () => {
  const up = (61 * Math.PI) / 180, go = (u, v, o = { grid: true }) => W8.wayTo(Math.cos(up) * u + Math.sin(up) * v, Math.sin(up) * u - Math.cos(up) * v, o).text; assert.match(go(400, 0), /^Five blocks uptown\. Six minutes/); assert.match(go(-240, 490), /two avenues east/i); assert.match(go(0, -130), /half a block west/i); assert.match(go(20, 10), /right there/); assert.match(W8.wayTo(0, 500, {}).text, /north/); assert.equal(W8.list(['N', 'Q', 'R']), 'N, Q and R');
  const raw = '74840|101200|p|Greeley Square Park\n76000|102000|l|Library, NYPL'; const r = W8.restroom(raw, toLocal, -73.9857, 40.7484, 14); assert.equal(r.name, 'Greeley Square Park'); assert.equal(r.kind, 'p');
  const s = W8.subway([{ x: 10, y: 0, id: 'a' }, { x: 400, y: 0, id: 'b' }], { stops: { a: { n: 'No trains', r: [] }, b: { n: '34 St', r: ['B', 'D', 'FS'] } }, route: (n) => ({ n }) }, 0, 0); assert.equal(s.station, '34 St'); assert.equal(s.routes, 'B, D and S');
});

// ---------------------------------------------------------------- fists
const { createBout, kerbside, LEAD, BLOW } = await import('../src/walk/play/folk/fight.js'), { inWay, harm } = await import('../src/walk/play/folk/react.js');
const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), fight = (play, brave, seed) => { const B = createBout({ rnd: rand(seed), brave }); for (let t = 0; t < 90 && !B.over; t += 1 / 60) B.update(1 / 60, { d: 1.1, ...play(B, t) }); return B; };
test('a fist fight is fair: standing still loses, looking and blocking wins, and it is over after a few blows', () => {
  let idle = 0, mash = 0, good = 0, n = 0, blows = 0, long = 0; for (let s = 1; s <= 60; s++) { const brave = (s % 10) / 10 * 0.6 + 0.4; n++; if (fight(() => ({}), brave, s * 7919).over === 'lost') idle++; if (fight((B, t) => ({ hit: Math.floor(t * 5) !== Math.floor((t - 1 / 60) * 5) }), brave, s * 7919).over === 'won') mash++; const g = fight((B) => ({ block: B.foe.st === 'swing' && B.foe.t > LEAD + BLOW - 0.2, hit: B.foe.st === 'open' }), brave, s * 7919); if (g.over === 'won') good++; blows += g.you.landed; long = Math.max(long, g.t); }
  assert.equal(idle, n); assert.equal(good, n); assert.ok(mash > n * 0.1 && mash < n * 0.8, `hammering wins ${mash} of ${n}`); assert.ok(blows / n >= 1.5 && blows / n <= 6, `${blows / n}`); assert.ok(long < 40, `${long}`); assert.equal(createBout({ brave: 0 }).foe.left, 3); assert.equal(createBout({ brave: 1 }).foe.left, 6);
  const B = createBout(); for (let t = 0; t < 3; t += 0.02) B.update(0.02, { d: 9 }); assert.equal(B.over, 'left', 'one can walk away'); const C = createBout(); for (let t = 0; t < 12; t += 0.02) C.update(0.02, { d: 1.7 }); assert.equal(C.over, 'left', 'who cannot get near lets it be');
});
test('the kerb to sit on, and who stands in the way of a car', () => {
  const k = kerbside((x) => 3 - x, 0, 0); assert.ok(Math.abs(k.x - 2.76) < 0.06 && Math.abs(k.face) < 0.05, JSON.stringify(k)); assert.equal(kerbside(() => 5, 0, 0), null);
  const car = { x: 0, y: 0, h: 0, v: 12, len: 4.6, w: 1.9 }; assert.equal(inWay(car, 10, 0.4).side, 1); assert.equal(inWay(car, 10, -0.4).side, -1); assert.equal(inWay(car, 10, 3), null); assert.equal(inWay(car, 40, 0), null); assert.equal(inWay({ ...car, v: 0.2 }, 6, 0), null); assert.ok(inWay({ ...car, v: -6 }, -6, 0)); assert.deepEqual([1, 3, 6, 12].map(harm), [0, 1, 2, 3]);
});

// ---------------------------------------------------------------- the real street, with nobody looking at a picture
{ let a = +(process.env.SEED || 6 + (+process.env.LOTS || 1)); Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; } // the same street every time
const { game } = await import('./fixtures/folk.mjs'), G = await game(-73.98795, 40.74955, { yaw: 1.1 }), F = G.F, me = G.me; G.W.clock(14); await G.run(6);
const crimes = []; G.play.law = { level: 0, crime: (k) => crimes.push(k) }; /** A place before somebody where a player could stand: on the same level, not in a wall, nothing between the two. Whoever is on his way down to the trains or walks along a house is not asked. */
const before = (p, d = 1.1) => { const x = p.x + Math.cos(p.heading) * d, y = p.y + Math.sin(p.heading) * d, S = G.walk.streets, q = [x, y]; return Math.abs(p.z - S.height(p.x, p.y)) < 0.1 && p.leg?.kind !== 'stairs' && !S.collide(q, 0.32) && !G.people.walkers.ground.blocked(x, y) && S.clear(x, y, p.x, p.y) === 1; };
const alone = (r = 30) => [...G.people.walkers.list].filter((p) => !p.folk && before(p) && !p.lead && !p.pal && !p.with && !p.old && !p.fixed && !p.police && p.d < r && !G.people.walkers.list.some((o) => o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 2)).sort((a, b) => a.d - b.d)[0], face = (p, d = 1.1) => { me.x = p.x + Math.cos(p.heading) * d; me.y = p.y + Math.sin(p.heading) * d; me.yaw = me.heading = Math.atan2(p.y - me.y, p.x - me.x); me.speed = me.vx = me.vy = 0; };
/** Waits until somebody like that comes along. */
const meet = async () => { for (let i = 0; i < 30; i++) { const p = alone(); if (p) return p; await G.run(1); } assert.fail('nobody is about'); };
const held = () => [...F.bodies.all].map((h) => h.why);
test('the street plays by itself: people speak up, small scenes begin and end, nobody is lost or broken', async () => {
  const n0 = G.heard.length, seen = new Set(); const watch = (secs) => G.run(secs, (i) => { for (const s of F.life.on) seen.add(s.name); G.inp.y = Math.floor(i / 240) % 4 === 1 ? 1 : 0; if (i % 30 === 0) for (const h of F.bodies.all) assert.ok(Math.hypot(h.p.x - me.x, h.p.y - me.y) < 130 && Math.abs(h.p.z) < 4, h.why); }); await watch(80); if (G.heard.length - n0 < 4 || seen.size < 3) await watch(80); /* who speaks up is left to chance: a quiet minute happens */ G.inp.y = 0;
  assert.ok(G.heard.length - n0 >= 4, `${G.heard.length - n0} things said`); assert.ok(seen.size >= 3, [...seen].join()); assert.equal(new Set(G.heard.map((h) => h.text)).size, G.heard.length); assert.equal(G.bad, 0, String(G.badAt));
  G.folk.reset(); assert.equal(F.bodies.all.size, 0); assert.equal(F.bodies.own.length, 0); G.people.walkers.density = 0.5; /* the rest needs fewer people, and less time */ await G.run(3); assert.equal(G.bad, 0);
});
test('a talk: he turns to you, answers what you ask, and goes on his way', async () => {
  for (const p of G.people.walkers.list) if (p.d < 25) F.voice.who(p).talks = true; const p = await meet(); F.voice.who(p).talks = true; face(p, 1.3); let n = 0; const asked = []; G.answer = (q) => { asked.push(q); n++; return q.options.some((o) => o.value === 'on') ? 'on' : n < 6 ? q.options.find((o) => ASK_(o.value))?.value ?? 'bye' : 'bye'; }; const ASK_ = (v) => ['how', 'place', 'joke', 'pizza', 'opinion', 'weather', 'subway', 'job', 'doing', 'eat', 'advice'].includes(v);
  const t = G.folk.talk(p); assert.equal(await Promise.race([t, G.run(3).then(() => 'late')]) !== undefined, true); await G.run(3); assert.ok(asked.length >= 3); for (const q of asked) { assert.ok(q.text.length > 3 && !/undefined|\{/.test(q.text), q.text); assert.ok(q.options.length <= 6); } assert.equal(F.talk.open, null); await G.run(4); assert.ok(!held().includes('talk')); assert.ok(!p.folk || p.folk.why !== 'talk'); assert.equal(G.bad, 0);
});
test('knocked over: gently he is up again soon, hard he stays down and somebody calls for help', async () => {
  const a = await meet(); face(a, 6); assert.ok(G.folk.struck(a, { vx: 3, vy: 1 })); await G.run(0.8); assert.ok(a.folk.down); await G.run(14); assert.ok(!a.folk?.down, 'on his feet'); const b = await meet(); G.told.length = 0; assert.ok(G.folk.struck(b, { vx: 10, vy: 0, by: { x: b.x - 2.6, y: b.y, h: 0, v: 9, len: 4.6, w: 1.9 } })); await G.run(9); assert.ok(b.folk.down); assert.ok(G.told.some(([k, d]) => k === 'ambulance' && d.who === b)); assert.ok(G.heard.length); await G.run(48); assert.ok(b.dead || !b.folk?.down, 'seen to'); assert.equal(G.bad, 0);
});
/** Shoves people until one stands up for himself: who has just turned away stumbles instead. */
const quarrel = async () => { for (let i = 0; i < 6; i++) { G.folk.reset(); G.store.heal(100); await G.run(2); const p = await meet(), q = F.voice.who(p); q.brave = 0.6; q.temper = 'gruff'; q.kind = 'commuter'; face(p); await G.step(); G.keys.add('shove'); await G.run(2); if (F.fight.on) return p; } assert.fail('he does not take that'); };
test('a shove may end in a fight, a fight ends on the kerb or in the dust, and the player always gets up again', async () => {
  await quarrel(); assert.ok(crimes.includes('shove') && crimes.includes('fight')); const stood = await G.run(40, () => F.fight.on); assert.equal(stood, false, 'it ends'); assert.ok(G.store.health >= 15 && G.store.health < 100); assert.equal(me.mode, 'down'); await G.run(14, () => me.mode === 'down'); assert.equal(me.mode, 'idle'); assert.equal(G.bad, 0);
  const r = await quarrel(), u = F.voice.who(r); await G.run(50, () => { const B = F.fight.bout; if (!B) return false; if (B.foe.st === 'swing' && B.foe.t > 0.42) G.keys.add('+block'); else G.keys.delete('+block'); if (B.foe.st === 'open') G.keys.add('shove'); }); G.keys.clear(); assert.ok(u.beaten); assert.ok(r.dead || !(await G.run(26, () => !(r.folk?.T?.state === 'hold'))), 'he sits'); await G.run(40); assert.ok(!r.folk || r.folk.why !== 'beaten'); assert.equal(G.bad, 0);
});
test('a fall that is broken off by something else does not leave the player on the ground for good', async () => {
  G.folk.reset(); G.store.heal(100); await G.run(1); assert.ok(F.fight.knockdown(2, 0, 'test')); await G.run(0.5); assert.equal(me.mode, 'down'); F.self.stop(); await G.run(1); assert.equal(me.mode, 'idle'); assert.ok(F.fight.knockdown(2, 0, 'test')); await G.run(14, () => me.mode === 'down'); assert.equal(me.mode, 'idle');
});
test('a wide thing between the two does not hold up a fight: he steps round it, or lets it be', async () => {
  let reached = 0; for (const [half, side] of [[0.45, 0], [0.7, 0.1], [0.7, -0.1], [3, 0]]) {
    const p = await quarrel(), W = G.walk.streets, old = W.collide, a = Math.atan2(p.y - me.y, p.x - me.x), c = Math.cos(a), n = Math.sin(a), mx = me.x + c * 1.1, my = me.y + n * 1.1; p.x = me.x + c * 1.75; p.y = me.y + n * 1.75; // too far for a fist
    W.collide = (v, k, ...z) => { const o = old.call(W, v, k, ...z), t = Math.max(side - half, Math.min(side + half, -(v[0] - mx) * n + (v[1] - my) * c)), bx = mx - n * t, by = my + c * t, dx = v[0] - bx, dy = v[1] - by, d = Math.hypot(dx, dy) || 1e-6, r = 0.2 + k; if (d < r) { v[0] = bx + (dx / d) * r; v[1] = by + (dy / d) * r; } return o; };
    const taken = F.fight.bout.you.taken; try { await G.run(12, () => F.fight.on && F.fight.bout.you.taken === taken); const hit = F.fight.bout?.you.taken > taken; assert.ok(hit || !F.fight.on, `it goes on or ends, ${half * 2} m wide: ${p.x - me.x} ${p.y - me.y} ${F.fight.bout?.apart}`); if (half < 1 && hit) reached++; if (half > 1) assert.ok(!hit, 'nobody hits through a fence'); } finally { W.collide = old; } await G.run(40, () => F.fight.on); assert.equal(F.fight.on, false); await G.run(14, () => me.mode === 'down');
  }
  assert.ok(reached >= 1, 'he finds a way round'); // walls and people of the place may close one side
});
test('a parked car between the two: he comes round its bumper instead of standing behind it until the fight is over', async () => {
  let reached = 0; for (const side of [0.4, -0.4, 0.9]) {
    const p = await quarrel(), W = G.walk.streets, old = W.collide, a = Math.atan2(p.y - me.y, p.x - me.x), c = Math.cos(a), n = Math.sin(a), mx = me.x + c * 0.75, my = me.y + n * 0.75; p.x = me.x + c * 1.9; p.y = me.y + n * 1.9;
    W.collide = (v, k, ...z) => { const o = old.call(W, v, k, ...z), u = (v[0] - mx) * c + (v[1] - my) * n, t = -(v[0] - mx) * n + (v[1] - my) * c - side, qx = Math.max(-0.2, Math.min(0.2, u)), qy = Math.max(-1.7, Math.min(1.7, t)); let ex = u - qx, ey = t - qy; const d = Math.hypot(ex, ey); if (d < 0.2 + k) { const l = d || 1e-6, m = 0.2 + k - d; if (!d) ex = l; v[0] += ((ex * c - ey * n) / l) * m; v[1] += ((ex * n + ey * c) / l) * m; } return o; };
    const taken = F.fight.bout.you.taken; try { await G.run(12, () => F.fight.on && F.fight.bout.you.taken === taken); if (F.fight.bout?.you.taken > taken || F.fight.bout?.over === 'lost') reached++; } finally { W.collide = old; } await G.run(40, () => F.fight.on); await G.run(14, () => me.mode === 'down'); assert.equal(me.mode, 'idle');
  }
  assert.ok(reached >= 2, `he came round ${reached} times of 3`);
});
test('a letter: the one who waits stands on the sidewalk, takes it and pays', async () => {
  G.folk.reset(); const s = F.favours.stand(me.x + 12, me.y + 6, 25); F.favours.begin({ kind: 'letter', from: 'Rosa', to: { x: s[0], y: s[1], name: 'the corner' }, pay: 700, seed: 0.4 }); await G.run(1); const w = F.favours.now.who; assert.ok(w, 'somebody waits'); assert.ok(G.people.walkers.ground.kerb(w.x, w.y) > 0.8); F.voice.who(w).talks = true; face(w); const c = G.store.cash; G.answer = () => 'bye'; await G.folk.talk(w); await G.run(2); assert.equal(G.store.cash, c + 700); assert.equal(F.favours.now, null);
});
test('below the ground: the street stays above, a dancer has his place, riders talk and fall like everybody, and nothing is left when you come up', async () => {
  G.folk.reset(); const W = G.walk, R = G.people.riders.list, at = [me.x, me.y, me.z], up = G.folk.update, world = { height: () => -8, collide() {}, clear: () => 1, room: 2.4 }; await G.run(2); W.inside = true; W.ins = { state: { kind: 'hall', id: 'R17' }, world }; me.x = me.y = 5000; me.z = -8;
  for (let i = 0; i < 12; i++) R.push(Object.assign(G.people.make(i / 12), { x: 5003 + i * 0.9, y: 5000 + (i % 4) - 1.5, z: -8, heading: Math.PI, state: 'wait', home: [5003 + i, 5000], v: 0, gone: 0, on: true, d: 4 + i })); G.folk.update = (dt) => { for (const p of R) p.d = Math.hypot(p.x - me.x, p.y - me.y); up(dt, true); };
  await G.run(1); assert.equal([...F.everyone()].filter((p) => p.z > -4).length, 0); G.heard.length = 0; let ok = false; for (const id of ['R17', 'D17', 'A32', '127', '631', 'L03', 'G22']) if (!ok) { W.ins.state = { kind: 'hall', id }; await G.run(0.2); ok = F.life.now('dance'); } assert.ok(ok, 'somebody dances somewhere'); await G.run(12); assert.ok(G.heard.some((h) => h.who === 'Dancer')); assert.ok(F.bodies.own.every((p) => Math.abs(p.z + 8) < 0.1));
  const p = R.find((q) => !q.folk); F.voice.who(p).talks = true; face(p, 1.2); let n = 0; G.answer = (q) => (n++ < 2 ? q.options[0].value : 'bye'); G.folk.talk(p); await G.run(12); assert.ok(n >= 3); assert.equal(F.talk.open, null); assert.ok(G.folk.struck(p, { vx: 3, vy: 1 })); await G.run(18); assert.ok(!p.folk?.down && Math.abs(p.z + 8) < 0.2);
  G.folk.update = up; W.inside = false; W.ins = { state: null, world: null }; R.length = 0; [me.x, me.y, me.z] = at; await G.run(0.1); assert.equal(F.bodies.own.length + F.bodies.all.size, 0); await G.run(2); assert.equal(G.bad, 0, String(G.badAt));
});
test('whoever is hit by a car flies no higher than its roof and is not shot down the street', () => {
  for (const v of [4, 9, 15, 24]) for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.1]) for (const a of [0, 1.3, 2.9]) {
    const c = Math.cos(a), s = Math.sin(a), box = { x: -c * 2.7, y: -s * 2.7, h: a, len: 4.8, w: 1.9, v }; let top = 0, far = 0;
    drop({ dt, box, push: { vx: c * v * 0.45, vy: s * v * 0.45, kx: c * v * 0.6, ky: s * v * 0.6, high: 0.25, up: Math.min(2.6, v * 0.24) }, sec: 5, each: (t) => { box.x += c * v * dt; box.y += s * v * dt; for (let i = 2; i < t.X.length; i += 3) top = Math.max(top, t.X[i]); far = Math.max(far, Math.hypot(t.x, t.y)); } });
    assert.ok(top < 3.6, `${v} m/s, step ${dt.toFixed(3)}: ${top.toFixed(1)} m high`); assert.ok(far < 8 + v * 5.2, `${v} m/s: ${far.toFixed(0)} m far`);
  }
});
