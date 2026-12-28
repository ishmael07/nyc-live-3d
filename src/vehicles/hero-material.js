// Close-up shader ("hero" level). Real geometry with real openings, so the glass is a second, see-through pass.
// Extra inputs: aX = ambient occlusion, movement kind, two parameters
// WALK = on foot: view.js puts the light of the walk mode (walk/shade.js) in at the mark; sun shadows, the light between the houses and the mirrored street then come from there
//   iE = trains: doors right, doors left, wheel angle, metres travelled ; buses: doors, front wheels' angle (front part) or bend at the joint (rear part), wheel angle, metres travelled
//   iF = who sits and stands inside, one bit per place (two times 24), text of the sign inside a bus, bell rung
import * as THREE from 'three';
import { airy } from '../air.js';
import { M, H, KIND, DIGIT0 } from './ids.js';
import { FRONT_GLSL } from './fronts.js';
import { requestModel } from './models.js';
import { adsTexture, POSTER_GLSL } from './ads.js';
import { TAME_GLSL } from './material.js';
import { ROOM_GLSL } from './room.js';
import { LIVERY_GLSL } from './livery.js';

export { H, KIND };

const VERT = /* glsl */`
precision highp float;
attribute vec4 aCol, aUv, aX; attribute vec4 iA, iB, iC, iD, iE, iF;
uniform mat4 uVP; uniform vec3 uEye, uSunDir; uniform vec4 uDim; uniform float uBus;
varying vec3 vN, vV, vL; varying vec4 vCol, vUv, vX;
flat varying int vMat; flat varying vec4 vC, vD, vE, vF, vG; flat varying vec3 vSL;
#ifdef WALK
uniform vec3 uEyeW; varying vec3 vWpos;
#endif
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  float sp = uBus > 0.5 ? 0.0 : iB.z, cp = sqrt(1.0 - sp * sp), c = iB.x, s = iB.y;
  mat3 R = mat3(c * cp, s * cp, sp,  -s, c, 0.0,  -c * sp, -s * sp, cp);
  vec3 p = position, n = normal; int k = int(aX.y + 0.5); float hide = 0.0;
  if (k == 1) { float o = p.y < 0.0 ? iE.x : iE.y; p.x += sign(p.x - aX.z) * o * aX.w * 0.955; }
  else if (k == 2) { mat2 r = rot(-iE.z); p.xz = r * (p.xz - aX.zw) + aX.zw; n.xz = r * n.xz; }
  else if (k == 3) { hide = max(step(0.62, h1(aX.z * 7.13 + mod(floor(iD.z), 977.0) * 0.317 + iD.w * 3.0)), mod(floor((iB.w + 0.01) / 128.0), 2.0)); }
  else if (k == 4) { mat2 r = rot(aX.w * iE.x * 1.45); vec2 h = vec2(aX.z, -(uDim.x - 0.05)); p.xy = r * (p.xy - h) + h; n.xy = r * n.xy; }
  else if (k == 5) { float t = aX.z, d = p.x; mat2 r = rot(iE.y * t); vec2 mid = d > 0.0 ? rot(iE.y) * vec2(d, 0.0) : vec2(d, 0.0); p.xy = mid + r * vec2(0.0, p.y); n.xy = r * n.xy; }
  else if (k == 6) { hide = max(1.0 - mod(floor(iB.w + 0.01), 2.0), mod(floor((iB.w + 0.01) / 128.0), 2.0)); }
  else if (k == 7) { mat2 r = rot(-iE.z), q = rot(iE.y); p.xz = r * (p.xz - aX.zw) + aX.zw; n.xz = r * n.xz; vec2 h = vec2(aX.z, sign(p.y) * (uDim.x - 0.16)); p.xy = q * (p.xy - h) + h; n.xy = q * n.xy; }
  else if (k == 8) { hide = 1.0 - mod(floor((iB.w + 0.01) / 32.0), 2.0); }
  vec3 w = R * (p * iA.w) + iA.xyz;
  #ifdef WALK
    vWpos = w + uEyeW;
  #endif
  vN = R * n; vV = uEye - w; vL = p; vCol = vec4(aCol.rgb, 1.0); vMat = int(aCol.a * 255.0 + 0.5); vUv = aUv; vX = aX; vC = iC; vD = iD; vE = iE; vG = iF; vF = vec4(R[0], iB.w); vSL = uSunDir * R;
  /*hill:tilt iA.xyz+uEyeW*/gl_Position = hide > 0.5 ? vec4(2.0, 2.0, 2.0, 0.0) : uVP * vec4(w, 1.0);
#ifdef HILL_AT
  vV.z -= vHill;
#endif
}`;

const FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
varying vec3 vN, vV, vL; varying vec4 vCol, vUv, vX;
flat varying int vMat; flat varying vec4 vC, vD, vE, vF, vG; flat varying vec3 vSL;
uniform vec3 uSunDir, uSun, uSky, uGround; uniform float uNight;
#ifndef WALK
uniform float uTime;
#endif
/*WALK*/
uniform vec4 uDim;    // half width, floor, height, half length
uniform vec4 uIn;     // interior: half width, floor, ceiling, where the front ends (the lamps end at uXin.y)
uniform vec2 uXin;    // interior from..to
uniform vec4 uHoles[16]; uniform int uHoleN; // openings in the side walls: x0 x1 z0 z1, for sunlight on the floor
uniform vec3 uSeatA, uSeatB, uSign; uniform float uLed, uSideLed, uBus, uLen, uXoff, uBelly, uDoorTop; uniform int uFace;
uniform sampler2DArray uBullets, uText; uniform sampler2D uNoise, uAds;
// a line of text smaller than its own dots: the mean over the area of the pixel, eight looks, instead of the one dot that happens to be hit
float textArea(vec2 q, vec2 dx, vec2 dy, float layer) { float s = 0.0; for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++) s += textureGrad(uText, vec3(q + dx * (float(i) * 0.25 - 0.375) + dy * (float(j) * 0.5 - 0.25), layer), dx * 0.25, dy * 0.5).r; return s * 0.125; }
const float PI = 3.14159265;
vec3 lin(vec3 c) { return c * (c * (c * 0.305306 + 0.682171) + 0.012522878); }
float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float sdRR(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
float bit(float b) { return step(0.5, mod(floor((vF.w + 0.005) / b), 2.0)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float line(float x, float w) { float f = fwidth(x) + 1e-5; return (1.0 - smoothstep(w - f * 0.5, w + f, abs(x))) * min(1.0, 2.0 * w / f + 0.15); }
vec3 Sun, Sky, Gnd; float Night, Tun;
// The street around: sky, a row of house fronts, asphalt. ro blurs it. In tunnels: darkness with lamps going by.
// The houses across the street as the sides of the vehicle see them: a row of fronts some 13 m away that slides by as it moves.
// r = reflected ray, k = how far this holds (not for the ends of the vehicle)
vec3 facing(vec3 r, float ro, vec3 sky, out float k) {
  float sy = dot(r, vec3(-vF.y, vF.x, 0.0)); k = smoothstep(0.16, 0.42, abs(sy)) * (1.0 - Tun); if (k < 0.01) return sky;
  float d = 13.0 / abs(sy), x = vL.x + vE.w + dot(r, vF.xyz) * d + (sy > 0.0 ? 400.0 : 0.0), z = vL.z + r.z * d, bx = 0.05 + ro * 1.6, bz = 0.10 + ro * d * 0.42;
  float u = x / 7.4, id = floor(u), f = u - id, nx = id + (f > 0.5 ? 1.0 : -1.0), own = 0.5 + 0.5 * smoothstep(0.0, bx / 7.4 + 0.002, min(f, 1.0 - f)), a = mix(h1(mod(nx, 211.0)), h1(mod(id, 211.0)), own);
  float top = 7.5 + 15.0 * a * a, wall = smoothstep(top + bz, top - bz, z), low = smoothstep(bz * 0.6, -bz * 0.6, z), car = smoothstep(1.35 + bz * 0.5, 1.15 - bz * 0.5, z) * smoothstep(0.42, 0.34 - bx * 0.05, abs(fract(x / 5.9) - 0.5)) * step(0.25, h1(mod(floor(x / 5.9), 97.0)));
  float g = fract(a * 7.31), lightOn = 0.35 + 0.65 * max(0.0, dot(vec3(vF.y, -vF.x, 0.0) * sign(sy), uSunDir)); vec3 tone = g < 0.45 ? mix(vec3(0.34, 0.17, 0.12), vec3(0.42, 0.25, 0.18), a) : g < 0.75 ? vec3(0.50, 0.45, 0.37) : vec3(0.33, 0.34, 0.35);
  vec3 w = tone * (Sky * 0.40 + Sun * 0.20 * lightOn + Night * vec3(0.09, 0.07, 0.045));
  float wx = 1.0 - smoothstep(0.20, 0.27 + bx * 0.3, abs(fract(x / 2.1) - 0.5)), wz = 1.0 - smoothstep(0.24, 0.31 + bz * 0.25, abs(fract((z - 1.2) / 3.3) - 0.5)), win = wx * wz * step(3.9, z + bz) * (1.0 - smoothstep(0.10, 0.45, ro) * 0.7);
  w = mix(w, sky * 0.16 + Night * vec3(1.0, 0.70, 0.36) * 0.75 * step(0.55, h1(mod(floor(x / 2.1) * 3.0 + floor((z - 1.2) / 3.3) * 17.0, 401.0))), win * 0.85);
  w = mix(w, vec3(0.035) + sky * 0.10 + Night * vec3(1.0, 0.80, 0.52) * 0.35 * step(0.4, a), smoothstep(3.7 + bz * 0.4, 3.4 - bz * 0.4, z) * 0.7); // shop fronts
  vec3 c = mix(sky, w, wall); c = mix(c, sky * (0.10 + 0.35 * h1(mod(floor(x / 5.9), 53.0))), car * 0.85);
  return mix(c, Gnd * 0.15 + Sun * 0.035 + Night * vec3(0.05, 0.04, 0.028), low);
}
vec3 envMap(vec3 r, float ro) {
  if (Tun > 0.5) {
    float side = max(abs(dot(r, vec3(-vF.y, vF.x, 0.0))), 0.08), along = dot(r, vF.xyz) / side * 1.3 + vL.x + vE.w, f = abs(fract(along / 12.0) - 0.5) * 12.0, up = r.z / side;
    float lamp = smoothstep(0.55 + ro * 4.0, 0.0, f) * smoothstep(0.35 + ro, 0.0, abs(up - 0.75)) / (1.0 + ro * 5.0);
    return vec3(0.034, 0.031, 0.028) * (0.6 + 0.5 * r.z) + vec3(1.0, 0.86, 0.62) * lamp * 0.9;
  }
  #ifdef WALK
    if (uUnder < 0.5) return envL(vWpos, r, max(ro, 0.02));
  #endif
  float az = atan(r.y, r.x) * 3.1830989 + 10.0, id = floor(az), f = fract(az), b = 0.04 + ro * 1.3;
  float a0 = h1(id), a1 = h1(mod(id + 1.0, 20.0)), q = smoothstep(1.0 - min(b, 1.0), 1.0, f), tone = mix(a0, a1, q);
  float top = 0.10 + 0.55 * tone * tone, isB = smoothstep(top + b * 0.35 + 0.005, top - b * 0.35 - 0.005, r.z);
  vec3 sky = Sky * (0.40 + 0.34 * clamp(r.z, 0.0, 1.0)) + Sun * 0.085 + Sky * 0.16 * smoothstep(0.35, 0.75, texture2D(uNoise, r.xy / (0.35 + max(r.z, 0.0)) * 0.11).g) * (1.0 - Night);
  vec3 wall = mix(vec3(0.30, 0.19, 0.14), vec3(0.36, 0.35, 0.33), fract(tone * 7.7)) * (Sky * 0.42 + Sun * 0.16 * (0.35 + 0.65 * max(0.0, dot(normalize(vec3(-r.xy, 0.001)), uSunDir))));
  float wx = smoothstep(0.20, 0.36, abs(fract(f * 5.0) - 0.5)), wz = smoothstep(0.17, 0.33, abs(fract(r.z * 26.0) - 0.5)), win = (1.0 - wx) * (1.0 - wz) * (1.0 - smoothstep(0.05, 0.3, ro)) * (0.45 + 0.55 * Night);
  wall = mix(wall, wall * 0.35 + Night * vec3(1.0, 0.72, 0.38) * step(0.62, h1(floor(f * 5.0) + id * 9.0 + floor(r.z * 26.0) * 31.0)) * 0.55, win);
  vec3 c = mix(sky, wall, isB);
  { float k; vec3 s = facing(r, ro, sky, k); c = mix(c, s, k); }
  vec3 low = Gnd * 0.17 + Sun * 0.035 + Night * vec3(0.05, 0.04, 0.028);
  c += Night * vec3(1.0, 0.75, 0.42) * 0.5 * smoothstep(0.10 + ro * 0.4, 0.0, length(vec2(abs(f - 0.5), (r.z - 0.22) * 2.0))) / (1.0 + ro * 6.0);
  return mix(low, c, smoothstep(-0.02 - ro * 0.5, 0.02 + ro * 0.5, r.z));
}
// The same street for anything that is not a mirror: ground, a darker band at the horizon, sky, and faint upright streaks
vec3 envSoft(vec3 r, float ro) {
  if (Tun > 0.5) { // walls and lamps of the tunnel or station, smeared
    float along = dot(r, vF.xyz) * 1.6 / max(abs(dot(r, vec3(-vF.y, vF.x, 0.0))), 0.45) + vL.x + vE.w, f = abs(fract(along / 12.0) - 0.5) * 12.0;
    if (bit(64.0) > 0.5) { // a lit station: tiled wall above, platform below, columns going by, the long rows of tubes
      float cm = smoothstep(1.0, 0.1, abs(fract(along / 4.572) - 0.5) * 4.572), z = r.z + 0.04; vec3 w = mix(vec3(0.20, 0.19, 0.175), vec3(0.62, 0.60, 0.54), smoothstep(-0.16, 0.10, z)); w = mix(w, vec3(0.30, 0.285, 0.26), smoothstep(0.28, 0.55, z)); w = mix(w, vec3(0.07, 0.066, 0.06), smoothstep(-0.25, -0.75, z));
      w *= 1.0 - 0.42 * cm * smoothstep(-0.30, 0.0, z) * smoothstep(0.6, 0.3, z); return w * 0.86 + vec3(1.0, 0.97, 0.90) * 0.85 * smoothstep(0.17 + ro * 0.2, 0.0, abs(z - 0.52)); }
    float st = 1.0; return st * vec3(0.19, 0.174, 0.150) * smoothstep(-0.9, 0.9, r.z) + vec3(1.0, 0.86, 0.62) * 0.16 * smoothstep(4.5, 0.0, f) * smoothstep(-0.5, 0.7, r.z);
  }
  #ifdef WALK
    if (uUnder < 0.5) return envL(vWpos, r, max(ro, 0.05));
  #endif
  float b = 0.10 + ro * 0.75, st = textureLod(uNoise, vec2(atan(r.y, r.x) * 0.3183099, 0.37), 3.0).g - 0.5, up = r.z;
  vec3 sky = Sky * (0.46 + 0.30 * clamp(up, 0.0, 1.0)) + Sun * 0.10, hor = sky * vec3(0.60, 0.565, 0.53), low = Gnd * 0.20 + Sun * 0.045 + Night * vec3(0.05, 0.04, 0.028);
  vec3 c = mix(low, hor, smoothstep(-b, b * 0.6, up)); c = mix(c, sky, smoothstep(0.02 + st * 0.22, 0.24 + b * 0.8 + st * 0.22, up)); c += Night * vec3(1.0, 0.75, 0.42) * 0.07 * smoothstep(0.55, 0.0, abs(up - 0.2));
  { float k; vec3 s = facing(r, ro, sky, k); c = mix(c, s, k * 0.72); }
  c *= 1.0 + st * 0.45; return mix(c, vec3(dot(c, vec3(0.30, 0.55, 0.15))), 0.55);
}
${LIVERY_GLSL}${FRONT_GLSL}${POSTER_GLSL}${TAME_GLSL}${ROOM_GLSL}
#ifdef GLASS
#ifndef LITE
uniform vec4 uFolk[48]; uniform int uFolkN; // the places: where, seated
#endif
// What the panes of a lit vehicle mirror of it: lamps, car cards, the other windows, seats and whoever is there. p and d in the metres of the vehicle
vec3 cabin(vec3 p, vec3 d) {
  d += (1.0 - step(1e-3, abs(d))) * 2e-3; float H = uIn.x, f = uIn.y, s = d.y < 0.0 ? -1.0 : 1.0, bus = step(0.5, uBus), ty = (s * H - p.y) / d.y, tz = ((d.z > 0.0 ? uIn.z : f) - p.z) / d.z, tx = ((d.x > 0.0 ? uIn.w : uXin.x) - p.x) / d.x, t = min(ty, min(tz, tx)); vec3 q = p + d * t, c = vec3(0.34); float h = q.z - f;
  if (uRoom.x > 0.5) { c = (roomR(p, d, 0.02, 0.0) + rowsR(p.yz, d, 0.02) * TUBE) * 7.0; }
  else { if (t == tz) { float y = abs(q.y); c = d.z > 0.0 ? mix(vec3(0.40) + 0.25 * smoothstep(0.5, 0.0, abs(y - H + 0.36)), vec3(2.6), smoothstep(H - 0.46, H - 0.44, y) * smoothstep(H - 0.27, H - 0.29, y)) : vec3(0.05); }
  else if (t == ty) {
    float w = 0.0; for (int i = 0; i < 16; i++) { if (i >= uHoleN) break; vec4 o = uHoles[i]; vec2 a = smoothstep(vec2(-0.015), vec2(0.015), q.xz - o.xz) * smoothstep(vec2(-0.015), vec2(0.015), o.yw - q.xz); w = max(w, a.x * a.y); }
    c = mix(vec3(0.34) * smoothstep(0.0, 0.5, h), vec3(0.012), w);
    if (q.z > uIn.z - 0.20) { float a = h1(floor(q.x / 0.8) + s * 9.0); c = mix(vec3(0.5, 0.46, 0.38), vec3(a, fract(a * 7.0), fract(a * 13.0)), 0.6) * 0.6; }
    else if (bus < 0.5 && h < 0.87 && w < 0.5) c = mix(uSeatA, uSeatB, step(0.5, fract(q.x / 0.91))) * 0.8 * smoothstep(0.30, 0.55, h);
  }
  // the seats: rows of backs in a bus, benches along the walls in a train
  float e = H - mix(0.46, 0.90, bus), per = f > 1.1 ? 0.80 : 0.76, x0 = uXin.x + 0.46, ta = (s * e - p.y) / d.y;
  if (ta > 0.0 && ta < t) { vec3 a = p + d * ta; float u = mod(a.x - x0, per), k = a.z - f; if (bus > 0.5 ? a.x < uXin.y - 0.6 && k < 0.98 && k > 0.38 && (u < 0.11 || (k < 0.46 && u < 0.54)) : k < 0.46 && k > 0.36) { t = ta; c = uSeatA * (bus > 0.5 ? 0.45 : 0.6); } }
  if (d.z < 0.0) for (int i = 0; i < 2; i++) { float b = (f + (i == 0 ? 0.98 : 0.455) - p.z) / d.z; if (b < 0.0 || b > t || (i == 0 && bus < 0.5)) continue; vec3 a = p + d * b; float u = mod(a.x - x0, per); if (abs(a.y) > e && (bus < 0.5 || (a.x < uXin.y - 0.6 && u < (i == 0 ? 0.12 : 0.56)))) { t = b; c = mix(uSeatB, uSeatA, bus > 0.5 ? step(0.5, float(1 - i)) : step(0.5, fract(a.x / 0.91))) * 0.95; } }
  }
  if (bus > 0.5) for (int i = 0; i < 2; i++) { vec2 r = vec2(i == 0 ? H - 0.62 : 0.62 - H, uIn.z - 0.075) - p.yz, v = d.yz; float b = dot(r, v) / dot(v, v); if (b > 0.0 && b < t && length(r - v * b) < 0.022) { t = b; c = vec3(0.70, 0.47, 0.02); } } // yellow rails
  #ifndef LITE
  for (int i = 0; i < 48; i++) { // people: a head on a body, each with a colour of its own
    if (i >= uFolkN) break; float m = i < 24 ? vG.x / exp2(float(i)) : vG.y / exp2(float(i - 24)); if (mod(floor(m), 2.0) < 0.5) continue;
    vec4 P = uFolk[i]; float a = h1(float(i) * 1.7), top = mix(1.60, 1.17, P.w); vec3 o = P.xyz + vec3(0.0, 0.0, top) - p; float b = dot(o, d) / dot(d, d); vec3 r = d * b - o; float l = length(r * vec3(1.0, 1.0, 0.82));
    if (b > 0.0 && b < t && l < 0.105) { t = b; c = mix(vec3(0.03), mix(vec3(0.55, 0.36, 0.26), vec3(0.16, 0.08, 0.05), a), smoothstep(0.03, 0.0, r.z)) * (0.55 + 4.0 * max(r.z, 0.0)); continue; }
    vec3 S = vec3(mix(1.0, 1.5, bus), mix(1.5, 1.0, bus), 0.60), v = d * S; /* shoulders across the way they look */ o = (P.xyz + vec3(0.0, 0.0, top - mix(0.50, 0.42, P.w)) - p) * S; b = dot(o, v) / dot(v, v); r = v * b - o; l = length(r); if (b > 0.0 && b < t && l < 0.21) { t = b; vec3 k = fract(a * vec3(9.0, 23.0, 57.0)); c = (vec3(0.04, 0.045, 0.06) + 0.22 * k.x * mix(vec3(1.0), k, 0.55)) * (0.5 + 4.0 * max(r.z, 0.0)); }
  }
  #endif
  return c;
}
#endif
void main() {
  float share = fract(vF.w + 0.005); if (share > 0.015 && (ign(gl_FragCoord.xy) < share) == (bit(16.0) > 0.5)) discard; // fading between two levels of detail
  int m = vMat; Tun = bit(8.0); Night = mix(uNight, 1.0, Tun); Sun = uSun * (1.0 - Tun); Sky = mix(uSky, vec3(0.05, 0.05, 0.055), Tun); Gnd = mix(uGround, vec3(0.05, 0.045, 0.04), Tun);
  vec3 V = normalize(vV), ng = normalize(cross(dFdx(vV), dFdy(vV))); if (dot(ng, V) < 0.0) ng = -ng;
  vec3 n = normalize(vN); if (dot(n, ng) < 0.0) n = -n;
  vec2 uv = vUv.xy, hs = vUv.zw; int kind = int(vX.y + 0.5);
  if (kind == 1 && abs(vL.x - vX.z) > vX.w + 0.004) discard;           // leaf inside its pocket
  #ifdef GLASS
    vec4 nz = texture2D(uNoise, vec2(vL.x + vL.y, vL.z) * 0.35);
    vec3 nb = normalize(n + (vec3(nz.g, nz.b, nz.r) - 0.5) * 0.012);
    vec3 R = reflect(-V, nb); float c0 = max(dot(nb, V), 0.0), F = mix(0.14, 0.075, uBus); F += (1.0 - F) * pow(1.0 - c0, 3.6);
    float dirt = 0.035 + 0.10 * smoothstep(0.45, 0.9, nz.g) + 0.05 * smoothstep(0.75, 0.95, texture2D(uNoise, vec2(vL.x + vL.y, vL.z) * vec2(1.7, 0.2)).b);
    if (hs.x > 0.0) dirt += smoothstep(0.10, 0.0, -sdRR(uv, hs, 0.07)) * 0.10;
    vec3 lit = (Sun * max(dot(n, uSunDir), 0.0) + Sky) / PI + Night * 0.05;
    #ifdef WALK
      if (uUnder < 0.5 && Tun < 0.5) { Sun *= sunVis(vWpos, dot(n, uSunDir) > 0.0 ? n : -n); lit = (Sun * max(dot(n, uSunDir), 0.0) + volE(vWpos, n) + lampE(vWpos, n)) / PI; }
    #endif
    vec3 c = envMap(R, 0.0) * F + vec3(0.55) * lit * dirt * mix(0.55, 0.12, uBus) + Sun * pow(max(dot(R, uSunDir), 0.0), 900.0) * 12.0 * F;
    float tint = vCol.r * mix(0.64, 1.0, Night); if (uBus < 0.5) tint *= vL.x > uXin.y - 0.05 ? 0.42 : 1.0; else if (abs(dot(n, vF.xyz)) < 0.6) tint *= mix(0.25, 0.85, Night); /* dark cab; tinted bus windows */ float al = 1.0 - (1.0 - F) * tint * (1.0 - dirt * 0.8);
    if (dot(vN, V) < 0.0 || vCol.g > 0.5) { // seen from a seat: the pane mirrors the lit cabin, at night stronger than what is left of the street
      float f = mix(0.068, 0.12, Tun) + 0.85 * pow(1.0 - c0, 5.0), lit2 = mix(0.34, 1.0, Night); vec3 D = vec3(dot(R, vF.xyz), dot(R, vec3(-vF.y, vF.x, 0.0)), R.z);
      if (vCol.g > 0.5) { tint = vCol.r; f *= 0.6; } else tint = mix(pow(tint, 0.35), mix(0.86, 0.60, uBus), Night); dirt *= 0.3;
      c = (cabin(vL, D) * vec3(1.0, 0.965, 0.90) * lit2 * (vL.x > uXin.y ? 0.22 : 1.0) + Sky * 0.05 * (1.0 - Night)) * f + vec3(0.55) * lit * dirt * 0.10; al = 1.0 - (1.0 - f) * tint * (1.0 - dirt * 0.8); }
    c += vec3(0.010, 0.013, 0.012) * (1.0 - tint);
    c += bit(4.0) * mix(vC.rgb, vec3(1.0), 0.2) * 0.05 * (0.75 + 0.25 * sin(uTime * 5.0));
    gl_FragColor = vec4(c, clamp(al, 0.0, 1.0));
    #include <colorspace_fragment>
    return;
  #else
  vec3 col = lin(vCol.rgb), emit = vec3(0.0); float metal = 0.0, ro = 0.55, aniso = 0.0, spec = 0.04, ao = vX.x, dirtK = 0.35, groove = 0.0;
  vec4 nzA = texture2D(uNoise, vec2(vL.x + vL.y * 0.7, vL.z) * 0.23), nzB = texture2D(uNoise, vec2((vL.x + vL.y) * 0.9, vL.z * 0.13)), nzC = texture2D(uNoise, vec2((vL.x + vL.y) * 0.35, vL.z * 5.0));
  vec3 fwd = vF.xyz, up = vec3(0.0, 0.0, 1.0);
  bool room = uRoom.x > 0.5, inside = abs(vL.y) < uIn.x + (room && uBus < 0.5 ? 0.047 : 0.022) && vL.z > uIn.y - 0.012 && vL.z < uIn.z + (room ? 0.04 : 0.012) - (uBus > 0.5 && uWave.y < 0.5 ? max(abs(vL.y) - 0.62, 0.0) * 0.4 : 0.0) && vL.x > uXin.x && vL.x < uIn.w && !(m == ${M.BUS} || (uBus > 0.5 && (m == ${H.CAST} || kind == ${KIND.WHEEL} || kind == ${KIND.STEER}))); // wheels and their arches reach into the box of the cabin, its light does not reach them
  if (uBus > 0.5 && inside && (m == ${H.LINER} || m == ${H.PLASTIC}) && abs(vL.y) > uIn.x - 0.005 && vL.z < 1.12 && sign(vL.y) * dot(V, vec3(-fwd.y, fwd.x, 0.0)) > 0.0) { inside = false; col = vec3(0.018); } // the back of the lining, seen through the arch of a wheel
  if (m == ${H.FOLD}) inside = dot(vec2(dot(V, vec3(-fwd.y, fwd.x, 0.0)), V.z), vec2(vL.y / 1.25, (vL.z - 1.65) / 1.35)) < 0.0; // the bellows from within or from the street
  float lampOn = mix(0.34, 1.0, Night) * (uBus > 0.5 ? mix(1.0, 0.14, smoothstep(uXin.y - 1.3, uXin.y + 0.5, vL.x)) : 1.0), ends = max(bit(1.0), bit(2.0));
  float side = step(0.7, abs(dot(n, vec3(-fwd.y, fwd.x, 0.0))));
  if (m == ${M.STEEL} || m == ${M.RSTEEL} || m == ${M.FLUTE} || m == ${H.DOOR}) {
    metal = 1.0; ro = 0.34 + 0.06 * nzA.g; aniso = 1.0; spec = 0.0;
    float pan = floor((vL.x + 40.0) / 2.21 + 0.5), ph = h1(pan + floor((vL.z - uIn.y) / 0.70) * 13.0); col *= 0.965 + 0.05 * ph + 0.11 * (nzC.r - 0.5) * (1.0 - smoothstep(0.004, 0.02, fwidth(vL.z)));
    if (m == ${M.STEEL} && inside && room && hs.x > 0.5) { float q = vL.x / 0.021, w = 1.0 - smoothstep(0.25, 0.7, fwidth(q)); n = normalize(n + fwd * sin(q * 2.0 * PI) * 0.55 * w); col *= 1.0 - 0.30 * smoothstep(0.55, 1.0, cos(q * 2.0 * PI)) * w; } /* ribbed sheet behind the pictures */
    if (m == ${M.STEEL} && !inside) { float sx = (fract((vL.x + 40.0) / 2.21 + 0.5) - 0.5) * 2.21; groove = line(sx, 0.0025) * side;
      float px = fwidth(vL.z) + fwidth(vL.x), near = 1.0 - smoothstep(0.004, 0.010, px); // spot welds along the seams
      if (side > 0.5 && near > 0.0) { vec2 g = vec2(abs(sx) - 0.024, (fract(vL.z / 0.05) - 0.5) * 0.05); float dd = length(g); n = normalize(n + (fwd * sign(sx) * g.x + up * g.y) * 26.0 * smoothstep(0.0075, 0.003, dd) * near); col *= 1.0 - 0.10 * smoothstep(0.0075, 0.005, dd) * near; }
      if (side > 0.5) for (int i = 0; i < 16; i++) { if (i >= uHoleN) break; vec4 h = uHoles[i]; vec2 c = 0.5 * (h.xz + h.yw), z = 0.5 * (h.yw - h.xz); if (z.x < 0.36 || h.z < uIn.y + 0.45) continue; // polished frame around each window
        float d = sdRR(vL.xz - c, z + 0.062, 0.13); if (d > 0.012 || d < -0.075) continue; float in1 = smoothstep(px, -px, d), rise = smoothstep(-0.052, -0.004, d); vec2 dir = normalize(vL.xz - c); ro = mix(ro, 0.20, in1); aniso = mix(aniso, 0.0, in1); col *= 1.0 + 0.10 * in1;
        n = normalize(n + (fwd * dir.x + up * dir.y) * (0.55 * smoothstep(0.35, 1.0, rise) - 0.35 * smoothstep(0.3, 0.0, rise)) * in1); groove = max(groove * (1.0 - in1), max(line(d, 0.0025), line(d + 0.055, 0.003) * 0.8)); }
    }
    vec2 w = vec2(texture2D(uNoise, vec2(vL.x * 0.11, vL.z * 0.21) + ph).g, texture2D(uNoise, vec2(vL.x * 0.13 + 0.5, vL.z * 0.17) + ph).g) - 0.5; // oil canning of thin sheet
    n = normalize(n + (fwd * w.x + up * w.y) * (m == ${H.DOOR} ? 0.010 : 0.016));
    if (m == ${M.FLUTE}) { float f = vL.z / 0.052, wf = fwidth(f), k = 1.0 - smoothstep(0.25, 0.7, wf), a = f * 2.0 * PI; n = normalize(n + up * 0.75 * sin(a) * k); ao *= 1.0 - k * 0.42 * smoothstep(0.35, 1.0, cos(a)); dirtK = 0.5; }
  }
  else if (m == ${H.FACE}) { vec4 f = frontPaint(vec2(vL.y, vL.z - uIn.y), uDim.x, uFace, lin(vCol.rgb), ro, groove); col = f.rgb; metal = f.a; aniso = f.a; spec = 0.035; n = normalize(n + (vec3(nzA.g, nzA.r, nzA.b) - 0.5) * 0.012); if (f.a > 0.5) col *= 0.98 + 0.11 * (nzC.r - 0.5) * (1.0 - smoothstep(0.004, 0.02, fwidth(vL.z))); dirtK = 0.35; ro += 0.08 * nzA.g; }
  else if (m == ${H.SKIN}) { float roofy = smoothstep(uIn.y + 2.0, uIn.y + 2.2, vL.z); metal = 0.85 * (1.0 - roofy * 0.55); aniso = 0.7; ro = mix(0.34, 0.6, roofy); col *= 1.0 - 0.25 * roofy; }
  else if (m == ${M.ROOF}) { ro = 0.62; metal = 0.25; float f = vL.x / 0.45, w = fwidth(f); groove = (1.0 - smoothstep(0.0, 0.06 + w, abs(fract(f) - 0.5))) * 0.6; col *= mix(1.0, 0.55 + 0.6 * nzA.g, 0.7); dirtK = 0.0; }
  else if (m == ${M.PAINT} || m == ${H.PLASTIC}) { ro = 0.5; }
  else if (m == ${H.GLOSS} || m == ${M.RPAINT}) { ro = 0.16; spec = 0.05; if (room && uBus > 0.5) col *= 1.0 + 0.55 * smoothstep(0.4, 0.8, vCol.r - vCol.b); if (m == ${M.RPAINT} && sdRR(uv, hs, min(hs.x, hs.y) * 0.45) > 0.0) discard; }
  else if (m == ${M.BUS} && dot(vN, V) < 0.0) { col = vec3(0.030, 0.032, 0.035); ro = 0.6; dirtK = 0.0; } // lining of the front, seen from inside
  else if (m == ${M.BUS}) { col = busPaint(vL, abs(vCol.r - 1.0) < 0.01 ? vec3(1.0, 0.0, 0.0) : abs(vCol.g - 1.0) < 0.01 ? vec3(-1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)); ro = 0.17; spec = 0.05; n = normalize(n + (fwd * (nzA.g - 0.5) + up * (texture2D(uNoise, vL.xz * 0.12).g - 0.5)) * 0.03); dirtK = 0.55;
    float sx = (fract((vL.x + 40.0) / 1.42) - 0.5) * 1.42; groove = max(line(sx, 0.0025) * step(vL.z, uIn.y + 0.75), line(vL.z - uIn.y - 0.75, 0.0025)) * side; }
  else if (m == ${H.CAST}) { ro = 0.72; col = mix(col, lin(vec3(0.27, 0.215, 0.165)), 0.18 + 0.55 * smoothstep(0.35, 0.8, nzA.g)); dirtK = 0.0; }
  else if (m == ${H.TREAD}) { metal = 1.0; ro = 0.22; aniso = 0.5; dirtK = 0.0; }
  else if (m == ${H.WOOD} && hs.x > 0.5) { float gr = texture2D(uNoise, vec2(vL.x + vL.y, vL.z * 0.06) * 2.6).r, fi = texture2D(uNoise, vec2(vL.x + vL.y, vL.z * 0.03) * 9.0).g; col *= 0.62 + 0.55 * gr + 0.25 * fi; ro = 0.24; spec = 0.045; dirtK = 0.0; } /* wood printed on laminate */
  else if (m == ${H.WOOD}) { ro = 0.8; col *= 0.7 + 0.5 * nzC.r; dirtK = 0.0; }
  else if (m == ${H.SPRING}) { float q = uv.x / 0.04, k = cos(q * 2.0 * PI); n = normalize(n + (hs.x > 0.5 ? up : fwd) * sin(q * 2.0 * PI) * 0.9); col *= 0.35 + 0.65 * smoothstep(-0.7, 0.4, k); ro = 0.6; dirtK = 0.0; }
  else if (m == ${H.RUBBER}) { ro = 0.62; spec = 0.035; dirtK = 0.5; }
  else if (m == ${H.FOLD}) { ro = 0.8; spec = inside ? 0.008 : 0.03; }
  else if (m == ${H.TYRE}) { ro = 0.78; spec = 0.03; float r = hs.y; col = vec3(0.012) * (0.8 + 0.7 * nzA.g); float tr = step(hs.x - 0.006, r); col *= 1.0 - 0.6 * tr * step(0.5, fract(uv.x * 14.0)); groove = max(line(r - hs.x * 0.86, 0.003), line(r - hs.x * 0.72, 0.002)) * (1.0 - tr); dirtK = 0.25; }
  else if (m == ${H.RIM}) { metal = 0.9; ro = 0.32; dirtK = 0.3; }
  else if (m == ${H.MIRROR}) { metal = 1.0; ro = 0.02; col = vec3(0.85); dirtK = 0.0; }
  else if (m == ${H.OPGLASS}) { ro = 0.04; spec = 0.06; col = vec3(0.008); dirtK = 0.1; }
  else if (m == ${H.STEP}) { ro = 0.45; metal = 0.6; col = lin(vec3(0.6)) * (0.6 + 0.4 * step(0.5, fract((vL.x + vL.y) / 0.03))); }
  else if (m == ${H.SEAT}) { // uv.x = seat number along the bench, uv.y 0 front edge .. 1 top; hs.x = alternate colours, hs.y = second colour
    float sx = fract(uv.x), id = floor(uv.x);
    if (uBus > 0.5) { // a hard shell with a thin pad that is sewn at the rim and shiny where most people sit
      float cu = step(uv.y, 0.52); vec2 g = vec2(sx - 0.5, (uv.y - mix(0.755, 0.245, cu)) * mix(1.0, 1.05, cu)), hf = vec2(0.40, mix(0.195, 0.215, cu)); float d = sdRR(g, hf, 0.07), pw = fwidth(d) + 1e-4, pad = uv.y > 1.5 ? 0.0 : smoothstep(pw, -pw, d);
      float near = 1.0 - smoothstep(0.004, 0.02, fwidth(sx)), fl = step(0.90, texture2D(uNoise, vec2(sx * 0.45 + id * 0.37, uv.y * 0.45)).a), wear = smoothstep(0.5, 0.0, length(g / hf)) * texture2D(uNoise, g * 0.9 + id * 0.13).g;
      col = mix(uSeatA * (0.90 + 0.12 * nzA.g), uSeatB * (0.92 + 0.35 * wear) + vec3(0.05, 0.09, 0.16) * mix(0.10, fl, near) * 0.7, pad); ro = mix(0.34, mix(0.50, 0.34, wear), pad); spec = 0.045; dirtK = 0.0;
      groove = 0.75 * smoothstep(0.016 + pw, 0.0, abs(d)) * step(uv.y, 1.5); ao *= 1.0 - 0.35 * step(uv.y, 1.5) * smoothstep(0.10, 0.0, abs(uv.y - 0.51)); n = normalize(n + fwd * g.x * 0.0 + vec3(-fwd.y, fwd.x, 0.0) * g.x * 0.5 * pad); }
    else { col = mix(uSeatA, uSeatB, hs.x > 0.5 ? step(0.5, fract(id * 0.5 + hs.y * 0.5)) : step(0.5, hs.y));
    if (room && hs.x > 2.5) { // single seats: a cream shell with the coloured seat set into it. uv = across from the middle, along from the front edge; hs = 3 + colour, width
      vec2 g = vec2(uv.x, uv.y - 0.401), hf = vec2(hs.y * 0.5 - 0.0085 - 0.020 * smoothstep(0.40, 0.80, uv.y), 0.385); float r = uv.y > 0.4 ? 0.055 : 0.022, d = sdRR(g, hf, r), pw = fwidth(d) + 1e-4, in1 = smoothstep(pw, -pw, d), k = hs.x - 3.0;
      vec3 hue = k < 0.5 ? vec3(0.80, 0.37, 0.022) : k < 1.5 ? vec3(0.76, 0.155, 0.014) : vec3(0.58, 0.050, 0.020); float rub = texture2D(uNoise, vec2(vL.x + vL.y, vL.z) * 0.8).g; col = mix(lin(vec3(0.86, 0.81, 0.69)) * (0.90 + 0.14 * nzA.g), hue * (0.93 + 0.12 * rub), in1);
      col = mix(col, lin(vec3(0.42, 0.36, 0.27)), (1.0 - in1) * 0.35 * smoothstep(0.55, 0.85, texture2D(uNoise, vec2(vL.x + vL.y, vL.z) * 1.7).g)); groove = 0.55 * smoothstep(0.0022 + pw, 0.0, abs(d)); ro = mix(0.36, 0.15 + 0.12 * rub, in1); spec = 0.05; dirtK = 0.0; }
    else if (room) { ro = 0.13 + 0.10 * nzA.g + 0.10 * smoothstep(0.55, 0.8, texture2D(uNoise, vL.xy * 0.9).g); spec = 0.05; dirtK = 0.0; }
    else { float e = min(sx, 1.0 - sx); ao *= 0.45 + 0.55 * smoothstep(0.0, 0.10, e); n = normalize(n + fwd * (sx - 0.5) * -0.55 * smoothstep(0.5, 0.1, e)); ro = 0.36; spec = 0.045; dirtK = 0.0; } } }
  else if (m == ${H.FLOOR} && room) { // rubber with flecks of colour in it, polished down the middle where everybody walks, grey with dust along the edges
    vec2 g = vL.xy / (hs.y > 1.5 ? 0.0085 : 0.011); float px = max(fwidth(g.x), fwidth(g.y)), near = 1.0 - smoothstep(0.35, 1.1, px), r = h1(dot(mod(floor(g), 1024.0), vec2(1.0, 57.31))), r2 = fract(r * 57.7), r3 = fract(r * 311.3); vec2 f = fract(g) - 0.5 - (vec2(r2, r3) - 0.5) * 0.5; float dots = step(1.0 - 0.17 * hs.x - 0.16 * min(hs.y, 1.0), r) * smoothstep(0.34, 0.20, length(f * vec2(1.0, 0.7 + r3)));
    vec3 fl = hs.y > 1.5 ? vec3(0.085, 0.085, 0.09) * (0.6 + 0.9 * r3) : hs.y > 0.5 ? (r2 < 0.72 ? vec3(0.62, 0.40, 0.13) : vec3(0.50, 0.52, 0.66)) : mix(vec3(0.42, 0.39, 0.38), vec3(0.40, 0.30, 0.28), r2); float cl = texture2D(uNoise, vL.xy * 0.31).g, sc = texture2D(uNoise, vec2(vL.y * 0.55, vL.x * 0.07) + 0.3).b, edge = smoothstep(uIn.x - 0.62, uIn.x - 0.02, abs(vL.y));
    col = mix(mix(col, fl, 0.045 * hs.x), mix(col, fl, dots), near); col = mix(col, vec3(0.105, 0.098, 0.090), 0.04 + 0.30 * edge * cl + 0.06 * smoothstep(0.55, 0.8, cl)); ro = 0.30 + 0.10 * cl + 0.18 * edge + 0.06 * smoothstep(0.6, 0.9, sc); spec = 0.04; dirtK = 0.0; }
  else if (m == ${H.FLOOR}) { float sp = texture2D(uNoise, vL.xy * 2.3).a; col = mix(col, vec3(0.35), step(0.86, sp) * 0.5); col *= 0.75 + 0.4 * texture2D(uNoise, vL.xy * 0.4).g; ro = 0.30; dirtK = 0.0; }
  else if ((m == ${H.LINER} || m == ${H.PLASTIC}) && room) { ro = 0.30 + 0.10 * nzA.g; dirtK = 0.0; col *= 0.965 + 0.05 * nzA.g; float sm = smoothstep(0.35, 0.75, texture2D(uNoise, vec2(vL.x * 0.37, vL.z * 0.23)).g) * smoothstep(1.55, 0.95, vL.z - uIn.y); col = mix(col, col * vec3(0.80, 0.77, 0.71), 0.22 * sm * step(vL.z, uIn.y + 1.75)); } /* moulded plastic, a little handled at the height of hands */
  else if (m == ${H.DUCT}) { // panels along the ceiling of a bus: uv = metres along, share across; hs = 1 grille, 2 coving, 3 ceiling, and how wide
    float u = uv.x, v = uv.y * hs.y, far = smoothstep(0.02, 0.07, fwidth(u)); ro = 0.40; dirtK = 0.0; col *= 0.91 + 0.18 * mix(0.5, texture2D(uNoise, vec2(u, v) * 9.0).r, 0.7);
    if (hs.x < 1.5) { float q = mod(u, 0.62) / 0.105, r = (v - hs.y * 0.5) / 0.0205 + 1.5, sl = smoothstep(0.462, 0.440, abs(fract(q) - 0.5)) * smoothstep(0.32, 0.24, abs(fract(r) - 0.5)) * step(q, 5.0) * step(0.0, r) * step(r, 3.0); col = mix(col, vec3(0.0025), mix(sl, 0.42 * step(0.0, r) * step(r, 3.0), far)); }
    else if (hs.x < 2.5) { float k = floor(u / 1.60), e = (fract(u / 1.60) - 0.5) * 1.60, j = 0.80 - abs(e), w = hs.y - v, r1 = h1(k + 3.0), f = fwidth(v) + 1e-4; // joints wider in the middle, a second grille on some, light mouldings, screws
      col = mix(col, vec3(0.004), smoothstep(0.0015 + fwidth(u), 0.0, j - 0.0015 - 0.0065 * smoothstep(0.0, 0.5, uv.y) * smoothstep(1.0, 0.6, uv.y))); col *= 1.0 + 0.13 * smoothstep(0.125, 0.115, e + 0.80);
      if (r1 > 0.40) { float q = (e + 0.60) / 0.088, r = (w - 0.035) / 0.0205, g = floor(q / 4.67), sl = smoothstep(0.38, 0.34, abs(fract(q - g * 4.67) - 0.5)) * step(q - g * 4.67, 4.0) * smoothstep(0.32, 0.24, abs(fract(r) - 0.5)) * step(0.0, r) * step(r, 3.0) * step(0.0, q) * step(q, 14.0); col = mix(col, vec3(0.003), mix(sl, 0.30 * step(0.0, r) * step(r, 3.0) * step(abs(e), 0.6), far)); }
      { float mo = smoothstep(0.0125 + f, 0.0125 - f, abs(w - 0.125)) * step(abs(e), 0.70) * step(0.28, h1(k + 7.0)); col = mix(col, vec3(0.42, 0.415, 0.385) * (0.72 + 0.4 * smoothstep(-0.012, 0.012, w - 0.125)), mo); ro = mix(ro, 0.22, mo); }
      if (r1 < 0.28) { float sd = sdRR(vec2(e - 0.05, v - hs.y * 0.40), vec2(0.30, hs.y * 0.17), 0.05); groove = 0.7 * line(sd, 0.0022); col = mix(col, vec3(0.02), 0.8 * smoothstep(0.002, 0.0, sdRR(vec2(e + 0.10, v - hs.y * 0.40), vec2(0.035, hs.y * 0.11), 0.01))); }
      float sc = 0.0; for (int i = 0; i < 4; i++) sc = max(sc, smoothstep(0.0065, 0.004, length(vec2(e - (float(i) - 1.5) * 0.43, v - 0.045)))); col = mix(col, vec3(0.55), sc * 0.7 * (1.0 - far)); }
    else { float e = (fract(u / 2.05 + 0.31) - 0.5) * 2.05, fu = fwidth(u); col = mix(col, vec3(0.006), smoothstep(0.0042 + fu, 0.0042 - fu * 0.5, abs(e)) * min(1.0, 0.0084 / max(fu, 1e-4) + 0.2)); float me = smoothstep(0.0075 + fu, 0.0075 - fu, abs(e - 0.013)); col = mix(col, vec3(0.55, 0.53, 0.48) * (0.5 + 0.9 * texture2D(uNoise, vec2(vL.y * 0.35, 0.37)).g), me * 0.8); float sc = smoothstep(0.007, 0.004, length(vec2(e - 0.013, (fract(vL.y / 0.42) - 0.5) * 0.42))); col = mix(col, vec3(0.03), sc * 0.7); col *= 0.95 + 0.08 * nzA.g; ro = 0.30; } }
  else if (m == ${H.GLOW}) { emit = col * 1.6; col = vec3(0.01); dirtK = 0.0; }
  else if (m == ${H.STRIPE} && hs.y > 1.0) { float f = fwidth(uv.x), q = abs(fract(uv.x / 0.0095) - 0.5) * 0.0095; col = mix(col, vec3(0.05, 0.04, 0.004), smoothstep(0.0014 + f, 0.0014 - f, q) * min(1.0, 0.0028 / max(f, 1e-5)) * 0.75 * step(0.006, uv.x) * step(uv.x, hs.x - 0.006)); ro = 0.42; } /* ribbed edge of a step */
  else if (m == ${H.STRIPE}) { float q = uv.y / 0.20, l = step(abs(fract(q) - 0.5), 0.30) * step(abs(uv.x), hs.x * 0.45) * step(0.42, texture2D(uNoise, vec2(uv.x * 2.1, uv.y * 0.9)).r); col = mix(col, vec3(0.012), l * 0.9); ro = 0.25; dirtK = 0.0; } /* yellow strips with small print on the leaves of the exit door */
  else if (m == ${H.CARPET}) { vec4 z = texture2D(uNoise, vL.xy * 3.1); col *= 0.70 + 0.55 * z.r; col = mix(col, vec3(0.10, 0.13, 0.24), step(0.93, z.a) * 0.6); ro = 0.95; spec = 0.01; dirtK = 0.0; }
  else if (m == ${H.LINER}) { ro = 0.38; dirtK = 0.0; float sx = fract(vL.x / 1.105) - 0.5; groove = line(sx * 1.105, 0.0025) * 0.6; }
  else if (m == ${H.PARTITION}) { ro = 0.4; dirtK = 0.0; vec2 g = fract(uv * 28.0) - 0.5; float w = fwidth(uv.x * 28.0); col *= 1.0 - 0.75 * mix(1.0 - smoothstep(0.26, 0.34, length(g)), 0.28, smoothstep(0.3, 0.8, w)); metal = 0.7; }
  else if (m == ${H.POLE}) { metal = 1.0; ro = room ? 0.33 + 0.10 * nzA.g : 0.14; dirtK = 0.0; }
  else if (m == ${H.LAMPIN}) { col = vec3(0.8); emit = room ? TUBE * 7.0 * mix(0.34, 1.0, Night) * (0.94 + 0.08 * h1(floor((vL.x - uXin.x) / 1.5) + step(0.0, vL.y) * 31.0 + mod(vD.z, 97.0))) : vec3(1.0, 0.965, 0.90) * mix(0.75, 1.35, Night); dirtK = 0.0;
    if (room && hs.y > 1.5) { float e = min(uv.x, 1.0 - uv.x), w = max(fwidth(uv.x), 0.004); emit *= (0.11 + 0.27 * exp(-pow((uv.y - 0.42) / 0.26, 2.0)) * smoothstep(0.0, 0.10, e)) * (1.0 - 0.75 * smoothstep(w + 0.004, 0.003, abs(uv.x - 0.5))); ro = 0.35; } } // the milky covers over the doors: the tube shows through, the two halves meet in the middle
  else if (m == ${H.ADS}) { // car cards in their metal rail, read from the seats across
    vec2 gx = dFdx(uv), gy = dFdy(uv); if (room && hs.x != 0.0) { // upright posters, the map, small labels: the number of the picture is given, hs.y > 0 = read as it lies, else mirrored with the side
      float sd = hs.y > 0.5 ? 1.0 : vL.y < 0.0 ? -1.0 : 1.0; vec2 a = vec2(sd < 0.0 ? 1.0 - uv.x : uv.x, 1.0 - uv.y), o, sc; if (hs.x > 0.0) { float hx = floor(hs.x + 0.5), no = hx > 50.0 ? 2.0 + floor(h1(hx * 3.1 + floor(mod(vD.z, 97.0) + 0.5)) * 4.999) : hx - 1.0; if (no > 4.5 && hx > 50.0) no = 6.0; o = vec2(no * 0.125, 0.6666667); sc = vec2(0.125, 0.3333333); } else { o = vec2(0.875, 0.6666667 + (-hs.x - 1.0) * 0.0208333); sc = vec2(0.125, 0.0208333); }
      col = lin(textureGrad(uAds, o + clamp(a, 0.004, 0.996) * sc, gx * sc, gy * sc).rgb); ro = 0.20; dirtK = 0.0; }
    else { float id = floor(uv.x), q = fract(uv.x), no = floor(h1(id * 3.1 + mod(vD.z, 97.0)) * 15.999), sg = vL.y < 0.0 ? -1.0 : 1.0; vec2 a = vec2(sg < 0.0 ? 1.0 - q : q, 1.0 - uv.y), k = vec2(0.985, 0.94), t = (a - 0.5) / k + 0.5, sc = vec2(0.25, 0.1666667) / k;
    col = lin(textureGrad(uAds, (vec2(mod(no, 4.0), floor(no / 4.0)) + clamp(t, 0.006, 0.994)) * vec2(0.25, 0.1666667), gx * sc, gy * sc).rgb); float edge = max(abs(t.x - 0.5), abs(t.y - 0.5)); col = mix(col, vec3(0.30), smoothstep(0.498, 0.503, edge)); ro = 0.25; dirtK = 0.0; if (room && hs.y > 0.5) emit = col * TUBE * lampOn * 1.1 * smoothstep(1.15, 0.0, uv.y); } } // cards of thin paper, lit from behind
  else if (m == ${H.LEDMAP}) { float q = uv.x * 20.0, on = step(abs(fract(q) - 0.5), 0.16) * step(abs(uv.y), 0.35); col = vec3(0.012); emit = mix(vec3(1.0, 0.35, 0.05), vec3(0.2, 1.0, 0.25), step(uv.x, 0.4)) * on * 1.1; ro = 0.1; dirtK = 0.0; }
  else if (m == ${H.SCREEN} && hs.x > 0.5) { // the pair of pictures under the ceiling of a bus: the next stops, a notice. vG.z and half of vG.w: layers with the names of the stops, odd = somebody has rung
    float bell = mod(floor(vG.w + 0.5), 2.0), then = floor(vG.w * 0.5 + 0.25); vec2 gx = dFdx(uv), gy = dFdy(uv); vec3 e;
    #define SIGN(row, a) textureGrad(uAds, vec2(0.875, 0.6666667 + (row) * 0.0208333) + vec2(clamp(a.x, 0.004, 0.996), 1.0 - clamp(a.y, 0.03, 0.97)) * vec2(0.125, 0.0208333), gx * vec2(0.25, 0.0), gy * vec2(0.0, 0.1)).rgb
    #define NAME(layer, a) (a.y < 0.0 || a.y > 1.0 || a.x < 0.0 || a.x > 1.0 ? 0.0 : textureLod(uText, vec3(a, layer), max(0.0, log2(fwidth(uv.y) * 24.0 / 0.15))).r)
    if (uv.x < 0.468) { float q = uv.x / 0.468; e = mix(vec3(0.004), vec3(0.275, 0.509, 0.871), smoothstep(0.505, 0.495, uv.y));
      vec2 a = vec2((q - 0.03) / 0.90, (uv.y - 0.80) / 0.155); if (bell > 0.5 && a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) e = lin(SIGN(12.0, a)); else if (bell < 0.5) e += vec3(0.75, 0.80, 0.9) * NAME(vD.y, vec2((q - 0.03) / 0.94, (uv.y - 0.82) / 0.13));
      e += vec3(0.95) * NAME(vG.z, vec2((q - 0.075) / 0.92, (uv.y - 0.575) / 0.175)); a = vec2((q - 0.075) / 0.62, (uv.y - 0.36) / 0.10); if (a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) e = lin(SIGN(13.0, a)); e *= 1.0 - 0.97 * NAME(then, vec2((q - 0.075) / 0.92, (uv.y - 0.165) / 0.16));
      float dot1 = smoothstep(0.020, 0.012, length(vec2(q - 0.045, (uv.y - 0.66) * 0.75))) + smoothstep(0.016, 0.009, length(vec2(q - 0.045, (uv.y - 0.245) * 0.75))); e = mix(e, vec3(0.05, 0.22, 0.62), max(min(dot1, 1.0), step(abs(q - 0.045), 0.0045) * step(uv.y, 0.66))); }
    else if (uv.x < 0.476) e = vec3(0.002);
    else { vec2 q = vec2((uv.x - 0.476) / 0.524, uv.y); e = vec3(0.30, 0.46, 0.62); vec2 a = vec2((q.x - 0.24) / 0.52, (q.y - 0.76) / 0.155); if (a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) e = lin(SIGN(14.0, a)); for (int i = 0; i < 2; i++) { a = vec2((q.x - 0.07) / 0.86, (q.y - 0.43 + float(i) * 0.19) / 0.17); if (a.x > 0.0 && a.x < 1.0 && a.y > 0.0 && a.y < 1.0) { a.y = a.y * 0.5 + (i == 0 ? 0.5 : 0.0); e = mix(e, vec3(0.02, 0.035, 0.06), smoothstep(0.30, 0.65, SIGN(15.0, a).r)); } } }
    emit = e * mix(0.75, 1.15, Night); col = vec3(0.006); ro = 0.10; dirtK = 0.0; }
  else if (m == ${H.SCREEN}) { vec2 g = uv; float hd = step(0.72, g.y), tx = step(0.55, texture2D(uNoise, vec2(g.x * 0.35, floor(g.y * 9.0) * 0.31)).r) * step(0.35, fract(g.y * 9.0)) * step(0.08, g.x) * step(g.x, 0.8); emit = mix(mix(vec3(0.03, 0.05, 0.10), vec3(0.8), tx * 0.8), vC.rgb, hd) * 0.8; col = vec3(0.01); ro = 0.08; dirtK = 0.0; }
  else if (m == ${H.DIALS}) { // small lit things at the driver's place: 1 dials, 2 green display of the fare box, 3 reader for cards and phones, 4 row of switches
    float v = floor(vCol.r * 255.0 + 0.5), on = 0.35 + 0.65 * Night; col = vec3(0.010); ro = 0.10; dirtK = 0.0; lampOn *= 0.5;
    if (v < 1.5) { vec2 p = (uv - 0.5) * vec2(3.0, 1.0); for (int i = 0; i < 2; i++) { vec2 q = p - vec2(i == 0 ? -0.80 : 0.80, 0.0); float r = length(q), a = atan(q.x, q.y), tk = step(abs(fract(a * 3.18 + 0.5) - 0.5), 0.12) * step(0.32, r) * step(r, 0.40) * step(abs(a), 2.3), g = i == 0 ? -1.2 : -0.5; emit += vec3(0.75, 0.85, 1.0) * 0.55 * (tk + smoothstep(0.012, 0.004, abs(r - 0.43)) * 0.6); emit += vec3(1.0, 0.18, 0.05) * smoothstep(0.022, 0.008, sdSeg(q, vec2(0.0), vec2(sin(g), cos(g)) * 0.33)); }
      vec2 q = p / vec2(0.30, 0.36); if (max(abs(q.x), abs(q.y)) < 1.0) emit += mix(vec3(0.02, 0.05, 0.09), vec3(0.65, 0.8, 0.95), step(0.6, texture2D(uNoise, vec2(q.x * 0.13, floor(q.y * 3.0) * 0.21)).r) * step(0.4, fract(q.y * 3.0))) * 0.7; float c = floor(uv.x * 14.0); emit += (h1(c) < 0.3 ? vec3(0.1, 0.9, 0.3) : h1(c) > 0.85 ? vec3(1.0, 0.5, 0.05) : vec3(0.0)) * step(uv.y, 0.09) * step(abs(fract(uv.x * 14.0) - 0.5), 0.25); }
    else if (v < 2.5) { float tx = step(0.52, texture2D(uNoise, vec2(uv.x * 0.24, floor(uv.y * 2.0) * 0.37 + 0.2)).r) * step(0.3, fract(uv.y * 2.0)) * step(0.06, uv.x) * step(uv.x, 0.9); emit = mix(vec3(0.16, 0.62, 0.20), vec3(0.01, 0.08, 0.02), tx) * 0.8; }
    else if (v > 4.5) { vec2 q = (uv - vec2(0.5, 0.56)) * vec2(0.072, 0.11) / 0.03; float r = length(q), arc = smoothstep(0.10, 0.04, abs(r - 0.62)) * step(0.0, q.x * 0.6 + abs(q.y)) + smoothstep(0.16, 0.10, length(q * vec2(1.0, 1.4))); emit = mix(vec3(0.62, 0.030, 0.014), vec3(1.0, 0.75, 0.70), min(arc, 1.0)) * step(abs(uv.x - 0.5), 0.46) * step(abs(uv.y - 0.5), 0.47); emit = mix(emit, vec3(0.9, 0.6, 0.5), step(0.55, texture2D(uNoise, vec2(uv.x * 0.2, 0.31)).r) * step(abs(uv.y - 0.15), 0.04) * step(abs(uv.x - 0.5), 0.32)); } /* the reader inside, waiting: red */
    else if (v < 3.5) { vec2 q = (uv - vec2(0.5, 0.60)) * vec2(0.11, 0.16) / 0.055; float r = length(q + vec2(0.55, 0.0)), arc = step(abs(atan(q.y, q.x + 0.55)), 0.75) * smoothstep(0.07, 0.03, abs(fract(r * 2.6) - 0.5) * 0.38) * step(0.25, r) * step(r, 1.25); emit = vec3(0.02, 0.055, 0.13) + vec3(0.9) * arc; emit = mix(emit, vec3(0.85), step(0.55, texture2D(uNoise, vec2(uv.x * 0.2, 0.31)).r) * step(abs(uv.y - 0.17), 0.045) * step(abs(uv.x - 0.5), 0.36)); emit += vec3(0.05, 0.75, 0.35) * step(0.94, uv.y) * step(abs(fract(uv.x * 4.0) - 0.5), 0.2); emit *= 0.8; }
    else { vec2 q = fract(uv * vec2(6.0, 2.0)) - 0.5; float k = h1(floor(uv.x * 6.0) + floor(uv.y * 2.0) * 7.0); col = vec3(0.03) * step(max(abs(q.x), abs(q.y)), 0.36); emit = (k < 0.25 ? vec3(1.0, 0.5, 0.08) : k < 0.45 ? vec3(0.2, 0.9, 0.3) : vec3(0.35)) * 0.5 * step(length(q * vec2(1.0, 0.7) - vec2(0.0, 0.14)), 0.07); }
    emit *= on; }
  else if (m == ${H.PERSON}) { float id = floor(vX.z + 0.5) + mod(floor(vD.z), 977.0) * 0.37 + vD.w * 5.0, a = h1(id * 1.7), b = h1(id * 2.9), part = floor(vCol.r * 255.0 + 0.5);
    if (part < 0.5) col = mix(lin(vec3(0.94, 0.77, 0.65)), lin(vec3(0.33, 0.20, 0.14)), pow(a, 0.8));
    else if (part < 1.5) { vec3 pal = b < 0.18 ? vec3(0.09, 0.10, 0.13) : b < 0.34 ? vec3(0.17, 0.22, 0.34) : b < 0.46 ? vec3(0.52, 0.14, 0.13) : b < 0.58 ? vec3(0.30, 0.34, 0.26) : b < 0.70 ? vec3(0.62, 0.60, 0.55) : b < 0.82 ? vec3(0.42, 0.33, 0.24) : b < 0.91 ? vec3(0.75, 0.52, 0.16) : vec3(0.20, 0.42, 0.48); col = lin(pal); if (kind == 6) col = lin(vec3(0.16, 0.21, 0.33)); }
    else if (part < 2.5) col = lin(mix(vec3(0.11, 0.13, 0.19), vec3(0.25, 0.25, 0.25), step(0.5, h1(id * 5.3))));
    else if (part < 3.5) col = lin(a > 0.35 ? vec3(0.07, 0.055, 0.05) : mix(vec3(0.33, 0.21, 0.12), vec3(0.62, 0.60, 0.58), step(0.8, b)));
    else col = vec3(0.03); ro = 0.75; dirtK = 0.0; }
  else if (m == ${H.LENS} || m == ${H.LENSR} || m == ${H.LENSA}) { // uv = position on the disc / bar, hs = half size
    vec2 q = uv / hs; float r = length(q), bar = step(1.6, hs.x / hs.y); if (bar > 0.5) r = abs(q.y);
    float on = m == ${H.LENS} ? bit(1.0) * mix(1.0, 0.55, uBus * (1.0 - Night)) : m == ${H.LENSR} ? bit(2.0) : vCol.b > 0.5 ? mix(0.80, 0.34, Night) : 0.25 * Night; /* the small amber ones round a bus burn all day */ vec2 cell = bar > 0.5 ? vec2(fract(uv.x / 0.022) - 0.5, uv.y / 0.022) : fract(uv / 0.018) - 0.5; float bead = 1.0 - smoothstep(0.15, 0.55, length(cell)); if (m == ${H.LENS} && bar < 0.5) { cell = vec2(fract(uv.x / 0.011) - 0.5, 0.0); bead = mix(0.75 + 0.25 * cos(cell.x * 2.0 * PI), 0.8, smoothstep(0.004, 0.011, fwidth(uv.x))); }
    vec3 hue = m == ${H.LENS} ? vec3(1.0, 0.975, 0.92) : m == ${H.LENSR} ? vec3(1.0, 0.035, 0.02) : vec3(1.0, 0.36, 0.03); n = normalize(n + (vec3(-fwd.y, fwd.x, 0.0) * cell.x + up * cell.y) * 0.25);
    col = m == ${H.LENS} ? vec3(0.42) * (0.35 + 0.65 * bead) : hue * 0.20 * (0.4 + 0.6 * bead) + 0.004; if (vCol.g > 0.5) col = vec3(0.045, 0.05, 0.05) * (0.5 + 0.7 * bead); emit = hue * on * (m == ${H.LENS} ? (2.6 * pow(max(1.0 - r, 0.0), 1.2) + 0.55) * (0.45 + 0.65 * bead) + 1.6 * smoothstep(0.34, 0.2, r) : 1.7 * (0.45 + 0.8 * bead)); ro = 0.05; spec = 0.06; dirtK = 0.1; }
  else if (m == ${M.AMBER}) { col = vec3(0.7, 0.24, 0.02); emit = vec3(1.0, 0.40, 0.03) * (uBus < 0.5 ? 1.8 * (vL.y < 0.0 ? step(0.02, vE.x) : step(0.02, vE.y)) : 0.3 * Night); ro = 0.15; dirtK = 0.2; }
  else if (m == ${M.BULLET}) {
    vec2 q = uv / hs * 0.5 + 0.5; col = vec3(0.004); ro = 0.10; dirtK = 0.0; const float D = 40.0;
    vec2 g = fract(q * D) - 0.5; float fw = fwidth(q.x * D), dt = mix(1.0 - smoothstep(0.30, 0.46, length(g)), 0.52, smoothstep(0.25, 0.8, fw)); vec2 qq = uLed > 0.5 ? (floor(q * D) + 0.5) / D : q; qq = (qq - 0.5) * 1.12 + 0.5;
    vec4 b = textureLod(uBullets, vec3(qq, vD.x), uLed > 0.5 ? 1.0 : 0.0); if (qq.x < 0.0 || qq.x > 1.0 || qq.y < 0.0 || qq.y > 1.0) b.a = 0.0;
    if (vCol.b > 0.5) { // one-colour sign: ring and letter in red
      vec4 o = textureLod(uBullets, vec3((qq - 0.5) * 1.22 + 0.5, vD.x), 1.0); float ring = step(0.5, b.a) * (1.0 - step(0.5, o.a)), ink = step(0.5, b.a) * step(0.34, distance(b.rgb, vC.rgb)); col += vec3(0.02) * dt; emit = vec3(1.0, 0.045, 0.03) * max(ring, ink) * ends * dt * 3.2; }
    else if (uLed > 0.5) { b.a = smoothstep(0.4, 0.6, b.a) * ends; col += vec3(0.012) * dt; emit = b.rgb * b.a * dt * 2.1; }
    else { float pap = 0.93 + 0.10 * (nzC.r - 0.5); b.a = smoothstep(0.35, 0.65, b.a); col = mix(vec3(0.010), b.rgb * pap, b.a); emit = b.rgb * b.a * mix(0.22, 0.62, Night) * (1.0 - 0.45 * abs(q.y - 0.5)); ro = 0.4; }
  }
  else if (m == ${M.SIDESIGN}) {
    float bw = hs.y * 2.0, xx = uv.x + hs.x; col = vec3(0.004); ro = 0.10; dirtK = 0.0; vec3 e = vec3(0.0); float a = 0.0, dt = 1.0; bool led = uSideLed > 0.5;
    if (xx < bw) { vec2 q = vec2(xx / bw, uv.y / bw + 0.5), qq = q; if (led) { vec2 g = fract(q * 24.0) - 0.5; dt = mix(1.0 - smoothstep(0.3, 0.46, length(g)), 0.52, smoothstep(0.25, 0.8, fwidth(q.x * 24.0))); qq = (floor(q * 24.0) + 0.5) / 24.0; } vec4 b = texture(uBullets, vec3((qq - 0.5) * 1.15 + 0.5, vD.x)); if (max(abs(q.x - 0.5), abs(q.y - 0.5)) > 0.43) b.a = 0.0; e = b.rgb; a = smoothstep(0.35, 0.65, b.a); if (led && uSign.b < 0.5) { a *= step(0.34, distance(b.rgb, vC.rgb)); e = uSign; } }
    else { vec2 q = vec2((xx - bw) / (hs.x * 2.0 - bw), (uv.y / bw) * 1.35 + 0.5); vec2 N = vec2(256.0, 24.0), g = fract(q * N) - 0.5; float w = fwidth(q.y * 24.0); vec2 qq = led ? (floor(q * N) + 0.5) / N : q; float t = q.y < 0.0 || q.y > 1.0 ? 0.0 : textureLod(uText, vec3(qq, vD.y), 0.0).r; float wide = max(w, fwidth(q.x * 256.0)), sm = led ? smoothstep(0.3, 0.8, wide) : smoothstep(0.7, 1.1, wide); vec2 qx = dFdx(q), qy = dFdy(q); if (!led) t = smoothstep(0.42, 0.62, t);
      if (sm > 0.0 && q.y > 0.0 && q.y < 1.0) t = mix(t, smoothstep(0.08, 0.95, textArea(q, qx, qy, vD.y)), sm);
      if (led) dt = mix(1.0 - smoothstep(0.32, 0.5, length(g)), 0.55, smoothstep(0.3, 0.8, w)); e = led ? uSign : vec3(0.85); a = t; }
    if (vCol.r > 0.5) { e = vec3(1.0, 0.055, 0.02) * 1.5; led = true; } /* the sign inside: red */
    if (uSideLed > 1.5) dt = 0.6;
    if (led) { col += 0.010 * dt; emit = e * a * dt * 1.9; } else { col = mix(vec3(0.010), e, a); emit = e * a * mix(0.10, 0.55, Night); ro = 0.4; }
  }
  else if (m == ${M.DEST}) {
    vec2 q = uv / hs * 0.5 + 0.5; q.y = (q.y - 0.5) * 1.12 + 0.5; vec2 N = vec2(256.0, 24.0), g = fract(q * N) - 0.5; float w = fwidth(q.y * 24.0); vec2 qq = (floor(q * N) + 0.5) / N; float line = vCol.g > 0.5 ? vG.z : vCol.r > 0.25 ? vD.x : vD.y, sm = smoothstep(0.3, 0.8, max(w, fwidth(q.x * 256.0))), t = q.y < 0.0 || q.y > 1.0 ? 0.0 : textureLod(uText, vec3(qq, line), 0.0).r; vec2 qx = dFdx(q), qy = dFdy(q); if (sm > 0.0 && q.y > 0.0 && q.y < 1.0) t = mix(t, smoothstep(0.08, 0.95, textArea(q, qx, qy, line)), sm);
    if (vCol.g > 0.5 && mod(floor(vG.w + 0.5), 2.0) > 0.5) { vec2 a = (qq - vec2(0.5, 0.5)) * vec2(1.28, 0.92) + vec2(0.46, 0.5); t = a.x < 0.0 || a.x > 1.0 ? 0.0 : textureLod(uAds, vec2(0.875, 0.9166667) + vec2(a.x, 1.0 - a.y) * vec2(0.125, 0.0208333), 0.0).r; } /* somebody has rung */
    if (uBus < 0.5) t *= ends;
    vec2 ga = g * vec2(hs.x / 256.0 / (hs.y / 24.0), 1.0); float dt = mix(1.0 - smoothstep(0.28, 0.44, length(ga)), 0.5, smoothstep(0.3, 0.8, w)); col = vec3(0.004) + 0.008 * dt; emit = (uBus > 0.5 ? vCol.g > 0.5 ? vec3(1.0, 0.10, 0.03) : vec3(1.0, 0.47, 0.03) : uSign) * t * dt * 2.6; ro = 0.08; dirtK = 0.0;
  }
  else if (m == ${H.DISC}) { float d = length(uv) - hs.x; if (d > 0.0) discard; vec2 q = uv / hs.x; float tx = step(-0.62, q.x) * step(q.x, 0.55 - 0.35 * step(q.y, -0.33)) * step(0.35, fract(q.x * 7.0 + 0.2)) * (step(abs(q.y + 0.20), 0.07) + step(abs(q.y + 0.45), 0.07)); col = mix(vCol.rgb, lin(vec3(0.12, 0.2, 0.42)), min(tx, 1.0) * 0.75); ro = 0.3; }
  else if (m == ${M.DECAL}) { vec4 b = texture(uBullets, vec3(uv / hs * 0.5 + 0.5, floor(vCol.r * 255.0 + 0.5))); if (vCol.g < 0.5 && vCol.b > 0.2 && vCol.b < 0.3 && mod(vD.w, 2.0) < 0.5) { if (b.a < 0.5) discard; col = mix(vec3(0.86), busPaint(vL, vec3(1.0, 0.0, 0.0)), smoothstep(0.35, 0.75, b.r)); ro = 0.2; spec = 0.05; } else if (vCol.g < 0.5 && vCol.b > 0.5) { col = mix(busPaint(vL, vCol.b > 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)), vec3(0.86), smoothstep(0.15, 0.75, b.a)); ro = 0.2; spec = 0.05; } /* words painted on the flank */ else { if (b.a < 0.5) discard; col = vCol.g > 0.5 ? lin(vec3(vCol.b)) : b.rgb; ro = 0.3; } }
  else if (m == ${M.POSTER}) { if (bare(vD.z)) discard; col = poster(uv / hs * 0.5 + 0.5, step(0.0, vL.y) + 2.0 * step(vL.x + sign(vL.y) * uv.x, 0.1), vD.z).rgb; ro = 0.30; dirtK = 0.35; }
  else if (m == ${M.SBSTEXT}) { if (vD.w < 1.5) discard; vec4 b = texture(uBullets, vec3(uv / hs * 0.5 + 0.5, floor(vCol.r * 255.0 + 0.5))); if (b.a < 0.5) discard; col = vec3(0.9); }
  else if (m == ${M.NUMBER}) { if (vD.z < 0.5) discard; float i = floor(uv.x), dv = pow(10.0, hs.x - 1.0 - i); if (vD.z < dv) discard; float dg = floor(mod(floor(vD.z / dv + 0.001), 10.0)); vec4 b = textureLod(uBullets, vec3((fract(uv.x) - 0.5) * 0.66 + 0.5, uv.y, ${DIGIT0}.0 + dg), max(0.0, log2(fwidth(uv.y) * 128.0) - 0.6)); if (b.a < 0.42) discard; if (uBus > 0.5 && hs.y > 0.5) col = mix(vec3(0.02), vec3(0.9), 1.0 - mod(vD.w, 2.0)); }
  else if (m == ${M.DOORLED}) { col = vec3(0.5); float o = vL.y < 0.0 ? vE.x : vE.y; emit = mix(vec3(0.75, 0.85, 1.0) * (0.10 + 0.4 * Night), vec3(0.10, 1.0, 0.30) * (room ? 3.6 : 1.3) * (room && inside ? 0.35 + 0.65 * step(abs(fract(vL.z / 0.17) - 0.5), 0.36) : 1.0), step(0.02, o)); dirtK = 0.0; }
  else if (m == ${M.GRILLE}) { float f = (vCol.b > 0.5 ? vL.y : vL.z) / 0.045, w = fwidth(f), k = 1.0 - smoothstep(0.3, 0.8, w); col = vec3(0.03) * mix(1.0, 0.15 + 1.5 * step(0.5, fract(f)), k); ro = 0.5; dirtK = 0.2; }

  // ---- dirt: brake dust from below, streaks under edges, grime in the grooves
  dirtK *= 1.0 - 0.55 * uBus; /* buses are washed every night */ float zr = vL.z - uBelly; float low = exp(-max(zr, 0.0) * 2.6) * (0.35 + 0.8 * nzA.g), streak = smoothstep(0.62, 0.95, nzB.b) * 0.30 * smoothstep(-0.2, 0.4, zr);
  float dirt = inside ? 0.0 : clamp((low + streak + 0.12 * nzA.g) * dirtK, 0.0, 0.85);
  col = mix(col, lin(vec3(0.30, 0.265, 0.225)), dirt); metal *= 1.0 - dirt * 0.8; ro = mix(ro, 0.85, dirt); col *= 1.0 - 0.75 * groove; metal *= 1.0 - 0.6 * groove; ao *= 1.0 - 0.45 * groove;

  // ---- sunlight: hidden under the car body, inside, and in the shade of the door recess
  float away = 0.0, sv = smoothstep(0.08, 0.35, ao); vec3 L = vSL; float lz = max(L.z, 0.02);
  if (uBus > 0.5 && (kind == ${KIND.WHEEL} || kind == ${KIND.STEER})) sv *= smoothstep(-0.02, 0.12, L.y * sign(vL.y)); /* a wheel stands in its arch */
  else if (vL.z < uBelly - 0.005) { float y2 = vL.y + L.y / lz * (uBelly - vL.z), x2 = vL.x + L.x / lz * (uBelly - vL.z); sv *= smoothstep(-0.03, 0.05, max(abs(y2) - uDim.x, abs(x2 + uXoff) - uLen * 0.5)); ao *= mix(0.35, 1.0, smoothstep(0.0, 1.0, abs(vL.y) / uDim.x)); }
  else if (inside) {
    float s = L.y > 0.0 ? 1.0 : -1.0, t = (s * (uDim.x - 0.03) - vL.y) / (abs(L.y) < 1e-3 ? s * 1e-3 : L.y); vec2 hit = vec2(vL.x + L.x * t, vL.z + L.z * t); sv = 0.0; away = t + 0.3;
    if (Sun.r > 0.2) for (int i = 0; i < 16; i++) { if (i >= uHoleN) break; vec4 h = uHoles[i]; vec2 a = smoothstep(vec2(-0.012), vec2(0.012), hit - h.xz) * smoothstep(vec2(-0.012), vec2(0.012), h.yw - hit); sv = max(sv, a.x * a.y); }
    sv *= 0.62;
  } else if (kind == 1) { float dep = 0.055 * lz / max(abs(L.y), 0.05); sv *= smoothstep(0.0, 0.01, uDoorTop - vL.z - dep) * smoothstep(0.0, 0.01, vX.w - sign(L.x) * (vL.x - vX.z) - 0.055 * abs(L.x) / max(abs(L.y), 0.05)); }
  float ndl = max(dot(n, uSunDir), 0.0) * sv;
  float tl = 0.45 + 0.3 * n.z + 0.35 * smoothstep(3.5, 0.0, abs(fract((vL.x + vE.w) / 12.0) - 0.5) * 12.0);
  vec3 amb = mix(Gnd, Sky, 0.5 + 0.5 * n.z) + Night * (1.0 - Tun) * vec3(0.50, 0.44, 0.34) * (0.6 + 0.4 * n.z), ambR = inside ? amb : vec3(0.0);
  #ifdef WALK
    if (uUnder < 0.5 && Tun < 0.5) { // the sun is asked for where its ray enters
      if (ndl > 0.0) ndl *= sunVis(vWpos + uSunDir * away, inside ? uSunDir : n);
      if (inside) { // light comes in at the windows of both sides. It is measured once for the whole car: point by point the edges of the map of roofs and trees would lie on the ceiling
        vec3 lf = vec3(-fwd.y, fwd.x, 0.0), mid = vWpos - fwd * vL.x - lf * vL.y; mid.z += uIn.y + 1.4 - vL.z;
        #ifdef LITE
          amb = volE(mid + up * 2.4, up) * 0.55 + lampAt(mid) * 0.6 + uTown * 0.7; ambR = amb;
        #else
          amb = volE(mid + lf * (uDim.x + 0.3), lf) + lampAt(mid + lf * 2.4) * 0.6 + uTown * 0.7; ambR = volE(mid - lf * (uDim.x + 0.3), -lf) + lampAt(mid - lf * 2.4) * 0.6 + uTown * 0.7;
        #endif
      } else { amb = volE(vWpos, n) + lampE(vWpos, n); Sky = amb; } }
  #endif
  vec3 dif = Sun * ndl + amb * ao + Tun * vec3(0.55, 0.49, 0.40) * tl * ao * (1.0 + 1.5 * bit(64.0)); // 64 = standing in a lit station
  vec3 c, sunny = vec3(0.0); // sunny: the share of the sun, which corners do not darken
  if (inside) { // lit by the ceiling strips, plus some daylight through the windows
    float hz = (vL.z - uIn.y) / (uIn.z - uIn.y), a = abs(vL.y); vec3 toLamp = normalize(vec3(0.0, sign(vL.y + 1e-4) * uIn.x * 0.5 - vL.y, max(uIn.z - vL.z, 0.05))); vec3 nl = vec3(dot(n, fwd), dot(n, vec3(-fwd.y, fwd.x, 0.0)), n.z);
    float e = 0.42 + 0.72 * max(dot(nl, toLamp), 0.0);
    if (uBus > 0.5) { e = 0.34 + 0.08 * nl.z + 0.30 * exp(-7.0 * abs(a - uIn.x + 0.34)) * step(0.9, hz); for (int i = 0; i < 2; i++) { vec2 D = vec2((i == 0 ? 0.34 - uIn.x : uIn.x - 0.34) - vL.y, uIn.z + 0.02 - vL.z); float l = length(D); e += 0.66 * max(dot(nl.yz, D / l) + 0.06, 0.0) / (l + 0.30); } } /* two long rows of tubes: their light fades with the distance */
    else { e *= mix(0.55, 1.0, smoothstep(0.0, 0.35, hz)) * mix(0.75, 1.0, smoothstep(0.0, 0.12, uIn.x - a + step(0.5, hz) * 0.12)); if (m == ${H.LINER} && hz > 0.93) e *= 1.35; }
    float yy = vL.y / uIn.x; vec3 day = ((amb * (0.5 + 0.36 * yy) + ambR * (0.5 - 0.36 * yy)) * 0.15 + (amb * max(nl.y, 0.0) + ambR * max(-nl.y, 0.0)) * 0.15) * (1.0 - Tun); if (uBus > 0.5) day *= mix(vL.x > uXin.y ? 2.8 : room ? 1.8 : 1.0, 1.0, Night) * vec3(1.05, 1.0, 0.86);
    vec3 E = (vec3(1.0, 0.955, 0.88) * lampOn * (2.05 + 1.5 * uBus * Night) * e * ao + day * ao + Sun * ndl);
    vec3 R = reflect(-V, n); float F = spec + (1.0 - spec) * pow(1.0 - max(dot(n, V), 0.0), 5.0) * (1.0 - ro);
    if (room) {
      vec3 Ln = vec3(dot(R, fwd), dot(R, vec3(-fwd.y, fwd.x, 0.0)), R.z), F0 = mix(vec3(spec), col, metal), Fr = F0 + (max(vec3((1.0 - ro) * (m == ${H.FLOOR} ? 0.62 : 1.0)), F0) - F0) * pow(1.0 - max(dot(n, V), 0.0), 5.0); float Le = 7.0 * lampOn, occ = ao * mix(1.0, ao, 0.6), rr = ro + 0.16 * aniso;
      vec3 warm = mix(vec3(1.0), 0.62 + uSeatA * 0.95, (1.0 - uBus) * 0.42 * smoothstep(1.45, 0.55, vL.z - uIn.y) * smoothstep(uIn.x - 1.1, uIn.x - 0.3, a)); // the benches colour what stands near them
      E = TUBE * Le * roomE(vL, nl) * ao * (0.55 + 0.45 * ao) * warm + day * ao + Sun * ndl; vec3 mir = TUBE * warm * Le * (rowsR(vL.yz, Ln, rr) * smoothstep(0.25, 0.8, ao) + roomR(vL, Ln, rr, dot(amb, vec3(0.3, 0.6, 0.1)) * 0.02 * (1.0 - Tun)) * (0.35 + 0.65 * occ)); if (metal > 0.5 && aniso > 0.5) mir = mix(mir, TUBE * Le * roomE(vL, nl) / PI * (0.45 + 0.55 * occ) * mix(0.40, 1.30, smoothstep(0.1, 1.95, vL.z - uIn.y)), 0.34); /* brushed steel throws light wide */
      sunny = col * Sun * ndl / PI * (1.0 - metal) + emit; c = col * E / PI * (1.0 - metal) + mir * Fr + emit;
    } else {
    vec3 refl = vec3(1.0, 0.96, 0.9) * lampOn * mix(0.16, 0.50 + 1.4 * smoothstep(0.75, 0.95, R.z), smoothstep(-0.3, 0.8, R.z)) * (1.0 - 0.6 * ro);
    sunny = col * Sun * ndl / PI * (1.0 - metal * 0.8) + emit; c = col * E / PI * (1.0 - metal * 0.8) + refl * mix(vec3(F), col, metal) + emit; }
  } else {
    vec3 R = reflect(-V, n), h = normalize(uSunDir + V), gr = abs(dot(n, fwd)) > 0.75 ? vec3(-fwd.y, fwd.x, 0.0) : fwd; /* direction of the grain */ float nv = max(dot(n, V), 0.0), nh = max(dot(n, h), 1e-3); vec3 e;
    if (aniso > 0.01) { vec3 B = normalize(cross(n, gr) + 1e-5); e = vec3(0.0); // brushed along the car: reflections smear up and down
      for (int i = 0; i < 2; i++) { float t = (float(i) - 0.5) * 0.62 * aniso + (nzC.r - 0.5) * 0.12; e += envSoft(reflect(-V, normalize(n + B * t)), ro); } e *= 0.5;
      if (bit(64.0) > 0.5) e += vec3(1.0, 0.97, 0.90) * (0.34 * exp(-pow((R.z - 0.42) / 0.60, 2.0)) + 0.10 * smoothstep(0.2, -0.6, R.z)) * (0.62 + 0.5 * tl) * smoothstep(0.0, 0.5, vL.z - uBelly + 0.25);
    } else if (ro > 0.13) e = envSoft(R, ro); else e = mix(envSoft(R, ro), envMap(R, ro + 0.03), 0.45);
    #ifdef WALK
      if (uUnder < 0.5 && Tun < 0.5 && (metal < 0.5 || m == ${H.RIM})) e = mix(tame(e, dot(amb, vec3(0.3, 0.6, 0.1)) * 0.318), e, m == ${H.RIM} ? 0.35 : metal * 2.0);
    #endif
    float occ = ao * mix(1.0, ao, 0.5); vec3 F0 = mix(vec3(spec), col, metal), F = F0 + (max(vec3(1.0 - ro), F0) - F0) * pow(1.0 - nv, 5.0);
    vec3 B2 = normalize(cross(n, gr) + 1e-5); float ax = mix(ro * ro + 0.02, 0.085, aniso), ay = mix(ro * ro + 0.02, 0.34, aniso), th = dot(h, gr) / ax, bh = dot(h, B2) / ay;
    float D = exp(-(th * th + bh * bh) / (nh * nh)) / (4.0 * PI * ax * ay * 0.6 + 0.02); if (aniso < 0.01) { float q = (1.0 - nh * nh) / (nh * nh * ax * ax); D = exp(-min(q, 40.0)) / (2.4 * PI * ax * ax + 0.02); }
    vec3 glint = Sun * ndl * F0 * min(D, 14.0) * 0.55; sunny = col * Sun * ndl / PI * (1.0 - metal * 0.80) + glint + emit;
    c = col * dif / PI * (1.0 - metal * 0.80) + e * F * occ * mix(1.0, 1.02, metal) + glint + emit;
  }
  float rim = pow(1.0 - max(dot(n, V), 0.0), 2.0); c += bit(4.0) * mix(vC.rgb, vec3(1.0), 0.2) * (0.012 + rim * 0.12) * (0.75 + 0.25 * sin(uTime * 5.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  #ifdef WALK
    vec3 lu = vec3(0.3, 0.6, 0.1); gl_FragColor.a = clamp(1.0 - dot(sunny, lu) / max(dot(c, lu), 1e-4), 0.0, 1.0);
    #ifdef TWO
      gB = vec4(0.5, 0.5, 1.0, 0.0);
    #endif
  #endif
  #endif
}`;

// tileable noise: r fine, g cloudy, b streaky, a speckles. Filled in by the worker a moment after the start
let noise, noiseDone;
export function noiseTexture() {
  if (noise) return noise;
  const N = 256; noise = new THREE.DataTexture(new Uint8Array(N * N * 4).fill(128), N, N, THREE.RGBAFormat); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.generateMipmaps = true; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.anisotropy = 4; noise.needsUpdate = true;
  noiseDone = requestModel('noise').then((m) => { noise.image.data.set(m.raw[0].data); noise.needsUpdate = true; }).catch(() => {});
  return noise;
}
export const noiseReady = () => (noiseTexture(), noiseDone);
// base = classUniforms() of the same class ; h = { dim, inn, xin, holes, belly, doorTop, face, sideLed }
export function heroUniforms(base, h) {
  const holes = Array.from({ length: 16 }, (_, i) => new THREE.Vector4(...(h.holes[i] ?? [0, 0, 0, 0])));
  const folk = Array.from({ length: 48 }, (_, i) => { const f = h.folk?.[i]; return new THREE.Vector4(f ? f[0] : 0, f ? f[1] : 0, f ? f[2] : 0, f ? f[5] : 0); });
  return { ...base, uDim: { value: new THREE.Vector4(...h.dim) }, uIn: { value: new THREE.Vector4(h.inn[0], h.inn[1], h.inn[2], h.inn[3] ?? h.xin[1]) }, uFolk: { value: folk }, uFolkN: { value: Math.min(48, h.folk?.length ?? 0) }, uXin: { value: new THREE.Vector2(...h.xin) }, uHoles: { value: holes }, uHoleN: { value: Math.min(16, h.holes.length) },
    uBelly: { value: h.belly }, uDoorTop: { value: h.doorTop }, uFace: { value: h.face ?? 0 }, uSideLed: { value: h.sideLed ?? 1 }, uRoom: { value: new THREE.Vector4(...(h.room ?? [0, 0, 0, 0])) }, uWall: { value: new THREE.Vector3(...(h.wall ?? [0.8, 0.8, 0.8])) }, uDoors: { value: new THREE.Vector3(...(h.doors ?? [100, 50, 0])) }, uNoise: { value: noiseTexture() }, uAds: { value: adsTexture() } };
}
const AIRY = airy(FRAG, '-vV', true);
export function heroMaterial(uniforms, glass, lite = false) { // lite = fewer reflection samples, for phones
  const o = { uniforms, vertexShader: VERT, fragmentShader: AIRY, defines: { ...(glass && { GLASS: 1 }), ...(lite && { LITE: 1 }) }, side: THREE.DoubleSide };
  if (glass) Object.assign(o, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  return new THREE.ShaderMaterial(o);
}
