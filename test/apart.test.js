// Trains on one track keep behind each other. At rush hour, by the timetable, 34 pairs stood in each other at a platform within six minutes.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Network } from '../src/live/network.js'; import { Timetable } from '../src/live/timetable.js'; import { Live } from '../src/live/feeds.js'; import { pickClass, carClass } from '../src/vehicles/fleet.js';
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const city = (at) => { const net = new Network(J('subway.json')); net.layouts = J('platforms.json'); const s = { now: at }, tt = new Timetable(J('timetable.json'), net), live = new Live({ net, loadTimetable: async () => tt, bus: { apply() {} }, clock: { now: () => s.now, stamp: () => false } }); live.status.subway = 'schedule'; return { live, tt, s }; };
const long = (t) => { const f = pickClass(t.route, t.tripId || t.id); return f.cars * carClass(f.cls).len; };
test('at rush hour no two trains stand in each other at a platform, none jumps, runs back or passes its stops by', () => {
  const { live, tt, s } = city(Date.UTC(2026, 11, 21, 22, 30) / 1000), t0 = s.now, last = new Map(), pairs = new Map(), missed = new Map(); let jumps = 0, back = 0, stops = 0, behind = 0, n = 0;
  for (let k = 0; k < 360 * 2; k++, s.now += 0.5) {
    if (k % 30 === 0) live.apply(tt.running(s.now, 5400), s.now); live.keepApart?.(s.now); const T = [...live.trains.values()]; for (const t of T) t.step(s.now);
    for (const t of T) { const o = last.get(t), p = t.pos; if (o) { if (Math.hypot(p[0] - o.x, p[1] - o.y) > 16) jumps++; if (t.path === o.path && t.dist < o.d - 0.05) back++; const at = t.path.at.findIndex((a, i) => i >= t.first && i < t.path.at.length - 1 && t.path === o.path && a > o.d + 3 && a < t.dist - 3); if (at >= 0) missed.set(t.id + at, `${t.route} ${t.path.ids[at]}`); if (t.speed < 0.05 && o.v >= 0.05) stops++; } last.set(t, { x: p[0], y: p[1], d: t.dist, v: t.speed, path: t.path }); }
    if (k % 20 || s.now - t0 < 60) continue; const by = new Map();
    for (const t of T) { if (t.asleep(s.now)) continue; n++; if (t.target(s.now) - t.dist > 700) behind++; const i = t.path.near(t.dist); if (Math.abs(t.path.at[i] - t.dist) > 60) continue; const key = `${t.path.ids[i]} ${t.dir} ${t.path.cs[i]?.own ?? ''}`; (by.get(key) || by.set(key, []).get(key)).push([t, t.dist - t.path.at[i]]); }
    for (const [key, l] of by) for (const a of l) for (const b of l) if (a[0].id < b[0].id && Math.abs(a[1] - b[1]) < (long(a[0]) + long(b[0])) / 2 - 6) pairs.set(a[0].id + b[0].id, `${key}: ${a[0].route} and ${b[0].route}, ${Math.abs(a[1] - b[1]).toFixed(0)} m`);
  }
  console.log({ pairs: pairs.size, jumps, back, stops, missed: missed.size, behind: (behind / n).toFixed(4) });
  assert.ok(stops > 800); assert.equal(pairs.size, 0, [...pairs.values()].slice(0, 9).join('; ')); assert.equal(jumps, 0); assert.equal(back, 0); assert.ok(missed.size < 6, [...missed.values()].slice(0, 9).join('; ')); assert.ok(behind / n < 0.02);
});
test('lines that lie one above the other in the real city do so here: their trains no longer drive through each other', async () => {
  const { Path } = await import('../src/live/network.js'), net = new Network(J('subway.json')); net.layouts = J('platforms.json'); const chain = (a, b, dir) => net.hop(a, b, dir) && new Path(net, [a, b], dir);
  const near = (A, B) => { const p = [0, 0, 0], q = [0, 0, 0]; let n = 0, worst = 99; for (let s = 0; s < A.len; s += 15) { A.point(s, p); for (let u = 0; u < B.len; u += 15) { B.point(u, q); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 9) continue; n++; worst = Math.min(worst, Math.abs(p[2] - q[2])); } } return [n, worst]; };
  assert.ok(net.stops.D20.z < net.stops.A32.z - 5, 'West 4 St: B D F M below A C E');
  const w = (id, dir) => { const nx = net.next[dir].get(id)[0], P = new Path(net, [id, nx], dir), o = [0, 0, 0]; P.point(40, o); return o[2]; }; for (const d of 'NS') assert.ok(Math.abs(w('D20', d) - net.stops.D20.z) < 0.5, 'its rails lie as deep as its platform');
  for (const [a, b, c, d, dir] of [['631', '629', '630', '629', 'N'], ['629', '626', '628', '627', 'N'], ['626', '629', '627', '628', 'S'], ['626', '621', '625', '624', 'N'], ['235', '239', '236', '237', 'S']]) { const [n, z] = near(chain(a, b, dir), chain(c, d, dir)); assert.ok(n > 3, `${a}>${b} runs along ${c}>${d}`); if (!(b === d || a === c)) assert.ok(z > 5, `${a}>${b} over ${c}>${d}: ${z.toFixed(1)} m apart`); }
  for (const k of net.edges.keys()) { const e = net.edges.get(k), f = e.f; if (f[2] > -3) continue; for (let i = 1; i < e.d.length; i++) { const l = e.d[i] - e.d[i - 1]; if (l > 4 && f[i * 3 + 2] < -3 && f[i * 3 - 1] < -3) assert.ok(Math.abs(f[i * 3 + 2] - f[i * 3 - 1]) / l < 0.075, `${k}: a slope of ${(Math.abs(f[i * 3 + 2] - f[i * 3 - 1]) / l).toFixed(3)}`); } }
  const { follow } = await import('../src/live/apart.js'), train = (id, a, b, back) => { const path = new Path(net, [a, b], 'S'); return { id, route: a[0] === 'R' ? 'N' : '7', tripId: id, dir: 'S', path, first: 0, dist: path.at[1] - back, times: [[0, 0], [100 + back, 130 + back]] }; }, A = train('a', '716', '718', 60), B = train('b', 'R08', 'R09', 200); follow([A, B], 50); assert.equal(B.lead?.o, A, 'Queensboro Plaza: the N waits for the 7 that stands on its rails');
});
