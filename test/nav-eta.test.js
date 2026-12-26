// Arrival times, words and numbers of the directions.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { miles, mins, clock, tell, sign, spoken, voiceOf, sideOf, shorten } from '../src/walk/nav/format.js';
import { speed, partOf, hourOf, fare, cabWait, Pace, Truth, Countdown, MPH, PARTS } from '../src/walk/nav/eta.js';
import { readLimits, limitAt } from '../src/walk/nav/limits.js';
import { Follow, Caller, calls, Clock, changed } from '../src/walk/nav/follow.js';
import { createMemory } from '../src/walk/nav/memory.js';
import { toLocal } from '../src/geo.js';
const at = (a, b) => toLocal(a, b);
test('distances, minutes and the clock read as people say them', () => {
  assert.deepEqual([3, 12, 80, 290, 500, 1100, 15000, 40000].map(miles), ['10 ft', '40 ft', '250 ft', '950 ft', '0.3 mi', '0.7 mi', '9.3 mi', '25 mi']); assert.deepEqual([10, 95, 3500, 3600, 4000].map(mins), ['1 min', '2 min', '58 min', '1 h', '1 h 7 min']);
  assert.equal(clock(Date.UTC(2026, 6, 1, 19, 42)), '3:42 PM'); assert.equal(clock(Date.UTC(2026, 0, 1, 5, 5)), '12:05 AM'); assert.equal(shorten('West 42nd Street'), 'W 42 St'); assert.equal(shorten('Queens–Midtown Tunnel'), 'Queens-Midtown Tunnel'); assert.equal(spoken(90), '300 feet'); assert.equal(spoken(800), 'half a mile');
});
test('turns in plain words, for the eye and for the ear', () => {
  assert.equal(tell({ kind: 'left', name: 'West 42nd Street' }), 'Turn left on W 42 St'); assert.equal(tell({ kind: 'slight-right', what: 'ramp', toward: 'FDR Drive' }, 'car'), 'Take the ramp on the right to the FDR Dr'); assert.equal(tell({ kind: 'ahead', what: 'take', name: 'Queens–Midtown Tunnel' }, 'car'), 'Take the Queens-Midtown Tunnel'); assert.equal(tell({ kind: 'back', name: '6th Avenue' }, 'car'), 'Make a U-turn on 6 Av');
  assert.deepEqual(sign({ kind: 'left', name: 'West 42nd Street' }), { big: 'W 42 St', small: 'Turn left' }); assert.equal(voiceOf({ kind: 'left', name: '6th Avenue' }, 'car', 'early', 180), 'In 600 feet, turn left on 6th Avenue.'); assert.equal(voiceOf({ kind: 'left', name: '6th Avenue' }, 'car', 'now', 10), 'Turn left on 6th Avenue.'); assert.equal(sideOf(0, 0, 10), 'left'); assert.equal(sideOf(0, 3, -10), 'right');
});
test('streets have the speeds of the ride records: slow at noon in midtown, fast at night, faster outside', () => {
  const [ts, soho, ues, astoria] = [at(-73.9857, 40.758), at(-74, 40.7235), at(-73.96, 40.775), at(-73.92, 40.765)].map((p) => partOf(...p)); assert.deepEqual([ts, soho, ues, astoria].map((i) => PARTS[i]), ['mid', 'cbd', 'up', 'out']);
  const noon = { h: 12, rest: false }, night = { h: 2, rest: false }, mph = (c, p, w) => speed(c, p, w) / MPH; assert.ok(mph('primary', 0, noon) < 5.5 && mph('primary', 0, noon) > 3.8); assert.ok(mph('primary', 0, night) > 10); assert.ok(mph('residential', 0, noon) < mph('primary', 0, noon)); assert.ok(mph('motorway', 3, night) > 40 && mph('motorway', 3, { h: 16.5, rest: false }) < 24);
  assert.deepEqual(hourOf(Date.UTC(2026, 9, 17, 16, 30)), { h: 12.5, rest: true });
  const off = (y, m, d) => hourOf(Date.UTC(y, m - 1, d, 17)).rest; assert.ok(off(2026, 12, 25) && off(2026, 11, 26) && off(2026, 5, 25) && off(2026, 9, 7) && off(2027, 1, 18), 'Christmas, Thanksgiving, Memorial Day, Labor Day, King'); assert.ok(!off(2026, 11, 25) && !off(2026, 5, 18) && !off(2026, 12, 24));
});
test('the meter: a short ride in midtown, the rush, the airport', () => {
  const a = at(-73.9857, 40.758), b = at(-73.9904, 40.7357), J = at(-73.7822, 40.6441), noon = { h: 13, rest: false }, rush = { h: 17, rest: false }; const f = fare(2900, { time: 1020, when: noon, from: a, to: b }); assert.ok(f > 17 && f < 22, `${f}`); assert.equal(Math.round((fare(2900, { time: 1020, when: rush, from: a, to: b }) - f) * 100), 250); assert.equal(fare(27000, { time: 3000, when: noon, from: a, to: J }), 74.75); assert.ok(fare(3000) > 12 && fare(3000) < 16); assert.ok(cabWait(0, noon) >= 120 && cabWait(3, rush) < 400);
});
test('the pace is what the feet did in the last minute, not what they do this second', () => {
  const p = new Pace(1.6); for (let i = 0; i < 60; i++) p.add(0, 1); assert.equal(p.v, 1.6, 'standing at a light changes nothing'); for (let i = 0; i < 90; i++) p.add(5.4, 1); assert.ok(p.v > 4.4 && p.v <= 5.6, `${p.v}`); for (let i = 0; i < 200; i++) p.add(0.9, 1); assert.equal(p.v, 1.3);
  const t = new Truth(1); for (let i = 0; i < 300; i++) t.add(1, 0.5); assert.ok(t.k > 0.45 && t.k < 0.65, `${t.k}`);
});
test('the number counts down smoothly and never up, whatever the plan says', () => {
  const c = new Countdown(); let now = 1e9, last = 1e9, lastMin = 99, flips = 0, real = 600, end = 0; c.set(600); for (let i = 0; i < 3500; i++) { real = Math.max(0, real - (i % 400 < 90 ? 0 : 0.25)); now += 0.2; const o = c.step(real + Math.sin(i / 5) * 25 + (i > 900 && i < 1100 ? 90 : 0), 0.2, now); assert.ok(o.left <= last + 1e-9, 'never up'); assert.ok(last === 1e9 || last - o.left <= 0.2 * 4.01, 'no jump'); if (o.min > lastMin) flips++; last = o.left; lastMin = o.min; end = o.at; } assert.equal(flips, 0); assert.ok(last < 45, `${last}`); assert.ok(Math.abs(end - now) < 120);
  const d = new Countdown(); d.set(900); for (let i = 0; i < 50; i++) d.step(900 - i * 0.2, 0.2, 1e9 + i * 0.2); const o = d.step(290, 0.2, 1e9 + 610); assert.ok(Math.abs(o.left - 290) < 1 && o.min === 5 && Math.abs(o.at - 1e9 - 900) < 1, 'the page was in the background for ten minutes, the train was not');
  const k = new Clock('car', 1); k.fresh(300); assert.ok(Math.abs(k.fresh(420) - 120) < 1e-9); assert.equal(changed(120), 'New route, 2 min longer'); assert.equal(changed(-70), 'New route, 1 min shorter'); assert.equal(changed(12), 'New route');
});
test('a turn is called early, near and now, once each, with the one after it when it follows at once', () => {
  const c = new Caller('car', 'Union Square'), s = { kind: 'left', name: '6th Avenue', at: 500 }, then = { kind: 'right', name: 'West 23rd Street', at: 560 }, said = []; for (let d = 500; d >= 0; d -= 2) { const t = c.next(s, d, 11, then); if (t) said.push([d, t]); } assert.equal(said.length, 3, JSON.stringify(said)); assert.match(said[0][1], /^In \d+ feet, turn left/); assert.match(said[1][1], /, then turn right on West 23rd Street\.$/); assert.ok(said[2][0] < 25); assert.ok(calls('car', 25)[0] === 800);
  const w = new Caller('walk'), o = []; for (let d = 200; d >= 0; d--) { const t = w.next(s, d, 1.6); if (t) o.push(t); } assert.deepEqual(o, ['Turn left on 6th Avenue, just ahead.']);
});
test('following a way: how far, how long, what next, and on which side the goal lies', () => {
  const way = { pts: [0, 0, 200, 0, 200, 300], at: [0, 200, 500], tt: [0, 40, 100], time: 100, len: 500, lights: [100, 200, 400], steps: [{ kind: 'start', name: 'A', at: 0 }, { kind: 'left', name: '6th Avenue', at: 200, x: 200, y: 0 }, { kind: 'arrive', name: '', at: 500, x: 200, y: 300, side: 'right' }] }, f = new Follow(way, 'walk', 'the park'); f.see(50, 4); let n = f.tells('the park', 1.5); assert.deepEqual([n.icon, n.big, n.name, n.deed, n.d], ['left', '500 ft', '6 Av', 'Turn left', 150]); assert.ok(Math.abs(f.rest(1.5) - (450 / 1.5 + 21)) < 1e-6);
  const g = new Follow(way, 'car'); g.see(200, 150); assert.equal(g.rest(0, 2), 60 * 150 / 300 * 2); f.see(202, 290); n = f.tells('the park'); assert.equal(n.icon, 'flag'); assert.equal(n.deed, 'On your right');
});
test('speed limits come from the list of the city, 25 mph where it says nothing', () => {
  const M = readLimits(readFileSync(new URL('../public/data/walk/limits.bin', import.meta.url))), l = (a, b, deg, big) => limitAt(M, ...at(a, b), (deg * Math.PI) / 180, big); assert.equal(l(-73.9857, 40.758, -119), 25); assert.equal(l(-73.9969, 40.7061, -40, true), 30); assert.equal(l(-73.964, 40.745, -20, true), 40); assert.equal(l(-73.9585, 40.7585, 61, true), 40); assert.equal(limitAt(null, 0, 0, 0), 25);
});
test('places are remembered on this device only, the newest first, and a broken memory does no harm', () => {
  const box = { v: '{bad', getItem() { return this.v; }, setItem(k, v) { this.v = v; } }, m = createMemory(box); for (let i = 0; i < 12; i++) m.went({ x: i * 100, y: 0, name: `P${i}` }); m.went({ x: 500, y: 1, name: 'P5' }); assert.equal(m.recent.length, 8); assert.equal(m.recent[0].name, 'P5'); m.keep({ x: 5, y: 5, name: 'Deli' }); assert.ok(m.isSaved({ x: 6, y: 5 })); const n = createMemory(box); assert.equal(n.saved[0].name, 'Deli'); n.keep({ x: 5, y: 5, name: 'Deli' }); assert.equal(n.saved.length, 0); assert.equal(n.line, 'turns');
});
test('West 16th Street that becomes East 16th Street is no turn, and a call never goes back to an earlier one', async () => {
  const { sameStreet } = await import('../src/walk/nav/format.js'), S = sameStreet([{ kind: 'start', name: 'West 16th Street' }, { kind: 'ahead', name: 'East 16th Street' }, { kind: 'ahead', name: 'Broadway' }, { kind: 'left', name: 'West Broadway' }, { kind: 'ahead', name: 'Queensboro Bridge', what: 'take' }, { kind: 'arrive', name: '' }]);
  assert.deepEqual(S.map((s) => s.name), ['West 16th Street', 'Broadway', 'West Broadway', 'Queensboro Bridge', '']);
  const { Follow } = await import('../src/walk/nav/follow.js'), way = { pts: [0, 0, 500, 0, 500, 300], at: [0, 500, 800], len: 800, time: 80, tt: [0, 50, 80], steps: [{ kind: 'start', name: 'A Street', at: 0, x: 0, y: 0 }, { kind: 'left', name: 'B Street', at: 500, x: 500, y: 0 }, { kind: 'arrive', name: '', at: 800, x: 500, y: 300 }] };
  const f = new Follow(way, 'car', 'home'), at = (s, v) => { f.set(s, 0, 0); return f.tells('home', v).stage; }; const fast = at(465, 25), slow = at(466, 3); assert.equal(fast, 'now'); assert.equal(slow, 'now', 'braking for the turn does not take the call back');
});
test('limits: 25 on a viaduct of an avenue the list does not name, 45 on a highway', () => { assert.equal(limitAt(null, 0, 0, 0, 1), 25); assert.equal(limitAt(null, 0, 0, 0, 2), 45); assert.equal(limitAt(null, 0, 0, 0, 3), 0, 'a ramp nobody knows the limit of shows none'); });
test('nothing is said twice: the ramp to a tunnel, a turn that comes at once', () => {
  const way = { pts: [0, 0, 300, 0, 600, 0, 1200, 0], at: [0, 300, 600, 1200], len: 1200, time: 100, steps: [{ kind: 'start', at: 0 }, { kind: 'slight-right', what: 'ramp', name: '', toward: 'Queens–Midtown Tunnel', at: 300, x: 300, y: 0 }, { kind: 'ahead', what: 'take', name: 'Queens–Midtown Tunnel', at: 600, x: 600, y: 0 }, { kind: 'slight-left', what: 'fork', name: '', toward: '21st Street', at: 700, x: 700, y: 0 }, { kind: 'arrive', name: '', at: 1200 }] }, f = new Follow(way, 'car');
  f.set(100, 0, 0); let n = f.tells('home', 10); assert.equal(n.name, 'Queens-Midtown Tunnel'); assert.equal(n.then, null); f.set(500, 1, 0); assert.equal(f.tells('home', 10).then.words, 'keep left for 21 St'); f.set(650, 2, 0); n = f.tells('home', 10); assert.deepEqual([n.name, n.deed], ['21 St', 'Keep left']);
  const c = new Caller('car'); assert.equal(c.next(way.steps[1], 28, 14), 'Take the ramp on the right to the Queens-Midtown Tunnel.', 'no "in 100 feet" a second before the turn');
});
