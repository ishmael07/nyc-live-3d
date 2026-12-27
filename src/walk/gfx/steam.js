// Steam in the light it stands in: against the sun it glows, with the sun behind you it is white, in the shade of the houses blue-grey, at night it takes the colour of the lamps.
// Everything is looked up at the four corners of each ball of steam, so a pixel costs no more than before.
import * as THREE from 'three';
import { W } from '../shade.js';
const LIGHT = /* glsl */ `uniform highp sampler2DShadow uCsm; uniform mat4 uCsmR; uniform vec4 uCsmS[4], uCsmZ, uCsmO, uOpen[3], uLampB; uniform vec3 uSunE, uSunV, uEyeW, uTown; uniform float uUnder, uDark; uniform sampler2D uLamp; varying vec3 vL; float gSunny=0.;
float sunAt(vec3 w){ if(uUnder>.5) return 0.; vec3 p=(uCsmR*vec4(w,1.)).xyz; int C=int(uCsmZ.z); for(int i=0;i<C;i++){ vec4 c=uCsmS[i]; vec2 q=(p.xy-c.xy)/c.z; if(max(abs(q.x),abs(q.y))>.96) continue; float z=p.z*uCsmZ.x+uCsmO[i]; if(z<=0.||z>=1.) return 1.; vec3 T=i==3?vec3(.5,.5,.25):vec3(float(i&1)*.5,float(i>>1)*.5,.5); return textureLod(uCsm,vec3(T.xy+(q*.5+.5)*T.z,z),0.); } return 1.; }
float hgS(float m, float g){ return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5)); }
vec3 steamL(vec3 w){ float m=dot(normalize(w-uEyeW),uSunV); gSunny=sunAt(w); vec3 l=vec3(uOpen[0].x+uOpen[0].w*.5,uOpen[1].x+uOpen[1].w*.5,uOpen[2].x+uOpen[2].w*.5)*.17+uSunE*(gSunny*(.10+.42*hgS(m,.72)+.35*hgS(m,.3)));
  vec2 t=(w.xy-uLampB.xy)*uLampB.z; if(uLampB.w>0.&&min(t.x,t.y)>0.&&max(t.x,t.y)<1.) l+=(textureLod(uLamp,t,0.).rgb*smoothstep(13.,6.,w.z)*uLampB.w+uTown)*.38; return l; }
// where the light comes from, on a card that is turned by the angle with this cosine and sine: from the sun where it shines, else from the sky
vec3 steamD(vec2 r){ vec3 d=normalize(mix(vec3(0.,0.,1.),uSunV,.85*step(1e-3,uSunE.g)*gSunny)), q=(viewMatrix*vec4(d,0.)).xyz; return vec3(q.x*r.x+q.y*r.y,q.y*r.x-q.x*r.y,q.z); }
`;
/** Gives a see-through ShaderMaterial of floating balls this light. It must know the place of a corner as `p` just before gl_Position is written, and its colour as `uC`. */
export function litSteam(m) {
  const at = 'gl_Position=projectionMatrix*v;'; if (!m.vertexShader.includes(at) || !m.fragmentShader.includes('vec4(uC,')) return m;
  for (const k of ['uCsm', 'uCsmR', 'uCsmS', 'uCsmZ', 'uCsmO', 'uOpen', 'uLampB', 'uSunE', 'uSunV', 'uEyeW', 'uTown', 'uUnder', 'uDark', 'uLamp']) m.uniforms[k] = W[k];
  m.vertexShader = LIGHT + m.vertexShader.replace(/(\/\*hill:[^*]*\*\/\s*)?gl_Position=projectionMatrix\*v;/ /* before the word about the hills: between it and the write nobody would find it (hills.js) */, (q) => `vL=steamL(p+(vec4(v.xyz-(viewMatrix*vec4(p,1.)).xyz,0.)*viewMatrix).xyz);${m.vertexShader.includes('varying vec3 vD') ? ' vD=steamD(gTurn);' : ''} ${q}`); m.fragmentShader = 'varying vec3 vL; ' + m.fragmentShader.replace('vec4(uC,', 'vec4(vL+uC*1e-6,'); return m;
}

