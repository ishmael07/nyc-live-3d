// Whoever drives up to a crossing with a light sees one in front of him: every way in has a head turned towards it, and at least one hangs beyond the line where he waits.
import './lib/hook.mjs';
import test from 'node:test'; import assert from 'node:assert/strict';
import { openTiles } from '../src/city/source.js';
import { toLocal } from '../src/geo.js';
const T = await import('../src/walk/tile.js'), B = await import('../src/walk/build.js'), S = await import('../src/walk/survey.js'), F = await import('../src/walk/facts.js'), { works } = await import('../src/walk/ground/pieces.js');
const files = Object.fromEntries(['basemap', 'streets', 'facts'].map((k) => [k, openTiles(`http://x/data/map/${k}.pmtiles`)])), get = async (k, x, y) => new Uint8Array((await files[k].getZxy(15, x, y)).data);
/** Ways into lit crossings of the map square here: [all, without a head, only behind the driver]. */
async function count(...ll) {
  const [tx, ty] = T.tileAt(...toLocal(...ll)), t = T.decodeTile(await get('basemap', tx, ty), tx, ty); t.facts = F.readFacts(await get('facts', tx, ty)); const D = B.tileField(t, S.readSurvey(await get('streets', tx, ty))); F.pads(t, D); const bins = B.dress(t, D, () => false); F.lay(t, D, bins, works(t, D, bins), () => false, { month: 6 });
  const H = []; for (const b of bins.values()) for (let i = 0; i < b.signals.length; i += 6) H.push(b.signals.slice(i, i + 6)); let all = 0, none = 0, behind = 0;
  for (const n of D.net.nodes) { if (!n.signal || n.x < 25 || n.y < 25 || n.x > T.SIZE - 25 || n.y > T.SIZE - 25) continue; for (const o of n.out) { if (!(o.end === 1 || !o.e.one) || F.between(o.e) || o.e.rank > 4 || o.e.len < 6) continue; all++; const M = H.filter((h) => h[4] === n.id && Math.abs(B.turn(h[2] - o.th)) < 0.785), line = o.end ? o.e.len - o.e.stop[1] : o.e.stop[0]; if (!M.length) none++; else if (Math.max(...M.map((h) => line - ((h[0] - n.x) * Math.cos(o.th) + (h[1] - n.y) * Math.sin(o.th)))) < 0) behind++; } }
  return [all, none, behind];
}
test('Park Avenue in Brooklyn, under the highway: every way in has its light', async () => { for (const p of [[-73.9745, 40.6975], [-73.9615, 40.6968], [-73.9803, 40.6978]]) { const [all, none, behind] = await count(...p); assert.ok(all > 20); assert.equal(none, 0); assert.equal(behind, 0); } });
test('Morningside Avenue, Bedford Avenue: the light hangs beyond the line, not behind whoever waits at it', async () => { for (const p of [[-73.952778, 40.803172], [-73.953253, 40.714195]]) { const [all, none, behind] = await count(...p); assert.ok(all > 20); assert.deepEqual([none, behind], [0, 0]); } });
test('3rd Avenue under the highway in Brooklyn, the terminal of the ferry on Staten Island: no crossing without a light', async () => { for (const p of [[-74.018586, 40.643714], [-74.075183, 40.642328]]) { const [all, none, behind] = await count(...p); assert.ok(all > 20); assert.deepEqual([none, behind], [0, 0]); } });
