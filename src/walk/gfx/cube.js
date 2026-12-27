// What windows, cars and puddles mirror: a small panorama of sky, houses and street taken where you stand, one side per frame. When all six are done the panorama flows over into the one that is shown, over a dozen pictures: swapped whole it made every window of a street and every car jump at once.
import * as THREE from 'three';
import { W, HEAD } from '../shade.js';
import { FAR, GLSL_FAR, CROWNS } from '../far.js';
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

/** What else a street has that lacquer and glass show: the crowns of its trees, dark against the sky for as long as they have leaves, and after dusk a band of lit shop fronts at the foot of the houses. The band takes its light from the map of the lamps (gfx/lamplight.js), so that a street of brownstones stays dark. Two draws a side. */
const TREES = 40;
function street() {
  const vert = 'varying vec3 vWpos, vN; void main(){ vec4 q=vec4(position,1.); vec3 n=normal;\n#ifdef USE_INSTANCING\n q=instanceMatrix*q; n=normal/vec3(dot(instanceMatrix[0],instanceMatrix[0]),dot(instanceMatrix[1],instanceMatrix[1]),dot(instanceMatrix[2],instanceMatrix[2])); n=mat3(instanceMatrix)*n;\n#endif\n q=modelMatrix*q; vWpos=q.xyz; vN=normalize(mat3(modelMatrix)*n); /*hill:stand*/gl_Position=projectionMatrix*viewMatrix*q; }', make = (frag, o) => new THREE.ShaderMaterial({ uniforms: { ...W, ...CROWNS }, defines: { OUT2_OFF: 1 }, vertexShader: vert, fragmentShader: HEAD + 'varying vec3 vN; ' + frag, ...o });
  const leaf = make('uniform vec4 uCrown, uTurn; void main(){ vec3 p=vWpos; float a=vno(p.xy*1.3+p.z*.9), b=vno(p.xz*2.9+p.y*1.7+7.); if(a*.6+b*.4<.30+.35*(1.-uCrown.w)) discard; vec3 n=normalize(vN+vec3(a-.5,b-.5,(a+b-1.)*.6)), c=mix(uCrown.rgb,uTurn.rgb,uTurn.w*step(a,.6)); vec3 e=uSunE*max(dot(n,uSunV),0.)*sunVis(p+n*1.5,n)+volE(p+n*.5,n)*(.55+.45*n.z)+lampE(p,n)*.5; gl_FragColor=vec4(c*e*.3183,1.); }', { side: THREE.DoubleSide });
  const band = make('void main(){ vec2 t=vec2(-vN.y,vN.x); float s=dot(vWpos.xy,t), h=vWpos.z, w=6.5, i=floor(s/w), f=fract(s/w)*w, r=hash2(vec2(i,floor(dot(vWpos.xy,vN.xy)*.1))), m=smoothstep(.25,.5,f)*smoothstep(w-.25,w-.5,f)*smoothstep(.45,.6,h)*smoothstep(3.1,2.9,h)*step(.28,r); if(m<.05) discard; vec3 c=mix(vec3(1.,.72,.42),vec3(.92,.95,1.),step(.68,r))*(.5+1.1*fract(r*17.))*(.7+.6*vno(vec2(s*1.7,h*2.))); gl_FragColor=vec4(c*lampE(vWpos+vN*1.6,vec3(0.,0.,1.))*1.15*m,1.); }');
  const g = new THREE.IcosahedronGeometry(1, 2), tree = new THREE.InstancedMesh(g, leaf, TREES), wallG = new THREE.PlaneGeometry(110, 3.2), walls = [0, 1].map(() => new THREE.Mesh(wallG, band)), scene = new THREE.Scene(), M = new THREE.Matrix4(), box = new WeakMap(), V = new THREE.Vector3(), B = new THREE.Box3(); tree.frustumCulled = false; tree.count = 0; scene.add(tree, ...walls); for (const q of walls) { q.visible = false; q.matrixAutoUpdate = false; }
  return { scene, things: [tree, walls[0]], dispose() { g.dispose(); wallG.dispose(); leaf.dispose(); band.dispose(); tree.dispose(); },
    /** Lists the crowns around (x, y) and puts the shops where the houses stand. Returns whether there is anything to draw. */
    list(x, y) {
      let n = 0; if (CROWNS.uCrown.value.w > 0.3) for (let k = 0; k < CASTS.length && n < TREES; k += 2) { const o = CASTS[k], a = o.geometry?.attributes; if (!o.isInstancedMesh || !a?.tin || !a.sea) continue; let q = box.get(a.position); if (!q) { B.makeEmpty(); for (let i = 0; i < a.position.count; i += 3) B.expandByPoint(V.fromBufferAttribute(a.position, i)); q = [(B.min.x + B.max.x) / 2, (B.min.y + B.max.y) / 2, (B.min.z + B.max.z) / 2, (B.max.x - B.min.x) * 0.44, (B.max.y - B.min.y) * 0.44, (B.max.z - B.min.z) * 0.46]; box.set(a.position, q); }
        const A = o.instanceMatrix.array, w = o.matrixWorld; for (let i = 0; i < o.count && n < TREES; i++) { const d = Math.hypot(A[i * 16 + 12] + w.elements[12] - x, A[i * 16 + 13] + w.elements[13] - y); if (d > NEAR) continue; M.fromArray(A, i * 16).premultiply(w); M.multiply(new THREE.Matrix4().makeScale(q[3], q[4], q[5]).setPosition(q[0], q[1], q[2])); tree.setMatrixAt(n++, M); } }
      tree.count = n; tree.instanceMatrix.needsUpdate = true; const S = W.uEnvS.value, P = W.uEnvP.value, lit = W.uDark.value > 0.25 && S.z > 0 && S.z + S.w < 48 && P.x < 1e8; walls.forEach((q, i) => { q.visible = lit; if (!lit) return; const s = i ? -1 : 1, d = (i ? S.w : S.z) - 0.12, nx = -S.x * s, ny = -S.y * s, o = (x - P.x) * -S.y + (y - P.y) * S.x; q.matrix.makeBasis(V.set(-ny, nx, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(nx, ny, 0)).setPosition(P.x + S.x * s * d - S.y * o, P.y + S.y * s * d + S.x * o, 1.6); q.matrixWorldNeedsUpdate = true; }); return n > 0 || lit; } };
}

/** The last steps of a flow: how much of the new goes over what is there with step i of n, so that all shares come out even and the last step leaves nothing of the old. */
export const share = (i, n) => 1 / (n - i);
/** Lays one side of a panorama over the same side of another, point on point. */
export const FLOW = { vertexShader: 'varying vec2 q; void main(){ q=position.xy; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform samplerCube uNew; uniform float uK; uniform int uSide; varying vec2 q; void main(){ vec3 d=uSide==0?vec3(1.,-q.y,-q.x):uSide==1?vec3(-1.,-q.y,q.x):uSide==2?vec3(q.x,1.,q.y):uSide==3?vec3(q.x,-1.,-q.y):uSide==4?vec3(q.x,-q.y,1.):vec3(-q.x,-q.y,-1.); gl_FragColor=vec4(textureLod(uNew,d,0.).rgb,uK); }' };

export function createCube({ low, sky, city, looks }) {
  const EYE = 2.6, S = low ? 128 : 256, make = () => new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), shown = make(), next = make(), FLOWS = 12, eyes = new THREE.CubeCamera(0.5, 6000, next), at = new THREE.Vector4(1e9, 0, EYE, Math.log2(S) - 1), done = new THREE.Vector4(1e9, 0, 0, 0);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({ uniforms: { ...W, ...FAR }, vertexShader: 'varying vec3 vWpos; void main(){ vWpos=(modelMatrix*vec4(position,1.)).xyz; /*hill:level*/gl_Position=projectionMatrix*viewMatrix*vec4(vWpos,1.); }', fragmentShader: HEAD + GLSL_FAR + 'void main(){ vec3 walk1=vec3(0.); float street=0.; vec3 g=mix(vec3(.15,.148,.145),vec3(.72,.75,.80),uSnow*.45); if(uEnvS.z>0.&&uEnvS.z+uEnvS.w<48.){ vec2 d=vWpos.xy-uEnvP.xy; float o=dot(d,uEnvS.xy), e=min(uEnvS.z-o,uEnvS.w+o), wide=clamp((uEnvS.z+uEnvS.w)*.21,2.6,5.5), near=1.-smoothstep(45.,75.,length(d)); street=near*step(-1.,e); walk1=mix(vec3(.098,.097,.094),vec3(.245,.236,.218)*(.9+.2*vno(vWpos.xy*.7)),smoothstep(wide+.15,wide-.15,e)); walk1=mix(walk1*(1.-.35*uWet),vec3(.72,.75,.80),uSnow*smoothstep(wide+.6,wide-.6,e)*.75+uSnow*.2); } if(uShoreB.z>1.){ g=mix(farTone(vWpos.xy).rgb,vec3(.035,.045,.045),smoothstep(-4.,4.,farWater(vWpos.xy))); } g=mix(g,walk1,street); gl_FragColor=vec4(g*(uSunE*max(uSunV.z,0.)*sunVis(vWpos,vec3(0.,0.,1.))+volE(vWpos,vec3(0.,0.,1.))+lampE(vWpos,vec3(0.,0.,1.)))*.3183,1.); }' })), ground = new THREE.Scene(); plate.frustumCulled = false; ground.add(plate);
  const over = new THREE.Scene(), flowM = new THREE.ShaderMaterial({ ...FLOW, uniforms: { uNew: { value: next.texture }, uK: { value: 1 }, uSide: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false }), sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flowM), flat = new THREE.Camera(), from = new THREE.Vector4(), tone = new THREE.Color(); sheet.frustumCulled = false; over.add(sheet);
  let side = -1, flow = -1, key = '', room = null, coords = false, crowd = null, some = 0, ticks = 0, since = -99, bare = false, lx = 1e9, ly = 0, leapt = false, green = null, rich = false;
  // a room with rows of tubes: what metal and tiles reflect inside a station
  function makeRoom() { const s = new THREE.Scene(), b = (w, d, h, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b(20, 10, 5, 0, 0, 1, 0x3a3732); for (let i = -4; i <= 4; i++) for (const y of [-2.4, 2.4]) b(1.4, 0.12, 0.04, i * 2.1, y, 3.3, 0xfff4e0, 9); return s; }
  function face(r, i, target, inside) {
    const cam = eyes.children[i]; target.texture.generateMipmaps = i === 5; r.setRenderTarget(target, i); r.clear(true, true, false);
    if (inside) { r.render(room ||= makeRoom(), cam); return; } r.render(sky.probe, cam); r.render(ground, cam);
    if (city.mirror(cam, at, looks.cheap, api.wide)) r.render(city.shadowScene, cam); if (some && i !== 4) r.render(crowd.scene, cam); if (rich) r.render(green.scene, cam);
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
      const kk = `${inside ? 'in' : k}`, moved = Math.hypot(eye.x - done.x, eye.y - done.y); if (flow >= 0 && !now) { pour(r, false); return; } if (side < 0) { if (kk === key && (inside || moved < (low ? 12 : 9))) return; if (!inside && !now && moved < 60 && !bare && !leapt && ticks - since < 25) return; side = 0; leapt = false; key = kk; if (inside) at.set(0, 0, 0, at.w); else { at.set(eye.x, eye.y, eye.z < 8 ? EYE : eye.z + 1, at.w); crowd ||= bodies(); const may = api.may(crowd.scene.children[0], crowd.scene.children[0].material, crowd.scene); bare = crowd.noted < 0 || moved > 60; some = bare || !may ? 0 : crowd.list(at.x, at.y); green ||= street(); { let ok = true; for (const o of green.things) ok = api.may(o, o.material, green.scene) && ok; rich = ok && green.list(at.x, at.y); } if (bare) { crowd.note(eye.x, eye.y); since = ticks; } } eyes.position.set(at.x, at.y, inside ? 0.6 : at.z); eyes.updateMatrixWorld(true); }
      const all = now || moved > 60 || inside || done.x > 1e8, was = r.getClearColor(tone), wa = r.getClearAlpha(); r.setClearColor(0x000000, 1); plate.position.set(at.x, at.y, 0); plate.updateMatrixWorld();
      do { face(r, side, next, inside); side++; } while (all && side < 6); r.setClearColor(was, wa);
      if (side >= 6) { side = -1; W.uEnvC.value = shown.texture; flow = 0; from.copy(W.uEnvP.value); done.copy(at); if (inside) done.x = 1e9; if (all) pour(r, true); }
    },
    first() { W.uEnvC.value = shown.texture; }, reset() { key = ''; bare = true; }, dispose() { shown.dispose(); next.dispose(); flowM.dispose(); sheet.geometry.dispose(); flow = -1; crowd?.dispose(); crowd = null; green?.dispose(); green = null; rich = false; some = 0; done.x = 1e9; side = -1; key = ''; coords = false; },
  };
  return api;
}
