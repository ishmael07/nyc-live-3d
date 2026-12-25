// Driving: every type of car behaves like the car it is, nothing goes through anything, and what meets loses speed the way it should.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, body, drive, STEP, COAST, slick } from '../src/walk/play/car/physics.js';
import { walls, cars, overlap, person, hurt, hull, loose } from '../src/walk/play/car/crash.js';

const NAMES = ['sedan', 'suv', 'cab', 'cab2', 'van', 'truck', 'big', 'cab3', 'police', 'pickup', 'mini', 'hatch', 'wagon', 'boxer', 'old'], T = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const make = (t, o = {}) => { const c = { t, x: 0, y: 0, h: 0, v: 0, len: t === 5 ? 7 : 4.8, w: t === 5 ? 2.38 : 1.88, steer: 0, ...o }; body(c).on = true; return c; }, W = { slick: 1 }, run = (c, s, i, w = W) => { for (let k = 0; k < s * 60; k++) drive(c, typeof i === 'function' ? i(k / 60, c) : i, STEP, w); return c; };
const to60 = (t) => { const c = make(t); for (let k = 0; k < 2400; k++) { drive(c, { gas: 1 }, STEP, W); if (c.v > 26.8) return k / 60; } return 99; };

test('weight and power: each type pulls, brakes and turns like what it is', () => {
  const s = Object.fromEntries(NAMES.map((n, i) => [n, to60(i)])); for (const n of NAMES) assert.ok(s[n] > 4 && s[n] < 22, `${n}: ${s[n]} s to sixty`); assert.ok(s.truck > s.sedan * 1.6 && s.police < s.sedan * 0.85 && s.big < s.suv);
  const stop = (t, w = W) => { const c = make(t); body(c); c.b.vx = 20; c.v = 20; run(c, 12, { brake: 1 }, w); assert.ok(abs(c.v) < 0.3 || c.b.back); return c; }, abs = Math.abs; const way = (t, w) => { const c = make(t); c.b.vx = 20; let n = 0; while (c.b.vx > 0.4 && n++ < 1200) drive(c, { brake: 1 }, STEP, w || W); return c.x; }; stop(0);
  assert.ok(way(T.sedan) < way(T.van) && way(T.van) < way(T.truck)); assert.ok(way(T.sedan, { slick: slick({ white: 1 }) }) > way(T.sedan) * 1.4, 'snow'); assert.ok(way(T.sedan, { slick: slick({ wet: 1 }) }) > way(T.sedan) * 1.2, 'rain');
  const bend = (t) => { const c = make(t, {}); c.b.vx = 12; run(c, 1.2, { gas: 0.3, steer: -1 }); return c.h; }; assert.ok(bend(T.hatch) > bend(T.truck) * 1.2); assert.ok(bend(T.hatch) > 0.7, 'left on the stick is left on the road');
});
test('the car stands still when nobody touches it, goes back on the brake, and never gains speed from nothing', () => {
  const c = make(0); run(c, 5, {}); assert.ok(Math.hypot(c.x, c.y) < 0.01); run(c, 3, { brake: 1 }); assert.ok(c.v < -2 && c.x < -2, 'backwards'); run(c, 2, { gas: 1 }); assert.ok(c.v > 2, 'and forward again');
  for (let t = 0; t < KINDS.length; t++) { const d = make(t); d.b.vx = 22; d.b.vy = 6; d.b.yr = 2.4; let e = Infinity; for (let k = 0; k < 600; k++) { drive(d, COAST, STEP, W); const E = d.b.m * (d.b.vx ** 2 + d.b.vy ** 2) + d.b.i * d.b.yr ** 2; assert.ok(E <= e * 1.0005 + 1, `${NAMES[t]} at ${k}: ${E} after ${e}`); e = E; } assert.ok(e < 5, `${NAMES[t]} comes to rest`); }
});
test('the hand brake throws the back out, the wheel catches it again', () => {
  const c = make(T.sedan); c.b.vx = 15; let out = 0; run(c, 0.8, (t, q) => { out = Math.max(out, Math.abs(q.b.slide)); return { steer: -1, hand: true }; }); assert.ok(out > 0.25, `slides by ${out}`); assert.ok(c.b.skid > 0.2, 'the tyres cry'); run(c, 2, { gas: 0.6 }); assert.ok(Math.abs(c.b.slide) < 0.12, 'straight again'); assert.ok(c.v > 4);
});
test('the body dips on the brakes, leans out of the bend, and the gears go up one after the other', () => {
  const c = make(T.old); c.b.vx = 18; run(c, 0.4, { brake: 1 }); assert.ok(c.dip > 0.03); const d = make(T.big); d.b.vx = 13; run(d, 0.6, { gas: 0.3, steer: -1 }); assert.ok(d.lean > 0.04, 'to the right in a left bend'); const e = make(T.sedan); let last = 1; run(e, 14, () => { assert.ok(e.b.gear - last <= 1); last = e.b.gear; return { gas: 1 }; }); assert.ok(e.b.gear >= 4 && e.b.rpm > 2000);
});
/** A street of the simplest kind: walls to both sides, one across, a post. */
const LINES = [[-50, 6, 200, 6], [-50, -6, 200, -6], [60, -6, 60, 6]], POST = [30, 0, 0.2];
const touch = (q, r) => { let hit = false; for (const [ax, ay, bx, by] of LINES) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / (dx * dx + dy * dy))), ex = q[0] - ax - dx * t, ey = q[1] - ay - dy * t, d = Math.hypot(ex, ey); if (d < r && d > 1e-6) { q[0] += (ex / d) * (r - d); q[1] += (ey / d) * (r - d); hit = true; } } const ex = q[0] - POST[0], ey = q[1] - POST[1], d = Math.hypot(ex, ey), R = r + POST[2]; if (d < R && d > 1e-6) { q[0] += (ex / d) * (R - d); q[1] += (ey / d) * (R - d); hit = true; } return hit; };
const corners = (c) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [c.x + a * (c.len / 2) * Math.cos(c.h) - b * (c.w / 2) * Math.sin(c.h), c.y + a * (c.len / 2) * Math.sin(c.h) + b * (c.w / 2) * Math.cos(c.h)]);
test('no wall and no post lets a car through, at any speed and angle', () => {
  for (let k = 0; k < 160; k++) { const t = k % KINDS.length, h = ((k * 37) % 100) / 100 - 0.5, c = make(t, { x: -20 + (k % 7), y: ((k * 13) % 5) - 2, h, r: 0.3 }); c.b.vx = Math.cos(h) * (10 + (k % 9) * 4); c.b.vy = Math.sin(h) * (10 + (k % 9) * 4); let worst = 0;
    for (let s = 0; s < 240; s++) { const n = Math.max(1, Math.ceil(Math.hypot(c.b.vx, c.b.vy) * STEP / 0.25)); for (let q = 0; q < n; q++) { drive(c, { gas: 1, steer: Math.sin(s / 40 + k) }, STEP / n, W); const o = walls(c, touch); if (o) worst = Math.max(worst, o.speed); } if (s % 5 === 0) for (const [x, y] of corners(c)) assert.ok(Math.abs(y) < 6.35 && x < 60.35, `${NAMES[t]} ${k}: a corner at ${x.toFixed(1)}, ${y.toFixed(1)}`); }
    assert.ok(worst > 0.5, 'it did hit something'); }
});
test('two cars: the light one flies, nothing is gained, and a clip at the tail spins', () => {
  const a = make(T.truck, { h: 0 }), b = make(T.hatch, { x: 6.1, h: 0, w: 1.77, len: 4.08 }); a.b.vx = 12; let hit = null; for (let k = 0; k < 60 && !hit; k++) { drive(a, {}, STEP, W); drive(b, {}, STEP, W); hit = cars(a, b); } assert.ok(hit && hit.speed > 9); assert.ok(b.b.vx > 9 && a.b.vx > 7.5, 'the truck hardly notices'); assert.ok(!overlap(a, b), 'apart again'); const p = a.b.m * a.b.vx + b.b.m * b.b.vx; assert.ok(p < a.b.m * 12.1);
  const c = make(0, { x: 0, y: 0, h: Math.PI / 2 }), d = make(0, { x: -2, y: -6 }); c.h = 0; d.h = Math.PI / 2; d.b.vx = 0; d.b.vy = 11; d.b.yr = 0; hit = null; for (let k = 0; k < 90 && !hit; k++) { drive(d, {}, STEP, W); hit = cars(d, c); } assert.ok(hit); assert.ok(Math.abs(c.b.yr) > 0.6, `spins: ${c.b.yr}`);
});
test('a person in front feels the car, one beside it does not', () => { const c = make(0); c.b.vx = 9; assert.ok(person(c, { x: 2.5, y: 0.3 }) > 8); assert.equal(person(c, { x: 0, y: 2 }), 0); assert.ok(person(c, { x: 0, y: 1.1 }) < 2, 'brushed by the flank'); });
test('damage: a tap costs nothing, a wall at forty does, and four of those are the end', () => {
  const c = make(0), k = (speed) => hurt(c, { x: 2.4, y: 0, speed, rub: 0 }, c.b.K.tough); k(1.5); assert.equal(c.b.health, 100); const one = k(18); assert.equal(one.side, 0); assert.ok(one.lost > 20 && one.lost < 70); k(18); k(18); k(18); k(18); assert.equal(c.b.health, 0); c.b.on = true; run(c, 2, { gas: 1 }); assert.ok(c.v < 0.1, 'a dead engine pulls nothing');
});
test('wedged in: there is always a way out', () => { const c = make(0, { y: 5.6, h: 1.2 }), free = (x, y, h) => Math.abs(y) < 3 && x < 55; const p = loose(c, free); assert.ok(p && free(...p)); assert.ok(hull(c).length > 20); });

