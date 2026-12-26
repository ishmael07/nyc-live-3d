// Lamps one sees from far away at night, as on the cables of the bridges: one draw call for all of them. From near a small ball of light with a soft halo; far away a point that
// keeps its size on the screen and pales only slowly, as light does that has to come through a mile of clear winter air.
import * as THREE from 'three';
import { W } from '../shade.js';

let mat = null, lofty = null;
function material(high) {
  if (high) { if (lofty) return lofty; const a = material(false); return (lofty = new THREE.ShaderMaterial({ name: 'far lamps, over the sea', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: a.uniforms, vertexShader: a.vertexShader.replace('float d=distance(c,uEyeW)', 'c.z-=hillAt(c.xy); float d=distance(c,uEyeW)'), fragmentShader: a.fragmentShader })); }
  return (mat ||= new THREE.ShaderMaterial({
    name: 'far lamps', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uHaze: W.uHaze, uHazeK: W.uHazeK, uEyeW: W.uEyeW, uDark: W.uDark, uTime: W.uTime, uRain: W.uRain },
    vertexShader: `attribute vec4 aL; attribute vec4 aC; uniform vec3 uEyeW; uniform vec4 uHazeK; uniform float uDark, uRain; varying vec2 vQ; varying vec3 vC; varying vec2 vK;
      void main(){ vec3 c=(modelMatrix*vec4(aL.xyz,1.)).xyz; float d=distance(c,uEyeW), t=max(0.,(d-uHazeK.x)*uHazeK.y)*.5, clear=exp(-t*sqrt(t)-t*.35); vec4 m=viewMatrix*vec4(c,1.); m.xyz*=1.-min(.5,.9/max(d,1.));
        float px=max(-m.z,.1)*2./(projectionMatrix[1][1]*540.), R=max(aL.w*(1.+uRain),px*1.7); vK=vec2(clamp(aL.w*.24/R,.02,1.),clamp(aL.w*.24/max(aL.w,px*1.7),.02,1.)); // vK: how much of the sprite the lamp itself fills; the same without the wider halo that rain gives it, for only the distance makes a point of a lamp: in rain every one was a fat white ball
        float on=aC.a<0.?max(uDark,.42):uDark; vC=aC.rgb*abs(aC.a)*on*clear*mix(.55,1.,smoothstep(1600.,60.,d)); vQ=position.xy; /*hill:stand c.xy*/gl_Position=on<.02?vec4(2.,2.,2.,1.):projectionMatrix*(m+vec4(position.xy*R,0.,0.)); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec2 vK; void main(){ float r=length(vQ); if(r>1.) discard; float e=1.-r, far=smoothstep(.16,.05,vK.y), ball=smoothstep(vK.x,vK.x*.55,r)*6.+e*e*e*.22/(.35+r*3.), pt=exp(-r*r*4.5)*2.2; gl_FragColor=vec4(vC*mix(ball,pt,far)*smoothstep(1.,.85,r),1.); }`,
  }));
}
/** list: x, y, z, size of the halo in metres, red, green, blue, strength for every lamp. A strength below 0: it burns by day as well. high: z counts from the sea (levels/true.js). */
export function lamps(list, name, high = false) {
  const n = list.length / 8, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), c = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { a[i * 4 + k] = list[i * 8 + k]; c[i * 4 + k] = list[i * 8 + 4 + k]; }
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, material(high)); m.name = name; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.userData.cast = 0; m.renderOrder = 7; return m;
}
export const dark = () => W.uDark.value > 0.02;
