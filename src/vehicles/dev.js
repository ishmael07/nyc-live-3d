import { createShowcase } from './showcase.js';
import { CAR_CLASSES, BUS_MODELS } from './fleet.js';
const q = new URLSearchParams(location.search), mode = q.get('mode') ?? 'lineup', root = document.getElementById('root');
const routeOf = { R62: 3, R62A: 1, R142: 2, R142A: 4, R188: '7X', R143: 'L', R160: 'F', R179: 'C', R211A: 'A', R211T: 'G', R211S: 'SI', R46: 'N', R68: 'D', R68A: 'B', R44: 'SI' };
const busOf = { XD40: ['B41', 'KINGS PLAZA', 0, 'new', 7512], XDE40: ['Q58', 'FLUSHING MAIN ST', 0, 'new', 9512], XE40: ['B32', 'LONG ISLAND CITY', 0, 'new', 4970], XN40: ['BX36', 'SOUNDVIEW', 0, 'new', 700], C40LF: ['Q10', 'JFK AIRPORT', 0, 'old', 520], LFS: ['M104', 'WEST HARLEM', 0, 'new', 8600], LFSH: ['S53', 'BAY RIDGE', 0, 'new', 9700], LFSE: ['Q25', 'JAMAICA', 0, 'new', 5026],
  O7H: ['M5', 'WASHINGTON HTS', 0, 'old', 4120], O7D: ['B1', 'BAY RIDGE', 0, 'old', 7012], XD60: ['M15+', 'SOUTH FERRY', 1, 'new', 6050], XE60: ['M14D+', 'ABINGDON SQ', 1, 'new', 4955], LFSA: ['BX12+', 'BAY PLAZA', 1, 'old', 5820], X345: ['SIM1C', 'ELTINGVILLE', 0, 'new', 1400], D4500: ['QM2', 'BAY TERRACE', 0, 'old', 2260] };
