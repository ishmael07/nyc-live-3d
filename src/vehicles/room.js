// Light inside a subway car: two rows of lamps over the edge of the benches, bright walls, a dark floor. Everything in the metres of the car; brightness as a share of that of the lamps.
// uRoom = kind of room (0 as in the older cars), how far the rows of lamps lie from the middle, half their width, height at which the car cards begin
export const ROOM_GLSL = /* glsl */`
uniform vec4 uRoom; uniform vec3 uWall, uDoors; // uDoors: from door to door, where the first one is (0 = in the middle), half a doorway
const vec3 TUBE = vec3(1.0, 0.985, 0.955);
// A bus (kind 2): the lamps hang over the windows, uRoom.w high, and look down and across the room. Dark walls, a light ceiling, windows all along
float laneE(vec2 p, vec2 n, float s) { vec2 D = vec2(s * uRoom.y, uRoom.w) - p; float l = max(length(D), 0.04); D /= l; float wr = 0.08 / (l + 0.2), look = max(dot(D, vec2(0.60 * s, 0.80)), 0.0); return max((dot(n, D) + wr) / (1.0 + wr), 0.0) * (0.12 + 0.88 * look) / (l + 0.05); }
// light of an endless row of lamps, whose glass is a little rounded, on a surface at p that looks to n (both across the car)
float rowE(vec2 p, vec2 n, float y) { vec2 D = vec2(y, uIn.z) - p; float l = max(length(D), 0.05); D /= l; float wr = 0.10 / (l + 0.2); return max((dot(n, D) + wr) / (1.0 + wr), 0.0) * (0.22 + 0.78 * max(D.y, 0.0)) / (l + 0.05); }
float roomE(vec3 p, vec3 n) {
  if (uRoom.x > 1.5) { float e = (laneE(p.yz, n.yz, 1.0) + laneE(p.yz, n.yz, -1.0)) * uRoom.z * 4.4, h = clamp((p.z - uIn.y) / (uIn.z - uIn.y), 0.0, 1.0); return e + (n.z > 0.0 ? mix(0.100, 0.120, n.z) : mix(0.100, 0.165, -n.z)) * mix(0.66, 1.0, h); }
  float h = clamp((p.z - uIn.y) / (uIn.z - uIn.y), 0.0, 1.0), e = (rowE(p.yz, n.yz, uRoom.y) + rowE(p.yz, n.yz, -uRoom.y)) * uRoom.z * 3.1416, end = min(p.x - uXin.x, uXin.y - p.x);
  float back = n.z > 0.0 ? mix(0.115, 0.135, n.z) : mix(0.115, 0.088, -n.z); // what the walls and the ceiling give back; the floor gives next to nothing
  return e * mix(0.60, 1.0, smoothstep(-0.1, 1.4, end)) + back * mix(0.72, 1.0, smoothstep(0.0, 0.5, h));
}
// both rows of lamps in a surface of that roughness: a sharp line in a polished one, a long soft streak in a dull floor
float rowsR(vec2 p, vec3 d, float ro) {
  float m = max(length(d.yz), 0.02), s = (0.010 + ro * ro * 0.95) / m, k = 0.0; vec2 u = d.yz / m;
  for (int i = 0; i < 2; i++) { vec2 D = vec2(i == 0 ? uRoom.y : -uRoom.y, uRoom.x > 1.5 ? uRoom.w : uIn.z) - p; float l = max(length(D), 0.05), a = abs(atan(u.x * D.y - u.y * D.x, dot(u, D))), w = uRoom.z * max(D.y / l, 0.15) / l; k += smoothstep(w + s, max(w - s, 0.0), a) * min(1.0, 1.35 * w / s); }
  return k;
}
vec3 coachR(vec3 p, vec3 d, float ro, float day) { // the room of a bus
  d += (1.0 - step(1e-3, abs(d))) * 2e-3; float H = uIn.x, s = d.y < 0.0 ? -1.0 : 1.0, ty = (s * H - p.y) / d.y, tz = ((d.z > 0.0 ? uIn.z : uIn.y) - p.z) / d.z, tx = ((d.x > 0.0 ? uIn.w : uXin.x) - p.x) / d.x, t = max(min(ty, min(tz, tx)), 0.0), b = t * (0.01 + ro * ro) + 0.01; vec3 q = p + d * t; float h = q.z - uIn.y, y = abs(q.y), w = 0.55;
  #ifndef LITE
    if (ro < 0.22 && t == ty) { w = 0.0; for (int i = 0; i < 16; i++) { if (i >= uHoleN) break; vec4 o = uHoles[i]; vec2 a = smoothstep(vec2(-b), vec2(b), q.xz - o.xz) * smoothstep(vec2(-b), vec2(b), o.yw - q.xz); w = max(w, a.x * a.y); } }
  #endif
  float band = smoothstep(0.90 - b, 0.98 + b, h) * smoothstep(uRoom.w - 0.10 + b, uRoom.w - 0.14 - b, q.z); vec3 c = uWall * 0.055 * mix(0.35, 1.0, smoothstep(0.0, 1.0, h)); if (t != tx) c = mix(c, vec3(0.004 + day), w * band); else c = mix(c, vec3(0.006 + day * 1.6), band * step(0.0, d.x));
  c = mix(c, uWall * 0.085, smoothstep(uRoom.w + 0.06 - b, uRoom.w + 0.10 + b, q.z)); c = mix(c, vec3(0.105, 0.098, 0.086) * smoothstep(H - 0.40 + b, H - 0.60 - b, y), smoothstep(uIn.z - 0.10 - b, uIn.z - 0.02, q.z));
  c = mix(c, uSeatA * 0.035, smoothstep(1.02 + b, 0.96 - b, h) * smoothstep(0.30, 0.40 + b, y) * 0.85); return mix(c, vec3(0.0045), smoothstep(b * 1.5, b * 0.2, h));
}
// the room without its lamps, as a ray from p along d meets it. day = brightness behind the panes
vec3 roomR(vec3 p, vec3 d, float ro, float day) {
  if (uRoom.x > 1.5) return coachR(p, d, ro, day);
  d += (1.0 - step(1e-3, abs(d))) * 2e-3; float H = uIn.x, s = d.y < 0.0 ? -1.0 : 1.0, ty = (s * H - p.y) / d.y, tz = ((d.z > 0.0 ? uIn.z : uIn.y) - p.z) / d.z, tx = ((d.x > 0.0 ? uXin.y : uXin.x) - p.x) / d.x, t = max(min(ty, min(tz, tx)), 0.0), b = t * (0.01 + ro * ro) + 0.01; vec3 q = p + d * t; float h = q.z - uIn.y, H1 = uIn.z - uIn.y;
  vec3 wall = uWall * 0.078, c = wall * mix(0.45, 1.0, smoothstep(0.0, 0.9, h)), low = vec3(0.006), top = vec3(0.034, 0.034, 0.035);
  float w = 0.30;
  #ifndef LITE
    if (ro < 0.22 && t == ty) { w = 0.0; for (int i = 0; i < 16; i++) { if (i >= uHoleN) break; vec4 o = uHoles[i]; vec2 a = smoothstep(vec2(-b), vec2(b), q.xz - o.xz) * smoothstep(vec2(-b), vec2(b), o.yw - q.xz); w = max(w, a.x * a.y); } }
  #endif
  if (t != tx) c = mix(c, vec3(0.003 + day), w * smoothstep(0.75 - b, 0.95 + b, h) * smoothstep(1.80 + b, 1.62 - b, h));
  float dx = abs(mod(q.x - uDoors.y + uDoors.x * 0.5, uDoors.x) - uDoors.x * 0.5), door = smoothstep(uDoors.z + b, uDoors.z - b, dx); if (t != tx) c = mix(c, vec3(0.050, 0.052, 0.054) * mix(0.5, 1.0, smoothstep(0.0, 1.0, h)), door * (1.0 - w));
  if (t != tx) { float cards = smoothstep(uRoom.w - uIn.y - b, uRoom.w - uIn.y + b, h), r = h1(floor(q.x / 0.8) + s * 9.0); c = mix(c, mix(vec3(0.045), 0.030 + 0.050 * vec3(r, fract(r * 7.0), fract(r * 13.0)), smoothstep(0.30, 0.06, b)), cards); }
  float seat = smoothstep(0.86 + b, 0.80 - b, h) * smoothstep(0.30 - b, 0.42 + b, h); if (t != tx) c = mix(c, uSeatA * 0.055, seat * (1.0 - door));
  float y = abs(q.y), up = smoothstep(H1 - b, H1 - b * 0.2, h), dn = smoothstep(b * 1.5, b * 0.2, h); c = mix(c, mix(top, vec3(0.05), smoothstep(H - 0.32 - b, H - 0.28 + b, y)), up); c = mix(c, low, dn);
  if (d.z < 0.0 && ro < 0.3) { float a = (uIn.y + 0.43 - p.z) / d.z; if (a > 0.0 && a < t && (p.y + d.y * a) * s > 0.0) { vec3 e = p + d * a; float bb = b + a * (0.02 + ro * 0.5); c = mix(c, uSeatA * 0.060, smoothstep(H - 0.50 - bb, H - 0.46 + bb, abs(e.y)) * step(abs(e.y), H) * smoothstep(uDoors.z - bb, uDoors.z + bb, abs(mod(e.x - uDoors.y + uDoors.x * 0.5, uDoors.x) - uDoors.x * 0.5)) * smoothstep(0.3, 0.2, ro)); } } /* the benches from above */
  return c;
}
`;
