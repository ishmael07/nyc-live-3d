import './quick.js';
import { createPace, startOf } from './pace.js'; import { createLean } from './lean.js'; import { EASE, createRoad } from './walk/ease.js';
import { CAP, canvasOf, createRoom, drawn, nameOf, sharpness } from './ultra.js'; import { SOFT, pictureFor, power as powerOf } from './power.js'; import { RUNGS, createGovernor } from './walk/gfx/govern.js'; import { createRate } from './walk/rate.js';
import { createBack } from './back.js';
import { createStay, watchGraphics } from './stay.js';
import * as maplibregl from 'maplibre-gl';
import mlWorker from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import * as THREE from 'three';
import { toLocal, toLngLat } from './geo.js';
import { env, updateEnv } from './env.js';
import { daytime, lightButtons } from './walk/daytime.js';
import { createSceneLayer } from './scene.js';
import { buildStyle, applyEnv, registerProtocol, setGroundSeason, setGroundCover } from './city/style.js';
import { dataUrl, tidy } from './city/source.js';
import { watchVersion } from './update.js';
import { createBuildings } from './city/buildings.js';
import { createVehicles, vehicleScale, createShowcase } from './vehicles/index.js';
import { pickClass, CAR_CLASSES, busModelFor, busModel } from './vehicles/fleet.js';
import { Network } from './live/network.js'; import { poise } from './live/motion.js'; import { buried } from './live/apart.js'; import { LIFT } from './city/spans.js';
import { Live } from './live/feeds.js';
import { Buses } from './live/buses.js';
import { Timetable, nyParts } from './live/timetable.js';
import { createMarkers } from './live/markers.js';
import { createStructure } from './live/structure.js';
import { trueRails, trueLines } from './walk/levels/true.js'; import { hills } from './height.js'; import { hilly, without, afterFirst } from './hillswitch.js'; import { settings } from './settings.js';
import { createEntrances } from './live/entrances.js';
import { createTunnel } from './live/tunnel.js';
import { createParked } from './city/parked.js';
import { createSound } from './audio/sound.js';
import { createRide } from './live/ride.js';
import { GOOGLE_KEY } from './config.js';
import { buildAtlas, drawBullet, bulletSVG } from './ui/bullets.js';
import { buildSearch } from './ui/search.js';
import { createPanel, isSBS, esc } from './ui/panel.js';
import { createDip } from './ui/dip.js';
import { year } from './year.js';
import { ask, everyPicture, quiet } from './every.js';
import { createNear } from './near/index.js';
import { createClock } from './walk/steady.js';

const BASE = new URL('./', location.href.split('#')[0].split('?')[0]).href;
const params = new URLSearchParams(location.search);
const $ = (i) => document.getElementById(i);
const J = (f) => fetch(dataUrl(`${BASE}data/${f}`)).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
const phone = matchMedia('(max-width:760px)').matches;
const hand = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) <= 760; // a phone, also when it is held sideways
const chosen = (() => { try { return localStorage.getItem('graphics'); } catch { return null; } })(); // what was chosen here before, by the visitor or because the device was too slow
const power = powerOf.look({ store: (() => { try { return localStorage; } catch { return null; } })(), touch: phone || hand, memory: navigator.deviceMemory || 8 }), auto = !params.get('q') && !chosen;
const quality = params.get('q') || chosen || pictureFor({ kind: power.kind, phone: phone || hand, cores: navigator.hardwareConcurrency || 8, memory: navigator.deviceMemory || 8 }); power.begin(quality);
/** How sharp the map begins: as it had settled here in the last month, else by what the card can do. */
const begin = () => { let was = 0; try { const k = JSON.parse(localStorage.getItem('sharp') || 'null'); if (k && k[0] === quality && Date.now() - k[2] < 2.6e9) was = k[1]; } catch { /* the first time */ } return startOf({ ratio: sharpness(quality, devicePixelRatio, innerWidth, innerHeight), kind: power.kind, w: innerWidth, h: innerHeight, was }); };

let toastT; function toast(m, ms = 4200) { const t = $('toast'); t.textContent = m; t.hidden = false; t.onclick = null; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms); }

