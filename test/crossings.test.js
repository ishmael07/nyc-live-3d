// Streets that cross over a highway or a ramp: whoever drives along the street stays on it, and there is room for a car below (src/walk/levels/sink.js).
import './lots.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { toLngLat } from '../src/geo.js';
const { parse, whole, createNet, link } = await import('../src/walk/levels/net.js'), { decks } = await import('../src/city/spans.js'), { central } = await import('../src/walk/levels/central.js'), { joints, even, handOver } = await import('../src/walk/levels/join.js'), { sink, SPOTS } = await import('../src/walk/levels/sink.js'), z = gunzipSync(readFileSync(new URL('../public/data/walk/levels.bin', import.meta.url))), E = whole(await parse(z.buffer.slice(z.byteOffset, z.byteOffset + z.length)), decks(), central());
const was = E.map((e) => [e.len, e.x[0], e.y[0], e.x[e.x.length - 1], e.y[e.y.length - 1]]), did = await sink(E, SPOTS);
test('the roads go down far enough under the streets that cross them, no steeper than one can drive', () => {
  assert.ok(did.filter((q) => q[2] <= -3).length >= 16, JSON.stringify(did)); assert.ok(did.every((q) => !q[3] || q[3] < 0.17));
  E.forEach((e, i) => { const m = e.x.length - 1; assert.ok(Math.abs(was[i][0] - e.s[m]) < 0.05 && e.x[0] === was[i][1] && e.y[0] === was[i][2] && e.x[m] === was[i][3] && e.y[m] === was[i][4], 'the line on the map stays as it is'); assert.ok(e.f.length === m && e.s.length === m + 1 && e.z.length === m + 1); for (let k = 0; k < m; k++) assert.ok(e.s[k + 1] >= e.s[k]); });
});
test('on the street nobody falls into the road below', async () => {
  E.push(...await joints(E, E.length)); await even(E); handOver(E); await link(E); const net = await createNet(E); let n = 0;
  SPOTS.forEach(([x, y, u, v, half], i) => { if (!(did[i][2] <= -3)) return; for (let s = -12; s <= 12; s += 1.5) for (const o of [-half + 4, 0, half - 4]) { const X = x + u * s - v * o, Y = y + v * s + u * o, r = net.at(X, Y, 0); assert.ok(!r || r.z > -0.2, `${X.toFixed(0)},${Y.toFixed(0)}: ${r?.z}`); n++; } const below = net.at(x, y, did[i][2]); assert.ok(below && below.z < -2.9, `the road below ${x},${y}: ${below?.z}`); assert.ok(net.ceil(x, y, below.z) - below.z > 1.7, `room at ${x},${y}: ${net.ceil(x, y, below.z) - below.z}`); }); assert.ok(n > 500);
});
test('over and under: the car is not thrown', async (t) => {
  const { pilot } = await import('./lib/pilot.mjs'); for (const [name, a, b, far] of [['along Coney Island Avenue', [1672, -17140], [1690, -17420]], ['along University Avenue', [4870, 11740], [4800, 11510]], ['down to the Cross Bronx below University Avenue', [3300, 12250], [5600, 11760]]]) { const r = await pilot(toLngLat(...a), toLngLat(...b)); if (!r) { t.diagnostic(`${name}: no way`); continue; } const say = r.faults.map((f) => `${f.what} ${f.size} at ${f.x},${f.y} z ${f.z} (${f.road})`).join('; '); t.diagnostic(`${name}: ${r.len} m, ${r.low} to ${r.high} m; ${say || 'nothing'}`); assert.ok(r.done, name); assert.ok(!r.faults.some((f) => f.what === 'thrown' || f.what === 'stuck'), say); }
});
test('a deck has a parapet only where it ends', async () => {
  const { goesOn } = await import('../src/walk/levels/shape.js'), { ROOF } = await import('../src/walk/levels/net.js'); let n = 0; for (const e of E) { if (e.ghost) continue; for (let k = 0; k < e.f.length; k++) if ((e.f[k] & 7) === ROOF && e.s[k + 1] - e.s[k] > 1) { const m = (e.s[k] + e.s[k + 1]) / 2; assert.ok(goesOn(e, m, 1) && goesOn(e, m, -1)); if (k && (e.f[k - 1] & 7) !== ROOF) { assert.ok(!goesOn(e, e.s[k], -1)); n++; } } } assert.ok(n > 15, `${n}`);
});
