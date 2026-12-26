// What windows, cars and puddles mirror: a small panorama of sky, houses and street taken where you stand, one side per frame. When all six are done the panorama flows over into the one that is shown, over a dozen pictures: swapped whole it made every window of a street and every car jump at once.
import * as THREE from 'three';
import { W, HEAD } from '../shade.js';
import { FAR, GLSL_FAR } from '../far.js';
import { CASTS } from './atlas.js';
import { BODY, BOXES, kindOf } from './field.js';

/** What stands in the street, as the dark shapes that lacquer and glass show of it: the boxes of gfx/field.js in the colour of the car, with a band of glass; people as posts. One draw call, listed anew for every panorama.
 *  Whoever moves is left out: his image would stand still in the windows until the next panorama. */
const MANY = 180, NEAR = 46;
function bodies() {
  const mat = new THREE.ShaderMaterial({ uniforms: W, defines: { OUT2_OFF: 1 }, vertexShader: 'attribute vec3 aC; varying vec3 vWpos, vC, vN; varying float vZ; void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 q=m*vec4(position,1.); vWpos=q.xyz; vC=aC; vN=normalize(mat3(m)*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vZ=position.z+.5; /*hill:stand*/gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: HEAD + 'varying vec3 vC, vN; varying float vZ; void main(){ vec3 n=normalize(vN); vec3 e=uSunE*max(dot(n,uSunV),0.)*sunVis(vWpos,n)+volE(vWpos+n*.4,n)+lampE(vWpos,n); vec3 c=vC*e*.3183+(.04+.3*pow(1.-abs(dot(n,normalize(vWpos-uEnvP.xyz))),3.))*envL(vWpos,vec3(n.xy*.8,.5),.6); gl_FragColor=vec4(c,1.); }' });
  const g = new THREE.BoxGeometry(1, 1, 1), at = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3), mesh = new THREE.InstancedMesh(g, mat, MANY), M = new THREE.Matrix4(), R = new THREE.Matrix4(), V = new THREE.Vector3(), c = new THREE.Color(); g.setAttribute('aC', at); mesh.frustumCulled = false; mesh.count = 0; const scene = new THREE.Scene(); scene.add(mesh);
  const was = new Float32Array(MANY * 4); let noted = -1; const each = (x, y, f) => { for (let k = 0; k < CASTS.length; k += 2) { const o = CASTS[k], kind = kindOf(o, CASTS[k + 1]), car = kind === 1; if (!o.isInstancedMesh || kind < 1) continue; const A = o.instanceMatrix.array, W0 = o.matrixWorld.elements; for (let i = 0; i < o.count; i++) { const px = A[i * 16 + 12] + W0[12], py = A[i * 16 + 13] + W0[13], d = Math.hypot(px - x, py - y); if (d < NEAR + 12) f(o, i, car, px, py, d, A); } } };
  const stood = (x, y) => { for (let i = 0; i < noted; i++) if (Math.abs(was[i * 2] - x) < 0.06 && Math.abs(was[i * 2 + 1] - y) < 0.06) return true; return false; };
  return { scene, dispose() { g.dispose(); mat.dispose(); mesh.dispose(); }, get noted() { return noted; }, /** Remembers who stands where, for list() a while later. */ note(x, y) { noted = 0; each(x, y, (o, i, car, px, py) => { if (noted < MANY * 2) { was[noted * 2] = px; was[noted * 2 + 1] = py; noted++; } }); },
    /** Lists what stands around (x, y), but not what is right there. */ list(x, y) {
    let n = 0; each(x, y, (o, i, car, px, py, d, A) => {
      const B = car ? BOXES.get(o.geometry) : BODY, j = i * 16; if (!B || d > NEAR || d < (car ? 3 : 1.2) || !stood(px, py)) return; const own = car && o.userData.ids?.[i]?.col; if (!car) c.setRGB(0.055 + 0.05 * ((i * 0.618) % 1), 0.055, 0.06); else if (own) c.copy(own); else if (o.instanceColor) c.fromArray(o.instanceColor.array, i * 3); else c.copy(o.material.color || c.set(0x333333)); // people in winter wear dark things
        for (let b = 0; b < B.length && n < MANY; b++) { const q = B[b]; if (q[5] - q[4] < 0.15) continue; R.fromArray(A, j); R.elements[12] = px; R.elements[13] = py; M.makeScale(q[2] * 2, q[3] * 2, q[5] - q[4]).setPosition(V.set(q[0], q[1], (q[4] + q[5]) / 2)); mesh.setMatrixAt(n, M.premultiply(R)); const glass = car && q[4] > 0.8 ? 0.72 : 0; at.setXYZ(n, c.r + (0.02 - c.r) * glass, c.g + (0.022 - c.g) * glass, c.b + (0.026 - c.b) * glass); n++; } });
    mesh.count = n; mesh.instanceMatrix.needsUpdate = at.needsUpdate = true; return n; } };
}

/** The last steps of a flow: how much of the new goes over what is there with step i of n, so that all shares come out even and the last step leaves nothing of the old. */
export const share = (i, n) => 1 / (n - i);
/** Lays one side of a panorama over the same side of another, point on point. */
export const FLOW = { vertexShader: 'varying vec2 q; void main(){ q=position.xy; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform samplerCube uNew; uniform float uK; uniform int uSide; varying vec2 q; void main(){ vec3 d=uSide==0?vec3(1.,-q.y,-q.x):uSide==1?vec3(-1.,-q.y,q.x):uSide==2?vec3(q.x,1.,q.y):uSide==3?vec3(q.x,-1.,-q.y):uSide==4?vec3(q.x,-q.y,1.):vec3(-q.x,-q.y,-1.); gl_FragColor=vec4(textureLod(uNew,d,0.).rgb,uK); }' };

export function createCube({ low, sky, city, looks }) {
  const EYE = 2.6, S = low ? 128 : 256, make = () => new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), shown = make(), next = make(), FLOWS = 12, eyes = new THREE.CubeCamera(0.5, 6000, next), at = new THREE.Vector4(1e9, 0, EYE, Math.log2(S) - 1), done = new THREE.Vector4(1e9, 0, 0, 0);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({ uniforms: { ...W, ...FAR }, vertexShader: 'varying vec3 vWpos; void main(){ vWpos=(modelMatrix*vec4(position,1.)).xyz; /*hill:level*/gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }', fragmentShader: HEAD + GLSL_FAR + 'void main(){ vec3 g=mix(vec3(.15,.148,.145),vec3(.72,.75,.80),uSnow*.45); if(uShoreB.z>1.){ g=mix(farTone(vWpos.xy).rgb,vec3(.035,.045,.045),smoothstep(-4.,4.,farWater(vWpos.xy))); } gl_FragColor=vec4(g*(uSunE*max(uSunV.z,0.)*sunVis(vWpos,vec3(0.,0.,1.))+volE(vWpos,vec3(0.,0.,1.))+lampE(vWpos,vec3(0.,0.,1.)))*.3183,1.); }' })), ground = new THREE.Scene(); plate.frustumCulled = false; ground.add(plate);
  const over = new THREE.Scene(), flowM = new THREE.ShaderMaterial({ ...FLOW, uniforms: { uNew: { value: next.texture }, uK: { value: 1 }, uSide: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false }), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flowM), flat = new THREE.Camera(), from = new THREE.Vector4(), tone = new THREE.Color(); sheet.frustumCulled = false; over.add(sheet);
  let side = -1, flow = -1, key = '', room = null, coords = false, crowd = null, some = 0, ticks = 0, since = -99, bare = false, lx = 1e9, ly = 0, leapt = false;
  // a room with rows of tubes: what metal and tiles reflect inside a station
  function makeRoom() { const s = new THREE.Scene(), b = (w, d, h, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b(20, 10, 5, 0, 0, 1, 0x3a3732); for (let i = -4; i <= 4; i++) for (const y of [-2.4, 2.4]) b(1.4, 0.12, 0.04, i * 2.1, y, 3.3, 0xfff4e0, 9); return s; }
  function face(r, i, target, inside) {
    const cam = eyes.children[i]; target.texture.generateMipmaps = i === 5; r.setRenderTarget(target, i); r.clear(true, true, false);
    if (inside) { r.render(room ||= makeRoom(), cam); return; } r.render(sky.probe, cam); r.render(ground, cam);
    if (city.mirror(cam, at, looks.cheap, api.wide)) r.render(city.shadowScene, cam); if (some && i !== 4) r.render(crowd.scene, cam);
  }
  /** One step of the flow. The place the panorama is thought to be taken from goes along. all: at once. */
  function pour(r, all) {
    const k = all ? 1 : share(flow, FLOWS), was = r.autoClear; r.autoClear = false; flowM.uniforms.uK.value = k; for (let i = 0; i < 6; i++) { shown.texture.generateMipmaps = i === 5; flowM.uniforms.uSide.value = i; flowM.uniformsNeedUpdate = true; r.setRenderTarget(shown, i); r.render(over, flat); } r.autoClear = was;
    flow++; if (all || flow >= FLOWS) { flow = -1; W.uEnvP.value.copy(at); } else W.uEnvP.value.lerpVectors(from, at, flow / FLOWS);
  }
  const api = {
    may: () => true, // (thing, material, scene) → is its program there? See warm.js
    wide: false, // by the water: the skyline on the other side too
    get texture() { return shown.texture; }, get flowing() { return flow >= 0; }, at: done,
    /** `now`: all six sides at once (a new place). */
    update(r, eye, k, inside, now) {
      if (!coords) { coords = true; eyes.coordinateSystem = r.coordinateSystem; eyes.updateCoordinateSystem(); }
      if (!inside && side < 0 && ++ticks - since > 49) { if (bare) { bare = false; key = ''; } else if (ticks - since > 99) { (crowd ||= bodies()).note(eye.x, eye.y); since = ticks; } } // the first panorama of a place does not know yet who stands and who drives
      if (Math.hypot(eye.x - lx, eye.y - ly) > 8) leapt = true; lx = eye.x; ly = eye.y; // set down somewhere else (out of a shop, up from a station): what he saw there must not be mirrored here
      const kk = `${inside ? 'in' : k}`, moved = Math.hypot(eye.x - done.x, eye.y - done.y); if (flow >= 0 && !now) { pour(r, false); return; } if (side < 0) { if (kk === key && (inside || moved < (low ? 12 : 9))) return; if (!inside && !now && moved < 60 && !bare && !leapt && ticks - since < 25) return; side = 0; leapt = false; key = kk; if (inside) at.set(0, 0, 0, at.w); else { at.set(eye.x, eye.y, eye.z < 8 ? EYE : eye.z + 1, at.w); crowd ||= bodies(); const may = api.may(crowd.scene.children[0], crowd.scene.children[0].material, crowd.scene); bare = crowd.noted < 0 || moved > 60; some = bare || !may ? 0 : crowd.list(at.x, at.y); if (bare) { crowd.note(eye.x, eye.y); since = ticks; } } eyes.position.set(at.x, at.y, inside ? 0.6 : at.z); eyes.updateMatrixWorld(true); }
      const all = now || moved > 60 || inside || done.x > 1e8, was = r.getClearColor(tone), wa = r.getClearAlpha(); r.setClearColor(0x000000, 1); plate.position.set(at.x, at.y, 0); plate.updateMatrixWorld();
      do { face(r, side, next, inside); side++; } while (all && side < 6); r.setClearColor(was, wa);
      if (side >= 6) { side = -1; W.uEnvC.value = shown.texture; flow = 0; from.copy(W.uEnvP.value); done.copy(at); if (inside) done.x = 1e9; if (all) pour(r, true); }
    },
    first() { W.uEnvC.value = shown.texture; }, reset() { key = ''; bare = true; }, dispose() { shown.dispose(); next.dispose(); flowM.dispose(); sheet.geometry.dispose(); flow = -1; crowd?.dispose(); crowd = null; some = 0; done.x = 1e9; side = -1; key = ''; coords = false; },
  };
  return api;
}
