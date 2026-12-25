// A little stage for the rooms: a real block of houses, a player with real legs, no screen. Used by play-rooms.test.js.
import * as THREE from 'three';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { build } from '../src/walk/play/rooms/build.js';
import { createPlayer } from '../src/walk/player.js';
import { createCast } from '../src/walk/play/cast.js';
import { createStore } from '../src/walk/play/store.js';

registerHooks({ load(url, ctx, next) { return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx); } }); // Vite reads these by itself, node does not
const events = () => { const L = new Map(); return { on(n, f) { const l = L.get(n) || L.set(n, new Set()).get(n); l.add(f); return () => l.delete(f); }, emit(n, d) { for (const f of L.get(n) || []) f(d); } }; }; // as in play/index.js, which cannot be loaded without a page
const any = () => new Proxy(function () {}, { get: (t, k) => (k === 'width' ? 40 : k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), set: () => true });
const el = () => ({ style: {}, width: 1, height: 1, getContext: () => any(), remove() {}, append() {}, classList: { add() {}, remove() {} } });
export function stage({ chunks, low = false } = {}) {
  globalThis.document ||= { createElement: el, body: el(), querySelector: () => null };
  const was = globalThis.Worker;
  globalThis.Worker = class { postMessage(m) { setTimeout(() => { let r = null, error = ''; try { r = build(m.o); } catch (e) { error = String(e.stack || e); } this.onmessage?.({ data: { id: m.id, r, error } }); }); } terminate() {} };
  const cam = new THREE.PerspectiveCamera(60, 1.7, 0.1, 5000); cam.up.set(0, 0, 1);
  const me = createPlayer({ cam }), E = events(), log = [], said = [], asked = [], answers = [];
  const flat = { height: () => 0.15, collide: () => false, clear: () => 1, things: () => ({ posts: [], boxes: [], hang: [] }), room: 0, top: null };
  const walk = { active: true, inside: false, outside: [], solids: { chunks }, view: { scene: new THREE.Group(), cam, weather: { wet: 0 }, air: { visible: true }, boost: 1, parts: {} }, ins: { world: flat }, place: {} };
  const app = { dip: (f) => f(), lightMode: () => 'auto' };
  const ui = { busy: false, dollars: (c) => `$${c / 100}`, note: (t) => said.push(t), say: (w, t) => said.push(t), card: (t) => said.push(t), ask: async (o) => { asked.push(o); const a = answers.shift(); return a === undefined ? null : a; }, shop: async (o) => { const L = typeof o.items === 'function' ? o.items() : o.items; asked.push(o); if (L.length) o.buy(L[0]); } };
  const play = { app, walk, me, low, store: createStore({ emit: E.emit, box: { getItem: () => null, setItem() {} } }), marks: new Map(), on: E.on, emit: (n, d) => { log.push(n); E.emit(n, d); }, ui, world: null, vehicle: null, busy: false, tied: false, sound() {}, mark(k, v) { if (v) play.marks.set(k, v); else play.marks.delete(k); } };
  play.cast = createCast({ people: { others: [], make: () => ({ look: 0, r: Math.random() }) }, streets: { collide() {}, height: () => 0.15 }, me, ui: { say: (w, t) => said.push(t) } });
  const inp = { x: 0, y: 0, dx: 0, dy: 0, run: false }; let n = 0;
  const S = { play, me, walk, log, said, asked, answers, inp, rooms: null, flat,
    /** One picture of the game: feet, camera, rooms, people. */
    async step(dt = 1 / 30, ix = 0, iy = 0) { inp.x = ix; inp.y = iy; const R = S.rooms, w = () => play.world || flat; if (!R.move(inp, dt, false)) me.walk(inp, dt, w(), false); if (!R.camera(dt)) me.camera(dt, w(), 1.7, 0); walk.view.boost = 1; R.update(dt, false); R.prepare(); play.cast.update(dt); if (++n % 6 === 0) await new Promise((r) => setTimeout(r)); },
    async run(sec, ix = 0, iy = 0, each = null) { for (let t = 0; t < sec; t += 1 / 30) { await S.step(1 / 30, ix, iy); if (each?.() === true) return true; } return false; },
    async until(ok, sec = 20) { for (let t = 0; t < sec; t += 1 / 30) { await S.step(); if (ok()) return true; await new Promise((r) => setTimeout(r, 1)); } return false; },
    end() { S.rooms.reset(); globalThis.Worker = was; } };
  return S;
}
