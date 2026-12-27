// The names of the streets lie on the ground in the map: the houses stand on top of them. The walk draws its own ground over them. So they are painted alone on the empty canvas first, kept, and laid back onto the finished picture where one really sees the ground: not over houses, cars and crowns.
import * as THREE from 'three';

const VERT = 'varying vec2 q; void main(){ q=position.xy; /*hill:none*/gl_Position=vec4(position.xy,0.,1.); }';
const FRAG = `varying vec2 q; uniform sampler2D t, tD; uniform mat4 uInv; uniform vec4 uK; // uK: the part of the depth picture that is filled, x and y; 1: hide them behind what stands on the ground
void main(){ vec4 c=texture2D(t,q*.5+.5); if(c.a<.004) discard; vec4 n=uInv*vec4(q,-1.,1.), f=uInv*vec4(q,.9,1.); if(f.z/f.w>=n.z/n.w) discard; /* the sky */
  if(uK.z>.5){ float d=texture2D(tD,(q*.5+.5)*uK.xy).r; vec4 w=uInv*vec4(q,d*2.-1.,1.); c*=1.-smoothstep(.7,1.3,w.z/w.w); } gl_FragColor=c; }`;
export function createNames() {
  const u = { t: { value: null }, tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uK: { value: new THREE.Vector4(1, 1, 1, 0) } }, mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh); let tex = null, held = false;
  return {
    /** Before the walk is drawn: what is on the canvas now are the names and nothing else. */
    take(r) { const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (!tex || tex.image.width !== w || tex.image.height !== h) { tex?.dispose(); tex = new THREE.FramebufferTexture(w, h); } r.resetState(); r.setRenderTarget(null); r.copyFramebufferToTexture(tex); r.resetState(); held = true; },
    /** After it. rt: the walk's own picture with its depth, drawn: how many points of it are filled, flat: does the ground count as height 0 here? */
    draw(r, cam3, rt, drawn, flat) {
      if (!held) return; held = false; u.t.value = tex; u.tD.value = rt?.depthTexture || null; u.uK.value.set(rt ? drawn[0] / rt.width : 1, rt ? drawn[1] / rt.height : 1, flat && rt?.depthTexture ? 1 : 0, 0); u.uInv.value.multiplyMatrices(cam3.matrixWorld, cam3.projectionMatrixInverse); r.resetState(); r.setRenderTarget(null); const c = r.autoClear; r.autoClear = false; r.render(scene, cam); r.autoClear = c; r.resetState();
    },
    drop() { held = false; tex?.dispose(); tex = null; u.t.value = u.tD.value = null; }, dispose() { this.drop(); mat.dispose(); geo.dispose(); },
  };
}
