// The glow round every light one sees at night: lamp heads, traffic lights, headlights, tail lights, down the avenue as rows of dots, and the shine in the air before the great screens. One draw call of small quads, tested against depth.
// Where the lights are is read from what the other parts already hold. The same list feeds the streaks on wet ground (streaks.js).
import * as THREE from 'three';
import { W } from '../shade.js';
import { light, phase } from '../signals.js';
import { createStreaks, hold } from './streaks.js';
import { createBeams } from './beams.js';
import { lampsOf } from '../cars/kinds.js';
import { HEAD as COMING, headNow } from '../../live/tubes.js';
import { entranceLights, burning, driving, sodium } from '../lamps.js';

const LED = [1, 0.84, 0.62], OLD = [1, 0.72, 0.42], ORANGE = [1, 0.5, 0.1], SIGN = [[0.12, 1, 0.55], [1, 0.6, 0.08], [1, 0.1, 0.05]], HEAD = [0.93, 0.96, 1], WARM = [1, 0.86, 0.66], TAIL = [1, 0.05, 0.025], AMBER = [1, 0.42, 0.03], GLOBE = [0.62, 1, 0.72];
/** Lights of a car: front x, half width and height, back x, half width and height; one row for each kind in traffic.js. */
const A1 = [2.33, 0.66, 0.66, -2.44, 0.7, 0.88], A2 = [2.22, 0.68, 0.86, -2.32, 0.74, 0.98], A3 = [2.35, 0.7, 0.91, -2.5, 0.76, 0.99], A4 = [2.52, 0.7, 0.8, -2.55, 0.78, 0.99], A5 = [2.8, 0.74, 1, -2.98, 0.86, 1.1], A6 = [2.85, 0.74, 0.9, -2.97, 0.9, 1.2], A7 = [3.3, 0.8, 0.76, -3.55, 0.95, 0.86], CAR = [A1, A2, A2, A1, A6, A7, A3, A4, A3, A5, A4], BUS = [6.05, 0.98, 0.82, -6.05, 1.08, 1.3];
/** Lamps of a bicycle in front (ahead, up) and behind, for the three kinds of cycles.js: the share bike, the e-bike of a rider who delivers, one's own. */
const RIDE = [[0.72, 0.78, -0.54, 0.37], [0.44, 0.99, -0.78, 0.79], [0.4, 1.06, -0.29, 0.82]];
const known = new Map();
/** Where a car has its lamps (front x, half their distance, height, back x, half their distance, height): what it says itself, else what the table of its model knows (cars/kinds.js), else what its kind has. */
export function lampsAt(c) { if (c.lamps) return c.lamps; if (c.t === undefined) return BUS; const k = c.t * 256 + (c.no & 255); let q = known.get(k); if (!q) known.set(k, (q = lampsOf(c.t, c.no) || CAR[c.t] || A1)); return q; }
const make = (x, y, z, dx, dy, sharp, c, size, k, lm) => ({ x, y, z, dx, dy, sharp, r: c[0], g: c[1], b: c[2], size, k, lm, wide: 0, high: 1.1, kind: 0, sig: null, w: 0, slot: -1 }); // lm: how much light it throws on wet ground
/** How much light each kind sends towards wet ground, times 270 candelas: lamps straight down (from the lux under them, see lamps.js), signals and head lamps to the front. */
export const SHINE = { lamps: 7.5, crooks: 1.9, parklamps: 0.42, signal: 1.6, head: 4, tail: 0.2 };
const TRAIN = make(0, 0, 0, 1, 0, 2.5, [1, 0.96, 0.88], 1.35, 2.4, 0); // a head lamp of the train that comes in
const lamp = (l, kind, th) => { l.kind = kind; l.dx = kind === 1 ? -Math.sin(th) : 0; l.dy = kind === 1 ? Math.cos(th) : 0; return l; }; // kind 1: a cobra head, dx and dy point along its road; 2: a lantern
const BALL = make(-544.25, 1822.38, 107.15, 0, 0, 0, [0.86, 0.93, 1], 3.4, 0.9, 0); // the ball on One Times Square
/** Lamps every 34 m along streets that are not built yet, on both sides in turn: [x, y] pairs. */
export function lampsAlong(edges, gap = 34) {
  const o = []; for (const e of edges) { if (e.bridge || e.rank < 1 || e.len < 24) continue; const p = e.pts; let left = gap * 0.5, k = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy); if (l < 1e-3) continue; let u = left; for (; u < l; u += gap, k++) { const s = (k & 1 ? 1 : -1) * Math.max(1.5, e.w / 2 - 2.2); o.push(p[i] + (dx * u) / l - (dy * s) / l, p[i + 1] + (dy * u) / l + (dx * s) / l); } left = u - l; } } return o;
}
/** The lit windows of a row of fronts (eleven numbers each, see streets.js), one for about every five metres. wide: how far a window reaches to both sides of its middle. */
export function panes(F) {
  const o = []; for (let i = 0; i < F.length; i += 11) { if (!F[i + 6]) continue; const ax = F[i], ay = F[i + 1], dx = F[i + 2] - ax, dy = F[i + 3] - ay, l = Math.hypot(dx, dy), n = Math.round(l / 5) || 1; if (l < 1.5) continue;
    for (let q = 0; q < n; q++) { const f = (q + 0.5) / n, t = Math.abs(Math.sin(ax * 3.1 + q * 7.7)), m = make(ax + dx * f, ay + dy * f, 1.8, dy / l, -dx / l, 0.7, [1, 0.72 + 0.16 * t, 0.42 + 0.34 * (1 - t)], 0, 1, 0.3); m.wide = (l / n) * 0.4; o.push(m); } } return o;
}
/** A shop front of lamps.js as a pane that wet ground mirrors: its colour, its edges, and as bright as the light it throws says it is: frontE in lamplight.js makes just that light out of a glass of this brightness. */
export function pane(l) { const y = Math.max(l[3], l[4], l[5], 1e-3), m = make(l[0] + l[6] * 0.05, l[1] + l[7] * 0.05, (l[13] + l[14]) / 2, l[6], l[7], 0.7, [l[3] / y, l[4] / y, l[5] / y], 0, 1, y / 9.9); m.wide = l[12]; m.high = (l[14] - l[13]) / 2; return m; }
/** Everything that shines, as objects that live as long as the thing they belong to. */
export function createLights({ walk, low }) {
  const rows = new Map(), far = new Map(), cars = new Map(), seen = [], moving = [], NEAR = low ? 200 : 420, FAR = low ? 700 : 1500; let wait = 0, now = 0, tick = 0, gates = null;
  const foot = (r, l, kind) => { l.px = r[0]; l.py = r[1]; if (sodium(r[0], r[1])) [l.r, l.g, l.b] = ORANGE; return lamp(l, kind, r[3]); }, heads = (key, L, out, up, c, size) => { const k = `${key}|${up}`; let q = rows.get(k); if (q?.from !== L) rows.set(k, (q = { from: L, at: tick, list: L.map((r) => foot(r, make(r[0] + Math.cos(r[3]) * out, r[1] + Math.sin(r[3]) * out, r[2] + up, 0, 0, 0, c, size, 1, SHINE[key] ?? 1), key === 'lamps' ? 1 : 2)) })); q.at = tick; return q.list; };
  function still(P, fx, fy, wide) {
    const R = Math.min(NEAR, (walk.streets.reach || NEAR) + 20);
    const { props, streets } = walk, H = props.herds, add = (l, max, near) => { const dx = l.x - P.x, dy = l.y - P.y, d = Math.hypot(dx, dy); if (d > max || d < near || (d > 20 && dx * fx + dy * fy < d * wide)) return; l.d = d; seen.push(l); }; seen.length = 0; tick++;
    const made = props.things?.state === 'here'; /* the lanterns of the models in things/ hang lower than those of furniture.js */ for (const [n, out, up, c, size] of [['lamps', 2.74, 9.05, LED, 1.15], ['crooks', 1.25, made ? 5.33 : 6.6, OLD, 1.1], ['parklamps', 0, made ? 3.2 : 3.35, WARM, 0.85]]) if (H[n]) for (const [k, L] of H[n].rows) if (L.length && Math.hypot(L[0][0] - P.x, L[0][1] - P.y) < NEAR + 170) for (const l of heads(n + k, L, out, up, c, size)) add(l, R, 0);
    for (const c of streets.chunks.values()) { const S = c.props?.signals; if (!S?.length) continue; const nodes = streets.tiles.get(c.tile)?.nodes, k = `s${c.i},${c.j}`; let q = rows.get(k); if (!nodes) continue; if (q?.from !== nodes) { q = { from: nodes, list: [] }; rows.set(k, q); for (let i = 0; i < S.length; i += 6) { const [x, y, th, g, id, type] = S.subarray(i, i + 6), cs = Math.cos(th), sn = Math.sin(th), n = nodes[id]; if (!n) continue; for (const [a, b, z] of type === 1 ? [[0.32, 0, 3.5], [0.22, -5.25, 5.51], [0.22, -2.9, 5.47]] : [[0.32, 0, 3.5]]) { const l = make(x + cs * a - sn * b, y + sn * a + cs * b, z, cs, sn, 1.6, SIGN[2], 0.62, 0.85, SHINE.signal); l.sig = n; l.group = g; l.z0 = z; q.list.push(l); } } } q.at = tick;
      for (const l of q.list) { const v = light(l.group, phase(l.sig.x, l.sig.y, now)), s = SIGN[v]; l.r = s[0]; l.g = s[1]; l.b = s[2]; l.z = l.z0 + 0.36 * (v - 1); add(l, R, 0); } }
    add(BALL, 900, 0);
    if (!gates && walk.doors && walk.lamps) { const L = entranceLights(walk.doors.list); walk.lamps.add('gates', L); gates = L.filter((l) => !l[12] && l[3] < 1.5).map((l) => make(l[0], l[1], 2.75, 0, 0, 0, GLOBE, 0.5, 0.3, 0.12)); } if (gates) for (const l of gates) if (Math.abs(l.x - P.x) < 110 && Math.abs(l.y - P.y) < 110) add(l, 110, 0); // the globes at the stairs of the subway
    // the lit windows of shops: no halo, but on a wet sidewalk each lays its warm patch
    if (walk.lamps?.panes.length) for (const l of walk.lamps.panes) { if (Math.abs(l[0] - P.x) > 70 || Math.abs(l[1] - P.y) > 70) continue; add((l.wet ||= pane(l)), 70, 0); }
    else for (const c of streets.chunks.values()) { const F = c.fronts, k = `w${c.i},${c.j}`; if (!F?.length) continue; let q = rows.get(k); if (q?.from !== F) rows.set(k, (q = { from: F, list: panes(F) })); q.at = tick; for (const l of q.list) add(l, 70, 0); }
    // beyond the streets that stand there: dots where the lamps of the map's streets would be. Houses hide them like anything else
    let n = low ? 70 : 230; for (const [k, t] of streets.tiles) { if (!t) continue; let q = far.get(k); if (q?.from !== t) far.set(k, (q = { from: t, list: null })); if (!q.list) { const p = lampsAlong(t.edges); q.list = []; for (let i = 0; i < p.length; i += 2) { const l = make(p[i], p[i + 1], 9.1, 0, 0, 0, sodium(p[i], p[i + 1]) ? ORANGE : LED, 1.1, 0.9, 0); l.px = p[i]; l.py = p[i + 1]; q.list.push(l); } break; } for (const l of q.list) { const dx = l.x - P.x, dy = l.y - P.y, a = dx * fx + dy * fy; if (a > FAR) continue; const d = Math.hypot(dx, dy); if (d < R || a < d * Math.max(0.94, wide)) continue; l.d = d; dots.push(l); } }
    dots.sort((p, q) => p.d - q.d); for (const l of dots) if (n-- > 0) seen.push(l); dots.length = 0;
    for (const [k, q] of rows) if (tick - q.at > 40) rows.delete(k); for (const k of far.keys()) if (!streets.tiles.has(k)) far.delete(k);
  }
  const dots = [];
  /** Front and back of whatever drives: two lamps each, from afar one. */
  function drive(c, T, P, fx, fy, wide, bus) {
    const dx = c.x - P.x, dy = c.y - P.y, d = Math.hypot(dx, dy); if (d > NEAR || (d > 12 && dx * fx + dy * fy < d * wide) || c.gone || c.stay > 0 || c.off === true || c.on === 0) return; let q = cars.get(c); if (!q) cars.set(c, (q = { at: 0, l: [0, 1, 2, 3].map((i) => make(0, 0, 0, 0, 0, i < 2 ? 4 : 1.3, i < 2 ? ((c.id ?? 1) * 7) % 5 < 2 && !bus ? WARM : HEAD : TAIL, i < 2 ? 1.05 : 0.6, i < 2 ? 1.5 : 0.42, i < 2 ? SHINE.head : SHINE.tail)), turn: [make(0, 0, 0, 0, 0, 1.3, AMBER, 0.6, 1, SHINE.tail), make(0, 0, 0, 0, 0, 1.3, AMBER, 0.6, 1, SHINE.tail)] })); if (q.at === 0) for (const l of q.l) l.id = c.on === 1 ? undefined : c.id ?? 1; q.at = tick;
    const cs = Math.cos(c.h), sn = Math.sin(c.h), face = -(dx * cs + dy * sn), pair = d < 85, z = c.z || 0; for (let i = face > 0 ? 0 : 2, e = i + (pair ? 2 : 1); i < e; i++) { const l = q.l[i], a = T[i < 2 ? 0 : 3], b = pair ? T[i < 2 ? 1 : 4] * (i & 1 ? -1 : 1) : 0, s = i < 2 ? 1 : -1; l.x = c.x + cs * a - sn * b; l.y = c.y + sn * a + cs * b; l.z = z + T[i < 2 ? 2 : 5]; l.dx = cs * s; l.dy = sn * s; if (i > 1) { l.k = c.brake > 0 || (!c.rev && c.v < 0.2) ? 1.6 : 0.42; l.lm = l.k * 0.55; } else if (c.beam !== undefined) { l.k = c.beam ? 2.6 : 1.5; l.lm = SHINE.head * (c.beam ? 1.5 : 1); } l.d = d; moving.push(l); }
    if (c.rev && face < 0) { q.rev ||= [1, -1].map(() => make(0, 0, 0, 0, 0, 1.3, HEAD, 0.55, 0.9, SHINE.tail * 2)); for (let i = 0; i < 2; i++) { const l = q.rev[i], b = T[4] * (i ? -0.8 : 0.8); l.x = c.x + cs * T[3] - sn * b; l.y = c.y + sn * T[3] + cs * b; l.z = z + T[5] - 0.03; l.dx = -cs; l.dy = -sn; l.d = d; moving.push(l); } } // white behind: it backs up
    // the indicator blinks: as long as traffic.js lights its lamps on the car, on the end one sees. sig: 1 left, -1 right, 2 all of them
    if (c.sig && (now * 1.45 + (c.blink || 0)) % 1 < 0.52) { const f = face > 0 ? 0 : 3, s = f ? -1 : 1, a = T[f] - s * 0.06; for (let i = 0; i < 2; i++) { const e = i ? -1 : 1; if (c.sig !== 2 && c.sig !== e) continue; const l = q.turn[i], b = T[f + 1] * e * 1.12; l.x = c.x + cs * a - sn * b; l.y = c.y + sn * a + cs * b; l.z = z + T[f + 2]; l.dx = cs * s; l.dy = sn * s; l.d = d; moving.push(l); } }
  }
  /** Who rides a bicycle: a small white lamp ahead or a small red one behind. */
  function ride(b, P, fx, fy, wide) {
    const dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy); if (d > 160 || (d > 8 && dx * fx + dy * fy < d * wide)) return; let q = cars.get(b); if (!q) cars.set(b, (q = { at: 0, l: [make(0, 0, 0, 0, 0, 3, HEAD, 0.42, 0.5, 0.25), make(0, 0, 0, 0, 0, 1.3, TAIL, 0.3, 0.32, 0.03)] })); q.at = tick;
    const cs = Math.cos(b.h), sn = Math.sin(b.h), i = dx * cs + dy * sn > 0 ? 1 : 0, l = q.l[i], T = RIDE[b.t] || RIDE[2], a = T[i * 2], z = T[i * 2 + 1], o = z * Math.sin(b.lean || 0); l.x = b.x + cs * a + sn * o; l.y = b.y + sn * a - cs * o; l.z = (b.z || 0) + z; l.dx = i ? -cs : cs; l.dy = i ? -sn : sn; l.d = d; moving.push(l);
  }
  return {
    still: seen, moving, update(ctx, fx, fy, wide) { const P = ctx.player; now = ctx.now / 1000; if ((wait -= ctx.dt) < 0) { wait = 0.35; still(P, fx, fy, wide); for (const [c, q] of cars) if (tick - q.at > 8) cars.delete(c); } moving.length = 0; for (const c of walk.traffic.cars) drive(c, lampsAt(c), P, fx, fy, wide, false); if (walk.traffic.extra) for (const c of walk.traffic.extra) drive(c, lampsAt(c), P, fx, fy, wide, false); /* one's own car, called cabs, the police */ for (const b of walk.traffic.buses) drive(b, BUS, P, fx, fy, wide, true); if (walk.traffic.cycles) for (const b of walk.traffic.cycles) ride(b, P, fx, fy, wide); },
  };
}

