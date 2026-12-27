// Close to the ground the map shows the world of the walk: the same streets, houses, cars, trees, lamps, people and light, drawn by the walk's own renderer with the map's own camera into the same canvas. Labels, stations, live trains and buses stay what they were, on top or in it.
// state.js says when, walk/above.js is the city without a player, veil.js the change from one picture to the other, lens.js the camera. Weak devices, and those that turn out to be too slow for it, keep the map as it was.
import { toLocal } from '../geo.js';
import { CAP } from '../ultra.js';
import { RULE, createEffort, createState } from './state.js';
import { createLines } from './lines.js';
import { createNames } from './names.js';
import { createVeil } from './veil.js';

/** The address may say ?near=0 (never) or ?near=1 (also where it is slow: for pictures and tests). */
export const allowed = ({ quality, memory = 8, cores = 8, param = null, told = null, save = false /* the visitor saves data: nothing big is fetched unasked */ }) => param === '1' || (param !== '0' && quality !== 'low' && memory >= 4 && cores > 2 && !save && told !== '0');
const WEEK = 6048e5; /** Too slow here once: remembered for a week, for this quality, so that not every visit begins with slow pictures. */
export const KEEP = { get: (quality, now = Date.now()) => { try { const k = JSON.parse(localStorage.getItem('near') || 'null'); return k && k.q === quality && now - k.at < WEEK && now >= k.at ? '0' : null; } catch { return null; } }, set: (quality, now = Date.now()) => { try { localStorage.setItem('near', JSON.stringify({ q: quality, at: now })); } catch { /* for this page only */ } } };

