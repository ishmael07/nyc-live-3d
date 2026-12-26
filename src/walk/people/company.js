// What people take along: dogs on a leash, pushchairs. Both are walked by the pedestrians of walkers.js (w.with) and drawn as instances.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../kit.js';
import { createGear, LEASH } from './gear.js';

const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** A dog of 60 cm, x forward, standing on the ground. uv.x tells the shader what a point belongs to: 0 body, 1 head, 2 tail, 4 .. 7 legs (uv.y = height of the joint they swing on). */
export function dog(low) {
  const k = new Kit(), n = low ? 6 : 9, part = (id, y, f) => { const a = k.u.length / 2; f(); for (let i = a; i < k.u.length / 2; i++) { k.u[i * 2] = id; k.u[i * 2 + 1] = y; } };
  const loft = (S, y = 0) => { const b = k.p.length / 3; S.forEach(([x, z, ry, rz], i) => { const p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l, sl = ((p[2] + p[3] - q[2] - q[3]) / 2) / l; for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, c = Math.cos(a), s = Math.sin(a); k.vert(x - tz * s * rz, y + c * ry, z + tx * s * rz, -tz * s + tx * sl, c, tx * s + tz * sl); } }); for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < n; j++) { const q = b + i * (n + 1) + j; k.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } };
  k.set(0xffffff, 0.85); part(0, 0, () => loft([[-0.255, 0.4, 0.01, 0.01], [-0.24, 0.39, 0.062, 0.07], [-0.15, 0.375, 0.08, 0.088], [0, 0.37, 0.08, 0.092], [0.12, 0.365, 0.092, 0.118], [0.2, 0.385, 0.082, 0.112], [0.245, 0.43, 0.055, 0.075], [0.28, 0.485, 0.045, 0.06], [0.3, 0.52, 0.03, 0.04]]));
  part(1, 0.47, () => { loft([[0.245, 0.555, 0.02, 0.02], [0.262, 0.553, 0.05, 0.052], [0.315, 0.553, 0.056, 0.056], [0.36, 0.54, 0.042, 0.042], [0.395, 0.523, 0.027, 0.027], [0.445, 0.516, 0.023, 0.022], [0.46, 0.515, 0.008, 0.008]]); k.set(0xa8a29c, 0.9); /* the ears a little darker than the rest */ for (const s of [-1, 1]) { k.quad([0.27, s * 0.028, 0.6], [0.31, s * 0.036, 0.596], [0.287, s * 0.082, 0.545], [0.262, s * 0.07, 0.55]); k.quad([0.262, s * 0.07, 0.55], [0.287, s * 0.082, 0.545], [0.31, s * 0.036, 0.596], [0.27, s * 0.028, 0.6]); } k.set(0x080808, 0.35); k.box(0.448, -0.013, 0.508, 0.466, 0.013, 0.526); for (const s of [-1, 1]) k.box(0.352, s * 0.032 - 0.006, 0.553, 0.366, s * 0.032 + 0.006, 0.566); });
  k.set(0xffffff, 0.85); part(2, 0.42, () => loft([[-0.235, 0.425, 0.022, 0.022], [-0.29, 0.47, 0.018, 0.018], [-0.335, 0.54, 0.014, 0.014], [-0.35, 0.6, 0.005, 0.005]]));
  for (const [id, x, y, back] of [[4, 0.16, 0.058, 0], [5, -0.185, -0.056, 1], [6, 0.16, -0.058, 0], [7, -0.185, 0.056, 1]]) part(id, 0.36, () => loft(back ? [[x + 0.02, 0.37, 0.036, 0.055], [x + 0.03, 0.25, 0.026, 0.034], [x - 0.03, 0.15, 0.015, 0.017], [x - 0.018, 0.03, 0.014, 0.015], [x + 0.006, 0.012, 0.018, 0.012], [x + 0.03, 0, 0.012, 0.004]] : [[x, 0.36, 0.034, 0.045], [x - 0.012, 0.23, 0.022, 0.025], [x, 0.12, 0.015, 0.016], [x, 0.03, 0.014, 0.015], [x + 0.018, 0.012, 0.018, 0.012], [x + 0.036, 0, 0.012, 0.004]], y));
  k.set(0xb02020, 0.6); part(0, 0, () => { k.at(0.262, 0, 0.462, 0, 0.85); k.turn([[0.056, -0.012], [0.062, -0.012], [0.062, 0.012], [0.056, 0.012]], n); k.at(); }); return k.done();
}
/** A pushchair, x forward, the handle at the origin's height of the hands. */
export function pushchair(low) {
  const k = new Kit(), seg = low ? 8 : 14, side = (f) => { for (const s of [-1, 1]) f(s); };
  k.set(0x2a2c30, 0.45, 0.5); side((s) => { k.tube([[-0.42, s * 0.24, 1.0], [-0.2, s * 0.25, 0.68], [0.34, s * 0.2, 0.16]], 0.013, 5); k.tube([[-0.06, s * 0.25, 0.5], [-0.24, s * 0.25, 0.13]], 0.013, 5); }); k.tube([[-0.42, -0.24, 1.0], [-0.44, 0, 1.01], [-0.42, 0.24, 1.0]], 0.017, 6);
  k.set(0x111214, 0.8); side((s) => { for (const [x, r] of [[0.35, 0.095], [-0.24, 0.125]]) { k.at(x, s * (x > 0 ? 0.2 : 0.27), r, 0, 0, Math.PI / 2); k.turn([[r - 0.028, -0.02], [r, -0.016], [r, 0.016], [r - 0.028, 0.02]], seg); k.set(0x8b9096, 0.4, 0.4); k.turn([[0.001, 0.012], [r - 0.03, 0.004]], seg); k.turn([[r - 0.03, -0.004], [0.001, -0.012]], seg); k.set(0x111214, 0.8); k.at(); } });
  k.set(0xffffff, 0.9); k.quad([-0.14, 0.21, 0.42], [0.2, 0.21, 0.4], [0.2, -0.21, 0.4], [-0.14, -0.21, 0.42]); k.quad([-0.14, -0.21, 0.42], [0.2, -0.21, 0.4], [0.2, 0.21, 0.4], [-0.14, 0.21, 0.42]); k.quad([-0.14, -0.21, 0.42], [-0.14, 0.21, 0.42], [-0.29, 0.21, 0.86], [-0.29, -0.21, 0.86]); k.quad([-0.29, -0.21, 0.86], [-0.29, 0.21, 0.86], [-0.14, 0.21, 0.42], [-0.14, -0.21, 0.42]); side((s) => { const A = [-0.14, s * 0.21, 0.42], B = [0.2, s * 0.21, 0.4], C = [0.14, s * 0.21, 0.56], D = [-0.22, s * 0.21, 0.66]; k.quad(A, B, C, D); k.quad(D, C, B, A); });
  const hood = (a) => [-0.2 + Math.cos(a) * 0.27, 0.7 + Math.sin(a) * 0.27], m = low ? 4 : 7; for (let i = 0; i < m; i++) { const a = 2.5 - (i / m) * 2.1, b = 2.5 - ((i + 1) / m) * 2.1, [x0, z0] = hood(a), [x1, z1] = hood(b); k.quad([x0, -0.22, z0], [x1, -0.22, z1], [x1, 0.22, z1], [x0, 0.22, z0]); k.quad([x0, 0.22, z0], [x1, 0.22, z1], [x1, -0.22, z1], [x0, -0.22, z0]); side((s) => { const c = [-0.2, s * 0.22, 0.7], p = [x0, s * 0.22, z0], q = [x1, s * 0.22, z1]; k.quad(c, p, q, q); k.quad(q, p, c, c); }); }
  k.set(0x3a3e45, 0.9); k.box(-0.2, -0.17, 0.2, 0.12, 0.17, 0.32); k.set(0xc9a98a, 0.9); k.at(-0.13, 0, 0.72); k.turn([[0.001, -0.07], [0.055, -0.04], [0.07, 0], [0.055, 0.045], [0.001, 0.07]], 8); k.at(); k.set(0xb9c6d8, 0.9); k.box(-0.13, -0.1, 0.42, 0.14, 0.1, 0.54); return k.done();
}
/** Coats of real dogs: black, golden, cream, chocolate, grey, red-brown, black and tan. Hair is dull: nothing here is as strong in colour as cloth. */
export const COATS = [0x1c1712, 0xa58a68, 0xd3c9b8, 0x4c382b, 0x84807a, 0x6e4b36, 0x2a2624], CLOTH = [0x20242c, 0x3f4a5e, 0x6b2430, 0x4a5a48, 0x8a8f98, 0x23484c];
const extra = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 gait;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float id=uv.x, ph=gait.x*6.2831853; if(id>3.5){ float a=sin(ph+(id<4.5||(id>4.5&&id<5.5)?0.:3.14159)+(id>4.5&&id<5.5||id>6.5?.5:0.))*gait.y, l=uv.y-transformed.z; transformed.x+=l*sin(a); transformed.z+=l*(1.-cos(a))+.05*gait.y*max(0.,cos(ph+(id<5.5?0.:3.14159)))*smoothstep(.2,0.,transformed.z); } else { transformed.z+=.012*gait.y*sin(ph*2.); if(id>1.5) transformed.y+=(transformed.z-uv.y)*sin(gait.z*9.)*.5; else if(id>.5){ transformed.z-=gait.y*.02*sin(ph); transformed.y+=(transformed.x-.24)*sin(gait.z*.7)*.35; } } }`); };

const HAND = { x: 0.27, y: -0.24, z: 0.93 }; // where the hand with the leash is, for somebody whose rows are not known
/** Draws whatever the walkers have with them, up to `far` metres. Call begin(), then draw(owner) for each, then end(). */
export function createCompany({ low, height }) {
  const MAX = low ? 5 : 14, group = new THREE.Group(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 0, 1); let nd = 0, np = 0, time = 0;
  const many = (g, m, cast) => { const o = new THREE.InstancedMesh(g, m, MAX); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, C.set(0xffffff)); o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; o.count = 0; o.visible = false; group.add(o); return o; };
  const G = dog(low), gait = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); G.setAttribute('gait', gait); const dogs = many(G, kitMaterial({ extra, side: THREE.DoubleSide }), true), dark = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); /*hill:legs*/ dark.onBeforeCompile = extra; dogs.customDepthMaterial = dark; dogs.userData.reactive = true;
  const chairs = many(pushchair(low), kitMaterial(), true);
  const gear = createGear({ low }); group.add(gear.group);
  return {
    group, gear, MAX, begin(dt) { gear.begin(); nd = np = 0; time += dt; },
    /** The thing itself keeps up with its owner; it has a place of its own, so that others walk around it. */
    move(p, dt) {
      const w = p.with, c = Math.cos(p.heading), s = Math.sin(p.heading); if (w.kind === 'chair') { w.x = p.x + c * 0.8; w.y = p.y + s * 0.8; w.heading = p.heading; w.speed = p.speed; w.z = height(w.x, w.y); return; }
      const f = 0.55 + 0.35 * Math.sin(time * 0.31 + p.r * 40), tx = p.x + c * f - s * w.side * 0.52, ty = p.y + s * f + c * w.side * 0.52, dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy); if (d > 6) { w.x = tx; w.y = ty; w.speed = p.speed; } const want = d < 0.12 ? 0 : Math.min(3.6, p.speed + (d - 0.1) * 1.8) * Math.min(1, d * 3); w.speed += (want - w.speed) * Math.min(1, dt * 5); if (d > 0.02) { const m = Math.min(d, w.speed * dt); w.x += (dx / d) * m; w.y += (dy / d) * m; }
      const a = w.speed > 0.25 ? Math.atan2(dy, dx) : p.heading + Math.sin(time * 0.4 + p.r * 9) * 0.9; w.heading = wrap(w.heading + clamp(wrap((w.speed > 0.25 && p.speed > 0.4 ? p.heading + clamp(wrap(a - p.heading), -0.5, 0.5) : a) - w.heading), -4 * dt, 4 * dt)); w.ph = (w.ph + (w.speed * dt) / (0.62 * w.size)) % 1; w.z += (height(w.x, w.y) - w.z) * Math.min(1, dt * 14);
    },
    draw(p) {
      const w = p.with; if (w.kind === 'chair') { if (np >= MAX) return; M.makeRotationZ(w.heading).setPosition(w.x, w.y, w.z); chairs.setMatrixAt(np, M); chairs.setColorAt(np++, C.set(CLOTH[Math.floor(p.r * 97) % CLOTH.length])); return; }
      if (nd >= MAX) return; const k = w.size; M.makeRotationZ(w.heading).scale(S.set(k, k * w.fat, k)).setPosition(w.x, w.y, w.z); dogs.setMatrixAt(nd, M); dogs.setColorAt(nd, C.set(COATS[Math.floor(p.r * 131) % COATS.length])); gait.setXYZ(nd, w.ph, Math.min(0.62, w.speed * 0.42), time + p.r * 50);
      const c = Math.cos(w.heading), s = Math.sin(w.heading), h = Math.cos(p.heading), g = Math.sin(p.heading), ax = w.x + c * 0.26 * k, ay = w.y + s * 0.26 * k, az = w.z + 0.47 * k, q = gear.hands && p.ra >= 0 ? gear.hand(p, -1) : HAND, bx = p.x + (h * q.x - g * q.y) * p.h, by = p.y + (g * q.x + h * q.y) * p.h, bz = p.z + q.z * p.h; Z.set(bx - ax, by - ay, bz - az); const l = Z.length() || 1; Z.divideScalar(l); X.crossVectors(UP, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z.multiplyScalar(l)).setPosition((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); gear.thing(LEASH, M); nd++;
    },
    end() { for (const [o, n] of [[dogs, nd], [chairs, np]]) { o.count = n; o.visible = n > 0; if (n) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } } if (nd) gait.needsUpdate = true; gear.draw(); },
  };
}
/** Something to take along for a person r (0..1). */
export function bring(kind, p) { return { kind, x: p.x, y: p.y, z: p.z, heading: p.heading, speed: 0, ph: p.r, size: 0.62 + ((p.r * 7.3) % 1) * 0.72, fat: 0.9 + ((p.r * 3.1) % 1) * 0.35, side: p.r < 0.5 ? 1 : -1, lead: p, lat: 0, halt: false }; }
