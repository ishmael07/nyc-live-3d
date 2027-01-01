// The crowd in the distance: beyond the people who can meet you, simple figures of a hundred triangles walk up and down the sidewalks, so that an avenue is full as far as one can see.
// They keep to their street, fade in and out dot by dot and cost one draw call.
import * as THREE from 'three';
import { Kit, kitMaterial } from '../kit.js';
import { clothOf, CLOTH } from './gear.js';
import { heat } from './places.js';
import { EASE } from '../ease.js';
const TAU = Math.PI * 2, wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
/** A person of 1.72 m, x forward. uv.x: 0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm; uv.y: height of the joint it swings on. White takes the colour of the coat. */
export function figure() {
  const k = new Kit(), part = (id, y, f) => { const a = k.u.length / 2; f(); for (let i = a; i < k.u.length / 2; i++) { k.u[i * 2] = id; k.u[i * 2 + 1] = y; } };
  const tube = (S, n) => { const b = k.p.length / 3; S.forEach(([x, y, z, rx, ry], i) => { const p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], sl = (p[4] - q[4]) / (q[2] - p[2] || 1); for (let j = 0; j <= n; j++) { const a = (j / n) * TAU, c = Math.cos(a), s = Math.sin(a); k.vert(x + c * rx, y + s * ry, z, c, s, sl); } }); for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < n; j++) { const q = b + i * (n + 1) + j; k.i.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); } };
  k.set(0xffffff, 0.9); part(0, 0, () => tube([[0, 0, 0.8, 0.11, 0.165], [0, 0, 1.05, 0.105, 0.15], [0.01, 0, 1.36, 0.115, 0.2], [0, 0, 1.46, 0.05, 0.07]], 6));
  k.set(0xb98a68, 0.8); part(0, 0, () => tube([[0.01, 0, 1.44, 0.05, 0.05], [0.03, 0, 1.56, 0.09, 0.075]], 6)); k.set(0x1d1713, 0.9); part(0, 0, () => tube([[0.015, 0, 1.55, 0.1, 0.082], [0, 0, 1.66, 0.095, 0.08], [0, 0, 1.73, 0.03, 0.03]], 6));
  k.set(0x23262e, 0.9); for (const [id, s] of [[1, 1], [2, -1]]) part(id, 0.86, () => { tube([[0.0, s * 0.085, 0.05, 0.055, 0.05], [0.0, s * 0.085, 0.46, 0.058, 0.058], [0, s * 0.08, 0.88, 0.085, 0.085]], 4); k.box(-0.07, s * 0.085 - 0.045, 0, 0.17, s * 0.085 + 0.045, 0.075); });
  k.set(0xf2f2f2, 0.9); for (const [id, s] of [[3, 1], [4, -1]]) part(id, 1.38, () => tube([[0.05, s * 0.245, 0.84, 0.034, 0.034], [0.0, s * 0.235, 1.12, 0.04, 0.04], [0, s * 0.2, 1.4, 0.05, 0.05]], 4)); return k.done();
}
/** An umbrella over somebody far away: 24 triangles. */
function dome() { const k = new Kit(), at = (r, z, a) => [0.05 + Math.cos(a) * r, -0.08 + Math.sin(a) * r, z]; k.set(0xffffff, 0.45); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = a + TAU / 8; k.quad(at(0, 1.96, a), at(0.34, 1.88, a), at(0.34, 1.88, b), at(0.34, 1.88, b)); k.quad(at(0.34, 1.88, a), at(0.5, 1.76, a), at(0.5, 1.76, b), at(0.34, 1.88, b)); } return k.done(); }
const extra = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 gait; varying float vGone;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float id=uv.x, a=sin(gait.x*6.2831853)*(id<.5?0.:id<1.5?.46:id<2.5?-.46:id<3.5?-.34:.34)*gait.y, l=max(0.,uv.y-transformed.z); transformed.x+=l*sin(a); transformed.z+=l*(1.-cos(a)); transformed.z+=.022*abs(cos(gait.x*6.2831853)); vGone=gait.z; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGone;').replace('void main() {', 'void main() { if(vGone>.001&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<vGone) discard;'); };
const COAT = [0x1b1d22, 0x23262d, 0x2f3b52, 0x5a5d63, 0x8a7456, 0x6b2a2e, 0x39533f, 0xb9b3a6, 0x3e4652, 0x14161a, 0x7d4a2a, 0xc2c7cd, 0xb0433a, 0x2c5a72].map((c) => new THREE.Color(c));

export function createCrowd({ streets, me, walkers, low }) {
  const MAX = low ? 46 : 170, R = low ? 112 : 175, list = [], cand = [], pose = [0, 0, 0], M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(); let nc = 0, sum = 0, want = 0, beat = 0, odd = 0, wait = 0, ax = 1e9, ay = 0, first = true;
  const geo = figure(), gait = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('gait', gait); const mesh = new THREE.InstancedMesh(geo, kitMaterial({ extra }), MAX); mesh.setColorAt(0, C.set(0xffffff)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; const group = new THREE.Group(); group.add(mesh); let tops = null;
  const roomy = (x, y) => !walkers.ground.blocked(x, y) && (walkers.ground.lane(x, y) || (walkers.ground.kerb(x, y) > 0.6 && walkers.ground.kind(x, y) === 2));
  /** The sidewalks between the end of the real crowd and the end of sight, those ahead first. */
  function survey(r0) {
    nc = 0; sum = 0; ax = me.x; ay = me.y; const by = walkers.hours(); let fresh = 0; for (const [k, g] of streets.tiles) { if (!g?.long) continue; for (const i of g.long) {
      const e = g.edges[i], b = e.box; if (me.x < b[0] - R || me.x > b[2] + R || me.y < b[1] - R || me.y > b[3] + R || e.len < 24) continue; let near = 0; for (const f of [0.1, 0.5, 0.9]) { walkers.at(e, 0, e.len * f); const x = walkers.pose[0] - me.x, y = walkers.pose[1] - me.y, d = Math.hypot(x, y); if (d > r0 && d < R) near += Math.abs(wrap(Math.atan2(y, x) - me.yaw)) < 1.2 ? 1 : 0.12; } if (!near) continue;
      for (let s = -1; s < 2; s += 2) { if (!e.flank?.[s > 0 ? 1 : 0] && ++fresh > 12) continue; const F = walkers.flank(e, s); if (!F.n) continue; const n = (F.n * by * e.len * near) / 3, c = (cand[nc] ||= {}); nc++; c.r = null; c.k = k; c.g = g; c.e = e; c.s = s; c.F = F; c.n = n; sum += n; }
    } }
    let asked = 0; for (const r of walkers.ground.all()) { const dx = r.ox + 58 - me.x, dy = r.oy + 58 - me.y, d = Math.hypot(dx, dy); if (d > R + 40 || (!r.spots && (!first || asked++ > 1))) continue; const O = walkers.ground.spots(r).open.length / 2; if (O < 12) continue; r.heat ||= heat(r.ox + 58, r.oy + 58); const n = O * (0.05 + 0.5 * r.heat[0]) * by * (d < 60 || dx * Math.cos(me.yaw) + dy * Math.sin(me.yaw) > d * 0.3 ? 1 : 0.12), c = (cand[nc] ||= {}); nc++; c.r = r; c.n = n; sum += n; } // squares and streets without cars go on in the distance too
    want = Math.round(MAX * EASE.crowd * (1 - Math.exp((-0.8 * sum) / MAX)));
  }
  /** The squares of a new block are looked through one at a time and in two steps, not two whole ones in the picture of a survey. */
  function look() { for (const r of walkers.ground.all()) { if (r.spots || Math.hypot(r.ox + 58 - me.x, r.oy + 58 - me.y) > R + 40) continue; if (!r.free) { if (walkers.ground.calm(r)) return; continue; } walkers.ground.spots(r); return; } }
  const dress = (p) => { p.v = 0.95 + Math.random() * 0.5; p.z = 0.15; p.lost = false; p.gone = first ? 0 : 1; p.on = true; p.ph = Math.random(); p.luck = Math.random(); p.h = 0.93 + Math.random() * 0.12; p.col = COAT[Math.floor(Math.random() * COAT.length)]; p.vx = Math.cos(p.a || 0) * p.v; p.vy = Math.sin(p.a || 0) * p.v; return true; };
  function spawn(p, r0) {
    let v = Math.random() * sum, c = null; for (let i = 0; i < nc; i++) { c = cand[i]; if ((v -= c.n) <= 0) break; } if (!c) return false; p.r = c.r; if (c.r) { const A = c.r.spots?.open; if (!A) return false; const i = Math.floor((Math.random() * A.length) / 2) * 2; p.x = A[i]; p.y = A[i + 1]; const d = Math.hypot(p.x - me.x, p.y - me.y); if (d < r0 + 2 || d > R) return false; p.a = Math.random() * TAU; p.d = 1; p.e = null; return dress(p); }
    const s = 4 + Math.random() * (c.e.len - 8), o = c.s * (c.F.h + 0.8 + Math.random() * Math.max(0.1, c.F.w - 1.5)); walkers.at(c.e, o, s); const d = Math.hypot(walkers.pose[0] - me.x, walkers.pose[1] - me.y); if (d < r0 + 2 || d > R || walkers.ground.kerb(walkers.pose[0], walkers.pose[1]) < 0.3 || walkers.ground.blocked(walkers.pose[0], walkers.pose[1])) return false;
    p.x = null; p.k = c.k; p.g = c.g; p.e = c.e; p.o = o; p.s = s; p.d = Math.random() < 0.5 ? 1 : -1; return dress(p);
  }
  return {
    group, list, get want() { return want; },
    update(step) { // every second frame is enough so far away, and the pass that follows moving things keeps its places for those close by
      wait += step; if (odd++ & 1) return; const dt = wait; wait = 0;
      const r0 = Math.max(40, walkers.total.reach - 6); if (streets.near < 1) { mesh.visible = false; if (tops) tops.visible = false; return; } if (beat++ % 25 === 0 || (first && beat % 8 === 0) || Math.hypot(me.x - ax, me.y - ay) > 25) survey(r0); else if (beat % 3 === 0) look(); if (nc && first && want && beat > 12) first = false;
      if (nc) for (let k = first ? 200 : 8; k > 0; k--) { let p = null; for (const q of list) if (!q.on) { p = q; break; } if (!p && list.length < MAX) list.push((p = { on: false })); if (!p) break; let on = 0; for (const q of list) if (q.on) on++; if (on >= want) break; spawn(p, r0); }
      const fx = Math.cos(me.yaw), fy = Math.sin(me.yaw); const rain = walkers.sky.rain > 0.25; if (rain && !tops) { tops = new THREE.InstancedMesh(dome(), kitMaterial({ side: THREE.DoubleSide }), MAX >> 1); tops.setColorAt(0, C.set(0xffffff)); tops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tops.frustumCulled = false; group.add(tops); } let n = 0, i = 0, m = 0; for (const p of list) {
        if (!p.on) continue; if (p.r) { if ((beat + i++) % 5 === 0) { p.z = walkers.ground.kerb(p.x, p.y) < 0 ? 0 : 0.15; p.lost = walkers.ground.blocked(p.x, p.y) || walkers.ground.sea(p.x, p.y, 0.3); for (let k = 0; k < 6 && !roomy(p.x + Math.cos(p.a) * 3, p.y + Math.sin(p.a) * 3); k++) { p.a += (p.luck < 0.5 ? 1 : -1) * 0.7; p.vx = Math.cos(p.a) * p.v; p.vy = Math.sin(p.a) * p.v; } } p.x += p.vx * dt; p.y += p.vy * dt; } else if ((p.s += p.d * p.v * dt, (beat + i++) % 5 === 0) || p.x === null) { walkers.at(p.e, p.o, p.s); p.x = walkers.pose[0]; p.y = walkers.pose[1]; p.a = walkers.pose[2]; p.vx = Math.cos(p.a) * p.d * p.v; p.vy = Math.sin(p.a) * p.d * p.v; } else { p.x += p.vx * dt; p.y += p.vy * dt; } const x = p.x, y = p.y, dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy), ok = d > r0 && d < R + 6 && (p.r ? !!p.r.spots && !p.lost : p.s > 3 && p.s < p.e.len - 3 && streets.tiles.get(p.k) === p.g); p.gone = ok ? Math.max(0, p.gone - dt * 1.4) : Math.min(1, p.gone + dt * 2.2); if (p.gone >= 1) { p.on = false; continue; } p.ph = (p.ph + (p.v * dt) / 1.38) % 1; if (dx * fx + dy * fy < d * 0.3) { if (d > 60 && Math.random() < dt * 0.5) p.on = false; continue; } // out of sight: it may go and come up again ahead
        M.makeRotationZ(p.a + (p.d < 0 ? Math.PI : 0)).scale(S.set(1, 1, p.h)).setPosition(x, y, p.z); mesh.setMatrixAt(n, M); if (rain && p.luck < 0.46 && p.gone < 0.5 && m < MAX >> 1) { tops.setMatrixAt(m, M); tops.setColorAt(m++, CLOTH[clothOf(p.luck / 0.46)][1]); } mesh.setColorAt(n, p.col); gait.setXYZ(n++, p.ph, 1, p.gone);
      } if (tops) { tops.count = m; tops.visible = m > 0; if (m) { tops.instanceMatrix.needsUpdate = true; tops.instanceColor.needsUpdate = true; } } mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; gait.needsUpdate = true; }
    },
    reset() { for (const p of list) p.on = false; first = true; beat = 0; nc = 0; }, dispose() { geo.dispose(); mesh.material.dispose(); tops?.geometry.dispose(); tops?.material.dispose(); },
  };
}
