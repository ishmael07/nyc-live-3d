// Plays recorded hands through the whole way from the key or the mouse to the lens: input events -> controls.js -> the step of the picture -> player.js -> eye.js, as src/walk/index.js does it, on screens of any speed.
import './hook.mjs';
import * as THREE from 'three';
const { hypot, abs, min, max, cos, sin, PI } = Math;
export const FREE = { height: () => 0, collide: () => {}, clear: () => 1, things: () => ({ posts: [], boxes: [], hang: [] }) };
/** A page with nothing but events. */
function page() { const on = {}, add = (k, f) => (on[k] ||= []).push(f), el = () => ({ hidden: false, className: '', innerHTML: '', append() {}, addEventListener: add, style: {}, classList: { toggle() {}, add() {}, remove() {} }, firstChild: { style: {} }, setPointerCapture() {}, focus() {} }); return { on, el, all: { matchMedia: () => ({ matches: false }), addEventListener: add, innerWidth: 1280, innerHeight: 720, document: { createElement: el, pointerLockElement: null, body: {} } } }; }
/** src: folder of the source (another copy can be measured with the same hands). */
export async function studio(src = new URL('../../src/', import.meta.url).href) {
  const P = page(), was = {}; for (const [k, v] of Object.entries(P.all)) { was[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); }
  const { createControls } = await import(`${src}walk/controls.js`), { createPlayer } = await import(`${src}walk/player.js`), { settings } = await import(`${src}settings.js`), step = await import(`${src}walk/steady.js`).catch(() => null);
  return { settings, close() { for (const [k, d] of Object.entries(was)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; },
    /** ticks: the times at which the screen asks for a picture (ms). hands: [ms, kind, data] in order. world, or world(t). start: { x, y, h }. mouse: is the pointer the game's? → one row for each picture */
    film({ ticks, hands = [], world = FREE, start = {}, mouse = true, aspect = 16 / 9, each = null, set = null }) {
      const on = P.on; for (const k in on) delete on[k]; const root = P.el(), ctl = createControls(root); P.all.document.pointerLockElement = mouse ? root : null; ctl.set(true); const cam = new THREE.PerspectiveCamera(), me = createPlayer({ cam }), inp = {}, st = step?.createStep(), rows = []; cam.up.set(0, 0, 1); me.place(start.x || 0, start.y || 0, start.z || 0, start.h || 0); set?.(me, ctl);
      const fire = (k, e) => { for (const f of on[k] || []) f({ timeStamp: e.t, target: root, preventDefault() {}, stopImmediatePropagation() {}, ...e }); }; let i = 0, last = null, time = 0, prev = null; const d = new THREE.Vector3();
      for (const t of ticks) {
        const bunch = []; for (; i < hands.length && hands[i][0] <= t; i++) { const [at, k, e] = hands[i]; if (k !== 'move') { flush(); fire(k, { t: at, ...e }); } else bunch.push({ timeStamp: at, ...e }); } flush();
        function flush() { if (!bunch.length) return; const l = bunch.at(-1), all = bunch.splice(0); fire('pointermove', { pointerId: 1, pointerType: mouse ? 'mouse' : 'touch', ...l, t: l.timeStamp, movementX: all.reduce((a, b) => a + (b.movementX || 0), 0), movementY: all.reduce((a, b) => a + (b.movementY || 0), 0), getCoalescedEvents: () => all }); } // as the browser does: one event a picture, the others in its pocket
        const dt = st ? st.next(t) : last == null ? 0.016 : max(0.001, min(0.1, (t - last) / 1000)); last = t; time += dt; ctl.read(inp, dt); me.look(inp); const w = typeof world === 'function' ? world(t / 1000) : world; me.walk(inp, dt, w, ctl.take('jump')); me.camera(dt, w, aspect, time); cam.getWorldDirection(d);
        const r = { t, dt, x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, speed: me.speed, v: hypot(me.vx, me.vy), heading: me.heading, ex: cam.position.x, ey: cam.position.y, ez: cam.position.z, dir: Math.atan2(d.y, d.x), up: Math.asin(d.z), fov: cam.fov }; rows.push(r); each?.(r, me, cam, dt); prev = r;
      }
      return rows;
    } };
}
/** Times of the pictures of n seconds. how: a rate, or a function (number of the picture) -> ms to the next. */
export const screen = (secs, how) => { const out = [0], f = typeof how === 'function' ? how : () => 1000 / how; for (let t = 0, k = 0; (t += f(k++)) < secs * 1000; ) out.push(t); return out; };
export const wrap = (a) => Math.atan2(sin(a), cos(a)), quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[min(s.length - 1, Math.floor(q * s.length))]; };
/** A mouse at hz events a second that moves with speed(t) (dots a second), from -> to in seconds. */
export function mouse(from, to, speed, hz = 500) { const out = []; let rest = 0; for (let t = from; t < to; t += 1 / hz) { rest += speed(t) / hz; const n = Math.trunc(rest); rest -= n; if (n) out.push([t * 1000, 'move', { movementX: n, movementY: 0 }]); } return out; }
export const key = (t, code, down = true) => [t * 1000, down ? 'keydown' : 'keyup', { code }];
export { PI, abs, hypot, max, min };
