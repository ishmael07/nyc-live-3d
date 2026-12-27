// Street furniture near the player: lamps, traffic lights with walk signs, hydrants, litter baskets, street names, kiosks, racks, meters, steam, and what the rules of things/rules.js add to them: rubbish, bins, litter, cones, tables.
// Shapes and pictures come from things/ (one picture for all, three draw calls); what has no model there keeps its old shape (things/old.js).
import * as THREE from 'three';
import { Kit, Herd, Flock, kitMaterial, GLOW } from './kit.js';
import { createSnowfield } from './snowfield.js';
import { createCaps } from './things/caps.js';
import { createTubs } from './things/tubs.js';
import { year } from '../year.js';
import { ADS, KINDS, adMaterial } from './newsbox.js';
import { light, ped, phase } from './signals.js';
import { drawFirBoard, feastNow, firBoard } from './season.js';
import { shade } from './shade.js';
import { openAt } from './ground/holes.js';
import { rockPosts } from './parks-set.js';
import { BALLF, BALLV, ballUniforms, litSteam, withRoom } from './gfx/steam.js';
import { GLSL_WIND, WIND } from './gfx/wind.js';
import { lightBox } from './lamps.js';
import { createThings } from './things/index.js';
import { SEASON } from './ground/season.js';
import { TRADES } from './people/trade.js';
import { dressing, floorOf, learn, room, rubbing } from './things/rules.js';

const noise = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif', Z = 0.15;
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Every list of this file: [its model, how much one copy differs from the next: turn (radians), lean (radians), size, tone, wear]. */
export const LISTS = {
  walkbox: ['walkbox', { turn: 0.1, lean: 0.02 }], stops: ['stop', { turn: 0.12, lean: 0.05 }], post: ['post', { turn: 6, lean: 0.04 }], steam: ['steam', { turn: 6, lean: 0.03 }], lamps: ['lamp', { turn: 0.06, lean: 0.012, tone: 0.2 }], crooks: ['crook', { turn: 0.04, lean: 0.01 }], head: ['head', { turn: 0.05, lean: 0.02, tone: 0.2 }],
  news: ['news0', { turn: 0, lean: 0.02 }], signal0: ['signal0', { turn: 0.05, lean: 0.012, tone: 0.2 }], signal1: ['signal1', { turn: 0.03, lean: 0.006, tone: 0.2 }], hydrants: ['hydrant', { turn: 0.5, lean: 0.05, tone: 0.3 }], mail: ['mail', { turn: 0.12, lean: 0.02 }], meters: ['meter', { turn: 0.1, lean: 0.03 }], racks: ['hoop', { turn: 0.12, lean: 0.05, of: ['hoop', 'hoop', 'hoop', 'hoopu'] }], kiosks: ['link', { turn: 0, lean: 0, wear: 0.3 }],
  bins: ['basket', { turn: 6.28, lean: 0.07, shift: 0.1, tone: 0.3 }], better: ['better', { turn: 6.28, lean: 0.05, shift: 0.08 }], belly: ['belly', { turn: 0.12, lean: 0.015 }], stands: ['newsstand', { turn: 0, lean: 0 }], shelters: ['shelter', { turn: 0, lean: 0, wear: 0.35 }], benches: ['bench', { turn: 0.05, lean: 0.008 }], benchlow: ['benchlow', { turn: 0.05, lean: 0.008 }], parkbench: ['parkbench', { turn: 0.03, lean: 0.01, tone: 0.3 }], parklamps: ['parklamp', { turn: 6, lean: 0.02 }],
  rails: ['railing', { turn: 0, lean: 0 }], alarms: ['alarm', { turn: 0.1, lean: 0.03, tone: 0.3 }], alarmold: ['alarmold', { turn: 0.1, lean: 0.04, tone: 0.3 }], carts: ['halal', { turn: 0.06, lean: 0.004 }], stalls: ['hotdog', { turn: 0.12, lean: 0.006 }], pipes: ['standpipe', { turn: 0.05, lean: 0.01, tone: 0.3 }],
  bags: ['bag0', { turn: 0.4, lean: 0.06, size: 0.12, tone: 0.3 }], day: ['board0', { turn: 0.1, lean: 0.01, tone: 0.14 }], stay: ['cone', { turn: 0.06, lean: 0.03, tone: 0.24 }], feast0: ['wreath', { turn: 0.05, lean: 0.01 }], feast1: ['star', { turn: 0.05, lean: 0.01 }], firs: ['firstand', { turn: 0.03, lean: 0 }],
};
const short = (s) => s.replace(/^(East|West|North|South) /, (m) => `${m[0]} `).replace(/(\d+)(st|nd|rd|th)\b/, '$1').replace(/ Street$/, ' St').replace(/ Avenue$/, ' Av').replace(/ Place$/, ' Pl').replace(/ Road$/, ' Rd').replace(/ Boulevard$/, ' Blvd').replace(/ Square$/, ' Sq').replace(/ Parkway$/, ' Pkwy').replace(/ Drive$/, ' Dr').replace(/ Lane$/, ' La').replace(/^Avenue of the Americas$/, '6 Av').replace(/^(First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth) Av/, (m, a) => `${{ First: 1, Second: 2, Third: 3, Fourth: 4, Fifth: 5, Sixth: 6, Seventh: 7, Eighth: 8, Ninth: 9, Tenth: 10, Eleventh: 11, Twelfth: 12 }[a]} Av`);
export { short as shortStreet };
/** Long things have an obstacle at each end: how far those lie from the foot, across the heading. */
const ENDS = { parkbench: [-0.8, 0.8], halal: [-0.8, 0.8], fence: [-0.75, 0.75], firstand: [-2.8, -1.4, 1.4, 2.8] }, FLAT = /^(litter|leaves|plate|banner|guard|sprinkler|railing)/; // FLAT: nothing of them is in the way, nor of what hangs higher than a metre
const feet = (name, x, y, h) => [[x, y], ...(ENDS[name] || []).map((o) => [x - Math.sin(h) * o, y + Math.cos(h) * o])];
/** The round obstacles of what was taken. One goes when it lies at the foot of a thing that was taken by take(), and stays while it also belongs to something that still stands: the tree over the leaves, the pole the bicycle leans on, the other
 *  bags of a heap (they share one). It is worked out anew from what is taken now, whenever something is taken, given back or laid anew. An obstacle that is out of the way lies at x = 1e7 (as in play/wheels.js); one that its own list has given up
 *  has no radius either and never comes back. A pushed row makes people/ground.js sort the block again. */
