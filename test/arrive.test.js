// Nobody sees the city half built: the nearest ground is made first, each block is sent off as soon as it is there, and the picture stays covered until enough of it stands.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Worker as Thread } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { toLocal } from '../src/geo.js';
import { chunkAt, chunkOrigin, CS } from '../src/walk/tile.js';

const pits = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url))).entrances;
/** One worker of the street as the page starts it. */
function worker(low = true, alone = false) {
  const t = new Thread(new URL('./lib/boot.mjs', import.meta.url), { workerData: { url: new URL('../src/walk/streets.worker.js', import.meta.url).href, told: true, alone } }), got = [], wait = []; t.postMessage({ base: 'http://x/data/map/', low, surfaces: false, pits, hills: false });
  let pings = 0; const pong = new Map(); t.on('message', ({ m, turn }) => { if (m.pong) { pong.get(m.pong)(m.cpu); pong.delete(m.pong); return; } got.push({ m, turn }); for (const w of wait.splice(0)) w(); });
  return { t, got, say: (m) => t.postMessage(m), /** Goes on when the worker has nothing left to do; how many milliseconds it has worked so far. */ rest: async () => { let cpu = 0; for (let k = 0; k < 12; k++) cpu = await new Promise((r) => { pong.set(++pings, r); t.postMessage({ ping: pings }); }); return cpu; }, until: async (f, ms = 240000) => { const t0 = performance.now(); while (!f()) { if (performance.now() - t0 > ms) throw new Error('no answer'); await new Promise((r) => { wait.push(r); setTimeout(r, 500); }); } } };
}
const dist = (i, j, x, y) => { const [ox, oy] = chunkOrigin(i, j); return Math.hypot(Math.max(0, Math.abs(ox + CS / 2 - x) - CS / 2), Math.max(0, Math.abs(oy + CS / 2 - y) - CS / 2)); };
const ring = (x, y, k) => { const [ci, cj] = chunkAt(x, y), o = []; for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) o.push([i, j]); return o; };

test('each block of the street is sent as soon as it is made, the nearest first, and what lies behind a jump does not hold it up', async () => {
  const W = worker(), [x, y] = toLocal(-73.9855, 40.758), [u, v] = toLocal(-73.9862, 40.7612); let id = 0; const who = new Map(), ask = (L) => { for (const [i, j] of L) { who.set(++id, [i, j]); W.say({ id, i, j, open: null }); } };
  try {
    W.say({ at: [x, y, x, y], reach: 210 }); ask(ring(x, y, 1).reverse()); await W.until(() => W.got.length >= 9); // asked in the wrong order on purpose
    const first = W.got.slice(0, 9), D = first.map(({ m }) => dist(...who.get(m.id), x, y)); assert.ok(first.every(({ m }) => m.chunk), 'nine blocks'); assert.equal(D[0], 0, 'the block one stands on comes first');
    for (let k = 1; k < 9; k++) assert.ok(D[k] >= D[k - 1] - 1e-6, `nearest first: ${D.map((d) => d.toFixed(0))}`);
    assert.equal(new Set(first.map((q) => q.turn)).size, 9, `one after the other, not all at once at the end: ${first.map((q) => q.turn)}`);
    W.got.length = 0; const [a, b] = toLocal(-73.9855, 40.7552); ask(ring(a, b, 1)); W.say({ at: [u, v, u, v], reach: 210 }); const from = id; ask(ring(u, v, 0)); await W.until(() => W.got.some(({ m }) => m.id > from)); // the visitor is somewhere else by now
    const at = W.got.findIndex(({ m }) => m.id > from); assert.ok(W.got.slice(0, at).filter(({ m }) => m.chunk).length <= 2, `${at} old blocks were made before the new one`);
    await W.until(() => W.got.length >= 10); for (const { m } of W.got) if (m.id <= from) assert.ok(m.chunk || m.past, 'every question gets an answer');
  } finally { await W.t.terminate(); }
});

