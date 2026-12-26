// Surfaces of the underground: one shader with real light sources (rows of fluorescent tubes over the platforms with their housings, beams and columns that throw shadows, bare lamps in the tunnels,
// the lamps of trains), with what floor, walls and ceiling throw back and forth (bounce.js), and with surfaces one can go close to: tiles with joints, mosaic, thick paint, worn concrete.
import * as THREE from 'three';
import { TRAIN, HEAD, DECK, HOUSE, OVER } from './tubes.js';
import { bounce, NX, NZ, ROWS } from './bounce.js';
const tex = (w, h, draw, aniso = 8) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
export { tex };

// ---- the cross-sections of the stations near by: how light goes back and forth in them. A slot for each, the oldest one gives way
export const SLOTS = 10; const data = new Uint16Array(NX * ROWS * SLOTS * 4), half = THREE.DataUtils.toHalfFloat, room = new THREE.DataTexture(data, NX, ROWS * SLOTS, THREE.RGBAFormat, THREE.HalfFloatType); room.magFilter = room.minFilter = THREE.LinearFilter; const v4s = (...a) => ({ value: Array.from({ length: SLOTS }, () => new THREE.Vector4(...a)) });
export const uni = { uTime: { value: 0 }, uHead: { value: 0 }, uNear: { value: 0 }, uEyeW: { value: new THREE.Vector3() }, uDirW: { value: new THREE.Vector3(1, 0, 0) }, uSun: { value: new THREE.Vector3(0.4, 0.3, 0.8) }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uSky: { value: new THREE.Vector3(0.5, 0.6, 0.7) }, uTubes: { value: 0 },
  uRoom: { value: room }, uSec: v4s(-8, 8, -0.2, 4.7), uCols: v4s(999, 999, 999, 999), uTone: v4s(1, 0.95, 0.86, 99), uDeck: v4s(900, 900, 900, 900), ...HEAD };
const slots = []; let clock = 0;
/** The slot of a cross-section; it is worked out when it is asked for the first time. key: what tells it apart, sec: see outline() in bounce.js, rows: how far to the right the tubes hang, h: how high, cols: rows of columns, tone: colour of what comes back, beam: height of the underside of the beams (99: none). */
export function slotOf(key, sec, rows, h, cols = [], tone = [1, 0.95, 0.86], beam = 99) {
  let s = slots.find((q) => q.key === key); if (s) { s.at = ++clock; return s.i; } if (slots.length < SLOTS) slots.push((s = { i: slots.length })); else s = slots.reduce((a, b) => (b.at < a.at ? b : a)); s.key = key; s.at = ++clock;
  const b = bounce(sec, rows.filter((x) => x < 900).map((x) => [x, h])); for (let i = 0; i < b.data.length; i++) data[s.i * NX * ROWS * 4 + i] = half(b.data[i]); room.needsUpdate = true;
  uni.uSec.value[s.i].set(sec.lo, sec.hi, sec.bed, sec.top); uni.uCols.value[s.i].set(...[0, 1, 2, 3].map((k) => cols[k] ?? 999)); uni.uTone.value[s.i].set(...tone, beam); const [p, q] = sec.pl; uni.uDeck.value[s.i].set(p?.a ?? 900, p?.b ?? 900, q?.a ?? 900, q?.b ?? 900); return s.i;
}

