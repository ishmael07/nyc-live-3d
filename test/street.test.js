// The life of the streets on the real map: Times Square is full by day and not empty at five in the morning, nobody walks where cars drive, through others or out of nowhere, cars stop for lights and keep apart, buses pass what is parked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
import { core, heat, share, hourOf } from '../src/walk/people/places.js';
import { toLocal } from '../src/geo.js';
import { light, phase } from '../src/walk/signals.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), bus = { id: 'b', x: 0, y: 0, h: 0, vis: 5, speed: 5, dwell: 0, on: false, ox: 0, oy: 0 }, W = await city(-73.98565, 40.75795, { yaw: 1.25, buses: () => (bus.on ? [bus] : []) }), { me, walkers, traffic, streets } = W, ahead = (p, a = 0.8) => Math.abs(wrap(Math.atan2(p.y - me.y, p.x - me.x) - me.yaw)) < a, far = (p) => Math.hypot(p.x - me.x, p.y - me.y);
const cut = (a, al, aw, b, bl, bw, slack = 0.2) => { const c = Math.cos(a.h), s = Math.sin(a.h), dx = b.x - a.x, dy = b.y - a.y, u = Math.abs(dx * c + dy * s), v = Math.abs(-dx * s + dy * c), r = Math.abs(Math.cos(b.h - a.h)); return u < al / 2 + (r * bl + (1 - r) * bw) / 2 - slack && v < aw / 2 + (r * bw + (1 - r) * bl) / 2 - slack; };

