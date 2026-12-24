import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
import { BRIDGES, along, place, tread, keep, LIFT } from '../src/city/spans.js';
import { toLngLat, toLocal } from '../src/geo.js';

const get = (key) => BRIDGES.find((b) => b.key === key), SEA = 3, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} instead of ${b}`); // heights count from the street, the published ones from high water
test('the bridges stand where the real ones do, as long and as high as published', () => {
  const m = get('manhattan'), b = get('brooklyn'); near(m.cable(0) + SEA, 98, 0.5, 'cables at the towers'); near(m.deck(224) - 1.3 + SEA, 41, 0.6, 'air under the middle'); near(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]), 448, 2, 'main span'); near(m.anchor[1][0] - m.L, 221, 1, 'side span');
  near(b.deck(0) + SEA, 36.35, 0.5, 'floor of the arches'); near(b.deck(243) - 1.4 + SEA, 41, 0.6, 'air under the middle'); near(Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]), 486.3, 2, 'main span'); near(b.anchor[1][0] - b.L, 283.5, 0.5, 'side span');
  const v = get('williamsburg'), c4 = get('queensboro'); near(Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]), 487.7, 1, 'main span'); near(v.cable(0) + SEA, 94.5, 0.6, 'Williamsburg: height'); near(v.deck(243.5) - 1.4 + SEA, 41, 0.6, 'air under the middle'); near(v.anchor[1][0] - v.L, 181.8, 0.5, 'side span');
  near(Math.hypot(c4.b[0] - c4.a[0], c4.b[1] - c4.a[1]), 852.7, 1, 'Queensboro: between the outer towers'); near(c4.deck(180) - 1.7 + SEA, 39.6, 0.6, 'air under the river span'); near(c4.stops[1], 360, 2, 'west span'); near(c4.stops[2] - c4.stops[1], 192, 2, 'span over the island'); near(c4.stops[3] - c4.stops[2], 300, 2, 'east span');
  for (const q of BRIDGES) { for (const t of [q.from, q.to]) near(tread(q, t), 0.16, 0.02, `${q.key}: the ends lie on the street`); for (let t = q.from; t < q.to; t++) assert.ok(Math.abs(tread(q, t + 1) - tread(q, t)) < 0.24, `${q.key}: too steep at ${t}`); }
  const p = [0, 0], c = along(m, ...place(m, 300, -7, p)); near(c[0], 300, 1e-6, 't'); near(c[1], -7, 1e-6, 'o');
  const esb = toLocal(-73.98565, 40.74844), w = toLocal(-73.98965, 40.7027), q = [0, 0]; // from Washington Street in Dumbo the Empire State Building stands between the middle legs of the Brooklyn tower
  { const k = (m.b[0] - w[0]) / (esb[0] - w[0]); let best = 1e9; for (let s = 0; s < 1; s += 0.0005) { along(m, w[0] + (esb[0] - w[0]) * s, w[1] + (esb[1] - w[1]) * s, q); if (Math.abs(q[0] - m.L) < 3) best = Math.min(best, Math.abs(q[1])); } assert.ok(best < 6.1 + 1, `${best} m beside the axis of the tower (${k})`); }
});
test('the paths have no gaps, go round the middle pier of the granite towers, and nobody falls off', () => {
  // somebody walks straight ahead and steps aside only where he is stopped
  for (const b of BRIDGES) for (const [side, go] of { brooklyn: [[0, 1], [0, -1], [1.5, 1]], williamsburg: [[0, 1], [0, -1], [-2, -1]] }[b.key] || [[b.walks[0][3] - 1, 1], [b.walks[1][2] + 1, -1]]) { let at = [b.from + 0.1, side], n = 0, wait = 0; while (at[0] < b.to - 0.4) { const [t, o] = at; at = [t + 0.3, o]; assert.ok(keep(b, at, 0.35), `${b.key}: no path at ${t.toFixed(0)}`); assert.ok(Math.hypot(at[0] - t, at[1] - o) < 0.8, `${b.key}: a jump of ${Math.hypot(at[0] - t, at[1] - o)} m at ${t}`); if (at[0] - t < 0.1) { at = [t, o + (wait > 70 ? -go : go) * 0.3]; keep(b, at, 0.35); assert.ok(++wait < 240, `${b.key}: no way on at ${t}, ${o}`); } else if (at[0] - t > 0.25) wait = 0; assert.ok(++n < 9000, b.key); } }
  const at = [0, 0.4]; keep(get('brooklyn'), at, 0.35); assert.ok(Math.abs(at[1]) >= 2.75 + 0.35, 'not through the granite');
});
test('trains cross at the height of the real tracks and go below at both ends without a jump', () => {
  LIFT.on = true; const m = get('manhattan'), z = (t, o) => { const p = [...place(m, t, o), 8.6]; LIFT.at(p); return [p[2], along(m, p[0], p[1], [0, 0])[1]]; }; near(z(224, 4.8)[0], m.deck(224) + 0.35, 0.01, 'middle'); near(z(224, 4.8)[1], 8.1, 0.05, 'inner track'); near(z(224, -7.7)[1], -12.3, 0.2, 'outer track');
  let last = null; for (let t = m.rails.from + 1; t < m.rails.to; t += 2) { const [h] = z(t, 4.8); if (last != null) assert.ok(Math.abs(h - last) < 0.5, `${t}: ${last} ${h}`); last = h; } const p = [0, 0, 8.6]; LIFT.at(p); assert.deepEqual(p, [0, 0, 8.6]);
  const w = get('williamsburg'), h = (t) => { const v = [...place(w, t, 2.2), 8.6]; LIFT.at(v); return v[2]; }; near(h(243), w.deck(243) + 0.35, 0.01, 'Williamsburg'); last = h(-600); for (let t = -599; t < 1240; t++) { assert.ok(Math.abs(h(t) - last) < 0.5, `Williamsburg ${t}: ${last} ${h(t)}`); last = h(t); } near(last, 8.6, 1e-6, 'on to the line on Broadway'); LIFT.on = false;
});
test('models: finite, within their budget, light from afar', async () => {
  const { model } = await import('../src/walk/icons/bridges.js'); for (const b of BRIDGES) for (const [near, low, most, tower] of [[true, false, 28000, 6500], [true, true, 12000, 6000], [false, false, 10500, 2100]]) {
    const { deck, tower: g } = model(b.key, near, low), I = (a, z) => (z - a) / 3; for (const q of [deck.geo, g]) for (const v of q.attributes.position.array) if (!Number.isFinite(v)) assert.fail(b.key); const R = low ? 95 : 175; let peak = 0; for (let t = b.from; t < b.to; t += 25) peak = Math.max(peak, near ? I(...deck.span(t - R, t + R)) : deck.tris);
    assert.ok(peak < most, `${b.key} ${near} ${low}: ${peak} triangles`); assert.ok(g.index.count / 3 < tower, `${b.key} tower: ${g.index.count / 3}`); let end = deck.cuts[0][0]; for (const c of deck.cuts) { assert.ok(Math.abs(c[0] - end) < 0.8, `${b.key}: hole at ${end}`); end = c[1]; } }
});
test('no column and no pier of the approaches stands in a street', async () => {
  const { BENTS } = await import('../src/walk/icons/bridges.js'), { WAY_B } = await import('../src/walk/icons/brooklyn.js'), roads = [], seen = new Set();
  const { openTiles } = await import('../src/city/source.js'), T = await import('../src/walk/tile.js'), { tileToLocal, OX, OY, MERC_PER_M } = await import('../src/geo.js'), file = openTiles(new URL('../public/data/map/basemap.pmtiles', import.meta.url).href), n = 2 ** T.Z;
  for (const b of BRIDGES) for (let t = b.from; t < b.to; t += 100) { const [x, y] = place(b, t, 0, [0, 0]), X = Math.floor((OX + x * MERC_PER_M) * n), Y = Math.floor((OY - y * MERC_PER_M) * n), k = `${X}/${Y}`; if (seen.has(k)) continue; seen.add(k); const d = await file.getZxy(T.Z, X, Y); if (!d) continue; const o = T.decodeTile(d.data, X, Y); for (const r of o.roads) if (!r.s && ['primary', 'secondary', 'tertiary', 'residential', 'unclassified'].includes(r.c) && !/Bridge/.test(r.name || '')) roads.push({ w: r.w, name: r.name, p: Array.from(r.pts, (v, i) => v + (i & 1 ? o.y0 : o.x0)) }); }
  assert.ok(roads.length > 100); const off = (x, y, wide = 0) => { let m = 1e9, who = ''; for (const r of roads) for (let i = 0; i + 3 < r.p.length; i += 2) { const [a, b, c, d] = r.p.slice(i, i + 4), dx = c - a, dy = d - b, s = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - a - dx * s, y - b - dy * s) - r.w / 2; if (q < m) { m = q; who = r.name; } } return [m, who]; };
  const m = get('manhattan'); for (const [t, skip] of BENTS.manhattan) for (const o of [-14.6, -5.9, 5.9, 14.6]) { if (skip.includes(o)) continue; const [d, who] = off(...place(m, t, o, [0, 0])); assert.ok(d > 0.4, `Manhattan Bridge: a column ${d.toFixed(1)} m from ${who} at ${t}, ${o}`); }
  for (const [key, O] of [['queensboro', [-9.4, -3.2, 3.2, 9.4]], ['williamsburg', [-15.6, -5.6, 5.6, 15.6]]]) for (const [t, skip] of BENTS[key]) for (const o of O) { if (skip.includes(o)) continue; const [d, who] = off(...place(get(key), t, o, [0, 0])); assert.ok(d > 0.4, `${key}: a column ${d.toFixed(1)} m from ${who} at ${t}, ${o}`); }
  const b = get('brooklyn'); for (const [t0, t1, how] of WAY_B) if (how !== 'span' && t0 > -690 && t1 < 1080) for (let t = t0; t <= t1; t += 4) for (const o of [-13, 0, 13]) { const [d, who] = off(...place(b, t, o, [0, 0])); assert.ok(d > 0.2, `Brooklyn Bridge: ${how} on ${who} at ${t}, ${o} (${d.toFixed(1)})`); }
});
