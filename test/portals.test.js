// The entrances of the subway in the fronts of houses: where they lie, their model, the room the houses leave them
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './lib/hook.mjs';
const { portal, passage, build, createPortals, local, EDGE, PROUD, HIGH, BAND } = await import('../src/walk/portals.js'), { flight, onFlight, TOP } = await import('../src/walk/ground/pits.js'), { layout, makeWay, frontsOf } = await import('../src/walk/city/grammar.js'), { entranceLights } = await import('../src/walk/lamps.js');
const J = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url))), data = J('stations'), stops = J('subway').stops, rows = data.entrances.filter((e) => e[3] % 10 === 2), list = rows.map((e) => portal([...e.slice(0, 4), data.ids[e[4]], e[5], e[6]], stops[data.ids[e[4]]]?.z)).filter(Boolean);

test('most entrances that lie in houses have found their wall; they keep clear of each other and of the open stairs', () => {
  assert.ok(list.length > 300, `${list.length} of ${rows.length}`); const flights = data.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, data.ids[i], l, w])).filter(Boolean);
  for (const [i, f] of list.entries()) {
    assert.ok(f.w >= 1.9 && f.w <= 3.6, `${f.w} m wide`); assert.ok(Number.isFinite(f.h) && f.h >= 0 && f.h < 6.2832);
    for (const g of list.slice(i + 1)) if (Math.hypot(f.x - g.x, f.y - g.y) < 9) assert.ok(Math.hypot(f.x - g.x, f.y - g.y) > f.out + g.out + 0.3, `${f.x},${f.y} and ${g.x},${g.y}`);
    for (const q of flights) if (Math.hypot(f.x - q.x, f.y - q.y) < 20) for (const v of [-f.half, 0, f.half]) for (const u of [0.3, 1.3]) assert.ok(!onFlight(q, f.x - f.c * u - f.s * v, f.y - f.s * u + f.c * v, 0.1), `${f.x},${f.y} lies on open stairs`);
  }
  for (const e of rows) if (!e[6]) assert.equal(e[5], 0, 'the others stay posts with a sign'); assert.equal(portal([1, 2, 0, 0, 'A', 4, 2]), null);
});
test('the model juts out a hand and stays in its outline, on phones it is simpler', () => {
  let most = [0, 0]; for (const f of list.slice(0, 60)) for (const low of [false, true]) {
    const g = build(f, low), P = g.attributes.position.array, n = g.index.count / 3; most[+low] = Math.max(most[+low], n); let hole = 0; for (let i = 0; i < P.length / 3; i++) { const [x, y, z] = P.subarray(i * 3, i * 3 + 3); assert.ok(Number.isFinite(x + y + z)); assert.ok(x > -1.2 && x < 0.06 && Math.abs(y) < f.out + 0.32 && z > TOP - 0.05 && z < TOP + HIGH + BAND + 1.1); if (z < TOP + 1.8) assert.ok(x > -PROUD - 0.001, 'nothing one walks into'); if (Math.round(g.attributes.tint.array[i * 4 + 3]) === 8) hole++; } assert.equal(hole, 4, 'one pane shows the passage');
  } assert.ok(most[0] < 3000 && most[1] < 1200, `${most}`);
});
test('the passage leads down to a deep station and up to an elevated one, and one can stand in it', () => {
  for (const z of [-13, 0.6, 12]) { const f = portal([10, 20, 1, 2, 'x', 0, 3], z), p = passage(f); assert.equal(Math.sign(TOP - p.zf), z > 2 ? -1 : 1); assert.ok(p.end > p.foot + 2 && p.c1 < p.end); for (let u = 0; u < p.end; u += 0.1) { const s = Math.min(1, Math.max(0, (u - p.u0) / (p.foot - p.u0))), c = Math.min(1, Math.max(0, (u - p.c0) / (p.c1 - p.c0))), fl = TOP + (p.zf - TOP) * s, ce = TOP + 2.95 + (p.C1 - TOP - 2.95) * c; assert.ok(ce - fl > 2.3, `${(ce - fl).toFixed(2)} m of head room at ${u.toFixed(1)}`); } }
});
test('nobody walks into the frame', () => {
  const net = { stops: {} }, f = portal([0, 0, 0, 2, 'x', 0, 3]), P = createPortals({ list: [f], net, data: {} }); for (let y = -3; y <= 3; y += 0.1) for (let x = -1.5; x < 0; x += 0.1) { const p = [x, y]; P.collide(p, 0.32); const du = Math.max(0, -PROUD - p[0]), dv = Math.max(0, Math.abs(p[1]) - f.out); if (p[0] < 0.4) assert.ok(Math.hypot(du, dv) > 0.319, `${p}`); assert.ok(Math.hypot(p[0] - x, p[1] - y) < 0.7); }
  const [u, v] = local(portal([5, 6, Math.PI / 2, 2, 'x', 0, 3]), 4, 8); assert.ok(Math.abs(u - 2) < 1e-9 && Math.abs(v - 1) < 1e-9);
});
test('the house leaves the entrance its room: no glass, sign, step or fence across it, the rest of the front stays', () => {
  const B = { floors: 5, t: 3.1, g: 4.2, up: 0, H: 17, main: true, shops: 3, use: 1, seed: 1234567, own: 0, strips: undefined, kerb: 4 };
  for (const type of ['TNL', 'TOL', 'LFT', 'INT', 'PWA', 'SET', 'FED', 'TAX', 'GLS']) for (const L of [7.6, 15, 32]) for (const at of [0.25, 0.5, 0.8]) for (const shop of [true, false]) {
    const b = { ...B, type, L, shop, up: shop ? 0 : 0.6 }, c = Math.min(L - 2, Math.max(2, L * at)), a = [c - 1.8, c + 1.8], o = layout({ ...b, portal: a }), free = layout(b), hit = (x0, x1, y0) => x0 < a[1] - 0.05 && x1 > a[0] + 0.05 && y0 < 3.4, id = `${type} ${L} ${at} ${shop}`;
    for (const h of o.holes) assert.ok(!hit(h[0], h[2], h[1]), `${id}: a window ${h}`); for (const p of o.parts) if (!/^(fe|feLast|bracket|dentil)$/.test(p.p)) assert.ok(!hit(p.x - p.w / 2, p.x + p.w / 2, p.y), `${id}: ${p.p}`); for (const s of o.shops) assert.ok(!hit(s.x, s.x + s.w, 0) && s.w >= 1.8, id); for (const s of o.stoops) assert.ok(!hit(s.x - s.w / 2, s.x + s.w / 2, 0)); for (const r of o.runs) assert.ok(!hit(r.x, r.x + r.w, r.y));
    for (const h of o.holes) assert.ok(o.parts.some((p) => /^(win|shop|door|gate|arch|attic|cellar)/.test(p.p) && p.x > h[0] - 0.05 && p.x < h[2] + 0.05 && p.y < h[3] && p.y + p.h > h[1] - 0.05) || free.holes.some((q) => q.join() === h.join()), `${id}: an opening without a pane ${h}`);
    const up = (q) => q.parts.filter((p) => p.y > 5 && /^(win|bar)/.test(p.p)).length; assert.equal(up(o), up(free), `${id}: the storeys above keep their windows`); assert.deepEqual(layout(b).holes, free.holes);
  } void makeWay; void frontsOf;
});
test('light falls out of the opening onto the sidewalk', () => { const [l, ...more] = entranceLights([{ x: 0, y: 0, h: 0, k: 2, w: 3 }]); assert.equal(more.length, 0); assert.ok(l[0] < 0 && l[6] === -1 && Math.abs(l[12] - 1.5) < 1e-9); assert.equal(EDGE.length, 3); });
test('in the real streets each has a wall behind it, a sidewalk before it where a person can stand, and the houses know of it', async () => {
  const T = await import('./lib/town.mjs'), town = T.createTown({ quality: 'low' }), S = town.streets; S.setRadius(60); const mid = list.find((f) => Math.hypot(f.x - 642, f.y - 1858) < 6), some = list.filter((f) => Math.hypot(f.x - mid.x, f.y - mid.y) < 60); assert.ok(some.length >= 2); assert.equal(T.gates.length, list.length);
  try { assert.ok(await town.load(mid.x, mid.y, 90000)); for (const f of some) {
    const wall = town.solids.around(f.x, f.y, 5).some((c) => { const B = c.walls; for (let k = 0; k < B.length; k += 5) { const a = B[k + 2], dx = f.x - c.x - B[k], dy = f.y - c.y - B[k + 1]; if (Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < B[k + 3] / 2 - f.half && Math.abs(dy * Math.cos(a) - dx * Math.sin(a) + 0.15) < 0.05 && Math.sin(a) * f.c - Math.cos(a) * f.s < -0.98) return true; } return false; }); assert.ok(wall, `${f.x},${f.y}: a wall it looks out of`);
    const p = [f.x - f.c * 1.4, f.y - f.s * 1.4], q = [...p]; assert.ok(S.kerb(...p) > 0.1 && !S.blocked(...p) && !town.solids.has(...p)); town.collide(q, 0.32); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05, 'nothing pushes who comes out'); assert.ok(T.escape(town, ...p, 25).ok, 'and one walks on from there');
  } } finally { await T.close(); }
});
