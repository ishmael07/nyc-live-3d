// The live data lies, stops, stutters and comes late. Nobody in the city may notice more than a train that waits: made-up answers in made-up time, the page's own code.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Clock } from '../src/live/clock.js';
import { Live } from '../src/live/feeds.js';
import { linesOf } from '../src/live/fleet.js';
import { Network } from '../src/live/network.js';
import { Timetable, serviceDay } from '../src/live/timetable.js';
import { Buses } from '../src/live/buses.js';
import { FEEDS } from '../src/config.js';
const J = (n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url)));
const net = new Network(J('subway')), tj = J('timetable'), T0 = Date.UTC(2026, 11, 14, 17) / 1000;
globalThis.document ||= { hidden: false, addEventListener() {} };
/** A city whose time we wind by hand. off: how wrong the visitor's clock is. */
function city(off = 0) { const c = { t: T0, off }; c.clock = new Clock(() => c.t + c.off); c.live = new Live({ net, bus: { apply() {}, clear() {} }, loadTimetable: async () => new Timetable(tj, net), clock: c.clock, timeOf: async () => c.witness ?? null }); return c; }
test('a wrong clock is put right, a feed that stands still is not taken for a clock', () => {
  for (const off of [10800, -10800, 400]) { let t = T0; const c = new Clock(() => t + off); assert.equal(c.stamp(t - 5), true, 'one stamp proves nothing'); t += 30; assert.equal(c.stamp(t - 6), false); if (Math.abs(off) > 600) assert.ok(Math.abs(c.now() - t) < 12, `${c.now() - t}`); else { let last = c.now(); for (let k = 0; k < 9000; k++) { t += 1; const n = c.now(); assert.ok(n > last && n - last < 1.2); last = n; } assert.ok(Math.abs(c.now() - t) < 12); } }
  let t = T0; const c = new Clock(() => t); for (let k = 0; k < 60; k++) { t += 10; c.stamp(T0); assert.ok(Math.abs(c.now() - t) < 0.01, 'ten minutes of the same file: the clock runs on'); }
  let u = T0; const w = new Clock(() => u + 7200); w.stamp(u); w.told(u); assert.ok(Math.abs(w.now() - u) < 1, 'our own server as a witness');
});
const trip = (u, now, o = {}) => ({ ...u, source: 'live', cur: null, ts: now, assigned: true, ...o });
const tt = new Timetable(tj, net), sample = (t, n = 60) => tt.running(t).filter((u) => u.stops.length > 6 && u.stops[0].arr < t + 200 && net.before(u.route, u.dir, u.stops.map((s) => s.id), 1).length).slice(0, n);
test('one answer without a train: it runs on; after a minute and a half it goes, but not under its rider', () => {
  const c = city(), L = c.live, all = sample(T0).map((u) => trip(u, T0)); L.status.subway = 'live'; L.apply(all, T0); const id = all[3].id, tr = L.trains.get(id), mine = L.trains.get(all[5].id); assert.ok(tr && mine); L.aboard = () => mine;
  for (let s = 0; s <= 80; s += 10) { c.t = T0 + s; L.apply(all.filter((u) => u.id !== id && u.id !== mine.id), c.t); for (let k = 0; k < 20; k++) for (const t of L.trains.values()) { const a = t.dist, v0 = t.speed || 0; t.step(c.t + k / 2); if (a != null && k) assert.ok(t.dist - a <= Math.max(v0, t.speed) * 0.5 + 0.6 && t.dist >= a - 0.01, `${t.dist - a}`); } assert.equal(L.trains.get(id), tr); }
  for (let s = 90; s < 900; s++) { c.t = T0 + s; mine.step(c.t); if (s % 10 === 0) { const was = L.trains.get(mine.id) === mine, at = mine.where(c.t).at; L.apply(all.filter((u) => u.id !== id && u.id !== mine.id), c.t); if (was && L.trains.get(mine.id) !== mine) { assert.ok(at && !(mine.speed > 0.1), 'let out at a platform'); break; } } assert.ok(s < 890, 'and in the end it goes'); } assert.ok(!L.trains.has(id));
});
test('from live to timetable and back: the same trains under other numbers, none jumps, none turns round', () => {
  const c = city(), L = c.live, now = T0, all = sample(now, 80); L.status.subway = 'live'; L.apply(all.map((u) => trip(u, now, { id: `live|${u.id}` })), now); const before = new Map([...L.trains.values()].map((t) => [t, null])); assert.ok(before.size > 50); for (const t of before.keys()) { t.step(now - 0.5); t.step(now); before.set(t, [...t.pos]); }
  L.status.subway = 'schedule'; L.apply(all.map((u) => ({ ...u, stops: u.stops.map((s) => ({ ...s, arr: s.arr + 12, dep: s.dep + 12 })) })), now); let kept = 0; for (const [t, p] of before) { if (L.trains.get(t.id) === t) kept++; t.step(now + 0.1); assert.ok(Math.hypot(t.pos[0] - p[0], t.pos[1] - p[1]) < 4, 'stays where it was'); } assert.ok(kept >= before.size * 0.97, `${kept} of ${before.size}`); const one = [...before.keys()][7]; assert.equal(L.trains.get(`live|${one.id}`), one, 'the old number still leads to it');
});
test('a forecast that is suddenly three minutes off does not make a train jump that somebody sees', () => { const c = city(), L = c.live; L.status.subway = 'live'; const all = sample(T0, 30); L.apply(all.map((u) => trip(u, T0)), T0); let t = T0; for (let k = 0; k < 1200; k++) { t += 0.1; if (k === 60) L.apply(all.map((u) => trip({ ...u, stops: u.stops.map((s) => ({ ...s, arr: s.arr - 180, dep: s.dep - 180 })) }, t)), t); if (k === 700) L.apply(all.map((u) => trip(u, t)), t); for (const x of L.trains.values()) { const a = [...x.pos], first = x._t == null; x.step(t); if (!first) assert.ok(Math.hypot(x.pos[0] - a[0], x.pos[1] - a[1]) < 27 * 0.1 + 0.5, `${x.route} ${Math.hypot(x.pos[0] - a[0], x.pos[1] - a[1])} at ${k}`); } } });
test('the feed stands still for ten minutes: after three the timetable takes over, the clock stays right; a timetable that does not load is asked for again', async () => {
  const c = city(), L = c.live, old = globalThis.fetch; const { default: P } = { default: null }; void P; let n = 0; L.loadTimetable = async () => { if (n++ < 1) throw new Error('503'); return tt; }; globalThis.fetch = async () => { throw new Error('offline'); };
  try { await L.pollSubway(); assert.equal(L.status.subway, 'error'); clearTimeout(L._ttT); L._ttT = null; await L.pollSubway(); assert.equal(L.status.subway, 'schedule'); assert.ok(L.trains.size > 100); assert.ok(Math.abs(L.now() - c.t) < 0.01); } finally { globalThis.fetch = old; }
});
test('every file of the feed knows its lines', () => { const all = FEEDS.subwayGroups.flatMap(linesOf); for (const r of Object.keys(net.routes || J('subway').routes)) assert.ok(all.includes(r), r); });
test('the two days on which the clocks change', () => { const d = (iso, o) => serviceDay(Date.parse(iso), o).date; assert.equal(d('2026-11-02T04:30:00Z', 0), '20261101'); assert.equal(d('2026-11-02T04:30:00Z', -1), '20261031'); assert.equal(d('2026-03-09T04:30:00Z', 0), '20260309'); assert.equal(d('2026-03-09T04:30:00Z', -1), '20260308'); assert.equal(d('2026-01-01T12:00:00Z', -1), '20251231'); assert.ok(tt.running(Date.UTC(2027, 7, 11, 17) / 1000).length > 200, 'past its last day the timetable still serves'); });
test('a bus: left out of answers it drives on; its way fails to load and comes later; without a way it is not drawn', async () => {
  const bj = J('bus'), id = 'M15', B = new Buses(bj, 'http://x/'), old = globalThis.fetch, now0 = Date.now; let bad = true, clock = now0(); Date.now = () => clock;
  globalThis.fetch = async () => (bad ? { ok: false, status: 503 } : { ok: true, status: 200, json: async () => JSON.parse(readFileSync(new URL(`../public/data/bus/${id}.json`, import.meta.url))) });
  try {
    const say = (lat, lng, ts) => ({ vehicleId: 'b1', lat, lng, ts, trip: { routeId: id } }); B.apply([say(40.75, -73.97, T0)], T0); const b = B.list[0]; B.step(b, T0, 0.1, true); await B.shapes.get(id).ready; B.step(b, T0, 0.1, true); assert.equal(b.astray, true); bad = false; clock += 21e3; B.step(b, T0, 0.1, true); await B.shapes.get(id).ready; const s = B.shapes.get(id).list[0], ll = s.ll[Math.floor(s.ll.length / 3)], l2 = s.ll[Math.floor(s.ll.length / 3) + 4];
    B.apply([say(ll[1], ll[0], T0 + 30)], T0 + 30); B.step(b, T0 + 30, 0.1, true); assert.equal(b.astray, false); B.apply([say(l2[1], l2[0], T0 + 60)], T0 + 60); let t = T0 + 60, far = 0; const x0 = b.x, y0 = b.y; for (let k = 0; k < 1800; k++) { t += 0.1; if (k % 300 === 299) B.apply([], t, t); const a = [b.x, b.y]; B.step(b, t, 0.1, true); assert.ok(Math.hypot(b.x - a[0], b.y - a[1]) < 2.6, `no jump: ${Math.hypot(b.x - a[0], b.y - a[1])} at ${k}`); far = Math.max(far, Math.hypot(b.x - x0, b.y - y0)); } assert.equal(B.list.length, 1, 'in view it stays'); assert.ok(far > 150, `and drives on: ${far}`); B.step(b, t, 0.1, false); B.apply([], t, t); assert.equal(B.list.length, 0, 'out of view it goes');
  } finally { globalThis.fetch = old; Date.now = now0; }
});
test('new answers are worked in piece by piece, and the city is the same as if it had been done at once', () => {
  const a = city().live, b = city().live, all = sample(T0, 80).map((u) => trip(u, T0)); a.status.subway = b.status.subway = 'live'; a.apply(all, T0); let n = 0; for (const _ of b.slices(all, T0)) { n++; assert.equal(b.upcoming.length, 0, 'nobody sees half a list of departures'); } assert.ok(n >= Math.floor(all.length / 12) && n > 3, `${n} pieces`);
  assert.deepEqual([...b.trains.keys()].sort(), [...a.trains.keys()].sort()); assert.equal(b.upcoming.length, a.upcoming.length); for (const [id, t] of a.trains) assert.deepEqual(b.trains.get(id).pos, t.pos);
});