const { net, ready, way, tileAt, toLocal, findWay, createChase, into, round, createSeat, sits, beside, createGuide, light } = await import('./fixtures/drive.mjs');
/** Does every metre of the way run along a street in the direction its signs allow? */
const lawful = (r) => { let bad = 0; for (let i = 0; i + 3 < r.pts.length; i += 2) { const mx = (r.pts[i] + r.pts[i + 2]) / 2, my = (r.pts[i + 1] + r.pts[i + 3]) / 2, a = Math.atan2(r.pts[i + 3] - r.pts[i + 1], r.pts[i + 2] - r.pts[i]), l = Math.hypot(r.pts[i + 2] - r.pts[i], r.pts[i + 3] - r.pts[i + 1]); if (l < 1.2) continue; let ok = false; for (let k = 0; k < 9; k++) for (const e of net.grid.get(`${Math.floor(mx / 80) + (k % 3) - 1},${Math.floor(my / 80) + ((k / 3) | 0) - 1}`) || []) for (const q of [e, e ^ 1]) { if (!net.open[q]) continue; const p = net.to[q ^ 1], n = net.to[q], dx = net.x[n] - net.x[p], dy = net.y[n] - net.y[p], t = Math.max(0, Math.min(1, ((mx - net.x[p]) * dx + (my - net.y[p]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(net.x[p] + dx * t - mx, net.y[p] + dy * t - my) < 0.3 && Math.cos(Math.atan2(dy, dx) - a) > 0.98) ok = true; } if (!ok) bad += l; } return bad; };
test('ways by car: over the whole city, never against a one-way street, and each turn is told', async () => {
  for (const [name, a, b, most] of [['34th St to Times Sq', [-73.9857, 40.7484], [-73.9862, 40.7575], 2.6], ['Times Sq to Wall St', [-73.9862, 40.7575], [-74.0089, 40.7066], 1.6], ['Midtown to Williamsburg', [-73.9780, 40.7527], [-73.9573, 40.7140], 2.2], ['Harlem to Coney Island', [-73.9465, 40.8116], [-73.9792, 40.5755], 1.7], ['Union Sq to the Bronx', [-73.9904, 40.7357], [-73.9262, 40.8296], 1.6]]) {
    const A = toLocal(...a), B = toLocal(...b), t0 = performance.now(), r = await way(A, B, tileAt, ready), D = Math.hypot(A[0] - B[0], A[1] - B[1]); assert.ok(r, name); if (process.env.SHOW) console.log(name, Math.round(D), Math.round(r.len), Math.round(r.time / 60) + ' min', net.tiles.size + ' tiles', Math.round(performance.now() - t0) + ' ms', r.steps.map((s) => `${Math.round(s.at)} ${s.kind} ${s.name}`).join(' | '));
    assert.ok(r.len >= D * 0.95 && r.len < D * most + 500, `${name}: ${Math.round(r.len)} m for ${Math.round(D)} m`); assert.ok(lawful(r) < 1, `${name}: ${lawful(r)} m against the signs`); assert.equal(r.steps[0].kind, 'start'); assert.equal(r.steps.at(-1).kind, 'arrive'); for (let i = 1; i < r.steps.length; i++) assert.ok(r.steps[i].at >= r.steps[i - 1].at); }
  const A = toLocal(-73.9857, 40.7484), s = net.snap(...A), h = Math.atan2(net.y[net.to[s.e]] - net.y[net.to[s.e ^ 1]], net.x[net.to[s.e]] - net.x[net.to[s.e ^ 1]]), r = net.route(s.x, s.y, s.x + Math.cos(h) * 20, s.y + Math.sin(h) * 20, h); assert.ok(r.len < 30, 'along the same piece');
});

test('the camera: behind the car, never in a wall, quiet when the car is', () => {
  const C = createChase(), c = make(0), world = { height: () => 0, clear: (ax, ay, bx, by) => { let f = 1; for (const Y of [6, -6]) if ((ay - Y) * (by - Y) < 0) f = Math.min(f, (Y - ay) / (by - ay)); return f; }, things: () => ({ posts: [], boxes: [], hang: [] }) }; C.reset(c); let jump = 0, last = null;
  for (let k = 0; k < 900; k++) { drive(c, { gas: 0.7, steer: Math.sin(k / 45) * 0.5, hand: k > 600 && k < 640 }, STEP, W); if (Math.abs(c.y) > 4) { c.y = Math.sign(c.y) * 4; c.b.vy *= -0.2; } const R = C.update(STEP, c, world, { dx: k === 300 ? 0.7 : 0, dy: 0, back: k > 800 && k < 840 }, { aspect: 1.7 }); assert.ok(Math.abs(R.y) < 5.98, `lens at ${R.y}`); assert.ok(R.z > 0.4 && Number.isFinite(R.x + R.tx + R.fov)); if (last && k > 10 && k !== 300 && (k < 800 || k > 842)) jump = Math.max(jump, Math.hypot(R.x - last[0] - c.b.vx * STEP, R.y - last[1] - c.b.vy * STEP)); last = [R.x, R.y]; } assert.ok(jump < 0.75, `jumps by ${jump.toFixed(2)} m`); assert.ok(into({ x: 5, y: 0, h: 0.3, l: 2, w: 2 }, 0, 0, 0, 10, 0) < 0.5);
});
test('in and out: round the car to the door, and out where there is room', () => {
  const c = make(0, { x: 10, y: 5, h: 0.7 }), me = { x: 10, y: 5, z: 0.15, heading: 0, speed: 0 }; let sat = 0, gone = 0; const S = createSeat({ me, blocked: (x, y) => { const l = [(x - 10) * Math.cos(0.7) + (y - 5) * Math.sin(0.7), (y - 5) * Math.cos(0.7) - (x - 10) * Math.sin(0.7)]; return l[1] > 1.2; }, height: () => 0.15 }); me.x = 10 + Math.cos(0.7) * -1 + Math.sin(0.7) * 1.8; me.y = 5 + Math.sin(0.7) * -1 - Math.cos(0.7) * 1.8;
  S.enter(c, { row: 0, done: () => sat++, out: () => gone++ }); let t = 0; while (!sat && t < 8) { S.step(1 / 60); t += 1 / 60; } assert.ok(t < 5, `takes ${t.toFixed(1)} s`); assert.ok(me.seat); S.step(1 / 60); assert.ok(Math.hypot(me.x - 10, me.y - 5) < 1); assert.ok(S.leave()); for (let k = 0; k < 90; k++) S.step(1 / 60); assert.equal(gone, 1); assert.ok(!me.seat); const v = (me.y - 5) * Math.cos(0.7) - (me.x - 10) * Math.sin(0.7); assert.ok(v < -1.1, 'out on the free side'); assert.ok(round(c, [10 - 3, 5 + 3], beside(c, 0, -1)).length > 1); assert.ok(sits(c, 0, 1)[2] > 0.3);
});
test('the line to a goal: told in turns, found again after a wrong one, gone on arrival', async () => {
  const s = net.snap(...toLocal(-73.9857, 40.7484)), at = { x: s.x, y: s.y, h: null, v: 0 }, seen = []; const G = createGuide({ way: findWay, at: () => at, emit: (n, d) => seen.push(n, d.to.name) }), [gx, gy] = toLocal(-73.9680, 40.7614); assert.ok(await G.set({ x: gx, y: gy, name: 'the bridge' })); const T = G.track, says = new Set(); for (let d = 0; d < T.len && G.to; d += 6) { [at.x, at.y] = T.pos(d); G.update(0.21); if (G.now) says.add(G.now.small); } assert.deepEqual(seen, ['there', 'the bridge']); assert.ok([...says].some((q) => /^Turn (left|right) on /.test(q)), [...says].join(' | ')); assert.equal(G.now, null);
  await G.set({ x: gx, y: gy }); [at.x, at.y] = [s.x + 260, s.y - 150]; const old = G.track; for (let k = 0; k < 40; k++) { G.update(0.21); await new Promise((r) => setTimeout(r, 5)); } assert.notEqual(G.track, old, 'a new way'); assert.ok(G.paths()[0].pts.length > 4); await G.set(null); assert.equal(G.paths().length, 0);
});