/** load(): gives the walk, made but not entered. may(): is nothing else on (a ride, the photographed city, the view below ground)? shown(): { line, bus } what is chosen on the map. */
export function createNear({ map, sc, load, may, markers, quality, param = null, live, shown = () => ({}), lines = [], shapes = () => [], rung = () => [0.65, 0] /* how finely the walk is drawn on this device: [lines, which extras rest], gfx/govern.js */ }) {
  const S = createState(param === '1' ? { ...RULE, cover: 9e4, fadeIn: 1 } : RULE), E = createEffort(), veil = createVeil(), names = createNames(), can = allowed({ quality, param, memory: navigator.deviceMemory || 8, cores: navigator.hardwareConcurrency || 8, told: KEEP.get(quality), save: !!navigator.connection?.saveData }), force = param === '1'; let walk = null, asked = false, failed = false, wasT = 0, wasOn = false, beat = 0, foot = false, under = null, ribbons = null, plain = null;
  // While the walk draws the ground, what the map paints below our layer is covered anyway: not painted at all, and all of it is there again in the next picture that needs it. On the hills it is baked into pictures that are kept, and must not come out empty.
  function hide(on) {
    const P = map.painter; if (!P) return; if (on && !plain) { const o = map.getLayersOrder(); under = new Set(o.slice(0, o.indexOf(sc.layer.id)).filter((id) => map.getLayer(id)?.type !== 'symbol')); /* the names of the streets: names.js */ plain = P.renderLayer; const own = Object.prototype.hasOwnProperty.call(P, 'renderLayer'); P.renderLayer = function (p, tm, layer, ...a) { return !map.terrain && under.has(layer?.id) ? undefined : plain.call(this, p, tm, layer, ...a); }; plain.own = own; }
    else if (!on && plain) { if (plain.own) P.renderLayer = plain; else delete P.renderLayer; plain = null; }
  }
  const far = (scene) => { if (sc.relief) sc.relief.around(() => sc.draw(scene)); else sc.draw(scene); }, height = () => { const c = map.getCenter(); return map.terrain ? map.queryTerrainElevation?.(c) || 0 : 0; };
  /** As many points as a walk may have, however many the canvas of the map has. */
  function size(r) { const gl = r.getContext(), k = Math.min(1, Math.sqrt((CAP[quality] || CAP.high) / Math.max(1, gl.drawingBufferWidth * gl.drawingBufferHeight))) * (1 - 0.1 * E.step), v = walk.view, [l, cut] = rung(); v.draw(l * k, Math.max(cut, E.step)); }
  const marks = (r, camera) => { const g = markers.group; if (!g.visible || walk.above.flying) return; r.resetState(); r.setRenderTarget(null); const c = r.autoClear; r.autoClear = false; r.render(g, camera); r.autoClear = c; r.resetState(); };
  /** The city of the walk with the names of the streets, without the marks. */
  function city(r, scene, camera) { const g = markers.group, on = g.visible, v = walk.view, lay = !map.terrain && !walk.above.flying; if (lay) names.take(r); g.visible = false; size(r); try { walk.above.pipe(r, scene, camera); } finally { g.visible = on; } if (lay) names.draw(r, v.cam, v.rt, v.drawn, true); }
  /** The picture itself, in the place of the map's. */
  function draw(r, scene, camera) {
    const t = performance.now(), M = camera.projectionMatrix.clone(), at = { ...walk.above.at, z: height() }; city(r, scene, camera);
    if (veil.held) { const s = S.at === 'try' ? 0 : S.share(t); if (s < 1) veil.draw(r, M, s, at, at.reach, true); else veil.drop(); } marks(r, camera);
  }
  const act = {
    load() { if (asked) return; asked = true; load().then((w) => { walk = w; walk.above.may = () => can && !S.off; ribbons = createLines({ view: walk.view, lines, shapes, shown }); }).catch((e) => { failed = true; asked = false; console.warn('near', e); }); },
    drop() { walk?.above.let(); },
    begin() { sc.pipe = (r, scene, camera) => { far(scene); veil.take(r, camera.projectionMatrix); walk.above.dress(); hide(true); sc.pipe = null; }; },
    undo() { hide(false); walk.above.undress(); walk.above.let(); veil.drop(); }, show() { E.reset(); wasT = 0; },
    end() { const r = sc.renderer; sc.pipe = (q, scene, camera) => { city(q, scene, camera); veil.take(q, camera.projectionMatrix); marks(q, camera); hide(false); walk.above.undress(); walk.above.let(); sc.pipe = null; }; return r; },
    rest() { walk?.above.rest(); names.drop(); },
  };
  /** Something went wrong: the map as it always was, for the rest of the visit. A mistake up here may never cost anybody the map. */
  function broken(e) { failed = true; console.error('near', e); sc.pipe = null; hide(false); veil.drop(); try { if (walk && !walk.active) { walk.above.undress(); walk.above.let(); } } catch (q) { console.error('near', q); } markers.group.visible = true; ribbons?.show(false); }
  const guarded = (f) => (r, scene, camera) => { try { f(r, scene, camera); } catch (e) { broken(e); r.resetState(); far(scene); } };
  return {
    state: S, effort: E, get can() { return can; }, get on() { return !!walk?.above.on; }, get walk() { return walk; }, group: undefined,
    /** Before each picture of the map, as the last of the modules of the scene. */
    update(ctx) { if (can && !failed) try { this.tick(ctx); if (sc.pipe && !walk?.active) sc.pipe = guarded(sc.pipe); } catch (e) { broken(e); } },
    tick(ctx) {
      const t = performance.now(), M = ctx.camera.projectionMatrix;
      if (walk?.active) { if (!foot) { foot = true; hide(false); S.walk(t); veil.drop(); } return; } if (foot) { foot = false; if (walk.above.on) { S.land(t); hide(true); E.reset(); wasT = 0; } }
      const c = map.getCenter(), [x, y] = toLocal(c.lng, c.lat), e = ctx.eye, moving = map.isMoving(), dist = Math.hypot(e.x - x, e.y - y, e.z - height()), gap = wasT ? t - wasT : 0; wasT = t; let tired = false;
      if (gap) { if (S.at === 'near' && wasOn && !walk.above.flying) { if (E.took(gap, moving) === 2 && !force) { tired = true; KEEP.set(quality); } } else if (S.at === 'far') E.map(gap, moving); }
      if (S.drawn && beat % 90 === 0 && walk.view.warm.broken(sc.renderer).length && !force) tired = true;
      const ready = S.at === 'load' && !!walk && beat > 6 && walk.above.ready(sc.renderer), flying = !!walk?.above.flying;
      const todo = S.tick({ t, dist: flying ? 0 : dist, moving: moving && !flying, may: may(), ready, drawn: S.at === 'try' && walk.above.settled, tired, gone: S.drawn && walk.above.on && !flying && !walk.above.whole(M) }); beat++; let last = false;
      for (const q of todo) { if (q === 'load') beat = 0; if (q === 'end') last = true; act[q](); }
      if (S.at === 'load' && walk && beat % (moving ? 6 : 2) === 1 && !todo.includes('drop')) walk.above.step(M, t, live.now()); // behind the map, in every second of its pictures
      if ((S.drawn && walk.above.on) || last) { walk.above.step(M, t, live.now()); ribbons.update(walk.me.x, walk.me.y, dist); if (!last) sc.pipe = draw; }
      else if (S.at === 'out' && !last) sc.pipe = (r, scene, camera) => { far(scene); const s = S.share(performance.now()); if (s < 1) veil.draw(r, M, s, { x, y, z: height() }, 300, false); else veil.drop(); };
      else if (!todo.includes('begin') && !last) { if (sc.pipe) sc.pipe = null; if (veil.held && S.at !== 'try') veil.drop(); }
      wasOn = S.at === 'near'; ribbons?.show(!!walk?.above.on);
    },
  };
}