globalThis.document ??= { createElement: () => { const on = new Set(); return { style: {}, setAttribute() {}, remove() {}, querySelector: () => ({ style: {} }), classList: { add: (k) => on.add(k), remove: (k) => on.delete(k), contains: (k) => on.has(k) } }; } };
const { createArrival, stock, partOf, enough } = await import('../src/walk/nav/arrive.js');
test('who drives finds the next tile prepared: while there is nothing to do it is made ahead of him', async () => {
  const W = worker(true, true), [x, y] = toLocal(-73.9855, 40.758), [i, j] = chunkAt(x, y); try {
    W.say({ at: [x, y, x, y], reach: 210 }); W.say({ id: 1, i, j, open: null }); await W.until(() => W.got.length); // his own tile
    W.say({ at: [x, y, x + 170, y], reach: 700 }); await W.rest(); W.say({ at: [x, y, x, y], reach: 5000 }); const time = async (id, dx) => { const [a, b] = chunkAt(x + dx, y), t0 = await W.rest(); W.say({ id, i: a, j: b, open: null }); await W.until(() => W.got.some(({ m }) => m.id === id)); assert.ok(W.got.find(({ m }) => m.id === id).m.chunk); return (await W.rest()) - t0; }, ready = await time(2, 1000), not = await time(3, -900);
    if (process.env.SHOW) console.log({ ready, not }); assert.ok(ready < not * 0.6, `the first block of the tile he drives to after ${ready.toFixed(0)} ms, of the one behind him after ${not.toFixed(0)} ms`);
  } finally { await W.t.terminate(); }
});

