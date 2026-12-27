// Nobody meets his double: a whole crowd is dressed from the ten looks of the first minute, and no two of them wear the same face, hair and clothes; whoever was only tried on gives his clothes back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './fixtures/street.mjs';
let dice = 77; Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
const { createPeople } = await import('../src/walk/people/index.js'), THREE = await import('three'), W = await city(-73.9987, 40.7230);

test('Soho at one o\'clock: no doubles within 25 m, and friends do not walk in one step', async () => {
  const idle = () => {}, me = W.me, view = { weather: { temp: 12, rain: 0, snow: 0, cloud: 0 }, melt() {} }, cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 3000); cam.up.set(0, 0, 1);
  const P = createPeople({ streets: W.streets, me: Object.assign(me, { mode: 'idle', vx: 0, vy: 0, vz: 0 }), quality: 'high', view, traffic: W.traffic, prefs: { me: 0 }, env: W.env, tunnel: { group: { visible: false }, folk: [], stations: { simple: idle } }, vehicles: { setFolk: idle }, inside: { state: null, world: W.streets, gates: [] } }); P.stock.has = () => true; P.walkers.clock = 13;
  cam.position.set(me.x - 3, me.y, 1.9); cam.lookAt(me.x + 9, me.y, 1.5); cam.updateMatrixWorld(true); let now = 1.8e12, t = 100, pairs = 0, twins = 0, crew = 0, same = 0; const run = new Map(); let longest = 0;
  for (let i = 0; i < 7 * 30; i++) { now += 1000 / 30; t += 1 / 30; P.update({ dt: 1 / 30, now, t, player: me, env: W.env, weather: view.weather, camera: cam, eye: cam.position }, false); P.place(); if (i % 30 === 0) await new Promise((r) => setTimeout(r, 1)); if (i < 60) continue; const L = [...P.walkers.list, ...P.scenes.list];
    if (i % 30 === 0) for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (p.set == null || q.set == null || Math.hypot(p.x - q.x, p.y - q.y) > 25) continue; pairs++; if (p.set === q.set) twins++; }
    for (const p of P.walkers.list) if (p.lead && !p.lead.dead && p.speed > 0.6 && p.lead.speed > 0.6) { crew++; const e = Math.abs(((p.ph - p.lead.ph + 1.5) % 1) - 0.5); if (e < 0.04) same++; run.set(p, e < 0.04 ? (run.get(p) || 0) + 1 / 30 : 0); longest = Math.max(longest, run.get(p)); } }
  assert.ok(P.walkers.list.length > 90, `${P.walkers.list.length} people`); assert.ok(pairs > 1500, `${pairs} pairs`); assert.ok(twins <= pairs * 0.0002, `${twins} doubles in ${pairs} pairs`); assert.ok(crew > 100 && same < crew * 0.25, `${same} of ${crew} in one step`);
});
test('whoever is not taken gives his clothes back', async () => { let n = 0; const all = []; const { createWalkers } = await import('../src/walk/people/walkers.js'); const G = createWalkers({ streets: W.streets, me: W.me, traffic: W.traffic, env: W.env, make: () => { const p = { look: n % 3, base: 'f' + (n % 3), set: n++ % 9, r: 0.4, ph: 0, style: 'walk', move: 'walk', h: 1 }; all.push(p); return p; } }); let t = 1e9; for (let i = 0; i < 40; i++) G.update({ dt: 1 / 30, now: (t += 33), env: W.env, weather: {} }); assert.ok(G.list.length > 20 && all.length > G.list.length * 1.5); for (const p of all) if (!G.list.includes(p)) assert.ok(p.dead, 'tried on and kept'); });