test('what the MTA answers goes to the page in small heaps, complete and in order', async () => {
  const { heaps, HEAP } = await import('../src/live/feeds.worker.js'), f = { ts: 77, trips: Array.from({ length: 95 }, (_, i) => ({ id: i })), vehicles: Array.from({ length: 1201 }, (_, i) => ({ id: i })), alerts: [] }, got = { trips: [], vehicles: [], alerts: [] }; let last = null;
  for (const h of heaps(f)) { last = h; if (h.list) { assert.ok(h.list.length <= HEAP[h.k]); got[h.k].push(...h.list); } }
  assert.deepEqual([last.ts, last.done], [77, true]); assert.deepEqual(got.trips, f.trips); assert.deepEqual(got.vehicles, f.vehicles); assert.equal(got.alerts.length, 0);
});
test('a new answer with trains gives every stop its own list of arrivals again', () => {
  const c = city(), L = c.live, now = L.now(), ids = Object.keys(L.net.stops).filter((k) => L.net.stops[k].r.length).slice(0, 3), trip = (id, t) => ({ id, route: 'A', dir: 'N', stops: ids.map((k, i) => ({ id: k, arr: now + t + i * 60, dep: 0 })) });
  L.upcoming = [trip('b', 200), trip('a', 100)]; assert.deepEqual(L.arrivals([ids[0]]).map((a) => a.trip.id), ['a', 'b']); assert.equal(L.arrivals([ids[1], ids[2]]).length, 4);
  L.upcoming = [trip('c', 50)]; assert.deepEqual(L.arrivals([ids[0]]).map((a) => a.trip.id), ['c']);
});