export function makeWay(streets, T, room = 0.35, own = 0.12) {
  const mine = new Set(), away = new WeakMap(), dist = (F, x, y) => { let d = 1e9; for (const f of F) d = Math.min(d, Math.hypot(f[0] - x, f[1] - y)); return d; }; // away: block -> Map(number of an obstacle -> its x)
  const near = (r) => (r < 0.6 ? Math.max(r, room) : room); // the bags of a heap lie anywhere on its obstacles; a big one (a stand, a rock) is only that of what stands in its middle
  const fixed = (c, x, y) => { const at = (A, n) => { if (A) for (let i = 0; i < A.length; i += n) if (Math.abs(A[i] - x) < 0.02 && Math.abs(A[i + 1] - y) < 0.02) return true; return false; }; return at(c.wood, 4) || at(c.trees, 3) || !!c.poles?.some((p) => Math.abs(p.x - x) < 0.02 && Math.abs(p.y - y) < 0.02); };
  /** Does the obstacle i of block c, which belongs at (x, y), go with what was taken? */
  function goes(c, i, x, y, gone) {
    if (fixed(c, x, y)) return false; for (const [name, k] of T.standing(null, x, y, 4)) { if (k.z > 1 || FLAT.test(k.kind?.name || name)) continue; const F = feet(k.kind?.name || name, k.x, k.y, k.h), d = dist(F, x, y); if (d < own) return false; if (d > near(c.posts[i + 2])) continue;
      let has = false; for (let j = 0; j < c.posts.length && !has; j += 3) has = j !== i && c.posts[j + 2] > 0 && dist(F, gone?.get(j) ?? c.posts[j], c.posts[j + 1]) < own; if (!has) return false; } return true; // it has none of its own: this one is shared
  }
  /** Puts the obstacles of a block right; only those near t, if it is given. */
  function clear(c, t = null) {
    const P = c.posts; let gone = away.get(c), back = false; if (!mine.size && !gone?.size) return; const G = [...mine].filter((q) => !(q.z > 1) && !FLAT.test(q.name)).map((q) => q.feet);
    for (let i = 0; i < P.length; i += 3) {
      if (c.free?.has(i) || (t && Math.abs(P[i + 1] - t.y) > 4)) continue; /* free: where a loose thing lies now (phys/index.js) */ if (!(P[i + 2] > 0)) { gone?.delete(i); continue; } const was = gone?.get(i); if (P[i] > 1e6 && was === undefined) continue; const x = P[i] > 1e6 ? was : P[i], y = P[i + 1]; if (t && Math.abs(x - t.x) > 4) continue;
      if (G.some((F) => dist(F, x, y) < near(P[i + 2])) && goes(c, i, x, y, gone)) { if (!gone) away.set(c, (gone = new Map())); gone.set(i, x); P[i] = 1e7; } else if (was !== undefined) { gone.delete(i); if (P[i] > 1e6) { P[i] = x; back = true; } }
    }
    if (back) P.push(1e7, 0, 0);
  }
  const all = (t) => { for (const c of streets.chunks.values()) if (c.posts) clear(c, t); };
  const take = (x, y, kind = null, r = 0.6) => {
    const t = T.take(x, y, kind, r); if (!t) return null; t.feet = feet(t.name, t.x, t.y, Math.atan2(t.matrix[1], t.matrix[0])); mine.add(t); all(t);
    const back = t.giveBack; t.giveBack = () => { if (!back()) return false; mine.delete(t); all(t); return true; }; return t;
  };
  return { clear, take, giveBack: () => T.giveBack() };
}

