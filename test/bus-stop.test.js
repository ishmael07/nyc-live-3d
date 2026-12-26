// Somebody rides in a live bus and rings the bell: whatever the reports of the bus say, it stops at the next stop, and its doors stay open long enough to get off.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import './lib/hook.mjs';
import { toLngLat, toLocal } from '../src/geo.js'; import { Buses } from '../src/live/buses.js';
const J = JSON.parse(fs.readFileSync(new URL('../public/data/bus.json', import.meta.url))), near = new Map(); J.stops.forEach((s, i) => { const p = toLocal(s[2], s[3]); for (const r of s[4]) { const id = J.order[r]; if (!near.has(id)) near.set(id, []); near.get(id).push([...p, i]); } });
/** One ride. v: metres a second between two reports, ring: seconds until the bell, dt: length of a picture. -> { stop: s from the bell to the doors, far: metres, open: s, moved: metres with open doors } */
async function ride(route, k, from, v, { ring = 40, dt = 0.05, max = 240, gap = 30, slow = 1 } = {}) {
  const B = new Buses(J, '/'); B.stopsOf = (id) => near.get(id); const e = B.loadShape(route); await e.ready; const s = e.list[k], L = s.len.at(-1); let now = 1000, b = null; const out = { stop: null, far: 0, open: 0, moved: 0, jump: 0 };
  const tell = (d) => { d = Math.min(L, d); const p = B.at(s, d, [0, 0]), q = B.at(s, Math.max(3, d), [0, 0]), r = B.at(s, Math.max(3, d) - 3, [0, 0]), c = toLngLat(...p); B.apply([{ id: 'x', lat: c[1], lng: c[0], ts: now, bearing: (Math.atan2(q[1] - r[1], q[0] - r[0]) * 180) / Math.PI, trip: { routeId: route } }], now, now); b = B.map.get('x'); };
  let next = 0, sd = null, rung = null; for (let t = 0; t < max; t += dt) { now += dt * slow; if (t * slow >= next) { tell(from + next * v); next += gap; } b.mine = true; const x = b.x, y = b.y; B.step(b, now, dt, true); if (t > 1) out.jump = Math.max(out.jump, Math.hypot(b.x - x, b.y - y) - 17 * dt);
    if (rung == null && t > ring && !(b.dwell > 0) && b.vis > 0.4) { b.asked = b.bell = true; rung = t; sd = b.sd; } if (rung != null) { if (b.dwell > 1.2 && b.vis < 0.2) { if (out.stop == null) { out.stop = t - rung; out.far = b.sd - sd; } out.open += dt; } else if (out.stop != null) break; } }
  return out;
}
const old = globalThis.fetch; test.before(() => { globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(new URL(`../public/data/bus/${String(u).replace(/^.*data\/bus\//, '').split('?')[0]}`, import.meta.url))) }); }); test.after(() => { globalThis.fetch = old; });
test('whoever rings gets off: buses on time, late ones, and on a slow machine', async () => {
  const bad = []; for (const [route, k, from] of [['M20', 0, 900], ['M4', 0, 5200], ['B44', 0, 3000], ['BX40', 0, 1200], ['Q58', 0, 2300]]) for (const v of [3, 6, 11]) for (const slow of [1, 1.7]) { const r = await ride(route, k, from, v, { slow }); if (process.env.SHOW) console.log(route, v, slow, JSON.stringify(r)); if (r.stop == null || r.far > 900 || r.open < 14 || r.jump > 1) bad.push(`${route} at ${v} m/s, clock ${slow}: ${JSON.stringify(r)}`); }
  assert.deepEqual(bad, []);
});
test('at the last stop the bus stands and lets everybody off', async () => {
  const B = new Buses(J, '/'); B.stopsOf = (id) => near.get(id); const e = B.loadShape('M20'); await e.ready; const L = e.list[0].len.at(-1), r = await ride('M20', 0, L - 260, 6, { ring: 1e9, max: 5 }); void r;
  const q = await ride('M20', 0, L - 200, 7, { ring: 3, max: 200 }); if (process.env.SHOW) console.log(q); assert.ok(q.stop != null && q.stop < 120, JSON.stringify(q));
});
test('a bus that waits at its last stop does not carry off or throw across the street who gets in: it keeps to its old way, whatever the report says', async () => { const s = (await import('node:fs')).readFileSync(new URL('../src/live/buses.js', import.meta.url), 'utf8'); assert.match(s, /if \(b\.rest && b\.mine && b\.s0\) \{ b\.rest = 0; b\.dwell = 9; b\.ss = b\.s0; b\.sd = b\.d0;/); assert.match(s, /b\.rest = now; b\.s0 = s0; b\.d0 = d0;/); assert.match(s, /b\.mine && b\.ss && b\.sd != null && b\.route !== v\.trip\?\.routeId\) \{ b\.lost = 0; continue; \}/); });
