// The close-up trains and buses: what is left out on foot, who sits where, the driver's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel } from '../src/vehicles/geo-worker.js';
import { busRoom } from '../src/vehicles/hero-buses.js';
import { SHAPES, posterPlace } from '../src/vehicles/buses.js';
import { H, M, taken } from '../src/vehicles/ids.js';
import { CAR_CLASSES, BUS_MODELS } from '../src/vehicles/fleet.js';

const all = [...Object.keys(CAR_CLASSES).flatMap((c) => ['cab', 'mid'].map((p) => ['heroCar', c, p])), ...Object.entries(BUS_MODELS).flatMap(([id, m]) => ['front', ...(m.artic ? ['rear'] : [])].map((p) => ['heroBus', id, p]))];
test('the simple people are the last part of every close-up model, and nothing else is', () => {
  for (const [kind, id, part] of all) {
    const m = buildModel(kind, id, part), { aCol, index, position } = m.raw[0], n = m.info.shell, who = `${id} ${part}`;
    assert.ok(n > 0 && n < index.length, who); assert.ok(m.info.folk.length <= 48, `${who}: ${m.info.folk.length} places, 48 fit into the two numbers`);
    for (let i = 0; i < index.length; i++) if ((aCol[index[i] * 4 + 3] === H.PERSON) !== i >= n) assert.fail(`${who}: a person in the wrong part, ${i} of ${n}`);
    for (const v of position) if (!Number.isFinite(v)) assert.fail(`${who}: a corner that is nowhere`);
    const tris = (n + m.raw[1].index.length) / 3; assert.ok(tris < (kind === 'heroBus' ? 15000 : 44000), `${who}: ${tris} triangles without people`); // what they cost today, and a little
  }
});
test('the windows mirror the people who are there', () => {
  const s = readFileSync(new URL('../src/walk/people/riders.js', import.meta.url), 'utf8'), own = /const hash = \(s\) => (\{.*?\});\n/.exec(s);
  if (own) { const hash = new Function('s', own[1].slice(1, -1)); assert.match(s, /hash\(`\$\{key\}\.\$\{i\}`\) > 0\.6\) return/); for (let i = 0; i < 400; i++) assert.equal(taken(`MTA NYCT_${4000 + i * 7}/f`, i % 40), hash(`MTA NYCT_${4000 + i * 7}/f.${i % 40}`) <= 0.6); } else assert.match(s, /taken\(key, i\)/);
  let n = 0; for (let i = 0; i < 1000; i++) n += taken('t/3', i); assert.ok(n > 540 && n < 660, `${n} of 1000 places taken`);
});
test('nobody who rides stands in the back row or in the driver\'s place', () => {
  for (const [id, m] of Object.entries(BUS_MODELS)) { const r = busRoom(id), f = buildModel('heroBus', id, 'front').info.folk, d = f.find((p) => p[6]); assert.ok(d && d[0] > r.driver, `${id}: the driver sits in front of the wall`); assert.ok(r.x0 < r.xs || m.artic || r.coach, id); for (const s of r.seats) assert.ok(s.u > r.x0 - 1.2 && s.u < r.driver, `${id}: a seat at ${s.u}`); }
});
test('the poster on the flank of a bus covers no wheel and no door, and hangs in the same place on both models', () => {
  const box = (raw) => { const o = {}; raw.aCol.forEach((v, i) => { if (i % 4 === 3 && v === M.POSTER) { const k = (i - 3) / 4 * 3, [x, y, z] = [raw.position[k], raw.position[k + 1], raw.position[k + 2]], q = (o[y > 0 ? 'left' : 'right'] ||= [9e9, -9e9, 9e9, -9e9]); q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], z); q[3] = Math.max(q[3], z); } }); return o; };
  let n = 0; for (const [id, m] of Object.entries(BUS_MODELS)) for (const part of ['front', ...(m.artic ? ['rear'] : [])]) {
    const near = box(buildModel('heroBus', id, part).raw[0]); if (SHAPES[m.shape].floor) { assert.deepEqual(near, {}, `${id}: a coach has none`); continue; }
    const r = busRoom(id); assert.ok(near.left, `${id} ${part}: none on the side of the driver`); n++;
    for (const side in near) { const [a, b, z0, z1] = near[side]; assert.ok(b - a > 1.8 && z0 > SHAPES[m.shape].skirt && z1 < SHAPES[m.shape].sill, `${id} ${side} ${near[side]}`); if (part === 'front') { for (const x of r.axles) assert.ok(x + SHAPES[m.shape].r < a || x - SHAPES[m.shape].r > b, `${id}: over a wheel`); if (side === 'right') for (const d of r.drs) assert.ok(d.x1 < a || d.x0 > b, `${id}: over a door`); } }
  } assert.ok(n >= 10); assert.equal(posterPlace(1, SHAPES.coach, 1, [], [], -6, 6, (d) => 6 - d, true), null);
});
