// The cars on the highways: they get through where the roads cross and run together, nobody drives through another, and whoever changes lanes says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import './lib/onhills.mjs';
import { world } from '../scripts/check/world.mjs';
import { overlap } from '../src/walk/play/car/crash.js';
import { hills } from '../src/height.js';

/** Lets the city run and looks at every car in every step. */
async function watch(lng, lat, secs) {
  const W = await world(lng, lat, { seed: 7 }), T = W.traffic, E = T.roads.get('up').edges, r = { W, T, E, pace: 0, n: 0, moves: 0, told: 0, ends: new Map(), hits: new Map(), stood: new Map() };
  for (let i = 0; i < secs * 20; i++) { W.step(1 / 20); const C = T.cars; for (let a = 0; a < C.length; a++) { const c = C[a]; if (c.k !== 'up') continue; r.n++; r.pace += c.v / E[c.e].fast; if (c.lc >= 0 && c.lc < 0.9 && c.was >= 0) { r.moves++; if (c.sig) r.told++; } if (c.end) r.ends.set(c, `${E[c.e].name} ${c.x | 0},${c.y | 0}`); if (c.v < 0.2) r.stood.set(c, (r.stood.get(c) || 0) + 0.05);
    for (const o of C) { if (o === c || (o.k === 'up' && o.id < c.id) || Math.abs(o.x - c.x) > 14 || Math.abs(o.y - c.y) > 14 || Math.abs((o.z || 0) - (c.z || 0)) > 1.6) continue; const q = overlap(c, o); if (q && q.depth > 0.5) r.hits.set(`${c.id}-${o.id}`, `${c.x | 0},${c.y | 0} ${q.depth.toFixed(2)} m, the other ${o.k === 'up' ? 'on the highway' : 'on a street'}`); } } } return r;
}

test('the expressway at Atlantic Avenue: over Furman Street, not through it; ramps run in without touching; lanes are changed with the signal on', async () => {
  const r = await watch(-73.9985, 40.693, 70), net = r.W.streets.levels.net, over = []; for (const [x, y] of [[-1587, -5054], [-1603, -5098], [-1620, -5142], [-1632, -5175], [-1643, -5209]]) { const g = hills.true(x, y); assert.ok(g < 5, `the street at ${x},${y} lies ${g.toFixed(1)} m high`); net.all(x, y, 0, (e, k, z) => { if (/Expressway/.test(e.name)) over.push([x, y, z]); }); }
  assert.ok(over.length >= 4); for (const [x, y, z] of over) assert.ok(z > 4.4, `only ${z.toFixed(1)} m of room at ${x},${y}`);
  assert.deepEqual([...r.hits.values()], []); assert.ok(r.n > 20000, `${r.n}`); assert.ok(r.pace / r.n > 0.7, `they drive at ${(r.pace / r.n).toFixed(2)} of what is allowed`); assert.ok(r.moves > 100, `${r.moves}`); assert.equal(r.told, r.moves); assert.deepEqual([...r.stood.values()].filter((s) => s > 25), []);
});

test('the Brooklyn end of the Brooklyn Bridge is no dead end', async () => {
  const r = await watch(-73.988, 40.6995, 60); assert.deepEqual([...r.ends.values()].filter((s) => /Brooklyn Bridge/.test(s)), []); assert.deepEqual([...r.hits.values()], []); assert.ok(r.pace / r.n > 0.6, `${(r.pace / r.n).toFixed(2)}`);
});

test('where a highway parts, no lane is sent across the one beside it', async () => {
  const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/walk/traffic.js', import.meta.url), 'utf8'); assert.match(src, /l\.over && l\.bd > best/);
  const W = await world(-73.9985, 40.693, { seed: 7 }), T = W.traffic, last = new Map(); let n = 0, bad = []; for (let i = 0; i < 40 * 20; i++) { W.step(1 / 20); for (const c of T.cars) { if (c.k !== 'up' || c.turn || !c.next || c.lc >= 0) continue; for (const o of T.cars) if (o.k === 'up' && o.id > c.id && !o.turn && o.next && o.lc < 0 && o.e === c.e && o.d === c.d && o.lane !== c.lane && o.next.e !== c.next.e) { const key = `${c.e} ${c.lane}>${c.next.e} ${o.lane}>${o.next.e}`; if (last.has(key)) continue; n++; last.set(key, 1); const other = `${c.e} ${c.lane}>${o.next.e} ${o.lane}>${c.next.e}`; if (last.has(other)) bad.push(key); } } }
  assert.ok(n > 2, `${n} partings seen`); assert.deepEqual(bad, []);
});
