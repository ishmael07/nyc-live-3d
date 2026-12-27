// Breath in the cold: a small cloud before the mouth of whoever is near. It hangs in the light it stands in (gfx/steam.js): hardly to be seen with the sun behind you, glowing against it and under a lamp.
// One draw call. The balls of a breath move by themselves on the card; here only the place and the moment of each breath are written, a few numbers every few seconds.
import * as THREE from 'three';
import { degrees } from '../play/folk/here.js';
import { BALLF, BALLV, ballUniforms, litSteam, seeRoom, withRoom } from './steam.js';
import { year } from '../../year.js';

const BALLS = 4, clamp = (x) => Math.max(0, Math.min(1, x));
/** How much of a breath one sees, 0 to 1. c: degrees Celsius; damp: how damp the air is, 0 to 1. */
export const seen = (c, damp = 0) => clamp((9 + 3 * damp - c) / 9);
/** How long one breath takes, in seconds: standing, walking, running. */
export const pace = (v) => (v > 2.4 ? 1.7 : v > 0.3 ? 3 : 3.9);
/** indoors: is the player in a warm room? temp (also to be set later): the temperature in degrees Celsius, if somebody knows better than the calendar. */
export function createBreath({ low, me, people, view, indoors = () => false, temp = null }) {
  seeRoom(view.parts?.RT); // everything that floats asks there how far the walls are
  const N = low ? 6 : 15, FAR = low ? 12 : 24, at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4, false, BALLS), go = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4, false, BALLS), slots = Array.from({ length: N }, () => ({ p: null, next: 0 })), group = new THREE.Group(); let look = 0, k = 0;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', at); g.setAttribute('go', go); g.instanceCount = N * BALLS;
  // at: the mouth when the breath began, and that moment | go: how he walks, how much of it one sees, and a number of his own; its whole part is how fast he breathes, in tenths of a second
  const mat = litSteam(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: low ? {} : { ROOM: 1 }, uniforms: { ...ballUniforms(), uT: { value: 0 }, uC: { value: new THREE.Color() } }, vertexShader: `attribute vec4 at, go; uniform float uT; ${BALLV}
    void main(){ float vA, vS; float j=float(gl_InstanceID%${BALLS}), T=floor(go.w)*.1, r=fract(go.w), t0=j*T*.085, u=uT-at.w-t0; vec3 p=at.xyz; vA=0.; vS=r*40.+j*2.3; gTurn=vec2(cos(vS*2.7+u*.5),sin(vS*2.7+u*.5)); vec2 f=vec2(cos(r*6.2831853),sin(r*6.2831853)); vec4 v=vec4(0.,0.,2.,1.);
      if(u>0.&&u<1.5&&go.z>.01){ vec2 h=normalize(go.xy+1e-6); float sp=length(go.xy), q=1.-exp(-2.4*u); p+=vec3(go.xy*(t0+q*.38),0.)+vec3(h*(.05+(.42-.05*j)*q),-.06*q+.06*u*u)+vec3(f*.03+vec2(.10,-.04)*u,.02*sin(vS))*u; v=viewMatrix*vec4(p,1.); v.xy+=mat2(gTurn.x,gTurn.y,-gTurn.y,gTurn.x)*position.xy*(.052+.24*(1.-exp(-2.1*u)))*(1.+.15*sin(vS*3.)); vA=go.z*smoothstep(0.,.24,u)*(1.-u/1.5)*(1.-u/1.5)*(.24-.03*j)*smoothstep(.45,1.1,-v.z); }
      vU=ballAt(position.xy,vS); vF=vec4(vA,.04+.26*max(u,0.),-v.z,${low ? '1.' : '.10'});
      /*hill:stand*/gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform vec3 uC; ${BALLF} void main(){ vec2 b=ballOf(); gl_FragColor=vec4(uC,b.y); gl_FragColor.rgb*=b.x; }` })), mesh = withRoom(new THREE.Mesh(g, mat)); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.visible = false; group.add(mesh);
  const far = (p) => { const c = view.cam.position; return Math.hypot(p.x - c.x, p.y - c.y); }, there = (p, t) => p === me || (!p.dead && t - (p.at ?? -9) < 1 && far(p) < FAR * 1.15), sits = (p) => !!people.moves?.[p.move]?.sit;
  function find(t) { // who came near takes a free place, the nearest first
    for (const s of slots) if (s.p && s.p !== me && !there(s.p, t)) s.p = null;
    for (const s of slots) { if (s.p) continue; let best = null, d = FAR; for (let q = 0; q < 2; q++) for (const p of q ? people.scenes.list : people.walkers.list) { const e = far(p); if (e < d && there(p, t) && !slots.some((o) => o.p === p)) { d = e; best = p; } } if (!best) return; s.p = best; s.next = t + Math.random() * 3; }
  }
  const api = {
    group, slots, temp, get strength() { return k; },
    update({ t, dt, env }, inside) {
      if (inside || indoors()) { mesh.visible = false; return; } if ((look -= dt) < 0) { look = 0.3; const w = view.weather, month = year.month, hour = people.walkers?.clock ?? (env?.night > 0.5 ? 22 : 13); k = seen(api.temp ? api.temp() : (degrees(month, hour, w) - 32) / 1.8, w.rain * 0.6 + (w.fog || 0)); if (k > 0.02) { slots[0].p = me; find(t); } }
      mesh.visible = k > 0.02; if (!mesh.visible) return; mat.uniforms.uT.value = t; let dirty = false;
      for (let i = 0; i < N; i++) { const s = slots[i], p = s.p; if (!p || t < s.next) continue; const v = Math.abs(p.speed || 0), T = pace(v), r = (p.r ?? 0.37) % 1; s.next = t + T * (0.9 + 0.2 * Math.random()); const hush = (p.gone || 0) > 0.5 || p.bag === 1 || (p === me && (me.seat || me.first)), h = p === me ? people.own?.h ?? 1 : p.h || 1, a = p.heading, c = Math.cos(a), q = Math.sin(a), z = p.z + 1.585 * h - (p !== me && sits(p) ? 0.42 : 0);
        at.setXYZW(i, p.x + c * 0.1, p.y + q * 0.1, z, t); go.setXYZW(i, c * Math.max(v, 0.02), q * Math.max(v, 0.02), hush ? 0 : k * (0.75 + 0.25 * r), Math.round(T * 10) + Math.min(0.99, r)); dirty = true; }
      if (dirty) at.needsUpdate = go.needsUpdate = true;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
  return api;
}
