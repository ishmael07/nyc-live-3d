// People: your own figure, everybody who walks the sidewalks, and those who sit or stand in stations and vehicles. What they look like is in looks.js and cast.js, how their bodies come and go in stock.js, how they move in moves.js and motion.js.
import * as THREE from 'three';
import * as R from './rig.js';
import { bodyMaterial, boneTexture, outfitTexture, crowdOf } from './skin.js';
import { crowd, wardrobe, rota, dressed, YOU } from './cast.js';
import { loadBody } from './body.js';
import { createStock } from './stock.js';
import { createWalkers } from './walkers.js';
import { createRiders } from './riders.js';
import { createMotion } from './motion.js';
import { createPoses } from './moves.js';
import { createScenes } from './scenes.js';
import { createCrowd } from './crowd.js';
import { createCompany } from './company.js';
import { heat, hourOf } from './places.js';
import { year } from '../../year.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export { YOU };
const headOf = (down, build) => { const P = R.pose(), x = build === 'f' ? 0.028 : 0.057, up = R.ride(0.75, P, new Float32Array(R.ROW), 0, down, build), a = R.where(R.B.head, x, 0, 1.665), b = R.where(R.B.head, x + 0.1, 0, 1.665); return { x: a[0], y: a[1], z: a[2] + up, pitch: -Math.atan2(b[2] - a[2], b[0] - a[0]) }; }; // where a rider's head is, for the helmet
const SIT = 0.46; // how far the hips come down on a seat
const ROW = R.ROW, SELF = ['me'], UNSEEN = new THREE.MeshBasicMaterial({ visible: false, colorWrite: false }); // for the eye not there, for the sun still there

