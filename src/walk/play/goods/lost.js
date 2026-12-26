// Things other people have lost: coins that wink at you from the sidewalk, a glove, somebody's wallet. What has an owner can be given back.
import * as THREE from 'three';
import { kitMaterial } from '../../kit.js';
import { Clay } from './shapes.js';
import { coin } from './rules.js';
import { OWNER, LOOKING, NAMES, pick } from './lines.js';

const { hypot, cos, sin, PI, max } = Math, rnd = Math.random, SHOW = { penny: ['#a4592c', 0.0105], nickel: ['#a9adb0', 0.0115], dime: ['#b9bdc0', 0.01], quarter: ['#b3b7ba', 0.0135] };
/** What is in a wallet and who it belongs to. r: three numbers 0..1 */
export function inside(id, r = [rnd(), rnd(), rnd()]) { const name = NAMES[Math.floor(r[0] * NAMES.length) % NAMES.length], cash = (12 + Math.floor(r[1] * 130)) * 100, more = ['a library card', 'a photo of a dog', 'nine receipts from one deli', 'a punch card with one coffee to go', 'a note that says "eggs"', 'half a movie ticket']; const a = Math.floor(r[2] * more.length) % more.length; return id === 'wallet' ? { name, cash, text: `$${cash / 100}, ${more[a]} and ${more[(a + 2) % more.length]}. ${name}, it says.`, reward: 1000 + Math.round((cash * 0.15) / 100) * 100 } : id === 'keys' ? { name, cash: 0, text: `Seven keys and a tag from a gym. On the back, small: ${name}.`, reward: 1500 } : { name, cash: 0, text: 'A gray plush rabbit, very worn. Somebody small will not sleep tonight.', reward: 1000 }; }

/** Where somebody holds out his hand. */
export const handOf = (p) => { const h = p.h || 1, c = cos(p.heading || 0) * h, s = sin(p.heading || 0) * h; return [p.x + c * 0.34 + s * 0.1, p.y + s * 0.34 - c * 0.1, (p.z || 0) + 1.08 * h]; };

