// Grass that the map lets run over a sidewalk is taken back to the walk; a road inside a park keeps its lawn up to the kerb.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pave } from '../src/walk/build.js';

const n = 161, h = 1.2;
const make = (lawn) => { const green = new Float32Array(n * n), road = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = (j - 80) * h; road[j * n + i] = Math.abs(y) - 5; if (Math.abs(y) > 5 && lawn(y)) green[j * n + i] = 1; } pave(green, road, n, h); return (y) => green[(80 + Math.round(y / h)) * n + 80]; };

test('a lawn on one side of a street starts behind the sidewalk', () => {
  const g = make((y) => y > 0 && y < 60); assert.equal(g(7.2), 0); assert.equal(g(8.4), 0); assert.equal(g(12), 1); assert.equal(g(24), 1);
});
test('a road with park on both sides keeps its grass at the kerb', () => {
  const g = make(() => true); assert.equal(g(6), 1); assert.equal(g(-7.2), 1);
});
