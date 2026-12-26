// Shops, lobbies, roofs and your own flat: walking into buildings. The city's own front stays; for the one house one stands before, its painted window makes place for a real room behind the same glass.
// Only one room exists at a time. A worker furnishes it (rooms/build.js) when an open door is a few steps away; it goes when one has walked on.
import * as THREE from 'three';
import { createWork } from '../work.js';
import { W } from '../shade.js';
import { RM } from './rooms/light.js';
import { nearest, planOf, into, out, hoursOf, KERB } from './rooms/doors.js';
import { push, clearTo } from './rooms/path.js';
import { createCrew } from './rooms/crew.js';
import { createPlaces } from './rooms/places.js';
import * as S from './rooms/stock.js';
const { hypot, min, max, abs, cos, sin, atan2, PI } = Math, lerp = (a, b, k) => a + (b - a) * k, lin = (v) => { const x = v / 255; return x * x; }, rgb = (c) => [lin(c >> 16), lin((c >> 8) & 255), lin(c & 255)], clock = (h) => { const m = Math.round((h % 1) * 60), a = Math.floor(((h % 24) + 24) % 24); return `${a % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${a < 12 ? 'am' : 'pm'}`; };
export const REACH = 2.1;

/** The light of the street that arrives at a front, from the light volume of the canyon (gfx/volume.js) or, where there is none, from the open sky. */
const half = THREE.DataUtils.fromHalfFloat;
export function street(x, y, z, nx, ny, o = [0, 0, 0]) {
  const B = W.uVolB.value, im = W.uVol.value?.image, N = im?.width || 0; for (let c = 0; c < 3; c++) { const q = W.uOpen.value[c]; o[c] = max(q.y * nx + q.z * ny + q.x, 0) * 0.42; }
  if (im?.light) im.light(x, y, z, nx, ny, 0, o); else // gfx/canyon.js knows how the volume is kept
  if (B.w > 0 && N > 4 && im.data) { const u = (x + nx * 2.2 - B.x) * B.z, v = (y + ny * 2.2 - B.y) * B.z; if (u > 0.02 && v > 0.02 && u < 0.98 && v < 0.98) { const i = Math.floor(u * N), j = Math.floor(v * N), L = im.depth / 3, k = Math.min(L - 1, Math.round(Math.log2(1 + max(z, 0) * 0.5))); for (let c = 0; c < 3; c++) { const a = ((c * L + k) * N * N + j * N + i) * 4, m = half(im.data[a]), p = half(im.data[a + 1]), q = half(im.data[a + 2]); o[c] = lerp(o[c], max(p * nx + q * ny + m, 0.15 * m), B.w); } } }
  const T = W.uTown.value, d = W.uDark.value; o[0] += d * (T.x * 1.1 + 0.05); o[1] += d * (T.y * 1.1 + 0.04); o[2] += d * (T.z * 1.1 + 0.027); return o;
}

