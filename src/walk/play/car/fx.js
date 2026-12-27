// What a car leaves behind: glass and splinters after a crash, smoke of tyres, black marks on the asphalt, steam from under the bonnet, sparks along a wall, snow and spray thrown up by the wheels. Pools of fixed size, nothing is made while one drives.
import * as THREE from 'three';
import { shade } from '../../shade.js';
import { createBalls } from '../../gfx/steam.js';
import { wind } from '../../gfx/wind.js';
const { min, max, cos, sin, random, hypot } = Math;
export function createFx({ group, low }) {
  const N = low ? 26 : 70, SCREENS = low ? 0.33 : 1, SP = low ? 14 : 36, SEG = low ? 160 : 460, M = new THREE.Matrix4(), V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color();
  // ---- smoke: balls of cloud in the light they are in (gfx/steam.js); the wind takes them along
  const balls = createBalls({ n: N, low }), smoke = balls.mesh, air = [0, 0]; const P = Array.from({ length: N }, () => ({ t: 1, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, grow: 0, a: 0, turn: 0, c: 1 })); let pi = 0, live = 0;
  // ---- sparks
  const sm = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), sparks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sm, SP); sparks.frustumCulled = false; sparks.visible = false; sparks.count = 0; sparks.renderOrder = 9; const K = Array.from({ length: SP }, () => ({ t: 1, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })); let ki = 0, hot = 0;
  // ---- what breaks off: crumbs of safety glass, splinters of lamps, chips of paint. They fly, hop once or twice, slide and stay lying until the pool comes round again
  const CR = low ? 48 : 160, crumb = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.5, 0), shade(new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 }), { wet: 0.3 }), CR); crumb.frustumCulled = false; crumb.visible = false; crumb.count = 0; crumb.setColorAt(0, C); crumb.receiveShadow = true; const B = Array.from({ length: CR }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.01, a: 0, b: 0, w: 0, floor: 0 })), EU = new THREE.Euler(); let bi = 0, bn = 0, fly = false;
  function lay(i) { const p = B[i]; crumb.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(EU.set(p.a, p.b, 0)), S.set(p.s, p.s * 0.75, p.s * (p.s > 0.0241 ? 0.25 : 0.7)))); }
  // ---- marks on the road: one strip of quads, the oldest is written over
  const mg = new THREE.BufferGeometry(), mp = new THREE.BufferAttribute(new Float32Array(SEG * 12), 3).setUsage(THREE.DynamicDrawUsage), mc = new THREE.BufferAttribute(new Float32Array(SEG * 16), 4).setUsage(THREE.DynamicDrawUsage), ix = []; for (let i = 0; i < SEG; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); mg.setIndex(ix); mg.setAttribute('position', mp); mg.setAttribute('color', mc);
  const marks = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); marks.frustumCulled = false; marks.visible = false; marks.renderOrder = 3; let mi = 0; group.add(smoke, sparks, marks, crumb);
  /** Four corners of the last piece per wheel: a line goes on from there. */
  const last = new WeakMap();
  const api = {
    smoke(x, y, z, vx, vy, vz, o = {}) { const p = P[pi]; pi = (pi + 1) % N; p.t = 0; p.T = o.T || 1.3; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = o.r || 0.3; p.grow = o.grow || 1.4; p.a = o.a || 0.3; p.c = o.c ?? 0.8; p.turn = random() * 6.28; live = max(live, p.T + 0.1); },
    spark(x, y, z, nx, ny, v, n = 3) { for (; n > 0; n--) { const p = K[ki]; ki = (ki + 1) % SP; p.t = 0; p.T = 0.22 + random() * 0.3; p.x = x; p.y = y; p.z = z; p.vx = nx * 2 + (random() - 0.5) * v * 0.7; p.vy = ny * 2 + (random() - 0.5) * v * 0.7; p.vz = 0.6 + random() * 2.4; hot = 0.6; } },
    /** Something broke at (x, y, z) above a ground at floor: n pieces, thrown along (vx, vy). paint: colour of the car. */
    crumbs(x, y, z, floor, vx, vy, v, n, paint) {
      for (; n > 0; n--) { const i = bi, p = B[i]; bi = (bi + 1) % CR; bn = max(bn, i + 1); const u = random(), big = u > 0.72; p.on = true; p.floor = floor + 0.004; p.x = x + (random() - 0.5) * 0.5; p.y = y + (random() - 0.5) * 0.5; p.z = z * (0.6 + random() * 0.6) + floor; const k = 0.35 + random() * 0.6; p.vx = vx * k + (random() - 0.5) * v * 0.32; p.vy = vy * k + (random() - 0.5) * v * 0.32; p.vz = random() * min(3.2, v * 0.3); p.s = big ? 0.026 + random() * 0.05 : 0.012 + random() * 0.012; p.a = random() * 6; p.b = random() * 6; p.w = (random() - 0.5) * 30;
        if (!big) C.setRGB(0.8, 0.88, 0.85); else if (u > 0.92 && paint) C.copy(paint); else if (u > 0.82) C.setRGB(0.42, 0.012, 0.01); else C.setRGB(0.5, 0.52, 0.53); crumb.setColorAt(i, C); } fly = true; crumb.visible = true; crumb.count = bn; crumb.instanceColor.needsUpdate = true;
    },
    /** A wheel that slides at (x, y): k how black, way: where the car moves. */
    mark(c, wheel, x, y, z, way, k, wide = 0.19) {
      let L = last.get(c); if (!L) last.set(c, (L = [null, null, null, null])); const nx = -sin(way) * wide * 0.5, ny = cos(way) * wide * 0.5, a = L[wheel], now = { x, y, nx, ny, k }; if (k < 0.05) { L[wheel] = null; return; } if (!a) { L[wheel] = now; return; } const d = hypot(x - a.x, y - a.y); if (d < 0.16) return; L[wheel] = now; if (d > 2.6) return;
      const i = mi * 4; mi = (mi + 1) % SEG; const h = z + 0.012; mp.array.set([a.x + a.nx, a.y + a.ny, h, a.x - a.nx, a.y - a.ny, h, x + nx, y + ny, h, x - nx, y - ny, h], i * 3); for (let q = 0; q < 4; q++) mc.array.set([0.012, 0.012, 0.013, (q < 2 ? a.k : k) * 0.62], (i + q) * 4); if (mp.updateRanges.length > 24) { mp.clearUpdateRanges(); mc.clearUpdateRanges(); mp.addUpdateRange(0, SEG * 12); mc.addUpdateRange(0, SEG * 16); } else { mp.addUpdateRange(i * 3, 12); mc.addUpdateRange(i * 4, 16); } mp.needsUpdate = mc.needsUpdate = true; marks.visible = true;
    },
    update(dt, cam) {
      if (fly) { fly = false; for (let i = 0; i < bn; i++) { const p = B[i]; if (!p.on) continue; p.vz -= 9.81 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.b += p.w * 0.7 * dt; if (p.z <= p.floor) { p.z = p.floor; if (p.vz < -0.7) { p.vz *= -0.28; p.w *= 0.5; } else { p.vz = 0; const s = hypot(p.vx, p.vy), k = max(0, 1 - (5 * dt) / (s || 1)); p.vx *= k; p.vy *= k; p.w = s * 6; if (s < 0.06) { p.on = false; p.a = p.b = 0; } } } if (p.on) fly = true; lay(i); } crumb.instanceMatrix.needsUpdate = true; }
      if (live > 0) { live -= dt; wind.at(cam.position.x, cam.position.y, air); // a tyre lays dense white smoke low on the road, and it opens up as it grows
        let left = SCREENS; const e = cam.projectionMatrix.elements, k = e[0] * e[5]; for (let i = N - 1; i >= 0; i--) { const p = P[(pi + i) % N]; if (p.t >= p.T) continue; p.t += dt; const u = min(1, p.t / p.T), f = min(1, dt * 1.6), s = (p.r + p.grow * Math.sqrt(u)) * 0.56, d = max(1.2, hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z)); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx += (air[0] * 0.6 - p.vx) * f; p.vy += (air[1] * 0.6 - p.vy) * f; p.vz *= 1 - f * 0.4;
          if ((left -= (k * s * s) / (d * d)) < 0) continue; balls.put(p.x, p.y, p.z + s * 0.5, s, min(0.95, p.a * 2.3) * min(1, u * 9) * (1 - u), 0.06 + 0.5 * u, p.c * 1.1, p.turn / 6.2832 + u * 0.05); } balls.done(); } else smoke.visible = false; // the youngest first: SCREENS pictures' worth of them at most
      if (hot > 0) { hot -= dt; let n = 0; for (const p of K) { if (p.t >= p.T) continue; p.t += dt; p.vz -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z = max(0.03, p.z + p.vz * dt); const l = 0.05 + hypot(p.vx, p.vy, p.vz) * 0.018; V.set(p.vx, p.vy, p.vz).normalize(); const e = M.elements, f = cam.matrixWorld.elements, ax = f[8], ay = f[9], az = f[10]; let bx = V.y * az - V.z * ay, by = V.z * ax - V.x * az, bz = V.x * ay - V.y * ax; const w = 0.007 / (hypot(bx, by, bz) || 1); e[0] = V.x * l; e[1] = V.y * l; e[2] = V.z * l; e[3] = 0; e[4] = bx * w; e[5] = by * w; e[6] = bz * w; e[7] = 0; e[8] = ax; e[9] = ay; e[10] = az; e[11] = 0; e[12] = p.x; e[13] = p.y; e[14] = p.z; e[15] = 1; sparks.setMatrixAt(n++, M); } sparks.count = n; sparks.visible = n > 0; sparks.instanceMatrix.needsUpdate = true; } else sparks.visible = false;
    },
    clear() { for (const p of P) p.t = p.T; for (const p of K) p.t = p.T; live = hot = bi = bn = 0; fly = crumb.visible = false; crumb.count = 0; for (const p of B) p.on = false; mc.array.fill(0); mc.clearUpdateRanges(); mc.needsUpdate = true; marks.visible = smoke.visible = sparks.visible = false; },
  };
  return api;
}
