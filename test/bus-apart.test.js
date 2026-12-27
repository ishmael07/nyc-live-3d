// The feed often has two or three buses of a line at one spot, late ones that caught up with each other, and several at the first stop of a line. They stand behind each other or wait out of sight until there is room, never in each other.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import './lib/hook.mjs';
import { toLngLat, toLocal } from '../src/geo.js'; import { Buses } from '../src/live/buses.js'; import { boxes } from '../src/walk/drivers.js';
const J = JSON.parse(fs.readFileSync(new URL('../public/data/bus.json', import.meta.url))), near = new Map(); J.stops.forEach((s, i) => { const p = toLocal(s[2], s[3]); for (const r of s[4]) { const id = J.order[r]; if (!near.has(id)) near.set(id, []); near.get(id).push([...p, i]); } });
const old = globalThis.fetch; test.before(() => { globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(new URL(`../public/data/bus/${String(u).replace(/^.*data\/bus\//, '').split('?')[0]}`, import.meta.url))) }); }); test.after(() => { globalThis.fetch = old; });
/** list: [route, variant, metres on it, m/s, second in which it turns up]. How many seconds do two of those that can be seen stand in each other? The first two seconds after somebody turned up do not count. */
async function run(list, secs = 100, dt = 0.05) {
  const B = new Buses(J, '/'); B.stopsOf = (id) => near.get(id); const S = []; for (const [r, k] of list) { const e = B.loadShape(r); await e.ready; S.push(e.list[k]); } let now = 1000, bad = 0, seen = 0, way = 0; const who = new Set();
  for (let t = 0; t < secs; t += dt) {
    now += dt; if (t % 15 < dt) B.apply(list.map(([r, k, from, v, at], i) => { const s = S[i], L = s.len.at(-1), d = Math.min(L, from + Math.max(0, t - at) * v), p = B.at(s, d, [0, 0]), q = B.at(s, Math.min(L, d + 6), [0, 0]), o = B.at(s, Math.max(0, d - 6), [0, 0]), c = toLngLat(...p); return at > t + 1 ? null : { id: `b${i}`, lat: c[1], lng: c[0], ts: now, bearing: (Math.atan2(q[1] - o[1], q[0] - o[0]) * 180) / Math.PI, trip: { routeId: r } }; }).filter(Boolean), now, now);
    for (const b of B.list) { const x = b.x, y = b.y; B.step(b, now, dt, true); if (b.on && now - b.born > 2) way += Math.hypot(b.x - x, b.y - y); }
    for (const a of B.list) for (const b of B.list) { if (a.id >= b.id || a.astray || b.astray || now - a.born < 2 || now - b.born < 2) continue; seen += dt; if (boxes(a.x, a.y, Math.cos(a.h), Math.sin(a.h), 6.05, 1.15, b.x, b.y, Math.cos(b.h), Math.sin(b.h), 6.05, 1.15)) { bad += dt; who.add(`${a.id}-${b.id}`); } }
  }
  return { bad: Math.round(bad), seen: Math.round(seen), way: Math.round(way), who: [...who].join(' ') };
}
const CASES = {
  'three of a line in a bend': [['B48', 0, 9640, 1, 0], ['B48', 0, 9652, 1, 0], ['B48', 0, 9662, 0.5, 0]], 'the faster one behind catches up, where the line turns': [['B48', 0, 9560, 6, 0], ['B48', 0, 9660, 0.6, 0]],
  'at the first stop of the line': [['B48', 0, 0, 0, 0], ['B48', 0, 4, 0.5, 0], ['B48', 0, 9, 1, 0]], 'one turns up in front of one that stands': [['B41', 0, 5000, 0, 0], ['B41', 0, 5009, 0, 30]],
  'two of the M15 (not tuned on)': [['M15', 0, 3000, 5, 0], ['M15', 0, 3060, 1, 0]], 'the end of the Q58 (not tuned on)': [['Q58', 0, 2, 0, 0], ['Q58', 0, 6, 1, 0], ['Q58', 0, 300, 2, 15]],
};
for (const [name, list] of Object.entries(CASES)) test(`buses keep apart: ${name}`, async () => { const r = await run(list); if (process.env.SHOW) console.log(name, r); assert.ok(r.bad <= 1, `${r.bad} s in each other: ${r.who}`); assert.ok(r.seen > 20, 'they are to be seen'); });
test('a bus that the street holds back stands still, it does not creep into who is before it', async () => { // 0.06 m/s before: 23 seconds behind a waiting car at Grand Army Plaza were a metre and a half
  const B = new Buses(J, '/'); B.stopsOf = (id) => near.get(id); const e = B.loadShape('B41'); await e.ready; const s = e.list[0], p = B.at(s, 5000, [0, 0]), q = B.at(s, 5006, [0, 0]), c = toLngLat(...p); let now = 1000; B.apply([{ id: 'x', lat: c[1], lng: c[0], ts: now, bearing: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, trip: { routeId: 'B41' } }], now, now); const b = B.list[0]; b.speed = 6;
  for (let i = 0; i < 40; i++) B.step(b, (now += 0.05), 0.05, true); let a = b.sd; for (let i = 0; i < 400; i++) { B.step(b, (now += 0.05), 0.05, true); b.vis = Math.min(b.vis, 0); b.cap = 0; if (i === 60) a = b.sd; } /* as traffic.js does it */ assert.ok(b.sd - a < 0.05, `${(b.sd - a).toFixed(2)} m in 17 s`);
  for (let i = 0; i < 200; i++) B.step(b, (now += 0.05), 0.05, true); assert.ok(b.sd - a > 5, 'and drives on when the way is free');
});
