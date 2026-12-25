// The light inside a road tunnel or a long underpass: two endless rows of lamps under the ceiling, what tiles and road throw back of it, and daylight that comes in at the mouths and is gone after some metres.
// view.tube = { pts, w, h, every, kelvin, lux } or null:
//   pts    the middle line of the road through the tube, [[x, y, z, d], ...], two to six points around the eye, each at most some hundred metres from the next. d: metres to the nearest mouth along the road, negative outside
//   w, h   clear width between the walls and height of the ceiling over the road, metres
//   every  metres from lamp to lamp (0: a row without gaps); kelvin: their colour (LED 4000, old sodium 2100); lux: on the road, deep inside (Holland and Lincoln tunnel: about 100)
// Everything drawn between those walls takes this light instead of the one of the street, without a seam at the mouth. Nobody has to tell the view that one is "inside": rain, sky and cars go on as they are.
import * as THREE from 'three';

const { min, max, exp, log, hypot, cos, PI } = Math, sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MOST = 6;
export const TUBE = { uTu: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uTuK: { value: new THREE.Vector4() } /* half width, height, lamps apart, points (0: no tube) */, uTuC: { value: new THREE.Vector4() } /* light on the road in units of the picture; how much more of it there is at the mouths by day */ };
/** Colour of a lamp by its temperature, brightness 1 (a fit to black bodies, warm lamps kept from orange as the eye gets used to them). */
export function lampColour(K) { const t = max(1500, min(9000, K)) / 1000, r = 1 + 0.09 * max(0, 5.6 - t), g = 1 - 0.022 * (5.6 - t) ** 2 * (t < 5.6 ? 0.7 : 0.2), b = t < 5.6 ? max(0.08, 1 - 0.235 * (5.6 - t)) : 1 + 0.1 * (t - 5.6), l = 0.3 * r + 0.6 * g + 0.1 * b; return [r / l, g / l, b / l]; }
/** unit: what one lux is worth in the picture now. day: 0..1. */
export function setTube(T, unit, day) {
  const K = TUBE.uTuK.value, n = T && T.pts?.length >= 2 ? min(MOST, T.pts.length) : 0; if (!n) { K.w = 0; return; }
  for (let i = 0; i < n; i++) { const p = T.pts[i]; TUBE.uTu.value[i].set(p[0], p[1], p[2], p[3] ?? 99); } K.set((T.w || 7) / 2, T.h || 4.3, T.every || 0, n); const c = lampColour(T.kelvin || 4000), e = (T.lux || 100) * unit; TUBE.uTuC.value.set(c[0] * e, c[1] * e, c[2] * e, 5 * day);
}
/** How far into a tube a point is: metres to the mouth, or -99 beside it. As in the shader below. */
export function depthIn(T, x, y, z) {
  if (!T || !(T.pts?.length >= 2)) return -99; let best = 1e9, d = -99; for (let i = 1; i < min(MOST, T.pts.length); i++) { const a = T.pts[i - 1], b = T.pts[i], ex = b[0] - a[0], ey = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / max(ex * ex + ey * ey, 1e-6))), q = hypot(x - a[0] - ex * t, y - a[1] - ey * t), h = z - a[2] - (b[2] - a[2]) * t; if (q < best) { best = q; d = q < T.w / 2 + 0.8 && h > -1 && h < T.h + 0.8 ? a[3] + (b[3] - a[3]) * t : -99; } } return d;
}
/** What the eye aims at deep inside, in place of a street: its lamps count, not the sky. aim: from eyeOf(), changed in place. k: 0..1. */
export function aimIn(aim, k) { if (k <= 0) return aim; const L = (a, b) => exp(log(max(a, 1e-4)) * (1 - k) + log(b) * k); aim.goal += (0.4 - aim.goal) * k; aim.lo = L(aim.lo, 0.02); aim.hi = L(aim.hi, 260); aim.say *= 1 - k; aim.room += (12 - aim.room) * k; return aim; }
export const eyeDepth = (T, p) => { const d = depthIn(T, p.x, p.y, p.z); return d < 0 ? 0 : sm(1, 26, d); };