// ---- one picture of billows for everything that floats: steam, smoke, breath, spray. Four different balls, each a heap of round lobes with sharp folds between them. r: how thick the ball is there; the wisps at its rim are thin and go first when it thins out (from). g, b: which way the lobe looks, so that one side of it is in the light.
const S = 128; let ball = null;
export function billows() {
  if (ball) return ball; const N = 64, R = new Float32Array(N * N); let s = 7; for (let i = 0; i < R.length; i++) { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; R[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = i & 63, b = (i + 1) & 63, c = (j & 63) * N, d = ((j + 1) & 63) * N; return (R[c + a] * (1 - f) + R[c + b] * f) * (1 - g) + (R[d + a] * (1 - f) + R[d + b] * f) * g; };
  const H = new Float32Array(S * S * 4), D = new Uint8Array(S * S * 4 * 4), W2 = S * 2;
  for (let k = 0; k < 4; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + 0.5) / S * 2 - 1, y = (j + 0.5) / S * 2 - 1, o = k * 17.3, wx = vn(x * 1.6 + o, y * 1.6 + 3) - 0.5, wy = vn(x * 1.6 + 9, y * 1.6 + o) - 0.5; let h = 0, a = 0.5, f = 2.1; for (let q = 0; q < 4; q++) { h += a * Math.abs(2 * vn((x + wx * 0.25) * f + o + q * 5.1, (y + wy * 0.25) * f + q * 3.7) - 1); a *= 0.46; f *= 1.97; } // |noise|: round lobes, sharp folds
    const r = Math.hypot(x + wx * 0.42, y + wy * 0.42), edge = Math.max(0, Math.min(1, (1 - Math.hypot(x, y)) / 0.16)); H[((k >> 1) * S + j) * W2 + (k & 1) * S + i] = Math.max(0, Math.min(1, (1.08 - r * 1.12) * 0.86 + (h - 0.36) * 0.95 * (1 - 0.35 * r))) * edge;
  }
  for (let j = 0; j < W2; j++) for (let i = 0; i < W2; i++) { const x0 = Math.floor(i / S) * S, y0 = Math.floor(j / S) * S, at = (a, b) => H[Math.max(y0, Math.min(y0 + S - 1, b)) * W2 + Math.max(x0, Math.min(x0 + S - 1, a))], u = (at(i - 3, j) - at(i + 3, j)) * 2.1 + ((i - x0) / S - 0.5) * 0.9, v = (at(i, j - 3) - at(i, j + 3)) * 2.1 + ((j - y0) / S - 0.5) * 0.9, l = 1 / Math.max(1, Math.hypot(u, v)), o = (j * W2 + i) * 4; D[o] = Math.round(H[j * W2 + i] * 255); D[o + 1] = Math.round((u * l * 0.5 + 0.5) * 255); D[o + 2] = Math.round((v * l * 0.5 + 0.5) * 255); D[o + 3] = 255; }
  ball = new THREE.DataTexture(D, W2, W2, THREE.RGBAFormat); ball.magFilter = THREE.LinearFilter; ball.minFilter = THREE.LinearMipmapLinearFilter; ball.generateMipmaps = true; ball.needsUpdate = true; return ball;
}
/** How far away the solid things of this picture are (view.js keeps it at half the size, high and ultra): with it a ball gets thin before it cuts a wall or the ground. breath.js, which knows the view, says where it is. */
const FARZ = { tFar: { value: null } }; let room = null; export const seeRoom = (RT) => { room = RT; };
/** What a material of balls needs besides its own. low: no look at the distance, the height over the ground does it (vF.w). The corner shader gives
 *    vU  its place in the picture (ballAt), vF: how much of it there is | from which thickness on one sees it, 0 full to 1 gone | how far away it is | how thick it is in metres, or at low how high over the ground, minus
 *    gTurn  cosine and sine by which the card is turned, before gl_Position is written */
