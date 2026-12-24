// Wall, roof and ground surfaces made from the 18-layer tile arrays. Metres in, linear colour out; the caller gives the colours, the tiles only relief and wear.
export const GLSL_MAT = /* glsl */ `
precision highp sampler2DArray; uniform sampler2DArray uMatA, uMatN; uniform vec4 uMatK;
struct Surf { vec3 c; vec3 n; float r; float ao; };
uint m_uh(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float m_hsh(vec2 p, float k) { ivec2 i = ivec2(floor(p)); return float(m_uh(uint(i.x) * 73856093u ^ m_uh(uint(i.y) * 19349663u ^ uint(int(k)) * 83492791u)) >> 8) / 16777215.; }  // same on every GPU, unlike sin()
float m_vno(vec2 p, float k) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(m_hsh(i, k), m_hsh(i + vec2(1, 0), k), f.x), mix(m_hsh(i + vec2(0, 1), k), m_hsh(i + 1., k), f.x), f.y); }
void m_smp(vec2 uv, vec2 dx, vec2 dy, float layer, out vec4 a, out vec4 n) { a = textureGrad(uMatA, vec3(uv, layer), dx, dy); n = textureGrad(uMatN, vec3(uv, layer), dx, dy); a.rgb *= 2.; n.xy = n.xy * 2. - 1.; }
vec3 m_nrm(vec2 xy) { return normalize(vec3(xy, sqrt(max(.05, 1. - dot(xy, xy))))); }

// p = metres along the wall and up. c0 main, c1 second, c2 third brick colour, m = mortar, soot 0..1, top = wall height, seed = building.
Surf brickWall(vec2 p, float layer, vec3 c0, vec3 c1, vec3 c2, vec3 mortar, float bond, float soot, float top, float seed) {
  const vec2 T = vec2(1.6256); const float CW = .2032, CH = .0677333; vec2 q = vec2(p.x, -p.y); vec4 a, n; m_smp(q / T, dFdx(q) / T, dFdy(q) / T, layer, a, n); float px = length(fwidth(p));
  float row = floor(q.y / CH), r24 = mod(row, 24.), hd = bond * step(abs(mod(r24, 6.) - 3.), .5), per = mix(CW, CW * .5, hd), off = mix(mod(r24, 2.) * CW * .5, CW * .25, hd), bi = floor((q.x - off) / per); vec2 id = vec2(bi, row);
  float cl = m_vno(vec2((off + (bi + .5) * per) * 1.1, row * CH * 2.6), seed) - .5, t = m_hsh(id, seed + 1.) * .8 + .1 + cl * .55; vec3 mean = c0 * .5 + c1 * .35 + c2 * .15, b = t < .5 ? c0 : t < .85 ? c1 : c2;
  b *= 1. + (m_hsh(id, seed + 2.) - .5) * .32; if (m_hsh(id, seed + 3.) < mix(.05, .14, hd)) b *= vec3(.54, .60, .68); b = mix(b, mean, clamp(px / CH * 1.3 - .25, 0., 1.) * .75);
  vec3 c = a.rgb * mix(mortar, b, a.a);
  float big = m_vno(p * vec2(.22, .3), seed + 4.) * .55 + m_vno(p * vec2(.7, .8), seed + 5.) * .3 + m_vno(p * vec2(2.6, 2.1), seed + 6.) * .15, st = m_vno(p * vec2(3.2, .22), seed + 7.) * .6 + m_vno(p * vec2(11., .5), seed + 8.) * .4;
  float so = soot * smoothstep(.32, .85, big * .62 + .42 * smoothstep(top * .25, top, p.y) + st * .22); c = mix(c, vec3(.026, .022, .019), so * mix(.62, .80, a.a));  // joints stay a little lighter than the bricks
  c = mix(c, vec3(.44, .37, .31), smoothstep(.60, .78, big * .5 + st * .5) * (1. - so) * .2); c = mix(c, vec3(.045, .037, .03), smoothstep(.9, 0., p.y + big * .5) * .4);
  return Surf(c, m_nrm(n.xy), clamp(n.z + so * .05, .05, 1.), n.w); }

// ashlar or render: blocks bw x bh metres with joints of jw metres; jw = 0 gives plain stucco. rough scales the scan's roughness, relief its normals.
Surf stoneWall(vec2 p, float layer, vec3 col, vec3 joint, vec2 bk, float jw, float vary, float relief, float rough, float soot, float seed) {
  vec2 q = vec2(p.x, -p.y) / 2.; vec4 a, n; float px = length(fwidth(p)), row = floor(p.y / bk.y), o = mod(row, 2.) * .5, bi = floor(p.x / bk.x + o); vec2 f = vec2((p.x / bk.x + o - bi) * bk.x, p.y - row * bk.y), e2 = min(f, bk - f), id = vec2(bi, row);
  float fl = jw > 0. && m_hsh(id, seed + 3.) > .5 ? -1. : 1.; vec2 fv = vec2(fl, 1.), at = jw > 0. ? vec2(m_hsh(id, seed + 4.), m_hsh(id, seed + 9.)) : vec2(0); m_smp(q * fv + at, dFdx(q) * fv, dFdy(q) * fv, layer, a, n); n.x *= fl;  // every block takes its own spot of the scan, so no scar repeats
  float e = min(e2.x, e2.y) + (m_vno(p * 40., seed) - .5) * .0012, j = jw <= 0. ? 0. : (1. - smoothstep(jw * .4, jw * .9 + px * .7, e)) * clamp(jw / px, .15, 1.);
  vec3 c = col * (1. + (a.rgb - 1.) * relief) * (1. + (m_hsh(id, seed + 1.) - .5) * 2. * vary); float w = (m_hsh(id, seed + 2.) - .5) * .06; c *= vec3(1. + w, 1., 1. - w);
  float big = m_vno(p * vec2(.5, .6), seed + 5.) * .6 + m_vno(p * vec2(2.1, 1.7), seed + 6.) * .4, st = m_vno(p * vec2(5., .35), seed + 7.) * .6 + m_vno(p * vec2(17., .8), seed + 8.) * .4; c = mix(c, vec3(.034, .028, .024), soot * smoothstep(.45, .85, big * .55 + st * .45) * .7 + smoothstep(.7, 0., p.y) * .22); c = mix(c, joint * .8, j);
  vec2 nn = n.xy * relief; float s = (1. - smoothstep(0., jw * 1.6 + px * .5, e)) * step(1e-5, jw) * .4 * clamp(jw * 1.5 / px, 0., 1.); if (e2.x < e2.y) nn.x -= sign(bk.x * .5 - f.x) * s; else nn.y -= sign(bk.y * .5 - f.y) * s;
  return Surf(c, m_nrm(nn), clamp(n.z * rough, .08, 1.), n.w * (1. - .4 * j)); }

// five-foot flags. P = metres in the street's own frame. LB / LW = layers of the brushed and the worn finish. pig = dark pigmented concrete 0..1
Surf sidewalk(vec2 P, float LB, float LW, float pig, float gumK) {
  const float F = 1.524; vec2 g = P / F, id = floor(g), f = g - id; float px = length(fwidth(P)), age = m_hsh(vec2(floor(id.x / 5.), 0.), 1.) * .85 + m_hsh(id, 2.) * .15, W = step(.66, age);  // slabs are poured in runs, so age changes by run and only now and then by flag
  vec2 fl = vec2(m_hsh(id, 4.) > .5 ? -1. : 1., m_hsh(id, 5.) > .5 ? -1. : 1.), uv = f * fl + vec2(m_hsh(id, 6.), m_hsh(id, 7.)); vec4 a, n; m_smp(uv, dFdx(P) / F * fl, dFdy(P) / F * fl, mix(LB, LW, W), a, n); n.xy *= fl;  // gradients from P, not uv: uv jumps at every joint
  float e = (min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * F + (m_vno(P * 9., 0.) - .5) * .005 + (m_vno(P * 60., 0.) - .5) * .003) * 1000., bd = (1. - W) * (1. - smoothstep(48., 54., e)); n.xy *= 1. - .8 * bd;
  vec3 c = mix(vec3(.281, .264, .234), vec3(.216, .195, .165), W) * (1. - .42 * pig) * a.rgb; float w = (m_hsh(id, 9.) - .5) * .06; c *= (.92 + (m_hsh(id, 8.) - .5) * .26) * vec3(1. + w, 1., 1. - w) * (.93 - .20 * smoothstep(.35, .75, m_vno(P * .55, 11.) * .6 + m_vno(P * 1.9, 12.) * .4)) * (1. + .05 * bd);
  c = mix(c, vec3(.089, .069, .048), smoothstep(50., 46., e) * smoothstep(40., 50., e) * .16 * (1. - W)); vec3 dirt = vec3(.076, .061, .045); float j = (1. - smoothstep(1.5, 7.5 + px * 700., e)) * clamp(5. / (px * 1000.), .1, 1.) * (.55 + .45 * m_vno(P * 14., 17.)); c = mix(c, dirt, min(1., j * .8 + (1. - smoothstep(0., 55., e)) * .2 * m_vno(P * 5., 13.)));
  if (px < .012) { const float G = .42; vec2 gi = floor(P / G), gf = P / G - gi; for (float k = 0.; k < 2.; k++) { if (m_hsh(gi, 20. + k) > gumK * (.16 + .55 * smoothstep(.3, .8, m_vno(P * .18, 14.)))) continue; float r = .0075 + .013 * pow(m_hsh(gi, 22. + k), 1.5); vec2 d = gf - .15 - .7 * vec2(m_hsh(gi, 24. + k), m_hsh(gi, 26. + k)); float th = atan(d.y, d.x), m = length(d) * G / (r * (1. + .14 * sin(2. * th + 6. * m_hsh(gi, 28. + k)) + .08 * sin(3. * th + 5. * m_hsh(gi, 30. + k)))), gm = (1. - smoothstep(.8, 1.08 + px / r * .6, m)) * min(1., r / px * .9); c = mix(c, vec3(.061, .054, .048) * (.78 + .4 * m_hsh(gi, 32. + k)), gm * .8); n.xy *= 1. - .7 * gm; n.z *= 1. - .25 * gm; } }
  c *= 1. - .13 * smoothstep(.7, .82, m_vno(P * 1.3 + 40., 15.) * .8 + m_vno(P * 5., 16.) * .2); return Surf(c, m_nrm(n.xy), clamp(n.z, .05, 1.), n.w * (1. - .45 * j)); }
// one plain surface: steel, wood, bark, grass, felt
Surf plain(vec2 p, float layer, vec3 col, float relief, float rough) { vec2 q = vec2(p.x, -p.y); float T = layer == 13. || layer == 14. || layer == 15. || layer == 16. ? 1. : 2.; vec4 a, n; m_smp(q / T, dFdx(q) / T, dFdy(q) / T, layer, a, n); return Surf(col * (1. + (a.rgb - 1.) * relief), m_nrm(n.xy * relief), clamp(n.z * rough, .05, 1.), n.w); }
Surf roofing(vec2 p, float kind, vec3 col, float seed) { float gr = step(.5, kind) * step(kind, 1.5); Surf s = plain(p, mix(11., 12., gr), col, 1., 1.); s.c *= .82 + .3 * m_vno(p * .35, seed) + .1 * m_vno(p * 1.7, seed + 1.); return s; }
Surf siding(vec2 p, vec3 col, float soot, float seed) { const float H = .1016; float f = fract(p.y / H), id = floor(p.y / H), px = length(fwidth(p)), k = clamp(H * .5 / px, 0., 1.); Surf s = plain(p, 4., col, .4, 1.1); s.c *= 1. - .55 * smoothstep(.12, 0., f) * k; s.c *= .97 + .06 * m_hsh(vec2(id, floor(p.x / 3.66 + m_hsh(vec2(id, 1.), seed))), seed); s.c = mix(s.c, vec3(.05, .045, .04), soot * .3 * m_vno(p * vec2(2., .3), seed)); s.n = normalize(s.n + vec3(0., -.12 * k, 0.)); return s; }
Surf asphalt(vec2 P, float wear, float seed) { Surf s = plain(P, mix(9., 10., step(.5, wear)), mix(vec3(.045, .046, .048), vec3(.105, .104, .1), wear), 1., 1.); s.c *= .85 + .3 * m_vno(P * .4, seed); return s; }
`;
