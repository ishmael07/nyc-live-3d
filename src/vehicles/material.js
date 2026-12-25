// One shader for every train and bus. Each vertex carries a material number (M.*), each instance 4 vec4:
//   iA: position (relative to uCenter) + scale      iB: cos/sin heading, sin pitch, flags (1 headlights, 2 tail lights, 4 highlighted, 8 in a tunnel, 16 other half while fading, 32 bike rack; fraction = faded in so far)
//   iC: line colour + share underground             iD: bullet layer, text layer, vehicle number, livery / seed
// WALK = on foot, see hero-material.js
import * as THREE from 'three';
import { M, DIGIT0 } from './ids.js';
import { FRONT_GLSL } from './fronts.js';
import { ADS_U, POSTER_GLSL } from './ads.js';

/** What paint in the shade mirrors is never more than a few times as bright as the light that is there, nor as colourful as a sunny wall: or a blue bus in a dark street turns to gold foil. The cars do the same (walk/cars.js). */
export const TAME_GLSL = 'vec3 tame(vec3 e, float here) { float q = dot(e, vec3(0.3, 0.6, 0.1)), m = here * 2.3 + 1e-4; return mix(vec3(q), e, 0.6) * (m * (1.0 - exp(-q / m)) / max(q, 1e-5)); }\n';

