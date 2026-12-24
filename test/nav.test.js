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
const { createNav } = await import('../src/walk/nav/index.js'), { openAreas } = await import('../src/walk/hud.js');
test('directions go to the nearest entrance along the streets, and stay with the train that is there', async () => {
  const now = 1.8e9;
  const store = { async route(a, b) { const long = Math.hypot(a[0] - b[0], a[1] - b[1]); return { pts: [...a, ...b], at: [0, long], len: long, steps: [{ kind: 'start', at: 0, x: a[0], y: a[1], name: '' }, { kind: 'arrive', at: long, x: b[0], y: b[1], name: '' }] }; } };
  const trip = (id, r, a, b) => ({ id, route: r, dir: 'S', stops: [{ id: a, arr: 0, dep: 0 }, { id: b, arr: 0, dep: 0 }] }), upcoming = []; for (let i = 0; i < 70; i++) { const t = trip(`t${i}`, i % 2 ? 'R' : 'N', 'R17', 'R20'); t.stops[0].arr = t.stops[0].dep = now + 300 + i * 240; t.stops[1].arr = t.stops[1].dep = now + 580 + i * 240; upcoming.push(t); }
  const S0 = net.stops.R17, S1 = net.stops.R20, d = [{ x: S0.x, y: S0.y + 150, id: 'R17' }, { x: S0.x + 180, y: S0.y, id: 'R17' }, { x: S1.x, y: S1.y, id: 'R20' }], me = { x: S0.x, y: S0.y }; let time = now, at = { kind: 'street' }, trains = new Map(); // d[0] looks nearer, but along the streets it is farther
  const nav = createNav({ net, me, doors: d, place: () => at, live: { now: () => time, upcoming, trains }, store: { async route(a, b) { const r = await store.route(a, b); if (Math.hypot(b[0] - d[0].x, b[1] - d[0].y) < 1) r.len = r.at[1] = 400; return r; } } });
  const o = (await nav.options({ x: S1.x, y: S1.y - 60, name: 'x' })).find((q) => q.mode === 'subway'); assert.ok(o); assert.deepEqual([o.legs[0].to[0], o.legs[0].enter.x], [d[1].x, d[1].x], 'the entrance with the shorter way'); nav.start(o); assert.equal(o.legs[1].route, 'N');
  at = { kind: 'station', id: 'R17' }; const tell = () => { nav.update(1); return nav.now; }; assert.equal(tell().route, 'N'); // its time has passed, but it stands there with open doors
  time = now + 315; trains.set('t0', { path: { ids: ['R17', 'R20'] }, where: () => ({ i: 0, at: true }) }); assert.equal(tell().route, 'N'); assert.match(nav.now.small, /it is here/); trains.set('t0', { path: { ids: ['R17', 'R20'] }, where: () => ({ i: 1, at: false }) }); assert.equal(tell().route, 'R', 'gone: the next one');
  at = { kind: 'train', train: { route: 'W', path: { ids: ['R17', 'R20'] }, times: [[0, 0], [time + 200, 0]], where: () => ({ i: 1, at: false }), speed: 9 } }; assert.equal(tell().route, 'W', 'on board: the line one sits in'); assert.equal(nav.trip.legs[1].route, 'N', 'the plan itself stays as it was');
});
test('every part of the city has the name people use for it', () => {
  const at = openAreas(J('areas')), seen = []; for (const [name, lng, lat] of [['Times Square', -73.9855, 40.7575], ['Upper West Side', -73.9754, 40.7830], ['Harlem', -73.9465, 40.8116], ['Hudson Yards', -74.0010, 40.7540], ['Central Park', -73.9680, 40.7790], ['Liberty Island', -74.0445, 40.6892], ['Astoria', -73.9200, 40.7640], ['Park Slope', -73.9800, 40.6710], ['Washington Heights', -73.9390, 40.8420], ['SoHo', -74.0010, 40.7235], ['Coney Island', -73.9820, 40.5760]]) assert.equal(at(...toLocal(lng, lat)), name);
  for (const s of Object.values(net.stops)) { const n = at(s.x, s.y); if (!n) seen.push(s.n); assert.ok(!/Community|District [0-9]|^(Manhattan|Brooklyn|Queens)$/.test(n), n); } assert.ok(seen.length < 4, `without a name: ${seen.join(', ')}`);
});