const VERT = `attribute vec4 nt; attribute vec4 tc; attribute vec4 rows; attribute vec4 fr; attribute vec4 tint;
varying vec2 vUv; varying vec3 vN, vC, vW; varying vec4 vT, vR; varying vec4 vF;
#ifdef OPEN
varying vec3 vWpos;
#endif
void main() { vUv = uv; vN = nt.xyz; vC = tint.rgb * tint.rgb * 4.; vT = tc; vR = rows; vF = fr; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; /*hill:level*/gl_Position = projectionMatrix * viewMatrix * w;
#ifdef OPEN
  vWpos = vW;
#endif
}`;
// tc: to the right, along, height, station (0 tunnel, 1 station; height of the tubes = whole part of the hundreds); fr: which way right is, slot of the cross-section, what kind of thing (see THINGS)
export const FRAG = `#if defined(WALK) && !defined(OUT2_OFF)
#define FINER
#endif
#if defined(OPEN) && defined(WALK)
#define HEADED
#endif
/*OPEN*/
#define BAY 1.524
#define STEP 4.572
uniform sampler2D map, uRel, uKind, uRoom; uniform vec4 uSec[${SLOTS}], uCols[${SLOTS}], uTone[${SLOTS}], uDeck[${SLOTS}]; uniform float uMap, uGloss, uGlow, uBump, uHead, uNear; uniform vec3 uDirW, uSun, uSunC, uSky; uniform vec4 uMetre; uniform float uOut, uTubes; uniform vec4 uTile;
#ifndef HEADED
uniform float uTime; uniform vec3 uEyeW;
vec2 octN(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); vec2 e = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return e * .5 + .5; }
#endif
varying vec2 vUv; varying vec3 vN, vC, vW; varying vec4 vT, vR; varying vec4 vF;
float h1(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); i = mod(i, 4096.); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
  float chips(vec2 m) { return vn(m * vec2(21., 13.) + 3.) * .55 + vn(m * 47.) * .28 + vn(m * 133. + 5.) * .17; } // where many coats of paint have come off
  float soft(vec2 p) { return .5 * (vn(mat2(.80, .60, -.60, .80) * p) + vn(mat2(.28, .96, -.96, .28) * p * 1.17 + 5.3)); } // without the squares one sees in a single lattice when a lamp is mirrored in it
float tubes(float s, float soft) { float q = abs(fract(s / 3.048 + .5) - .5) * 3.048; return smoothstep(1.42 + soft, 1.42 - soft, q); } // 8 ft fixtures end to end with short gaps
float share(float t) { return (t / (1. + t * t) + atan(t)) * .31831; } // of an endless row: how much of its light comes from its first piece, t times as long as it is far away; .5 is one half of the row
${TRAIN}
// joints between tiles, averaged over a pixel, so that they neither flicker nor vanish from afar. g: place in tiles, w: half a joint as a share of a tile, k: size of a pixel in tiles
vec2 joint(vec2 g, vec2 w, vec2 k) { k = max(k, 1e-4); g += w; vec2 a = g + .5 * k, b = g - .5 * k, N = .5 / w; return clamp((floor(a) + min(fract(a) * N, 1.) - floor(b) - min(fract(b) * N, 1.)) / (N * k), 0., 1.); }
// light that has been thrown back at least once
float back(vec3 p, vec3 n, int k) { vec4 q = uSec[k]; vec2 u = clamp(vec2((p.x - q.x) / (q.y - q.x), (p.z - q.z) / (q.w - q.z)), vec2(${(0.5 / NX).toFixed(5)}, ${(0.5 / NZ).toFixed(5)}), vec2(${(1 - 0.5 / NX).toFixed(5)}, ${(1 - 0.5 / NZ).toFixed(5)}));
  vec4 b = textureLod(uRoom, vec2(u.x, (float(k) + u.y * ${(NZ / ROWS).toFixed(6)}) / ${SLOTS}.), 0.); vec3 m = n * n; return m.x * (n.x > 0. ? b.x : b.y) + m.z * (n.z > 0. ? b.z : b.w) + m.y * dot(b, vec4(.25)); }
// what a polished surface at p sees in direction R: ceiling, floor or a wall
float mirror(vec3 p, vec3 R, float ro, int k) { vec4 q = uSec[k]; float a = abs(R.x) < 1e-4 ? 1e4 : ((R.x > 0. ? q.y : q.x) - p.x) / R.x, b = abs(R.z) < 1e-4 ? 1e4 : ((R.z > 0. ? q.w : p.z > ${DECK - 0.05} ? ${DECK} : q.z) - p.z) / R.z, t = max(min(a, b), 0.), w = ro * min(t, 6.) * 1.6;
  float us = (p.z + R.z * t - q.z) / (q.w - q.z), uf = (p.x + R.x * t - q.x) / (q.y - q.x), far = w * 1.1 + .015; vec2 g = vec2(smoothstep(.1, .8, w), smoothstep(.8, 2.6, w)), at = vec2(clamp(us, .011, .989), clamp(uf, .011, .989)); // the corner between wall and ceiling is as soft as the surface is dull
  float side = smoothstep(-far, far, clamp((b - a) * min(abs(R.x), abs(R.z)), -99., 99.)); vec3 c = side > .004 ? textureLod(uRoom, vec2(at.x, (float(k) + ((R.x > 0. ? 3.5 : 2.5) + ${NZ}.) / ${ROWS}.) / ${SLOTS}.), 0.).rgb : vec3(0.), d = side < .996 ? textureLod(uRoom, vec2(at.y, (float(k) + ((R.z > 0. ? .5 : 1.5) + ${NZ}.) / ${ROWS}.) / ${SLOTS}.), 0.).rgb : vec3(0.);
  c = mix(d, c, side); return mix(mix(c.x, c.y, g.x), c.z, g.y); }
void main() {
  vec3 P = vT.xyz, n = normalize(gl_FrontFacing ? vN : -vN); vec4 t = uMap > .5 ? texture2D(map, vUv) : vec4(1.); float kd = floor(vF.w + .004), par = max(vF.w - kd, 0.);
  #ifdef THINGS
    if (kd > 15.5) { kd -= 16.; float nd = 1. / gl_FragCoord.w; if (nd < uNear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(uNear * .55, uNear, nd)) discard; }
    if (kd != 7.) t = vec4(1.);
  #endif
  if (t.a < .4) discard; int k = int(vF.z + .5); vec3 base = t.rgb * vC;
  if (uGlow > .5) { gl_FragColor = vec4(base * uGlow, 0.);
    #include <colorspace_fragment>
    #ifdef TWO
      gB = vec4(.5, .5, 1., 0.);
    #endif
    return; }
  vec3 E = uEyeW - vW; float D = length(E); E /= D; vec3 r = vec3(vF.xy, 0.), f = vec3(-vF.y, vF.x, 0.), V = vec3(dot(E, r), dot(E, f), E.z); if (dot(n, V) < 0.) n = -n;
  vec3 Px = dFdx(P), Py = dFdy(P), n0 = n; vec2 ux = dFdx(vUv), uy = dFdy(vUv), px = abs(ux) + abs(uy); float det = ux.x * uy.y - uy.x * ux.y, sd = det < 0. ? -1. : 1.; vec3 Tu = normalize((Px * uy.y - Py * ux.y) * sd + 1e-9), Tv = normalize((Py * ux.x - Px * uy.x) * sd + 1e-9); // the way the picture runs over the surface
  float st = clamp(fract(vT.w) * 2., 0., 1.), H = floor(vT.w) * .1, gloss = uGloss, metal = 0., F0 = .04, shine = 0., Z = P.z - ${DECK};
  #ifdef RELIEF
    { vec2 q = texture2D(uRel, vUv).rg; float hx = texture2D(uRel, vUv + ux).r - q.r, hy = texture2D(uRel, vUv + uy).r - q.r; vec3 a = cross(Py, n), b = cross(n, Px); float dt = dot(Px, a); n = normalize(abs(dt) * n - (dt < 0. ? -1. : 1.) * (hx * a + hy * b) * uBump); gloss *= q.g * 2.; }
  #endif
  #ifdef TILES
    { vec2 g = vUv / uTile.xy, pg = px / uTile.xy, size = uTile.xy * uMetre.xy, pm = px * uMetre.xy; float row = floor(g.y), sh = uTile.z * mod(row, 2.); g.x += sh; vec2 c = floor(g), q = fract(g), mid = vec2(c.x + .5 - sh, c.y + .5) * uTile.xy, wj = vec2(uMetre.z) / size; float near = 1. - smoothstep(.3, .9, max(pg.x, pg.y)), fine = clamp(1.6 - max(pm.x, pm.y) / .0035, 0., 1.), kind = 0.;
      #ifdef KINDS
        kind = floor(textureLod(uKind, vUv, 0.).r * 8. + .5); float cut = floor(textureLod(uKind, mid, 0.).r * 8. + .5); /* a tile whose middle lies under a frame has been cut to fit */
      #endif
      vec2 cc = mod(c, vec2(509., 251.)) + floor(vF.z) * 7.; float a = h1(cc), b = h1(cc + vec2(31., 17.)), J;
      if (kind < .5) { // glazed tiles: none lies perfectly flat, none has quite the colour of the next one
        vec3 one = textureLod(map, mid, 0.).rgb * vC;
        #ifdef KINDS
          if (cut > .5) one = base;
        #endif
        base = mix(base, one, near); base *= 1. + ((a - .5) * .09 + (b > .985 ? .07 : 0.)) * near; vec2 j = joint(g, wj, pg); J = 1. - (1. - j.x) * (1. - j.y); vec2 e = min(q, 1. - q) * size, s = (step(.5, q) * 2. - 1.) * smoothstep(.0055, .001, e) * fine;
        #ifdef FLOOR
          s *= .06; /* ground flat, joints and all; no two batches of slabs alike, and some rows were laid anew over a trench */
          { float v = h1(cc + 11.3), old2 = vn(c * vec2(.13, .11) + 2.), run = step(.80, vn(vec2(c.x * .06 + 3., c.y * .55 + 9.))) + step(.86, vn(vec2(c.x * .60 + 19., c.y * .05))); base *= 1. + ((v - .5) * .20 + (old2 - .5) * .16 + step(.93, v) * .20 - step(v, .06) * .18 + min(run, 1.) * step(.22, b) * .22) * near * (par > 0. ? par : .36); } /* the platforms were laid in one go, the halls (kind .9) patched for a hundred years */
        #endif
        n = normalize(n + (Tu * ((a - .5) * uTile.w + s.x * .5) + Tv * ((b - .5) * uTile.w + s.y * .5)) * near 
        #ifndef FLOOR
          + (Tu * (vn(vUv * uMetre.xy * 31.) - .5) + Tv * (vn(vUv * uMetre.xy * 31. + 40.) - .5)) * .022 * near
        #endif
        );
        float old = step(.9993, h1(cc + 3.7)) * near;
        #ifdef FLOOR
          old = 0.;
        #endif
        base = mix(base, vec3(.17, .15, .125) * (.7 + .6 * vn(vUv * uMetre.xy * 90.)), old); gloss *= (1. - old) * (1. - .25 * near * h1(cc + 7.)); // one that has come off
        base = mix(base, base * .18 + vec3(.020, .017, .013), J * .92); gloss *= 1. - .8 * J; }
      else if (kind < 1.5) { // mosaic: stones of a finger's width, each of one colour
        vec2 m = vUv * uMetre.xy / uMetre.w, pc = pm / uMetre.w; float r2 = floor(m.y), s2 = h1(vec2(r2, 3.3)); m.x += s2; vec2 c2 = floor(m); float nr = 1. - smoothstep(.45, 1.2, max(pc.x, pc.y)); vec3 one = textureLod(map, vec2(c2.x + .5 - s2, c2.y + .5) * uMetre.w / uMetre.xy, 0.).rgb; float v = h1(mod(c2, 911.)), v2 = h1(mod(c2, 911.) + 5.5);
        base = mix(base, one * vC * (.80 + .42 * v), nr); vec2 j = joint(m, vec2(.075), pc); J = 1. - (1. - j.x) * (1. - j.y); base = mix(base, vec3(.13, .115, .09), J * .62); n = normalize(n + (Tu * (v - .5) + Tv * (v2 - .5)) * .13 * nr); gloss *= .82 * (1. - .6 * J); }
      else if (kind < 2.5) gloss = max(gloss, .8); // enamel
      else gloss *= .35; // stone
      #ifdef GRIME
        { float s = P.y + floor(vF.z) * 57., a1 = vn(vec2(s * .7, Z * 1.3)), a2 = vn(vec2(s * 5., Z * 4.)), run = vn(vec2(s * 13., 7.)) * vn(vec2(s * 3.1, 2.)), foot = smoothstep(.75, .0, Z), top = smoothstep(2.6, 3.7, Z); // what trains, water and hands leave behind
          float d = foot * (.14 + .5 * a1 * a2) + top * (.10 + .35 * a1) + smoothstep(.42, .62, run) * smoothstep(.4, 3.4, Z) * (.25 + .3 * a2) + smoothstep(.62, .9, a1) * .16 * a2; d = clamp(d + J * .1, 0., .8); base *= mix(vec3(1.), vec3(.50, .41, .30), d); gloss *= 1. - .55 * d; }
      #endif
    }
  #endif
  #ifdef FLOOR
    { float a = vn(P.yx * .33 + 3.), b = vn(P.yx * vec2(1.7, 2.3)), c = vn(P.yx * 7.); base *= .74 + .42 * a * (.55 + .45 * b) + .10 * c;
      #ifdef TILES
        gloss *= .86 + .08 * a; base *= .93; // polished once a night
      #else
        gloss *= .55 + .9 * a * (.5 + .5 * b); // years of soles: some places shine, others are dull
      #endif

      
      #ifndef TILES
        float wet = smoothstep(.72, .80, vn(P.yx * .55 + 71.) * .8 + .2 * b); base *= 1. - .35 * wet; gloss = mix(gloss, .9, wet * .5);
      #endif
    } // where it drips from above
  #endif
  #ifdef STUDS
    { vec2 m = vUv * uMetre.xy / .0597, pc = px * uMetre.xy / .0597; vec2 q = fract(m) - .5, id = floor(m); float l = length(q) * .0597, nr = 1. - smoothstep(.22, .55, max(pc.x, pc.y)), slope = smoothstep(.0050, .0062, l) * smoothstep(.0122, .0108, l); vec2 to = q / max(length(q), 1e-4); n = normalize(n + (Tu * to.x + Tv * to.y) * slope * .75 * nr); // flat domes, an inch wide
      float worn = vn(P.yx * vec2(.9, 3.)) * .6 + .4 * h1(mod(id, 499.)); base *= mix(1., mix(.80, 1.12, smoothstep(.0125, .0055, l)) * (1. - .45 * smoothstep(.0105, .0125, l) * smoothstep(.0165, .0125, l)), nr); base = mix(base, base * vec3(.50, .44, .34), clamp((worn - .60) * 1.6, 0., .62)); gloss *= .6 + .8 * worn;
      float seam = min(abs(fract(P.y / 1.219 + .5) - .5) * 1.219, 1.); base *= 1. - .75 * smoothstep(.003 + px.x * uMetre.x, .001, seam); }
  #endif
  #ifdef THINGS
    { vec2 m = vUv; float fine = clamp(1.5 - max(px.x, px.y) / .004, 0., 1.), dust = vn(P.yx * 6. + P.z * 3.); gloss = .12;
      if (kd < 1.5) { // paint, many coats thick, over steel; 1: with rivets in two rows along the edges, half a width of par metres
        gloss = kd < .5 ? par : .62; float peel = clamp(1.5 - max(px.x, px.y) / .0028, 0., 1.), a = mix(.75, vn(m * 130.) + .5 * vn(m * 61. + 9.), peel), chip = fine > 0. ? chips(m) : 0.; if (peel > 0.) n += (Tu * (soft(m * 88. + 4.) - .5) + Tv * (soft(m * 88. + 51.) - .5)) * (.03 + .05 * gloss) * peel; n = normalize(n + (Tu * (soft(m * vec2(23., 15.) + 7.) - .5) + Tv * (soft(m * vec2(23., 15.) + 31.) - .5)) * .016); base *= .95 + .06 * a;
        if (kd > .5) { vec2 q = vec2(abs(m.x) - par + .038, (fract(m.y / .152) - .5) * .152); q.x = min(abs(q.x), abs(abs(m.x) - .055)) * sign(q.x); float l = length(q), s = smoothstep(.0165, .0150, l), nr = clamp(1.6 - max(px.x, px.y) / .012, 0., 1.); n = normalize(n + (Tu * sign(m.x) * q.x + Tv * q.y) / .0165 * s * .85 * nr); base *= 1. - .35 * smoothstep(.0225, .0165, l) * (1. - s) * nr; }
        chip += .035 * smoothstep(1.3, .0, abs(Z - .4)) + .11 * (vn(m * 1.9 + 11.) - .55); /* more of it here than there */ float bare = smoothstep(.812, .822, chip) * fine, coat = smoothstep(.782, .790, chip) * fine; if (coat > .01 && peel > 0.) n = normalize(n + (Tu * (chip - chips(m + vec2(.0016, 0.))) + Tv * (chip - chips(m + vec2(0., .0016)))) * -5. * peel * (1. - bare * .6)); /* steel shows through, with the rim of an older, chalky coat round it */ base = mix(base, base * .62 + vec3(.060, .058, .052), coat); base = mix(base, vec3(.062, .036, .021) * (.7 + .6 * vn(m * 210.)), bare); gloss *= 1. - .55 * coat - .3 * bare; base *= 1. - .30 * smoothstep(.55, .0, Z) * step(0., Z) * dust; }
      else if (kd < 2.5) { metal = 1.; gloss = par; float a = vn(m * vec2(420., 6.)) + .6 * vn(m * vec2(900., 11.) + 5.); base *= .88 + .13 * a; gloss *= .85 + .2 * vn(m * 14.); n = normalize(n + Tu * (vn(m * vec2(500., 9.) + 3.) - .5) * .06 * fine); }
      else if (kd < 3.5) { float a = vn(vec2(m.x * 95. + 2.2 * vn(m * vec2(9., 1.3)), m.y * 2.1)), b = vn(m * vec2(330., 9.)); base *= (.62 + .62 * a) * (.86 + .24 * b); gloss = par * (.8 + .4 * vn(m * 7.)); n = normalize(n + Tu * (b - .5) * .10 * fine); }
      else if (kd < 4.5) { float a = vn(m * 3.1), b = vn(m * 61.), c = vn(m * 190.); base *= .70 + .36 * a + .16 * b + .10 * c; n = normalize(n + (Tu * (b - .5) + Tv * (vn(m * 61. + 9.) - .5)) * .22 * fine); gloss = .10; }
      else if (kd < 5.5) { gloss = par; base *= .97 + .05 * vn(m * 40.); }
      else if (kd < 6.5) { gl_FragColor = vec4(vC * par * 20., 0.); // what shines by itself
        #ifdef OPEN
          gl_FragColor.rgb = mix(vC * .55, gl_FragColor.rgb, uTubes); // off by day
        #endif
        #ifndef WALK
          gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.));
        #endif
        #include <colorspace_fragment>
        #ifdef TWO
          gB = vec4(.5, .5, 1., 0.);
        #endif
        return; }
      else if (kd < 7.5) { gloss = .86; shine = par; }
      else if (kd < 8.5) { gloss = .04; base *= .85 + .2 * vn(m * 80.); }
      else if (kd < 9.5) { metal = 1.; gloss = .93; }
      else if (kd > 11.9) { // broken stone between the ties: near by every stone, from afar their mean
        gloss = .06; float far = smoothstep(.009, .026, max(px.x, px.y)), low = vn(m * 2.3), mid = vn(m * 9.); vec3 stones = vec3(.86 + .28 * mid);
        if (far < 1.) { vec2 q = m / .055, c = floor(q), e = fract(q), at = vec2(0.), who = vec2(0.); float d1 = 9., d2 = 9.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(float(i), float(j)), h = vec2(h1(c + g + 7.), h1(c + g + 41.)), v = g + .12 + .76 * h - e; float d = dot(v, v) * (.72 + .56 * h1(c + g + 93.)); if (d < d1) { d2 = d1; d1 = d; at = v; who = c + g; } else if (d < d2) d2 = d; }
          float rim = smoothstep(.0, .30, sqrt(d2) - sqrt(d1)), a = h1(who + 17.), b = h1(who + 59.); vec3 near = mix(vec3(1.06, .98, .88), vec3(.94, 1., 1.06), b) * (.62 + .86 * a) * mix(.20, 1.08, rim) * (.88 + .24 * vn(m * 240.));
          n = normalize(n + (Tu * (-at.x * 1.1 + (h1(who + 3.) - .5) * .9) + Tv * (-at.y * 1.1 + (h1(who + 5.) - .5) * .9)) * .85 * (1. - far)); stones = mix(near, stones, far); }
        base *= stones * (.80 + .40 * low); base = mix(base, vec3(.070, .046, .030), .55 * smoothstep(.45, .85, vn(m * vec2(1.7, .5) + 13.) * .7 + .3 * mid)); }
      else { // tread plate: lozenges by turns this way and that, worn bright on top
        metal = .45; gloss = par; vec2 q = m / .036, c = floor(q), e = fract(q) - .5; float odd = mod(c.x + c.y, 2.), w = 1. - smoothstep(.25, .7, max(px.x, px.y) / .036); e = odd > .5 ? vec2(e.x + e.y, e.y - e.x) * .7071 : vec2(e.x - e.y, e.x + e.y) * .7071; vec2 h = vec2(e.x * 1.15, e.y * 3.6), t2 = vec2(e.x * 1.32, e.y * 13.) / max(length(h), 1e-3); float d = length(h), up = smoothstep(.56, .40, d), rim = up * (1. - up) * 4.;
        t2 = odd > .5 ? vec2(t2.x - t2.y, t2.x + t2.y) * .7071 : vec2(t2.x + t2.y, t2.y - t2.x) * .7071; n = normalize(n + (Tu * t2.x + Tv * t2.y) * rim * .16 * w); base *= mix(1., (.62 + .75 * up) * (.8 + .4 * vn(m * 9.)), w); gloss *= mix(1., .7 + .5 * up, w); }
      if (metal < .5 && kd != 7.) base = mix(base, vec3(.13, .115, .095), smoothstep(.6, .95, n0.z) * (.25 + .5 * dust) * (1. - gloss * .5)); }
  #endif
  if (uBump < 0.) { vec2 q = vUv * -uBump; float e = .35, a = vn(q); n = normalize(n + (Tu * (vn(q + vec2(e, 0.)) - a) + Tv * (vn(q + vec2(0., e)) - a)) * .16); }
  if (dot(n, V) < .02) n = normalize(n + V * (.03 - dot(n, V)));
  float ro = clamp(1. - gloss, .07, 1.), nv = max(dot(n, V), 1e-3), fres = F0 + (1. - F0) * pow(1. - nv, 5.) * (1. - .72 * ro); vec3 R = reflect(-V, n), L = vec3(0.), S = vec3(0.), white = vec3(1., .972, .905); float ind = 0., a2 = ro * ro;
  #ifdef HEADED
  { // on foot: the light of the street (walk/shade.js), less of it under the canopy, and there the tubes
    vec3 W = normalize(vec3(n.x * r.xy + n.y * f.xy, n.z)), Rw = vec3(R.x * r.xy + R.y * f.xy, R.z), sd = vec3(dot(uSunV.xy, r.xy), dot(uSunV.xy, f.xy), uSunV.z); float roof = st > .5 ? 1. : 0., sh = 1., dry = roof; /* what lies on top of the canopy has st 0 */
    if (roof > 0. || sd.z > .03) for (int i = 0; i < 2; i++) { vec4 q = uDeck[k]; float a = i == 0 ? q.x : q.z, b = i == 0 ? q.y : q.w; if (a > 800. || (st < .5 && P.z > 4.1)) continue; float T = max(4.25 - P.z, .02) / max(sd.z, .03), x = P.x + sd.x * T, y = P.y + sd.y * T, w = .03 + .006 * T; if (abs(y) < 54.) sh *= 1. - smoothstep(a + .36 - w, a + .36 + w, x) * (1. - smoothstep(b - .36 - w, b - .36 + w, x)); }
    for (int i = 0; i < 2; i++) { float wx = i == 0 ? uCols[k].x : uCols[k].y, T = (wx - P.x) / (abs(sd.x) < 1e-3 ? 1e-3 : sd.x); if (wx > 800. || T < .06 || T > 60.) continue; vec2 q = vec2(P.y, P.z - ${DECK}) + sd.yz * T; float w = .01 + .006 * T, in1 = 1. - smoothstep(54. - w, 54. + w, abs(q.x)); // the wall at the back of the platform; light comes through its panes
      float bay = mod(floor(q.x / 2.5 + .001), 5.), pane = (bay > .5 && bay < 2.5 ? 1. : 0.) * smoothstep(1.28 - w, 1.28 + w, q.y) * (1. - smoothstep(2.44 - w, 2.44 + w, q.y)); sh *= 1. - in1 * (1. - smoothstep(2.54 - w, 2.54 + w, q.y)) * (1. - .5 * pane) * smoothstep(-.6, -.5, q.y); if (abs(q.x) >= 54. && abs(q.x) < 82.) sh *= 1. - .22 * (1. - smoothstep(1.1, 1.3, q.y)); }
    float hb = 0.; if (uCols[k].w < 800. && P.z < 4.3) { vec4 q = uCols[k]; float T = (${OVER[0]} - P.z) / max(sd.z, .03), x = P.x + sd.x * T, y = abs(P.y + sd.y * T), w = .03 + .006 * T; sh *= 1. - smoothstep(q.z - w, q.z + w, x) * (1. - smoothstep(q.w - w, q.w + w, x)) * smoothstep(${HOUSE[0]} - w, ${HOUSE[0]} + w, y) * (1. - smoothstep(${HOUSE[3]} - w, ${HOUSE[3]} + w, y)); y = abs(P.y); hb = (1. - roof) * smoothstep(q.z - 1.2, q.z + 1.2, P.x) * (1. - smoothstep(q.w - 1.2, q.w + 1.2, P.x)) * smoothstep(19.6, 23., y) * (1. - smoothstep(27.8, 31.2, y)); dry = max(dry, smoothstep(.45, .6, hb)); } // the house across the tracks
    float wet = uWet * (1. - dry) * smoothstep(.3, .8, W.z); base *= 1. - .42 * wet; ro = mix(ro, max(.12, ro * .5), wet);
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; vec2 d = vec2(x - P.x, H - P.z); float d2 = dot(d, d) + .05; L += white * smoothstep(-.32, .12, d.y / sqrt(d2)) * (max(0., n.x * d.x + n.z * d.y) / d2 * 1.18 + .17 * abs(n.y) / sqrt(d2) + .08 / (1. + d2 * .12)); if (R.z > .03 && d.y > .02) { float T = d.y / R.z, l = P.x + R.x * T - x, w = .07 + ro * T * .22; S += white * exp(-l * l / (w * w)) * tubes(P.y + R.y * T, .06 + ro * T * .3) * (.10 / (.10 + ro * T * .12)); } }
    L = (L + white * .23 * (.75 + .25 * n.z)) * uTubes * roof * .30; S *= uTubes * roof * 2.4;
    if (st <= .5 && uTubes > 0. && vR.x < 900.) { if (abs(P.y) > 54.) { float q = (fract(P.y / 7.62) - .5) * 7.62, side = abs(vR.y - P.x) < abs(vR.x - P.x) ? vR.y : vR.x; vec3 d = vec3(side - P.x, -q, H - P.z); float d2 = dot(d, d) + .1; L += abs(P.y) < 86. ? vec3(1., .86, .66) * uTubes * (max(dot(n, d), 0.) / sqrt(d2) * 3.2 + .25) / d2 * smoothstep(-.1, .5, d.z) : vec3(0.); } // the lamp posts past the roof
      else for (int i = 0; i < 2; i++) { float x = vR[i], a = i == 0 ? uDeck[k].x : uDeck[k].z, b = i == 0 ? uDeck[k].y : uDeck[k].w, e = P.x < x ? a : b; if (x > 900.) continue; vec2 d = vec2(x - P.x, 3.98 - P.z); float g = abs(x - e) * max(${DECK} - P.z, 0.) / (3.98 - ${DECK}), w = smoothstep(g - .12, g + .12, P.x < x ? e - P.x : P.x - e); L += white * uTubes * .30 * w * (max(0., n.x * d.x + n.z * d.y) / (dot(d, d) + .05) * 1.18 + .02); } } // what the tubes throw over the edge onto the tracks
    vec3 Vw = normalize(uEyeW - vWpos), h2 = normalize(Vw + uSunV); float nl = max(dot(W, uSunV), 0.), nw = max(dot(W, Vw), 1e-3), nh = max(dot(W, h2), 0.), vh = max(dot(Vw, h2), 0.), q = max(ro * ro, .002), q2 = q * q, dn = nh * nh * (q2 - 1.) + 1., Dg = q2 / (3.14159 * dn * dn), Gv = .5 / mix(2. * nl * nw, nl + nw, q);
    vec3 f0 = mix(vec3(F0), base, metal), dif = base * (1. - metal), Fs = f0 + (1. - f0) * pow(max(1. - vh, 0.), 5.), sun = nl > 0. && sh > 0. ? uSunE * nl * sh * sunVis(vWpos, W) : vec3(0.); vec2 ab = envAB(nw, ro); float under = mix(1., W.z > .5 ? .50 : W.z < -.5 ? .60 : .62 + .18 * abs(n.x), roof) * (1. - .58 * hb);
    vec3 E = volE(vWpos, W); E += (lampE(vWpos, W) - gLd) * (1. - .75 * gOc); /* in this order, as in lit() */ E *= under; if (roof > 0.) E += uSunE * max(uSunV.z, 0.) * roof * .055 * (1. - .75 * W.z); /* the sunny part of the platform throws light up under the canopy */ vec3 ind = dif * E * .31831 + envL(vWpos, Rw, ro) * (f0 * ab.x + ab.y) * mix(1., Rw.z > .15 ? .25 : .8, roof), dir = sun * (dif * .31831 + Fs * min(Dg * Gv, 40.)) + dif * (gLd * .31831 + L) + S * (f0 * ab.x + ab.y), c = ind + dir + base * shine * 2.;
    vec3 lu = vec3(.3, .6, .1); gl_FragColor = vec4(c, clamp(dot(ind, lu) / max(dot(ind + dir, lu), 1e-4), 0., 1.) * seen());
    #include <colorspace_fragment>
    #ifdef TWO
      gB = vec4(octN(W), ro, mix(.04, 1., metal) * ab.x + ab.y);
    #endif
    return; }
  #endif
  if (uOut > .5) { vec3 W = vec3(n.x * r.x + n.y * f.x, n.x * r.y + n.y * f.y, n.z); float roof = st > .5 ? 1. : 0.; // daylight; under the canopy it comes in from the sides
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; vec2 d = vec2(x - P.x, H - P.z); float d2 = dot(d, d) + .05; L += white * (max(0., n.x * d.x + n.z * d.y) / d2 * 1.18 + .08 / (1. + d2 * .12)); if (gloss > .02 && R.z > .03) { float T = max(0., (H - P.z) / R.z), l = P.x + R.x * T - x, w = .07 + ro * T * .22; S += white * exp(-l * l / (w * w)) * tubes(P.y + R.y * T, .06 + ro * T * .3) * (.10 / (.10 + ro * T * .12)); } }
    L += white * .23 * (.75 + .25 * n.z); S *= fres * gloss * 5.5; vec3 day = uSky * (roof > .5 ? .74 + .16 * abs(n.x) + .10 * n.z : .62 + .38 * n.z) + uSunC * max(dot(W, uSun), 0.) * (roof > .5 ? .10 : 1.); L = L * uTubes * .8 * roof + day; S *= uTubes * roof; vec3 c = base * L + S + base * shine * 3.; c = c * (1. + c * .12) / (1. + c * .42); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    #ifdef TWO
      gB = vec4(.5, .5, 1., 0.);
    #endif
    return; }
  if (st > .01) {
    vec4 tone = uTone[k]; float deep = clamp((${DECK} - P.z) * 1.2, 0., 1.), eR = 900., eL = -900., hb = P.z - tone.w, sB = P.y - BAY * floor(P.y / BAY); // hb: how far above the underside of the beams, sB: how far from the last beam
    { vec4 q = uDeck[k]; if (q.x > P.x - .05) eR = min(eR, q.x); if (q.z > P.x - .05) eR = min(eR, q.z); if (q.y < P.x + .05) eL = max(eL, q.y); if (q.w < P.x + .05) eL = max(eL, q.w); } // the edges of the platforms to the right and to the left; a spot within a platform is no trough: stairs that go down
    for (int i = 0; i < 4; i++) { float x = vR[i]; if (x > 900.) continue; vec2 d = vec2(x - P.x, H - P.z); float d2 = dot(d, d) + .03, q = sqrt(d2), c = d.y / q, see = smoothstep(-.32, .12, c); // the housing over the tubes throws their light down
      if (deep > .025) { float p = P.x + d.x * (${DECK} - P.z) / d.y; see *= smoothstep(-.12, .12, d.x > 0. ? eR - p : p - eL); } // the edge of the platform stands in the way
      if (hb > .004 && d.y < 0.) { float z = -d.y / hb / q; see *= clamp(share((BAY - sB) * z) + share(sB * z), 0., 1.); } // between two beams only a short piece of the row is seen
      #ifdef FINER
        if (see * c > .02 || abs(d.x) < 4.) for (int j = 0; j < 4; j++) { float cx = uCols[k][j], z = (cx - P.x) / d.x; if (cx > 900. || z < .03 || z > .97) continue; float y0 = (floor(P.y / STEP) + .5 + (fract(P.y / STEP) > .5 ? .5 : -.5)) * STEP - P.y, y1 = y0 + (y0 > 0. ? -STEP : STEP), w = .17, m = 1. / (z * q); see *= clamp(1. - (share((y0 + w) * m) - share((y0 - w) * m)) - (share((y1 + w) * m) - share((y1 - w) * m)), 0., 1.); } // columns throw soft shadows
      #endif
      float e = max(0., n.x * d.x + n.z * d.y) / d2 + abs(n.y) * .20 / q; L += white * see * e * 1.42 * (.86 + .14 * tubes(P.y, 1.1 + length(d) * .3));
      if (R.z > .02) { float T = max(0., (H - P.z) / R.z), l = P.x + R.x * T - x, w0 = .062, w = w0 + a2 * T * .95; float g = exp(-l * l / (w * w)) * .86 + .14 * exp(-l * l / (w * w * 9.)); S += white * smoothstep(-.32, .12, min(c, R.z / length(R.xz))) * g * tubes(P.y + R.y * T, .03 + a2 * T * 1.3) * (w0 / w); } }
    float b = back(P + n * .05, n, k); vec3 B = tone.rgb * b; L += B; ind = b; S = S * 9. + tone.rgb * mirror(P, R, ro, k) * (1. - .35 * ro);
    if (uTrain.w > 0.) { vec3 l2 = vec3(0.), s2 = vec3(0.); trainE(vW, vec3(n.x * r.xy + n.y * f.xy, n.z), vec3(R.x * r.xy + R.y * f.xy, R.z), max(ro, .2), 1., l2, s2); L += l2; S += s2; }
  }
  if (st < .99) { float q = (fract(P.y / 15.) - .5) * 15., dz = 3.15 - P.z; vec3 warm = vec3(1., .8, .52); float a = 0.; for (int i = 0; i < 2; i++) { float x = i == 0 ? vR.x : vR.y; vec3 d = vec3(x - P.x, -q, dz); float d2 = dot(d, d) + .12; a += (max(dot(n, d) / sqrt(d2), 0.) + .22) / d2; } L = mix(warm * (min(a, 3.) * 1.7 + .05), L, st); S *= st; }
  if (uHead > 0.) { float c = max(dot(-E, uDirW), 0.); L += vec3(1., .93, .8) * uHead * (max(dot(n, V), 0.) * .8 + .12) * smoothstep(.80, .985, c) * 26. / (18. + D * D * .035) * smoothstep(1.5, 9., D); }
  vec3 sp = mix(vec3(fres), base * (.92 + .5 * fres), metal), c = base * (1. - metal * .94) * L + S * sp + base * shine * 6.; c *= exp(-D * mix(.0055, .0012, st));
  #ifdef WALK
    gl_FragColor = vec4(c, clamp(ind / max(dot(L, vec3(.3, .6, .1)), 1e-4), 0., 1.));
    #ifdef TWO
      gB = vec4(octN(vec3(n.x * r.xy + n.y * f.xy, n.z)), ro, metal > .5 ? 0. : fres * (1. - ro));
    #endif
  #else
    c = c * (1. + c * .12) / (1. + c * .42); gl_FragColor = vec4(c, 1.);
  #endif
  #include <colorspace_fragment>
}`;
/** A place for the edges of up to two platforms in the open and for the walls at their backs: the shader shades them. */
export function deckOf(key, pl, house = null) { let s = slots.find((q) => q.key === key); if (!s) { if (slots.length < SLOTS) slots.push((s = { i: slots.length })); else s = slots.reduce((a, b) => (b.at < a.at ? b : a)); s.key = key; } s.at = ++clock; const [p, q] = pl; uni.uDeck.value[s.i].set(p?.a ?? 900, p?.b ?? 900, q?.a ?? 900, q?.b ?? 900); const back = (o) => (o?.w > 0 ? o.b : o?.w < 0 ? o.a : 900); uni.uCols.value[s.i].set(back(p), back(q), house ? house[0] : 900, house ? house[1] : 900); return s.i; } // house: how wide the house is that stands across the tracks (elevated.js, HOUSE)
/** What a surface needs from the shader is switched on by what it is given: rel: relief (bump: metres between its lowest and highest point), tile: [w, h, stagger, unevenness] in shares of the picture, kinds: where tiles, mosaic, enamel, stone are, metre: [metres the picture is wide, high, half a joint, a stone of the mosaic]. */
export const mat = (map, { gloss = 0, glow = 0, bump = 0, open = 0, tile = null, metre = null, rel = null, kinds = null, has = [] } = {}) => {
  const defines = {}; if (rel) defines.RELIEF = 1; if (tile) defines.TILES = 1; if (kinds) defines.KINDS = 1; for (const k of has) defines[k] = 1;
  return new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { map: { value: map || null }, uMap: { value: map ? 1 : 0 }, uRel: { value: rel }, uKind: { value: kinds }, uGloss: { value: gloss }, uGlow: { value: glow }, uBump: { value: rel ? bump : -bump }, uOut: { value: open }, uTile: { value: new THREE.Vector4(...(tile || [0, 0, 0, 0])) }, uMetre: { value: new THREE.Vector4(1, 1, 0.0015, 0.0165).set(...[0, 1, 2, 3].map((i) => metre?.[i] ?? [1, 1, 0.0015, 0.0165][i])) }, ...uni } });
};

