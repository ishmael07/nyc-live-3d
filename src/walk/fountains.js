// The fountains in the round basins of the parks. The water of a basin is in the city's map, so its middle and its width come from there; here are the stone round it and the water that jumps.
// They run from the middle of April to the end of October. In winter the basins are let out and one sees their floor: that is how the parks department keeps them.
// A jet is a ribbon along the path a drop takes (its own weight and the wind, nothing else), always turned to the eye. Streaks run along it with the water and it tears into drops towards the end. All jets are one mesh and one call.
import * as THREE from 'three';
import { litSteam } from './gfx/steam.js';
import { W } from './shade.js';
import { Mason, material, surface, sculpt, carver } from './icons/kit.js';

const { PI, sqrt, sin, cos, hypot, min, max } = Math, TAU = PI * 2, KERB = 0.15, POOL = -0.28, NEAR = 170, SEG = 13;
/** at: middle of the basin in metres, r: its half width, both measured in public/data/map/basemap.pmtiles; jets: which water it has. */
export const FOUNTAINS = [
  { name: 'Washington Square', at: [-1471.9, -1021.6], r: 11.66, stone: '#a39c90', jets: 'plume', top: 5.2 },
  { name: 'Madison Square', at: [-654.8, 289.3], r: 7.11, stone: '#8f8a82', jets: 'low', top: 1.3 },
  { name: 'Bowling Green', at: [-2838.3, -3897.5], r: 6.75, stone: '#98938a', jets: 'plume', top: 4.2 },
  { name: 'Bethesda Terrace', at: [773.1, 3821], r: 14.12, stone: '#b3a489', jets: 'angel' },
];
/** Is the water on, on this day of the year? 105 = 15 April, 304 = 31 October. */
export const runs = (day) => day >= 105 && day < 305;
/** How long a drop is under way that leaves with w m/s upwards from h metres above the pool. */
export const flight = (w, h, g = 9.81) => (w + sqrt(w * w + 2 * g * max(0, h))) / g;