export function createRooms(play) {
  const { walk, me, low, app } = play, view = walk.view, store = play.store, chunks = () => walk.solids?.chunks || new Map(), world = view?.scene;
  const work = createWork(() => new Worker(new URL('./rooms/worker.js', import.meta.url), { type: 'module' })); let look = null, lib = null, seq = 0, want = null, A = null, scanT = 0, idle = 0, way = null, wayT = 0, pushT = 0, best = null, hinted = false, lightT = 0, hidden = false, wet = 0;
  const M = new THREE.Matrix4(), T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q2 = [0, 0], L3 = [0, 0, 0];
  const api = { room: null, get home() { return places.home; } };

  // ---------------------------------------------------------------- making and throwing away
  const ready = () => { lib ||= import('./rooms/look.js').then((m) => { look = m.createLook({ low }); api.look = look; }).catch(() => { lib = null; }); return !!look; };
  function ask(d, more = {}) { if (want?.d === d) return want; ready(); const id = ++seq; want = { d, id, more }; work.postMessage({ id, o: { ...(more.plan?.whole ? null : planOf(d, { low })), rain: view.weather.wet > 0.3 ? 0.6 : 0, ...more.plan } }); return want; }
  work.onmessage = ({ data }) => { if (!want || data.id !== want.id) return; const w = want; if (!data.r) { console.warn('A room could not be furnished:', data.error); want = null; w.d.bad = true; w.d.tries = (w.d.tries || 0) + 1; if (w.d.tries < 4) setTimeout(() => { w.d.bad = false; }, 30000); return; } /* a bad day of the worker is no reason to shut the shop for good: three more tries */ w.r = data.r; };
  /** Its menu, its name, its hours: painted one frame before the rest, so that no frame has to do everything. */
  const paper = (w) => { const d = w.d, h = hoursOf(d.trade, d.shop?.kind || 'shop', d.seed); w.sheet = look.paper(S.sheetOf(d.trade, d.name || 'Shop', [clock(h[0]), clock(h[1])], d.seed, w.more.tint)); };
  function make(w) { // from the arrays of the worker to meshes in their place
    const { d, r, more } = w, o = { d, r, W: r.W, D: r.D, H: r.H, F: r.F, lo: (r.niche || r.F) - 0.02, z: d.z, group: new THREE.Group(), leaves: [], open: 0, shown: 0, inside: false, fast: !!more.fast, more, floor: more.floor, wall: more.wall, free: more.free, span: more.span, outside: !!more.outside, exit: more.exit }; o.M = new THREE.Matrix4().set(d.tx, -d.ty, 0, d.ox, d.ty, d.tx, 0, d.oy, 0, 0, 1, d.z, 0, 0, 0, 1);
    const put = (a, m, M0) => { const q = look.mesh(a, m); q.matrix.copy(M0); q.matrixWorldNeedsUpdate = true; o.group.add(q); return q; }; put(r.solid, look.solid, o.M); if (r.glass) put(r.glass, look.glass, o.M); for (const l of r.leaves) o.leaves.push({ ...l, m: [put(l.solid, look.solid, o.M), put(l.glass, look.glass, o.M)] });
    o.group.matrixAutoUpdate = false; o.group.name = 'room'; world.add(o.group); o.door = { x: r.door, w: d.bays ? 0.96 : d.dw || 1.1, y0: -9 }; o.level = r.level; o.turn = atan2(d.ty, d.tx);
    o.room = { kind: d.kind, trade: d.trade, name: d.name || S.ROLE[d.trade] || '', x: d.ox + d.tx * r.door - d.ty * 2, y: d.oy + d.ty * r.door + d.tx * 2 }; o.things = r.boxes.map((b) => { const p = out(d, b.x, b.y); return { x: p[0], y: p[1], h: b.h + o.turn, l: b.l, w: b.w, top: d.z + b.top, v: 0 }; }); o.near = { posts: [], boxes: [], hang: [] };
    look.own(w.sheet); if (more.crew !== false) o.crew = createCrew(play, d, r, { trade: d.trade, layout: more.layout || planOf(d, { low }).layout, low, seed: d.seed, night: W.uDark.value > 0.5, home: d.kind === 'home', stay: more.stay }); uniforms(o); { const x = d.ox + (d.tx * r.W - d.ty * r.D) / 2, y = d.oy + (d.ty * r.W + d.tx * r.D) / 2; walk.land?.room?.(d, r.W, r.D, walk.solids?.base?.(x, y)); } return o;
  }
  function drop() { places.live = null; if (!A) return; walk.land?.room?.(null); if (A.inside) quit(A); A.crew?.remove(); for (const m of A.group.children) m.geometry.dispose(); A.group.removeFromParent(); A = null; RM.uRmS.value.y = 0; api.room = null; hide(false); }
  function uniforms(o) {
    const d = o.d, r = o.r, b = d.bays?.[0]; RM.uRmO.value.set(d.ox, d.oy, d.tx, d.ty); RM.uRmZ.value.set(d.z, r.W, r.D, r.H); RM.uRmS.value.set(r.F, 0, r.door, d.h || r.H); const w = r.win; RM.uRmW.value.set(w ? w[0] : -9, w ? w[1] : -8, w ? w[2] : -9, w ? w[3] : -8); look.U.uRoom.value.z = o.more.air || 0; if (o.outside) RM.uRmZ.value.set(d.z, -9, -9, -9);
    RM.uRmP.value.set(b ? b[1] - b[0] : 99, d.P || 0.03, d.T || 0, 1); if (b) RM.uRmG.value.set(r.door - 0.488, r.door + 0.488, 0.62, 2.17); else if (d.dw) RM.uRmG.value.set(r.door - d.dw / 2 - 0.02, r.door + d.dw / 2 + 0.02, max(0.03, r.niche - 0.14), d.dh + 0.03); else RM.uRmG.value.set(0, -1, 9, 0); if (o.more.holes) { RM.uRmP.value.w = 2; RM.uRmG.value.fromArray(o.more.holes); }
    for (let i = 0; i < 6; i++) { const l = r.lamps[i]; if (l) RM.uRmL.value[i].set(l.x, l.y, l.z, l.p); else RM.uRmL.value[i].set(0, 0, 0, 0); } RM.uRmF.value.fromArray(rgb(r.floor)); RM.uRmB.value.fromArray(rgb(r.wall));
  }
  /** Lamps by day are weak against the street, at night they are all there is. A lit shop or hall at night: as bright as the pictures behind the glass of its neighbours (city/front/glass.js), 1 = 4 lux; one that is dark, a flat and a roof are nobody's window. */
  function light(o) {
    const d = o.d, dark = W.uDark.value, k = o.level * (o.more.air === 1 ? 0.3 * dark : lerp(0.46, d.lit ? 8 * d.lit : 0.27, dark)), c = o.r.light; RM.uRmC.value.set(c[0] * k, c[1] * k, c[2] * k); RM.uRmA.value.set(k * 0.95, k * 0.72, k * 0.45); const e = street(d.ox + d.tx * r2(o), d.oy + d.ty * r2(o), d.z + 1.2, d.ty, -d.tx, L3); { const im = W.uVol.value?.image, s = im?.sun ? im.sun(d.ox + d.tx * r2(o), d.oy + d.ty * r2(o), d.z + 1.4, d.ty, -d.tx) * 0.8 : 0, E = W.uSunE.value, F = RM.uRmF.value; /* the sun on the floor lights the room */ RM.uRmD.value.set(e[0] + E.x * s * F.x, e[1] + E.y * s * F.y, e[2] + E.z * s * F.z); } if (look) { look.U.uRoom.value.x = k * (d.lit ? lerp(4, 1.5, dark) : 4); look.U.uRoom.value.y = o.outside || o.d.kind === 'home' ? 0 : wet; }
  }
  const r2 = (o) => o.r.W / 2;

  // ---------------------------------------------------------------- the ground and the walls in here
  const outdoors = () => walk.ins.world;
  const ground = {
    height(x, y, z) { const o = A; if (!o) return outdoors().height(x, y, z); const [u, v] = into(o.d, x, y); if (o.floor) return o.floor(u, v, z, x, y); return v > -0.05 && u > -0.1 && u < o.W + 0.1 ? o.z : outdoors().height(x, y, z); },
    collide(q, r) {
      const o = A; if (!o) return outdoors().collide(q, r); const p = into(o.d, q[0], q[1]), x0 = q[0], y0 = q[1]; if (o.wall) { o.wall(p, r, q); const w = out(o.d, p[0], p[1]); q[0] = w[0]; q[1] = w[1]; return true; }
      if (p[1] < -0.35 && !o.inside) return outdoors().collide(q, r); const c = o.crew; c?.bump(q, r); const n = into(o.d, q[0], q[1]); push(n, min(r, 0.27), o, o.r.boxes, 0, o.open > 0.45 || way ? { x: o.door.x, w: o.door.w + 0.1, y0: -9 } : null); if (n[1] < 0.3) n[0] = min(max(n[0], o.door.x - o.door.w / 2 + 0.2), o.door.x + o.door.w / 2 - 0.2);
      const w = out(o.d, n[0], n[1]); q[0] = w[0]; q[1] = w[1]; return hypot(q[0] - x0, q[1] - y0) > 1e-4;
    },
    clear(ax, ay, bx, by, z) { const o = A; if (!o) return outdoors().clear(ax, ay, bx, by, z); const a = into(o.d, ax, ay), b = into(o.d, bx, by); if (o.free) return o.free(a, b, z); if (a[1] < 0.1) return b[1] > 0 && !(abs(b[0] - o.door.x) < 0.4) ? max(0, (a[1] - 0.05) / min(-1e-3, a[1] - b[1])) : 1; return clearTo(o, a[0], a[1], b[0], b[1], 0.14, o.open > 0.5 ? o.door : null, z - o.z); },
    things(x, y, D) { const o = A; if (!o || o.outside) return outdoors().things(x, y, D); const B = o.near.boxes; B.length = 0; for (const b of o.things) if (hypot(b.x - x, b.y - y) < D + b.l / 2 + b.w / 2 + 0.5) B.push(b); return o.near; },
    get room() { return A?.span ?? (A ? (A.W < 4.4 ? 1.75 : 2.15) : 0); }, get top() { return A && (A.inside || way) && !A.outside ? A.z + A.H : null; },
  };

  // ---------------------------------------------------------------- in and out
  const chime = (o) => { play.sound(o.d.kind === 'shop' ? 'door-shop' : 'door-house', o.room, 0.8); if (o.d.kind === 'shop') play.sound('bell', o.room, 0.45); };
  function quit(o) { o.inside = false; if (play.world === ground) play.world = null; if (me.seat?.room) { me.seat = null; me.mode = 'idle'; } api.room = null; play.emit('room-out', { room: o.room }); }
  /** Goes through a door: opens when the room behind it is furnished, at the latest after a moment. */
  api.enter = (d) => { if (!d || d.kind === 'shut' || way || A?.inside) return false; if (A?.d !== d) ask(d, { fast: true }); way = { to: 'in', d, P: null, t: 0 }; return true; };
  api.leave = () => { const o = A; if (!o || way) return false; if (o.exit) { o.exit(); return true; } if (me.seat?.room) rise(); way = { to: 'out', d: o.d, t: 0, P: [out(o.d, o.door.x, o.lo + 0.35), out(o.d, o.door.x, -0.95)] }; chime(o); return true; };
  /** A room no door of the street leads to: an elevator, stairs or a key take one there, behind a dip to black. at(o) says where one stands then, in the metres of the room. -> the room, or null */
  const stage = (d, more, at) => new Promise((ok) => {
    want = null; const w = ask(d, { ...more, fast: true }), t0 = performance.now(); w.staged = true; const step = () => { if (want !== w || !walk.active) return ok(null); if (!w.r || !look?.ready) { if (performance.now() - t0 < 15000) return setTimeout(step, 50); want = null; return ok(null); } paper(w);
      app.dip(() => { if (want !== w || !walk.active) return ok(null); want = null; way = null; drop(); const o = (A = make(w)); o.shown = 1; const s = at(o), p = out(d, s.x, s.y); o.inside = true; places.live = o; play.world = ground; me.place(p[0], p[1], d.z, o.turn + s.a); me.mode = 'idle'; api.room = o.room; uniforms(o); RM.uRmS.value.y = 1; light(o); view.snap?.(); play.emit('room-in', { room: o.room }); ok(o); }); }; step();
  });
  /** Back to the sidewalk, behind the same dip. */
  const street2 = (x, y, h) => new Promise((ok) => app.dip(() => { if (!walk.active) return ok(); drop(); want = null; me.place(x, y, outdoors().height(x, y, KERB), h); view.snap?.(); ok(); }));
  const places = createPlaces(play, { stage, street: street2, low, chunks });
  api.near = (r = 6) => nearest(chunks(), me.x, me.y, r, (d) => d.kind !== 'shut')?.door || null;
  function through(inp, dt) { // his own feet carry him along the way; the walls stay walls
    const w = way, o = A; w.t += dt; if (w.to === 'in' && !w.P) { inp.x = inp.y = 0; if (o?.d === w.d && o.shown > 0.2) { const p = into(w.d, me.x, me.y); w.P = [...(p[1] > -0.5 || abs(p[0] - o.door.x) > 0.35 ? [out(w.d, o.door.x, -0.75)] : []), out(w.d, o.door.x, o.lo + 0.35), out(w.d, o.door.x, o.lo + 1.05)]; w.t = 0; w.i = 0; play.world = ground; chime(o); } else if (w.t > 6 || w.d.bad) { way = null; play.ui.note('The door sticks. Try again.'); } return; }
    if (o.open > 0.02 && o.open < 0.9 && o.leaves.length) { const p = out(w.d, o.door.x + 0.12, w.to === 'in' ? 0.06 : 0.02); me.hold?.(p[0], p[1], me.z + 1.06, 0.12); } /* his hand is on it */ if (o.open < 0.55) { inp.x = inp.y = 0; return; } w.i ||= 0; const g = w.P[w.i], dx = g[0] - me.x, dy = g[1] - me.y, D = hypot(dx, dy), last = w.i === w.P.length - 1; if (D < (last ? 0.22 : 0.3)) { if (last) return arrive(); w.i++; return; }
    if (w.t > 5) { me.x = g[0]; me.y = g[1]; me.vx = me.vy = 0; if (last) return arrive(); w.i++; w.t = 3; return; } const c = cos(me.yaw), s = sin(me.yaw), ux = dx / D, uy = dy / D, f = min(1, 0.45 + D * 0.6); inp.y = (c * ux + s * uy) * f; inp.x = (s * ux - c * uy) * f; inp.run = false;
    if (!inp.dx && !me.first) { const to = w.to === 'in' ? o.turn + PI / 2 : o.turn - PI / 2; let e = ((to - me.yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI; if (abs(e) > 0.35) me.yaw += e * min(1, dt * 1.6); }
  }
  function arrive() {
    const o = A, w = way; way = null; if (!o) return; if (w.to === 'out') { quit(o); return; } o.inside = true; play.world = ground; api.room = o.room; play.emit('room-in', { room: o.room }); store.add('rooms'); o.crew && setTimeout(() => { if (A === o && o.inside && o.d.kind === 'shop') { o.crew.face(); o.crew.say(S.greet(o.more.layout || planOf(o.d).layout, Math.random())); setTimeout(() => A === o && o.crew.back(), 3500); } }, 700);
    if (!hinted) { hinted = true; if (o.d.kind === 'shop') play.ui.note('Walk up to the counter to buy, sit where there is a chair, and leave by the same door.', { title: o.room.name }); }
  }
  const sit = (s) => { const p = out(A.d, s.x, s.y); me.seat = { room: true, x: p[0], y: p[1], z: A.z + (s.z || 0.46) - 0.46, h: A.turn + s.a, back: [me.x, me.y], spot: s }; s.who = me; me.vx = me.vy = 0; me.yaw = me.seat.h; }, rise = () => { const s = me.seat; if (!s?.room) return; s.spot.who = null; me.seat = null; me.mode = 'idle'; me.x = s.back[0]; me.y = s.back[1]; me.z = A ? A.z : me.z; };
  /** The player's feet, called before he walks. */
  api.move = (inp, dt) => {
    if (way) { through(inp, dt); return false; } const o = A; if (me.seat?.room) { if (!o || hypot(inp.x, inp.y) > 0.35) { rise(); return false; } const s = me.seat; me.x = s.x; me.y = s.y; me.z = s.z; me.vx = me.vy = 0; me.heading = s.h; me.speed = 0; me.mode = 'sit'; inp.x = inp.y = 0; return true; }
    if (o?.inside && !o.exit) { const p = into(o.d, me.x, me.y), c = cos(me.yaw), s = sin(me.yaw), uy = s * inp.y - c * inp.x, ux = c * inp.y + s * inp.x, v = -ux * o.d.ty + uy * o.d.tx; if (v < -0.6 && p[1] < o.lo + 0.5 && abs(p[0] - o.door.x) < 0.5) { if ((pushT += dt) > 0.22) { pushT = 0; api.leave(); } } else pushT = 0; } return false;
  };

  // ---------------------------------------------------------------- what one can do in here
  const layoutOf = (o) => o.more.layout || planOf(o.d, { low }).layout;
  async function serve(o) {
    const d = o.d, c = o.crew, L = S.wares(d.trade, d.seed); c?.face(); if (!L.length) { c?.say(S.greet(layoutOf(o), Math.random())); return; } const title = d.name || S.heading[layoutOf(o)] || 'The counter', sub = S.heading[layoutOf(o)] || 'Cash or card', was = store.cash;
    if (play.goods?.counter) await play.goods.counter({ title, sub, trade: d.trade, seed: d.seed }); else await play.ui.shop({ title, sub, items: L.map((q) => ({ ...q, note: q.eat && q.good ? `+${q.good}` : '' })), buy: (q) => { if (q.price && !store.pay(q.price, q.name)) return 'Not enough money'; play.sound('cash', o.room, 0.7); if (q.good) store.heal(q.good); if (!q.eat) store.give(q.same || q.id); return q.eat ? 'That hit the spot.' : 'It’s yours.'; } });
    if (A !== o) return; o.bought = o.bought || store.cash < was; c?.say(store.cash < was ? S.bye(Math.random()) : S.nobuy(Math.random())); setTimeout(() => A === o && c?.back(), 1500);
  }
  function use(o, m) { // a thing in the room
    if (places.TEXT[m.kind]) return places.use(o, m);
    if (m.kind === 'counter') return serve(o); if (m.kind === 'host') { const s = o.crew?.seats.find((q) => !q.who); if (s) { o.crew.say('Right this way.'); sit(s); } else o.crew?.say('Twenty minutes. I know. I know.'); return; }
    if (m.kind === 'washer') { if (!store.pay(475, 'One load of laundry')) return play.ui.note('$4.75, and it eats quarters only.'); play.sound('coin', o.room); play.ui.note('Twenty-eight minutes. Somebody will move your things if you are late.', { title: 'Washer six' }); return; }
    if (m.kind === 'cat') { play.sound('purr', o.room, 0.5); store.heal(1); play.ui.note(['It allows this.', 'It has seen better pets.', 'It looks through you, at a price tag.', 'It pushes a pen off the counter.'][Math.floor(Math.random() * 4)], { title: 'The cat' }); return; }
    if (m.kind === 'door') { if (m.sign !== 'rest') return play.ui.note('Staff only. A mop, a radio, a calendar from 2009.'); if (!o.bought) return play.ui.note('Restroom is for customers. The sign is handwritten and means it.'); play.sound('water', o.room, 0.6); store.heal(2); return play.ui.note('Out of paper towels. Still, clean hands.'); }
  }
  const TEXT = { counter: (o) => (S.eats(o.d.trade) ? 'Order' : 'Talk to the clerk'), host: () => 'A table, please', washer: () => 'Start a wash, $4.75', cat: () => 'Pet the cat', door: (o, m) => (m.sign === 'rest' ? 'Restroom' : 'Try the door') };
  function offer() {
    if (way || play.vehicle || play.tied) return null; const o = A; if (o?.inside) {
      if (places.scope) return places.offer();
      if (o.offers) { const q = o.offers(); if (q) return q; } const p = into(o.d, me.x, me.y); if (me.seat?.room) return S.eats(o.d.trade) && !o.bought && !me.seat.asked ? { text: 'Order', d: 0.3, run: () => { me.seat.asked = true; return serve(o); } } : { text: 'Get up', d: 0.3, run: rise }; let b = null, bd = 1.35; for (const m of o.r.marks) { const D = hypot(m.x - p[0], m.y - p[1]) * (m.kind === 'counter' ? 0.8 : 1.15); const say = TEXT[m.kind] || places.TEXT[m.kind]; if (D < bd && say) { bd = D; b = { text: say(o, m), d: D, run: () => use(o, m) }; } }
      if (!o.exit) { const D = hypot(p[0] - o.door.x, p[1] - o.lo - 0.4); if (D < min(bd, 1.1)) return { text: 'Back out to the street', d: D, run: api.leave }; } if (o.crew) for (const s of o.crew.seats) { const D = hypot(s.x - p[0], s.y - p[1]); if (!s.who && D < min(bd, 0.95)) { bd = D; b = { text: 'Sit down', d: D + 0.2, run: () => sit(s) }; } } return b;
    }
    const q = places.offer(); if (q && !(best && best.d < Math.min(REACH, q.d))) return q; if (!best || best.d > REACH) return null; const d = best.door; if (d.kind === 'shut') { const h = hoursOf(d.trade, d.trade, d.seed); return { text: `${d.name}: closed`, d: best.d + 0.6, run: () => play.ui.note(`Open ${clock(h[0])} to ${clock(h[1])}. Somebody has drawn a sad face under it.`, { title: d.name }) }; } return { text: d.kind === 'lobby' ? 'Go in' : `Go in: ${d.name || 'the shop'}`, d: best.d, run: () => api.enter(d) };
  }

  // ---------------------------------------------------------------- what need not be drawn
  const canyon = view?.parts?.canyon, atlas = view?.parts?.atlas, G = [], VP = new THREE.Matrix4(), P4 = new Float32Array(16); let portal = false; if (canyon) { const f = canyon.behind; canyon.behind = (x, y, z, hx, hy, hz) => (portal && beyond(x, y, z, hx, hy, hz)) || f(x, y, z, hx, hy, hz); } if (atlas) { const f = atlas.update; atlas.update = function (...a) { if (hidden && atlas.still) return; atlas.still = true; return f.apply(atlas, a); }; }
  /** Four planes from the eye through the edges of the window: is a box wholly outside one of them? */
  function beyond(x, y, z, hx, hy, hz) { for (let i = 0; i < 16; i += 4) if (P4[i] * x + P4[i + 1] * y + P4[i + 2] * z + P4[i + 3] + abs(P4[i]) * hx + abs(P4[i + 1]) * hy + abs(P4[i + 2]) * hz < 0) return true; return false; }
  function hide(on) { hidden = on; if (!on && atlas) atlas.still = false; portal = false; }
  const C4 = Array.from({ length: 4 }, () => new THREE.Vector3()), EY = new THREE.Vector3(), N1 = new THREE.Vector3(), N2 = new THREE.Vector3();
  function cull(o) { // through which part of the picture one sees the street
    const cam = view.cam, e = into(o.d, cam.position.x, cam.position.y); if (!o.inside || o.outside || e[1] < 0.35 || o.open > 0.02) { if (hidden || portal) hide(false); return; } const w = o.r.win; if (!w) { if (!hidden) hide(true); portal = false; return; } const x0 = w[0] - 0.1, x1 = w[1] + 0.1, z0 = 0, z1 = w[3] + 0.1;
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const m = VP.elements; let L = 0, R = 0, B = 0, T = 0, N = 0; for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? x0 : x1, z = i < 2 ? z0 : z1, p = out(o.d, u, 0.14), X = p[0], Y = p[1], Z = o.z + z; C4[i].set(X, Y, Z); const cx = m[0] * X + m[4] * Y + m[8] * Z + m[12], cy = m[1] * X + m[5] * Y + m[9] * Z + m[13], cw = m[3] * X + m[7] * Y + m[11] * Z + m[15]; if (cx < -cw) L++; if (cx > cw) R++; if (cy < -cw) B++; if (cy > cw) T++; if (cw < 0.02) N++; }
    if (L === 4 || R === 4 || B === 4 || T === 4 || N === 4) { if (!hidden) { hidden = true; if (atlas) atlas.still = false; } portal = false; return; } if (hidden) hide(false); EY.copy(cam.position); for (let i = 0; i < 4; i++) { N1.copy(C4[i]).sub(EY); N2.copy(C4[(i + 1) % 4]).sub(EY); N1.cross(N2).normalize(); v3.copy(C4[(i + 2) % 4]).sub(EY); if (N1.dot(v3) < 0) N1.negate(); P4[i * 4] = N1.x; P4[i * 4 + 1] = N1.y; P4[i * 4 + 2] = N1.z; P4[i * 4 + 3] = -N1.dot(EY); } portal = true;
  }
  let city = null; api.prepare = () => {
    const o = A; if (!o) return; cull(o); const s = app.sc?.scene; if (hidden) { for (const g of walk.outside || G) g.visible = false; if (s && s.visible) { s.visible = false; city = s; } } view.air.visible = !(o.inside && !o.outside && into(o.d, view.cam.position.x, view.cam.position.y)[1] > 0.1); if (o.inside && !o.outside) view.boost *= lerp(1.1, 1.9, W.uDark.value);
  };

  // ---------------------------------------------------------------- every frame
  api.update = (dt, inside) => {
    if (city) { city.visible = true; city = null; } if (way && (inside || walk.ins?.state || play.vehicle)) { way = null; if (play.world === ground && !A?.inside) play.world = null; } if (inside) { if (A) drop(); want = null; best = null; return; } if (A?.inside && !way) { const p = into(A.d, me.x, me.y); if (max(-p[0], p[0] - A.W, -p[1], p[1] - A.D) > (A.outside ? 60 : 4)) drop(); } // somebody has put the player elsewhere: a ride, a jump on the map
    idle += dt; if (look && !look.ready) look.work(A || want ? 5 : 2); else if (!look && idle > 4) ready(); wet = lerp(wet, min(1, view.weather.wet * 1.2), min(1, dt));
    if (want?.r && !want.staged && look?.ready && (!A || !A.inside)) { const w = want; if (!w.sheet) paper(w); else { want = null; if (A) drop(); A = make(w); } }
    if ((scanT -= dt) <= 0 && !A?.inside && !way && !want?.staged) { scanT = 0.25; const slow = !play.vehicle && me.speed < 3.4; best = play.vehicle || me.z < -1.5 || me.z > 4.5 && walk.levels?.at(me.x, me.y, me.z) ? null /* the shops of the street are not next to who walks in a tunnel under it, or on a highway above */ : nearest(chunks(), me.x, me.y, low ? 4 : 7); if (best && best.d < REACH + 1) { const k = nearest(chunks(), me.x, me.y, 4, (d) => d.kind !== 'shut'); if (k && k.d < best.d + 0.4) best = k; } const d = best?.door; if (d && slow && d.kind !== 'shut' && d !== A?.d && !d.bad && (d.kind === 'shop' || best.d < 3.5) && !(A && !low && dist(A) < best.d + 1.5)) ask(d); else if (A && !want && (dist(A) > (low ? 9 : 16) || me.z < -1.5)) drop(); }
    places.update(dt); const o = A; if (!o) return; if ((lightT -= dt) <= 0) { lightT = 0.25; light(o); } o.shown = min(1, o.shown + dt * (o.fast ? 6 : 2.5)); RM.uRmS.value.y = o.shown; const busy = !!way || (o.crew?.passing || 0) > 0, k = o.open; o.open = o.leaves.length ? max(0, min(1, k + dt * (busy ? 2.6 : -1.5))) : way ? 1 : 0;
    if (o.open !== k || !o.set) { o.set = true; const a = o.open * o.open * (3 - 2 * o.open) * 1.62; for (const l of o.leaves) { T1.makeTranslation(l.x, l.y, 0); T2.makeRotationZ(l.s < 0 ? -a : a); M.copy(o.M).multiply(T1).multiply(T2).multiply(T1.makeTranslation(-l.x, -l.y, 0)); for (const m of l.m) { m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; } } }
    o.crew?.update(dt, o.inside); o.update?.(dt); feet(o);
  };
  const dist = (o) => { const p = into(o.d, me.x, me.y); return hypot(p[0] - o.door.x, min(0, p[1])); };
  // a soft shadow under everybody who stands in the room
  let shoe = null; function feet(o) { if (!shoe) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(0.55, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); shoe = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 24); shoe.frustumCulled = false; shoe.renderOrder = 3; }
    if (shoe.parent !== o.group) o.group.add(shoe); let n = 0; const one = (p, z) => { if (n < 24) shoe.setMatrixAt(n++, M.makeRotationZ(p.heading).scale(v3.set(0.85, 0.72, 1)).setPosition(p.x, p.y, z + 0.014)); }; if (o.inside && !me.first && !me.seat) one(me, o.z); if (o.crew) for (const p of o.crew.list) if (!p.seat && into(o.d, p.x, p.y)[1] > 0.7) one(p, o.z); shoe.count = n; shoe.visible = n > 0; if (n) shoe.instanceMatrix.needsUpdate = true; }

  api.camera = () => places.camera(); api.places = places; api.offer = offer; api.reset = () => { places.reset(); way = null; want = null; best = null; if (me.seat?.room) { me.seat = null; me.mode = 'idle'; } drop(); view.air.visible = true; if (city) { city.visible = true; city = null; } }; api.back = () => { if (places.back()) return true; if (me.seat?.room) { rise(); return true; } return false; };
  Object.defineProperties(api, { now: { get: () => A }, wait: { get: () => want }, busy: { get: () => !!way } }); void KERB; void q2; return api;
}
