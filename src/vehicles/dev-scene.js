// Test scenes on a real (empty) MapLibre map, using the app's scene layer: "scene" = a street with one train per class, "stress" = 5,500 cars + 3,500 buses
import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import { createSceneLayer } from '../scene.js';
import { env, updateEnv } from '../env.js';
import { toLngLat } from '../geo.js';
import { createVehicles, vehicleScale, CAR_CLASSES, BUS_MODELS, LINE_FLEET, pickClass } from './index.js';
import { ROUTES } from './signs.js';

const t0speed = (q) => +(q.get('speed') ?? 0);
export function run(root, q, mode) {
  const div = document.createElement('div'); div.id = 'stage'; root.append(div); const info = document.createElement('div'); info.id = 'info'; root.append(info);
  const at = (q.get('at') ?? '0,0').split(',').map(Number);
  const map = new maplibregl.Map({ container: div, center: toLngLat(at[0], at[1]), zoom: +(q.get('zoom') ?? (mode === 'stress' ? 13.4 : 18.2)), pitch: +(q.get('pitch') ?? 62), bearing: +(q.get('bearing') ?? 30), maxPitch: 80, maxZoom: 23, canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': q.get('hour') && (+q.get('hour') > 17 || +q.get('hour') < 6) ? '#1b2130' : '#b9bdb8' } }] } });
  updateEnv(new Date(`2026-09-21T${(q.get('hour') ?? '11').padStart(2, '0')}:00:00-04:00`));
  if (q.has('tunnel')) { env.night = 1; env.sunIntensity = 0.5; env.sunColor.set(0xfff1d8); env.sunDir.set(0.2, 0.3, 0.93); env.skyColor.set(0xf2ead8); env.groundColor.set(0x6a645c); env.ambientIntensity = 1.5; } // as main.js does
  const sc = createSceneLayer({ env }), v = createVehicles({ map, env, quality: q.get('quality') ?? 'high' }); sc.addModule(v);
  const trains = [], buses = [], col = (r) => ROUTES[r]?.[1] ?? '#888';
  const mk = (id, route, cls, n, x, y, z, h, ug = 0) => ({ id, route, cls, color: col(route), state: ug ? 'underground' : 'surface', headlightsOn: true, base: [x, y, z, h, ug], cars: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, heading: h, pitch: 0, len: 0, ug })) });
  const lay = (t, s) => { const [x, y, z, h] = t.base, L = CAR_CLASSES[t.cls].len * s; t.cars.forEach((c, i) => { c.x = x - Math.cos(h) * L * i; c.y = y - Math.sin(h) * L * i; c.z = z; }); };
  if (mode === 'stress') {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), routes = Object.keys(LINE_FLEET).filter((r) => r !== 'S' && r !== 'SIR'); let cars = 0;
    while (cars < 5500) { const r = routes[(rnd() * routes.length) | 0], p = pickClass(r, 't' + cars); trains.push(mk('t' + cars, r, p.cls, p.cars, (rnd() - 0.5) * 9000, (rnd() - 0.5) * 9000, 0, rnd() * 6.28, rnd() < 0.6 ? 1 : 0)); cars += p.cars; }
    const nums = [7512, 8600, 9512, 5820, 6050, 4970, 520, 1400, 2260, 700, 9700, 4120];
    for (let i = 0; i < 3500; i++) { const h = rnd() * 6.28; buses.push({ id: 'MTA NYCT_' + (nums[i % nums.length] + (i % 40)), route: 'M' + (i % 120), x: (rnd() - 0.5) * 9000, y: (rnd() - 0.5) * 9000, z: 0, heading: h, headingRear: h - 0.2, color: '#1c4fa3', dest: 'TEST', sbs: i % 9 === 0 }); }
  } else if (mode === 'bench') { // 60 trains and 200 buses in view, all moving: JS time per frame
    const cls = Object.keys(CAR_CLASSES), bm = Object.keys(BUS_MODELS); for (let i = 0; i < 60; i++) { const t = mk('t' + i, 'F', cls[i % cls.length], 10, 60 + (i % 3) * 30, (i - 30) * 9, 0, 0); t.go = 12; t.dest = 'CONEY ISLAND'; trains.push(t); }
    for (let i = 0; i < 200; i++) buses.push({ id: 'b' + i, route: 'B' + (i % 40), model: bm[i % bm.length], livery: 'new', x: ((i % 20) - 10) * 24, y: (((i / 20) | 0) - 5) * 40 + 4.5, z: 0, heading: 0, headingRear: 0, color: '#1c4fa3', dest: 'BAY RIDGE', sbs: i % 9 === 0 });
  } else {
    const list = Object.keys(CAR_CLASSES), rt = { R62: '3', R62A: '1', R142: '2', R142A: '4', R188: '7', R143: 'L', R160: 'F', R179: 'C', R211A: 'A', R211T: 'G', R211S: 'SI', R46: 'N', R68: 'D', R68A: 'B', R44: 'SI' };
    list.forEach((c, i) => trains.push(mk('t' + c, rt[c], c, 4, 20 + i * 1.5, 40 - i * 6, 0, 0, q.has('ug') ? 1 : 0)));
    Object.keys(BUS_MODELS).forEach((m, i) => buses.push({ id: 'x' + m, route: ['M15+', 'B41', 'Q58', 'BX12+'][i % 4], model: m, livery: i % 3 ? 'new' : 'old', x: 52, y: 40 - i * 5, z: 0, heading: 0, headingRear: -0.25, color: '#1c4fa3', dest: 'SOUTH FERRY', sbs: i % 4 === 0 || i % 4 === 3 }));
    if (q.has('hi')) v.setHighlight('tR160');
  }
  for (const t of trains) { t.doors = +(q.get('doors') ?? 0); t.doorSide = q.get('side') ?? 'R'; t.speed = +(q.get('speed') ?? 0); t.inTunnel = q.has('tunnel'); if (t.inTunnel) for (const c of t.cars) c.ug = 0; } for (const b of buses) { b.doors = +(q.get('doors') ?? 0); b.speed = t0speed(q); }
  if (q.has('eye')) { // ride camera, like the app's
    const [x, y, z, tx, ty, tz] = q.get('eye').split(',').map(Number), cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 52), innerWidth / innerHeight, 0.12, 1400); cam.up.set(0, 0, 1); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    sc.override = { matrix: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), zoom: 21, clear: q.has('tunnel') ? [0.012, 0.012, 0.016] : null };
  }
  v.setTrains(trains); v.setBuses(buses);
  sc.addModule({ update(ctx) { const s = vehicleScale(ctx.zoom); if (mode === 'bench') { for (const t of trains) t.base[0] += (t.speed = 12) * ctx.dt; for (const b of buses) b.x += (b.speed = 8) * ctx.dt; } for (const t of trains) lay(t, s); } });
  window.LOG = []; window.V = v; window.map = map; let n = 0, t0 = 0; const N0 = +(q.get('n') ?? 60);
  map.on('load', () => map.addLayer(sc.layer));
  map.on('error', (e) => console.log('map error', e.error?.message));
  map.on('render', () => { if (!map.getLayer('scene3d')) return; n++; window.PEAK = Math.max(window.PEAK ?? 0, v.stats.cpu); window.LOG.push([v.stats.cpu, v.stats.jobs, v.stats.cars, v.stats.hero]); if (n === N0) t0 = performance.now(); if (n > N0) { const s = v.stats; window.STATS = { ...s, peak: +window.PEAK.toFixed(1), cpu: +s.cpu.toFixed(2), frame: +((performance.now() - t0) / (n - N0)).toFixed(1) }; info.textContent = JSON.stringify(window.STATS); }
    if (n < N0 + (mode === 'bench' ? 160 : 15)) map.triggerRepaint(); else { window.READY = true; if (q.has('live')) map.triggerRepaint(); } });
}
