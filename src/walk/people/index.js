// People: your own figure, everybody who walks the sidewalks, and those who sit or stand in stations and vehicles.
import * as THREE from 'three';
import Builder from './people.worker.js?worker';
import * as R from './rig.js';
import { personMaterial, geometry, crowdOf, boneTexture, colourTexture, WIDTH } from './skin.js';
import { crowd, colours, YOU } from './cast.js';
import { createWalkers } from './walkers.js';
import { createRiders } from './riders.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
export { YOU };
// ---------------------------------------------------------------- the table of motions for the crowd: every row is one pose of all bones
const GAIT = 32, REST = 60, T = {}, KINDS = [
  ['walk', GAIT, (p, P) => R.gait('walk', p, P)], ['stroll', GAIT, (p, P) => R.gait('walk', p, P, { sway: 1.45, arm: 2, size: 0.94 })], ['text', GAIT, (p, P) => R.phone(R.gait('walk', p, P, { size: 0.84 }))], ['pocket', GAIT, (p, P) => R.pockets(R.gait('walk', p, P, { size: 0.92 }))], ['bag', GAIT, (p, P) => R.bag(R.gait('walk', p, P, { sway: 1.35 }))], ['run', GAIT, (p, P) => R.gait('run', p, P)],
  ['stand', REST, (p, P) => R.still(p * 30, P)], ['read', REST, (p, P) => R.phone(R.still(p * 30, P, { look: 2 }))], ['cold', REST, (p, P) => R.pockets(R.still(p * 30, P, { look: 24 }))], ['hold', REST, (p, P) => R.hold(R.still(p * 30, P, { lean: 0.5 }))], ['sit', REST, (p, P) => R.sit(p * 30, P)], ['sitread', REST, (p, P) => { R.sit(p * 30, P); return R.phone(P); }],
];
let rows = 0; for (const [k, n] of KINDS) { T[k] = { at: rows, n }; rows += n; }
const SIT = 0.46; // how far the hips come down on a seat
function bake() { const d = new Float32Array(rows * WIDTH * 4), P = R.pose(); for (const [k, n, f] of KINDS) for (let i = 0; i < n; i++) { f(i / n, P); R.solve(P, d, (T[k].at + i) * WIDTH * 4, true); } return boneTexture(rows, d); }

