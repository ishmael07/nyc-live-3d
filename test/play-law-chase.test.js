// Chases in the real streets: winnable, not unfair at the start, and a road block that always leaves a way through. The runaway drives like somebody who knows the streets but no tricks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { town } from './fixtures/law.mjs';
import { createRoads } from '../src/walk/play/law/road.js';

let dice = 9; Math.random = () => ((dice = (dice * 16807) % 2147483647) / 2147483647); // the same traffic every time
const T = await town(-73.9857, 40.7484, { seed: 21 }), { law, me, play, W, rnd } = T, F = law.force, { traffic, streets } = W, R = createRoads({ streets, traffic, rnd }), X0 = me.x, Y0 = me.y;
const road = (x, y, d) => { for (let i = 0; i < 800; i++) { const a = rnd() * 6.28, q = R.near(x + Math.cos(a) * d, y + Math.sin(a) * d, null, 25)[0]; if (!q || q.e.len < 30) continue; const p = traffic.roads.at(q.e, q.d, 0, q.u).slice(); if (F.free(p[0], p[1], 7)) return p; } return null; };
const mount = (p) => { const car = traffic.make(1, p[0], p[1], p[2]); car.kind = 'car'; car.owned = true; traffic.extra.push(car); traffic.mine = car; play.vehicle = car; play.drive = { car, leave() { play.vehicle = null; traffic.mine = null; } }; me.x = car.x; me.y = car.y; return car; };
const off = (car) => { const i = traffic.extra.indexOf(car); if (i >= 0) traffic.extra.splice(i, 1); play.vehicle = null; traffic.mine = null; };
const hot = (n) => { law.heat.crime('police', { x: me.x, y: me.y, car: null, worn: null }, { cop: true }); for (let i = 0; law.level < n && i < 9; i++) { law.heat.update(25, { seen: true, x: me.x, y: me.y, car: null, worn: null }); law.heat.crime('ram', { x: me.x, y: me.y, car: null, worn: null }, { cop: true }); } return law.level; };

test('a road block leaves room for a car on one side', () => {
  let made = 0; for (let i = 0; i < 40 && made < 6; i++) { law.reset(); play.cast.clear(); const p = road(X0, Y0, 20 + rnd() * 60); if (!p) continue; const car = mount(p); car.v = 14; const b = F.roadBlock(); if (b) { made++; const c = b[0].car, n = R.near(c.x, c.y, null, 20)[0]; let best = 0, run = 0; const P = traffic.roads.at(n.e, n.d, 0, n.u).slice(); for (let o = -14; o <= 14; o += 0.2) { const x = P[0] - Math.sin(P[2]) * o, y = P[1] + Math.cos(P[2]) * o, k = streets.kerb(x, y); let ok = k < 0.3 && !streets.blocked(x, y); for (const u of b) { const q = u.car, dx = x - q.x, dy = y - q.y, f = dx * Math.cos(q.h) + dy * Math.sin(q.h), l = -dx * Math.sin(q.h) + dy * Math.cos(q.h); if (Math.abs(f) < 2.5 && Math.abs(l) < 1) ok = false; } run = ok ? run + 0.2 : 0; best = Math.max(best, run); } assert.ok(best >= 2.4, `only ${best.toFixed(1)} m free`); assert.ok(b.length <= 3 && Math.hypot(c.x - me.x, c.y - me.y) > 60); } off(car); }
  assert.ok(made >= 3, `${made} of 40`);
});
test('a runaway who knows the streets but no tricks: some get away, hardly anybody is stopped at the first corner', async () => {
  T.fps = 24; const out = []; for (let r = 0; r < 4; r++) {
    law.reset(); play.cast.clear(); me.x = X0; me.y = Y0; me.speed = 0; await T.run(1.5); let p = null; for (let i = 0; i < 9 && !p; i++) p = road(me.x, me.y, 40); assert.ok(p); const car = mount(p); let bot = null, t = 0, stop = 0; const goal = () => { const g = road(me.x, me.y, 220 + rnd() * 160) || p; bot = R.bot(car, { to: { x: g[0], y: g[1] }, v: 18, siren: true, done: goal }); }; goal();
    await T.run(5, (dt) => { R.update(dt); Object.assign(me, { x: car.x, y: car.y, heading: car.h, yaw: car.h, speed: car.v }); }); hot(2); const n = await T.run(62, (dt) => { t += dt; if (play.vehicle) { R.update(dt); Object.assign(me, { x: car.x, y: car.y, heading: car.h, yaw: car.h, speed: car.v }); } else if (!stop) stop = t; }, () => law.over || (t > 5 && !law.level)); bot.stop(); out.push({ over: law.over, away: !law.level, t: n, stop, level: law.level }); if (law.over) { play.walk.pace = 1; await T.run(8, null, () => !law.over); } off(car);
  }
  const told = out.map((o) => `${o.over ? 'held' : o.away ? 'away' : 'on'} ${o.t.toFixed(0)}s`).join(', '); assert.ok(out.filter((o) => o.away || !o.over).length >= 2, told); assert.ok(out.filter((o) => o.stop && o.stop < 6).length <= 1, told); assert.ok(T.ms / T.frames < 6, `${T.ms / T.frames} ms`); console.log('#', told, `${(T.ms / T.frames).toFixed(2)} ms a frame`);
});
test('left standing in the lane: a ticket, but not for a moment at the kerb', async () => {
  law.reset(); play.cast.clear(); const { log, store } = T; store.data.cash = 50000; const p = road(X0, Y0, 30), car = mount(p); car.v = 0; play.vehicle = null; traffic.mine = null; play.emit('car-out', { car }); me.x = car.x + 5; me.y = car.y; log.notes.length = 0; await T.run(20); play.emit('car-in', { car }); assert.equal(store.cash, 50000); assert.equal(log.notes.length, 0); play.emit('car-out', { car }); me.x = car.x + 32; me.y = car.y + 12; await T.run(48); assert.equal(store.cash, 50000); play.emit('car-in', { car }); assert.equal(store.cash, 38500); assert.match(log.notes.at(-1)[0], /\$115/); off(car);
});
