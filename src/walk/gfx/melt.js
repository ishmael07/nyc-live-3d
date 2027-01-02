// The past of the picture when something jumps. Three helpers for view.js, in plain numbers where that is possible, so that tests can ask them.
// SANE   one broken number (0/0, a root of less than nothing) must not live on: every pass that remembers would keep it and spread it, and a black or white square stays on the screen until the next jump
// CARRY  the remembered pictures in another size: a changed resolution, a turned phone or a wider window goes on with what it knows instead of starting again as a cloud of dots
// MELT   the last finished picture lies over the new one and fades, when hour, weather or place jump
export const SANE = 'bool odd(vec3 c){ return !(abs(c.r)+abs(c.g)+abs(c.b)<1e6); }';
/** Colour between the points of the old picture, the fourth number (what kind of thing stands there, how many frames agree) from the nearest one: codes have no mean. */
export const CARRY = `varying vec2 vUv; uniform sampler2D t; ${SANE} void main(){ vec4 c=texture2D(t,VQ(vUv)); ivec2 s=SQ(t); c.a=texelFetch(t,min(ivec2(vUv*vec2(s)),s-1),0).a; if(odd(c.rgb)) c.rgb=vec3(0.); gl_FragColor=c; }`;
/** The same for two pictures at once. */
export const CARRY2 = 'varying vec2 vUv; uniform sampler2D t, t1; layout(location=1) out highp vec4 gT; void main(){ gl_FragColor=texture2D(t,VQ(vUv)); gT=texture2D(t1,VQ(vUv)); }';
export const MELT = 'varying vec2 vUv; uniform sampler2D t; uniform float uK; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,uK); }';
const { max, min, abs, hypot, PI } = Math;
/** Does the light or the place jump from one picture to the next? Two snapshots { x, y, inside, alt (sun, degrees), night, white, wet, rain, snow, cloud, fog }. → 0: no, 'light': something chosen by a button, 'place': set down somewhere else */
export function jumps(a, b, ride = false) {
  if (a.inside !== b.inside) return 0; // a door is a cut
  if (!ride && hypot(b.x - a.x, b.y - a.y) > 25) return 'place';
  if (abs(b.alt - a.alt) > 3 || abs(b.night - a.night) > 0.12) return 'light';
  for (const k of ['white', 'wet', 'rain', 'snow', 'cloud', 'fog']) if (abs((b[k] || 0) - (a[k] || 0)) > 0.2) return 'light';
  return 0;
}
/** Has the eye left the head, or gone back into it, in one step? Asked only when view.close has just changed. */
export const hops = (a, b) => a.inside === b.inside && hypot(b.x - a.x, b.y - a.y) > 0.8;
/** How long the film is open, as a share of the way from the last picture to this one. A camera opens for the same short time however many pictures a second there are: 1/120 s, and never for more than a third of the way. Measured by the way alone, a slow telephone smeared ten times as much as a fast one, and with it everybody who walked by. n: how many pictures since the last cut; the first ones stand still: what they know of the way is little. */
export const shutter = (dt, n = 9, rush = 0) => (n < 4 ? 0 : min(0.34 + 0.28 * rush, (1 / 120 + rush / 85) / max(dt, 0.001))); // rush: how fast one drives, 0..1: then 1/50 s, and the edges of the picture stream past
const step = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** The shutter as the picture uses it. With few pictures a second smeared ones do not look like film but like lag: below 45 it stays shut, from 55 on it opens. And who turns his head sees no streaks: while the view turns it is nearly shut; only at the speed of a car half of it stays, and what drives past a resting eye keeps all of it. (dt, n, cam: the camera of the picture) → as shutter() */
export function createShutter() {
  let ms = 0, turn = 0, v = 0, x = 0, y = 0, z = 0, w = 1, px = 0, py = 0, on = false;
  return (dt, n, cam) => { const q = cam.quaternion, p = cam.position, d = max(dt, 0.001); ms = ms ? ms + (min(d, 0.1) - ms) * 0.12 : d; const r = on ? (2 * Math.acos(min(1, abs(q.x * x + q.y * y + q.z * z + q.w * w)))) / d : 0, s = on ? hypot(p.x - px, p.y - py) / d : 0, k = 1 - Math.exp(-d / 0.05); turn = max(r, turn + (r - turn) * k); /* shuts at once, opens softly */ v += (min(s, 60) - v) * k; x = q.x; y = q.y; z = q.z; w = q.w; px = p.x; py = p.y; on = true; const rush = step(8, 24, v); return shutter(dt, n, rush) * (1 - step(1 / (55 - 20 * rush), 1 / (45 - 20 * rush), ms)) * (1 - (0.92 - 0.42 * step(7, 14, v)) * step(0.12, 0.6, turn)); };
}
/** How much of the last picture still shows t seconds after the jump. secs: how long it melts; ready: when the light between the houses was there again (seconds after the jump), or -1 while it is still being worked out: until then, but not for longer than 0.4 s, the old picture stays nearly whole. */
export function shareOf(t, secs, ready = 0) { const from = ready < 0 ? min(t, 0.4) : min(ready, 0.4), hold = from > 0 ? 1 - 0.12 * min(1, t / 0.4) : 1, u = max(0, min(1, (t - from) / max(secs, 0.01))); return hold * (0.5 + 0.5 * Math.cos(PI * u)); }
