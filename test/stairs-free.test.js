// Nothing the street sets up by itself (food carts, stands, fir trees, boards, bags) stands in the stairs down to the subway or before their way in.
import { city, flights } from './fixtures/street.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { flight, local, sides, world } from '../src/walk/ground/pits.js';
const THREE = await import('three'), { unpack } = await import('../src/walk/assets/format.js'), { geometryOf } = await import('../src/walk/assets/index.js'), { createProps } = await import('../src/walk/props.js'), { createGaze } = await import('../src/walk/kit.js');
const m = unpack(fs.readFileSync(new URL('../public/data/walk/things/things.low.mdl', import.meta.url))), model = { info: m.info, lods: m.lods.map(geometryOf) };
test('whoever goes down the stairs meets no cart, no stand and no bags', async () => {
  const bad = []; let seen = 0; for (const [lng, lat] of (process.env.AT ? [process.env.AT.split(',').map(Number)] : [[-73.9928, 40.7427], [-73.9905, 40.7347], [-73.9876, 40.7553]])) {
    const C = await city(lng, lat, { quality: 'low' }), tex = () => new THREE.Texture(), n = C.streets.on.add.length; C.streets.on.drop ||= []; const props = createProps({ streets: C.streets, lamps: { add() {}, drop() {}, update() {} }, quality: 'low', load: () => Promise.resolve([model, { a: tex(), n: tex(), g: tex() }]) });
    props.at?.(13); for (const c of [...C.streets.chunks.values()]) if (c.props) for (const f of C.streets.on.add.slice(n)) f(c); const ctx = { dt: 0.3, now: 0, t: 0, player: C.me, gaze: createGaze(), env: { night: 0, skyColor: new THREE.Color(1, 1, 1), sunIntensity: 3 } }; for (let k = 0; k < 400; k++) { props.update(ctx); await new Promise((r) => setTimeout(r, 0)); }
    for (const f of flights) { if (Math.hypot(f.x - C.me.x, f.y - C.me.y) > 130) continue; seen++; let worst = null; for (const c of C.streets.chunks.values()) { if (!c.posts) continue; for (let k = 0; k < c.posts.length; k += 3) { const r = c.posts[k + 2]; if (!(r > 0) || Math.hypot(c.posts[k] - f.x, c.posts[k + 1] - f.y) > 9) continue; let d = 9; for (let u = -f.L / 2 - 0.9; u < f.end; u += 0.2) { const [x, y] = world(f, u, 0); d = Math.min(d, Math.hypot(x - c.posts[k], y - c.posts[k + 1]) - r); } if (d < 0.3 && (!worst || d < worst[0])) worst = [d, r]; } } if (worst) bad.push(`${f.id} at ${f.x.toFixed(0)}, ${f.y.toFixed(0)}: ${worst[0].toFixed(2)} m from the middle of the stairs stands something ${(worst[1] * 2).toFixed(1)} m wide`); }
  } if (process.env.SHOW) console.log(seen, bad); assert.ok(seen > 12, `${seen} flights`); assert.deepEqual(bad, []);
});
test('no stairs begin right behind the back of the next ones: one gets to every way in', () => {
  const D = JSON.parse(fs.readFileSync(new URL('../public/data/stations.json', import.meta.url))), F = D.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, D.ids[i], l, w])).filter(Boolean), shut = [], { hypot, abs, max, min } = Math; let seen = 0;
  const push = (L, q, r) => { for (let n = 0; n < 4; n++) for (let k = 0; k < L.length; k += 4) { const dx = L[k + 2] - L[k], dy = L[k + 3] - L[k + 1], t = max(0, min(1, ((q[0] - L[k]) * dx + (q[1] - L[k + 1]) * dy) / (dx * dx + dy * dy))), a = q[0] - L[k] - dx * t, b = q[1] - L[k + 1] - dy * t, d = hypot(a, b); if (d < r && d > 1e-6) { q[0] += (a / d) * (r - d); q[1] += (b / d) * (r - d); } } };
  for (const f of F) { const O = F.filter((g) => g !== f && hypot(g.x - f.x, g.y - f.y) < 12); if (!O.length) continue; seen++; const L = [f, ...O].flatMap((g) => [...sides(g)]); let ways = 0;
    for (const v of [0, 0.3, -0.3]) for (const a of [-2.2, 0, 2.2]) { const s = world(f, -f.L / 2 - 2.2, a), t = world(f, -f.L / 2 + 1, 0); if (O.some((g) => { const l = local(g, ...s, [0, 0]); return abs(l[0]) < g.L / 2 && abs(l[1]) < g.W / 2; })) continue; for (const to of [world(f, -f.L / 2 - 0.55, v), t]) for (let i = 0; i < 120; i++) { const d = hypot(to[0] - s[0], to[1] - s[1]); if (d < 0.12) break; s[0] += ((to[0] - s[0]) / d) * 0.05; s[1] += ((to[1] - s[1]) / d) * 0.05; push(L, s, 0.32); } if (hypot(t[0] - s[0], t[1] - s[1]) < 0.3) ways++; }
    if (!ways) shut.push(`${f.id} at ${f.x}, ${f.y}`); }
  assert.ok(seen > 150, `${seen} with others near`); assert.deepEqual(shut, []);
});
