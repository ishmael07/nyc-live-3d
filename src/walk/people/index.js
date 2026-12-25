// People: your own figure, everybody who walks the sidewalks, and those who sit or stand in stations and vehicles.
import { crew } from '../play/jobs/looks.js';
import * as THREE from 'three';
import { createWork } from '../work.js';
import * as R from './rig.js';
import { personMaterial, geometry, crowdOf, boneTexture, colourTexture, clothTexture, WIDTH } from './skin.js';
import { crowd, wardrobe, YOU } from './cast.js';
import { createWalkers } from './walkers.js';
import { createRiders } from './riders.js';
import { createMotion } from './motion.js';
import { createScenes } from './scenes.js';
import { createCrowd } from './crowd.js';
import { createCompany } from './company.js';
import { heat } from './places.js';
import { coarse } from '../gfx/split.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export { YOU };
// ---------------------------------------------------------------- the table of motions for the crowd: every row is one pose of all bones
const arm = (P, a, b, c, d, e = d) => { const D = Math.PI / 180, B = R.B; for (const [s, A, F, on] of [[1, B.armR, B.foreR, a], [-1, B.armL, B.foreL, b]]) if (on) { P[A * 3] = s * 8 * D; P[A * 3 + 1] = -c * D; P[A * 3 + 2] = s * 6 * D; P[F * 3] = 0; P[F * 3 + 1] = -d * D; P[F * 3 + 2] = s * e * D; } return P; }; // right, left arm: how far the upper arm is raised, the elbow bent, the hand turned in
const GAIT = 32, REST = 60, T = {}, KINDS = [
  ['walk', GAIT, (p, P) => R.gait('walk', p, P)], ['stroll', GAIT, (p, P) => R.gait('walk', p, P, { sway: 1.45, arm: 2, size: 0.94 })], ['text', GAIT, (p, P) => R.phone(R.gait('walk', p, P, { size: 0.84 }))], ['pocket', GAIT, (p, P) => R.pockets(R.gait('walk', p, P, { size: 0.92 }))], ['bag', GAIT, (p, P) => R.bag(R.gait('walk', p, P, { sway: 1.35 }))], ['run', GAIT, (p, P) => R.gait('run', p, P)],
  ['stand', REST, (p, P) => R.still(p * 30, P)], ['read', REST, (p, P) => R.phone(R.still(p * 30, P, { look: 2 }))], ['cold', REST, (p, P) => R.pockets(R.still(p * 30, P, { look: 24 }))], ['hold', REST, (p, P) => R.hold(R.still(p * 30, P, { lean: 0.5 }))], ['sit', REST, (p, P) => R.sit(p * 30, P)], ['talk', REST, (p, P) => R.talk(R.still(p * 30, P, { look: 3 }), p * 30)], ['listen', REST, (p, P) => R.listen(R.still(p * 30, P, { look: 3 }), p * 30)], ['work', REST, (p, P) => R.work(R.still(p * 30, P, { look: 0, lean: 0.4 }), p * 30)], ['sitread', REST, (p, P) => { R.sit(p * 30, P); return R.phone(P); }], ['ride', GAIT, (p, P, d, at) => R.ride(p, P, d, at), true], ['foot', 1, (p, P, d, at) => R.ride(0.75, P, d, at, true), true],
  ['photo', REST, (p, P) => arm(R.still(p * 30, P, { look: 1, lean: 0.5 }), 1, 1, 66, 62, 20)], ['push', GAIT, (p, P) => arm(R.gait('walk', p, P, { size: 0.9 }), 1, 1, 24, 34, 4)], ['leash', GAIT, (p, P) => arm(R.gait('walk', p, P, { size: 0.9 }), 1, 0, 12, 34, 2)], ['sip', REST, (p, P) => R.bag(R.still(p * 30, P, { look: 2 }))],
], CUP = { walk: 'bag', stroll: 'bag', pocket: 'bag', bag: 'bag', stand: 'sip', cold: 'sip' }, BAKED = { photo: 1, push: 1, leash: 1 }, PHONE = { text: 1, read: 1, sitread: 1, photo: 1 }; // motions the engine for people close to you does not know; hands that hold a phone
const headOf = (down) => { const P = R.pose(), up = R.ride(0.75, P, new Float32Array(R.N * 12), 0, down), a = R.where(R.B.head, 0.012, 0, 1.66), b = R.where(R.B.head, 0.112, 0, 1.66); return { x: a[0], y: a[1], z: a[2] + up, pitch: -Math.atan2(b[2] - a[2], b[0] - a[0]) }; }; // where a rider's head is, for the helmet
let rows = 0; for (const [k, n] of KINDS) { T[k] = { at: rows, n, sit: k.startsWith('sit') }; rows += n; }
const SIT = 0.46; // how far the hips come down on a seat
const LIVE = 16, ROW = WIDTH * 4; // the last rows belong to the people closest to you, who are worked out anew in every frame
function bake() { const d = new Float32Array((rows + LIVE) * ROW), P = R.pose(); for (const [k, n, f, whole] of KINDS) for (let i = 0; i < n; i++) { const at = (T[k].at + i) * WIDTH * 4; if (whole) f(i / n, P, d, at); else { f(i / n, P); R.solve(P, d, at, true); } } return boneTexture(rows + LIVE, d); }

