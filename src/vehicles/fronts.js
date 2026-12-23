// The faces of the subway cars, measured on photographs (Wikipedia / Wikimedia Commons, looked at in December 2026; nothing copied).
// One description for all levels of detail: openings and fittings in metres (y = to the viewer's right, z = above the floor),
// and the paint scheme as a small shader function.
//   win   openings with glass [y0, y1, z0, z1, corner]          door [half width, z0, z1, corner] of the glass in the end door
//   lamps [y, z, radius, 'w' headlight | 'r' red | 'd' dark until it is the rear]   frame [half width, top] of the steel door surround
//   led   [z, half size] one-colour LED sign above the door      roll [y, z, half size] route bullet behind the window
//   flag [y, z, half width]   logo [y, z, radius] white MTA disc  step 'full' | 'mid' = shape of the bumper
const both = (l) => l.flatMap((a) => [a, [-a[1], -a[0], ...a.slice(2)]]), lamps = (l) => l.flatMap((a) => [a, [-a[0], ...a.slice(1)]]);
const B = { win: [[-1.30, -0.61, 0.88, 1.86, 0.09]], door: [0.235, 1.02, 1.87, 0.10], frame: [0.475, 2.06], led: [2.31, 0.165], lamps: lamps([[1.10, 0.52, 0.095, 'd'], [0.76, 0.42, 0.10, 'w']]), step: 'full', wiper: [-0.95, 2.0] };
const A = { win: both([[0.60, 1.20, 1.05, 2.00, 0.10]]), door: [0.225, 1.14, 1.94, 0.10], frame: [0.49, 2.15], led: [2.30, 0.125], lamps: lamps([[0.97, 0.69, 0.092, 'd'], [0.99, 0.42, 0.100, 'w']]), step: 'full', wiper: [-0.92, 2.1] };
const SILVER = { step: 'mid', door: [0.31, 0.94, 1.90, 0.07], win: both([[0.60, 1.30, 0.95, 1.95, 0.08]]), roll: [0.95, 1.43, 0.27], wiper: [-0.95, 2.05] };
export const FRONT = {
  R143: { face: 1, ...B, logo: [0.92, 1.72, 0.22], flag: [0.90, 1.24, 0.27] },
  R160: { face: 1, ...B, flag: [0.90, 1.84, 0.28], logo: [0.90, 1.36, 0.22] },
  R179: { face: 3, ...B, lamps: lamps([[1.11, 0.50, 0.095, 'd'], [0.75, 0.44, 0.10, 'w']]), flag: [0.90, 1.84, 0.29], logo: [0.90, 1.36, 0.23] },
  R142: { face: 2, ...A }, R142A: { face: 2, ...A }, R188: { face: 2, ...A },
  R211: { face: 6, door: [0.28, 0.90, 1.94, 0.09], win: both([[0.58, 1.22, 0.98, 2.13, 0.14]]), frame: null, dest: [2.29, 0.36, 0.105], roll: [0.93, 1.56, 0.30], lamps: [], step: 'full', wiper: [-0.92, 2.2] },
  R46: { face: 4, ...SILVER, lamps: lamps([[1.10, 0.44, 0.105, 'r'], [0.77, 0.44, 0.105, 'w']]) },
  R44: { face: 7, ...SILVER, roll: null, flag: [0.95, 1.52, 0.26], num: [0.80, 1.16, 0.13, 1], lamps: lamps([[1.10, 0.44, 0.105, 'r'], [0.77, 0.44, 0.105, 'w']]) },
  R62: { face: 0, step: 'full', door: [0.245, 1.12, 1.86, 0.06], win: both([[0.59, 1.15, 1.10, 1.90, 0.07]]), roll: [0.87, 1.49, 0.29], lamps: lamps([[0.70, 0.78, 0.075, 'r'], [0.71, 0.36, 0.090, 'w']]), gates: 1, wiper: [-0.88, 2.0] },
  R68: { face: 5, step: 'full', door: [0.27, 1.08, 1.90, 0.06], win: both([[0.62, 1.28, 0.98, 1.92, 0.07]]), roll: [0.96, 1.46, 0.31], lamps: lamps([[0.80, 0.74, 0.080, 'r'], [0.81, 0.46, 0.095, 'w']]), wiper: [-0.95, 2.0] },
};
FRONT.R62A = FRONT.R62; FRONT.R68A = FRONT.R68; FRONT.R211A = FRONT.R211T = FRONT.R211S = FRONT.R211;

