// People as people: how they fall and get up, what they say and to whom, the way they show, the fight, and what must never happen to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/walk/people/rig.js';
import { createTumble, UP, key } from '../src/walk/play/folk/tumble.js';

const flat = { height: () => 0.15 }, bones = (P = R.still(0)) => { const b = new Float32Array(R.N * 12 + 8); R.solve(P, b); return b; };
/** Where every joint of a figure is, in metres on the map. */
const joints = (t, b, h = 1) => { const c = Math.cos(t.heading), s = Math.sin(t.heading), out = []; for (let i = 0; i < R.N; i++) { const j = R.JOINT[i], m = i * 12, l = [0, 1, 2].map((a) => (b[m + a * 4] * j[0] + b[m + a * 4 + 1] * j[1] + b[m + a * 4 + 2] * j[2] + b[m + a * 4 + 3]) * h); out.push([t.x + c * l[0] - s * l[1], t.y + s * l[0] + c * l[1], t.z + l[2]]); } return out; };
function drop({ h = 1, push = {}, world = flat, dt = 1 / 60, P, sec = 9, each, box }) { const b = bones(P), t = createTumble({ h }), w = { ...world, box }; t.go(b, 0, { x: 0, y: 0, z: 0.15, heading: 0 }, push); let T = 0; for (; T < sec && t.state !== 'done'; T += dt) { t.update(dt, w, b, 0); if (box) { box.x += Math.cos(box.h) * box.v * dt; box.v = Math.max(0, box.v - 6 * dt); } each?.(t, b, T); } return { t, b, T }; }

test('a fall: down within a second and a half, never through the ground, never up in the air, and on the feet again', () => {
  for (const [name, push, P] of [['shoved', { kx: -2.6, high: 0.9 }], ['tripped', { vx: 2.5, kx: 1.6, high: 0.95 }, R.gait('walk', 0.2)], ['running', { vx: 5, kx: 1.6, high: 0.95 }, R.gait('run', 0.4)], ['from the side', { ky: 4, high: 0.4, up: 0.5, spin: 1 }], ['turned round', { kx: -1.7, ky: 1, high: 1, spin: 2 }]]) for (const dt of [1 / 60, 1 / 20]) {
    let high = 0, low = 9, down = 0; const { t, T } = drop({ push, P: P && Float64Array.from(P), dt, each: (t, b, T) => { for (const j of joints(t, b)) { assert.ok(j.every(Number.isFinite), name); high = Math.max(high, j[2]); low = Math.min(low, j[2]); } if (!down && t.state !== 'fall') down = T; } });
    assert.equal(t.state, 'done', `${name} is on the feet again`); assert.ok(high < 2.05, `${name}: ${high.toFixed(2)} m high`); assert.ok(low > 0.02, `${name}: ${low.toFixed(2)} m low`); assert.ok(down > 0.4 && down < 5.2, `${name}: at rest after ${down.toFixed(2)} s`); assert.ok(T < 11); assert.ok(Math.hypot(t.x, t.y) < 6);
  }
});
test('a body stays a body: no bone longer or shorter while it falls and gets up', () => {
  const rest = R.JOINT, len = (a, i) => Math.hypot(...[0, 1, 2].map((k) => a[i][k] - a[R.PARENT[i]][k])); drop({ push: { kx: 3, ky: 2, high: 0.3, up: 1.5 }, h: 0.95, each: (t, b) => { const J = joints(t, b, 0.95); for (let i = 1; i < R.N; i++) if (R.PARENT[i] >= 0) assert.ok(Math.abs(len(J, i) - len(rest, i) * 0.95) < 0.03, `bone ${i}: ${len(J, i)} for ${len(rest, i) * 0.95}`); } });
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
  const B = createBout(); for (let t = 0; t < 3; t += 0.02) B.update(0.02, { d: 9 }); assert.equal(B.over, 'left', 'one can walk away');
});
test('the kerb to sit on, and who stands in the way of a car', () => {
  const k = kerbside((x) => 3 - x, 0, 0); assert.ok(Math.abs(k.x - 2.76) < 0.06 && Math.abs(k.face) < 0.05, JSON.stringify(k)); assert.equal(kerbside(() => 5, 0, 0), null);
  const car = { x: 0, y: 0, h: 0, v: 12, len: 4.6, w: 1.9 }; assert.equal(inWay(car, 10, 0.4).side, 1); assert.equal(inWay(car, 10, -0.4).side, -1); assert.equal(inWay(car, 10, 3), null); assert.equal(inWay(car, 40, 0), null); assert.equal(inWay({ ...car, v: 0.2 }, 6, 0), null); assert.ok(inWay({ ...car, v: -6 }, -6, 0)); assert.deepEqual([1, 3, 6, 12].map(harm), [0, 1, 2, 3]);
});

