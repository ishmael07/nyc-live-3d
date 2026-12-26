// A live bus at its last stop. Its next report puts it on the way back, up to a hundred metres off, behind it or across the street: it must not glide there backwards before our eyes.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import './lib/hook.mjs';
import { toLngLat } from '../src/geo.js'; import { Buses } from '../src/live/buses.js';
test('at the end of its route a bus waits, and starts anew when nobody looks', async () => {
  const old = globalThis.fetch; globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(new URL(`../public/data/bus/${String(u).replace(/^.*data\/bus\//, '').split('?')[0]}`, import.meta.url))) });
  try {
    let ends = 0; const worst = [], dt = 0.1;
    for (const route of ['M15', 'M7', 'M104', 'B41', 'B44', 'Q58', 'BX12', 'BX1', 'M101', 'B63']) {
      const B = new Buses({ routes: {}, order: [] }, '/'), e = B.loadShape(route); await e.ready; let pair = null; for (const s of e.list) for (const q of e.list) { if (s === q || pair) continue; const m = s.len.at(-1), a = B.at(s, m - 4, [0, 0]), a1 = B.at(s, m, [0, 0]), b = B.at(q, 15, [0, 0]), b1 = B.at(q, 19, [0, 0]), D = Math.hypot(a[0] - b[0], a[1] - b[1]), c = Math.cos(Math.atan2(a1[1] - a[1], a1[0] - a[0]) - Math.atan2(b1[1] - b[1], b1[0] - b[0])); if (D > 12 && D < 130 && c < 0.2) pair = [s, q]; } if (!pair) continue; ends++;
      let now = 1000, b = null; const tell = (s, d) => { const p = B.at(s, d, [0, 0]), q = B.at(s, d + 3, [0, 0]), c = toLngLat(...p); B.apply([{ id: 'x', lat: c[1], lng: c[0], ts: now, bearing: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, trip: { routeId: route } }], now, now); b = B.map.get('x'); };
      const [s, q] = pair, m = s.len.at(-1); tell(s, m - 90); for (let i = 0; i < 300; i++, now += dt) { if (i === 100) tell(s, m - 40); if (i === 200) tell(s, m - 4); B.step(b, now, dt, true); }
      for (let i = 0; i < 300 && !(m - b.sd < 25); i++, now += dt) B.step(b, now, dt, true); tell(q, 15); let back = 0, side = 0;
      for (let i = 0; i < 900; i++, now += dt) { if (i && i % 300 === 0) tell(q, 15 + i / 100); const o = [b.x, b.y, b.h]; B.step(b, now, dt, true); const dx = b.x - o[0], dy = b.y - o[1], f = dx * Math.cos(o[2]) + dy * Math.sin(o[2]); back += Math.max(0, -f); side += Math.max(0, Math.abs(-dx * Math.sin(o[2]) + dy * Math.cos(o[2])) - Math.max(0, f)); /* more sideways than forwards */ }
      worst.push([route, +back.toFixed(1), +side.toFixed(1), b, q, B, now]);
    }
    console.log(worst.map((w) => w.slice(0, 3).join(' ')).join(', ')); assert.ok(ends >= 3, `only ${ends} ends of routes looked at`);
    for (const [route, back, side] of worst) { assert.ok(back < 1.5, `${route}: ${back} m backwards before our eyes`); assert.ok(side < 4, `${route}: ${side} m sideways`); }
    for (let [route, , , b, q, B, now] of worst) {
      b.eyed = 0; B.step(b, now, dt, true); now += dt; B.step(b, now, dt, true); const p = B.at(b.ss, b.sd, [0, 0]); assert.equal(b.ss, q, `${route}: on the way back`); assert.ok(Math.hypot(b.x - p[0], b.y - p[1]) < 14, `${route}: at its new place at once`); assert.equal(b.rest, 0);
    }
  } finally { globalThis.fetch = old; }
});
