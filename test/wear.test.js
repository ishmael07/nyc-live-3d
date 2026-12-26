// What the trees and lawns wear: a shape for every species, colours of leaves and grass that are those of leaves and grass.
import test from 'node:test'; import assert from 'node:assert/strict';
import { shape, dress, lawn, season, tree } from '../src/walk/wear.js'; import { ROWS } from '../src/pheno.js'; import { SPECIES } from '../src/walk/treegen.js';
test('every number in the data has a shape that grows, and evergreens are evergreen in both books', () => { for (let k = 0; k <= 41; k++) { const S = SPECIES[shape(k)]; assert.ok(S, `${k}`); assert.equal(!!S.ever, !!ROWS[k]?.ever, `${k} ${shape(k)}`); } });
test('green in summer, gold on a ginkgo, red on a maple, purple on a cherry plum', () => {
  const on = (row, day, r = 0.3) => { const t = tree(row, 100.3, 40.2, day); return dress(row, r, t); };
  for (const k of Object.keys(ROWS)) { const c = on(+k, 196).green; assert.ok(c.every((v) => v > 0.01 && v < 0.3), k); if (k !== '52') assert.ok(c[1] > c[0] * 1.3 && c[1] > c[2] * (ROWS[k]?.ever ? 1.5 : 1.7), `${k} ${c}`); for (const t of [0, 0.3, 0.6, 0.99]) assert.ok(on(+k, 310, t).turned.every((v) => v > 0.005 && v < 0.75), k); }
  const g = on(5, 313).turned; assert.ok(g[0] > 0.45 && g[1] / g[0] > 0.6); const r = on(11, 296, 0.02).turned; assert.ok(r[0] / r[1] > 3, `${r}`); assert.ok(on(52, 196).green[0] > on(52, 196).green[1]);
});
test('a lawn is green from April to June, dull in January, and never the colour of sand', () => {
  for (let d = 1; d < 366; d += 2) { const l = lawn(d), c = l.colour; assert.ok(c[1] > c[0] * 1.06 && c[1] > c[2] * 1.9, `${d} ${c}`); assert.ok(l.grow >= 0 && l.grow <= 1 && l.height > 0.02 && l.height < 0.1); } assert.ok(lawn(118).green > 0.95 && lawn(25).green < 0.45 && lawn(210).straw > lawn(118).straw);
  const a = lawn(365.9), b = lawn(1.05); assert.ok(Math.abs(a.colour[1] - b.colour[1]) < 0.004 && Math.abs(a.height - b.height) < 0.003);
});
test('the words for the season', () => { assert.deepEqual([25, 101, 196, 300, 309, 350].map(season), ['bare', 'flower', 'leaf', 'autumn', 'autumn', 'bare']); });
