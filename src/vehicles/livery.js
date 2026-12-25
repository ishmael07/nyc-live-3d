// The paint of the buses, the same function for every distance (near and far: material.js, close-up: hero-material.js):
//   before 2016 white with a blue stripe; since 2016 blue with a wave of light blue and yellow that rises to a yellow back; hybrids and electric buses navy with stripes and bands of light blue and gold;
//   the wrap of Select Bus Service below the windows. The navy one is measured on a photograph of Nova LFS HEV 9748 (2021): every curve below is a fit to what one sees there, in metres behind the bumper.
/** uWave = 1 for the navy one, 1 for a coach, half the width of the body, height of the lower edge of its windows. */
export const waveOf = (m, s) => [m.shape !== 'orion' && (m.roof === 'battery' || m.roof === 'electric') ? 1 : 0, s.floor ? 1 : 0, s.w / 2, s.sill];

export const LIVERY_GLSL = /* glsl */`
uniform vec4 uWave;
float cover(float v, float f) { return clamp(v / max(f, 1e-4) + 0.5, 0.0, 1.0); } // v = how far inside of an edge, f = what a pixel spans
float stripes(float m, float share) { float f = fwidth(m), q = abs(m - floor(m + 0.5)); return mix(cover(share * 0.5 - q, f), share, smoothstep(0.45, 1.1, f)); } // around every whole number
vec3 navyPaint(vec3 p, float x, vec3 n) {
  vec3 c = lin(vec3(0.055, 0.115, 0.345)), light = lin(vec3(0.015, 0.355, 0.735)), gold = lin(vec3(0.835, 0.675, 0.315)), pale = lin(vec3(0.90, 0.855, 0.72));
  if (n.x > 0.6) return c;
  float d = uLen * 0.5 - x, more = uLen - 12.2, z = p.z, back = step(n.x, -0.6), in_ = back * max(uWave.z - abs(p.y), 0.0); // round the corner the stripes go on over the rear
  float q = d < 3.4 ? d : d < 8.6 + more ? 3.4 + (d - 3.4) * 5.2 / (5.2 + more) : d - more; q = mix(q, 12.1 + in_, back);
  if (z > 1.2 && z < 2.3 && q < 1.5) return c; // the pillar beside the windshield
  if (z > 1.65 && q < 5.0) { // over the windows: a flat arch of gold on light blue
    float a = q - 1.85, b = q - 1.95, a2 = a * a, b2 = b * b, top = 2.515 - (a < 0.0 ? 0.052 * a2 + 0.0125 * a2 * a2 * a2 * a2 : 0.096 * a2), rim = 2.597 - (b < 0.0 ? 0.085 * b2 + 0.0068 * b2 * b2 * b2 * b2 : 0.0446 * b2); // steep where it comes down to the pillar
    c = mix(c, gold, cover(rim - z, fwidth(rim - z))); return mix(c, light, cover(top - z, fwidth(top - z)));
  }
  if (q < 8.95) {
    float m = (z - 0.2799 + 0.212 * q - 0.0346 * q * q) / (0.1053 - 0.0108 * q + 0.001 * q * q) - 0.517, share = min(0.62 - 0.05 * q, mix(0.52, 0.0, smoothstep(2.2, 5.0, q))) * smoothstep(0.30, -0.25, z - 1.35 + 0.36 * max(q - 2.6, 0.0)); // a fan of light blue, wide in front, hair lines behind the wheel
    c = mix(c, light, stripes(m, max(share, 0.0)) * step(0.02, share));
    float a = max(8.6 - q, 0.0), g0 = 0.41 + 0.0898 * pow(a, 1.92), g1 = 0.78 + 0.1372 * pow(abs(q - 7.95), 1.83), l0 = 0.29 + 0.0457 * pow(max(8.5 - q, 0.0), 2.277), l1 = 0.33 + 0.1062 * pow(a, 1.712), on = step(4.2, q);
    float l = min(z - l0, l1 - z), g = min(z - g0, g1 - z); c = mix(c, light, on * cover(l, fwidth(z - l0))); return mix(c, gold, on * cover(g, fwidth(z - g0))); // two bands that swing down to the rear wheel
  }
  float t = q - 10.0, m = (z - 0.43 - 0.221 * t - 0.054 * t * t) / (0.17 + 0.028 * t + 0.0105 * t * t), s = clamp(0.33 - 0.045 * m + 0.035 * (t - 0.25), 0.07, 0.42) * step(m, 9.4) * step(9.2, q) * (1.0 - smoothstep(0.55, 0.85, in_)); // behind it gold ones that rise to the rear
  return mix(c, mix(gold, pale, smoothstep(1.0, 4.5, m)), stripes(m, s) * step(0.01, s));
}
bool bare(float no) { return uWave.x > 0.5 && fract(no * 0.3183099) > 0.25; } // navy ones without a poster on the flank
vec3 busPaint(vec3 p, vec3 n) {
  vec3 blue = lin(vec3(0.050, 0.170, 0.455)), lblue = lin(vec3(0.27, 0.60, 0.86)), yel = lin(vec3(0.955, 0.70, 0.12)), wht = lin(vec3(0.93, 0.94, 0.94));
  float x = p.x + uXoff, liv = vD.w, newLiv = 1.0 - mod(liv, 2.0), sbs = step(1.5, liv), side = step(abs(n.x), 0.5), h = p.z - 0.32, e = max(fwidth(h), 0.0015);
  float t = clamp((uLen * 0.16 - x) / (uLen * 0.66), 0.0, 1.0), hy = pow(t, 2.3) * 3.4 - 0.02, hb = hy + 0.05 + 0.75 * t * (1.0 - 0.35 * t);
  vec3 a = mix(blue, lblue, smoothstep(e, -e, h - hb)); a = mix(a, yel, smoothstep(e, -e, h - hy)); a = mix(a, yel, step(0.8, -n.x)); a = mix(a, blue, step(0.6, n.x));
  if (uWave.x > 0.5) a = navyPaint(p, x, n);
  vec3 b = mix(wht, lin(vec3(0.0, 0.225, 0.62)), side * smoothstep(e, -e, abs(p.z - (uWave.y > 0.5 ? 1.62 : 1.03)) - 0.15)), c = mix(b, a, newLiv);
  float wv = 0.95 + 0.33 * sin(x * 0.55 + 0.6), wv2 = 0.62 + 0.30 * sin(x * 0.42 + 2.2); vec3 sb = lin(vec3(0.33, 0.70, 0.90)); // light blue with white sweeps
  sb = mix(sb, wht, smoothstep(e, -e, abs(p.z - wv) - 0.055 - 0.05 * sin(x * 0.8))); sb = mix(sb, lin(vec3(0.10, 0.36, 0.72)), smoothstep(e, -e, p.z - wv2));
  return mix(c, sb, sbs * smoothstep(e, -e, p.z - 1.36) * side);
}
`;
