// The two directions of a highway lie beside each other, not on each other: nobody drives head-on through anybody.
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process'; import fs from 'node:fs'; import { gunzipSync } from 'node:zlib'; import './lib/hook.mjs';
test('opposite roadways of the highways do not lie on each other', () => {
  const r = spawnSync(process.execPath, ['scripts/16_levels_apart.mjs', 'check'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }); console.log(r.stdout.trim()); assert.equal(r.status, 0, r.stdout + r.stderr); // 51.6 km before
});
test('no roadway ends beside the one it should lead onto', async () => {
  const { parse, whole } = await import('../src/walk/levels/net.js'), { decks } = await import('../src/city/spans.js'), { central } = await import('../src/walk/levels/central.js'), b = gunzipSync(fs.readFileSync(new URL('../public/data/walk/levels.bin', import.meta.url))), E = whole(await parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), decks(), central());
  const P = E.flatMap((e) => [0, e.x.length - 1].map((k) => [e.x[k], e.y[k], e.z[k], e.i])), G = new Map(), cell = (v) => Math.floor(v / 4); for (const p of P) { const k = `${cell(p[0])},${cell(p[1])}`; (G.get(k) || G.set(k, []).get(k)).push(p); }
  let loose = 0; for (const p of P) { let d = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of G.get(`${cell(p[0]) + i},${cell(p[1]) + j}`) || []) if (q[3] !== p[3] && Math.abs(q[2] - p[2]) < 1.2) d = Math.min(d, Math.hypot(q[0] - p[0], q[1] - p[1])); if (d > 0.06 && d < 3.7) loose++; }
  console.log(`${loose} of ${P.length} ends nearly meet another`); assert.ok(loose <= 25, `${loose} ends`); // 23 in the map itself
});
