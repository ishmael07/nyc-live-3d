// The world of the walk looked at from above, with the camera of the map: the same streets, houses, cars, trees, lamps, people, weather and light, without a player, his phone, steps or controls. src/near/index.js says when.
// The city is built and filled around `me`. Here he is only a place: in the middle of what one sees, invisible, and three metres up, where no car brakes for him and nobody steps aside.
import * as THREE from 'three';
import { LIFT } from '../city/spans.js';
import { clearCut } from './gfx/cut.js';
import { HILL } from './hills.js';
import { hills } from '../height.js';
import { between, groundOf, look, lookFrom, lookOf, wear } from '../near/lens.js';

const { min, max, hypot } = Math, UP = 3, DOWN = 1900, RISE = 1700; // metres; ms down to the street, and up again
/** bits: what index.js alone knows: { ctx, parts, outside, openings, land, clock: { t }, pipe(renderer, scene, camera) } */
export function createAbove({ walk, app, view, bits }) {
  const { me, streets } = walk, { ctx, parts, outside, land, clock } = bits, { buildings, entrances } = app, L = look(), from = look(), to = look(), way = look(), G = {}, foot = new THREE.Vector3(), hub = new THREE.PerspectiveCamera(), at = { x: 0, y: 0, z: 0, reach: 300 }, near = { ...ctx, eye: foot, camera: view.cam }, FR = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(undefined, 3);
  let on = false, last = 0, beat = 0, kept = null, flight = null, landed = null; hub.up.set(0, 0, 1); const height = () => (HILL.uHe.value.w ? HILL.uHe.value.z : 0), idle = new Set([bits.trail, walk.breath]);
  /** Would one see it come or go? For the traffic, which asks this of a player on the ground otherwise. */
  const sees = (x, y) => { ball.center.set(x, y, 0.8); return FR.intersectsSphere(ball); };
  /** The place everything is loaded and filled around: between the lower edge of the picture and its middle, where things are seen best. */
  function stand() {
    groundOf(L, G, hills.on ? hills.h : null); /* not where the line would meet the sea: at 187 St that is 58 m further on, and the houses before it lost the walls that look at the lens */ const x = L.p.x, y = L.p.y, mid = min(G.mid, G.near + 420), d = G.near + min(70, (mid - G.near) * 0.55); at.x = x + G.ux * mid; at.y = y + G.uy * mid; at.reach = max(60, mid - G.near) * 1.3 + 40;
    me.x = x + G.ux * d; me.y = y + G.uy * d; me.z = UP; me.yaw = G.a; me.heading = G.a + 0.002; me.vx = me.vy = me.vz = me.speed = 0; me.mode = 'idle'; me.grounded = true; foot.set(x + G.ux * (G.near - 12), y + G.uy * (G.near - 12), 2);
  }
  function hush(v) { if (v) { if (!kept) kept = { first: me.first, camNear: me.camNear, selfie: me.selfie }; me.first = me.camNear = true; me.selfie = false; me.seat = null; me.sees = sees; } else if (kept) { Object.assign(me, kept, { sees: null }); kept = null; } }
  /** One step of the city, seen with the camera of the map. M0: the matrix of the map, t: ms. */
  function step(M0, t, now) {
    const dt = last ? max(0.001, min(0.1, (t - last) / 1000)) : 0.016; last = t; clock.t += dt; lookOf(M0, L); hush(true); stand(); const cam = view.cam; let l = L; if (cam.near !== 0.2) cam.near = 0.2; /* nearest() in view.js: set here, or it would undo the shifted middle of the picture once */
    if (flight) { const k = (t - flight.t) / flight.ms; if (k >= 1) arrive(); else l = between(from, L, k, way); } wear(cam, l); foot.lens = cam.position; /* a tall house whose foot lies below the picture still shows its upper floors: its walls are chosen by the lens (city/lod.js) */ land.follow(me, cam, dt); const h = height(); if (h) { cam.position.z = l.p.z - h; cam.updateMatrixWorld(true); }
    hub.quaternion.copy(cam.quaternion); hub.position.set(me.x - G.ux * 40, me.y - G.uy * 40, 6); hub.updateMatrixWorld(true); FR.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    ctx.dt = near.dt = walk.step || dt; ctx.t = near.t = clock.t; ctx.now = near.now = now * 1000; ctx.gaze.from(cam); near.weather = ctx.weather; near.gaze = ctx.gaze; near.player = me;
    if (on) entrances.look(me.x, me.y, ctx.gaze, bits.openings); view.close = false; walk.lamps.wide = true; view.square = walk.lamps.square; view.boost = 1; view.heart = on ? hub : null; view.landing = false; streets.rush = false; streets.update(me.x, me.y); for (const g of outside) g.visible = true;
    for (const p of parts) if (!idle.has(p)) p.update(p.group && p.group === walk.solids?.group ? near : ctx, false); if (walk.breath) walk.breath.group.visible = false;
  }
  /** The old city makes room for the new one. */
  function room() { on = true; last = 0; LIFT.on = !!walk.icons; buildings.setOverlay(false); buildings.setTrees(false); buildings.setAbove?.(true); entrances.group.position.z = 0.15; app.cityVisible(); }
  function dress() { if (on) return; room(); view.enter(); view.snap(); }
  function arrive() { flight = null; const f = landed; landed = null; f?.(); }
  function undress() { if (!on) return; arrive(); on = false; buildings.setAbove?.(false); view.heart = null; view.leave(); clearCut(); LIFT.on = false; app.env.haze = null; buildings.setOverlay(true); buildings.setTrees(true); entrances.group.position.z = 0; entrances.look(0, 0, null); app.relight(); app.cityVisible(); }
  const api = {
    at, get on() { return on; }, get flying() { return !!flight; }, sees, step, dress, undress, pipe: bits.pipe,
    /** Is everything there that one sees first? Asks for the graphics programs in the background until they are. */
    ready(r) { if (!view.ready && beat++ % 6 === 0) view.prepare(r); return view.ready && streets.known(me.x, me.y, 80) && streets.untold < 1 && (!walk.solids || walk.solids.known(me.x, me.y, 80)); },
    /** Is there ground at the place one looks at? M0: the matrix of the picture that comes now; else that of the last one. */ whole: (M0) => { if (M0 && on) { lookOf(M0, L); stand(); } return streets.known(at.x, at.y, 30) && streets.known(me.x, me.y, 30) && (!walk.solids || walk.solids.known(at.x, at.y, 30)); },
    /** Nobody looks any more: the player gets his own ways back. */
    let() { hush(false); last = 0; walk.lamps.wide = false; }, get settled() { return view.settled; },
    /** Gives back what was loaded: streets, houses, and the pictures the walk is put together in. */
    rest() { if (on || walk.active) return; streets.forget(); walk.solids?.forget(); view.empty?.(); },
    /** The camera goes on from where the last picture was taken instead of jumping. down: to the player on the street; else: to the camera of the map. */
    fly(down, t, then = null) { arrive(); lookFrom(view.cam, from); from.p.z += height(); flight = { t, ms: down ? DOWN : RISE, down }; landed = then; },
    land: arrive,
    /** Each picture on foot, after the camera of the player was placed: leads it down there. */
    lead(cam, t) { if (!flight?.down) return; const k = (t - flight.t) / flight.ms, h = height(); if (k >= 1 || walk.inside) { arrive(); view.heart = null; return; } lookFrom(cam, to); to.p.z += h; wear(cam, between(from, to, k, way)); cam.position.z -= h; cam.updateMatrixWorld(true); hub.quaternion.copy(cam.quaternion); hub.position.set(me.x, me.y, 3); hub.updateMatrixWorld(true); view.heart = hub; view.landing = true; /* glass, lit rooms, screens and snow are already those of the street while the lens comes down */ },
    /** The world on foot becomes the one looked at (up) or the other way round, without a new picture. */
    hand(toFoot) { if (toFoot) { on = false; app.buildings.setAbove?.(false); walk.lamps.wide = false; hush(false); if (!flight) view.heart = null; } else { room(); view.relight(); } },
  };
  return api;
}