export function createPeople({ streets, me, quality, view, traffic, prefs, env, stand, tunnel, vehicles, inside }) {
  const low = quality === 'low', group = new THREE.Group(), worker = createWork(() => new Worker(new URL('./people.worker.js', import.meta.url), { type: 'module' })), wait = new Map(); let id = 0, last = null, still = false; worker.onmessage = ({ data }) => { wait.get(data.id)?.(data.m); wait.delete(data.id); };
  const build = (look, size) => new Promise((ok) => { wait.set(++id, ok); worker.postMessage({ id, look, size }); }), M = new THREE.Matrix4(), rnd = rng((Date.now() % 1e9) + 7), cloth = clothTexture(low ? 256 : 512, (n) => new Promise((ok) => { wait.set(++id, ok); worker.postMessage({ id, cloth: n }); }));
  // ---------------------------------------------------------------- you
  // Two bodies: one of 65,000 triangles for every day, and one three times as fine that is built only when the camera of the phone is turned on you and thrown away half a minute after
  const bones = boneTexture(1), own = { mesh: null, body: null, fine: null, look: -1, h: 1, move: createMotion({ seed: 0.4 }), frame: null, wait: false, till: 0 }, car = { P: null, x: 0, y: 0, h: 0, v: 0, a: 0, b: 0 }, body = {}, strideW = R.stride('walk'), strideR = R.stride('run');
  const DAY = low ? { body: 0.02, fine: 0.009, hair: 3 } : { body: 0.017, fine: 0.0068, hair: 3 }, SELF = low ? { body: 0.0125, fine: 0.006, hair: 3 } : { body: 0.0095, fine: 0.0043, hair: 6 }, UNSEEN = new THREE.MeshBasicMaterial({ visible: false, colorWrite: false }); // for the eye not there, for the sun still there
  function figure(g, Y) {
    const c = crowdOf(g, 1), h = Y.look.female ? 0.955 : 1; c.instanceCount = 1; c.attributes.aAnim.setXYZW(0, 0, 0, 0, 0); c.attributes.aBody.setXYZW(0, h, 1, 0, 0);
    const m = personMaterial(bones, colourTexture([Y.cols]), { fine: true, cloth }), o = new THREE.InstancedMesh(c, m.mat, 1); o.setMatrixAt(0, M.identity()); o.customDepthMaterial = m.depth; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.userData.shadowGeometry = coarse(c, low ? 0.05 : 0.036); group.add(o); return { o, m, g };
  }
  const strip = (q) => { if (!q) return null; group.remove(q.o); q.o.geometry.dispose(); q.m.mat.dispose(); q.o.dispose(); return null; };
  async function dress(i) {
    i = clamp(Math.round(i) || 0, 0, YOU.length - 1); if (own.look === i) return; own.look = i; const Y = YOU[i], g = geometry(await build(Y.look, DAY)); if (own.look !== i) return g.dispose(); strip(own.body); own.fine = strip(own.fine); own.body = figure(g, Y); own.h = own.move.h = Y.look.female ? 0.955 : 1; own.mesh = own.body.o;
  }
  /** The body for a portrait: asked for when the camera turns on you, shown as soon as it is there. */
  async function portrait(t) {
    if (me.selfie) { own.till = t + 30; if (own.fine || own.wait || !own.body) return; own.wait = true; const i = own.look, g = geometry(await build(YOU[i].look, SELF)); own.wait = false; if (own.look === i && last && last.t < own.till) own.fine = figure(g, YOU[i]); else g.dispose(); } else if (own.fine && t > own.till) own.fine = strip(own.fine);
  }
  const flat = () => 0, street = (x, y, z) => inside.world.height(x, y, z);
  function pose(dt) {
    const S = inside.state, V = S?.kind === 'car' || S?.kind === 'bus' ? S.P : null, phone = !me.selfie && !!stand?.(), off = wrap(me.yaw - me.heading), free = !me.first && !me.selfie; if (own.frame !== (V ? S.tr || S.b : null)) { own.frame = V ? S.tr || S.b : null; own.move.reset(); car.P = null; }
    body.speed = me.speed; body.vz = me.vz; body.mode = me.mode; body.seat = me.seat; body.first = me.first; body.busy = me.selfie || phone; body.style = me.selfie ? 'selfie' : phone ? 'phone' : ''; body.look = free && Math.abs(off) < 2.3 ? off : 0; body.pitch = free ? me.pitch + 0.1 : me.first ? me.pitch * 0.5 : 0;
    if (me.act && !me.selfie && !phone) body.style = me.act; // the hands do what a part of the game says: at a wheel, up for a cab
    if (me.selfie && last?.camera) { const c = last.camera.position, dx = c.x - me.x, dy = c.y - me.y; body.look = clamp(wrap(Math.atan2(dy, dx) - me.heading), -0.6, 0.6); body.pitch = clamp(Math.atan2(c.z - me.z - 1.64 * own.h, Math.hypot(dx, dy)), -0.4, 0.4); } // into the lens
    if (V) { // feet stand on the floor of the vehicle, the body gives when it brakes and turns
      if (car.P) { const d = Math.max(dt, 1e-3), v = Math.min(40, ((V.x - car.x) * Math.cos(V.h) + (V.y - car.y) * Math.sin(V.h)) / d), a0 = car.v; car.v += (v - car.v) * damp(5, dt); car.a += (clamp((car.v - a0) / d, -4, 4) - car.a) * damp(6, dt); car.b += (clamp(car.v * (wrap(V.h - car.h) / d), -4, 4) - car.b) * damp(5, dt); } car.P = V; car.x = V.x; car.y = V.y; car.h = V.h;
      const h = me.heading - V.h, c = Math.cos(h), s = Math.sin(h); body.x = S.u; body.y = S.v; body.z = 0; body.heading = h; body.ground = flat; body.slide = [-(car.a * c + car.b * s), -(-car.a * s + car.b * c)];
    } else { body.x = me.x; body.y = me.y; body.z = me.z; body.heading = me.heading; body.ground = street; body.slide = null; }
    own.move.update(dt, body, bones.image.data, 0); bones.needsUpdate = true; portrait(last?.t || 0); if (!own.body) return; const q = me.selfie && own.fine ? own.fine : own.body, o = q.o, b = o.geometry.attributes.aBody; if (own.mesh !== o) { own.mesh.visible = false; own.mesh = o; } if (b.getZ(0) !== +phone) { b.setZ(0, +phone); b.needsUpdate = true; }
    // in first person one sees oneself only when looking down; the shadow stays
    const only = me.first && !me.selfie; if (!only || me.pitch < -0.32) own.bare = true; else if (me.pitch > -0.26) own.bare = false; o.material = own.bare ? q.m.mat : UNSEEN; o.visible = !me.camNear || me.selfie; q.m.U.uNoHead.value = only ? 1 : 0; M.makeRotationZ(me.heading).setPosition(me.x, me.y, me.z); o.setMatrixAt(0, M); o.instanceMatrix.needsUpdate = true;
  }
  // ---------------------------------------------------------------- everybody else
  const month = new Date().getMonth(), LOOKS = crowd(month).slice(0, low ? 8 : 16).concat(crew(month)), SETS = low ? 10 : 14, r0 = rng(4242), table = LOOKS.flatMap((l) => wardrobe(l, SETS, r0)), moves = bake(), mats = personMaterial(moves, colourTexture(table), { fine: !low, cloth });
  // the last level: 600 triangles for somebody 25 pixels high (plain.js)
  const LOD = low ? [[{ body: 0.026, fine: 0.012 }, 9], [{ body: 0.05, fine: 0.028 }, 25], [{ body: 0.075, fine: 0.045, plain: 1 }, 1e9]] : [[{ body: 0.017, fine: 0.0068, hair: 3 }, 6], [{ body: 0.038, fine: 0.0149 }, 13], [{ body: 0.05, fine: 0.028 }, 28], [{ body: 0.075, fine: 0.045, plain: 1 }, 1e9]], CAP = low ? [16, 40, 60] : [16, 40, 70, 150], LAST = LOD.length - 1;
  const cut = (l) => (l.female ? 1 : 0) + (/coat|parka/.test(l.top) || l.long || l.bottom === 'skirt' ? 2 : 0) + (l.bottom === 'shorts' ? 4 : 0), TWIN = LOOKS.map((l) => LOOKS.findIndex((q) => cut(q) === cut(l))), sets = LOOKS.map(() => LOD.map(() => null)), asked = new Set(); let ready = 0; // far away the outline is enough: one shape for each kind, everybody in their own colours, and few calls to draw them
  async function level_(i, q) {
    const c = crowdOf(geometry(await build(LOOKS[i], LOD[q][0])), CAP[q]); c.instanceCount = 0; const o = new THREE.InstancedMesh(c, mats.mat, CAP[q]); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.customDepthMaterial = mats.depth; o.castShadow = q < LAST; if (o.castShadow) o.userData.shadowGeometry = coarse(c, (low ? [0.04, 0.09] : [0.024, 0.04, 0.07])[q]); /* a crowd throws shadows with a fifth of its triangles */ o.receiveShadow = true; o.frustumCulled = false; o.count = 0; group.add(o); sets[i][q] = o; ready++;
  }
  (async () => { await dress(prefs.me); for (let q = LAST; q > 0; q--) for (let i = 0; i < LOOKS.length; i++) if (!LOOKS[i].duty && (q < LAST || TWIN[i] === i)) await level_(i, q); })();
  const called = new Set(), onDuty = async (i) => { if (called.has(i)) return; called.add(i); for (let q = LAST; q > 0; q--) if (q < LAST || TWIN[i] === i) await level_(i, q); }; // police and their like are built when the first of them is wanted
  const finest = (i) => { if (asked.has(i) || !sets[i][1]) return; asked.add(i); level_(i, 0); }; // the finest bodies are heavy: each is made when somebody who looks like that comes near
  /** Which colours are taken: nobody is given the clothes, the face and the hair of somebody who is about. */
  const owner = new Array(table.length).fill(null), taken = (k) => { const o = owner[k]; return !!o && !o.dead && now() - o.at < 6; }, now = () => last?.t || 0, crowded = LOOKS.map(() => 0);
  /** A new person: what they look like is fixed, where they are and what they do changes. */
  const make = (s = rnd(), pickLook = null) => {
    const r = rng(Math.floor(s * 2e9) + 11); r(); const good = LOOKS.map((l, i) => i).filter((i) => LOOKS[i].duty === pickLook?.duty && (!pickLook || pickLook(LOOKS[i]))), of = good.length ? good : LOOKS.map((l, i) => i).filter((i) => !LOOKS[i].duty), one = of[Math.floor(r() * of.length)], two = of[Math.floor(r() * of.length)]; for (let i = 0; i < LOOKS.length; i++) { crowded[i] = 0; for (let k = 0; k < SETS; k++) if (taken(i * SETS + k)) crowded[i]++; }
    const look = crowded[two] < crowded[one] ? two : one, L = LOOKS[look], h = (L.duty && onDuty(look), L.female ? 0.90 : 0.965) + r() * 0.09, k0 = Math.floor(r() * SETS); let set = look * SETS + k0; for (let k = 0; k < SETS; k++) { const q = look * SETS + ((k0 + k) % SETS); if (!taken(q)) { set = q; break; } }
    const u = r(), cup = !L.bag || L.bag === 'backpack' ? u > 0.86 : false, p = { look, set, h, wide: 0.96 + r() * 0.08, ph: r(), move: 'stand', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, r: r(), female: !!L.female, cup, at: now(), style: L.bag === 'tote' ? 'bag' : u < 0.19 ? 'text' : u < 0.36 && L.top !== 'tee' && L.top !== 'shirt' ? 'pocket' : L.female ? 'stroll' : 'walk' }; owner[set] = p; return p;
  };
  const walkers = createWalkers({ streets, me, make, traffic, low, env, sight: (...l) => inside?.world?.clear?.(...l) ?? streets.clear(...l) }), scenes = createScenes({ streets, me, make, low, hours: walkers.hours, env, ground: walkers.ground, heat }), company = createCompany({ low, height: streets.height }), distant = createCrowd({ streets, me, walkers, low }), riders = createRiders({ make, me, low, tunnel, vehicles, inside, moves: T }), cnt = LOOKS.map(() => LOD.map(() => 0)), FR = new THREE.Frustum(), VP = new THREE.Matrix4(), SP = new THREE.Sphere(), E = new THREE.Euler(0, 0, 0, 'ZYX');
  /** People in the lens, or right between the camera and the player, step out of the picture within a sixth of a second and come back the same way. Nobody stays half see-through. */
  const blocks = (p) => { const c = last.camera.position, dx = me.x - c.x, dy = me.y - c.y, L = Math.hypot(dx, dy), ax = p.x - c.x, ay = p.y - c.y, d = Math.hypot(ax, ay), k = p.hid ? 1.18 : 1; if (Math.abs(p.z - me.z) > 1.5) return false; if (d < 0.78 * k) return true; if (me.first || L < 1) return false; const t = (ax * dx + ay * dy) / L, side = Math.abs(ax * dy - ay * dx) / L; return t > -0.2 && t < Math.min(L - 0.7, 1.9 * k) && side < (0.24 + 0.16 * t) * k; };
  const inWay = (p, dt) => { p.hid = p.leave || blocks(p) || !!me.lens?.(p); const g = p.gone || 0; return (p.gone = p.hid ? Math.min(1, g + dt * 6) : Math.max(0, g - dt * 6)); };
  const near = [], MAX = low ? 5 : LIVE, REACH = low ? 9 : 15, CLOSE = low ? 24 : 20; let liveRows = 0, sent = false; moves.onUpdate = () => { sent = true; }; // the first time the whole table goes out, then only the rows that changed
  /** The full engine for somebody close: planted feet, weight, kerbs. */
  function alive(p, dt, row) {
    let m = p.live; if (!m) { m = p.live = createMotion({ h: p.h, wide: p.wide, seed: p.r * 6, sway: p.move === 'stroll' || p.move === 'bag' ? 1.4 : 1 }); m.phase = p.ph; } const s = m.s || (m.s = {}); s.x = p.x; s.y = p.y; s.z = p.z; s.heading = p.heading; s.speed = p.speed; s.mode = ''; s.seat = T[p.move].sit; s.style = p.act === 'sip' ? 'bag' : p.act; s.ground = p.street ? streets.height : null; const d = Math.hypot(me.x - p.x, me.y - p.y); // eyes on you when you come close
    s.look = d < 2.6 && p.r > 0.35 ? wrap(Math.atan2(me.y - p.y, me.x - p.x) - p.heading) : 0; if (Math.abs(s.look) > 1.3) s.look = 0; const pal = p.lead || p.pal; if (!s.look && pal && !pal.dead && Math.sin(last.t * 0.55 + p.r * 9) > 0.25) { s.look = wrap(Math.atan2(pal.y - p.y, pal.x - p.x) - p.heading); if (Math.abs(s.look) > 1.75) s.look = 0; else s.look = clamp(s.look, -1.1, 1.1); } // friends look at each other while they walk
    if (p.hit > 0) { const c = Math.cos(p.heading), n = Math.sin(p.heading); p.jolt ||= [0, 0]; p.jolt[0] = (p.hx * c + p.hy * n) * p.hit * 1.4; p.jolt[1] = (-p.hx * n + p.hy * c) * p.hit * 1.4; s.slide = p.jolt; } else s.slide = null; m.update(dt, s, moves.image.data, (rows + row) * ROW); p.ph = m.phase;
  }
  const FINE = low ? [4, 14] : [2, 10]; // in a crowd only the first few have every finger, however many stand around you
  let look = 0; const room = (q) => sets[look][q] && cnt[look][q] < CAP[q];
  function level(p, dist, rank) { // whoever has a level keeps it a little longer, so that nobody flickers between two
    const was = p.q ?? -1, d = (q) => LOD[q][1] * (was >= 0 && was <= q ? 1.07 : 1); let q = rank < FINE[0] + (was === 0 ? 1 : 0) ? 0 : rank < FINE[1] + (was === 1 ? 2 : 0) ? 1 : Math.min(2, LAST); look = p.look; if (q === 0 && dist < LOD[0][1] * 1.7) finest(look); while (q < LAST && (dist > d(q) || !room(q))) q++; if (q === LAST) look = TWIN[look]; return room(q) ? q : -1;
  }
  function show(p, q, a, b, f, w) { look = q === LAST ? TWIN[p.look] : p.look; if (!room(q)) return; const o = sets[look][q], i = cnt[look][q]++, g = o.geometry.attributes, k = p.act || p.move; g.aAnim.setXYZW(i, a, b, f, p.set); g.aBody.setXYZW(i, p.h, p.wide, PHONE[k] ? 1 : p.cup && (k === 'bag' || k === 'sip') ? 2 : 0, w); o.setMatrixAt(i, M); }
  function put(p, dt, dist, row = -1, rank = 0) {
    const q = level(p, dist, rank); if (q < 0) return; if (p.q !== q) { if (p.q !== undefined && p.on > last.t - 0.5) { p.q0 = p.q; p.mix = 1; } p.q = q; } p.on = last.t; if (p.mix > 0) p.mix = Math.max(0, p.mix - dt * 3.4); const gone = inWay(p, dt), mix = gone > 0 ? 0 : p.mix || 0; p.act = (p.cup && CUP[p.move]) || p.move; let a, b, f;
    if (row < 0) { p.live = null; const t = T[p.act]; if (!p.table) p.ph = (p.ph + (t.n === GAIT ? (p.speed * dt) / ((p.move === 'run' ? strideR : strideW) * p.h) : dt / 30)) % 1; if (p.ph < 0) p.ph += 1; const v = p.ph * t.n, i = Math.floor(v) % t.n; a = t.at + i; b = t.at + ((i + 1) % t.n); f = v - Math.floor(v); } else { alive(p, dt, row); a = b = rows + row; f = 0; }
    if (row < 0 && (p.pitch || p.roll)) M.makeRotationFromEuler(E.set(p.roll || 0, -(p.pitch || 0), p.heading)); else M.makeRotationZ(p.heading); M.setPosition(p.x, p.y, p.z); show(p, q, a, b, f, mix || gone); if (mix > 0) show(p, p.q0, a, b, f, -mix); // the old level holds the dots the new one leaves free
  }
  // underground there is no sun: a soft shadow under everybody keeps them on the floor
  const bc = document.createElement('canvas'); bc.width = bc.height = 64; { const g = bc.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(0,0,0,.82)'); q.addColorStop(0.35, 'rgba(0,0,0,.5)'); q.addColorStop(0.7, 'rgba(0,0,0,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const feetM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), color: 0, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), feetM, 90); feet.frustumCulled = false; feet.count = 0; feet.renderOrder = 3; feet.visible = false; group.add(feet, company.group, distant.group); const FM = new THREE.Matrix4(), FS = new THREE.Vector3(); let nf = 0;
  const under = (x, y, z, h, sit) => { if (nf >= 90) return; feet.setMatrixAt(nf++, FM.makeRotationZ(h).scale(FS.set(sit ? 1.05 : 0.78, 0.7, 1)).setPosition(x + Math.cos(h) * (sit ? 0.25 : 0.03), y + Math.sin(h) * (sit ? 0.25 : 0.03), z + 0.012)); };
  const api = {
    group, walkers, riders, scenes, company, distant, others: [], head: [headOf(false), headOf(true)], make, moves: T, SIT, dress, YOU, get ready() { return ready; }, own,
    update(ctx, inside) {
      last = ctx; still = inside; pose(ctx.dt); if (!inside) { scenes.update(ctx); walkers.still = scenes.list; walkers.update(ctx); distant.update(ctx.dt); } else distant.group.visible = false; riders.update(ctx.dt); },
    /** You do not walk through people: both give way, who sits stays put. Whoever is run into stumbles aside, looks round and, if it was hard, stops and complains. q = [x, y] of the player, changed in place. */
    bump(q, r) {
      for (let k = 0; k < 2; k++) for (const p of k ? scenes.list : walkers.list) {
        const dx = q[0] - p.x, dy = q[1] - p.y; if (dx > 0.7 || dx < -0.7 || dy > 0.7 || dy < -0.7 || p.fixed || Math.abs(me.z - p.z) > 1) continue; const d = Math.hypot(dx, dy) || 0.01, over = r + 0.2 - d; if (over <= 0) continue; const own = p.seat ? 0 : k ? 0.3 : 0.45;
        q[0] += (dx / d) * over * (1 - own); q[1] += (dy / d) * over * (1 - own); if (!own) continue; p.x -= (dx / d) * over * own; p.y -= (dy / d) * over * own; const v = me.speed; if (k || v < 0.8 || p.hit > 0.3) continue;
        p.hit = clamp(v * 0.3, 0.35, 1.35); p.hx = -(dx / d) * Math.min(2.6, v * 0.8); p.hy = -(dy / d) * Math.min(2.6, v * 0.8); if (v > 2.6 && !(p.mad > 0)) p.mad = 1.4 + p.r * 1.6;
      }
    },
    /** Fills the crowd's instances; called when everything that moves has been placed. */
    place() {
      if (!last) return; const ctx = last, inside = still, dt = ctx.dt; nf = 0; for (const c of cnt) c.fill(0); VP.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); FR.setFromProjectionMatrix(VP); const e = ctx.eye;
      const draw = (p) => { p.at = last.t; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > (low ? 90 : 150) || (d < 0.5 && !me.selfie)) return; SP.center.set(p.x, p.y, p.z + 0.9); SP.radius = d < 14 ? 3.5 : 1.3; if (FR.intersectsSphere(SP)) { if (inside && d < 24 && !p.pitch) under(p.x, p.y, p.z, p.heading, T[p.move].sit); p.eye = d; if (d < CLOSE) near.push(p); else put(p, dt, d, -1, 99); } else { p.live = null; const t = T[p.move]; if (t.n === GAIT && !p.table) p.ph = (p.ph + (p.speed * dt) / (strideW * p.h)) % 1; } };
      company.begin(dt); if (!inside) for (const p of walkers.list) { p.street = true; draw(p); if (p.with) { company.move(p, dt); if (p.d < (low ? 34 : 62) && !(p.gone > 0.5)) company.draw(p); } } company.end(); if (!inside) for (const p of scenes.list) draw(p); for (const p of riders.gather()) draw(p); for (const L of api.others) for (const p of L) if (!inside || p.under) draw(p);
      near.sort((a, b) => a.eye - b.eye); liveRows = 0; for (let i = 0; i < near.length; i++) { const p = near[i], live = liveRows < MAX && p.eye < REACH && !p.f && !p.pitch && !p.table && !BAKED[p.move]; put(p, dt, p.eye, live ? liveRows++ : -1, i); } near.length = 0; if (liveRows) { if (sent) for (let i = 0; i < liveRows; i++) moves.addUpdateRange((rows + i) * ROW, ROW); moves.needsUpdate = true; }
      if (inside && !me.first) under(me.x, me.y, me.z, me.heading, me.seat); feet.count = nf; feet.visible = nf > 0; if (nf) feet.instanceMatrix.needsUpdate = true;
      sets.forEach((s, i) => s.forEach((o, q) => { if (!o) return; const n = cnt[i][q]; o.count = n; o.geometry.instanceCount = n; o.visible = n > 0; if (!n) return; for (const a of [o.instanceMatrix, o.geometry.attributes.aAnim, o.geometry.attributes.aBody]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } })); // only what is in use goes out
    },
  };
  return api;
}
