// Where the map draws the two directions of one roadway as two streets with only paint between them, each keeps to its own half: nobody drives head-on into the others.
import test from 'node:test';
import assert from 'node:assert/strict';
import './lib/hook.mjs';
const { openTiles } = await import('../src/city/source.js'), { toLocal } = await import('../src/geo.js'), T = await import('../src/walk/tile.js'), B = await import('../src/walk/build.js'), S = await import('../src/walk/survey.js'), F = await import('../src/walk/facts.js');
const file = Object.fromEntries(['basemap', 'streets', 'facts'].map((k) => [k, openTiles(`http://x/data/map/${k}.pmtiles`)])), get = async (k, x, y) => { const d = await file[k].getZxy(15, x, y); return d && new Uint8Array(d.data); };
async function square(lng, lat) { const [tx, ty] = T.tileAt(...toLocal(lng, lat)), t = T.decodeTile(await get('basemap', tx, ty), tx, ty), f = await get('facts', tx, ty); if (f) t.facts = F.readFacts(f); return B.tileField(t, S.readSurvey(await get('streets', tx, ty))).net.edges; }
/** Metres of lane of the streets of this name, and how many of them lie on a lane that comes the other way. */
function headOn(edges, name) {
  const q = [0, 0, 0], P = []; for (const e of edges) if (e.name === name && e.rank < 5 && e.len > 25) for (const l of B.lanesOf(e).lanes) for (let s = 8; s < e.len - 8; s += 2) { B.along(e, s, q); P.push([q[0] - Math.sin(q[2]) * l.o, q[1] + Math.cos(q[2]) * l.o, q[2] + (l.dir < 0 ? Math.PI : 0), e]); }
  let bad = 0; for (const a of P) if (P.some((b) => b[3] !== a[3] && Math.cos(a[2] - b[2]) < -0.9 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.6 && Math.abs((a[0] - b[0]) * Math.sin(a[2]) - (a[1] - b[1]) * Math.cos(a[2])) < 1.9)) bad++; return [P.length * 2, bad * 2];
}
for (const [name, lng, lat] of [['Centre Street', -74.0035, 40.7135], ['Flatbush Avenue', -73.975, 40.68079], ['Emmons Avenue', -73.94952, 40.58359], ['Northern Boulevard', -73.74712, 40.76442]]) test(`${name}: each direction on its own half`, async () => {
  const E = await square(lng, lat), [all, bad] = headOn(E, name); assert.ok(all > 150, `${all} m of lanes`); assert.ok(bad < all * 0.02, `${bad} of ${all} m of lane lie on a lane that comes the other way`);
  const two = E.filter((e) => e.name === name && e.twin && e.len > 40); assert.ok(two.length > 1); for (const e of two) { const L = B.lanesOf(e); assert.equal(L.parkL, undefined, 'nobody parks in the middle of the road'); for (const l of L.lanes) assert.ok(l.w > 2.5 && Math.abs(l.o) < e.w / 2, `a lane of ${l.w} m`); }
});