export function createPeople({ streets, me, quality, view, traffic, prefs, env, stand, tunnel, vehicles, inside }) {
  const low = quality === 'low', group = new THREE.Group(), worker = new Builder(), wait = new Map(); let id = 0; worker.onmessage = ({ data }) => { wait.get(data.id)?.(data.m); wait.delete(data.id); };
  const build = (look, size) => new Promise((ok) => { wait.set(++id, ok); worker.postMessage({ id, look, size }); }), M = new THREE.Matrix4(), rnd = rng((Date.now() % 1e9) + 7);
  // ---------------------------------------------------------------- you
  const bones = boneTexture(1), P = R.pose(), A = R.pose(), own = { mesh: null, look: -1, ph: 0, w: [1, 0, 0, 0, 0], head: 0, t: 0, lean: 0, h: 1 }, strideW = R.stride('walk'), strideR = R.stride('run'); let ownMat = null;
  async function dress(i) {
    i = clamp(Math.round(i) || 0, 0, YOU.length - 1); if (own.look === i) return; own.look = i; const Y = YOU[i], g = geometry(await build(Y.look, low ? { body: 0.0125, fine: 0.006 } : { body: 0.0115, fine: 0.0043 })); if (own.look !== i) return g.dispose(); const c = crowdOf(g, 1); c.instanceCount = 1; c.attributes.aAnim.setXYZW(0, 0, 0, 0, 0); const h = Y.look.female ? 0.955 : 1; c.attributes.aBody.setXYZW(0, h, 1, 0, 0); own.h = h;
    const m = personMaterial(bones, colourTexture([Y.cols]), { fine: true }), o = new THREE.InstancedMesh(c, m.mat, 1); o.setMatrixAt(0, M.identity()); o.customDepthMaterial = m.depth; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (own.mesh) { group.remove(own.mesh); own.mesh.geometry.dispose(); own.mesh.material.dispose(); } own.mesh = o; ownMat = m; group.add(o);
  }
  const add = (Q, k) => { for (let i = 0; i < P.length; i++) P[i] += Q[i] * k; };
  function pose(dt) {
    const m = me.mode, sit = !!me.seat, v = me.speed / own.h, W = own.w, run = clamp((v - 2.1) / 1.6, 0, 1), go = clamp(v / 0.7, 0, 1), want = sit ? [0, 0, 0, 0, 1] : m === 'jump' ? [0, 0, 0, 1, 0] : [1 - go, go * (1 - run), go * run, 0, 0]; own.t += dt; let sum = 0; for (let i = 0; i < 5; i++) { W[i] += (want[i] - W[i]) * damp(i === 3 ? 12 : 9, dt); sum += W[i]; }
    const size = clamp(v / 1.35, 0.55, 1.12), len = strideW * size * (1 - run) + strideR * clamp(v / 4.6, 0.7, 1.15) * run; own.ph = (own.ph + (me.speed * dt) / (len * own.h)) % 1;
    P.fill(0); if (W[0] > 0.003) add(R.still(own.t, A), W[0] / sum); if (W[1] > 0.003) add(R.gait('walk', own.ph, A, { size }), W[1] / sum); if (W[2] > 0.003) add(R.gait('run', own.ph, A, { size: clamp(v / 4.6, 0.75, 1.1) }), W[2] / sum); if (W[3] > 0.003) add(R.air(A), W[3] / sum); if (W[4] > 0.003) add(R.sit(own.t, A), W[4] / sum);
    const phone = !me.selfie && !!stand?.(); if (me.selfie) R.selfie(P); else if (phone) R.phone(P); if (own.mesh) { const b = own.mesh.geometry.attributes.aBody; if (b.getZ(0) !== +phone) { b.setZ(0, +phone); b.needsUpdate = true; } }
    const look = me.first || me.selfie ? 0 : clamp(wrap(me.yaw - me.heading), -1.15, 1.15) * (Math.abs(wrap(me.yaw - me.heading)) > 2.2 ? 0 : 1) * (1 - 0.6 * go); own.head += (look - own.head) * damp(6, dt); P[R.B.neck * 3 + 2] += own.head * 0.4; P[R.B.head * 3 + 2] += own.head * 0.5; if (!me.first) P[R.B.head * 3 + 1] -= clamp(me.pitch + 0.1, -0.5, 0.5) * 0.4 * (1 - go);
    own.lean += (clamp(me.turn || 0, -1, 1) * -0.10 * go * (1 + run) - own.lean) * damp(7, dt); P[R.B.pelvis * 3] += own.lean;
    R.solve(P, bones.image.data, 0, W[3] < 0.5); bones.needsUpdate = true; if (own.mesh) { own.mesh.visible = !me.camNear || me.selfie; ownMat.U.uNoHead.value = me.first && !me.selfie ? 1 : 0; const s = me.seat ? -0.0 : 0; M.makeRotationZ(me.heading).setPosition(me.x, me.y, me.z + s); own.mesh.setMatrixAt(0, M); own.mesh.instanceMatrix.needsUpdate = true; }
  }
  // ---------------------------------------------------------------- everybody else
  const month = new Date().getMonth(), LOOKS = crowd(month).slice(0, low ? 6 : 10), SETS = 6, r0 = rng(4242), table = LOOKS.flatMap((l) => Array.from({ length: SETS }, () => colours(l, r0))), moves = bake(), mats = personMaterial(moves, colourTexture(table), { fine: !low });
  const LOD = low ? [[{ body: 0.026, fine: 0.012 }, 9], [{ body: 0.05, fine: 0.028 }, 1e9]] : [[{ body: 0.017, fine: 0.0068 }, 6], [{ body: 0.03, fine: 0.0145 }, 19], [{ body: 0.05, fine: 0.028 }, 1e9]], CAP = [16, 40, 90];
  const sets = LOOKS.map(() => LOD.map(() => null)); let ready = 0;
  (async () => { await dress(prefs.me); for (let q = LOD.length - 1; q >= 0; q--) for (let i = 0; i < LOOKS.length; i++) { const g = crowdOf(geometry(await build(LOOKS[i], LOD[q][0])), CAP[q]); g.instanceCount = 0; const o = new THREE.InstancedMesh(g, mats.mat, CAP[q]); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.customDepthMaterial = mats.depth; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; group.add(o); sets[i][q] = o; ready++; } })();
  /** A new person: what they look like is fixed, where they are and what they do changes. */
  const make = (s = rnd()) => { const r = rng(Math.floor(s * 2e9) + 11); r(); const look = Math.floor(r() * LOOKS.length), L = LOOKS[look], h = (L.female ? 0.90 : 0.965) + r() * 0.09; return { look, set: look * SETS + Math.floor(r() * SETS), h, wide: 0.97 + r() * 0.07, ph: r(), move: 'stand', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, r: r(), female: !!L.female, style: L.bag === 'tote' ? 'bag' : r() < 0.16 ? 'text' : r() < 0.3 && L.top !== 'tee' ? 'pocket' : L.female ? 'stroll' : 'walk' }; };
  const walkers = createWalkers({ streets, me, make, traffic, low, env }) , riders = createRiders({ make, me, low, tunnel, vehicles, inside, moves: T }), cnt = LOOKS.map(() => LOD.map(() => 0)), FR = new THREE.Frustum(), VP = new THREE.Matrix4(), SP = new THREE.Sphere(), E = new THREE.Euler(0, 0, 0, 'ZYX');
  /** 0 to 1: how much somebody blocks the view of the player, or stands in the lens. */
  const inWay = (p) => { const c = last.camera.position, dx = me.x - c.x, dy = me.y - c.y, L = Math.hypot(dx, dy), ax = p.x - c.x, ay = p.y - c.y, d = Math.hypot(ax, ay), lens = clamp((1.15 - d) / 0.4, 0, 1); if (Math.abs(p.z - me.z) > 1.5) return 0; if (me.first || L < 1) return lens; const t = (ax * dx + ay * dy) / L, side = Math.abs(ax * dy - ay * dx) / L; return Math.max(lens, clamp((L - 0.35 - t) / 0.35, 0, 1) * clamp((t + 0.4) / 0.3, 0, 1) * clamp((0.85 - side) / 0.35, 0, 1) * 0.9); };
  function put(p, dt, dist) {
    const t = T[p.move], gait = t.n === GAIT; p.ph = (p.ph + (gait ? (p.speed * dt) / ((p.move === 'run' ? strideR : strideW) * p.h) : dt / 30)) % 1; if (p.ph < 0) p.ph += 1; const f = p.ph * t.n, a = Math.floor(f) % t.n;
    let q = 0; while (q < LOD.length - 1 && (dist > LOD[q][1] || !sets[p.look][q] || cnt[p.look][q] >= CAP[q])) q++; const o = sets[p.look][q]; if (!o || cnt[p.look][q] >= CAP[q]) return; const i = cnt[p.look][q]++, g = o.geometry.attributes; g.aAnim.setXYZW(i, t.at + a, t.at + ((a + 1) % t.n), f - Math.floor(f), p.set); g.aBody.setXYZW(i, p.h, p.wide, p.move === 'text' || p.move === 'read' || p.move === 'sitread' ? 1 : 0, inWay(p));
    if (p.pitch) M.makeRotationFromEuler(E.set(0, -p.pitch, p.heading)); else M.makeRotationZ(p.heading); M.setPosition(p.x, p.y, p.z); o.setMatrixAt(i, M);
  }
  let last = null, still = false;
  const api = {
    group, walkers, riders, make, moves: T, SIT, dress, YOU, get ready() { return ready; }, own,
    update(ctx, inside) {
      last = ctx; still = inside; pose(ctx.dt); if (!inside) walkers.update(ctx); riders.update(ctx.dt); },
    /** Fills the crowd's instances; called when everything that moves has been placed. */
    place() {
      if (!last) return; const ctx = last, inside = still, dt = ctx.dt; for (const c of cnt) c.fill(0); VP.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse); FR.setFromProjectionMatrix(VP); const e = ctx.eye;
      const draw = (p) => { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > (low ? 90 : 150) || (d < 0.5 && !me.selfie)) return; SP.center.set(p.x, p.y, p.z + 0.9); SP.radius = d < 14 ? 3.5 : 1.3; if (FR.intersectsSphere(SP)) put(p, dt, d); else { const t = T[p.move]; if (t.n === GAIT) p.ph = (p.ph + (p.speed * dt) / (strideW * p.h)) % 1; } };
      if (!inside) for (const p of walkers.list) draw(p); for (const p of riders.gather()) draw(p);
      sets.forEach((s, i) => s.forEach((o, q) => { if (!o) return; const n = cnt[i][q]; o.count = n; o.geometry.instanceCount = n; o.visible = n > 0; if (!n) return; o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aAnim.needsUpdate = o.geometry.attributes.aBody.needsUpdate = true; }));
    },
  };
  return api;
}
