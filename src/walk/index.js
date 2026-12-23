// On foot in the live city. Loaded only when somebody starts walking.
import * as THREE from 'three';
import './walk.css';
import { toLocal, toLngLat } from '../geo.js';
import { createView } from './view.js';
import { createStreets } from './streets.js';
import { createControls } from './controls.js';
import { createPlayer } from './player.js';
import { createLamps } from './lamps.js';
import { createProps } from './props.js';
import { createTraffic } from './traffic.js';

export async function createWalk(app) {
  const { map, sc, env, quality, base, buildings, entrances } = app, low = quality === 'low', el = document.getElementById('walk');
  const view = createView({ env, quality, city: buildings }), streets = createStreets({ quality, base: `${base}data/map/` }), ctl = createControls(el), me = createPlayer({ cam: view.cam }), inp = { x: 0, y: 0, run: false, dx: 0, dy: 0, zoom: 0 };
  view.scene.add(streets.group); let on = false, lastT = 0, time = 0, seen = [1e9, 0], hidden = [], saved = null; const VP = new THREE.Matrix4(), focus = new THREE.Vector3(), parts = [];
  const outdoors = { height: streets.height, collide: (q, r) => streets.collide(q, r, walk.traffic.near), clear: streets.clear, room: 0, top: null }; let world = outdoors;
  const ctx = { dt: 0, t: 0, eye: view.cam.position, player: me, camera: view.cam, env, weather: view.weather, streets };
  const handlers = ['dragPan', 'dragRotate', 'scrollZoom', 'touchZoomRotate', 'touchPitch', 'doubleClickZoom', 'keyboard', 'boxZoom'];
  const walk = {
    view, streets, me, ctl, inside: false, get active() { return on; },
    enter({ x, y, heading = 1 }) {
      if (!on) {
        on = true; for (const h of handlers) map[h]?.disable(); map.stop(); saved = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
        hidden = map.getLayersOrder().filter((id) => id !== sc.layer.id).map((id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible']); for (const [id] of hidden) map.setLayoutProperty(id, 'visibility', 'none');
        map.setPadding({ left: 0, right: 0, top: 0, bottom: 0 }); buildings.setOverlay(false); entrances.group.position.z = 0.15; el.hidden = false; document.body.classList.add('walking'); ctl.set(true); app.relight(); app.cityVisible(); view.snap(); sc.pipe = pipe;
      }
      world = outdoors; me.place(x, y, 0.15, heading); seen = [1e9, 0]; streets.update(x, y); lastT = 0;
    },
    exit() {
      if (!on) return; on = false; walk.inside = false; ctl.set(false); sc.pipe = null; sc.override = null; for (const h of handlers) map[h]?.enable(); for (const [id, v] of hidden) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v); hidden = [];
      buildings.setOverlay(true); entrances.group.position.z = 0; el.hidden = true; document.body.classList.remove('walking'); app.relight(); app.cityVisible(); map.jumpTo({ center: toLngLat(me.x, me.y), zoom: 17, pitch: 58, bearing: 90 - (me.yaw * 180) / Math.PI, padding: saved.padding }); app.onExit?.();
    },
    relight() { if (on) { if (walk.inside) view.under(1.5); else view.relight(); } },
    frame(now, t) {
      if (!on) return; const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0.016; lastT = t; time += dt; ctx.dt = dt; ctx.t = time; ctx.now = now;
      ctl.read(inp, dt); me.look(inp); if (ctl.take('view')) me.first = !me.first; if (ctl.take('back')) walk.exit(); if (!on) return;
      me.walk(inp, dt, world, ctl.take('jump')); const cv = map.getCanvas(); me.camera(dt, world, cv.width / cv.height, time);
      if (world === outdoors) streets.update(me.x, me.y); for (const p of parts) p.update(ctx);
      if (Math.hypot(me.x - seen[0], me.y - seen[1]) > 5) { seen = [me.x, me.y]; map.jumpTo({ center: toLngLat(me.x, me.y), zoom: 17, pitch: 0, bearing: 0 }); }
      VP.multiplyMatrices(view.cam.projectionMatrix, view.cam.matrixWorldInverse); sc.override = { matrix: VP, zoom: 18, clear: walk.inside ? [0.012, 0.012, 0.016] : null };
    },
  };
  const lamps = createLamps({ low }), props = createProps({ streets, lamps, quality }); view.scene.add(props.group); parts.push(props); walk.props = props; walk.lamps = lamps;
  const traffic = createTraffic({ streets, quality, buses: () => app.bus.map.values() }); view.scene.add(traffic.group); parts.push(traffic); walk.traffic = traffic;
  function pipe(renderer, scene, camera) { focus.set(me.x + Math.cos(me.yaw) * (low ? 9 : 18), me.y + Math.sin(me.yaw) * (low ? 9 : 18), 0); view.render(renderer, scene, camera, focus, walk.inside, time); }
  const doll = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2, 6, 16).rotateX(Math.PI / 2).translate(0, 0, 0.87), new THREE.MeshStandardMaterial({ color: 0x884422 })); doll.castShadow = true; view.scene.add(doll); parts.push({ update() { doll.position.set(me.x, me.y, me.z); doll.visible = !me.first; } });
  void toLocal; return walk;
}
