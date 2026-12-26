// Sixty subway tokens of brass, lost all over the five boroughs. They turn and shine a little; who finds one learns something true about the place.
import * as THREE from 'three';
import { kitMaterial } from '../../kit.js';
import { Clay } from './shapes.js';
import { TOKENS, PRIZES } from './tokens.js';
import { toLocal } from '../../../geo.js';

const { cos, sin, PI, hypot, max, min } = Math, SPOT = TOKENS.map((t) => { const p = t.xy || toLocal(t.lng, t.lat); return { t, x: p[0], y: p[1] }; }), byHall = new Map(TOKENS.filter((t) => t.hall).map((t) => [t.hall, t])), roofs = TOKENS.filter((t) => t.roof).sort((a, b) => a.roof - b.roof);
/** What is due when the n-th token has been found. */
export const prize = (n) => PRIZES.find((p) => p[0] === n) || null;
/** The nearest one that is still missing: { t, x, y, d }. */
export function nearest(found, x, y) { let b = null, bd = 1e9; for (const s of SPOT) { if (found[s.t.id] || s.t.hall) continue; const d = hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = s; } } return b && { ...b, d: bd }; }
/** A disc of brass with a raised rim, five holes in a ring and a wreath of small dots: our own coin, about as big as a hand so that it is seen. */
export function coinGeo() {
  const k = new Clay(), R = 0.17, w = 0.013; k.of('#c9963a', 0.3, 0.12, 40, 1); k.round([[R - 0.02, w * 0.45], [R - 0.014, w], [R - 0.003, w], [R, w * 0.55], [R, -w * 0.55], [R - 0.003, -w], [R - 0.014, -w], [R - 0.02, -w * 0.45]], 40);
  const r0 = 0.021, hole = 0.082, N = 5, disc = (r, x, y, n) => Array.from({ length: n }, (_, i) => new THREE.Vector2(x + cos((i / n) * 2 * PI) * r, y + sin((i / n) * 2 * PI) * r)), out = disc(R - 0.012, 0, 0, 40), holes = Array.from({ length: N }, (_, i) => disc(r0, cos((i / N) * 2 * PI) * hole, sin((i / N) * 2 * PI) * hole, 16)), P = [...out, ...holes.flat()], T = THREE.ShapeUtils.triangulateShape(out, holes);
  for (const s of [1, -1]) { k.of('#b98831', 0.38, 0.14, 50, 1); const b = P.map((p) => k.vert(p.x, p.y, s * w * 0.45, 0, 0, s)); for (const [u, v, q] of T) { const up = (P[v].x - P[u].x) * (P[q].y - P[u].y) - (P[v].y - P[u].y) * (P[q].x - P[u].x) > 0; if (up === s > 0) k.i.push(b[u], b[v], b[q]); else k.i.push(b[u], b[q], b[v]); } }
  k.of('#8d6420', 0.45, 0, 50, 1); for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI; k.pos(cos(a) * hole, sin(a) * hole, 0); k.turn([[r0, w * 0.45], [r0, -w * 0.45]].reverse(), 16); } k.pos(); k.of('#e2b252', 0.26, 0, 50, 1); for (const s of [1, -1]) for (let i = 0; i < 30; i++) { const a = (i / 30) * 2 * PI; k.blob(cos(a) * 0.136, sin(a) * 0.136, s * w * 0.5, 0.0052, 0.0052, 0.0034, 5); } return k.done();
}

