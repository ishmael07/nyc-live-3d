// Test page: one car from inside or outside with the light and the film curve of the walk. ?mode=ride&cls=R160&cam=ex,ey,ez,tx,ty,tz&fov=50&ev=0&doors=0&w=960&h=640[&day][&cab][&bus=XD40][&lite][&folk=1]
import * as THREE from 'three';
import { sharedUniforms, setEnv } from './material.js';
import { bulletTexture, bulletsReady, TextAtlas, routeLayer, ROUTES } from './signs.js';
import { heroTrain, heroBus, HERO_ATTR, HERO_N } from './hero.js';
import { noiseReady } from './hero-material.js';
import { requestModel } from './models.js';
import { busModel } from './fleet.js';
import { articJoint } from './buses.js';

export async function ride(root, q, routeOf, busOf) {
  const W = +(q.get('w') ?? 960), H = +(q.get('h') ?? 640), cls = q.get('cls') ?? 'R160', bus = q.get('bus'), c = document.createElement('canvas'); root.append(c);
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: false, powerPreference: 'high-performance' }); r.setSize(W, H); r.outputColorSpace = 'srgb-linear'; const text = new TextAtlas(16), shared = sharedUniforms(text.texture, bulletTexture()), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 50), W / H, 0.04, 200); cam.up.set(0, 0, 1);
  const lite = q.has('lite'), artic = bus && busModel(bus).artic, two = artic && !q.has('half'), m = await requestModel(bus ? 'heroBus' : 'heroCar', bus ?? cls, bus ? 'front' : q.has('cab') ? 'cab' : 'mid', lite), m2 = two ? await requestModel('heroBus', bus, 'rear', lite) : null; await Promise.all([bulletsReady(), noiseReady()]); text.begin(); text.budget = 9;
  const [route, dest] = bus ? busOf[bus] : [q.get('route') ?? routeOf[cls], q.get('dest') ?? 'CONEY ISLAND'], h = bus ? heroBus(shared, bus, 'front', m, lite) : heroTrain(shared, cls, m, lite), col = new THREE.Color(ROUTES[route]?.[1] ?? '#1c4fa3'), open = +(q.get('doors') ?? 0), day = q.has('day'), folk = q.has('folk') ? 0b010010100101001001010010 : 0;
  const a = new Float32Array(HERO_N); a.set([0, 0, 0, 1, 1, 0, 0, (q.has('folk') ? 0 : 128) + (day ? 1 : 1 + 8 + (q.has('stop') ? 64 : 0)), col.r, col.g, col.b, 0, bus ? text.get(String(route)) : routeLayer(route), text.get(String(dest).toUpperCase()), +(q.get('no') ?? 9428), 0, open, 0, 0.3, 0, folk, folk, bus ? text.get(q.get('next') ?? 'York Av/E 79 St', true) : text.get('NEXT STOP 14 ST'), bus ? (q.has('bell') ? 1 : 0) + 2 * text.get(q.get('then') ?? 'E 80 St/East End Av', true) : 0]);
  const show = (h, a) => { const ib = new THREE.InstancedInterleavedBuffer(a, HERO_N, 1); h.geo.forEach((g, i) => { g.instanceCount = 1; HERO_ATTR.forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); const o = new THREE.Mesh(g, h.mat[i]); o.frustumCulled = false; o.renderOrder = i; scene.add(o); }); }; show(h, a);
  if (two) { const e = a.slice(), bend = +(q.get('bend') ?? 0); e[0] = articJoint(bus); e[4] = Math.cos(bend); e[5] = Math.sin(bend); e[17] = -bend; show(heroBus(shared, bus, 'rear', m2, lite), e); }
  setEnv(shared, { sunDir: new THREE.Vector3(0.45, 0.62, 0.64).normalize(), sunColor: new THREE.Color('#fff3e2'), sunIntensity: day ? 9 : 0, skyColor: new THREE.Color('#d6e6ff'), groundColor: new THREE.Color('#8c8578'), ambientIntensity: day ? 3 : 0.1, night: day ? 0 : 1 });
  const rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, k: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform float k;varying vec2 v;
vec3 curve(vec3 x){ const float P=1.,a=1.,m=.22,l=.26; float l0=(P-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1); vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2,T=m*pow(x/m,vec3(1.18)),S=P-(P-S1)*exp(-(C2/P)*(x-S0)),L=m+a*(x-m); return T*w0+L*w1+S*w2; }
void main(){ vec3 c=vec3(0.); vec2 e=.25/vec2(${W}.,${H}.); for(int i=0;i<4;i++) c+=min(texture2D(t,v+e*vec2(i%2==0?-1.:1.,i<2?-1.:1.)).rgb,8.); c=curve(c*.25*k); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }` })), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const shot = (v, ev = 0, fov = cam.fov) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3], v[4], v[5]); cam.updateMatrixWorld(); shared.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); shared.uEye.value.copy(cam.position); r.setRenderTarget(rt); r.setClearColor(day ? 0x9fb4cc : 0x050506); r.clear(); r.render(scene, cam); r.setRenderTarget(null); quad.material.uniforms.k.value = 2 ** ev; r.render(qs, qc); };
  await r.compileAsync(scene, cam); shot((q.get('cam') ?? '-2.1,0,2.62,6,0,2.25').split(',').map(Number), +(q.get('ev') ?? 0)); window.SHOT = (...o) => { shot(...o); return c.toDataURL('image/png'); }; window.READY = true;
}
