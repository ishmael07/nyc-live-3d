// On foot in the live city. Loaded only when somebody starts walking.
import * as THREE from 'three';
import './walk.css';
import { createPlay } from './play/index.js';
import { toLngLat } from '../geo.js';
import { createView } from './view.js';
import { createHills } from './hills.js'; import { hills } from '../height.js'; import { createStreets } from './streets.js'; import { createLevels } from './levels/index.js'; import { createGuards } from './levels/guards.js';
import { createControls } from './controls.js'; import { createStep } from './steady.js';
import { createPlayer } from './player.js';
import { createSight } from './eye.js';
import { createLamps } from './lamps.js'; import { onTheWay } from './assets/index.js';
import { createGaze } from './kit.js';
import { createProps } from './props.js'; import { createWires } from './things/wires.js';
import { createFacts } from './facts-set.js';
import { createSheds } from './sheds.js'; import { createArcade } from './arcade.js';
import { createCanopies } from './canopies.js';
import { createWater } from './water.js';
import { createGrass } from './grass.js';
import { heard, flow } from './ground/hydrant.js';
import { createTrees } from './trees.js';
import { createSigns } from './signs.js';
import { createTraffic } from './traffic.js';
import { createCycles } from './cycles.js';
import { createBirds } from './birds.js';
import { createBillboards } from './billboards.js';
import { createWeather } from './weather.js';
import { calm } from '../calm.js';
import { underfoot } from './play/weathersounds.js';
import { year } from '../year.js';
import { createBreath } from './gfx/breath.js';
import { createRoadAir } from './gfx/roadair.js';
import { createDoors } from './doors.js';
import { createMapStore } from './nav/map.js';
import { createArrival, offline } from './nav/arrive.js';
import { createNav } from './nav/index.js';
import { createHud } from './hud.js';
import { createPhone, fare } from './phone.js';
import { createTrail } from './trail.js';
import { createInside } from './inside.js'; import { detail as stationDetail } from '../live/station.js';
import { createPeople } from './people/index.js'; import { createHallCrowd } from './people/hall.js';
import { loadMaterials } from './mat/index.js';
import { initCut, clearCut } from './gfx/cut.js';
import { createGlare } from './gfx/glare.js';
import { createSitters } from './icons/timessquare.js';
import { createSolids } from './city/index.js';
import { createIcons } from './icons/index.js';
import { createPlanar } from './gfx/planar.js'; import { createStairs } from './stairs.js'; import { createPortals, portalsOf, roomOf } from './portals.js'; import { flight } from './ground/pits.js'; import { posterOf, POSTERS } from '../live/posters.js';
import { LIFT } from '../city/spans.js'; import { viewOf } from './nav/views.js'; import { createAbove } from './above.js'; import { signs as boards3 } from '../live/station.js';