/** The traffic light whose colour falls on whoever stands before it: the one that throws most to (x, y), in the units of a blinking lamp (shade.js: uBeac). Its visor sends the light down the road, little of it to the sides, none back. */
export function aglow(list, x, y) {
  let most = 0.25, best = null; for (const l of list) { if (!l.sig) continue; const dx = x - l.x, dy = y - l.y, h = Math.hypot(dx, dy), f = h > 0.3 ? (dx * l.dx + dy * l.dy) / h : 1; if (h > 26 || f <= 0.05) continue; const dz = l.z - 1.4, q = h * h + dz * dz, k = (42 * f * f * (0.2 + 0.8 * Math.max(0, 1 - Math.abs(dz) / (h + 0.1)))) * (1 - h / 26); if (k / (5 + q) > most / 40) { most = (k / (5 + q)) * 40; best = l; aglow.k = k; } } return best;
}
/** Hands that light to a place among the blinking lamps that no police car needs. Called for every picture, after everybody has moved. */
export function lendBeacon(B, K) { // B, K: uBeac, uBeacC
  const has = { i: -1, x: 0, w: 0 }; let from = null, k = 0; return (lit, night, dt) => { if (has.i >= 0 && B[has.i].x === has.x && B[has.i].w === has.w) B[has.i].w = 0; has.i = -1; if (lit !== from) { k = Math.max(0, k - dt * 5); if (k <= 0) from = lit; } else k = Math.min(1, k + dt * 5); if (!from || k * night < 0.02) return; const i = B.findIndex((b) => b.w <= 0); if (i < 0) return; const l = from, g = (l.glow = lit === from ? aglow.k : l.glow || 0) * k * night; B[i].set(l.x + l.dx * 0.3, l.y + l.dy * 0.3, l.z, 0.5); K[i].set(l.r * g, l.g * g, l.b * g); has.i = i; has.x = B[i].x; has.w = 0.5; };
}