export function createLost(play, hand, on) {
  const { store, me, low } = play, S = play.walk.streets, group = new THREE.Group(), coins = [], g = [0, 0], q = [0, 0]; (play.group || play.walk.view.scene).add(group); let coinT = 14, thingT = 70, quest = null, mat = null, talkT = 0; const geos = new Map();
  const geoOf = (id) => { let o = geos.get(id); if (o) return o; const k = new Clay(); if (SHOW[id]) { const [c, r] = SHOW[id]; k.of(c, 0.3, 0.16, 300, 0.9); k.pos(0, 0, 0.0012); k.round([[0, 0.0012], [r - 0.0012, 0.0008], [r - 0.0008, 0.0014], [r, 0.001], [r, -0.0012]], 18); } else { k.of('#8a9a78', 0.85, 0.25, 120); k.skin(8, 3, (u, v) => [(u - 0.5) * 0.156, (v - 0.5) * 0.066, 0.003 + 0.008 * sin(u * 7) * u + 0.004 * v]); k.of('#5c6a50', 0.9); k.blob(0, 0, 0.007, 0.011, 0.014, 0.002, 8); } geos.set(id, (o = k.done())); return o; };
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uP: { value: new THREE.Vector3() }, uK: { value: 0 } }, vertexShader: 'uniform vec3 uP; varying vec2 vU; void main(){ vec4 v=viewMatrix*vec4(uP,1.); v.xy+=position.xy*.16; v.z+=.03; vU=position.xy*2.; /*hill:stand*/gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform float uK; varying vec2 vU; void main(){ vec2 a=abs(vU); float d=max(0.,1.-length(vU)), s=max(0.,1.-a.x*18.)*max(0.,1.-a.y)+max(0.,1.-a.y*18.)*max(0.,1.-a.x); gl_FragColor=vec4(vec3(1.,.95,.82)*(s*1.4+d*d*d*.7)*uK,1.); }' })); glint.frustumCulled = false; glint.renderOrder = 21; glint.visible = false; group.add(glint);
  /** A free place on a sidewalk between near and far metres away, rather ahead than behind. */
  function spot(near, far, wide = 1.1, tries = 14) { for (let i = 0; i < tries; i++) { const a = me.yaw + (rnd() - 0.5) * 2 * wide, r = near + rnd() * (far - near), x = me.x + cos(a) * r, y = me.y + sin(a) * r; if (!S.get(x, y)) continue; const k = S.kerb(x, y, g); if (k < 0.5 || k > 6 || S.wet?.(x, y) || S.height(x, y, 0.2) > 0.4) continue; q[0] = x; q[1] = y; play.walk.ins.world.collide(q, 0.4); if (hypot(q[0] - x, q[1] - y) < 0.01) return [x, y]; } return null; }
  const M = new THREE.Matrix4(); function drop(c) { const p = spot(8, 24); if (!p) return false; mat ||= kitMaterial({ side: THREE.DoubleSide }); const m = new THREE.Mesh(geoOf(c[0]), mat); m.matrixAutoUpdate = false; m.receiveShadow = true; const z = S.height(p[0], p[1], 0.2); m.matrix.makeRotationZ(rnd() * 6).multiply(M.makeRotationX((rnd() - 0.5) * 0.1)).setPosition(p[0], p[1], z + 0.002); m.matrixWorldNeedsUpdate = true; group.add(m); coins.push({ c, x: p[0], y: p[1], z, m }); return true; }
  const gone = (c) => { c.m.removeFromParent(); coins.splice(coins.indexOf(c), 1); };
  function over(ok) { if (!quest) return; play.mark('owner', null); if (!ok) quest.p?.remove(); quest = null; }
  function back() { // it is his again
    const o = quest, p = o.p; if (!store.take(o.id)) return; hand.hold(null); play.sound('won', me, 0.6); p.say?.(pick(OWNER[o.id] || OWNER.wallet)); store.earn(o.w.reward, `Reward from ${o.w.name}`); store.add('returned'); store.heal(10); over(true); setTimeout(() => { try { p.go?.(p.x + cos(p.heading + PI) * 30, p.y + sin(p.heading + PI) * 30, {}); setTimeout(() => p.remove?.(), 15000); } catch { /* gone */ } }, 3500);
  }
  const api = {
    coins, spot, get quest() { return quest; },
    /** Somebody is looking for this: he walks up and down not far from here and is on the map. */
    seek(id, w) { const p = spot(30, 75, PI, 40) || spot(12, 40, PI, 40); if (!p || !play.cast?.add) return false; over(); const f = w.name, o = play.cast.add({ x: p[0], y: p[1], z: 0.15, heading: rnd() * 6, name: f, seed: rnd(), move: 'stand' }); quest = { id, w, p: o, a: p, t: 0, walk: false }; play.mark('owner', { x: p[0], y: p[1], color: '#8ed0c0', name: f, icon: 'L' }); return true; },
    give() { const o = quest; if (!o || !store.has(o.id)) return; o.p.stop?.(); o.p.turn?.(me); hand.pass(o.id, () => (hypot(o.p.x - me.x, o.p.y - me.y) < 4.5 ? handOf(o.p) : null), (ok) => ok && quest === o && back()); },
    offer() { if (quest) { const d = hypot(quest.p.x - me.x, quest.p.y - me.y); if (d < 2.4 && store.has(quest.id)) return { text: `Give it back to ${quest.w.name}`, d: d * 0.4, run: api.give }; } return null; },
    update(dt, inside) {
      const out = !inside && !play.world; group.visible = out; if (!out) return;
      if (quest) { const o = quest; o.t += dt; const d = hypot(o.p.x - me.x, o.p.y - me.y); if (o.p.dead || d > 320) { on.note('You lose sight of each other. It is still in your bag.'); over(o.p.dead); } else { if (!o.p.goal && (o.wait = (o.wait ?? 2) - dt) < 0 && d > 3) { o.wait = 2 + rnd() * 4; o.side = -(o.side || 1); o.p.go?.(o.a[0] + o.side * 2.6, o.a[1] + (rnd() - 0.5) * 2, { near: 0.4 })?.catch?.(() => {}); } if (d < 3) { o.p.stop?.(); o.p.turn?.(me); } if (d < 13 && (talkT -= dt) < 0) { talkT = 9; o.p.say?.(pick(LOOKING[o.id] || LOOKING.wallet)); } } }
      if (me.speed > 0.4 && !play.vehicle && (coinT -= dt) < 0) coinT = coins.length < 2 && drop(coin(rnd())) ? 35 + rnd() * 60 : 6; if (me.speed > 0.4 && !play.vehicle && !quest && (thingT -= dt) < 0) thingT = on.lost(spot(14, 34)) ? 170 + rnd() * 160 : 12;
      let b = null, bd = 16; for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i], d = hypot(c.x - me.x, c.y - me.y); if (d > 70) { gone(c); continue; } if (d < 0.62 && Math.abs(me.z - c.z) < 0.6 && !play.vehicle && me.mode !== 'jump') { gone(c); play.sound('coin', me, 0.6); store.earn(c.c[1], `Found ${c.c[2]}`); store.add('coinCents', c.c[1]); on.coin?.(c.c); continue; } if (d < bd) { bd = d; b = c; } }
      for (const l of hand.lying) if (l.lost && !l.inside) { const d = hypot(l.x - me.x, l.y - me.y); if (d < bd) { bd = d; b = l; } } // what somebody has lost winks like a coin
      const t = play.t || 0, k = b ? max(0, sin(t * 2.3 + b.x)) ** 9 : 0; glint.visible = k > 0.02; if (glint.visible) { glint.material.uniforms.uP.value.set(b.x, b.y, b.z + 0.012); glint.material.uniforms.uK.value = k * (low ? 0.8 : 1); }
    },
    reset() { for (const c of [...coins]) gone(c); if (quest) { play.mark('owner', null); quest = null; } glint.visible = false; coinT = Math.min(coinT, 14); },
  }; return api;
}