window.READY = false;
if (mode === 'lineup') {
  const views = { front: { az: -0.55, el: 0.14 }, left: { az: 0.55, el: 0.14 }, face: { az: 0, el: 0.05 }, side: { az: -Math.PI / 2, el: 0.03 }, sideL: { az: Math.PI / 2, el: 0.03 }, rear: { az: Math.PI - 0.6, el: 0.2 }, back: { az: Math.PI, el: 0.05 }, top: { az: -0.8, el: 0.85 }, close: { az: -0.5, el: 0.06, zoom: 2.6, x: 6 } };
  const v = views[q.get('view') ?? 'front'], grid = document.createElement('div'); grid.id = 'grid'; root.append(grid); grid.style.setProperty('--w', (q.get('w') ?? 420) + 'px');
  const W = +(q.get('w') ?? 420), H = +(q.get('h') ?? 230);
  const cv = document.createElement('canvas'); cv.style.cssText = `width:${W}px;height:${H}px;position:fixed;left:-9999px`; document.body.append(cv);
  const sc = createShowcase(cv, { autoRotate: false }), only = q.get('only')?.split(',');
  const list = [...Object.keys(CAR_CLASSES).map((k) => ({ cls: k, route: routeOf[k] })), ...Object.keys(BUS_MODELS).map((k) => { const [route, dest, sbs, livery, number] = busOf[k]; return { busModel: k, route, dest, sbs: !!sbs, livery, number }; })].filter((x) => !only || only.includes(x.cls ?? x.busModel));
  for (const x of list) {
    const bus = !!x.busModel, vv = { ...v }; if (vv.x) vv.x = ((bus ? BUS_MODELS[x.busModel].len : CAR_CLASSES[x.cls].body) / 2) * 0.86;
    await sc.setVehicle({ ...x, view: vv, night: q.has('night'), headlights: q.get('view') !== 'rear' && q.get('view') !== 'back', tail: q.get('view') === 'rear' || q.get('view') === 'back', autoRotate: false, bend: 0.25, cab: !q.has('nocab') });
    sc.render(); const t = sc.tris();
    const f = document.createElement('figure'), i = new Image(); i.src = cv.toDataURL(); if (q.has('night')) { f.style.background = '#1a2030'; f.style.color = '#dfe5ee'; }
    const c = document.createElement('figcaption'); c.textContent = `${x.cls ?? BUS_MODELS[x.busModel].name} — route ${x.route} — ${t} triangles`; f.append(i, c); grid.append(f);
  }
  sc.dispose(); window.READY = true;
} else if (mode === 'hero') { // one vehicle from very close: cls|bus, cam = name or ex,ey,ez,tx,ty,tz, fov, doors, night, tunnel
  const cls = q.get('cls') ?? 'R160', bus = q.get('bus'), C = bus ? BUS_MODELS[bus] : CAR_CLASSES[cls], X = (bus ? C.len : C.body) / 2, D = bus ? 0 : C.doors === 3 ? 0 : C.body > 20 ? 2.9 : 2.21, fl = C.floor ?? 0.4, W = +(q.get('w') ?? 1280), H = +(q.get('h') ?? 760);
  const cams = { front6: [X + 5.6, 2.2, 2.1, X, 0, 2.0], face: [X + 5, 0, 2.0, X, 0, 2.0], front3: [X + 2.6, 1.4, 2.5, X, 0.2, 2.2], side3: [1.0, -4.3, fl + 1.65, 0.2, 0, fl + 0.95], side2: [0.8, -3.2, fl + 1.6, 0.3, 0, fl + 1.0], along: [X + 1.5, -2.7, fl + 1.5, 0, -1.2, fl + 0.7], door: [D + 0.5, -3.0, fl + 1.6, D, 1, fl + 0.95], truck: [X - 0.6, -4.2, 1.2, X - 2.6, -0.8, 0.7], cabside: [X + 1.6, -3.4, fl + 1.5, X - 1.5, -0.6, fl + 1.0], roof: [X + 5, 5, 8, 0, 0, 2.5], rear6: [-X - 5.6, 2.2, 2.1, -X, 0, 1.8], far: [X + 9, -10, 4, 1, 0, 1.6] };
  const v = cams[q.get('cam') ?? 'front6'] ?? q.get('cam').split(',').map(Number), c = document.createElement('div'); c.style.cssText = `width:${W}px;height:${H}px;background:${q.has('tunnel') ? '#0b0b0d' : q.has('night') ? 'linear-gradient(#182138,#2a3048 55%,#23252b 56%,#1c1d21)' : 'linear-gradient(#9cc3ea,#e3eef7 54%,#8f8d88 56%,#77756f)'}`; root.append(c);
  const t0 = performance.now(), [route, dest, sbs, livery, number] = bus ? busOf[bus] : [q.get('route') ?? routeOf[cls]];
  const sc = createShowcase(c, { ...(bus ? { busModel: bus, sbs: !!sbs, livery, number, bend: +(q.get('bend') ?? 0) } : { cls }), route, dest: q.get('dest') ?? dest, doors: +(q.get('doors') ?? 0), night: q.has('night'), tunnel: q.has('tunnel'), autoRotate: false, cab: !q.has('nocab'), tail: q.has('tail'), headlights: !q.has('tail'), hero: !q.has('near'), view: { eye: v.slice(0, 3), target: v.slice(3), fov: +(q.get('fov') ?? 48) } });
  await sc.ready; sc.render(); window.STATS = { tris: sc.tris(), ms: Math.round(performance.now() - t0) }; window.READY = true;
} else if (mode === 'station') { const { station } = await import('../live/dev-station.js'); await station(root, q);
} else if (mode === 'ride') { const { ride } = await import('./dev-ride.js'); await ride(root, q, routeOf, busOf);
} else if (mode === 'turn') {
  const c = document.createElement('div'); c.style.cssText = 'width:min(100vw,900px);height:420px;margin:auto'; root.append(c); createShowcase(c, { cls: q.get('cls') ?? 'R160', route: q.get('route') ?? 'F' }); window.READY = true;
} else import('./dev-scene.js').then((m) => m.run(root, q, mode));
