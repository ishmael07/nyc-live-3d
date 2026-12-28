// The camera of the map as a camera of the walk: where it stands, where it looks, how wide, and how far the middle of its picture lies beside the middle of the canvas (the panel covers a part of the map, so the map moves its middle).
// Everything is read from the one matrix the map gives to our layer, so both draw the same point to the same place.
import * as THREE from 'three';

const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3(), B = new THREE.Matrix4();
/** One look: p: place, q: turned how, tx, ty: half the width and height of the picture at a distance of 1, ox, oy: its middle on the canvas (-1 to 1). */
export const look = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), tx: 1, ty: 1, ox: 0, oy: 0 });
/** From a matrix that takes metres of the city to the canvas. */
export function lookOf(M, o = look()) {
  const e = M.elements; a.set(e[0], e[4], e[8]); b.set(e[1], e[5], e[9]); c.set(e[3], e[7], e[11]); const s = c.length(); f.copy(c).divideScalar(s);
  const den = a.dot(t.crossVectors(b, c)); o.p.copy(t).multiplyScalar(-e[12]); o.p.addScaledVector(t.crossVectors(c, a), -e[13]).addScaledVector(t.crossVectors(a, b), -e[15]).divideScalar(den);
  o.ox = a.dot(f) / s; o.oy = b.dot(f) / s; r.copy(a).divideScalar(s).addScaledVector(f, -o.ox); u.copy(b).divideScalar(s).addScaledVector(f, -o.oy); o.tx = 1 / r.length(); o.ty = 1 / u.length(); r.normalize(); u.normalize();
  B.makeBasis(r, u, t.copy(f).negate()); o.q.setFromRotationMatrix(B); return o;
}
/** What a camera of the walk shows, as a look. */
export function lookFrom(cam, o = look()) { const e = cam.projectionMatrix.elements; o.p.copy(cam.position); o.q.copy(cam.quaternion); o.tx = 1 / e[0]; o.ty = 1 / e[5]; o.ox = -e[8]; o.oy = -e[9]; return o; }
/** Puts a camera of the walk there. */
export function wear(cam, o) {
  cam.position.copy(o.p); cam.quaternion.copy(o.q); cam.fov = (Math.atan(o.ty) * 360) / Math.PI; cam.aspect = o.tx / o.ty; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -o.ox; cam.projectionMatrix.elements[9] = -o.oy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true); return cam;
}
const soft = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
/** On the way between two looks, k from 0 to 1. The lower end is reached from behind and above: along the ground one is ahead of the way down, so that the last piece leads along the street and not through the roofs beside it. */
export function between(from, to, k, o = look()) {
  const down = to.p.z < from.p.z, flat = soft(down ? k * 1.22 : (k - 0.18) * 1.22), z = soft(down ? (k - 0.06) / 0.94 : k / 0.94), e = soft(k);
  o.p.set(from.p.x + (to.p.x - from.p.x) * flat, from.p.y + (to.p.y - from.p.y) * flat, from.p.z + (to.p.z - from.p.z) * z); o.q.slerpQuaternions(from.q, to.q, e); for (const n of ['tx', 'ty', 'ox', 'oy']) o[n] = from[n] + (to[n] - from[n]) * e; return o;
}
/** How high the lens is over the ground d metres ahead of its foot. */
const over = (o, high, d, res) => Math.max(1, o.p.z - high(o.p.x + res.ux * d, o.p.y + res.uy * d));
/** The piece of ground (height 0) one sees: near: the middle of the lower edge, mid: the middle of the picture, both as metres ahead of the foot of the camera, h: its height, a: the direction over the ground. high(x, y): how high the ground lies on the hills; without it the city is flat. */
export function groundOf(o, res = {}, high = null) {
  f.set(0, 0, -1).applyQuaternion(o.q); u.set(0, 1, 0).applyQuaternion(o.q); const flat = Math.hypot(f.x, f.y), h = Math.max(1, o.p.z), way = flat > 0.05 ? f : u, l = Math.hypot(way.x, way.y) || 1; res.ux = way.x / l; res.uy = way.y / l; res.a = Math.atan2(res.uy, res.ux); res.h = h;
  const at = (y) => { t.copy(f).addScaledVector(u, (y - o.oy) * o.ty); const k = t.z > -0.05 ? 20 : (t.x * res.ux + t.y * res.uy) / -t.z; let d = h * k; if (high) { d = over(o, high, 0, res) * k; for (let i = 0; i < 6; i++) d += (over(o, high, d, res) * k - d) * 0.7; } /* where the line meets the slope, step by step */ return d; }; res.near = at(-1); res.mid = at(0); res.dist = Math.hypot(h, res.mid); return res;
}
