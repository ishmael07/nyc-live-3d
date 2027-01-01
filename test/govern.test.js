// The picture that follows the card, played with cards and pages of all kinds: a screen that turns 60, 120 or 144 times a second, pictures that take so long on the card and so long on the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CUTS, RUNGS, createGovernor, turnOf, work } from '../src/walk/gfx/govern.js';
/** card: ms of a picture at rung 2 of high (all of it at 0.65 of the lines); page: ms on the main thread; both numbers or (seconds) => number. timers: does the browser tell what the card does? */
function play({ rungs = RUNGS.high, start = 2, top = 2, hz = 60, card = 8, page = 4, secs = 30, timers = true, waits = false, told = 1, seed = 3, noise = 0.08 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1, T = 1000 / hz, log = [], said = [], gov = createGovernor({ rungs, start, top, told: (w) => said.push(w) }); let t = 1000, free = 0, shown = 1000; gov.begin(1000); const f = (v, x) => (typeof v === 'function' ? v(x, gov) : v);
  while (t < 1000 + secs * 1000) {
    const x = (t - 1000) / 1000, go = gov.tick(t); let next = t + T; if (go === 1) { const p = f(page, x) * (1 + noise * rnd()), g = f(card, x) * work(rungs[gov.rung]) * (1 + noise * rnd()); gov.did(waits ? p + Math.max(0, free - t) + g : p); const done = Math.max(t + p * 0.6, free) + g; free = done; if (timers) gov.took(g * told); log.push({ t: x, d: t - shown, rung: gov.rung, gear: gov.gear, g, p }); shown = t; const ready = Math.max(t + p, done - T); /* one picture may wait on the card */ while (next < ready - 0.3) next += T; } t = next;
  }
  const part = (a, b) => log.filter((q) => q.t >= a && q.t < b), even = (a, b) => { const L = part(a, b).map((q) => q.d).sort((p, q) => p - q), m = L[L.length >> 1]; return { ms: m, odd: L.filter((d) => Math.abs(d - m) > T * 0.6).length / L.length }; };
  return { log, gov, said, part, even };
}
test('each rung is less work than the one above it, by a step nobody sees', () => { for (const L of Object.values(RUNGS)) for (let i = 1; i < L.length; i++) { const q = work(L[i]) / work(L[i - 1]); assert.ok(q < 0.985 && q > 0.74, `${L[i - 1]} > ${L[i]}: ${q.toFixed(2)}`); assert.ok(L[i][1] >= L[i - 1][1]); } });
test('a page that is too slow gets less to draw, and all of it again once it has time', () => {
  const slow = play({ page: 30, card: 6, secs: 20 }); assert.equal(slow.gov.ease, 3); assert.ok(slow.gov.rung <= 2, `rung ${slow.gov.rung}: coarser pictures would not help the page`);
  const cured = play({ page: (x) => (x < 12 ? 30 : 5), card: 6, secs: 130 }); assert.equal(cured.gov.ease, 0);
  for (const [card, page] of [[8, 4], [14, 9], [6, 10]]) assert.equal(play({ card, page, secs: 40 }).gov.ease, 0, `${card} and ${page} ms: nothing is taken away from who keeps up`);
});
test('a card that is too slow even with the coarsest picture gets less to draw', () => { assert.ok(play({ card: 70, secs: 30 }).gov.ease >= 2); });
test('a page whose time depends on how much there is does not swing to and fro', () => { const seen = [], r = play({ card: 6, secs: 240, page: (x, gov) => { seen.push([x, gov.ease]); return 22 - 5 * gov.ease; } }); let turns = 0; for (let i = 1; i < seen.length; i++) if (seen[i][1] !== seen[i - 1][1]) turns++; assert.ok(r.gov.ease >= 1); assert.ok(turns <= 9, `${turns} changes in four minutes`); assert.ok(r.even(60, 240).ms < 20, 'and it keeps up'); });
test('the turns of a screen are known from the shortest steps', () => { for (const [d, hz] of [[16.7, 60], [8.4, 120], [6.9, 144], [20, 50], [33, 60], [4.1, 240], [13.2, 75], [0, 60]]) assert.equal(Math.round(1000 / turnOf(d)), hz); });
for (const timers of [true, false]) {
  const how = timers ? 'the browser tells what the card does' : 'only the time between pictures is known';
  test(`a card that is far too slow gets a lighter picture within two seconds and even pictures from then on (${how})`, () => {
    for (const card of [22, 28]) { const r = play({ card, timers }); const e = r.even(6, 30); assert.ok(e.ms < 17.5 && e.odd < 0.06, `${card} ms: ${e.ms.toFixed(1)} ms, uneven ${(e.odd * 100).toFixed(1)} %, rung ${r.gov.rung}`); assert.ok(r.part(2, 6).filter((q) => q.d > 20).length / r.part(2, 6).length < 0.2, 'already calm after two seconds'); }
  });
  test(`a sudden heavy street is answered within half a second or so (${how})`, () => {
    const r = play({ card: (x) => (x < 10 ? 9 : 21), timers, secs: 20 }), first = r.log.find((q) => q.t >= 10 && q.rung > r.log.find((p) => p.t >= 9.9).rung); assert.ok(first && first.t < 10.95, `after ${(first?.t - 10).toFixed(2)} s`); assert.ok(r.even(12, 20).odd < 0.06);
  });
  test(`a slow page takes nothing away from the picture (${how})`, () => { const r = play({ card: 6, page: 24, timers }); assert.equal(r.gov.rung, 2); assert.equal(r.gov.gear, 2, 'but its pictures come evenly, 30 a second'); assert.ok(r.even(10, 30).odd < 0.03); assert.deepEqual(r.said, []); });
  test(`a card with room is left alone, and it does not go up and down (${how})`, () => {
    const r = play({ card: 7, timers, secs: 60 }); assert.equal(r.gov.rung, 2); assert.equal(new Set(r.log.map((q) => q.rung)).size, 1);
    const s = play({ card: 17, timers, secs: 120 }); let turns = 0; for (let i = 1; i < s.log.length; i++) if (s.log[i].t > 25 && s.log[i].rung !== s.log[i - 1].rung) turns++; assert.ok(turns <= (timers ? 2 : 6), `${turns} changes in a minute and a half`); assert.ok(s.even(25, 120).odd < 0.02, `${s.even(25, 120).odd}`);
  });
  test(`a card that cannot do 60 even with the lightest picture gives an even 30, and says so only when that is too much as well (${how})`, () => {
    const r = play({ card: 45, timers, secs: 40 }), e = r.even(15, 40); assert.equal(r.gov.gear, 2, `${r.gov.gear} ${r.gov.rung} ${e.ms}`); assert.ok(Math.abs(e.ms - 33.3) < 1 && e.odd < 0.08, `${e.ms} ${e.odd}`); assert.deepEqual(r.said, []); const w = play({ card: 160, timers, secs: 40 }); assert.deepEqual(w.said, ['slow']); assert.equal(w.gov.rung, RUNGS.high.length - 1);
  });
  test(`a screen of 120: a card that manages 80 gives an even 60 instead of a wild mixture (${how})`, () => { const r = play({ hz: 120, card: 12, page: 3, timers, secs: 30 }), e = r.even(8, 30); assert.ok(e.odd < 0.06, `${e.odd}`); assert.ok(e.ms < 17.5, `${e.ms}`); });
}
test('from a cautious start the picture is as fine as the card allows within a few seconds, and finer than the setting only where that was allowed', () => {
  const r = play({ start: 7, card: 6 }); const t = r.log.find((q) => q.rung === 2)?.t; assert.ok(t < 4, `${t}`); assert.equal(play({ start: 7, card: 5, top: 0 }).gov.rung, 0); const s = play({ start: 7, card: 6, timers: false }), u = s.log.find((q) => q.rung === 2)?.t; assert.ok(u < 15, `${u}`);
  const c = play({ start: 7, card: 15 }); assert.ok(c.even(0.5, 30).odd < 0.03, 'and on the way up nothing stutters'); assert.ok(c.gov.rung < 7);
});
test('single long pictures, while a street is built, are no reason', () => { const r = play({ card: 8, page: (x) => (Math.floor(x * 60) % 40 === 7 ? 60 : 4), timers: false }); assert.equal(r.gov.rung, 2); assert.equal(r.gov.gear, 1); });
test('a card that sleeps when little is asked of it, and so seems slow, is not taken for one that is too slow', () => { const r = play({ card: 13.5, noise: 0.02 }); assert.equal(r.gov.rung, 2); });
test('a browser whose page stands still until the card is done: seen for what it is, the picture gets lighter', () => { const r = play({ card: 24, timers: false, waits: true }), e = r.even(8, 30); assert.ok(r.gov.rung > 4, `${r.gov.rung}`); assert.ok(e.ms < 17.5 && e.odd < 0.08, `${e.ms} ${e.odd}`); });
test('a screen that gives 30 pictures a second to spare the battery: nothing is taken away for good', () => { for (const timers of [true, false]) { const r = play({ hz: 30, card: 8, timers, secs: 20 }); assert.equal(r.gov.rung, 2, `${timers}`); assert.equal(r.gov.gear, 1); assert.deepEqual(r.said, []); assert.ok(r.even(1, 20).odd < 0.02); } });
test('a card that tells wrong times is not believed for long', () => { const r = play({ card: 26, told: 0.1 }), e = r.even(8, 30); assert.ok(e.ms < 17.5 && e.odd < 0.08, `${e.ms} ${e.odd} ${r.gov.rung}`); });
test('a device that needs a third of a second for a picture gets the lightest one within some seconds and is told, one pause changes nothing', () => {
  const said = [], g = createGovernor({ rungs: RUNGS.high, start: 5, top: 2, told: (w) => said.push(w) }); let t = 1000; g.begin(t); for (let i = 0; i < 60; i++) { g.tick((t += 330)); g.did(20); if (i === 20) assert.equal(g.rung, RUNGS.high.length - 1); } assert.deepEqual(said, ['slow']);
  const h = createGovernor({ rungs: RUNGS.high, start: 2, top: 2 }); t = 1000; for (let i = 0; i < 900; i++) { h.tick((t += i % 50 === 9 ? 700 : 16.7)); h.did(5); } assert.equal(h.rung, 2); assert.equal(h.gear, 1);
});
test('every extra of the picture has a rest of its own, and all of them rest on the lowest rung of high', () => { const src = readFileSync(new URL('../src/walk/view.js', import.meta.url), 'utf8'), soft = /const soft = \{([^}]*)\}/.exec(src)[1].match(/\w+(?=:)/g), last = RUNGS.high.at(-1)[1]; assert.ok(soft.length >= 6); for (const k of soft) assert.ok(CUTS[k] >= 1 && CUTS[k] <= last, `${k}: ${CUTS[k]}`); for (const k of ['planar', 'near', 'lamps']) assert.ok(new RegExp(`soft\\.${k}\\b`).test(src), `${k} is asked for`); });
