// The air between the eye and the city: one set of numbers for the walk, the near view and the map, so that hour, season and weather agree in all of them.
// The walk (walk/gfx/passes.js, JOIN) lays it over the finished picture by depth, in real light, before the film curve. The map has neither a depth picture nor a film curve: every one of its materials lays the same air over its own finished colour. Dark things take on more of it then than a plain mix would give them, that is what DEEP and GOLD stand for; and the colours in HOURS are those of the walk's sky as its film shows them (made by scripts/26_air.mjs from walk/gfx/atmo.js and film.js, so that the map need not load them; test/air.test.js holds the two together).
// No three.js in here.
const { min, max, cos, sin, sqrt, exp, hypot, floor, PI, abs } = Math, lerp = (a, b, k) => a + (b - a) * k, unit = (x) => max(0, min(1, x)), step = (a, b, x) => { const t = unit((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (n) => { const h = Math.imul(n ^ 0x5bd1e995, 2654435761) >>> 0; return ((h ^ (h >>> 13)) % 9973) / 9973; };

// ------------------------------------------------------------------ how thick it is
/** The air of the moment. clear: how many times farther one sees than on an average day (a wet July afternoon .55, a winter day after rain 1.7) | mist: 0..1, a thin layer over water, lawns and streets on calm mornings, thickest at sunrise and burnt off two hours later | dust: what shines gold against a low sun. */
export function airFor(t, alt, az, w, o = {}) {
  const day = floor((t - 9 * 3600000) / 86400000), summer = 0.5 + 0.5 * cos(((day - 196.5) / 365.25) * 2 * PI), r = dice(day), damp = w.damp === undefined ? min(1, 0.25 + 0.5 * summer + 0.35 * (r - 0.4)) : max(0, min(1.15, 0.12 + 0.034 * max(0, (w.temp ?? 10) - 2) * w.damp ** 0.6 + 0.6 * (w.damp - 0.6) + 0.45 * (w.haze || 0))), east = step(-0.1, 0.25, cos(az)), wet = (w.wet || 0) * (1 - (w.rain || 0)) * (1 - (w.white || 0)); // the day begins at four in the morning
  o.clear = (1.45 - 0.9 * damp) * (1 + 0.25 * step(0, 0.6, wet)) * (1 - 0.18 * step(20, 2, alt)); o.mist = east * step(-11, -1, alt) * step(13, 3, alt) * step(0.42, 0.75, dice(day * 7 + 3) + 0.25 * damp) * (1 - (w.rain || 0)) * (1 - (w.snow || 0)) * (1 - 0.6 * step(0.5, 0.95, w.cloud || 0)); o.dust = (0.65 + 0.9 * damp) * (1 - 0.6 * step(0, 0.6, wet)); return o;
}
const PLAIN = { clear: 1, mist: 0, dust: 1 };
/** What airFor() and the weather make of the haze. from: metres to where it begins | k: 1/m, one over its scale | dust: 1/m, how much of the low sun a metre of air passes on | high: how it changes with height: by how much, from, over how many metres | even: 0..1, how much of the sky's own colour the even light of thick clouds takes */
export function hazeOf(w, thin, golden, o = { high: [0, 0, 500] }) {
  const { clear, mist, dust } = thin || PLAIN, fog = w.fog || 0, wet = w.wet * (1 - w.rain) * (1 - w.white), up = max(w.rain, w.snow, fog); // thick weather sits higher up: it hides the tops of the towers first
  o.from = fog > 0.3 ? 24 : 60; o.k = 1 / max(140, (6200 - 4300 * w.rain - 4800 * w.snow - 6000 * fog) * clear * (1 - 0.8 * mist)); o.dust = (5e-5 + 2e-4 * golden) * dust + 2.2e-4 * wet + 1e-4 * w.cloud + 3e-4 * mist * golden; o.even = w.cloud < 0.5 ? 0 : min(1, (w.cloud - 0.5) / 0.42);
  o.high[0] = -0.6 + (2 + 2 * fog) * up - 0.38 * mist * (1 - up); o.high[1] = 110 * up * (1 - fog) + 45 * fog; o.high[2] = 500 - 250 * up - 180 * fog - 445 * mist * (1 - up) * (1 - fog); return o;
}

// ------------------------------------------------------------------ one text for all shaders
/** rise: metres of air up to a height, thinner or thicker layers counted as such; H: `high` of hazeOf(). thick: how much air stands on a way of t scales. Both also below as plain sums. */
export const GLSL_AIR = 'float rise(float z, vec3 H){ float u=clamp(z-H.y,0.,H.z); return z+H.x*(u*u*.5/H.z+max(z-H.y-H.z,0.)); } float thick(float t){ return t*sqrt(t)+t*.35; }';
export const rise = (z, H) => { const u = max(0, min(H[2], z - H[1])); return z + H[0] * ((u * u * 0.5) / H[2] + max(z - H[1] - H[2], 0)); };
export const thick = (t) => t * sqrt(t) + t * 0.35;

/** For the materials of the map. uAirK: start, 1/scale, the sun in the dust on such a scale: fully lit dust soon shines no brighter, so that a skyline before the low sun stays a skyline | uAirH: how thick it is between the eye and a point: at the height of the eye, per metre above it, both 0 where there is no air; the direction of the light in it, east and north | uAirC, uAirS: its colour beside that light and towards it, as on the screen.
 *  airTo: colour and share of the air before a point, v: from the eye to it. */
export const GLSL_FAR = `uniform vec4 uAirH; uniform vec3 uAirK, uAirC, uAirS; ${GLSL_AIR.slice(GLSL_AIR.indexOf('float thick'))}
vec4 airTo(vec3 v){ float d=length(v), t=max(d-uAirK.x,0.)*uAirK.y, s=max(dot(v.xy,uAirH.zw),0.)/d; s*=s*s; return vec4(mix(uAirC,uAirS,s),1.-exp(-(thick(t)+t*s*uAirK.z/(1.+6.*t))*(uAirH.x+uAirH.y*v.z))); }`;
export const AIR = { uAirK: { value: [1e5, 1e-5, 0] }, uAirH: { value: [0, 0, 1, 0] }, uAirC: { value: [0.7, 0.75, 0.8] }, uAirS: { value: [0.7, 0.75, 0.8] }, uAirU: { value: [0.6, 0.7, 0.8] }, uAirT: { value: [0.4, 0.55, 0.75, 2.5] }, uAirE: { value: [0, 0, 0] } }; // uAirU, uAirT: the sky above it, for city/horizon.js, and how soon the light in the air is left behind on the way up; uAirE: the eye, for whoever does not know it
/** Gives a finished shader of the map the air. v: the way from the eye to the point, as its shader knows it; thin: its colour is laid on multiplied by its own share already, like glass. On foot, where JOIN lays the air over everything, the same material goes without: every one that walk/view.js has fitted wears one of these three words. */
export function airy(frag, v, thin = false) {
  const end = '#include <colorspace_fragment>', at = frag.search(/void\s+main\s*\(/); if (at < 0 || !frag.includes(end)) throw new Error('air: a shader without an end');
  return `${frag.slice(0, at)}\n${FREE}\n${GLSL_FAR}\n#endif\n${frag.slice(at).replaceAll(end, `${end}\n${FREE}\n { vec4 air=airTo(${v}); gl_FragColor.rgb=mix(gl_FragColor.rgb,air.rgb${thin ? '*gl_FragColor.a' : ''},air.a); }\n#endif\n`)}`;
}
const FREE = '#if !defined(WALK) && !defined(OUT2_OFF) && !defined(FINE) && !defined(BAKE)'; // nor what is painted beforehand for later (vehicles/far.js)
/** The same for three's own materials, in their onBeforeCompile: bridges, viaducts, station stairs. */
export function airIn(s) {
  Object.assign(s.uniforms, AIR); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FREE}\nuniform vec3 uAirE; varying vec3 vAir;\n#endif`).replace('#include <project_vertex>', `#include <project_vertex>\n${FREE}\n { vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n vAir=(modelMatrix*q).xyz-uAirE; }\n#endif`);
  s.fragmentShader = airy(s.fragmentShader.replace('#include <common>', `#include <common>\n${FREE}\nvarying vec3 vAir;\n#endif`), 'vAir');
}

// ------------------------------------------------------------------ the map
export const DEEP = 2.4, GOLD = 9, TOP = 900; // see above; metres: over that the air of the map is empty, so that hardly any stands before a city seen from straight above
/** Height of the sun in degrees, then colours of 0..255: the haze beside the sun and towards it, the sky ten and thirty degrees over it, what the haze is under closed clouds, and once more beside the sun and towards it as a thin veil before something dark: the film shows dim gold deeper than bright gold. */
export const HOURS = [[-18, 59, 58, 63, 60, 58, 63, 39, 41, 52, 14, 22, 38, 93, 87, 80, 59, 68, 84, 60, 69, 85], [-12, 60, 59, 64, 82, 71, 68, 40, 42, 54, 15, 23, 40, 93, 87, 80, 60, 69, 90, 82, 78, 84], [-9, 65, 68, 71, 159, 119, 60, 48, 56, 69, 18, 34, 58, 96, 90, 83, 65, 83, 91, 159, 127, 93], [-7.5, 83, 81, 83, 224, 134, 51, 72, 78, 90, 38, 54, 81, 83, 81, 78, 83, 86, 90, 224, 106, 29], [-6, 128, 114, 116, 254, 162, 47, 122, 125, 136, 79, 100, 134, 81, 81, 83, 128, 115, 118, 254, 123, 24], [-4, 192, 170, 158, 255, 201, 128, 192, 186, 180, 152, 169, 190, 123, 122, 124, 192, 164, 155, 255, 174, 77], [-2.5, 218, 192, 177, 255, 212, 163, 219, 205, 192, 189, 194, 207, 161, 157, 159, 218, 183, 166, 255, 187, 117], [-1, 228, 198, 181, 254, 216, 182, 227, 210, 194, 200, 199, 209, 182, 174, 176, 228, 180, 159, 254, 182, 124], [1, 227, 195, 172, 255, 219, 180, 222, 203, 185, 189, 189, 200, 191, 179, 181, 227, 173, 146, 255, 188, 118], [3, 211, 178, 155, 250, 214, 172, 202, 184, 170, 157, 161, 180, 195, 181, 184, 211, 164, 140, 250, 188, 120], [5, 205, 179, 156, 245, 220, 188, 189, 182, 178, 144, 155, 178, 204, 193, 195, 205, 174, 154, 245, 194, 135], [8, 198, 182, 167, 241, 222, 198, 174, 181, 190, 131, 152, 183, 209, 202, 203, 198, 184, 171, 241, 207, 165], [14, 185, 192, 195, 233, 227, 215, 162, 186, 204, 108, 158, 206, 215, 216, 215, 185, 189, 187, 233, 222, 200], [26, 176, 184, 191, 225, 220, 211, 149, 176, 198, 101, 142, 189, 215, 216, 216, 176, 177, 181, 225, 217, 201], [40, 170, 177, 185, 206, 204, 199, 142, 168, 190, 102, 133, 172, 216, 216, 215, 170, 172, 175, 206, 205, 196], [72, 165, 171, 178, 171, 176, 181, 137, 160, 181, 104, 126, 157, 216, 216, 215, 165, 167, 169, 171, 173, 173]];
/** The glow over Midtown at night, and how much of it a place sees: as in walk/light.js. */
export const TOWN = [100, 95, 94], glowOf = (d) => 1.5 * step(600, 3500, d) * exp(-d / 16000);
const at = (alt) => { let i = 0; while (i < HOURS.length - 2 && alt > HOURS[i + 1][0]) i++; const a = HOURS[i], b = HOURS[i + 1], k = unit((alt - a[0]) / (b[0] - a[0])); return (c, j) => lerp(a[c * 3 + j + 1], b[c * 3 + j + 1], k) / 255; };
const H = { high: [0, 0, 500] }, L = {};
const low = (D) => min(1, 300 / D); // 1 where the near view takes over, less from higher up
/** The numbers of AIR for one picture of the map. eye: the camera, [x, y, height], D: metres from it to the middle of the picture, town: [metres east, metres north] from there to Midtown.
 *  Near the ground they are those of the walk. The higher one flies, the later the haze begins, as in a photograph from the air: what the picture is about stands clear before what is far. In thick weather the middle of the picture never drowns altogether. */
export function forMap({ t, alt, az, weather: w, eye, D, town = [0, 0], on = true }, u = AIR) {
  const golden = unit(1 - abs(alt - 3) / 11), thin = airFor(t, alt, az, w, L), h = hazeOf(w, thin, golden, H), K = u.uAirK.value, G = u.uAirH.value, z0 = max(0, eye[2]), up = (z) => rise(min(z, TOP), h.high), dense = (z) => (abs(z - z0) < 1 ? up(z0 + 1) - up(z0) : (up(z) - up(z0)) / (z - z0));
  K[0] = h.from + 0.75 * max(0, D - 300); K[1] = h.k; K[2] = alt > -2.2 && w.cloud < 0.97 ? (GOLD * h.dust * step(-2.2, 0, alt) * low(D)) / h.k / DEEP : 0;
  const a = dense(0), b = dense(250), flat = 1 - (z0 / max(D, z0, 1)) ** 2, most = ((0.12 + 0.6 * flat) * max(1, (420 / D) ** 5)) / DEEP, mid = thick(max(0, D - K[0]) * h.k) * a, dim = golden * low(D), deep = DEEP * (1 + 0.3 * dim); /* what is dim and golden the film lifts more */ G[1] = ((b - a) / 250) * deep; G[0] = a * deep + G[1] * z0;
  if (mid > most) { let x = max(0, D - K[0]) * h.k; const aim = most / a; for (let i = 0; i < 8; i++) x = max(1e-4, x - (thick(x) - aim) / (1.5 * sqrt(x) + 0.35)); const s = x / (max(0, D - K[0]) * h.k); K[1] *= s; K[2] /= s; /* the dust is not what the fog is made of: a metre of air keeps its share */ }
  const c = at(alt), night = step(-8, -11, alt), late = step(-11, -14, alt), d = hypot(...town), glow = (min(1.5, glowOf(d)) / 1.5) * late * (1 - h.even), e = h.even; if (late > 0 && d > 1) { G[2] = town[0] / d; G[3] = town[1] / d; } else { G[2] = cos(az); G[3] = sin(az); }
  if (!on) G[0] = G[1] = 0; u.uAirT.value[3] = lerp(2.5, 9, late);
  for (let j = 0; j < 3; j++) { u.uAirE.value[j] = eye[j]; const m = c(4, j), side = lerp(c(0, j), c(5, j), dim), sun = lerp(lerp(lerp(c(1, j), c(6, j), dim), side, night), TOWN[j] / 255, glow); u.uAirC.value[j] = lerp(side, m, e); u.uAirS.value[j] = lerp(sun, m, e); u.uAirU.value[j] = lerp(c(2, j), m, e); u.uAirT.value[j] = lerp(c(3, j), m, e); } return u;
}
