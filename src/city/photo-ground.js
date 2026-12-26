// How high the photographed street or elevated track really is under each vehicle.
// Now and then Google's city is drawn once from straight above into a small height picture, read back without waiting, and
// looked up for every vehicle nearby. So buses stand on the photographed asphalt and trains on the photographed rails.
import * as THREE from 'three';

const N = 384, SPAN = 460, CELL = 8, LO = -40, RANGE = 160; // pixels, metres across, metres per ground cell, heights covered

export function createPhotoGround(U, bend) {
  const rt = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const cam = new THREE.Camera(), uC = { value: new THREE.Vector2() };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, uC },
    vertexShader: `uniform sampler2D uT; uniform vec4 uTk, uAnchor; uniform vec2 uC; varying float vH; void main() { vec4 mvPosition = modelMatrix * vec4(position, 1.); ${bend} vH = mvPosition.z; /*hill:none*/gl_Position = vec4((mvPosition.xy - uC) * ${(2 / SPAN).toFixed(8)}, 1. - 2. * clamp((vH - (${LO}.)) / ${RANGE}., 0., 1.), 1.); }`,
    fragmentShader: `varying float vH; void main() { float k = clamp((vH - (${LO}.)) / ${RANGE}., 0., .9999) * 255.; gl_FragColor = vec4(floor(k) / 255., fract(k), 0., 1.); }`,
  });
  let H = null, cx = 0, cy = 0, cells = new Map(), busy = false, last = 0, seen = -1, dead = false; const buf = new Uint8Array(N * N * 4);
  const at = (x, y) => { const i = Math.floor(((x - cx) / SPAN + 0.5) * N), j = Math.floor(((y - cy) / SPAN + 0.5) * N); return i < 0 || j < 0 || i >= N || j >= N ? NaN : H[j * N + i]; };
  // street level of one cell: the lower part of what lies near zero, so parked cars, awnings and trees do not count
  function cell(i, j) {
    const k = i * 1000003 + j; let v = cells.get(k); if (v !== undefined) return v; const a = [], x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
    for (let u = -11; u <= 11; u += 1.6) for (let w = -11; w <= 11; w += 1.6) { const h = at(x + u, y + w); if (h > -7 && h < 5) a.push(h); }
    a.sort((p, q) => p - q); v = a.length > 24 ? a[Math.floor(a.length * 0.3)] : null; cells.set(k, v); return v;
  }
  return {
    get ready() { return !!H; },
    /** Takes a new height picture around (x, y) if the last one is old or far away. */
    refresh(renderer, scene, x, y, version, now) {
      if (busy || dead || now - last < 900 || (version === seen && Math.hypot(x - cx, y - cy) < 60)) return; busy = true; last = now; seen = version;
      const keep = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); uC.value.set(x, y);
      renderer.resetState(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(true, true, false); scene.overrideMaterial = mat; const auto = renderer.autoClear; renderer.autoClear = false;
      renderer.render(scene, cam); scene.overrideMaterial = null; renderer.autoClear = auto;
      const done = renderer.readRenderTargetPixelsAsync(rt, 0, 0, N, N, buf); renderer.setRenderTarget(keep); renderer.setClearColor(color, alpha); renderer.resetState();
      done.then(() => { const h = H || new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = buf[i * 4 + 3] ? ((buf[i * 4] + buf[i * 4 + 1] / 255) / 255) * RANGE + LO : NaN; H = h; cx = x; cy = y; cells = new Map(); }).catch(() => {}).finally(() => (busy = false));
    },
    /** Street height at a point in metres, or null where the picture does not say. */
    street(x, y) {
      if (!H) return null; const u = x / CELL - 0.5, v = y / CELL - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let s = 0, w = 0;
      for (const [p, q, k] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const c = cell(p, q); if (c != null) { s += c * k; w += k; } } return w > 0.2 ? s / w : null;
    },
    /** Rail height under a car at (x, y, z) pointing along (c, s), or null. */
    rail(x, y, z, c, s) {
      if (!H) return null; const a = []; for (let d = -9; d <= 9; d += 1.8) for (let e = -1.2; e <= 1.2; e += 1.2) { const h = at(x + c * d - s * e, y + s * d + c * e); if (Math.abs(h - z) < 5) a.push(h); }
      if (a.length < 9) return null; a.sort((p, q) => p - q); return a[Math.floor(a.length * 0.3)];
    },
    dispose() { dead = true; rt.dispose(); mat.dispose(); },
  };
}
