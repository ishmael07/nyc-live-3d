// Who stands at the kerb on the map from above is who stands there on foot: the same car in the same paint, and a tree on the map is a tree in the street (scripts/21_map_kerbs.mjs, src/walk/cars/who.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { city } from './fixtures/street.mjs';
const { file, cornerOf } = await import('../scripts/20_map_houses.mjs'), { readKerbs } = await import('../src/city/record.js'), { toLocal } = await import('../src/geo.js'), { PAINT, BODIES } = await import('../src/city/kerbs.js');
const K = await file('kerbs.pmtiles'), R = 140, N = 2 ** 15, seen = (c) => { const g = (v) => v ** (1 / 2.2); return [g(c.r), g(c.g), g(c.b)]; }, TAXI = [2, 3, 7];
for (const [name, lng, lat] of [['a brownstone street', -73.9779, 40.6722], ['Downtown Brooklyn', -73.9857, 40.6925]]) test(`${name}: the parked cars and the trees of the map are those of the street`, async () => {
  const [X, Y] = toLocal(lng, lat), W = await city(lng, lat), inn = (x, y) => Math.abs(x - X) < R && Math.abs(y - Y) < R, cars = [], trees = [], tx = Math.floor(((lng + 180) / 360) * N), ty = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N);
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const d = await K.getZxy(15, tx + a, ty + b); if (!d) continue; const q = readKerbs(new Uint8Array(d.data)), [x0, y0] = cornerOf(15, tx + a, ty + b); for (const [from, to] of [[q.cars, cars], [q.trees, trees]]) for (const p of from) if (inn(p[0] + x0, p[1] + y0)) to.push([p[0] + x0, p[1] + y0, ...p.slice(2)]); }
  const foot = [...W.traffic.parked.values()].flat().filter((c) => Math.abs(c.x - X) < R + 2 && Math.abs(c.y - Y) < R + 2), wood = []; for (const t of W.streets.tiles.values()) if (t?.trees) for (let i = 0; i < t.trees.length; i += 4) wood.push([t.trees[i], t.trees[i + 1]]);
  let met = 0, paint = 0, taxi = 0, off = 0; for (const m of cars) { const c = foot.find((q) => Math.hypot(q.x - m[0], q.y - m[1]) < 0.5); if (!c) continue; met++; const a = seen(new Color(PAINT[m[4]])), b = seen(c.col); if (Math.hypot(...a.map((v, i) => v - b[i])) < 0.15) paint++; if ((m[3] === 6) === TAXI.includes(c.t)) taxi++; off += Math.abs(BODIES[m[3]][0] - c.l); }
  assert.ok(met > 120 && met >= cars.length * 0.96, `${met} of ${cars.length} cars stand there on foot`); assert.ok(paint > met * 0.95, `${paint} of ${met} in the same paint`); assert.equal(taxi, met, 'a taxi here and there'); assert.ok(off / met < 0.35, `${(off / met).toFixed(2)} m longer or shorter`);
  const lone = trees.filter((t) => !wood.some((w) => Math.hypot(w[0] - t[0], w[1] - t[1]) < 1.3)); assert.ok(trees.length > 20 && lone.length <= 1, `${lone.length} of ${trees.length} trees only on the map`);
});
