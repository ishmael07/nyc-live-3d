// The close-up trains and buses: what is left out on foot, who sits where, the driver's place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildModel } from '../src/vehicles/geo-worker.js';
import { busRoom } from '../src/vehicles/hero-buses.js';
import { busPlan } from '../src/vehicles/coachwork.js';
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
    const tris = (n + m.raw[1].index.length) / 3; assert.ok(tris < (kind === 'heroBus' ? 40000 : 49000), `${who}: ${tris} triangles without people`); // what they cost today, and a little
  }
});
test('a bus costs what a laptop and a phone can pay, and no corner is without a direction', () => {
  for (const [id, m] of Object.entries(BUS_MODELS)) for (const lite of [false, true]) {
    let sum = 0; for (const part of ['front', ...(m.artic ? ['rear'] : [])]) { const { raw, info } = buildModel('heroBus', id, part, lite); assert.equal(raw.length, 2, 'one solid, one of glass'); sum += (info.shell + raw[1].index.length) / 3; for (const { normal: n } of raw) for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]); if (!(l > 0.5)) assert.fail(`${id} ${part}: a normal of length ${l}`); } }
    const most = (m.artic ? 65000 : 45000) / (lite ? 2 : 1); assert.ok(sum < most, `${id}${lite ? ' for phones' : ''}: ${sum} triangles, ${most} allowed`);
  }
});
test('in a bus one finds seats, a way between them and something to hold on to', () => {
  for (const [id, m] of Object.entries(BUS_MODELS)) {
    const r = busRoom(id), P = busPlan(id), where = (v) => `${id}: ${v}`; assert.ok(r.seats.length >= 6, where(`${r.seats.length} free seats`)); assert.ok(r.x1 > r.driver && r.x0 < r.driver - 5, where('a long room'));
    for (const [side, a, b, deep] of r.rows) { assert.ok(b > a && deep < r.hi - 0.2, where(`a row ${deep} deep leaves no way`)); if (side < 0) for (const d of r.drs) assert.ok(b < d.x0 + 0.06 || a > d.x1 - 0.06, where(`seats in the door, ${a.toFixed(2)} to ${b.toFixed(2)}, door ${d.x0.toFixed(2)} to ${d.x1.toFixed(2)}`)); }
    for (const s of r.seats) assert.ok(P.folk.every((f) => !f[5] || Math.hypot(f[0] - s.u, f[1] - s.v) > 0.3), where('a free seat on which somebody sits already'));
    if (!r.coach) { assert.ok(Math.abs(r.rail - (r.hi - 0.62)) < 1e-9 && r.grip > 1.8 && r.grip < 2.05, where('the loops are out of reach')); assert.ok(P.rail.z > r.fl + 2, where('the rail hangs over the heads')); }
    const inner = P.pairs.map((p) => [p.side, p.x, p.z]); for (let i = 0; i < inner.length; i++) for (let j = 0; j < i; j++) if (inner[i][0] === inner[j][0] && P.pairs[i].a === P.pairs[j].a) assert.ok(Math.abs(inner[i][1] - inner[j][1]) > 0.66, where('two rows in each other')); void m;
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
