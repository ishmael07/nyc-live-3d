// A hydrant that a car has torn off: water stands over the hole, six to eight metres high, falls in a ring, blows with the wind, and after a minute and a half dies down to nothing. Every drop knows its whole way, so the shader alone moves them; one draw call.
import * as THREE from 'three';
import { plan, UNDER } from '../sheds.js';
const { max, hypot } = Math, G = 9.81;
export const LAST = 90, FADE = 10, SPEED = 12;
/** How strong it is t seconds after the blow: 0 .. 1. */
export const force = (t) => (t < 0 ? 0 : t < 0.25 ? t / 0.25 : t < LAST ? 1 : t < LAST + FADE ? (1 - (t - LAST) / FADE) ** 1.5 : 0);
/** Where water that goes up from (x, y) at height z meets the planks of a sidewalk shed, metres over z; 1e3 under the open sky. */
export function roofOver(streets, x, y, z) { for (const c of streets.around?.(x, y, 26) || []) { const S = c?.sheds || []; for (let k = 0; k < S.length; k += 4) { const P = plan(S[k], S[k + 1], S[k + 2], S[k + 3], streets.kerb); if (!P) continue; const dx = x - S[k], dy = y - S[k + 1], t = dx * P.ux + dy * P.uy, q = dx * P.nx + dy * P.ny; if (t > -0.1 && t < P.L + 0.1 && q > 0.05 && q < P.depth + 0.32) return UNDER - z; } } return 1e3; }
/** The highest drop: with the air it comes to three quarters of v v / 2 g. */
export const height = (k) => (0.92 * (SPEED * k) ** 2) / (2 * G);
export function createJet({ group, low, env, wind }) {
  const n = low ? 90 : 260, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const S = new Float32Array(n * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { S[i * 4] = r(); S[i * 4 + 1] = r(); S[i * 4 + 2] = r(); S[i * 4 + 3] = i / n; } g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n;
  const U = { uAt: { value: new THREE.Vector4() }, uT: { value: 0 }, uK: { value: 0 }, uAir: { value: new THREE.Vector2() }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uTo: { value: new THREE.Vector3(0, 0, 1) }, uRoof: { value: 1e3 }, uDots: { value: low ? 7 : 11 } };
  const mat = new THREE.ShaderMaterial({ name: 'hydrant', transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec4 seed; uniform vec4 uAt; uniform float uT,uK,uRoof; uniform vec2 uAir; varying vec2 vU; varying float vA,vR,vH,vL,vT; varying vec3 vW;
void main(){
  float kind=seed.w, mist=step(.86,kind), ring=step(.68,kind)*(1.-mist), v=${SPEED.toFixed(1)}*uK*(.62+.38*sqrt(seed.y)), stop=uRoof*20.8<v*v*.98?(v-sqrt(v*v-20.8*uRoof))/10.4:9. /* s: then it hits the planks over it */, life=mist>.5?2.6:ring>.5?.55:stop<9.?stop+sqrt(uRoof/5.2):2.*v/9.81*.93, age=fract(uT/max(life,.05)+seed.x), t=age*life, a=seed.z*6.2832+floor(uT/max(life,.05)+seed.x)*2.4;
  vec2 d=vec2(cos(a),sin(a)); float out0=mix(.16,.62,seed.x*seed.x)*(1.+.5*uK); vec3 p,q; float w,l;
  if(ring>.5){ float R=.35+1.5*seed.y*uK+.25*seed.x; p=vec3(d*(R+t*1.1),2.1*t*(.5+seed.x)-4.905*t*t); q=vec3(d*1.1,2.1*(.5+seed.x)-9.81*t); w=.014+.05*t; l=1.+.9*length(q); vA=.34*(1.-age); }
  else if(mist>.5){ p=vec3(d*(.3+.8*age)+uAir*t*.55,(1.2+4.2*seed.y)*uK+.5*sin(t*2.+a)-1.1*t); q=vec3(0.,0.,1.); w=.5+1.0*age; l=1.; vA=.085*sin(3.14159*age); p.z=min(p.z,uRoof-.35); }
  else { if(t<stop){ p=vec3(d*out0*t+uAir*t*t*.22,v*t-5.2*t*t); q=vec3(d*out0+uAir*t*.44,v-10.4*t); } else { float s=t-stop, far=1.1+2.6*seed.y; p=vec3(d*(out0*stop+far*s),uRoof-5.2*s*s); q=vec3(d*far,-10.4*s); } /* spread out under the planks, it rains down from them */ w=.05+.12*age+.05*seed.x; l=2.2+.42*length(q); vA=.5*(1.-.6*smoothstep(.15,.6,age))*smoothstep(0.,.03,age)*(1.-smoothstep(.93,1.,age)); }
  p.z=max(p.z,-.0)+.03; vW=vec3(uAt.xy+p.xy,uAt.z+p.z); vec4 e=viewMatrix*vec4(vW,1.); vec3 b=(viewMatrix*vec4(q,0.)).xyz; vec2 dir=length(b.xy)>.02?normalize(b.xy):vec2(0.,1.); if(mist>.5) dir=vec2(cos(a),sin(a)); float across=max(w,-e.z*.0012);
  vec2 lay=dir*position.y*across*l+vec2(dir.y,-dir.x)*position.x*across; e.xy+=lay; vH=p.z+lay.y; vU=position.xy; vR=seed.x*17.+floor(uT/max(life,.05)+seed.x)*.37; vL=l; vT=age*9.; /* threads belong to their drop and run along it: no new pattern in every picture */ vA*=uK>0.?1.:0.; { float big=across/max(-e.z,.05); vA*=smoothstep(.25,.9,-e.z)*(mist>.5?1.:1.-.9*smoothstep(.035,.12,big)); } /* right before the lens a drop is out of focus: no white blob with holes in it */ if(mist>.5) vR=-1.;
  /*hill:stand uAt.xy*/gl_Position=projectionMatrix*e; }`,
    fragmentShader: `uniform vec3 uSky,uSun; uniform float uDots; varying vec2 vU; varying float vA,vR,vH,vL,vT; varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ float r=dot(vU,vU); if(r>1.) discard; float body=1.-r, a=vA*body; if(vR>=0.){ float g=n(vec2(vU.x*uDots*.236+vR*5.,vU.y*vL*.55+vR)), f=n(vec2(vU.x*uDots*.636+vR*3.1,vU.y*vL*uDots*.236+vR*2.+vT)); a*=smoothstep(.30,.85,g*.55+f*.55+body*.3-.1); a=min(1.,a*2.); } /* torn into threads along the way it flies */ else a*=smoothstep(0.,.7,vH); /* mist thins out towards the ground instead of being cut by it */
  vec3 V=normalize(cameraPosition-vW); gl_FragColor=vec4(uSky*(.92+.16*body)+uSun,a); if(a<.004) discard; }` });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'hydrant'; mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.visible = false; group.add(mesh); const air = [0, 0]; let on = null, t = 0;
  return {
    mesh, U, get on() { return on; }, get t() { return t; }, open(o) { on = { x: o.x, y: o.y, z: o.z, roof: o.roof ?? 1e3 }; U.uRoof.value = on.roof; t = 0; }, stop() { on = null; mesh.visible = false; },
    /** How strong at this height over the hole a body is pushed up, N, at most 750. */
    push(dz, off) { const k = on ? force(t) : 0, top = on ? Math.min(height(k), on.roof) : 0; if (!k || off > 0.55 || dz > top || dz < -0.3) return 0; return 750 * k * (1 - max(0, dz) / top) * (1 - off / 0.55) ** 0.5; },
    update(dt, x, y) {
      if (!on) return 0; t += dt; const k = force(t); if (k <= 0 && t > 1 || hypot(on.x - x, on.y - y) > 160) { this.stop(); return 0; } mesh.visible = true; U.uAt.value.set(on.x, on.y, on.z, 0); U.uT.value = t % 1000; U.uK.value = k * (0.97 + 0.03 * Math.sin(t * 9.1)); wind.at(on.x, on.y, air); U.uAir.value.set(air[0], air[1]);
      const e = env || {}, sky = e.skyColor, sun = max(0, e.sunIntensity || 0), night = e.night || 0; if (sky) { const l = 0.65 * (0.3 * sky.r + 0.6 * sky.g + 0.1 * sky.b), c = U.uSky.value; c.setRGB(0.56 * (0.35 * sky.r + l), 0.58 * (0.35 * sky.g + l), 0.6 * (0.35 * sky.b + l)).addScalar(0.02 + 0.05 * night); } /* foam is white: it gathers light from everywhere, not only the blue from above */ U.uSun.value.setRGB(1, 0.96, 0.9).multiplyScalar(sun * 0.084); return k;
    },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}