/** Comes after the uniform uTu, uTuK. */
export const TUBE_AT = /* glsl */ `// metres in from the mouth (or -99), its side (+ left) and the height over the road at w, along: where on the row of lamps; T: the way the road runs
float tubeAt(vec3 w, out vec2 at, out float along, out vec2 T){ float best=1e9, d=-99.; at=vec2(0.); along=0.; T=vec2(1.,0.); float s=0.; for(int i=1;i<${MOST};i++){ if(float(i)>=uTuK.w) break; vec4 a=uTu[i-1], b=uTu[i]; vec2 e=b.xy-a.xy; float l=max(length(e),1e-3); e/=l; float u=dot(w.xy-a.xy,e), t=clamp(u,0.,l); vec2 o=w.xy-a.xy-e*t; float q=length(o);
    if(q<best){ best=q; at=vec2(dot(o,vec2(-e.y,e.x)),w.z-mix(a.z,b.z,t/l)); along=s+t; T=e; d=mix(a.w,b.w,t/l); if(i==1) d+=min(u,0.)*sign(b.w-a.w+1e-4); if(float(i)+1.5>uTuK.w) d+=max(u-l,0.)*sign(b.w-a.w); if(q>uTuK.x+.8+abs(u-t)||at.y<-1.||at.y>uTuK.y+.8) d=-99.; } s+=l; } return d; }`;
/** Comes after TUBE_AT, uTuC and gV, gVk, gCov (daylight.js). */
export const TUBE_GLSL = /* glsl */ `// its light on a surface: b: the even part and the direction it comes from (as gV). in1: how much of the light of the street is still there
vec3 inTube(vec3 w, vec3 n, vec3 E, out float in1){ vec2 at, T; float s, d=tubeAt(w,at,s,T); in1=1.; if(d<-6.) return E; in1=d<0.?1.:exp(-d/(uTuK.y*1.1)); float lit=smoothstep(-6.,1.5,d), H=uTuK.y-.22, a=uTuK.x*.84, h=max(H-at.y,.12), k=(a*a+H*H)/(2.*H), e=0.; vec2 m=vec2(dot(n.xy,vec2(-T.y,T.x)),n.z);
  for(int i=0;i<2;i++){ vec2 q=vec2((i==0?a:-a)-at.x,h); float D2=dot(q,q)+.05, D=sqrt(D2), c=uTuK.z>0.?1.+1.5*cos(6.2831853*s/uTuK.z)*exp(-4.6*D/uTuK.z):1.; e+=k*max(dot(m,q)/D,0.)/D*max(c,0.); } // a row of lamps gives light as 1 / distance; lamps far apart show as fans on the wall
  float up=.5+.5*n.z, all=(.62*e+mix(.52,.34,up)*(1.-.25*smoothstep(0.,1.,abs(at.x)/uTuK.x)))*lit*(1.+uTuC.w*exp(-max(d,0.)/45.)); vec3 v=uTuC.rgb*all; // the road and the tiles throw light back, most of it upward; at the mouths there is more by day, so that nobody drives into a black hole
  for(int c=0;c<3;c++) gV[c]=mix(gV[c]*in1,vec4(uTuC[c]*.75,0.,0.,uTuC[c]*.3)*lit,1.-in1*(1.-.3*lit)); gVk=max(gVk,lit); gCov=mix(gCov,0.,1.-in1); return E*in1+v; }
float tubeSun(vec3 w){ vec2 at, T; float s, d=tubeAt(w,at,s,T); return smoothstep(26.,9.,d); }`;
/** How the eye takes the colour of the lamps for white, not quite: per colour, k: 0..1 how deep inside. */
export function whiteIn(T, k, o) { if (k > 0) { const c = lampColour(T.kelvin || 4000), f = (v, i) => v * (1 - k) + k * c[i] ** -0.72; o.x = f(o.x, 0); o.y = f(o.y, 1); o.z = f(o.z, 2); } return o; }
