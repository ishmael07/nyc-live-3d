// What windows, cars and puddles mirror: a small panorama of sky, houses and street taken where you stand, one side per frame.
import * as THREE from 'three';
import { W, HEAD } from '../shade.js';
import { FAR, GLSL_FAR } from '../far.js';

export function createCube({ low, sky, city, looks }) {
  const S = low ? 128 : 256, make = () => new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), two = [make(), make()], eyes = new THREE.CubeCamera(0.5, 6000, two[0]), at = new THREE.Vector4(1e9, 0, 6, Math.log2(S) - 1), done = new THREE.Vector4(1e9, 0, 0, 0);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({ uniforms: { ...W, ...FAR }, vertexShader: 'varying vec3 vWpos; void main(){ vWpos=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }', fragmentShader: HEAD + GLSL_FAR + 'void main(){ vec3 g=mix(vec3(.15,.148,.145),vec3(.72,.75,.80),uSnow*.45); if(uShoreB.z>1.){ g=mix(farTone(vWpos.xy,.6).rgb,vec3(.035,.045,.045),smoothstep(-4.,4.,farWater(vWpos.xy))); } gl_FragColor=vec4(g*(uSunE*max(uSunV.z,0.)*sunVis(vWpos,vec3(0.,0.,1.))+volE(vWpos,vec3(0.,0.,1.))+lampE(vWpos,vec3(0.,0.,1.)))*.3183,1.); }' })), ground = new THREE.Scene(); plate.frustumCulled = false; ground.add(plate);
  let side = -1, key = '', back = 1, room = null, coords = false;
  // a room with rows of tubes: what metal and tiles reflect inside a station
  function makeRoom() { const s = new THREE.Scene(), b = (w, d, h, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b(20, 10, 5, 0, 0, 1, 0x3a3732); for (let i = -4; i <= 4; i++) for (const y of [-2.4, 2.4]) b(1.4, 0.12, 0.04, i * 2.1, y, 3.3, 0xfff4e0, 9); return s; }
  function face(r, i, target, inside) {
    const cam = eyes.children[i]; target.texture.generateMipmaps = i === 5; r.setRenderTarget(target, i); r.clear(true, true, false);
    if (inside) { r.render(room ||= makeRoom(), cam); return; } r.render(sky.probe, cam); r.render(ground, cam);
    if (city.mirror(cam, at, looks.cheap, api.wide)) r.render(city.shadowScene, cam);
  }
  const api = {
    wide: false, // by the water: the skyline on the other side too
    get texture() { return two[1 - back].texture; }, at: done,
    /** `now`: all six sides at once (a new place). */
    update(r, eye, k, inside, now) {
      if (!coords) { coords = true; eyes.coordinateSystem = r.coordinateSystem; eyes.updateCoordinateSystem(); }
      const kk = `${inside ? 'in' : k}`, moved = Math.hypot(eye.x - done.x, eye.y - done.y); if (side < 0) { if (kk === key && (inside || moved < 12)) return; side = 0; key = kk; if (inside) at.set(0, 0, 0, at.w); else at.set(eye.x, eye.y, 6, at.w); eyes.position.set(at.x, at.y, inside ? 0.6 : at.z); eyes.updateMatrixWorld(true); }
      const all = now || moved > 60 || inside || done.x > 1e8, was = r.getClearColor(new THREE.Color()), wa = r.getClearAlpha(); r.setClearColor(0x000000, 1); plate.position.set(at.x, at.y, 0); plate.updateMatrixWorld();
      do { face(r, side, two[back], inside); side++; } while (all && side < 6); r.setClearColor(was, wa);
      if (side >= 6) { side = -1; W.uEnvC.value = two[back].texture; W.uEnvP.value.copy(at); done.copy(at); if (inside) done.x = 1e9; back = 1 - back; }
    },
    first() { W.uEnvC.value = two[1 - back].texture; }, reset() { key = ''; }, dispose() { for (const t of two) t.dispose(); done.x = 1e9; side = -1; key = ''; coords = false; },
  };
  return api;
}