// ---------------------------------------------------------------- the real street, with nobody looking at a picture
const { game } = await import('./fixtures/folk.mjs'), G = await game(-73.98795, 40.74955, { yaw: 1.1 }), F = G.F, me = G.me; G.W.clock(14); await G.run(6);
const crimes = []; G.play.law = { level: 0, crime: (k) => crimes.push(k) }; const alone = (r = 30) => [...G.people.walkers.list].filter((p) => !p.folk && !p.lead && !p.pal && !p.with && p.d < r && !G.people.walkers.list.some((o) => o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 2)).sort((a, b) => a.d - b.d)[0], face = (p, d = 1.1) => { me.x = p.x + Math.cos(p.heading) * d; me.y = p.y + Math.sin(p.heading) * d; me.yaw = me.heading = Math.atan2(p.y - me.y, p.x - me.x); me.speed = me.vx = me.vy = 0; };
const held = () => [...F.bodies.all].map((h) => h.why);
test('the street plays by itself: people speak up, small scenes begin and end, nobody is lost or broken', async () => {
  const n0 = G.heard.length, seen = new Set(); await G.run(120, (i) => { for (const s of F.life.on) seen.add(s.name); G.inp.y = Math.floor(i / 240) % 4 === 1 ? 1 : 0; if (i % 30 === 0) for (const h of F.bodies.all) assert.ok(Math.hypot(h.p.x - me.x, h.p.y - me.y) < 130 && Math.abs(h.p.z) < 4, h.why); }); G.inp.y = 0;
  assert.ok(G.heard.length - n0 >= 5, `${G.heard.length - n0} things said`); assert.ok(seen.size >= 3, [...seen].join()); assert.equal(new Set(G.heard.map((h) => h.text)).size, G.heard.length); assert.equal(G.bad, 0, String(G.badAt));
  G.folk.reset(); assert.equal(F.bodies.all.size, 0); assert.equal(F.bodies.own.length, 0); await G.run(3); assert.equal(G.bad, 0);
});
test('a talk: he turns to you, answers what you ask, and goes on his way', async () => {
  for (const p of G.people.walkers.list) if (p.d < 25) F.voice.who(p).talks = true; const p = alone(); face(p, 1.3); let n = 0; const asked = []; G.answer = (q) => { asked.push(q); n++; return q.options.some((o) => o.value === 'on') ? 'on' : n < 6 ? q.options.find((o) => ASK_(o.value))?.value ?? 'bye' : 'bye'; }; const ASK_ = (v) => ['how', 'place', 'joke', 'pizza', 'opinion', 'weather', 'subway', 'job', 'doing', 'eat', 'advice'].includes(v);
  const t = G.folk.talk(p); assert.equal(await Promise.race([t, G.run(3).then(() => 'late')]) !== undefined, true); await G.run(3); assert.ok(asked.length >= 3); for (const q of asked) { assert.ok(q.text.length > 3 && !/undefined|\{/.test(q.text), q.text); assert.ok(q.options.length <= 6); } assert.equal(F.talk.open, null); await G.run(4); assert.ok(!held().includes('talk')); assert.ok(!p.folk || p.folk.why !== 'talk'); assert.equal(G.bad, 0);
});
test('knocked over: gently he is up again soon, hard he stays down and somebody calls for help', async () => {
  const a = alone(); face(a, 6); assert.ok(G.folk.struck(a, { vx: 3, vy: 1 })); await G.run(0.8); assert.ok(a.folk.down); await G.run(14); assert.ok(!a.folk?.down, 'on his feet'); const b = alone(); G.told.length = 0; assert.ok(G.folk.struck(b, { vx: 10, vy: 0, by: { x: b.x - 2.6, y: b.y, h: 0, v: 9, len: 4.6, w: 1.9 } })); await G.run(9); assert.ok(b.folk.down); assert.ok(G.told.some(([k, d]) => k === 'ambulance' && d.who === b)); assert.ok(G.heard.length); await G.run(48); assert.ok(b.dead || !b.folk?.down, 'seen to'); assert.equal(G.bad, 0);
});
test('a shove may end in a fight, a fight ends on the kerb or in the dust, and the player always gets up again', async () => {
  G.folk.reset(); G.store.heal(100); await G.run(2); const p = alone(), q = F.voice.who(p); q.brave = 0.6; q.temper = 'gruff'; q.kind = 'commuter'; face(p); await G.step(); G.keys.add('shove'); await G.run(2); assert.ok(F.fight.on, 'he does not take that'); assert.ok(crimes.includes('shove') && crimes.includes('fight')); const stood = await G.run(40, () => F.fight.on); assert.equal(stood, false, 'it ends'); assert.ok(G.store.health >= 15 && G.store.health < 100); assert.equal(me.mode, 'down'); await G.run(8); assert.equal(me.mode, 'idle'); assert.equal(G.bad, 0);
  G.folk.reset(); G.store.heal(100); await G.run(3); const r = alone(), u = F.voice.who(r); u.brave = 0.6; u.temper = 'gruff'; u.kind = 'commuter'; face(r); await G.step(); G.keys.add('shove'); await G.run(2); assert.ok(F.fight.on); await G.run(50, () => { const B = F.fight.bout; if (!B) return false; if (B.foe.st === 'swing' && B.foe.t > 0.42) G.keys.add('+block'); else G.keys.delete('+block'); if (B.foe.st === 'open') G.keys.add('shove'); }); G.keys.clear(); assert.ok(u.beaten); assert.ok(r.dead || !(await G.run(26, () => !(r.folk?.T?.state === 'hold'))), 'he sits'); await G.run(40); assert.ok(!r.folk || r.folk.why !== 'beaten'); assert.equal(G.bad, 0);
});
test('a letter: the one who waits stands on the sidewalk, takes it and pays', async () => {
  G.folk.reset(); const s = F.favours.stand(me.x + 12, me.y + 6, 25); F.favours.begin({ kind: 'letter', from: 'Rosa', to: { x: s[0], y: s[1], name: 'the corner' }, pay: 700, seed: 0.4 }); await G.run(1); const w = F.favours.now.who; assert.ok(w, 'somebody waits'); assert.ok(G.people.walkers.ground.kerb(w.x, w.y) > 0.8); F.voice.who(w).talks = true; face(w); const c = G.store.cash; G.answer = () => 'bye'; await G.folk.talk(w); await G.run(2); assert.equal(G.store.cash, c + 700); assert.equal(F.favours.now, null);
});