export { M };
const VERT = /* glsl */`
precision highp float;
attribute vec4 aCol; attribute vec4 aUv;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
uniform mat4 uVP; uniform vec3 uEye; uniform float uPlane;
varying vec3 vN; varying vec3 vV; varying vec3 vL; varying vec3 vLE; varying vec3 vCol; varying vec4 vUv;
flat varying int vMat; flat varying vec4 vC; flat varying vec4 vD; flat varying float vFlags;
#ifdef WALK
uniform vec3 uEyeW; varying vec3 vWpos;
#endif
void main() {
  float sp = iB.z, cp = sqrt(1.0 - sp * sp), c = iB.x, s = iB.y;
  mat3 R = mat3(c * cp, s * cp, sp,  -s, c, 0.0,  -c * sp, -s * sp, cp); // columns: forward, left, up
  vec3 w = R * (position * iA.w) + iA.xyz;
  #ifdef WALK
    vWpos = w + uEyeW;
  #endif
  vN = R * normal; vV = uEye - w; vL = position; vLE = (uEye - iA.xyz) * R / iA.w;
  vCol = aCol.rgb; vMat = int(aCol.a * 255.0 + 0.5); vUv = aUv; vC = iC; vD = iD; vFlags = iB.w;
  gl_Position = uVP * vec4(w, 1.0);
  #ifdef GHOST
    if (uPlane < -1.0 && w.z < uPlane) { // seen through the pavement: as deep as the street above it, so houses in front hide it
      vec4 g = uVP * vec4(w * (uPlane / w.z), 1.0); float d = g.z / max(g.w, 1e-4); gl_Position.z = (d + (gl_Position.z / max(gl_Position.w, 1e-4) - d) * 0.02) * gl_Position.w;
    } else gl_Position.z = (gl_Position.z / max(gl_Position.w, 1e-4) * 0.02 - 0.97) * gl_Position.w; // in front of the ground, still sorted among themselves
  #endif
}`;
const FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
varying vec3 vN; varying vec3 vV; varying vec3 vL; varying vec3 vLE; varying vec3 vCol; varying vec4 vUv;
flat varying int vMat; flat varying vec4 vC; flat varying vec4 vD; flat varying float vFlags;
uniform vec3 uSunDir, uSun, uSky, uGround; uniform float uNight, uGhost;
#ifndef WALK
uniform float uTime;
#endif
/*WALK*/
uniform vec4 uBox;      // interior: half width, floor z, ceiling z, half length
uniform vec3 uSeatA, uSeatB, uSign; uniform float uLed, uBus, uLen, uXoff; uniform int uFace;
uniform sampler2DArray uBullets, uText; uniform sampler2D uBaked, uAds;
const float PI = 3.14159265;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float sdRR(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float bit(float b) { return step(0.5, mod(floor((vFlags + 0.005) / b), 2.0)); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float TUN = 0.0; // 1 = drawn from inside a tunnel (flag 8): lamps instead of sky and sun
vec3 envCol(vec3 r) { // sky, a dim skyline and the ground, as seen in shiny things
  #ifdef WALK
    if (uUnder < 0.5 && TUN < 0.5) return envL(vWpos, r, 0.3);
  #endif
  vec3 sky = uSky * (0.42 + 0.35 * clamp(r.z, 0.0, 1.0)) + uSun * 0.10;
  vec3 low = uGround * 0.20 + uSun * 0.035;
  return mix(mix(low, sky, smoothstep(-0.05, 0.28, r.z)), vec3(0.055, 0.049, 0.041), TUN);
}
vec3 softCol(vec3 r) { // the same, blurred
  #ifdef WALK
    if (uUnder < 0.5) return envL(vWpos, r, 0.6);
  #endif
  return mix(uGround * 0.20 + uSun * 0.045, uSky * 0.36 + uSun * 0.07, smoothstep(-0.35, 0.15, r.z));
}
float line(float x, float w) { float f = fwidth(x) + 1e-5; return (1.0 - smoothstep(w - f * 0.5, w + f, abs(x))) * min(1.0, 2.0 * w / f + 0.15); }
${FRONT_GLSL}${POSTER_GLSL}${TAME_GLSL}vec3 busPaint(vec3 p, vec3 n) {
  vec3 blue = lin(vec3(0.055, 0.255, 0.60)), lblue = lin(vec3(0.36, 0.70, 0.90)), yel = lin(vec3(0.985, 0.72, 0.09)), wht = lin(vec3(0.93, 0.94, 0.94));
  float x = p.x + uXoff, liv = vD.w;
  float newLiv = 1.0 - mod(liv, 2.0), sbs = step(1.5, liv);
  float t = clamp((uLen * 0.16 - x) / (uLen * 0.66), 0.0, 1.0), h = p.z - 0.32;
  float e = max(fwidth(h), 0.002);
  float hy = pow(t, 2.3) * 3.4 - 0.02, hb = hy + 0.05 + 0.75 * t * (1.0 - 0.35 * t);
  vec3 a = mix(blue, lblue, smoothstep(e, -e, h - hb)); a = mix(a, yel, smoothstep(e, -e, h - hy));
  a = mix(a, yel, step(0.8, -n.x)); a = mix(a, blue, step(0.6, n.x)); 
  vec3 b = wht;
  float side = step(abs(n.x), 0.5);
  b = mix(b, lin(vec3(0.0, 0.225, 0.62)), side * smoothstep(e, -e, abs(p.z - (uBox.y > 1.1 ? 1.62 : 1.03)) - 0.15));
  vec3 c = mix(b, a, newLiv);
  // Select Bus Service wrap: light blue below the windows with white sweeps
  float wv = 0.95 + 0.33 * sin(x * 0.55 + 0.6), wv2 = 0.62 + 0.30 * sin(x * 0.42 + 2.2);
  vec3 sb = lin(vec3(0.33, 0.70, 0.90));
  sb = mix(sb, wht, smoothstep(e, -e, abs(p.z - wv) - 0.055 - 0.05 * sin(x * 0.8)));
  sb = mix(sb, lin(vec3(0.10, 0.36, 0.72)), smoothstep(e, -e, p.z - wv2));
  c = mix(c, sb, sbs * smoothstep(e, -e, p.z - 1.36) * step(-0.8, -abs(n.x)));
  return c;
}
void main() {
  int m = vMat; float share = fract(vFlags + 0.005); // fading between two levels of detail
  if (share > 0.015 && (ign(gl_FragCoord.xy) < share) == (bit(16.0) > 0.5)) discard;
  vec3 n = normalize(gl_FrontFacing ? vN : -vN), V = normalize(vV), col = lin(vCol);
  float steel = 0.0, gloss = 0.06, night = uNight; vec3 emit = vec3(0.0);
  float ug = vC.a; TUN = bit(8.0); night = max(night, TUN); vec3 Sun = uSun * (1.0 - TUN);
  #ifdef GHOST
    night = max(night, ug * 0.75);
  #endif
  vec2 uv = vUv.xy, hs = vUv.zw;
  float glow = 0.0; // for the baked far versions
  float ends = max(bit(1.0), bit(2.0));
  if (m == ${M.STEEL}) steel = 1.0;
  else if (m == ${M.FRONT}) { float ro, gr; vec4 f = frontPaint(vec2(vL.y, vL.z - uBox.y), uBox.x, uFace, col, ro, gr); col = f.rgb * (1.0 - 0.7 * gr); steel = f.a * (1.0 - gr); gloss = ro < 0.2 ? 0.05 : 0.04; }
  else if (m == ${M.RDISC}) { if (length(uv) > hs.x) discard; gloss = 0.08; }
  else if (m == ${M.ROOF}) { steel = 0.35; float f = vL.x / 0.45, w = fwidth(f); col *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.08 + w, abs(fract(f) - 0.5))) * (1.0 - smoothstep(0.2, 0.6, w)); }
  else if (m == ${M.FLUTE}) {
    steel = 1.0; float f = vL.z / 0.052, w = fwidth(f), k = 1.0 - smoothstep(0.15, 0.55, w), a = f * 2.0 * PI;
    n = normalize(n + vec3(0.0, 0.0, 0.55 * sin(a) * k)); col *= 0.93 - 0.16 * k * (0.5 + 0.5 * cos(a));
  }
  else if (m == ${M.RPAINT} || m == ${M.RSTEEL}) { if (sdRR(uv, hs, min(hs.x, hs.y) * 0.45) > 0.0) discard; if (m == ${M.RSTEEL}) steel = 1.0; else gloss = 0.10; }
  else if (m == ${M.BUS}) { col = busPaint(vL, abs(vCol.r - 1.0) < 0.01 ? vec3(1.0, 0.0, 0.0) : abs(vCol.g - 1.0) < 0.01 ? vec3(-1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)); gloss = 0.16; }
  else if (m == ${M.ARCH}) { if (length(uv) < hs.x) discard; col = busPaint(vL, vec3(0.0, 1.0, 0.0)); gloss = 0.16; if (length(uv) < hs.x + 0.035) col = vec3(0.01); }
  else if (m == ${M.BELLOWS}) { float f = (abs(n.z) > 0.7 ? vL.x : atan(vL.y, vL.x + 0.001 - vUv.x) * vUv.y) / 0.13; col *= 0.55 + 0.45 * abs(sin(f * PI)); gloss = 0.02; }
  else if (m == ${M.GRILLE}) { float f = (vCol.b > 0.5 ? vL.y : vL.z) / 0.045, w = fwidth(f); col = vec3(0.035) * mix(0.35 + 1.3 * step(0.5, fract(f)), 1.0, smoothstep(0.3, 0.8, w)); }
  else if (m == ${M.HEAD} || m == ${M.TAIL} || m == ${M.AMBER}) {
    float d = sdRR(uv, hs, min(hs.x, hs.y) * vCol.r); if (d > 0.0) discard;
    float core = smoothstep(0.0, -min(hs.x, hs.y) * 0.7, d);
    if (m == ${M.HEAD}) { float on = bit(1.0); col = mix(vec3(0.02), vec3(0.42), core); emit = on * vec3(1.0, 0.97, 0.90) * (0.5 + 2.2 * core); }
    else if (m == ${M.TAIL}) { col = vCol.g > 0.5 ? vec3(0.05, 0.055, 0.055) : vec3(0.22, 0.012, 0.012); emit = bit(2.0) * vec3(1.0, 0.03, 0.02) * (0.35 + 1.2 * core); }
    else { col = vec3(0.65, 0.22, 0.02); emit = col * night * 0.7; }
    gloss = 0.2;
  }
  else if (m == ${M.BULLET}) {
    vec2 q = uv / hs * 0.5 + 0.5; float d = sdRR(uv, hs, 0.03); if (d > 0.0) discard;
    vec2 g = fract(q * 32.0) - 0.5; float fw = fwidth(q.x * 32.0), dot0 = 1.0 - smoothstep(0.32, 0.5, length(g)), dots = mix(dot0, 0.62, smoothstep(0.12, 0.45, fw));
    vec2 qq = uLed > 0.5 && fw < 0.45 ? (floor(q * 32.0) + 0.5) / 32.0 : q;
    vec4 b = texture(uBullets, vec3((qq - 0.5) * 1.12 + 0.5, vD.x));
    if (abs(qq.x - 0.5) > 0.5 / 1.12 || abs(qq.y - 0.5) > 0.5 / 1.12) b.a = 0.0;
    b.a *= mix(1.0, ends, uLed);
    col = mix(vec3(0.008), b.rgb, b.a * (1.0 - uLed)); emit = b.rgb * b.a * mix(0.55 * night, 1.25 * dots, uLed); gloss = 0.05;
    if (vCol.b > 0.5) { vec4 o = texture(uBullets, vec3((qq - 0.5) * 1.22 + 0.5, vD.x)); col = vec3(0.008); emit = vec3(1.0, 0.05, 0.03) * max(step(0.5, b.a) * (1.0 - step(0.5, o.a)), step(0.5, b.a) * step(0.34, distance(b.rgb, vC.rgb))) * ends * 1.5; }
  }
  else if (m == ${M.SIDESIGN}) {
    float d = sdRR(uv, hs, 0.02); if (d > 0.0) discard;
    float bw = hs.y * 2.0, xx = uv.x + hs.x; col = vec3(0.008); vec3 e = vec3(0.0); float a = 0.0;
    if (xx < bw) { vec2 q = vec2(xx / bw, uv.y / bw + 0.5); vec4 b = texture(uBullets, vec3((q - 0.5) * 1.15 + 0.5, vD.x)); if (max(abs(q.x - 0.5), abs(q.y - 0.5)) > 0.43) b.a = 0.0; e = b.rgb; a = b.a; if (uLed > 0.5 && uSign.b < 0.5) { a *= step(0.34, distance(b.rgb, vC.rgb)); e = uSign; } }
    else { vec2 q = vec2((xx - bw) / (hs.x * 2.0 - bw), uv.y / bw + 0.5); q.y = (q.y - 0.5) * 1.35 + 0.5; float t = q.y < 0.0 || q.y > 1.0 ? 0.0 : texture(uText, vec3(q, vD.y)).r;
      vec2 g = fract(q * vec2(256.0, 24.0)) - 0.5; float w = fwidth(q.y * 24.0); t *= mix(1.0, mix(1.0 - smoothstep(0.35, 0.6, length(g)), 0.7, smoothstep(0.15, 0.5, w)), uLed); e = uSign; a = t; }
    col = mix(col, e, a * (1.0 - uLed)); emit = e * a * mix(0.6 * night, 1.2, uLed);
  }
  else if (m == ${M.DEST}) { // amber LED matrix of the buses
    col = vec3(0.006); vec2 q = uv / hs * 0.5 + 0.5; q.y = (q.y - 0.5) * 1.12 + 0.5; float N = 24.0, w = fwidth(q.y * N);
    vec2 g = fract(q * vec2(256.0, N)) - 0.5; float t = q.y < 0.0 || q.y > 1.0 ? 0.0 : texture(uText, vec3(q, vCol.r > 0.25 ? vD.x : vD.y)).r;
    t *= mix(1.0 - smoothstep(0.3, 0.55, length(g)), 0.75, smoothstep(0.15, 0.5, w)); emit = (uBus > 0.5 ? vec3(1.0, 0.50, 0.04) : uSign * ends) * t * 1.5; gloss = 0.05;
  }
  else if (m == ${M.DECAL}) { vec2 q = uv / hs * 0.5 + 0.5; vec4 b = texture(uBullets, vec3(q, floor(vCol.r * 255.0 + 0.5))); if (b.a < 0.5) discard; col = vCol.g > 0.5 ? lin(vec3(vCol.b)) : b.rgb; gloss = 0.1; }
  else if (m == ${M.NUMBER}) { // hs.x = number of digits
    if (vD.z < 0.5) discard; float i = floor(uv.x), dv = pow(10.0, hs.x - 1.0 - i); if (vD.z < dv) discard; float dg = floor(mod(floor(vD.z / dv + 0.001), 10.0));
    vec2 q = vec2((fract(uv.x) - 0.5) * 0.66 + 0.5, uv.y); vec4 b = textureLod(uBullets, vec3(q, ${DIGIT0}.0 + dg), max(0.0, log2(fwidth(uv.y) * 128.0) - 0.6)); if (b.a < 0.42) discard;
    if (uBus > 0.5 && hs.y > 0.5) { float nl = 1.0 - mod(vD.w, 2.0); col = mix(vec3(0.02), vec3(0.9), nl); }
  }
  else if (m == ${M.POSTER}) {
    #ifdef BAKE
      discard; // far away all buses of a kind share one picture
    #endif
    vec4 b = poster(uv / hs * 0.5 + 0.5, step(0.0, vL.y) + 2.0 * step(vL.x, 0.0), vD.z); if (b.a < 0.5) discard; col = b.rgb; gloss = 0.08; }
  else if (m == ${M.SBSTEXT}) { if (vD.w < 1.5) discard; vec4 b = texture(uBullets, vec3(uv / hs * 0.5 + 0.5, floor(vCol.r * 255.0 + 0.5))); if (b.a < 0.5) discard; col = vec3(0.9); }
  else if (m == ${M.DOORLED}) { col = vec3(0.6); emit = vec3(0.75, 0.85, 1.0) * (0.12 + 0.5 * night); }
  else if (m == ${M.BAKED}) { vec4 b = texture2D(uBaked, uv); col = b.rgb * b.rgb; steel = (1.0 - uBus) * step(0.05, dot(col, vec3(0.33))) * hs.x; glow = 1.0 - b.a; gloss = 0.05; }
  bool glass = m == ${M.GLASS} || m == ${M.WINDSHIELD};
  #ifdef BAKE
    if (glass) { float d = sdRR(uv, hs, vCol.g * 0.5); if (d > 0.0 && vCol.b < 0.5) discard; gl_FragColor = d > -0.02 ? vec4(d > 0.0 ? vec3(0.6) : vec3(0.14), 1.0) : vec4(vec3(0.16, 0.17, 0.18), m == ${M.GLASS} ? 0.0 : 0.75); return; }
    if (m == ${M.HEAD}) col = vec3(0.5);
    gl_FragColor = vec4(sqrt(col), 1.0); return;
  #endif
  vec3 R = reflect(-V, n);
  float ndl = max(dot(n, uSunDir), 0.0);
  vec3 hemi = mix(uGround, uSky, 0.5 + 0.5 * n.z), light = mix((uSun * ndl + hemi) / PI + uNight * vec3(0.15, 0.135, 0.11) * (0.7 + 0.3 * n.z), vec3(0.135, 0.118, 0.095) * (0.75 + 0.25 * n.z) * (1.0 + 1.5 * bit(64.0)), TUN); // + street lighting
  #ifdef WALK
    if (uUnder < 0.5 && TUN < 0.5) { if (ndl > 0.0) Sun *= sunVis(vWpos, n); light = (Sun * ndl + volE(vWpos, n) + lampE(vWpos, n)) / PI; }
  #endif
  #ifdef GHOST
    light = mix(light, vec3(0.42, 0.46, 0.54) * (0.55 + 0.45 * max(dot(n, V), 0.0)), ug);
  #endif
  float fr = pow(1.0 - max(dot(n, V), 0.0), 5.0);
  vec3 lampIn = vec3(1.0, 0.93, 0.80);
  vec3 c;
  if (glass) {
    float r = vCol.g * 0.5, d = sdRR(uv, hs, r), aa = fwidth(uv.x) + fwidth(uv.y);
    if (d > 0.0) { if (vCol.b < 0.5) discard; steel = 1.0; col = vec3(0.36); }
    else if (d > -0.022) { col = vec3(0.012); gloss = 0.03; }
    else {
      // look through the pane into a simple room: floor, ceiling with light strips, far wall with seats and windows
      vec3 dir = normalize(vL - vLE), hit; float lit = 1.0; vec3 ic;
      float ty = ((dir.y > 0.0 ? uBox.x : -uBox.x) - vL.y) / (abs(dir.y) < 1e-4 ? 1e-4 : dir.y), tz = ((dir.z > 0.0 ? uBox.z : uBox.y) - vL.z) / (abs(dir.z) < 1e-4 ? 1e-4 : dir.z);
      float tx = ((dir.x > 0.0 ? uBox.w : -uBox.w) - vL.x) / (abs(dir.x) < 1e-4 ? 1e-4 : dir.x);
      if (ty < 0.02) ty = 1e3; float tt = min(min(ty, tz), max(tx, 0.05)); hit = vL + dir * tt; float hz = hit.z - uBox.y;
      if (tt == tz) { if (dir.z > 0.0) { float s = smoothstep(0.16, 0.10, abs(abs(hit.y) - uBox.x * 0.55)); ic = vec3(0.62) ; lit = 0.75 + 2.6 * s; } else ic = vec3(0.10, 0.095, 0.09); }
      else if (tt == ty) {
        float sx = floor(hit.x / 0.46); vec3 seat = mix(uSeatA, uSeatB, step(0.5, fract(sx * 0.5)));
        ic = hz < 0.42 ? vec3(0.07) : hz < 0.92 ? seat * (0.75 + 0.25 * smoothstep(0.0, 0.08, abs(fract(hit.x / 0.46) - 0.5) * -1.0 + 0.5)) : hz < 1.0 || hz > 1.75 ? vec3(0.58) : vec3(0.045, 0.05, 0.06);
        if (abs(fract(hit.x / 4.42 + 0.0) - 0.5) < 0.13 && hz < 1.95) ic = vec3(0.30);
      } else ic = vec3(0.35) * (hz < 0.9 ? 0.6 : 1.0);
      float pole = smoothstep(0.03, 0.02, abs(fract((vL.x + dir.x * tt * 0.5) / 2.21) - 0.5) * 2.21); ic = mix(ic, vec3(0.7), pole * 0.6 * step(uBox.y, vL.z + dir.z * tt * 0.5));
      if (m == ${M.WINDSHIELD} && uBus < 0.5) { ic *= 0.12; lit = 0.6; } // dark cab
      float tint = 0.62;
      vec3 inside = ic * (light * 0.30 + lampIn * lit * (0.05 + 0.85 * night)) * tint;
      float F = 0.05 + 0.95 * fr; vec3 e = envCol(R);
      c = inside * (1.0 - F) + e * (F + 0.05) + Sun * pow(max(dot(R, uSunDir), 0.0), 220.0) * 0.8;
      emit = vec3(0.0); col = vec3(-1.0);
    }
  }
  if (col.r >= 0.0) {
    c = col * light;
    if (steel > 0.0) { // brushed stainless: half diffuse, half blurred reflection
      vec3 rb = normalize(R + n * 0.55);
      vec3 e = mix(envCol(rb), mix(softCol(rb), vec3(0.075, 0.068, 0.058) * (1.0 + 1.5 * bit(64.0)), TUN), smoothstep(0.5, 0.0, abs(rb.z))); e = mix(e, vec3(dot(e, vec3(0.30, 0.55, 0.15))), 0.62); vec3 st = col * (light * 0.32 + e * 0.92) + Sun * pow(max(dot(rb, uSunDir), 0.0), 14.0) * 0.08 * col;
      #ifdef GHOST
        st = mix(st, col * light * 1.35, ug);
      #endif
      c = mix(c, st, steel);
    }
    vec3 e = envCol(R);
    #ifdef WALK
      if (uUnder < 0.5 && TUN < 0.5) e = tame(e, dot(volE(vWpos, n) + lampE(vWpos, n), vec3(0.3, 0.6, 0.1)) * 0.318);
    #endif
    c += e * (gloss * 0.6 + fr * gloss * 3.0) * (1.0 - steel) * (1.0 - glow);
    #ifndef GHOST
      c += Sun * pow(max(dot(R, uSunDir), 0.0), 60.0) * gloss * 1.2 * (1.0 - steel);
    #endif
    c += lampIn * glow * night * 0.62;
    c += emit;
  }
  float rim = pow(1.0 - max(dot(n, V), 0.0), 2.0);
  float hi = bit(4.0);
  c += hi * mix(vC.rgb, vec3(1.0), 0.25) * (0.09 + rim * 0.5) * (0.75 + 0.25 * sin(uTime * 5.0));
  float alpha = 1.0;
  #ifdef GHOST
    c = mix(c, c + vC.rgb * (0.05 + 0.26 * rim), ug);
    float far = length(vV), seen = max(smoothstep(0.08, 0.27, vV.z / far), smoothstep(420.0, 220.0, far)); if (ug * (1.0 - seen) > 0.97) discard; // seen along the ground, a train below it would hang in front of the houses
    alpha = mix(1.0, uGhost * seen, ug);
  #endif
  gl_FragColor = vec4(c, alpha);
  #include <colorspace_fragment>
  #if defined(WALK) && !defined(GHOST)
    { vec3 lu = vec3(0.3, 0.6, 0.1); gl_FragColor.a = clamp(1.0 - dot(max(col, 0.0) * Sun * ndl / PI + emit, lu) / max(dot(c, lu), 1e-4), 0.0, 1.0); }
    #ifdef TWO
      gB = vec4(0.5, 0.5, 1.0, 0.0);
    #endif
  #endif
}`;

// uniforms shared by reference between all materials
export function sharedUniforms(textTexture, bulletTex) {
  return {
    uVP: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() },
    uSunDir: { value: new THREE.Vector3(0.4, -0.5, 0.75) }, uSun: { value: new THREE.Color(2.4, 2.3, 2.2) }, uSky: { value: new THREE.Color(1, 1.1, 1.3) }, uGround: { value: new THREE.Color(0.35, 0.33, 0.3) },
    uNight: { value: 0 }, uTime: { value: 0 }, uGhost: { value: 0.86 }, uPlane: { value: 0 }, uText: { value: textTexture }, uBullets: { value: bulletTex },
  };
}
export function setEnv(u, env) {
  u.uSunDir.value.copy(env.sunDir);
  u.uSun.value.copy(env.sunColor).multiplyScalar(env.sunIntensity);
  u.uSky.value.copy(env.skyColor).multiplyScalar(env.ambientIntensity);
  u.uGround.value.copy(env.groundColor).multiplyScalar(env.ambientIntensity);
  u.uNight.value = env.night; u.uGhost.value = env.ghost ?? 0.86; u.uTime.value = (performance.now() / 1000) % 1000;
}
const col3 = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
// look: { box:[hw, floor, ceil, hl], seatA, seatB, sign, led, bus, len, xoff }
export function classUniforms(shared, look) {
  return { ...shared, uBox: { value: new THREE.Vector4(...look.box) }, uSeatA: { value: col3(look.seatA) }, uSeatB: { value: col3(look.seatB) }, uSign: { value: col3(look.sign ?? '#ffffff') },
    uLed: { value: look.led ? 1 : 0 }, uBus: { value: look.bus ? 1 : 0 }, uLen: { value: look.len ?? 12 }, uXoff: { value: look.xoff ?? 0 }, uBaked: { value: null }, uFace: { value: look.face ?? 0 }, uAds: ADS_U };
}
export function vehicleMaterial(uniforms, mode) {
  const ghost = mode === 'ghost', bake = mode === 'bake';
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, defines: ghost ? { GHOST: 1 } : bake ? { BAKE: 1 } : {},
    transparent: ghost, depthWrite: true, side: bake ? THREE.DoubleSide : THREE.FrontSide,
  });
}
