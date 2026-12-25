import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotion } from '../src/walk/people/motion.js';
import { spot, ROW, B, BODY } from '../src/walk/people/rig.js';
import { WHEEL } from '../src/walk/people/moves.js';
import { layout, name } from '../src/walk/play/car/cabin.js';
import { fit } from '../src/walk/play/car/seat.js';
import CARS from '../src/walk/cars/table.js';

test('in every car the driver fits under the roof and has both hands on the wheel', () => {
  for (const n of Object.keys(CARS)) for (const build of ['m', 'f']) {
    name(0, n); const L = layout(0), o = new Float32Array(ROW), m = createMotion({ seed: 0.3, build }), z = L.hip - 0.42; Object.assign(WHEEL, { x: L.wheel.x - L.seat[0], z: L.wheel.z - z, r: L.wheel.r, tilt: L.wheel.tilt, turn: 0 });
    const s = { x: 0, y: 0, z: 0, heading: 0, speed: 0, mode: 'idle', seat: { car: {}, ...fit(0, 0) }, style: 'wheel', near: 1, ground: () => -z }; for (let i = 0; i < 240; i++) m.update(1 / 60, s, o);
    const at = (b, up = 0) => { const j = BODY[build].JOINT[b]; return spot(o, b, [j[0], j[1], j[2] + up], 0, build); }, top = at(B.head, 0.21)[2] + z; assert.ok(top < L.room - 0.02 && top > L.room - 0.32, `${n}, ${build}: head ${((L.room - top) * 100).toFixed(0)} cm under the lining`);
    for (const [b, side] of [[B.handL, 1], [B.handR, -1]]) { const h = at(b), c = Math.cos(0.95) * WHEEL.r, far = Math.hypot(h[0] - (WHEEL.x - 0.045 + Math.sin(WHEEL.tilt) * c), h[1] - side * Math.sin(0.95) * WHEEL.r, h[2] - (WHEEL.z - 0.03 + Math.cos(WHEEL.tilt) * c)); assert.ok(far < 0.035, `${n}, ${build}: a hand ${(far * 100).toFixed(1)} cm off the wheel`); }
  }
  name(0, null);
});