/** All ribbons of a fountain: [x, y, z, number, vx, vy, vz, half width in metres]. few: half as many (phones). */
export function jetsOf(f, few = false) {
  const o = [], [X, Y] = f.at, put = (x, y, z, vx, vy, vz, w) => o.push(X + x, Y + y, z, (o.length / 8) % 997, vx, vy, vz, w), up = (h) => sqrt(2 * 9.81 * h), k = few ? 2 : 1; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (f.jets === 'plume') { // a thick one in the middle that falls back on itself, and a ring of thin ones that lean inwards
    for (let i = 0; i < 26; i += k) { const a = rnd() * TAU, e = rnd(), h = f.top * (1 - 0.62 * e - 0.1 * rnd()), t = flight(up(h), 0.2), d = (0.2 + 1.5 * e) / t; put(cos(a) * 0.12, sin(a) * 0.12, POOL + 0.2, cos(a) * d, sin(a) * d, up(h), 0.07 + 0.06 * rnd()); }
    const n = few ? 10 : 20, R = f.r * 0.42; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = f.top * 0.34, v = up(h), d = (R - 1.5) / flight(v, 0.1); put(cos(a) * R, sin(a) * R, POOL + 0.1, -cos(a) * d, -sin(a) * d, v, 0.045); }
  } else if (f.jets === 'low') for (let i = 0; i < 18; i += k) { const a = rnd() * TAU, e = rnd(), h = f.top * (1 - 0.6 * e), t = flight(up(h), 0.1); put(cos(a) * 0.3 * e, sin(a) * 0.3 * e, POOL + 0.1, (cos(a) * 0.7 * e) / t, (sin(a) * 0.7 * e) / t, up(h), 0.09); }
  else { // over the rim of the upper bowl a thin curtain that has torn: veils and threads, close together here and a gap there, never the bars of a cage
    const n = few ? 24 : 56; for (let i = 0; i < n; i++) { const a = ((i + 2.4 * rnd() + 1.3 * sin(i * 1.7)) / n) * TAU, d = 0.3 + 0.2 * rnd(); put(cos(a) * 3.02, sin(a) * 3.02, 2.98, cos(a) * d, sin(a) * d, 0.02, 0.03 + 0.24 * rnd() ** 2.2); }
  }
  return o;
}
/** The stone: a round kerb that covers the bank of the basin, its floor in winter, and what stands in it. M: Mason */
export function stoneOf(M, f, dry) {
  const n = M.near, lo = M.low, r = f.r, G = surface('fo ' + f.name, { tone: 14, kind: 'stone', c: f.stone, joint: '#6d675d', block: [1.5, 0.5], jw: 0.006, relief: 0.45, rough: 0.82, soot: 0.4 }), m = n ? (lo ? 40 : 56) : 20;
  M.use(G).turn(n ? [[r + 0.5, -0.05], [r + 0.5, 0.14], [r + 0.3, 0.14], [r + 0.3, 0.4], [r + 0.36, 0.44], [r + 0.36, 0.56], [r - 0.52, 0.56], [r - 0.52, 0.5], [r - 0.44, 0.46], [r - 0.44, POOL - KERB - 0.2]] : [[r + 0.36, 0], [r + 0.36, 0.56], [r - 0.52, 0.56], [r - 0.52, POOL - KERB]], m, {});
  if (dry) M.use(surface('fo floor', { tone: 14, kind: 'stone', c: '#77736a', joint: '#4b4841', block: [2.4, 2.4], jw: 0.012, relief: 0.6, rough: 0.9, soot: 0.7 })).turn([[r - 0.4, POOL - KERB + 0.05], [0.01, POOL - KERB + 0.09]], m, {});
  if (f.jets !== 'angel') { M.use(G).turn([[0.42, POOL - KERB], [0.42, POOL - KERB + 0.14], [0.2, POOL - KERB + 0.18], [0, POOL - KERB + 0.18]], n ? 14 : 6, {}); return; }
  // eight sides, a bowl of three metres, a drum with four small figures' niches, and the angel of dark bronze, 2.4 m
  const t = n ? (lo ? 18 : 32) : 10; M.turn([[2.1, -0.5], [2.1, 0.15], [1.75, 0.3], [1.7, 0.55], [1.25, 0.8], [1.15, 1.1], [1.15, 1.9], [1.4, 2.1]], 8, {}).turn([[1.2, 2.0], [2.0, 2.2], [2.75, 2.55], [3.0, 2.78], [3.0, 2.86], [2.72, 2.86], [2.5, 2.72]], t, { smooth: true });
  M.use(dry ? G : surface('fo bowl', { kind: 'glass', c: '#35474a', rough: 0.06 })).turn([[2.6, 2.76], [0, 2.76]], t, {}); M.use(G).turn([[1.05, 2.7], [1.05, 2.95], [0.72, 3.1], [0.6, 3.3], [0.6, 4.3], [0.78, 4.5], [0.86, 4.55], [0.86, 4.7], [0.55, 4.82], [0.42, 5.05], [0, 5.05]], n ? 16 : 8, {});
  M.use(surface('fo bronze', { kind: 'paint', c: '#4b5147', metal: 0.55, rough: 0.5 }));
  if (!n) { M.turn([[0.34, 5.0], [0.2, 6.2], [0.22, 6.7], [0, 7.25]], 6); return; }
  M.push(0, 0, 5.0, f.face ?? -2.6).figure(sculpt([ // she steps down, robe blown back, the left hand with the lily, the right one held out over the water
    ['rod', 0.02, 0.08, 0.02, 0.03, 0.03, 1.05, 0.25, 0.17], ['rod', 0.16, -0.1, 0.02, 0.05, -0.05, 1.0, 0.14, 0.16], ['rod', -0.12, 0, 0.75, -0.42, 0.02, 0.06, 0.18, 0.17], ['egg', 0.04, 0, 1.36, 0.16, 0.2, 0.32], ['egg', 0.03, 0, 1.6, 0.13, 0.22, 0.12], ['rod', 0.04, 0, 1.64, 0.07, 0, 1.92, 0.095, 0.085], ['egg', 0.1, 0, 2.03, 0.135, 0.12, 0.165], ['egg', 0.01, 0, 2.08, 0.13, 0.125, 0.12],
    ['rod', 0.04, -0.2, 1.6, 0.26, -0.36, 1.36, 0.075, 0.066], ['rod', 0.26, -0.36, 1.36, 0.56, -0.4, 1.44, 0.064, 0.058], ['rod', 0.04, 0.2, 1.6, 0.1, 0.34, 1.26, 0.07, 0.055], ['rod', 0.1, 0.34, 1.26, 0.34, 0.26, 1.2, 0.055, 0.045],
    ...[1, -1].flatMap((s) => [['egg', -0.28, s * 0.38, 1.66, 0.1, 0.42, 0.17, s * 0.35, 0.25], ['egg', -0.38, s * 0.44, 1.38, 0.07, 0.2, 0.4, s * 0.35, 0.2], ['egg', -0.43, s * 0.68, 1.34, 0.065, 0.18, 0.56, s * 0.35, 0.2]])], { n: lo ? 20 : 34, k: 0.07 })).tube([[0.34, 0.26, 1.16], [0.4, 0.3, 1.5], [0.36, 0.3, 1.86]], 0.02, 4).pop();
}

