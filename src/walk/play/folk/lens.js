// The camera of the scenes: it goes softly from where the game has it to a place of its own, and back; and it looks for the side with more room.
const { cos, sin, min, max, exp } = Math, ease = (k) => k * k * (3 - 2 * k);
/** Depth of field, only where a camera would have it: a talk, a fist fight, one's own face in the phone; never while walking or driving. Whoever wants it says so in every frame, ask(metres to what is sharp, strength 0 .. 1); when nobody asks any more it goes softly. Nothing on low, and the first thing to rest when the card is busy. */
export function sharpOf(view, low) {
  return (view.sharp ||= { want: 0, at: 3, ask(d, k) { if (!(d > 0.2)) return; this.at = d; this.want = low || view.rest > 0 ? 0 : k; },
    step(dt, selfie = false) { if (selfie) this.ask(0.8, 0.5); const k = 1 - exp(-min(0.1, max(0, dt || 0)) * 7), g = this.want; this.want = 0; if (!g && !view.blur) return; if (!(view.blur > 0.004)) view.focus = this.at; view.focus += (this.at - view.focus) * k; view.blur += (g - view.blur) * k; if (!g && view.blur < 0.015) view.blur = 0; }, stop() { this.want = 0; view.blur = 0; } });
}
export function createLens(play, clear) {
  const cam = play.walk.view.cam, { me } = play, keep = {}, sharp = sharpOf(play.walk.view, play.low);
  return {
    sharp,
    ease, /** The usual picture first (me.camera), then so much of ours: eye x, y, z; looks at hx, hy, hz. k: 0 .. 1 */
    mix(k, dt, world, aspect, t, x, y, z, hx, hy, hz, fov, soft = 0) {
      const y0 = me.yaw; me.camera(dt, world, aspect, t); me.yaw = y0; const C = cam.position, q = cam.quaternion; keep.x = C.x; keep.y = C.y; keep.z = C.z; keep.qx = q.x; keep.qy = q.y; keep.qz = q.z; keep.qw = q.w; keep.fov = cam.fov; C.set(x, y, z); cam.lookAt(hx, hy, hz);
      const m = 1 - k, sg = q.x * keep.qx + q.y * keep.qy + q.z * keep.qz + q.w * keep.qw < 0 ? -1 : 1; q.set(q.x * k + keep.qx * m * sg, q.y * k + keep.qy * m * sg, q.z * k + keep.qz * m * sg, q.w * k + keep.qw * m * sg).normalize(); C.set(C.x * k + keep.x * m, C.y * k + keep.y * m, C.z * k + keep.z * m); cam.fov = keep.fov * m + fov * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); if (k > 0.3) me.camNear = false; if (soft) sharp.ask(Math.hypot(hx - C.x, hy - C.y, hz - C.z), soft * k);
    },
    /** Off the line between two people, so far back and to the side (1 right, -1 left), pulled in before a wall. -> [x, y, how free 0 .. 1] */
    beside(a, back, out, side, z, o) { const c = cos(a), s = sin(a), x = me.x - c * back + s * out * side, y = me.y - s * back - c * out * side, f = clear(me.x, me.y, x, y, z), k = f < 1 ? max(0.25, f - 0.08) : 1; o[0] = me.x + (x - me.x) * k; o[1] = me.y + (y - me.y) * k; o[2] = f; return o; },
  };
}
/** The picture of a fist fight: both in it, one beside the other, from behind the shoulder and a step to the side. It keeps its side unless a wall comes in. */
export function createRing(play, clear) {
  const lens = createLens(play, clear), { me } = play, A = [0, 0, 1], B = [0, 0, 1]; let w = 0, side = 1, s = 1, fx = 0, fy = 0, fz = 0;
  return { reset() { w = 0; }, get weight() { return w; },
    camera(foe, dt, world, aspect, t) {
      w = max(0, min(1, w + (foe ? dt / 0.6 : -dt / 0.7))); if (me.first) { w = 0; return false; } if (w <= 0) return false; const tall = aspect < 0.8, back = tall ? 2.5 : 1.55, out = tall ? 1.5 : 1.75;
      if (foe) { const k = w < 0.05 ? 1 : 1 - exp(-dt * 7); fx += (foe.x - fx) * k; fy += (foe.y - fy) * k; fz += (foe.z - fz) * k; } const a = Math.atan2(fy - me.y, fx - me.x), z = me.z + 1.62; lens.beside(a, back, out, 1, z, A); lens.beside(a, back, out, -1, z, B); if (w < 0.05) { side = B[2] > A[2] + 0.05 ? -1 : 1; s = side; } else if ((side > 0 ? A : B)[2] < 0.55 && (side > 0 ? B : A)[2] > 0.8) side = -side; s += (side - s) * (1 - exp(-dt * 3));
      lens.beside(a, back, out, s, z, A); lens.mix(ease(w), dt, world, aspect, t, A[0], A[1], z, me.x * 0.45 + fx * 0.55, me.y * 0.45 + fy * 0.55, me.z * 0.5 + fz * 0.5 + 1.12, tall ? 60 : 54, 0.3); return true;
    } };
}
