// The player's body and camera: walking, running, jumping, bumping into things, and a third or first person view that keeps out of walls.
import * as THREE from 'three';
import { createEye } from './eye.js';
const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI, lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const WALK = 1.75, RUN = 5.4;
const calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

export function createPlayer({ cam }) {
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, speed: 0, mode: 'idle', grounded: true, yaw: 0, pitch: -0.12, first: false, dist: 4.15, turn: 0, seat: null, lookAt: null, air: 0, landT: 9, step: 0, moved: 0, selfie: false, low: 0 /* metres the head is lower than usual: crouching, swimming (play/move/foot.js) */ };
  const q = [0, 0], pivot = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), want = new THREE.Vector3(); const behind = createEye(), view = {}; let pz = null, fov = 50, still = 0, bob = 0, shake = 0, lagX = 0, lagY = 0, dip = 0, wind = 0, grade = 0, crouch = 0, hard = 0; // the camera trails a moving body a little and catches up when it stops
  return Object.assign(p, {
    place(x, y, z, heading) { p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.heading = p.yaw = heading; p.pitch = -0.1; pz = null; p.grounded = true; wind = grade = crouch = hard = 0; behind.reset(); },
    shake(v) { shake = Math.max(shake, v); },
    /** A body has weight: it speeds up, brakes and turns with the force of its legs. Whoever wants to go the other way at a run has to stop first, whoever stands turns before he goes. world: { height(x, y, z), collide(q, r) } */
    walk(i, dt, world, jump) {
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), m = Math.min(1, Math.hypot(i.x, i.y)), ux = c * i.y + s * i.x, uy = s * i.y - c * i.x, way = Math.atan2(uy, ux), look = p.first || p.aim, v = Math.hypot(p.vx, p.vy), run = i.run && m > 0.05;
      wind = clamp(wind + (run && v > 3.6 ? dt / 3.5 : -dt / 0.8), 0, 1); const off = look ? Math.abs(wrap(way - p.heading)) : 0, side = off < 0.9 ? 1 : off < 1.9 ? 0.82 : 0.68; // a sprint builds up; sideways and backwards nobody is as fast
      const top = (run ? RUN * (0.92 + 0.14 * wind) : WALK) * side * (1 - (run ? 0.62 : 0.55) * clamp((grade - 0.2) / 0.25, 0, 1)) * (p.landT < 0.5 && hard > 5 ? 0.45 : 1), tx = ux * top, ty = uy * top;
      const dx = tx - p.vx, dy = ty - p.vy, dv = Math.hypot(dx, dy), brake = p.vx * dx + p.vy * dy < 0, facing = look || !m ? 1 : clamp(Math.cos(wrap(way - p.heading)) * 1.4, v > 1.2 ? 0.5 : 0.12, 1), force = !p.grounded ? 1.6 : crouch > 0 ? 3 : !m ? 6.2 + 0.5 * v : brake ? 9.5 : run ? 8.6 - 0.75 * v : 5.4; if (dv > 1e-4) { const a = Math.min(force * facing * dt, dv * damp(p.grounded ? (m ? 7 : 9) : 1.2, dt)) / dv; p.vx += dx * a; p.vy += dy * a; }
      if (!m && Math.hypot(p.vx, p.vy) < 0.06) p.vx = p.vy = 0;
      // Whoever walks round a corner without touching the view gets it turned after him: soon with thumbs or keys alone, late and little while a mouse holds the view. Straight back does not turn it
      if (!look && m > 0.2 && p.grounded && !i.hold) { const w = i.lock ? 2.6 : 0.7, k = clamp((still - w) / 0.9, 0, 1) * clamp(v / 1.4, 0, 1); if (k > 0) { p.yaw = wrap(p.yaw + Math.sin(wrap(way - p.yaw)) * (i.lock ? 0.3 : 0.62) * k * dt); if (!i.lock) p.pitch = lerp(p.pitch, -0.1, damp(0.35 * k, dt)); } }
      if (jump && p.grounded && crouch <= 0) { if (v > 2.6) { p.vz = 3.55; p.grounded = false; p.air = 0; } else crouch = 0.11; } if (crouch > 0 && (crouch -= dt) <= 0 && p.grounded) { p.vz = 3.45; p.grounded = false; p.air = 0; } // from a stand the knees bend first
      const ox = p.x, oy = p.y, oz = p.z, d = Math.hypot(p.vx, p.vy) * dt, n = Math.max(1, Math.ceil(d / 0.18)); q[0] = p.x; q[1] = p.y; for (let j = 0; j < n; j++) { q[0] += (p.vx * dt) / n; q[1] += (p.vy * dt) / n; world.collide(q, 0.32); } p.x = q[0]; p.y = q[1];
      const real = Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, 1e-4); p.moved = Math.hypot(p.x - ox, p.y - oy); if (real < Math.hypot(p.vx, p.vy) * 0.8) { p.vx = lerp(p.vx, (p.x - ox) / dt, 0.5); p.vy = lerp(p.vy, (p.y - oy) / dt, 0.5); }
      p.speed = lerp(p.speed, Math.min(real, RUN * 1.1), damp(14, dt)); const h = world.height(p.x, p.y, p.z);
      if (p.grounded) { if (p.z - h > 0.45) { p.grounded = false; p.vz = 0; p.air = 0; crouch = 0; } else p.z = lerp(p.z, h, damp(18, dt)); } else { p.air += dt; p.vz -= 11.5 * dt; p.z += p.vz * dt; if (p.z <= h && p.vz < 0) { hard = -p.vz; p.z = h; p.grounded = true; p.landT = 0; if (hard > 5) { p.vx *= 0.5; p.vy *= 0.5; } } } p.landT += dt;
      if (p.grounded && p.moved > 1e-3) grade = lerp(grade, Math.min(1, Math.abs(p.z - oz) / p.moved), damp(5, dt)); else grade = lerp(grade, 0, damp(1.5, dt)); // how steep it is here: stairs are climbed slower
      if (look) p.heading = p.yaw; else if (m > 0.05 && p.grounded) { // the chest turns ahead of the way, but not further than the legs can follow
        let to = way; if (v > 1.6) { const at = Math.atan2(p.vy, p.vx), lead = wrap(way - at), most = 0.5 + 0.5 * clamp((3 - v) / 1.4, 0, 1); to = Math.abs(lead) > 2.2 ? at + clamp(wrap(p.heading - at), -0.25, 0.25) : at + clamp(lead, -most, most); } const e = wrap(to - p.heading); p.turn = e; const r = (v > 3 ? 5.5 : 7) * dt; p.heading = wrap(p.heading + clamp(e * damp(11, dt), -r, r));
      } else p.turn = 0;
      p.mode = !p.grounded ? 'jump' : crouch > 0 ? 'crouch' : p.speed > 3.2 ? 'run' : p.speed > 0.25 ? 'walk' : 'idle';
    },
    look(i) { if (Math.abs(i.dx) + Math.abs(i.dy) > 1e-4 || i.hold) still = 0; p.yaw = wrap(p.yaw - i.dx); p.pitch = clamp(p.pitch - i.dy, -1.15, 1.2); if (i.zoom && !p.first) p.dist = clamp(p.dist * (i.zoom > 0 ? 1.12 : 0.89), 1.3, 9); },
    /** world: { clear(ax, ay, bx, by) 0..1, height, things(x, y) }: src/walk/eye.js */
    camera(dt, world, aspect, t) {
      pz = pz == null ? p.z : lerp(pz, p.z, damp(p.grounded ? 14 : 30, dt)); still += dt; const air = calm || p.selfie ? 0 : 0.0017 / (1 + p.speed), yaw = p.yaw + air * (Math.sin(t * 0.83) + 0.6 * Math.sin(t * 2.07 + 1.3)), pit = p.pitch + air * (Math.sin(t * 1.13 + 2) + 0.5 * Math.sin(t * 2.71)); /* nobody holds a camera quite still */ const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit); dir.set(c * cp, s * cp, sp); shake = Math.max(0, shake - dt * 1.4);
      const run = p.speed > 3.2, goal = (aspect < 0.8 ? (p.first ? 70 : 64) : p.first ? 62 : 50) + (run ? 5 : 0); /* degrees from top to bottom: the lens of a film camera, not of a door spy; houses keep their height */ fov = lerp(fov, goal, damp(4, dt)); bob += p.speed * dt * 1.15;
      if (p.selfie) { const h = p.seat ? 1.15 : 1.62; pivot.set(p.x, p.y, pz + h); eye.copy(pivot).addScaledVector(dir.set(Math.cos(p.heading + 0.32), Math.sin(p.heading + 0.32), 0.06), 0.78); want.copy(pivot); want.x -= Math.sin(p.heading) * -0.14; want.y += Math.cos(p.heading) * -0.14; want.z += 0.02; cam.position.copy(eye); cam.lookAt(want); fov = aspect < 0.8 ? 68 : 52; }
      else if (p.first) { const a = p.speed > 0.3 && p.grounded ? 1 : 0, h = (p.seat ? 1.22 : 1.64) - p.low; eye.set(p.x + c * 0.1, p.y + s * 0.1, pz + h + Math.sin(bob * 4.2) * 0.018 * a); cam.position.copy(eye); cam.lookAt(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z); }
      else {
        const D = (world.room || p.dist) * (run ? 1.1 : 1), own = p.seat ? 0 : 0.12, kl = damp(4.2, dt), sway = p.grounded ? clamp((p.speed - 1) / 4.4, 0, 1) : 0; lagX = lerp(lagX, clamp(p.vx * own, -0.5, 0.5), kl); lagY = lerp(lagY, clamp(p.vy * own, -0.5, 0.5), kl); dip = lerp(dip, p.grounded && p.landT < 0.16 ? 0.09 : 0, damp(16, dt));
        view.x = p.x; view.y = p.y; view.z = pz - dip + Math.abs(Math.sin(bob * 1.75)) * 0.022 * sway; view.h = (p.seat ? 1.28 : 1.55) - p.low; view.lagX = lagX; view.lagY = lagY; view.yaw = yaw; view.pitch = pit; view.D = D; const e = behind.update(dt, world, view); eye.set(e.x, e.y, e.z); cam.position.copy(eye); cam.lookAt(e.x + e.dx, e.y + e.dy, e.z + e.dz);
      }
      if (shake > 0) { cam.position.x += Math.sin(t * 61) * shake * 0.03; cam.position.z += Math.sin(t * 47) * shake * 0.03; }
      cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); p.camNear = !p.first && !p.selfie && behind.R.gap < 0.6;
    },
  });
}
