// What you hold is really in your hand: food that gets smaller bite by bite, a cup that is drunk empty, a newspaper, an umbrella in the other hand. And what lies on the ground after it.
import * as THREE from 'three';
import { kitMaterial } from '../../kit.js';
import { W } from '../../shade.js';
import { N } from '../../people/rig.js';
import { H, OUT, read, mouth } from './arms.js';
import { model, TOOLS, canopy } from './models.js';
import { Clay } from './shapes.js';
import { ITEMS } from './catalog.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), rnd = Math.random;
// ---------------------------------------------------------------- the material: printed, clear and bitten places in one program
const extra = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uAx; uniform vec2 uFold; varying vec3 vO, vAx; varying float vKind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vO=position; vAx=normalize(normalMatrix*uAx); vKind=uv.x; if(uv.x>2.5&&(uv.x<3.5||uv.x>4.5)){ float r=length(transformed.xy), o=uFold.x; transformed.z=mix(transformed.z,1.68-transformed.z,uFold.y*smoothstep(.02,.3,r)); transformed.xy*=mix(.075,1.,o); transformed.z-=(1.-o)*(r*1.02-.06); }`); // the cloth of an umbrella folds along its shaft; a gust turns it over
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAx, uSd, uIn; uniform vec4 uBite; varying vec3 vO, vAx; varying float vKind;').replace('void main() {', `void main() {
    if(vKind>3.5&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>.36) discard;
    if(uBite.y>.5){ float k=uBite.z, a=abs(fract(dot(vO,uSd)/(k*1.5)+.5)-.5)*k*1.5; if(dot(vO,uAx)>uBite.x-k*.5+1.6*(k-sqrt(max(0.,k*k-a*a)))) discard; }`) // teeth leave a row of small arcs
    .replace('#include <color_fragment>', '#include <color_fragment>\n if(uBite.y>.5&&!gl_FrontFacing) diffuseColor.rgb=uIn;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(uBite.y>.5&&!gl_FrontFacing) normal=normalize(vAx);'); // one looks into the bitten thing and sees its crumb
};
let WHITE = null; const white = () => { if (!WHITE) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); WHITE = new THREE.CanvasTexture(c); WHITE.colorSpace = THREE.SRGBColorSpace; } return WHITE; };
export function skin(tex = null) {
  const m = kitMaterial({ extra, side: THREE.DoubleSide, map: tex || white() }), U = (m.U = { uAx: { value: new THREE.Vector3(1, 0, 0) }, uSd: { value: new THREE.Vector3(0, 1, 0) }, uIn: { value: new THREE.Color('#e9cfa0') }, uBite: { value: new THREE.Vector4(1, 0, 0.013, 0) }, uFold: { value: new THREE.Vector2(1, 0) } });
  const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, U); was.call(m, s, r); }; return m; // every one of these materials brings its own numbers, the program is the same
}
// printed labels: a small svg painted once onto a canvas; its lowest strip stays white for everything that is not printed
const labels = new Map();
export function label(svg) {
  let t = labels.get(svg); if (t) return t; const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, 256, 240); t.needsUpdate = true; }; im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  labels.set(svg, t); if (labels.size > 24) { const [k, v] = labels.entries().next().value; labels.delete(k); setTimeout(() => v.dispose(), 60000).unref?.(); } return t;
}
// bodies are kept while something shows them, and the last few for a moment longer
const bodies = new Map();
export function bodyOf(art) { const k = JSON.stringify(art); let b = bodies.get(k); if (b) { bodies.delete(k); bodies.set(k, b); return b; } b = model(art); b.geo.computeBoundingBox(); b.key = k; b.used = 0; bodies.set(k, b); if (bodies.size > 22) for (const [q, v] of bodies) if (!v.used && q !== k) { bodies.delete(q); v.geo.dispose(); v.fill?.dispose(); break; } return b; }
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.visible = false; return m; };

export function createHand(play, on = {}) {
  Object.assign(H, { kind: '', left: '', e: 0, kr: 0, kl: 0, reach: 0, low: 0, wave: 0, lift: 0, near: 0, nod: 0, side: 0 }); // a new walk begins with empty hands
  const { me, low } = play, people = play.walk.people, scene = play.walk.view?.scene || play.group, group = new THREE.Group(); group.name = 'goods'; scene.add(group); const own = people.own, M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), T = new THREE.Matrix4(), V = new THREE.Vector3();
  const S = { id: null, q: null, b: null, full: 1, show: 1, go: 0, t: 0, phase: '', bites: 0, next: null, tool: 0, load: false, cool: 0, wait: 0, gone: false }, G = { on: false, low: false, keep: 0, act: null, todo: null }, U = { id: null, want: null, open: 0, flip: 0, gust: 0, t: 0 }; let main = null, fill = null, tool = null, brolly = null, spare = null, seen = false, steamK = 0;
  // ---- hooked onto the motion of your body: the style before a step, the places after it
  const step = own.move.update; own.move.update = (dt, s, out, at) => {
    const free = !s.style, mine = H.kr > 0 && H.kind, um = H.kl > 0 && H.left; seen = !play.vehicle && me.mode !== 'down' && !own.hidden; if (seen && free && on.riding?.()) { s.style = 'board'; s.look = -1.05; } else if (seen && free && (mine || um)) s.style = 'goods'; else if (seen && s.style === 'phone' && um && H.left === 'umbrella') s.style = 'goodsphone'; H.first = me.first && !me.selfie; if (seen && mine && H.e > 0.02) s.look = (s.look || 0) * (1 - ease(H.e)); H.off = !(seen && (s.style === 'goods' || s.style === 'goodsphone')); H.phone = s.style !== 'goods';
    step.call(own.move, dt, s, out, at); read(out, at); if (on.bones) on.bones(out, at); if (seen && S.chew > 0) out[at + N * 12 + 3] += 0.35 * Math.sin(S.chew * 21) * Math.min(1, S.chew); // chewing: the corners of the mouth move
  };
  const strip = () => { for (const m of [main, fill, tool]) if (m) { m.removeFromParent(); m.material.dispose(); } if (S.b) S.b.used--; if (tool) tool.geometry.dispose(); main = fill = tool = null; };
  const COL = new THREE.Color();
  function build(id, full) {
    strip(); S.gone = false; S.id = id; S.q = id ? ITEMS[id] : null; S.full = S.show = full; S.phase = ''; S.go = 0; S.load = false; H.e = 0; H.dig = 0; if (!S.q) { S.b = null; H.kind = ''; H.edge = 0.1; H.side = H.near = H.nod = 0; return; }
    const q = S.q, b = (S.b = bodyOf(q.art)); b.used++; const dish = b.hold === 'tray' || (b.hold === 'hang' && !!b.tool); S.dish = dish && q.kind === 'food'; H.kind = S.dish ? 'tray' : b.hold === 'tray' ? 'cup' : b.hold; H.r = S.dish ? 0.012 : b.r; H.r2 = S.dish ? b.r : 0.0; H.hangs = b.hold === 'hang'; H.straw = !!b.straw; H.side = b.side || 0; H.wide = 0; H.near = b.near || 0; H.nod = b.nod || 0;
    main = mesh(b.geo, skin(b.label ? label(b.label) : null)); group.add(main); if (b.fill) { fill = mesh(b.fill, skin(null)); fill.receiveShadow = true; group.add(fill); } const u = main.material.U; if (b.bite) { u.uAx.value.set(b.up ? 0 : 1, 0, b.up ? 1 : 0); u.uIn.value.set(b.inside?.length === 7 ? b.inside : '#e9cfa0'); u.uBite.value.y = 1; }
    if (S.dish) { const k = new Clay(); H.tip = TOOLS[b.tool || 'hand'](k); S.body = k.i.length; const c = b.fill ? COL.fromBufferAttribute(b.fill.attributes.color, Math.floor(b.fill.attributes.color.count * 0.6)) : COL.set(0xd8a255); S.n0 = k.i.length; k.of(0xffffff, 0.5, 0.2, 200); k.col.copy(c); k.blob(H.tip - 0.004, 0, 0.004, b.tool === 'hand' ? 0.016 : 0.012, b.tool === 'hand' ? 0.013 : 0.01, 0.008, 7); tool = mesh(k.done(), skin(null)); group.add(tool); }
    if (b.hold === 'read') { const x = b.geo.boundingBox; H.side = -x.min.y - 0.02; H.wide = x.max.y - x.min.y - 0.02; }
    edge(); u.uFold.value.set(1, 0);
  }
  function edge() { const b = S.b; if (!b) return; if (b.bite) { H.edge = b.bite[0] + (b.bite[1] - b.bite[0]) * (1 - S.show); main.material.U.uBite.value.x = S.show > 0.999 ? 9 : H.edge; } else H.edge = b.lip ?? 0.08; H.full = S.show; }
  const m9 = (o, m) => M.set(m[0], m[3], m[6], o[0], m[1], m[4], m[7], o[1], m[2], m[5], m[8], o[2], 0, 0, 0, 1);
  /** From the frame of the body into the city. */
  const world = () => { const h = own.h || 1; return T.makeRotationZ(me.heading).scale(V.set(h, h, h)).setPosition(me.x, me.y, me.z); }, spot = (p, o = V) => { const h = own.h || 1, c = Math.cos(me.heading) * h, s = Math.sin(me.heading) * h; return o.set(me.x + p[0] * c - p[1] * s, me.y + p[0] * s + p[1] * c, me.z + p[2] * h); };
  // ---- steam: a few soft puffs over what is hot
  const PUFFS = low ? 4 : 7, sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.setAttribute('n', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS }, (_, i) => i / PUFFS), 1)); sg.instanceCount = PUFFS;
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAt: { value: new THREE.Vector3() }, uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(0.5, 0.52, 0.55) }, uV: { value: new THREE.Vector2() } }, vertexShader: 'attribute float n; uniform vec3 uAt; uniform float uT; uniform vec2 uV; varying vec2 vU; varying float vA; void main(){ float k=fract(uT*.42+n), a=n*39.; vec3 p=uAt+vec3(sin(a+uT*1.3)*.012*k,cos(a*1.7+uT*1.1)*.012*k,k*.17); p.xy-=uV*k*.12; vec4 v=viewMatrix*vec4(p,1.); float s=.010+k*.030; float q=a+uT*.6; v.xy+=mat2(cos(q),-sin(q),sin(q),cos(q))*position.xy*s; vU=position.xy; vA=smoothstep(0.,.15,k)*(1.-k)*(1.-k)*smoothstep(.12,.4,-v.z); gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec2 vU; varying float vA; void main(){ float d=max(0.,1.-dot(vU,vU)); gl_FragColor=vec4(uC,d*d*vA*uK); }' }), steam = new THREE.Mesh(sg, sm); steam.frustumCulled = false; steam.renderOrder = 20; steam.visible = false; group.add(steam);
  // ---- crumbs: fall, lie, are picked up by birds
  const CR = low ? 14 : 30, ck = new Clay(); ck.of(0xe3bf82, 0.9, 0.2, 400); ck.blob(0, 0, 0, 0.0055, 0.0042, 0.0035, 5); const crumbs = new THREE.InstancedMesh(ck.done(), kitMaterial(), CR); crumbs.count = 0; crumbs.frustumCulled = false; crumbs.receiveShadow = true; crumbs.visible = false; group.add(crumbs); const bits = [];
  function crumb(p, n = 3, on = 0) { for (let i = 0; i < n; i++) { if (bits.length >= CR) bits.shift(); bits.push({ x: p.x + (rnd() - 0.5) * 0.05, y: p.y + (rnd() - 0.5) * 0.05, z: p.z, vx: (rnd() - 0.5) * 0.5 + me.vx * 0.6 + Math.cos(me.heading) * on, vy: (rnd() - 0.5) * 0.5 + me.vy * 0.6 + Math.sin(me.heading) * on, vz: rnd() * 0.4, g: me.z + 0.004, r: rnd() * 6, s: 0.7 + rnd() * 0.8, t: 45 }); } }
  function fall(dt) { if (!bits.length) { crumbs.visible = false; return; } let n = 0; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; if ((b.t -= dt) < 0) { bits.splice(i, 1); continue; } if (b.z > b.g) { b.vz -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(b.g, b.z + b.vz * dt); if (b.z === b.g) b.down = true; } M2.makeRotationZ(b.r).scale(V.set(b.s, b.s, b.s)).setPosition(b.x, b.y, b.z); crumbs.setMatrixAt(n++, M2); } crumbs.count = n; crumbs.visible = n > 0; crumbs.instanceMatrix.needsUpdate = true; }
  // ---- eating and drinking
  const MEAL = /^(food|drink)$/, FACE = { smell: 1.5, play: 3.5, bubbles: 1.5 }; // how long a thing that is no food stays at the face
  function bite() { // the moment the teeth close
    const q = S.q, n = q.n || 5; S.bites++; S.full = Math.max(0, S.full - 1 / n); if (S.full < 0.02) S.full = 0; play.sound(q.kind === 'drink' ? (S.b.straw ? 'drink' : 'gulp') : 'eat', me, 0.6); S.chew = q.kind === 'drink' ? 0 : 1.1; S.load = false; if (q.crumbs && S.b.tool !== 'spoon') { spot(mouth, V); crumb({ x: V.x, y: V.y, z: V.z - 0.04 }, low ? 2 : 3, 0.7 + rnd() * 0.7); } /* they fall in front of the feet, where a pigeon dares to go */ on.bite?.(S.id, q, S.full);
  }
  function eat(dt) {
    const run = me.speed > 3.4; S.chew = Math.max(0, (S.chew || 0) - dt); if (S.phase === '' && S.go && !run && H.kr > 0.98 && (S.wait -= dt) < 0 && S.full > 0) { S.phase = S.dish ? 'dig' : 'up'; S.t = 0; }
    if (S.phase === 'dig') { S.t += dt; H.dig = Math.sin(Math.min(1, S.t / 0.5) * Math.PI); if (S.t > 0.24) S.load = true; if (S.t > 0.5) { H.dig = 0; S.phase = 'up'; } } else if (S.phase === 'up') { H.e = Math.min(1, H.e + dt / 0.55); if (H.e >= 1) { S.phase = 'at'; S.t = 0; S.did = false; } }
    else if (S.phase === 'at' && !MEAL.test(S.q.kind)) { S.t += dt; if (!S.did) { S.did = true; S.go = 0; on.face?.(S.id, S.q); } if (S.t > (FACE[S.q.use] || 1)) S.phase = 'down'; } // smelling, playing, blowing: once, and nothing gets less
    else if (S.phase === 'at') { S.t += dt; const d = S.q.kind === 'drink' ? 0.75 : 0.3; if (!S.did && S.t > (S.q.kind === 'drink' ? 0.25 : 0.12)) { S.did = true; bite(); } if (S.t > d) { S.phase = 'down'; } } else if (S.phase === 'down') { H.e = Math.max(0, H.e - dt / 0.5); if (H.e <= 0) { S.phase = ''; S.wait = S.q.kind === 'drink' ? 1.6 + rnd() * 1.6 : 0.8 + rnd() * 0.9; if (S.full <= 0) { S.go = 0; on.empty?.(S.id, S.q); } } }
    if (S.show > S.full) { S.show = Math.max(S.full, S.show - dt * (S.q.kind === 'drink' ? 0.35 : 3)); edge(); }
  }
  // ---- reaching out: the arm goes there, something happens, and it comes back
  /** o: low: down to the ground; keep: seconds out there; act(quit): what happens there (quit: the walk ends right now, no long story). An empty hand goes too. */
  function reach({ low: down = false, keep = 0.12, act = null } = {}) { const f = G.act; G.act = null; f?.(); G.low = down; G.keep = keep; G.act = act; G.on = true; if (down) H.reach = 0; else H.low = 0; }
  function stretch(dt) {
    const q = G.todo; if (q && !G.on) { q.late -= dt; if (S.next === null && S.id === q.id && H.kr > 0.95 && S.phase === '' && H.e <= 0) { G.todo = null; reach({ keep: 0.2, act() { const to = q.at(); if (!to) return q.done(false); toss(q.id, ...to, () => q.done(true), true); S.gone = true; } }); } else if (q.late < 0) { G.todo = null; q.done(false); } }
    const k = G.low ? 'low' : 'reach'; if (G.on) { H[k] = Math.min(1, H[k] + dt / (G.low ? 0.34 : 0.26)); if (H[k] >= 1) { const f = G.act; G.act = null; f?.(); if ((G.keep -= dt) <= 0) G.on = false; } } else { if (H.reach > 0) H.reach = Math.max(0, H.reach - dt / 0.3); if (H.low > 0) H.low = Math.max(0, H.low - dt / 0.4); }
    if (!S.id && S.next === null) { const w = G.on || H.reach > 0.35 || H.low > 0.35; if (w && !H.kind) { H.kind = 'small'; H.r = 0.012; H.kr = 0; } if (H.kind) { H.kr = clamp(H.kr + (w ? dt * 6 : -dt * 4), 0, 1); if (!w && H.kr <= 0) H.kind = ''; } }
  }
  // ---- the umbrella in the left hand
  function rain(dt) {
    const want = U.want && !S.dishUp && !(S.dish && S.id) && !H.off ? U.want : null; if (want !== U.id && H.left === 'umbrella') { U.open = Math.max(0, U.open - dt * 4); if (U.open <= 0 && (H.kl = Math.max(0, H.kl - dt * 3.4)) <= 0) { H.left = ''; brolly?.removeFromParent(); brolly?.geometry.dispose(); brolly?.material.dispose(); brolly = null; U.id = null; } } else if (want && want !== U.id && !H.left) { const q = ITEMS[want]; U.id = want; U.open = U.flip = 0; brolly = mesh(canopy(q.art[1], q.brolly > 1 ? 16 : 8, want === 'clearumbrella'), skin(null)); group.add(brolly); H.left = 'umbrella'; H.kl = 0; H.r2 = 0; }
    if (H.left !== 'umbrella' || !brolly) return; if (want === U.id) { H.kl = Math.min(1, H.kl + dt * 2.6); if (H.kl > 0.85) { if (U.open === 0) play.sound('umbrella', me, 0.7); U.open = Math.min(1, U.open + dt * 3.6); } } const t = play.t || 0, u = brolly.material.U.uFold.value; U.gust += ((U.blow > 0 ? 1 : 0) - U.gust) * Math.min(1, dt * 7); if (U.blow > 0) U.blow -= dt; u.x = clamp(ease(U.open) + 0.05 * Math.sin(U.open * Math.PI), 0, 1.05); u.y = U.gust; brolly.castShadow = u.x > 0.6;
    brolly.visible = seen && !H.off; if (!brolly.visible) return; const c = Math.cos(0.06 + 0.02 * me.speed), s = Math.sin(0.06 + 0.02 * me.speed), r = 0.03 * Math.sin(t * 1.7) + 0.02 * Math.sin(t * 3.1) + U.gust * 0.25 * Math.sin(t * 13), o = OUT[1].o; M.makeRotationFromEuler(E.set(r, H.first ? 0.02 : Math.atan2(s, c), 0.4)).setPosition(o[0], o[1], o[2]); brolly.matrix.multiplyMatrices(world(), M); brolly.matrixWorldNeedsUpdate = true;
  }
  const E = new THREE.Euler();
  // ---- what lies about: dropped, lost, thrown
  const lying = [], MAX = low ? 8 : 16, FLAT = { cup: 1, bottle: 1, can: 1 };
  function lay(id, x, y, z, o = {}) { const q = ITEMS[id]; if (!q) return null; if (lying.length >= MAX) { const i = lying.findIndex((l) => !l.keep); if (i < 0) return null; gone(lying[i]); } const b = bodyOf(q.art); b.used++; const m = mesh(b.geo, skin(b.label ? label(b.label) : null), !low), a = o.a ?? rnd() * 6.283, bb = b.geo.boundingBox, side = b.hold === 'cup' && !o.up && FLAT[q.art[0]] ? 1 : b.hold === 'read' ? 2 : b.hold === 'shaft' ? 3 : 0, L = { id, x, y, z, a, m, b, t: o.t ?? 900, ...o }; m.matrix.makeRotationZ(a); if (side === 1) M.makeRotationX(Math.PI / 2); else if (side === 2) M.makeRotationY(Math.PI / 2); else if (side === 3) M.makeRotationY(1.5); else M.identity(); m.matrix.multiply(M); L.h = side === 1 ? b.r : side === 2 ? 0.006 : side === 3 ? b.r + 0.01 : -bb.min.z; m.matrix.setPosition(x, y, z + L.h); m.matrixWorldNeedsUpdate = true; m.visible = true; group.add(m); if (b.fill && !q.trash) { const f = mesh(b.fill, m.material, false); f.matrix.copy(m.matrix); f.visible = true; group.add(f); L.f = f; } lying.push(L); return L; }
  function gone(L) { const i = lying.indexOf(L); if (i >= 0) lying.splice(i, 1); L.m.removeFromParent(); L.f?.removeFromParent(); L.m.material.dispose(); L.b.used--; }
  const fly = []; /** Something goes through the air from the hand to a place: into a basket (in: true) or onto the ground. */
  function toss(id, x, y, z, done, calm = false) { const q = ITEMS[id]; if (!q) return done?.(); if (id === S.id && S.next !== null) S.gone = true; /* it cannot be in the air and in the hand */ const b = bodyOf(q.art); b.used++; const m = mesh(b.geo, skin(b.label ? label(b.label) : null), false); m.visible = true; group.add(m); spot(OUT[0].o, V); fly.push({ m, b, t: 0, x0: V.x, y0: V.y, z0: V.z, x, y, z, done, a: me.heading, d: calm ? 0.24 : 0.35 + Math.hypot(x - V.x, y - V.y) * 0.12, r: calm ? 0 : 5 + rnd() * 5 }); if (!calm) play.sound('toss', me, 0.4); }
  function air(dt) { for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt / f.d; const k = Math.min(1, f.t); M.makeRotationX(f.r * k); f.m.matrix.makeRotationZ(f.r ? f.r * k * 0.7 : f.a).multiply(M).setPosition(f.x0 + (f.x - f.x0) * k, f.y0 + (f.y - f.y0) * k, f.z0 + (f.z - f.z0) * k + (f.r ? 1.1 * k * (1 - k) * (0.4 + f.d) : 0)); f.m.matrixWorldNeedsUpdate = true; if (k >= 1) { f.m.removeFromParent(); f.m.material.dispose(); f.b.used--; fly.splice(i, 1); f.done?.(); } } }

  const api = {
    group, S, U, lying, bits, lay, gone, toss, crumb, spot, reach, get busy() { return !!(G.on || G.todo); }, get id() { return S.next !== null ? S.next.id : S.id; }, get full() { return S.next !== null ? S.next.full : S.full; }, get eating() { return !!(S.next !== null ? S.next.go : S.go); }, get umbrella() { return U.want; }, get seen() { return seen && !H.off; },
    /** Takes something in the hand, or puts away what is there (null). The arm goes down first and comes up with the new thing. */
    hold(id, full = 1, from = '') { if (id && !ITEMS[id]) return false; if (id === (S.next ? S.next.id : S.id) && full === api.full) return true; S.next = { id: id || null, full, from }; return true; }, // from: 'out' = taken over a counter, 'low' = out of a flap near the ground
    /** Hands over what is in the hand (or first takes it out): at() says where the other hand is, or null when it is gone; done(true) when the thing is there. */
    pass(id, at, done) { if (G.todo) return false; S.go = 0; if (S.phase && S.phase !== 'down') S.phase = 'down'; api.hold(id, id === api.id ? api.full : 1); G.todo = { id, at, done, late: 4 }; return true; },
    /** Bends down to something that lies there; then() when the hand has it. */
    pick(L, then) { const i = lying.indexOf(L); if (i < 0) return false; lying.splice(i, 1); reach({ low: true, keep: 0.05, act(quit) { L.m.removeFromParent(); L.f?.removeFromParent(); L.m.material.dispose(); L.b.used--; then(quit); } }); return true; },
    /** Starts to eat, drink or stops. */
    eat(go = 1) { if (S.next !== null) return (S.next.go = go); /* it is still on its way up */ S.go = go; if (go) S.wait = 0; return S.go; },
    rain(id) { U.want = id || null; }, gust(sec = 2.5) { U.blow = sec; }, wave(k) { H.wave = k; },
    update(dt, inside) {
      stretch(dt); if (S.next !== null) { if (S.phase === 'down' || S.phase === '' || !S.id) { H.e = Math.max(0, H.e - dt * 4); if (S.id) H.kr = Math.max(0, H.kr - dt * 3.6); if (!S.id || H.kr <= 0) { const n = S.next, k = S.id || !n.id ? 0 : H.kr; S.next = null; build(n.id, n.full); if (n.go) { S.go = n.go; S.wait = 0.1; } H.kr = k; /* an empty hand that is out there already stays there */ if (n.from) { reach({ low: n.from === 'low', act() { S.gone = false; } }); S.gone = true; } if (H.left && H.left !== 'umbrella') { H.left = ''; H.kl = 0; } } } else { S.phase = 'down'; } } else if (S.id) { H.kr = Math.min(1, H.kr + dt * 3); if (!H.off) eat(dt); }
      if (S.id && S.next === null) { const two = S.dish ? 'tray' : H.kind === 'read' && H.wide > 0.15 ? 'both' : S.b.two ? 'lips' : ''; if (two && !H.left) { H.left = two; H.kl = 0; } if (H.left === two && two) { H.r2 = S.dish ? S.b.r : 0.02; H.kl = Math.min(1, H.kl + dt * 3); } } else if (H.left && H.left !== 'umbrella') { H.kl = Math.min(H.kl, H.kr); if (H.kl <= 0) H.left = ''; } rain(dt);
      const vis = !!S.id && !S.gone && seen && !H.off && !H.phone && H.kr > 0.12; if (main) main.visible = vis; if (tool) tool.visible = vis; if (fill) fill.visible = vis && S.show > 0.03; group.visible = true; if (me.first && !me.selfie && own.body && own.mesh && (vis || (seen && !H.off && H.kind && H.kr > 0.12) || brolly?.visible)) own.mesh.material = own.body.m.mat; // your own hands are seen while they hold something
      if (vis) {
        const w = world(), b = S.b, R = OUT[S.dish ? 1 : 0]; main.matrix.multiplyMatrices(w, m9(R.o, R.m)); if (H.lift > 0) { const e = main.matrix.elements; e[14] -= H.lift * Math.max(0, e[14] - me.z - S.b.r); } /* a ball on its way to the ground and back */ main.matrixWorldNeedsUpdate = true; if (fill) { M2.copy(main.matrix); if (b.low !== undefined) { const k = Math.max(0.02, S.show); T2.makeScale(1, 1, k).setPosition(0, 0, b.low * (1 - k)); } else { const k = S.show, x = 0.35 + 0.65 * Math.sqrt(k); T2.makeScale(x, x, 0.4 + 0.6 * k).setPosition(0, 0, -(b.sink || 0) * (1 - k)); } fill.matrix.multiplyMatrices(M2, T2); fill.matrixWorldNeedsUpdate = true; }
        if (tool) { tool.matrix.multiplyMatrices(w, m9(OUT[0].o, OUT[0].m)); tool.matrixWorldNeedsUpdate = true; tool.geometry.setDrawRange(0, S.load ? Infinity : S.n0); }
        const hot = S.q.hot && b.steam && S.show > 0.08 && S.age < 90 ? 1 : 0, cold = clamp((play.walk.weather?.temp ?? 8) < 14 ? 1 : 0.45, 0, 1); steamK += (hot * cold - steamK) * Math.min(1, dt * 2); if (steamK > 0.02) { V.set(...(b.steam || [0, 0, 0.05])).applyMatrix4(main.matrix); sm.uniforms.uAt.value.copy(V); sm.uniforms.uT.value = play.t || 0; sm.uniforms.uK.value = steamK * 0.5; sm.uniforms.uV.value.set(me.vx, me.vy); const e = W.uOpen.value, l = inside ? 0.55 : clamp((e[1].x || 0.3) * 0.34, 0.05, 1.6); sm.uniforms.uC.value.setRGB(l * 0.98, l, l * 1.03); steam.visible = true; } else steam.visible = false; S.age = (S.age || 0) + dt;
      } else { steam.visible = false; if (!S.id) S.age = 0; }
      fall(dt); air(dt); for (let i = lying.length - 1; i >= 0; i--) { const L = lying[i]; if (!L.keep && (L.t -= dt) < 0) { gone(L); continue; } const d = Math.hypot(L.x - me.x, L.y - me.y); if (d > (L.far || 260)) { gone(L); } else { L.m.visible = d < (low ? 30 : 60) && !inside === !L.inside; if (L.f) L.f.visible = L.m.visible; } }
    },
    /** Before the first thing is held the program is built, so that the first bite does not stop the picture. */
    warm() { if (spare) return; spare = mesh(new Clay().of(0xffffff).box(0, 0, 0, 0.001, 0.001, 0.001, '').done(), skin(null), false); spare.visible = true; spare.matrix.makeTranslation(me.x, me.y, me.z - 3); spare.matrixWorldNeedsUpdate = true; group.add(spare); setTimeout(() => spare.removeFromParent(), 6000); },
    reset() { const f = G.act, q = G.todo; G.act = G.todo = null; G.on = false; H.reach = H.low = 0; f?.(true); q?.done(false); S.next = null; S.gone = false; if (S.id) { S.phase = ''; H.e = 0; S.go = 0; } H.dig = H.wave = 0; for (const f of fly.splice(0)) { f.m.removeFromParent(); f.m.material.dispose(); f.b.used--; } bits.length = 0; for (const L of [...lying]) if (!L.keep) gone(L); steam.visible = false; },
  }; const T2 = new THREE.Matrix4(); return api;
}