export function createHunt(play, on) {
  const { store, me, low } = play, group = new THREE.Group(), found = () => (store.data.tokens ||= {}), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'ZYX'), live = [], q = [0, 0]; group.name = 'tokens'; (play.walk.view?.scene || play.group).add(group);
  let geo = null, mat = null, tick = 0, ping = 0, roofRoom = null, known = 0;
  // the glow stands around the coin, not on it (the shader knows where the turning disc covers it); a glint sits on its rim
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: new THREE.Vector3() }, uK: { value: 0 }, uT: { value: 0 }, uA: { value: 0 } }, vertexShader: 'uniform vec3 uP; uniform float uA; varying vec2 vU; varying vec3 vP,vC,vN; void main(){ vec4 v=viewMatrix*vec4(uP,1.); vC=v.xyz; vN=mat3(viewMatrix)*vec3(sin(uA),-cos(uA),0.); v.xy+=position.xy*1.15; vP=v.xyz; vU=position.xy*2.; /*hill:stand*/gl_Position=projectionMatrix*v; vec4 q=projectionMatrix*vec4(v.xy,v.z+.2,1.); gl_Position.z=q.z/q.w*gl_Position.w; }', fragmentShader: 'uniform float uK,uT; varying vec2 vU; varying vec3 vP,vC,vN; void main(){ float d=length(vU), a=atan(vU.y,vU.x), g=max(0.,1.-d), r=g*g*g*.55+g*g*(.5+.5*cos(a*8.+uT*.5))*.07; float f=dot(vP,vN); r*=smoothstep(.15,.18,length(vP*(dot(vC,vN)/(abs(f)<1e-4?1e-4:f))-vC)); vec2 e=vU-vec2(-.19*abs(vN.z),.22); float s=max(0.,1.-abs(e.x)*26.)*max(0.,1.-abs(e.y)*1.7)+max(0.,1.-abs(e.y)*26.)*max(0.,1.-abs(e.x)*1.7); gl_FragColor=vec4(vec3(1.,.74,.32)*(r+s*pow(.5+.5*sin(uT*1.7),12.))*uK,1.); }' })); halo.frustumCulled = false; halo.renderOrder = 21; halo.visible = false; group.add(halo);
  const free = (x, y, r = 0.4) => { const S = play.walk.streets; q[0] = x; q[1] = y; const W = play.world || play.walk.ins?.world; W?.collide?.(q, r); return hypot(q[0] - x, q[1] - y) < 0.02 && (play.world || !S?.wet?.(x, y)); };
  /** A free place near a point: straight there if it is free, or a little farther out. */
  function settle(x, y, reach = 9) { for (let d = 0; d <= reach; d += 0.6) for (let i = 0, n = max(1, Math.ceil(d * 3)); i < n; i++) { const a = (i / n) * 2 * PI + d; if (free(x + cos(a) * d, y + sin(a) * d)) return [x + cos(a) * d, y + sin(a) * d]; } return null; }
  function put(t, x, y, z, where) { if (!geo) { geo = coinGeo(); mat = kitMaterial(); } const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.castShadow = !low; m.receiveShadow = true; m.frustumCulled = false; group.add(m); const L = { t, x, y, z, m, where, up: 0 }; live.push(L); return L; }
  const off = (L) => { L.m.removeFromParent(); const i = live.indexOf(L); if (i >= 0) live.splice(i, 1); };
  function take(L) {
    const F = found(), t = L.t; if (F[t.id]) return off(L); F[t.id] = Date.now(); store.touch(); off(L); const n = Object.keys(F).length, B = new Set(TOKENS.filter((q2) => F[q2.id]).map((q2) => q2.b)).size; known = n; store.data.stats.tokens = n; store.data.stats.boroughs = B; play.sound('token', me, 1); on.found(t, n, prize(n));
  }
  /** Which of them should be there now. */
  function look(inside) {
    const F = found(), here = play.walk.ins?.state, room = play.rooms?.room; for (const L of [...live]) if (L.where === 'street' ? inside || room || hypot(L.x - me.x, L.y - me.y) > 240 : L.where === 'hall' ? here?.kind !== 'hall' || here.id !== L.t.hall : room !== roofRoom) off(L); if (room !== roofRoom && room?.kind !== 'roof') roofRoom = null;
    if (here?.kind === 'hall') { const t = byHall.get(here.id), h = here.hall; if (t && !F[t.id] && h && !live.some((L) => L.t === t)) { const p = settle(h.X + 1.4, h.Y + 6.6, 4) || [h.X + 1.4, h.Y + 6.6]; put(t, p[0], p[1], -7 + h.floor, 'hall'); } return; }
    if (room?.kind === 'roof') { if (roofRoom === room || room.trade === 'deck') return; roofRoom = room; const own = () => { q[0] = me.x; q[1] = me.y; play.world?.collide?.(q, 0.28); }; own(); // a roof remembers where one stood last: it must be the player, before and after these questions
      const seen = (store.data.roofs ||= []), id = `${Math.round((room.x || me.x) / 12)},${Math.round((room.y || me.y) / 12)}`; if (seen.includes(id)) return; const t = roofs.find((r) => !F[r.id]); if (!t) return; for (let r = 7; r > 1.5; r -= 0.7) for (let i = 0; i < 9; i++) { const a = me.heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.62, x = me.x + cos(a) * r, y = me.y + sin(a) * r, z = play.world?.height?.(x, y, me.z) ?? me.z; if (Math.abs(z - me.z) < 0.5 && free(x, y) && (play.world?.clear?.(me.x, me.y, x, y, z + 0.6) ?? 1) > 0.95) { const L = put(t, x, y, z, 'roof'); L.roof = id; own(); return; } } own(); return; }
    if (inside || room) return; const none = !play.rooms?.enter; for (const s of SPOT) { if (s.t.hall || F[s.t.id] || (s.t.roof && !none && !s.t.also) || live.some((L) => L.t === s.t)) continue; const d = hypot(s.x - me.x, s.y - me.y); if (d > (low ? 90 : 140) || !play.walk.streets?.get?.(s.x, s.y)) continue; const p = settle(s.x, s.y); if (p) put(s.t, p[0], p[1], play.walk.streets.height(p[0], p[1], 2), 'street'); }
  }
  return {
    live, found, group, get count() { return (known ||= Object.keys(found()).length); }, total: TOKENS.length, nearest: () => nearest(found(), me.x, me.y),
    update(dt, inside, t) {
      if ((tick -= dt) < 0) { tick = 0.6; look(inside); } if (!live.length) { halo.visible = false; return; } let b = null, bd = 1e9;
      for (let i = live.length - 1; i >= 0; i--) { const L = live[i]; L.up = min(1, L.up + dt * 1.6); const z = L.z + 0.95 + 0.06 * sin(t * 1.9 + L.x), d = hypot(L.x - me.x, L.y - me.y); E.set(PI / 2, 0, t * 1.5 + L.y); const s = L.up; M.makeRotationFromEuler(E).scale(V.set(s, s, s)).setPosition(L.x, L.y, z); L.m.matrix.copy(M); L.m.matrixWorldNeedsUpdate = true; L.m.visible = d < 90; if (d < bd) { bd = d; b = L; b.h = z; } if (d < 0.75 && Math.abs(me.z - L.z) < 1.2 && !play.vehicle) { if (L.roof) (store.data.roofs ||= []).push(L.roof); take(L); } }
      if (b && bd < 60) { halo.visible = true; halo.material.uniforms.uP.value.set(b.x, b.y, b.h); halo.material.uniforms.uK.value = 0.5 * b.up * min(1, (60 - bd) / 20); halo.material.uniforms.uT.value = t; halo.material.uniforms.uA.value = t * 1.5 + b.y; if (bd < 22 && (ping -= dt) < 0) { ping = 0.7 + bd * 0.12; play.sound('shine', b, 0.25 + 0.4 * (1 - bd / 22)); } } else halo.visible = false;
    },
    reset() { for (const L of [...live]) off(L); tick = 0; roofRoom = null; halo.visible = false; },
  };
}
const V = new THREE.Vector3();
