import test from 'node:test';
import assert from 'node:assert/strict';
import { places } from '../src/walk/people/riders.js';
import { buildHeroCar } from '../src/vehicles/hero-trains.js';
import { buildHeroBus, busRoom } from '../src/vehicles/hero-buses.js';
import { CAR_CLASSES, BUS_MODELS } from '../src/vehicles/fleet.js';
import * as R from '../src/walk/people/rig.js';
import { RAIL, OVER, KINDS, ARMS, table, complete } from '../src/walk/people/moves.js';

/** Where the right wrist of somebody at a place is, in the car. */
const wrist = (q, move) => { const P = R.pose(), out = new Float32Array(R.N * 12 + 8); R.still(4, P); OVER[move](P, 4); R.solve(P, out); const j = R.joint(R.B.handR), c = Math.cos(q.t), s = Math.sin(q.t); return [q.u + c * j[0] - s * j[1], q.w + s * j[0] + c * j[1], j[2] + P[R.N * 3 + 2]]; };
test('riders in the subway: nobody stands in somebody else, hands are on the pole', () => {
  for (const cls of Object.keys(CAR_CLASSES)) { const m = buildHeroCar(cls, false), S = places(m.info.folk), up = S.filter((q) => !q.sit), hold = up.filter((q) => q.move === 'hold'); if (!m.info.folk.some((f) => !f[5])) continue; assert.ok(hold.length >= 4, `${cls}: ${hold.length} hold on`);
    for (let i = 0; i < up.length; i++) { assert.ok(Math.abs(up[i].w) < m.info.inn[0] - 0.14, `${cls}: in the wall`); for (let j = 0; j < S.length; j++) if (S[j] !== up[i]) { const d = Math.hypot(up[i].u - S[j].u, up[i].w - S[j].w); assert.ok(d > (S[j].sit ? 0.45 : 0.55), `${cls}: ${d.toFixed(2)} m between ${up[i].move} and ${S[j].sit ? 'a seat' : S[j].move}`); } }
    for (const q of hold) { const w = wrist(q, 'hold'), d = Math.hypot(w[0] - q.x, w[1]); assert.ok(d > 0.05 && d < 0.1, `${cls}: hand ${d.toFixed(3)} m from the pole`); } }
});
test('riders in a bus reach the rail under the ceiling', () => { const id = Object.keys(BUS_MODELS)[0], m = buildHeroBus(id), room = busRoom(id), S = places(m.info.folk).filter((q) => q.move === 'rail'); assert.ok(S.length >= 1); for (const q of S) { const w = wrist(q, 'rail'); assert.ok(Math.abs(Math.abs(w[1]) - (room.hi - 0.62)) < 0.06, `across ${w[1]} ${room.hi}`); assert.ok(Math.abs(w[2] + room.fl - (room.zc - 0.24)) < 0.14, `up ${w[2] + room.fl} ${room.zc}`); } });
test('every motion has its place in the table and every name its arms', () => { const { T, rows } = table(); let n = 0; for (const [k, r] of KINDS) { assert.equal(T[k].at, n); n += r; } assert.equal(rows, n); assert.ok(rows < 1900, 'fits in a texture'); for (const k of Object.values(ARMS)) assert.equal(typeof OVER[k], 'function', k); const old = { walk: { at: 1 }, stand: { at: 2 }, talk: { at: 3 }, work: { at: 4 }, hold: { at: 5 }, text: { at: 6 }, read: { at: 7 }, pocket: { at: 8 } }; complete(old); assert.equal(old.umbrella.at, 6, 'the arm that holds a phone is the nearest to one with an umbrella'); assert.equal(old.rail.at, 5); for (const k of KINDS) if (['shuffle', 'hurry', 'shelter', 'smoke', 'hail', 'guide', 'gaze', 'guitar', 'lock', 'pose'].includes(k[0])) assert.ok(old[k[0]], k[0]); });