export async function createWalk(app) {
  const { map, sc, env, quality, base, buildings, entrances } = app, low = quality === 'low', el = document.getElementById('walk'); stationDetail.low = low;
  const land = createHills({ base: `${base}data/map/`, low: quality === 'low' }), view = createView({ env, quality, city: buildings, most: app.finest }), streets = createStreets({ quality, base: `${base}data/map/`, pits: app.looks.entrances, land }), ctl = createControls(el), me = createPlayer({ cam: view.cam }), inp = { x: 0, y: 0, run: false, dx: 0, dy: 0, zoom: 0 };
  view.map = map; view.planar = createPlanar({ streets, me, view, away: () => view.ride || !!walk.play?.rooms?.room }); view.scene.add(streets.group); const beat = createStep(); let on = false, lastT = 0, time = 0, seen = [1e9, 0], hidden = [], saved = null, probe = 0, told = 0; /* probe, told: which graphics programs failed */ const VP = new THREE.Matrix4(), focus = new THREE.Vector3(), parts = [];
  let wish = 0; // counts what the visitor has asked for: an answer that comes after the next wish is not wanted any more
  const over = (x, y, z, foot) => { const s = streets.height(x, y), h = walk.solids?.rise(x, y, z ?? me.z, foot); return h != null && h > s ? h : s; } /* the great stairs before the famous houses: city/holds.js */, outdoors = { height: (x, y, z) => walk.stairs?.floor(x, y) ?? over(x, y, z, false), tread: (x, y, z) => walk.stairs?.tread(x, y) ?? over(x, y, z, true), collide: (q, r) => { walk.people?.bump(q, r); return outdoors.solid(q, r); }, /** The same without the people: for who only asks whether there is room. */ solid: (q, r) => { const own = walk.solids?.near(q[0], q[1]); const hit = streets.collide(q, r, own?.length ? [...walk.traffic.near, ...own] : walk.traffic.near); const a = walk.solids?.collide(q, r), d = walk.solids?.holdOff(q, r, me.z, me.x, me.y), b = walk.icons?.collide(q, r), c = walk.portals?.collide(q, r); return streets.bank(q, r) || a || b || c || d || hit; }, clear: (...l) => sight.clear(...l), things: (...l) => sight.things(...l), /** The stairs in whose opening he stands: eye.js */ well: (x, y) => walk.stairs?.at(x, y) || null, soon: (x, y) => walk.stairs?.soon(x, y) || null, room: 0, top: null }; let ins = null;
  const ctx = { dt: 0, t: 0, eye: view.cam.position, player: me, camera: view.cam, env, weather: view.weather, streets, gaze: createGaze({ near: low ? 20 : 34 }) };
  const handlers = ['dragPan', 'dragRotate', 'scrollZoom', 'touchZoomRotate', 'touchPitch', 'doubleClickZoom', 'keyboard', 'boxZoom'];
  const walk = {
    view, streets, me, ctl, land, inside: false, hall: false, riding: null, place: { kind: 'street' }, get active() { return on; },
    enter({ x, y, heading = 1, to = null, stay = true, up, soft = false /* the city around is on the screen already, seen from above: the camera flies down (above.js) */ }) {
      walk.above.land(); /* whoever is still on the way up is there now: the names of the map are back before they are noted below */ if (walk.above.on) { if (soft) walk.above.fly(true, performance.now(), () => { el.style.opacity = ''; }); walk.above.hand(true); if (soft) { el.style.transition = 'opacity .4s'; el.style.opacity = 0; } } else { soft = false; walk.above.let(); /* the streets were only being loaded for the view from above: the player has his own eyes and body back */ }
      if (!on) {
        on = true; LIFT.on = !!icons; for (const h of handlers) map[h]?.disable(); map.stop(); saved = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing(), padding: map.getPadding() };
        hidden = map.getLayersOrder().filter((id) => id !== sc.layer.id).map((id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible']); for (const [id] of hidden) map.setLayoutProperty(id, 'visibility', 'none');
        map.setPadding({ left: 0, right: 0, top: 0, bottom: 0 }); buildings.setOverlay(false); buildings.setTrees(false); entrances.group.position.z = 0.15; el.hidden = false; document.body.classList.add('walking'); ctl.set(true); app.relight(); app.cityVisible(); view.enter(); if (!soft) view.snap(); sc.pipe = pipe;
      }
      if (walk.people) walk.people.riders.on = true; walk.play?.hooks.reset(); ins.reset(); if (walk.inside) { walk.inside = false; app.cityVisible(); app.relight(); } if (nav.trip) { if (Math.hypot(x - me.x, y - me.y) > 250) nav.stop(); else setTimeout(() => nav.replan(), 1500); } me.place(x, y, 0.15, heading); if (!soft) walk.people?.walkers.reset(); seen = [1e9, 0]; streets.update(x, y); if (soft) arrival.end(); else arrival.begin({ x, y, heading, to, stay, up }); lastT = 0;
    },
    exit() {
      wish++; if (!on) return; walk.above.land(); const rise = !walk.inside && walk.place.kind === 'street' && !arrival.waiting /* the street is not there yet */ && !!walk.above.may?.() /* the map shows this same city from above: up into it */; on = false; play.hooks.leave(); boards3.near.value = 0; arrival.end(); walk.people.riders.on = false; if (!rise) { view.leave(); clearCut(); LIFT.on = false; env.haze = null; } ins.reset(); walk.inside = false; ctl.set(false); sc.pipe = null; sc.override = null; for (const h of handlers) map[h]?.enable(); const list = hidden, names = () => { for (const [id, v] of list) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v); }; hidden = []; if (!rise) names();
      buildings.setOverlay(true); buildings.setTrees(true); entrances.group.position.z = 0; entrances.look(0, 0, null); el.hidden = true; document.body.classList.remove('walking'); app.relight(); app.cityVisible(); const up = { center: toLngLat(me.x, me.y), zoom: 17, pitch: 58, bearing: 90 - (me.yaw * 180) / Math.PI, padding: saved.padding }; if (rise) { map.jumpTo({ ...up, zoom: 18.7 }); if (still.matches) names(); else walk.above.fly(false, performance.now(), names); walk.above.hand(false); return void app.onExit?.(); } map.jumpTo(still.matches ? up : { ...up, zoom: 19.4, pitch: 74 }); if (!still.matches) map.easeTo({ zoom: up.zoom, pitch: up.pitch, duration: 1500, essential: true }); /* up again, the way one came */ app.onExit?.();
    },
    /** What can be heard from here: for audio/sound.js. */
    get ear() {
      const S = ins.state, k = S?.kind, w = view.weather, f = walk.people?.own.move.feet || [], g = S ? 0 : streets.kerb(me.x, me.y); let up = 0; if (!S) for (const b of walk.birds.list) if (b.st === 3 && b.d < 16) up++;
      return { below: walk.inside, train: k === 'car' ? S.tr : null, bus: k === 'bus' ? S.b : null, stop: k === 'plat' ? { id: S.id, dir: S.dir } : null, tapped: k === 'hall' && ins.paid ? S.id : '', floor: k === 'car' || k === 'bus' ? 'floor' : S ? 'tile' : g < 0 ? 'road' : streets.lawn(me.x, me.y) ? 'grass' : 'stone', underfoot: S ? null : (b, u) => underfoot(b, w, year.state, walk.treesBy || 0, u), feet: f.map((q) => q.on), speed: me.seat ? 0 : me.speed, grounded: me.grounded, player: me, walkers: S ? [] : walk.people.walkers.list, cars: S && k !== 'bus' ? [] : walk.traffic.cars, rain: w.rain || 0, wet: w.wet || 0, wings: up };
    },
    relight() { if (on) { if (walk.inside) view.under(2.5); else view.relight(); } else if (walk.above?.on) view.relight(); },
    frame(now, t) {
      if (!on) return; if (!lastT) beat.reset(); lastT = t; const real = beat.next(t), dt = walk.step /* a fixed step, for pictures on a slow machine */ || real * (walk.pace ?? 1); time += dt; if (t > probe) { probe = t + 2500; const bad = view.warm.broken(sc.renderer); if (view.warm.due) probe = t + 80; if (bad.length > told) { told = bad.length; console.error(`this graphics card could not build: ${bad.join(', ')}`); if (!low && view.warm.ruined) { probe = 1e15; app.toast('This graphics card cannot draw the full picture. Loading the simpler one…', 6000); setTimeout(() => app.graphics('low'), 1600); } } } ctx.dt = dt; ctx.t = time; ctx.now = now * 1000; // `now` is in seconds, ctx.now in milliseconds
      ctl.read(inp, dt); me.look(inp); if (ctl.take('view')) me.first = !me.first; if (ctl.take('phone')) phone.toggle(); if (ctl.take('cancel')) { if (phone.on) phone.close(); else play.hooks.back(); } /* a gamepad: closes and gets out of things, but does not end the walk */ if (ctl.take('map')) phone.toggle('maps'); if (ctl.take('back')) { if (phone.on) phone.close(); else if (!play.hooks.back()) walk.exit(); } if (!on) return;
      const street = !ins.state; boards3.near.value = !street && !me.first ? 2.6 : 0; if (street) arrival.frame(dt); else if (arrival.waiting) arrival.end(); const hold = street && arrival.hold; if (hold) inp.x = inp.y = 0;
      ins.before(dt, now); const jump = ctl.take('jump') && !hold; const ground = play.world || ins.world; const fx = me.x, fy = me.y; if (!play.hooks.steer(inp, dt, jump) && !ins.sit(inp)) { me.walk(inp, dt, ground, jump); land.carry(me, fx, fy); } ins.after(now); const cv = map.getCanvas(); if (!play.hooks.camera(dt, ground, cv.width / cv.height, time)) me.camera(dt, ground, cv.width / cv.height, time); land.cabin(!walk.inside && (ins.state?.kind === 'car' || ins.state?.kind === 'bus') ? ins.state.P : null); land.follow(me, view.cam, dt, { ride: !!play.vehicle, under: walk.inside, well: ground.well?.(me.x, me.y) }); walk.above.lead(view.cam, performance.now()); ctx.gaze.from(view.cam); entrances.look(me.x, me.y, ctx.gaze, openings); ins.draw(now, view.cam); view.square = lamps.square; view.boost = !walk.inside && (ins.state?.kind === 'car' || ins.state?.kind === 'bus') ? 1.3 : 1;
      if (!walk.inside || ins.state?.kind === 'hall' /* the street over the station is made while one is still below */) { streets.rush = arrival.waiting; streets.update(me.x, me.y); } for (const g of outside) g.visible = !walk.inside && (!levels.deep || g === levels.group || g === traffic.group || g === scene); /* deep in a tunnel nothing of the street can be seen */ for (const p of parts) if (!walk.inside || !p.group || !outside.includes(p.group)) calm('a part of the street', p, ctx, walk.inside); calm('the game', play.hooks, ctx, walk.inside); calm('doors and trains', { update: acts }, dt); calm('the way', nav, dt); calm('the screen', hud, dt); calm('the phone', phone, dt);
      if (Math.hypot(me.x - seen[0], me.y - seen[1]) > 5) { seen = [me.x, me.y]; map.jumpTo({ center: toLngLat(me.x, me.y), zoom: 17, pitch: 0, bearing: 0 }); }
      view.seat = !!(me.first && me.cabin); view.close = me.first || me.camNear || me.selfie || !street || !!play.vehicle || !!play.world || me.dist < 1.6; // something may stand right before the eye: see nearest() in view.js
      VP.multiplyMatrices(view.cam.projectionMatrix, view.cam.matrixWorldInverse); sc.override = { matrix: VP, zoom: 18, clear: walk.inside ? [0.012, 0.012, 0.016] : null };
    },
  };
  const lamps = createLamps({ low }), props = createProps({ streets, lamps, quality, renderer: sc.renderer, own: (x, y) => !!walk.solids?.has(x, y), houses: () => walk.solids }); view.scene.add(props.group); parts.push(props); walk.props = props; props.things.hide = view.behind; walk.lamps = lamps; const wires = createWires({ streets, props, base, quality }); view.scene.add(wires.group); parts.push(wires); walk.wires = wires; const sheds = createSheds({ streets, lamps, quality, things: props.things }); view.scene.add(sheds.group); parts.push(sheds); walk.sheds = sheds; const arcade = createArcade({ streets, quality }); view.scene.add(arcade.group); parts.push({ group: arcade.group, update: () => arcade.update(me.x, me.y), dispose: arcade.dispose }); const roofs = createCanopies({ streets, lamps, base, quality }); view.scene.add(roofs.group); parts.push(roofs); walk.canopies = roofs;
  const plain = new URLSearchParams(location.search).get('solids') === '0'; initCut({ cell: low ? 2 : 1 }); loadMaterials({ renderer: sc.renderer, base: `${base}data/walk/`, quality });
  const gates = portalsOf(app.looks, app.net); // the entrances of the subway that lie in houses
  const solids = plain ? null : createSolids({ quality, base: `${base}data/map/`, renderer: sc.renderer, streets, lamps, env, portals: roomOf(gates) }), icons = plain ? null : createIcons({ quality, solids, streets, renderer: sc.renderer }); walk.solids = solids; walk.icons = icons; if (icons) streets.own = icons.own; if (solids) { view.scene.add(solids.group, icons.group); parts.push({ group: solids.group, update: (c, inside) => { if (!inside) solids.update(me.x, me.y, c.eye, c.dt, c.camera); } }, { group: icons.group, update: (c, inside) => { if (!inside) icons.update(me.x, me.y, c.eye, c.dt); } }); }
  const sight = createSight({ streets, solids, icons, traffic: () => walk.traffic.near, ups: app.looks.entrances.filter((q) => q[3] % 10 === 3) });
  icons?.raise(outdoors); // the paths of the great bridges lead up from the street
  const facts = createFacts({ streets, quality }); view.scene.add(facts.group); parts.push(facts); walk.facts = facts; const levels = createLevels({ quality, me, lamps, view, renderer: sc.renderer, traffic: () => walk.traffic, kerb: streets.kerb, dry: streets.dry, turf: streets.turf, bare: streets.G.uWinter }); streets.levels = walk.levels = levels; levels.raise(outdoors); view.scene.add(levels.group); parts.push(levels); const guards = (walk.guards = createGuards({ streets, levels, low })); parts.push({ update: () => { if (!walk.inside) guards.update(me.x, me.y); }, dispose: () => guards.dispose() }); // highways, ramps, tunnels
  const trees = createTrees({ streets, quality }); view.scene.add(trees.group); parts.push(trees); walk.trees = trees; trees.dark = () => !!walk.arrival?.waiting; const signs = createSigns({ streets, quality, renderer: sc.renderer, things: props.things, bus: app.busStops && { stops: app.busStops, routes: app.bus.routes, order: app.bus.order } }); view.scene.add(signs.group); parts.push(signs); walk.signs = signs;
  const traffic = createTraffic({ streets, quality, buses: () => app.bus.list }); view.scene.add(traffic.group); parts.push(traffic); walk.traffic = traffic;
  let tick = -1; const water = createWater({ low, ultra: quality === 'ultra', base, sky: view.sky.U.tSeen, view }); view.scene.add(water.group); view.parts.motion.lawn = (x, y) => !walk.inside && Math.hypot(x - me.x, y - me.y) < 14 && streets.turf(x, y) > 0; parts.push({ group: water.group, update: () => { water.update(ctx, streets.reach); if (tick !== streets.loading) { tick = streets.loading; view.wide = false; for (const c of streets.chunks.values()) if (c.wet) { view.wide = true; break; } } } }); walk.water = water; streets.on.add.push(water.add); streets.on.drop.push(water.drop);
  const grass = createGrass({ low, streets, bare: streets.G.uWinter }); view.scene.add(grass.group); parts.push(grass); walk.grass = grass;
  const boards = createBillboards({ streets, lamps, low, solids, renderer: sc.renderer }); view.scene.add(boards.group); parts.push(boards);
  // the stairs of the subway: near by as real openings in the sidewalk with steps one walks down
  const flights = app.looks.entrances.map(([x, y, h, k, i, l, w]) => flight([x, y, h, k, app.looks.ids[i], l, w])).filter((f) => f && app.net.stops[f.id]), stairs = createStairs({ list: flights, net: app.net, data: app.looks, low, ads: (f) => posterOf(Math.floor(f.seed * 997) % POSTERS, low ? 160 : 320), poster: posterOf }); view.scene.add(stairs.group); parts.push({ group: stairs.group, update: () => stairs.update(me.x, me.y) }, { update: (c, inside) => stairs.light(me.x, me.y, inside) }); walk.stairs = stairs;
  const portals = createPortals({ list: gates, net: app.net, data: app.looks, low }); view.scene.add(portals.group); parts.push({ group: portals.group, update: () => portals.update(me.x, me.y) }); walk.portals = portals; const openings = { get v() { return stairs.real.v * 4096 + portals.real.v; }, has: (o) => stairs.real.has(o) || portals.real.has(o) };
  const glare = createGlare({ walk, view, boards, low }); view.scene.add(glare.group); parts.push(glare); walk.glare = glare;
  parts.push(createSitters({ walk, low })); // on the red steps of Duffy Square
  // finding the way: minimap, directions, phone
  const store = createMapStore({ base: `${base}data/map/`, low }), doors = createDoors(app.looks, app.net), place = () => walk.place, nav = createNav({ net: app.net, live: app.live, store, doors: doors.list, me, place }), weather = createWeather({ view, low, relight: () => walk.relight() }); parts.push(weather); levels.ready.then(() => levels.net || store.flat()); // no directions over highways that are not there
  const seat = [new THREE.Matrix4(), new THREE.Matrix4()], carry = new THREE.Matrix4(), cabin = { m: seat[0], hw: 0, len: 0 }; let aboard = null;
  function carried() { const S = ins.state, on2 = S && (S.kind === 'car' || S.kind === 'bus') ? S.tr || S.b : null; view.ride = !!on2; if (!on2) { aboard = null; view.carry = view.cabin = null; return; } const P = S.P; seat[0].makeRotationZ(P.h).setPosition(P.x, P.y, P.z || 0); cabin.hw = P.room.hw + 0.03; cabin.len = S.kind === 'car' ? 80 : P.room.len / 2 + 0.1; cabin.top = S.kind === 'bus' ? P.room.zc : 0; /* its ceiling with the lamps; 0: a train, lit as stations are */ cabin.end = P.room.driver ?? 1e4; view.cabin = cabin; view.carry = aboard === on2 ? carry.copy(seat[0]).invert().premultiply(seat[1]) : null; aboard = on2; seat[1].copy(seat[0]); }
  let snap = false, actT = 0, best = null; const offers = []; // offers: functions that say what the E key could do here
  const hud = createHud({ root: el, app, ctl, me, nav, store, streets, place, low }), trail = createTrail({ nav, me, streets }); view.scene.add(trail.group); parts.push(trail);
  const arrival = (walk.arrival = createArrival({ me, streets, solids, icons, flights, app, root: el, view, near: () => (levels.climb?.due(me.x, me.y) ? 0.5 : 1) * (0.3 / (1 + streets.untold / 25) + (onTheWay() ? 0 : 0.3) + (trees.due ? 0 : 0.2) + (people.own.body ? 0.2 : 0)), title: (x, y) => hud.name(x, y), touch: () => ctl.st.touch, out: () => walk.exit(), riding: () => !!(me.seat || walk.play?.vehicle || walk.play?.drive?.seat?.busy) })), toastEl = document.getElementById('toast'), hush = (t) => { if (toastEl && toastEl.textContent === t) toastEl.hidden = true; }, late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error('no answer')))]);
  /** The nearest street, on the side of the place asked for. Null where there is none; fails when the map does not answer. */
  async function drop(to, r = 30) { const v = viewOf(to.x, to.y, r); if (v) return v; const s = await late(store.spot([to.x, to.y]), 20000); return s && { x: s.x + s.nx * 7.5, y: s.y + s.ny * 7.5, heading: Math.atan2(to.y - s.y, to.x - s.x), stay: false, spot: s }; }
  const still = matchMedia('(prefers-reduced-motion: reduce)'), NONE = 'There is no street here to walk on', trouble = (what) => (offline() ? `No connection. ${what} needs the internet.` : `The map did not answer. ${what} did not work, please try again.`), away = () => ['riding', 'real'].some((c) => document.body.classList.contains(c));
  /** From the map down to the street, looking the way one will look there: the time it takes is the time the street needs. */
  function swoop(x, y, heading) {
    const o = { on: false }; if (still.matches) return o; o.on = true; const end = () => { o.on = false; }, far = Math.max(0, 19.4 - map.getZoom()), ms = Math.min(3600, 1500 + far * 420); setTimeout(end, ms + 500);
    map.easeTo({ center: toLngLat(x, y), zoom: Math.max(19.4, map.getZoom()), pitch: 78, bearing: 90 - (heading * 180) / Math.PI, padding: { left: 0, right: 0, top: 0, bottom: 0 }, duration: ms, essential: true, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2) }); map.once('moveend', end); return o;
  }
  /** Starts on the nearest sidewalk, looking along the street, as close to `heading` as the street allows. The street is loaded while the map is still on the screen. */
  async function begin(to) {
    const n = ++wish, READY = 'Getting ready to walk'; let free = false; const wanted = () => { const a = away(); free ||= !a; return n === wish && !on && !(a && free); }; if (!walk.above.on) app.toast(READY, 60000); // `free`: the photographed city may take a moment to leave
    let s; try { s = await drop(to, 70); } catch { if (wanted()) { app.gaveUp(); app.toast(trouble('Walking')); } return; } if (!wanted()) return hush(READY); if (!s) { app.gaveUp(); return app.toast(NONE); }
    const a = s.look ? s.heading : Math.atan2(s.spot.nx, -s.spot.ny), heading = s.look || Math.cos(a - to.heading) >= 0 ? a : a + Math.PI, t0 = performance.now();
    if (walk.above.on && !still.matches) { // the street is on the screen already: straight down to it
      const there = () => streets.known(s.x, s.y, 30) && (!solids || solids.known(s.x, s.y, 30)); while (wanted() && walk.above.on && !there() && performance.now() - t0 < 2500) await new Promise((r) => setTimeout(r, 40)); if (!wanted()) return hush(READY); if (walk.above.on && there()) { const p = arrival.open.find(s.x, s.y, { how: 'walk', stay: !!s.look, inside: true }) || [s.x, s.y]; hush(READY); return walk.enter({ ...s, x: p[0], y: p[1], heading, to: s.look, soft: true }); }
    } view.prepare(sc.renderer); const down = swoop(s.x, s.y, heading); let pass = 0; /* view.ready is only counted anew by prepare */
    while (wanted() && (down.on || !streets.known(s.x, s.y, 30) || !view.ready) && performance.now() - t0 < (streets.known(s.x, s.y, 30) ? 20000 : 8000)) { streets.update(s.x, s.y); if (pass++ % 5 === 4 && !view.ready) view.prepare(sc.renderer); await new Promise((r) => setTimeout(r, 40)); }
    if (!wanted()) return hush(READY); app.dip(() => { hush(READY); if (wanted()) walk.enter({ ...s, heading, to: s.look }); });
  }
  async function cab(to) {
    const n = ++wish, wanted = () => n === wish && on, d = Math.hypot(to.x - me.x, to.y - me.y) * 1.3; let s; try { s = await drop(to); } catch { if (wanted()) app.toast(trouble('The cab')); return; } if (!wanted()) return; if (!s) return app.toast('There is no street there to walk on');
    app.dip(() => { if (!wanted()) return; walk.enter({ ...s, to: s.look || [to.x, to.y] }); app.toast(`${to.name || 'You are here'}. That was $${(to.fare ?? fare(d)).toFixed(2)}.`); if (nav.trip) nav.stop(); });
  }
  ins = createInside({ app, me, walk, doors, nav, outdoors }); offers.push(() => (walk.play?.vehicle ? null : ins.offer())); walk.ins = ins; const outside = [levels.group, ...(solids ? [solids.group, icons.group] : []), streets.group, stairs.group, portals.group, water.group, grass.group, trees.group, signs.group, sheds.group, arcade.group, roofs.group, props.group, facts.group, traffic.group, boards.group, wires.group];
  walk.outside = outside; // play/rooms hides them while no window shows the street
  const phone = createPhone({ root: el, app, ctl, me, nav, store, weather, place, cab, shot: () => (snap = true), low });
  walk.phone = phone; // play/rooms: the closet at home and the settings are one
  function acts(dt) { if ((actT -= dt) <= 0) { actT = 0.12; best = null; for (const f of arrival.waiting ? [] /* nothing is offered through the cover */ : offers) { const o = play.busy || play.rooms?.busy || play.drive?.seat?.busy ? null : f(); if (o && (!best || (o.d || 0) < (best.d || 0))) best = o; } hud.prompt(best); } if (ctl.take('use') && best) { const o = best; best = null; actT = 0.4; hud.prompt(null); o.run(); } }
  Object.assign(walk, { begin, nav, store, hud, phone, weather, doors, offers, cab, drop });
  function pipe(renderer, scene, camera) { carried(); view.wait = !walk.inside && arrival.blind; if (!walk.inside) trees.prepare(renderer); play.hooks.prepare(renderer); walk.people.place(renderer); if (walk.blind) return; focus.set(me.x + Math.cos(me.yaw) * (low ? 9 : 18), me.y + Math.sin(me.yaw) * (low ? 9 : 18), Math.max(0, me.z - 0.15)); view.render(renderer, scene, camera, focus, walk.inside, time); if (snap) { snap = false; walk.play?.emit('photo'); renderer.domElement.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `new-york-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }, 'image/jpeg', 0.94); } }
  const people = createPeople({ streets, flights, me, quality, view, traffic, env, prefs: phone.prefs, tunnel: app.tunnel, vehicles: app.vehicles, inside: ins, stand: () => phone.on && !me.first && (me.mode === 'idle' || me.mode === 'walk') }); view.scene.add(people.group); parts.push(people); walk.people = people; { const near = { me, feet: null, walkers: null, cars: null }, all = []; props.snow.tracks = () => { near.feet = me.seat || walk.inside ? null : people.own?.move?.feet; near.walkers = people.walkers.list; all.length = 0; for (const c of traffic.cars) all.push(c); if (walk.play?.vehicle?.w) all.push(walk.play.vehicle); near.cars = all; return near; }; grass.tracks = props.snow.tracks; } app.dress = people.dress; { const H = (walk.hallFolk = createHallCrowd({ make: people.make, me, inside: ins, low, sound: (name, at, gain) => walk.play?.sound(name, at, gain) })); people.others.push(H.list); parts.push({ update: (c) => H.update(c.dt) }); } traffic.walkers = people.walkers.crossing; const cycles = createCycles({ streets, traffic, people, quality, env, things: props.things }); view.scene.add(cycles.group); parts.push(cycles); walk.cycles = cycles; const birds = createBirds({ streets, me, people, traffic, quality, env }); view.scene.add(birds.group); parts.push(birds); walk.birds = birds; outside.push(cycles.group, birds.group);
  const breath = createBreath({ low, me, people, view, indoors: (people.indoors = () => !!walk.play?.rooms?.room) }); view.scene.add(breath.group); parts.push(breath); outside.push(breath.group); walk.breath = breath; // breath in the cold
  const roadair = createRoadAir({ low, traffic, view }); view.scene.add(roadair.group); parts.push(roadair); outside.push(roadair.group); walk.roadair = roadair; // spray and vapour of the cars
  const scene = new THREE.Group(); view.scene.add(scene); outside.push(scene); app.walkPlay = () => walk.play; const play = (walk.play = createPlay({ app, walk, ctl, me, low, root: el, group: scene, streets, solids, icons, lamps, env, quality })); play.on('hydrant', heard); parts.push({ update: (c) => flow(c.dt, c.weather?.pack?.T), dispose() {} }); // the water of a broken hydrant on the ground: ground/hydrant.js
  walk.above = createAbove({ walk, app, view, bits: { ctx, parts, outside, openings, land, trail, pipe, clock: { get t() { return time; }, set t(v) { time = v; } } } }); // the same city under the camera of the map
  return walk;
}