/** The kinds of things that share one surface and one draw: the whole part of a number says which, what is behind the point how glossy (or, for rivets, how wide half the flange is). */
export const THING = { paint: (g = 0.6) => g, rivet: (half) => 1 + half, metal: (g = 0.6) => 2 + g, wood: (g = 0.5) => 3 + g, stone: () => 4.1, plain: (g = 0.12) => 5 + g, light: (k) => 6 + k / 20, sign: (own = 0) => 7 + own, cloth: () => 8.1, mirror: () => 9.1, tread: (g = 0.5) => 10 + g, ballast: () => 12.1 };
/** The same thing, but it dissolves where it hangs right before the lens (uNear): it carries 16 more in its kind. */
export const HANG = 16;
/** How fine the painted and the modelled things of the stations are (low: for slow machines). Parts are built once for each of the two. */
export const detail = { low: false };

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; let rnd = seeded(7);
const dots = (g, w, h, n, a, max = 5) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.55 ? '0,0,0' : '255,246,230'},${rnd() * a})`; const s = 0.6 + rnd() * max; g.fillRect(rnd() * w, rnd() * h, s, s); } };
const blot = (g, w, h, n, c, a, R) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R * (0.3 + rnd()), k = a * rnd(); for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const X = x + dx, Y = y + dy; if (X < -r || X > w + r || Y < -r || Y > h + r) continue; const q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(${c},${k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } } }; // goes on at the opposite edge: the picture repeats
const both = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const r = c.getContext('2d'); r.fillStyle = 'rgb(128,128,0)'; r.fillRect(0, 0, w, h); const map = tex(w, h, (g) => draw(g, r, w, h)), rel = new THREE.CanvasTexture(c); rel.colorSpace = THREE.NoColorSpace; rel.wrapS = rel.wrapT = THREE.RepeatWrapping; rel.anisotropy = 8; return { map, rel }; }; // colour and, stroke by stroke beside it, height (red) and gloss (green; half = as given)
export function surfaces() {
  rnd = seeded(7);
  const slabs = both(1024, 1024, (g, r, w, h) => { // 4.572 m of platform: cement worn down to its sand, nine slabs, gum, scuffs, patches
    const u = w / 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const k = 0.9 + rnd() * 0.2; g.fillStyle = `rgb(${94 * k},${81 * k},${67 * k})`; g.fillRect(i * u, j * u, u + 1, u + 1); r.fillStyle = `rgb(${124 + rnd() * 8},${108 + rnd() * 46},0)`; r.fillRect(i * u, j * u, u + 1, u + 1); }
    blot(g, w, h, 80, '34,28,23', 0.26, 190); blot(g, w, h, 50, '138,124,106', 0.15, 150); blot(r, w, h, 50, '128,190,0', 0.35, 120); blot(r, w, h, 50, '128,60,0', 0.4, 90); blot(r, w, h, 40, '96,128,0', 0.25, 160); dots(g, w, h, 30000, 0.16, 2.1);
    for (let i = 0; i < 5200; i++) { const x = rnd() * w, y = rnd() * h, s = 0.8 + rnd() * 2, k = rnd(); g.fillStyle = k < 0.5 ? `rgba(150,138,120,${0.08 + rnd() * 0.18})` : `rgba(36,31,26,${0.12 + rnd() * 0.25})`; g.fillRect(x, y, s, s); r.fillStyle = `rgba(${k < 0.5 ? 146 : 104},128,0,.5)`; r.fillRect(x, y, s, s); } // grains
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = 30 + rnd() * 130; g.strokeStyle = `rgba(${rnd() < 0.6 ? '30,26,22' : '190,182,166'},${0.08 + rnd() * 0.16})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 20, y + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 20, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } // what wheels and soles drew
    for (let i = 0; i < 4; i++) { const pts = [[rnd() * w, rnd() * h]]; const a = rnd() * 6.3; for (let k = 0; k < 14; k++) { const q = pts[k]; pts.push([q[0] + Math.cos(a) * 16 + (rnd() - 0.5) * 24, q[1] + Math.sin(a) * 16 + (rnd() - 0.5) * 24]); } for (const [c, s, lw] of [[g, 'rgba(26,22,18,.55)', 1.3], [r, 'rgba(40,40,0,.8)', 1.6]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); pts.forEach((q, k) => (k ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); } }
    for (let i = 0; i < 130; i++) { const x = rnd() * w, y = rnd() * h, s = 1.8 + rnd() * rnd() * 6, e = 0.7 + rnd() * 0.5, a = rnd() * 3, k = rnd(); g.fillStyle = k < 0.8 ? `rgba(${24 + rnd() * 14},${21 + rnd() * 12},${19 + rnd() * 10},${0.55 + rnd() * 0.35})` : `rgba(150,138,124,${0.3 + rnd() * 0.3})`; g.beginPath(); g.ellipse(x, y, s, s * e, a, 0, 7); g.fill(); r.fillStyle = 'rgba(168,150,0,.8)'; r.beginPath(); r.ellipse(x, y, s, s * e, a, 0, 7); r.fill(); } // gum
    for (let i = 0; i < 3; i++) { const x = Math.floor(rnd() * 3) * u + 40, y = Math.floor(rnd() * 3) * u + 30, a = 60 + rnd() * 160, b = 40 + rnd() * 120, k = 0.8 + rnd() * 0.4; g.fillStyle = `rgba(${78 * k},${70 * k},${61 * k},.55)`; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(20,18,15,.4)'; g.lineWidth = 1.5; g.strokeRect(x, y, a, b); } // mended
    for (let i = 0; i <= 3; i++) for (const [c, s, lw] of [[g, 'rgba(24,20,16,.16)', 11], [g, 'rgba(20,16,13,.62)', 1.8], [r, 'rgb(48,40,0)', 2.6]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); c.moveTo(i * u, 0); c.lineTo(i * u, h); c.moveTo(0, i * u); c.lineTo(w, i * u); c.stroke(); } });
  const pave = tex(1024, 1024, (g, w, h) => { g.fillStyle = '#93877b'; g.fillRect(0, 0, w, h); blot(g, w, h, 60, '76,66,56', 0.20, 170); blot(g, w, h, 40, '180,168,154', 0.16, 140); dots(g, w, h, 26000, 0.10, 2); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(48,44,40,${0.2 + rnd() * 0.4})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.6 + rnd() * 4, 1.6 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); } }); // 4.88 m of polished tiles, without their joints
  const edge = tex(512, 128, (g, w, h) => { // 2.44 m of the yellow strip, without its studs: those the shader puts on
    g.fillStyle = '#eab51c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) { g.fillStyle = ['rgba(255,236,170,.08)', 'rgba(80,56,10,.12)'][i]; g.fillRect(i * 256, 0, 256, h); } blot(g, w, h, 26, '88,66,20', 0.22, 70); blot(g, w, h, 14, '246,214,96', 0.3, 60); dots(g, w, h, 2600, 0.10, 2);
    let q = g.createLinearGradient(0, h, 0, h - 40); q.addColorStop(0, 'rgba(34,27,16,.55)'); q.addColorStop(1, 'rgba(34,27,16,0)'); g.fillStyle = q; g.fillRect(0, h - 40, w, 40); q = g.createLinearGradient(0, 0, 0, 34); q.addColorStop(0, 'rgba(34,27,16,.62)'); q.addColorStop(1, 'rgba(34,27,16,0)'); g.fillStyle = q; g.fillRect(0, 0, w, 34); });
  const bed = both(1024, 1024, (g, r, w, h) => { // 3.8 m x 3.8 m between the platform and the next track: old concrete, black with brake dust and grease, lighter where water ran, litter
    g.fillStyle = '#4b4137'; g.fillRect(0, 0, w, h); blot(g, w, h, 80, '18,15,12', 0.5, 150); blot(g, w, h, 50, '122,108,90', 0.34, 120); blot(g, w, h, 26, '116,72,40', 0.22, 80); dots(g, w, h, 16000, 0.24, 3); blot(r, w, h, 90, '60,128,0', 0.4, 80); blot(r, w, h, 60, '190,128,0', 0.4, 60); dots(r, w, h, 9000, 0.3, 4); const m = h / 3.8;
    const Y = 1.9 * m; g.fillStyle = '#2a231c'; g.fillRect(0, Y - 0.23 * m, w, 0.46 * m); r.fillStyle = 'rgb(20,150,0)'; r.fillRect(0, Y - 0.23 * m, w, 0.46 * m); for (let i = 0; i < 9; i++) { const x = rnd() * w, l = 60 + rnd() * 260; g.fillStyle = `rgba(132,126,112,${0.12 + rnd() * 0.2})`; g.fillRect(x, Y - 0.16 * m, l, 0.3 * m); } blot(g, w, h, 20, '10,8,6', 0.5, 70); // the drain between the rails
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6, W = 4 + rnd() * 14, H = 3 + rnd() * 9, c = ['#b9b2a4', '#6f7a80', '#7d3a30', '#cfc8b8', '#3f5d77', '#a08c5a', '#8d8a84'][i % 7]; for (const [q, s] of [[g, c], [r, 'rgb(170,150,0)']]) { q.save(); q.translate(x, y); q.rotate(a); q.globalAlpha = 0.62; q.fillStyle = s; q.fillRect(0, 0, W, H); q.restore(); } } });
  const plaster = both(1024, 1024, (g, r, w, h) => { // 4 m of ceiling, painted a dozen times: even from afar, close by the marks of the boards it was cast on, stains, flakes
    g.fillStyle = '#c9c1ad'; g.fillRect(0, 0, w, h); blot(g, w, h, 46, '104,88,62', 0.15, 230); blot(g, w, h, 30, '236,230,214', 0.16, 180); dots(g, w, h, 9000, 0.06, 2.4); blot(r, w, h, 60, '150,128,0', 0.3, 140); blot(r, w, h, 60, '100,128,0', 0.3, 140); dots(r, w, h, 9000, 0.10, 3);
    for (let y = 0; y < h; y += 46 + Math.floor(rnd() * 14)) { r.fillStyle = `rgba(${rnd() < 0.5 ? 104 : 152},128,0,.5)`; r.fillRect(0, y, w, 2.5); g.fillStyle = 'rgba(80,66,44,.05)'; g.fillRect(0, y, w, 2); }
    for (let i = 0; i < 7; i++) { const x = rnd() * w, y = rnd() * h; for (let k = 0; k < 16; k++) { const a = rnd() * 6.3, d = rnd() * 90, R = 14 + rnd() * 44, q = g.createRadialGradient(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d, 0, x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d, R); q.addColorStop(0, 'rgba(120,92,52,.016)'); q.addColorStop(0.85, 'rgba(120,92,52,.022)'); q.addColorStop(1, 'rgba(120,88,44,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } } // where water came through
    for (let i = 0; i < 9; i++) { const pts = [[rnd() * w, rnd() * h]], a = rnd() * 6.3; for (let k = 0; k < 16; k++) { const q = pts[k]; pts.push([q[0] + Math.cos(a) * 17 + (rnd() - 0.5) * 20, q[1] + Math.sin(a) * 17 + (rnd() - 0.5) * 20]); } for (const [c, s, lw] of [[g, 'rgba(58,48,34,.34)', 1.1], [r, 'rgba(40,100,0,.8)', 1.6]]) { c.strokeStyle = s; c.lineWidth = lw; c.beginPath(); pts.forEach((q, k) => (k ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); } }
    { /* where the paint has come off: crumbs in clusters, the older coat first, cement in the middle of the large ones, a curled rim that catches the light */
      const flake = (x, y, R, seed_) => { const o = [], n = 26, a = [0, 0, 0, 0].map(() => rnd() * 6.3); for (let k = 0; k < n; k++) { const t = (k / n) * 6.2832, q = R * (0.72 + 0.26 * Math.sin(t * 2 + a[0]) * seed_ + 0.20 * Math.sin(t * 3 + a[1]) + 0.12 * Math.sin(t * 7 + a[2]) + (rnd() - 0.5) * 0.34); o.push([x + Math.cos(t) * q * 1.25, y + Math.sin(t) * q]); } return o; };
      const fill = (c, P, s, dx = 0, dy = 0) => { c.fillStyle = s; c.beginPath(); for (const q of P) c.lineTo(q[0] + dx, q[1] + dy); c.fill(); };
      for (let i = 0; i < 17; i++) { const X = rnd() * w, Y = rnd() * h, big = rnd() < 0.3 ? 11 + rnd() * 12 : 2.5 + rnd() * 6, n = 3 + Math.floor(rnd() * 7); for (let k = 0; k < n; k++) { const e = k ? Math.pow(rnd(), 1.4) : 0, t = rnd() * 6.3, R = k ? 0.9 + rnd() * rnd() * big * 0.55 : big, P = flake(X + Math.cos(t) * e * big * 4.2, Y + Math.sin(t) * e * big * 3.2, R, rnd()); fill(g, P, 'rgba(232,226,208,.55)', -0.7, -0.8); fill(g, P, 'rgba(70,58,42,.40)', 0.8, 0.9); fill(g, P, rnd() < 0.5 ? 'rgb(171,162,140)' : 'rgb(158,152,134)'); fill(r, P, 'rgb(92,86,0)'); if (R > 7) { const Q = flake(P[0][0] * 0.02 + (X + Math.cos(t) * e * big * 4.2) * 0.98, Y + Math.sin(t) * e * big * 3.2, R * 0.52, rnd()); fill(g, Q, 'rgb(132,121,102)'); fill(r, Q, 'rgb(72,60,0)'); } } } } });
  const concrete = both(1024, 1024, (g, r, w, h) => { // 4 m x 4.75 m of tunnel wall
    g.fillStyle = '#57514a'; g.fillRect(0, 0, w, h); blot(g, w, h, 110, '20,16,12', 0.5, 170); blot(g, w, h, 36, '150,140,120', 0.2, 130); dots(g, w, h, 16000, 0.16, 3); dots(r, w, h, 16000, 0.22, 4); blot(r, w, h, 70, '80,128,0', 0.4, 100); for (let i = 0; i < 56; i++) { const x = rnd() * w, l = 120 + rnd() * 720, y = rnd() * 240, q = g.createLinearGradient(0, y, 0, y + l), c = rnd() < 0.25 ? '205,198,180' : '14,11,8'; q.addColorStop(0, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, y, 2 + rnd() * 20, l); }
    for (const x of [0, w / 2]) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 0, 5, h); r.fillStyle = 'rgb(20,60,0)'; r.fillRect(x, 0, 6, h); } for (let y = 0; y < h; y += 128) { r.fillStyle = 'rgba(80,120,0,.8)'; r.fillRect(0, y, w, 3); } });
  const white = tex(512, 512, (g, w, h) => { g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, w, h); const t = 32; for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t * 2) { const o = (y / t) & 1 ? t : 0; g.fillStyle = `rgba(${rnd() < 0.5 ? '120,108,84' : '255,255,255'},${rnd() * 0.16})`; g.fillRect((x + o) % w, y, t * 2, t); } blot(g, w, h, 12, '110,96,70', 0.10, 130); }); // glazed tiles 6 x 3 inches, 2.44 m of them
  const things = mat(null, { has: ['THINGS'] }), k = (n) => ({ m: things, k: n });
  return { things, floor: mat(slabs.map, { gloss: 0.5, rel: slabs.rel, bump: 0.007, metre: [4.572, 4.572], has: ['FLOOR'] }), pave: mat(pave, { gloss: 0.86, tile: [0.0625, 0.0625, 0, 0.012], metre: [4.877, 4.877, 0.0016], has: ['FLOOR'] }), edge: mat(edge, { gloss: 0.34, metre: [2.438, 0.61, 0], has: ['STUDS'] }), bed: mat(bed.map, { gloss: 0.3, rel: bed.rel, bump: 0.02 }),
    plaster: mat(plaster.map, { gloss: 0.22, rel: plaster.rel, bump: 0.006 }), concrete: mat(concrete.map, { gloss: 0.12, rel: concrete.rel, bump: 0.02 }), white: mat(white, { gloss: 0.88, tile: [1 / 16, 1 / 32, 0.5, 0.02], metre: [2.438, 2.438, 0.0014], has: ['GRIME'] }),
    wood: k(THING.wood(0.55)), iron: k(THING.paint(0.16)), steel: k(THING.paint(0.62)), flat: k(THING.plain(0.12)), stone: k(THING.stone()), gloss: k(THING.plain(0.72)), glow: k(THING.light(1)), chrome: k(THING.metal(0.7)), folk: k(THING.cloth()) };
}

