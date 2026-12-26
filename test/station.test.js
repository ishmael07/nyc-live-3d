import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Mesh3 } from '../src/live/under.js';
import { createFittings, GOING, RISE, PITCH, FIRST } from '../src/live/fittings.js';
import { TILES, tabletName } from '../src/live/walls.js';
import { FIT, STEP, colsOf, stairOf, standing, overhead, rowsOf } from '../src/live/stretch.js';
import { plateLines } from '../src/live/station.js';
import { planOf } from '../src/live/tunnel.js';
import * as EL from '../src/live/elevated.js';

const S = Object.fromEntries(['floor', 'flat', 'white', 'gloss', 'plaster', 'glow', 'wood', 'steel', 'stone', 'things', 'concrete', 'iron', 'chrome'].map((k) => [k, k])), fit = createFittings(S), P0 = 1.06, TOP = 4.7, N = 21;
const at = (sg = 1, s0 = 24) => (o) => [{ s: s0 + sg * o, x: 0, y: s0 + sg * o, z: 0, rx: 1, ry: 0 }, 0], stair = (own, sides = [[-1, true], [1, true]], sg = 1) => { const M = new Mesh3(); M.rows = [-1.5, 1.5, 999, 999]; M.st = 44.5; fit.platformStair(M, at(sg), own, { x: 0, w: 2, sides, n: N, P0, TOP }); return M; };
const count = (M) => [...M.b.values()].reduce((n, q) => n + q.m / 6, 0), faces = (M, m) => M.faces(m);

