// What a computer gets that has never been here before, and what the walk remembers for the next visit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE, beginning, kindOf, pictureFor, power } from '../src/power.js';
import { RUNGS } from '../src/walk/gfx/govern.js';
import { rateLine } from '../src/walk/rate.js';
import { nameOf } from '../src/ultra.js';
import { ask, quiet } from '../src/every.js';
const N = { hd: 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', xe: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', m1: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', m1p: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)', rtx: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', gtx: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)', rx: 'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0, D3D11)', vega: 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', safari: 'Apple GPU', mali: 'Mali-G52', adr: 'Adreno (TM) 610', soft: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', mesa: 'llvmpipe (LLVM 17.0.6, 256 bits)' };
test('known cards by their names alone', () => { for (const [k, v] of Object.entries({ hd: 0, xe: 1, m1: 1, m1p: 2, rtx: 2, gtx: 2, rx: 2, vega: 1, safari: 1, mali: 0, adr: 0, soft: 0, mesa: 0 })) assert.equal(kindOf({ name: N[k] }), v, N[k]); });
test('what was measured counts more than the name, but a card half asleep is not taken for a weak one, nor a phone for a computer', () => {
  assert.equal(kindOf({ name: N.safari, speed: EDGE[0] / 2 }), 0); assert.equal(kindOf({ name: N.safari, speed: EDGE[1] * 2 }), 2); assert.equal(kindOf({ name: N.rtx, speed: EDGE[0] / 2 }), 1); assert.equal(kindOf({ name: N.hd, speed: EDGE[1] * 2 }), 1); assert.equal(kindOf({ name: N.safari, speed: EDGE[1] * 2, touch: true }), 1); assert.equal(kindOf({ name: N.xe, speed: EDGE[1] * 2, memory: 2 }), 0);
});
test('phones, weak graphics and small computers get the light picture; a strong card makes up for few cores', () => {
  assert.equal(pictureFor({ kind: 1, phone: true }), 'low'); assert.equal(pictureFor({ kind: 0 }), 'low'); assert.equal(pictureFor({ kind: 1, cores: 4 }), 'low'); assert.equal(pictureFor({ kind: 2, cores: 4 }), 'high'); assert.equal(pictureFor({ kind: 2, memory: 4 }), 'low'); assert.equal(pictureFor({ kind: 1 }), 'high');
});
test('everybody begins at a rung that is there, the weaker the card the lower, and never above what the last visit found out by more than was right', () => {
  for (const q of ['low', 'high', 'ultra']) { const L = [0, 1, 2].map((k) => beginning(q, k)); for (const b of L) assert.ok(RUNGS[q][b.start] && RUNGS[q][b.top] && b.start >= b.top); assert.ok(L[0].start >= L[1].start && L[1].start >= L[2].start); for (const was of [0, 3, RUNGS[q].length - 1]) assert.ok(RUNGS[q][beginning(q, 1, was).start]); }
  assert.equal(RUNGS.high[beginning('high', 1).top][0], 0.65, 'the finer rungs only for strong cards: they need larger targets');
});
test('measured once a month, and the walk may correct it: twice and more the same finding, not once', () => {
  const mem = {}, store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) }, doc = { createElement: () => ({ getContext: () => null }) }; let p = Object.create(power).look({ store, doc, at: 1e12 }); assert.equal(p.kind, 0, 'no graphics at all'); assert.ok(mem.card);
  mem.card = JSON.stringify({ v: 1, at: 1e12, name: N.xe, speed: 4e7 }); p = Object.create(power).look({ store, at: 1e12 + 1e6, doc }).begin('high'); assert.equal(p.kind, 1); const gov = { rung: 2, top: 2, gear: 1, turn: 16.7, why: '', rungs: RUNGS.high, seen: { gpu: 4, cpu: 5 } }; for (let i = 0; i < 3; i++) p.watch(gov, 1e5 + i * 21000); assert.equal(JSON.parse(mem.card).more, undefined); for (let i = 3; i < 5; i++) p.watch(gov, 1e5 + i * 21000);
  p = Object.create(power).look({ store, at: 1e12 + 2e6, doc }).begin('high'); assert.equal(p.kind, 2); assert.equal(p.top, 0);
  mem.card = 'nonsense'; assert.equal(Object.create(power).look({ store, doc }).kind, 0);
});
test('the line about the picture rate', () => { assert.equal(rateLine([16, 17, 17, 16.6], { lines: 0.65, gear: 1 }), '60 a second · 17 ms · 65 %'); assert.match(rateLine([33, 33, 34], { lines: 0.5, gear: 2 }), /^30 a second .* even$/); });
test('the names of the pictures; nobody but the loop gets a picture out of a map that rests', () => {
  assert.equal(nameOf('high'), 'Balanced'); let n = 0, rest = false; const map = { triggerRepaint() { n++; } }; quiet(map, () => rest); map.triggerRepaint(); rest = true; map.triggerRepaint(); assert.equal(n, 1); ask(map); assert.equal(n, 2);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /quiet\(map, resting\)/);
});
test('at the wheel a computer that is short of breath gets one step more relief, and keeps it at a red light; one that keeps up gets none', async () => {
  const { createRoad, MOST } = await import('../src/walk/ease.js'), r = createRoad(), car = { v: 0 }; assert.equal(r(1, null, 0), 1); assert.equal(r(1, car, 0), 1, 'parked'); car.v = 12; assert.equal(r(1, car, 1000), 2); assert.equal(r(0, car, 1100), 0); assert.equal(r(MOST, car, 1200), MOST); car.v = 0; assert.equal(r(1, car, 9000), 2, 'a red light'); assert.equal(r(1, car, 12000), 1); car.v = -9; assert.equal(r(1, car, 13000), 2); assert.equal(r(1, null, 13100), 1, 'got out');
});
