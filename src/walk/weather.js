// Rain, snow, fog and clouds: eases the sky and the ground towards the chosen weather and lets it fall around the camera.
import * as THREE from 'three';
const KINDS = { clear: [0.22, 0, 0, 0, 0, 0], clouds: [0.85, 0, 0, 0, 0, 0], rain: [1, 1, 0, 1, 0, 0.15], snow: [0.95, 0, 1, 0.3, 1, 0.25], fog: [0.9, 0, 0, 0.35, 0, 1] };
export function createWeather({ view, low, relight }) {
  const w = view.weather, group = new THREE.Scene() /* drawn over the finished picture: drops this fast would vanish between the past frames */, front = { tDepth: { value: null }, uNF: { value: new THREE.Vector4(0.1, 1e4, 1, 1) } }, now = [w.cloud, 0, 0, 0, 0, 0]; let kind = 'clear', lit = w.cloud, t = 0;
  const N = low ? 900 : 2600, B = 26, H = 16, seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random(); const at = { uEye: { value: new THREE.Vector3() }, uT: { value: 0 }, uK: { value: 0 }, uCol: { value: new THREE.Color() }, ...front }; group.userData = front; group.matrixWorldAutoUpdate = false; view.front = group;
  const body = (snow) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { ...at, uK: { value: 0 } }, vertexShader: `attribute vec4 seed; uniform vec3 uEye; uniform float uT, uK; varying vec2 q; varying float a, dz;
      void main(){ vec3 B = vec3(${B}.,${B}.,${H}.); float v = ${snow ? '1.1 + .7*seed.w' : '9. + 3.*seed.w'}; vec3 p = seed.xyz*B; p.z -= uT*v; ${snow ? 'p.xy += vec2(sin(uT*.8 + seed.w*40.), cos(uT*.7 + seed.x*50.))*.5 + uT*vec2(.6,.2);' : 'p.x += uT*1.2;'} p = mod(p - uEye + B*.5, B) - B*.5 + uEye;
        vec3 c = p - uEye; float d = length(c); vec3 r = normalize(cross(c, vec3(0.,0.,1.))); q = position.xy; a = step(seed.y, uK)*smoothstep(.5,1.6,d)*smoothstep(${B / 2}., ${B / 2 - 5}., d)*smoothstep(-.1,.25,p.z);
        ${snow ? 'vec3 u = normalize(cross(r, c)); p += (r*position.x + u*(position.y*2.-1.))*(.014 + .012*seed.w);' : 'p += r*position.x*(.0022 + d*.0007) + vec3(.13,0.,-1.)*(-position.y*.55);'} gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); dz = gl_Position.w; if (a < .01) gl_Position = vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec3 uCol; uniform sampler2D tDepth; uniform vec4 uNF; varying vec2 q; varying float a, dz; void main(){ float d = texture2D(tDepth, gl_FragCoord.xy*uNF.zw).r; if (uNF.x*uNF.y/(uNF.y - d*(uNF.y - uNF.x)) < dz) discard; float k = ${snow ? 'smoothstep(1., .35, length(vec2(q.x, q.y*2.-1.)))*.9' : '(1.-abs(q.x))*(1.-abs(q.y*2.-1.))*.42'}; gl_FragColor = vec4(uCol, a*k); }` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; group.add(o); return o; };
  const rain = body(false), snow = body(true);
  return {
    group, get kind() { return kind; }, get fog() { return now[5]; }, set(k) { if (KINDS[k]) kind = k; },
    update({ dt, eye, env }, inside) {
      const g = KINDS[kind], r = [0.6, 0.6, 0.6, 0.12, 0.08, 0.5]; for (let i = 0; i < 6; i++) now[i] += (g[i] - now[i]) * (1 - Math.exp(-dt * r[i])); [w.cloud, w.rain, w.snow, w.wet, w.white, w.fog] = now; if (Math.abs(lit - now[0]) > 0.04) { lit = now[0]; relight(); }
      t = (t + dt) % 600; at.uEye.value.copy(eye); at.uT.value = t; const b = 0.8 - 0.42 * env.night; at.uCol.value.setRGB(0.92 * b, 0.96 * b, b); rain.material.uniforms.uK.value = now[1]; snow.material.uniforms.uK.value = now[2]; rain.visible = !inside && now[1] > 0.02; snow.visible = !inside && now[2] > 0.02;
    },
  };
}