export const ballUniforms = () => ({ tBall: { value: billows() }, ...FARZ });
export const BALLV = 'varying vec2 vU; varying vec4 vF; varying vec3 vD; vec2 gTurn=vec2(1.,0.); vec2 ballAt(vec2 c, float n){ n=mod(floor(n),4.); return (c*.485+.5+vec2(mod(n,2.),floor(n*.5)))*.5; } vec3 ballW(vec3 p, vec4 v){ return p+(vec4(v.xyz-(viewMatrix*vec4(p,1.)).xyz,0.)*viewMatrix).xyz; }';
export const BALLF = `uniform sampler2D tBall; uniform highp sampler2D tFar; varying vec2 vU; varying vec4 vF; varying vec3 vD;
// x: how much light the lobe gets, y: how much one sees of it
vec2 ballOf(){ vec3 t=texture2D(tBall,vU).rgb; float a=vF.x*smoothstep(vF.y,vF.y+.42,t.r); if(a<.004) discard;
#ifdef ROOM
 a*=clamp((texelFetch(tFar,min(ivec2(gl_FragCoord.xy)>>1,textureSize(tFar,0)-1),0).r-1./gl_FragCoord.w)/vF.w,0.,1.); /* its own distance as the picture has it: on a hill the card stands higher than its corners were worked out */ if(a<.004) discard;
#else
 a*=clamp(vF.w*3.,0.,1.);
#endif
 vec2 n=t.gb*2.-1.; float l=dot(vec3(n,sqrt(max(0.,1.-dot(n,n)))),vD); return vec2(.76+.44*l,a); }`;
/** Before a mesh of balls is drawn. */
export const withRoom = (mesh) => { mesh.onBeforeRender = () => { FARZ.tFar.value = room?.lin?.texture || null; }; return mesh; };
/** Balls that somebody moves by hand: smoke of tyres, spray and vapour of cars. put(x, y, z, radius, how much, from, brightness, a number of its own) for each of them, then done(). One draw call. */
export function createBalls({ n, low, order = 8 }) {
  const g = new THREE.InstancedBufferGeometry(), A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seat', A); g.setAttribute('look', B); g.instanceCount = 0;
  const m = litSteam(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: low ? {} : { ROOM: 1 }, uniforms: { ...ballUniforms(), uC: { value: new THREE.Color() } }, vertexShader: `attribute vec4 seat, look; varying float vK; ${BALLV}
    void main(){ vec3 p=seat.xyz; vec4 v=viewMatrix*vec4(p,1.); float a=look.w*6.2831853; gTurn=vec2(cos(a),sin(a)); v.xy+=mat2(gTurn.x,gTurn.y,-gTurn.y,gTurn.x)*position.xy*seat.w; vU=ballAt(position.xy,look.w*37.); vK=look.z; vF=vec4(look.x*smoothstep(.5,2.4,-v.z),look.y,-v.z,${low ? '(p.z<-1.?1.:ballW(p,v).z+.05)' /* in a road tunnel the ground lies deeper than 0 */ : '.12+seat.w*.7'});
      /*hill:stand seat.xy*/gl_Position=projectionMatrix*v; }`, fragmentShader: `uniform vec3 uC; varying float vK; ${BALLF} void main(){ vec2 b=ballOf(); gl_FragColor=vec4(uC,b.y); gl_FragColor.rgb*=b.x*vK; }` }));
  const mesh = withRoom(new THREE.Mesh(g, m)); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; let k = 0;
  return { mesh, get most() { return n; }, put(x, y, z, r, a, from, c, own) { if (k >= n) return; A.array.set([x, y, z, r], k * 4); B.array.set([a, from, c, own], k * 4); k++; }, done() { g.instanceCount = k; mesh.visible = k > 0; if (k) { for (const q of [A, B]) { q.clearUpdateRanges(); q.addUpdateRange(0, k * 4); q.needsUpdate = true; } } k = 0; }, dispose() { g.dispose(); m.dispose(); } };
}
