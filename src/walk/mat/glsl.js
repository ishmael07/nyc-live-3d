// Wall, roof and ground surfaces made from the 18-layer tile arrays. Metres in, linear colour out; the caller gives the colours, the tiles only relief and wear.
// Layers: 0 brick factory 1 brick dark 2 brick smooth 3 fine stone 4 smooth paint 5 granite 6 concrete 7 flag broomed 8 flag worn 9 asphalt 10 asphalt old 11 felt 12 gravel 13 steel 14 wood 15 bark plane 16 bark furrowed 17 grass.
export const GLSL_MAT = /* glsl */ `
precision highp sampler2DArray; uniform sampler2DArray uMatA, uMatN; uniform vec4 uMatK;
struct Surf { vec3 c; vec3 n; float r; float ao; };
uint m_uh(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
// same on every GPU, unlike sin()
float m_hsh(vec2 p, float k) { ivec2 i = ivec2(floor(p)); return float(m_uh(uint(i.x) * 73856093u ^ m_uh(uint(i.y) * 19349663u ^ uint(int(k)) * 83492791u)) >> 8) / 16777215.; }
vec4 m_hs4(vec2 p, float k) { ivec2 i = ivec2(floor(p)); uint h = m_uh(uint(i.x) * 73856093u ^ m_uh(uint(i.y) * 19349663u ^ uint(int(k)) * 83492791u)), g = m_uh(h ^ 0x9e3779b9u); return vec4(h & 65535u, h >> 16, g & 65535u, g >> 16) / 65535.; }
// soft noise 0..1. All four corners at once with a short hash: walls ask for it a dozen times per pixel
float m_vno(vec2 p, float k) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); ivec2 c = ivec2(i); uvec2 x = uvec2(c.x, c.x + 1) * 73856093u, y = uvec2(c.y, c.y + 1) * 19349663u; uvec4 h = (uvec4(x, x) + uvec4(y.xx, y.yy)) ^ (uint(int(k)) * 83492791u); h ^= h >> 15; h *= 0x7feb352du; h ^= h >> 14; h *= 0x846ca68bu;
  vec4 v = vec4(h >> 8) / 16777215.; vec2 w = mix(v.xz, v.yw, f.x); return mix(w.x, w.y, f.y); }
// fine breaking edges for rust, peeling paint and stains: three steps on turned grids, so that no spot shows square corners
float m_rag(vec2 p, float k) { return m_vno(mat2(.80, .60, -.60, .80) * p, k) * .5 + m_vno(mat2(.28, .96, -.96, .28) * p * 2.7, k + 1.) * .3 + m_vno(mat2(.96, -.28, .28, .96) * p * 7.1, k + 2.) * .2; }
float m_up(float layer) { return (layer > 3.5 && layer < 6.5) || layer > 9.5 ? uMatK.y : uMatK.x; }
// one look into the tiles. a.rgb = factor round 1, a.a = mask or height; n.xy = normal, z = roughness, w = occlusion. Neutral while the files are on their way.
void m_smp(vec2 uv, vec2 dx, vec2 dy, float layer, out vec4 a, out vec4 n) {
  a = vec4(1., 1., 1., .5); n = vec4(0., 0., .85, 1.); float k = m_up(layer); if (k <= 0.) return;
  dx *= .7; dy *= .7; /* many pictures make one: each may ask for a little more than it can show by itself, or every wall is as soft as a small picture */ vec4 a1 = textureGrad(uMatA, vec3(uv, layer), dx, dy), n1 = textureGrad(uMatN, vec3(uv, layer), dx, dy); a1.rgb *= 2.; n1.xy = n1.xy * 2. - 1.; a = mix(a, a1, k); n = mix(n, n1, k); }
vec3 m_nrm(vec2 xy) { return normalize(vec3(xy, sqrt(max(.05, 1. - dot(xy, xy))))); }
// wide surfaces without joints: two looks at different spots, changed over along ragged lines, so that no scar comes back every two metres
void m_free(vec2 uv, vec2 dx, vec2 dy, float layer, float seed, out vec4 a, out vec4 n) {
  float k = m_vno(uv * 1.1, seed + 71.) * 7., f = fract(k), i = floor(k); vec4 h = m_hs4(vec2(i, 3.), seed + 72.), g = m_hs4(vec2(i + 1., 3.), seed + 72.), b, m; m_smp(uv + h.xy, dx, dy, layer, a, n); if (f < .3) return;
  m_smp(uv + g.xy, dx, dy, layer, b, m); float t = smoothstep(.35, .65, (f - .3) / .7 + (b.a - a.a) * .25); a = mix(a, b, t); n = mix(n, m, t); }
// grain for a nose at the wall: the same tile once more and much finer, only where a pixel is smaller than the tile's own
void m_fine(vec2 uv, vec2 dx, vec2 dy, float layer, float s, float px, float k, inout vec3 c, inout vec4 n) {
  if (uMatK.z > .5 || px > .0024) return; float f = (1. - smoothstep(.0009, .0024, px)) * k; vec4 a, m; m_smp(uv * s + .37, dx * s, dy * s, layer, a, m); float g = a.g + (a.a - .5) * .15; c *= 1. + (g - 1.) * f * .55; n.xy += m.xy * f * .6; }

// the wall of single bricks behind brickWall and paintBrick; v = how much the bricks differ
Surf m_brick(vec2 p, float layer, vec3 c0, vec3 c1, vec3 c2, vec3 mortar, float bond, float soot, float top, float seed, float v, out float face) {
  const float T = 1.6256, CW = .2032, CH = .0677333; vec2 q = vec2(p.x, -p.y), dx = dFdx(q) / T, dy = dFdy(q) / T, fw = fwidth(p); float px = max(fw.y, min(fw.x, fw.y * 2.));
  float row = floor(q.y / CH), odd = mod(row, 2.), hd = 0., x0, w = CW; vec2 id;
  if (bond > 1.5) { float per = CW * 1.5, o = odd * per * .5, b = floor((q.x - o) / per); hd = step(CW, q.x - o - b * per); x0 = o + b * per + hd * CW; w = mix(CW, CW * .5, hd); id = vec2(b * 2. + hd, row); }
  else { hd = step(.5, bond) * step(abs(mod(row, 6.) - 3.), .5); w = mix(CW, CW * .5, hd); float o = mix(odd * CW * .5, CW * .25, hd), b = floor((q.x - o) / w); x0 = o + b * w; id = vec2(b, row); }
  // every brick of the wall takes the picture of another brick of the tile, some turned round: no two square metres are alike
  vec4 h = m_hs4(id, seed + 1.), h2 = m_hs4(id, seed + 2.); float s5 = floor(h2.y * 19.99), m5 = mod(s5, 5.), tr = mix(floor(s5 / 5.) * 6. + m5 + step(2.5, m5), 3. + 6. * floor(h2.y * 3.99), hd), tx = mix(mod(tr, 2.) * CW * .5 + (floor(h2.x * 7.99) + .5) * CW, CW * .25 + (floor(h2.x * 15.99) + .5) * CW * .5, hd), fl = h2.z > .5 ? -1. : 1.;
  vec2 l = q - vec2(x0 + w * .5, (row + .5) * CH), uv = (vec2(tx, (tr + .5) * CH) + vec2(l.x * fl, l.y)) / T, fv = vec2(fl, 1.); vec4 a, n; m_smp(uv, dx * fv, dy * fv, layer, a, n); n.x *= fl;
  float up = m_up(layer); if (up < 1.) { vec2 e = vec2(w, CH) * .5 - abs(l) - .0048; a.a = mix(smoothstep(-fw.y * .7 - .001, fw.y * .7 + .001, min(e.x, e.y)), a.a, up); }
  if (uMatK.z < .5 && px < .0032) { float k = (1. - smoothstep(.0016, .0032, px)) * up; vec2 g = vec2(textureGrad(uMatA, vec3(uv + vec2(1. / 1024., 0.), layer), dx * fv, dy * fv).a, textureGrad(uMatA, vec3(uv + vec2(0., 1. / 1024.), layer), dx * fv, dy * fv).a) - a.a; n.xy += vec2(-g.x * fl, g.y) * .5 * k; }  // crisp edges of the joints
  float nick = 0.; if (uMatK.z < .5 && px < .006) { vec2 e = vec2(w, CH) * .5 - abs(l) - .0048; float k = 1. - smoothstep(.003, .006, px), z = m_vno(p * vec2(41., 57.) + seed, seed + 21.), y = m_vno(p * vec2(137., 151.), seed + 22.); nick = k * smoothstep(.0, .0025 + px, (z - .57) * .030 + (y - .5) * .006 - min(e.x, e.y)) * a.a; a.a *= 1. - .55 * nick; n.xy += (z - .5) * .5 * nick; n.w *= 1. - .3 * nick; float pit = k * smoothstep(.81, .90, y) * a.a; n.w *= 1. - .25 * pit; a.rgb *= 1. - .20 * pit; } // corners and edges that have broken off in a hundred winters, small holes in the face
  vec3 grain = vec3(1.); m_fine(uv, dx, dy, 3., 2.9, px, .8, grain, n);  // grain of the stone layer: a brick layer would show small bricks inside the bricks
  float seen = 1. - clamp(max(fw.y / CH, fw.x / CW * .8) * 1.2 - .25, 0., 1.), cl = m_vno(vec2((x0 + w * .5) * 1.1, row * CH * 2.6), seed) - .5, t = h.x * .8 + .1 + cl * .55; vec3 mean = c0 * .5 + c1 * .35 + c2 * .15, b = t < .5 ? c0 : t < .85 ? c1 : c2;
  b *= 1. + (h.y - .5) * .30 * v; b *= vec3(1. + (h.w - .5) * .07 * v, 1., 1. - (h.w - .5) * .07 * v); if (h.z < mix(.045, .13, hd) * v) b *= vec3(.56, .60, .67); b = mix(mean, b, .2 + .8 * seen);
  float rp = smoothstep(.63, .66, m_vno(p * vec2(.31, .47), seed + 13.) * .8 + m_vno(p * vec2(2.3, 3.1), seed + 14.) * .2); b *= 1. + .22 * nick; vec3 mo = mortar * mix(vec3(.92 + .16 * h2.w), vec3(1. + .16 * v), rp), c = a.rgb * grain * mix(mo, b, a.a);  // some patches were pointed anew
  float big = m_vno(p * vec2(.22, .3), seed + 4.) * .55 + m_vno(p * vec2(.7, .8), seed + 5.) * .3 + m_vno(p * vec2(2.6, 2.1), seed + 6.) * .15, st = m_vno(p * vec2(3.2, .22), seed + 7.) * .6 + m_vno(p * vec2(8.3, .31), seed + 8.) * .4;
  float so = soot * smoothstep(.34, .84, big * .62 + .42 * smoothstep(top * .25, top, p.y) + st * .22 + (h2.w - .5) * .16 * seen); c = mix(c, vec3(.030, .027, .025), so * mix(.32, .48, a.a));  // soot sits brick by brick, joints stay a little lighter
  c = mix(c, vec3(.44, .38, .33), smoothstep(.56, .86, big * .72 + st * .28) * (1. - so) * .13 * (.5 + a.a)); c = mix(c, vec3(.05, .043, .036), smoothstep(.8, 0., p.y + big * .5) * .36);
  face = a.a; return Surf(c, m_nrm(n.xy), clamp(n.z + so * .10 + (st - .5) * .16 - .08 * smoothstep(.55, .8, big) * (1. - so), .05, 1.), n.w); } // soot is dull, what the rain washes is smoother
// p = metres along the wall and up. c0 main, c1 second, c2 third brick colour, mortar, bond 0 running, 1 common (every sixth course headers), 2 flemish; soot 0..1, top = wall height, seed = building.
Surf brickWall(vec2 p, float layer, vec3 c0, vec3 c1, vec3 c2, vec3 mortar, float bond, float soot, float top, float seed) { float f; return m_brick(p, layer, c0, c1, c2, mortar, bond, soot, top, seed, 1., f); }
// brick under paint: the relief stays, single bricks hardly differ, the paint fills the joints; on some buildings it comes off, first at the edges of the bricks
Surf paintBrick(vec2 p, float layer, vec3 col, vec3 under, float bond, float rough, float soot, float top, float seed) {
  float f; Surf s = m_brick(p, layer, vec3(1.), vec3(.97), vec3(1.03), vec3(.93), bond, soot * .7, top, seed, .12, f); s.c = col * mix(vec3(dot(s.c, vec3(.333))), s.c, .5); float px = length(fwidth(p)), w = m_vno(p * vec2(.7, .9), seed + 31.) * .58 + m_rag(p * vec2(15., 23.), seed + 32.) * .42 + f * (1. - f) * .18, hz = min(px * 5., .05), off = mix(.79, .95, m_hsh(vec2(seed, 5.), 34.)), k = smoothstep(off - hz, off + .02 + hz, w);
  s.c = mix(s.c, under * (.7 + .5 * f), k * .9); s.n = normalize(vec3(s.n.xy * .8, s.n.z)); s.r = mix(rough, .92, k); return s; }

// ashlar or render: blocks bk metres with joints of jw metres; jw = 0 gives plain stucco. rough scales the scan's roughness, relief its normals.
Surf stoneWall(vec2 p, float layer, vec3 col, vec3 joint, vec2 bk, float jw, float vary, float relief, float rough, float soot, float seed) {
  float T = 2.; vec2 q = vec2(p.x, -p.y) / T, dx = dFdx(q), dy = dFdy(q), fw = fwidth(p), e2 = vec2(9.), id = vec2(0.), f = vec2(9.), lean = vec2(0.); vec4 a, n; float px = max(fw.y, min(fw.x, fw.y * 2.)), j = 0., e = 9.;
  if (jw > 0.) { float row = floor(p.y / bk.y), o = mod(row, 2.) * .5, bi = floor(p.x / bk.x + o); f = vec2((p.x / bk.x + o - bi) * bk.x, p.y - row * bk.y); e2 = min(f, bk - f); id = vec2(bi, row);
    vec4 h = m_hs4(id, seed + 3.); lean = h.wy - .5; vec2 fv = vec2(h.x > .5 ? -1. : 1., 1.); m_smp(q * fv + h.yz, dx * fv, dy * fv, layer, a, n); n.x *= fv.x;  // every block takes its own spot of the scan
    vec2 w2 = vec2(m_vno(p * vec2(31., 47.), seed), m_vno(p * vec2(47., 31.), seed + 1.)) - .5, je = 1. - smoothstep(vec2(jw * .42), vec2(jw * .7) + fw * 1.4, e2 + w2 * (px < .008 ? .0012 + .022 * smoothstep(.60, .85, m_vno(p * vec2(6.1, 7.7), seed + 9.)) : .0012)); j = max(je.x * clamp(jw / fw.x, .08, 1.), je.y * clamp(jw / fw.y, .08, 1.)); }
  else m_free(q, dx, dy, layer, seed, a, n);
  vec3 g = vec3(1.); m_fine(q, dx, dy, layer, 4.3, px, .9, g, n); g *= a.rgb;
  vec3 c = col * (1. + (g - 1.) * relief) * (1. + (m_hsh(id, seed + 1.) - .5) * 2. * vary); float w = (m_hsh(id, seed + 2.) - .5) * vary * .4; c *= vec3(1. + w, 1., 1. - w);
  float big = m_vno(p * vec2(.5, .6), seed + 5.) * .6 + m_vno(p * vec2(2.1, 1.7), seed + 6.) * .4, st = m_vno(p * vec2(4.3, .16), seed + 7.) * .62 + m_vno(p * vec2(13., .3), seed + 8.) * .38;
  float so = soot * smoothstep(.42, .92, big * .55 + st * .45); c *= .95 + .10 * big; c = mix(c, vec3(.040, .036, .032), so * .55 + smoothstep(.6, 0., p.y) * .16); c = mix(c, joint * .7, j);
  vec2 nn = n.xy * relief, b = (1. - smoothstep(vec2(0.), vec2(jw * 1.4) + fw * .5, e2)) * step(1e-5, jw) * .45 * clamp(vec2(jw * 1.5) / fw, 0., 1.); nn -= sign(bk * .5 - f) * b * (1. - j);  // the arris of each block
  // no wall is flat: it bulges a finger's breadth over half a metre, and no two blocks were set quite alike. Only a low sun along the wall shows it, but then from far away
  if (uMatK.z < .5 && px < .14) nn += (mat2(.80, .60, -.60, .80) * (vec2(m_vno(p * vec2(2.3, 1.8), seed + 11.), m_vno(p * vec2(6.1, 5.3), seed + 12.)) - .5) * .05 + lean * .026) * (1. - smoothstep(.06, .14, px));
  return Surf(c, m_nrm(nn), clamp(n.z * rough + (st - .5) * .18 + so * .10 - .10 * smoothstep(.60, .85, big) * (1. - so), .08, 1.), n.w * (1. - .5 * j)); }

// one plain surface: 13 painted steel or iron (rust comes through here and there), 14 wood, grain upright, 15 and 16 bark, 17 grass, 4 smooth paint
Surf plain(vec2 p, float layer, vec3 col, float relief, float rough) {
  vec2 q = vec2(p.x, -p.y), fw = fwidth(p); bool iron = layer > 12.5 && layer < 13.5; q /= layer > 12.5 && layer < 16.5 ? 1. : 2.; vec2 dx = dFdx(q), dy = dFdy(q); float px = max(fw.x, fw.y); vec4 a, n; if (iron || layer > 16.5 || layer < 5.) m_free(q, dx, dy, layer, 5., a, n); else m_smp(q, dx, dy, layer, a, n);
  vec3 g = a.rgb; m_fine(q, dx, dy, layer, 3.1, px, iron ? .4 : relief, g, n); vec3 c = col * (1. + (g - 1.) * relief); float r = n.z * rough;
  if (iron) { float d = m_vno(p * vec2(1.7, 1.1), 3.), e = m_rag(p * vec2(13., 9.), 4.), w = d * .5 + e * .5 - .16 * (1. - smoothstep(.42, .72, m_vno(p * .17, 8.))), hz = min(px * 6., .05), k = smoothstep(.775 - hz, .795 + hz, w); c *= .95 + .10 * d; c = mix(c, c * vec3(1.02, .84, .70), smoothstep(.65, .79, w) * .35); c = mix(c, vec3(.13, .055, .026) * (.6 + .8 * e), k * .9); r = mix(rough * (.72 + .4 * n.z) + (d - .5) * .20, .92, k); n.xy *= 1.4; }
  else if (layer < 5.) r += (m_vno(p * vec2(2.1, 1.3), 6.) - .5) * .22; // paint, rubbed here and chalky there
  return Surf(c, m_nrm(n.xy * relief), clamp(r, .05, 1.), n.w); }

// clapboard or vinyl siding: boards of four inches, each hanging over the next
Surf siding(vec2 p, vec3 col, float soot, float seed) {
  const float H = .1016; float y = p.y / H, id = floor(y), f = y - id, fy = fwidth(y), k = clamp(1.3 - fy * 1.6, 0., 1.); vec2 L = vec2(p.x / 3.66 + m_hsh(vec2(id, 1.), seed), 0.); float bi = floor(L.x), e = abs(fract(L.x + .5) - .5) * 3.66; vec4 h = m_hs4(vec2(bi, id), seed + 2.), a, n; float px = length(fwidth(p));
  vec2 q = vec2(p.y, p.x) + h.xy, dx = dFdx(p.yx), dy = dFdy(p.yx); m_smp(q, dx, dy, 14., a, n); n.xy = n.yx; vec3 g = a.rgb; vec3 c = col * (1. + (g.g - 1.) * .16) * (.965 + .07 * h.z);
  float sh = smoothstep(.86 - fy, 1., f) + (1. - smoothstep(.035, .035 + fy + .02, f)) * .75; c *= 1. - .52 * min(1., sh) * k; float bt = (1. - smoothstep(.0012, .0025 + fwidth(p.x), e)) * clamp(.004 / fwidth(p.x), .0, 1.); c *= 1. - .5 * bt;
  float d = m_vno(p * vec2(2.4, .35), seed + 5.) * .55 + m_vno(p * vec2(.6, .8), seed + 6.) * .45; c = mix(c, vec3(.075, .070, .058), soot * smoothstep(.35, .95, d + .25 * smoothstep(.7, 0., p.y)) * (.35 + .25 * f)); return Surf(c, m_nrm(vec2(n.x * .15, n.y * .15 + .10 * k - .45 * k * (1. - smoothstep(.02, .06 + fy, f)))), .52 + .2 * d + .2 * soot * d, 1. - .35 * min(1., sh) * k); }

// asphalt shingles, slates and clay tiles: rows of w x h metres, each piece its own tone, lower edges raised
Surf m_rows(vec2 p, float layer, vec3 col, vec2 bk, float vary, float gap, float lift, float round_, float seed) {
  float row = floor(p.y / bk.y), fy = p.y / bk.y - row, x = p.x / bk.x + mod(row, 2.) * .5, bi = floor(x), fx = x - bi; vec4 h = m_hs4(vec2(bi, row), seed), a, n; vec2 q = vec2(p.x, -p.y) / 2., fw = fwidth(p); m_smp(q + h.xy, dFdx(q), dFdy(q), layer, a, n); float k = clamp(1.4 - fw.y / bk.y * 1.5, 0., 1.), e = min(fx, 1. - fx) * bk.x;
  vec3 c = col * a.rgb * (1. + (h.z - .5) * 2. * vary * (.3 + .7 * k)); c *= vec3(1. + (h.w - .5) * vary * .5, 1., 1. - (h.w - .5) * vary * .5); float s = smoothstep(.80 - fw.y / bk.y, 1., fy) * .55 + (1. - smoothstep(gap * .5, gap + fw.x, e)) * clamp(gap * 2. / fw.x, 0., 1.) * .55; c *= 1. - min(s, .75) * k - .15 * (1. - k); c *= .90 + .20 * m_vno(p * .6, seed + 3.);
  float cx = (fx - .5) * 2.; c *= 1. - round_ * .45 * k * pow(abs(cx), 3.); return Surf(c, m_nrm(n.xy + vec2(round_ * cx * .6, lift - .5 * (1. - smoothstep(0., .08, fy))) * k), n.z, n.w * (1. - .4 * min(s, 1.) * k)); }
// kind: 0 felt 1 gravel 2 silver coat 3 white membrane 4 shingle 5 clay tile 6 copper 7 slate 8 green. p = metres on the roof, y up the slope
Surf roofing(vec2 p, float kind, vec3 col, float seed) {
  if (kind > 3.5 && kind < 4.5) return m_rows(p, 11., col, vec2(.305, .143), .16, .005, .06, 0., seed);
  if (kind > 4.5 && kind < 5.5) return m_rows(p, 3., col, vec2(.23, .33), .14, .012, .10, 1., seed);
  if (kind > 6.5 && kind < 7.5) return m_rows(p, 3., col, vec2(.254, .20), .20, .004, .05, 0., seed);
  float px = length(fwidth(p)), big = m_vno(p * .33, seed) * .6 + m_vno(p * 1.3, seed + 1.) * .4; vec4 a, n; vec2 q = vec2(p.x, -p.y) / 2.; Surf s;
  if (kind > 5.5 && kind < 6.5) { s = plain(p, 4., col, .6, .8); float x = p.x / .5, e = abs(fract(x) - .5) * .5, k = clamp(.03 / fwidth(p.x), 0., 1.), r = 1. - smoothstep(.010, .016 + px, e); s.c *= (1. - .45 * k * smoothstep(.05, .012, e) * (1. - r)) * (1. + .12 * r) * (.75 + .5 * m_vno(p * vec2(4., .4), seed + 2.)); s.n = normalize(s.n + vec3((fract(x) < .5 ? 1. : -1.) * r * k * .8, 0., 0.)); return s; }
  float L = kind > .5 && kind < 1.5 ? 12. : kind > 7.5 ? 17. : 11.; m_free(q, dFdx(q), dFdy(q), L, seed, a, n); vec3 g = a.rgb; m_fine(q, dFdx(q), dFdy(q), L, 3.3, px, .7, g, n);
  if (L > 11.5) { vec3 c = col * g * (.72 + .5 * big); if (L < 13.) c = mix(c, vec3(.035), smoothstep(.62, .9, m_vno(p * .8, seed + 4.) * .6 + m_vno(p * 5., seed + 5.) * .2 + (1. - a.a) * .3) * .55); return Surf(c, m_nrm(n.xy), n.z, n.w); }
  // felt and membranes come in rolls: seams along x, end laps, patches, and ponds that dried up
  float W = kind > 2.5 ? 1.83 : .95, wob = (m_vno(p * vec2(2.5, 9.), seed + 6.) - .5) * .012, y = (p.y + wob) / W, row = floor(y), ed = min(fract(y), 1. - fract(y)) * W, x = (p.x + wob) / 9.8 + m_hsh(vec2(row, 7.), seed), ex = min(fract(x), 1. - fract(x)) * 9.8, sm = kind > 2.5 ? .010 : .020, seam = (1. - smoothstep(sm * .5, sm + px, min(ed, ex))) * clamp(sm * 2. / px, .15, 1.); float tone = .92 + .16 * m_hsh(vec2(row, floor(x)), seed + 8.);
  float pond = m_vno(p * .19, seed + 9.) * .62 + m_vno(p * .9, seed + 10.) * .24 + m_vno(p * 4.1, seed + 15.) * .14, ring = smoothstep(.58, .63, pond) * smoothstep(.72, .64, pond), pt = step(m_hsh(floor(p / 3.1), seed + 11.), .16) * step(max(abs(fract(p.x / 3.1) - .5), abs(fract(p.y / 3.1) - .5)), .12 + .14 * m_hsh(floor(p / 3.1), seed + 12.));
  vec3 c = col * (1. + (g - 1.) * (kind > 2.5 ? .25 : kind > 1.5 ? .5 : 1.)) * tone * (.82 + .36 * big); float r = n.z;
  if (kind > 1.5) { c = mix(c, vec3(.075, .068, .058), smoothstep(.45, .85, pond) * .30 + ring * .10); c = mix(c, col * .6, seam * .42); c *= mix(1., .86, pt); r = kind > 2.5 ? .6 : .52 + .3 * big; }
  else { c = mix(c, vec3(.018, .017, .016), seam * .65); r = mix(r, .45, seam * .6); c = mix(c, vec3(.022), pt * .55); c = mix(c, c * 1.25 + .006, ring * .35); }
  return Surf(c, m_nrm(n.xy * (kind > 2.5 ? .2 : kind > 1.5 ? .5 : 1.) + vec2(0., .10) * seam), clamp(r, .1, 1.), n.w); }

// a jagged line: distance in metres to the nearest crack of a wandering net with cells of s metres
float m_crack(vec2 P, float s, float seed) { vec2 w = vec2(m_vno(P * 2.3, seed), m_vno(P * 2.3, seed + 1.)) - .5; P += w * .34 + (vec2(m_vno(P * 11., seed + 2.), m_vno(P * 11., seed + 3.)) - .5) * .035 + (vec2(m_vno(P * 43., seed + 4.), m_vno(P * 43., seed + 5.)) - .5) * .018; vec2 g = P / s, i = floor(g), f = g - i, b = vec2(9.), r = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec4 h = m_hs4(i + o, seed + 6.); vec2 d = o + .15 + .7 * h.xy - f; float l = dot(d, d); if (l < b.x) { b = vec2(l, b.x); r = d; } else if (l < b.y) b.y = l; } return (sqrt(b.y) - sqrt(b.x)) * s * .5; }

// five-foot flags. P = metres in the street's own frame. LB / LW = layers of the brushed and the worn finish. pig = dark pigmented concrete 0..1, gumK = how many feet pass here
Surf sidewalk(vec2 P, float LB, float LW, float pig, float gumK) {
  const float F = 1.524; vec2 g = P / F, id = floor(g), f = g - id; float px = length(fwidth(P)), run = m_hsh(vec2(floor(id.x / 5.), floor(id.y / 6. + m_hsh(vec2(floor(id.x / 5.), 9.), 1.))), 1.), W = step(.66, run * .85 + m_hsh(id, 2.) * .15), seen = 1. - smoothstep(.35, 1.4, px);  // slabs are poured in runs, so age changes by run and only now and then by flag
  vec4 h = m_hs4(id, 4.), h2 = m_hs4(id, 5.); vec2 fl = vec2(h.x > .5 ? -1. : 1., h.y > .5 ? -1. : 1.), uv = f * fl + h.zw, dx = dFdx(P) / F * fl, dy = dFdy(P) / F * fl; vec4 a, n; float L = mix(LB, LW, W); m_smp(uv, dx, dy, L, a, n); vec3 gr = vec3(1.); m_fine(uv, dx, dy, L, 3.9, px, .8, gr, n); n.xy *= vec2(fl.x, -fl.y);  // gradients from P, not uv: uv jumps at every joint. The picture's up is south here
  float e = (min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * F + (m_vno(P * 9., 0.) - .5) * .005 + (m_vno(P * 60., 0.) - .5) * .003) * 1000., bd = (1. - W) * (1. - smoothstep(48., 54., e)); n.xy *= 1. - .8 * bd;
  a.rgb = mix(vec3(dot(a.rgb, vec3(.333))), a.rgb, .55); float neu = step(.93, m_hsh(id, 7.)), w = (h2.x - .5) * .022, big = m_vno(P * .55, 11.) * .5 + m_vno(P * 1.9, 12.) * .3 + m_vno(P * 6.7, 18.) * .2;
  vec3 c = mix(mix(vec3(.352, .342, .321), vec3(.296, .285, .264), W), vec3(.430, .420, .398), neu) * (1. - .42 * pig) * a.rgb * gr; c *= mix(1., .87 + .26 * h2.y, seen) * mix(1., .92 + .16 * run, .7) * vec3(1. + w, 1., 1. - w) * (1.01 - .17 * smoothstep(.35, .80, big) * (1. - .6 * neu)) * (1. + .06 * bd);  // one flag against the next: up to an eighth lighter or darker, some poured last year
  vec3 dirt = vec3(.078, .069, .057); c = mix(c, dirt, smoothstep(50., 46., e) * smoothstep(40., 50., e) * .16 * (1. - W));
  float wide = 1. / (px * 1000. + 8.), j = (1. - smoothstep(3.5, 8. + px * 800., e)) * min(1., 15. * wide), rim = (1. - smoothstep(0., 75. + px * 600., e)) * (.10 + .26 * m_vno(P * 5., 13.)) * min(1., 90. * wide); c = mix(c, dirt, rim * (1. - .5 * neu)); c = mix(c, vec3(.060, .053, .045), j * (.70 + .22 * m_vno(P * 14., 17.)));  // joints of half an inch; far off they are the thin line that is left of them
  if (px < .03 && uMatK.z < .5) { if (h2.z < .08 + .10 * W) { float d = m_crack(P, 1.9, 40.), k = (1. - smoothstep(.0008, .0026 + px, d)) * clamp(.004 / px, .0, 1.); c = mix(c, dirt * .55, k * .9); n.w *= 1. - .5 * k; }  // one flag in seven is broken
    { const float G = .40; vec2 gi = floor(P / G), gf = P / G - gi; float crowd = gumK * (.10 + .62 * smoothstep(.35, .75, m_vno(P * .27, 14.))), sm = min(1., .010 / px); for (float k = 0.; k < 2.; k++) { vec4 u = m_hs4(gi, 20. + k); if (u.x > crowd) continue; vec4 v = m_hs4(gi, 24. + k); float r = .0085 + .014 * u.y * u.y; vec2 d = gf - .15 - .7 * u.zw; float th = atan(d.y, d.x), m = length(d) * G / (r * (1. + .14 * sin(2. * th + 6. * v.x) + .08 * sin(3. * th + 5. * v.y))), gm = (1. - smoothstep(.8, 1.08 + px / r * .6, m)) * sm; c = mix(c, mix(vec3(.058, .053, .048), c * 1.25, step(.93, v.w)) * (.78 + .5 * v.z), gm * .82); n.xy *= 1. - .7 * gm; n.z *= 1. - .25 * gm; } } }  // trodden gum, black with the years
  c *= 1. - .13 * smoothstep(.62, .80, m_vno(P * 1.3 + 40., 15.) * .58 + m_vno(P * 5., 16.) * .26 + m_vno(P * 23., 19.) * .16); return Surf(c, m_nrm(n.xy), clamp(n.z, .05, 1.), n.w * (1. - .45 * j)); }

// roadway. wear 0 fresh and black, 1 grey with bare stones, cracks and strips of sealing tar
Surf asphalt(vec2 P, float wear, float seed) {
  vec2 q = P / 2., dx = dFdx(q), dy = dFdy(q); float px = length(fwidth(P)), big = m_vno(P * .27, seed) * .55 + m_vno(P * 1.1, seed + 1.) * .3 + m_vno(P * 4.3, seed + 2.) * .15, w = clamp(wear + (big - .5) * .32, 0., 1.); vec4 a, n, b, m; m_free(q, dx, dy, 9., seed, a, n);
  if (w > .02) { m_free(q + .31, dx, dy, 10., seed + 20., b, m); float t = smoothstep(.25, .75, w + (b.a - a.a) * .3); a = mix(a, b, t); n = mix(n, m, t); } vec3 g = a.rgb; m_fine(q, dx, dy, 9., 3.3, px, .6, g, n); n.y = -n.y; g = mix(vec3(dot(g, vec3(.333))), g, .35);
  vec3 c = mix(vec3(.044, .044, .046), vec3(.102, .102, .101), smoothstep(0., 1., w)) * max(vec3(.25), 1. + (g - 1.) * mix(1.1, 1.7, w)) * (.89 + .22 * big); float r = n.z;
  if (wear > .25 && px < .06) { float d = m_crack(P, 3.1, seed + 30.), k = (1. - smoothstep(.001, .004 + px, d)) * clamp(.006 / px, 0., 1.) * smoothstep(.45, .6, m_vno(P * .21, seed + 41.) + wear * .25), tar = smoothstep(.68, .74, m_vno(P * .09, seed + 42.)) * step(.4, wear); c = mix(c, vec3(.022), k * .8); float ts = (1. - smoothstep(.013, .018 + px, d + (m_vno(P * 5., seed + 43.) - .5) * .014)) * tar * min(1., .04 / px); c = mix(c, vec3(.024, .024, .025), ts * .88); r = mix(r, .80, ts); n.xy *= 1. - .8 * ts; }
  c = mix(c, vec3(.022), smoothstep(.70, .90, m_vno(P * 1.7, seed + 50.) * .55 + m_vno(P * 7., seed + 51.) * .25 + m_vno(P * 29., seed + 52.) * .20) * .5); return Surf(c, m_nrm(n.xy), clamp(r, .05, 1.), n.w); }
`;
