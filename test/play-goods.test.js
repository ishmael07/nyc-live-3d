// Things, money, food, clothes: every thing has a price, a picture and a body, every shop sells something that fits it, and what is eaten really gets to the mouth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './lib/town.mjs';
const G = '../src/walk/play/goods/', { ITEMS, TRADE, WASTE, stock, priceOf, effect, seasonal } = await import(G + 'catalog.js'), { picture, SHAPES } = await import(G + 'icons.js'), { model, canopy } = await import(G + 'models.js'), A = await import(G + 'arms.js'), R = await import('../src/walk/people/rig.js'), { createMotion } = await import('../src/walk/people/motion.js');
const IDS = Object.keys(ITEMS);

test('the catalogue: about two hundred things and more, all with a name, a price in whole cents and a drawing', () => {
  assert.ok(IDS.length >= 200, `${IDS.length}`); const names = new Set(); for (const id of IDS) { const q = ITEMS[id]; assert.equal(q.id, id); assert.ok(q.name && q.name.length < 44, id); assert.ok(['food', 'drink', 'thing', 'wear'].includes(q.kind), id); assert.ok(Number.isInteger(q.price) && q.price >= 0 && q.price < 100000, id); assert.ok(SHAPES.includes(q.art[0]), `${id}: ${q.art[0]}`); names.add(q.name); if (q.waste) assert.ok(ITEMS[WASTE[q.waste]], `${id}: ${q.waste}`); if (q.kind === 'food' || q.kind === 'drink') assert.ok(q.heal >= 0 && q.n > 0, id); }
  assert.ok(names.size > IDS.length * 0.97);
});
test('every trade on the street sells something, the same shop the same things, and the prices are those of the city', () => {
  const src = readFileSync(new URL('../src/walk/city/trades.js', import.meta.url), 'utf8'), kinds = Object.keys(TRADE); assert.ok(kinds.length > 40 && src.length); for (const t of kinds) for (const seed of [0.1, 0.5, 0.93]) for (const month of [1, 7, 12]) { const s = stock(t, seed, { month, hour: 12 }); assert.ok((s.length >= 1 || (t === 'firs' && month < 11)) && s.length <= 24, `${t} ${s.length}`); for (const id of s) assert.ok(ITEMS[id], `${t}: ${id}`); assert.deepEqual(stock(t, seed, { month, hour: 12 }), s); assert.equal(new Set(s).size, s.length); }
  assert.ok(priceOf('slice', 0.5) >= 250 && priceOf('slice', 0.5) <= 550); assert.ok(priceOf('umbrella', 0.5, { rain: true }) > priceOf('umbrella', 0.5)); assert.ok(effect(ITEMS.slice).length > 3);
  const w = IDS.find((id) => ITEMS[id].m); assert.ok(w && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].some((m) => !seasonal(ITEMS[w], m)));
});
test('every thing has its own picture, small and self-contained', () => { const all = new Set(); for (const id of IDS) { const s = picture(ITEMS[id].art); assert.match(s, /^<svg [^>]*viewBox="0 0 48 48"/); assert.ok(!/NaN|undefined|href|url\(http/.test(s), id); assert.ok(s.length < 9000, `${id} ${s.length}`); all.add(s); } assert.ok(all.size > IDS.length * 0.8, `${all.size}`); });
test('every thing has a body that fits into a hand', () => {
  let tri = 0; for (const id of IDS) { const m = model(ITEMS[id].art); for (const g of [m.geo, m.fill]) { if (!g) continue; const p = g.attributes.position.array, k = g.index.count / 3; tri += k; assert.ok(k < 4500, `${id} ${k}`); for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) assert.fail(`${id}: not a number`); g.computeBoundingBox(); const b = g.boundingBox; assert.ok(b.max.x - b.min.x < 1.1 && b.max.y - b.min.y < 1.1 && b.max.z - b.min.z < 1.4, `${id} ${JSON.stringify(b)}`); } if (m.bite) assert.ok(m.bite[0] > m.bite[1], id); if (ITEMS[id].hot && ITEMS[id].kind === 'drink') assert.ok(m.steam, `${id}: no steam`); m.geo.dispose(); m.fill?.dispose(); }
  assert.ok(tri / IDS.length < 1000); for (const n of [8, 16]) { const g = canopy('#111', n); assert.ok(g.index.count / 3 < 1500); }
});
test('the hand brings the thing to the mouth and carries it away from the body', () => {
  const at = (kind, e, full, edge, more = {}) => { Object.assign(A.H, { kind, e, full, edge, r: 0.04, kr: 1, kl: 1, left: '', dig: 0, first: false, side: 0, straw: false, wave: 0, shiver: 0 }, more); const go = createMotion({ seed: 0.4 }), D = new Float32Array(R.N * 12 + 8); for (let k = 0; k < 90; k++) { go.update(1 / 30, { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', style: 'goods', grounded: true, look: 0, pitch: 0, turn: 0 }, D, 0); A.read(D, 0); } return A.OUT[0]; };
  for (const [kind, edge] of [['cup', 0.09], ['up', 0.1], ['fwd', 0.1], ['small', 0.06]]) { const r = at(kind, 0, 1, edge); assert.ok(r.o.every(Number.isFinite), kind); assert.ok(r.o[0] > 0.12 && r.o[2] > 0.8 && r.o[2] < 1.5, `${kind} ${[...r.o]}`); const m = at(kind, 1, 0.8, edge), p = kind === 'cup' ? [-0.036, edge] : kind === 'up' ? [0, edge] : [edge, 0], lip = [0, 1, 2].map((i) => m.o[i] + m.m[i] * p[0] + m.m[6 + i] * p[1]), d = Math.hypot(lip[0] - A.mouth[0], lip[1] - A.mouth[1], lip[2] - A.mouth[2]); assert.ok(d < 0.05, `${kind}: ${d.toFixed(3)} m from the lips`); }
});
