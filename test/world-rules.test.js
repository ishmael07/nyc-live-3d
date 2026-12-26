// The rules of the checker (scripts/check/rules.mjs), each tried on a made-up street in which exactly that goes wrong. A rule that sees nothing is worse than none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watch, RULES } from '../scripts/check/rules.mjs';
import { PLACES, QUICK } from '../scripts/check/places.mjs';

const car = (o) => ({ id: 1, x: 30, y: 0, h: 0, z: 0, v: 0, len: 4.8, w: 1.9, t: 0, k: 'a', e: 0, turn: null, stay: 0, ...o }), man = (o) => ({ x: 20, y: 6, z: 0.15, d: 20, speed: 0, gone: 0, style: 'walk', leg: { kind: 'street' }, cross: false, ...o });
/** A flat empty square: the road is y < 4, a house stands at x 100..140, water begins at y > 60. */
function street() {
  const W = { t: 0, steps: 0, me: { x: 0, y: 0, z: 0, yaw: 0 }, traffic: { cars: [], extra: [], buses: [], parked: new Map() }, walkers: { list: [], more: [], ground: { lane: () => false } }, scenes: { list: [] }, cycles: { list: [] }, streets: { blocked: (x) => x > 100 && x < 140, kerb: (x, y) => y - 4, dry: (x, y) => 60 - y, get: () => ({ ox: 1 }), height: (x, y) => (y > 4 ? 0.15 : 0), clear: () => 1 } };
  const R = watch(W); return { W, R, run(s, each) { for (let i = 0; i < s * 20; i++) { W.t += 0.05; W.steps++; each?.(0.05, i); R.look(0.05); } return R.out; }, rules: () => new Set(R.out.map((f) => f.rule)) };
}
const quiet = (S) => { S.W.traffic.cars.push(car({ id: 1, x: 30 }), car({ id: 2, x: 40 })); S.W.walkers.list.push(man()); S.run(5); assert.equal(S.R.out.length, 0, JSON.stringify([...S.rules()])); };
const goes = { T1: (S) => { S.W.traffic.cars[1].x = 33; S.run(2); }, T2: (S) => { S.W.walkers.list[0].y = 0; S.W.walkers.list[0].x = 30; S.W.walkers.list[0].cross = true; S.run(2); },
  T3: (S) => { S.W.traffic.cars[1].x += 6; S.run(1); }, T4: (S) => { S.W.traffic.cars[1].turn = {}; S.run(25); }, T5: (S) => { S.W.traffic.cars.push(car({ id: 3, x: 60 })); S.run(1); }, T6: (S) => { const c = S.W.traffic.cars[1]; c.v = 10; S.run(1, (dt) => { c.x += c.v * dt; }); c.v = 0; S.run(0.2); },
  P1: (S) => { S.run(3, () => { S.W.walkers.list[0].x = 120; }); }, P2: (S) => { S.W.walkers.list.push(man({ x: 20.1 })); S.run(2); }, P3: (S) => { S.run(7, () => { S.W.walkers.list[0].y = 2; S.W.walkers.list[0].z = 0; }); }, P4: (S) => { S.run(17); }, P5: (S) => { S.W.walkers.list.pop(); S.run(1); }, P6: (S) => { S.W.walkers.list[0].y = 65; S.run(2); }, P7: (S) => { S.W.walkers.list[0].x += 2; S.run(1); },
  H1: (S) => { S.W.walkers.list[0].z = 1; S.run(2); }, B1: (S) => { S.W.traffic.buses.push(car({ x: 120, bus: { route: 'M1', on: true }, len: 12 })); S.run(3); }, N1: (S) => { S.W.traffic.cars[1].v = NaN; S.run(0.5); } };
test('a quiet street has no fault', () => quiet(street()));
for (const k of Object.keys(RULES)) test(`${k}: ${RULES[k]}`, () => { const S = street(); quiet(S); goes[k](S); assert.ok(S.rules().has(k), `sees it, not only ${[...S.rules()]}`); });
test('a fault that goes on is told once', () => { const S = street(); quiet(S); goes.T1(S); S.run(20); const L = S.R.out.filter((f) => f.rule === 'T1'); assert.equal(L.length, 1); assert.ok(L[0].for > 15 && L[0].deep > 0.5); });
test('forty places in eight groups, and one of each kind for the quick look', () => { assert.equal(Object.keys(PLACES).length, 40); for (let g = 1; g < 9; g++) assert.equal(Object.values(PLACES).filter((p) => p[0] === g).length, 5); for (const q of QUICK) assert.ok(PLACES[q]); });
