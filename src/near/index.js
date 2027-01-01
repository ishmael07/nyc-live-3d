// Close to the ground the map shows the world of the walk: the same streets, houses, cars, trees, lamps, people and light, drawn by the walk's own renderer with the map's own camera into the same canvas. Labels, stations, live trains and buses stay what they were, on top or in it.
// state.js says when, walk/above.js is the city without a player, veil.js the change from one picture to the other, lens.js the camera. Weak devices, and those that turn out to be too slow for it, keep the map as it was.
import { toLocal } from '../geo.js';
import { CAP } from '../ultra.js';
import { RULE, createEffort, createState } from './state.js';
import { createLines } from './lines.js';
import { createNames } from './names.js';
import { createVeil } from './veil.js';
import { createGround, groundOf, matrixAt } from './ground.js';
import { EASE } from '../walk/ease.js';

/** The address may say ?near=0 (never) or ?near=1 (also where it is slow: for pictures and tests). */
export const allowed = ({ quality, memory = 8, cores = 8, param = null, told = null, save = false /* the visitor saves data: nothing big is fetched unasked */ }) => param === '1' || (param !== '0' && quality !== 'low' && memory >= 4 && cores > 2 && !save && told !== '0');
const DAY = 864e5, WEEK = 7 * DAY; /** Too slow here twice within a week: remembered for a day, for this quality, so that not every visit begins with slow pictures. Once is forgotten with the visit: a laptop on battery or a busy moment is no reason. */
export const KEEP = { get: (quality, now = Date.now()) => { try { const k = JSON.parse(localStorage.getItem('near') || 'null'); return k && k.q === quality && k.n > 1 && now - k.at < DAY && now >= k.at ? '0' : null; } catch { return null; } }, set: (quality, now = Date.now()) => { let n = 1; try { const k = JSON.parse(localStorage.getItem('near') || 'null'); if (k && k.q === quality && now - k.at < WEEK && now >= k.at) n = (k.n || 1) + 1; } catch { /* the first time */ } try { localStorage.setItem('near', JSON.stringify({ q: quality, at: now, n })); } catch { /* for this page only */ } } };

