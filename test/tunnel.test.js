// The stretches of tunnel and platform that are built while somebody walks or rides, at stations where the number of platforms changes within the station; and what a hall holds on to.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 40 }) : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : () => 0), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { createElement: () => { const c = { width: 1, height: 1, getContext: () => ({ __proto__: ctx, canvas: c }), addEventListener() {} }; return c; } };
const { Network, Path } = await import('../src/live/network.js'), { createTunnel } = await import('../src/live/tunnel.js'), { detail, slotOf, SLOTS } = await import('../src/live/under.js');
const J = (n) => JSON.parse(fs.readFileSync(new URL(`../public/data/${n}`, import.meta.url))), sub = J('subway.json'), looks = J('stations.json'), plats = J('platforms.json'), net = new Network(sub); net.layouts = plats;
const env = { night: 0, golden: 0, sunDir: { x: 0.4, y: 0.6, z: 0.6 } }, tunnel = createTunnel(net, env, looks.look, looks.routes, plats, () => []);
const walk = (id, dir) => { const next = net.next[dir], far = (a, b) => net.edges.get(`${a}>${b}>${dir}`)?.len ?? 1e9, to = [...(next.get(id) || [])].sort((a, b) => far(id, a) - far(id, b))[0], from = [...next].filter(([, l]) => l.includes(id)).map((q) => q[0]).sort((a, b) => far(a, id) - far(b, id))[0], path = new Path(net, [from, id, to].filter(Boolean), dir); return [path, path.at[path.ids.indexOf(id)]]; };
const build = (path, dir, s) => { for (let k = 0; k < 10; k++) tunnel.show(path, dir, s, 90, 90); let n = 0; tunnel.group.traverse((m) => { const p = m.geometry?.attributes.position; if (p) n += p.count; }); return n; };

for (const low of [true, false]) test(`stations whose number of platforms changes on the way are built whole, ${low ? 'low' : 'high'} setting`, () => {
  detail.low = low; for (const id of ['232', '724', 'R25', '229', 'D26']) for (const dir of ['N', 'S']) { const [path, s] = walk(id, dir); assert.ok(build(path, dir, s) > 1000, `${id} ${dir}`); }
  const p = net.patterns.find((q) => q[1] === 'N' && q[3][0] === 'D26' && q[3].at(-1) === 'S01'), path = new Path(net, p[3], 'N'); assert.ok(build(path, 'N', path.at[0]) > 1000, 'the shuttle at Prospect Park');
});
test('a hall knows when its light has gone to another place, and gives the picture of its signs back', () => {
  const opt = { downs: [], ways: [], day: 1, rise: false, routes: ['2'] }, h = tunnel.stations.buildHall('232', opt); assert.equal(h.relit(), true);
  for (let k = 0; k < SLOTS; k++) slotOf(`other${k}`, { lo: -6, hi: 6, bed: -0.2, floor: 1.06, top: 4.7, pl: [], white: 0.5, dark: 0.1, ground: 0.2, wall: 0.5, track: 0.1 }, [2, 999, 999, 999], 4.2);
  assert.equal(h.relit(), false); const again = tunnel.stations.buildHall('232', opt); assert.equal(again.relit(), true);
  const maps = new Set(); for (const m of again.meshes.meshes([0, 0, 0])) { const t = m.material.uniforms?.map?.value; if (t?.image?.width === 2048) maps.add(t); } let gone = 0; for (const t of maps) t.addEventListener('dispose', () => gone++); assert.ok(maps.size >= 1); again.free(); assert.ok(gone >= 1);
});
