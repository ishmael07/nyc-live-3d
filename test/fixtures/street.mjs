// The real streets of the map with the people and the cars on them, without a browser: tiles come from public/data, the worker runs in this thread, canvases draw nothing.
import { clock } from '../lib/steady.mjs'; // first of all: no part of the page may see another clock
import { registerHooks } from 'node:module';
import { readFileSync, openSync, readSync, fstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({
  resolve: (s, c, next) => (s.endsWith('?worker') ? { url: 'data:text/javascript,export default class{postMessage(){}}', shortCircuit: true } : next(s, c)),
  load: (u, c, next) => (u.endsWith('.json') ? { format: 'module', source: 'export default ' + readFileSync(fileURLToPath(u), 'utf8'), shortCircuit: true } : next(u, c)),
});
const root = new URL('../../', import.meta.url), grad = () => ({ addColorStop() {} }), pixels = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
const context = () => new Proxy({ measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad, createConicGradient: grad, getImageData: (x, y, w, h) => pixels(w, h), createImageData: pixels }, { get: (t, k) => (k in t ? t[k] : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: context, style: {}, addEventListener() {} }), addEventListener() {} }; globalThis.window ||= globalThis; globalThis.addEventListener ||= () => {};
const files = {}; globalThis.fetch = async (u, o) => { const f = fileURLToPath(String(u).split('?')[0]); files[f] ??= openSync(f); const m = /bytes=(\d+)-(\d+)/.exec(o.headers.range), total = fstatSync(files[f]).size, a = +m[1], b = Math.min(+m[2], total - 1), buf = Buffer.alloc(b - a + 1); readSync(files[f], buf, 0, buf.length, a); return new Response(buf, { status: 206, headers: { 'content-range': `bytes ${a}-${b}/${total}` } }); };
let handler = null, loaded = null; const asked = new Map(); globalThis.self = { set onmessage(f) { handler = f; }, get onmessage() { return handler; }, postMessage(d) { const w = asked.get(d.id); if (w) { asked.delete(d.id); queueMicrotask(() => w.onmessage?.({ data: d })); } } };
globalThis.Worker = class { postMessage(m) { loaded ||= import('../../src/walk/streets.worker.js'); loaded.then(() => { if (m.id != null) asked.set(m.id, this); handler({ data: m.base ? { base: m.base, pits: m.pits, hills: m.hills } : m }); }); } terminate() {} };

if (process.env.HILLS) await import('../lib/onhills.mjs'); // on the real hills
const looks = JSON.parse(readFileSync(new URL('public/data/stations.json', root))), { flight } = await import('../../src/walk/ground/pits.js');
/** The stairs down to the subway, all of them. */
export const flights = looks.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, looks.ids[i], l, w])).filter(Boolean);
const THREE = await import('three'), { toLocal } = await import('../../src/geo.js'), { createStreets } = await import('../../src/walk/streets.js'), { createTraffic } = await import('../../src/walk/traffic.js'), { createWalkers } = await import('../../src/walk/people/walkers.js'), { createScenes } = await import('../../src/walk/people/scenes.js'), { createCrowd } = await import('../../src/walk/people/crowd.js'), { heat } = await import('../../src/walk/people/places.js');
/** A piece of the city around a point, ready to walk. step() lets a sixtieth of a second pass. */
export async function city(lng, lat, { quality = 'high', yaw = 0, buses = () => [] } = {}) {
  const [x, y] = toLocal(lng, lat), low = quality === 'low', streets = createStreets({ quality, base: new URL('public/data/map/', root).href, pits: looks.entrances }), me = { x, y, z: 0.15, heading: yaw, yaw, pitch: 0, speed: 0, first: false }, env = { night: 0, wet: 0 }, cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 3000); cam.up.set(0, 0, 1);
  const traffic = createTraffic({ streets, quality, buses }), rnd = Math.random, make = () => ({ look: 0, set: 0, h: 1, wide: 1, ph: rnd(), move: 'stand', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, r: rnd(), female: rnd() < 0.5, style: rnd() < 0.16 ? 'text' : 'walk' });
  const walkers = createWalkers({ streets, flights, me, make, traffic, low, env }), scenes = createScenes({ streets, me, make, low, hours: walkers.hours, env, ground: walkers.ground, heat }), crowd = createCrowd({ streets, me, walkers, low }); traffic.walkers = walkers.crossing;
  for (let k = 0, calm = 0; calm < 20; k++) { clock.ms += 16; streets.update(me.x, me.y); await new Promise((r) => setTimeout(r, 0)); calm = streets.loading === 0 && streets.near >= 9 ? calm + 1 : 0; if (k > 60000) throw new Error(`the streets do not come: ${streets.loading} on their way`); } // until everything stands and nothing more follows, however long this machine takes
  let now = 1.8e12;
  const W = { /** Lets everything come that was asked for, however long this machine takes: the same number of pictures lies between question and answer on a busy one. */ async rest(more = () => 0) { do await new Promise((r) => setTimeout(r, 0)); while (asked.size || more()); }, streets, me, env, traffic, walkers, scenes, crowd, get now() { return now; }, set now(t) { clock.ms += Math.max(0, t - now); now = t; } /* the clock of the page goes along, and never back */, clock(h) { walkers.clock = traffic.clock = h; }, step(dt = 1 / 60) { W.now += dt * 1000; cam.position.set(me.x, me.y, 1.7); cam.lookAt(me.x + Math.cos(me.yaw), me.y + Math.sin(me.yaw), 1.7); cam.updateMatrixWorld(true); const ctx = { dt, now: W.now, t: W.now / 1000, player: me, camera: cam, eye: cam.position, env, weather: env }; scenes.update(ctx); walkers.still = scenes.list; walkers.update(ctx); for (const p of walkers.list) p.gone = p.leave ? Math.min(1, p.gone + dt * 6) : Math.max(0, p.gone - dt * 6); /* the drawing does this in the page */ crowd.update(dt); traffic.update(ctx); }, run(s, each) { for (let i = 0; i < s * 60; i++) { W.step(); each?.(i); } } }; return W;
}
