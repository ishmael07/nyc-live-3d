import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { open } from 'node:fs/promises'; import { gunzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles'; import { Graph, corridor } from '../src/walk/nav/graph.js'; import { plan, patternTrips } from '../src/walk/nav/transit.js'; import { decodeTile, tileAt, Z } from '../src/walk/tile.js'; import { toLocal } from '../src/geo.js'; import { Network } from '../src/live/network.js';
const f = await open(new URL('../public/data/map/basemap.pmtiles', import.meta.url));
const tiles = new PMTiles({ getKey: () => 'a', async getBytes(o, l) { const b = Buffer.alloc(l); await f.read(b, 0, l, o); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + l) }; } }, undefined, async (b, c) => (c < 2 ? b : new Uint8Array(gunzipSync(Buffer.from(b))).buffer));
test.after(() => f.close());
async function walk(a, b) { const g = new Graph(), A = toLocal(...a), B = toLocal(...b); await Promise.all(corridor(...A, ...B, tileAt).map(async ([x, y]) => { const d = await tiles.getZxy(Z, x, y); if (d) g.add(decodeTile(d.data, x, y)); })); return { r: g.route(...A, ...B), D: Math.hypot(A[0] - B[0], A[1] - B[1]), g }; }
test('walking routes cross map tiles, are not much longer than needed and name the streets', async () => {
  for (const [name, a, b, most] of [['Times Sq to Bryant Park', [-73.9862, 40.7559], [-73.9832, 40.7540], 1.5], ['Times Sq to Union Sq', [-73.9862, 40.7559], [-73.9904, 40.7357], 1.35], ['Columbus Circle to Bethesda Terrace', [-73.9818, 40.7681], [-73.9709, 40.7741], 1.6], ['over the Brooklyn Bridge', [-74.0040, 40.7127], [-73.9903, 40.7002], 1.6], ['Astoria', [-73.9254, 40.7702], [-73.9179, 40.7565], 1.6]]) {
    const { r, D } = await walk(a, b); assert.ok(r, name); assert.ok(r.len >= D * 0.9 && r.len < D * most, `${name}: ${Math.round(r.len)} m for ${Math.round(D)} m`); assert.equal(r.steps[0].kind, 'start'); assert.equal(r.steps.at(-1).kind, 'arrive'); assert.ok(r.steps.length < 40, `${name}: ${r.steps.length} steps`);
    for (let i = 1; i < r.steps.length; i++) assert.ok(r.steps[i].at >= r.steps[i - 1].at); if (process.env.SHOW) console.log(name, Math.round(r.len), Math.round(D), r.steps.map((s) => `${Math.round(s.at)} ${s.kind} ${s.name}`).join(' | '));
  }
});
const J = (n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url))), net = new Network(J('subway')), st = J('stations'), doors = st.entrances.filter((e) => e[3] < 9 && e[3] % 10 !== 2).map(([x, y, , , i]) => ({ x, y, id: st.ids[i] }));
test('the trip planner takes sensible trains', () => {
  const now = 1.8e9, trips = patternTrips(net, now);
  for (const [a, b, most] of [[[-73.9862, 40.7559], [-73.9776, 40.6840], 50], [[-73.9862, 40.7559], [-73.8301, 40.7596], 60], [[-73.9819, 40.7681], [-73.9857, 40.7484], 35], [[-73.9900, 40.7347], [-73.9262, 40.8296], 50]]) {
    const o = plan({ net, trips, doors, from: toLocal(...a), to: toLocal(...b), now }), p = o[0]; if (process.env.SHOW) for (const q of o) console.log(Math.round((q.end - now) / 60), q.legs.map((l) => (l.kind === 'ride' ? `${l.route} ${net.stops[l.from].n} > ${net.stops[l.to].n} (${l.stops.length - 1})` : l.kind + ' ' + Math.round(l.dur / 60))).join(' | '));
    assert.ok((p.end - now) / 60 < most, `${Math.round((p.end - now) / 60)} min`); assert.ok(p.legs.some((l) => l.kind === 'ride')); let t = now; for (const l of p.legs) if (l.kind === 'ride') { assert.ok(l.dep >= t && l.arr > l.dep); t = l.arr; }
  }
});
