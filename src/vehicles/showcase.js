// Turntable view of one real-size car or bus for the info card. Own small renderer, draws only while visible.
import * as THREE from 'three';
import { M, sharedUniforms, setEnv, classUniforms, vehicleMaterial } from './material.js';
import { bulletTexture, bulletsReady, TextAtlas, routeLayer, ROUTES, LINE_NAME } from './signs.js';
import { trainLook } from './trains.js';
import { busLook, articJoint } from './buses.js';
import { carClass, busModel, hash, hasBikeRack } from './fleet.js';
import { heroTrain, heroBus, HERO_ATTR, HERO_N } from './hero.js';
import { noiseReady } from './hero-material.js';
import { requestModel, toGeometry } from './models.js';

const DAY = { sunDir: new THREE.Vector3(0.55, 0.45, 0.70).normalize(), sunColor: new THREE.Color('#fff3e2'), sunIntensity: 2.5, skyColor: new THREE.Color('#d6e6ff'), groundColor: new THREE.Color('#8c8578'), ambientIntensity: 1.5, night: 0 };
const fract = (x) => x - Math.floor(x);
export function carNumber(cls, key, cars = 10) { // a plausible number inside the class' real range (the feed has none)
  const c = carClass(cls), r = (cars === 8 && c.numbers8) || c.numbers;
  const step = c.set.length === 4 || (cars === 8 && c.numbers8) ? 4 : 5, n = Math.max(1, Math.floor((r[1] - r[0] + 1 - cars) / step) + 1); // sets start at a multiple
  return r[0] + (hash(key) % n) * step;
}
export const busText = (route, dest, sbs) => { const r = String(route ?? '').replace(/^.*_/, '').replace('+', '-SBS'); return (r + (dest ? '  ' + String(dest).toUpperCase() : sbs ? '  SELECT BUS' : '')).slice(0, 34); };

/**
 * createShowcase(canvas | container, { cls | busModel, route, dest, cab, night, autoRotate, number, livery, sbs, view:{az,el,zoom | eye,target,fov},
 *   hero = true (close-up model), lite (fewer triangles, for phones), doors 0..1, doorSide 'R'|'L', tunnel })
 * -> { setVehicle(opts), resize(), dispose(), render(), canvas, ready }
 * The model is built and its shaders are compiled in the background; `ready` (also returned by setVehicle) resolves once it is shown.
 */
