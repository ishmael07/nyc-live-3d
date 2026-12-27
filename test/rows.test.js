// One front around a bow, and one front for a row: what the houses of one builder share, and what each has for itself.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIM, TYPES } from '../src/walk/city/grammar.js';
import { plan, dress, parapetOf } from '../src/walk/city/walls.js';
import { typeAt } from '../src/walk/city/relief.js';
import { crest, frontOf, joined, makes, shared } from '../src/walk/city/fronts.js';
import { buildChunk, state } from '../src/walk/city/chunk.js';
import { KIND } from '../src/walk/city/parts.js';
import { row } from './fixtures/forms.mjs';
const house = (b, zc = 60) => { const h = plan(b, 0, 0, zc); for (const w of h.walls) w.o = dress(h, w); return h; }, fronts = (h) => h.walls.filter((w) => w.face === 'street');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} and ${b}`);
/** A house whose record calls only the piece with the door a street, as the outlines of the city do. */
const raw = (o) => { const l = row('BOW', o); for (const b of l) for (let i = 0; i < b.kinds.length; i++) if (i !== b.front && b.kinds[i] === 3) b.kinds[i] = 0; return l; };

test('all pieces of a bow are one front, also where the record knows only one of them', () => {
  for (const b of raw({ n: 4, kin: 9 })) { const J = joined(b); assert.equal(J.front.length, 5); assert.ok(J.front.every((i) => J.kinds[i] === 3)); assert.ok(b.kinds.filter((k) => k === 3).length === 1, 'the record itself stays as it is');
    const h = house(b), F = fronts(h); assert.equal(F.length, 5); for (const w of F) { assert.ok(w.o.cornices?.length, `no cornice on a piece of ${w.L.toFixed(2)} m`); if (w.L > 0.7) assert.ok(w.o.parts.some((q) => /^win/.test(q.p)), `no window on a piece of ${w.L.toFixed(2)} m`); } }
});
test('a straight front keeps the list of its record', () => { const b = row('TEN')[0]; assert.equal(joined(b).kinds, b.kinds); });
test('the cornice runs around the bow without a gap: where two pieces meet, both end in one point', () => {
  let n = 0; for (const b of raw({ n: 3, kin: 9 })) { const F = fronts(house(b)); for (let i = 1; i < F.length; i++) { const a = F[i - 1], w = F[i], end = (q, c, s) => { const z = c.out, x = s ? c.x1 + z * c.m1 : c.x0 - z * c.m0; return [q.ax + q.tx * x + q.ty * z, q.ay + q.ty * x - q.tx * z]; }, p = a.o.cornices.at(-1), q = w.o.cornices[0]; const [ux, uy] = end(a, p, 1), [vx, vy] = end(w, q, 0); near(ux, vx, 0.02, 'x'); near(uy, vy, 0.02, 'y'); near(p.y, q.y, 0.01, 'height'); n++; } } assert.equal(n, 12);
});
test('the door stands in the flat piece beside the bow', () => { for (const b of raw({ n: 4, kin: 9 })) { const h = house(b), m = h.walls.filter((w) => w.main); assert.equal(m.length, 1); assert.ok(m[0].o.doorAt); assert.ok(m[0].ay > 39.9 && m[0].by > 39.9, 'not in the bow'); } });
test('one row has one cornice, one kind of window and one kind of fence', () => {
  for (const form of ['BOW', 'SUN', 'TEN']) for (let kin = 1; kin < 24; kin++) { const S = new Set(row(form, { n: 5, kin, ...(form === 'TEN' ? { form: 0 } : {}) }).map((b) => { const h = house(b); return JSON.stringify([h.A.win, h.A.cornice, h.A.band, h.A.round, h.A.cellar, fronts(h).flatMap((w) => (w.o.cornices || []).map((c) => [+(h.H - c.y).toFixed(2), c.h, c.out])), h.walls.some((w) => w.o.fences.length)]); })); assert.equal(S.size, 1, `${form} ${kin}`); }
  const V = new Set(Array.from({ length: 40 }, (_, k) => JSON.stringify(plan(row('BOW', { n: 1, kin: k + 1 })[0], 0, 0, 60).A.band || 0))); assert.equal(V.size, 2, 'but the rows differ');
});
test('what a row shares is spread evenly, and a house alone has it to itself', () => { let s = 0; for (let k = 1; k < 256; k++) s += shared({ kin: k, year: 1910 }, 5, 3); near(s / 255, 0.5, 0.06, 'mean'); assert.notEqual(shared({ kin: 0 }, 5, 3), shared({ kin: 0 }, 6, 3)); assert.equal(shared({ kin: 4, year: 1910 }, 5, 3), shared({ kin: 4, year: 1910 }, 6, 3)); });
test('from afar the window tells the type, also where a row has windows of its own', () => {
  for (const t of ['RWB', 'NGQ', 'TNL']) for (const [name, A] of makes(t, DIM[t])) { const W = new Uint32Array(24), q = (v, k) => Math.max(0, Math.min(255, Math.round(v * k))), w = A.win; W[11] = (q(w.w, 50) | (q(w.h, 50) << 8) | (q(w.sill, 100) << 16) | (q(w.reveal || 0.1, 200) << 24)) >>> 0; const T = typeAt(W, 0); assert.equal(T?.type, t, name); assert.equal(T.A.cornice, A.cornice, name); assert.equal(T.A.band, A.band, name); }
});
test('tenements of 1915 to 1931 end in a parapet of brick with a raised middle, no cornice', () => {
  for (const b of row('TEN', { kin: 7 })) { const h = house(b), w = h.walls.find((q) => q.main); assert.ok(!w.o.cornices?.length); assert.ok(parapetOf(h, w) > 0.7); const l = crest(w.L, shared(b, b.bin, 4)); assert.ok(l.length); for (const [a, c, p, q] of l) { assert.ok(a >= 0 && c <= w.L && c > a && p >= 0 && q >= 0 && Math.max(p, q) < 1.8); } }
  const top = (l) => { const m = buildChunk(l, { near: true, hour: 14 }).mesh.pos; let z = 0; for (let i = 2; i < m.length; i += 3) z = Math.max(z, m[i]); return z; }; assert.ok(top(row('TEN', { kin: 7 })) > 13.6 + 0.9);
});
test('about every fifth window of the old flats and rows holds a machine, in winter as in summer', () => {
  const share = (form, winter) => { let ac = 0, win = 0; for (let k = 1; k < 30; k++) { const l = row(form, { n: 4, kin: k }).map((b, i) => ({ ...b, bin: 4200000 + k * 97 + i * 13 })), N = buildChunk(l, { near: true, hour: 14, now: new Date(winter ? '2026-01-20T17:00:00Z' : '2026-07-01T17:00:00Z') }); for (let i = 0; i < N.spans.length; i += 3) { const n = KIND[N.spans[i]].name; if (n === 'ac') ac += N.spans[i + 2]; if (/^win/.test(n)) win += N.spans[i + 2]; } } return ac / win; };
  for (const f of ['BOW', 'SUN', 'TEN']) { const s = share(f, false), w = share(f, true); assert.ok(s > 0.14 && s < 0.27, `${f} ${s}`); near(s, w, 0.02, f); }
});
test('pale brick has joints darker than itself', () => { const L = (v) => (v & 255) * 0.21 + ((v >>> 8) & 255) * 0.72 + ((v >>> 16) & 255) * 0.07; for (const wall of [4, 5, 6, 8]) { const h = house(row('SUN', { wall, n: 1 })[0]), W = new Uint32Array(24); state(h, W, 0); assert.ok(L(W[3]) < L(W[0]) * 0.82, `tone ${wall}`); } });
test('brow stones reach around the bow at one height and the windows below touch them', () => {
  let n = 0; for (let kin = 1; kin < 30; kin++) { const b = raw({ n: 1, kin, ridge: 7.6 })[0]; if (!frontOf('RWB', b, b.bin, DIM.RWB).brow) continue; const h = house(b); for (const w of fronts(h)) { const r = w.o.runs.filter((q) => q.kind === 'brow'); assert.ok(r.length, 'a band'); for (const o of w.o.parts) if (/^win/.test(o.p)) { const up = r.filter((q) => q.y > o.y).sort((a, c) => a.y - c.y)[0]; if (up && o.y > h.st.up - 0.1) { assert.ok(up.y - o.y - o.h < 0.3 && up.y - o.y - o.h > -0.01, `${up.y} ${o.y + o.h}`); n++; } } } } assert.ok(n > 40);
});
