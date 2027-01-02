// What shines and what stands in the way close to the player, handed to every material (NIGHT in lamplight.js): the lamps of the nearest cars, the people who walk past lit shop windows, the lit sides of buses.
// Cars farther off get their light on the road alone, one flat piece each, drawn with the same pattern: low beams with a flat upper edge that climbs on the right, red behind.
import * as THREE from 'three';
import { whoStands, NIGHT, BEAM } from './lamplight.js';
import { W } from '../shade.js';
import { nearRows } from '../../live/tubes.js';
import { hills } from '../../height.js';

export const LOW_BEAM = 0.8, TAIL = 3.5, BRAKE = 40; // the brightest spot of two low beams is 80 lux on a wall ten metres away; 1 = 4 cd for the red ones
/** How far a car's headlamps reach until the next vehicle stands in the way: metres from its lamps, 99 for an open road. c: x, y, h; front: how far the lamps lie before its middle. */
export function clearAhead(c, front, others) {
  const cs = Math.cos(c.h), sn = Math.sin(c.h); let r = 99; for (const o of others) { if (o === c || o.gone || o.off) continue; const dx = o.x - c.x, dy = o.y - c.y, X = dx * cs + dy * sn; if (X < 1 || X > 60) continue; const Y = dy * cs - dx * sn, a = Math.abs(Math.cos(o.h - c.h)), l = ((o.len || 4.8) * a + (o.w || 1.9) * (1 - a)) / 2, w = ((o.w || 1.9) * a + (o.len || 4.8) * (1 - a)) / 2; if (Math.abs(Y) < w + 0.35) r = Math.min(r, Math.max(0.2, X - l - front)); } return r;
}
/** Rows of tubes over the head, for people and things: those of the platform or the hall near by, or in a train car its two strips of LEDs. e: how bright the even light down there is on level ground; the tubes take over about half of it. cab: { m, hw, len } */
export function overhead(eye, e, cab) {
  const n = NIGHT.uFrN.value; if (cab) { const m = cab.m.elements; for (let i = 0; i < 2; i++) { const y = (i ? -1 : 1) * Math.max(0.5, cab.hw - 0.55); NIGHT.uTb.value[i].set(m[12] + m[4] * y + m[8] * 2.12, m[13] + m[5] * y + m[9] * 2.12, m[14] + m[6] * y + m[10] * 2.12, cab.len); NIGHT.uTd.value[i].set(m[0], m[1], e * 0.33, 0); } n.w = 2; return; }
  const R = nearRows(eye); n.w = R.n; for (let i = 0; i < R.n; i++) { NIGHT.uTb.value[i].copy(R.p[i]); NIGHT.uTd.value[i].copy(R.d[i]); NIGHT.uTd.value[i].z = e * 0.8 * Math.min(1, 1.35 / Math.sqrt(R.n)); }
}
/** The best n of a list by weight, without making anything new: list[i] = [weight, thing]. */
export function best(list, count, n) { for (let i = 0; i < Math.min(n, count); i++) { let k = i; for (let j = i + 1; j < count; j++) if (list[j][0] > list[k][0]) k = j; const t = list[i]; list[i] = list[k]; list[k] = t; } return Math.min(n, count); }