/** Where the falling water makes foam: [how far it reaches, how far round the middle, middle of a ring of its own], metres. */
const FOAM = { plume: [4.4, 3.4, -9], low: [2.4, 1.8, -9], angel: [6, 0.01, 3.4] };
const VERT = `attribute vec4 seat, way; uniform float uTime, uFall; uniform vec3 uBlow, uEye; uniform vec2 uMid; varying vec2 vU; varying vec3 vA;
    void main(){ float s=position.y, h=seat.z-(${POOL.toFixed(2)}), T=(way.z+sqrt(way.z*way.z+19.62*h))/9.81, t=s*T, b=.9+.2*sin(uTime*2.3+seat.w*1.7)*sin(uTime*.71+seat.w); vec3 c=way.xyz*vec3(b,b,1.)*t-vec3(0.,0.,4.905*t*t), d=vec3(way.xy,way.z-9.81*t); c.xy+=uBlow.xy*t*t; d.xy+=2.*uBlow.xy*t;
      vec3 p=seat.xyz+c, e=normalize(cross(d+vec3(1e-3,0.,0.),p-uEye)), q=p+e*position.x*way.w*(.55+1.9*s*s+.35*t); vec4 v=viewMatrix*vec4(q,1.); vU=vec2(position.x,t); vA=vec3(s,seat.w,way.w); p=q; /*hill:stand uMid*/gl_Position=projectionMatrix*v; }`,
  FRAG = `uniform vec3 uC, uGlow; uniform float uTime; varying vec2 vU; varying vec3 vA; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ float e=1.-vU.x*vU.x, s=vA.x, t=(vU.y-uTime)*5.5, k=vA.z*30.; vec2 p=vec2(vU.x*k*.55+vA.y*3.1,t+vA.y*7.7); float n=vn(p)*.45+vn(p*vec2(2.7,3.1))*.33+vn(p*vec2(6.,7.))*.22, a=smoothstep(.16+.34*s,.52+.30*s,n+e*.42-.16)*smoothstep(0.,.35,e)*smoothstep(1.,.93,s); if(a<.01) discard; gl_FragColor=vec4(uC,a*(.62-.26*s)); gl_FragColor.rgb=gl_FragColor.rgb*(.62+1.15*n)*(.72+.42*e)+uGlow*(1.-.6*s); }`,
  FOAMV = `uniform vec3 uFoam; varying vec2 vU; void main(){ vU=position.xy; vec3 p=vec3(uFoam.xy+position.xy*uFoam.z,${(POOL + 0.03).toFixed(2)}); vec4 v=viewMatrix*vec4(p,1.); /*hill:stand uFoam.xy*/gl_Position=projectionMatrix*v; }`,
  FOAMF = `uniform vec3 uC, uFoam, uGlow; uniform vec2 uRing; uniform float uTime; varying vec2 vU; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ float r=length(vU)*uFoam.z; vec2 d=vU/max(length(vU),1e-3), p=vU*uFoam.z-d*uTime*.35; float n=vn(p*3.)*.4+vn(p*9.+uTime)*.35+vn(p*23.-uTime*1.7)*.25, k=max(1.-smoothstep(.2,1.,r/uRing.x),.0)+.7*exp(-pow((r-uRing.y)*2.6,2.)), a=smoothstep(.62-.5*k,1.-.42*k,n)*min(1.,k*1.6); if(a<.01) discard; gl_FragColor=vec4(uC,a*.8); gl_FragColor.rgb=gl_FragColor.rgb*1.35+uGlow; }`;