// needs lin(), sdRR(), line() ; p = (y, height above floor), hw = half width of the car; returns colour, a = metal
export const FRONT_GLSL = /* glsl */`
float halfPlane(vec2 p, vec2 a, vec2 b) { vec2 d = normalize(b - a); return d.x * (p.y - a.y) - d.y * (p.x - a.x); } // positive on the left of a -> b
vec4 frontPaint(vec2 p, float hw, int face, vec3 silver, out float ro, out float groove) {
  float a = abs(p.x), aa = fwidth(p.y) + fwidth(p.x) + 1e-5; ro = 0.34; groove = 0.0;
  vec3 blk = vec3(0.0055), grey = lin(vec3(0.84, 0.85, 0.86)); // moulded front, painted silver
  #define IN(d) smoothstep(aa, -aa, d)
  if (face == 6) { // R211: blue, with a white edge that widens into the lower corners, slanted lamp bands
    vec3 c = lin(vec3(0.095, 0.245, 0.60)); ro = 0.20; vec2 q = vec2(a, p.y);
    float corner = -halfPlane(q, vec2(0.44, -0.04), vec2(hw - 0.07, 0.83)), edge = max(hw - 0.075 - a, -0.0), wh = max(IN(-corner), IN(edge - 0.0));
    c = mix(c, lin(vec3(0.90, 0.92, 0.94)), wh);
    vec2 u = normalize(vec2(-0.40, -0.50)), m = q - vec2(1.00, 0.42); vec2 l = vec2(dot(m, u), dot(m, vec2(-u.y, u.x))); float band = sdRR(l, vec2(0.36, 0.072), 0.03);
    c = mix(c, blk, IN(band));
    float gl = max(max(a - (hw - 0.17), 0.53 - a), max(max(0.86 - p.y, p.y - 2.24), max(halfPlane(q, vec2(hw - 0.17, 2.02), vec2(0.94, 2.32)) * -1.0, halfPlane(q, vec2(0.94, 0.80), vec2(hw - 0.17, 1.12)) * -1.0)));
    float k = IN(gl); c = mix(c, blk, k); ro = mix(ro, 0.07, max(k, IN(band)));
    groove = max(max(line(gl + 0.02, 0.006), line(a - 0.42, 0.006) * step(p.y, 2.06)), max(line(p.y - 2.06, 0.006) * step(a, 0.42), line(corner, 0.004)));
    return vec4(c, 0.0);
  }
  if (face == 1 || face == 3) { // R143, R160, R179: black shield around a steel door
    float fr = max(a - 0.475, p.y - 2.06), dr = max(a - 0.365, p.y - 1.965); vec2 q = p - vec2(0.0, 1.66);
    float d = p.y > 1.9 ? a - (hw + 1.0) : sdRR(q, vec2(hw - 0.115 - 0.05 * smoothstep(1.2, 0.35, p.y), 1.36), 0.34), k = IN(max(d, -fr)), s = IN(dr);
    vec3 c = mix(grey, blk, k); c = mix(c, silver, s); ro = mix(mix(0.32, 0.09, k), 0.36, s);
    float ledge = line(p.y - 0.115 - 0.04 * smoothstep(hw - 0.35, hw - 0.1, a), 0.010) * step(0.52, a) * step(a, hw - 0.10);
    c *= 1.0 - 0.45 * step(0.52, a) * step(a, hw - 0.10) * smoothstep(0.11, 0.06, p.y) * (1.0 - s);
    groove = max(max(line(max(d, -fr), 0.006), line(dr, 0.007)), max(ledge, line(fr, 0.005))); return vec4(c, max(s * 0.9, 0.25 * (1.0 - k) * (1.0 - s)));
  }
  if (face == 2) { // R142, R142A, R188: black above, red corners below
    float fr = max(a - 0.49, p.y - 2.15), dr = max(a - 0.365, p.y - 2.03), k = IN(max(0.985 - p.y, -fr)), s = IN(dr);
    float rd = max(max(p.y - 0.935, 0.17 - p.y), max(a - (hw - 0.035), 0.74 + 0.05 * (0.93 - p.y) - a));
    vec3 c = mix(grey, blk, k); c = mix(c, lin(vec3(0.56, 0.085, 0.13)), IN(rd)); c = mix(c, silver, s); ro = mix(mix(0.32, 0.10, max(k, IN(rd) * 0.6)), 0.36, s);
    groove = max(max(line(p.y - 0.985, 0.006) * step(0.49, a), line(dr, 0.007)), max(line(rd, 0.005), line(fr, 0.005))); return vec4(c, max(s * 0.9, 0.25 * (1.0 - k) * (1.0 - s) * (1.0 - IN(rd))));
  }
  if (face == 0 || face == 5) { // R62(A), R68(A): grey moulded front, the door set back in a dark steel recess
    float w = face == 0 ? 0.40 : 0.44, dr = max(a - w, p.y - 2.00), s = IN(dr), sh = smoothstep(w - 0.10, w, a) + smoothstep(1.86, 2.0, p.y);
    vec3 c = mix(face == 0 ? lin(vec3(0.69, 0.70, 0.71)) : lin(vec3(0.60, 0.61, 0.62)), silver * 0.62 * (1.0 - 0.45 * min(sh, 1.0)), s); ro = 0.40;
    groove = max(max(line(dr, 0.012), line(a - w + 0.09, 0.005) * s), line(p.y - 2.10, 0.004) * step(a, hw - 0.12)); return vec4(c, mix(0.30, 0.85, s));
  }
  // R46, R44: all silver, a big flush door
  float dr = max(a - 0.40, p.y - 2.00), s = IN(dr); vec3 c = face == 7 ? lin(vec3(0.76, 0.76, 0.73)) : mix(lin(vec3(0.80, 0.81, 0.82)), silver, 0.35); ro = 0.36;
  groove = max(line(dr, 0.007), max(line(p.y - 0.70, 0.004), line(p.y - 0.16, 0.004)) * step(0.40, a)); return vec4(c, face == 7 ? 0.25 : 0.55);
}
`;