export function createBeams({ walk, low, rowOf }) {
  const NC = low ? 2 : 6, NP = low ? 0 : 6, FAR = low ? 24 : 90, S = (n) => Array.from({ length: n }, () => ({ o: null, k: 0, on: false, red: 0 })), cars = S(NC), folk = S(NP), list = [], sides = new Map(); let wait = 0, tick = 0, n = 0;
  const cand = (w, o) => { const q = (list[n] ||= [0, null]); q[0] = w; q[1] = o; n++; };
  const take = (slots, m) => { for (const s of slots) s.on = false; for (let i = 0; i < m; i++) { const s = slots.find((q) => q.o === list[i][1]); if (s) { s.on = true; list[i][1] = null; } } for (let i = 0; i < m; i++) if (list[i][1]) { const s = slots.find((q) => !q.o); if (s) { s.o = list[i][1]; s.k = s.red = 0; s.on = true; } } };
  const fade = (slots, dt, gone) => { for (const s of slots) if (s.o) { if (gone(s.o)) { s.o = null; s.k = 0; continue; } s.k = Math.max(0, Math.min(1, s.k + (s.on ? dt : -dt) * 3)); if (!s.on && !s.k) s.o = null; } };
  // far cars: a flat piece of road before and behind each of them
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1, hills.on ? 11 : 1, hills.on ? 3 : 1), A = ['aP', 'aL'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(FAR * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); g.setAttribute('position', quad.attributes.position); g.setIndex(quad.index); g.instanceCount = 0; quad.dispose(); const uHazeK = W.uHazeK, uWet = W.uWet;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16, uniforms: { uHazeK, uWet }, vertexShader: `attribute vec4 aP, aL; uniform vec4 uHazeK; varying vec2 q; varying vec2 vT; flat varying vec4 vL; void main(){ q=vec2(position.x*44.+15.,position.y*13.); float c=cos(aP.z), s=sin(aP.z); vec3 p=vec3(aP.xy+vec2(c*q.x-s*q.y,s*q.x+c*q.y),.02); float d=distance(p,cameraPosition), h=max(0.,(d-uHazeK.x)*uHazeK.y); vL=aL; vT=vec2(aP.w,exp(-h*sqrt(h)-h*.35)); /*hill:drape*/gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uWet; varying vec2 q; varying vec2 vT; flat varying vec4 vL; ${BEAM} void main(){ vec3 c=vec3(0.); float X=q.x-vL.x, k=vT.x*vT.y*.034*(1.-.45*uWet); if(X>.12){ for(int i=0;i<2;i++){ float y=q.y-(i==0?.68:-.68), r=X*X+y*y+vL.z*vL.z; c+=beam(vec2(y,-vL.z)/X)*(vL.z*inversesqrt(r)+.17)/(r+.4); } c*=lampCol(vL.w)*LAMP_CD*${LOW_BEAM.toFixed(2)}*smoothstep(37.,20.,q.x)*smoothstep(6.4,4.,abs(q.y)); } else if(X<-2.*vL.x){ X=-2.*vL.x-X; float y=max(abs(q.y)-.7,0.), r=X*X+y*y+.8; c=vec3(1.,.045,.025)*(vL.y*.8*X/(r*(r+.25))*smoothstep(0.,.35,X)*smoothstep(5.6,3.5,X)*smoothstep(6.4,3.,abs(q.y))); } if(max(c.r,c.b)<.002) discard; gl_FragColor=vec4(c*k,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; let theirs = null; // the pieces of road traffic.js draws for every car: ours take their place
  /** Lit sides of a bus as two low fronts that drive along. */
  const flank = (b) => { let q = sides.get(b); if (!q) sides.set(b, (q = { at: 0, l: [1, -1].map(() => [0, 0, 9, 5.6, 5.9, 5.4, 0, 0, 0, 0, 0, 0, 4.9, 1.05, 2.45, 1]) })); q.at = tick; const c = Math.cos(b.h), s = Math.sin(b.h); for (let i = 0; i < 2; i++) { const e = i ? -1 : 1, l = q.l[i]; l[0] = b.x - s * e * 1.31 + c * 0.2; l[1] = b.y + c * e * 1.31 + s * 0.2; l[6] = -s * e; l[7] = c * e; walk.lamps.moving.push(l); } };
  const shines = (c) => !(c.stay > 0) && !c.gone && c.off !== true /* a number: beside the middle of its lane */ && (c.on === undefined || c.on > 0), stops = (c) => c.brake > 0.02 || (!c.rev && (c.v ?? 1) < 0.15), blinks = (c) => !!c.sig && (now * 1.45 + (c.blink || 0)) % 1 < 0.52, bits = (c) => warm(c) + (c.beam ? 2 : 0) + (c.rev ? 4 : 0) + (blinks(c) ? (c.sig === 2 ? 24 : c.sig > 0 ? 8 : 16) : 0) /* as lamplight.js reads them */, lost = (c) => !shines(c), dead = (p) => p.dead; let now = 0, ex = 0, ey = 0, vx = 1, vy = 0, night = 0, q = 0, reach = 0, X0 = 0, Y0 = 0, cs = 1, sn = 0, O = null; const [P, L] = A;
  // the four things done with every car or person, made once so that a frame leaves nothing behind
  const weigh = (c) => { if (!shines(c)) return; const dx = c.x + Math.cos(c.h) * 9 - ex, dy = c.y + Math.sin(c.h) * 9 - ey, d2 = dx * dx + dy * dy; if (d2 > 5600) return; let w = (d2 > 200 && dx * vx + dy * vy < 0 ? 0.25 : 1) / (1 + d2 / 250); for (const s of cars) if (s.o === c && s.on) w *= 1.3; cand(w, c); }; // where the light of a car falls matters more than where the car is
  const passes = (p) => { if (!p || Math.abs(p.x - ex) > 24 || Math.abs(p.y - ey) > 24 || (p.z || 0) > 1.2) return; let w = 0; for (const s of walk.lamps.fronts) { const l = s.l; if (!l || !s.k) continue; const dx = p.x - l[0], dy = p.y - l[1], f = dx * l[6] + dy * l[7], a = Math.abs(dy * l[6] - dx * l[7]) - l[12]; if (f > 0.2 && f < 6 && a < 1.5) w = Math.max(w, 1 / (1 + f * 0.4)); } if (!w) return; for (const s of folk) if (s.o === p && s.on) w *= 1.4; cand(w / (1 + ((p.x - ex) ** 2 + (p.y - ey) ** 2) / 90), p); };
  const crosses = (p) => { if (!p) return; const dx = p.x - X0, dy = p.y - Y0, X = dx * cs + dy * sn; if (X < 0.6 || X > reach) return; const Y = dy * cs - dx * sn; if (Math.abs(Y) > X * 0.6 + 1) return; reach = X; O.x = Y / X; O.y = 0.26 / X; O.z = X; };
  const farOff = (c) => { if (q >= FAR || !shines(c) || (c.z || 0) > 1) return; let near = 0; for (const s of cars) if (s.o === c) near = s.k; const dx = c.x - ex, dy = c.y - ey, d2 = dx * dx + dy * dy; if (near >= 1 || d2 > 90000 || (d2 > 900 && dx * vx + dy * vy < 0)) return; const r = rowOf(c), j = q++ * 4; P.array[j] = c.x; P.array[j + 1] = c.y; P.array[j + 2] = c.h; P.array[j + 3] = (1 - near) * night; L.array[j] = r[0]; L.array[j + 1] = stops(c) ? BRAKE : TAIL; L.array[j + 2] = r[2]; L.array[j + 3] = warm(c); };
  const each = (T, fn) => { for (const c of T.cars) fn(c); if (T.extra) for (const c of T.extra) fn(c); for (const b of T.buses) fn(b); };
  return {
    mesh, cars, folk,
    /** In a station, a hall or a train below ground: only the tubes overhead. */
    below(ctx) { const N = NIGHT.uFrN.value, o = W.uOpen.value[1]; N.y = N.z = 0; mesh.visible = false; if (tick++ % 8 === 0 || walk.view.cabin) overhead(ctx.camera.position, o.x + o.w, walk.view.cabin); },
    update(ctx, fx, fy, dark) {
      now = (ctx.now || 0) / 1000; const { traffic, people, lamps } = walk, dt = Math.min(0.2, ctx.dt), N = NIGHT.uFrN.value, on = dark > 0.02 && W.uUnder.value < 0.5; if (dark > 0.02 && (walk.view?.cabin || ctx.camera.position.z > 3.5)) overhead(ctx.camera.position, 5.5 * dark, walk.view?.cabin); else N.w = 0; /* a platform in the open, a bus */ ex = ctx.camera.position.x; ey = ctx.camera.position.y; vx = fx; vy = fy; night = dark; tick++;
      theirs ||= traffic.group?.children.find((o) => o.isInstancedMesh && o.material?.blending === THREE.AdditiveBlending); if (theirs) theirs.visible = false; if (lamps) lamps.moving.length = 0;
      if (!on) { N.y = N.z = 0; g.instanceCount = 0; mesh.visible = false; for (const s of cars) { s.o = null; s.k = 0; } for (const s of folk) { s.o = null; s.k = 0; } return; }
      if (lamps && !low) { for (const b of traffic.buses) if (Math.abs(b.x - ex) < 45 && Math.abs(b.y - ey) < 45) flank(b); if (tick % 200 === 0) for (const [b, k] of sides) if (tick - k.at > 100) sides.delete(b); }
      if ((wait -= dt) < 0) { wait = 0.2; n = 0; each(traffic, weigh); take(cars, best(list, n, NC)); if (NP && lamps && people) { n = 0; passes(walk.me); for (const p of people.walkers.list) passes(p); for (const p of people.walkers.still) passes(p); take(folk, best(list, n, NP)); } }
      fade(cars, dt, lost); fade(folk, dt, dead); let i = 0; for (const s of folk) if (s.o && s.k > 0) NIGHT.uPp.value[i++].set(s.o.x, s.o.y, 0.25 * s.k, (s.o.sit ? 1.25 : 1.72) + (s.o.z || 0)); N.y = i; whoStands(); i = 0;
      for (const s of cars) {
        const c = s.o; if (!c || !s.k) continue; const r = rowOf(c), z = c.z || 0; cs = Math.cos(c.h); sn = Math.sin(c.h); X0 = c.x + cs * r[0]; Y0 = c.y + sn * r[0]; s.red += ((stops(c) ? BRAKE : TAIL) - s.red) * Math.min(1, dt * 14);
        NIGHT.uCa.value[i].set(X0, Y0, z + r[2], LOW_BEAM * s.k * dark); NIGHT.uCb.value[i].set(cs, sn, r[1], Math.min(clearAhead(c, r[0], traffic.cars), clearAhead(c, r[0], traffic.buses))); NIGHT.uCc.value[i].set(r[0] - r[3], s.red * s.k * dark, r[4], z + r[5]);
        O = NIGHT.uCd.value[i]; O.set(0, 0, 0, bits(c)); reach = 26; crosses(walk.me); if (people) for (const p of people.walkers.crossing) crosses(p); i++;
      } N.z = i;
      q = 0; each(traffic, farOff); g.instanceCount = q; mesh.visible = q > 0; if (q) for (const a of A) { a.clearUpdateRanges(); a.addUpdateRange(0, q * 4); a.needsUpdate = true; }
    }, dispose() { g.dispose(); m.dispose(); NIGHT.uFrN.value.y = NIGHT.uFrN.value.z = 0; },
  };
}
/** Where a real model (cars/table.js) has its lamps, as glare.js and this file want it on a car (c.lamps): front x, half their distance, height, back x, half their distance, height. Null when the table does not say. */
export const lampsOf = (m) => { const h = m?.boxes?.head, t = m?.boxes?.tail; if (!h || !t) return null; const x = (k, s) => (m.plates?.[k]?.[0]?.[0] ?? (s * m.size[0]) / 2) - s * 0.12, mid = (b, i) => (Math.abs(b[i]) + Math.abs(b[i + 1])) / 2; return [x(0, 1), mid(h, 0), mid(h, 2), x(1, -1), mid(t, 0), mid(t, 2)]; };
/** Two cars in five still drive with warm halogen lamps, the others with white ones. The same choice as in glare.js. */
export const warm = (c) => (c.bus || c.len > 11 ? 0 : ((c.id ?? 1) * 7) % 5 < 2 ? 1 : 0);
