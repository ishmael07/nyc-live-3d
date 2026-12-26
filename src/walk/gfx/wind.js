// The one wind over the street. walk/weather.js says how strong it is on the mean and moves it on once in a frame; everybody else only asks. Metres, seconds, x east, y north.
//
//   wind.at(x, y, out)      [x, y] in m/s at a place now, gusts and all;  wind.gust(x, y): only by how much it is more or less than the mean there (about .4 to 1.6)
//   wind.mean, wind.here    m/s: the mean, and what blows at the eye now (sound, one flag);  wind.dir: where it blows to, length 1;  wind.from: where it comes from, degrees from north clockwise, as in a weather report
//   wind.set({ mean, from, gusty })   only the weather calls this, as often as it likes: nothing jumps. gusty: 1 as usual, 0 for a steady wind. wind.step(dt, x, y): once in a frame, x, y = the eye
//
// In a shader: { ...uniforms, ...WIND } and GLSL_WIND in front of main(); twice in one shader (two patches of the same material) does no harm. The numbers are the same as in at():
//   vec2 windAt(vec2 p)     m/s at the place p;  float gustAt(vec2 p)
//   uWindV                  xy where it blows to, z the mean in m/s, w gusty
//   uWindR                  xy how far the air has come since the start (metres), z how long that way was, w = here. All three start again after BOX metres, so:
//     what drifts           p.xy = mod(seed.xy*B + uWindR.xy - eye.xy + B*.5, B) - B*.5 + eye.xy with a box B that goes into BOX a whole number of times (26, 78, 32, 104, 8, 6, 4, 3, 2 ...): no jump, however the wind turns or rises
//     what waves            sin(6.2832*(k*uWindR.z/BOX + seed)) with a whole number k. Never speed*uTime: with a speed that changes that jumps
//     what falls            leans by the wind over its own speed of fall: windAt(p)/v
import * as THREE from 'three';

export const BOX = 1248, WAVES = [26, 26 / 3], SHARE = [0.35, 0.25]; // metres; length of the two sizes of gusts: at 4 m/s one of them passes in 6 and in 2 seconds
const N = WAVES.map((l) => Math.round(BOX / l)), { floor, sin, cos, atan2, PI } = Math, mod = (a, b) => ((a % b) + b) % b;
export const WIND = { uWindV: { value: new THREE.Vector4(0, 0, 0, 1) }, uWindR: { value: new THREE.Vector4() } };
/** -1..1, one number for each point of a net of n x n that repeats. Whole numbers, so that the graphics chip and we agree to the last bit. */
const roll = (i, j) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 65535) / 32767.5 - 1; };
function noise(x, y, n) { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = mod(i, n), b = mod(j, n), c = (a + 1) % n, d = (b + 1) % n, p = roll(a, b) + (roll(c, b) - roll(a, b)) * u, q = roll(a, d) + (roll(c, d) - roll(a, d)) * u; return p + (q - p) * v; }
export const GLSL_WIND = /* glsl */ `
#ifndef WIND_AT
#define WIND_AT
uniform vec4 uWindV, uWindR;
float windRoll(vec2 c, float n){ uvec2 u=uvec2(mod(c+.5,n)); uint h=u.x*73856093u^u.y*19349663u^0x5bd1e995u; h=(h^(h>>13u))*1274126177u; return float((h^(h>>16u))&65535u)/32767.5-1.; }
float windNoise(vec2 q, float n){ vec2 i=floor(q), f=q-i; f=f*f*(3.-2.*f); return mix(mix(windRoll(i,n),windRoll(i+vec2(1.,0.),n),f.x),mix(windRoll(i+vec2(0.,1.),n),windRoll(i+vec2(1.,1.),n),f.x),f.y); }
float gustAt(vec2 p){ p-=uWindR.xy; return 1.+uWindV.w*(${SHARE[0].toFixed(3)}*windNoise(p*${(1 / WAVES[0]).toFixed(9)},${N[0]}.)+${SHARE[1].toFixed(3)}*windNoise(p*${(1 / WAVES[1]).toFixed(9)},${N[1]}.)); }
vec2 windAt(vec2 p){ return uWindV.xy*uWindV.z*gustAt(p); }
#endif
`;
export function createWind({ U = WIND } = {}) {
  const V = U.uWindV.value, R = U.uWindR.value, dir = [0.83, -0.56]; let from = 0; // from the west-north-west: the water of the harbour runs with it too (walk/water.js)
  const api = {
    dir, get mean() { return V.z; }, get from() { return from; }, get here() { return R.w; }, get gusty() { return V.w; },
    set({ mean, from: a, gusty } = {}) {
      if (Number.isFinite(mean)) V.z = Math.max(0, mean); if (Number.isFinite(gusty)) V.w = Math.max(0, gusty); if (!Number.isFinite(a)) return; from = mod(a, 360); dir[0] = -sin((from * PI) / 180); dir[1] = -cos((from * PI) / 180); V.x = dir[0]; V.y = dir[1];
    },
    /** The air moves on by the mean; the gusts are carried along by it. */
    step(dt, x = 0, y = 0) { const s = V.z * dt; R.x = mod(R.x + dir[0] * s, BOX); R.y = mod(R.y + dir[1] * s, BOX); R.z = mod(R.z + s, BOX); R.w = V.z * api.gust(x, y); },
    gust(x, y) { const u = x - R.x, v = y - R.y; return 1 + V.w * (SHARE[0] * noise(u / WAVES[0], v / WAVES[0], N[0]) + SHARE[1] * noise(u / WAVES[1], v / WAVES[1], N[1])); },
    at(x, y, out = [0, 0]) { const g = V.z * api.gust(x, y); out[0] = dir[0] * g; out[1] = dir[1] * g; return out; },
  };
  api.set({ mean: 1.5, gusty: 1, from: (atan2(-dir[0], -dir[1]) * 180) / PI }); R.w = V.z; return api;
}
export const wind = createWind();