export function createFountains({ low = false } = {}) {
  const group = new THREE.Group(), list = FOUNTAINS.map((f) => ({ f, mesh: null, dry: null, jobs: null, kind: -1 })), jobs = [];
  const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= SEG; i++) { P.push(-1, i / SEG, 0, 1, i / SEG, 0); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const store = new THREE.InstancedInterleavedBuffer(new Float32Array(8 * 64), 8); g.setAttribute('seat', new THREE.InterleavedBufferAttribute(store, 4, 0)); g.setAttribute('way', new THREE.InterleavedBufferAttribute(store, 4, 4)); g.instanceCount = 0;
  const m = litSteam(new THREE.ShaderMaterial({ name: 'fountains', side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: W.uTime, uEye: { value: new THREE.Vector3() }, uBlow: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector2() } /* the stone stands where its middle stands, and the water with it */, uC: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } }, vertexShader: VERT, fragmentShader: FRAG })), water = new THREE.Mesh(g, m); water.frustumCulled = false; water.renderOrder = 21; water.visible = false; group.add(water); const fm = litSteam(new THREE.ShaderMaterial({ name: 'fountain foam', transparent: true, depthWrite: false, uniforms: { uTime: W.uTime, uC: m.uniforms.uC, uGlow: m.uniforms.uGlow, uFoam: { value: new THREE.Vector3() }, uRing: { value: new THREE.Vector2(2, -9) } }, vertexShader: FOAMV, fragmentShader: FOAMF })), foam = new THREE.Mesh(new THREE.CircleGeometry(1, 24), fm); foam.frustumCulled = false; foam.renderOrder = 20; foam.visible = false; group.add(foam); let on = null, wait = 0;
  const free = (e) => { if (e.mesh) { e.mesh.removeFromParent(); e.mesh.geometry.dispose(); e.mesh = null; } e.jobs = null; e.kind = -1; };
  /** One level of the stone: what has to be carved first a few milliseconds a frame, as with the famous buildings. */
  function build(e, kind, dry) {
    const near = kind === 0, M = new Mason({ near, low }); if (near && !e.jobs) { carver.jobs = e.jobs = []; try { stoneOf(M, e.f, dry); } finally { carver.jobs = null; } e.keys = e.jobs.map((q) => q[0]); if (e.jobs.length) return false; }
    if (near && e.jobs.length) { const t = performance.now(); while (e.jobs.length && performance.now() - t < 3) if (carver.step(e.jobs[0])) e.jobs.shift(); return false; }
    const N = new Mason({ near, low }); stoneOf(N, e.f, dry); if (near) { for (const q of e.keys) carver.done.delete(q); e.jobs = null; } const q = new THREE.Mesh(N.done(), material({ low })); q.position.set(e.f.at[0], e.f.at[1], KERB); q.castShadow = q.receiveShadow = true; q.userData.cast = 0b0011; q.name = `fountain ${e.f.name}`; const old = e.mesh; e.mesh = q; e.kind = kind; e.dry = dry; group.add(q); if (old) { old.removeFromParent(); old.geometry.dispose(); } return true;
  }
  return {
    group, mat: m, list, get jets() { return g.instanceCount; },
    /** x, y: the player; eye: the camera; day: of the year; white: snow on the ground 0..1; blow: metres a second at two metres, dir: where to; night: 0..1 */
    update(dt, x, y, eye, day, white, blow, dir, night) {
      const run = runs(day) && !(white > 0.3); m.uniforms.uEye.value.copy(eye); const k = min(2.2, blow * 0.09); m.uniforms.uBlow.value.set(dir[0] * k, dir[1] * k, 0); m.uniforms.uGlow.value.setRGB(1, 0.8, 0.55).multiplyScalar(0.09 * night); water.visible = foam.visible = !!on && run;
      if ((wait -= dt) > 0 && !jobs.busy) return; wait = 0.4; let best = null, bd = NEAR; jobs.busy = false;
      for (const e of list) { const d = hypot(e.f.at[0] - x, e.f.at[1] - y); if (d > 900) { if (e.mesh) free(e); continue; } if (d < bd) { bd = d; best = e; } const want = d < (e.kind === 0 ? 120 : 105) ? 0 : 1; if (!jobs.busy && (e.kind !== want || e.dry !== !run)) jobs.busy = !build(e, want, !run); }
      if (best !== on) { on = best; if (on) { const J = jetsOf(on.f, low); store.array.set(J); store.needsUpdate = true; g.instanceCount = J.length / 8; m.uniforms.uMid.value.set(...on.f.at); const q = FOAM[on.f.jets]; fm.uniforms.uFoam.value.set(on.f.at[0], on.f.at[1], q[0]); fm.uniforms.uRing.value.set(q[1], q[2]); } else g.instanceCount = 0; }
      water.visible = foam.visible = !!on && run;
    },
    dispose() { for (const e of list) free(e); g.dispose(); m.dispose(); foam.geometry.dispose(); fm.dispose(); },
  };
}