/** A street of which more and more stands: what: { ground, wide, houses } */
const scene = () => { const what = { ground: false, wide: false, houses: false, near: 0, lit: 0, painted: false }; return { what, streets: { known: (x, y, r) => (r > 90 ? what.wide : what.ground), ring: (x, y, r) => (r > 90 ? [what.wide ? 9 : what.ground ? 4 : 0, 9] : [what.ground ? 4 : 0, 4]), get painted() { return what.painted; }, around: () => [], get: () => (what.ground ? {} : null), dry: () => 9, shore: () => null, height: () => 0.15, kerb: () => 3, collide: () => false }, solids: { known: () => what.houses, around: () => [], has: () => false, collide: () => false }, view: { get ready() { return what.lit === 1; }, get share() { return what.lit; } } }; };
test('the picture stays covered until ground, houses, near things and programs are there; without ground for ever', () => {
  const was = performance.now; let now = 1000; performance.now = () => now;
  try {
    const run = (S, near = () => S.what.near) => { const me = { x: 5, y: 5, heading: 0, place(x, y) { this.x = x; this.y = y; } }; let veil = null; const A = createArrival({ me, streets: S.streets, solids: S.solids, view: S.view, near, app: { dip: (f) => f(), toast() {} }, root: { prepend: (v) => { veil = v; } } }); return { A, me, dark: () => veil.style.opacity === 1, go(ms) { const end = now + ms; while (now < end) { now += 100; A.frame(0.1); } } }; };
    let S = scene(), R = run(S); R.A.begin({ x: 5, y: 5, heading: 0 }); assert.ok(R.dark()); R.go(60000); assert.ok(R.dark() && R.A.waiting && R.A.blind && R.A.hold, 'a minute without ground: still covered');
    S.what.ground = true; S.what.lit = 1; R.go(600); assert.ok(!R.dark(), 'so long after the start only the ground counts');
    S = scene(); R = run(S); R.A.begin({ x: 5, y: 5, heading: 0 }); S.what.ground = true; R.go(3000); assert.ok(R.dark(), 'the ground alone is not a street'); assert.ok(!R.A.blind, 'but now there is something to draw'); S.what.wide = S.what.houses = S.what.painted = true; S.what.near = 1; R.go(2000); assert.ok(R.dark(), 'the programs are missing'); S.what.lit = 1; R.go(600); assert.ok(!R.dark() && !R.A.waiting, 'everything stands');
    S = scene(); R = run(S); R.A.begin({ x: 5, y: 5, heading: 0 }); S.what.ground = S.what.wide = S.what.houses = true; S.what.lit = 1; R.go(9500); assert.ok(R.dark(), 'near things are waited for'); R.go(2500); assert.ok(!R.dark(), 'but not for ever');
  } finally { performance.now = was; }
});
test('the bar never lies: it grows with what is there and is full only when all of it is', () => {
  const S = scene(), open = { known: (x, y, r) => S.what.ground && S.what.houses }, at = () => partOf(stock(open, S.streets, 0, 0, { near: () => S.what.near, lit: S.what.lit })); const o = [at()]; for (const [k, v] of [['ground', true], ['wide', true], ['houses', true], ['painted', true], ['near', 1], ['lit', 1]]) { S.what[k] = v; o.push(at()); }
  assert.equal(o[0], 0); for (let i = 1; i < o.length; i++) assert.ok(o[i] >= o[i - 1], o.join(' ')); assert.ok(Math.abs(o.at(-1) - 1) < 1e-9 && o.at(-2) < 0.8); assert.ok(!enough({ ground: 0.95, wide: 1, houses: 1, near: 1, lit: 1 }, 1e9));
  const most = { ground: 1, foot: true, wide: 1, houses: 1, near: 1, lit: 0.5 }; assert.ok(!enough(most, 29000)); assert.ok(enough(most, 31000)); assert.ok(!enough({ ...most, blank: true }, 31000), 'no picture at all yet: the cover stays'); assert.ok(enough({ ...most, blank: true }, 121000));
});
test('where a picture takes long, the loading gets as much time in between while the street is still covered; whoever draws fast draws always', () => {
  const was = performance.now; let now = 1000; performance.now = () => now;
  try {
    const S = scene(), me = { x: 5, y: 5, heading: 0, place() {} }; S.what.ground = true; const A = createArrival({ me, streets: S.streets, solids: S.solids, view: S.view, near: () => S.what.near, app: { dip: (f) => f(), toast() {} }, root: { prepend() {} } });
    const go = (slow, ms) => { let drawn = 0, free = 0; const end = now + ms; while (now < end && A.waiting) { A.frame(0.1); const d = A.blind ? 16 : slow; if (A.blind) free += d; else drawn++; now += d; } return [drawn, free]; };
    A.begin({ x: 5, y: 5, heading: 0 }); const [n, free] = go(1000, 9000); assert.ok(n >= 4 && n <= 6, `${n} pictures`); assert.ok(free > 3000, `${free} ms for the loading`);
    Object.assign(S.what, { wide: true, houses: true, painted: true, near: 1, lit: 1 }); const [last] = go(1000, 9000); assert.ok(!A.waiting && last >= 2, `${last}: what is only just there is drawn before it is shown`);
    S.what.near = 0; A.begin({ x: 5, y: 5, heading: 0 }); const [, none] = go(20, 5000); assert.equal(none, 0);
  } finally { performance.now = was; }
});
test('the cover never hangs: whoever is carried on arrives where he is, one block that never comes does not hold it, and without any ground there is a way back', () => {
  const was = performance.now; let now = 1000; performance.now = () => now;
  try {
    const at = { x: 0, y: 0 }, S = scene(), near = (x, y) => Math.hypot(x - at.x, y - at.y) < 200, me = { x: 0, y: 0, z: 0.15, heading: 0, place(x, y) { this.x = x; this.y = y; } }, button = { hidden: true, on: {}, addEventListener(e, f) { this.on[e] = f; } }, veil = { style: {}, classList: { add() {}, remove() {}, contains: () => false }, setAttribute() {}, remove() {}, querySelector: (q) => (q === 'button' ? button : { style: {} }) }, make = document.createElement; let left = 0; document.createElement = () => veil;
    const streets = { ...S.streets, known: (x, y) => near(x, y) && S.what.ground, ring: (x, y) => [near(x, y) && S.what.ground ? 4 : 0, 4], get: (x, y) => (near(x, y) && S.what.foot ? {} : null), painted: true }, A = createArrival({ me, streets, solids: { ...S.solids, known: () => true }, near: () => 1, app: { dip: (f) => f(), toast() {} }, root: { prepend() {} }, out: () => left++ }); document.createElement = make;
    const go = (ms, v = 0) => { const end = now + ms; while (now < end) { now += 100; me.x += v * 0.1; at.x = me.x; at.y = me.y; A.frame(0.1); } };
    Object.assign(S.what, { ground: true, foot: true }); me.x = 900; at.x = 900; A.begin({ x: 0, y: 0, heading: 0 }); go(3000, 8); assert.ok(!A.waiting, 'he sits in a car that drives on, and the street is made round the car'); assert.ok(me.x > 900, 'he stays where he is');
    S.what.ground = false; A.begin({ x: me.x, y: me.y, heading: 0 }); go(30000); assert.ok(A.waiting); assert.ok(button.hidden); go(12000); assert.ok(!A.waiting, 'the ground under the feet is enough in the end');
    S.what.foot = false; A.begin({ x: me.x, y: me.y, heading: 0 }); go(39000); assert.ok(A.waiting && button.hidden); go(3000); assert.ok(A.waiting && !button.hidden, 'nothing at all: the way back is offered'); button.on.click(); assert.equal(left, 1); A.end(); assert.ok(button.hidden);
  } finally { performance.now = was; }
});
test('whoever is put into a station, a train or a bus sits in no car any more', () => {
  const s = readFileSync(new URL('../src/walk/inside.js', import.meta.url), 'utf8'), f = /function leave\(\) \{[^\n]*|const leave = [^\n]*/.exec(s)?.[0]; assert.ok(f, 'leave()'); assert.match(f, /walk\.play\?\.vehicle\) walk\.play\.hooks\.reset\(\)/, 'the car would carry him on, away from the place that is being made round him'); for (const k of ['boardBus', 'hallOf']) assert.ok(s.includes(k)); assert.ok((s.match(/\bleave\(\)/g) || []).length >= 5);
});