export function createProps({ streets, lamps, quality, renderer = null, own = null, houses = null, load = null }) { // own(x, y): the new houses stand here and bring their own shop light; houses(): city/index.js, once it is there; load: another source of the models (test pages)
  const shops = new Map(); let shopT = 0;
  function shopLight() { for (const [k, q] of shops) { const L = own ? q.all.filter((l) => !own(l[0] - l[6] * 1.5, l[1] - l[7] * 1.5)) : q.all; if (L.length === q.n) continue; q.n = L.length; if (q.n) lamps.add(`${k}s`, L); else lamps.drop(`${k}s`); } }
  const low = quality === 'low', group = new THREE.Group(), mat = kitMaterial(), herds = {}, T = createThings({ quality, group, renderer, load }), snow = createSnowfield({ streets, low, group, inside: own, houses }), caps = createCaps({ things: T, group, low, uNoi: streets.G?.uNoi }), tubs = createTubs({ things: T, group, low }), S1 = new Map();
  for (const [k, [model, o]] of Object.entries(LISTS)) herds[k] = T.sort(model, o); let lamp = T.live(), ver = -1;
  herds.newsface = { rows: new Map(), drop(k) { this.rows.delete(k); }, flush: () => false }; // which paper is in which box: play/goods/stands.js takes them out there
  T.ready.then(async () => {
    const miss = Object.entries(LISTS).filter(([, [m]]) => !T.kindOf(m)).map(([k]) => k); ver = -1; if (!miss.length) return; const { oldShape, oldRow, oldLights } = await import('./things/old.js'); if (!T.kindOf('lens')) lamp = oldLights(group);
    if (miss.includes('firs')) { herds.firboard = new Herd(firBoard(), shade(new THREE.MeshStandardMaterial({ map: canvas(512, 208, drawFirBoard), roughness: 0.85 }), { wet: 0.4 }), group, { cast: false, max: 8 }); for (const [key, R] of herds.firs.rows) herds.firboard.add(key, R); }
    for (const k of miss) { const q = oldShape(k, low), h = herds[k]; if (!q) continue; const f = (herds[k] = new Flock(q.geos, mat, group, q)); for (const [key, R] of h.rows) f.add(key, R.map((r) => oldRow(k, r))); } ver = -1;
  });
  let day = feastNow();
  let lights = [], walkers = [], stamp = -1; // the lamps of the signals and the walk signs that are lit now

  // posters in the kiosks and the bus shelters: one lit pane each, x looks out of it
  const pane = new Kit(); pane.quad([0, -0.5, 0], [0, 0.5, 0], [0, 0.5, 1], [0, -0.5, 1], [0.02, 0.01, 0.98, 0.99]); herds.ads = new Flock([pane.done()], adMaterial(low), group, { far: low ? [60] : [150], cast: [false] });
  const panes = (P, kiosk) => { const o = []; for (let i = 0; i < P.length; i += 4) { const x = P[i], y = P[i + 1], h = P[i + 2] + (kiosk ? Math.PI / 2 : 0), c = Math.cos(h), s = Math.sin(h), n = Math.floor(noise(x, y) * ADS); for (const f of [0, 1]) { const [u, v, a, w, z, t] = kiosk ? [f ? -0.148 : 0.148, 0, f * Math.PI, 0.69, 1.23, 1.5] : [0.02, f ? -1.9985 : -2.1315, (f - 0.5) * Math.PI, 1.04, 0.285, 2.02]; o.push([x + c * u - s * v, y + s * u + c * v, Z + z, h + a, w, (n + f * 7) % ADS, 0, 0, t]); } } return o; };
  // covers in the road, three kinds beside each other on one sheet: the sewer's waffle, the electric one with a ring of holes, a plate with two doors. 1.3 m each, with the newer asphalt or concrete around the frame
  // steam: balls of cloud that come out of the chimneys in the road, slow down, grow, go along with the wind and thin out. All of it is worked out on the card from the clock: nothing is written but where the nearest chimneys are.
  // The air a ball began in goes along with it (gfx/wind.js), so the gust at the place where it is now is the same all its life, and a plume bends as a whole wave. Every fifth ball creeps out at the foot of the chimney.
  const PUFF = low ? 10 : 26, PLUMES = low ? 5 : 12, plume = Array.from({ length: PLUMES }, () => new THREE.Vector4()), puffG = new THREE.InstancedBufferGeometry(); puffG.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); puffG.setIndex([0, 1, 2, 0, 2, 3]); puffG.instanceCount = 0;
  const puffM = litSteam(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: low ? {} : { ROOM: 1 }, uniforms: { ...ballUniforms(), ...WIND, uT: { value: 0 }, uCold: { value: 0.5 }, uC: { value: new THREE.Color() }, uPl: { value: plume } }, vertexShader: `uniform float uT, uCold; uniform vec4 uPl[${PLUMES}]; ${BALLV} ${GLSL_WIND}
    void main(){ vec4 P=uPl[gl_InstanceID/${PUFF}]; int q=gl_InstanceID%${PUFF}; float s0=fract(P.x*.371+P.y*.713), h=fract(float(q)*.618034+s0), c=uT/6.5+(float(q)+.5)/${PUFF}.+s0, k=fract(c), n=floor(c)*7.+float(q)*3.1, low=step(float(q%5),.5); // k: how old it is, 0 to 1; h: whose turn it is to stay away when too much of the picture is steam (P.w)
      vec2 V=uWindV.xy*uWindV.z; float blow=uWindV.z; V/=1.+.22*blow; vec2 way=V*6.5*(.20*k+.46*k*k); way*=1.+uWindV.w*(gustAt(P.xy+way)-1.)*.8; float up=mix(4.4+3.0*uCold,1.5,low)/(1.+.10*blow)*(1.-pow(1.-k,1.8)), size=mix(.30+(1.25+.55*uCold)*pow(k,.75),.34+1.1*k,low);
      float a=n*2.4+(fract(n*.37)-.5)*uT*.35; vec2 f=vec2(cos(n*1.7+uT*.45),sin(n*2.3+uT*.38)); vec3 p=vec3(P.xy+way*mix(1.,.55,low)+f*(.10+.55*k)*k+low*vec2(cos(n),sin(n))*(.32+.5*k),mix(P.z,.12,low)+up+.12*sin(n+uT*.8)*k);
      float on=smoothstep(h-.12,h,P.w*1.12-.12+.12*step(.999,P.w)); vec4 v=viewMatrix*vec4(p,1.); size*=step(.01,on); gTurn=vec2(cos(a),sin(a)); v.xy+=mat2(gTurn.x,gTurn.y,-gTurn.y,gTurn.x)*position.xy*size; vU=ballAt(position.xy,n);
      vF=vec4(on*smoothstep(0.,.07,k)*pow(1.-k,1.25)*mix(.50,.86,uCold)*mix(1.,.34,low)*smoothstep(.8,3.4,-v.z),.05+.42*k,-v.z,${low ? 'ballW(p,v).z' : '.10+size*.6'}); /*hill:stand P.xy*/gl_Position=projectionMatrix*v; }`,
  fragmentShader: `uniform vec3 uC; ${BALLF} void main(){ vec2 b=ballOf(); gl_FragColor=vec4(uC,b.y); gl_FragColor.rgb*=b.x; }` })); const puffs = withRoom(new THREE.Mesh(puffG, puffM)); puffs.frustumCulled = false; puffs.renderOrder = 20; group.add(puffs); const stacks = new Map();

  const LAMP = [4.1, 3.85, 3.3], rows = (a, st, f) => { const o = []; for (let i = 0; i < a.length; i += st) { const r = f ? f(a, i) : [a[i], a[i + 1], Z, a[i + 2], 1]; if (r) o.push(r); } return o; }, posts = new Map();
  streets.on.add.push((c) => {
    const k = `${c.i},${c.j}`, P = c.props; if (c.rails) herds.rails.add(k, rows(c.rails, 4)); for (const n of ['hydrants', 'mail', 'meters', 'racks', 'stops', 'stands', 'shelters']) herds[n].add(k, rows(P[n], 4));
    const kindOf = (n, test) => rows(P[n], 4, (a, i) => (test(a[i + 3]) ? [a[i], a[i + 1], Z, a[i + 2], 1] : null)); herds.better.add(k, kindOf('bins', (e) => e === 1)); herds.belly.add(k, kindOf('bins', (e) => e === 2)); herds.bins.add(k, kindOf('bins', (e) => e !== 1 && e !== 2)); herds.benches.add(k, kindOf('benches', (e) => e !== 1 && e !== 2)); herds.parkbench.add(k, kindOf('benches', (e) => e === 2)); herds.parklamps.add(k, kindOf('lamps', (e) => e === 2)); herds.benchlow.add(k, kindOf('benches', (e) => e === 1)); herds.alarms.add(k, kindOf('alarms', (e) => e !== 1)); herds.alarmold.add(k, kindOf('alarms', (e) => e === 1)); vendors(k, c);
    // brown name plates mark a historic district: bishop's crooks there, cobra heads elsewhere
    const old = c.poles.some((p) => p.plates.some((q) => /^[^|]*HD\|/.test(q.t))); herds[old ? 'crooks' : 'lamps'].add(k, kindOf('lamps', (e) => e !== 2)); herds.kiosks.add(k, rows(P.kiosks, 4, (a, i) => [a[i], a[i + 1], Z, a[i + 2] + Math.PI / 2, 1])); herds.ads.add(k, [...panes(P.kiosks, true), ...panes(P.shelters, false)]); papers(k, c); herds.steam.add(k, rows(P.steam, 4, (a, i) => [a[i], a[i + 1], 0, a[i + 2], 1])); if (P.steam.length) stacks.set(k, P.steam);
    const S = P.signals; if (S.length) { const heads = [], own = []; for (const t of [0, 1]) herds[`signal${t}`].add(k, rows(S, 6, (a, i) => ((a[i + 5] === 1 ? 1 : 0) === t ? [a[i], a[i + 1], Z, a[i + 2], 1] : null)));
      for (let i = 0; i < S.length; i += 6) { const [x, y, th, g, id, type] = S.subarray(i, i + 6), c2 = Math.cos(th), s2 = Math.sin(th), put = (fx, fy, z) => { heads.push([x + c2 * fx - s2 * fy, y + s2 * fx + c2 * fy, Z + z, th, 1]); own.push(heads.at(-1)); }; const n0 = own.length; put(0.22, 0, 3.35); if (type === 1) { put(0.12, -5.25, 5.36); put(0.12, -2.9, 5.32); } posts.set(`${k}|${i}`, { x, y, th, g, id, tile: c.tile, heads: own.slice(n0) }); } herds.head.add(k, heads); }
    // walk signs stand at both ends of a signalled crossing and look at each other; where the kerb bends round the corner they step back onto the sidewalk
    const gk = [0, 0], onWalk = (x, y) => { const d = streets.kerb(x, y, gk), l = Math.hypot(gk[0], gk[1]); return d < 0.45 && d > -4 && l > 0.3 ? { x: x + (gk[0] / l) * (0.5 - d), y: y + (gk[1] / l) * (0.5 - d) } : { x, y }; };
    const W2 = []; for (let i = 0; i < c.cross.length; i += 6) { const [ax, ay, bx, by, id, g] = c.cross.subarray(i, i + 6); if (id < 0) continue; const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l; for (const [x, y, s] of [[ax, ay, 1], [bx, by, -1]]) W2.push({ ...onWalk(x - ux * s * 0.35 - uy * 1.75, y - uy * s * 0.35 + ux * 1.75), th: Math.atan2(uy * s, ux * s), g, id, tile: c.tile, count: l > 8.5 }); }
    if (W2.length) { herds.walkbox.add(k, W2.map((w) => [w.x, w.y, Z + 2.55, w.th, 1])); herds.post.add(`${k}w`, W2.map((w) => [w.x - Math.cos(w.th) * 0.12, w.y - Math.sin(w.th) * 0.12, Z - 0.75, 0, 1])); c.walkSigns = W2; }
    { const B = c.body.geometry, A = B.attributes, R = rockPosts(A.position.array, A.kind.array, B.index.array); for (let i = 0; i < R.length; i += 3) c.posts.push(R[i] + c.ox, R[i + 1] + c.oy, R[i + 2]); }
    for (let i = 0; i < P.benches.length; i += 4) if (P.benches[i + 3] === 2) for (const o of [-0.8, 0.8]) c.tops[c.posts.length / 3] = 1.05, c.posts.push(P.benches[i] - Math.sin(P.benches[i + 2]) * o, P.benches[i + 1] + Math.cos(P.benches[i + 2]) * o, 0.42); // the ends of the long park benches
    jobs.set(k, dressUp(k, c)); clear(c);
    // light on the ground
    const L = rows(P.lamps, 4, (a, i) => (a[i + 3] === 2 ? [a[i], a[i + 1], 13, 3.3, 2.5, 1.4, 0, 0, 0, 3.2, 0, 0] : old ? [a[i] + Math.cos(a[i + 2]) * 1.25, a[i + 1] + Math.sin(a[i + 2]) * 1.25, 17, 4.4, 3.4, 2.05, 0, 0, 0, 5.33, 0, 0] : [a[i] + Math.cos(a[i + 2]) * 2.2, a[i + 1] + Math.sin(a[i + 2]) * 2.2, 20, LAMP[0], LAMP[1], LAMP[2], 0, 0, 0, 8.9, -Math.sin(a[i + 2]), Math.cos(a[i + 2])])); for (let i = 0; i < P.kiosks.length; i += 4) L.push(...lightBox(P.kiosks[i], P.kiosks[i + 1], P.kiosks[i + 2] + Math.PI / 2)); for (let i = 0; i < P.shelters.length; i += 4) L.push(...lightBox(P.shelters[i] + Math.sin(P.shelters[i + 2]) * 2.07, P.shelters[i + 1] - Math.cos(P.shelters[i + 2]) * 2.07, P.shelters[i + 2] + Math.PI / 2, { half: 0.52, z0: 0.44, z1: 2.45, off: 0.08, k: 0.8 }));
    const F = c.fronts, G = []; for (let i = 0; i < F.length; i += 11) { if (!F[i + 6]) continue; const ax = F[i], ay = F[i + 1], bx = F[i + 2], by = F[i + 3], l = Math.hypot(bx - ax, by - ay), nx = (by - ay) / l, ny = -(bx - ax) / l, n = Math.max(1, Math.round(l / 7)); for (let q = 0; q < n; q++) { const f = (q + 0.5) / n, tone = Math.abs(Math.sin(ax * 3.1 + q * 7.7)); G.push([ax + (bx - ax) * f + nx * 0.3, ay + (by - ay) * f + ny * 0.3, 9, 2.6 + tone, 2.2 + tone * 0.6, 1.4 + (1 - tone) * 1.2, nx, ny]); } }
    lamps.add(k, L); if (G.length) { shops.set(k, { all: G, n: 0 }); shopT = 0; }
  });
  streets.on.drop.push((c) => { const k = `${c.i},${c.j}`; for (const h of Object.values(herds)) { h.drop(k); h.drop(`${k}w`); } S1.delete(k); jobs.delete(k); for (const q of [...posts.keys()]) if (q.startsWith(`${k}|`)) posts.delete(q); stacks.delete(k); lamps.drop(k); lamps.drop(`${k}f`); if (shops.delete(k)) lamps.drop(`${k}s`); });

  // food carts at busy corners, and the fire department's connections on taller buildings: there is no list of these, so they follow the usual spots
  /** One to three newspaper boxes side by side, never quite straight. */
  function papers(k, c) {
    const P = c.props.boxes, F = []; for (let i = 0; i < P.length; i += 4) { const [x, y, th, e] = P.subarray(i, i + 4), n = e < 0.5 ? 1 : e < 0.82 ? 2 : 3, co = Math.cos(th), si = Math.sin(th), first = Math.floor(noise(x, y) * KINDS);
      for (let q = 0; q < n; q++) { const o = (q - (n - 1) / 2) * 0.55 + (noise(x + q, y) - 0.5) * 0.06, d = (noise(y, x + q) - 0.5) * 0.06, h = th + Math.PI + (noise(x + q * 3, y * 1.3) - 0.5) * 0.16, kind = (first + q * (1 + (first & 1))) % KINDS, px = x + co * d - si * o, py = y + si * d + co * o; F.push([px, py, Z, h, 1, 1, 1, 1, 1, { kind: `news${kind}`, paper: kind }]); if (n > 1) { c.tops[c.posts.length / 3] = 1.2; c.posts.push(px, py, 0.27); } } }
    herds.news.add(k, F); herds.newsface.rows.set(k, F.map((r) => [r[0], r[1], r[2], r[3], 1, r[9].paper]));
  }
  const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23', weekday: 'short' }), DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], when = (ms) => { let hour = 12, day2 = 1; for (const q of NY.formatToParts(ms)) if (q.type === 'hour') hour = +q.value; else if (q.type === 'weekday') day2 = DAYS.indexOf(q.value); return { hour, day: day2 }; };
  let clock = when(Date.now()), clockT = 0, fixed = null; const BITE = low ? 0.7 : 1.1; // milliseconds a frame may give to the rules
  /** Rows into a list and their round obstacles into the block; what the same list put there before goes first. */
  function put(c, list, k, rows, P = []) { const q = c.mine || (c.mine = {}), was = q[list]; if (was) for (let i = was[0]; i < was[1]; i++) { c.posts[i * 3] = 1e7; c.posts[i * 3 + 2] = 0; } const from = c.posts.length / 3; for (const [x, y, r, top] of P) { c.tops[c.posts.length / 3] = top; c.posts.push(x, y, r); } q[list] = [from, c.posts.length / 3]; herds[list].add(k, rows); clear(c); }
  const lifted = makeWay(streets, T), { clear } = lifted;
  const open = (r) => { const [a, b] = r[9].open || [8, 20], h = clock.hour; return a < b ? h >= a && h < b : h >= a || h < b; };
  /** What the rules add to a block: what always stands there, what stands there in the day, what was put out for the lorry. */
  const jobs = new Map(); // block -> the work that is left there, done in small bites: a block costs more than one frame has
  const taken = (x, y, m, yard) => (houses?.()?.near(x, y) || []).some((b) => { if (yard && b.l > 2.7 && b.w > 1) return false; const s = Math.sin(b.h), q = Math.cos(b.h), dx = x - b.x, dy = y - b.y; return Math.abs(dx * q + dy * s) < b.l / 2 + m && Math.abs(dy * q - dx * s) < b.w / 2 + m; });
  /** Four times a second one block near the player asks the houses, which come later than the street: which of its fronts are shops, and what stands before them. When they know more than before, the rules go over the block again. */
  let askT = 0, turn = 0; function ask(x, y) {
    const H = houses?.(); if (!H) return; const L = []; for (const [k, q] of S1) if (!jobs.has(k) && Math.hypot(q.c.ox + 58 - x, q.c.oy + 58 - y) < 170) L.push(k); if (!L.length) return; const k = L[turn++ % L.length], { c } = S1.get(k), F = c.fronts, shops = H.shops(c.ox + 58, c.oy + 58, 90); let n = shops.length; for (let i = 0; i < F.length; i += 44) n += H.near(F[i], F[i + 1]).length;
    if (n <= (c.told || 0)) return; c.told = n; learn(c, shops); jobs.set(k, dressUp(k, c));
  }
  function* dressUp(k, c) { const F = floorOf(c); for (const f of streets.flights || []) if (Math.abs(f.x - c.ox - 58) < 74 && Math.abs(f.y - c.oy - 58) < 74) for (let u = -f.L / 2 - 1.1; u < f.L / 2 + 0.3; u += 0.7) F.add(f.x + u * f.c, f.y + u * f.s, f.W / 2 + 0.15); /* the stairs down to the subway and the way in */ yield; const D = yield* dressing(c, streets, F, { low, banners: !herds.feast0.rows.has(k) && !herds.feast1.rows.has(k), taken }); for (const t of c.stalls || []) D.day.push(t); S1.set(k, { c, day: D.day, F: F.list }); put(c, 'stay', k, D.rows, D.posts); yield; yield* hourly(k); }
  function* hourly(k) { const q = S1.get(k); if (!q) return; const { c } = q, day2 = q.day.filter(open); c.trade = day2.filter((r) => TRADES[r[9].kind]); /* people/trade.js: who sells there */ const B = yield* rubbing(c, streets, room(q.F.slice()), clock); yield; put(c, 'day', k, day2, day2.filter((r) => r[9].room).map((r) => [r[0], r[1], r[9].room, r[9].top || 1])); put(c, 'bags', k, B.rows, B.posts); }
  const STALLS = [null, null, null, ['hotdog', [9, 21], 0.6], ['hotdog', [9, 21], 0.6], ['coffee', [5, 15], 0.8], ['coffee', [5, 15], 0.8], ['nuts', [11, 21], 0.6], ['fruit', [8, 20], 0.9], ['fruit', [8, 20], 0.9]]; // null: the big cart, which play/goods.js sells from; [model, hours, room it takes]
  function vendors(k, c, late = false) { // late: the block stands already, only the fir trees come
    if (!late) c.stalls = []; const F = c.fronts, pipes = [], carts = [], g = [0, 0], R = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < F.length; i += 11) { const ax = F[i], ay = F[i + 1], bx = F[i + 2], by = F[i + 3], l = Math.hypot(bx - ax, by - ay); if (F[i + 4] < 19 || l < 9 || R(ax, ay) > 0.55) continue; const f = R(ay, ax) < 0.5 ? 0.9 / l : 1 - 0.9 / l, nx = (by - ay) / l, ny = -(bx - ax) / l; pipes.push([ax + (bx - ax) * f + nx * 0.16, ay + (by - ay) * f + ny * 0.16, Z, Math.atan2(ny, nx), 1]); }
    const busy = []; for (const [n, st] of [['kiosks', 4], ['boxes', 4], ['bins', 4], ['mail', 4], ['hydrants', 4], ['racks', 4], ['stops', 4], ['stands', 4], ['shelters', 4], ['benches', 4], ['alarms', 4], ['trees', 0]]) { const A = st ? c.props[n] : null; if (A) for (let i = 0; i < A.length; i += st) busy.push(A[i], A[i + 1]); }
    const firs = [], n0 = c.posts.length;
    let shops = 0; for (let i = 6; i < F.length; i += 11) if (F[i] > 0) shops++; const crowd = 0.26 + 0.4 * Math.min(1, (shops * 13) / Math.max(44, F.length)); // the more shops, the more corners with a cart
    const S = c.props.signals; if (F.length / 11 > 3) for (let i = 0; i < S.length; i += 6) { const luck = R(S[i], S[i + 1]), wood = day.firs && luck > 0.86; if ((late || luck > crowd) && !wood) continue; const th = S[i + 2]; for (const s of wood ? [17, -17, 21, -21, 26, -26, 31, -31] : [9, -9, 12, -12, 15, -15, 19, -19, 24, -24]) { const x = S[i] + Math.cos(th) * s, y = S[i + 1] + Math.sin(th) * s, d = streets.kerb(x, y, g), l = Math.hypot(g[0], g[1]) || 1, px = x + (g[0] / l) * (1.25 - d), py = y + (g[1] / l) * (1.25 - d); if (Math.abs(d) > 2.5 || streets.kerb(px + (g[0] / l) * 3, py + (g[1] / l) * 3) < 3.4 || streets.blocked(px + (g[0] / l) * 3, py + (g[1] / l) * 3) || openAt(streets, px, py, wood ? 4.4 : 2.2) /* not in the stairs down to the subway, nor before them */) continue; if (c.posts.some((v, q) => q % 3 === 0 && Math.hypot(v - px, c.posts[q + 1] - py) < 2) || busy.some((v, q) => q % 2 === 0 && Math.hypot(v - px, busy[q + 1] - py) < (wood ? 4.1 : 2.6))) continue; if (wood) { const tx = -g[1] / l, ty = g[0] / l; if ([-3, 3].some((o) => { const a = px + tx * o, b = py + ty * o, e = streets.kerb(a, b); return e < 0.7 || e > 2.2 || streets.blocked(a + (g[0] / l) * 2.4, b + (g[1] / l) * 2.4); }) || c.posts.some((v, q) => q % 3 === 0 && Math.hypot(v - px, c.posts[q + 1] - py) < 3.8)) continue; firs.push([px, py, Z, Math.atan2(-g[1], -g[0]), 1]); for (let o = -2.8; o < 3; o += 1.4) { c.tops[c.posts.length / 3] = 2.3; c.posts.push(px + tx * o, py + ty * o, 0.72); } break; } const kind = STALLS[Math.floor(R(S[i + 1], S[i]) * STALLS.length)], h = Math.atan2(-g[1], -g[0]); if (kind) { c.stalls.push([px, py, Z, h, 1, 1, 1, 1, 1, { kind: kind[0], open: kind[1], room: kind[2], top: 1.6 }]); break; } carts.push([px, py, Z, h, 1]); c.posts.push(px - (g[1] / l) * 0.8, py + (g[0] / l) * 0.8, 0.85, px + (g[1] / l) * 0.8, py - (g[0] / l) * 0.8, 0.85); break; } }
    c.firs = firs; c.firPosts = c.posts.length > n0 && firs.length ? c.posts.map((v, q) => q).filter((q) => q >= n0 && q % 3 === 0 && c.posts[q + 2] === 0.72) : []; if (day.firs) { herds.firs.add(k, firs); herds.firboard?.add(k, firs); if (firs.length) lamps.add(`${k}f`, firs.map(([x, y]) => [x, y, 7, 2.8, 2.1, 1.1, 0, 0])); }
    if (late) return; festoon(k, c); herds.pipes.add(k, pipes); herds.carts.add(k, carts); c.carts = carts;
  }
  /** Wreaths or stars on the lamp posts of a shopping street. */
  function festoon(k, c) {
    const F = c.fronts, R = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); }; if (day.lights) { let n = 0; for (let i = 0; i < F.length; i += 11) if (F[i + 6]) n++; if (n > 5 && R(Math.floor(c.i / 4), Math.floor(c.j / 4)) < 0.7) { const t = R(Math.floor(c.j / 4), Math.floor(c.i / 4)) < 0.6 ? 0 : 1; herds[`feast${t}`].add(k, rows(c.props.lamps, 4, (a, i) => (a[i + 3] === 2 ? null : [a[i], a[i + 1], Z, a[i + 2], 1, 1, 1, 1, 1, { glow: 4 }]))); } } // a string of small lamps is brighter for its size than any other lamp here
  }
  /** Another day was chosen: the feast comes to the streets or leaves them, with its obstacles and its light. */
  function feasting() {
    const was = day; day = feastNow(); for (const c of streets.chunks.values()) { if (!c.carts) continue; /* still on its way: it will be dressed for the new day at once */
      const k = `${c.i},${c.j}`; if (was.lights !== day.lights) { if (day.lights) festoon(k, c); else { herds.feast0.drop(k); herds.feast1.drop(k); } }
      if (was.firs !== day.firs) { if (day.firs) vendors(k, c, true); else { herds.firs.drop(k); herds.firboard?.drop(k); lamps.drop(`${k}f`); for (const q of c.firPosts || []) { c.posts[q] = 1e7; c.posts[q + 2] = 0; } c.firs = []; c.firPosts = []; } c.posts.push(1e7, 0, 0); }
      if (S1.has(k)) jobs.set(k, dressUp(k, c)); // banners make room for the wreaths, rubbish for the trees
    }
  }
  const node = (o) => streets.tiles.get(o.tile)?.nodes[o.id], ON = [[0.15, 5.5, 2.4], [6.5, 3.2, 0.25], [7.5, 0.35, 0.22]], HAND = [6.4, 2.5, 0.3], MAN = [4.6, 4.9, 5.3]; let puffT = 0, vents = [];
  const lens = (l, v) => { const [x, y, z, th] = l.h; return { kind: 'lens', x: x + Math.cos(th) * 0.096, y: y + Math.sin(th) * 0.096, z: z + 0.36 * (v - 1), h: th, r: ON[v][0], g: ON[v][1], b: ON[v][2] }; };
  /** Face of a walk sign: the walking man, or the hand, which flashes while the seconds run down beside it. p: 0 picture, 1 tens, 2 ones */
  function face(w, p, v, left, dark) {
    const q = w.w, c = Math.cos(q.th), s = Math.sin(q.th), wide = q.count, off = !wide ? 0 : p ? (p === 1 ? 0.042 : 0.128) : -0.092, n = p === 1 ? Math.floor(left / 10) : left % 10, C = p || v ? HAND : MAN;
    return { kind: p ? (wide && v === 1 && (p === 2 || n) ? `d${n}` : null) : v === 0 ? 'walk' : dark ? null : 'hand', x: q.x + c * 0.106 - s * off, y: q.y + s * 0.106 + c * off, z: Z + 2.55, h: q.th, k: p || wide ? 1 : 1.7, r: C[0], g: C[1], b: C[2] };
  }
  function relist() {
    lights = []; walkers = []; for (const p of posts.values()) { const n = node(p); if (n) for (const h of p.heads) lights.push({ h, g: p.g, n, s: 2 }); } for (const c of streets.chunks.values()) for (const w of c.walkSigns || []) { const n = node(w); if (n) walkers.push({ w, n, g: w.g, s: '' }); }
    lamp.set([...lights.map((l) => lens(l, 2)), ...walkers.flatMap((w) => [0, 1, 2].map((p) => face(w, p, 2, 0, false)))]);
  }
  /** Twice a second: what every signal shows now. */
  function shine(T2, s) {
    lights.forEach((l, i) => { const v = light(l.g, phase(l.n.x, l.n.y, T2)); if (v !== l.s) { l.s = v; lamp.at(i, lens(l, v)); } });
    walkers.forEach((w, i) => { const [v, left] = ped(w.g, phase(w.n.x, w.n.y, T2)), n = Math.ceil(left), q = v === 1 ? `1${n}${s & 1}` : `${v}`; if (q === w.s) return; w.s = q; for (let p = 0; p < 3; p++) lamp.at(lights.length + i * 3 + p, face(w, p, v, n, v === 1 && s & 1)); });
  }
  /** The chimneys nearest to the eye, and how much of the picture their balls may cover together: SCREENS pictures' worth at most, so that a plume right before the lens costs no more than one across the street. */
  const SCREENS = low ? 0.28 : 1, FARV = low ? 70 : 130;
  function steaming({ t, dt, player, eye = player, camera, weather }) {
    if ((puffT -= dt) < 0) { puffT = 0.5; vents = []; for (const a of stacks.values()) for (let i = 0; i < a.length; i += 4) { const d = Math.hypot(a[i] - eye.x, a[i + 1] - eye.y); if (d < FARV) vents.push([d, a[i], a[i + 1]]); } vents.sort((a, b) => a[0] - b[0]); vents.length = Math.min(PLUMES, vents.length); }
    puffs.visible = vents.length > 0; puffG.instanceCount = vents.length * PUFF; if (!puffs.visible) return; const U = puffM.uniforms; U.uT.value = t; U.uCold.value = Math.max(0, Math.min(1, (16 - (weather?.temp ?? 10)) / 18));
    const e = camera?.projectionMatrix.elements, k = e ? e[0] * e[5] * PUFF * 1.2 : 0; let left = SCREENS; for (const [i, [, x, y]] of vents.entries()) { const d = Math.max(2.6, Math.hypot(x - eye.x, y - eye.y, 1.5)), want = k / (d * d), w = Math.min(1, (left * 0.75) / want); left -= want * w; plume[i].set(x, y, 2.15, Math.min(w, Math.max(0, (FARV - vents[i][0]) / 20))); }
  }
  return {
    group, herds, things: T, /** The snow on the ground, and what lies under a foot or a wheel: snowfield.js. */ snow, /** Takes one thing off the street and out of the way; its use is explained at the top of things/index.js. */ take: lifted.take, giveBack: lifted.giveBack, get signals() { return posts.size; }, /** Blocks the rules are not done with. */ get left() { return jobs.size; },
    /** For looking at another hour than the real one: at(hour, day of the week); at() goes back. */
    at(hour, day2 = 1) { fixed = hour === undefined ? null : { hour, day: day2 }; clockT = 0; },
    update(ctx) {
      snow.update(ctx); caps.update(ctx.player.x, ctx.player.y, snow.on); tubs.update(ctx.player.x, ctx.player.y, year.state.beds); let moved = ver !== streets.version; for (const h of Object.values(herds)) if (h.flush(ctx.player.x, ctx.player.y, ctx.gaze)) moved = true; T.fallen(SEASON.uLieC.value[3]); T.update(ctx.player.x, ctx.player.y); if (moved) { ver = streets.version; relist(); stamp = -1; }
      if ((shopT -= ctx.dt) < 0) { shopT = 1; shopLight(); } const n = ctx.env.night; GLOW.value = ctx.env.glow; lamps.update(ctx.player.x, ctx.player.y, ctx.env.lamps > 0.004 ? ctx.env.lamps * 1.5 : 0);
      const s = Math.floor(ctx.now / 500); if (s !== stamp) { stamp = s; shine(ctx.now / 1000, s); }
      if ((clockT -= ctx.dt) < 0) { clockT = 20; const was = clock; clock = fixed || when(ctx.now); if (was.hour !== clock.hour || was.day !== clock.day) for (const k of S1.keys()) if (!jobs.has(k)) jobs.set(k, hourly(k)); }
      if (day !== feastNow()) feasting(); if ((askT -= ctx.dt) < 0) { askT = 0.25; ask(ctx.player.x, ctx.player.y); }
      if (jobs.size) { const t0 = performance.now(); do { const [k, g] = jobs.entries().next().value; if (g.next().done) jobs.delete(k); } while (jobs.size && performance.now() - t0 < BITE); }
      steaming(ctx);
    },
    dispose() { snow.dispose(); caps.dispose(); tubs.dispose(); T.dispose(); group.traverse((o) => { o.geometry?.dispose(); }); },
  };
}