export function createPeople({ streets, flights = [], me, quality, view, traffic, prefs, env, stand, tunnel, vehicles, inside, renderer: given = null }) {
  const low = quality === 'low', group = new THREE.Group(), M = new THREE.Matrix4(), rnd = rng((Date.now() % 1e9) + 7); let last = null, still = false, renderer = given, here = null; const there = new Promise((ok) => { here = ok; }), known = (r) => { if (r && (!renderer || here)) { renderer = r; here?.(r); here = null; } }; if (given) known(given);
  // whoever loads pictures needs the renderer: the first frame that is drawn brings it along
  if (!renderer) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.userData.still = true; probe.onBeforeRender = (r) => { known(r); probe.visible = false; }; group.add(probe); }
  // ---------------------------------------------------------------- one texture for all bones: the table of poses, the rows of those who are worked out in every frame, and yours
  const MAX = low ? 5 : 16, REACH = low ? 9 : 15, CLOSE = low ? 24 : 20, poses = createPoses({ low, live: MAX + 1 }), T = poses.T, moves = boneTexture(poses.rows + MAX + 1, poses.data), OWN = poses.rows + MAX; let sent = false; moves.onUpdate = () => { sent = true; };
  const dirty = (row) => { if (sent) { if (moves.updateRanges.length > 6000) { moves.clearUpdateRanges(); sent = false; } else moves.addUpdateRange(row * ROW, ROW); } moves.needsUpdate = true; }; // the first time all of it goes out, then only the rows that changed, each for itself
  // ---------------------------------------------------------------- you
  const own = { mesh: null, body: null, look: -1, h: 1, move: createMotion({ seed: 0.4 }), frame: null, hidden: false, fit: new THREE.Matrix4(), no: 0, base: '' }, car = { P: null, x: 0, y: 0, h: 0, v: 0, a: 0, b: 0 }, body = {}, self = { move: 'stand', r: 0.4, open: 0, gone: 0, d: 0 };
  /** Your figure: one body, or your head on a body in the clothes you have bought. */
  async function figure(D) {
    const r = await there, two = D.body !== D.head, L = await Promise.all([loadBody(D.body, { fine: !low, cloth: D.cloth }), two ? loadBody(D.head, { fine: !low }) : null]); await Promise.all(L.map((b) => b?.paint(r, false))); const [a, b] = L, cols = outfitTexture([{ ...D.tint, seed: 0.37 }, { ...D.own, seed: 0.37 }]), h = D.build === 'f' ? 0.955 : 1, rough = low ? 1 : 2;
    const piece = (q, row, keep) => { const at = (l) => (keep ? q.some(l, keep) : q.index[Math.min(l, q.index.length - 1)]), one = (l) => { const c = crowdOf(q.geo, 1, at(l)); c.instanceCount = 1; c.attributes.aAnim.setXYZW(0, OWN, OWN, 0, row); c.attributes.aBody.setXYZW(0, h, 1, 0, 0); return c; }, g = one(0), m = bodyMaterial(moves, cols, q.U, 'fine'), o = new THREE.InstancedMesh(g, m.mat, 1); o.setMatrixAt(0, M.identity()); o.customDepthMaterial = m.depth; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.userData.shadowGeometry = one(rough); group.add(o); return { o, m, g, body: q }; };
    const face = (part, head, z) => head || (part > 1 && part < 6) || (part < 2 && z > 1.42), hat = D.bare ? (part) => part !== 10 : null, f = piece(a, 0, two ? (p, i, z) => !face(p, i, z) && (!hat || hat(p)) : hat); f.more = two ? piece(b, 1, face) : null; f.h = h; f.build = D.build; f.base = D.base; f.cols = cols; fit(f, b || a, D.hat); return f;
  }
  /** Where a hat sits: takes a point from the frame play/goods/wear.js makes hats in (middle of the head at x -0.014, 0.108 long, 0.0885 wide, eyes 1.6635 high) to this head as it is in the file. Under a hat the hair lies flat. */
  function fit(f, b, hat) {
    const P = b.geo.attributes.position.array, K = b.geo.attributes.aPart.array, e = b.info.eyes[0], z0 = e[2] + 0.036, fem = f.build === 'f'; let x0 = 9, x1 = -9, y1 = 0; for (let i = 0; i < b.heads; i++) if (K[i * 2] < 2 && Math.abs(P[i * 3 + 2] - z0) < 0.014) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); y1 = Math.max(y1, Math.abs(P[i * 3 + 1])); }
    const mx = fem ? -0.041 : 0.02, rx = clamp((x1 - x0) / 2, 0.096, 0.106) + 0.003, ry = clamp(y1, 0.076, 0.088) + 0.003, cx = x1 > x0 ? clamp((x0 + x1) / 2, mx - 0.012, mx + 0.012) : mx; f.fit = new THREE.Matrix4().makeScale(rx / 0.108, ry / 0.0885, 1).setPosition(cx + (0.014 * rx) / 0.108, 0, e[2] - 1.6635); const U = (f.more || f).m.U; if (hat && U.uHat) { U.uHat.value.set(cx, 0, z0, 1); U.uHatR.value.set(rx - 0.002, ry - 0.002, 0.085); }
  }
  const strip = (f) => { if (!f) return null; for (const q of [f, f.more]) if (q) { group.remove(q.o); q.o.userData.shadowGeometry.dispose(); q.g.dispose(); q.m.mat.dispose(); q.m.depth.dispose(); q.o.dispose(); q.body.dispose(); } f.cols.dispose(); return null; };
  async function dress(i) {
    i = clamp(Math.round(i) || 0, 0, YOU.length - 1); if (own.look === i) return; own.look = i; const no = ++own.no, D = dressed(YOU[i]); own.base = D.base; let f = null; for (let k = 0; !f && k < 4; k++) try { f = await figure(D); } catch (e) { console.warn('people: your figure is missing', e?.message || e); await new Promise((ok) => setTimeout(ok, 1500 * 2 ** k)); } if (!f) return;
    if (own.no !== no) { strip(f); return; } const was = own.body; own.body = f; own.h = own.move.h = f.h; own.move.build = self.build = f.build; self.female = f.build === 'f'; self.h = f.h; own.fit.copy(f.fit); own.mesh = f.o; strip(was); // sewn in the background, the old one stays until then
  }
  const give = [0, 0], grasp = { s: 1, x: 0, y: 0, z: 0, k: 0 }, flat = () => 0, tread = (x, y, z) => { const W = inside.world; return W.tread ? W.tread(x, y, z) : W.height(x, y, z); }, street = (x, y, z) => (me.speed < 1.5 ? tread(x, y, z) : inside.world.height(x, y, z)); // on stairs the feet find the steps as they are drawn; who runs takes them as a slope
  function pose(dt) {
    const S = inside.state, V = S?.kind === 'car' || S?.kind === 'bus' ? S.P : null, phone = !me.selfie && !!stand?.(), off = wrap(me.yaw - me.heading), free = !me.first && !me.selfie; if (own.frame !== (V ? S.tr || S.b : null)) { own.frame = V ? S.tr || S.b : null; own.move.reset(); car.P = null; }
    body.speed = me.speed; body.vz = me.vz; body.mode = me.mode; body.seat = me.seat; body.first = me.first; body.busy = me.selfie || phone; body.style = me.selfie ? 'selfie' : phone ? 'phone' : me.arms || ''; body.look = free && Math.abs(off) < 2.3 ? off : 0; body.pitch = free ? me.pitch + 0.1 : me.first ? me.pitch * 0.5 : 0; body.words = me.words || null; body.mood = me.mood;
    if (me.act && !me.selfie && !phone) body.style = me.act; // the hands do what a part of the game says: at a wheel, up for a cab
    if (me.selfie && last?.camera) { const c = last.camera.position, dx = c.x - me.x, dy = c.y - me.y; body.look = clamp(wrap(Math.atan2(dy, dx) - me.heading), -0.6, 0.6); body.pitch = clamp(Math.atan2(c.z - me.z - 1.64 * own.h, Math.hypot(dx, dy)), -0.4, 0.4); } // into the lens
    if (V) { // feet stand on the floor of the vehicle, the body gives when it brakes and turns
      if (car.P) { const d = Math.max(dt, 1e-3), v = Math.min(40, ((V.x - car.x) * Math.cos(V.h) + (V.y - car.y) * Math.sin(V.h)) / d), a0 = car.v; car.v += (v - car.v) * damp(5, dt); car.a += (clamp((car.v - a0) / d, -4, 4) - car.a) * damp(6, dt); car.b += (clamp(car.v * (wrap(V.h - car.h) / d), -4, 4) - car.b) * damp(5, dt); } car.P = V; car.x = V.x; car.y = V.y; car.h = V.h;
      const h = me.heading - V.h, c = Math.cos(h), s = Math.sin(h); body.x = S.u; body.y = S.v; body.z = 0; body.heading = h; body.ground = flat; body.slide = [-(car.a * c + car.b * s), -(-car.a * s + car.b * c)];
    } else { body.x = me.x; body.y = me.y; body.z = me.z; body.heading = me.heading; body.ground = street; const w = me.sway; if (w && (w[0] || w[1])) { const c = Math.cos(me.heading), s = Math.sin(me.heading); give[0] = w[0] * c + w[1] * s; give[1] = -w[0] * s + w[1] * c; body.slide = give; } else body.slide = null; }
    body.hand = null; if (me.hand && !V && !me.selfie) { const h = me.hand, c = Math.cos(me.heading), s = Math.sin(me.heading), x = h.x - me.x, y = h.y - me.y; grasp.s = h.s; grasp.k = h.k; grasp.x = x * c + y * s; grasp.y = -x * s + y * c; grasp.z = h.z - me.z; grasp.rail = h.rail; grasp.tx = h.tx * c + h.ty * s; grasp.ty = -h.tx * s + h.ty * c; grasp.tz = h.tz; body.hand = grasp; } // where it meets something: phys/contact.js
    me.gait = V || me.seat ? null : own.move; /* the camera goes with these steps */
    own.move.update(dt, body, moves.image.data, OWN * ROW); dirty(OWN); self.phone = phone; if (!own.body) return; const f = own.body, o = f.o;
    // in first person one sees oneself only when looking down; the shadow stays
    const only = me.first && !me.selfie; if (!only || me.pitch < -0.32) own.bare = true; else if (me.pitch > -0.26) own.bare = false; o.material = own.bare ? f.m.mat : UNSEEN; o.visible = !me.camNear || me.selfie; f.m.U.uNoHead.value = only ? 1 : 0; M.makeRotationZ(me.heading).setPosition(me.x, me.y, me.z); for (const q of [f, f.more]) if (q) { q.o.setMatrixAt(0, M); q.o.instanceMatrix.needsUpdate = true; }
    o.userData.ids = me.seat ? SELF : undefined; // in a fast car: known by name, not looked for near its last place
  }
  // ---------------------------------------------------------------- everybody else
  const month = year.date.getMonth(), LOOKS = crowd(month), SETS = low ? 10 : 14, r0 = rng(4242), table = LOOKS.flatMap((l) => wardrobe(l, SETS, r0)), outfits = outfitTexture(table.map((c) => ({ ...c.tint, seed: c.seed }))), unseen = new THREE.MeshBasicMaterial({ visible: false, colorWrite: false }), stock = createStock({ low, group, moves, outfits, looks: LOOKS, invisible: unseen });
  /** Who is about at this place and hour. So many bodies stay loaded; every half minute somebody new comes and the one who has been longest goes. */
  const ABOUT = low ? 8 : 20, turn = [], drawn = { x: 1e9, y: 0, t: 0 };
  function renew(t) {
    const away = Math.hypot(me.x - drawn.x, me.y - drawn.y) > 700; if (!away && t < drawn.t + 26 && turn.length) return; const at = { x: me.x, y: me.y, hour: walkers.clock ?? hourOf(env?.night) }; drawn.t = t; if (away || !turn.length) { const keep = turn.filter((i) => stock.near(i) < 60); turn.splice(0, turn.length, ...rota(LOOKS, ABOUT, at, rnd, keep, [own.base])); drawn.x = me.x; drawn.y = me.y; } else if (stock.calm) turn.splice(0, turn.length, ...rota(LOOKS, ABOUT, at, rnd, turn.slice(1), [own.base]));
  }
  /** Which colours are taken: nobody is given the clothes, the face and the hair of somebody who is about. */
  const owner = new Array(table.length).fill(null), taken = (k) => { const o = owner[k]; return !!o && !o.dead && now() - o.at < 6; }, now = () => last?.t || 0, busy = (i) => { let n = 0; for (let k = 0; k < SETS; k++) if (taken(i * SETS + k)) n++; return n; }, all = LOOKS.map((l, i) => i), plain = all.filter((i) => !LOOKS[i].duty && LOOKS[i].share > 0), some = [];
  /** A new person: what they look like is fixed, where they are and what they do changes. pickLook: which looks fit; whole: out of everybody, always the same for the same number, instead of those who are about just now. */
  const person = (s, pickLook, whole) => {
    const r = rng(Math.floor(s * 2e9) + 11); r(); renew(now()); some.length = 0; const from = pickLook?.duty ? all : whole || !turn.length ? plain : turn; for (const i of from) if (LOOKS[i].duty === pickLook?.duty && (!pickLook || pickLook(LOOKS[i])) && LOOKS[i].base !== own.base) some.push(i); if (some.length < 2 && from !== all && from !== plain) { some.length = 0; for (const i of plain) if (!pickLook || pickLook(LOOKS[i])) some.push(i); } if (!some.length) some.push(...(pickLook?.duty ? all.filter((i) => LOOKS[i].duty === pickLook.duty) : plain)); if (!some.length) some.push(...plain);
    if (!whole) { let n = 0; for (const i of some) if (stock.has(i)) n++; if (n > Math.min(5, some.length * 0.6)) for (let i = some.length - 1; i >= 0; i--) if (!stock.has(some[i])) some.splice(i, 1); } // somebody whose body is there comes before one who has to be fetched
    const one = some[Math.floor(r() * some.length)], two = some[Math.floor(r() * some.length)], look = !whole && busy(two) < busy(one) ? two : one, L = LOOKS[look], h = (L.female ? 0.90 : 0.965) + r() * 0.09, k0 = Math.floor(r() * SETS); let set = look * SETS + k0; if (!whole || !L.duty) for (let k = 0; k < SETS; k++) { const q = look * SETS + ((k0 + k) % SETS); if (!taken(q)) { set = q; break; } }
    const u = r(), p = { look, set, h, wide: 0.96 + r() * 0.08, ph: r(), move: 'stand', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, r: r(), female: !!L.female, base: L.base, hood: L.hood === 2, build: L.build, age: table[set].face[8], at: now(), style: L.bag === 'tote' ? 'bag' : u < 0.19 ? 'text' : u < 0.36 && L.top !== 'tee' && L.top !== 'shirt' ? 'pocket' : L.female ? 'stroll' : 'walk' }; owner[set] = p; return p;
  };
  const near = [], make = (s = rnd(), pickLook = null) => person(s, pickLook, false), walkers = createWalkers({ streets, flights, me, make, traffic, low, env, sight: (...l) => inside?.world?.clear?.(...l) ?? streets.clear(...l) }), scenes = createScenes({ streets, me, make, low, hours: walkers.hours, env, ground: walkers.ground, heat }), company = createCompany({ low, height: streets.height }), distant = createCrowd({ streets, me, walkers, low }), riders = createRiders({ make, me, low, tunnel, vehicles, inside, moves: T }), FR = new THREE.Frustum(), VP = new THREE.Matrix4(), SP = new THREE.Sphere(), E = new THREE.Euler(0, 0, 0, 'ZYX');
  company.gear.hands = poses;
  /** People in the lens, or right between the camera and the player, step out of the picture within a sixth of a second and come back the same way. Nobody stays half see-through. */
  const blocks = (p) => { const c = last.camera.position, dx = me.x - c.x, dy = me.y - c.y, L = Math.hypot(dx, dy), ax = p.x - c.x, ay = p.y - c.y, d = Math.hypot(ax, ay), k = p.hid ? 1.18 : 1; if (Math.abs(p.z - me.z) > 1.5) return false; if (d < 0.78 * k) return true; if (me.first || L < 1) return false; const t = (ax * dx + ay * dy) / L, side = Math.abs(ax * dy - ay * dx) / L; return t > -0.2 && t < Math.min(L - 0.7, 1.9 * k) && side < (0.24 + 0.16 * t) * k; };
  const inWay = (p, dt) => { p.hid = p.leave || blocks(p) || !!me.lens?.(p); const g = p.gone || 0; return (p.gone = p.hid ? Math.min(1, g + dt * 6) : Math.max(0, g - dt * 6)); };
  let live = 0;
  /** The full engine for somebody close: planted feet, weight, kerbs. */
  function alive(p, dt, row) {
    let m = p.live; if (!m) { m = p.live = createMotion({ h: p.h, wide: p.wide, seed: p.r * 6, sway: p.move === 'stroll' || p.move === 'bag' ? 1.4 : 1, age: table[p.set]?.face?.[8] ?? 0, load: LOOKS[p.look].bag === 'backpack' ? 0.8 : 0, build: p.build, walk: p.way }); m.phase = p.ph; } const s = m.s || (m.s = {}); s.x = p.x; s.y = p.y; s.z = p.z; s.heading = p.heading; s.speed = p.speed; s.mode = ''; s.seat = T[p.move]?.sit; s.style = p.move; s.near = clamp((REACH - (p.eye ?? 0)) / 4, 0, 1); s.ground = p.leg?.kind === 'stairs' || p.hall ? tread : p.street && !(p.z > 0.6) ? streets.height : null; s.words = p.words; s.mood = p.mood; const d = Math.hypot(me.x - p.x, me.y - p.y); // eyes on you when you come close
    s.look = d < 2.6 && p.r > 0.35 ? wrap(Math.atan2(me.y - p.y, me.x - p.x) - p.heading) : 0; if (Math.abs(s.look) > 1.3) s.look = 0; const pal = p.lead || p.pal; if (!s.look && pal && !pal.dead && Math.sin(last.t * 0.55 + p.r * 9) > 0.25) { s.look = wrap(Math.atan2(pal.y - p.y, pal.x - p.x) - p.heading); if (Math.abs(s.look) > 1.75) s.look = 0; else s.look = clamp(s.look, -1.1, 1.1); } // friends look at each other while they walk
    if (p.hit > 0) { const c = Math.cos(p.heading), n = Math.sin(p.heading); p.jolt ||= [0, 0]; p.jolt[0] = (p.hx * c + p.hy * n) * p.hit * 1.4; p.jolt[1] = (-p.hx * n + p.hy * c) * p.hit * 1.4; s.slide = p.jolt; } else s.slide = null; const at = poses.rows + row; m.update(dt, s, moves.image.data, at * ROW); dirty(at); p.ph = m.phase; p.ra = p.rb = at; p.rf = 0;
  }
  const place3 = (p) => { if (p.pitch || p.roll) M.makeRotationFromEuler(E.set(p.roll || 0, -(p.pitch || 0), p.heading)); else M.makeRotationZ(p.heading); return M.setPosition(p.x, p.y, p.z); };
  function put(p, dt, dist, row = -1, rank = 0) {
    const q = stock.level(p, dist, rank); if (p.q !== q) { if (p.q !== undefined && p.on > last.t - 0.5) { p.q0 = p.q; p.mix = 1; } p.q = q; } p.on = last.t; if (p.mix > 0) p.mix = Math.max(0, p.mix - dt * 3.4); const gone = inWay(p, dt), mix = gone > 0 ? 0 : p.mix || 0; if (row < 0) { p.live = null; poses.place(p, dt); } else alive(p, dt, row);
    if (row < 0) place3(p); else M.makeRotationZ(p.heading).setPosition(p.x, p.y, p.z); if (gone < 1) stock.show(p, q, M, p.ra, p.rb, p.rf, mix || gone); if (mix > 0) stock.show(p, p.q0, M, p.ra, p.rb, p.rf, -mix); if (gone < 0.6) stock.shade(p, M, p.rf < 0.5 ? p.ra : p.rb, q < stock.FAR); // the old level holds the dots the new one leaves free
  }
  // underground there is no sun: a soft shadow under everybody keeps them on the floor
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; { const g = bc.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,.82)'); q.addColorStop(0.35, 'rgba(0,0,0,.5)'); q.addColorStop(0.7, 'rgba(0,0,0,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const feetM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), color: 0, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), feetM, 90); feet.frustumCulled = false; feet.count = 0; feet.renderOrder = 3; feet.visible = false; group.add(feet, company.group, distant.group); const FM = new THREE.Matrix4(), FS = new THREE.Vector3(); let nf = 0;
  const under = (x, y, z, h, sit) => { if (nf >= 90) return; feet.setMatrixAt(nf++, FM.makeRotationZ(h).scale(FS.set(sit ? 1.05 : 0.78, 0.7, 1)).setPosition(x + Math.cos(h) * (sit ? 0.25 : 0.03), y + Math.sin(h) * (sit ? 0.25 : 0.03), z + 0.012)); };
  let dark = false, dt = 0; const EDGE = low ? 90 : 150, SHOWN = low ? 14 : 34;
  /** One person of this frame: near ones wait until it is known who is closest, the others are drawn at once. Whoever stands beside the picture may still throw his shadow into it. */
  function draw(p) {
    p.at = last.t; const e = last.eye, d = Math.hypot(p.x - e.x, p.y - e.y); if (d > EDGE || (d < 0.5 && !me.selfie)) { p.eye = 1e9; return; } SP.center.set(p.x, p.y, p.z + 0.9); SP.radius = d < 14 ? 3.5 : 1.3; stock.want(p.look, d); p.eye = d;
    if (FR.intersectsSphere(SP)) { if ((still || dark) && d < 24 && !p.pitch) under(p.x, p.y, p.z, p.heading, T[p.move]?.sit); p.seen = last.t; if (d < CLOSE) near.push(p); else put(p, dt, d, -1, 99); } else { p.live = null; poses.place(p, dt); if (d < 60 && !still) stock.shade(p, place3(p), p.ra, false); }
  }
  /** The crowd at the end of the street wears the same clothes as everybody else. */
  function crowdFar() {
    const mesh = distant.group.children[0]; if (low || !stock.far || !mesh || still) return; mesh.visible = false; for (const o of distant.list) {
      if (!o.on || o.gone >= 1 || o.x == null) continue; SP.center.set(o.x, o.y, o.z + 0.9); SP.radius = 1.3; if (!FR.intersectsSphere(SP)) continue; const p = (o.who ||= { move: 'walk', luck: -1, way: '' }); if (p.luck !== o.luck) { p.luck = p.r = o.luck; p.way = ''; const i = turn.length ? turn[Math.floor(o.luck * 997) % turn.length] : plain[0], L = LOOKS[i]; p.look = i; p.set = i * SETS + (Math.floor(o.luck * 9973) % SETS); p.build = L.build; p.female = !!L.female; p.h = (L.female ? 0.90 : 0.965) + ((o.luck * 53) % 1) * 0.09; p.ph = o.ph; }
      p.speed = o.v; poses.place(p, dt); M.makeRotationZ(o.a + (o.d < 0 ? Math.PI : 0)).setPosition(o.x, o.y, o.z); stock.dot(M, p.rf < 0.5 ? p.ra : p.rb, p.look, p.set, p.h, o.gone);
    }
  }
  const byEye = (a, b) => a.eye - (a.folk ? 6 : 0) - b.eye + (b.folk ? 6 : 0), held = (p) => { if (p.eye > SHOWN || p.seen !== last.t) return; const d = p.d; p.d = p.eye; company.gear.one(p, SHOWN); p.d = d; };
  const api = {
    group, walkers, riders, scenes, company, distant, stock, others: [], head: Object.assign([headOf(false, 'm'), headOf(true, 'm')], { f: [headOf(false, 'f'), headOf(true, 'f')] }), make: (s = rnd(), pickLook = null) => person(s, pickLook, true), moves: T, SIT, dress, YOU, get ready() { return stock.ready; }, own,
    update(ctx, inside) {
      last = ctx; still = inside; pose(ctx.dt); if (!inside) { scenes.update(ctx); walkers.still = scenes.list; walkers.update(ctx); distant.update(ctx.dt); } else distant.group.visible = false; riders.update(ctx.dt); },
    /** You do not walk through people: both give way, who sits stays put. Whoever is run into stumbles aside, looks round and, if it was hard, stops and complains. q = [x, y] of the player, changed in place. */
    bump(q, r) {
      for (let k = 0; k < 2; k++) for (const p of k ? scenes.list : walkers.list) {
        const dx = q[0] - p.x, dy = q[1] - p.y; if (dx > 0.7 || dx < -0.7 || dy > 0.7 || dy < -0.7 || p.fixed || Math.abs(me.z - p.z) > 1) continue; const d = Math.hypot(dx, dy) || 0.01, over = r + 0.2 - d; if (over <= 0) continue; const own = p.seat ? 0 : k ? 0.3 : 0.45;
        q[0] += (dx / d) * over * (1 - own); q[1] += (dy / d) * over * (1 - own); if (!own) continue; p.x -= (dx / d) * over * own; p.y -= (dy / d) * over * own; const v = me.speed; if (p.hit > 0.3) continue; me.shove?.(dx / d, dy / d, Math.min(v, -(me.vx * dx + me.vy * dy) / d) + 0.4 * (p.speed || 0) * Math.max(0, (Math.cos(p.heading) * dx + Math.sin(p.heading) * dy) / d), p); if (k || v < 0.8) continue;
        p.hit = clamp(v * 0.3, 0.35, 1.35); p.hx = -(dx / d) * Math.min(2.6, v * 0.8); p.hy = -(dy / d) * Math.min(2.6, v * 0.8); if (v > 2.6 && !(p.mad > 0)) p.mad = 1.4 + p.r * 1.6;
      }
    },
    /** Fills the crowd's instances and lets bodies come and go; called when everything that moves has been placed, right before the picture. */
    place(r = null) {
      if (r) known(r); if (!last) return; const ctx = last, cam = ctx.camera; dt = ctx.dt; dark = (env?.night || 0) > 0.3; nf = 0; if (poses.step(low ? 1.5 : 2)) for (const [a, n] of poses.fresh) for (let i = 0; i < n; i++) dirty(a + i); poses.fresh.length = 0;
      renew(now()); stock.begin(); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FR.setFromProjectionMatrix(VP);
      if (!still) { for (const p of walkers.list) { p.street = true; draw(p); } for (const p of scenes.list) draw(p); } const R1 = riders.gather(); for (const p of R1) draw(p); for (const L of api.others) for (const p of L) if (!still || p.under) draw(p);
      near.sort(byEye); live = 0; for (let i = 0; i < near.length; i++) { const p = near[i], full = live < MAX && p.eye < REACH && !p.f && !p.pitch && !p.table; put(p, dt, p.eye, full ? live++ : -1, i); } near.length = 0; crowdFar();
      company.begin(dt); if (!still) for (const p of walkers.list) if (p.with) { company.move(p, dt); if (p.d < (low ? 34 : 62) && !(p.gone > 0.5) && p.ra >= 0) company.draw(p); } for (const p of R1) held(p); for (const L of api.others) for (const p of L) if (!still || p.under) held(p);
      const f = own.body; if (f) { const seen = own.mesh.visible, eye = own.mesh.material !== UNSEEN; if (f.more) { f.more.o.visible = seen; f.more.o.material = eye && f.m.U.uNoHead.value < 0.5 ? f.more.m.mat : UNSEEN; } if (self.phone && seen && eye) { self.x = me.x; self.y = me.y; self.z = me.z; self.heading = me.heading; self.ra = self.rb = OWN; self.rf = 0; self.move = 'text'; company.gear.one(self, 1); } } company.end();
      if ((still || dark) && !me.first) under(me.x, me.y, me.z, me.heading, me.seat); feet.count = nf; feet.visible = nf > 0; if (nf) feet.instanceMatrix.needsUpdate = true;
      const H = renderer?.domElement?.height || 720; stock.end(still); stock.tick(renderer, turn, Math.min(9, H / (2 * Math.tan((cam.fov * Math.PI) / 360) * 230)));
    },
  };
  dress(prefs.me); return api;
}
