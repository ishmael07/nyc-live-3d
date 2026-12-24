// The player's body and camera: walking, running, jumping, bumping into things, and a third or first person view that keeps out of walls.
import * as THREE from 'three';
const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI, lerp = (a, b, k) => a + (b - a) * k, damp = (r, dt) => 1 - Math.exp(-r * dt), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const WALK = 1.75, RUN = 5.4;

export function createPlayer({ cam }) {
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: 0, speed: 0, mode: 'idle', grounded: true, yaw: 0, pitch: -0.12, first: false, dist: 3.75, turn: 0, seat: null, lookAt: null, air: 0, landT: 9, step: 0, moved: 0, selfie: false };
  const q = [0, 0], pivot = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), want = new THREE.Vector3(); let pz = null, camD = 3, side = 0.45, fov = 62, bob = 0, shake = 0, lagX = 0, lagY = 0, dip = 0; // the camera trails a moving body a little and catches up when it stops
  return Object.assign(p, {
    place(x, y, z, heading) { p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.heading = p.yaw = heading; p.pitch = -0.1; pz = null; p.grounded = true; camD = 1.2; },
    shake(v) { shake = Math.max(shake, v); },
    /** world: { height(x, y, z), collide(q, r) } */
    walk(i, dt, world, jump) {
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), top = i.run ? RUN : WALK, m = Math.hypot(i.x, i.y), tx = (c * i.y + s * i.x) * top, ty = (s * i.y - c * i.x) * top, k = damp(p.grounded ? (m ? (i.run ? 4.6 : 6.5) : 8.5) : 1.2, dt); // a body has weight
      p.vx = lerp(p.vx, tx, k); p.vy = lerp(p.vy, ty, k); if (!m && Math.hypot(p.vx, p.vy) < 0.05) p.vx = p.vy = 0;
      if (jump && p.grounded) { p.vz = 3.55; p.grounded = false; p.air = 0; }
      const ox = p.x, oy = p.y, d = Math.hypot(p.vx, p.vy) * dt, n = Math.max(1, Math.ceil(d / 0.18)); q[0] = p.x; q[1] = p.y; for (let j = 0; j < n; j++) { q[0] += (p.vx * dt) / n; q[1] += (p.vy * dt) / n; world.collide(q, 0.32); } p.x = q[0]; p.y = q[1];
      const real = Math.hypot(p.x - ox, p.y - oy) / Math.max(dt, 1e-4); p.moved = Math.hypot(p.x - ox, p.y - oy); if (real < Math.hypot(p.vx, p.vy) * 0.8) { p.vx = lerp(p.vx, (p.x - ox) / dt, 0.5); p.vy = lerp(p.vy, (p.y - oy) / dt, 0.5); }
      p.speed = lerp(p.speed, Math.min(real, top * 1.05), damp(14, dt)); const h = world.height(p.x, p.y, p.z);
      if (p.grounded) { if (p.z - h > 0.45) { p.grounded = false; p.vz = 0; p.air = 0; } else p.z = lerp(p.z, h, damp(18, dt)); } else { p.air += dt; p.vz -= 11.5 * dt; p.z += p.vz * dt; if (p.z <= h && p.vz < 0) { p.z = h; p.grounded = true; p.landT = 0; } } p.landT += dt;
      const look = p.first || p.aim; if (look) p.heading = p.yaw; else if (m > 0.05) { const e = wrap(Math.atan2(ty, tx) - p.heading); p.turn = e; const r = (p.speed > 3.2 ? 6.5 : 9) * dt; p.heading = wrap(p.heading + clamp(e * damp(13, dt), -r, r)); } else p.turn = 0;
      p.mode = !p.grounded ? 'jump' : p.speed > 3.2 ? 'run' : p.speed > 0.25 ? 'walk' : 'idle';
    },
    look(i) { p.yaw = wrap(p.yaw - i.dx); p.pitch = clamp(p.pitch - i.dy, -1.15, 1.2); if (i.zoom && !p.first) p.dist = clamp(p.dist * (i.zoom > 0 ? 1.12 : 0.89), 1.3, 9); },
    /** world: { clear(ax, ay, bx, by) 0..1, height } */
    camera(dt, world, aspect, t) {
      pz = pz == null ? p.z : lerp(pz, p.z, damp(p.grounded ? 14 : 30, dt)); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch); dir.set(c * cp, s * cp, sp); shake = Math.max(0, shake - dt * 1.4);
      const run = p.speed > 3.2, goal = (aspect < 0.8 ? 70 : p.first ? 72 : 60) + (run ? 7 : 0); fov = lerp(fov, goal, damp(4, dt)); bob += p.speed * dt * 1.15;
      if (p.selfie) { const h = p.seat ? 1.15 : 1.62; pivot.set(p.x, p.y, pz + h); eye.copy(pivot).addScaledVector(dir.set(Math.cos(p.heading + 0.32), Math.sin(p.heading + 0.32), 0.06), 0.78); want.copy(pivot); want.x -= Math.sin(p.heading) * -0.14; want.y += Math.cos(p.heading) * -0.14; want.z += 0.02; cam.position.copy(eye); cam.lookAt(want); fov = aspect < 0.8 ? 68 : 52; }
      else if (p.first) { const a = p.speed > 0.3 && p.grounded ? 1 : 0, h = p.seat ? 1.22 : 1.64; eye.set(p.x + c * 0.1, p.y + s * 0.1, pz + h + Math.sin(bob * 4.2) * 0.018 * a); cam.position.copy(eye); cam.lookAt(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z); }
      else {
        const h = p.seat ? 1.28 : 1.55, D = (world.room || p.dist) * (run ? 1.1 : 1); side = lerp(side, D < 1.6 ? 0.28 : 0.55, damp(5, dt)); { const own = p.seat ? 0 : 0.12, kl = damp(4.2, dt); lagX = lerp(lagX, clamp(p.vx * own, -0.5, 0.5), kl); lagY = lerp(lagY, clamp(p.vy * own, -0.5, 0.5), kl); dip = lerp(dip, p.grounded && p.landT < 0.16 ? 0.09 : 0, damp(16, dt)); } const fx = p.x - lagX, fy = p.y - lagY, sway = p.grounded ? clamp((p.speed - 1) / 4.4, 0, 1) : 0; pivot.set(fx + s * side, fy - c * side, pz + h - dip + Math.abs(Math.sin(bob * 1.75)) * 0.022 * sway); const w0 = world.clear(p.x, p.y, pivot.x, pivot.y, pz + h); if (w0 < 1) { pivot.x = p.x + (pivot.x - p.x) * w0 * 0.6; pivot.y = p.y + (pivot.y - p.y) * w0 * 0.6; }
        want.copy(pivot).addScaledVector(dir, -D); let f = world.clear(pivot.x, pivot.y, want.x - c * 0.25, want.y - s * 0.25, pz + h); f = Math.max(0, f * D - 0.22) / D; const floor = world.height(want.x, want.y, p.z) + 0.22; if (want.z < floor && dir.z > 0.01) f = Math.min(f, Math.max(0.12, (pivot.z - floor) / (dir.z * D))); if (world.top != null && want.z > world.top - 0.15) f = Math.min(f, Math.max(0.1, (world.top - 0.15 - pivot.z) / (-dir.z * D)));
        const goalD = f * D; camD = goalD < camD ? lerp(camD, goalD, damp(26, dt)) : lerp(camD, goalD, damp(4.5, dt)); eye.copy(pivot).addScaledVector(dir, -Math.max(0.35, camD)); cam.position.copy(eye); cam.lookAt(eye.x + dir.x, eye.y + dir.y, eye.z + dir.z);
      }
      if (shake > 0) { cam.position.x += Math.sin(t * 61) * shake * 0.03; cam.position.z += Math.sin(t * 47) * shake * 0.03; }
      cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); p.camNear = !p.first && !p.selfie && camD < 0.75;
    },
    get pivot() { return pivot; },
  });
}
