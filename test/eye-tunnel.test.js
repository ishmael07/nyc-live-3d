// The camera of somebody on foot in a road tunnel: it never stands in the tiled wall or over the ceiling, and it does not jump when the wall comes near.
import './lib/hook.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parse, whole, createNet, link, TUBE } from '../src/walk/levels/net.js';
import { central } from '../src/walk/levels/central.js';
import { decks } from '../src/city/spans.js';
import { createEye } from '../src/walk/eye.js';

const read = async (f) => { const b = fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)); return b[0] === 31 ? gunzipSync(b) : b; };
test('walking through a tunnel and looking around, the lens stays in the room and glides', async (t) => {
  const E = whole(await parse(await read('walk/levels.bin')), decks(), central()); await link(E); const net = await createNet(E), { abs, cos, sin, hypot, atan2, max } = Math; let n = 0, out = 0, high = 0, jump = 0, where = '';
  for (const e of E.filter((q) => !q.ghost && !q.bridge && q.w > 5 && q.len > 60 && q.f.filter((f) => (f & 7) === TUBE).length > q.f.length * 0.8 && Math.min(...q.z) < -4).filter((q, i) => i % 9 === 0).slice(0, 24)) {
    const eye = createEye(); let last = null; const total = Math.min(40, e.len - 20);
    for (let i = 0; i < 1500; i++) { const s = 10 + (total * i) / 1500; let k = 0; while (k < e.f.length - 1 && e.s[k + 1] < s) k++; const l = e.s[k + 1] - e.s[k] || 1, u = (s - e.s[k]) / l, ux = (e.x[k + 1] - e.x[k]) / l, uy = (e.y[k + 1] - e.y[k]) / l, o = e.w / 2 - 0.5, x = e.x[k] + (e.x[k + 1] - e.x[k]) * u - uy * o, y = e.y[k] + (e.y[k + 1] - e.y[k]) * u + ux * o, z = e.z[k] + (e.z[k + 1] - e.z[k]) * u; if (!net.at(x, y, z)) continue;
      const world = { height: (a, b) => net.at(a, b, z)?.z ?? z, clear: (a, b, c, d) => net.clear(a, b, c, d, z), top: net.ceil(x, y, z) }, c = eye.update(1 / 60, world, { x, y, z, h: 1.55, lagX: 0, lagY: 0, yaw: atan2(uy, ux) + i * 0.012, pitch: -0.15, D: 4.15 });
      if (i > 20) { n++; const r = net.clear(x, y, c.x, c.y, z); if (r < 1) out++; if (c.z > world.top - 0.05) high++; if (last && hypot(x - last[3], y - last[4]) < 0.045 /* not where the line walked along has a corner */) { const d = hypot(c.x - last[0], c.y - last[1], c.z - last[2]) - hypot(x - last[3], y - last[4], z - last[5]); if (d > jump) { jump = d; where = `${e.name || e.ref} ${e.i} frame ${i}`; } } } last = [c.x, c.y, c.z, x, y, z]; }
  }
  t.diagnostic(`${n} frames, in the wall ${out}, over the ceiling ${high}, largest step ${jump.toFixed(2)} m (${where})`); assert.ok(n > 5000); assert.ok(out < n * 0.005, `in the wall in ${((out / n) * 100).toFixed(1)} %`); assert.equal(high, 0); assert.ok(jump < 0.16, `the picture jumps by ${jump.toFixed(2)} m: ${where}`);
});
