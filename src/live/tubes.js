// The light below ground, for the surfaces of under.js: tubes over the platforms as the long rows they are, with a housing above them that keeps the ceiling dark, the trough of the tracks in the shadow of the platform edge, black tunnel mouths, and the head lamps of a train that comes in.
// station.js puts it into its surfaces. Where the rows hang near the player is kept here as well (TUBES): gfx/beams.js hands it to the people and things on the platform.
import * as THREE from 'three';

/** The rows of tubes near the player: p a point on the row and half its length, d its direction and how bright. n: how many. */
export const TUBES = { n: 0, p: Array.from({ length: 4 }, () => new THREE.Vector4()), d: Array.from({ length: 4 }, () => new THREE.Vector4(1, 0, 0, 0)) };
/** The train that comes in: middle between its head lamps and how bright they are, the way it goes. */
export const HEAD = { uTrain: { value: new THREE.Vector4() }, uTrainV: { value: new THREE.Vector4(1, 0, 0, 0) } };
export const EDGE = 1.47, DECK = 1.06; // the rows hang this far behind the edge of the platform (rowsOf() in station.js); height of the platform over the rails

/** How much of a row at (x, h) reaches a spot (l, z) beside the tracks: the edge of the platform, `edge` metres to the side the row hangs on, stands in the way of what lies deep and close to it. */
export const over = (l, z, x, h, edge) => { if (z >= DECK - 0.03) return 1; const p = l + ((x - l) * (DECK - z)) / (h - z), gap = (edge - p) * Math.sign(x - l), t = Math.max(0, Math.min(1, (gap + 0.12) / 0.24)); return t * t * (3 - 2 * t); };
/** What goes up past the housing: nothing right above it, a little to the sides. c: 1 straight below the lamp, 0 at its height. */
export const shade = (c) => { const t = Math.max(0, Math.min(1, (c + 0.32) / 0.44)); return t * t * (3 - 2 * t); };

// n and R in the frame of the world. The lamps throw a narrow beam: walls and columns take little of it as long as the station is bright, but polished rails and tiles mirror them, that is what one sees first
const HEADS = `uniform vec4 uTrain, uTrainV; void trainE(vec3 w, vec3 n, vec3 R, float rough, float shine, inout vec3 L, inout vec3 S) { vec3 d = w - uTrain.xyz; float X = dot(d.xy, uTrainV.xy); if (X < .4 || X > 160.) return; float l = 0., g = 0., a2 = max(rough * rough * rough * rough, .0016), m = 2. / a2 - 2.;
  for (int k = 0; k < 2; k++) { vec3 e = d; e.xy -= vec2(-uTrainV.y, uTrainV.x) * (k == 0 ? .78 : -.78); float q = dot(e, e), r = inversesqrt(q), a = (1. - X * r) * 130., b = (1. / (1. + a * a) + .03) / (q + 3.); l += b * max(-dot(n, e) * r, 0.); g += b * exp2(-1.4427 * m * (1. + dot(R, e) * r)); }
  vec3 c = vec3(1., .96, .88) * uTrain.w * smoothstep(160., 110., X); L += c * l; S += c * g * shine * (m + 1.) * .5; }
`;
const A = 'if (st > .01) {', B = 'L += white * .23', C = 'if (uHead > 0.)';
/** Puts the light into a surface of under.js. */
export function lightUp(m) {
  const f = m.fragmentShader, a = f.indexOf(A), b = f.indexOf(B); if (f.includes('trainE')) return m; if (a < 0 || b < a || !f.includes(C)) { console.error('stations: under.js changed its light, tubes.js needs a look'); return m; }
  m.fragmentShader = f.slice(0, a).replace('void main() {', HEADS + 'void main() {') + `if (st > .01) { float eR = 900., eL = -900., deep = clamp((${DECK} - vT.z) * 1.2, 0., 1.);
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; float e = x > vT.x ? x - ${EDGE} : x + ${EDGE}; if (x > vT.x && e > vT.x - .05) eR = min(eR, e); if (x <= vT.x && e < vT.x + .05) eL = max(eL, e); } // a spot between the edge and the row is no trough: stairs that go down
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; vec2 d = vec2(x - vT.x, H - vT.z); float d2 = dot(d, d) + .05, c = d.y * inversesqrt(d2), see = smoothstep(-.32, .12, c); // the housing over the tubes throws their light down
      if (deep > .025) { float p = vT.x + d.x * (${DECK} - vT.z) / d.y; see *= smoothstep(-.12, .12, d.x > 0. ? eR - p : p - eL); } // the edge of the platform stands in the way
      float k = max(0., n.x * d.x + n.z * d.y) / d2; L += white * see * (k * 1.42 + .05 / (1. + d2 * .12)) * (.84 + .16 * tubes(vT.y, 1.1 + length(d) * .3));
      if (gloss > .02 && R.z > .03) { float T = max(0., (H - vT.z) / R.z), l = vT.x + R.x * T - x, w = .07 + ro * T * .22; S += white * see * exp(-l * l / (w * w)) * tubes(vT.y + R.y * T, .06 + ro * T * .3) * (.10 / (.10 + ro * T * .12)); } }
    ` + f.slice(b).replace(B + ' * (.75 + .25 * n.z);', 'L += mix(vec3(.17, .163, .148), vec3(.21, .205, .19), n.z * .5 + .5) * (1. - .55 * deep);').replace(C, 'if (uTrain.w > 0.) trainE(vW, vec3(n.x * r.xy + n.y * f.xy, n.z), vec3(R.x * r.xy + R.y * f.xy, R.z), max(ro, .22), fres * gloss, L, S); ' + C); // light that comes back from floor and walls: weaker from below, little of it reaches the tracks
  Object.assign(m.uniforms, HEAD); return m;
}

