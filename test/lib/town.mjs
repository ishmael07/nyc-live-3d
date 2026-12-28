// The walls and the ground of the real city in node, from the page's own code: streets, new houses, famous buildings, the way finder.
import { Worker as Thread } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import './hook.mjs';
const ctx = new Proxy(function () {}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 100 }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : typeof k === 'symbol' ? undefined : () => ctx), set: () => true });
globalThis.window = globalThis; globalThis.location ??= { href: 'http://x/', search: '' }; globalThis.addEventListener ??= () => {}; globalThis.dispatchEvent ??= () => {};
globalThis.document ??= { createElement: () => ({ setAttribute() {}, remove() {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, querySelector: () => null, getContext: () => ctx, width: 1, height: 1, style: {} }), fonts: { add() {} }, getElementById: () => null }; globalThis.FontFace ??= class { load() { return Promise.reject(new Error('no fonts')); } };
const threads = []; globalThis.Worker = class { constructor(url) { this.t = new Thread(new URL('./boot.mjs', import.meta.url), { workerData: String(url).split('?')[0] }); this.t.on('message', (data) => this.onmessage?.({ data })); this.t.on('error', (e) => this.onerror?.({ message: String(e) })); threads.push(this.t); } postMessage(m, t) { this.t.postMessage(m, t); } terminate() { this.t.terminate(); } };
export const close = () => Promise.all(threads.map((t) => t.terminate()));
const { createStreets } = await import('../../src/walk/streets.js'), { createSolids } = await import('../../src/walk/city/index.js'), { createIcons } = await import('../../src/walk/icons/index.js'), { createMapStore } = await import('../../src/walk/nav/map.js'), { CUT, initCut } = await import('../../src/walk/gfx/cut.js'), { Network } = await import('../../src/live/network.js'), { createDoors } = await import('../../src/walk/doors.js'), { createStructure } = await import('../../src/live/structure.js');
export const geo = await import('../../src/geo.js'); const { flight } = await import('../../src/walk/ground/pits.js'), { portalsOf, roomOf } = await import('../../src/walk/portals.js');
const J = (f) => JSON.parse(readFileSync(new URL(`../../public/data/${f}.json`, import.meta.url)));
export const places = J('places'), looks = J('stations'), net = new Network(J('subway')), doors = createDoors(looks, net), flights = looks.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, looks.ids[i], l, w])).filter((f) => f && net.stops[f.id]); export const gates = portalsOf(looks, net); createStructure({ data: J('structure'), net, env: { night: 0 } }); // the posts of the elevated lines
export function createTown({ quality = 'high', log = false } = {}) {
  const base = 'http://x/data/map/', low = quality === 'low', eye = { x: 0, y: 0, z: 2 }; initCut({ cell: low ? 2 : 1 }); const warn = console.warn; if (!log) console.warn = () => {};
  const streets = createStreets({ quality, base, pits: looks.entrances }), solids = createSolids({ quality, base, renderer: null, streets, lamps: null, env: null, portals: roomOf(gates) }), icons = createIcons({ quality, solids, streets }), store = createMapStore({ base, low }); streets.own = icons.own; streets.setRadius(150);
  const K = CUT.uCutK.value, P = CUT.uCutP.value, tick = (x, y) => { K.z = 1; P.set(x, y); eye.x = x; eye.y = y; streets.update(x, y); solids.update(x, y, eye, 0.1); icons.update(x, y, eye, 0.1); };
  /** Everything within 60 m of a place stands. */
  async function load(x, y, ms = 300000) { /* the limit is only there so that nobody waits for ever: a busy machine may take long */ const t = Date.now(); let n = 0; for (;;) { tick(x, y); if (streets.known(x, y, 60) && solids.known(x, y, 60) && icons.known(x, y, 60)) { if (++n > 25) return true; } else { n = 0; if (Date.now() - t > ms) return false; await new Promise((r) => setTimeout(r, 4)); } } }
  const collide = (q, r = 0.32) => { const a = streets.collide(q, r), b = solids.collide(q, r), c = icons.collide(q, r); return a || b || c; };
  return { streets, solids, icons, flights, store, load, tick, collide, warn };
}
/** Walks away from a place with the player's own steps, always on from the point farthest out, until it is `far` metres away: { ok, area }. A roadway on the way proves nothing, it can run through a building (the ramps round Grand Central). */
export function escape(town, x0, y0, far = 110, cell = 0.3) {
  const { streets: S, collide } = town, key = (x, y) => Math.round((x - x0) / cell) * 100003 + Math.round((y - y0) / cell), p = [x0, y0]; collide(p); const seen = new Set([key(...p)]), B = [[[p[0], p[1]]]], D = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
  for (let h = 0; h < 700000; h++) { while (B.length && !B.at(-1)?.length) B.pop(); if (!B.length) break; const [x, y] = B.at(-1).pop(); if (Math.hypot(x - x0, y - y0) > far) return { ok: true, area: seen.size * cell * cell, x, y }; if (!S.get(x, y)) continue; for (const [u, v] of D) { p[0] = x; p[1] = y; for (let n = 0; n < 2; n++) { p[0] += u * 0.17; p[1] += v * 0.17; collide(p); S.bank(p, 0.32); } const k = key(p[0], p[1]); if (seen.has(k)) continue; seen.add(k); const d = Math.hypot(p[0] - x0, p[1] - y0) | 0; while (B.length <= d) B.push([]); B[d].push([p[0], p[1]]); } }
  return { ok: false, area: seen.size * cell * cell };
}