test('the platform stair stands where the player climbs it, and only its first and last step have yellow edges', () => {
  const M = stair(() => true), climb = (o) => P0 + (o + 0.25) * PITCH; // src/walk/inside.js
  const treads = faces(M, 'stone').filter((f) => f.n[2] > 0.99 && Math.abs(f.p[2][1] - f.p[0][1]) < GOING + 0.01); assert.ok(treads.length >= N);
  for (const f of treads) { const o = (f.p[0][1] + f.p[2][1]) / 2 - 24, h = f.p[0][2]; if (h < P0 + N * RISE - 0.01) assert.ok(Math.abs(h - climb(o)) < 0.05, `${o} ${h} ${climb(o)}`); }
  const yellow = faces(M, 'flat').filter((f) => f.n[2] > 0.99 && f.c[0] > 0.6 && f.c[2] < 0.1).map((f) => Math.round((f.p[0][2] - P0 - 0.005) / RISE)); assert.deepEqual([...new Set(yellow)].sort((a, b) => a - b), [1, N]);
  for (const q of M.b.values()) assert.ok(q.p.subarray(0, q.n * 3).every(Number.isFinite) && q.u.subarray(0, q.n * 2).every(Number.isFinite));
});
test('a stair that lies across two stretches of the line is built once, on either side of the platform', () => {
  for (const sg of [1, -1]) for (const sides of [[[-1, true], [1, true]], [[-1, true], [1, false]]]) for (const cut of [0.7, 2.31, 5.9]) assert.equal(count(stair((o) => o < cut, sides, sg)) + count(stair((o) => o >= cut, sides, sg)), count(stair(() => true, sides, sg)));
});
test('nobody hits their head on the way up', () => {
  const { from, to, top } = fit.well(P0, TOP, N), line = (o) => P0 + RISE + (o - FIRST) * PITCH; assert.ok(TOP - 0.2 - line(from) > 2.1); for (let o = from; o < to; o += 0.1) assert.ok(top(o) - line(o) > 2.1, `${o}`); assert.ok(to > from + 3);
});
test('wall tiles come out even over the painted wall', () => { for (const k of ['ind', 'irt', 'bmt']) { const [w, h] = TILES[k]; for (const n of [12 / w, 3.64 / h]) assert.ok(Math.abs(n - Math.round(n)) < 1e-6); } });
test('what stands on a platform leaves room to walk past, and nothing stands in anything else', () => {
  for (const [k, p] of [['ind', { a: 1.62, b: 6.22, w: 1 }], ['irt', { a: -7.62, b: -1.62, w: 0 }], ['bmt', { a: -10.32, b: -5.72, w: -1 }], ['irt', { a: -5.5, b: -1.62, w: 0 }], ['late', { a: 1.62, b: 4.7, w: 1 }]]) for (const tiled of [false, true]) {
    const T = { k, tiled }, r = tiled ? 0.31 : 0.18, all = []; for (let n = -15; n <= 15; n++) for (const x of colsOf(T, p)) all.push([n * STEP, x, r, r, 'column']); standing(p, (o, x, ha, hl) => all.push([o, x, ha, hl, 'thing']));
    const t = stairOf(p); if (t) for (const g of [-1, 1]) { for (let i = all.length - 1; i >= 0; i--) if (all[i][4] === 'column' && Math.abs(all[i][1] - t.x) < t.w / 2 + 0.3 && Math.abs(all[i][0] - g * 27.4) < 3.9) all.splice(i, 1); all.push([g * 27.35, t.x, 3.35, t.w / 2, 'stair']); }
    for (const [i, a] of all.entries()) { assert.ok(a[1] - a[3] > p.a + 0.3 || p.w < 0, `${k} ${a}`); assert.ok(a[1] + a[3] < p.b - 0.3 || p.w > 0, `${k} ${a}`); for (const b of all.slice(i + 1)) assert.ok(a[4] === 'column' && b[4] === 'column' || Math.abs(a[0] - b[0]) >= a[2] + b[2] - 1e-6 || Math.abs(a[1] - b[1]) >= a[3] + b[3] - 1e-6, `${k} ${tiled} ${JSON.stringify(p)}: ${a} in ${b}`); }
  }
});
test('boards hang clear of heads and between the edges of the platform; the tubes run over it', () => {
  for (const p of [{ a: 1.62, b: 6.22, w: 1 }, { a: -7.62, b: -1.62, w: 0 }, { a: 1.62, b: 4.7, w: 1 }]) { overhead(p, (o, w, lo, hi) => { assert.ok(lo - P0 > 2.2 && hi < 4.3); assert.ok(w <= p.b - p.a - 1); assert.ok(Math.abs(o) < 70); }); for (const k of ['ind', 'irt', 'bmt', 'late', 'new']) { const R = rowsOf({ pl: [p], tr: [0], lo: -2, hi: p.b }, k).filter((x) => x < 900); assert.ok(R.length); for (const x of R) assert.ok(x > p.a && x < p.b); } }
  for (const a of FIT.signs) for (const b of FIT.clocks) assert.ok(Math.abs(a - b) > 5);
});
test('the plan of a station in the open: every track beside a platform or another track, no platform in the way of a train', () => {
  for (const [p, gaps] of [[[2, 0, 2], [0, 3.6, 8.2]], [[2, 1, 0], [0, 7.2, 14.4]], [[3, 0, 2], [0, 7, 8.4]], [[3, 2, 0], [0, 15, 17.6]], [[4, 0, 2], [0, 10.6, 13.8]], [[4, 2, 0], [0, 3.6, 22]], [[2, 1, 2], [0, 9]], [[2, 1, 1], [0, 3.9]], [[1, 0, 1], [0]], [[6, 4, 0], [0, 18.4]], [[5, 0, 2], [0, 8]]]) for (const g of gaps) {
    const { tr, pl } = planOf(p, g), T = [...tr].sort((a, b) => a - b), t = p[0] > 5 ? p[0] / 2 : p[0], n = `${p} ${g}`; assert.equal(tr.length, p[0] === 5 && g ? 3 : t, n); assert.equal(tr[0], 0); assert.ok(pl.some((q) => Math.abs(q.a - 1.62) < 1e-9 || Math.abs(q.b + 1.62) < 1e-9), n); if (g) assert.ok(T.some((x) => Math.abs(x + g) < 1e-9), `${n}: no track where the other trains run`);
    for (let k = 1; k < T.length; k++) assert.ok(T[k] - T[k - 1] > 3.4, n); for (const q of pl) { assert.ok(q.b - q.a > 3.4, n); for (const x of T) assert.ok(x < q.a - 1.6 || x > q.b + 1.6, `${n} ${x}`); for (const o of pl) assert.ok(o === q || o.a > q.b || o.b < q.a); }
  }
});
test('names as the walls and the columns write them', () => {
  assert.equal(tabletName('14 St'), '14TH STREET'); assert.equal(tabletName('Hoyt-Schermerhorn Sts'), 'HOYT-SCHERMERHORN'); assert.deepEqual(plateLines('14 St-Union Sq'), [['14', 'Street'], ['Union', 'Square']]); assert.deepEqual(plateLines('Astor Pl'), [['Astor', 'Place']]);
});
test('in the open no column stands in front of the stairs to the street, unless the platform has no room for stairs', () => {
  const at = (p) => { const o = []; EL.standing(p, (s, x, ha, hl, top) => { if (hl < 0.2 && top === 3.1) o.push(Math.round(s)); }); return o; };
  for (const p of [{ a: 1.62, b: 6.2, w: 1 }, { a: -8, b: -1.62, w: 0 }]) { const o = at(p); assert.ok(!o.includes(20) && !o.includes(-20)); for (const s of [-25, -15, 15, 25]) assert.ok(o.includes(s)); }
  assert.ok(at({ a: 1.62, b: 4.6, w: 1 }).includes(20));
});
test('the ground of a hall and of a platform can be asked for by itself: whoever falls there is handed height alone', () => {
  const s = readFileSync(new URL('../src/walk/inside.js', import.meta.url), 'utf8'); for (const n of ['hallWorld', 'platWorld']) { const w = new RegExp(`const ${n} = \\{[\\s\\S]*?\\n  \\};`).exec(s)?.[0]; assert.ok(w, n); assert.ok(!/\bthis\./.test(w), `${n}: play/folk/body.js passes on W.height without its owner`); }
});