// ---- the mesh of a stretch, in the track's own frame: l across (right is positive), s along, h up. Numbers go straight into typed arrays, and small ones where small ones will do: a station has half a million corners
const HF = THREE.DataUtils.toHalfFloat, C8 = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / 4) * 255))), N8 = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127);
class Buf {
  constructor() { this.n = this.m = 0; this.size(2048); this.i = new Uint32Array(4096); }
  size(c) { const g = (T, k, a) => { const b = new T(c * k); if (a) b.set(a); return b; }; this.cap = c; this.p = g(Float32Array, 3, this.p); this.u = g(Float32Array, 2, this.u); this.t = g(Float32Array, 4, this.t); this.c = g(Uint8Array, 4, this.c); this.a = g(Int8Array, 4, this.a); this.r = g(Uint16Array, 4, this.r); this.f = g(Uint16Array, 4, this.f); }
  room(v, i) { if (this.n + v > this.cap) this.size(Math.max(this.cap * 2, this.n + v)); if (this.m + i > this.i.length) { const b = new Uint32Array(Math.max(this.i.length * 2, this.m + i)); b.set(this.i); this.i = b; } }
}
// Browsers without half floats of their own get whole ones; a table is far quicker than working each one out.
let wide = null; const halves = (b) => { if (globalThis.Float16Array) return new globalThis.Float16Array(b.buffer); wide ||= Float32Array.from({ length: 65536 }, (_, i) => THREE.DataUtils.fromHalfFloat(i)); const o = new Float32Array(b.length); for (let i = 0; i < o.length; i++) o[i] = wide[b[i]]; return o; };
const spare = new WeakMap(); // the arrays of the last stretch, used again for the next one
export class Mesh3 {
  constructor(frames = null) { this.b = new Map(); this.folk = []; this.rows = [999, 999, 999, 999]; this.st = 0; this.base = 0; this.slot = 0; this.F = frames; }
  set rows(v) { this._r = v; this.hr = v.map(HF); } get rows() { return this._r; }
  buf(m) { const k = m?.m ?? m; let q = this.b.get(k); if (!q) { q = spare.get(k); if (q) spare.delete(k); else q = new Buf(); this.b.set(k, q); } return q; }
  // corners: [frame, l, h, u, v, colour multiplier?, offset along?] ; n: normal in (across, along, up), or one for each corner
  quad(m, A, n, col = [1, 1, 1], kind = m?.k ?? 0) {
    const q = this.buf(m), K = kind % HANG, metres = m?.k !== undefined && (K < 7 || K >= 8), U = m?.uv; q.room(4, 6); const o = q.n, hk = HF(kind), hs = HF(this.slot), many = Array.isArray(n[0]), n0 = many ? n[0] : n, X = Math.abs(n0[0]), Y = Math.abs(n0[1]), Z = Math.abs(n0[2]);
    for (let j = 0; j < 4; j++) {
      const [f, l, h, u, v, g = 1, a = 0] = A[j], k = o + j, s = f.s + a - this.base; q.p[k * 3] = f.x + f.rx * l - f.ry * a; q.p[k * 3 + 1] = f.y + f.ry * l + f.rx * a; q.p[k * 3 + 2] = f.z + h;
      if (metres) { q.u[k * 2] = X > Y && X > Z ? s : l; q.u[k * 2 + 1] = Z >= X && Z >= Y ? s : h; } else if (U) { q.u[k * 2] = U[0] + (U[2] - U[0]) * u; q.u[k * 2 + 1] = U[1] + (U[3] - U[1]) * v; } else { q.u[k * 2] = u; q.u[k * 2 + 1] = v; } // uv: the piece of a larger picture that is this thing's own; things carry their size along: paint, grain and scratches are as big as they are
      q.t[k * 4] = l; q.t[k * 4 + 1] = s; q.t[k * 4 + 2] = h; q.t[k * 4 + 3] = this.st; q.c[k * 4] = C8(col[0] * g); q.c[k * 4 + 1] = C8(col[1] * g); q.c[k * 4 + 2] = C8(col[2] * g); const w = many ? n[j] : n; q.a[k * 4] = N8(w[0]); q.a[k * 4 + 1] = N8(w[1]); q.a[k * 4 + 2] = N8(w[2]);
      for (let e = 0; e < 4; e++) q.r[k * 4 + e] = this.hr[e]; q.f[k * 4] = HF(f.rx); q.f[k * 4 + 1] = HF(f.ry); q.f[k * 4 + 2] = hs; q.f[k * 4 + 3] = hk;
    }
    q.i[q.m] = o; q.i[q.m + 1] = o + 1; q.i[q.m + 2] = o + 2; q.i[q.m + 3] = o; q.i[q.m + 4] = o + 2; q.i[q.m + 5] = o + 3; q.n += 4; q.m += 6;
  }
  /** Sets a finished part (parts.js) down at distance s, l to the right, h up. mir: -1 = as in a mirror, turn: quarter turns to the left, tint: colour of what the part leaves white (k 1), bend: follows the curve of the line. */
  put(m, part, s, l, h, { mir = 1, turn = 0, tint = null, bend = true } = {}) {
    part = part.of?.() ?? part; const q = this.buf(m), F = this.F, N = part.n; q.room(N, part.i.length); const o = q.n, step = F.length > 1 ? F[1].s - F[0].s : 1, last = F.length - 2, co = [1, 0, -1, 0][turn & 3], si = [0, 1, 0, -1][turn & 3], hs = HF(this.slot), { p, u } = part, hr = this.hr, white = 127.5, T = tint ? tint.map((v) => Math.sqrt(Math.max(0, v)) * white) : null;
    const kd = m?.k >= HANG ? (part.kh ||= Uint16Array.from(part.k, (v) => HF(THREE.DataUtils.fromHalfFloat(v) + HANG))) : part.k, a = (part.a8 ||= Int8Array.from(part.a, N8)), c = (part.cs ||= Float32Array.from(part.c, (v, i) => ((i & 3) === 3 ? v : Math.sqrt(Math.max(0, v))))); // normals as they are stored, roots of the colours: worked out once for each part
    let was = -1, fr = null, G = null, rx = 0, ry = 0, hx = 0, hy = 0, lx = NaN, ly = NaN;
    for (let j = 0; j < N; j++) {
      const x = p[j * 3] * mir, y = p[j * 3 + 1], pl = x * co - y * si, pa = x * si + y * co, t0 = (s + (bend ? pa : 0) - F[0].s) / step, w = Math.max(0, Math.min(last, Math.floor(t0))), t = t0 - w; if (w !== was) { was = w; fr = F[w]; G = F[w + 1]; } const L = l + pl, k = o + j, z = p[j * 3 + 2]; rx = fr.rx + (G.rx - fr.rx) * t; ry = fr.ry + (G.ry - fr.ry) * t; const d = bend ? 0 : pa; if (rx !== lx || ry !== ly) { hx = HF((lx = rx)); hy = HF((ly = ry)); }
      q.p[k * 3] = fr.x + (G.x - fr.x) * t + rx * L - ry * d; q.p[k * 3 + 1] = fr.y + (G.y - fr.y) * t + ry * L + rx * d; q.p[k * 3 + 2] = fr.z + (G.z - fr.z) * t + h + z; q.u[k * 2] = u[j * 2]; q.u[k * 2 + 1] = u[j * 2 + 1]; q.t[k * 4] = L; q.t[k * 4 + 1] = s + pa - this.base; q.t[k * 4 + 2] = h + z; q.t[k * 4 + 3] = this.st;
      const n0 = a[j * 3] * mir, n1 = a[j * 3 + 1], own = T && c[j * 4 + 3]; q.a[k * 4] = n0 * co - n1 * si; q.a[k * 4 + 1] = n0 * si + n1 * co; q.a[k * 4 + 2] = a[j * 3 + 2]; for (let e = 0; e < 3; e++) { const v = c[j * 4 + e] * (own ? T[e] : white) + 0.5; q.c[k * 4 + e] = v > 255 ? 255 : v; }
      for (let e = 0; e < 4; e++) q.r[k * 4 + e] = hr[e]; q.f[k * 4] = hx; q.f[k * 4 + 1] = hy; q.f[k * 4 + 2] = hs; q.f[k * 4 + 3] = kd[j];
    }
    const I = part.i, e = q.m; for (let j = 0; j < I.length; j++) q.i[e + j] = o + I[j]; q.n += N; q.m += I.length;
  }
  // a surface running along the track between two frames, from (l0,h0) to (l1,h1)
  run(m, f, g, l0, h0, l1, h1, us = 1, v0 = 0, v1 = 1, col, k0 = 1, k1 = 1, flip = 1) { const L = Math.hypot(l1 - l0, h1 - h0) || 1; this.quad(m, [[f, l0, h0, f.s / us, v0, k0], [g, l0, h0, g.s / us, v0, k0], [g, l1, h1, g.s / us, v1, k1], [f, l1, h1, f.s / us, v1, k1]], [(-(h1 - h0) / L) * flip, 0, ((l1 - l0) / L) * flip], col); }
  // box centred at (l, s offset a), size w across, d along
  box(m, f, l, a, h0, h1, w, d, col, uv = 1, top = true) {
    const W = w / 2, D = d / 2, q = (x, y, h, u, v, g) => [f, l + x, h, u, v, g, a + y], H = (h1 - h0) / uv, X = w / uv, Y = d / uv;
    this.quad(m, [q(-W, -D, h0, 0, 0, 0.8), q(W, -D, h0, X, 0, 0.8), q(W, -D, h1, X, H), q(-W, -D, h1, 0, H)], [0, -1, 0], col); this.quad(m, [q(W, D, h0, 0, 0, 0.8), q(-W, D, h0, X, 0, 0.8), q(-W, D, h1, X, H), q(W, D, h1, 0, H)], [0, 1, 0], col);
    this.quad(m, [q(W, -D, h0, 0, 0, 0.8), q(W, D, h0, Y, 0, 0.8), q(W, D, h1, Y, H), q(W, -D, h1, 0, H)], [1, 0, 0], col); this.quad(m, [q(-W, D, h0, 0, 0, 0.8), q(-W, -D, h0, Y, 0, 0.8), q(-W, -D, h1, Y, H), q(-W, D, h1, 0, H)], [-1, 0, 0], col);
    if (top) this.quad(m, [q(-W, -D, h1, 0, 0), q(W, -D, h1, X, 0), q(W, D, h1, X, Y), q(-W, D, h1, 0, Y)], [0, 0, 1], col); if (h0 > 0.3) this.quad(m, [q(-W, D, h0, 0, 0), q(W, D, h0, X, 0), q(W, -D, h0, X, Y), q(-W, -D, h0, 0, Y)], [0, 0, -1], col);
  }
  // round thing standing up or lying along the track: rings of [height or offset, radius]
  round(m, f, l, a, rings, col, n = 10, sq = 1) { for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.2832, t1 = ((i + 1) / n) * 6.2832, [h0, r0] = rings[r], [h1, r1] = rings[r + 1], c = (t, h, R) => [f, l + Math.cos(t) * R, h, t / 6.28, h, 1, a + Math.sin(t) * R * sq], tm = (t0 + t1) / 2; this.quad(m, [c(t0, h0, r0), c(t1, h0, r0), c(t1, h1, r1), c(t0, h1, r1)], [Math.cos(tm), Math.sin(tm), (r0 - r1) / (Math.abs(h1 - h0) + 0.02)], col); } }
  // two-faced sign facing along the track (across = true) or towards the platform
  board(m, f, l, a, h0, h1, len, across, thick = 0.05) {
    for (const d of [1, -1]) { const A = (d * len) / 2, c = (o, h, u, v) => (across ? [f, l + o, h, u, v, 1, a - (d * thick) / 2] : [f, l + (d * thick) / 2, h, u, v, 1, a + o]); this.quad(m, [c(-A, h0, 0, 0), c(A, h0, 1, 0), c(A, h1, 1, 1), c(-A, h1, 0, 1)], across ? [0, -d, 0] : [d, 0, 0]); }
  }
  /** The faces of four corners made of a material, for the tests: { p: 4 places, n, c }. */
  faces(m) { const q = this.b.get(m?.m ?? m), o = []; if (!q) return o; for (let e = 0; e < q.m; e += 6) { const k = q.i[e]; o.push({ p: [0, 1, 2, 3].map((j) => [...q.p.subarray((k + j) * 3, (k + j) * 3 + 3)]), n: [...q.a.subarray(k * 4, k * 4 + 3)].map((v) => v / 127), c: [...q.c.subarray(k * 4, k * 4 + 3)].map((v) => (v / 255) ** 2 * 4) }); } return o; }
  meshes(O) {
    const out = []; for (const [m, q] of this.b) { if (!q.m) continue; const e = new THREE.BufferGeometry(), n = q.n, set = (k, a, s, norm = false) => e.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, norm)), half = (k, a) => e.setAttribute(k, new THREE.BufferAttribute(halves(a.slice(0, n * 4)), 4)); set('position', q.p, 3); set('uv', q.u, 2); set('tint', q.c, 4, true); set('nt', q.a, 4, true); set('tc', q.t, 4); half('rows', q.r); half('fr', q.f);
      e.setIndex(new THREE.BufferAttribute(q.i.slice(0, q.m), 1)); const x = new THREE.Mesh(e, m); x.position.set(...O); e.computeBoundingSphere(); out.push(x); q.n = q.m = 0; if (q.cap < 70000) spare.set(m, q); } this.b = new Map(); return out;
  }
}
