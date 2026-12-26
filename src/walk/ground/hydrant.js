// The water of a hydrant that has been knocked off (phys/jet.js throws it up): it spreads over street and sidewalk, runs down the hill and along the gutter, and dries when the city has turned it off. glsl.js (WEATHER) draws it as the same wet ground and the same puddles that rain leaves.
//   uHyd   x, y: where (metres modulo 4096), z: how far the water has come (metres), w: how wet, 0..1
import * as THREE from 'three';
export const HYD = { uHyd: { value: new THREE.Vector4(0, 0, 0, 0) } };
const { min, max, sqrt } = Math, mod = (v) => ((v % 4096) + 4096) % 4096;
let on = false, t = 0, far = 0;
/** play.on('hydrant', heard) */
export function heard(o) { const v = HYD.uHyd.value; if (!o) return; if (o.on) { const x = mod(o.x), y = mod(o.y); if (v.w < 0.02 || Math.hypot(x - v.x, y - v.y) > 2) { v.set(x, y, 0.8, 0); t = 0; } on = true; far = 0; } else on = false; }
/** Every frame. warm: degrees C of the air. A sheet of water some millimetres deep: as much area each second, so its edge slows down as it goes; it dries in ten minutes at 20 C, in twenty-five near freezing. */
export function flow(dt, warm = 15) {
  const v = HYD.uHyd.value; if (!on && v.w <= 0) return; if (on) { t += dt; v.z = min(11, 0.8 + 1.25 * sqrt(t)); v.w = min(1, v.w + dt / 2.5); return; }
  far += dt; if (far > 20) { const T = max(300, 1500 - 45 * max(0, warm)); v.w = max(0, v.w - dt / T); }
}
/** Before `w`: how wet a place is, gW. Needs P, kd, dir, road, vGr, steep and the noise ca, cb of the ground. */
export const GLSL_HYDRANT = `float gW=uWet; if(uHyd.w>.001){ vec2 hq=mod(P-uHyd.xy+2048.,4096.)-2048.; vec2 dn=-vGr/max(steep,1e-4); float s=min(1.,steep*40.), al=dot(hq,dn), ac=dot(hq,vec2(-dn.y,dn.x)), wb=(ca.w-.5)*1.7+(cb.y-.5)*.8+(cb.x-.5)*.35, R=uHyd.z; al=mix(al,al>0.?al/2.6:al*1.7,s); /* it goes downhill */
    float h=smoothstep(R,R*.80,length(vec2(al,ac))+wb), along=dot(hq,dir), fd=dot(vGr,dir), way=along*(fd>0.?-1.:1.); if(road) h=max(h,smoothstep(.95,.35,-kd+wb*.35)*smoothstep(R*3.6,R*2.9,(abs(fd)>.003&&way<0.?R*3.6:abs(way))+wb)*smoothstep(R*1.7,R*1.2,abs(dot(hq,vec2(-dir.y,dir.x))))); /* and a long way in the gutter */ gW=max(gW,h*uHyd.w); }`;
