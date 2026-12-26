// Where to go, in the world: a ring on the ground and a soft column of light over it, and a small pointer over people and vehicles. Three meshes, drawn once each.
import * as THREE from 'three';
export const GOLD = '#ffd23c', BLUE = '#5aa8ff', RED = '#ff6a55', GREEN = '#7ddc7a';
const MAX = 24, VERT = 'varying vec3 q; varying vec3 c; void main(){ q=position; c=instanceColor; /*hill:stand*/gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }';
export function createMarks(group) {
  let made = null; const M = new THREE.Matrix4(), C = new THREE.Color(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 0, 1); let t = 0;
  function make() {
    const set = (geo, mat, order) => { const o = new THREE.InstancedMesh(geo, mat, MAX); o.setColorAt(0, C.set(0xffffff)); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.count = 0; o.visible = false; o.renderOrder = order; group.add(o); return o; }, base = { transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: VERT };
    // the ring: a bright rim, a few gaps that wander round, hardly anything inside, so that the ground stays visible
    const ring = set(new THREE.PlaneGeometry(2.3, 2.3), new THREE.ShaderMaterial({ ...base, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16, fragmentShader: 'uniform float t; varying vec3 q; varying vec3 c; void main(){ float d=length(q.xy), w=max(fwidth(d),.012), a=atan(q.y,q.x); float rim=smoothstep(.93-w,.95,d)*smoothstep(1.03+w,1.01,d), dash=.62+.38*smoothstep(-.35,.15,sin(a*6.+t*1.4)), glow=smoothstep(.35,1.,d)*step(d,1.02)*.17+smoothstep(1.15,1.,d)*step(1.,d)*.14; gl_FragColor=vec4(c,rim*dash*.92+glow); if(gl_FragColor.a<.004) discard; }' }), 7);
    const beam = set(new THREE.CylinderGeometry(1, 1, 1, 30, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.ShaderMaterial({ ...base, side: THREE.DoubleSide, fragmentShader: 'uniform float t; varying vec3 q; varying vec3 c; void main(){ float h=clamp(1.-q.z,0.,1.); gl_FragColor=vec4(mix(c,vec3(1.),.12*h),h*h*(.2+.03*sin(t*2.2))); }' }), 8);
    const tip = set(new THREE.ConeGeometry(0.15, 0.27, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 }), 9); return { ring, beam, tip };
  }
  return {
    get made() { return made; },
    /** list: { x, y, z, r: metres, color, over: height of a pointer instead of a ring, flat: no column }; me: whoever stands in the ring does not need the column. */
    draw(list, me, dt) {
      if (!list.length) { if (made) for (const o of Object.values(made)) o.visible = false; return; } made ||= make(); t = (t + dt) % 1000; const n = { ring: 0, beam: 0, tip: 0 }, put = (k) => { const o = made[k], i = n[k]; if (i >= MAX) return; o.setMatrixAt(i, M); o.setColorAt(i, C); n[k]++; };
      for (const q of list) {
        if (q.quiet) continue; const m = q.ref ? { ...q, x: q.ref.x, y: q.ref.y, z: q.ref.z } : q, d = Math.hypot(m.x - me.x, m.y - me.y); if (d > 420) continue; C.set(m.color || GOLD); if (m.over) { if (d > 90) continue; const k = 1 + Math.max(0, d - 9) * 0.05; Q.setFromAxisAngle(UP, t * 1.3); M.compose(P.set(m.x, m.y, (m.z || 0.15) + m.over + 0.05 * Math.sin(t * 3) + k * 0.1), Q, S.set(k, k, k)); put('tip'); continue; }
        const r = m.r || 1.5, z = (m.z ?? 0.15) + 0.03; M.makeScale(r, r, 1).setPosition(m.x, m.y, z); put('ring'); if (m.flat || d < r) continue; const near = Math.min(1, (d - r) / 5), h = Math.min(60, 5 + d * 0.16) * near; M.makeScale(r * 0.96, r * 0.96, h).setPosition(m.x, m.y, z); put('beam');
      }
      for (const k in made) { const o = made[k]; o.count = n[k]; o.visible = n[k] > 0; if (n[k]) { o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } if (o.material.uniforms) o.material.uniforms.t.value = t; }
    },
  };
}