test('the clock and the places decide how many people belong somewhere', () => {
  const at = (lng, lat) => toLocal(lng, lat); assert.ok(heat(...at(-73.9857, 40.758))[0] > 0.8, 'Times Square is hot'); assert.ok(heat(...at(-73.95, 40.60))[0] < 0.1, 'a street in Brooklyn is not'); assert.ok(share(14) > 2.5 * share(4)); assert.ok(share(13, 1) > share(22, 1), 'parks empty at night'); assert.ok(core(...at(-73.9857, 40.758)) && !core(...at(-73.9442, 40.8116)), 'green cabs belong to Harlem, not to Midtown'); assert.equal(typeof hourOf(0), 'number');
});
test('Times Square by day: a crowd that keeps to the sidewalks, waits for the light and never appears in plain view', () => {
  W.clock(14); W.run(3); assert.ok(walkers.list.length >= 140, `${walkers.list.length} people`); assert.ok(traffic.cars.length >= 60, `${traffic.cars.length} cars`);
  let old = new Set(walkers.list), n = 0, road = 0, close = 0, car = 0, popped = 0, gone = 0, hit = 0, pairs = 0, red = 0; const was = new Map();
  W.run(25, (i) => {
    const now = new Set(walkers.list); for (const p of now) { if (!old.has(p) && ahead(p) && far(p) < 58 && p.gone < 1 && streets.clear(me.x, me.y, p.x, p.y) > 0.98) popped++; const go = p.leg.kind === 'cross' && p.leg.go; if (go && was.get(p) === false && p.leg.sig) { const g = streets.tiles.get(p.k), nd = g?.nodes[p.node]; if (nd?.signal && light(p.leg.group, phase(nd.x, nd.y, W.now / 1000)) !== 2) red++; } was.set(p, go); } for (const p of old) if (!now.has(p) && ahead(p) && far(p) < 58 && p.gone < 0.9 && streets.clear(me.x, me.y, p.x, p.y) > 0.98) gone++; old = now; if (i % 30) return;
    for (const p of walkers.list) { n++; if (!p.cross && streets.kerb(p.x, p.y) < -0.15) road++; for (const o of walkers.list) if (o !== p && Math.abs(o.x - p.x) < 0.3 && Math.hypot(o.x - p.x, o.y - p.y) < 0.3) close++; for (const c of traffic.cars) { const u = (p.x - c.x) * Math.cos(c.h) + (p.y - c.y) * Math.sin(c.h), v = -(p.x - c.x) * Math.sin(c.h) + (p.y - c.y) * Math.cos(c.h); if (Math.abs(u) < c.len / 2 - 0.1 && Math.abs(v) < c.w / 2 - 0.1) car++; } }
    for (let a = 0; a < traffic.cars.length; a++) for (let b = a + 1; b < traffic.cars.length; b++) { const p = traffic.cars[a], q = traffic.cars[b]; pairs++; if (Math.abs(p.x - q.x) < 8 && Math.abs(p.y - q.y) < 8 && cut(p, p.len, p.w, q, q.len, q.w)) hit++; }
  });
  assert.equal(popped, 0, 'nobody appears in plain view'); assert.equal(gone, 0, 'or vanishes there'); assert.equal(car, 0, 'nobody stands in a car'); assert.ok(road <= n * 0.01, `${road} of ${n} on the road`); assert.ok(close <= n * 0.02, `${close} of ${n} inside each other`); assert.equal(red, 0, 'the cross street has red when people set out'); assert.ok(hit <= 12, `${hit} cars in each other in 50 looks`);
  assert.ok(traffic.cars.some((c) => c.v < 0.2 && !c.stay && c.brake > 0.5), 'some wait with their brake lights on'); assert.ok(walkers.list.filter((p) => ahead(p) && far(p) < 80).length > 35, 'most are where one looks');
});
test('whoever turns round finds the street behind just as full', () => {
  const y0 = me.yaw; for (let i = 1; i <= 72; i++) { me.yaw = y0 + (Math.PI * i) / 72; W.step(); } const n = walkers.list.filter((p) => ahead(p) && far(p) < 70).length; assert.ok(n > 40, `${n} people`); me.yaw = y0;
});
test('at five in the morning there are still people, but far fewer', () => {
  W.clock(5); walkers.reset(); traffic.clear(); W.run(3); const n = walkers.list.length; assert.ok(n > 40 && n < 135, `${n} people`); assert.ok(traffic.cars.length > 12 && traffic.cars.length < 62, `${traffic.cars.length} cars`);
});
test('a bus is steered past the parked cars and held behind what stands before it', () => {
  W.clock(14); const all = [...traffic.parked.values()].flat(); let best = null; // the straight street with most cars on the right-hand kerb of its cars
  for (const g of streets.tiles.values()) for (const f of g?.edges || []) { if (f.rank > 3 || !f.lanes?.some((q) => q.dir === 1)) continue; const n = f.pts.length, [ax, ay] = f.pts, bx = f.pts[n - 2], by = f.pts[n - 1], l = Math.hypot(bx - ax, by - ay), c = (bx - ax) / l, s = (by - ay) / l; if (l < 60 || f.len > l * 1.002 || Math.hypot((ax + bx) / 2 - me.x, (ay + by) / 2 - me.y) > 180) continue; const v = all.filter((p) => { const u = (p.x - ax) * c + (p.y - ay) * s, w = -(p.x - ax) * s + (p.y - ay) * c; return u > 28 && u < l - 4 && w < -1 && w > -9; }).map((p) => -(p.x - ax) * s + (p.y - ay) * c).sort((p, q) => p - q); if (v.length > (best?.v.length || 1)) best = { ax, ay, l, c, s, v }; } assert.ok(best, 'a street with parked cars');
  const { ax, ay, l, c, s, v } = best, o = v[v.length >> 1] + 1.7; // it comes along too close to them
  bus.on = true; bus.h = Math.atan2(s, c); let u = 4, hits = 0, seen = 0; bus.x = ax + c * u - s * o; bus.y = ay + s * u + c * o; W.run(26, () => { bus.vis = Math.min(5, (bus.vis || 0) + 0.02); bus.ox *= Math.exp(-1 / 60 / 2.2); bus.oy *= Math.exp(-1 / 60 / 2.2); u = Math.min(l - 8, u + bus.vis / 60); bus.x = ax + c * u - s * o + bus.ox; bus.y = ay + s * u + c * o + bus.oy; if (Math.hypot(bus.x - me.x, bus.y - me.y) < 180) seen++; for (const p of [...traffic.parked.values()].flat()) if (!p.off && Math.abs(p.x - bus.x) < 9 && Math.abs(p.y - bus.y) < 9 && Math.hypot(bus.x - me.x, bus.y - me.y) < 180 && cut(bus, 12.4, 2.55, p, p.l, p.w)) hits++; });
  bus.on = false; assert.ok(u > 18 && seen > 300, `it gets ahead: ${u}`); assert.equal(hits, 0, 'it never drives through a parked car'); assert.ok(Math.hypot(bus.ox, bus.oy) > 0.5, 'because it keeps to the left of them');
});
test('a bus that jumps to its place on the route lands on no car', () => {
  let n = 0; const at = (o) => { bus.x = o.x; bus.y = o.y; bus.h = o.h; bus.vis = bus.ox = bus.oy = 0; };
  for (let k = 0; k < 5; k++) { bus.on = true; at({ x: me.x + 90, y: me.y - 90 - k * 20, h: 1.25 }); W.run(0.1); const o = traffic.cars.find((q) => Math.hypot(q.x - bus.x, q.y - bus.y) > 30 && Math.hypot(q.x - me.x, q.y - me.y) < 150); if (!o) continue; n++; at(o); W.run(0.1); assert.ok(!traffic.cars.some((q) => cut(bus, 12, 2.4, q, q.len, q.w)), 'the place is free'); }
  bus.on = false; assert.ok(n > 2, 'there were cars to land on');
});
test('two pictures at the same moment do nobody any harm', () => {
  W.step(0); W.run(0.2); for (const p of walkers.list) assert.ok(Number.isFinite(p.x + p.y + p.z + p.heading + p.speed)); for (const c of traffic.cars) assert.ok(Number.isFinite(c.x + c.y + c.h + c.v));
});