/** Says where the head lamps of the train are that comes in: { x, y, z, dx, dy, k }, or null. Whoever says it has to go on saying it: after half a second without a word they are out. */
let told = 0; export function front(t, now = performance.now()) { const a = HEAD.uTrain.value; if (!t) { a.w = 0; return; } told = now; a.set(t.x, t.y, t.z, t.k); HEAD.uTrainV.value.set(t.dx, t.dy, 0, 0); }
export function headNow(now = performance.now()) { const a = HEAD.uTrain.value; if (a.w > 0 && now - told > 500) a.w = 0; return a; }
/** The one of these trains that is coming towards the player: its lamps for front() of the stations, or null. me: { x, y }. A train that has gone by or stands beside him does not blind him. */
export function coming(trains, me) {
  let b = null, D = 170; for (const t of trains) { const c = t._d?.cars?.[0]; if (!c) continue; const dx = Math.cos(c.heading), dy = Math.sin(c.heading), x = c.x + (dx * c.len) / 2, y = c.y + (dy * c.len) / 2, a = (me.x - x) * dx + (me.y - y) * dy, d = Math.hypot(me.x - x, me.y - y); if (a < -2 || d >= D) continue; D = d; b = { x, y, z: c.z + 1.25, dx, dy, k: 45 }; } return b;
}

// ---- where the rows hang: every stretch that is built leaves its frames here, the last ones stay
const runs = []; const MAX = 60;
/** frames: { x, y, z, rx, ry, st }, rows(f): how far to the right of the track each row hangs (999: none), h: how high */
export function hang(frames, rows, h) { const o = []; for (const f of frames) if (f.st >= 0) o.push([f.x, f.y, f.z + h, f.rx, f.ry, ...rows(f).filter((x) => x < 900).slice(0, 4)]); if (!o.length) return; runs.push(o); if (runs.length > MAX) runs.shift(); }
/** Finds the rows next to the eye. */
export function nearRows(eye, light = 1) {
  let b = null, w = 55 ** 2; for (let i = runs.length - 1; i >= 0; i--) for (const f of runs[i]) { if (Math.abs(f[2] - 1.7 - eye.z) > 3) continue; const d = (f[0] - eye.x) ** 2 + (f[1] - eye.y) ** 2 + ((f[2] - 1.7 - eye.z) * 6) ** 2; if (d < w - 1e-6) { w = d; b = f; } } TUBES.n = 0; if (!b) return TUBES;
  for (let i = 5; i < b.length; i++) { TUBES.p[TUBES.n].set(b[0] + b[3] * b[i], b[1] + b[4] * b[i], b[2], 60); TUBES.d[TUBES.n++].set(-b[4], b[3], light, 0); } return TUBES;
}