async function boot() {
  let walk = null, near = null /* the world of the walk under the camera of the map: near/index.js */, wanted = false; // the on-foot mode, loaded when first used; wanted: false again once something else was chosen while it was still on its way
  const stay = createStay({ where: () => (walk?.active ? { at: [walk.me.x, walk.me.y, walk.me.yaw, walk.place.kind === 'street' ? 0 : 1], light: lighting.mode, sky: walk.weather.held } : null) });
  addEventListener('pagehide', stay.leave); addEventListener('pageshow', (e) => { if (e.persisted) stay.returned(); });
  const lighting = { get mode() { return daytime.light; } }; { const v = stay.kept?.light || params.get('light'); if (v) daytime.show(v); } daytime.on(() => relight()); // the clock of the light: walk/daytime.js
  let real = null; // the photographed city, while it is switched on
  const lightDate = () => {
    if (!real?.shown) return daytime.date; const p = nyParts(year.now()); return new Date(year.now() + (13 - (+p.hour + +p.minute / 60)) * 3600000); // Google's photos are taken by day
  };
  updateEnv(lightDate());
  hills.start({ base: `${BASE}data/map/`, on: hilly(location.search) }); const lines = trueLines(`${BASE}data/map/`).catch(() => 0); if (hills.on) hills.far().catch(() => 0); // on the hills only, on their way while the rest is: the true heights of the tracks
  const [subway, busJson, places, structure, linesGeo, looks, plats] = await Promise.all([J('subway.json'), J('bus.json'), J('places.json'), J('structure.json'), J('lines.geojson'), J('stations.json'), J('platforms.json')]);
  const net = Object.assign(new Network(subway), { layouts: plats }), bus = new Buses(busJson, BASE);
  await lines; await trueRails(net, `${BASE}data/map/`).catch(() => 0);
  const busStops = busJson.stops; for (const s of busStops) { const [x, y] = toLocal(s[2], s[3]); s[5] = x; s[6] = y; }
  const routeStops = new Map(); busStops.forEach((s, i) => { for (const r of s[4]) { const id = bus.order[r]; if (!routeStops.has(id)) routeStops.set(id, []); routeStops.get(id).push([s[5], s[6], i]); } }); bus.stopsOf = (id) => routeStops.get(id);
  const stopIx = new Map(busStops.map((s, i) => [s[0], i]));
  const stopById = (id) => { const i = stopIx.get(String(id).replace(/^.*_/, '')); return i == null ? null : Object.assign([...busStops[i]], { i }); };
  $('bootmsg').textContent = 'Finding every train';

  maplibregl.setWorkerUrl(mlWorker);
  registerProtocol(maplibregl);
  const map = new maplibregl.Map({
    container: 'map', style: buildStyle(env, { baseUrl: BASE, quality }), center: [-73.9855, 40.7485], zoom: phone ? 14.2 : 14.8, pitch: 58, bearing: -24,
    minZoom: 9, maxZoom: 23, maxPitch: 80, maxBounds: [[-74.75, 40.25], [-73.2, 41.15]], attributionControl: { compact: true }, canvasContextAttributes: { antialias: quality !== 'low' && (devicePixelRatio < 1.75 || power.kind > 1) /* four samples for each point of a fine screen are a tenth of what a laptop's memory can carry, and the walk, which smooths its edges itself, pays for them too */ }, pixelRatio: params.get('pace') === '0' ? sharpness(quality, devicePixelRatio, innerWidth, innerHeight) : begin(), fadeDuration: 150,
  });
  map.touchZoomRotate.enableRotation(); map.dragRotate.enable();
  const live = new Live({ net, bus, loadTimetable: async () => new Timetable(await J('timetable.json'), net) });
  const search = buildSearch({ net, bus, places, busStops });

  const fleetOf = (t) => (t._fleet ||= pickClass(t.route, t.tripId || t.id));
  const vehiclesInfo = {
    classInfo(t) {
      const p = fleetOf(t), c = CAR_CLASSES[p.cls] || {}, sure = p.share === 1;
      return { cls: p.cls, name: `${c.name || p.cls}, ${p.cars} cars`, text: `${c.desc || ''} ${c.builder ? `Built ${c.built} by ${c.builder}.` : ''} ${sure ? '' : 'The MTA feed doesn’t name the cars, so this is the type usually seen on this line.'}` };
    },
    busInfo(b) { const m = (b._m ||= busModelFor(b.id, b.route)), M = busModel(m.id); return { key: m.id, name: M.name, text: `${M.power}, ${Math.round(M.len * 3.281)} feet${m.year ? `, delivered ${m.year}` : ''}.${m.exact ? '' : ' Model estimated from the route.'}` }; },
  };
  const busDest = (b) => {
    const sh = b.sh?.s?.h || bus.loadShape(b.route).list?.find((s) => String(s.d) === String(b.dir))?.h || bus.route(b.route).l;
    return (sh || '').replace(/^(select bus( service)?|sbs|limited|ltd)\s+/i, '').toLowerCase().replace(/(^|[\s/-])\w/g, (c) => c.toUpperCase());
  };

  let pad = { bottom: 0, left: 0, top: 0, right: 0 }, ride = null;
  const below = () => !!ride?.inTunnel || !!walk?.inside;
  const app = {
    finest: RUNGS[quality] && drawn(quality, RUNGS[quality][power.top][0], Math.min(canvasOf(quality, power.kind), innerWidth * innerHeight * sharpness(quality, devicePixelRatio, innerWidth, innerHeight) ** 2), power.kind), autoGraphics: auto,
    net, bus, live, places, busStops, search, vehicles: vehiclesInfo, busDest, stopById, toast, following: null, me: null,
    focusPoint() { return this.me ? { at: this.me, me: true } : { at: map.getCenter().toArray() }; },
    // the panel covers part of the map: keep the subject centred in what is left
    setPadding(b, l, still) { const same = pad.bottom === b && pad.left === l; pad = { bottom: b, left: l, top: 0, right: 0 }; if (same || ride?.active) return; if (!still) map.easeTo({ padding: pad, duration: 320 }); },
    makeShowcase(node, opt) { return createShowcase(node, { lite: quality === 'low', ...opt }); },
    follow(v) { this.following = v ? { ...v, t0: performance.now() } : null; if (v) { const o = this.object(v); if (o) flyTo(o, v, v.type === 'train' ? 18.2 : 19); } },
    object(v) { return v.type === 'train' ? live.trains.get(v.id) : bus.map.get(v.id); },
    onView(v, fly) {
      this.following = null; app.hl = null; focusLine(v.type === 'line' ? v.id : null); focusBusRoute(v.type === 'busroute' ? v.id : v.type === 'bus' ? bus.map.get(v.id)?.route : null); mark(null);
      if (v.type === 'train' || v.type === 'bus') { app.hl = v.id; if (fly) this.follow(v); return; }
      const at = v.type === 'station' ? net.stops[v.id].p : v.type === 'busstop' ? [busStops[v.i][2], busStops[v.i][3]] : v.type === 'area' ? [v.lng, v.lat] : null;
      if (at) mark(at, v.type);
      if (!fly) { map.easeTo({ padding: pad, duration: 320 }); return; }
      if (at) map.flyTo({ center: at, zoom: v.type === 'area' ? (v.wide ? 14.3 : 16) : Math.max(map.getZoom(), 16.3), pitch: Math.max(map.getPitch(), 50), padding: pad, duration: 1800, essential: true });
      else if (v.type === 'line') fit(net.byRoute[v.id] ? [...new Set([...net.byRoute[v.id].N, ...net.byRoute[v.id].S].flatMap((p) => p.s))].map((s) => net.stops[s].p) : []);
      else if (v.type === 'busroute') bus.loadShape(v.id).ready.then(() => fit(bus.loadShape(v.id).list.flatMap((s) => s.ll)));
    },
  };
  const fit = (pts) => { if (!pts.length) return; const b = new maplibregl.LngLatBounds(); pts.forEach((p) => b.extend(p)); map.fitBounds(b, { padding: { top: 50, right: 70, bottom: pad.bottom + 40, left: pad.left + 40 }, pitch: 0, bearing: 0, duration: 1600, maxZoom: 15 }); };
  // ground point that puts something at height z in the middle of the screen
  const aim = (o, pitch, bearing) => { const p = o.pos || [o.x, o.y, 0], k = (p[2] + 1.8) * Math.tan((Math.min(pitch, 78) * Math.PI) / 180), a = (bearing * Math.PI) / 180; return [p[0] + Math.sin(a) * k, p[1] + Math.cos(a) * k]; };
  // Along the street, just beside the line of travel: the side nearest to how you already look. No house is then in the way.
  const wrap = (a) => ((a % 360) + 540) % 360 - 180, course = (o) => 90 - ((o.heading ?? o.h ?? 0) * 180) / Math.PI;
  const flyTo = (o, v, z) => { const now = map.getBearing(), k = v.type === 'train' ? 13 : 8, b = [k, -k, 180 - k, 180 + k].map((x) => now + wrap(course(o) + x - now)).sort((p, q) => Math.abs(p - now) - Math.abs(q - now))[0]; if (app.following) app.following.rel = b - course(o); flyAlong(o, b, z); };
  const flyAlong = (o, bearing, z) => map.flyTo({ center: toLngLat(...aim(o, 64, bearing)), bearing, zoom: map.getZoom() < 16 ? z : map.getZoom(), pitch: 64, padding: pad, duration: 1500, essential: true });

  // ------------------------------------------------------------------ 3D scene
  const sc = createSceneLayer({ env });
  const buildings = createBuildings({ map, env, quality, dataUrl: `${BASE}data/map/` });
  const struct = createStructure({ data: structure, net, env }), entrances = createEntrances({ data: looks, net, env, plates: struct.plates, low: quality === 'low' });
  const parked = createParked({ map, low: quality === 'low', buildings });
  const vehicles = createVehicles({ map, env, quality });
  const atlas = buildAtlas(net, bus), markers = createMarkers(atlas);
  let ug = false, brq = null, showBuses = localStorage.getItem('buses') !== '0', lastT = 0, focus = null;
  let frameNow = 0, tick = 0 /* the time of this picture on the clock of the screen: even, whenever the loop gets its turn */, sound = null; const even = createClock();
  const TL = [], BL = [], tmp = [0, 0, 0], tmp2 = [0, 0, 0], hits = [];
  const v4 = new THREE.Vector4();
  const seenAt = [0, 0, 0], project = (P, x, y, z) => { v4.set(x, y, z, 1).applyMatrix4(P); if (v4.w <= 0) return null; seenAt[0] = v4.x / v4.w; seenAt[1] = v4.y / v4.w; seenAt[2] = v4.w; return seenAt; }; let turn = 0; // always the same three numbers: use them before the next call
  const actors = {
    group: new THREE.Group(),
    update(ctx) {
      const now = frameNow || live.now(), t = tick || performance.now(), dt = Math.min(1, (t - lastT) / 1000 || 0); lastT = t;
      const { zoom } = ctx, P = ctx.camera.projectionMatrix, cv = map.getCanvas(), w = cv.clientWidth, h = cv.clientHeight;
      TL.length = BL.length = hits.length = 0; markers.begin(w, h);
      const riding = ride.active || !!walk?.active; const rise = ctx.eye.z ** 0.6 * (real?.shown ? 0.6 : 1), reach = 1000 + 80 * rise, busReach = 380 + 45 * rise; const sc3 = zoom >= 13.2, scale = vehicleScale(zoom), mk = zoom < 11 ? 6.5 : zoom < 13 ? 8.5 : zoom < 15 ? 10.5 : 12;
      const EX = ctx.eye.x, EY = ctx.eye.y, tracked = app.following && app.object(app.following); let k = 0; turn = (turn + 1) % 120; // on foot only what is near moves in every picture, the rest of the city takes turns
      live.keepApart(now); for (const tr of live.trains.values()) {
        if (riding && k++ % 120 !== turn && tr.dist != null && tr !== tracked) { const p = tr.pos, dx = p[0] - EX, dy = p[1] - EY; if (dx * dx + dy * dy > 6.25e6 || (walk?.active && !walk.inside && buried(tr))) continue; }
        tr.step(now); if (!riding && (focus ? tr.route.replace(/X$/, '') !== focus : brq && zoom < 14)) continue;
        const p = tr.pos; if (riding) { if (Math.hypot(p[0] - EX, p[1] - EY) > 2500) continue; } else { const q = project(P, p[0], p[1], p[2]); if (!q || Math.abs(q[0]) > 1.5 || Math.abs(q[1]) > 1.5) continue; }
        const under = walk?.active ? buried(tr) : p[2] < -3; if (walk?.active && tr.asleep(now)) continue; if (under && walk?.active && (!walk.inside || walk.hall)) continue; const far = !riding && zoom > 15.4 && Math.hypot(p[0] - ctx.eye.x, p[1] - ctx.eye.y) > reach; if (far) continue;
        if (sc3) TL.push(trainDraw(tr, scale, now, dt)); if (riding) continue;
        const lift = sc3 ? p[2] + 7 * scale + (under ? 3 : 0) : p[2];
        markers.add('t:' + tr.route, p[0], p[1], lift, tr.heading, mk, net.route(tr.route).c, 'label');
        const m = project(P, p[0], p[1], lift); if (m) hits.push([m[0], m[1], 'train', tr.id, mk + 8]);
      }
      if ((walk?.active || (showBuses && !focus)) && zoom > 11.2 && !ctx.tunnel && !walk?.inside) for (const b of bus.list) {
        const mine = b === walk?.riding; let bdt = dt, by = 1e9; if (walk?.active) { const dx = b.x - EX, dy = b.y - EY; by = dx * dx + dy * dy; if (!mine && by > 8.1e5 && b !== tracked) { if (k++ % 120 === turn) { bus.step(b, now, Math.min(8, (t - (b.tk || t)) / 1000), false); b.tk = t; } continue; } bdt = Math.min(1, (t - (b.tk || t)) / 1000); b.tk = t; } // no bus further than 900 m is drawn or asks for its route
        const q0 = project(P, b.x, b.y, 0), seen = mine || (q0 && Math.abs(q0[0]) < 1.4 && Math.abs(q0[1]) < 1.4) || by < 3600;
        b.eyed = mine ? 40 : seen && (!walk?.active || by < 90000) ? 240 : 0; if (b.rest && !b.eyed) { const g = project(P, b.gx, b.gy, 0); if (g && Math.abs(g[0]) < 1.1 && Math.abs(g[1]) < 1.1 && Math.hypot(b.gx - EX, b.gy - EY) < 300) b.eyed = 240; } // one that has to start anew elsewhere waits until nobody looks
        if (!mine) bus.step(b, now, bdt, (seen || by < 62500) && zoom > 14.2); if (!seen) continue; const near = zoom > 15.4;
        if (b.astray && !mine && walk?.active) continue; // its street is not known yet: it would glide through the houses
        if (sc3) BL.push(busDraw(b)); if (riding || near && Math.hypot(b.x - ctx.eye.x, b.y - ctx.eye.y) > busReach) continue;
        const s = near ? 15 : zoom > 13 ? 4.6 : 3; markers.add('b:' + b.route, b.x, b.y, near ? 6.5 * scale : 0, b.h, near ? 9.5 : s, isSBS(b.route) ? '#21b1ea' : '#2f6fd6', near ? 'label' : 'dot');
        const m = project(P, b.x, b.y, near ? 6.5 * scale : 0); if (m && zoom > 12.8) hits.push([m[0], m[1], 'bus', b.id, 12]);
      }
      env.ghostOpen = (ug && !walk?.active) || !!real?.shown; env.ghost = real?.shown && !ug ? (app.following?.type === 'train' ? 0.3 : 0.07) : 0.86; // hardly a trace under the photographed streets unless you follow one
      markers.end(); vehicles.setHighlight(zoom < 16.6 && app.hl != null ? app.hl : null); vehicles.setTrains(TL); vehicles.setBuses(BL);
      { const o = !riding && app.following && zoom > 14.5 ? app.object(app.following) : null; buildings.setAim(o && (o.pos || [o.x, o.y, 0]), dt); }
      if (sound?.on) { const c = map.getCenter(); if (walk?.active) sound.frame(now, ctx.eye, 90 - (walk.me.yaw * 180) / Math.PI, 18, null, walk.ear); else sound.frame(now, ctx.eye, riding ? ride.bearing : map.getBearing(), zoom, toLocal(c.lng, c.lat)); }
    },
  };
  // over Google's city: the height of the photographed street or rails, eased so nothing twitches
  const settle = (o, k, h, dt) => { const s = (o._g ||= []); if (h == null) { if (s[k] == null) return 0; h = s[k]; } return (s[k] = s[k] == null ? h : s[k] + (h - s[k]) * Math.min(1, dt / 0.6)); };
  function trainDraw(tr, scale, now, dt) {
    const f = fleetOf(tr), cl = CAR_CLASSES[f.cls], len = cl.len * scale, n = f.cars; const r = net.route(tr.route);
    let d = tr._d; if (!d) { d = tr._d = { id: tr.id, route: tr.route, cls: f.cls, color: r.c, textColor: r.t, headlightsOn: true, state: 'surface', cars: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0, len: cl.len, ug: 0 })) }; }
    d.route = tr.route; const c0 = tr.dist + (n * len) / 2 - len / 2, b = len * 0.35;
    for (let i = 0; i < n; i++) {
      const s = c0 - i * len, c = d.cars[i]; tr.path.point(s + b, tmp); tr.path.point(s - b, tmp2);
      c.x = (tmp[0] + tmp2[0]) / 2; c.y = (tmp[1] + tmp2[1]) / 2; c.z = (tmp[2] + tmp2[2]) / 2; const dx = tmp[0] - tmp2[0], dy = tmp[1] - tmp2[1];
      c.heading = Math.atan2(dy, dx); c.pitch = Math.atan2(tmp[2] - tmp2[2], Math.hypot(dx, dy)); if (net.high && LIFT.on) poise(c, tmp, tmp2); c.ug = below() ? 0 : Math.max(0, Math.min(1, (-1 - c.z) / 5));
      const k = Math.min(1, tr.speed / 14) * (ride.active ? 0.5 : 1); if (k > 0.02 && scale < 1.3) { const u = s / 21 + tr.id.length, y = k * (0.022 * Math.sin(u * 6.28) + 0.012 * Math.sin(u * 15.1 + i * 2)); c.x -= (dy / (2 * b)) * y; c.y += (dx / (2 * b)) * y; c.z += k * 0.011 * Math.sin(u * 11.3 + i); c.heading += k * 0.0016 * Math.sin(u * 9.7 + i * 1.7); } // cars rock on their springs
    }
    const G = real?.shown && !below() ? real.ground : null;
    if (G) { for (let i = 0; i < n; i++) { const c = d.cars[i]; if (c.z < -3) { settle(tr, i, 0, dt); continue; } const h = G.rail(c.x, c.y, c.z, Math.cos(c.heading), Math.sin(c.heading)); settle(tr, i, h == null ? null : h - c.z, dt); } const g = tr._g; for (let i = 0; i < n; i++) d.cars[i].z += ((g[i - 1] ?? g[i]) + 2 * g[i] + (g[i + 1] ?? g[i])) / 4; }
    // doors: open on arrival, close before departure
    const w = tr.where(now), want = w.at && tr.speed < 0.15 && Math.abs(tr.path.at[w.i] - tr.dist) < 3 && tr.times[w.i][1] - now > 4 ? 1 : 0; tr.door = (tr.door || 0) + Math.max(-dt / 2.2, Math.min(dt / 1.8, want - (tr.door || 0)));
    d.doors = tr.door; d.doorSide = w.at ? tr.path.side(w.i) : 'R'; d.speed = tr.speed; d.inTunnel = below(); d.inStation = !!w.at || tr.path.at.some((q) => Math.abs(q - tr.dist) < 90); d.dest = net.stops[tr.last].n;
    d.state = d.cars[0].ug > 0.5 ? 'underground' : d.cars[0].z > 4 ? 'elevated' : 'surface'; return d;
  }
  /** For the signs inside: the stop the bus comes to, as it is announced, and the one after it on this way. */
  function onward(b, d) {
    d.nextId = b.nextStop; d.way = b.ss; if (b.ss) bus.stopsOn(b.ss); const i = stopIx.get(String(b.nextStop).replace(/^.*_/, '')), no = b.ss?.stopNo, k = no ? no.indexOf(i) : -1, name = (j) => (j == null ? '' : busStops[j][1]);
    d.next = name(i); d.then = k >= 0 ? name(no[k + 1]) : '';
  }
  function busDraw(b) {
    let d = b._d; const m = (b._m ||= busModelFor(b.id, b.route)); b.ln ||= busModel(m.id).len + 1.6;
    if (!d || d.route !== b.route) d = b._d = { id: b.id, route: b.route, model: m.id, livery: m.livery, color: bus.route(b.route).c, sbs: isSBS(b.route), dest: busDest(b), x: 0, y: 0, z: 0, heading: 0, headingRear: 0 };
    d.x = b.x; d.y = b.y; d.heading = b.h; d.headingRear = b.hr; d.speed = b.vis ?? b.speed; { const v = d.speed, t = performance.now(), k = Math.min(0.2, (t - (b._pt || t)) / 1000); if (k > 0.004) { const a = Math.max(-2, Math.min(2, (v - (b._pv ?? v)) / k)); b._pv = v; b._pt = t; d.pitch = (d.pitch || 0) + (a * 0.0035 - (d.pitch || 0)) * Math.min(1, k * 3.5); } b._pt ||= t; } d.doors = b.dwell > 1.2 ? 1 : 0; d.bell = b.bell; if (d.nextId !== b.nextStop || d.way !== b.ss) onward(b, d); d.z = real?.shown ? settle(b, 0, real.ground.street(b.x, b.y), Math.min(0.1, (performance.now() - (b._gt || 0)) / 1000)) : 0; b._gt = performance.now(); return d;
  }
  let today = null; // snow, rain and lawns of the day shown (city/today.js), a moment after the map
  const relight = () => {
    updateEnv(lightDate());
    if (below()) { env.night = 1; env.sunIntensity = 0.5; env.sunColor.set(0xfff1d8); env.sunDir.set(0.2, 0.3, 0.93); env.skyColor.set(0xf2ead8); env.groundColor.set(0x6a645c); env.ambientIntensity = 1.5; env.fogColor.set(0x0a0a0c); }
    else { if (real?.shown) env.ambientIntensity *= 1.3; else today?.wear(env); applyEnv(map, env); if (real?.shown) map.setPaintProperty('background', 'background-color', '#33363a'); }
    walk?.relight();
  };
  // our own city steps aside for the photographed one; the elevated tracks come back in the ride views. Nobody on foot sees through the street.
  const cityVisible = () => { const t = below(), r = !!real?.shown, see = ug && !walk?.active; struct.setUnderground(see); buildings.setOpacity(see ? 0.14 : 1); buildings.setVisible(!t && !r); struct.group.visible = !t && (!r || !!ride?.active); entrances.setVisible(!t && !r); parked.visible = !t && !r && !walk?.active && !near?.on; };
  const tunnel = createTunnel(net, env, looks.look, looks.routes, plats, (id, d, now) => live.arrivals([id], 60).filter((x) => !x.last && x.t > now - 15 && net.platformOf(id, x.trip.dir, x.trip.stops[x.away + 1]?.id, x.trip.stops[x.away - 1]?.id) === d).slice(0, 2).map((x) => ({ r: x.trip.route, m: Math.max(0, Math.floor((x.t - now + 15) / 60)), to: net.stops[x.dest]?.n || '' })));
  const hud = $('ride'); let hidden = [];
  ride = createRide({ map, sc, net, tunnel, clock: () => live.now(), trainOf: (id) => live.trains.get(id), lengthOf: (t) => { const f = fleetOf(t); return f.cars * CAR_CLASSES[f.cls].len; },
    onTunnel(v) { cityVisible(); markers.group.visible = !v; relight(); },
    onExit() { struct.setRide(false); cityVisible(); for (const [id, v] of hidden) map.setLayoutProperty(id, 'visibility', v); hidden = []; hud.hidden = true; document.body.classList.remove('riding'); panel.snap(1); panel.render(); } });
  const dip = createDip($('fade'));
  app.ride = (o) => { noWalk(); dip(() => enter(o)); }; const enter = (o) => {
    app.following = null; walk?.above.land(); /* still on the way up from the street: the names are back before they are noted */
    if (!ride.active) { const order = map.getLayersOrder(), from = order.indexOf(sc.layer.id); hidden = order.filter((id, i) => i !== from && (i > from || map.getLayer(id).type === 'symbol' || /^(lines|busroute|stations)/.test(id))).map((id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible']); for (const [id] of hidden) map.setLayoutProperty(id, 'visibility', 'none'); }
    struct.setRide(true); ride.start(o); cityVisible(); hud.hidden = false; document.body.classList.add('riding'); hudText();
  };
  const hudText = () => {
    const a = ride.active; if (!a) return; let h;
    if (a.stop) { const s = net.stops[a.stop.id], n = live.arrivals([a.stop.id], 60).find((x) => x.trip.dir === a.stop.dir && !x.last && x.t > live.now() - 5); h = `<b>${esc(s.n)}</b><span>${n ? `Next: ${bulletSVG(net, n.trip.route, 20)} ${esc(net.stops[n.dest].n)}, ${n.t - live.now() < 30 ? 'arriving' : Math.max(1, Math.round((n.t - live.now()) / 60)) + ' min'}` : 'No train listed'}</span>`; }
    else { const t = live.trains.get(a.id); if (!t) return ride.stop(); const w = t.where(live.now()), id = t.path.ids[w.i]; h = `<b>${bulletSVG(net, t.route, 26)} ${w.at ? (t.speed > 0.6 ? 'Arriving at' : 'At') : 'Next stop'} ${esc(net.stops[id].n)}</b><span>${Math.round(Math.max(0, t.speed) * 2.237)} mph, to ${esc(net.stops[t.last].n)}</span>`; }
    h = `<div>${h}</div><nav>${a.stop ? '' : ['cab', 'front', 'side'].map((m) => `<button data-m="${m}" aria-pressed="${a.mode === m}">${{ cab: 'Cab', front: 'Front', side: 'Trackside' }[m]}</button>`).join('')}<button class="snd" data-m="snd" aria-label="Sound" aria-pressed="${!!sound?.on}">${$('t-snd').innerHTML}</button><button data-m="exit">Exit</button></nav>`;
    if (hud.dataset.h !== h) { hud.dataset.h = h; hud.innerHTML = h; }
  };
  setInterval(hudText, 500);
  hud.addEventListener('click', (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; if (m === 'snd') return setSound(!sound.on); if (!ride.active) return; const id = ride.active.id; dip(() => { if (m === 'exit') ride.stop(); else if (ride.active) { ride.start({ id, mode: m }); hudText(); } }); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ride.active) { e.stopImmediatePropagation(); dip(() => ride.stop()); } }, true);
  sc.addModule({ group: tunnel.group });
  [buildings, struct, entrances, parked, actors, vehicles, markers].forEach((m) => sc.addModule(m.group ? m : { ...m, group: m.group }));
  const linesOf = linesGeo.features.map((f) => { const p = f.geometry.coordinates.flatMap((c) => toLocal(c[0], c[1])), xs = p.filter((_, i) => !(i & 1)), ys = p.filter((_, i) => i & 1); return { c: f.properties.c, o: f.properties.o, p, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }), flatShapes = new WeakMap();
  near = createNear({ map, sc, live, markers, quality, rung: () => [gov.lines, gov.cut], ease: () => gov.ease, param: params.get('near'), load: () => loadWalk(), onFoot: () => !!walk?.active, may: () => !ride.active && !real?.shown && !ug && !below() && !document.hidden, lines: linesOf, shown: () => ({ line: lineColor, bus: brq }), shapes: (id) => (bus.loadShape(id).list || []).map((s) => { let p = flatShapes.get(s); if (!p) flatShapes.set(s, (p = s.ll.flatMap((c) => toLocal(c[0], c[1])))); return p; }) }); sc.addModule(near); // last: everything that moves has its place

  // ------------------------------------------------------------------ map layers
  const W = ['interpolate', ['exponential', 1.35], ['zoom'], 9, 1.3, 11, 2.2, 13, 3.6, 15, 5, 17, 7, 20, 14];
  const mul = (k) => ['interpolate', ['exponential', 1.35], ['zoom'], ...[9, 1.3, 11, 2.2, 13, 3.6, 15, 5, 17, 7, 20, 14].map((v, i) => (i % 2 ? ['*', v, k] : v))];
  const fontOf = () => map.getStyle().layers.find((l) => l.type === 'symbol' && l.layout?.['text-font'])?.layout['text-font'] || ['Inter Medium'];
  function addLayers() {
    const rise = () => import('./city/relief.js').then((m) => { sc.relief = m.createRelief({ map, maplibregl, sc, low: quality === 'low', base: `${BASE}data/map/`, walking: () => !!walk?.active }); map.triggerRepaint(); }).catch((e) => console.warn('relief', e));
    if (hills.on) (quality === 'low' || phone || hand ? afterFirst(map, rise) : rise()); // a phone shows the city first and lets the ground under it rise then
    const top = map.getLayer('labels-anchor') ? 'labels-anchor' : undefined, font = fontOf();
    map.addSource('lines', { type: 'geojson', data: linesGeo, attribution: 'Transit data: MTA', tolerance: 0.2 });
    const byC = new Map(); for (const id in net.routes) { const c = net.routes[id].c; if (!byC.has(c)) byC.set(c, []); byC.get(c).push(id); } app.byColor = byC;
    map.addLayer({ id: 'lines-case', type: 'line', source: 'lines', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.75, 16, 0.25], 'line-width': ['interpolate', ['exponential', 1.35], ['zoom'], 9, 2.1, 11, 3.6, 13, 5.6, 15, 7, 17, 9, 20, 16], 'line-offset': mul(['get', 'o']) } }, top);
    map.addLayer({ id: 'lines', type: 'line', source: 'lines', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 14, 1, 16.5, 0.6], 'line-width': W, 'line-offset': mul(['get', 'o']) } }, top);
    map.addSource('busroute', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'busroute-case', type: 'line', source: 'busroute', layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 1, 17.8, 0], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 11] } }, top);
    map.addLayer({ id: 'busroute', type: 'line', source: 'busroute', layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1b62c9', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 16, 1, 18.2, 0.3], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2.4, 16, 7] } }, top);
    map.addLayer(sc.layer, top);
    map.addSource('busstops', { type: 'geojson', data: { type: 'FeatureCollection', features: busStops.map((s, i) => ({ type: 'Feature', properties: { i, n: s[1] }, geometry: { type: 'Point', coordinates: [s[2], s[3]] } })) }, tolerance: 0 });
    map.addLayer({ id: 'busstops', type: 'circle', source: 'busstops', minzoom: 15, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 2.4, 18, 6], 'circle-color': '#1b62c9', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.4 } });
    const st = []; const done = new Set();
    for (const id in net.stops) { const s = net.stops[id]; if (!s.r.length || done.has(s.c + s.n)) continue; done.add(s.c + s.n); const rs = [...new Set((net.complexes[s.c] || [id]).filter((i) => net.stops[i].n === s.n).flatMap((i) => net.stops[i].r))].filter((r) => !/X$/.test(r)).sort((a, b) => net.route(a).o - net.route(b).o); st.push({ type: 'Feature', properties: { id, n: s.n, rs: 'st:' + rs.join(','), k: rs.length, w: -s.w }, geometry: { type: 'Point', coordinates: s.p } }); }
    for (const id of new Set(st.map((f) => f.properties.rs))) if (!map.hasImage(id)) bulletStrip(id);
    map.addSource('stations', { type: 'geojson', data: { type: 'FeatureCollection', features: st } });
    const dot = { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, 1.3, 13, ['case', ['>', ['get', 'k'], 3], 4.4, 3.3], 16, 7], 'circle-color': '#fff', 'circle-stroke-color': '#0e0f11', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 15, 2.2] };
    map.addLayer({ id: 'stations-far', type: 'circle', source: 'stations', minzoom: 10.5, maxzoom: 14, paint: dot }, sc.layer.id); // trains on top when zoomed out
    map.addLayer({ id: 'stations', type: 'circle', source: 'stations', minzoom: 14, paint: dot });
    map.addLayer({ id: 'station-names', type: 'symbol', source: 'stations', minzoom: 12.8, layout: { 'symbol-sort-key': ['get', 'w'], 'text-field': ['get', 'n'], 'text-font': font, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11.5, 17, 15], 'text-anchor': 'top', 'text-offset': [0, 0.75], 'text-max-width': 8, 'icon-image': ['step', ['zoom'], '', 14.2, ['get', 'rs']], 'icon-anchor': 'bottom', 'icon-offset': [0, -9], 'icon-optional': true, 'text-optional': true, 'text-padding': 4 }, paint: { 'text-color': '#fff', 'text-halo-color': '#0e0f11', 'text-halo-width': 1.7 } });
    map.addSource('me', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 8, 'circle-color': '#2b8cff', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
    map.addSource('mark', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'mark', type: 'circle', source: 'mark', paint: { 'circle-radius': 15, 'circle-color': 'transparent', 'circle-stroke-color': '#fccc0a', 'circle-stroke-width': 3.5 } });
  }
  // the row of route bullets above each station name
  function bulletStrip(id) {
    const rs = id.slice(3).split(',').filter(Boolean), R = 18, per = 6, rows = Math.ceil(rs.length / per), c = document.createElement('canvas'); c.width = Math.min(per, rs.length) * 40; c.height = rows * 40; const g = c.getContext('2d', { willReadFrequently: true });
    rs.forEach((r, i) => drawBullet(g, net, r, (i % per) * 40 + 20, Math.floor(i / per) * 40 + 20, R)); map.addImage(id, g.getImageData(0, 0, c.width, c.height), { pixelRatio: 2.2 });
  }
  function mark(at) { map.getSource('mark')?.setData({ type: 'FeatureCollection', features: at ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: at } }] : [] }); }
  function focusLine(id) { focus = id ? id.replace(/X$/, '') : null; dimLines(id && net.route(id).c); }
  // c: keep one colour, true: fade all, null: normal
  let lineColor = null;
  function dimLines(c) {
    if (!map.getLayer('lines')) return; const f = (on, off, dim) => (c === true ? dim : c ? ['case', ['==', ['get', 'c'], c], on, dim] : off); lineColor = c;
    map.setPaintProperty('lines', 'line-opacity', f(1, ['interpolate', ['linear'], ['zoom'], 14, 1, 16.5, real?.shown ? 0.25 : 0.6], 0.16)); // lines lie on top of the photographed buildings
    map.setPaintProperty('lines-case', 'line-opacity', f(0.85, ['interpolate', ['linear'], ['zoom'], 13, 0.75, 16, real?.shown ? 0 : 0.25], 0));
  }
  function focusBusRoute(id) {
    brq = id; if (id) dimLines(true); const src = map.getSource('busroute'); if (!src) return; for (const l of ['busroute-case', 'busroute']) map.setLayoutProperty(l, 'visibility', id ? 'visible' : 'none'); /* without a route they would still cost a mask of every tile in every picture */ if (!id) return src.setData({ type: 'FeatureCollection', features: [] });
    bus.loadShape(id).ready.then(() => { if (brq === id) src.setData({ type: 'FeatureCollection', features: bus.loadShape(id).list.map((s) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: s.ll } })) }); });
  }

  // ------------------------------------------------------------------ interaction
  const panel = createPanel(app);
  map.on('click', (e) => {
    if (ride.active) return;
    const cv = map.getCanvas(), nx = (e.point.x / cv.clientWidth) * 2 - 1, ny = 1 - (e.point.y / cv.clientHeight) * 2; let best = null, bd = Infinity;
    for (const [x, y, type, id, r] of hits) { const d = Math.hypot(((x - nx) * cv.clientWidth) / 2, ((y - ny) * cv.clientHeight) / 2); if (d < r + (phone ? 8 : 0) && d < bd) { bd = d; best = { type, id }; } }
    if (!best) { const p = vehicles.pick(nx, ny); if (p) best = { type: p.kind, id: p.id }; }
    if (best) return panel.open(best);
    const box = (r) => [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const s = map.queryRenderedFeatures(box(phone ? 14 : 8), { layers: ['stations', 'stations-far', 'station-names'] })[0]; if (s) return panel.open({ type: 'station', id: s.properties.id });
    const b = map.getZoom() > 15 && map.queryRenderedFeatures(box(phone ? 10 : 5), { layers: ['busstops'] })[0]; if (b) return panel.open({ type: 'busstop', i: b.properties.i });
    if (map.getZoom() > 13.5 && panel.view.type === 'home') panel.open({ type: 'area', name: 'Around this spot', lng: e.lngLat.lng, lat: e.lngLat.lat }, { fly: false });
  });
  map.on('rotatestart', (e) => { if (e.originalEvent && app.following) app.following.rel = null; });
  map.on('dragstart', (e) => { if (e.originalEvent && app.following) { app.following = null; panel.render(); } });
  // Following: the camera is locked to the vehicle and the remaining offset melts away, so there is no lag and no jitter.
  // The same lock runs inside zoom and rotate gestures, which keeps the vehicle centred while you pinch.
  const locked = (pitch, bearing) => { const f = app.following, o = f && app.object(f); if (!o) return null; const p = aim(o, pitch, bearing); return toLngLat(p[0] + (f.dx || 0), p[1] + (f.dy || 0)); };
  map.transformCameraUpdate = (c) => { const f = app.following; if (!f?.lock || ride.active) return {}; const at = locked(c.pitch, c.bearing); return at ? { center: new maplibregl.LngLat(...at) } : {}; };
  function camera(t) {
    const f = app.following; if (!f || ride.active) return; const o = app.object(f); if (!o) { app.following = null; return; }
    if (f.type === 'train') o.step(frameNow);
    if (!f.lock) {
      if (t - f.t0 < 1520) return; f.lock = true; f.t = t;
      const p = aim(o, map.getPitch(), map.getBearing()), c = toLocal(...map.getCenter().toArray()); f.dx = c[0] - p[0]; f.dy = c[1] - p[1];
    }
    const k = Math.exp((-Math.min(100, t - f.t) / 1000) * 3.5); f.dt = Math.min(100, t - f.t) / 1000; f.t = t; f.dx *= k; f.dy *= k;
    let b = map.getBearing(); // turns with it, unless you turned the view yourself
    if (f.rel != null) { const off = wrap(course(o) + f.rel - b); f.turn = Math.abs(off) > (f.turn ? 1.5 : 28); const w = f.turn ? Math.max(-1, Math.min(1, off / 30)) * 26 : 0; f.w = (f.w || 0) + (w - (f.w || 0)) * (1 - k ** 0.6); if (Math.abs(f.w) > 0.02) b += f.w * f.dt; }
    if (!map.isMoving() || !map.isZooming() && !map.isRotating()) map.jumpTo({ center: locked(map.getPitch(), b), bearing: b });
  }
  const graphics = watchGraphics(map, { keep: stay.keep, reload: () => location.reload(), ask() { toast('The 3D graphics stopped. Tap here to load the city again', 1e9); $('toast').onclick = () => location.reload(); } });
  /** Another graphics setting: the page loads again at the same corner. */
  const setGraphics = (v) => { const u = new URL(location.href), own = v !== 'auto'; try { if (own) localStorage.setItem('graphics', v); else localStorage.removeItem('graphics'); } catch { /* only for this visit */ } if (own) u.searchParams.set('q', v); else u.searchParams.delete('q'); stay.keep(); try { history.replaceState(history.state, '', u); location.reload(); } catch { location.href = u; } };
  settings.on('hills', () => { stay.keep(); try { history.replaceState(history.state, '', without(location.href)); location.reload(); } catch { location.href = without(location.href); } });
  // Ultra: asked about once, only when the card was measured to have room; one that is too slow for it goes back by itself and is not asked again
  const chance = createRoom({ store: localStorage, gauge: (n) => walk?.view.gauge(n), then: () => { const c = map.getContainer(), w = c.clientWidth, h = c.clientHeight; return Math.min(CAP.ultra, w * h * sharpness('ultra', devicePixelRatio, w, h) ** 2); }, name: () => walk?.view.card || '', ask: () => { toast('This computer has room for a finer picture. Tap here for the picture "Best".', 12000); $('toast').onclick = () => setGraphics('ultra'); } });
  // on foot the picture follows the card (walk/gfx/govern.js); only when an even 30 is out of reach with the lightest one is the next lighter setting offered, and never taken by itself in the middle of the street
  const fixed = params.get('pace') === '0', road = createRoad(), gov = createGovernor({ rungs: RUNGS[quality], start: power.start, top: power.top, ease: power.ease, told() { if (quality === 'low') return; if (quality === 'ultra') chance.never(); const less = quality === 'ultra' ? 'high' : 'low'; toast(`Running slowly? Tap here for the picture "${nameOf(less)}".`, 12000); $('toast').onclick = () => setGraphics(less); } });
  if ((SOFT.test(power.name) || power.name === 'none') && !navigator.webdriver) setTimeout(() => toast('Your browser draws this without the graphics card, so it will be slow. Turn on "hardware acceleration" (or "graphics acceleration") in the browser\'s settings and load the page again.', 16000), 3000);
  let onFoot = false, begun = false, rate = null; const lean = createLean({ may: quality === 'low', store: localStorage, told: (n) => { gov.hold(2500); pacer.fit(onFoot); if (n < 2) toast('The picture is a little softer now, so that it runs evenly. Settings, "Fast picture", turns it off.', 9000); } }), pacer = createPace({ cap: () => canvasOf(quality, power.kind, lean.level), size: () => { const c = map.getContainer(); return [c.clientWidth, c.clientHeight]; }, ratio: sharpness(quality, devicePixelRatio, innerWidth, innerHeight), start: map.getPixelRatio(), kept: (v) => { try { localStorage.setItem('sharp', JSON.stringify([quality, v, Date.now()])); } catch { /* only for this visit */ } }, setRatio: (v) => { map.setPixelRatio(v); if (map.isMoving()) map.redraw(); /* the canvas is empty after that: a picture at once, nobody sees it blink */ }, moving: () => map.isMoving(), busy: () => !!near?.on });
  /** Once for every turn of the screen. → draw a picture in this one? */
  const pace = (t) => {
    const w = !!walk?.active; if (w !== onFoot) { onFoot = w; pacer.fit(w); gov.hold(1500); rate?.on(w); } if (fixed) return true; if (!w) { pacer.frame(t); return true; }
    if (!begun) { begun = true; gov.begin(t); walk.view.gov = gov; } if (walk.arrival.waiting) gov.hold(900); // behind the veil, while the street loads, nothing is judged
    const go = gov.tick(t) > 0; { const c = map.getCanvas(); walk.view.draw(drawn(quality, gov.lines, c.width * c.height, power.kind, lean.level), gov.cut); } lean.frame(t, gov); if (quality === 'high') chance.frame(t, w, gov.rung > gov.top || gov.gear > 1); if (auto) power.watch(gov, t); EASE.set(road(gov.ease, walk.play?.drive?.car, t)); if (go) (rate ||= createRate(document.body)).frame(t, gov, quality); return go || walk.arrival.waiting;
  }; addEventListener('resize', () => pacer.fit(onFoot)); settings.on('lean', () => { gov.hold(2500); pacer.fit(onFoot); });
  const back = createBack({ close(n) { if (n < 2) walk?.phone.close(); if (n < 1) { noWalk(); walk?.exit(); } }, open(n) { if (n > 1 && walk?.active) walk.phone.open(''); else if (!walk?.active) startWalk(walk ? [walk.me.x, walk.me.y, walk.me.yaw, walk.place.kind === 'street' ? 0 : 1] : null); } });
  // redraw continuously up close, gently when zoomed out: saves phone batteries
  const resting = () => onFoot && gov.gear > 1 && !fixed; quiet(map, resting); // when only every second turn of the screen gets a picture, nobody but the loop may ask for one
  everyPicture(map, () => !document.hidden && !graphics.lost && !resting() && !!(app.following || ride.active || walk?.active)); // the loop alone gets every second tick where nobody else asks: below ground
  let lf = 0; (function loop(t) { requestAnimationFrame(loop); if (document.hidden || graphics.lost) return; back.level(walk?.active && walk.phone.on ? 2 : walk?.active || wanted ? 1 : 0); live.close = !!(app.following || ride.active || walk?.active); const go = pace(t); if (!go) return; tick = t; frameNow = even(live.now(), t); ride.frame(frameNow); walk?.frame(frameNow, t); camera(t); const z = map.getZoom(); if (t - lf > (app.following || ride.active || walk?.active || z > 15.3 && !(pacer.tired && !map.isMoving() && !near?.on) ? 0 : z > 15.3 ? 30 : z > 13 ? 30 : 90)) { lf = t; if (walk?.active || ride.active) map.redraw(); /* drawn at once, in the same tick: a request of its own may come before this loop, and then every picture shows what the hand did one picture ago */ else ask(map); } })(0);

  // sound: off until asked for; browsers only allow it after a tap, so a remembered choice starts with the first one
  sound = createSound({ net, live, bus, app, ride, fleetOf, lenOf: (t) => { const f = fleetOf(t); return f.cars * CAR_CLASSES[f.cls].len; }, busModel: (b) => busModel((b._m ||= busModelFor(b.id, b.route)).id), stopById, base: BASE, few: quality === 'low' }); app.sound = sound;
  let asked = false; // somebody has chosen: the remembered choice has no say any more
  const setSound = async (v, quiet) => { asked = true;
    $('t-snd').setAttribute('aria-pressed', v); localStorage.setItem('sound', v ? '1' : '0');
    try { const ok = await sound.set(v); if (v && sound.on && !(ok && quiet)) toast(!ok ? 'Tap anywhere once to start the sound' : 'Sound on. You should hear two chimes; if not, check your volume'); }
    catch (e) { console.error(e); $('t-snd').setAttribute('aria-pressed', false); toast(`The sound could not start: ${e?.message || e}`, 9000); } hudText();
  };
  $('t-snd').onclick = () => setSound(!sound.on);
  if (localStorage.getItem('sound') === '1') { $('t-snd').setAttribute('aria-pressed', true); const first = (e) => { if (!asked && !sound.on && !e.target.closest?.('#t-snd,.wk-snd,[data-m="snd"]')) setSound(true, true); }; addEventListener('pointerup', first, { once: true }); }
  $('t-north').onclick = () => { if (app.following) app.following.rel = null; map.easeTo({ bearing: 0, duration: 600 }); };
  map.on('rotate', () => ($('needle').style.transform = `rotate(${-map.getBearing()}deg)`)); $('needle').style.transform = `rotate(${-map.getBearing()}deg)`;
  const pick = (id, v) => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.v === v); };
  const tilt = () => pick('v-tilt', map.getPitch() > 15 ? '3d' : '2d'); map.on('pitchend', tilt); tilt();
  const warmGoogle = () => { if (!document.querySelector('link[href="https://tile.googleapis.com"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'preconnect', href: 'https://tile.googleapis.com', crossOrigin: 'anonymous' })); };
  const openView = (o) => { $('view').hidden = !o; if (o && GOOGLE_KEY) { import('./city/photo.js'); warmGoogle(); } $('t-view').setAttribute('aria-expanded', o); };
  $('t-view').onclick = () => openView($('view').hidden); map.on('mousedown', () => openView(false)); map.on('touchstart', () => openView(false));
  $('v-tilt').onclick = (e) => { const v = e.target.dataset.v; if (v) map.easeTo({ pitch: v === '3d' ? 60 : 0, duration: 700 }); };
  $('v-ug').onchange = (e) => { ug = e.target.checked; real?.setSee(ug ? 0.35 : 1); cityVisible(); };
  $('v-bus').checked = showBuses; $('v-bus').onchange = (e) => { showBuses = e.target.checked; localStorage.setItem('buses', showBuses ? '1' : '0'); map.setLayoutProperty('busstops', 'visibility', showBuses ? 'visible' : 'none'); };
  map.once('idle', () => import('./city/today.js').then((m) => { today = m.createToday({ tell(n) { setGroundSeason(n.straw); setGroundCover(n.white, n.wet, n); buildings.setCover(n.white, n.wet, n.falling); struct.setCover(() => (walk?.active ? 0 : n.white)); if (!walk?.active) relight(); map.triggerRepaint(); } }); today.step(true); setInterval(() => { if (!document.hidden && !walk?.active) today.step(); }, 2000); }).catch(() => {}));
  lightButtons($('v-light'), $('v-lit')); import('./walk/daypanel.js').then((m) => m.dayRow($('v-day'), $('v-seas'), { walk: () => walk })).catch(() => {}); // season, date and weather
  setInterval(() => { if (!document.hidden && (daytime.mode === 'cycle' ? !walk?.active : ++minutes % 15 === 0)) relight(); }, 4000); let minutes = 0;
  // ------------------------------------------------------------------ real city and Street View (Google)
  let hiddenBase = [], restT = 0;
  const showReal = (on) => dip(() => {
    if (!real) return; walk?.above.land(); real.shown = on; document.body.classList.toggle('real', on); $('credits').hidden = !on;
    if (on) { const o = map.getLayersOrder(); hiddenBase = o.filter((id) => map.getLayer(id).type !== 'background' && (o.indexOf(id) < o.indexOf('photo') || map.getLayer(id).source === 'city' || /water/.test(id))).map((id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible']); for (const [id] of hiddenBase) map.setLayoutProperty(id, 'visibility', 'none'); }
    else { for (const [id, v] of hiddenBase) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v); hiddenBase = []; map.setLayoutProperty('photo', 'visibility', 'none'); clearTimeout(restT); restT = setTimeout(() => { if (real && !real.shown) { const r = real; real = null; r.dispose(); } }, quality === 'low' ? 60000 : 300000); } // kept for a while: switching back is instant
    cityVisible(); dimLines(lineColor); relight(); if (!on) applyEnv(map, env, true); map.triggerRepaint();
  });
  let realRun = 0;
  $('v-real-row').hidden = !GOOGLE_KEY;
  $('v-real').onchange = async (e) => {
    if (e.target.checked) noWalk(); const run = ++realRun; if (!e.target.checked) { if (real?.shown) showReal(false); else if (real) { real.dispose(); real = null; } $('toast').hidden = true; return; }
    if (real?.dead) { real.dispose(); real = null; } if (real?.ready) { clearTimeout(restT); map.setLayoutProperty('photo', 'visibility', 'visible'); return showReal(true); }
    toast('Loading Google’s 3D city', 60000);
    const off = (m) => { if (run !== realRun) return; realRun++; $('v-real').checked = false; toast(m, 7000); if (real?.shown) showReal(false); else if (real) { const r = real; real = null; setTimeout(() => r.dispose()); } };
    try {
      const { createPhotoCity } = await import('./city/photo.js');
      const p = await createPhotoCity({
        map, sc, key: GOOGLE_KEY, baseUrl: BASE, low: quality === 'low',
        onProgress: (p) => { if (run === realRun && !real?.shown) $('toast').textContent = `Loading Google’s 3D city, ${Math.round(p * 100)}%`; },
        onReady() { if (run !== realRun) return; $('toast').hidden = true; showReal(true); },
        onError: (s) => off(s === 429 ? 'The photographed city has reached its limit for now. The regular map still works.' : 'The photographed city could not load. The regular map still works.'),
        onCredits: (c) => ($('credits').lastElementChild.textContent = `City imagery: ${c}. Trains, buses and stations are not from Google.`),
      });
      if (run !== realRun) return p.dispose(); real = p; p.follow = () => { const o = !ride.active && app.following && app.object(app.following); return o ? o.pos || [o.x, o.y, 0] : null; }; if (ug) p.setSee(0.35); map.addLayer(p.layer, 'lines-case');
    } catch (err) { console.error(err); off('The photographed city could not load. The regular map still works.'); }
  };
  // ------------------------------------------------------------------ on foot
  let walkLoading = null;
  function noWalk() { if (wanted && !walk?.active) $('toast').hidden = true; wanted = false; }
  /** The walk, made but not entered; also for looking at it from above (near/index.js). */
  const loadWalk = () => (walkLoading ||= import('./walk/index.js').then((m) => m.createWalk({ ...app, map, sc, env, quality, base: BASE, buildings, entrances, struct, vehicles, tunnel, relight, cityVisible, dip, toast, looks, fleetOf, trainDraw, busModelFor, busModel, bulletSVG, drawBullet, clock: () => live.now(), sound: () => sound, setSound: (v) => setSound(v), lightNow: () => lightDate().getTime(), lightMode: (v) => { if (v) daytime.show(v); return lighting.mode; }, lines: linesOf, graphics: setGraphics, onExit: () => { wanted = false; panel.snap(1); panel.render(); }, gaveUp: () => { wanted = false; } })).then((w) => { const enter = w.enter; w.enter = (to) => { if (wanted || w.active) enter(to); }; return (walk = w); }).catch((e) => { walkLoading = null; throw e; }));
  const startWalk = (at) => {
    if (real?.shown) { $('v-real').checked = false; $('v-real').onchange({ target: $('v-real') }); } if (ride.active) ride.stop(); openView(false); app.following = null;
    wanted = true; if (!near.on) toast('Getting ready to walk', 60000);
    return loadWalk().then(() => { if (walk.active) $('toast').hidden = true; if (!wanted || walk.active) return walk; const o = app.following && app.object(app.following), c = map.getCenter(), p = at || (o ? (o.pos || [o.x, o.y]) : toLocal(c.lng, c.lat)); $('toast').hidden = true; const to = { x: p[0], y: p[1], heading: at?.[2] ?? ((90 - map.getBearing()) * Math.PI) / 180 }; if (at && !at[3]) dip(() => walk.enter(to)); else walk.begin(to); return walk; }).catch((e) => { console.error(e); walkLoading = null; wanted = false; toast(navigator.onLine === false ? 'No connection. Walking needs the internet.' : 'Walking could not start on this device'); });
  };
  $('t-walk').onclick = () => startWalk(); app.walk = startWalk;
  if (stay.kept) { const { at, sky } = stay.kept; wanted = true; map.once('idle', () => { if (wanted) startWalk(at).then((w) => sky && w?.weather.set(sky)); }); } else back.sync(); // back to the same corner after the page had to load again
  const closeStreet = () => { $('street').hidden = true; $('street').querySelector('iframe')?.remove(); };
  $('v-street').onclick = () => {
    const v = panel.view, o = app.following && app.object(app.following), c = map.getCenter(), at = v.type === 'station' ? [...net.stops[v.id].p] : v.type === 'busstop' ? [busStops[v.i][2], busStops[v.i][3]] : o ? toLngLat(...(o.pos || [o.x, o.y])) : [c.lng, c.lat];
    const ll = `${at[1].toFixed(6)},${at[0].toFixed(6)}`, hd = Math.round((map.getBearing() + 360) % 360); openView(false);
    if (!GOOGLE_KEY) return window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll}&heading=${hd}`, '_blank', 'noopener');
    const f = document.createElement('iframe'); f.title = 'Street View'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.src = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(GOOGLE_KEY)}&location=${ll}&heading=${hd}`;
    closeStreet(); $('street').prepend(f); $('street').hidden = false; $('street-x').focus(); noWalk();
  };
  $('street-x').onclick = closeStreet; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('street').hidden) { e.stopImmediatePropagation(); closeStreet(); } }, true);

  let watch; $('t-loc').onclick = () => {
    if (!navigator.geolocation) return toast('This browser can’t share a location'); toast('Finding you');
    if (watch != null) navigator.geolocation.clearWatch(watch); let first = true;
    watch = navigator.geolocation.watchPosition((p) => {
      app.me = [p.coords.longitude, p.coords.latitude]; map.getSource('me').setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: app.me } });
      if (first) { first = false; const [a, b] = app.me; if (a < -74.6 || a > -73.4 || b < 40.4 || b > 41) { app.me = null; toast('You’re outside New York, so the map stays here'); } else { $('toast').hidden = true; panel.open({ type: 'area', name: 'Near you', lng: a, lat: b }); } }
    }, () => toast('Location is off. Allow it in your browser settings, or search for a place'), { enableHighAccuracy: true, maximumAge: 10000 });
  };

  function openHash() {
    const [k, v] = decodeURIComponent(location.hash.slice(1)).split('='); if (!v) return false;
    if (k === 'station' && net.stops[v]) panel.open({ type: 'station', id: v }); else if (k === 'line' && net.routes[v]) panel.open({ type: 'line', id: v });
    else if (k === 'bus' && bus.routes[v]) panel.open({ type: 'busroute', id: v }); else if (k === 'stop' && stopById(v)) panel.open({ type: 'busstop', i: stopById(v).i }); else return false; return true;
  }
  if (hills.on && quality !== 'low') map.once('idle', () => setTimeout(() => hills.sharpen().catch(() => 0), 4000)); // the far hills to the last point
  if (phone) map.once('idle', () => document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
  map.once('style.load', () => { addLayers(); if (!showBuses) map.setLayoutProperty('busstops', 'visibility', 'none'); panel.snap(0); if (!openHash()) panel.open({ type: 'home' }); }); // read the link first: opening home clears it
  addEventListener('hashchange', openHash);
  const first = new Promise((r) => live.addEventListener('subway', r, { once: true })); live.start();
  // the curtain stays down until trains are placed and the city in view stands, but never for long
  const t0 = performance.now(); let trainsIn = false; first.then(() => (trainsIn = true));
  await new Promise((r) => { const tick = () => {
    const s = performance.now() - t0, built = map.isStyleLoaded() && map.areTilesLoaded() && !buildings.loading; if (trainsIn && !built) $('bootmsg').textContent = 'Building the city';
    if ((built && (trainsIn || s > 5000) && s > 400) || s > 11000) r(); else setTimeout(tick, 80);
  }; tick(); });
  $('boot').classList.add('gone'); setTimeout(() => $('boot').remove(), 700);
  if (import.meta.env.PROD) { watchVersion(BASE, (go) => { toast('A newer version is ready. Tap here to load it', 20000); $('toast').onclick = go; }); setTimeout(tidy, 8000); }
  window.__app = { near, get real() { return real; }, get walk() { return walk; }, startWalk, ride, map, app, live, env, panel, bus, net, vehicles, buildings, sc, hits };
}
boot().catch((e) => { console.error(e); $('bootmsg').textContent = /webgl/i.test(e.message) ? 'This browser has 3D graphics (WebGL) turned off' : `Could not start: ${e.message}. Reload to try again.`; });
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