/** load(): gives the walk, made but not entered. onFoot(): is somebody walking, also in a walk that was started without this here? The renderer, the layers of the map and the streets are his then: nothing here touches them. may(): is nothing else on (a ride, the photographed city, the view below ground)? shown(): { line, bus } what is chosen on the map. */
export function createNear({ map, sc, load, may, onFoot = () => false, markers, quality, param = null, live, shown = () => ({}), lines = [], shapes = () => [], rung = () => [0.65, 0] /* how finely the walk is drawn on this device: [lines, which extras rest], gfx/govern.js */, ease = () => 0 /* how much less there is to draw, the same */ }) {
  const S = createState(param === '1' ? { ...RULE, cover: 9e4, fadeIn: 1, patience: Infinity } : RULE), E = createEffort(), veil = createVeil(), names = createNames(), ground = createGround(), can = allowed({ quality, param, memory: navigator.deviceMemory || 8, cores: navigator.hardwareConcurrency || 8, told: KEEP.get(quality), save: !!navigator.connection?.saveData }), force = param === '1'; let walk = null, asked = false, failed = false, wasT = 0, wasOn = false, beat = 0, foot = false, mine = null, under = null, ribbons = null, plain = null, sure = true;
  const walking = () => !!walk?.active || !!onFoot();
  /** Who draws the city in the place of the map. Only what was put there from here is ever taken away again: the walk puts its own there. */
  const put = (f) => { mine = sc.pipe = guarded(f); }, free = () => { if (mine && sc.pipe === mine) sc.pipe = null; mine = null; };
  // While the walk draws the ground, what the map paints below our layer is covered anyway: not painted at all, and all of it is there again in the next picture that needs it. On the hills it is baked into pictures that are kept, and must not come out empty.
  function hide(on) {
    const P = map.painter; if (!P) return; if (on && !plain) { const o = map.getLayersOrder(); under = new Set(o.slice(0, o.indexOf(sc.layer.id)).filter((id) => map.getLayer(id)?.type !== 'symbol')); /* the names of the streets: names.js */ const land = groundOf(o, sc.layer.id, (id) => map.getLayer(id)?.type); plain = P.renderLayer; sure = true; let frame = null /* sure: will the walk draw this picture? While it is only tried, or where the streets are not there yet (somebody jumped), the map may take over in the middle of it, and then its ground must be there: else its houses stood on black for the length of one picture */; const own = Object.prototype.hasOwnProperty.call(P, 'renderLayer'); P.renderLayer = function (p, tm, layer, ...a) { const id = layer?.id, c = a[1]; if (c && c !== frame) { frame = c; const M = S.at === 'try' ? null : matrixAt(c); sure = S.at !== 'try' && !(M && walk.above.on && !walk.above.flying && !walk.above.whole(M)); } if (map.terrain || !sure) return plain.call(this, p, tm, layer, ...a); if (ground.layer(p, id, a[1]?.currentPass, land, () => plain.call(this, p, tm, layer, ...a)) || under.has(id)) return undefined; return plain.call(this, p, tm, layer, ...a); }; plain.own = own; }
    else if (!on && plain) { ground.off(); if (plain.own) P.renderLayer = plain; else delete P.renderLayer; plain = null; }
  }
  const far = (scene) => { if (sc.relief) sc.relief.around(() => sc.draw(scene)); else sc.draw(scene); }, height = () => { const c = map.getCenter(); return map.terrain ? map.queryTerrainElevation?.(c) || 0 : 0; };
  /** As many points as a walk may have, however many the canvas of the map has. */
  function size(r) { const gl = r.getContext(), k = Math.min(1, Math.sqrt((CAP[quality] || CAP.high) / Math.max(1, gl.drawingBufferWidth * gl.drawingBufferHeight))) * (1 - 0.1 * E.step), v = walk.view, [l, cut] = rung(); EASE.set(Math.max(ease(), E.step - 1)); v.draw(l * k, Math.max(cut, E.step)); }
  const marks = (r, camera) => { const g = markers.group; if (!g.visible || walk.above.flying) return; r.resetState(); r.setRenderTarget(null); const c = r.autoClear; r.autoClear = false; r.render(g, camera); r.autoClear = c; r.resetState(); };
  /** The city of the walk with the names of the streets, without the marks. */
  function city(r, scene, camera) { const g = markers.group, on = g.visible, v = walk.view, lay = !map.terrain && !walk.above.flying && (sure || S.at === 'try' /* covered */) /* the names are read from the canvas: not where the ground of the map lies under them */; if (lay) names.take(r); g.visible = false; size(r); try { walk.above.pipe(r, scene, camera); } finally { g.visible = on; } if (lay) names.draw(r, v.cam, v.rt, v.drawn, true); }
  /** The picture itself, in the place of the map's. */
  function draw(r, scene, camera) {
    const t = performance.now(), M = camera.projectionMatrix.clone(), at = { ...walk.above.at, z: height() }; city(r, scene, camera);
    if (veil.held) { const s = S.at === 'try' ? 0 : S.share(t); if (s < 1) veil.draw(r, M, s, at, at.reach, true); else veil.drop(); } marks(r, camera);
  }
  const act = {
    load() { if (asked) return; asked = true; load().then((w) => { walk = w; walk.above.may = () => can && !failed && !S.off && may(); ribbons = createLines({ view: walk.view, lines, shapes, shown }); }).catch((e) => { failed = true; asked = false; console.warn('near', e); }); },
    drop() { walk?.above.let(); },
    begin() { put((r, scene, camera) => { far(scene); veil.take(r, camera.projectionMatrix); walk.above.dress(); hide(true); free(); }); },
    undo() { hide(false); walk.above.undress(); walk.above.let(); veil.drop(); }, show() { E.reset(); wasT = 0; },
    end() { put((q, scene, camera) => { city(q, scene, camera); veil.take(q, camera.projectionMatrix); marks(q, camera); hide(false); walk.above.undress(); walk.above.let(); free(); }); },
    rest() { walk?.above.rest(); names.drop(); ground.drop(); },
  };
  /** Something went wrong: the map as it always was, for the rest of the visit. A mistake up here may never cost anybody the map, and never the walk. No e: the card has given up, and the page will load again (stay.js). */
  function broken(e) { failed = true; if (e) console.error('near', e); free(); hide(false); veil.drop(); ribbons?.show(false); if (walking()) return; try { if (walk) { walk.above.undress(); walk.above.let(); } } catch (q) { console.error('near', q); } if (e) markers.group.visible = true; }
  const guarded = (f) => (r, scene, camera) => { const c = r.autoClear; try { f(r, scene, camera); } catch (e) { broken(e); r.autoClear = c; r.resetState(); far(scene); } }; map.on?.('webglcontextlost', () => { if (can && !failed) broken(); });
  return {
    state: S, effort: E, get can() { return can; }, get on() { return !!walk?.above.on; }, get walk() { return walk; }, group: undefined,
    /** Before each picture of the map, as the last of the modules of the scene. */
    update(ctx) { if (can && !failed) try { this.tick(ctx); } catch (e) { broken(e); } },
    tick(ctx) {
      const t = performance.now(), M = ctx.camera.projectionMatrix;
      if (walking()) { if (!foot) { foot = true; hide(false); S.walk(t); veil.drop(); ribbons?.show(false); act.load(); /* it is there already: known from now on, so that leaving the street leads up into this here */ } return; }
      if (foot || (walk?.above.on && !S.drawn) /* come and gone between two pictures */) { foot = false; wasT = 0; if (walk?.above.on) { S.land(t); hide(true); E.reset(); } }
      const c = map.getCenter(), [x, y] = toLocal(c.lng, c.lat), e = ctx.eye, moving = map.isMoving(), dist = Math.hypot(e.x - x, e.y - y, e.z - height()), gap = wasT ? t - wasT : 0; wasT = t; let tired = false, slow = false;
      if (gap) { if (S.at === 'near' && wasOn && !walk.above.flying) { if (E.took(gap, moving) === 2 && !force) { tired = true; KEEP.set(quality); } } else if (S.at === 'far') E.map(gap, moving); else if (S.at === 'load' && !force) slow = E.behind(gap, moving) === 2; }
      if (S.drawn && beat % 90 === 0 && walk.view.warm.broken(sc.renderer).length && !force) tired = true;
      const ready = S.at === 'load' && !!walk && beat > 6 && walk.above.ready(sc.renderer), flying = !!walk?.above.flying;
      const todo = S.tick({ t, dist: flying ? 0 : dist, moving: moving && !flying, may: may(), ready, slow, drawn: S.at === 'try' && walk.above.settled, tired, gone: S.drawn && walk.above.on && !flying && !walk.above.whole(M) }); beat++; let last = false;
      for (const q of todo) { if (q === 'load') beat = 0; if (q === 'end') last = true; act[q](); }
      if (S.at === 'load' && walk && beat % ((moving ? 6 : 2) * E.rare) === 1 && !todo.includes('drop')) walk.above.step(M, t, live.now()); // behind the map, in every second of its pictures, and more rarely where that slows the map down
      if ((S.drawn && walk.above.on) || last) { walk.above.step(M, t, live.now()); if (!last) ground.step(M, t, moving || walk.above.flying, walk.above.at, walk.me, walk.streets.reach - 60, ctx.env, walk.view.weather); { const P = walk.view.weather?.pack; ribbons.update(walk.me.x, walk.me.y, dist, P ? Math.max(P.sun || 0, P.shade || 0) : 0); } if (!last) put(draw); }
      else if (S.at === 'out' && !last) put((r, scene, camera) => { far(scene); const s = S.share(performance.now()); if (s < 1) veil.draw(r, M, s, { x, y, z: height() }, 300, false); else veil.drop(); });
      else if (!todo.includes('begin') && !last) { free(); if (veil.held && S.at !== 'try') veil.drop(); }
      wasOn = S.at === 'near'; ribbons?.show(!!walk?.above.on);
    },
  };
}