test('nobody is lifted out of a car, the picture does not go dark on a drive, and nobody is put where he was before he drove on', () => {
  const S = scene(); Object.assign(S.what, { ground: true, wide: true, houses: true, near: 1, lit: 1, painted: true }); let now = 1000; const real = performance.now, dips = []; performance.now = () => now;
  try {
    const me = { x: 5, y: 5, z: 0.15, heading: 0, seat: null, place(x, y) { this.x = x; this.y = y; } }, A = createArrival({ me, streets: S.streets, solids: S.solids, near: () => 1, app: { dip: (f) => dips.push(f), toast() {} }, root: { prepend() {} } }), go = (n) => { for (let i = 0; i < n; i++) { now += 100; A.frame(0.1); } };
    A.open.changed = () => true; A.open.find = (x, y) => [x + 1, y]; // new walls all the time, and always too close to one
    me.seat = { car: {} }; go(60); assert.equal(dips.length, 0, 'at the wheel the picture stays'); me.seat = null; go(10); assert.equal(dips.length, 1, 'on foot he is set free, once');
    me.seat = { car: {} }; me.x = 90; dips.pop()(); assert.equal(me.x, 90, 'got in and drove off while it went dark: he stays in the car'); me.seat = null; go(10); assert.equal(dips.length, 1); me.x = 200; dips.pop()(); assert.equal(me.x, 200, 'he is not taken back'); go(10); assert.equal(dips.length, 1); dips.pop()(); assert.equal(me.x, 201, 'and is looked at again where he is');
  } finally { performance.now = real; }
});
