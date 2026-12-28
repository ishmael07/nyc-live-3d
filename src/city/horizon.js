// The sky over the horizon of the map: the haze of the city that lies far off goes on in it, golden towards a low sun, dull over Midtown at night, and gives way to the blue above. MapLibre's own sky knows no direction; this one is painted over it, and only when it is in the picture.
import * as THREE from 'three';
import { AIR } from '../air.js';

export const SKY_VS = /* glsl */ `varying vec3 vD; uniform float uSunk; void main(){ vD=position; if(vD.z<-.5) vD=vec3(position.xy,-uSunk); vec4 p=projectionMatrix*vec4(modelMatrix[3].xyz+vD*modelMatrix[0][0],1.); /*hill:none*/gl_Position=vec4(p.xy,0.,p.w); }`; // no far end of the map's picture may cut it off
export const SKY_FS = /* glsl */ `varying vec3 vD; uniform vec4 uAirH, uAirT; uniform vec3 uAirC, uAirS, uAirU;
void main(){ vec3 v=normalize(vD); float e=max(v.z,0.), s=max(dot(v.xy,uAirH.zw),0.); s*=s*s;
  vec3 c=mix(mix(mix(uAirC,uAirU,1.-exp(-e*12.)),uAirT.rgb,1.-exp(-e*e*8.)),uAirS,s*exp(-e*uAirT.w)); // the heights at which the colours were taken: see HOURS in src/air.js
  gl_FragColor=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.); }`;
export function createHorizon(group) {
  const N = 48, rows = [-1, 0, 0.04, 0.09, 0.18, 0.34, 0.6, 1], p = [], ix = []; rows.forEach((z, j) => { const r = z < 0 ? 1 : Math.sqrt(1 - z * z); for (let i = 0; i <= N; i++) { const a = (i / N) * 2 * Math.PI; p.push(Math.cos(a) * r, Math.sin(a) * r, z); if (j && i < N) { const k = j * (N + 1) + i, q = k - N - 1; ix.push(q, q + 1, k, k, q + 1, k + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const U = { ...AIR, uSunk: { value: 0.01 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -1001; m.visible = false; group.add(m);
  /** eye: where the camera is; reach: how far the sheet of air over the ground goes, on which this one stands. */
  return { mesh: m, update(eye, reach, on) { m.visible = on; if (!on) return; m.position.set(eye.x, eye.y, eye.z); m.scale.setScalar(Math.max(500, eye.z * 4)); U.uSunk.value = Math.max(2e-4, (eye.z / reach) * 1.1); } };
}
