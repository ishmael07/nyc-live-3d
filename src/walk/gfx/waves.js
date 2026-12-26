// The waves of the rivers, the harbour and the lakes, worked out once in a frame for all of the water: small square pictures that repeat, each the sum of three dozen waves that run as fast as waves of their length run in deep water.
// A picture holds the slope (r, g), the height in metres (b) and the square of the slope (a). Its smaller copies keep the mean of all four: what is too small to be seen from afar comes out as roughness, by itself and without a grain.
// The long waves that lift the surface, a boat, a swimmer or a bottle are four sums of their own: `swell` here and in the shader are the same numbers.
import * as THREE from 'three';

const { sin, cos, sqrt, floor, PI, log, max, min } = Math, TAU = 2 * PI, G = 9.81;
/** Waves of length 2 pi / k, in radians per second: gravity, and for the smallest the skin of the water. */
export const runs = (k) => sqrt(G * k + 7.4e-5 * k * k * k);
/** The four long waves: length in metres, how far to the left of the wind they run (radians), height of the crest over the mean water at 5 m/s of wind on open water. */
export const LONG = [[23.7, 0.21, 0.030], [16.3, -0.33, 0.026], [11.9, 0.62, 0.018], [8.3, -0.08, 0.015]];
/** How much higher or lower they are at another wind (m/s), and how steep the small waves (as measured by Cox and Munk in 1954): both 1 at 5 m/s. */
export const heave = (U) => max(0.12, min(3.2, (U / 5) ** 1.6)), chop = (U) => sqrt((0.003 + 0.00512 * max(0, U)) / 0.0286);
/** The small pictures: edge in metres, shortest and longest wave as a share of it (whole waves fit), share of the slopes at 5 m/s, how wide the waves fan out around the wind (radians), and how far the picture is turned against the wind, so that the seams of no two of them run the same way. */
export const TILES = [
  { L: 137, turn: 0.37, n: [4, 17], mss: 0.0016, fan: 0.6 }, // 34 to 8 m: with the four long ones, the back of the water as one sees it from a bridge
  { L: 31, turn: -0.52, n: [4, 20], mss: 0.0062, fan: 0.9 }, // 7.7 to 1.5 m
  { L: 7.3, turn: 0.98, n: [5, 21], mss: 0.0078, fan: 1.05 }, // 1.5 to .35 m
  { L: 1.71, turn: 0, n: [5, 22], mss: 0.0088, fan: 1.2 }, // .34 to .08 m
];
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
/** The waves of one picture: whole numbers of waves across and up (nx, ny; x runs with the wind, turned by `turn`), height, speed of the phase. */
export function modes(T, count, seed = 7) {
  const r = rnd(seed), o = [], seen = new Set(); for (let guard = 0; o.length < count && guard < 9999; guard++) {
    const u = (o.length + r()) / count, n = T.n[0] * (T.n[1] / T.n[0]) ** u, g = sqrt(-2 * log(max(r(), 1e-6))) * cos(TAU * r()), a = g * T.fan * (0.7 + 0.6 * u) + (r() < 0.09 ? PI : 0) - T.turn, nx = Math.round(n * cos(a)), ny = Math.round(n * sin(a)), m = sqrt(nx * nx + ny * ny); // one in eleven runs against the others: that is what makes water stand and glitter in places
    if (m < T.n[0] - 0.5 || seen.has(`${nx},${ny}`)) continue; seen.add(`${nx},${ny}`); const k = (TAU * m) / T.L; o.push({ nx, ny, k, w: runs(k), ph: r() * TAU, s: 0.6 + 0.8 * r() });
  }
  let q = 0; for (const m of o) q += (m.s * m.s) / 2; const f = sqrt(T.mss / q); for (const m of o) { m.s *= f; m.a = m.s / m.k; } return o;
}
/** One set of long waves for shader and script: uLong[i] = (kx, ky, height, phase now). Its direction is kept while the wind turns a little: with a wind that swings the waves of far places would race. */
export const SWELL = { uLong: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) } };
export const GLSL_SWELL = /* glsl */ `uniform vec4 uLong[4];
// height and slope of the long waves at a place (metres from the player's corner of the world: uLong.w holds the phase there). k: how much of them is there
vec3 swell(vec2 p, float k){ vec3 o=vec3(0.); for(int i=0;i<4;i++){ vec4 q=uLong[i]; float a=dot(q.xy,p)-q.w, s=sin(a), c=cos(a), m=length(q.xy)*q.z; o+=vec3(q.xy*q.z*(c+2.*m*s*c),q.z*(s-m*(.5-s*s)))*k; } return o; }`;

