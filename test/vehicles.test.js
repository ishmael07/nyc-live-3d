// The close-up trains and buses: what is left out on foot, who sits where, the driver's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel } from '../src/vehicles/geo-worker.js';
import { busRoom } from '../src/vehicles/hero-buses.js';
import { H, taken } from '../src/vehicles/ids.js';
import { CAR_CLASSES, BUS_MODELS } from '../src/vehicles/fleet.js';

const all = [...Object.keys(CAR_CLASSES).flatMap((c) => ['cab', 'mid'].map((p) => ['heroCar', c, p])), ...Object.entries(BUS_MODELS).flatMap(([id, m]) => ['front', ...(m.artic ? ['rear'] : [])].map((p) => ['heroBus', id, p]))];
test('the simple people are the last part of every close-up model, and nothing else is', () => {
  for (const [kind, id, part] of all) {
    const m = buildModel(kind, id, part), { aCol, index, position } = m.raw[0], n = m.info.shell, who = `${id} ${part}`;
    assert.ok(n > 0 && n < index.length, who); assert.ok(m.info.folk.length <= 48, `${who}: ${m.info.folk.length} places, 48 fit into the two numbers`);
    for (let i = 0; i < index.length; i++) if ((aCol[index[i] * 4 + 3] === H.PERSON) !== i >= n) assert.fail(`${who}: a person in the wrong part, ${i} of ${n}`);
    for (const v of position) if (!Number.isFinite(v)) assert.fail(`${who}: a corner that is nowhere`);
    const tris = (n + m.raw[1].index.length) / 3; assert.ok(tris < (kind === 'heroBus' ? 15000 : 25000), `${who}: ${tris} triangles without people`); // what they cost today, and a little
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