export function createShowcase(target, opts = {}) {
  const lite = !!opts.lite, own = !(target instanceof HTMLCanvasElement), canvas = own ? document.createElement('canvas') : target;
  if (own) { canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y'; target.appendChild(canvas); }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 2, 0.5, 200), text = new TextAtlas(16);
  cam.up.set(0, 0, 1);
  const shared = sharedUniforms(text.texture, bulletTexture());
  const group = new THREE.Group(); scene.add(group);
  let o = {}, az = -0.62, el = 0.16, zoom = 1, len = 18, h = 3.7, raf = 0, last = 0, drag = null, idle = 0, dead = false;
  const shadowTex = shadowTexture();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 }));
  scene.add(shadow);

  function clear() { for (const m of [...group.children]) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } }
  function addHero(h, inst) {
    const all = new Float32Array(HERO_N); all.set(inst); const ib = new THREE.InstancedInterleavedBuffer(all, HERO_N, 1);
    h.geo.forEach((g, i) => { g.instanceCount = 1; HERO_ATTR.forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); const mesh = new THREE.Mesh(g, h.mat[i]); mesh.frustumCulled = false; mesh.renderOrder = i; group.add(mesh); });
  }
  function add(raw, look, a, b, c, d) {
    const g = toGeometry(raw); g.instanceCount = 1;
    const arr = new Float32Array([...a, ...b, ...c, ...d]), ib = new THREE.InstancedInterleavedBuffer(arr, 16, 1);
    ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
    const mesh = new THREE.Mesh(g, vehicleMaterial(classUniforms(shared, look), 'normal')); mesh.frustumCulled = false; group.add(mesh);
  }
  let turn = 0, ready = Promise.resolve(), size = [18, 3.7];
  function setVehicle(n) { // the previous vehicle stays until the new one can be drawn
    const mine = ++turn, hero = n.hero !== false, bus = !!n.busModel, id = bus ? busModel(n.busModel).id : carClass(n.cls).name, kind = hero ? (bus ? 'heroBus' : 'heroCar') : bus ? 'bus' : 'car';
    return (ready = Promise.all([requestModel(kind, id, bus ? 'front' : n.cab !== false ? 'cab' : 'mid', lite), bus && busModel(id).artic ? requestModel(kind, id, 'rear', lite) : null, bulletsReady(), noiseReady()]).then(([first, second]) => {
      if (dead || mine !== turn) return; const old = [...group.children]; text.begin(); build({ ...n, busModel: bus ? id : undefined, cls: bus ? undefined : id }, first, second);
      const fresh = group.children.filter((m) => !old.includes(m)); for (const m of fresh) m.visible = false;
      return renderer.compileAsync(scene, cam).then(() => { if (dead) return; for (const m of old) if (m.parent) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } if (mine === turn) { for (const m of fresh) m.visible = true; fit(); render(); } });
    }).catch((e) => { if (!dead) console.warn('showcase', e); }));
  }
  function build(n, first, second) {
    o = n;
    const col = new THREE.Color(o.color ?? ROUTES[o.route]?.[1] ?? '#1c4fa3'), flags = (o.headlights === false ? 0 : 1) + (o.tail ? 2 : 0) + (o.tunnel ? 8 : 0) + (o.busModel && hasBikeRack(o.route) ? 32 : 0), hero = o.hero !== false, open = o.doors ?? 0;
    if (o.busModel) {
      const m = busModel(o.busModel), look = busLook(o.busModel), liv = (o.livery === 'old' ? 1 : 0) + (o.sbs ? 2 : 0), bend = o.bend ?? 0;
      const d = [text.get(String(o.route ?? '').replace(/^.*_/, '')), text.get(busText(o.route, o.dest, o.sbs)), o.number ?? 0, liv], c = [col.r, col.g, col.b, 0];
      if (hero) {
        addHero(heroBus(shared, o.busModel, 'front', first, lite), [0, 0, 0, 1, 1, 0, 0, flags | (m.artic ? 0 : 2), ...c, ...d, open, 0, 0, 0]);
        if (m.artic) addHero(heroBus(shared, o.busModel, 'rear', second, lite), [articJoint(o.busModel), 0, 0, 1, Math.cos(bend), Math.sin(bend), 0, (flags & 8) | 2, ...c, ...d, open, -bend, 0, 0]);
      } else { add(first.raw[0], look, [0, 0, 0, 1], [1, 0, 0, flags | (m.artic ? 0 : 2)], c, d);
      if (m.artic) add(second.raw[0], { ...look, xoff: articJoint(o.busModel) }, [articJoint(o.busModel), 0, 0, 1], [Math.cos(bend), Math.sin(bend), 0, 2], c, d); }
      size = [m.len, m.shape === 'coach' ? 3.6 : 3.2];
    } else {
      const c = carClass(o.cls);
      const d = [routeLayer(o.route), text.get(o.dest ? String(o.dest).toUpperCase() : LINE_NAME[o.route]), o.number ?? carNumber(o.cls, o.route + 'x'), 0];
      if (hero) addHero(heroTrain(shared, o.cls, first), [0, 0, 0, 1, 1, 0, 0, flags, col.r, col.g, col.b, 0, ...d, o.doorSide === 'L' ? 0 : open, o.doorSide === 'L' ? open : 0, 0.3, 0]);
      else add(first.raw[0], trainLook(o.cls), [0, 0, 0, 1], [1, 0, 0, flags], [col.r, col.g, col.b, 0], d);
      size = [c.body, c.h];
    }
  }
  function fit() {
    [len, h] = size;
    shadow.scale.set(len * 1.12, 4.6, 1); shadow.position.z = 0.005;
    if (o.view) { az = o.view.az ?? az; el = o.view.el ?? el; zoom = o.view.zoom ?? zoom; }
  }
  function resize() {
    const w = canvas.clientWidth || canvas.width || 320, hh = canvas.clientHeight || canvas.height || 160;
    renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); render();
  }
  const tgt = new THREE.Vector3();
  function render() {
    if (dead) return;
    const env = o.env ?? (o.night ? { ...DAY, night: 1, sunIntensity: 0.4, sunColor: new THREE.Color('#8fa8d8'), skyColor: new THREE.Color('#25345c'), groundColor: new THREE.Color('#1a1c26'), ambientIntensity: 0.9 } : DAY);
    setEnv(shared, env);
    // fit the turned vehicle into the picture
    const across = Math.abs(Math.sin(az)) * len + Math.abs(Math.cos(az)) * 3, t = Math.tan((cam.fov * Math.PI) / 360);
    const dist = (Math.max(across / (2 * t * cam.aspect), h / (2 * t)) * 1.16 + Math.abs(Math.cos(az)) * len * 0.5) / zoom;
    tgt.set(o.view?.x ?? 0, 0, h * 0.5);
    cam.position.set(tgt.x + Math.cos(az) * Math.cos(el) * dist, Math.sin(az) * Math.cos(el) * dist, h * 0.5 + Math.sin(el) * dist); cam.lookAt(tgt); cam.updateMatrixWorld();
    if (o.view?.eye) { cam.fov = o.view.fov ?? 45; cam.near = 0.05; cam.updateProjectionMatrix(); cam.position.set(...o.view.eye); cam.lookAt(...o.view.target); cam.updateMatrixWorld(); }
    shared.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); shared.uEye.value.copy(cam.position);
    renderer.render(scene, cam);
  }
  function loop(t) {
    if (dead) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (!drag && o.autoRotate !== false && performance.now() - idle > 1500) { az += dt * 0.35; if (canvas.offsetParent !== null) render(); }
  }
  const down = (e) => { drag = [e.clientX, e.clientY, az, el]; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (!drag) return; az = drag[2] - (e.clientX - drag[0]) * 0.01; el = Math.max(0.02, Math.min(1.2, drag[3] + (e.clientY - drag[1]) * 0.006)); render(); };
  const up = () => { drag = null; idle = performance.now(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null; ro?.observe(canvas);
  resize(); if (opts.cls || opts.busModel) setVehicle(opts);
  if (opts.autoRotate !== false) raf = requestAnimationFrame(loop);
  return {
    canvas, setVehicle, resize, render, get ready() { return ready; }, tris: () => renderer.info.render.triangles,
    dispose() {
      dead = true; cancelAnimationFrame(raf); ro?.disconnect(); clear(); shadow.geometry.dispose(); shadow.material.dispose(); shadowTex.dispose(); text.texture.dispose();
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      renderer.dispose(); renderer.forceContextLoss(); if (own) canvas.remove();
    },
  };
}
export function shadowTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d');
  g.filter = 'blur(4px)'; g.fillStyle = '#000'; g.fillRect(9, 7, 110, 18);
  return new THREE.CanvasTexture(c);
}