/** How much of a halo in wet air is left of a lamp d metres away. */
export const FAR = '1./(1.+d*d*1.1e-4)';
export function createGlare({ walk, view, boards, low }) {
  const MAX = low ? 240 : 1000 /* seen from the map there are many more than from the street */, CARDS = low ? 3 : 8, group = new THREE.Group(), lights = createLights({ walk, low }), g = new THREE.InstancedBufferGeometry(), dir = new THREE.Vector3(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = ['aP', 'aC', 'aN'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }), U = { uPix: { value: 0.002 }, uHalo: { value: 1 }, uAir: { value: 0 }, uHaze: W.uHaze, uHazeK: W.uHazeK };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: `attribute vec4 aP,aC,aN; uniform float uPix,uHalo,uAir; uniform vec4 uHazeK; varying vec2 q; varying vec3 vC; flat varying vec3 vK;
      void main(){ vec3 v=aP.xyz-cameraPosition; float d=max(length(v),.01), h=max(0.,(d-uHazeK.x)*uHazeK.y), k=aN.w*exp(-.7*(h*sqrt(h)+h*.35)); q=position.xy; vec4 c=viewMatrix*vec4(aP.xyz,1.); vec2 R; float px=d*uPix;
        if(aN.z<-.5){ R=vec2(aP.w,aN.x); vK=vec3(-1.,0.,0.); k*=smoothstep(4.,30.,d); } // the shine before a screen
        else { if(aN.z>0.) k*=.03+.97*pow(max(-dot(v.xy,aN.xy)/max(length(v.xy),.01),0.),aN.z); float far=mix(1.,${FAR},uAir), r=max(aP.w*(.34+d*.019*(.4+.6*far))*uHalo,px*3.); R=vec2(r); vK=vec3(max(.085*aP.w,px*.62)/r,min(1.,aP.w*.13/(px*.5)),far); /* what drops of rain and fog scatter keeps its angle, but of a lamp twice as far off comes a quarter: all along the avenue every car had the same fat ball */ c.xyz*=1.-min(.25,(.3+d*.01)/d); k*=1./(1.+d*d*1.6e-6); }
        vC=aC.rgb*k; c.xy+=q*R; /*hill:stand*/gl_Position=projectionMatrix*c; if(k<.003||c.z>-.3) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform float uAir; varying vec2 q; varying vec3 vC; flat varying vec3 vK;
      void main(){ float r2=dot(q,q), f; if(vK.x<0.){ vec2 e=1.-q*q; if(min(e.x,e.y)<=0.) discard; f=e.x*e.x*e.y*e.y; } else { if(r2>=1.) discard; float r=sqrt(r2), e=1.-r, c=r/vK.x; f=2.6*exp(-c*c)*vK.y+vK.z*(e*e*(.42/(1.+r2*34.)+.060+.10*uAir)+.10*e*e*e*exp(-min(abs(q.x),abs(q.y))*60.)); } gl_FragColor=vec4(vC*f,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 30; group.add(mesh); mesh.onBeforeRender = (r, s, cam) => { const t = r.getRenderTarget(); U.uPix.value = 2 / (cam.projectionMatrix.elements[5] * (t ? t.height : r.domElement.height)); };
  view.heads = lights.still; /* weather.js hangs its cones of lit rain and snow under them */ const streaks = createStreaks({ walk, view, lights, boards, low }); group.add(streaks.group); const beams = createBeams({ walk, low, rowOf: lampsAt }); group.add(beams.mesh); const cards = Array.from({ length: CARDS }, () => ({ b: null, w: 0, on: false })); let n = 0;
  const put = (l, k) => { if (n >= MAX) return; const i = n++ * 4, [p, c, d] = A; p.array[i] = l.x; p.array[i + 1] = l.y; p.array[i + 2] = l.z; p.array[i + 3] = l.size; c.array[i] = l.r; c.array[i + 1] = l.g; c.array[i + 2] = l.b; d.array[i] = l.dx; d.array[i + 1] = l.dy; d.array[i + 2] = l.sharp; d.array[i + 3] = l.k * k; };
  const lend = lendBeacon(W.uBeac.value, W.uBeacC.value); let shone = 0; view.beacon = (inside, x, y, dt) => lend(inside || shone < 0.05 ? null : aglow(lights.still, x, y), shone, dt);
  return {
    group, lights, streaks, beams, boards, update(ctx, inside) {
      if (inside) { beams.below(ctx); streaks.group.visible = false; n = 0; const t = headNow(), v = COMING.uTrainV.value; // below ground nothing glares but the lamps of the train that comes in
        if (t.w > 0) { U.uHalo.value = 1.6; U.uAir.value = 0.35; for (const o of [0.78, -0.78]) { TRAIN.x = t.x - v.y * o; TRAIN.y = t.y + v.x * o; TRAIN.z = t.z; TRAIN.dx = v.x; TRAIN.dy = v.y; put(TRAIN, 1); } } g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } return; }
      streaks.group.visible = true; const cam = ctx.camera, P = ctx.player; cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.y) || 1, fx = dir.x / l, fy = dir.y / l, half = Math.atan(1 / cam.projectionMatrix.elements[0]), wide = Math.abs(dir.z) > 0.7 ? -1 : walk.above?.on ? -0.5 /* the camera of the map stands far behind: the picture is wider than the look of somebody here */ : Math.cos(Math.min(Math.PI, half * 1.15 + 0.12)), dark = ctx.env.glow ?? ctx.env.night, w = view.weather, air = Math.min(1, 0.8 * (w.rain || 0) + 0.8 * (w.snow || 0) + (w.fog || 0));
      shone = ctx.env.lamps ?? dark; lights.update(ctx, fx, fy, wide); U.uHalo.value = 1.45 + 1.4 * air; U.uAir.value = air; n = 0; const seen = Math.min(1, dark * 3) /* a lamp is twenty times brighter than a window: one sees its point while the windows are still pale */, lampK = seen * 0.95, carK = Math.max(seen, 0.5 * (w.rain || 0), 0.4 * (w.fog || 0)) * 0.9, sigK = 0.16 + 0.5 * dark;
      if (dark > 0.02) hold(boards.shine(P.x, P.y, fx, fy), cards, 'b', CARDS); for (const s of cards) { const b = s.b; s.w = Math.max(0, Math.min(1, s.w + (s.on && dark > 0.02 ? ctx.dt : -ctx.dt) * 2)); if (!b || s.w <= 0 || n >= MAX) continue; const i = n++ * 4, [p, c, d] = A; p.array[i] = b.x + b.nx * 1.5; p.array[i + 1] = b.y + b.ny * 1.5; p.array[i + 2] = b.z; p.array[i + 3] = b.R; c.array[i] = b.cr; c.array[i + 1] = b.cg; c.array[i + 2] = b.cb; d.array[i] = b.H * 0.95; d.array[i + 1] = 0; d.array[i + 2] = -1; d.array[i + 3] = (0.085 + 0.13 * air) * dark * s.w; }
      const dusk = ctx.env.altDeg > -9; if (carK > 0.02) for (const q of lights.moving) put(q, dusk && !w.rain && q.id !== undefined ? carK * driving(ctx.env, q.id) : carK); for (const q of lights.still) { const k = !q.size ? 0 : q.sig ? sigK : dusk && q.px !== undefined ? lampK * burning(ctx.env, q.px, q.py) : lampK; if (k > 0.02) put(q, k); }
      g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of A) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } streaks.update(ctx, fx, fy, wide, dark); beams.update(ctx, fx, fy, ctx.env.lamps ?? dark);
    }, dispose() { g.dispose(); m.dispose(); streaks.dispose(); beams.dispose(); },
  };
}
