// A live bus round the sharpest corners of real routes, and when its report puts it on another way: it comes round as it rolls, it does not spin.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import './lib/hook.mjs';
import { toLngLat } from '../src/geo.js'; import { Buses } from '../src/live/buses.js';
test('a bus never turns on the spot and hardly ever rolls backwards', async () => {
  const old = globalThis.fetch; globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(new URL(`../public/data/bus/${String(u).replace(/^.*data\/bus\//, '').split('?')[0]}`, import.meta.url))) });
  try {
    let most = 0, back = 0, fast = 0, steps = 0; const dt = 0.05;
    for (const [route, k, from] of [['Q50', 0, 430], ['Q26', 1, 4540], ['BX40', 0, 5], ['Q58', 0, 300]]) {
      const B = new Buses({ routes: {}, order: [] }, '/'), e = B.loadShape(route); await e.ready; const s = e.list[k]; let now = 1000, o = null, b = null; const tell = (d) => { const p = B.at(s, d, [0, 0]), q = B.at(s, d + 3, [0, 0]), c = toLngLat(...p); B.apply([{ id: 'x', lat: c[1], lng: c[0], ts: now, bearing: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, trip: { routeId: route } }], now, now); b = B.map.get('x'); };
      for (let i = 0; i < 1200; i++, now += dt) { if (i % 200 === 0) tell(from + i * dt * 6); B.step(b, now, dt, true); if (o && i > 40) { const dx = b.x - o[0], dy = b.y - o[1]; most = Math.max(most, Math.abs(Math.atan2(Math.sin(b.h - o[2]), Math.cos(b.h - o[2])))); steps++; if (dx * Math.cos(o[2]) + dy * Math.sin(o[2]) < -0.05) back++; fast = Math.max(fast, Math.hypot(dx, dy) / dt); } o = [b.x, b.y, b.h]; }
    }
    console.log({ most: +most.toFixed(3), back, fast: +fast.toFixed(1), steps }); assert.ok(most < 0.17, `${most.toFixed(2)} radians in a twentieth of a second`); assert.ok(back < steps / 100, `${back} steps backwards`); assert.ok(fast < 20);
  } finally { globalThis.fetch = old; }
});
