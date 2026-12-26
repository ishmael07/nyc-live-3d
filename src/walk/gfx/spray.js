// Spray at the walls of the quays when it blows: every few seconds a wave hits a stretch of wall and throws up a fan of drops, which the wind leans over the edge. On a calm day there is nothing.
// Balls of drops as in props.js the balls of steam, lit in the same way (gfx/steam.js); which wall is hit when follows from its place and the clock alone, so nothing has to be kept.
import * as THREE from 'three';
import { litSteam } from './steam.js';
import { H, GN } from '../build.js';

const { floor, hypot, max, min } = Math, BALLS = 7, FAR = 55;
/** Stretches of the quay wall of a chunk: [x, y, out x, out y, half its length] each. c: walls (x, y, x, y ...) from c.tall on, brim: how much water covers each point of its grid. */
export function wallsOf(c, H0 = H, n = GN + 1) {
  if (!c.brim || !c.walls) return []; const wet = (x, y) => { const i = Math.round((x - c.ox) / H0), j = Math.round((y - c.oy) / H0); return i < 0 || j < 0 || i >= n || j >= n ? -1 : c.brim[j * n + i] / 255; }, o = []; let run = 0;
  for (let k = c.tall; k + 3 < c.walls.length; k += 4) { const ax = c.walls[k], ay = c.walls[k + 1], bx = c.walls[k + 2], by = c.walls[k + 3], l = hypot(bx - ax, by - ay); if (l < 0.3) continue; run += l; if (run < 3.2) continue; run = 0; const x = (ax + bx) / 2, y = (ay + by) / 2; let nx = (by - ay) / l, ny = -(bx - ax) / l; if (wet(x + nx * 4, y + ny * 4) < wet(x - nx * 4, y - ny * 4)) { nx = -nx; ny = -ny; } if (wet(x + nx * 4, y + ny * 4) < 0.7 || wet(x + nx * 1.6, y + ny * 1.6) < 0.5 || wet(x - nx * 4, y - ny * 4) > 0.3) continue; o.push([x, y, nx, ny, min(1.6, max(0.8, l / 2))]); }
  return o;
}
/** How often a wall that looks along (nx, ny) is hit, 0..1. U: wind over the water, m/s; dx, dy: where it blows to. */
export const hits = (U, nx, ny, dx, dy) => { const t = max(0, min(1, (U - 6.8) / 6)); return t * t * (3 - 2 * t) * (0.25 + 0.75 * max(0, -(nx * dx + ny * dy))) * 0.75; };

export function createSpray({ low, W, tide }) {
  const MOST = low ? 8 : 26, g = new THREE.InstancedBufferGeometry(), A = new THREE.InstancedBufferAttribute(new Float32Array(MOST * BALLS * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(MOST * BALLS * 4), 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seat', A); g.setAttribute('way', B); g.instanceCount = 0;
  const m = litSteam(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: W.uTime, uBlow: { value: new THREE.Vector3() }, uC: { value: new THREE.Color() } }, vertexShader: `attribute vec4 seat, way; uniform float uTime; uniform vec3 uBlow; varying vec2 vU; varying vec3 vA;
    float h1(float n){ return fract(sin(n)*43758.547); }
    void main(){ float s=seat.w, one=floor(s), b=fract(s), T=2.6+1.9*h1(one*1.71), c=uTime/T+h1(one*3.3), no=floor(c), age=fract(c)*T-b*.22, on=step(h1(one*7.7+no*1.37),seat.z), big=.55+.75*h1(one+no*5.1)*min(uBlow.z,1.4), up=(4.6+2.9*h1(b*91.+one))*big, k=age/1.15, r1=h1(b*57.+one)*2.-1., r2=h1(b*23.+no);
      vec3 p=vec3(seat.xy+way.xy*(.15+.5*r2)+vec2(-way.y,way.x)*r1*way.z,${tide.toFixed(2)}+.25+max(age,0.)*up-4.4*age*age); p.xy+=(vec2(-way.y,way.x)*r1*.9+way.xy*.35)*max(age,0.)+uBlow.xy*uBlow.z*.9*age*age; float size=(.22+.75*k)*(.7+.5*r2)*big; vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*size; vU=position.xy; vA=vec3(k,b*17.+no,on*step(0.,age)*step(k,1.)*smoothstep(.3,1.5,-v.z));
      if(vA.z<=0.) v.z=9.; /*hill:stand seat.xy*/gl_Position=projectionMatrix*v; }`,
  fragmentShader: `uniform vec3 uC; varying vec2 vU; varying vec3 vA; float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    void main(){ float r=length(vU), e=1.-r; if(e<=0.) discard; vec2 p=vU*vec2(2.6,1.7)+vA.y*7.3; float n=vn(p)*.38+vn(p*3.1)*.32+vn(p*9.)*.30, a=smoothstep(.30+.38*vA.x,.62+.30*vA.x,n+e*.45-.12)*smoothstep(0.,.35,e)*(1.-vA.x*vA.x); gl_FragColor=vec4(uC,a*vA.z*.8); }` }));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 21; mesh.visible = false; const all = new Map(), best = []; let wait = 0;
  return {
    mesh, add(c) { const w = wallsOf(c); if (w.length) all.set(c, w); }, drop(c) { all.delete(c); },
    /** U: wind over the water, dir: where it blows to, x, y: the player. */
    update(dt, x, y, U, dir) {
      m.uniforms.uBlow.value.set(dir[0], dir[1], U / 9); if ((wait -= dt) > 0) return; wait = 0.7; if (U < 7 || !all.size) { mesh.visible = false; g.instanceCount = 0; return; }
      best.length = 0; for (const L of all.values()) for (const w of L) { const d = hypot(w[0] - x, w[1] - y); if (d < FAR) best.push([d, w]); } best.sort((p, q) => p[0] - q[0]); let n = 0; for (const [d, w] of best) { if (n >= MOST) break; const k = hits(U, w[2], w[3], dir[0], dir[1]) * min(1, (FAR - d) / 15); if (k < 0.02) continue; const no = 1 + (floor(Math.abs(w[0] * 7.1 + w[1] * 13.7)) % 900); for (let b = 0; b < BALLS; b++) { const i = (n * BALLS + b) * 4; A.array[i] = w[0]; A.array[i + 1] = w[1]; A.array[i + 2] = k; A.array[i + 3] = no + (b + 0.5) / BALLS; B.array[i] = w[2]; B.array[i + 1] = w[3]; B.array[i + 2] = w[4]; } n++; }
      g.instanceCount = n * BALLS; mesh.visible = n > 0; A.needsUpdate = B.needsUpdate = true;
    }, dispose() { g.dispose(); m.dispose(); },
  };
}
