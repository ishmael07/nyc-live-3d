// The player's body and camera: walking, running, jumping, bumping into things, and a third or first person view that keeps out of walls.
import * as THREE from 'three';
import { createEye } from './eye.js';
import { Knock, bob as step, moves, pace, stroll, tremble } from './feel.js';
import { buzz } from './play/buzz.js';
import { hills } from '../height.js';
const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI, lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), G2 = [0, 0], BOB = [0, 0, 0];
export const WALK = 1.75, RUN = 5.4;
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

const T2 = [0, 0], tight = (world, x, y) => { T2[0] = x; T2[1] = y; world.solid ? world.solid(T2, 0.25) : world.collide(T2, 0.25); return Math.hypot(T2[0] - x, T2[1] - y) > 0.01; }; // does something stand deeper in him than an arm gives way?
export function createPlayer({ cam }) {
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, speed: 0, mode: 'idle', grounded: true, yaw: 0, pitch: -0.12, first: false, dist: 4.15, turn: 0, seat: null, lookAt: null, air: 0, landT: 9, step: 0, moved: 0, selfie: false, low: 0 /* metres the head is lower than usual: crouching, swimming (play/move/foot.js) */, gait: null /* the movement engine of the figure (people/index.js): its steps move the head */, wx: 0, wy: 0, incline: 0 /* the slope of the hill he walks on, up is positive */ };
  const q = [0, 0], pivot = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), want = new THREE.Vector3(); const behind = createEye(), view = {}, knock = new Knock(); let pz = null, fov = 50, still = 0, bob = 0, shake = 0, lagX = 0, lagY = 0, jog = false, tilt = 0, wind = 0, grade = 0, crouch = 0, hard = 0; // the camera trails a moving body a little and catches up when it stops
  return Object.assign(p, {
    place(x, y, z, heading) { p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.heading = p.yaw = heading; p.pitch = -0.1; pz = null; p.grounded = true; wind = grade = crouch = hard = 0; p.incline = tilt = 0; behind.reset(); },
    shake(v) { shake = Math.max(shake, v); },
    /** Something pushes the head: metres a second in the world's directions. */
    jolt(x, y, z = 0) { knock.hit(x, y, z); },
    /** A body has weight: it speeds up, brakes and turns with the force of its legs. Whoever wants to go the other way at a run has to stop first, whoever stands turns before he goes. world: { height(x, y, z), collide(q, r) } */
    walk(i, dt, world, jump) { if (!(dt > 0)) dt = 0;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), m = Math.min(1, Math.hypot(i.x, i.y)), ux = c * i.y + s * i.x, uy = s * i.y - c * i.x, way = Math.atan2(uy, ux), look = p.first || p.aim, v = Math.hypot(p.vx, p.vy), run = i.run && m > 0.05;
      wind = clamp(wind + (run && v > 3.6 ? dt / 3.5 : -dt / 0.8), 0, 1); const off = look ? Math.abs(wrap(way - p.heading)) : 0, side = off < 0.9 ? 1 : off < 1.9 ? 0.82 : 0.68; // a sprint builds up; sideways and backwards nobody is as fast
      const r = i.soft || 0; jog = r > (jog ? 0.8 : 0.9); /* a stick says how fast, a key only that */ const top = (run ? RUN * (0.92 + 0.14 * wind) : r ? stroll(r, jog) / r /* the way itself is as long as the stick is pushed, or shorter where a part of the game holds him back */ : WALK) * side * pace(p.incline) * (run && p.incline > 0 ? 1 / (1 + 2 * p.incline) : 1) * (1 - (run ? 0.62 : 0.55) * clamp((grade - 0.2) / 0.25, 0, 1)) * (p.landT < 0.5 && hard > 5 ? 0.45 : 1), tx = (p.wx = ux * top), ty = (p.wy = uy * top); /* where he wants to go: phys/index.js pushes with it */
      const dx = tx - p.vx, dy = ty - p.vy, dv = Math.hypot(dx, dy), brake = p.vx * dx + p.vy * dy < 0, facing = look || !m ? 1 : clamp(Math.cos(wrap(way - p.heading)) * 1.4, v > 1.2 ? 0.5 : 0.12, 1), force = !p.grounded ? 1.6 : crouch > 0 ? 3 : !m ? 6.2 + 0.5 * v : brake ? 9.5 : run ? 8.6 - 0.75 * v : jog ? 6.4 : 5.4; if (dv > 1e-4) { const a = Math.min(force * facing * dt, dv * damp(p.grounded ? (m ? 7 : 9) : 1.2, dt)) / dv; p.vx += dx * a; p.vy += dy * a; }
      if (!m && Math.hypot(p.vx, p.vy) < 0.06) p.vx = p.vy = 0;
      // Whoever walks round a corner without touching the view gets it turned after him: soon with thumbs or keys alone, late and little while a mouse holds the view. Straight back does not turn it
      if (!look && m > 0.2 && p.grounded && !i.hold) { const w = i.lock ? 2.6 : 0.7, k = clamp((still - w) / 0.9, 0, 1) * clamp(v / 1.4, 0, 1); if (k > 0) { p.yaw = wrap(p.yaw + Math.sin(wrap(way - p.yaw)) * (i.lock ? 0.3 : 0.62) * k * dt); if (!i.lock) p.pitch = lerp(p.pitch, -0.1, damp(0.35 * k, dt)); } }
      if (jump && p.grounded && crouch <= 0) { if (v > 2.6) { p.vz = 3.55; p.grounded = false; p.air = 0; } else crouch = 0.11; } if (crouch > 0 && (crouch -= dt) <= 0 && p.grounded) { p.vz = 3.45; p.grounded = false; p.air = 0; } // from a stand the knees bend first
      const ox = p.x, oy = p.y, oz = p.z, d = Math.hypot(p.vx, p.vy) * dt, n = Math.max(1, Math.ceil(d / 0.18)); q[0] = p.x; q[1] = p.y; for (let j = 0; j < n; j++) { const bx = q[0], by = q[1]; q[0] += (p.vx * dt) / n; q[1] += (p.vy * dt) / n; if (world.collide(q, 0.32) !== false && tight(world, q[0], q[1]) && !tight(world, bx, by)) { q[0] = bx; q[1] = by; } /* two walls push him against each other: there is no way through */ } p.x = q[0]; p.y = q[1];
      const real = Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, 1e-4); p.moved = Math.hypot(p.x - ox, p.y - oy); if (hills.on) { const e = hills.drop(ox, oy, p.x, p.y); if (e) { p.z -= e; pz = p.z; } } /* over the edge of a wall he falls */ if (dt > 0 && real < Math.hypot(p.vx, p.vy) * 0.8) { const lx = p.vx - (p.x - ox) / dt, ly = p.vy - (p.y - oy) / dt, l = Math.hypot(lx, ly); if (l > 2.5 && p.grounded) p.wall?.(-lx / l, -ly / l, l); p.vx = lerp(p.vx, (p.x - ox) / dt, 0.5); p.vy = lerp(p.vy, (p.y - oy) / dt, 0.5); }
      p.speed = lerp(p.speed, Math.min(real, RUN * 1.1), damp(14, dt)); const h = world.height(p.x, p.y, p.z);
      if (p.grounded) { if (p.z - h > 0.45) { p.grounded = false; p.vz = 0; p.air = 0; crouch = 0; } else p.z = lerp(p.z, h, damp(18, dt)); } else { p.air += dt; p.vz -= 11.5 * dt; p.z += p.vz * dt; if (p.z <= h && p.vz < 0) { hard = -p.vz; p.z = h; p.grounded = true; p.landT = 0; knock.land(hard); if (hard > 7.4) buzz('fell'); else if (hard > 3) buzz('land', clamp(hard / 5, 0.5, 1.2)); if (hard > 5) { p.vx *= 0.5; p.vy *= 0.5; } } } p.landT += dt;
      if (p.grounded && p.moved > 1e-3) grade = lerp(grade, Math.min(1, Math.abs(p.z - oz) / p.moved), damp(5, dt)); else grade = lerp(grade, 0, damp(1.5, dt)); // how steep it is here: stairs are climbed slower
      { let to = 0; if (hills.on && v > 0.2) { hills.grade(p.x, p.y, G2); to = (G2[0] * p.vx + G2[1] * p.vy) / v; } p.incline = lerp(p.incline, to, damp(4, dt)); if (Math.abs(p.incline) < 1e-6) p.incline = 0; } // and the hill itself, up and down not alike
      if (look) p.heading = p.yaw; else if (m > 0.05 && p.grounded) { // the chest turns ahead of the way, but not further than the legs can follow
        let to = way; if (v > 1.6) { const at = Math.atan2(p.vy, p.vx), lead = wrap(way - at), most = 0.5 + 0.5 * clamp((3 - v) / 1.4, 0, 1); to = Math.abs(lead) > 2.2 ? at + clamp(wrap(p.heading - at), -0.25, 0.25) : at + clamp(lead, -most, most); } const e = wrap(to - p.heading); p.turn = e; const r = (v > 3 ? 5.5 : 7) * dt; p.heading = wrap(p.heading + clamp(e * damp(11, dt), -r, r));
      } else p.turn = 0;
      p.mode = !p.grounded ? 'jump' : crouch > 0 ? 'crouch' : p.speed > 3.2 ? 'run' : p.speed > 0.25 ? 'walk' : 'idle';
    },
    look(i) { if (Math.abs(i.dx) + Math.abs(i.dy) > 1e-4 || i.hold) still = 0; p.yaw = wrap(p.yaw - i.dx); p.pitch = clamp(p.pitch - i.dy, -1.15, 1.2); if (i.zoom && !p.first) p.dist = clamp(p.dist * (i.zoom > 0 ? 1.12 : 0.89), 1.3, 9); },
    /** world: { clear(ax, ay, bx, by) 0..1, height, things(x, y) }: src/walk/eye.js */
    camera(dt, world, aspect, t) { if (!(dt > 0)) dt = 0; if (!(t >= 0)) t = 0;
      pz = pz == null ? p.z : lerp(pz, p.z, damp(p.grounded ? 11 : 30, dt)); pz = clamp(pz, p.z - 0.16, p.z + 0.16); /* over a kerb the eyes go softly */ still += dt; const air = calm || p.selfie || !moves() ? 0 : 0.0017 / (1 + p.speed), yaw = p.yaw + air * (Math.sin(t * 0.83) + 0.6 * Math.sin(t * 2.07 + 1.3)), pit = p.pitch + tilt + air * (Math.sin(t * 1.13 + 2) + 0.5 * Math.sin(t * 2.71)); /* nobody holds a camera quite still */ const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit); dir.set(c * cp, s * cp, sp); shake = Math.max(0, shake - dt * 1.4); { let to = 0; if (hills.on && !p.seat && !p.selfie) { hills.grade(p.x, p.y, G2); to = 0.27 * Math.atan(clamp(G2[0] * c + G2[1] * s, -0.3, 0.3)); } tilt = lerp(tilt, to, damp(1.2, dt)); if (Math.abs(tilt) < 1e-6) tilt = 0; } /* uphill one looks up a little */
      const run = p.speed > 3.2, goal = (aspect < 0.8 ? (p.first ? 70 : 64) : p.first ? 62 : 50) + (run ? 5 : 0); /* degrees from top to bottom: the lens of a film camera, not of a door spy; houses keep their height */ fov = lerp(fov, goal, damp(goal > fov ? 4 : 2.5, dt));
      const on = p.speed > 0.3 && p.grounded && !p.seat && !p.selfie ? moves() : 0, g = p.gait; bob = lerp(bob, on, damp(6, dt)); knock.update(dt); step(g ? (g.phase || 0) + (p.speed * dt) / Math.max(0.6, g.stride * (g.h || 1) || 1) : 0, bob > 0.01 && g ? p.speed : 0, BOB); const kz = knock.z * moves() + BOB[0] * bob, kx = knock.x * moves(), ky = knock.y * moves(); // the head goes with the steps the figure really takes
      if (p.selfie) { const h = p.seat ? 1.15 : 1.62; pivot.set(p.x, p.y, pz + h); eye.copy(pivot).addScaledVector(dir.set(Math.cos(p.heading + 0.32), Math.sin(p.heading + 0.32), 0.06), 0.78); want.copy(pivot); want.x -= Math.sin(p.heading) * -0.14; want.y += Math.cos(p.heading) * -0.14; want.z += 0.02; cam.position.copy(eye); cam.lookAt(want); fov = aspect < 0.8 ? 68 : 52; }
      else if (p.first) { const h = (p.seat ? 1.22 : 1.64) - p.low, side = BOB[1] * bob; eye.set(p.x + c * 0.1 - s * side + kx, p.y + s * 0.1 + c * side + ky, pz + h + kz); cam.position.copy(eye); cam.lookAt(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z); if (bob > 0.01) cam.rotateZ(-BOB[2] * bob); }
      else {
        const D = (world.room || p.dist) * (run ? 1.1 : 1), own = p.seat ? 0 : 0.12, kl = damp(4.2, dt); lagX = lerp(lagX, clamp(p.vx * own, -0.5, 0.5), kl); lagY = lerp(lagY, clamp(p.vy * own, -0.5, 0.5), kl);
        view.x = p.x + kx; view.y = p.y + ky; view.z = pz + knock.z * moves() + BOB[0] * bob * 0.4; view.h = (p.seat ? 1.28 : 1.55) - p.low; view.lagX = lagX; view.lagY = lagY; view.vx = p.seat ? 0 : p.vx; view.vy = p.seat ? 0 : p.vy; view.yaw = yaw; view.pitch = pit; view.D = D; const e = behind.update(dt, world, view); eye.set(e.x, e.y, e.z); cam.position.copy(eye); cam.lookAt(e.x + e.dx, e.y + e.dy, e.z + e.dz);
      }
      if (shake > 0 && moves()) { const [x, z] = tremble(t, shake * moves()); cam.position.x += x * s; cam.position.y -= x * c; cam.position.z += z; }
      cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); p.camNear = !p.first && !p.selfie && behind.R.gap < 0.6;
    },
  });
}
