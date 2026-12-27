// One picture over another while the map changes from its far world to the near one and back. The picture on top is a copy of the canvas; when the camera moves meanwhile it goes with the ground, so that streets lie on streets and nothing is seen twice.
import * as THREE from 'three';

const VERT = 'varying vec2 q; void main(){ q=position.xy; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }';
const FRAG = `varying vec2 q; uniform sampler2D t; uniform mat4 uInv, uWas; uniform vec4 uK; // uK: how far gone 0..1, from the middle outwards 0|1, how far the middle reaches (metres), height of the ground
void main(){ vec4 a=uInv*vec4(q,-1.,1.), b=uInv*vec4(q,.9,1.); vec3 A=a.xyz/a.w, D=b.xyz/b.w-A; float s=D.z<-1e-5?(uK.w-A.z)/D.z:-1.; vec3 g=A+D*(s>0.?s:1e5); vec4 w=uWas*vec4(g,1.); vec2 uv=w.xy/w.w*.5+.5; if(w.w<=0.||uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) discard;
  float d=min(1.,length(g.xy)/uK.z), k=mix(1.-smoothstep(0.,1.,uK.x),smoothstep(0.,.35,d+.35-uK.x*1.35),uK.y); if(k<=0.) discard; gl_FragColor=vec4(texture2D(t,uv).rgb,k); }`;
export function createVeil() {
  const u = { t: { value: null }, uInv: { value: new THREE.Matrix4() }, uWas: { value: new THREE.Matrix4() }, uK: { value: new THREE.Vector4(0, 0, 300, 0) } }, mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(), cam = new THREE.Camera(), was = new THREE.Matrix4(), T = new THREE.Matrix4(); mesh.frustumCulled = false; scene.add(mesh); let tex = null, held = false;
  return {
    get held() { return held; }, bytes: () => (tex ? tex.image.width * tex.image.height * 4 : 0),
    /** Keeps what is on the canvas now. M: the matrix it was drawn with. */
    take(r, M) {
      const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (!tex || tex.image.width !== w || tex.image.height !== h) { tex?.dispose(); tex = new THREE.FramebufferTexture(w, h); tex.minFilter = tex.magFilter = THREE.LinearFilter; }
      r.resetState(); r.setRenderTarget(null); r.copyFramebufferToTexture(tex); r.resetState(); was.copy(M); u.t.value = tex; held = true;
    },
    /** Lays it over the canvas. k: 0 all of it, 1 nothing. at: { x, y, z } the middle, reach: how far one sees, metres; spread: it goes from the middle outwards instead of everywhere at once. */
    draw(r, M, k, at, reach, spread) {
      if (!held) return; T.makeTranslation(at.x, at.y, 0); u.uInv.value.multiplyMatrices(M, T).invert(); u.uWas.value.multiplyMatrices(was, T); u.uK.value.set(k, spread ? 1 : 0, reach, at.z || 0); r.resetState(); r.setRenderTarget(null); const c = r.autoClear; r.autoClear = false; r.render(scene, cam); r.autoClear = c; r.resetState();
    },
    drop() { held = false; tex?.dispose(); tex = null; u.t.value = null; }, dispose() { this.drop(); mat.dispose(); geo.dispose(); },
  };
}