export function createWaves({ low, ultra = false }) {
  const N = low ? 96 : ultra ? 192 : 128, M = low ? 24 : 36, list = low ? [1, 2] : [0, 1, 2, 3], scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const tiles = list.map((q, i) => { const T = TILES[q], w = modes(T, M, 7 + q * 101); const t = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: low ? 4 : 8 }); t.texture.name = `waves ${T.L} m`; return { T, w, t, u: w.map((m) => new THREE.Vector4(m.nx, m.ny, m.a, m.ph)), i }; });
  const mat = new THREE.ShaderMaterial({ name: 'waves', depthTest: false, depthWrite: false, uniforms: { uM: { value: tiles[0].u }, uL: { value: 1 } }, vertexShader: 'varying vec2 q; void main(){ q=uv*6.2831853; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 q; uniform vec4 uM[${M}]; uniform float uL; void main(){ vec2 p=q; ${low ? '' : `vec2 D=vec2(0.); for(int i=0;i<${M};i++){ vec4 m=uM[i]; D+=m.xy*inversesqrt(dot(m.xy,m.xy))*m.z*cos(dot(m.xy,q)-m.w); } p-=D*uL*.9;`} /* the points of a wave go round in circles: that makes its crest narrow and its trough wide */
      vec2 g=vec2(0.); float h=0.; for(int i=0;i<${M};i++){ vec4 m=uM[i]; float a=dot(m.xy,p)-m.w; g+=m.xy*(m.z*cos(a)); h+=m.z*sin(a); } g*=uL; gl_FragColor=vec4(g,h,dot(g,g)); }` });
  const dir = [0.83, -0.56], want = [0.83, -0.56], at = { x: 0, y: 0 }; let last = -1, turned = 1, U = 4.6, first = true, t0 = 0, drawn = false;
  const uniforms = { ...SWELL, uTile: { value: tiles.map((q) => q.t.texture) }, uTileO: { value: tiles.map((q) => new THREE.Vector3(0, 0, 1 / q.T.L)) }, uTileR: { value: tiles.map(() => new THREE.Vector2(1, 0)) }, uTileW: { value: new THREE.Vector4(dir[0], dir[1], 1, 1) }, uEyeP: { value: new THREE.Vector2() } };
  const api = {
    uniforms, tiles, dir, n: tiles.length, on: true,
    /** x, y: where the player is (the pictures are laid out from there, so that the numbers stay small); wind: m/s, dx, dy: where it blows to; t: seconds. */
    set(x, y, wind, dx, dy, t) {
      const dt = last < 0 ? 0 : max(0, min(0.25, t - last)); last = t; t0 = t; U = wind; const l = Math.hypot(dx, dy) || 1; want[0] = dx / l; want[1] = dy / l; at.x = x; at.y = y;
      const off = dir[0] * want[0] + dir[1] * want[1] < 0.72; if (first && off) { dir[0] = want[0]; dir[1] = want[1]; } first = false; turned = max(0, min(1, turned + (off ? -dt / 20 : dt / 20))); if (off && turned <= 0) { dir[0] = want[0]; dir[1] = want[1]; } // a wind that has gone round lets the old waves die within twenty seconds before its own grow
      const k = heave(U), [c, s] = dir; LONG.forEach(([L, a, h], i) => { const ca = cos(a), sa = sin(a), K = TAU / L, kx = K * (c * ca - s * sa), ky = K * (s * ca + c * sa), p = kx * x + ky * y - runs(K) * t; SWELL.uLong.value[i].set(kx, ky, h * k * turned, -(p - TAU * floor(p / TAU))); });
      tiles.forEach((q, i) => { const L = q.T.L, e = cos(q.T.turn), f = sin(q.T.turn), a = c * e - s * f, b = s * e + c * f, qx = x * a + y * b, qy = -x * b + y * a; uniforms.uTileR.value[i].set(a, b); uniforms.uTileO.value[i].set(qx / L - floor(qx / L), qy / L - floor(qy / L), 1 / L); }); uniforms.uTileW.value.set(c, s, chop(U) * (0.35 + 0.65 * turned), k); uniforms.uEyeP.value.set(x, y);
    },
    /** Before the picture of a frame is drawn. */
    paint(r) {
      if ((!api.on && drawn) || last < 0) return; drawn = true; const was = r.getRenderTarget(); quad.material = mat; for (const q of tiles) { q.w.forEach((m, i) => { const p = m.w * t0 + m.ph; q.u[i].w = p - TAU * floor(p / TAU); }); mat.uniforms.uM.value = q.u; mat.uniforms.uL.value = TAU / q.T.L; mat.uniformsNeedUpdate = true; r.setRenderTarget(q.t); r.render(scene, cam); } r.setRenderTarget(was);
    },
    dispose() { for (const q of tiles) q.t.dispose(); mat.dispose(); quad.geometry.dispose(); },
  };
  return api;
}
/** Height of the long waves over the mean water, in metres, as the shader has it. open: 0 close to a wall, 1 where the river is wide. */
export function swell(x, y, ex, ey, open = 1) { let h = 0; for (const q of SWELL.uLong.value) { const a = q.x * (x - ex) + q.y * (y - ey) - q.w, m = sqrt(q.x * q.x + q.y * q.y) * q.z; h += q.z * (sin(a) - 0.5 * m * cos(2 * a)); } return h * open; }
